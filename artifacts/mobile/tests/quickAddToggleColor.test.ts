import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("Quick Add Settings Toggle Color & Sleek Scale Suite", async (t) => {
  const rootDir = path.resolve(__dirname, "..");
  const togglePath = path.join(rootDir, "components", "ui", "Toggle.tsx");
  const toggleCode = fs.readFileSync(togglePath, "utf-8");

  await t.test("1. Toggle component supports theme-adaptive thumb (White in Light, Black in Dark) with sleek 0.90 scaling", () => {
    // In Dark theme active: thumb is black (#000000) on neon lime track
    // In Light theme active: thumb is white (#FFFFFF) on primary blue track
    assert.ok(
      toggleCode.includes("isLight ? '#FFFFFF' : '#000000'") ||
      toggleCode.includes("isLight ? \"#FFFFFF\" : \"#000000\""),
      "Active toggle thumb must be white in light theme and black in dark theme"
    );

    // Track uses colors.primary
    assert.ok(
      toggleCode.includes("backgroundColor: value ? colors.primary :"),
      "Toggle track must use colors.primary when active"
    );

    // Sleek size scaling: scale 0.90
    assert.ok(
      toggleCode.includes("transform: [{ scale: 0.9 }]") ||
      toggleCode.includes("scale: 0.9"),
      "Toggle track must apply sleek 0.90 scaling for Apple-grade minimalism"
    );
  });

  await t.test("2. Quick Add Settings screen uses Toggle for all trigger controls", () => {
    const quickAddPath = path.join(rootDir, "app", "quick-add-settings.tsx");
    const quickAddCode = fs.readFileSync(quickAddPath, "utf-8");

    assert.ok(
      quickAddCode.includes('import { Toggle } from "@/components/ui/Toggle"') ||
      quickAddCode.includes('Toggle,'),
      "quick-add-settings.tsx must import Toggle"
    );

    const toggleMatches = [...quickAddCode.matchAll(/<Toggle/g)];
    assert.ok(
      toggleMatches.length >= 4,
      `Expected at least 4 <Toggle /> elements in Quick Add settings, found ${toggleMatches.length}`
    );
  });
});
