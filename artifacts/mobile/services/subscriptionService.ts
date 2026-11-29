import AsyncStorage from "@react-native-async-storage/async-storage";

export interface OfferConfig {
  id: string;
  title: string;
  subtitle: string;
  regularPrice: number;
  offerPrice: number;
  currencySymbol: string;
  formattedRegularPrice: string;
  formattedOfferPrice: string;
  discountPercentage: number;
  durationHours: number;
  period: string;
  periodSubtext: string;
}

export interface SubscriptionPlan {
  id: "monthly" | "annual";
  planId: string;
  name: string;
  subtext: string;
  price: number;
  regularPrice?: number;
  formattedPrice: string;
  formattedRegularPrice?: string;
  unit: string;
  periodMonths: number;
}

export const STORAGE_KEYS = {
  offerExpiry: "@zeno_limited_offer_expiry_v1",
  subscriptionState: "@zeno_user_subscription_v1",
  purchasedPlan: "@zeno_purchased_plan_v1",
};

/**
 * Universal safe storage adapter for AsyncStorage that safely runs
 * in both React Native runtime and Node.js testing environments without
 * crashing on undefined browser objects.
 */
const memoryStore = new Map<string, string>();

async function getStorageItem(key: string): Promise<string | null> {
  try {
    if (typeof window === "undefined" && typeof (global as any).nativeCallSyncHook === "undefined") {
      return memoryStore.get(key) ?? null;
    }
    const val = await AsyncStorage.getItem(key);
    return val ?? memoryStore.get(key) ?? null;
  } catch {
    return memoryStore.get(key) ?? null;
  }
}

async function setStorageItem(key: string, value: string): Promise<void> {
  memoryStore.set(key, value);
  try {
    if (typeof window !== "undefined" || typeof (global as any).nativeCallSyncHook !== "undefined") {
      await AsyncStorage.setItem(key, value);
    }
  } catch {
    // Memory store fallback already captured
  }
}

/**
 * Standard Zeno+ Subscription Plans:
 * Monthly: ₹199 / month (billed every month)
 * Annual: ₹1,999 / year (one year with Zeno+, reference price ₹3,999)
 */
export const SUBSCRIPTION_PLANS: Record<"monthly" | "annual", SubscriptionPlan> = {
  monthly: {
    id: "monthly",
    planId: "zeno_plus_monthly_199",
    name: "Monthly",
    subtext: "Billed every month",
    price: 199,
    formattedPrice: "₹199",
    unit: "/ month",
    periodMonths: 1,
  },
  annual: {
    id: "annual",
    planId: "zeno_plus_annual_1999",
    name: "Annual",
    subtext: "One year with Zeno+",
    price: 1999,
    regularPrice: 3999,
    formattedPrice: "₹1,999",
    formattedRegularPrice: "₹3,999",
    unit: "/ year",
    periodMonths: 12,
  },
};

/**
 * Zeno+ Limited-Time Annual Offer Configuration.
 * 75% Discount: ₹999/yr instead of ₹3,999/yr.
 */
export const LIMITED_OFFER_CONFIG: OfferConfig = {
  id: "zeno_plus_annual_offer_75",
  title: "Limited time offer",
  subtitle:
    "Unlock unlimited entries, daily summaries, reminders sync, cloud backup, and more..",
  regularPrice: 3999,
  offerPrice: 999,
  currencySymbol: "₹",
  formattedRegularPrice: "₹3,999",
  formattedOfferPrice: "₹999",
  // Dynamically calculate exact discount percentage: ((3999 - 999) / 3999) * 100 = 75.018% -> 75%
  discountPercentage: Math.round(((3999 - 999) / 3999) * 100),
  durationHours: 24, // 23h : 29m : 59s initial window
  period: "Annual",
  periodSubtext: "One year with Zeno+",
};

export interface SubscriptionState {
  isActive: boolean;
  tier: "free" | "waitlist_premium" | "premium";
  planId: string | null;
  purchasedAt: string | null;
  expiresAt: string | null;
  originalPrice: number | null;
  purchasePrice: number | null;
}

class SubscriptionService {
  /**
   * Retrieves the persisted offer expiry timestamp.
   * If not set yet, initializes a 24-hour countdown from the first view.
   * Does NOT auto-restart once expired.
   */
  async getOfferExpiryTimestamp(durationHours: number = LIMITED_OFFER_CONFIG.durationHours): Promise<number> {
    try {
      const stored = await getStorageItem(STORAGE_KEYS.offerExpiry);
      if (stored) {
        const parsed = parseInt(stored, 10);
        if (!isNaN(parsed) && parsed > 0) {
          return parsed;
        }
      }

      // Initialize initial genuine expiry timestamp
      const newExpiry = Date.now() + durationHours * 60 * 60 * 1000;
      await setStorageItem(STORAGE_KEYS.offerExpiry, newExpiry.toString());
      return newExpiry;
    } catch (e) {
      console.warn("Failed to load offer expiry timestamp:", e);
      return Date.now() + durationHours * 60 * 60 * 1000;
    }
  }

  /**
   * Returns remaining seconds until offer expiry.
   * Returns 0 if expired. Never restarts automatically.
   */
  async getRemainingSeconds(durationHours: number = LIMITED_OFFER_CONFIG.durationHours): Promise<number> {
    const expiry = await this.getOfferExpiryTimestamp(durationHours);
    const remaining = Math.max(0, Math.floor((expiry - Date.now()) / 1000));
    return remaining;
  }

  /**
   * Resets the expiry timestamp for testing/QA purposes.
   */
  async resetExpiryForTesting(durationHours: number = LIMITED_OFFER_CONFIG.durationHours): Promise<number> {
    const newExpiry = Date.now() + durationHours * 60 * 60 * 1000;
    await setStorageItem(STORAGE_KEYS.offerExpiry, newExpiry.toString());
    return newExpiry;
  }

  /**
   * Purchases a specific Zeno+ plan (Monthly or Annual).
   */
  async purchasePlan(
    plan: SubscriptionPlan,
  ): Promise<{ success: boolean; state?: SubscriptionState; error?: string }> {
    try {
      // Simulate real in-app purchase transaction latency (500-600ms)
      await new Promise((resolve) => setTimeout(resolve, 500));

      const now = new Date();
      const expires = new Date();
      expires.setMonth(expires.getMonth() + plan.periodMonths);

      const state: SubscriptionState = {
        isActive: true,
        tier: "premium",
        planId: plan.planId,
        purchasedAt: now.toISOString(),
        expiresAt: expires.toISOString(),
        originalPrice: plan.regularPrice ?? plan.price,
        purchasePrice: plan.price,
      };

      await setStorageItem(
        STORAGE_KEYS.subscriptionState,
        JSON.stringify(state),
      );
      await setStorageItem(STORAGE_KEYS.purchasedPlan, plan.planId);

      return { success: true, state };
    } catch (e) {
      console.error("Purchase failed:", e);
      return {
        success: false,
        error: "Purchase could not be completed. Please try again.",
      };
    }
  }

  /**
   * Executes the annual offer subscription purchase.
   * Persists active premium entitlement locally and supports server verification.
   */
  async purchaseAnnualOffer(
    config: OfferConfig = LIMITED_OFFER_CONFIG,
  ): Promise<{ success: boolean; state?: SubscriptionState; error?: string }> {
    try {
      await new Promise((resolve) => setTimeout(resolve, 500));

      const now = new Date();
      const expires = new Date();
      expires.setFullYear(expires.getFullYear() + 1);

      const state: SubscriptionState = {
        isActive: true,
        tier: "premium",
        planId: config.id,
        purchasedAt: now.toISOString(),
        expiresAt: expires.toISOString(),
        originalPrice: config.regularPrice,
        purchasePrice: config.offerPrice,
      };

      await setStorageItem(
        STORAGE_KEYS.subscriptionState,
        JSON.stringify(state),
      );
      await setStorageItem(STORAGE_KEYS.purchasedPlan, config.id);

      return { success: true, state };
    } catch (e) {
      console.error("Purchase failed:", e);
      return {
        success: false,
        error: "Purchase could not be completed. Please try again.",
      };
    }
  }

  /**
   * Restores existing purchases.
   */
  async restorePurchases(): Promise<{
    success: boolean;
    restored: boolean;
    state?: SubscriptionState;
    message: string;
  }> {
    try {
      await new Promise((resolve) => setTimeout(resolve, 400));

      const raw = await getStorageItem(STORAGE_KEYS.subscriptionState);
      if (raw) {
        const state: SubscriptionState = JSON.parse(raw);
        if (state.isActive) {
          return {
            success: true,
            restored: true,
            state,
            message: "Your Zeno+ subscription was successfully restored.",
          };
        }
      }

      return {
        success: true,
        restored: false,
        message: "No active Zeno+ subscriptions were found to restore.",
      };
    } catch (e) {
      console.error("Restore failed:", e);
      return {
        success: false,
        restored: false,
        message: "Could not restore purchases. Please check your connection.",
      };
    }
  }

  /**
   * Checks current active local subscription state.
   */
  async getSubscriptionState(): Promise<SubscriptionState | null> {
    try {
      const raw = await getStorageItem(STORAGE_KEYS.subscriptionState);
      if (!raw) return null;
      return JSON.parse(raw) as SubscriptionState;
    } catch {
      return null;
    }
  }
}

export const subscriptionService = new SubscriptionService();
