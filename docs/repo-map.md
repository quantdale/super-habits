# SuperHabits Repo Map

> **HISTORICAL — not authoritative (bannered 2026-12-07, WP-00).** Current guidance is `AGENTS.md`, `CLAUDE.md`, `docs/HANDOFF.md` and `docs/audit/2026-12-06-production-readiness/README.md`. Values here (schema version, commands, test counts) may be stale; never feed `npm run build:web` output to tests.

Purpose: fast navigation to the files most likely to matter during implementation. This is a lightweight map, not a second architecture document.

Use with:

- `docs/master-context.md` for architecture and drift
- `docs/working-rules.md` for guardrails

## Start Here

- `AGENTS.md`
- `README.md`
- `docs/PROJECT_STRUCTURE_MAP.md`
- `docs/master-context.md`
- `docs/working-rules.md`

## App Shell and Routing

- `app/_layout.tsx` - root providers, `GlobalCommandCenterHost` (command overlay), in-app notices
- `app/index.tsx` - single-page entry: renders all six sections behind `NavigationContext.activeSection`, section switcher, settings modal

## Core Infrastructure

- `core/providers/AppProviders.tsx` - DB bootstrap, service worker, anonymous auth, sync flush lifecycle
- `core/providers/NavigationProvider.tsx` - `activeSection`, `setActiveSection`, `openSettings`/`closeSettings`, `openCommand`/`closeCommand`
- `core/providers/ThemeProvider.tsx` - persisted theme mode and shared UI tokens
- `core/db/client.ts` - SQLite bootstrap, singleton, migrations
- `core/db/types.ts` - entity types
- `core/db/schema.sql` - stale reference snapshot only
- `core/sync/sync.engine.ts` - queue and flush behavior
- `core/sync/supabase.adapter.ts` - Supabase push backup adapter
- `core/sync/restore.coordinator.ts` - restore v1 preview, eligibility, and empty-device import
- `core/sync/restore.types.ts` - restore v1 scope and result types
- `core/pwa/registerServiceWorker.ts` - web service worker registration

## Shared Utilities

- `lib/id.ts` - ID generation
- `lib/time.ts` - date keys and date ranges
- `lib/validation.ts` - form/business validation messages
- `lib/supabase.ts` - Supabase config, remote mode, anonymous session
- `lib/useForegroundRefresh.ts` - foreground/`isActive` refresh hooks
- `lib/notifications.ts` - timer notifications
- `constants/sectionColors.ts` - feature color tokens

## Shared UI

- `core/ui/Screen.tsx`
- `core/ui/Card.tsx`
- `core/ui/Button.tsx`
- `core/ui/Modal.tsx`
- `core/ui/TextField.tsx`
- `core/ui/PillChip.tsx`
- `core/ui/SwipeableCard.tsx`
- `core/ui/ValidationError.tsx`

## Feature Modules

### Overview

- `features/overview/OverviewScreen.tsx`

### Todos

- `features/todos/TodosScreen.tsx`
- `features/todos/todos.data.ts`
- `features/todos/todos.domain.ts`

### Habits

- `features/habits/HabitsScreen.tsx`
- `features/habits/habits.data.ts`
- `features/habits/habits.domain.ts`
- `features/habits/habitPresets.ts`

### Pomodoro

- `features/pomodoro/PomodoroScreen.tsx`
- `features/pomodoro/pomodoro.data.ts`
- `features/pomodoro/pomodoro.domain.ts`

### Workout

- `features/workout/WorkoutScreen.tsx`
- `features/workout/RoutineDetailScreen.tsx`
- `features/workout/WorkoutSessionScreen.tsx`
- `features/workout/WorkoutGymPanels.tsx` - Today/Week/Progress/Body Weight panels
- `features/workout/exerciseCatalog.ts` - repository-authored built-in exercise identity catalog
- `features/workout/workout.data.ts`
- `features/workout/workout.domain.ts`
- Workout V2 data also owns custom exercises, typed prescriptions, supersets,
  weekly plan/date overrides, body-weight history, performance reads, durable
  drafts, and scope-7 backup enqueue behavior (with frozen scope-6 compatibility).
  The domain module owns schedule
  resolution, modality-aware volume, progression, PR guards, trends, and
  training totals.

### Calories

- `features/calories/CaloriesScreen.tsx`
- `features/calories/CaloriesEntryFields.tsx`
- `features/calories/calories.data.ts`
- `features/calories/calories.domain.ts`

### Settings

- `features/settings/SettingsScreen.tsx`

### Command

- `features/command/CommandCenterProvider.tsx`
- `features/command/CommandScreen.tsx`
- `features/command/commandCenterConfig.ts`
- `features/command/commandConfig.ts`
- `features/command/command.domain.ts`
- `features/command/command.executor.ts`
- `features/command/commandInternalRollout.ts`
- `features/command/commandModePreference.ts`
- `features/command/commandParser.ts`
- `features/command/mockCommandParser.ts`
- `features/command/realCommandParser.ts`
- `features/command/ask.retrieval.ts`
- `features/command/ask.types.ts`
- `features/command/askParser.ts`
- `features/command/AskConversationContext.tsx`

### Cross-feature visuals

- `features/shared/GitHubHeatmap.tsx`

## Testing and Delivery

- `tests/` - Vitest suite
- `e2e/` - Playwright specs
- `playwright.config.ts` - static `dist/` server flow
- `vitest.config.ts`
- `.github/workflows/ci.yml`
- `scripts/serve-e2e.js`
- `vercel.json`
- `app.json`
- `eas.json`

## Known Navigation Traps

- The runtime entry is `expo-router/entry` (`package.json` `main`); the legacy Expo starter `App.tsx` and `index.ts` no longer exist — all app code lives in `app/` (`_layout.tsx` shell + single-page `index.tsx`).
- `core/db/schema.sql` is not the runtime schema authority.
- E2E runs against static `dist/` via `scripts/serve-e2e.js`; verify details in `playwright.config.ts` and `e2e/README.md`.
