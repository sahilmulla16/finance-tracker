# Shared financial persistence proposal

The current AsyncStorage JSON replacement model cannot guarantee safe cross-runtime mutations while React Native and Kotlin independently replace full histories. A03, A04 and A07 remain launch blockers until every writer uses a shared operation boundary.

Proposed implementation:

1. Add an application-owned SQLite database and native repository. Transactions retain their IDs and account relationships. Store accounts, goals and recurring payment state in the same database so multi-entity commands commit together.
2. Expose explicit native bridge commands for create, update, delete, transfer, goal contribution, subscription payment, restore and consistent snapshot reads. Both notification/Quick Add services and React Native call this repository. Assign operation IDs for retry deduplication and unique notification occurrence keys.
3. Increment a stored integer revision inside each database transaction. Return committed state/revision only after success. Read snapshots and revision in a single read transaction. Move React persistence out of state updater callbacks, await commands in all UI/AI/voice callers, and preserve input on error.
4. Migrate existing AsyncStorage records in one transaction after validating types, unique IDs and account references. Preserve original JSON bytes as a recovery backup. Verify record counts, IDs and totals before writing the migration-complete marker. If validation fails, leave the source untouched and refuse automatic migration.
5. Switch every writer together only after migration succeeds. Do not dual-write the two stores. Prevent older binaries from overwriting the migrated store. Coordinate the native runtime version with deployment so an OTA update cannot select a bridge absent from the installed binary.
6. Provide an explicit recovery/export route to validated original backup data. A failed migration rolls back and keeps the old source. Reverting to an older binary after new records exist requires a validated export of the new store; it cannot simply restore a stale backup.

Required verification: native/JS interleavings, duplicate delivery and retries, multi-entity rollback, process termination before/after commit, corrupted source, migration restart, import/restore, and real-device notification/Quick Add/AI flows. Node tests alone cannot establish these guarantees.

This is a proposed storage migration requiring approval under the supplied brief. No migration of user financial data has been performed. It requires a new native build and is larger than the independent security/cache fixes.
