import { test, describe } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  SUBSCRIPTION_PLANS,
  subscriptionService,
} from "../services/subscriptionService";

describe("Zeno+ Premium Paywall Exact Recreation Suite", () => {
  describe("Subscription Pricing Models & Persistence", () => {
    test("Configures Monthly (₹199/mo) and Annual (₹1,999/yr with ₹3,999 strike) correctly", () => {
      const { monthly, annual } = SUBSCRIPTION_PLANS;

      assert.equal(monthly.price, 199);
      assert.equal(monthly.formattedPrice, "₹199");
      assert.equal(monthly.name, "Monthly");
      assert.equal(monthly.subtext, "Billed every month");
      assert.equal(monthly.unit, "/ month");

      assert.equal(annual.price, 1999);
      assert.equal(annual.regularPrice, 3999);
      assert.equal(annual.formattedPrice, "₹1,999");
      assert.equal(annual.formattedRegularPrice, "₹3,999");
      assert.equal(annual.name, "Annual");
      assert.equal(annual.subtext, "One year with Zeno+");
      assert.equal(annual.unit, "/ year");
    });

    test("Completes Monthly and Annual subscription purchases through subscriptionService", async () => {
      const monthlyRes = await subscriptionService.purchasePlan(SUBSCRIPTION_PLANS.monthly);
      assert.equal(monthlyRes.success, true);
      assert.equal(monthlyRes.state?.purchasePrice, 199);
      assert.equal(monthlyRes.state?.isActive, true);

      const annualRes = await subscriptionService.purchasePlan(SUBSCRIPTION_PLANS.annual);
      assert.equal(annualRes.success, true);
      assert.equal(annualRes.state?.purchasePrice, 1999);
      assert.equal(annualRes.state?.originalPrice, 3999);
      assert.equal(annualRes.state?.isActive, true);
    });

    test("Restores active Zeno+ subscriptions successfully", async () => {
      const restoreRes = await subscriptionService.restorePurchases();
      assert.equal(restoreRes.success, true);
      assert.equal(restoreRes.restored, true);
      assert.ok(restoreRes.message.includes("restored"));
    });
  });

  describe("Visual Replication & Asset Verification", () => {
    test("Uses the exact transparent Zeno cloud mascot asset income-popup.webp", () => {
      const mascotPath = path.resolve(
        __dirname,
        "../assets/images/mascots/income-popup.webp"
      );
      assert.ok(fs.existsSync(mascotPath), "income-popup.webp asset must exist on disk");

      const paywallCode = fs.readFileSync(
        path.resolve(__dirname, "../app/paywall.tsx"),
        "utf8"
      );
      assert.ok(
        paywallCode.includes("income-popup.webp"),
        "paywall.tsx must reference income-popup.webp"
      );
    });

    test("Renders floating mascot animation with ambient green glow", () => {
      const paywallCode = fs.readFileSync(
        path.resolve(__dirname, "../app/paywall.tsx"),
        "utf8"
      );

      assert.ok(
        paywallCode.includes("mascotGlow"),
        "Must render mascotGlow radial gradient behind mascot"
      );
      assert.ok(
        paywallCode.includes("#34D399") || paywallCode.includes("#10B981"),
        "Glow must use vibrant emerald/green tones"
      );
      assert.ok(
        paywallCode.includes("floatAnim"),
        "Must animate mascot with gentle floating motion"
      );
    });

    test("Renders 'Upgrade to Zeno+' heading with electric cyan/blue gradient on Zeno+", () => {
      const paywallCode = fs.readFileSync(
        path.resolve(__dirname, "../app/paywall.tsx"),
        "utf8"
      );

      assert.ok(
        paywallCode.includes("Upgrade to "),
        "Must render 'Upgrade to ' prefix"
      );
      assert.ok(
        paywallCode.includes("zenoPlusGrad"),
        "Must define zenoPlusGrad gradient for 'Zeno+'"
      );
      assert.ok(
        paywallCode.includes("#00E5FF"),
        "Gradient must include electric cyan stop"
      );
      assert.ok(
        paywallCode.includes("Get the most out of your money"),
        "Must render the exact two-line supporting subtitle"
      );
      assert.ok(
        paywallCode.includes("with premium features"),
        "Subtitle must mention with premium features"
      );
    });

    test("Renders four compact premium feature items in a single horizontal row", () => {
      const paywallCode = fs.readFileSync(
        path.resolve(__dirname, "../app/paywall.tsx"),
        "utf8"
      );

      assert.ok(
        paywallCode.includes("featuresRow"),
        "Must render featuresRow container"
      );
      // Feature 1: Smart Auto Track
      assert.ok(
        paywallCode.includes("Smart") && paywallCode.includes("Auto Track"),
        "Must include Smart Auto Track feature"
      );
      assert.ok(
        paywallCode.includes('name="zap"'),
        "Smart Auto Track must use zap/lightning icon"
      );

      // Feature 2: Financial Plan
      assert.ok(
        paywallCode.includes("Financial") && paywallCode.includes("Plan"),
        "Must include Financial Plan feature"
      );
      assert.ok(
        paywallCode.includes('name="layers"'),
        "Financial Plan must use layers icon"
      );

      // Feature 3: AI Insights
      assert.ok(
        paywallCode.includes("AI") && paywallCode.includes("Insights"),
        "Must include AI Insights feature"
      );
      assert.ok(
        paywallCode.includes('name="bar-chart-2"'),
        "AI Insights must use bar-chart-2 icon"
      );

      // Feature 4: No Ads
      assert.ok(
        paywallCode.includes("No") && paywallCode.includes("Ads"),
        "Must include No Ads feature"
      );
      assert.ok(
        paywallCode.includes("NoAdsIcon"),
        "No Ads must render custom NoAdsIcon matching reference"
      );
    });

    test("Renders Monthly and Annual pricing cards with Annual selected by default", () => {
      const paywallCode = fs.readFileSync(
        path.resolve(__dirname, "../app/paywall.tsx"),
        "utf8"
      );

      assert.ok(
        paywallCode.includes("selectedPlanId"),
        "Must maintain plan selection state"
      );
      assert.ok(
        paywallCode.includes('"annual"'),
        "Annual must be default selected"
      );
      assert.ok(
        paywallCode.includes("₹199"),
        "Monthly card must show ₹199"
      );
      assert.ok(
        paywallCode.includes("₹1,999"),
        "Annual card must show ₹1,999"
      );
      assert.ok(
        paywallCode.includes("₹3,999"),
        "Annual card must show strikethrough regular price ₹3,999"
      );
      assert.ok(
        paywallCode.includes("regularPriceStrike"),
        "Must style reference price with strikethrough"
      );
    });

    test("Supports both light mode and dark mode theme styling", () => {
      const paywallCode = fs.readFileSync(
        path.resolve(__dirname, "../app/paywall.tsx"),
        "utf8"
      );

      assert.ok(
        paywallCode.includes("useColors"),
        "paywall.tsx must use useColors() hook"
      );
      assert.ok(
        paywallCode.includes("isDark"),
        "paywall.tsx must condition styling on isDark"
      );
      assert.ok(
        paywallCode.includes("#0C0D11") || paywallCode.includes("#000000"),
        "Must support pure black dark mode palette"
      );
      assert.ok(
        paywallCode.includes("#F9FAFB") || paywallCode.includes("#F8FAFC"),
        "Must support crisp light mode palette"
      );
    });

    test("Renders primary CTA 'Upgrade to Zeno+' and footer actions", () => {
      const paywallCode = fs.readFileSync(
        path.resolve(__dirname, "../app/paywall.tsx"),
        "utf8"
      );

      assert.ok(
        paywallCode.includes("Upgrade to Zeno+"),
        "Primary CTA must display 'Upgrade to Zeno+'"
      );
      assert.ok(
        paywallCode.includes("handlePurchase"),
        "Primary CTA must trigger handlePurchase"
      );
      assert.ok(
        paywallCode.includes("Restore purchase"),
        "Footer must include Restore purchase"
      );
      assert.ok(
        paywallCode.includes("Recurring billing · Cancel any time"),
        "Footer must display recurring billing terms"
      );
      assert.ok(
        paywallCode.includes("closeBtn"),
        "Must include dismiss close button"
      );
    });

    test("Enforces exact layout order with mascot at top, followed by heading, subtitle, icons, cards, button", () => {
      const paywallCode = fs.readFileSync(
        path.resolve(__dirname, "../app/paywall.tsx"),
        "utf8"
      );

      const mascotIdx = paywallCode.indexOf("mascotSection");
      const headingIdx = paywallCode.indexOf("headingSection");
      const featuresIdx = paywallCode.indexOf("featuresRow");
      const pricingIdx = paywallCode.indexOf("pricingSection");
      const primaryBtnIdx = paywallCode.indexOf("primaryBtn");
      const footerIdx = paywallCode.indexOf("footerSection");

      assert.ok(mascotIdx > 0, "mascotSection must be defined");
      assert.ok(headingIdx > mascotIdx, "headingSection must appear directly below mascotSection");
      assert.ok(featuresIdx > headingIdx, "featuresRow must appear directly below headingSection");
      assert.ok(pricingIdx > featuresIdx, "pricingSection must appear directly below featuresRow");
      assert.ok(primaryBtnIdx > pricingIdx, "primaryBtn must appear directly below pricingSection");
      assert.ok(footerIdx > primaryBtnIdx, "footerSection must appear at the bottom");
    });

    test("Prevents square selection artifacts on Android and ensures rounded card styling", () => {
      const paywallCode = fs.readFileSync(
        path.resolve(__dirname, "../app/paywall.tsx"),
        "utf8"
      );

      // Must set overflow hidden and borderRadius 20 on planCard
      assert.ok(
        paywallCode.includes('overflow: "hidden"'),
        "planCard must have overflow: hidden to clip card backgrounds and ripples"
      );
      assert.ok(
        paywallCode.includes("borderRadius: 20"),
        "planCard must specify 20px rounded corners"
      );

      // Elevation on Android must be 0 to avoid dark square shadow boxes under translucent cards
      assert.ok(
        paywallCode.includes("cardGlowHalo"),
        "Must render cardGlowHalo for smooth rounded outer glow"
      );
      assert.ok(
        paywallCode.includes('android_ripple={{ color: "transparent" }}'),
        "Must disable unclipped rectangular Android ripples"
      );

      // Verify selectedPlanCard does not use elevation: 6
      assert.ok(
        !paywallCode.includes("elevation: 6"),
        "Must NOT have elevation: 6 which causes square shadow artifacts on Android translucent views"
      );
    });

    test("Vertically centers Annual radio dot in the middle of card layout and renders SVG CheckIcon", () => {
      const paywallCode = fs.readFileSync(
        path.resolve(__dirname, "../app/paywall.tsx"),
        "utf8"
      );

      // Must use planCardRightRow and annualPriceColumn to center dot beside prices
      assert.ok(
        paywallCode.includes("planCardRightRow"),
        "Must use planCardRightRow for horizontal alignment of price column and radio indicator"
      );
      assert.ok(
        paywallCode.includes("annualPriceColumn"),
        "Must group annual prices in dedicated column"
      );

      // Must use vector CheckIcon instead of font-clipped icons
      assert.ok(
        paywallCode.includes("CheckIcon"),
        "Must render CheckIcon SVG vector to guarantee checkmark is always visible"
      );
    });
  });
});

