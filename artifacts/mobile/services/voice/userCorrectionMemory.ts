import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "@zeno_voice_user_correction_memory_v1";

export type UserCorrectionMemoryData = {
  merchantAliases: Record<string, string>; // lowercase spoken -> canonical merchant name
  categoryPreferences: Record<string, string>; // lowercase phrase / item -> category name
  accountNicknames: Record<string, string>; // lowercase spoken -> accountId
  paymentMethodDefaults: Record<string, string>; // lowercase method -> accountId
};

function createDefaultMemory(): UserCorrectionMemoryData {
  return {
    merchantAliases: {
      demart: "DMart",
      d_mart: "DMart",
      "d mart": "DMart",
      swigi: "Swiggy",
      jomato: "Zomato",
      uberauto: "Uber",
      "uber auto": "Uber",
      olaauto: "Ola",
      "ola auto": "Ola",
    },
    categoryPreferences: {
      "office chai": "Food & Drinks",
      "chai sutta": "Food & Drinks",
      "metro card recharge": "Transport",
      "metro recharge": "Transport",
      petrol: "Transport",
      diesel: "Transport",
      cng: "Transport",
    },
    accountNicknames: {},
    paymentMethodDefaults: {},
  };
}

// In-memory cache for fast synchronous query processing
let memoryCache: UserCorrectionMemoryData = createDefaultMemory();
let isLoaded = false;

/**
 * Loads user corrections from persistent local AsyncStorage into memory cache.
 */
export async function loadUserCorrectionMemory(): Promise<UserCorrectionMemoryData> {
  if (isLoaded) return memoryCache;

  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const defaults = createDefaultMemory();
      memoryCache = {
        merchantAliases: { ...defaults.merchantAliases, ...(parsed.merchantAliases || {}) },
        categoryPreferences: { ...defaults.categoryPreferences, ...(parsed.categoryPreferences || {}) },
        accountNicknames: { ...defaults.accountNicknames, ...(parsed.accountNicknames || {}) },
        paymentMethodDefaults: { ...defaults.paymentMethodDefaults, ...(parsed.paymentMethodDefaults || {}) },
      };
    } else {
      memoryCache = createDefaultMemory();
    }
  } catch {
    memoryCache = createDefaultMemory();
  }
  isLoaded = true;
  return memoryCache;
}

/**
 * Synchronous lookup for canonical merchant from user correction memory
 */
export function getLearnedMerchant(spoken: string): string | null {
  const clean = spoken.toLowerCase().trim();
  return memoryCache.merchantAliases[clean] || null;
}

/**
 * Synchronous lookup for preferred category from user correction memory
 */
export function getLearnedCategory(phrase: string): string | null {
  const clean = phrase.toLowerCase().trim();
  for (const [key, category] of Object.entries(memoryCache.categoryPreferences)) {
    if (clean.includes(key) || key.includes(clean)) {
      return category;
    }
  }
  return null;
}

/**
 * Synchronous lookup for account nickname
 */
export function getLearnedAccountId(spokenAccount: string): string | null {
  const clean = spokenAccount.toLowerCase().trim();
  for (const [nickname, accountId] of Object.entries(memoryCache.accountNicknames)) {
    if (clean.includes(nickname) || nickname.includes(clean)) {
      return accountId;
    }
  }
  return null;
}

/**
 * Records a user-approved correction
 */
export async function recordUserCorrection(
  type: "merchant" | "category" | "account",
  spoken: string,
  correctedValue: string,
): Promise<void> {
  const cleanSpoken = spoken.toLowerCase().trim();
  if (!cleanSpoken || !correctedValue) return;

  if (type === "merchant") {
    memoryCache.merchantAliases[cleanSpoken] = correctedValue;
  } else if (type === "category") {
    memoryCache.categoryPreferences[cleanSpoken] = correctedValue;
  } else if (type === "account") {
    memoryCache.accountNicknames[cleanSpoken] = correctedValue;
  }

  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(memoryCache));
  } catch {}
}

/**
 * Clears learned mappings (for user settings/privacy)
 */
export async function clearUserCorrectionMemory(): Promise<void> {
  memoryCache = createDefaultMemory();
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {}
}
