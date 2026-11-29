import React, { useEffect, useRef } from "react";
import {
  Animated,
  LayoutChangeEvent,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { fontSize, fontWeight, radius, spacing } from "@/constants/tokens";
import { money } from "@/utils/format";
import { Currency } from "@/context/FinanceContext";
import { ThemeTokens } from "@/constants/theme";
import { motion } from "@/constants/motion";

export interface SpendingBarTooltipProps {
  amount: number;
  currency?: Currency;
  left: number;
  top: number;
  arrowLeft: number;
  visible: boolean;
  colors: ThemeTokens;
  onLayout?: (e: LayoutChangeEvent) => void;
}

export const TOOLTIP_HEIGHT = 28;
export const ESTIMATED_TOOLTIP_WIDTH = 76;

export function SpendingBarTooltip({
  amount,
  currency = "INR",
  left,
  top,
  arrowLeft,
  visible,
  colors,
  onLayout,
}: SpendingBarTooltipProps) {
  const animOpacity = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const animTranslateY = useRef(new Animated.Value(visible ? 0 : 4)).current;
  const animScale = useRef(new Animated.Value(visible ? 1 : 0.94)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(animOpacity, {
          toValue: 1,
          duration: motion.durationFast,
          easing: motion.easingDecelerate,
          useNativeDriver: true,
        }),
        Animated.timing(animTranslateY, {
          toValue: 0,
          duration: motion.durationFast,
          easing: motion.easingDecelerate,
          useNativeDriver: true,
        }),
        Animated.spring(animScale, {
          toValue: 1,
          friction: 9,
          tension: 70,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.timing(animOpacity, {
        toValue: 0,
        duration: motion.durationPress,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, animOpacity, animTranslateY, animScale]);

  if (!visible) return null;

  const bgColor = colors.isDark ? "#121614" : "#101C3D";
  const borderColor = colors.isDark ? "rgba(61, 220, 151, 0.3)" : "rgba(16, 28, 61, 0.4)";
  const textColor = "#FFFFFF";

  return (
    <Animated.View
      pointerEvents="none"
      onLayout={onLayout}
      style={[
        styles.tooltipContainer,
        {
          left,
          top,
          backgroundColor: bgColor,
          borderColor,
          opacity: animOpacity,
          transform: [
            { translateY: animTranslateY },
            { scale: animScale },
          ],
        },
      ]}
    >
      <Text
        style={[
          styles.tooltipText,
          { color: textColor },
        ]}
        numberOfLines={1}
      >
        {money(amount, currency)}
      </Text>

      {/* Downward pointing caret pointing towards the selected bar's white dot */}
      <View
        style={[
          styles.tooltipArrow,
          {
            left: arrowLeft,
            borderTopColor: bgColor,
          },
        ]}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tooltipContainer: {
    position: "absolute",
    minWidth: ESTIMATED_TOOLTIP_WIDTH,
    height: TOOLTIP_HEIGHT,
    paddingHorizontal: spacing[3],
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 20,
    elevation: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.28,
    shadowRadius: 5,
  },
  tooltipText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
    letterSpacing: 0.2,
  },
  tooltipArrow: {
    position: "absolute",
    bottom: -5,
    width: 0,
    height: 0,
    borderLeftWidth: 4,
    borderRightWidth: 4,
    borderTopWidth: 5,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
  },
});
