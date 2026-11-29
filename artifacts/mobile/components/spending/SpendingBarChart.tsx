import React, { useState, useMemo, useCallback } from "react";
import {
  LayoutChangeEvent,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useColors } from "@/hooks/useColors";
import { spacing, radius, fontSize } from "@/constants/tokens";
import {
  calculateChartTooltipPosition,
  type SpendingChartBucket,
  type SpendingPeriod,
} from "@/utils/dailySpend";
import { Currency } from "@/context/FinanceContext";
import { SpendingBarTooltip, TOOLTIP_HEIGHT, ESTIMATED_TOOLTIP_WIDTH } from "./SpendingBarTooltip";
import { SpendingBar } from "./SpendingBar";
import { SpendingChartAxis } from "./SpendingChartAxis";

export interface SpendingChartProps {
  buckets: SpendingChartBucket[];
  selectedBucketIndex: number | null;
  onSelectBucket: (index: number | null) => void;
  period: SpendingPeriod;
  currency?: Currency;
  xAxisLabels: { index: number; label: string }[];
  onHoverBucket?: (index: number | null) => void;
}

// Chart visual dimension constants
export const CHART_BARS_HEIGHT = 150; // Spacious vertical headroom for tall capsule bars and floating tooltip
export const BAR_MAX_HEIGHT = 110;
export const TOOLTIP_GAP = 8;

export function SpendingBarChart({
  buckets,
  selectedBucketIndex,
  onSelectBucket,
  period,
  currency = "INR",
  xAxisLabels,
  onHoverBucket,
}: SpendingChartProps) {
  const colors = useColors();
  const [containerWidth, setContainerWidth] = useState<number>(336);
  const [tooltipWidth, setTooltipWidth] = useState<number>(ESTIMATED_TOOLTIP_WIDTH);
  const [hoveredBucketIndex, setHoveredBucketIndex] = useState<number | null>(null);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const width = e.nativeEvent.layout.width;
    if (width > 0) {
      setContainerWidth(width);
    }
  }, []);

  const onTooltipLayout = useCallback((e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - tooltipWidth) > 1) {
      setTooltipWidth(w);
    }
  }, [tooltipWidth]);

  const count = buckets.length;
  const slotWidth = count > 0 ? containerWidth / count : 1;

  // Max amount across buckets for proportional height scaling
  const maxAmount = useMemo(() => {
    const maxVal = buckets.reduce((max, b) => Math.max(max, b.amount), 0);
    return maxVal > 0 ? maxVal : 1;
  }, [buckets]);

  // Compute wide, comfortable capsule bar width derived from period density
  const barWidth = useMemo(() => {
    if (period === "WEEKLY") {
      // 7 bars: increased capsule width for a bold, prominent aesthetic
      return Math.min(Math.max(slotWidth * 0.74, 30), 44);
    }
    if (period === "YEARLY") {
      // 12 bars
      return Math.min(Math.max(slotWidth * 0.62, 16), 26);
    }
    if (period === "MONTHLY") {
      // 28-31 bars
      return Math.min(Math.max(slotWidth * 0.72, 5), 10);
    }
    // DAILY: 24 bars
    return Math.min(Math.max(slotWidth * 0.66, 6), 12);
  }, [period, slotWidth]);

  // Active bucket is either hovered or selected
  const activeBucketIndex = hoveredBucketIndex !== null ? hoveredBucketIndex : selectedBucketIndex;
  const activeBucket =
    activeBucketIndex !== null && activeBucketIndex >= 0 && activeBucketIndex < count
      ? buckets[activeBucketIndex]
      : null;

  // Compute dynamic tooltip position anchored above selected/hovered bar
  const tooltipStyle = useMemo(() => {
    if (activeBucketIndex === null || !activeBucket) return null;

    return calculateChartTooltipPosition({
      barIndex: activeBucketIndex,
      totalBars: count,
      containerWidth,
      tooltipWidth,
      tooltipHeight: TOOLTIP_HEIGHT,
      tooltipGap: TOOLTIP_GAP,
      chartBarsHeight: CHART_BARS_HEIGHT,
      barAmount: activeBucket.amount,
      maxAmount,
    });
  }, [activeBucketIndex, activeBucket, count, containerWidth, tooltipWidth, maxAmount]);

  // Empty state handling
  if (count === 0) {
    return (
      <View style={[styles.chartWrapper, styles.emptyContainer]} onLayout={onLayout}>
        <Text style={[styles.emptyText, { color: colors.fgMuted }]}>
          No spending records in this period
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.chartWrapper} onLayout={onLayout}>
      {/* ─── Bars Area with Floating Tooltip ───────────────────────── */}
      <View style={[styles.barsContainer, { height: CHART_BARS_HEIGHT }]}>
        {/* Floating Tooltip anchored above selected bar */}
        {activeBucket && tooltipStyle && (
          <SpendingBarTooltip
            amount={activeBucket.amount}
            currency={currency}
            left={tooltipStyle.left}
            top={tooltipStyle.top}
            arrowLeft={tooltipStyle.arrowLeft}
            visible={Boolean(activeBucket)}
            colors={colors}
            onLayout={onTooltipLayout}
          />
        )}

        {/* Bars Row */}
        <View style={styles.barsRow}>
          {buckets.map((bucket) => {
            const isSelected = selectedBucketIndex === bucket.index;
            const isHovered = hoveredBucketIndex === bucket.index;
            const isPeak = bucket.amount === maxAmount && bucket.amount > 0;

            const height =
              bucket.amount > 0
                ? Math.max(
                    Math.round((bucket.amount / maxAmount) * BAR_MAX_HEIGHT),
                    14,
                  )
                : 6;

            return (
              <SpendingBar
                key={bucket.id || bucket.index}
                bucket={bucket}
                index={bucket.index}
                totalBars={count}
                isSelected={isSelected}
                isHovered={isHovered}
                isPeak={isPeak}
                height={height}
                barWidth={barWidth}
                slotWidth={slotWidth}
                currency={currency}
                colors={colors}
                onPress={() => onSelectBucket(isSelected ? null : bucket.index)}
                onHoverIn={() => {
                  setHoveredBucketIndex(bucket.index);
                  onHoverBucket?.(bucket.index);
                }}
                onHoverOut={() => {
                  setHoveredBucketIndex(null);
                  onHoverBucket?.(null);
                }}
              />
            );
          })}
        </View>
      </View>

      {/* ─── Minimal X-Axis Time / Period Labels ───────────────────── */}
      <View style={styles.labelsContainer}>
        <SpendingChartAxis
          xAxisLabels={xAxisLabels}
          selectedBucketIndex={selectedBucketIndex}
          slotWidth={slotWidth}
          period={period}
          colors={colors}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chartWrapper: {
    width: "100%",
    marginTop: spacing[3],
  },
  barsContainer: {
    width: "100%",
    position: "relative",
    justifyContent: "flex-end",
  },
  barsRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    height: "100%",
    width: "100%",
  },
  labelsContainer: {
    marginTop: spacing[2],
    height: 20,
    width: "100%",
    justifyContent: "center",
  },
  emptyContainer: {
    height: 120,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    fontSize: fontSize.sm,
    textAlign: "center",
  },
});
