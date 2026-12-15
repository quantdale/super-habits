# SuperHabits Agent Guide

Read this file first in every new session before exploring or editing the repo.

For Codex-based workflows, also read: `docs/codex-workflow.md`

## Startup Checklist

1. Read `docs/PROJECT_STRUCTURE_MAP.md` first.
2. Then read:
   - `.cursorrules`
   - `.cursor/rules/superhabits-rules.mdc`
3. If the task is feature/UI work, also read:
   - `.cursor/skills/feature-module-pattern/SKILL.md`
   - `.cursor/skills/rn-expo-conventions/SKILL.md`
4. If the task is data/DB/sync work, also read:
   - `.cursor/skills/db-and-sync-invariants/SKILL.md`
5. Route work to the right agent:
   - Data/DB/sync/migration issues: `.cursor/agents/data-agent.md`
   - UI/domain/routing/component issues: `.cursor/agents/feature-agent.md`

## Durable Agent Work (ExecPlans)

- Substantial, multi-step, delegated, QA-infrastructure, or context-loss-prone
  work requires a task-specific ExecPlan. Follow `.agent/PLANS.md`.
- OpenSpec-backed work stores its living plan at
  `openspec/changes/<change-slug>/execplan.md`; other substantial work uses
  `.agent/execplans/<task-slug>.md`. Never use one global current-task file.
- Keep the plan's `Current Checkpoint` current throughout the task, including
  the exact next action, decisions, discoveries, changed areas, validation,
  blockers, and remaining definition of done. Update it at every meaningful
  milestone, failure, decision, delegation boundary, and before finishing.
- After context compaction or in a fresh session, reread `AGENTS.md`,
  `.agent/PLANS.md`, and the task plan; inspect `git status --short`,
  `git diff --stat`, `git diff --name-only`, relevant diffs, and recent QA
  evidence; reconcile the checkpoint; run `npm run qa:affected` when
  applicable; then resume from `Exact next action`.
- Conversation history and compaction summaries are not authoritative task
  state. Git is authoritative for actual files; OpenSpec is authoritative for
  required behavior; the ExecPlan is authoritative for implementation state
  and recovery context. Update the plan when those sources disagree.
- Use `docs/testing/autonomous-qa.md` and `qa/impact-map.json` for escalation;
  preserve failures and known gaps, never weaken meaningful tests, and do not
  claim completion without validated definition-of-done evidence.
- New plans declare `Plan-Version: 2` and `Status: ACTIVE`, `BLOCKED`, or
  `COMPLETED`. Use `npm run agent:plans` to discover plans,
  `npm run agent:resume -- --plan <path>` for read-only recovery orientation,
  and `npm run agent:plan:validate -- --plan <path>` before complex-task
  completion. These tools never create a second task-state store.
- After suspected compaction or in a fresh session, run the resume command,
  inspect its Git discrepancy warnings and QA impact, reread relevant files,
  update the task plan, and continue only from its `Exact next action`.
- Keep this section stable. Do not put volatile progress for an individual task
  in `AGENTS.md`.

## Authoritative Docs

- `docs/PROJECT_STRUCTURE_MAP.md`
- `.cursorrules`
- `.cursor/rules/superhabits-rules.mdc`

If this file conflicts with the documents above, follow the more specific authoritative document.

## Historical reference (superseded — not authoritative)

`docs/knowledge-base/SUPERHABITS_UNIFIED_KNOWLEDGE_BASE.md` is kept as
historical record only. Its own header declares it superseded and its baselines
stale, so read it for background and never treat a number in it as current;
derive live values from source. `tests/agentDocConsistency.test.ts` asserts that
the schema version, E2E projects and CI cron quoted in `CLAUDE.md`, this file,
`docs/HANDOFF.md` and `.cursor/rules/superhabits-rules.mdc` match the code.

## Project Overview

SuperHabits is an offline-first productivity app that runs as a Progressive Web App (PWA) on the web and as native Android/iOS apps from a single Expo + React Native codebase.

Key product facts:

- Six core studios (rail labels; internal section keys in parentheses): **Today** (`overview`), **Habits** (`habits`), **Tasks** (`todos`), **Focus** (`pomodoro`), **Workout** (`workout`), and **Nutrition** (`calories`), plus **Passport** (`momentum`) and a full-screen **Settings** modal.
- A single-page experience: `app/index.tsx` mounts the V2 Living Sanctuary shell (`reboot/shell/RebootAppShell.tsx`, rail definitions in `reboot/shell/navItems.ts`) behind `NavigationContext.activeDestination`, with a `tablist` section switcher — a floating bottom dock on narrow viewports and a scrollable left rail on wide viewports. Settings (`features/settings/SettingsScreen.tsx`) opens as a full-screen **modal** from the shell and `#settings` hash. All `reboot/` views read/write exclusively through `features/*.data.ts` and `features/*.domain.ts`.
- Local **SQLite** is the source of truth; writes may optionally be pushed to **Supabase** as a backup.
- UI follows the **Pop** design system (`docs/ui-ux/12-pop-design-system.md`): Nunito type through `core/ui/Text`, chunky rounded surfaces, per-section hues via `useAppTheme().sectionAccents`, and tactile motion that honours reduced motion.
- A **local-only reward layer** (migration 25: XP/levels, streaks + freezes, rotating daily quests, 36 badge tiers, celebration overlay, haptics/synth tones) reads the authoritative feature tables and writes its own four tables, captured in portable and immutable cloud backups without row-level sync (`docs/knowledge-base/gamification.md`).
- Workout is a Gym V2 training workspace: built-in/custom exercise identity, typed prescriptions, weekly planning and date overrides, modality-aware guided sessions, progression, body-weight tracking, exercise progress, and durable recovery all live inside the existing Workout tab.
- **Restore v1** imports a limited entity set (`todos`, `habits`, `calorie_entries`) onto an empty device. **Backup Completeness V2** expands the owner-scoped remote backup to the complete recoverable scope (habit completions, pomodoro sessions, saved meals, full workout structure + history, linked-action rules, allowlisted settings) with a versioned integrity manifest (`backup_manifest`, schema version 2) and an atomic, validate-before-import Restore V2; legacy V1 backups stay restorable and are labeled `V1 LEGACY/PARTIAL`. This is still backup + restore, not full two-way sync.
- **Recoverable Account V1** protects an anonymous backup with a verified email while preserving the same Supabase UUID, and allows existing-account recovery only on an empty device or for the dataset's already-bound owner.
- A local-only dataset owner binding (`app_meta.account.owner_user_id`) prevents session loss or wrong-account Auth state from silently rebinding local data; local use continues while remote sync/restore is paused.
- The command center launches as a **global overlay** mounted by `GlobalCommandCenterHost` in `app/_layout.tsx`; there is no `/command` route.
- Calories supports **Form** and **Diary** modes and remembers the last selected view in AsyncStorage (`superhabits.calories.viewMode`).
- Backup Completeness V2: backfill (`backup.scope_version = 9`; snapshot/generation scope `11` including rewards; settings version `6`; portable format `3` with local AI history), the
  completeness checkpoint, and Restore V2 live in `core/backup/`; the sync
  adapter backs all 22 recoverable entity tables plus synthetic
  `user_backup_settings` / `backup_manifest` records, including Gym V2 custom
  exercises, weekly plans, date overrides, body weight, and modality-rich
  workout history; hard-delete entities remote-delete; restore requires a
  completely empty device and never replays historical side effects.
- Settings is organized into these sections, in render order: Appearance, Accessibility, Backup / Sync / Restore, Portable data, Capture, Notifications / Timer defaults (Notifications + Pomodoro defaults), Nutrition defaults, Developer / Internal.

## Technology Stack

- **Runtime:** Expo SDK `~55.0.31`, React Native `0.83.10`, React `19.2.0`
- **Language:** TypeScript `~5.9.2` (strict mode)
- **Routing:** Expo Router `~55.0.18` (file-based routing in `app/`)
- **Styling:** NativeWind `^4.2.3` + Tailwind CSS `^3.4.19`
- **Database:** `expo-sqlite` (`~55.0.20`); WAL mode on native, SQLite WASM + OPFS on web
- **State:** Local `useState` only; section switching via `NavigationContext.activeSection` (`core/providers/NavigationProvider.tsx`).
- **Backup/Auth:** Supabase (`@supabase/supabase-js`) with anonymous sign-in, email-change protection, and no-create existing-account OTP recovery
- **Networking:** `@react-native-community/netinfo`
- **Notifications:** `expo-notifications` (iOS/Android only)
- **Charts/Lists:** `react-native-gifted-charts`, `@shopify/flash-list`; **drag-reorder:** `react-native-draggable-flatlist` (TodosScreen intentionally uses `DraggableFlatList` — do not convert it to `FlashList`); **date/time picker:** `@react-native-community/datetimepicker`
- **Animations:** `react-native-reanimated`
- **Testing:** Vitest `^4.1.11` (unit/integration), Playwright `^1.58.2` (E2E)
- **Patching:** `patch-package` (runs in `postinstall`)

## Key Configuration Files

| File                   | Purpose                                                                                                                                                                                                   |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `package.json`         | Dependencies, scripts, version `1.0.0`, main `expo-router/entry`                                                                                                                                          |
| `app.json`             | Expo config: scheme `superhabits`, Android package `com.dale16.superhabits`, web static export, COOP/COEP headers, plugins                                                                                |
| `eas.json`             | EAS Build profiles (`development`, `preview` APK, `production`, `e2e-test`); CLI `>= 18.5.0`                                                                                                              |
| `vercel.json`          | Static web PWA auto-deploy on `main` (`git.deploymentEnabled.main: true`): `npm run build:web` → `dist/`, SPA rewrite, COOP/COEP headers, PWA no-cache headers                                            |
| `tsconfig.json`        | Expo TS base, strict, `@/*` → `./*`, Vitest globals                                                                                                                                                       |
| `metro.config.js`      | Metro + NativeWind, `.wasm` asset extension, dev COOP/COEP middleware                                                                                                                                     |
| `babel.config.js`      | Presets: `babel-preset-expo`, `nativewind/babel`; plugin: `react-native-reanimated/plugin` (must be last)                                                                                                 |
| `tailwind.config.js`   | NativeWind preset, content paths, per-tab colors (`todos`, `habits`, `focus`, `workout`, `calories`, `brand`, `surface`)                                                                                  |
| `vitest.config.ts`     | Two projects (unit + integration); unit: `tests/**/*.test.ts` + `core/**/__tests__/**/*.test.ts`; integration: `tests/integration/**/*.test.ts` against real better-sqlite3; `@/` alias, `__DEV__ = true` |
| `playwright.config.ts` | E2E against `http://localhost:8081`, Chromium, `workers: 1` locally, serial files, `scripts/serve-e2e.js`                                                                                                 |
| `scripts/serve-e2e.js` | Static server for E2E; serves `dist/` with `require-corp` COEP and SPA fallback                                                                                                                           |
| `.env` / `.env.local`  | Optional Supabase and command-parser environment variables (no committed secrets)                                                                                                                         |

## Directory Structure

| Path         | Role                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/`       | Expo Router only. Single-page entry: `_layout.tsx` mounts `GlobalCommandCenterHost` + `NavigationProvider`; `index.tsx` renders all six sections behind `NavigationContext.activeSection`. No business logic.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `features/`  | Product feature modules. Standard pattern: `{feature}.data.ts`, `{feature}.domain.ts`, `{Feature}Screen.tsx`, optional `types.ts`. Exceptions use view/screen variants (e.g. `planning-hub/PlanningHubScreen.tsx`, `daily-plan/DailyPlanView.tsx`, `projects/ProjectListView.tsx`): `overview/` is screen-only; `settings/` is a screen plus `settingsRestorePreview.ts`; `command/` is an overlay-first shell; `shared/` holds cross-feature UI and shared types (`activityTypes.ts`); planning modules (`daily-plan/`, `goals/`, `projects/`, `progress/`, `activity/`, `momentum/`, `planning-hub/`, `weekly-review/`) and `quick-capture/` follow the same layering without a `{Feature}Screen.tsx` name. |
| `core/`      | Cross-cutting infrastructure: DB client/migrations, entity types, `app_meta` key registry (`core/db/appMeta.ts`), account ownership/coordinator (`core/auth/`), sync engine + restore, **backup completeness v2 (`core/backup/`: validators, canonical checksums, settings allowlist, backfill, checkpoint, restore)**, linked actions, in-app notices (`core/notifications/` + `core/providers/InAppNoticeProvider.tsx` + `core/ui/InAppNoticeBanner.tsx`), theme system (`core/theme/`), providers, PWA service-worker registration, shared UI primitives (`core/ui/`).                                                                                                                                     |
| `lib/`       | No DB access, no feature imports — but not all pure: `supabase.ts` has auth side effects (module-scope client), `notifications.ts` registers a module-scope notification handler, `useForegroundRefresh.ts` is React hooks. Includes `id.ts`, `time.ts`, `validation.ts`, etc.                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `constants/` | Design tokens such as `sectionColors.ts`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `tests/`     | Vitest unit tests for domain logic, data-layer contracts, command parser/config/executor, linked actions, restore flows, sync engine, and selected DB/provider tests.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `e2e/`       | Playwright E2E specs and helpers. Runs against the static web export in `dist/`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `public/`    | Static PWA assets: `sw.js`, `manifest.json`, icons.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `assets/`    | App icons and splash images.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `scripts/`   | Build/test helpers such as `serve-e2e.js`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `supabase/`  | Supabase Edge Functions (`supabase/functions/parse-ai-command/`, `supabase/functions/user-ai-ask/`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `patches/`   | `patch-package` patches for Metro / React Native CLI plugins.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `docs/`      | Architecture maps, knowledge base, and agent workflows.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

## Architecture & Runtime

### Database

- Single SQLite connection through `getDatabase()` in `core/db/client.ts`.
- Bootstrap DDL runs on first open, then sequential migrations in `runMigrations()`.
- Current stored schema version: **29** (`app_meta.db_schema_version`), adding local-only optional BYOM AI assistant conversation tables (`ai_conversations`, `ai_messages` + `idx_ai_messages_conversation_created`) (29), above optional habit units (`habits.unit`), Focus-to-Habit linkage (`pomodoro_sessions.linked_habit_id`/`linked_habit_name`), and hot-path indexes (`idx_workout_session_exercises_log_id`, `idx_linked_action_events_occurred_at`) (28), above exact completion-spawn parent links for timezone-safe atomic recurring undo (27), above canonical `todo_recurrence_series` content and occurrence date/edit provenance independently of one-off edits (26), above the local reward ledger (25: `gamification_events`, `gamification_streak_freezes`, `gamification_quests`, `gamification_badges` — backed up by portable format 3 and immutable cloud scope 10), on top of the earlier durable state: processed-notification-action state, the SQLite sync outbox and its durable owner binding, the planning entities (16–19), the hardening-wave-v2 durable-state promotion (20: habit lifecycle columns, Pomodoro session metadata columns, `workout_session_sets`, workout timing columns), migration 21 (`daily_plans.top_todo_titles`), Gym V2's routine/session/catalog/planning/body-weight tables (22), deep Gym V2 semantic metadata (23: aliases, instructions, unilateral and external-load snapshots), and hot-path range indexes (24: `pomodoro_sessions.started_at`, `workout_logs.completed_at`, `habit_completions.date_key`, partial `idx_todos_pending_sort`). Next migration: add a new `if (version < 30) { ... }` block.
- `core/db/schema.sql` remains a **reference-only partial snapshot** and is never executed at runtime. It records the v15 owner-bound outbox addition, but it is not a complete replacement for the bootstrap DDL + migration blocks in `core/db/client.ts`; derive the real schema from those runtime sources.
- Entity TypeScript shapes live in `core/db/types.ts`.

### Sync

- `syncEngine` (`core/sync/sync.engine.ts`) publishes a durable SQLite `sync_outbox` row into an in-memory `SyncRecord` queue; the durable table is authoritative across restart.
- Feature data-layer writes call `syncEngine.enqueue({ entity, id, updatedAt, operation })` after mutating synced entities.
- The exported `syncEngine` uses `SupabaseSyncAdapter` (`core/sync/supabase.adapter.ts`), which groups records by entity, reads local rows, and upserts them to Supabase (`onConflict: "id"`).
- `NoopSyncAdapter` is the constructor default for tests.
- `AppProviders` registers `syncEngine.flush()` on a 30-second interval, web `visibilitychange` (hidden), and NetInfo reconnect events — but only when a Supabase client exists (`supabase !== null`, which requires `EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED` plus the Supabase env vars; `isRemoteEnabled()` reports the build flag) and the account coordinator has verified current UID, local binding, and every outbox owner agree.
- Restore v1 (`core/sync/restore.coordinator.ts`) remains the labeled legacy path; Backup Completeness V2 (`core/backup/backupRestore.ts`) previews and imports the complete current Scope-9 dataset only when every account table and outbox row is empty, while frozen Scope-6/7/8 payloads remain compatible.

### Bootstrap

`AppProviders` initializes the app in this order:

1. Service worker registration (web only)
2. Web Locks per-origin DB-ownership claim (`core/storage/dbOwnership.ts`); a contended claim shows the "open in another tab" gate and stops
3. `initializeDatabase()`, bounded by `withLocalDbTimeout`
4. Sync engine hydrate
5. One-time best-effort promotion of pre-v20 device-local Pomodoro session notes/associations into durable `pomodoro_sessions` columns (`migrateLegacySessionMeta`)
6. Pending linked-action recovery (`recoverPendingLinkedActions`)
7. Account coordinator ownership inspection and safe anonymous bootstrap (`core/auth/accountCoordinator.ts`) — a no-op unless cloud is enabled and the Supabase env vars are present
8. Account refresh, then Restore preview check and optional restore prompt
9. Backup maintenance, then pending theme application

(`GestureHandlerRootView` wraps the tree; it is not a bootstrap step.)

Any component that calls a `*.data.ts` function must be a descendant of `AppProviders`.

### Routing

- Single-page model: `app/` contains only `_layout.tsx` and `index.tsx`. There are no `app/(tabs)/`, `app/settings.tsx`, or `app/command.tsx` routes.
- `app/_layout.tsx` mounts `GlobalCommandCenterHost` (overlay host only; no standalone floating launcher) and `NavigationProvider`. Ordinary entry is Add → Describe it; Settings may open the advanced capture overlay explicitly.
- `app/index.tsx` renders the six sections (Today, To Do, Habits, Focus, Workout, Calories) behind `NavigationContext.activeSection`, with a section switcher of plain `Pressable` items (floating bottom tab bar / wide-screen side rail).
- Settings is a full-screen **modal** opened via `openSettings`; the Command Center is a **global overlay** opened via `openCommand`. Old URLs `/settings`, `/command`, and `/(tabs)/*` no longer exist.

### Linked Actions

`core/linked-actions/` stores the rule/event/execution engine that triggers cross-feature effects (for example, completing a todo that is linked to another todo). It has its own data, engine, policy, effects, editor model, and notice modules.

### PWA / Web

- Static web export to `dist/` via `npx expo export -p web`.
- `public/sw.js` uses a versioned cache name `superhabits-shell-<CACHE_VERSION>` (`CACHE_VERSION` is GENERATED as `sha-<content revision>` by `scripts/pwa-shell-revision.mjs` after every export — never edit or bump it by hand).
- `crossOriginIsolated` is required for SQLite WASM; enforced by COOP/COEP headers in Metro dev, `app.json`, and `vercel.json`.

## Layering Rules

### Data layer (`{feature}.data.ts`)

- Owns SQLite reads/writes, soft delete, sync enqueue, ID/time helpers.
- Imports: `getDatabase` from `core/db/client`, `createId` from `lib/id`, `nowIso` / `toDateKey` from `lib/time`, `syncEngine` from `core/sync/sync.engine`.
- All functions start with `const db = await getDatabase()`.
- `SELECT` queries always include `WHERE deleted_at IS NULL`.
- No UI imports, no React.

### Domain layer (`{feature}.domain.ts`)

- Pure logic only.
- No DB imports, no React, no side effects.
- Fully unit-testable.

### UI layer (`*Screen.tsx`, feature components, `core/ui/`, `app/`)

- Presentation and orchestration only.
- Imports from `.data.ts`, `.domain.ts`, `core/ui/`, `constants/`, and `lib/` helpers.
- No direct DB imports.

## Non-Negotiable Invariants

Violating these can cause silent data corruption or break the app on cold start.

1. **Soft delete only** for main entities. Use `UPDATE ... SET deleted_at = '<nowIso()>'` and `WHERE deleted_at IS NULL`. Do not use `DELETE FROM` on synced entity tables.
2. **Sync enqueue on every applicable write.** All 22 `BACKUP_ENTITIES` (see `core/backup/backup.types.ts`) ride the durable outbox through `runSyncedMutation`/`runBackupMutation` — including `pomodoro_sessions`, `workout_logs`, the nested workout tables, `saved_meals`, `linked_action_rules`, planning entities, custom exercises, weekly plans, date overrides, and body weight. Only local operational state stays unsynced: `linked_action_events`, `linked_action_executions`, and `processed_notification_actions`.
3. **DB singleton.** `getDatabase()` in `core/db/client.ts` is the only entrypoint. Never open a second SQLite connection or access the DB before initialization.
4. **IDs via `createId(prefix)` from `lib/id.ts`.** Format: `{prefix}_{timestamp_ms}_{8_random_chars}`. Never use `Math.random()`, `crypto.randomUUID()`, or `Date.now()` alone.
5. **Date keys via `toDateKey()` from `lib/time.ts`.** Returns local-calendar `YYYY-MM-DD`. Migration 5 records `app_meta.date_key_format` and `date_key_cutover`; old rows are not backfilled.
6. **Migrations are append-only.** Never edit existing migration blocks. Add a new `if (version < N+1) { ... }` block in `runMigrations()` in `core/db/client.ts`.
7. **`schema.sql` is a reference-only partial snapshot** (not runtime authority) — the runtime truth is the bootstrap DDL + append-only migration blocks in `core/db/client.ts`; the snapshot records the v15 owner-bound outbox addition but may omit runtime-only details.
8. **Hard-delete exceptions.** `habit_completions` uses `SELECT → INSERT` (new row) or `UPDATE` (count ±1). Hard `DELETE` is allowed only when decrementing from count 1 to 0; the corresponding durable outbox delete intent is still synced. `saved_meals` also hard-deletes by design (`DELETE FROM saved_meals WHERE id = ?` in `features/calories/calories.data.ts`) and its remote delete intent is synced. The workout session-log triple (`workout_logs`, `workout_session_exercises`, `workout_session_sets`) hard-deletes by design because those tables carry no `deleted_at` column: `deleteWorkoutLog` removes the local rows and enqueues a durable remote delete intent per row in the same transaction (`BACKUP_HARD_DELETE_ENTITIES` makes the adapter physically delete remote rows). These are local hard-delete exceptions, not unsynced entities.

## Feature Module Pattern

Standard new feature layout:

```
features/{name}/
  {name}.data.ts       ← SQLite CRUD + sync enqueue
  {name}.domain.ts     ← pure logic
  {Name}Screen.tsx     ← React Native screen
  types.ts             ← local type barrel (optional)
app/index.tsx  ← section mounted in the single-page shell behind NavigationContext.activeSection
```

Current exceptions:

- `features/overview/OverviewScreen.tsx` only (dashboard composes existing modules).
- `features/settings/` is a screen (`SettingsScreen.tsx`) plus restore-preview logic (`settingsRestorePreview.ts`), shown as a full-screen modal.
- `features/command/` is an overlay-first shell with its own provider, screen, parser, config, and executor files.
- `features/shared/` holds cross-feature UI (`GitHubHeatmap`, etc.) and shared types (`activityTypes.ts`, used by 4 domain layers).
- `features/workout/` includes nested screens (`RoutineDetailScreen`, `WorkoutSessionScreen`).
- Planning modules (`features/daily-plan/`, `goals/`, `projects/`, `progress/`, `activity/`, `momentum/`, `planning-hub/`, `weekly-review/`) and `quick-capture/` use view/screen variants (`*View.tsx`, `*Screen.tsx`, `*Modal.tsx`) instead of the `{Feature}Screen.tsx` name.

## Entity ID Prefixes (`createId`)

| Entity                                                                            | Prefix                                          |
| --------------------------------------------------------------------------------- | ----------------------------------------------- |
| `todos`                                                                           | `todo`                                          |
| `habits`                                                                          | `habit`                                         |
| `habit_completions`                                                               | `hcmp`                                          |
| `calorie_entries`                                                                 | `cal`                                           |
| `saved_meals`                                                                     | `smeal`                                         |
| `workout_routines`, `workout_logs`                                                | `wrk`                                           |
| `routine_exercises`                                                               | `ex`                                            |
| `routine_exercise_sets`                                                           | `eset`                                          |
| `workout_session_exercises`                                                       | `wsex`                                          |
| `workout_session_sets`                                                            | `sset`                                          |
| `workout_weekly_plan`                                                             | `wplan`                                         |
| `workout_schedule_overrides`                                                      | `wover`                                         |
| `body_weight_entries`                                                             | `bw`                                            |
| `custom_exercises`                                                                | `cex`                                           |
| `pomodoro_sessions`                                                               | `pom`                                           |
| pomodoro preset (app_meta payload)                                                | `ppre`                                          |
| guest profile (`app_meta`)                                                        | `guest`                                         |
| recurring todo series                                                             | `rec`                                           |
| `projects`                                                                        | `proj`                                          |
| `goals`                                                                           | `goal`                                          |
| `daily_plans`                                                                     | `dplan`                                         |
| `weekly_reviews`                                                                  | `wrev`                                          |
| `linked_action_rules`                                                             | `link`                                          |
| linked-action chains/events/executions (local operational)                        | `lchain`, `levt`, `lexec`                       |
| gamification ledger event (`gamification_events`)                                 | `gxp`                                           |
| backup generation snapshot (`core/backup/generations`)                            | `gsnap`                                         |
| command history/drafts (`app_meta` local)                                         | `cmd`                                           |
| optional BYOM AI assistant (`ai_conversations`, `ai_messages`, profiles, batches) | `aiconv`, `aimsg`, `aiprof`, `aibatch`, `aitok` |

## Build, Run, and Test Commands

```bash
# Install
npm install

# Development
npx expo start
npm run android
npm run ios
npm run web          # headless web dev server (PERSISTENT — never await as a validation gate)
npm run web:dev      # explicit alias for the persistent dev server (same as `web`)
npm run web:verify   # FINITE automated live-web verification (build + owned server + bounded probe + guaranteed cleanup)
npm run web:hygiene  # report web test ports / free an exact owned PID (read-only by default)

# Quality gates
npm run typecheck    # tsc --noEmit
npm run lint         # eslint . --max-warnings 0
npm run lint:fix     # eslint . --fix
npm run format       # prettier --write .
npm run format:check # prettier --check .
npm test             # vitest run

# Web build / deploy
npm run build:web    # npx expo export -p web → dist/ (one-shot, finite)

# E2E (requires dist/ to be up to date — build with `npm run build:e2e`, the
# hermetic export; plain `build:web` inlines local `.env` Supabase creds)
# The hermetic envelope ABORTS non-zero while ambient EXPO_PUBLIC_SUPABASE_URL /
# EXPO_PUBLIC_SUPABASE_ANON_KEY are exported, naming the offending variables.
# Run `unset EXPO_PUBLIC_SUPABASE_URL EXPO_PUBLIC_SUPABASE_ANON_KEY` first —
# this applies to build:e2e, e2e:full, qa:journeys, qa:full, web:verify,
# qa:repeat, web-lifecycle, and qa:native:provision.
npm run e2e          # playwright test (chromium + journeys + pwa + visual projects)
npm run e2e:sync     # remote-boundary journeys against dist-sync/ (:8082) — nightly report-only lane
npm run e2e:report   # open HTML report
npm run e2e:headed   # visible browser for debugging
npm run e2e:debug    # Playwright inspector

# Native E2E (Android can provision the current build on a booted target)
npm run qa:native:android  # local Android smoke
npm run qa:native:provision # build/install current credential-free API-36 x86_64 APK
npm run qa:native:ios      # local macOS/iOS smoke when available
npm run qa:native:lifecycle
npm run qa:native:targeted
```

Current verified baselines:

- `npm run typecheck`: 0 errors at the last verified baseline
- `npm run lint`: 0 errors and 0 warnings (`--max-warnings 0`) at the last verified baseline
- Test counts are intentionally volatile; verify current Vitest and Playwright inventories with `npx vitest list` and `npx playwright test --list` before relying on them. Recoverable Account V1 coverage is in `tests/account.*`, `tests/integration/account*`, and `e2e/journeys/recoverable-account-v1.spec.ts`.

> The simulation platform (`simulation/`) adds scenario/runner/repro layers on top of the journey suite — see `simulation/README.md` and `docs/testing/known-gaps.md`.

## Testing Strategy

> Test counts in this file (and in `docs/`) are **point-in-time**. Before relying on them, verify with `npx vitest list` and `npx playwright test --list` — they drift as specs are added/removed.

### Unit Tests (Vitest)

- Config: `vitest.config.ts` (two projects: `unit` and `integration`)
- Files: unit — `tests/**/*.test.ts` + `core/**/__tests__/**/*.test.ts`; integration — `tests/integration/**/*.test.ts` executed against real better-sqlite3 through `tests/integration/helpers/db.ts`
- Setup: `tests/setup.ts` (unit) / `tests/integration/setup.ts` (integration)
- Coverage emphasis: domain logic, data-layer contracts, command parser/config/executor, linked actions, restore flows, sync engine, and selected DB/provider behavior. Component rendering tests are still limited.
- Every new `*.domain.ts` function should have a Vitest test.

### E2E Tests (Playwright)

- Config: `playwright.config.ts`
- Files: `e2e/*.spec.ts` + `e2e/journeys/*.spec.ts` (inventory drifts — verify with `npx playwright test --list`)
- Runs against the **static web export** in `dist/` served by `node scripts/serve-e2e.js` on `http://localhost:8081`.
- `workers: 1` locally because OPFS + SQLite hold one lock per origin.
- `clearDatabase()` runs in `test.beforeEach`.
- Chromium only, headless by default.
- Report output: `.cursor/playwright-output/e2e-report/`
- Failure artifacts: `.cursor/playwright-output/e2e-failures/`
- Do **not** add `data-testid` attributes to app components to make tests pass.
- If a selector breaks after a UI change, update the selector in the spec; do not weaken assertions.

### Simulation platform (user-simulation)

The user-simulation platform (`simulation/`) layers a typed model + multiple
execution lanes over the journey harness: deterministic/seeded scenarios, repro
bundles, AI exploratory missions, and a disposable-Supabase lane. The runner
now exists (`sim:run`, `sim:validate`) and the lane matrix lives in
`simulation/matrix.ts`. **Read `simulation/README.md` before touching the
platform layer** — it defines the model authoring guide, the lane matrix, the
repro workflow, the isolation rules, and the "which tool for which job"
decision rule.

### Native E2E (Maestro)

- Native flows live in `.maestro/`; they are a focused complement to Playwright,
  not a duplicate feature suite.
- The dedicated EAS profile is `e2e-test`; it creates an Android APK or iOS
  simulator build without production credentials. Do not use Expo Go for native
  lifecycle validation.
- `scripts/qa-native-provision.mjs` builds/installs the current credential-free
  Android E2E equivalent on the documented API-36 x86_64 target and records
  package/source provenance.
- `scripts/qa-native.mjs` performs preflight, auto-provisions Android when
  needed, and writes reports under
  `simulation-output/native/`. Missing Maestro, a booted target, or an
  installed app is an `ENVIRONMENT` blocker, not a pass.
- Native UI/navigation changes require smoke. Native persistence/settings
  changes require targeted persistence flows. Pomodoro, notifications,
  AppState, or lifecycle changes require the lifecycle/notification lane on
  Android and iOS when available.
- `.eas/workflows/native-e2e.yml` is the cloud iOS path and an explicit broader
  native path. It runs manually or with the `native-e2e` pull-request label;
  ordinary web PRs do not implicitly wait for it.
- Notification scheduling-path coverage is not notification-tray delivery.
  Long-running background timers, native `Alert.alert`, and system network
  toggling remain explicit capability gaps in `docs/testing/known-gaps.md`.
- Native failures use the same six classifications as web failures. Preserve
  the flow, platform, target, report, screenshot/log artifacts, and replay
  command before deciding whether the cause is product, test, flake,
  environment, known gap, or ambiguity.

### Pre-PR / Useful Commands

- `/test` — run unit + E2E suite
- `/fix` — classify and fix issues (routes to data-agent or feature-agent)
- `/pre-pr` — full code-quality + live web inspection + optional CI check
- `/e2e-fix` — run E2E and auto-detect selector mismatches
- `.cursor/commands/test.md`, `.cursor/commands/fix.md`, `.cursor/commands/pre-pr.md`

## Server Lifecycle Rule (autonomous agents)

`npm run web` / `npm run web:dev` starts a **persistent Metro development
server**. Autonomous agents MUST NOT await it as a validation gate — it
intentionally never exits, so a shell that waits on it stays alive
indefinitely (this caused a 3.5h "session" whose actual bundles finished in
tens of seconds).

- **Finite paths only for automated work:** `npm run build:web` (one-shot
  static export) and `npm run web:verify` (build → owned static server →
  bounded HTTP/browser probe → guaranteed tree cleanup → port-release check).
  Playwright E2E owns its own server via `scripts/serve-e2e.js`; Metro must
  never replace that.
- **If Metro is genuinely required** for interactive HMR inspection, start it
  as a managed background process, wait for readiness, perform the
  inspection, then terminate the **exact owned process tree** immediately
  (Windows: `taskkill /PID <ownedPid> /T /F`). Never run `taskkill /IM
node.exe` or `killall node` — those kill unrelated user processes.
- **Final hygiene gate:** before finishing a campaign, run
  `npm run web:hygiene` and confirm 8081/8082 are free (or that remaining
  owners are unrelated). Never finish a campaign with campaign-owned servers
  listening on development/test ports.

## Deployment

### Vercel (Web PWA — Automatic Production Deployments on `main`)

- **Permanent Owner Policy (2026-12-15):** Super Habits is under active development and `https://super-habits.vercel.app` is the owner's live personal testing environment. Every push to `main` automatically triggers a Vercel production deployment (`vercel.json` `git.deploymentEnabled.main: true`; `snyk-fix-*`, `campaign/*`, and `frontend-v3-*` remain disabled). Agents do **not** need separate deployment authorization after pushing verified work to `main`; always run `npm run qa:fast` (and applicable tests) before pushing, and never force-push `main`.
- Project: `super-habits` (`https://super-habits.vercel.app`) — Node `22.x`.
- Build command: `npm run build:web` (runs Expo static web export with `SH_SIM_BRIDGE=disabled`, fail-closed bridge scan, and automatic content-derived `CACHE_VERSION` injection via `scripts/pwa-shell-revision.mjs` into `dist/sw.js` so installed PWAs detect and apply updates).
- Production environment variables configured on Vercel: `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (preserving existing Supabase configuration; `EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED` remains opt-in/unset unless explicitly enabled).
- Ignore step: `scripts/vercel-ignore-build.sh` skips rebuilds only for pure documentation/agent-bookkeeping commits (`*.md`, `docs/*`, `.agent/*`, `openspec/*`).
- Output directory: `dist`
- SPA rewrite: `/(.*)` → `/index.html`
- Headers: `Cross-Origin-Embedder-Policy: require-corp`, `Cross-Origin-Opener-Policy: same-origin` (required for OPFS SQLite), plus `Cache-Control: no-cache, no-store, must-revalidate` on `/sw.js`, `/index.html`, and `/manifest.json`.

### EAS (Native Android preview)

```bash
eas build -p android --profile preview
```

- Android package: `com.dale16.superhabits`
- Build type: `apk`
- Native E2E profile: `eas build -p android --profile e2e-test` or
  `eas build -p ios --profile e2e-test`; do not submit these builds.
- EAS workflow: `.eas/workflows/native-e2e.yml`.

### CI (GitHub Actions)

`.github/workflows/ci.yml` runs four jobs — `quality`, `e2e`, `e2e-feature` (chromium feature suite in 4 shards, PR + main push) and `nightly` (daily cron `0 17 * * *` UTC = 01:00 Asia/Manila) — lane ids match `simulation/matrix.ts`. Jobs have finite timeouts. Per the owner's permanent active-development policy, pushes to `main` automatically deploy to Vercel production (`https://super-habits.vercel.app`) as a personal live testing environment while CI continues running full quality/E2E verification:

1. **quality** — `npm run typecheck` + `npm run lint` + `npm run test` (Vitest
   runs **both** projects — unit **and** integration — under `TZ=Asia/Manila`).
   Runs on every trigger (PR, push, schedule, dispatch). Its final gate step is
   the production-dependency advisory gate (`node scripts/audit-runtime-deps.mjs`),
   which stays in this job deliberately and fails the job (and the run) whenever
   policy requires.
2. **e2e** — runs **independently of `quality`** (no `needs:` edge — it consumes
   no quality output and builds its own artifacts), on PRs and on `push` to
   `main` (and manual `workflow_dispatch`); skipped on `schedule` (the `nightly`
   job covers it). Independence is **test execution only**: while the dependency
   audit in `quality` is red, this job still executes and reports its real
   result, the run stays red, and release stays blocked — green E2E is not
   release authorization.
   - **PR lane:** `npm run visual` + `npm run e2e:journeys` (full journeys
     project; the chromium feature suite runs in `e2e-feature`) + `npm run sim:validate` +
     `npm run sim:run -- --mode deterministic --scenario @p0` (deterministic
     scenario subset, ≤ 10 min budget).
   - **main lane:** `npm run e2e` minus the chromium project (full journeys +
     pwa + visual) + the simulation self-test, with the chromium feature suite
     in the sharded `e2e-feature` job (same as PRs) +
     `npm run sim:run -- --mode deterministic` (full library) +
     `dist-sync/` build with DUMMY Supabase env (never PRs, never quality). The
     `dist-sync/` artifact is built and uploaded here for inspection, but the
     `journeys-sync` lane itself does NOT run in this gating job — the lane table
     (`simulation/matrix.ts`) declares it `gates: false`, and
     `scripts/release-facts-guard.mjs` (run by `qa:fast`) pins that the gating
     `e2e` job never runs it. It runs in the `nightly` job below,
     report-only.
   - Uploads `e2e-report`, `simulation-output/` (run reports, digests, traces,
     repro bundles), and `dist-sync/` — all 7-day retention.
3. **nightly** — `schedule`-only (also independent of `quality`): full
   `npm run e2e` (full
   journeys) + seeded scenario lane (`sim:run -- --mode seeded`) + `dist-sync/`
   build + `npm run e2e:sync` (the `journeys-sync` project runs the remote-boundary
   journey steps, including the restore-prompt branches, against `dist-sync/` on
   :8082) + the disposable-backend lane (runs only when `SUPABASE_ACCESS_TOKEN`
   is configured; `simulation/backend/guard.ts` hard-isolates it). Non-gating.

The AI exploratory lane and the disposable backend never run on PRs, and the
`dist-sync` build never runs in the quality job — forbidden combinations are
enforced by `validateMatrix()` in `simulation/matrix.ts`.

Native E2E is intentionally outside the ordinary GitHub quality job because
Maestro/device workers and EAS credentials are platform infrastructure. The
EAS workflow is the explicit/manual or `native-e2e`-labeled path; unavailable
iOS or Android infrastructure must be reported as `EXTERNAL BLOCKER`/`NOT RUN`,
never as cross-platform success.

### Autonomous QA workflow

Use `docs/testing/autonomous-qa.md` as the agent-facing escalation guide. Start
with `npm run qa:fast`, inspect `npm run qa:affected` for changed-file impact,
then run the required integration, focused journey, deterministic simulation,
timezone, or full gates. Verification lanes stay deterministic; seeded and AI
exploration preserve their seed/evidence and never replace a gate. On failure,
preserve the assertion and artifacts, reproduce with the same scenario/persona/
seed when applicable, classify as `PRODUCT_BUG`, `TEST_BUG`, `FLAKY_TEST`,
`ENVIRONMENT`, `EXPECTED_KNOWN_GAP`, or `SPEC_AMBIGUITY`, then fix the underlying
issue and rerun. Never delete/skip/weaken a meaningful test, add blind retries
or arbitrary timeout increases, or ignore persisted DB state because the UI
looks correct.

For every change, use `qa/impact-map.json` through `npm run qa:affected` before
choosing the cheapest sufficient gates. A pure domain change normally stops at
its unit/integration gates; native UI, settings persistence, Pomodoro,
notifications, and lifecycle changes escalate to the corresponding native
commands. A native command that cannot run must remain visible in the handoff.

### Hermetic build environment (ambient `EXPO_PUBLIC_*`)

`npm run build:e2e` and every lane built on it refuse to run while
`EXPO_PUBLIC_SUPABASE_URL` or `EXPO_PUBLIC_SUPABASE_ANON_KEY` are exported: the
hermetic envelope aborts non-zero and names the offending variables. This is
correct behavior, not a bug to work around. Run
`unset EXPO_PUBLIC_SUPABASE_URL EXPO_PUBLIC_SUPABASE_ANON_KEY` before
`build:e2e`, `e2e:full`, `qa:journeys`, `qa:full`, `web:verify`, `qa:repeat`,
`web-lifecycle`, or `qa:native:provision`.

The native certification path (`qa:native:provision` and the Android runner's
`checkTarget`) additionally requires an EMPTY
`git status --porcelain=v1 --untracked-files=all`, so untracked evidence kept on
disk (for example a preserved iOS extract or an active `openspec/changes/*`
directory) blocks it even when every tracked change is committed. Certify from a
clean checkout of the same commit instead of deleting preserved evidence.

## Environment Variables

Cloud gate (opt-in; unset = local-only, the shipped production default since 2026-12-01):

- `EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED` (`lib/cloudAccount.ts`) — without it no Supabase client is constructed, even when the Supabase vars below are set

Supabase (optional; only used when the cloud gate is on):

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`

Command parser (optional real-parser path):

- `EXPO_PUBLIC_AI_COMMAND_PARSE_MODE` — use `remote_with_fallback` to enable remote parsing
- `EXPO_PUBLIC_AI_COMMAND_INTERNAL_ROLLOUT` — allow internal rollout toggle
- `EXPO_PUBLIC_AI_COMMAND_BACKEND_HOST`
- `EXPO_PUBLIC_AI_COMMAND_SUPABASE_FUNCTION_NAME`
- `EXPO_PUBLIC_AI_COMMAND_PROXY_URL`

Because Expo public env vars are bundled into the client, never put real secrets in `EXPO_PUBLIC_*` variables.

## Code Style & Conventions

- Source files: `camelCase` (e.g. `todoHelpers.ts`)
- React components: `PascalCase` (e.g. `TodoCard.tsx`)
- Data layer: `{feature}.data.ts`
- Domain layer: `{feature}.domain.ts`
- Screens: `{Feature}Screen.tsx`
- Sections: rendered in `app/index.tsx` behind `NavigationContext.activeSection` (no per-feature route files)
- Styling: NativeWind `className` with Tailwind utility classes. Do **not** use `StyleSheet.create()` for new code.
- Lists: use `@shopify/flash-list` (`FlashList`), not `FlatList` — except `features/todos/TodosScreen.tsx`, which intentionally uses `DraggableFlatList` (`react-native-draggable-flatlist`) for drag-reorder; do not convert it.
- Animations: `react-native-reanimated`.
- SVG: `react-native-svg`.
- Safe area: use `<Screen>` from `core/ui/Screen.tsx`.
- Platform detection: `Platform.OS === 'web' | 'ios' | 'android'`.
- Refresh pattern: re-call the list function after every mutation.

## Security Considerations

- **No hard deletes** on main synced entities; soft delete preserves data and keeps backup rows consistent.
- **ID generation** uses `createId(prefix)` to avoid collisions and ensure predictable entity prefixes.
- **Timestamps/date keys** are centralized so sync and queries agree on formats.
- **COOP/COEP headers** are required in dev and production for SQLite WASM (`crossOriginIsolated`).
- **Supabase auth** centers anonymous sessions (anonymous sign-in is optional per project config) plus email-OTP account recovery; no user passwords are handled.
- **Environment variables** use the `EXPO_PUBLIC_*` prefix, meaning they are public to the client bundle. Do not store private API keys or secrets in them.
- **Migrations are append-only** to prevent corrupting existing user databases.
- **Sync engine** snapshots the queue before flushing and restores records on adapter failure to avoid silent data loss.

## Task Routing

| Area                               | Read                              |
| ---------------------------------- | --------------------------------- |
| Data/DB/sync/migration issues      | `.cursor/agents/data-agent.md`    |
| UI/domain/routing/component issues | `.cursor/agents/feature-agent.md` |

## Suggested Session Bootstrap Prompt

Use this in a new chat session:

`Read AGENTS.md and follow it before making changes.`

## Cross-project UX, DX, and AX principles

Cut taglines, helper text and secondary labels. If a screen needs them to make sense, fix the layout.

Make the best decision that will elevate all three: the user experience (UX), developer experience (DX), and agent experience (AX) always, without breaking anything.
