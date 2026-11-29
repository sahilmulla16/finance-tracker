/**
 * Zeno Smart Renewals — Subscription Suggestion Card
 *
 * Renders on Subscription Dashboard when repeating payment patterns are discovered.
 * Allows one-tap prefilling into New Subscription or dismiss with local memory.
 */

import React from "react";
import { StyleSheet, Text, View, Pressable } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useColors } from "@/hooks/useColors";
import { money } from "@/utils/format";
import { radius } from "@/constants/tokens";
import { haptics } from "@/utils/haptics";
import type { DiscoveredSubscriptionSuggestion } from "@/utils/subscriptions/subscriptionDiscovery";

interface SubscriptionSuggestionCardProps {
  suggestions: DiscoveredSubscriptionSuggestion[];
  onDismiss: (id: string) => void;
}

export function SubscriptionSuggestionCard({
  suggestions,
  onDismiss,
}: SubscriptionSuggestionCardProps) {
  const colors = useColors();
  const router = useRouter();

  if (!suggestions || suggestions.length === 0) return null;

  const item = suggestions[0]; // Show top candidate to keep dashboard clean and focused

  const handleTrack = () => {
    void haptics.selection();
    router.push({
      pathname: "/subscriptions/new" as any,
      params: {
        name: item.merchantName,
        defaultPrice: String(item.amount),
        defaultFrequency: item.frequency,
        category: item.suggestedCategory,
      },
    });
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={styles.badgeWrapper}>
          <Feather name="zap" size={13} color={colors.primary} />
          <Text style={[styles.badgeText, { color: colors.primary }]}>
            Possible Subscription
          </Text>
        </View>

        <Pressable
          style={styles.dismissButton}
          onPress={() => {
            void haptics.selection();
            onDismiss(item.id);
          }}
          accessibilityLabel="Dismiss suggestion"
          hitSlop={8}
        >
          <Feather name="x" size={16} color={colors.fgMuted} />
        </Pressable>
      </View>

      <View style={styles.contentRow}>
        <View style={styles.detailsColumn}>
          <Text style={[styles.merchantName, { color: colors.fg }]} numberOfLines={1}>
            {item.merchantName}
          </Text>
          <Text style={[styles.reasonText, { color: colors.fgMuted }]}>
            Looks like this payment repeats {item.frequency.toLowerCase()}.
          </Text>
        </View>

        <View style={styles.amountColumn}>
          <Text style={[styles.amountText, { color: colors.fg }]}>
            {money(item.amount, item.currency)}
          </Text>
          <Text style={[styles.freqSubtext, { color: colors.fgMuted }]}>
            /{item.frequency === "MONTHLY" ? "mo" : item.frequency.toLowerCase()}
          </Text>
        </View>
      </View>

      <View style={styles.actionsRow}>
        <Pressable
          style={[styles.trackButton, { backgroundColor: colors.primary }]}
          onPress={handleTrack}
        >
          <Feather
            name="plus"
            size={14}
            color={colors.onPrimary}
            style={{ marginRight: 6 }}
          />
          <Text style={[styles.trackButtonText, { color: colors.onPrimary }]}>
            Track Subscription
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: radius.xl,
    padding: 16,
    borderWidth: 1,
    marginBottom: 16,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  badgeWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  dismissButton: {
    padding: 4,
  },
  contentRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  detailsColumn: {
    flex: 1,
    marginRight: 12,
  },
  merchantName: {
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 2,
  },
  reasonText: {
    fontSize: 13,
  },
  amountColumn: {
    alignItems: "flex-end",
  },
  amountText: {
    fontSize: 16,
    fontWeight: "700",
  },
  freqSubtext: {
    fontSize: 11,
  },
  actionsRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  trackButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: radius.full,
  },
  trackButtonText: {
    fontSize: 13,
    fontWeight: "700",
  },
});
