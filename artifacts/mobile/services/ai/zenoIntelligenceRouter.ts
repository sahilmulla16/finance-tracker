/**
 * Zeno AI 2.0 — Intelligence Router
 *
 * Connects NLU + ConversationContext + FinancialIntelligence + Biometric Privacy + Local Memory
 * to generate structured, accurate, explainable responses.
 */

import type {
  Account,
  Category,
  SavingsGoal,
  Transaction,
  UserSettings,
} from '@/context/FinanceContext';
import type { RecurringPayment } from '@/utils/recurringPayments';
import { computeMonthlyAverage } from '@/utils/recurringPayments';
import {
  isCreditCardAccount,
  computeCreditCardSummary,
  computePortfolioSummary,
} from '@/services/creditCardEngine';
import type { FinancialAggregates } from './financialDataAggregator';
import type {
  AIAccountBalanceData,
  AIAffordabilityData,
  AICategoryBreakdownData,
  AIComparisonData,
  AIStatCardData,
  AIStructuredResponse,
  AITransactionDraft,
  AITransactionListData,
  AITransactionVerificationCardData,
} from './aiTypes';
import {
  understandQuery,
  type ConversationContext,
  type DateRange,
  type NLUResult,
} from './nluEngine';
import type { ZenoLocalMemory } from './aiMemory';
import {
  analyzeFinancialRhythm,
  analyzeSavingGoal,
  analyzeSubscriptions,
  buildSpendingBehaviourProfile,
  computeSafeToSpendAndForecast,
  computeSingleAccountBalance,
  detectMoneyLeaks,
  detectSpendingAnomalies,
  explainSpendingChange,
  isValidExpense,
  isValidIncome,
  txIsoDate,
} from './financialIntelligence';

export interface Zeno2Context {
  transactions: Transaction[];
  categories: Category[];
  accounts: Account[];
  settings: UserSettings;
  aggregates: FinancialAggregates;
  monthlyBudget?: number;
  savingsGoals?: SavingsGoal[];
  recurringPayments?: RecurringPayment[];
  conversationContext?: ConversationContext;
  memory?: ZenoLocalMemory;
  balancesUnlocked?: boolean;
}

function filterTransactions(
  transactions: Transaction[],
  opts: {
    dateRange?: DateRange | null;
    accountId?: string | null;
    categoryName?: string | null;
    merchants?: string[];
    excludeSubscriptions?: boolean;
    type?: 'EXPENSE' | 'INCOME';
  },
): Transaction[] {
  return transactions.filter((t) => {
    if (opts.type === 'EXPENSE' && !isValidExpense(t)) return false;
    if (opts.type === 'INCOME' && !isValidIncome(t)) return false;

    const iso = txIsoDate(t);
    if (opts.dateRange) {
      if (!iso || iso < opts.dateRange.startDate || iso > opts.dateRange.endDate) {
        return false;
      }
    }
    if (opts.accountId && t.accountId !== opts.accountId) {
      return false;
    }
    if (opts.categoryName) {
      const cat = (t.category || '').toLowerCase();
      if (!cat.includes(opts.categoryName.toLowerCase())) return false;
    }
    if (opts.merchants && opts.merchants.length > 0) {
      const desc = (t.description || '').toLowerCase();
      const cat = (t.category || '').toLowerCase();
      const matchesAny = opts.merchants.some((m) => desc.includes(m.toLowerCase()) || cat.includes(m.toLowerCase()));
      if (!matchesAny) return false;
    }
    if (opts.excludeSubscriptions && (t.subscriptionId || (t.category || '').toLowerCase().includes('subscription'))) {
      return false;
    }
    return true;
  });
}

function toTxListItems(txs: Transaction[], limit = 10): AITransactionListData['transactions'] {
  return txs.slice(0, limit).map((t) => ({
    id: t.id,
    description: t.description || t.category || 'Transaction',
    amount: String(Math.abs(Number(t.amount)) || 0),
    date: txIsoDate(t),
    category: t.category || 'General',
    type: (t.type || 'EXPENSE') as 'INCOME' | 'EXPENSE' | 'TRANSFER',
  }));
}

export function routeZeno2Query(
  rawQuery: string,
  ctx: Zeno2Context,
): AIStructuredResponse | null {
  const nlu: NLUResult = understandQuery(rawQuery, {
    categories: ctx.categories,
    accounts: ctx.accounts,
    goals: ctx.savingsGoals,
    subscriptions: ctx.recurringPayments,
    prevContext: ctx.conversationContext,
    learnedMerchantAliases: ctx.memory?.merchantAliases,
    learnedAccountAliases: ctx.memory?.accountAliases,
  });

  const sym = ctx.aggregates.currencySym;
  const { intent, entities } = nlu;
  const isHinglish = entities.languageStyle === 'hinglish';

  // ── 0. Conversational Intents (Preserve Context, No Cards) ─────────────────
  if (intent === 'greeting') {
    const qLow = nlu.normalizedQuery.toLowerCase();
    const text = qLow.includes('good morning')
      ? 'Good morning! How can I help with your finances today?'
      : 'Hey! What would you like to know about your finances today?';
    return { text, mascotReaction: 'IDLE', updatedContext: ctx.conversationContext };
  }
  if (intent === 'small_talk') {
    return {
      text: 'Just here helping you stay on top of your money!',
      mascotReaction: 'IDLE',
      updatedContext: ctx.conversationContext,
    };
  }
  if (intent === 'acknowledgement') {
    const qLow = nlu.normalizedQuery.toLowerCase();
    const text = qLow.includes('sahi hai')
      ? 'Badhiya!'
      : qLow.includes('thik') || qLow.includes('theek') || qLow.includes('accha') || qLow.includes('achha')
        ? 'Bilkul!'
        : qLow.includes('no problem') || qLow.includes('koi baat')
          ? 'No problem!'
          : qLow.includes('okay zeno') || qLow.includes('ok zeno') || qLow.includes('bro') || qLow.includes('got it')
            ? 'Got it!'
            : 'Sure!';
    return { text, mascotReaction: 'IDLE', updatedContext: ctx.conversationContext };
  }
  if (intent === 'contextual_capability_check') {
    if (ctx.conversationContext?.pendingDraft?.status === 'pending_verification') {
      return {
        text: "I've already prepared the draft above — tap **Verify & Add** when you're ready, or tell me what to change.",
        mascotReaction: 'IDLE',
        updatedContext: ctx.conversationContext,
      };
    }
    if (ctx.conversationContext?.lastUnresolvedQuery) {
      return {
        text: `I can prepare a transaction draft for "${ctx.conversationContext.lastUnresolvedQuery}" — just confirm the amount and whether it's an expense or income, and I'll show the verification card.`,
        mascotReaction: 'IDLE',
        updatedContext: ctx.conversationContext,
      };
    }
    return {
      text: "I can prepare expenses and income for you to verify, answer questions about your spending, forecast cash flow, and track budgets, goals, or subscriptions. What would you like to do?",
      mascotReaction: 'IDLE',
      updatedContext: ctx.conversationContext,
    };
  }
  if (intent === 'appreciation') {
    const qLow = nlu.normalizedQuery.toLowerCase();
    return {
      text: qLow.includes('bro') ? 'Anytime!' : "You're welcome!",
      mascotReaction: 'SUCCESS',
      updatedContext: ctx.conversationContext,
    };
  }
  // ── 0B. Transaction Creation, Modification & Cancellation Drafts ───────────
  const todayObj = new Date();
  const todayIsoLocal = `${todayObj.getFullYear()}-${String(todayObj.getMonth() + 1).padStart(2, '0')}-${String(todayObj.getDate()).padStart(2, '0')}`;

  const findDuplicateForDraft = (
    draftType: 'EXPENSE' | 'INCOME',
    amt: number,
    desc: string,
    dateIso: string,
  ): AITransactionDraft['duplicateWarning'] | undefined => {
    const descLow = desc.trim().toLowerCase();
    const match = ctx.transactions.find((t) => {
      if (t.type !== draftType) return false;
      const tAmt = Math.abs(Number(t.amount)) || 0;
      if (Math.abs(tAmt - amt) > 0.01) return false;
      const tDate = txIsoDate(t);
      if (tDate !== dateIso) return false;
      const tDesc = (t.description || t.category || '').trim().toLowerCase();
      return !descLow || !tDesc || tDesc.includes(descLow) || descLow.includes(tDesc);
    });
    if (!match) return undefined;
    return {
      existingTxId: match.id,
      description: match.description || match.category || 'Transaction',
      amount: Math.abs(Number(match.amount)) || amt,
      date: txIsoDate(match),
    };
  };

  if (intent === 'cancel_pending_tx' && ctx.conversationContext?.pendingDraft) {
    return {
      text: "No problem! I haven't recorded anything.",
      pendingDraft: null,
      mascotReaction: 'IDLE',
      updatedContext: { ...ctx.conversationContext, pendingDraft: null },
    };
  }

  if (intent === 'modify_pending_tx' && ctx.conversationContext?.pendingDraft) {
    const prev = ctx.conversationContext.pendingDraft;
    const nextType: 'EXPENSE' | 'INCOME' =
      /\bas\s+income\b/i.test(nlu.normalizedQuery)
        ? 'INCOME'
        : /\bas\s+expense\b/i.test(nlu.normalizedQuery)
          ? 'EXPENSE'
          : prev.type;
    const nextAmount = entities.amount && entities.amount > 0 ? entities.amount : prev.amount;
    const nextAccountId = entities.account ? entities.account.id : prev.accountId;
    const nextCategory = entities.category ? entities.category.name : prev.category;
    const nextCategoryId = entities.category ? entities.category.id : prev.categoryId;
    const nextDate = entities.dateRange ? entities.dateRange.startDate : prev.date;

    const updatedDraft: AITransactionDraft = {
      ...prev,
      type: nextType,
      amount: nextAmount,
      accountId: nextAccountId,
      category: nextCategory,
      categoryId: nextCategoryId,
      date: nextDate,
      duplicateWarning: findDuplicateForDraft(nextType, nextAmount, prev.description, nextDate),
    };
    const card: AITransactionVerificationCardData = {
      type: 'transaction_verification',
      draft: updatedDraft,
    };
    return {
      text: `Updated your draft. Please verify the details below before I record it:`,
      cards: [card],
      pendingDraft: updatedDraft,
      mascotReaction: 'IDLE',
      updatedContext: { ...ctx.conversationContext, pendingDraft: updatedDraft },
    };
  }

  const buildDraftAndResponse = (
    draftType: 'EXPENSE' | 'INCOME',
    amt: number,
    descOverride?: string,
  ): AIStructuredResponse => {
    const dateIso = entities.dateRange ? entities.dateRange.startDate : todayIsoLocal;
    const defaultAcc = ctx.accounts.find((a) => a.isDefault) || (ctx.accounts.length === 1 ? ctx.accounts[0] : null);
    const chosenAcc = entities.account || defaultAcc;

    const qLow = nlu.normalizedQuery.toLowerCase();
    const inferredSource =
      descOverride ||
      (entities.merchant
        ? entities.merchant.charAt(0).toUpperCase() + entities.merchant.slice(1)
        : draftType === 'INCOME'
          ? (/\bfreelanc/i.test(qLow)
              ? 'Freelancing'
              : /\bsalary\b/i.test(qLow)
                ? 'Monthly Salary'
                : /\bclient\b/i.test(qLow)
                  ? 'Client Payment'
                  : /\bbonus\b/i.test(qLow)
                    ? 'Bonus'
                    : 'Income')
          : (/\bbill\b/i.test(qLow)
              ? 'Bill Payment'
              : /\bshoes\b/i.test(qLow)
                ? 'Shoes'
                : entities.category?.name || 'Expense'));

    // Check historical merchant category first for ambiguous merchants (e.g. Google)
    let resolvedCat = entities.category;
    if (!resolvedCat && inferredSource) {
      const srcLow = inferredSource.toLowerCase();
      const histTx = ctx.transactions.find(
        (t) =>
          t.type === draftType &&
          (t.description || '').toLowerCase().includes(srcLow) &&
          t.category,
      );
      if (histTx?.category) {
        const histCatLow = histTx.category.toLowerCase();
        resolvedCat =
          ctx.categories.find((c) => c.name.toLowerCase() === histCatLow) || null;
      }
    }

    if (!resolvedCat && draftType === 'INCOME') {
      const incHint = /\bsalary\b/i.test(qLow)
        ? 'salary'
        : /\bfreelanc/i.test(qLow) || /\bfreelanc/i.test(inferredSource)
          ? 'freelance'
          : 'income';
      resolvedCat =
        ctx.categories.find((c) => String(c.type || '').toUpperCase() === 'INCOME' && c.name.toLowerCase().includes(incHint)) ||
        ctx.categories.find((c) => String(c.type || '').toUpperCase() === 'INCOME') ||
        null;
    } else if (!resolvedCat && draftType === 'EXPENSE') {
      const mLow = inferredSource.toLowerCase();
      if (['swiggy', 'zomato', 'chai', 'coffee', 'tea', 'starbucks'].includes(mLow)) {
        resolvedCat = ctx.categories.find((c) => c.name.toLowerCase().includes('food')) || null;
      } else if (['petrol', 'fuel', 'diesel', 'uber', 'ola', 'rapido'].includes(mLow)) {
        resolvedCat = ctx.categories.find((c) => c.name.toLowerCase().includes('transport') || c.name.toLowerCase().includes('fuel')) || null;
      } else if (/\bbill\b|electricity/i.test(mLow)) {
        resolvedCat = ctx.categories.find((c) => c.name.toLowerCase().includes('bill') || c.name.toLowerCase().includes('utilit')) || null;
      }
    }

    const categoryName = resolvedCat?.name || (draftType === 'INCOME' ? 'Income' : 'Other');
    const draft: AITransactionDraft = {
      id: `draft-${Date.now()}`,
      type: draftType,
      amount: amt,
      description: inferredSource,
      category: categoryName,
      categoryId: resolvedCat?.id,
      accountId: chosenAcc ? chosenAcc.id : null,
      date: dateIso,
      status: 'pending_verification',
      duplicateWarning: findDuplicateForDraft(draftType, amt, inferredSource, dateIso),
    };

    const card: AITransactionVerificationCardData = {
      type: 'transaction_verification',
      draft,
    };

    return {
      text: `Please review and verify this ${draftType === 'INCOME' ? 'income' : 'expense'} before I record it:`,
      cards: [card],
      pendingDraft: draft,
      mascotReaction: 'IDLE',
      updatedContext: {
        ...ctx.conversationContext,
        activeIntent: draftType === 'INCOME' ? 'add_income' : 'add_expense',
        pendingDraft: draft,
        pendingCreation: null,
      },
    };
  };

  if (intent === 'incomplete_tx_creation') {
    const prev = ctx.conversationContext?.pendingCreation;
    const type: 'EXPENSE' | 'INCOME' =
      prev?.type ||
      (/\b(income|salary|freelanc|received|earned)\b/i.test(nlu.normalizedQuery) ? 'INCOME' : 'EXPENSE');
    const nextAmt = entities.amount && entities.amount > 0 ? entities.amount : prev?.amount;
    const cleanTextSource =
      !entities.amount && nlu.normalizedQuery.length >= 2 && nlu.normalizedQuery.length <= 40
        ? nlu.normalizedQuery.charAt(0).toUpperCase() + nlu.normalizedQuery.slice(1)
        : undefined;
    const nextDesc =
      entities.merchant ||
      prev?.description ||
      (prev?.amount && cleanTextSource && !/\b(add|record|log|income|expense)\b/i.test(cleanTextSource)
        ? cleanTextSource
        : undefined);

    if (!nextAmt) {
      return {
        text: `Sure! How much ${type === 'INCOME' ? 'income' : 'expense'} would you like to record?`,
        mascotReaction: 'IDLE',
        updatedContext: {
          ...ctx.conversationContext,
          pendingCreation: { type, description: nextDesc },
        },
      };
    }

    if (!nextDesc) {
      return {
        text:
          type === 'INCOME'
            ? `Got it (${sym}${nextAmt.toLocaleString()}). Where did you receive this income from?`
            : `Got it (${sym}${nextAmt.toLocaleString()}). What was this expense for?`,
        mascotReaction: 'IDLE',
        updatedContext: {
          ...ctx.conversationContext,
          pendingCreation: { type, amount: nextAmt },
        },
      };
    }

    return buildDraftAndResponse(type, nextAmt, nextDesc);
  }

  if ((intent === 'add_expense' || intent === 'add_income') && entities.amount && entities.amount > 0) {
    return buildDraftAndResponse(intent === 'add_income' ? 'INCOME' : 'EXPENSE', entities.amount);
  }

  if (intent === 'affordability_prompt' && entities.amount) {
    return {
      text: `Would you like me to check whether you can afford ${sym}${entities.amount.toLocaleString()}?`,
      followUps: [
        { label: `Check ${sym}${entities.amount.toLocaleString()}`, query: `Can I afford ₹${entities.amount}?` },
      ],
      mascotReaction: 'IDLE',
      updatedContext: ctx.conversationContext,
    };
  }

  // ── Ambiguous Account Clarification ────────────────────────────────────────
  if (nlu.isAmbiguousAccount && nlu.ambiguousAccountNames && nlu.ambiguousAccountNames.length > 1) {
    return {
      text: `I found multiple accounts matching that name (${nlu.ambiguousAccountNames.join(', ')}). Which one did you mean?`,
      followUps: nlu.ambiguousAccountNames.slice(0, 3).map((name) => ({
        label: name,
        query: `What is my ${name} balance?`,
      })),
      mascotReaction: 'IDLE',
      updatedContext: ctx.conversationContext,
    };
  }

  // ── Biometric Balance Privacy Gate ─────────────────────────────────────────
  const balanceProtectedIntents = new Set(['account_balance', 'cash_flow_forecast', 'safe_to_spend']);
  if (
    balanceProtectedIntents.has(intent) &&
    ctx.settings?.biometricBalanceLockEnabled &&
    !ctx.balancesUnlocked
  ) {
    return {
      text: 'Your balances are protected by Biometric Balance Privacy. Please verify your identity to view balance details.',
      requiresBiometricAuth: true,
      mascotReaction: 'IDLE',
      updatedContext: ctx.conversationContext,
    };
  }

  // ── Show Referenced Transactions from Follow-Up Context ────────────────────
  if (intent === 'show_context_transactions' && ctx.conversationContext?.referencedTransactionIds?.length) {
    const idSet = new Set(ctx.conversationContext.referencedTransactionIds);
    const matched = ctx.transactions.filter((t) => idSet.has(t.id));
    if (matched.length > 0) {
      const listCard: AITransactionListData = {
        type: 'transaction_list',
        title: 'Matching Transactions',
        subtitle: `${matched.length} transaction(s)`,
        transactions: toTxListItems(matched, 15).map((item) => ({
          ...item,
          amount: `${sym}${Number(item.amount).toLocaleString()}`,
        })),
      };
      return {
        text: `Here are the ${matched.length} matching transactions:`,
        cards: [listCard],
        actions: [{ label: 'Open Transactions', route: '/(tabs)/expenses' }],
        mascotReaction: 'SUCCESS',
        updatedContext: { ...ctx.conversationContext, activeIntent: 'show_context_transactions' },
      };
    }
  }

  // Lazily build profile only for intents that actually need behavioural/predictive stats
  const needsProfile = new Set([
    'affordability',
    'safe_to_spend',
    'cash_flow_forecast',
    'spending_anomalies',
    'financial_rhythm',
    'income_salary',
    'daily_brief',
    'weekly_review',
    'monthly_review',
    'financial_health',
  ]).has(intent);

  const profile = needsProfile
    ? buildSpendingBehaviourProfile(ctx.transactions, ctx.accounts)
    : null;

  // ── 1. Upgraded Affordability ("Can I afford ₹5,999?" / "Kya main 5 hazaar spend kar sakta hu?") ──
  if (intent === 'affordability' && entities.amount && entities.amount > 0 && profile) {
    const cost = entities.amount;
    const forecast = computeSafeToSpendAndForecast({
      accounts: ctx.accounts,
      transactions: ctx.transactions,
      recurringPayments: ctx.recurringPayments,
      savingsGoals: ctx.savingsGoals,
      profile,
    });

    if (ctx.accounts.length === 0 && ctx.transactions.length === 0) {
      return {
        text: "I don't have enough balance or spending history yet to estimate affordability reliably.",
        mascotReaction: 'IDLE',
      };
    }

    const postBalance = Math.max(0, forecast.liquidBalance - cost);
    const postDiscretionary = forecast.safeToSpend - cost;
    let status: 'SAFE' | 'CAUTION' | 'NOT_RECOMMENDED' = 'NOT_RECOMMENDED';
    let canAfford = false;
    let verdict = '';

    if (cost <= forecast.safeToSpend * 0.85) {
      canAfford = true;
      status = 'SAFE';
      verdict = `Within Estimated Available Funds — about ${sym}${Math.max(0, postDiscretionary).toLocaleString()} in discretionary margin would remain.`;
    } else if (cost <= forecast.safeToSpend) {
      canAfford = true;
      status = 'CAUTION';
      verdict = `Fits Your Estimated Budget — leaves a thin discretionary buffer of ${sym}${Math.max(0, postDiscretionary).toLocaleString()}.`;
    } else {
      canAfford = false;
      status = 'NOT_RECOMMENDED';
      verdict = `May Affect Your Financial Plans — exceeds estimated discretionary funds by ${sym}${Math.abs(postDiscretionary).toLocaleString()}.`;
    }

    const itemLabel = entities.purchaseItem || 'Planned Purchase';
    const card: AIAffordabilityData = {
      type: 'affordability',
      item: itemLabel,
      cost: `${sym}${cost.toLocaleString()}`,
      canAfford,
      status,
      currentBalance: `${sym}${forecast.liquidBalance.toLocaleString()}`,
      postPurchaseBalance: `${sym}${postBalance.toLocaleString()}`,
      impactOnBudget: `Estimated discretionary: ${sym}${forecast.safeToSpend.toLocaleString()}`,
      advice: verdict,
    };

    return {
      text: `Evaluating **${itemLabel}** (${sym}${cost.toLocaleString()}):\n• Liquid balance: **${sym}${forecast.liquidBalance.toLocaleString()}** (${sym}${postBalance.toLocaleString()} after purchase)\n• Estimated discretionary funds after ${sym}${forecast.upcomingCommitments.toLocaleString()} upcoming bills & ${sym}${forecast.estimatedRemainingLivingExpenses.toLocaleString()} living est.: **${sym}${forecast.safeToSpend.toLocaleString()}**`,
      cards: [card],
      assumptions: forecast.assumptions,
      confidence: forecast.confidence,
      followUps: [
        { label: 'Month-end forecast', query: 'How much money might I have left this month?' },
        { label: 'Upcoming bills', query: 'What subscriptions renew next week?' },
      ],
      mascotReaction: status === 'SAFE' ? 'SUCCESS' : 'WARNING',
      updatedContext: { activeIntent: 'affordability' },
    };
  }

  // ── 2. Safe-to-Spend ───────────────────────────────────────────────────────
  if (intent === 'safe_to_spend' && profile) {
    const forecast = computeSafeToSpendAndForecast({
      accounts: ctx.accounts,
      transactions: ctx.transactions,
      recurringPayments: ctx.recurringPayments,
      savingsGoals: ctx.savingsGoals,
      profile,
    });

    const card: AIStatCardData = {
      type: 'stat',
      title: 'Estimated Safe-to-Spend',
      value: `${sym}${forecast.safeToSpend.toLocaleString()}`,
      subtitle: `After ${sym}${forecast.upcomingCommitments.toLocaleString()} bills & ${sym}${forecast.estimatedRemainingLivingExpenses.toLocaleString()} living est.`,
      tag: `${forecast.confidence.toUpperCase()} CONFIDENCE`,
    };

    return {
      text: `After accounting for your upcoming commitments (${sym}${forecast.upcomingCommitments.toLocaleString()}), estimated living expenses (${sym}${forecast.estimatedRemainingLivingExpenses.toLocaleString()}), and planned savings (${sym}${forecast.plannedSavings.toLocaleString()}), you may have approximately **${sym}${forecast.safeToSpend.toLocaleString()}** available for discretionary purchases this month.`,
      cards: [card],
      assumptions: forecast.assumptions,
      confidence: forecast.confidence,
      followUps: [
        { label: 'Can I afford ₹5,000?', query: 'Can I afford ₹5,000?' },
        { label: 'Month-end forecast', query: 'How much money might I have left this month?' },
      ],
      mascotReaction: forecast.safeToSpend > 0 ? 'SUCCESS' : 'WARNING',
      updatedContext: { activeIntent: 'safe_to_spend' },
    };
  }

  // ── 3. Predictive Cash-Flow Forecast ───────────────────────────────────────
  if (intent === 'cash_flow_forecast' && profile) {
    const forecast = computeSafeToSpendAndForecast({
      accounts: ctx.accounts,
      transactions: ctx.transactions,
      recurringPayments: ctx.recurringPayments,
      savingsGoals: ctx.savingsGoals,
      profile,
    });

    const card: AIStatCardData = {
      type: 'stat',
      title: 'Projected Month-End Balance',
      value: `${sym}${forecast.projectedMonthEndBalance.toLocaleString()}`,
      subtitle: `Current liquid: ${sym}${forecast.liquidBalance.toLocaleString()}`,
      tag: `${forecast.confidence.toUpperCase()} CONFIDENCE`,
    };

    return {
      text: `Based on your current liquid balance (${sym}${forecast.liquidBalance.toLocaleString()}), upcoming unpaid bills (${sym}${forecast.upcomingCommitments.toLocaleString()}), and recent spending patterns, you may finish this month with approximately **${sym}${forecast.projectedMonthEndBalance.toLocaleString()}**.`,
      cards: [card],
      assumptions: forecast.assumptions,
      confidence: forecast.confidence,
      followUps: [
        { label: 'Safe-to-Spend estimate', query: 'What is my safe to spend?' },
        { label: 'Upcoming renewals', query: 'What subscriptions renew next week?' },
      ],
      mascotReaction: forecast.projectedMonthEndBalance >= 0 ? 'SUCCESS' : 'WARNING',
      updatedContext: { activeIntent: 'cash_flow_forecast' },
    };
  }

  // ── 4. Explain Why Spending Increased ──────────────────────────────────────
  if (intent === 'why_spending_increased') {
    const catFilter = entities.category?.name || ctx.conversationContext?.categoryName;
    const exp = explainSpendingChange(ctx.transactions, catFilter);
    if (exp.currentTotal === 0 && exp.previousTotal === 0) {
      return {
        text: "I don't have enough recorded spending history across this month and last month to explain a spending change yet.",
        mascotReaction: 'IDLE',
      };
    }

    const directionWord = exp.diffAmount >= 0 ? 'increased' : 'decreased';
    const absDiff = Math.abs(Math.round(exp.diffAmount));
    const lines = exp.topContributors.map(
      (c) => `• **${c.category}**: ${c.diff >= 0 ? '+' : '-'}${sym}${Math.abs(Math.round(c.diff)).toLocaleString()} (${c.shareOfIncreasePercent}%)`,
    );

    const compCard: AIComparisonData = {
      type: 'comparison',
      title: catFilter ? `${catFilter} Pace Comparison` : 'Spending Change Breakdown',
      currentLabel: exp.periodLabel,
      currentAmount: `${sym}${Math.round(exp.currentTotal).toLocaleString()}`,
      previousLabel: exp.previousPeriodLabel,
      previousAmount: `${sym}${Math.round(exp.previousTotal).toLocaleString()}`,
      diffAmount: `${exp.diffAmount >= 0 ? '+' : '-'}${sym}${absDiff.toLocaleString()}`,
      diffPercentage: Math.abs(exp.diffPercent),
      direction: exp.diffAmount > 0 ? 'higher' : exp.diffAmount < 0 ? 'lower' : 'same',
      verdict: exp.topContributors[0]
        ? `${exp.topContributors[0].category} contributed ~${exp.topContributors[0].shareOfIncreasePercent}% of the change.`
        : 'Spending is steady.',
    };

    return {
      text: `Your ${catFilter ? `${catFilter} ` : ''}spending ${directionWord} by **${sym}${absDiff.toLocaleString()}** (${exp.previousTotal > 0 ? `${Math.abs(exp.diffPercent)}%` : 'new spending'}) compared with ${exp.previousPeriodLabel}.\n\n${lines.length > 0 ? `Main contributors:\n${lines.join('\n')}` : ''}`,
      cards: [compCard],
      followUps: [
        { label: 'Check Money Leaks', query: 'Which expenses should I review?' },
        { label: 'Show biggest expenses', query: 'Show my biggest expenses' },
      ],
      mascotReaction: exp.diffAmount > 0 ? 'WARNING' : 'SUCCESS',
      updatedContext: {
        ...ctx.conversationContext,
        activeIntent: 'why_spending_increased',
        categoryName: catFilter,
      },
    };
  }

  // ── 5. Spending Anomaly Detection ──────────────────────────────────────────
  if (intent === 'spending_anomalies' && profile) {
    if (!profile.hasSufficientHistory) {
      return {
        text: "I don't have enough recorded spending history yet to identify reliable spending anomalies.",
        mascotReaction: 'IDLE',
      };
    }
    const anomalies = detectSpendingAnomalies(ctx.transactions, profile);
    if (anomalies.length === 0) {
      return {
        text: 'Your recorded spending this month looks consistent with your usual patterns — no unusual spikes detected.',
        mascotReaction: 'SUCCESS',
        updatedContext: { activeIntent: 'spending_anomalies' },
      };
    }
    const first = anomalies[0];
    return {
      text: `I noticed ${anomalies.length} unusual spending pattern(s) compared with your historical baseline:\n\n` +
        anomalies.map((a) => `• **${a.title}** — ${a.explanation}`).join('\n'),
      followUps: [
        { label: 'Show those transactions', query: 'Show those transactions' },
        { label: 'Why did spending increase?', query: 'Why did my spending increase?' },
      ],
      mascotReaction: 'WARNING',
      updatedContext: {
        activeIntent: 'spending_anomalies',
        referencedTransactionIds: first.relatedTransactionIds,
      },
    };
  }

  // ── 6. Smart Money Leaks ───────────────────────────────────────────────────
  if (intent === 'money_leaks') {
    const leaks = detectMoneyLeaks(ctx.transactions);
    if (leaks.length > 0) {
      const top = leaks[0];
      return {
        text: `You made **${top.count} ${top.label}** purchases this month totalling **${sym}${top.totalAmount.toLocaleString()}**.\n\nReducing this by 20% could free approximately **${sym}${top.potentialMonthlySavings.toLocaleString()}/month** (${sym}${top.potentialAnnualSavings.toLocaleString()} annually), assuming the pattern continues.`,
        followUps: [
          { label: 'Show those transactions', query: 'Show those transactions' },
          { label: 'Where is my money going?', query: 'Where is my money going?' },
        ],
        mascotReaction: 'IDLE',
        updatedContext: {
          activeIntent: 'money_leaks',
          referencedTransactionIds: top.transactionIds,
        },
      };
    }

    // Fallback to top reviewable categories this month (excluding essential rent/EMI/taxes)
    const reviewable = ctx.aggregates.categoryBreakdown
      .filter((c) => !/\b(rent|housing|emi|loan|tax|insurance)\b/i.test(c.name))
      .slice(0, 2);

    if (reviewable.length === 0) {
      return {
        text: "I didn't spot any high-frequency discretionary spending patterns to trim this month.",
        mascotReaction: 'SUCCESS',
        updatedContext: { activeIntent: 'money_leaks' },
      };
    }

    const summaryParts = reviewable.map((c) => `**${c.name}** (${sym}${c.amount.toLocaleString()})`).join(' and ');
    const potentialCut = Math.round(reviewable.reduce((s, c) => s + c.amount, 0) * 0.15);
    return {
      text: `Your highest reviewable expenses this month are ${summaryParts}. Trimming 15% from these areas could free roughly **${sym}${potentialCut.toLocaleString()}** this month.`,
      followUps: [
        { label: `Show ${reviewable[0].name} spending`, query: `Show my spending in ${reviewable[0].name}` },
        { label: 'Where is my money going?', query: 'Where is my money going?' },
      ],
      mascotReaction: 'IDLE',
      updatedContext: { activeIntent: 'money_leaks' },
    };
  }

  // ── 7. Smart Saving Goal Advisor ───────────────────────────────────────────
  if (intent === 'saving_goal_status') {
    const goals = ctx.savingsGoals || [];
    if (goals.length === 0) {
      return {
        text: "You don't have any Saving Goals set up yet. You can create one on the Saving Goals page.",
        actions: [{ label: 'Open Saving Goals', route: '/savings' }],
        mascotReaction: 'IDLE',
      };
    }
    const targetGoal = entities.goal || goals[0];
    const advice = analyzeSavingGoal(targetGoal);

    let msg = `Your **${targetGoal.name}** goal is **${advice.percentComplete}%** complete (${sym}${targetGoal.currentAmount.toLocaleString()} / ${sym}${targetGoal.targetAmount.toLocaleString()}).`;
    if (advice.status === 'completed') {
      msg += ' Congratulations — you have reached your target!';
    } else if (advice.status === 'overdue') {
      msg += ` ${sym}${advice.remainingAmount.toLocaleString()} remains, and the target date has passed.`;
    } else if (advice.status === 'no_deadline') {
      msg += ` You need **${sym}${advice.remainingAmount.toLocaleString()}** more (no deadline set).`;
    } else {
      msg += ` Saving approximately **${sym}${advice.dailyRequired?.toLocaleString()}/day** (${sym}${advice.weeklyRequired?.toLocaleString()}/week) over the next ${advice.daysLeft} days could help you reach it on time.`;
    }

    return {
      text: msg,
      actions: [{ label: 'View Saving Goals', route: '/savings' }],
      followUps: [
        { label: 'Where can I save more?', query: 'Which expenses should I review?' },
        { label: 'Safe-to-Spend estimate', query: 'What is my safe to spend?' },
      ],
      mascotReaction: advice.status === 'completed' ? 'SUCCESS' : 'IDLE',
      updatedContext: { activeIntent: 'saving_goal_status', goalId: targetGoal.id },
    };
  }

  // ── 7b. Credit Card Intelligence ───────────────────────────────────────────
  if (intent === 'credit_card_status') {
    const qLower = rawQuery.toLowerCase();
    if (ctx.settings?.biometricBalanceLockEnabled && !ctx.balancesUnlocked) {
      return {
        text: 'Your balances are protected. Verify your identity to view credit card balances and dues.',
        requiresBiometricAuth: true,
        mascotReaction: 'IDLE',
      };
    }

    const creditCards = ctx.accounts.filter(
      (a) => a.isActive && isCreditCardAccount(a),
    );
    if (creditCards.length === 0) {
      return {
        text: "You don't have any Credit Card accounts set up yet. You can add one in Accounts & Wallets.",
        actions: [{ label: 'Open Accounts & Wallets', route: '/accounts' }],
        mascotReaction: 'IDLE',
      };
    }

    const ledgerBalances = new Map<string, number>();
    ctx.accounts.forEach((a) =>
      ledgerBalances.set(a.id, Number(a.openingBalance) || 0),
    );
    ctx.transactions.forEach((tx) => {
      const amt = Math.abs(Number(tx.amount)) || 0;
      if (amt === 0) return;
      if (tx.type === 'TRANSFER') {
        if (tx.toAccountId && ledgerBalances.has(tx.toAccountId)) {
          ledgerBalances.set(
            tx.toAccountId,
            (ledgerBalances.get(tx.toAccountId) || 0) + amt,
          );
        }
        if (tx.fromAccountId && ledgerBalances.has(tx.fromAccountId)) {
          ledgerBalances.set(
            tx.fromAccountId,
            (ledgerBalances.get(tx.fromAccountId) || 0) - amt,
          );
        }
      } else if (tx.accountId && ledgerBalances.has(tx.accountId)) {
        const cur = ledgerBalances.get(tx.accountId) || 0;
        ledgerBalances.set(
          tx.accountId,
          tx.type === 'INCOME' ? cur + amt : cur - amt,
        );
      }
    });

    const getBal = (id: string) => ledgerBalances.get(id) || 0;
    const portfolio = computePortfolioSummary(ctx.accounts, getBal);
    const summaries = creditCards.map((card) => ({
      card,
      summary: computeCreditCardSummary(card, getBal(card.id), ctx.transactions),
    }));

    // Specific card filter by name if mentioned
    const matchedCardEntry = summaries.find((s) =>
      qLower.includes(s.card.name.toLowerCase()),
    );
    const scopedEntries = matchedCardEntry ? [matchedCardEntry] : summaries;
    const scopedIds = new Set(scopedEntries.map((s) => s.card.id));

    const monthPrefix = new Date().toISOString().slice(0, 7);

    // Query: Repaid this month
    if (/\brepaid\b/i.test(qLower)) {
      const repaidTotal = ctx.transactions
        .filter(
          (t) =>
            t.type === 'TRANSFER' &&
            t.toAccountId &&
            scopedIds.has(t.toAccountId) &&
            t.date?.startsWith(monthPrefix),
        )
        .reduce((s, t) => s + Math.abs(Number(t.amount) || 0), 0);
      return {
        text: `You have recorded **${sym}${Math.round(repaidTotal).toLocaleString()}** in credit card repayments this month.`,
        mascotReaction: repaidTotal > 0 ? 'SUCCESS' : 'IDLE',
      };
    }

    // Query: Credit card spending or transactions
    if (/\b(transactions?|spending|spend using credit)\b/i.test(qLower)) {
      const isThisMonth = /\bthis month\b/i.test(qLower);
      const cardExpenses = ctx.transactions.filter(
        (t) =>
          t.type === 'EXPENSE' &&
          t.accountId &&
          scopedIds.has(t.accountId) &&
          (!isThisMonth || t.date?.startsWith(monthPrefix)),
      );
      const totalSpent = cardExpenses.reduce(
        (s, t) => s + Math.abs(Number(t.amount) || 0),
        0,
      );
      return {
        text: `Recorded credit card spending${isThisMonth ? ' this month' : ''}: **${sym}${Math.round(totalSpent).toLocaleString()}** across ${cardExpenses.length} transaction${cardExpenses.length === 1 ? '' : 's'}.`,
        cards:
          cardExpenses.length > 0
            ? [
                {
                  type: 'transaction_list',
                  title: matchedCardEntry
                    ? `${matchedCardEntry.card.name} Transactions`
                    : 'Credit Card Transactions',
                  transactions: cardExpenses.slice(0, 12).map((t) => ({
                    id: t.id,
                    description: t.description || t.category || 'Expense',
                    amount: `-${sym}${Math.abs(t.amount).toLocaleString()}`,
                    category: t.category || 'Other',
                    date: t.date,
                    type: t.type,
                  })),
                },
              ]
            : undefined,
        mascotReaction: 'IDLE',
      };
    }

    // Query: Next credit card bill
    if (/\b(next.*bill|bill.*due|when is my.*bill)\b/i.test(qLower)) {
      const withDue = scopedEntries
        .filter((e) => e.summary.effectiveDueDate)
        .sort((a, b) =>
          (a.summary.effectiveDueDate || '').localeCompare(
            b.summary.effectiveDueDate || '',
          ),
        );
      if (withDue.length === 0) {
        return {
          text: 'No statement due date is recorded yet for your credit cards. You can add statement details in Credit Card Overview.',
          actions: [{ label: 'Open Accounts & Wallets', route: '/accounts' }],
          mascotReaction: 'IDLE',
        };
      }
      const next = withDue[0];
      const dueAmtText =
        next.summary.unpaidStatementAmount !== undefined
          ? ` Remaining confirmed statement due: **${sym}${next.summary.unpaidStatementAmount.toLocaleString()}**.`
          : ' Confirmed statement amount has not been recorded yet.';
      return {
        text: `Your next credit card due date is **${next.summary.effectiveDueDate}** for **${next.card.name}**.${dueAmtText}`,
        actions: [
          {
            label: `Open ${next.card.name}`,
            route: `/credit-card?id=${next.card.id}`,
          },
        ],
        mascotReaction: 'IDLE',
      };
    }

    // Query: Afford to repay
    if (/\bafford\b/i.test(qLower)) {
      const confirmedDue = summaries.reduce(
        (s, e) => s + (e.summary.unpaidStatementAmount ?? 0),
        0,
      );
      const targetDue =
        confirmedDue > 0 ? confirmedDue : portfolio.totalCreditLiability;
      const liquid = portfolio.portfolioLiquidity;
      return {
        text: `Based on locally recorded balances, your liquid bank & cash balance is **${sym}${Math.round(liquid).toLocaleString()}** against ${confirmedDue > 0 ? 'confirmed statement dues' : 'total recorded credit card outstanding'} of **${sym}${Math.round(targetDue).toLocaleString()}**.\n\nThis is a local bookkeeping comparison only and does not account for pending bank holds or upcoming bills.`,
        mascotReaction: liquid >= targetDue ? 'SUCCESS' : 'IDLE',
      };
    }

    // Query: Highest outstanding
    if (/\bhighest\b/i.test(qLower)) {
      const sorted = [...summaries].sort(
        (a, b) => b.summary.totalOutstanding - a.summary.totalOutstanding,
      );
      const top = sorted[0];
      return {
        text: `**${top.card.name}** has the highest recorded outstanding balance at **${sym}${top.summary.totalOutstanding.toLocaleString()}**.`,
        actions: [
          {
            label: `Open ${top.card.name}`,
            route: `/credit-card?id=${top.card.id}`,
          },
        ],
        mascotReaction: 'IDLE',
      };
    }

    // Default: Overall credit card debt & available credit
    return {
      text: `Total recorded credit card outstanding: **${sym}${portfolio.totalCreditLiability.toLocaleString()}**.\nEstimated available credit: **${portfolio.totalCreditLimit > 0 ? `${sym}${portfolio.totalEstimatedAvailableCredit.toLocaleString()}` : 'No credit limit set'}** (across ${creditCards.length} card${creditCards.length === 1 ? '' : 's'}).`,
      actions: [{ label: 'Open Accounts & Wallets', route: '/accounts' }],
      mascotReaction: 'IDLE',
    };
  }

  // ── 8. Smart Subscription Intelligence ─────────────────────────────────────
  if (intent === 'subscription_summary' || intent === 'subscription_upcoming' || intent === 'subscription_savings') {
    const subs = ctx.recurringPayments || [];
    if (subs.length === 0) {
      return {
        text: "You don't have any active subscriptions or recurring bills tracked yet.",
        actions: [{ label: 'Open Subscriptions', route: '/subscriptions' }],
        mascotReaction: 'IDLE',
      };
    }
    const summary = analyzeSubscriptions(subs);

    if (intent === 'subscription_savings') {
      const targetSub =
        entities.subscription ||
        (entities.merchant
          ? subs.find((s) => s.name.toLowerCase().includes(entities.merchant!.toLowerCase()))
          : null);
      if (targetSub) {
        const monthly = Math.round(computeMonthlyAverage([targetSub]));
        return {
          text: `Cancelling **${targetSub.name}** could save approximately **${sym}${monthly.toLocaleString()}/month** (${sym}${(monthly * 12).toLocaleString()} annually) at its current price.`,
          actions: [{ label: `View ${targetSub.name}`, route: `/subscriptions/${targetSub.id}` }],
          mascotReaction: 'IDLE',
        };
      }
    }

    if (intent === 'subscription_upcoming') {
      if (entities.subscription) {
        const sub = entities.subscription;
        const isCancelled = sub.status === 'CANCELLED';
        return {
          text: isCancelled
            ? `**${sub.name}** is currently marked as **Cancelled** in Zeno, so no future renewal is scheduled.`
            : `**${sub.name}** (${sub.frequency.toLowerCase()}) is scheduled to renew on **${sub.nextDueDate}** for **${sym}${Number(sub.amount).toLocaleString()}**.`,
          actions: [{ label: `View ${sub.name}`, route: `/subscriptions/${sub.id}` }],
          mascotReaction: 'SUCCESS',
          updatedContext: { activeIntent: 'subscription_upcoming', subscriptionId: sub.id },
        };
      }
      if (summary.upcoming7Days.length === 0) {
        return {
          text: `You have no subscriptions renewing in the next 7 days. Total commitments due in the next 30 days: **${sym}${summary.dueIn30DaysTotal.toLocaleString()}**.`,
          actions: [{ label: 'View Subscriptions', route: '/subscriptions' }],
          mascotReaction: 'SUCCESS',
        };
      }
      const lines = summary.upcoming7Days.map(
        (s) => `• **${s.name}**: ${sym}${Number(s.amount).toLocaleString()} on ${s.nextDueDate}`,
      );
      return {
        text: `Upcoming renewals in the next 7 days:\n${lines.join('\n')}`,
        actions: [{ label: 'Open Calendar', route: '/subscriptions/calendar' }],
        mascotReaction: 'IDLE',
      };
    }

    return {
      text: `You have **${summary.activeCount}** active subscription(s) averaging **${sym}${summary.monthlyNormalizedCost.toLocaleString()}/month** (approx. **${sym}${summary.annualNormalizedCost.toLocaleString()}/year**).${
        summary.mostExpensive
          ? ` Your largest commitment is **${summary.mostExpensive.name}** (${sym}${Number(summary.mostExpensive.amount).toLocaleString()}).`
          : ''
      }`,
      actions: [{ label: 'Manage Subscriptions', route: '/subscriptions' }],
      followUps: [
        { label: 'Upcoming renewals', query: 'What subscriptions renew next week?' },
        { label: 'Safe-to-Spend', query: 'What is my safe to spend?' },
      ],
      mascotReaction: 'SUCCESS',
      updatedContext: { activeIntent: 'subscription_summary' },
    };
  }

  // ── 9. Financial Rhythm / Income / Daily & Weekly & Monthly Reviews ────────
  if (intent === 'financial_rhythm' && profile) {
    const rhythm = analyzeFinancialRhythm(ctx.transactions, profile);
    return {
      text: `Here is your recorded spending pattern:\n• Highest-spending day of week: **${rhythm.highestSpendDayOfWeek || 'Not enough data'}**\n• No-spend days this month: **${rhythm.noSpendDaysThisMonth}**\n${
        rhythm.postSalarySpend7Days !== null
          ? `• Spending in the 7 days after latest salary: **${sym}${Math.round(rhythm.postSalarySpend7Days).toLocaleString()}**`
          : ''
      }`,
      mascotReaction: 'SUCCESS',
    };
  }

  if (intent === 'income_salary' && profile) {
    if (!profile.salaryPattern.detected) {
      return {
        text: "I couldn't find a confirmed recurring salary transaction in your recorded history yet.",
        mascotReaction: 'IDLE',
      };
    }
    return {
      text: `Your latest recorded salary was on **${profile.salaryPattern.lastSalaryDate}**, averaging **${sym}${Math.round(profile.salaryPattern.avgSalary).toLocaleString()}** around day **${profile.salaryPattern.typicalDayOfMonth}** of the month.`,
      mascotReaction: 'SUCCESS',
    };
  }

  if (intent === 'daily_brief' && profile) {
    const todayRange = understandQuery('today', { categories: ctx.categories, accounts: ctx.accounts }).entities.dateRange;
    const todayExpenses = filterTransactions(ctx.transactions, { dateRange: todayRange, type: 'EXPENSE' });
    const todaySum = todayExpenses.reduce((s, t) => s + Math.abs(Number(t.amount)), 0);
    return {
      text: `Today, you recorded **${todayExpenses.length}** expense(s) totalling **${sym}${todaySum.toLocaleString()}**.${
        profile.hasSufficientHistory
          ? ` Your average daily spend is ${sym}${Math.round(profile.avgDailySpend).toLocaleString()}.`
          : ''
      }`,
      mascotReaction: 'SUCCESS',
    };
  }

  if (intent === 'weekly_review' || intent === 'monthly_review') {
    const exp = explainSpendingChange(ctx.transactions);
    const subSummary = analyzeSubscriptions(ctx.recurringPayments || []);
    return {
      text: `**${ctx.aggregates.currentMonthName} Financial Review**\n• Income: **${sym}${ctx.aggregates.currentMonthIncome.toLocaleString()}**\n• Expenses: **${sym}${ctx.aggregates.currentMonthExpense.toLocaleString()}** (${exp.diffAmount >= 0 ? '+' : '-'}${sym}${Math.abs(Math.round(exp.diffAmount)).toLocaleString()} vs last month)\n• Subscriptions: **${sym}${subSummary.monthlyNormalizedCost.toLocaleString()}/mo**`,
      actions: [{ label: 'View Insights', route: '/(tabs)/insights' }],
      mascotReaction: 'SUCCESS',
    };
  }

  if (intent === 'financial_health' && profile) {
    const budgetOk = ctx.aggregates.budgetPaceStatus === 'on_track';
    return {
      text: `**Personal Financial Habit Summary** (informational only, not a credit score):\n• Budget pacing: **${budgetOk ? 'On track' : 'Needs attention'}**\n• Active days observed: **${profile.daysObserved}**\n• Typical daily spend: **${sym}${Math.round(profile.avgDailySpend).toLocaleString()}**`,
      mascotReaction: budgetOk ? 'SUCCESS' : 'WARNING',
    };
  }

  // ── 10. Category, Merchant, Account & Period Spending Queries ──────────────
  if (
    (intent === 'merchant_spending' ||
      intent === 'category_spending' ||
      intent === 'time_spending' ||
      intent === 'biggest_expenses') &&
    (entities.category ||
      entities.account ||
      entities.dateRange ||
      entities.excludeSubscriptions ||
      entities.merchants.length > 0 ||
      isHinglish)
  ) {
    // Default standalone category queries to This Month (unless user/context gave a dateRange)
    const effectiveRange: DateRange | null =
      entities.dateRange ||
      (entities.isFollowUp ? ctx.conversationContext?.dateRange || null : null) ||
      (intent === 'category_spending'
        ? {
            period: 'this_month',
            label: 'This Month',
            startDate: `${todayObj.getFullYear()}-${String(todayObj.getMonth() + 1).padStart(2, '0')}-01`,
            endDate: todayIsoLocal,
          }
        : null);

    const filtered = filterTransactions(ctx.transactions, {
      dateRange: effectiveRange,
      accountId: entities.account?.id,
      categoryName: entities.category?.name,
      merchants: entities.merchants,
      excludeSubscriptions: entities.excludeSubscriptions,
      type: 'EXPENSE',
    });

    const sorted =
      intent === 'biggest_expenses'
        ? [...filtered].sort((a, b) => Math.abs(Number(b.amount)) - Math.abs(Number(a.amount)))
        : filtered;

    const total = sorted.reduce((s, t) => s + Math.abs(Number(t.amount)), 0);
    const scopeParts = [
      entities.merchants.length > 0 ? entities.merchants.join(' & ') : entities.category?.name,
      entities.account ? `via ${entities.account.name}` : null,
      effectiveRange ? `(${effectiveRange.label})` : null,
    ].filter(Boolean);
    const scopeLabel = scopeParts.join(' ') || 'Expenses';

    const listCard: AITransactionListData = {
      type: 'transaction_list',
      title: scopeLabel,
      category: entities.category?.name,
      filterQuery: entities.merchants.length === 1 ? entities.merchants[0] : undefined,
      filterType: 'EXPENSE',
      subtitle: `${sorted.length} transaction(s) • ${sym}${total.toLocaleString()}`,
      transactions: toTxListItems(sorted, intent === 'biggest_expenses' ? 5 : 10).map((item) => ({
        ...item,
        amount: `${sym}${Number(item.amount).toLocaleString()}`,
      })),
    };

    const replyText =
      sorted.length === 0
        ? `No recorded expenses found for **${scopeLabel}**.`
        : isHinglish
          ? `**${scopeLabel}** mein aapne total **${sym}${total.toLocaleString()}** kharch kiye (${sorted.length} transactions).`
          : `You spent **${sym}${total.toLocaleString()}** on **${scopeLabel}** across ${sorted.length} transaction(s).`;

    return {
      text: replyText,
      cards: sorted.length > 0 ? [listCard] : undefined,
      followUps: [
        { label: 'What about last month?', query: 'What about last month?' },
        { label: 'Why did spending increase?', query: 'Why did my spending increase?' },
      ],
      mascotReaction: 'SUCCESS',
      updatedContext: {
        activeIntent: intent,
        categoryId: entities.category?.id,
        categoryName: entities.category?.name,
        merchant: entities.merchant || undefined,
        accountId: entities.account?.id,
        accountName: entities.account?.name,
        dateRange: effectiveRange || undefined,
        referencedTransactionIds: sorted.map((t) => t.id),
        languageStyle: entities.languageStyle,
      },
    };
  }

  // ── 11. Account Balance with Privacy-Safe Account Filter ───────────────────
  if (intent === 'account_balance' && entities.account) {
    const acc = entities.account;
    const bal = computeSingleAccountBalance(acc, ctx.transactions);
    const card: AIAccountBalanceData = {
      type: 'account_balance',
      title: `${acc.name} Balance`,
      totalBalance: `${sym}${bal.toLocaleString()}`,
      accounts: [
        {
          id: acc.id,
          name: acc.name,
          type: acc.type,
          balance: `${sym}${bal.toLocaleString()}`,
          rawBalance: bal,
          percentage: 100,
          color: acc.customColor,
        },
      ],
    };
    return {
      text: `Your **${acc.name}** balance is **${sym}${bal.toLocaleString()}**.`,
      cards: [card],
      actions: [{ label: 'Open Wallet', route: '/accounts' }],
      mascotReaction: 'SUCCESS',
      updatedContext: { activeIntent: 'account_balance', accountId: acc.id, accountName: acc.name },
    };
  }

  if (intent === 'unknown') {
    return {
      text: "I'm here to help you understand your finances. You can ask me about your expenses, savings, subscriptions or budgets.",
      followUps: [
        { label: 'How much did I spend?', query: 'How much did I spend this month?' },
        { label: 'Where can I save?', query: 'Where can I reduce my expenses?' },
        { label: 'Upcoming renewals', query: 'What subscriptions renew next week?' },
      ],
      mascotReaction: 'IDLE',
      updatedContext: {
        ...ctx.conversationContext,
        lastUnresolvedQuery: nlu.normalizedQuery,
      },
    };
  }

  return null;
}
