import { type Account, type Category, type Transaction } from "@/context/FinanceContext";
import { type RecurringPayment } from "@/utils/recurringPayments";
import { parseIndianSpokenNumber, normalizeTokenBoundaries } from "./indianNumberParser";
import {
  getLearnedMerchant,
  getLearnedCategory,
  getLearnedAccountId,
} from "./userCorrectionMemory";

export type VoiceIntentCandidate = {
  id: string;
  selected: boolean;
  type: "EXPENSE" | "INCOME" | "TRANSFER";
  amount: number;
  merchant: string;
  category: string;
  description: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  paymentMethod?: string;
  accountId?: string;
  fromAccountId?: string;
  toAccountId?: string;
  confidence: number;
  requiresReview: boolean;
  reviewReason?: string;
  rawPhrase: string;
  isPossibleDuplicate?: boolean;
  duplicateReason?: string;
  isCreditCardRepayment?: boolean;
  isRefund?: boolean;
  subscriptionId?: string;
};

export type VoiceParseResult = {
  candidates: VoiceIntentCandidate[];
  isQuery: boolean;
  isNegated: boolean;
  isFutureScheduled: boolean;
  isFailedPayment: boolean;
  statusMessage?: string;
};

// Known high-precision merchants dictionary
export const KNOWN_MERCHANT_MAP: Record<string, { name: string; category: string }> = {
  swiggy: { name: "Swiggy", category: "Food & Drinks" },
  zomato: { name: "Zomato", category: "Food & Drinks" },
  mcdonalds: { name: "McDonald's", category: "Food & Drinks" },
  "mcdonald's": { name: "McDonald's", category: "Food & Drinks" },
  starbucks: { name: "Starbucks", category: "Food & Drinks" },
  dominos: { name: "Domino's", category: "Food & Drinks" },
  "domino's": { name: "Domino's", category: "Food & Drinks" },
  subway: { name: "Subway", category: "Food & Drinks" },
  kfc: { name: "KFC", category: "Food & Drinks" },
  burgerking: { name: "Burger King", category: "Food & Drinks" },
  "burger king": { name: "Burger King", category: "Food & Drinks" },
  uber: { name: "Uber", category: "Transport" },
  ola: { name: "Ola", category: "Transport" },
  rapido: { name: "Rapido", category: "Transport" },
  amazon: { name: "Amazon", category: "Shopping" },
  flipkart: { name: "Flipkart", category: "Shopping" },
  myntra: { name: "Myntra", category: "Shopping" },
  ajio: { name: "Ajio", category: "Shopping" },
  nykaa: { name: "Nykaa", category: "Shopping" },
  meesho: { name: "Meesho", category: "Shopping" },
  zara: { name: "Zara", category: "Shopping" },
  "h&m": { name: "H&M", category: "Shopping" },
  hm: { name: "H&M", category: "Shopping" },
  blinkit: { name: "Blinkit", category: "Groceries" },
  zepto: { name: "Zepto", category: "Groceries" },
  instamart: { name: "Instamart", category: "Groceries" },
  bigbasket: { name: "BigBasket", category: "Groceries" },
  dmart: { name: "DMart", category: "Groceries" },
  netflix: { name: "Netflix", category: "Entertainment" },
  spotify: { name: "Spotify", category: "Entertainment" },
  hotstar: { name: "Hotstar", category: "Entertainment" },
  "prime video": { name: "Prime Video", category: "Entertainment" },
  primevideo: { name: "Prime Video", category: "Entertainment" },
  youtube: { name: "YouTube Premium", category: "Entertainment" },
  "youtube premium": { name: "YouTube Premium", category: "Entertainment" },
  jio: { name: "Jio", category: "Bills & Utilities" },
  airtel: { name: "Airtel", category: "Bills & Utilities" },
  vi: { name: "Vi", category: "Bills & Utilities" },
  apple: { name: "Apple", category: "Shopping" },
  google: { name: "Google", category: "Bills & Utilities" },
};

/**
 * Detects informational questions like "How much did I spend this week?"
 */
export function isVoiceQuery(text: string): boolean {
  const clean = text.toLowerCase().trim();
  const queryPatterns = [
    /^(?:what|how much|when|where|who|why|can you tell me|show me)\b/i,
    /\b(?:what did i spend|my total spend|how much did i spend|balance|how much money|kitna kharch hua|balance kitna hai)\b/i,
    /\?$/,
  ];
  return queryPatterns.some((pattern) => pattern.test(clean));
}

/**
 * Detects negated sentences where an expense was planned/intended but NOT actually spent.
 * e.g. "I was going to spend 500 but didn't", "Plan cancel ho gaya nahi kharida"
 */
export function isNegatedExpense(text: string): boolean {
  const lower = text.toLowerCase().trim();
  const negationPatterns = [
    /\b(?:was going to|thought of|planned to|soch raha tha|plan tha)\b.*?\b(?:but didn't|but did not|nahi liya|nahi kharida|drop kar diya|cancel ho gaya|cancelled)\b/i,
    /\b(?:didn't spend|did not spend|nahi kharch kiya|nahi diye|nahi pay kiya|didn't buy|did not buy)\b/i,
  ];
  return negationPatterns.some((pattern) => pattern.test(lower));
}

/**
 * Detects future scheduled / upcoming payments
 * e.g. "Netflix will renew tomorrow for 299", "Kal Netflix ka 299 katega", "Next week bill aayega"
 */
export function isFuturePayment(text: string): boolean {
  const lower = text.toLowerCase().trim();
  const futurePatterns = [
    /\b(?:will renew|will pay|will be charged|will deduct)\b/i,
    /\b(?:kal katega|kal deduct hoga|kal dena hai|kal pay karna hai|next week|next month)\b/i,
    /\b(?:katega|kategi|katenge|dena hai|pay karna hai)\b/i,
    /\b(?:reminder set karo|remind me to pay)\b/i,
  ];
  return futurePatterns.some((p) => p.test(lower));
}

/**
 * Detects failed payments
 * e.g. "Payment of 500 failed", "Transaction fail ho gaya"
 */
export function isFailedPaymentUtterance(text: string): boolean {
  const lower = text.toLowerCase().trim();
  return /\b(?:payment failed|transaction failed|fail ho gaya|failed|declined)\b/i.test(lower);
}

/**
 * Handles self-corrections inside an utterance.
 * e.g. "Spent 500, actually make that 350 on shopping" -> resolves to 350
 * e.g. "Chai ke 50 nahi, 30 rupaye diye" -> resolves to 30
 * e.g. "Add 200 for lunch, sorry, it was 250" -> resolves to 250
 */
export function resolveSelfCorrections(phrase: string): string {
  let cleaned = phrase.trim();

  const correctionRegex =
    /\b(?:actually(?:\s+(?:make\s+that|make\s+it|it\s+was))?|sorry(?:\s*,?\s*it\s+was)?|make\s+it|instead\s+of\s+that|galti\s+se(?:\s+bol\s+diya)?|nahi|naahi|rather)\s*,?\s*([a-z0-9\u0900-\u097F\s.]+)/i;

  const match = correctionRegex.exec(cleaned);
  if (match) {
    const correctionClause = match[1].trim();
    const parsedNum = parseIndianSpokenNumber(correctionClause);
    if (parsedNum && parsedNum.amount > 0) {
      // Found valid corrected amount
      const beforeCorrection = cleaned.substring(0, match.index).trim();
      const oldNum = parseIndianSpokenNumber(beforeCorrection);
      let baseContext = beforeCorrection;
      if (oldNum) {
        baseContext = (
          beforeCorrection.substring(0, oldNum.startIndex) +
          " " +
          beforeCorrection.substring(oldNum.endIndex)
        ).replace(/[,\s]+/g, " ").trim();
      }
      return `${baseContext} ${correctionClause}`.trim();
    }
  }

  return cleaned;
}

/**
 * Splits complex multi-clause sentences into individual transaction phrases.
 * Conjunctions: "aur", "and", "then", "also", "plus", "phir", "fir", "uske baad", ",", ";"
 */
export function splitMultiExpensePhrases(transcript: string): string[] {
  // Pre-resolve self-corrections before boundary splitting so single corrected items aren't severed
  const resolved = resolveSelfCorrections(transcript.trim());
  const normalized = normalizeTokenBoundaries(resolved);
  if (!normalized) return [];

  // Split on strong conjunctions and punctuation
  const boundaryRegex =
    /(?:\s+(?:and\s+also|and\s+then|and\s+another|as\s+well\s+as|and|aur|then|also|plus|phir|fir|uske\s+baad|sath\s+hi|saath\s+hi)\s+|[;,\n]+|\.(?!\d))/gi;

  const rawSegments = normalized
    .split(boundaryRegex)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);

  const initialSegments = rawSegments.length > 0 ? rawSegments : [normalized];

  // Ensure split segments actually contain a monetary number
  // If a segment has no amount (e.g. "tea and snacks", "chai aur sutta"), keep together as single transaction item
  const coalescedSegments: string[] = [];
  for (let i = 0; i < initialSegments.length; i++) {
    const seg = initialSegments[i];
    const hasNum = parseIndianSpokenNumber(seg) !== null;
    if (i === 0) {
      coalescedSegments.push(seg);
    } else {
      if (hasNum) {
        coalescedSegments.push(seg);
      } else {
        const prevIdx = coalescedSegments.length - 1;
        coalescedSegments[prevIdx] = `${coalescedSegments[prevIdx]} and ${seg}`;
      }
    }
  }

  // Further sub-split any segment containing rapid multiple item-number pairs without conjunctions
  // e.g. "petrol 500 chai 20 auto 100"
  const finalSegments: string[] = [];
  for (const seg of coalescedSegments) {
    const numberMatches: Array<{ amount: number; startIndex: number; endIndex: number }> = [];
    let testStr = seg;
    let offset = 0;
    while (true) {
      const parsed = parseIndianSpokenNumber(testStr);
      if (!parsed) break;
      numberMatches.push({
        amount: parsed.amount,
        startIndex: offset + parsed.startIndex,
        endIndex: offset + parsed.endIndex,
      });
      const nextStart = parsed.endIndex;
      if (nextStart >= testStr.length) break;
      testStr = testStr.substring(nextStart);
      offset += nextStart;
    }

    if (numberMatches.length > 1) {
      let lastCut = 0;
      for (let i = 1; i < numberMatches.length; i++) {
        const prevEnd = numberMatches[i - 1].endIndex;
        const nextStart = numberMatches[i].startIndex;
        const textBetween = seg.substring(prevEnd, nextStart).trim();
        if (textBetween.length >= 2) {
          const wordStart = seg.indexOf(textBetween, prevEnd);
          finalSegments.push(seg.substring(lastCut, wordStart).trim());
          lastCut = wordStart;
        }
      }
      finalSegments.push(seg.substring(lastCut).trim());
    } else {
      finalSegments.push(seg);
    }
  }

  return finalSegments.filter((s) => s.trim().length > 2);
}

/**
 * Parses date & time from phrase
 */
function parseDateTimeFromPhrase(phrase: string, sharedDate?: string): { date: string; time: string } {
  const lower = phrase.toLowerCase();
  const now = new Date();
  let dateObj = new Date();
  let timeStr = now.toTimeString().substring(0, 5); // "HH:mm"

  if (/\b(?:yesterday|kal(?:\s+raat)?)\b/i.test(lower)) {
    dateObj.setDate(dateObj.getDate() - 1);
  } else if (/\b(?:two\s+days\s+ago|2\s+days\s+ago|parso)\b/i.test(lower)) {
    dateObj.setDate(dateObj.getDate() - 2);
  } else if (/\blast\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(lower)) {
    const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    const match = lower.match(/\blast\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i);
    if (match) {
      const targetDay = days.indexOf(match[1].toLowerCase());
      const currentDay = dateObj.getDay();
      let diff = (currentDay - targetDay + 7) % 7;
      if (diff === 0) diff = 7;
      dateObj.setDate(dateObj.getDate() - diff);
    }
  } else if (sharedDate) {
    return { date: sharedDate, time: timeStr };
  }

  if (/\b(?:last\s+night|tonight|evening|raat)\b/i.test(lower)) {
    timeStr = "20:00";
  } else if (/\b(?:this\s+morning|morning|subah)\b/i.test(lower)) {
    timeStr = "09:30";
  } else if (/\b(?:afternoon|lunch\s+time|dopahar)\b/i.test(lower)) {
    timeStr = "13:30";
  }

  const dateStr = dateObj.toISOString().split("T")[0];
  return { date: dateStr, time: timeStr };
}

/**
 * Matches spoken account against user accounts
 */
function matchAccount(
  phrase: string,
  userAccounts: Account[],
): { accountId?: string; fromAccountId?: string; toAccountId?: string; paymentMethod?: string } {
  const lower = phrase.toLowerCase();
  let paymentMethod: string | undefined = undefined;

  if (/\b(?:upi|gpay|google\s+pay|phonepe|paytm)\b/i.test(lower)) {
    paymentMethod = "UPI";
  } else if (/\b(?:cash|nakad)\b/i.test(lower)) {
    paymentMethod = "Cash";
  } else if (/\b(?:credit\s+card|card)\b/i.test(lower)) {
    paymentMethod = "Card";
  }

  // Check learned account nicknames first
  const learnedAcc = getLearnedAccountId(phrase);
  if (learnedAcc) {
    return { accountId: learnedAcc, paymentMethod };
  }

  // Check internal transfer pattern: e.g. "500 HDFC se SBI mein transfer kiya"
  if (/\btransfer\b/i.test(lower) && userAccounts.length >= 2) {
    let fromAcc: Account | undefined;
    let toAcc: Account | undefined;

    const bankWords = ["hdfc", "sbi", "icici", "axis", "kotak", "pnb", "bob", "canara", "cash"];
    for (const acc of userAccounts) {
      const accLow = acc.name.toLowerCase();
      const matchedWord = bankWords.find((b) => accLow.includes(b));
      if (matchedWord) {
        if (lower.includes(`${matchedWord} se`) || lower.includes(`from ${matchedWord}`)) {
          fromAcc = acc;
        } else if (
          lower.includes(`${matchedWord} mein`) ||
          lower.includes(`${matchedWord} me`) ||
          lower.includes(`to ${matchedWord}`)
        ) {
          toAcc = acc;
        }
      }
    }

    if (fromAcc && toAcc) {
      return { fromAccountId: fromAcc.id, toAccountId: toAcc.id, paymentMethod: "Transfer" };
    }
  }

  // Check ATM Cash withdrawal
  if (/\b(?:atm|cash\s+withdrawal|withdrew|withdraw)\b/i.test(lower)) {
    const cashAcc = userAccounts.find((a) => a.type === "CASH" || a.name.toLowerCase().includes("cash"));
    const bankAcc = userAccounts.find((a) => {
      const aLow = a.name.toLowerCase();
      return ["hdfc", "sbi", "icici", "axis", "kotak", "bank"].some((b) => aLow.includes(b) && lower.includes(b));
    });
    if (cashAcc && bankAcc) {
      return { fromAccountId: bankAcc.id, toAccountId: cashAcc.id, paymentMethod: "ATM Cash" };
    }
  }

  // Normal single account match
  for (const acc of userAccounts) {
    const accLow = acc.name.toLowerCase();
    const bankWords = ["hdfc", "icici", "sbi", "axis", "kotak", "pnb", "bob", "canara"];
    const bankHit = bankWords.some((b) => accLow.includes(b) && lower.includes(b));
    if (lower.includes(accLow) || bankHit) {
      return { accountId: acc.id, paymentMethod: (acc.type === "CARD" || acc.type === "CREDIT") ? "Card" : paymentMethod };
    }
  }

  // If cash mentioned
  if (/\b(?:cash|nakad)\b/i.test(lower)) {
    const cashAcc = userAccounts.find((a) => a.type === "CASH" || a.name.toLowerCase().includes("cash"));
    if (cashAcc) {
      return { accountId: cashAcc.id, paymentMethod: "Cash" };
    }
  }

  return { paymentMethod };
}

/**
 * Extracts a single transaction candidate from a phrase clause
 */
export function extractCandidateFromPhrase(
  phrase: string,
  userAccounts: Account[] = [],
  userCategories: Category[] = [],
  existingTransactions: Transaction[] = [],
  subscriptions: RecurringPayment[] = [],
  sharedContext?: { date?: string; accountId?: string },
): VoiceIntentCandidate | null {
  const correctedPhrase = resolveSelfCorrections(phrase);
  const lower = correctedPhrase.toLowerCase();

  // 1. Transaction Type Detection
  let type: "EXPENSE" | "INCOME" | "TRANSFER" = "EXPENSE";
  let isCreditCardRepayment = false;
  let isRefund = false;

  if (/\b(?:credit\s*card\s+bill|credit\s*card\s+payment|card\s+bill)\b/i.test(lower)) {
    type = "TRANSFER";
    isCreditCardRepayment = true;
  } else if (/\b(?:refund|refunded|refund\s+aaya)\b/i.test(lower)) {
    type = "INCOME";
    isRefund = true;
  } else if (/\b(?:salary|credited|received|mila|aayi|cashback|dividend|client\s+payment)\b/i.test(lower)) {
    type = "INCOME";
  } else if (/\b(?:transfer|transferred|atm|cash\s+withdrawal|withdrew)\b/i.test(lower)) {
    type = "TRANSFER";
  }

  // 2. Amount Extraction using Indian Spoken Number Intelligence
  const parsedNum = parseIndianSpokenNumber(correctedPhrase);
  let amount = parsedNum ? parsedNum.amount : 0;

  // 3. Date & Time
  const { date: txDate, time: txTime } = parseDateTimeFromPhrase(correctedPhrase, sharedContext?.date);

  // 4. Account Identification
  const { accountId, fromAccountId, toAccountId, paymentMethod } = matchAccount(correctedPhrase, userAccounts);
  const finalAccountId = accountId || (!fromAccountId ? sharedContext?.accountId : undefined);

  // 5. Merchant & Item Extraction
  let merchant = "";
  let item = "";

  // Check learned memory first
  const learnedMerchant = getLearnedMerchant(correctedPhrase);
  if (learnedMerchant) {
    merchant = learnedMerchant;
  }

  // Check known merchants
  if (!merchant) {
    for (const [key, info] of Object.entries(KNOWN_MERCHANT_MAP)) {
      const reg = new RegExp(`\\b${key}\\b`, "i");
      if (reg.test(lower)) {
        merchant = info.name;
        break;
      }
    }
  }

  // Check common nouns / categories
  if (!merchant) {
    if (/\b(?:petrol|diesel|fuel|cng)\b/i.test(lower)) {
      merchant = "Petrol Pump";
      item = "Petrol / Fuel";
    } else if (/\b(?:chai|tea|coffee|snacks)\b/i.test(lower)) {
      merchant = "Chai & Snacks";
      item = "Tea & Snacks";
    } else if (/\b(?:auto|rickshaw)\b/i.test(lower)) {
      merchant = "Auto Rickshaw";
      item = "Auto Ride";
    } else if (/\b(?:recharge|mobile\s+bill)\b/i.test(lower)) {
      merchant = "Mobile Recharge";
      item = "Recharge";
    } else if (/\b(?:groceries|grocery|sabzi|ration)\b/i.test(lower)) {
      merchant = "Groceries";
      item = "Groceries";
    } else if (/\b(?:breakfast|nashta)\b/i.test(lower)) {
      merchant = "Breakfast";
      item = "Breakfast";
    } else if (/\b(?:lunch|dopahar\s+ka\s+khana)\b/i.test(lower)) {
      merchant = "Lunch";
      item = "Lunch";
    } else if (/\b(?:dinner|raat\s+ka\s+khana)\b/i.test(lower)) {
      merchant = "Dinner";
      item = "Dinner";
    } else if (/\b(?:shopping|clothes|jeans|shoes)\b/i.test(lower)) {
      merchant = "Shopping";
      item = "Shopping";
    }
  }

  // Check pattern: "[merchant] [amount]" or "[amount] on [merchant]"
  if (!merchant) {
    const onMatch = lower.match(/(?:spent|paid|for|\d+)\s+(?:on|for|at)\s+([a-z0-9\s'\-]+?)(?:\s+using|\s+and|\s+yesterday|\s*$)/i);
    if (onMatch) {
      merchant = capitalizeFirstWords(onMatch[1].trim());
    } else {
      const peMatch = lower.match(/([a-z0-9\s'\-]+?)\s+(?:pe|ko|ka|ki)\s+/i);
      if (peMatch && !["maine", "kal", "aaj", "hdfc", "sbi", "icici"].includes(peMatch[1].trim())) {
        merchant = capitalizeFirstWords(peMatch[1].trim());
      }
    }
  }

  if (!merchant) {
    if (type === "INCOME") {
      merchant = lower.includes("salary") ? "Salary" : isRefund ? "Merchant Refund" : "Income Credit";
    } else if (type === "TRANSFER") {
      merchant = isCreditCardRepayment ? "Credit Card Repayment" : "Internal Transfer";
    } else {
      merchant = "General Expense";
    }
  }

  // 6. Category Selection
  let category = "Other";

  // Check user correction memory
  const learnedCat = getLearnedCategory(correctedPhrase);
  if (learnedCat) {
    category = learnedCat;
  } else if (isCreditCardRepayment || type === "TRANSFER") {
    category = "Transfer";
  } else if (type === "INCOME") {
    category = "Income";
  } else {
    // Check known merchant category
    const known = Object.entries(KNOWN_MERCHANT_MAP).find(([k]) =>
      merchant.toLowerCase().includes(k) || k.includes(merchant.toLowerCase()),
    );
    if (known) {
      category = known[1].category;
    } else if (/\b(?:petrol|diesel|fuel|auto|cab|uber|ola|rapido|metro)\b/i.test(lower)) {
      category = "Transport";
    } else if (/\b(?:chai|tea|coffee|food|lunch|dinner|breakfast|swiggy|zomato|snacks)\b/i.test(lower)) {
      category = "Food & Drinks";
    } else if (/\b(?:recharge|electricity|water|wifi|broadband|bill)\b/i.test(lower)) {
      category = "Bills & Utilities";
    } else if (/\b(?:grocery|groceries|sabzi|blinkit|zepto|instamart|dmart)\b/i.test(lower)) {
      category = "Groceries";
    } else if (/\b(?:shopping|amazon|flipkart|myntra|clothes|shoes)\b/i.test(lower)) {
      category = "Shopping";
    } else if (/\b(?:netflix|spotify|hotstar|movie|cinema)\b/i.test(lower)) {
      category = "Entertainment";
    } else {
      // Match against userCategories
      const matchCat = userCategories.find((c) => lower.includes(c.name.toLowerCase()));
      if (matchCat) {
        category = matchCat.name;
      }
    }
  }

  // 7. Concise Description
  let description = `${merchant}`;
  if (item && item.toLowerCase() !== merchant.toLowerCase()) {
    description = `${merchant} (${item})`;
  } else if (isCreditCardRepayment) {
    description = "Credit card bill payment";
  } else if (isRefund) {
    description = `${merchant} refund`;
  }

  // 8. Confidence Calculation & Review Flagging
  let confidence = 0.55;
  const reasons: string[] = [];

  if (amount > 0) {
    confidence += 0.3;
  } else {
    reasons.push("Amount not detected");
  }

  if (merchant && merchant !== "General Expense") {
    confidence += 0.1;
  } else {
    reasons.push("Generic payee");
  }

  if (category && category !== "Other") {
    confidence += 0.05;
  }

  confidence = Math.min(Math.max(confidence, 0.1), 0.98);
  const requiresReview = confidence < 0.85 || amount <= 0;

  // 9. Deduplication against Smart Auto-Track and Smart Renewals
  let isPossibleDuplicate = false;
  let duplicateReason: string | undefined = undefined;
  let subscriptionId: string | undefined = undefined;

  // Check matching subscriptions
  const matchedSub = subscriptions.find(
    (s) =>
      s.name.toLowerCase().includes(merchant.toLowerCase()) ||
      merchant.toLowerCase().includes(s.name.toLowerCase()),
  );

  if (matchedSub) {
    subscriptionId = matchedSub.id;
    // Check if subscription has already been recorded in the current billing cycle
    const alreadyBilledInRecords = (matchedSub.billingHistory || []).some(
      (b: any) => b.status === "PAID" && b.date.substring(0, 7) === txDate.substring(0, 7),
    );
    const alreadyBilledInTx = existingTransactions.some(
      (tx) =>
        (tx.subscriptionId === matchedSub.id || (tx.description || "").toLowerCase().includes(matchedSub.name.toLowerCase())) &&
        Math.abs(tx.amount - amount) < 0.01 &&
        tx.date.substring(0, 7) === txDate.substring(0, 7), // same month
    );
    if (alreadyBilledInRecords || alreadyBilledInTx) {
      isPossibleDuplicate = true;
      duplicateReason = `Subscription for ${matchedSub.name} (₹${amount}) already recorded for this billing cycle`;
    }
  }

  // Check existing transactions for duplicate
  if (!isPossibleDuplicate && amount > 0) {
    const dup = existingTransactions.find((tx) => {
      const sameAmount = Math.abs(tx.amount - amount) < 0.01;
      const sameDate = tx.date === txDate;
      const sameMerchant =
        (tx.description || "").toLowerCase().includes(merchant.toLowerCase()) ||
        merchant.toLowerCase().includes((tx.description || "").toLowerCase());
      return sameAmount && sameDate && (sameMerchant || tx.category === category);
    });

    if (dup) {
      isPossibleDuplicate = true;
      duplicateReason = `Similar payment of ₹${amount} on ${txDate} already exists in your ledger`;
    }
  }

  return {
    id: `vtxn-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    selected: !requiresReview && !isPossibleDuplicate, // uncheck duplicates & incomplete by default
    type,
    amount,
    merchant,
    category,
    description,
    date: txDate,
    time: txTime,
    paymentMethod,
    accountId: finalAccountId,
    fromAccountId,
    toAccountId,
    confidence: Math.round(confidence * 100) / 100,
    requiresReview: requiresReview || isPossibleDuplicate,
    reviewReason: reasons.join("; ") || undefined,
    rawPhrase: correctedPhrase,
    isPossibleDuplicate,
    duplicateReason,
    isCreditCardRepayment,
    isRefund,
    subscriptionId,
  };
}

/**
 * Top-level voice intelligence parser function
 */
export function parseVoiceIntent(
  transcript: string,
  userAccounts: Account[] = [],
  userCategories: Category[] = [],
  existingTransactions: Transaction[] = [],
  subscriptions: RecurringPayment[] = [],
): VoiceParseResult {
  if (!transcript || !transcript.trim()) {
    return {
      candidates: [],
      isQuery: false,
      isNegated: false,
      isFutureScheduled: false,
      isFailedPayment: false,
      statusMessage: "No speech text provided.",
    };
  }

  // 1. Detect Informational Questions
  if (isVoiceQuery(transcript)) {
    return {
      candidates: [],
      isQuery: true,
      isNegated: false,
      isFutureScheduled: false,
      isFailedPayment: false,
      statusMessage: "Informational spending query detected.",
    };
  }

  // 2. Detect Negated Intentions ("was going to spend 500 but didn't")
  if (isNegatedExpense(transcript)) {
    return {
      candidates: [],
      isQuery: false,
      isNegated: true,
      isFutureScheduled: false,
      isFailedPayment: false,
      statusMessage: "Negated statement: No expense completed.",
    };
  }

  // 3. Detect Future Scheduled / Upcoming Renewals ("Kal Netflix ka 299 katega")
  if (isFuturePayment(transcript)) {
    return {
      candidates: [],
      isQuery: false,
      isNegated: false,
      isFutureScheduled: true,
      isFailedPayment: false,
      statusMessage: "Future scheduled payment detected (not a completed expense).",
    };
  }

  // 4. Detect Failed Payments
  if (isFailedPaymentUtterance(transcript)) {
    return {
      candidates: [],
      isQuery: false,
      isNegated: false,
      isFutureScheduled: false,
      isFailedPayment: true,
      statusMessage: "Payment was reported as failed. No expense recorded.",
    };
  }

  // 5. Extract Shared Global Context (Top-level date or account)
  let sharedDate: string | undefined = undefined;
  let sharedAccountId: string | undefined = undefined;

  const topLevelDateTime = parseDateTimeFromPhrase(transcript);
  if (/\b(?:yesterday|kal|two\s+days\s+ago|parso)\b/i.test(transcript)) {
    sharedDate = topLevelDateTime.date;
  }

  const topLevelAccount = matchAccount(transcript, userAccounts);
  if (topLevelAccount.accountId) {
    sharedAccountId = topLevelAccount.accountId;
  }

  // 6. Split into clauses and parse candidates
  const clauses = splitMultiExpensePhrases(transcript);
  const candidates: VoiceIntentCandidate[] = [];

  for (const clause of clauses) {
    const cand = extractCandidateFromPhrase(
      clause,
      userAccounts,
      userCategories,
      existingTransactions,
      subscriptions,
      { date: sharedDate, accountId: sharedAccountId },
    );

    if (cand && (cand.amount > 0 || (cand.merchant && cand.merchant !== "General Expense"))) {
      candidates.push(cand);
    }
  }

  return {
    candidates,
    isQuery: false,
    isNegated: false,
    isFutureScheduled: false,
    isFailedPayment: false,
  };
}

function capitalizeFirstWords(str: string): string {
  if (!str) return "";
  return str
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}
