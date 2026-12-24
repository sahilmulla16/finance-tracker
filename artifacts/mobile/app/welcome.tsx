import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  AppStateStatus,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { ChevronLeft, Moon, Sun } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { Currency, useFinance } from "@/context/FinanceContext";
import {
  CURRENT_POLICY_VERSION,
  CURRENT_TERMS_VERSION,
} from "@/types/privacy";
import {
  AgeEligibilityGroup,
  checkOnboardingReadiness,
  clearOnboardingDraft,
  loadOnboardingDraft,
  OnboardingGoalId,
  OnboardingTimelineId,
  recordLegalAcceptance,
  saveOnboardingDraft,
  saveOnboardingPersonalization,
} from "@/services/onboardingPersonalization";
import {
  getNotificationPermissionStatus,
  requestNotificationPermission,
} from "@/services/notifications/notificationService";
import {
  getNotificationPreferences,
  saveNotificationPreferences,
} from "@/services/notifications/notificationScheduler";
import { ZenoMomentsService } from "@/services/zenoMoments";
import { AccessibilityDisclosureModal } from "@/components/AccessibilityDisclosureModal";
import {
  OnboardingLoadingScreen,
} from "@/components/onboarding/OnboardingLoadingScreen";
import {
  TutorialVideoModal,
  type TutorialFeature,
} from "@/components/onboarding/TutorialVideoModal";

import Welcome from "@/components/redesign/Welcome";
import {
  Budget,
  Choices,
  Identity,
  Mood,
  Sticker,
  Timeline,
} from "@/components/redesign/Choices";
import { Preview } from "@/components/redesign/Preview";
import { Privacy, Setup } from "@/components/redesign/Setup";
import { Summary } from "@/components/redesign/Finish";
import {
  blank,
  Feature,
  Profile,
  Patch,
  Status,
  validAmount,
} from "@/components/redesign/model";
import { currencies, goals } from "@/components/redesign/data";
import { Meter, Sheet } from "@/components/redesign/Widgets";
import {
  Buddy,
  Button,
  center,
  Enter,
  Reveal,
  row,
  T,
  Tap,
  useT,
  VoiceToggle,
  absolute,
} from "@/components/redesign/ui";
import { useVoice } from "@/components/redesign/Feedback";
import { LinkButton } from "@/components/redesign/Widgets";
import { Frame } from "@/components/redesign/Frame";

const BUDGET_STORAGE_KEY = "@pocketflow/monthly_budget";

const GOAL_INDEX_TO_ID: OnboardingGoalId[] = [
  "track_spending",
  "control_spending",
  "save_money",
  "manage_bills",
  "explore",
];

const TIME_INDEX_TO_ID: OnboardingTimelineId[] = [
  "month_1",
  "month_3",
  "month_6",
  "exploring",
];

const CURRENCY_INDEX_TO_CODE: Currency[] = [
  "INR",
  "USD",
  "EUR",
  "GBP",
  "AED",
  "CAD",
  "AUD",
  "JPY",
];

function headings(p: Profile): [string, string] {
  const name = p.name.trim() ? ", " + p.name.trim() : "";
  const map: [string, string][] = [
    ["", ""],
    [
      "What's your biggest money goal?",
      "Choose what matters most to you right now.",
    ],
    [
      "What's getting\nin the way?",
      "Everyone's money habits are different. What sounds most like you?",
    ],
    [
      "When would you like to see progress?",
      "There's no pressure. We'll help you get started at your own pace.",
    ],
    ["What should Zeno\ncall you?", "Let's make this feel personal."],
    [
      "Let's set your\nstarting point.",
      "A few basics will help Zeno make your money easier to understand.",
    ],
    ["Here's how Zeno can help you" + name + ".", ""],
    [
      "Your money.\nYour privacy.",
      "Your financial records stay on your device by default, so you stay in control.",
    ],
    [
      "Let's get Zeno ready.",
      "Quick optional setup. Change anytime in Settings.",
    ],
    ["You're all set" + name + "!", "Your personal finance space is ready."],
  ];
  return map[p.step] ?? ["", ""];
}

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const { width: w, height: h } = useWindowDimensions();
  const t = useT();
  const { say, quiet } = useVoice();

  const {
    completeOnboarding,
    updateSettings,
    quickAddSettings,
    settings,
  } = useFinance();

  const [p, setP] = useState<Profile>(() => {
    const initialCurrencyIdx = Math.max(
      0,
      CURRENCY_INDEX_TO_CODE.indexOf(settings.currency || "INR"),
    );
    return {
      ...blank,
      name: settings.profileName || "",
      currency: initialCurrencyIdx,
    };
  });
  const [draftHydrated, setDraftHydrated] = useState(false);
  const [direction, setDirection] = useState(1);
  const [sheet, setSheet] = useState("");
  const [ageGroup, setAgeGroup] = useState<AgeEligibilityGroup | null>(null);
  const [quickAddVisited, setQuickAddVisited] = useState(false);
  const [disclosureVisible, setDisclosureVisible] = useState(false);
  const [tutorialVisible, setTutorialVisible] = useState(false);
  const [tutorialFeature, setTutorialFeature] = useState<TutorialFeature>("quick_add");
  const [launching, setLaunching] = useState(false);
  const launchingRef = useRef(false);

  const step = p.step;
  const small = h < 760;
  const compact = h < 685;

  const patch: Patch = useCallback((values) => {
    setP((old) => ({ ...old, ...values }));
  }, []);

  // Hydrate existing onboarding draft
  useEffect(() => {
    let active = true;
    loadOnboardingDraft().then((draft) => {
      if (!active) return;
      if (draft) {
        const goalIdx = draft.goal ? GOAL_INDEX_TO_ID.indexOf(draft.goal) : -1;
        const timeIdx = draft.timeline ? TIME_INDEX_TO_ID.indexOf(draft.timeline) : -1;
        const currIdx = draft.currency
          ? Math.max(0, CURRENCY_INDEX_TO_CODE.indexOf(draft.currency))
          : 0;
        const clampedStep =
          typeof draft.step === "number" && draft.step >= 0 && draft.step <= 9
            ? draft.step
            : 0;
        setP((old) => ({
          ...old,
          step: clampedStep,
          goal: goalIdx >= 0 ? goalIdx : old.goal,
          time: timeIdx >= 0 ? timeIdx : old.time,
          name: draft.name ?? old.name,
          currency: currIdx,
          budget: draft.monthlyBudget ?? old.budget,
        }));
        if (draft.ageGroup === "under_18" || draft.ageGroup === "adult") {
          setAgeGroup(draft.ageGroup);
        }
        if (draft.quickAddVisited) {
          setQuickAddVisited(true);
        }
      }
      setDraftHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist draft cleanly
  useEffect(() => {
    if (!draftHydrated || step >= 10) return;
    const goalId = p.goal >= 0 ? GOAL_INDEX_TO_ID[p.goal] : undefined;
    const timeId = p.time >= 0 ? TIME_INDEX_TO_ID[p.time] : undefined;
    const currencyCode = CURRENCY_INDEX_TO_CODE[p.currency] || "INR";
    const challengeLabel =
      p.goal >= 0 && p.challenge >= 0
        ? goals[p.goal]?.choices[p.challenge]
        : undefined;

    void saveOnboardingDraft({
      step: Math.min(step, 9),
      goal: goalId,
      challenge: challengeLabel,
      timeline: timeId,
      name: p.name,
      ageGroup,
      currency: currencyCode,
      monthlyBudget: p.budget,
      budgetSkipped: !p.budget,
      quickAddVisited,
    });
  }, [draftHydrated, step, p.goal, p.challenge, p.time, p.name, p.currency, p.budget, ageGroup, quickAddVisited]);

  // Refresh real Android permission statuses for Step 8 (Setup)
  const refreshRealFeatureStatuses = useCallback(async () => {
    try {
      const [readiness, notifStatus] = await Promise.all([
        checkOnboardingReadiness(quickAddSettings, quickAddVisited),
        getNotificationPermissionStatus(),
      ]);

      const mapStatus = (s: string): Status => {
        if (s === "ready") return "Ready";
        if (s === "permission_needed" || s === "partially_configured") {
          return "Permission needed";
        }
        return "Not configured";
      };

      const nextFeatures: Feature[] = [
        { state: mapStatus(readiness.quickAdd), methods: [] },
        { state: mapStatus(readiness.smartAutoTrack), methods: [] },
        { state: mapStatus(readiness.zenoMoments), methods: [] },
        {
          state: notifStatus.granted ? "Ready" : "Not configured",
          methods: [],
        },
      ];
      setP((old) => ({ ...old, features: nextFeatures }));
    } catch {
      // Non-fatal
    }
  }, [quickAddSettings, quickAddVisited]);

  useFocusEffect(
    useCallback(() => {
      if (step === 8 || step === 9) {
        void refreshRealFeatureStatuses();
      }
    }, [step, refreshRealFeatureStatuses]),
  );

  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState: AppStateStatus) => {
      if (nextState === "active" && (step === 8 || step === 9)) {
        void refreshRealFeatureStatuses();
      }
    });
    return () => sub.remove();
  }, [step, refreshRealFeatureStatuses]);

  const go = useCallback(
    (s: number, values: Partial<Profile> = {}) => {
      Keyboard.dismiss();
      if (s <= step) quiet();
      else if (s === 1) say("go");
      else if (s === 3) say("pace");
      else if (s === 5) say(p.name.trim() ? "name" : "budget");
      else if (s === 9) say("ready");
      else if (s === 10) say("yay");
      setSheet("");
      setDirection(s < step ? -1 : 1);
      setP((old) => ({ ...old, ...values, step: s }));
    },
    [step, p.name, quiet, say],
  );

  const handleBack = useCallback(() => {
    if (sheet) {
      setSheet("");
      return true;
    }
    if (step === 10) return true;
    if (step > 0 && step < 10) {
      go(step - 1);
      return true;
    }
    return false;
  }, [sheet, step, go]);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", handleBack);
    return () => sub.remove();
  }, [handleBack]);

  const toggleTheme = useCallback(() => {
    void updateSettings({ appearance: t.dark ? "light" : "dark" });
  }, [t.dark, updateSettings]);

  const handleOpenRealSetup = useCallback(
    async (index: number) => {
      if (index === 0) {
        // Quick Add: show tutorial video popup -> redirect to Accessibility Settings
        setQuickAddVisited(true);
        setTutorialFeature("quick_add");
        setTutorialVisible(true);
        return;
      }
      if (index === 1) {
        // Smart Auto-Track: show tutorial video popup -> redirect to Notification Access Settings
        setTutorialFeature("smart_track");
        setTutorialVisible(true);
        return;
      }
      if (index === 2) {
        // Zeno Moments
        if (!ZenoMomentsService.isSupported()) {
          Alert.alert(
            "Android Feature",
            "Floating Zeno Moments overlays are available on Android devices.",
          );
          return;
        }
        const granted = await ZenoMomentsService.isOverlayPermissionGranted();
        if (granted) {
          router.push("/zeno-moments");
        } else {
          router.push("/zeno-moments-permission?fromOnboarding=true");
        }
        return;
      }
      if (index === 3) {
        // Notifications
        const granted = await requestNotificationPermission();
        if (granted) {
          const prefs = await getNotificationPreferences();
          await saveNotificationPreferences({ ...prefs, enabled: true });
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
        await refreshRealFeatureStatuses();
      }
    },
    [refreshRealFeatureStatuses],
  );

  const runRealFinish = useCallback(async () => {
    if (launchingRef.current) return;
    launchingRef.current = true;
    setLaunching(true);

    try {
      const currencyCode = CURRENCY_INDEX_TO_CODE[p.currency] || "INR";
      const trimmedName = p.name.trim();
      const goalId = p.goal >= 0 ? GOAL_INDEX_TO_ID[p.goal] : undefined;
      const timeId = p.time >= 0 ? TIME_INDEX_TO_ID[p.time] : undefined;
      const challengeLabel =
        p.goal >= 0 && p.challenge >= 0
          ? goals[p.goal]?.choices[p.challenge]
          : undefined;

      if (trimmedName || settings.currency !== currencyCode) {
        await updateSettings({
          ...(trimmedName ? { profileName: trimmedName } : {}),
          currency: currencyCode,
        });
      }

      if (p.budget && validAmount(p.budget)) {
        await AsyncStorage.setItem(BUDGET_STORAGE_KEY, String(Number(p.budget)));
      }

      await saveOnboardingPersonalization({
        goal: goalId,
        challenge: challengeLabel,
        timeline: timeId,
      });
    } catch (err) {
      launchingRef.current = false;
      setLaunching(false);
      throw err;
    }
  }, [p, settings.currency, updateSettings]);

  const handleLaunchComplete = useCallback(async () => {
    const currencyCode = CURRENCY_INDEX_TO_CODE[p.currency] || "INR";
    try {
      await completeOnboarding({
        currency: currencyCode,
        defaultAccountType: "CASH",
      });
      await clearOnboardingDraft();
    } finally {
      router.replace("/(tabs)");
    }
  }, [p.currency, completeOnboarding]);

  const handleStart = useCallback(() => {
    void recordLegalAcceptance(
      CURRENT_TERMS_VERSION.version,
      CURRENT_POLICY_VERSION.version,
    );
    go(1);
  }, [go]);

  const skip = () => {
    if (step === 2) go(3, { challenge: -1 });
    if (step === 4) go(5, { name: "" });
    if (step === 5) go(6, { budget: "" });
    if (step === 8)
      go(9, {
        features: p.features.map((v) =>
          v.state === "Ready" ? v : { methods: [], state: "Skipped" },
        ),
      });
  };

  const next = () =>
    go(
      step + 1,
      step === 4
        ? { name: p.name.trim() }
        : step === 5
          ? { budget: p.budget ? String(+p.budget) : "" }
          : {},
    );

  const disabled =
    step === 1
      ? p.goal < 0
      : step === 2
        ? p.challenge < 0
        : step === 3
          ? p.time < 0
          : step === 4
            ? !p.name.trim() || ageGroup !== "adult"
            : step === 5
              ? !!p.budget && !validAmount(p.budget)
              : false;

  const [title, desc] = headings(p);
  const align = step === 1 || step === 3 || step === 9 ? "center" : "left";
  const hero = step === 1 || step === 9;
  const icon = step === 9 ? 5 : p.goal < 0 ? 8 : p.goal;
  const active = step === 1 ? p.goal >= 0 : p.challenge >= 0;

  if (step === 0) {
    return (
      <Frame toggle={toggleTheme} reset={() => go(0)} chat={false}>
        <Welcome
          w={w}
          h={h}
          top={insets.top}
          bottom={insets.bottom}
          onStart={handleStart}
          signIn={() => router.push("/(auth)/login")}
          ai={() => router.push("/(tabs)/ai")}
          footer={
            <Text style={[styles.welcomeLegalText, { color: t.muted }]}>
              By continuing, you agree to our{" "}
              <Text
                onPress={() => router.push("/terms" as never)}
                style={[styles.welcomeLegalLink, { color: t.ink }]}
                accessibilityRole="link"
              >
                Terms &amp; Conditions
              </Text>{" "}
              and acknowledge our{" "}
              <Text
                onPress={() => router.push("/privacy" as never)}
                style={[styles.welcomeLegalLink, { color: t.ink }]}
                accessibilityRole="link"
              >
                Privacy Policy
              </Text>
              .
            </Text>
          }
        />
      </Frame>
    );
  }

  if (step === 10) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        <OnboardingLoadingScreen
          visible={true}
          onInitialize={runRealFinish}
          onComplete={() => void handleLaunchComplete()}
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1, paddingTop: insets.top }}
      >
        <LinearGradient
          pointerEvents="none"
          colors={
            t.dark
              ? ["#14332f", t.bg]
              : [
                  step === 2
                    ? "#d6f4e9"
                    : step === 3
                      ? "#def4ff"
                      : step === 4
                        ? "#fff1d6"
                        : "#d9f9ee",
                  t.bg,
                ]
          }
          style={[absolute, { height: step === 2 ? "100%" : "53%" }]}
        />

        {/* Top navigation header */}
        <View style={[row, { paddingHorizontal: 14, gap: 7, height: 48 }]}>
          <Tap
            label="Back"
            onPress={handleBack}
            style={[
              center,
              {
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: t.dark ? "#ffffff13" : "#ffffff95",
              },
            ]}
          >
            <ChevronLeft color={t.ink} />
          </Tap>
          <View style={{ flex: 1 }}>
            <Meter
              height={6}
              initial={Math.min(1, (step - direction) / 9)}
              fraction={step / 9}
            />
          </View>
          <VoiceToggle />
          <Tap
            label="Switch theme"
            style={[center, { width: 44, height: 44 }]}
            onPress={toggleTheme}
          >
            {t.dark ? (
              <Sun size={20} color={t.ink} />
            ) : (
              <Moon size={20} color={t.ink} />
            )}
          </Tap>
        </View>

        <Enter key={step} direction={direction} style={{ flex: 1 }}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={{
              paddingHorizontal: w < 360 ? 17 : 21,
              paddingTop: hero ? 4 : 13,
              paddingBottom: 20,
              gap: step === 1 || step === 5 ? 15 : 22,
            }}
          >
            <View style={{ gap: step === 1 ? 5 : 10 }}>
              {hero && (
                <Mood
                  size={step === 9 ? 115 : compact ? 64 : small ? 76 : 95}
                  pose={step === 9 ? 3 : active ? [4, 1, 6, 5, 3][p.goal] : 2}
                  icon={icon}
                />
              )}
              <View style={[row, { gap: 6 }]}>
                <Reveal
                  weight="Black"
                  align={align}
                  size={small ? 27 : step === 1 ? 29 : 31}
                  style={{ flex: 1 }}
                >
                  {title}
                </Reveal>
                {(step === 6 || step === 7 || step === 8) && (
                  <View>
                    <Buddy size={77} pose={step === 6 ? 4 : step === 7 ? 5 : 0} />
                    <View
                      pointerEvents="none"
                      style={{ position: "absolute", bottom: 0, right: 1 }}
                    >
                      <Sticker
                        i={step === 6 ? p.goal : step === 7 ? 6 : 7}
                        size={34}
                      />
                    </View>
                  </View>
                )}
              </View>

              {step === 2 ? (
                <View
                  style={[
                    row,
                    { alignItems: "flex-start", gap: 7, marginTop: 3 },
                  ]}
                >
                  <Buddy size={69} pose={active ? 5 : 2} />
                  <View
                    style={{
                      flex: 1,
                      padding: 14,
                      backgroundColor: t.button,
                      borderRadius: 22,
                      borderTopLeftRadius: 4,
                    }}
                  >
                    <Reveal delay={270} pace={28} size={15} color={t.buttonText}>
                      {desc}
                    </Reveal>
                  </View>
                </View>
              ) : (
                !!desc && (
                  <Reveal
                    delay={275}
                    pace={30}
                    align={align}
                    color={t.muted}
                    size={step === 1 ? 14 : 16}
                  >
                    {desc}
                  </Reveal>
                )
              )}
            </View>

            {(step === 1 || step === 2) && <Choices p={p} patch={patch} />}

            {step >= 3 && (
              <Enter delay={360}>
                {step === 3 && <Timeline p={p} patch={patch} />}

                {step === 4 && (
                  <View style={{ gap: 18 }}>
                    <Identity p={p} patch={patch} next={() => { if (!disabled) next(); }} />
                    <View style={styles.ageSelectorWrap}>
                      <T size={13} weight="Bold" color={t.muted}>
                        Age range
                      </T>
                      <View style={styles.ageChipRow}>
                        {(
                          [
                            { id: "under_18", label: "Under 18" },
                            { id: "adult", label: "18 or older" },
                          ] as const
                        ).map((opt) => {
                          const selected = ageGroup === opt.id;
                          return (
                            <Pressable
                              key={opt.id}
                              onPress={() => {
                                Keyboard.dismiss();
                                void Haptics.selectionAsync();
                                setAgeGroup(opt.id);
                              }}
                              accessibilityRole="button"
                              accessibilityState={{ selected }}
                              style={({ pressed }) => [
                                styles.ageChip,
                                {
                                  backgroundColor: selected ? t.soft : t.card,
                                  borderColor: selected ? t.green : t.line,
                                  transform: [{ scale: pressed ? 0.97 : 1 }],
                                },
                              ]}
                            >
                              <T
                                size={14}
                                weight="Bold"
                                color={selected ? t.green : t.ink}
                              >
                                {opt.label}
                              </T>
                            </Pressable>
                          );
                        })}
                      </View>
                      {ageGroup === "under_18" ? (
                        <T size={12} color={t.danger} align="center">
                          Zeno Finance is currently available only to users aged 18 or older.
                        </T>
                      ) : null}
                    </View>
                  </View>
                )}

                {step === 5 && (
                  <Budget
                    p={p}
                    patch={patch}
                    open={() => setSheet("currency")}
                  />
                )}

                {step === 6 && <Preview p={p} />}
                {step === 7 && <Privacy />}
                {step === 8 && (
                  <Setup
                    p={p}
                    open={(idx) => void handleOpenRealSetup(idx)}
                    preview={() => router.push("/zeno-moments")}
                  />
                )}
                {step === 9 && <Summary p={p} />}
              </Enter>
            )}
          </ScrollView>
        </Enter>

        {/* Bottom CTA pinned at a consistent vertical position across every step */}
        <View
          style={{
            paddingHorizontal: 22,
            paddingTop: 10,
            paddingBottom: Math.max(insets.bottom + 8, 16),
            backgroundColor: t.bg,
          }}
        >
          <Button
            title={
              step === 7
                ? "Continue to setup"
                : step === 9
                  ? launching
                    ? "Launching..."
                    : "Launch Zeno"
                  : "Continue"
            }
            disabled={disabled || launching}
            arrow={step === 9}
            onPress={next}
          />
          <View style={{ height: 42, justifyContent: "center" }}>
            {[2, 5, 8].includes(step) ? (
              <LinkButton
                label={step === 8 ? "Set up later" : "Skip for now"}
                action={skip}
              />
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Currency picker sheet */}
      {sheet === "currency" && (
        <Sheet title="Choose currency" close={() => setSheet("")}>
          <View style={{ gap: 8 }}>
            {currencies.map((c, idx) => {
              const selected = p.currency === idx;
              return (
                <Tap
                  key={c[0]}
                  onPress={() => {
                    patch({ currency: idx });
                    setSheet("");
                  }}
                  style={[
                    row,
                    {
                      justifyContent: "space-between",
                      padding: 14,
                      borderRadius: 16,
                      backgroundColor: selected ? t.soft : t.card,
                      borderWidth: 1,
                      borderColor: selected ? t.green : t.line,
                    },
                  ]}
                >
                  <T weight={selected ? "Heavy" : "Book"}>
                    {c[2]} {c[0]} · {c[1]}
                  </T>
                </Tap>
              );
            })}
          </View>
        </Sheet>
      )}

      <TutorialVideoModal
        visible={tutorialVisible}
        feature={tutorialFeature}
        onClose={() => {
          setTutorialVisible(false);
          void refreshRealFeatureStatuses();
        }}
        onSuccess={() => {
          setTutorialVisible(false);
          void refreshRealFeatureStatuses();
        }}
      />

      <AccessibilityDisclosureModal
        visible={disclosureVisible}
        onAgree={() => {
          setDisclosureVisible(false);
          router.push("/quick-add-settings");
        }}
        onDecline={() => setDisclosureVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  welcomeLegalText: {
    fontSize: 11.5,
    lineHeight: 16,
    textAlign: "center",
    paddingHorizontal: 10,
    paddingTop: 2,
  },
  welcomeLegalLink: {
    fontWeight: "500",
    textDecorationLine: "underline",
  },
  ageSelectorWrap: {
    alignItems: "center",
    gap: 10,
  },
  ageChipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    width: "100%",
    justifyContent: "center",
  },
  ageChip: {
    flex: 1,
    minWidth: 120,
    minHeight: 46,
    borderRadius: 14,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
});
