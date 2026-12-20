# SuperHabits — Copilot Instructions

Offline-first productivity app (**Today**, **Habits**, **Tasks**, **Focus**, **Workout**, **Nutrition**, **Passport**, plus **Settings** modal) targeting Web (PWA), iOS, and Android. Stack: React Native `0.83.10` · Expo `~55.0.31` · React `19.2.0` · TypeScript `~5.9.2` · Expo Router · NativeWind 4 · `expo-sqlite` (WAL native / WASM + OPFS web) · Vitest · Playwright.

---

## Commands

```bash
npm run typecheck        # tsc --noEmit
npm run lint             # cached eslint . --max-warnings 0 (use lint:nocache for cold run)
npm run qa:fast          # typecheck + lint + unit tests + 5 parity/release guards
npm run qa:affected      # impact-mapped gates (qa/impact-map.json)
npm run qa:integration   # real better-sqlite3 integration suite
npm test                 # vitest run (unit + integration)

# Focused unit test
npx vitest run --project unit tests/todos.domain.test.ts
npx vitest run --project unit -t "test name substring"

# E2E (Playwright does NOT build — always run hermetic build:e2e first)
npm run build:e2e        # hermetic web export -> dist/ (never use build:web for E2E)
npm run e2e              # playwright test (chromium + journeys + pwa + visual)
npm run e2e:journeys:p0  # fast P0 journeys (or npm run qa:journeys)
npm run e2e:simulation   # simulation self-tests vs dist-sim/ (after build:e2e:sim)
npm run e2e:sync         # @sync journeys vs dist-sync/ on :8082 (opt-in, nightly CI)
npx playwright test e2e/todos.spec.ts
npm run sim:validate     # validate simulation lane matrix / scenarios
```

Windows `pwsh` port isolation: `npx cross-env E2E_PORT=8091 npm run e2e:journeys:p0`, `npx cross-env E2E_SYNC_PORT=8092 npm run e2e:sync`, or `npm run qa:simulation -- --port 8093`.

---

## Architecture

### Directory roles

- **`app/`** — Expo Router only (`_layout.tsx` mounts `AppProviders`, `GamificationProvider`, `NavigationProvider`, `ActiveSessionProvider`, banners, notification hosts; `index.tsx` mounts `RebootThemeProvider` → `RebootFXProvider` → `RebootDataProvider` → `RebootSessionProvider` → `RebootAppShell`). No business logic.
- **`reboot/`** — Live V2 Living Sanctuary UI layer: `reboot/shell/` (`RebootAppShell.tsx`, `navItems.ts`), `reboot/screens/` (`SanctuaryHome`, `HabitGardenScreen`, `QuestBoardScreen`, `FocusObservatoryScreen`, `EnergyArenaScreen`, `FlavorKitchenScreen`, `TrophyVaultScreen`), `reboot/store/` (`useRebootData.ts`, `useRebootSession.ts`), `reboot/theme.ts`, `reboot/components/`, `reboot/workout/`, `reboot/nutrition/`, `reboot/progression/`. Built-in Quick Add (`Cmd+K`/`Ctrl+K`) lives in `RebootAppShell.tsx`.
- **`features/`** — Live `{feature}.data.ts` (SQLite CRUD + outbox + `createId`/`toDateKey`) and `{feature}.domain.ts` (pure logic, unit-tested in `tests/`), plus mounted `features/settings/SettingsScreen.tsx` modal. **Warning:** non-Settings `features/*/*Screen.tsx` files and `features/assistant/GlobalAssistantHost.tsx` are unmounted legacy code.
- **`core/`** — DB singleton + migrations (`core/db/client.ts`), entity types (`core/db/types.ts`), `app_meta` registry (`core/db/appMeta.ts`), Web Locks ownership (`core/storage/dbOwnership.ts`), account coordinator (`core/auth/`), sync & restore (`core/sync/`), Backup Completeness V2 (`core/backup/`), Portable Backup (`core/portable/`), linked actions (`core/linked-actions/`), notifications, theme registry (`core/theme/`), providers, shared `core/ui/` primitives.
- **`lib/`** — Helpers with no DB and no `features/` imports (`id.ts`, `time.ts`, `validation.ts`, `cloudAccount.ts`, `supabase.ts`, `useForegroundRefresh.ts`).
- **`constants/`** — Design tokens (`sectionColors.ts`).
- **`tests/` & `e2e/`** — Vitest unit/integration tests and Playwright specs + `simulation/`.

### State & navigation

- **Local UI state:** `useState` / React context (`reboot/store/useRebootData.ts`, `useRebootSession.ts`); no Redux/Zustand.
- **Navigation:** `NavigationProvider` (`core/providers/NavigationProvider.tsx`) exposes `activeDestination`, `activeSection`, `setActiveDestination`, `setActiveSection`, `openSettings`, `closeSettings`, `openQuickCapture`, `closeQuickCapture`, `openAchievements`, `closeAchievements`, `openAssistant`, `closeAssistant`, `openHabit`.
- **Cloud gate & Sync:** Local-only by default (`EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED` unset → `isRemoteEnabled()` is `false`, `supabase` is `null`). When opted in, `syncEngine` flushes the durable SQLite `sync_outbox` to Supabase via `SupabaseSyncAdapter`.

---

## Key Conventions

### Module layering (strict)

- **Live UI (`reboot/`, `features/settings/`)** — presentation and orchestration only. Never import `getDatabase` or `expo-sqlite`.
- **Data (`features/*/{name}.data.ts`)** — owns SQLite reads/writes, soft deletes, and `syncEngine.enqueue`. May import pure domain helpers.
- **Domain (`features/*/{name}.domain.ts`)** — pure logic (no `getDatabase`, no `expo-sqlite`, no React). Unit-testable.

### Soft delete

Never `DELETE FROM` main entity tables. Use `deleted_at` timestamp + filter `WHERE deleted_at IS NULL`. Documented hard-delete exceptions (`BACKUP_HARD_DELETE_ENTITIES`, all still enqueued for remote delete): `habit_completions` (count `1 → 0`), `saved_meals` (`deleteSavedMeal`), and the workout session-log triple (`workout_logs`, `workout_session_exercises`, `workout_session_sets` via `deleteWorkoutLog`).

### Sync enqueue

After **every** mutating write on synced entities, route through `runSyncedMutation`/`runBackupMutation` in `*.data.ts`. Synced scope = all **22 `BACKUP_ENTITIES`** in `core/backup/backup.types.ts` (`todos`, `habits`, `habit_completions`, `calorie_entries`, `saved_meals`, `workout_routines`, `routine_exercises`, `routine_exercise_sets`, `workout_logs`, `workout_session_exercises`, `pomodoro_sessions`, `linked_action_rules`, `weekly_reviews`, `projects`, `goals`, `daily_plans`, `workout_session_sets`, `custom_exercises`, `workout_weekly_plan`, `workout_schedule_overrides`, `body_weight_entries`, `todo_recurrence_series`) plus synthetic `user_backup_settings`/`backup_manifest`. Unsynced local-only tables: operational (`linked_action_events`, `linked_action_executions`, `processed_notification_actions`), rewards (`gamification_*`, in snapshot Scope 11 / Portable v3), and optional AI history (`ai_*`, opt-in in Portable v3).

### IDs and date keys

```ts
import { createId } from '@/lib/id'; // createId('todo') -> 'todo_<ms>_<rand8>'
import { toDateKey } from '@/lib/time'; // toDateKey() -> 'YYYY-MM-DD' (local calendar date)
```

Registered prefixes (authoritative list enforced against `AGENTS.md` `## Entity ID Prefixes`): `todo`, `rec`, `habit`, `hcmp`, `cal`, `smeal`, `wrk`, `ex`, `eset`, `wsex`, `sset`, `wplan`, `wover`, `bw`, `cex`, `pom`, `ppre`, `link`, `lchain`, `levt`, `lexec`, `gxp`, `gsnap`, `cmd`, `aiconv`, `aimsg`, `aiprof`, `aibatch`, `aitok` (plus historical `proj`, `goal`, `dplan`, `wrev`, `guest`).

### Schema migrations

All local migrations live in `core/db/client.ts` (`runMigrations`). They are **append-only** — never edit past `if (version < N)` blocks. Current schema: **v29** (`EXPECTED_SCHEMA_VERSION = 29`); next migration uses `if (version < 30)` (scaffold via `npm run new-migration`). `core/db/schema.sql` is a stale reference snapshot, never executed at runtime. Follow `docs/PROJECT_STRUCTURE_MAP.md` §8 when adding a new backed-up entity table.

### Styling & TypeScript

- **Styling split:** `reboot/` uses `reboot/theme.ts` tokens + inline RN styles; `features/settings/` and `core/ui/` use NativeWind 4 (`className`) + Pop design tokens (`core/theme/`). Avoid `StyleSheet.create()` in new NativeWind code except JS-dynamic values.
- **TypeScript:** `strict: true`, path alias `@/` → project root, Vitest globals enabled.
- **Pre-edit rule:** Before modifying feature persistence or business logic, read the relevant `*.data.ts` and `*.domain.ts` (plus live `reboot/screens/*.tsx` / `useRebootData.ts` if UI-facing) and cite the touchpoints.

---

## E2E Test Patterns

E2E tests run against the hermetic static web export (`dist/`) served on `localhost:8081` (`workers: 1` locally — OPFS holds one SQLite lock per origin). Key helpers in `e2e/helpers/`: `clearDatabase(page)`, `goToTab(page, tab)`, `forms.ts` (`click()` + `type(..., { delay })` for RN Web controlled inputs). Do not add `data-testid` to app code; prefer `getByText` or semantic roles.

The suite spans **six Playwright projects** (`playwright.config.ts`):

- Default `npm run e2e` (4 projects): `chromium` (`e2e/*.spec.ts`), `journeys` (`e2e/journeys/`), `pwa` (`e2e/pwa-*.spec.ts`), `visual` (`e2e/visual-regression.spec.ts`).
- Opt-in (2 projects): `simulation` (`npm run e2e:simulation` against `dist-sim/`) and `journeys-sync` (`npm run e2e:sync` against `dist-sync/` on `:8082`, `@sync` steps, nightly CI).

Verify live test counts via `npx vitest list` / `npx playwright test --list`. Read `simulation/README.md` before touching `simulation/`.

---

## Where Does X Live?

| Need                             | Location                                                                 |
| -------------------------------- | ------------------------------------------------------------------------ |
| Live V2 screens & shell          | `reboot/screens/*.tsx`, `reboot/shell/RebootAppShell.tsx`, `navItems.ts` |
| Live store bridge                | `reboot/store/useRebootData.ts`, `reboot/store/useRebootSession.ts`      |
| Settings modal                   | `features/settings/SettingsScreen.tsx` + `Settings*Section.tsx`          |
| SQL, `getDatabase`, migrations   | `core/db/client.ts` only                                                 |
| Entity types & `app_meta` keys   | `core/db/types.ts`, `core/db/appMeta.ts`                                 |
| Sync, Backup V2, Portable Backup | `core/sync/`, `core/backup/`, `core/portable/`                           |
| Reusable RN components           | `core/ui/`, `reboot/components/`                                         |
| Feature CRUD & pure domain logic | `features/*/{name}.data.ts`, `features/*/{name}.domain.ts`               |
| IDs, date keys, validation       | `lib/id.ts`, `lib/time.ts` (`toDateKey`), `lib/validation.ts`            |
| Unit, integration & E2E tests    | `tests/`, `tests/integration/`, `e2e/`, `simulation/runner/specs/`       |
