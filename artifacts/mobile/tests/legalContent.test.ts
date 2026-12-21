import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  PRIVACY_POLICY_SECTIONS,
  TERMS_AND_CONDITIONS_SECTIONS,
} from "../constants/legalContent";
import {
  CURRENT_POLICY_VERSION,
  CURRENT_TERMS_VERSION,
  LEGAL_METADATA,
  PRIVACY_CONTACT,
} from "../types/privacy";

describe("Zeno Legal Content & Metadata", () => {
  test("Privacy Policy has all 25 required sections and accurate disclosures", () => {
    assert.equal(PRIVACY_POLICY_SECTIONS.length, 25);
    assert.equal(CURRENT_POLICY_VERSION.version, "v2.0");
    assert.equal(CURRENT_POLICY_VERSION.effectiveDate, "December 7, 2026");

    const fullText = PRIVACY_POLICY_SECTIONS.map((s) =>
      [s.title, ...s.paragraphs, ...(s.bullets ?? [])].join(" "),
    ).join("\n");

    assert.match(fullText, /Supabase/);
    assert.match(fullText, /Sentry/);
    assert.match(fullText, /PostHog/);
    assert.match(fullText, /Expo Updates/);
    assert.match(fullText, /READ_SMS/);
    assert.match(fullText, /KEYCODE_VOLUME_DOWN/);
    assert.match(fullText, /13 May 2027/);
    assert.match(fullText, /privacy@zeno\.app/);
    assert.doesNotMatch(fullText, /\bOCR\b/);
  });

  test("Terms & Conditions has all 31 required sections and accurate disclaimers", () => {
    assert.equal(TERMS_AND_CONDITIONS_SECTIONS.length, 31);
    assert.equal(CURRENT_TERMS_VERSION.version, "v2.0");
    assert.equal(CURRENT_TERMS_VERSION.effectiveDate, "December 7, 2026");
    assert.equal(LEGAL_METADATA.androidPackage, "com.sahilmulla.pocketflow");
    assert.equal(PRIVACY_CONTACT.email, "privacy@zeno.app");
  });
});
