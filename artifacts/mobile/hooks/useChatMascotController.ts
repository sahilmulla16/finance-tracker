import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, type AppStateStatus } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import type { AIMascotState, AIStructuredResponse } from "@/services/ai/aiTypes";
import {
  MASCOT_ANIMATION_REGISTRY,
  type MascotAnimationState,
} from "@/services/mascotRegistry";

const WAITING_THRESHOLD_MS = 1400;

export function resolveResponseMascotAnimation(
  response?: Pick<AIStructuredResponse, "mascotReaction" | "text" | "cards">,
): MascotAnimationState {
  if (!response) return "idle";
  const reaction = response.mascotReaction;
  const textLower = (response.text || "").toLowerCase();

  if (reaction === "OVER_BUDGET" || reaction === "NO_MONEY") {
    return "concerned";
  }
  if (reaction === "THINKING") {
    return "thinking";
  }
  if (
    textLower.includes("saved") ||
    textLower.includes("savings goal") ||
    textLower.includes("piggy")
  ) {
    return "saving";
  }
  if (
    textLower.includes("income") ||
    textLower.includes("salary") ||
    textLower.includes("earned")
  ) {
    return "income";
  }
  if (
    textLower.includes("goal reached") ||
    textLower.includes("congratulations") ||
    textLower.includes("milestone")
  ) {
    return "celebration";
  }
  if (
    (response.cards && response.cards.length > 0) ||
    reaction === "SUCCESS"
  ) {
    return "reviewing";
  }
  return "idle";
}

export function useChatMascotController({
  hasMessages,
  isThinking,
  isOutOfBudget,
}: {
  hasMessages: boolean;
  isThinking: boolean;
  isOutOfBudget: boolean;
}) {
  const isFocused = useIsFocused();
  const [appActive, setAppActive] = useState(
    AppState.currentState === "active",
  );
  const [heroState, setHeroState] = useState<MascotAnimationState>("greeting");
  const [latestResponseState, setLatestResponseState] =
    useState<MascotAnimationState>("idle");

  const greetingPlayedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const waitingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (waitingTimerRef.current) {
      clearTimeout(waitingTimerRef.current);
      waitingTimerRef.current = null;
    }
  }, []);

  // Track AppState to pause playback when backgrounded
  useEffect(() => {
    const sub = AppState.addEventListener("change", (next: AppStateStatus) => {
      setAppActive(next === "active");
    });
    return () => sub.remove();
  }, []);

  // Initial Greeting -> Idle when opening a new conversation (once per conversation)
  useEffect(() => {
    if (hasMessages) {
      greetingPlayedRef.current = true;
      return;
    }
    if (greetingPlayedRef.current) return;

    greetingPlayedRef.current = true;
    clearTimers();
    setHeroState("greeting");

    timerRef.current = setTimeout(() => {
      setHeroState(isOutOfBudget ? "concerned" : "idle");
      timerRef.current = null;
    }, MASCOT_ANIMATION_REGISTRY.greeting.durationMs);

    return clearTimers;
  }, [hasMessages, isOutOfBudget, clearTimers]);

  // Thinking -> Waiting (only if genuine long wait > 1400ms)
  useEffect(() => {
    if (!isThinking) {
      if (waitingTimerRef.current) {
        clearTimeout(waitingTimerRef.current);
        waitingTimerRef.current = null;
      }
      return;
    }

    clearTimers();
    setHeroState("thinking");
    setLatestResponseState("thinking");

    waitingTimerRef.current = setTimeout(() => {
      setHeroState("waiting");
      setLatestResponseState("waiting");
      waitingTimerRef.current = null;
    }, WAITING_THRESHOLD_MS);

    return () => {
      if (waitingTimerRef.current) {
        clearTimeout(waitingTimerRef.current);
        waitingTimerRef.current = null;
      }
    };
  }, [isThinking, clearTimers]);

  const triggerResponseReaction = useCallback(
    (reaction: MascotAnimationState) => {
      clearTimers();
      setHeroState(reaction);
      setLatestResponseState(reaction);

      const entry = MASCOT_ANIMATION_REGISTRY[reaction];
      if (entry.isOneShotReaction) {
        timerRef.current = setTimeout(() => {
          setHeroState("idle");
          setLatestResponseState("idle");
          timerRef.current = null;
        }, entry.durationMs);
      }
    },
    [clearTimers],
  );

  const resetForNewConversation = useCallback(() => {
    clearTimers();
    greetingPlayedRef.current = false;
    setHeroState("greeting");
    setLatestResponseState("idle");
    timerRef.current = setTimeout(() => {
      greetingPlayedRef.current = true;
      setHeroState(isOutOfBudget ? "concerned" : "idle");
      timerRef.current = null;
    }, MASCOT_ANIMATION_REGISTRY.greeting.durationMs);
  }, [clearTimers, isOutOfBudget]);

  const cancelReactions = useCallback(() => {
    clearTimers();
    setHeroState("idle");
    setLatestResponseState("idle");
  }, [clearTimers]);

  useEffect(() => {
    if (!isFocused || !appActive) {
      clearTimers();
    }
  }, [isFocused, appActive, clearTimers]);

  useEffect(() => clearTimers, [clearTimers]);

  return {
    isPlaying: isFocused && appActive,
    heroState,
    latestResponseState,
    triggerResponseReaction,
    resetForNewConversation,
    cancelReactions,
  };
}

export function mapAiMascotStateToAnimation(
  state: AIMascotState,
): MascotAnimationState {
  switch (state) {
    case "THINKING":
      return "thinking";
    case "OVER_BUDGET":
    case "NO_MONEY":
      return "concerned";
    case "SUCCESS":
      return "reviewing";
    case "IDLE":
    case "ERROR":
    case "WARNING":
    case "LISTENING":
    default:
      return "idle";
  }
}
