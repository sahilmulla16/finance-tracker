import React, { useMemo, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  Pressable,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useFinance } from "@/context/FinanceContext";
import { useColors } from "@/hooks/useColors";
import { haptics } from "@/utils/haptics";
import { money, formatTotalBalance } from "@/utils/format";
import {
  computeMonthlyAverage,
  computeDueIn30Days,
  formatRenewalDate,
  type RecurringPayment,
} from "@/utils/recurringPayments";
import { MerchantLogo } from "@/components/ui/MerchantLogo";
import { SubscriptionLogo } from "@/components/subscriptions/SubscriptionLogo";
import { AnimatedPressable } from "@/components/motion/AnimatedPressable";
import {
  useSubscriptionIntelligence,
  type NeedsAttentionItem,
} from "@/hooks/useSubscriptionIntelligence";
import { SubscriptionSuggestionCard } from "@/components/subscriptions/SubscriptionSuggestionCard";
import { SubscriptionAttentionCard } from "@/components/subscriptions/SubscriptionAttentionCard";
import { typography, radius } from "@/constants/tokens";

type TimeRange = "6M" | "1Y";
type SortOption = "UPCOMING" | "AMOUNT_DESC" | "AMOUNT_ASC" | "NAME";

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

export default function SubscriptionsDashboardScreen() {
  const router = useRouter();
  const colors = useColors();
  const { recurringPayments, transactions, settings } = useFinance();

  const [timeRange, setTimeRange] = useState<TimeRange>("6M");
  const [selectedBarIndex, setSelectedBarIndex] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>("UPCOMING");

  // Smart Renewals Intelligence: Discovery & Needs Attention
  const {
    discoveredSuggestions,
    attentionItems,
    dismissSuggestion,
  } = useSubscriptionIntelligence();

  const [activeAttentionItem, setActiveAttentionItem] = useState<NeedsAttentionItem | null>(null);

  // Summary figures
  const monthlyAverage = useMemo(() => {
    return computeMonthlyAverage(recurringPayments);
  }, [recurringPayments]);

  const dueIn30Days = useMemo(() => {
    return computeDueIn30Days(recurringPayments);
  }, [recurringPayments]);

  const activeCount = useMemo(() => {
    return recurringPayments.filter(
      (p) => (p.status === "ACTIVE" || !p.status) && p.paymentType !== "one_time"
    ).length;
  }, [recurringPayments]);

  // Monthly Spending calculation from confirmed transactions
  const spendingTrend = useMemo(() => {
    const monthsCount = timeRange === "6M" ? 6 : 12;
    const now = new Date();
    const result: Array<{
      monthIndex: number;
      year: number;
      monthLabel: string;
      fullLabel: string;
      amount: number;
      isCurrent: boolean;
    }> = [];

    // Set of known subscription IDs & names
    const subIds = new Set(recurringPayments.map((p) => p.id));
    const subNames = new Set(
      recurringPayments.map((p) => p.name.trim().toLowerCase())
    );

    for (let i = monthsCount - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = d.getFullYear();
      const month = d.getMonth();
      const isCurrent = i === 0;

      // Filter transactions for this month
      let monthTotal = 0;
      for (let j = 0; j < transactions.length; j++) {
        const tx = transactions[j];
        if (tx.type !== "EXPENSE") continue;

        const isLinkedSub =
          (tx.subscriptionId && subIds.has(tx.subscriptionId)) ||
          (tx.description && subNames.has(tx.description.trim().toLowerCase())) ||
          (tx.category && tx.category.toLowerCase().includes("subscript"));

        if (!isLinkedSub) continue;

        if (tx.date) {
          const [txY, txM] = tx.date.split("-").map(Number);
          if (txY === year && txM === month + 1) {
            monthTotal += Math.abs(Number(tx.amount)) || 0;
          }
        }
      }

      result.push({
        monthIndex: month,
        year,
        monthLabel: MONTH_NAMES[month],
        fullLabel: `${MONTH_NAMES[month]} ${year}`,
        amount: Math.round(monthTotal),
        isCurrent,
      });
    }

    return result;
  }, [timeRange, recurringPayments, transactions]);

  // Selected or current month for chart summary
  const activeMonthData = useMemo(() => {
    if (spendingTrend.length === 0) return null;
    if (
      selectedBarIndex !== null &&
      selectedBarIndex >= 0 &&
      selectedBarIndex < spendingTrend.length
    ) {
      return spendingTrend[selectedBarIndex];
    }
    return spendingTrend[spendingTrend.length - 1];
  }, [spendingTrend, selectedBarIndex]);

  // Delta calculation vs previous month
  const deltaBadge = useMemo(() => {
    if (!activeMonthData || spendingTrend.length < 2) return null;
    const currIndex = spendingTrend.indexOf(activeMonthData);
    if (currIndex <= 0) return null;
    const prev = spendingTrend[currIndex - 1];
    if (prev.amount === 0) {
      if (activeMonthData.amount === 0) return { text: "0% vs " + prev.monthLabel, isUp: false };
      return { text: "+100% vs " + prev.monthLabel, isUp: true };
    }
    const pct = Math.round(
      ((activeMonthData.amount - prev.amount) / prev.amount) * 100
    );
    const sign = pct >= 0 ? "↑" : "↓";
    return {
      text: `${sign} ${Math.abs(pct)}% vs ${prev.monthLabel}`,
      isUp: pct > 0,
    };
  }, [activeMonthData, spendingTrend]);

  // Max value for bar scaling
  const maxSpending = useMemo(() => {
    const max = Math.max(...spendingTrend.map((s) => s.amount), 1);
    return max;
  }, [spendingTrend]);

  // Sorted subscriptions list
  const sortedSubscriptions = useMemo(() => {
    const list = [...recurringPayments];
    switch (sortBy) {
      case "UPCOMING":
        return list.sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));
      case "AMOUNT_DESC":
        return list.sort(
          (a, b) => (Math.abs(Number(b.amount)) || 0) - (Math.abs(Number(a.amount)) || 0)
        );
      case "AMOUNT_ASC":
        return list.sort(
          (a, b) => (Math.abs(Number(a.amount)) || 0) - (Math.abs(Number(b.amount)) || 0)
        );
      case "NAME":
        return list.sort((a, b) => a.name.localeCompare(b.name));
      default:
        return list;
    }
  }, [recurringPayments, sortBy]);

  const cycleSort = () => {
    void haptics.selection();
    const cycle: SortOption[] = [
      "UPCOMING",
      "AMOUNT_DESC",
      "AMOUNT_ASC",
      "NAME",
    ];
    const nextIdx = (cycle.indexOf(sortBy) + 1) % cycle.length;
    setSortBy(cycle[nextIdx]);
  };

  const sortLabel = useMemo(() => {
    switch (sortBy) {
      case "UPCOMING":
        return "Upcoming";
      case "AMOUNT_DESC":
        return "Price: High";
      case "AMOUNT_ASC":
        return "Price: Low";
      case "NAME":
        return "Name";
    }
  }, [sortBy]);

  return (
    <SafeAreaView
      edges={["top", "bottom"]}
      style={[styles.container, { backgroundColor: colors.canvas }]}
    >
      {/* ── Top Header ─────────────────────────────────────────── */}
      <View style={styles.header}>
        <AnimatedPressable
          style={styles.iconButton}
          onPress={() => {
            void haptics.selection();
            router.back();
          }}
          accessibilityLabel="Back"
        >
          <Feather name="arrow-left" size={22} color={colors.fg} />
        </AnimatedPressable>

        <View style={styles.headerCenter} pointerEvents="none">
          <Text style={[styles.headerTitle, { color: colors.fg }]}>
            Subscriptions
          </Text>
        </View>

        <View style={styles.headerActions}>
          <AnimatedPressable
            style={[
              styles.iconButton,
              { backgroundColor: colors.surface },
            ]}
            onPress={() => {
              void haptics.selection();
              router.push("/subscriptions/calendar" as any);
            }}
            accessibilityLabel="Open Calendar"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Feather name="calendar" size={18} color={colors.fg} />
          </AnimatedPressable>

          <AnimatedPressable
            style={[
              styles.addButton,
              { backgroundColor: colors.primary },
            ]}
            onPress={() => {
              void haptics.selection();
              router.push("/subscriptions/select-service" as any);
            }}
            accessibilityLabel="Add Subscription"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Feather name="plus" size={20} color={colors.onPrimary} />
          </AnimatedPressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Summary Metric Cards ───────────────────────────────── */}
        <View style={styles.metricsRow}>
          {/* Card 1: Monthly Average */}
          <View
            style={[
              styles.metricCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.metricLabel, { color: colors.fgMuted }]}>
              Monthly Average
            </Text>
            <Text style={[styles.metricValue, { color: colors.fg }]}>
              {formatTotalBalance(monthlyAverage, settings.currency)}
            </Text>
            <View style={styles.metricFooter}>
              <View
                style={[
                  styles.metricBadge,
                  { backgroundColor: colors.surfaceElevated },
                ]}
              >
                <Text style={[styles.metricBadgeText, { color: colors.fgMuted }]}>
                  {activeCount} Active
                </Text>
              </View>
              <Text style={{ color: colors.fgSubtle, fontSize: 12 }}>••</Text>
            </View>
          </View>

          {/* Card 2: Due in 30 Days */}
          <View
            style={[
              styles.metricCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.metricLabel, { color: colors.fgMuted }]}>
              Due in 30 Days
            </Text>
            <Text style={[styles.metricValue, { color: colors.fg }]}>
              {money(dueIn30Days.total, settings.currency)}
            </Text>
            <View style={styles.metricFooter}>
              <View
                style={[
                  styles.metricBadge,
                  {
                    backgroundColor:
                      dueIn30Days.count > 0 ? "rgba(247, 214, 106, 0.15)" : colors.surfaceElevated,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.metricBadgeText,
                    {
                      color:
                        dueIn30Days.count > 0 ? colors.warning : colors.fgMuted,
                    },
                  ]}
                >
                  {dueIn30Days.count} Payments
                </Text>
              </View>
              <Text style={{ color: colors.fgSubtle, fontSize: 12 }}>••</Text>
            </View>
          </View>
        </View>

        {/* ── Monthly Spending Card & Chart ──────────────────────── */}
        <View
          style={[
            styles.chartCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          {/* Card Title & 6M/1Y Toggle */}
          <View style={styles.chartHeaderRow}>
            <Text style={[styles.chartTitle, { color: colors.fg }]}>
              Monthly Spending
            </Text>

            <View
              style={[
                styles.toggleContainer,
                { backgroundColor: colors.surfaceElevated },
              ]}
            >
              <Pressable
                style={[
                  styles.toggleSegment,
                  timeRange === "6M" && {
                    backgroundColor: colors.primary,
                  },
                ]}
                onPress={() => {
                  void haptics.selection();
                  setTimeRange("6M");
                  setSelectedBarIndex(null);
                }}
              >
                {timeRange === "6M" && (
                  <Feather
                    name="check"
                    size={12}
                    color={colors.onPrimary}
                    style={{ marginRight: 4 }}
                  />
                )}
                <Text
                  style={[
                    styles.toggleText,
                    {
                      color:
                        timeRange === "6M"
                          ? colors.onPrimary
                          : colors.fgMuted,
                      fontFamily:
                        timeRange === "6M"
                          ? typography.displayFamily
                          : typography.bodyFamily,
                      fontWeight: timeRange === "6M" ? "600" : "400",
                    },
                  ]}
                >
                  6M
                </Text>
              </Pressable>

              <Pressable
                style={[
                  styles.toggleSegment,
                  timeRange === "1Y" && {
                    backgroundColor: colors.primary,
                  },
                ]}
                onPress={() => {
                  void haptics.selection();
                  setTimeRange("1Y");
                  setSelectedBarIndex(null);
                }}
              >
                {timeRange === "1Y" && (
                  <Feather
                    name="check"
                    size={12}
                    color={colors.onPrimary}
                    style={{ marginRight: 4 }}
                  />
                )}
                <Text
                  style={[
                    styles.toggleText,
                    {
                      color:
                        timeRange === "1Y"
                          ? colors.onPrimary
                          : colors.fgMuted,
                      fontFamily:
                        timeRange === "1Y"
                          ? typography.displayFamily
                          : typography.bodyFamily,
                      fontWeight: timeRange === "1Y" ? "600" : "400",
                    },
                  ]}
                >
                  1Y
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Amount Display & Delta Badge */}
          <View style={styles.chartValueRow}>
            <Text style={[styles.chartAmount, { color: colors.fg }]}>
              {money(activeMonthData?.amount || 0, settings.currency)}
            </Text>

            {deltaBadge && (
              <View
                style={[
                  styles.deltaBadge,
                  {
                    backgroundColor: deltaBadge.isUp
                      ? "rgba(255, 139, 154, 0.15)"
                      : "rgba(124, 255, 102, 0.15)",
                  },
                ]}
              >
                <Text
                  style={[
                    styles.deltaBadgeText,
                    {
                      color: deltaBadge.isUp ? colors.expense : colors.income,
                    },
                  ]}
                >
                  {deltaBadge.text}
                </Text>
              </View>
            )}
          </View>

          {/* Vertical Capsule Bars */}
          <View style={styles.barsContainer}>
            {spendingTrend.map((item, index) => {
              const isSelected =
                selectedBarIndex === index ||
                (selectedBarIndex === null && index === spendingTrend.length - 1);
              const heightPct = Math.max(
                12,
                Math.round((item.amount / maxSpending) * 100)
              );

              return (
                <Pressable
                  key={`${item.year}-${item.monthIndex}`}
                  style={styles.barColumn}
                  onPress={() => {
                    void haptics.selection();
                    setSelectedBarIndex(index);
                  }}
                >
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barCapsule,
                        {
                          height: `${heightPct}%`,
                          backgroundColor: isSelected
                            ? colors.primary
                            : colors.isDark
                            ? "rgba(183, 255, 99, 0.25)"
                            : "rgba(30, 60, 45, 0.2)",
                        },
                      ]}
                    />
                  </View>
                  <Text
                    style={[
                      styles.barLabel,
                      {
                        color: isSelected ? colors.fg : colors.fgSubtle,
                        fontWeight: isSelected ? "600" : "400",
                      },
                    ]}
                  >
                    {item.monthLabel}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Indicator Dot */}
          <View style={styles.chartDotRow}>
            <View
              style={[
                styles.chartDot,
                { backgroundColor: colors.primary, width: 14 },
              ]}
            />
            <View
              style={[
                styles.chartDot,
                { backgroundColor: colors.surfaceElevated },
              ]}
            />
          </View>
        </View>

        {/* ── Contextual Smart Renewals: Attention & Discovery ─────── */}
        {attentionItems.length > 0 && (
          <SubscriptionAttentionCard
            items={attentionItems}
            onSelect={(item) => setActiveAttentionItem(item)}
          />
        )}

        {discoveredSuggestions.length > 0 && (
          <SubscriptionSuggestionCard
            suggestions={discoveredSuggestions}
            onDismiss={dismissSuggestion}
          />
        )}

        {/* ── Subscriptions Section ──────────────────────────────── */}
        <View style={styles.subsSectionHeader}>
          <Text style={[styles.subsTitle, { color: colors.fg }]}>
            Subscriptions
          </Text>

          <AnimatedPressable
            style={styles.sortButton}
            onPress={cycleSort}
            accessibilityLabel={`Sort subscriptions, current: ${sortLabel}`}
          >
            <Text style={[styles.sortButtonText, { color: colors.fgMuted }]}>
              {sortLabel}
            </Text>
            <Feather
              name="arrow-down"
              size={14}
              color={colors.fgMuted}
              style={{ marginLeft: 4 }}
            />
          </AnimatedPressable>
        </View>

        {/* Subscriptions List or Empty State */}
        {sortedSubscriptions.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.emptyIconCircle,
                { backgroundColor: colors.surfaceElevated },
              ]}
            >
              <Feather name="repeat" size={32} color={colors.primary} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.fg }]}>
              No Subscriptions Yet
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.fgMuted }]}>
              Track Netflix, Spotify, iCloud and your recurring commitments in
              one place with smart renewal notifications.
            </Text>
            <AnimatedPressable
              style={[
                styles.emptyActionButton,
                { backgroundColor: colors.primary },
              ]}
              onPress={() => {
                void haptics.selection();
                router.push("/subscriptions/select-service" as any);
              }}
            >
              <Text
                style={[
                  styles.emptyActionButtonText,
                  { color: colors.onPrimary },
                ]}
              >
                Add Your First Subscription
              </Text>
            </AnimatedPressable>
          </View>
        ) : (
          <View style={styles.subsList}>
            {sortedSubscriptions.map((sub) => {
              const renewalText = formatRenewalDate(sub.nextDueDate);
              const freqText =
                sub.frequency === "MONTHLY"
                  ? "Monthly"
                  : sub.frequency === "YEARLY"
                  ? "Yearly"
                  : sub.frequency === "WEEKLY"
                  ? "Weekly"
                  : "Daily";

              return (
                <AnimatedPressable
                  key={sub.id}
                  style={[
                    styles.subCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                  onPress={() => {
                    void haptics.selection();
                    router.push(`/subscriptions/${sub.id}` as any);
                  }}
                  accessibilityLabel={`${sub.name}, ${money(sub.amount, sub.currency || settings.currency)} ${freqText}`}
                >
                  <SubscriptionLogo
                    subscription={sub}
                    size={44}
                    borderRadius={14}
                  />

                  <View style={styles.subDetails}>
                    <Text
                      style={[styles.subName, { color: colors.fg }]}
                      numberOfLines={1}
                    >
                      {sub.name}
                    </Text>
                    <Text
                      style={[
                        styles.subRenewal,
                        {
                          color:
                            renewalText.includes("today") ||
                            renewalText.includes("tomorrow")
                              ? colors.warning
                              : colors.fgMuted,
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {renewalText}
                    </Text>
                  </View>

                  <View style={styles.subPriceColumn}>
                    <Text style={[styles.subPrice, { color: colors.fg }]}>
                      {money(sub.amount, sub.currency || settings.currency)}
                    </Text>
                    <Text
                      style={[styles.subFrequency, { color: colors.fgMuted }]}
                    >
                      {sub.paymentType === "one_time" ? "One-Time" : freqText}
                    </Text>
                  </View>
                </AnimatedPressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 52,
    position: "relative",
  },
  headerCenter: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.3,
    textAlign: "center",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 36,
  },
  // Metrics
  metricsRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
    marginBottom: 16,
  },
  metricCard: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 14,
  },
  metricLabel: {
    fontSize: 12,
    fontWeight: "500",
    marginBottom: 6,
  },
  metricValue: {
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.5,
    marginBottom: 10,
  },
  metricFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  metricBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  metricBadgeText: {
    fontSize: 11,
    fontWeight: "600",
  },
  // Chart
  chartCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 16,
    marginBottom: 20,
  },
  chartHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: "600",
  },
  toggleContainer: {
    flexDirection: "row",
    borderRadius: radius.full,
    padding: 3,
  },
  toggleSegment: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  toggleText: {
    fontSize: 12,
  },
  chartValueRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    gap: 10,
  },
  chartAmount: {
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  deltaBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  deltaBadgeText: {
    fontSize: 12,
    fontWeight: "600",
  },
  barsContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    height: 110,
    paddingTop: 10,
  },
  barColumn: {
    flex: 1,
    alignItems: "center",
    height: "100%",
    justifyContent: "flex-end",
  },
  barTrack: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "flex-end",
    paddingBottom: 6,
  },
  barCapsule: {
    width: 22,
    borderRadius: 11,
  },
  barLabel: {
    fontSize: 11,
    marginTop: 4,
  },
  chartDotRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
  },
  chartDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  // Subscriptions section
  subsSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  subsTitle: {
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  sortButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  sortButtonText: {
    fontSize: 13,
    fontWeight: "500",
  },
  subsList: {
    gap: 10,
  },
  subCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  subDetails: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  subName: {
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 3,
  },
  subRenewal: {
    fontSize: 12,
    fontWeight: "400",
  },
  subPriceColumn: {
    alignItems: "flex-end",
  },
  subPrice: {
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 3,
  },
  subFrequency: {
    fontSize: 12,
  },
  // Empty state
  emptyCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 24,
    alignItems: "center",
    marginTop: 10,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 20,
    paddingHorizontal: 12,
  },
  emptyActionButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: radius.full,
  },
  emptyActionButtonText: {
    fontSize: 14,
    fontWeight: "600",
  },
});
