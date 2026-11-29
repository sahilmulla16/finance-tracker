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
import { money } from "@/utils/format";
import {
  formatToDateString,
  getSubscriptionOccurrencesForMonth,
  type RecurringPayment,
} from "@/utils/recurringPayments";
import { MerchantLogo } from "@/components/ui/MerchantLogo";
import { SubscriptionLogo } from "@/components/subscriptions/SubscriptionLogo";
import { AnimatedPressable } from "@/components/motion/AnimatedPressable";
import { radius } from "@/constants/tokens";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const MONTH_NAMES_FULL = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const MONTH_NAMES_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

interface CalendarDayCell {
  date: Date;
  dateStr: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  subscriptions: RecurringPayment[];
}

export default function SubscriptionCalendarScreen() {
  const router = useRouter();
  const colors = useColors();
  const { recurringPayments, settings } = useFinance();

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(today.getMonth()); // 0-indexed
  const [selectedDateStr, setSelectedDateStr] = useState<string>(
    formatToDateString(today)
  );

  // Month payments map: dateStr -> RecurringPayment[]
  const occurrencesMap = useMemo(() => {
    return getSubscriptionOccurrencesForMonth(
      recurringPayments,
      currentYear,
      currentMonth
    );
  }, [recurringPayments, currentYear, currentMonth]);

  // Total payments and amount in current month
  const monthSummary = useMemo(() => {
    let count = 0;
    let total = 0;
    for (const subs of occurrencesMap.values()) {
      for (const s of subs) {
        count++;
        total += Math.abs(Number(s.amount)) || 0;
      }
    }
    return { count, total };
  }, [occurrencesMap]);

  // Build grid of 35 or 42 cells (Mon - Sun)
  const calendarGrid = useMemo(() => {
    const firstDay = new Date(currentYear, currentMonth, 1);
    const lastDay = new Date(currentYear, currentMonth + 1, 0);

    // Monday-based day of week: 0 = Mon, 6 = Sun
    const firstDayOfWeek = (firstDay.getDay() + 6) % 7;
    const daysInMonth = lastDay.getDate();

    // Previous month trailing days
    const prevMonthLastDay = new Date(currentYear, currentMonth, 0).getDate();

    const cells: CalendarDayCell[] = [];

    // Leading days from previous month
    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      const dayNum = prevMonthLastDay - i;
      const d = new Date(currentYear, currentMonth - 1, dayNum);
      d.setHours(0, 0, 0, 0);
      const dStr = formatToDateString(d);
      cells.push({
        date: d,
        dateStr: dStr,
        dayNumber: dayNum,
        isCurrentMonth: false,
        isToday: d.getTime() === today.getTime(),
        isSelected: dStr === selectedDateStr,
        subscriptions: occurrencesMap.get(dStr) || [],
      });
    }

    // Days in current month
    for (let i = 1; i <= daysInMonth; i++) {
      const d = new Date(currentYear, currentMonth, i);
      d.setHours(0, 0, 0, 0);
      const dStr = formatToDateString(d);
      cells.push({
        date: d,
        dateStr: dStr,
        dayNumber: i,
        isCurrentMonth: true,
        isToday: d.getTime() === today.getTime(),
        isSelected: dStr === selectedDateStr,
        subscriptions: occurrencesMap.get(dStr) || [],
      });
    }

    // Trailing days from next month to fill grid
    const remaining = (7 - (cells.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      const d = new Date(currentYear, currentMonth + 1, i);
      d.setHours(0, 0, 0, 0);
      const dStr = formatToDateString(d);
      cells.push({
        date: d,
        dateStr: dStr,
        dayNumber: i,
        isCurrentMonth: false,
        isToday: d.getTime() === today.getTime(),
        isSelected: dStr === selectedDateStr,
        subscriptions: occurrencesMap.get(dStr) || [],
      });
    }

    return cells;
  }, [currentYear, currentMonth, selectedDateStr, occurrencesMap, today]);

  // Subscriptions for the selected date
  const selectedDateSubs = useMemo(() => {
    return occurrencesMap.get(selectedDateStr) || [];
  }, [occurrencesMap, selectedDateStr]);

  // Formatted selected date header (e.g. "Sun, 1 Nov" or "Today, 27 Nov")
  const selectedDateFormatted = useMemo(() => {
    const parts = selectedDateStr.split("-").map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()];
    const m = MONTH_NAMES_SHORT[d.getMonth()];
    const day = d.getDate();
    return `${weekday}, ${day} ${m}`;
  }, [selectedDateStr]);

  // Navigate months
  const goToPrevMonth = () => {
    void haptics.selection();
    if (currentMonth === 0) {
      setCurrentYear((y) => y - 1);
      setCurrentMonth(11);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const goToNextMonth = () => {
    void haptics.selection();
    if (currentMonth === 11) {
      setCurrentYear((y) => y + 1);
      setCurrentMonth(0);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  const resetToThisMonth = () => {
    void haptics.selection();
    setCurrentYear(today.getFullYear());
    setCurrentMonth(today.getMonth());
    setSelectedDateStr(formatToDateString(today));
  };

  return (
    <SafeAreaView
      edges={["top", "bottom"]}
      style={[styles.container, { backgroundColor: colors.canvas }]}
    >
      {/* ── Header ─────────────────────────────────────────────── */}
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
            Calendar
          </Text>
        </View>

        <AnimatedPressable
          style={[
            styles.thisMonthButton,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
          onPress={resetToThisMonth}
          accessibilityLabel="Reset to this month"
        >
          <Text style={[styles.thisMonthText, { color: colors.fg }]}>
            This month
          </Text>
        </AnimatedPressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Month Selector ─────────────────────────────────────── */}
        <View style={styles.monthNavRow}>
          <Pressable
            style={[
              styles.arrowButton,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            onPress={goToPrevMonth}
            accessibilityLabel="Previous month"
          >
            <Feather name="chevron-left" size={18} color={colors.fg} />
          </Pressable>

          <View style={styles.monthTitleContainer}>
            <Text style={[styles.monthTitle, { color: colors.fg }]}>
              {MONTH_NAMES_FULL[currentMonth]} {currentYear}
            </Text>
            <Text style={[styles.monthSubtitle, { color: colors.fgMuted }]}>
              {monthSummary.count} payments · {money(monthSummary.total, settings.currency)}
            </Text>
          </View>

          <Pressable
            style={[
              styles.arrowButton,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            onPress={goToNextMonth}
            accessibilityLabel="Next month"
          >
            <Feather name="chevron-right" size={18} color={colors.fg} />
          </Pressable>
        </View>

        {/* ── 7-Column Calendar Card ─────────────────────────────── */}
        <View
          style={[
            styles.calendarCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          {/* Weekday Labels */}
          <View style={styles.weekdayRow}>
            {WEEKDAYS.map((wd) => (
              <View key={wd} style={styles.weekdayCell}>
                <Text style={[styles.weekdayText, { color: colors.fgSubtle }]}>
                  {wd}
                </Text>
              </View>
            ))}
          </View>

          {/* Grid Cells */}
          <View style={styles.gridContainer}>
            {calendarGrid.map((cell) => {
              const hasSubs = cell.subscriptions.length > 0;
              const firstSub = cell.subscriptions[0];

              return (
                <Pressable
                  key={cell.dateStr}
                  style={[
                    styles.dayCell,
                    cell.isSelected && [
                      styles.selectedDayCell,
                      {
                        borderColor: colors.primary,
                        backgroundColor: colors.isDark
                          ? "rgba(183, 255, 99, 0.1)"
                          : "rgba(30, 60, 45, 0.08)",
                      },
                    ],
                  ]}
                  onPress={() => {
                    void haptics.selection();
                    setSelectedDateStr(cell.dateStr);
                  }}
                >
                  {/* Day number */}
                  <View style={styles.dayNumberRow}>
                    <Text
                      style={[
                        styles.dayNumber,
                        {
                          color: cell.isCurrentMonth
                            ? cell.isToday
                              ? colors.primary
                              : colors.fg
                            : colors.fgSubtle,
                          fontWeight:
                            cell.isToday || cell.isSelected ? "700" : "500",
                        },
                      ]}
                    >
                      {cell.dayNumber}
                    </Text>
                    {cell.isToday && (
                      <View
                        style={[
                          styles.todayDot,
                          { backgroundColor: colors.primary },
                        ]}
                      />
                    )}
                  </View>

                  {/* Scheduled Brand Logo(s) */}
                  <View style={styles.cellLogoContainer}>
                    {hasSubs && (
                      <View style={styles.logoBadgeRow}>
                        <SubscriptionLogo
                          subscription={firstSub}
                          size={24}
                          borderRadius={6}
                        />
                        {cell.subscriptions.length > 1 && (
                          <View
                            style={[
                              styles.multiBadge,
                              { backgroundColor: colors.surfaceElevated },
                            ]}
                          >
                            <Text
                              style={[
                                styles.multiBadgeText,
                                { color: colors.fgMuted },
                              ]}
                            >
                              +{cell.subscriptions.length - 1}
                            </Text>
                          </View>
                        )}
                      </View>
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* ── Selected Date Agenda ───────────────────────────────── */}
        <View style={styles.agendaSection}>
          <Text style={[styles.agendaHeader, { color: colors.fg }]}>
            {selectedDateFormatted}
          </Text>

          {selectedDateSubs.length === 0 ? (
            <View
              style={[
                styles.emptyAgendaCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Feather
                name="check-circle"
                size={20}
                color={colors.fgSubtle}
                style={{ marginBottom: 6 }}
              />
              <Text
                style={[styles.emptyAgendaText, { color: colors.fgMuted }]}
              >
                No payments due on this day
              </Text>
            </View>
          ) : (
            <View style={styles.agendaList}>
              {selectedDateSubs.map((sub) => {
                const isPaid = sub.status === "COMPLETED";

                return (
                  <AnimatedPressable
                    key={sub.id}
                    style={[
                      styles.agendaCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                    onPress={() => {
                      void haptics.selection();
                      router.push(`/subscriptions/${sub.id}` as any);
                    }}
                    accessibilityLabel={`${sub.name}, ${money(sub.amount, sub.currency || settings.currency)}`}
                  >
                    <SubscriptionLogo
                      subscription={sub}
                      size={40}
                      borderRadius={12}
                    />

                    <View style={styles.agendaDetails}>
                      <Text
                        style={[styles.agendaName, { color: colors.fg }]}
                        numberOfLines={1}
                      >
                        {sub.name}
                      </Text>
                      <View
                        style={[
                          styles.statusPill,
                          {
                            backgroundColor: isPaid
                              ? "rgba(124, 255, 102, 0.15)"
                              : "rgba(247, 214, 106, 0.15)",
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusPillText,
                            {
                              color: isPaid ? colors.income : colors.warning,
                            },
                          ]}
                        >
                          {isPaid ? "Paid" : "Renews"}
                        </Text>
                      </View>
                    </View>

                    <Text style={[styles.agendaPrice, { color: colors.fg }]}>
                      {money(sub.amount, sub.currency || settings.currency)}
                    </Text>
                  </AnimatedPressable>
                );
              })}
            </View>
          )}
        </View>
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
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  thisMonthButton: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  thisMonthText: {
    fontSize: 13,
    fontWeight: "600",
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 36,
  },
  // Month Navigator
  monthNavRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginVertical: 12,
  },
  arrowButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  monthTitleContainer: {
    alignItems: "center",
  },
  monthTitle: {
    fontSize: 19,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  monthSubtitle: {
    fontSize: 13,
    fontWeight: "500",
    marginTop: 2,
  },
  // Calendar Card
  calendarCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 18,
    marginBottom: 20,
  },
  weekdayRow: {
    flexDirection: "row",
    marginBottom: 12,
  },
  weekdayCell: {
    flex: 1,
    alignItems: "center",
  },
  weekdayText: {
    fontSize: 13,
    fontWeight: "600",
  },
  gridContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  dayCell: {
    width: "14.285%",
    minHeight: 54,
    paddingVertical: 5,
    paddingHorizontal: 3,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "transparent",
    marginBottom: 6,
  },
  selectedDayCell: {
    borderWidth: 1.5,
  },
  dayNumberRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  dayNumber: {
    fontSize: 14,
    fontWeight: "600",
  },
  todayDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  cellLogoContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  logoBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  multiBadge: {
    paddingHorizontal: 3,
    paddingVertical: 1,
    borderRadius: 4,
  },
  multiBadgeText: {
    fontSize: 8,
    fontWeight: "700",
  },
  // Agenda
  agendaSection: {
    marginTop: 4,
  },
  agendaHeader: {
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.2,
    marginBottom: 10,
  },
  emptyAgendaCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyAgendaText: {
    fontSize: 13,
  },
  agendaList: {
    gap: 10,
  },
  agendaCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  agendaDetails: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  agendaName: {
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 4,
  },
  statusPill: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: "600",
  },
  agendaPrice: {
    fontSize: 15,
    fontWeight: "700",
  },
});
