/**
 * Zeno Smart Renewals — Multi-Factor Payment Matching Engine
 *
 * Implements deterministic, multi-factor scoring for subscription transaction matching.
 * Combines merchant normalization, amount tolerance, account verification, and recurrence
 * date windows with strict hard-safety guardrails.
 */

import { parseDateString, type RecurrenceFrequency } from "../recurringPayments";
import { matchMerchantAlias, isGenericPaymentGateway } from "./merchantAliases";

export interface CandidateTransaction {
  id: string;
  type: string; // "EXPENSE" | "INCOME" | "TRANSFER"
  amount: number;
  description: string;
  date: string; // YYYY-MM-DD
  currency?: string;
  accountId?: string;
  cardLast4?: string;
  accountNumberLast4?: string;
  bankName?: string;
  subscriptionId?: string;
  occurrenceKey?: string;
  isFailed?: boolean;
  isPreDebitNotice?: boolean;
  isRefund?: boolean;
}

export interface TargetSubscriptionOccurrence {
  subscriptionId: string;
  subscriptionName: string;
  expectedAmount: number;
  expectedCurrency: string;
  scheduledDate: string; // YYYY-MM-DD
  frequency: RecurrenceFrequency;
  accountId?: string;
  accountLast4?: string;
}

export interface MatchEvaluationResult {
  score: number; // 0 to 100
  confidence: "EXACT" | "HIGH" | "POSSIBLE" | "NONE";
  reasons: string[];
  discrepancies: {
    isAmountDifferent: boolean;
    amountDelta: number;
    isAccountDifferent: boolean;
    detectedAccount?: string;
    expectedAccount?: string;
    dateOffsetDays: number;
  };
  hardBlocked: boolean;
  blockReason?: string;
}

/**
 * Returns allowed calendar date tolerance based on recurrence frequency.
 */
export function getBillingDateToleranceDays(frequency: RecurrenceFrequency): number {
  switch (frequency) {
    case "DAILY":
      return 0;
    case "WEEKLY":
      return 1;
    case "MONTHLY":
      return 3;
    case "YEARLY":
      return 5;
    default:
      return 3;
  }
}

/**
 * Evaluates whether an incoming or existing transaction matches a subscription billing occurrence.
 */
export function evaluatePaymentMatch(
  candidate: CandidateTransaction,
  target: TargetSubscriptionOccurrence,
  learnedMerchantMappings?: Record<string, string>
): MatchEvaluationResult {
  const discrepancies = {
    isAmountDifferent: false,
    amountDelta: 0,
    isAccountDifferent: false,
    detectedAccount: candidate.accountId,
    expectedAccount: target.accountId,
    dateOffsetDays: 0,
  };

  const reasons: string[] = [];

  // ── Hard Safety Conditions ──────────────────────────────────────────────
  // 1. Transaction direction must be EXPENSE (unless explicitly evaluated as a refund)
  if (candidate.type !== "EXPENSE" && !candidate.isRefund) {
    return {
      score: 0,
      confidence: "NONE",
      reasons: ["Incompatible transaction type (not an expense)"],
      discrepancies,
      hardBlocked: true,
      blockReason: "Candidate transaction is not an expense.",
    };
  }

  // 2. Failed payments cannot be matched as completed expenses
  if (candidate.isFailed) {
    return {
      score: 0,
      confidence: "NONE",
      reasons: ["Payment is marked as failed or declined"],
      discrepancies,
      hardBlocked: true,
      blockReason: "Payment failed or declined.",
    };
  }

  // 3. Pre-debit and mandate reminders are not financial payments
  if (candidate.isPreDebitNotice) {
    return {
      score: 0,
      confidence: "NONE",
      reasons: ["Pre-debit or mandate reminder notification"],
      discrepancies,
      hardBlocked: true,
      blockReason: "Pre-debit or mandate reminder notification.",
    };
  }

  // 4. Currency must match (if specified on both)
  if (
    candidate.currency &&
    target.expectedCurrency &&
    candidate.currency.toUpperCase() !== target.expectedCurrency.toUpperCase()
  ) {
    return {
      score: 0,
      confidence: "NONE",
      reasons: ["Currency mismatch"],
      discrepancies,
      hardBlocked: true,
      blockReason: `Currency mismatch (${candidate.currency} vs ${target.expectedCurrency}).`,
    };
  }

  // 5. Must not already be linked to an unrelated subscription
  if (candidate.subscriptionId && candidate.subscriptionId !== target.subscriptionId) {
    return {
      score: 0,
      confidence: "NONE",
      reasons: ["Transaction is already linked to another subscription"],
      discrepancies,
      hardBlocked: true,
      blockReason: "Transaction already linked to another subscription.",
    };
  }

  // 6. Generic payment gateway guard (e.g. pure "RAZORPAY" with no merchant name)
  if (isGenericPaymentGateway(candidate.description)) {
    return {
      score: 0,
      confidence: "NONE",
      reasons: ["Description is a generic payment gateway without merchant identity"],
      discrepancies,
      hardBlocked: true,
      blockReason: "Generic payment gateway without merchant identity.",
    };
  }

  // ── Multi-Factor Scoring ────────────────────────────────────────────────
  let score = 0;

  // 1. Merchant Matching (Weight: 35)
  const isMerchantMatch = matchMerchantAlias(
    candidate.description,
    target.subscriptionName,
    learnedMerchantMappings
  );

  if (isMerchantMatch) {
    score += 35;
    reasons.push("Merchant identity matched");
  } else {
    // If merchant does not match at all, this is not the subscription
    return {
      score: 0,
      confidence: "NONE",
      reasons: ["Merchant identity does not match"],
      discrepancies,
      hardBlocked: false,
    };
  }

  // 2. Amount Matching (Weight: 30)
  const candidateAmt = Math.abs(Number(candidate.amount)) || 0;
  const targetAmt = Math.abs(Number(target.expectedAmount)) || 0;
  const diffAmt = Math.abs(candidateAmt - targetAmt);
  discrepancies.amountDelta = candidateAmt - targetAmt;

  if (diffAmt < 0.01) {
    score += 30;
    reasons.push("Exact amount match");
  } else {
    discrepancies.isAmountDifferent = true;
    reasons.push(`Amount does not match: detected ₹${candidateAmt} vs expected ₹${targetAmt}`);
  }

  // 3. Account Matching (Weight: 20)
  let accountMatched = false;
  if (target.accountId && candidate.accountId) {
    if (target.accountId === candidate.accountId) {
      accountMatched = true;
    }
  } else if (target.accountLast4 && (candidate.cardLast4 || candidate.accountNumberLast4)) {
    const candidateLast4 = candidate.cardLast4 || candidate.accountNumberLast4;
    if (candidateLast4 && target.accountLast4.includes(candidateLast4)) {
      accountMatched = true;
    }
  }

  if (accountMatched) {
    score += 20;
    reasons.push("Payment account matched");
  } else if (target.accountId && candidate.accountId && target.accountId !== candidate.accountId) {
    discrepancies.isAccountDifferent = true;
    reasons.push("Different payment account detected");
  } else {
    // Unspecified account on either side gives neutral partial credit
    score += 10;
  }

  // 4. Billing Date Window Proximity (Weight: 15)
  const candDate = parseDateString(candidate.date);
  const schedDate = parseDateString(target.scheduledDate);
  const diffDays = Math.round(
    Math.abs(candDate.getTime() - schedDate.getTime()) / (1000 * 60 * 60 * 24)
  );
  discrepancies.dateOffsetDays = diffDays;

  const allowedTolerance = getBillingDateToleranceDays(target.frequency);

  if (diffDays === 0) {
    score += 15;
    reasons.push("Exact billing date match");
  } else if (diffDays <= allowedTolerance) {
    // Proportional credit within tolerance
    const dateScore = Math.max(8, 15 - diffDays * 2);
    score += dateScore;
    reasons.push(`Within ${allowedTolerance}-day billing window (${diffDays} days offset)`);
  } else if (diffDays <= allowedTolerance + 3) {
    score += 4;
    reasons.push(`Slightly outside billing window (${diffDays} days offset)`);
  } else {
    reasons.push(`Outside billing window (${diffDays} days offset)`);
  }

  // ── Confidence Classification ───────────────────────────────────────────
  let confidence: "EXACT" | "HIGH" | "POSSIBLE" | "NONE" = "NONE";

  if (score >= 95 && !discrepancies.isAmountDifferent && !discrepancies.isAccountDifferent) {
    confidence = "EXACT";
  } else if (score >= 80) {
    confidence = "HIGH";
  } else if (score >= 50) {
    confidence = "POSSIBLE";
  } else {
    confidence = "NONE";
  }

  return {
    score,
    confidence,
    reasons,
    discrepancies,
    hardBlocked: false,
  };
}
