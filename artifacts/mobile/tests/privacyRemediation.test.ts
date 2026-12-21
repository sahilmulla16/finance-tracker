import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  isDiagnosticsConsentResolved,
  isDiagnosticsEnabled,
  resetDiagnosticsState,
  scrubSentryBreadcrumb,
  scrubSentryEvent,
  setDiagnosticsConsent,
} from "../services/diagnostics";
import { identifyPostHog } from "../config/posthog";
import { captureAnalyticsEvent } from "../services/analytics";

describe("Phase 1 Privacy & Security Remediation Verification", () => {
  beforeEach(() => {
    resetDiagnosticsState();
  });

  it("1. Diagnostics remain disabled before consent is resolved and when denied", () => {
    assert.equal(isDiagnosticsConsentResolved(), false);
    assert.equal(isDiagnosticsEnabled(), false);

    const droppedUnresolved = scrubSentryEvent({
      message: "Test crash before consent",
    });
    assert.equal(droppedUnresolved, null);

    const droppedBreadcrumb = scrubSentryBreadcrumb({
      message: "User tapped button",
    });
    assert.equal(droppedBreadcrumb, null);

    setDiagnosticsConsent(false);
    assert.equal(isDiagnosticsConsentResolved(), true);
    assert.equal(isDiagnosticsEnabled(), false);
    assert.equal(scrubSentryEvent({ message: "Test crash denied" }), null);
  });

  it("2. Diagnostics allow scrubbed events after consent and stop immediately upon withdrawal", () => {
    setDiagnosticsConsent(true);
    assert.equal(isDiagnosticsEnabled(), true);

    const allowed = scrubSentryEvent({
      message: "NullPointerException in budget chart",
      exception: {
        values: [{ type: "Error", value: "Cannot read properties of undefined" }],
      },
    });
    assert.ok(allowed);
    assert.equal(allowed.message, "NullPointerException in budget chart");

    // Withdraw consent
    setDiagnosticsConsent(false);
    assert.equal(isDiagnosticsEnabled(), false);
    assert.equal(
      scrubSentryEvent({ message: "Crash after consent withdrawn" }),
      null,
    );
    assert.equal(
      scrubSentryBreadcrumb({ message: "Breadcrumb after consent withdrawn" }),
      null,
    );
  });

  it("3. Scrubs PII, financial amounts, merchants, accounts, tokens, and SMS/notification text from Sentry payloads", () => {
    setDiagnosticsConsent(true);

    const dirtyEvent = {
      message:
        "Failed parsing ₹1,499.50 at Swiggy for user@example.com with Bearer secretJwt123",
      user: {
        id: "u-1",
        email: "user@example.com",
        ip_address: "1.2.3.4",
        username: "sahil",
      },
      request: {
        url: "https://api.zeno.app/me?email=user@example.com",
        headers: { Authorization: "Bearer secret" },
        cookies: "session=abc",
        data: { token: "xyz" },
      },
      exception: {
        values: [
          {
            type: "ParseError",
            value: "UPI Rs. 500 to merchant@okicici account 123456789012",
          },
        ],
      },
      extra: {
        amount: 1499.5,
        balance: 50000,
        merchant: "Swiggy",
        accountNumber: "123456789012",
        cardLast4: "4242",
        sms: "Debited INR 500",
        notification: "Paid ₹500 to Zomato",
        safeFlag: true,
      },
      breadcrumbs: [
        {
          message: "OTP 482910 entered for user@example.com",
          data: {
            token: "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.abc",
            screen: "home",
          },
        },
      ],
    };

    const scrubbed = scrubSentryEvent(dirtyEvent);
    assert.ok(scrubbed);
    assert.equal(scrubbed.user, undefined);
    assert.equal(scrubbed.request.headers, undefined);
    assert.equal(scrubbed.request.cookies, undefined);
    assert.equal(scrubbed.request.data, undefined);

    assert.doesNotMatch(scrubbed.message, /1,499\.50|user@example\.com|secretJwt123/);
    assert.doesNotMatch(
      scrubbed.exception.values[0].value,
      /500|merchant@okicici|123456789012/,
    );

    assert.equal(scrubbed.extra.amount, "[REDACTED]");
    assert.equal(scrubbed.extra.balance, "[REDACTED]");
    assert.equal(scrubbed.extra.merchant, "[REDACTED]");
    assert.equal(scrubbed.extra.accountNumber, "[REDACTED]");
    assert.equal(scrubbed.extra.cardLast4, "[REDACTED]");
    assert.equal(scrubbed.extra.sms, "[REDACTED]");
    assert.equal(scrubbed.extra.notification, "[REDACTED]");
    assert.equal(scrubbed.extra.safeFlag, true);

    assert.equal(scrubbed.breadcrumbs[0].data.token, "[REDACTED]");
    assert.equal(scrubbed.breadcrumbs[0].data.screen, "home");
    assert.doesNotMatch(scrubbed.breadcrumbs[0].message, /482910|user@example\.com/);
  });

  it("4. Sentry _layout.tsx disables default PII, remote logs, and session replay", () => {
    const layoutPath = path.resolve(__dirname, "../app/_layout.tsx");
    const layoutSrc = fs.readFileSync(layoutPath, "utf-8");

    assert.match(layoutSrc, /sendDefaultPii:\s*false/);
    assert.match(layoutSrc, /enableLogs:\s*false/);
    assert.match(layoutSrc, /replaysSessionSampleRate:\s*0/);
    assert.match(layoutSrc, /replaysOnErrorSampleRate:\s*0/);
    assert.doesNotMatch(layoutSrc, /mobileReplayIntegration/);
    assert.match(layoutSrc, /beforeSend\(event\)/);
    assert.match(layoutSrc, /beforeBreadcrumb\(breadcrumb\)/);
  });

  it("5. PostHog config disables automatic errorTracking autocapture and guards identifyPostHog", () => {
    const posthogPath = path.resolve(__dirname, "../config/posthog.ts");
    const posthogSrc = fs.readFileSync(posthogPath, "utf-8");

    assert.match(posthogSrc, /defaultOptIn:\s*false/);
    assert.match(posthogSrc, /uncaughtExceptions:\s*false/);
    assert.match(posthogSrc, /unhandledRejections:\s*false/);
    assert.doesNotThrow(() => identifyPostHog("user-123", false));
    assert.doesNotThrow(() =>
      captureAnalyticsEvent("transaction_deleted", {}, false),
    );
  });

  it("6. Android Kotlin logs do not emit sensitive financial amounts, merchants, or balances", () => {
    const upiListenerPath = path.resolve(
      __dirname,
      "../android/app/src/main/java/com/sahilmulla/pocketflow/quickadd/UpiNotificationListenerService.kt",
    );
    const storageHelperPath = path.resolve(
      __dirname,
      "../android/app/src/main/java/com/sahilmulla/pocketflow/quickadd/StorageHelper.kt",
    );

    const upiSrc = fs.readFileSync(upiListenerPath, "utf-8");
    const storageSrc = fs.readFileSync(storageHelperPath, "utf-8");

    const logLines = [...upiSrc.split("\n"), ...storageSrc.split("\n")].filter(
      (line) => /\bLog\.\w+\s*\(/.test(line),
    );

    for (const line of logLines) {
      assert.doesNotMatch(
        line,
        /payment\.amount|payment\.merchant|payment\.bankName|payment\.accountSuffix|matchedAccount\.name|availableBalance/,
        `Sensitive variable found in Kotlin log line: ${line}`,
      );
    }
  });

  it("7. Onboarding Welcome & Name screens enforce legal acceptance and 18+ age eligibility", () => {
    const welcomePath = path.resolve(__dirname, "../app/welcome.tsx");
    const welcomeSrc = fs.readFileSync(welcomePath, "utf-8");

    assert.match(welcomeSrc, /TOTAL_STEPS = 11/);
    assert.match(welcomeSrc, /By continuing, you agree to our/);
    assert.match(welcomeSrc, /router\.push\("\/terms"/);
    assert.match(welcomeSrc, /router\.push\("\/privacy"/);
    assert.match(welcomeSrc, /recordLegalAcceptance\(/);

    // Name screen age selector: neutral default, Under 18 / 18 or older, blocks under 18
    assert.match(
      welcomeSrc,
      /useState<AgeEligibilityGroup \| null>\(null\)/,
    );
    assert.match(welcomeSrc, /"Under 18"/);
    assert.match(welcomeSrc, /"18 or older"/);
    assert.match(welcomeSrc, /ageGroup !== "adult"/);
    assert.match(
      welcomeSrc,
      /enabled=\{currentStep === 5 && budgetEditing\}/,
    );
  });
});
