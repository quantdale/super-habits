## 1. Genuine Subsystem Retirement & Decoupling

- [x] 1.1 Relocate `describePlanningWriteError` from `features/planning-hub/planningWriteError.ts` to `core/ui/writeError.ts` and update Pomodoro imports
- [x] 1.2 Extract thin side-effect-free historical backup row importers (`applyRemoteProjects`, `applyRemoteGoals`, `applyRemoteDailyPlans`, `applyRemoteWeeklyReviews`) into `core/backup/legacyPlanningImport.ts` and point `core/backup/` and `core/portable/` to it
- [x] 1.3 Remove `WeeklyReviewScreen`, `PlanningHubScreen`, `HealthScreen`, and bloated `AchievementsScreen` from `app/index.tsx` and narrow `NavigationProvider.tsx` (`AppSection`) to the 6 core sections
- [x] 1.4 Delete unreachable retired feature directories and obsolete runtime modules (`features/goals/`, `features/projects/`, `features/daily-plan/`, `features/weekly-review/`, `features/planning-hub/`, `features/activity/`, `features/progress/`, `features/health/`, `features/momentum/`) plus retired daily-plan and weekly-review reminder schedulers/dispatchers
- [x] 1.5 Remove `TodayPath`, `MomentumCard`, `TodayPlanCard`, `ProjectsCard`, `GoalsCard`, `WeeklyReviewPromptCard`, and `"Plan today"` header pill from `features/overview/OverviewScreen.tsx`, and remove Project/Goal pickers and bulk-assign-project controls from `features/todos/TodosScreen.tsx`
- [x] 1.6 Strip quest rotation, 36-tier badge unlocking, and streak-freeze consumption/refund loops from `features/gamification/` runtime housekeeping and UI, keeping only XP, levels, daily streak, completion feedback, and a compact Level & Streak summary sheet
- [x] 1.7 Retire legacy `GlobalCommandCenterHost` Ask/Create/Auto UI and remove `"Describe it"` handoff from Quick Capture (keeping reusable local validation/resolver/retriever files cleanly isolated for M4); audit and remove any unused dependencies left behind by retirement

## 2. Quick Capture & Settings Consolidation

- [x] 2.1 Restrict `features/quick-capture/` to `Task`, `Habit`, `Meal`, and `Focus` modes and remove `#project`/`@goal` parsing
- [x] 2.2 Make Quick Capture Undo session-only with a 60-second expiry (`RA-PLAN-06`) and register typed fields with `useUnsavedDraft` (`RA-PLAN-04`)
- [x] 2.3 Consolidate `features/settings/` into 5 clean sections with a compact Theme Picker sheet preserving all 14 existing theme IDs (without expanding the theme system)
- [x] 2.4 Move Workout effort scale (`Off`/`RIR`/`RPE`) from `SettingsNotificationsSection` into Workout defaults, hide `SettingsDeveloperSection` in production builds, and confirm zero telemetry SDKs are wired

## 3. Historical Data & Backup Compatibility Guards

- [x] 3.1 Verify all historical SQLite tables and `project_id`/`goal_id` columns remain untouched (zero `DROP TABLE`) and `legacyPlanningImport.ts` + `backupRewards.ts` keep Scope 2–10 restore intact
- [x] 3.2 Update `core/backup/backupValidators.ts` (`validateRewardBackupKeys`) to structural type/range validation so retired quest/badge constants never break old backups (`RA-BKP-04`)
- [x] 3.3 Add integration tests proving (a) pre-reset Scope 10 portable backup with populated planning/reward tables validates and imports atomically and (b) runtime housekeeping performs zero retired quest/badge/freeze/planning writes

## 4. M1 Core Data-Integrity Fixes

- [x] 4.1 Fix `updateTodoOrder` in `features/todos/todos.data.ts` to update only moved rows without breaking `PRISTINE_SPAWN_SQL` retraction (`RA-PLAN-03`)
- [x] 4.2 Deduplicate active daily recurring task series by `recurrence_id` in open-task counts and summaries (`RA-PLAN-02`)
- [x] 4.3 Enforce binary (`target_per_day = 1`) cap inside `incrementHabit` and emit `requestHabitDataRefresh()` (`RA-HAB-01`)
- [x] 4.4 Decouple committed habit check-in feedback from post-commit linked-action errors in `habits.data.ts` and `HabitsScreen.tsx` (`RA-HAB-02`)
- [x] 4.5 Replace drop-on-busy guard in `QuickAddKcal.tsx` with a sequential write queue (`RA-WRK-09`)

## 5. Spec/Doc Reconciliation & Targeted Validation

- [x] 5.1 Update `openspec/config.yaml` schema note from v25 to current version and reconcile obsolete WPs in `docs/audit/2026-12-06-production-readiness/07-completion-roadmap.md`
- [x] 5.2 Update or remove unit/E2E tests exclusively covering retired subsystems while keeping all core invariants and adding regression tests for 3.3 and 4.1–4.5
- [x] 5.3 Run `npm run qa:fast`, `npm run test:integration`, `npm run openspec:validate`, and targeted Playwright E2E on hermetic `dist/`
