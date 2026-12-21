import React, { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { fontSize, fontWeight, radius, spacing } from "@/constants/tokens";
import { useColors } from "@/hooks/useColors";
import { hexWithAlpha } from "./onboardingTheme";
import type {
  OnboardingOption,
  OnboardingTimelineId,
} from "@/services/onboardingPersonalization";

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

interface SelectionRowProps {
  option: OnboardingOption;
  index: number;
  selected: boolean;
  hasSelection: boolean;
  onSelect: (id: string) => void;
  active: boolean;
}

function SelectionRow({
  option,
  index,
  selected,
  hasSelection,
  onSelect,
  active,
}: SelectionRowProps) {
  const colors = useColors();
  const isDark = colors.isDark;
  const reducedMotion = Boolean(useReducedMotion());
  const enter = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) {
      enter.set(1);
      return;
    }
    if (!active) {
      cancelAnimation(enter);
      return;
    }
    enter.set(0.25);
    enter.set(
      withDelay(
        index * 28,
        withTiming(1, { duration: 220, easing: EASE_OUT }),
      ),
    );
    return () => cancelAnimation(enter);
  }, [active, index, enter, reducedMotion]);

  const rowAnimStyle = useAnimatedStyle(() => {
    const p = enter.get();
    return {
      opacity: p * (hasSelection && !selected ? 0.76 : 1),
      transform: [{ translateY: reducedMotion ? 0 : (1 - p) * 10 }],
    };
  });

  const accent = colors.primary;
  const selectedBg = hexWithAlpha(accent, isDark ? 0.14 : 0.12);
  const selectedBorder = hexWithAlpha(accent, isDark ? 0.48 : 0.56);
  const idleBorder = isDark
    ? "rgba(255, 255, 255, 0.09)"
    : hexWithAlpha(accent, 0.14);

  return (
    <Animated.View style={rowAnimStyle}>
      <Pressable
        onPress={() => {
          void Haptics.selectionAsync();
          onSelect(option.id);
        }}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={option.label}
        style={({ pressed }) => [
          styles.row,
          {
            backgroundColor: selected ? selectedBg : "transparent",
            borderColor: selected ? selectedBorder : idleBorder,
            transform: [{ scale: pressed ? 0.985 : 1 }],
          },
        ]}
      >
        <View style={styles.rowLeft}>
          <Feather
            name={option.icon}
            size={18}
            color={selected ? accent : colors.fgMuted}
          />
          <Text
            style={[
              styles.rowLabel,
              {
                color: selected ? colors.fg : isDark ? "#D7DDD6" : "#1D283A",
                fontWeight: selected ? fontWeight.semibold : fontWeight.medium,
              },
            ]}
          >
            {option.label}
          </Text>
        </View>

        <View
          style={[
            styles.indicator,
            {
              borderColor: selected
                ? accent
                : isDark
                  ? "rgba(255,255,255,0.24)"
                  : "rgba(16,28,61,0.22)",
              backgroundColor: selected ? accent : "transparent",
            },
          ]}
        >
          {selected ? (
            <Feather
              name="check"
              size={12}
              color={isDark ? "#090B0A" : "#FFFFFF"}
            />
          ) : null}
        </View>
      </Pressable>
    </Animated.View>
  );
}

export function OnboardingSelectionList({
  options,
  selectedId,
  onSelect,
  active = true,
}: {
  options: OnboardingOption[];
  selectedId?: string;
  onSelect: (id: string) => void;
  active?: boolean;
}) {
  const hasSelection = Boolean(selectedId);
  return (
    <View style={styles.list}>
      {options.map((option, idx) => (
        <SelectionRow
          key={option.id}
          option={option}
          index={idx}
          selected={selectedId === option.id}
          hasSelection={hasSelection}
          onSelect={onSelect}
          active={active}
        />
      ))}
    </View>
  );
}

export function OnboardingTimelineList({
  options,
  selectedId,
  onSelect,
  active = true,
}: {
  options: { id: OnboardingTimelineId; label: string }[];
  selectedId?: OnboardingTimelineId;
  onSelect: (id: OnboardingTimelineId) => void;
  active?: boolean;
}) {
  const colors = useColors();
  const isDark = colors.isDark;
  const reducedMotion = Boolean(useReducedMotion());
  const accent = colors.primary;
  const lineTrack = isDark
    ? "rgba(255,255,255,0.12)"
    : hexWithAlpha(accent, 0.14);

  const enter = useSharedValue(reducedMotion ? 1 : 0);
  useEffect(() => {
    if (reducedMotion) {
      enter.set(1);
      return;
    }
    if (!active) {
      cancelAnimation(enter);
      enter.set(0);
      return;
    }
    enter.set(0);
    enter.set(withDelay(80, withTiming(1, { duration: 280, easing: EASE_OUT })));
    return () => cancelAnimation(enter);
  }, [active, enter, reducedMotion]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: enter.get(),
    transform: [{ translateY: reducedMotion ? 0 : (1 - enter.get()) * 10 }],
  }));

  const selectedIdx = options.findIndex((o) => o.id === selectedId);

  return (
    <Animated.View style={[styles.timelineWrap, containerStyle]}>
      {options.map((opt, idx) => {
        const isSelected = selectedId === opt.id;
        const isLit = selectedIdx >= 0 && idx <= selectedIdx;
        const isLast = idx === options.length - 1;
        return (
          <Pressable
            key={opt.id}
            onPress={() => {
              void Haptics.selectionAsync();
              onSelect(opt.id);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={opt.label}
            style={({ pressed }) => [
              styles.timelineRow,
              { transform: [{ scale: pressed ? 0.985 : 1 }] },
            ]}
          >
            {/* Left timeline rail + illuminated point */}
            <View style={styles.railCol}>
              <View
                style={[
                  styles.timelineDot,
                  {
                    borderColor: isSelected || isLit ? accent : lineTrack,
                    backgroundColor: isSelected
                      ? accent
                      : isLit
                        ? hexWithAlpha(accent, 0.24)
                        : "transparent",
                  },
                ]}
              >
                {isSelected ? (
                  <View
                    style={[
                      styles.timelineInnerDot,
                      { backgroundColor: isDark ? "#090B0A" : "#FFFFFF" },
                    ]}
                  />
                ) : null}
              </View>
              {!isLast ? (
                <View
                  style={[
                    styles.timelineLine,
                    {
                      backgroundColor:
                        selectedIdx > idx ? accent : lineTrack,
                    },
                  ]}
                />
              ) : null}
            </View>

            <View
              style={[
                styles.timelineTextBox,
                isSelected && {
                  backgroundColor: hexWithAlpha(accent, isDark ? 0.14 : 0.12),
                  borderColor: hexWithAlpha(accent, isDark ? 0.48 : 0.56),
                },
                !isSelected && { borderColor: "transparent" },
              ]}
            >
              <Text
                style={[
                  styles.timelineLabel,
                  {
                    color: isSelected
                      ? colors.fg
                      : isDark
                        ? "#C5CCC4"
                        : "#2F3A4A",
                    fontWeight: isSelected
                      ? fontWeight.semibold
                      : fontWeight.medium,
                  },
                ]}
              >
                {opt.label}
              </Text>
              {isSelected ? (
                <Feather name="check" size={16} color={accent} />
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  list: {
    width: "100%",
    gap: spacing[2] + 2,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 15,
    paddingHorizontal: spacing[4],
    borderRadius: radius.lg,
    borderWidth: 1,
    minHeight: 54,
  },
  rowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    flex: 1,
    paddingRight: spacing[3],
  },
  rowLabel: {
    fontSize: fontSize.base,
    letterSpacing: -0.1,
    flexShrink: 1,
  },
  indicator: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  timelineWrap: {
    width: "100%",
    paddingTop: spacing[1],
  },
  timelineRow: {
    flexDirection: "row",
    alignItems: "stretch",
    minHeight: 62,
  },
  railCol: {
    width: 28,
    alignItems: "center",
    paddingTop: 18,
  },
  timelineDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  timelineInnerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  timelineLine: {
    width: 2,
    flex: 1,
    marginVertical: 4,
    borderRadius: 1,
  },
  timelineTextBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginLeft: spacing[2],
    marginBottom: spacing[2],
    paddingHorizontal: spacing[4],
    paddingVertical: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  timelineLabel: {
    fontSize: fontSize.base,
  },
});
