import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  AppStateStatus,
  BackHandler,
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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { Currency, useFinance } from "@/context/FinanceContext";
import { useColors } from "@/hooks/useColors";
import { fontSize, fontWeight, radius, spacing } from "@/constants/tokens";
import { currencySymbol, money } from "@/utils/format";
import { MascotGuide } from "@/components/MascotGuide";
import { preloadMascots } from "@/utils/mascotPreloader";
import { OnboardingProgress } from "@/components/OnboardingProgress";
import { AccessibilityDisclosureModal } from "@/components/AccessibilityDisclosureModal";
import { OnboardingLoadingScreen } from "@/components/onboarding/OnboardingLoadingScreen";
import { AnimatedOnboardingHeadline } from "@/components/onboarding/AnimatedOnboardingHeadline";
import { AnimatedGradientBackground } from "@/components/onboarding/AnimatedGradientBackground";
import { OnboardingSelectionList } from "@/components/onboarding/OnboardingSelectionList";
import { TimelineDialSelector } from "@/components/onboarding/TimelineDialSelector";
import { HorizontalBudgetRuler } from "@/components/onboarding/HorizontalBudgetRuler";
import { RollingAmountText } from "@/components/onboarding/RollingAmountText";
import {
  computeIllustrativeDailyAverage,
  getCurrencyBudgetConfig,
} from "@/services/currencyPresets";
import { normalizeLegacyTimelineId } from "@/services/onboardingCatalog";
import { PersonalizedGoalReveal } from "@/components/onboarding/personalized-preview/PersonalizedGoalReveal";
import { NotificationPreviewStage } from "@/components/onboarding/NotificationPreviewStage";
import { UnifiedSetupStage } from "@/components/onboarding/UnifiedSetupStage";
import {
  TutorialFeature,
  TutorialVideoModal,
} from "@/components/onboarding/TutorialVideoModal";
import { requestNotificationPermission } from "@/services/notifications/notificationService";
import {
  getNotificationPreferences,
  saveNotificationPreferences,
} from "@/services/notifications/notificationScheduler";
import { ZenoMomentsService } from "@/services/zenoMoments";
import { hexWithAlpha } from "@/components/onboarding/onboardingTheme";
import {
  CURRENT_POLICY_VERSION,
  CURRENT_TERMS_VERSION,
} from "@/types/privacy";
import {
  AgeEligibilityGroup,
  checkOnboardingReadiness,
  clearOnboardingDraft,
  FeatureSetupStatus,
  loadOnboardingDraft,
  ONBOARDING_CHALLENGES,
  ONBOARDING_GOALS,
  ONBOARDING_TIMELINES,
  OnboardingGoalId,
  OnboardingReadinessSnapshot,
  OnboardingTimelineId,
  recordLegalAcceptance,
  saveOnboardingDraft,
  saveOnboardingPersonalization,
  SetupFeatureKey,
} from "@/services/onboardingPersonalization";

const TOTAL_STEPS = 11;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const TRANSITION_EASE_IN = Easing.bezier(0.4, 0, 1, 1);
const EXIT_DURATION_MS = 110;
const ENTER_DURATION_MS = 190;
const EXIT_OFFSET_DP = 10;
const ENTER_OFFSET_DP = 10;

const CURRENCY_LIST: { code: Currency; symbol: string; label: string }[] = [
  { code: "INR", symbol: "₹", label: "₹ INR (Indian Rupee)" },
  { code: "USD", symbol: "$", label: "$ USD (US Dollar)" },
  { code: "EUR", symbol: "€", label: "€ EUR (Euro)" },
  { code: "GBP", symbol: "£", label: "£ GBP (British Pound)" },
  { code: "AED", symbol: "د.إ", label: "د.إ AED (UAE Dirham)" },
  { code: "CAD", symbol: "$", label: "$ CAD (Canadian Dollar)" },
  { code: "AUD", symbol: "$", label: "$ AUD (Australian Dollar)" },
  { code: "JPY", symbol: "¥", label: "¥ JPY (Japanese Yen)" },
];

const WELCOME_WORDS = ["Spend.", "Understand.", "Save."] as const;

function completionStatusLabel(status: FeatureSetupStatus): string {
  if (status === "ready") return "Ready";
  if (status === "not_supported") return "Not supported";
  if (status === "partially_configured") return "Partially set up";
  return "Not set up";
}

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const isDark = colors.isDark;
  const reducedMotion = Boolean(useReducedMotion());
  const accent = colors.primary;

  const {
    completeOnboarding,
    updateSettings,
    updateQuickAddSettings,
    settings,
    quickAddSettings,
  } = useFinance();

  const [currentStep, setCurrentStep] = useState(0);
  const [draftHydrated, setDraftHydrated] = useState(false);

  // Personalization & setup state
  const [selectedGoal, setSelectedGoal] = useState<OnboardingGoalId | undefined>(
    undefined,
  );
  const [selectedChallenge, setSelectedChallenge] = useState<string | undefined>(
    undefined,
  );
  const [selectedTimeline, setSelectedTimeline] = useState<
    OnboardingTimelineId | undefined
  >(undefined);
  const [name, setName] = useState(settings.profileName || "");
  const [nameFocused, setNameFocused] = useState(false);
  const [ageGroup, setAgeGroup] = useState<AgeEligibilityGroup | null>(null);
  const [selectedCurrency, setSelectedCurrency] = useState<Currency>(
    settings.currency || "INR",
  );
  const [budgetInput, setBudgetInput] = useState("25000");
  const [budgetDraftsByCurrency, setBudgetDraftsByCurrency] = useState<
    Partial<Record<Currency, string>>
  >({});
  const [budgetSkipped, setBudgetSkipped] = useState(false);
  const [notificationsHandled, setNotificationsHandled] = useState(false);
  const [quickAddVisited, setQuickAddVisited] = useState(false);

  // Welcome intro word cycle ("Spend." -> "Understand." -> "Save." -> sequential 2-line headline)
  const [welcomeWordIdx, setWelcomeWordIdx] = useState(0);
  const [welcomeSettled, setWelcomeSettled] = useState(reducedMotion);

  // Modals & native setup state
  const [currencyModalVisible, setCurrencyModalVisible] = useState(false);
  const [privacyModalVisible, setPrivacyModalVisible] = useState(false);
  const [unsupportedModalVisible, setUnsupportedModalVisible] = useState(false);
  const [disclosureVisible, setDisclosureVisible] = useState(false);
  const [tutorialFeature, setTutorialFeature] =
    useState<TutorialFeature | null>(null);
  const [requestingNotif, setRequestingNotif] = useState(false);
  const [showLoadingScreen, setShowLoadingScreen] = useState(false);
  const [budgetEditing, setBudgetEditing] = useState(false);
  const keyboardVisibleRef = useRef(false);
  const pendingStepAfterKeyboardRef = useRef<number | null>(null);

  // Unified setup readiness
  const [readiness, setReadiness] = useState<OnboardingReadinessSnapshot>({
    quickAdd: Platform.OS === "android" ? "setup_needed" : "not_supported",
    smartAutoTrack: Platform.OS === "android" ? "permission_needed" : "not_supported",
    zenoMoments: Platform.OS === "android" ? "permission_needed" : "not_supported",
    a11yEnabled: false,
    notifListenerEnabled: false,
    overlayEnabled: false,
    readyCount: 0,
  });
  const [selectedSetupFeature, setSelectedSetupFeature] = useState<
    SetupFeatureKey | "all_ready"
  >("quick_add");

  // Sequential stage transition controller (Idle=0, Exiting=1, Entering=2)
  const stageOpacity = useSharedValue(1);
  const stageTranslateX = useSharedValue(0);
  const transitionPhase = useSharedValue<0 | 1 | 2>(0);
  const transitionToken = useSharedValue(0);

  // Welcome sequential 2-line animation ("Your money." -> then "Your clarity.")
  const line1Progress = useSharedValue(reducedMotion ? 1 : 0);
  const line2Progress = useSharedValue(reducedMotion ? 1 : 0);
  const welcomeLinePlayedRef = useRef(false);

  useEffect(() => {
    if (reducedMotion) {
      line1Progress.set(1);
      line2Progress.set(1);
      return;
    }
    if (currentStep === 0 && welcomeSettled && !welcomeLinePlayedRef.current) {
      welcomeLinePlayedRef.current = true;
      line1Progress.set(0);
      line2Progress.set(0);
      line1Progress.set(withTiming(1, { duration: 340, easing: EASE_OUT }));
      line2Progress.set(
        withDelay(350, withTiming(1, { duration: 340, easing: EASE_OUT })),
      );
      if (Platform.OS !== "web" && AppState.currentState === "active") {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
          () => {},
        );
        const t = setTimeout(() => {
          if (AppState.currentState === "active") {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
              () => {},
            );
          }
        }, 350);
        return () => clearTimeout(t);
      }
    }
  }, [currentStep, welcomeSettled, reducedMotion, line1Progress, line2Progress]);

  const line1Style = useAnimatedStyle(() => {
    const p = line1Progress.get();
    return {
      opacity: p,
      transform: [{ translateY: reducedMotion ? 0 : (1 - p) * 11 }],
    };
  });

  const line2Style = useAnimatedStyle(() => {
    const p = line2Progress.get();
    return {
      opacity: p,
      transform: [{ translateY: reducedMotion ? 0 : (1 - p) * 11 }],
    };
  });

  // Name focus animations
  const nameFocusAnim = useSharedValue(0);
  const nameLabelFloatAnim = useSharedValue(name.trim().length > 0 ? 1 : 0);

  useEffect(() => {
    nameFocusAnim.set(
      reducedMotion
        ? nameFocused
          ? 1
          : 0
        : withTiming(nameFocused ? 1 : 0, { duration: 200, easing: EASE_OUT }),
    );
  }, [nameFocused, reducedMotion, nameFocusAnim]);

  useEffect(() => {
    const floated = nameFocused || name.length > 0 ? 1 : 0;
    nameLabelFloatAnim.set(
      reducedMotion
        ? floated
        : withTiming(floated, { duration: 180, easing: EASE_OUT }),
    );
  }, [nameFocused, name, reducedMotion, nameLabelFloatAnim]);

  const nameSurfaceBg = isDark
    ? "rgba(255, 255, 255, 0.05)"
    : "rgba(255, 255, 255, 0.72)";
  const nameSurfaceFocusedBg = isDark
    ? "rgba(255, 255, 255, 0.09)"
    : "rgba(255, 255, 255, 0.92)";
  const nameIdleBorder = isDark
    ? "rgba(255, 255, 255, 0.14)"
    : hexWithAlpha(accent, 0.22);

  const nameContainerStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(
      nameFocusAnim.get(),
      [0, 1],
      [nameIdleBorder, accent],
    ),
    backgroundColor: interpolateColor(
      nameFocusAnim.get(),
      [0, 1],
      [nameSurfaceBg, nameSurfaceFocusedBg],
    ),
  }));

  const nameFloatingLabelStyle = useAnimatedStyle(() => {
    const f = nameLabelFloatAnim.get();
    return {
      transform: [
        { translateY: interpolate(f, [0, 1], [10, -2]) },
        { scale: interpolate(f, [0, 1], [1, 0.78]) },
      ],
      opacity: interpolate(f, [0, 1], [0.65, 0.95]),
    };
  });

  // Sequential Privacy headline animation ("Your money." -> then "Your privacy.")
  const privacyLine1Progress = useSharedValue(reducedMotion ? 1 : 0);
  const privacyLine2Progress = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) {
      privacyLine1Progress.set(1);
      privacyLine2Progress.set(1);
      return;
    }
    if (currentStep === 7) {
      privacyLine1Progress.set(0);
      privacyLine2Progress.set(0);
      privacyLine1Progress.set(withTiming(1, { duration: 320, easing: EASE_OUT }));
      privacyLine2Progress.set(
        withDelay(330, withTiming(1, { duration: 320, easing: EASE_OUT })),
      );
    }
  }, [currentStep, reducedMotion, privacyLine1Progress, privacyLine2Progress]);

  const privacyLine1Style = useAnimatedStyle(() => {
    const p = privacyLine1Progress.get();
    return {
      opacity: p,
      transform: [{ translateY: reducedMotion ? 0 : (1 - p) * 10 }],
    };
  });

  const privacyLine2Style = useAnimatedStyle(() => {
    const p = privacyLine2Progress.get();
    return {
      opacity: p,
      transform: [{ translateY: reducedMotion ? 0 : (1 - p) * 10 }],
    };
  });

  // Subtle mascot float for Screen 01
  const mascotFloat = useSharedValue(0);
  useEffect(() => {
    if (reducedMotion || currentStep !== 0) {
      cancelAnimation(mascotFloat);
      mascotFloat.set(0);
      return;
    }
    mascotFloat.set(
      withRepeat(
        withSequence(
          withTiming(-4, { duration: 1600, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 1600, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        false,
      ),
    );
    return () => cancelAnimation(mascotFloat);
  }, [currentStep, reducedMotion, mascotFloat]);

  const mascotFloatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: mascotFloat.get() }],
  }));

  // Welcome word sequence ("Spend." -> "Understand." -> "Save.") with single light haptic per word
  const playedWelcomeHapticsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    if (
      currentStep === 0 &&
      !welcomeSettled &&
      Platform.OS !== "web" &&
      AppState.currentState === "active"
    ) {
      if (!playedWelcomeHapticsRef.current.has(welcomeWordIdx)) {
        playedWelcomeHapticsRef.current.add(welcomeWordIdx);
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
          () => {},
        );
      }
    }
  }, [currentStep, welcomeSettled, welcomeWordIdx]);

  useEffect(() => {
    if (currentStep !== 0 || reducedMotion) {
      if (reducedMotion) setWelcomeSettled(true);
      return;
    }
    if (welcomeSettled) return;
    const t1 = setTimeout(() => setWelcomeWordIdx(1), 620);
    const t2 = setTimeout(() => setWelcomeWordIdx(2), 1240);
    const t3 = setTimeout(() => setWelcomeSettled(true), 1860);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [currentStep, reducedMotion, welcomeSettled]);

  // Preload all onboarding mascots into memory-disk cache
  useEffect(() => {
    void preloadMascots(["welcome", "thinking", "completed", "privacy"]);
  }, []);

  // Hydrate interrupted onboarding draft
  useEffect(() => {
    let mounted = true;
    loadOnboardingDraft().then((draft) => {
      if (!mounted) return;
      if (draft) {
        if (
          typeof draft.step === "number" &&
          draft.step >= 0 &&
          draft.step < TOTAL_STEPS
        ) {
          setCurrentStep(draft.step);
          if (draft.step > 0) {
            setWelcomeSettled(true);
            welcomeLinePlayedRef.current = true;
            line1Progress.set(1);
            line2Progress.set(1);
          }
        }
        if (draft.goal) setSelectedGoal(draft.goal);
        if (draft.challenge) setSelectedChallenge(draft.challenge);
        if (draft.timeline) {
          setSelectedTimeline(normalizeLegacyTimelineId(draft.timeline));
        }
        if (draft.name) setName(draft.name);
        if (draft.ageGroup === "under_18" || draft.ageGroup === "adult") {
          setAgeGroup(draft.ageGroup);
        }
        if (draft.currency) setSelectedCurrency(draft.currency);
        if (draft.monthlyBudget !== undefined) setBudgetInput(draft.monthlyBudget);
        if (draft.budgetSkipped !== undefined) setBudgetSkipped(draft.budgetSkipped);
        if (draft.notificationsHandled !== undefined) {
          setNotificationsHandled(draft.notificationsHandled);
        }
        if (draft.quickAddVisited !== undefined) {
          setQuickAddVisited(draft.quickAddVisited);
        }
      }
      setDraftHydrated(true);
    });
    return () => {
      mounted = false;
    };
  }, [line1Progress, line2Progress]);

  // Persist draft on change
  useEffect(() => {
    if (!draftHydrated) return;
    void saveOnboardingDraft({
      step: currentStep,
      goal: selectedGoal,
      challenge: selectedChallenge,
      timeline: selectedTimeline,
      name,
      ageGroup,
      currency: selectedCurrency,
      monthlyBudget: budgetInput,
      budgetSkipped,
      notificationsHandled,
      quickAddVisited,
    });
  }, [
    draftHydrated,
    currentStep,
    selectedGoal,
    selectedChallenge,
    selectedTimeline,
    name,
    ageGroup,
    selectedCurrency,
    budgetInput,
    budgetSkipped,
    notificationsHandled,
    quickAddVisited,
  ]);

  // Phase 2: Replace content immediately after exit completes (opacity is 0)
  const completeExitAndReplace = useCallback(
    (nextStep: number, forward: boolean, token: number) => {
      if (transitionToken.get() !== token) return;
      transitionPhase.set(2);
      stageOpacity.set(0);
      stageTranslateX.set(forward ? ENTER_OFFSET_DP : -ENTER_OFFSET_DP);
      setCurrentStep(nextStep);
    },
    [stageOpacity, stageTranslateX, transitionPhase, transitionToken],
  );

  // Phase 3: Run entrance animation synchronously on commit so there is zero blank frame
  useLayoutEffect(() => {
    if (transitionPhase.get() !== 2) return;
    const token = transitionToken.get();

    if (reducedMotion) {
      cancelAnimation(stageOpacity);
      cancelAnimation(stageTranslateX);
      stageOpacity.set(1);
      stageTranslateX.set(0);
      transitionPhase.set(0);
      return;
    }

    stageTranslateX.set(
      withTiming(0, { duration: ENTER_DURATION_MS, easing: EASE_OUT }),
    );
    stageOpacity.set(
      withTiming(
        1,
        { duration: ENTER_DURATION_MS, easing: EASE_OUT },
        (finished) => {
          "worklet";
          if (finished && transitionToken.get() === token) {
            transitionPhase.set(0);
          }
        },
      ),
    );
  }, [
    currentStep,
    reducedMotion,
    stageOpacity,
    stageTranslateX,
    transitionPhase,
    transitionToken,
  ]);

  // Cancel any in-flight step transition if the screen unmounts
  useEffect(() => {
    return () => {
      transitionToken.set(transitionToken.get() + 1);
      cancelAnimation(stageOpacity);
      cancelAnimation(stageTranslateX);
    };
  }, [stageOpacity, stageTranslateX, transitionToken]);

  // Coordinated sequential step transition: Idle -> Exiting -> Replace -> Entering -> Idle
  const performStepTransition = useCallback(
    (nextStep: number) => {
      if (
        transitionPhase.get() !== 0 ||
        nextStep < 0 ||
        nextStep >= TOTAL_STEPS ||
        nextStep === currentStep
      ) {
        return;
      }

      if (reducedMotion) {
        cancelAnimation(stageOpacity);
        cancelAnimation(stageTranslateX);
        stageOpacity.set(1);
        stageTranslateX.set(0);
        transitionPhase.set(0);
        setCurrentStep(nextStep);
        return;
      }

      const forward = nextStep > currentStep;
      const token = transitionToken.get() + 1;
      transitionToken.set(token);
      transitionPhase.set(1);

      cancelAnimation(stageOpacity);
      cancelAnimation(stageTranslateX);

      stageTranslateX.set(
        withTiming(forward ? -EXIT_OFFSET_DP : EXIT_OFFSET_DP, {
          duration: EXIT_DURATION_MS,
          easing: TRANSITION_EASE_IN,
        }),
      );
      stageOpacity.set(
        withTiming(
          0,
          { duration: EXIT_DURATION_MS, easing: TRANSITION_EASE_IN },
          (finished) => {
            "worklet";
            if (finished && transitionToken.get() === token) {
              scheduleOnRN(completeExitAndReplace, nextStep, forward, token);
            }
          },
        ),
      );
    },
    [
      completeExitAndReplace,
      currentStep,
      reducedMotion,
      stageOpacity,
      stageTranslateX,
      transitionPhase,
      transitionToken,
    ],
  );

  const transitionToStep = useCallback(
    (nextStep: number) => {
      if (
        transitionPhase.get() !== 0 ||
        nextStep < 0 ||
        nextStep >= TOTAL_STEPS ||
        nextStep === currentStep
      ) {
        return;
      }
      if (keyboardVisibleRef.current) {
        pendingStepAfterKeyboardRef.current = nextStep;
        Keyboard.dismiss();
        return;
      }
      performStepTransition(nextStep);
    },
    [currentStep, performStepTransition, transitionPhase],
  );

  // Keyboard lifecycle listener: tracks visibility & completes pending navigation after hide
  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      () => {
        keyboardVisibleRef.current = true;
      },
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => {
        keyboardVisibleRef.current = false;
        const pending = pendingStepAfterKeyboardRef.current;
        if (pending !== null) {
          pendingStepAfterKeyboardRef.current = null;
          performStepTransition(pending);
        }
      },
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [performStepTransition]);

  // Sequential Feature Activation headline ("Unlock the full" -> "Zeno experience.")
  const setupLine1Progress = useSharedValue(reducedMotion ? 1 : 0);
  const setupLine2Progress = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) {
      setupLine1Progress.set(1);
      setupLine2Progress.set(1);
      return;
    }
    if (currentStep === 9) {
      setupLine1Progress.set(0);
      setupLine2Progress.set(0);
      setupLine1Progress.set(withTiming(1, { duration: 300, easing: EASE_OUT }));
      setupLine2Progress.set(
        withDelay(310, withTiming(1, { duration: 300, easing: EASE_OUT })),
      );
    }
  }, [currentStep, reducedMotion, setupLine1Progress, setupLine2Progress]);

  const setupLine1Style = useAnimatedStyle(() => {
    const p = setupLine1Progress.get();
    return {
      opacity: p,
      transform: [{ translateY: reducedMotion ? 0 : (1 - p) * 10 }],
    };
  });

  const setupLine2Style = useAnimatedStyle(() => {
    const p = setupLine2Progress.get();
    return {
      opacity: p,
      transform: [{ translateY: reducedMotion ? 0 : (1 - p) * 10 }],
    };
  });

  // Refresh native readiness (trigger subtle success haptic only when a feature newly activates)
  const prevReadyCountRef = useRef(0);
  const refreshReadiness = useCallback(async () => {
    const snap = await checkOnboardingReadiness(quickAddSettings, quickAddVisited);
    if (
      currentStep === 9 &&
      snap.readyCount > prevReadyCountRef.current &&
      Platform.OS !== "web"
    ) {
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => {});
    }
    prevReadyCountRef.current = snap.readyCount;
    setReadiness(snap);
    setSelectedSetupFeature((prev) => {
      if (snap.readyCount === 3) return "all_ready";
      if (prev === "quick_add" && snap.quickAdd === "ready") {
        if (snap.smartAutoTrack !== "ready") return "smart_auto_track";
        if (snap.zenoMoments !== "ready") return "zeno_moments";
        return "all_ready";
      }
      if (prev === "smart_auto_track" && snap.smartAutoTrack === "ready") {
        if (snap.zenoMoments !== "ready") return "zeno_moments";
        return "all_ready";
      }
      if (prev === "zeno_moments" && snap.zenoMoments === "ready") {
        return "all_ready";
      }
      return prev;
    });
  }, [currentStep, quickAddSettings, quickAddVisited]);

  useFocusEffect(
    useCallback(() => {
      void refreshReadiness();
    }, [refreshReadiness]),
  );

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state: AppStateStatus) => {
      if (state === "active") {
        void refreshReadiness();
      }
    });
    return () => sub.remove();
  }, [refreshReadiness]);

  const handleBack = useCallback(() => {
    if (showLoadingScreen) return;
    if (currentStep > 0) {
      void Haptics.selectionAsync();
      transitionToStep(currentStep - 1);
    }
  }, [currentStep, showLoadingScreen, transitionToStep]);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (currentStep > 0 && !showLoadingScreen) {
        handleBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [currentStep, handleBack, showLoadingScreen]);

  const stageAnimStyle = useAnimatedStyle(() => ({
    opacity: stageOpacity.get(),
    transform: [{ translateX: stageTranslateX.get() }],
  }));

  const stagePointerProps = useAnimatedProps(() => ({
    pointerEvents:
      transitionPhase.get() === 0 ? ("auto" as const) : ("none" as const),
  }));

  // Actions
  const handleSelectGoal = (goalId: string) => {
    const nextGoal = goalId as OnboardingGoalId;
    if (nextGoal !== selectedGoal) {
      setSelectedGoal(nextGoal);
      setSelectedChallenge(undefined);
    }
  };

  const handleEnableNotifications = async () => {
    if (requestingNotif) return;
    setRequestingNotif(true);
    void Haptics.selectionAsync();
    try {
      const granted = await requestNotificationPermission();
      const prefs = await getNotificationPreferences();
      await saveNotificationPreferences({
        ...prefs,
        enabled: granted,
        budget80Alerts: true,
        budget100Alerts: true,
        dailySummaryEnabled: true,
        monthlySummaryEnabled: true,
        weeklyInsightsEnabled: true,
      });
      setNotificationsHandled(true);
      if (granted) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch {
      // Non-fatal
    } finally {
      setRequestingNotif(false);
      transitionToStep(9);
    }
  };

  // Restore original native tutorial & permission flows for Quick Add, Smart Auto-Track, and Zeno Moments
  const openFeatureSetup = async (feature: SetupFeatureKey) => {
    if (tutorialFeature !== null || disclosureVisible) return;

    if (feature === "quick_add") {
      setQuickAddVisited(true);
      if (readiness.a11yEnabled) {
        router.push("/quick-add-settings");
        return;
      }
      try {
        const consent = await AsyncStorage.getItem(
          "@pocketflow/accessibility_consent_granted",
        );
        if (consent === "true") {
          setTutorialFeature("quick_add");
        } else {
          setDisclosureVisible(true);
        }
      } catch {
        setDisclosureVisible(true);
      }
      return;
    }

    if (feature === "smart_auto_track") {
      setTutorialFeature("smart_track");
      return;
    }

    if (feature === "zeno_moments") {
      if (!ZenoMomentsService.isSupported()) {
        setUnsupportedModalVisible(true);
        return;
      }
      if (readiness.overlayEnabled) {
        router.push("/zeno-moments");
      } else {
        router.push("/zeno-moments-permission?fromOnboarding=true");
      }
    }
  };

  const handleA11yAgree = async () => {
    setDisclosureVisible(false);
    await AsyncStorage.setItem(
      "@pocketflow/accessibility_consent_granted",
      "true",
    );
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setTutorialFeature("quick_add");
  };

  const handleTutorialSuccess = async () => {
    const completedFeature = tutorialFeature;
    setTutorialFeature(null);
    if (completedFeature === "smart_track") {
      await updateQuickAddSettings({ upiDetectionTrigger: true });
    }
    await refreshReadiness();
  };

  const handlePerformRealInitialization = async () => {
    const trimmedName = name.trim();
    const parsedBudget = Number(budgetInput.replace(/[^0-9.]/g, ""));
    await updateSettings({
      ...(trimmedName ? { profileName: trimmedName } : {}),
      currency: selectedCurrency,
    });
    if (!budgetSkipped && Number.isFinite(parsedBudget) && parsedBudget > 0) {
      await AsyncStorage.setItem(
        "@pocketflow/monthly_budget",
        String(Math.round(parsedBudget)),
      );
    }
    await saveOnboardingPersonalization({
      goal: selectedGoal,
      challenge: selectedChallenge,
      timeline: selectedTimeline,
    });
  };

  const handleLaunchComplete = async () => {
    await completeOnboarding({
      currency: selectedCurrency,
      defaultAccountType: "CASH",
    });
    await clearOnboardingDraft();
    router.replace("/(tabs)");
  };

  const ctaConfig = useMemo(() => {
    switch (currentStep) {
      case 0:
        return {
          label: "Get Started",
          disabled: false,
          onPress: () => {
            void recordLegalAcceptance(
              CURRENT_TERMS_VERSION.version,
              CURRENT_POLICY_VERSION.version,
            );
            transitionToStep(1);
          },
        };
      case 1:
        return {
          label: "Continue",
          disabled: !selectedGoal,
          onPress: () => transitionToStep(2),
        };
      case 2:
        return {
          label: "Continue",
          disabled: !selectedChallenge,
          onPress: () => transitionToStep(3),
        };
      case 3:
        return {
          label: "Continue",
          disabled: false,
          onPress: () => {
            if (!selectedTimeline) {
              setSelectedTimeline("month_3");
            }
            transitionToStep(4);
          },
          secondaryLabel: "Just exploring",
          onSecondaryPress: () => {
            setSelectedTimeline("exploring");
            transitionToStep(4);
          },
        };
      case 4:
        return {
          label: "Continue",
          disabled: name.trim().length === 0 || ageGroup !== "adult",
          onPress: () => transitionToStep(5),
        };
      case 5:
        return {
          label: "Continue",
          disabled: false,
          onPress: () => {
            setBudgetSkipped(false);
            transitionToStep(6);
          },
          secondaryLabel: "Skip for now",
          onSecondaryPress: () => {
            setBudgetSkipped(true);
            transitionToStep(6);
          },
        };
      case 6:
        return {
          label: "Continue",
          disabled: false,
          onPress: () => transitionToStep(7),
        };
      case 7:
        return {
          label: "Continue",
          disabled: false,
          onPress: () => transitionToStep(8),
        };
      case 8:
        return {
          label: requestingNotif ? "Requesting..." : "Enable Notifications",
          disabled: requestingNotif,
          onPress: () => void handleEnableNotifications(),
          secondaryLabel: "Maybe later",
          onSecondaryPress: () => transitionToStep(9),
        };
      case 9: {
        if (readiness.readyCount === 3 || selectedSetupFeature === "all_ready") {
          return {
            label: "Continue",
            disabled: false,
            onPress: () => transitionToStep(10),
          };
        }
        if (selectedSetupFeature === "quick_add") {
          const isReady = readiness.quickAdd === "ready";
          return {
            label: isReady ? "Manage Quick Add" : "Activate Quick Add",
            disabled: false,
            onPress: () => void openFeatureSetup("quick_add"),
            secondaryLabel: "Set up later",
            onSecondaryPress: () => transitionToStep(10),
          };
        }
        if (selectedSetupFeature === "smart_auto_track") {
          const isReady = readiness.smartAutoTrack === "ready";
          return {
            label: isReady
              ? "Manage Smart Auto-Track"
              : "Activate Smart Auto-Track",
            disabled: false,
            onPress: () => void openFeatureSetup("smart_auto_track"),
            secondaryLabel: "Set up later",
            onSecondaryPress: () => transitionToStep(10),
          };
        }
        if (selectedSetupFeature === "zeno_moments") {
          const isReady = readiness.zenoMoments === "ready";
          return {
            label: isReady ? "Manage Zeno Moments" : "Activate Zeno Moments",
            disabled: false,
            onPress: () => void openFeatureSetup("zeno_moments"),
            secondaryLabel: "Set up later",
            onSecondaryPress: () => transitionToStep(10),
          };
        }
        return {
          label: "Continue",
          disabled: false,
          onPress: () => transitionToStep(10),
        };
      }
      case 10:
      default:
        return {
          label: "Launch Zeno",
          disabled: false,
          onPress: () => {
            void Haptics.selectionAsync();
            setShowLoadingScreen(true);
          },
        };
    }
  }, [
    currentStep,
    selectedGoal,
    selectedChallenge,
    selectedTimeline,
    name,
    ageGroup,
    requestingNotif,
    selectedSetupFeature,
    readiness.readyCount,
    readiness.quickAdd,
    readiness.smartAutoTrack,
    readiness.zenoMoments,
    transitionToStep,
  ]);

  const challengesForGoal =
    ONBOARDING_CHALLENGES[selectedGoal || "track_spending"];
  const selectedCurrencyObj =
    CURRENCY_LIST.find((c) => c.code === selectedCurrency) || CURRENCY_LIST[0];

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      {/* Persistent Crossfading Gradient Background */}
      <AnimatedGradientBackground
        step={currentStep}
        isDark={isDark}
        primaryColor={colors.primary}
        goal={selectedGoal}
        activeSetupFeature={currentStep === 9 ? selectedSetupFeature : undefined}
      />

      {/* Persistent Top Header */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: insets.top + spacing[2],
            paddingHorizontal: spacing[6],
          },
        ]}
      >
        <View style={styles.topSlotLeft}>
          {currentStep > 0 ? (
            <Pressable
              onPress={handleBack}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Back"
              style={({ pressed }) => [
                styles.backBtn,
                {
                  backgroundColor: isDark
                    ? "rgba(255,255,255,0.08)"
                    : "rgba(16,28,61,0.06)",
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Feather name="arrow-left" size={18} color={colors.fg} />
            </Pressable>
          ) : null}
        </View>

        <OnboardingProgress
          totalSteps={TOTAL_STEPS}
          currentStep={currentStep}
          activeColor={accent}
        />

        <View style={styles.topSlotRight} />
      </View>

      {/* Main Content Viewport */}
      <KeyboardAvoidingView
        key={currentStep === 5 && budgetEditing ? "kb-budget" : "kb-idle"}
        style={styles.flex}
        enabled={currentStep === 5 && budgetEditing}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingHorizontal: spacing[6] },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Animated.View
            style={[styles.stageInner, stageAnimStyle]}
            animatedProps={stagePointerProps}
          >
            {/* SCREEN 01 — WELCOME */}
            {currentStep === 0 && (
              <View style={styles.centerStage}>
                <Animated.View style={mascotFloatStyle}>
                  <MascotGuide
                    mascot="welcome"
                    size={212}
                    floating={false}
                    glow={false}
                  />
                </Animated.View>

                <View style={styles.welcomeHeadlineBox}>
                  {!welcomeSettled ? (
                    <Text style={[styles.heroTitle, { color: colors.fg }]}>
                      {WELCOME_WORDS[welcomeWordIdx]}
                    </Text>
                  ) : (
                    <View
                      accessible={true}
                      accessibilityRole="header"
                      accessibilityLabel="Your money. Your clarity."
                    >
                      <Animated.Text
                        style={[
                          styles.heroTitle,
                          { color: colors.fg },
                          line1Style,
                        ]}
                      >
                        Your money.
                      </Animated.Text>
                      <Animated.Text
                        style={[
                          styles.heroTitle,
                          { color: accent },
                          line2Style,
                        ]}
                      >
                        Your clarity.
                      </Animated.Text>
                    </View>
                  )}
                </View>
              </View>
            )}

            {/* SCREEN 02 — YOUR MONEY GOAL */}
            {currentStep === 1 && (
              <View style={styles.flowStage}>
                <AnimatedOnboardingHeadline
                  screenId="goal"
                  text="What's your money goal?"
                  style={[styles.stepHeadline, { color: colors.fg, textAlign: "left" }]}
                  active={currentStep === 1}
                />
                <OnboardingSelectionList
                  options={ONBOARDING_GOALS}
                  selectedId={selectedGoal}
                  onSelect={handleSelectGoal}
                  active={currentStep === 1}
                />
              </View>
            )}

            {/* SCREEN 03 — YOUR BIGGEST CHALLENGE */}
            {currentStep === 2 && (
              <View style={styles.flowStage}>
                <AnimatedOnboardingHeadline
                  screenId={`challenge-${selectedGoal || "default"}`}
                  text="What's getting in the way?"
                  style={[styles.stepHeadline, { color: colors.fg, textAlign: "left" }]}
                  active={currentStep === 2}
                />
                <OnboardingSelectionList
                  options={challengesForGoal}
                  selectedId={selectedChallenge}
                  onSelect={setSelectedChallenge}
                  active={currentStep === 2}
                />
              </View>
            )}

            {/* SCREEN 04 — YOUR TIMELINE (Interactive Centered Dial Selector) */}
            {currentStep === 3 && (
              <View style={styles.timelineCenterStage}>
                <AnimatedOnboardingHeadline
                  screenId="timeline"
                  text={"When would you like\nto see progress?"}
                  style={[
                    styles.stepHeadline,
                    { color: colors.fg, textAlign: "center" },
                  ]}
                  active={currentStep === 3}
                />
                <TimelineDialSelector
                  options={ONBOARDING_TIMELINES}
                  selectedId={selectedTimeline}
                  onSelect={setSelectedTimeline}
                  active={currentStep === 3}
                />
              </View>
            )}

            {/* SCREEN 05 — YOUR NAME (1. Mascot -> 2. Name Input -> 3. Heading, No Keyboard Avoidance) */}
            {currentStep === 4 && (
              <View style={styles.nameCenterStage}>
                <View style={styles.nameMascotWrap}>
                  <MascotGuide
                    mascot="thinking"
                    size={172}
                    floating
                    glow={false}
                  />
                </View>

                <Animated.View style={[styles.refinedInputCard, nameContainerStyle]}>
                  <View style={styles.refinedInputInner}>
                    <Animated.Text
                      style={[
                        styles.floatingLabel,
                        { color: nameFocused ? accent : colors.fgMuted },
                        nameFloatingLabelStyle,
                      ]}
                      pointerEvents="none"
                    >
                      Your name
                    </Animated.Text>
                    <TextInput
                      value={name}
                      onChangeText={setName}
                      onFocus={() => {
                        void Haptics.selectionAsync();
                        setNameFocused(true);
                      }}
                      onBlur={() => setNameFocused(false)}
                      placeholder=""
                      autoCapitalize="words"
                      autoCorrect={false}
                      returnKeyType="done"
                      onSubmitEditing={() => {
                        if (name.trim() && ageGroup === "adult") {
                          ctaConfig.onPress();
                        }
                      }}
                      style={[styles.refinedTextInput, { color: colors.fg }]}
                      accessibilityLabel="Your name"
                    />
                  </View>
                  {name.trim().length > 0 ? (
                    <View
                      style={[
                        styles.inputCheckCircle,
                        { backgroundColor: hexWithAlpha(accent, 0.16) },
                      ]}
                    >
                      <Feather name="check" size={14} color={accent} />
                    </View>
                  ) : null}
                </Animated.View>

                <AnimatedOnboardingHeadline
                  screenId="name"
                  text={"What should Zeno\ncall you?"}
                  style={[
                    styles.stepHeadline,
                    { color: colors.fg, textAlign: "center" },
                  ]}
                  active={currentStep === 4}
                />

                <View style={styles.ageSelectorWrap}>
                  <Text style={[styles.ageSelectorLabel, { color: colors.fgMuted }]}>
                    Age range
                  </Text>
                  <View style={styles.agePillRow}>
                    {(
                      [
                        { id: "under_18", label: "Under 18" },
                        { id: "adult", label: "18 or older" },
                      ] as const
                    ).map((option) => {
                      const selected = ageGroup === option.id;
                      return (
                        <Pressable
                          key={option.id}
                          onPress={() => {
                            Keyboard.dismiss();
                            void Haptics.selectionAsync();
                            setAgeGroup(option.id);
                          }}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          accessibilityLabel={option.label}
                          style={({ pressed }) => [
                            styles.ageChip,
                            {
                              backgroundColor: selected
                                ? hexWithAlpha(accent, isDark ? 0.16 : 0.10)
                                : isDark
                                  ? "rgba(255,255,255,0.04)"
                                  : "rgba(16,28,61,0.03)",
                              borderColor: selected
                                ? hexWithAlpha(accent, 0.7)
                                : isDark
                                  ? "rgba(255,255,255,0.10)"
                                  : "rgba(16,28,61,0.10)",
                              transform: [{ scale: pressed ? 0.97 : 1 }],
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.ageChipText,
                              { color: selected ? accent : colors.fg },
                            ]}
                          >
                            {option.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  {ageGroup === "under_18" ? (
                    <Text
                      style={[
                        styles.ageIneligibleText,
                        { color: "#EF4444" },
                      ]}
                    >
                      Zeno Finance is currently available only to users aged 18 or older.
                    </Text>
                  ) : null}
                </View>
              </View>
            )}

            {/* SCREEN 06 — YOUR STARTING POINT (Open Transparent Layout + Adaptive Horizontal Ruler) */}
            {currentStep === 5 && (() => {
              const cfg = getCurrencyBudgetConfig(selectedCurrency);
              const numericBudget = Math.max(
                0,
                Number(budgetInput.replace(/[^0-9.]/g, "")) || 0,
              );
              const dailyAvg = computeIllustrativeDailyAverage(
                numericBudget,
                cfg.decimals,
              );
              return (
                <View style={styles.startingPointStage}>
                  <AnimatedOnboardingHeadline
                    screenId="starting-point"
                    text={"Let's set your\nstarting point."}
                    style={[
                      styles.stepHeadline,
                      { color: colors.fg, textAlign: "center" },
                    ]}
                    active={currentStep === 5}
                  />

                  <View style={styles.openBudgetHeader}>
                    <Text style={[styles.microLabel, { color: colors.fgMuted }]}>
                      Monthly Budget
                    </Text>

                    {budgetEditing ? (
                      <View style={styles.openBudgetEditRow}>
                        <Text style={[styles.openBudgetSymbol, { color: accent }]}>
                          {currencySymbol(selectedCurrency)}
                        </Text>
                        <TextInput
                          value={budgetInput}
                          onChangeText={(txt) => {
                            const cleaned = txt.replace(/[^0-9.]/g, "");
                            const parts = cleaned.split(".");
                            const norm =
                              parts.length > 2
                                ? `${parts[0]}.${parts.slice(1).join("")}`
                                : cleaned;
                            setBudgetSkipped(false);
                            setBudgetInput(norm);
                            setBudgetDraftsByCurrency((prev) => ({
                              ...prev,
                              [selectedCurrency]: norm,
                            }));
                          }}
                          onBlur={() => setBudgetEditing(false)}
                          onSubmitEditing={() => setBudgetEditing(false)}
                          keyboardType={
                            cfg.decimals === 0 ? "number-pad" : "decimal-pad"
                          }
                          returnKeyType="done"
                          autoFocus
                          style={[styles.openBudgetInput, { color: colors.fg }]}
                          accessibilityLabel="Monthly Budget Amount"
                        />
                      </View>
                    ) : (
                      <Pressable
                        onPress={() => {
                          void Haptics.selectionAsync().catch(() => {});
                          setBudgetEditing(true);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Monthly budget ${money(numericBudget, selectedCurrency)}. Tap to edit`}
                      >
                        <RollingAmountText
                          formatted={money(numericBudget, selectedCurrency)}
                          numericValue={numericBudget}
                          textStyle={[styles.openBudgetAmount, { color: colors.fg }]}
                        />
                      </Pressable>
                    )}

                    <Pressable
                      onPress={() => {
                        Keyboard.dismiss();
                        setBudgetEditing(false);
                        void Haptics.selectionAsync();
                        setCurrencyModalVisible(true);
                      }}
                      style={({ pressed }) => [
                        styles.currencyPill,
                        {
                          backgroundColor: isDark
                            ? "rgba(255,255,255,0.08)"
                            : hexWithAlpha(accent, 0.10),
                          opacity: pressed ? 0.8 : 1,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Select currency"
                    >
                      <Text style={[styles.currencyPillText, { color: colors.fg }]}>
                        {selectedCurrencyObj.code}
                      </Text>
                      <Feather
                        name="chevron-down"
                        size={14}
                        color={colors.fgMuted}
                      />
                    </Pressable>
                  </View>

                  <HorizontalBudgetRuler
                    currency={selectedCurrency}
                    amount={numericBudget}
                    disabled={budgetEditing}
                    onAmountChange={(nextAmt) => {
                      const nextStr = String(nextAmt);
                      setBudgetSkipped(false);
                      setBudgetInput(nextStr);
                      setBudgetDraftsByCurrency((prev) => ({
                        ...prev,
                        [selectedCurrency]: nextStr,
                      }));
                    }}
                  />

                  <View style={styles.openDailyRow}>
                    <Text style={[styles.openDailyLabel, { color: colors.fgMuted }]}>
                      Daily average · 30 days
                    </Text>
                    <RollingAmountText
                      formatted={money(dailyAvg, selectedCurrency)}
                      numericValue={dailyAvg}
                      textStyle={[styles.openDailyValue, { color: accent }]}
                    />
                  </View>
                </View>
              );
            })()}

            {/* SCREEN 07 — PERSONALIZED GOAL REVEAL */}
            {currentStep === 6 && (
              <PersonalizedGoalReveal
                goal={selectedGoal}
                challenge={selectedChallenge}
                timeline={selectedTimeline}
                monthlyBudget={budgetInput}
                budgetSkipped={budgetSkipped}
                currency={selectedCurrency}
                active={currentStep === 6}
              />
            )}

            {/* SCREEN 08 — YOUR MONEY, YOUR PRIVACY (Sequential 2-Line Headline, No Lock Logo) */}
            {currentStep === 7 && (
              <View style={styles.centerStage}>
                <MascotGuide
                  mascot="privacy"
                  size={188}
                  floating
                  glow={false}
                />
                <View
                  style={styles.privacyHeadlineBox}
                  accessible={true}
                  accessibilityRole="header"
                  accessibilityLabel="Your money. Your privacy."
                >
                  <Animated.Text
                    style={[
                      styles.heroTitle,
                      { color: colors.fg },
                      privacyLine1Style,
                    ]}
                  >
                    Your money.
                  </Animated.Text>
                  <Animated.Text
                    style={[
                      styles.heroTitle,
                      { color: accent },
                      privacyLine2Style,
                    ]}
                  >
                    Your privacy.
                  </Animated.Text>
                </View>
                <Pressable
                  onPress={() => setPrivacyModalVisible(true)}
                  hitSlop={10}
                  style={styles.privacyInfoLink}
                >
                  <Feather name="info" size={14} color={colors.fgMuted} />
                  <Text style={[styles.privacyInfoText, { color: colors.fgMuted }]}>
                    Privacy details
                  </Text>
                </Pressable>
              </View>
            )}

            {/* SCREEN 09 — STAY ON TOP OF YOUR MONEY */}
            {currentStep === 8 && (
              <View style={styles.flowStage}>
                <AnimatedOnboardingHeadline
                  screenId="notifications"
                  text="Stay on top of your money."
                  style={[styles.stepHeadline, { color: colors.fg, textAlign: "left" }]}
                  active={currentStep === 8}
                />
                <NotificationPreviewStage
                  currency={selectedCurrency}
                  active={currentStep === 8}
                />
              </View>
            )}

            {/* SCREEN 10 — FEATURE ACTIVATION (3-Segment Progress & Dynamic Activate CTAs) */}
            {currentStep === 9 && (
              <View style={styles.flowStage}>
                {readiness.readyCount === 3 ? (
                  <AnimatedOnboardingHeadline
                    screenId="unified-setup-ready"
                    text="Zeno is ready."
                    style={[
                      styles.stepHeadline,
                      { color: accent, textAlign: "left" },
                    ]}
                    active={currentStep === 9}
                  />
                ) : (
                  <View
                    accessible={true}
                    accessibilityRole="header"
                    accessibilityLabel="Unlock the full Zeno experience."
                  >
                    <Animated.Text
                      style={[
                        styles.stepHeadline,
                        { color: colors.fg, textAlign: "left" },
                        setupLine1Style,
                      ]}
                    >
                      Unlock the full
                    </Animated.Text>
                    <Animated.Text
                      style={[
                        styles.stepHeadline,
                        { color: accent, textAlign: "left" },
                        setupLine2Style,
                      ]}
                    >
                      Zeno experience.
                    </Animated.Text>
                  </View>
                )}
                <UnifiedSetupStage
                  readiness={readiness}
                  selectedFeature={selectedSetupFeature}
                  onSelectFeature={(key) => setSelectedSetupFeature(key)}
                />
              </View>
            )}

            {/* SCREEN 11 — PERSONALIZED COMPLETION */}
            {currentStep === 10 && (
              <View style={styles.centerStage}>
                <MascotGuide
                  mascot="completed"
                  size={168}
                  floating
                  glow={false}
                />
                <AnimatedOnboardingHeadline
                  screenId="completion"
                  text={
                    readiness.readyCount === 3
                      ? `You're all set, ${name.trim() || "friend"}!`
                      : "Your money journey starts here."
                  }
                  style={[styles.heroTitle, { color: colors.fg }]}
                  active={currentStep === 10}
                />

                <View style={styles.summaryList}>
                  {(
                    [
                      { label: "Quick Add", status: readiness.quickAdd },
                      {
                        label: "Smart Auto-Track",
                        status: readiness.smartAutoTrack,
                      },
                      { label: "Zeno Moments", status: readiness.zenoMoments },
                    ] as const
                  ).map((row) => {
                    const ready = row.status === "ready";
                    return (
                      <View
                        key={row.label}
                        style={[
                          styles.summaryRow,
                          {
                            borderColor: isDark
                              ? "rgba(255,255,255,0.08)"
                              : "rgba(16,28,61,0.08)",
                          },
                        ]}
                      >
                        <View style={styles.summaryLeft}>
                          <Feather
                            name={ready ? "check-circle" : "circle"}
                            size={16}
                            color={ready ? accent : colors.fgSubtle}
                          />
                          <Text style={[styles.summaryLabel, { color: colors.fg }]}>
                            {row.label}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.summaryStatus,
                            { color: ready ? accent : colors.fgMuted },
                          ]}
                        >
                          {completionStatusLabel(row.status)}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Persistent Bottom CTA Container (Outside KeyboardAvoidingView so position never retains stale keyboard offsets) */}
      <View
        style={[
          styles.bottomCta,
          {
            paddingHorizontal: spacing[6],
            paddingBottom: Math.max(insets.bottom + spacing[4], spacing[5]),
          },
        ]}
      >
        <Pressable
          onPress={() => {
            if (ctaConfig.disabled) return;
            void Haptics.selectionAsync();
            ctaConfig.onPress();
          }}
          disabled={ctaConfig.disabled}
          accessibilityRole="button"
          accessibilityLabel={ctaConfig.label}
          style={({ pressed }) => [
            styles.primaryCta,
            {
              backgroundColor: colors.primary,
              opacity: ctaConfig.disabled ? 0.42 : 1,
              transform: [{ scale: pressed && !ctaConfig.disabled ? 0.97 : 1 }],
            },
          ]}
        >
          <Text style={[styles.primaryCtaText, { color: colors.onPrimary }]}>
            {ctaConfig.label}
          </Text>
        </Pressable>

        {currentStep === 0 ? (
          <Text style={[styles.welcomeLegalText, { color: colors.fgSubtle }]}>
            By continuing, you agree to our{" "}
            <Text
              onPress={() => router.push("/terms" as never)}
              style={[styles.welcomeLegalLink, { color: colors.fgMuted }]}
              accessibilityRole="link"
            >
              Terms &amp; Conditions
            </Text>{" "}
            and acknowledge our{" "}
            <Text
              onPress={() => router.push("/privacy" as never)}
              style={[styles.welcomeLegalLink, { color: colors.fgMuted }]}
              accessibilityRole="link"
            >
              Privacy Policy
            </Text>
            .
          </Text>
        ) : (
          <View style={styles.secondarySlot}>
            {ctaConfig.secondaryLabel && ctaConfig.onSecondaryPress ? (
              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  ctaConfig.onSecondaryPress?.();
                }}
                hitSlop={10}
                style={styles.secondaryCta}
              >
                <Text style={[styles.secondaryCtaText, { color: colors.fgMuted }]}>
                  {ctaConfig.secondaryLabel}
                </Text>
              </Pressable>
            ) : null}
          </View>
        )}
      </View>

      {/* Currency Picker Modal */}
      <Modal
        visible={currencyModalVisible}
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        animationType="fade"
        onRequestClose={() => setCurrencyModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setCurrencyModalVisible(false)}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[
              styles.modalCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.fg }]}>
              Currency
            </Text>
            {CURRENCY_LIST.map((item) => {
              const selected = item.code === selectedCurrency;
              return (
                <Pressable
                  key={item.code}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    const nextCode = item.code;
                    if (nextCode !== selectedCurrency) {
                      setBudgetDraftsByCurrency((prev) => {
                        const updated = {
                          ...prev,
                          [selectedCurrency]: budgetInput,
                        };
                        const restored =
                          updated[nextCode] ??
                          String(getCurrencyBudgetConfig(nextCode).defaultAmount);
                        setBudgetInput(restored);
                        return updated;
                      });
                      setSelectedCurrency(nextCode);
                    }
                    setCurrencyModalVisible(false);
                  }}
                  style={[
                    styles.modalOption,
                    selected && { backgroundColor: `${colors.primary}18` },
                  ]}
                >
                  <Text style={[styles.modalOptionText, { color: colors.fg }]}>
                    {item.label}
                  </Text>
                  {selected ? (
                    <Feather name="check" size={16} color={accent} />
                  ) : null}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Privacy Details Modal */}
      <Modal
        visible={privacyModalVisible}
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        animationType="fade"
        onRequestClose={() => setPrivacyModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setPrivacyModalVisible(false)}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[
              styles.modalCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.fg }]}>
              Local-First Financial Privacy
            </Text>
            <Text style={[styles.modalBody, { color: colors.fgMuted }]}>
              Your transactions, budgets, and accounts are stored locally on your
              device. Authentication, optional cloud backup, and subscription
              entitlements use secure network services only when used.
            </Text>
            <Pressable
              onPress={() => setPrivacyModalVisible(false)}
              style={[styles.primaryCta, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.primaryCtaText, { color: colors.onPrimary }]}>
                Got it
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Existing Accessibility Disclosure & Quick Add / Smart Auto-Track Tutorial Video Modal */}
      <AccessibilityDisclosureModal
        visible={disclosureVisible}
        onAgree={() => void handleA11yAgree()}
        onDecline={() => setDisclosureVisible(false)}
      />

      <TutorialVideoModal
        visible={tutorialFeature !== null}
        feature={tutorialFeature || "quick_add"}
        onClose={() => {
          setTutorialFeature(null);
          void refreshReadiness();
        }}
        onSuccess={() => void handleTutorialSuccess()}
      />

      {/* Existing 1.5s Progressive Launch Zeno Loader */}
      <OnboardingLoadingScreen
        visible={showLoadingScreen}
        onInitialize={handlePerformRealInitialization}
        onComplete={() => void handleLaunchComplete()}
      />

      {/* Custom Modal when Native Zeno Moments Module is unavailable (e.g. Expo Go) */}
      <Modal
        visible={unsupportedModalVisible}
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        animationType="fade"
        onRequestClose={() => setUnsupportedModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setUnsupportedModalVisible(false)}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[
              styles.modalCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.fg }]}>
              Development Build Required
            </Text>
            <Text style={[styles.modalBody, { color: colors.fgMuted }]}>
              Zeno Moments uses native Android overlay permissions that are not
              available in Expo Go. Use a custom Android development build to
              configure it.
            </Text>
            <Pressable
              onPress={() => setUnsupportedModalVisible(false)}
              style={[styles.primaryCta, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.primaryCtaText, { color: colors.onPrimary }]}>
                Got it
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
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
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 48,
  },
  topSlotLeft: {
    width: 40,
    alignItems: "flex-start",
  },
  topSlotRight: {
    width: 40,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    flexGrow: 1,
    paddingTop: spacing[5],
    paddingBottom: spacing[6],
    justifyContent: "center",
  },
  stageInner: {
    width: "100%",
  },
  centerStage: {
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[5],
    paddingVertical: spacing[4],
  },
  flowStage: {
    width: "100%",
    gap: spacing[6],
  },
  timelineCenterStage: {
    width: "100%",
    alignItems: "center",
    gap: spacing[6],
    paddingTop: spacing[4],
  },
  startingPointStage: {
    width: "100%",
    alignItems: "center",
    gap: spacing[5],
    marginTop: -spacing[4],
  },
  openBudgetHeader: {
    alignItems: "center",
    gap: spacing[2],
  },
  openBudgetAmount: {
    fontSize: 48,
    lineHeight: 56,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
    letterSpacing: -1.4,
    textAlign: "center",
  },
  openBudgetEditRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  openBudgetSymbol: {
    fontSize: 34,
    fontWeight: fontWeight.bold,
  },
  openBudgetInput: {
    fontSize: 44,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
    letterSpacing: -1.2,
    minWidth: 130,
    textAlign: "center",
    paddingVertical: 2,
  },
  openDailyRow: {
    alignItems: "center",
    gap: 2,
    paddingTop: spacing[1],
  },
  openDailyLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  openDailyValue: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  welcomeHeadlineBox: {
    minHeight: 88,
    justifyContent: "center",
    alignItems: "center",
  },
  heroTitle: {
    fontSize: 34,
    lineHeight: 42,
    fontWeight: fontWeight.bold,
    letterSpacing: -0.8,
    textAlign: "center",
  },
  stepHeadline: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: fontWeight.bold,
    letterSpacing: -0.6,
  },
  nameCenterStage: {
    width: "100%",
    alignItems: "center",
    gap: spacing[5],
    marginTop: -spacing[12],
  },
  nameMascotWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  refinedInputCard: {
    width: "100%",
    borderRadius: 18,
    borderWidth: 1.5,
    paddingHorizontal: spacing[4],
    paddingTop: 14,
    paddingBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing[2],
    minHeight: 68,
  },
  refinedInputInner: {
    flex: 1,
    justifyContent: "center",
  },
  floatingLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    transformOrigin: "left center",
  },
  refinedTextInput: {
    fontSize: 22,
    fontWeight: fontWeight.semibold,
    paddingVertical: 2,
    letterSpacing: -0.2,
  },
  inputCheckCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  refinedBudgetCard: {
    width: "100%",
    borderRadius: 18,
    borderWidth: 1.5,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3] + 2,
    gap: spacing[1],
  },
  privacyHeadlineBox: {
    minHeight: 88,
    justifyContent: "center",
    alignItems: "center",
  },
  budgetFocusBlock: {
    alignItems: "flex-start",
    gap: spacing[3],
    paddingTop: spacing[2],
  },
  microLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  budgetRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: spacing[2],
  },
  budgetSymbol: {
    fontSize: 34,
    fontWeight: fontWeight.bold,
  },
  budgetAmountInput: {
    fontSize: 40,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
    letterSpacing: -1,
    minWidth: 160,
    paddingVertical: 4,
  },
  currencyPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.full,
  },
  currencyPillText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  privacyInfoLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 4,
  },
  privacyInfoText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  summaryList: {
    width: "100%",
    gap: spacing[2],
    marginTop: spacing[2],
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing[4],
    paddingVertical: 13,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  summaryLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
  },
  summaryLabel: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
  },
  summaryStatus: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  bottomCta: {
    gap: spacing[2],
    paddingTop: spacing[2],
  },
  welcomeLegalText: {
    fontSize: 11.5,
    lineHeight: 16,
    textAlign: "center",
    paddingHorizontal: spacing[3],
    paddingTop: spacing[1],
    minHeight: 36,
  },
  welcomeLegalLink: {
    fontWeight: fontWeight.medium,
    textDecorationLine: "underline",
  },
  ageSelectorWrap: {
    width: "100%",
    alignItems: "center",
    gap: spacing[2],
    marginTop: spacing[1],
  },
  ageSelectorLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  agePillRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing[2] + 2,
    width: "100%",
    justifyContent: "center",
  },
  ageChip: {
    flex: 1,
    minWidth: 120,
    minHeight: 44,
    borderRadius: 14,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing[3],
  },
  ageChipText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
  },
  ageIneligibleText: {
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
    marginTop: spacing[1],
  },
  bottomCtaCompact: {
    paddingTop: spacing[2],
  },
  primaryCta: {
    height: 54,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryCtaText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    letterSpacing: -0.1,
  },
  secondarySlot: {
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryCta: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing[1] + 2,
  },
  secondaryCtaText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    padding: spacing[6],
  },
  modalCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing[5],
    gap: spacing[3],
  },
  modalTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
  },
  modalBody: {
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  modalOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: spacing[3],
    borderRadius: radius.md,
  },
  modalOptionText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.medium,
  },
});
