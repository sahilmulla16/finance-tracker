import type { Currency, Transaction } from "@/context/FinanceContext";
import { money } from "@/utils/format";
import {
  createOccurrenceKey,
  formatToDateString,
  parseDateString,
  type RecurringPayment,
} from "@/utils/recurringPayments";
import type { ZenoMomentKey } from "./zenoMoments";

export type SubscriptionMomentType = Extract<
  ZenoMomentKey,
  | "renewal_reminder"
  | "upcoming_commitments"
  | "subscription_spending_summary"
>;

export interface SubscriptionMomentCandidate {
  type: SubscriptionMomentType;
  dedupKey: string;
  amountFormatted: string;
  merchant: string;
  category: string;
  count: number;
  subscriptionId?: string;
  daysUntilDue?: number;
  deepLinkRoute: string;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function diffDaysLocal(fromDate: Date, toDateStr: string): number {
  const fromMidnight = new Date(
    fromDate.getFullYear(),
    fromDate.getMonth(),
    fromDate.getDate(),
  );
  const toMidnight = parseDateString(toDateStr);
  return Math.round((toMidnight.getTime() - fromMidnight.getTime()) / MS_PER_DAY);
}

function isOccurrencePaid(
  sub: RecurringPayment,
  dueDateStr: string,
  transactions: Transaction[],
): boolean {
  const occKey = createOccurrenceKey(sub.id, dueDateStr);

  if (
    sub.billingHistory?.some(
      (rec) =>
        rec.status === "PAID" &&
        (rec.occurrenceKey === occKey || rec.date === dueDateStr),
    )
  ) {
    return true;
  }

  return transactions.some((tx) => {
    if (tx.type !== "EXPENSE" || tx.subscriptionId !== sub.id) return false;
    if (tx.occurrenceKey && tx.occurrenceKey === occKey) return true;
    return (
      tx.date === dueDateStr &&
      Math.abs(tx.amount - sub.amount) < 0.01
    );
  });
}

function isCreditCardRepaymentTx(tx: Transaction): boolean {
  if (tx.type !== "EXPENSE") return true;
  const catLower = (tx.category || "").toLowerCase();
  const descLower = (tx.description || "").toLowerCase();
  if (
    catLower.includes("credit card payment") ||
    descLower.includes("credit card bill") ||
    descLower.includes("card repayment")
  ) {
    return true;
  }
  return false;
}

/**
 * 1. Renewal Reminder (Highest priority among subscription moments)
 */
export function evaluateRenewalReminderCandidate(params: {
  recurringPayments: RecurringPayment[];
  transactions: Transaction[];
  defaultCurrency: Currency;
  shownKeys?: Set<string>;
  now?: Date;
}): SubscriptionMomentCandidate | null {
  const {
    recurringPayments,
    transactions,
    defaultCurrency,
    shownKeys = new Set<string>(),
    now = new Date(),
  } = params;

  const eligible: Array<{
    sub: RecurringPayment;
    daysUntilDue: number;
    dedupKey: string;
  }> = [];

  for (const sub of recurringPayments) {
    if (sub.status !== "ACTIVE") continue;
    if (sub.reminderEnabled === false) continue;
    if (!sub.nextDueDate || sub.amount <= 0) continue;

    const reminderDays = Math.max(0, sub.reminderDaysBefore ?? 1);
    const daysUntilDue = diffDaysLocal(now, sub.nextDueDate);
    if (daysUntilDue < 0 || daysUntilDue > reminderDays) continue;

    if (isOccurrencePaid(sub, sub.nextDueDate, transactions)) continue;

    const dedupKey = `renewal_reminder:${sub.id}:${sub.nextDueDate}:${sub.amount}`;
    if (shownKeys.has(dedupKey)) continue;

    eligible.push({ sub, daysUntilDue, dedupKey });
  }

  if (eligible.length === 0) return null;

  // Prefer soonest due date, then highest amount
  eligible.sort((a, b) => {
    if (a.daysUntilDue !== b.daysUntilDue) {
      return a.daysUntilDue - b.daysUntilDue;
    }
    return b.sub.amount - a.sub.amount;
  });

  const top = eligible[0];
  const cur = (top.sub.currency || defaultCurrency) as Currency;

  return {
    type: "renewal_reminder",
    dedupKey: top.dedupKey,
    amountFormatted: money(top.sub.amount, cur),
    merchant: top.sub.name,
    category: top.sub.category || "Subscriptions",
    count: 1,
    subscriptionId: top.sub.id,
    daysUntilDue: top.daysUntilDue,
    deepLinkRoute: `/subscriptions/${top.sub.id}`,
  };
}

/**
 * 2. Upcoming Commitments (Next 7 days, >= 2 active unpaid renewals, same currency)
 */
export function evaluateUpcomingCommitmentsCandidate(params: {
  recurringPayments: RecurringPayment[];
  transactions: Transaction[];
  defaultCurrency: Currency;
  shownKeys?: Set<string>;
  now?: Date;
}): SubscriptionMomentCandidate | null {
  const {
    recurringPayments,
    transactions,
    defaultCurrency,
    shownKeys = new Set<string>(),
    now = new Date(),
  } = params;

  const byCurrency = new Map<Currency, RecurringPayment[]>();

  for (const sub of recurringPayments) {
    if (sub.status !== "ACTIVE") continue;
    if (!sub.nextDueDate || sub.amount <= 0) continue;

    const daysUntilDue = diffDaysLocal(now, sub.nextDueDate);
    if (daysUntilDue < 0 || daysUntilDue > 7) continue;

    if (isOccurrencePaid(sub, sub.nextDueDate, transactions)) continue;

    const cur = (sub.currency || defaultCurrency) as Currency;
    const list = byCurrency.get(cur) || [];
    list.push(sub);
    byCurrency.set(cur, list);
  }

  // Pick default currency group if >= 2, otherwise largest single-currency group >= 2
  let chosenCurrency: Currency | null = null;
  let chosenSubs: RecurringPayment[] = [];

  const defaultGroup = byCurrency.get(defaultCurrency) || [];
  if (defaultGroup.length >= 2) {
    chosenCurrency = defaultCurrency;
    chosenSubs = defaultGroup;
  } else {
    for (const [cur, list] of byCurrency.entries()) {
      if (list.length >= 2 && list.length > chosenSubs.length) {
        chosenCurrency = cur;
        chosenSubs = list;
      }
    }
  }

  if (!chosenCurrency || chosenSubs.length < 2) return null;

  const signature = chosenSubs
    .map((s) => `${s.id}:${s.nextDueDate}:${s.amount}`)
    .sort()
    .join("|");
  const dedupKey = `upcoming_commitments:${chosenCurrency}:${signature}`;
  if (shownKeys.has(dedupKey)) return null;

  const totalAmount = chosenSubs.reduce((sum, s) => sum + s.amount, 0);

  return {
    type: "upcoming_commitments",
    dedupKey,
    amountFormatted: money(totalAmount, chosenCurrency),
    merchant: "Subscriptions",
    category: "Subscriptions",
    count: chosenSubs.length,
    deepLinkRoute: "/subscriptions",
  };
}

/**
 * 3. Subscription Spending Summary (Month-end or first 3 days of next month; recorded transactions only)
 */
export function evaluateSubscriptionSpendingSummaryCandidate(params: {
  recurringPayments: RecurringPayment[];
  transactions: Transaction[];
  defaultCurrency: Currency;
  shownKeys?: Set<string>;
  now?: Date;
}): SubscriptionMomentCandidate | null {
  const {
    recurringPayments,
    transactions,
    defaultCurrency,
    shownKeys = new Set<string>(),
    now = new Date(),
  } = params;

  const year = now.getFullYear();
  const monthIdx = now.getMonth(); // 0-indexed
  const day = now.getDate();
  const daysInCurrentMonth = new Date(year, monthIdx + 1, 0).getDate();

  let targetYear = year;
  let targetMonth = monthIdx + 1;

  if (day >= daysInCurrentMonth - 1) {
    // End of current month
    targetYear = year;
    targetMonth = monthIdx + 1;
  } else if (day <= 3) {
    // Beginning of following month -> summarize previous month
    const prevMonthDate = new Date(year, monthIdx, 0);
    targetYear = prevMonthDate.getFullYear();
    targetMonth = prevMonthDate.getMonth() + 1;
  } else {
    return null;
  }

  const periodKey = `${targetYear}-${String(targetMonth).padStart(2, "0")}`;
  const dedupKey = `subscription_spending_summary:${periodKey}`;
  if (shownKeys.has(dedupKey)) return null;

  const knownSubIds = new Set(recurringPayments.map((s) => s.id));
  const seenTxIds = new Set<string>();
  const seenOccKeys = new Set<string>();
  const paidSubIds = new Set<string>();
  let totalSpent = 0;

  for (const tx of transactions) {
    if (isCreditCardRepaymentTx(tx)) continue;
    if (!tx.date || !tx.date.startsWith(periodKey)) continue;
    if (!tx.subscriptionId || !knownSubIds.has(tx.subscriptionId)) continue;
    if (tx.amount <= 0) continue;

    if (seenTxIds.has(tx.id)) continue;
    if (tx.occurrenceKey) {
      if (seenOccKeys.has(tx.occurrenceKey)) continue;
      seenOccKeys.add(tx.occurrenceKey);
    }
    seenTxIds.add(tx.id);

    totalSpent += tx.amount;
    paidSubIds.add(tx.subscriptionId);
  }

  if (totalSpent <= 0 || paidSubIds.size === 0) return null;

  return {
    type: "subscription_spending_summary",
    dedupKey,
    amountFormatted: money(totalSpent, defaultCurrency),
    merchant: "Subscriptions",
    category: "Subscriptions",
    count: paidSubIds.size,
    deepLinkRoute: "/subscriptions",
  };
}

/**
 * Evaluates all three subscription moments with strict priority:
 * 1. Renewal Reminder
 * 2. Upcoming Commitments
 * 3. Subscription Spending Summary
 */
export function evaluateSubscriptionMoments(params: {
  recurringPayments: RecurringPayment[];
  transactions: Transaction[];
  defaultCurrency: Currency;
  shownKeys?: Set<string>;
  now?: Date;
}): SubscriptionMomentCandidate | null {
  return (
    evaluateRenewalReminderCandidate(params) ||
    evaluateUpcomingCommitmentsCandidate(params) ||
    evaluateSubscriptionSpendingSummaryCandidate(params)
  );
}
