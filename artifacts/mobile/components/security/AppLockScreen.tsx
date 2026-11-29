import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useColors } from "@/hooks/useColors";
import { fontSize, fontWeight, radius, spacing } from "@/constants/tokens";
import { ZenoNavLogo } from "@/components/ui/ZenoNavLogo";
import { BiometricService } from "@/services/biometricService";

interface AppLockScreenProps {
  onUnlock: () => void;
}

export function AppLockScreen({ onUnlock }: AppLockScreenProps) {
  const colors = useColors();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  const handleAuthenticate = async () => {
    if (isAuthenticating) return;
    setIsAuthenticating(true);
    setErrorMessage(null);

    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const result = await BiometricService.authenticateAsync({
        promptMessage: "Unlock Zeno Finance",
      });

      if (result.success) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onUnlock();
      } else if (!result.cancelled) {
        setErrorMessage(result.error || "Authentication failed. Please try again.");
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
    } catch {
      setErrorMessage("Could not authenticate. Please tap to try again.");
    } finally {
      setIsAuthenticating(false);
    }
  };

  // Automatically prompt on screen mount
  useEffect(() => {
    const timer = setTimeout(() => {
      void handleAuthenticate();
    }, 200);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: colors.canvas }]}>
      {/* Brand Icon with Radiant Backing */}
      <View style={styles.brandContainer}>
        <View
          style={[
            styles.glowRing,
            { backgroundColor: `${colors.primary}14`, borderColor: `${colors.primary}25` },
          ]}
        >
          <View
            style={[
              styles.iconCircle,
              { backgroundColor: `${colors.primary}20` },
            ]}
          >
            <ZenoNavLogo size={36} color={colors.primary} focused />
          </View>
        </View>
        <View
          style={[
            styles.lockBadge,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Feather name="lock" size={14} color={colors.primary} />
        </View>
      </View>

      {/* Typography */}
      <View style={styles.textContainer}>
        <Text style={[styles.title, { color: colors.fg }]}>
          Zeno is locked
        </Text>
        <Text style={[styles.subtitle, { color: colors.fgMuted }]}>
          Authenticate to access your finances.
        </Text>
        {errorMessage && (
          <Text style={[styles.errorText, { color: colors.error }]}>
            {errorMessage}
          </Text>
        )}
      </View>

      {/* Action Button */}
      <View style={styles.buttonContainer}>
        <Pressable
          onPress={handleAuthenticate}
          disabled={isAuthenticating}
          style={({ pressed }) => [
            styles.unlockButton,
            {
              backgroundColor: colors.primary,
              opacity: pressed ? 0.9 : isAuthenticating ? 0.7 : 1,
              transform: [{ scale: pressed ? 0.98 : 1 }],
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Unlock Zeno"
        >
          <Feather name="shield" size={18} color={colors.onPrimary} />
          <Text style={[styles.unlockButtonText, { color: colors.onPrimary }]}>
            {isAuthenticating ? "Verifying..." : "Unlock Zeno"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 99999,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing[6],
  },
  brandContainer: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing[6],
  },
  glowRing: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  lockBadge: {
    position: "absolute",
    bottom: -4,
    right: 4,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  textContainer: {
    alignItems: "center",
    marginBottom: spacing[8],
  },
  title: {
    fontSize: fontSize["2xl"],
    fontWeight: fontWeight.bold,
    textAlign: "center",
    marginBottom: spacing[2],
  },
  subtitle: {
    fontSize: fontSize.base,
    textAlign: "center",
    maxWidth: 280,
    lineHeight: 22,
  },
  errorText: {
    fontSize: fontSize.sm,
    textAlign: "center",
    marginTop: spacing[3],
    maxWidth: 280,
  },
  buttonContainer: {
    width: "100%",
    maxWidth: 320,
  },
  unlockButton: {
    height: 52,
    borderRadius: radius.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[2],
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },
  unlockButtonText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
  },
});
