# SuperHabits — Project Structure Map

Token-dense single-source architecture map. Live code below is authoritative; `docs/knowledge-base/SUPERHABITS_UNIFIED_KNOWLEDGE_BASE.md` is historical only.

- **Schema:** **v29** (`EXPECTED_SCHEMA_VERSION = 29` in `core/db/client.ts`; next migration: `if (version < 30)`). Migrations 13–27 cover processed notification actions, durable sync outbox, owner binding, Gym V2, reward ledger (25), and recurrence series (26–27); **migration 28** adds `habits.unit`, `pomodoro_sessions.linked_habit_id`/`linked_habit_name`, and hot-path indexes; **migration 29** adds local-only `ai_conversations` and `ai_messages` for the optional BYOM AI Assistant.
- **Backup & Restore:** Local-only by default (`isRemoteEnabled()` is `false` unless `EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED` is truthy). **Portable Backup** (`core/portable/`, format v3, snapshot scope 11 including 4 reward tables + optional AI history, settings v6) works completely offline. Opt-in **Cloud Backup Completeness V2** (`core/backup/`, scope v9, 22 `BACKUP_ENTITIES`) + **Recoverable Account V1** (`core/auth/`) activate only when cloud is enabled with Supabase credentials.

---

## 1. Live V2 Living Sanctuary Mount Map

`app/` contains only `_layout.tsx` and `index.tsx` (single-page app; no `/(tabs)/*`, `/settings`, or `/command` routes).

`app/index.tsx` wraps `<RebootAppShell />` in `RebootThemeProvider` → `RebootFXProvider` → `RebootDataProvider` → `RebootSessionProvider`. `RebootAppShell` (`reboot/shell/RebootAppShell.tsx`) reads `NavigationContext.activeDestination` (`core/providers/NavigationProvider.tsx`) and renders the rail from `reboot/shell/navItems.ts`:

| Nav Label   | Internal Key | Mounted Screen (`reboot/screens/`)     | Primary Data / Store Bridge                                 |
| ----------- | ------------ | -------------------------------------- | ----------------------------------------------------------- |
| `Today`     | `overview`   | `SanctuaryHome.tsx`                    | `reboot/store/useRebootData.ts` → `features/*/*.data.ts`    |
| `Habits`    | `habits`     | `HabitGardenScreen.tsx`                | `useRebootData.ts` → `features/habits/habits.data.ts`       |
| `Tasks`     | `todos`      | `QuestBoardScreen.tsx`                 | `useRebootData.ts` → `features/todos/todos.data.ts`         |
| `Focus`     | `pomodoro`   | `FocusObservatoryScreen.tsx`           | `useRebootData.ts` → `features/pomodoro/pomodoro.data.ts`   |
| `Workout`   | `workout`    | `EnergyArenaScreen.tsx`                | `useRebootData.ts` → `features/workout/workout.data.ts`     |
| `Nutrition` | `calories`   | `FlavorKitchenScreen.tsx`              | `useRebootData.ts` → `features/calories/calories.data.ts`   |
| `Passport`  | `momentum`   | `TrophyVaultScreen.tsx`                | `useRebootData.ts` → `features/gamification/gamification.*` |
| `Settings`  | `settings`   | `features/settings/SettingsScreen.tsx` | Full-screen modal inside `RebootAppShell.tsx` (`#settings`) |

- **Unmounted legacy code:** Every `features/*/*Screen.tsx` **except** `features/settings/SettingsScreen.tsx` — as well as `features/assistant/GlobalAssistantHost.tsx` — is **unmounted legacy code**. Make live UI edits in `reboot/screens/*.tsx`, `reboot/shell/RebootAppShell.tsx`, `reboot/components/`, or `features/settings/`.
- **Quick Add:** Mounted directly inside `RebootAppShell.tsx` (`Cmd+K`/`Ctrl+K` on web and the shell's **Quick Add** button in the phone header or desktop rail); there is no global command-center overlay host.
- **Settings rendered sections (6, in render order — `features/settings/SettingsScreen.tsx`):**
  1. **Appearance** (`SettingsAppearanceSection` — theme mode + 14-theme picker)
  2. **Accessibility & Feedback** (`SettingsAccessibilitySection`)
  3. **Portable Backup** (`SettingsLocalOnlyBackupSection` or `SettingsBackupSection` when `isCloudAccountEnabled()`, plus `SettingsPortableSection`)
  4. **Module Defaults** (`SettingsNotificationsSection`, `SettingsPomodoroSection`, `SettingsWorkoutSection`, `SettingsCaloriesSection`)
  5. **Optional BYOM Assistant** (`SettingsAssistantSection`)
  6. **About & Diagnostics** (`SettingsAboutSection`, plus `SettingsDeveloperSection` when `__DEV__`)

---

## 2. Core Directory Roles

- **`app/`** — Expo Router entry only: `app/_layout.tsx` (root error boundary, `AppProviders`, `GamificationProvider`, `NavigationProvider`, `ActiveSessionProvider`, font loading, banners, notification hosts) and `app/index.tsx` (`RebootThemeProvider` → `RebootFXProvider` → `RebootDataProvider` → `RebootSessionProvider` → `RebootAppShell`). No business logic.
- **`reboot/`** — Mounted V2 Living Sanctuary UI layer:
  - `reboot/shell/` (`RebootAppShell.tsx`, `navItems.ts`)
  - `reboot/screens/` (the 7 studio screens above)
  - `reboot/store/` (`useRebootData.ts`, `useRebootSession.ts` — bridges UI to `features/*/*.data.ts` & `*.domain.ts`)
  - `reboot/theme.ts`, `reboot/soundAndBurst.tsx`, `reboot/assets.ts`, `reboot/components/` (tactile kit + 3D monuments), `reboot/progression/` (`almanacEngine.ts`, `taskConservatory.ts`, `savedProgress.ts`), `reboot/components/{habits,passport}/` (rows, dialogs and collections for those studios), `reboot/habits/` (garden view logic), `reboot/focus/` (dial, task picker, soundscape), `reboot/nutrition/` (food atlas, Log food dialog, saved meals), `reboot/workout/` (3D exercise demo studio & `studio3d/` skinned rig/clip loader).
  - Never touches SQLite directly; styles with `reboot/theme.ts` tokens + inline RN styles.
- **`core/`** — Cross-cutting infrastructure:
  - `core/db/` (`client.ts` singleton + migrations, `types.ts` row types, `appMeta.ts` key registry)
  - `core/storage/` (`dbOwnership.ts` Web Locks per-origin guard, `StorageSafetyHost.tsx`, `storageSafety.ts`)
  - `core/auth/` (`accountCoordinator.ts`, `account.data.ts`, `account.domain.ts`, `account.types.ts`)
  - `core/sync/` (`sync.engine.ts`, `supabase.adapter.ts`, `restore.coordinator.ts`, `restore.types.ts`)
  - `core/backup/` (`backup.types.ts`, `backupValidators.ts`, `backupRestore.ts`, `backupCheckpoint.ts`, `backupSettings.ts`, `legacyPlanningImport.ts`, `generations/`)
  - `core/portable/` (`portable.types.ts`, `portableFormat.ts`, `portableExport.ts`, `portableImport.ts`, `portableFileIo.ts`, `rawDatabaseRecovery.ts`)
  - `core/linked-actions/` (rules, events, executions, effects, crash recovery, pruning)
  - `core/notifications/` (in-app notice store, reminder hosts, response dispatcher/queue)
  - `core/theme/` (Pop tokens + 14-theme registry), `core/providers/` (`AppProviders.tsx`, `ThemeProvider.tsx`, `NavigationProvider.tsx`, `DayRolloverProvider.tsx`, `ActiveSessionProvider.tsx`), `core/pwa/` (`registerServiceWorker.ts`), `core/ui/` (shared NativeWind primitives).
- **`features/`** — Product data/domain modules (`assistant`, `calories`, `command`, `gamification`, `habits`, `overview`, `pomodoro`, `quick-capture`, `settings`, `shared`, `todos`, `workout`). `features/*/*.data.ts` and `*.domain.ts` are the live persistence and business-logic layer consumed by `reboot/store/useRebootData.ts` and `reboot/screens/*.tsx`. `features/command/` retains only trimmed reusable parser/resolver internals. Historical planning tables remain importable via `core/backup/legacyPlanningImport.ts`.
- **`lib/`** — Helpers with **no** `features/` imports and **no** DB access: `id.ts`, `time.ts`, `validation.ts`, `cloudAccount.ts`, `supabase.ts`, `useForegroundRefresh.ts`, `expoNotifications.ts`, `portableOwnerFingerprint.ts`.
- **`constants/`** — Design tokens (`sectionColors.ts`).
- **`tests/`** — Vitest unit (`tests/**/*.test.ts`, `core/**/__tests__/**/*.test.ts`) and real-SQLite integration (`tests/integration/**/*.test.ts` via `better-sqlite3`).
- **`e2e/` & `simulation/`** — Playwright E2E specs (`e2e/*.spec.ts`, `e2e/journeys/*.spec.ts`, helpers, `playwright.config.ts`, `scripts/serve-e2e.js`) and user-simulation platform (`simulation/runner/`, `simulation/backend/`, `simulation/matrix.ts`).
- **`public/`, `tools/`, `scripts/`, `supabase/`** — PWA static assets (`public/sw.js`, `manifest.json`, `media/foods/*.webp`, `studio3d/` `.glb` + 8 `.shanim` packs), offline motion pipeline (`tools/motion-pipeline/`), build/QA/guard scripts (`scripts/`), and Supabase migrations + Edge Functions (`supabase/`).

---

## 3. Module Layering & Dependency Invariants

```text
reboot/screens/*.tsx & reboot/shell/RebootAppShell.tsx (live UI)
  └─▶ reboot/store/useRebootData.ts
        └─▶ features/{name}/{name}.data.ts   (SQLite CRUD + syncEngine.enqueue + createId/toDateKey)
        └─▶ features/{name}/{name}.domain.ts (pure logic — no DB, no React, unit-tested in tests/)
```

### Allowed Directions

- `app/` → `AppProviders`, `RebootAppShell`, `reboot/*` providers, Expo Router.
- `reboot/` & `features/settings/` → `*.data.ts`, `*.domain.ts`, `core/ui/`, `core/backup/`, `core/portable/`, `constants/`, `lib/`.
- `features/*.data.ts` → `core/db/{client,types,appMeta}`, `core/sync/sync.engine`, `core/linked-actions/{linkedActions.engine,linkedActions.data,linkedActions.types}`, `lib/{id,time,validation}`, and pure `features/*.domain.ts`.
- `core → features` (accepted, load-bearing): `core/sync/restore.coordinator.ts` imports `features/{calories,habits,todos}.data`; `core/linked-actions/{linkedActions.effects,linkedActionsTargetProviders}.ts` import feature data layers.
- `features/*.domain.ts` → `lib/time`, `constants/`, `features/shared/` types; **no** `getDatabase`, **no** React.
- `core/db/client.ts` → `expo-sqlite`, `Platform`; **no** feature imports. `lib/` → **no** `features/`, **no** DB.

### Forbidden Violations

- `getDatabase` or `expo-sqlite` in `reboot/`, `*Screen.tsx`, or `*.domain.ts`.
- `syncEngine.enqueue` from UI — only from `*.data.ts` via canonical mutation helpers.
- `features/*.data.ts` importing `core/sync/restore.*` or `core/linked-actions/{linkedActions.effects,linkedActionsTargetProviders}.ts` (closes import cycle).
- `DELETE FROM` on main entity tables (must soft-delete with `deleted_at` + filter `WHERE deleted_at IS NULL`), **except** the documented hard-delete exceptions in `BACKUP_HARD_DELETE_ENTITIES` (all still enqueued for remote delete):
  - `habit_completions` (count `1 → 0` decrement in `features/habits/habits.data.ts`)
  - `saved_meals` (`deleteSavedMeal` in `features/calories/calories.data.ts`)
  - `workout_logs`, `workout_session_exercises`, `workout_session_sets` (`deleteWorkoutLog` in `features/workout/workout.data.ts` — tables carry no `deleted_at` column)
- Editing past migration blocks in `core/db/client.ts`.

---

## 4. Database, Sync & Bootstrap Authority

- **Persistence (`core/db/client.ts`):** `getDatabase()`, `initializeDatabase()`, bootstrap DDL, append-only `runMigrations()` (`EXPECTED_SCHEMA_VERSION = 29`; WAL native-only). `core/db/schema.sql` is a stale reference snapshot, never executed at runtime. `core/db/migrations/` holds remote Postgres reference SQL only.
- **Cloud Gate (`lib/cloudAccount.ts` & `lib/supabase.ts`):** `isRemoteEnabled()` returns `isCloudAccountEnabled()`, which defaults to **`false` (local-only)** unless `EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED` is truthy (`1`/`true`/`yes`/`on`). When `false`, `supabase` is `null`, no auth/PostgREST requests fire, and `AppProviders` does not register sync flush listeners.
- **Sync & Outbox (`core/sync/sync.engine.ts`, `supabase.adapter.ts`):** When cloud is enabled and Supabase env vars exist, `AppProviders` registers `syncEngine.flush()` on a 30s interval, web `visibilitychange` (hidden), and NetInfo reconnect — guarded by verified `current Auth UID === local owner binding === every pending outbox owner`.
- **Exact Bootstrap Sequence (`core/providers/AppProviders.tsx`):**
  1. `registerServiceWorker()` (web only)
  2. Web Locks per-origin DB ownership claim (`acquirePageDbOwnership()` in `core/storage/dbOwnership.ts`; contended tab stops and shows recovery gate)
  3. `initializeDatabase()` (bounded by `withLocalDbTimeout`; sets `document.documentElement.dataset.dbReady = 'true'` on web)
  4. `syncEngine.hydrate()` (local I/O before any revision allocation or remote step)
  5. `migrateLegacySessionMeta()` (one-time promotion of pre-v20 Pomodoro metadata)
  6. `reconcilePomodoroActiveTimerAtBoot()` (Option A boot-time Focus timer completion/cleanup)
  7. `recoverPendingLinkedActions()` + `pruneSettledLinkedActionHistory(30)`
  8. `accountCoordinator.bootstrap()` (creates anonymous session only for empty/unbound dataset when cloud is enabled) → `setAuthBootstrapReady(true)` → `accountCoordinator.refresh()`
  9. `getRestorePreview()` (and optional startup restore prompt)
  10. `runBackupMaintenance({ skipFlush: true })`
  11. `applyPendingThemeApplication()`

---

## 5. Sync Scope & Portable Backup

- **Synced entities (22 `BACKUP_ENTITIES` in `core/backup/backup.types.ts`):** `todos`, `habits`, `habit_completions`, `calorie_entries`, `saved_meals`, `workout_routines`, `routine_exercises`, `routine_exercise_sets`, `workout_logs`, `workout_session_exercises`, `pomodoro_sessions`, `linked_action_rules`, `weekly_reviews`, `projects`, `goals`, `daily_plans`, `workout_session_sets`, `custom_exercises`, `workout_weekly_plan`, `workout_schedule_overrides`, `body_weight_entries`, `todo_recurrence_series` — plus synthetic `user_backup_settings` and `backup_manifest`.
- **Unsynced local-only tables:** Operational (`linked_action_events`, `linked_action_executions`, `processed_notification_actions`), rewards (`gamification_events`, `gamification_streak_freezes`, `gamification_quests`, `gamification_badges` — included in snapshot Scope 11 / Portable v3), and optional BYOM AI history (`ai_conversations`, `ai_messages` — opt-in in Portable v3).
- **Portable Backup (`core/portable/`):** Format v3 exports Scope 11 (22 entities + 4 reward tables), optional AI history, and settings v6 in a single serialized read-only transaction with per-entity, settings, and canonical payload SHA-256 checksums. Import validates envelope, versions, rows, settings, checksums, dependency graph, owner compatibility (`lib/portableOwnerFingerprint.ts`), and complete device emptiness before atomic side-effect-free import.

---

## 6. Entity ID Prefix Registry (`createId` in `lib/id.ts`)

Format: `{prefix}_{ms}_{rand8}` (CSPRNG `rand8`, local IDs only; enforced by `tests/agentDocConsistency.test.ts` against `AGENTS.md`):

- **Tasks & Habits:** `todo` (`todos`), `rec` (`todo_recurrence_series` / `recurrence_id`), `habit` (`habits`), `hcmp` (`habit_completions`)
- **Nutrition & Focus:** `cal` (`calorie_entries`), `smeal` (`saved_meals`), `pom` (`pomodoro_sessions`), `ppre` (custom Pomodoro presets)
- **Workout (Gym V2):** `wrk` (`workout_routines`, `workout_logs`), `ex` (`routine_exercises`), `eset` (`routine_exercise_sets`), `wsex` (`workout_session_exercises`), `sset` (`workout_session_sets`), `wplan` (`workout_weekly_plan`), `wover` (`workout_schedule_overrides`), `bw` (`body_weight_entries`), `cex` (`custom_exercises`)
- **Linked Actions & Operational:** `link` (`linked_action_rules`), `lchain` / `levt` / `lexec` (local operational chains/events/executions), `cmd` (local command drafts/history)
- **Rewards, Backups & Assistant:** `gxp` (`gamification_events`), `gsnap` (`core/backup/generations`), `aiconv` (`ai_conversations`), `aimsg` (`ai_messages`), `aiprof` (AI provider profiles), `aibatch` / `aitok` (AI tool batches/tokens)
- **Historical / `app_meta`:** `proj` (`projects`), `goal` (`goals`), `dplan` (`daily_plans`), `wrev` (`weekly_reviews`), `guest` (guest profile)

---

## 7. Quick "Where Does X Live?"

- **Entry & Shell:** `app/_layout.tsx`, `app/index.tsx`, `reboot/shell/RebootAppShell.tsx`, `reboot/shell/navItems.ts`
- **Live Studio Screens:** `reboot/screens/{SanctuaryHome,HabitGardenScreen,QuestBoardScreen,FocusObservatoryScreen,EnergyArenaScreen,FlavorKitchenScreen,TrophyVaultScreen}.tsx`
- **Live Store Bridge:** `reboot/store/useRebootData.ts`, `reboot/store/useRebootSession.ts`
- **Settings Modal:** `features/settings/SettingsScreen.tsx` + `Settings*Section.tsx`
- **SQL, Migrations, Singleton:** `core/db/client.ts` only; row types in `core/db/types.ts`; `app_meta` keys in `core/db/appMeta.ts`
- **Cloud Gate & Supabase:** `lib/cloudAccount.ts`, `lib/supabase.ts`, `core/auth/accountCoordinator.ts`
- **Sync & Backup / Portable:** `core/sync/*`, `core/backup/*`, `core/portable/*`
- **Linked Actions & Notices:** `core/linked-actions/*`, `core/notifications/*`, `core/providers/InAppNoticeProvider.tsx`
- **Feature CRUD & Pure Logic:** `features/*/*.data.ts`, `features/*/*.domain.ts`
- **Themes & Shared UI:** `reboot/theme.ts` (V2 studios); `core/theme/registry.ts` + `core/ui/` (Pop / Settings); `constants/sectionColors.ts`
- **IDs, Date Keys, Validation:** `lib/id.ts`, `lib/time.ts` (`toDateKey`), `lib/validation.ts`
- **Tests & QA:** `tests/*.test.ts`, `tests/integration/*.test.ts`, `e2e/*.spec.ts`, `qa/impact-map.json`

---

## 8. Checklist: Adding a New Soft-Deletable Backed-Up Entity Table

Touch every step below in one coordinated change (missing a step breaks checksums, restore emptiness checks, or schema guards):

1. **SQLite migration (`core/db/client.ts`):** Scaffold with `npm run new-migration` (`scripts/new-migration.mjs`). Append `if (version < N)` in `runMigrations()` with `CREATE TABLE IF NOT EXISTS ...` (including `id`, `created_at`, `updated_at`, `deleted_at`) and bump `EXPECTED_SCHEMA_VERSION`. Update all 8 `SCHEMA_DOCS` enforced by `tests/agentDocConsistency.test.ts` (`CLAUDE.md`, `AGENTS.md`, `.cursor/rules/superhabits-rules.mdc`, `.github/copilot-instructions.md`, `.cursor/agents/data-agent.md`, `.agents/agents/data-agent.md`, `.cursor/skills/db-and-sync-invariants/SKILL.md`, `.agents/skills/db-and-sync-invariants/SKILL.md` — keeping `.agents/` and `.cursor/` mirrors byte-identical).
2. **Row type (`core/db/types.ts`):** Add and export the TypeScript row interface matching SQLite columns.
3. **ID prefix (`lib/id.ts` + `AGENTS.md`):** Use a unique `createId('<prefix>')` prefix in `features/*/*.data.ts` and register it in `AGENTS.md` `## Entity ID Prefixes` (enforced by `tests/agentDocConsistency.test.ts`).
4. **Backup scope & columns (`core/backup/backup.types.ts`):**
   - Append the table to `BACKUP_ENTITIES` (never reorder historical entries — checksums depend on order).
   - Add canonical column order to `BACKUP_ENTITY_COLUMNS` and add the table to `BACKUP_SOFT_DELETE_ENTITIES`.
   - Snapshot the prior epoch (`KNOWN_HISTORICAL_BACKUP_SCOPE_V<old>_ENTITY_SET`, `BACKUP_SCOPE_V<old>_ENTITY_COLUMNS`), update `resolveBackupScope()` and `backupEntityColumnsForScope()`, and bump `BACKUP_SCOPE_VERSION`.
   - **Scope-version trap (`tests/backupManifest.test.ts`):** `tests/backupManifest.test.ts` asserts `resolveBackupScope({ backupScopeVersion: BACKUP_SCOPE_VERSION + 1, ... }) === null`. Because `resolveBackupScope()` checks `BACKUP_SNAPSHOT_SCOPE_VERSION` before the future-version guard, bumping `BACKUP_SCOPE_VERSION` must keep `BACKUP_SNAPSHOT_SCOPE_VERSION > BACKUP_SCOPE_VERSION + 1` (or bump both coherently with snapshot tests).
5. **Validators & Restore (`core/backup/backupValidators.ts`, `core/backup/backupRestore.ts`):** Add strict row validation, parent-before-child import ordering, and atomic side-effect-free restore insert SQL.
6. **Cloud generations & Portable backup:** Update `core/backup/generations/{generationFormat,capture}.ts` and `core/portable/{portable.types,portableFormat,portableImport}.ts` so snapshots and portable files export, checksum, validate, and restore the table.
7. **Emptiness & ownership inspection (`core/auth/{account.types,account.data}.ts`):** Add the new table to `ACCOUNT_USER_TABLES` / `inspectLocalAccountDataState()` and `TABLES_WITH_DELETED_AT` in `core/auth/account.data.ts` so restore refuses to run when the table has local rows (active or soft-deleted).
8. **Remote & simulation Postgres schemas:** Add a migration under `supabase/migrations/` (table columns, owner-scoped RLS, and updated `backup_generation_capabilities()`, `backup_generation_validate_row`, and `backup_generation_publish_v1` RPCs) and update `simulation/backend/schema.sql`, then run `npm run supabase:schema:validate` (`scripts/validate-supabase-schema.mjs`).
9. **E2E helpers & QA impact map:** Update `e2e/helpers/{accountBackupEntities,failure}.ts` and `qa/impact-map.json` (verify with `npm run qa:impact:validate`).
10. **Tests & verification:** Update/add `tests/backupManifest.test.ts`, `tests/backupRestore*.test.ts`, `tests/portable*.test.ts`, `tests/integration/` restore/backup specs, and run `npm run qa:fast`, `npm run qa:integration`, `npm run supabase:schema:validate`, and `npm run backup:qualify`.
