import React, { useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Dimensions,
  Platform,
  Animated,
} from "react-native";
import Svg, { Path, Circle, Rect } from "react-native-svg";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { spacing, radius, fontWeight } from "@/constants/tokens";
import { AnimatedOnboardingHeadline } from "@/components/onboarding/AnimatedOnboardingHeadline";
import { useColors } from "@/hooks/useColors";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

interface QuickAddOnboardingStepProps {
  onContinue: () => void;
  onSkip: () => void;
  onOpenAccessibilityDisclosure?: () => void;
  onOpenTutorial?: () => void;
  a11yEnabled?: boolean;
  active?: boolean;
}

/**
 * Screen 4 of 9: Quick Add
 * Headline: "Add expenses in seconds."
 * Description: "Press Volume Down twice to open Quick Add instantly."
 * Primary CTA: "Set up Quick Add" | Secondary: "Maybe later"
 */
export function QuickAddOnboardingStep({
  onContinue,
  onSkip,
  onOpenAccessibilityDisclosure,
  onOpenTutorial,
  a11yEnabled = false,
  active = true,
}: QuickAddOnboardingStepProps) {
  const colors = useColors();
  const isDark = colors.isDark;

  const accentColor = isDark ? "#3DDC97" : colors.primary;

  // Restrained two-pulse animation to demonstrate the Volume Down double press
  const pulseScale = useRef(new Animated.Value(1)).current;
  const pulseRingScale = useRef(new Animated.Value(1)).current;
  const pulseRingOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const pulseCycle = Animated.sequence([
      Animated.delay(700),
      // Pulse 1
      Animated.parallel([
        Animated.timing(pulseScale, {
          toValue: 0.92,
          duration: 140,
          useNativeDriver: true,
        }),
        Animated.timing(pulseRingScale, {
          toValue: 1.5,
          duration: 260,
          useNativeDriver: true,
        }),
        Animated.timing(pulseRingOpacity, {
          toValue: 0.7,
          duration: 120,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(pulseScale, {
          toValue: 1,
          duration: 140,
          useNativeDriver: true,
        }),
        Animated.timing(pulseRingOpacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(140),
      // Pulse 2
      Animated.parallel([
        Animated.timing(pulseScale, {
          toValue: 0.92,
          duration: 140,
          useNativeDriver: true,
        }),
        Animated.timing(pulseRingScale, {
          toValue: 1.55,
          duration: 260,
          useNativeDriver: true,
        }),
        Animated.timing(pulseRingOpacity, {
          toValue: 0.7,
          duration: 120,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(pulseScale, {
          toValue: 1,
          duration: 140,
          useNativeDriver: true,
        }),
        Animated.timing(pulseRingOpacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(2200),
    ]);

    const loop = Animated.loop(pulseCycle);
    loop.start();
    return () => loop.stop();
  }, [pulseScale, pulseRingScale, pulseRingOpacity]);

  const handleCta = () => {
    void Haptics.selectionAsync();
    if (!a11yEnabled && Platform.OS === "android") {
      if (onOpenAccessibilityDisclosure) {
        onOpenAccessibilityDisclosure();
      } else if (onOpenTutorial) {
        onOpenTutorial();
      } else {
        onContinue();
      }
    } else {
      onContinue();
    }
  };

  const handleSkip = () => {
    void Haptics.selectionAsync();
    onSkip();
  };

  return (
    <View style={styles.container}>
      {/* Illustration Zone (~50% of screen) */}
      <View style={styles.illustrationZone}>
        {/* Soft Ambient Radial Glow */}
        <View
          style={[
            styles.ambientGlow,
            {
              backgroundColor: isDark
                ? "rgba(61, 220, 151, 0.12)"
                : "rgba(16, 28, 61, 0.04)",
            },
          ]}
        />

        {/* Minimal Hero Illustration Container */}
        <View style={styles.heroCanvas}>
          {/* A. Minimal Side View of Android Phone */}
          <View style={styles.phoneSideSection}>
            <View
              style={[
                styles.phoneSideFrame,
                {
                  backgroundColor: isDark ? "#171D1A" : "#E2E8F0",
                  borderColor: isDark
                    ? "rgba(255, 255, 255, 0.14)"
                    : "rgba(16, 28, 61, 0.15)",
                },
              ]}
            >
              {/* Antenna Band Accent */}
              <View
                style={[
                  styles.antennaBand,
                  { backgroundColor: isDark ? "#28322C" : "#CBD5E1" },
                ]}
              />

              {/* Hardware Volume Up Button (Idle) */}
              <View
                style={[
                  styles.sideKey,
                  styles.sideKeyUp,
                  { backgroundColor: isDark ? "#2A342E" : "#B2BDCB" },
                ]}
              />

              {/* Hardware Volume Down Button (Highlighted + Animated Pulse) */}
              <View style={styles.sideKeyDownContainer}>
                {/* Two-pulse radiating wave ring */}
                <Animated.View
                  style={[
                    styles.pulseRing,
                    {
                      borderColor: accentColor,
                      opacity: pulseRingOpacity,
                      transform: [{ scale: pulseRingScale }],
                    },
                  ]}
                />

                <Animated.View
                  style={[
                    styles.sideKey,
                    styles.sideKeyDown,
                    {
                      backgroundColor: accentColor,
                      transform: [{ scale: pulseScale }],
                    },
                  ]}
                />

                {/* Small "×2" indicator badge */}
                <View
                  style={[
                    styles.timesTwoBadge,
                    {
                      backgroundColor: isDark
                        ? "rgba(61, 220, 151, 0.20)"
                        : "rgba(16, 28, 61, 0.08)",
                      borderColor: isDark
                        ? "rgba(61, 220, 151, 0.40)"
                        : "rgba(16, 28, 61, 0.15)",
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.timesTwoText,
                      { color: accentColor },
                    ]}
                  >
                    ×2
                  </Text>
                </View>
              </View>

              {/* Lower Antenna Band */}
              <View
                style={[
                  styles.antennaBand,
                  { backgroundColor: isDark ? "#28322C" : "#CBD5E1" },
                ]}
              />
            </View>
          </View>

          {/* C. Subtle Connecting Arrow */}
          <View style={styles.arrowSection} pointerEvents="none">
            <Svg width={46} height={36} viewBox="0 0 46 36" fill="none">
              <Path
                d="M4 18 C 16 18, 24 18, 38 18"
                stroke={accentColor}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeDasharray="4 3"
                opacity={0.85}
              />
              <Path
                d="M32 12 L38 18 L32 24"
                stroke={accentColor}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </View>

          {/* B. Quick Add Floating Card (Realistic preview: ₹320, Food & Dining, Checkmark) */}
          <View style={styles.cardSection}>
            <View
              style={[
                styles.quickAddGlassCard,
                {
                  backgroundColor: isDark
                    ? "rgba(18, 25, 21, 0.96)"
                    : "rgba(255, 255, 255, 0.98)",
                  borderColor: isDark
                    ? "rgba(61, 220, 151, 0.32)"
                    : "rgba(16, 28, 61, 0.14)",
                  shadowColor: isDark ? "#000" : "#101C3D",
                },
              ]}
            >
              {/* Header: Zeno Quick Add badge */}
              <View style={styles.cardTopHeader}>
                <View style={styles.headerLeftBadge}>
                  <View
                    style={[
                      styles.lightningIconWrap,
                      {
                        backgroundColor: isDark
                          ? "rgba(61, 220, 151, 0.2)"
                          : "rgba(16, 28, 61, 0.08)",
                      },
                    ]}
                  >
                    <Feather name="zap" size={11} color={accentColor} />
                  </View>
                  <Text
                    style={[
                      styles.cardHeaderTitle,
                      { color: isDark ? "#FFFFFF" : "#101C3D" },
                    ]}
                  >
                    Quick Add
                  </Text>
                </View>
                <Feather
                  name="x"
                  size={12}
                  color={isDark ? "#8A9791" : "#8E99A8"}
                />
              </View>

              {/* Amount Row: ₹320 with confirmation icon button */}
              <View style={styles.cardInputRow}>
                <View style={styles.amountWrap}>
                  <Text
                    style={[
                      styles.amountText,
                      { color: isDark ? "#FFFFFF" : "#101C3D" },
                    ]}
                  >
                    ₹320
                  </Text>
                  <View
                    style={[
                      styles.textCursor,
                      { backgroundColor: accentColor },
                    ]}
                  />
                </View>

                {/* Small Confirmation Icon Button */}
                <Pressable
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                  style={({ pressed }) => [
                    styles.circleConfirmBtn,
                    { backgroundColor: colors.primary },
                    pressed && { transform: [{ scale: 0.90 }], opacity: 0.9 },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Confirm expense"
                >
                  <Feather
                    name="check"
                    size={14}
                    color={colors.onPrimary}
                  />
                </Pressable>
              </View>

              {/* Category Pill: Food & Dining */}
              <View style={styles.categoryRow}>
                <View
                  style={[
                    styles.categoryChip,
                    {
                      backgroundColor: isDark
                        ? "rgba(255, 255, 255, 0.08)"
                        : "rgba(16, 28, 61, 0.06)",
                      borderColor: isDark
                        ? "rgba(255, 255, 255, 0.12)"
                        : "rgba(16, 28, 61, 0.09)",
                    },
                  ]}
                >
                  <Feather
                    name="coffee"
                    size={11}
                    color={accentColor}
                    style={{ marginRight: 5 }}
                  />
                  <Text
                    style={[
                      styles.categoryChipText,
                      { color: isDark ? "#FFFFFF" : "#101C3D" },
                    ]}
                  >
                    Food & Dining
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>
      </View>

      {/* Typography Zone */}
      <View style={styles.textZone}>
        <AnimatedOnboardingHeadline
          text="Add expenses in seconds."
          description="Press Volume Down twice to open Quick Add instantly."
          style={[
            styles.titleText,
            { color: isDark ? "#FFFFFF" : "#101C3D" },
          ]}
          descriptionStyle={[
            styles.subtitleText,
            { color: isDark ? "#9AA5A0" : "#5B6575" },
          ]}
          active={active}
        />
      </View>

      {/* Bottom CTA Zone */}
      <View style={styles.bottomCtaZone}>
        <Pressable
          onPress={handleCta}
          style={({ pressed }) => [
            styles.primaryCtaPill,
            { backgroundColor: colors.primary },
            pressed && { opacity: 0.92, transform: [{ scale: 0.98 }] },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Set up Quick Add"
        >
          <Text
            style={[
              styles.primaryCtaText,
              { color: colors.onPrimary },
            ]}
          >
            {a11yEnabled ? "Continue" : "Set up Quick Add"}
          </Text>
        </Pressable>

        <Pressable
          onPress={handleSkip}
          style={({ pressed }) => [
            styles.secondaryTextBtn,
            pressed && { opacity: 0.6 },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Maybe later"
        >
          <Text
            style={[
              styles.secondaryBtnText,
              { color: isDark ? "#8A9791" : "#5B6575" },
            ]}
          >
            Maybe later
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "space-between",
  },
  illustrationZone: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    paddingTop: spacing[1],
  },
  ambientGlow: {
    position: "absolute",
    width: SCREEN_WIDTH * 0.85,
    height: 240,
    borderRadius: 120,
    top: "22%",
    alignSelf: "center",
  },
  heroCanvas: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    maxWidth: 340,
    alignSelf: "center",
  },
  // A. Phone Side View Frame
  phoneSideSection: {
    alignItems: "center",
    justifyContent: "center",
  },
  phoneSideFrame: {
    width: 22,
    height: 200,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    position: "relative",
  },
  antennaBand: {
    width: 14,
    height: 2,
    borderRadius: 1,
  },
  sideKey: {
    width: 6,
    borderRadius: 3,
  },
  sideKeyUp: {
    height: 28,
  },
  sideKeyDownContainer: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    marginVertical: 4,
  },
  sideKeyDown: {
    height: 32,
    width: 7,
  },
  pulseRing: {
    position: "absolute",
    width: 32,
    height: 48,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  timesTwoBadge: {
    position: "absolute",
    left: -28,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  timesTwoText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  // C. Arrow Section
  arrowSection: {
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  // B. Quick Add Floating Card
  cardSection: {
    flex: 1,
    maxWidth: 210,
  },
  quickAddGlassCard: {
    borderRadius: radius.xl,
    borderWidth: 1.2,
    padding: spacing[3],
    elevation: 4,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
  },
  cardTopHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing[2],
  },
  headerLeftBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  lightningIconWrap: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  cardHeaderTitle: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  cardInputRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing[2],
  },
  amountWrap: {
    flexDirection: "row",
    alignItems: "center",
  },
  amountText: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.5,
    fontVariant: ["tabular-nums"],
  },
  textCursor: {
    width: 2,
    height: 20,
    borderRadius: 1,
    marginLeft: 3,
  },
  circleConfirmBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  categoryRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  categoryChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  categoryChipText: {
    fontSize: 11,
    fontWeight: "600",
  },
  // Typography Zone
  textZone: {
    alignItems: "center",
    paddingHorizontal: spacing[3],
    marginVertical: spacing[2],
  },
  titleText: {
    fontSize: 28,
    fontWeight: "800",
    textAlign: "center",
    letterSpacing: -0.5,
    lineHeight: 34,
    marginBottom: spacing[2],
  },
  subtitleText: {
    fontSize: 14.5,
    lineHeight: 21,
    textAlign: "center",
    maxWidth: 320,
    alignSelf: "center",
  },
  // Bottom CTA Zone
  bottomCtaZone: {
    width: "100%",
    maxWidth: 340,
    alignSelf: "center",
    alignItems: "center",
    gap: spacing[2],
    paddingBottom: spacing[1],
  },
  primaryCtaPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    height: 52,
    borderRadius: radius.full,
  },
  primaryCtaText: {
    fontSize: 15.5,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  secondaryTextBtn: {
    paddingVertical: spacing[1],
    paddingHorizontal: spacing[4],
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtnText: {
    fontSize: 13.5,
    fontWeight: "600",
  },
});
