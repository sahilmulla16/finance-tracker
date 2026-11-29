import React from "react";
import { StyleSheet, View, Dimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

interface CornerGradientsProps {
  isDark: boolean;
}

const { width: SCREEN_WIDTH } = Dimensions.get("window");

export function CornerGradients({ isDark }: CornerGradientsProps) {
  const topGradients = isDark
    ? (["rgba(183, 255, 99, 0.09)", "rgba(183, 255, 99, 0.02)", "transparent"] as const)
    : (["rgba(14, 165, 233, 0.08)", "rgba(14, 165, 233, 0.02)", "transparent"] as const);

  const bottomGradients = isDark
    ? (["rgba(78, 205, 196, 0.07)", "rgba(78, 205, 196, 0.015)", "transparent"] as const)
    : (["rgba(99, 102, 241, 0.06)", "rgba(99, 102, 241, 0.015)", "transparent"] as const);

  return (
    <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
      {/* Top-Right Ambient Glow */}
      <View style={styles.topRightContainer}>
        <LinearGradient
          colors={topGradients}
          start={{ x: 1, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={styles.ambientGlow}
        />
      </View>

      {/* Bottom-Left Ambient Glow */}
      <View style={styles.bottomLeftContainer}>
        <LinearGradient
          colors={bottomGradients}
          start={{ x: 0, y: 1 }}
          end={{ x: 1, y: 0 }}
          style={styles.ambientGlow}
        />
      </View>
    </View>
  );
}

const GLOW_SIZE = Math.min(SCREEN_WIDTH * 0.75, 320);

const styles = StyleSheet.create({
  topRightContainer: {
    position: "absolute",
    top: -GLOW_SIZE * 0.35,
    right: -GLOW_SIZE * 0.35,
    width: GLOW_SIZE,
    height: GLOW_SIZE,
    borderRadius: GLOW_SIZE / 2,
    overflow: "hidden",
  },
  bottomLeftContainer: {
    position: "absolute",
    bottom: -GLOW_SIZE * 0.4,
    left: -GLOW_SIZE * 0.4,
    width: GLOW_SIZE,
    height: GLOW_SIZE,
    borderRadius: GLOW_SIZE / 2,
    overflow: "hidden",
  },
  ambientGlow: {
    width: "100%",
    height: "100%",
    borderRadius: GLOW_SIZE / 2,
  },
});
