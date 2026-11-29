import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  TextInput,
  Modal,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { spacing, radius, fontSize, fontWeight } from "@/constants/tokens";
import { CategoryVisual } from "@/components/ui/CategoryVisual";
import {
  ArchitectCategoryItem,
  CategoryClassification,
} from "@/services/ai/moneyArchitectEngine";
import { haptics } from "@/utils/haptics";

interface CategoryReclassifySheetProps {
  visible: boolean;
  category: ArchitectCategoryItem | null;
  currencySym: string;
  isAddMode?: boolean;
  onClose: () => void;
  onSaveClassification: (
    categoryId: string,
    newClassification: CategoryClassification,
    newAmount?: number,
  ) => void;
  onAddCategory?: (
    name: string,
    amount: number,
    classification: CategoryClassification,
  ) => void;
}

export function CategoryReclassifySheet({
  visible,
  category,
  currencySym,
  isAddMode = false,
  onClose,
  onSaveClassification,
  onAddCategory,
}: CategoryReclassifySheetProps) {
  const colors = useColors();
  const isDark = colors.isDark;

  const [classification, setClassification] = useState<CategoryClassification>("essential");
  const [amountStr, setAmountStr] = useState("");
  const [nameStr, setNameStr] = useState("");

  // Sync state whenever category or visibility changes
  useEffect(() => {
    if (category && !isAddMode) {
      setClassification(category.classification);
      setAmountStr(String(category.monthlyAverage || category.amount || 0));
      setNameStr(category.name);
    } else if (isAddMode) {
      setClassification("essential");
      setAmountStr("");
      setNameStr("");
    }
  }, [category, isAddMode, visible]);

  if (!visible) return null;

  const isEssential = classification === "essential";

  const handleToggle = (type: CategoryClassification) => {
    void haptics.selection();
    setClassification(type);
  };

  const handleConfirm = () => {
    void haptics.low();
    const parsedAmount = Math.max(0, parseInt(amountStr.replace(/[^0-9]/g, ""), 10) || 0);

    if (isAddMode) {
      const trimmedName = nameStr.trim();
      if (!trimmedName) return;
      onAddCategory?.(trimmedName, parsedAmount, classification);
    } else if (category) {
      onSaveClassification(category.id, classification, parsedAmount);
    }
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.modalOverlay}
      >
        <Pressable style={styles.backdrop} onPress={onClose} />

        <View
          style={[
            styles.sheetContainer,
            {
              backgroundColor: isDark ? "#171A18" : "#FFFFFF",
              borderColor: isDark ? "#2A322C" : "#E2E8E0",
            },
          ]}
        >
          {/* Sheet Handle */}
          <View style={styles.handleContainer}>
            <View
              style={[
                styles.handle,
                { backgroundColor: isDark ? "#3A443D" : "#CBD5E1" },
              ]}
            />
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {/* Header info */}
            {isAddMode ? (
              <View style={styles.header}>
                <View style={styles.titleArea}>
                  <Text style={[styles.sheetTitle, { color: colors.fg }]}>
                    Add Missing Expense
                  </Text>
                  <Text style={[styles.metaText, { color: colors.fgMuted }]}>
                    Add an expense category to your monthly burn
                  </Text>
                </View>
              </View>
            ) : category ? (
              <View style={styles.header}>
                <View style={styles.categoryInfoRow}>
                  <CategoryVisual
                    categoryName={category.name}
                    iconName={category.iconName}
                    color={category.color}
                    size="medium"
                  />
                  <View style={styles.titleArea}>
                    <Text style={[styles.categoryName, { color: colors.fg }]}>
                      {category.name}
                    </Text>
                    <Text style={[styles.metaText, { color: colors.fgMuted }]}>
                      {category.transactionCount} transactions recorded
                    </Text>
                  </View>
                </View>
              </View>
            ) : null}

            {/* Inputs: Name (if Add Mode) and Monthly Amount */}
            <View style={styles.inputsSection}>
              {isAddMode && (
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: colors.fgMuted }]}>
                    CATEGORY NAME
                  </Text>
                  <TextInput
                    value={nameStr}
                    onChangeText={setNameStr}
                    placeholder="e.g. Gym Membership, Pet Care"
                    placeholderTextColor={isDark ? "#627065" : "#94A3B8"}
                    style={[
                      styles.textInput,
                      {
                        backgroundColor: isDark ? "#111412" : "#F8FAFC",
                        color: colors.fg,
                        borderColor: isDark ? "#28322B" : "#E2E8F0",
                      },
                    ]}
                  />
                </View>
              )}

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.fgMuted }]}>
                  MONTHLY AMOUNT
                </Text>
                <View
                  style={[
                    styles.amountInputRow,
                    {
                      backgroundColor: isDark ? "#111412" : "#F8FAFC",
                      borderColor: isDark ? "#28322B" : "#E2E8F0",
                    },
                  ]}
                >
                  <Text style={[styles.currencyPrefix, { color: colors.primary }]}>
                    {currencySym}
                  </Text>
                  <TextInput
                    value={amountStr}
                    onChangeText={setAmountStr}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={isDark ? "#627065" : "#94A3B8"}
                    style={[styles.amountInput, { color: colors.fg }]}
                  />
                  <Text style={[styles.perMonthSuffix, { color: colors.fgMuted }]}>
                    /month
                  </Text>
                </View>
              </View>
            </View>

            {/* Reclassification Selection */}
            <View style={styles.classificationSection}>
              <Text style={[styles.sectionTitle, { color: colors.fgMuted }]}>
                CLASSIFICATION
              </Text>

              <View style={styles.optionsRow}>
                {/* 1. Essential */}
                <Pressable
                  onPress={() => handleToggle("essential")}
                  style={({ pressed }) => [
                    styles.optionCard,
                    {
                      backgroundColor: isEssential
                        ? isDark
                          ? "rgba(183, 255, 99, 0.08)"
                          : "rgba(16, 185, 129, 0.08)"
                        : isDark
                          ? "#111412"
                          : "#F8FAFC",
                      borderColor: isEssential
                        ? colors.primary
                        : isDark
                          ? "#242E27"
                          : "#E2E8F0",
                    },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <View style={styles.optionHeader}>
                    <Feather
                      name="shield"
                      size={18}
                      color={isEssential ? colors.primary : colors.fgMuted}
                    />
                    <Text
                      style={[
                        styles.optionTitle,
                        {
                          color: isEssential ? colors.primary : colors.fg,
                          fontWeight: isEssential ? fontWeight.bold : fontWeight.semibold,
                        },
                      ]}
                    >
                      Essential Burn
                    </Text>
                    {isEssential && (
                      <View style={styles.checkWrap}>
                        <Feather name="check" size={14} color={colors.primary} />
                      </View>
                    )}
                  </View>
                  <Text style={[styles.optionDescription, { color: colors.fgMuted }]}>
                    Non-negotiable living needs (rent, groceries, electricity, medicines, loans).
                  </Text>
                </Pressable>

                {/* 2. Lifestyle */}
                <Pressable
                  onPress={() => handleToggle("lifestyle")}
                  style={({ pressed }) => [
                    styles.optionCard,
                    {
                      backgroundColor: !isEssential
                        ? isDark
                          ? "rgba(245, 158, 11, 0.1)"
                          : "rgba(245, 158, 11, 0.08)"
                        : isDark
                          ? "#111412"
                          : "#F8FAFC",
                      borderColor: !isEssential
                        ? "#F59E0B"
                        : isDark
                          ? "#242E27"
                          : "#E2E8F0",
                    },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <View style={styles.optionHeader}>
                    <Feather
                      name="smile"
                      size={18}
                      color={!isEssential ? "#F59E0B" : colors.fgMuted}
                    />
                    <Text
                      style={[
                        styles.optionTitle,
                        {
                          color: !isEssential ? "#F59E0B" : colors.fg,
                          fontWeight: !isEssential ? fontWeight.bold : fontWeight.semibold,
                        },
                      ]}
                    >
                      Lifestyle Burn
                    </Text>
                    {!isEssential && (
                      <View style={styles.checkWrap}>
                        <Feather name="check" size={14} color="#F59E0B" />
                      </View>
                    )}
                  </View>
                  <Text style={[styles.optionDescription, { color: colors.fgMuted }]}>
                    Discretionary comfort and joy (dining out, shopping, subscriptions, travel).
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Confirm / Action Button */}
            <Pressable
              onPress={handleConfirm}
              style={({ pressed }) => [
                styles.confirmButton,
                {
                  backgroundColor: colors.primary,
                  opacity: pressed ? 0.9 : 1,
                  transform: [{ scale: pressed ? 0.98 : 1 }],
                },
              ]}
            >
              <Text style={[styles.confirmText, { color: colors.onPrimary }]}>
                {isAddMode ? "Add to Burn System" : "Save Changes"}
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0, 0, 0, 0.72)",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  sheetContainer: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === "ios" ? 38 : 26,
    maxHeight: "85%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 24,
  },
  handleContainer: {
    alignItems: "center",
    paddingVertical: 8,
    marginBottom: 6,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  header: {
    marginBottom: spacing[3],
  },
  categoryInfoRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  titleArea: {
    marginLeft: spacing[3],
    flex: 1,
  },
  categoryName: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
  },
  sheetTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
  },
  metaText: {
    fontSize: fontSize.xs,
    marginTop: 2,
  },
  inputsSection: {
    gap: spacing[3],
    marginVertical: spacing[2],
  },
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    fontSize: 10,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.6,
  },
  textInput: {
    height: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing[3],
    fontSize: fontSize.sm,
  },
  amountInputRow: {
    flexDirection: "row",
    alignItems: "center",
    height: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing[3],
  },
  currencyPrefix: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    marginRight: 6,
  },
  amountInput: {
    flex: 1,
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    paddingVertical: 0,
  },
  perMonthSuffix: {
    fontSize: fontSize.xs,
  },
  classificationSection: {
    marginTop: spacing[3],
  },
  sectionTitle: {
    fontSize: 10,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.6,
    marginBottom: spacing[2],
  },
  optionsRow: {
    gap: spacing[2],
  },
  optionCard: {
    borderWidth: 1.5,
    borderRadius: radius.lg,
    padding: spacing[3],
  },
  optionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  optionTitle: {
    fontSize: fontSize.base,
    marginLeft: spacing[2],
    flex: 1,
  },
  checkWrap: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  optionDescription: {
    fontSize: 12,
    lineHeight: 16,
    marginLeft: 26,
  },
  confirmButton: {
    marginTop: spacing[4],
    marginBottom: spacing[2],
    height: 48,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#10B981",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  confirmText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
});
