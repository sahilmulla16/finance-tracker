import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  ImageBackground,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { useColors } from "@/hooks/useColors";
import { fontSize, fontWeight, radius, spacing } from "@/constants/tokens";
import { useAuth } from "@/context/AuthContext";
import { useFinance } from "@/context/FinanceContext";
import { isValidEmail, normalizeEmail } from "@/services/auth.service";
import { AnimatedOnboardingHeadline } from "@/components/onboarding/AnimatedOnboardingHeadline";
import { GoogleLogoIcon } from "@/components/auth/GoogleLogoIcon";

type AuthEntryStep = "entry" | "email";

const AUTH_BG_IMAGE = require("@/assets/images/auth-bg.jpg");
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const colors = useColors();
  const isDark = colors.isDark;
  const reducedMotion = Boolean(useReducedMotion());

  const { sendOTP, signInWithGoogle, continueAsGuest } = useAuth();
  const { onboardingState } = useFinance();

  const [authStep, setAuthStep] = useState<AuthEntryStep>("entry");
  const [email, setEmail] = useState("");
  const [isEmailLoading, setIsEmailLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const isSubmittingRef = useRef(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isEmailFocused, setIsEmailFocused] = useState(false);
  const [entranceActive, setEntranceActive] = useState(false);

  const isCompactScreen = windowHeight < 700;
  const heroMinHeight = isCompactScreen ? 185 : Math.min(Math.max(windowHeight * 0.28, 210), 270);
  const isBusy = isEmailLoading || isGoogleLoading;
  const normalized = normalizeEmail(email);
  const isEmailValid = isValidEmail(normalized);

  // Restrained entrance animations (wordmark fade, subtitle fade, staggered buttons)
  const wordmarkOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const subtitleOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const googleOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const googleTranslateY = useSharedValue(reducedMotion ? 0 : 12);
  const secondaryOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const secondaryTranslateY = useSharedValue(reducedMotion ? 0 : 12);

  useEffect(() => {
    if (reducedMotion) {
      wordmarkOpacity.set(1);
      subtitleOpacity.set(1);
      googleOpacity.set(1);
      googleTranslateY.set(0);
      secondaryOpacity.set(1);
      secondaryTranslateY.set(0);
      setEntranceActive(true);
      return;
    }

    wordmarkOpacity.set(withTiming(1, { duration: 320, easing: EASE_OUT }));
    subtitleOpacity.set(withDelay(180, withTiming(1, { duration: 360, easing: EASE_OUT })));
    googleOpacity.set(withDelay(220, withTiming(1, { duration: 380, easing: EASE_OUT })));
    googleTranslateY.set(withDelay(220, withTiming(0, { duration: 400, easing: EASE_OUT })));
    secondaryOpacity.set(withDelay(300, withTiming(1, { duration: 380, easing: EASE_OUT })));
    secondaryTranslateY.set(withDelay(300, withTiming(0, { duration: 400, easing: EASE_OUT })));
    setEntranceActive(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion]);

  // Android hardware back in Email mode returns cleanly to Entry mode
  useEffect(() => {
    if (authStep !== "email") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (isBusy) return true;
      setErrorMessage(null);
      setAuthStep("entry");
      return true;
    });
    return () => sub.remove();
  }, [authStep, isBusy]);

  const wordmarkAnimStyle = useAnimatedStyle(() => ({
    opacity: wordmarkOpacity.value,
  }));

  const subtitleAnimStyle = useAnimatedStyle(() => ({
    opacity: subtitleOpacity.value,
  }));

  const googleAnimStyle = useAnimatedStyle(() => ({
    opacity: googleOpacity.value,
    transform: [{ translateY: googleTranslateY.value }],
  }));

  const secondaryAnimStyle = useAnimatedStyle(() => ({
    opacity: secondaryOpacity.value,
    transform: [{ translateY: secondaryTranslateY.value }],
  }));

  const handleGoogleSignIn = useCallback(async () => {
    if (isSubmittingRef.current || isBusy) return;

    Keyboard.dismiss();
    isSubmittingRef.current = true;
    setErrorMessage(null);
    setIsGoogleLoading(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    try {
      const res = await signInWithGoogle();

      if (res.cancelled) {
        return;
      }

      if (!res.success || !res.session) {
        setErrorMessage(
          res.error || "Unable to sign in with Google. Please try again or use Email.",
        );
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        return;
      }

      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      const shouldOnboard = Boolean(res.isNewUser || !onboardingState.completed);
      router.replace({
        pathname: "/(auth)/auth-success",
        params: {
          provider: "google",
          isNewUser: shouldOnboard ? "true" : "false",
        },
      });
    } catch {
      setErrorMessage("A network error occurred. Please try again or use Email.");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      isSubmittingRef.current = false;
      setIsGoogleLoading(false);
    }
  }, [isBusy, onboardingState.completed, signInWithGoogle]);

  const handleContinueAsGuest = useCallback(async () => {
    if (isSubmittingRef.current || isBusy) return;
    Keyboard.dismiss();
    void Haptics.selectionAsync();
    await continueAsGuest();
    router.replace({
      pathname: "/(auth)/auth-success",
      params: { isGuest: "true" },
    });
  }, [continueAsGuest, isBusy]);

  const handleSendEmailOtp = useCallback(async () => {
    if (!isEmailValid || isSubmittingRef.current || isBusy) return;

    Keyboard.dismiss();
    isSubmittingRef.current = true;
    setErrorMessage(null);
    setIsEmailLoading(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    try {
      const res = await sendOTP(normalized);
      if (!res.success) {
        setErrorMessage(
          res.error || "Failed to send verification code. Please try again.",
        );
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
      isSubmittingRef.current = false;
      setIsEmailLoading(false);
    }
  }, [isBusy, isEmailValid, normalized, sendOTP]);

  const openEmailMode = useCallback(() => {
    if (isBusy) return;
    void Haptics.selectionAsync();
    setErrorMessage(null);
    setAuthStep("email");
  }, [isBusy]);

  const backToEntryMode = useCallback(() => {
    if (isBusy) return;
    Keyboard.dismiss();
    void Haptics.selectionAsync();
    setErrorMessage(null);
    setAuthStep("entry");
  }, [isBusy]);

  const showBackButton = authStep === "email" || router.canGoBack();
  const primaryTextColor = isDark ? colors.fg : "#111C16";
  const secondaryTextColor = isDark ? colors.fgMuted : "#4B5E53";
  const subtleTextColor = isDark ? colors.fgSubtle : "#5F7267";
  const clarityColor = isDark ? colors.primary : "#0D5C36";

  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      {/* Static high-resolution background illustration with embedded Zeno mascot */}
      {authStep === "entry" ? (
        <ImageBackground
          source={AUTH_BG_IMAGE}
          resizeMode="cover"
          style={StyleSheet.absoluteFill}
        >
          {isDark ? (
            <View
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: "rgba(9, 13, 11, 0.72)" },
              ]}
            />
          ) : null}
        </ImageBackground>
      ) : null}

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        enabled={authStep === "email"}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: Math.max(insets.top + spacing[2], 20),
              paddingBottom: Math.max(insets.bottom + spacing[3], 18),
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* ─── UPPER SECTION: Back Button, Brand Wordmark & Headline ─── */}
          <View style={styles.upperSection}>
            <View style={styles.topBar}>
              {showBackButton ? (
                <Pressable
                  onPress={authStep === "email" ? backToEntryMode : () => router.back()}
                  style={({ pressed }) => [
                    styles.backButton,
                    {
                      backgroundColor: isDark
                        ? "rgba(255,255,255,0.08)"
                        : "rgba(220, 238, 224, 0.75)",
                      opacity: pressed ? 0.65 : 1,
                    },
                  ]}
                  hitSlop={12}
                  accessibilityRole="button"
                  accessibilityLabel="Go back"
                >
                  <Feather name="arrow-left" size={18} color={primaryTextColor} />
                </Pressable>
              ) : (
                <View style={styles.backPlaceholder} />
              )}

              <Animated.View style={[styles.wordmarkCenter, wordmarkAnimStyle]}>
                <Text style={[styles.wordmark, { color: primaryTextColor }]}>
                  zeno
                  <Text style={{ color: isDark ? colors.primary : "#22A05B" }}>.</Text>
                </Text>
              </Animated.View>

              <View style={styles.backPlaceholder} />
            </View>

            {authStep === "entry" ? (
              <View style={styles.copyBlock}>
                <AnimatedOnboardingHeadline
                  screenId="auth-entry-headline"
                  text={"Your money.\nYour clarity."}
                  highlightedWords={["clarity."]}
                  highlightColor={clarityColor}
                  style={[styles.entryHeadline, { color: primaryTextColor }]}
                  active={entranceActive || reducedMotion}
                  wordDuration={240}
                  wordStagger={70}
                />
                <Animated.Text
                  style={[
                    styles.entrySubtitle,
                    { color: secondaryTextColor },
                    subtitleAnimStyle,
                  ]}
                >
                  A smarter way to understand your money.
                </Animated.Text>
              </View>
            ) : null}
          </View>

          {/* ─── MIDDLE SECTION: Open window over the background mascot illustration ─── */}
          {authStep === "entry" ? (
            <View style={[styles.mascotWindow, { minHeight: heroMinHeight }]} />
          ) : null}

          {/* ─── LOWER SECTION: Authentication Actions & Legal Footer ─── */}
          <View style={styles.lowerSection}>
            {authStep === "entry" ? (
              <>
                {errorMessage ? (
                  <View
                    style={[
                      styles.errorBanner,
                      {
                        backgroundColor: isDark
                          ? "rgba(255, 107, 107, 0.14)"
                          : "rgba(239, 68, 68, 0.10)",
                        borderColor: isDark
                          ? "rgba(255, 107, 107, 0.30)"
                          : "rgba(239, 68, 68, 0.24)",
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

                {/* Primary CTA: Google Sign-In */}
                <Animated.View style={googleAnimStyle}>
                  <Pressable
                    onPress={handleGoogleSignIn}
                    disabled={isBusy}
                    accessibilityRole="button"
                    accessibilityLabel="Continue with Google"
                    accessibilityState={{ disabled: isBusy, busy: isGoogleLoading }}
                    style={({ pressed }) => [
                      styles.googleButton,
                      {
                        backgroundColor: isDark ? "#F5F7F3" : "#0D3B1E",
                        borderColor: isDark ? "rgba(255,255,255,0.16)" : "#0A3018",
                        opacity: isBusy && !isGoogleLoading ? 0.6 : 1,
                        transform: [{ scale: pressed && !isBusy ? 0.97 : 1 }],
                      },
                    ]}
                  >
                    {isGoogleLoading ? (
                      <ActivityIndicator
                        size="small"
                        color={isDark ? "#111827" : "#FFFFFF"}
                      />
                    ) : (
                      <View style={styles.buttonInnerRow}>
                        <GoogleLogoIcon size={20} />
                        <Text
                          style={[
                            styles.googleButtonText,
                            { color: isDark ? "#111827" : "#FFFFFF" },
                          ]}
                        >
                          Continue with Google
                        </Text>
                      </View>
                    )}
                  </Pressable>
                </Animated.View>

                {/* Secondary Actions: Divider, Email CTA, Guest Link */}
                <Animated.View style={[styles.secondaryStack, secondaryAnimStyle]}>
                  <View style={styles.dividerRow}>
                    <View
                      style={[
                        styles.dividerLine,
                        {
                          backgroundColor: isDark
                            ? "rgba(255,255,255,0.12)"
                            : "rgba(17, 28, 22, 0.10)",
                        },
                      ]}
                    />
                    <Text style={[styles.dividerText, { color: subtleTextColor }]}>
                      or
                    </Text>
                    <View
                      style={[
                        styles.dividerLine,
                        {
                          backgroundColor: isDark
                            ? "rgba(255,255,255,0.12)"
                            : "rgba(17, 28, 22, 0.10)",
                        },
                      ]}
                    />
                  </View>

                  <Pressable
                    onPress={openEmailMode}
                    disabled={isBusy}
                    accessibilityRole="button"
                    accessibilityLabel="Continue with Email"
                    style={({ pressed }) => [
                      styles.emailSecondaryButton,
                      {
                        backgroundColor: isDark
                          ? "rgba(20, 23, 21, 0.88)"
                          : "rgba(255, 255, 255, 0.92)",
                        borderColor: isDark
                          ? "rgba(255,255,255,0.16)"
                          : "rgba(17, 28, 22, 0.14)",
                        opacity: isBusy ? 0.55 : 1,
                        transform: [{ scale: pressed && !isBusy ? 0.97 : 1 }],
                      },
                    ]}
                  >
                    <View style={styles.buttonInnerRow}>
                      <Feather name="mail" size={18} color={primaryTextColor} />
                      <Text
                        style={[
                          styles.emailSecondaryText,
                          { color: primaryTextColor },
                        ]}
                      >
                        Continue with Email
                      </Text>
                    </View>
                  </Pressable>

                  <Pressable
                    onPress={handleContinueAsGuest}
                    disabled={isBusy}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel="Continue as Guest"
                    style={({ pressed }) => [
                      styles.guestButton,
                      pressed && { opacity: 0.6 },
                    ]}
                  >
                    <View style={styles.guestRow}>
                      <Text
                        style={[styles.guestButtonText, { color: secondaryTextColor }]}
                      >
                        Continue as Guest
                      </Text>
                      <Feather
                        name="chevron-right"
                        size={14}
                        color={primaryTextColor}
                      />
                    </View>
                  </Pressable>
                </Animated.View>
              </>
            ) : (
              /* ─── EMAIL OTP ENTRY MODE ─── */
              <View style={styles.emailModeContainer}>
                <View style={styles.emailHeaderBlock}>
                  <Text style={[styles.emailModeTitle, { color: colors.fg }]}>
                    Continue with Email
                  </Text>
                  <Text style={[styles.emailModeSubtitle, { color: colors.fgMuted }]}>
                    We'll send a 6-digit verification code to sign in or create your account.
                  </Text>
                </View>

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
                          : isEmailFocused
                            ? colors.primary
                            : isDark
                              ? "#232825"
                              : "#DDE3DE",
                      },
                    ]}
                  >
                    <Feather
                      name="mail"
                      size={18}
                      color={isEmailFocused ? colors.primary : colors.fgMuted}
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
                      onFocus={() => setIsEmailFocused(true)}
                      onBlur={() => setIsEmailFocused(false)}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="email"
                      autoFocus
                      returnKeyType="done"
                      onSubmitEditing={handleSendEmailOtp}
                      editable={!isEmailLoading}
                    />
                    {email.length > 0 ? (
                      <Pressable
                        onPress={() => setEmail("")}
                        hitSlop={8}
                        style={styles.clearBtn}
                        accessibilityRole="button"
                        accessibilityLabel="Clear email input"
                      >
                        <Feather name="x-circle" size={16} color={colors.fgMuted} />
                      </Pressable>
                    ) : null}
                  </View>
                </View>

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

                <Pressable
                  onPress={handleSendEmailOtp}
                  disabled={!isEmailValid || isEmailLoading}
                  accessibilityRole="button"
                  accessibilityLabel="Continue to verify email"
                  accessibilityState={{ disabled: !isEmailValid || isEmailLoading }}
                  style={({ pressed }) => [
                    styles.continueButton,
                    {
                      backgroundColor:
                        isEmailValid && !isEmailLoading
                          ? colors.primary
                          : isDark
                            ? "#1C201E"
                            : "#E2E8E0",
                      opacity: !isEmailValid || isEmailLoading ? 0.6 : 1,
                      transform: [
                        { scale: pressed && isEmailValid && !isEmailLoading ? 0.97 : 1 },
                      ],
                    },
                  ]}
                >
                  {isEmailLoading ? (
                    <ActivityIndicator
                      size="small"
                      color={isEmailValid ? colors.onPrimary : colors.fgMuted}
                    />
                  ) : (
                    <View style={styles.buttonInnerRow}>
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

                <Pressable
                  onPress={backToEntryMode}
                  disabled={isEmailLoading}
                  hitSlop={10}
                  style={({ pressed }) => [
                    styles.guestButton,
                    pressed && { opacity: 0.6 },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Back to sign-in options"
                >
                  <Text style={[styles.guestButtonText, { color: colors.fgMuted }]}>
                    Back to sign-in options
                  </Text>
                </Pressable>
              </View>
            )}

            {/* ─── FOOTER: Privacy Reassurance & Legal Links ─── */}
            <View style={styles.footerContainer}>
              <View style={styles.privacyReassuranceRow}>
                <Feather
                  name="shield"
                  size={13}
                  color={isDark ? colors.primary : "#22A05B"}
                />
                <Text style={[styles.privacyReassuranceText, { color: subtleTextColor }]}>
                  Your financial data stays yours.
                </Text>
              </View>

              <Text style={[styles.legalText, { color: subtleTextColor }]}>
                By continuing, you agree to our{" "}
                <Text
                  style={[styles.legalLink, { color: primaryTextColor }]}
                  onPress={() => router.push("/terms")}
                >
                  Terms of Service
                </Text>{" "}
                and{" "}
                <Text
                  style={[styles.legalLink, { color: primaryTextColor }]}
                  onPress={() => router.push("/privacy")}
                >
                  Privacy Policy
                </Text>
                .
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "space-between",
    paddingHorizontal: spacing[6],
  },
  upperSection: {
    gap: spacing[3],
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 40,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  backPlaceholder: {
    width: 38,
    height: 38,
  },
  wordmarkCenter: {
    alignItems: "center",
    justifyContent: "center",
  },
  wordmark: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: fontWeight.bold,
    letterSpacing: -1.1,
  },
  copyBlock: {
    alignItems: "center",
    gap: spacing[2],
    marginTop: spacing[1],
  },
  entryHeadline: {
    fontSize: 30,
    lineHeight: 35,
    fontWeight: fontWeight.bold,
    letterSpacing: -0.7,
    textAlign: "center",
  },
  entrySubtitle: {
    fontSize: fontSize.base,
    lineHeight: 21,
    textAlign: "center",
  },
  mascotWindow: {
    flex: 1,
  },
  lowerSection: {
    gap: spacing[3],
  },
  secondaryStack: {
    gap: spacing[2] + 2,
  },
  googleButton: {
    height: 54,
    borderRadius: radius.full,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing[4],
  },
  buttonInnerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[3],
  },
  googleButtonText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    letterSpacing: -0.1,
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    paddingHorizontal: spacing[2],
    marginVertical: 2,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  emailSecondaryButton: {
    height: 54,
    borderRadius: radius.full,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing[4],
  },
  emailSecondaryText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    letterSpacing: -0.1,
  },
  guestButton: {
    alignSelf: "center",
    paddingVertical: spacing[1] + 2,
    paddingHorizontal: spacing[3],
    minHeight: 36,
    justifyContent: "center",
  },
  guestRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  guestButtonText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
  },
  emailModeContainer: {
    flex: 1,
    justifyContent: "center",
    gap: spacing[4],
    paddingVertical: spacing[4],
  },
  emailHeaderBlock: {
    gap: spacing[1],
  },
  emailModeTitle: {
    fontSize: fontSize["2xl"],
    fontWeight: fontWeight.bold,
    letterSpacing: -0.5,
  },
  emailModeSubtitle: {
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  inputWrapper: {
    gap: spacing[2],
  },
  inputLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    letterSpacing: 0.3,
  },
  textInputBox: {
    height: 54,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1.5,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing[4],
  },
  inputIcon: {
    marginRight: spacing[3],
  },
  textInput: {
    flex: 1,
    fontSize: fontSize.base,
    height: "100%",
  },
  clearBtn: {
    padding: spacing[1],
  },
  continueButton: {
    height: 54,
    borderRadius: radius.full,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  continueButtonText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: "continuous",
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2] + 2,
  },
  errorIcon: {
    flexShrink: 0,
  },
  errorText: {
    flex: 1,
    fontSize: fontSize.xs,
    lineHeight: 17,
    fontWeight: fontWeight.medium,
  },
  footerContainer: {
    alignItems: "center",
    gap: spacing[1] + 2,
    paddingTop: spacing[1],
  },
  privacyReassuranceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[1] + 2,
  },
  privacyReassuranceText: {
    fontSize: 12,
    fontWeight: fontWeight.medium,
  },
  legalText: {
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
  },
  legalLink: {
    fontWeight: fontWeight.medium,
    textDecorationLine: "underline",
  },
});
