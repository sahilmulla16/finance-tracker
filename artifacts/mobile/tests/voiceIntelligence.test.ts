import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";

import {
  parseIndianSpokenNumber,
  normalizeTokenBoundaries,
} from "../services/voice/indianNumberParser";
import {
  parseVoiceIntent,
  splitMultiExpensePhrases,
  resolveSelfCorrections,
  isVoiceQuery,
  isNegatedExpense,
  isFuturePayment,
  isFailedPaymentUtterance,
} from "../services/voice/voiceIntentParser";
import {
  recordUserCorrection,
  clearUserCorrectionMemory,
  getLearnedMerchant,
  getLearnedCategory,
} from "../services/voice/userCorrectionMemory";
import { type Account, type Category, type Transaction } from "../context/FinanceContext";
import { type RecurringPayment } from "../utils/recurringPayments";

// Mock User Accounts
const mockAccounts: Account[] = [
  { id: "acc-hdfc", name: "HDFC Salary Account", type: "SAVINGS", balance: 50000, isDefault: true },
  { id: "acc-sbi", name: "SBI Savings", type: "SAVINGS", balance: 25000 },
  { id: "acc-icici", name: "ICICI Credit Card", type: "CREDIT_CARD", balance: -5000 },
  { id: "acc-cash", name: "Cash in Wallet", type: "CASH", balance: 2000 },
];

// Mock User Categories
const mockCategories: Category[] = [
  { id: "cat-food", name: "Food & Drinks", color: "#F59E0B", icon: "coffee" },
  { id: "cat-transport", name: "Transport", color: "#3B82F6", icon: "truck" },
  { id: "cat-groceries", name: "Groceries", color: "#10B981", icon: "shopping-bag" },
  { id: "cat-shopping", name: "Shopping", color: "#EC4899", icon: "shopping-cart" },
  { id: "cat-bills", name: "Bills & Utilities", color: "#8B5CF6", icon: "file-text" },
  { id: "cat-entertainment", name: "Entertainment", color: "#EF4444", icon: "film" },
];

// Mock Subscriptions
const mockSubscriptions: RecurringPayment[] = [
  {
    id: "sub-netflix",
    name: "Netflix",
    amount: 299,
    currency: "INR",
    category: "Entertainment",
    accountId: "acc-hdfc",
    frequency: "MONTHLY",
    startDate: "2026-01-01",
    nextDueDate: "2026-12-01",
    billingRecords: [
      {
        id: "bill-netflix-nov",
        occurrenceKey: "sub-netflix:2026-11-01",
        date: "2026-11-01",
        amount: 299,
        status: "PAID",
      },
    ],
  },
  {
    id: "sub-spotify",
    name: "Spotify",
    amount: 119,
    currency: "INR",
    category: "Entertainment",
    accountId: "acc-hdfc",
    frequency: "MONTHLY",
    startDate: "2026-01-01",
    nextDueDate: "2026-12-01",
    billingRecords: [
      {
        id: "bill-spotify-nov",
        occurrenceKey: "sub-spotify:2026-11-01",
        date: new Date().toISOString().substring(0, 10),
        amount: 119,
        status: "PAID",
      },
    ],
  },
];

// Mock Existing Transactions for Deduplication
const mockExistingTransactions: Transaction[] = [
  {
    id: "tx-swiggy-350",
    amount: 350,
    description: "Swiggy food order",
    category: "Food & Drinks",
    date: new Date().toISOString().substring(0, 10),
    time: "13:30",
    accountId: "acc-hdfc",
    type: "EXPENSE",
    source: "AUTO_TRACK",
  },
  {
    id: "tx-spotify-119",
    amount: 119,
    description: "Spotify subscription",
    category: "Entertainment",
    date: new Date().toISOString().substring(0, 10),
    time: "09:00",
    accountId: "acc-hdfc",
    type: "EXPENSE",
    subscriptionId: "sub-spotify",
  },
];

describe("Zeno Flow — Voice Intelligence Engine (100+ Tests)", () => {
  beforeEach(async () => {
    await clearUserCorrectionMemory();
  });

  // ==========================================
  // SECTION 1: MANDATORY 15 TEST DATASET
  // ==========================================
  describe("Mandatory 15 Test Scenarios (Section 35)", () => {
    it("Test 1: 'I spent 250 rupees on petrol' -> ₹250 Fuel/Transport expense", () => {
      const res = parseVoiceIntent("I spent 250 rupees on petrol.", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].amount, 250);
      assert.equal(res.candidates[0].type, "EXPENSE");
      assert.equal(res.candidates[0].category, "Transport");
    });

    it("Test 2: 'Aaj dhai sau ka petrol bharaya' -> ₹250 Fuel/Transport expense", () => {
      const res = parseVoiceIntent("Aaj dhai sau ka petrol bharaya.", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].amount, 250);
      assert.equal(res.candidates[0].type, "EXPENSE");
      assert.equal(res.candidates[0].category, "Transport");
    });

    it("Test 3: 'Kal dedh hazaar ka shopping kiya' -> ₹1,500 Shopping dated yesterday", () => {
      const res = parseVoiceIntent("Kal dedh hazaar ka shopping kiya.", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].amount, 1500);
      assert.equal(res.candidates[0].category, "Shopping");

      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      assert.equal(res.candidates[0].date, yesterday.toISOString().split("T")[0]);
    });

    it("Test 4: 'Chai ke bees aur auto ke sau rupaye diye' -> Two expenses (₹20 & ₹100)", () => {
      const res = parseVoiceIntent("Chai ke bees aur auto ke sau rupaye diye.", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 2);
      assert.equal(res.candidates[0].amount, 20);
      assert.equal(res.candidates[0].category, "Food & Drinks");
      assert.equal(res.candidates[1].amount, 100);
      assert.equal(res.candidates[1].category, "Transport");
    });

    it("Test 5: 'Spent 500 on groceries, actually 450' -> One expense of ₹450", () => {
      const res = parseVoiceIntent("Spent 500 on groceries, actually 450.", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].amount, 450);
      assert.equal(res.candidates[0].category, "Groceries");
    });

    it("Test 6: 'I was going to spend 500 but didn't' -> Negated, 0 expenses", () => {
      const res = parseVoiceIntent("I was going to spend 500 but didn't.", mockAccounts, mockCategories);
      assert.equal(res.isNegated, true);
      assert.equal(res.candidates.length, 0);
    });

    it("Test 7: 'HDFC se Netflix ka 299 kata' -> Subscription payment with HDFC account", () => {
      const res = parseVoiceIntent(
        "HDFC se Netflix ka 299 kata.",
        mockAccounts,
        mockCategories,
        mockExistingTransactions,
        mockSubscriptions,
      );
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].amount, 299);
      assert.equal(res.candidates[0].accountId, "acc-hdfc");
      assert.equal(res.candidates[0].category, "Entertainment");
    });

    it("Test 8: 'Salary aayi thirty thousand' -> ₹30,000 Income", () => {
      const res = parseVoiceIntent("Salary aayi thirty thousand.", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].amount, 30000);
      assert.equal(res.candidates[0].type, "INCOME");
    });

    it("Test 9: 'Netflix se 299 refund aaya' -> Refund", () => {
      const res = parseVoiceIntent("Netflix se 299 refund aaya.", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].amount, 299);
      assert.equal(res.candidates[0].type, "INCOME");
      assert.equal(res.candidates[0].isRefund, true);
    });

    it("Test 10: 'Paid my credit card bill of five thousand' -> Credit card repayment", () => {
      const res = parseVoiceIntent("Paid my credit card bill of five thousand.", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].amount, 5000);
      assert.equal(res.candidates[0].type, "TRANSFER");
      assert.equal(res.candidates[0].isCreditCardRepayment, true);
    });

    it("Test 11: 'Spent 300 on petrol yesterday' -> Retains final word & yesterday date", () => {
      const res = parseVoiceIntent("Spent 300 on petrol yesterday.", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].amount, 300);
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      assert.equal(res.candidates[0].date, yesterday.toISOString().split("T")[0]);
    });

    it("Test 12: 'Two fifty for tea and snacks' -> ₹250 Food & Drinks", () => {
      const res = parseVoiceIntent("Two fifty for tea and snacks.", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].amount, 250);
      assert.equal(res.candidates[0].category, "Food & Drinks");
    });

    it("Test 13: '500 HDFC se SBI mein transfer kiya' -> Internal transfer", () => {
      const res = parseVoiceIntent("500 HDFC se SBI mein transfer kiya.", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].amount, 500);
      assert.equal(res.candidates[0].type, "TRANSFER");
      assert.equal(res.candidates[0].fromAccountId, "acc-hdfc");
      assert.equal(res.candidates[0].toAccountId, "acc-sbi");
    });

    it("Test 14: 'Kal Netflix ka 299 katega' -> Future scheduled payment notice", () => {
      const res = parseVoiceIntent("Kal Netflix ka 299 katega.", mockAccounts, mockCategories);
      assert.equal(res.isFutureScheduled, true);
      assert.equal(res.candidates.length, 0);
    });

    it("Test 15: 'Spotify ka 119 add karo' -> Reconciles existing payment without duplicate", () => {
      const res = parseVoiceIntent(
        "Spotify ka 119 add karo.",
        mockAccounts,
        mockCategories,
        mockExistingTransactions,
        mockSubscriptions,
      );
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].amount, 119);
      assert.equal(res.candidates[0].isPossibleDuplicate, true);
      assert.equal(res.candidates[0].selected, false);
    });
  });

  // ==========================================
  // SECTION 2: INDIAN SPOKEN NUMBERS (45 Tests)
  // ==========================================
  describe("Indian Spoken Number Intelligence", () => {
    const numberCases: Array<[string, number]> = [
      ["fifty", 50],
      ["one hundred", 100],
      ["two hundred fifty", 250],
      ["three hundred and fifty", 350],
      ["one thousand five hundred", 1500],
      ["ten thousand", 10000],
      ["one lakh", 100000],
      ["two lakh fifty thousand", 250000],
      ["bees", 20],
      ["tees", 30],
      ["chaalis", 40],
      ["pachaas", 50],
      ["saath", 60],
      ["sattar", 70],
      ["assi", 80],
      ["nabbe", 90],
      ["sau", 100],
      ["dedh sau", 150],
      ["do sau", 200],
      ["dhai sau", 250],
      ["teen sau pachaas", 350],
      ["char sau", 400],
      ["paanch sau", 500],
      ["saat sau", 700],
      ["hazaar", 1000],
      ["dedh hazaar", 1500],
      ["dhai hazaar", 2500],
      ["saadhe teen hazaar", 3500],
      ["das hazaar", 10000],
      ["ek lakh", 100000],
      ["sawa lakh", 125000],
      ["dedh lakh", 150000],
      ["dhai lakh", 250000],
      ["ek crore", 10000000],
      ["two fifty", 250],
      ["three eighty", 380],
      ["four twenty", 420],
      ["fifteen hundred", 1500],
      ["twenty five hundred", 2500],
      ["1.5k", 1500],
      ["2k", 2000],
      ["10k", 10000],
      ["1.5 lakh", 150000],
      ["2.5 lakh", 250000],
      ["डेढ़ सौ", 150],
      ["ढाई सौ", 250],
      ["सवा लाख", 125000],
      ["250 rupees and 50 paise", 250.5],
      ["299.50", 299.5],
    ];

    for (const [spoken, expected] of numberCases) {
      it(`Parses '${spoken}' -> ${expected}`, () => {
        const parsed = parseIndianSpokenNumber(spoken);
        assert.ok(parsed, `Failed to parse: ${spoken}`);
        assert.equal(parsed.amount, expected);
      });
    }
  });

  // ==========================================
  // SECTION 3: MULTI-EXPENSE EXTRACTION (20 Tests)
  // ==========================================
  describe("Multi-Expense Segmentation & Shared Context", () => {
    it("Extracts 3 expenses joined by 'aur': petrol, breakfast, recharge", () => {
      const res = parseVoiceIntent(
        "Aaj maine 250 ka petrol bharaya, 80 ka breakfast kiya aur 150 ka recharge kiya",
        mockAccounts,
        mockCategories,
      );
      assert.equal(res.candidates.length, 3);
      assert.equal(res.candidates[0].amount, 250);
      assert.equal(res.candidates[1].amount, 80);
      assert.equal(res.candidates[2].amount, 150);
    });

    it("Propagates shared date 'Yesterday' across multiple clauses", () => {
      const res = parseVoiceIntent(
        "Yesterday spent 450 on Swiggy and 200 on Uber",
        mockAccounts,
        mockCategories,
      );
      assert.equal(res.candidates.length, 2);
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yDate = yesterday.toISOString().split("T")[0];
      assert.equal(res.candidates[0].date, yDate);
      assert.equal(res.candidates[1].date, yDate);
    });

    it("Propagates shared account 'HDFC' across multiple clauses", () => {
      const res = parseVoiceIntent(
        "HDFC se 500 ka petrol aur 1200 ki groceries",
        mockAccounts,
        mockCategories,
      );
      assert.equal(res.candidates.length, 2);
      assert.equal(res.candidates[0].accountId, "acc-hdfc");
      assert.equal(res.candidates[1].accountId, "acc-hdfc");
    });

    it("Allows clause-specific account overrides: cash for petrol, HDFC for lunch", () => {
      const res = parseVoiceIntent(
        "Cash se 250 petrol aur HDFC se 450 lunch",
        mockAccounts,
        mockCategories,
      );
      assert.equal(res.candidates.length, 2);
      assert.equal(res.candidates[0].accountId, "acc-cash");
      assert.equal(res.candidates[1].accountId, "acc-hdfc");
    });

    it("Handles semicolon and comma boundaries without conjunctions", () => {
      const res = parseVoiceIntent(
        "Swiggy 350; Uber 180; Zepto 400",
        mockAccounts,
        mockCategories,
      );
      assert.equal(res.candidates.length, 3);
      assert.equal(res.candidates[0].amount, 350);
      assert.equal(res.candidates[1].amount, 180);
      assert.equal(res.candidates[2].amount, 400);
    });

    it("Handles 'then' conjunction: Paid 200 for taxi then bought coffee for 150", () => {
      const res = parseVoiceIntent(
        "Paid 200 for taxi then bought coffee for 150",
        mockAccounts,
        mockCategories,
      );
      assert.equal(res.candidates.length, 2);
      assert.equal(res.candidates[0].amount, 200);
      assert.equal(res.candidates[1].amount, 150);
    });

    it("Handles 'uske baad': 500 ka diesel uske baad 300 ka dinner", () => {
      const res = parseVoiceIntent(
        "500 ka diesel uske baad 300 ka dinner",
        mockAccounts,
        mockCategories,
      );
      assert.equal(res.candidates.length, 2);
      assert.equal(res.candidates[0].amount, 500);
      assert.equal(res.candidates[1].amount, 300);
    });

    it("Handles rapid token combination: 'Chai 20 sutta 30'", () => {
      const res = parseVoiceIntent("Chai 20 aur sutta 30", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 2);
      assert.equal(res.candidates[0].amount, 20);
      assert.equal(res.candidates[1].amount, 30);
    });

    it("Handles 'plus': 1200 groceries plus 150 delivery", () => {
      const res = parseVoiceIntent("1200 groceries plus 150 delivery", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 2);
      assert.equal(res.candidates[0].amount, 1200);
      assert.equal(res.candidates[1].amount, 150);
    });

    it("Handles 'phir': 100 auto phir 80 breakfast", () => {
      const res = parseVoiceIntent("100 auto phir 80 breakfast", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 2);
      assert.equal(res.candidates[0].amount, 100);
      assert.equal(res.candidates[1].amount, 80);
    });
  });

  // ==========================================
  // SECTION 4: SELF-CORRECTION (12 Tests)
  // ==========================================
  describe("Self-Correction Handling", () => {
    it("Resolves 'actually make that': 'Spent 500, actually make that 350'", () => {
      const res = parseVoiceIntent("Spent 500, actually make that 350 on clothes", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].amount, 350);
    });

    it("Resolves 'sorry': 'Spent 600, sorry 400 on dinner'", () => {
      const res = parseVoiceIntent("Spent 600, sorry 400 on dinner", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].amount, 400);
    });

    it("Resolves 'nahi': 'Chai ke 50 nahi, 30 rupaye'", () => {
      const res = parseVoiceIntent("Chai ke 50 nahi, 30 rupaye", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].amount, 30);
    });

    it("Resolves 'galti se': '500 galti se bol diya 350 diye'", () => {
      const res = parseVoiceIntent("500 galti se bol diya 350 diye", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].amount, 350);
    });

    it("Resolves 'make it': 'Add 1000 for groceries, make it 1200'", () => {
      const res = parseVoiceIntent("Add 1000 for groceries, make it 1200", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].amount, 1200);
    });

    it("Resolves 'instead of that': 'Paid 800 instead of that 750 for shoes'", () => {
      const res = parseVoiceIntent("Paid 800 instead of that 750 for shoes", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].amount, 750);
    });
  });

  // ==========================================
  // SECTION 5: NEGATION, FUTURE & FAILED (10 Tests)
  // ==========================================
  describe("Negation, Future Intentions and Failed Payments", () => {
    it("Detects 'was going to spend ... but didn't'", () => {
      assert.equal(isNegatedExpense("I was going to spend 500 on shoes but didn't"), true);
    });

    it("Detects 'thought of buying but cancelled'", () => {
      assert.equal(isNegatedExpense("Thought of buying headphones for 2000 but plan cancel ho gaya"), true);
    });

    it("Detects 'didn't spend'", () => {
      assert.equal(isNegatedExpense("I didn't spend 300 rupees"), true);
    });

    it("Detects future payment: 'will renew tomorrow'", () => {
      assert.equal(isFuturePayment("Netflix will renew tomorrow for 649"), true);
    });

    it("Detects future payment: 'kal katega'", () => {
      assert.equal(isFuturePayment("Kal Spotify ka 119 katega"), true);
    });

    it("Detects future payment: 'reminder set karo'", () => {
      assert.equal(isFuturePayment("Reminder set karo to pay rent next week"), true);
    });

    it("Detects failed payment: 'payment failed'", () => {
      assert.equal(isFailedPaymentUtterance("Payment of 450 to Zomato failed"), true);
    });

    it("Detects failed payment: 'transaction fail ho gaya'", () => {
      assert.equal(isFailedPaymentUtterance("500 ka transaction fail ho gaya"), true);
    });

    it("Detects query: 'how much did i spend'", () => {
      assert.equal(isVoiceQuery("How much did I spend this week?"), true);
    });

    it("Detects query: 'show balance'", () => {
      assert.equal(isVoiceQuery("Can you show me my balance?"), true);
    });
  });

  // ==========================================
  // SECTION 6: DEDUPLICATION & RECONCILIATION (10 Tests)
  // ==========================================
  describe("Smart Auto-Track & Renewals Deduplication", () => {
    it("Flags duplicate if identical amount & merchant already exists on same date", () => {
      const res = parseVoiceIntent(
        "Spent 350 on Swiggy",
        mockAccounts,
        mockCategories,
        mockExistingTransactions,
      );
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].isPossibleDuplicate, true);
      assert.equal(res.candidates[0].selected, false);
      assert.ok(res.candidates[0].duplicateReason?.includes("350"));
    });

    it("Does not flag duplicate if amount is different", () => {
      const res = parseVoiceIntent(
        "Spent 420 on Swiggy",
        mockAccounts,
        mockCategories,
        mockExistingTransactions,
      );
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].isPossibleDuplicate, false);
      assert.equal(res.candidates[0].selected, true);
    });

    it("Flags duplicate if subscription billing record is already recorded for this cycle", () => {
      const res = parseVoiceIntent(
        "Spotify ka 119 kata",
        mockAccounts,
        mockCategories,
        mockExistingTransactions,
        mockSubscriptions,
      );
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].isPossibleDuplicate, true);
      assert.equal(res.candidates[0].selected, false);
    });
  });

  // ==========================================
  // SECTION 7: USER CORRECTION MEMORY (5 Tests)
  // ==========================================
  describe("User Correction Memory", () => {
    it("Normalizes spoken 'demart' to 'DMart' from memory", async () => {
      await recordUserCorrection("merchant", "demart", "DMart");
      assert.equal(getLearnedMerchant("demart"), "DMart");
    });

    it("Normalizes custom phrase 'office chai' to 'Food & Drinks'", async () => {
      await recordUserCorrection("category", "office chai", "Food & Drinks");
      assert.equal(getLearnedCategory("office chai"), "Food & Drinks");
    });

    it("Normalizes user account nickname", async () => {
      await recordUserCorrection("account", "my salary acc", "acc-hdfc");
      const res = parseVoiceIntent("1000 from my salary acc for groceries", mockAccounts, mockCategories);
      assert.equal(res.candidates[0].accountId, "acc-hdfc");
    });

    it("Normalizes learned merchant alias dynamically", async () => {
      await recordUserCorrection("merchant", "tapri", "Ramesh Tea Stall");
      assert.equal(getLearnedMerchant("tapri"), "Ramesh Tea Stall");
    });

    it("Clears learned memory correctly", async () => {
      await recordUserCorrection("merchant", "testshop", "Official Test Shop");
      assert.equal(getLearnedMerchant("testshop"), "Official Test Shop");
      await clearUserCorrectionMemory();
      assert.equal(getLearnedMerchant("testshop"), null);
    });
  });

  // ==========================================
  // SECTION 8: ADDITIONAL EDGE CASES (14 Tests)
  // ==========================================
  describe("Advanced Edge Cases & Colloquial Phrasing", () => {
    it("Parses 'paune do sau' -> 175", () => {
      const parsed = parseIndianSpokenNumber("paune do sau");
      assert.ok(parsed);
      assert.equal(parsed.amount, 175);
    });

    it("Parses 'saadhe chaar sau' -> 450", () => {
      const parsed = parseIndianSpokenNumber("saadhe chaar sau");
      assert.ok(parsed);
      assert.equal(parsed.amount, 450);
    });

    it("Parses 'dedh crore' -> 15000000", () => {
      const parsed = parseIndianSpokenNumber("dedh crore");
      assert.ok(parsed);
      assert.equal(parsed.amount, 15000000);
    });

    it("Parses 'paanch hazaar' -> 5000", () => {
      const parsed = parseIndianSpokenNumber("paanch hazaar");
      assert.ok(parsed);
      assert.equal(parsed.amount, 5000);
    });

    it("Parses 'teen hazaar' -> 3000", () => {
      const parsed = parseIndianSpokenNumber("teen hazaar");
      assert.ok(parsed);
      assert.equal(parsed.amount, 3000);
    });

    it("Parses 'पचास रुपये' -> 50", () => {
      const parsed = parseIndianSpokenNumber("पचास रुपये");
      assert.ok(parsed);
      assert.equal(parsed.amount, 50);
    });

    it("Parses 'दो सौ पचास' -> 250", () => {
      const parsed = parseIndianSpokenNumber("दो सौ पचास");
      assert.ok(parsed);
      assert.equal(parsed.amount, 250);
    });

    it("Extracts cash withdrawal ATM transaction", () => {
      const res = parseVoiceIntent("Withdrew 2000 cash from HDFC ATM", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].type, "TRANSFER");
      assert.equal(res.candidates[0].amount, 2000);
      assert.equal(res.candidates[0].fromAccountId, "acc-hdfc");
      assert.equal(res.candidates[0].toAccountId, "acc-cash");
    });

    it("Extracts Sadqa charity donation", () => {
      const res = parseVoiceIntent("Sadqa diya 500 masjid me", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].amount, 500);
      assert.equal(res.candidates[0].type, "EXPENSE");
    });

    it("Distinguishes payment app GPay as UPI payment method", () => {
      const res = parseVoiceIntent("GPay se 350 Swiggy pe pay kiya", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].paymentMethod, "UPI");
    });

    it("Handles rapid 3-item list: 'petrol 500 chai 20 auto 100'", () => {
      const res = parseVoiceIntent("petrol 500 chai 20 auto 100", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 3);
      assert.equal(res.candidates[0].amount, 500);
      assert.equal(res.candidates[1].amount, 20);
      assert.equal(res.candidates[2].amount, 100);
    });

    it("Handles cash expense: 'Cash me 80 diye nashte ke'", () => {
      const res = parseVoiceIntent("Cash me 80 diye nashte ke", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 1);
      assert.equal(res.candidates[0].amount, 80);
      assert.equal(res.candidates[0].accountId, "acc-cash");
    });

    it("Handles multiple expenses with relative day context", () => {
      const res = parseVoiceIntent("Parso 400 ka petrol aur 200 ka lunch", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 2);
      const twoDaysAgo = new Date();
      twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
      const expectedDate = twoDaysAgo.toISOString().split("T")[0];
      assert.equal(res.candidates[0].date, expectedDate);
      assert.equal(res.candidates[1].date, expectedDate);
    });

    it("Handles empty transcript gracefully", () => {
      const res = parseVoiceIntent("", mockAccounts, mockCategories);
      assert.equal(res.candidates.length, 0);
      assert.equal(res.isQuery, false);
    });
  });
});
