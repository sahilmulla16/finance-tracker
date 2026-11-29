/**
 * Zeno Smart Renewals — Needs Attention Card
 *
 * Appears contextually on the Subscription Dashboard only when an actionable
 * issue arises (e.g. price change, failed payment, or account mismatch).
 */

import React from "react";
import { StyleSheet, Text, View, Pressable } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { radius } from "@/constants/tokens";
import { haptics } from "@/utils/haptics";
import type { NeedsAttentionItem } from "@/hooks/useSubscriptionIntelligence";

interface SubscriptionAttentionCardProps {
  items: NeedsAttentionItem[];
  onSelect: (item: NeedsAttentionItem) => void;
}

export function SubscriptionAttentionCard({
  items,
  onSelect,
}: SubscriptionAttentionCardProps) {
  const colors = useColors();

  if (!items || items.length === 0) return null;

  const item = items[0]; // Show top priority item

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderColor: "rgba(247, 214, 106, 0.4)",
        },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={styles.badgeWrapper}>
          <Feather name="alert-triangle" size={13} color={colors.warning} />
          <Text style={[styles.badgeText, { color: colors.warning }]}>
            Needs Attention
          </Text>
        </View>

        <Text style={[styles.dateText, { color: colors.fgMuted }]}>
          {item.date}
        </Text>
      </View>

      <Text style={[styles.titleText, { color: colors.fg }]}>
        {item.title}
      </Text>

      <Text style={[styles.descText, { color: colors.fgMuted }]}>
        {item.description}
      </Text>

      <View style={styles.actionsRow}>
        <Pressable
          style={[
            styles.actionButton,
            { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
          ]}
          onPress={() => {
            void haptics.selection();
            onSelect(item);
          }}
        >
          <Text style={[styles.actionButtonText, { color: colors.fg }]}>
            Review Details
          </Text>
          <Feather
            name="chevron-right"
            size={14}
            color={colors.fgMuted}
            style={{ marginLeft: 4 }}
          />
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
    marginBottom: 8,
  },
  badgeWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  dateText: {
    fontSize: 12,
  },
  titleText: {
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 4,
  },
  descText: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 12,
  },
  actionsRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  actionButtonText: {
    fontSize: 13,
    fontWeight: "600",
  },
});
