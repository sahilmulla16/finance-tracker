import { test, describe } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  LIMITED_OFFER_CONFIG,
  subscriptionService,
} from "../services/subscriptionService";

describe("Zeno+ Limited-Time Offer Paywall Replica Suite", () => {
  describe("Offer Configuration & Discount Economics", () => {
    test("Calculates exact 75% discount from ₹3,999 regular to ₹999 offer price", () => {
      const { regularPrice, offerPrice, discountPercentage, formattedRegularPrice, formattedOfferPrice } =
        LIMITED_OFFER_CONFIG;

      assert.equal(regularPrice, 3999, "Regular annual price must be ₹3,999");
      assert.equal(offerPrice, 999, "Offer annual price must be ₹999");
      assert.equal(formattedRegularPrice, "₹3,999");
      assert.equal(formattedOfferPrice, "₹999");

      // Verify mathematical discount
      const calculatedDiscount = Math.round(
        ((regularPrice - offerPrice) / regularPrice) * 100
      );
      assert.equal(
        calculatedDiscount,
        75,
        "Discount must calculate to exactly 75%"
      );
      assert.equal(
        discountPercentage,
        75,
        "Configured discountPercentage must be 75"
      );
    });

    test("Persists offer expiry timestamp and accurately computes remaining time", async () => {
      const expiry = await subscriptionService.resetExpiryForTesting(24);
      assert.ok(expiry > Date.now(), "Expiry timestamp must be in the future");

      const remaining = await subscriptionService.getRemainingSeconds(24);
      assert.ok(remaining > 86000 && remaining <= 86400, "Remaining seconds must be ~24h");
    });

    test("Completes annual subscription purchase and persists entitlement", async () => {
      const result = await subscriptionService.purchaseAnnualOffer(LIMITED_OFFER_CONFIG);
      assert.equal(result.success, true, "Purchase must succeed");
      assert.ok(result.state, "Subscription state must be returned");
      assert.equal(result.state?.isActive, true, "State must be active");
      assert.equal(result.state?.tier, "premium", "Tier must be premium");
      assert.equal(result.state?.purchasePrice, 999);
      assert.equal(result.state?.originalPrice, 3999);

      const activeState = await subscriptionService.getSubscriptionState();
      assert.equal(activeState?.isActive, true);
    });

    test("Restores active Zeno+ annual subscription", async () => {
      const restoreResult = await subscriptionService.restorePurchases();
      assert.equal(restoreResult.success, true);
      assert.equal(restoreResult.restored, true);
      assert.ok(restoreResult.message.includes("restored"));
    });
  });

  describe("UI Visual Replication & Component Architecture", () => {
    test("offer.tsx implements the pure black background, particles, and vignette", () => {
      const code = fs.readFileSync(
        path.resolve(__dirname, "../app/offer.tsx"),
        "utf8"
      );

      assert.ok(
        code.includes("LinearGradient"),
        "Must use LinearGradient for dark charcoal to pure black backdrop"
      );
      assert.ok(
        code.includes("#000000"),
        "Must use pitch black background"
      );
      assert.ok(
        code.includes("STAR_PARTICLES"),
        "Must render scattered star/particle field matching the reference"
      );
      assert.ok(
        code.includes("closeBtn"),
        "Must include dismiss/close button with safe area insets"
      );
    });

    test("DiscountTypography renders large -75% with bright electric blue to cyan gradient", () => {
      const typographyCode = fs.readFileSync(
        path.resolve(__dirname, "../components/offer/DiscountTypography.tsx"),
        "utf8"
      );

      assert.ok(
        typographyCode.includes("electricBlueGrad"),
        "Must define cyan to electric blue linear gradient"
      );
      assert.ok(
        typographyCode.includes("#00E5FF"),
        "Must include electric cyan stop"
      );
      assert.ok(
        typographyCode.includes("#0058FF") || typographyCode.includes("#0055FF"),
        "Must include electric blue stop"
      );
      assert.ok(
        typographyCode.includes("ambientBlueGlow"),
        "Must include subtle ambient blue glow"
      );
      assert.ok(
        typographyCode.includes("glowHalo"),
        "Must render soft glow halo behind typography"
      );
      assert.ok(
        typographyCode.includes("discountText"),
        "Must support dynamic discount typography"
      );
    });

    test("OfferLaurelBranch renders authentic curved wreath branches flanking countdown", () => {
      const laurelCode = fs.readFileSync(
        path.resolve(__dirname, "../components/offer/OfferLaurelBranch.tsx"),
        "utf8"
      );

      assert.ok(
        laurelCode.includes("scaleX: isRight ? -1 : 1"),
        "Must mirror right laurel branch symmetrically"
      );
      assert.ok(
        laurelCode.includes("#71717A"),
        "Must use subtle muted grey for laurel leaves"
      );
    });

    test("offer.tsx renders exact heading, 3-line description, and countdown row", () => {
      const code = fs.readFileSync(
        path.resolve(__dirname, "../app/offer.tsx"),
        "utf8"
      );

      assert.ok(
        code.includes("Limited time offer"),
        "Must render 'Limited time offer' heading in bold white"
      );
      assert.ok(
        code.includes("Unlock unlimited entries, daily summaries, reminders sync, cloud"),
        "Must render the exact supporting description matching reference"
      );
      assert.ok(
        code.includes("Expires in"),
        "Must render 'Expires in' label"
      );
      assert.ok(
        code.includes("OfferLaurelBranch"),
        "Must flank countdown with OfferLaurelBranch on both sides"
      );
      assert.ok(
        code.includes("digitNumber"),
        "Must render large elegant numeric countdown digits"
      );
      assert.ok(
        code.includes("tabular-nums"),
        "Countdown digits must enforce tabular-nums to prevent layout jitter"
      );
    });

    test("offer.tsx renders wide annual pricing card with dynamic 75% savings", () => {
      const code = fs.readFileSync(
        path.resolve(__dirname, "../app/offer.tsx"),
        "utf8"
      );

      assert.ok(
        code.includes("pricingCard"),
        "Must render pricingCard container"
      );
      assert.ok(
        code.includes("Annual"),
        "Pricing card left must show 'Annual'"
      );
      assert.ok(
        code.includes("One year with Zeno+"),
        "Pricing card left must show 'One year with Zeno+'"
      );
      assert.ok(
        code.includes("offerPrice"),
        "Pricing card right must show offer price"
      );
      assert.ok(
        code.includes("regularPrice"),
        "Pricing card right must show regular price with strikethrough"
      );
      assert.ok(
        code.includes("line-through"),
        "Original price must have strikethrough decoration"
      );
    });

    test("offer.tsx renders primary CTA 'Claim limited offer' and footer elements", () => {
      const code = fs.readFileSync(
        path.resolve(__dirname, "../app/offer.tsx"),
        "utf8"
      );

      assert.ok(
        code.includes("Claim limited offer"),
        "Primary CTA must display 'Claim limited offer'"
      );
      assert.ok(
        code.includes("primaryBtnText"),
        "Primary CTA must have bold black text on white button"
      );
      assert.ok(
        code.includes("Restore purchase"),
        "Footer must display 'Restore purchase'"
      );
      assert.ok(
        code.includes("infoCircle") || code.includes("infoLetter"),
        "Footer must display info icon next to Restore purchase"
      );
      assert.ok(
        code.includes("Recurring billing · Cancel any time"),
        "Footer must display 'Recurring billing · Cancel any time'"
      );
    });

    test("offer.tsx and DiscountTypography support both light mode and dark mode theme styling", () => {
      const code = fs.readFileSync(
        path.resolve(__dirname, "../app/offer.tsx"),
        "utf8"
      );

      assert.ok(
        code.includes("useColors"),
        "offer.tsx must use useColors() hook for theme adaptation"
      );
      assert.ok(
        code.includes("isDark"),
        "offer.tsx must condition styling on isDark"
      );
      assert.ok(
        code.includes("#F8FAFC") || code.includes("#F9FAFB"),
        "Must support crisp light mode background"
      );
      assert.ok(
        code.includes("#0F172A"),
        "Must support deep dark slate typography in light mode"
      );

      const typographyCode = fs.readFileSync(
        path.resolve(__dirname, "../components/offer/DiscountTypography.tsx"),
        "utf8"
      );
      assert.ok(
        typographyCode.includes("useColors"),
        "DiscountTypography must use useColors() hook"
      );
    });

    test("paywall.tsx re-exports offer screen and both are registered in _layout.tsx", () => {
      const paywallExists = fs.existsSync(
        path.resolve(__dirname, "../app/paywall.tsx")
      );
      assert.ok(paywallExists, "app/paywall.tsx must exist");

      const layoutCode = fs.readFileSync(
        path.resolve(__dirname, "../app/_layout.tsx"),
        "utf8"
      );

      assert.ok(
        layoutCode.includes('name="offer"'),
        "_layout.tsx Stack must register 'offer' route"
      );
      assert.ok(
        layoutCode.includes('name="paywall"'),
        "_layout.tsx Stack must register 'paywall' route"
      );
    });
  });
});

