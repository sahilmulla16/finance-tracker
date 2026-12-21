import React from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useColors } from "@/hooks/useColors";
import { money } from "@/utils/format";
import { Currency } from "@/context/FinanceContext";
import { fontSize, fontWeight, radius, spacing } from "@/constants/tokens";
import { CategoryVisual } from "./CategoryVisual";

function getDaysLeft(
  targetDate?: string,
): { days: number; text: string; isPast: boolean } | null {
  if (!targetDate) return null;
  const target = new Date(targetDate);
  if (isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  const diffTime = target.getTime() - today.getTime();
  const days = Math.round(diffTime / (1000 * 60 * 60 * 24));
  if (days < 0) {
    return {
      days,
      text: `${Math.abs(days)} ${Math.abs(days) === 1 ? "day" : "days"} past`,
      isPast: true,
    };
  }
  if (days === 0) {
    return { days: 0, text: "Due today", isPast: false };
  }
  return {
    days,
    text: `${days} ${days === 1 ? "day" : "days"}`,
    isPast: false,
  };
}

export type CategoryProgressCardProps = {
  title: string;
  amount: number;
  targetOrLimit: number;
  color: string;
  iconName?: string;
  imageUrl?: string;
  targetDate?: string;
  isGoal?: boolean;
  currency?: Currency;
  onPress?: () => void;
  onLongPress?: () => void;
  onAddPress?: () => void;
  onEditPress?: () => void;
  width?: number;
};

export function CategoryProgressCard({
  title,
  amount,
  targetOrLimit,
  color,
  iconName,
  imageUrl,
  targetDate,
  isGoal = false,
  currency = "INR",
  onPress,
  onLongPress,
  onAddPress,
  onEditPress,
  width = 170,
}: CategoryProgressCardProps) {
  const colors = useColors();
  const isDark = colors.isDark;
  const effectiveColor = isGoal ? colors.primary : color;

  // Percentage calculation
  const percentage =
    targetOrLimit > 0
      ? Math.min(100, Math.round((amount / targetOrLimit) * 100))
      : 0;

  // ─── Goal Card Variant (Home Screen Widget) ────────────────
  if (isGoal) {
    const ringSize = 44;
    const strokeWidth = 3.5;
    const radiusVal = (ringSize - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radiusVal;
    const strokeDashoffset =
      circumference -
      (Math.max(0, Math.min(percentage, 100)) / 100) * circumference;

    const daysLeftInfo = getDaysLeft(targetDate);
    const pillColor = daysLeftInfo?.isPast
      ? "#EF4444"
      : daysLeftInfo && daysLeftInfo.days < 30
        ? "#F59E0B"
        : colors.primary;
    const pillBg = daysLeftInfo?.isPast
      ? "rgba(239, 68, 68, 0.20)"
      : daysLeftInfo && daysLeftInfo.days < 30
        ? "rgba(245, 158, 11, 0.20)"
        : isDark
          ? `${colors.primary}25`
          : `${colors.primary}18`;

    return (
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        style={({ pressed }) => [
          styles.goalCard,
          {
            width,
            backgroundColor: colors.surface,
            borderColor: isDark
              ? "rgba(255, 255, 255, 0.08)"
              : "rgba(0, 0, 0, 0.06)",
            opacity: pressed ? 0.94 : 1,
            transform: [{ scale: pressed ? 0.985 : 1 }],
          },
        ]}
      >
        {/* Top Row: Large Artwork on Left + Circular Progress on Right */}
        <View style={styles.goalTopRow}>
          {/* Left: Artwork without container, sits directly on gradient surface */}
          <View style={styles.goalArtworkContainer}>
            {imageUrl ? (
              <Image
                source={{ uri: imageUrl }}
                style={styles.goalArtworkImage}
                resizeMode="cover"
              />
            ) : (
              <CategoryVisual
                categoryName={iconName || title}
                size={58}
              />
            )}
          </View>

          {/* Right: Circular Progress Ring with centered percentage */}
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onAddPress?.();
            }}
            hitSlop={8}
            style={styles.goalRingWrapper}
            accessibilityRole="button"
            accessibilityLabel={`Add funds to ${title}, currently ${percentage}%`}
          >
            <Svg
              width={ringSize}
              height={ringSize}
              style={{ transform: [{ rotate: "-90deg" }] }}
            >
              <Circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={radiusVal}
                stroke={
                  isDark
                    ? "rgba(255, 255, 255, 0.12)"
                    : "rgba(0, 0, 0, 0.08)"
                }
                strokeWidth={strokeWidth}
                fill="none"
              />
              <Circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={radiusVal}
                stroke={colors.primary}
                strokeWidth={strokeWidth}
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                fill="none"
              />
            </Svg>
            <View style={styles.goalRingCenter}>
              <Text
                style={[
                  styles.goalRingPctText,
                  { color: colors.fg },
                ]}
              >
                {percentage}%
              </Text>
            </View>
          </Pressable>
        </View>

        {/* Goal Name */}
        <Text
          style={[styles.goalTitleText, { color: colors.fg }]}
          numberOfLines={1}
        >
          {title}
        </Text>

        {/* Saved Amount (Large Primary Financial Value) */}
        <Text
          style={[styles.goalSavedAmountText, { color: colors.fg }]}
          numberOfLines={1}
        >
          {money(amount, currency)}
        </Text>

        {/* Target Amount & Remaining Days Row */}
        <View style={styles.goalTargetDaysRow}>
          <Text
            style={[styles.goalTargetText, { color: colors.fgMuted }]}
            numberOfLines={1}
          >
            of {money(targetOrLimit, currency)}
          </Text>

          {daysLeftInfo && (
            <View
              style={[
                styles.goalDaysPill,
                { backgroundColor: pillBg },
              ]}
            >
              <Feather name="clock" size={10.5} color={pillColor} />
              <Text
                style={[
                  styles.goalDaysPillText,
                  { color: pillColor },
                ]}
              >
                {daysLeftInfo.text}
              </Text>
            </View>
          )}
        </View>

        {/* Bottom Horizontal Progress Bar */}
        <View
          style={[
            styles.goalBottomTrack,
            {
              backgroundColor: isDark
                ? "rgba(255, 255, 255, 0.12)"
                : "rgba(0, 0, 0, 0.08)",
            },
          ]}
        >
          <View
            style={[
              styles.goalBottomFill,
              {
                width: `${percentage}%`,
                backgroundColor: colors.primary,
              },
            ]}
          />
        </View>
      </Pressable>
    );
  }

  // ─── Budget / Non-Goal Variant ──────────────────────────────
  const ringSize = 48;
  const strokeWidth = 3.2;
  const radiusVal = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radiusVal;
  const strokeDashoffset =
    circumference -
    (Math.max(0, Math.min(percentage, 100)) / 100) * circumference;
  const remaining = Math.max(0, targetOrLimit - amount);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          width,
          backgroundColor: colors.surface,
          borderColor: colors.border,
          opacity: pressed ? 0.92 : 1,
        },
      ]}
    >
      {/* Top Row */}
      <View style={styles.topRow}>
        <View style={styles.ringWrapper}>
          <View
            style={[
              styles.glowAura,
              {
                backgroundColor: effectiveColor,
                shadowColor: effectiveColor,
              },
            ]}
          />
          <Svg
            width={ringSize}
            height={ringSize}
            style={{ transform: [{ rotate: "-90deg" }] }}
          >
            <Circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={radiusVal}
              stroke={
                isDark
                  ? "rgba(255, 255, 255, 0.08)"
                  : "rgba(0, 0, 0, 0.08)"
              }
              strokeWidth={strokeWidth}
              fill="none"
            />
            <Circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={radiusVal}
              stroke={effectiveColor}
              strokeWidth={strokeWidth}
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="none"
            />
          </Svg>
          <View style={styles.innerBadge}>
            <CategoryVisual
              categoryName={title}
              iconName={iconName}
              size={30}
              style={{ borderRadius: 15, overflow: "hidden" }}
            />
          </View>
        </View>

        <View style={styles.topRightCol}>
          {onEditPress && (
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                onEditPress();
              }}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={`Edit ${title} budget`}
              style={({ pressed }) => [
                styles.editMenuBtn,
                { opacity: pressed ? 0.55 : 1 },
              ]}
            >
              <Feather name="more-vertical" size={16} color={colors.fgMuted} />
            </Pressable>
          )}
          {onAddPress && (
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                onAddPress();
              }}
              hitSlop={8}
              style={[
                styles.quickAddBtn,
                {
                  backgroundColor: `${effectiveColor}24`,
                  borderColor: `${effectiveColor}40`,
                },
              ]}
            >
              <Feather name="plus" size={15} color={effectiveColor} />
            </Pressable>
          )}
        </View>
      </View>

      {/* Name / Category Title */}
      <Text style={[styles.title, { color: colors.fg }]} numberOfLines={1}>
        {title}
      </Text>

      {/* Bottom Section */}
      <View style={styles.bottomSection}>
        <View style={styles.amountTextContainer}>
          <Text
            style={[styles.mainAmount, { color: colors.fg }]}
            numberOfLines={1}
          >
            {money(amount, currency)}
          </Text>
          <Text
            style={[styles.subAmount, { color: colors.fgMuted }]}
            numberOfLines={1}
          >
            {amount > targetOrLimit && targetOrLimit > 0
              ? `/ ${money(amount - targetOrLimit, currency)} over`
              : `/ ${money(remaining, currency)} left`}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    padding: spacing[4],
    borderWidth: 1,
    minHeight: 168,
    justifyContent: "space-between",
    overflow: "hidden",
    position: "relative",
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  ringWrapper: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  glowAura: {
    position: "absolute",
    width: 32,
    height: 32,
    borderRadius: 16,
    opacity: 0.35,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 10,
    elevation: 8,
  },
  innerBadge: {
    position: "absolute",
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  quickAddBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  topRightCol: {
    alignItems: "flex-end",
    gap: 6,
  },
  editMenuBtn: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    marginRight: -4,
    marginTop: -2,
  },
  countdownBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3.5,
    borderRadius: radius.full,
    borderWidth: 1,
    alignSelf: "flex-end",
  },
  countdownBadgeNumber: {
    fontSize: 11,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
    lineHeight: 14,
  },
  title: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    marginTop: spacing[3],
    marginBottom: spacing[2],
  },
  bottomSection: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: spacing[2],
  },
  amountTextContainer: {
    flex: 1,
    gap: 2,
  },
  mainAmount: {
    fontSize: 17,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  subAmount: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  goalCard: {
    borderRadius: 24,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 13,
    borderWidth: 1,
    minHeight: 206,
    justifyContent: "space-between",
    overflow: "hidden",
    position: "relative",
  },
  goalTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    height: 74,
  },
  goalArtworkContainer: {
    width: 78,
    height: 74,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 14,
    overflow: "hidden",
  },
  goalArtworkImage: {
    width: "100%",
    height: "100%",
    borderRadius: 14,
  },
  goalRingWrapper: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  goalRingCenter: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  goalRingPctText: {
    fontSize: 13,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  goalTitleText: {
    fontSize: 15,
    fontWeight: fontWeight.semibold,
    marginTop: 8,
  },
  goalSavedAmountText: {
    fontSize: 21,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
    letterSpacing: -0.4,
    marginTop: 2,
  },
  goalTargetDaysRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 2,
  },
  goalTargetText: {
    fontSize: 12,
    fontWeight: fontWeight.regular,
    flex: 1,
  },
  goalDaysPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3.5,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: radius.full,
    alignSelf: "center",
  },
  goalDaysPillText: {
    fontSize: 11,
    fontWeight: fontWeight.semibold,
    lineHeight: 14,
  },
  goalBottomTrack: {
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
    marginTop: 10,
    width: "100%",
  },
  goalBottomFill: {
    height: "100%",
    borderRadius: 3,
  },
});
