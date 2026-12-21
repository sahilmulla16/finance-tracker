import {
  AuthChangeEvent,
  Session,
  Subscription,
  User,
} from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { signInWithGoogleNative, signOutGoogleNative } from "./googleAuth";
import { AuthAccessState } from "../types/auth";
import {
  FeatureKey,
  FeatureAccessResult,
  FREE_FEATURES,
  checkFeatureAccess,
} from "./accessControl";

export {
  FeatureKey,
  FeatureAccessResult,
  FREE_FEATURES,
  checkFeatureAccess,
};

export const STORAGE_KEY_GUEST_SESSION = "@zeno/guest_session";

// Safe AsyncStorage loader for test environments & native
let AsyncStorage: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  AsyncStorage =
    require("@react-native-async-storage/async-storage").default ||
    require("@react-native-async-storage/async-storage");
} catch {
  AsyncStorage = null;
}

const memoryStore = new Map<string, string>();

async function storageGet(key: string): Promise<string | null> {
  if (AsyncStorage?.getItem) {
    try {
      return await AsyncStorage.getItem(key);
    } catch {
      return memoryStore.get(key) || null;
    }
  }
  return memoryStore.get(key) || null;
}

async function storageSet(key: string, value: string): Promise<void> {
  memoryStore.set(key, value);
  if (AsyncStorage?.setItem) {
    try {
      await AsyncStorage.setItem(key, value);
    } catch {
      // ignore
    }
  }
}

async function storageRemove(key: string): Promise<void> {
  memoryStore.delete(key);
  if (AsyncStorage?.removeItem) {
    try {
      await AsyncStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserEntitlement {
  hasPremium: boolean;
  tier: "free" | "waitlist_premium" | "premium";
  expiresAt: string | null;
  reason?: string;
}

export interface SendOtpResult {
  success: boolean;
  error?: string;
  isConfigurationError?: boolean;
}

export interface VerifyOtpResult {
  success: boolean;
  session: Session | null;
  user: User | null;
  isNewUser?: boolean;
  error?: string;
}

export interface GoogleSignInAuthResult {
  success: boolean;
  cancelled?: boolean;
  session: Session | null;
  user: User | null;
  isNewUser?: boolean;
  error?: string;
  isConfigurationError?: boolean;
}

/**
 * Standard RFC-compliant email regex.
 */
const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

/**
 * Normalizes email address by trimming whitespace and converting to lowercase.
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Validates email format. Does not restrict to Gmail domains.
 */
export function isValidEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  return EMAIL_REGEX.test(normalized);
}

/**
 * Masks an email for privacy display (e.g., "sa****@gmail.com").
 */
export function maskEmail(email: string): string {
  const normalized = normalizeEmail(email);
  const parts = normalized.split("@");
  if (parts.length !== 2) return normalized;

  const [username, domain] = parts;
  if (username.length <= 2) {
    return `${username}****@${domain}`;
  }
  const prefix = username.slice(0, 2);
  return `${prefix}${"*".repeat(Math.max(4, username.length - 2))}@${domain}`;
}

/**
 * Maps Supabase raw authentication errors into clean, user-friendly messages.
 */
function mapAuthError(error: Error | { message?: string; status?: number }): string {
  const msg = (error.message || "").toLowerCase();

  if (msg.includes("rate limit") || msg.includes("over_email_send_rate_limit")) {
    return "Too many requests. Please wait 60 seconds before requesting another code.";
  }
  if (msg.includes("token has expired") || msg.includes("otp_expired")) {
    return "The verification code has expired. Please request a new one.";
  }
  if (
    msg.includes("invalid token") ||
    msg.includes("invalid otp") ||
    msg.includes("token is invalid") ||
    msg.includes("bad_jwt")
  ) {
    return "Invalid verification code. Please check the digits and try again.";
  }
  if (
    msg.includes("network") ||
    msg.includes("fetch failed") ||
    msg.includes("timeout") ||
    msg.includes("connection")
  ) {
    return "Unable to connect. Please check your internet connection.";
  }
  if (
    msg.includes("error sending confirmation email") ||
    msg.includes("smtp") ||
    msg.includes("email provider") ||
    msg.includes("transport")
  ) {
    return "Unable to send email. If using Resend sandbox (onboarding@resend.dev), it can only deliver to your Resend account email until a domain is verified. Use Gmail SMTP or verify a domain in Resend.";
  }
  if (msg.includes("user not found")) {
    return "Account not found. Please check your email or sign up.";
  }
  if (
    msg.includes("identity") &&
    (msg.includes("already") || msg.includes("conflict") || msg.includes("exists"))
  ) {
    return "This email is already linked to another sign-in method. Please continue with Email or try again.";
  }
  if (msg.includes("unacceptable audience") || msg.includes("invalid id token") || msg.includes("bad_id_token")) {
    return "Google sign-in verification failed. Please try again or continue with Email.";
  }

  return error.message || "An unexpected error occurred. Please try again.";
}

class AuthService {
  /**
   * Sends a 6-digit passwordless OTP verification code to the specified email address.
   * Supabase Auth automatically creates a new account if the user does not exist.
   */
  async sendOTP(email: string): Promise<SendOtpResult> {
    const normalized = normalizeEmail(email);

    if (!isValidEmail(normalized)) {
      return {
        success: false,
        error: "Please enter a valid email address.",
      };
    }

    if (!isSupabaseConfigured()) {
      return {
        success: false,
        error:
          "Supabase credentials are not configured yet. Please configure EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.",
        isConfigurationError: true,
      };
    }

    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: normalized,
        options: {
          shouldCreateUser: true,
        },
      });

      if (error) {
        return {
          success: false,
          error: mapAuthError(error),
        };
      }

      return { success: true };
    } catch (err: unknown) {
      return {
        success: false,
        error: mapAuthError(err as Error),
      };
    }
  }

  /**
   * Verifies the 6-digit OTP token entered by the user.
   * Never logs OTP tokens.
   */
  async verifyOTP(email: string, token: string): Promise<VerifyOtpResult> {
    const normalized = normalizeEmail(email);
    const cleanedToken = token.trim();

    if (!isValidEmail(normalized)) {
      return {
        success: false,
        session: null,
        user: null,
        error: "Invalid email address.",
      };
    }

    if (cleanedToken.length !== 6 || !/^\d{6}$/.test(cleanedToken)) {
      return {
        success: false,
        session: null,
        user: null,
        error: "Please enter a complete 6-digit verification code.",
      };
    }

    if (!isSupabaseConfigured()) {
      return {
        success: false,
        session: null,
        user: null,
        error: "Supabase authentication is not configured in this environment.",
      };
    }

    try {
      // 1. First try verifying as passwordless email OTP (standard signInWithOtp flow)
      let { data, error } = await supabase.auth.verifyOtp({
        email: normalized,
        token: cleanedToken,
        type: "email",
      });

      // 2. Fallback to 'signup' or 'magiclink' token type if rejected.
      // In Supabase, depending on Dashboard settings ('Confirm email' toggles),
      // the issued OTP can be mapped to 'email', 'signup', or 'magiclink'.
      if (
        error &&
        (error.message?.toLowerCase().includes("expired") ||
          error.message?.toLowerCase().includes("invalid") ||
          (error as { code?: string }).code === "otp_expired")
      ) {
        const signupAttempt = await supabase.auth.verifyOtp({
          email: normalized,
          token: cleanedToken,
          type: "signup",
        });

        if (!signupAttempt.error && (signupAttempt.data?.session || signupAttempt.data?.user)) {
          data = signupAttempt.data;
          error = null;
        } else {
          const magiclinkAttempt = await supabase.auth.verifyOtp({
            email: normalized,
            token: cleanedToken,
            type: "magiclink",
          });

          if (!magiclinkAttempt.error && (magiclinkAttempt.data?.session || magiclinkAttempt.data?.user)) {
            data = magiclinkAttempt.data;
            error = null;
          }
        }
      }

      if (error || !data) {
        return {
          success: false,
          session: null,
          user: null,
          error: mapAuthError(error || new Error("Failed to verify code")),
        };
      }

      const isNewUser = Boolean(
        data.user &&
          data.user.created_at &&
          Date.now() - new Date(data.user.created_at).getTime() < 30_000,
      );

      return {
        success: true,
        session: data.session,
        user: data.user,
        isNewUser,
      };
    } catch (err: unknown) {
      return {
        success: false,
        session: null,
        user: null,
        error: mapAuthError(err as Error),
      };
    }
  }

  /**
   * Signs in using native Google Sign-In and exchanges the Google ID token
   * for a Supabase Auth session via signInWithIdToken.
   */
  async signInWithGoogle(): Promise<GoogleSignInAuthResult> {
    if (!isSupabaseConfigured()) {
      return {
        success: false,
        session: null,
        user: null,
        error: "Authentication service is not configured in this environment.",
        isConfigurationError: true,
      };
    }

    const nativeRes = await signInWithGoogleNative();

    if (nativeRes.type === "cancel") {
      return {
        success: false,
        cancelled: true,
        session: null,
        user: null,
      };
    }

    if (nativeRes.type === "not_configured" || nativeRes.type === "error") {
      return {
        success: false,
        session: null,
        user: null,
        error: nativeRes.message,
        isConfigurationError: nativeRes.type === "not_configured",
      };
    }

    try {
      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: "google",
        token: nativeRes.idToken,
      });

      if (error || !data.session || !data.user) {
        return {
          success: false,
          session: null,
          user: null,
          error: mapAuthError(
            error || new Error("Unable to complete Google sign-in."),
          ),
        };
      }

      const isNewUser = Boolean(
        data.user.created_at &&
          Date.now() - new Date(data.user.created_at).getTime() < 30_000,
      );

      return {
        success: true,
        session: data.session,
        user: data.user,
        isNewUser,
      };
    } catch (err: unknown) {
      return {
        success: false,
        session: null,
        user: null,
        error: mapAuthError(err as Error),
      };
    }
  }

  /**
   * Returns current authenticated session.
   */
  async getCurrentSession(): Promise<Session | null> {
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session) return null;
      return data.session;
    } catch {
      return null;
    }
  }

  /**
   * Returns current authenticated user.
   */
  async getCurrentUser(): Promise<User | null> {
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) return null;
      return data.user;
    } catch {
      return null;
    }
  }

  /**
   * Activates Guest Mode session.
   * Does NOT create a verified email account, does NOT assign premium.
   */
  async continueAsGuest(): Promise<{ success: boolean }> {
    await storageSet(STORAGE_KEY_GUEST_SESSION, "true");
    return { success: true };
  }

  /**
   * Checks if an active guest session exists.
   */
  async isGuestSession(): Promise<boolean> {
    const val = await storageGet(STORAGE_KEY_GUEST_SESSION);
    return val === "true";
  }

  /**
   * Clears guest session flag.
   */
  async clearGuestSession(): Promise<void> {
    await storageRemove(STORAGE_KEY_GUEST_SESSION);
  }

  /**
   * Determines current unified access state:
   * - "authenticated": Valid Supabase session + verified user exists.
   * - "guest": Explicit Guest Mode selected without fake verified user.
   * - "unauthenticated": Neither exists.
   */
  async getAccessState(): Promise<{
    accessState: AuthAccessState;
    session: Session | null;
    user: User | null;
    isGuest: boolean;
  }> {
    const session = await this.getCurrentSession();
    if (session?.user) {
      // If user signed in with Supabase, clean up any lingering guest flag
      await this.clearGuestSession();
      return {
        accessState: "authenticated",
        session,
        user: session.user,
        isGuest: false,
      };
    }

    const isGuest = await this.isGuestSession();
    if (isGuest) {
      return {
        accessState: "guest",
        session: null,
        user: null,
        isGuest: true,
      };
    }

    return {
      accessState: "unauthenticated",
      session: null,
      user: null,
      isGuest: false,
    };
  }

  /**
   * Signs the user out from Supabase Auth and clears session tokens and guest state.
   */
  async signOut(): Promise<{ success: boolean; error?: string }> {
    try {
      await this.clearGuestSession();
      await signOutGoogleNative();
      const { error } = await supabase.auth.signOut();
      if (error) {
        return { success: false, error: error.message };
      }
      return { success: true };
    } catch (err: unknown) {
      return { success: false, error: (err as Error).message };
    }
  }

  /**
   * Subscribes to auth state changes (SIGNED_IN, SIGNED_OUT, TOKEN_REFRESHED, etc.).
   */
  onAuthStateChange(
    callback: (event: AuthChangeEvent, session: Session | null) => void,
  ): { data: { subscription: Subscription } } {
    return supabase.auth.onAuthStateChange(callback);
  }

  /**
   * Fetches user profile from public.profiles table.
   */
  async getUserProfile(userId: string): Promise<UserProfile | null> {
    if (!isSupabaseConfigured() || !userId) return null;
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, email, display_name, avatar_url, created_at, updated_at")
        .eq("id", userId)
        .maybeSingle();

      if (error || !data) return null;

      return {
        id: data.id,
        email: data.email,
        displayName: data.display_name,
        avatarUrl: data.avatar_url,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      };
    } catch {
      return null;
    }
  }

  /**
   * Server-side entitlement check.
   * Resolves unified Premium entitlement (waitlist, welcome trial, or subscription).
   * Never trusts client-side email comparison for granting Premium.
   */
  async checkWaitlistEntitlement(
    userId: string,
    email: string,
  ): Promise<UserEntitlement> {
    if (!isSupabaseConfigured() || !userId) {
      return {
        hasPremium: false,
        tier: "free",
        expiresAt: null,
      };
    }

    try {
      // Query active server entitlement grants
      const { data, error } = await supabase
        .from("user_entitlements")
        .select("tier, expires_at, is_active, entitlement_key, source, status")
        .eq("user_id", userId)
        .eq("is_active", true);

      if (!error && Array.isArray(data) && data.length > 0) {
        const now = new Date();
        const activeGrants = data.filter((g) => {
          if (g.status === "expired" || g.status === "revoked") return false;
          if (g.expires_at && new Date(g.expires_at) <= now) return false;
          return (
            g.tier === "waitlist_premium" ||
            g.tier === "premium" ||
            g.entitlement_key === "premium"
          );
        });

        if (activeGrants.length > 0) {
          const waitlistGrant = activeGrants.find(
            (g) => g.source === "waitlist" || g.tier === "waitlist_premium"
          );
          const bestGrant = waitlistGrant || activeGrants[0];

          return {
            hasPremium: true,
            tier: bestGrant.tier === "waitlist_premium" ? "waitlist_premium" : "premium",
            expiresAt: bestGrant.expires_at,
            reason:
              bestGrant.source === "waitlist" || bestGrant.tier === "waitlist_premium"
                ? "Early waitlist member benefit (6 months premium)"
                : "Zeno+ Premium Active",
          };
        }
      }

      return {
        hasPremium: false,
        tier: "free",
        expiresAt: null,
      };
    } catch {
      return {
        hasPremium: false,
        tier: "free",
        expiresAt: null,
      };
    }
  }
}

export const authService = new AuthService();
