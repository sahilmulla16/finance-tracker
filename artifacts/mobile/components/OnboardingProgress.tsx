import React from "react";
import { StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import { radius } from "@/constants/tokens";
import { useColors } from "@/hooks/useColors";
import { hexWithAlpha } from "@/components/onboarding/onboardingTheme";

interface OnboardingProgressProps {
  totalSteps: number;
  currentStep: number;
  activeColor?: string;
  inactiveColor?: string;
}

/**
 * Minimal progress indicator for Zeno Flow.
 * Uses Reanimated CSS transitions for smooth UI-thread pill expansion.
 */
export function OnboardingProgress({
  totalSteps,
  currentStep,
  activeColor,
  inactiveColor,
}: OnboardingProgressProps) {
  const colors = useColors();

  const resolvedActiveColor = activeColor || colors.primary;
  const resolvedInactiveColor =
    inactiveColor ||
    (colors.isDark ? "rgba(255,255,255,0.16)" : hexWithAlpha(colors.primary, 0.16));
  const resolvedCompletedColor = hexWithAlpha(resolvedActiveColor, 0.42);

  return (
    <View
      style={styles.container}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 1, max: totalSteps, now: currentStep + 1 }}
    >
      {Array.from({ length: totalSteps }).map((_, idx) => {
        const isActive = idx === currentStep;
        const isCompleted = idx < currentStep;
        return (
          <Animated.View
            key={idx}
            style={[
              styles.dot,
              {
                width: isActive ? 22 : 6,
                backgroundColor: isActive
                  ? resolvedActiveColor
                  : isCompleted
                    ? resolvedCompletedColor
                    : resolvedInactiveColor,
                transitionProperty: ["width", "backgroundColor"],
                transitionDuration: "260ms",
                transitionTimingFunction: "ease-out",
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
  },
  dot: {
    height: 5,
    borderRadius: radius.full,
  },
});
