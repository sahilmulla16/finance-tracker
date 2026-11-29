import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  extractIndianAmount,
  understandQuery,
} from '../services/ai/nluEngine';
import {
  analyzeSavingGoal,
  analyzeSubscriptions,
  buildSpendingBehaviourProfile,
  computeSafeToSpendAndForecast,
  detectMoneyLeaks,
  detectSpendingAnomalies,
  explainSpendingChange,
} from '../services/ai/financialIntelligence';
import { processLocalZenoQuery } from '../services/ai/localZenoEngine';
import { computeFinancialAggregates } from '../services/ai/financialDataAggregator';
import {
  recordAccountAlias,
  resetZenoPersonalization,
} from '../services/ai/aiMemory';
import type { Account, Category, SavingsGoal, Transaction, UserSettings } from '../context/FinanceContext';
import type { RecurringPayment } from '../utils/recurringPayments';

const now = new Date();
const curY = now.getFullYear();
const curM = String(now.getMonth() + 1).padStart(2, '0');
const prevDate = new Date(curY, now.getMonth() - 1, 5);
const prevY = prevDate.getFullYear();
const prevM = String(prevDate.getMonth() + 1).padStart(2, '0');

const mockCategories: Category[] = [
  { id: 'cat-food', name: 'Food', icon: 'coffee', color: '#FF6B35', type: 'EXPENSE' } as Category,
  { id: 'cat-trans', name: 'Transport', icon: 'truck', color: '#3B82F6', type: 'EXPENSE' } as Category,
  { id: 'cat-shop', name: 'Shopping', icon: 'shopping-bag', color: '#8B5CF6', type: 'EXPENSE' } as Category,
  { id: 'cat-net', name: 'Internet', icon: 'wifi', color: '#06B6D4', type: 'EXPENSE' } as Category,
  { id: 'cat-goals', name: 'Goals', icon: 'target', color: '#10B981', type: 'EXPENSE' } as Category,
];

const mockAccounts: Account[] = [
  { id: 'acc-hdfc', name: 'HDFC Bank', type: 'BANK', currency: 'INR', openingBalance: 24000, isDefault: true, isActive: true, customColor: '#1D4ED8', createdAt: '', updatedAt: '' },
  { id: 'acc-cash', name: 'Cash Wallet', type: 'CASH', currency: 'INR', openingBalance: 2000, isDefault: false, isActive: true, customColor: '#10B981', createdAt: '', updatedAt: '' },
];

const mockSettings: UserSettings = {
  currency: 'INR',
  appearance: 'dark',
  defaultPayment: 'UPI',
  notificationsEnabled: true,
  profileName: 'Sahil',
  profileImage: null,
  biometricAppLockEnabled: false,
  biometricBalanceLockEnabled: false,
};

const mockTransactions: Transaction[] = [
  { id: 't1', amount: 450, type: 'EXPENSE', category: 'Food', description: 'Swiggy', date: `${curY}-${curM}-02`, accountId: 'acc-hdfc', paymentMethod: 'UPI', createdAt: `${curY}-${curM}-02T10:00:00Z` },
  { id: 't2', amount: 550, type: 'EXPENSE', category: 'Food', description: 'Swiggy', date: `${curY}-${curM}-04`, accountId: 'acc-hdfc', paymentMethod: 'UPI', createdAt: `${curY}-${curM}-04T10:00:00Z` },
  { id: 't3', amount: 120, type: 'EXPENSE', category: 'Food', description: 'Chai Point', date: `${curY}-${curM}-05`, accountId: 'acc-cash', paymentMethod: 'Cash', createdAt: `${curY}-${curM}-05T10:00:00Z` },
  { id: 't4', amount: 150, type: 'EXPENSE', category: 'Food', description: 'Chai Point', date: `${curY}-${curM}-06`, accountId: 'acc-cash', paymentMethod: 'Cash', createdAt: `${curY}-${curM}-06T10:00:00Z` },
  { id: 't5', amount: 130, type: 'EXPENSE', category: 'Food', description: 'Tea Post', date: `${curY}-${curM}-07`, accountId: 'acc-cash', paymentMethod: 'Cash', createdAt: `${curY}-${curM}-07T10:00:00Z` },
  { id: 't6', amount: 140, type: 'EXPENSE', category: 'Food', description: 'Coffee', date: `${curY}-${curM}-08`, accountId: 'acc-cash', paymentMethod: 'Cash', createdAt: `${curY}-${curM}-08T10:00:00Z` },
  { id: 't7', amount: 1800, type: 'EXPENSE', category: 'Transport', description: 'HPCL Petrol', date: `${curY}-${curM}-09`, accountId: 'acc-hdfc', paymentMethod: 'UPI', createdAt: `${curY}-${curM}-09T10:00:00Z` },
  { id: 't8', amount: 800, type: 'EXPENSE', category: 'Food', description: 'Swiggy', date: `${prevY}-${prevM}-03`, accountId: 'acc-hdfc', paymentMethod: 'UPI', createdAt: `${prevY}-${prevM}-03T10:00:00Z` },
  { id: 't9', amount: 45000, type: 'INCOME', category: 'Salary', description: 'Monthly Salary', date: `${curY}-${curM}-01`, accountId: 'acc-hdfc', paymentMethod: 'Bank', createdAt: `${curY}-${curM}-01T09:00:00Z` },
  { id: 't10', amount: 45000, type: 'INCOME', category: 'Salary', description: 'Monthly Salary', date: `${prevY}-${prevM}-01`, accountId: 'acc-hdfc', paymentMethod: 'Bank', createdAt: `${prevY}-${prevM}-01T09:00:00Z` },
];

const futureDue = new Date(curY, now.getMonth(), Math.min(28, now.getDate() + 2));
const futureDueIso = `${futureDue.getFullYear()}-${String(futureDue.getMonth() + 1).padStart(2, '0')}-${String(futureDue.getDate()).padStart(2, '0')}`;

const mockSubs: RecurringPayment[] = [
  {
    id: 'sub-netflix',
    name: 'Netflix',
    amount: 649,
    currency: 'INR',
    category: 'Entertainment',
    frequency: 'MONTHLY',
    startDate: `${prevY}-${prevM}-10`,
    nextDueDate: futureDueIso,
    status: 'ACTIVE',
    kind: 'subscription',
    paymentType: 'recurring',
    createdAt: `${prevY}-${prevM}-10T00:00:00Z`,
    updatedAt: `${prevY}-${prevM}-10T00:00:00Z`,
  },
];

const goalDeadline = new Date(curY, now.getMonth() + 2, 1);
const goalDeadlineIso = `${goalDeadline.getFullYear()}-${String(goalDeadline.getMonth() + 1).padStart(2, '0')}-01`;

const mockGoals: SavingsGoal[] = [
  {
    id: 'g-goa',
    name: 'Goa Trip',
    targetAmount: 30000,
    currentAmount: 18000,
    targetDate: goalDeadlineIso,
    category: 'Travel',
    color: '#10B981',
  } as SavingsGoal,
];

describe('Zeno AI 2.0 — Personal Financial Intelligence Engine', () => {
  it('1. Parses English & Indian/Hinglish numeric expressions accurately', () => {
    assert.equal(extractIndianAmount('Can I spend 5k?'), 5000);
    assert.equal(extractIndianAmount('1.5 lakh'), 150000);
    assert.equal(extractIndianAmount('dedh hazaar'), 1500);
    assert.equal(extractIndianAmount('dhai sau'), 250);
    assert.equal(extractIndianAmount('Kya main paanch hazaar spend kar sakta hu?'), 5000);
  });

  it('2. Understands Hindi/Hinglish & multi-filter queries with exact totals', () => {
    const aggregates = computeFinancialAggregates(mockTransactions, mockCategories, mockAccounts, mockSettings, 15000);
    const res = processLocalZenoQuery('How much did I spend on Swiggy last month using HDFC?', {
      transactions: mockTransactions,
      categories: mockCategories,
      accounts: mockAccounts,
      settings: mockSettings,
      aggregates,
      savingsGoals: mockGoals,
      recurringPayments: mockSubs,
    });
    assert.ok(res.text.includes('800'), `Expected 800 in "${res.text}"`);
  });

  it('3. Supports follow-up context ("What about last month?" & "Show those transactions")', () => {
    const aggregates = computeFinancialAggregates(mockTransactions, mockCategories, mockAccounts, mockSettings, 15000);
    const first = processLocalZenoQuery('How much did I spend on Swiggy this month?', {
      transactions: mockTransactions,
      categories: mockCategories,
      accounts: mockAccounts,
      settings: mockSettings,
      aggregates,
    });
    assert.ok(first.text.includes('1,000'));
    assert.ok(first.updatedContext?.merchant === 'swiggy');

    const followUp = processLocalZenoQuery('What about last month?', {
      transactions: mockTransactions,
      categories: mockCategories,
      accounts: mockAccounts,
      settings: mockSettings,
      aggregates,
      conversationContext: first.updatedContext,
    });
    assert.ok(followUp.text.includes('800'));

    const showTxs = processLocalZenoQuery('Show those transactions', {
      transactions: mockTransactions,
      categories: mockCategories,
      accounts: mockAccounts,
      settings: mockSettings,
      aggregates,
      conversationContext: followUp.updatedContext,
    });
    assert.equal(showTxs.cards?.[0]?.type, 'transaction_list');
  });

  it('4. Detects Money Leaks, Why Spending Increased & Anomalies accurately', () => {
    const leaks = detectMoneyLeaks(mockTransactions);
    assert.ok(leaks.length > 0);
    assert.equal(leaks[0].label, 'Tea, Coffee & Snacks');
    assert.equal(leaks[0].count, 4);
    assert.equal(leaks[0].totalAmount, 540);

    const profile = buildSpendingBehaviourProfile(mockTransactions, mockAccounts);
    assert.equal(profile.hasSufficientHistory, true);
    assert.equal(profile.salaryPattern.detected, true);

    const anomalies = detectSpendingAnomalies(mockTransactions, profile);
    assert.ok(anomalies.some((a) => a.kind === 'high_expense'));

    const explanation = explainSpendingChange(mockTransactions);
    assert.ok(explanation.topContributors.length > 0);
  });

  it('5. Computes Safe-to-Spend, Predictive Forecast, Goal Advisor & Subscriptions', () => {
    const profile = buildSpendingBehaviourProfile(mockTransactions, mockAccounts);
    const forecast = computeSafeToSpendAndForecast({
      accounts: mockAccounts,
      transactions: mockTransactions,
      recurringPayments: mockSubs,
      savingsGoals: mockGoals,
      profile,
    });
    // HDFC: 24000 + 90000 (2x45k salary) - 3600 (450+550+1800+800) = 110400
    // Cash: 2000 - 540 (120+150+130+140) = 1460 -> Total liquid = 111860
    assert.equal(forecast.liquidBalance, 111860);
    assert.ok(forecast.safeToSpend <= forecast.liquidBalance);

    const goalAdvice = analyzeSavingGoal(mockGoals[0]);
    assert.equal(goalAdvice.percentComplete, 60);
    assert.equal(goalAdvice.remainingAmount, 12000);

    const subSummary = analyzeSubscriptions(mockSubs);
    assert.equal(subSummary.activeCount, 1);
    assert.equal(subSummary.monthlyNormalizedCost, 649);
  });

  it('6. Enforces Biometric Balance Privacy when Protect Balances is enabled', () => {
    const lockedSettings: UserSettings = { ...mockSettings, biometricBalanceLockEnabled: true };
    const aggregates = computeFinancialAggregates(mockTransactions, mockCategories, mockAccounts, lockedSettings, 15000);

    const lockedRes = processLocalZenoQuery('What is my HDFC balance?', {
      transactions: mockTransactions,
      categories: mockCategories,
      accounts: mockAccounts,
      settings: lockedSettings,
      aggregates,
      balancesUnlocked: false,
    });
    assert.equal(lockedRes.requiresBiometricAuth, true);
    assert.ok(!lockedRes.text.includes('24,000'));

    const unlockedRes = processLocalZenoQuery('What is my HDFC balance?', {
      transactions: mockTransactions,
      categories: mockCategories,
      accounts: mockAccounts,
      settings: lockedSettings,
      aggregates,
      balancesUnlocked: true,
    });
    assert.ok(unlockedRes.text.includes('1,10,400') || unlockedRes.text.includes('110,400'));
  });

  it('7. Persists & resets local AI memory without modifying canonical records', async () => {
    const mem = await recordAccountAlias('salary account', 'acc-hdfc');
    assert.equal(mem.accountAliases['salary account'], 'acc-hdfc');

    const nlu = understandQuery('What is my salary account balance?', {
      categories: mockCategories,
      accounts: mockAccounts,
      learnedAccountAliases: mem.accountAliases,
    });
    assert.equal(nlu.entities.account?.id, 'acc-hdfc');

    const reset = await resetZenoPersonalization();
    assert.deepEqual(reset.accountAliases, {});
  });

  it('8. Handles real chat conversational intents, category conflicts, annual dates, numeric follow-ups & unsupported queries', () => {
    const txsWithCategories: Transaction[] = [
      ...mockTransactions,
      { id: 't11', amount: 1665, type: 'EXPENSE', category: 'Internet', description: 'JioFiber', date: `${curY}-${curM}-03`, accountId: 'acc-hdfc', paymentMethod: 'UPI', createdAt: `${curY}-${curM}-03T10:00:00Z` },
      { id: 't12', amount: 1200, type: 'EXPENSE', category: 'Goals', description: 'Goal Deposit', date: `${curY}-${curM}-04`, accountId: 'acc-hdfc', paymentMethod: 'UPI', createdAt: `${curY}-${curM}-04T10:00:00Z` },
    ];
    const aggregates = computeFinancialAggregates(txsWithCategories, mockCategories, mockAccounts, mockSettings, 15000);
    const baseCtx = {
      transactions: txsWithCategories,
      categories: mockCategories,
      accounts: mockAccounts,
      settings: mockSettings,
      aggregates,
      savingsGoals: mockGoals,
      recurringPayments: mockSubs,
    };

    // Conversational intents without summary cards
    const okRes = processLocalZenoQuery('Okay Zeno', baseCtx);
    assert.equal(okRes.text, 'Got it!');
    assert.equal(okRes.cards, undefined);

    const thikRes = processLocalZenoQuery('Thik hai Zeno', baseCtx);
    assert.equal(thikRes.text, 'Bilkul!');

    const thxRes = processLocalZenoQuery('Thank you', baseCtx);
    assert.equal(thxRes.text, "You're welcome!");

    // Unsupported question never leaks monthly summary
    const unsup = processLocalZenoQuery('Who invented the internet?', baseCtx);
    assert.ok(unsup.text.includes('here to help you understand your finances'));
    assert.equal(unsup.cards, undefined);

    // Category spending & Goal vs Category conflict
    const netRes = processLocalZenoQuery('Show my spending in Internet.', baseCtx);
    assert.ok(netRes.text.includes('1,665'));

    const goalCatRes = processLocalZenoQuery('Show my spending in Goals.', baseCtx);
    assert.ok(goalCatRes.text.includes('1,200'));

    // Annual query
    const yearRes = processLocalZenoQuery('Year expense', baseCtx);
    assert.ok(yearRes.text.includes(`This Year (${curY})`));

    // Purchase item extraction + numeric follow-up
    const phoneAfford = processLocalZenoQuery('Can I afford a ₹10,000 phone?', baseCtx);
    assert.equal((phoneAfford.cards?.[0] as any)?.item, 'Phone');
    const follow5k = processLocalZenoQuery('5000', { ...baseCtx, conversationContext: phoneAfford.updatedContext });
    assert.ok(follow5k.text.includes('5,000'));
    assert.equal(follow5k.cards?.[0]?.type, 'affordability');

    // Money leaks / reduce expenses
    const reduceRes = processLocalZenoQuery('Where can I reduce my expenses?', baseCtx);
    assert.ok(reduceRes.text.includes('540'));
  });

  it('9. Prepares & updates Expense/Income verification drafts without mutating state, detects duplicates & fixes real chat bugs', () => {
    const fitnessCat: Category = { id: 'cat-fit', name: 'Fitness', icon: 'activity', color: '#10B981', type: 'EXPENSE' } as Category;
    const salaryCat: Category = { id: 'cat-sal', name: 'Salary', icon: 'dollar-sign', color: '#10B981', type: 'INCOME' } as Category;
    const cats = [...mockCategories, fitnessCat, salaryCat];
    const txs: Transaction[] = [
      ...mockTransactions,
      { id: 't-fit', amount: 1500, type: 'EXPENSE', category: 'Fitness', description: 'Gym', date: `${curY}-${curM}-05`, accountId: 'acc-hdfc', paymentMethod: 'UPI', createdAt: `${curY}-${curM}-05T10:00:00Z` },
      { id: 't-net', amount: 1665, type: 'EXPENSE', category: 'Internet', description: 'JioFiber', date: `${curY}-${curM}-03`, accountId: 'acc-hdfc', paymentMethod: 'UPI', createdAt: `${curY}-${curM}-03T10:00:00Z` },
    ];
    const aggregates = computeFinancialAggregates(txs, cats, mockAccounts, mockSettings, 0);
    const ctx = {
      transactions: txs,
      categories: cats,
      accounts: mockAccounts,
      settings: mockSettings,
      aggregates,
      monthlyBudget: 0,
      savingsGoals: mockGoals,
      recurringPayments: mockSubs,
    };

    // 1. Add ₹500 on Zomato -> pending expense draft
    const zomatoDraftRes = processLocalZenoQuery('Add ₹500 on Zomato today', ctx);
    assert.equal(zomatoDraftRes.pendingDraft?.type, 'EXPENSE');
    assert.equal(zomatoDraftRes.pendingDraft?.amount, 500);
    assert.equal(zomatoDraftRes.pendingDraft?.status, 'pending_verification');

    // 2. Casual acknowledgement ("Okay bro") must NOT confirm or cancel the pending draft
    const ack = processLocalZenoQuery('Okay bro', { ...ctx, conversationContext: zomatoDraftRes.updatedContext });
    assert.equal(ack.text, 'Got it!');
    assert.equal(ack.updatedContext?.pendingDraft?.status, 'pending_verification');

    // 3. Conversational correction ("Make it 250", "Use Cash Wallet instead")
    const modAmt = processLocalZenoQuery('Make it 250', { ...ctx, conversationContext: zomatoDraftRes.updatedContext });
    assert.equal(modAmt.pendingDraft?.amount, 250);
    const modAcc = processLocalZenoQuery('Use Cash Wallet instead', { ...ctx, conversationContext: modAmt.updatedContext });
    assert.equal(modAcc.pendingDraft?.accountId, 'acc-cash');

    // 4. Cancel draft
    const cancelRes = processLocalZenoQuery('Cancel this', { ...ctx, conversationContext: modAcc.updatedContext });
    assert.equal(cancelRes.pendingDraft, null);
    assert.ok(cancelRes.text.includes("haven't recorded anything"));

    // 5. Add ₹25,000 salary -> pending income draft
    const incDraftRes = processLocalZenoQuery('Add ₹25,000 salary received today', ctx);
    assert.equal(incDraftRes.pendingDraft?.type, 'INCOME');
    assert.equal(incDraftRes.pendingDraft?.amount, 25000);

    // 6. Duplicate detection warning on existing Swiggy ₹450
    const dupRes = processLocalZenoQuery('Add ₹450 on Swiggy', {
      ...ctx,
      transactions: [
        ...txs,
        { id: 't-dup', amount: 450, type: 'EXPENSE', category: 'Food', description: 'Swiggy', date: `${curY}-${curM}-${String(now.getDate()).padStart(2, '0')}`, accountId: 'acc-hdfc', paymentMethod: 'UPI', createdAt: '' },
      ],
    });
    assert.ok(dupRes.pendingDraft?.duplicateWarning);

    // 7. Real chat bug fixes: Fitness, What u upto, Netflix upcoming event, No-Budget health
    const fitRes = processLocalZenoQuery('Show my spending in Fitness.', ctx);
    assert.ok(fitRes.text.includes('1,500'));

    const smallTalk = processLocalZenoQuery('What u upto?', ctx);
    assert.ok(smallTalk.text.includes('top of your money'));

    const netflixUpcoming = processLocalZenoQuery('Netflix upcoming event', ctx);
    assert.ok(netflixUpcoming.text.includes(futureDueIso));

    const noBudgetRes = processLocalZenoQuery('How healthy is my budget?', ctx);
    assert.ok(noBudgetRes.text.includes("haven't set a monthly budget cap yet"));
    assert.equal(noBudgetRes.cards, undefined);
  });

  it('10. Handles real-chat spelling mistakes, flexible word order, attached currency, incomplete flows & future guards', () => {
    const salaryCat: Category = { id: 'cat-sal', name: 'Salary', icon: 'dollar-sign', color: '#10B981', type: 'income' } as Category;
    const freelanceCat: Category = { id: 'cat-free', name: 'Freelance Income', icon: 'briefcase', color: '#10B981', type: 'income' } as Category;
    const billsCat: Category = { id: 'cat-bill', name: 'Bills & Utilities', icon: 'file-text', color: '#F59E0B', type: 'expense' } as Category;
    const cats = [...mockCategories, salaryCat, freelanceCat, billsCat];
    const aggregates = computeFinancialAggregates(mockTransactions, cats, mockAccounts, mockSettings, 0);
    const ctx = {
      transactions: mockTransactions,
      categories: cats,
      accounts: mockAccounts,
      settings: mockSettings,
      aggregates,
      monthlyBudget: 0,
      savingsGoals: mockGoals,
      recurringPayments: mockSubs,
    };

    // Exact real-chat inputs from Section 17
    const r1 = processLocalZenoQuery('add 6k on google', ctx);
    assert.equal(r1.pendingDraft?.type, 'EXPENSE');
    assert.equal(r1.pendingDraft?.amount, 6000);
    assert.equal(r1.pendingDraft?.description, 'Google');

    const r2 = processLocalZenoQuery('freelancing 10000 yesterday recieved', ctx);
    assert.equal(r2.pendingDraft?.type, 'INCOME');
    assert.equal(r2.pendingDraft?.amount, 10000);

    const r3 = processLocalZenoQuery('freelancing 10000rs yesterday recieved', ctx);
    assert.equal(r3.pendingDraft?.type, 'INCOME');
    assert.equal(r3.pendingDraft?.amount, 10000);

    const r4 = processLocalZenoQuery('freelancing 10000rs yesterday', ctx);
    assert.equal(r4.pendingDraft?.type, 'INCOME');
    assert.equal(r4.pendingDraft?.amount, 10000);

    const r5 = processLocalZenoQuery('add an Income 1000rs frelancing', ctx);
    assert.equal(r5.pendingDraft?.type, 'INCOME');
    assert.equal(r5.pendingDraft?.amount, 1000);

    const r6 = processLocalZenoQuery('deduct 5k on bill', ctx);
    assert.equal(r6.pendingDraft?.type, 'EXPENSE');
    assert.equal(r6.pendingDraft?.amount, 5000);

    const r7 = processLocalZenoQuery('okay np', ctx);
    assert.equal(r7.text, 'No problem!');
    assert.equal(r7.cards, undefined);

    const r8 = processLocalZenoQuery('cant u do it', {
      ...ctx,
      conversationContext: { lastUnresolvedQuery: 'freelancing 10000rs' },
    });
    assert.ok(r8.text.includes('verification card'));

    // Future expected payment must NOT become a completed income draft
    const futureRes = processLocalZenoQuery('Client will pay me ₹5,000 tomorrow', ctx);
    assert.equal(futureRes.pendingDraft, undefined);

    // Incomplete multi-turn flow: "Add income" -> "10000" -> "Freelancing"
    const step1 = processLocalZenoQuery('Add income', ctx);
    assert.ok(step1.text.includes('How much income'));
    const step2 = processLocalZenoQuery('10000', { ...ctx, conversationContext: step1.updatedContext });
    assert.ok(step2.text.includes('Where did you receive'));
    const step3 = processLocalZenoQuery('Freelancing', { ...ctx, conversationContext: step2.updatedContext });
    assert.equal(step3.pendingDraft?.type, 'INCOME');
    assert.equal(step3.pendingDraft?.amount, 10000);
    assert.equal(step3.pendingDraft?.description, 'Freelancing');
  });
});
