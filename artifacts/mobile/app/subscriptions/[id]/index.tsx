import React, { useMemo, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  Pressable,
  Linking,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";
import { useFinance } from "@/context/FinanceContext";
import { useColors } from "@/hooks/useColors";
import { haptics } from "@/utils/haptics";
import { money } from "@/utils/format";
import {
  calculateRenewalProgress,
  formatRenewalDate,
  createOccurrenceKey,
  type RecurringPayment,
} from "@/utils/recurringPayments";
import {
  findCatalogMatch,
  type SubscriptionCatalogItem,
} from "@/utils/subscriptionCatalog";
import { LOGO_ASSETS } from "@/utils/merchantLogoResolver";
import { AnimatedPressable } from "@/components/motion/AnimatedPressable";
import { DeleteConfirmationModal } from "@/components/ui/DeleteConfirmationModal";
import { BankLogo } from "@/components/ui/BankLogo";
import { AmbientBrandGlow } from "@/components/subscriptions/AmbientBrandGlow";
import { SubscriptionLogo } from "@/components/subscriptions/SubscriptionLogo";
import { radius } from "@/constants/tokens";

const MONTH_NAMES_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

function formatDateDisplay(dateStr: string): string {
  try {
    const parts = dateStr.split("-").map(Number);
    if (parts.length === 3 && !isNaN(parts[0])) {
      const d = new Date(parts[0], parts[1] - 1, parts[2]);
      return `${MONTH_NAMES_SHORT[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
    }
  } catch {}
  return dateStr;
}

export default function SubscriptionDetailsScreen() {
  const router = useRouter();
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    recurringPayments,
    transactions,
    accounts,
    settings,
    recordRecurringPayment,
    updateRecurringPayment,
    deleteRecurringPayment,
  } = useFinance();

  const [billingHistoryExpanded, setBillingHistoryExpanded] = useState(false);

  // Custom Modals State
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [pendingCancelAction, setPendingCancelAction] = useState<"cancel" | "resume" | null>(null);
  const [isTogglingCancel, setIsTogglingCancel] = useState(false);

  const subscription = useMemo<RecurringPayment | undefined>(() => {
    return recurringPayments.find((p) => p.id === id);
  }, [recurringPayments, id]);

  const catalogMatch = useMemo<SubscriptionCatalogItem | null>(() => {
    if (!subscription) return null;
    return findCatalogMatch(subscription.name);
  }, [subscription]);

  // Renewal progress calculation (last billed date, next due date, days elapsed, ratio)
  const renewalProgress = useMemo(() => {
    if (!subscription) {
      return {
        lastBilledDate: "",
        nextDueDate: "",
        totalDays: 30,
        currentDay: 1,
        progressRatio: 0,
      };
    }
    return calculateRenewalProgress(subscription);
  }, [subscription]);

  // Confirmed transactions linked to this subscription (both debits and credits/refunds)
  const linkedTransactions = useMemo(() => {
    if (!subscription) return [];
    const subNameClean = subscription.name.trim().toLowerCase();
    return transactions.filter((t) => {
      if (t.subscriptionId && t.subscriptionId === subscription.id) return true;
      if (
        t.type === "EXPENSE" &&
        t.description &&
        t.description.trim().toLowerCase() === subNameClean
      ) {
        return true;
      }
      return false;
    });
  }, [transactions, subscription]);

  // Total net spent across confirmed transactions (expenses minus refunds)
  const totalSpent = useMemo(() => {
    return Math.max(
      0,
      linkedTransactions.reduce((sum, t) => {
        const amt = Math.abs(Number(t.amount)) || 0;
        return t.type === "INCOME" ? sum - amt : sum + amt;
      }, 0)
    );
  }, [linkedTransactions]);

  // Account details
  const account = useMemo(() => {
    if (!subscription?.accountId) return null;
    return accounts.find((a) => a.id === subscription.accountId) || null;
  }, [accounts, subscription]);

  const accountNumberDisplay = useMemo(() => {
    if (!account) return "";
    const last4 = account.cardLast4 || account.accountNumberLast4;
    if (last4) return `•••• ${last4}`;
    return "";
  }, [account]);

  const accountName = useMemo(() => {
    return account ? account.name : "Default Account";
  }, [account]);

  // Format frequency label
  const frequencyLabel = useMemo(() => {
    if (!subscription) return "";
    switch (subscription.frequency) {
      case "MONTHLY":
        return "Monthly";
      case "YEARLY":
        return "Yearly";
      case "WEEKLY":
        return "Weekly";
      case "DAILY":
        return "Daily";
      default:
        return "Monthly";
    }
  }, [subscription]);

  const openCancelModal = () => {
    if (!subscription || isTogglingCancel) return;
    setPendingCancelAction(subscription.status === "CANCELLED" ? "resume" : "cancel");
    setCancelModalVisible(true);
  };

  const handleConfirmToggleCancel = async () => {
    if (!subscription || !pendingCancelAction || isTogglingCancel) return;
    const nextStatus = pendingCancelAction === "resume" ? "ACTIVE" : "CANCELLED";

    setIsTogglingCancel(true);
    setCancelModalVisible(false);
    void haptics.selection();
    try {
      await updateRecurringPayment(subscription.id, {
        status: nextStatus,
        cancelledAt: nextStatus === "CANCELLED" ? new Date().toISOString() : undefined,
      });
    } finally {
      setIsTogglingCancel(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!subscription) return;
    void haptics.selection();
    await deleteRecurringPayment(subscription.id);
    setDeleteModalVisible(false);
    router.replace("/subscriptions" as any);
  };

  const openWebsite = async () => {
    const url = subscription?.website || catalogMatch?.website;
    if (!url) return;
    try {
      void haptics.selection();
      const validUrl = url.startsWith("http") ? url : `https://${url}`;
      const canOpen = await Linking.canOpenURL(validUrl);
      if (canOpen) {
        await Linking.openURL(validUrl);
      }
    } catch {}
  };

  if (!subscription) {
    return (
      <SafeAreaView
        edges={["top", "bottom"]}
        style={[styles.container, { backgroundColor: colors.canvas }]}
      >
        <View style={styles.header}>
          <AnimatedPressable
            style={styles.iconButton}
            onPress={() => router.back()}
          >
            <Feather name="arrow-left" size={22} color={colors.fg} />
          </AnimatedPressable>
          <Text style={[styles.headerTitle, { color: colors.fg }]}>Details</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.centered}>
          <Text style={{ color: colors.fgMuted }}>Subscription not found.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const isCancelled = subscription.status === "CANCELLED";
  const isPaused = subscription.status === "PAUSED";
  const isActive = subscription.status === "ACTIVE" || !subscription.status;

  const websiteUrl = subscription.website || catalogMatch?.website;
  const brandColor = catalogMatch?.brandColor || colors.primary;
  const logoSource =
    catalogMatch?.logoKey && catalogMatch.logoKey in LOGO_ASSETS
      ? (LOGO_ASSETS as any)[catalogMatch.logoKey]
      : null;

  return (
    <SafeAreaView
      edges={["top", "bottom"]}
      style={[styles.container, { backgroundColor: colors.canvas }]}
    >
      {/* ── Top Header: [ Back ]  Details  [ Edit ]  [ Delete ] ── */}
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

        <Text style={[styles.headerTitle, { color: colors.fg }]}>
          Details
        </Text>

        <AnimatedPressable
          style={styles.iconButton}
          onPress={() => setDeleteModalVisible(true)}
          accessibilityLabel="Delete Subscription"
        >
          <Feather name="trash-2" size={18} color={colors.expense} />
        </AnimatedPressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Hero Section (Transparent Brand Logo with Soft Diffuse Glow) ── */}
        <View style={styles.heroSection}>
          {/* Ambient Diffuse Brand Glow — Smooth SVG Radial Gradient */}
          <AmbientBrandGlow
            brandColor={brandColor}
            width={280}
            height={200}
            isDark={colors.isDark}
          />

          {/* Transparent Logo without colored disc container */}
          <View style={styles.transparentLogoContainer}>
            <SubscriptionLogo
              subscription={subscription}
              size={56}
              borderRadius={14}
            />
          </View>

          <Text style={[styles.heroName, { color: colors.fg }]}>
            {subscription.name}
          </Text>

          <Text style={[styles.heroPrice, { color: colors.fg }]}>
            {money(subscription.amount, subscription.currency || settings.currency)}{" "}
            <Text style={[styles.heroFrequency, { color: colors.fgMuted }]}>
              {subscription.paymentType === "one_time"
                ? "One-Time"
                : frequencyLabel}
            </Text>
          </Text>
        </View>

        {/* ── Renewal Progress Card ──────────────────────────────── */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.renewalHeaderRow}>
            <Text style={[styles.renewalTitle, { color: colors.fg }]}>
              {formatRenewalDate(subscription.nextDueDate)}
            </Text>

            <Pressable
              style={[
                styles.statusBadge,
                {
                  backgroundColor: isActive
                    ? "rgba(124, 255, 102, 0.15)"
                    : isPaused
                    ? "rgba(247, 214, 106, 0.15)"
                    : "rgba(255, 139, 154, 0.15)",
                },
              ]}
              onPress={openCancelModal}
            >
              <Feather
                name={isActive ? "refresh-cw" : isPaused ? "pause" : "x"}
                size={12}
                color={
                  isActive
                    ? colors.income
                    : isPaused
                    ? colors.warning
                    : colors.expense
                }
                style={{ marginRight: 4 }}
              />
              <Text
                style={[
                  styles.statusBadgeText,
                  {
                    color: isActive
                      ? colors.income
                      : isPaused
                      ? colors.warning
                      : colors.expense,
                  },
                ]}
              >
                {isActive ? "Active" : isPaused ? "Paused" : "Cancelled"}
              </Text>
            </Pressable>
          </View>

          {/* Progress Bar */}
          <View
            style={[
              styles.progressBarTrack,
              { backgroundColor: colors.surfaceElevated },
            ]}
          >
            <View
              style={[
                styles.progressBarFill,
                {
                  width: `${Math.round(renewalProgress.progressRatio * 100)}%`,
                  backgroundColor: isActive ? colors.primary : colors.fgSubtle,
                },
              ]}
            />
          </View>

          {/* Bottom Info Row */}
          <View style={styles.renewalFooterRow}>
            <Text style={[styles.renewalFooterText, { color: colors.fgMuted }]}>
              Last Billed {formatDateDisplay(renewalProgress.lastBilledDate)}
            </Text>
            <Text style={[styles.renewalFooterText, { color: colors.fgMuted }]}>
              Day {renewalProgress.currentDay} of {renewalProgress.totalDays}
            </Text>
          </View>
        </View>

        {/* ── Total Spent Card ───────────────────────────────────── */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.totalSpentRow}>
            <View
              style={[
                styles.spentIconBox,
                { backgroundColor: "rgba(255, 139, 154, 0.15)" },
              ]}
            >
              <Feather name="trending-up" size={20} color={colors.expense} />
            </View>

            <View style={styles.spentDetails}>
              <Text style={[styles.spentTitle, { color: colors.fg }]}>
                Total Spent
              </Text>
              <Text style={[styles.spentSubtitle, { color: colors.fgMuted }]}>
                Since {formatDateDisplay(subscription.startDate)}
              </Text>
            </View>

            <Text style={[styles.spentAmount, { color: colors.fg }]}>
              {money(totalSpent, subscription.currency || settings.currency)}
            </Text>
          </View>
        </View>

        {/* ── Grouped Info Card ──────────────────────────────────── */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              paddingVertical: 4,
            },
          ]}
        >
          {/* Section 1: Billing History (Expandable) */}
          <Pressable
            style={styles.groupedRow}
            onPress={() => {
              void haptics.selection();
              setBillingHistoryExpanded(!billingHistoryExpanded);
            }}
          >
            <View style={styles.groupedRowLeft}>
              <Feather
                name="file-text"
                size={18}
                color={colors.fgMuted}
                style={styles.groupedRowIcon}
              />
              <Text style={[styles.groupedRowLabel, { color: colors.fg }]}>
                Billing History
              </Text>
            </View>
            <Feather
              name={billingHistoryExpanded ? "chevron-up" : "chevron-down"}
              size={18}
              color={colors.fgMuted}
            />
          </Pressable>

          {billingHistoryExpanded && (
            <View style={styles.historyContainer}>
              {linkedTransactions.length === 0 ? (
                <Text
                  style={[styles.emptyHistoryText, { color: colors.fgSubtle }]}
                >
                  No recorded transactions yet. Use "Mark as Paid" to record
                  a payment.
                </Text>
              ) : (
                linkedTransactions.slice(0, 10).map((t) => (
                  <View key={t.id} style={styles.historyItemRow}>
                    <View>
                      <Text style={[styles.historyItemDate, { color: colors.fg }]}>
                        {formatDateDisplay(t.date)}
                      </Text>
                      <Text
                        style={[
                          styles.historyItemAccount,
                          { color: colors.fgMuted },
                        ]}
                      >
                        {accounts.find((a) => a.id === t.accountId)?.name || "Account"}
                      </Text>
                    </View>
                    <Text
                      style={[styles.historyItemAmount, { color: colors.fg }]}
                    >
                      {money(t.amount, settings.currency)}
                    </Text>
                  </View>
                ))
              )}
            </View>
          )}

          <View style={[styles.cardDivider, { backgroundColor: colors.border }]} />

          {/* Section 2: Category */}
          <View style={styles.groupedRow}>
            <View style={styles.groupedRowLeft}>
              <Feather
                name="tag"
                size={18}
                color={colors.fgMuted}
                style={styles.groupedRowIcon}
              />
              <Text style={[styles.groupedRowLabel, { color: colors.fg }]}>
                Category
              </Text>
            </View>
            <Text style={[styles.groupedRowValue, { color: colors.fgMuted }]}>
              {subscription.category || "Entertainment"}
            </Text>
          </View>

          <View style={[styles.cardDivider, { backgroundColor: colors.border }]} />

          {/* Section 3: Account */}
          <View style={styles.groupedRow}>
            <View style={styles.groupedRowLeft}>
              <Feather
                name="credit-card"
                size={18}
                color={colors.fgMuted}
                style={styles.groupedRowIcon}
              />
              <Text style={[styles.groupedRowLabel, { color: colors.fg }]}>
                Account
              </Text>
            </View>
            <View
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "flex-end",
                marginLeft: 12,
                maxWidth: "65%",
              }}
            >
              {account ? (
                <>
                  <BankLogo
                    accountName={account.name}
                    accountType={account.type}
                    size="small"
                    style={{ marginRight: 8, flexShrink: 0 }}
                  />
                  <View style={{ flexShrink: 1, alignItems: "flex-end" }}>
                    <Text
                      style={[styles.groupedRowValue, { color: colors.fg }]}
                      numberOfLines={1}
                      ellipsizeMode="tail"
                    >
                      {account.name}
                    </Text>
                    {accountNumberDisplay ? (
                      <Text
                        style={{
                          fontSize: 11,
                          color: colors.fgMuted,
                          fontWeight: "500",
                          marginTop: 1,
                        }}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                      >
                        {accountNumberDisplay}
                      </Text>
                    ) : null}
                  </View>
                </>
              ) : (
                <Text
                  style={[styles.groupedRowValue, { color: colors.fgMuted }]}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {accountName}
                </Text>
              )}
            </View>
          </View>

          {/* Section 4: Website (Clickable if present) */}
          {websiteUrl && (
            <>
              <View
                style={[styles.cardDivider, { backgroundColor: colors.border }]}
              />
              <Pressable style={styles.groupedRow} onPress={openWebsite}>
                <View style={styles.groupedRowLeft}>
                  <Feather
                    name="globe"
                    size={18}
                    color={colors.fgMuted}
                    style={styles.groupedRowIcon}
                  />
                  <Text style={[styles.groupedRowLabel, { color: colors.fg }]}>
                    Website
                  </Text>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <Text
                    style={[
                      styles.groupedRowValue,
                      { color: colors.primary, marginRight: 4 },
                    ]}
                  >
                    {websiteUrl.replace(/^https?:\/\//, "")}
                  </Text>
                  <Feather
                    name="external-link"
                    size={14}
                    color={colors.primary}
                  />
                </View>
              </Pressable>
            </>
          )}

          {/* Section 5: Notes (If present) */}
          {subscription.notes && (
            <>
              <View
                style={[styles.cardDivider, { backgroundColor: colors.border }]}
              />
              <View style={styles.groupedNotesRow}>
                <Text style={[styles.groupedRowLabel, { color: colors.fg, marginBottom: 4 }]}>
                  Notes
                </Text>
                <Text style={[styles.groupedNotesText, { color: colors.fgMuted }]}>
                  {subscription.notes}
                </Text>
              </View>
            </>
          )}
        </View>

        {/* ── New Bottom Layout: [ Edit Subscription ] then Mark as Cancelled ── */}
        <View style={styles.actionsContainer}>
          {/* Full-width Edit Subscription button */}
          <AnimatedPressable
            style={[
              styles.editButtonFull,
              { backgroundColor: colors.primary },
            ]}
            onPress={() => {
              void haptics.selection();
              router.push(`/subscriptions/${subscription.id}/edit` as any);
            }}
            accessibilityLabel="Edit Subscription"
          >
            <Feather
              name="edit-2"
              size={18}
              color={colors.onPrimary}
              style={{ marginRight: 8 }}
            />
            <Text
              style={[
                styles.editButtonFullText,
                { color: colors.onPrimary },
              ]}
            >
              Edit Subscription
            </Text>
          </AnimatedPressable>

          {/* Mark as Cancelled / Resume Subscription */}
          <AnimatedPressable
            style={[
              styles.cancelButton,
              {
                borderColor: isCancelled ? colors.border : colors.expense,
                backgroundColor: isCancelled ? colors.surface : "transparent",
              },
            ]}
            onPress={openCancelModal}
            accessibilityLabel={
              isCancelled ? "Resume Subscription" : "Mark as Cancelled"
            }
          >
            <Text
              style={[
                styles.cancelButtonText,
                { color: isCancelled ? colors.fg : colors.expense },
              ]}
            >
              {isCancelled ? "Resume Subscription" : "Mark as Cancelled"}
            </Text>
          </AnimatedPressable>
        </View>
      </ScrollView>

      {/* ── Custom Modal: Delete Confirmation ───────────────────── */}
      <DeleteConfirmationModal
        visible={deleteModalVisible}
        title="Delete subscription?"
        message={`${subscription.name} will be removed from your subscriptions. Previously recorded transactions will remain in your spending history.`}
        confirmText="Delete"
        cancelText="Cancel"
        isDestructive={true}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteModalVisible(false)}
      />

      {/* ── Custom Modal: Cancel Confirmation ───────────────────── */}
      <DeleteConfirmationModal
        visible={cancelModalVisible}
        title={
          pendingCancelAction === "resume"
            ? "Resume subscription tracking?"
            : "Mark subscription as cancelled?"
        }
        message={
          pendingCancelAction === "resume"
            ? "Zeno will resume tracking renewal schedules for this subscription."
            : "Zeno will stop tracking future renewals for this subscription. Your previous billing history will remain available. (Note: This does not cancel your subscription with the service provider.)"
        }
        confirmText={pendingCancelAction === "resume" ? "Resume" : "Mark as Cancelled"}
        cancelText="Cancel"
        isDestructive={pendingCancelAction !== "resume"}
        onConfirm={handleConfirmToggleCancel}
        onCancel={() => setCancelModalVisible(false)}
      />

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
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  // Hero Section
  heroSection: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 26,
  },
  diffuseGlowLayer: {
    position: "absolute",
    width: 200,
    height: 200,
    borderRadius: 100,
    alignSelf: "center",
    top: 6,
  },
  transparentLogoContainer: {
    width: 72,
    height: 72,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  transparentLogoImage: {
    width: 68,
    height: 68,
  },
  monogramLogoBox: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  monogramLogoText: {
    color: "#FFFFFF",
    fontSize: 26,
    fontWeight: "700",
  },
  heroName: {
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: -0.4,
    marginTop: 14,
    marginBottom: 6,
    textAlign: "center",
  },
  heroPrice: {
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  heroFrequency: {
    fontSize: 15,
    fontWeight: "500",
  },
  // Card
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 16,
    marginBottom: 14,
  },
  renewalHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  renewalTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: "600",
  },
  progressBarTrack: {
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
    marginBottom: 10,
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 4,
  },
  renewalFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  renewalFooterText: {
    fontSize: 12,
    fontWeight: "500",
  },
  // Total Spent
  totalSpentRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  spentIconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  spentDetails: {
    flex: 1,
  },
  spentTitle: {
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 2,
  },
  spentSubtitle: {
    fontSize: 12,
  },
  spentAmount: {
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  // Grouped Card
  groupedRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  groupedRowLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  groupedRowIcon: {
    marginRight: 12,
  },
  groupedRowLabel: {
    fontSize: 15,
    fontWeight: "500",
  },
  groupedRowValue: {
    fontSize: 14,
    fontWeight: "500",
  },
  groupedNotesRow: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  groupedNotesText: {
    fontSize: 13,
    lineHeight: 18,
  },
  cardDivider: {
    height: 1,
    marginHorizontal: 16,
  },
  historyContainer: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 8,
  },
  emptyHistoryText: {
    fontSize: 13,
    lineHeight: 18,
    paddingVertical: 4,
  },
  historyItemRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  historyItemDate: {
    fontSize: 14,
    fontWeight: "600",
  },
  historyItemAccount: {
    fontSize: 12,
  },
  historyItemAmount: {
    fontSize: 14,
    fontWeight: "600",
  },
  // Bottom Actions
  actionsContainer: {
    marginTop: 10,
    gap: 12,
  },
  editButtonFull: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: radius.full,
  },
  editButtonFullText: {
    fontSize: 16,
    fontWeight: "700",
  },
  cancelButton: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 15,
    borderRadius: radius.full,
    borderWidth: 1.5,
  },
  cancelButtonText: {
    fontSize: 15,
    fontWeight: "600",
  },
});
