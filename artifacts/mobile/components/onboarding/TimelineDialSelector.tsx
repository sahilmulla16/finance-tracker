import React, { useCallback, useEffect, useMemo } from "react";
import {
  Platform,
  Pressable,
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
  interpolateColor,
  SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { fontWeight, spacing } from "@/constants/tokens";
import { useColors } from "@/hooks/useColors";
import { hexWithAlpha } from "./onboardingTheme";
import {
  normalizeLegacyTimelineId,
  type OnboardingTimelineId,
  type OnboardingTimelineOption,
} from "@/services/onboardingCatalog";

const DIAL_RADIUS = 310;
const DIAL_DIAMETER = DIAL_RADIUS * 2;
const VIEWPORT_HEIGHT = 202;
const DIAL_TOP_OFFSET = 26;
const DEG_PER_STEP = 11;
const PX_PER_STEP = 44;
const SPOKE_WIDTH = 44;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

function clamp(val: number, min: number, max: number): number {
  "worklet";
  return Math.max(min, Math.min(max, val));
}

function rubberBand(val: number, min: number, max: number): number {
  "worklet";
  if (val < min) return min - (min - val) * 0.24;
  if (val > max) return max + (val - max) * 0.24;
  return val;
}

interface DialSpokeProps {
  angleDeg: number;
  stepFloat: number;
  isMajor: boolean;
  optionIdx?: number;
  option?: OnboardingTimelineOption;
  activeIndexFloat: SharedValue<number>;
  baseTickColor: string;
  baseLabelColor: string;
  accent: string;
  reducedMotion: boolean;
  onSelectIndex: (idx: number) => void;
}

const DialSpoke = React.memo(function DialSpoke({
  angleDeg,
  stepFloat,
  isMajor,
  optionIdx,
  option,
  activeIndexFloat,
  baseTickColor,
  baseLabelColor,
  accent,
  reducedMotion,
  onSelectIndex,
}: DialSpokeProps) {
  const spokeOpacityStyle = useAnimatedStyle(() => {
    const dist = Math.abs(stepFloat - activeIndexFloat.get());
    return {
      opacity: interpolate(
        dist,
        [0, 1.6, 4.6],
        [1, 0.68, 0.14],
        Extrapolation.CLAMP,
      ),
    };
  });

  const tickAnimStyle = useAnimatedStyle(() => {
    const dist = Math.abs(stepFloat - activeIndexFloat.get());
    const focus = clamp(1 - dist / 0.65, 0, 1);
    const scaleY = reducedMotion
      ? 1
      : interpolate(dist, [0, 0.8, 2.4], [1.34, 1.08, 0.94], Extrapolation.CLAMP);

    return {
      backgroundColor: interpolateColor(focus, [0, 1], [baseTickColor, accent]),
      transform: [{ scaleY }],
    };
  });

  const labelAnimStyle = useAnimatedStyle(() => {
    const dist = Math.abs(stepFloat - activeIndexFloat.get());
    const focus = clamp(1 - dist / 0.65, 0, 1);
    const scale = reducedMotion
      ? 1
      : interpolate(dist, [0, 0.9, 2.5], [1.14, 1, 0.92], Extrapolation.CLAMP);

    return {
      color: interpolateColor(focus, [0, 1], [baseLabelColor, accent]),
      transform: [{ scale }],
    };
  });

  return (
    <Animated.View
      style={[
        styles.spokeContainer,
        { transform: [{ rotate: `${angleDeg}deg` }] },
        spokeOpacityStyle,
      ]}
      pointerEvents={option ? "box-none" : "none"}
    >
      <Animated.View
        style={[
          isMajor ? styles.majorTick : styles.minorTick,
          { transformOrigin: "top center" },
          tickAnimStyle,
        ]}
      />
      {option && optionIdx !== undefined ? (
        <Pressable
          onPress={() => onSelectIndex(optionIdx)}
          hitSlop={10}
          style={styles.labelTapArea}
          accessibilityRole="button"
          accessibilityLabel={`${option.valueText} ${option.unit}`}
        >
          <Animated.Text style={[styles.dialLabel, labelAnimStyle]}>
            {option.dialLabel}
          </Animated.Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );
});

export interface TimelineDialSelectorProps {
  options: OnboardingTimelineOption[];
  selectedId?: OnboardingTimelineId;
  onSelect: (id: OnboardingTimelineId) => void;
  active?: boolean;
}

export function TimelineDialSelector({
  options,
  selectedId,
  onSelect,
  active = true,
}: TimelineDialSelectorProps) {
  const colors = useColors();
  const isDark = colors.isDark;
  const reducedMotion = Boolean(useReducedMotion());
  const { width: windowWidth } = useWindowDimensions();
  const accent = colors.primary;

  const maxIdx = Math.max(0, options.length - 1);
  const normalizedSelected = normalizeLegacyTimelineId(selectedId);
  const foundIdx = options.findIndex((o) => o.id === normalizedSelected);
  const currentIdx = foundIdx >= 0 ? foundIdx : Math.min(3, maxIdx); // Default: 3 Months
  const currentOption = options[currentIdx] || options[0];

  const activeIndexFloat = useSharedValue(currentIdx);
  const dragStartIndex = useSharedValue(currentIdx);
  const lastHapticIndex = useSharedValue(currentIdx);
  const lastHapticTs = useSharedValue(0);
  const lastCommitted = useSharedValue(currentIdx);
  const prevUnit = useSharedValue(currentOption.unit);
  const maxIdxSv = useSharedValue(maxIdx);
  const reducedMotionSv = useSharedValue(reducedMotion);

  useEffect(() => {
    maxIdxSv.set(maxIdx);
    reducedMotionSv.set(reducedMotion);
  }, [maxIdx, maxIdxSv, reducedMotion, reducedMotionSv]);

  // Directional rolling-digit & stationary indicator pulse shared values
  const digitOpacity = useSharedValue(1);
  const digitTranslateY = useSharedValue(0);
  const unitOpacity = useSharedValue(1);
  const indicatorDotScale = useSharedValue(1);

  // Sync external selection changes
  useEffect(() => {
    if (foundIdx >= 0 && foundIdx !== lastCommitted.get()) {
      const dir = foundIdx > lastCommitted.get() ? 1 : -1;
      lastCommitted.set(foundIdx);
      lastHapticIndex.set(foundIdx);
      activeIndexFloat.set(
        reducedMotion
          ? foundIdx
          : withTiming(foundIdx, { duration: 240, easing: EASE_OUT }),
      );
      if (!reducedMotion && active) {
        cancelAnimation(digitOpacity);
        cancelAnimation(digitTranslateY);
        digitOpacity.set(0.25);
        digitTranslateY.set(dir * 16);
        digitOpacity.set(withTiming(1, { duration: 150, easing: EASE_OUT }));
        digitTranslateY.set(withTiming(0, { duration: 150, easing: EASE_OUT }));
      }
    }
  }, [
    foundIdx,
    active,
    activeIndexFloat,
    lastCommitted,
    lastHapticIndex,
    reducedMotion,
    digitOpacity,
    digitTranslateY,
  ]);

  // Animate unit label only when its text changes (Week <-> Month <-> Months)
  useEffect(() => {
    if (prevUnit.get() !== currentOption.unit) {
      prevUnit.set(currentOption.unit);
      if (!reducedMotion && active) {
        cancelAnimation(unitOpacity);
        unitOpacity.set(0.3);
        unitOpacity.set(withTiming(1, { duration: 160, easing: EASE_OUT }));
      }
    }
  }, [currentOption.unit, active, prevUnit, reducedMotion, unitOpacity]);

  const fireSelectionFeedback = useCallback(() => {
    if (!reducedMotion) {
      cancelAnimation(indicatorDotScale);
      indicatorDotScale.set(
        withSequence(
          withTiming(1.28, { duration: 65, easing: EASE_OUT }),
          withTiming(1, { duration: 115, easing: EASE_OUT }),
        ),
      );
    }
    if (Platform.OS === "web") return;
    const now = Date.now();
    if (now - lastHapticTs.get() < 36) return;
    lastHapticTs.set(now);
    void Haptics.selectionAsync().catch(() => {});
  }, [indicatorDotScale, lastHapticTs, reducedMotion]);

  const commitIndex = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(maxIdx, idx));
      const opt = options[clamped];
      if (!opt) return;
      if (lastCommitted.get() !== clamped) {
        const dir = clamped > lastCommitted.get() ? 1 : -1;
        lastCommitted.set(clamped);
        fireSelectionFeedback();
        if (!reducedMotion) {
          cancelAnimation(digitOpacity);
          cancelAnimation(digitTranslateY);
          digitOpacity.set(0.25);
          digitTranslateY.set(dir * 16);
          digitOpacity.set(withTiming(1, { duration: 150, easing: EASE_OUT }));
          digitTranslateY.set(withTiming(0, { duration: 150, easing: EASE_OUT }));
        }
      }
      onSelect(opt.id);
    },
    [
      digitOpacity,
      digitTranslateY,
      fireSelectionFeedback,
      lastCommitted,
      maxIdx,
      onSelect,
      options,
      reducedMotion,
    ],
  );

  const selectIndexSmooth = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(maxIdx, idx));
      lastHapticIndex.set(clamped);
      cancelAnimation(activeIndexFloat);
      activeIndexFloat.set(
        reducedMotion
          ? clamped
          : withTiming(clamped, { duration: 240, easing: EASE_OUT }),
      );
      commitIndex(clamped);
    },
    [activeIndexFloat, commitIndex, lastHapticIndex, maxIdx, reducedMotion],
  );

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-5, 5])
        .onStart(() => {
          cancelAnimation(activeIndexFloat);
          dragStartIndex.set(activeIndexFloat.get());
        })
        .onUpdate((e) => {
          // Swipe left (negative translationX) -> larger duration (index increases)
          const rawIdx = dragStartIndex.get() - e.translationX / PX_PER_STEP;
          const resisted = rubberBand(rawIdx, 0, maxIdxSv.get());
          activeIndexFloat.set(resisted);

          const nearest = clamp(Math.round(resisted), 0, maxIdxSv.get());
          if (nearest !== lastHapticIndex.get()) {
            lastHapticIndex.set(nearest);
            scheduleOnRN(commitIndex, nearest);
          }
        })
        .onEnd((e) => {
          const projected =
            activeIndexFloat.get() - (e.velocityX * 0.08) / PX_PER_STEP;
          const targetIdx = clamp(Math.round(projected), 0, maxIdxSv.get());
          lastHapticIndex.set(targetIdx);

          if (reducedMotionSv.get()) {
            activeIndexFloat.set(targetIdx);
          } else {
            activeIndexFloat.set(
              withSpring(targetIdx, {
                duration: 260,
                dampingRatio: 0.92,
                overshootClamping: true,
              }),
            );
          }
          scheduleOnRN(commitIndex, targetIdx);
        }),
    [
      activeIndexFloat,
      commitIndex,
      dragStartIndex,
      lastHapticIndex,
      maxIdxSv,
      reducedMotionSv,
    ],
  );

  const dialRotateStyle = useAnimatedStyle(() => {
    const deg = -activeIndexFloat.get() * DEG_PER_STEP;
    return {
      transform: [{ rotate: `${deg}deg` }],
    };
  });

  const digitStyle = useAnimatedStyle(() => ({
    opacity: digitOpacity.get(),
    transform: [{ translateY: digitTranslateY.get() }],
  }));

  const unitStyle = useAnimatedStyle(() => ({
    opacity: unitOpacity.get(),
  }));

  const indicatorDotStyle = useAnimatedStyle(() => ({
    transform: [{ scale: indicatorDotScale.get() }],
  }));

  // Precompute radial minor & major ticks around the upper arc
  const ticks = useMemo(() => {
    const items: {
      angleDeg: number;
      isMajor: boolean;
      optionIdx?: number;
      stepFloat: number;
    }[] = [];
    const totalMinorSteps = maxIdx * 4;
    for (let m = 0; m <= totalMinorSteps; m++) {
      const isMajor = m % 4 === 0;
      const stepFloat = m / 4;
      const angleDeg = stepFloat * DEG_PER_STEP;
      items.push({
        angleDeg,
        isMajor,
        optionIdx: isMajor ? m / 4 : undefined,
        stepFloat,
      });
    }
    return items;
  }, [maxIdx]);

  const dialArcBorder = isDark
    ? hexWithAlpha(accent, 0.22)
    : hexWithAlpha(accent, 0.18);
  const minorTickColor = isDark
    ? hexWithAlpha(accent, 0.28)
    : hexWithAlpha(accent, 0.22);
  const majorTickColor = isDark
    ? hexWithAlpha(accent, 0.54)
    : hexWithAlpha(accent, 0.46);

  // Single unified horizontal center coordinate (exact pixel center for needle & dial)
  const centerX = Math.round(windowWidth / 2);
  const dialLeft = centerX - DIAL_RADIUS;

  return (
    <View
      style={styles.container}
      accessible={true}
      accessibilityRole="adjustable"
      accessibilityLabel={`Progress timeline: ${currentOption.valueText} ${currentOption.unit}`}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === "increment") {
          selectIndexSmooth(currentIdx + 1);
        } else if (e.nativeEvent.actionName === "decrement") {
          selectIndexSmooth(currentIdx - 1);
        }
      }}
    >
      {/* Dominant Central Duration Display (96sp + 22sp Unit) */}
      <View style={styles.readoutCenter}>
        <View style={styles.digitClipBox}>
          <Animated.Text
            style={[styles.readoutValue, { color: accent }, digitStyle]}
          >
            {currentOption.valueText}
          </Animated.Text>
        </View>
        <Animated.Text
          style={[styles.readoutUnit, { color: colors.fg }, unitStyle]}
        >
          {currentOption.unit}
        </Animated.Text>
      </View>

      {/* Transparent Camera-Zoom-Inspired Partial Curved Rotary Dial */}
      <GestureDetector gesture={panGesture}>
        <View
          style={[styles.dialViewport, { width: windowWidth }]}
          // @ts-ignore web keyboard navigation support
          onKeyDown={
            Platform.OS === "web"
              ? (e: { key: string }) => {
                  if (e.key === "ArrowRight") selectIndexSmooth(currentIdx + 1);
                  if (e.key === "ArrowLeft") selectIndexSmooth(currentIdx - 1);
                }
              : undefined
          }
        >
          {/* Stationary Central Selection Needle aligned to exact centerX */}
          <View
            style={[styles.centerNeedleWrap, { left: centerX - 4 }]}
            pointerEvents="none"
          >
            <Animated.View
              style={[
                styles.centerNeedleDot,
                { backgroundColor: accent },
                indicatorDotStyle,
              ]}
            />
            <View style={[styles.centerNeedleLine, { backgroundColor: accent }]} />
          </View>

          {/* Transparent Rotating Dial (borderless wrapper so rotation origin & spoke centers match centerX) */}
          <Animated.View
            style={[
              styles.dialCircle,
              {
                left: dialLeft,
                top: DIAL_TOP_OFFSET,
              },
              dialRotateStyle,
            ]}
          >
            {/* Non-offsetting arc outline */}
            <View
              pointerEvents="none"
              style={[styles.dialArcOutline, { borderColor: dialArcBorder }]}
            />

            {ticks.map((tick, idx) => (
              <DialSpoke
                key={idx}
                angleDeg={tick.angleDeg}
                stepFloat={tick.stepFloat}
                isMajor={tick.isMajor}
                optionIdx={tick.optionIdx}
                option={
                  tick.optionIdx !== undefined
                    ? options[tick.optionIdx]
                    : undefined
                }
                activeIndexFloat={activeIndexFloat}
                baseTickColor={tick.isMajor ? majorTickColor : minorTickColor}
                baseLabelColor={colors.fgMuted}
                accent={accent}
                reducedMotion={reducedMotion}
                onSelectIndex={selectIndexSmooth}
              />
            ))}
          </Animated.View>
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    alignItems: "center",
    gap: spacing[5],
  },
  readoutCenter: {
    alignItems: "center",
    justifyContent: "center",
    minWidth: 140,
  },
  digitClipBox: {
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 106,
  },
  readoutValue: {
    fontSize: 96,
    lineHeight: 104,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
    letterSpacing: -3,
    textAlign: "center",
  },
  readoutUnit: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: fontWeight.semibold,
    letterSpacing: 0.2,
    marginTop: 2,
  },
  dialViewport: {
    height: VIEWPORT_HEIGHT,
    overflow: "hidden",
    position: "relative",
    backgroundColor: "transparent",
  },
  centerNeedleWrap: {
    position: "absolute",
    top: 2,
    width: 8,
    alignItems: "center",
    zIndex: 20,
  },
  centerNeedleDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginBottom: 3,
  },
  centerNeedleLine: {
    width: 2.5,
    height: 32,
    borderRadius: 1.5,
  },
  dialCircle: {
    position: "absolute",
    width: DIAL_DIAMETER,
    height: DIAL_DIAMETER,
    backgroundColor: "transparent",
  },
  dialArcOutline: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: DIAL_RADIUS,
    borderWidth: 1,
  },
  spokeContainer: {
    position: "absolute",
    top: 0,
    left: DIAL_RADIUS - SPOKE_WIDTH / 2,
    width: SPOKE_WIDTH,
    height: DIAL_DIAMETER,
    alignItems: "center",
  },
  majorTick: {
    width: 2,
    height: 18,
    borderRadius: 1,
    marginTop: 10,
  },
  minorTick: {
    width: 1.5,
    height: 9,
    borderRadius: 1,
    marginTop: 14,
  },
  labelTapArea: {
    marginTop: 8,
    paddingHorizontal: 4,
    paddingVertical: 4,
    alignItems: "center",
  },
  dialLabel: {
    fontSize: 16,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
  },
});
