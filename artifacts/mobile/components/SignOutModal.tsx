import React from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useColors } from "@/hooks/useColors";
import { spacing, radius, fontSize, fontWeight } from "@/constants/tokens";

interface SignOutModalProps {
  visible: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
  isSigningOut?: boolean;
}

export function SignOutModal({
  visible,
  onConfirm,
  onCancel,
  isSigningOut = false,
}: SignOutModalProps) {
  const colors = useColors();

  const handleConfirm = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await onConfirm();
  };

  const handleCancel = () => {
    void Haptics.selectionAsync();
    onCancel();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={isSigningOut ? undefined : handleCancel}
          accessibilityLabel="Dismiss sign out dialog"
        />

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          {/* Sign Out Warning Icon Badge */}
          <View
            style={[
              styles.iconBadge,
              {
                backgroundColor: "rgba(239, 68, 68, 0.12)",
                borderColor: "rgba(239, 68, 68, 0.28)",
              },
            ]}
          >
            <Feather name="log-out" size={24} color={colors.error} />
          </View>

          {/* Title & Description */}
          <Text style={[styles.title, { color: colors.fg }]}>
            Sign Out of Zeno?
          </Text>
          <Text style={[styles.description, { color: colors.fgMuted }]}>
            Your financial records and accounts will safely remain on this device. You can sign back into your account anytime.
          </Text>

          {/* Action Buttons */}
          <View style={styles.buttonRow}>
            <Pressable
              onPress={handleCancel}
              disabled={isSigningOut}
              style={({ pressed }) => [
                styles.cancelButton,
                {
                  backgroundColor: colors.surfaceRecessed,
                  borderColor: colors.border,
                },
                pressed && { opacity: 0.75 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Cancel"
            >
              <Text style={[styles.cancelButtonText, { color: colors.fg }]}>
                Cancel
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void handleConfirm()}
              disabled={isSigningOut}
              style={({ pressed }) => [
                styles.signOutButton,
                { backgroundColor: colors.error },
                (pressed || isSigningOut) && { opacity: 0.8 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Confirm Sign Out"
            >
              {isSigningOut ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.signOutButtonText}>Sign Out</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.75)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing[5],
  },
  card: {
    width: "100%",
    maxWidth: 340,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    padding: spacing[5],
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.4,
    shadowRadius: 24,
    elevation: 12,
  },
  iconBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing[4],
  },
  title: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    textAlign: "center",
    letterSpacing: -0.2,
    marginBottom: spacing[2],
  },
  description: {
    fontSize: fontSize.sm,
    lineHeight: 20,
    textAlign: "center",
    marginBottom: spacing[5],
  },
  buttonRow: {
    flexDirection: "row",
    gap: spacing[3],
    width: "100%",
  },
  cancelButton: {
    flex: 1,
    height: 46,
    borderRadius: radius.lg,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelButtonText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  signOutButton: {
    flex: 1,
    height: 46,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  signOutButtonText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: "#FFFFFF",
  },
});

