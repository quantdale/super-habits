# Design: Product Reset Alignment and Genuine Simplification (Milestone M1)

## Context & Audit Evidence

Codebase and live-render inspection on `main` @ `96bcad22` confirmed:

- `app/index.tsx` mounts 5 global modals (`SettingsScreen`, `WeeklyReviewScreen`, `PlanningHubScreen`, `QuickCaptureOverlay`, `AchievementsScreen`) plus a hidden `HealthScreen` with no tab button.
- `features/overview/OverviewScreen.tsx` pins `TodayPath` (5 static zig-zag nodes for quests/plan/garden) and `TodayProgressStrip` above all tasks and habits, duplicating streak/XP and domain metrics across both mobile and desktop viewports.
- `features/pomodoro/{SessionMetaEditModal,SessionNotePrompt}.tsx` import `describePlanningWriteError` from `features/planning-hub/planningWriteError.ts` — the only non-planning runtime import of `planning-hub`.
- `core/backup/backup.types.ts` (`BACKUP_ENTITIES` Scope 9, Snapshot Scope 10) and `core/portable/portableFormat.ts` require exact entity-set membership for historical scopes 3–10 (`weekly_reviews`, `projects`, `goals`, `daily_plans`, and all 4 `gamification_*` tables), and `confirmPortableImport` runs `applyRemote*` for every table.
- Five verified defects directly threaten core user trust: `RA-PLAN-03` (`todos.data.ts:665-691`), `RA-PLAN-02`, `RA-HAB-01` (`habits.data.ts:182-241`), `RA-HAB-02` (`habits.data.ts:292` / `HabitsScreen.tsx:633-665`), and `RA-WRK-09` (`QuickAddKcal.tsx:57-74`).

## Architecture & Decisions

### 1. Genuine Subsystem Retirement Without Data Loss (Amendment A)

- **Actively remove obsolete runtime code, background processing, and unreachable UI**:
  - Remove `WeeklyReviewScreen`, `PlanningHubScreen`, and `HealthScreen` from `app/index.tsx` and narrow `NavigationProvider.tsx` (`AppSection`) to the 6 core sections.
  - Extract thin, side-effect-free historical backup row importers (`applyRemoteProjects`, `applyRemoteGoals`, `applyRemoteDailyPlans`, `applyRemoteWeeklyReviews`) into `core/backup/legacyPlanningImport.ts` so `core/backup/` and `core/portable/` have zero dependency on retired `features/` UI/domain/data modules.
  - Delete unreachable feature directories and obsolete runtime integrations (`features/goals/`, `features/projects/`, `features/daily-plan/`, `features/weekly-review/`, `features/planning-hub/`, `features/activity/`, `features/progress/`, `features/health/`, `features/momentum/`), plus retired reminder schedulers (`core/notifications/dailyPlanReminderScheduler.ts`, `weeklyReviewReminderScheduler.ts`) and their notification-response dispatch branches.
  - Move `describePlanningWriteError` to `core/ui/writeError.ts` before deleting `features/planning-hub/`.
  - Simplify `features/gamification/`: retain `GamificationProvider` for XP, levels, daily activity streak, and completion feedback (`lib/rewardFeedback.ts` + compact celebration banner). Actively remove daily quest rotation/reconciliation, 36-tier badge unlock loops, streak-freeze bank consumption/refund logic, `QuestRow`, `BadgeGrid`, `BadgePlate`, `TodayPath`, and Momentum Garden calls from runtime housekeeping (`reconcileGamification` no longer computes or writes quests/badges/freezes).
  - Retire `GlobalCommandCenterHost` legacy overlay and Quick Capture's `"Describe it"` handoff; remove `SettingsCommandSection` and hide `SettingsDeveloperSection` in production builds (`!__DEV__`).
  - Audit `package.json` for dependencies left unused after retirement (respecting existing rules on `date-fns` and avoiding speculative upgrades).
- **Keep SQLite schema & backup importers intact**:
  - Do **not** drop `projects`, `goals`, `daily_plans`, `weekly_reviews`, `gamification_events`, `gamification_streak_freezes`, `gamification_quests`, `gamification_badges`, or `todos/habits.project_id`/`goal_id`.
  - Keep `core/backup/` and `core/portable/` validating and atomically importing Scope 2–10 historical files via `core/backup/legacyPlanningImport.ts` and `core/backup/backupRewards.ts`.
  - Replace hardcoded quest-ID/badge-ID allowlists in `core/backup/backupValidators.ts` (`validateRewardBackupKeys`) with structural type/format/range checks (`RA-BKP-04`).
  - Preserve `dailyPlanReminderTime` and `weeklyReviewReminder` fields in `RecoverableSettingsV5` canonicalization for checksum stability while removing all active scheduling.

### 2. Streamlined Quick Capture & Settings

- **Quick Capture (`features/quick-capture/`)**:
  - 4 modes: `Task`, `Habit`, `Meal`, `Focus`.
  - Remove `#project` and `@goal` syntax parsing; preserve due date and priority parsing.
  - Keep `recentCaptures` Undo strictly in-memory for the current session with a 60-second expiry (`RA-PLAN-06`).
  - Register typed title/calories fields with `useUnsavedDraft` (`RA-PLAN-04`).
- **Settings (`features/settings/`)**:
  - 5 sections in render order:
    1. **Appearance**: Light/Dark/System mode + compact "Theme" row opening a Theme Picker modal/sheet retaining all 14 existing theme IDs (no unnecessary expansion of the theme system).
    2. **Accessibility & Feedback**: Reduced motion, Haptics, Reward sounds.
    3. **Portable Backup**: Export data, Import data (empty-device flow), local-only backup status.
    4. **Module Defaults**: Notifications (Todo, Habit, Workout reminders — no daily-plan/weekly-review reminders, no misplaced effort scale), Focus timer defaults, Workout defaults (including effort scale `Off`/`RIR`/`RPE` relocated here), Nutrition defaults.
    5. **About & Diagnostics**: App version, local-only posture summary (explicitly no telemetry for initial local-only PWA release), privacy link, copy diagnostics (`SettingsDeveloperSection` shown only in `__DEV__`).

### 3. M1 Core Data-Integrity Fixes

- **`RA-PLAN-03` (`features/todos/todos.data.ts`)**: `updateTodoOrder` updates only rows whose `sort_order` actually changed and preserves `PRISTINE_SPAWN_SQL` retraction on untouched spawned daily copies.
- **`RA-PLAN-02` (`features/todos/todos.domain.ts`)**: Deduplicate active daily recurring series by `recurrence_id` (latest open occurrence) when computing open counts and Today summaries.
- **`RA-HAB-01` (`features/habits/habits.data.ts`)**: Inside `incrementHabit`'s SQLite transaction, cap `effectiveTarget === 1 && currentCount >= 1` as a safe no-op and emit `requestHabitDataRefresh()`.
- **`RA-HAB-02` (`features/habits/habits.data.ts`, `HabitsScreen.tsx`)**: Decouple committed check-in state from post-commit linked-action dispatch failure so the UI reflects the saved check-in accurately.
- **`RA-WRK-09` (`features/calories/QuickAddKcal.tsx`)**: Replace drop-on-busy guard with a FIFO promise queue so rapid preset taps commit sequentially.

## Verification Strategy

- Unit/integration tests for `RA-PLAN-03`, `RA-PLAN-02`, `RA-HAB-01`, `RA-HAB-02`, `RA-WRK-09`, `RA-PLAN-06`, `RA-BKP-04`, zero retired background execution (quests/badges/freezes/reminders), and historical Scope 10 portable backup import with populated retired tables.
- `npm run qa:fast`, `npm run test:integration`, `npm run openspec:validate`, and targeted Playwright E2E on hermetic `dist/`.
