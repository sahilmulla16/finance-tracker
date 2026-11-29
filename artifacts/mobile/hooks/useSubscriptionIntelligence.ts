/**
 * Zeno Smart Renewals — useSubscriptionIntelligence Hook
 *
 * Coordinates local subscription discovery, price-change detection,
 * merchant learning, and actionable attention items.
 */

import { useState, useEffect, useCallback, useMemo } from "react";
import { useFinance } from "@/context/FinanceContext";
import {
  discoverPotentialSubscriptions,
  getDismissedSuggestionIds,
  dismissSubscriptionSuggestion,
  type DiscoveredSubscriptionSuggestion,
} from "@/utils/subscriptions/subscriptionDiscovery";
import {
  type CandidateTransaction,
} from "@/utils/subscriptions/paymentMatching";

export interface NeedsAttentionItem {
  id: string;
  type: "FAILED_PAYMENT" | "ACCOUNT_MISMATCH";
  title: string;
  description: string;
  subscriptionId: string;
  subscriptionName: string;
  amount: number;
  detectedAmount?: number;
  date: string;
  candidateTxId?: string;
}

export function useSubscriptionIntelligence() {
  const {
    recurringPayments,
    transactions,
  } = useFinance();

  const [discoveredSuggestions, setDiscoveredSuggestions] = useState<
    DiscoveredSubscriptionSuggestion[]
  >([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Load dismissed suggestion IDs from local storage
  useEffect(() => {
    let isMounted = true;
    getDismissedSuggestionIds().then((ids) => {
      if (isMounted) setDismissedIds(ids);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // Compute discovered subscriptions from transaction history
  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);

    const candidates: CandidateTransaction[] = transactions.map((t) => ({
      id: t.id,
      type: t.type,
      amount: t.amount,
      description: t.description,
      date: t.date,
      accountId: t.accountId,
      subscriptionId: t.subscriptionId,
      occurrenceKey: t.occurrenceKey,
      cardLast4: t.cardLast4,
      accountNumberLast4: t.accountNumberLast4,
    }));

    discoverPotentialSubscriptions(
      candidates,
      recurringPayments,
      dismissedIds
    )
      .then((results) => {
        if (isMounted) {
          setDiscoveredSuggestions(results);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [transactions, recurringPayments, dismissedIds]);

  // Dismiss a suggestion and persist dismissal
  const handleDismissSuggestion = useCallback(async (id: string) => {
    await dismissSubscriptionSuggestion(id);
    setDismissedIds((prev) => [...prev, id]);
    setDiscoveredSuggestions((prev) => prev.filter((s) => s.id !== id));
  }, []);

  // Actionable Attention items
  const attentionItems = useMemo<NeedsAttentionItem[]>(() => {
    return [];
  }, []);

  return {
    discoveredSuggestions,
    attentionItems,
    isLoading,
    dismissSuggestion: handleDismissSuggestion,
  };
}
