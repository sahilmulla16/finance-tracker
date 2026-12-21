import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { fontSize, fontWeight, radius, spacing } from "@/constants/tokens";
import { useColors } from "@/hooks/useColors";
import { currencySymbol } from "@/utils/format";
import type { Currency } from "@/context/FinanceContext";
import { hexWithAlpha } from "./onboardingTheme";

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

export function NotificationPreviewStage({
  currency,
  active,
}: {
  currency: Currency;
  active: boolean;
}) {
  const colors = useColors();
  const isDark = colors.isDark;
  const reducedMotion = Boolean(useReducedMotion());
  const accent = colors.primary;
  const sym = currencySymbol(currency);

  const p1 = useSharedValue(reducedMotion ? 1 : 0);
  const p2 = useSharedValue(reducedMotion ? 1 : 0);
  const p3 = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) {
      p1.set(1);
      p2.set(1);
      p3.set(1);
      return;
    }

    if (!active) {
      cancelAnimation(p1);
      cancelAnimation(p2);
      cancelAnimation(p3);
      return;
    }

    p1.set(0.35);
    p2.set(0);
    p3.set(0);
    p1.set(withTiming(1, { duration: 240, easing: EASE_OUT }));
    p2.set(withDelay(140, withTiming(1, { duration: 260, easing: EASE_OUT })));
    p3.set(withDelay(260, withTiming(1, { duration: 260, easing: EASE_OUT })));

    return () => {
      cancelAnimation(p1);
      cancelAnimation(p2);
      cancelAnimation(p3);
    };
  }, [active, reducedMotion, p1, p2, p3]);

  const s1 = useAnimatedStyle(() => ({
    opacity: p1.get(),
    transform: [{ translateY: reducedMotion ? 0 : (1 - p1.get()) * 10 }],
  }));
  const s2 = useAnimatedStyle(() => ({
    opacity: p2.get(),
    transform: [{ translateY: reducedMotion ? 0 : (1 - p2.get()) * 10 }],
  }));
  const s3 = useAnimatedStyle(() => ({
    opacity: p3.get(),
    transform: [{ translateY: reducedMotion ? 0 : (1 - p3.get()) * 10 }],
  }));

  const frontBg = isDark
    ? "rgba(23, 26, 24, 0.90)"
    : "rgba(255, 255, 255, 0.94)";
  const midBg = isDark
    ? "rgba(23, 26, 24, 0.78)"
    : "rgba(255, 255, 255, 0.84)";
  const backBg = isDark
    ? "rgba(23, 26, 24, 0.66)"
    : "rgba(255, 255, 255, 0.72)";
  const borderCol = isDark
    ? "rgba(255, 255, 255, 0.10)"
    : hexWithAlpha(accent, 0.12);

  return (
    <View style={styles.container}>
      <View style={styles.cards}>
        <Animated.View
          style={[
            styles.card,
            { backgroundColor: frontBg, borderColor: borderCol },
            s1,
          ]}
        >
          <View
            style={[
              styles.iconPill,
              { backgroundColor: "rgba(245, 158, 11, 0.16)" },
            ]}
          >
            <Feather name="alert-circle" size={16} color="#F59E0B" />
          </View>
          <View style={styles.cardBody}>
            <Text style={[styles.cardTitle, { color: colors.fg }]}>
              Budget Alert
            </Text>
            <Text style={[styles.cardValue, { color: colors.fgMuted }]}>
              75% of budget used
            </Text>
          </View>
        </Animated.View>

        <Animated.View
          style={[
            styles.card,
            { backgroundColor: midBg, borderColor: borderCol },
            s2,
          ]}
        >
          <View
            style={[
              styles.iconPill,
              { backgroundColor: hexWithAlpha(accent, 0.14) },
            ]}
          >
            <Feather name="calendar" size={16} color={accent} />
          </View>
          <View style={styles.cardBody}>
            <Text style={[styles.cardTitle, { color: colors.fg }]}>
              Upcoming Bill
            </Text>
            <Text style={[styles.cardValue, { color: colors.fgMuted }]}>
              Due tomorrow
            </Text>
          </View>
        </Animated.View>

        <Animated.View
          style={[
            styles.card,
            { backgroundColor: backBg, borderColor: borderCol },
            s3,
          ]}
        >
          <View
            style={[
              styles.iconPill,
              { backgroundColor: "rgba(16, 185, 129, 0.15)" },
            ]}
          >
            <Feather name="check-circle" size={16} color="#10B981" />
          </View>
          <View style={styles.cardBody}>
            <Text style={[styles.cardTitle, { color: colors.fg }]}>
              Expense Recorded
            </Text>
            <Text style={[styles.cardValue, { color: colors.fgMuted }]}>
              {sym}250
            </Text>
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    alignItems: "center",
  },
  cards: {
    width: "100%",
    gap: spacing[3],
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[4],
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  iconPill: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  cardBody: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
  },
  cardValue: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    fontVariant: ["tabular-nums"],
  },
});
