import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Animated,
  Dimensions,
  BackHandler,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { spacing, radius, fontWeight } from "@/constants/tokens";
import { MascotGuide, MascotType } from "@/components/MascotGuide";
import { AnimatedGradientBackground } from "@/components/onboarding/AnimatedGradientBackground";
import { useColors } from "@/hooks/useColors";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

export interface OnboardingLoadingScreenProps {
  visible: boolean;
  onInitialize: () => Promise<void>;
  onComplete: () => void;
}

interface ProgressStage {
  percent: number;
  mascot: MascotType;
  label: string;
  duration: number; // ms to glide to this percentage
  holdMs: number; // ms to pause so the user perceives the stage
}

// 5 Targeted Progressive Milestones matching user specification:
// 25% -> 50% -> 55% -> 70% -> 100%
// Only 3 mascots used: "thinking", "checklist", and "completed"
const PROGRESS_STAGES: ProgressStage[] = [
  {
    percent: 25,
    mascot: "thinking",
    label: "Preparing your space...",
    duration: 700,
    holdMs: 200,
  },
  {
    percent: 50,
    mascot: "checklist",
    label: "Setting up your wallet...",
    duration: 750,
    holdMs: 200,
  },
  {
    percent: 55,
    mascot: "checklist",
    label: "Securing offline vault...",
    duration: 450,
    holdMs: 150,
  },
  {
    percent: 70,
    mascot: "checklist",
    label: "Finalizing your space...",
    duration: 700,
    holdMs: 200,
  },
  {
    percent: 100,
    mascot: "completed",
    label: "Welcome to Zeno!",
    duration: 700,
    holdMs: 450,
  },
];

/**
 * Premium Progressive Loader for Launching Zeno.
 *
 * Mascot Sequence (Exactly 3 mascots):
 * - 0% -> 25%   (Mascot: "thinking"  | "Preparing your space...")
 * - 25% -> 70%  (Mascot: "checklist" | "Setting up your wallet...", "Securing offline vault...", "Finalizing your space...")
 * - 70% -> 100% (Mascot: "completed" | "Welcome to Zeno!")
 */
export function OnboardingLoadingScreen({
  visible,
  onInitialize,
  onComplete,
}: OnboardingLoadingScreenProps) {
  const baseColors = useColors();
  const isDark = baseColors.isDark;
  const accentColor = isDark ? "#95f1c9" : "#074d40";
  const onAccentColor = isDark ? "#082b22" : "#ffffff";
  const colors = { ...baseColors, primary: accentColor, onPrimary: onAccentColor };

  const [currentMascot, setCurrentMascot] = useState<MascotType>("thinking");
  const [currentLabel, setCurrentLabel] = useState<string>("Preparing your space...");
  const [displayPercent, setDisplayPercent] = useState<number>(0);
  const displayPercentRef = useRef<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Animated progress (0 to 100)
  const progressAnim = useRef(new Animated.Value(0)).current;
  const statusOpacity = useRef(new Animated.Value(1)).current;
  const isRunningRef = useRef(false);
  const isCompletedRef = useRef(false);

  // Prevent back button during initialization
  useEffect(() => {
    if (!visible) return;
    const backSub = BackHandler.addEventListener("hardwareBackPress", () => true);
    return () => backSub.remove();
  }, [visible]);

  // Status text crossfade transition
  const transitionStatusText = useCallback(
    (newLabel: string) => {
      Animated.sequence([
        Animated.timing(statusOpacity, {
          toValue: 0.15,
          duration: 120,
          useNativeDriver: true,
        }),
        Animated.timing(statusOpacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
      setCurrentLabel(newLabel);
    },
    [statusOpacity],
  );

  const startProgressSequence = useCallback(async () => {
    if (isRunningRef.current) return;
    isRunningRef.current = true;
    isCompletedRef.current = false;
    setErrorMessage(null);
    displayPercentRef.current = 0;
    setDisplayPercent(0);
    progressAnim.setValue(0);
    statusOpacity.setValue(1);
    setCurrentMascot("thinking");
    setCurrentLabel("Preparing your space...");

    const startTime = Date.now();
    let initError: Error | null = null;

    // Start background initialization task concurrently
    const initPromise = (async () => {
      try {
        await onInitialize();
      } catch (err: any) {
        initError = err instanceof Error ? err : new Error(String(err));
      }
    })();

    // Run through the progressive stages: 25% -> 50% -> 55% -> 70% -> 100%
    for (let i = 0; i < PROGRESS_STAGES.length; i++) {
      const stage = PROGRESS_STAGES[i];

      // Shift mascot cleanly (no pop animation) and transition status text
      setCurrentMascot(stage.mascot);
      transitionStatusText(stage.label);

      // Glide progress bar to the stage target percent
      Animated.timing(progressAnim, {
        toValue: stage.percent,
        duration: stage.duration,
        useNativeDriver: false,
      }).start();

      // Smoothly tick visible percentage counter step by step over stage duration
      const startPercent = displayPercentRef.current;
      const targetPercent = stage.percent;
      const percentDelta = Math.max(targetPercent - startPercent, 1);
      const stepInterval = Math.max(Math.floor(stage.duration / percentDelta), 16);

      let currentStep = startPercent;
      const percentTimer = setInterval(() => {
        currentStep += 1;
        if (currentStep >= targetPercent) {
          currentStep = targetPercent;
          clearInterval(percentTimer);
        }
        displayPercentRef.current = currentStep;
        setDisplayPercent(currentStep);
      }, stepInterval);

      // Haptic feedback
      if (stage.percent < 100) {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } else {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }

      // Wait for the glide + hold duration
      await new Promise((r) => setTimeout(r, stage.duration + stage.holdMs));
      clearInterval(percentTimer);
      displayPercentRef.current = stage.percent;
      setDisplayPercent(stage.percent);

      if (initError) {
        handleFail(initError);
        return;
      }
    }

    // Await background initialization task to ensure persistence
    await initPromise;
    if (initError) {
      handleFail(initError);
      return;
    }

    // Enforce minimum 1500ms duration
    const elapsed = Date.now() - startTime;
    if (elapsed < 1500) {
      await new Promise((r) => setTimeout(r, 1500 - elapsed));
    }

    isCompletedRef.current = true;
    isRunningRef.current = false;
    onComplete();
  }, [
    onInitialize,
    onComplete,
    progressAnim,
    statusOpacity,
    transitionStatusText,
  ]);

  const handleFail = (err: Error) => {
    isRunningRef.current = false;
    setErrorMessage(err.message || "Something went wrong while setting up Zeno.");
    setCurrentMascot("thinking");
    setCurrentLabel("Something went wrong while setting up Zeno.");
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  };

  useEffect(() => {
    if (visible && !isRunningRef.current && !isCompletedRef.current) {
      void startProgressSequence();
    }
  }, [visible, startProgressSequence]);

  if (!visible) return null;

  const progressPercentWidth = progressAnim.interpolate({
    inputRange: [0, 100],
    outputRange: ["0%", "100%"],
  });

  return (
    <View
      style={[
        styles.overlayContainer,
        { backgroundColor: colors.canvas },
      ]}
    >
      <AnimatedGradientBackground
        step={10}
        isDark={isDark}
        primaryColor={colors.primary}
      />
      <View style={styles.centerContent}>
        {/* Clean Mascot Box without pop animation */}
        <View style={styles.mascotBox}>
          <MascotGuide
            mascot={currentMascot}
            size={currentMascot === "checklist" ? 210 : 180}
            floating={false}
            glow={false}
            priority="high"
          />
        </View>

        {/* Status Text and Percentage Progress Row */}
        <Animated.View style={[styles.statusWrapper, { opacity: statusOpacity }]}>
          <Text
            style={[
              styles.statusText,
              { color: errorMessage ? "#FF5555" : colors.fg },
            ]}
          >
            {currentLabel}
          </Text>
          {!errorMessage && (
            <Text style={[styles.percentBadgeText, { color: accentColor }]}>
              {displayPercent}%
            </Text>
          )}
        </Animated.View>

        {/* Slim Horizontal Progress Bar */}
        {!errorMessage ? (
          <View
            style={[
              styles.progressTrack,
              {
                backgroundColor: isDark ? "#1C2420" : "#E2E8F0",
              },
            ]}
          >
            <Animated.View
              style={[
                styles.progressBarFill,
                {
                  width: progressPercentWidth,
                  backgroundColor: accentColor,
                },
              ]}
            />
          </View>
        ) : (
          /* Error State: Retry Button */
          <View style={styles.errorArea}>
            <Text
              style={[
                styles.errorSubtext,
                { color: isDark ? "#9AA5A0" : "#5B6575" },
              ]}
            >
              Please check your connection and tap below to retry.
            </Text>

            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                void startProgressSequence();
              }}
              style={({ pressed }) => [
                styles.retryPillBtn,
                { backgroundColor: colors.primary },
                pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Retry Setup"
            >
              <Feather
                name="refresh-cw"
                size={16}
                color={colors.onPrimary}
                style={{ marginRight: 6 }}
              />
              <Text
                style={[
                  styles.retryBtnText,
                  { color: colors.onPrimary },
                ]}
              >
                Retry Setup
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlayContainer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing[6],
  },
  centerContent: {
    width: "100%",
    maxWidth: 320,
    alignItems: "center",
  },
  mascotBox: {
    marginBottom: spacing[5],
    alignItems: "center",
    justifyContent: "center",
    height: 190,
  },
  statusWrapper: {
    minHeight: 32,
    marginBottom: spacing[4],
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: spacing[2],
  },
  statusText: {
    fontSize: 16.5,
    fontWeight: "700",
    textAlign: "center",
    letterSpacing: -0.3,
  },
  percentBadgeText: {
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: -0.2,
    fontVariant: ["tabular-nums"],
  },
  progressTrack: {
    width: "100%",
    height: 7,
    borderRadius: 3.5,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 3.5,
  },
  errorArea: {
    alignItems: "center",
    marginTop: spacing[2],
    gap: spacing[3],
  },
  errorSubtext: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 18,
  },
  retryPillBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 46,
    paddingHorizontal: spacing[5],
    borderRadius: radius.full,
    marginTop: spacing[1],
  },
  retryBtnText: {
    fontSize: 15,
    fontWeight: "700",
  },
});
