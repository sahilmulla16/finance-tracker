import React, { memo } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
} from "react-native-reanimated";
import { fontWeight } from "@/constants/tokens";
import { useColors } from "@/hooks/useColors";
import { hexWithAlpha } from "../onboardingTheme";
import type { GoalRevealConfig } from "./personalizationConfig";
import type { GoalRevealTimeline } from "./useGoalRevealAnimation";

export interface QuickAddVisualProps {
  config: GoalRevealConfig;
  timeline: GoalRevealTimeline;
}

export const QuickAddVisual = memo(function QuickAddVisual({
  config,
  timeline,
}: QuickAddVisualProps) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const accent = colors.primary;
  const isDark = colors.isDark;

  const size = Math.min(244, Math.round(width * 0.62));

  const heroStyle = useAnimatedStyle(() => {
    const enter = timeline.heroEntrance.get();
    return {
      opacity: enter,
      transform: [
        {
          scale: timeline.reducedMotion
            ? 1
            : interpolate(enter, [0, 1], [0.92, 1], Extrapolation.CLAMP),
        },
      ],
    };
  });

  const energyRingStyle = useAnimatedStyle(() => {
    const p1 = timeline.phaseOne.get();
    const pulse = timeline.accentPulse.get();
    const breath = timeline.idleBreath.get();
    return {
      opacity: timeline.reducedMotion
        ? 0.22
        : 0.18 + p1 * 0.16 + pulse * 0.25 + breath * 0.08,
      transform: [
        {
          scale: timeline.reducedMotion
            ? 1
            : 0.92 + p1 * 0.12 + pulse * 0.1 + breath * 0.04,
        },
      ],
    };
  });

  const zapBadgeStyle = useAnimatedStyle(() => {
    const p1 = timeline.phaseOne.get();
    const p3 = timeline.phaseThree.get();
    return {
      transform: [
        {
          translateY: timeline.reducedMotion
            ? -22
            : interpolate(p3, [0, 1], [0, -24], Extrapolation.CLAMP),
        },
        {
          scale: timeline.reducedMotion
            ? 1
            : 0.95 + Math.sin(p1 * Math.PI) * 0.08,
        },
      ],
    };
  });

  const amountPillStyle = useAnimatedStyle(() => {
    const p2 = timeline.phaseTwo.get();
    return {
      opacity: p2,
      transform: [
        {
          translateY: timeline.reducedMotion
            ? 24
            : interpolate(p2, [0, 1], [44, 24], Extrapolation.CLAMP),
        },
        {
          scale: timeline.reducedMotion
            ? 1
            : interpolate(p2, [0, 1], [0.9, 1], Extrapolation.CLAMP),
        },
      ],
    };
  });

  const checkStyle = useAnimatedStyle(() => {
    const p3 = timeline.phaseThree.get();
    return {
      opacity: p3,
      transform: [
        {
          scale: timeline.reducedMotion
            ? 1
            : interpolate(p3, [0, 1], [0.7, 1], Extrapolation.CLAMP),
        },
      ],
    };
  });

  const ringBorder = hexWithAlpha(accent, isDark ? 0.34 : 0.28);
  const orbBg = hexWithAlpha(accent, isDark ? 0.16 : 0.12);
  const pillBg = isDark
    ? "rgba(255, 255, 255, 0.08)"
    : "rgba(255, 255, 255, 0.88)";
  const pillBorder = isDark
    ? "rgba(255, 255, 255, 0.16)"
    : hexWithAlpha(accent, 0.24);

  return (
    <Animated.View style={[styles.container, { width: size, height: size }, heroStyle]}>
      {/* Subtle energy ring */}
      <Animated.View
        style={[
          styles.energyRing,
          {
            width: size * 0.72,
            height: size * 0.72,
            borderRadius: (size * 0.72) / 2,
            borderColor: ringBorder,
          },
          energyRingStyle,
        ]}
        pointerEvents="none"
      />

      {/* Central Quick Add lightning orb */}
      <Animated.View
        style={[
          styles.zapOrb,
          {
            backgroundColor: orbBg,
            borderColor: hexWithAlpha(accent, 0.48),
          },
          zapBadgeStyle,
        ]}
        pointerEvents="none"
      >
        <Feather name="zap" size={26} color={accent} />
      </Animated.View>

      {/* Illustrative captured expense representation */}
      <Animated.View
        style={[
          styles.capturePill,
          {
            backgroundColor: pillBg,
            borderColor: pillBorder,
          },
          amountPillStyle,
        ]}
        pointerEvents="none"
      >
        <View style={styles.pillLeft}>
          <Text style={[styles.illustrativeAmount, { color: colors.fg }]}>
            {config.formattedIllustrativeAmount}
          </Text>
          <Text style={[styles.illustrativeTag, { color: colors.fgMuted }]}>
            Illustrative capture
          </Text>
        </View>
        <Animated.View
          style={[
            styles.doneCircle,
            { backgroundColor: accent },
            checkStyle,
          ]}
        >
          <Feather
            name="check"
            size={13}
            color={isDark ? "#000000" : "#FFFFFF"}
          />
        </Animated.View>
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
  energyRing: {
    position: "absolute",
    borderWidth: 1.5,
  },
  zapOrb: {
    position: "absolute",
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  capturePill: {
    position: "absolute",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillLeft: {
    alignItems: "flex-start",
  },
  illustrativeAmount: {
    fontSize: 16,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  illustrativeTag: {
    fontSize: 10,
    fontWeight: fontWeight.medium,
  },
  doneCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
