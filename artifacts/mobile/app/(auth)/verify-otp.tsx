import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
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
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useColors } from "@/hooks/useColors";
import { spacing, radius, fontSize, fontWeight } from "@/constants/tokens";
import { useAuth } from "@/context/AuthContext";
import { maskEmail, normalizeEmail } from "@/services/auth.service";
import { CornerGradients } from "@/components/auth/CornerGradients";
import { AnimatedOtpInput } from "@/components/auth/AnimatedOtpInput";
import { VerificationSuccessAnimation } from "@/components/auth/VerificationSuccessAnimation";
import { ResendCodeButton } from "@/components/auth/ResendCodeButton";

const OTP_LENGTH = 6;
const RESEND_COUNTDOWN_SECONDS = 60;

type VerificationState = "idle" | "typing" | "verifying" | "error" | "success";

export default function VerifyOtpScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const isDark = colors.isDark;
  const { verifyOTP, sendOTP } = useAuth();
  const params = useLocalSearchParams<{ email?: string }>();

  const rawEmail = params.email || "";
  const email = normalizeEmail(rawEmail);
  const maskedEmail = maskEmail(email);

  // Verification state machine
  const [verificationState, setVerificationState] = useState<VerificationState>("idle");
  const [otpCode, setOtpCode] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resendSuccessInfo, setResendSuccessInfo] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);
  const [countdown, setCountdown] = useState(RESEND_COUNTDOWN_SECONDS);
  const [reducedMotion, setReducedMotion] = useState(false);

  // Single-flight lock ref to prevent duplicate/race-condition submissions
  const isVerifyingRef = useRef(false);
  const isNewUserRef = useRef(false);
  const inputRef = useRef<TextInput | null>(null);

  // Tiles exit animation on success
  const tilesExitOpacity = useRef(new Animated.Value(1)).current;
  const tilesExitScale = useRef(new Animated.Value(1)).current;
  const tilesExitTranslateY = useRef(new Animated.Value(0)).current;

  // Check reduced motion setting
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => setReducedMotion(enabled))
      .catch(() => {});

    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (enabled) => setReducedMotion(enabled),
    );
    return () => {
      subscription.remove();
    };
  }, []);

  // Cooldown timer interval
  useEffect(() => {
    if (countdown <= 0) return;
    const interval = setInterval(() => {
      setCountdown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [countdown]);

  // Focus input automatically on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 280);
    return () => clearTimeout(timer);
  }, []);

  // Handle OTP digit changes
  const handleOtpChange = (newCode: string) => {
    setOtpCode(newCode);

    if (errorMessage || verificationState === "error") {
      setErrorMessage(null);
      setVerificationState("typing");
    } else if (verificationState === "idle" && newCode.length > 0) {
      setVerificationState("typing");
    }
  };

  // Verification submission handler
  const handleVerify = useCallback(
    async (codeToVerify: string) => {
      const cleaned = codeToVerify.trim();
      if (cleaned.length !== OTP_LENGTH || isVerifyingRef.current) return;

      Keyboard.dismiss();
      isVerifyingRef.current = true;
      setVerificationState("verifying");
      setErrorMessage(null);
      setResendSuccessInfo(null);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      try {
        const res = await verifyOTP(email, cleaned);

        if (!res.success) {
          isVerifyingRef.current = false;
          let safeError = res.error || "Invalid verification code. Please check and try again.";
          const lower = (res.error || "").toLowerCase();
          if (lower.includes("expired")) {
            safeError = "This code has expired. Request a new one.";
          } else if (lower.includes("invalid") || lower.includes("check")) {
            safeError = "Incorrect code. Please try again.";
          } else if (lower.includes("rate") || lower.includes("too many")) {
            safeError = "Too many attempts. Please try again later.";
          }

          setErrorMessage(safeError);
          setVerificationState("error");
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          // Auto-focus input so user can backspace or retype
          inputRef.current?.focus();
          return;
        }

        // Verification Succeeded!
        isNewUserRef.current = Boolean(res.isNewUser);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

        // Stage 1: Animate tiles exit
        if (reducedMotion) {
          setVerificationState("success");
        } else {
          Animated.parallel([
            Animated.timing(tilesExitOpacity, {
              toValue: 0,
              duration: 180,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
            Animated.timing(tilesExitScale, {
              toValue: 0.92,
              duration: 180,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
            Animated.timing(tilesExitTranslateY, {
              toValue: -10,
              duration: 180,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
          ]).start(() => {
            setVerificationState("success");
          });
        }
      } catch {
        isVerifyingRef.current = false;
        setErrorMessage("Network error occurred during verification. Please try again.");
        setVerificationState("error");
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        inputRef.current?.focus();
      }
    },
    [email, verifyOTP, reducedMotion, tilesExitOpacity, tilesExitScale, tilesExitTranslateY],
  );

  // Resend code handler
  const handleResend = async () => {
    if (countdown > 0 || isResending || verificationState === "verifying") return;

    setIsResending(true);
    setErrorMessage(null);
    setResendSuccessInfo(null);
    void Haptics.selectionAsync();

    try {
      const res = await sendOTP(email);
      if (!res.success) {
        setErrorMessage(res.error || "Failed to resend code. Please try again.");
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        return;
      }

      setResendSuccessInfo("New verification code sent.");
      setCountdown(RESEND_COUNTDOWN_SECONDS);
      setOtpCode("");
      setVerificationState("idle");
      inputRef.current?.focus();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      setErrorMessage("Network error sending new code. Please try again.");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setIsResending(false);
    }
  };

  // Navigates onward after celebratory success animation
  const handleAnimationComplete = useCallback(() => {
    router.replace({
      pathname: "/(auth)/auth-success",
      params: { isNewUser: isNewUserRef.current ? "true" : "false" },
    });
  }, []);

  const isVerifying = verificationState === "verifying";
  const isError = verificationState === "error";
  const isSuccess = verificationState === "success";

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.canvas }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* Decorative Iridescent Ambient Corner Gradients */}
      <CornerGradients isDark={isDark} />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top + spacing[2], 28),
            paddingBottom: Math.max(insets.bottom + spacing[4], 24),
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Navigation Header */}
        <View style={styles.navHeader}>
          {/* Circular Back Button (Top Left) */}
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={({ pressed }) => [
              styles.headerCircleBtn,
              {
                backgroundColor: isDark
                  ? "rgba(255, 255, 255, 0.06)"
                  : "rgba(0, 0, 0, 0.04)",
                borderColor: isDark
                  ? "rgba(255, 255, 255, 0.10)"
                  : "rgba(0, 0, 0, 0.08)",
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <Feather name="chevron-left" size={20} color={colors.fg} />
          </Pressable>

          {/* Change Email Action (Top Right) */}
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Change email address"
          >
            <Text style={[styles.changeEmailText, { color: colors.primary }]}>
              Change email
            </Text>
          </Pressable>
        </View>

        {/* Centered Main Verification Section */}
        <View style={styles.centerSection}>
          {/* Heading & Supporting Description */}
          <View style={styles.headerArea}>
            <Text style={[styles.mainHeading, { color: colors.fg }]}>
              Verify your email
            </Text>
            <Text style={[styles.subtitle, { color: colors.fgMuted }]}>
              Enter the verification code we sent to
            </Text>
            <Text style={[styles.emailBadgeText, { color: colors.fg }]}>
              {maskedEmail || email}
            </Text>
          </View>

          {/* Interactive OTP Area: Tiles or Success Animation */}
          <View style={styles.otpSection}>
            {isSuccess ? (
              <VerificationSuccessAnimation
                primaryColor={colors.primary}
                onPrimaryColor={colors.onPrimary}
                fgColor={colors.fg}
                fgMutedColor={colors.fgMuted}
                onAnimationComplete={handleAnimationComplete}
                reducedMotion={reducedMotion}
              />
            ) : (
              <Animated.View
                style={{
                  opacity: tilesExitOpacity,
                  transform: [
                    { scale: tilesExitScale },
                    { translateY: tilesExitTranslateY },
                  ],
                }}
              >
                <AnimatedOtpInput
                  value={otpCode}
                  onChange={handleOtpChange}
                  length={OTP_LENGTH}
                  isVerifying={isVerifying}
                  isError={isError}
                  isDark={isDark}
                  primaryColor={colors.primary}
                  errorColor={colors.error}
                  fgColor={colors.fg}
                  onComplete={handleVerify}
                  reducedMotion={reducedMotion}
                  inputRef={inputRef}
                />
              </Animated.View>
            )}

            {/* Verifying Status Indicator (Subtle, No Vertical UI Jump) */}
            {isVerifying ? (
              <View style={styles.verifyingContainer}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={[styles.verifyingText, { color: colors.fgMuted }]}>
                  Verifying your code…
                </Text>
              </View>
            ) : null}

            {/* Invalid OTP Feedback Message */}
            {errorMessage ? (
              <View
                style={[
                  styles.feedbackBanner,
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
                  style={styles.feedbackIcon}
                />
                <Text style={[styles.feedbackText, { color: colors.error }]}>
                  {errorMessage}
                </Text>
              </View>
            ) : null}

            {/* Resend Confirmation Banner */}
            {resendSuccessInfo ? (
              <View
                style={[
                  styles.feedbackBanner,
                  {
                    backgroundColor: isDark
                      ? "rgba(124, 255, 102, 0.12)"
                      : "rgba(18, 183, 106, 0.08)",
                    borderColor: isDark
                      ? "rgba(124, 255, 102, 0.28)"
                      : "rgba(18, 183, 106, 0.20)",
                  },
                ]}
              >
                <Feather
                  name="check-circle"
                  size={16}
                  color={colors.success}
                  style={styles.feedbackIcon}
                />
                <Text style={[styles.feedbackText, { color: colors.success }]}>
                  {resendSuccessInfo}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Resend Code Section */}
          {!isSuccess ? (
            <ResendCodeButton
              countdown={countdown}
              isResending={isResending}
              disabled={isVerifying}
              primaryColor={colors.primary}
              fgColor={colors.fg}
              fgMutedColor={colors.fgMuted}
              onResend={handleResend}
            />
          ) : null}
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
  navHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing[4],
    minHeight: 44,
  },
  headerCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  changeEmailText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
  },
  centerSection: {
    flex: 1,
    justifyContent: "center",
    width: "100%",
    paddingBottom: spacing[6],
    maxWidth: 420,
    alignSelf: "center",
  },
  headerArea: {
    alignItems: "center",
    marginBottom: spacing[6],
  },
  mainHeading: {
    fontSize: 28,
    fontWeight: fontWeight.bold,
    textAlign: "center",
    letterSpacing: -0.5,
    marginBottom: spacing[2],
  },
  subtitle: {
    fontSize: fontSize.sm,
    textAlign: "center",
    lineHeight: 20,
  },
  emailBadgeText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    marginTop: spacing[1],
    letterSpacing: 0.2,
  },
  otpSection: {
    width: "100%",
    marginBottom: spacing[2],
    minHeight: 120,
    justifyContent: "center",
  },
  verifyingContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing[4],
    gap: spacing[2],
  },
  verifyingText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
  },
  feedbackBanner: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2] + 2,
    marginTop: spacing[4],
  },
  feedbackIcon: {
    marginRight: spacing[2],
  },
  feedbackText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    flex: 1,
    lineHeight: 16,
  },
});
