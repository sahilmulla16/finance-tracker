import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("Zeno Final UI Refinements, Zeno Moments & Onboarding", () => {
  it("1. Zeno Moments uses applicationContext, WindowManager onResult callback, and deferred expiry", () => {
    const engine = fs.readFileSync(
      path.resolve(__dirname, "../android/app/src/main/java/com/sahilmulla/pocketflow/moments/ZenoMomentsEngine.kt"),
      "utf-8",
    );
    const overlay = fs.readFileSync(
      path.resolve(__dirname, "../android/app/src/main/java/com/sahilmulla/pocketflow/moments/ZenoOverlayManager.kt"),
      "utf-8",
    );
    const storage = fs.readFileSync(
      path.resolve(__dirname, "../android/app/src/main/java/com/sahilmulla/pocketflow/quickadd/StorageHelper.kt"),
      "utf-8",
    );
    const momentsMod = fs.readFileSync(
      path.resolve(__dirname, "../android/app/src/main/java/com/sahilmulla/pocketflow/moments/ZenoMomentsModule.kt"),
      "utf-8",
    );

    assert.match(engine, /context\.applicationContext/);
    assert.match(engine, /onResult = \{ shown ->/);
    assert.match(overlay, /context\.applicationContext/);
    assert.match(overlay, /onResult\?\.invoke\(true\)/);
    assert.match(overlay, /onResult\?\.invoke\(false\)/);
    assert.match(storage, /ttlMs = 12 \* 60 \* 60 \* 1000L/);
    assert.match(momentsMod, /ACTION_MANAGE_OVERLAY_PERMISSION/);
    assert.match(momentsMod, /ACTION_APPLICATION_DETAILS_SETTINGS/);
  });

  it("2. Zeno Moments permission screen displays native dialog and rechecks on resume", () => {
    const permSrc = fs.readFileSync(
      path.resolve(__dirname, "../app/zeno-moments-permission.tsx"),
      "utf-8",
    );

    assert.match(permSrc, /Alert\.alert\(/);
    assert.match(permSrc, /Enable Zeno Moments/);
    assert.match(permSrc, /Not now/);
    assert.match(permSrc, /Allow/);
    assert.match(permSrc, /Select Zeno Finance and enable Allow display over other apps/);
    assert.match(permSrc, /AppState\.addEventListener/);
  });

  it("3. Onboarding Welcome legal text is below Get Started and Name screen uses compact age chips", () => {
    const welcomeSrc = fs.readFileSync(
      path.resolve(__dirname, "../app/welcome.tsx"),
      "utf-8",
    );

    const ctaIdx = welcomeSrc.indexOf("accessibilityLabel={ctaConfig.label}");
    const legalIdx = welcomeSrc.indexOf("styles.welcomeLegalText");
    assert.ok(ctaIdx > 0 && legalIdx > ctaIdx, "Legal text must appear below Get Started button");

    assert.match(welcomeSrc, /styles\.ageChip/);
    assert.doesNotMatch(welcomeSrc, /accessibilityRole="radio"/);
    assert.match(welcomeSrc, /"Under 18"/);
    assert.match(welcomeSrc, /"18 or older"/);
  });

  it("4. Budget walkthrough waits 3000ms after focus and layout ready with safe cleanup", () => {
    const wtSrc = fs.readFileSync(
      path.resolve(__dirname, "../context/WalkthroughContext.tsx"),
      "utf-8",
    );
    const budgetsSrc = fs.readFileSync(
      path.resolve(__dirname, "../app/(tabs)/budgets.tsx"),
      "utf-8",
    );

    assert.match(wtSrc, /BUDGET_WALKTHROUGH_DELAY_MS = 3000/);
    assert.match(wtSrc, /budgetsScreenReady/);
    assert.match(wtSrc, /clearBudgetDelayTimer/);
    assert.match(budgetsSrc, /setBudgetsScreenReady/);
    assert.match(budgetsSrc, /InteractionManager\.runAfterInteractions/);
    assert.match(budgetsSrc, /onLayout=/);
  });

  it("5. Zeno AI hero mascot defaults to income-popup and switches to no-money when budget exceeded", () => {
    const aiSrc = fs.readFileSync(
      path.resolve(__dirname, "../app/(tabs)/ai.tsx"),
      "utf-8",
    );
    const cardsSrc = fs.readFileSync(
      path.resolve(__dirname, "../components/ai/AIStructuredCards.tsx"),
      "utf-8",
    );

    assert.match(aiSrc, /"income-popup"/);
    assert.match(aiSrc, /"no-money"/);
    assert.match(aiSrc, /budgetLoaded && isOutOfBudget/);
    assert.match(aiSrc, /useFocusEffect/);

    assert.match(cardsSrc, /categoryIconSlot/);
    assert.match(cardsSrc, /categoryItemLeft/);
    assert.doesNotMatch(cardsSrc, />\s*Open\s*</);
  });
});
