import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("Quick Add Settings Accessibility Video & Guide Cleanup Suite", async (t) => {
  const rootDir = path.resolve(__dirname, "..");
  const filePath = path.join(rootDir, "app", "quick-add-settings.tsx");
  const code = fs.readFileSync(filePath, "utf-8");

  await t.test("1. Removes the lengthy multi-step accessibility guide and simulated mock UI", () => {
    assert.strictEqual(
      code.includes("Follow these 4 simple steps in Android Settings:"),
      false,
      "Must remove 'Follow these 4 simple steps' header text"
    );
    assert.strictEqual(
      code.includes("Downloaded Apps / Installed Services"),
      false,
      "Must remove simulated UI row for Downloaded Apps"
    );
    assert.strictEqual(
      code.includes("stepNumCircle"),
      false,
      "Must remove step number circles"
    );
    assert.strictEqual(
      code.includes("visualMockToggle"),
      false,
      "Must remove simulated mock toggles"
    );
  });

  await t.test("2. Keeps the primary 'Open Android Accessibility Settings' action button displayed below the video with reduced size", () => {
    assert.ok(
      code.includes("Open Android Accessibility Settings"),
      "Must include button text 'Open Android Accessibility Settings'"
    );
    assert.ok(
      code.includes("handleOpenAccessibilityPress"),
      "Must trigger handleOpenAccessibilityPress when pressed"
    );

    // Verify button is displayed below the video
    const videoIndex = code.indexOf("<VideoView");
    const buttonIndex = code.indexOf("Open Android Accessibility Settings");
    assert.ok(
      videoIndex !== -1 && buttonIndex !== -1 && buttonIndex > videoIndex,
      "The 'Open Android Accessibility Settings' button must be positioned below the video view"
    );

    // Verify reduced size styling
    assert.ok(
      code.includes("height: 38") || code.includes("height: 40"),
      "Button height must be reduced (e.g. 38px)"
    );
    assert.ok(
      code.includes("fontSize: 13"),
      "Button font size must be reduced to 13px"
    );
  });

  await t.test("3. Integrates Quick Add demo video player from onboarding", () => {
    assert.ok(
      code.includes('import { useVideoPlayer, VideoView } from "expo-video"'),
      "Must import useVideoPlayer and VideoView from expo-video"
    );
    assert.ok(
      code.includes("quick_add_tutorial.mp4"),
      "Must use quick_add_tutorial.mp4 demo video asset"
    );
    assert.ok(
      code.includes("<VideoView"),
      "Must render VideoView component"
    );
    assert.ok(
      code.includes("player.addListener(\"playingChange\""),
      "Must listen for video playback state changes"
    );
    assert.ok(
      code.includes("togglePlayback"),
      "Must provide playback toggle control"
    );
  });
});
