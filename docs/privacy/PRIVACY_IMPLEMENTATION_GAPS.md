# Zeno Finance — Confirmed Privacy, Security & Compliance Gaps

**Audit Date:** December 7, 2026  
**Phase 1 Remediation Updated:** December 7, 2026  
**Note:** Items 1, 4 (onboarding UI/gating), and 7 were remediated in Phase 1; remaining items (backend account deletion, Play Billing, storage encryption, release signing, pre-auth age check) remain tracked below.

## Critical / Launch Blockers

1. **[REMEDIATED IN PHASE 1] Sentry Active Unconditionally with `sendDefaultPii: true` & Unmasked Session Replay (`artifacts/mobile/app/_layout.tsx` & `services/diagnostics.ts`)**
   - `sendDefaultPii: false`, `enableLogs: false`, `replaysSessionSampleRate: 0`, `replaysOnErrorSampleRate: 0`, and `integrations: []` (session replay removed).
   - `beforeSend`, `beforeBreadcrumb`, and `beforeSendTransaction` now fail-closed before `diagnostics` consent is resolved/granted, support consent withdrawal (`setDiagnosticsConsent(false)`), and scrub PII, credentials, amounts, merchants, accounts, and notification/SMS contents.

2. **Missing Backend Account Deletion (`auth.users` & Supabase Tables)**
   - `purgeAllUserData()` (`FinanceContext.tsx:4160-4215`) only wipes local AsyncStorage keys; it does not sign out of Supabase, clear SecureStore tokens, or delete the user's backend `auth.users`, `profiles`, `user_entitlements`, or `reward_claims` records.
   - Required by **Google Play Account Deletion Policy** and **DPDP Sec 12**.
   - **Fix:** Add an authenticated Supabase Edge Function or `api-server` `DELETE /api/v1/me` endpoint using `service_role` to delete `auth.users` (cascading `profiles` / `user_entitlements`), wire it to an in-app "Delete Account" flow, and deploy `https://zeno.sahiltech.app/delete-account`.

3. **Incomplete Local Wipe in `purgeAllUserData()` (`FinanceContext.tsx:4160-4215`)**
   - Misses 5 keys: `KEYS.recurringPayments` (`@pocketflow/recurring_payments`), `KEYS.storageRevision`, `@pocketflow/monthly_budget`, `@pocketflow/accessibility_consent_granted`, and `@zeno/guest_session`, and does not invoke native `StorageHelper.purgeAllStorage` (`pocketflow_upi_dedup.xml`, `zeno_moments_prefs`).

4. **[PARTIALLY REMEDIATED IN PHASE 1] Age 18+ Gate & Affirmative Legal Consent in Onboarding (`app/welcome.tsx`)**
   - **Implemented in Phase 1:** Welcome screen (`currentStep === 0`) now shows clickable Terms & Conditions / Privacy Policy notice above `Get Started` and records accepted versions (`@pocketflow/legal_acceptance_v1`) without enabling optional analytics/diagnostics/permissions. Name screen (`currentStep === 4`) now includes a neutral-default `Under 18` / `18 or older` selector and blocks `Under 18` users from continuing.
   - **Remaining Architectural Gap:** Unauthenticated users still hit `/(auth)/login` (which sends Supabase Email OTP and creates `auth.users` / `profiles` records) *before* reaching `/welcome` Step 5. To prevent personal data collection from under-18 users before OTP login, add a minimal age check prior to Email OTP submission in a follow-up phase.

5. **Google Play Billing Not Yet Integrated (`services/subscriptionService.ts`)**
   - Paid Zeno Plus plans (`₹199/mo`, `₹1,999/yr`, `₹999` offer) currently simulate purchase locally in `AsyncStorage` instead of Google Play Billing.

## High / Medium Priority Gaps

6. **Unencrypted Local Financial Storage & Android Device-Transfer Inclusion**
   - Financial data in `AsyncStorage` (`RKStorage`) and future `FinancialRepository` (`zeno_finance_v1.db`) is unencrypted SQLite.
   - `res/xml/data_extraction_rules.xml:25-26` excludes `RKStorage` from `<cloud-backup>`, **but explicitly includes `RKStorage` and `AsyncStorage` in `<device-transfer>`**.

7. **[REMEDIATED IN PHASE 1] Sensitive Financial Details Logged to Android Logcat**
   - Stripped amounts, merchant names, bank names, account suffixes, account names, and available balances from `UpiNotificationListenerService.kt` (lines 165, 170, 228, 273, 343) and `StorageHelper.kt` (line 756), retaining only non-sensitive operational status logs.

8. **In-App Privacy Requests Stored Locally Only (`app/privacy-requests.tsx`)**
   - `submitPrivacyRequest` writes to `@pocketflow/privacy_requests` locally without transmitting to `privacy@zeno.app` or a backend endpoint, and `privacy@zeno.app` MX provisioning was previously flagged as pending (`docs/privacy/dpdp-implementation-status.md`).

9. **Legacy `docs/privacy/*.md` Files Outdated**
   - Older September 2026 files (`data-processors.md`, `data-flow.md`, `cross-border-data.md`) still claim Supabase, Sentry, and PostHog are "NOT INSTALLED". Kept in place to avoid breaking references, superseded by the December 2026 audit files.

10. **Release Signing Config (`android/app/build.gradle:119`)**
    - `release` buildType currently points to `signingConfigs.debug` and `minifyEnabled` defaults to `false`.
