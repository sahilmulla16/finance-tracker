import React, { memo } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
} from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";
import { fontWeight } from "@/constants/tokens";
import { useColors } from "@/hooks/useColors";
import { hexWithAlpha } from "../onboardingTheme";
import { RollingAmountText } from "../RollingAmountText";
import type { GoalRevealConfig } from "./personalizationConfig";
import type { GoalRevealTimeline } from "./useGoalRevealAnimation";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

const CHECK_PATH_LEN = 38;
const DEMO_ARC_FRACTION = 0.68;

export interface BudgetControlVisualProps {
  config: GoalRevealConfig;
  timeline: GoalRevealTimeline;
}

export const BudgetControlVisual = memo(function BudgetControlVisual({
  config,
  timeline,
}: BudgetControlVisualProps) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const accent = colors.primary;
  const isDark = colors.isDark;

  const size = Math.min(248, Math.round(width * 0.63));
  const cx = size / 2;
  const cy = size / 2;
  const strokeWidth = 12;
  const radius = size * 0.37;
  const circumference = 2 * Math.PI * radius;

  const trackColor = isDark
    ? "rgba(255, 255, 255, 0.09)"
    : hexWithAlpha(accent, 0.12);

  const trackProps = useAnimatedProps(() => {
    const p = Math.max(0.001, timeline.heroEntrance.get());
    return {
      strokeDasharray: [circumference * p, circumference],
    };
  });

  const arcProps = useAnimatedProps(() => {
    // Decelerates smoothly toward DEMO_ARC_FRACTION before reaching limit
    const p = timeline.phaseTwo.get();
    const eased = 1 - Math.pow(1 - p, 2.4);
    const arcLen = Math.max(0.001, circumference * DEMO_ARC_FRACTION * eased);
    return {
      strokeDasharray: [arcLen, circumference],
    };
  });

  const checkProps = useAnimatedProps(() => {
    const p = timeline.phaseThree.get();
    return {
      strokeDashoffset: CHECK_PATH_LEN * (1 - p),
      opacity: p,
    };
  });

  const heroStyle = useAnimatedStyle(() => {
    const enter = timeline.heroEntrance.get();
    const pulse = timeline.accentPulse.get();
    const scale = timeline.reducedMotion
      ? 1
      : interpolate(enter, [0, 1], [0.93, 1], Extrapolation.CLAMP) +
        pulse * 0.025;
    return {
      opacity: enter,
      transform: [{ scale }],
    };
  });

  const centerIconStyle = useAnimatedStyle(() => {
    const breath = timeline.idleBreath.get();
    const scale = timeline.reducedMotion ? 1 : 1 + breath * 0.055;
    return {
      transform: [{ scale }],
    };
  });

  const limitRevealStyle = useAnimatedStyle(() => {
    const p = timeline.phaseThree.get();
    return {
      opacity: p,
      transform: [{ translateY: timeline.reducedMotion ? 0 : (1 - p) * 8 }],
    };
  });

  const checkBox = 36;

  return (
    <Animated.View style={[styles.container, { width: size, height: size }, heroStyle]}>
      <Svg width={size} height={size}>
        {/* Empty circular track */}
        <AnimatedCircle
          cx={cx}
          cy={cy}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          fill="none"
          originX={cx}
          originY={cy}
          rotation={-90}
          animatedProps={trackProps}
        />

        {/* Illustrative spending arc decelerating before limit */}
        <AnimatedCircle
          cx={cx}
          cy={cy}
          r={radius}
          stroke={accent}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          fill="none"
          originX={cx}
          originY={cy}
          rotation={-90}
          animatedProps={arcProps}
        />
      </Svg>

      <Animated.View style={[styles.centerContent, limitRevealStyle]} pointerEvents="none">
        <Animated.View style={[styles.checkWrap, centerIconStyle]}>
          <Svg width={checkBox} height={checkBox} viewBox="0 0 36 36">
            <Circle
              cx={18}
              cy={18}
              r={16}
              stroke={hexWithAlpha(accent, 0.35)}
              strokeWidth={1.5}
              fill={hexWithAlpha(accent, isDark ? 0.14 : 0.09)}
            />
            <AnimatedPath
              d="M11.5 18.5 L16 23 L25 13.5"
              stroke={accent}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              strokeDasharray={CHECK_PATH_LEN}
              animatedProps={checkProps}
            />
          </Svg>
        </Animated.View>

        {config.hasBudget && config.formattedBudget && config.budgetAmount !== null ? (
          <>
            <Text style={[styles.limitLabel, { color: colors.fgMuted }]}>
              Monthly limit
            </Text>
            <RollingAmountText
              formatted={config.formattedBudget}
              numericValue={config.budgetAmount}
              textStyle={[styles.limitValue, { color: colors.fg }]}
            />
          </>
        ) : null}
      </Animated.View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  centerContent: {
    position: "absolute",
    width: "58%",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  checkWrap: {
    marginBottom: 2,
  },
  limitLabel: {
    fontSize: 11,
    fontWeight: fontWeight.medium,
    letterSpacing: 0.15,
    textAlign: "center",
  },
  limitValue: {
    fontSize: 22,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
    letterSpacing: -0.5,
  },
});
