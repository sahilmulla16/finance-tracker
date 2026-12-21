import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import {
  useFinance,
  type AccountType,
  type CardSubType,
} from "@/context/FinanceContext";
import { useWalkthrough } from "@/context/WalkthroughContext";
import { fontSize, fontWeight, radius, spacing } from "@/constants/tokens";
import { currencySymbol, getLocalDateString } from "@/utils/format";
import {
  AccountCard,
  accountTypeOptions,
  DeleteConfirmationModal,
  getCardLast4,
} from "@/components/ui";
import {
  calculateNewOpeningBalance,
  getHomeCardThemes,
} from "@/utils/accountCards";
import {
  buildClampedDate,
  isCreditCardAccount,
  toIsoDateOnly,
} from "@/services/creditCardEngine";
import { DateTimePickerModal } from "@/components/DateTimePickerModal";
import { haptics } from "@/utils/haptics";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

function sanitizeSignedDecimal(raw: string): string {
  const cleaned = raw.replace(/[^0-9.-]/g, "");
  let result = "";
  let hasDot = false;
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch === "-") {
      if (i === 0 && !result.includes("-")) result += ch;
    } else if (ch === ".") {
      if (!hasDot) {
        hasDot = true;
        result += ch;
      }
    } else {
      result += ch;
    }
  }
  return result;
}

function formatBalanceForInput(val: number): string {
  if (!Number.isFinite(val)) return "0";
  const rounded = Math.round(val * 100) / 100;
  return String(rounded);
}

function formatDisplayDate(isoDate?: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return "Select Date";
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

const SELECTABLE_ACCOUNT_TYPES: typeof accountTypeOptions = [
  { value: "BANK", label: "Bank", icon: "credit-card" },
  { value: "CARD", label: "Card", icon: "credit-card" },
  { value: "CASH", label: "Cash", icon: "pocket" },
];

function extractDayFromIso(isoDate?: string): number | undefined {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return undefined;
  const day = parseInt(isoDate.split("-")[2], 10);
  return day >= 1 && day <= 31 ? day : undefined;
}

function defaultIsoForDay(day?: number): string {
  if (!day || day < 1 || day > 31) return "";
  const now = new Date();
  return toIsoDateOnly(buildClampedDate(now.getFullYear(), now.getMonth(), day));
}

type CalendarFieldTarget = "statement" | "expectedDue" | "actualDue";

export default function EditAccountScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const isLight = !colors.isDark;
  const {
    accounts,
    transactions,
    settings,
    getAccountBalance,
    addAccount,
    updateAccount,
  } = useFinance();
  const { currentStep: walkthroughStep } = useWalkthrough();
  const params = useLocalSearchParams<{
    id?: string;
    index?: string;
    mode?: string;
  }>();

  const isCreateMode = params.mode === "create" || !params.id;
  const account = useMemo(
    () => (isCreateMode ? undefined : accounts.find((a) => a.id === params.id)),
    [accounts, params.id, isCreateMode],
  );
  const activeAccountsCount = useMemo(
    () => accounts.filter((a) => a.isActive).length,
    [accounts],
  );
  const fallbackIndex = isCreateMode
    ? activeAccountsCount
    : Number(params.index) || 0;

  const cardThemes = useMemo(() => getHomeCardThemes(isLight), [isLight]);

  const initialColorThemeIndex = useMemo(() => {
    const raw =
      account?.colorThemeIndex !== undefined
        ? account.colorThemeIndex
        : fallbackIndex % 3;
    return ((raw % 3) + 3) % 3;
  }, [account?.colorThemeIndex, fallbackIndex]);

  const initialCardType: CardSubType | undefined = useMemo(() => {
    if (isCreateMode || !account) return undefined;
    if (account.cardType) return account.cardType;
    if (account.type === "CREDIT") return "CREDIT";
    return undefined;
  }, [isCreateMode, account]);

  const initialBalanceStr = useMemo(() => {
    if (isCreateMode || !account) return "0";
    const live = getAccountBalance(account.id);
    return formatBalanceForInput(isCreditCardAccount(account) ? -live : live);
  }, [isCreateMode, account, getAccountBalance]);

  const initialLast4 = useMemo(() => {
    if (isCreateMode || !account) return "";
    return account.cardLast4 || account.accountNumberLast4 || "";
  }, [isCreateMode, account]);

  const [name, setName] = useState(account?.name || "");
  const [displayName, setDisplayName] = useState(account?.displayName || "");
  const [balanceInput, setBalanceInput] = useState(initialBalanceStr);
  const [isBalanceDirty, setIsBalanceDirty] = useState(false);
  const [last4, setLast4] = useState(initialLast4);
  const [accountType, setAccountType] = useState<AccountType>(
    account?.type === "CREDIT" ? "CARD" : account?.type || "BANK",
  );
  const [cardType, setCardType] = useState<CardSubType | undefined>(
    initialCardType,
  );
  const [creditLimitInput, setCreditLimitInput] = useState(
    account?.creditLimit ? String(account.creditLimit) : "",
  );
  const [statementDayInput, setStatementDayInput] = useState(
    account?.statementDay ? String(account.statementDay) : "",
  );
  const [paymentDueDayInput, setPaymentDueDayInput] = useState(
    account?.paymentDueDay ? String(account.paymentDueDay) : "",
  );
  const [confirmedStatementInput, setConfirmedStatementInput] = useState(
    account?.confirmedStatementAmount !== undefined
      ? String(account.confirmedStatementAmount)
      : "",
  );
  const [actualDueDateInput, setActualDueDateInput] = useState(
    account?.actualDueDate || "",
  );
  const [colorThemeIndex, setColorThemeIndex] = useState<number>(
    initialColorThemeIndex,
  );
  const [typeModalVisible, setTypeModalVisible] = useState(false);
  const [discardModalVisible, setDiscardModalVisible] = useState(false);
  const [activeCalendarField, setActiveCalendarField] =
    useState<CalendarFieldTarget | null>(null);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const scrollViewRef = useRef<ScrollView>(null);
  const allowNavigationRef = useRef(false);

  // Sync draft once if account resolves after initial mount in Edit mode
  useEffect(() => {
    if (isCreateMode || !account) return;
    setName(account.name || "");
    setDisplayName(account.displayName || "");
    const live = getAccountBalance(account.id);
    setBalanceInput(
      formatBalanceForInput(isCreditCardAccount(account) ? -live : live),
    );
    setIsBalanceDirty(false);
    setLast4(account.cardLast4 || account.accountNumberLast4 || "");
    setAccountType(account.type === "CREDIT" ? "CARD" : account.type || "BANK");
    setCardType(
      account.cardType ?? (account.type === "CREDIT" ? "CREDIT" : undefined),
    );
    setCreditLimitInput(account.creditLimit ? String(account.creditLimit) : "");
    setStatementDayInput(account.statementDay ? String(account.statementDay) : "");
    setPaymentDueDayInput(
      account.paymentDueDay ? String(account.paymentDueDay) : "",
    );
    setConfirmedStatementInput(
      account.confirmedStatementAmount !== undefined
        ? String(account.confirmedStatementAmount)
        : "",
    );
    setActualDueDateInput(account.actualDueDate || "");
    const rawTheme =
      account.colorThemeIndex !== undefined
        ? account.colorThemeIndex
        : fallbackIndex % 3;
    setColorThemeIndex(((rawTheme % 3) + 3) % 3);
  }, [isCreateMode, account?.id]);

  // Track keyboard visibility only to hide colour selector / bottom CTA without resizing card
  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const showSub = Keyboard.addListener(showEvent, () =>
      setIsKeyboardOpen(true),
    );
    const hideSub = Keyboard.addListener(hideEvent, () =>
      setIsKeyboardOpen(false),
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const isCardAccount = accountType === "CARD" || accountType === "CREDIT";
  const isCreditCardSelected = isCardAccount && cardType === "CREDIT";
  const accountHasTransactions = useMemo(() => {
    if (isCreateMode || !account) return false;
    return transactions.some(
      (tx) =>
        tx.accountId === account.id ||
        tx.fromAccountId === account.id ||
        tx.toAccountId === account.id,
    );
  }, [isCreateMode, account, transactions]);

  const hasUnsavedChanges = useMemo(() => {
    if (isCreateMode) {
      return (
        name.trim() !== "" ||
        displayName.trim() !== "" ||
        (isBalanceDirty && balanceInput.trim() !== "0") ||
        last4.trim() !== "" ||
        accountType !== "BANK" ||
        cardType !== undefined ||
        creditLimitInput.trim() !== "" ||
        statementDayInput.trim() !== "" ||
        paymentDueDayInput.trim() !== "" ||
        confirmedStatementInput.trim() !== "" ||
        actualDueDateInput !== "" ||
        colorThemeIndex !== initialColorThemeIndex
      );
    }
    if (!account) return false;
    const origType: AccountType =
      account.type === "CREDIT" ? "CARD" : account.type || "BANK";
    const origStmtDay = account.statementDay;
    const origDueDay = account.paymentDueDay;
    return (
      name.trim() !== (account.name || "").trim() ||
      displayName.trim() !== (account.displayName || "").trim() ||
      isBalanceDirty ||
      last4.trim() !== initialLast4.trim() ||
      accountType !== origType ||
      cardType !== initialCardType ||
      creditLimitInput.trim() !==
        (account.creditLimit ? String(account.creditLimit) : "") ||
      statementDayInput.trim() !==
        (origStmtDay !== undefined ? String(origStmtDay) : "") ||
      paymentDueDayInput.trim() !==
        (origDueDay !== undefined ? String(origDueDay) : "") ||
      confirmedStatementInput.trim() !==
        (account.confirmedStatementAmount !== undefined
          ? String(account.confirmedStatementAmount)
          : "") ||
      actualDueDateInput !== (account.actualDueDate || "") ||
      colorThemeIndex !== initialColorThemeIndex
    );
  }, [
    isCreateMode,
    account,
    name,
    displayName,
    balanceInput,
    isBalanceDirty,
    last4,
    accountType,
    cardType,
    creditLimitInput,
    statementDayInput,
    paymentDueDayInput,
    confirmedStatementInput,
    actualDueDateInput,
    colorThemeIndex,
    initialLast4,
    initialCardType,
    initialColorThemeIndex,
  ]);

  const handleAttemptBack = useCallback(() => {
    if (isSaving) return;
    if (!hasUnsavedChanges) {
      void haptics.selection();
      allowNavigationRef.current = true;
      router.back();
      return;
    }
    Keyboard.dismiss();
    setDiscardModalVisible(true);
  }, [hasUnsavedChanges, isSaving, router]);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (discardModalVisible) {
        setDiscardModalVisible(false);
        return true;
      }
      handleAttemptBack();
      return true;
    });
    return () => sub.remove();
  }, [discardModalVisible, handleAttemptBack]);

  useEffect(() => {
    const unsub = navigation.addListener("beforeRemove", (e) => {
      if (allowNavigationRef.current || !hasUnsavedChanges || isSaving) {
        return;
      }
      e.preventDefault();
      Keyboard.dismiss();
      setDiscardModalVisible(true);
    });
    return unsub;
  }, [navigation, hasUnsavedChanges, isSaving]);

  if (!isCreateMode && !account) {
    return (
      <View
        style={[
          styles.screen,
          {
            backgroundColor: colors.canvas,
            paddingTop: insets.top,
            justifyContent: "center",
            alignItems: "center",
            paddingHorizontal: spacing[5],
          },
        ]}
      >
        <Text style={[styles.emptyText, { color: colors.fgMuted }]}>
          Account not found.
        </Text>
        <Pressable
          onPress={() => router.back()}
          style={[styles.backFallbackBtn, { backgroundColor: colors.primary }]}
        >
          <Text style={[styles.saveBtnText, { color: colors.onPrimary }]}>
            Go Back
          </Text>
        </Pressable>
      </View>
    );
  }

  // Always reflect active settings.currency so currency changes apply reactively
  const currency = settings.currency || account?.currency || "INR";
  const parsedBalance = parseFloat(balanceInput);
  const rawPreviewVal =
    isCreateMode || isBalanceDirty
      ? Number.isFinite(parsedBalance)
        ? Math.round(parsedBalance * 100) / 100
        : 0
      : account
        ? isCreditCardAccount(account)
          ? -getAccountBalance(account.id)
          : getAccountBalance(account.id)
        : 0;
  const previewBalance = isCreditCardSelected ? -rawPreviewVal : rawPreviewVal;

  const previewLast4 =
    last4.trim() ||
    getCardLast4(
      account?.cardLast4 || account?.accountNumberLast4 || "",
      fallbackIndex,
    );

  const selectedTypeMeta =
    accountTypeOptions.find((o) => o.value === accountType) ||
    SELECTABLE_ACCOUNT_TYPES[0];

  // Exact same card dimensions as Accounts & Wallets page (never shrink!)
  const cardWidth = Math.min(SCREEN_WIDTH - 36, 350);
  const cardHeight = 186;

  // On smaller displays when keyboard is open, allow card to scroll naturally out of view rather than shrinking it
  const moveCardToScrollOnKeyboard = isKeyboardOpen && SCREEN_HEIGHT < 780;

  const cardPreviewElement = (
    <View style={styles.previewWrap} pointerEvents="none">
      <AccountCard
        name={name || (isCreateMode ? "New Account" : "Account")}
        displayName={displayName || undefined}
        type={accountType}
        cardType={isCardAccount ? cardType : undefined}
        balance={previewBalance}
        currency={currency}
        last4={previewLast4}
        cardLast4={isCardAccount ? previewLast4 : account?.cardLast4}
        accountNumberLast4={
          !isCardAccount ? previewLast4 : account?.accountNumberLast4
        }
        colorThemeIndex={colorThemeIndex}
        isDefault={isCreateMode ? accounts.length === 0 : account?.isDefault}
        width={cardWidth}
        height={cardHeight}
        interactive={false}
        isEditing={false}
        showActions={false}
      />
    </View>
  );

  const openCalendarFor = (target: CalendarFieldTarget) => {
    if (isSaving) return;
    Keyboard.dismiss();
    void haptics.selection();
    setActiveCalendarField(target);
  };

  const activeCalendarInitialDate = useMemo(() => {
    if (activeCalendarField === "actualDue") {
      return actualDueDateInput || getLocalDateString(new Date());
    }
    return getLocalDateString(new Date());
  }, [activeCalendarField, actualDueDateInput]);

  const handleSave = async () => {
    if (isSaving) return;
    const trimmedName = name.trim();
    if (!trimmedName) {
      void haptics.warning();
      setErrorMsg("Account name is required.");
      return;
    }

    const trimmedBalance = balanceInput.trim();
    const targetBalance =
      trimmedBalance === "" || trimmedBalance === "-"
        ? NaN
        : Number(trimmedBalance);
    if ((isCreateMode || isBalanceDirty) && !Number.isFinite(targetBalance)) {
      void haptics.warning();
      setErrorMsg("Please enter a valid balance amount.");
      return;
    }

    const cleanLast4 = last4.replace(/\D/g, "").slice(0, 4);
    if (cleanLast4.length > 0 && cleanLast4.length < 4) {
      void haptics.warning();
      setErrorMsg("Last 4 digits must be exactly 4 numbers.");
      return;
    }

    if (isCreateMode && isCardAccount && !cardType) {
      void haptics.warning();
      setErrorMsg("Please select Debit Card or Credit Card.");
      return;
    }

    if (
      !isCreateMode &&
      account &&
      !isCreditCardAccount(account) &&
      isCreditCardSelected &&
      accountHasTransactions
    ) {
      void haptics.warning();
      setErrorMsg(
        "Accounts with existing transactions cannot be converted to a Credit Card directly. Create a new Credit Card account instead.",
      );
      return;
    }

    let parsedCreditLimit: number | undefined;
    let parsedStatementDay: number | undefined;
    let parsedPaymentDueDay: number | undefined;
    let parsedConfirmedStatement: number | undefined;
    let parsedActualDueDate: string | undefined;

    if (isCreditCardSelected) {
      const limitNum = Number(creditLimitInput.trim());
      if (
        !creditLimitInput.trim() ||
        !Number.isFinite(limitNum) ||
        limitNum <= 0
      ) {
        void haptics.warning();
        setErrorMsg("Please enter a valid Total Credit Limit greater than 0.");
        return;
      }
      parsedCreditLimit = Math.round(limitNum * 100) / 100;
      if (statementDayInput.trim()) {
        const sDay = Number(statementDayInput.trim());
        if (!Number.isInteger(sDay) || sDay < 1 || sDay > 31) {
          void haptics.warning();
          setErrorMsg("Statement Day must be a whole number from 1 to 31.");
          return;
        }
        parsedStatementDay = sDay;
      }
      if (paymentDueDayInput.trim()) {
        const dDay = Number(paymentDueDayInput.trim());
        if (!Number.isInteger(dDay) || dDay < 1 || dDay > 31) {
          void haptics.warning();
          setErrorMsg(
            "Expected Payment Due Day must be a whole number from 1 to 31.",
          );
          return;
        }
        parsedPaymentDueDay = dDay;
      }

      if (confirmedStatementInput.trim()) {
        const cs = Number(confirmedStatementInput.trim());
        if (!Number.isFinite(cs) || cs < 0) {
          void haptics.warning();
          setErrorMsg("Confirmed statement amount cannot be negative.");
          return;
        }
        parsedConfirmedStatement = Math.round(cs * 100) / 100;
      }

      if (actualDueDateInput.trim()) {
        parsedActualDueDate = actualDueDateInput.trim();
      }
    }

    setErrorMsg(null);
    setIsSaving(true);
    try {
      const signedOpeningInput = isCreditCardSelected
        ? -(Number.isFinite(targetBalance) ? targetBalance : 0)
        : Number.isFinite(targetBalance)
          ? targetBalance
          : 0;

      if (isCreateMode) {
        await addAccount({
          name: trimmedName,
          displayName: displayName.trim() || undefined,
          type: accountType,
          cardType: isCardAccount ? cardType : undefined,
          currency,
          openingBalance: signedOpeningInput,
          isDefault: accounts.length === 0,
          isActive: true,
          colorThemeIndex,
          customColor: undefined,
          cardLast4: isCardAccount ? cleanLast4 || undefined : undefined,
          accountNumberLast4: !isCardAccount
            ? cleanLast4 || undefined
            : undefined,
          creditLimit: parsedCreditLimit,
          statementDay: parsedStatementDay,
          paymentDueDay: parsedPaymentDueDay,
          confirmedStatementAmount: parsedConfirmedStatement,
          statementDate:
            parsedConfirmedStatement !== undefined
              ? getLocalDateString(new Date())
              : undefined,
          actualDueDate: parsedActualDueDate,
        });
      } else if (account) {
        const currentLive = getAccountBalance(account.id);
        const newOpening = isBalanceDirty
          ? calculateNewOpeningBalance(
              signedOpeningInput,
              currentLive,
              account.openingBalance || 0,
            )
          : account.openingBalance || 0;

        await updateAccount({
          ...account,
          name: trimmedName,
          displayName: displayName.trim() || undefined,
          type: accountType,
          cardType: isCardAccount ? cardType : undefined,
          currency,
          openingBalance: newOpening,
          colorThemeIndex,
          customColor: undefined,
          cardLast4: isCardAccount
            ? cleanLast4 || undefined
            : account.cardLast4 && !cleanLast4
              ? undefined
              : account.cardLast4,
          accountNumberLast4: !isCardAccount
            ? cleanLast4 || undefined
            : account.accountNumberLast4,
          creditLimit: isCreditCardSelected ? parsedCreditLimit : undefined,
          statementDay: isCreditCardSelected ? parsedStatementDay : undefined,
          paymentDueDay: isCreditCardSelected ? parsedPaymentDueDay : undefined,
          confirmedStatementAmount: isCreditCardSelected
            ? parsedConfirmedStatement
            : undefined,
          statementDate:
            isCreditCardSelected && parsedConfirmedStatement !== undefined
              ? account.statementDate || getLocalDateString(new Date())
              : isCreditCardSelected
                ? account.statementDate
                : undefined,
          actualDueDate: isCreditCardSelected ? parsedActualDueDate : undefined,
        });
      }

      void haptics.success();
      allowNavigationRef.current = true;
      if (isCreateMode && walkthroughStep === 1) {
        if (router.canDismiss()) {
          router.dismissAll();
        } else {
          router.replace("/(tabs)");
        }
      } else {
        router.back();
      }
    } catch {
      void haptics.error();
      setErrorMsg(
        isCreateMode
          ? "Failed to create account. Please try again."
          : "Failed to save account changes. Please try again.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: colors.canvas, paddingTop: insets.top },
      ]}
    >
      {/* Fixed Top Section: Header + Full-Size Card Preview + Compact Colour Selector */}
      <View style={styles.fixedTop}>
        <View style={styles.header}>
          <Pressable
            onPress={handleAttemptBack}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={[styles.backBtn, { backgroundColor: colors.surfaceRecessed }]}
          >
            <Feather name="arrow-left" size={19} color={colors.fg} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.fg }]}>
            {isCreateMode ? "New Account" : "Edit Account"}
          </Text>
          <View style={styles.headerSpacer} />
        </View>

        {!moveCardToScrollOnKeyboard && cardPreviewElement}

        {!isKeyboardOpen && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.swatchRow}
          >
            {cardThemes.map((theme) => {
              const selected = colorThemeIndex === theme.index;
              return (
                <Pressable
                  key={theme.id}
                  onPress={() => {
                    void haptics.selection();
                    setColorThemeIndex(theme.index);
                  }}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${theme.name} card theme`}
                  style={[
                    styles.swatchOuter,
                    {
                      borderColor: selected ? colors.primary : "transparent",
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.swatchInner,
                      {
                        backgroundColor: theme.accentColor,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    {selected && (
                      <Feather name="check" size={14} color="#FFFFFF" />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>

      {/* Scrollable Middle Section */}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          ref={scrollViewRef}
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {moveCardToScrollOnKeyboard && cardPreviewElement}

          {/* 1. Account Name */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.fgMuted }]}>
              Account Name
            </Text>
            <View
              style={[
                styles.inputBox,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Feather
                name="credit-card"
                size={16}
                color={colors.fgMuted}
                style={styles.leadingIcon}
              />
              <TextInput
                value={name}
                onChangeText={(txt) => {
                  setName(txt);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="e.g. HDFC Savings"
                placeholderTextColor={colors.fgSubtle}
                editable={!isSaving}
                style={[styles.textInput, { color: colors.fg }]}
              />
            </View>
          </View>

          {/* 2. Account Type Selector */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.fgMuted }]}>
              Account Type
            </Text>
            <Pressable
              onPress={() => {
                if (!isSaving) {
                  Keyboard.dismiss();
                  void haptics.selection();
                  setTypeModalVisible(true);
                }
              }}
              style={({ pressed }) => [
                styles.inputBox,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Select account type"
            >
              <Feather
                name={selectedTypeMeta.icon}
                size={16}
                color={colors.fgMuted}
                style={styles.leadingIcon}
              />
              <Text style={[styles.selectorValue, { color: colors.fg }]}>
                {selectedTypeMeta.label}
              </Text>
              <Feather name="chevron-down" size={17} color={colors.fgMuted} />
            </Pressable>
          </View>

          {/* 3. Card Type Selector (only when Account Type is Card) */}
          {isCardAccount && (
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.fgMuted }]}>
                Card Type
              </Text>
              <View style={styles.cardTypeRow}>
                {(
                  [
                    { value: "DEBIT" as const, label: "Debit Card" },
                    { value: "CREDIT" as const, label: "Credit Card" },
                  ] as const
                ).map((opt) => {
                  const selected = cardType === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      onPress={() => {
                        if (!isSaving) {
                          void haptics.selection();
                          setCardType(opt.value);
                          if (errorMsg) setErrorMsg(null);
                        }
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Select ${opt.label}`}
                      style={({ pressed }) => [
                        styles.cardTypeOption,
                        {
                          backgroundColor: selected
                            ? `${colors.primary}15`
                            : colors.surface,
                          borderColor: selected ? colors.primary : colors.border,
                          opacity: pressed ? 0.85 : 1,
                        },
                      ]}
                    >
                      <Feather
                        name="credit-card"
                        size={15}
                        color={selected ? colors.primary : colors.fgMuted}
                      />
                      <Text
                        style={[
                          styles.cardTypeLabel,
                          {
                            color: selected ? colors.primary : colors.fg,
                          },
                        ]}
                      >
                        {opt.label}
                      </Text>
                      {selected && (
                        <Feather
                          name="check"
                          size={15}
                          color={colors.primary}
                        />
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          {/* 4. Balance / Current Outstanding & Total Credit Limit */}
          {!isCreditCardSelected ? (
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.fgMuted }]}>
                Available Balance
              </Text>
              <View
                style={[
                  styles.balanceBox,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.currencyPrefix, { color: colors.fgMuted }]}>
                  {currencySymbol(currency)}
                </Text>
                <TextInput
                  value={balanceInput}
                  onChangeText={(txt) => {
                    setIsBalanceDirty(true);
                    setBalanceInput(sanitizeSignedDecimal(txt));
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="0.00"
                  placeholderTextColor={colors.fgSubtle}
                  keyboardType={
                    Platform.OS === "ios" ? "numbers-and-punctuation" : "numeric"
                  }
                  editable={!isSaving}
                  style={[styles.balanceInput, { color: colors.fg }]}
                />
              </View>
            </View>
          ) : (
            <>
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: colors.fgMuted }]}>
                  Current Outstanding
                </Text>
                <View
                  style={[
                    styles.balanceBox,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[styles.currencyPrefix, { color: colors.fgMuted }]}
                  >
                    {currencySymbol(currency)}
                  </Text>
                  <TextInput
                    value={balanceInput}
                    onChangeText={(txt) => {
                      setIsBalanceDirty(true);
                      setBalanceInput(sanitizeSignedDecimal(txt));
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="0.00"
                    placeholderTextColor={colors.fgSubtle}
                    keyboardType={
                      Platform.OS === "ios"
                        ? "numbers-and-punctuation"
                        : "numeric"
                    }
                    editable={!isSaving}
                    style={[styles.balanceInput, { color: colors.fg }]}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: colors.fgMuted }]}>
                  Total Credit Limit
                </Text>
                <View
                  style={[
                    styles.balanceBox,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[styles.currencyPrefix, { color: colors.fgMuted }]}
                  >
                    {currencySymbol(currency)}
                  </Text>
                  <TextInput
                    value={creditLimitInput}
                    onChangeText={(txt) => {
                      setCreditLimitInput(txt.replace(/[^0-9.]/g, ""));
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="50000"
                    placeholderTextColor={colors.fgSubtle}
                    keyboardType="decimal-pad"
                    editable={!isSaving}
                    style={[styles.balanceInput, { color: colors.fg }]}
                  />
                </View>
              </View>
            </>
          )}

          {/* Account Holder */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.fgMuted }]}>
              Account Holder
            </Text>
            <View
              style={[
                styles.inputBox,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Feather
                name="user"
                size={16}
                color={colors.fgMuted}
                style={styles.leadingIcon}
              />
              <TextInput
                value={displayName}
                onChangeText={(txt) => {
                  setDisplayName(txt);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Optional holder name"
                placeholderTextColor={colors.fgSubtle}
                editable={!isSaving}
                style={[styles.textInput, { color: colors.fg }]}
              />
            </View>
          </View>

          {/* Last 4 Digits */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.fgMuted }]}>
              Last 4 Digits
            </Text>
            <View
              style={[
                styles.inputBox,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Feather
                name="hash"
                size={16}
                color={colors.fgMuted}
                style={styles.leadingIcon}
              />
              <TextInput
                value={last4}
                onChangeText={(txt) => {
                  setLast4(txt.replace(/\D/g, "").slice(0, 4));
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="1234"
                placeholderTextColor={colors.fgSubtle}
                keyboardType="number-pad"
                maxLength={4}
                editable={!isSaving}
                style={[styles.textInput, { color: colors.fg }]}
              />
            </View>
          </View>

          {/* Credit Card Statement & Payment Configuration */}
          {isCreditCardSelected && (
            <>

              {/* Numeric Statement Day (1–31) */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: colors.fgMuted }]}>
                  Statement Day
                </Text>
                <View
                  style={[
                    styles.inputBox,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Feather
                    name="calendar"
                    size={16}
                    color={colors.fgMuted}
                    style={styles.leadingIcon}
                  />
                  <TextInput
                    value={statementDayInput}
                    onChangeText={(txt) => {
                      setStatementDayInput(txt.replace(/\D/g, "").slice(0, 2));
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="e.g. 15"
                    placeholderTextColor={colors.fgSubtle}
                    keyboardType="number-pad"
                    maxLength={2}
                    editable={!isSaving}
                    style={[styles.textInput, { color: colors.fg }]}
                  />
                </View>
                <Text style={[styles.helperText, { color: colors.fgSubtle }]}>
                  Repeats every month (1–31). Shorter months adjust automatically.
                </Text>
              </View>

              {/* Numeric Expected Payment Due Day (1–31) */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: colors.fgMuted }]}>
                  Expected Payment Due Day
                </Text>
                <View
                  style={[
                    styles.inputBox,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Feather
                    name="calendar"
                    size={16}
                    color={colors.fgMuted}
                    style={styles.leadingIcon}
                  />
                  <TextInput
                    value={paymentDueDayInput}
                    onChangeText={(txt) => {
                      setPaymentDueDayInput(txt.replace(/\D/g, "").slice(0, 2));
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="e.g. 5"
                    placeholderTextColor={colors.fgSubtle}
                    keyboardType="number-pad"
                    maxLength={2}
                    editable={!isSaving}
                    style={[styles.textInput, { color: colors.fg }]}
                  />
                </View>
                <Text style={[styles.helperText, { color: colors.fgSubtle }]}>
                  Repeats every month (1–31). Shorter months adjust automatically.
                </Text>
              </View>

              {/* Confirmed Statement Amount (Optional) */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: colors.fgMuted }]}>
                  Confirmed Statement Amount (Optional)
                </Text>
                <View
                  style={[
                    styles.inputBox,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.leadingIcon,
                      {
                        color: colors.fgMuted,
                        fontWeight: fontWeight.bold,
                        fontSize: fontSize.sm,
                      },
                    ]}
                  >
                    {currencySymbol(currency)}
                  </Text>
                  <TextInput
                    value={confirmedStatementInput}
                    onChangeText={(txt) => {
                      setConfirmedStatementInput(txt.replace(/[^0-9.]/g, ""));
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="Optional bill amount"
                    placeholderTextColor={colors.fgSubtle}
                    keyboardType="decimal-pad"
                    editable={!isSaving}
                    style={[styles.textInput, { color: colors.fg }]}
                  />
                </View>
              </View>

              {/* Calendar-backed Actual Payment Due Date (Optional, Clearable) */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: colors.fgMuted }]}>
                  Actual Payment Due Date (Optional)
                </Text>
                <Pressable
                  onPress={() => openCalendarFor("actualDue")}
                  style={({ pressed }) => [
                    styles.inputBox,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Select actual payment due date"
                >
                  <Text
                    style={[
                      styles.selectorValue,
                      {
                        color: actualDueDateInput ? colors.fg : colors.fgSubtle,
                      },
                    ]}
                  >
                    {formatDisplayDate(actualDueDateInput)}
                  </Text>
                  {actualDueDateInput ? (
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        void haptics.selection();
                        setActualDueDateInput("");
                      }}
                      hitSlop={8}
                      style={{ marginRight: spacing[2] }}
                      accessibilityLabel="Clear actual payment due date"
                    >
                      <Feather name="x-circle" size={16} color={colors.fgSubtle} />
                    </Pressable>
                  ) : null}
                  <Feather name="calendar" size={17} color={colors.fgMuted} />
                </Pressable>
              </View>
            </>
          )}

          {errorMsg ? (
            <Text
              style={[styles.errorText, { color: colors.error || "#EF4444" }]}
            >
              {errorMsg}
            </Text>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Fixed Bottom Section: Save Changes / Create Account CTA (hidden while keyboard is open) */}
      {!isKeyboardOpen && (
        <View
          style={[
            styles.fixedBottom,
            {
              backgroundColor: colors.canvas,
              borderTopColor: colors.divider,
              paddingBottom: Math.max(insets.bottom + 12, 16),
            },
          ]}
        >
          <Pressable
            onPress={() => {
              void handleSave();
            }}
            disabled={isSaving}
            style={({ pressed }) => [
              styles.saveBtn,
              {
                backgroundColor: colors.primary,
                opacity: isSaving ? 0.65 : pressed ? 0.88 : 1,
              },
            ]}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color={colors.onPrimary} />
            ) : (
              <Text style={[styles.saveBtnText, { color: colors.onPrimary }]}>
                {isCreateMode ? "Create Account" : "Save Changes"}
              </Text>
            )}
          </Pressable>
        </View>
      )}

      {/* Account Type Compact Selector Modal */}
      <Modal
        visible={typeModalVisible}
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        animationType="fade"
        onRequestClose={() => setTypeModalVisible(false)}
      >
        <Pressable
          style={styles.typeBackdrop}
          onPress={() => setTypeModalVisible(false)}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[
              styles.typeSheet,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.typeSheetTitle, { color: colors.fg }]}>
              Account Type
            </Text>
            {SELECTABLE_ACCOUNT_TYPES.map((opt, idx) => {
              const selected = accountType === opt.value;
              const isLast = idx === SELECTABLE_ACCOUNT_TYPES.length - 1;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => {
                    void haptics.selection();
                    setAccountType(opt.value);
                    if (opt.value !== "CARD" && opt.value !== "CREDIT") {
                      setCardType(undefined);
                    }
                    if (errorMsg) setErrorMsg(null);
                    setTypeModalVisible(false);
                  }}
                  style={({ pressed }) => [
                    styles.typeOptionRow,
                    !isLast && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: colors.divider,
                    },
                    pressed && { backgroundColor: colors.surfaceRecessed },
                  ]}
                >
                  <View style={styles.typeOptionLeft}>
                    <Feather
                      name={opt.icon}
                      size={17}
                      color={selected ? colors.primary : colors.fgMuted}
                    />
                    <Text
                      style={[
                        styles.typeOptionLabel,
                        {
                          color: selected ? colors.primary : colors.fg,
                          fontWeight: selected
                            ? fontWeight.bold
                            : fontWeight.medium,
                        },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </View>
                  {selected && (
                    <Feather name="check" size={17} color={colors.primary} />
                  )}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Reusable Zeno Calendar Picker */}
      <DateTimePickerModal
        visible={activeCalendarField !== null}
        currentDate={activeCalendarInitialDate}
        onConfirm={(selectedIso) => {
          if (activeCalendarField === "actualDue") {
            setActualDueDateInput(selectedIso);
          }
          if (errorMsg) setErrorMsg(null);
          setActiveCalendarField(null);
        }}
        onClose={() => setActiveCalendarField(null)}
      />

      {/* Custom Unsaved Changes Confirmation Modal */}
      <DeleteConfirmationModal
        visible={discardModalVisible}
        title="Discard changes?"
        message="You have unsaved changes. Leaving now will discard your edits."
        cancelText="Keep Editing"
        confirmText="Discard Changes"
        isDestructive={true}
        onCancel={() => setDiscardModalVisible(false)}
        onConfirm={() => {
          setDiscardModalVisible(false);
          allowNavigationRef.current = true;
          router.back();
        }}
      />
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
  fixedTop: {
    flexShrink: 0,
    paddingBottom: spacing[1],
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
  },
  backBtn: {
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
  headerSpacer: {
    width: 38,
    height: 38,
  },
  previewWrap: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing[2],
    flexShrink: 0,
  },
  swatchRow: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: spacing[3],
    paddingHorizontal: spacing[5],
    paddingVertical: spacing[1],
  },
  swatchOuter: {
    padding: 3,
    borderRadius: 20,
    borderWidth: 2,
  },
  swatchInner: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[2],
    paddingBottom: spacing[4],
  },
  fieldGroup: {
    marginBottom: spacing[3] + 2,
  },
  fieldLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    marginBottom: spacing[1] + 2,
    marginLeft: 2,
  },
  helperText: {
    fontSize: 11,
    marginTop: 5,
    marginLeft: 2,
  },
  balanceBox: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: spacing[4],
    height: 54,
  },
  currencyPrefix: {
    fontSize: fontSize["2xl"],
    fontWeight: fontWeight.bold,
    marginRight: spacing[2],
  },
  balanceInput: {
    flex: 1,
    fontSize: fontSize["2xl"],
    fontWeight: fontWeight.bold,
    paddingVertical: 0,
  },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: spacing[3] + 2,
    height: 46,
  },
  leadingIcon: {
    marginRight: spacing[2] + 2,
  },
  textInput: {
    flex: 1,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    paddingVertical: 0,
  },
  selectorValue: {
    flex: 1,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  cardTypeRow: {
    flexDirection: "row",
    gap: spacing[2] + 2,
  },
  cardTypeOption: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 44,
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: spacing[3],
  },
  cardTypeLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  errorText: {
    fontSize: fontSize.xs,
    marginTop: spacing[1],
    marginLeft: 2,
  },
  fixedBottom: {
    flexShrink: 0,
    paddingHorizontal: spacing[5],
    paddingTop: spacing[3],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  saveBtn: {
    height: 48,
    borderRadius: radius.xl,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  typeBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing[5],
  },
  typeSheet: {
    width: "100%",
    maxWidth: 340,
    borderRadius: radius["2xl"],
    borderWidth: 1,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
  },
  typeSheetTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    marginBottom: spacing[2],
    paddingHorizontal: spacing[1],
  },
  typeOptionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing[3],
    paddingHorizontal: spacing[1],
  },
  typeOptionLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
  },
  typeOptionLabel: {
    fontSize: fontSize.sm,
  },
  emptyText: {
    fontSize: fontSize.base,
    marginBottom: spacing[4],
  },
  backFallbackBtn: {
    paddingHorizontal: spacing[5],
    paddingVertical: spacing[3],
    borderRadius: radius.lg,
  },
});
