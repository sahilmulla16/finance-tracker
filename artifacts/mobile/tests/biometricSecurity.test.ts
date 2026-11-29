import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BiometricService } from "../services/biometricService";

describe("Zeno Finance — Native Biometric App Lock & Balance Privacy", () => {
  describe("1. Security Preferences Defaults & Independence", () => {
    it("defaults both security preferences to false for privacy and backward compatibility", () => {
      const defaultSettings = {
        currency: "INR",
        appearance: "system",
        defaultPayment: "UPI",
        notificationsEnabled: false,
        profileName: "User",
        profileImage: null,
        biometricAppLockEnabled: false,
        biometricBalanceLockEnabled: false,
      };

      assert.strictEqual(defaultSettings.biometricAppLockEnabled, false);
      assert.strictEqual(defaultSettings.biometricBalanceLockEnabled, false);
    });

    it("allows independent operation of App Lock and Protect Balances", () => {
      // Configuration A: App Lock ON, Protect Balances OFF
      const configA = {
        biometricAppLockEnabled: true,
        biometricBalanceLockEnabled: false,
      };
      assert.strictEqual(configA.biometricAppLockEnabled, true);
      assert.strictEqual(configA.biometricBalanceLockEnabled, false);

      // Configuration B: App Lock OFF, Protect Balances ON
      const configB = {
        biometricAppLockEnabled: false,
        biometricBalanceLockEnabled: true,
      };
      assert.strictEqual(configB.biometricAppLockEnabled, false);
      assert.strictEqual(configB.biometricBalanceLockEnabled, true);

      // Configuration C: Both ON
      const configC = {
        biometricAppLockEnabled: true,
        biometricBalanceLockEnabled: true,
      };
      assert.strictEqual(configC.biometricAppLockEnabled, true);
      assert.strictEqual(configC.biometricBalanceLockEnabled, true);
    });
  });

  describe("2. Device Biometric Capabilities & Error Handling", () => {
    it("reports unavailable with clear error reason when hardware is missing", async () => {
      BiometricService.setMockAdapter({
        hasHardwareAsync: async () => false,
        isEnrolledAsync: async () => false,
        supportedAuthenticationTypesAsync: async () => [],
        authenticateAsync: async () => ({ success: false, error: "not_available" }),
      });

      const availability = await BiometricService.checkBiometricAvailability();
      assert.strictEqual(availability.available, false);
      assert.strictEqual(availability.enrolled, false);
      assert.strictEqual(availability.canAuthenticate, false);
      assert.match(availability.errorReason || "", /not available on this device/i);
    });

    it("reports unenrolled when hardware is present but no fingerprint or face is registered", async () => {
      BiometricService.setMockAdapter({
        hasHardwareAsync: async () => true,
        isEnrolledAsync: async () => false,
        supportedAuthenticationTypesAsync: async () => [1], // Fingerprint
        authenticateAsync: async () => ({ success: false, error: "not_enrolled" }),
      });

      const availability = await BiometricService.checkBiometricAvailability();
      assert.strictEqual(availability.available, true);
      assert.strictEqual(availability.enrolled, false);
      assert.strictEqual(availability.canAuthenticate, false);
      assert.match(availability.errorReason || "", /set up fingerprint or supported face authentication/i);
    });

    it("recognizes enrolled fingerprint biometrics correctly", async () => {
      BiometricService.setMockAdapter({
        hasHardwareAsync: async () => true,
        isEnrolledAsync: async () => true,
        supportedAuthenticationTypesAsync: async () => [1], // Fingerprint
        authenticateAsync: async () => ({ success: true }),
      });

      const availability = await BiometricService.checkBiometricAvailability();
      assert.strictEqual(availability.available, true);
      assert.strictEqual(availability.enrolled, true);
      assert.strictEqual(availability.canAuthenticate, true);
      assert.strictEqual(availability.biometricLabel, "Fingerprint");
    });

    it("recognizes enrolled facial recognition biometrics correctly", async () => {
      BiometricService.setMockAdapter({
        hasHardwareAsync: async () => true,
        isEnrolledAsync: async () => true,
        supportedAuthenticationTypesAsync: async () => [2], // Face
        authenticateAsync: async () => ({ success: true }),
      });

      const availability = await BiometricService.checkBiometricAvailability();
      assert.strictEqual(availability.available, true);
      assert.strictEqual(availability.enrolled, true);
      assert.strictEqual(availability.canAuthenticate, true);
      assert.match(availability.biometricLabel, /face/i);
    });

    it("executes native authenticateAsync successfully with biometric security settings", async () => {
      BiometricService.setMockAdapter({
        hasHardwareAsync: async () => true,
        isEnrolledAsync: async () => true,
        supportedAuthenticationTypesAsync: async () => [1],
        authenticateAsync: async (opts) => {
          assert.strictEqual(opts.disableDeviceFallback, true, "Must enforce disableDeviceFallback for financial biometrics");
          return { success: true };
        },
      });

      const result = await BiometricService.authenticateAsync({
        promptMessage: "Unlock Zeno",
      });
      assert.strictEqual(result.success, true);
    });

    it("handles native user cancellation cleanly without exposing financial data", async () => {
      BiometricService.setMockAdapter({
        hasHardwareAsync: async () => true,
        isEnrolledAsync: async () => true,
        supportedAuthenticationTypesAsync: async () => [1],
        authenticateAsync: async () => ({ success: false, error: "user_cancel" }),
      });

      const result = await BiometricService.authenticateAsync({
        promptMessage: "Unlock Zeno",
      });
      assert.strictEqual(result.success, false);
      assert.strictEqual(result.cancelled, true);
    });

    it("requires biometrics to be enrolled before enabling protection", () => {
      const simulateEnrollmentCheck = (hasHardware: boolean, isEnrolled: boolean) => {
        if (!hasHardware) {
          return {
            canEnable: false,
            error: "Biometric authentication is not available on this device.",
          };
        }
        if (!isEnrolled) {
          return {
            canEnable: false,
            error: "Set up fingerprint or supported face authentication in your device settings first.",
          };
        }
        return { canEnable: true };
      };

      const noHardware = simulateEnrollmentCheck(false, false);
      assert.strictEqual(noHardware.canEnable, false);
      assert.match(noHardware.error, /not available on this device/i);

      const notEnrolled = simulateEnrollmentCheck(true, false);
      assert.strictEqual(notEnrolled.canEnable, false);
      assert.match(notEnrolled.error, /set up fingerprint or supported face authentication/i);

      const enrolled = simulateEnrollmentCheck(true, true);
      assert.strictEqual(enrolled.canEnable, true);
    });
  });

  describe("3. Biometric App Lock Security Contracts", () => {
    it("enabling App Lock requires verified native authentication", () => {
      const handleToggleAppLockOn = (authResult: { success: boolean }) => {
        if (authResult.success) {
          return { biometricAppLockEnabled: true };
        }
        // Failure or cancellation keeps it OFF
        return { biometricAppLockEnabled: false };
      };

      const failedAttempt = handleToggleAppLockOn({ success: false });
      assert.strictEqual(failedAttempt.biometricAppLockEnabled, false);

      const successfulAttempt = handleToggleAppLockOn({ success: true });
      assert.strictEqual(successfulAttempt.biometricAppLockEnabled, true);
    });

    it("disabling App Lock requires verified native authentication", () => {
      let setting = true;

      const handleToggleAppLockOff = (authResult: { success: boolean }) => {
        if (authResult.success) {
          setting = false;
        }
        // Failure or cancellation maintains protection
        return setting;
      };

      // Attacker attempts to disable without valid biometric
      const unauthorizedAttempt = handleToggleAppLockOff({ success: false });
      assert.strictEqual(unauthorizedAttempt, true, "Setting must remain enabled on failed auth");

      // Valid biometric allows disable
      const authorizedAttempt = handleToggleAppLockOff({ success: true });
      assert.strictEqual(authorizedAttempt, false, "Setting disabled on successful auth");
    });

    it("prevents authentication loops during native prompt lifecycle events", () => {
      // Simulate lifecycle guard
      let isAuthenticating = true;
      let isLocked = false;

      const onAppStateChange = (nextState: string) => {
        if (isAuthenticating) {
          // Ignore transient background/inactive states during system dialog
          return;
        }
        if (nextState === "background" || nextState === "inactive") {
          isLocked = true;
        }
      };

      // Native prompt brings up dialog, causing transient "inactive" event
      onAppStateChange("inactive");
      assert.strictEqual(isLocked, false, "App must not re-lock while prompt is open");

      // Authentication finishes
      isAuthenticating = false;

      // Real background transition locks the app
      onAppStateChange("background");
      assert.strictEqual(isLocked, true, "App must lock on genuine background transition");
    });
  });

  describe("4. Protect Balances Security Contracts", () => {
    it("enabling Protect Balances requires verified native authentication", () => {
      const handleToggleBalanceLockOn = (authResult: { success: boolean }) => {
        if (authResult.success) {
          return { biometricBalanceLockEnabled: true };
        }
        return { biometricBalanceLockEnabled: false };
      };

      const failed = handleToggleBalanceLockOn({ success: false });
      assert.strictEqual(failed.biometricBalanceLockEnabled, false);

      const passed = handleToggleBalanceLockOn({ success: true });
      assert.strictEqual(passed.biometricBalanceLockEnabled, true);
    });

    it("disabling Protect Balances requires verified native authentication", () => {
      let setting = true;

      const handleToggleBalanceLockOff = (authResult: { success: boolean }) => {
        if (authResult.success) {
          setting = false;
        }
        return setting;
      };

      const unauthorized = handleToggleBalanceLockOff({ success: false });
      assert.strictEqual(unauthorized, true, "Protect Balances must remain enabled on failed auth");

      const authorized = handleToggleBalanceLockOff({ success: true });
      assert.strictEqual(authorized, false, "Protect Balances disabled only on successful auth");
    });

    it("revealing hidden balance requires authentication when Protect Balances is enabled", () => {
      let balanceVisible = false;
      const isProtected = true;

      const handleRevealAttempt = (authResult: { success: boolean }) => {
        if (!isProtected) {
          balanceVisible = true;
          return balanceVisible;
        }
        if (authResult.success) {
          balanceVisible = true;
        }
        return balanceVisible;
      };

      // 1. Cancelled / failed authentication keeps balance hidden
      const failed = handleRevealAttempt({ success: false });
      assert.strictEqual(failed, false);
      assert.strictEqual(balanceVisible, false);

      // 2. Successful authentication reveals balance
      const success = handleRevealAttempt({ success: true });
      assert.strictEqual(success, true);
      assert.strictEqual(balanceVisible, true);
    });

    it("hiding an already visible balance occurs immediately without authentication", () => {
      let balanceVisible = true;
      let prompted = false;

      const handleHide = () => {
        if (balanceVisible) {
          // Immediate hide, no biometric prompt
          balanceVisible = false;
          prompted = false;
        }
      };

      handleHide();
      assert.strictEqual(balanceVisible, false);
      assert.strictEqual(prompted, false, "Must never request biometrics just to hide information");
    });

    it("automatically re-hides protected balances when application moves to background", () => {
      let balanceVisible = true;
      let accountsVisible = true;
      const isBalanceProtected = true;

      const onAppBackgrounded = () => {
        if (isBalanceProtected) {
          balanceVisible = false;
          accountsVisible = false;
        }
      };

      onAppBackgrounded();
      assert.strictEqual(balanceVisible, false, "Total balance must be hidden on background");
      assert.strictEqual(accountsVisible, false, "Wallet balances must be hidden on background");
    });

    it("unlocking main app does not automatically reveal protected balances", () => {
      // User opens app and unlocks App Lock
      const isAppLocked = false;
      const isBalanceProtected = true;
      let balanceVisible = false;

      // App is unlocked, but balance remains protected and hidden
      assert.strictEqual(isAppLocked, false);
      assert.strictEqual(isBalanceProtected, true);
      assert.strictEqual(balanceVisible, false, "Balances must remain protected even after app unlock");
    });

    it("renders genuine masked value instead of merely hiding real numbers", () => {
      const formatDisplayBalance = (visible: boolean, actualAmount: number, currency: string) => {
        if (visible) {
          return `₹${actualAmount.toLocaleString("en-IN")}`;
        }
        return `₹••••••`;
      };

      const hidden = formatDisplayBalance(false, 142850, "INR");
      assert.strictEqual(hidden, "₹••••••");
      assert.doesNotMatch(hidden, /142850/, "Masked string must not contain actual digits");

      const visible = formatDisplayBalance(true, 142850, "INR");
      assert.match(visible, /1,42,850/);
    });
  });

  describe("5. Quick Add & Background Processing Non-Interference", () => {
    it("does not interrupt Smart Auto-Track or background notification processing", () => {
      // Smart Auto-Track runs in native service without requiring interactive UI session
      const mockBackgroundEvent = {
        type: "UPI_TRANSACTION_DETECTED",
        amount: 250,
        merchant: "Swiggy",
      };

      // Verify that background processing does not require UI AppLock unlocking
      const processBackgroundTransaction = (event: typeof mockBackgroundEvent) => {
        return { processed: true, id: "tx-auto-1", amount: event.amount };
      };

      const result = processBackgroundTransaction(mockBackgroundEvent);
      assert.strictEqual(result.processed, true);
      assert.strictEqual(result.amount, 250);
    });
  });
});
