import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { fontSize, fontWeight, radius, spacing } from "@/constants/tokens";
import { useColors } from "@/hooks/useColors";
import { currencySymbol, money } from "@/utils/format";
import type { Currency } from "@/context/FinanceContext";
import {
  computeIllustrativeDailyAverage,
  formatCompactPresetLabel,
  getCurrencyBudgetConfig,
} from "@/services/currencyPresets";
import { hexWithAlpha } from "./onboardingTheme";

const PX_PER_STEP = 14;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

export interface LivingBudgetCardProps {
  currency: Currency;
  amountInput: string;
  onAmountChange: (nextAmount: string) => void;
  onOpenCurrencyPicker: () => void;
}

export function LivingBudgetCard({
  currency,
  amountInput,
  onAmountChange,
  onOpenCurrencyPicker,
}: LivingBudgetCardProps) {
  const colors = useColors();
  const isDark = colors.isDark;
  const reducedMotion = Boolean(useReducedMotion());
  const accent = colors.primary;

  const config = getCurrencyBudgetConfig(currency);
  const symbol = currencySymbol(currency);

  const numericAmount = Math.max(
    0,
    Number(amountInput.replace(/[^0-9.]/g, "")) || 0,
  );
  const dailyAverage = computeIllustrativeDailyAverage(
    numericAmount,
    config.decimals,
  );

  const [isEditing, setIsEditing] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const lastHapticTsRef = useRef(0);

  // Subtle card border focus/active animation
  const activeAnim = useSharedValue(0);
  const amountPulse = useSharedValue(1);

  useEffect(() => {
    activeAnim.set(
      reducedMotion
        ? isEditing
          ? 1
          : 0
        : withTiming(isEditing ? 1 : 0, { duration: 180, easing: EASE_OUT }),
    );
  }, [isEditing, reducedMotion, activeAnim]);

  const fireTickHaptic = useCallback(() => {
    if (Platform.OS === "web") return;
    const now = Date.now();
    if (now - lastHapticTsRef.current < 40) return;
    lastHapticTsRef.current = now;
    void Haptics.selectionAsync().catch(() => {});
  }, []);

  const commitNumericAmount = useCallback(
    (nextVal: number, withPulse: boolean = false) => {
      const clamped = Math.max(0, Math.min(config.maxAmount, nextVal));
      const formatted =
        config.decimals === 0
          ? String(Math.round(clamped))
          : String(Math.round(clamped * 100) / 100);
      onAmountChange(formatted);

      if (withPulse && !reducedMotion) {
        amountPulse.set(0.72);
        amountPulse.set(withTiming(1, { duration: 140, easing: EASE_OUT }));
      }
    },
    [amountPulse, config.decimals, config.maxAmount, onAmountChange, reducedMotion],
  );

  const handleStep = useCallback(
    (direction: -1 | 1) => {
      if (isEditing) return;
      fireTickHaptic();
      commitNumericAmount(numericAmount + direction * config.swipeStep, true);
    },
    [commitNumericAmount, config.swipeStep, fireTickHaptic, isEditing, numericAmount],
  );

  // Lock gesture start amount & step so increment stays stable mid-swipe
  const gestureStartAmount = useSharedValue(numericAmount);
  const gestureStep = useSharedValue(config.swipeStep);
  const gestureLastSteps = useSharedValue(0);

  const panGesture = Gesture.Pan()
    .enabled(!isEditing)
    .activeOffsetX([-8, 8])
    .onStart(() => {
      gestureStartAmount.set(numericAmount);
      gestureStep.set(config.swipeStep);
      gestureLastSteps.set(0);
      if (!reducedMotion) {
        activeAnim.set(withTiming(1, { duration: 150, easing: EASE_OUT }));
      }
    })
    .onUpdate((e) => {
      // Swipe left (negative translationX) -> increase amount
      const stepsDelta = Math.round(-e.translationX / PX_PER_STEP);
      if (stepsDelta !== gestureLastSteps.get()) {
        gestureLastSteps.set(stepsDelta);
        const nextAmt = Math.max(
          0,
          Math.min(
            config.maxAmount,
            gestureStartAmount.get() + stepsDelta * gestureStep.get(),
          ),
        );
        scheduleOnRN(fireTickHaptic);
        scheduleOnRN(commitNumericAmount, nextAmt, false);
      }
    })
    .onFinalize(() => {
      if (!reducedMotion) {
        activeAnim.set(withTiming(0, { duration: 200, easing: EASE_OUT }));
      }
    });

  const surfaceBg = isDark
    ? "rgba(255, 255, 255, 0.06)"
    : "rgba(255, 255, 255, 0.84)";
  const idleBorder = isDark
    ? "rgba(255, 255, 255, 0.14)"
    : hexWithAlpha(accent, 0.20);

  const cardBorderStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(
      activeAnim.get(),
      [0, 1],
      [idleBorder, accent],
    ),
  }));

  const amountAnimStyle = useAnimatedStyle(() => ({
    opacity: amountPulse.get(),
    transform: [{ translateY: reducedMotion ? 0 : (1 - amountPulse.get()) * 3 }],
  }));

  return (
    <Animated.View
      style={[
        styles.card,
        { backgroundColor: surfaceBg },
        cardBorderStyle,
      ]}
    >
      {/* Top Row: Monthly Budget + Currency Selector */}
      <View style={styles.topRow}>
        <Text style={[styles.cardTitle, { color: colors.fgMuted }]}>
          Monthly Budget
        </Text>
        <Pressable
          onPress={onOpenCurrencyPicker}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Select currency"
          style={({ pressed }) => [
            styles.currencyPill,
            {
              backgroundColor: isDark
                ? "rgba(255,255,255,0.08)"
                : hexWithAlpha(accent, 0.10),
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <Text style={[styles.currencyText, { color: colors.fg }]}>
            {currency}
          </Text>
          <Feather name="chevron-down" size={14} color={colors.fgMuted} />
        </Pressable>
      </View>

      {/* Main Amount (Horizontal Swipe + Chevrons + Tap-to-Edit) */}
      <GestureDetector gesture={panGesture}>
        <View style={styles.amountSection}>
          <Pressable
            onPress={() => handleStep(-1)}
            disabled={isEditing || numericAmount <= 0}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Decrease budget"
            style={({ pressed }) => [
              styles.chevronBtn,
              {
                opacity:
                  isEditing || numericAmount <= 0 ? 0.24 : pressed ? 0.7 : 0.85,
              },
            ]}
          >
            <Feather name="chevron-left" size={22} color={colors.fgMuted} />
          </Pressable>

          {isEditing ? (
            <View style={styles.editInputRow}>
              <Text style={[styles.editSymbol, { color: accent }]}>{symbol}</Text>
              <TextInput
                ref={inputRef}
                value={amountInput}
                onChangeText={(txt) => {
                  const cleaned = txt.replace(/[^0-9.]/g, "");
                  const parts = cleaned.split(".");
                  const normalized =
                    parts.length > 2
                      ? `${parts[0]}.${parts.slice(1).join("")}`
                      : cleaned;
                  onAmountChange(normalized);
                }}
                onBlur={() => setIsEditing(false)}
                onSubmitEditing={() => setIsEditing(false)}
                keyboardType={config.decimals === 0 ? "number-pad" : "decimal-pad"}
                returnKeyType="done"
                autoFocus
                style={[styles.editTextInput, { color: colors.fg }]}
                accessibilityLabel="Monthly Budget Amount"
              />
            </View>
          ) : (
            <Pressable
              onPress={() => {
                void Haptics.selectionAsync().catch(() => {});
                setIsEditing(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Monthly budget ${money(numericAmount, currency)}. Tap to edit`}
              style={styles.amountTapTarget}
            >
              <Animated.Text
                style={[styles.mainAmountText, { color: colors.fg }, amountAnimStyle]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {money(numericAmount, currency)}
              </Animated.Text>
            </Pressable>
          )}

          <Pressable
            onPress={() => handleStep(1)}
            disabled={isEditing || numericAmount >= config.maxAmount}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Increase budget"
            style={({ pressed }) => [
              styles.chevronBtn,
              {
                opacity:
                  isEditing || numericAmount >= config.maxAmount
                    ? 0.24
                    : pressed
                      ? 0.7
                      : 0.85,
              },
            ]}
          >
            <Feather name="chevron-right" size={22} color={colors.fgMuted} />
          </Pressable>
        </View>
      </GestureDetector>

      {/* Currency-Aware Quick Presets */}
      <View style={styles.presetsRow}>
        {config.presets.map((presetVal) => {
          const isSelected = Math.abs(numericAmount - presetVal) < 0.01;
          return (
            <Pressable
              key={presetVal}
              onPress={() => {
                setIsEditing(false);
                fireTickHaptic();
                commitNumericAmount(presetVal, true);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={formatCompactPresetLabel(presetVal, symbol)}
              style={({ pressed }) => [
                styles.presetPill,
                {
                  backgroundColor: isSelected
                    ? accent
                    : isDark
                      ? "rgba(255,255,255,0.06)"
                      : hexWithAlpha(accent, 0.08),
                  borderColor: isSelected
                    ? accent
                    : isDark
                      ? "rgba(255,255,255,0.10)"
                      : hexWithAlpha(accent, 0.14),
                  opacity: pressed ? 0.84 : 1,
                },
              ]}
            >
              <Text
                style={[
                  styles.presetText,
                  {
                    color: isSelected
                      ? isDark
                        ? "#090B0A"
                        : "#FFFFFF"
                      : colors.fg,
                  },
                ]}
              >
                {formatCompactPresetLabel(presetVal, symbol)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Bottom Row: Divider + Illustrative Daily Average */}
      <View
        style={[
          styles.divider,
          {
            backgroundColor: isDark
              ? "rgba(255,255,255,0.10)"
              : hexWithAlpha(accent, 0.12),
          },
        ]}
      />
      <View style={styles.bottomRow}>
        <Text style={[styles.dailyLabel, { color: colors.fgMuted }]}>
          Daily average · 30 days
        </Text>
        <Text style={[styles.dailyValue, { color: accent }]}>
          {money(dailyAverage, currency)}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: "100%",
    borderRadius: 22,
    borderWidth: 1.5,
    padding: spacing[5],
    gap: spacing[4],
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardTitle: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  currencyPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  currencyText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  amountSection: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing[2],
  },
  chevronBtn: {
    width: 36,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  amountTapTarget: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing[2],
  },
  mainAmountText: {
    fontSize: 38,
    lineHeight: 46,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
    letterSpacing: -1,
    textAlign: "center",
  },
  editInputRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  editSymbol: {
    fontSize: 30,
    fontWeight: fontWeight.bold,
  },
  editTextInput: {
    fontSize: 36,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
    letterSpacing: -1,
    minWidth: 110,
    textAlign: "center",
    paddingVertical: 2,
  },
  presetsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[2] + 2,
  },
  presetPill: {
    flex: 1,
    height: 36,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  presetText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
  },
  divider: {
    height: 1,
    width: "100%",
  },
  bottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dailyLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  dailyValue: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
});
