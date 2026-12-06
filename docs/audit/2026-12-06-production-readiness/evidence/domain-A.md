# Agent A findings — Data core, persistence, sync, auth, shared libs

Repo `D:\Documents\tryPython\superhabits` @ `6b85786b` (main). Read-only audit. Scratch evidence in this
session folder: `agent-A-hydrate-bench.mjs` / `.out.txt`, `agent-A-inspect-bench.cjs` / `.out.txt`.

## Coverage

- **Read fully:** `core/db/client.ts`, `core/db/transactions.ts`, `core/db/sqliteWriter.ts`,
  `core/db/databaseActivity.ts`, `core/db/appMeta.ts`, `core/db/todoRecurrenceMigration.ts`,
  `core/sync/sync.engine.ts`, `core/sync/syncPersistence.ts`, `core/sync/syncedMutation.ts`,
  `core/storage/dbOwnership.ts`, `core/storage/storageSafety.ts`, `core/storage/storageSentinel.ts`,
  `core/storage/StorageSafetyHost.tsx`, `core/auth/restoreSession.ts`, `core/providers/AppProviders.tsx`,
  `core/providers/localDbPhase.ts`, `core/providers/bootstrapErrorMessage.ts`, `core/providers/remotePhase.ts`,
  `app/_layout.tsx`, `lib/cloudAccount.ts`, `lib/supabase.ts`, `lib/supabaseAuthOptions.ts`, `lib/time.ts`,
  `lib/id.ts`, `lib/validation.ts`, `lib/numericInput.ts`, `lib/pendingLocalWork.ts`,
  `lib/useForegroundRefresh.ts`, `lib/foregroundListeners.ts`, `lib/useGuardedAsyncRefresh.ts`,
  `lib/snapshotSequencer.ts`, `lib/submitGuard.ts`, `lib/editableDraft.ts`, `lib/preferencePrecedence.ts`,
  `lib/portableOwnerFingerprint.ts`.
- **Skimmed (how):** `core/auth/account.data.ts` (1–366, all but tail), `core/auth/account.domain.ts`
  (60–369, decision table), `core/auth/accountCoordinator.ts` (1–140, 260–520, 600–760, 892–1086:
  bootstrap/refresh/protect/requestRecovery/verifyRecovery start/reconcile), `core/sync/supabase.adapter.ts`
  (1–200, 440–700: gating, push, upsert), `core/sync/restore.coordinator.ts` (130–200, 300–500: remote
  gating, preview, restore entry), `lib/importOrigin.ts` (claim rules), `lib/checksum.ts` (algorithm +
  call sites), `lib/notifications.ts` (structure + trigger types), `core/simulation/dataBridge.ts`
  (contract + gate), `core/db/schema.sql` (header), `core/auth/account.types.ts` (table list),
  `core/backup/backupCheckpoint.ts` `runBackupMaintenance` and `core/backup/backupBackfill.ts`
  `ensureBackupBackfill` (local-only gating only), `core/linked-actions/linkedActions.data.ts` /
  `linkedActions.engine.ts` (raw-write sites only), `features/settings/SettingsScreen.tsx` /
  `settingsShared.ts` / `SettingsBackupSection.tsx` (how core state is surfaced), vendor
  `node_modules/expo-sqlite` (`src/SQLiteDatabase.ts` transactions, `web/worker.ts`,
  `web/WorkerChannel.ts`, `web/wa-sqlite/AccessHandlePoolVFS.js`, native sources grep for busy handling),
  `tests/integration/transactionsConcurrency.test.ts` and `storageWriteFailure.test.ts` (what the doubles
  model), `@react-native-community/netinfo` default config.
- **Not read (why):** `core/sync/outboxAttempts.ts`, `syncBatching.ts`, `syncErrors.ts`,
  `restore.types.ts`, `core/sync/__tests__/supabase.adapter.test.ts` (T3-only push mechanics; time budget);
  `restore.coordinator.ts` 500–602 and `accountCoordinator.ts` 140–260, 520–600, 760–892 (T3 restore
  execution / protection verify tail — so Q6 is only partially covered, see Open questions);
  `core/db/types.ts`, `core/db/migrations/*` (reference SQL, not executed), `core/simulation/dataBridge.stub.ts`,
  `lib/rewardFeedback.ts`, `lib/expoNotifications(.web).ts`, `lib/notificationConstants.ts`,
  `lib/horizontalScrollViewportStyle.ts` (presentational / thin wrappers).

## Findings

### A-01 — Local-only outbox is never drained, and startup hydrate is O(N²) on the main thread before the app opens

- Category: performance / reliability
- Severity: **High** · Target: T1 (also T2; T3 inherits the backlog)
- Verification: STATIC-CONFIRMED (algorithm + never-drained path) · timings INFERENCE (desktop Node benchmark) · Confidence: high
- Location: `core/sync/sync.engine.ts:177-230` (`hydrate`), `:256-270` (`replaceOrAppend`, `findIndex` at `:263`);
  `core/providers/AppProviders.tsx:228-231` (unbounded `await syncEngine.hydrate()`), `:490` (flush loop not started
  when `!supabase`); `core/sync/syncedMutation.ts:159-161` (every write upserts `sync_outbox`).
- Evidence:
  - Every backup-entity write lands a `sync_outbox` row in its own transaction (`runBackupMutation`), coalesced per
    `(entity, id)` (PK) — one row per **distinct record ever written**, not per write.
  - In T1 nothing removes them: `AppProviders.tsx:490` `if (!isRemoteEnabled() || !supabase) return;` never starts the
    flush loop; `removeOutbox` is only reached from a successful `flush()`. No pruning exists anywhere
    (grep of `sync_outbox` writers: only `syncPersistence.ts` upsert/remove and `account.data.ts` owner adoption).
  - Every boot, `hydrate()` loads the whole table and calls `replaceOrAppend` per row, which does
    `this.queue.findIndex((r) => dedupeKey(r) === key)` — a linear scan building a template string per element, so
    N rows cost N(N−1)/2 string builds, synchronously (no `await` inside the loop).
  - The loop sits in the bootstrap pipeline ahead of `setSyncHydrated`/account bootstrap; `BootstrapGate`
    (`AppProviders.tsx:663`) opens only on `authBootstrapReady`, which comes after it. It has no timeout and no retry. Queue growth itself is recorded as intentional (`.cursor/commands/audit.md:24`, `.cursor/rules/superhabits-rules.mdc:157-158`); the unrecorded part is the quadratic startup cost.
  - Benchmark replicating the loop (`agent-A-hydrate-bench.out.txt`, desktop Node/V8):
    N=5,000 → 0.48 s; 10,000 → 1.9 s; 20,000 → 7.6 s; 40,000 → 31 s. The repo's own mature corpus
    (`docs/testing/known-gaps.md:237`) has **4,933 pending outbox intents after 210 days**, i.e. ~8.5k/year for that
    synthetic user → ~1.5 s desktop after 1 year, ~6 s after 2, ~25 s after 4; a mid-range phone is typically several
    times slower than desktop V8.
  - A provider remount (CORR-A-05 shell reset) re-runs the whole bootstrap, including another full hydrate.
- Current behaviour: T1 startup freezes the UI thread on "Preparing local workspace" for a time that grows
  quadratically with history; the in-memory queue (N objects) is held for the session but never consumed in T1.
- Expected behaviour: startup cost independent of (or linear in) history; no work for a queue that cannot flush.
- Root cause: outbox is designed for a remote that does not exist in T1, and the in-memory queue uses an array scan as
  its index.
- Consequence: every long-term T1 user's cold start degrades every month; on low-end Android web the browser may show
  "page unresponsive". No data loss.
- Proposed resolution: (1) give `SyncEngine` a `Map<key, index>` (or keep `queue` as a `Map<key, SyncRecord>` in
  insertion order) so `replaceOrAppend` is O(1); (2) in builds with no Supabase client, have `hydrate()` load only
  `loadOutboxMaxRevision()` (the revision floor is the only thing writes need) and skip materialising the queue and
  attempt ledger. (Not recommended: dropping outbox writes in local-only builds and relying on `ensureBackupBackfill` —
  it returns `'done'` once `backup.scope_version` is current, so already-backfilled datasets would silently miss T1-era rows.)
- Acceptance criteria: hydrate of 50,000 synthetic outbox rows completes in < 200 ms in Node; local-only boot does not
  read `sync_outbox` rows beyond `MAX(revision)`; existing revision-floor tests still pass.
- Required tests: unit — `SyncEngine.hydrate` with 50k records under a time budget and correct dedupe/revision
  semantics; unit — local-only hydrate path sets `nextRevision` from `loadOutboxMaxRevision` and leaves the queue
  empty; e2e (optional) — boot a seeded 20k-row DB and assert `dbReady` → first section render under a ceiling.
- Effort: S (Map index) / M (local-only hydrate path) · Related: A-02, A-06, known-gaps.md:237 corpus

### A-02 — Every write on an unbound (local-only) dataset runs a ~30-query full-table account inspection inside the write transaction, then discards the result

- Category: performance
- Severity: **Medium** · Target: T1
- Verification: STATIC-CONFIRMED (path and query count) · cost NEEDS-RUNTIME (web) · Confidence: high
- Location: `core/sync/syncedMutation.ts:44-89` (`readSessionOwnerCandidate`, `resolveLocalSyncOwner`), `:117-133`
  (`runBackupMutationNow`), `:268` (settings path); `core/auth/account.data.ts:337-366` (`inspectLocalAccountDataState`).
- Evidence:
  - `runBackupMutationNow` reads `existingOwnerUserId = await getLocalDatasetOwner(transactionDb)` — `null` for every
    dataset created on the local-only build (no session can ever bind it; see A-06) — then calls
    `resolveLocalSyncOwner(transactionDb, sessionOwnerCandidate, null)`.
  - With a non-string owner it runs `inspectLocalAccountDataState(db)`: `countTable` over all 28
    `ACCOUNT_USER_TABLES` (16 of them `COUNT(*)` + two `SUM(CASE deleted_at …)`, i.e. full scans) plus three
    `sync_outbox` queries (two of them unindexed on `owner_user_id`) — inside the open write transaction, on every
    habit tap, todo edit, calorie log, etc.
  - In T1 `sessionOwnerCandidate` is always `null` (`getSupabaseSessionUserId()` returns `null` when `supabase` is
    null, `lib/supabase.ts:276-279`), so the function returns `null` whatever the inspection finds
    (`return sessionUserId;` at `:88`). The work is pure waste.
  - Native in-memory benchmark of the same query set (`agent-A-inspect-bench.out.txt`): ~1.4 ms at ~20k user rows,
    ~4 ms at ~80k. On web it is ~30 sequential worker round trips over OPFS inside the transaction; not measured.
- Current / Expected: per-write cost grows linearly with total history and lengthens the writer FIFO hold /
  Expected: O(1) owner resolution when no session candidate exists.
- Root cause: the pristine-dataset proof is computed before checking whether there is any session to adopt.
- Consequence: added latency on every write for every T1 user who started after 2026-12-01; rapid taps queue behind
  each other. Pre-T1 users with an owner binding skip it.
- Proposed resolution: in `resolveLocalSyncOwner`, `if (!sessionUserId) return null;` before the inspection (the
  inspection only exists to decide whether `sessionUserId` may be adopted). Keep the in-transaction recheck for the
  non-null case.
- Acceptance criteria: with `supabase === null`, a `runBackupMutation` issues no `COUNT(*)` against user tables;
  with a session candidate, behaviour is unchanged (existing account-adoption tests pass).
- Required tests: unit — spy on `db.getFirstAsync` and assert zero `COUNT(*)` statements for an unbound dataset with
  null session; existing `syncedMutation`/owner-adoption suites stay green.
- Effort: S · Related: A-01, A-06

### A-03 — A database the build cannot open is a dead end: wrong "another tab" copy, endless "Try again", no export path

- Category: reliability / ux / ops
- Severity: **Medium** · Target: T1, T2
- Verification: STATIC-CONFIRMED · Confidence: high
- Location: `core/db/client.ts:1083-1092` (head assertion), `:147-164`; `core/providers/AppProviders.tsx:201-220`,
  `:642-694` (`BootstrapGate`); `core/providers/bootstrapErrorMessage.ts:10-30`.
- Evidence:
  - If the stored `db_schema_version` is **higher** than this build's `EXPECTED_SCHEMA_VERSION = 27` (e.g. Vercel
    rollback of a deploy that contained migration 28, or a stale cached shell), every `if (version < N)` is skipped and
    the head check throws `Migration chain did not reach the expected schema version 27 (found 28)`.
  - The same dead end follows any migration block that throws deterministically on a user's data (e.g. the
    block-18 duplicate check) or the non-numeric-version guard (`:157-163`).
  - The error is not storage-shaped, so the web copy is `getDbBootstrapErrorMessage`: "This usually happens when the app
    is already open in another tab — close other super-habits tabs, then reload this page." That is false for these
    causes; "Try again" (`retryBootstrap`) repeats the same failure forever.
  - `BootstrapGate` renders only the message and the button; Settings → Portable data (the only T1 backup path) is
    a child that never mounts, so the user cannot export the data that is still intact on disk.
  - No downgrade/"newer schema" handling or record exists (grep for downgrade/newer schema: none in code or docs).
- Current / Expected: stuck, misdirected user with intact but unreachable data / Expected: a distinct "this database
  was created by a newer version — reload to update" message for `version > EXPECTED`, an honest "update failed" copy
  for migration errors, and a read-only escape hatch (raw export) that does not depend on the migrated schema.
- Root cause: bootstrap errors are funneled into one generic web copy; no failure mode is designed for a newer schema.
- Consequence: a single rollback of a migration-bearing deploy bricks the PWA for every user who already opened the
  newer build until the deploy is rolled forward; support burden; risk the user clears site data (destroying the only copy).
- Proposed resolution: in `runMigrations`, detect `version > EXPECTED_SCHEMA_VERSION` and throw a typed
  `SchemaNewerThanBuildError`; in `AppProviders` map it (and a typed `MigrationFailedError`) to dedicated copy; add a
  minimal "export raw database / tables as JSON" action on the error gate that opens the DB without migrating; document
  "never roll back a migration-bearing deploy; roll forward" in the release runbook.
- Acceptance criteria: a DB with `db_schema_version = 28` shows the newer-version copy (not the other-tab copy); the
  error gate offers an export that works on that DB.
- Required tests: unit — `getDatabase()` with stored version 28 rejects with the typed error; unit —
  `AppProviders` copy mapping; e2e — seed version 28 in OPFS, assert copy and export button.
- Effort: M · Related: none recorded

### A-04 — Writes outside the writer FIFO: on native they race a second connection with no busy handler; on web they join, and roll back with, whatever transaction is open

- Category: data-integrity / reliability / testing
- Severity: **Medium** · Target: T2 (Low for T1)
- Verification: STATIC-CONFIRMED (mechanism) · INFERENCE/NEEDS-RUNTIME (frequency) · Confidence: medium
- Location: `core/db/transactions.ts:59-71`; `core/db/sqliteWriter.ts:26-45`;
  `node_modules/expo-sqlite/src/SQLiteDatabase.ts:140-149`, `:174-195`, `:786-797`; raw base-handle writes in
  `core/linked-actions/linkedActions.data.ts:376-377` (`createLinkedActionEvent`), `:703-704`
  (`createLinkedActionExecution`), `:843-857` (`claimLinkedActionExecution`), `core/auth/accountCoordinator.ts:1014`
  (`adoptUnownedOutboxRows(db, …)`, T3); test doubles `tests/integration/transactionsConcurrency.test.ts:30-50`,
  `tests/integration/helpers/db.ts:120`.
- Evidence:
  - The FIFO covers only participants: `transactions.ts:41` "Standalone app_meta writes share this FIFO; raw SQL does not."
  - **Native:** `withSQLiteTransaction` uses `withExclusiveTransactionAsync`, which in expo-sqlite 55.0.20 opens a
    **new native connection per transaction** (`Transaction.createAsync` → `useNewConnection: true`) and runs a
    deferred `BEGIN`. expo-sqlite's own docs: "the other async write queries will abort with `database is locked`".
    Neither expo-sqlite's native sources (grep of `android/src`, `ios`, excluding `vendor/`) nor the app's bootstrap
    (`client.ts:20`, only `journal_mode = WAL`) set `busy_timeout`. A raw write on the main connection that overlaps a
    FIFO transaction fails immediately with SQLITE_BUSY — or, if the raw write started first, the user's transaction is
    the one that fails.
  - **Web:** `withTransactionAsync` is a plain `BEGIN … COMMIT` on the single shared worker connection; a raw write
    issued by another async flow while it is open executes inside it and is silently undone if it rolls back, while its
    caller saw success. Interleaved reads also see uncommitted rows.
  - The linked-action engine issues these raw writes post-commit, concurrently with other flows' FIFO transactions
    (example hypothesis, not traced: gamification awards via `withSQLiteTransaction` on the same user action).
  - The integration harness's "ios" double runs the "different connection" on the **same** better-sqlite3 handle
    (`transactionsConcurrency.test.ts:35-42`), so cross-connection locking is never exercised; the FIFO test at `:107`
    covers only `app_meta`.
- Current / Expected: a correctness boundary that depends on every writer remembering the FIFO / Expected: all writes
  serialized by construction on both platforms.
- Root cause: the serialization gate is opt-in, and native exclusive transactions run on a separate connection.
- Consequence: T2 — spurious "database is locked" failures in linked actions (recovered by startup replay) and,
  worse, occasional failed user writes. T1 — rare lost linked-action event/execution rows when an unrelated
  transaction rolls back (exactly-once guards and recovery limit the damage). Also contradicts the documented
  "DB singleton — never open a second connection" invariant.
- Proposed resolution: route every write through `withSQLiteWriter` (wrap `createLinkedActionEvent`,
  `createLinkedActionExecution`, `claimLinkedActionExecution`, `updateLinkedActionExecution`, and the coordinator's
  `adoptUnownedOutboxRows` call in `withSQLiteWriter`/`withSQLiteTransaction`); add a lint rule or wrapper so the
  tracked handle's `runAsync`/`execAsync` assert they run inside the FIFO; on native also set `PRAGMA busy_timeout`
  on the main connection and consider `BEGIN IMMEDIATE`. Precondition: first confirm none of these is reachable on the base handle from inside a transaction callback — wrapping such a call in `withSQLiteWriter` would deadlock (`transactions.ts:38-41`).
- Acceptance criteria: no production `runAsync`/`execAsync` on the base handle outside the FIFO (enforced by test or
  lint); a native-faithful double (two better-sqlite3 handles on one file, `timeout: 0`) passes concurrent
  linked-action + mutation scenarios.
- Required tests: integration — two-connection native double reproducing BUSY for a raw write during an exclusive
  transaction (fails before, passes after); web — raw linked-action write during a rolling-back transaction is not lost.
- Effort: M · Related: CORR-A-04 (`transactions.ts:43-48`)

### A-05 — Real browser storage-full failures likely reach users as a generic error, not the storage-full guidance

- Category: reliability / ux / testing
- Severity: **Medium** · Target: T1
- Verification: NEEDS-RUNTIME (parts STATIC-CONFIRMED) · Confidence: medium
- Location: `core/storage/storageSafety.ts:42-43`, `:78-90`, `:195-202`; `node_modules/expo-sqlite/web/WorkerChannel.ts:59-64`;
  `node_modules/expo-sqlite/web/wa-sqlite/sqlite-api.js:1098-1109`; `node_modules/expo-sqlite/web/wa-sqlite/AccessHandlePoolVFS.js:143-147`;
  `node_modules/expo-sqlite/src/SQLiteDatabase.ts:140-149`; tests `tests/integration/storageWriteFailure.test.ts:22,42`.
- Evidence:
  - STATIC: the worker boundary rebuilds errors as `new Error(error)` (`WorkerChannel.ts:64`), so `error.name`
    (`QuotaExceededError`) never survives on web; `classifyStorageError` can only match on message text.
  - UNVERIFIED (two branches): `jWrite` returns `SQLITE_IOERR` on a short write. If `accessHandle.write` instead throws
    `QuotaExceededError`, it is unknown whether the glue maps it to `SQLITE_IOERR` ("disk I/O error" — not matched by `QUOTA_MESSAGE` → `'unknown'`) or propagates the DOMException text ("The quota has been exceeded" — would match).
    (Only `SQLITE_FULL`'s "database or disk is full" matches.)
  - STATIC: expo's `withTransactionAsync` awaits `ROLLBACK` in its `catch` before rethrowing. When SQLite has already
    auto-rolled back (allowed for FULL/IOERR), `ROLLBACK` throws "cannot rollback - no transaction is active" and that
    error **replaces** the original. `account.data.ts:221-237` already works around this message.
  - The tests inject a JS `QuotaExceededError` from a `runAsync` wrapper, above the worker/VFS, so the real error shape
    is never exercised.
  - Same masking defeats `runRecoverableSettingsMutation`'s keep-local promise (`syncedMutation.ts:315-340`): after an
    auto-rollback, its inner `catch` continues, `COMMIT` fails, and the setting is lost.
- Current / Expected: likely "That change was not saved. Try again." on a full disk, leading to repeated retries /
  Expected: the CORR-A-02 storage-full copy pointing at Portable export.
- Root cause: the classification was designed against DOMException-shaped errors; the real web stack delivers SQLite
  text errors, possibly masked by a rollback error.
- Consequence: a user whose storage fills up is not told why writes fail or that they should export now.
- Proposed resolution: (1) in `withSQLiteTransaction`, call `withTransactionAsync` through a wrapper that captures the
  task's original error and rethrows it when the adapter's error is the "no transaction is active" rollback error;
  (2) extend classification to `disk I/O error`/`SQLITE_IOERR` **when** `navigator.storage.estimate()` shows near-quota
  (avoids misreporting real I/O faults); (3) add a runtime test.
- Runtime check to settle: Chromium DevTools → Application → Storage → "Simulate custom storage quota" (e.g. a few MB
  over current usage), then add a todo; capture the message that reaches `rethrowDurableWriteError` and the UI copy.
- Acceptance criteria: under simulated quota, the UI shows the storage-full copy; the original error is preserved when
  rollback fails.
- Required tests: unit — wrapper preserves the task error when `ROLLBACK` throws; e2e (Chromium, CDP storage quota
  override) — write under quota shows storage-full copy and leaves no partial row.
- Effort: M · Related: CORR-A-02

### A-06 — (latent) Every dataset created on the local-only build can never join cloud backup when cloud is re-enabled

- Category: correctness / architecture
- Severity: **Medium** · Target: T3 (latent for T1)
- Verification: STATIC-CONFIRMED · Confidence: high
- Location: `core/sync/syncedMutation.ts:62-89`; `core/auth/account.domain.ts:243-305` (`unownedOutboxCount > 0` branch),
  `:353-369`; `core/auth/accountCoordinator.ts:285-303` (`bootstrap`), `:600-633` (`requestRecovery`);
  `features/settings/SettingsBackupSection.tsx:508-510`.
- Evidence:
  - T1: no Supabase client → `sessionUserId` always null → `resolveLocalSyncOwner` returns null → no owner binding is
    ever written and every outbox row is unowned (`owner_user_id IS NULL`).
  - T3 boot of such a dataset: `ownerBinding = null`, `unownedOutboxCount > 0`, no session →
    `decideAccountState` returns `legacy_owner_unknown` with `shouldCreateAnonymous: false` (`account.domain.ts:292-305`),
    so `bootstrap` never creates a session. Settings shows "Recovery required" in danger tone.
  - No exit: `protect` needs a verified anonymous session; `canRecoverExisting` needs a pristine device;
    `requestRecovery` refuses a populated unbound device ("Account switching and merging are not supported yet",
    `accountCoordinator.ts:627-632`); `canRecoverImportedOwner` needs an import fingerprint.
  - This state is intentional for **legacy** unowned data (`tests/account.domain.test.ts:285-292`), but T1 now
    manufactures it for every new user. CLAUDE.md's "creates an anonymous session only for an empty or unbound dataset"
    is inaccurate for populated unbound datasets.
- Current / Expected: the whole T1 cohort is stuck at "Recovery required" on T3 / Expected: a deliberate,
  consented "start cloud backup for this device's data" path for datasets that never had an owner.
- Root cause: T1 produces "no owner evidence" by construction, and the fail-closed rule cannot tell "never had an owner"
  from "lost its owner".
- Consequence: T3 re-enable cannot onboard any user who started on T1; misleading danger copy.
- Proposed resolution: when T1 creates a dataset, write a durable marker (e.g. `app_meta.account.origin = 'local_only'`,
  set on first write while `isCloudAccountEnabled()` is false and the dataset is pristine). In T3, a dataset with that
  marker, no binding, no owned outbox rows and no import fingerprint may create an anonymous session and bind it on
  explicit user action ("Start cloud backup"), adopting unowned rows. Record the decision in `docs/HANDOFF.md` local-only
  section.
- Acceptance criteria: a dataset created with the flag off, then booted with the flag on, can reach `anonymous_ready`
  via one explicit action; legacy unowned datasets without the marker still get `legacy_owner_unknown`.
- Required tests: unit — `decideAccountState` with the marker; coordinator integration — T1→T3 transition binds and
  adopts outbox rows; regression — legacy unowned case unchanged.
- Effort: M · Related: A-01, A-02, AUD-SH01-B

### A-07 — Persistent-storage request is fire-and-forget and unconditional; the user is never told storage is evictable

- Category: reliability / ux / docs
- Severity: **Low** · Target: T1
- Verification: STATIC-CONFIRMED (code) · INFERENCE (impact) · Confidence: medium
- Location: `core/storage/StorageSafetyHost.tsx:78-81`; `core/storage/storageSafety.ts:301-333`.
- Evidence: `void requestPersistentStorage();` runs on every boot, including a brand-new empty profile. Its outcome
  (`granted`/`denied`/`unavailable`) is discarded. The docstring says it is called "after a successful bootstrap on a
  device that already holds user data", which the call site does not do. Pressure warnings fire only at ≥80 % of quota
  or < 50 MB free.
- Current / Expected: Firefox users may get a permission prompt on first visit with no context (likely denied), and no
  one learns their data is best-effort / Expected: request after the first meaningful content (or on first export),
  and surface a denied/unavailable outcome alongside the last-export age in Settings.
- Root cause: durability signal treated as silent best-effort.
- Consequence: in a build where manual export is the only backup, users on browsers that deny persistence can lose
  everything to eviction with no prior warning.
- Proposed resolution: gate the request on `hasUserData` (as documented); store the outcome; show a one-time notice
  plus a Settings line when persistence is denied/unavailable, linking to Portable export.
- Acceptance criteria: no `persist()` call on an empty profile; denied outcome produces a notice once.
- Required tests: unit — host calls persist only when user data exists; unit — denied outcome → notice.
- Effort: S · Related: CORR-A-02, A-05

### A-08 — Travel across time zones: frozen date keys vs re-bucketed timestamps; recent entries become "future" and uneditable after westward travel

- Category: correctness / ux
- Severity: **Low** · Target: T1, T2
- Verification: STATIC-CONFIRMED (edit refusal) · INFERENCE (cross-feature disagreement) · Confidence: medium
- Location: `lib/time.ts:20-25` (`toDateKey`), `:109-125` (`getUtcIsoRangeForLocalDateKeys`); `lib/validation.ts:181-192`
  (`validateConsumedDateKey`); `features/calories/calories.data.ts:35-42`; `features/calories/CaloriesScreen.tsx:573,724`.
- Evidence: date-key entities (`habit_completions.date_key`, `calorie_entries.consumed_on`, `daily_plans.date_key`) store
  the device-local calendar day at write time and never move. Timestamp entities (`pomodoro_sessions.started_at`,
  `workout_logs.completed_at`) are bucketed at read time using the **current** zone. After a zone change the two
  disagree for activity near midnight. After westward travel (e.g. UTC+9 → UTC−8) entries logged "today" at the origin
  carry a key later than the new local today: `validateConsumedDateKey` rejects them ("Calorie logging is limited to
  today or a past local date"), Save is disabled for those entries, and today-anchored views do not show them until the
  local date catches up. DST handling itself is careful and correct (setDate walks, local-midnight construction).
- Current / Expected: up to ~1 day of confusing behaviour after long-haul westward travel / Expected: edits to an
  existing entry's other fields allowed when its date is unchanged; a documented rule for zone changes.
- Root cause: "future" checks compare against the current zone's today with no tolerance for zone shifts.
- Consequence: minor, transient, affects the travelling owner directly.
- Proposed resolution: in the edit path only re-validate `consumedOn` when it changed (UI and
  `updateCalorieEntry`); allow keys up to today+1 when the entry pre-exists; document the date-key semantics for
  travel in `docs/` (knowledge base).
- Acceptance criteria: editing the food name of an entry dated tomorrow-in-the-new-zone succeeds.
- Required tests: unit with `TZ` switch (the repo already runs timezone lanes): edit of a pre-existing "future" entry
  allowed when the date is unchanged; new entries still refused.
- Effort: S · Related: DEEP_AUDIT_2026-07-12 TST-001 (timezone test lanes; travel semantics not recorded)

### A-09 — `isRemoteEnabled()` / `setRemoteMode()` is a dead switch; the real gate is `supabase === null`

- Category: maintainability / docs
- Severity: **Low** · Target: T1, T3
- Verification: STATIC-CONFIRMED · Confidence: high
- Location: `lib/supabase.ts:9-17`; callers `core/providers/AppProviders.tsx:490`, `core/sync/restore.coordinator.ts:150,320,359,450,473`,
  `core/auth/accountCoordinator.ts:287,334,937`, `core/backup/backupRestore.ts:526,1145`; docs `AGENTS.md:166`,
  `README.md:86`, `.cursor/rules/superhabits-rules.mdc:157-158`.
- Evidence: `setRemoteMode` has no production caller (only test mocks), so `remoteMode` is always `'enabled'`.
  Several call sites test only `isRemoteEnabled()`; `fetchRemoteRows` (`restore.coordinator.ts:316-323`) then silently
  returns `[]` when `supabase` is null — a "successful empty restore" shape guarded only by upstream checks. Docs present
  `setRemoteMode("disabled")` as a supported mode with "intentional" queue growth.
- Current / Expected: two gates with different meanings; one is inert / Expected: a single gate derived from
  `isCloudAccountEnabled()` + client presence.
- Root cause: `remoteMode` predates the 2026-12-01 cloud flag and was never folded into it.
- Consequence: future edits may rely on `isRemoteEnabled()` and reach network-shaped code in local-only builds;
  misleading docs.
- Proposed resolution: make `isRemoteEnabled()` return `supabase !== null && remoteMode === 'enabled'` (or delete
  `remoteMode`), make `fetchRemoteRows` throw when `supabase` is null, and update the three docs.
- Acceptance criteria: `isRemoteEnabled()` is false in a local-only build; restore helpers throw rather than return
  empty without a client.
- Required tests: extend `tests/cloudAccountSupabaseGate.test.ts` to assert `isRemoteEnabled()` false when the flag
  is unset.
- Effort: S · Related: A-06

### A-10 — (latent) A failed outbox hydrate is logged and ignored; Settings can then report "Up to date" while durable rows wait

- Category: reliability / ux
- Severity: **Low** · Target: T3
- Verification: STATIC-CONFIRMED · Confidence: medium
- Location: `core/providers/AppProviders.tsx:228-231`; `core/sync/sync.engine.ts:187-198`, `:237-239`;
  `features/settings/settingsShared.ts:13-47`.
- Evidence: on a `loadOutbox()` failure, hydrate recovers the revision floor and rethrows; bootstrap logs and sets
  `syncHydrated` true. The in-memory queue stays empty for the session, so `flush()` returns immediately
  (`doFlush` `if (this.queue.length === 0) return;`) and `describeOutboxStatus(0, status)` shows "Up to date. Last
  synced …" if a prior sync succeeded, while durable rows stay unpushed until the next launch.
- Current / Expected: false "synced" assurance / Expected: a degraded status ("backup queue could not be loaded").
- Root cause: success and "not loaded" share the empty-queue representation.
- Consequence: user may believe cloud backup is current when it is not (T3 only; the summary is hidden in local-only).
- Proposed resolution: track `hydrateFailed` in `SyncEngine.status` and surface it in `describeOutboxStatus`; retry
  hydrate before each flush while failed.
- Acceptance criteria: forced `loadOutbox` rejection → Settings shows a degraded state, not "Up to date".
- Required tests: unit — engine status after hydrate failure; unit — `describeOutboxStatus` copy.
- Effort: S · Related: A-01

## Checked and found sound

- **Migration atomicity (Q1):** every block runs `apply()` + version bump in one `withTransactionAsync`
  (`client.ts:136-145`), on both platforms; SQLite DDL (ALTER/CREATE/DROP/RENAME) is transactional, so a kill
  mid-block rolls back (native WAL confirmed by SQLite semantics; hot-journal recovery on the web wa-sqlite pool VFS after a kill is assumed, see Open questions). Block 6 ALTER now inside the
  transaction (`:193-224`); destructive backfills gated on "column was just added" (`:215`, `:974`); head assertion
  (`:1083-1092`); non-numeric stored version refused when user data exists (`:155-163`).
- **Bootstrap DDL vs migrations:** bootstrap `CREATE TABLE IF NOT EXISTS` is idempotent; columns that fresh installs
  get from bootstrap (habits category/icon/color, calorie fiber) are added with `addColumnIfMissing` for old DBs, so
  fresh and upgraded shapes converge; block 24/26 repair skipped-block shapes.
- **Singleton (Q2):** `getDatabase()` memoizes synchronously, resets only on rejection, and closes the half-opened handle
  on failure (`client.ts:1109-1142`); concurrent first callers share one promise.
- **Writer FIFO:** participating writers serialize; nested transactions refused; transaction capabilities expire;
  after-commit publication only after COMMIT (`sqliteWriter.ts`, `transactions.ts:50-86`); adapter without
  `withTransactionAsync` fails closed. Direct `withSQLiteTransaction` in `features/` is used only for app_meta drafts
  (`workout.data.ts:2002-2214`) and local tables.
- **Outbox durability:** intents commit in the same transaction as their rows (`syncedMutation.ts:124-164`); `changed:false`
  with intents fails closed; every production `enqueuePrepared` is `durablyPersisted: true` (grep: 6 sites); revision
  guard `excluded.revision > sync_outbox.revision`; hydrate-failure floor recovery (`sync.engine.ts:187-197`); owner
  rebinding of a pending intent refused (`syncPersistence.ts:194-204`). Portable export excludes `sync_outbox`
  (README:68; repo-wide grep finds no `sync_outbox` reference in `core/portable`), so outbox growth does not inflate exports; per-row storage is small (~0.3 KB with indexes).
- **Second tab / window (Q3):** Web Locks probe before OPFS open; page-scoped claim survives remounts; contended →
  explicit "already open in another tab … data is still safe" copy, no hang (`dbOwnership.ts`, `AppProviders.tsx:153-161`);
  no Web Locks → 30 s bounded open with retry (`localDbPhase.ts`). No SharedArrayBuffer / not crossOriginIsolated →
  dedicated copy (`bootstrapErrorMessage.ts:18-23`). `navigator.storage.persist()` is requested (see A-07 for gaps).
  Reset/eviction detection via localStorage sentinel vs in-DB marker is honest about its limits (`storageSentinel.ts`).
- **Local-only network silence (Q5):** no client is constructed when the flag is unset (`lib/supabase.ts:28,42-44`);
  flush loop never registered (`AppProviders.tsx:490`); `onAuthStateChange` skipped (`:449`); auto-refresh no-ops
  (`lib/supabase.ts:221-230`); coordinator `bootstrap`/`recheckRemote` short-circuit on `!isConfigured()`
  (`accountCoordinator.ts:287,334`) and `getAuthEvidence` returns nulls; restore preview remote metas return
  `unavailable` without a client (`restore.coordinator.ts:150,450`); backup maintenance returns before any network
  (backfill `'waiting'` without owner, or outbox > 0). Adapter `push` throws without a client, keeping the outbox
  (`supabase.adapter.ts:445-452`). NetInfo on web probes same-origin `/` only. Command-parser `fetch`
  (`features/command/askParser.ts:49`, `realCommandParser.ts:716`) is user-triggered and owned by another agent.
- **IDs (Q7):** CSPRNG on both platforms (`crypto.getRandomValues` web, `expo-crypto` native), `{prefix}_{ms}_{8 base36}`
  (`lib/id.ts:42-57`); modulo bias negligible.
- **Date helpers (Q7):** `toDateKey`, `parseLocalDateKey`, `addLocalDays`, `diffLocalDays`,
  `getUtcIsoRangeForLocalDateKeys`, `inclusiveWindowStartDateKey` are DST-safe (calendar walks, skipped-midnight
  normalization). `DayRolloverProvider` re-checks on timer, visibility and AppState.
- **Validation (Q7):** `lib/validation.ts` + `numericInput.ts` reject NaN/Infinity/negatives, cap lengths/values, and the
  data-layer `assert*Write` variants mirror UI messages. Coverage is feature-specific (todos, habits, calories, workout,
  pomodoro); planning/weekly-review text limits live elsewhere (not in scope).
- **Invariants (Q9):** no `getDatabase`/`expo-sqlite` import in UI or `lib/` (grep); every `DELETE FROM` is a documented
  hard-delete exception (`saved_meals`, `habit_completions` 1→0, workout session-log triple) or local operational state
  (`processed_notification_actions`, `gamification_streak_freezes`, `app_meta`, `sync_outbox`); `Math.random` appears
  only in ephemeral in-app notice ids (`core/linked-actions/linkedActionsNotice.ts:20`, not an entity id);
  `touchWorkoutRoutine` callers enqueue the routine update.
- **Owner binding commit-time rechecks (Q6, partial):** `assertImportOriginAllowsBinding` at every bind, provisional
  replacement rechecks emptiness inside its transaction (`account.data.ts:301-336`), `runBackupMutation` re-resolves
  the owner inside the write transaction, the adapter refuses pushes when local owner ≠ verified UID
  (`supabase.adapter.ts:468-479, 515-523`), restore aborts on auth change (`restoreSession.ts`).
- **Simulation bridge:** gated on `EXPO_PUBLIC_SIM_DATA_BRIDGE === 'true'` and stubbed by Metro for other builds.
- **Bootstrap sequencing:** DB init → hydrate → legacy Pomodoro promotion → linked-action recovery → account
  bootstrap/refresh (bounded 10 s) → restore preview → maintenance; abandoned runs stop at each stage (`cancelled`);
  all data consumers render inside `BootstrapGate`.

## Doc/code drift noticed

- `CLAUDE.md:70` says current schema **25**, next block 26; code is **27** (`client.ts:17`), next 28 (AGENTS.md and
  `.cursor/rules` are correct). `core/db/schema.sql` header also says 25.
- `CLAUDE.md` invariant 3 "Never open a second connection": native `withExclusiveTransactionAsync` opens a new connection
  per transaction (A-04).
- `CLAUDE.md` "Account bootstrap creates an anonymous session only for an empty or unbound dataset": a populated unbound
  dataset gets no session (A-06).
- `CLAUDE.md` ID prefix list (12 prefixes) vs `lib/id.ts:5-37` (28, incl. `sset`, `wplan`, `wover`, `bw`, `cex`,
  `proj`, `goal`, `dplan`, `wrev`, `link`, `levt`, `lexec`, `gxp`).
- `docs/testing/known-gaps.md:292` "a flush with `supabase` null no-ops and would **drop** the records": the adapter now
  throws to keep the outbox (`supabase.adapter.ts:445-452`) and local-only builds never start the flush loop.
- `AGENTS.md:166`, `README.md:86`, `.cursor/rules/superhabits-rules.mdc:157-158`, `.agents/skills/rn-expo-conventions`:
  describe `setRemoteMode("disabled")` as a supported mode; nothing calls it (A-09).
- `core/storage/storageSafety.ts:304-306` says persistence is requested only on devices with user data; the host calls it
  unconditionally (A-07).
- `core/db/transactions.ts:33-35` calls the native API "exclusive"; it issues a deferred `BEGIN` on a fresh connection.

## Open questions / needs runtime verification

1. **A-04 native frequency:** on an Android build, toggle a habit that has a linked-action rule while gamification is
   enabled, repeatedly; capture logcat for `database is locked`.
2. **A-05 real quota error shape:** Chromium DevTools storage-quota simulation, then one write; record the error string
   at `rethrowDurableWriteError` and the copy shown.
3. **A-01 real-device magnitude:** time hydrate on mid-range Android Chrome with a seeded 10k/20k-row outbox
   (`seedMature()` corpus ×2).
4. **Hermes time zones (T2):** after changing the device zone while the app is backgrounded, does `new Date()` /
   `toDateKey()` reflect the new zone without an app restart? If not, date keys stay on the old zone until restart.
5. **NetInfo on native (T2 privacy copy):** confirm whether reachability probes `clients3.google.com` on iOS/Android with
   the default config (`ConnectivityIndicator` is mounted in every build).
6. **Second-tab open behaviour:** comments say the OPFS open stalls; the wa-sqlite pool VFS calls
   `createSyncAccessHandle()`, which in Chromium may throw instead. Either way it is now pre-empted by Web Locks.
7. **Safari / iOS as a T1 target:** bootstrap copy names only Chrome, Edge and Firefox; whether Safari is supported, and
   how its storage-eviction policy treats OPFS for a non-installed tab vs a home-screen app, needs a lead/owner decision.
8. **Web kill mid-migration:** confirm hot-journal recovery on the wa-sqlite AccessHandlePool VFS (kill the tab during a long migration block, reopen, check `db_schema_version` and row integrity).
9. **Q6 coverage gap:** restore execution (`restore.coordinator.ts` 500–602), protection-verify tail and
   `outboxAttempts.ts` were not read; wrong-account and session-loss paths there are not verified here.
