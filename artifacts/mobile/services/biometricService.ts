// Safe accessor for Platform and Linking in both React Native and test environments
function getPlatformOS(): string {
  try {
    return require("react-native").Platform?.OS || "android";
  } catch {
    return "android";
  }
}

function getLinking(): { openSettings: () => Promise<void> } {
  try {
    return require("react-native").Linking;
  } catch {
    return { openSettings: async () => {} };
  }
}
import type * as LocalAuthenticationTypes from "expo-local-authentication";

let NativeLocalAuth: typeof LocalAuthenticationTypes | null = null;
try {
  NativeLocalAuth = require("expo-local-authentication");
} catch {
  NativeLocalAuth = null;
}

export interface BiometricAvailability {
  available: boolean;
  enrolled: boolean;
  biometricType: "fingerprint" | "facial" | "iris" | "biometrics" | "none";
  biometricLabel: string;
  errorReason?: string;
  canAuthenticate: boolean;
}

export interface BiometricAuthResult {
  success: boolean;
  error?: string;
  cancelled?: boolean;
}

export interface LocalAuthAdapter {
  hasHardwareAsync: () => Promise<boolean>;
  isEnrolledAsync: () => Promise<boolean>;
  supportedAuthenticationTypesAsync: () => Promise<number[]>;
  authenticateAsync: (options: {
    promptMessage: string;
    cancelLabel?: string;
    fallbackLabel?: string;
    disableDeviceFallback?: boolean;
  }) => Promise<{ success: boolean; error?: string; warning?: string }>;
}

let mockAdapter: LocalAuthAdapter | null = null;

// Track authentication in progress to prevent duplicate prompts and lifecycle loops
let isAuthenticating = false;
let lastAuthFinishedTimestamp = 0;

export const BiometricService = {
  /**
   * Set a custom adapter for testing or specialized environments.
   */
  setMockAdapter(adapter: LocalAuthAdapter | null): void {
    mockAdapter = adapter;
  },

  /**
   * Check if a biometric prompt is currently active on screen.
   */
  isCurrentlyAuthenticating(): boolean {
    return isAuthenticating;
  },

  /**
   * Check if a biometric prompt was recently completed (within windowMs).
   * Useful to ignore transient AppState transitions caused by system dialogs.
   */
  wasRecentlyAuthenticating(windowMs = 2000): boolean {
    return Date.now() - lastAuthFinishedTimestamp < windowMs;
  },

  /**
   * Inspect native device capabilities and enrollment status.
   */
  async checkBiometricAvailability(): Promise<BiometricAvailability> {
    try {
      const adapter = mockAdapter || NativeLocalAuth;
      if (!adapter) {
        return {
          available: false,
          enrolled: false,
          biometricType: "none",
          biometricLabel: "None",
          canAuthenticate: false,
          errorReason: "Biometric authentication is not supported in this environment.",
        };
      }

      const hasHardware = await adapter.hasHardwareAsync();
      if (!hasHardware) {
        return {
          available: false,
          enrolled: false,
          biometricType: "none",
          biometricLabel: "None",
          canAuthenticate: false,
          errorReason: "Biometric authentication is not available on this device.",
        };
      }

      const isEnrolled = await adapter.isEnrolledAsync();
      const supportedTypes = await adapter.supportedAuthenticationTypesAsync();

      let biometricType: BiometricAvailability["biometricType"] = "biometrics";
      let biometricLabel = "Biometrics";

      // 1: FINGERPRINT, 2: FACIAL_RECOGNITION, 3: IRIS
      if (supportedTypes.includes(2)) {
        biometricType = "facial";
        biometricLabel = getPlatformOS() === "ios" ? "Face ID" : "Face Recognition";
      } else if (supportedTypes.includes(1)) {
        biometricType = "fingerprint";
        biometricLabel = "Fingerprint";
      } else if (supportedTypes.includes(3)) {
        biometricType = "iris";
        biometricLabel = "Iris Recognition";
      }

      if (!isEnrolled) {
        return {
          available: true,
          enrolled: false,
          biometricType,
          biometricLabel,
          canAuthenticate: false,
          errorReason: "Set up fingerprint or supported face authentication in your device settings first.",
        };
      }

      return {
        available: true,
        enrolled: true,
        biometricType,
        biometricLabel,
        canAuthenticate: true,
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return {
        available: false,
        enrolled: false,
        biometricType: "none",
        biometricLabel: "Unknown",
        canAuthenticate: false,
        errorReason: message,
      };
    }
  },

  /**
   * Request native biometric authentication using Android BiometricPrompt or iOS LocalAuthentication.
   * Enforces disableDeviceFallback=true for biometric financial security, unless explicitly allowed.
   */
  async authenticateAsync(options: {
    promptMessage: string;
    cancelLabel?: string;
    fallbackLabel?: string;
    disableDeviceFallback?: boolean;
  }): Promise<BiometricAuthResult> {
    // Prevent multiple simultaneous prompts
    if (isAuthenticating) {
      return { success: false, error: "Authentication already in progress" };
    }

    isAuthenticating = true;
    try {
      // First verify enrollment before calling system prompt
      const availability = await this.checkBiometricAvailability();
      if (!availability.canAuthenticate) {
        return {
          success: false,
          error: availability.errorReason || "Biometrics unavailable",
        };
      }

      const adapter = mockAdapter || NativeLocalAuth;
      if (!adapter) {
        return { success: false, error: "Biometric authentication not supported" };
      }

      const result = await adapter.authenticateAsync({
        promptMessage: options.promptMessage,
        cancelLabel: options.cancelLabel || "Cancel",
        fallbackLabel: options.fallbackLabel || "",
        disableDeviceFallback: options.disableDeviceFallback ?? true,
      });

      if (result.success) {
        return { success: true };
      }

      if (result.error === "user_cancel" || result.error === "system_cancel" || result.error === "app_cancel") {
        return { success: false, cancelled: true, error: "Authentication cancelled" };
      }

      return {
        success: false,
        error: result.error || "Authentication failed",
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { success: false, error: message };
    } finally {
      isAuthenticating = false;
      lastAuthFinishedTimestamp = Date.now();
    }
  },

  /**
   * Open the native OS settings so user can enroll biometrics.
   */
  async openSecuritySettings(): Promise<void> {
    try {
      await getLinking().openSettings();
    } catch (err) {
      console.warn("Could not open settings:", err);
    }
  },
};
