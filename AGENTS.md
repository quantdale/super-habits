# SuperHabits Agent Guide

Read this file first in every new session before exploring or editing the repo. For Codex workflows, also read `docs/codex-workflow.md`.

## Startup Checklist

1. Read `docs/PROJECT_STRUCTURE_MAP.md` (single-source architecture map + new-entity checklist).
2. Read `.cursorrules` and `.cursor/rules/superhabits-rules.mdc`.
3. For feature/UI work: read the [design constitution](docs/ui-ux/design-constitution.md), `.cursor/skills/feature-module-pattern/SKILL.md`, `.cursor/skills/rn-expo-conventions/SKILL.md`, and `.cursor/agents/feature-agent.md`.
4. For data/DB/sync/migration work: read `.cursor/skills/db-and-sync-invariants/SKILL.md` and `.cursor/agents/data-agent.md`.
5. For workout exercises, demos, gym equipment or the mannequin: read `.agents/skills/workout-exercises/SKILL.md`.
6. **Historical reference (not authoritative):** `docs/knowledge-base/SUPERHABITS_UNIFIED_KNOWLEDGE_BASE.md` is superseded history only; derive live facts from source.

## Durable Agent Work (ExecPlans)

- Substantial, multi-step, delegated, or context-loss-prone work requires a task-specific `Plan-Version: 2` ExecPlan following `.agent/PLANS.md`:
  - OpenSpec changes: `openspec/changes/<change-slug>/execplan.md`
  - Other substantial work: `.agent/execplans/<task-slug>.md` (never a single global file).
- Commands: `npm run agent:plans -- --active` (discover), `npm run agent:resume -- --plan <path>` (read-only recovery orientation), `npm run agent:plan:validate -- --plan <path>` (gate before completion).
- **Authority split:** Git = actual files; OpenSpec = required behavior; ExecPlan = implementation & recovery state (never conversation summaries). Update `Current Checkpoint` at every milestone, failure, decision, delegation boundary, and before finishing. Never store volatile task state in `AGENTS.md`.
- After compaction or in a fresh session: run `agent:resume`, inspect `git status --short` / `git diff --stat`, reconcile the checkpoint, then continue from `Exact next action`.

## Live V2 Living Sanctuary Surface Map

SuperHabits is a single-page Expo + React Native app shipping to Web (PWA), iOS, and Android. `app/` contains only `_layout.tsx` and `index.tsx` (no `/(tabs)/*`, `/settings`, or `/command` routes).

`app/index.tsx` mounts `<RebootThemeProvider><RebootFXProvider><RebootDataProvider><RebootSessionProvider><RebootAppShell /></RebootSessionProvider></RebootDataProvider></RebootFXProvider></RebootThemeProvider>` behind `NavigationContext.activeDestination` (`core/providers/NavigationProvider.tsx`). The rail (`reboot/shell/navItems.ts`) renders as a scrollable left rail on desktop (`>= 980px`) and a labeled 6-tab dock below the scroll area with Passport, Themes, Settings and Quick Add in the mobile header:

| Nav Label   | Internal Key | Mounted Screen (`reboot/screens/`)     | Store & Data Layer                                          |
| ----------- | ------------ | -------------------------------------- | ----------------------------------------------------------- |
| `Today`     | `overview`   | `SanctuaryHome.tsx`                    | `reboot/store/useRebootData.ts` → `features/*/*.data.ts`    |
| `Habits`    | `habits`     | `HabitGardenScreen.tsx`                | `useRebootData.ts` → `features/habits/habits.data.ts`       |
| `Tasks`     | `todos`      | `QuestBoardScreen.tsx`                 | `useRebootData.ts` → `features/todos/todos.data.ts`         |
| `Focus`     | `pomodoro`   | `FocusObservatoryScreen.tsx`           | `useRebootData.ts` → `features/pomodoro/pomodoro.data.ts`   |
| `Workout`   | `workout`    | `EnergyArenaScreen.tsx`                | `useRebootData.ts` → `features/workout/workout.data.ts`     |
| `Nutrition` | `calories`   | `FlavorKitchenScreen.tsx`              | `useRebootData.ts` → `features/calories/calories.data.ts`   |
| `Passport`  | `momentum`   | `TrophyVaultScreen.tsx`                | `useRebootData.ts` → `features/gamification/gamification.*` |
| `Settings`  | `settings`   | `features/settings/SettingsScreen.tsx` | Full-screen modal (`core/backup/`, `core/portable/`, data)  |

- **CRITICAL — Unmounted Legacy Code Warning:** Non-Settings `features/*/*Screen.tsx` files and `features/assistant/GlobalAssistantHost.tsx` are **unmounted legacy code**. Do NOT edit them expecting live V2 UI changes. Live UI changes go in `reboot/screens/*.tsx`, `reboot/shell/RebootAppShell.tsx`, `reboot/components/`, or `features/settings/`.
- **Quick Add:** Built directly into `RebootAppShell.tsx` (`Cmd+K`/`Ctrl+K` on web or rail/header `+` button). There is no `/command` route or global command-center overlay host.
- **Settings rendered sections (6, in order — `features/settings/SettingsScreen.tsx`):** 1. Appearance, 2. Accessibility & Feedback, 3. Portable Backup (local-only or opt-in cloud + file export/import), 4. Module Defaults (Notifications, Focus timer, Workout, Nutrition), 5. Optional BYOM Assistant, 6. About & Diagnostics (`+ SettingsDeveloperSection` when `__DEV__`).
- **Styling split:** `reboot/` uses `reboot/theme.ts` tokens + inline RN styles; `features/settings/` and `core/ui/` use NativeWind 4 / Pop design tokens (`core/theme/`). Avoid `StyleSheet.create()` in new NativeWind screens except JS-dynamic values.

## Runtime, Database & Sync Architecture

- **Stack:** Expo `~55.0.31`, React Native `0.83.10`, React `19.2.0`, TypeScript `~5.9.2` (strict, `@/*` alias), Expo Router `~55.0.18`, NativeWind `^4.2.3` + Tailwind `^3.4.19`, `expo-sqlite` (`~55.0.20`; WAL on native, SQLite WASM + OPFS on web). Supported toolchain: Node `22.23.2` (`.nvmrc`) and `npm 10.9.x` (`npm run dev:doctor`). Unused installed dep: `date-fns` (do not wire up without a decision).
- **Database:** Single SQLite connection via `getDatabase()` in `core/db/client.ts`. Current stored schema version is **29** (`EXPECTED_SCHEMA_VERSION = 29`). Next migration: append `if (version < 30) { ... }` in `runMigrations()` and bump `EXPECTED_SCHEMA_VERSION` (scaffold via `npm run new-migration`). `core/db/schema.sql` is a stale partial snapshot and never executed at runtime. Entity row shapes live in `core/db/types.ts`; `app_meta` keys live in `core/db/appMeta.ts`.
- **Local-First & Cloud Gate:** `EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED` (`lib/cloudAccount.ts`) is **opt-in** and defaults to `false` (local-only). When unset, `isRemoteEnabled()` is `false`, `supabase` is `null`, no network requests fire, and **Portable Backup** (`core/portable/`, format v3, snapshot scope 11 including the 4 local-only `gamification_*` tables + optional AI history, settings v6) is the sole backup path.
- **Cloud Backup Completeness V2 & Recoverable Account V1 (opt-in):** When `EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED` + `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` are set, `syncEngine` (`core/sync/sync.engine.ts` + `supabase.adapter.ts`) flushes the durable SQLite `sync_outbox` (30s interval, web `visibilitychange` hidden, NetInfo reconnect) for all **22 `BACKUP_ENTITIES`** (`core/backup/backup.types.ts`, scope v9) + synthetic `user_backup_settings` / `backup_manifest`. Owner binding (`app_meta.account.owner_user_id`, `core/auth/accountCoordinator.ts`) pauses remote work on session loss or wrong account rather than rebinding local data. Push-only backup + atomic empty-device restore (never two-way sync). Never put secrets in `EXPO_PUBLIC_*`.
- **Bootstrap order (`core/providers/AppProviders.tsx`):** SW registration (web) → Web Locks per-origin DB-ownership claim (`acquirePageDbOwnership`; contended tab shows recovery gate) → `initializeDatabase()` (timeout-bounded) → `syncEngine.hydrate()` → `migrateLegacySessionMeta()` → `reconcilePomodoroActiveTimerAtBoot()` → `recoverPendingLinkedActions()` + `pruneSettledLinkedActionHistory(30)` → `accountCoordinator.bootstrap()` / `.refresh()` → restore preview → `runBackupMaintenance` → `applyPendingThemeApplication()`. Any component calling `*.data.ts` must be under `AppProviders`.
- **Web / PWA:** `crossOriginIsolated` (required for SQLite WASM + OPFS) is enforced via COOP/COEP headers (`same-origin` / `require-corp`) in `metro.config.js`, `app.json`, and `vercel.json`. `public/sw.js` `CACHE_VERSION` (`superhabits-shell-<CACHE_VERSION>`) is **content-generated** (`sha-...`) by `scripts/pwa-shell-revision.mjs` across all export lanes — never hand-edit it.

## Non-Negotiable Invariants

1. **Soft delete only** on main entity tables (`UPDATE ... SET deleted_at = '<nowIso()>'`, always filter `WHERE deleted_at IS NULL`). Documented hard-delete exceptions (`BACKUP_HARD_DELETE_ENTITIES`, all still enqueued for remote delete): `habit_completions` (count 1→0), `saved_meals` (`deleteSavedMeal`), and the workout session-log triple (`workout_logs`, `workout_session_exercises`, `workout_session_sets` via `deleteWorkoutLog`).
2. **Sync enqueue on every write:** All 22 `BACKUP_ENTITIES` route through `runSyncedMutation` / `runBackupMutation` in `*.data.ts`. Only local operational tables (`linked_action_events`, `linked_action_executions`, `processed_notification_actions`) and local-only reward/AI tables (`gamification_*`, `ai_*`, captured in portable/snapshot scope) stay off row-level sync.
3. **Strict layering:** `reboot/` and `*Screen.tsx` never import `getDatabase` or `expo-sqlite`; `*.domain.ts` is pure (no DB, no React); `*.data.ts` owns SQLite + outbox + `createId`/`toDateKey`; `lib/` never imports `features/` or DB.
4. **DB singleton:** Every `*.data.ts` function starts with `const db = await getDatabase()`. Never open a second SQLite connection.
5. **IDs & date keys:** Always use `createId(prefix)` (`lib/id.ts` → `{prefix}_{ms}_{rand8}`) and `toDateKey()` (`lib/time.ts` → local calendar `YYYY-MM-DD`). Never use `Math.random()`, `crypto.randomUUID()`, or bare `Date.now()`.
6. **Append-only migrations:** Never edit past migration blocks. Append `if (version < 30)` and bump `EXPECTED_SCHEMA_VERSION` in `core/db/client.ts`. For a new backed-up entity table, follow the full checklist in `docs/PROJECT_STRUCTURE_MAP.md`.

## Fastest Reliable Agent Workflow & Commands

```bash
# Fast inner loop (prefer npm run over npx — works identically in pwsh/bash)
npm run dev:doctor                # verify Node 22.23.2 (.nvmrc), npm 10.9.x & local tools
npm test                          # Tier 1 fast inner-loop unit suite (about 10s; domain/sync/backup/validation and all exercise demos)
npm run exercises:check           # find equipment or limbs passing through the body in workout demos
npm run exercises:fix             # fix them automatically; run after adding or changing an exercise
npm run typecheck                 # tsc --noEmit
npm run lint                      # cached ESLint (fast inner-loop; cross-file/type-aware edits may need lint:nocache)
npm run lint:nocache              # cold authoritative ESLint (used by CI quality)
npm run validate:themes           # WCAG contrast validation for core/theme/registry.ts
npm run supabase:schema:validate  # static Supabase migration/contract checks
npm run openspec:validate         # validate OpenSpec specifications
npm run brand:inventory           # canonical naming check
npm run test:smoke                # Tier 2 milestone smoke suite (isolated in-memory SQLite migrations, CRUD/outbox, portable round-trip)
npm run build:web                 # production static web export + PWA shell revision -> dist/
npm run web:hygiene               # inspect/free owned ports (8081/8082)
```

## Server Lifecycle Rule

- `npm run web` / `npm run web:dev` runs a **persistent Metro server** that never exits. Autonomous agents MUST NOT await it as a validation gate.
- Use finite commands such as `npm run build:web` for build verification.
- If Metro is ever launched in the background, terminate only the exact owned PID tree (`taskkill /PID <ownedPid> /T /F` on Windows). Never run `taskkill /IM node.exe` or `killall node`.
- Run `npm run web:hygiene` before finishing a campaign to ensure no campaign-owned servers linger on ports `8081`/`8082`.

## CI & Deployment

- **GitHub Actions (`.github/workflows/ci.yml`):** `quality` job (`typecheck`, Deno edge-function check, `lint:nocache`, Tier 1 `npm test`, Tier 2 `npm run test:smoke`, `validate:themes`, `openspec:validate`, `release-facts-guard.mjs`, `brand:inventory`, `agent:plan:validate:all`, `build:web`, and gating `scripts/audit-runtime-deps.mjs`).
- **Vercel Production (`https://super-habits.vercel.app`):** Auto-deploys on push to `main` (`vercel.json` `git.deploymentEnabled.main: true`, `npm run build:web` → `dist/`, Node `22.x`; `scripts/vercel-ignore-build.sh` skips pure doc/bookkeeping commits). Use `npm test` for fast iterative verification, and run `npm test`, `npm run test:smoke`, `npm run typecheck`, `npm run lint:nocache`, and `npm run build:web` before milestone sign-off/pushing; never force-push `main`.
- **Native EAS:** `eas build -p android --profile preview` (package `com.dale16.superhabits`).

## Entity ID Prefixes (`createId`)

Every `createId(prefix)` call in `app/`, `core/`, `features/`, `lib/`, and `reboot/` must use a registered prefix:

- **Tasks & Habits:** `todo` (`todos`), `rec` (`todo_recurrence_series` / `recurrence_id`), `habit` (`habits`), `hcmp` (`habit_completions`).
- **Nutrition & Focus:** `cal` (`calorie_entries`), `smeal` (`saved_meals`), `pom` (`pomodoro_sessions`), `ppre` (custom Pomodoro presets in `app_meta`).
- **Workout (Gym V2):** `wrk` (`workout_routines`, `workout_logs`), `ex` (`routine_exercises`), `eset` (`routine_exercise_sets`), `wsex` (`workout_session_exercises`), `sset` (`workout_session_sets`), `wplan` (`workout_weekly_plan`), `wover` (`workout_schedule_overrides`), `bw` (`body_weight_entries`), `cex` (`custom_exercises`).
- **Linked Actions & Operational:** `link` (`linked_action_rules`), `lchain` / `levt` / `lexec` (local operational chains/events/executions), `cmd` (local command drafts/history).
- **Rewards, Backups & Assistant:** `gxp` (`gamification_events`), `gsnap` (`core/backup/generations` snapshot), `aiconv` (`ai_conversations`), `aimsg` (`ai_messages`), `aiprof` (AI provider profiles), `aibatch` / `aitok` (AI tool batches/tokens).
- **Historical / `app_meta`:** `proj` (`projects`), `goal` (`goals`), `dplan` (`daily_plans`), `wrev` (`weekly_reviews`), `guest` (guest profile).

## Pointers & Principles

- Architecture, import boundaries, and new-entity checklist: `docs/PROJECT_STRUCTURE_MAP.md`
- Active release/handoff status: `docs/HANDOFF.md`
- **UX / DX / AX:** Cut taglines, helper text, and secondary labels—if a screen needs them to make sense, fix the layout. Elevate UX, DX, and AX together without breaking behavior.
