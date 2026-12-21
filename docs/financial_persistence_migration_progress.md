# Financial persistence migration progress

Updated November 30, 2026. Pre-migration checkpoint: `a56223d`.

## Activation status

**Disabled (`FinancialRepository.ENABLED = false`). Not ready for release.** Original financial JSON remains untouched. No database migration or OTA deployment has occurred.

## Completed implementation milestones

- Registered `ZenoFinancialRepository` with version/enabled constants and initialize, snapshot, commit and recoveryArchive commands. All bridge calls reject while disabled.
- Repository stores immutable original JSON, indexed records, documents, revisions and operation receipts. Patches, related records and revision commit together. Validates transaction account references and exact migrated record/count preservation. Rejects stale revisions/records and duplicate transaction occurrences.
- Added a serialized JavaScript command coordinator and gated FinanceContext integration. Draft state and feedback publish after native commit; uncertain bridge responses reuse the original command ID. Rejects duplicate IDs before commit. Refresh failures after durable commit no longer report the operation as failed.
- Public context mutations are routed through the command boundary: manual transactions, batch voice transactions, verified AI, transfers, edits/deletes, accounts, goals, subscriptions and import. This is integration groundwork; caller and lifecycle acceptance verification remains incomplete.
- Legacy expense edit/delete now delegate to transaction mutations. Transaction creation returns the saved transaction to verified AI callers. JSON/CSV backup export reads one committed repository snapshot when enabled.
- Native StorageHelper has a gated repository adapter acquiring its SQLite transaction before reading and changing records. Disabled builds continue using existing storage. The new adapter still requires device tests for all background paths.
- Runtime changed consistently to `finance-sqlite-v1` in Expo configuration and Android resources; Android versionCode raised to 2. These changes require a new native build. Runtime isolation is not a complete rollback/downgrade strategy.
- Expo Go is allowed to use its separate legacy development sandbox without the custom bridge while the production gate is disabled. Installed Zeno Android builds still require the matching bridge; this fixes the Expo Go startup error without activating migration.

## Native parser milestone

Three old tests incorrectly expected incoming income/refunds to be rejected. Replaced those expectations with positive assertions for direction and amount. The fourth exposed an ambiguous personal SMS accepted as a financial alert; numeric personal sender IDs are now rejected in SMS parsing.

Added Android SDK test library configuration and instrumentation runner without adding dependencies.

## Verification

- Full Node suite after command integration: 731 passed, 0 failed. Final rerun: 730 passed, 1 timing-only failure in cached grouping at 5,000 transactions (30.32 ms against a 2 ms threshold). The focused 5-case spending grouping suite passed; assertion unchanged.
- New command regression tests: 3 passed (atomic goal/transaction changes; no success on failed persistence and same-command retry; stale revision/duplicate ID rejection).
- Mobile and backend TypeScript: passed, including the saved-transaction return and snapshot export changes.
- Android unit tests: 34 passed, 0 failed.
- Production Kotlin including bridge: compiled successfully.
- Instrumentation Kotlin: compiled successfully; tests have NOT executed.
- Operation-receipt payload validation and expense-only conversion compiled successfully. The added expense-only instrumentation test compiled, but cannot run without an Android device.
- `adb devices`: no connected devices. Native SQLite and cross-runtime concurrency remain unverified. Node tests do not establish native concurrency safety.

## Remaining launch blockers

1. Verify every caller preserves input and awaits durable completion, including all failure/retry paths. Finish auxiliary metadata writers outside FinanceContext and consistent snapshot privacy export. Validate legacy expense projection in JSON backups. Validate import error propagation and related-entity atomicity.
2. Implement durable capture of incoming native events during migration/failure, including restart recovery. Test native and JavaScript writes against real SQLite.
3. Expense-only conversion now preserves original JSON and checks converted count/total; its Android test compiled. Execute that test on a device; complete fresh-install accounts, large-history/interruption testing and full balance/total acceptance checks.
4. Complete controlled recovery import including postmigration activity and enforce safe downgrade/obsolete-writer protection. Runtime isolation alone does not protect against restoring an old binary/database.
5. Review hydration/staged-state lifecycle and retry persistence across application restarts. Current JavaScript uncertain-command retry retention is in memory.
6. Run device integration matrix and collect actual migration/commit performance measurements. None are claimed yet.

Keep activation disabled until these requirements are implemented and verified. A03, A04 and A07 remain unresolved.
