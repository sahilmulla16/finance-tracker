import React, { memo } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Line, Rect } from "react-native-svg";
import { useColors } from "@/hooks/useColors";
import { hexWithAlpha } from "../onboardingTheme";
import type { GoalRevealConfig } from "./personalizationConfig";
import type { GoalRevealTimeline } from "./useGoalRevealAnimation";

interface DateDotProps {
  index: number;
  x: number;
  y: number;
  isHighlighted: boolean;
  accent: string;
  mutedFill: string;
  phaseOne: SharedValue<number>;
  phaseTwo: SharedValue<number>;
  accentPulse: SharedValue<number>;
  idleBreath: SharedValue<number>;
  reducedMotion: boolean;
}

const DateDot = memo(function DateDot({
  index,
  x,
  y,
  isHighlighted,
  accent,
  mutedFill,
  phaseOne,
  phaseTwo,
  accentPulse,
  idleBreath,
  reducedMotion,
}: DateDotProps) {
  const dotStyle = useAnimatedStyle(() => {
    const stepStart = (index / 12) * 0.72;
    const stepEnd = Math.min(1, stepStart + 0.28);
    const enter = interpolate(
      phaseOne.get(),
      [stepStart, stepEnd],
      [0, 1],
      Extrapolation.CLAMP,
    );
    const highlight = isHighlighted ? phaseTwo.get() : 0;
    const pulse = isHighlighted ? accentPulse.get() : 0;
    const breath = isHighlighted && !reducedMotion ? idleBreath.get() : 0;

    const scale = reducedMotion
      ? 1
      : interpolate(enter, [0, 1], [0.72, 1], Extrapolation.CLAMP) +
        highlight * 0.14 +
        pulse * 0.12 +
        breath * 0.08;

    return {
      opacity: enter,
      transform: [{ scale }],
    };
  });

  const ringStyle = useAnimatedStyle(() => {
    if (!isHighlighted) return { opacity: 0 };
    const p2 = phaseTwo.get();
    const pulse = accentPulse.get();
    const breath = reducedMotion ? 0 : idleBreath.get();
    return {
      opacity: p2 * (0.45 + pulse * 0.4 + breath * 0.25),
      transform: [{ scale: 1 + pulse * 0.28 + breath * 0.15 }],
    };
  });

  return (
    <View style={[styles.dotAnchor, { left: x - 14, top: y - 14 }]}>
      {isHighlighted ? (
        <Animated.View
          style={[
            styles.highlightRing,
            { borderColor: hexWithAlpha(accent, 0.55) },
            ringStyle,
          ]}
        />
      ) : null}
      <Animated.View
        style={[
          styles.dateDot,
          {
            backgroundColor: isHighlighted ? accent : mutedFill,
          },
          dotStyle,
        ]}
      />
    </View>
  );
});

const DATE_COORDS: readonly { x: number; y: number }[] = [
  { x: 46, y: 82 },
  { x: 86, y: 82 },
  { x: 126, y: 82 },
  { x: 166, y: 82 },
  { x: 46, y: 118 },
  { x: 86, y: 118 },
  { x: 126, y: 118 },
  { x: 166, y: 118 },
  { x: 46, y: 154 },
  { x: 86, y: 154 },
  { x: 126, y: 154 },
  { x: 166, y: 154 },
];

export interface PaymentCalendarVisualProps {
  config: GoalRevealConfig;
  timeline: GoalRevealTimeline;
}

export const PaymentCalendarVisual = memo(function PaymentCalendarVisual({
  config,
  timeline,
}: PaymentCalendarVisualProps) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const accent = colors.primary;
  const isDark = colors.isDark;

  const baseSize = 212;
  const targetSize = Math.min(240, Math.round(width * 0.62));
  const scaleFactor = targetSize / baseSize;

  const outlineColor = isDark
    ? "rgba(255, 255, 255, 0.26)"
    : hexWithAlpha(accent, 0.34);
  const mutedDot = isDark
    ? "rgba(255, 255, 255, 0.16)"
    : hexWithAlpha(accent, 0.16);
  const badgeBg = isDark
    ? "rgba(18, 22, 20, 0.92)"
    : "rgba(255, 255, 255, 0.96)";

  const highlightedIndex =
    config.challengeEmphasis === "reminders" ? 6 : 9;
  const highlightedCoord = DATE_COORDS[highlightedIndex];

  const heroStyle = useAnimatedStyle(() => {
    const enter = timeline.heroEntrance.get();
    const scale = timeline.reducedMotion
      ? scaleFactor
      : interpolate(enter, [0, 1], [0.92, 1], Extrapolation.CLAMP) *
        scaleFactor;
    return {
      opacity: enter,
      transform: [{ scale }],
    };
  });

  const bellStyle = useAnimatedStyle(() => {
    const p2 = timeline.phaseTwo.get();
    const p3 = timeline.phaseThree.get();
    const opacity = interpolate(
      p2 * (1 - p3),
      [0, 0.4, 1],
      [0, 1, 1],
      Extrapolation.CLAMP,
    );
    return {
      opacity: timeline.reducedMotion ? 0 : opacity,
      transform: [
        {
          scale: timeline.reducedMotion
            ? 1
            : interpolate(p3, [0, 1], [1, 0.7], Extrapolation.CLAMP),
        },
      ],
    };
  });

  const checkBadgeStyle = useAnimatedStyle(() => {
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

  return (
    <View style={[styles.outerWrap, { width: targetSize, height: targetSize }]}>
      <Animated.View
        style={[
          styles.canvas,
          { width: baseSize, height: baseSize },
          heroStyle,
        ]}
      >
        <Svg width={baseSize} height={baseSize} viewBox="0 0 212 212">
          {/* Minimal calendar outline */}
          <Rect
            x={18}
            y={30}
            width={176}
            height={156}
            rx={24}
            stroke={outlineColor}
            strokeWidth={2}
            fill="none"
          />
          <Line
            x1={18}
            y1={60}
            x2={194}
            y2={60}
            stroke={outlineColor}
            strokeWidth={1.5}
          />
          <Line
            x1={66}
            y1={20}
            x2={66}
            y2={38}
            stroke={outlineColor}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          <Line
            x1={146}
            y1={20}
            x2={146}
            y2={38}
            stroke={outlineColor}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
        </Svg>

        {DATE_COORDS.map((coord, idx) => (
          <DateDot
            key={idx}
            index={idx}
            x={coord.x}
            y={coord.y}
            isHighlighted={idx === highlightedIndex}
            accent={accent}
            mutedFill={mutedDot}
            phaseOne={timeline.phaseOne}
            phaseTwo={timeline.phaseTwo}
            accentPulse={timeline.accentPulse}
            idleBreath={timeline.idleBreath}
            reducedMotion={timeline.reducedMotion}
          />
        ))}

        {/* Reminder -> Checkmark morph badge on highlighted date */}
        <View
          style={[
            styles.reminderAnchor,
            { left: highlightedCoord.x + 6, top: highlightedCoord.y - 26 },
          ]}
          pointerEvents="none"
        >
          <Animated.View
            style={[
              styles.statusBadge,
              {
                backgroundColor: badgeBg,
                borderColor: hexWithAlpha(accent, 0.45),
              },
              bellStyle,
            ]}
          >
            <Feather name="bell" size={12} color={accent} />
          </Animated.View>
          <Animated.View
            style={[
              styles.statusBadge,
              {
                backgroundColor: accent,
                borderColor: accent,
              },
              checkBadgeStyle,
            ]}
          >
            <Feather
              name="check"
              size={12}
              color={isDark ? "#000000" : "#FFFFFF"}
            />
          </Animated.View>
        </View>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  outerWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  canvas: {
    position: "relative",
  },
  dotAnchor: {
    position: "absolute",
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  highlightRing: {
    position: "absolute",
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  dateDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  reminderAnchor: {
    position: "absolute",
    width: 24,
    height: 24,
  },
  statusBadge: {
    position: "absolute",
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
