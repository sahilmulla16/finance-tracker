export type OnboardingGoalId =
  | "track_spending"
  | "control_spending"
  | "save_money"
  | "manage_bills"
  | "explore";

export type OnboardingTimelineId =
  | "one_week"
  | "month_1"
  | "month_2"
  | "month_3"
  | "month_4"
  | "month_5"
  | "month_6"
  | "month_7"
  | "month_8"
  | "month_9"
  | "month_10"
  | "month_11"
  | "month_12"
  | "exploring"
  // Backward-compatible legacy IDs
  | "this_month"
  | "three_months"
  | "six_months"
  | "this_year";

export interface OnboardingTimelineOption {
  id: OnboardingTimelineId;
  valueText: string;
  dialLabel: string;
  unit: "Week" | "Month" | "Months";
  months: number | null;
}

export interface OnboardingOption {
  id: string;
  label: string;
  icon:
    | "compass"
    | "trending-down"
    | "shield"
    | "calendar"
    | "search"
    | "smartphone"
    | "edit-3"
    | "pie-chart"
    | "zap"
    | "clock"
    | "layers"
    | "sliders"
    | "target"
    | "repeat"
    | "bell"
    | "credit-card"
    | "check-circle"
    | "bar-chart-2"
    | "award";
}

export const ONBOARDING_GOALS: OnboardingOption[] = [
  { id: "track_spending", label: "Know where my money goes", icon: "pie-chart" },
  { id: "control_spending", label: "Stop overspending", icon: "trending-down" },
  { id: "save_money", label: "Save more money", icon: "target" },
  { id: "manage_bills", label: "Stay on top of bills", icon: "calendar" },
  { id: "explore", label: "Just explore Zeno", icon: "compass" },
];

export const ONBOARDING_CHALLENGES: Record<
  OnboardingGoalId,
  OnboardingOption[]
> = {
  track_spending: [
    { id: "small_upi", label: "Too many small UPI payments", icon: "smartphone" },
    { id: "forget_track", label: "I forget to track expenses", icon: "edit-3" },
    { id: "unknown_spend", label: "I don't know where I spend", icon: "search" },
    { id: "spend_surprises", label: "My spending surprises me", icon: "zap" },
    { id: "spend_first", label: "I spend first, check later", icon: "clock" },
  ],
  control_spending: [
    { id: "small_add_up", label: "Small purchases add up", icon: "layers" },
    { id: "exceed_budget", label: "I exceed my budget", icon: "trending-down" },
    { id: "lose_daily", label: "I lose track of daily spending", icon: "clock" },
    { id: "notice_late", label: "I notice overspending too late", icon: "bell" },
    { id: "budgets_hard", label: "Budgets are difficult to follow", icon: "sliders" },
  ],
  save_money: [
    { id: "save_consistent", label: "I struggle to save consistently", icon: "repeat" },
    { id: "spend_before_save", label: "I spend before saving", icon: "zap" },
    { id: "no_clear_goal", label: "I don't have a clear goal", icon: "target" },
    { id: "lose_motivation", label: "I lose motivation", icon: "award" },
    { id: "how_much_save", label: "I don't know how much to save", icon: "search" },
  ],
  manage_bills: [
    { id: "forget_renewals", label: "I forget renewals", icon: "repeat" },
    { id: "bills_surprise", label: "Bills catch me by surprise", icon: "zap" },
    { id: "many_recurring", label: "Too many recurring payments", icon: "layers" },
    { id: "cc_due_dates", label: "I forget credit card due dates", icon: "credit-card" },
    { id: "need_reminders", label: "I need payment reminders", icon: "bell" },
  ],
  explore: [
    { id: "simpler_tracking", label: "Simpler expense tracking", icon: "edit-3" },
    { id: "better_insights", label: "Better spending insights", icon: "bar-chart-2" },
    { id: "better_habits", label: "Better money habits", icon: "award" },
    { id: "auto_tracking", label: "Automatic expense tracking", icon: "zap" },
    { id: "just_exploring", label: "Just exploring", icon: "compass" },
  ],
};

export const ONBOARDING_TIMELINES: OnboardingTimelineOption[] = [
  { id: "one_week", valueText: "1", dialLabel: "1W", unit: "Week", months: 0.25 },
  { id: "month_1", valueText: "1", dialLabel: "1", unit: "Month", months: 1 },
  { id: "month_2", valueText: "2", dialLabel: "2", unit: "Months", months: 2 },
  { id: "month_3", valueText: "3", dialLabel: "3", unit: "Months", months: 3 },
  { id: "month_4", valueText: "4", dialLabel: "4", unit: "Months", months: 4 },
  { id: "month_5", valueText: "5", dialLabel: "5", unit: "Months", months: 5 },
  { id: "month_6", valueText: "6", dialLabel: "6", unit: "Months", months: 6 },
  { id: "month_7", valueText: "7", dialLabel: "7", unit: "Months", months: 7 },
  { id: "month_8", valueText: "8", dialLabel: "8", unit: "Months", months: 8 },
  { id: "month_9", valueText: "9", dialLabel: "9", unit: "Months", months: 9 },
  { id: "month_10", valueText: "10", dialLabel: "10", unit: "Months", months: 10 },
  { id: "month_11", valueText: "11", dialLabel: "11", unit: "Months", months: 11 },
  { id: "month_12", valueText: "12", dialLabel: "12", unit: "Months", months: 12 },
];

export function normalizeLegacyTimelineId(
  id?: string,
): OnboardingTimelineId | undefined {
  if (!id) return undefined;
  if (id === "this_month") return "month_1";
  if (id === "three_months") return "month_3";
  if (id === "six_months") return "month_6";
  if (id === "this_year") return "month_12";
  if (id === "this_week") return "one_week";
  return id as OnboardingTimelineId;
}
