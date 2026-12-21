import { useCallback, useEffect } from "react";
import { Platform } from "react-native";
import * as Haptics from "expo-haptics";
import {
  cancelAnimation,
  Easing,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

export const REVEAL_EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
export const REVEAL_EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);

export interface GoalRevealTimeline {
  /** 0 -> 1 over 450ms starting at 580ms: hero container & outline entrance */
  heroEntrance: SharedValue<number>;
  /** 0 -> 1 over 700ms starting at 700ms: secondary elements / scattered icons / coins */
  phaseOne: SharedValue<number>;
  /** 0 -> 1 over 900ms starting at 1300ms: primary SVG stroke / arc / liquid fill / morph */
  phaseTwo: SharedValue<number>;
  /** 0 -> 1 over 600ms starting at 2200ms: budget number / checkmark / confirmation reveal */
  phaseThree: SharedValue<number>;
  /** 0 -> 1 over 500ms starting at 2800ms: outcome text & timeline focus reveal */
  outcomeProgress: SharedValue<number>;
  /** 0 -> 1 -> 0 pulse at 2600ms */
  accentPulse: SharedValue<number>;
  /** Continuous 0 -> 1 -> 0 idle breathing cycle (4000ms) after entrance */
  idleBreath: SharedValue<number>;
  reducedMotion: boolean;
}

const DEFAULT_MILESTONE_DELAYS = [1650, 2450] as const;

export function useGoalRevealAnimation({
  active,
  resetKey,
  milestoneDelays = DEFAULT_MILESTONE_DELAYS,
}: {
  active: boolean;
  resetKey: string;
  milestoneDelays?: readonly number[];
}): GoalRevealTimeline {
  const reducedMotion = Boolean(useReducedMotion());

  const heroEntrance = useSharedValue(reducedMotion ? 1 : 0);
  const phaseOne = useSharedValue(reducedMotion ? 1 : 0);
  const phaseTwo = useSharedValue(reducedMotion ? 1 : 0);
  const phaseThree = useSharedValue(reducedMotion ? 1 : 0);
  const outcomeProgress = useSharedValue(reducedMotion ? 1 : 0);
  const accentPulse = useSharedValue(0);
  const idleBreath = useSharedValue(0);
  const isMountedAndActive = useSharedValue(active ? 1 : 0);

  const triggerSubtleHaptic = useCallback((kind: "selection" | "impact") => {
    if (Platform.OS === "web") return;
    if (kind === "impact") {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
        () => {},
      );
    } else {
      void Haptics.selectionAsync().catch(() => {});
    }
  }, []);

  useEffect(() => {
    isMountedAndActive.set(active ? 1 : 0);

    const all = [
      heroEntrance,
      phaseOne,
      phaseTwo,
      phaseThree,
      outcomeProgress,
      accentPulse,
      idleBreath,
    ];

    if (reducedMotion) {
      all.forEach((sv) => cancelAnimation(sv));
      heroEntrance.set(1);
      phaseOne.set(1);
      phaseTwo.set(1);
      phaseThree.set(1);
      outcomeProgress.set(1);
      accentPulse.set(0);
      idleBreath.set(0);
      return;
    }

    if (!active) {
      all.forEach((sv) => {
        cancelAnimation(sv);
        sv.set(0);
      });
      return;
    }

    // Reset before starting fresh entrance
    all.forEach((sv) => {
      cancelAnimation(sv);
      sv.set(0);
    });

    // Coordinated 0-3400ms entrance choreography
    heroEntrance.set(
      withDelay(580, withTiming(1, { duration: 480, easing: REVEAL_EASE_OUT })),
    );
    phaseOne.set(
      withDelay(700, withTiming(1, { duration: 650, easing: REVEAL_EASE_OUT })),
    );
    phaseTwo.set(
      withDelay(
        1300,
        withTiming(1, { duration: 900, easing: REVEAL_EASE_IN_OUT }),
      ),
    );
    phaseThree.set(
      withDelay(
        2200,
        withTiming(1, { duration: 550, easing: REVEAL_EASE_OUT }),
      ),
    );
    outcomeProgress.set(
      withDelay(
        2800,
        withTiming(1, { duration: 500, easing: REVEAL_EASE_OUT }),
      ),
    );
    accentPulse.set(
      withDelay(
        2550,
        withSequence(
          withTiming(1, { duration: 180, easing: REVEAL_EASE_OUT }),
          withTiming(0, { duration: 240, easing: REVEAL_EASE_OUT }),
        ),
      ),
    );

    // Gentle UI-thread idle breathing cycle starting after entrance settles
    idleBreath.set(
      withDelay(
        3350,
        withRepeat(
          withSequence(
            withTiming(1, { duration: 2000, easing: REVEAL_EASE_IN_OUT }),
            withTiming(0, { duration: 2000, easing: REVEAL_EASE_IN_OUT }),
          ),
          -1,
          false,
        ),
      ),
    );

    // Subtle milestone haptics (max 2-3 per entrance, never during idle)
    const timers: ReturnType<typeof setTimeout>[] = [];
    milestoneDelays.slice(0, 3).forEach((ms, idx) => {
      const t = setTimeout(() => {
        if (isMountedAndActive.get() === 1) {
          triggerSubtleHaptic(
            idx === milestoneDelays.length - 1 ? "impact" : "selection",
          );
        }
      }, ms);
      timers.push(t);
    });

    return () => {
      isMountedAndActive.set(0);
      timers.forEach(clearTimeout);
      all.forEach((sv) => cancelAnimation(sv));
    };
  }, [
    active,
    resetKey,
    reducedMotion,
    heroEntrance,
    phaseOne,
    phaseTwo,
    phaseThree,
    outcomeProgress,
    accentPulse,
    idleBreath,
    isMountedAndActive,
    triggerSubtleHaptic,
    milestoneDelays,
  ]);

  return {
    heroEntrance,
    phaseOne,
    phaseTwo,
    phaseThree,
    outcomeProgress,
    accentPulse,
    idleBreath,
    reducedMotion,
  };
}
