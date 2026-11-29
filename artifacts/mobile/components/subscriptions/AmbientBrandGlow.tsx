import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

interface AmbientBrandGlowProps {
  brandColor: string;
  width?: number;
  height?: number;
  isDark?: boolean;
}

/**
 * Zeno Finance — Diffused Ambient Brand-Coloured Radial Gradient
 *
 * Implements a true mathematical radial gradient (no solid circular container,
 * no concentric discs, no hard outlines) that softly spreads outward from behind
 * the logo into the screen canvas.
 *
 * Opacity stops strictly match specifications:
 * - 0% position: brand colour at 22% opacity
 * - 30% position: brand colour at 16% opacity
 * - 60% position: brand colour at 7% opacity
 * - 85% position: brand colour at 2% opacity
 * - 100% position: 0% opacity (completely transparent)
 */
export function AmbientBrandGlow({
  brandColor,
  width = 250,
  height = 190,
  isDark = true,
}: AmbientBrandGlowProps) {
  const safeId = brandColor.replace(/[^a-zA-Z0-9]/g, "");
  const gradientId = `ambient-glow-${safeId || "brand"}`;

  // In light mode, soften the ambient glow so it gently complements the light surface
  const modeMultiplier = isDark ? 1.0 : 0.65;

  return (
    <View pointerEvents="none" style={[styles.container, { width, height }]}>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          <RadialGradient
            id={gradientId}
            cx="50%"
            cy="50%"
            rx="50%"
            ry="50%"
            fx="50%"
            fy="50%"
          >
            <Stop
              offset="0%"
              stopColor={brandColor}
              stopOpacity={0.22 * modeMultiplier}
            />
            <Stop
              offset="30%"
              stopColor={brandColor}
              stopOpacity={0.16 * modeMultiplier}
            />
            <Stop
              offset="60%"
              stopColor={brandColor}
              stopOpacity={0.07 * modeMultiplier}
            />
            <Stop
              offset="85%"
              stopColor={brandColor}
              stopOpacity={0.02 * modeMultiplier}
            />
            <Stop offset="100%" stopColor={brandColor} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={width} height={height} fill={`url(#${gradientId})`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
  },
});
