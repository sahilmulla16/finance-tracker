/**
 * Zeno Smart Renewals — Merchant Normalization & Learned Aliases
 *
 * Local-first, intelligent merchant normalization for subscription matching.
 * Filters noisy gateway prefixes, resolves known recurring merchant variants,
 * and maintains local user-confirmed merchant learning mappings.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";

export const STORAGE_KEY_MERCHANT_MAPPINGS = "@pocketflow/merchant_subscription_mappings";

// Known payment gateway noise prefixes/tokens that should be stripped
const GATEWAY_NOISE_PREFIXES = [
  /^billdesk\s*\*?\s*/i,
  /^razorpay\s*\*?\s*/i,
  /^payu\s*\*?\s*/i,
  /^cashfree\s*\*?\s*/i,
  /^ccavenue\s*\*?\s*/i,
  /^paytm\s*\*?\s*/i,
  /^phonepe\s*\*?\s*/i,
  /^gpay\s*\*?\s*/i,
  /^upi\s*\*?\s*/i,
  /^inb\s*\*?\s*/i,
  /^pos\s*\*?\s*/i,
  /^e-mandate\s*\*?\s*/i,
  /^autopay\s*\*?\s*/i,
];

const GENERIC_GATEWAY_NAMES = new Set([
  "razorpay",
  "billdesk",
  "payu",
  "cashfree",
  "ccavenue",
  "paytm",
  "phonepe",
  "googlepay",
  "gpay",
  "bhim",
  "upi",
  "bank transfer",
  "payment gateway",
]);

// Curated subscription merchant variants & aliases
export const KNOWN_MERCHANT_ALIASES: Record<string, string[]> = {
  netflix: [
    "netflix",
    "netflix.com",
    "netflix india",
    "netflix mumbai",
    "netflix autopay",
    "netflix entertainment",
    "netflix services",
  ],
  spotify: [
    "spotify",
    "spotify india",
    "spotify ab",
    "spotify.com",
    "spotify premium",
    "spotify india pvt",
  ],
  youtube: [
    "youtube",
    "youtube premium",
    "google youtube",
    "google *youtube",
    "youtube music",
    "google *youtube premium",
  ],
  apple: [
    "apple",
    "apple.com/bill",
    "apple icloud",
    "apple services",
    "itunes.com",
    "apple music",
    "apple store",
    "icloud",
  ],
  amazon: [
    "amazon prime",
    "prime video",
    "amazon seller",
    "amazon prime video",
    "amazon digital",
    "amazon web services",
    "aws",
  ],
  hotstar: [
    "hotstar",
    "jio hotstar",
    "disney hotstar",
    "disney+ hotstar",
    "novi digital",
    "disney plus",
  ],
  google: [
    "google play",
    "google storage",
    "google one",
    "google *services",
    "google *play",
    "google workspace",
  ],
  microsoft: [
    "microsoft",
    "msft *xbox",
    "microsoft 365",
    "msft *office",
    "microsoft azure",
    "xbox game pass",
  ],
  chatgpt: [
    "openai",
    "chatgpt",
    "chatgpt subscription",
    "openai *chatgpt",
  ],
  claude: [
    "anthropic",
    "claude.ai",
    "claude",
    "anthropic *claude",
  ],
  jio: [
    "jio",
    "jio prepaid",
    "jio postpaid",
    "jio fiber",
    "reliance jio",
  ],
  airtel: [
    "airtel",
    "airtel broadband",
    "airtel dth",
    "airtel payments",
    "airtel prepaid",
    "bharti airtel",
  ],
};

/**
 * Normalizes a raw transaction or merchant description.
 * Strips gateway noise, punctuation, and extraneous location tokens.
 */
export function normalizeMerchantName(raw: string): string {
  if (!raw) return "";

  let cleaned = raw.trim().toLowerCase();

  // Strip leading gateway markers (e.g. "RAZORPAY*NETFLIX" -> "NETFLIX")
  for (const prefix of GATEWAY_NOISE_PREFIXES) {
    cleaned = cleaned.replace(prefix, "");
  }

  // Remove common punctuation and extraneous symbols
  cleaned = cleaned
    .replace(/[*\-_#/:@|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Strip trailing country, corporate, or autopay identifiers if preceded by meaningful name
  const trailingNoise = /\b(?:mumbai|delhi|bangalore|bengaluru|india|in|autopay|mandate|subscription|sub|pvt|ltd|inc|ab|corp|corporation)\b/g;
  const tokens = cleaned.split(" ").filter(Boolean);
  if (tokens.length > 1) {
    const withoutNoise = cleaned.replace(trailingNoise, "").replace(/\s+/g, " ").trim();
    if (withoutNoise.length >= 3) {
      cleaned = withoutNoise;
    }
  }

  return cleaned;
}

/**
 * Returns a canonical key for known subscription services (e.g. "spotify", "netflix", "youtube").
 * Used for clustering transactions in discovery and cross-alias deduplication.
 */
export function getCanonicalMerchantKey(raw: string): string {
  if (!raw) return "";
  const norm = normalizeMerchantName(raw);

  // Check known curated aliases first
  for (const [canonicalKey, aliases] of Object.entries(KNOWN_MERCHANT_ALIASES)) {
    if (
      norm === canonicalKey ||
      norm.startsWith(canonicalKey + " ") ||
      aliases.some((alias) => norm === alias || norm.includes(alias) || alias.includes(norm))
    ) {
      return canonicalKey;
    }
  }

  // Strip generic corporate or plan qualifiers if any
  const stripped = norm
    .replace(/\b(?:pvt|ltd|inc|ab|corp|corporation|premium|services|plan)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();

  return stripped.length >= 3 ? stripped : norm;
}

/**
 * Determines whether the given description is merely a generic gateway name without merchant identity.
 * Rule: Pure "RAZORPAY" is NOT sufficient evidence of a specific subscription.
 */
export function isGenericPaymentGateway(raw: string): boolean {
  const norm = normalizeMerchantName(raw);
  return GENERIC_GATEWAY_NAMES.has(norm);
}

/**
 * Checks if a candidate merchant string matches a target subscription merchant.
 * Uses exact normalization, token matching, curated aliases, and learned local user mappings.
 */
export function matchMerchantAlias(
  candidateRaw: string,
  targetSubscriptionName: string,
  learnedMappings?: Record<string, string>
): boolean {
  if (!candidateRaw || !targetSubscriptionName) return false;

  const candidateNorm = normalizeMerchantName(candidateRaw);
  const targetNorm = normalizeMerchantName(targetSubscriptionName);

  if (!candidateNorm || !targetNorm) return false;

  // 1. Strict guard: Never match pure generic gateway names alone
  if (isGenericPaymentGateway(candidateNorm)) {
    return false;
  }

  // 2. Check local learned user mapping if provided
  if (learnedMappings && learnedMappings[candidateNorm]) {
    const learnedTarget = normalizeMerchantName(learnedMappings[candidateNorm]);
    if (learnedTarget === targetNorm) {
      return true;
    }
  }

  // 3. Exact normalized equality
  if (candidateNorm === targetNorm) {
    return true;
  }

  // 4. Substring containment if length >= 4 (e.g., "netflix entertainment" contains "netflix")
  if (candidateNorm.length >= 4 && targetNorm.length >= 4) {
    if (candidateNorm.includes(targetNorm) || targetNorm.includes(candidateNorm)) {
      return true;
    }
  }

  // 5. Curated alias dictionary match
  for (const [key, aliases] of Object.entries(KNOWN_MERCHANT_ALIASES)) {
    const isTargetInFamily =
      targetNorm.includes(key) || aliases.some((a) => targetNorm.includes(a));
    if (isTargetInFamily) {
      const isCandidateInFamily =
        candidateNorm.includes(key) || aliases.some((a) => candidateNorm.includes(a));
      if (isCandidateInFamily) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Persists a user-approved learned merchant mapping locally.
 */
export async function saveLearnedMerchantMapping(
  rawMerchant: string,
  subscriptionNameOrId: string
): Promise<void> {
  const norm = normalizeMerchantName(rawMerchant);
  if (!norm || isGenericPaymentGateway(norm)) return;

  try {
    const existingStr = await AsyncStorage.getItem(STORAGE_KEY_MERCHANT_MAPPINGS);
    const map: Record<string, string> = existingStr ? JSON.parse(existingStr) : {};
    map[norm] = subscriptionNameOrId;
    await AsyncStorage.setItem(STORAGE_KEY_MERCHANT_MAPPINGS, JSON.stringify(map));
  } catch {}
}

/**
 * Removes a learned merchant mapping (for user corrections).
 */
export async function removeLearnedMerchantMapping(rawMerchant: string): Promise<void> {
  const norm = normalizeMerchantName(rawMerchant);
  if (!norm) return;

  try {
    const existingStr = await AsyncStorage.getItem(STORAGE_KEY_MERCHANT_MAPPINGS);
    if (!existingStr) return;
    const map: Record<string, string> = JSON.parse(existingStr);
    delete map[norm];
    await AsyncStorage.setItem(STORAGE_KEY_MERCHANT_MAPPINGS, JSON.stringify(map));
  } catch {}
}
