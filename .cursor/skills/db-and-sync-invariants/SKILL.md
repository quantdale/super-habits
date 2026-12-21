---
name: db-and-sync-invariants
description: Database and sync invariants for SuperHabits. Use when writing SQLite schema, migrations, *.data.ts files, or any code that touches core/db/, lib/id.ts, or lib/time.ts.
---

# DATABASE & SYNC INVARIANTS — SuperHabits

Read this before writing any code that touches the database or data layer.

## SQLite setup

- DB file: `superhabits.db` (WAL mode on native; SQLite WASM + OPFS on web)
- Singleton: `core/db/client.ts` exports `getDatabase()` and `initializeDatabase()`
- All data functions start with: `const db = await getDatabase()`
- NEVER open a second connection. NEVER access `db` before `await getDatabase()`.
- Bootstrap DDL runs once on first open (`core/db/client.ts`).
- Migrations run sequentially via append-only `if (version < N)` blocks in `runMigrations()` in `core/db/client.ts`.

## Schema version

- Current schema version: **29** (`app_meta.db_schema_version`; `EXPECTED_SCHEMA_VERSION = 29` in `core/db/client.ts`)
- Next migration number: **30** (add `if (version < 30) { ... }` in `runMigrations()` in `core/db/client.ts` when a schema change lands; scaffold via `npm run new-migration` / `node scripts/new-migration.mjs`)
- Migrations are append-only `if (version < N)` blocks inside `runMigrations()` in `core/db/client.ts` — there are no numbered local migration files. `core/db/migrations/` holds only historical Supabase reference SQL (`001_initial_supabase.sql`), never runtime code; live Supabase SQL migrations live in `supabase/migrations/`.
- `core/db/schema.sql` is a partial REFERENCE ONLY snapshot — not executed at runtime; bootstrap DDL plus `runMigrations()` are authoritative.
- To add a column or table: add a new migration block only; never alter past `if (version < N)` blocks or the bootstrap DDL in place.

## Entity types (`core/db/types.ts`)

BaseEntity fields (on mutable entities):

- `id: string` — `createId()` format: `{prefix}_{timestamp}_{random8}`
- `created_at: string` — ISO 8601 UTC via `nowIso()`
- `updated_at: string` — ISO 8601 UTC via `nowIso()`
- `deleted_at: string | null` — `null` = active, non-null = soft deleted

Exported shapes include: **Todo**, **TodoRecurrenceSeries**, **Habit**, **HabitCompletion**, **PomodoroSession**, **WorkoutRoutine**, **WorkoutLog**, **RoutineExercise**, **RoutineExerciseSet**, **WorkoutSessionExercise**, **WorkoutSessionSet**, **CustomExercise**, **WorkoutWeeklyPlanEntry**, **WorkoutScheduleOverride**, **BodyWeightEntry**, **CalorieEntry**, **SavedMeal**, **LinkedActionRule**, **Project**, **Goal**, **DailyPlan**, **WeeklyReview** (and related unions). Runtime metadata keys live in `app_meta` and are registered in `core/db/appMeta.ts`.

## Soft delete rule & hard-delete exceptions

```sql
-- NEVER on soft-deleted main entities:
DELETE FROM todos WHERE id = ?

-- ALWAYS:
UPDATE todos SET deleted_at = '<nowIso()>', updated_at = '<nowIso()>' WHERE id = ?
SELECT ... FROM todos WHERE deleted_at IS NULL
```

Hard deletion permanently destroys data with no recovery. Soft delete is the default for mutable user entities.

Documented hard-delete exceptions:

- **`habit_completions`** (`features/habits/habits.data.ts`): decrementing count from `1` to `0` hard-deletes the local row and enqueues a durable `delete` sync intent so remote backup deletes it too.
- **`saved_meals`** (`features/calories/calories.data.ts`): deleting a saved meal hard-deletes the local row (`DELETE FROM saved_meals`) and enqueues a durable `delete` sync intent.
- **`workout_logs` + session child tables** (`features/workout/workout.data.ts`): deleting a logged workout session hard-deletes `workout_session_sets`, `workout_session_exercises`, and `workout_logs` transactionally and enqueues durable `delete` sync intents.
- **Local-only / operational tables** (outside the 22 cloud-synced `BACKUP_ENTITIES`): `processed_notification_actions`, pruned `linked_action_events` / `linked_action_executions`, `gamification_streak_freezes`, and local-only BYOM AI history (`ai_conversations`, `ai_messages`).

## Sync enqueue rule & Recoverable Account V1

Route every write on a synced entity through **`runSyncedMutation`** or **`runBackupMutation`** (`core/sync/syncedMutation.ts`) so SQLite mutations and durable `sync_outbox` intents commit atomically, followed by post-commit `syncEngine.enqueue` / `enqueuePrepared`.

`SyncRecord` shape in `core/sync/sync.engine.ts`: `{ entity: string; id: string; updatedAt: string; operation: "create" | "update" | "delete" }` (not `payload`, `table`, or `timestamp`).

- **Entities that DO sync (22 `BACKUP_ENTITIES` in `core/backup/backup.types.ts`):** `todos`, `habits`, `habit_completions`, `calorie_entries`, `saved_meals`, `workout_routines`, `routine_exercises`, `routine_exercise_sets`, `workout_logs`, `workout_session_exercises`, `pomodoro_sessions`, `linked_action_rules`, `weekly_reviews`, `projects`, `goals`, `daily_plans`, `workout_session_sets`, `custom_exercises`, `workout_weekly_plan`, `workout_schedule_overrides`, `body_weight_entries`, `todo_recurrence_series` — plus synthetic `user_backup_settings` and `backup_manifest` records.
- **Local-only snapshot/portable tables (no row-level sync):** the 4 reward tables (`BACKUP_REWARD_ENTITIES`: `gamification_events`, `gamification_streak_freezes`, `gamification_quests`, `gamification_badges`, captured in Scope 11 snapshots/portable backups) and local BYOM AI history (`ai_conversations`, `ai_messages`, captured in portable format version 3).
- **Local operational state (never synced or backed up):** `linked_action_events`, `linked_action_executions`, and `processed_notification_actions`.

The exported **`syncEngine`** uses **`SupabaseSyncAdapter`** when cloud accounts are enabled (`EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED=1` and Supabase env vars configured; shipped builds default to local-only via `lib/cloudAccount.ts`). **`NoopSyncAdapter`** remains the `SyncEngine` constructor default for tests. Durable outbox persistence and `enqueue()` always run on writes — never skip them.

**Recoverable Account V1** (`core/auth/accountCoordinator.ts`): a local-only `app_meta.account.owner_user_id` binding locks local data to its owner. Before remote flush, the verified Auth UID, local binding, and every durable outbox owner must match. Auth loss or owner mismatch preserves local writes and their recorded owner while pausing remote work — never rewrite an outbox owner to the current session.

## ID generation

- File: `lib/id.ts`
- Function: `createId(prefix: string): string` (CSPRNG via `expo-crypto` / `crypto.getRandomValues`)
- Output format: `{prefix}_{timestamp_ms}_{8_random_chars}`
- Examples:
  - `createId('todo')` → `"todo_1741234567890_a3f9b2c1"`
  - `createId('habit')` → `"habit_1741234567890_x9k2m4n7"`
  - `createId('cal')` → `"cal_1741234567890_p1q8r3s5"`
- Keep the prefix registry in `lib/id.ts` and `AGENTS.md` (`## Entity ID Prefixes`) in sync (`tests/agentDocConsistency.test.ts` enforces every `createId(...)` prefix used in app code).
- NEVER use `Math.random()`, `crypto.randomUUID()`, or `Date.now()` alone as IDs.

## Timestamp helpers (`lib/time.ts`)

- `nowIso(): string` — returns current UTC time as ISO 8601 string (use for `created_at`, `updated_at`, `deleted_at`)
- `toDateKey(date: Date): string` — returns `YYYY-MM-DD` using the device's **local** calendar date (`getFullYear` / `getMonth` / `getDate`). Migration 5 records `app_meta.date_key_format` = `local` and `date_key_cutover` (ISO timestamp); rows written before cutover used UTC calendar dates with no automatic backfill.

## Adding a new table (cross-layer checklist)

1. **Local SQLite migration (`core/db/client.ts`):** Scaffold with `npm run new-migration` (`scripts/new-migration.mjs`), implement the append-only `if (version < 30)` (next `N+1`) block in `runMigrations()`, and bump `EXPECTED_SCHEMA_VERSION`.
2. **TypeScript entity types (`core/db/types.ts`):** Add the row interface (extending `BaseEntity` where applicable).
3. **Canonical ID prefix (`lib/id.ts` & `AGENTS.md`):** Add the entity prefix to the header table in `lib/id.ts` and the `## Entity ID Prefixes` table in `AGENTS.md`.
4. **Data layer (`features/{name}/{name}.data.ts`):** Implement CRUD using `getDatabase()`, `createId(prefix)`, `nowIso()` / `toDateKey()`, soft delete (`deleted_at`), and `runSyncedMutation` / `runBackupMutation` for synced entities.
5. **Cloud Backup V2 & Restore V2 (`core/backup/backup.types.ts`, `core/backup/backupValidators.ts`, `core/backup/backupRestore.ts`):** Register the entity and canonical column order, validators, and restore import order (parents before children). **Scope-version warning:** bumping `BACKUP_SCOPE_VERSION` (`BACKUP_SCOPE_VERSION + 1`) changes canonical checksum inputs — you MUST freeze the previous scope's entity/column set in `backup.types.ts` so historical manifests and portable files stay verifiable, and expect automatic backfill on upgrade.
6. **Immutable backup generations (`core/backup/generations/generationFormat.ts`, `core/backup/generations/capture.ts`):** Include the entity in snapshot capture/format (and bump `BACKUP_SNAPSHOT_SCOPE_VERSION` when snapshot scope expands).
7. **Portable Backup (`core/portable/portable.types.ts`, `core/portable/portableFormat.ts`, `core/portable/portableImport.ts`):** Wire export, validation, preview, and atomic import.
8. **Account emptiness & ownership inspection (`core/auth/account.types.ts`, `core/auth/account.data.ts`):** Update local user-data counts (`inspectLocalAccountDataState`) so restore-emptiness checks cover the new table.
9. **Remote Supabase & simulation schemas (`supabase/migrations/`, `simulation/backend/schema.sql`, `scripts/validate-supabase-schema.mjs`):** Add a Supabase SQL migration, mirror DDL in `simulation/backend/schema.sql`, and verify with `npm run supabase:schema:validate`.
10. **E2E helpers & persistence coverage (`e2e/helpers/accountBackupEntities.ts`, `e2e/helpers/failure.ts`, `e2e/{name}.spec.ts`):** Update backup/failure helpers if applicable, add an E2E reload-persistence test, and run `e2e/infrastructure.spec.ts` after `npm run build:e2e`.
11. **Docs, consistency tests & QA routing (`AGENTS.md`, `tests/agentDocConsistency.test.ts`, `qa/impact-map.json`):** Update schema version and prefix tables across agent docs (`tests/agentDocConsistency.test.ts`) and update `qa/impact-map.json` if new paths require targeted QA routing.
12. **Verification:** Run `npm run qa:fast`, `npm run qa:integration`, and `npm run supabase:schema:validate`.

## UNIQUE constraint on `habit_completions`

`UNIQUE(habit_id, date_key)` — enforced at DB level.

Data layer (`features/habits/habits.data.ts`):

- **Increment:** SELECT → if no row: INSERT (new row with `createId('hcmp')`, `count = 1`); if row exists: UPDATE (`count + 1`).
- **Decrement:** SELECT → if `count === 1`: DELETE (hard delete — allowed exception); else UPDATE (`count - 1`).
- `habit_completions` IS a synced entity: increment/decrement ride `runBackupMutation` (or the equivalent bespoke transaction + durable outbox + post-commit `enqueuePrepared` on notification/linked-action paths) with `create`/`update` intents; the `1 → 0` hard delete enqueues a `delete` intent.

Do not use `INSERT OR REPLACE` for this flow. Do not introduce duplicate INSERTs for the same `(habit_id, date_key)`.

## E2E infrastructure checks (`e2e/infrastructure.spec.ts`)

`e2e/infrastructure.spec.ts` verifies:

- COEP is `require-corp` (not `credentialless`)
- COOP is `same-origin`
- `crossOriginIsolated` is `true` (required for SQLite WASM on web)
- Service worker / shell cache behavior (content-derived `CACHE_VERSION` in `public/sw.js`)
- Localhost serves assets from network (SW dev bypass active)
- OPFS lock contention handling across tabs/contexts
- No `[db] initializeDatabase failed` on clean load

Run after changes to `metro.config.js`, `app.json`, `public/sw.js`, `core/db/client.ts`, or `core/providers/AppProviders.tsx` (after `npm run build:e2e`):

```bash
npx playwright test e2e/infrastructure.spec.ts
```
