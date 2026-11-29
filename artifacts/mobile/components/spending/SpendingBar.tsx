import React, { useEffect, useRef } from "react";
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { fontSize, fontWeight, radius } from "@/constants/tokens";
import { money } from "@/utils/format";
import { haptics } from "@/utils/haptics";
import { Currency } from "@/context/FinanceContext";
import { ThemeTokens } from "@/constants/theme";
import { type SpendingChartBucket } from "@/utils/dailySpend";
import { motion } from "@/constants/motion";

export interface SpendingBarProps {
  bucket: SpendingChartBucket;
  index: number;
  totalBars: number;
  isSelected: boolean;
  isHovered: boolean;
  isPeak: boolean;
  height: number;
  barWidth: number;
  slotWidth: number;
  percentageChange?: number | null;
  currency?: Currency;
  colors: ThemeTokens;
  onPress: () => void;
  onHoverIn?: () => void;
  onHoverOut?: () => void;
}

export function SpendingBar({
  bucket,
  index,
  totalBars,
  isSelected,
  isHovered,
  isPeak,
  height,
  barWidth,
  slotWidth,
  percentageChange = null,
  currency = "INR",
  colors,
  onPress,
  onHoverIn,
  onHoverOut,
}: SpendingBarProps) {
  // Height animation on mount or data value changes
  const animScaleY = useRef(new Animated.Value(0.05)).current;
  const animOpacity = useRef(new Animated.Value(0.4)).current;
  const dotOpacity = useRef(new Animated.Value(isSelected ? 1 : 0)).current;

  useEffect(() => {
    // Staggered entrance based on bar index
    const staggerDelay = Math.min(index * 25, 200);
    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.spring(animScaleY, {
          toValue: 1,
          friction: 8,
          tension: 55,
          useNativeDriver: true,
        }),
        Animated.timing(animOpacity, {
          toValue: 1,
          duration: motion.durationNormal,
          easing: motion.easingDecelerate,
          useNativeDriver: true,
        }),
      ]).start();
    }, staggerDelay);

    return () => clearTimeout(timer);
  }, [animScaleY, animOpacity, index]);

  useEffect(() => {
    Animated.timing(dotOpacity, {
      toValue: isSelected ? 1 : 0,
      duration: motion.durationFast,
      easing: motion.easingDecelerate,
      useNativeDriver: true,
    }).start();
  }, [isSelected, dotOpacity]);

  const isActive = isSelected || isHovered;
  const isZero = bucket.amount === 0;

  // Visual Bar Dimensions
  const visualHeight = isZero ? 6 : Math.max(height, 12);
  const cornerRadius = Math.max(barWidth / 2, 4);
  const dotSize = Math.min(10, Math.max(barWidth - 6, 6));

  // Determine theme-adapted bar colors
  const fillColor = isActive
    ? colors.primary // Selected: Solid emerald/lime (#B7FF63) in dark, solid navy (#101C3D) in light
    : !isZero
    ? isPeak
      ? colors.isDark
        ? "rgba(183, 255, 99, 0.40)"
        : "rgba(16, 28, 61, 0.30)"
      : colors.isDark
      ? "rgba(61, 220, 151, 0.22)" // Translucent green capsule
      : "rgba(16, 28, 61, 0.14)" // Translucent navy capsule
    : colors.isDark
    ? "#202622" // Subtle dark capsule baseline for zero
    : "#E2E8F0";

  return (
    <Pressable
      hitSlop={{ top: 16, bottom: 12, left: 2, right: 2 }}
      onHoverIn={onHoverIn}
      onHoverOut={onHoverOut}
      onPress={() => {
        void haptics.selection();
        onPress();
      }}
      style={[styles.barSlot, { width: slotWidth }]}
      accessibilityRole="button"
      accessibilityLabel={`${bucket.fullLabel}: ${money(bucket.amount, currency)}${
        isSelected ? ", selected" : ""
      }`}
      accessibilityState={{ selected: isSelected }}
    >
      <Animated.View
        style={[
          styles.barWrapper,
          {
            width: barWidth,
            height: visualHeight,
            opacity: animOpacity,
            transform: [
              {
                scaleY: animScaleY,
              },
            ],
            transformOrigin: "bottom",
          },
        ]}
      >
        {/* Fully Rounded Pill / Capsule Bar */}
        <View
          style={[
            styles.barCapsule,
            {
              width: barWidth,
              height: visualHeight,
              borderRadius: cornerRadius,
              backgroundColor: fillColor,
            },
          ]}
        >
          {/* Circular Selection Marker Dot near top of Selected Bar */}
          {isSelected && (
            <Animated.View
              style={[
                styles.selectionDot,
                {
                  width: dotSize,
                  height: dotSize,
                  borderRadius: dotSize / 2,
                  marginTop: Math.max(5, barWidth * 0.18),
                  opacity: dotOpacity,
                },
              ]}
            />
          )}
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  barSlot: {
    height: "100%",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  barWrapper: {
    justifyContent: "flex-end",
    alignItems: "center",
  },
  barCapsule: {
    alignItems: "center",
    justifyContent: "flex-start",
    overflow: "hidden",
  },
  selectionDot: {
    backgroundColor: "#FFFFFF",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.25,
    shadowRadius: 2,
    elevation: 2,
  },
});
