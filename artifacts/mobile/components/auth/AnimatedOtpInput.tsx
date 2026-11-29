import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  Animated,
  Dimensions,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { OtpDigitTile } from "./OtpDigitTile";

interface AnimatedOtpInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  isVerifying?: boolean;
  isError?: boolean;
  disabled?: boolean;
  isDark: boolean;
  primaryColor: string;
  errorColor: string;
  fgColor: string;
  onComplete?: (code: string) => void;
  reducedMotion?: boolean;
  inputRef?: React.RefObject<TextInput | null>;
}

const { width: SCREEN_WIDTH } = Dimensions.get("window");

export function AnimatedOtpInput({
  value,
  onChange,
  length = 6,
  isVerifying = false,
  isError = false,
  disabled = false,
  isDark,
  primaryColor,
  errorColor,
  fgColor,
  onComplete,
  reducedMotion = false,
  inputRef: externalInputRef,
}: AnimatedOtpInputProps) {
  const internalInputRef = useRef<TextInput | null>(null);
  const textInputRef = externalInputRef || internalInputRef;

  const [isFocused, setIsFocused] = useState(false);
  const [containerWidth, setContainerWidth] = useState(
    Math.min(SCREEN_WIDTH - 48, 380),
  );

  // Row shake animation on invalid OTP
  const shakeTranslateX = useRef(new Animated.Value(0)).current;

  // Pulsing border animation for verifying state
  const pulseAnim = useRef(new Animated.Value(0)).current;

  // Shake sequence on error
  useEffect(() => {
    if (isError) {
      if (reducedMotion) {
        return;
      }
      shakeTranslateX.setValue(0);
      const shakeAnim = Animated.sequence([
        Animated.timing(shakeTranslateX, {
          toValue: -6,
          duration: 60,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(shakeTranslateX, {
          toValue: 6,
          duration: 70,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(shakeTranslateX, {
          toValue: -3,
          duration: 60,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(shakeTranslateX, {
          toValue: 3,
          duration: 60,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(shakeTranslateX, {
          toValue: 0,
          duration: 50,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ]);
      shakeAnim.start();
      return () => {
        shakeTranslateX.stopAnimation();
      };
    }
  }, [isError, reducedMotion, shakeTranslateX]);

  // Pulsing border loop during verifying (Fabric/New Architecture safe recursive timing loop)
  useEffect(() => {
    let isCancelled = false;
    if (isVerifying) {
      pulseAnim.setValue(0);
      const runPulse = () => {
        if (isCancelled) return;
        pulseAnim.setValue(0);
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1200,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished && !isCancelled) {
            runPulse();
          }
        });
      };
      runPulse();
      return () => {
        isCancelled = true;
        pulseAnim.stopAnimation();
        pulseAnim.setValue(0);
      };
    } else {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(0);
    }
  }, [isVerifying, pulseAnim]);

  const handleTextChange = useCallback(
    (text: string) => {
      if (disabled || isVerifying) return;
      // Strip any non-numeric characters
      const clean = text.replace(/[^0-9]/g, "").slice(0, length);
      onChange(clean);

      if (clean.length === length) {
        onComplete?.(clean);
      }
    },
    [disabled, isVerifying, length, onChange, onComplete],
  );

  const handleContainerPress = () => {
    if (!disabled && !isVerifying) {
      textInputRef.current?.focus();
    }
  };

  // Calculate responsive tile width
  // Total gap: (length - 1) * 8 or 10
  const gap = length > 6 ? 6 : 8;
  const availableWidth = containerWidth > 0 ? containerWidth : SCREEN_WIDTH - 48;
  const computedTileWidth = Math.max(
    40,
    Math.min(50, Math.floor((availableWidth - (length - 1) * gap) / length)),
  );
  const tileHeight = Math.min(Math.round(computedTileWidth * 1.25), 62);

  // Digits array
  const digits = Array.from({ length }).map((_, i) => value[i] || "");

  // Focused tile index
  const activeIndex = Math.min(value.length, length - 1);

  return (
    <View
      style={styles.root}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (w > 0) setContainerWidth(w);
      }}
    >
      {/* Invisible Controlled TextInput */}
      <TextInput
        ref={textInputRef}
        style={styles.hiddenInput}
        value={value}
        onChangeText={handleTextChange}
        maxLength={length}
        keyboardType="number-pad"
        returnKeyType="done"
        textContentType="oneTimeCode"
        autoComplete={Platform.OS === "android" ? "sms-otp" : "one-time-code"}
        autoFocus
        editable={!disabled && !isVerifying}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        accessibilityLabel="Verification code input"
        accessible
      />

      {/* Presentation OTP Tiles Row */}
      <Pressable
        onPress={handleContainerPress}
        accessible={false}
        style={styles.pressableRow}
      >
        <Animated.View
          style={[
            styles.tilesRow,
            {
              gap,
              transform: [{ translateX: shakeTranslateX }],
            },
          ]}
        >
          {digits.map((digit, i) => {
            const isTileFocused = isFocused && i === activeIndex && !isVerifying;
            return (
              <OtpDigitTile
                key={i}
                digit={digit}
                isFocused={isTileFocused}
                isError={isError}
                isVerifying={isVerifying}
                isDark={isDark}
                pulseAnim={pulseAnim}
                primaryColor={primaryColor}
                errorColor={errorColor}
                fgColor={fgColor}
                tileWidth={computedTileWidth}
                tileHeight={tileHeight}
                reducedMotion={reducedMotion}
              />
            );
          })}
        </Animated.View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    width: "100%",
    position: "relative",
  },
  hiddenInput: {
    position: "absolute",
    width: "100%",
    height: "100%",
    opacity: 0.01,
    zIndex: 1,
  },
  pressableRow: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  tilesRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
  },
});
