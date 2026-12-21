# Legal Documents Changelog (v1.0 → v2.0)

**Effective Date:** December 7, 2026  
**Previous Versions:** Privacy Notice `v1.0` (September 2026); Terms of Service (October 2026)  
**New Versions:** Privacy Policy `v2.0` (December 7, 2026); Terms & Conditions `v2.0` (December 7, 2026)

## Summary of Changes

### Privacy Policy (`privacy.tsx` & `constants/legalContent.ts`)
1. **Corrected External Services & SDK Disclosures:** Removed false claims that Zeno uses zero external trackers/crash reporters/servers. Accurately disclosed **Supabase** (Email OTP auth, profiles, promotional entitlements), **Zeno Backend API (`api-server`)** (entitlement evaluation), **Sentry** (opt-in `diagnostics` consent-gated crash diagnostics with `sendDefaultPii: false`, no session replay, no remote logs, and payload scrubbing), **PostHog** (consent-gated allowlisted analytics with `errorTracking.autocapture` disabled), and **Expo Updates** (OTA bundle delivery).
2. **Added Comprehensive Feature Disclosures:** Documented **Accounts & Wallet** (user-entered representations, no live bank connections or full card/CVV/PIN/OTP storage), **Smart Auto-Track** (`UpiNotificationListenerService` notification-only parsing, no `READ_SMS`/`RECEIVE_SMS`), **Quick Add & AccessibilityService** (strictly `KEYCODE_VOLUME_DOWN` double-press key filtering, no `canRetrieveWindowContent`, alternatives via Quick Settings tile/launcher), **Zeno Moments** (local native overlays, quiet hours, lock-screen suppression), **100% Local Zeno AI**, **Voice Entry** (OS `SpeechRecognizer` delegation), and **Smart Renewals / Budgets / Saving Goals**.
3. **Removed Retired Features:** Removed any implication of OCR/receipt scanning (`app/scan.tsx` is not present).
4. **Clarified Local Storage, Backups & Deletion:** Explained unencrypted local `AsyncStorage`/`RKStorage` vs hardware-backed `SecureStore` for auth tokens, Android `<cloud-backup>` exclusion vs `<device-transfer>` inclusion, plaintext JSON/CSV exports, and the distinction between local data wipe, subscription cancellation, and backend account deletion.
5. **Aligned with DPDP Act 2023 & Rules 2025:** Distinguished current obligations from 13 May 2027 DPDP commencement, added 18+ age eligibility disclosure, clarified DPDP Sec 14 data-rights nomination (distinct from bank nominees), added 90-day statutory grievance max + DPBI escalation, and disclosed international processing (US/Expo/Supabase).

### Terms & Conditions (`terms.tsx` & `constants/legalContent.ts`)
1. Expanded from 4 brief cards to 31 structured sections matching the current product.
2. Added 18+ eligibility, user account responsibilities, and explicit non-bank/financial disclaimer (including Auto-Track misclassification/missed-event limitations and non-guaranteed projections).
3. Added transparent **Zeno Plus & Promotional Access** terms distinguishing free features, server-evaluated waitlist/welcome promotional grants, and Zeno Plus plans (monthly/annual), without claiming active Play Billing before integration.
4. Added Governing Law & Dispute Resolution (India), IP/mascot ownership, local backup responsibilities, and `privacy@zeno.app` contact details.
