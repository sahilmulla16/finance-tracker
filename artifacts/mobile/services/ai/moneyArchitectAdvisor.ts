import AsyncStorage from "@react-native-async-storage/async-storage";
import { Transaction } from "@/context/FinanceContext";
import { MoneyArchitectState } from "./moneyArchitectEngine";

export const MONEY_ARCHITECT_REC_STORAGE_KEY = "@zeno_money_architect_rec_v1";

export const MIN_TRACKING_DAYS = 30;
export const MIN_VALID_TRANSACTIONS = 20;
export const SNOOZE_DURATION_DAYS = 7;
export const MONTHLY_REVIEW_INTERVAL_DAYS = 30;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface MoneyArchitectRecommendationState {
  lastRecommendedAt?: number;
  snoozedUntil?: number;
  dismissed?: boolean;
  completedAt?: number;
  lastReviewedAt?: number;
}

export type MoneyArchitectRecommendationKind =
  | "intro"
  | "monthly_review"
  | "none";

export interface MoneyArchitectEligibilityResult {
  kind: MoneyArchitectRecommendationKind;
  trackingDays: number;
  validTransactionCount: number;
  reason: string;
}

// In-memory fallback for Node tests or environments where AsyncStorage is unavailable.
const inMemoryStore = new Map<string, string>();

export function resetInMemoryMoneyArchitectRecCache(): void {
  inMemoryStore.clear();
}

async function readRawState(): Promise<string | null> {
  try {
    const raw = await AsyncStorage.getItem(MONEY_ARCHITECT_REC_STORAGE_KEY);
    if (raw !== null) {
      inMemoryStore.set(MONEY_ARCHITECT_REC_STORAGE_KEY, raw);
      return raw;
    }
  } catch {
    // Fallback to in-memory store
  }
  return inMemoryStore.get(MONEY_ARCHITECT_REC_STORAGE_KEY) ?? null;
}

async function writeRawState(raw: string): Promise<void> {
  inMemoryStore.set(MONEY_ARCHITECT_REC_STORAGE_KEY, raw);
  try {
    await AsyncStorage.setItem(MONEY_ARCHITECT_REC_STORAGE_KEY, raw);
  } catch {
    // Ignore storage errors in headless/test environments
  }
}

export async function loadMoneyArchitectRecommendationState(): Promise<MoneyArchitectRecommendationState> {
  try {
    const raw = await readRawState();
    if (!raw) return {};
    const parsed = JSON.parse(raw) as MoneyArchitectRecommendationState;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export async function saveMoneyArchitectRecommendationState(
  state: MoneyArchitectRecommendationState,
): Promise<MoneyArchitectRecommendationState> {
  await writeRawState(JSON.stringify(state));
  return state;
}

export async function markMoneyArchitectRecommended(
  nowMs: number = Date.now(),
): Promise<MoneyArchitectRecommendationState> {
  const current = await loadMoneyArchitectRecommendationState();
  const next: MoneyArchitectRecommendationState = {
    ...current,
    lastRecommendedAt: nowMs,
  };
  return saveMoneyArchitectRecommendationState(next);
}

export async function snoozeMoneyArchitectRecommendation(
  days: number = SNOOZE_DURATION_DAYS,
  nowMs: number = Date.now(),
): Promise<MoneyArchitectRecommendationState> {
  const current = await loadMoneyArchitectRecommendationState();
  const next: MoneyArchitectRecommendationState = {
    ...current,
    lastRecommendedAt: current.lastRecommendedAt ?? nowMs,
    snoozedUntil: nowMs + days * MS_PER_DAY,
  };
  return saveMoneyArchitectRecommendationState(next);
}

export async function dismissMoneyArchitectRecommendation(): Promise<MoneyArchitectRecommendationState> {
  const current = await loadMoneyArchitectRecommendationState();
  const next: MoneyArchitectRecommendationState = {
    ...current,
    dismissed: true,
  };
  return saveMoneyArchitectRecommendationState(next);
}

export async function markMoneyArchitectCompleted(
  nowMs: number = Date.now(),
): Promise<MoneyArchitectRecommendationState> {
  const current = await loadMoneyArchitectRecommendationState();
  const next: MoneyArchitectRecommendationState = {
    ...current,
    completedAt: current.completedAt ?? nowMs,
    lastReviewedAt: nowMs,
    snoozedUntil: undefined,
  };
  return saveMoneyArchitectRecommendationState(next);
}

export async function markMoneyArchitectReviewed(
  nowMs: number = Date.now(),
): Promise<MoneyArchitectRecommendationState> {
  const current = await loadMoneyArchitectRecommendationState();
  const next: MoneyArchitectRecommendationState = {
    ...current,
    lastReviewedAt: nowMs,
    snoozedUntil: undefined,
  };
  return saveMoneyArchitectRecommendationState(next);
}

export function parseTransactionTimestamp(tx: Transaction): number | null {
  if (tx.date) {
    const parsedDate = Date.parse(tx.date);
    if (!Number.isNaN(parsedDate)) {
      return parsedDate;
    }
  }
  if (tx.createdAt) {
    const parsedCreated = Date.parse(tx.createdAt);
    if (!Number.isNaN(parsedCreated)) {
      return parsedCreated;
    }
  }
  return null;
}

const EXCLUDED_STATUS_PATTERN =
  /\b(failed|cancelled|canceled|scheduled|pending_future|duplicate|reversed)\b/i;

export function filterValidCompletedTransactions(
  transactions: Transaction[],
  nowMs: number = Date.now(),
): Transaction[] {
  const seenIds = new Set<string>();
  const seenFingerprints = new Set<string>();
  const valid: Transaction[] = [];

  for (const tx of transactions) {
    if (!tx || typeof tx !== "object") continue;
    if (!(Number(tx.amount) > 0)) continue;

    // Exclude internal transfers so they don't inflate spending/income activity
    if (tx.type === "TRANSFER" || (tx.fromAccountId && tx.toAccountId)) {
      continue;
    }

    // Exclude explicitly failed, cancelled, scheduled, or duplicate entries
    const optionalStatus = (tx as Transaction & { status?: string }).status;
    if (optionalStatus && EXCLUDED_STATUS_PATTERN.test(optionalStatus)) {
      continue;
    }
    if (tx.notes && EXCLUDED_STATUS_PATTERN.test(tx.notes)) {
      continue;
    }

    const ts = parseTransactionTimestamp(tx);
    if (ts === null) continue;

    // Exclude future / scheduled dates (allow 1 minute clock skew)
    if (ts > nowMs + 60_000) continue;

    if (tx.id && seenIds.has(tx.id)) continue;
    const fingerprint = `${tx.type}|${tx.date}|${tx.time || ""}|${Number(tx.amount)}|${(tx.description || "").trim().toLowerCase()}`;
    if (seenFingerprints.has(fingerprint)) continue;

    if (tx.id) seenIds.add(tx.id);
    seenFingerprints.add(fingerprint);
    valid.push(tx);
  }

  return valid;
}

export function evaluateMoneyArchitectEligibility(params: {
  transactions: Transaction[];
  recState: MoneyArchitectRecommendationState;
  architectState?: MoneyArchitectState | null;
  nowMs?: number;
}): MoneyArchitectEligibilityResult {
  const {
    transactions,
    recState,
    architectState,
    nowMs = Date.now(),
  } = params;

  const validTxs = filterValidCompletedTransactions(transactions, nowMs);
  let earliestMs = Infinity;
  let latestMs = -Infinity;
  for (const tx of validTxs) {
    const ts = parseTransactionTimestamp(tx);
    if (ts !== null) {
      if (ts < earliestMs) earliestMs = ts;
      if (ts > latestMs) latestMs = ts;
    }
  }

  const trackingDays =
    earliestMs < Infinity ? Math.max(0, Math.floor((nowMs - earliestMs) / MS_PER_DAY)) : 0;

  const isCompleted = Boolean(
    architectState?.isCompleted || recState.completedAt,
  );

  // If user has snoozed, do not recommend until snooze expires
  if (recState.snoozedUntil && nowMs < recState.snoozedUntil) {
    return {
      kind: "none",
      trackingDays,
      validTransactionCount: validTxs.length,
      reason: "snoozed",
    };
  }

  if (isCompleted) {
    const parsedArchitectUpdated = architectState?.lastUpdated
      ? Date.parse(architectState.lastUpdated)
      : NaN;
    const baselineMs =
      recState.lastReviewedAt ??
      recState.completedAt ??
      (!Number.isNaN(parsedArchitectUpdated) ? parsedArchitectUpdated : undefined);

    if (baselineMs === undefined) {
      return {
        kind: "none",
        trackingDays,
        validTransactionCount: validTxs.length,
        reason: "already_completed",
      };
    }

    const daysSinceBaseline = Math.floor((nowMs - baselineMs) / MS_PER_DAY);
    const hasNewActivitySinceBaseline = latestMs > baselineMs;

    if (
      daysSinceBaseline >= MONTHLY_REVIEW_INTERVAL_DAYS &&
      hasNewActivitySinceBaseline &&
      validTxs.length >= MIN_VALID_TRANSACTIONS
    ) {
      return {
        kind: "monthly_review",
        trackingDays,
        validTransactionCount: validTxs.length,
        reason: "eligible_monthly_review",
      };
    }

    return {
      kind: "none",
      trackingDays,
      validTransactionCount: validTxs.length,
      reason: "already_completed",
    };
  }

  // Introductory recommendation checks
  if (recState.dismissed) {
    return {
      kind: "none",
      trackingDays,
      validTransactionCount: validTxs.length,
      reason: "dismissed",
    };
  }

  if (validTxs.length < MIN_VALID_TRANSACTIONS) {
    return {
      kind: "none",
      trackingDays,
      validTransactionCount: validTxs.length,
      reason: "insufficient_transactions",
    };
  }

  if (trackingDays < MIN_TRACKING_DAYS) {
    return {
      kind: "none",
      trackingDays,
      validTransactionCount: validTxs.length,
      reason: "insufficient_history",
    };
  }

  return {
    kind: "intro",
    trackingDays,
    validTransactionCount: validTxs.length,
    reason: "eligible_intro",
  };
}
