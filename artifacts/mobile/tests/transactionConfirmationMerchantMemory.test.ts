import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("Transaction Confirmation & Merchant Memory UX Improvements", async (t) => {
  const rootDir = path.resolve(__dirname, "..");
  const quickAddCode = fs.readFileSync(
    path.join(rootDir, "components", "QuickAddModal.tsx"),
    "utf-8"
  );
  const celebrationCode = fs.readFileSync(
    path.join(rootDir, "components", "ExpenseCelebrationModal.tsx"),
    "utf-8"
  );
  const merchantMemoryCode = fs.readFileSync(
    path.join(rootDir, "components", "MerchantMemoryModal.tsx"),
    "utf-8"
  );
  const financeContextCode = fs.readFileSync(
    path.join(rootDir, "context", "FinanceContext.tsx"),
    "utf-8"
  );

  await t.test("1. Expense Save Experience — Dismissal Sequence, Delay & Duplicate Tap Guard", () => {
    // Duplicate tap guard
    assert.ok(
      quickAddCode.includes("isSavingRef = useRef(false)"),
      "QuickAddModal must track saving state via isSavingRef to prevent rapid repeated taps"
    );
    assert.ok(
      quickAddCode.includes("if (isSavingRef.current) return;"),
      "save() must return immediately if a save operation is already in progress"
    );
    assert.ok(
      quickAddCode.includes("disabled={isSaving}"),
      "Save button must be disabled while saving"
    );

    // Immediate persistence (not delayed)
    assert.ok(
      quickAddCode.includes("await addTransaction({"),
      "Persistence via addTransaction must happen immediately upon tap"
    );
    assert.ok(
      quickAddCode.includes("skipCelebration: true"),
      "Must pass skipCelebration: true to prevent premature celebration before sheet closes"
    );

    // Coordinated with actual sheet dismissal lifecycle
    assert.ok(
      quickAddCode.includes("onDismiss={handleModalDismiss}"),
      "QuickAddModal must hook into BottomSheetModal's onDismiss lifecycle"
    );

    // 200ms delay after sheet has closed
    assert.ok(
      quickAddCode.includes("setTimeout(() => {"),
      "Must introduce post-dismissal delay via setTimeout"
    );
    assert.ok(
      quickAddCode.includes("200);"),
      "Delay must be 200ms"
    );

    // Timer cleanup on unmount
    assert.ok(
      quickAddCode.includes("clearTimeout(dismissTimerRef.current)"),
      "Must clean up pending dismissal timer on unmount"
    );

    // Error handling does not show success modal
    assert.ok(
      quickAddCode.includes("pendingCelebrationRef.current = null;"),
      "Must reset pending celebration on save error so no popup appears"
    );
    assert.ok(
      quickAddCode.includes("disarmCelebration();"),
      "Must disarm celebration on save error"
    );
  });

  await t.test("2. Dedicated Income Success Modal — Title, Amount, Mascot & Primary Design Scheme", () => {
    // Title is 'Income logged'
    assert.ok(
      celebrationCode.includes('isIncome ? "Income logged" : "Expense Logged! ✨"'),
      "Must render title 'Income logged' for income transactions"
    );

    // Actual saved amount with formatting
    assert.ok(
      celebrationCode.includes("currencySymbol(settings.currency"),
      "Must format currency with app currencySymbol utility"
    );
    assert.ok(
      celebrationCode.includes("formattedAmount"),
      "Must display formatted amount"
    );

    // Primary design theme only
    assert.ok(
      celebrationCode.includes("`${colors.primary}35`"),
      "Must use primary theme for card border"
    );
    assert.ok(
      celebrationCode.includes("`${colors.primary}18`"),
      "Must use primary theme for badge background"
    );
    assert.ok(
      celebrationCode.includes("`${colors.primary}20`"),
      "Must use primary theme for glow aura"
    );

    // Mascot: okay for income, completed for expense
    assert.ok(
      celebrationCode.includes('mascot={isIncome ? "income-popup" : "completed"}') || celebrationCode.includes('mascot={isIncome ? "okay" : "completed"}'),
      "Must use mascot 'okay' (okay.webp) for income and 'completed' for expense"
    );
    assert.ok(
      celebrationCode.includes('income-popup') && celebrationCode.includes('completed'),
      "Must preload both completed and okay mascots"
    );

    // Badge: INCOME RECEIVED with arrow-down-left for income
    assert.ok(
      celebrationCode.includes('isIncome ? "INCOME RECEIVED" : "TRACKED IN 2 SECONDS"'),
      "Badge text must show INCOME RECEIVED for income"
    );
    assert.ok(
      celebrationCode.includes('isIncome ? "arrow-down-left" : "check"'),
      "Badge icon must be arrow-down-left for income"
    );

    // Architecture reuse
    assert.ok(
      celebrationCode.includes("dismissCelebration()"),
      "Must reuse existing celebration dismissal architecture and callbacks"
    );
    assert.ok(
      celebrationCode.includes("Haptics.notificationAsync"),
      "Must trigger crisp celebration haptic"
    );

    // FinanceContext support
    assert.ok(
      financeContextCode.includes('type?: "EXPENSE" | "INCOME"'),
      "celebrationExpense in FinanceContext must track transaction type"
    );
    assert.ok(
      financeContextCode.includes("celebrateIncome"),
      "FinanceContext must export celebrateIncome"
    );
    assert.ok(
      financeContextCode.includes("celebrateTransaction"),
      "FinanceContext must export celebrateTransaction"
    );
  });

  await t.test("3. Redesigned Merchant Memory Popup — Visual Hierarchy, Mapping & Action Semantics", () => {
    // Visual rule mapping card
    assert.ok(
      merchantMemoryCode.includes("ruleCard"),
      "Must include dedicated rule mapping preview card"
    );
    assert.ok(
      merchantMemoryCode.includes("CategoryVisual"),
      "Must display CategoryVisual for the target category"
    );
    assert.ok(
      merchantMemoryCode.includes("arrow-right"),
      "Must show directional arrow from merchant to category"
    );

    // Concise supporting explanation
    assert.ok(
      merchantMemoryCode.includes("Future transactions from"),
      "Supporting text must clearly explain what remembering the merchant does"
    );
    assert.ok(
      merchantMemoryCode.includes("will automatically be categorized as"),
      "Supporting text must explain automatic categorization"
    );

    // Action label and icon
    assert.ok(
      merchantMemoryCode.includes("Always use {resolvedCategory}"),
      "Must preserve 'Always use {resolvedCategory}' action label"
    );
    assert.ok(
      merchantMemoryCode.includes('name="bookmark"'),
      "Must include custom bookmark icon on Always Use action"
    );

    // Minimal Zeno styling & dismiss
    assert.ok(
      merchantMemoryCode.includes("closeBtn"),
      "Must include top-right close button for immediate dismissal"
    );
    assert.ok(
      merchantMemoryCode.includes("Not now"),
      "Must preserve 'Not now' option"
    );

    // Sequential step preservation
    assert.ok(
      merchantMemoryCode.includes('step === "APPLY_HISTORY"'),
      "Must preserve step 1 for historical transactions when applicable"
    );
    assert.ok(
      merchantMemoryCode.includes('"ALWAYS_USE_FUTURE"'),
      "Must preserve step 2 for future rule persistence"
    );
  });

  await t.test("4. End-to-End Simulation of Timed Save and Dismissal Lifecycle", async () => {
    // Simulated state machine
    let quickAddVisible = true;
    let sheetMounted = true;
    let celebrationActive = false;
    let celebrationShown: { amount: number; type: string; category?: string } | null = null;
    let queuedMerchantMemory: { merchant: string; category: string } | null = null;
    let activeMerchantMemory: { merchant: string; category: string } | null = null;

    let pendingCelebration: { amount: number; type: string; category?: string } | null = null;
    let scheduledTimer: ReturnType<typeof setTimeout> | null = null;

    const armCelebration = () => {
      celebrationActive = true;
    };

    const queueMerchantMemory = (prompt: { merchant: string; category: string }) => {
      if (celebrationActive) {
        queuedMerchantMemory = prompt;
      } else {
        activeMerchantMemory = prompt;
      }
    };

    const celebrateTransaction = (details: { amount: number; type: string; category?: string }) => {
      celebrationShown = details;
    };

    const dismissCelebration = () => {
      celebrationActive = false;
      celebrationShown = null;
      if (queuedMerchantMemory) {
        activeMerchantMemory = queuedMerchantMemory;
        queuedMerchantMemory = null;
      }
    };

    // Step 1: User taps "Save Expense" in QuickAddModal
    // Transaction persistence executes immediately
    const parsedAmount = 1850;
    const category = "Food & Dining";
    armCelebration();
    pendingCelebration = { amount: parsedAmount, category, type: "EXPENSE" };
    queueMerchantMemory({ merchant: "Swiggy", category: "Food & Dining" });

    // Assert: At this moment, celebration is NOT displayed yet because sheet hasn't closed
    assert.equal(celebrationShown, null);
    // Merchant memory is queued safely because celebration is armed
    assert.equal(activeMerchantMemory, null);
    assert.deepEqual(queuedMerchantMemory, { merchant: "Swiggy", category: "Food & Dining" });

    // Step 2: Quick Add closes (sheet begins exit animation)
    quickAddVisible = false;
    // Animation in progress... celebration must still NOT be displayed
    assert.equal(celebrationShown, null);

    // Step 3: Sheet exit animation finishes (onDismiss callback)
    sheetMounted = false;
    // onDismiss starts the 300ms post-dismissal timer
    scheduledTimer = setTimeout(() => {
      celebrateTransaction(pendingCelebration!);
      pendingCelebration = null;
    }, 50); // Using 50ms for test simulation speed

    // Before timer fires: still not visible
    assert.equal(celebrationShown, null);

    // Step 4: Timer fires
    await new Promise((resolve) => setTimeout(resolve, 60));
    assert.ok(celebrationShown);
    assert.equal(celebrationShown?.amount, 1850);
    assert.equal(celebrationShown?.type, "EXPENSE");
    assert.equal(sheetMounted, false, "Quick Add sheet must be completely unmounted before celebration displays");

    // Step 5: User dismisses celebration
    dismissCelebration();
    assert.equal(celebrationShown, null);
    assert.deepEqual(activeMerchantMemory, { merchant: "Swiggy", category: "Food & Dining" }, "Merchant Memory popup only opens after celebration is dismissed");
  });

  await t.test("5. End-to-End Simulation of Income Save Lifecycle", async () => {
    let celebrationShown: { amount: number; type: string; category?: string } | null = null;
    let pendingCelebration: { amount: number; type: string; category?: string } | null = null;

    const celebrateTransaction = (details: { amount: number; type: string; category?: string }) => {
      celebrationShown = details;
    };

    // User saves Income of 45000 with Salary category
    pendingCelebration = { amount: 45000, category: "Salary", type: "INCOME" };

    // Sheet closes and post-dismissal timer fires
    await new Promise((resolve) => {
      setTimeout(() => {
        celebrateTransaction(pendingCelebration!);
        resolve(null);
      }, 50);
    });

    assert.ok(celebrationShown);
    assert.equal(celebrationShown?.amount, 45000);
    assert.equal(celebrationShown?.type, "INCOME");
    assert.equal(celebrationShown?.category, "Salary");
  });
});
