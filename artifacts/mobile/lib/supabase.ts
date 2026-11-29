import { createClient } from "@supabase/supabase-js";

// Gracefully load expo-secure-store in native environments without crashing Node/web test runners
let SecureStore: typeof import("expo-secure-store") | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  SecureStore = require("expo-secure-store");
} catch {
  SecureStore = null;
}

// Gracefully load AsyncStorage fallback
let AsyncStorage: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  AsyncStorage =
    require("@react-native-async-storage/async-storage").default ||
    require("@react-native-async-storage/async-storage");
} catch {
  AsyncStorage = null;
}

// Gracefully load Expo Constants
let Constants: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Constants =
    require("expo-constants").default || require("expo-constants");
} catch {
  Constants = null;
}

// Check platform without importing react-native Flow types in node
const isWebOrNode =
  typeof window !== "undefined" && typeof document !== "undefined"
    ? true
    : typeof navigator !== "undefined" && navigator.product === "ReactNative"
      ? false
      : typeof process !== "undefined" && process.versions?.node
        ? true
        : false;

// In-memory fallback map for non-native / test environments
const inMemoryFallback = new Map<string, string>();

// Safe chunk size for Android SecureStore (well below 2048 byte limit)
const SECURE_STORE_CHUNK_SIZE = 1024;

async function secureStoreGet(key: string): Promise<string | null> {
  if (!SecureStore?.getItemAsync) throw new Error("Secure session storage is unavailable");
  try {
    const countStr = await SecureStore.getItemAsync(`${key}__chunks`);
    if (countStr) {
      const count = parseInt(countStr, 10);
      if (!isNaN(count) && count > 0) {
        const chunks: string[] = [];
        for (let i = 0; i < count; i++) {
          const chunk = await SecureStore.getItemAsync(`${key}__chunk_${i}`);
          if (chunk !== null && chunk !== undefined) {
            chunks.push(chunk);
          } else throw new Error("Secure session storage is incomplete");
        }
        return chunks.join("");
      } else throw new Error("Secure session storage has an invalid chunk count");
    }
    return await SecureStore.getItemAsync(key);
  } catch {
    throw new Error("Unable to read secure session storage");
  }
}

async function secureStoreSet(key: string, value: string): Promise<void> {
  if (!SecureStore?.setItemAsync) throw new Error("Secure session storage is unavailable");
  
  if (value.length <= SECURE_STORE_CHUNK_SIZE) {
    await SecureStore.setItemAsync(key, value);
    // Cleanup any existing chunk markers
    if (SecureStore.deleteItemAsync && SecureStore.getItemAsync) {
      try {
        const countStr = await SecureStore.getItemAsync(`${key}__chunks`);
        if (countStr) {
          const count = parseInt(countStr, 10);
          await SecureStore.deleteItemAsync(`${key}__chunks`);
          for (let i = 0; i < count; i++) {
            await SecureStore.deleteItemAsync(`${key}__chunk_${i}`);
          }
        }
      } catch {}
    }
    return;
  }

  // Chunk data across keys < 2048 bytes to comply with Android Keystore limit
  const chunkCount = Math.ceil(value.length / SECURE_STORE_CHUNK_SIZE);
  if (SecureStore.deleteItemAsync) {
    try {
      await SecureStore.deleteItemAsync(key);
    } catch {}
  }
  for (let i = 0; i < chunkCount; i++) {
    const chunk = value.slice(i * SECURE_STORE_CHUNK_SIZE, (i + 1) * SECURE_STORE_CHUNK_SIZE);
    await SecureStore.setItemAsync(`${key}__chunk_${i}`, chunk);
  }
  await SecureStore.setItemAsync(`${key}__chunks`, chunkCount.toString());
}

async function secureStoreDelete(key: string): Promise<void> {
  if (!SecureStore?.deleteItemAsync) return;
  try {
    const countStr = SecureStore.getItemAsync ? await SecureStore.getItemAsync(`${key}__chunks`) : null;
    if (countStr) {
      const count = parseInt(countStr, 10);
      for (let i = 0; i < count; i++) {
        await SecureStore.deleteItemAsync(`${key}__chunk_${i}`);
      }
      await SecureStore.deleteItemAsync(`${key}__chunks`);
    }
  } catch {}
  await SecureStore.deleteItemAsync(key);
}

/**
 * Robust Expo SecureStore adapter for Supabase Auth in React Native / Expo.
 * SecureStore provides hardware-backed keychain/keystore encryption for tokens.
 * Automatically chunks large sessions to avoid Android 2048-byte limit warnings.
 * Gracefully falls back to AsyncStorage on Web or in-memory in test environments.
 */
const ExpoSecureStoreAdapter = {
  getItem: async (key: string): Promise<string | null> => {
    if (!isWebOrNode) return secureStoreGet(key);
    try {
      if (!isWebOrNode && SecureStore?.getItemAsync) {
        const value = await secureStoreGet(key);
        if (value !== null && value !== undefined) {
          return value;
        }
      }
      if (AsyncStorage?.getItem) {
        return await AsyncStorage.getItem(key);
      }
      return inMemoryFallback.get(key) || null;
    } catch {
      try {
        if (AsyncStorage?.getItem) {
          return await AsyncStorage.getItem(key);
        }
        return inMemoryFallback.get(key) || null;
      } catch {
        return inMemoryFallback.get(key) || null;
      }
    }
  },
  setItem: async (key: string, value: string): Promise<void> => {
    if (!isWebOrNode) {
      await secureStoreSet(key, value);
      if (AsyncStorage?.removeItem) await AsyncStorage.removeItem(key);
      return;
    }
    try {
      if (!isWebOrNode && SecureStore?.setItemAsync) {
        await secureStoreSet(key, value);
        return;
      }
      if (AsyncStorage?.setItem) {
        await AsyncStorage.setItem(key, value);
        return;
      }
      inMemoryFallback.set(key, value);
    } catch {
      try {
        if (AsyncStorage?.setItem) {
          await AsyncStorage.setItem(key, value);
        } else {
          inMemoryFallback.set(key, value);
        }
      } catch {
        inMemoryFallback.set(key, value);
      }
    }
  },
  removeItem: async (key: string): Promise<void> => {
    try {
      if (!isWebOrNode && SecureStore?.deleteItemAsync) {
        await secureStoreDelete(key);
      }
      if (AsyncStorage?.removeItem) {
        await AsyncStorage.removeItem(key);
      }
      inMemoryFallback.delete(key);
    } catch {
      try {
        if (AsyncStorage?.removeItem) {
          await AsyncStorage.removeItem(key);
        } else {
          inMemoryFallback.delete(key);
        }
      } catch {
        inMemoryFallback.delete(key);
      }
    }
  },
};

// Resolve Supabase project URL and Anon Key
const supabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  Constants?.expoConfig?.extra?.supabaseUrl ||
  "https://placeholder-zeno.supabase.co";

const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  Constants?.expoConfig?.extra?.supabaseAnonKey ||
  "placeholder-zeno-anon-key";

/**
 * Returns true if real (non-placeholder) Supabase credentials have been configured.
 */
export function isSupabaseConfigured(): boolean {
  return (
    Boolean(supabaseUrl) &&
    !supabaseUrl.includes("placeholder-zeno") &&
    Boolean(supabaseAnonKey) &&
    !supabaseAnonKey.includes("placeholder-zeno")
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

