import { test, describe } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  isValidEmail,
  normalizeEmail,
  maskEmail,
  authService,
  checkFeatureAccess,
} from "../services/auth.service";

describe("Email Authentication & Validation Engine", () => {
  describe("Email Normalization & RFC Validation", () => {
    test("Normalizes email by trimming whitespace and converting to lowercase", () => {
      assert.equal(
        normalizeEmail("  User.Test@Gmail.COM  "),
        "user.test@gmail.com"
      );
      assert.equal(
        normalizeEmail("\tSAHIL@company.co.in\n"),
        "sahil@company.co.in"
      );
    });

    test("Accepts standard valid email addresses", () => {
      assert.ok(isValidEmail("user@gmail.com"));
      assert.ok(isValidEmail("sahil.mulla@zeno.finance"));
      assert.ok(isValidEmail("investor+zeno@fund.io"));
      assert.ok(isValidEmail("custom.name@domain.co.uk"));
    });

    test("Rejects malformed and invalid email formats", () => {
      assert.equal(isValidEmail("plainaddress"), false);
      assert.equal(isValidEmail("@missingusername.com"), false);
      assert.equal(isValidEmail("username@.com"), false);
      assert.equal(isValidEmail("username@domain"), false);
      assert.equal(isValidEmail("user name@gmail.com"), false);
      assert.equal(isValidEmail(""), false);
    });

    test("Masks email for secure on-screen display", () => {
      assert.equal(maskEmail("sahilmulla@gmail.com"), "sa********@gmail.com");
      assert.equal(maskEmail("ab@domain.com"), "ab****@domain.com");
      assert.equal(maskEmail("z@x.org"), "z****@x.org");
      assert.equal(maskEmail("alexander@zeno.co"), "al*******@zeno.co");
    });
  });

  describe("OTP Verification Code Validation & Safety", () => {
    test("Enforces strictly 6 numeric digits for OTP verification", async () => {
      // Less than 6 digits
      const shortRes = await authService.verifyOTP("test@zeno.com", "12345");
      assert.equal(shortRes.success, false);
      assert.ok(shortRes.error?.includes("6-digit"));

      // More than 6 digits
      const longRes = await authService.verifyOTP("test@zeno.com", "1234567");
      assert.equal(longRes.success, false);
      assert.ok(longRes.error?.includes("6-digit"));

      // Alphanumeric code
      const alphaRes = await authService.verifyOTP("test@zeno.com", "12A456");
      assert.equal(alphaRes.success, false);
      assert.ok(alphaRes.error?.includes("6-digit"));
    });

    test("Rejects empty or blank email during OTP dispatch", async () => {
      const res = await authService.sendOTP("   ");
      assert.equal(res.success, false);
      assert.ok(res.error?.includes("valid email"));
    });
  });

  describe("Session Persistence & Financial Data Independence", () => {
    test("FinanceContext signOut preserves local financial transactions and accounts", () => {
      const financeContextCode = fs.readFileSync(
        path.resolve(__dirname, "../context/FinanceContext.tsx"),
        "utf8"
      );

      // Verify signOut removes only authState and does NOT remove transactions, accounts, or categories
      const signOutMatch = financeContextCode.match(
        /const signOut = useCallback\(async \(\) => \{([\s\S]*?)\}, \[logPrivacyEvent\]\);/
      );
      assert.ok(signOutMatch, "signOut implementation must exist in FinanceContext");
      const signOutBody = signOutMatch[1];

      assert.ok(
        signOutBody.includes("removeItem(KEYS.authState)"),
        "signOut must remove authState"
      );
      assert.ok(
        !signOutBody.includes("removeItem(KEYS.transactions)"),
        "signOut MUST NOT delete local transactions"
      );
      assert.ok(
        !signOutBody.includes("removeItem(KEYS.accounts)"),
        "signOut MUST NOT delete local accounts"
      );
      assert.ok(
        !signOutBody.includes("removeItem(KEYS.categories)"),
        "signOut MUST NOT delete local categories"
      );
    });

    test("Supabase SecureStore adapter handles platform fallbacks", () => {
      const supabaseLib = fs.readFileSync(
        path.resolve(__dirname, "../lib/supabase.ts"),
        "utf8"
      );

      assert.ok(
        supabaseLib.includes("SecureStore.getItemAsync"),
        "Supabase client must use SecureStore for hardware-backed token encryption"
      );
      assert.ok(
        supabaseLib.includes("AsyncStorage"),
        "Supabase client must provide graceful fallback for web/test environments"
      );
      assert.ok(
        !supabaseLib.includes("service_role"),
        "Supabase client must never expose the service-role key"
      );
    });
  });

  describe("Routing & Flow Verification", () => {
    test("_layout.tsx routes unauthenticated users to (auth)/login and preserves onboarding for new users", () => {
      const layoutCode = fs.readFileSync(
        path.resolve(__dirname, "../app/_layout.tsx"),
        "utf8"
      );

      assert.ok(
        layoutCode.includes("AuthProvider"),
        "_layout.tsx must wrap the application tree with AuthProvider"
      );
      assert.ok(
        layoutCode.includes("/(auth)/login"),
        "_layout.tsx must redirect unauthenticated users to /(auth)/login"
      );
      assert.ok(
        layoutCode.includes("/welcome"),
        "_layout.tsx must direct authenticated first-time users to onboarding /welcome"
      );
      assert.ok(
        layoutCode.includes("/(tabs)"),
        "_layout.tsx must direct authenticated returning users to home /(tabs)"
      );
    });

    test("All required authentication screens exist and are accessible", () => {
      const loginExists = fs.existsSync(
        path.resolve(__dirname, "../app/(auth)/login.tsx")
      );
      const verifyOtpExists = fs.existsSync(
        path.resolve(__dirname, "../app/(auth)/verify-otp.tsx")
      );
      const authSuccessExists = fs.existsSync(
        path.resolve(__dirname, "../app/(auth)/auth-success.tsx")
      );
      const layoutExists = fs.existsSync(
        path.resolve(__dirname, "../app/(auth)/_layout.tsx")
      );

      assert.ok(loginExists, "Screen 1: (auth)/login.tsx must exist");
      assert.ok(verifyOtpExists, "Screen 2: (auth)/verify-otp.tsx must exist");
      assert.ok(authSuccessExists, "Screen 3: (auth)/auth-success.tsx must exist");
      assert.ok(layoutExists, "(auth)/_layout.tsx must exist");
    });
  });

  describe("Database Migration & Security Policies", () => {
    test("Database migration creates profiles with strict RLS and auth trigger", () => {
      const migrationCode = fs.readFileSync(
        path.resolve(
          __dirname,
          "../../../lib/db/migrations/0002_user_profiles_and_auth_trigger.sql"
        ),
        "utf8"
      );

      assert.ok(
        migrationCode.includes("CREATE TABLE IF NOT EXISTS public.profiles"),
        "Migration must create public.profiles table"
      );
      assert.ok(
        migrationCode.includes("ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY"),
        "Migration must enable RLS on profiles"
      );
      assert.ok(
        migrationCode.includes("auth.uid() = id"),
        "Migration must enforce auth.uid() = id policy"
      );
      assert.ok(
        migrationCode.includes("on_auth_user_created"),
        "Migration must define trigger on auth.users for automatic profile creation"
      );
      assert.ok(
        migrationCode.includes("public.user_entitlements"),
        "Migration must define user_entitlements for waitlist verification"
      );
    });
  });

  describe("Guest Access Architecture & Centralized Feature Gating", () => {
    test("continueAsGuest activates guest mode without creating verified user", async () => {
      await authService.clearGuestSession();
      assert.equal(await authService.isGuestSession(), false);

      const res = await authService.continueAsGuest();
      assert.equal(res.success, true);
      assert.equal(await authService.isGuestSession(), true);

      const accessState = await authService.getAccessState();
      assert.equal(accessState.accessState, "guest");
      assert.equal(accessState.isGuest, true);
      assert.equal(accessState.user, null);
      assert.equal(accessState.session, null);
    });

    test("checkFeatureAccess allows free features for guest and authenticated users", () => {
      // Free features allowed for guests
      const guestTracking = checkFeatureAccess("guest", null, "basic_tracking");
      assert.equal(guestTracking.allowed, true);
      assert.equal(guestTracking.requiresPremium, false);

      const guestBudgeting = checkFeatureAccess("guest", null, "category_budgeting");
      assert.equal(guestBudgeting.allowed, true);

      const guestMoneyArchitect = checkFeatureAccess("guest", null, "money_architect");
      assert.equal(guestMoneyArchitect.allowed, true);

      // Free features allowed for authenticated users
      const authTracking = checkFeatureAccess("authenticated", { hasPremium: false, tier: "free", expiresAt: null }, "basic_tracking");
      assert.equal(authTracking.allowed, true);
    });

    test("checkFeatureAccess strictly restricts premium features from guest users", () => {
      // Premium features strictly blocked for guests
      const guestCloudSync = checkFeatureAccess("guest", null, "cloud_sync");
      assert.equal(guestCloudSync.allowed, false);
      assert.equal(guestCloudSync.requiresAuth, true);
      assert.equal(guestCloudSync.requiresPremium, true);
      assert.ok(guestCloudSync.reason?.includes("verified account"));

      const guestAnalytics = checkFeatureAccess("guest", null, "advanced_analytics");
      assert.equal(guestAnalytics.allowed, false);
      assert.equal(guestAnalytics.requiresPremium, true);
    });

    test("checkFeatureAccess grants premium features only to verified users with active entitlement", () => {
      // Verified user without premium
      const freeUserSync = checkFeatureAccess("authenticated", { hasPremium: false, tier: "free", expiresAt: null }, "cloud_sync");
      assert.equal(freeUserSync.allowed, false);
      assert.equal(freeUserSync.requiresPremium, true);

      // Verified user with active waitlist premium
      const premiumUserSync = checkFeatureAccess("authenticated", { hasPremium: true, tier: "waitlist_premium", expiresAt: null }, "cloud_sync");
      assert.equal(premiumUserSync.allowed, true);
      assert.equal(premiumUserSync.requiresPremium, true);
    });

    test("checkFeatureAccess blocks unauthenticated users from in-app features", () => {
      const unauthAccess = checkFeatureAccess("unauthenticated", null, "basic_tracking");
      assert.equal(unauthAccess.allowed, false);
      assert.equal(unauthAccess.requiresAuth, true);
    });

    test("signOut clears guest session and resets access state to unauthenticated", async () => {
      await authService.continueAsGuest();
      assert.equal(await authService.isGuestSession(), true);

      await authService.signOut();
      assert.equal(await authService.isGuestSession(), false);

      const accessState = await authService.getAccessState();
      assert.equal(accessState.accessState, "unauthenticated");
      assert.equal(accessState.isGuest, false);
    });
  });

  describe("UI Layout & Positioning Refinements", () => {
    test("login.tsx positions email entry section upward and includes Continue as Guest directly below Continue", () => {
      const loginCode = fs.readFileSync(
        path.resolve(__dirname, "../app/(auth)/login.tsx"),
        "utf8"
      );

      assert.ok(
        loginCode.includes("mascotWindow"),
        "login.tsx must have mascotWindow for mascot-driven entry layout"
      );
      assert.ok(
        loginCode.includes("styles.emailModeContainer"),
        "login.tsx must preserve emailModeContainer for OTP email form"
      );
      assert.ok(
        loginCode.includes("styles.continueButton"),
        "login.tsx must preserve continueButton"
      );
      assert.ok(
        loginCode.includes("Continue as Guest"),
        "login.tsx must contain 'Continue as Guest' secondary action directly below Continue"
      );
      assert.ok(
        loginCode.includes("handleContinueAsGuest"),
        "login.tsx must handle continueAsGuest action"
      );
      assert.ok(
        loginCode.includes("styles.guestButton"),
        "login.tsx must style guestButton as subtle secondary text button"
      );
    });

    test("verify-otp.tsx centers content and has Continue as Guest completely removed", () => {
      const verifyCode = fs.readFileSync(
        path.resolve(__dirname, "../app/(auth)/verify-otp.tsx"),
        "utf8"
      );

      assert.ok(
        verifyCode.includes("centerSection"),
        "verify-otp.tsx must have centerSection positioning verification content slightly above midpoint"
      );
      assert.equal(
        verifyCode.includes("Continue as Guest"),
        false,
        "verify-otp.tsx MUST NOT contain 'Continue as Guest' - it belongs exclusively on Welcome screen"
      );
      assert.equal(
        verifyCode.includes("handleContinueAsGuest"),
        false,
        "verify-otp.tsx must not contain handleContinueAsGuest"
      );
      assert.ok(
        verifyCode.includes("handleVerify"),
        "verify-otp.tsx must preserve handleVerify action"
      );
      assert.ok(
        verifyCode.includes("handleResend"),
        "verify-otp.tsx must preserve handleResend action"
      );
    });

    test("profile.tsx displays Sign In for guest mode and Sign Out for authenticated users", () => {
      const profileCode = fs.readFileSync(
        path.resolve(__dirname, "../app/(tabs)/profile.tsx"),
        "utf8"
      );

      assert.ok(
        profileCode.includes("Account Status: Guest"),
        "profile.tsx must display 'Account Status: Guest' when in guest mode"
      );
      assert.ok(
        profileCode.includes("styles.signInBtn"),
        "profile.tsx must render signInBtn for guest users"
      );
      assert.ok(
        profileCode.includes("Sign In"),
        "profile.tsx must show Sign In text for guest users"
      );
      assert.ok(
        profileCode.includes("styles.signOutBtn"),
        "profile.tsx must render signOutBtn for authenticated users"
      );
      assert.ok(
        profileCode.includes("/(auth)/login"),
        "profile.tsx must navigate to /(auth)/login when guest taps Sign In"
      );
    });

    test("_layout.tsx correctly recognizes guest mode without trapping or repeatedly prompting for verification", () => {
      const layoutCode = fs.readFileSync(
        path.resolve(__dirname, "../app/_layout.tsx"),
        "utf8"
      );

      assert.ok(
        layoutCode.includes("accessState === \"guest\""),
        "_layout.tsx must permit guest users to access the application"
      );
      assert.ok(
        layoutCode.includes("syncGuestAuth"),
        "_layout.tsx must synchronize guest auth state with FinanceContext"
      );
      assert.ok(
        layoutCode.includes("accessState === \"authenticated\" && inAuthGroup"),
        "_layout.tsx must allow guest users to navigate to (auth)/login without being prematurely ejected"
      );
    });
  });

  describe("Auth Success Mascot, OTP Back Button Removal, Custom Sign Out Modal, and Guest Flow", () => {
    test("auth-success.tsx renders MascotGuide and removes tick icon", () => {
      const authSuccessCode = fs.readFileSync(
        path.resolve(__dirname, "../app/(auth)/auth-success.tsx"),
        "utf8"
      );

      assert.ok(
        authSuccessCode.includes("MascotGuide"),
        "auth-success.tsx must render MascotGuide"
      );
      assert.ok(
        authSuccessCode.includes('mascot="completed"'),
        "auth-success.tsx must display the completed celebratory mascot"
      );
      assert.equal(
        authSuccessCode.includes("styles.successBadge"),
        false,
        "auth-success.tsx must have removed the tick circle/successBadge"
      );
      assert.equal(
        authSuccessCode.includes('name="check"'),
        false,
        "auth-success.tsx must have removed the Feather check/tick icon"
      );
      assert.ok(
        authSuccessCode.includes("isGuest"),
        "auth-success.tsx must support guest account mode"
      );
    });

    test("verify-otp.tsx removes top-left back button while preserving Change email", () => {
      const verifyCode = fs.readFileSync(
        path.resolve(__dirname, "../app/(auth)/verify-otp.tsx"),
        "utf8"
      );

      assert.equal(
        verifyCode.includes('name="arrow-left"'),
        false,
        "verify-otp.tsx must not contain a top-left back arrow"
      );
      assert.equal(
        verifyCode.includes("styles.backButton"),
        false,
        "verify-otp.tsx must not have backButton style"
      );
      assert.ok(
        verifyCode.includes("Change email"),
        "verify-otp.tsx must preserve Change email button"
      );
    });

    test("_layout.tsx does not prematurely jump away during verify-otp or auth-success", () => {
      const layoutCode = fs.readFileSync(
        path.resolve(__dirname, "../app/_layout.tsx"),
        "utf8"
      );

      assert.ok(
        layoutCode.includes('segments[1] === "auth-success" || segments[1] === "verify-otp"'),
        "_layout.tsx must guard against redirecting during OTP verification or auth-success transition"
      );
    });

    test("profile.tsx uses custom SignOutModal instead of native Alert.alert for signing out", () => {
      const profileCode = fs.readFileSync(
        path.resolve(__dirname, "../app/(tabs)/profile.tsx"),
        "utf8"
      );
      const modalExists = fs.existsSync(
        path.resolve(__dirname, "../components/SignOutModal.tsx")
      );

      assert.ok(modalExists, "components/SignOutModal.tsx must exist");
      assert.ok(
        profileCode.includes("SignOutModal"),
        "profile.tsx must import and render SignOutModal"
      );
      assert.ok(
        profileCode.includes("setSignOutModalVisible(true)"),
        "profile.tsx must open SignOutModal when tapping Sign Out"
      );
      assert.equal(
        profileCode.includes('Alert.alert(\n                  "Sign Out"'),
        false,
        "profile.tsx must not use native Alert.alert for Sign Out"
      );
    });

    test("login.tsx routes guest sign-in to auth-success before entering app", () => {
      const loginCode = fs.readFileSync(
        path.resolve(__dirname, "../app/(auth)/login.tsx"),
        "utf8"
      );

      assert.ok(
        loginCode.includes('pathname: "/(auth)/auth-success"'),
        "login.tsx handleContinueAsGuest must navigate to /(auth)/auth-success"
      );
      assert.ok(
        loginCode.includes('isGuest: "true"'),
        "login.tsx handleContinueAsGuest must pass isGuest parameter to auth-success"
      );
    });
  });
});

