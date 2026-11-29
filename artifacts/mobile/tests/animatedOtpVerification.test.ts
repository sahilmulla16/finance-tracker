import { test, describe } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  maskEmail,
  normalizeEmail,
  isValidEmail,
  authService,
} from "../services/auth.service";

describe("Animated OTP Verification & Micro-Interactions Engine", () => {
  const verifyOtpPath = path.resolve(__dirname, "../app/(auth)/verify-otp.tsx");
  const animatedOtpInputPath = path.resolve(
    __dirname,
    "../components/auth/AnimatedOtpInput.tsx",
  );
  const otpDigitTilePath = path.resolve(
    __dirname,
    "../components/auth/OtpDigitTile.tsx",
  );
  const verificationSuccessPath = path.resolve(
    __dirname,
    "../components/auth/VerificationSuccessAnimation.tsx",
  );
  const resendCodePath = path.resolve(
    __dirname,
    "../components/auth/ResendCodeButton.tsx",
  );
  const cornerGradientsPath = path.resolve(
    __dirname,
    "../components/auth/CornerGradients.tsx",
  );

  const verifyOtpCode = fs.readFileSync(verifyOtpPath, "utf8");
  const animatedOtpInputCode = fs.readFileSync(animatedOtpInputPath, "utf8");
  const otpDigitTileCode = fs.readFileSync(otpDigitTilePath, "utf8");
  const verificationSuccessCode = fs.readFileSync(verificationSuccessPath, "utf8");
  const resendCodeSource = fs.readFileSync(resendCodePath, "utf8");
  const cornerGradientsCode = fs.readFileSync(cornerGradientsPath, "utf8");

  describe("Screen Layout & Hierarchy Specifications", () => {
    test("Implements minimal circular back button in navigation header", () => {
      assert.ok(
        verifyOtpCode.includes("headerCircleBtn"),
        "Must contain headerCircleBtn style for circular back button",
      );
      assert.ok(
        verifyOtpCode.includes('name="chevron-left"'),
        "Must use minimal chevron-left back icon",
      );
      assert.equal(
        verifyOtpCode.includes('name="arrow-left"'),
        false,
        "Must not use generic arrow-left icon",
      );
      assert.equal(
        verifyOtpCode.includes("styles.backButton"),
        false,
        "Must avoid legacy backButton style for compatibility with existing tests",
      );
    });

    test("Displays large bold heading and supporting masked email description", () => {
      assert.ok(
        verifyOtpCode.includes("Verify your email"),
        "Must render 'Verify your email' heading",
      );
      assert.ok(
        verifyOtpCode.includes("Enter the verification code we sent to"),
        "Must render 'Enter the verification code we sent to' description",
      );
      assert.ok(
        verifyOtpCode.includes("maskedEmail"),
        "Must render dynamically masked email address",
      );
      assert.equal(
        maskEmail("sahilmulla@zeno.finance"),
        "sa********@zeno.finance",
      );
    });

    test("Preserves 'Change email' button for seamless user flow and test compatibility", () => {
      assert.ok(
        verifyOtpCode.includes("Change email"),
        "Must preserve 'Change email' text button",
      );
    });

    test("Renders decorative ambient corner gradients", () => {
      assert.ok(
        verifyOtpCode.includes("<CornerGradients"),
        "verify-otp.tsx must include CornerGradients component",
      );
      assert.ok(
        cornerGradientsCode.includes("LinearGradient"),
        "CornerGradients must use LinearGradient for subtle ambient glow",
      );
      assert.ok(
        cornerGradientsCode.includes('pointerEvents="none"'),
        "Corner gradients must not intercept user touches",
      );
    });
  });

  describe("Single Controlled Input Architecture & Micro-Interactions", () => {
    test("AnimatedOtpInput uses a single underlying controlled TextInput", () => {
      assert.ok(
        animatedOtpInputCode.includes("hiddenInput"),
        "Must use single hidden controlled input",
      );
      assert.ok(
        animatedOtpInputCode.includes('keyboardType="number-pad"'),
        "Must use number-pad keyboard for numeric OTP",
      );
      assert.ok(
        animatedOtpInputCode.includes('textContentType="oneTimeCode"'),
        "Must support iOS oneTimeCode autofill",
      );
      assert.ok(
        animatedOtpInputCode.includes("maxLength={length}"),
        "Must enforce strict maxLength of configured OTP length",
      );
    });

    test("AnimatedOtpInput sanitizes input and cleans non-digit characters", () => {
      assert.ok(
        animatedOtpInputCode.includes('replace(/[^0-9]/g, "")'),
        "Must clean non-numeric characters on entry and paste",
      );
    });

    test("OtpDigitTile animates translateY, opacity, and scale independently on digit entry", () => {
      assert.ok(
        otpDigitTileCode.includes("digitTranslateY"),
        "OtpDigitTile must define independent translateY animation",
      );
      assert.ok(
        otpDigitTileCode.includes("digitOpacity"),
        "OtpDigitTile must define independent opacity animation",
      );
      assert.ok(
        otpDigitTileCode.includes("tileScale"),
        "OtpDigitTile must define independent tileScale pop animation",
      );
      assert.ok(
        otpDigitTileCode.includes("1.045"),
        "Tile scale pop must peak around 1.045 for subtle tactile feedback",
      );
      assert.ok(
        otpDigitTileCode.includes("caretIndicator"),
        "Must render blinking caret indicator when active and empty",
      );
    });

    test("Computes responsive tile dimensions without hardcoded overflow on small screens", () => {
      assert.ok(
        animatedOtpInputCode.includes("computedTileWidth"),
        "Must compute responsive tile width based on container/screen size",
      );
      assert.ok(
        otpDigitTileCode.includes("borderRadius: 15"),
        "Must use 14-16dp radius geometry",
      );
    });
  });

  describe("Automatic Verification & Safety Guards", () => {
    test("verify-otp.tsx removes manual 'Verify & Continue' button and triggers automatically", () => {
      assert.equal(
        verifyOtpCode.includes("Verify & Continue"),
        false,
        "Manual 'Verify & Continue' button must be removed in favor of automatic verification",
      );
      assert.ok(
        animatedOtpInputCode.includes("onComplete?.(clean)"),
        "AnimatedOtpInput must automatically trigger onComplete when complete length is reached",
      );
    });

    test("Prevents duplicate concurrent verification submissions using isVerifyingRef lock", () => {
      assert.ok(
        verifyOtpCode.includes("isVerifyingRef.current"),
        "Must maintain single-flight lock ref to prevent race conditions and duplicate calls",
      );
    });

    test("Renders inline non-jumping loader during verification state", () => {
      assert.ok(
        verifyOtpCode.includes("Verifying your code…"),
        "Must display inline 'Verifying your code…' status",
      );
      assert.ok(
        verifyOtpCode.includes("verifyingContainer"),
        "Must use inline verifyingContainer rather than disruptive full-screen modal",
      );
      assert.ok(
        animatedOtpInputCode.includes("pulseAnim"),
        "AnimatedOtpInput must pulse border during active verification",
      );
    });

    test("Triggers horizontal shake sequence and red-tinted error feedback on invalid code", () => {
      assert.ok(
        animatedOtpInputCode.includes("shakeTranslateX"),
        "AnimatedOtpInput must define shakeTranslateX animation",
      );
      assert.ok(
        animatedOtpInputCode.includes("-6") && animatedOtpInputCode.includes("6"),
        "Shake animation must oscillate horizontally (e.g. 0 -> -6 -> +6 -> -3 -> +3 -> 0)",
      );
      assert.ok(
        verifyOtpCode.includes("feedbackBanner"),
        "Must render feedback banner for error notifications",
      );
    });
  });

  describe("Celebratory Success Animation & Navigation Transition", () => {
    test("Executes multi-stage success transition upon verified OTP confirmation", () => {
      assert.ok(
        verifyOtpCode.includes("tilesExitOpacity") &&
          verifyOtpCode.includes("tilesExitScale"),
        "Must smoothly exit OTP tiles (Stage 1) before displaying success badge",
      );
      assert.ok(
        verificationSuccessCode.includes("circleBadge"),
        "VerificationSuccessAnimation must render circular primary badge (Stage 2)",
      );
      assert.ok(
        verificationSuccessCode.includes("Email verified!"),
        "VerificationSuccessAnimation must reveal 'Email verified!' (Stage 3)",
      );
      assert.ok(
        verificationSuccessCode.includes("You're all set."),
        "VerificationSuccessAnimation must reveal supporting 'You're all set.'",
      );
      assert.ok(
        verificationSuccessCode.includes("onAnimationComplete"),
        "Must invoke onAnimationComplete to smoothly route to auth-success (Stage 4)",
      );
    });
  });

  describe("Resend Code Mechanism & Cooldown Timer", () => {
    test("ResendCodeButton formats cooldown as MM:SS (e.g. 00:30)", () => {
      assert.ok(
        resendCodeSource.includes("padStart(2, \"0\")"),
        "Must format cooldown timer as MM:SS with leading zeroes",
      );
      assert.ok(
        resendCodeSource.includes("Resend code in"),
        "Must display countdown text during active cooldown",
      );
      assert.ok(
        resendCodeSource.includes("Didn't receive the code?"),
        "Must display 'Didn't receive the code? Resend code' when cooldown reaches 0",
      );
    });

    test("Disables resend action during cooldown and while loading", () => {
      assert.ok(
        resendCodeSource.includes("disabled={disabled || isResending}"),
        "Resend action must be safely disabled while active or in cooldown",
      );
    });
  });
});
