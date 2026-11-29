import React, { useEffect, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useColors } from "@/hooks/useColors";
import { fontSize, fontWeight, radius, spacing } from "@/constants/tokens";
import { useFinance } from "@/context/FinanceContext";
import { BiometricAvailability, BiometricService } from "@/services/biometricService";

export default function SecurityPrivacyScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { settings, updateSettings } = useFinance();

  const [availability, setAvailability] = useState<BiometricAvailability | null>(null);
  const [loadingToggle, setLoadingToggle] = useState<string | null>(null);

  // App Lock and Balance Lock values from settings
  const appLockEnabled = Boolean(settings.biometricAppLockEnabled);
  const balanceLockEnabled = Boolean(settings.biometricBalanceLockEnabled);

  useEffect(() => {
    void BiometricService.checkBiometricAvailability().then(setAvailability);
  }, []);

  const handleToggleAppLock = async (targetValue: boolean) => {
    if (loadingToggle) return;
    setLoadingToggle("appLock");
    void Haptics.selectionAsync();

    try {
      if (targetValue) {
        // Turning ON: Check availability first
        const check = await BiometricService.checkBiometricAvailability();
        setAvailability(check);

        if (!check.canAuthenticate) {
          Alert.alert(
            "Biometrics Not Available",
            check.errorReason || "Please set up biometrics in your device settings first.",
            [
              { text: "Cancel", style: "cancel" },
              { text: "Open Settings", onPress: () => void BiometricService.openSecuritySettings() },
            ],
          );
          return;
        }

        // Authenticate before enabling
        const auth = await BiometricService.authenticateAsync({
          promptMessage: "Enable Zeno App Lock",
        });

        if (auth.success) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          await updateSettings({ biometricAppLockEnabled: true });
        } else if (!auth.cancelled) {
          Alert.alert("Authentication Failed", auth.error || "Could not verify biometrics.");
        }
      } else {
        // Turning OFF: Must authenticate to prevent unauthorized disable
        const auth = await BiometricService.authenticateAsync({
          promptMessage: "Authenticate to disable App Lock",
        });

        if (auth.success) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          await updateSettings({ biometricAppLockEnabled: false });
        } else if (!auth.cancelled) {
          Alert.alert("Authentication Required", "App Lock remains enabled.");
        }
      }
    } catch {
      Alert.alert("Error", "An unexpected error occurred while toggling App Lock.");
    } finally {
      setLoadingToggle(null);
    }
  };

  const handleToggleBalanceLock = async (targetValue: boolean) => {
    if (loadingToggle) return;
    setLoadingToggle("balanceLock");
    void Haptics.selectionAsync();

    try {
      if (targetValue) {
        // Turning ON: Check availability first
        const check = await BiometricService.checkBiometricAvailability();
        setAvailability(check);

        if (!check.canAuthenticate) {
          Alert.alert(
            "Biometrics Not Available",
            check.errorReason || "Please set up biometrics in your device settings first.",
            [
              { text: "Cancel", style: "cancel" },
              { text: "Open Settings", onPress: () => void BiometricService.openSecuritySettings() },
            ],
          );
          return;
        }

        // Authenticate before enabling
        const auth = await BiometricService.authenticateAsync({
          promptMessage: "Enable Balance Protection",
        });

        if (auth.success) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          await updateSettings({ biometricBalanceLockEnabled: true });
        } else if (!auth.cancelled) {
          Alert.alert("Authentication Failed", auth.error || "Could not verify biometrics.");
        }
      } else {
        // Turning OFF: Must authenticate to prevent unauthorized disable
        const auth = await BiometricService.authenticateAsync({
          promptMessage: "Authenticate to disable Balance Protection",
        });

        if (auth.success) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          await updateSettings({ biometricBalanceLockEnabled: false });
        } else if (!auth.cancelled) {
          Alert.alert("Authentication Required", "Balance Protection remains enabled.");
        }
      }
    } catch {
      Alert.alert("Error", "An unexpected error occurred while toggling Balance Protection.");
    } finally {
      setLoadingToggle(null);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + spacing[3] }]}>
        <Pressable
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: colors.surface }]}
          hitSlop={8}
          accessibilityLabel="Go back"
        >
          <Feather name="arrow-left" size={20} color={colors.fg} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.fg }]}>
          Security & Privacy
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing[4],
          paddingTop: spacing[3],
          paddingBottom: insets.bottom + spacing[8],
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Introduction */}
        <View style={[styles.heroCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View
            style={[
              styles.heroIconCircle,
              { backgroundColor: `${colors.primary}18` },
            ]}
          >
            <Feather name="shield" size={28} color={colors.primary} />
          </View>
          <Text style={[styles.heroHeading, { color: colors.fg }]}>
            Your money. Your privacy.
          </Text>
          <Text style={[styles.heroSubtitle, { color: colors.fgMuted }]}>
            Keep your financial information protected with your device's biometrics.
          </Text>
        </View>

        {/* Section 1: App Security */}
        <View style={styles.section}>
          <Text style={[styles.sectionHeading, { color: colors.fgSubtle }]}>
            APP SECURITY
          </Text>
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.settingRow}>
              <View style={[styles.settingIconWrap, { backgroundColor: colors.surfaceRecessed }]}>
                <Feather name="lock" size={18} color={colors.primary} />
              </View>
              <View style={styles.settingTextWrap}>
                <Text style={[styles.settingTitle, { color: colors.fg }]}>
                  Biometric App Lock
                </Text>
                <Text style={[styles.settingDescription, { color: colors.fgMuted }]}>
                  Require biometric authentication when opening Zeno.
                </Text>
              </View>
              <Switch
                value={appLockEnabled}
                onValueChange={handleToggleAppLock}
                disabled={loadingToggle !== null}
                trackColor={{ false: colors.surfaceRecessed, true: colors.primary }}
                thumbColor={Platform.OS === "android" ? (appLockEnabled ? colors.onPrimary : "#f4f3f4") : undefined}
              />
            </View>
          </View>
        </View>

        {/* Section 2: Balance Privacy */}
        <View style={styles.section}>
          <Text style={[styles.sectionHeading, { color: colors.fgSubtle }]}>
            BALANCE PRIVACY
          </Text>
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.settingRow}>
              <View style={[styles.settingIconWrap, { backgroundColor: colors.surfaceRecessed }]}>
                <Feather name="eye-off" size={18} color={colors.primary} />
              </View>
              <View style={styles.settingTextWrap}>
                <Text style={[styles.settingTitle, { color: colors.fg }]}>
                  Protect Balances
                </Text>
                <Text style={[styles.settingDescription, { color: colors.fgMuted }]}>
                  Require biometric authentication before revealing your Total Balance and My Wallet balances.
                </Text>
              </View>
              <Switch
                value={balanceLockEnabled}
                onValueChange={handleToggleBalanceLock}
                disabled={loadingToggle !== null}
                trackColor={{ false: colors.surfaceRecessed, true: colors.primary }}
                thumbColor={Platform.OS === "android" ? (balanceLockEnabled ? colors.onPrimary : "#f4f3f4") : undefined}
              />
            </View>
          </View>
        </View>

        {/* Device Biometrics Info Badge */}
        <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.infoHeaderRow}>
            <Feather name="cpu" size={16} color={colors.fgSubtle} />
            <Text style={[styles.infoCardTitle, { color: colors.fgMuted }]}>
              Device Biometric Status
            </Text>
          </View>
          <View style={styles.infoDetailsRow}>
            <Text style={[styles.infoLabel, { color: colors.fgSubtle }]}>Hardware Support:</Text>
            <Text style={[styles.infoValue, { color: availability?.available ? colors.primary : colors.fgMuted }]}>
              {availability?.available ? "Available" : "Not Detected"}
            </Text>
          </View>
          <View style={styles.infoDetailsRow}>
            <Text style={[styles.infoLabel, { color: colors.fgSubtle }]}>Enrolled Method:</Text>
            <Text style={[styles.infoValue, { color: availability?.enrolled ? colors.fg : colors.fgMuted }]}>
              {availability?.enrolled ? availability.biometricLabel : "Not Enrolled"}
            </Text>
          </View>

          {availability && !availability.enrolled && availability.available && (
            <Pressable
              onPress={() => void BiometricService.openSecuritySettings()}
              style={[styles.openSettingsBtn, { backgroundColor: `${colors.primary}18`, borderColor: colors.primary }]}
            >
              <Feather name="settings" size={14} color={colors.primary} />
              <Text style={[styles.openSettingsBtnText, { color: colors.primary }]}>
                Open Device Settings to Enroll
              </Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing[4],
    paddingBottom: spacing[3],
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
  },
  heroCard: {
    padding: spacing[5],
    borderRadius: radius.xl,
    borderWidth: 1,
    alignItems: "center",
    marginBottom: spacing[6],
  },
  heroIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing[3],
  },
  heroHeading: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    textAlign: "center",
    marginBottom: spacing[1],
  },
  heroSubtitle: {
    fontSize: fontSize.sm,
    textAlign: "center",
    maxWidth: 290,
    lineHeight: 20,
  },
  section: {
    marginBottom: spacing[5],
  },
  sectionHeading: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    letterSpacing: 1,
    marginBottom: spacing[2],
    paddingHorizontal: spacing[1],
  },
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    overflow: "hidden",
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing[4],
    gap: spacing[3],
  },
  settingIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  settingTextWrap: {
    flex: 1,
    paddingRight: spacing[2],
  },
  settingTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    marginBottom: 2,
  },
  settingDescription: {
    fontSize: fontSize.xs,
    lineHeight: 16,
  },
  infoCard: {
    padding: spacing[4],
    borderRadius: radius.xl,
    borderWidth: 1,
    marginTop: spacing[2],
  },
  infoHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
    marginBottom: spacing[3],
  },
  infoCardTitle: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  infoDetailsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 4,
  },
  infoLabel: {
    fontSize: fontSize.xs,
  },
  infoValue: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  openSettingsBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[2],
    paddingVertical: spacing[2],
    paddingHorizontal: spacing[3],
    borderRadius: radius.md,
    borderWidth: 1,
    marginTop: spacing[3],
  },
  openSettingsBtnText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
});
