import { UserEntitlement } from "./auth.service";
import { AuthAccessState } from "../types/auth";

export type FeatureKey =
  | "basic_tracking"
  | "category_budgeting"
  | "manual_expense_logging"
  | "quick_add"
  | "smart_auto_track"
  | "voice_logging"
  | "money_architect"
  | "cloud_sync"
  | "advanced_analytics"
  | "export_data"
  | "unlimited_goals";

export interface FeatureAccessResult {
  allowed: boolean;
  requiresAuth: boolean;
  requiresPremium: boolean;
  reason?: string;
}

/**
 * Extensible central registry of free vs premium features.
 * Free features are accessible to both verified users and guests.
 * Premium features require a verified account with active premium entitlement.
 */
export const FREE_FEATURES: Record<FeatureKey, boolean> = {
  basic_tracking: true,
  category_budgeting: true,
  manual_expense_logging: true,
  quick_add: true,
  smart_auto_track: true,
  voice_logging: true,
  money_architect: true,
  cloud_sync: false,          // Premium only
  advanced_analytics: false,  // Premium only
  export_data: false,         // Premium only
  unlimited_goals: false,     // Premium only
};

/**
 * Centralized feature-access checker.
 *
 * Requirements:
 * 1. Guest users must not receive premium entitlements.
 * 2. Do not grant premium access by default.
 * 3. Do not treat a guest as an email-verified account.
 * 4. Free features are accessible to both authenticated and guest users.
 * 5. Unauthenticated users cannot access in-app features.
 */
export function checkFeatureAccess(
  accessState: AuthAccessState,
  entitlement: UserEntitlement | null,
  feature: FeatureKey | string,
): FeatureAccessResult {
  // Unauthenticated users cannot access in-app features
  if (accessState === "unauthenticated") {
    return {
      allowed: false,
      requiresAuth: true,
      requiresPremium: false,
      reason: "Authentication required to access this feature.",
    };
  }

  const isConfiguredFree = FREE_FEATURES[feature as FeatureKey] ?? false;

  // Free features are accessible to both authenticated and guest users
  if (isConfiguredFree) {
    return {
      allowed: true,
      requiresAuth: false,
      requiresPremium: false,
    };
  }

  // Premium features:
  // Guest users NEVER receive premium access
  if (accessState === "guest") {
    return {
      allowed: false,
      requiresAuth: true,
      requiresPremium: true,
      reason: "This feature requires a verified account with Zeno Premium.",
    };
  }

  // Authenticated users: evaluate server-backed premium entitlement
  const hasPremium = Boolean(entitlement?.hasPremium);
  if (hasPremium) {
    return {
      allowed: true,
      requiresAuth: false,
      requiresPremium: true,
    };
  }

  return {
    allowed: false,
    requiresAuth: false,
    requiresPremium: true,
    reason: "This feature requires Zeno Premium.",
  };
}

