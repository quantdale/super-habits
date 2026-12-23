# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

SuperHabits is an offline-first productivity app built as a single-page experience shipping to Web (PWA), iOS, and Android from one Expo + React Native codebase. `app/index.tsx` mounts the V2 Living Sanctuary shell (`reboot/shell/RebootAppShell.tsx`, rail in `reboot/shell/navItems.ts`) behind `NavigationContext.activeDestination`: six core studios (**Today**/`overview`, **Habits**/`habits`, **Tasks**/`todos`, **Focus**/`pomodoro`, **Workout**/`workout`, **Nutrition**/`calories`), **Passport** (`momentum`), built-in **Quick Add** (`Cmd+K`/`Ctrl+K`), and a full-screen **Settings** modal (`features/settings/SettingsScreen.tsx`). Local **SQLite is the source of truth**; writes are optionally pushed to Supabase as backup when enabled (push-only + empty-device restore — **not** two-way sync).

Stack: Expo SDK `~55.0.31`, React Native `0.83.10`, React `19.2.0`, TypeScript `~5.9.2` (strict), Expo Router `~55.0.18`, NativeWind 4 + Tailwind 3, `expo-sqlite` (WAL native / SQLite WASM + OPFS on web), Supabase (opt-in anonymous auth + email-OTP recovery). Toolchain: Node `22.23.2` (`.nvmrc`) and `npm 10.9.x` (`npm run dev:doctor`).

## Authoritative docs

`AGENTS.md` is the primary entry guide — read it first. Deeper references:

- `docs/PROJECT_STRUCTURE_MAP.md` — single-source architecture map, live mount table, and new-entity checklist
- `.cursor/rules/superhabits-rules.mdc` — invariants and conventions
- `.cursor/agents/data-agent.md` (DB/sync/migration work), `.cursor/agents/feature-agent.md` (UI/domain/routing)

`docs/knowledge-base/SUPERHABITS_UNIFIED_KNOWLEDGE_BASE.md` is superseded historical reference only — never treat it as authoritative. If this file conflicts with `AGENTS.md` or `docs/PROJECT_STRUCTURE_MAP.md`, follow the more specific one.

## Commands

```bash
# Fast inner loop (prefer npm run over npx — works identically in pwsh/bash)
npm run dev:doctor                # verify Node 22.23.2 (.nvmrc), npm 10.9.x & local tools
npm test                          # Tier 1 fast inner-loop unit suite (<1s warm)
npm run exercises:check           # find equipment or limbs passing through the body in workout demos
npm run exercises:fix             # fix them automatically; see .agents/skills/workout-exercises/SKILL.md
npm run typecheck                 # tsc --noEmit
npm run lint                      # cached eslint . --max-warnings 0 (zero warnings)
npm run lint:nocache              # cold ESLint (bypass .eslintcache)
npm run validate:themes           # node scripts/validate-theme-contrast.mjs
npm run supabase:schema:validate  # static Supabase migration/contract validation
npm run openspec:validate         # openspec validate --all
npm run test:smoke                # Tier 2 milestone SQLite smoke suite (milestone sign-off)
npm run build:web                 # production static web export + PWA shell revision -> dist/
```

## Layering (strict)

```text
reboot/screens/*.tsx + reboot/shell/RebootAppShell.tsx  ← Live V2 UI; NEVER imports getDatabase/expo-sqlite
  └─▶ reboot/store/useRebootData.ts                     ← Reactive bridge over features/*/*.data.ts & *.domain.ts
features/{name}/
  {name}.data.ts    ← ALL SQLite CRUD; soft delete; syncEngine.enqueue; createId/toDateKey. No React/UI.
  {name}.domain.ts  ← Pure logic only. No DB, no React, no side effects.
```

- **Unmounted legacy code:** Non-Settings `features/*/*Screen.tsx` files and `features/assistant/GlobalAssistantHost.tsx` are **unmounted legacy code**. Live UI edits belong in `reboot/screens/*.tsx`, `reboot/shell/RebootAppShell.tsx`, `reboot/components/`, or `features/settings/SettingsScreen.tsx`.
- `app/` = Expo Router only (`_layout.tsx`, `index.tsx`). `core/` = cross-cutting infra (DB client/migrations, types, `appMeta.ts`, `core/storage/dbOwnership.ts`, `core/auth/`, `core/sync/`, `core/backup/`, `core/portable/`, `core/linked-actions/`, `core/notifications/`, `core/theme/`, `core/providers/`, `core/ui/`). `lib/` = no DB, no feature imports. Path alias `@/` → project root.
- Any component calling `*.data.ts` must be under `AppProviders` (`core/providers/AppProviders.tsx`), which bootstraps in order: SW registration (web) → Web Locks DB-ownership claim → `initializeDatabase()` (timeout-bounded) → `syncEngine.hydrate()` → `migrateLegacySessionMeta()` → `reconcilePomodoroActiveTimerAtBoot()` → `recoverPendingLinkedActions()` + `pruneSettledLinkedActionHistory(30)` → `accountCoordinator.bootstrap()` → `accountCoordinator.refresh()` → restore preview → `runBackupMaintenance` → `applyPendingThemeApplication()`. In local-only builds (the shipped default) no Supabase client exists, account steps are no-ops, and outbox rows stay local.

## Non-negotiable invariants (violating these silently corrupts data)

1. **Soft delete only** on main entity tables — `UPDATE ... SET deleted_at = '<nowIso()>'` and always `WHERE deleted_at IS NULL`. Never `DELETE FROM` synced tables.
2. **Enqueue on every write** — all **22 `BACKUP_ENTITIES`** (`core/backup/backup.types.ts`) route through `runSyncedMutation`/`runBackupMutation` into the durable outbox. Only local operational tables (`linked_action_events`, `linked_action_executions`, `processed_notification_actions`) and local-only reward/AI tables (`gamification_*`, `ai_*`, captured in portable/snapshot scope) stay off row-level sync.
3. **DB singleton** — `getDatabase()` in `core/db/client.ts` is the only entrypoint; every data function starts with `const db = await getDatabase()`. Never open a second connection.
4. **IDs via `createId(prefix)`** from `lib/id.ts` (`{prefix}_{ms}_{rand8}`). Never `Math.random()`, `crypto.randomUUID()`, or bare `Date.now()`. Registered prefixes (authoritative list in `AGENTS.md` `## Entity ID Prefixes`): `todo`, `rec`, `habit`, `hcmp`, `cal`, `smeal`, `wrk`, `ex`, `eset`, `wsex`, `sset`, `wplan`, `wover`, `bw`, `cex`, `pom`, `ppre`, `link`, `lchain`, `levt`, `lexec`, `gxp`, `gsnap`, `cmd`, `aiconv`, `aimsg`, `aiprof`, `aibatch`, `aitok` (plus historical `proj`, `goal`, `dplan`, `wrev`, `guest`).
5. **Date keys via `toDateKey()`** from `lib/time.ts` — local-calendar `YYYY-MM-DD` since migration 5 (`app_meta.date_key_cutover`; old UTC rows are not backfilled).
6. **Migrations are append-only** — never edit an existing block. Current stored schema version is **29** (`EXPECTED_SCHEMA_VERSION` in `core/db/client.ts`); add a new `if (version < 30) { ... }` block (scaffold via `npm run new-migration`) and bump `EXPECTED_SCHEMA_VERSION`. `core/db/schema.sql` is a stale reference snapshot, never executed at runtime. Follow `docs/PROJECT_STRUCTURE_MAP.md` §8 when adding a new backed-up entity table.
7. **Hard-delete exceptions (`BACKUP_HARD_DELETE_ENTITIES`)** — `habit_completions` (count `1 → 0`), `saved_meals` (`deleteSavedMeal` in `features/calories/calories.data.ts`), and the workout session-log triple (`workout_logs`, `workout_session_exercises`, `workout_session_sets` via `deleteWorkoutLog` in `features/workout/workout.data.ts`). All still enqueue durable remote-delete intents.

## Conventions

- **Styling split:** `reboot/` screens/components use `reboot/theme.ts` tokens + inline RN styles; `features/settings/` and `core/ui/` use NativeWind 4 (`className`) + Pop design tokens (`core/theme/`). Avoid `StyleSheet.create()` in new NativeWind screens except JS-dynamic values.
- **Lists & primitives:** `@shopify/flash-list` (`FlashList`) for large virtualized lists (not `FlatList`). Safe area: `<Screen>` from `core/ui/Screen.tsx`. Animations: `react-native-reanimated`. SVG: `react-native-svg`.
- **Installed-but-unused:** `date-fns` (do not wire up without an explicit decision). State is local `useState` / React context only.

## Environment variables (all optional; app runs local-only if unset)

Cloud gate: `EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED` (`lib/cloudAccount.ts`) — opt-in; unset (shipped default) means local-only: no Supabase client is constructed even if Supabase vars are set, and portable file export/import is the sole backup path. Supabase (only active when cloud gate is on): `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`. `EXPO_PUBLIC_*` is bundled into the client — never put secrets there.

## Web / PWA & Deployment

SQLite WASM requires `crossOriginIsolated`, enforced by COOP/COEP headers in `metro.config.js` (dev), `app.json`, and `vercel.json` (prod: `require-corp` / `same-origin` + SPA rewrite `/(.*)` → `/index.html`). Service worker `public/sw.js` cache is `superhabits-shell-<CACHE_VERSION>`, where `CACHE_VERSION` is **content-generated** as `sha-<revision>` by `scripts/pwa-shell-revision.mjs` across every export lane — never edit it by hand. Localhost requests use network-first (no stale Metro cache). Pushing verified changes to `main` automatically deploys to Vercel production (`https://super-habits.vercel.app`) via `npm run build:web` → `dist/` (`vercel.json` `git.deploymentEnabled.main: true`). Native APK: `eas build -p android --profile preview` (`com.dale16.superhabits`).
