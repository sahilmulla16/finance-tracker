// Live FinanceContext-backed financial snapshot for Zeno AI cards.
// Falls back safely with zero NaN when a user has empty data.

import type {
  Account,
  Category,
  RecurringPayment,
  SavingsGoal,
  Transaction,
} from "@/context/FinanceContext";

let activeCurrencyCode = "INR";
let activeCurrencySymbol = "₹";
let activeLocale = "en-IN";

export const getActiveCurrencyCode = () => activeCurrencyCode;
export const getActiveCurrencySymbol = () => activeCurrencySymbol;

export const cash = (n: number) =>
  (n < 0 ? "−" : "") +
  activeCurrencySymbol +
  Math.abs(Number.isFinite(n) ? n : 0).toLocaleString(activeLocale, {
    maximumFractionDigits: 2,
  });

export const percent = (part: number, totalVal: number) =>
  totalVal > 0 ? Math.round((100 * part) / totalVal) + "%" : "0%";

export const signed = (n: number) => (n > 0 ? "+" : "") + cash(n);
export const sum = (a: number[]) => a.reduce((s, n) => s + (Number.isFinite(n) ? n : 0), 0);

export const palette = [
  "#ff7b22",
  "#16b783",
  "#4886ef",
  "#a86ae5",
  "#eb548d",
  "#149ba9",
];

export type Entry = {
  day: number;
  merchant: string;
  cat: number;
  amount: number;
  hour: number;
  account: number;
  id: number;
};

export let names: string[] = [
  "Food",
  "Groceries",
  "Transport",
  "Shopping",
  "Entertainment",
];
export let wallets: string[] = ["Main"];
export let balance: number[] = [0];
export let available: number = 0;
export let ledger: Entry[] = [];
export const total = (list: Entry[]) => sum(list.map((e) => e.amount));
export let merchants: string[] = [];
export let byCategory: number[] = [0, 0, 0, 0, 0];
export let spent: number = 0;
export let budget: number = 0;
export let previous: number[] = [0, 0, 0, 0, 0];
export let prior: number = 0;

export let subscriptions: Array<{
  title: string;
  day: number;
  amount: number;
  note: string;
}> = [];

export let payments: Array<{
  title: string;
  day: number;
  amount: number;
  note: string;
}> = [];

export let bills: number = 0;
export let living: number = 0;
export let saving: number = 0;
export let safe: number = 0;
export let incoming: number = 0;
export let discretionary: number = 0;
export let forecast: number = 0;
export let week: Entry[] = [];
export const weeks = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export let opportunities: Array<{
  title: string;
  detail: string;
  amount: number;
}> = [];

export let goalData: Array<{
  name: string;
  target: number;
  saved: number;
}> = [];

const CURRENCY_MAP: Record<string, { symbol: string; locale: string }> = {
  INR: { symbol: "₹", locale: "en-IN" },
  USD: { symbol: "$", locale: "en-US" },
  EUR: { symbol: "€", locale: "en-IE" },
  GBP: { symbol: "£", locale: "en-GB" },
  AED: { symbol: "د.إ", locale: "en-AE" },
  CAD: { symbol: "CA$", locale: "en-CA" },
  AUD: { symbol: "A$", locale: "en-AU" },
  JPY: { symbol: "¥", locale: "ja-JP" },
};

export interface LiveFinanceSnapshotInput {
  transactions: Transaction[];
  accounts: Account[];
  categories: Category[];
  savingsGoals: SavingsGoal[];
  recurringPayments: RecurringPayment[];
  monthlyBudget: number;
  currency?: string;
}

/**
 * Synchronizes all live FinanceContext data into the Zeno AI insight card snapshot.
 */
export function syncLiveWallet(input: LiveFinanceSnapshotInput): void {
  const code = input.currency || "INR";
  const curr = CURRENCY_MAP[code] || CURRENCY_MAP.INR;
  activeCurrencyCode = code;
  activeCurrencySymbol = curr.symbol;
  activeLocale = curr.locale;

  const now = new Date();
  const currYear = now.getFullYear();
  const currMonth = now.getMonth();
  const prevDate = new Date(currYear, currMonth - 1, 1);
  const prevYear = prevDate.getFullYear();
  const prevMonth = prevDate.getMonth();
  const currentDay = now.getDate();

  // 1. Accounts / wallets & real balances (computed from openingBalance + transactions)
  if (input.accounts.length > 0) {
    const runningBal = new Map<string, number>();
    for (const a of input.accounts) {
      runningBal.set(a.id, Number(a.openingBalance) || 0);
    }
    for (const tx of input.transactions) {
      const amt = Number(tx.amount) || 0;
      if (tx.type === "EXPENSE" && tx.accountId && runningBal.has(tx.accountId)) {
        runningBal.set(tx.accountId, (runningBal.get(tx.accountId) || 0) - amt);
      } else if (tx.type === "INCOME" && tx.accountId && runningBal.has(tx.accountId)) {
        runningBal.set(tx.accountId, (runningBal.get(tx.accountId) || 0) + amt);
      } else if (tx.type === "TRANSFER") {
        if (tx.fromAccountId && runningBal.has(tx.fromAccountId)) {
          runningBal.set(tx.fromAccountId, (runningBal.get(tx.fromAccountId) || 0) - amt);
        }
        if (tx.toAccountId && runningBal.has(tx.toAccountId)) {
          runningBal.set(tx.toAccountId, (runningBal.get(tx.toAccountId) || 0) + amt);
        }
      }
    }
    wallets = input.accounts.map((a) => a.name);
    balance = input.accounts.map((a) => {
      const val = runningBal.get(a.id) ?? 0;
      const isCredit = a.type === "CREDIT" || (a.type === "CARD" && a.cardType === "CREDIT");
      return isCredit ? -Math.abs(val) : val;
    });
  } else {
    wallets = ["No accounts"];
    balance = [0];
  }
  available = sum(balance);

  // Build quick account index lookup
  const accountIndexById = new Map<string, number>();
  input.accounts.forEach((a, idx) => accountIndexById.set(a.id, idx));

  // 2. Partition current-month and previous-month expenses
  const currMonthExpenses: Transaction[] = [];
  const prevMonthExpenses: Transaction[] = [];
  let currMonthIncome = 0;

  for (const tx of input.transactions) {
    const d = new Date(tx.date);
    if (isNaN(d.getTime())) continue;
    if (d.getFullYear() === currYear && d.getMonth() === currMonth) {
      if (tx.type === "EXPENSE") currMonthExpenses.push(tx);
      else if (tx.type === "INCOME") currMonthIncome += Number(tx.amount) || 0;
    } else if (
      d.getFullYear() === prevYear &&
      d.getMonth() === prevMonth &&
      tx.type === "EXPENSE"
    ) {
      prevMonthExpenses.push(tx);
    }
  }

  // 3. Determine top categories from live expenses (or fallback to user categories)
  const catTotalsCurr = new Map<string, number>();
  const catTotalsPrev = new Map<string, number>();

  for (const tx of currMonthExpenses) {
    const label = tx.category?.trim() || "Other";
    catTotalsCurr.set(label, (catTotalsCurr.get(label) || 0) + (Number(tx.amount) || 0));
  }
  for (const tx of prevMonthExpenses) {
    const label = tx.category?.trim() || "Other";
    catTotalsPrev.set(label, (catTotalsPrev.get(label) || 0) + (Number(tx.amount) || 0));
  }

  const sortedCatNames = [...catTotalsCurr.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([k]) => k);

  if (sortedCatNames.length > 0) {
    names = sortedCatNames;
  } else if (input.categories.length > 0) {
    names = input.categories
      .filter((c) => c.type === "expense" || c.type === "both" || !c.type)
      .slice(0, 5)
      .map((c) => c.name);
  } else {
    names = ["Food", "Groceries", "Transport", "Shopping", "Entertainment"];
  }

  const catIndexByName = new Map<string, number>();
  names.forEach((n, idx) => catIndexByName.set(n.toLowerCase(), idx));

  // 4. Ledger entries (current month expenses)
  ledger = currMonthExpenses
    .map((tx, idx): Entry => {
      const d = new Date(tx.date);
      const timeMatch = String(tx.time || "").match(/(\d{1,2}):(\d{2})/);
      const hour = timeMatch ? Math.min(23, Math.max(0, Number(timeMatch[1]))) : 12;
      const catLabel = (tx.category?.trim() || "Other").toLowerCase();
      const cat = catIndexByName.get(catLabel) ?? 0;
      const acc = accountIndexById.get(tx.accountId || "") ?? 0;
      return {
        id: idx,
        day: isNaN(d.getTime()) ? currentDay : d.getDate(),
        merchant: tx.description?.trim() || tx.category || "Expense",
        cat,
        amount: Number(tx.amount) || 0,
        hour,
        account: acc,
      };
    })
    .sort((a, b) => b.day - a.day || b.hour - a.hour);

  merchants = [...new Set(ledger.map((e) => e.merchant))];

  // 5. Category totals & budget
  byCategory = names.map((n) => catTotalsCurr.get(n) || 0);
  spent = total(ledger);
  budget = input.monthlyBudget > 0 ? input.monthlyBudget : spent;
  previous = names.map((n) => catTotalsPrev.get(n) || 0);
  prior = sum(previous);

  // 6. Active subscriptions & upcoming payments
  const activeSubs = (input.recurringPayments || []).filter(
    (rp) => rp.status === "ACTIVE",
  );
  subscriptions = activeSubs.map((rp) => {
    const d = rp.nextDueDate ? new Date(rp.nextDueDate) : null;
    const dueDay = d && !isNaN(d.getTime()) ? d.getDate() : 1;
    return {
      title: rp.name,
      day: dueDay,
      amount: Number(rp.amount) || 0,
      note: rp.frequency === "YEARLY" ? "Annual subscription" : "Monthly subscription",
    };
  });
  payments = [...subscriptions].sort((a, b) => a.day - b.day);
  bills = sum(payments.map((p) => p.amount));

  // 7. Savings goals & forecast metrics
  goalData = (input.savingsGoals || []).map((g) => ({
    name: g.name,
    target: Number(g.targetAmount) || 0,
    saved: Number(g.currentAmount) || 0,
  }));
  saving = sum(goalData.map((g) => Math.max(0, g.target - g.saved) > 0 ? Math.min(g.saved, 5000) : 0));

  const avgDailySpend = currentDay > 0 ? spent / currentDay : 0;
  const daysInMonth = new Date(currYear, currMonth + 1, 0).getDate();
  const remainingDays = Math.max(0, daysInMonth - currentDay);
  living = Math.round(avgDailySpend * remainingDays);
  discretionary = Math.round(spent * 0.25);
  incoming = Math.round(currMonthIncome);
  safe = Math.round(available - bills - living - saving);
  forecast = Math.round(safe);

  // 8. Last 7 days entries
  week = ledger.filter((e) => e.day >= Math.max(1, currentDay - 6));

  // 9. Actionable savings opportunities derived from top live categories & subscriptions
  const opps: Array<{ title: string; detail: string; amount: number }> = [];
  if (names[0] && byCategory[0] > 0) {
    const saveAmt = Math.round(byCategory[0] * 0.15);
    opps.push({
      title: `Trim ${names[0]}`,
      detail: `Cut 15% from your ${cash(byCategory[0])} ${names[0].toLowerCase()} spend this month.`,
      amount: saveAmt,
    });
  }
  if (names[1] && byCategory[1] > 0) {
    const saveAmt = Math.round(byCategory[1] * 0.12);
    opps.push({
      title: `Optimize ${names[1]}`,
      detail: `Saving 12% on ${names[1].toLowerCase()} adds up every month.`,
      amount: saveAmt,
    });
  }
  if (subscriptions.length > 0) {
    const topSub = [...subscriptions].sort((a, b) => b.amount - a.amount)[0];
    opps.push({
      title: `Review ${topSub.title}`,
      detail: `Pausing unused subscriptions saves ${cash(topSub.amount)}/cycle.`,
      amount: topSub.amount,
    });
  }
  opportunities = opps;
}

export const purchase = (s: string) => {
  const m = s.replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(k|lakh)?/i);
  return m
    ? Math.min(
        99999999,
        Math.round(
          +m[1] * (m[2]?.toLowerCase() === "k" ? 1000 : m[2] ? 100000 : 1),
        ),
      )
    : 5000;
};
