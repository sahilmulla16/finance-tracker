import type { Currency } from "@/context/FinanceContext";
import { money } from "@/utils/format";
import {
  normalizeLegacyTimelineId,
  ONBOARDING_TIMELINES,
  type OnboardingGoalId,
  type OnboardingTimelineId,
} from "@/services/onboardingCatalog";

export type ChallengeEmphasis =
  | "capture"
  | "organization"
  | "awareness"
  | "accumulation"
  | "reminders"
  | "simplicity";

export interface GoalRevealConfig {
  goal: OnboardingGoalId;
  headline: string;
  outcomeText: string;
  timelineLabel: string | null;
  hasBudget: boolean;
  budgetAmount: number | null;
  formattedBudget: string | null;
  currency: Currency;
  challengeId: string | undefined;
  challengeEmphasis: ChallengeEmphasis;
  illustrativeAmount: number;
  formattedIllustrativeAmount: string;
}

const GOAL_COPY: Record<
  OnboardingGoalId,
  { headline: string; outcomeText: string; defaultEmphasis: ChallengeEmphasis }
> = {
  track_spending: {
    headline: "Every expense.\nIn sight.",
    outcomeText: "Capture. Understand. Improve.",
    defaultEmphasis: "organization",
  },
  control_spending: {
    headline: "Spend smarter.\nStay in control.",
    outcomeText: "Awareness. Balance. Control.",
    defaultEmphasis: "awareness",
  },
  save_money: {
    headline: "Small steps.\nBigger goals.",
    outcomeText: "Start small. Stay consistent.",
    defaultEmphasis: "accumulation",
  },
  manage_bills: {
    headline: "Stay prepared.\nStay ahead.",
    outcomeText: "Know what's coming.",
    defaultEmphasis: "reminders",
  },
  explore: {
    headline: "Less effort.\nMore clarity.",
    outcomeText: "Track. Understand. Simplify.",
    defaultEmphasis: "simplicity",
  },
};

const CHALLENGE_EMPHASIS_MAP: Record<string, ChallengeEmphasis> = {
  // track_spending
  small_upi: "capture",
  forget_track: "capture",
  unknown_spend: "organization",
  spend_surprises: "awareness",
  spend_first: "organization",
  // control_spending
  small_add_up: "capture",
  exceed_budget: "awareness",
  lose_daily: "awareness",
  notice_late: "reminders",
  budgets_hard: "simplicity",
  // save_money
  save_consistent: "accumulation",
  spend_before_save: "awareness",
  no_clear_goal: "accumulation",
  lose_motivation: "accumulation",
  how_much_save: "organization",
  // manage_bills
  forget_renewals: "reminders",
  bills_surprise: "reminders",
  many_recurring: "organization",
  cc_due_dates: "reminders",
  need_reminders: "reminders",
  // explore
  simpler_tracking: "capture",
  better_insights: "organization",
  better_habits: "accumulation",
  auto_tracking: "capture",
  just_exploring: "simplicity",
};

const ILLUSTRATIVE_SAMPLE_BY_CURRENCY: Record<Currency, number> = {
  INR: 240,
  USD: 14.5,
  EUR: 12.5,
  GBP: 11.0,
  AED: 35,
  CAD: 16,
  AUD: 18,
  JPY: 850,
};

export function resolveTimelineFocusLabel(
  goal: OnboardingGoalId,
  timeline?: OnboardingTimelineId,
): string | null {
  if (goal === "explore" || !timeline || timeline === "exploring") {
    return null;
  }
  const normalized = normalizeLegacyTimelineId(timeline);
  if (!normalized || normalized === "exploring") {
    return null;
  }
  const match = ONBOARDING_TIMELINES.find((opt) => opt.id === normalized);
  if (!match) return null;
  if (match.id === "one_week") return "Your 1-week focus.";
  return `Your ${match.valueText}-month focus.`;
}

export function resolveGoalRevealConfig({
  goal = "explore",
  challenge,
  timeline,
  monthlyBudget,
  budgetSkipped = false,
  currency = "INR",
}: {
  goal?: OnboardingGoalId;
  challenge?: string;
  timeline?: OnboardingTimelineId;
  monthlyBudget?: string | number;
  budgetSkipped?: boolean;
  currency?: Currency;
}): GoalRevealConfig {
  const safeGoal: OnboardingGoalId = GOAL_COPY[goal] ? goal : "explore";
  const copy = GOAL_COPY[safeGoal];

  const numericRaw =
    typeof monthlyBudget === "number"
      ? monthlyBudget
      : Number(String(monthlyBudget ?? "").replace(/[^0-9.]/g, ""));

  const hasBudget =
    !budgetSkipped && Number.isFinite(numericRaw) && numericRaw > 0;
  const budgetAmount = hasBudget ? numericRaw : null;
  const formattedBudget =
    budgetAmount !== null ? money(budgetAmount, currency) : null;

  const challengeEmphasis =
    (challenge ? CHALLENGE_EMPHASIS_MAP[challenge] : undefined) ??
    copy.defaultEmphasis;

  const illustrativeAmount = ILLUSTRATIVE_SAMPLE_BY_CURRENCY[currency] ?? 15;

  return {
    goal: safeGoal,
    headline: copy.headline,
    outcomeText: copy.outcomeText,
    timelineLabel: resolveTimelineFocusLabel(safeGoal, timeline),
    hasBudget,
    budgetAmount,
    formattedBudget,
    currency,
    challengeId: challenge,
    challengeEmphasis,
    illustrativeAmount,
    formattedIllustrativeAmount: money(illustrativeAmount, currency),
  };
}
