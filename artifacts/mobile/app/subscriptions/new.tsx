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
import { money } from "@/utils/format";
import {
  formatToDateString,
  parseDateString,
  computeNextDueDate,
  formatRenewalDate,
  type RecurrenceFrequency,
  type SubscriptionPaymentType,
  type SubscriptionKind,
} from "@/utils/recurringPayments";
import {
  findCatalogMatch,
  resolveSubscriptionVisual,
  type SubscriptionCatalogItem,
} from "@/utils/subscriptionCatalog";
import { LOGO_ASSETS } from "@/utils/merchantLogoResolver";
import { AnimatedPressable } from "@/components/motion/AnimatedPressable";
import { DateTimePickerModal } from "@/components/DateTimePickerModal";
import { BankLogo } from "@/components/ui/BankLogo";
import { AmbientBrandGlow } from "@/components/subscriptions/AmbientBrandGlow";
import { SubscriptionAccountPickerModal } from "@/components/subscriptions/SubscriptionAccountPickerModal";
import { SubscriptionLogo } from "@/components/subscriptions/SubscriptionLogo";
import { radius } from "@/constants/tokens";

const FREQUENCIES: Array<{ label: string; value: RecurrenceFrequency }> = [
  { label: "Monthly", value: "MONTHLY" },
  { label: "Yearly", value: "YEARLY" },
  { label: "Weekly", value: "WEEKLY" },
  { label: "Daily", value: "DAILY" },
];

const CURRENCIES = ["INR", "USD", "EUR", "GBP", "JPY", "CAD", "AUD"];

export default function NewSubscriptionScreen() {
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
  const params = useLocalSearchParams<{
    serviceId?: string;
    name?: string;
    category?: string;
    brandColor?: string;
    defaultFrequency?: string;
    defaultPrice?: string;
    website?: string;
    kind?: string;
    logoKey?: string;
    visualId?: string;
  }>();

  const { addRecurringPayment, recordRecurringPayment, accounts, settings } = useFinance();

  const scrollViewRef = useRef<ScrollView>(null);

  const todayStr = useMemo(() => formatToDateString(new Date()), []);

  // Form State
  const [name, setName] = useState(params.name || "");
  const [amount, setAmount] = useState(params.defaultPrice || "");
  const [currency, setCurrency] = useState(settings.currency || "INR");
  const [paymentType, setPaymentType] = useState<SubscriptionPaymentType>("recurring");
  const [frequency, setFrequency] = useState<RecurrenceFrequency>(
    (params.defaultFrequency as RecurrenceFrequency) || "MONTHLY"
  );
  const [startDateStr, setStartDateStr] = useState(todayStr);
  const [endDateStr, setEndDateStr] = useState<string | null>(null);
  const [category, setCategory] = useState(params.category || "Entertainment");
  const [accountId, setAccountId] = useState(accounts[0]?.id || "");
  const [website, setWebsite] = useState(params.website || "");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isAlreadyStarted = startDateStr <= todayStr;

  // Modals for selection
  const [cycleModalVisible, setCycleModalVisible] = useState(false);
  const [currencyModalVisible, setCurrencyModalVisible] = useState(false);
  const [accountModalVisible, setAccountModalVisible] = useState(false);
  const [calendarModalVisible, setCalendarModalVisible] = useState(false);
  const [activeDateTarget, setActiveDateTarget] = useState<"start" | "end">("start");

  // If params change, prefill form
  useEffect(() => {
    if (params.name) setName(params.name);
    if (params.defaultPrice) setAmount(params.defaultPrice);
    if (params.category) setCategory(params.category);
    if (params.defaultFrequency) {
      setFrequency(params.defaultFrequency as RecurrenceFrequency);
    }
    if (params.website) setWebsite(params.website);
  }, [params.name, params.defaultPrice, params.category, params.defaultFrequency, params.website]);

  // Dynamic catalog match for ambient glow and logo
  const catalogMatch = useMemo<SubscriptionCatalogItem | null>(() => {
    return findCatalogMatch(name);
  }, [name]);

  // Selected account object
  const selectedAccount = useMemo(() => {
    return accounts.find((a) => a.id === accountId) || accounts[0];
  }, [accounts, accountId]);

  // Dynamic next due date computation
  const calculatedNextDueDate = useMemo(() => {
    if (paymentType === "one_time") return startDateStr;
    const start = parseDateString(startDateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // If start date is in the future, next due date is the start date
    if (start > today) return startDateStr;

    // For already started subscriptions, initial payment is recorded once, so next due date is in the next cycle
    return computeNextDueDate(startDateStr, frequency, today, true);
  }, [startDateStr, frequency, paymentType]);

  const handleSave = async () => {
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
      await addRecurringPayment(
        {
          name: trimmedName,
          amount: numAmount,
          currency,
          category,
          accountId: accountId || undefined,
          frequency,
          startDate: startDateStr,
          nextDueDate: calculatedNextDueDate,
          endDate: endDateStr || undefined,
          status: "ACTIVE",
          notes: notes.trim() || undefined,
          kind: (params.kind as SubscriptionKind) || "subscription",
          paymentType,
          serviceId: visual.serviceId || params.serviceId || undefined,
          logoKey: visual.logoKey || params.logoKey || undefined,
          visualId: visual.visualId || params.visualId || undefined,
          brandColor: visual.brandColor || params.brandColor || undefined,
          website: website.trim() || catalogMatch?.website || undefined,
          autoLog: true,
        },
        { recordInitialPayment: true }
      );

      router.replace("/subscriptions" as any);
    } catch (err: any) {
      Alert.alert("Error", err?.message || "Failed to save subscription.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const visual = useMemo(() => {
    return resolveSubscriptionVisual({
      serviceId: params.serviceId,
      logoKey: params.logoKey,
      visualId: params.visualId,
      brandColor: params.brandColor,
      name,
      category,
    });
  }, [params.serviceId, params.logoKey, params.visualId, params.brandColor, name, category]);

  const brandColor = visual.brandColor || colors.primary;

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
          New Subscription
        </Text>

        <View style={{ width: 42 }} />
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
            {/* Seamless Radial Ambient Brand Glow */}
            <AmbientBrandGlow
              brandColor={brandColor}
              width={240}
              height={160}
              isDark={colors.isDark}
            />

            {/* Transparent Brand Logo, Category Artwork or Monogram */}
            <View style={styles.heroLogoWrapper}>
              <SubscriptionLogo
                subscription={{
                  serviceId: visual.serviceId,
                  logoKey: visual.logoKey,
                  visualId: visual.visualId,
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
                autoFocus={false}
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

            {/* Row 4: Billing Cycle (Only when Repeats is active) */}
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
            accessibilityLabel="Add Subscription"
          >
            <Text style={[styles.submitButtonText, { color: colors.onPrimary }]}>
              {isSubmitting ? "Adding..." : "Add Subscription"}
            </Text>
          </AnimatedPressable>

          {/* Concise Supporting Hint Communicating Payment Behavior */}
          <Text style={[styles.submitHintText, { color: colors.fgMuted }]}>
            {isAlreadyStarted
              ? `Initial payment of ${money(Number(amount) || 0, currency)} will be recorded from ${selectedAccount?.name || "selected account"}.`
              : `First payment scheduled for ${formatRenewalDate(startDateStr)}.`}
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ── Subscription Payment Account Picker Modal ─────────────── */}
      <SubscriptionAccountPickerModal
        visible={accountModalVisible}
        accounts={accounts}
        selectedAccountId={accountId}
        onSelect={(acc) => {
          setAccountId(acc.id);
        }}
        onClose={() => setAccountModalVisible(false)}
      />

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

      {/* ── Modal: Billing Cycle Picker ──────────────────────────── */}
      <Modal
        visible={cycleModalVisible}
        transparent
        statusBarTranslucent
        navigationBarTranslucent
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

      {/* ── Modal: Currency Picker ───────────────────────────────── */}
      <Modal
        visible={currencyModalVisible}
        transparent
        statusBarTranslucent
        navigationBarTranslucent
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
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  heroLogoImage: {
    width: 50,
    height: 50,
    borderRadius: 12,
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
  submitHintText: {
    fontSize: 12,
    textAlign: "center",
    marginTop: 10,
    lineHeight: 16,
    paddingHorizontal: 16,
    paddingBottom: 24,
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
