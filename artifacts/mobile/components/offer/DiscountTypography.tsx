import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, {
  Defs,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
  G,
} from "react-native-svg";

import { useColors } from "@/hooks/useColors";

interface DiscountTypographyProps {
  discountText?: string; // "-75"
  symbol?: string; // "%"
  width?: number;
  height?: number;
}

/**
 * Hero Discount Typography: "-75%"
 * Recreates the exact electric blue to cyan gradient, rounded heavyweight typography,
 * high-right percentage symbol placement, and subtle ambient blue glow.
 * Seamlessly adapts between Dark Mode and Light Mode.
 */
export function DiscountTypography({
  discountText = "-75",
  symbol = "%",
  width = 330,
  height = 135,
}: DiscountTypographyProps) {
  const colors = useColors();
  const isDark = colors.isDark;

  return (
    <View style={styles.container}>
      {/* Native subtle ambient glow halo behind the SVG */}
      <View
        style={[
          styles.glowHalo,
          {
            backgroundColor: isDark
              ? "rgba(0, 160, 255, 0.18)"
              : "rgba(0, 140, 255, 0.12)",
          },
        ]}
      />

      <Svg
        width={width}
        height={height}
        viewBox="0 0 330 135"
        style={styles.svg}
        accessibilityRole="header"
        accessibilityLabel="75 percent discount limited time offer"
      >
        <Defs>
          {/* Horizontal electric cyan to deep blue gradient */}
          <LinearGradient id="electricBlueGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor="#00E5FF" />
            <Stop offset="30%" stopColor="#00C0FF" />
            <Stop offset="65%" stopColor="#0084FF" />
            <Stop offset="100%" stopColor="#0058FF" />
          </LinearGradient>

          {/* Soft diffuse ambient radial glow directly behind the digits */}
          <RadialGradient
            id="ambientBlueGlow"
            cx="50%"
            cy="52%"
            rx="52%"
            ry="48%"
          >
            <Stop
              offset="0%"
              stopColor="#00A2FF"
              stopOpacity={isDark ? 0.26 : 0.20}
            />
            <Stop
              offset="50%"
              stopColor="#0066FF"
              stopOpacity={isDark ? 0.08 : 0.05}
            />
            <Stop
              offset="100%"
              stopColor={isDark ? "#000000" : "#FFFFFF"}
              stopOpacity={0}
            />
          </RadialGradient>
        </Defs>

        {/* Diffuse soft background glow */}
        <Rect
          x="15"
          y="10"
          width="300"
          height="115"
          rx="40"
          fill="url(#ambientBlueGlow)"
        />

        {/* Group with rounded stroke for extra-heavy rounded sans-serif appearance */}
        <G>
          {/* Main -75 digits */}
          <SvgText
            x="142"
            y="104"
            textAnchor="middle"
            fill="url(#electricBlueGrad)"
            stroke="url(#electricBlueGrad)"
            strokeWidth="3.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            fontSize="114"
            fontWeight="900"
            fontFamily="System"
            letterSpacing="-3"
          >
            {discountText}
          </SvgText>

          {/* Percentage % symbol elevated near the top right of the numbers */}
          <SvgText
            x="262"
            y="52"
            fill="url(#electricBlueGrad)"
            stroke="url(#electricBlueGrad)"
            strokeWidth="1.8"
            strokeLinejoin="round"
            strokeLinecap="round"
            fontSize="50"
            fontWeight="900"
            fontFamily="System"
          >
            {symbol}
          </SvgText>
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  glowHalo: {
    position: "absolute",
    width: 220,
    height: 90,
    borderRadius: 45,
    backgroundColor: "rgba(0, 160, 255, 0.18)",
    shadowColor: "#00B4FF",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 36,
    elevation: 14,
  },
  svg: {
    overflow: "visible",
  },
});

