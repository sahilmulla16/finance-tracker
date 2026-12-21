import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluateChatScrollState,
  computeTurnAnchorTarget,
} from "../services/ai/chatScrollUtils";

test("short response fits in viewport -> FOLLOW_LATEST scrolls to bottom", () => {
  const anchor = computeTurnAnchorTarget({
    turnStartY: 700,
    contentHeight: 1150,
    layoutHeight: 600,
  });
  assert.equal(anchor.mode, "FOLLOW_LATEST");
  assert.equal(anchor.targetY, 550);
});

test("long response exceeds viewport -> ANCHOR_RESPONSE_START anchors user question at top", () => {
  const anchor = computeTurnAnchorTarget({
    turnStartY: 700,
    contentHeight: 1800,
    layoutHeight: 600,
  });
  assert.equal(anchor.mode, "ANCHOR_RESPONSE_START");
  assert.equal(anchor.targetY, 692);
});

test("programmatic layout growth does not falsely switch to MANUAL_READING", () => {
  const res = evaluateChatScrollState({
    metrics: { offsetY: 692, contentHeight: 1800, layoutHeight: 600 },
    currentMode: "ANCHOR_RESPONSE_START",
    hasMessages: true,
    currentlyShowingButton: false,
    isUserGesture: false,
  });
  assert.equal(res.nextMode, "ANCHOR_RESPONSE_START");
  assert.equal(res.showButton, true);
  assert.equal(res.distanceFromBottom, 508);
});

test("user scroll gesture switches to MANUAL_READING and shows arrow >= 130dp", () => {
  const res = evaluateChatScrollState({
    metrics: { offsetY: 600, contentHeight: 1500, layoutHeight: 600 },
    currentMode: "FOLLOW_LATEST",
    hasMessages: true,
    currentlyShowingButton: false,
    isUserGesture: true,
  });
  assert.equal(res.nextMode, "MANUAL_READING");
  assert.equal(res.showButton, true);
  assert.equal(res.distanceFromBottom, 300);
});

test("JUMP_TO_BOTTOM keeps arrow visible until within 40dp, then restores FOLLOW_LATEST", () => {
  const midJump = evaluateChatScrollState({
    metrics: { offsetY: 800, contentHeight: 1500, layoutHeight: 600 },
    currentMode: "JUMP_TO_BOTTOM",
    hasMessages: true,
    currentlyShowingButton: true,
    isUserGesture: false,
  });
  assert.equal(midJump.nextMode, "JUMP_TO_BOTTOM");
  assert.equal(midJump.showButton, true);

  const arrived = evaluateChatScrollState({
    metrics: { offsetY: 870, contentHeight: 1500, layoutHeight: 600 },
    currentMode: "JUMP_TO_BOTTOM",
    hasMessages: true,
    currentlyShowingButton: true,
    isUserGesture: false,
  });
  assert.equal(arrived.nextMode, "FOLLOW_LATEST");
  assert.equal(arrived.showButton, false);
});

test("hysteresis band (41dp..129dp) prevents arrow flicker and suppresses during short-response reveal", () => {
  const band = evaluateChatScrollState({
    metrics: { offsetY: 810, contentHeight: 1500, layoutHeight: 600 },
    currentMode: "MANUAL_READING",
    hasMessages: true,
    currentlyShowingButton: true,
    isUserGesture: false,
  });
  assert.equal(band.showButton, true);
  assert.equal(band.distanceFromBottom, 90);

  const shortReveal = evaluateChatScrollState({
    metrics: { offsetY: 600, contentHeight: 1500, layoutHeight: 600 },
    currentMode: "FOLLOW_LATEST",
    hasMessages: true,
    currentlyShowingButton: false,
    isUserGesture: false,
    isPositioningShortResponse: true,
  });
  assert.equal(shortReveal.showButton, false);
});
