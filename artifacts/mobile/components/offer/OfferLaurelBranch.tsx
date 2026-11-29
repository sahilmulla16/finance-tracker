import React from "react";
import Svg, { Path } from "react-native-svg";

interface OfferLaurelBranchProps {
  side?: "left" | "right";
  color?: string;
  width?: number;
  height?: number;
}

/**
 * Authentic curved laurel wreath illustration matching the reference paywall.
 * Flanks the countdown digits ("23  29  59") with subtle muted leaves.
 */
export function OfferLaurelBranch({
  side = "left",
  color = "#71717A",
  width = 24,
  height = 46,
}: OfferLaurelBranchProps) {
  const isRight = side === "right";

  return (
    <Svg
      width={width}
      height={height}
      viewBox="0 0 24 46"
      style={{
        transform: [{ scaleX: isRight ? -1 : 1 }],
      }}
      accessibilityElementsHidden={true}
      importantForAccessibility="no"
    >
      {/* Main graceful curved stem */}
      <Path
        d="M21 44 C 19 35, 13 23, 7 8"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
        opacity={0.85}
      />

      {/* Leaf Pair 1 (Bottom) */}
      <Path
        d="M19 41 C 15 40, 10 43, 8 45 C 11 43, 16 41, 18 40 Z"
        fill={color}
        opacity={0.7}
      />
      <Path
        d="M20 38 C 23 36, 24 33, 24 30 C 23 34, 21 37, 19 37 Z"
        fill={color}
        opacity={0.7}
      />

      {/* Leaf Pair 2 */}
      <Path
        d="M16 31 C 11 30, 7 34, 5 37 C 8 33, 12 31, 15 30 Z"
        fill={color}
        opacity={0.8}
      />
      <Path
        d="M17 28 C 21 26, 23 22, 22 19 C 21 23, 19 26, 16 27 Z"
        fill={color}
        opacity={0.8}
      />

      {/* Leaf Pair 3 */}
      <Path
        d="M13 22 C 8 21, 4 25, 2 27 C 5 24, 9 22, 12 21 Z"
        fill={color}
        opacity={0.85}
      />
      <Path
        d="M14 19 C 18 16, 19 12, 19 9 C 17 12, 15 16, 13 18 Z"
        fill={color}
        opacity={0.85}
      />

      {/* Leaf Pair 4 */}
      <Path
        d="M10 14 C 5 13, 2 16, 1 18 C 3 15, 7 13, 9 13 Z"
        fill={color}
        opacity={0.9}
      />
      <Path
        d="M11 11 C 14 9, 15 5, 15 2 C 14 5, 12 9, 10 10 Z"
        fill={color}
        opacity={0.9}
      />

      {/* Terminal Top Leaf */}
      <Path
        d="M7 8 C 6 4, 7 1, 8 0 C 8 3, 8 6, 7 8 Z"
        fill={color}
        opacity={0.95}
      />
    </Svg>
  );
}

