/**
 * Zeno Smart Renewals — Local Subscription Discovery Engine
 *
 * Scans local transaction history to detect recurring subscription patterns.
 * Identifies repeating payments (monthly, weekly, yearly) with consistent amounts,
 * while strictly ignoring ordinary variable spending (groceries, dining, transport).
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  parseDateString,
  formatToDateString,
  computeNextDueDate,
  type RecurrenceFrequency,
  type RecurringPayment,
} from "../recurringPayments";
import {
  normalizeMerchantName,
  matchMerchantAlias,
  getCanonicalMerchantKey,
} from "./merchantAliases";
import type { CandidateTransaction } from "./paymentMatching";

export const STORAGE_KEY_DISMISSED_SUGGESTIONS = "@pocketflow/dismissed_subscription_suggestions";

// Categories that should never be automatically inferred as subscriptions
const EXCLUDED_DISCOVERY_CATEGORIES = new Set([
  "groceries",
  "food",
  "dining",
  "restaurants",
  "transport",
  "fuel",
  "shopping",
  "clothing",
  "personal_care",
]);

export interface DiscoveredSubscriptionSuggestion {
  id: string; // derived from normalized merchant
  merchantName: string;
  amount: number;
  currency: string;
  frequency: RecurrenceFrequency;
  accountId?: string;
  suggestedCategory: string;
  matchedTransactionIds: string[];
  lastPaymentDate: string;
  estimatedNextRenewalDate: string;
  confidence: number; // 0 to 1
  reason: string;
}

/**
 * Detects intervals between sequential transaction dates and determines recurring frequency.
 */
function inferFrequencyFromDates(datesAsc: string[]): RecurrenceFrequency | null {
  if (datesAsc.length < 2) return null;

  const intervalsInDays: number[] = [];
  for (let i = 1; i < datesAsc.length; i++) {
    const d1 = parseDateString(datesAsc[i - 1]);
    const d2 = parseDateString(datesAsc[i]);
    const diff = Math.round(
      Math.abs(d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)
    );
    intervalsInDays.push(diff);
  }

  const avgInterval =
    intervalsInDays.reduce((a, b) => a + b, 0) / intervalsInDays.length;

  // Monthly: typical intervals between 27 and 33 days
  if (avgInterval >= 25 && avgInterval <= 35) {
    const isConsistentMonthly = intervalsInDays.every(
      (days) => days >= 25 && days <= 35
    );
    if (isConsistentMonthly) return "MONTHLY";
  }

  // Weekly: intervals between 6 and 8 days
  if (avgInterval >= 6 && avgInterval <= 8) {
    const isConsistentWeekly = intervalsInDays.every(
      (days) => days >= 6 && days <= 8
    );
    if (isConsistentWeekly) return "WEEKLY";
  }

  // Yearly: intervals between 350 and 380 days
  if (avgInterval >= 350 && avgInterval <= 380) {
    return "YEARLY";
  }

  return null;
}

/**
 * Discovers potential subscriptions from transaction history.
 */
export async function discoverPotentialSubscriptions(
  transactions: CandidateTransaction[],
  existingSubscriptions: RecurringPayment[],
  dismissedIds: string[] = []
): Promise<DiscoveredSubscriptionSuggestion[]> {
  const dismissedSet = new Set(dismissedIds);

  // Group candidate expenses by normalized merchant name
  const expensesByMerchant = new Map<string, CandidateTransaction[]>();

  for (const t of transactions) {
    if (t.type !== "EXPENSE") continue;
    if (t.subscriptionId) continue; // Already tracked by a subscription

    // Filter out ordinary non-subscription categories
    const cat = (t as any).category?.toLowerCase() || "";
    if (EXCLUDED_DISCOVERY_CATEGORIES.has(cat)) continue;

    const normMerchant = getCanonicalMerchantKey(t.description);
    if (!normMerchant || normMerchant.length < 3) continue;

    if (!expensesByMerchant.has(normMerchant)) {
      expensesByMerchant.set(normMerchant, []);
    }
    expensesByMerchant.get(normMerchant)!.push(t);
  }

  const suggestions: DiscoveredSubscriptionSuggestion[] = [];

  for (const [normMerchant, txList] of expensesByMerchant.entries()) {
    // Require at least 2 historical transactions to establish a recurring pattern
    if (txList.length < 2) continue;

    const suggestionId = `suggestion_${normMerchant}`;
    if (dismissedSet.has(suggestionId)) continue;

    // Guard: check if an active subscription already tracks this merchant
    const isAlreadyTracked = existingSubscriptions.some((sub) =>
      matchMerchantAlias(normMerchant, sub.name)
    );
    if (isAlreadyTracked) continue;

    // Sort transactions by date ascending
    txList.sort((a, b) => a.date.localeCompare(b.date));

    // Group by amount clusters (tolerance < 1%)
    const amountClusters = new Map<number, CandidateTransaction[]>();
    for (const tx of txList) {
      let matchedClusterAmt: number | null = null;
      for (const clusterAmt of amountClusters.keys()) {
        if (Math.abs(tx.amount - clusterAmt) < 0.5) {
          matchedClusterAmt = clusterAmt;
          break;
        }
      }

      if (matchedClusterAmt !== null) {
        amountClusters.get(matchedClusterAmt)!.push(tx);
      } else {
        amountClusters.set(tx.amount, [tx]);
      }
    }

    // Inspect each cluster with >= 2 transactions
    for (const [clusterAmt, clusterTxList] of amountClusters.entries()) {
      if (clusterTxList.length < 2) continue;

      const dates = clusterTxList.map((t) => t.date);
      const inferredFreq = inferFrequencyFromDates(dates);
      if (!inferredFreq) continue;

      const lastTx = clusterTxList[clusterTxList.length - 1];
      const nextDue = computeNextDueDate(lastTx.date, inferredFreq, new Date(), true);

      // Determine predominant account and display name
      const displayName =
        normMerchant.charAt(0).toUpperCase() + normMerchant.slice(1);
      const primaryAccount = lastTx.accountId;

      const confidence = clusterTxList.length >= 3 ? 0.95 : 0.8;

      suggestions.push({
        id: suggestionId,
        merchantName: displayName,
        amount: clusterAmt,
        currency: lastTx.currency || "INR",
        frequency: inferredFreq,
        accountId: primaryAccount,
        suggestedCategory: (lastTx as any).category || "Entertainment",
        matchedTransactionIds: clusterTxList.map((t) => t.id),
        lastPaymentDate: lastTx.date,
        estimatedNextRenewalDate: nextDue,
        confidence,
        reason: `${clusterTxList.length} matching payments of ₹${clusterAmt} repeating ${inferredFreq.toLowerCase()}.`,
      });
      break; // One suggestion per merchant is sufficient
    }
  }

  return suggestions;
}

/**
 * Loads dismissed suggestion IDs from local storage.
 */
export async function getDismissedSuggestionIds(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY_DISMISSED_SUGGESTIONS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/**
 * Saves a dismissed suggestion ID to local storage.
 */
export async function dismissSubscriptionSuggestion(id: string): Promise<void> {
  try {
    const existing = await getDismissedSuggestionIds();
    if (!existing.includes(id)) {
      existing.push(id);
      await AsyncStorage.setItem(
        STORAGE_KEY_DISMISSED_SUGGESTIONS,
        JSON.stringify(existing)
      );
    }
  } catch {}
}
