/**
 * Zeno AI 2.0 — Lightweight Local Financial Memory
 *
 * Stores user-confirmed aliases, preferences, and personalization settings
 * strictly on-device in AsyncStorage. Never stores card numbers, CVVs, OTPs,
 * passwords, or duplicate copies of financial transactions.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const AI_MEMORY_STORAGE_KEY = '@zeno_ai_local_memory_v1';

export interface ZenoLocalMemory {
  personalizationEnabled: boolean;
  preferredLanguage: 'en' | 'hinglish' | 'auto';
  merchantCategoryCorrections: Record<string, string>; // merchantLower -> categoryName
  merchantAliases: Record<string, string>;             // aliasLower -> canonicalMerchant
  accountAliases: Record<string, string>;              // aliasLower -> accountId
  dismissedInsightKeys: string[];
  frequentIntents: Record<string, number>;
  updatedAt: string;
}

export const DEFAULT_ZENO_MEMORY: ZenoLocalMemory = {
  personalizationEnabled: true,
  preferredLanguage: 'auto',
  merchantCategoryCorrections: {},
  merchantAliases: {},
  accountAliases: {},
  dismissedInsightKeys: [],
  frequentIntents: {},
  updatedAt: new Date(0).toISOString(),
};

// In-memory fallback for Node/test environments where AsyncStorage has no native driver
let inMemoryStore: ZenoLocalMemory | null = null;

export async function loadZenoMemory(): Promise<ZenoLocalMemory> {
  if (inMemoryStore) return inMemoryStore;
  try {
    const raw = await AsyncStorage.getItem(AI_MEMORY_STORAGE_KEY);
    if (!raw) {
      inMemoryStore = { ...DEFAULT_ZENO_MEMORY };
      return inMemoryStore;
    }
    const parsed = JSON.parse(raw) as Partial<ZenoLocalMemory>;
    inMemoryStore = {
      ...DEFAULT_ZENO_MEMORY,
      ...parsed,
      merchantCategoryCorrections: parsed.merchantCategoryCorrections || {},
      merchantAliases: parsed.merchantAliases || {},
      accountAliases: parsed.accountAliases || {},
      dismissedInsightKeys: Array.isArray(parsed.dismissedInsightKeys) ? parsed.dismissedInsightKeys : [],
      frequentIntents: parsed.frequentIntents || {},
    };
    return inMemoryStore;
  } catch {
    inMemoryStore = { ...DEFAULT_ZENO_MEMORY };
    return inMemoryStore;
  }
}

export async function saveZenoMemory(memory: ZenoLocalMemory): Promise<void> {
  const next: ZenoLocalMemory = {
    ...memory,
    updatedAt: new Date().toISOString(),
  };
  inMemoryStore = next;
  try {
    await AsyncStorage.setItem(AI_MEMORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Safe no-op in non-RN test environments
  }
}

export async function recordAccountAlias(alias: string, accountId: string): Promise<ZenoLocalMemory> {
  const mem = await loadZenoMemory();
  if (!mem.personalizationEnabled) return mem;
  const key = alias.trim().toLowerCase();
  if (!key) return mem;
  const updated: ZenoLocalMemory = {
    ...mem,
    accountAliases: { ...mem.accountAliases, [key]: accountId },
  };
  await saveZenoMemory(updated);
  return updated;
}

export async function recordMerchantAlias(alias: string, canonicalMerchant: string): Promise<ZenoLocalMemory> {
  const mem = await loadZenoMemory();
  if (!mem.personalizationEnabled) return mem;
  const key = alias.trim().toLowerCase();
  if (!key) return mem;
  const updated: ZenoLocalMemory = {
    ...mem,
    merchantAliases: { ...mem.merchantAliases, [key]: canonicalMerchant },
  };
  await saveZenoMemory(updated);
  return updated;
}

export async function recordIntentUsage(intent: string, languageStyle?: 'en' | 'hinglish'): Promise<void> {
  const mem = await loadZenoMemory();
  if (!mem.personalizationEnabled) return;
  const count = (mem.frequentIntents[intent] || 0) + 1;
  const updated: ZenoLocalMemory = {
    ...mem,
    frequentIntents: { ...mem.frequentIntents, [intent]: count },
    preferredLanguage:
      mem.preferredLanguage === 'auto' && languageStyle ? languageStyle : mem.preferredLanguage,
  };
  await saveZenoMemory(updated);
}

/**
 * Clears all learned preferences and personalization without touching
 * any financial records, accounts, budgets, goals, or subscriptions.
 */
export async function resetZenoPersonalization(): Promise<ZenoLocalMemory> {
  const fresh: ZenoLocalMemory = {
    ...DEFAULT_ZENO_MEMORY,
    updatedAt: new Date().toISOString(),
  };
  inMemoryStore = fresh;
  try {
    await AsyncStorage.removeItem(AI_MEMORY_STORAGE_KEY);
  } catch {
    // Safe no-op
  }
  return fresh;
}
