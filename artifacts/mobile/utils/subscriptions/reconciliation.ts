/**
 * Zeno Smart Renewals — Central Subscription Reconciliation Engine
 *
 * Implements the core financial guarantee:
 * "One subscription billing occurrence must create no more than one canonical expense,
 * regardless of how many mechanisms attempt to record it."
 */

import {
  createOccurrenceKey,
  formatToDateString,
  computeNextDueDate,
  type RecurringPayment,
  type SubscriptionBillingRecord,
  type RecurrenceFrequency,
} from "../recurringPayments";
import {
  evaluatePaymentMatch,
  type CandidateTransaction,
  type TargetSubscriptionOccurrence,
} from "./paymentMatching";
import { normalizeMerchantName, matchMerchantAlias } from "./merchantAliases";

export type ReconciliationTriggerSource =
  | "subscription_creation"
  | "auto_renewal"
  | "smart_auto_track"
  | "manual_entry"
  | "quick_add"
  | "mark_as_paid";

export type ReconciliationOutcomeAction =
  | "DUPLICATE_IGNORED"
  | "LINKED_EXISTING"
  | "CONFIRMED_AUTO_RECORDED"
  | "CREATED_NEW"
  | "PRICE_CHANGE_DETECTED"
  | "ACCOUNT_MISMATCH_DETECTED"
  | "FAILED_PAYMENT_PROCESSED"
  | "REFUND_PROCESSED"
  | "PRE_DEBIT_IGNORED"
  | "NO_MATCH";

export interface ReconciliationOutcome {
  action: ReconciliationOutcomeAction;
  subscriptionId?: string;
  occurrenceKey?: string;
  canonicalTransactionId?: string;
  updatedBillingHistory?: SubscriptionBillingRecord[];
  nextDueDate?: string;
  transactionToCreate?: {
    type: "EXPENSE" | "INCOME";
    amount: number;
    description: string;
    category?: string;
    categoryId?: string;
    accountId?: string;
    date: string;
    time: string;
    subscriptionId: string;
    occurrenceKey: string;
    notes?: string;
  };
  transactionToUpdate?: {
    id: string;
    subscriptionId: string;
    occurrenceKey: string;
    confirmedAt?: string;
    amount?: number;
  };
  transactionToRevert?: string;
  refundTransactionId?: string;
  priceChangeAlert?: {
    subscriptionId: string;
    subscriptionName: string;
    expectedAmount: number;
    detectedAmount: number;
    amountDelta: number;
    candidateTransactionId: string;
  };
  accountMismatchAlert?: {
    subscriptionId: string;
    subscriptionName: string;
    expectedAccountId?: string;
    detectedAccountId?: string;
    candidateTransactionId: string;
  };
  message: string;
}

export interface ReconcilePaymentParams {
  source: ReconciliationTriggerSource;
  candidateTransaction?: CandidateTransaction;
  subscription?: RecurringPayment;
  scheduledBillingDate?: string;
  targetAccountId?: string;
  allSubscriptions: RecurringPayment[];
  allTransactions: CandidateTransaction[];
  learnedMerchantMappings?: Record<string, string>;
  allowPriceChangeAutoReconcile?: boolean;
}

export class SubscriptionReconciliationEngine {
  /**
   * Reconciles an incoming or triggered payment against subscriptions and ledger transactions.
   */
  public static reconcile(params: ReconcilePaymentParams): ReconciliationOutcome {
    const {
      source,
      candidateTransaction,
      allSubscriptions,
      allTransactions,
      learnedMerchantMappings,
    } = params;

    let targetSub: RecurringPayment | undefined = params.subscription;

    // ── Pre-Debit & Mandate Notification Guard ─────────────────────────────
    if (candidateTransaction?.isPreDebitNotice) {
      return {
        action: "PRE_DEBIT_IGNORED",
        message: "Ignored pre-debit or mandate creation notice without financial deduction.",
      };
    }

    // ── Failed Payment Guard & Correction ──────────────────────────────────
    if (candidateTransaction?.isFailed) {
      // Find if this failed payment belongs to an active subscription
      const matchedSub =
        targetSub ||
        allSubscriptions.find((sub) =>
          evaluatePaymentMatch(
            { ...candidateTransaction, isFailed: false },
            {
              subscriptionId: sub.id,
              subscriptionName: sub.name,
              expectedAmount: sub.amount,
              expectedCurrency: sub.currency || "INR",
              scheduledDate: sub.nextDueDate,
              frequency: sub.frequency,
              accountId: sub.accountId,
            },
            learnedMerchantMappings
          ).score >= 50
        );

      if (matchedSub) {
        const billingDate =
          params.scheduledBillingDate ||
          candidateTransaction.date ||
          matchedSub.nextDueDate ||
          formatToDateString(new Date());
        const occurrenceKey = createOccurrenceKey(matchedSub.id, billingDate);

        // Check if an expected expense was already auto-recorded for this cycle
        const erroneousTx = allTransactions.find(
          (t) =>
            t.subscriptionId === matchedSub.id &&
            (t.occurrenceKey === occurrenceKey || t.date === billingDate) &&
            t.type === "EXPENSE"
        );

        // Update billing history record to FAILED
        const updatedHistory = (matchedSub.billingHistory || []).map((b) => {
          if (b.occurrenceKey === occurrenceKey || b.date === billingDate) {
            return {
              ...b,
              status: "FAILED" as const,
              note: "Payment failed or declined at bank",
            };
          }
          return b;
        });

        return {
          action: "FAILED_PAYMENT_PROCESSED",
          subscriptionId: matchedSub.id,
          occurrenceKey,
          transactionToRevert: erroneousTx?.id,
          updatedBillingHistory: updatedHistory,
          nextDueDate: billingDate, // Keep due date at failed date so user knows it's pending/failed
          message: erroneousTx
            ? `Payment failed for ${matchedSub.name}. Reverted previously recorded expense (₹${erroneousTx.amount}) to restore account balance.`
            : `Payment failed for ${matchedSub.name}. No expense recorded.`,
        };
      }

      return {
        action: "FAILED_PAYMENT_PROCESSED",
        message: "Payment failed or declined. No financial transaction recorded.",
      };
    }

    // ── Refund Reconciliation ───────────────────────────────────────────────
    const isRefundNotice =
      Boolean((candidateTransaction as any)?.isRefund) ||
      (candidateTransaction?.type === "INCOME" &&
        /refund|reversal|chargeback|credited back/i.test(candidateTransaction.description));

    if (isRefundNotice && candidateTransaction) {
      const matchedSub =
        targetSub ||
        allSubscriptions.find((sub) => {
          const normCandidate = normalizeMerchantName(candidateTransaction.description);
          const normSub = normalizeMerchantName(sub.name);
          const merchantMatches = matchMerchantAlias(normCandidate, normSub, learnedMerchantMappings);
          const amountMatches = Math.abs(sub.amount - candidateTransaction.amount) < 0.01;
          return merchantMatches && amountMatches;
        });

      if (matchedSub) {
        const billingDate = candidateTransaction.date || formatToDateString(new Date());
        const occurrenceKey = createOccurrenceKey(matchedSub.id, billingDate);
        const refundOccurrenceKey = `${occurrenceKey}:refund`;

        // Prevent duplicate refund adjustments
        const alreadyRefunded =
          allTransactions.some(
            (t) =>
              t.occurrenceKey === refundOccurrenceKey ||
              (t.subscriptionId === matchedSub.id &&
                t.type === "INCOME" &&
                t.date === billingDate &&
                Math.abs(t.amount - candidateTransaction.amount) < 0.01)
          ) ||
          matchedSub.billingHistory?.some(
            (b) => b.occurrenceKey === occurrenceKey && b.status === "REFUNDED"
          );

        if (alreadyRefunded) {
          return {
            action: "DUPLICATE_IGNORED",
            subscriptionId: matchedSub.id,
            occurrenceKey: refundOccurrenceKey,
            message: "Refund already processed for this occurrence.",
          };
        }

        // Update billing history record to REFUNDED (matching cycle or most recent paid cycle)
        let refundMarked = false;
        const updatedHistory = (matchedSub.billingHistory || []).map((b) => {
          if (!refundMarked && (b.occurrenceKey === occurrenceKey || b.date === billingDate || b.status === "PAID")) {
            refundMarked = true;
            return {
              ...b,
              status: "REFUNDED" as const,
              note: `Refund processed on ${billingDate}`,
            };
          }
          return b;
        });

        return {
          action: "REFUND_PROCESSED",
          subscriptionId: matchedSub.id,
          occurrenceKey: refundOccurrenceKey,
          updatedBillingHistory: updatedHistory,
          transactionToCreate: {
            type: "INCOME",
            amount: candidateTransaction.amount,
            description: `Refund: ${matchedSub.name}`,
            category: matchedSub.category,
            categoryId: matchedSub.categoryId,
            accountId: candidateTransaction.accountId || matchedSub.accountId,
            date: candidateTransaction.date,
            time: "12:00",
            subscriptionId: matchedSub.id,
            occurrenceKey: refundOccurrenceKey,
            notes: `Subscription refund for ${matchedSub.name} (${billingDate})`,
          },
          message: `Processed refund of ₹${candidateTransaction.amount} for ${matchedSub.name}. Credited to account and preserved original history.`,
        };
      }
    }

    // ── 1. Target Subscription Identification ─────────────────────────────
    if (!targetSub && candidateTransaction) {
      // Find best matching active subscription for incoming transaction
      let bestScore = 0;
      let bestSub: RecurringPayment | undefined;

      for (const sub of allSubscriptions) {
        if (sub.status === "CANCELLED") continue;

        const evalResult = evaluatePaymentMatch(
          candidateTransaction,
          {
            subscriptionId: sub.id,
            subscriptionName: sub.name,
            expectedAmount: sub.amount,
            expectedCurrency: sub.currency || "INR",
            scheduledDate: sub.nextDueDate,
            frequency: sub.frequency,
            accountId: sub.accountId,
          },
          learnedMerchantMappings
        );

        if (!evalResult.hardBlocked && evalResult.score > bestScore) {
          bestScore = evalResult.score;
          bestSub = sub;
        }
      }

      if (bestScore >= 50) {
        targetSub = bestSub;
      }
    }

    // If no candidate and no subscription target, nothing to reconcile
    if (!targetSub) {
      return {
        action: "NO_MATCH",
        message: "No matching subscription found for this transaction.",
      };
    }

    // ── 2. Determine Occurrence Identity ──────────────────────────────────
    const now = new Date();
    const billingDate =
      params.scheduledBillingDate ||
      candidateTransaction?.date ||
      targetSub.nextDueDate ||
      formatToDateString(now);

    const occurrenceKey = createOccurrenceKey(targetSub.id, billingDate);
    const targetAccountId =
      params.targetAccountId ||
      targetSub.accountId;

    // ── 3. Check Existing Recorded Transactions for this Occurrence ───────
    // Look for canonical transaction already linked to this exact occurrenceKey or date
    const exactOccurrenceTx = allTransactions.find((t) => {
      if (t.subscriptionId !== targetSub?.id) return false;
      if (t.occurrenceKey && t.occurrenceKey === occurrenceKey) return true;
      if (t.date === billingDate && t.type === "EXPENSE") {
        return true;
      }
      return false;
    });

    // Check billing history in the subscription definition
    const existingBillingRecord = targetSub.billingHistory?.find(
      (b) =>
        (b.occurrenceKey === occurrenceKey || b.date === billingDate) &&
        b.status === "PAID"
    );

    // ── 4. Duplicate Check Across All Pathways ────────────────────────────
    if (exactOccurrenceTx || existingBillingRecord) {
      const canonicalTxId = exactOccurrenceTx?.id || existingBillingRecord?.transactionId;

      // If notification arrives for already auto-recorded transaction, confirm it
      if (
        source === "smart_auto_track" &&
        exactOccurrenceTx &&
        candidateTransaction &&
        candidateTransaction.id !== exactOccurrenceTx.id
      ) {
        // If exactOccurrenceTx was ALREADY confirmed by a prior notification:
        if ((exactOccurrenceTx as any).confirmedAt) {
          // This is a legitimate second purchase from the same merchant!
          return {
            action: "NO_MATCH",
            message: "Existing subscription occurrence is already confirmed. Transaction treated as independent purchase.",
          };
        }

        return {
          action: "CONFIRMED_AUTO_RECORDED",
          subscriptionId: targetSub.id,
          occurrenceKey,
          canonicalTransactionId: exactOccurrenceTx.id,
          transactionToUpdate: {
            id: exactOccurrenceTx.id,
            subscriptionId: targetSub.id,
            occurrenceKey,
            confirmedAt: now.toISOString(),
          },
          message: "Confirmed existing automatically recorded expense via notification.",
        };
      }

      return {
        action: "DUPLICATE_IGNORED",
        subscriptionId: targetSub.id,
        occurrenceKey,
        canonicalTransactionId: canonicalTxId,
        message: "Billing occurrence has already been recorded. Duplicate transaction prevented.",
      };
    }

    // ── 5. Search for Existing Ledger Transactions to Link (Discovery) ────
    // If user adds subscription or auto-track runs, search for unlinked transaction matching this occurrence
    const candidateMatches = allTransactions.filter((t) => {
      if (t.type !== "EXPENSE") return false;
      if (t.subscriptionId && t.subscriptionId !== targetSub!.id) return false;

      const evalResult = evaluatePaymentMatch(
        t,
        {
          subscriptionId: targetSub!.id,
          subscriptionName: targetSub!.name,
          expectedAmount: targetSub!.amount,
          expectedCurrency: targetSub!.currency || "INR",
          scheduledDate: billingDate,
          frequency: targetSub!.frequency,
          accountId: targetAccountId,
        },
        learnedMerchantMappings
      );

      return !evalResult.hardBlocked && evalResult.score >= 80;
    });

    if (candidateMatches.length === 1) {
      const matchedTx = candidateMatches[0];

      // Advance next due date
      const nextDue = computeNextDueDate(
        billingDate,
        targetSub.frequency,
        now,
        true
      );

      const newBillingRecord: SubscriptionBillingRecord = {
        id: "bill-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
        occurrenceKey,
        date: matchedTx.date,
        amount: matchedTx.amount,
        status: "PAID",
        transactionId: matchedTx.id,
        accountId: matchedTx.accountId || targetAccountId,
        recordedAt: now.toISOString(),
      };

      const updatedHistory = [newBillingRecord, ...(targetSub.billingHistory || [])];

      return {
        action: "LINKED_EXISTING",
        subscriptionId: targetSub.id,
        occurrenceKey,
        canonicalTransactionId: matchedTx.id,
        updatedBillingHistory: updatedHistory,
        nextDueDate: nextDue,
        transactionToUpdate: {
          id: matchedTx.id,
          subscriptionId: targetSub.id,
          occurrenceKey,
        },
        message: `Linked existing transaction (${matchedTx.date} · ₹${matchedTx.amount}) to subscription occurrence.`,
      };
    }

    // ── 6. Discrepancy Checks (Price Change & Account Mismatch) ────────────
    if (candidateTransaction) {
      const evalResult = evaluatePaymentMatch(
        candidateTransaction,
        {
          subscriptionId: targetSub.id,
          subscriptionName: targetSub.name,
          expectedAmount: targetSub.amount,
          expectedCurrency: targetSub.currency || "INR",
          scheduledDate: billingDate,
          frequency: targetSub.frequency,
          accountId: targetAccountId,
        },
        learnedMerchantMappings
      );

      // Account Mismatch Detection
      if (evalResult.discrepancies.isAccountDifferent && evalResult.score >= 50) {
        return {
          action: "ACCOUNT_MISMATCH_DETECTED",
          subscriptionId: targetSub.id,
          occurrenceKey,
          accountMismatchAlert: {
            subscriptionId: targetSub.id,
            subscriptionName: targetSub.name,
            expectedAccountId: targetSub.accountId,
            detectedAccountId: candidateTransaction.accountId,
            candidateTransactionId: candidateTransaction.id,
          },
          message: "Payment detected from a different account than configured.",
        };
      }
    }

    // ── 7. Create Exactly One Canonical Financial Expense ─────────────────
    const expenseAmount = candidateTransaction
      ? candidateTransaction.amount
      : targetSub.amount;

    const nextDue = computeNextDueDate(
      billingDate,
      targetSub.frequency,
      now,
      true
    );

    const newBillingRecord: SubscriptionBillingRecord = {
      id: "bill-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      occurrenceKey,
      date: billingDate,
      amount: expenseAmount,
      status: "PAID",
      accountId: targetAccountId,
      recordedAt: now.toISOString(),
    };

    const updatedHistory = [newBillingRecord, ...(targetSub.billingHistory || [])];

    return {
      action: "CREATED_NEW",
      subscriptionId: targetSub.id,
      occurrenceKey,
      updatedBillingHistory: updatedHistory,
      nextDueDate: nextDue,
      transactionToCreate: {
        type: "EXPENSE",
        amount: expenseAmount,
        description: targetSub.name,
        category: targetSub.category,
        categoryId: targetSub.categoryId,
        accountId: targetAccountId,
        date: billingDate,
        time: candidateTransaction ? "12:00" : now.toTimeString().slice(0, 5),
        subscriptionId: targetSub.id,
        occurrenceKey,
        notes: `Subscription payment (${targetSub.frequency})`,
      },
      message: `Created single canonical expense of ₹${expenseAmount} for occurrence ${occurrenceKey}.`,
    };
  }
}
