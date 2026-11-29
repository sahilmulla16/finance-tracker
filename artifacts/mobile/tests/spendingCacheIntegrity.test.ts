import test from "node:test";
import assert from "node:assert/strict";
import { calculateSpendingAnalytics, clearSpendingAnalyticsCache } from "../utils/dailySpend";
import type { Transaction, Account } from "../context/FinanceContext";

test("spending cache follows immutable financial snapshots and all edited records", () => {
  clearSpendingAnalyticsCache();
  const base = { type: "EXPENSE", category: "Food", accountId: "a", date: "2026-11-20", createdAt: "2026-11-20T10:00:00Z" };
  const transactions = [{ ...base, id: "first", amount: 100 }, { ...base, id: "second", amount: 200 }] as Transaction[];
  const accounts = [{ id: "a", name: "Bank", type: "BANK" }] as Account[];
  const args = { transactions, accounts, period: "DAILY" as const, selectedDate: "2026-11-20", todayDate: "2026-11-20" };
  const initial = calculateSpendingAnalytics(args);
  assert.equal(initial.totalSpent, 300);
  assert.equal(calculateSpendingAnalytics(args), initial);
  const edited = [transactions[0], { ...transactions[1], amount: 900 }];
  assert.equal(calculateSpendingAnalytics({ ...args, transactions: edited }).totalSpent, 1000);
  assert.equal(calculateSpendingAnalytics({ ...args, transactions: edited.map(t => ({ ...t, amount: 50 })) }).totalSpent, 100);
  assert.equal(calculateSpendingAnalytics({ ...args, transactions: [transactions[0]] }).totalSpent, 100);
  assert.equal(calculateSpendingAnalytics({ ...args, transactions: [] }).totalSpent, 0);
  assert.equal(calculateSpendingAnalytics({ ...args, transactions: [...transactions] }).totalSpent, 300);
  assert.equal(calculateSpendingAnalytics({ ...args, transactions: [transactions[0], { ...transactions[1], date: "2026-11-21" }] }).totalSpent, 100);
  const changedAccounts = calculateSpendingAnalytics({ ...args, accounts: [{ ...accounts[0], name: "Renamed" }] });
  assert.notEqual(changedAccounts, initial);
  assert.equal(changedAccounts.totalSpent, 300);
  // A failed write leaves the original snapshot intact.
  assert.equal(calculateSpendingAnalytics(args), initial);
});

test("spending cache refreshes LRU order on hits", () => {
  clearSpendingAnalyticsCache();
  const transactions: Transaction[] = [], accounts: Account[] = [];
  const args = { transactions, accounts, period: "MONTHLY" as const, selectedDate: "2026-01-01", todayDate: "2026-11-20" };
  const first = calculateSpendingAnalytics(args);
  for (let year = 2000; year < 2029; year++) calculateSpendingAnalytics({ ...args, selectedDate: `${year}-02-01` });
  assert.equal(calculateSpendingAnalytics(args), first);
  calculateSpendingAnalytics({ ...args, selectedDate: "2030-02-01" });
  assert.equal(calculateSpendingAnalytics(args), first);
});
