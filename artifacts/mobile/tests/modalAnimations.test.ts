import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("Modal Animations — Architecture and Contract Verification", async (t) => {
  await t.test(
    "1. BottomSheetModal file defines the exact animation parameters and lifecycle",
    () => {
      const rootDir = path.resolve(__dirname, "..");
      const bsmCode = fs.readFileSync(
        path.join(rootDir, "components", "ui", "BottomSheetModal.tsx"),
        "utf-8"
      );

      // Verify timing bounds per specification:
      // Backdrop: 180-280ms
      assert.ok(
        bsmCode.includes("backdropDurationIn = 220"),
        "backdropDurationIn must default to 220ms"
      );
      assert.ok(
        bsmCode.includes("backdropDurationOut = 180"),
        "backdropDurationOut must default to 180ms"
      );

      // Content slide: 220-300ms
      assert.ok(
        bsmCode.includes("durationIn = 260"),
        "durationIn must default to 260ms"
      );
      assert.ok(
        bsmCode.includes("durationOut = 220"),
        "durationOut must default to 220ms"
      );

      // Deceleration easing token
      assert.ok(
        bsmCode.includes("motion.easingDecelerate"),
        "Must use motion.easingDecelerate for Apple-like smooth curves"
      );

      // Native driver
      assert.ok(
        bsmCode.includes("useNativeDriver: true"),
        "Must use native driver for 60/120fps motion"
      );

      // Parallel execution
      assert.ok(
        bsmCode.includes("Animated.parallel(["),
        "Backdrop and sheet must animate simultaneously in parallel"
      );

      // Unmount only after completion
      assert.ok(
        bsmCode.includes("setMounted(false)"),
        "Must set mounted to false only when dismissal animation completes"
      );
    }
  );

  await t.test(
    "2. BottomSheetModal component exports and hooks are properly exported",
    () => {
      const rootDir = path.resolve(__dirname, "..");
      const indexCode = fs.readFileSync(
        path.join(rootDir, "components", "ui", "index.ts"),
        "utf-8"
      );
      assert.ok(
        indexCode.includes("BottomSheetModal"),
        "index.ts must export BottomSheetModal"
      );
      assert.ok(
        indexCode.includes("useBottomSheetAnimation"),
        "index.ts must export useBottomSheetAnimation"
      );
    }
  );

  await t.test(
    "3. All representative overlays are converted to BottomSheetModal",
    () => {
      const rootDir = path.resolve(__dirname, "..");

      // 1. QuickAddModal
      const quickAddCode = fs.readFileSync(
        path.join(rootDir, "components", "QuickAddModal.tsx"),
        "utf-8"
      );
      assert.ok(
        quickAddCode.includes("<BottomSheetModal"),
        "QuickAddModal must use BottomSheetModal"
      );
      assert.ok(
        quickAddCode.includes("useBottomSheetAnimation"),
        "QuickAddModal subpickers must use useBottomSheetAnimation"
      );

      // 2. DateTimePickerModal
      const datePickerCode = fs.readFileSync(
        path.join(rootDir, "components", "DateTimePickerModal.tsx"),
        "utf-8"
      );
      assert.ok(
        datePickerCode.includes("<BottomSheetModal"),
        "DateTimePickerModal must use BottomSheetModal"
      );

      // 3. CategoryBudgetModal
      const budgetModalCode = fs.readFileSync(
        path.join(rootDir, "components", "CategoryBudgetModal.tsx"),
        "utf-8"
      );
      assert.ok(
        budgetModalCode.includes("<BottomSheetModal"),
        "CategoryBudgetModal must use BottomSheetModal"
      );

      // 4. VoiceLoggingModal
      const voiceModalCode = fs.readFileSync(
        path.join(rootDir, "components", "VoiceLoggingModal.tsx"),
        "utf-8"
      );
      assert.ok(
        voiceModalCode.includes("<BottomSheetModal"),
        "VoiceLoggingModal must use BottomSheetModal"
      );

      // 5. ErrorFallback
      const errorFallbackCode = fs.readFileSync(
        path.join(rootDir, "components", "ErrorFallback.tsx"),
        "utf-8"
      );
      assert.ok(
        errorFallbackCode.includes("<BottomSheetModal"),
        "ErrorFallback must use BottomSheetModal"
      );

      // 6. Expenses Screen (Transaction controls)
      const expensesCode = fs.readFileSync(
        path.join(rootDir, "app", "(tabs)", "expenses.tsx"),
        "utf-8"
      );
      assert.ok(
        expensesCode.includes("<BottomSheetModal"),
        "expenses.tsx filter sheet must use BottomSheetModal"
      );

      // 7. Categories Screen (Editor sheet)
      const categoriesCode = fs.readFileSync(
        path.join(rootDir, "app", "categories.tsx"),
        "utf-8"
      );
      assert.ok(
        categoriesCode.includes("<BottomSheetModal"),
        "categories.tsx editor must use BottomSheetModal"
      );

      // 8. Merchant Rules Screen (Picker sheet)
      const merchantRulesCode = fs.readFileSync(
        path.join(rootDir, "app", "merchant-rules.tsx"),
        "utf-8"
      );
      assert.ok(
        merchantRulesCode.includes("<BottomSheetModal"),
        "merchant-rules.tsx picker must use BottomSheetModal"
      );

      // 9. Settings Screen
      const settingsCode = fs.readFileSync(
        path.join(rootDir, "app", "settings.tsx"),
        "utf-8"
      );
      assert.ok(
        settingsCode.includes("<BottomSheetModal"),
        "settings.tsx must use BottomSheetModal for its sheets"
      );

      // 10. Quick Add Settings Screen
      const quickAddSettingsCode = fs.readFileSync(
        path.join(rootDir, "app", "quick-add-settings.tsx"),
        "utf-8"
      );
      assert.ok(
        quickAddSettingsCode.includes("<BottomSheetModal"),
        "quick-add-settings.tsx pickers must use BottomSheetModal"
      );

      // 11. Privacy and Data Center
      const privacyCode = fs.readFileSync(
        path.join(rootDir, "app", "privacy-and-data.tsx"),
        "utf-8"
      );
      assert.ok(
        privacyCode.includes("<BottomSheetModal"),
        "privacy-and-data.tsx must use BottomSheetModal"
      );

      // 12. Privacy Requests
      const privacyRequestsCode = fs.readFileSync(
        path.join(rootDir, "app", "privacy-requests.tsx"),
        "utf-8"
      );
      assert.ok(
        privacyRequestsCode.includes("<BottomSheetModal"),
        "privacy-requests.tsx must use BottomSheetModal"
      );

      // 13. Savings Screen
      const savingsCode = fs.readFileSync(
        path.join(rootDir, "app", "savings.tsx"),
        "utf-8"
      );
      assert.ok(
        savingsCode.includes("<DateTimePickerModal"),
        "savings.tsx must use DateTimePickerModal for calendar dates"
      );
    }
  );

  await t.test(
    "4. Centered dialogs preserve centered layout with fade animation",
    () => {
      const rootDir = path.resolve(__dirname, "..");

      // DeleteConfirmationModal
      const deleteModalCode = fs.readFileSync(
        path.join(rootDir, "components", "ui", "DeleteConfirmationModal.tsx"),
        "utf-8"
      );
      assert.ok(
        deleteModalCode.includes('animationType="fade"'),
        "DeleteConfirmationModal must preserve fade"
      );

      // ExportDataModal
      const exportModalCode = fs.readFileSync(
        path.join(rootDir, "components", "ui", "ExportDataModal.tsx"),
        "utf-8"
      );
      assert.ok(
        exportModalCode.includes('animationType="fade"'),
        "ExportDataModal must preserve fade"
      );

      // ExpenseCelebrationModal
      const celebrationCode = fs.readFileSync(
        path.join(rootDir, "components", "ExpenseCelebrationModal.tsx"),
        "utf-8"
      );
      assert.ok(
        celebrationCode.includes('animationType="fade"'),
        "ExpenseCelebrationModal must preserve fade"
      );
    }
  );
});

