import React, { memo } from "react";
import { StyleSheet, useWindowDimensions } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Circle, ClipPath, Defs, Path, Rect } from "react-native-svg";
import { useColors } from "@/hooks/useColors";
import { hexWithAlpha } from "../onboardingTheme";
import type { GoalRevealConfig } from "./personalizationConfig";
import type { GoalRevealTimeline } from "./useGoalRevealAnimation";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const JAR_PATH =
  "M54 44 C54 38 59 34 66 34 L114 34 C121 34 126 38 126 44 L126 52 C142 58 150 72 150 92 L150 162 C150 180 136 194 118 194 L62 194 C44 194 30 180 30 162 L30 92 C30 72 38 58 54 52 Z";

interface CoinDropProps {
  index: number;
  cx: number;
  startWindow: number;
  endWindow: number;
  accent: string;
  phaseOne: SharedValue<number>;
  phaseTwo: SharedValue<number>;
  reducedMotion: boolean;
}

const CoinDrop = memo(function CoinDrop({
  index,
  cx,
  startWindow,
  endWindow,
  accent,
  phaseOne,
  phaseTwo,
  reducedMotion,
}: CoinDropProps) {
  const coinProps = useAnimatedProps(() => {
    if (reducedMotion) {
      return { cy: 130, opacity: 0 };
    }
    const combined = phaseOne.get() * 0.45 + phaseTwo.get() * 0.55;
    const t = interpolate(
      combined,
      [startWindow, endWindow],
      [0, 1],
      Extrapolation.CLAMP,
    );
    const cy = interpolate(t, [0, 1], [12 + index * 2, 136], Extrapolation.CLAMP);
    const opacity =
      t <= 0.02 || t >= 0.92
        ? 0
        : interpolate(t, [0.02, 0.18, 0.8, 0.92], [0, 1, 1, 0], Extrapolation.CLAMP);

    return {
      cy,
      opacity,
    };
  });

  return (
    <AnimatedCircle
      cx={cx}
      r={7.5}
      fill={accent}
      stroke={hexWithAlpha("#FFFFFF", 0.5)}
      strokeWidth={1.5}
      animatedProps={coinProps}
    />
  );
});

export interface SavingsJarVisualProps {
  config: GoalRevealConfig;
  timeline: GoalRevealTimeline;
}

export const SavingsJarVisual = memo(function SavingsJarVisual({
  config,
  timeline,
}: SavingsJarVisualProps) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const accent = colors.primary;
  const isDark = colors.isDark;

  const size = Math.min(240, Math.round(width * 0.62));
  const jarStroke = isDark
    ? "rgba(255, 255, 255, 0.34)"
    : hexWithAlpha(accent, 0.42);
  const jarFill = isDark
    ? "rgba(255, 255, 255, 0.04)"
    : "rgba(255, 255, 255, 0.36)";

  const liquidPathProps = useAnimatedProps(() => {
    const p1 = timeline.phaseOne.get();
    const p2 = timeline.phaseTwo.get();
    const fillProgress = Math.min(1, p1 * 0.25 + p2 * 0.75);
    const breath = timeline.idleBreath.get();

    // Base water line rises from y=184 down to y=104 (smooth 3-step accumulation feel)
    const waterY = interpolate(
      fillProgress,
      [0, 0.35, 0.7, 1],
      [184, 158, 132, 108],
      Extrapolation.CLAMP,
    );
    const rippleAmp = timeline.reducedMotion
      ? 0
      : Math.sin(fillProgress * Math.PI * 3) * 4 + (breath - 0.5) * 4.5;

    const d = `M 26 ${waterY} Q 58 ${waterY - rippleAmp} 90 ${waterY} T 154 ${waterY} L 154 202 L 26 202 Z`;
    return { d };
  });

  const highlightWaveProps = useAnimatedProps(() => {
    const p1 = timeline.phaseOne.get();
    const p2 = timeline.phaseTwo.get();
    const fillProgress = Math.min(1, p1 * 0.25 + p2 * 0.75);
    const breath = timeline.idleBreath.get();
    const waterY = interpolate(
      fillProgress,
      [0, 0.35, 0.7, 1],
      [184, 158, 132, 108],
      Extrapolation.CLAMP,
    );
    const rippleAmp = timeline.reducedMotion
      ? 0
      : Math.sin(fillProgress * Math.PI * 3) * 4 + (breath - 0.5) * 4.5;

    const d = `M 34 ${waterY + 1} Q 62 ${waterY - rippleAmp + 1} 90 ${waterY + 1} T 146 ${waterY + 1}`;
    return {
      d,
      opacity: fillProgress > 0.05 ? 0.85 : 0,
    };
  });

  const heroStyle = useAnimatedStyle(() => {
    const enter = timeline.heroEntrance.get();
    const pulse = timeline.accentPulse.get();
    const scale = timeline.reducedMotion
      ? 1
      : interpolate(enter, [0, 1], [0.92, 1], Extrapolation.CLAMP) +
        pulse * 0.03;
    return {
      opacity: enter,
      transform: [
        { translateY: timeline.reducedMotion ? 0 : (1 - enter) * 14 },
        { scale },
      ],
    };
  });

  const extraCoinOpacity = config.challengeEmphasis === "accumulation" ? 1 : 0.88;

  return (
    <Animated.View style={[styles.container, { width: size, height: size }, heroStyle]}>
      <Svg width={size} height={size} viewBox="0 0 180 212">
        <Defs>
          <ClipPath id="zenoJarClip">
            <Path d={JAR_PATH} />
          </ClipPath>
        </Defs>

        {/* Falling minimal coins */}
        <CoinDrop
          index={0}
          cx={82}
          startWindow={0.05}
          endWindow={0.42}
          accent={accent}
          phaseOne={timeline.phaseOne}
          phaseTwo={timeline.phaseTwo}
          reducedMotion={timeline.reducedMotion}
        />
        <CoinDrop
          index={1}
          cx={98}
          startWindow={0.32}
          endWindow={0.68}
          accent={accent}
          phaseOne={timeline.phaseOne}
          phaseTwo={timeline.phaseTwo}
          reducedMotion={timeline.reducedMotion}
        />
        <CoinDrop
          index={2}
          cx={90}
          startWindow={0.58}
          endWindow={0.94}
          accent={hexWithAlpha(accent, extraCoinOpacity)}
          phaseOne={timeline.phaseOne}
          phaseTwo={timeline.phaseTwo}
          reducedMotion={timeline.reducedMotion}
        />

        {/* Jar translucent body */}
        <Path d={JAR_PATH} fill={jarFill} />

        {/* Clipped animated liquid fill */}
        <AnimatedPath
          clipPath="url(#zenoJarClip)"
          fill={hexWithAlpha(accent, isDark ? 0.38 : 0.28)}
          animatedProps={liquidPathProps}
        />
        <AnimatedPath
          clipPath="url(#zenoJarClip)"
          stroke={accent}
          strokeWidth={2}
          fill="none"
          animatedProps={highlightWaveProps}
        />

        {/* Jar outline & lid */}
        <Path
          d={JAR_PATH}
          stroke={jarStroke}
          strokeWidth={2.2}
          fill="none"
        />
        <Rect
          x={50}
          y={24}
          width={80}
          height={10}
          rx={5}
          stroke={jarStroke}
          strokeWidth={2}
          fill={hexWithAlpha(accent, isDark ? 0.14 : 0.1)}
        />
      </Svg>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
});
