import test from "node:test";
import assert from "node:assert/strict";
import { Transaction } from "../context/FinanceContext";
import {
  evaluateMoneyArchitectEligibility,
  filterValidCompletedTransactions,
  loadMoneyArchitectRecommendationState,
  snoozeMoneyArchitectRecommendation,
  dismissMoneyArchitectRecommendation,
  markMoneyArchitectCompleted,
  markMoneyArchitectReviewed,
  resetInMemoryMoneyArchitectRecCache,
} from "../services/ai/moneyArchitectAdvisor";
import { understandQuery } from "../services/ai/nluEngine";
import type { MoneyArchitectState } from "../services/ai/moneyArchitectEngine";

const DAY_MS = 24 * 60 * 60 * 1000;

function makeTx(
  index: number,
  daysAgo: number,
  nowMs: number,
  overrides: Partial<Transaction & { status?: string }> = {},
): Transaction & { status?: string } {
  const ts = nowMs - daysAgo * DAY_MS;
  const isoDate = new Date(ts).toISOString().slice(0, 10);
  return {
    id: `tx-${index}-${daysAgo}`,
    type: "EXPENSE",
    amount: 250 + index * 10,
    description: `Expense ${index}`,
    category: "Food",
    date: isoDate,
    time: "12:00",
    createdAt: new Date(ts).toISOString(),
    updatedAt: new Date(ts).toISOString(),
    ...overrides,
  };
}

test("new user (<30 days, <20 transactions) is not recommended Money Architect", () => {
  const nowMs = Date.UTC(2026, 10, 29, 12, 0, 0);
  const txs = [makeTx(1, 5, nowMs), makeTx(2, 2, nowMs)];
  const result = evaluateMoneyArchitectEligibility({
    transactions: txs,
    recState: {},
    nowMs,
  });
  assert.equal(result.kind, "none");
  assert.equal(result.reason, "insufficient_transactions");
});

test("user with 30+ days history but <20 valid completed transactions is not recommended", () => {
  const nowMs = Date.UTC(2026, 10, 29, 12, 0, 0);
  const validTxs = Array.from({ length: 15 }, (_, i) =>
    makeTx(i + 1, i === 0 ? 35 : i + 1, nowMs),
  );
  // Add invalid entries: failed, cancelled, transfer, future-dated, duplicate
  const invalidTxs: Array<Transaction & { status?: string }> = [
    makeTx(90, 10, nowMs, { status: "FAILED" }),
    makeTx(91, 9, nowMs, { notes: "Cancelled by bank" }),
    makeTx(92, 8, nowMs, { type: "TRANSFER", fromAccountId: "a1", toAccountId: "a2" }),
    makeTx(93, -3, nowMs), // future scheduled
    { ...validTxs[0], id: "dup-1" }, // exact duplicate fingerprint
  ];

  const filtered = filterValidCompletedTransactions(
    [...validTxs, ...invalidTxs],
    nowMs,
  );
  assert.equal(filtered.length, 15);

  const result = evaluateMoneyArchitectEligibility({
    transactions: [...validTxs, ...invalidTxs],
    recState: {},
    nowMs,
  });
  assert.equal(result.kind, "none");
  assert.equal(result.validTransactionCount, 15);
  assert.equal(result.reason, "insufficient_transactions");
});

test("user with >=30 days and >=20 valid transactions receives intro recommendation", () => {
  const nowMs = Date.UTC(2026, 10, 29, 12, 0, 0);
  const txs = Array.from({ length: 22 }, (_, i) =>
    makeTx(i + 1, i === 0 ? 32 : i + 1, nowMs),
  );
  const result = evaluateMoneyArchitectEligibility({
    transactions: txs,
    recState: {},
    nowMs,
  });
  assert.equal(result.kind, "intro");
  assert.ok(result.trackingDays >= 30);
  assert.equal(result.validTransactionCount, 22);
});

test("snooze suppresses recommendation for 7 days and resumes afterward", async () => {
  resetInMemoryMoneyArchitectRecCache();
  const nowMs = Date.UTC(2026, 10, 29, 12, 0, 0);
  const txs = Array.from({ length: 22 }, (_, i) =>
    makeTx(i + 1, i === 0 ? 35 : i + 1, nowMs),
  );

  await snoozeMoneyArchitectRecommendation(7, nowMs);
  const persisted = await loadMoneyArchitectRecommendationState();

  const duringSnooze = evaluateMoneyArchitectEligibility({
    transactions: txs,
    recState: persisted,
    nowMs: nowMs + 3 * DAY_MS,
  });
  assert.equal(duringSnooze.kind, "none");
  assert.equal(duringSnooze.reason, "snoozed");

  const afterSnooze = evaluateMoneyArchitectEligibility({
    transactions: txs,
    recState: persisted,
    nowMs: nowMs + 8 * DAY_MS,
  });
  assert.equal(afterSnooze.kind, "intro");
});

test("dismiss permanently suppresses introductory recommendations", async () => {
  resetInMemoryMoneyArchitectRecCache();
  const nowMs = Date.UTC(2026, 10, 29, 12, 0, 0);
  const txs = Array.from({ length: 25 }, (_, i) =>
    makeTx(i + 1, i === 0 ? 40 : i + 1, nowMs),
  );

  await dismissMoneyArchitectRecommendation();
  const persisted = await loadMoneyArchitectRecommendationState();

  const result = evaluateMoneyArchitectEligibility({
    transactions: txs,
    recState: persisted,
    nowMs: nowMs + 60 * DAY_MS,
  });
  assert.equal(result.kind, "none");
  assert.equal(result.reason, "dismissed");
});

test("completed Money Architecture stops intro and triggers monthly review after 30 days with new activity", async () => {
  resetInMemoryMoneyArchitectRecCache();
  const completedAt = Date.UTC(2026, 9, 1, 12, 0, 0); // Oct 1
  const reviewNow = completedAt + 31 * DAY_MS; // Nov 1

  const txs = Array.from({ length: 24 }, (_, i) =>
    makeTx(i + 1, i === 0 ? 60 : i, reviewNow),
  );

  await markMoneyArchitectCompleted(completedAt);
  const recState = await loadMoneyArchitectRecommendationState();

  const before30Days = evaluateMoneyArchitectEligibility({
    transactions: txs,
    recState,
    architectState: { isCompleted: true } as MoneyArchitectState,
    nowMs: completedAt + 15 * DAY_MS,
  });
  assert.equal(before30Days.kind, "none");
  assert.equal(before30Days.reason, "already_completed");

  const at31Days = evaluateMoneyArchitectEligibility({
    transactions: txs,
    recState,
    architectState: { isCompleted: true } as MoneyArchitectState,
    nowMs: reviewNow,
  });
  assert.equal(at31Days.kind, "monthly_review");

  await markMoneyArchitectReviewed(reviewNow);
  const updatedRec = await loadMoneyArchitectRecommendationState();
  const rightAfterReview = evaluateMoneyArchitectEligibility({
    transactions: txs,
    recState: updatedRec,
    architectState: { isCompleted: true } as MoneyArchitectState,
    nowMs: reviewNow + DAY_MS,
  });
  assert.equal(rightAfterReview.kind, "none");
});

test("explicit Money Architect chat requests bypass 30-day threshold in NLU", () => {
  const queries = [
    "Build my money architecture",
    "Show my money architecture",
    "Review my financial plan",
    "How much financial runway do I have?",
    "Show my Burn, Runway, Build and Play",
    "Help me build financial safety",
    "Mera financial plan dikhao",
  ];

  for (const q of queries) {
    const understanding = understandQuery(q, {
      categories: [],
      accounts: [],
      transactions: [],
    });
    assert.equal(
      understanding.intent,
      "money_architect",
      `Expected "${q}" to resolve to money_architect, got ${understanding.intent}`,
    );
  }
});
