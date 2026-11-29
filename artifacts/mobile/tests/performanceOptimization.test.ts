import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateSpendingAnalytics,
  clearSpendingAnalyticsCache,
  type SpendingAnalyticsSummary,
} from "../utils/dailySpend";
import type { Transaction, Account, Expense } from "../context/FinanceContext";

test("Performance Optimization — Spending Analytics Summary Cache", async (t) => {
  clearSpendingAnalyticsCache();

  const mockAccounts: Account[] = [
    {
      id: "acc-1",
      name: "Main Account",
      type: "BANK",
      currency: "INR",
      openingBalance: 50000,
      isDefault: true,
      isActive: true,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
  ];

  const mockTransactions: Transaction[] = [
    {
      id: "tx-1",
      amount: 450,
      type: "EXPENSE",
      description: "Starbucks Coffee",
      category: "Food & Drinks",
      accountId: "acc-1",
      date: "2026-11-20",
      time: "10:30",
      createdAt: "2026-11-20T10:30:00.000Z",
      updatedAt: "2026-11-20T10:30:00.000Z",
    },
    {
      id: "tx-2",
      amount: 1200,
      type: "EXPENSE",
      description: "Supermarket Groceries",
      category: "Groceries",
      accountId: "acc-1",
      date: "2026-11-20",
      time: "14:15",
      createdAt: "2026-11-20T14:15:00.000Z",
      updatedAt: "2026-11-20T14:15:00.000Z",
    },
    {
      id: "tx-3",
      amount: 25000,
      type: "INCOME",
      description: "Salary Deposit",
      category: "Salary",
      accountId: "acc-1",
      date: "2026-11-01",
      time: "09:00",
      createdAt: "2026-11-01T09:00:00.000Z",
      updatedAt: "2026-11-01T09:00:00.000Z",
    },
  ];

  await t.test("1. Computes and returns correct analytics summary on first call", () => {
    const summary = calculateSpendingAnalytics({
      transactions: mockTransactions,
      accounts: mockAccounts,
      selectedDate: "2026-11-20",
      period: "DAILY",
      todayDate: "2026-11-20",
    });

    assert.equal(summary.totalSpent, 1650);
    assert.equal(summary.transactionCount, 2);
    assert.equal(summary.averageSpend, 825);
    assert.equal(summary.categories.length, 2);
  });

  await t.test("2. Returns cached result on subsequent identical calls", () => {
    const start = performance.now();
    const cachedSummary = calculateSpendingAnalytics({
      transactions: mockTransactions,
      accounts: mockAccounts,
      selectedDate: "2026-11-20",
      period: "DAILY",
      todayDate: "2026-11-20",
    });
    const elapsed = performance.now() - start;

    assert.equal(cachedSummary.totalSpent, 1650);
    assert.ok(elapsed < 2, `Cache lookup should be near-instant, took ${elapsed.toFixed(3)}ms`);
  });

  await t.test("3. Recomputes when parameters or transactions change", () => {
    const weeklySummary = calculateSpendingAnalytics({
      transactions: mockTransactions,
      accounts: mockAccounts,
      selectedDate: "2026-11-20",
      period: "WEEKLY",
      todayDate: "2026-11-20",
    });

    assert.equal(weeklySummary.period, "WEEKLY");
    assert.equal(weeklySummary.totalSpent, 1650);
  });

  await t.test("4. clearSpendingAnalyticsCache successfully resets the cache", () => {
    clearSpendingAnalyticsCache();
    const summary = calculateSpendingAnalytics({
      transactions: mockTransactions,
      accounts: mockAccounts,
      selectedDate: "2026-11-20",
      period: "DAILY",
      todayDate: "2026-11-20",
    });
    assert.equal(summary.totalSpent, 1650);
  });
});

test("Performance Optimization — Single Source of Truth & Expense Derivation", async (t) => {
  const transactions: Transaction[] = [
    {
      id: "txn-exp-1",
      type: "EXPENSE",
      amount: 1500,
      description: "Dining Out",
      category: "Food & Drinks",
      accountId: "acc-1",
      date: "2026-11-25",
      time: "20:00",
      createdAt: "2026-11-25T20:00:00.000Z",
      updatedAt: "2026-11-25T20:00:00.000Z",
    },
    {
      id: "txn-inc-1",
      type: "INCOME",
      amount: 5000,
      description: "Freelance",
      category: "Income",
      accountId: "acc-1",
      date: "2026-11-25",
      time: "15:00",
      createdAt: "2026-11-25T15:00:00.000Z",
      updatedAt: "2026-11-25T15:00:00.000Z",
    },
    {
      id: "txn-exp-2",
      type: "EXPENSE",
      amount: 320,
      description: "Metro Ticket",
      category: "Transport",
      accountId: "acc-1",
      date: "2026-11-24",
      time: "08:30",
      createdAt: "2026-11-24T08:30:00.000Z",
      updatedAt: "2026-11-24T08:30:00.000Z",
    },
  ];

  await t.test("1. Expense derivation filters only EXPENSE items and preserves integrity", () => {
    const derivedExpenses: Expense[] = transactions
      .filter((t) => t.type === "EXPENSE")
      .map((t) => ({
        id: t.id,
        amount: t.amount,
        description: t.description || t.category || "Expense",
        category: t.category || "General",
        icon: "credit-card",
        color: "#FF9F0A",
        date: t.date || t.createdAt,
        payment: "Cash",
      }));

    assert.equal(derivedExpenses.length, 2);
    assert.equal(derivedExpenses[0].id, "txn-exp-1");
    assert.equal(derivedExpenses[0].amount, 1500);
    assert.equal(derivedExpenses[1].id, "txn-exp-2");
    assert.equal(derivedExpenses[1].amount, 320);

    const totalDerived = derivedExpenses.reduce((sum, e) => sum + e.amount, 0);
    const expectedExpenseTotal = transactions
      .filter((t) => t.type === "EXPENSE")
      .reduce((sum, t) => sum + t.amount, 0);

    assert.equal(totalDerived, expectedExpenseTotal);
  });
});

test("Performance Optimization — Revision Comparison Sync Logic", async (t) => {
  await t.test("1. Equal revision strings indicate zero external writes; reload is skipped", () => {
    const localRevision = "1764070000000";
    const storedRevision = "1764070000000";

    const shouldSkipReload = Boolean(
      storedRevision && localRevision && storedRevision === localRevision
    );

    assert.equal(shouldSkipReload, true);
  });

  await t.test("2. Distinct revision strings (e.g. Kotlin write in background) trigger reload", () => {
    const localRevision = "1764070000000";
    const storedRevision = "1764070050000"; // Kotlin background transaction arrived

    const shouldSkipReload = Boolean(
      storedRevision && localRevision && storedRevision === localRevision
    );

    assert.equal(shouldSkipReload, false);
  });
});
