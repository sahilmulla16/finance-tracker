import React, { useMemo, useState } from "react";
import {
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { useFinance } from "@/context/FinanceContext";
import { fontSize, fontWeight, radius, spacing } from "@/constants/tokens";
import { money } from "@/utils/format";
import { AccountCard, CategoryVisual, getCardLast4 } from "@/components/ui";
import { computeCreditCardSummary } from "@/services/creditCardEngine";
import { RecordBillPaymentModal } from "@/components/RecordBillPaymentModal";
import { haptics } from "@/utils/haptics";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const BILL_STATUS_META = {
  paid: { label: "Paid", color: "#10B981" },
  partially_paid: { label: "Partially Paid", color: "#F59E0B" },
  unpaid: { label: "Unpaid", color: "#3B82F6" },
  overdue: { label: "Overdue", color: "#EF4444" },
  not_recorded: { label: "Statement Not Recorded", color: "#64748B" },
} as const;

export default function CreditCardOverviewScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { accounts, transactions, settings, getAccountBalance } = useFinance();
  const params = useLocalSearchParams<{ id?: string; index?: string }>();

  const [paymentModalVisible, setPaymentModalVisible] = useState(false);

  const account = useMemo(
    () => accounts.find((a) => a.id === params.id),
    [accounts, params.id],
  );
  const fallbackIndex = Number(params.index) || 0;

  const summary = useMemo(() => {
    if (!account) return null;
    return computeCreditCardSummary(
      account,
      getAccountBalance(account.id),
      transactions,
    );
  }, [account, getAccountBalance, transactions]);

  const cardTransactions = useMemo(() => {
    if (!account) return [];
    return transactions
      .filter(
        (tx) =>
          tx.accountId === account.id ||
          tx.fromAccountId === account.id ||
          tx.toAccountId === account.id,
      )
      .slice(0, 6);
  }, [account, transactions]);

  if (!account || !summary) {
    return (
      <View
        style={[
          styles.screen,
          {
            backgroundColor: colors.canvas,
            paddingTop: insets.top,
            justifyContent: "center",
            alignItems: "center",
          },
        ]}
      >
        <Text style={{ color: colors.fgMuted, fontSize: fontSize.base }}>
          Credit card not found.
        </Text>
      </View>
    );
  }

  const currency = settings.currency || account.currency || "INR";
  const statusMeta = BILL_STATUS_META[summary.billStatus];
  const utilColor =
    summary.utilizationPercent > 80
      ? colors.error || "#EF4444"
      : summary.utilizationPercent > 50
        ? colors.warning || "#F59E0B"
        : colors.primary;

  const cardWidth = Math.min(SCREEN_WIDTH - 36, 350);

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: colors.canvas, paddingTop: insets.top },
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => {
            void haptics.selection();
            router.back();
          }}
          hitSlop={8}
          style={[styles.iconBtn, { backgroundColor: colors.surfaceRecessed }]}
        >
          <Feather name="arrow-left" size={19} color={colors.fg} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.fg }]}>
          Credit Card
        </Text>
        <Pressable
          onPress={() => {
            void haptics.selection();
            router.push({
              pathname: "/edit-account",
              params: { id: account.id, index: String(fallbackIndex) },
            } as never);
          }}
          hitSlop={8}
          style={[styles.iconBtn, { backgroundColor: colors.surfaceRecessed }]}
          accessibilityLabel="Edit credit card"
        >
          <Feather name="edit-2" size={16} color={colors.fg} />
        </Pressable>
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 24, 32) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Card Preview */}
        <View style={styles.previewWrap} pointerEvents="none">
          <AccountCard
            name={account.name}
            displayName={account.displayName}
            type={account.type}
            cardType={account.cardType ?? "CREDIT"}
            balance={getAccountBalance(account.id)}
            currency={currency}
            last4={
              account.cardLast4 ||
              account.accountNumberLast4 ||
              getCardLast4("", fallbackIndex)
            }
            cardLast4={account.cardLast4}
            accountNumberLast4={account.accountNumberLast4}
            colorThemeIndex={account.colorThemeIndex ?? fallbackIndex % 3}
            customColor={account.customColor}
            isDefault={account.isDefault}
            width={cardWidth}
            height={186}
            interactive={false}
            isEditing={false}
            showActions={false}
          />
        </View>

        {/* 2. Credit Summary */}
        <View
          style={[
            styles.sectionCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.fg }]}>
            Credit Summary
          </Text>

          <View style={styles.metricsRow}>
            <View style={styles.metricCol}>
              <Text style={[styles.metricLabel, { color: colors.fgMuted }]}>
                Total Outstanding
              </Text>
              <Text style={[styles.metricVal, { color: colors.fg }]}>
                {money(summary.totalOutstanding, currency)}
              </Text>
            </View>
            <View style={[styles.metricCol, { alignItems: "flex-end" }]}>
              <Text style={[styles.metricLabel, { color: colors.fgMuted }]}>
                Est. Available Credit
              </Text>
              <Text style={[styles.metricVal, { color: colors.primary }]}>
                {summary.hasCreditLimit
                  ? money(summary.estimatedAvailableCredit, currency)
                  : "No limit set"}
              </Text>
            </View>
          </View>

          {summary.hasCreditLimit && (
            <>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    {
                      width: `${Math.min(100, summary.utilizationPercent)}%`,
                      backgroundColor: utilColor,
                    },
                  ]}
                />
              </View>
              <View style={styles.utilFooter}>
                <Text style={[styles.utilText, { color: colors.fgMuted }]}>
                  Credit Limit: {money(summary.creditLimit, currency)}
                </Text>
                <Text style={[styles.utilText, { color: utilColor }]}>
                  {summary.utilizationPercent}% used
                </Text>
              </View>
            </>
          )}
        </View>

        {/* 3. Upcoming Bill */}
        <View
          style={[
            styles.sectionCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.billHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.fg }]}>
              Upcoming Bill
            </Text>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: `${statusMeta.color}18` },
              ]}
            >
              <Text style={[styles.statusText, { color: statusMeta.color }]}>
                {statusMeta.label}
              </Text>
            </View>
          </View>

          {summary.unpaidStatementAmount !== undefined ? (
            <View style={styles.billBody}>
              <View style={styles.billMetricRow}>
                <Text style={[styles.metricLabel, { color: colors.fgMuted }]}>
                  Remaining Statement Due
                </Text>
                <Text style={[styles.billAmount, { color: colors.fg }]}>
                  {money(summary.unpaidStatementAmount, currency)}
                </Text>
              </View>
              {summary.effectiveDueDate && (
                <View style={styles.billMetricRow}>
                  <Text style={[styles.metricLabel, { color: colors.fgMuted }]}>
                    {summary.isActualDueDate ? "Due Date" : "Est. Due Date"}
                  </Text>
                  <Text style={[styles.billDate, { color: colors.fg }]}>
                    {summary.effectiveDueDate}
                  </Text>
                </View>
              )}
            </View>
          ) : (
            <Text style={[styles.emptyBillText, { color: colors.fgMuted }]}>
              No confirmed statement recorded yet. Tap edit to record a
              statement amount and due date.
            </Text>
          )}

          <Pressable
            onPress={() => {
              void haptics.selection();
              setPaymentModalVisible(true);
            }}
            style={({ pressed }) => [
              styles.repayBtn,
              {
                backgroundColor: colors.primary,
                opacity: pressed ? 0.88 : 1,
              },
            ]}
          >
            <Feather name="check-circle" size={16} color={colors.onPrimary} />
            <Text style={[styles.repayBtnText, { color: colors.onPrimary }]}>
              Record Bill Payment
            </Text>
          </Pressable>
        </View>

        {/* 4. Outstanding Breakdown (only when statement info exists) */}
        {summary.unpaidStatementAmount !== undefined &&
          summary.unbilledSpending !== undefined && (
            <View
              style={[
                styles.sectionCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.sectionTitle, { color: colors.fg }]}>
                Outstanding Breakdown
              </Text>
              <View style={styles.breakdownRow}>
                <Text style={[styles.metricLabel, { color: colors.fgMuted }]}>
                  Unpaid Statement Amount
                </Text>
                <Text style={[styles.breakdownVal, { color: colors.fg }]}>
                  {money(summary.unpaidStatementAmount, currency)}
                </Text>
              </View>
              <View style={styles.breakdownRow}>
                <Text style={[styles.metricLabel, { color: colors.fgMuted }]}>
                  Unbilled Spending
                </Text>
                <Text style={[styles.breakdownVal, { color: colors.fg }]}>
                  {money(summary.unbilledSpending, currency)}
                </Text>
              </View>
              <View
                style={[
                  styles.breakdownRow,
                  styles.breakdownTotal,
                  { borderTopColor: colors.divider },
                ]}
              >
                <Text
                  style={[
                    styles.metricLabel,
                    { color: colors.fg, fontWeight: fontWeight.bold },
                  ]}
                >
                  Total Outstanding
                </Text>
                <Text
                  style={[
                    styles.breakdownVal,
                    { color: colors.fg, fontWeight: fontWeight.bold },
                  ]}
                >
                  {money(summary.totalOutstanding, currency)}
                </Text>
              </View>
            </View>
          )}

        {/* 5. Recent Transactions */}
        <View
          style={[
            styles.sectionCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.billHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.fg }]}>
              Recent Transactions
            </Text>
            <Pressable
              onPress={() => {
                void haptics.selection();
                router.push({
                  pathname: "/(tabs)/expenses",
                  params: { accountId: account.id },
                });
              }}
            >
              <Text style={[styles.viewAllText, { color: colors.primary }]}>
                View All
              </Text>
            </Pressable>
          </View>

          {cardTransactions.length === 0 ? (
            <Text style={[styles.emptyBillText, { color: colors.fgMuted }]}>
              No transactions recorded on this card yet.
            </Text>
          ) : (
            cardTransactions.map((tx, idx) => {
              const isRepayment =
                tx.type === "TRANSFER" && tx.toAccountId === account.id;
              const isRefund = tx.type === "INCOME";
              const sign = isRepayment || isRefund ? "+" : "-";
              const amtColor =
                isRepayment || isRefund ? "#10B981" : colors.fg;
              return (
                <View
                  key={tx.id}
                  style={[
                    styles.txRow,
                    idx < cardTransactions.length - 1 && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: colors.divider,
                    },
                  ]}
                >
                  <CategoryVisual
                    categoryName={tx.category || "Other"}
                    size="small"
                  />
                  <View style={styles.txInfo}>
                    <Text
                      style={[styles.txTitle, { color: colors.fg }]}
                      numberOfLines={1}
                    >
                      {tx.description || tx.category || "Transaction"}
                    </Text>
                    <Text style={[styles.txDate, { color: colors.fgMuted }]}>
                      {tx.date}
                      {isRepayment ? " • Repayment" : isRefund ? " • Refund" : ""}
                    </Text>
                  </View>
                  <Text style={[styles.txAmount, { color: amtColor }]}>
                    {sign}
                    {money(tx.amount, currency)}
                  </Text>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      <RecordBillPaymentModal
        visible={paymentModalVisible}
        creditCard={account}
        suggestedAmount={
          summary.unpaidStatementAmount !== undefined &&
          summary.unpaidStatementAmount > 0
            ? summary.unpaidStatementAmount
            : Math.max(0, summary.totalOutstanding)
        }
        onClose={() => setPaymentModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
  },
  scrollContent: {
    paddingHorizontal: spacing[4],
    paddingTop: spacing[2],
    gap: spacing[4],
  },
  previewWrap: {
    alignItems: "center",
  },
  sectionCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing[4],
  },
  sectionTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    marginBottom: spacing[3],
  },
  metricsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: spacing[3],
  },
  metricCol: {
    flex: 1,
  },
  metricLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  metricVal: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    marginTop: 2,
  },
  barTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: "rgba(150,150,150,0.18)",
    overflow: "hidden",
    marginBottom: spacing[2],
  },
  barFill: {
    height: "100%",
    borderRadius: 4,
  },
  utilFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  utilText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  billHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing[2],
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  statusText: {
    fontSize: 11,
    fontWeight: fontWeight.bold,
  },
  billBody: {
    gap: spacing[2],
    marginBottom: spacing[3],
  },
  billMetricRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  billAmount: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
  },
  billDate: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  emptyBillText: {
    fontSize: fontSize.xs,
    lineHeight: 18,
    marginBottom: spacing[3],
  },
  repayBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 44,
    borderRadius: radius.lg,
  },
  repayBtnText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
  breakdownRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: spacing[1] + 2,
  },
  breakdownVal: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  breakdownTotal: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: spacing[1],
    paddingTop: spacing[2] + 2,
  },
  viewAllText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  txRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing[2] + 2,
  },
  txInfo: {
    flex: 1,
    marginLeft: spacing[3],
    marginRight: spacing[2],
  },
  txTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  txDate: {
    fontSize: fontSize.xs,
    marginTop: 1,
  },
  txAmount: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
});
