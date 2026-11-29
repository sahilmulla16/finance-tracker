import React, { useState, useCallback, useRef } from "react";
import {
  ActivityIndicator,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useColors } from "@/hooks/useColors";
import { spacing, radius, fontSize, fontWeight } from "@/constants/tokens";
import { useAuth } from "@/context/AuthContext";
import { useFinance } from "@/context/FinanceContext";
import { isValidEmail, normalizeEmail } from "@/services/auth.service";

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const isDark = colors.isDark;
  const { sendOTP, continueAsGuest } = useAuth();
  const { onboardingState } = useFinance();

  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const isLoadingRef = useRef(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isFocused, setIsFocused] = useState(false);

  const normalized = normalizeEmail(email);
  const isEmailValid = isValidEmail(normalized);

  const handleContinueAsGuest = useCallback(async () => {
    if (isLoadingRef.current) return;
    Keyboard.dismiss();
    void Haptics.selectionAsync();
    await continueAsGuest();
    router.replace({
      pathname: "/(auth)/auth-success",
      params: { isGuest: "true" },
    });
  }, [continueAsGuest]);

  const handleContinue = useCallback(async () => {
    if (!isEmailValid || isLoadingRef.current) return;

    Keyboard.dismiss();
    isLoadingRef.current = true;
    setErrorMessage(null);
    setIsLoading(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    try {
      const res = await sendOTP(normalized);
      if (!res.success) {
        setErrorMessage(res.error || "Failed to send verification code. Please try again.");
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        return;
      }

      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.push({
        pathname: "/(auth)/verify-otp",
        params: { email: normalized },
      });
    } catch {
      setErrorMessage("A network error occurred. Please check your connection.");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      isLoadingRef.current = false;
      setIsLoading(false);
    }
  }, [isEmailValid, normalized, sendOTP]);

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.canvas }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top + spacing[4], 36),
            paddingBottom: Math.max(insets.bottom + spacing[3], 20),
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Optional Back Button when navigated from in-app (e.g. Guest Profile) */}
        {router.canGoBack() ? (
          <View style={styles.topBar}>
            <Pressable
              onPress={() => router.back()}
              style={({ pressed }) => [
                styles.backButton,
                {
                  backgroundColor: isDark ? "#141715" : "#FFFFFF",
                  borderColor: isDark ? "#202422" : "#E5E9E4",
                },
                pressed && { opacity: 0.6 },
              ]}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Feather name="arrow-left" size={20} color={colors.fg} />
            </Pressable>
          </View>
        ) : null}

        {/* Centered Email Entry Section: Balanced vertically around upper-center */}
        <View style={styles.centerSection}>
          {/* Brand Header */}
          <View style={styles.brandContainer}>
            <Image
              source={require("@/assets/images/zeno-logo.png")}
              style={styles.logoImage}
              resizeMode="contain"
            />
            <Text style={[styles.mainTitle, { color: colors.fg }]}>
              Welcome to Zeno
            </Text>
            <Text style={[styles.subtitle, { color: colors.primary }]}>
              Your money. Your control.
            </Text>
            <Text style={[styles.description, { color: colors.fgMuted }]}>
              Enter your email address to securely access your Zeno account.
            </Text>
          </View>

          {/* Input Form Card */}
          <View style={styles.formContainer}>
            <View style={styles.inputWrapper}>
              <Text style={[styles.inputLabel, { color: colors.fgMuted }]}>
                Email Address
              </Text>
              <View
                style={[
                  styles.textInputBox,
                  {
                    backgroundColor: isDark ? "#141715" : "#FFFFFF",
                    borderColor: errorMessage
                      ? colors.error
                      : isFocused
                        ? colors.primary
                        : isDark
                          ? "#232825"
                          : "#E2E8E0",
                  },
                ]}
              >
                <Feather
                  name="mail"
                  size={18}
                  color={isFocused ? colors.primary : colors.fgMuted}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={[styles.textInput, { color: colors.fg }]}
                  placeholder="you@gmail.com"
                  placeholderTextColor={colors.fgMuted}
                  value={email}
                  onChangeText={(val) => {
                    setEmail(val);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  onFocus={() => setIsFocused(true)}
                  onBlur={() => setIsFocused(false)}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  returnKeyType="done"
                  onSubmitEditing={handleContinue}
                  editable={!isLoading}
                />
                {email.length > 0 && (
                  <Pressable
                    onPress={() => setEmail("")}
                    hitSlop={8}
                    style={styles.clearBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Clear email input"
                  >
                    <Feather name="x-circle" size={16} color={colors.fgMuted} />
                  </Pressable>
                )}
              </View>
            </View>

            {/* Error Message Banner */}
            {errorMessage ? (
              <View
                style={[
                  styles.errorBanner,
                  {
                    backgroundColor: isDark
                      ? "rgba(255, 107, 107, 0.12)"
                      : "rgba(239, 68, 68, 0.08)",
                    borderColor: isDark
                      ? "rgba(255, 107, 107, 0.28)"
                      : "rgba(239, 68, 68, 0.20)",
                  },
                ]}
              >
                <Feather
                  name="alert-circle"
                  size={16}
                  color={colors.error}
                  style={styles.errorIcon}
                />
                <Text style={[styles.errorText, { color: colors.error }]}>
                  {errorMessage}
                </Text>
              </View>
            ) : null}

            {/* Continue Button */}
            <Pressable
              onPress={handleContinue}
              disabled={!isEmailValid || isLoading}
              style={({ pressed }) => [
                styles.continueButton,
                {
                  backgroundColor: isEmailValid && !isLoading ? colors.primary : isDark ? "#1C201E" : "#E2E8E0",
                  opacity: !isEmailValid || isLoading ? 0.6 : pressed ? 0.92 : 1,
                  transform: [{ scale: pressed && isEmailValid && !isLoading ? 0.985 : 1 }],
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Continue to verify email"
              accessibilityState={{ disabled: !isEmailValid || isLoading }}
            >
              {isLoading ? (
                <ActivityIndicator
                  size="small"
                  color={isEmailValid ? colors.onPrimary : colors.fgMuted}
                />
              ) : (
                <View style={styles.continueButtonContent}>
                  <Text
                    style={[
                      styles.continueButtonText,
                      {
                        color: isEmailValid ? colors.onPrimary : colors.fgMuted,
                      },
                    ]}
                  >
                    Continue
                  </Text>
                  <Feather
                    name="arrow-right"
                    size={18}
                    color={isEmailValid ? colors.onPrimary : colors.fgMuted}
                  />
                </View>
              )}
            </Pressable>

            {/* Continue as Guest Secondary Option */}
            <Pressable
              onPress={handleContinueAsGuest}
              disabled={isLoading}
              style={({ pressed }) => [
                styles.guestButton,
                pressed && { opacity: 0.65 },
              ]}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Continue as Guest"
            >
              <Text style={[styles.guestButtonText, { color: colors.fgMuted }]}>
                Continue as Guest
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Footer Legal Notice */}
        <View style={styles.footerContainer}>
          <Text style={[styles.legalText, { color: colors.fgMuted }]}>
            By continuing, you agree to our{" "}
            <Text
              style={[styles.legalLink, { color: colors.primary }]}
              onPress={() => router.push("/terms")}
            >
              Terms of Service
            </Text>{" "}
            and{" "}
            <Text
              style={[styles.legalLink, { color: colors.primary }]}
              onPress={() => router.push("/privacy")}
            >
              Privacy Policy
            </Text>
            .
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "space-between",
    paddingHorizontal: spacing[5],
  },
  centerSection: {
    flex: 1,
    justifyContent: "center",
    width: "100%",
    paddingBottom: spacing[5],
  },
  brandContainer: {
    alignItems: "center",
  },
  logoImage: {
    width: 80,
    height: 80,
    marginBottom: spacing[3],
  },
  mainTitle: {
    fontSize: fontSize["3xl"],
    fontWeight: fontWeight.bold,
    textAlign: "center",
    letterSpacing: -0.5,
    marginBottom: spacing[1],
  },
  subtitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    textAlign: "center",
    marginBottom: spacing[2],
    letterSpacing: 0.2,
  },
  description: {
    fontSize: fontSize.sm,
    textAlign: "center",
    lineHeight: 20,
    maxWidth: 290,
  },
  formContainer: {
    marginTop: spacing[5],
    width: "100%",
  },
  inputWrapper: {
    marginBottom: spacing[4],
  },
  inputLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: spacing[2],
  },
  textInputBox: {
    flexDirection: "row",
    alignItems: "center",
    height: 54,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    paddingHorizontal: spacing[4],
  },
  inputIcon: {
    marginRight: spacing[3],
  },
  textInput: {
    flex: 1,
    fontSize: fontSize.base,
    paddingVertical: 0,
  },
  clearBtn: {
    padding: spacing[1],
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2] + 2,
    marginBottom: spacing[4],
  },
  errorIcon: {
    marginRight: spacing[2],
  },
  errorText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    flex: 1,
    lineHeight: 16,
  },
  continueButton: {
    height: 52,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing[2],
  },
  continueButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
  },
  continueButtonText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    letterSpacing: 0.2,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing[1],
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  guestButton: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing[3],
    marginTop: spacing[3],
  },
  guestButtonText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    letterSpacing: 0.2,
  },
  footerContainer: {
    alignItems: "center",
    paddingHorizontal: spacing[3],
    marginTop: spacing[4],
  },
  legalText: {
    fontSize: fontSize.xs,
    textAlign: "center",
    lineHeight: 18,
  },
  legalLink: {
    fontWeight: fontWeight.semibold,
    textDecorationLine: "underline",
  },
});

