import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { radius, spacing } from '@/constants/tokens';

/**
 * Lightweight shimmer skeleton for Spending period transitions.
 * Preserves header, period selector, and date navigation while displaying
 * placeholders for summary metrics, chart, category breakdown, and group headers.
 */
export function SpendingSectionSkeleton({ reducedMotion = false }: { reducedMotion?: boolean }) {
  const colors = useColors();
  const shimmer = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      shimmer.setValue(0.5);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, {
          toValue: 1,
          duration: 650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(shimmer, {
          toValue: 0,
          duration: 650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, shimmer]);

  const opacity = shimmer.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 0.72],
  });

  const blockStyle = [
    { backgroundColor: colors.surfaceElevated, opacity },
  ];

  return (
    <View style={styles.container}>
      {/* Hero & Chart Placeholder */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Animated.View style={[styles.lineShort, blockStyle]} />
        <Animated.View style={[styles.heroAmt, blockStyle]} />
        <Animated.View style={[styles.chartBox, blockStyle]} />
      </View>

      {/* Category Breakdown Placeholder */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Animated.View style={[styles.lineMed, blockStyle]} />
        <Animated.View style={[styles.rowBar, blockStyle]} />
        <Animated.View style={[styles.rowBar, blockStyle]} />
      </View>

      {/* Group Headers Placeholders */}
      {[0, 1, 2, 3].map((idx) => (
        <View
          key={idx}
          style={[styles.groupRow, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <View style={{ gap: 6, flex: 1 }}>
            <Animated.View style={[styles.lineMed, blockStyle]} />
            <Animated.View style={[styles.lineShort, blockStyle]} />
          </View>
          <Animated.View style={[styles.amtPill, blockStyle]} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing[3],
    paddingTop: spacing[1],
  },
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing[4],
    gap: 12,
  },
  lineShort: {
    width: '32%',
    height: 12,
    borderRadius: radius.full,
  },
  lineMed: {
    width: '48%',
    height: 14,
    borderRadius: radius.full,
  },
  heroAmt: {
    width: '45%',
    height: 28,
    borderRadius: radius.md,
  },
  chartBox: {
    width: '100%',
    height: 130,
    borderRadius: radius.lg,
  },
  rowBar: {
    width: '100%',
    height: 18,
    borderRadius: radius.md,
  },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing[4],
    paddingVertical: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  amtPill: {
    width: 68,
    height: 18,
    borderRadius: radius.full,
  },
});
