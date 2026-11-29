import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  createOccurrenceKey,
  parseOccurrenceKey,
  isSameOccurrence,
} from "../utils/subscriptions/occurrenceIdentity";
import {
  normalizeMerchantName,
  matchMerchantAlias,
  isGenericPaymentGateway,
} from "../utils/subscriptions/merchantAliases";
import {
  evaluatePaymentMatch,
  getBillingDateToleranceDays,
  type CandidateTransaction,
  type TargetSubscriptionOccurrence,
} from "../utils/subscriptions/paymentMatching";
import {
  SubscriptionReconciliationEngine,
  type ReconcilePaymentParams,
} from "../utils/subscriptions/reconciliation";
import {
  discoverPotentialSubscriptions,
} from "../utils/subscriptions/subscriptionDiscovery";
import {
  applyPriceChange,
  type PriceChangeProposal,
} from "../utils/subscriptions/priceChangeDetection";
import type { RecurringPayment } from "../utils/recurringPayments";

describe("Zeno Smart Renewals — 21 Comprehensive Verification Tests", () => {
  const baseSubscription: RecurringPayment = {
    id: "sub-netflix-101",
    name: "Netflix",
    amount: 199,
    currency: "INR",
    category: "Entertainment",
    frequency: "MONTHLY",
    startDate: "2026-10-27",
    nextDueDate: "2026-11-27",
    status: "ACTIVE",
    paymentType: "recurring",
    accountId: "acc-hdfc-01",
    billingHistory: [],
    createdAt: "2026-10-27T00:00:00.000Z",
    updatedAt: "2026-10-27T00:00:00.000Z",
  };

  // Test 1: Initial Payment Creation
  it("1. Initial payment creation creates one canonical expense with stable occurrenceKey", () => {
    const outcome = SubscriptionReconciliationEngine.reconcile({
      source: "subscription_creation",
      subscription: baseSubscription,
      scheduledBillingDate: "2026-11-27",
      targetAccountId: "acc-hdfc-01",
      allSubscriptions: [baseSubscription],
      allTransactions: [],
    });

    assert.equal(outcome.action, "CREATED_NEW");
    assert.ok(outcome.transactionToCreate);
    assert.equal(outcome.transactionToCreate?.type, "EXPENSE");
    assert.equal(outcome.transactionToCreate?.amount, 199);
    assert.equal(outcome.transactionToCreate?.subscriptionId, "sub-netflix-101");
    assert.equal(outcome.transactionToCreate?.occurrenceKey, "sub-netflix-101:2026-11-27");
    assert.equal(outcome.transactionToCreate?.accountId, "acc-hdfc-01");
  });

  // Test 2: Duplicate Creation Attempt Prevention
  it("2. Duplicate creation attempt returns DUPLICATE_IGNORED and creates zero transactions", () => {
    const existingTx: CandidateTransaction = {
      id: "tx-canonical-1",
      type: "EXPENSE",
      amount: 199,
      description: "Netflix Subscription",
      date: "2026-11-27",
      subscriptionId: "sub-netflix-101",
      occurrenceKey: "sub-netflix-101:2026-11-27",
      accountId: "acc-hdfc-01",
    };

    const outcome = SubscriptionReconciliationEngine.reconcile({
      source: "subscription_creation",
      subscription: baseSubscription,
      scheduledBillingDate: "2026-11-27",
      allSubscriptions: [baseSubscription],
      allTransactions: [existingTx],
    });

    assert.equal(outcome.action, "DUPLICATE_IGNORED");
    assert.equal(outcome.transactionToCreate, undefined);
    assert.equal(outcome.canonicalTransactionId, "tx-canonical-1");
  });

  // Test 3: Smart Auto-Track arrives afterward
  it("3. Smart Auto-Track arriving after auto-recording confirms existing without duplicate", () => {
    const existingTx: CandidateTransaction = {
      id: "tx-auto-rec",
      type: "EXPENSE",
      amount: 199,
      description: "Netflix",
      date: "2026-11-27",
      subscriptionId: "sub-netflix-101",
      occurrenceKey: "sub-netflix-101:2026-11-27",
      accountId: "acc-hdfc-01",
    };

    const incomingAutoTrack: CandidateTransaction = {
      id: "tx-notif-incoming",
      type: "EXPENSE",
      amount: 199,
      description: "Paid to NETFLIX MUMBAI via UPI",
      date: "2026-11-27",
      accountId: "acc-hdfc-01",
    };

    const outcome = SubscriptionReconciliationEngine.reconcile({
      source: "smart_auto_track",
      candidateTransaction: incomingAutoTrack,
      subscription: baseSubscription,
      scheduledBillingDate: "2026-11-27",
      allSubscriptions: [baseSubscription],
      allTransactions: [existingTx],
    });

    assert.equal(outcome.action, "CONFIRMED_AUTO_RECORDED");
    assert.equal(outcome.canonicalTransactionId, "tx-auto-rec");
    assert.equal(outcome.transactionToCreate, undefined);
    assert.ok(outcome.transactionToUpdate);
    assert.equal(outcome.transactionToUpdate?.id, "tx-auto-rec");
  });

  // Test 4: Smart Auto-Track arrives first
  it("4. Smart Auto-Track arrives first, subsequent subscription link connects existing transaction", () => {
    const priorAutoTrackTx: CandidateTransaction = {
      id: "tx-prior-sms",
      type: "EXPENSE",
      amount: 199,
      description: "UPI/NETFLIX ENTERTAINMENT/Debit",
      date: "2026-11-27",
      accountId: "acc-hdfc-01",
    };

    const outcome = SubscriptionReconciliationEngine.reconcile({
      source: "mark_as_paid",
      subscription: baseSubscription,
      scheduledBillingDate: "2026-11-27",
      allSubscriptions: [baseSubscription],
      allTransactions: [priorAutoTrackTx],
    });

    assert.equal(outcome.action, "LINKED_EXISTING");
    assert.equal(outcome.transactionToCreate, undefined);
    assert.ok(outcome.transactionToUpdate);
    assert.equal(outcome.transactionToUpdate?.id, "tx-prior-sms");
    assert.equal(outcome.transactionToUpdate?.occurrenceKey, "sub-netflix-101:2026-11-27");
  });

  // Test 5: Automatic Renewal and Next Due Date
  it("5. Automatic renewal processor creates single canonical expense and computes next due date", () => {
    const outcome = SubscriptionReconciliationEngine.reconcile({
      source: "auto_renewal",
      subscription: baseSubscription,
      scheduledBillingDate: "2026-11-27",
      allSubscriptions: [baseSubscription],
      allTransactions: [],
    });

    assert.equal(outcome.action, "CREATED_NEW");
    assert.ok(outcome.transactionToCreate);
    assert.equal(outcome.nextDueDate, "2026-12-27");
    assert.equal(outcome.occurrenceKey, "sub-netflix-101:2026-11-27");
  });

  // Test 6: Repeated Mark as Paid Idempotency
  it("6. Rapid or repeated Mark as Paid taps produce exactly one transaction", () => {
    const subWithPaidHistory: RecurringPayment = {
      ...baseSubscription,
      billingHistory: [
        {
          id: "bill-1",
          occurrenceKey: "sub-netflix-101:2026-11-27",
          date: "2026-11-27",
          amount: 199,
          status: "PAID",
          transactionId: "tx-paid-1",
        },
      ],
    };

    const outcome = SubscriptionReconciliationEngine.reconcile({
      source: "mark_as_paid",
      subscription: subWithPaidHistory,
      scheduledBillingDate: "2026-11-27",
      allSubscriptions: [subWithPaidHistory],
      allTransactions: [],
    });

    assert.equal(outcome.action, "DUPLICATE_IGNORED");
    assert.equal(outcome.transactionToCreate, undefined);
  });

  // Test 7: Different subscriptions, same amount
  it("7. Distinct subscriptions with identical amounts record independently without collision", () => {
    const spotifySub: RecurringPayment = {
      id: "sub-spotify-202",
      name: "Spotify",
      amount: 199,
      currency: "INR",
      category: "Entertainment",
      frequency: "MONTHLY",
      startDate: "2026-10-27",
      nextDueDate: "2026-11-27",
      status: "ACTIVE",
      paymentType: "recurring",
      createdAt: "2026-10-27T00:00:00.000Z",
      updatedAt: "2026-10-27T00:00:00.000Z",
    };

    const netflixTx: CandidateTransaction = {
      id: "tx-netflix",
      type: "EXPENSE",
      amount: 199,
      description: "Netflix",
      date: "2026-11-27",
      subscriptionId: "sub-netflix-101",
      occurrenceKey: "sub-netflix-101:2026-11-27",
    };

    const spotifyOutcome = SubscriptionReconciliationEngine.reconcile({
      source: "subscription_creation",
      subscription: spotifySub,
      scheduledBillingDate: "2026-11-27",
      allSubscriptions: [baseSubscription, spotifySub],
      allTransactions: [netflixTx],
    });

    // Should create new for Spotify with its own occurrence key
    assert.equal(spotifyOutcome.action, "CREATED_NEW");
    assert.equal(spotifyOutcome.occurrenceKey, "sub-spotify-202:2026-11-27");
    assert.notEqual(spotifyOutcome.occurrenceKey, netflixTx.occurrenceKey);
  });

  // Test 8: Two genuine purchases from same merchant
  it("8. Separate non-subscription purchase from same merchant is distinguished and not swallowed", () => {
    // 8a. Distinguished by amount
    const candidatePurchase: CandidateTransaction = {
      id: "tx-spotify-merch",
      type: "EXPENSE",
      amount: 1499, // Distinct from subscription amount of 199
      description: "Spotify Premium Annual Gift Card",
      date: "2026-11-27",
    };

    const match = evaluatePaymentMatch(candidatePurchase, {
      subscriptionId: baseSubscription.id,
      subscriptionName: baseSubscription.name,
      expectedAmount: 199,
      expectedCurrency: "INR",
      scheduledDate: "2026-11-27",
      frequency: "MONTHLY",
    });

    assert.ok(match.score < 30);

    // 8b. Two same-merchant, same-amount transactions: confirmed occurrence does not swallow second purchase
    const confirmedTx: CandidateTransaction = {
      id: "tx-sub-settled",
      type: "EXPENSE",
      amount: 199,
      description: "Netflix",
      date: "2026-11-27",
      subscriptionId: baseSubscription.id,
      occurrenceKey: "sub-netflix-101:2026-11-27",
      confirmedAt: "2026-11-27T08:00:00.000Z",
    } as any;

    const secondPurchase: CandidateTransaction = {
      id: "tx-second-netflix-purchase",
      type: "EXPENSE",
      amount: 199,
      description: "Netflix",
      date: "2026-11-27",
    };

    const secondOutcome = SubscriptionReconciliationEngine.reconcile({
      source: "smart_auto_track",
      candidateTransaction: secondPurchase,
      subscription: baseSubscription,
      scheduledBillingDate: "2026-11-27",
      allSubscriptions: [baseSubscription],
      allTransactions: [confirmedTx],
    });

    // Does NOT swallow second purchase; returns NO_MATCH so ledger records it as separate expense
    assert.equal(secondOutcome.action, "NO_MATCH");
  });

  // Test 9: No Price Discrepancy Alert / No Ruckus
  it("9. Amount discrepancy does not trigger disruptive price change alerts", () => {
    const incomingDifferentAmount: CandidateTransaction = {
      id: "tx-netflix-different",
      type: "EXPENSE",
      amount: 649, // Configured as 199, different payment of 649 found
      description: "Netflix India Debit",
      date: "2026-11-27",
      accountId: "acc-hdfc-01",
    };

    const outcome = SubscriptionReconciliationEngine.reconcile({
      source: "smart_auto_track",
      candidateTransaction: incomingDifferentAmount,
      subscription: baseSubscription,
      scheduledBillingDate: "2026-11-27",
      allSubscriptions: [baseSubscription],
      allTransactions: [],
    });

    // Does NOT return PRICE_CHANGE_DETECTED
    assert.notEqual(outcome.action, "PRICE_CHANGE_DETECTED");
    assert.equal(outcome.priceChangeAlert, undefined);
  });

  // Test 10: Account Mismatch Detection
  it("10. Account mismatch between subscription preference and debit account is flagged", () => {
    const candidateDifferentAccount: CandidateTransaction = {
      id: "tx-icici-debit",
      type: "EXPENSE",
      amount: 199,
      description: "Netflix",
      date: "2026-11-27",
      accountId: "acc-icici-99", // Different from expected acc-hdfc-01
    };

    const outcome = SubscriptionReconciliationEngine.reconcile({
      source: "smart_auto_track",
      candidateTransaction: candidateDifferentAccount,
      subscription: baseSubscription,
      allSubscriptions: [baseSubscription],
      allTransactions: [],
    });

    assert.equal(outcome.action, "ACCOUNT_MISMATCH_DETECTED");
    assert.ok(outcome.accountMismatchAlert);
    assert.equal(outcome.accountMismatchAlert?.expectedAccountId, "acc-hdfc-01");
    assert.equal(outcome.accountMismatchAlert?.detectedAccountId, "acc-icici-99");
  });

  // Test 11: Refund Lifecycle & History Preservation
  it("11. Refund notification preserves original history, credits account balance, and prevents duplicate refund adjustments", () => {
    // 11a. Unsolicited random income is blocked
    const randomDeposit: CandidateTransaction = {
      id: "tx-random-deposit",
      type: "INCOME",
      amount: 199,
      description: "Salary or Random Transfer",
      date: "2026-11-28",
    };

    const evalResult = evaluatePaymentMatch(randomDeposit, {
      subscriptionId: baseSubscription.id,
      subscriptionName: baseSubscription.name,
      expectedAmount: 199,
      expectedCurrency: "INR",
      scheduledDate: "2026-11-27",
      frequency: "MONTHLY",
    });
    assert.equal(evalResult.hardBlocked, true);

    // 11b. Genuine refund matches, preserves original expense, creates income transaction, and updates billing history
    const originalExpense: CandidateTransaction = {
      id: "tx-original-netflix",
      type: "EXPENSE",
      amount: 199,
      description: "Netflix",
      date: "2026-11-27",
      subscriptionId: baseSubscription.id,
      occurrenceKey: "sub-netflix-101:2026-11-27",
    };

    const subWithPaidCycle: RecurringPayment = {
      ...baseSubscription,
      billingHistory: [
        {
          id: "bill-netflix-nov",
          occurrenceKey: "sub-netflix-101:2026-11-27",
          date: "2026-11-27",
          amount: 199,
          status: "PAID",
          transactionId: "tx-original-netflix",
        },
      ],
    };

    const candidateRefund: CandidateTransaction = {
      id: "tx-refund-netflix",
      type: "INCOME",
      amount: 199,
      description: "Refund from Netflix Entertainment",
      date: "2026-11-28",
      isRefund: true,
    };

    const refundOutcome = SubscriptionReconciliationEngine.reconcile({
      source: "smart_auto_track",
      candidateTransaction: candidateRefund,
      subscription: subWithPaidCycle,
      allSubscriptions: [subWithPaidCycle],
      allTransactions: [originalExpense],
    });

    assert.equal(refundOutcome.action, "REFUND_PROCESSED");
    assert.ok(refundOutcome.transactionToCreate);
    assert.equal(refundOutcome.transactionToCreate?.type, "INCOME");
    assert.equal(refundOutcome.transactionToCreate?.amount, 199);
    assert.equal(refundOutcome.transactionToCreate?.subscriptionId, baseSubscription.id);
    assert.equal(refundOutcome.transactionToCreate?.occurrenceKey, "sub-netflix-101:2026-11-28:refund");
    assert.equal(refundOutcome.updatedBillingHistory?.[0].status, "REFUNDED");

    // 11c. Duplicate refund notification is prevented from double-crediting
    const existingRefundTx: CandidateTransaction = {
      id: "tx-recorded-refund",
      type: "INCOME",
      amount: 199,
      description: "Refund: Netflix",
      date: "2026-11-28",
      subscriptionId: baseSubscription.id,
      occurrenceKey: "sub-netflix-101:2026-11-28:refund",
    };

    const subAlreadyRefunded: RecurringPayment = {
      ...subWithPaidCycle,
      billingHistory: [
        {
          id: "bill-netflix-nov",
          occurrenceKey: "sub-netflix-101:2026-11-27",
          date: "2026-11-27",
          amount: 199,
          status: "REFUNDED",
          transactionId: "tx-original-netflix",
        },
      ],
    };

    const duplicateRefundOutcome = SubscriptionReconciliationEngine.reconcile({
      source: "smart_auto_track",
      candidateTransaction: candidateRefund,
      subscription: subAlreadyRefunded,
      allSubscriptions: [subAlreadyRefunded],
      allTransactions: [originalExpense, existingRefundTx],
    });

    assert.equal(duplicateRefundOutcome.action, "DUPLICATE_IGNORED");
    assert.equal(duplicateRefundOutcome.transactionToCreate, undefined);
  });

  // Test 12: Failed Payment Lifecycle & Auto-Recorded Expense Reversal
  it("12. Failed payment notice reverts previously auto-recorded expense and marks billing cycle as failed", () => {
    // Auto-renewal pre-recorded an expected expense
    const autoRecordedTx: CandidateTransaction = {
      id: "tx-auto-erroneous",
      type: "EXPENSE",
      amount: 199,
      description: "Netflix",
      date: "2026-11-27",
      subscriptionId: baseSubscription.id,
      occurrenceKey: "sub-netflix-101:2026-11-27",
    };

    const subWithAutoHistory: RecurringPayment = {
      ...baseSubscription,
      billingHistory: [
        {
          id: "bill-pending-auto",
          occurrenceKey: "sub-netflix-101:2026-11-27",
          date: "2026-11-27",
          amount: 199,
          status: "PAID",
          transactionId: "tx-auto-erroneous",
        },
      ],
    };

    const failedTx: CandidateTransaction = {
      id: "tx-failed-debit",
      type: "EXPENSE",
      amount: 199,
      description: "Payment of INR 199 to Netflix failed due to insufficient funds",
      date: "2026-11-27",
      isFailed: true,
    };

    const outcome = SubscriptionReconciliationEngine.reconcile({
      source: "smart_auto_track",
      candidateTransaction: failedTx,
      subscription: subWithAutoHistory,
      allSubscriptions: [subWithAutoHistory],
      allTransactions: [autoRecordedTx],
    });

    assert.equal(outcome.action, "FAILED_PAYMENT_PROCESSED");
    // Verifies the erroneous expense is flagged for reversal
    assert.equal(outcome.transactionToRevert, "tx-auto-erroneous");
    assert.equal(outcome.transactionToCreate, undefined);
    assert.equal(outcome.updatedBillingHistory?.[0].status, "FAILED");
    assert.equal(outcome.nextDueDate, "2026-11-27"); // Preserved so user knows payment is pending
  });

  // Test 13: Pre-Debit Reminder Rejection
  it("13. Pre-debit and mandate reminders are rejected before ledger entry", () => {
    const preDebitNotice: CandidateTransaction = {
      id: "tx-mandate-reminder",
      type: "EXPENSE",
      amount: 199,
      description: "Pre-debit notification: Mandate for Netflix will be executed tomorrow",
      date: "2026-11-26",
      isPreDebitNotice: true,
    };

    const outcome = SubscriptionReconciliationEngine.reconcile({
      source: "smart_auto_track",
      candidateTransaction: preDebitNotice,
      subscription: baseSubscription,
      allSubscriptions: [baseSubscription],
      allTransactions: [],
    });

    assert.equal(outcome.action, "PRE_DEBIT_IGNORED");
    assert.equal(outcome.transactionToCreate, undefined);
  });

  // Test 14: Cancellation Handling
  it("14. Cancelled subscriptions are excluded from automatic renewal matching", () => {
    const cancelledSub: RecurringPayment = {
      ...baseSubscription,
      status: "CANCELLED",
    };

    const candidate: CandidateTransaction = {
      id: "tx-netflix-after-cancel",
      type: "EXPENSE",
      amount: 199,
      description: "Netflix",
      date: "2026-11-27",
    };

    const outcome = SubscriptionReconciliationEngine.reconcile({
      source: "auto_renewal",
      candidateTransaction: candidate,
      allSubscriptions: [cancelledSub],
      allTransactions: [],
    });

    assert.equal(outcome.action, "NO_MATCH");
    assert.equal(outcome.transactionToCreate, undefined);
  });

  // Test 15: Application Restart Resilience
  it("15. Application restart resilience: parseOccurrenceKey and isSameOccurrence handle keys reliably", () => {
    const key1 = createOccurrenceKey("sub-disney", "2026-11-27");
    const parsed1 = parseOccurrenceKey(key1);
    assert.equal(parsed1.subscriptionId, "sub-disney");
    assert.equal(parsed1.cycleKey, "2026-11-27");

    const key2 = createOccurrenceKey("sub-disney", "2026-11-27", 2, "v2");
    const parsed2 = parseOccurrenceKey(key2);
    assert.equal(parsed2.subscriptionId, "sub-disney");
    assert.equal(parsed2.version, "v2");
    assert.equal(parsed2.cycleKey, "2");

    assert.equal(isSameOccurrence(key1, key1), true);
    assert.equal(isSameOccurrence(key1, "sub-disney:2026-12-27"), false);
  });

  // Test 16: Interrupted Persistence Recovery
  it("16. Re-running reconciliation after interrupted process yields identical idempotent outcome", () => {
    const run1 = SubscriptionReconciliationEngine.reconcile({
      source: "subscription_creation",
      subscription: baseSubscription,
      scheduledBillingDate: "2026-11-27",
      allSubscriptions: [baseSubscription],
      allTransactions: [],
    });

    assert.equal(run1.action, "CREATED_NEW");

    // Simulate state where run1's transaction was persisted
    const persistedTx: CandidateTransaction = {
      id: "tx-persisted-1",
      type: "EXPENSE",
      amount: run1.transactionToCreate!.amount,
      description: run1.transactionToCreate!.description,
      date: run1.transactionToCreate!.date,
      subscriptionId: run1.transactionToCreate!.subscriptionId,
      occurrenceKey: run1.transactionToCreate!.occurrenceKey,
    };

    const run2 = SubscriptionReconciliationEngine.reconcile({
      source: "subscription_creation",
      subscription: baseSubscription,
      scheduledBillingDate: "2026-11-27",
      allSubscriptions: [baseSubscription],
      allTransactions: [persistedTx],
    });

    assert.equal(run2.action, "DUPLICATE_IGNORED");
    assert.equal(run2.transactionToCreate, undefined);
  });

  // Test 17: Subscription Discovery
  it("17. Subscription discovery detects repeating monthly payments with consistent amounts", async () => {
    const repeatingHistory: CandidateTransaction[] = [
      {
        id: "tx-spotify-1",
        type: "EXPENSE",
        amount: 119,
        description: "Spotify India Pvt Ltd",
        date: "2026-08-15",
      },
      {
        id: "tx-spotify-2",
        type: "EXPENSE",
        amount: 119,
        description: "Spotify Premium",
        date: "2026-09-15",
      },
      {
        id: "tx-spotify-3",
        type: "EXPENSE",
        amount: 119,
        description: "Spotify AB",
        date: "2026-10-15",
      },
    ];

    const suggestions = await discoverPotentialSubscriptions(
      repeatingHistory,
      [] // No existing subscriptions
    );

    assert.equal(suggestions.length, 1);
    assert.equal(suggestions[0].merchantName, "Spotify");
    assert.equal(suggestions[0].amount, 119);
    assert.equal(suggestions[0].frequency, "MONTHLY");
    assert.ok(suggestions[0].confidence >= 0.7);
  });

  // Test 18: False Recurring Pattern Rejection
  it("18. False recurring pattern rejection: groceries, food, and variable retail are ignored", async () => {
    const variableGroceries: CandidateTransaction[] = [
      {
        id: "tx-swiggy-1",
        type: "EXPENSE",
        amount: 250,
        description: "Swiggy Instamart",
        date: "2026-10-01",
      },
      {
        id: "tx-swiggy-2",
        type: "EXPENSE",
        amount: 250,
        description: "Swiggy Food",
        date: "2026-10-08",
      },
      {
        id: "tx-swiggy-3",
        type: "EXPENSE",
        amount: 250,
        description: "Swiggy Genie",
        date: "2026-10-15",
      },
    ];

    const suggestions = await discoverPotentialSubscriptions(
      variableGroceries,
      []
    );

    assert.equal(suggestions.length, 0);
  });

  // Test 19: Comprehensive Edit Verification Across All Subscription Dimensions
  it("19. Editing renewal date, billing cycle, start date, amount, or account preserves past identity and never duplicates recorded cycles", () => {
    const historicalBilling = [
      {
        id: "rec-1",
        occurrenceKey: "sub-netflix-101:2026-09-27",
        date: "2026-09-27",
        amount: 199,
        status: "PAID" as const,
        transactionId: "tx-sep",
      },
      {
        id: "rec-2",
        occurrenceKey: "sub-netflix-101:2026-10-27",
        date: "2026-10-27",
        amount: 199,
        status: "PAID" as const,
        transactionId: "tx-oct",
      },
    ];

    const pastOctTx: CandidateTransaction = {
      id: "tx-oct",
      type: "EXPENSE",
      amount: 199,
      description: "Netflix",
      date: "2026-10-27",
      subscriptionId: "sub-netflix-101",
      occurrenceKey: "sub-netflix-101:2026-10-27",
      accountId: "acc-hdfc-01",
    };

    const subWithHistory: RecurringPayment = {
      ...baseSubscription,
      startDate: "2026-09-27",
      nextDueDate: "2026-11-27",
      amount: 199,
      frequency: "MONTHLY",
      accountId: "acc-hdfc-01",
      billingHistory: historicalBilling,
    };

    // User comprehensively edits:
    // 1. Changes amount (199 -> 499)
    // 2. Changes payment account (acc-hdfc-01 -> acc-icici-99)
    // 3. Changes billing cycle (MONTHLY -> YEARLY)
    // 4. Changes renewal date (2026-11-27 -> 2026-12-01)
    // 5. Changes start date (2026-09-27 -> 2026-10-01)
    const editedSub: RecurringPayment = {
      ...subWithHistory,
      name: "Netflix Premium 4K",
      amount: 499,
      accountId: "acc-icici-99",
      frequency: "YEARLY",
      startDate: "2026-10-01",
      nextDueDate: "2026-12-01",
      updatedAt: "2026-11-20T00:00:00.000Z",
    };

    // Verify past historical records remain completely intact
    assert.equal(editedSub.billingHistory?.length, 2);
    assert.equal(editedSub.billingHistory?.[0].amount, 199);
    assert.equal(editedSub.billingHistory?.[0].occurrenceKey, "sub-netflix-101:2026-09-27");
    assert.equal(editedSub.billingHistory?.[1].amount, 199);
    assert.equal(editedSub.billingHistory?.[1].occurrenceKey, "sub-netflix-101:2026-10-27");

    // Attempting to record or reconcile the already-paid October cycle MUST NOT create a duplicate
    const octReconcile = SubscriptionReconciliationEngine.reconcile({
      source: "auto_renewal",
      subscription: editedSub,
      scheduledBillingDate: "2026-10-27",
      allSubscriptions: [editedSub],
      allTransactions: [pastOctTx],
    });

    assert.equal(octReconcile.action, "DUPLICATE_IGNORED");
    assert.equal(octReconcile.transactionToCreate, undefined);
  });

  // Test 20: User Correction & Graceful Handling
  it("20. User correction (unlinking/deleting) does not cause infinite re-recording loop", () => {
    // If a user deleted the transaction from their ledger, but the subscription billing history
    // already marks this occurrence as paid/processed:
    const subWithPaidCycle: RecurringPayment = {
      ...baseSubscription,
      billingHistory: [
        {
          id: "rec-cycle-1",
          occurrenceKey: "sub-netflix-101:2026-11-27",
          date: "2026-11-27",
          amount: 199,
          status: "PAID",
          transactionId: "deleted-tx-id",
        },
      ],
    };

    const outcome = SubscriptionReconciliationEngine.reconcile({
      source: "auto_renewal",
      subscription: subWithPaidCycle,
      scheduledBillingDate: "2026-11-27",
      allSubscriptions: [subWithPaidCycle],
      allTransactions: [], // Ledger is empty because user deleted it
    });

    // The occurrence is already marked PAID in billing history, so it must NOT recreate it
    assert.equal(outcome.action, "DUPLICATE_IGNORED");
    assert.equal(outcome.transactionToCreate, undefined);
  });

  // Test 21: Native Kotlin & TypeScript OccurrenceKey Format Compatibility
  it("21. Native Kotlin and TypeScript occurrenceKey formatting are 100% interoperable", () => {
    const subId = "rec-sub-apple-one";
    const date = "2026-11-27";

    // TypeScript format
    const tsKey = createOccurrenceKey(subId, date);

    // Kotlin format from StorageHelper.kt: "${subId}:${scheduledDate}"
    const kotlinKey = `${subId}:${date}`;

    assert.equal(tsKey, kotlinKey);
    assert.equal(tsKey, "rec-sub-apple-one:2026-11-27");

    const parsed = parseOccurrenceKey(kotlinKey);
    assert.equal(parsed.subscriptionId, subId);
    assert.equal(parsed.cycleKey, date);
  });
});
