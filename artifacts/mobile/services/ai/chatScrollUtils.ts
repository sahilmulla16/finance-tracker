export const SCROLL_TO_BOTTOM_SHOW_THRESHOLD = 130;
export const SCROLL_TO_BOTTOM_HIDE_THRESHOLD = 40;
export const SCROLLABLE_CONTENT_TOLERANCE = 24;

export type ChatScrollMode =
  | "FOLLOW_LATEST"
  | "ANCHOR_RESPONSE_START"
  | "MANUAL_READING"
  | "JUMP_TO_BOTTOM";

export interface ScrollMetrics {
  offsetY: number;
  contentHeight: number;
  layoutHeight: number;
}

export interface ScrollFollowEvaluation {
  nextMode: ChatScrollMode;
  showButton: boolean;
  distanceFromBottom: number;
}

/**
 * Evaluates floating scroll-to-bottom button visibility and mode transitions
 * using hysteresis (show >= 130dp, hide <= 40dp) and user-gesture priority.
 */
export function evaluateChatScrollState(params: {
  metrics: ScrollMetrics;
  currentMode: ChatScrollMode;
  hasMessages: boolean;
  currentlyShowingButton: boolean;
  isUserGesture: boolean;
  isPositioningShortResponse?: boolean;
}): ScrollFollowEvaluation {
  const {
    metrics,
    currentMode,
    hasMessages,
    currentlyShowingButton,
    isUserGesture,
    isPositioningShortResponse = false,
  } = params;
  const { offsetY, contentHeight, layoutHeight } = metrics;

  const distanceFromBottom = Math.max(
    0,
    contentHeight - (offsetY + layoutHeight),
  );
  const isScrollable =
    hasMessages && contentHeight > layoutHeight + SCROLLABLE_CONTENT_TOLERANCE;

  if (!isScrollable) {
    return {
      nextMode: currentMode === "ANCHOR_RESPONSE_START" ? "FOLLOW_LATEST" : currentMode,
      showButton: false,
      distanceFromBottom,
    };
  }

  // User reached the bottom (within hide threshold)
  if (distanceFromBottom <= SCROLL_TO_BOTTOM_HIDE_THRESHOLD) {
    const nextMode: ChatScrollMode =
      currentMode === "JUMP_TO_BOTTOM" || currentMode === "MANUAL_READING"
        ? "FOLLOW_LATEST"
        : currentMode;
    return {
      nextMode,
      showButton: false,
      distanceFromBottom,
    };
  }

  // Only a genuine user scroll gesture transitions into MANUAL_READING
  let nextMode = currentMode;
  if (isUserGesture && distanceFromBottom > SCROLL_TO_BOTTOM_HIDE_THRESHOLD) {
    nextMode = "MANUAL_READING";
  }

  // Keep button visible during JUMP_TO_BOTTOM until bottom is reached
  if (nextMode === "JUMP_TO_BOTTOM") {
    return {
      nextMode,
      showButton: true,
      distanceFromBottom,
    };
  }

  // Suppress transient arrow flicker while positioning a short response
  if (isPositioningShortResponse && nextMode === "FOLLOW_LATEST") {
    return {
      nextMode,
      showButton: false,
      distanceFromBottom,
    };
  }

  if (distanceFromBottom >= SCROLL_TO_BOTTOM_SHOW_THRESHOLD) {
    return {
      nextMode,
      showButton: true,
      distanceFromBottom,
    };
  }

  return {
    nextMode,
    showButton: currentlyShowingButton,
    distanceFromBottom,
  };
}

/**
 * Determines whether the latest user turn + response fits in the viewport
 * (short response -> FOLLOW_LATEST) or exceeds it (long response -> ANCHOR_RESPONSE_START).
 */
export function computeTurnAnchorTarget(params: {
  turnStartY: number;
  contentHeight: number;
  layoutHeight: number;
  topPadding?: number;
}): {
  mode: "FOLLOW_LATEST" | "ANCHOR_RESPONSE_START";
  targetY: number;
} {
  const { turnStartY, contentHeight, layoutHeight, topPadding = 8 } = params;
  if (layoutHeight <= 0 || contentHeight <= layoutHeight) {
    return { mode: "FOLLOW_LATEST", targetY: 0 };
  }

  const turnHeight = Math.max(0, contentHeight - turnStartY);
  if (turnHeight <= layoutHeight) {
    return {
      mode: "FOLLOW_LATEST",
      targetY: Math.max(0, contentHeight - layoutHeight),
    };
  }

  return {
    mode: "ANCHOR_RESPONSE_START",
    targetY: Math.max(0, turnStartY - topPadding),
  };
}
