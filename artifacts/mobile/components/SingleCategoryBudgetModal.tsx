import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { fontSize, fontWeight, radius, spacing } from "@/constants/tokens";
import { currencySymbol, money } from "@/utils/format";
import { CategoryVisual } from "@/components/ui/CategoryVisual";
import { haptics } from "@/utils/haptics";
import { Currency } from "@/context/FinanceContext";
import { CategoryBudgets } from "./CategoryBudgetModal";

export interface SingleCategoryBudgetModalProps {
  visible: boolean;
  categoryName: string;
  iconName?: string;
  monthLabel: string;
  spentAmount: number;
  effectiveBudget: number;
  initialBudgets: CategoryBudgets;
  totalMonthlyBudget: number;
  currency: Currency;
  onClose: () => void;
  onSave: (budgets: CategoryBudgets) => Promise<void>;
}

/**
 * Validates and merges a single category's budget limit into existing custom
 * category budgets, preserving all other custom allocations.
 */
export function buildUpdatedCategoryBudgets(params: {
  rawInput: string;
  categoryName: string;
  initialBudgets: CategoryBudgets;
  totalMonthlyBudget?: number;
}):
  | { ok: true; budgets: CategoryBudgets; amount: number }
  | { ok: false; error: string } {
  const { rawInput, categoryName, initialBudgets, totalMonthlyBudget = 0 } = params;
  const normalized = rawInput.replace(/,/g, "").trim();
  if (!normalized) {
    return { ok: false, error: "Please enter a monthly category limit." };
  }
  const amount = Number(normalized);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: "Enter a valid amount greater than 0." };
  }

  const rounded = Math.round(amount * 100) / 100;
  const nextBudgets: CategoryBudgets = {};
  let otherAllocated = 0;
  Object.entries(initialBudgets).forEach(([key, val]) => {
    if (
      key.toLowerCase() !== categoryName.toLowerCase() &&
      typeof val === "number" &&
      val > 0
    ) {
      nextBudgets[key] = val;
      otherAllocated += val;
    }
  });

  if (totalMonthlyBudget > 0 && otherAllocated + rounded > totalMonthlyBudget) {
    return { ok: false, error: "Can't exceed the monthly budget." };
  }

  nextBudgets[categoryName] = rounded;

  return { ok: true, budgets: nextBudgets, amount: rounded };
}

export function SingleCategoryBudgetModal({
  visible,
  categoryName,
  iconName,
  monthLabel,
  spentAmount,
  effectiveBudget,
  initialBudgets,
  totalMonthlyBudget,
  currency,
  onClose,
  onSave,
}: SingleCategoryBudgetModalProps) {
  const colors = useColors();
  const isDark = colors.isDark;
  const [inputValue, setInputValue] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const scaleAnim = useRef(new Animated.Value(0.95)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      const prefill =
        effectiveBudget > 0 ? String(Math.round(effectiveBudget * 100) / 100) : "";
      setInputValue(prefill);
      setErrorMsg(null);
      setSaving(false);

      scaleAnim.setValue(0.95);
      opacityAnim.setValue(0);
      Animated.parallel([
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 180,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 180,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, categoryName, effectiveBudget, opacityAnim, scaleAnim]);

  const otherAllocated = useMemo(() => {
    return Object.entries(initialBudgets).reduce((sum, [key, val]) => {
      if (
        key.toLowerCase() !== categoryName.toLowerCase() &&
        typeof val === "number" &&
        val > 0
      ) {
        return sum + val;
      }
      return sum;
    }, 0);
  }, [initialBudgets, categoryName]);

  const parsedInput = parseFloat(inputValue.replace(/,/g, "").trim());
  const exceedsMonthlyBudget =
    totalMonthlyBudget > 0 &&
    Number.isFinite(parsedInput) &&
    parsedInput > 0 &&
    otherAllocated + parsedInput > totalMonthlyBudget;

  const handleSave = async () => {
    if (saving) return;
    const validation = buildUpdatedCategoryBudgets({
      rawInput: inputValue,
      categoryName,
      initialBudgets,
      totalMonthlyBudget,
    });

    if (!validation.ok) {
      void haptics.error();
      setErrorMsg(validation.error);
      return;
    }

    setErrorMsg(null);
    setSaving(true);
    try {
      await onSave(validation.budgets);
      onClose();
    } catch {
      void haptics.error();
      setErrorMsg("Could not save category budget. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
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
            style={styles.cardCenterWrap}
          >
            <Animated.View
              needsOffscreenAlphaCompositing
              style={[
                styles.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: opacityAnim,
                  transform: [{ scale: scaleAnim }],
                },
              ]}
            >
              {/* Header */}
              <View style={styles.headerRow}>
                <View style={styles.headerLeft}>
                  <CategoryVisual
                    categoryName={categoryName}
                    iconName={iconName || categoryName}
                    size={40}
                  />
                  <View style={styles.titleBlock}>
                    <Text
                      style={[styles.title, { color: colors.fg }]}
                      numberOfLines={1}
                    >
                      {categoryName}
                    </Text>
                    <Text style={[styles.subtitle, { color: colors.fgMuted }]}>
                      Edit category budget
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => {
                    if (!saving) {
                      void haptics.selection();
                      onClose();
                    }
                  }}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Close category budget editor"
                  style={({ pressed }) => [
                    styles.closeBtn,
                    {
                      backgroundColor: colors.surfaceRecessed,
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}
                >
                  <Feather name="x" size={18} color={colors.fg} />
                </Pressable>
              </View>

              {/* Current Month Spent & Available Limit */}
              <View style={styles.summaryCard}>
                <View style={styles.spentRow}>
                  <Text style={[styles.spentLabel, { color: colors.fgMuted }]}>
                    Spent in {monthLabel}
                  </Text>
                  <Text style={[styles.spentValue, { color: colors.fg }]}>
                    {money(spentAmount, currency)}
                  </Text>
                </View>

                {totalMonthlyBudget > 0 && (
                  <View
                    style={[
                      styles.spentRow,
                      styles.allocationRow,
                      { borderTopColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.spentLabel, { color: colors.fgMuted }]}>
                      Left to allocate
                    </Text>
                    <Text style={[styles.spentValue, { color: colors.fg }]}>
                      {money(
                        Math.max(
                          0,
                          totalMonthlyBudget -
                            (otherAllocated +
                              (Number.isFinite(parsedInput) && parsedInput > 0
                                ? parsedInput
                                : 0)),
                        ),
                        currency,
                      )}
                    </Text>
                  </View>
                )}
              </View>

              {/* Monthly Category Limit Input */}
              <Text style={[styles.inputLabel, { color: colors.fgMuted }]}>
                Monthly Category Limit
              </Text>
              <View
                style={[
                  styles.inputContainer,
                  {
                    backgroundColor: isDark
                      ? colors.surfaceRecessed
                      : "#F8FAFC",
                    borderColor: errorMsg
                      ? colors.error || "#EF4444"
                      : colors.border,
                  },
                ]}
              >
                <Text style={[styles.currencyPrefix, { color: colors.fgMuted }]}>
                  {currencySymbol(currency)}
                </Text>
                <TextInput
                  value={inputValue}
                  onChangeText={(text) => {
                    const cleaned = text.replace(/[^0-9.]/g, "");
                    setInputValue(cleaned);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="0"
                  placeholderTextColor={colors.fgSubtle}
                  keyboardType="decimal-pad"
                  returnKeyType="done"
                  onSubmitEditing={() => {
                    void handleSave();
                  }}
                  editable={!saving}
                  selectTextOnFocus
                  style={[styles.textInput, { color: colors.fg }]}
                />
              </View>

              {errorMsg || exceedsMonthlyBudget ? (
                <Text
                  style={[
                    styles.feedbackText,
                    { color: colors.error || "#EF4444" },
                  ]}
                >
                  {errorMsg || "Can't exceed the monthly budget."}
                </Text>
              ) : null}

              {/* Save Button */}
              <Pressable
                onPress={() => {
                  void handleSave();
                }}
                disabled={saving || exceedsMonthlyBudget}
                style={({ pressed }) => [
                  styles.saveBtn,
                  {
                    backgroundColor: colors.primary,
                    opacity: saving || exceedsMonthlyBudget ? 0.55 : pressed ? 0.88 : 1,
                  },
                ]}
              >
                {saving ? (
                  <ActivityIndicator size="small" color={colors.onPrimary} />
                ) : (
                  <Text
                    style={[styles.saveBtnText, { color: colors.onPrimary }]}
                  >
                    Save Category Budget
                  </Text>
                )}
              </Pressable>
            </Animated.View>
          </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing[5],
  },
  cardCenterWrap: {
    width: "100%",
    maxWidth: 380,
  },
  card: {
    borderRadius: radius["2xl"],
    borderWidth: 1,
    padding: spacing[5],
    boxShadow: "0px 12px 32px rgba(0, 0, 0, 0.25)",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing[4],
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    flex: 1,
    marginRight: spacing[2],
  },
  titleBlock: {
    flex: 1,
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
  summaryCard: {
    paddingVertical: spacing[1],
    marginBottom: spacing[4],
    gap: spacing[2],
  },
  spentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  allocationRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing[2],
  },
  spentLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  spentValue: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
  inputLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    marginBottom: spacing[2],
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: spacing[3],
    height: 48,
  },
  currencyPrefix: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    marginRight: spacing[2],
  },
  textInput: {
    flex: 1,
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    paddingVertical: 0,
  },
  feedbackText: {
    fontSize: fontSize.xs,
    marginTop: spacing[2],
  },
  saveBtn: {
    marginTop: spacing[4],
    height: 46,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
});
