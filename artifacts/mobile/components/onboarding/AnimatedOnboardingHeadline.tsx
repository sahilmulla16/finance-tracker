import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
} from "react-native";
import { spacing } from "@/constants/tokens";
import { useColors } from "@/hooks/useColors";

export interface AnimatedOnboardingHeadlineProps {
  text: string;
  screenId?: string;
  highlightedWords?: string[];
  highlightColor?: string;
  style?: StyleProp<TextStyle>;
  description?: string;
  descriptionStyle?: StyleProp<TextStyle>;
  active?: boolean;
  wordDuration?: number;
  wordStagger?: number;
  descriptionDuration?: number;
}

interface ParsedWord {
  word: string;
  globalIndex: number;
  isLastInLine: boolean;
  isHighlighted: boolean;
}

interface AnimatedWordProps {
  word: string;
  index: number;
  isLastInLine: boolean;
  isHighlighted: boolean;
  highlightColor: string;
  textStyle: StyleProp<TextStyle>;
  active: boolean;
  reducedMotion: boolean;
  duration: number;
  stagger: number;
}

function AnimatedWord({
  word,
  index,
  isLastInLine,
  isHighlighted,
  highlightColor,
  textStyle,
  active,
  reducedMotion,
  duration,
  stagger,
}: AnimatedWordProps) {
  // 0 = hidden (opacity: 0, translateY: 12dp), 1 = visible (opacity: 1, translateY: 0dp)
  const animValue = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reducedMotion) {
      animValue.setValue(1);
      return;
    }

    if (active) {
      animValue.stopAnimation();
      animValue.setValue(0);

      const delay = index * stagger;
      const animation = Animated.timing(animValue, {
        toValue: 1,
        duration,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      });

      animation.start();

      return () => {
        animValue.stopAnimation();
      };
    } else {
      animValue.stopAnimation();
      animValue.setValue(0);
    }
  }, [active, index, reducedMotion, animValue, duration, stagger]);

  const opacity = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const translateY = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [12, 0],
  });

  return (
    <Animated.View
      style={{
        opacity,
        transform: [{ translateY }],
      }}
      accessibilityElementsHidden={true}
      importantForAccessibility="no"
    >
      <Text
        style={[
          textStyle,
          isHighlighted ? { color: highlightColor } : null,
        ]}
      >
        {word}
        {isLastInLine ? "" : " "}
      </Text>
    </Animated.View>
  );
}

function AnimatedDescription({
  text,
  delay,
  duration,
  style,
  active,
  reducedMotion,
}: {
  text: string;
  delay: number;
  duration: number;
  style?: StyleProp<TextStyle>;
  active: boolean;
  reducedMotion: boolean;
}) {
  const animValue = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reducedMotion) {
      animValue.setValue(1);
      return;
    }

    if (active) {
      animValue.stopAnimation();
      animValue.setValue(0);

      const animation = Animated.timing(animValue, {
        toValue: 1,
        duration,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      });

      animation.start();

      return () => {
        animValue.stopAnimation();
      };
    } else {
      animValue.stopAnimation();
      animValue.setValue(0);
    }
  }, [active, delay, reducedMotion, animValue, duration]);

  const opacity = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const translateY = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [8, 0],
  });

  return (
    <Animated.View
      style={{
        opacity,
        transform: [{ translateY }],
      }}
      accessible={true}
      accessibilityRole="text"
      accessibilityLabel={text}
    >
      <Text style={style}>{text}</Text>
    </Animated.View>
  );
}

/**
 * AnimatedOnboardingHeadline
 *
 * Implements a premium word-by-word fade-up animation for onboarding headlines
 * across all Zeno Finance onboarding screens using React Native's hardware-accelerated
 * native driver with refined, comfortable deliberate pacing.
 *
 * Specifications:
 * - Word initial state: opacity 0, translateY 12dp
 * - Word final state: opacity 1, translateY 0dp
 * - Deliberate pacing: 480ms duration, 125ms stagger (index * 125ms)
 * - Easing: Easing.out(Easing.cubic)
 * - Description initial state: opacity 0, translateY 8dp
 * - Description delay: 180ms after final word completes ((words.length - 1) * 125 + 480 + 180 ms)
 * - Description duration: 400ms
 * - Reduced motion: fully supported via AccessibilityInfo.isReduceMotionEnabled()
 * - Accessibility: single unified accessible header announcing complete sentence
 * - Hardware acceleration: useNativeDriver: true (zero JS thread overhead, 60fps)
 */
export function AnimatedOnboardingHeadline({
  text,
  screenId: _screenId,
  highlightedWords,
  highlightColor,
  style,
  description,
  descriptionStyle,
  active = true,
  wordDuration = 480,
  wordStagger = 125,
  descriptionDuration = 400,
}: AnimatedOnboardingHeadlineProps) {
  const colors = useColors();
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      setReducedMotion(Boolean(enabled));
    });
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (enabled) => setReducedMotion(Boolean(enabled)),
    );
    return () => {
      sub?.remove?.();
    };
  }, []);

  const resolvedHighlightColor =
    highlightColor ?? (colors.isDark ? "#3DDC97" : colors.primary);

  // Extract layout/container margins while passing typography properties to Text
  const flatStyle = StyleSheet.flatten(style) || {};
  const {
    marginBottom = spacing[2],
    marginTop,
    marginVertical,
    marginHorizontal,
    margin,
    alignSelf,
    width,
    maxWidth,
    textAlign = "center",
    ...wordTextStyle
  } = flatStyle;

  // Split lines and words preserving order, punctuation, and manual line breaks
  const parsedLines: ParsedWord[][] = useMemo(() => {
    let counter = 0;
    return text.split("\n").map((line) => {
      const tokens = line.trim().split(/\s+/).filter(Boolean);
      return tokens.map((token, index) => {
        const isLastInLine = index === tokens.length - 1;
        const cleanToken = token.replace(/[.,!?;:]/g, "").toLowerCase();
        const isHighlighted = Boolean(
          highlightedWords &&
            highlightedWords.some((hw) => {
              const cleanHw = hw.replace(/[.,!?;:]/g, "").toLowerCase();
              return (
                hw.toLowerCase() === token.toLowerCase() ||
                cleanHw === cleanToken
              );
            }),
        );
        const item: ParsedWord = {
          word: token,
          globalIndex: counter,
          isLastInLine,
          isHighlighted,
        };
        counter++;
        return item;
      });
    });
  }, [text, highlightedWords]);

  const totalWords = useMemo(() => {
    return parsedLines.reduce((acc, line) => acc + line.length, 0);
  }, [parsedLines]);

  // Description delay: comfortably after the final headline word finishes
  const descriptionDelay = useMemo(() => {
    if (totalWords <= 0) return 0;
    return (totalWords - 1) * wordStagger + wordDuration + 180;
  }, [totalWords, wordStagger, wordDuration]);

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.headlineWrapper,
          {
            marginBottom,
            marginTop,
            marginVertical,
            marginHorizontal,
            margin,
            alignSelf,
            width: width ?? "100%",
            maxWidth,
          },
        ]}
        accessible={true}
        accessibilityRole="header"
        accessibilityLabel={text}
      >
        {parsedLines.map((lineWords, lineIdx) => (
          <View
            key={`line-${lineIdx}`}
            style={[
              styles.lineRow,
              {
                justifyContent:
                  textAlign === "left"
                    ? "flex-start"
                    : textAlign === "right"
                    ? "flex-end"
                    : "center",
              },
            ]}
          >
            {lineWords.map((item) => (
              <AnimatedWord
                key={`word-${item.globalIndex}-${item.word}`}
                word={item.word}
                index={item.globalIndex}
                isLastInLine={item.isLastInLine}
                isHighlighted={item.isHighlighted}
                highlightColor={resolvedHighlightColor}
                textStyle={wordTextStyle}
                active={active}
                reducedMotion={reducedMotion}
                duration={wordDuration}
                stagger={wordStagger}
              />
            ))}
          </View>
        ))}
      </View>

      {description ? (
        <AnimatedDescription
          text={description}
          delay={descriptionDelay}
          duration={descriptionDuration}
          style={descriptionStyle}
          active={active}
          reducedMotion={reducedMotion}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    alignItems: "center",
  },
  headlineWrapper: {
    alignItems: "center",
    justifyContent: "center",
  },
  lineRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
  },
});
