import React, { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  cancelAnimation,
  Easing,
  Extrapolation,
  interpolate,
  SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { fontWeight } from "@/constants/tokens";
import { useColors } from "@/hooks/useColors";
import { currencySymbol } from "@/utils/format";
import type { Currency } from "@/context/FinanceContext";
import {
  formatCompactPresetLabel,
  getAdaptiveRulerScale,
  getCurrencyBudgetConfig,
  type AdaptiveRulerScale,
} from "@/services/currencyPresets";
import { hexWithAlpha } from "./onboardingTheme";

const TICK_SPACING = 14;
const RULER_HEIGHT = 78;
const VISIBLE_MINOR_HALF = 15;
const RENDER_BUFFER_HALF = 28;
const ANCHOR_SHIFT_THRESHOLD = 10;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

interface RulerCallbacks {
  onAmountChange: (nextAmount: number) => void;
  setActiveScale: (scale: AdaptiveRulerScale) => void;
  currency: Currency;
}

const rulerCallbackRegistry = new Map<symbol, RulerCallbacks>();

interface RulerTickItemProps {
  tickIndex: number;
  value: number;
  isMajor: boolean;
  symbol: string;
  accent: string;
  minorColor: string;
  majorColor: string;
  mutedTextColor: string;
  centerX: number;
  liveTickFloat: SharedValue<number>;
  reducedMotion: boolean;
}

const RulerTickItem = memo(function RulerTickItem({
  tickIndex,
  value,
  isMajor,
  symbol,
  accent,
  minorColor,
  majorColor,
  mutedTextColor,
  centerX,
  liveTickFloat,
  reducedMotion,
}: RulerTickItemProps) {
  const slotStyle = useAnimatedStyle(() => {
    const offset = tickIndex - liveTickFloat.get();
    const dist = Math.abs(offset);
    const edgeFade = interpolate(
      dist,
      [0, VISIBLE_MINOR_HALF * 0.65, VISIBLE_MINOR_HALF],
      [1, 0.55, 0.06],
      Extrapolation.CLAMP,
    );
    return {
      transform: [{ translateX: centerX + offset * TICK_SPACING - 24 }],
      opacity: edgeFade,
    };
  });

  const barStyle = useAnimatedStyle(() => {
    const dist = Math.abs(tickIndex - liveTickFloat.get());
    const scaleY = reducedMotion
      ? 1
      : interpolate(dist, [0, 1.5, 4], [1.26, 1.08, 0.96], Extrapolation.CLAMP);
    const isNearCenter = dist < 0.5;
    return {
      backgroundColor: isNearCenter
        ? accent
        : isMajor
          ? majorColor
          : minorColor,
      transform: [{ scaleY }],
    };
  });

  return (
    <Animated.View style={[styles.tickSlot, slotStyle]}>
      <Animated.View
        style={[isMajor ? styles.majorTick : styles.minorTick, barStyle]}
      />
      {isMajor ? (
        <Text
          style={[styles.tickLabel, { color: mutedTextColor }]}
          numberOfLines={1}
        >
          {value === 0 ? `${symbol}0` : formatCompactPresetLabel(value, symbol)}
        </Text>
      ) : null}
    </Animated.View>
  );
});

export interface HorizontalBudgetRulerProps {
  currency: Currency;
  amount: number;
  onAmountChange: (nextAmount: number) => void;
  disabled?: boolean;
}

export function HorizontalBudgetRuler({
  currency,
  amount,
  onAmountChange,
  disabled = false,
}: HorizontalBudgetRulerProps) {
  const colors = useColors();
  const isDark = colors.isDark;
  const reducedMotion = Boolean(useReducedMotion());
  const { width: windowWidth } = useWindowDimensions();
  const accent = colors.primary;

  const config = getCurrencyBudgetConfig(currency);
  const symbol = currencySymbol(currency);

  const [instanceKey] = useState(() => Symbol("HorizontalBudgetRuler"));
  const [activeScale, setActiveScale] = useState<AdaptiveRulerScale>(() =>
    getAdaptiveRulerScale(currency, amount),
  );

  // Use SharedValues instead of useRef so worklets never capture/mutate JS ref objects
  const isDragging = useSharedValue(false);
  const lastHapticTs = useSharedValue(0);
  const lastCommittedAmount = useSharedValue(amount);

  const minorIncrement = activeScale.minorIncrement;
  const maxTicks = Math.floor(config.maxAmount / minorIncrement);
  const propTickFloat = amount / minorIncrement;

  const liveTickFloat = useSharedValue(propTickFloat);
  const gestureStartTick = useSharedValue(propTickFloat);
  const gestureLastTick = useSharedValue(Math.round(propTickFloat));
  const needlePulse = useSharedValue(1);

  const maxTicksSv = useSharedValue(maxTicks);
  const minorIncrementSv = useSharedValue(minorIncrement);
  const maxAmountSv = useSharedValue(config.maxAmount);
  const decimalsSv = useSharedValue(config.decimals);
  const reducedMotionSv = useSharedValue(reducedMotion);

  const [anchorTick, setAnchorTick] = useState(() => Math.round(propTickFloat));

  useEffect(() => {
    rulerCallbackRegistry.set(instanceKey, {
      onAmountChange,
      setActiveScale,
      currency,
    });
  }, [instanceKey, onAmountChange, currency]);

  useEffect(() => {
    return () => {
      rulerCallbackRegistry.delete(instanceKey);
    };
  }, [instanceKey]);

  useEffect(() => {
    maxTicksSv.set(maxTicks);
    minorIncrementSv.set(minorIncrement);
    maxAmountSv.set(config.maxAmount);
    decimalsSv.set(config.decimals);
    reducedMotionSv.set(reducedMotion);
  }, [
    maxTicks,
    minorIncrement,
    config.maxAmount,
    config.decimals,
    reducedMotion,
    maxTicksSv,
    minorIncrementSv,
    maxAmountSv,
    decimalsSv,
    reducedMotionSv,
  ]);

  useEffect(() => {
    if (!isDragging.get()) {
      setActiveScale(getAdaptiveRulerScale(currency, amount));
      lastCommittedAmount.set(amount);
    }
  }, [currency, amount, isDragging, lastCommittedAmount]);

  // Keep ruler synced when amount changes via manual entry or currency switch
  useEffect(() => {
    if (!isDragging.get()) {
      cancelAnimation(liveTickFloat);
      liveTickFloat.set(
        reducedMotion
          ? propTickFloat
          : withTiming(propTickFloat, { duration: 160, easing: EASE_OUT }),
      );
    }
  }, [propTickFloat, liveTickFloat, reducedMotion, isDragging]);

  // Shift anchorTick in larger chunks so ticks never unmount/remount on every tick during fast swipes
  useEffect(() => {
    const rounded = Math.round(propTickFloat);
    if (Math.abs(rounded - anchorTick) >= ANCHOR_SHIFT_THRESHOLD) {
      setAnchorTick(rounded);
    }
  }, [propTickFloat, anchorTick]);

  const pulseCenterNeedle = useCallback(() => {
    if (reducedMotionSv.get()) return;
    cancelAnimation(needlePulse);
    needlePulse.set(
      withSequence(
        withTiming(1.16, { duration: 75, easing: EASE_OUT }),
        withTiming(1, { duration: 120, easing: EASE_OUT }),
      ),
    );
  }, [needlePulse, reducedMotionSv]);

  const fireTickHaptic = useCallback(() => {
    if (Platform.OS === "web") return;
    const now = Date.now();
    if (now - lastHapticTs.get() < 38) return;
    lastHapticTs.set(now);
    void Haptics.selectionAsync().catch(() => {});
  }, [lastHapticTs]);

  const commitTickIndex = useCallback(
    (tickIdx: number) => {
      const clampedTick = Math.max(0, Math.min(maxTicksSv.get(), tickIdx));
      const maxAmt = maxAmountSv.get();
      const nextAmt = Math.max(
        0,
        Math.min(maxAmt, clampedTick * minorIncrementSv.get()),
      );
      const formatted =
        decimalsSv.get() === 0
          ? Math.round(nextAmt)
          : Math.round(nextAmt * 100) / 100;

      if (formatted !== lastCommittedAmount.get()) {
        lastCommittedAmount.set(formatted);
        fireTickHaptic();
        pulseCenterNeedle();
        rulerCallbackRegistry.get(instanceKey)?.onAmountChange(formatted);
      }
    },
    [
      decimalsSv,
      fireTickHaptic,
      instanceKey,
      lastCommittedAmount,
      maxAmountSv,
      maxTicksSv,
      minorIncrementSv,
      pulseCenterNeedle,
    ],
  );

  const finishGesture = useCallback(
    (finalTick: number) => {
      const finalAmt = Math.max(
        0,
        Math.min(maxAmountSv.get(), finalTick * minorIncrementSv.get()),
      );
      const entry = rulerCallbackRegistry.get(instanceKey);
      if (entry) {
        entry.setActiveScale(getAdaptiveRulerScale(entry.currency, finalAmt));
      }
      setAnchorTick(finalTick);
    },
    [instanceKey, maxAmountSv, minorIncrementSv],
  );

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!disabled)
        .activeOffsetX([-5, 5])
        .onStart(() => {
          isDragging.set(true);
          cancelAnimation(liveTickFloat);
          const cur = liveTickFloat.get();
          gestureStartTick.set(cur);
          gestureLastTick.set(Math.round(cur));
        })
        .onUpdate((e) => {
          // Swipe left (negative translationX) -> increase amount
          const rawTick =
            gestureStartTick.get() - e.translationX / TICK_SPACING;
          const clampedTick = Math.max(
            0,
            Math.min(maxTicksSv.get(), rawTick),
          );
          liveTickFloat.set(clampedTick);

          const nearest = Math.round(clampedTick);
          if (nearest !== gestureLastTick.get()) {
            gestureLastTick.set(nearest);
            scheduleOnRN(commitTickIndex, nearest);
          }
        })
        .onEnd((e) => {
          // Controlled momentum + smooth magnetic snap
          const projected =
            liveTickFloat.get() - (e.velocityX * 0.085) / TICK_SPACING;
          const targetTick = Math.max(
            0,
            Math.min(maxTicksSv.get(), Math.round(projected)),
          );

          if (targetTick !== gestureLastTick.get()) {
            gestureLastTick.set(targetTick);
            scheduleOnRN(commitTickIndex, targetTick);
          }

          if (reducedMotionSv.get()) {
            liveTickFloat.set(targetTick);
            isDragging.set(false);
            scheduleOnRN(finishGesture, targetTick);
          } else {
            liveTickFloat.set(
              withSpring(
                targetTick,
                {
                  duration: 260,
                  dampingRatio: 0.92,
                  overshootClamping: true,
                },
                (finished) => {
                  "worklet";
                  if (finished) {
                    isDragging.set(false);
                    scheduleOnRN(finishGesture, targetTick);
                  }
                },
              ),
            );
          }
        }),
    [
      commitTickIndex,
      disabled,
      finishGesture,
      gestureLastTick,
      gestureStartTick,
      isDragging,
      liveTickFloat,
      maxTicksSv,
      reducedMotionSv,
    ],
  );

  const needleAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: needlePulse.get() }],
  }));

  const ticks = useMemo(() => {
    const list: { tickIndex: number; value: number; isMajor: boolean }[] = [];
    for (
      let offset = -RENDER_BUFFER_HALF;
      offset <= RENDER_BUFFER_HALF;
      offset++
    ) {
      const tickIndex = anchorTick + offset;
      if (tickIndex < 0) continue;
      const value = tickIndex * minorIncrement;
      const isMajor = tickIndex % activeScale.minorPerMajor === 0;
      list.push({ tickIndex, value, isMajor });
    }
    return list;
  }, [activeScale.minorPerMajor, anchorTick, minorIncrement]);

  const minorColor = isDark
    ? "rgba(255, 255, 255, 0.24)"
    : hexWithAlpha(accent, 0.24);
  const majorColor = isDark
    ? "rgba(255, 255, 255, 0.54)"
    : hexWithAlpha(accent, 0.52);

  return (
    <View style={styles.container}>
      <GestureDetector gesture={panGesture}>
        <View style={[styles.viewport, { width: windowWidth }]}>
          {/* Stationary Central Selection Indicator */}
          <Animated.View
            style={[styles.centerMarkerWrap, needleAnimStyle]}
            pointerEvents="none"
          >
            <View style={[styles.centerNeedle, { backgroundColor: accent }]} />
          </Animated.View>

          {/* Transparent Moving Ruler Ticks */}
          <View style={styles.ticksLayer} pointerEvents="none">
            {ticks.map((t) => (
              <RulerTickItem
                key={t.tickIndex}
                tickIndex={t.tickIndex}
                value={t.value}
                isMajor={t.isMajor}
                symbol={symbol}
                accent={accent}
                minorColor={minorColor}
                majorColor={majorColor}
                mutedTextColor={colors.fgMuted}
                centerX={windowWidth / 2}
                liveTickFloat={liveTickFloat}
                reducedMotion={reducedMotion}
              />
            ))}
          </View>
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    alignItems: "center",
  },
  viewport: {
    height: RULER_HEIGHT,
    overflow: "hidden",
    position: "relative",
    backgroundColor: "transparent",
  },
  centerMarkerWrap: {
    position: "absolute",
    top: 4,
    left: "50%",
    marginLeft: -1.5,
    width: 3,
    alignItems: "center",
    zIndex: 10,
  },
  centerNeedle: {
    width: 3,
    height: 36,
    borderRadius: 1.5,
  },
  ticksLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  tickSlot: {
    position: "absolute",
    top: 10,
    left: 0,
    width: 48,
    alignItems: "center",
  },
  majorTick: {
    width: 2,
    height: 24,
    borderRadius: 1,
  },
  minorTick: {
    width: 1.5,
    height: 13,
    borderRadius: 1,
    marginTop: 5.5,
  },
  tickLabel: {
    marginTop: 7,
    fontSize: 11,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
  },
});
