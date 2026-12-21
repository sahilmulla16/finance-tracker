import React, { useEffect, useMemo, useRef } from "react";
import { StyleProp, StyleSheet, Text, TextStyle, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { spacing } from "@/constants/tokens";
import { useColors } from "@/hooks/useColors";

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

export interface AnimatedOnboardingHeadlineProps {
  text: string;
  screenId?: string;
  highlightedWords?: string[];
  highlightLineIndex?: number;
  highlightColor?: string;
  style?: StyleProp<TextStyle>;
  description?: string;
  descriptionStyle?: StyleProp<TextStyle>;
  active?: boolean;
  wordDuration?: number;
  wordStagger?: number;
  lineDelay?: number;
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
  lineIndex: number;
  isLastInLine: boolean;
  isHighlighted: boolean;
  highlightColor: string;
  textStyle: StyleProp<TextStyle>;
  active: boolean;
  reducedMotion: boolean;
  duration: number;
  stagger: number;
  lineDelay: number;
  playKey: string;
}

function AnimatedWord({
  word,
  index,
  lineIndex,
  isLastInLine,
  isHighlighted,
  highlightColor,
  textStyle,
  active,
  reducedMotion,
  duration,
  stagger,
  lineDelay,
  playKey,
}: AnimatedWordProps) {
  const progress = useSharedValue(reducedMotion ? 1 : 0);
  const lastPlayedRef = useRef<string | null>(null);

  useEffect(() => {
    if (reducedMotion) {
      progress.set(1);
      return;
    }

    if (!active) {
      cancelAnimation(progress);
      progress.set(0);
      lastPlayedRef.current = null;
      return;
    }

    if (lastPlayedRef.current === playKey) {
      return;
    }
    lastPlayedRef.current = playKey;

    progress.set(0);
    progress.set(
      withDelay(
        lineIndex * lineDelay + index * stagger,
        withTiming(1, {
          duration,
          easing: EASE_OUT,
        }),
      ),
    );

    return () => {
      cancelAnimation(progress);
    };
  }, [
    active,
    index,
    lineIndex,
    lineDelay,
    reducedMotion,
    progress,
    duration,
    stagger,
    playKey,
  ]);

  const animStyle = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: p,
      transform: [{ translateY: reducedMotion ? 0 : (1 - p) * 11 }],
    };
  });

  return (
    <Animated.View
      style={animStyle}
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

/**
 * Editorial word-by-word fade-up headline running on the Reanimated UI thread.
 */
export function AnimatedOnboardingHeadline({
  text,
  screenId,
  highlightedWords,
  highlightLineIndex,
  highlightColor,
  style,
  description,
  descriptionStyle,
  active = true,
  wordDuration = 260,
  wordStagger = 45,
  lineDelay = 0,
  descriptionDuration = 240,
}: AnimatedOnboardingHeadlineProps) {
  const colors = useColors();
  const reducedMotion = Boolean(useReducedMotion());

  const resolvedHighlightColor =
    highlightColor ?? (colors.isDark ? "#B7FF63" : colors.primary);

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

  const parsedLines: ParsedWord[][] = useMemo(() => {
    let counter = 0;
    return text.split("\n").map((line, lineIdx) => {
      const tokens = line.trim().split(/\s+/).filter(Boolean);
      return tokens.map((token, index) => {
        const isLastInLine = index === tokens.length - 1;
        const cleanToken = token.replace(/[.,!?;:]/g, "").toLowerCase();
        const isHighlighted =
          highlightLineIndex === lineIdx ||
          Boolean(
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
  }, [text, highlightedWords, highlightLineIndex]);

  const totalWords = useMemo(
    () => parsedLines.reduce((acc, line) => acc + line.length, 0),
    [parsedLines],
  );

  const descProgress = useSharedValue(reducedMotion ? 1 : 0);
  const playKey = `${screenId ?? "default"}::${text}`;

  useEffect(() => {
    if (!description) return;
    if (reducedMotion) {
      descProgress.set(1);
      return;
    }
    if (!active) {
      cancelAnimation(descProgress);
      descProgress.set(0);
      return;
    }
    const delay =
      totalWords > 0 ? (totalWords - 1) * wordStagger + wordDuration + 80 : 0;
    descProgress.set(0);
    descProgress.set(
      withDelay(delay, withTiming(1, { duration: descriptionDuration, easing: EASE_OUT })),
    );
    return () => cancelAnimation(descProgress);
  }, [
    description,
    active,
    reducedMotion,
    totalWords,
    wordStagger,
    wordDuration,
    descriptionDuration,
    descProgress,
    playKey,
  ]);

  const descStyle = useAnimatedStyle(() => {
    const p = descProgress.get();
    return {
      opacity: p,
      transform: [{ translateY: reducedMotion ? 0 : (1 - p) * 6 }],
    };
  });

  const justifyContent =
    textAlign === "left"
      ? "flex-start"
      : textAlign === "right"
        ? "flex-end"
        : "center";

  return (
    <View style={styles.container}>
      <View
        style={{
          marginBottom: description ? marginBottom : 0,
          marginTop,
          marginVertical,
          marginHorizontal,
          margin,
          alignSelf,
          width,
          maxWidth,
        }}
        accessible={true}
        accessibilityRole="header"
        accessibilityLabel={text.replace(/\n/g, " ")}
      >
        {parsedLines.map((lineWords, lineIdx) => (
          <View
            key={`line-${lineIdx}`}
            style={[styles.lineRow, { justifyContent }]}
          >
            {lineWords.map((item) => (
              <AnimatedWord
                key={`${playKey}-${item.globalIndex}`}
                word={item.word}
                index={item.globalIndex}
                lineIndex={lineIdx}
                isLastInLine={item.isLastInLine}
                isHighlighted={item.isHighlighted}
                highlightColor={resolvedHighlightColor}
                textStyle={wordTextStyle}
                active={active}
                reducedMotion={reducedMotion}
                duration={wordDuration}
                stagger={wordStagger}
                lineDelay={lineDelay}
                playKey={playKey}
              />
            ))}
          </View>
        ))}
      </View>

      {description ? (
        <Animated.View style={descStyle}>
          <Text style={descriptionStyle}>{description}</Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
  },
  lineRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "baseline",
  },
});
