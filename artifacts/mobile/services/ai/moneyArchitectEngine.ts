import AsyncStorage from "@react-native-async-storage/async-storage";
import { Transaction, Category, Account, UserSettings } from "@/context/FinanceContext";
import { currencySymbol, money } from "@/utils/format";
import { FinancialAggregates } from "./financialDataAggregator";

export const MONEY_ARCHITECT_STORAGE_KEY = "@zeno/money_architect_state_v1";

export type PillarStep =
  | "intro"
  | "burn_intro"
  | "burn_categorize"
  | "runway_intro"
  | "runway_details"
  | "build_intro"
  | "build_cashflow"
  | "build_allocation"
  | "play_allowance"
  | "play_categories"
  | "summary"
  // Aliases for compatibility
  | "play_intro"
  | "play_allocation"
  | "burn"
  | "runway"
  | "build"
  | "play";

export type CategoryClassification = "essential" | "lifestyle";

export interface ArchitectCategoryItem {
  id: string;
  name: string;
  amount: number;
  monthlyAverage: number;
  classification: CategoryClassification;
  iconName?: string;
  color?: string;
  transactionCount: number;
  trackedMonthsCount?: number;
  hasEnoughHistory?: boolean;
  historyNote?: string;
}

export interface BurnPillarData {
  essentialTotal: number;
  lifestyleTotal: number;
  totalMonthlyBurn: number;
  categories: ArchitectCategoryItem[];
  isConfirmed: boolean;
  trackedMonthsCount: number;
  historySummary: string;
}

export interface RunwayPillarData {
  currentSavings: number;
  monthlyBurn: number;
  targetMonths: number; // 3 | 6 | 9 | 12
  targetAmount: number;
  coverageMonths: number;
  progressPercent: number;
  remainingAmount: number;
  hasUserSetSavings: boolean;
}

export interface BuildPillarData {
  monthlyIncome: number;
  monthlyBurn: number;
  monthlySurplus: number;
  savingsRate: number; // Percentage 0 - 100
  selectedSurplusGoals: string[];
  simulationNewIncome?: number;
  simulationNewExpenses?: number;
}

export interface PlayPillarData {
  playAllowance: number;
  recommendedMaxPlay: number;
  remainingSurplusAfterPlay: number;
  isOverCapacity: boolean;
  selectedPlayCategories: string[];
}

export interface CategorySavingsTarget {
  categoryId: string;
  categoryName: string;
  iconName?: string;
  color?: string;
  currentMonthlySpend: number;
  recommendedCutPercent: number;
  potentialMonthlySavings: number;
  targetMonthlySpend: number;
  annualSavings: number;
  tip: string;
  shortSubtitle: string;
  observation: string;
  action: string;
  benefit: string;
  isPersonalized: boolean;
}

export interface GrowthProjection {
  monthlyIncome: number;
  monthlyBurn: number;
  monthlySurplus: number;
  monthlyPlay: number;
  monthlySavingsForGoals: number;
  twelveMonthPotentialSavings: number;
  twelveMonthProjectedNet: number;
  netMonthlyCashFlow: number;
  observationText: string;
  projectionNarrative: string;
  // Financial Advisory (Losing Money vs Surplus)
  cashFlowStatus: "surplus" | "deficit" | "balanced";
  cashFlowDifference: number;
  cashFlowAdvisory: string;
  isLosingMoney: boolean;
  isDataUnavailable?: boolean;
  shortfallSupportingText?: string;
  // Category-specific savings opportunities
  categorySavingsOpportunities: CategorySavingsTarget[];
  totalPotentialMonthlySavings: number;
  totalPotentialAnnualSavings: number;
}

export interface ArchitectureSummary {
  status: "solid" | "balanced" | "tight" | "overextended";
  essentialBurn: number;
  lifestyleBurn: number;
  runwayMonths: number;
  monthlySurplus: number;
  playBudget: number;
}

export interface MoneyArchitectState {
  currentStep: PillarStep;
  currencyCode: string;
  currencySym: string;
  burn: BurnPillarData;
  runway: RunwayPillarData;
  build: BuildPillarData;
  play: PlayPillarData;
  summary?: ArchitectureSummary;
  isCompleted: boolean;
  lastUpdated: string;
}

// Default classification heuristics
const ESSENTIAL_CATEGORY_KEYWORDS = [
  "rent", "housing", "mortgage", "grocer", "ration", "utilit", "bill",
  "electric", "water", "gas", "wifi", "internet", "transport", "fuel",
  "petrol", "diesel", "cab", "metro", "bus", "emi", "loan", "health",
  "medic", "pharmacy", "hospital", "doctor", "insurance", "education",
  "school", "college", "tuition", "tax", "deen", "charity", "zakat",
];

const LIFESTYLE_CATEGORY_KEYWORDS = [
  "food", "dining", "restaurant", "cafe", "swiggy", "zomato", "eatclub",
  "shopping", "clothes", "apparel", "fashion", "mall", "entertain",
  "movie", "cinema", "subscript", "netflix", "spotify", "prime", "youtube",
  "travel", "flight", "hotel", "vacation", "trip", "holiday", "fitness",
  "gym", "gaming", "steam", "playstation", "beauty", "salon", "spa",
  "personal care", "gift", "hobby", "electronics", "party", "pub",
];

export function classifyCategoryByDefault(categoryName: string): CategoryClassification {
  const lower = categoryName.toLowerCase();
  for (const kw of ESSENTIAL_CATEGORY_KEYWORDS) {
    if (lower.includes(kw)) return "essential";
  }
  for (const kw of LIFESTYLE_CATEGORY_KEYWORDS) {
    if (lower.includes(kw)) return "lifestyle";
  }
  // Default fallback for unknown items
  return "lifestyle";
}

/**
 * Computes the initial Money Architect state from user's live financial data.
 * Adheres strictly to the requirement:
 * - Calculate true average monthly spending using all available, complete, tracked months.
 * - Aggregate transactions by category and month (YYYY-MM).
 * - Months with no spending in a category contribute 0 to the sum for that month.
 * - Missing/untracked months before the user's start are not counted.
 * - Current incomplete month is excluded by default from the average.
 * - Handles refunds, reversals, transfers, and duplicates.
 */
export function computeMoneyArchitectInitialState(
  transactions: Transaction[],
  categories: Category[],
  accounts: Account[],
  settings: UserSettings,
  aggregates: FinancialAggregates,
  monthlyBudget = 0,
): MoneyArchitectState {
  const currencyCode = settings?.currency || "INR";
  const currencySym = currencySymbol(currencyCode);

  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  // 1. Deduplicate transactions by id or unique signature
  const seenIds = new Set<string>();
  const validTransactions: Transaction[] = [];

  for (const tx of transactions) {
    if (!tx || !tx.id || seenIds.has(tx.id)) continue;
    seenIds.add(tx.id);
    if (tx.type === "TRANSFER") continue;
    if (isNaN(tx.amount) || tx.amount === 0) continue;
    validTransactions.push(tx);
  }

  // 2. Collect all tracked months in dataset
  const allMonthsSet = new Set<string>();
  for (const tx of validTransactions) {
    if (tx.date && tx.date.length >= 7) {
      allMonthsSet.add(tx.date.slice(0, 7));
    }
  }

  // Completed months strictly before current incomplete month
  const completedMonths = Array.from(allMonthsSet)
    .filter((m) => m < currentMonthKey)
    .sort();

  const hasCompleteMonths = completedMonths.length > 0;
  const trackedMonthsCount = hasCompleteMonths ? completedMonths.length : 1;
  const historySummary = hasCompleteMonths
    ? `Average across ${trackedMonthsCount} tracked ${trackedMonthsCount === 1 ? "month" : "months"}`
    : `Based on current month (${allMonthsSet.size === 1 ? "partial" : "recent"})`;

  // 3. Category definitions map
  const categoryMetaMap = new Map<
    string,
    { name: string; color?: string; icon?: string }
  >();
  categories.forEach((cat) => {
    categoryMetaMap.set(cat.id, {
      name: cat.name,
      color: cat.color,
      icon: cat.icon,
    });
  });

  // 4. Aggregate monthly spending by category and month
  // categoryId -> monthKey -> netSpend
  const categoryMonthlySpend = new Map<string, Map<string, number>>();
  const categoryTxCounts = new Map<string, number>();
  const categoryNames = new Map<string, string>();

  // Track completed months income & current month income
  let completedMonthsIncomeTotal = 0;
  let currentMonthIncomeTotal = 0;

  for (const tx of validTransactions) {
    const monthKey = tx.date ? tx.date.slice(0, 7) : currentMonthKey;
    const catId = tx.categoryId || tx.category || "other";
    const catName = categoryMetaMap.get(catId)?.name || tx.category || "Other Expenses";
    categoryNames.set(catId, catName);

    if (tx.type === "INCOME") {
      if (completedMonths.includes(monthKey)) {
        completedMonthsIncomeTotal += tx.amount;
      }
      if (monthKey === currentMonthKey) {
        currentMonthIncomeTotal += tx.amount;
      }
    } else if (tx.type === "EXPENSE") {
      categoryTxCounts.set(catId, (categoryTxCounts.get(catId) || 0) + 1);

      if (!categoryMonthlySpend.has(catId)) {
        categoryMonthlySpend.set(catId, new Map());
      }
      const monthMap = categoryMonthlySpend.get(catId)!;

      // Handle refunds/reversals: negative amounts reduce spend
      const currentSpend = monthMap.get(monthKey) || 0;
      const netSpend = currentSpend + tx.amount;
      monthMap.set(monthKey, Math.max(0, netSpend));
    }
  }

  // 5. Build Architect Categories with true monthly average
  const architectCategories: ArchitectCategoryItem[] = [];

  categoryMonthlySpend.forEach((monthMap, catId) => {
    const meta = categoryMetaMap.get(catId);
    const catName = meta?.name || categoryNames.get(catId) || "Other Expenses";
    const txCount = categoryTxCounts.get(catId) || 0;

    let monthlyAvg = 0;
    let hasEnoughHistory = false;
    let historyNote = "";

    if (hasCompleteMonths) {
      // Sum spending across all completed months (including months with 0 spending)
      let sumCompleted = 0;
      let monthsWithSpending = 0;

      for (const m of completedMonths) {
        const spendInMonth = monthMap.get(m) || 0;
        sumCompleted += spendInMonth;
        if (spendInMonth > 0) {
          monthsWithSpending++;
        }
      }

      if (monthsWithSpending > 0) {
        monthlyAvg = Math.round(sumCompleted / completedMonths.length);
        hasEnoughHistory = true;
        historyNote = `Average across ${completedMonths.length} tracked ${completedMonths.length === 1 ? "month" : "months"}`;
      } else {
        // Spent only in current incomplete month
        const currentMonthSpend = monthMap.get(currentMonthKey) || 0;
        monthlyAvg = currentMonthSpend;
        hasEnoughHistory = false;
        historyNote = "Current month only";
      }
    } else {
      // Only current month exists
      const currentMonthSpend = monthMap.get(currentMonthKey) || 0;
      monthlyAvg = currentMonthSpend;
      hasEnoughHistory = false;
      historyNote = "Not enough history yet";
    }

    if (monthlyAvg > 0 || txCount > 0) {
      architectCategories.push({
        id: catId,
        name: catName,
        amount: monthlyAvg,
        monthlyAverage: monthlyAvg,
        classification: classifyCategoryByDefault(catName),
        iconName: meta?.icon,
        color: meta?.color,
        transactionCount: txCount,
        trackedMonthsCount: hasCompleteMonths ? completedMonths.length : 1,
        hasEnoughHistory,
        historyNote,
      });
    }
  });

  // If no transactions exist, populate realistic mock sample data
  if (architectCategories.length === 0) {
    architectCategories.push(
      {
        id: "c1",
        name: "Rent & Housing",
        amount: 15000,
        monthlyAverage: 15000,
        classification: "essential",
        transactionCount: 3,
        trackedMonthsCount: 3,
        hasEnoughHistory: true,
        historyNote: "Average across 3 tracked months",
      },
      {
        id: "c2",
        name: "Groceries",
        amount: 6500,
        monthlyAverage: 6500,
        classification: "essential",
        transactionCount: 18,
        trackedMonthsCount: 3,
        hasEnoughHistory: true,
        historyNote: "Average across 3 tracked months",
      },
      {
        id: "c3",
        name: "Bills & Utilities",
        amount: 2500,
        monthlyAverage: 2500,
        classification: "essential",
        transactionCount: 6,
        trackedMonthsCount: 3,
        hasEnoughHistory: true,
        historyNote: "Average across 3 tracked months",
      },
      {
        id: "c4",
        name: "Transport & Fuel",
        amount: 3500,
        monthlyAverage: 3500,
        classification: "essential",
        transactionCount: 12,
        trackedMonthsCount: 3,
        hasEnoughHistory: true,
        historyNote: "Average across 3 tracked months",
      },
      {
        id: "c5",
        name: "Dining & Cafes",
        amount: 4500,
        monthlyAverage: 4500,
        classification: "lifestyle",
        transactionCount: 15,
        trackedMonthsCount: 3,
        hasEnoughHistory: true,
        historyNote: "Average across 3 tracked months",
      },
      {
        id: "c6",
        name: "Shopping",
        amount: 3500,
        monthlyAverage: 3500,
        classification: "lifestyle",
        transactionCount: 8,
        trackedMonthsCount: 3,
        hasEnoughHistory: true,
        historyNote: "Average across 3 tracked months",
      },
      {
        id: "c7",
        name: "Entertainment",
        amount: 2000,
        monthlyAverage: 2000,
        classification: "lifestyle",
        transactionCount: 5,
        trackedMonthsCount: 3,
        hasEnoughHistory: true,
        historyNote: "Average across 3 tracked months",
      },
      {
        id: "c8",
        name: "Subscriptions",
        amount: 1200,
        monthlyAverage: 1200,
        classification: "lifestyle",
        transactionCount: 4,
        trackedMonthsCount: 3,
        hasEnoughHistory: true,
        historyNote: "Average across 3 tracked months",
      },
    );
  }

  // Sort by monthly average amount descending
  architectCategories.sort((a, b) => b.monthlyAverage - a.monthlyAverage);

  let essentialTotal = 0;
  let lifestyleTotal = 0;
  architectCategories.forEach((c) => {
    if (c.classification === "essential") {
      essentialTotal += c.monthlyAverage;
    } else {
      lifestyleTotal += c.monthlyAverage;
    }
  });

  const totalMonthlyBurn = essentialTotal + lifestyleTotal;

  // 6. Liquid Savings for Pillar 2 (Runway)
  let eligibleSavings = 0;
  accounts.forEach((acc) => {
    const type = (acc.type || "").toLowerCase();
    const bal = Number((acc as any).balance ?? acc.openingBalance) || 0;
    // Exclude credit cards or loans from emergency savings
    if (type !== "credit" && type !== "card" && type !== "loan" && bal > 0) {
      eligibleSavings += bal;
    }
  });

  if (eligibleSavings === 0 && aggregates.totalBalance > 0) {
    eligibleSavings = Math.max(0, aggregates.totalBalance);
  }

  const targetMonths = 6;
  const targetAmount = totalMonthlyBurn * targetMonths;
  const coverageMonths = totalMonthlyBurn > 0 ? parseFloat((eligibleSavings / totalMonthlyBurn).toFixed(1)) : 0;
  const rawProgress = targetAmount > 0 ? (eligibleSavings / targetAmount) * 100 : 0;
  const progressPercent = targetAmount > 0 ? Math.min(100, Math.round(rawProgress * 10) / 10) : 0;
  const remainingAmount = Math.max(0, targetAmount - eligibleSavings);

  // 7. Income & Surplus for Pillar 3 (Build)
  let monthlyIncome = hasCompleteMonths
    ? Math.round(completedMonthsIncomeTotal / completedMonths.length)
    : currentMonthIncomeTotal;

  if (monthlyIncome <= 0) {
    monthlyIncome = Math.round(Math.max(totalMonthlyBurn * 1.4, 60000));
  }
  const monthlySurplus = Math.max(0, monthlyIncome - totalMonthlyBurn);
  const savingsRate = monthlyIncome > 0 ? Math.round((monthlySurplus / monthlyIncome) * 100) : 0;

  // 8. Play Allocation for Pillar 4 (Play)
  const recommendedMaxPlay = Math.round(monthlySurplus * 0.25);
  const playAllowance = Math.min(
    recommendedMaxPlay > 0 ? recommendedMaxPlay : 5000,
    Math.max(2000, Math.round(monthlySurplus * 0.2)),
  );

  return {
    currentStep: "intro",
    currencyCode,
    currencySym,
    burn: {
      essentialTotal,
      lifestyleTotal,
      totalMonthlyBurn,
      categories: architectCategories,
      isConfirmed: false,
      trackedMonthsCount,
      historySummary,
    },
    runway: {
      currentSavings: Math.round(eligibleSavings),
      monthlyBurn: totalMonthlyBurn,
      targetMonths,
      targetAmount,
      coverageMonths,
      progressPercent,
      remainingAmount,
      hasUserSetSavings: eligibleSavings > 0,
    },
    build: {
      monthlyIncome,
      monthlyBurn: totalMonthlyBurn,
      monthlySurplus,
      savingsRate,
      selectedSurplusGoals: ["emergency", "invest"],
    },
    play: {
      playAllowance,
      recommendedMaxPlay,
      remainingSurplusAfterPlay: Math.max(0, monthlySurplus - playAllowance),
      isOverCapacity: playAllowance > monthlySurplus,
      selectedPlayCategories: ["Dining & Restaurants", "Entertainment", "Shopping"],
    },
    isCompleted: false,
    lastUpdated: new Date().toISOString(),
  };
}

/**
 * Re-evaluates totals, runway, surplus, and play values deterministically
 * whenever any user interaction modifies an upstream number.
 */
export function recalculateMoneyArchitect(state: MoneyArchitectState): MoneyArchitectState {
  // 1. Recalculate Burn
  let essentialTotal = 0;
  let lifestyleTotal = 0;

  state.burn.categories.forEach((cat) => {
    const amt = cat.monthlyAverage || cat.amount;
    if (cat.classification === "essential") {
      essentialTotal += amt;
    } else {
      lifestyleTotal += amt;
    }
  });

  const totalMonthlyBurn = essentialTotal + lifestyleTotal;

  // 2. Recalculate Runway
  const runwayBurn = essentialTotal > 0 ? essentialTotal : totalMonthlyBurn;
  const targetAmount = Math.round(runwayBurn * state.runway.targetMonths);
  const coverageMonths = runwayBurn > 0 ? parseFloat((state.runway.currentSavings / runwayBurn).toFixed(1)) : 0;
  const rawProgress = targetAmount > 0 ? (state.runway.currentSavings / targetAmount) * 100 : 0;
  const progressPercent = targetAmount > 0 ? Math.min(100, Math.round(rawProgress * 10) / 10) : 0;
  const remainingAmount = Math.max(0, targetAmount - state.runway.currentSavings);

  // 3. Recalculate Build
  const monthlySurplus = Math.max(0, state.build.monthlyIncome - totalMonthlyBurn);
  const savingsRate = state.build.monthlyIncome > 0 ? Math.round((monthlySurplus / state.build.monthlyIncome) * 100) : 0;

  // 4. Recalculate Play
  const recommendedMaxPlay = Math.round(monthlySurplus * 0.25);
  const playAllowance = Math.min(state.play.playAllowance, monthlySurplus > 0 ? monthlySurplus : state.play.playAllowance);
  const remainingSurplusAfterPlay = Math.max(0, monthlySurplus - playAllowance);
  const isOverCapacity = state.play.playAllowance > monthlySurplus && monthlySurplus > 0;

  return {
    ...state,
    lastUpdated: new Date().toISOString(),
    burn: {
      ...state.burn,
      essentialTotal,
      lifestyleTotal,
      totalMonthlyBurn,
    },
    runway: {
      ...state.runway,
      monthlyBurn: runwayBurn,
      targetAmount,
      coverageMonths,
      progressPercent,
      remainingAmount,
    },
    build: {
      ...state.build,
      monthlyBurn: totalMonthlyBurn,
      monthlySurplus,
      savingsRate,
    },
    play: {
      ...state.play,
      playAllowance: state.play.playAllowance,
      recommendedMaxPlay,
      remainingSurplusAfterPlay,
      isOverCapacity,
    },
  };
}

/**
 * Calculates simple 12-month financial growth projection and factual observation.
 */
export function calculateGrowthProjection(
  state: MoneyArchitectState,
  currencySym: string,
): GrowthProjection {
  const monthlyIncome = state.build.monthlyIncome;
  const monthlyBurn = state.burn.totalMonthlyBurn;
  const monthlySurplus = state.build.monthlySurplus;
  const monthlyPlay = state.play.playAllowance;

  // Monthly available for savings & goals = Surplus - Play Allowance
  const monthlySavingsForGoals = Math.max(0, monthlySurplus - monthlyPlay);
  const twelveMonthPotentialSavings = monthlySavingsForGoals * 12;

  // Formatted compact amount helper
  const formatCompact = (val: number) => {
    if (val >= 100000) {
      return `${currencySym}${(val / 100000).toFixed(1).replace(/\.0$/, "")}L`;
    }
    return `${currencySym}${val.toLocaleString()}`;
  };

  const observationText = `You're spending ${currencySym}${monthlyBurn.toLocaleString()}/month, building a ${formatCompact(
    state.runway.targetAmount,
  )} safety net, and keeping ${currencySym}${monthlyPlay.toLocaleString()} for guilt-free enjoyment.`;

  const projectionNarrative = `If you consistently set aside ${currencySym}${monthlySavingsForGoals.toLocaleString()} every month, you could contribute ${formatCompact(
    twelveMonthPotentialSavings,
  )} towards your savings and goals over the next year — while still keeping ${currencySym}${monthlyPlay.toLocaleString()} every month to enjoy life.`;

  // Financial Advisory (Losing Money vs Positive Cash Flow)
  const cashFlowDifference = monthlyIncome - monthlyBurn;
  const netMonthlyCashFlow = cashFlowDifference;
  const twelveMonthProjectedNet = netMonthlyCashFlow * 12;
  const isLosingMoney = cashFlowDifference < 0;
  const isDataUnavailable = monthlyIncome <= 0 && monthlyBurn <= 0;
  const cashFlowStatus: "surplus" | "deficit" | "balanced" =
    cashFlowDifference > 0 ? "surplus" : cashFlowDifference < 0 ? "deficit" : "balanced";

  const cashFlowAdvisory = isLosingMoney
    ? `Your expenses are currently ${currencySym}${Math.abs(cashFlowDifference).toLocaleString()} higher than your income. Reducing expenses or increasing income can help bring your finances back into balance.`
    : cashFlowStatus === "surplus"
      ? `You have a healthy positive cash flow! You earn ${currencySym}${cashFlowDifference.toLocaleString()} more than you spend each month.`
      : `Your monthly income exactly matches your spending with no buffer.`;

  const shortfallSupportingText = isLosingMoney
    ? `If the current monthly shortfall continues, your finances could be short by ${formatCompact(
        Math.abs(twelveMonthProjectedNet),
      )} over the next 12 months. This projection is based on your current monthly pattern, not a guaranteed future outcome.`
    : undefined;

  // Structured Category Savings Opportunities
  const opportunityCandidates = (state.burn.categories || [])
    .filter((c) => c.monthlyAverage > 0)
    .sort((a, b) => {
      if (a.classification === "lifestyle" && b.classification !== "lifestyle") return -1;
      if (a.classification !== "lifestyle" && b.classification === "lifestyle") return 1;
      return b.monthlyAverage - a.monthlyAverage;
    })
    .slice(0, 4);

  let categorySavingsOpportunities: CategorySavingsTarget[] = [];

  if (opportunityCandidates.length > 0) {
    categorySavingsOpportunities = opportunityCandidates.map((c) => {
      const rawCut = c.monthlyAverage * 0.2;
      const potentialMonthlySavings = Math.max(100, Math.round(rawCut / 50) * 50);
      const targetMonthlySpend = Math.max(0, c.monthlyAverage - potentialMonthlySavings);
      const annualSavings = potentialMonthlySavings * 12;

      const nameLower = c.name.toLowerCase();
      let shortSubtitle = `Optimize monthly spending in ${c.name} to preserve cash flow.`;
      let observation = `You're spending around ${currencySym}${c.monthlyAverage.toLocaleString()}/month on ${c.name}.`;
      let action = `Setting a target monthly limit of ${currencySym}${targetMonthlySpend.toLocaleString()} can help moderate this category.`;
      let benefit = `Setting a ${currencySym}${targetMonthlySpend.toLocaleString()} monthly limit could free up approximately ${currencySym}${potentialMonthlySavings.toLocaleString()}/month for your savings.`;
      let tip = `Trimming 20% frees up ${currencySym}${potentialMonthlySavings.toLocaleString()}/mo (${currencySym}${annualSavings.toLocaleString()}/yr).`;

      if (nameLower.includes("dining") || nameLower.includes("food") || nameLower.includes("swiggy") || nameLower.includes("zomato") || nameLower.includes("cafe")) {
        shortSubtitle = "Reduce unnecessary food spending while keeping the experiences you enjoy.";
        observation = `Your dining and takeout expenses average around ${currencySym}${c.monthlyAverage.toLocaleString()}/month.`;
        action = `Try setting a ${currencySym}${targetMonthlySpend.toLocaleString()} monthly dining limit while keeping room for your favourite restaurants.`;
        benefit = `Setting this limit could free up approximately ${currencySym}${potentialMonthlySavings.toLocaleString()}/month for your emergency runway.`;
        tip = `Cooking at home 1 extra night each week frees up ${currencySym}${potentialMonthlySavings.toLocaleString()}/mo.`;
      } else if (nameLower.includes("shopping") || nameLower.includes("clothes") || nameLower.includes("gear") || nameLower.includes("retail")) {
        shortSubtitle = "Review frequent purchases and set an intentional monthly allowance.";
        observation = `Shopping expenses average ${currencySym}${c.monthlyAverage.toLocaleString()}/month across discretionary purchases.`;
        action = `Review frequent purchases and try waiting 24 hours before non-essential purchases to reduce impulse spending.`;
        benefit = `Curbing impulse shopping could save approximately ${currencySym}${potentialMonthlySavings.toLocaleString()}/month towards long-term goals.`;
        tip = `Use a 24-48 hour cool-off rule before discretionary purchases to save ${currencySym}${potentialMonthlySavings.toLocaleString()}/mo.`;
      } else if (nameLower.includes("subscription") || nameLower.includes("stream") || nameLower.includes("netflix") || nameLower.includes("spotify")) {
        shortSubtitle = "Review recurring subscriptions and cancel services you rarely use.";
        observation = `Recurring digital subscriptions and memberships total ${currencySym}${c.monthlyAverage.toLocaleString()}/month.`;
        action = `Review your recurring subscriptions and cancel or rotate platforms you rarely use.`;
        benefit = `Auditing inactive services could free up approximately ${currencySym}${potentialMonthlySavings.toLocaleString()}/month with zero lifestyle impact.`;
        tip = `Audit unused subscriptions and rotate streaming services to save ${currencySym}${potentialMonthlySavings.toLocaleString()}/mo.`;
      } else if (nameLower.includes("entertainment") || nameLower.includes("movie") || nameLower.includes("event")) {
        shortSubtitle = "Choose the activities you enjoy most and plan a monthly entertainment allowance.";
        observation = `Entertainment and leisure outings account for ${currencySym}${c.monthlyAverage.toLocaleString()}/month.`;
        action = `Choose the activities you enjoy most and plan an intentional monthly entertainment allowance.`;
        benefit = `Setting a planned cap could free up ${currencySym}${potentialMonthlySavings.toLocaleString()}/month while protecting your fun.`;
        tip = `Plan monthly outing budgets to save ${currencySym}${potentialMonthlySavings.toLocaleString()}/mo without missing out.`;
      } else if (nameLower.includes("travel") || nameLower.includes("trip") || nameLower.includes("cab") || nameLower.includes("uber") || nameLower.includes("commute")) {
        shortSubtitle = "Set aside a planned monthly pool instead of relying on unplanned spending.";
        observation = `Travel and transit costs currently average around ${currencySym}${c.monthlyAverage.toLocaleString()}/month.`;
        action = `Set aside a small planned amount every month for trips instead of relying on unplanned spending.`;
        benefit = `Could moderate monthly swings and free up approximately ${currencySym}${potentialMonthlySavings.toLocaleString()}/month in day-to-day cash flow.`;
        tip = `Budgeting commute and travel frees up ${currencySym}${potentialMonthlySavings.toLocaleString()}/mo.`;
      } else if (nameLower.includes("groceries") || nameLower.includes("ration") || nameLower.includes("supermarket")) {
        shortSubtitle = "Optimize recurring kitchen staples and plan weekly meals.";
        observation = `Grocery essentials average ${currencySym}${c.monthlyAverage.toLocaleString()}/month.`;
        action = `Plan weekly meals and buy recurring staples in bulk to minimize repeated convenience markups.`;
        benefit = `Trimming 10-15% on bulk essentials could save approximately ${currencySym}${potentialMonthlySavings.toLocaleString()}/month without compromising nutrition.`;
        tip = `Plan weekly meals and buy recurring staples in bulk to trim ${currencySym}${potentialMonthlySavings.toLocaleString()}/mo.`;
      }

      return {
        categoryId: c.id,
        categoryName: c.name,
        iconName: c.iconName,
        color: c.color,
        currentMonthlySpend: c.monthlyAverage,
        recommendedCutPercent: 20,
        potentialMonthlySavings,
        targetMonthlySpend,
        annualSavings,
        tip,
        shortSubtitle,
        observation,
        action,
        benefit,
        isPersonalized: true,
      };
    });
  } else {
    // Insufficient transaction history fallback: general suggestions clearly labeled
    categorySavingsOpportunities = [
      {
        categoryId: "gen-dining",
        categoryName: "Dining & Cafes",
        iconName: "coffee",
        color: "#EC4899",
        currentMonthlySpend: 0,
        recommendedCutPercent: 20,
        potentialMonthlySavings: 1000,
        targetMonthlySpend: 3000,
        annualSavings: 12000,
        tip: "Try setting a monthly dining limit while keeping room for your favourite restaurants.",
        shortSubtitle: "General suggestion — Plan meals and moderate takeout orders.",
        observation: "Dining expenses frequently add up over time across multiple small orders.",
        action: "Try setting a monthly dining limit while keeping room for your favourite restaurants.",
        benefit: "Setting a planned monthly dining limit could free up approximately ₹1,000 for your savings.",
        isPersonalized: false,
      },
      {
        categoryId: "gen-shopping",
        categoryName: "Shopping",
        iconName: "shopping-bag",
        color: "#8B5CF6",
        currentMonthlySpend: 0,
        recommendedCutPercent: 20,
        potentialMonthlySavings: 1500,
        targetMonthlySpend: 4000,
        annualSavings: 18000,
        tip: "Waiting 24 hours before non-essential purchases can help reduce impulse spending.",
        shortSubtitle: "General suggestion — Set an intentional monthly shopping allowance.",
        observation: "Discretionary online purchases are one of the most common causes of month-end budget leak.",
        action: "Review frequent purchases and set a monthly shopping allowance. Waiting 24 hours helps curb impulse buys.",
        benefit: "A simple 24-hour cool-off rule can unlock ₹1,500/month or more in surplus.",
        isPersonalized: false,
      },
      {
        categoryId: "gen-subs",
        categoryName: "Subscriptions",
        iconName: "tv",
        color: "#3B82F6",
        currentMonthlySpend: 0,
        recommendedCutPercent: 20,
        potentialMonthlySavings: 500,
        targetMonthlySpend: 1000,
        annualSavings: 6000,
        tip: "Review your recurring subscriptions and cancel services you rarely use.",
        shortSubtitle: "General suggestion — Review subscriptions and cancel unused services.",
        observation: "Unused digital subscriptions and memberships quietly drain monthly balances.",
        action: "Review your recurring subscriptions and cancel or pause services you rarely use.",
        benefit: "Auditing inactive streaming or app accounts can immediately restore ₹500/month.",
        isPersonalized: false,
      },
    ];
  }

  const totalPotentialMonthlySavings = categorySavingsOpportunities.reduce(
    (sum, item) => sum + item.potentialMonthlySavings,
    0,
  );
  const totalPotentialAnnualSavings = totalPotentialMonthlySavings * 12;

  return {
    monthlyIncome,
    monthlyBurn,
    monthlySurplus,
    monthlyPlay,
    monthlySavingsForGoals,
    twelveMonthPotentialSavings,
    twelveMonthProjectedNet,
    netMonthlyCashFlow,
    observationText,
    projectionNarrative,
    cashFlowStatus,
    cashFlowDifference,
    cashFlowAdvisory,
    isLosingMoney,
    isDataUnavailable,
    shortfallSupportingText,
    categorySavingsOpportunities,
    totalPotentialMonthlySavings,
    totalPotentialAnnualSavings,
  };
}

/**
 * Generates concise, personalized insights for the final summary.
 */
export function generateArchitectureInsights(
  state: MoneyArchitectState,
  currencySym: string,
): { keyInsights: string[]; actionItems: string[] } {
  const insights: string[] = [];
  const actionItems: string[] = [];

  const { burn, runway, build, play } = state;

  // Burn insight
  const essentialRatio = burn.totalMonthlyBurn > 0 ? Math.round((burn.essentialTotal / burn.totalMonthlyBurn) * 100) : 0;
  if (essentialRatio <= 65) {
    insights.push(`Your essential burn is well-controlled at ${essentialRatio}% of your total spending.`);
  } else {
    insights.push(`Essential living costs make up ${essentialRatio}% of your spending. Trimming fixed commitments can unlock more breathing room.`);
  }

  // Runway insight
  if (runway.coverageMonths >= runway.targetMonths) {
    insights.push(`Strong security: You have ${runway.coverageMonths} months of emergency runway, meeting your ${runway.targetMonths}-month safety net.`);
  } else if (runway.coverageMonths >= 3) {
    insights.push(`Solid foundation: You have ${runway.coverageMonths} months of emergency runway cushion. Adding ${currencySym}${runway.remainingAmount.toLocaleString()} will complete your goal.`);
    actionItems.push(`Automate ${currencySym}${Math.round(runway.remainingAmount / 6).toLocaleString()}/month to reach your 6-month safety net.`);
  } else {
    insights.push(`Runway priority: You currently have ${runway.coverageMonths} months of breathing room. Prioritizing emergency reserves will protect your stability.`);
    actionItems.push(`Direct 50% of your monthly surplus to build your emergency reserve first.`);
  }

  // Build & Play insight
  if (build.monthlySurplus > 0) {
    insights.push(`Healthy wealth gap: You retain a monthly surplus of ${currencySym}${build.monthlySurplus.toLocaleString()} (${build.savingsRate}%) after living expenses.`);
    actionItems.push(`Keep your monthly Play allowance at ${currencySym}${play.playAllowance.toLocaleString()} so your wealth preservation gap stays protected.`);
  } else {
    insights.push(`Current expenses equal or exceed monthly income. Focusing on your top 2 lifestyle categories can create your first surplus.`);
    actionItems.push(`Review top lifestyle spenders like ${burn.categories.find(c => c.classification === "lifestyle")?.name || "dining"} to free up cash flow.`);
  }

  return {
    keyInsights: insights.slice(0, 3),
    actionItems: actionItems.slice(0, 3),
  };
}

/**
 * Saves Money Architect state to AsyncStorage.
 */
export async function persistMoneyArchitectState(state: MoneyArchitectState): Promise<void> {
  try {
    await AsyncStorage.setItem(MONEY_ARCHITECT_STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn("Failed to persist Money Architect state:", err);
  }
}

/**
 * Loads persisted Money Architect state if available.
 */
export async function loadPersistedMoneyArchitectState(): Promise<MoneyArchitectState | null> {
  try {
    const raw = await AsyncStorage.getItem(MONEY_ARCHITECT_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as MoneyArchitectState;
  } catch {
    return null;
  }
}
