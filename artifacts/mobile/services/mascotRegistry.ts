export type MascotAnimationState =
  | "idle"
  | "greeting"
  | "thinking"
  | "waiting"
  | "reviewing"
  | "saving"
  | "income"
  | "expenseRecorded"
  | "upcomingCommitments"
  | "concerned"
  | "celebration";

export interface MascotAnimationEntry {
  source: number;
  durationMs: number;
  isOneShotReaction: boolean;
  staticFallbackKey:
    | "idle"
    | "hello"
    | "thinking"
    | "okay"
    | "income-popup"
    | "completed"
    | "sad"
    | "welcome";
}

export const MASCOT_ANIMATION_REGISTRY: Record<
  MascotAnimationState,
  MascotAnimationEntry
> = {
  idle: {
    source: require("@/assets/images/mascots/mascot-webp/zeno-pet-idle.webp"),
    durationMs: 1100,
    isOneShotReaction: false,
    staticFallbackKey: "idle",
  },
  greeting: {
    source: require("@/assets/images/mascots/mascot-webp/zeno-pet-waving.webp"),
    durationMs: 1400, // 2 loops of 700ms waving before settling to idle
    isOneShotReaction: true,
    staticFallbackKey: "hello",
  },
  thinking: {
    source: require("@/assets/images/mascots/mascot-webp/zeno-new-magnifier-inspect.webp"),
    durationMs: 2210,
    isOneShotReaction: false,
    staticFallbackKey: "thinking",
  },
  waiting: {
    source: require("@/assets/images/mascots/mascot-webp/zeno-pet-waiting.webp"),
    durationMs: 1010,
    isOneShotReaction: false,
    staticFallbackKey: "thinking",
  },
  reviewing: {
    source: require("@/assets/images/mascots/mascot-webp/zeno-pet-review.webp"),
    durationMs: 2060, // 2 loops of 1030ms review before returning to idle
    isOneShotReaction: true,
    staticFallbackKey: "okay",
  },
  saving: {
    source: require("@/assets/images/mascots/mascot-webp/zeno-new-piggy-bank-deposit.webp"),
    durationMs: 2010,
    isOneShotReaction: true,
    staticFallbackKey: "completed",
  },
  income: {
    source: require("@/assets/images/mascots/mascot-webp/zeno-new-coin-catch.webp"),
    durationMs: 1850,
    isOneShotReaction: true,
    staticFallbackKey: "income-popup",
  },
  expenseRecorded: {
    source: require("@/assets/images/mascots/mascot-webp/zeno-new-receipt-stamp.webp"),
    durationMs: 2030,
    isOneShotReaction: true,
    staticFallbackKey: "okay",
  },
  upcomingCommitments: {
    source: require("@/assets/images/mascots/mascot-webp/zeno-new-wallet-card-tuck.webp"),
    durationMs: 2100,
    isOneShotReaction: true,
    staticFallbackKey: "welcome",
  },
  concerned: {
    source: require("@/assets/images/mascots/mascot-webp/zeno-pet-disappointed.webp"),
    durationMs: 1220,
    isOneShotReaction: true,
    staticFallbackKey: "sad",
  },
  celebration: {
    source: require("@/assets/images/mascots/mascot-webp/zeno-pet-jumping.webp"),
    durationMs: 1680, // 2 loops of 840ms jump
    isOneShotReaction: true,
    staticFallbackKey: "completed",
  },
};
