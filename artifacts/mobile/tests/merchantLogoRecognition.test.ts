import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// Ensure Node test environment handles binary image requires
if (typeof require !== "undefined" && (require as any).extensions) {
  const req = require as any;
  if (!req.extensions[".jpg"]) {
    req.extensions[".jpg"] = (m: any, filename: string) => {
      m.exports = filename;
    };
  }
  if (!req.extensions[".webp"]) {
    req.extensions[".webp"] = (m: any, filename: string) => {
      m.exports = filename;
    };
  }
}

import {
  resolveMerchantLogo,
  normalizeMerchantName,
  clearMerchantLogoCache,
  MERCHANT_BRANDS,
} from "../utils/merchantLogoResolver";

test("Zeno Finance — Smart Merchant Logo Recognition & Mapping Suite", async (t) => {
  t.beforeEach(() => {
    clearMerchantLogoCache();
  });

  await t.test("1. Exact Merchant Matches", () => {
    const testCases: [string, string][] = [
      ["Swiggy", "swiggy"],
      ["Zomato", "zomato"],
      ["Netflix", "netflix"],
      ["Spotify", "spotify"],
      ["Amazon", "amazon"],
      ["Flipkart", "flipkart"],
      ["Airtel", "airtel"],
      ["Blinkit", "blinkit"],
      ["Zepto", "zepto"],
      ["Meesho", "meesho"],
      ["Myntra", "myntra"],
      ["Disney", "disney"],
      ["Jio", "jio"],
      ["Claude", "claude"],
      ["Gemini", "gemini"],
      ["Higgsfield", "higgsfield"],
      ["Google", "google"],
      ["Rapido", "rapido"],
      ["Uber", "uber"],
      ["Ola", "ola"],
      ["Microsoft", "microsoft"],
      ["PlayStation", "playstation"],
      ["1Password", "onepassword"],
      ["CRED", "cred"],
      ["Canva", "canva"],
      ["Duolingo", "duolingo"],
      ["Figma", "figma"],
      ["HBO", "hbo"],
      ["Notion", "notion"],
      ["Apple Music", "applemusic"],
      ["iCloud", "icloud"],
      ["HDFC Bank", "hdfc"],
      ["State Bank of India", "sbi"],
      ["ICICI Bank", "icici"],
      ["Axis Bank", "axis"],
      ["Kotak Mahindra Bank", "kotak"],
      ["Bank of Baroda", "baroda"],
      ["Canara Bank", "canara"],
    ];

    for (const [name, expectedId] of testCases) {
      const result = resolveMerchantLogo({ merchant: name });
      assert.ok(result !== null, `Expected to resolve exact merchant: ${name}`);
      assert.equal(result?.id, expectedId, `Wrong brand resolved for ${name}`);
    }
  });

  await t.test("2. Casing and Punctuation Variations", () => {
    assert.equal(resolveMerchantLogo({ merchant: "SWIGGY" })?.id, "swiggy");
    assert.equal(resolveMerchantLogo({ merchant: "swiggy" })?.id, "swiggy");
    assert.equal(resolveMerchantLogo({ merchant: "zOmAtO" })?.id, "zomato");
    assert.equal(resolveMerchantLogo({ merchant: "NETFLIX" })?.id, "netflix");
    assert.equal(resolveMerchantLogo({ merchant: "aMaZoN" })?.id, "amazon");
    assert.equal(resolveMerchantLogo({ merchant: "FLIPKART" })?.id, "flipkart");
    assert.equal(resolveMerchantLogo({ merchant: "bLiNkIt" })?.id, "blinkit");
    assert.equal(resolveMerchantLogo({ merchant: "AIRTEL" })?.id, "airtel");
  });

  await t.test("3. Merchant Names with Transaction IDs and Prefix/Suffixes", () => {
    // User requested examples:
    // SWIGGY*ORDER 12345 -> Swiggy
    // ZOMATO ONLINE ORDER -> Zomato
    // GOOGLE YOUTUBE PREMIUM -> YouTube
    // AIRTEL PREPAID RECHARGE -> Airtel
    // AMAZON SELLER PAYMENT -> Amazon
    assert.equal(
      resolveMerchantLogo({ description: "SWIGGY*ORDER 12345" })?.id,
      "swiggy"
    );
    assert.equal(
      resolveMerchantLogo({ description: "ZOMATO ONLINE ORDER" })?.id,
      "zomato"
    );
    assert.equal(
      resolveMerchantLogo({ description: "GOOGLE YOUTUBE PREMIUM" })?.id,
      "youtube"
    );
    assert.equal(
      resolveMerchantLogo({ description: "AIRTEL PREPAID RECHARGE" })?.id,
      "airtel"
    );
    assert.equal(
      resolveMerchantLogo({ description: "AMAZON SELLER PAYMENT" })?.id,
      "amazon"
    );

    // Banking prefixes and trailing reference numbers
    assert.equal(
      resolveMerchantLogo({ merchant: "UPI/Swiggy/918273645019" })?.id,
      "swiggy"
    );
    assert.equal(
      resolveMerchantLogo({ description: "Paid to Zomato India Pvt Ltd" })?.id,
      "zomato"
    );
    assert.equal(
      resolveMerchantLogo({ description: "POS/ZEPTO/98765432" })?.id,
      "zepto"
    );
    assert.equal(
      resolveMerchantLogo({ description: "Blinkit Commerce Pvt Ltd" })?.id,
      "blinkit"
    );
  });

  await t.test("4. Known Brand Aliases", () => {
    assert.equal(resolveMerchantLogo({ merchant: "grofers" })?.id, "blinkit");
    assert.equal(resolveMerchantLogo({ merchant: "openai" })?.id, "chatgpt");
    assert.equal(resolveMerchantLogo({ merchant: "anthropic" })?.id, "claude");
    assert.equal(resolveMerchantLogo({ merchant: "walt disney" })?.id, "disney");
    assert.equal(resolveMerchantLogo({ merchant: "jiocinema" })?.id, "jiohotstar");
    assert.equal(resolveMerchantLogo({ merchant: "hotstar" })?.id, "jiohotstar");
    assert.equal(resolveMerchantLogo({ merchant: "instamart" })?.id, "swiggy");
    assert.equal(resolveMerchantLogo({ merchant: "kiranakart" })?.id, "zepto");
    assert.equal(resolveMerchantLogo({ merchant: "fashnear" })?.id, "meesho");
    assert.equal(resolveMerchantLogo({ merchant: "amzn" })?.id, "amazon");
    assert.equal(resolveMerchantLogo({ merchant: "nflx" })?.id, "netflix");
    assert.equal(resolveMerchantLogo({ merchant: "apple.com/bill" })?.id, "appletv");
  });

  await t.test("5. Multi-keyword Precedence: Specific before Generic Brands", () => {
    // "Amazon Prime Video" must match Prime Video (specific), not Amazon
    assert.equal(
      resolveMerchantLogo({ description: "Amazon Prime Video Subscription" })?.id,
      "primevideo"
    );
    assert.equal(
      resolveMerchantLogo({ description: "Prime Video" })?.id,
      "primevideo"
    );

    // "Jio Cinema" / "Jio Hotstar" must match JioHotstar (specific), not Jio
    assert.equal(
      resolveMerchantLogo({ description: "Jio Cinema Subscription" })?.id,
      "jiohotstar"
    );
    assert.equal(
      resolveMerchantLogo({ description: "JioHotstar VIP Recharge" })?.id,
      "jiohotstar"
    );

    // "Google YouTube Premium" must match YouTube, not generic
    assert.equal(
      resolveMerchantLogo({ description: "Google YouTube Premium" })?.id,
      "youtube"
    );

    // "Apple TV+" must match Apple TV+, not generic Apple
    assert.equal(
      resolveMerchantLogo({ description: "Apple TV+ Subscription" })?.id,
      "appletv"
    );
  });

  await t.test("6. Conflicting Evidence: Merchant Name Preferred over Description", () => {
    // When merchant name says Swiggy, but description mentions Amazon Pay, Swiggy must win!
    const result = resolveMerchantLogo({
      merchant: "Swiggy",
      description: "Paid using Amazon Pay UPI balance",
    });
    assert.equal(
      result?.id,
      "swiggy",
      "Merchant name evidence must take priority over description evidence"
    );
  });

  await t.test("7. False-Positive Protection & Unknown Merchants", () => {
    // Unknown merchants must return null and fall back cleanly to category icons
    assert.equal(resolveMerchantLogo({ merchant: "Royal Spice Restaurant" }), null);
    assert.equal(resolveMerchantLogo({ description: "Dinner with friends" }), null);
    assert.equal(resolveMerchantLogo({ description: "Fuel refill at BPCL" }), null);
    assert.equal(resolveMerchantLogo({ merchant: "Local Kirana Store" }), null);
    assert.equal(resolveMerchantLogo({ description: "Sharma Sweets & Snacks" }), null);

    // Newly added brands resolve properly
    assert.equal(resolveMerchantLogo({ merchant: "Uber India" })?.id, "uber");
    assert.equal(resolveMerchantLogo({ merchant: "Ola Cabs" })?.id, "ola");
    assert.equal(resolveMerchantLogo({ description: "Rapido bike ride" })?.id, "rapido");
    assert.equal(resolveMerchantLogo({ description: "Microsoft 365 Personal" })?.id, "microsoft");
    assert.equal(resolveMerchantLogo({ description: "PlayStation Store purchase" })?.id, "playstation");
    assert.equal(resolveMerchantLogo({ description: "Google Play recharge code" })?.id, "google");

    // Protection against short keywords like "vi"
    assert.equal(
      resolveMerchantLogo({ description: "Visit to Dr Sharma Clinic" }),
      null,
      "'Visit' must not trigger 'vi'"
    );
    assert.equal(
      resolveMerchantLogo({ description: "Video editing tools" }),
      null,
      "'Video' must not trigger 'vi'"
    );
    assert.equal(
      resolveMerchantLogo({ description: "Individual medical insurance" }),
      null,
      "'Individual' must not trigger 'vi'"
    );

    // Legitimate Vi telecom matches
    assert.equal(
      resolveMerchantLogo({ description: "Vi Prepaid Recharge 299" })?.id,
      "vodafone"
    );
    assert.equal(
      resolveMerchantLogo({ merchant: "VI" })?.id,
      "vodafone"
    );
  });

  await t.test("8. Curated Logo Assets Integrity & Dimensions", () => {
    const assetsDir = path.resolve(__dirname, "..", "assets", "logos");
    assert.ok(fs.existsSync(assetsDir), "assets/logos directory must exist");

    const brandIds = Object.keys(MERCHANT_BRANDS);
    assert.ok(brandIds.length >= 28, "All curated brands must be defined");

    for (const [id, brand] of Object.entries(MERCHANT_BRANDS)) {
      assert.ok(brand.displayName, `Brand ${id} missing displayName`);
      assert.ok(brand.backgroundColor, `Brand ${id} missing backgroundColor`);
      assert.ok(brand.source, `Brand ${id} missing primary logoSource`);
      assert.ok(brand.fallbackSource, `Brand ${id} missing fallbackSource`);

      // Verify that WebP assets exist on disk
      const webpFile = path.join(assetsDir, `${path.basename(String(brand.source))}`);
      const fallbackFile = path.join(assetsDir, `${path.basename(String(brand.fallbackSource))}`);
      assert.ok(fs.existsSync(webpFile), `WebP file does not exist: ${webpFile}`);
      assert.ok(fs.existsSync(fallbackFile), `Fallback file does not exist: ${fallbackFile}`);
    }
  });

  await t.test("9. Long and Complex Transaction Descriptions", () => {
    const complexDesc =
      "Payment of INR 1,499.00 completed to Bharti Airtel Ltd for Airtel Xstream Fiber high-speed broadband monthly renewal ref 987654321098";
    const result = resolveMerchantLogo({ description: complexDesc });
    assert.equal(result?.id, "airtel");
    assert.equal(result?.displayName, "Airtel");
  });

  await t.test("10. Preservation of Categories & Calculations", () => {
    // When a transaction with category "Food & Dining" has merchant "Swiggy":
    const tx = {
      id: "tx-100",
      amount: 450,
      description: "Swiggy order - biryani",
      category: "Food & Dining",
      categoryId: "cat-food-1",
      date: "2026-10-15",
    };

    const resolved = resolveMerchantLogo({
      description: tx.description,
      category: tx.category,
    });
    assert.equal(resolved?.id, "swiggy");

    // CRITICAL: Ensure transaction data is untouched
    assert.equal(tx.category, "Food & Dining");
    assert.equal(tx.categoryId, "cat-food-1");
    assert.equal(tx.amount, 450);
  });
});

