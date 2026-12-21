import React, { useState, useEffect } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  Switch,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { spacing, radius, fontSize, fontWeight } from "@/constants/tokens";
import { CategoryVisual } from "@/components/ui/CategoryVisual";
import { haptics } from "@/utils/haptics";
import { useFinance } from "@/context/FinanceContext";

export interface MerchantMemoryModalProps {
  visible?: boolean;
  merchantName?: string;
  categoryName?: string;
  count?: number;
  alreadyCategorizedCount?: number;
  onAlwaysUse?: () => void | Promise<void>;
  onApplyToPrevious?: (overwriteExisting: boolean) => void | Promise<void>;
  onNotNow?: () => void | Promise<void>;
  onDismiss?: () => void;
}

export function MerchantMemoryModal({
  visible,
  merchantName,
  categoryName,
  count,
  alreadyCategorizedCount,
  onAlwaysUse,
  onApplyToPrevious,
  onNotNow,
  onDismiss,
}: MerchantMemoryModalProps = {}) {
  const finance = useFinance();
  const colors = useColors();

  const prompt = finance?.merchantMemoryPrompt;
  const isVisible = visible !== undefined ? visible : Boolean(prompt);

  const resolvedMerchant = merchantName ?? prompt?.merchant ?? "";
  const resolvedCategory = categoryName ?? prompt?.category?.name ?? "";
  const resolvedCount = count ?? prompt?.count ?? 0;
  const resolvedAlreadyCategorizedCount =
    alreadyCategorizedCount ?? prompt?.alreadyCategorizedCount ?? 0;

  const [step, setStep] = useState<"APPLY_HISTORY" | "ALWAYS_USE_FUTURE">(
    "APPLY_HISTORY",
  );
  const [overwrite, setOverwrite] = useState(false);
  const [isApplyingHistory, setIsApplyingHistory] = useState(false);

  useEffect(() => {
    if (isVisible) {
      if (resolvedCount > 0 || resolvedAlreadyCategorizedCount > 0) {
        setStep("APPLY_HISTORY");
      } else {
        setStep("ALWAYS_USE_FUTURE");
      }
      setOverwrite(false);
      setIsApplyingHistory(false);
    }
  }, [isVisible, resolvedCount, resolvedAlreadyCategorizedCount]);

  if (!isVisible || !resolvedMerchant) return null;

  const handleApplyHistory = async () => {
    setIsApplyingHistory(true);
    void haptics.strong();
    try {
      if (onApplyToPrevious) {
        await onApplyToPrevious(overwrite);
      } else if (prompt && finance) {
        await finance.bulkCategorizeTransactions(
          prompt.merchant,
          prompt.category.id,
          prompt.category.name,
          overwrite,
        );
      }
    } finally {
      setIsApplyingHistory(false);
      // Advance sequentially to Step 2: "Always use for future transactions"
      setStep("ALWAYS_USE_FUTURE");
    }
  };

  const handleSkipHistory = () => {
    void haptics.selection();
    // Skip historical updates, advance to Step 2
    setStep("ALWAYS_USE_FUTURE");
  };

  const handleAlwaysUse = async () => {
    void haptics.success();
    if (onAlwaysUse) {
      await onAlwaysUse();
    } else if (prompt && finance) {
      await finance.saveMerchantRule(
        prompt.merchant,
        prompt.category.id,
        prompt.category.name,
      );
      finance.dismissMerchantMemory();
    }
  };

  const handleNotNow = async () => {
    void haptics.selection();
    if (onNotNow) {
      await onNotNow();
    } else if (finance) {
      finance.dismissMerchantMemory();
    }
  };

  const handleBackdropDismiss = () => {
    if (onDismiss) {
      onDismiss();
    } else {
      void handleNotNow();
    }
  };

  const hasHistory = resolvedCount > 0 || resolvedAlreadyCategorizedCount > 0;

  return (
    <Modal
      visible={isVisible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={handleBackdropDismiss}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handleBackdropDismiss}
          accessibilityLabel="Dismiss merchant memory"
        />

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.divider,
            },
          ]}
        >
          {/* Close mini cross */}
          <Pressable
            onPress={handleBackdropDismiss}
            style={[
              styles.closeBtn,
              { backgroundColor: colors.surfaceRecessed },
            ]}
            hitSlop={10}
            accessibilityLabel="Close"
          >
            <Feather name="x" size={16} color={colors.fgMuted} />
          </Pressable>

          {step === "APPLY_HISTORY" ? (
            <>
              {/* STEP 1: Apply to previous transactions */}
              <View style={styles.header}>
                <View
                  style={[
                    styles.iconPill,
                    { backgroundColor: `${colors.primary}18` },
                  ]}
                >
                  <Feather name="clock" size={18} color={colors.primary} />
                </View>
                <Text style={[styles.eyebrow, { color: colors.primary }]}>
                  STEP 1 OF 2 · PREVIOUS TRANSACTIONS
                </Text>
                <Text style={[styles.title, { color: colors.fg }]}>
                  Apply to previous transactions?
                </Text>
              </View>

              <Text style={[styles.body, { color: colors.fgMuted }]}>
                Found {resolvedCount} previous{" "}
                <Text
                  style={{
                    fontWeight: fontWeight.semibold,
                    color: colors.fg,
                  }}
                >
                  {resolvedMerchant}
                </Text>{" "}
                {resolvedCount === 1 ? "transaction" : "transactions"}. Apply{" "}
                <Text
                  style={{
                    fontWeight: fontWeight.semibold,
                    color: colors.primary,
                  }}
                >
                  {resolvedCategory}
                </Text>{" "}
                to these transactions?
              </Text>

              {resolvedAlreadyCategorizedCount > 0 && (
                <View
                  style={[
                    styles.overwriteBox,
                    {
                      backgroundColor: colors.surfaceRecessed,
                      borderColor: colors.divider,
                    },
                  ]}
                >
                  <View style={{ flex: 1, marginRight: spacing[3] }}>
                    <Text
                      style={[styles.overwriteTitle, { color: colors.fg }]}
                    >
                      Overwrite categorized
                    </Text>
                    <Text
                      style={[
                        styles.overwriteSubtitle,
                        { color: colors.fgMuted },
                      ]}
                    >
                      Also update {resolvedAlreadyCategorizedCount} transactions that
                      already have a category
                    </Text>
                  </View>
                  <Switch
                    value={overwrite}
                    onValueChange={setOverwrite}
                    trackColor={{ false: colors.border, true: colors.primary }}
                  />
                </View>
              )}

              {/* Action Buttons for Step 1 */}
              <View style={styles.actionCol}>
                <Pressable
                  onPress={handleApplyHistory}
                  disabled={isApplyingHistory}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    { backgroundColor: colors.primary },
                    (pressed || isApplyingHistory) && { opacity: 0.85 },
                  ]}
                  accessibilityRole="button"
                >
                  <Feather
                    name="check"
                    size={16}
                    color={colors.onPrimary}
                    style={{ marginRight: 6 }}
                  />
                  <Text
                    style={[styles.primaryBtnText, { color: colors.onPrimary }]}
                  >
                    {isApplyingHistory
                      ? "Applying..."
                      : `Apply to ${
                          overwrite
                            ? resolvedCount + resolvedAlreadyCategorizedCount
                            : resolvedCount
                        } transactions`}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleSkipHistory}
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    { backgroundColor: colors.surfaceRecessed },
                    pressed && { opacity: 0.85 },
                  ]}
                  accessibilityRole="button"
                >
                  <Text
                    style={[styles.secondaryBtnText, { color: colors.fg }]}
                  >
                    Skip (Don't update previous)
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleNotNow}
                  style={({ pressed }) => [
                    styles.ghostBtn,
                    pressed && { opacity: 0.7 },
                  ]}
                  accessibilityRole="button"
                >
                  <Text
                    style={[styles.ghostBtnText, { color: colors.fgMuted }]}
                  >
                    Not now
                  </Text>
                </Pressable>
              </View>
            </>
          ) : (
            <>
              {/* STEP 2: Always use for future transactions */}
              <View style={styles.header}>
                <View
                  style={[
                    styles.iconPill,
                    { backgroundColor: `${colors.primary}18` },
                  ]}
                >
                  <Feather name="bookmark" size={18} color={colors.primary} />
                </View>
                <Text style={[styles.eyebrow, { color: colors.primary }]}>
                  {hasHistory
                    ? "STEP 2 OF 2 · FUTURE TRANSACTIONS"
                    : "MERCHANT MEMORY"}
                </Text>
                <Text style={[styles.title, { color: colors.fg }]}>
                  Remember {resolvedMerchant}?
                </Text>
              </View>

              {/* Clean Rule Mapping Preview Card */}
              <View
                style={[
                  styles.ruleCard,
                  {
                    backgroundColor: colors.surfaceRecessed,
                    borderColor: colors.divider,
                  },
                ]}
              >
                <View style={styles.ruleSide}>
                  <View
                    style={[
                      styles.miniIconWrap,
                      { backgroundColor: colors.surface },
                    ]}
                  >
                    <Feather name="tag" size={13} color={colors.fgMuted} />
                  </View>
                  <Text
                    style={[styles.ruleMerchantText, { color: colors.fg }]}
                    numberOfLines={1}
                  >
                    {resolvedMerchant}
                  </Text>
                </View>

                <View style={styles.arrowWrap}>
                  <Feather
                    name="arrow-right"
                    size={14}
                    color={colors.fgSubtle}
                  />
                </View>

                <View style={styles.ruleSide}>
                  <CategoryVisual
                    categoryName={resolvedCategory}
                    size="small"
                  />
                  <Text
                    style={[
                      styles.ruleCategoryText,
                      { color: colors.primary },
                    ]}
                    numberOfLines={1}
                  >
                    {resolvedCategory}
                  </Text>
                </View>
              </View>

              {/* Concise supporting text explaining what remembering the merchant will do */}
              <Text style={[styles.body, { color: colors.fgMuted }]}>
                Future transactions from{" "}
                <Text
                  style={{
                    fontWeight: fontWeight.semibold,
                    color: colors.fg,
                  }}
                >
                  {resolvedMerchant}
                </Text>{" "}
                will automatically be categorized as{" "}
                <Text
                  style={{
                    fontWeight: fontWeight.semibold,
                    color: colors.primary,
                  }}
                >
                  {resolvedCategory}
                </Text>.
              </Text>

              {/* Action Buttons for Step 2 */}
              <View style={styles.actionCol}>
                <Pressable
                  onPress={handleAlwaysUse}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    { backgroundColor: colors.primary },
                    pressed && { opacity: 0.88, transform: [{ scale: 0.98 }] },
                  ]}
                  accessibilityRole="button"
                >
                  <Feather
                    name="bookmark"
                    size={15}
                    color={colors.onPrimary}
                    style={{ marginRight: 6 }}
                  />
                  <Text
                    style={[styles.primaryBtnText, { color: colors.onPrimary }]}
                  >
                    Always use {resolvedCategory}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleNotNow}
                  style={({ pressed }) => [
                    styles.ghostBtn,
                    pressed && { opacity: 0.7 },
                  ]}
                  accessibilityRole="button"
                >
                  <Text
                    style={[styles.ghostBtnText, { color: colors.fgMuted }]}
                  >
                    Not now
                  </Text>
                </Pressable>
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.72)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing[5],
  },
  card: {
    width: "100%",
    maxWidth: 360,
    borderRadius: radius.hero,
    borderWidth: 1.5,
    paddingTop: spacing[5],
    paddingBottom: spacing[5],
    paddingHorizontal: spacing[5],
    gap: spacing[4],
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 12,
    position: "relative",
  },
  closeBtn: {
    position: "absolute",
    top: 14,
    right: 14,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },
  header: {
    alignItems: "center",
    marginTop: spacing[1],
  },
  iconPill: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing[2],
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.8,
    marginBottom: 4,
    textTransform: "uppercase",
    textAlign: "center",
  },
  title: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    lineHeight: 24,
    letterSpacing: -0.3,
    textAlign: "center",
  },
  ruleCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[3],
    borderRadius: radius.xl,
    borderWidth: 1,
  },
  ruleSide: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
  },
  arrowWrap: {
    paddingHorizontal: spacing[2],
    alignItems: "center",
    justifyContent: "center",
  },
  miniIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  ruleMerchantText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    flexShrink: 1,
  },
  ruleCategoryText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    flexShrink: 1,
  },
  body: {
    fontSize: fontSize.sm,
    lineHeight: 20,
    textAlign: "center",
    paddingHorizontal: spacing[1],
  },
  actionCol: {
    gap: spacing[2],
    marginTop: spacing[1],
  },
  primaryBtn: {
    height: 48,
    flexDirection: "row",
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing[4],
  },
  primaryBtnText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.2,
  },
  secondaryBtn: {
    height: 44,
    flexDirection: "row",
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing[4],
  },
  secondaryBtnText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  ghostBtn: {
    height: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  ghostBtnText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
  },
  overwriteBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: spacing[3],
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  overwriteTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  overwriteSubtitle: {
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
});
