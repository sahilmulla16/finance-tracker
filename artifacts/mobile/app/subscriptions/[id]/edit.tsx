import React, { useMemo, useState, useEffect, useRef } from "react";
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  Modal,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";
import { useFinance } from "@/context/FinanceContext";
import { useColors } from "@/hooks/useColors";
import { haptics } from "@/utils/haptics";
import {
  formatToDateString,
  parseDateString,
  computeNextDueDate,
  formatRenewalDate,
  type RecurrenceFrequency,
  type SubscriptionPaymentType,
  type RecurringPaymentStatus,
} from "@/utils/recurringPayments";
import {
  findCatalogMatch,
  resolveSubscriptionVisual,
  type SubscriptionCatalogItem,
} from "@/utils/subscriptionCatalog";
import { LOGO_ASSETS } from "@/utils/merchantLogoResolver";
import { AnimatedPressable } from "@/components/motion/AnimatedPressable";
import { DateTimePickerModal } from "@/components/DateTimePickerModal";
import { DeleteConfirmationModal } from "@/components/ui/DeleteConfirmationModal";
import { BankLogo } from "@/components/ui/BankLogo";
import { AmbientBrandGlow } from "@/components/subscriptions/AmbientBrandGlow";
import { SubscriptionLogo } from "@/components/subscriptions/SubscriptionLogo";
import { SubscriptionAccountPickerModal } from "@/components/subscriptions/SubscriptionAccountPickerModal";
import { radius } from "@/constants/tokens";

const FREQUENCIES: Array<{ label: string; value: RecurrenceFrequency }> = [
  { label: "Monthly", value: "MONTHLY" },
  { label: "Yearly", value: "YEARLY" },
  { label: "Weekly", value: "WEEKLY" },
  { label: "Daily", value: "DAILY" },
];

const CURRENCIES = ["INR", "USD", "EUR", "GBP", "JPY", "CAD", "AUD"];

export default function EditSubscriptionScreen() {
  const router = useRouter();
  const baseColors = useColors();
  const colors = useMemo(
    () => ({
      ...baseColors,
      canvas: "#000000",
      surface: "#141414",
      surfaceElevated: "#1F1F1F",
      border: "rgba(255,255,255,0.10)",
      fg: "#FFFFFF",
      fgMuted: "#A8A3A3",
      fgSubtle: "#7A7474",
      primary: "#FF610C",
      onPrimary: "#FFFFFF",
      isDark: true,
    }),
    [baseColors],
  );
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    recurringPayments,
    updateRecurringPayment,
    deleteRecurringPayment,
    accounts,
    settings,
  } = useFinance();

  const scrollViewRef = useRef<ScrollView>(null);

  const subscription = useMemo(() => {
    return recurringPayments.find((p) => p.id === id);
  }, [recurringPayments, id]);

  // Form State
  const [name, setName] = useState(subscription?.name || "");
  const [amount, setAmount] = useState(
    subscription ? String(subscription.amount) : ""
  );
  const [currency, setCurrency] = useState(
    subscription?.currency || settings.currency || "INR"
  );
  const [paymentType, setPaymentType] = useState<SubscriptionPaymentType>(
    subscription?.paymentType || "recurring"
  );
  const [frequency, setFrequency] = useState<RecurrenceFrequency>(
    subscription?.frequency || "MONTHLY"
  );
  const [startDateStr, setStartDateStr] = useState(
    subscription?.startDate || formatToDateString(new Date())
  );
  const [endDateStr, setEndDateStr] = useState<string | null>(
    subscription?.endDate || null
  );
  const [category, setCategory] = useState(
    subscription?.category || "Entertainment"
  );
  const [accountId, setAccountId] = useState(
    subscription?.accountId || accounts[0]?.id || ""
  );
  const [website, setWebsite] = useState(subscription?.website || "");
  const [notes, setNotes] = useState(subscription?.notes || "");
  const [status, setStatus] = useState<RecurringPaymentStatus>(
    subscription?.status || "ACTIVE"
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modals for selection
  const [cycleModalVisible, setCycleModalVisible] = useState(false);
  const [currencyModalVisible, setCurrencyModalVisible] = useState(false);
  const [accountModalVisible, setAccountModalVisible] = useState(false);
  const [calendarModalVisible, setCalendarModalVisible] = useState(false);
  const [activeDateTarget, setActiveDateTarget] = useState<"start" | "end">("start");
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [cancelModalVisible, setCancelModalVisible] = useState(false);

  useEffect(() => {
    if (subscription) {
      setName(subscription.name);
      setAmount(String(subscription.amount));
      setCurrency(subscription.currency || settings.currency || "INR");
      setPaymentType(subscription.paymentType || "recurring");
      setFrequency(subscription.frequency || "MONTHLY");
      setStartDateStr(subscription.startDate || formatToDateString(new Date()));
      setEndDateStr(subscription.endDate || null);
      setCategory(subscription.category || "Entertainment");
      setAccountId(subscription.accountId || accounts[0]?.id || "");
      setWebsite(subscription.website || "");
      setNotes(subscription.notes || "");
      setStatus(subscription.status || "ACTIVE");
    }
  }, [subscription, accounts, settings.currency]);

  // Dynamic catalog match for ambient glow and logo
  const catalogMatch = useMemo<SubscriptionCatalogItem | null>(() => {
    return findCatalogMatch(name);
  }, [name]);

  // Selected account object
  const selectedAccount = useMemo(() => {
    return accounts.find((a) => a.id === accountId) || null;
  }, [accounts, accountId]);

  // Dynamic next due date computation
  const calculatedNextDueDate = useMemo(() => {
    if (paymentType === "one_time") return startDateStr;
    const start = parseDateString(startDateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (start >= today) return startDateStr;
    return computeNextDueDate(startDateStr, frequency, today, true);
  }, [startDateStr, frequency, paymentType]);

  const handleSave = async () => {
    if (!subscription) return;
    const trimmedName = name.trim();
    if (!trimmedName) {
      Alert.alert("Missing Name", "Please enter a subscription or service name.");
      return;
    }

    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      Alert.alert("Invalid Amount", "Please enter a valid positive amount.");
      return;
    }

    setIsSubmitting(true);
    try {
      void haptics.selection();
      const resolved = resolveSubscriptionVisual({
        serviceId: catalogMatch?.id || subscription.serviceId,
        logoKey: catalogMatch?.logoKey || subscription.logoKey,
        visualId: subscription.visualId,
        name: trimmedName,
        category,
        brandColor: catalogMatch?.brandColor || subscription.brandColor,
      });

      await updateRecurringPayment(subscription.id, {
        name: trimmedName,
        amount: numAmount,
        currency,
        category,
        accountId: accountId || undefined,
        frequency,
        startDate: startDateStr,
        nextDueDate: calculatedNextDueDate,
        endDate: endDateStr || undefined,
        status,
        notes: notes.trim() || undefined,
        kind: "subscription",
        paymentType,
        serviceId: resolved.serviceId || catalogMatch?.id || subscription.serviceId,
        logoKey: resolved.logoKey || catalogMatch?.logoKey || subscription.logoKey,
        visualId: resolved.visualId || subscription.visualId,
        brandColor: resolved.brandColor || catalogMatch?.brandColor || subscription.brandColor,
        website: website.trim() || catalogMatch?.website || undefined,
      });

      router.back();
    } catch (err: any) {
      Alert.alert("Error", err?.message || "Failed to save changes.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!subscription) return;
    void haptics.selection();
    await deleteRecurringPayment(subscription.id);
    setDeleteModalVisible(false);
    router.replace("/subscriptions" as any);
  };

  const brandColor = catalogMatch?.brandColor || colors.primary;
  const logoSource =
    catalogMatch?.logoKey && catalogMatch.logoKey in LOGO_ASSETS
      ? (LOGO_ASSETS as any)[catalogMatch.logoKey]
      : null;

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
          <Text style={[styles.headerTitle, { color: colors.fg }]}>
            Edit Subscription
          </Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.centered}>
          <Text style={{ color: colors.fgMuted }}>Subscription not found.</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={["top", "bottom"]}
      style={[styles.container, { backgroundColor: colors.canvas }]}
    >
      {/* ── Header ─────────────────────────────────────────────── */}
      <View style={styles.header}>
        <AnimatedPressable
          style={[
            styles.iconButton,
            {
              width: 42,
              height: 42,
              borderRadius: 21,
              backgroundColor: "rgba(255,255,255,0.06)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.12)",
            },
          ]}
          onPress={() => {
            void haptics.selection();
            router.back();
          }}
          accessibilityLabel="Back"
        >
          <Feather name="chevron-left" size={22} color={colors.fg} />
        </AnimatedPressable>

        <Text
          style={[
            styles.headerTitle,
            { color: colors.fg, fontFamily: "Bold", letterSpacing: -0.4 },
          ]}
        >
          Edit Subscription
        </Text>

        <AnimatedPressable
          style={[
            styles.iconButton,
            {
              width: 42,
              height: 42,
              borderRadius: 21,
              backgroundColor: "rgba(255,97,12,0.10)",
              borderWidth: 1,
              borderColor: "rgba(255,97,12,0.25)",
            },
          ]}
          onPress={() => setDeleteModalVisible(true)}
          accessibilityLabel="Delete Subscription"
        >
          <Feather name="trash-2" size={19} color={colors.expense} />
        </AnimatedPressable>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 88 : 0}
        style={{ flex: 1 }}
      >
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: 160 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets={true}
        >
          {/* ── Hero Preview Card (Transparent Logo & Soft Ambient Glow) ── */}
          <View
            style={[
              styles.heroCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            {/* Ambient Diffuse Brand Glow — Smooth SVG Radial Gradient */}
            <AmbientBrandGlow
              brandColor={brandColor}
              width={260}
              height={180}
              isDark={colors.isDark}
            />

            <View style={styles.heroLogoWrapper}>
              <SubscriptionLogo
                subscription={{
                  serviceId: subscription.serviceId,
                  logoKey: subscription.logoKey,
                  visualId: subscription.visualId,
                  name,
                  category,
                  brandColor,
                }}
                size={50}
                borderRadius={14}
              />
            </View>

            <View style={styles.heroTextCol}>
              <TextInput
                style={[styles.heroNameInput, { color: colors.fg }]}
                placeholder="Subscription Name"
                placeholderTextColor={colors.fgSubtle}
                value={name}
                onChangeText={setName}
              />
              <Text style={[styles.heroRenewalSubtitle, { color: colors.fgMuted }]}>
                {formatRenewalDate(calculatedNextDueDate)}
              </Text>
            </View>
          </View>

          {/* ── Form Controls Card ─────────────────────────────────── */}
          <View
            style={[
              styles.formCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            {/* Row 1: Amount & Currency */}
            <View style={styles.formRow}>
              <View style={styles.amountInputContainer}>
                <TextInput
                  style={[styles.amountInput, { color: colors.fg }]}
                  placeholder="0"
                  placeholderTextColor={colors.fgSubtle}
                  keyboardType="numeric"
                  value={amount}
                  onChangeText={setAmount}
                />
              </View>

              <Pressable
                style={[
                  styles.currencyPill,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}
                onPress={() => {
                  void haptics.selection();
                  setCurrencyModalVisible(true);
                }}
              >
                <Text style={[styles.currencyPillText, { color: colors.fg }]}>
                  {currency}
                </Text>
                <Feather
                  name="chevron-down"
                  size={14}
                  color={colors.fgMuted}
                  style={{ marginLeft: 4 }}
                />
              </Pressable>
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            {/* Row 2: Account */}
            <Pressable
              style={styles.formRowBetween}
              onPress={() => {
                void haptics.selection();
                setAccountModalVisible(true);
              }}
              accessibilityLabel={`Account: ${selectedAccount?.name || "Select Account"}`}
            >
              <View style={styles.rowLeft}>
                <Feather
                  name="credit-card"
                  size={18}
                  color={colors.fgMuted}
                  style={styles.rowIcon}
                />
                <Text style={[styles.rowLabel, { color: colors.fg }]}>
                  Account
                </Text>
              </View>

              <View
                style={[
                  styles.selectorPill,
                  { backgroundColor: colors.surfaceElevated },
                ]}
              >
                {selectedAccount ? (
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <BankLogo
                      accountName={selectedAccount.name}
                      accountType={selectedAccount.type}
                      size="small"
                      style={{ marginRight: 6 }}
                    />
                    <Text
                      style={[styles.selectorPillText, { color: colors.fg }]}
                      numberOfLines={1}
                    >
                      {selectedAccount.name}
                    </Text>
                  </View>
                ) : (
                  <Text style={[styles.selectorPillText, { color: colors.fgSubtle }]}>
                    Select Account
                  </Text>
                )}
                <Feather
                  name="chevron-right"
                  size={14}
                  color={colors.fgMuted}
                  style={{ marginLeft: 4 }}
                />
              </View>
            </Pressable>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            {/* Row 3: Start Date (Full Row Pressable with Zeno DateTimePickerModal) */}
            <Pressable
              style={styles.formRowBetween}
              onPress={() => {
                void haptics.selection();
                setActiveDateTarget("start");
                setCalendarModalVisible(true);
              }}
              accessibilityLabel={`Start date: ${startDateStr}`}
            >
              <View style={styles.rowLeft}>
                <Feather
                  name="calendar"
                  size={18}
                  color={colors.fgMuted}
                  style={styles.rowIcon}
                />
                <Text style={[styles.rowLabel, { color: colors.fg }]}>
                  Start date
                </Text>
              </View>

              <View
                style={[
                  styles.selectorPill,
                  { backgroundColor: colors.surfaceElevated },
                ]}
              >
                <Text style={[styles.selectorPillText, { color: colors.fg }]}>
                  {startDateStr}
                </Text>
                <Feather
                  name="chevron-right"
                  size={14}
                  color={colors.fgMuted}
                  style={{ marginLeft: 4 }}
                />
              </View>
            </Pressable>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            {/* Row 3: Segmented Control (Repeats | One-Time) */}
            <View
              style={[
                styles.segmentedContainer,
                { backgroundColor: colors.surfaceElevated },
              ]}
            >
              <Pressable
                style={[
                  styles.segmentOption,
                  paymentType === "recurring" && {
                    backgroundColor: colors.primary,
                  },
                ]}
                onPress={() => {
                  void haptics.selection();
                  setPaymentType("recurring");
                }}
              >
                {paymentType === "recurring" && (
                  <Feather
                    name="check"
                    size={14}
                    color={colors.onPrimary}
                    style={{ marginRight: 6 }}
                  />
                )}
                <Text
                  style={[
                    styles.segmentText,
                    {
                      color:
                        paymentType === "recurring"
                          ? colors.onPrimary
                          : colors.fgMuted,
                      fontWeight:
                        paymentType === "recurring" ? "600" : "500",
                    },
                  ]}
                >
                  Repeats
                </Text>
              </Pressable>

              <Pressable
                style={[
                  styles.segmentOption,
                  paymentType === "one_time" && {
                    backgroundColor: colors.primary,
                  },
                ]}
                onPress={() => {
                  void haptics.selection();
                  setPaymentType("one_time");
                }}
              >
                {paymentType === "one_time" && (
                  <Feather
                    name="check"
                    size={14}
                    color={colors.onPrimary}
                    style={{ marginRight: 6 }}
                  />
                )}
                <Text
                  style={[
                    styles.segmentText,
                    {
                      color:
                        paymentType === "one_time"
                          ? colors.onPrimary
                          : colors.fgMuted,
                      fontWeight:
                        paymentType === "one_time" ? "600" : "500",
                    },
                  ]}
                >
                  One-Time
                </Text>
              </Pressable>
            </View>

            {/* Row 4: Billing Cycle */}
            {paymentType === "recurring" && (
              <>
                <View
                  style={[styles.divider, { backgroundColor: colors.border }]}
                />
                <Pressable
                  style={styles.formRowBetween}
                  onPress={() => {
                    void haptics.selection();
                    setCycleModalVisible(true);
                  }}
                >
                  <View style={styles.rowLeft}>
                    <Feather
                      name="repeat"
                      size={18}
                      color={colors.fgMuted}
                      style={styles.rowIcon}
                    />
                    <Text style={[styles.rowLabel, { color: colors.fg }]}>
                      Billing cycle
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.selectorPill,
                      { backgroundColor: colors.surfaceElevated },
                    ]}
                  >
                    <Text
                      style={[styles.selectorPillText, { color: colors.fg }]}
                    >
                      {FREQUENCIES.find((f) => f.value === frequency)?.label}
                    </Text>
                    <Feather
                      name="chevron-down"
                      size={14}
                      color={colors.fgMuted}
                      style={{ marginLeft: 4 }}
                    />
                  </View>
                </Pressable>
              </>
            )}

            {/* Row 5: End Date (Full Row Pressable with Zeno DateTimePickerModal) */}
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <Pressable
              style={styles.formRowBetween}
              onPress={() => {
                void haptics.selection();
                setActiveDateTarget("end");
                setCalendarModalVisible(true);
              }}
              accessibilityLabel={`End date: ${endDateStr || "None"}`}
            >
              <View style={styles.rowLeft}>
                <Feather
                  name="calendar"
                  size={18}
                  color={colors.fgMuted}
                  style={styles.rowIcon}
                />
                <View>
                  <Text style={[styles.rowLabel, { color: colors.fg }]}>
                    End date
                  </Text>
                  <Text style={[styles.rowSublabel, { color: colors.fgMuted }]}>
                    {endDateStr ? endDateStr : "Repeats indefinitely"}
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.selectorPill,
                  { backgroundColor: colors.surfaceElevated },
                ]}
              >
                <Text style={[styles.selectorPillText, { color: colors.fg }]}>
                  {endDateStr ? endDateStr : "None"}
                </Text>
                {endDateStr ? (
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      void haptics.selection();
                      setEndDateStr(null);
                    }}
                    style={{ marginLeft: 6 }}
                  >
                    <Feather name="x" size={14} color={colors.fgMuted} />
                  </Pressable>
                ) : (
                  <Feather
                    name="chevron-right"
                    size={14}
                    color={colors.fgMuted}
                    style={{ marginLeft: 4 }}
                  />
                )}
              </View>
            </Pressable>
          </View>

          {/* ── Notes Input ────────────────────────────────────────── */}
          <View
            style={[
              styles.notesCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <TextInput
              style={[styles.notesInput, { color: colors.fg }]}
              placeholder="Notes"
              placeholderTextColor={colors.fgSubtle}
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={3}
              onFocus={() => {
                setTimeout(() => {
                  scrollViewRef.current?.scrollToEnd({ animated: true });
                }, 150);
              }}
            />
          </View>

          {/* ── Primary CTA Button ─────────────────────────────────── */}
          <AnimatedPressable
            style={[
              styles.submitButton,
              { backgroundColor: colors.primary },
              isSubmitting && { opacity: 0.6 },
            ]}
            onPress={handleSave}
            disabled={isSubmitting}
            accessibilityLabel="Save Changes"
          >
            <Text style={[styles.submitButtonText, { color: colors.onPrimary }]}>
              {isSubmitting ? "Saving..." : "Save Changes"}
            </Text>
          </AnimatedPressable>

          {/* Mark as Cancelled / Resume Subscription */}
          <AnimatedPressable
            style={[
              styles.cancelButton,
              {
                borderColor: status === "CANCELLED" ? colors.border : colors.expense,
                backgroundColor: status === "CANCELLED" ? colors.surface : "transparent",
              },
            ]}
            onPress={() => setCancelModalVisible(true)}
            accessibilityLabel={
              status === "CANCELLED" ? "Resume Subscription" : "Mark as Cancelled"
            }
          >
            <Text
              style={[
                styles.cancelButtonText,
                { color: status === "CANCELLED" ? colors.fg : colors.expense },
              ]}
            >
              {status === "CANCELLED" ? "Resume Subscription" : "Mark as Cancelled"}
            </Text>
          </AnimatedPressable>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ── Zeno Custom Calendar / DateTimePickerModal ─────────────── */}
      <DateTimePickerModal
        visible={calendarModalVisible}
        currentDate={
          activeDateTarget === "start"
            ? startDateStr
            : endDateStr || startDateStr
        }
        onConfirm={(date) => {
          void haptics.selection();
          if (activeDateTarget === "start") {
            setStartDateStr(date);
            if (endDateStr && date > endDateStr) {
              setEndDateStr(null);
            }
          } else {
            if (date < startDateStr) {
              Alert.alert(
                "Invalid End Date",
                "End date cannot be earlier than start date."
              );
              return;
            }
            setEndDateStr(date);
          }
          setCalendarModalVisible(false);
        }}
        onClose={() => setCalendarModalVisible(false)}
      />

      {/* ── Delete Confirmation Modal ────────────────────────────── */}
      <DeleteConfirmationModal
        visible={deleteModalVisible}
        title="Delete subscription?"
        message={`${subscription.name} will be removed from your subscriptions. Previously recorded transactions will remain in your spending history.`}
        confirmText="Delete"
        cancelText="Cancel"
        isDestructive={true}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteModalVisible(false)}
      />

      {/* ── Cancel Confirmation Modal ────────────────────────────── */}
      <DeleteConfirmationModal
        visible={cancelModalVisible}
        title={
          status === "CANCELLED"
            ? "Resume subscription tracking?"
            : "Mark subscription as cancelled?"
        }
        message={
          status === "CANCELLED"
            ? "Zeno will resume tracking renewal schedules for this subscription."
            : "Zeno will stop tracking future renewals for this subscription. Your previous billing history will remain available. (Note: This does not cancel your subscription with the service provider.)"
        }
        confirmText={status === "CANCELLED" ? "Resume" : "Mark as Cancelled"}
        cancelText="Cancel"
        isDestructive={status !== "CANCELLED"}
        onConfirm={async () => {
          const nextStatus = status === "CANCELLED" ? "ACTIVE" : "CANCELLED";
          setStatus(nextStatus);
          setCancelModalVisible(false);
          if (subscription) {
            await updateRecurringPayment(subscription.id, {
              status: nextStatus,
              cancelledAt: nextStatus === "CANCELLED" ? new Date().toISOString() : undefined,
            });
          }
        }}
        onCancel={() => setCancelModalVisible(false)}
      />

      {/* ── Modals ──────────────────────────────────────────────── */}
      <Modal
        visible={cycleModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCycleModalVisible(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setCycleModalVisible(false)}
        >
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.fg }]}>
              Billing Cycle
            </Text>
            {FREQUENCIES.map((f) => (
              <Pressable
                key={f.value}
                style={[
                  styles.modalItem,
                  frequency === f.value && {
                    backgroundColor: colors.surfaceElevated,
                  },
                ]}
                onPress={() => {
                  void haptics.selection();
                  setFrequency(f.value);
                  setCycleModalVisible(false);
                }}
              >
                <Text
                  style={[
                    styles.modalItemText,
                    {
                      color:
                        frequency === f.value ? colors.primary : colors.fg,
                      fontWeight: frequency === f.value ? "700" : "500",
                    },
                  ]}
                >
                  {f.label}
                </Text>
                {frequency === f.value && (
                  <Feather name="check" size={18} color={colors.primary} />
                )}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>

      <Modal
        visible={currencyModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCurrencyModalVisible(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setCurrencyModalVisible(false)}
        >
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.fg }]}>
              Currency
            </Text>
            {CURRENCIES.map((c) => (
              <Pressable
                key={c}
                style={[
                  styles.modalItem,
                  currency === c && {
                    backgroundColor: colors.surfaceElevated,
                  },
                ]}
                onPress={() => {
                  void haptics.selection();
                  setCurrency(c);
                  setCurrencyModalVisible(false);
                }}
              >
                <Text
                  style={[
                    styles.modalItemText,
                    {
                      color: currency === c ? colors.primary : colors.fg,
                      fontWeight: currency === c ? "700" : "500",
                    },
                  ]}
                >
                  {c}
                </Text>
                {currency === c && (
                  <Feather name="check" size={18} color={colors.primary} />
                )}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
      {/* ── Account Picker Modal ──────────────────────────────────── */}
      <SubscriptionAccountPickerModal
        visible={accountModalVisible}
        accounts={accounts}
        selectedAccountId={accountId}
        onSelect={(acc) => setAccountId(acc.id)}
        onClose={() => setAccountModalVisible(false)}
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
  // Hero Card
  heroCard: {
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    padding: 18,
    borderRadius: radius.xl,
    borderWidth: 1,
    marginTop: 8,
    marginBottom: 16,
    overflow: "hidden",
  },
  ambientGlow: {
    position: "absolute",
    left: -40,
    top: -40,
    width: 140,
    height: 140,
    borderRadius: 70,
  },
  heroLogoWrapper: {
    width: 56,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
  },
  heroLogoImage: {
    width: 50,
    height: 50,
  },
  heroMonogramBox: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
  },
  heroMonogramText: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "700",
  },
  heroTextCol: {
    flex: 1,
    marginLeft: 16,
  },
  heroNameInput: {
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.4,
    marginBottom: 4,
    padding: 0,
  },
  heroRenewalSubtitle: {
    fontSize: 13,
    fontWeight: "500",
  },
  // Form Card
  formCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },
  formRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  amountInputContainer: {
    flex: 1,
  },
  amountInput: {
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: -0.5,
    padding: 0,
  },
  currencyPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  currencyPillText: {
    fontSize: 14,
    fontWeight: "600",
  },
  divider: {
    height: 1,
    marginVertical: 14,
  },
  formRowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  rowLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  rowIcon: {
    marginRight: 12,
  },
  rowLabel: {
    fontSize: 15,
    fontWeight: "500",
  },
  rowSublabel: {
    fontSize: 12,
    marginTop: 2,
  },
  selectorPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.full,
  },
  selectorPillText: {
    fontSize: 13,
    fontWeight: "600",
  },
  segmentedContainer: {
    flexDirection: "row",
    borderRadius: radius.full,
    padding: 3,
  },
  segmentOption: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: radius.full,
  },
  segmentText: {
    fontSize: 14,
  },
  // Notes
  notesCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 16,
    marginBottom: 24,
  },
  notesInput: {
    fontSize: 14,
    lineHeight: 20,
    padding: 0,
    minHeight: 60,
    textAlignVertical: "top",
  },
  // Submit
  submitButton: {
    borderRadius: radius.full,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: "700",
  },
  cancelButton: {
    borderRadius: radius.full,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    marginTop: 12,
  },
  cancelButtonText: {
    fontSize: 15,
    fontWeight: "600",
  },
  // Modals
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 340,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 20,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "700",
    marginBottom: 14,
  },
  modalItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: radius.md,
  },
  modalItemText: {
    fontSize: 15,
  },
});
