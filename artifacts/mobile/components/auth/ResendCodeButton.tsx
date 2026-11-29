import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { fontSize, fontWeight, spacing } from "@/constants/tokens";

interface ResendCodeButtonProps {
  countdown: number;
  isResending: boolean;
  disabled?: boolean;
  primaryColor: string;
  fgColor: string;
  fgMutedColor: string;
  onResend: () => void;
}

export function ResendCodeButton({
  countdown,
  isResending,
  disabled = false,
  primaryColor,
  fgColor,
  fgMutedColor,
  onResend,
}: ResendCodeButtonProps) {
  // Format seconds to MM:SS, e.g. 30 -> "00:30"
  const minutes = Math.floor(countdown / 60);
  const remainingSeconds = countdown % 60;
  const formattedCountdown = `${minutes.toString().padStart(2, "0")}:${remainingSeconds.toString().padStart(2, "0")}`;

  if (isResending) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="small" color={primaryColor} />
      </View>
    );
  }

  if (countdown > 0) {
    return (
      <View style={styles.container}>
        <Text style={[styles.countdownText, { color: fgMutedColor }]}>
          Resend code in{" "}
          <Text style={[styles.countdownNumber, { color: fgColor }]}>
            {formattedCountdown}
          </Text>
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Pressable
        onPress={onResend}
        disabled={disabled || isResending}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Resend verification code"
        style={({ pressed }) => [styles.pressable, pressed && { opacity: 0.75 }]}
      >
        <Text style={[styles.textLabel, { color: fgMutedColor }]}>
          Didn't receive the code?{" "}
          <Text style={[styles.resendAction, { color: primaryColor }]}>
            Resend code
          </Text>
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing[3],
    minHeight: 44,
  },
  pressable: {
    paddingVertical: spacing[1],
    paddingHorizontal: spacing[2],
  },
  countdownText: {
    fontSize: fontSize.sm,
    letterSpacing: 0.1,
  },
  countdownNumber: {
    fontWeight: fontWeight.semibold,
  },
  textLabel: {
    fontSize: fontSize.sm,
    textAlign: "center",
  },
  resendAction: {
    fontWeight: fontWeight.semibold,
  },
});
