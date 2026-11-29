import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Dimensions,
  Animated,
} from "react-native";
import { Image as ExpoImage } from "expo-image";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { spacing, radius } from "@/constants/tokens";
import { AnimatedOnboardingHeadline } from "@/components/onboarding/AnimatedOnboardingHeadline";
import { useColors } from "@/hooks/useColors";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

interface SpendingInsightsOnboardingStepProps {
  onContinue: () => void;
  active?: boolean;
}

// 7 days of the week bar chart data (scaled down for sleek compact appearance)
const WEEK_BARS = [
  { day: "M", height: 22, highlight: false },
  { day: "T", height: 32, highlight: false },
  { day: "W", height: 50, highlight: true }, // Peak day
  { day: "T", height: 26, highlight: false },
  { day: "F", height: 40, highlight: false },
  { day: "S", height: 54, highlight: true }, // Weekend peak
  { day: "S", height: 28, highlight: false },
];

/**
 * Screen 6 of 9: Spending Insights
 * Headline: "Know where your money goes."
 * Supporting text: "Understand your spending with simple, useful insights."
 * Component: Sleek, compact floating financial insights card with scaled dimensions
 * Primary CTA: "Continue" (With extra bottom padding below button)
 */
export function SpendingInsightsOnboardingStep({
  onContinue,
  active = true,
}: SpendingInsightsOnboardingStepProps) {
  const colors = useColors();
  const isDark = colors.isDark;
  const accentColor = isDark ? "#3DDC97" : colors.primary;

  // State to force GIF animation restart/replay on entrance
  const [replayCount, setReplayCount] = useState(0);

  // Staggered Entrance Animations:
  // 1. Insights card fades & slides up into view
  // 2. Chart bars reveal from left to right
  // 3. Total amount becomes visible
  const cardOpacity = useRef(new Animated.Value(0)).current;
  const cardTranslateY = useRef(new Animated.Value(14)).current;
  const amountOpacity = useRef(new Animated.Value(0)).current;
  const amountScale = useRef(new Animated.Value(0.95)).current;

  // 7 individual bar height animations for left-to-right reveal
  const barAnims = useRef(WEEK_BARS.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    // Restart animated GIF on screen entrance
    setReplayCount((c) => c + 1);

    // 1. Card entrance
    Animated.parallel([
      Animated.timing(cardOpacity, {
        toValue: 1,
        duration: 360,
        useNativeDriver: true,
      }),
      Animated.spring(cardTranslateY, {
        toValue: 0,
        tension: 65,
        friction: 11,
        useNativeDriver: true,
      }),
    ]).start();

    // 2. Amount reveal
    Animated.parallel([
      Animated.timing(amountOpacity, {
        toValue: 1,
        duration: 380,
        delay: 180,
        useNativeDriver: true,
      }),
      Animated.spring(amountScale, {
        toValue: 1,
        tension: 70,
        friction: 12,
        delay: 180,
        useNativeDriver: true,
      }),
    ]).start();

    // 3. Staggered bar reveal from left to right
    const barStaggers = barAnims.map((anim, i) =>
      Animated.timing(anim, {
        toValue: 1,
        duration: 320,
        delay: 240 + i * 45,
        useNativeDriver: false,
      }),
    );

    Animated.parallel(barStaggers).start();
  }, [cardOpacity, cardTranslateY, amountOpacity, amountScale, barAnims]);

  const handleCta = () => {
    void Haptics.selectionAsync();
    onContinue();
  };

  return (
    <View style={styles.container}>
      {/* Content Area: Card + Typography grouped to move text upward directly below component */}
      <View style={styles.contentZone}>
        {/* Illustration Zone (~270px compact card + mascot) */}
        <View style={styles.illustrationZone}>
        {/* Soft Ambient Radial Glow */}
        <View
          style={[
            styles.ambientGlow,
            {
              backgroundColor: isDark
                ? "rgba(61, 220, 151, 0.10)"
                : "rgba(16, 28, 61, 0.03)",
            },
          ]}
        />

        {/* Animated Bouncy Mascot GIF (Smaller form, continuously replaying) */}
        <Animated.View
          style={[
            styles.mascotArea,
            {
              opacity: cardOpacity,
              transform: [{ translateY: cardTranslateY }],
            },
          ]}
        >
          <ExpoImage
            key={`spending-insights-gif-${replayCount}`}
            source={require("@/assets/images/mascots/spending-insights.gif")}
            style={styles.mascotGif}
            contentFit="contain"
            autoplay={true}
            priority="high"
          />
        </Animated.View>

        {/* Minimal Floating Financial Insights Component — Sleek & Compact */}
        <Animated.View
          style={[
            styles.insightsCard,
            {
              backgroundColor: isDark ? "#121714" : "#FFFFFF",
              borderColor: isDark
                ? "rgba(255, 255, 255, 0.14)"
                : "rgba(16, 28, 61, 0.12)",
              shadowColor: isDark ? "#000" : "#101C3D",
              opacity: cardOpacity,
              transform: [{ translateY: cardTranslateY }],
            },
          ]}
        >
          {/* Top Label & Total Amount */}
          <View style={styles.cardHeader}>
            <View style={styles.headerTitleRow}>
              <View
                style={[
                  styles.sparkleDot,
                  { backgroundColor: accentColor },
                ]}
              />
              <Text
                style={[
                  styles.cardPeriodLabel,
                  { color: isDark ? "#8A9791" : "#5B6575" },
                ]}
              >
                THIS WEEK
              </Text>
            </View>

            <Animated.Text
              style={[
                styles.totalAmountText,
                {
                  color: isDark ? "#FFFFFF" : "#101C3D",
                  opacity: amountOpacity,
                  transform: [{ scale: amountScale }],
                },
              ]}
            >
              ₹7,860
            </Animated.Text>
          </View>

          {/* 7-Day Bar Chart */}
          <View style={styles.chartContainer}>
            <View style={styles.barsRow}>
              {WEEK_BARS.map((bar, index) => {
                const targetHeight = bar.height;
                const animatedHeight = barAnims[index].interpolate({
                  inputRange: [0, 1],
                  outputRange: [4, targetHeight],
                });

                return (
                  <View key={index} style={styles.barColumn}>
                    <View style={styles.barTrack}>
                      <Animated.View
                        style={[
                          styles.barFill,
                          {
                            height: animatedHeight,
                            backgroundColor: bar.highlight
                              ? accentColor
                              : isDark
                                ? "#242E28"
                                : "#DCE3EB",
                          },
                        ]}
                      />
                    </View>
                    <Text
                      style={[
                        styles.dayLabel,
                        {
                          color: bar.highlight
                            ? accentColor
                            : isDark
                              ? "#708077"
                              : "#8592A3",
                          fontWeight: bar.highlight ? "700" : "500",
                        },
                      ]}
                    >
                      {bar.day}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Divider */}
          <View
            style={[
              styles.cardDivider,
              {
                backgroundColor: isDark
                  ? "rgba(255, 255, 255, 0.08)"
                  : "rgba(16, 28, 61, 0.08)",
              },
            ]}
          />

          {/* Category Summaries (Exactly 2: Food & Dining and Shopping) */}
          <View style={styles.categoriesContainer}>
            {/* Category 1: Food & Dining */}
            <View style={styles.categoryItemRow}>
              <View style={styles.categoryLeft}>
                <View
                  style={[
                    styles.categoryIconWrap,
                    {
                      backgroundColor: isDark
                        ? "rgba(61, 220, 151, 0.16)"
                        : "rgba(16, 28, 61, 0.07)",
                    },
                  ]}
                >
                  <Feather name="coffee" size={11} color={accentColor} />
                </View>
                <Text
                  style={[
                    styles.categoryNameText,
                    { color: isDark ? "#E6ECE8" : "#1A2436" },
                  ]}
                >
                  Food & Dining
                </Text>
              </View>
              <Text
                style={[
                  styles.categoryAmountText,
                  { color: isDark ? "#FFFFFF" : "#101C3D" },
                ]}
              >
                ₹2,840
              </Text>
            </View>

            {/* Category 2: Shopping */}
            <View style={styles.categoryItemRow}>
              <View style={styles.categoryLeft}>
                <View
                  style={[
                    styles.categoryIconWrap,
                    {
                      backgroundColor: isDark
                        ? "rgba(61, 220, 151, 0.16)"
                        : "rgba(16, 28, 61, 0.07)",
                    },
                  ]}
                >
                  <Feather name="shopping-bag" size={11} color={accentColor} />
                </View>
                <Text
                  style={[
                    styles.categoryNameText,
                    { color: isDark ? "#E6ECE8" : "#1A2436" },
                  ]}
                >
                  Shopping
                </Text>
              </View>
              <Text
                style={[
                  styles.categoryAmountText,
                  { color: isDark ? "#FFFFFF" : "#101C3D" },
                ]}
              >
                ₹1,299
              </Text>
            </View>
          </View>
        </Animated.View>
      </View>

        {/* Typography Zone - shifted upward directly below card */}
        <View style={styles.textZone}>
          <AnimatedOnboardingHeadline
            text="Know where your money goes."
            description="Understand your spending with simple, useful insights."
            style={[
              styles.titleText,
              { color: isDark ? "#FFFFFF" : "#101C3D" },
            ]}
            descriptionStyle={[
              styles.subtitleText,
              { color: isDark ? "#9AA5A0" : "#5B6575" },
            ]}
            active={active}
          />
        </View>
      </View>

      {/* Bottom CTA Zone: Generous lower padding below Continue button */}
      <View style={styles.bottomCtaZone}>
        <Pressable
          onPress={handleCta}
          style={({ pressed }) => [
            styles.primaryCtaPill,
            { backgroundColor: colors.primary },
            pressed && { opacity: 0.92, transform: [{ scale: 0.98 }] },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Continue"
        >
          <Text
            style={[
              styles.primaryCtaText,
              { color: colors.onPrimary },
            ]}
          >
            Continue
          </Text>
          <Feather
            name="arrow-right"
            size={18}
            color={colors.onPrimary}
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "space-between",
  },
  contentZone: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: spacing[1],
  },
  illustrationZone: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    paddingTop: spacing[1],
    marginBottom: spacing[2],
  },
  ambientGlow: {
    position: "absolute",
    width: SCREEN_WIDTH * 0.75,
    height: 200,
    borderRadius: 100,
    alignSelf: "center",
  },
  mascotArea: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
    zIndex: 2,
  },
  mascotGif: {
    width: 92,
    height: 88,
  },
  insightsCard: {
    width: "100%",
    maxWidth: 270,
    alignSelf: "center",
    borderRadius: radius.xl,
    borderWidth: 1.2,
    paddingHorizontal: 14,
    paddingVertical: 12,
    elevation: 3,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.10,
    shadowRadius: 8,
  },
  cardHeader: {
    marginBottom: 6,
  },
  headerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginBottom: 2,
  },
  sparkleDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  cardPeriodLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  totalAmountText: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.5,
    fontVariant: ["tabular-nums"],
  },
  chartContainer: {
    height: 64,
    justifyContent: "flex-end",
    marginBottom: 6,
  },
  barsRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    paddingHorizontal: 2,
  },
  barColumn: {
    alignItems: "center",
    width: 20,
  },
  barTrack: {
    height: 52,
    width: 10,
    justifyContent: "flex-end",
    alignItems: "center",
  },
  barFill: {
    width: "100%",
    borderRadius: 5,
  },
  dayLabel: {
    fontSize: 10,
    marginTop: 3,
  },
  cardDivider: {
    height: StyleSheet.hairlineWidth,
    width: "100%",
    marginVertical: 8,
  },
  categoriesContainer: {
    gap: 6,
  },
  categoryItemRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  categoryLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  categoryIconWrap: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  categoryNameText: {
    fontSize: 11.5,
    fontWeight: "600",
  },
  categoryAmountText: {
    fontSize: 12.5,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  // Typography Zone - shifted upward directly below card
  textZone: {
    alignItems: "center",
    paddingHorizontal: spacing[3],
    marginTop: spacing[2],
    marginBottom: spacing[1],
  },
  titleText: {
    fontSize: 28,
    fontWeight: "800",
    textAlign: "center",
    letterSpacing: -0.5,
    lineHeight: 34,
    marginBottom: spacing[2],
  },
  subtitleText: {
    fontSize: 14.5,
    lineHeight: 21,
    textAlign: "center",
    maxWidth: 320,
    alignSelf: "center",
  },
  // Bottom CTA Zone: Generous lower padding below the Continue button as requested
  bottomCtaZone: {
    width: "100%",
    maxWidth: 340,
    alignSelf: "center",
    alignItems: "center",
    gap: spacing[2],
    paddingBottom: spacing[6],
  },
  primaryCtaPill: {
    width: "100%",
    height: 52,
    borderRadius: radius.full,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[2],
  },
  primaryCtaText: {
    fontSize: 15.5,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
});
