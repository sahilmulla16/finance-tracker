/**
 * Zeno Smart Renewals — Price Change Detection & Prospective Update
 *
 * Handles subscription price changes cleanly:
 * - Reconciles current occurrence with the actual detected payment
 * - Updates future subscription recurring amount prospectively
 * - Preserves all previous historical payments without retroactive alterations
 */

import type { RecurringPayment, SubscriptionBillingRecord } from "../recurringPayments";

export interface PriceChangeProposal {
  subscriptionId: string;
  previousAmount: number;
  newAmount: number;
  difference: number; // newAmount - previousAmount
  detectedDate: string;
  occurrenceKey: string;
}

/**
 * Applies a confirmed price change to a subscription.
 * Updates future commitment prospectively while keeping past billing records intact.
 */
export function applyPriceChange(
  subscription: RecurringPayment,
  proposal: PriceChangeProposal
): {
  updatedSubscription: RecurringPayment;
  balanceCorrectionDelta: number;
} {
  const { newAmount, previousAmount, occurrenceKey, detectedDate } = proposal;

  // Update billing record for current occurrence
  const updatedHistory: SubscriptionBillingRecord[] = (
    subscription.billingHistory || []
  ).map((record) => {
    if (record.occurrenceKey === occurrenceKey) {
      return {
        ...record,
        amount: newAmount,
        note: `Price updated from ₹${previousAmount} to ₹${newAmount}`,
      };
    }
    return record;
  });

  const updatedSubscription: RecurringPayment = {
    ...subscription,
    amount: newAmount, // Prospective future renewal amount
    billingHistory: updatedHistory,
    updatedAt: new Date().toISOString(),
    notes: subscription.notes
      ? `${subscription.notes}\n[Price updated to ₹${newAmount} on ${detectedDate}]`
      : `[Price updated to ₹${newAmount} on ${detectedDate}]`,
  };

  return {
    updatedSubscription,
    balanceCorrectionDelta: newAmount - previousAmount,
  };
}
