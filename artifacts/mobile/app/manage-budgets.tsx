import React, { useEffect, useMemo, useState, useCallback } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { useFinance } from "@/context/FinanceContext";
import { fontSize, fontWeight, radius, spacing } from "@/constants/tokens";
import { money } from "@/utils/format";
import { CategoryVisual } from "@/components/ui/CategoryVisual";
import { haptics } from "@/utils/haptics";
import type { CategoryBudgets } from "@/components/CategoryBudgetModal";
import { SingleCategoryBudgetModal } from "@/components/SingleCategoryBudgetModal";

const BUDGET_STORAGE_KEY = "@pocketflow/monthly_budget";
const CATEGORY_BUDGETS_STORAGE_KEY = "@pocketflow/category_budgets";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export default function ManageBudgetsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { categories, transactions, settings } = useFinance();
  const params = useLocalSearchParams<{ month?: string; year?: string }>();

  const now = new Date();
  const selMonth =
    params.month !== undefined && !isNaN(Number(params.month))
      ? Number(params.month)
      : now.getMonth();
  const selYear =
    params.year !== undefined && !isNaN(Number(params.year))
      ? Number(params.year)
      : now.getFullYear();

  const [totalMonthlyBudget, setTotalMonthlyBudget] = useState(0);
  const [categoryBudgets, setCategoryBudgets] = useState<CategoryBudgets>({});
  const [editingTarget, setEditingTarget] = useState<{
    name: string;
    iconName?: string;
    spent: number;
    effectiveBudget: number;
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      try {
        const [savedBudget, savedCategoryBudgets] = await Promise.all([
          AsyncStorage.getItem(BUDGET_STORAGE_KEY),
          AsyncStorage.getItem(CATEGORY_BUDGETS_STORAGE_KEY),
        ]);
        if (!mounted) return;

        if (savedBudget) {
          const num = parseFloat(savedBudget);
          if (!isNaN(num) && num > 0) {
            setTotalMonthlyBudget(num);
          }
        }

        if (savedCategoryBudgets) {
          try {
            const parsed = JSON.parse(savedCategoryBudgets);
            if (parsed && typeof parsed === "object") {
              setCategoryBudgets(parsed);
            }
          } catch {
            // ignore corrupted data
          }
        }
      } catch (err) {
        console.warn("Failed to load manage budgets state:", err);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const categoryExpenses = useMemo(() => {
    const map: Record<string, number> = {};
    transactions.forEach((tx) => {
      if (tx.type !== "EXPENSE") return;
      const d = new Date(tx.date);
      if (d.getMonth() !== selMonth || d.getFullYear() !== selYear) return;
      const key = tx.category || "Other";
      map[key] = (map[key] || 0) + tx.amount;
    });
    return map;
  }, [transactions, selMonth, selYear]);

  const getEffectiveCategoryBudget = useCallback(
    (categoryName: string) => {
      if (categoryBudgets[categoryName] && categoryBudgets[categoryName] > 0) {
        return categoryBudgets[categoryName];
      }
      const foundKey = Object.keys(categoryBudgets).find(
        (k) => k.toLowerCase() === categoryName.toLowerCase(),
      );
      if (foundKey && categoryBudgets[foundKey] > 0) {
        return categoryBudgets[foundKey];
      }
      const explicitAllocated = Object.entries(categoryBudgets).reduce(
        (sum, [key, val]) =>
          val > 0 && key.toLowerCase() !== categoryName.toLowerCase()
            ? sum + val
            : sum,
        0,
      );
      const configuredCount = Object.keys(categoryBudgets).filter(
        (key) => categoryBudgets[key] > 0,
      ).length;
      const totalCount = Math.max(categories.length, 1);
      const remainingCount = Math.max(totalCount - configuredCount, 1);
      const remainingPool = Math.max(totalMonthlyBudget - explicitAllocated, 0);
      return remainingPool / remainingCount;
    },
    [categoryBudgets, categories.length, totalMonthlyBudget],
  );

  const hasExplicitBudget = useCallback(
    (categoryName: string) => {
      return Object.entries(categoryBudgets).some(
        ([k, v]) => k.toLowerCase() === categoryName.toLowerCase() && v > 0,
      );
    },
    [categoryBudgets],
  );

  const totalAllocated = useMemo(() => {
    return Object.values(categoryBudgets).reduce(
      (sum, val) => (typeof val === "number" && val > 0 ? sum + val : sum),
      0,
    );
  }, [categoryBudgets]);

  const unallocated = totalMonthlyBudget - totalAllocated;
  const isOverAllocated = totalMonthlyBudget > 0 && unallocated < 0;

  const persistBudgets = async (nextBudgets: CategoryBudgets) => {
    await AsyncStorage.setItem(
      CATEGORY_BUDGETS_STORAGE_KEY,
      JSON.stringify(nextBudgets),
    );
    setCategoryBudgets(nextBudgets);
    void haptics.success();
  };

  const handleDistributeRemaining = async () => {
    void haptics.selection();
    const unsetCats = categories.filter((c) => !hasExplicitBudget(c.name));
    if (unsetCats.length === 0) {
      Alert.alert(
        "All Categories Set",
        "Every category already has an explicit custom budget.",
      );
      return;
    }
    if (unallocated <= 0) {
      Alert.alert(
        "No Remaining Budget",
        "Your total monthly budget has already been fully allocated.",
      );
      return;
    }
    const perCategory = Math.floor(unallocated / unsetCats.length);
    if (perCategory <= 0) {
      Alert.alert(
        "Too Little Remaining",
        "Remaining budget is too small to split across unset categories.",
      );
      return;
    }
    const next: CategoryBudgets = { ...categoryBudgets };
    unsetCats.forEach((c) => {
      next[c.name] = perCategory;
    });
    await persistBudgets(next);
  };

  const handleResetAll = async () => {
    void haptics.selection();
    await persistBudgets({});
  };

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: colors.canvas, paddingTop: insets.top },
      ]}
    >
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.divider }]}>
        <Pressable
          onPress={() => {
            void haptics.selection();
            router.back();
          }}
          hitSlop={8}
          style={[
            styles.backBtn,
            { backgroundColor: colors.surfaceRecessed },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Feather name="arrow-left" size={19} color={colors.fg} />
        </Pressable>
        <View style={styles.headerTextWrap}>
          <Text style={[styles.headerTitle, { color: colors.fg }]}>
            Manage Budgets
          </Text>
          <Text style={[styles.headerSub, { color: colors.fgMuted }]}>
            Tap the three dots on any category to edit its limit
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 24, 32) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Allocation Summary Card */}
        <View
          style={[
            styles.summaryCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.summaryTopRow}>
            <View>
              <Text style={[styles.summaryLabel, { color: colors.fgMuted }]}>
                Monthly Budget
              </Text>
              <Text style={[styles.summaryBudgetVal, { color: colors.fg }]}>
                {money(totalMonthlyBudget, settings.currency)}
              </Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={[styles.summaryLabel, { color: colors.fgMuted }]}>
                Allocated
              </Text>
              <Text
                style={[
                  styles.summaryAllocVal,
                  {
                    color: isOverAllocated
                      ? colors.error || "#EF4444"
                      : colors.primary,
                  },
                ]}
              >
                {money(totalAllocated, settings.currency)}
              </Text>
            </View>
          </View>

          <View style={styles.barTrack}>
            <View
              style={[
                styles.barFill,
                {
                  backgroundColor: isOverAllocated
                    ? colors.error || "#EF4444"
                    : colors.primary,
                  width: `${Math.min(
                    (totalAllocated / Math.max(totalMonthlyBudget, 1)) * 100,
                    100,
                  )}%`,
                },
              ]}
            />
          </View>

          <Text
            style={[
              styles.allocationStatusText,
              {
                color: isOverAllocated
                  ? colors.error || "#EF4444"
                  : colors.fgMuted,
              },
            ]}
          >
            {isOverAllocated
              ? `Overallocated by ${money(Math.abs(unallocated), settings.currency)}`
              : unallocated > 0
                ? `${money(unallocated, settings.currency)} remaining to allocate`
                : totalMonthlyBudget > 0
                  ? "Fully balanced!"
                  : "Set a monthly budget to track remaining allocation"}
          </Text>
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActionsRow}>
          <Pressable
            onPress={() => {
              void handleDistributeRemaining();
            }}
            style={[
              styles.quickBtn,
              { backgroundColor: `${colors.primary}15` },
            ]}
          >
            <Feather name="pie-chart" size={13} color={colors.primary} />
            <Text style={[styles.quickBtnText, { color: colors.primary }]}>
              Split Remaining
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              void handleResetAll();
            }}
            style={[
              styles.quickBtn,
              { backgroundColor: colors.surfaceRecessed },
            ]}
          >
            <Feather name="rotate-ccw" size={13} color={colors.fgMuted} />
            <Text style={[styles.quickBtnText, { color: colors.fgMuted }]}>
              Reset to Auto
            </Text>
          </Pressable>
        </View>

        {/* Category Cards */}
        <View style={styles.cardsList}>
          {categories.map((cat) => {
            const spent = categoryExpenses[cat.name] || 0;
            const target = getEffectiveCategoryBudget(cat.name);
            const isExplicit = hasExplicitBudget(cat.name);
            const diff = target - spent;
            const pct = target > 0 ? Math.min(100, Math.round((spent / target) * 100)) : 0;
            const isOver = target > 0 && spent > target;
            const barColor = isOver
              ? colors.error || "#EF4444"
              : pct > 80
                ? colors.warning || "#F59E0B"
                : cat.color || colors.primary;

            const openEditor = () => {
              void haptics.selection();
              setEditingTarget({
                name: cat.name,
                iconName: cat.icon || cat.name,
                spent,
                effectiveBudget: target,
              });
            };

            return (
              <Pressable
                key={cat.id || cat.name}
                onPress={openEditor}
                style={({ pressed }) => [
                  styles.categoryCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    opacity: pressed ? 0.92 : 1,
                  },
                ]}
              >
                <View style={styles.cardTopRow}>
                  <View style={styles.cardLeft}>
                    <CategoryVisual
                      categoryName={cat.name}
                      iconName={cat.icon}
                      size="small"
                    />
                    <View style={styles.cardTitleWrap}>
                      <Text
                        style={[styles.catName, { color: colors.fg }]}
                        numberOfLines={1}
                      >
                        {cat.name}
                      </Text>
                      <Text
                        style={[styles.catSpent, { color: colors.fgMuted }]}
                      >
                        {money(spent, settings.currency)} spent
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      openEditor();
                    }}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${cat.name} budget`}
                    style={({ pressed }) => [
                      styles.dotsBtn,
                      { opacity: pressed ? 0.55 : 1 },
                    ]}
                  >
                    <Feather
                      name="more-vertical"
                      size={18}
                      color={colors.fgMuted}
                    />
                  </Pressable>
                </View>

                {/* Progress Bar */}
                <View style={styles.cardBarTrack}>
                  <View
                    style={[
                      styles.cardBarFill,
                      {
                        width: `${pct}%`,
                        backgroundColor: barColor,
                      },
                    ]}
                  />
                </View>

                {/* Target & Remaining Footer */}
                <View style={styles.cardFooterRow}>
                  <Text style={[styles.targetText, { color: colors.fgMuted }]}>
                    Target {money(target, settings.currency)}
                    {!isExplicit ? " (Auto)" : ""}
                  </Text>
                  <Text
                    style={[
                      styles.remainingText,
                      {
                        color: isOver
                          ? colors.error || "#EF4444"
                          : colors.fgMuted,
                      },
                    ]}
                  >
                    {isOver
                      ? `${money(Math.abs(diff), settings.currency)} over`
                      : `${money(Math.max(0, diff), settings.currency)} remaining`}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {/* Centered Individual Category Budget Popup */}
      {editingTarget && (
        <SingleCategoryBudgetModal
          visible={Boolean(editingTarget)}
          categoryName={editingTarget.name}
          iconName={editingTarget.iconName}
          monthLabel={MONTH_NAMES[selMonth] || "This Month"}
          spentAmount={editingTarget.spent}
          effectiveBudget={editingTarget.effectiveBudget}
          initialBudgets={categoryBudgets}
          totalMonthlyBudget={totalMonthlyBudget}
          currency={settings.currency}
          onClose={() => setEditingTarget(null)}
          onSave={persistBudgets}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: spacing[3],
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
  },
  headerSub: {
    fontSize: fontSize.xs,
    marginTop: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing[4],
    paddingTop: spacing[4],
  },
  summaryCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing[4],
    marginBottom: spacing[3],
  },
  summaryTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  summaryLabel: {
    fontSize: fontSize.xs,
    textTransform: "uppercase",
    fontWeight: fontWeight.semibold,
  },
  summaryBudgetVal: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    marginTop: 2,
  },
  summaryAllocVal: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    marginTop: 2,
  },
  barTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(150,150,150,0.2)",
    marginTop: spacing[3],
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: 3,
  },
  allocationStatusText: {
    fontSize: fontSize.xs,
    marginTop: spacing[2],
    fontWeight: fontWeight.medium,
  },
  quickActionsRow: {
    flexDirection: "row",
    gap: spacing[2],
    marginBottom: spacing[4],
  },
  quickBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    borderRadius: radius.full,
  },
  quickBtnText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  cardsList: {
    gap: spacing[3],
  },
  categoryCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing[4],
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing[3],
  },
  cardLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: spacing[2],
  },
  cardTitleWrap: {
    flex: 1,
    marginLeft: spacing[3],
  },
  catName: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  catSpent: {
    fontSize: fontSize.xs,
    marginTop: 2,
  },
  dotsBtn: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    marginRight: -4,
  },
  cardBarTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(150,150,150,0.18)",
    overflow: "hidden",
    marginBottom: spacing[2],
  },
  cardBarFill: {
    height: "100%",
    borderRadius: 3,
  },
  cardFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  targetText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  remainingText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
});
