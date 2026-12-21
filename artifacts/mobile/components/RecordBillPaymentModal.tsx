import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { useFinance, type Account } from "@/context/FinanceContext";
import { fontSize, fontWeight, radius, spacing } from "@/constants/tokens";
import { currencySymbol, getLocalDateString, getLocalTimeString, money } from "@/utils/format";
import { isCreditCardAccount } from "@/services/creditCardEngine";
import { haptics } from "@/utils/haptics";
import { DateTimePickerModal } from "@/components/DateTimePickerModal";

export interface RecordBillPaymentModalProps {
  visible: boolean;
  creditCard: Account;
  suggestedAmount?: number;
  onClose: () => void;
  onSuccess?: () => void;
}

export function RecordBillPaymentModal({
  visible,
  creditCard,
  suggestedAmount = 0,
  onClose,
  onSuccess,
}: RecordBillPaymentModalProps) {
  const colors = useColors();
  const { accounts, settings, transactions, getAccountBalance, addTransaction } =
    useFinance();

  const sourceAccounts = useMemo(
    () =>
      accounts.filter((a) => a.isActive && !isCreditCardAccount(a)),
    [accounts],
  );

  const [sourceAccountId, setSourceAccountId] = useState<string>(
    sourceAccounts[0]?.id || "",
  );
  const [amountInput, setAmountInput] = useState(
    suggestedAmount > 0 ? String(Math.round(suggestedAmount * 100) / 100) : "",
  );
  const [dateInput, setDateInput] = useState(getLocalDateString());
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [noteInput, setNoteInput] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      const defSource =
        sourceAccounts.find((a) => a.isDefault)?.id ||
        sourceAccounts[0]?.id ||
        "";
      setSourceAccountId(defSource);
      setAmountInput(
        suggestedAmount > 0
          ? String(Math.round(suggestedAmount * 100) / 100)
          : "",
      );
      setDateInput(getLocalDateString());
      setCalendarVisible(false);
      setNoteInput("");
      setErrorMsg(null);
      setSaving(false);
    }
  }, [visible, suggestedAmount, sourceAccounts]);

  const currency = settings.currency || creditCard.currency || "INR";

  const handleRecordPayment = async () => {
    if (saving) return;
    if (!sourceAccountId) {
      void haptics.warning();
      setErrorMsg("Please select a source bank or cash account.");
      return;
    }
    const amt = Number(amountInput.replace(/,/g, "").trim());
    if (!Number.isFinite(amt) || amt <= 0) {
      void haptics.warning();
      setErrorMsg("Enter a valid payment amount greater than 0.");
      return;
    }
    const cleanDate = dateInput.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      void haptics.warning();
      setErrorMsg("Payment date must use YYYY-MM-DD format.");
      return;
    }

    const rounded = Math.round(amt * 100) / 100;
    const occKey = `cc_repay:${creditCard.id}:${sourceAccountId}:${cleanDate}:${rounded}`;
    const alreadyRecorded = transactions.some(
      (t) =>
        t.type === "TRANSFER" &&
        t.toAccountId === creditCard.id &&
        t.fromAccountId === sourceAccountId &&
        t.date === cleanDate &&
        Math.abs(t.amount - rounded) < 0.01 &&
        t.occurrenceKey === occKey,
    );
    if (alreadyRecorded) {
      void haptics.warning();
      setErrorMsg("This bill payment has already been recorded.");
      return;
    }

    setErrorMsg(null);
    setSaving(true);
    try {
      const srcAcc = sourceAccounts.find((a) => a.id === sourceAccountId);
      await addTransaction({
        type: "TRANSFER",
        amount: rounded,
        description: `Bill payment for ${creditCard.name}`,
        category: "Bill Payment",
        fromAccountId: sourceAccountId,
        toAccountId: creditCard.id,
        date: cleanDate,
        time: getLocalTimeString(),
        notes:
          noteInput.trim() ||
          `Repayment from ${srcAcc?.name || "Account"} to ${creditCard.name}`,
        occurrenceKey: occKey,
      });
      void haptics.success();
      onSuccess?.();
      onClose();
    } catch {
      void haptics.error();
      setErrorMsg("Could not record bill payment. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Modal
        visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={() => {
        if (!saving) onClose();
      }}
    >
      <Pressable
        style={styles.backdrop}
        onPress={() => {
          if (!saving) onClose();
        }}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.fg }]}>
                Record Bill Payment
              </Text>
              <Text style={[styles.subtitle, { color: colors.fgMuted }]}>
                To {creditCard.name} • Local bookkeeping record
              </Text>
            </View>
            <Pressable
              onPress={() => {
                if (!saving) onClose();
              }}
              hitSlop={8}
              style={[
                styles.closeBtn,
                { backgroundColor: colors.surfaceRecessed },
              ]}
            >
              <Feather name="x" size={18} color={colors.fg} />
            </Pressable>
          </View>

          <Text style={[styles.label, { color: colors.fgMuted }]}>
            Source Account
          </Text>
          {sourceAccounts.length === 0 ? (
            <Text style={[styles.emptySource, { color: colors.error || "#EF4444" }]}>
              No bank or cash account available.
            </Text>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.sourceList}
            >
              {sourceAccounts.map((acc) => {
                const selected = acc.id === sourceAccountId;
                const bal = getAccountBalance(acc.id);
                return (
                  <Pressable
                    key={acc.id}
                    onPress={() => {
                      void haptics.selection();
                      setSourceAccountId(acc.id);
                    }}
                    style={[
                      styles.sourceChip,
                      {
                        backgroundColor: selected
                          ? `${colors.primary}15`
                          : colors.surfaceRecessed,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.sourceName,
                        { color: selected ? colors.primary : colors.fg },
                      ]}
                      numberOfLines={1}
                    >
                      {acc.name}
                    </Text>
                    <Text
                      style={[styles.sourceBal, { color: colors.fgMuted }]}
                      numberOfLines={1}
                    >
                      {money(bal, currency)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          <Text style={[styles.label, { color: colors.fgMuted }]}>
            Amount Paid
          </Text>
          <View
            style={[
              styles.inputBox,
              {
                backgroundColor: colors.surfaceRecessed,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.prefix, { color: colors.fgMuted }]}>
              {currencySymbol(currency)}
            </Text>
            <TextInput
              value={amountInput}
              onChangeText={(txt) => {
                setAmountInput(txt.replace(/[^0-9.]/g, ""));
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="0.00"
              placeholderTextColor={colors.fgSubtle}
              keyboardType="decimal-pad"
              editable={!saving}
              style={[styles.amountInput, { color: colors.fg }]}
            />
          </View>

          <Text style={[styles.label, { color: colors.fgMuted }]}>
            Payment Date
          </Text>
          <Pressable
            onPress={() => {
              if (!saving) {
                void haptics.selection();
                setCalendarVisible(true);
              }
            }}
            disabled={saving}
            style={[
              styles.inputBox,
              {
                backgroundColor: colors.surfaceRecessed,
                borderColor: colors.border,
              },
            ]}
          >
            <Feather
              name="calendar"
              size={15}
              color={colors.fgMuted}
              style={{ marginRight: 8 }}
            />
            <Text style={[styles.textInput, { color: colors.fg, flex: 1 }]}>
              {dateInput}
            </Text>
            <Feather name="chevron-down" size={16} color={colors.fgMuted} />
          </Pressable>

          <Text style={[styles.label, { color: colors.fgMuted }]}>
            Note (Optional)
          </Text>
          <View
            style={[
              styles.inputBox,
              {
                backgroundColor: colors.surfaceRecessed,
                borderColor: colors.border,
              },
            ]}
          >
            <TextInput
              value={noteInput}
              onChangeText={setNoteInput}
              placeholder="e.g. Paid via UPI"
              placeholderTextColor={colors.fgSubtle}
              editable={!saving}
              style={[styles.textInput, { color: colors.fg }]}
            />
          </View>

          {errorMsg ? (
            <Text
              style={[styles.errorText, { color: colors.error || "#EF4444" }]}
            >
              {errorMsg}
            </Text>
          ) : null}

          <Pressable
            onPress={() => {
              void handleRecordPayment();
            }}
            disabled={saving || sourceAccounts.length === 0}
            style={({ pressed }) => [
              styles.submitBtn,
              {
                backgroundColor: colors.primary,
                opacity:
                  saving || sourceAccounts.length === 0
                    ? 0.55
                    : pressed
                      ? 0.88
                      : 1,
              },
            ]}
          >
            {saving ? (
              <ActivityIndicator size="small" color={colors.onPrimary} />
            ) : (
              <Text style={[styles.submitText, { color: colors.onPrimary }]}>
                Record Bill Payment
              </Text>
            )}
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
    <DateTimePickerModal
      visible={calendarVisible}
      currentDate={dateInput}
      onConfirm={(pickedDate) => {
        setDateInput(pickedDate);
        setCalendarVisible(false);
        if (errorMsg) setErrorMsg(null);
      }}
      onClose={() => setCalendarVisible(false)}
    />
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing[5],
  },
  card: {
    width: "100%",
    maxWidth: 380,
    borderRadius: radius["2xl"],
    borderWidth: 1,
    padding: spacing[5],
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing[4],
  },
  title: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
  },
  subtitle: {
    fontSize: fontSize.xs,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    marginBottom: spacing[1] + 2,
    marginTop: spacing[2],
  },
  sourceList: {
    gap: spacing[2],
    paddingBottom: spacing[1],
  },
  sourceChip: {
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    borderRadius: radius.lg,
    borderWidth: 1,
    minWidth: 112,
  },
  sourceName: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  sourceBal: {
    fontSize: 11,
    marginTop: 2,
  },
  emptySource: {
    fontSize: fontSize.xs,
    marginBottom: spacing[2],
  },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: spacing[3],
    height: 46,
  },
  prefix: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    marginRight: spacing[2],
  },
  amountInput: {
    flex: 1,
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    paddingVertical: 0,
  },
  textInput: {
    flex: 1,
    fontSize: fontSize.sm,
    paddingVertical: 0,
  },
  errorText: {
    fontSize: fontSize.xs,
    marginTop: spacing[2],
  },
  submitBtn: {
    marginTop: spacing[4],
    height: 46,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  submitText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
});
