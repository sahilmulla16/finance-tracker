import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  GOOGLE_SCOPES,
  getGoogleWebClientId,
  isGoogleSignInConfigured,
  signInWithGoogleNative,
} from "../services/googleAuth";
import { authService } from "../services/auth.service";

const originalWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

describe("Zeno Native Google Sign-In & Auth Redesign", () => {
  afterEach(() => {
    if (originalWebClientId === undefined) {
      delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
    } else {
      process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = originalWebClientId;
    }
  });

  it("1. Requests only minimal OpenID, profile, and email scopes", () => {
    assert.deepEqual([...GOOGLE_SCOPES], ["openid", "profile", "email"]);
  });

  it("2. Validates EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID safely", () => {
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = "";
    assert.equal(getGoogleWebClientId(), "");
    assert.equal(isGoogleSignInConfigured(), false);

    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = "your-google-web-client-id";
    assert.equal(isGoogleSignInConfigured(), false);

    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID =
      "1234567890-abc123def.apps.googleusercontent.com";
    assert.equal(isGoogleSignInConfigured(), true);
  });

  it("3. Returns clean non-crashing configuration error when Web Client ID is missing", async () => {
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = "";
    const nativeRes = await signInWithGoogleNative();
    assert.equal(nativeRes.type, "not_configured");

    const authRes = await authService.signInWithGoogle();
    assert.equal(authRes.success, false);
    assert.equal(authRes.session, null);
    assert.equal(authRes.isConfigurationError, true);
    assert.ok(authRes.error);
  });

  it("4. AuthService & AuthContext wire signInWithIdToken and single-flight lock", () => {
    const authServiceSrc = fs.readFileSync(
      path.resolve(__dirname, "../services/auth.service.ts"),
      "utf-8",
    );
    const authContextSrc = fs.readFileSync(
      path.resolve(__dirname, "../context/AuthContext.tsx"),
      "utf-8",
    );

    assert.match(authServiceSrc, /supabase\.auth\.signInWithIdToken\(\{/);
    assert.match(authServiceSrc, /provider:\s*"google"/);
    assert.match(authServiceSrc, /signOutGoogleNative\(\)/);
    assert.match(authContextSrc, /googleSignInLockRef/);
    assert.match(authContextSrc, /clearGuestSession\(\)/);
    assert.match(authContextSrc, /loadUserData\(res\.session\)/);
  });

  it("5. Login screen implements mascot-driven entry UI, Google primary CTA, and Email secondary CTA", () => {
    const loginSrc = fs.readFileSync(
      path.resolve(__dirname, "../app/(auth)/login.tsx"),
      "utf-8",
    );
    const googleLogoSrc = fs.readFileSync(
      path.resolve(__dirname, "../components/auth/GoogleLogoIcon.tsx"),
      "utf-8",
    );

    // Brand & Copy
    assert.match(loginSrc, /zeno/);
    assert.match(loginSrc, /Your money\.(\\n|\s+)Your clarity\./);
    assert.match(loginSrc, /A smarter way to understand your money\./);
    assert.match(loginSrc, /Continue with Google/);
    assert.match(loginSrc, /Continue with Email/);
    assert.match(loginSrc, /Your financial data stays yours\./);
    assert.match(loginSrc, /Terms of Service/);
    assert.match(loginSrc, /Privacy Policy/);

    // Entry mode hides email input by default
    assert.match(loginSrc, /useState<AuthEntryStep>\("entry"\)/);
    assert.doesNotMatch(loginSrc, /Apple/i);

    // Uses static auth-bg.jpg with embedded mascot (no duplicate MascotGuide) + reduced motion
    assert.match(loginSrc, /auth-bg\.jpg/);
    assert.doesNotMatch(loginSrc, /<MascotGuide\b/);
    assert.match(loginSrc, /useReducedMotion/);

    // Official 4-color Google mark
    assert.match(googleLogoSrc, /#4285F4/);
    assert.match(googleLogoSrc, /#34A853/);
    assert.match(googleLogoSrc, /#FBBC05/);
    assert.match(googleLogoSrc, /#EA4335/);
  });

  it("6. .env.example documents EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID without exposing secrets", () => {
    const envExample = fs.readFileSync(
      path.resolve(__dirname, "../.env.example"),
      "utf-8",
    );
    assert.match(envExample, /EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=/);
    assert.doesNotMatch(envExample, /GOOGLE_CLIENT_SECRET/i);
    assert.doesNotMatch(envExample, /SERVICE_ROLE/i);
  });
});
