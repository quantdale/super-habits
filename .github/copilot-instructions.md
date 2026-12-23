# SuperHabits — Copilot Instructions

Offline-first productivity app (**Today**, **Habits**, **Tasks**, **Focus**, **Workout**, **Nutrition**, **Passport**, plus **Settings** modal) targeting Web (PWA), iOS, and Android. Stack: React Native `0.83.10` · Expo `~55.0.31` · React `19.2.0` · TypeScript `~5.9.2` · Expo Router · NativeWind 4 · `expo-sqlite` (WAL native / WASM + OPFS web).

---

## Commands

```bash
npm run typecheck                 # tsc --noEmit
npm run lint                      # cached eslint . --max-warnings 0 (use lint:nocache for cold run)
npm run validate:themes           # WCAG contrast validation for core/theme/registry.ts
npm run supabase:schema:validate  # static Supabase schema validation
npm run build:web                 # production static web export -> dist/
```

---

## Architecture

### Directory roles

- **`app/`** — Expo Router only (`_layout.tsx` mounts `AppProviders`, `GamificationProvider`, `NavigationProvider`, `ActiveSessionProvider`, banners, notification hosts; `index.tsx` mounts `RebootThemeProvider` → `RebootFXProvider` → `RebootDataProvider` → `RebootSessionProvider` → `RebootAppShell`). No business logic.
- **`reboot/`** — Live V2 Living Sanctuary UI layer: `reboot/shell/` (`RebootAppShell.tsx`, `navItems.ts`), `reboot/screens/` (`SanctuaryHome`, `HabitGardenScreen`, `QuestBoardScreen`, `FocusObservatoryScreen`, `EnergyArenaScreen`, `FlavorKitchenScreen`, `TrophyVaultScreen`), `reboot/store/` (`useRebootData.ts`, `useRebootSession.ts`), `reboot/theme.ts`, `reboot/components/`, `reboot/workout/`, `reboot/nutrition/`, `reboot/progression/`. Built-in Quick Add (`Cmd+K`/`Ctrl+K`) lives in `RebootAppShell.tsx`.
- **`features/`** — Live `{feature}.data.ts` (SQLite CRUD + outbox + `createId`/`toDateKey`) and `{feature}.domain.ts` (pure logic), plus mounted `features/settings/SettingsScreen.tsx` modal. **Warning:** non-Settings `features/*/*Screen.tsx` files and `features/assistant/GlobalAssistantHost.tsx` are unmounted legacy code.
- **`core/`** — DB singleton + migrations (`core/db/client.ts`), entity types (`core/db/types.ts`), `app_meta` registry (`core/db/appMeta.ts`), Web Locks ownership (`core/storage/dbOwnership.ts`), account coordinator (`core/auth/`), sync & restore (`core/sync/`), Backup Completeness V2 (`core/backup/`), Portable Backup (`core/portable/`), linked actions (`core/linked-actions/`), notifications, theme registry (`core/theme/`), providers, shared `core/ui/` primitives.
- **`lib/`** — Helpers with no DB and no `features/` imports (`id.ts`, `time.ts`, `validation.ts`, `cloudAccount.ts`, `supabase.ts`, `useForegroundRefresh.ts`).
- **`constants/`** — Design tokens (`sectionColors.ts`).

### State & navigation

- **Local UI state:** `useState` / React context (`reboot/store/useRebootData.ts`, `useRebootSession.ts`); no Redux/Zustand.
- **Navigation:** `NavigationProvider` (`core/providers/NavigationProvider.tsx`) exposes `activeDestination`, `activeSection`, `setActiveDestination`, `setActiveSection`, `openSettings`, `closeSettings`, `openQuickCapture`, `closeQuickCapture`, `openAchievements`, `closeAchievements`, `openAssistant`, `closeAssistant`, `openHabit`.
- **Cloud gate & Sync:** Local-only by default (`EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED` unset → `isRemoteEnabled()` is `false`, `supabase` is `null`). When opted in, `syncEngine` flushes the durable SQLite `sync_outbox` to Supabase via `SupabaseSyncAdapter`.

---

## Key Conventions

### Module layering (strict)

- **Live UI (`reboot/`, `features/settings/`)** — presentation and orchestration only. Never import `getDatabase` or `expo-sqlite`.
- **Data (`features/*/{name}.data.ts`)** — owns SQLite reads/writes, soft deletes, and `syncEngine.enqueue`. May import pure domain helpers.
- **Domain (`features/*/{name}.domain.ts`)** — pure logic (no `getDatabase`, no `expo-sqlite`, no React).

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
- **TypeScript:** `strict: true`, path alias `@/` → project root.
- **Pre-edit rule:** Before modifying feature persistence or business logic, read the relevant `*.data.ts` and `*.domain.ts` (plus live `reboot/screens/*.tsx` / `useRebootData.ts` if UI-facing) and cite the touchpoints.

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
