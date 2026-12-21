import React, { useEffect, useRef } from "react";
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useColors } from "@/hooks/useColors";
import { spacing, radius, fontSize, fontWeight } from "@/constants/tokens";
import { useFinance } from "@/context/FinanceContext";
import { MascotGuide } from "@/components/MascotGuide";

export default function AuthSuccessScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { onboardingState } = useFinance();
  const params = useLocalSearchParams<{ isNewUser?: string; isGuest?: string; provider?: string }>();

  const isGuest = params.isGuest === "true";
  const isGoogle = params.provider === "google";
  const isNewUser = params.isNewUser === "true" || !onboardingState.completed;

  // Animation values
  const scaleAnim = useRef(new Animated.Value(0.6)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  const navigateNext = () => {
    void Haptics.selectionAsync();
    if (isNewUser) {
      router.replace("/welcome");
    } else {
      router.replace("/(tabs)");
    }
  };

  useEffect(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    // Smooth spring entrance for celebratory mascot
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 70,
        friction: 8,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 350,
        useNativeDriver: true,
      }),
    ]).start();

    // Auto-advance after 2 seconds
    const timer = setTimeout(() => {
      navigateNext();
    }, 2000);

    return () => clearTimeout(timer);
  }, []);

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: colors.canvas,
          paddingTop: insets.top + spacing[6],
          paddingBottom: Math.max(insets.bottom + spacing[5], 28),
        },
      ]}
    >
      <View style={styles.centerContainer}>
        {/* Zeno Mascot Celebration (replaces the tick logo) */}
        <Animated.View
          style={[
            styles.mascotContainer,
            {
              transform: [{ scale: scaleAnim }],
              opacity: opacityAnim,
            },
          ]}
        >
          <MascotGuide mascot="completed" size={170} floating />
        </Animated.View>

        <Text style={[styles.mainTitle, { color: colors.fg }]}>
          You're all set!
        </Text>
        <Text style={[styles.subtitle, { color: colors.fgMuted }]}>
          {isGuest
            ? "Your offline guest vault is ready. Welcome to Zeno."
            : isGoogle
              ? "Your Google account is connected. Welcome to Zeno."
              : "Your email has been verified. Welcome to Zeno."}
        </Text>
      </View>

      <View style={styles.bottomContainer}>
        <Pressable
          onPress={navigateNext}
          style={({ pressed }) => [
            styles.continueButton,
            { backgroundColor: colors.primary },
            pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Continue to Zeno"
        >
          <Text style={[styles.continueButtonText, { color: colors.onPrimary }]}>
            Continue
          </Text>
          <Feather name="arrow-right" size={18} color={colors.onPrimary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: spacing[5],
    justifyContent: "space-between",
  },
  centerContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  mascotContainer: {
    marginBottom: spacing[5],
    alignItems: "center",
    justifyContent: "center",
  },
  mainTitle: {
    fontSize: fontSize["3xl"],
    fontWeight: fontWeight.bold,
    textAlign: "center",
    letterSpacing: -0.4,
    marginBottom: spacing[2],
  },
  subtitle: {
    fontSize: fontSize.base,
    textAlign: "center",
    lineHeight: 22,
    maxWidth: 290,
  },
  bottomContainer: {
    width: "100%",
  },
  continueButton: {
    height: 52,
    borderRadius: radius.full,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[2],
  },
  continueButtonText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    letterSpacing: 0.2,
  },
});
