import AsyncStorage from "@react-native-async-storage/async-storage";
import { NativeModules, Platform } from "react-native";
import type { Currency, QuickAddSettings } from "@/context/FinanceContext";
import { ZenoMomentsService } from "@/services/zenoMoments";
import {
  ONBOARDING_CHALLENGES,
  ONBOARDING_GOALS,
  ONBOARDING_TIMELINES,
  type OnboardingGoalId,
  type OnboardingOption,
  type OnboardingTimelineId,
} from "./onboardingCatalog";

export {
  ONBOARDING_CHALLENGES,
  ONBOARDING_GOALS,
  ONBOARDING_TIMELINES,
  type OnboardingGoalId,
  type OnboardingOption,
  type OnboardingTimelineId,
};

export const ONBOARDING_DRAFT_KEY = "@pocketflow/onboarding_draft_v1";
export const ONBOARDING_PREFS_KEY = "@pocketflow/onboarding_personalization_v1";
export const LEGAL_ACCEPTANCE_KEY = "@pocketflow/legal_acceptance_v1";

export type AgeEligibilityGroup = "under_18" | "adult";

export interface LegalAcceptanceRecord {
  termsVersion: string;
  privacyVersion: string;
  acceptedAt: string;
}

export async function recordLegalAcceptance(
  termsVersion: string,
  privacyVersion: string,
): Promise<LegalAcceptanceRecord> {
  const record: LegalAcceptanceRecord = {
    termsVersion,
    privacyVersion,
    acceptedAt: new Date().toISOString(),
  };
  try {
    await AsyncStorage.setItem(LEGAL_ACCEPTANCE_KEY, JSON.stringify(record));
  } catch {
    // Non-fatal
  }
  return record;
}

export async function loadLegalAcceptance(): Promise<LegalAcceptanceRecord | null> {
  try {
    const raw = await AsyncStorage.getItem(LEGAL_ACCEPTANCE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LegalAcceptanceRecord;
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      typeof parsed.termsVersion !== "string" ||
      typeof parsed.privacyVersion !== "string"
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export interface OnboardingDraftState {
  step: number;
  goal?: OnboardingGoalId;
  challenge?: string;
  timeline?: OnboardingTimelineId;
  name?: string;
  ageGroup?: AgeEligibilityGroup | null;
  currency?: Currency;
  monthlyBudget?: string;
  budgetSkipped?: boolean;
  notificationsHandled?: boolean;
  quickAddVisited?: boolean;
}

export async function loadOnboardingDraft(): Promise<OnboardingDraftState | null> {
  try {
    const raw = await AsyncStorage.getItem(ONBOARDING_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OnboardingDraftState;
    if (typeof parsed !== "object" || parsed === null) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function saveOnboardingDraft(
  draft: OnboardingDraftState,
): Promise<void> {
  try {
    await AsyncStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Non-fatal
  }
}

export async function clearOnboardingDraft(): Promise<void> {
  try {
    await AsyncStorage.removeItem(ONBOARDING_DRAFT_KEY);
  } catch {
    // Non-fatal
  }
}

export async function saveOnboardingPersonalization(prefs: {
  goal?: OnboardingGoalId;
  challenge?: string;
  timeline?: OnboardingTimelineId;
}): Promise<void> {
  try {
    await AsyncStorage.setItem(
      ONBOARDING_PREFS_KEY,
      JSON.stringify({ ...prefs, updatedAt: new Date().toISOString() }),
    );
  } catch {
    // Non-fatal
  }
}

export type SetupFeatureKey =
  | "quick_add"
  | "smart_auto_track"
  | "zeno_moments";

export type FeatureSetupStatus =
  | "setup_needed"
  | "permission_needed"
  | "partially_configured"
  | "ready"
  | "not_supported";

export interface OnboardingReadinessSnapshot {
  quickAdd: FeatureSetupStatus;
  smartAutoTrack: FeatureSetupStatus;
  zenoMoments: FeatureSetupStatus;
  a11yEnabled: boolean;
  notifListenerEnabled: boolean;
  overlayEnabled: boolean;
  readyCount: number;
}

export async function checkOnboardingReadiness(
  quickAddSettings: QuickAddSettings,
  quickAddVisited: boolean,
): Promise<OnboardingReadinessSnapshot> {
  if (Platform.OS !== "android") {
    return {
      quickAdd: "not_supported",
      smartAutoTrack: "not_supported",
      zenoMoments: "not_supported",
      a11yEnabled: false,
      notifListenerEnabled: false,
      overlayEnabled: false,
      readyCount: 0,
    };
  }

  const hasQuickAddNative = Boolean(NativeModules.PocketflowQuickAdd);
  const hasMomentsNative = ZenoMomentsService.isSupported();

  let a11yEnabled = false;
  let notifListenerEnabled = false;
  let overlayGranted = false;
  let momentsEnabled = false;

  if (hasQuickAddNative) {
    try {
      a11yEnabled = Boolean(
        await NativeModules.PocketflowQuickAdd?.isAccessibilityServiceEnabled?.(),
      );
    } catch {
      a11yEnabled = false;
    }

    try {
      notifListenerEnabled = Boolean(
        await NativeModules.PocketflowQuickAdd?.isNotificationListenerEnabled?.(),
      );
    } catch {
      notifListenerEnabled = false;
    }
  }

  if (hasMomentsNative) {
    try {
      overlayGranted = await ZenoMomentsService.isOverlayPermissionGranted();
      const momentSettings = await ZenoMomentsService.getSettings();
      momentsEnabled = Boolean(momentSettings?.enabled);
    } catch {
      overlayGranted = false;
      momentsEnabled = false;
    }
  }

  const hasAlternativeQuickAdd = Boolean(
    hasQuickAddNative &&
      quickAddVisited &&
      (quickAddSettings.homeShortcutTrigger ||
        quickAddSettings.quickSettingsTrigger ||
        quickAddSettings.lockScreenTrigger),
  );

  const quickAdd: FeatureSetupStatus = !hasQuickAddNative
    ? "not_supported"
    : a11yEnabled || hasAlternativeQuickAdd
      ? "ready"
      : "setup_needed";

  const smartAutoTrackToggleOn = quickAddSettings.upiDetectionTrigger !== false;
  const smartAutoTrack: FeatureSetupStatus = !hasQuickAddNative
    ? "not_supported"
    : notifListenerEnabled && smartAutoTrackToggleOn
      ? "ready"
      : notifListenerEnabled || smartAutoTrackToggleOn
        ? notifListenerEnabled
          ? "partially_configured"
          : "permission_needed"
        : "setup_needed";

  const zenoMoments: FeatureSetupStatus = !hasMomentsNative
    ? "not_supported"
    : overlayGranted && momentsEnabled
      ? "ready"
      : overlayGranted
        ? "partially_configured"
        : "permission_needed";

  const readyCount = [quickAdd, smartAutoTrack, zenoMoments].filter(
    (s) => s === "ready",
  ).length;

  return {
    quickAdd,
    smartAutoTrack,
    zenoMoments,
    a11yEnabled,
    notifListenerEnabled,
    overlayEnabled: overlayGranted,
    readyCount,
  };
}
