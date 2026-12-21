import React, { useEffect, useRef } from "react";
import { StyleProp, StyleSheet, TextStyle, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

function RollingChar({
  char,
  direction,
  textStyle,
  reducedMotion,
}: {
  char: string;
  direction: 1 | -1;
  textStyle: StyleProp<TextStyle>;
  reducedMotion: boolean;
}) {
  const prevCharRef = useRef(char);
  const progress = useSharedValue(1);

  useEffect(() => {
    if (prevCharRef.current !== char) {
      prevCharRef.current = char;
      if (!reducedMotion) {
        cancelAnimation(progress);
        progress.set(0);
        progress.set(withTiming(1, { duration: 130, easing: EASE_OUT }));
      }
    }
  }, [char, progress, reducedMotion]);

  const animStyle = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: 0.35 + p * 0.65,
      transform: [
        { translateY: reducedMotion ? 0 : (1 - p) * (direction * 8) },
      ],
    };
  });

  return <Animated.Text style={[textStyle, animStyle]}>{char}</Animated.Text>;
}

/**
 * Renders formatted currency text where only digits/characters that actually
 * change animate with a crisp directional roll (upward on increase, downward on decrease).
 */
export function RollingAmountText({
  formatted,
  numericValue,
  textStyle,
}: {
  formatted: string;
  numericValue: number;
  textStyle: StyleProp<TextStyle>;
}) {
  const reducedMotion = Boolean(useReducedMotion());
  const prevNumericRef = useRef(numericValue);
  const direction: 1 | -1 = numericValue >= prevNumericRef.current ? 1 : -1;

  useEffect(() => {
    prevNumericRef.current = numericValue;
  }, [numericValue]);

  const chars = formatted.split("");
  const len = chars.length;

  return (
    <View style={styles.row} accessible={false}>
      {chars.map((ch, idx) => (
        <RollingChar
          key={`pos-${len - idx}`}
          char={ch}
          direction={direction}
          textStyle={textStyle}
          reducedMotion={reducedMotion}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
  },
});
