# SuperHabits — Project Structure Map

Token-dense navigation map. Runtime sources below are authoritative; `docs/knowledge-base/SUPERHABITS_UNIFIED_KNOWLEDGE_BASE.md` is historical only. **Schema v29** is current in `core/db/client.ts`: migrations 13–27 cover processed notification actions, durable sync outbox, owner binding, Gym V2, reward ledger, and recurrence series; **migration 28** adds `habits.unit`, `pomodoro_sessions.linked_habit_id`/`linked_habit_name`, and `idx_workout_session_exercises_log_id`; **migration 29** adds local-only `ai_conversations` and `ai_messages` for the optional BYOM AI Assistant. The habit engine retains effective-dated weekly schedule/target history in `habits.rule_history`. Linked Actions, Backup Completeness V2 / Restore V2, Recoverable Account V1, and Gym V2 cloud/portable recovery are live; **Portable Backup V1** (`core/portable/`) adds a user-controlled file export/import path that works without Supabase.

Current shell truth:

- The app is a single-page experience: `app/` contains only `_layout.tsx` and `index.tsx`. `app/index.tsx` mounts the V2 Living Sanctuary shell (`reboot/shell/RebootAppShell.tsx`, backed by `reboot/store/useRebootData.ts`, `reboot/store/useRebootSession.ts`, and `reboot/shell/navItems.ts`) over the authoritative `features/*.data.ts`, `features/*.domain.ts`, and `core/` layers. Its rail exposes six core studios (**Today**/`overview`, **Habits**/`habits`, **Tasks**/`todos`, **Focus**/`pomodoro`, **Workout**/`workout`, **Nutrition**/`calories`) plus **Passport** (`momentum`) behind `NavigationContext.activeDestination`.
- Settings (`features/settings/SettingsScreen.tsx`) is mounted as a full-screen modal inside `RebootAppShell.tsx` (reachable from the rail, mobile header, World picker, and `#settings` hash).
- Settings is organized into these sections, in render order: Appearance, Accessibility, Backup / Sync / Restore, Portable data, Capture, Notifications / Timer defaults (Notifications + Pomodoro defaults), Nutrition defaults, Developer / Internal.

---

## 1. Core directory roles

| Path             | Role                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`app/`**       | Expo Router only: root stack + single-page entry — `app/_layout.tsx` (root layout + providers + notification action queue) and `app/index.tsx` (mounts `RebootAppShell` wrapped in `WorldThemeProvider`, `RebootFXProvider`, `RebootDataProvider`, and `RebootSessionProvider`). No business logic.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **`reboot/`**    | Mounted V2 Living Sanctuary presentation shell: `reboot/shell/` (`RebootAppShell.tsx`, `navItems.ts`), `reboot/screens/` (`SanctuaryHome`, `HabitGardenScreen`, `QuestBoardScreen`, `FocusObservatoryScreen`, `EnergyArenaScreen`, `FlavorKitchenScreen`, `TrophyVaultScreen`), `reboot/store/` (`useRebootData.ts`, `useRebootSession.ts`), `reboot/progression/` (`livingWorlds.ts`, `speciesPrefs.ts`), `reboot/workout/` (3D exercise demo studio & library, including `studio3d/` V2 skinned rig `FormaSkinnedRig.ts`, `collisionModel.ts`, `equipmentInteraction.ts`, `clipLoader.ts`, `skinnedClips/`), `reboot/components/` (tactile UI & 3D monuments), and `reboot/theme.ts`. Calls `features/*.data.ts` and `features/*.domain.ts` — never touches SQLite directly.                                                                                                                                                                                                                                                                                                                                                                                                                |
| **`core/`**      | Cross-cutting infra: **DB singleton + migrations** (`core/db/client.ts`), **entity types** (`core/db/types.ts`), **app_meta key registry** (`core/db/appMeta.ts`), **account ownership/coordinator** (`core/auth/*`), **sync queue** (`core/sync/sync.engine.ts`), **restore v1 coordinator + types** (`core/sync/restore.*`), **backup completeness v2** (`core/backup/*` — versioned scope, validators, canonical checksums, settings allowlist, backfill, checkpoint, Restore V2), **portable backup v1** (`core/portable/*` — file envelope, export, validate→preview→confirm→atomic import, platform file I/O), **Linked Actions** (`core/linked-actions/*`), **in-app notices** (`core/notifications/` — `inAppNotices.store.ts` + `inAppNotices.types.ts`, surfaced by `core/providers/InAppNoticeProvider.tsx`), **theme tokens + 14-theme registry** (`core/theme/` — `registry.ts`, `tokens.ts`, `themes/`), provider bootstrap (`core/providers/AppProviders.tsx`), theme state (`core/providers/ThemeProvider.tsx`), section-switch state (`core/providers/NavigationProvider.tsx`), PWA SW registration (`core/pwa/registerServiceWorker.ts`), shared **`core/ui/`** primitives. |
| **`features/`**  | Product modules: `{feature}.data.ts` (SQLite + enqueue), optional `{feature}.domain.ts` (pure), `*Screen.tsx` + subcomponents, `types.ts` barrel, `features/shared/` for cross-feature UI + shared types (`GitHubHeatmap.tsx`, `activityTypes.ts`), and `features/assistant/` (optional off-by-default BYOM OpenAI-compatible AI Assistant). Screen-only exceptions are `features/overview/` and `features/settings/`; `features/command/` retains only trimmed reusable validation/resolver/retrieval internals after M1/M4 legacy Command Center UI retirement. Historical planning tables remain importable via `core/backup/legacyPlanningImport.ts`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **`lib/`**       | Pure / platform helpers: `id`, `time`, `validation`, **`supabase`** (optional client/session persistence, Auth API wrappers, anonymous session, email OTP, and `remoteMode`), `useForegroundRefresh`, notifications, horizontal scroll style. **No** `features/`, **no** DB.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **`constants/`** | Design tokens (e.g. `sectionColors.ts` — per-tab section palette).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **`tests/`**     | Vitest: unit project (`tests/**/*.test.ts` + `core/**/__tests__/**/*.test.ts`) and integration project (`tests/integration/**/*.test.ts` against real better-sqlite3 via `tests/integration/helpers/db.ts`); domain/data contracts, command parser/config/executor, linked actions, restore/settings flows, sync engine, and selected DB/provider tests.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

**Also:** `e2e/` Playwright (+ `playwright.config.ts`, `scripts/serve-e2e.js`, feature + journey spec files including `workout-studio3d.spec.ts` + helpers; verify the inventory with `npx playwright test --list`); `public/` static (`sw.js`, `manifest.json`, `studio3d/` with `forma_skinned_v2.glb`, `manifest.json`, and 8 `.shanim` packs); `tools/motion-pipeline/` offline mannequin/MJCF/compiler pipeline (`build_mannequin_v2.py`, `mjcf/`, `compiler/`, `spike/`); `docs/workout-studio/` architecture & migration docs; `assets/` images; `patches/` patch-package; deployment config `vercel.json` (web PWA) and `eas.json` (native builds); Expo app config in `app.json`.

---

## 2. Feature module pattern

```
features/{name}/
  {name}.data.ts    ← SQLite CRUD, syncEngine.enqueue, createId/toDateKey/nowIso
  {name}.domain.ts  ← pure logic, no DB/React (optional but preferred for rules/math)
  {Name}Screen.tsx  ← UI: calls .data + .domain, core/ui, constants, lib/validation
  types.ts          ← re-exports / narrow types
```

Screens are mounted in the single-page shell `app/index.tsx` behind `NavigationContext.activeSection`; there are no per-feature route wrappers.

- **Screen** orchestrates; **never** `getDatabase()` in screen.
- **Data** owns writes, soft delete, `syncEngine.enqueue` where applicable.
- **Domain** unit-tested; **data** may import **domain** pure helpers (e.g. `kcalFromMacros`, `getTomorrowDateKey`).

---

## 3. Database & sync authority (single sources of truth)

| Concern         | File                                                                                            | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| --------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Persistence** | `core/db/client.ts`                                                                             | `getDatabase()`, `initializeDatabase()`, bootstrap DDL, **append-only** `runMigrations()` (`if (version < N)` blocks; current v29). WAL native-only. `schema.sql` = hand-maintained reference snapshot **not** runtime; it lags the runtime DDL (the runtime authority is `runMigrations()`); keep it aligned when touching tables it documents. `core/db/migrations/` holds remote/Supabase reference SQL only — local migrations never live there. |
| **Row shapes**  | `core/db/types.ts`                                                                              | TypeScript entity types consumed by data layer.                                                                                                                                                                                                                                                                                                                                                                                                      |
| **Sync**        | `core/sync/sync.engine.ts`, `core/sync/supabase.adapter.ts`, `core/sync/restore.coordinator.ts` | `SyncRecord`, `SyncEngine`, `syncEngine.enqueue`, `flush` → **`SupabaseSyncAdapter`** on the exported **`syncEngine`** (push upsert; `NoopSyncAdapter` remains for ctor default / tests). Restore v1 preview/import lives beside the adapter and is intentionally narrower than full sync.                                                                                                                                                           |

Remote flush (30s interval / visibility hidden / NetInfo reconnect) when `isRemoteEnabled()` (`lib/supabase.ts`, default **enabled**) and the account coordinator has verified `current Auth UID = local owner binding = every pending outbox owner`. `AppProviders` bootstraps in this order: service-worker registration (web) → `initializeDatabase()` → `syncEngine.hydrate()` (local I/O, no network wait) → legacy Pomodoro session-metadata promotion → `accountCoordinator.bootstrap()` → `accountCoordinator.refresh()` (ownership reconciliation) → restore preview. Sync hydration therefore precedes ownership reconciliation, and only an empty/unbound dataset may create a new anonymous session. Session loss and owner mismatch leave local use available but pause remote work.

---

## 4. Dependency invariants

### Allowed (summary)

- `app/` → `AppProviders`, `features/*Screen`, expo-router layouts.
- `features/*Screen` → `*.data`, `*.domain`, `core/ui`, `constants`, `lib` (e.g. validation, time), `features/shared`.
- `features/*.data` → `core/db/client`, `core/db/types`, `core/sync/sync.engine`, `lib/id`, `lib/time`, `lib/validation`; **may** import `features/*.domain` pure functions and the linked-actions hook surface (`core/linked-actions/linkedActions.engine`, `linkedActions.data`, `linkedActions.types`).
- **core → features (accepted):** `core/sync/restore.coordinator.ts` imports `features/{calories,habits,todos}.data` (restore apply helpers); `core/linked-actions/linkedActions.effects.ts` + `linkedActionsTargetProviders.ts` import feature data layers (linked-action effects + target pickers). This direction is load-bearing — see the no-cycle rule below.
- `features/*.domain` → `lib/time`, `constants`, `features/shared` types; **no** `getDatabase`, **no** React.
- `core/ui` → RN, NativeWind; may use `lib/horizontalScrollViewportStyle`.
- `core/db/client` → expo-sqlite, Platform; **no** feature imports.
- `lib/` → **no** features, **no** DB.

### Violations (do not)

- `getDatabase` in `*Screen.tsx` or `*.domain.ts`.
- `syncEngine.enqueue` from UI — only from **`*.data.ts`** after mutating writes.
- Feature `*.data.ts` importing `core/sync/restore.*` (restore imports feature data → cycle); only the Settings **UI** consumes `restore.coordinator` / `restore.types` for the preview/import flow.
- Any feature module importing `core/linked-actions/linkedActions.effects.ts` or `linkedActionsTargetProviders.ts` — those import feature data, so doing so closes the core → features direction into a cycle.
- `DELETE FROM` on main entity tables (soft delete + filter `deleted_at IS NULL`), except documented exceptions (`habit_completions` at count 0; `saved_meals` hard delete).
- Edit past migration blocks; non-append schema changes.

---

## 5. Entity prefix registry (`createId` in `lib/id.ts`)

Format: `{prefix}_{ms}_{rand8}` — rand8 from a CSPRNG (`expo-crypto` / `crypto.getRandomValues`); local IDs only.

| Prefix                      | Entity / use                                                   |
| --------------------------- | -------------------------------------------------------------- |
| `todo`                      | `todos`                                                        |
| `habit`                     | `habits`                                                       |
| `hcmp`                      | `habit_completions`                                            |
| `cal`                       | `calorie_entries`                                              |
| `smeal`                     | `saved_meals`                                                  |
| `wrk`                       | `workout_routines`, `workout_logs`, session log ids            |
| `ex`                        | `routine_exercises`                                            |
| `eset`                      | `routine_exercise_sets`                                        |
| `wsex`                      | `workout_session_exercises`                                    |
| `sset`                      | `workout_session_sets`                                         |
| `wplan`                     | `workout_weekly_plan`                                          |
| `wover`                     | `workout_schedule_overrides`                                   |
| `bw`                        | `body_weight_entries`                                          |
| `cex`                       | `custom_exercises`                                             |
| `pom`                       | `pomodoro_sessions`                                            |
| `ppre`                      | custom pomodoro presets (`app_meta` payload)                   |
| `guest`                     | guest profile (`app_meta`)                                     |
| `rec`                       | `todos.recurrence_id` (daily series)                           |
| `proj`                      | `projects`                                                     |
| `goal`                      | `goals`                                                        |
| `dplan`                     | `daily_plans`                                                  |
| `wrev`                      | `weekly_reviews`                                               |
| `link`                      | `linked_action_rules`                                          |
| `lchain` / `levt` / `lexec` | linked-action chains / events / executions (local operational) |
| `cmd`                       | command history/drafts (`app_meta` local)                      |

---

## 6. Quick “where does X live?”

| Logic type                      | Location                                                                                                                                        |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Route / tab shell               | `app/`                                                                                                                                          |
| SQL, migrations, `getDatabase`  | `core/db/client.ts` only                                                                                                                        |
| App meta keys                   | `core/db/appMeta.ts` (`appMetaKeys` registry + text/JSON getters/setters)                                                                       |
| In-app notices                  | `core/notifications/inAppNotices.store.ts` + `inAppNotices.types.ts`, surfaced by `core/providers/InAppNoticeProvider.tsx`                      |
| Theme registry                  | `core/theme/registry.ts` — 14 themes in `core/theme/themes/`, plus `tokens.ts`, `contrast.ts`                                                   |
| Entity TS types                 | `core/db/types.ts`                                                                                                                              |
| Sync queue API                  | `core/sync/sync.engine.ts`                                                                                                                      |
| Restore v1 preview/import       | `core/sync/restore.coordinator.ts`, `core/sync/restore.types.ts` (settings UI helper: `features/settings/settingsRestorePreview.ts`)            |
| Cloud Backup V2 / Restore V2    | `core/backup/*` (scope/validators/settings/checkpoint/backfill/restore)                                                                         |
| Portable export/import V1       | `core/portable/*` (`portableFormat`, `portableExport`, `portableImport`, `portableFileIo`); UI: `features/settings/SettingsPortableSection.tsx` |
| Linked Actions contracts/engine | `core/linked-actions/*`                                                                                                                         |
| Reusable RN UI chrome           | `core/ui/`                                                                                                                                      |
| Feature CRUD + enqueue          | `features/*/*.data.ts`                                                                                                                          |
| Pure rules, streaks, formatting | `features/*/*.domain.ts`                                                                                                                        |
| Screens & wiring                | `features/*/*Screen.tsx`                                                                                                                        |
| Global command-center shell     | `features/command/*`, `app/_layout.tsx`                                                                                                         |
| Calories view-mode preference   | `features/calories/CaloriesScreen.tsx`, AsyncStorage key `superhabits.calories.viewMode`                                                        |
| Settings IA buckets             | `features/settings/SettingsScreen.tsx`                                                                                                          |
| IDs / date keys                 | `lib/id.ts`, `lib/time.ts` (`toDateKey` for YYYY-MM-DD)                                                                                         |
| Form messages                   | `lib/validation.ts`                                                                                                                             |
| Section colors                  | `constants/sectionColors.ts`                                                                                                                    |
| Unit tests                      | `tests/*.test.ts` (includes `tests/workoutMotionQaGate.test.ts` for `.shanim` pack & manifest checks)                                           |

---

## 7. Sync enqueue (by entity string)

Enqueued after writes: all 22 `BACKUP_ENTITIES` (`core/backup/backup.types.ts`) ride
the durable outbox through `runSyncedMutation`/`runBackupMutation`: **todos**,
**habits**, **habit_completions**, **calorie_entries**, **saved_meals**,
**workout_routines**, **routine_exercises**, **routine_exercise_sets**,
**workout_logs**, **workout_session_exercises**, **pomodoro_sessions**,
**linked_action_rules**, **weekly_reviews**, **projects**, **goals**,
**daily_plans**, **workout_session_sets**, **custom_exercises**,
**workout_weekly_plan**, **workout_schedule_overrides**, **body_weight_entries**,
**todo_recurrence_series** — plus synthetic
`user_backup_settings` / `backup_manifest` records (hard-delete entities
remote-delete; soft-delete tables push tombstones; nested workout edits
enqueue their own rows). Only local operational state stays unsynced:
`linked_action_events`, `linked_action_executions`,
`processed_notification_actions`.

Restore V2 imports the full V2 scope atomically on a completely empty
device (ALL user tables + outbox via `inspectLocalAccountDataState`) with
integrity verification against the versioned manifest; legacy V1 backups
(no manifest) remain restorable through the V1 path and are labeled
`V1 LEGACY/PARTIAL`. Recover Existing binds an authenticated protected
UUID before entering this same preview/import path; it does not add
merging or account switching.

**Portable Backup V1** (`core/portable/`) is the user-controlled FILE path —
no Supabase required. Export snapshots Scope 11 (22 recoverable entity tables + 4 reward tables), local AI conversation history (portable format version 3), plus recoverable settings (version 6) in one serialized read-only transaction into a
versioned JSON envelope with per-entity checksums, a settings checksum, and
a canonical payload checksum; import validates everything (envelope,
versions, rows, settings, checksums, dependency graph, owner compatibility,
complete emptiness), shows a preview, requires explicit confirmation, and
imports atomically via the side-effect-free Restore V2 apply paths. Owner
fingerprints are one-way compatibility metadata (`lib/portableOwnerFingerprint.ts`);
import-origin metadata (`app_meta portable.last_import_*`) fails closed in
`decideAccountState` so an unrelated account can never silently claim an
imported dataset. A file import never marks cloud backup complete: backfill
markers are reset and `backup.dirty` is set so the owner's next checkpoint
re-uploads the imported state.
