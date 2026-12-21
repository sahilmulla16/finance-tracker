import React, { memo, useCallback, useEffect } from "react";
import { Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import * as Haptics from "expo-haptics";
import Animated, {
  cancelAnimation,
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, {
  ClipPath,
  Defs,
  G,
  Rect,
  Text as SvgText,
} from "react-native-svg";
import { useColors } from "@/hooks/useColors";
import { hexWithAlpha } from "../onboardingTheme";

const AnimatedG = Animated.createAnimatedComponent(G);
const AnimatedRect = Animated.createAnimatedComponent(Rect);

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);

// Compact SVG coordinate space (unchanged horizontal width, ~32% taller wallet body)
const VB_W = 240;
const VB_H = 258;
const SLOT_Y = 126; // Top lip of the wallet front body

export interface WalletStackVisualProps {
  active: boolean;
}

export const WalletStackVisual = memo(function WalletStackVisual({
  active,
}: WalletStackVisualProps) {
  const colors = useColors();
  const reducedMotion = Boolean(useReducedMotion());
  const { width } = useWindowDimensions();
  const accent = colors.primary;
  const isDark = colors.isDark;

  // Compact overall footprint (~22% smaller than 250dp hero)
  const renderWidth = Math.min(204, Math.round(width * 0.54));
  const renderHeight = Math.round((renderWidth * VB_H) / VB_W);

  const walletEntrance = useSharedValue(reducedMotion ? 1 : 0);
  const savingsSlide = useSharedValue(reducedMotion ? 1 : 0);
  const savingsProgress = useSharedValue(reducedMotion ? 1 : 0);
  const expensesSlide = useSharedValue(reducedMotion ? 1 : 0);
  const expensesBars = useSharedValue(reducedMotion ? 1 : 0);
  const moneySlide = useSharedValue(reducedMotion ? 1 : 0);
  const settlePulse = useSharedValue(0);
  const idleFloat = useSharedValue(0);
  const isMountedActive = useSharedValue(active ? 1 : 0);

  const triggerCompletionHaptic = useCallback(() => {
    if (Platform.OS === "web") return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }, []);

  useEffect(() => {
    isMountedActive.set(active ? 1 : 0);

    const all = [
      walletEntrance,
      savingsSlide,
      savingsProgress,
      expensesSlide,
      expensesBars,
      moneySlide,
      settlePulse,
      idleFloat,
    ];

    if (reducedMotion) {
      all.forEach((sv) => cancelAnimation(sv));
      walletEntrance.set(1);
      savingsSlide.set(1);
      savingsProgress.set(1);
      expensesSlide.set(1);
      expensesBars.set(1);
      moneySlide.set(1);
      settlePulse.set(0);
      idleFloat.set(0);
      return;
    }

    if (!active) {
      all.forEach((sv) => {
        cancelAnimation(sv);
        sv.set(0);
      });
      return;
    }

    all.forEach((sv) => {
      cancelAnimation(sv);
      sv.set(0);
    });

    // Phase 1 — Wallet Entrance (0-500ms)
    walletEntrance.set(withTiming(1, { duration: 480, easing: EASE_OUT }));

    // Phase 2 — Savings Card (500-1100ms)
    savingsSlide.set(
      withDelay(500, withTiming(1, { duration: 540, easing: EASE_OUT })),
    );
    savingsProgress.set(
      withDelay(760, withTiming(1, { duration: 360, easing: EASE_OUT })),
    );

    // Phase 3 — Expenses Card (1000-1600ms)
    expensesSlide.set(
      withDelay(1000, withTiming(1, { duration: 540, easing: EASE_OUT })),
    );
    expensesBars.set(
      withDelay(1240, withTiming(1, { duration: 360, easing: EASE_OUT })),
    );

    // Phase 4 — Money Card (1500-2100ms)
    moneySlide.set(
      withDelay(1500, withTiming(1, { duration: 560, easing: EASE_OUT })),
    );

    // Phase 5 — Settlement (2100-2600ms)
    settlePulse.set(
      withDelay(
        2100,
        withSequence(
          withTiming(1, { duration: 220, easing: EASE_OUT }),
          withTiming(0, { duration: 280, easing: EASE_OUT }),
        ),
      ),
    );

    // Phase 6 — Idle Animation (2600ms+, 3.8s gentle float)
    idleFloat.set(
      withDelay(
        2600,
        withRepeat(
          withSequence(
            withTiming(1, { duration: 1900, easing: EASE_IN_OUT }),
            withTiming(0, { duration: 1900, easing: EASE_IN_OUT }),
          ),
          -1,
          false,
        ),
      ),
    );

    const hapticTimer = setTimeout(() => {
      if (isMountedActive.get() === 1) {
        triggerCompletionHaptic();
      }
    }, 2150);

    return () => {
      isMountedActive.set(0);
      clearTimeout(hapticTimer);
      all.forEach((sv) => cancelAnimation(sv));
    };
  }, [
    active,
    reducedMotion,
    walletEntrance,
    savingsSlide,
    savingsProgress,
    expensesSlide,
    expensesBars,
    moneySlide,
    settlePulse,
    idleFloat,
    isMountedActive,
    triggerCompletionHaptic,
  ]);

  // Whole stack entrance + settlement + idle float
  const containerStyle = useAnimatedStyle(() => {
    const enter = walletEntrance.get();
    const settle = settlePulse.get();
    const float = idleFloat.get();

    const enterY = reducedMotion
      ? 0
      : interpolate(enter, [0, 1], [16, 0], Extrapolation.CLAMP);
    const floatY = reducedMotion ? 0 : -float * 3;
    const scale = reducedMotion
      ? 1
      : interpolate(enter, [0, 1], [0.93, 1], Extrapolation.CLAMP) +
        settle * 0.022;

    return {
      opacity: enter,
      transform: [{ translateY: enterY + floatY }, { scale }],
    };
  });

  // Card 1 (Back): Savings — slides from inside taller wallet up to y = 18
  const savingsGroupProps = useAnimatedProps(() => {
    const ty = interpolate(
      savingsSlide.get(),
      [0, 1],
      [122, 0],
      Extrapolation.CLAMP,
    );
    return {
      transform: [{ translateY: ty }],
    };
  });

  const savingsBarProps = useAnimatedProps(() => {
    const w = interpolate(
      savingsProgress.get(),
      [0, 1],
      [12, 86],
      Extrapolation.CLAMP,
    );
    return { width: w };
  });

  // Card 2 (Middle): Expenses — slides from inside taller wallet up to y = 46
  const expensesGroupProps = useAnimatedProps(() => {
    const ty = interpolate(
      expensesSlide.get(),
      [0, 1],
      [96, 0],
      Extrapolation.CLAMP,
    );
    return {
      transform: [{ translateY: ty }],
    };
  });

  const bar1Props = useAnimatedProps(() => {
    const h = interpolate(expensesBars.get(), [0, 1], [2, 12], Extrapolation.CLAMP);
    return { y: 70 - h, height: h };
  });
  const bar2Props = useAnimatedProps(() => {
    const h = interpolate(expensesBars.get(), [0, 1], [2, 18], Extrapolation.CLAMP);
    return { y: 70 - h, height: h };
  });
  const bar3Props = useAnimatedProps(() => {
    const h = interpolate(expensesBars.get(), [0, 1], [2, 10], Extrapolation.CLAMP);
    return { y: 70 - h, height: h };
  });
  const bar4Props = useAnimatedProps(() => {
    const h = interpolate(expensesBars.get(), [0, 1], [2, 15], Extrapolation.CLAMP);
    return { y: 70 - h, height: h };
  });

  // Card 3 (Front): Your Money — slides from inside taller wallet up to y = 74
  const moneyGroupProps = useAnimatedProps(() => {
    const ty = interpolate(
      moneySlide.get(),
      [0, 1],
      [76, 0],
      Extrapolation.CLAMP,
    );
    return {
      transform: [{ translateY: ty }],
    };
  });

  // Theme-aware palette (clean fintech hierarchy)
  const walletBackFill = isDark ? "#131715" : "#0E1A38";
  const walletBodyFill = isDark ? "#1B211E" : "#152652";
  const walletBodyStroke = isDark
    ? "rgba(255, 255, 255, 0.16)"
    : "rgba(255, 255, 255, 0.24)";
  const walletStitch = isDark
    ? "rgba(255, 255, 255, 0.08)"
    : "rgba(255, 255, 255, 0.14)";

  const savingsCardFill = isDark ? "#1E2823" : "#DCE6FB";
  const savingsCardStroke = isDark
    ? hexWithAlpha(accent, 0.35)
    : hexWithAlpha(accent, 0.28);

  const expensesCardFill = isDark ? "#232F29" : "#EAEFF9";
  const expensesCardStroke = isDark
    ? "rgba(255, 255, 255, 0.16)"
    : hexWithAlpha(accent, 0.24);

  const moneyCardFill = isDark ? "#293730" : "#FFFFFF";
  const moneyCardStroke = isDark
    ? hexWithAlpha(accent, 0.52)
    : hexWithAlpha(accent, 0.34);

  const cardTitleColor = isDark ? "#F2F5F3" : "#101C3D";
  const cardMutedColor = isDark
    ? "rgba(242, 245, 243, 0.56)"
    : "rgba(16, 28, 61, 0.56)";
  const trackBg = isDark
    ? "rgba(255, 255, 255, 0.10)"
    : "rgba(16, 28, 61, 0.10)";

  return (
    <View style={styles.wrap}>
      <Animated.View
        style={[{ width: renderWidth, height: renderHeight }, containerStyle]}
      >
        <Svg
          width={renderWidth}
          height={renderHeight}
          viewBox={`0 0 ${VB_W} ${VB_H}`}
        >
          <Defs>
            {/* Strict slot clip: anything below SLOT_Y or outside wallet width is hidden */}
            <ClipPath id="walletPocketSlotClip">
              <Rect x={24} y={0} width={192} height={SLOT_Y + 4} rx={6} />
            </ClipPath>
          </Defs>

          {/* Back lip of the wallet pocket */}
          <Rect
            x={26}
            y={SLOT_Y - 12}
            width={188}
            height={96}
            rx={18}
            fill={walletBackFill}
          />

          {/* Clipped Emerging Card Stack (strict back-to-front Z-order, 1.78-1.82:1 rectangular ratio, rx=7) */}
          <G clipPath="url(#walletPocketSlotClip)">
            {/* 1. Back Card: Savings (146 x 82, ratio 1.78:1) */}
            <AnimatedG animatedProps={savingsGroupProps}>
              <Rect
                x={47}
                y={18}
                width={146}
                height={82}
                rx={7}
                fill={savingsCardFill}
                stroke={savingsCardStroke}
                strokeWidth={1.25}
              />
              <SvgText
                x={59}
                y={33}
                fill={cardTitleColor}
                fontSize={10.5}
                fontWeight="600"
              >
                Savings
              </SvgText>
              <Rect
                x={59}
                y={38}
                width={122}
                height={4.5}
                rx={2.25}
                fill={trackBg}
              />
              <AnimatedRect
                x={59}
                y={38}
                height={4.5}
                rx={2.25}
                fill={accent}
                animatedProps={savingsBarProps}
              />
            </AnimatedG>

            {/* 2. Middle Card: Expenses (162 x 90, ratio 1.80:1) */}
            <AnimatedG animatedProps={expensesGroupProps}>
              <Rect
                x={39}
                y={46}
                width={162}
                height={90}
                rx={7}
                fill={expensesCardFill}
                stroke={expensesCardStroke}
                strokeWidth={1.25}
              />
              <SvgText
                x={52}
                y={63}
                fill={cardTitleColor}
                fontSize={10.5}
                fontWeight="600"
              >
                Expenses
              </SvgText>
              {/* Minimal 4-bar spending indicator */}
              <AnimatedRect
                x={144}
                width={5.5}
                rx={2.75}
                fill={hexWithAlpha(accent, 0.45)}
                animatedProps={bar1Props}
              />
              <AnimatedRect
                x={153.5}
                width={5.5}
                rx={2.75}
                fill={accent}
                animatedProps={bar2Props}
              />
              <AnimatedRect
                x={163}
                width={5.5}
                rx={2.75}
                fill={hexWithAlpha(accent, 0.55)}
                animatedProps={bar3Props}
              />
              <AnimatedRect
                x={172.5}
                width={5.5}
                rx={2.75}
                fill={hexWithAlpha(accent, 0.78)}
                animatedProps={bar4Props}
              />
            </AnimatedG>

            {/* 3. Front Card: Your Money (178 x 98, ratio 1.82:1) */}
            <AnimatedG animatedProps={moneyGroupProps}>
              <Rect
                x={31}
                y={74}
                width={178}
                height={98}
                rx={7}
                fill={moneyCardFill}
                stroke={moneyCardStroke}
                strokeWidth={1.35}
              />
              <SvgText
                x={45}
                y={94}
                fill={cardTitleColor}
                fontSize={11.5}
                fontWeight="700"
              >
                Your Money
              </SvgText>
              {/* Minimal abstract balance bar (no fabricated monetary amounts) */}
              <Rect
                x={45}
                y={103}
                width={66}
                height={5.5}
                rx={2.75}
                fill={accent}
              />
              <Rect
                x={117}
                y={103}
                width={26}
                height={5.5}
                rx={2.75}
                fill={cardMutedColor}
              />
            </AnimatedG>
          </G>

          {/* Wallet Front Body (unchanged width 200, ~32% taller height 116) */}
          <Rect
            x={20}
            y={SLOT_Y}
            width={200}
            height={116}
            rx={22}
            fill={walletBodyFill}
            stroke={walletBodyStroke}
            strokeWidth={1.5}
          />
          {/* Subtle inner pocket stitching line */}
          <Rect
            x={27}
            y={SLOT_Y + 8}
            width={186}
            height={100}
            rx={16}
            fill="none"
            stroke={walletStitch}
            strokeWidth={1}
            strokeDasharray="4 4"
          />
          {/* Minimal clasp tab proportionally centered on taller wallet */}
          <Rect
            x={168}
            y={SLOT_Y + 43}
            width={54}
            height={30}
            rx={15}
            fill={isDark ? "#232B27" : "#1C326B"}
            stroke={walletBodyStroke}
            strokeWidth={1.2}
          />
          <Rect
            x={178}
            y={SLOT_Y + 53}
            width={10}
            height={10}
            rx={5}
            fill={accent}
          />
        </Svg>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
  },
});
