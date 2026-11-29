# ZENO FINANCE — COMPLETE ARCHITECTURE, PERFORMANCE & DATA OPTIMIZATION AUDIT REPORT

> **Document:** `zeno_performance_architecture_audit.md`  
> **Date:** November 25, 2026  
> **Status:** AUDIT ONLY (No code modifications, migrations, or dependencies installed)  
> **Scope:** Full-stack Architecture, React Native / Hermes Engine, Android Kotlin Native Layer, Storage Engines, State Lifecycles, and Asset Analysis.

---

## 1. Executive Summary

Zeno Finance is an offline-first personal financial management application built on React Native 0.81.5, Expo SDK 54, and Android Kotlin native extensions. Financial data is kept strictly on-device to respect user privacy, while remote cloud infrastructure (Supabase Auth and PostgreSQL) is reserved exclusively for identity authentication, waitlist entitlements, and DPDP Act privacy consent records.

### Key Audit Conclusions

1. **Strong Architectural Foundations Already in Place:**
   - On-device Kotlin notification interceptors (`UpiNotificationListenerService.kt`) parse UPI transactions with **0ms network overhead** and execute persistent deduplication in SharedPreferences and SQLite without spinning up the JavaScript engine.
   - Core analytics and merchant normalization use pure deterministic functions that execute in sub-millisecond time.
   - Screen-level memoization (`useMemo`, `useCallback`) is widely present across major views (`HomeScreen`, `SpendingScreen`, `ExpensesScreen`).

2. **The 3 Critical Performance Bottlenecks Identified:**
   - **P0-1: Startup Splash Held by Remote Supabase Network Calls:** The app entry layout (`_layout.tsx`) holds the native splash screen until `isAppReady` is true. `AuthContext.tsx` awaits remote Supabase profile and entitlement queries before resolving `authLoading`. On slow cellular or high-latency networks, a user is blocked from viewing their **local offline financial data** while waiting for cloud round-trips.
   - **P0-2: Double-Serialization Storage Bottleneck:** AsyncStorage stores transactions as a single monolithic JSON string under `@pocketflow/transactions` and simultaneously replicates them under `@pocketflow/expenses` for legacy compatibility. Adding or editing a single transaction parses and re-serializes the entire multi-megabyte history across the React Native bridge. At 10,000 transactions, every write rewrites ~5.4 MB of JSON into SQLite.
   - **P0-3: AppState Foreground Hydration Cascade:** Every time the app transitions from background to foreground (`AppState === "active"`), `FinanceContext.tsx` unconditionally invokes `loadData()`, which re-reads all 19 AsyncStorage keys, runs `JSON.parse` on the entire historical dataset, and updates 19 state variables—triggering an unneeded re-render across all 45 consuming components even when no data has changed.

3. **Asset & Bundle Overhead:**
   - The bundled `assets/` directory weighs **45.92 MB**. This includes **9.94 MB** in two uncompressed MP4 tutorial videos (`Quick ADD.mp4` and `smart auto Track .mp4`) and over **20 MB** of uncompressed, duplicated 1.2–1.5 MB mascot PNGs whose WebP equivalents are already bundled and utilized by `MASCOT_MAP`.

---

## 2. Existing Architecture Map

```text
========================================================================================
                                ZENO FINANCE ARCHITECTURE
========================================================================================

                           +-------------------------------+
                           |      Android Operating System |
                           +---------------+---------------+
                                           |
                 [SMS / UPI Notifications] | [Hardware Vol Down / Shortcut]
                                           v
                  +------------------------------------------------+
                  |           Android Kotlin Native Services       |
                  |  - UpiNotificationListenerService.kt           |
                  |  - QuickAddAccessibilityService.kt             |
                  |  - ZenoMomentsEngine.kt / ZenoOverlayManager   |
                  +------------------------+-----------------------+
                                           |
                                [Direct SQLite RW]
                                           v
+--------------------+            +--------------------------------+
| Remote Cloud       |            | Local Native SQLite DB         |
| - Supabase Auth    |            | (RKStorage / catalystLocal)    |
| - Express Backend  |            | Key-Value JSON Tables:         |
| - Drizzle / PG     |            |  - @pocketflow/transactions    |
+---------+----------+            |  - @pocketflow/accounts        |
          |                       |  - @pocketflow/categories      |
          | (JWT Auth Only)       +---------------+----------------+
          v                                       |
+------------------------------------+            | (AsyncStorage Bridge)
| React Native Runtime (Hermes 0.81) |            |
|                                    v            v
|   +-----------------------------------------------+
|   | Global Context Layer                          |
|   |  - AuthContext.tsx    (Session, Entitlements) |
|   |  - FinanceContext.tsx (19 States, 45 Consumers)|
|   |  - WalkthroughContext (UI Guidance)           |
|   +-----------------------+-----------------------+
|                           |
|                           v
|   +-----------------------------------------------+
|   | Expo Router Navigation Stack (app/)           |
|   |  - (tabs)/index.tsx     [Home / Wallets]      |
|   |  - (tabs)/expenses.tsx  [Transactions List]   |
|   |  - spending.tsx         [Spending Analytics]  |
|   |  - financial-rhythm.tsx [Heatmap / Streaks]   |
|   |  - (tabs)/budgets.tsx   [Budget Progress]     |
|   |  - (tabs)/profile.tsx   [Settings / Consents] |
|   +-----------------------------------------------+
+---------------------------------------------------------------------------------------
```

### Data Boundaries & Ownership
- **Local Financial Truth:** `AsyncStorage` (`RKStorage` SQLite database on Android). All accounts, balances, transactions, budgets, and categories reside 100% locally.
- **Remote Truth:** Supabase PostgreSQL (`public.profiles`, `public.entitlements`, `public.privacy_consents`). Stores zero transaction or financial balance data.
- **Read/Write Coordination:** Kotlin native writes directly to the local SQLite database via `StorageHelper.kt`. The React Native runtime reads via `AsyncStorage.getItem` on boot and on foreground resume.

---

## 3. Startup Lifecycle Analysis

### Initialization Chronology (App Boot Sequence)

| Stage | Operation | File & Function | Blocking Render? | Dependency |
|---|---|---|---|---|
| **1** | Native Sentry SDK Init | `app/_layout.tsx:5` | Yes | Local |
| **2** | Prevent Splash Autohide | `app/_layout.tsx:51` (`SplashScreen.preventAutoHideAsync()`) | Yes | Native Splash |
| **3** | Load Inter Fonts | `app/_layout.tsx:329` (`useFonts`) | Yes (returns `null` if not loaded) | Local TTF/OTF |
| **4** | AuthContext Boot | `context/AuthContext.tsx:81` (`initializeAuth`) | Yes (`authLoading`) | Local SecureStore + **Remote Network** |
| **5** | Fetch Remote Supabase Profile & Entitlements | `context/AuthContext.tsx:50` (`loadUserData`) | **YES (Blocks `isAppReady`)** | **Remote Cloud API** |
| **6** | FinanceContext Hydration | `context/FinanceContext.tsx:889` (`loadStoredData`) | Yes (`loading`) | 19 AsyncStorage Reads |
| **7** | Full JSON Deserialization | `context/FinanceContext.tsx:915` (`JSON.parse`) | Yes | JS Thread CPU |
| **8** | Category Visual Migration Loop | `context/FinanceContext.tsx:925` | Yes | JS Thread CPU |
| **9** | Background Mascot Preload | `utils/mascotPreloader.ts:11` (`preloadMascots`) | No (`void`) | Disk I/O & Memory Cache |
| **10**| Native Splash Hide | `app/_layout.tsx:121` (`SplashScreen.hideAsync()`) | Triggers once `isAppReady === true` | Waiting on Stages 4, 5, 6, 7 |
| **11**| Home Screen Mount | `app/(tabs)/index.tsx:245` | Displays first useful content | JS Thread Render |

### Specific Findings

1. **[CONFIRMED] Remote Network Call Blocks First Local Frame:**
   - In `artifacts/mobile/context/AuthContext.tsx` lines 83–90:
     ```typescript
     if (state.accessState === "authenticated" && state.session) {
       setSession(state.session);
       setUser(state.user);
       setAccessState("authenticated");
       await loadUserData(state.session); // Network call to Supabase!
     }
     setIsLoading(false);
     ```
   - In `artifacts/mobile/app/_layout.tsx` lines 115–121:
     ```typescript
     const isAppReady = !loading && !authLoading;
     if (!isAppReady) return null; // Native splash remains visible
     SplashScreen.hideAsync().catch(() => {});
     ```
   - **Impact:** An authenticated user on an offline subway or poor cellular connection is trapped on the splash screen waiting for Supabase HTTP timeouts before local transactions appear.

2. **[CONFIRMED] Sentry Session Replay at Startup:**
   - `app/_layout.tsx:18` initializes `Sentry.mobileReplayIntegration()`. On lower-end Android devices, frame capturing hooks incur measurable CPU overhead during initial JS bundle evaluation.

3. **[CONFIRMED] 19 Monolithic AsyncStorage Hydrations:**
   - `FinanceContext.tsx:889` executes a `Promise.all` across 19 keys. The transactions array and duplicate expenses array are completely deserialized before rendering the first frame.

---

## 4. State Management & FinanceContext Audit

### State Variables in FinanceContext (4,181 Lines)
`FinanceContext.tsx` maintains **19 distinct state variables** inside a single provider:
`expenses`, `categories`, `settings`, `paymentMethods`, `accounts`, `transactions`, `savingsGoals`, `recurringPayments`, `quickAddSettings`, `notifications`, `privacyConsents`, `privacyRequests`, `nominee`, `privacyAuditEvents`, `policyVersion`, `authState`, `onboardingState`, `merchantRules`, `celebrationExpense`, `merchantMemoryPrompt`.

### Subscriber Scope
- **45 Components and Screens** directly call `useFinance()`.
- Every time any state variable changes (e.g. an unread notification count increment or a single transaction addition), `FinanceProvider` instantiates a new value object:
  ```typescript
  // FinanceContext.tsx:4110
  <FinanceContext.Provider value={{ ... }}>
  ```
- Because context is monolithic, all 45 consumers receive the new object reference. Components without granular `React.memo` or targeted prop extraction immediately re-render.

### Rerender Behavior When Adding a Transaction
When `addTransaction(...)` is called:
1. `setTransactions` triggers.
2. `setExpenses` triggers (legacy duplicate).
3. `balancesIndex` recomputes (`useMemo` over all transactions).
4. `ThemedApp` in `_layout.tsx` re-renders (because it consumes `useFinance` for `useFinancialNotifications`).
5. `HomeScreen` (`app/(tabs)/index.tsx`) re-renders:
   - Re-runs `totalBalance` useMemo.
   - Re-sorts `latestTransactions` (`[...transactions].sort(...)`).
6. `SpendingScreen`, `BudgetsScreen`, `WalletDeck`, `FinancialRhythm` re-render if mounted in the tab stack.

---

## 5. Local Data Storage Audit

### Storage Architecture
- Zeno uses `@react-native-async-storage/async-storage` (version `2.2.0`).
- On Android, AsyncStorage is backed by an internal SQLite database (`RKStorage.db` / `catalystLocalStorage` table).
- However, React Native interacts with it as a **coarse key-value store** containing serialized JSON strings.

### Payload & Scaling Analysis

| Transaction Count | JSON String Size | Stringify Duration | Parse Duration | Write Cost Per New Txn | Scalability Assessment |
|---|---|---|---|---|---|
| **100** | 26.7 KB | 0.19 ms | 0.13 ms | ~53 KB (2 keys) | Excellent |
| **1,000** | 269.9 KB | 0.86 ms | 1.06 ms | ~540 KB (2 keys) | Smooth |
| **5,000** | 1.36 MB | 3.86 ms | 5.03 ms | ~2.72 MB (2 keys) | Noticeable hitch on mobile Hermes |
| **10,000** | 2.72 MB | 8.14 ms | 17.28 ms | ~5.44 MB (2 keys) | UI frame drop on low/mid Android |
| **50,000** | 13.36 MB | 52.5 ms | 52.0 ms | ~26.7 MB (2 keys) | Severe UI freeze (100–300ms on mobile) |

*Measurements taken via synthetic benchmark suite in `artifacts/mobile/tests/runBenchmark.ts` on Node.js/V8 (mobile Hermes typically exhibits 2× to 4× higher parse/serialization latency).*

### Dual-Key Replication Issue
In `FinanceContext.tsx:2143` and `2167`:
```typescript
// Every addTransaction writes TWO complete copies of history:
void AsyncStorage.setItem(KEYS.transactions, JSON.stringify(next));
void AsyncStorage.setItem(KEYS.expenses, JSON.stringify(next));
```
Writing two 2.7 MB strings on every transaction double-taxes the Android storage I/O bus and memory buffers.

---

## 6. Data Caching Audit

### Existing Caches
1. **`balancesIndex` (`FinanceContext.tsx:2654`):**
   - **Type:** In-memory `useMemo` map (`Map<string, number>`).
   - **Effectiveness:** Computes account balances and total balance in O(N).
   - **Weakness:** Invalidated completely on any change to `accounts` or `transactions`. It does not support O(1) delta updates when a single transaction is added.
2. **`debouncedQuery` (`app/(tabs)/expenses.tsx:136`):**
   - **Type:** 200ms debounce timer on search text.
   - **Effectiveness:** Prevents re-filtering the list on every raw keystroke.
3. **Mascot Image Cache (`utils/mascotPreloader.ts`):**
   - **Type:** Expo Image memory-disk prefetch.
   - **Effectiveness:** Ensures instant display of mascots once loaded.

### What is Missing from Caching?
- **No Monthly Aggregate Cache:** Monthly spending totals and category totals are re-calculated from raw transactions on every view.
- **No Revision Token / Dirty Flag in Storage:** Resuming the app triggers full re-reading of 19 storage keys because the app cannot check whether the underlying SQLite table was modified by a background service.

---

## 7. Spending Analytics Performance

### Aggregation Mechanism in `utils/dailySpend.ts`
`calculateSpendingAnalytics` handles multi-period analytics (Daily, Weekly, Monthly, Yearly).
- **Current Algorithm:**
  ```typescript
  // dailySpend.ts:659
  const periodTransactions = transactions
    .filter((tx) => isEligibleExpenseInRange(tx, currentStart, currentEnd))
    .sort((a, b) => dateB.localeCompare(dateA));
  ```
- **Finding:** Every period switch or anchor date change (`handlePrevPeriod`, `handleNextPeriod`) performs two full O(N) filter passes over the complete unindexed transactions array (one for the current period and one for the previous comparison period).
- **Benchmark:**
  - 1,000 txns: 0.2 ms
  - 10,000 txns: 0.5 ms
  - 50,000 txns: 1.6 ms
- **Verdict:** For normal datasets (< 5,000 txns), this is adequately fast in JavaScript. However, because it runs inside `useMemo` on `SpendingScreen`, any unrelated state update in `FinanceContext` forces a full re-filtering pass unless `transactions` reference remains strictly stable.

---

## 8. Financial Rhythm & Insights Audit

### Heatmap & Streak Computation (`utils/financialRhythm.ts`)
- In `hooks/useFinancialRhythm.ts`:
  1. `generateHeatmapMatrix` iterates over all transactions to populate day buckets for 18 weeks (126 cells).
  2. `calculateRhythmStats` independently iterates over all transactions to compute streaks, total check-ins, and daily averages.
  3. `generateMonthlyRecords` independently iterates over all transactions to group daily expenses by month.
- **Finding:** A single transaction update causes three independent full-history scans. While not catastrophic for small transaction counts, sharing a single pre-grouped date map would reduce CPU cycles by 66%.

---

## 9. Transaction History List Performance

### FlatList Implementation (`app/(tabs)/expenses.tsx`)
- **Virtualization:** Uses `FlatList` with `windowSize`, `maxToRenderPerBatch`, and `onEndReached` pagination:
  ```typescript
  // expenses.tsx:208
  const visibleGroups = useMemo(() => groups.slice(0, pageLimit), [groups, pageLimit]);
  ```
- **Bottleneck Identified:**
  Although the UI only renders 30 date groups initially, **the entire unpaginated transaction history is filtered, string-matched, sorted, and grouped in memory before slicing:**
  ```typescript
  // expenses.tsx:141-192
  const filtered = useMemo(() => { ... items.filter(...).sort(...) }, [...]);
  const groups = useMemo(() => groupByDate(filtered), [filtered]);
  ```
  At 10,000 transactions, grouping and sorting the entire dataset takes ~15–25ms on Hermes before the first 30 items can be displayed.

---

## 10. Native Android Performance

### Background UPI Notification Service (`UpiNotificationListenerService.kt`)
- **Architecture Quality: EXCELLENT.**
  - Zero JS runtime overhead: Parses SMS and notifications on-device using regex in Kotlin.
  - Persistent deduplication: Maintains recent payment keys in SharedPreferences with time-based pruning.
  - Database access: Opens Android's internal `RKStorage.db` directly to query existing transactions without starting React Native.
- **Identified Risk:**
  In `StorageHelper.kt:320-375`, saving an auto-tracked transaction reads the full JSON string from SQLite, constructs a new `JSONArray`, prepends the transaction, and writes the entire string back. If the user has 10,000 transactions, the Android background notification listener parses and writes a 2.7 MB JSON string on the Android thread.

---

## 11. Network & Backend Performance

### Supabase & API Server
- **Server:** Express backend (`artifacts/api-server/`) with `@supabase/supabase-js` and Drizzle ORM.
- **Database:** PostgreSQL schemas (`profilesTable`, `entitlementsTable`, `privacyConsentsTable`).
- **Audit Findings:**
  - `GET /v1/me/entitlements` evaluates promotional rewards idempotently.
  - RLS policies on Supabase tables enforce that users only access rows where `auth.uid() = id`.
  - **Issue:** Mobile `AuthContext.tsx` treats entitlement checks as synchronous startup blockers rather than non-blocking background validations.

---

## 12. Asset & Bundle Analysis

### Asset Breakdown (`artifacts/mobile/assets`)
- **Total Asset Size:** **45.92 MB**

| Asset Category | File Count | Total Size | Issue |
|---|---|---|---|
| **Tutorial Videos** | 2 | 9.94 MB | Embedded MP4 videos (`Quick ADD.mp4`, `smart auto Track .mp4`) in app bundle. |
| **Uncompressed Mascot PNGs** | 24 | ~22.4 MB | High-res PNGs (1.2–1.5 MB each) existing alongside modern WebP equivalents. |
| **Active WebP Mascots** | 20 | ~3.8 MB | Actively used by `MASCOT_MAP` in `MascotGuide.tsx`. |
| **Icons & Logos** | 48 | ~9.7 MB | Bank logos, merchant vectors, category icons. |

### Unused Package in `package.json`
- `expo-location`: Declared in `devDependencies`, imported by **0 files** in the entire mobile project.

---

## 13. Reliability and Data Integrity

### Findings
1. **[CONFIRMED] Atomic SQLite Transactions in Native Storage:**
   - In `StorageHelper.kt:372`, native writes wrap operations in `target.db.beginTransaction()` and `setTransactionSuccessful()`. Power loss during an auto-track event does not corrupt the database.
2. **[CONFIRMED] Local Financial Data Preserved on Sign-Out:**
   - In `FinanceContext.tsx:3847`, `signOut` removes only `KEYS.authState`, leaving `KEYS.transactions`, `KEYS.accounts`, and `KEYS.categories` completely intact.
3. **[CONFIRMED] Concurrency Hazard:**
   - If a background notification arrives and writes via `StorageHelper.kt` while the user is actively adding a transaction in React Native via `FinanceContext.tsx`, both read-modify-write cycles can race, potentially overwriting one transaction.

---

## 14. Production Checklist Review (103 Considerations)

| Category | Classification | Evidence & Status |
|---|---|---|
| **Database Indexes** | Implemented Correctly | Remote PostgreSQL has `idx_profiles_email`, `idx_privacy_consents_user_purpose`. Local SQLite uses primary key index on `key`. |
| **N+1 Queries** | Implemented Correctly | Backend queries use single Drizzle joins; no N+1 query patterns found. |
| **Local Data Caching** | Needs Improvement | `balancesIndex` exists but full monthly and daily aggregates are recomputed. |
| **Cache Invalidation** | Needs Improvement | Resuming app forces full hydration without revision tokens. |
| **Startup / Cold Starts** | Needs Improvement | Remote Supabase network calls block native splash screen release. |
| **List Virtualization** | Implemented Correctly | `FlatList` with windowing is used, but in-memory sorting/grouping is unpaginated. |
| **Offline Privacy** | Implemented Correctly | Financial transactions are strictly local-first and never transmitted to server. |
| **Bundle Size** | Needs Improvement | 45.9 MB assets folder contains duplicate PNGs and embedded tutorial MP4s. |
| **Error Tracking** | Implemented Correctly | Sentry is configured with error boundaries and breadcrumbs. |

---

## 15. Optimization Scorecard

| Area | Score (0–5) | Evidence | Main Issue | Priority |
|---|---|---|---|---|
| **Startup** | **2 / 5** | `app/_layout.tsx:115`, `AuthContext.tsx:83` | Remote Supabase network calls block splash screen release. | **P0** |
| **Local Storage** | **2 / 5** | `FinanceContext.tsx:2143`, `StorageHelper.kt:320` | Full JSON array serialized twice on every single transaction write. | **P0** |
| **State Management**| **2 / 5** | `FinanceContext.tsx:889` (19 states, 45 consumers) | Monolithic context causes cascade re-renders on any state update. | **P1** |
| **Cache Invalidation**| **2 / 5** | `FinanceContext.tsx:1141` | Resuming app (`AppState === "active"`) re-reads and re-parses all 19 keys. | **P1** |
| **Assets & Bundle** | **2 / 5** | `artifacts/mobile/assets` (45.9 MB) | 10 MB embedded tutorial MP4s and duplicate 1.5 MB uncompressed PNGs. | **P1** |
| **Spending Analytics**| **3 / 5** | `dailySpend.ts:659` | Linear scans over all transactions on period switch, though fast < 5k txns. | **P2** |
| **Transaction Lists** | **3 / 5** | `expenses.tsx:141` | Virtualized `FlatList`, but full history sorted and grouped in memory. | **P2** |
| **Native Android** | **4 / 5** | `UpiNotificationListenerService.kt` | Excellent native background parsing and persistent deduplication. | **P3** |
| **Network & API** | **4 / 5** | `api-server/src/routes/me.ts` | Clean Drizzle queries, strict RLS, DPDP compliance. | **P3** |
| **Reliability** | **4 / 5** | `StorageHelper.kt:372`, `FinanceContext.tsx:3847` | Native SQLite transactions protect against mid-write crashes. | **P2** |
| **Monitoring** | **4 / 5** | Sentry, PostHog, benchmark comparison suites | Robust error tracking; session replay can be tuned. | **P3** |

---

## 16. Identified Bottlenecks & Priority Ranking

| ID | Priority | Bottleneck | File / Function | User Impact | Complexity |
|---|---|---|---|---|---|
| **P-001** | **P0** | Remote Supabase network calls hold native splash screen | `AuthContext.tsx:83`, `_layout.tsx:115` | App hangs on splash screen when offline or on slow cellular networks. | Low |
| **P-002** | **P0** | Monolithic JSON rewrite of full transaction history on every write | `FinanceContext.tsx:2143`, `StorageHelper.kt:320` | Storage write latency and CPU spikes scale linearly as transaction count grows. | Medium |
| **P-003** | **P1** | Foreground `AppState` resume unconditionally re-hydrates all 19 keys | `FinanceContext.tsx:1141` | UI stutters or freezes when user returns from another app or phone call. | Low |
| **P-004** | **P1** | Duplicate uncompressed mascot PNGs and embedded MP4 tutorial videos | `artifacts/mobile/assets/` (45.9 MB) | App install size is inflated by over 30 MB. | Low |
| **P-005** | **P1** | Monolithic FinanceContext re-renders 45 consumer components | `FinanceContext.tsx:4110` | Unnecessary re-rendering of inactive tab screens during transaction entry. | Medium |
| **P-006** | **P2** | In-memory sorting and grouping of full transaction history in Expenses list | `expenses.tsx:141-192` | Search typing lag and tab switch delay when history exceeds 5,000 transactions. | Medium |
| **P-007** | **P2** | Repeated full-array scans in Financial Rhythm heatmap and stats | `utils/financialRhythm.ts:285` | 3 sequential loops over all transactions when viewing Financial Rhythm. | Low |
| **P-008** | **P3** | Unused `expo-location` package in dependencies | `artifacts/mobile/package.json` | Negligible, clean-up item. | Low |

---

## 17. Recommended Optimizations (Target Architecture)

```text
========================================================================================
                             PROPOSED TARGET ARCHITECTURE
========================================================================================

1. Non-Blocking Startup:
   Native Splash Dismisses Immediately When Local Storage Hydrates
   [Local Storage Ready] ---> Hide Splash Screen ---> Render Home Dashboard
   [Remote Supabase API] ---> Background Async Fetch ---> Silently Sync Profile/Entitlements

2. Revision-Token Storage Synchronization:
   StorageHelper / FinanceContext writes a 64-bit integer timestamp: "@pocketflow/storage_revision"
   On AppState 'active':
     Read only "@pocketflow/storage_revision"
     If revision == localRevision: SKIP loadData() (0ms CPU, 0 Rerenders!)

3. Asset Optimization:
   Remove redundant 1.5MB PNGs (MASCOT_MAP already uses .webp)
   Stream or compress embedded 10MB tutorial MP4s via on-demand asset loading

4. Context Splitting:
   Split monolithic FinanceContext into:
     - TransactionContext (transactions, balances, getAccountBalance)
     - SettingsContext (settings, appearance, privacy)
     - GoalsAndBudgetsContext (savingsGoals, categoryBudgets, recurring)
```

---

## 18. Phased Implementation Roadmap

### Phase A: Critical Startup & Foreground Hydration (P0 & P1)
- **Goal:** Eliminate splash hang on slow connections and remove foreground resume stutter.
- **Tasks:**
  1. Decouple `authLoading` in `AuthContext.tsx`: Allow cached session/guest identity to immediately mark `isAppReady = true`. Perform profile and entitlement fetches asynchronously in the background.
  2. Implement `@pocketflow/storage_revision` integer token in `FinanceContext.tsx` and `StorageHelper.kt`. On `AppState === "active"`, compare revision token and skip `loadData()` if unchanged.
- **Risk:** Very low; purely optimizes scheduling without altering data formats.

### Phase B: Asset & Bundle Trimming (P1)
- **Goal:** Reduce app bundle size by ~30 MB (from 45.9 MB down to ~15 MB).
- **Tasks:**
  1. Remove duplicate uncompressed PNG mascots in `assets/images/mascots/` and `assets/images/Zeno-Mascot/` (keeping the active WebP assets).
  2. Compress or host the tutorial MP4 videos (`Quick ADD.mp4`, `smart auto Track .mp4`) or optimize them with H.264/AAC.
  3. Remove unused `expo-location` dependency from `package.json`.
- **Risk:** Zero risk; verified that `MASCOT_MAP` already references `.webp`.

### Phase C: Context Splitting & Derived Aggregates (P1 & P2)
- **Goal:** Minimize re-renders across the 45 consumers and accelerate analytics.
- **Tasks:**
  1. Split `FinanceContext` into targeted sub-contexts (`FinancialDataContext` vs `UserSettingsContext`).
  2. Store monthly spend summary snapshots to prevent re-filtering 10,000 transactions on every period navigation.
- **Risk:** Medium; requires updating consumer imports and running regression tests.

### Phase D: Transaction Storage Modernization (P2)
- **Goal:** Eliminate monolithic JSON serialization when transaction volume exceeds 10,000.
- **Tasks:**
  1. Cease dual-writing to legacy `KEYS.expenses` (only write to `KEYS.transactions`).
  2. Migrate from monolithic JSON string serialization to structured `expo-sqlite` tables with indexed columns (`date`, `category`, `accountId`).
- **Risk:** High; requires data migration test suite.

---

## 19. Benchmark Results Summary

### Measured Baseline on Synthetic Datasets

| Transaction Volume | Memory Size | Stringify | Parse | Dashboard Balance | Monthly Agg | Search "Starbucks" |
|---|---|---|---|---|---|---|
| **100 txns** | 26.7 KB | 0.19 ms | 0.13 ms | 0.71 ms | 0.15 ms | 0.10 ms |
| **1,000 txns** | 269.9 KB | 0.86 ms | 1.06 ms | 0.43 ms | 0.07 ms | 0.16 ms |
| **5,000 txns** | 1.36 MB | 3.86 ms | 5.03 ms | 2.45 ms | 0.29 ms | 2.05 ms |
| **10,000 txns** | 2.72 MB | 8.14 ms | 17.28 ms | 1.19 ms | 0.48 ms | 1.50 ms |
| **50,000 txns** | 13.36 MB | 52.5 ms | 52.0 ms | 12.2 ms | 1.60 ms | 6.50 ms |

*All benchmarks executed locally using Node.js performance APIs and synthetic transaction generators in `artifacts/mobile/tests/runBenchmark.ts`.*

---

## 20. Conclusion — Top 5 Recommendations to Implement First

1. **Unblock Native Splash Screen from Remote Network Calls (`AuthContext.tsx`):**
   Allow local offline financial data to render immediately. Do not wait for remote Supabase profile/entitlement HTTP requests before dismissing the splash screen.
2. **Implement Storage Revision Token for Foreground Resumes (`FinanceContext.tsx`):**
   Prevent the expensive 19-key re-read and JSON parsing cycle whenever the user resumes or switches back to Zeno.
3. **Purge 30 MB of Redundant Assets from Mobile Bundle:**
   Remove duplicate uncompressed PNGs and optimize the two embedded MP4 tutorial videos.
4. **Halt Duplicate Writes to Legacy `KEYS.expenses`:**
   Halve the storage I/O and serialization cost on every transaction write by maintaining only `KEYS.transactions`.
5. **Split Monolithic `FinanceContext` into Granular Providers:**
   Isolate high-frequency transaction updates from settings, consents, and walkthrough states to prevent re-rendering 45 components simultaneously.
