import React from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { spacing, radius } from '@/constants/tokens';
import {
  Skeleton,
  SkeletonCircle,
  SkeletonText,
  SkeletonCard,
} from '@/components/ui/Skeleton';

/**
 * BudgetsScreenSkeleton
 *
 * Visually replicates the Budgets & Goals screen:
 * - Header with title & Edit Budget action button
 * - Month navigator pill
 * - Large circular progress ring card with stats
 * - Category Budgets section with category progress cards
 */
export function BudgetsScreenSkeleton() {
  const insets = useSafeAreaInsets();
  const colors = useColors();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.canvas,
          paddingTop: insets.top + spacing[5],
        },
      ]}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingBottom: 100 + Math.max(insets.bottom, 16),
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Header */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1, marginRight: spacing[2] }}>
            <SkeletonText width={110} height={26} style={{ marginBottom: 6 }} />
            <SkeletonText width={190} height={13} />
          </View>
          <View style={{ flexDirection: "row", gap: spacing[2] }}>
            <Skeleton width={112} height={36} borderRadius={radius.full} />
            <Skeleton width={36} height={36} borderRadius={18} />
          </View>
        </View>

        {/* 2. Month Selector Pill */}
        <View style={styles.monthPillRow}>
          <Skeleton width={180} height={38} borderRadius={radius.full} />
        </View>

        {/* 3. Monthly Budget Hero Card with Segmented Ring */}
        <SkeletonCard style={styles.heroCard}>
          <View style={styles.ringCenterContainer}>
            {/* Outer Circular Progress Track Skeleton */}
            <View style={styles.ringContainer}>
              <SkeletonCircle size={220} />
              {/* Inner cutout simulating ring */}
              <View
                style={[
                  styles.ringInnerCutout,
                  { backgroundColor: colors.surface },
                ]}
              >
                <SkeletonText width={56} height={24} style={{ marginBottom: 4 }} />
                <SkeletonText width={44} height={12} />
              </View>
            </View>
          </View>

          {/* Stats below Ring */}
          <View style={styles.statsContainer}>
            <SkeletonText width={120} height={22} style={{ marginBottom: 6 }} />
            <SkeletonText width={180} height={14} style={{ marginBottom: 8 }} />
            <SkeletonText width={160} height={12} />
          </View>
        </SkeletonCard>

        {/* 4. Category Budgets Header */}
        <View style={styles.sectionHeaderRow}>
          <SkeletonText width={160} height={20} />
          <Skeleton width={68} height={28} borderRadius={radius.full} />
        </View>

        {/* 5. Category Progress Cards */}
        {[1, 2, 3, 4].map((i) => (
          <SkeletonCard key={i} style={styles.categoryCard}>
            <View style={styles.categoryTopRow}>
              <View style={styles.categoryLeft}>
                <Skeleton width={42} height={42} borderRadius={13} />
                <View style={styles.categoryMeta}>
                  <SkeletonText
                    width={i === 2 ? 110 : 90}
                    height={15}
                    style={{ marginBottom: 5 }}
                  />
                  <SkeletonText width={60} height={11} />
                </View>
              </View>
              <View style={styles.categoryRight}>
                <SkeletonText width={75} height={16} style={{ marginBottom: 4 }} />
                <SkeletonText width={55} height={11} />
              </View>
            </View>

            {/* Progress Bar Track */}
            <View style={styles.progressBarWrapper}>
              <Skeleton
                width="100%"
                height={8}
                borderRadius={radius.full}
                style={{ backgroundColor: colors.surfaceRecessed }}
              />
            </View>
          </SkeletonCard>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing[4],
    paddingBottom: spacing[12],
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing[3],
  },
  monthPillRow: {
    alignItems: 'center',
    marginBottom: spacing[4],
  },
  heroCard: {
    alignItems: 'center',
    paddingVertical: spacing[5],
    marginBottom: spacing[4],
  },
  ringCenterContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: spacing[2],
  },
  ringContainer: {
    width: 220,
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringInnerCutout: {
    position: 'absolute',
    width: 172,
    height: 172,
    borderRadius: 86,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsContainer: {
    alignItems: 'center',
    width: '100%',
    marginTop: spacing[4],
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing[2],
    marginBottom: spacing[3],
  },
  categoryCard: {
    marginBottom: spacing[3],
    padding: spacing[3],
  },
  categoryTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing[3],
  },
  categoryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  categoryMeta: {
    marginLeft: spacing[3],
  },
  categoryRight: {
    alignItems: 'flex-end',
  },
  progressBarWrapper: {
    marginTop: spacing[1],
  },
});

