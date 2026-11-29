import React, { useEffect, useMemo, useRef } from "react";
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { fontSize, fontWeight } from "@/constants/tokens";

interface OtpDigitTileProps {
  digit: string;
  isFocused: boolean;
  isError: boolean;
  isVerifying: boolean;
  isDark: boolean;
  pulseAnim?: Animated.Value;
  primaryColor: string;
  errorColor: string;
  fgColor: string;
  tileWidth: number;
  tileHeight?: number;
  reducedMotion?: boolean;
}

export function OtpDigitTile({
  digit,
  isFocused,
  isError,
  isVerifying,
  isDark,
  pulseAnim,
  primaryColor,
  errorColor,
  fgColor,
  tileWidth,
  tileHeight = 62,
  reducedMotion = false,
}: OtpDigitTileProps) {
  // Digit entry micro-interaction values
  const digitTranslateY = useRef(new Animated.Value(digit ? 0 : 8)).current;
  const digitOpacity = useRef(new Animated.Value(digit ? 1 : 0)).current;
  const tileScale = useRef(new Animated.Value(1)).current;
  const caretAnim = useRef(new Animated.Value(0)).current;

  // Previous digit to detect transitions
  const prevDigitRef = useRef(digit);

  useEffect(() => {
    const prev = prevDigitRef.current;
    prevDigitRef.current = digit;

    if (digit && !prev) {
      // New digit entered: micro-interaction sequence
      if (reducedMotion) {
        digitTranslateY.setValue(0);
        digitOpacity.setValue(1);
        tileScale.setValue(1);
        return;
      }

      digitTranslateY.setValue(8);
      digitOpacity.setValue(0);
      tileScale.setValue(1);

      Animated.parallel([
        Animated.timing(digitTranslateY, {
          toValue: 0,
          duration: 180,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(digitOpacity, {
          toValue: 1,
          duration: 160,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.timing(tileScale, {
            toValue: 1.045,
            duration: 90,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(tileScale, {
            toValue: 1,
            duration: 110,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
      ]).start();
    } else if (!digit && prev) {
      // Digit deleted
      digitTranslateY.setValue(8);
      digitOpacity.setValue(0);
      tileScale.setValue(1);
    }
  }, [digit, reducedMotion]);

  // Caret pulse when focused and empty (Fabric/New Architecture safe recursive timing loop)
  useEffect(() => {
    let isCancelled = false;
    if (isFocused && !digit && !isVerifying) {
      caretAnim.setValue(0);
      const runCaret = () => {
        if (isCancelled) return;
        caretAnim.setValue(0);
        Animated.timing(caretAnim, {
          toValue: 1,
          duration: 900,
          easing: Easing.linear,
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished && !isCancelled) {
            runCaret();
          }
        });
      };
      runCaret();
      return () => {
        isCancelled = true;
        caretAnim.stopAnimation();
        caretAnim.setValue(0);
      };
    } else {
      caretAnim.stopAnimation();
      caretAnim.setValue(0);
    }
  }, [isFocused, digit, isVerifying, caretAnim]);

  const caretOpacity = useMemo(
    () =>
      caretAnim.interpolate({
        inputRange: [0, 0.5, 1],
        outputRange: [1, 0.15, 1],
      }),
    [caretAnim],
  );

  // Interpolated pulse opacity for verifying state (memoized, Fabric/New Architecture safe)
  const pulseOpacity = useMemo(
    () =>
      pulseAnim
        ? pulseAnim.interpolate({
            inputRange: [0, 0.5, 1],
            outputRange: [0.2, 0.95, 0.2],
          })
        : null,
    [pulseAnim],
  );

  // Surface colors
  const defaultBg = isDark ? "#141715" : "#FFFFFF";
  const focusedBg = isDark ? "#171C19" : "#F8FAF8";
  const errorBg = isDark ? "rgba(255, 85, 85, 0.08)" : "rgba(239, 68, 68, 0.06)";
  const currentBg = isError ? errorBg : isFocused ? focusedBg : defaultBg;

  // Border colors
  const defaultBorder = isDark ? "#202622" : "#E2E8F0";
  const filledBorder = isDark ? "#2E3731" : "#CBD5E1";
  const baseBorderColor = isError
    ? errorColor
    : isFocused
      ? primaryColor
      : digit
        ? filledBorder
        : defaultBorder;

  return (
    <Animated.View
      style={[
        styles.tile,
        {
          width: tileWidth,
          height: tileHeight,
          backgroundColor: currentBg,
          borderColor: baseBorderColor,
          transform: [{ scale: tileScale }],
        },
      ]}
    >
      {/* Verifying pulse border overlay (100% native driver) */}
      {isVerifying && pulseAnim && pulseOpacity ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.pulseOverlay,
            {
              borderColor: primaryColor,
              opacity: pulseOpacity,
            },
          ]}
        />
      ) : null}

      {digit ? (
        <Animated.View
          style={{
            transform: [{ translateY: digitTranslateY }],
            opacity: digitOpacity,
          }}
        >
          <Text
            style={[
              styles.digitText,
              {
                color: isError ? errorColor : fgColor,
              },
            ]}
          >
            {digit}
          </Text>
        </Animated.View>
      ) : isFocused && !isVerifying ? (
        <Animated.View
          style={[
            styles.caretIndicator,
            {
              backgroundColor: primaryColor,
              opacity: caretOpacity,
            },
          ]}
        />
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tile: {
    borderRadius: 15,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  digitText: {
    fontSize: fontSize["2xl"],
    fontWeight: fontWeight.bold,
    textAlign: "center",
    letterSpacing: -0.5,
  },
  caretIndicator: {
    width: 2,
    height: 22,
    borderRadius: 1,
  },
  pulseOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 15,
    borderWidth: 1.5,
  },
});
