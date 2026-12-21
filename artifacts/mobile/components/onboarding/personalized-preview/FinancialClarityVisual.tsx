import React, { memo } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { fontWeight } from "@/constants/tokens";
import { useColors } from "@/hooks/useColors";
import { hexWithAlpha } from "../onboardingTheme";
import { RollingAmountText } from "../RollingAmountText";
import type { GoalRevealConfig } from "./personalizationConfig";
import type { GoalRevealTimeline } from "./useGoalRevealAnimation";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface SegmentSpec {
  id: string;
  icon: "coffee" | "shopping-bag" | "navigation" | "file-text";
  startFrac: number;
  lengthFrac: number;
  opacity: number;
  scatterX: number;
  scatterY: number;
  orbitAngleDeg: number;
  floatPhase: number;
}

const SEGMENTS: readonly SegmentSpec[] = [
  {
    id: "food",
    icon: "coffee",
    startFrac: 0.02,
    lengthFrac: 0.24,
    opacity: 0.95,
    scatterX: -94,
    scatterY: -86,
    orbitAngleDeg: -45,
    floatPhase: 1,
  },
  {
    id: "shopping",
    icon: "shopping-bag",
    startFrac: 0.30,
    lengthFrac: 0.21,
    opacity: 0.72,
    scatterX: 98,
    scatterY: -74,
    orbitAngleDeg: 45,
    floatPhase: -1,
  },
  {
    id: "transport",
    icon: "navigation",
    startFrac: 0.55,
    lengthFrac: 0.19,
    opacity: 0.54,
    scatterX: 92,
    scatterY: 88,
    orbitAngleDeg: 135,
    floatPhase: 1,
  },
  {
    id: "bills",
    icon: "file-text",
    startFrac: 0.78,
    lengthFrac: 0.18,
    opacity: 0.38,
    scatterX: -96,
    scatterY: 82,
    orbitAngleDeg: 225,
    floatPhase: -1,
  },
];

interface RingSegmentProps {
  cx: number;
  cy: number;
  radius: number;
  strokeWidth: number;
  circumference: number;
  spec: SegmentSpec;
  accent: string;
  phaseTwo: SharedValue<number>;
}

const RingSegment = memo(function RingSegment({
  cx,
  cy,
  radius,
  strokeWidth,
  circumference,
  spec,
  accent,
  phaseTwo,
}: RingSegmentProps) {
  const segLen = circumference * spec.lengthFrac;
  const rotationDeg = -90 + spec.startFrac * 360;

  const animatedProps = useAnimatedProps(() => {
    const draw = Math.max(0.001, phaseTwo.get());
    const visibleLen = segLen * draw;
    return {
      strokeDasharray: [visibleLen, circumference],
    };
  });

  return (
    <AnimatedCircle
      cx={cx}
      cy={cy}
      r={radius}
      stroke={hexWithAlpha(accent, spec.opacity)}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      fill="none"
      originX={cx}
      originY={cy}
      rotation={rotationDeg}
      animatedProps={animatedProps}
    />
  );
});

interface FloatingCategoryNodeProps {
  spec: SegmentSpec;
  orbitRadius: number;
  accent: string;
  iconBg: string;
  iconBorder: string;
  phaseOne: SharedValue<number>;
  phaseTwo: SharedValue<number>;
  idleBreath: SharedValue<number>;
  reducedMotion: boolean;
  emphasized: boolean;
}

const FloatingCategoryNode = memo(function FloatingCategoryNode({
  spec,
  orbitRadius,
  accent,
  iconBg,
  iconBorder,
  phaseOne,
  phaseTwo,
  idleBreath,
  reducedMotion,
  emphasized,
}: FloatingCategoryNodeProps) {
  const rad = ((spec.orbitAngleDeg - 90) * Math.PI) / 180;
  const targetX = Math.cos(rad) * orbitRadius;
  const targetY = Math.sin(rad) * orbitRadius;

  const nodeStyle = useAnimatedStyle(() => {
    const enter = phaseOne.get();
    const organize = phaseTwo.get();
    const breath = idleBreath.get();

    const x = interpolate(
      organize,
      [0, 1],
      [spec.scatterX, targetX],
      Extrapolation.CLAMP,
    );
    const y = interpolate(
      organize,
      [0, 1],
      [spec.scatterY, targetY],
      Extrapolation.CLAMP,
    );
    const floatY = reducedMotion ? 0 : (breath - 0.5) * 6 * spec.floatPhase;
    const scale = reducedMotion
      ? 1
      : interpolate(enter, [0, 1], [0.78, emphasized ? 1.06 : 1], Extrapolation.CLAMP);

    return {
      opacity: enter,
      transform: [
        { translateX: x },
        { translateY: y + floatY },
        { scale },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.categoryNode,
        {
          backgroundColor: iconBg,
          borderColor: emphasized ? hexWithAlpha(accent, 0.55) : iconBorder,
        },
        nodeStyle,
      ]}
      pointerEvents="none"
    >
      <Feather name={spec.icon} size={17} color={accent} />
    </Animated.View>
  );
});

export interface FinancialClarityVisualProps {
  config: GoalRevealConfig;
  timeline: GoalRevealTimeline;
}

export const FinancialClarityVisual = memo(function FinancialClarityVisual({
  config,
  timeline,
}: FinancialClarityVisualProps) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const accent = colors.primary;
  const isDark = colors.isDark;

  const size = Math.min(252, Math.round(width * 0.64));
  const cx = size / 2;
  const cy = size / 2;
  const strokeWidth = 11;
  const ringRadius = size * 0.35;
  const orbitRadius = size * 0.46;
  const circumference = 2 * Math.PI * ringRadius;

  const trackColor = isDark
    ? "rgba(255, 255, 255, 0.08)"
    : hexWithAlpha(accent, 0.1);
  const iconBg = isDark
    ? "rgba(18, 22, 20, 0.85)"
    : "rgba(255, 255, 255, 0.92)";
  const iconBorder = isDark
    ? "rgba(255, 255, 255, 0.14)"
    : hexWithAlpha(accent, 0.22);

  const heroStyle = useAnimatedStyle(() => {
    const enter = timeline.heroEntrance.get();
    const pulse = timeline.accentPulse.get();
    const scale = timeline.reducedMotion
      ? 1
      : interpolate(enter, [0, 1], [0.92, 1], Extrapolation.CLAMP) +
        pulse * 0.025;
    return {
      opacity: enter,
      transform: [{ scale }],
    };
  });

  const centerStyle = useAnimatedStyle(() => {
    const p = timeline.phaseThree.get();
    return {
      opacity: p,
      transform: [
        { translateY: timeline.reducedMotion ? 0 : (1 - p) * 10 },
      ],
    };
  });

  const emphasizeCapture = config.challengeEmphasis === "capture";

  return (
    <Animated.View style={[styles.container, { width: size, height: size }, heroStyle]}>
      <Svg width={size} height={size}>
        <Circle
          cx={cx}
          cy={cy}
          r={ringRadius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        {SEGMENTS.map((spec) => (
          <RingSegment
            key={spec.id}
            cx={cx}
            cy={cy}
            radius={ringRadius}
            strokeWidth={strokeWidth}
            circumference={circumference}
            spec={spec}
            accent={accent}
            phaseTwo={timeline.phaseTwo}
          />
        ))}
      </Svg>

      {SEGMENTS.map((spec, idx) => (
        <FloatingCategoryNode
          key={spec.id}
          spec={spec}
          orbitRadius={orbitRadius}
          accent={accent}
          iconBg={iconBg}
          iconBorder={iconBorder}
          phaseOne={timeline.phaseOne}
          phaseTwo={timeline.phaseTwo}
          idleBreath={timeline.idleBreath}
          reducedMotion={timeline.reducedMotion}
          emphasized={emphasizeCapture ? idx === 0 : idx === 3 && config.challengeEmphasis === "reminders"}
        />
      ))}

      <Animated.View style={[styles.centerContent, centerStyle]} pointerEvents="none">
        {config.hasBudget && config.formattedBudget && config.budgetAmount !== null ? (
          <>
            <Text style={[styles.centerLabel, { color: colors.fgMuted }]}>
              Monthly budget
            </Text>
            <View style={styles.amountWrap}>
              <RollingAmountText
                formatted={config.formattedBudget}
                numericValue={config.budgetAmount}
                textStyle={[styles.centerAmount, { color: colors.fg }]}
              />
            </View>
          </>
        ) : (
          <>
            <Feather name="eye" size={24} color={accent} />
            <Text style={[styles.centerFallback, { color: colors.fg }]}>
              Full visibility
            </Text>
          </>
        )}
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
  categoryNode: {
    position: "absolute",
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  centerContent: {
    position: "absolute",
    width: "56%",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  centerLabel: {
    fontSize: 11,
    fontWeight: fontWeight.medium,
    letterSpacing: 0.2,
  },
  amountWrap: {
    maxWidth: "100%",
    alignItems: "center",
  },
  centerAmount: {
    fontSize: 22,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
    letterSpacing: -0.5,
  },
  centerFallback: {
    marginTop: 4,
    fontSize: 14,
    fontWeight: fontWeight.semibold,
    letterSpacing: -0.2,
  },
});
