import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  NativeModules,
  Platform,
  AppState,
  AppStateStatus,
  Switch,
  Linking,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { useFinance } from "@/context/FinanceContext";
import { useColors } from "@/hooks/useColors";
import { spacing, radius, fontSize, fontWeight, lineHeight } from "@/constants/tokens";

export default function SmartAutoTrackScreen() {
  const { quickAddSettings, updateQuickAddSettings, merchantRules } = useFinance();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const isDark = colors.isDark;

  const [notifListenerStatus, setNotifListenerStatus] = useState<
    "enabled" | "disabled" | "checking"
  >("checking");
  const [autoTrackEnabled, setAutoTrackEnabled] = useState(
    quickAddSettings.upiDetectionTrigger ?? true
  );

  const checkStatus = useCallback(async () => {
    if (Platform.OS !== "android") {
      setNotifListenerStatus("disabled");
      return;
    }
    try {
      const isEnabled =
        await NativeModules.PocketflowQuickAdd?.isNotificationListenerEnabled();
      setNotifListenerStatus(isEnabled ? "enabled" : "disabled");
    } catch {
      setNotifListenerStatus("disabled");
    }
  }, []);

  useEffect(() => {
    void checkStatus();
    const sub = AppState.addEventListener("change", (nextState: AppStateStatus) => {
      if (nextState === "active") {
        void checkStatus();
      }
    });
    return () => sub.remove();
  }, [checkStatus]);

  const handleToggle = async (val: boolean) => {
    void Haptics.selectionAsync();
    setAutoTrackEnabled(val);
    await updateQuickAddSettings({ upiDetectionTrigger: val });
  };

  const handleOpenSettings = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (Platform.OS === "android") {
      try {
        await Linking.sendIntent(
          "android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS"
        );
        return;
      } catch {
        try {
          if (
            NativeModules.PocketflowQuickAdd?.openNotificationListenerSettings
          ) {
            await NativeModules.PocketflowQuickAdd.openNotificationListenerSettings();
            return;
          }
        } catch {
          // Fallback to app settings
        }
      }
    }
    try {
      await Linking.openSettings();
    } catch {
      // Fallback
    }
  };

  const isFullyActive = autoTrackEnabled && notifListenerStatus === "enabled";

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      {/* ── Apple-Style Minimal Navigation Bar ── */}
      <View style={[styles.navBar, { paddingTop: insets.top + spacing[2] }]}>
        <Pressable
          onPress={() => {
            void Haptics.selectionAsync();
            router.back();
          }}
          style={({ pressed }) => [
            styles.backBtn,
            { backgroundColor: colors.surfaceRecessed },
            pressed && { opacity: 0.7 },
          ]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Feather name="chevron-left" size={22} color={colors.fg} />
        </Pressable>

        <Text style={[styles.navTitle, { color: colors.fg }]}>
          Smart Auto-Track
        </Text>

        <View style={styles.navRightPlaceholder} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingBottom: Math.max(insets.bottom + 28, 48),
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── 1. Main Status & Toggle Card ── */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: isFullyActive ? `${colors.primary}30` : colors.border,
            },
          ]}
        >
          <View style={styles.toggleRow}>
            <View style={styles.toggleTextGroup}>
              <View style={styles.titleRow}>
                <Text style={[styles.cardTitle, { color: colors.fg }]}>
                  Smart Auto-Track
                </Text>
                {isFullyActive && (
                  <View
                    style={[
                      styles.activePulseBadge,
                      { backgroundColor: `${colors.primary}18` },
                    ]}
                  >
                    <View
                      style={[
                        styles.pulseDot,
                        { backgroundColor: colors.primary },
                      ]}
                    />
                    <Text
                      style={[styles.pulseText, { color: colors.primary }]}
                    >
                      Active
                    </Text>
                  </View>
                )}
              </View>
              <Text style={[styles.cardSubtitle, { color: colors.fgMuted }]}>
                {autoTrackEnabled
                  ? "Automatically detects expenses"
                  : "Automatic detection paused"}
              </Text>
            </View>

            <Switch
              value={autoTrackEnabled}
              onValueChange={(val) => void handleToggle(val)}
              trackColor={{
                false: isDark ? "#28302A" : "#E2E8F0",
                true: colors.primary,
              }}
              thumbColor={
                autoTrackEnabled
                  ? isDark
                    ? "#000000"
                    : "#FFFFFF"
                  : isDark
                    ? "#D1D5DB"
                    : "#FFFFFF"
              }
              ios_backgroundColor={isDark ? "#28302A" : "#E2E8F0"}
              style={styles.compactSwitch}
            />
          </View>
        </View>

        {/* ── 2. Enable Notification Access (Only shown when access is NOT enabled) ── */}
        {notifListenerStatus !== "enabled" && (
          <Pressable
            onPress={() => void handleOpenSettings()}
            style={({ pressed }) => [
              styles.card,
              styles.notifPromptCard,
              {
                backgroundColor: isDark
                  ? "rgba(245, 158, 11, 0.08)"
                  : "rgba(245, 158, 11, 0.08)",
                borderColor: isDark
                  ? "rgba(245, 158, 11, 0.25)"
                  : "rgba(245, 158, 11, 0.35)",
              },
              pressed && { opacity: 0.8 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Notification access to be enabled. Tap to open Settings."
          >
            <View
              style={[
                styles.iconBadge,
                {
                  backgroundColor: isDark
                    ? "rgba(245, 158, 11, 0.16)"
                    : "rgba(245, 158, 11, 0.12)",
                },
              ]}
            >
              <Feather name="bell-off" size={18} color="#F59E0B" />
            </View>

            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.rowTitle, { color: colors.fg }]}>
                Notification access to be enabled
              </Text>
              <Text style={[styles.rowSubtitle, { color: colors.fgMuted }]}>
                Tap to grant permission in Settings
              </Text>
            </View>

            <View
              style={[
                styles.enableButton,
                { backgroundColor: colors.primary },
              ]}
            >
              <Text
                style={[
                  styles.enableButtonText,
                  { color: isDark ? "#081206" : colors.onPrimary },
                ]}
              >
                Enable
              </Text>
            </View>
          </Pressable>
        )}

        {/* ── 3. Merchant Memory ── */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionHeaderText, { color: colors.fgSubtle }]}>
            MERCHANT MEMORY
          </Text>
        </View>

        <Pressable
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push("/merchant-rules" as never);
          }}
          style={({ pressed }) => [
            styles.card,
            styles.navCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
            pressed && { opacity: 0.8 },
          ]}
        >
          <View
            style={[
              styles.iconBadge,
              { backgroundColor: `${colors.primary}18` },
            ]}
          >
            <Feather name="bookmark" size={18} color={colors.primary} />
          </View>

          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[styles.cardTitle, { color: colors.fg }]}>
              Merchant Memory
            </Text>
            <Text style={[styles.cardSubtitle, { color: colors.fgMuted }]}>
              {merchantRules.length === 0
                ? "Auto-categorizes your recurring places"
                : `${merchantRules.length} learned merchant rule${merchantRules.length === 1 ? "" : "s"}`}
            </Text>
          </View>

          <View style={styles.rulesRight}>
            {merchantRules.length > 0 && (
              <View
                style={[
                  styles.countPill,
                  { backgroundColor: `${colors.primary}18` },
                ]}
              >
                <Text
                  style={[styles.countPillText, { color: colors.primary }]}
                >
                  {merchantRules.length}
                </Text>
              </View>
            )}
            <Feather name="chevron-right" size={18} color={colors.fgSubtle} />
          </View>
        </Pressable>

        {/* ── 4. Small "How It Works" ── */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionHeaderText, { color: colors.fgSubtle }]}>
            HOW IT WORKS
          </Text>
        </View>

        <View
          style={[
            styles.card,
            styles.howCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.stepItem}>
            <View
              style={[
                styles.stepNum,
                { backgroundColor: colors.surfaceRecessed },
              ]}
            >
              <Text style={[styles.stepNumText, { color: colors.fg }]}>1</Text>
            </View>
            <View style={styles.stepContent}>
              <Text style={[styles.stepTitle, { color: colors.fg }]}>
                Make a payment
              </Text>
              <Text style={[styles.stepDesc, { color: colors.fgMuted }]}>
                Pay with any UPI app or receive a bank SMS.
              </Text>
            </View>
          </View>

          <View
            style={[styles.stepDivider, { backgroundColor: colors.border }]}
          />

          <View style={styles.stepItem}>
            <View
              style={[
                styles.stepNum,
                { backgroundColor: colors.surfaceRecessed },
              ]}
            >
              <Text style={[styles.stepNumText, { color: colors.fg }]}>2</Text>
            </View>
            <View style={styles.stepContent}>
              <Text style={[styles.stepTitle, { color: colors.fg }]}>
                Instant on-device detection
              </Text>
              <Text style={[styles.stepDesc, { color: colors.fgMuted }]}>
                Amount and merchant are extracted locally.
              </Text>
            </View>
          </View>

          <View
            style={[styles.stepDivider, { backgroundColor: colors.border }]}
          />

          <View style={styles.stepItem}>
            <View
              style={[
                styles.stepNum,
                { backgroundColor: colors.surfaceRecessed },
              ]}
            >
              <Text style={[styles.stepNumText, { color: colors.fg }]}>3</Text>
            </View>
            <View style={styles.stepContent}>
              <Text style={[styles.stepTitle, { color: colors.fg }]}>
                Auto-categorized & saved
              </Text>
              <Text style={[styles.stepDesc, { color: colors.fgMuted }]}>
                Pre-fills Quick Add using Merchant Memory.
              </Text>
            </View>
          </View>
        </View>

        {/* ── 5. 100% On-Device Privacy Guarantee Callout ── */}
        <View
          style={[
            styles.privacyBox,
            {
              backgroundColor: isDark
                ? "rgba(183, 255, 99, 0.05)"
                : "rgba(16, 28, 61, 0.03)",
              borderColor: isDark
                ? "rgba(183, 255, 99, 0.14)"
                : colors.border,
            },
          ]}
        >
          <Feather
            name="lock"
            size={16}
            color={colors.primary}
            style={styles.privacyIcon}
          />
          <Text style={[styles.privacyBoxText, { color: colors.fgMuted }]}>
            100% on-device privacy. All that parsing and merchant memory run entirely on your phone. No transaction or SMS ever leaves your device.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  navBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing[4],
    paddingBottom: spacing[3],
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  navTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    letterSpacing: -0.2,
  },
  navRightPlaceholder: {
    width: 38,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing[4],
    paddingTop: spacing[2],
    gap: spacing[4],
  },
  card: {
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    overflow: "hidden",
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: spacing[4],
  },
  toggleTextGroup: {
    flex: 1,
    paddingRight: spacing[3],
    gap: 3,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cardTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    letterSpacing: -0.2,
  },
  cardSubtitle: {
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  activePulseBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  pulseText: {
    fontSize: 11,
    fontWeight: fontWeight.semibold,
    letterSpacing: 0.2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: spacing[4],
  },
  notifPromptCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing[4],
    gap: spacing[3],
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing[4],
    gap: spacing[3],
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  rowTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  rowSubtitle: {
    fontSize: fontSize.xs,
    lineHeight: 17,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  statusBadgeText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  enableButton: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  enableButtonText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  sectionHeader: {
    paddingHorizontal: spacing[1],
    paddingTop: spacing[1],
  },
  sectionHeaderText: {
    fontSize: 11,
    fontWeight: fontWeight.semibold,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  navCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing[4],
    gap: spacing[3],
  },
  rulesRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  countPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  countPillText: {
    fontSize: 12,
    fontWeight: fontWeight.bold,
  },
  howCard: {
    padding: spacing[4],
    gap: spacing[3],
  },
  stepItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing[3],
  },
  stepNum: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  stepNumText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  stepContent: {
    flex: 1,
    gap: 2,
  },
  stepTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  stepDesc: {
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  stepDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 38,
  },
  privacyBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: spacing[4],
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: spacing[3],
    marginTop: spacing[1],
  },
  privacyIcon: {
    marginTop: 2,
  },
  privacyBoxText: {
    flex: 1,
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  compactSwitch: {
    transform: [{ scaleX: 0.9 }, { scaleY: 0.9 }],
  },
});
