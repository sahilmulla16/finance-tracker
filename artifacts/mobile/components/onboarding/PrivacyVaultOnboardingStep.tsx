import React from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { spacing, radius } from "@/constants/tokens";
import { useColors } from "@/hooks/useColors";
import { MascotGuide } from "@/components/MascotGuide";
import { AnimatedOnboardingHeadline } from "@/components/onboarding/AnimatedOnboardingHeadline";

interface PrivacyVaultOnboardingStepProps {
  onContinue: () => void;
  onSkip?: () => void;
  active?: boolean;
}

/**
 * Screen 7 of 9: Privacy & Offline Vault
 * Headline: "Your money. Your privacy."
 * Supporting text: "An offline-first experience designed to keep you in control."
 * Visual: Official 3D Mint Cloud Mascot holding biometric fingerprint padlock
 * Primary CTA: "Continue"
 * Secondary CTA: "Maybe later"
 */
export function PrivacyVaultOnboardingStep({
  onContinue,
  onSkip,
  active = true,
}: PrivacyVaultOnboardingStepProps) {
  const colors = useColors();
  const isDark = colors.isDark;

  const handleCta = () => {
    void Haptics.selectionAsync();
    onContinue();
  };

  const handleSkip = () => {
    void Haptics.selectionAsync();
    if (onSkip) {
      onSkip();
    } else {
      onContinue();
    }
  };

  return (
    <View style={styles.container}>
      {/* Content Area: Mascot + Text grouped and moved upward */}
      <View style={styles.contentZone}>
        {/* Illustration Zone (~195px compact hero) */}
        <View style={styles.illustrationZone}>
          <MascotGuide mascot="privacy" size={195} floating glow />
        </View>

        {/* Typography Zone: positioned upward directly below mascot */}
        <View style={styles.textZone}>
          <AnimatedOnboardingHeadline
            text="Your money. Your privacy."
            description="An offline-first experience designed to keep you in control."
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
      </View>

      {/* Bottom CTA Zone: Primary CTA & Secondary CTA moved upward with small bottom padding */}
      <View style={styles.bottomCtaZone}>
        <Pressable
          onPress={handleCta}
          style={({ pressed }) => [
            styles.primaryCtaPill,
            { backgroundColor: colors.primary },
            pressed && { opacity: 0.92, transform: [{ scale: 0.98 }] },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Continue"
        >
          <Text style={[styles.primaryCtaText, { color: colors.onPrimary }]}>
            Continue
          </Text>
          <Feather name="arrow-right" size={18} color={colors.onPrimary} />
        </Pressable>

        <Pressable
          onPress={handleSkip}
          style={styles.secondaryActionBtn}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Maybe later"
        >
          <Text
            style={[
              styles.secondaryActionText,
              { color: isDark ? "#9AA5A0" : "#5B6575" },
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
  contentZone: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: spacing[2],
  },
  illustrationZone: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing[2],
  },
  // Typography Zone - shifted upward directly below mascot
  textZone: {
    alignItems: "center",
    paddingHorizontal: spacing[3],
    marginTop: spacing[1],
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
  // Bottom CTA Zone - moved upward with small bottom padding
  bottomCtaZone: {
    width: "100%",
    maxWidth: 340,
    alignSelf: "center",
    alignItems: "center",
    gap: spacing[2],
    paddingBottom: spacing[3],
  },
  primaryCtaPill: {
    width: "100%",
    height: 52,
    borderRadius: radius.full,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[2],
  },
  primaryCtaText: {
    fontSize: 15.5,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  secondaryActionBtn: {
    paddingVertical: spacing[1],
    paddingHorizontal: spacing[4],
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryActionText: {
    fontSize: 13.5,
    fontWeight: "600",
    letterSpacing: -0.2,
  },
});
