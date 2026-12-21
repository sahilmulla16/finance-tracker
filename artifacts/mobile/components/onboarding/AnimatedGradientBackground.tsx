import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import type {
  OnboardingGoalId,
  SetupFeatureKey,
} from "@/services/onboardingPersonalization";
import {
  hexWithAlpha,
  mixDarkAtmosphere,
  mixLightAtmosphere,
} from "./onboardingTheme";

type GradientStopSix = readonly [string, string, string, string, string, string];
const GRADIENT_LOCATIONS = [0, 0.16, 0.36, 0.56, 0.76, 1] as const;

// Top-down atmospheric intensity multipliers per step (0-35% rich primary -> 75-100% clean neutral)
const STEP_INTENSITY: Record<number, number> = {
  0: 1.0,
  1: 0.90,
  2: 0.94,
  3: 0.88,
  4: 0.92,
  5: 0.98,
  6: 1.02,
  7: 0.94,
  8: 0.96,
  9: 1.0,
  10: 1.06,
};

function resolveSixStopGradient(
  step: number,
  isDark: boolean,
  primaryColor: string,
  goal?: OnboardingGoalId,
  activeSetupFeature?: SetupFeatureKey | "all_ready",
): GradientStopSix {
  let factor = STEP_INTENSITY[step] ?? 1.0;

  if (step === 6 && goal === "save_money") factor = 1.05;
  if (step === 9 && activeSetupFeature) {
    if (activeSetupFeature === "quick_add") factor = 0.92;
    else if (activeSetupFeature === "smart_auto_track") factor = 1.0;
    else if (activeSetupFeature === "zeno_moments") factor = 1.04;
    else factor = 1.08;
  }

  if (isDark) {
    return [
      mixDarkAtmosphere(primaryColor, Math.min(1, 0.92 * factor)),
      mixDarkAtmosphere(primaryColor, Math.min(1, 0.62 * factor)),
      mixDarkAtmosphere(primaryColor, Math.min(1, 0.30 * factor)),
      mixDarkAtmosphere(primaryColor, Math.min(1, 0.10 * factor)),
      mixDarkAtmosphere(primaryColor, 0.02),
      "#000000",
    ];
  }

  return [
    mixLightAtmosphere(primaryColor, Math.min(0.95, 0.80 * factor)),
    mixLightAtmosphere(primaryColor, Math.min(0.95, 0.52 * factor)),
    mixLightAtmosphere(primaryColor, Math.min(0.95, 0.26 * factor)),
    mixLightAtmosphere(primaryColor, Math.min(0.95, 0.09 * factor)),
    mixLightAtmosphere(primaryColor, 0.02),
    "#FFFFFF",
  ];
}

export interface AnimatedGradientBackgroundProps {
  step: number;
  isDark: boolean;
  primaryColor: string;
  goal?: OnboardingGoalId;
  activeSetupFeature?: SetupFeatureKey | "all_ready";
}

export function AnimatedGradientBackground({
  step,
  isDark,
  primaryColor,
  goal,
  activeSetupFeature,
}: AnimatedGradientBackgroundProps) {
  const reducedMotion = Boolean(useReducedMotion());
  const targetColors = resolveSixStopGradient(
    step,
    isDark,
    primaryColor,
    goal,
    activeSetupFeature,
  );

  // Two persistent 6-stop layers that crossfade smoothly (680ms) without remounting
  const [layer0Colors, setLayer0Colors] =
    useState<GradientStopSix>(targetColors);
  const [layer1Colors, setLayer1Colors] =
    useState<GradientStopSix>(targetColors);
  const activeLayerRef = useRef<0 | 1>(0);
  const lastKeyRef = useRef<string>(targetColors.join("|"));
  const topOpacity = useSharedValue(0);

  // Subtle atmospheric top-down sheen breath
  const sheenOpacity = useSharedValue(0.85);

  useEffect(() => {
    if (reducedMotion) {
      sheenOpacity.set(0.9);
      return;
    }
    sheenOpacity.set(
      withRepeat(
        withSequence(
          withTiming(1, { duration: 3600, easing: Easing.inOut(Easing.sin) }),
          withTiming(0.82, { duration: 3600, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        false,
      ),
    );
    return () => cancelAnimation(sheenOpacity);
  }, [reducedMotion, sheenOpacity]);

  useEffect(() => {
    const nextKey = targetColors.join("|");
    if (nextKey === lastKeyRef.current) return;
    lastKeyRef.current = nextKey;

    if (activeLayerRef.current === 0) {
      setLayer1Colors(targetColors);
      activeLayerRef.current = 1;
      topOpacity.set(
        reducedMotion
          ? 1
          : withTiming(1, {
              duration: 680,
              easing: Easing.bezier(0.77, 0, 0.175, 1),
            }),
      );
    } else {
      setLayer0Colors(targetColors);
      activeLayerRef.current = 0;
      topOpacity.set(
        reducedMotion
          ? 0
          : withTiming(0, {
              duration: 680,
              easing: Easing.bezier(0.77, 0, 0.175, 1),
            }),
      );
    }
  }, [targetColors, reducedMotion, topOpacity]);

  const layer1Style = useAnimatedStyle(() => ({
    opacity: topOpacity.get(),
  }));

  const sheenStyle = useAnimatedStyle(() => ({
    opacity: sheenOpacity.get(),
  }));

  // Diagonal diffused atmospheric overlay concentrated at the top, fading cleanly into the lower half
  const sheenColors: readonly [string, string, string] = isDark
    ? [
        hexWithAlpha(primaryColor, 0.15),
        hexWithAlpha(primaryColor, 0.04),
        "transparent",
      ]
    : [
        hexWithAlpha(primaryColor, 0.16),
        hexWithAlpha(primaryColor, 0.05),
        "transparent",
      ];

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient
        colors={layer0Colors}
        locations={GRADIENT_LOCATIONS}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View style={[StyleSheet.absoluteFill, layer1Style]}>
        <LinearGradient
          colors={layer1Colors}
          locations={GRADIENT_LOCATIONS}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, sheenStyle]}>
        <LinearGradient
          colors={sheenColors}
          locations={[0, 0.34, 0.7]}
          start={{ x: 0.25, y: 0 }}
          end={{ x: 0.8, y: 0.78 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}
