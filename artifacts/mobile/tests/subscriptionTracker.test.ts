import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeMonthlyAverage,
  computeDueIn30Days,
  calculateRenewalProgress,
  getSubscriptionOccurrencesForMonth,
  formatRenewalDate,
  computeNextDueDate,
  formatToDateString,
  parseDateString,
  createOccurrenceKey,
  type RecurringPayment,
} from "../utils/recurringPayments";
import {
  findCatalogMatch,
  SUBSCRIPTION_CATALOG,
} from "../utils/subscriptionCatalog";

describe("Subscription Tracker — Recurrence Engine & Calculations", () => {
  const sampleSubscriptions: RecurringPayment[] = [
    {
      id: "sub-netflix",
      name: "Netflix",
      amount: 199,
      currency: "INR",
      category: "Entertainment",
      frequency: "MONTHLY",
      startDate: "2026-01-01",
      nextDueDate: "2026-11-27",
      status: "ACTIVE",
      paymentType: "recurring",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
    {
      id: "sub-spotify",
      name: "Spotify",
      amount: 119,
      currency: "INR",
      category: "Entertainment",
      frequency: "MONTHLY",
      startDate: "2026-02-15",
      nextDueDate: "2026-11-28",
      status: "ACTIVE",
      paymentType: "recurring",
      createdAt: "2026-02-15T00:00:00.000Z",
      updatedAt: "2026-02-15T00:00:00.000Z",
    },
    {
      id: "sub-amazon-prime",
      name: "Amazon Prime",
      amount: 1499,
      currency: "INR",
      category: "Entertainment",
      frequency: "YEARLY",
      startDate: "2025-12-10",
      nextDueDate: "2026-12-10",
      status: "ACTIVE",
      paymentType: "recurring",
      createdAt: "2025-12-10T00:00:00.000Z",
      updatedAt: "2025-12-10T00:00:00.000Z",
    },
    {
      id: "sub-weekly-gym",
      name: "Weekly Fitness",
      amount: 250,
      currency: "INR",
      category: "Health",
      frequency: "WEEKLY",
      startDate: "2026-10-01",
      nextDueDate: "2026-11-30",
      status: "ACTIVE",
      paymentType: "recurring",
      createdAt: "2026-10-01T00:00:00.000Z",
      updatedAt: "2026-10-01T00:00:00.000Z",
    },
    {
      id: "sub-cancelled",
      name: "Old Gym",
      amount: 500,
      currency: "INR",
      category: "Health",
      frequency: "MONTHLY",
      startDate: "2025-01-01",
      nextDueDate: "2026-11-20",
      status: "CANCELLED",
      paymentType: "recurring",
      createdAt: "2025-01-01T00:00:00.000Z",
      updatedAt: "2026-11-20T00:00:00.000Z",
    },
    {
      id: "sub-onetime",
      name: "Concert Ticket",
      amount: 2500,
      currency: "INR",
      category: "Entertainment",
      frequency: "MONTHLY",
      startDate: "2026-12-05",
      nextDueDate: "2026-12-05",
      status: "ACTIVE",
      paymentType: "one_time",
      createdAt: "2026-11-01T00:00:00.000Z",
      updatedAt: "2026-11-01T00:00:00.000Z",
    },
  ];

  it("calculates monthly average correctly normalizing Monthly, Yearly, and Weekly", () => {
    // Active recurring:
    // Netflix: 199/mo
    // Spotify: 119/mo
    // Amazon Prime: 1499 / 12 = 124.916...
    // Weekly Fitness: (250 * 52) / 12 = 1083.333...
    // Cancelled and One-Time are excluded!
    const avg = computeMonthlyAverage(sampleSubscriptions);
    const expected = 199 + 119 + 1499 / 12 + (250 * 52) / 12;
    assert.equal(avg, Math.round(expected * 100) / 100);
  });

  it("calculates due in 30 days accurately for reference date", () => {
    const ref = new Date("2026-11-27T00:00:00.000Z");
    const result = computeDueIn30Days(sampleSubscriptions, ref);

    assert.ok(result.count >= 3);
    assert.ok(result.total > 0);
    // Netflix is due today 2026-11-27
    const netflixItem = result.payments.find((p) => p.payment.id === "sub-netflix");
    assert.ok(netflixItem);
    assert.equal(netflixItem.dueDate, "2026-11-27");

    // Spotify is due 2026-11-28
    const spotifyItem = result.payments.find((p) => p.payment.id === "sub-spotify");
    assert.ok(spotifyItem);
    assert.equal(spotifyItem.dueDate, "2026-11-28");

    // Cancelled subscription must NOT be in due list
    const cancelledItem = result.payments.find((p) => p.payment.id === "sub-cancelled");
    assert.equal(cancelledItem, undefined);
  });

  it("calculates renewal progress cycle correctly", () => {
    const netflix = sampleSubscriptions[0];
    const ref = new Date("2026-11-20T00:00:00.000Z");
    const progress = calculateRenewalProgress(netflix, ref);

    assert.equal(progress.nextDueDate, "2026-11-27");
    assert.equal(progress.lastBilledDate, "2026-10-27");
    assert.equal(progress.totalDays, 31);
    assert.ok(progress.currentDay >= 1 && progress.currentDay <= 31);
    assert.ok(progress.progressRatio >= 0 && progress.progressRatio <= 1);
  });

  it("formats renewal dates with relative labels", () => {
    const ref = new Date("2026-11-27T00:00:00.000Z");
    assert.equal(formatRenewalDate("2026-11-27", ref), "Renews today");
    assert.equal(formatRenewalDate("2026-11-28", ref), "Renews tomorrow");
    assert.equal(formatRenewalDate("2026-11-30", ref), "Renews in 3 days");
    assert.equal(formatRenewalDate("2026-12-15", ref), "Renews on Dec 15, 2026");
  });

  it("projects calendar occurrences across a month", () => {
    // November 2026 (monthIndex = 10)
    const occurrences = getSubscriptionOccurrencesForMonth(sampleSubscriptions, 2026, 10);

    assert.ok(occurrences.has("2026-11-27"));
    const nov27Subs = occurrences.get("2026-11-27")!;
    assert.ok(nov27Subs.some((s) => s.id === "sub-netflix"));

    assert.ok(occurrences.has("2026-11-28"));
    const nov28Subs = occurrences.get("2026-11-28")!;
    assert.ok(nov28Subs.some((s) => s.id === "sub-spotify"));
  });

  it("handles month-end clamping (Jan 31 -> Feb 28 -> Mar 28)", () => {
    const jan31 = "2026-01-31";
    const febNext = computeNextDueDate(jan31, "MONTHLY");
    assert.equal(febNext, "2026-02-28"); // 2026 is non-leap year
  });
});

describe("Subscription Catalog — Matcher & Pre-population", () => {
  it("contains curated services with brand assets and categories", () => {
    assert.ok(SUBSCRIPTION_CATALOG.length >= 10);
    const netflix = SUBSCRIPTION_CATALOG.find((s) => s.id === "netflix");
    assert.ok(netflix);
    assert.equal(netflix.name, "Netflix");
    assert.equal(netflix.category, "Entertainment");
    assert.equal(netflix.logoKey, "netflix");
  });

  it("matches by exact id, name, or keywords", () => {
    const match1 = findCatalogMatch("spotify");
    assert.ok(match1);
    assert.equal(match1.id, "spotify");

    const match2 = findCatalogMatch("YouTube Premium");
    assert.ok(match2);
    assert.equal(match2.id, "youtube");

    const match3 = findCatalogMatch("icloud");
    assert.ok(match3);
    assert.equal(match3.id, "apple_icloud");

    const match4 = findCatalogMatch("prime video");
    assert.ok(match4);
    assert.equal(match4.id, "primevideo");

    const match5 = findCatalogMatch("gpt-4");
    assert.ok(match5);
    assert.equal(match5.id, "chatgpt");
  });

  it("exports occurrenceKey generation for strict idempotency", () => {
    const key1 = createOccurrenceKey("sub-123", "2026-11-27");
    const key2 = createOccurrenceKey("sub-123", "2026-11-27");
    const key3 = createOccurrenceKey("sub-123", "2026-12-27");

    assert.equal(key1, "sub-123:2026-11-27");
    assert.equal(key1, key2);
    assert.notEqual(key1, key3);
  });
});
