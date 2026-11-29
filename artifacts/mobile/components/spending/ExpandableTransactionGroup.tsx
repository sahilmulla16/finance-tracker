import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { fontSize, fontWeight, radius, spacing } from '@/constants/tokens';
import { money } from '@/utils/format';
import { haptics } from '@/utils/haptics';
import type { Currency } from '@/context/FinanceContext';
import type { TransactionGroup } from '@/utils/spendingGrouping';

interface ExpandableTransactionGroupProps {
  group: TransactionGroup;
  isExpanded: boolean;
  isLastItem?: boolean;
  currency: Currency;
  reducedMotion?: boolean;
  onToggle: (groupId: string) => void;
}

export const ExpandableTransactionGroupHeader = React.memo(function ExpandableTransactionGroupHeader({
  group,
  isExpanded,
  isLastItem = false,
  currency,
  reducedMotion = false,
  onToggle,
}: ExpandableTransactionGroupProps) {
  const colors = useColors();
  const rotateAnim = useRef(new Animated.Value(isExpanded ? 1 : 0)).current;

  useEffect(() => {
    if (reducedMotion) {
      rotateAnim.setValue(isExpanded ? 1 : 0);
      return;
    }
    Animated.timing(rotateAnim, {
      toValue: isExpanded ? 1 : 0,
      duration: 240,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }).start();
  }, [isExpanded, reducedMotion, rotateAnim]);

  const chevronRotate = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  return (
    <Pressable
      onPress={() => {
        void haptics.selection();
        onToggle(group.id);
      }}
      accessibilityRole="button"
      accessibilityState={{ expanded: isExpanded }}
      accessibilityLabel={`${group.label}, ${group.sublabel}, ${money(group.totalSpending, currency)}`}
      style={({ pressed }) => [
        styles.container,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderBottomWidth: 1,
          borderBottomLeftRadius: isLastItem ? radius.xl : 0,
          borderBottomRightRadius: isLastItem ? radius.xl : 0,
          marginBottom: isLastItem ? spacing[4] : 0,
          opacity: pressed ? 0.92 : 1,
        },
      ]}
    >
      <View style={styles.leftCol}>
        <View
          style={[
            styles.iconWrap,
            {
              backgroundColor: isExpanded ? `${colors.primary}1A` : colors.surfaceElevated,
            },
          ]}
        >
          <Feather
            name="calendar"
            size={16}
            color={isExpanded ? colors.primary : colors.fgMuted}
          />
        </View>

        <View style={styles.textCol}>
          <Text style={[styles.label, { color: colors.fg }]} numberOfLines={1}>
            {group.label}
          </Text>
          <Text style={[styles.sublabel, { color: colors.fgMuted }]}>
            {group.sublabel}
          </Text>
        </View>
      </View>

      <View style={styles.rightCol}>
        <Text style={[styles.totalAmount, { color: colors.fg }]}>
          {money(group.totalSpending, currency)}
        </Text>
        <Animated.View style={{ transform: [{ rotate: chevronRotate }] }}>
          <Feather
            name="chevron-down"
            size={18}
            color={isExpanded ? colors.primary : colors.fgMuted}
          />
        </Animated.View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing[4],
    paddingVertical: 14,
    borderLeftWidth: 1,
    borderRightWidth: 1,
  },
  leftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: spacing[3],
    marginRight: spacing[2],
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  label: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
  },
  sublabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  rightCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  totalAmount: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    fontVariant: ['tabular-nums'],
  },
});
