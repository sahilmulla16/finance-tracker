import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  classifyCategoryByDefault,
  computeMoneyArchitectInitialState,
  recalculateMoneyArchitect,
  generateArchitectureInsights,
  MoneyArchitectState,
} from "../services/ai/moneyArchitectEngine";
import {
  processLocalZenoQuery,
  checkFinanceScope,
  LocalZenoContext,
} from "../services/ai/localZenoEngine";
import { computeFinancialAggregates } from "../services/ai/financialDataAggregator";
import { Transaction, Category, Account, UserSettings } from "../context/FinanceContext";
import { AIMoneyArchitectCardData } from "../services/ai/aiTypes";

describe("Zeno AI — Money Architect Capability Suite", () => {
  const mockCategories: Category[] = [
    { id: "cat-rent", name: "Rent & Housing", color: "#6366F1", icon: "home" },
    { id: "cat-groceries", name: "Groceries & Ration", color: "#10B981", icon: "shopping-bag" },
    { id: "cat-utilities", name: "Electricity & Gas", color: "#F59E0B", icon: "zap" },
    { id: "cat-dining", name: "Dining Out & Swiggy", color: "#EC4899", icon: "coffee" },
    { id: "cat-shopping", name: "Shopping & Clothes", color: "#8B5CF6", icon: "gift" },
    { id: "cat-subs", name: "Netflix & Spotify", color: "#3B82F6", icon: "tv" },
  ];

  const mockAccounts: Account[] = [
    { id: "acc-bank", name: "HDFC Savings", balance: 180000, type: "SAVINGS", color: "#2563EB", icon: "briefcase" },
    { id: "acc-cash", name: "Cash Wallet", balance: 20000, type: "CASH", color: "#10B981", icon: "dollar-sign" },
    { id: "acc-card", name: "Credit Card", balance: -15000, type: "CREDIT", color: "#EF4444", icon: "credit-card" },
  ];

  const mockSettings: UserSettings = {
    currency: "INR",
    theme: "system",
    notifications: true,
    haptics: true,
    smartAutoTrack: true,
    autoTrackSms: true,
    autoTrackUpiNotifications: true,
    autoTrackPromotionalDeduplication: true,
    profileName: "Sahil Mulla",
    monthlyBudget: 50000,
  };

  const now = new Date();
  const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const mockTransactions: Transaction[] = [
    {
      id: "tx-1",
      amount: 25000,
      description: "Apartment Rent",
      category: "Rent & Housing",
      categoryId: "cat-rent",
      date: `${currentMonthPrefix}-02`,
      type: "EXPENSE",
      accountId: "acc-bank",
      createdAt: `${currentMonthPrefix}-02T10:00:00.000Z`,
    },
    {
      id: "tx-2",
      amount: 8000,
      description: "Supermarket Groceries",
      category: "Groceries & Ration",
      categoryId: "cat-groceries",
      date: `${currentMonthPrefix}-05`,
      type: "EXPENSE",
      accountId: "acc-bank",
      createdAt: `${currentMonthPrefix}-05T12:00:00.000Z`,
    },
    {
      id: "tx-3",
      amount: 3000,
      description: "Electricity Bill",
      category: "Electricity & Gas",
      categoryId: "cat-utilities",
      date: `${currentMonthPrefix}-08`,
      type: "EXPENSE",
      accountId: "acc-bank",
      createdAt: `${currentMonthPrefix}-08T14:00:00.000Z`,
    },
    {
      id: "tx-4",
      amount: 6000,
      description: "Zomato & Dining",
      category: "Dining Out & Swiggy",
      categoryId: "cat-dining",
      date: `${currentMonthPrefix}-10`,
      type: "EXPENSE",
      accountId: "acc-bank",
      createdAt: `${currentMonthPrefix}-10T19:00:00.000Z`,
    },
    {
      id: "tx-5",
      amount: 5000,
      description: "Zara Shopping",
      category: "Shopping & Clothes",
      categoryId: "cat-shopping",
      date: `${currentMonthPrefix}-12`,
      type: "EXPENSE",
      accountId: "acc-bank",
      createdAt: `${currentMonthPrefix}-12T16:00:00.000Z`,
    },
    {
      id: "tx-6",
      amount: 1500,
      description: "Monthly Streaming",
      category: "Netflix & Spotify",
      categoryId: "cat-subs",
      date: `${currentMonthPrefix}-14`,
      type: "EXPENSE",
      accountId: "acc-bank",
      createdAt: `${currentMonthPrefix}-14T09:00:00.000Z`,
    },
    {
      id: "tx-inc-1",
      amount: 85000,
      description: "Tech Salary",
      category: "Salary",
      date: `${currentMonthPrefix}-01`,
      type: "INCOME",
      accountId: "acc-bank",
      createdAt: `${currentMonthPrefix}-01T09:00:00.000Z`,
    },
  ];

  describe("Pillar 1: Burn Classification Heuristics", () => {
    test("Correctly classifies core survival expenses as essential", () => {
      assert.equal(classifyCategoryByDefault("Rent & Maintenance"), "essential");
      assert.equal(classifyCategoryByDefault("Monthly Groceries"), "essential");
      assert.equal(classifyCategoryByDefault("Electricity Bill"), "essential");
      assert.equal(classifyCategoryByDefault("Water & Gas"), "essential");
      assert.equal(classifyCategoryByDefault("Home Loan EMI"), "essential");
      assert.equal(classifyCategoryByDefault("Health & Pharmacy"), "essential");
      assert.equal(classifyCategoryByDefault("Children Tuition Fee"), "essential");
    });

    test("Correctly classifies discretionary expenses as lifestyle", () => {
      assert.equal(classifyCategoryByDefault("Dining Out"), "lifestyle");
      assert.equal(classifyCategoryByDefault("Swiggy & Zomato"), "lifestyle");
      assert.equal(classifyCategoryByDefault("Weekend Shopping"), "lifestyle");
      assert.equal(classifyCategoryByDefault("Cinema & Entertainment"), "lifestyle");
      assert.equal(classifyCategoryByDefault("Netflix Subscription"), "lifestyle");
      assert.equal(classifyCategoryByDefault("Gym Membership"), "lifestyle");
      assert.equal(classifyCategoryByDefault("Flight Tickets & Travel"), "lifestyle");
    });
  });

  describe("Engine State Computation & Financial Data Binding", () => {
    test("Initializes full Money Architect state with accurate totals", () => {
      const aggregates = computeFinancialAggregates(
        mockTransactions,
        mockCategories,
        mockAccounts,
        mockSettings,
        mockSettings.monthlyBudget,
      );

      const state = computeMoneyArchitectInitialState(
        mockTransactions,
        mockCategories,
        mockAccounts,
        mockSettings,
        aggregates,
        mockSettings.monthlyBudget,
      );

      assert.equal(state.currentStep, "intro");
      assert.equal(state.currencySym, "₹");

      // Burn verification
      // Essential: Rent (25000) + Groceries (8000) + Utilities (3000) = 36000
      // Lifestyle: Dining (6000) + Shopping (5000) + Subs (1500) = 12500
      // Total Burn = 48500
      assert.equal(state.burn.essentialTotal, 36000);
      assert.equal(state.burn.lifestyleTotal, 12500);
      assert.equal(state.burn.totalMonthlyBurn, 48500);

      // Runway verification
      // Eligible savings = HDFC Savings (180000) + Cash (20000) = 200000 (credit card excluded)
      assert.equal(state.runway.currentSavings, 200000);
      assert.equal(state.runway.targetMonths, 6);
      // Coverage = 200000 / 48500 = 4.1 months
      assert.equal(state.runway.coverageMonths, 4.1);

      // Build verification
      // Income = 85000
      // Surplus = 85000 - 48500 = 36500
      assert.equal(state.build.monthlyIncome, 85000);
      assert.equal(state.build.monthlySurplus, 36500);
      assert.equal(state.build.savingsRate, Math.round((36500 / 85000) * 100)); // 43%

      // Play verification
      assert.ok(state.play.playAllowance > 0);
      assert.ok(state.play.playAllowance <= state.build.monthlySurplus);
      assert.equal(state.play.isOverCapacity, false);
    });
  });

  describe("Deterministic Upstream-Downstream Recalculations", () => {
    test("Reclassifying a category updates Burn, Runway, Build, and Play synchronously", () => {
      const aggregates = computeFinancialAggregates(
        mockTransactions,
        mockCategories,
        mockAccounts,
        mockSettings,
        mockSettings.monthlyBudget,
      );

      const initial = computeMoneyArchitectInitialState(
        mockTransactions,
        mockCategories,
        mockAccounts,
        mockSettings,
        aggregates,
      );

      // Reclassify Dining (6000) from Lifestyle to Essential
      const updatedCategories = initial.burn.categories.map((c) =>
        c.name.includes("Dining") ? { ...c, classification: "essential" as const } : c,
      );

      const recalculated = recalculateMoneyArchitect({
        ...initial,
        burn: { ...initial.burn, categories: updatedCategories },
      });

      // Essential should increase by 6000 (36000 -> 42000)
      // Lifestyle should decrease by 6000 (12500 -> 6500)
      // Total Burn remains 48500
      assert.equal(recalculated.burn.essentialTotal, 42000);
      assert.equal(recalculated.burn.lifestyleTotal, 6500);
      assert.equal(recalculated.burn.totalMonthlyBurn, 48500);

      // Runway burn is based on essential: 42000
      assert.equal(recalculated.runway.monthlyBurn, 42000);
      // Target for 6 months = 42000 * 6 = 252000
      assert.equal(recalculated.runway.targetAmount, 252000);
      // Coverage = 200000 / 42000 = 4.8 months
      assert.equal(recalculated.runway.coverageMonths, 4.8);
    });

    test("Adjusting safety net target horizon updates runway target and progress", () => {
      const aggregates = computeFinancialAggregates(
        mockTransactions,
        mockCategories,
        mockAccounts,
        mockSettings,
      );

      const initial = computeMoneyArchitectInitialState(
        mockTransactions,
        mockCategories,
        mockAccounts,
        mockSettings,
        aggregates,
      );

      // Change target from 6 to 3 months
      const state3Mo: MoneyArchitectState = {
        ...initial,
        runway: { ...initial.runway, targetMonths: 3 },
      };

      const recalculated = recalculateMoneyArchitect(state3Mo);
      assert.equal(recalculated.runway.targetMonths, 3);
      assert.equal(recalculated.runway.targetAmount, recalculated.runway.monthlyBurn * 3);
      // With 4.1 months coverage and 3 months target, progress should be 100%
      assert.equal(recalculated.runway.progressPercent, 100);
    });
  });

  describe("Personalized Observations & Action Items", () => {
    test("Generates actionable observations based on financial architecture", () => {
      const aggregates = computeFinancialAggregates(
        mockTransactions,
        mockCategories,
        mockAccounts,
        mockSettings,
      );

      const state = computeMoneyArchitectInitialState(
        mockTransactions,
        mockCategories,
        mockAccounts,
        mockSettings,
        aggregates,
      );

      const { keyInsights, actionItems } = generateArchitectureInsights(state, "₹");
      assert.ok(keyInsights.length >= 3);
      assert.ok(keyInsights.some((i) => i.toLowerCase().includes("essential")));
      assert.ok(keyInsights.some((i) => i.toLowerCase().includes("runway")));
      assert.ok(keyInsights.some((i) => i.toLowerCase().includes("surplus") || i.toLowerCase().includes("wealth")));
      assert.ok(actionItems.length >= 1);
    });
  });

  describe("Zeno AI Chat Intent Routing & Card Integration", () => {
    test("Routes 'Where is my money going?' to Money Architect card", () => {
      const aggregates = computeFinancialAggregates(
        mockTransactions,
        mockCategories,
        mockAccounts,
        mockSettings,
      );

      const context: LocalZenoContext = {
        transactions: mockTransactions,
        categories: mockCategories,
        accounts: mockAccounts,
        settings: mockSettings,
        aggregates,
        monthlyBudget: mockSettings.monthlyBudget,
      };

      const architectQueries = [
        "Build my money architecture",
        "Launch Money Architect",
        "money architect",
        "four pillars",
      ];

      for (const q of architectQueries) {
        const response = processLocalZenoQuery(q, context);
        assert.ok(response.cards && response.cards.length > 0, `Query failed: ${q}`);
        const card = response.cards[0] as AIMoneyArchitectCardData;
        assert.equal(card.type, "money_architect", `Query did not return money_architect card: ${q}`);
        assert.ok(card.burnAmount.includes("₹"), `Missing currency symbol in burnAmount for query: ${q}`);
        assert.ok(card.runwayMonths > 0, `Invalid runwayMonths for query: ${q}`);
        assert.ok(card.surplusAmount.includes("₹"), `Missing surplusAmount for query: ${q}`);
        assert.ok(card.playAmount.includes("₹"), `Missing playAmount for query: ${q}`);
        assert.ok(
          response.followUps?.some((f) => f.label.toLowerCase().includes("architect")),
          `Missing architect follow-up in response for query: ${q}`,
        );
      }

      // Spending insights query must display category breakdown in chat (NOT launch Money Architect modal)
      const spendingInsightResponse = processLocalZenoQuery("Where is my money going?", context);
      assert.ok(spendingInsightResponse.cards && spendingInsightResponse.cards.length > 0);
      assert.equal(spendingInsightResponse.cards[0].type, "category_breakdown");

      // Cash flow & savings queries must provide actionable advisory
      const losingMoneyResponse = processLocalZenoQuery("Am I losing money?", context);
      assert.ok(losingMoneyResponse.text.includes("cash flow") || losingMoneyResponse.text.includes("losing money"));

      const saveMoreResponse = processLocalZenoQuery("How can I save more?", context);
      assert.ok(saveMoreResponse.text.includes("savings") || saveMoreResponse.text.includes("Trim"));
    });

    test("Maintains finance scope check for Money Architect prompts", () => {
      assert.equal(checkFinanceScope("Build my money architecture").inScope, true);
      assert.equal(checkFinanceScope("Where is my money going?").inScope, true);
      assert.equal(checkFinanceScope("Analyze my finances").inScope, true);
    });
  });

  describe("Final UX Refinements: Accurate Monthly Average & Growth Projection", () => {
    test("Calculates true monthly average across complete tracked months including 0-spending months", () => {
      // User with 3 completed months (2026-01, 2026-02, 2026-03)
      const historicalTransactions: Transaction[] = [
        // Groceries: Jan 5000, Feb 6000, Mar 4000 -> Avg = 5000
        { id: "g-1", amount: 5000, date: "2026-01-10", type: "EXPENSE", category: "Groceries", categoryId: "cat-g" } as Transaction,
        { id: "g-2", amount: 6000, date: "2026-02-12", type: "EXPENSE", category: "Groceries", categoryId: "cat-g" } as Transaction,
        { id: "g-3", amount: 4000, date: "2026-03-15", type: "EXPENSE", category: "Groceries", categoryId: "cat-g" } as Transaction,

        // Entertainment: Jan 3000, Feb 0 (no tx), Mar 3000 -> Avg = (3000 + 0 + 3000) / 3 = 2000
        { id: "e-1", amount: 3000, date: "2026-01-18", type: "EXPENSE", category: "Entertainment", categoryId: "cat-e" } as Transaction,
        { id: "e-3", amount: 3000, date: "2026-03-20", type: "EXPENSE", category: "Entertainment", categoryId: "cat-e" } as Transaction,

        // Income: 60000 in each of the 3 months
        { id: "inc-1", amount: 60000, date: "2026-01-01", type: "INCOME" } as Transaction,
        { id: "inc-2", amount: 60000, date: "2026-02-01", type: "INCOME" } as Transaction,
        { id: "inc-3", amount: 60000, date: "2026-03-01", type: "INCOME" } as Transaction,
      ];

      const agg = computeFinancialAggregates(historicalTransactions, [], [], mockSettings);
      const state = computeMoneyArchitectInitialState(
        historicalTransactions,
        [],
        mockAccounts,
        mockSettings,
        agg,
      );

      // Groceries average must be 5000
      const groceries = state.burn.categories.find((c) => c.name === "Groceries");
      assert.ok(groceries);
      assert.equal(groceries.monthlyAverage, 5000);
      assert.equal(groceries.hasEnoughHistory, true);

      // Entertainment average must be (3000 + 0 + 3000) / 3 = 2000
      const entertainment = state.burn.categories.find((c) => c.name === "Entertainment");
      assert.ok(entertainment);
      assert.equal(entertainment.monthlyAverage, 2000);
      assert.equal(entertainment.hasEnoughHistory, true);

      // Tracked months count must be 3
      assert.equal(state.burn.trackedMonthsCount, 3);
      assert.equal(state.burn.historySummary, "Average across 3 tracked months");

      // Total burn must be sum of averages: 5000 (essential) + 2000 (lifestyle) = 7000
      assert.equal(state.burn.essentialTotal, 5000);
      assert.equal(state.burn.lifestyleTotal, 2000);
      assert.equal(state.burn.totalMonthlyBurn, 7000);
    });

    test("Calculates 12-month growth projection and factual observation correctly", () => {
      // Mock state matching user request example:
      // Income: 60000, Expenses: 40000, Surplus: 20000, Play: 5000
      // Available for saving & goals: 15000
      // 12-Month Potential: 180000
      const sampleState: MoneyArchitectState = {
        currentStep: "summary",
        currencyCode: "INR",
        currencySym: "₹",
        burn: {
          essentialTotal: 30000,
          lifestyleTotal: 10000,
          totalMonthlyBurn: 40000,
          categories: [],
          isConfirmed: true,
          trackedMonthsCount: 6,
          historySummary: "Average across 6 tracked months",
        },
        runway: {
          currentSavings: 120000,
          monthlyBurn: 40000,
          targetMonths: 6,
          targetAmount: 240000,
          coverageMonths: 3.0,
          progressPercent: 50,
          remainingAmount: 120000,
          hasUserSetSavings: true,
        },
        build: {
          monthlyIncome: 60000,
          monthlyBurn: 40000,
          monthlySurplus: 20000,
          savingsRate: 33,
          selectedSurplusGoals: ["emergency", "invest"],
        },
        play: {
          playAllowance: 5000,
          recommendedMaxPlay: 5000,
          remainingSurplusAfterPlay: 15000,
          isOverCapacity: false,
          selectedPlayCategories: ["Dining & Restaurants", "Shopping"],
        },
        isCompleted: true,
        lastUpdated: new Date().toISOString(),
      };

      const projection = (require("../services/ai/moneyArchitectEngine")).calculateGrowthProjection(sampleState, "₹");
      assert.equal(projection.monthlySavingsForGoals, 15000);
      assert.equal(projection.twelveMonthPotentialSavings, 180000);
      assert.ok(projection.observationText.includes("40,000"));
      assert.ok(projection.observationText.includes("2.4L") || projection.observationText.includes("240,000"));
      assert.ok(projection.observationText.includes("5,000"));
      assert.ok(projection.projectionNarrative.includes("15,000"));
      assert.ok(projection.projectionNarrative.includes("1.8L") || projection.projectionNarrative.includes("180,000"));
    });

    test("Recalculates runway progress with accurate single-decimal precision (e.g. 1.5L / 2.4L = 62.5%)", () => {
      const baseState: MoneyArchitectState = {
        currentStep: "runway",
        currencyCode: "INR",
        currencySym: "₹",
        burn: {
          essentialTotal: 40000,
          lifestyleTotal: 10000,
          totalMonthlyBurn: 50000,
          categories: [
            { id: "1", name: "Rent", amount: 40000, monthlyAverage: 40000, classification: "essential" },
            { id: "2", name: "Dining", amount: 10000, monthlyAverage: 10000, classification: "lifestyle" },
          ],
          isConfirmed: true,
          trackedMonthsCount: 3,
        },
        runway: {
          currentSavings: 150000,
          monthlyBurn: 40000,
          targetMonths: 6,
          targetAmount: 240000,
          coverageMonths: 3.8,
          progressPercent: 50,
          remainingAmount: 90000,
          hasUserSetSavings: true,
        },
        build: {
          monthlyIncome: 80000,
          monthlyBurn: 50000,
          monthlySurplus: 30000,
          savingsRate: 38,
          selectedSurplusGoals: ["emergency"],
        },
        play: {
          playAllowance: 5000,
          recommendedMaxPlay: 7500,
          remainingSurplusAfterPlay: 25000,
          isOverCapacity: false,
          selectedPlayCategories: ["Dining"],
        },
        isCompleted: false,
        lastUpdated: new Date().toISOString(),
      };

      const recalculated = recalculateMoneyArchitect(baseState);
      // Target: 40,000 * 6 = 240,000
      // Current savings: 150,000
      // Progress: 150,000 / 240,000 * 100 = 62.5%
      // Remaining: 240,000 - 150,000 = 90,000
      assert.equal(recalculated.runway.targetAmount, 240000);
      assert.equal(recalculated.runway.currentSavings, 150000);
      assert.equal(recalculated.runway.progressPercent, 62.5);
      assert.equal(recalculated.runway.remainingAmount, 90000);
    });

    test("Calculates negative cash flow 12-month projected shortfall without clamping to ₹0", () => {
      // Income: 40000, Expenses: 50000 -> Deficit: -10000/mo
      // Projected 12-month shortfall: -120000
      const deficitState: MoneyArchitectState = {
        currentStep: "summary",
        currencyCode: "INR",
        currencySym: "₹",
        burn: {
          essentialTotal: 35000,
          lifestyleTotal: 15000,
          totalMonthlyBurn: 50000,
          categories: [
            { id: "1", name: "Rent", amount: 35000, monthlyAverage: 35000, classification: "essential" },
            { id: "2", name: "Dining", amount: 15000, monthlyAverage: 15000, classification: "lifestyle" },
          ],
          isConfirmed: true,
          trackedMonthsCount: 3,
        },
        runway: {
          currentSavings: 50000,
          monthlyBurn: 50000,
          targetMonths: 6,
          targetAmount: 300000,
          coverageMonths: 1.0,
          progressPercent: 16.7,
          remainingAmount: 250000,
          hasUserSetSavings: true,
        },
        build: {
          monthlyIncome: 40000,
          monthlyBurn: 50000,
          monthlySurplus: 0,
          savingsRate: 0,
          selectedSurplusGoals: [],
        },
        play: {
          playAllowance: 0,
          recommendedMaxPlay: 0,
          remainingSurplusAfterPlay: 0,
          isOverCapacity: false,
          selectedPlayCategories: [],
        },
        isCompleted: true,
        lastUpdated: new Date().toISOString(),
      };

      const projection = (require("../services/ai/moneyArchitectEngine")).calculateGrowthProjection(deficitState, "₹");

      assert.equal(projection.isLosingMoney, true);
      assert.equal(projection.netMonthlyCashFlow, -10000);
      assert.equal(projection.twelveMonthProjectedNet, -120000);
      assert.ok(projection.twelveMonthProjectedNet < 0, "Deficit must not be clamped to 0");
      assert.equal(projection.cashFlowStatus, "deficit");
      assert.ok(projection.cashFlowAdvisory.includes("expenses are currently ₹10,000 higher than your income"));
      assert.ok(projection.shortfallSupportingText.includes("short by ₹1.2L") || projection.shortfallSupportingText.includes("short by ₹1,20,000"));
      assert.ok(projection.shortfallSupportingText.includes("not a guaranteed future"));
    });

    test("Handles data unavailable state when income and spending are both 0", () => {
      const emptyState: MoneyArchitectState = {
        currentStep: "summary",
        currencyCode: "INR",
        currencySym: "₹",
        burn: {
          essentialTotal: 0,
          lifestyleTotal: 0,
          totalMonthlyBurn: 0,
          categories: [],
          isConfirmed: false,
          trackedMonthsCount: 0,
        },
        runway: {
          currentSavings: 0,
          monthlyBurn: 0,
          targetMonths: 6,
          targetAmount: 0,
          coverageMonths: 0,
          progressPercent: 0,
          remainingAmount: 0,
          hasUserSetSavings: false,
        },
        build: {
          monthlyIncome: 0,
          monthlyBurn: 0,
          monthlySurplus: 0,
          savingsRate: 0,
          selectedSurplusGoals: [],
        },
        play: {
          playAllowance: 0,
          recommendedMaxPlay: 0,
          remainingSurplusAfterPlay: 0,
          isOverCapacity: false,
          selectedPlayCategories: [],
        },
        isCompleted: true,
        lastUpdated: new Date().toISOString(),
      };

      const projection = (require("../services/ai/moneyArchitectEngine")).calculateGrowthProjection(emptyState, "₹");
      assert.equal(projection.isDataUnavailable, true);
    });

    test("Generates structured expandable suggestions with observation, action, and benefit", () => {
      const activeState: MoneyArchitectState = {
        currentStep: "summary",
        currencyCode: "INR",
        currencySym: "₹",
        burn: {
          essentialTotal: 30000,
          lifestyleTotal: 15000,
          totalMonthlyBurn: 45000,
          categories: [
            { id: "cat-1", name: "Dining & Cafes", amount: 6000, monthlyAverage: 6000, classification: "lifestyle" },
            { id: "cat-2", name: "Shopping", amount: 5000, monthlyAverage: 5000, classification: "lifestyle" },
            { id: "cat-3", name: "Subscriptions", amount: 2000, monthlyAverage: 2000, classification: "lifestyle" },
          ],
          isConfirmed: true,
          trackedMonthsCount: 4,
        },
        runway: {
          currentSavings: 100000,
          monthlyBurn: 30000,
          targetMonths: 6,
          targetAmount: 180000,
          coverageMonths: 3.3,
          progressPercent: 55.6,
          remainingAmount: 80000,
          hasUserSetSavings: true,
        },
        build: {
          monthlyIncome: 65000,
          monthlyBurn: 45000,
          monthlySurplus: 20000,
          savingsRate: 31,
          selectedSurplusGoals: ["emergency"],
        },
        play: {
          playAllowance: 5000,
          recommendedMaxPlay: 5000,
          remainingSurplusAfterPlay: 15000,
          isOverCapacity: false,
          selectedPlayCategories: ["Dining & Cafes"],
        },
        isCompleted: true,
        lastUpdated: new Date().toISOString(),
      };

      const projection = (require("../services/ai/moneyArchitectEngine")).calculateGrowthProjection(activeState, "₹");

      assert.ok(projection.categorySavingsOpportunities.length >= 3);
      const dining = projection.categorySavingsOpportunities.find((c: any) => c.categoryName.includes("Dining"));
      assert.ok(dining);
      assert.equal(dining.isPersonalized, true);
      assert.ok(dining.shortSubtitle.length > 0);
      assert.ok(dining.observation.includes("6,000"));
      assert.ok(dining.action.length > 0);
      assert.ok(dining.benefit.includes("1,200") || dining.benefit.includes("free up"));
    });

    test("Provides labeled general suggestions when user has insufficient transaction history", () => {
      const freshState: MoneyArchitectState = {
        currentStep: "summary",
        currencyCode: "INR",
        currencySym: "₹",
        burn: {
          essentialTotal: 0,
          lifestyleTotal: 0,
          totalMonthlyBurn: 0,
          categories: [],
          isConfirmed: false,
          trackedMonthsCount: 0,
        },
        runway: {
          currentSavings: 0,
          monthlyBurn: 0,
          targetMonths: 6,
          targetAmount: 0,
          coverageMonths: 0,
          progressPercent: 0,
          remainingAmount: 0,
          hasUserSetSavings: false,
        },
        build: {
          monthlyIncome: 0,
          monthlyBurn: 0,
          monthlySurplus: 0,
          savingsRate: 0,
          selectedSurplusGoals: [],
        },
        play: {
          playAllowance: 0,
          recommendedMaxPlay: 0,
          remainingSurplusAfterPlay: 0,
          isOverCapacity: false,
          selectedPlayCategories: [],
        },
        isCompleted: true,
        lastUpdated: new Date().toISOString(),
      };

      const projection = (require("../services/ai/moneyArchitectEngine")).calculateGrowthProjection(freshState, "₹");

      assert.ok(projection.categorySavingsOpportunities.length > 0);
      projection.categorySavingsOpportunities.forEach((item: any) => {
        assert.equal(item.isPersonalized, false);
        assert.ok(item.shortSubtitle.includes("General"));
        assert.ok(item.observation.length > 0);
        assert.ok(item.action.length > 0);
        assert.ok(item.benefit.length > 0);
      });
    });
  });
});

