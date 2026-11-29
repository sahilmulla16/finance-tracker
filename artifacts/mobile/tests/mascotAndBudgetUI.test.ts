import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("Income Mascot & Zeno AI Out-of-Budget Mascot Integration", async (t) => {
  const rootDir = path.resolve(__dirname, "..");

  await t.test("1. Income Popup Mascot Asset & Component Mapping", () => {
    const webpPath = path.join(
      rootDir,
      "assets",
      "images",
      "mascots",
      "income-popup.webp"
    );
    assert.ok(fs.existsSync(webpPath), "income-popup.webp must exist in assets/images/mascots");

    const mascotGuideCode = fs.readFileSync(
      path.join(rootDir, "components", "MascotGuide.tsx"),
      "utf-8"
    );
    assert.ok(
      mascotGuideCode.includes('"income-popup": require("@/assets/images/mascots/income-popup.webp")'),
      "MascotGuide must map 'income-popup' to income-popup.webp"
    );

    const celebrationCode = fs.readFileSync(
      path.join(rootDir, "components", "ExpenseCelebrationModal.tsx"),
      "utf-8"
    );
    assert.ok(
      celebrationCode.includes('mascot={isIncome ? "income-popup" : "completed"}'),
      "ExpenseCelebrationModal must use 'income-popup' mascot when isIncome is true"
    );
    assert.ok(
      celebrationCode.includes('"income-popup"'),
      "ExpenseCelebrationModal must preload income-popup mascot"
    );
  });

  await t.test("2. Out of Budget 'No-Money' Mascot in Zeno Agent Mascot & AI Chat", () => {
    const noMoneyPath = path.join(
      rootDir,
      "assets",
      "images",
      "mascots",
      "No-Money.webp"
    );
    assert.ok(fs.existsSync(noMoneyPath), "No-Money.webp must exist in assets/images/mascots");

    const zenoAgentCode = fs.readFileSync(
      path.join(rootDir, "components", "ai", "ZenoAgentMascot.tsx"),
      "utf-8"
    );
    assert.ok(
      zenoAgentCode.includes('case "NO_MONEY":') &&
      zenoAgentCode.includes('case "OVER_BUDGET":') &&
      zenoAgentCode.includes('return "no-money";'),
      "ZenoAgentMascot must map NO_MONEY and OVER_BUDGET states to 'no-money' mascot"
    );

    const aiTypeCode = fs.readFileSync(
      path.join(rootDir, "services", "ai", "aiTypes.ts"),
      "utf-8"
    );
    assert.ok(
      aiTypeCode.includes("NO_MONEY") && aiTypeCode.includes("OVER_BUDGET"),
      "AIMascotState must include NO_MONEY and OVER_BUDGET"
    );

    const aiTabCode = fs.readFileSync(
      path.join(rootDir, "app", "(tabs)", "ai.tsx"),
      "utf-8"
    );
    assert.ok(
      aiTabCode.includes('financialAggregates?.budgetPaceStatus === "over_budget"'),
      "ai.tsx must track whether the user is out of budget via financialAggregates"
    );
    assert.ok(
      aiTabCode.includes('"no-money"'),
      "ai.tsx hero mascot must include 'no-money' when out of budget"
    );
  });

  await t.test("3. BudgetHealthCard Out-of-Budget Banner with No-Money Mascot", () => {
    const cardsCode = fs.readFileSync(
      path.join(rootDir, "components", "ai", "AIStructuredCards.tsx"),
      "utf-8"
    );
    assert.ok(
      cardsCode.includes('data.paceStatus === "over_budget"'),
      "BudgetHealthCard must detect when paceStatus is 'over_budget'"
    );
    assert.ok(
      cardsCode.includes('<MascotGuide mascot="no-money"'),
      "BudgetHealthCard must render MascotGuide with mascot='no-money' when over budget"
    );
    assert.ok(
      cardsCode.includes("outOfBudgetBanner"),
      "BudgetHealthCard must style the out-of-budget banner"
    );
  });

  await t.test("4. Local AI Engine Reactions for Out-of-Budget Queries", () => {
    const localEngineCode = fs.readFileSync(
      path.join(rootDir, "services", "ai", "localZenoEngine.ts"),
      "utf-8"
    );
    assert.ok(
      localEngineCode.includes("mascotReaction: aggregates.budgetPaceStatus === 'over_budget' ? 'NO_MONEY' : 'SUCCESS'"),
      "localZenoEngine must set NO_MONEY mascotReaction when over budget"
    );
    assert.ok(
      localEngineCode.includes("mascotReaction: paceStatus === 'on_track' ? 'SUCCESS' : paceStatus === 'over_budget' ? 'NO_MONEY' : 'WARNING'"),
      "localZenoEngine budget health section must set NO_MONEY when over budget"
    );

    const fdaCode = fs.readFileSync(
      path.join(rootDir, "services", "ai", "financialDataAggregator.ts"),
      "utf-8"
    );
    assert.ok(
      fdaCode.includes("budgetPaceStatus === 'over_budget' ? 'NO_MONEY' : 'WARNING'"),
      "financialDataAggregator must set NO_MONEY when over budget"
    );
  });
});
