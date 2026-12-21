import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeLegacyTimelineId,
  ONBOARDING_CHALLENGES,
  ONBOARDING_GOALS,
  ONBOARDING_TIMELINES,
  type OnboardingGoalId,
} from "../services/onboardingCatalog";
import {
  computeIllustrativeDailyAverage,
  formatCompactPresetLabel,
  getAdaptiveRulerScale,
  getCurrencyBudgetConfig,
} from "../services/currencyPresets";
import {
  resolveGoalRevealConfig,
  resolveTimelineFocusLabel,
} from "../components/onboarding/personalized-preview/personalizationConfig";

test("All 5 onboarding goals have 5 tailored challenges and 13 rotary timeline stops", () => {
  assert.equal(ONBOARDING_GOALS.length, 5);
  assert.equal(ONBOARDING_TIMELINES.length, 13);
  assert.equal(ONBOARDING_TIMELINES[0].id, "one_week");
  assert.equal(ONBOARDING_TIMELINES[0].unit, "Week");
  assert.equal(ONBOARDING_TIMELINES[1].id, "month_1");
  assert.equal(ONBOARDING_TIMELINES[1].unit, "Month");
  assert.equal(ONBOARDING_TIMELINES[3].id, "month_3");
  assert.equal(ONBOARDING_TIMELINES[3].unit, "Months");
  assert.equal(ONBOARDING_TIMELINES[12].id, "month_12");
  assert.equal(ONBOARDING_TIMELINES[12].months, 12);

  assert.equal(normalizeLegacyTimelineId("three_months"), "month_3");
  assert.equal(normalizeLegacyTimelineId("this_month"), "month_1");
  assert.equal(normalizeLegacyTimelineId("this_year"), "month_12");

  const expectedGoalIds: OnboardingGoalId[] = [
    "track_spending",
    "control_spending",
    "save_money",
    "manage_bills",
    "explore",
  ];

  for (const goalId of expectedGoalIds) {
    assert.ok(
      ONBOARDING_GOALS.some((g) => g.id === goalId),
      `Missing goal ${goalId}`,
    );
    const challenges = ONBOARDING_CHALLENGES[goalId];
    assert.ok(Array.isArray(challenges), `Missing challenges for ${goalId}`);
    assert.equal(challenges.length, 5, `Expected 5 challenges for ${goalId}`);
  }
});

test("Currency-aware budget presets and 30-day daily average calculations", () => {
  const inr = getCurrencyBudgetConfig("INR");
  assert.deepEqual(inr.presets, [10000, 25000, 50000]);
  assert.equal(inr.swipeStep, 500);
  assert.equal(formatCompactPresetLabel(25000, "₹"), "₹25k");

  const usd = getCurrencyBudgetConfig("USD");
  assert.deepEqual(usd.presets, [1000, 2500, 5000]);
  assert.equal(usd.swipeStep, 50);
  assert.equal(formatCompactPresetLabel(2500, "$"), "$2.5k");
  assert.equal(computeIllustrativeDailyAverage(2500, usd.decimals), 83.33);

  const jpy = getCurrencyBudgetConfig("JPY");
  assert.deepEqual(jpy.presets, [100000, 250000, 500000]);
  assert.equal(computeIllustrativeDailyAverage(300000, jpy.decimals), 10000);

  // Adaptive ruler scaling
  assert.deepEqual(getAdaptiveRulerScale("INR", 25000), {
    minorIncrement: 500,
    majorIncrement: 5000,
    minorPerMajor: 10,
  });
  assert.deepEqual(getAdaptiveRulerScale("INR", 1500), {
    minorIncrement: 100,
    majorIncrement: 1000,
    minorPerMajor: 10,
  });
  assert.deepEqual(getAdaptiveRulerScale("INR", 150000), {
    minorIncrement: 1000,
    majorIncrement: 10000,
    minorPerMajor: 10,
  });
  assert.deepEqual(getAdaptiveRulerScale("GBP", 2000), {
    minorIncrement: 25,
    majorIncrement: 250,
    minorPerMajor: 10,
  });
});

test("Personalized Goal Reveal config resolves all 5 goals, challenges, timelines, currencies, and skipped budgets", () => {
  const track = resolveGoalRevealConfig({
    goal: "track_spending",
    challenge: "forget_track",
    timeline: "month_3",
    monthlyBudget: "25000",
    budgetSkipped: false,
    currency: "INR",
  });
  assert.equal(track.headline, "Every expense.\nIn sight.");
  assert.equal(track.outcomeText, "Capture. Understand. Improve.");
  assert.equal(track.timelineLabel, "Your 3-month focus.");
  assert.equal(track.challengeEmphasis, "capture");
  assert.equal(track.hasBudget, true);
  assert.equal(track.budgetAmount, 25000);
  assert.ok(track.formattedBudget?.includes("25,000"));

  const control = resolveGoalRevealConfig({
    goal: "control_spending",
    challenge: "exceed_budget",
    timeline: "one_week",
    monthlyBudget: "2500",
    currency: "USD",
  });
  assert.equal(control.headline, "Spend smarter.\nStay in control.");
  assert.equal(control.outcomeText, "Awareness. Balance. Control.");
  assert.equal(control.timelineLabel, "Your 1-week focus.");
  assert.equal(control.challengeEmphasis, "awareness");
  assert.ok(control.formattedBudget?.startsWith("$"));

  const save = resolveGoalRevealConfig({
    goal: "save_money",
    challenge: "save_consistent",
    timeline: "month_12",
    budgetSkipped: true,
    monthlyBudget: "50000",
    currency: "INR",
  });
  assert.equal(save.headline, "Small steps.\nBigger goals.");
  assert.equal(save.outcomeText, "Start small. Stay consistent.");
  assert.equal(save.timelineLabel, "Your 12-month focus.");
  assert.equal(save.challengeEmphasis, "accumulation");
  assert.equal(save.hasBudget, false);
  assert.equal(save.formattedBudget, null);

  const bills = resolveGoalRevealConfig({
    goal: "manage_bills",
    challenge: "cc_due_dates",
    timeline: "three_months",
    monthlyBudget: "0",
    currency: "EUR",
  });
  assert.equal(bills.headline, "Stay prepared.\nStay ahead.");
  assert.equal(bills.outcomeText, "Know what's coming.");
  assert.equal(bills.timelineLabel, "Your 3-month focus.");
  assert.equal(bills.challengeEmphasis, "reminders");
  assert.equal(bills.hasBudget, false);
  assert.equal(bills.formattedBudget, null);

  const explore = resolveGoalRevealConfig({
    goal: "explore",
    challenge: "just_exploring",
    timeline: "month_6",
    monthlyBudget: "1500000",
    currency: "JPY",
  });
  assert.equal(explore.headline, "Less effort.\nMore clarity.");
  assert.equal(explore.outcomeText, "Track. Understand. Simplify.");
  assert.equal(explore.timelineLabel, null);
  assert.equal(explore.hasBudget, true);
  assert.ok(explore.formattedBudget?.includes("1,500,000"));
  assert.ok(explore.formattedIllustrativeAmount.includes("850"));

  assert.equal(resolveTimelineFocusLabel("track_spending", "exploring"), null);
  assert.equal(resolveTimelineFocusLabel("track_spending", undefined), null);
  assert.equal(resolveTimelineFocusLabel("track_spending", "month_1"), "Your 1-month focus.");
});
