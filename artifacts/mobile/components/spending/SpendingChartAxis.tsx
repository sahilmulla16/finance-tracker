import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { fontSize, fontWeight } from "@/constants/tokens";
import { ThemeTokens } from "@/constants/theme";
import { SpendingPeriod } from "@/utils/dailySpend";

export interface SpendingChartAxisProps {
  xAxisLabels: { index: number; label: string }[];
  selectedBucketIndex: number | null;
  slotWidth: number;
  period: SpendingPeriod;
  colors: ThemeTokens;
}

export function SpendingChartAxis({
  xAxisLabels,
  selectedBucketIndex,
  slotWidth,
  period,
  colors,
}: SpendingChartAxisProps) {
  if (period === "WEEKLY") {
    return (
      <View style={styles.weeklyLabelsRow}>
        {xAxisLabels.map((item) => {
          const isSelected = selectedBucketIndex === item.index;
          return (
            <View
              key={item.index}
              style={[styles.weeklyLabelCol, { width: slotWidth }]}
            >
              <Text
                style={[
                  styles.axisText,
                  {
                    color: isSelected ? colors.primary : colors.fgMuted,
                    fontWeight: isSelected ? fontWeight.bold : fontWeight.medium,
                    opacity: isSelected ? 1 : 0.78,
                  },
                ]}
              >
                {item.label}
              </Text>
            </View>
          );
        })}
      </View>
    );
  }

  // Monthly, Yearly, Daily (spaced position labels)
  return (
    <View style={styles.spacedLabelsRow}>
      {xAxisLabels.map((item) => {
        const labelLeft = (item.index + 0.5) * slotWidth;
        const isSelected = selectedBucketIndex === item.index;
        return (
          <View
            key={item.index}
            style={[
              styles.labelPositionWrapper,
              { left: labelLeft },
            ]}
          >
            <Text
              style={[
                styles.axisText,
                {
                  color: isSelected ? colors.primary : colors.fgMuted,
                  fontWeight: isSelected ? fontWeight.bold : fontWeight.medium,
                  opacity: isSelected ? 1 : 0.78,
                },
              ]}
              numberOfLines={1}
            >
              {item.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  weeklyLabelsRow: {
    flexDirection: "row",
    width: "100%",
    alignItems: "center",
  },
  weeklyLabelCol: {
    alignItems: "center",
    justifyContent: "center",
  },
  spacedLabelsRow: {
    position: "relative",
    width: "100%",
    height: 18,
  },
  labelPositionWrapper: {
    position: "absolute",
    transform: [{ translateX: -18 }],
    width: 36,
    alignItems: "center",
  },
  axisText: {
    fontSize: fontSize.xs,
    textAlign: "center",
    letterSpacing: 0.2,
  },
});
