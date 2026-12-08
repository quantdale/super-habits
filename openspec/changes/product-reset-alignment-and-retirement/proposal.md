## Why

Super Habits has accumulated standalone planning modules (`goals`, `projects`, `daily-plan`, `weekly-review`, `planning-hub`, `activity`, `progress`), a leftover hidden `health` section from an abandoned 5-tab experiment, heavy gamification chrome (`momentum` garden, static 5-node `TodayPath`, daily quests, 36-tier badges, streak freezes), an experimental Supabase-coupled `Ask/Create/Auto` Command Center, and an 8-section Settings modal. Live inspection of `96bcad22` at phone (390x844) and desktop (1280x800) shows the entire first viewport of Today consumed by static quest/plan/garden nodes rather than actionable items.

Before redesigning the six core modules or qualifying the web PWA, Milestone M1 freezes product scope, performs **genuine feature simplification** (actively removing obsolete runtime logic, background processing, unreachable UI modules, unused dependencies, and dead integrations while preserving historical SQLite tables and backup/migration compatibility), streamlines Quick Capture and Settings, and closes five verified core data-integrity defects.

## What Changes

- **BREAKING**: Genuinely retire standalone planning and extra subsystems — not merely hiding UI surfaces. Audit and remove unreachable UI modules, obsolete runtime logic, background/housekeeping processing (e.g., retired quest/badge/streak-freeze reconciliation loops, Momentum Garden computation, daily-plan/weekly-review reminder schedulers), unused dependencies, and unnecessary cross-module integrations for: Goals (`features/goals/`), Projects (`features/projects/`), Daily Plans (`features/daily-plan/`), Weekly Reviews (`features/weekly-review/`), Planning Hub (`features/planning-hub/`), Activity Timeline (`features/activity/`), Progress Insights (`features/progress/`), hidden Health (`features/health/`), Momentum Garden (`features/momentum/`), and Quests/Badges/Streak-Freezes/static `TodayPath`. Keep only thin, isolated backup-compatibility row importers where required by `core/backup/` and `core/portable/`. Relocate `describePlanningWriteError` from `features/planning-hub/planningWriteError.ts` (imported by Pomodoro) to `core/ui/writeError.ts`.
- **BREAKING**: Retire the legacy Command Center UI (`Describe it` handoff in Quick Capture, `GlobalCommandCenterHost` Ask/Create/Auto overlay, and Settings Capture/Developer command entries). Retain only clean, reusable local validation/resolver/retriever internals needed for Milestone M4.
- Simplify Quick Capture (`features/quick-capture/`) to four core capture modes (`Task`, `Habit`, `Meal`, `Focus`), enforce session+time-bounded Undo (`RA-PLAN-06`), and register explicit inputs with `useUnsavedDraft` (`RA-PLAN-04`).
- Consolidate Settings (`features/settings/`) from 8 sprawling sections into 5 focused sections: Appearance (compact Theme Picker sheet retaining all 14 existing theme IDs with no unnecessary theme-system expansion), Accessibility & Feedback, Portable Backup, Module Defaults (Notifications, Focus, Workout — moving misplaced `Set effort scale` out of Notifications — and Nutrition), and About/Diagnostics (hiding `SettingsDeveloperSection` in production builds; no telemetry SDK for the initial local-only PWA release).
- Preserve all historical SQLite tables (`projects`, `goals`, `daily_plans`, `weekly_reviews`, `gamification_*`) and `todos/habits.project_id`/`goal_id` columns (zero `DROP TABLE`), preserve frozen Backup/Portable Scope 3–10 validators and `applyRemote*` importers, and switch reward-ledger validation to structural checks so rebalances or retired quest/badge subsystems never break old backups (`RA-BKP-04`).
- Fix verified M1 core data-integrity defects: `RA-PLAN-03` (`updateTodoOrder` updates only moved rows' `sort_order` without stamping `recurrence_touched = 1` on untouched spawned daily copies), `RA-PLAN-02` (recurring daily series counted once in pending/summary views), `RA-HAB-01` (enforce binary habit cap in `incrementHabit` and emit `requestHabitDataRefresh`), `RA-HAB-02` (decouple saved habit check-in confirmation from linked-action dispatch errors), and `RA-WRK-09` (queue rapid quick-add calorie preset taps instead of dropping).
- Reconcile stale OpenSpec config (`openspec/config.yaml` schema 27), archive completed legacy OpenSpec changes, and update affected test suites for intentionally retired surfaces while keeping genuine invariants intact.

## Capabilities

### New Capabilities

- `product-reset-scope`: Defines the six-module product boundary, genuine retirement of obsolete planning/gamification/legacy-command runtime subsystems and UI, historical SQLite and Portable Backup Scope 3–10 preservation, streamlined Quick Capture and Settings (14 themes behind compact picker, no telemetry), and M1 core data-integrity contracts.

### Modified Capabilities

None (legacy specs `productivity-expansion`, `weekly-review-planning`, `momentum-garden`, `command-center-v2`, and `ai-ask` are explicitly superseded by this reset and scheduled for formal reconciliation/archival during Phase B Apply).

## Impact

- **Shell, Runtime & UI**: `app/index.tsx`, `app/_layout.tsx`, `core/providers/NavigationProvider.tsx`, `core/notifications/` (remove retired daily-plan/weekly-review schedulers), `features/overview/`, `features/quick-capture/`, `features/settings/`, `features/gamification/`, `features/todos/`, `features/habits/`, `features/calories/`, plus removal of obsolete retired feature modules/runtime hooks.
- **Data & Backup**: Zero schema drop; SQLite stays at v27 in M1. Thin isolated backup-compatibility row importers keep `core/backup/` and `core/portable/` Scope 3–10 import 100% functional; structural reward validation fixes `RA-BKP-04`.
- **Tests & Docs**: Retired-feature E2E/unit specs updated or removed explicitly as intentional scope retirement (never to hide regressions); new regression tests added for `RA-PLAN-03`, `RA-PLAN-02`, `RA-HAB-01`, `RA-HAB-02`, `RA-WRK-09`, `RA-PLAN-06`, `RA-BKP-04`, zero retired background execution, and historical data/backup survival.
