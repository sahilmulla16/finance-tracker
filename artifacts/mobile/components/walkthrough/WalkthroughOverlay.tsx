import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { router, useSegments } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  useWalkthrough,
  type SpotlightRect,
} from "@/context/WalkthroughContext";
import { useFinance } from "@/context/FinanceContext";
import { MascotGuide, MascotType } from "@/components/MascotGuide";
import { preloadMascots } from "@/utils/mascotPreloader";
import { radius, spacing } from "@/constants/tokens";
import { useColors } from "@/hooks/useColors";
import { triggerQuickAdd } from "@/utils/quickAddEvent";
import { haptics } from "@/utils/haptics";

const SPOTLIGHT_PAD = 6;

export function WalkthroughOverlay() {
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const segments = useSegments();
  const colors = useColors();
  const isDark = colors.isDark;

  const { celebrationExpense, merchantMemoryPrompt } = useFinance();
  const {
    isActive,
    currentStep,
    targetRects,
    isQuickAddOpen,
    goToStep,
    skipWalkthrough,
    completeWalkthrough,
    hasExistingAccounts,
  } = useWalkthrough();

  const overlayRef = useRef<View>(null);
  const [overlayOffset, setOverlayOffset] = useState({ x: 0, y: 0 });
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const measureOverlay = useCallback(() => {
    overlayRef.current?.measureInWindow((x, y) => {
      setOverlayOffset((prev) =>
        Math.abs(prev.x - x) < 1 && Math.abs(prev.y - y) < 1
          ? prev
          : { x, y },
      );
    });
  }, []);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      () => setKeyboardVisible(true),
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => setKeyboardVisible(false),
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (isActive) {
      void preloadMascots(["welcome", "checklist", "okay", "thinking", "completed"]);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }).start();

      const pulseLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.07,
            duration: 850,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 850,
            useNativeDriver: true,
          }),
        ]),
      );
      pulseLoop.start();

      return () => pulseLoop.stop();
    } else {
      fadeAnim.setValue(0);
    }
  }, [isActive, fadeAnim, pulseAnim]);

  if (!isActive || currentStep === null) return null;

  const segmentList = segments as string[];
  const isAccountsRoute = segmentList.includes("accounts");
  const isEditAccountRoute = segmentList.includes("edit-account");
  const isBudgetsRoute = segmentList.includes("budgets");

  // Suspend overlay while completing account creation form, expense form, celebration, merchant memory, or keyboard
  if (
    keyboardVisible ||
    (currentStep === 1 && isEditAccountRoute) ||
    (currentStep === 2 &&
      (isQuickAddOpen ||
        Boolean(celebrationExpense) ||
        Boolean(merchantMemoryPrompt))) ||
    (currentStep === 3 && isBudgetsRoute)
  ) {
    return null;
  }

  // Step 0: Center Screen "Let's get started" Modal
  if (currentStep === 0) {
    return (
      <Modal
        visible
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        animationType="fade"
      >
        <View
          style={[
            styles.centerModalBackdrop,
            {
              backgroundColor: isDark
                ? "rgba(9, 11, 10, 0.78)"
                : "rgba(0, 0, 0, 0.55)",
            },
          ]}
        >
          <View
            style={[
              styles.centerCard,
              {
                maxWidth: Math.min(350, windowWidth - spacing[6] * 2),
                backgroundColor: isDark ? "#141715" : "#FFFFFF",
                borderColor: isDark ? "#262C28" : "#E2E8E0",
              },
            ]}
          >
            <MascotGuide mascot="welcome" size={140} floating glow />

            <Text style={[styles.centerTitle, { color: colors.fg }]}>
              Let's get started
            </Text>
            <Text style={[styles.centerSubtitle, { color: colors.fgMuted }]}>
              Take a quick tour to set up your account, log your first expense,
              and explore budgets.
            </Text>

            <Pressable
              onPress={() => {
                void haptics.selection();
                goToStep(1);
              }}
              style={({ pressed }) => [
                styles.startBtn,
                { backgroundColor: colors.primary },
                pressed && { opacity: 0.88, transform: [{ scale: 0.98 }] },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Start Walkthrough"
            >
              <Text style={[styles.startBtnText, { color: colors.onPrimary }]}>
                Start Walkthrough
              </Text>
              <Feather name="arrow-right" size={18} color={colors.onPrimary} />
            </Pressable>

            <Pressable
              onPress={() => {
                void haptics.selection();
                void skipWalkthrough();
              }}
              style={styles.centerSkipBtn}
              hitSlop={12}
            >
              <Text style={[styles.centerSkipText, { color: colors.fgMuted }]}>
                Skip for now
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    );
  }

  // Final Step: Celebration Modal
  if (currentStep === "completed") {
    return (
      <Modal
        visible
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        animationType="fade"
      >
        <View
          style={[
            styles.completionBackdrop,
            {
              backgroundColor: isDark
                ? "rgba(9, 11, 10, 0.78)"
                : "rgba(0, 0, 0, 0.55)",
            },
          ]}
        >
          <View
            style={[
              styles.completionCard,
              {
                maxWidth: Math.min(350, windowWidth - spacing[6] * 2),
                backgroundColor: isDark ? "#141715" : "#FFFFFF",
                borderColor: isDark ? "#262C28" : "#E2E8E0",
              },
            ]}
          >
            <MascotGuide mascot="completed" size={148} floating glow />
            <Text style={[styles.completionTitle, { color: colors.fg }]}>
              You're all set!
            </Text>
            <Text
              style={[styles.completionSubtitle, { color: colors.fgMuted }]}
            >
              Your account is ready, your first expense is logged, and your
              budgets are live.
            </Text>
            <Pressable
              onPress={() => {
                void haptics.success();
                void completeWalkthrough();
              }}
              style={({ pressed }) => [
                styles.completionBtn,
                { backgroundColor: colors.primary },
                pressed && { opacity: 0.9 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Start Using Zeno"
            >
              <Text
                style={[styles.completionBtnText, { color: colors.onPrimary }]}
              >
                Start Using Zeno
              </Text>
              <Feather name="arrow-right" size={18} color={colors.onPrimary} />
            </Pressable>
          </View>
        </View>
      </Modal>
    );
  }

  if (currentStep !== 1 && currentStep !== 2 && currentStep !== 3) {
    return null;
  }

  // Resolve measured spotlight target for the active step
  let rawTarget: SpotlightRect | undefined;
  let onSpotlightPress: (() => void) | undefined;
  let spotlightA11yLabel = "";

  if (currentStep === 1 && isAccountsRoute) {
    rawTarget = targetRects.newAccount;
    spotlightA11yLabel = "Tap New to create an account";
    onSpotlightPress = () => {
      void haptics.selection();
      router.push({
        pathname: "/edit-account",
        params: { mode: "create" },
      } as never);
    };
  } else if (currentStep === 2) {
    rawTarget = targetRects.quickAddFab;
    spotlightA11yLabel = "Tap plus to log your first expense";
    onSpotlightPress = () => {
      void haptics.selection();
      triggerQuickAdd("EXPENSE");
    };
  } else if (currentStep === 3) {
    rawTarget = targetRects.budgetsTab;
    spotlightA11yLabel = "Open Budgets";
    onSpotlightPress = () => {
      void haptics.selection();
      router.replace("/(tabs)/budgets" as never);
    };
  }

  const spotlight =
    rawTarget && rawTarget.width > 0 && rawTarget.height > 0
      ? {
          x: rawTarget.x - overlayOffset.x - SPOTLIGHT_PAD,
          y: rawTarget.y - overlayOffset.y - SPOTLIGHT_PAD,
          width: rawTarget.width + SPOTLIGHT_PAD * 2,
          height: rawTarget.height + SPOTLIGHT_PAD * 2,
          borderRadius:
            (rawTarget.borderRadius ?? rawTarget.height / 2) + SPOTLIGHT_PAD,
        }
      : null;

  // Step copy & actions (concise, action-based)
  let mascot: MascotType = "checklist";
  let title = "";
  let body = "";
  let primaryActionLabel: string | undefined;
  let onPrimaryAction: (() => void) | undefined;
  let secondaryActionLabel: string | undefined;
  let onSecondaryAction: (() => void) | undefined;

  if (currentStep === 1) {
    mascot = "checklist";
    if (isAccountsRoute) {
      title = "Create your account";
      body = "Tap New above to add your bank account or wallet.";
    } else {
      title = "Create your account";
      body = hasExistingAccounts
        ? "Open Accounts to add another, or continue with your existing one."
        : "Add a bank account or cash wallet to get started.";
      primaryActionLabel = "Open Accounts";
      onPrimaryAction = () => {
        void haptics.selection();
        router.push("/accounts" as never);
      };
      if (hasExistingAccounts) {
        secondaryActionLabel = "Continue →";
        onSecondaryAction = () => {
          void haptics.selection();
          goToStep(2);
        };
      }
    }
  } else if (currentStep === 2) {
    mascot = "okay";
    title = "Let's log your first expense.";
    body = "Tap the + button below to record an expense.";
  } else if (currentStep === 3) {
    mascot = "thinking";
    title = "Explore your budgets.";
    body = "Tap Budgets below to view your spending limits.";
    primaryActionLabel = "Open Budgets";
    onPrimaryAction = () => {
      void haptics.selection();
      router.replace("/(tabs)/budgets" as never);
    };
  }

  // Position tooltip dynamically so it never covers the spotlighted element
  const isTopSpotlight = Boolean(spotlight && spotlight.y < windowHeight * 0.45);
  const tooltipPositionStyle = spotlight
    ? isTopSpotlight
      ? { top: spotlight.y + spotlight.height + 14 }
      : { bottom: Math.max(insets.bottom + 16, windowHeight - spotlight.y + 14) }
    : { bottom: insets.bottom + spacing[5] };

  return (
    <View
      ref={overlayRef}
      onLayout={measureOverlay}
      style={StyleSheet.absoluteFillObject}
      pointerEvents="box-none"
    >
      {/* Translucent Scrim */}
      <Animated.View
        style={[
          styles.scrim,
          {
            backgroundColor: isDark
              ? "rgba(0, 0, 0, 0.62)"
              : "rgba(0, 0, 0, 0.38)",
            opacity: fadeAnim,
          },
        ]}
        pointerEvents="none"
      />

      {/* Top Header with Step indicator and Skip button (hidden when top spotlight is near header) */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: insets.top + spacing[2],
            justifyContent: isTopSpotlight ? "flex-start" : "space-between",
          },
        ]}
        pointerEvents="box-none"
      >
        <View
          style={[
            styles.stepBadge,
            {
              backgroundColor: isDark
                ? "rgba(20, 23, 21, 0.9)"
                : "rgba(255, 255, 255, 0.92)",
              borderColor: `${colors.primary}45`,
            },
          ]}
        >
          <Text style={[styles.stepBadgeText, { color: colors.primary }]}>
            Step {currentStep} of 3
          </Text>
        </View>

        {!isTopSpotlight && (
          <Pressable
            onPress={() => {
              void haptics.selection();
              void skipWalkthrough();
            }}
            hitSlop={12}
            style={[
              styles.skipBtn,
              {
                backgroundColor: isDark
                  ? "rgba(20, 23, 21, 0.72)"
                  : "rgba(255, 255, 255, 0.85)",
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Skip tour"
          >
            <Text style={[styles.skipBtnText, { color: colors.fgMuted }]}>
              Skip tour
            </Text>
          </Pressable>
        )}
      </View>

      {/* Measured Spotlight Halo */}
      {spotlight && onSpotlightPress && (
        <Animated.View
          style={[
            styles.spotlightHalo,
            {
              top: spotlight.y,
              left: spotlight.x,
              width: spotlight.width,
              height: spotlight.height,
              borderRadius: spotlight.borderRadius,
              borderColor: colors.primary,
              backgroundColor: `${colors.primary}22`,
              transform: [{ scale: pulseAnim }],
            },
          ]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            hitSlop={8}
            onPress={onSpotlightPress}
            accessibilityRole="button"
            accessibilityLabel={spotlightA11yLabel}
          />
        </Animated.View>
      )}

      {/* Compact Native Android Tooltip Card */}
      <View
        style={[styles.tooltipWrapper, tooltipPositionStyle]}
        pointerEvents="box-none"
      >
        <View
          style={[
            styles.instructionCard,
            {
              maxWidth: Math.min(344, windowWidth - spacing[5] * 2),
              backgroundColor: isDark ? "#141715" : "#FFFFFF",
              borderColor: isDark ? "#262C28" : "#E2E8E0",
            },
          ]}
        >
          <View style={styles.cardHeaderRow}>
            <MascotGuide mascot={mascot} size={58} floating glow={false} />
            <View style={styles.headerTextCol}>
              <Text style={[styles.cardTitle, { color: colors.fg }]}>
                {title}
              </Text>
              <Text style={[styles.cardBody, { color: colors.fgMuted }]}>
                {body}
              </Text>
            </View>
          </View>

          {(primaryActionLabel || secondaryActionLabel || isTopSpotlight) && (
            <View style={styles.actionsRow}>
              {isTopSpotlight && !secondaryActionLabel ? (
                <Pressable
                  onPress={() => {
                    void haptics.selection();
                    void skipWalkthrough();
                  }}
                  style={styles.secondaryBtn}
                  hitSlop={8}
                >
                  <Text
                    style={[styles.secondaryBtnText, { color: colors.fgMuted }]}
                  >
                    Skip tour
                  </Text>
                </Pressable>
              ) : null}

              {secondaryActionLabel && onSecondaryAction ? (
                <Pressable
                  onPress={onSecondaryAction}
                  style={styles.secondaryBtn}
                  accessibilityRole="button"
                  accessibilityLabel={secondaryActionLabel}
                >
                  <Text
                    style={[styles.secondaryBtnText, { color: colors.fgMuted }]}
                  >
                    {secondaryActionLabel}
                  </Text>
                </Pressable>
              ) : null}

              {primaryActionLabel && onPrimaryAction ? (
                <Pressable
                  onPress={onPrimaryAction}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    { backgroundColor: colors.primary },
                    pressed && { opacity: 0.9 },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={primaryActionLabel}
                >
                  <Text
                    style={[styles.primaryBtnText, { color: colors.onPrimary }]}
                  >
                    {primaryActionLabel}
                  </Text>
                  <Feather
                    name="arrow-right"
                    size={15}
                    color={colors.onPrimary}
                  />
                </Pressable>
              ) : null}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: {
    ...StyleSheet.absoluteFillObject,
  },
  centerModalBackdrop: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing[5],
  },
  centerCard: {
    width: "100%",
    borderRadius: radius.hero,
    borderWidth: 1,
    padding: spacing[5],
    alignItems: "center",
    gap: spacing[3],
    elevation: 12,
  },
  centerTitle: {
    fontSize: 22,
    fontWeight: "800",
    textAlign: "center",
    marginTop: spacing[1],
    letterSpacing: -0.4,
  },
  centerSubtitle: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    paddingHorizontal: spacing[2],
  },
  startBtn: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[2],
    paddingVertical: 14,
    borderRadius: radius.md,
    marginTop: spacing[2],
  },
  startBtnText: {
    fontSize: 15,
    fontWeight: "700",
  },
  centerSkipBtn: {
    paddingVertical: spacing[2],
  },
  centerSkipText: {
    fontSize: 13,
    fontWeight: "600",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing[5],
    zIndex: 20,
  },
  stepBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  stepBadgeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  skipBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  skipBtnText: {
    fontSize: 12,
    fontWeight: "600",
  },
  spotlightHalo: {
    position: "absolute",
    borderWidth: 2,
    zIndex: 15,
  },
  tooltipWrapper: {
    position: "absolute",
    left: spacing[5],
    right: spacing[5],
    alignItems: "center",
    zIndex: 20,
  },
  instructionCard: {
    width: "100%",
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    gap: spacing[3],
    elevation: 10,
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
  },
  headerTextCol: {
    flex: 1,
    gap: 2,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  cardBody: {
    fontSize: 13,
    lineHeight: 18,
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: spacing[2],
  },
  secondaryBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: "600",
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.md,
  },
  primaryBtnText: {
    fontSize: 13,
    fontWeight: "700",
  },
  completionBackdrop: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing[5],
  },
  completionCard: {
    width: "100%",
    borderRadius: radius.hero,
    borderWidth: 1,
    padding: spacing[5],
    alignItems: "center",
    gap: spacing[3],
    elevation: 12,
  },
  completionTitle: {
    fontSize: 22,
    fontWeight: "800",
    textAlign: "center",
    letterSpacing: -0.4,
  },
  completionSubtitle: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    paddingHorizontal: spacing[2],
  },
  completionBtn: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[2],
    paddingVertical: 14,
    borderRadius: radius.md,
    marginTop: spacing[2],
  },
  completionBtnText: {
    fontSize: 15,
    fontWeight: "700",
  },
});
