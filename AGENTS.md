# SuperHabits — Agent Instructions

Canonical guide for coding agents working on `quantdale/super-habits` — an offline-first productivity app (Today, To Do, Habits, Focus, Workout, Calories) shipping to Web (PWA), Android, and iOS from one Expo + React Native + TypeScript codebase.

## Development Philosophy: Product First, Engineering Second

1. **Vision over prescription** — Deeply understand the daily personal productivity outcome (calm, fast, joyful daily flow across tasks, habits, focus, workouts, and nutrition) and exercise independent judgment rather than mechanically executing checklists.
2. **Creative autonomy** — Think ambitiously, explore cleaner interaction models and visual directions, and make bold creative and implementation decisions without waiting for routine approval.
3. **Exceptional design** — Reject generic, cookie-cutter, vibe-coded productivity UI. Research outstanding real-world references, give SuperHabits a cohesive, distinctive visual identity, and use original generated assets wherever they elevate the experience. Cut taglines, helper text, and secondary labels—if a screen needs them to make sense, fix the layout.
4. **Experience over metrics** — Judge success by how fast, clear, and rewarding the app feels in real daily use, not by commit, test, component, or document counts.
5. **Radical transformation** — Existing screens, navigation shells, styling, and internal abstractions are not sacred. Freely rewrite, replace, simplify, or remove inadequate UI or code. Preserve valuable user outcomes and data integrity, not legacy implementation.
6. **Product discovery before engineering hardening** — Build, experience, critique, and refine the actual product rapidly. During isolated creative exploration, skip mandatory ExecPlans, OpenSpec proposals, premature regression suites, and heavy CI ceremony. Once an exceptional product direction is established, harden and qualify it without compromising its identity.
7. **Deep independent thinking** — Be relentlessly self-critical. Challenge your own design choices; never settle for technically passing but aesthetically mediocre results.
8. **Efficient autonomy** — Use available tools, reference libraries, image generators, skills, and parallel subagents opportunistically. Keep durable context lightweight to avoid context rot.
9. **Quality over quota conservation** — Do not compromise meaningful product quality to conserve available subscription usage.

_Scope judgment:_ Apply bold transformation when reimagining features or UX; keep routine bug fixes focused and proportionate. Elevate UX, DX, and AX together without breaking user data.

## Exploration vs. Production Hardening

- **Product discovery (isolated branches/worktrees):** Prototype, redesign, and iterate rapidly on UI, flows, and architecture. No ExecPlan, OpenSpec proposal, or full E2E/CI run is required to explore. Keep lightweight notes only where useful across sessions.
- **Production integration & hardening (`main` / release):** Enforce all data/sync invariants below, run `npm run typecheck`, `npm run lint`, `npm test`, and targeted/full E2E (`npm run build:e2e` + `npm run e2e`) or native checks as appropriate. Use `.agent/PLANS.md` / `openspec/` only when coordinating multi-session hardening or formal release specs.

## Architecture Snapshot

- **Stack:** Expo SDK 55, React Native 0.83, React 19, TypeScript 5.9 (strict), Expo Router (`app/_layout.tsx` + `app/index.tsx`), NativeWind 4 + Tailwind 3, `expo-sqlite` (WAL on native, SQLite WASM + OPFS on web), Vitest, Playwright.
- **Layout:** `app/` (Expo Router entry), `features/{name}/` (`{name}.data.ts` SQLite CRUD + sync enqueue, `{name}.domain.ts` pure logic, `*Screen.tsx`/`*View.tsx` UI), `core/` (DB client/migrations, types, auth/ownership, sync, Backup Completeness V2, linked actions, themes, shared UI), `lib/` (IDs, time, validation, Supabase client), `tests/`, `e2e/`.
- **Database:** Single SQLite connection via `getDatabase()` in `core/db/client.ts`. Current stored schema version: **29** (`app_meta.db_schema_version` / `EXPECTED_SCHEMA_VERSION`). Next migration: add a new `if (version < 30) { ... }` block in `runMigrations()`. `core/db/schema.sql` is a reference-only partial snapshot, never executed at runtime.
- **Bootstrap:** Components calling `*.data.ts` must live under `AppProviders` (`core/providers/AppProviders.tsx`: SW registration → Web Locks DB-ownership claim → `initializeDatabase()` → `syncEngine.hydrate()` → legacy Pomodoro meta promotion → linked-action recovery → account bootstrap/reconciliation → restore preview → backup maintenance → theme).
- **Cloud / Env Gate:** Local-only is the default. Cloud backup/auth is opt-in via `EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED` (`lib/cloudAccount.ts`) plus `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Because `EXPO_PUBLIC_*` vars are bundled into the client, never put private secrets there.
- **Web / PWA:** SQLite WASM requires `crossOriginIsolated` (COOP/COEP headers in `metro.config.js`, `app.json`, `vercel.json`). `public/sw.js` `CACHE_VERSION` is generated by `scripts/pwa-shell-revision.mjs` after export—never hand-edit it.

## Non-Negotiable Data, Sync & Security Invariants

Violating these causes silent data corruption or cold-start failure:

1. **Soft delete only** on main synced entity tables (`UPDATE ... SET deleted_at = '<nowIso()>'`, `WHERE deleted_at IS NULL`). Documented hard-delete exceptions (all still enqueue remote delete intent): `habit_completions` (decrement 1→0), `saved_meals`, and the workout session-log triple (`workout_logs`, `workout_session_exercises`, `workout_session_sets`).
2. **Sync enqueue on every applicable write:** All 22 `BACKUP_ENTITIES` (`core/backup/backup.types.ts`) flow through `runSyncedMutation` / `runBackupMutation` into the durable SQLite `sync_outbox`. Only local operational tables stay unsynced (`linked_action_events`, `linked_action_executions`, `processed_notification_actions`).
3. **DB singleton:** Always access SQLite through `await getDatabase()` in `core/db/client.ts`. Keep UI and `*.domain.ts` free of direct DB imports.
4. **IDs via `createId(prefix)`** (`lib/id.ts`) and **date keys via `toDateKey()`** (`lib/time.ts`, local calendar `YYYY-MM-DD`).
5. **Append-only migrations:** Never edit an existing migration block in `core/db/client.ts`. Always append `if (version < 30) { ... }` and update `EXPECTED_SCHEMA_VERSION`.
6. **Account ownership safety:** Preserve `app_meta.account.owner_user_id` binding; never silently rebind populated local data on auth loss or mismatch. Restore V2 requires an empty device.
7. **Secrets hygiene:** Never commit `.env` / `.env.local` secrets or place private keys in `EXPO_PUBLIC_*`.

## Entity ID Prefixes (`createId`)

| Entity                                 | Prefix                                          |
| -------------------------------------- | ----------------------------------------------- |
| `todos`                                | `todo`                                          |
| `habits`                               | `habit`                                         |
| `habit_completions`                    | `hcmp`                                          |
| `calorie_entries`                      | `cal`                                           |
| `saved_meals`                          | `smeal`                                         |
| `workout_routines`, `workout_logs`     | `wrk`                                           |
| `routine_exercises`                    | `ex`                                            |
| `routine_exercise_sets`                | `eset`                                          |
| `workout_session_exercises`            | `wsex`                                          |
| `workout_session_sets`                 | `sset`                                          |
| `workout_weekly_plan`                  | `wplan`                                         |
| `workout_schedule_overrides`           | `wover`                                         |
| `body_weight_entries`                  | `bw`                                            |
| `custom_exercises`                     | `cex`                                           |
| `pomodoro_sessions`                    | `pom`                                           |
| pomodoro preset (`app_meta`)           | `ppre`                                          |
| guest profile (`app_meta`)             | `guest`                                         |
| recurring todo series                  | `rec`                                           |
| `projects`                             | `proj`                                          |
| `goals`                                | `goal`                                          |
| `daily_plans`                          | `dplan`                                         |
| `weekly_reviews`                       | `wrev`                                          |
| `linked_action_rules`                  | `link`                                          |
| linked-action chains/events/executions | `lchain`, `levt`, `lexec`                       |
| gamification ledger event              | `gxp`                                           |
| backup generation snapshot             | `gsnap`                                         |
| command history/drafts (`app_meta`)    | `cmd`                                           |
| optional BYOM AI assistant             | `aiconv`, `aimsg`, `aiprof`, `aibatch`, `aitok` |

## Commands & Runtime Hygiene

```bash
# Quality gates
npm run typecheck    # tsc --noEmit
npm run lint         # eslint . --max-warnings 0
npm test             # vitest run (unit + integration)

# Web build & hermetic E2E (unset ambient EXPO_PUBLIC_SUPABASE_URL/ANON_KEY before build:e2e)
npm run build:web    # Vercel deploy export → dist/ (inlines local .env; never use for Playwright)
npm run build:e2e    # hermetic static web export → dist/ (required before E2E)
npm run e2e          # playwright test (chromium + journeys + pwa + visual projects)
npm run e2e:sync     # remote-boundary journeys against dist-sync/ (:8082)
npm run web:verify   # finite live-web verification (builds, serves, probes, cleans up)
npm run web:hygiene  # check/free owned web test ports (8081/8082)

# Native QA
npm run qa:native:android
npm run qa:native:provision
```

- **Server lifecycle rule:** `npm run web` / `npm run web:dev` starts a persistent Metro server—never await it as a validation gate. Use finite commands (`build:web`, `web:verify`, Playwright) or explicitly terminate only the exact owned PID (`taskkill /PID <pid> /T /F` on Windows; never `taskkill /IM node.exe`).
- **Playwright:** Keep `workers: 1` locally (OPFS holds one SQLite lock per origin). Do not add `data-testid` to app components just to satisfy tests.
- **CI (`.github/workflows/ci.yml`):** Runs `quality` (typecheck, lint, unit+integration tests, `scripts/audit-runtime-deps.mjs`), `e2e`, `e2e-feature`, and `nightly` (daily cron `0 17 * * *` UTC). `tests/agentDocConsistency.test.ts` checks that schema version, `EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED`, `npm run e2e` projects, CI cron, and `createId` prefixes in docs stay in sync with source.
- **References:** `docs/PROJECT_STRUCTURE_MAP.md` (architecture map), `docs/testing/autonomous-qa.md` (hardening/QA escalation), `simulation/README.md` (simulation runner), `ONBOARDING.md` (machine bootstrap).
