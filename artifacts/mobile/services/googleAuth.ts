import { GoogleUserProfile } from "../types/auth";

let Constants: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Constants = require("expo-constants").default || require("expo-constants");
} catch {
  Constants = null;
}

type GoogleSigninModule = typeof import("@react-native-google-signin/google-signin");

let googleSigninLib: GoogleSigninModule | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  googleSigninLib = require("@react-native-google-signin/google-signin");
} catch {
  googleSigninLib = null;
}

export const GOOGLE_SCOPES = ["openid", "profile", "email"] as const;

export function getGoogleWebClientId(): string {
  const fromEnv = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || "";
  const fromExtra = Constants?.expoConfig?.extra?.googleWebClientId || "";
  return (fromEnv || fromExtra).trim();
}

export function isGoogleSignInConfigured(): boolean {
  const webClientId = getGoogleWebClientId();
  return (
    Boolean(webClientId) &&
    !webClientId.includes("your-google-web-client-id") &&
    !webClientId.includes("pocketflow-google-client-id") &&
    webClientId.endsWith(".apps.googleusercontent.com")
  );
}

let configuredClientId: string | null = null;

/**
 * Idempotently configures @react-native-google-signin/google-signin.
 * Never logs or exposes any client secret (Web Client ID is public).
 */
export function configureGoogleSignIn(): boolean {
  const webClientId = getGoogleWebClientId();
  if (!isGoogleSignInConfigured()) {
    return false;
  }
  if (!googleSigninLib?.GoogleSignin) {
    return false;
  }
  if (configuredClientId === webClientId) {
    return true;
  }

  googleSigninLib.GoogleSignin.configure({
    webClientId,
    scopes: [...GOOGLE_SCOPES],
    offlineAccess: false,
  });
  configuredClientId = webClientId;
  return true;
}

export type NativeGoogleSignInResult =
  | {
      type: "success";
      idToken: string;
      profile: GoogleUserProfile;
    }
  | { type: "cancel" }
  | { type: "not_configured"; message: string }
  | { type: "error"; message: string };

/**
 * Launches the native Android Google account picker and returns a verified ID token
 * for Supabase `signInWithIdToken({ provider: 'google', token })`.
 */
export async function signInWithGoogleNative(): Promise<NativeGoogleSignInResult> {
  if (!isGoogleSignInConfigured()) {
    return {
      type: "not_configured",
      message:
        "Google Sign-In is not configured yet. Please continue with Email instead.",
    };
  }

  if (!googleSigninLib?.GoogleSignin) {
    return {
      type: "error",
      message:
        "Google Sign-In requires a native Android build. Please continue with Email.",
    };
  }

  if (!configureGoogleSignIn()) {
    return {
      type: "not_configured",
      message:
        "Google Sign-In is unavailable right now. Please continue with Email.",
    };
  }

  const {
    GoogleSignin,
    isSuccessResponse,
    isCancelledResponse,
    isErrorWithCode,
    statusCodes,
  } = googleSigninLib;

  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();

    if (isCancelledResponse(response)) {
      return { type: "cancel" };
    }

    if (!isSuccessResponse(response)) {
      return { type: "cancel" };
    }

    const idToken = response.data.idToken;
    if (!idToken) {
      return {
        type: "error",
        message:
          "Google did not return an identity token. Verify your Web Client ID and SHA-1 configuration.",
      };
    }

    const user = response.data.user;
    return {
      type: "success",
      idToken,
      profile: {
        id: user.id,
        email: user.email,
        name: user.name || user.givenName || user.email.split("@")[0] || "Zeno User",
        givenName: user.givenName || undefined,
        familyName: user.familyName || undefined,
        picture: user.photo || undefined,
      },
    };
  } catch (err: unknown) {
    if (isErrorWithCode(err)) {
      if (err.code === statusCodes.SIGN_IN_CANCELLED) {
        return { type: "cancel" };
      }
      if (err.code === statusCodes.IN_PROGRESS) {
        return {
          type: "error",
          message: "Google Sign-In is already in progress.",
        };
      }
      if (err.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        return {
          type: "error",
          message:
            "Google Play Services is unavailable or outdated on this device. Please update it or continue with Email.",
        };
      }
      if (err.code === "DEVELOPER_ERROR" || err.code === "10") {
        return {
          type: "error",
          message:
            "Google Sign-In is not authorized for this app signature yet. Please continue with Email.",
        };
      }
      if (err.code === "NETWORK_ERROR" || err.code === "7") {
        return {
          type: "error",
          message:
            "Unable to reach Google right now. Check your connection and try again.",
        };
      }
    }

    const msg =
      err && typeof err === "object" && "message" in err
        ? String((err as { message?: unknown }).message || "").toLowerCase()
        : "";
    if (msg.includes("cancel")) {
      return { type: "cancel" };
    }
    if (msg.includes("network") || msg.includes("internet") || msg.includes("timeout")) {
      return {
        type: "error",
        message:
          "Unable to connect. Please check your internet connection and try again.",
      };
    }

    return {
      type: "error",
      message: "Couldn't complete Google Sign-In. Please try again or use Email.",
    };
  }
}

/**
 * Signs out of the native Google session cleanly so the user can pick another account later.
 */
export async function signOutGoogleNative(): Promise<void> {
  try {
    if (googleSigninLib?.GoogleSignin && isGoogleSignInConfigured()) {
      await googleSigninLib.GoogleSignin.signOut();
    }
  } catch {
    // Ignore if user was not signed in with Google
  }
}
