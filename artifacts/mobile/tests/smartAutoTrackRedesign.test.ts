import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("Smart Auto-Track Minimal Screen Redesign Suite", async (t) => {
  const rootDir = path.resolve(__dirname, "..");
  const filePath = path.join(rootDir, "app", "smart-auto-track.tsx");
  const code = fs.readFileSync(filePath, "utf-8");

  await t.test("1. Implements the on/off switch for auto tracking with dark mode black thumb and sleek compact sizing", () => {
    assert.ok(
      code.includes("<Switch"),
      "Must use native Switch control for Apple HIG fidelity"
    );
    assert.ok(
      code.includes("autoTrackEnabled"),
      "Must track autoTrackEnabled state"
    );
    assert.ok(
      code.includes("updateQuickAddSettings({ upiDetectionTrigger:"),
      "Must persist state change to quickAddSettings"
    );
    assert.ok(
      code.includes("Haptics.selectionAsync()"),
      "Must trigger tactile feedback on switch toggle"
    );
    // Button color requirement: Dark theme active thumb must be black (#000000), Light theme white (#FFFFFF)
    const switchBlock = code.slice(
      code.indexOf("<Switch"),
      code.indexOf("/>", code.indexOf("<Switch"))
    );
    const normalizedSwitch = switchBlock.replace(/\s+/g, " ");
    assert.ok(
      normalizedSwitch.includes('isDark ? "#000000"') ||
      normalizedSwitch.includes("isDark ? '#000000'"),
      "Dark theme active switch thumb must be black (#000000)"
    );
    assert.ok(
      switchBlock.includes("compactSwitch"),
      "Switch must use compactSwitch style to reduce bulky size"
    );
    assert.ok(
      code.includes("compactSwitch: {") && (code.includes("scaleX: 0.9") || code.includes("scale: 0.9")),
      "compactSwitch must scale down switch for sleek profile (scale: 0.90)"
    );
  });

  await t.test("2. Conditionally renders notification access prompt ONLY when access is not enabled and reliably redirects", () => {
    assert.ok(
      code.includes("isNotificationListenerEnabled"),
      "Must check native notification listener status"
    );
    assert.ok(
      code.includes("ACTION_NOTIFICATION_LISTENER_SETTINGS"),
      "Must use Linking.sendIntent with ACTION_NOTIFICATION_LISTENER_SETTINGS to reliably redirect"
    );
    assert.ok(
      code.includes("openNotificationListenerSettings"),
      "Must provide fallback to native module"
    );
    assert.ok(
      code.includes('notifListenerStatus !== "enabled"'),
      "Notification access prompt must be conditionally shown ONLY when not enabled"
    );
    assert.ok(
      code.includes("Notification access to be enabled"),
      "Must display 'Notification access to be enabled' prompt"
    );
    assert.ok(
      code.includes("Enable"),
      "Must render Enable action when access is not yet granted"
    );
  });

  await t.test("3. Implements merchant memory card linking to /merchant-rules", () => {
    assert.ok(
      code.includes("Merchant Memory"),
      "Must include Merchant Memory section"
    );
    assert.ok(
      code.includes("merchantRules"),
      "Must query merchantRules from context"
    );
    assert.ok(
      code.includes('router.push("/merchant-rules"'),
      "Must navigate to /merchant-rules on press"
    );
    assert.ok(
      code.includes("chevron-right"),
      "Must display disclosure chevron for navigation"
    );
  });

  await t.test("4. Implements small, concise 'How It Works' section", () => {
    assert.ok(
      code.includes("HOW IT WORKS"),
      "Must display HOW IT WORKS section header"
    );
    assert.ok(
      code.includes("Make a payment"),
      "Step 1 must be concise"
    );
    assert.ok(
      code.includes("Instant on-device detection"),
      "Step 2 must be concise"
    );
    assert.ok(
      code.includes("Auto-categorized & saved"),
      "Step 3 must be concise"
    );
  });

  await t.test(
    "5. Implements the required 100% on-device privacy statement at the last",
    () => {
      assert.ok(
        code.includes("100% on-device privacy"),
        "Must include '100% on-device privacy'"
      );
      assert.ok(
        code.includes(
          "All that parsing and merchant memory run entirely on your phone. No transaction or SMS ever leaves your device."
        ),
        "Must contain the exact required privacy guarantee text"
      );
    }
  );

  await t.test(
    "6. Removes cluttered distracting sections (No bank chips, no redundant permissions)",
    () => {
      // Clutter from previous version must NOT be present
      assert.strictEqual(
        code.includes("SUPPORTED APPS & BANKS"),
        false,
        "SUPPORTED APPS & BANKS chips section must be removed for minimalism"
      );
      assert.strictEqual(
        code.includes("Zero-Touch Expense Logging"),
        false,
        "Verbose hero marketing headline must be removed"
      );
      assert.strictEqual(
        code.includes("Zero SMS Read Permission"),
        false,
        "Redundant permissions block must be removed"
      );
    }
  );

  await t.test("7. Conforms to Apple HIG and Appllama design principles", () => {
    assert.ok(
      code.includes('borderCurve: "continuous"'),
      "Must use continuous squircles for Apple HIG fidelity"
    );
    assert.ok(
      code.includes("useSafeAreaInsets"),
      "Must use useSafeAreaInsets for edge-to-edge safe area"
    );
    assert.ok(
      code.includes("colors.isDark"),
      "Must support dynamic semantic theming for light and dark modes"
    );
  });
});
