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
import { MascotGuide } from "@/components/MascotGuide";
import { currencySymbol } from "@/utils/format";
import type { Currency } from "@/context/FinanceContext";
import type { OnboardingGoalId } from "@/services/onboardingPersonalization";

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

export interface PersonalizedPreviewStageProps {
  goal?: OnboardingGoalId;
  challenge?: string;
  currency: Currency;
  active: boolean;
}

export function PersonalizedPreviewStage({
  goal = "track_spending",
  challenge,
  currency,
  active,
}: PersonalizedPreviewStageProps) {
  const colors = useColors();
  const isDark = colors.isDark;
  const reducedMotion = Boolean(useReducedMotion());
  const sym = currencySymbol(currency);
  const accent = colors.primary;

  const stage1 = useSharedValue(reducedMotion ? 1 : 0);
  const stage2 = useSharedValue(reducedMotion ? 1 : 0);
  const stage3 = useSharedValue(reducedMotion ? 1 : 0);
  const barProgress = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) {
      stage1.set(1);
      stage2.set(1);
      stage3.set(1);
      barProgress.set(1);
      return;
    }

    if (!active) {
      cancelAnimation(stage1);
      cancelAnimation(stage2);
      cancelAnimation(stage3);
      cancelAnimation(barProgress);
      stage1.set(0);
      stage2.set(0);
      stage3.set(0);
      barProgress.set(0);
      return;
    }

    stage1.set(0);
    stage2.set(0);
    stage3.set(0);
    barProgress.set(0);

    stage1.set(withDelay(80, withTiming(1, { duration: 280, easing: EASE_OUT })));
    stage2.set(withDelay(340, withTiming(1, { duration: 300, easing: EASE_OUT })));
    stage3.set(withDelay(620, withTiming(1, { duration: 300, easing: EASE_OUT })));
    barProgress.set(
      withDelay(380, withTiming(1, { duration: 550, easing: EASE_OUT })),
    );

    return () => {
      cancelAnimation(stage1);
      cancelAnimation(stage2);
      cancelAnimation(stage3);
      cancelAnimation(barProgress);
    };
  }, [active, goal, challenge, reducedMotion, stage1, stage2, stage3, barProgress]);

  const s1Style = useAnimatedStyle(() => ({
    opacity: stage1.get(),
    transform: [{ translateY: reducedMotion ? 0 : (1 - stage1.get()) * 10 }],
  }));
  const s2Style = useAnimatedStyle(() => ({
    opacity: stage2.get(),
    transform: [{ translateY: reducedMotion ? 0 : (1 - stage2.get()) * 10 }],
  }));
  const s3Style = useAnimatedStyle(() => ({
    opacity: stage3.get(),
    transform: [{ translateY: reducedMotion ? 0 : (1 - stage3.get()) * 10 }],
  }));

  const budgetBarStyle = useAnimatedStyle(() => ({
    width: `${Math.round(barProgress.get() * 75)}%`,
  }));
  const savingsBarStyle = useAnimatedStyle(() => ({
    width: `${Math.round(barProgress.get() * 50)}%`,
  }));
  const chartBarHighlightStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: 0.35 + barProgress.get() * 0.65 }],
  }));

  const surfaceBg = isDark
    ? "rgba(23, 26, 24, 0.86)"
    : "rgba(255, 255, 255, 0.90)";
  const surfaceBorder = isDark
    ? "rgba(255, 255, 255, 0.10)"
    : "rgba(16, 28, 61, 0.09)";

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.exampleTag,
          {
            backgroundColor: isDark
              ? "rgba(255,255,255,0.08)"
              : "rgba(16,28,61,0.07)",
          },
        ]}
      >
        <Text style={[styles.exampleTagText, { color: colors.fgMuted }]}>
          Example Data
        </Text>
      </View>

      {goal === "track_spending" && (
        <View style={styles.stack}>
          {/* Stage 1: Payment notification */}
          <Animated.View
            style={[
              styles.card,
              { backgroundColor: surfaceBg, borderColor: surfaceBorder },
              s1Style,
            ]}
          >
            <View style={styles.rowBetween}>
              <View style={styles.rowLeft}>
                <View
                  style={[
                    styles.iconPill,
                    { backgroundColor: `${accent}20` },
                  ]}
                >
                  <Feather
                    name={
                      challenge === "forget_track" ? "zap" : "smartphone"
                    }
                    size={15}
                    color={accent}
                  />
                </View>
                <Text style={[styles.primaryText, { color: colors.fg }]}>
                  {challenge === "forget_track"
                    ? `Quick Add · ${sym}250`
                    : `${sym}250 paid for coffee`}
                </Text>
              </View>
              <View
                style={[
                  styles.amountHighlight,
                  { backgroundColor: `${accent}22` },
                ]}
              >
                <Text style={[styles.highlightTxt, { color: accent }]}>
                  {sym}250
                </Text>
              </View>
            </View>
          </Animated.View>

          {/* Stage 2: Categorized expense + checkmark */}
          <Animated.View
            style={[
              styles.card,
              { backgroundColor: surfaceBg, borderColor: surfaceBorder },
              s2Style,
            ]}
          >
            <View style={styles.rowBetween}>
              <View style={styles.rowLeft}>
                <View
                  style={[
                    styles.iconPill,
                    { backgroundColor: "rgba(245, 158, 11, 0.16)" },
                  ]}
                >
                  <Feather name="coffee" size={15} color="#F59E0B" />
                </View>
                <View>
                  <Text style={[styles.primaryText, { color: colors.fg }]}>
                    Coffee
                  </Text>
                  <Text style={[styles.metaText, { color: colors.fgMuted }]}>
                    Food & Drinks
                  </Text>
                </View>
              </View>
              <View style={styles.rowRight}>
                <Text style={[styles.amountText, { color: colors.fg }]}>
                  {sym}250
                </Text>
                <View style={[styles.checkCircle, { backgroundColor: accent }]}>
                  <Feather
                    name="check"
                    size={11}
                    color={isDark ? "#090B0A" : "#FFFFFF"}
                  />
                </View>
              </View>
            </View>
          </Animated.View>

          {/* Stage 3: Compact Spending Chart */}
          <Animated.View
            style={[
              styles.card,
              { backgroundColor: surfaceBg, borderColor: surfaceBorder },
              s3Style,
            ]}
          >
            <View style={styles.chartHeader}>
              <Text style={[styles.metaText, { color: colors.fgMuted }]}>
                {challenge === "unknown_spend" ||
                challenge === "spend_surprises"
                  ? "Spending Insights"
                  : "Weekly Trend"}
              </Text>
              <Text style={[styles.metaText, { color: accent }]}>
                +{sym}250
              </Text>
            </View>
            <View style={styles.miniChart}>
              <View
                style={[
                  styles.chartBar,
                  {
                    height: 22,
                    backgroundColor: isDark
                      ? "rgba(255,255,255,0.16)"
                      : "rgba(16,28,61,0.14)",
                  },
                ]}
              />
              <View
                style={[
                  styles.chartBar,
                  {
                    height: 34,
                    backgroundColor: isDark
                      ? "rgba(255,255,255,0.16)"
                      : "rgba(16,28,61,0.14)",
                  },
                ]}
              />
              <View
                style={[
                  styles.chartBar,
                  {
                    height: 26,
                    backgroundColor: isDark
                      ? "rgba(255,255,255,0.16)"
                      : "rgba(16,28,61,0.14)",
                  },
                ]}
              />
              <Animated.View
                style={[
                  styles.chartBar,
                  {
                    height: 44,
                    backgroundColor: accent,
                    transformOrigin: "bottom",
                  },
                  chartBarHighlightStyle,
                ]}
              />
            </View>
          </Animated.View>
        </View>
      )}

      {goal === "control_spending" && (
        <View style={styles.stack}>
          <Animated.View
            style={[
              styles.card,
              { backgroundColor: surfaceBg, borderColor: surfaceBorder },
              s1Style,
            ]}
          >
            <View style={styles.rowBetween}>
              <Text style={[styles.primaryText, { color: colors.fg }]}>
                Monthly Budget
              </Text>
              <Text style={[styles.amountText, { color: accent }]}>75%</Text>
            </View>
            <Text style={[styles.bigDemoValue, { color: colors.fg }]}>
              {sym}18,750{" "}
              <Text style={{ color: colors.fgMuted, fontSize: 15 }}>
                / {sym}25,000
              </Text>
            </Text>
            <View
              style={[
                styles.progressTrack,
                {
                  backgroundColor: isDark
                    ? "rgba(255,255,255,0.10)"
                    : "rgba(16,28,61,0.08)",
                },
              ]}
            >
              <Animated.View
                style={[
                  styles.progressFill,
                  { backgroundColor: accent },
                  budgetBarStyle,
                ]}
              />
            </View>
          </Animated.View>

          <Animated.View
            style={[
              styles.card,
              { backgroundColor: surfaceBg, borderColor: surfaceBorder },
              s3Style,
            ]}
          >
            <View style={styles.rowLeft}>
              <MascotGuide mascot="thinking" size={38} floating={false} glow={false} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.primaryText, { color: colors.fg }]}>
                  Zeno Moment
                </Text>
                <Text style={[styles.metaText, { color: colors.fgMuted }]}>
                  75% of monthly budget reached
                </Text>
              </View>
            </View>
          </Animated.View>
        </View>
      )}

      {goal === "save_money" && (
        <View style={styles.stack}>
          <Animated.View
            style={[
              styles.card,
              { backgroundColor: surfaceBg, borderColor: surfaceBorder },
              s1Style,
            ]}
          >
            <View style={styles.rowBetween}>
              <View style={styles.rowLeft}>
                <View
                  style={[
                    styles.iconPill,
                    { backgroundColor: `${accent}20` },
                  ]}
                >
                  <Feather name="target" size={16} color={accent} />
                </View>
                <Text style={[styles.primaryText, { color: colors.fg }]}>
                  New Laptop
                </Text>
              </View>
              <Text style={[styles.amountText, { color: accent }]}>50%</Text>
            </View>
            <Text style={[styles.bigDemoValue, { color: colors.fg }]}>
              {sym}25,000{" "}
              <Text style={{ color: colors.fgMuted, fontSize: 15 }}>
                / {sym}50,000
              </Text>
            </Text>
            <View
              style={[
                styles.progressTrack,
                {
                  backgroundColor: isDark
                    ? "rgba(255,255,255,0.10)"
                    : "rgba(16,28,61,0.08)",
                },
              ]}
            >
              <Animated.View
                style={[
                  styles.progressFill,
                  { backgroundColor: accent },
                  savingsBarStyle,
                ]}
              />
            </View>
          </Animated.View>
        </View>
      )}

      {goal === "manage_bills" && (
        <View style={styles.stack}>
          <Animated.View
            style={[
              styles.card,
              { backgroundColor: surfaceBg, borderColor: surfaceBorder },
              s1Style,
            ]}
          >
            <View style={styles.rowBetween}>
              <View style={styles.rowLeft}>
                <View
                  style={[
                    styles.iconPill,
                    { backgroundColor: "rgba(239, 68, 68, 0.16)" },
                  ]}
                >
                  <Feather name="repeat" size={15} color="#EF4444" />
                </View>
                <View>
                  <Text style={[styles.primaryText, { color: colors.fg }]}>
                    Netflix
                  </Text>
                  <Text style={[styles.metaText, { color: "#F59E0B" }]}>
                    Due tomorrow
                  </Text>
                </View>
              </View>
              <Text style={[styles.amountText, { color: colors.fg }]}>
                {sym}649
              </Text>
            </View>
          </Animated.View>

          <Animated.View
            style={[
              styles.card,
              { backgroundColor: surfaceBg, borderColor: surfaceBorder },
              s2Style,
            ]}
          >
            <View style={styles.rowBetween}>
              <View style={styles.rowLeft}>
                <View
                  style={[
                    styles.iconPill,
                    { backgroundColor: `${accent}20` },
                  ]}
                >
                  <Feather name="bell" size={15} color={accent} />
                </View>
                <Text style={[styles.primaryText, { color: colors.fg }]}>
                  Upcoming Bill Reminder
                </Text>
              </View>
              <Feather name="check" size={16} color={accent} />
            </View>
          </Animated.View>
        </View>
      )}

      {goal === "explore" && (
        <View style={styles.stack}>
          <Animated.View
            style={[
              styles.card,
              { backgroundColor: surfaceBg, borderColor: surfaceBorder },
              s1Style,
            ]}
          >
            <View style={styles.rowBetween}>
              <View style={styles.rowLeft}>
                <View
                  style={[
                    styles.iconPill,
                    { backgroundColor: `${accent}20` },
                  ]}
                >
                  <Feather name="shopping-bag" size={15} color={accent} />
                </View>
                <View>
                  <Text style={[styles.primaryText, { color: colors.fg }]}>
                    Groceries
                  </Text>
                  <Text style={[styles.metaText, { color: colors.fgMuted }]}>
                    Today
                  </Text>
                </View>
              </View>
              <Text style={[styles.amountText, { color: colors.fg }]}>
                {sym}480
              </Text>
            </View>
          </Animated.View>

          <Animated.View
            style={[
              styles.card,
              { backgroundColor: surfaceBg, borderColor: surfaceBorder },
              s2Style,
            ]}
          >
            <View style={styles.rowBetween}>
              <Text style={[styles.primaryText, { color: colors.fg }]}>
                Monthly Spending
              </Text>
              <Text style={[styles.amountText, { color: accent }]}>
                {sym}12,480
              </Text>
            </View>
          </Animated.View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    alignItems: "center",
    gap: spacing[3],
  },
  exampleTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  exampleTagText: {
    fontSize: 11,
    fontWeight: fontWeight.semibold,
    letterSpacing: 0.3,
  },
  stack: {
    width: "100%",
    gap: spacing[3],
  },
  card: {
    width: "100%",
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing[4],
    gap: spacing[2],
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  rowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    flex: 1,
  },
  rowRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
  },
  iconPill: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
  },
  metaText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  amountText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  amountHighlight: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  highlightTxt: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  checkCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  chartHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  miniChart: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    height: 48,
    paddingTop: spacing[1],
    gap: spacing[2],
  },
  chartBar: {
    flex: 1,
    borderRadius: 6,
  },
  bigDemoValue: {
    fontSize: 24,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
    marginTop: 2,
  },
  progressTrack: {
    width: "100%",
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
    marginTop: spacing[1],
  },
  progressFill: {
    height: "100%",
    borderRadius: 4,
  },
});
