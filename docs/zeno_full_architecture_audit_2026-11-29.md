# Zeno full project architecture audit

Date: November 29, 2026. Scope: the current working tree, including uncommitted implementation changes. Application code was not modified during this review.

Zeno has a useful separation between local financial records and remote identity, and substantial domain logic is already implemented as testable functions. However, the current backend authentication path has a reproduced production bypass. Financial persistence, entitlement provisioning, analytics caching, and deletion also have correctness defects. These should take priority over the performance roadmap in the November 25 audit.

This is a repository architecture review with local execution of tests and isolated reproductions. It is not certification of deployed infrastructure, legal compliance, or device performance. Supabase deployment permissions, Android behavior on a physical device, release artifacts, and database migrations against a live PostgreSQL instance remain unverified.

## Architecture and ownership

| Layer | Current implementation | Architectural assessment |
| --- | --- | --- |
| Workspace | pnpm workspace with mobile, Express API, mockup sandbox, API specification/client, database library and scripts | Sensible package boundaries; generated API contract covers only health while entitlement endpoints are handwritten |
| Mobile presentation | Expo SDK 54, React Native 0.81.5, Expo Router, React contexts | Screens and shared UI are separated, but financial application services and persistence concentrate in one provider |
| Financial domain | Transactions, accounts, savings, recurring payments, local analytics and AI functions | Many pure utilities are testable; core domain types are imported from the React provider, creating unnecessary coupling |
| Local persistence | AsyncStorage JSON values with Android Kotlin directly opening its underlying SQLite tables | Two independent writers share storage without a shared operation boundary or conflict protocol |
| Native Android | Notification parsing, Quick Add activity/accessibility/tile, overlays and voice module | Useful background execution without JS; native storage, privacy and lifecycle behavior need integration tests |
| Identity | Supabase Auth and SecureStore adapter, AuthContext, a separate local auth state in FinanceContext | More than one representation of identity; asynchronous refreshes and secure-storage fallback complicate ownership |
| Entitlements | Mobile direct Supabase queries, Express services/repository, PostgreSQL reward function | Three implementations of related rules with inconsistent behavior and incomplete integration |
| Remote persistence | Drizzle PostgreSQL schema and parallel SQL migration trees | RLS policies exist, but function privileges and migration semantics require correction |
| Telemetry | Sentry at module initialization; PostHog with opt-in and allowlisted events | PostHog has deliberate privacy controls; Sentry configuration and privacy statements contradict one another |

Primary data flow: Android notifications or manual entry produce transactions; Kotlin and FinanceContext each rewrite the transaction JSON value; FinanceContext hydrates the dataset; screen selectors calculate balances and analytics. Identity travels directly to Supabase. Express exposes reward/entitlement endpoints, but the inspected mobile entitlement path queries the table directly rather than using these endpoints.

## Critical findings

### A01 Production authentication accepts synthetic tokens

**Priority P0. Reproduced locally.**

Evidence: `artifacts/api-server/src/lib/supabase.ts:46` accepts the synthetic-token branch when either the environment is test **or** the token starts with `test-token:`. The prefix therefore bypasses Supabase verification in production. `requireAuth` trusts the returned identity, and both entitlement reading and reward evaluation use it.

A local call with `NODE_ENV=production` and a synthetic identity returned an authenticated user. No live service was contacted. An exposed deployment of this code would allow callers to choose another user ID/email for these endpoints; writes also depend on that deployment's database configuration and valid referenced IDs.

Remove synthetic-token handling from production authentication. Inject a verifier in tests. Add production-mode tests proving arbitrary prefixes, malformed tokens and forged identities are rejected.

### A02 Privileged reward function lacks a caller authorization boundary

**Priority P0 if exposed with default function privileges. Confirmed migration defect; deployed privileges unverified.**

Evidence: `supabase/migrations/20261103_phase2_reward_automation.sql:12` and `lib/db/migrations/0004_phase2_reward_automation.sql` define a `SECURITY DEFINER` function accepting caller-supplied user ID and email. There is no `auth.uid()`/verified-email check and no explicit execute revocation in the inspected migrations.

PostgreSQL grants new functions execute permission to PUBLIC by default, and security-definer functions execute with their owner's privileges. Consequently, table RLS alone does not establish the intended boundary here. Deployment-specific default privileges may change exposure. See [PostgreSQL CREATE FUNCTION](https://www.postgresql.org/docs/current/sql-createfunction.html).

Restrict execution to the intended backend role, or derive and validate identity within an authenticated-only function. Verify the actual grants for anon, authenticated and service roles. Do not treat the existence of RLS policies as sufficient evidence of secure reward provisioning.

## Financial integrity findings

### A03 Native and JavaScript writes can lose transactions

**Priority P1. Confirmed uncoordinated read/modify/write design; device race not executed.**

Evidence: `StorageHelper.kt:319` reads and constructs the transaction array before `beginTransaction()` at line 356. `FinanceContext.tsx:2222` constructs another entire array from React state and writes it asynchronously.

Both writers can start with history H. Native writes H plus A; JS then writes H plus B, overwriting A. Atomicity of each SQLite write does not make the preceding reads or JS snapshots current. The notification service also has no guarantee that the app UI is inactive. The earlier implementation report's claim of guaranteed mutual exclusion is unsupported.

Create one repository that owns transaction operations across both runtimes. Prefer indexed rows and transactional inserts/updates, with uniqueness constraints for deduplication. A JS-only mutex cannot coordinate native writers.

### A04 Storage revision protocol is incomplete

**Priority P1. Confirmed in source.**

Evidence: `FinanceContext.tsx:759`, `:903`, `:1202`, `:2222`; `StorageHelper.kt:359`, `:395`, `:549`, `:618`.

JS persists the transaction array and its revision as separate calls, and advances the in-memory revision before persistence succeeds. Hydration reads values and the revision independently. Native transaction inserts update the revision, but standalone notification, account-card and merchant-rule writes do not. Equal revisions can therefore suppress a needed reload. Millisecond timestamps also do not guarantee unique revisions.

Commit data and revision atomically through the shared repository, read a consistent snapshot, and cover every externally changed entity. Advance the local revision only after success. Add tests for write failures, interleaving, and native-only metadata edits.

### A05 Spending cache returns incorrect totals after edits

**Priority P1. Reproduced locally.**

Evidence: `artifacts/mobile/utils/dailySpend.ts:502`. The key contains period/dates, transaction count, only the first transaction's ID/update time, and account count. Editing another transaction leaves the key unchanged. Account changes can also collide. Cache clearing is called by tests, not by the inspected production mutation paths.

Reproduction: two expenses of 100 and 200 produced 300. Changing the second expense to 900 returned cached total 300. Clearing the cache returned the correct 1,000.

Key cached results by immutable dataset identity or a reliable dataset revision, including all relevant account changes. Test edits to non-first records, account edits, imports, deletes, and a new dataset with the same length. Cache hits currently do not refresh insertion order, so the implementation is also not a true LRU cache.

### A06 Corrupt native transaction JSON is replaced with a new history

**Priority P1. Confirmed failure path.**

Evidence: `StorageHelper.kt:323` catches a parsing failure, substitutes `JSONArray()`, and proceeds to persist the new transaction. An unreadable existing history can thus be overwritten rather than preserved for recovery.

Reject the mutation, preserve the original bytes, and surface a recoverable error. Add corruption and interrupted-migration tests before changing storage formats.

### A07 Financial writes are acknowledged before durable success

**Priority P1. Confirmed in source.**

Evidence: `FinanceContext.tsx:2222` and other mutation paths issue `void AsyncStorage.setItem(...)` from state updater callbacks. UI state can report success even if persistence fails. The storage side effect is also coupled to React's state updater execution.

Move persistence into explicit application commands with defined success/failure behavior. Commit durable data before confirming success, or use an explicit optimistic update with rollback/retry. Keep React state updaters pure.

## Entitlement and backend findings

### A08 Reward claims and entitlement grants are not one transaction

**Priority P1. Failure recovery reproduced locally.**

Evidence: `artifacts/api-server/src/services/rewardService.ts:96`, `:106`, `:119`, `:163`, `:175`. Waitlist claiming, reward recording and entitlement insertion are separate repository calls.

Using the in-memory repository with a simulated entitlement insert failure, retry returned `alreadyClaimed: true` with **zero grants**. A waitlist update can similarly survive a later failure. Concurrent calls can pass the initial eligibility check; uniqueness on `(user_id, reward_key)` does not prohibit both distinct promotional reward keys.

Use one database transaction with per-user serialization and a database constraint expressing the single-promotion rule. Test failures after each intermediate step and concurrent waitlist/welcome calls using PostgreSQL.

### A09 SQL reward function is not fully idempotent under concurrency

**Priority P1. Confirmed control-flow risk; PostgreSQL reproduction pending.**

Evidence: `20261103_phase2_reward_automation.sql:51`, `:74`, `:115`. After `ON CONFLICT ... DO NOTHING` on a reward claim, execution still inserts an entitlement. Two concurrent requests that passed the earlier existence check can therefore create duplicate grants. `SKIP LOCKED` can also send a competing waitlist request into the welcome path.

Lock by user before checking eligibility; provision only for a newly inserted claim; make entitlement-to-claim ownership unique. Consolidate this function and the Express implementation into one authoritative grant path.

### A10 Mobile entitlement resolution diverges from the backend

**Priority P1. Confirmed in source.**

Evidence: `artifacts/mobile/services/auth.service.ts:484` queries `user_entitlements` directly and does not select or evaluate `starts_at`. It prefers a waitlist grant or the first row rather than resolving all active grants and their effective expiry. The backend resolver does evaluate start times and combines grants.

The inspected mobile source contains no call to the promotional reward endpoint or stored function. These paths therefore do not establish automatic provisioning on mobile login. Network errors also resolve to free status rather than a defined offline entitlement policy.

Use one entitlement contract and resolution policy. Test future-dated grants, overlapping grants, indefinite grants, revoked/expired rows, login provisioning and offline behavior.

### A11 Entitlement migration backfill skips existing rows

**Priority P1. Confirmed SQL logic.**

Evidence: `20261103_phase1_entitlement_architecture.sql:27` adds non-null source/status columns with defaults, then line 67 backfills only rows whose source or status is null. Existing rows receiving the defaults will not satisfy this condition. Legacy revoked grants can retain the newly defaulted active status; the backend resolver does not consult legacy `is_active`.

Backfill from the legacy fields before applying final defaults/constraints, or use a precise one-time migration predicate. Verify old active, revoked, expired and waitlist records against both resolvers. Keep the two migration trees synchronized or choose one authoritative source.

### A12 Missing database configuration silently enables volatile storage

**Priority P1 for production. Confirmed in source.**

Evidence: `artifacts/api-server/src/repositories/entitlementRepository.ts:220` selects the in-memory repository whenever `DATABASE_URL` is absent, regardless of environment. Reward grants then disappear on restart and differ between instances. Startup validates PORT but does not enforce persistent repository configuration.

Fail production startup on missing required configuration. Make the in-memory adapter an explicit test/development dependency. Add readiness checks for the configured database and schema.

## Privacy and lifecycle findings

### A13 Local deletion leaves recurring financial data and identity behind

**Priority P1. Confirmed in source.**

Evidence: `FinanceContext.tsx:4113` removes selected keys but omits `KEYS.recurringPayments` and does not clear recurring-payment state. It also does not remove the Supabase session, invoke native purge, clear all auxiliary stores, or remove the analytics cache. `app/privacy-and-data.tsx:80` calls this function and reports that all personal/financial data was cleared.

The native purge helper's existence does not make it part of this deletion path. Recurring payment records can survive restart. Cloud-account deletion is a separate operation and should not be implied by local deletion.

Maintain a registry of owned data stores and implement a coordinated deletion lifecycle that stops producers, purges local records/files/caches, and verifies completion. Specify separately whether identity and remote records are retained or deleted. Test restart and background-service behavior after deletion.

### A14 Telemetry behavior contradicts the displayed privacy notice

**Priority P1. Confirmed configuration and copy mismatch; transmitted payloads not captured.**

Evidence: `app/_layout.tsx:5` initializes Sentry before consent hydration with `sendDefaultPii: true`, logs and session replay enabled. `app/privacy.tsx:191` explicitly says remote error reporters such as Sentry are not used. README also claims no analytics/trackers. PostHog is present, although its opt-in default and event allowlist are positive controls.

Define one telemetry policy, gate optional integrations accordingly, redact sensitive context, and align the in-app notice and documentation with actual behavior. Inspect real emitted payloads and replay masking before asserting that financial content cannot leave the device. This finding is a technical inconsistency, not a legal compliance determination.

### A15 Voice recognition is not guaranteed to stay on device

**Priority P2. Confirmed API choice; provider traffic unverified.**

Evidence: `android/app/src/main/java/com/sahilmulla/pocketflow/voice/PocketflowVoiceModule.kt:53` calls `createSpeechRecognizer`, not the on-device recognizer. Android documents that this API's implementation may stream audio to remote servers. See [Android SpeechRecognizer](https://developer.android.com/reference/android/speech/SpeechRecognizer).

Local parsing of the transcript does not establish local speech transcription. Prefer on-device recognition when supported and define an explicit consent/fallback policy for remote providers. Validate the selected provider on devices.

### A16 Authentication refresh and token persistence need stronger ownership

**Priority P2. Confirmed code paths; lifecycle races not executed.**

Evidence: `AuthContext.tsx:50` launches profile/entitlement requests without tying their eventual state updates to the current session generation. A response started for one user can complete after sign-out or a different login. `lib/supabase.ts` falls back from SecureStore write failures to AsyncStorage and later prefers existing SecureStore values, potentially leaving stale and less-protected token copies.

Cancel or discard obsolete auth loads; define a native secure-storage failure policy and migration cleanup. Test secure-store failures, account switching and sign-out during refresh. Startup still awaits `getAccessState()` and Supabase session restoration, so removing profile awaits alone does not prove an entirely network-independent startup for every session state.

## Maintainability and release findings

### A17 Financial state remains concentrated in one provider

**Priority P2. Confirmed structure.**

`FinanceContext.tsx` is approximately 4,550 lines. It owns persistence, migrations, imports/exports, analytics consent, identity synchronization, notifications, budgets, transactions and UI prompts. Search found 51 files containing `useFinance(`, including the provider itself; this is not a count of simultaneously mounted consumers.

The provider value is now memoized at line 4356, improving on the original audit, but a change to one shared value still changes the context for subscribers. Split application commands and repositories from React first, then expose focused subscriptions for transactions, settings, identity and goals. Move domain types into independent modules.

### A18 Build and delivery controls are incomplete

**Priority P2; resolve signing before distributing local release builds.**

`android/app/build.gradle:115` configures the local release build with the debug signing configuration; release lint checking is disabled at lines 134–135. EAS may inject signing credentials, but a signed production artifact was not inspected. `app.config.ts` hardcodes runtimeVersion `1.0.0`, so native changes need an explicit compatible OTA runtime/version policy.

The API specification contains only `/healthz`; entitlement endpoints are absent. No checked-in `.github` workflow was found, and the root package has no test script. External CI may exist. Workspace overrides remove Windows esbuild packages despite this being a Windows development environment; validate clean installs rather than relying on the existing virtual store.

Add documented test/build commands, production-mode authentication tests, PostgreSQL migration tests, native storage integration tests and a release artifact/signing check. Generate the actual entitlement API contract.

### A19 Performance measurements and test evidence are overstated

**Priority P2. Confirmed documentation drift.**

The original audit is useful as a historical performance baseline, not a description of the entire current system. The implementation report's 0–5 ms splash, 0 ms resume, guaranteed concurrency safety and device frame-rate claims are not established by the supplied Node synthetic benchmarks. The current cache defect demonstrates why cache-speed measurements must include invalidation correctness.

Current assets total **46.32 MiB on disk**, including 30.93 MiB PNGs, 3.30 MiB WebP and 11.59 MiB MP4s across four videos. Folder size is not installed APK size; measure actual bundle inclusion before deleting source artwork. The transaction list still filters/sorts/groups the full dataset before slicing visible date groups.

Many tests assert source text/styles rather than executing mounted components, persistence or platform lifecycles. The performance revision tests compare constant strings; they do not validate real writers. The report's `useFinancialRhythm.ts`, `utils/financialRhythm.ts` and `financialRhythm.test.ts` are absent from the inspected tree; newer AI code contains separate rhythm logic. Do not carry their old results forward as current verification.

## Reconciliation with the November 25 audit

| Earlier finding or claim | Current assessment |
| --- | --- |
| Profile/entitlement queries block splash | Direct awaits removed from initial AuthContext loading; full offline startup still needs session/device tests |
| Every transaction writes both transactions and expenses | Routine duplicate writes removed; legacy/import paths remain |
| Every foreground event reloads all data | Revision check exists, but protocol is incomplete and can miss changes |
| FinanceContext provider value always recreated | Value now uses useMemo; broad subscription remains |
| Expo location is unused | Dependency removed |
| Monthly analytics has no cache | Cache added; reproduced invalidation bug |
| Native/JS writes are guaranteed safe | Not supported; full-array replacement admits lost updates |
| Financial Rhythm optimization verified | Referenced files absent from current tree |
| Zero telemetry and exclusively local data | Identity and telemetry paths exist; current privacy copy needs correction |
| All tests pass | Current full Node run reports 712 passed and 11 failed out of 723 |

## Verification results

| Check | Result |
| --- | --- |
| Mobile `tsc -p artifacts/mobile/tsconfig.json --noEmit` | Passed |
| Backend `tsc -p artifacts/api-server/tsconfig.json --noEmit` | Passed |
| Targeted performance, spending and backup tests | 24 passed |
| All existing mobile and backend `*.test.ts` via tsx | 723 tests reported, 712 passed, 11 failed |
| Production synthetic-token verification | Bypass reproduced without network access |
| Older-transaction cache edit | Returned 300 instead of 1,000; clearing cache corrected it |
| Reward insertion failure and retry | Claimed reward with zero entitlements reproduced using in-memory adapter |

The full command was `tsx --tsconfig artifacts/mobile/tsconfig.json --test artifacts/mobile/tests/*.test.ts artifacts/api-server/tests/*.test.ts`. Output was captured in the execution user's temporary directory as `zeno-architecture-tests.log`. Tests required execution outside the sandbox because the runner's user-profile lookup failed inside it.

Failures were reported in `accountThemesAndSavingsBadges`, `adaptiveAndroidSafeArea`, `autoTrackPromotionalCashback`, `moneyArchitect`, `smartAutoTrack`, and `zenoAiFilteredTransactions`. These include source/UI expectations as well as parsing/routing behavior. The runner's failure total includes its test hierarchy; it should not be interpreted as eleven independently reproduced product defects. No failures were repaired as part of this audit.

Android builds/instrumentation, live database grants/RLS, migration execution, release APK profiling, and external CI were not executed. The Python query-plan benchmark uses a standalone in-memory schema and does not demonstrate that production persistence uses indexed transaction tables.

## Recommended implementation sequence

1. **Close authentication and database privilege defects.** Remove production synthetic tokens; restrict the reward function; require durable production configuration. Verify negative authorization tests before deployment.
2. **Correct financial results and deletion.** Repair cache identity/invalidation, preserve corrupt storage, acknowledge persistence failures, and cover recurring records, auth and auxiliary stores in the deletion contract.
3. **Make provisioning atomic and authoritative.** Consolidate reward paths, fix migration backfills, enforce one promotional claim per user, and connect mobile to the same entitlement rules.
4. **Establish one local persistence owner.** Coordinate native and JS operations, implement atomic revisions, then migrate transaction history to indexed rows with rollback and recovery tests.
5. **Align privacy behavior and notices.** Resolve Sentry consent/redaction, speech recognition fallbacks, secure-token failures, and the distinction between local deletion and remote account deletion.
6. **Separate application logic from React and strengthen delivery checks.** Extract domain types/repositories, split subscriptions, update OpenAPI, reconcile failing tests, and verify signed release artifacts.
7. **Measure performance on target Android devices.** Record cold start with valid/expired/offline sessions, unchanged/changed foreground resumes, and edits/imports at 1k/10k/50k records. Profile actual release assets before removing or transcoding them.

## Reference documents

- [Original architecture and performance audit](zeno_performance_architecture_audit.md)
- [Performance optimization implementation report](zeno_performance_optimization_implementation_report.md)
- [Privacy data flow](privacy/data-flow.md)
- [Privacy implementation status](privacy/dpdp-implementation-status.md)

The earlier reports remain unchanged so their historical claims can be compared with this review.
