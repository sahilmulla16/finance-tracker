/**
 * Zeno AI 2.0 — Shared Local Financial Intelligence Layer
 *
 * Pure deterministic analytics, behaviour profiling, anomaly detection,
 * money leaks, predictive cash-flow, Safe-to-Spend, and feature advisors.
 * Operates strictly on canonical local financial data with zero network calls.
 */

import type {
  Account,
  Category,
  SavingsGoal,
  Transaction,
  UserSettings,
} from '@/context/FinanceContext';
import {
  computeDueIn30Days,
  computeMonthlyAverage,
  parseDateString,
  type RecurringPayment,
} from '@/utils/recurringPayments';

export function computeSingleAccountBalance(
  account: Account,
  transactions: Transaction[],
): number {
  let bal = Number(account.openingBalance) || 0;
  for (const t of transactions) {
    if ((t as any).status === 'FAILED' || (t as any).status === 'CANCELLED') continue;
    const amt = Math.abs(Number(t.amount)) || 0;
    if (t.type === 'INCOME' && t.accountId === account.id) bal += amt;
    else if (t.type === 'EXPENSE' && t.accountId === account.id) bal -= amt;
    else if (t.type === 'TRANSFER') {
      if (t.fromAccountId === account.id || t.accountId === account.id) bal -= amt;
      if (t.toAccountId === account.id) bal += amt;
    }
  }
  return bal;
}

export function computeTotalLiquidBalance(
  accounts: Account[],
  transactions: Transaction[],
): number {
  return accounts
    .filter((a) => {
      const t = String(a.type).toUpperCase();
      return t !== 'CREDIT_CARD' && t !== 'CREDIT';
    })
    .reduce((sum, acc) => sum + computeSingleAccountBalance(acc, transactions), 0);
}

// ── Transaction Hygiene Filters ──────────────────────────────────────────────

export function isValidExpense(tx: Transaction): boolean {
  if (tx.type !== 'EXPENSE') return false;
  if ((tx as any).status === 'FAILED' || (tx as any).status === 'CANCELLED' || (tx as any).status === 'SCHEDULED') return false;
  const iso = txIsoDate(tx);
  if (iso && iso > toIso(new Date())) return false; // Exclude future-dated scheduled entries from completed history
  const desc = (tx.description || '').toLowerCase();
  const cat = (tx.category || '').toLowerCase();
  // Exclude internal transfers, credit card repayments, and goal internal transfers
  if (
    cat === 'transfer' ||
    /\b(internal transfer|self transfer|credit card bill|card repayment|cc payment)\b/i.test(desc)
  ) {
    return false;
  }
  return Math.abs(Number(tx.amount)) > 0;
}

export function isValidIncome(tx: Transaction): boolean {
  if (tx.type !== 'INCOME') return false;
  if ((tx as any).status === 'FAILED' || (tx as any).status === 'CANCELLED') return false;
  const desc = (tx.description || '').toLowerCase();
  const cat = (tx.category || '').toLowerCase();
  if (
    cat === 'transfer' ||
    /\b(refund|reversal|cashback|self transfer|internal transfer)\b/i.test(desc)
  ) {
    return false;
  }
  return Math.abs(Number(tx.amount)) > 0;
}

export function txIsoDate(tx: Transaction): string {
  return (tx.date || tx.createdAt || '').slice(0, 10);
}

function toIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// ── 1. Personal Spending Behaviour Engine ────────────────────────────────────

export interface SpendingBehaviourProfile {
  hasSufficientHistory: boolean;
  daysObserved: number;
  avgDailySpend: number;
  avgWeeklySpend: number;
  avgMonthlySpend: number;
  typicalWeekdaySpend: number;
  typicalWeekendSpend: number;
  medianTransactionAmount: number;
  topMerchants: Array<{ name: string; count: number; total: number }>;
  topAccount: { id: string; name: string; count: number; total: number } | null;
  categoryBaselines: Record<string, { avgMonthly: number; medianTx: number; count: number }>;
  salaryPattern: {
    detected: boolean;
    typicalDayOfMonth: number | null;
    avgSalary: number;
    lastSalaryDate: string | null;
    isConsistent: boolean;
  };
}

export function buildSpendingBehaviourProfile(
  transactions: Transaction[],
  accounts: Account[],
  now: Date = new Date(),
): SpendingBehaviourProfile {
  const expenses = transactions.filter(isValidExpense);
  const incomes = transactions.filter(isValidIncome);

  if (expenses.length === 0) {
    return {
      hasSufficientHistory: false,
      daysObserved: 0,
      avgDailySpend: 0,
      avgWeeklySpend: 0,
      avgMonthlySpend: 0,
      typicalWeekdaySpend: 0,
      typicalWeekendSpend: 0,
      medianTransactionAmount: 0,
      topMerchants: [],
      topAccount: null,
      categoryBaselines: {},
      salaryPattern: {
        detected: false,
        typicalDayOfMonth: null,
        avgSalary: 0,
        lastSalaryDate: null,
        isConsistent: false,
      },
    };
  }

  const dailyTotals = new Map<string, number>();
  const weekdayTotals: number[] = [];
  const weekendTotals: number[] = [];
  const allAmounts: number[] = [];
  const merchantStats = new Map<string, { count: number; total: number }>();
  const accountStats = new Map<string, { count: number; total: number }>();
  const categoryAmounts = new Map<string, { total: number; amounts: number[]; months: Set<string> }>();

  for (const tx of expenses) {
    const amt = Math.abs(Number(tx.amount)) || 0;
    const iso = txIsoDate(tx);
    if (!iso || amt <= 0) continue;

    allAmounts.push(amt);
    dailyTotals.set(iso, (dailyTotals.get(iso) || 0) + amt);

    const merch = (tx.description || tx.category || 'Expense').trim();
    const mKey = merch.toLowerCase();
    const prevM = merchantStats.get(mKey) || { count: 0, total: 0 };
    merchantStats.set(mKey, { count: prevM.count + 1, total: prevM.total + amt });

    if (tx.accountId) {
      const prevA = accountStats.get(tx.accountId) || { count: 0, total: 0 };
      accountStats.set(tx.accountId, { count: prevA.count + 1, total: prevA.total + amt });
    }

    const cat = tx.category || 'Other';
    const catEntry = categoryAmounts.get(cat) || { total: 0, amounts: [], months: new Set<string>() };
    catEntry.total += amt;
    catEntry.amounts.push(amt);
    catEntry.months.add(iso.slice(0, 7));
    categoryAmounts.set(cat, catEntry);
  }

  for (const [iso, total] of dailyTotals.entries()) {
    const d = parseDateString(iso);
    const dow = d.getDay();
    if (dow === 0 || dow === 6) weekendTotals.push(total);
    else weekdayTotals.push(total);
  }

  const daysObserved = dailyTotals.size;
  const totalSpend = allAmounts.reduce((s, a) => s + a, 0);
  const avgDailySpend = daysObserved > 0 ? totalSpend / Math.max(daysObserved, 1) : 0;
  const avgWeeklySpend = avgDailySpend * 7;

  const distinctMonths = new Set(expenses.map((t) => txIsoDate(t).slice(0, 7)).filter(Boolean));
  const avgMonthlySpend = distinctMonths.size > 0 ? totalSpend / distinctMonths.size : totalSpend;

  const typicalWeekdaySpend =
    weekdayTotals.length > 0 ? weekdayTotals.reduce((s, a) => s + a, 0) / weekdayTotals.length : 0;
  const typicalWeekendSpend =
    weekendTotals.length > 0 ? weekendTotals.reduce((s, a) => s + a, 0) / weekendTotals.length : 0;

  const topMerchants = Array.from(merchantStats.entries())
    .map(([name, st]) => ({ name, count: st.count, total: st.total }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  let topAccount: SpendingBehaviourProfile['topAccount'] = null;
  for (const [accId, st] of accountStats.entries()) {
    if (!topAccount || st.count > topAccount.count) {
      const acc = accounts.find((a) => a.id === accId);
      topAccount = { id: accId, name: acc?.name || 'Account', count: st.count, total: st.total };
    }
  }

  const categoryBaselines: SpendingBehaviourProfile['categoryBaselines'] = {};
  for (const [cat, entry] of categoryAmounts.entries()) {
    categoryBaselines[cat] = {
      avgMonthly: entry.total / Math.max(entry.months.size, 1),
      medianTx: median(entry.amounts),
      count: entry.amounts.length,
    };
  }

  // Salary detection
  const salaryTxs = incomes
    .filter(
      (t) =>
        (t.category || '').toLowerCase().includes('salary') ||
        /\b(salary|payroll|stipend|wages)\b/i.test(t.description || ''),
    )
    .sort((a, b) => txIsoDate(b).localeCompare(txIsoDate(a)));

  let salaryPattern: SpendingBehaviourProfile['salaryPattern'] = {
    detected: false,
    typicalDayOfMonth: null,
    avgSalary: 0,
    lastSalaryDate: null,
    isConsistent: false,
  };

  if (salaryTxs.length >= 2) {
    const days = salaryTxs.slice(0, 6).map((t) => parseDateString(txIsoDate(t)).getDate());
    const avgSalary =
      salaryTxs.slice(0, 6).reduce((s, t) => s + Math.abs(Number(t.amount)), 0) /
      Math.min(salaryTxs.length, 6);
    const typicalDayOfMonth = Math.round(median(days));
    const maxSpread = Math.max(...days) - Math.min(...days);
    salaryPattern = {
      detected: true,
      typicalDayOfMonth,
      avgSalary,
      lastSalaryDate: txIsoDate(salaryTxs[0]),
      isConsistent: maxSpread <= 5,
    };
  } else if (salaryTxs.length === 1) {
    salaryPattern = {
      detected: true,
      typicalDayOfMonth: parseDateString(txIsoDate(salaryTxs[0])).getDate(),
      avgSalary: Math.abs(Number(salaryTxs[0].amount)),
      lastSalaryDate: txIsoDate(salaryTxs[0]),
      isConsistent: false,
    };
  }

  return {
    hasSufficientHistory: expenses.length >= 5 && daysObserved >= 3,
    daysObserved,
    avgDailySpend,
    avgWeeklySpend,
    avgMonthlySpend,
    typicalWeekdaySpend,
    typicalWeekendSpend,
    medianTransactionAmount: median(allAmounts),
    topMerchants,
    topAccount,
    categoryBaselines,
    salaryPattern,
  };
}

// ── 2. Spending Anomaly Detection ────────────────────────────────────────────

export interface SpendingAnomaly {
  kind: 'high_expense' | 'category_surge' | 'weekend_spike';
  title: string;
  explanation: string;
  currentAmount: number;
  baselineAmount: number;
  percentDiff: number;
  relatedTransactionIds: string[];
}

export function detectSpendingAnomalies(
  transactions: Transaction[],
  profile: SpendingBehaviourProfile,
  now: Date = new Date(),
): SpendingAnomaly[] {
  if (!profile.hasSufficientHistory) return [];

  const anomalies: SpendingAnomaly[] = [];
  const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const thisMonthExpenses = transactions.filter(
    (t) => isValidExpense(t) && txIsoDate(t).startsWith(currentMonthPrefix),
  );

  // A. Unusually high individual transaction (>= 3x user's median & >= 500)
  const threshold = Math.max(500, profile.medianTransactionAmount * 3);
  const highTxs = thisMonthExpenses
    .filter((t) => Math.abs(Number(t.amount)) >= threshold)
    .sort((a, b) => Math.abs(Number(b.amount)) - Math.abs(Number(a.amount)));

  if (highTxs.length > 0) {
    const top = highTxs[0];
    const amt = Math.abs(Number(top.amount));
    const pct =
      profile.medianTransactionAmount > 0
        ? Math.round(((amt - profile.medianTransactionAmount) / profile.medianTransactionAmount) * 100)
        : 0;
    anomalies.push({
      kind: 'high_expense',
      title: `Unusually high expense: ${top.description || top.category}`,
      explanation: `This transaction is ${pct}% above your typical median purchase.`,
      currentAmount: amt,
      baselineAmount: Math.round(profile.medianTransactionAmount),
      percentDiff: pct,
      relatedTransactionIds: [top.id],
    });
  }

  // B. Category surge (> 40% above historical monthly average)
  const catCurrent = new Map<string, { total: number; ids: string[] }>();
  for (const tx of thisMonthExpenses) {
    const cat = tx.category || 'Other';
    const entry = catCurrent.get(cat) || { total: 0, ids: [] };
    entry.total += Math.abs(Number(tx.amount));
    entry.ids.push(tx.id);
    catCurrent.set(cat, entry);
  }

  for (const [cat, cur] of catCurrent.entries()) {
    const base = profile.categoryBaselines[cat];
    if (base && base.avgMonthly > 200 && base.count >= 3 && cur.total > base.avgMonthly * 1.4) {
      const pct = Math.round(((cur.total - base.avgMonthly) / base.avgMonthly) * 100);
      anomalies.push({
        kind: 'category_surge',
        title: `${cat} is ${pct}% above your usual pace`,
        explanation: `You've spent ${Math.round(cur.total).toLocaleString()} on ${cat} this month vs your historical average of ${Math.round(base.avgMonthly).toLocaleString()}.`,
        currentAmount: cur.total,
        baselineAmount: Math.round(base.avgMonthly),
        percentDiff: pct,
        relatedTransactionIds: cur.ids.slice(0, 10),
      });
    }
  }

  return anomalies.slice(0, 3);
}

// ── 3. Explain Why Spending Increased ────────────────────────────────────────

export interface SpendingIncreaseExplanation {
  currentTotal: number;
  previousTotal: number;
  diffAmount: number;
  diffPercent: number;
  periodLabel: string;
  previousPeriodLabel: string;
  topContributors: Array<{
    category: string;
    diff: number;
    shareOfIncreasePercent: number;
  }>;
}

export function explainSpendingChange(
  transactions: Transaction[],
  categoryFilter?: string,
  now: Date = new Date(),
): SpendingIncreaseExplanation {
  const dayOfMonth = now.getDate();
  const curYear = now.getFullYear();
  const curMonth = now.getMonth();
  const prevMonth = curMonth === 0 ? 11 : curMonth - 1;
  const prevYear = curMonth === 0 ? curYear - 1 : curYear;

  const curPrefix = `${curYear}-${String(curMonth + 1).padStart(2, '0')}`;
  const prevPrefix = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}`;
  const prevDaysInMonth = new Date(prevYear, prevMonth + 1, 0).getDate();
  const comparableDay = Math.min(dayOfMonth, prevDaysInMonth);

  let currentTotal = 0;
  let previousTotal = 0;
  const curByCat = new Map<string, number>();
  const prevByCat = new Map<string, number>();

  for (const tx of transactions) {
    if (!isValidExpense(tx)) continue;
    if (categoryFilter && !(tx.category || '').toLowerCase().includes(categoryFilter.toLowerCase())) {
      continue;
    }
    const iso = txIsoDate(tx);
    const amt = Math.abs(Number(tx.amount));
    const cat = tx.category || 'Other';

    if (iso.startsWith(curPrefix)) {
      currentTotal += amt;
      curByCat.set(cat, (curByCat.get(cat) || 0) + amt);
    } else if (iso.startsWith(prevPrefix)) {
      const txDay = Number(iso.slice(8, 10)) || 1;
      if (txDay <= comparableDay) {
        previousTotal += amt;
        prevByCat.set(cat, (prevByCat.get(cat) || 0) + amt);
      }
    }
  }

  const diffAmount = currentTotal - previousTotal;
  const diffPercent = previousTotal > 0 ? Math.round((diffAmount / previousTotal) * 100) : 0;

  const allCats = new Set([...curByCat.keys(), ...prevByCat.keys()]);
  const contributors: SpendingIncreaseExplanation['topContributors'] = [];

  for (const cat of allCats) {
    const diff = (curByCat.get(cat) || 0) - (prevByCat.get(cat) || 0);
    if ((diffAmount >= 0 && diff > 0) || (diffAmount < 0 && diff < 0)) {
      const share = diffAmount !== 0 ? Math.round((Math.abs(diff) / Math.abs(diffAmount)) * 100) : 0;
      contributors.push({ category: cat, diff, shareOfIncreasePercent: share });
    }
  }

  contributors.sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));

  return {
    currentTotal,
    previousTotal,
    diffAmount,
    diffPercent,
    periodLabel: `1–${dayOfMonth} this month`,
    previousPeriodLabel: `1–${comparableDay} last month`,
    topContributors: contributors.slice(0, 4),
  };
}

// ── 4. Smart Money Leaks ─────────────────────────────────────────────────────

export interface MoneyLeakInsight {
  label: string;
  count: number;
  totalAmount: number;
  potentialMonthlySavings: number;
  potentialAnnualSavings: number;
  transactionIds: string[];
}

export function detectMoneyLeaks(
  transactions: Transaction[],
  now: Date = new Date(),
): MoneyLeakInsight[] {
  const curPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const thisMonth = transactions.filter(
    (t) => isValidExpense(t) && txIsoDate(t).startsWith(curPrefix),
  );

  const buckets: Array<{ label: string; regex: RegExp; maxPerTx: number }> = [
    { label: 'Tea, Coffee & Snacks', regex: /\b(tea|chai|coffee|starbucks|cafe|chaayos|bakery|snack)\b/i, maxPerTx: 600 },
    { label: 'Food Delivery', regex: /\b(swiggy|zomato|eatclub|dominos)\b/i, maxPerTx: 1200 },
    { label: 'Quick Commerce', regex: /\b(blinkit|zepto|instamart|dunzo)\b/i, maxPerTx: 1000 },
  ];

  const leaks: MoneyLeakInsight[] = [];

  for (const b of buckets) {
    const matched = thisMonth.filter(
      (t) =>
        Math.abs(Number(t.amount)) <= b.maxPerTx &&
        (b.regex.test(t.description || '') || b.regex.test(t.category || '')),
    );
    if (matched.length >= 4) {
      const total = matched.reduce((s, t) => s + Math.abs(Number(t.amount)), 0);
      const monthlyCut = Math.round(total * 0.2);
      leaks.push({
        label: b.label,
        count: matched.length,
        totalAmount: total,
        potentialMonthlySavings: monthlyCut,
        potentialAnnualSavings: monthlyCut * 12,
        transactionIds: matched.map((t) => t.id),
      });
    }
  }

  return leaks.sort((a, b) => b.totalAmount - a.totalAmount);
}

// ── 5. Predictive Cash Flow & Safe-to-Spend ──────────────────────────────────

export interface CashFlowAndSafeToSpend {
  liquidBalance: number;
  upcomingCommitments: number;
  estimatedRemainingLivingExpenses: number;
  plannedSavings: number;
  expectedFutureIncome: number;
  projectedMonthEndBalance: number;
  safeToSpend: number;
  confidence: 'high' | 'medium' | 'low';
  assumptions: string[];
}

export function computeSafeToSpendAndForecast(params: {
  accounts: Account[];
  transactions: Transaction[];
  recurringPayments?: RecurringPayment[];
  savingsGoals?: SavingsGoal[];
  profile: SpendingBehaviourProfile;
  now?: Date;
}): CashFlowAndSafeToSpend {
  const now = params.now || new Date();
  const totalLiquidBalance = computeTotalLiquidBalance(params.accounts, params.transactions);

  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysRemaining = Math.max(0, daysInMonth - now.getDate());

  // Upcoming unpaid commitments within remaining days of this month
  const endOfMonthIso = toIso(new Date(now.getFullYear(), now.getMonth() + 1, 0));
  const todayIso = toIso(now);
  const upcomingCommitments = (params.recurringPayments || [])
    .filter(
      (p) =>
        (p.status === 'ACTIVE' || !p.status) &&
        p.nextDueDate >= todayIso &&
        p.nextDueDate <= endOfMonthIso,
    )
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  // Conservative variable living spend for remaining days (excluding one-off large spikes)
  const dailyVariableRate =
    params.profile.hasSufficientHistory
      ? Math.min(params.profile.avgDailySpend, params.profile.medianTransactionAmount * 2.5 || params.profile.avgDailySpend)
      : 0;
  const estimatedRemainingLivingExpenses = Math.round(dailyVariableRate * daysRemaining);

  // Planned savings for active goals with target dates
  const plannedSavings = Math.round(
    (params.savingsGoals || [])
      .filter((g) => g.currentAmount < g.targetAmount && g.targetDate && g.targetDate >= todayIso)
      .reduce((sum, g) => {
        const remainingGoal = Math.max(0, g.targetAmount - g.currentAmount);
        const daysLeft = Math.max(
          1,
          Math.ceil((parseDateString(g.targetDate!).getTime() - now.getTime()) / (1000 * 60 * 60 * 24)),
        );
        const monthlyNeed = Math.min(remainingGoal, (remainingGoal / daysLeft) * Math.max(daysRemaining, 1));
        return sum + monthlyNeed;
      }, 0),
  );

  // Expected income only if consistent salary pattern hasn't arrived yet this month
  const curPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const salaryAlreadyReceivedThisMonth =
    params.profile.salaryPattern.lastSalaryDate?.startsWith(curPrefix) ?? false;

  const expectedFutureIncome =
    params.profile.salaryPattern.detected &&
    params.profile.salaryPattern.isConsistent &&
    !salaryAlreadyReceivedThisMonth &&
    (params.profile.salaryPattern.typicalDayOfMonth || 32) >= now.getDate()
      ? Math.round(params.profile.salaryPattern.avgSalary)
      : 0;

  const safeToSpend = Math.max(
    0,
    Math.round(
      totalLiquidBalance - upcomingCommitments - estimatedRemainingLivingExpenses - plannedSavings,
    ),
  );

  const projectedMonthEndBalance = Math.round(
    totalLiquidBalance +
      expectedFutureIncome -
      upcomingCommitments -
      estimatedRemainingLivingExpenses -
      plannedSavings,
  );

  const confidence: 'high' | 'medium' | 'low' =
    params.profile.daysObserved >= 20
      ? 'high'
      : params.profile.daysObserved >= 7
        ? 'medium'
        : 'low';

  const assumptions = [
    `Liquid balance excludes credit limits`,
    `Upcoming unpaid bills this month: ${upcomingCommitments.toLocaleString()}`,
    `Estimated living expenses for ${daysRemaining} remaining days: ${estimatedRemainingLivingExpenses.toLocaleString()}`,
  ];
  if (plannedSavings > 0) assumptions.push(`Planned goal allocations: ${plannedSavings.toLocaleString()}`);
  if (expectedFutureIncome > 0) assumptions.push(`Expected salary credit: ${expectedFutureIncome.toLocaleString()}`);

  return {
    liquidBalance: totalLiquidBalance,
    upcomingCommitments,
    estimatedRemainingLivingExpenses,
    plannedSavings,
    expectedFutureIncome,
    projectedMonthEndBalance,
    safeToSpend,
    confidence,
    assumptions,
  };
}

// ── 6. Smart Saving Goal Advisor ─────────────────────────────────────────────

export interface GoalAdvice {
  goal: SavingsGoal;
  percentComplete: number;
  remainingAmount: number;
  daysLeft: number | null;
  dailyRequired: number | null;
  weeklyRequired: number | null;
  status: 'completed' | 'overdue' | 'on_track' | 'no_deadline';
}

export function analyzeSavingGoal(goal: SavingsGoal, now: Date = new Date()): GoalAdvice {
  const remainingAmount = Math.max(0, goal.targetAmount - goal.currentAmount);
  const percentComplete =
    goal.targetAmount > 0 ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100)) : 0;

  if (remainingAmount === 0) {
    return {
      goal,
      percentComplete: 100,
      remainingAmount: 0,
      daysLeft: 0,
      dailyRequired: 0,
      weeklyRequired: 0,
      status: 'completed',
    };
  }

  if (!goal.targetDate) {
    return {
      goal,
      percentComplete,
      remainingAmount,
      daysLeft: null,
      dailyRequired: null,
      weeklyRequired: null,
      status: 'no_deadline',
    };
  }

  const target = parseDateString(goal.targetDate);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysLeft = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (daysLeft < 0) {
    return {
      goal,
      percentComplete,
      remainingAmount,
      daysLeft,
      dailyRequired: null,
      weeklyRequired: null,
      status: 'overdue',
    };
  }

  const effectiveDays = Math.max(1, daysLeft);
  return {
    goal,
    percentComplete,
    remainingAmount,
    daysLeft,
    dailyRequired: Math.ceil(remainingAmount / effectiveDays),
    weeklyRequired: Math.ceil((remainingAmount / effectiveDays) * 7),
    status: 'on_track',
  };
}

// ── 7. Smart Subscription Intelligence ───────────────────────────────────────

export interface SubscriptionIntelligenceSummary {
  activeCount: number;
  cancelledCount: number;
  monthlyNormalizedCost: number;
  annualNormalizedCost: number;
  dueIn30DaysTotal: number;
  upcoming7Days: RecurringPayment[];
  mostExpensive: RecurringPayment | null;
  overlappingCategories: Array<{ category: string; items: RecurringPayment[]; monthlyTotal: number }>;
}

export function analyzeSubscriptions(
  recurringPayments: RecurringPayment[],
  now: Date = new Date(),
): SubscriptionIntelligenceSummary {
  const active = recurringPayments.filter((p) => p.status === 'ACTIVE' || !p.status);
  const cancelled = recurringPayments.filter((p) => p.status === 'CANCELLED');

  const monthlyNormalizedCost = Math.round(computeMonthlyAverage(active));
  const annualNormalizedCost = monthlyNormalizedCost * 12;
  const dueIn30DaysTotal = Math.round(computeDueIn30Days(active, now).total);

  const todayIso = toIso(now);
  const next7 = new Date(now);
  next7.setDate(next7.getDate() + 7);
  const next7Iso = toIso(next7);

  const upcoming7Days = active
    .filter((p) => p.nextDueDate >= todayIso && p.nextDueDate <= next7Iso)
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));

  const mostExpensive =
    active.length > 0
      ? [...active].sort((a, b) => (Number(b.amount) || 0) - (Number(a.amount) || 0))[0]
      : null;

  const byCat = new Map<string, RecurringPayment[]>();
  for (const sub of active) {
    const cat = sub.category || 'Other';
    const list = byCat.get(cat) || [];
    list.push(sub);
    byCat.set(cat, list);
  }

  const overlappingCategories = Array.from(byCat.entries())
    .filter(([, items]) => items.length >= 2)
    .map(([category, items]) => ({
      category,
      items,
      monthlyTotal: Math.round(computeMonthlyAverage(items)),
    }));

  return {
    activeCount: active.length,
    cancelledCount: cancelled.length,
    monthlyNormalizedCost,
    annualNormalizedCost,
    dueIn30DaysTotal,
    upcoming7Days,
    mostExpensive,
    overlappingCategories,
  };
}

// ── 8. Financial Rhythm & Habit Indicator ────────────────────────────────────

export interface FinancialRhythmSummary {
  highestSpendDayOfWeek: string | null;
  highestSpendDate: { date: string; amount: number } | null;
  noSpendDaysThisMonth: number;
  postSalarySpend7Days: number | null;
}

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function analyzeFinancialRhythm(
  transactions: Transaction[],
  profile: SpendingBehaviourProfile,
  now: Date = new Date(),
): FinancialRhythmSummary {
  const expenses = transactions.filter(isValidExpense);
  const curPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const dowTotals = [0, 0, 0, 0, 0, 0, 0];
  const dateTotals = new Map<string, number>();
  const thisMonthActiveDates = new Set<string>();

  for (const tx of expenses) {
    const iso = txIsoDate(tx);
    if (!iso) continue;
    const amt = Math.abs(Number(tx.amount));
    const d = parseDateString(iso);
    dowTotals[d.getDay()] += amt;
    dateTotals.set(iso, (dateTotals.get(iso) || 0) + amt);
    if (iso.startsWith(curPrefix)) {
      thisMonthActiveDates.add(iso);
    }
  }

  let maxDowIdx = -1;
  let maxDowVal = 0;
  for (let i = 0; i < 7; i++) {
    if (dowTotals[i] > maxDowVal) {
      maxDowVal = dowTotals[i];
      maxDowIdx = i;
    }
  }

  let highestSpendDate: { date: string; amount: number } | null = null;
  for (const [date, amount] of dateTotals.entries()) {
    if (!highestSpendDate || amount > highestSpendDate.amount) {
      highestSpendDate = { date, amount };
    }
  }

  const noSpendDaysThisMonth = Math.max(0, now.getDate() - thisMonthActiveDates.size);

  let postSalarySpend7Days: number | null = null;
  if (profile.salaryPattern.lastSalaryDate) {
    const salDate = parseDateString(profile.salaryPattern.lastSalaryDate);
    const endWin = new Date(salDate);
    endWin.setDate(endWin.getDate() + 7);
    const salIso = profile.salaryPattern.lastSalaryDate;
    const endIso = toIso(endWin);
    postSalarySpend7Days = expenses
      .filter((t) => {
        const d = txIsoDate(t);
        return d >= salIso && d <= endIso;
      })
      .reduce((s, t) => s + Math.abs(Number(t.amount)), 0);
  }

  return {
    highestSpendDayOfWeek: maxDowIdx >= 0 ? WEEKDAY_NAMES[maxDowIdx] : null,
    highestSpendDate,
    noSpendDaysThisMonth,
    postSalarySpend7Days,
  };
}
