import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import React, { useState, useEffect, useCallback, useRef } from "react";
import { useVideoPlayer, VideoView } from "expo-video";
import { AccessibilityDisclosureModal } from "@/components/AccessibilityDisclosureModal";
import {
  Alert,
  AppState,
  AppStateStatus,
  Dimensions,
  Linking,
  Modal,
  NativeModules,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Card } from "@/components/ui/Card";
import { ListItem } from "@/components/ui/ListItem";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Toggle } from "@/components/ui/Toggle";
import { BankLogo, BottomSheetModal, CategoryVisual } from "@/components/ui";
import { radius, spacing } from "@/constants/tokens";
import {
  useFinance,
  type Account,
  type Category,
} from "@/context/FinanceContext";
import { useColors } from "@/hooks/useColors";

const CONSENT_STORAGE_KEY = "@pocketflow/accessibility_consent_granted";

export default function QuickAddSettingsScreen() {
  const params = useLocalSearchParams<{ focus?: string }>();
  const scrollRef = useRef<ScrollView>(null);
  const { quickAddSettings, updateQuickAddSettings, accounts, categories } =
    useFinance();
  const colors = useColors();
  const insets = useSafeAreaInsets();

  // Local state for toggles and settings
  // Local state for triggers and settings
  const [volumeDownTrigger, setVolumeDownTrigger] = useState(
    quickAddSettings.volumeDownTrigger,
  );
  const [homeShortcutTrigger, setHomeShortcutTrigger] = useState(
    quickAddSettings.homeShortcutTrigger ?? true,
  );
  const [quickSettingsTrigger, setQuickSettingsTrigger] = useState(
    quickAddSettings.quickSettingsTrigger ?? true,
  );
  const [lockScreenTrigger, setLockScreenTrigger] = useState(
    quickAddSettings.lockScreenTrigger,
  );
  const [upiDetectionTrigger, setUpiDetectionTrigger] = useState(
    quickAddSettings.upiDetectionTrigger ?? true,
  );
  const [defaultAccountId, setDefaultAccountId] = useState(
    quickAddSettings.defaultAccountId ||
      accounts.find((a) => a.isDefault)?.id ||
      accounts[0]?.id ||
      "",
  );
  const [defaultCategoryId, setDefaultCategoryId] = useState<string | null>(
    quickAddSettings.defaultCategoryId,
  );

  // Accessibility Service runtime status & consent
  const [serviceStatus, setServiceStatus] = useState<
    "enabled" | "disabled" | "checking"
  >("checking");
  const [notifListenerStatus, setNotifListenerStatus] = useState<
    "enabled" | "disabled" | "checking"
  >("checking");
  const [disclosureModalVisible, setDisclosureModalVisible] = useState(false);
  const [hasConsented, setHasConsented] = useState(false);

  // Modals for selection
  const [accountModalVisible, setAccountModalVisible] = useState(false);
  const [categoryModalVisible, setCategoryModalVisible] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Demo video player for Accessibility Quick Add setup
  const { width: screenWidth } = Dimensions.get("window");
  const videoWidth = Math.min(screenWidth - 64, 270);
  const videoHeight = Math.min(videoWidth * (16 / 9), 390);

  const [isPlaying, setIsPlaying] = useState(true);
  const [videoError, setVideoError] = useState(false);
  const videoViewRef = useRef<VideoView>(null);

  const videoSource = require("@/assets/tut-vid/quick_add_tutorial.mp4");
  const player = useVideoPlayer(videoSource, (p) => {
    p.loop = true;
    p.muted = true;
    try {
      p.play();
    } catch {
      // autoplay handled safely
    }
  });

  useEffect(() => {
    if (!player) return;
    const sub = player.addListener("playingChange", ({ isPlaying: playing }) => {
      setIsPlaying(playing);
    });
    return () => {
      sub.remove();
    };
  }, [player]);

  const togglePlayback = () => {
    void Haptics.selectionAsync();
    if (!player) return;
    try {
      if (isPlaying) {
        player.pause();
      } else {
        player.play();
      }
    } catch {
      // fallback
    }
  };

  const checkServiceEnabled = useCallback(async () => {
    if (Platform.OS !== "android") {
      setServiceStatus("disabled");
      return;
    }
    try {
      const isEnabled =
        await NativeModules.PocketflowQuickAdd?.isAccessibilityServiceEnabled();
      setServiceStatus(isEnabled ? "enabled" : "disabled");
    } catch {
      setServiceStatus("disabled");
    }
  }, []);

  const checkNotifListenerEnabled = useCallback(async () => {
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
    // Read saved consent
    void AsyncStorage.getItem(CONSENT_STORAGE_KEY).then((val) => {
      setHasConsented(val === "true");
    });

    // Check service enablement
    void checkServiceEnabled();
    void checkNotifListenerEnabled();

    // Re-check service status when returning from Android Settings
    const subscription = AppState.addEventListener(
      "change",
      (nextAppState: AppStateStatus) => {
        if (nextAppState === "active") {
          void checkServiceEnabled();
          void checkNotifListenerEnabled();
        }
      },
    );

    if (params.focus === "upi") {
      setTimeout(() => {
        scrollRef.current?.scrollTo({ y: 320, animated: true });
      }, 350);
    }

    return () => {
      subscription.remove();
    };
  }, [checkServiceEnabled, checkNotifListenerEnabled, params.focus]);

  const selectedAccount =
    accounts.find((a) => a.id === defaultAccountId) ||
    accounts.find((a) => a.isDefault) ||
    accounts[0];
  const selectedCategory = defaultCategoryId
    ? categories.find((c) => c.id === defaultCategoryId)
    : null;

  const openSystemAccessibilitySettings = () => {
    if (NativeModules.PocketflowQuickAdd?.openAccessibilitySettings) {
      void NativeModules.PocketflowQuickAdd.openAccessibilitySettings().catch(
        () => {
          void Linking.sendIntent(
            "android.settings.ACCESSIBILITY_SETTINGS",
          ).catch(() => {
            void Linking.openSettings();
          });
        },
      );
    } else {
      void Linking.sendIntent("android.settings.ACCESSIBILITY_SETTINGS").catch(
        () => {
          void Linking.openSettings();
        },
      );
    }
  };

  const handleVolumeDownToggle = async (enabled: boolean) => {
    if (enabled && Platform.OS === "android") {
      if (!hasConsented || serviceStatus !== "enabled") {
        setDisclosureModalVisible(true);
        return;
      }
    }
    setVolumeDownTrigger(enabled);
    void Haptics.selectionAsync();
    await updateQuickAddSettings({ volumeDownTrigger: enabled });
  };

  const handleDisclosureAgree = async () => {
    setDisclosureModalVisible(false);
    setHasConsented(true);
    setVolumeDownTrigger(true);
    await AsyncStorage.setItem(CONSENT_STORAGE_KEY, "true");
    await updateQuickAddSettings({ volumeDownTrigger: true });
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    openSystemAccessibilitySettings();
  };

  const handleDisclosureDecline = () => {
    setDisclosureModalVisible(false);
    setVolumeDownTrigger(false);
  };

  const handleOpenAccessibilityPress = () => {
    if (!hasConsented) {
      setDisclosureModalVisible(true);
    } else {
      openSystemAccessibilitySettings();
    }
  };

  const handleHomeShortcutToggle = async (enabled: boolean) => {
    setHomeShortcutTrigger(enabled);
    void Haptics.selectionAsync();
    await updateQuickAddSettings({ homeShortcutTrigger: enabled });
  };

  const handleQuickSettingsToggle = async (enabled: boolean) => {
    setQuickSettingsTrigger(enabled);
    void Haptics.selectionAsync();
    await updateQuickAddSettings({ quickSettingsTrigger: enabled });
  };

  const handleLockScreenToggle = async (enabled: boolean) => {
    setLockScreenTrigger(enabled);
    void Haptics.selectionAsync();
    await updateQuickAddSettings({ lockScreenTrigger: enabled });
    if (enabled && Platform.OS === "android") {
      Alert.alert(
        "Lock Screen Permission",
        "On custom Android skins (MIUI, HyperOS, ColorOS, OneUI), make sure to enable 'Show on Lock Screen' in Android Settings > Apps > Zeno > Other Permissions.",
        [
          {
            text: "Open App Settings",
            onPress: () => {
              void Linking.openSettings();
            },
          },
        ],
      );
    }
  };

  const openSystemNotificationListenerSettings = () => {
    if (NativeModules.PocketflowQuickAdd?.openNotificationListenerSettings) {
      void NativeModules.PocketflowQuickAdd.openNotificationListenerSettings().catch(
        () => {
          void Linking.sendIntent(
            "android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS",
          ).catch(() => {
            void Linking.openSettings();
          });
        },
      );
    } else {
      void Linking.sendIntent(
        "android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS",
      ).catch(() => {
        void Linking.openSettings();
      });
    }
  };

  const openSystemAppDetailsSettings = () => {
    if (NativeModules.PocketflowQuickAdd?.openAppDetailsSettings) {
      void NativeModules.PocketflowQuickAdd.openAppDetailsSettings().catch(
        () => {
          void Linking.openSettings();
        },
      );
    } else {
      void Linking.openSettings();
    }
  };

  const handleTestPopup = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (NativeModules.PocketflowQuickAdd?.openQuickAddForDetectedPayment) {
      void NativeModules.PocketflowQuickAdd.openQuickAddForDetectedPayment(
        "150.00",
        "Google Pay",
        "UPI-TEST-102938",
      ).catch(() => {
        Alert.alert("Error", "Could not trigger Quick Add category popup.");
      });
    }
  };

  const handleUpiDetectionToggle = async (enabled: boolean) => {
    setUpiDetectionTrigger(enabled);
    void Haptics.selectionAsync();
    await updateQuickAddSettings({ upiDetectionTrigger: enabled });

    if (
      enabled &&
      Platform.OS === "android" &&
      notifListenerStatus !== "enabled"
    ) {
      Alert.alert(
        "Notification Access Required",
        "Zeno parses payment notifications 100% on-device to detect outgoing UPI expenses without external servers or SMS access. Please grant Notification Access in Android Settings.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Open Settings",
            onPress: openSystemNotificationListenerSettings,
          },
        ],
      );
    }
  };

  const handleSave = async () => {
    await updateQuickAddSettings({
      volumeDownTrigger,
      homeShortcutTrigger,
      quickSettingsTrigger,
      lockScreenTrigger,
      upiDetectionTrigger,
      defaultAccountId,
      defaultCategoryId,
    });
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSavedSuccess(true);
    setTimeout(() => {
      router.back();
    }, 400);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + spacing[4] }]}>
        <Pressable
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: colors.surface }]}
        >
          <Feather name="arrow-left" size={20} color={colors.fg} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.fg }]}>
          Quick Add
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 100 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Banner */}
        <View style={[styles.heroCard, { backgroundColor: colors.surface }]}>
          <View
            style={[
              styles.heroIconBadge,
              { backgroundColor: `${colors.primary}20` },
            ]}
          >
            <Feather name="zap" size={24} color={colors.primary} />
          </View>
          <View style={styles.heroTextContainer}>
            <Text style={[styles.heroTitle, { color: colors.fg }]}>
              Instant Expense Logging
            </Text>
            <Text style={[styles.heroSubtitle, { color: colors.fgMuted }]}>
              Double-press Volume Down to summon the Zeno HUD from anywhere
              without opening the app.
            </Text>
          </View>
        </View>

        {/* Triggers Section */}
        <SectionHeader title="Triggers & Launchers" />
        <Card style={styles.card}>
          {/* 1. 2x Volume Down */}
          <ListItem
            title="🔊 2× Volume Down"
            subtitle={
              serviceStatus === "enabled"
                ? "Status: Active • Double-press from anywhere"
                : "Status: Not active in Android Settings • Tap setup below"
            }
            trailing={
              <Toggle
                value={volumeDownTrigger}
                onValueChange={handleVolumeDownToggle}
              />
            }
          />

          <View style={[styles.divider, { backgroundColor: colors.divider }]} />

          {/* 2. Lock Screen */}
          {/* 2. Quick Settings Tile */}
          <ListItem
            title="⚡ Quick Settings Tile"
            subtitle="Add tile to notification shade for 1-tap logging"
            trailing={
              <Toggle
                value={quickSettingsTrigger}
                onValueChange={handleQuickSettingsToggle}
              />
            }
          />

          <View style={[styles.divider, { backgroundColor: colors.divider }]} />

          {/* 3. Home Launcher Shortcut */}
          <ListItem
            title="🚀 Home Screen Shortcut"
            subtitle="Long-press app icon to quickly record an expense"
            trailing={
              <Toggle
                value={homeShortcutTrigger}
                onValueChange={handleHomeShortcutToggle}
              />
            }
          />

          <View style={[styles.divider, { backgroundColor: colors.divider }]} />

          {/* 4. Lock Screen */}
          <ListItem
            title="🔔 Lock Screen"
            subtitle="Show HUD directly over lock screen without unlocking"
            trailing={
              <Toggle
                value={lockScreenTrigger}
                onValueChange={handleLockScreenToggle}
              />
            }
          />
        </Card>

        {/* Quick Add Defaults */}
        <SectionHeader title="Quick Add Defaults" />
        <Card style={styles.card}>
          <ListItem
            title="Default Account"
            subtitle={selectedAccount ? selectedAccount.name : "Select account"}
            onPress={() => setAccountModalVisible(true)}
          />
          <View style={[styles.divider, { backgroundColor: colors.divider }]} />
          <ListItem
            title="Category"
            subtitle={
              selectedCategory ? selectedCategory.name : "Ask Every Time"
            }
            onPress={() => setCategoryModalVisible(true)}
          />
        </Card>

        {/* Accessibility Setup Section */}
        <SectionHeader title="Accessibility Setup" />
        <View
          style={[
            styles.visualGuideCard,
            {
              backgroundColor: colors.surface,
              borderColor: `${colors.primary}35`,
            },
          ]}
        >
          {/* Quick Add Demo Video from Onboarding */}
          <View
            style={[
              styles.videoFrameContainer,
              {
                width: videoWidth,
                height: videoHeight,
                backgroundColor: colors.isDark ? "#0A0D0B" : "#0A0F1D",
                borderColor: colors.isDark
                  ? "rgba(61, 220, 151, 0.30)"
                  : "rgba(16, 28, 61, 0.18)",
              },
            ]}
          >
            {!videoError ? (
              <VideoView
                ref={videoViewRef}
                style={styles.videoPlayerElement}
                player={player}
                allowsPictureInPicture={true}
                startsPictureInPictureAutomatically={false}
                contentFit="contain"
                nativeControls={false}
              />
            ) : (
              <View style={styles.fallbackPlayerCard}>
                <Feather
                  name="video"
                  size={36}
                  color={colors.primary}
                  style={{ marginBottom: 10 }}
                />
                <Text
                  style={[
                    styles.fallbackTitle,
                    { color: colors.isDark ? "#FFFFFF" : "#101C3D" },
                  ]}
                >
                  Quick Add Demo
                </Text>
                <Text
                  style={[
                    styles.fallbackSub,
                    { color: colors.fgMuted },
                  ]}
                >
                  Double-press Volume Down to capture an expense instantly.
                </Text>
              </View>
            )}

            {/* Floating Play/Pause Control Overlay */}
            <Pressable
              onPress={togglePlayback}
              style={({ pressed }) => [
                styles.floatingPlayToggle,
                {
                  backgroundColor: colors.isDark
                    ? "rgba(0, 0, 0, 0.55)"
                    : "rgba(16, 28, 61, 0.65)",
                },
                pressed && { opacity: 0.8 },
              ]}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={isPlaying ? "Pause video" : "Play video"}
            >
              <Feather
                name={isPlaying ? "pause" : "play"}
                size={16}
                color="#FFFFFF"
              />
            </Pressable>
          </View>

          {/* Primary Action Button (Below Video & Compact) */}
          <Pressable
            style={[styles.guideActionBtn, { backgroundColor: colors.primary }]}
            onPress={handleOpenAccessibilityPress}
          >
            <Feather name="external-link" size={14} color={colors.onPrimary} />
            <Text
              style={[styles.guideActionBtnText, { color: colors.onPrimary }]}
            >
              Open Android Accessibility Settings
            </Text>
          </Pressable>
        </View>

        {/* Save Button */}
        <Pressable
          onPress={() => void handleSave()}
          style={[styles.saveButton, { backgroundColor: colors.primary }]}
        >
          <Text style={[styles.saveButtonText, { color: colors.onPrimary }]}>
            {savedSuccess ? "Saved" : "Save"}
          </Text>
          <Feather
            name={savedSuccess ? "check" : "check-circle"}
            size={18}
            color={colors.onPrimary}
          />
        </Pressable>
      </ScrollView>

      {/* Account Picker Modal */}
      <BottomSheetModal
        visible={accountModalVisible}
        onClose={() => setAccountModalVisible(false)}
        backdropColor="rgba(0, 0, 0, 0.55)"
        sheetStyle={[
          styles.pickerModal,
          {
            backgroundColor: colors.surface,
            paddingBottom: Math.max(insets.bottom + 16, 24),
          },
        ]}
      >
            <View
              style={[styles.handle, { backgroundColor: colors.fgSubtle }]}
            />
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.fg }]}>
                Select Default Account
              </Text>
              <Pressable onPress={() => setAccountModalVisible(false)}>
                <Feather name="x" size={20} color={colors.fgMuted} />
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 300 }}>
              {accounts.map((account) => {
                const isSelected = account.id === defaultAccountId;
                return (
                  <Pressable
                    key={account.id}
                    onPress={() => {
                      setDefaultAccountId(account.id);
                      setAccountModalVisible(false);
                    }}
                    style={[
                      styles.modalOption,
                      isSelected && { backgroundColor: `${colors.primary}15` },
                    ]}
                  >
                    <BankLogo
                      accountName={account.name}
                      accountType={account.type}
                      size="small"
                    />
                    <View style={styles.modalOptionTextContainer}>
                      <Text
                        style={[
                          styles.modalOptionTitle,
                          { color: isSelected ? colors.primary : colors.fg },
                        ]}
                      >
                        {account.name}
                      </Text>
                      <Text
                        style={[
                          styles.modalOptionSubtitle,
                          { color: colors.fgMuted },
                        ]}
                      >
                        {account.type}
                      </Text>
                    </View>
                    {isSelected && (
                      <Feather name="check" size={18} color={colors.primary} />
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>
      </BottomSheetModal>

      {/* Category Picker Modal */}
      <BottomSheetModal
        visible={categoryModalVisible}
        onClose={() => setCategoryModalVisible(false)}
        backdropColor="rgba(0, 0, 0, 0.55)"
        sheetStyle={[
          styles.pickerModal,
          {
            backgroundColor: colors.surface,
            paddingBottom: Math.max(insets.bottom + 16, 24),
          },
        ]}
      >
            <View
              style={[styles.handle, { backgroundColor: colors.fgSubtle }]}
            />
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.fg }]}>
                Select Category
              </Text>
              <Pressable onPress={() => setCategoryModalVisible(false)}>
                <Feather name="x" size={20} color={colors.fgMuted} />
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 360 }}>
              {/* Ask every time option */}
              <Pressable
                onPress={() => {
                  setDefaultCategoryId(null);
                  setCategoryModalVisible(false);
                }}
                style={[
                  styles.modalOption,
                  defaultCategoryId === null && {
                    backgroundColor: `${colors.primary}15`,
                  },
                ]}
              >
                <View style={styles.modalOptionTextContainer}>
                  <Text
                    style={[
                      styles.modalOptionTitle,
                      {
                        color:
                          defaultCategoryId === null
                            ? colors.primary
                            : colors.fg,
                      },
                    ]}
                  >
                    Ask Every Time
                  </Text>
                  <Text
                    style={[
                      styles.modalOptionSubtitle,
                      { color: colors.fgMuted },
                    ]}
                  >
                    Shows category pills on every Quick Add
                  </Text>
                </View>
                {defaultCategoryId === null && (
                  <Feather name="check" size={18} color={colors.primary} />
                )}
              </Pressable>

              <View
                style={[
                  styles.divider,
                  { backgroundColor: colors.divider, marginVertical: 4 },
                ]}
              />

              {/* Individual categories */}
              {categories
                .filter(
                  (c) => c.type === "expense" || c.type === "both" || !c.type,
                )
                .map((cat) => {
                  const isSelected = cat.id === defaultCategoryId;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => {
                        setDefaultCategoryId(cat.id);
                        setCategoryModalVisible(false);
                      }}
                      style={[
                        styles.modalOption,
                        isSelected && {
                          backgroundColor: `${colors.primary}15`,
                        },
                      ]}
                    >
                      <CategoryVisual
                        categoryName={cat.name}
                        iconName={cat.icon}
                        size="small"
                      />
                      <View style={styles.modalOptionTextContainer}>
                        <Text
                          style={[
                            styles.modalOptionTitle,
                            { color: isSelected ? colors.primary : colors.fg },
                          ]}
                        >
                          {cat.name}
                        </Text>
                      </View>
                      {isSelected && (
                        <Feather
                          name="check"
                          size={18}
                          color={colors.primary}
                        />
                      )}
                    </Pressable>
                  );
                })}
            </ScrollView>
      </BottomSheetModal>

      {/* Prominent Accessibility Disclosure Modal */}
      <AccessibilityDisclosureModal
        visible={disclosureModalVisible}
        onAgree={handleDisclosureAgree}
        onDecline={handleDisclosureDecline}
      />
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
    fontSize: 18,
    fontWeight: "700",
  },
  content: {
    paddingHorizontal: spacing[4],
    paddingTop: spacing[2],
  },
  heroCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing[4],
    borderRadius: radius.xl,
    marginBottom: spacing[4],
    gap: spacing[3],
  },
  heroIconBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  heroTextContainer: {
    flex: 1,
  },
  heroTitle: {
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 2,
  },
  heroSubtitle: {
    fontSize: 12,
    lineHeight: 16,
  },
  card: {
    overflow: "hidden",
    marginBottom: spacing[4],
  },
  divider: {
    height: 1,
    marginHorizontal: spacing[4],
  },
  visualGuideCard: {
    borderRadius: radius.xl,
    padding: spacing[4],
    borderWidth: 1,
    marginBottom: spacing[4],
    gap: spacing[3],
  },
  guideActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[2],
    height: 38,
    paddingHorizontal: spacing[4],
    borderRadius: radius.full,
    alignSelf: "center",
    marginTop: spacing[2],
  },
  guideActionBtnText: {
    fontSize: 13,
    fontWeight: "600",
  },
  videoFrameContainer: {
    borderRadius: radius.xl,
    overflow: "hidden",
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    marginTop: spacing[2],
    position: "relative",
  },
  videoPlayerElement: {
    width: "100%",
    height: "100%",
  },
  floatingPlayToggle: {
    position: "absolute",
    bottom: spacing[3],
    right: spacing[3],
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
  },
  fallbackPlayerCard: {
    alignItems: "center",
    justifyContent: "center",
    padding: spacing[4],
  },
  fallbackTitle: {
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 4,
  },
  fallbackSub: {
    fontSize: 12,
    textAlign: "center",
  },
  saveButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[2],
    height: 52,
    borderRadius: radius.lg,
    marginTop: spacing[2],
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: "700",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  pickerModal: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing[4],
    paddingBottom: spacing[6],
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: spacing[3],
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing[3],
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  modalOption: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: radius.md,
  },
  modalOptionTextContainer: {
    flex: 1,
    marginLeft: spacing[2],
  },
  modalOptionTitle: {
    fontSize: 15,
    fontWeight: "600",
  },
  modalOptionSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  catIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  disclosureBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing[4],
  },
  disclosureCard: {
    width: "100%",
    maxWidth: 380,
    borderRadius: radius.xl,
    padding: spacing[5],
    borderWidth: 1,
    alignItems: "center",
  },
  disclosureIconBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing[3],
  },
  disclosureTitle: {
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: spacing[3],
  },
  disclosureBody: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
    marginBottom: spacing[5],
  },
  disclosureActions: {
    width: "100%",
    gap: spacing[2],
  },
  disclosurePrimaryBtn: {
    height: 48,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  disclosurePrimaryBtnText: {
    fontSize: 15,
    fontWeight: "700",
  },
  disclosureSecondaryBtn: {
    height: 44,
    borderRadius: radius.lg,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  disclosureSecondaryBtnText: {
    fontSize: 14,
    fontWeight: "600",
  },
});
