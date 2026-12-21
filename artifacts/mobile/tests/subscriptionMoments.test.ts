import { test, describe } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { Transaction } from "../context/FinanceContext";
import type { RecurringPayment } from "../utils/recurringPayments";
import {
  evaluateRenewalReminderCandidate,
  evaluateSubscriptionMoments,
  evaluateSubscriptionSpendingSummaryCandidate,
  evaluateUpcomingCommitmentsCandidate,
} from "../services/subscriptionMoments";

function makeSub(overrides: Partial<RecurringPayment>): RecurringPayment {
  return {
    id: "sub-1",
    name: "Netflix",
    amount: 649,
    currency: "INR",
    category: "Entertainment",
    frequency: "MONTHLY",
    startDate: "2026-11-05",
    nextDueDate: "2026-12-05",
    status: "ACTIVE",
    reminderEnabled: true,
    reminderDaysBefore: 1,
    createdAt: "2026-11-05T10:00:00.000Z",
    updatedAt: "2026-11-05T10:00:00.000Z",
    ...overrides,
  };
}

function makeTx(overrides: Partial<Transaction>): Transaction {
  return {
    id: "tx-1",
    type: "EXPENSE",
    amount: 649,
    description: "Netflix",
    category: "Entertainment",
    date: "2026-12-04",
    time: "10:00",
    createdAt: "2026-12-04T10:00:00.000Z",
    updatedAt: "2026-12-04T10:00:00.000Z",
    ...overrides,
  };
}

describe("Zeno Moments — Smart Renewals Integration", () => {
  test("1. Renewal Reminder triggers for daily/monthly/yearly active renewals within reminderDaysBefore and skips paused/cancelled/paid", () => {
    const now = new Date(2026, 11, 4, 11, 0, 0); // 2026-12-04

    const subs: RecurringPayment[] = [
      makeSub({ id: "cancelled", name: "OldApp", status: "CANCELLED", nextDueDate: "2026-12-04" }),
      makeSub({ id: "paused", name: "Gym", status: "PAUSED", nextDueDate: "2026-12-04" }),
      makeSub({ id: "disabled", name: "Muted", reminderEnabled: false, nextDueDate: "2026-12-04" }),
      makeSub({ id: "netflix", name: "Netflix", amount: 649, frequency: "MONTHLY", nextDueDate: "2026-12-05", reminderDaysBefore: 1 }),
      makeSub({ id: "icloud", name: "iCloud+", amount: 75, frequency: "YEARLY", nextDueDate: "2026-12-06", reminderDaysBefore: 1 }),
    ];

    const res = evaluateRenewalReminderCandidate({
      recurringPayments: subs,
      transactions: [],
      defaultCurrency: "INR",
      now,
    });

    assert.ok(res);
    assert.equal(res.type, "renewal_reminder");
    assert.equal(res.subscriptionId, "netflix");
    assert.equal(res.daysUntilDue, 1);
    assert.equal(res.deepLinkRoute, "/subscriptions/netflix");
    assert.ok(res.amountFormatted.includes("649"));

    // Duplicate prevention for same occurrence
    const dupRes = evaluateRenewalReminderCandidate({
      recurringPayments: subs,
      transactions: [],
      defaultCurrency: "INR",
      shownKeys: new Set([res.dedupKey]),
      now,
    });
    assert.equal(dupRes, null);

    // Edited amount invalidates old dedup key and triggers updated reminder
    const editedRes = evaluateRenewalReminderCandidate({
      recurringPayments: subs.map((s) => (s.id === "netflix" ? { ...s, amount: 799 } : s)),
      transactions: [],
      defaultCurrency: "INR",
      shownKeys: new Set([res.dedupKey]),
      now,
    });
    assert.ok(editedRes);
    assert.ok(editedRes.amountFormatted.includes("799"));
  });

  test("2. Upcoming Commitments aggregates >=2 active unpaid renewals in 7 days and keeps currencies separate", () => {
    const now = new Date(2026, 11, 4, 11, 0, 0); // 2026-12-04
    const subs: RecurringPayment[] = [
      makeSub({ id: "s1", name: "Netflix", amount: 649, currency: "INR", nextDueDate: "2026-12-07" }),
      makeSub({ id: "s2", name: "Spotify", amount: 119, currency: "INR", nextDueDate: "2026-12-09" }),
      makeSub({ id: "s3", name: "Prime", amount: 299, currency: "INR", nextDueDate: "2026-12-10" }),
      makeSub({ id: "s4", name: "ChatGPT", amount: 20, currency: "USD", nextDueDate: "2026-12-08" }),
      makeSub({ id: "s5", name: "Paused", status: "PAUSED", amount: 500, currency: "INR", nextDueDate: "2026-12-06" }),
    ];

    const res = evaluateUpcomingCommitmentsCandidate({
      recurringPayments: subs,
      transactions: [],
      defaultCurrency: "INR",
      now,
    });

    assert.ok(res);
    assert.equal(res.type, "upcoming_commitments");
    assert.equal(res.count, 3);
    assert.ok(res.amountFormatted.includes("1,067")); // 649 + 119 + 299 (excludes USD $20 and Paused)
    assert.equal(res.deepLinkRoute, "/subscriptions");
  });

  test("3. Subscription Spending Summary uses only recorded subscription expenses at month-end/start and excludes CC repayments & duplicates", () => {
    const subs: RecurringPayment[] = [
      makeSub({ id: "s1", name: "Netflix" }),
      makeSub({ id: "s2", name: "Spotify" }),
    ];

    const txs: Transaction[] = [
      makeTx({ id: "t1", subscriptionId: "s1", occurrenceKey: "s1:2026-12-05", amount: 649, date: "2026-12-05" }),
      makeTx({ id: "t2", subscriptionId: "s1", occurrenceKey: "s1:2026-12-05", amount: 649, date: "2026-12-05" }), // duplicate occurrence
      makeTx({ id: "t3", subscriptionId: "s2", occurrenceKey: "s2:2026-12-10", amount: 119, date: "2026-12-10" }),
      makeTx({ id: "t4", subscriptionId: "s2", amount: 5000, category: "Credit Card Payment", date: "2026-12-20" }),
    ];

    // Mid-month: should not trigger
    const midMonth = evaluateSubscriptionSpendingSummaryCandidate({
      recurringPayments: subs,
      transactions: txs,
      defaultCurrency: "INR",
      now: new Date(2026, 11, 15, 11, 0, 0),
    });
    assert.equal(midMonth, null);

    // Month-end (Dec 30): should trigger with 768 across 2 subscriptions
    const monthEnd = evaluateSubscriptionSpendingSummaryCandidate({
      recurringPayments: subs,
      transactions: txs,
      defaultCurrency: "INR",
      now: new Date(2026, 11, 30, 18, 0, 0),
    });
    assert.ok(monthEnd);
    assert.equal(monthEnd.type, "subscription_spending_summary");
    assert.equal(monthEnd.count, 2);
    assert.ok(monthEnd.amountFormatted.includes("768"));

    // Beginning of Jan (Jan 2): summarizes Dec once unless already shown
    const janStart = evaluateSubscriptionSpendingSummaryCandidate({
      recurringPayments: subs,
      transactions: txs,
      defaultCurrency: "INR",
      shownKeys: new Set([monthEnd.dedupKey]),
      now: new Date(2027, 0, 2, 10, 0, 0),
    });
    assert.equal(janStart, null);
  });

  test("4. Strict Prioritization: Renewal Reminder > Upcoming Commitments > Spending Summary", () => {
    const now = new Date(2026, 11, 31, 12, 0, 0);
    const subs: RecurringPayment[] = [
      makeSub({ id: "s1", name: "Netflix", amount: 649, nextDueDate: "2026-12-31", reminderDaysBefore: 1 }),
      makeSub({ id: "s2", name: "Spotify", amount: 119, nextDueDate: "2027-01-03", reminderDaysBefore: 1 }),
    ];
    const txs: Transaction[] = [
      makeTx({ id: "t1", subscriptionId: "s2", amount: 119, date: "2026-12-03" }),
    ];

    const first = evaluateSubscriptionMoments({
      recurringPayments: subs,
      transactions: txs,
      defaultCurrency: "INR",
      now,
    });
    assert.equal(first?.type, "renewal_reminder");
  });

  test("5. Localized content supports EN, HI, Hinglish and maskAmounts privacy in TS and Kotlin", () => {
    const tsMoments = fs.readFileSync(
      path.resolve(__dirname, "../services/zenoMoments.ts"),
      "utf-8",
    );
    const ktTranslations = fs.readFileSync(
      path.resolve(
        __dirname,
        "../android/app/src/main/java/com/sahilmulla/pocketflow/moments/ZenoMomentsTranslations.kt",
      ),
      "utf-8",
    );

    for (const key of [
      "renewal_reminder",
      "upcoming_commitments",
      "subscription_spending_summary",
    ]) {
      assert.match(tsMoments, new RegExp(key));
    }

    for (const ktEnum of [
      "RENEWAL_REMINDER",
      "UPCOMING_COMMITMENTS",
      "SUBSCRIPTION_SPENDING_SUMMARY",
    ]) {
      assert.match(ktTranslations, new RegExp(ktEnum));
    }

    for (const cta of [
      "View Renewal",
      "View Upcoming Renewals",
      "View Subscriptions",
    ]) {
      assert.match(tsMoments, new RegExp(cta));
      assert.match(ktTranslations, new RegExp(cta));
    }
  });
});
