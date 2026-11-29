import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { fontSize, fontWeight, radius, spacing } from "@/constants/tokens";
import { haptics } from "@/utils/haptics";

export interface MoneyArchitectRecommendationCardProps {
  kind: "intro" | "monthly_review";
  trackingDays?: number;
  reviewSummary?: string;
  onBuildOrReview: () => void;
  onMaybeLater: () => void;
  onDismiss?: () => void;
}

const PILLARS = [
  { key: "burn", label: "Burn", icon: "flame" as const },
  { key: "runway", label: "Runway", icon: "shield" as const },
  { key: "build", label: "Build", icon: "trending-up" as const },
  { key: "play", label: "Play", icon: "smile" as const },
];

export const MoneyArchitectRecommendationCard: React.FC<
  MoneyArchitectRecommendationCardProps
> = ({
  kind,
  trackingDays,
  reviewSummary,
  onBuildOrReview,
  onMaybeLater,
  onDismiss,
}) => {
  const colors = useColors();
  const isDark = colors.isDark;
  const isReview = kind === "monthly_review";

  const title = isReview
    ? "Time for your Monthly Money Architecture Review."
    : "Let's build your Money Architecture.";

  const subtitle = isReview
    ? reviewSummary ||
      "A month of new activity is in. Revisit your Burn, Runway, Build, and Play targets to keep your plan aligned."
    : `Zeno has learned from ${trackingDays && trackingDays >= 30 ? `${trackingDays} days of` : "your recent"} spending and income patterns. Organize your finances into four clear pillars:`;

  const primaryCtaLabel = isReview
    ? "Review My Money Architecture"
    : "Build My Money Architecture";

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: isDark
            ? "rgba(183, 255, 99, 0.25)"
            : "rgba(16, 185, 129, 0.25)",
        },
      ]}
    >
      <View style={styles.headerRow}>
        <View
          style={[
            styles.badge,
            {
              backgroundColor: isDark
                ? "rgba(183, 255, 99, 0.12)"
                : "rgba(16, 185, 129, 0.1)",
            },
          ]}
        >
          <Feather
            name="layers"
            size={12}
            color={isDark ? "#B7FF63" : "#059669"}
          />
          <Text
            style={[
              styles.badgeText,
              { color: isDark ? "#B7FF63" : "#059669" },
            ]}
          >
            {isReview ? "MONTHLY REVIEW" : "MONEY ARCHITECT"}
          </Text>
        </View>
        {!isReview && onDismiss ? (
          <Pressable
            onPress={() => {
              void haptics.low();
              onDismiss();
            }}
            hitSlop={10}
            accessibilityLabel="Dismiss Money Architecture recommendation"
          >
            <Feather name="x" size={16} color={colors.fgMuted} />
          </Pressable>
        ) : null}
      </View>

      <Text style={[styles.title, { color: colors.fg }]}>{title}</Text>
      <Text style={[styles.subtitle, { color: colors.fgMuted }]}>
        {subtitle}
      </Text>

      <View style={styles.pillarsRow}>
        {PILLARS.map((pillar) => (
          <View
            key={pillar.key}
            style={[
              styles.pillarChip,
              {
                backgroundColor: isDark ? colors.surfaceRecessed : "#F8FAFC",
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.pillarLabel, { color: colors.fg }]}>
              {pillar.label}
            </Text>
          </View>
        ))}
      </View>

      <Pressable
        onPress={() => {
          void haptics.selection();
          onBuildOrReview();
        }}
        style={({ pressed }) => [
          styles.primaryBtn,
          {
            backgroundColor: isDark ? "#B7FF63" : "#0F1E36",
            opacity: pressed ? 0.88 : 1,
          },
        ]}
      >
        <Text
          style={[
            styles.primaryBtnText,
            { color: isDark ? "#0D1117" : "#FFFFFF" },
          ]}
        >
          {primaryCtaLabel}
        </Text>
        <Feather
          name="arrow-right"
          size={15}
          color={isDark ? "#0D1117" : "#FFFFFF"}
        />
      </Pressable>

      <View style={styles.secondaryRow}>
        <Pressable
          onPress={() => {
            void haptics.low();
            onMaybeLater();
          }}
          style={({ pressed }) => [
            styles.secondaryBtn,
            {
              backgroundColor: isDark ? colors.surfaceRecessed : "#F1F5F9",
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <Text style={[styles.secondaryBtnText, { color: colors.fgMuted }]}>
            Maybe Later
          </Text>
        </Pressable>

        {!isReview && onDismiss ? (
          <Pressable
            onPress={() => {
              void haptics.low();
              onDismiss();
            }}
            style={({ pressed }) => [
              styles.secondaryBtn,
              {
                backgroundColor: "transparent",
                borderWidth: 1,
                borderColor: colors.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Text style={[styles.secondaryBtnText, { color: colors.fgMuted }]}>
              Dismiss
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing[4],
    marginTop: spacing[2],
    marginBottom: spacing[3],
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing[2],
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.8,
  },
  title: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    lineHeight: 22,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: fontSize.sm,
    lineHeight: 19,
    marginBottom: spacing[3],
  },
  pillarsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: spacing[3],
  },
  pillarChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  pillarLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: spacing[3],
    borderRadius: radius.lg,
    marginBottom: spacing[2],
  },
  primaryBtnText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
  secondaryRow: {
    flexDirection: "row",
    gap: 8,
  },
  secondaryBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 9,
    borderRadius: radius.md,
  },
  secondaryBtnText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
});
