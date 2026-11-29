import { type Account, type Category, type Transaction } from "@/context/FinanceContext";
import { type RecurringPayment } from "@/utils/recurringPayments";
import {
  parseIndianSpokenNumber,
  normalizeTokenBoundaries,
} from "./voice/indianNumberParser";
import {
  parseVoiceIntent,
  splitMultiExpensePhrases,
  extractCandidateFromPhrase,
  isVoiceQuery,
  isNegatedExpense,
  isFuturePayment,
  isFailedPaymentUtterance,
  resolveSelfCorrections,
  type VoiceIntentCandidate,
  type VoiceParseResult,
  KNOWN_MERCHANT_MAP,
} from "./voice/voiceIntentParser";

export type VoiceTransactionCandidate = VoiceIntentCandidate;

/**
 * Normalizes input text and parses spoken number phrases like:
 * "fifteen hundred", "dhai sau", "dedh hazaar", "saadhe teen sau", "sawa lakh", "two fifty", "1.5k"
 */
export function parseSpokenNumber(text: string): number | null {
  const result = parseIndianSpokenNumber(text);
  return result ? result.amount : null;
}

/**
 * Detects whether the user utterance is an informational question rather than transaction logging.
 */
export function isInformationalQuery(text: string): boolean {
  return isVoiceQuery(text);
}

/**
 * Splits raw transcript into individual transaction candidate phrases.
 */
export function splitTransactionPhrases(transcript: string): string[] {
  return splitMultiExpensePhrases(transcript);
}

/**
 * Extracts structured transaction details from a single phrase segment.
 */
export function extractTransactionFromPhrase(
  phrase: string,
  userAccounts: Account[] = [],
  userCategories: Category[] = [],
  existingTransactions: Transaction[] = [],
  subscriptions: RecurringPayment[] = [],
  sharedContext?: { date?: string; accountId?: string },
): VoiceTransactionCandidate | null {
  return extractCandidateFromPhrase(
    phrase,
    userAccounts,
    userCategories,
    existingTransactions,
    subscriptions,
    sharedContext,
  );
}

/**
 * Parses full user voice transcript into a list of structured transaction candidates.
 * Comprehensively handles:
 * - Complete audio captures
 * - English, Hindi, and Hinglish speech
 * - Indian spoken numbers (dedh sau, dhai sau, saadhe teen sau, sawa lakh, bees, pachaas, fifteen hundred, two fifty, etc.)
 * - Self-corrections ("spent 500, actually make that 350", "50 nahi 30")
 * - Negation and future payments ("was going to spend 500 but didn't", "kal katega")
 * - Multi-expense extraction with conjunctions ("aur", "and", "then", "also", "phir")
 * - Shared context propagation (dates and accounts)
 * - Deduplication against Smart Auto-Track and Smart Renewals
 */
export function parseVoiceTranscript(
  transcript: string,
  userAccounts: Account[] = [],
  userCategories: Category[] = [],
  existingTransactions: Transaction[] = [],
  subscriptions: RecurringPayment[] = [],
): {
  candidates: VoiceTransactionCandidate[];
  isQuery: boolean;
  isNegated?: boolean;
  isFutureScheduled?: boolean;
  isFailedPayment?: boolean;
  statusMessage?: string;
} {
  const result: VoiceParseResult = parseVoiceIntent(
    transcript,
    userAccounts,
    userCategories,
    existingTransactions,
    subscriptions,
  );

  return {
    candidates: result.candidates,
    isQuery: result.isQuery,
    isNegated: result.isNegated,
    isFutureScheduled: result.isFutureScheduled,
    isFailedPayment: result.isFailedPayment,
    statusMessage: result.statusMessage,
  };
}

export {
  parseIndianSpokenNumber,
  normalizeTokenBoundaries,
  resolveSelfCorrections,
  isNegatedExpense,
  isFuturePayment,
  isFailedPaymentUtterance,
  KNOWN_MERCHANT_MAP,
};
