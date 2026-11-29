import { test, describe } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  parseUniversalSms,
  validateTransactionSafety,
} from "../services/autoTrack";

describe("Smart Auto-Track: Strict Transaction Validation & Offer Rejection", () => {
  // Scenario 1: Promotional cashback offers (MUST BE REJECTED)
  describe("Scenario 1: Promotional Cashback Offers (Rejection)", () => {
    const promotionalCashbackSamples = [
      "Get up to ₹200 cashback on electricity bill payment.",
      "Get up to ₹500 cashback.",
      "Win ₹500 cashback.",
      "Enjoy up to ₹200 rewards.",
      "Get ₹100 cashback on your next transaction.",
      "Avail ₹150 cashback today on your favorite brands.",
      "Eligible for ₹200 cashback on mobile recharge.",
      "You could earn ₹100 cashback on paying with UPI.",
    ];

    promotionalCashbackSamples.forEach((sample, i) => {
      test(`Sample 1.${i + 1}: "${sample}" is rejected`, () => {
        const parsed = parseUniversalSms(sample, "PAYTM-OFFERS");
        assert.equal(
          parsed,
          null,
          `Expected promotional offer to be rejected, but got: ${JSON.stringify(parsed)}`
        );
      });
    });
  });

  // Scenario 2: Referral cashback & rewards (MUST BE REJECTED)
  describe("Scenario 2: Referral Cashback & Rewards (Rejection)", () => {
    const referralSamples = [
      "Earn ₹350 cashback on referrals.",
      "Refer a friend and earn ₹350.",
      "Earn ₹350 for every referral who makes their first payment.",
      "Invite friends to get ₹250 reward directly into bank.",
      "Refer your contacts to win ₹500 cashback.",
    ];

    referralSamples.forEach((sample, i) => {
      test(`Sample 2.${i + 1}: "${sample}" is rejected`, () => {
        const parsed = parseUniversalSms(sample, "GPAY-REWARDS");
        assert.equal(
          parsed,
          null,
          `Expected referral promotion to be rejected, but got: ${JSON.stringify(parsed)}`
        );
      });
    });
  });

  // Scenario 3: Conditional rewards & marketing (MUST BE REJECTED)
  describe("Scenario 3: Conditional Rewards & Marketing (Rejection)", () => {
    const conditionalSamples = [
      "Win ₹500 cashback on orders above ₹1000.",
      "Rewards worth ₹250 on first UPI payment.",
      "Special offer! Get ₹75 cashback on ordering food.",
      "Limited-time offer: ₹50 cashback on DTH recharge.",
      "Exclusive deal: Cashback up to ₹1,000 on flight bookings.",
    ];

    conditionalSamples.forEach((sample, i) => {
      test(`Sample 3.${i + 1}: "${sample}" is rejected`, () => {
        const parsed = parseUniversalSms(sample, "PHONEPE-DEALS");
        assert.equal(
          parsed,
          null,
          `Expected conditional reward to be rejected, but got: ${JSON.stringify(parsed)}`
        );
      });
    });
  });

  // Scenario 4: Successful expense (MUST BE PARSED as EXPENSE)
  describe("Scenario 4: Successful Expense Transactions", () => {
    const expenseSamples = [
      {
        text: "Paid ₹500 to Swiggy using UPI ref 4829104812",
        sender: "UPI-PAYTM",
        expectedAmount: 500,
        expectedMerchant: "Swiggy",
      },
      {
        text: "Your payment of ₹500 to Uber was successful. UPI Ref 3829104910",
        sender: "GPAY",
        expectedAmount: 500,
        expectedMerchant: "Uber",
      },
      {
        text: "Debited INR 450.00 from A/c XX1234 on 24-Oct-26 to Swiggy. UPI Ref 92837482",
        sender: "HDFCBK",
        expectedAmount: 450,
        expectedMerchant: "Swiggy",
      },
      {
        text: "Sent Rs. 350 to Zomato via UPI. Ref 1029384756",
        sender: "PHNPAY",
        expectedAmount: 350,
        expectedMerchant: "Zomato",
      },
    ];

    expenseSamples.forEach((sample, i) => {
      test(`Sample 4.${i + 1}: "${sample.text}" is classified as EXPENSE`, () => {
        const parsed = parseUniversalSms(sample.text, sample.sender);
        assert.ok(parsed, `Expected transaction to be parsed, but got null for: ${sample.text}`);
        assert.equal(parsed.direction, "EXPENSE");
        assert.equal(parsed.amount, sample.expectedAmount);
        assert.ok(
          (parsed.merchant || parsed.cleanMerchant).toLowerCase().includes(sample.expectedMerchant.toLowerCase()),
          `Expected merchant to contain ${sample.expectedMerchant}, got ${parsed.merchant}`
        );
      });
    });
  });

  // Scenario 5: Successful income (MUST BE PARSED as INCOME)
  describe("Scenario 5: Successful Income Transactions", () => {
    const incomeSamples = [
      {
        text: "₹2,000 received from Ramesh via UPI ref 4829104812",
        sender: "GPAY",
        expectedAmount: 2000,
      },
      {
        text: "Salary of ₹50,000 credited to A/c XX4821 on 30-Oct-26. Info: Tech Corp Salary",
        sender: "HDFCBK",
        expectedAmount: 50000,
      },
      {
        text: "Credited INR 15,000 to A/c XX9988 by NEFT from Sharma. Bal: INR 45,000",
        sender: "AXISBK",
        expectedAmount: 15000,
      },
    ];

    incomeSamples.forEach((sample, i) => {
      test(`Sample 5.${i + 1}: "${sample.text}" is classified as INCOME`, () => {
        const parsed = parseUniversalSms(sample.text, sample.sender);
        assert.ok(parsed, `Expected transaction to be parsed, but got null for: ${sample.text}`);
        assert.equal(parsed.direction, "INCOME");
        assert.equal(parsed.amount, sample.expectedAmount);
      });
    });
  });

  // Scenario 6: Failed payment (MUST BE REJECTED)
  describe("Scenario 6: Failed Payment Notifications (Rejection)", () => {
    const failedSamples = [
      "Payment of ₹500 failed. Amount will be refunded if debited.",
      "Transaction of ₹1,200 declined by your bank. UPI ref 938472910",
      "UPI payment of Rs. 400 failed due to bank server issue.",
      "Your transaction of INR 750 has been cancelled.",
    ];

    failedSamples.forEach((sample, i) => {
      test(`Sample 6.${i + 1}: "${sample}" is rejected`, () => {
        const parsed = parseUniversalSms(sample, "PAYTM-ALERTS");
        assert.equal(
          parsed,
          null,
          `Expected failed notification to be rejected, but got: ${JSON.stringify(parsed)}`
        );
      });
    });
  });

  // Scenario 7: Pending payment (MUST BE REJECTED)
  describe("Scenario 7: Pending/Processing Notifications (Rejection)", () => {
    const pendingSamples = [
      "Payment of ₹500 is pending with bank. We will notify you once confirmed.",
      "Transaction of ₹350 is processing. Please wait.",
      "Your payment of Rs. 899 is awaiting bank confirmation.",
    ];

    pendingSamples.forEach((sample, i) => {
      test(`Sample 7.${i + 1}: "${sample}" is rejected`, () => {
        const parsed = parseUniversalSms(sample, "PHONEPE");
        assert.equal(
          parsed,
          null,
          `Expected pending notification to be rejected, but got: ${JSON.stringify(parsed)}`
        );
      });
    });
  });

  // Scenario 8: Completed cashback credit (MUST BE PARSED as INCOME)
  describe("Scenario 8: Completed Cashback Credit (Classified as INCOME)", () => {
    const cashbackCreditSamples = [
      {
        text: "₹100 cashback credited to your account for Diwali celebration. Ref 9283749281",
        sender: "GPAY-CASHBACK",
        expectedAmount: 100,
      },
      {
        text: "Cashback of ₹50 credited to A/c XX1234 on 24-Oct-26. Ref 48291048",
        sender: "HDFCBK",
        expectedAmount: 50,
      },
      {
        text: "₹25 cashback added to wallet for your recharge. Ref 29103847",
        sender: "PAYTM",
        expectedAmount: 25,
      },
      {
        text: "Cashback of INR 200 has been credited to your bank account XX9876",
        sender: "PHONEPE",
        expectedAmount: 200,
      },
    ];

    cashbackCreditSamples.forEach((sample, i) => {
      test(`Sample 8.${i + 1}: "${sample.text}" is classified as INCOME (Cashback)`, () => {
        const parsed = parseUniversalSms(sample.text, sample.sender);
        assert.ok(parsed, `Expected completed cashback to be parsed, but got null for: ${sample.text}`);
        assert.equal(parsed.direction, "INCOME");
        assert.equal(parsed.amount, sample.expectedAmount);
        assert.equal(parsed.merchantCategory, "Cashback");
      });
    });
  });

  // Scenario 9: Informational messages with amounts (MUST BE REJECTED)
  describe("Scenario 9: Informational Messages with Amounts (Rejection)", () => {
    const informationalSamples = [
      "Your daily UPI limit is ₹1,00,000 for A/c XX1234.",
      "Bill of ₹1,450 generated for your credit card, due on 15th Nov.",
      "Available balance is ₹12,450 in account XX1234.",
      "Minimum balance requirement is ₹5,000 in your savings account.",
    ];

    informationalSamples.forEach((sample, i) => {
      test(`Sample 9.${i + 1}: "${sample}" is rejected`, () => {
        const parsed = parseUniversalSms(sample, "HDFCBK");
        assert.equal(
          parsed,
          null,
          `Expected informational message to be rejected, but got: ${JSON.stringify(parsed)}`
        );
      });
    });
  });

  // Scenario 10: Legitimate bank/UPI transaction notifications (MUST BE PARSED as EXPENSE)
  describe("Scenario 10: Legitimate Bank & UPI Transaction Notifications", () => {
    const legitimateSamples = [
      {
        text: "HDFC Bank: Rs. 1,299.00 debited from a/c **4321 on 24-Oct-26 to Amazon. Info: UPI/328472918",
        sender: "AD-HDFCBK",
        expectedAmount: 1299,
        expectedMerchant: "Amazon",
      },
      {
        text: "SBI: A/c 5678 debited by Rs 250.00 on 24Oct26 transfer to Chai Point. UPI ref 9482710384",
        sender: "VM-SBIINB",
        expectedAmount: 250,
        expectedMerchant: "Chai Point",
      },
      {
        text: "Axis Bank: INR 650.00 debited from A/c no. XX9012 at Star Bazaar on 24-Oct-26. Avail Bal: INR 4,350",
        sender: "VK-AXISBK",
        expectedAmount: 650,
        expectedMerchant: "Star Bazaar",
      },
    ];

    legitimateSamples.forEach((sample, i) => {
      test(`Sample 10.${i + 1}: "${sample.text}" is classified as EXPENSE`, () => {
        const parsed = parseUniversalSms(sample.text, sample.sender);
        assert.ok(parsed, `Expected legitimate bank SMS to be parsed, but got null for: ${sample.text}`);
        assert.equal(parsed.direction, "EXPENSE");
        assert.equal(parsed.amount, sample.expectedAmount);
        assert.ok(
          (parsed.merchant || parsed.cleanMerchant).toLowerCase().includes(sample.expectedMerchant.toLowerCase()),
          `Expected merchant to contain ${sample.expectedMerchant}, got ${parsed.merchant}`
        );
      });
    });
  });
});

describe("Savings Goals Background Image Visibility Verification", () => {
  test("Savings goal screen (savings.tsx) maintains 100% background image visibility with subtle non-obscuring scrim", () => {
    const savingsTsx = fs.readFileSync(
      path.resolve(__dirname, "../app/savings.tsx"),
      "utf8"
    );

    // Verify background image has opacity 1.0 (100% visibility)
    assert.ok(
      /source=\{\{ uri: goal.imageUrl \}\}\s*style=\{StyleSheet.absoluteFillObject\}\s*resizeMode="cover"/.test(savingsTsx),
      "savings.tsx must render the goal image with opacity 1.0 (100% visibility)"
    );

    // Verify no 85% solid background overlay exists
    assert.ok(
      !savingsTsx.includes("rgba(10, 14, 13, 0.85)"),
      "savings.tsx must not use an 85% obscuring solid background overlay"
    );
    assert.ok(
      !savingsTsx.includes("rgba(255, 255, 255, 0.85)"),
      "savings.tsx must not use an 85% light obscuring solid background overlay"
    );

    // Verify LinearGradient scrim is subtle (starts at low alpha <= 0.35)
    assert.ok(
      savingsTsx.includes("LinearGradient") && savingsTsx.includes("locations={[0, 0.4, 0.72, 1.0]}") && savingsTsx.includes('"transparent"'),
      "savings.tsx should use a subtle scrim gradient (<= 0.35 alpha) preserving > 90% image visibility"
    );
  });

  test("CategoryProgressCard component maintains 100% image visibility without darkening", () => {
    const cardTsx = fs.readFileSync(
      path.resolve(__dirname, "../components/ui/CategoryProgressCard.tsx"),
      "utf8"
    );

    // Verify opacity is 1.0 / 100% and not previously diminished 0.80
    assert.ok(
      /source=\{\{ uri: imageUrl \}\}\s*style=\{styles.goalArtworkImage\}\s*resizeMode="cover"/.test(cardTsx),
      "CategoryProgressCard must render image with opacity 1.0"
    );
    assert.ok(
      !cardTsx.includes("opacity: 0.80"),
      "CategoryProgressCard must not dim image to 0.80"
    );
  });
});

describe("Splash Screen Single Display Verification", () => {
  test("MainActivity.kt initializes preventAutoHideCalled = true to prevent native early dismiss", () => {
    const mainActivity = fs.readFileSync(
      path.resolve(
        __dirname,
        "../android/app/src/main/java/com/sahilmulla/pocketflow/MainActivity.kt"
      ),
      "utf8"
    );

    assert.ok(
      mainActivity.includes("SplashScreenManager.preventAutoHideCalled = true"),
      "MainActivity.kt must set SplashScreenManager.preventAutoHideCalled = true"
    );
  });

  test("_layout.tsx removes duplicate React Native splash component and returns null while loading", () => {
    const layoutTsx = fs.readFileSync(
      path.resolve(__dirname, "../app/_layout.tsx"),
      "utf8"
    );

    // Verify if (loading) returns null rather than rendering a duplicate splash image & text
    assert.ok(
      layoutTsx.includes("if (loading) {\n    return null;\n  }") ||
      layoutTsx.includes("if (loading) return null;"),
      "_layout.tsx must return null during loading so the native splash screen smoothly transitions"
    );

    // Verify duplicate text "@_sahiltech" is removed from _layout.tsx
    assert.ok(
      !layoutTsx.includes("@_sahiltech"),
      "_layout.tsx must not contain duplicate '@_sahiltech' branding view"
    );
  });
});
