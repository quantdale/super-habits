---
name: feature-module-pattern
description: Feature module structure for SuperHabits. Use when adding or modifying features: *.data.ts, *.domain.ts, *Screen.tsx, routing, or core/ui/ components.
---

# FEATURE MODULE PATTERN — SuperHabits

SuperHabits separates authoritative feature data/domain modules under `features/` from the mounted V2 Living Sanctuary presentation shell under `reboot/`.

## Architecture overview (V2 Living Sanctuary)

- **Single-page entry (`app/index.tsx`):** mounts `RebootAppShell` (`reboot/shell/RebootAppShell.tsx`) wrapped in `RebootThemeProvider`, `RebootFXProvider`, `RebootDataProvider`, and `RebootSessionProvider`. There are no per-feature route files (`app/(tabs)/*`, `app/settings.tsx`, `app/command.tsx` do not exist).
- **Mounted studio screens (`reboot/screens/*.tsx`):**
  - `SanctuaryHome.tsx` (`overview` — **Today**)
  - `HabitGardenScreen.tsx` (`habits` — **Habits**)
  - `QuestBoardScreen.tsx` (`todos` — **Tasks**)
  - `FocusObservatoryScreen.tsx` (`pomodoro` — **Focus**)
  - `EnergyArenaScreen.tsx` (`workout` — **Workout**)
  - `FlavorKitchenScreen.tsx` (`calories` — **Nutrition**)
  - `TrophyVaultScreen.tsx` (`momentum` — **Passport**)
- **Shell coordination:** `reboot/shell/RebootAppShell.tsx` and `reboot/shell/navItems.ts` render the desktop rail (6 core studios + Passport) and mobile floating dock (6 core studios + Passport streak pill), switching views via `NavigationContext.activeDestination` (`core/providers/navigationContext.ts`) and hydrating state through `reboot/store/useRebootData.ts` and `reboot/store/useRebootSession.ts`.
- **Settings modal (`features/settings/SettingsScreen.tsx`):** the **only mounted screen under `features/`**. Rendered as a full-screen modal inside `RebootAppShell.tsx` (opened via `NavigationProvider.openSettings` or `#settings`) with 6 sections in render order: Appearance, Accessibility & Feedback, Portable Backup, Module Defaults, Optional BYOM Assistant, and About & Diagnostics.
- **Unmounted legacy screens:** other `features/*/*Screen.tsx` files (`OverviewScreen`, `TodosScreen`, `HabitsScreen`, `PomodoroScreen`, `WorkoutScreen`, `RoutineDetailScreen`, `WorkoutSessionScreen`, `CaloriesScreen`, `AchievementsScreen`) are **unmounted legacy code**. Do not wire new product UI there unless explicitly maintaining legacy files.

## Feature module directory structure (`features/`)

```text
features/{featureName}/
  {featureName}.data.ts     ← authoritative SQLite CRUD + sync outbox (no UI/React)
  {featureName}.domain.ts   ← authoritative pure business logic (no DB, no React)
  types.ts                  ← optional feature-local type barrel re-exporting core/db/types
```

### Notable module exceptions

- **`features/settings/`** — `SettingsScreen.tsx` + section components (`SettingsAppearanceSection`, `SettingsBackupSection`, `SettingsPortableSection`, etc.) and `settingsRestorePreview.ts`. Full-screen modal only.
- **`features/assistant/`** — optional, off-by-default BYOM OpenAI-compatible AI Assistant (`assistantRuntime.ts`, `aiTransport.ts`, `assistantHistory.data.ts`, `toolRegistry.ts`, `batchExecutor.ts`, `AssistantSurface.tsx`, `SettingsAssistantSection.tsx`).
- **`features/command/`** — trimmed reusable validation/resolver/retrieval internals retained after legacy Command Center UI retirement (no overlay host, no `CommandScreen`, no `commandConfig.ts`, no `/command` route).
- **`features/gamification/`** — local-only reward ledger (`gamification.data.ts`, `gamification.domain.ts`, `GamificationProvider.tsx`).
- **`features/shared/`** — cross-feature UI and shared types (`GitHubHeatmap.tsx`, `activityTypes.ts`).

## Layering rules (strict)

### `{featureName}.data.ts`

- Imports: `getDatabase` from `@/core/db/client`, `createId` from `@/lib/id`, `nowIso`/`toDateKey` from `@/lib/time`, `runSyncedMutation`/`runBackupMutation` from `@/core/sync/syncedMutation` (and `syncEngine` where needed).
- All functions are `async` and start with `const db = await getDatabase()`.
- SELECT queries filter `WHERE deleted_at IS NULL` on soft-deleted tables.
- Deletes use soft delete (`deleted_at = nowIso()`) except documented hard-delete exceptions (`habit_completions` 1→0, `saved_meals`, `workout_logs` + session children, and local-only operational/AI tables).
- Every write on a synced entity commits atomically with its durable outbox intent via `runSyncedMutation` / `runBackupMutation`.
- Returns typed objects from `@/core/db/types`.
- **No UI imports, no React imports.**

### `{featureName}.domain.ts`

- Pure TypeScript only — **no DB imports, no React imports, no side effects**.
- Takes typed inputs, returns typed outputs; fully unit-testable in `tests/` without DB mocks.
- Houses calculations, transformations, validations, recurrence rules, streaks, and state machines.

### `reboot/screens/*.tsx`, `reboot/store/*.ts`, and `features/settings/SettingsScreen.tsx`

- **NEVER import `getDatabase()` or `expo-sqlite` or call `syncEngine.enqueue()` directly.**
- Read/write exclusively through `features/*/*.data.ts` (primarily coordinated via `reboot/store/useRebootData.ts` and `reboot/store/useRebootSession.ts`) and pure helpers from `features/*/*.domain.ts`.
- `reboot/` views use `reboot/theme.ts` (`useWorldTheme()`) and `reboot/components/TactileKit.tsx`.
- `features/settings/` and `core/ui/` use `core/ui/` primitives (`Button`, `Card`, `TextField`, `NumberStepperField`, `Screen`, `SectionTitle`, `Text`) and NativeWind + Pop design tokens (`useAppTheme()`).

## Destination registration (`reboot/shell/`)

- Studio rail & dock items are registered in `reboot/shell/navItems.ts` (`STUDIO_NAV_ITEMS`) and switched in `renderActiveStudio()` inside `reboot/shell/RebootAppShell.tsx`.
- Destination keys are typed in `core/providers/navigationContext.ts` (`AppSection`, `SupportingDestination`, `AppDestination`) and hash-mapped in `core/providers/NavigationProvider.tsx`.
- Do NOT recreate `app/(tabs)/{name}.tsx` or add per-feature route wrappers in `app/`.

## Existing features — quick reference

| Studio (internal key)       | Mounted screen (`reboot/screens/`) | Authoritative data & domain (`features/`)                                          |
| --------------------------- | ---------------------------------- | ---------------------------------------------------------------------------------- |
| Today (`overview`)          | `SanctuaryHome.tsx`                | Composes `useRebootData` across all studios                                        |
| Habits (`habits`)           | `HabitGardenScreen.tsx`            | `features/habits/habits.{data,domain}.ts`                                          |
| Tasks (`todos`)             | `QuestBoardScreen.tsx`             | `features/todos/todos.{data,domain}.ts`                                            |
| Focus (`pomodoro`)          | `FocusObservatoryScreen.tsx`       | `features/pomodoro/pomodoro.{data,domain}.ts` + `reboot/store/useRebootSession.ts` |
| Workout (`workout`)         | `EnergyArenaScreen.tsx`            | `features/workout/workout.{data,domain}.ts` + `reboot/workout/` (3D exercise demo) |
| Nutrition (`calories`)      | `FlavorKitchenScreen.tsx`          | `features/calories/calories.{data,domain}.ts`                                      |
| Passport (`momentum`)       | `TrophyVaultScreen.tsx`            | `features/gamification/gamification.{data,domain}.ts` + `useRebootData`            |
| Settings modal (`settings`) | `features/settings/SettingsScreen` | `features/settings/Settings*Section.tsx`, `core/backup/`, `core/portable/`         |

## Adding or modifying a feature checklist

- [ ] Put persistence in `features/{name}/{name}.data.ts` (`getDatabase`, soft delete, `runSyncedMutation`/`runBackupMutation`, `createId`, `nowIso`/`toDateKey`)
- [ ] Put pure business logic in `features/{name}/{name}.domain.ts` and add unit tests in `tests/`
- [ ] Wire store access in `reboot/store/useRebootData.ts` (and `useRebootSession.ts` for live timers/sessions)
- [ ] Implement or update the mounted UI in `reboot/screens/{Studio}Screen.tsx` (or `features/settings/` for Settings sections)
- [ ] If adding a new studio destination, register it in `core/providers/navigationContext.ts`, `core/providers/NavigationProvider.tsx`, `reboot/shell/navItems.ts`, and `reboot/shell/RebootAppShell.tsx`
- [ ] If adding a new DB table, follow the full cross-layer checklist in `db-and-sync-invariants`
- [ ] Add or update Playwright E2E coverage in `e2e/` (empty state, validation, happy path, reload persistence) and run after `npm run build:e2e`
- [ ] Run `npm run qa:fast` (and `npm run qa:integration` for data-layer changes)
