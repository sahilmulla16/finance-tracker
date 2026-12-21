import React, { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, {
  Easing,
  LinearTransition,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { fontSize, fontWeight, radius, spacing } from "@/constants/tokens";
import { useColors } from "@/hooks/useColors";
import { hexWithAlpha } from "./onboardingTheme";
import type {
  FeatureSetupStatus,
  OnboardingReadinessSnapshot,
  SetupFeatureKey,
} from "@/services/onboardingPersonalization";

interface FeatureMeta {
  key: SetupFeatureKey;
  title: string;
  benefit: string;
  icon: "zap" | "bell" | "message-circle";
}

const FEATURES: FeatureMeta[] = [
  {
    key: "quick_add",
    title: "Quick Add",
    benefit: "Capture expenses instantly.",
    icon: "zap",
  },
  {
    key: "smart_auto_track",
    title: "Smart Auto-Track",
    benefit: "Automatic expense tracking.",
    icon: "bell",
  },
  {
    key: "zeno_moments",
    title: "Zeno Moments",
    benefit: "Real-time spending insights.",
    icon: "message-circle",
  },
];

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const ROW_LAYOUT_TRANSITION = LinearTransition.duration(300).easing(EASE_OUT);

function statusForFeature(
  key: SetupFeatureKey,
  readiness: OnboardingReadinessSnapshot,
): FeatureSetupStatus {
  if (key === "quick_add") return readiness.quickAdd;
  if (key === "smart_auto_track") return readiness.smartAutoTrack;
  return readiness.zenoMoments;
}

function accessibleStatusText(status: FeatureSetupStatus): string {
  switch (status) {
    case "ready":
      return "Activated";
    case "permission_needed":
      return "Permission needed";
    case "partially_configured":
      return "Partially configured";
    case "not_supported":
      return "Not supported in this environment";
    default:
      return "Setup needed";
  }
}

function ProgressSegment({
  filled,
  accent,
  trackBg,
  reducedMotion,
}: {
  filled: boolean;
  accent: string;
  trackBg: string;
  reducedMotion: boolean;
}) {
  const fill = useSharedValue(filled ? 1 : 0);

  useEffect(() => {
    fill.set(
      reducedMotion
        ? filled
          ? 1
          : 0
        : withTiming(filled ? 1 : 0, { duration: 300, easing: EASE_OUT }),
    );
  }, [filled, fill, reducedMotion]);

  const fillStyle = useAnimatedStyle(() => ({
    opacity: fill.get(),
    transform: [{ scaleX: fill.get() }],
  }));

  return (
    <View style={[styles.segmentTrack, { backgroundColor: trackBg }]}>
      <Animated.View
        style={[
          styles.segmentFill,
          { backgroundColor: accent, transformOrigin: "left center" },
          fillStyle,
        ]}
      />
    </View>
  );
}

export interface UnifiedSetupStageProps {
  readiness: OnboardingReadinessSnapshot;
  selectedFeature: SetupFeatureKey | "all_ready";
  onSelectFeature: (key: SetupFeatureKey) => void;
}

export function UnifiedSetupStage({
  readiness,
  selectedFeature,
  onSelectFeature,
}: UnifiedSetupStageProps) {
  const colors = useColors();
  const isDark = colors.isDark;
  const reducedMotion = Boolean(useReducedMotion());
  const accent = colors.primary;

  const trackBg = isDark
    ? "rgba(255, 255, 255, 0.12)"
    : hexWithAlpha(accent, 0.14);

  return (
    <View style={styles.container}>
      {/* Three-Segment Animated Activation Progress */}
      <View style={styles.progressSection}>
        <View style={styles.segmentsRow}>
          {FEATURES.map((f) => (
            <ProgressSegment
              key={f.key}
              filled={statusForFeature(f.key, readiness) === "ready"}
              accent={accent}
              trackBg={trackBg}
              reducedMotion={reducedMotion}
            />
          ))}
        </View>
        <Text style={[styles.progressLabel, { color: colors.fgMuted }]}>
          {readiness.readyCount} of 3 features activated
        </Text>
      </View>

      {/* Three Minimal Vertical Feature Components */}
      <View style={styles.list}>
        {FEATURES.map((feat) => {
          const status = statusForFeature(feat.key, readiness);
          const isReady = status === "ready";
          const isUnsupported = status === "not_supported";
          const isActive =
            selectedFeature === feat.key && readiness.readyCount < 3;

          const rowBg = isActive
            ? hexWithAlpha(accent, isDark ? 0.12 : 0.11)
            : isReady
              ? hexWithAlpha(accent, isDark ? 0.05 : 0.04)
              : "transparent";
          const rowBorder = isActive
            ? hexWithAlpha(accent, isDark ? 0.48 : 0.56)
            : isReady
              ? hexWithAlpha(accent, isDark ? 0.24 : 0.24)
              : isDark
                ? "rgba(255, 255, 255, 0.09)"
                : hexWithAlpha(accent, 0.14);

          return (
            <Animated.View
              key={feat.key}
              layout={ROW_LAYOUT_TRANSITION}
              style={[
                styles.featureRow,
                {
                  backgroundColor: rowBg,
                  borderColor: rowBorder,
                  opacity: isActive || isReady ? 1 : 0.76,
                },
              ]}
            >
              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync().catch(() => {});
                  onSelectFeature(feat.key);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                accessibilityLabel={`${feat.title}, ${accessibleStatusText(status)}`}
                style={({ pressed }) => [
                  styles.rowPressable,
                  {
                    paddingVertical: isActive ? spacing[4] : spacing[3] + 2,
                    opacity: pressed ? 0.86 : 1,
                  },
                ]}
              >
                <View style={styles.rowLeft}>
                  <View
                    style={[
                      isActive ? styles.activeIconCircle : styles.compactIconCircle,
                      {
                        backgroundColor: isReady
                          ? accent
                          : isActive
                            ? hexWithAlpha(accent, 0.18)
                            : isDark
                              ? "rgba(255,255,255,0.08)"
                              : hexWithAlpha(accent, 0.07),
                      },
                    ]}
                  >
                    <Feather
                      name={isReady ? "check" : feat.icon}
                      size={isActive ? 20 : 16}
                      color={
                        isReady
                          ? isDark
                            ? "#090B0A"
                            : "#FFFFFF"
                          : isActive
                            ? accent
                            : colors.fgMuted
                      }
                    />
                  </View>

                  <View style={styles.titleCol}>
                    <Text
                      style={[
                        styles.featureTitle,
                        {
                          color: colors.fg,
                          fontSize: isActive ? fontSize.lg : fontSize.base,
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {feat.title}
                    </Text>
                    {isActive ? (
                      <Text
                        style={[styles.activeBenefit, { color: colors.fgMuted }]}
                        numberOfLines={1}
                      >
                        {feat.benefit}
                      </Text>
                    ) : null}
                  </View>
                </View>

                <View style={styles.statusIndicatorWrap}>
                  {isReady ? (
                    <View
                      style={[
                        styles.readyDot,
                        { backgroundColor: hexWithAlpha(accent, 0.18) },
                      ]}
                    >
                      <Feather name="check" size={13} color={accent} />
                    </View>
                  ) : isUnsupported ? (
                    <Text style={[styles.unsupportedLabel, { color: colors.fgSubtle }]}>
                      N/A
                    </Text>
                  ) : (
                    <View
                      style={[
                        styles.pendingDot,
                        {
                          borderColor: isActive
                            ? accent
                            : isDark
                              ? "rgba(255,255,255,0.25)"
                              : hexWithAlpha(accent, 0.28),
                          backgroundColor: isActive ? accent : "transparent",
                        },
                      ]}
                    />
                  )}
                </View>
              </Pressable>
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    gap: spacing[4],
  },
  progressSection: {
    gap: spacing[2],
  },
  segmentsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
  },
  segmentTrack: {
    flex: 1,
    height: 5,
    borderRadius: radius.full,
    overflow: "hidden",
  },
  segmentFill: {
    width: "100%",
    height: "100%",
    borderRadius: radius.full,
  },
  progressLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
  },
  list: {
    width: "100%",
    gap: spacing[3],
  },
  featureRow: {
    borderRadius: radius.lg,
    borderWidth: 1.5,
    overflow: "hidden",
  },
  rowPressable: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing[4],
    gap: spacing[3],
  },
  rowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    flex: 1,
  },
  titleCol: {
    flex: 1,
    gap: 2,
  },
  activeIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  compactIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  featureTitle: {
    fontWeight: fontWeight.semibold,
    letterSpacing: -0.2,
  },
  activeBenefit: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  statusIndicatorWrap: {
    alignItems: "center",
    justifyContent: "center",
    minWidth: 24,
  },
  readyDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  pendingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
  },
  unsupportedLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
});
