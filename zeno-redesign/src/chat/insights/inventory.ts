import {
  ChartPie,
  ChartNoAxesCombined,
  ListFilter,
  ArrowUpNarrowWide,
  Columns3,
  GitCompareArrows,
  Store,
  Tags,
  Gauge,
  Droplets,
  Wallet,
  CalendarClock,
  ShoppingBag,
  Landmark,
  Target,
  Sparkles,
  Repeat2,
  CalendarDays,
  ReceiptText,
  Search,
  Clock3,
  ChartSpline,
  HeartPulse,
  History,
  Sun,
  CalendarRange,
  Calendar,
  Gift,
  type LucideIcon,
} from "lucide-react-native";

export const groups = ["Spending", "Budget", "Savings", "More"];
type Spec = [string, string, number, LucideIcon];
export const catalog = {
  spending: [
    "Spending Insights",
    "How much did I spend this month?",
    0,
    ChartNoAxesCombined,
  ],
  categories: ["Spending by Category", "Where is my money going?", 0, ChartPie],
  transactions: [
    "Transaction List",
    "Show my recent transactions",
    0,
    ListFilter,
  ],
  largest: [
    "Largest Expenses",
    "Show my biggest expenses.",
    0,
    ArrowUpNarrowWide,
  ],
  comparison: [
    "Spending Comparison",
    "Compare my spending with last month",
    0,
    Columns3,
  ],
  changes: [
    "Spending Change Breakdown",
    "Why did my spending increase?",
    0,
    GitCompareArrows,
  ],
  merchant: ["Merchant Spending", "How much did I spend at Swiggy?", 0, Store],
  category: ["Category Spending", "What did I spend on food?", 0, Tags],
  budget: ["Monthly Budget Health", "How healthy is my budget?", 1, Gauge],
  leaks: ["Money Leaks", "Where can I reduce my expenses?", 1, Droplets],
  safe: ["Safe-to-Spend", "How much money can I safely spend?", 1, Wallet],
  forecast: [
    "Projected Month-End Balance",
    "How much money will I have left this month?",
    1,
    CalendarClock,
  ],
  afford: ["Can I Afford This?", "Can I afford ₹5,000?", 1, ShoppingBag],
  accounts: ["Account Balance", "How much money do I have?", 1, Landmark],
  goals: ["Saving Goals", "How are my saving goals going?", 2, Target],
  advisor: ["Smart Savings Advisor", "How can I save more?", 2, Sparkles],
  subscriptions: ["Subscription Overview", "Show my subscriptions", 2, Repeat2],
  renewals: [
    "Upcoming Renewals",
    "What subscriptions renew next week?",
    2,
    CalendarDays,
  ],
  commitments: [
    "Recurring Commitments",
    "What payments are coming up?",
    2,
    ReceiptText,
  ],
  review: [
    "Subscription Intelligence",
    "Which subscriptions should I review?",
    2,
    Search,
  ],
  behaviour: [
    "Personal Spending Behaviour",
    "What are my spending habits?",
    3,
    Clock3,
  ],
  cashflow: ["Predictive Cash Flow", "Forecast my cash flow", 3, ChartSpline],
  health: [
    "Financial Health Score",
    "What’s my financial health score?",
    3,
    HeartPulse,
  ],
  memory: [
    "Financial Memory",
    "What do you remember about my spending?",
    3,
    History,
  ],
  daily: ["Daily Spending Summary", "What did I spend today?", 3, Sun],
  weekly: ["Weekly Financial Summary", "How was my week?", 3, CalendarRange],
  monthly: [
    "Monthly Financial Summary",
    "Give me a monthly summary",
    3,
    Calendar,
  ],
  wrapped: ["Money Wrapped", "Show me my Money Wrapped", 3, Gift],
} satisfies Record<string, Spec>;
export type Insight = keyof typeof catalog;
export const keys = Object.keys(catalog) as Insight[];
export const isInsight = (k: string): k is Insight =>
  Object.prototype.hasOwnProperty.call(catalog, k);
export const prompts = Object.fromEntries(
  keys.map((k) => [k, catalog[k][1]]),
) as Record<Insight, string>;
export type Follow = (key: Insight, question?: string) => void;
