## Purpose

Define the product-reset scope boundary for Milestone M1: exactly six active primary modules, genuine retirement of obsolete planning/gamification/legacy-command runtime subsystems and UI (not merely hiding UI), strict preservation of historical SQLite data and Portable Backup Scope 3–10 compatibility, streamlined Quick Capture and Settings (14 themes behind compact picker, no telemetry), and M1 core data-integrity guarantees.

## ADDED Requirements

### Requirement: Active shell exposes exactly six primary modules without retired planning or legacy command surfaces

The application shell SHALL render exactly six primary modules — Today (`overview`), To Do (`todos`), Habits (`habits`), Focus (`pomodoro`), Workout (`workout`), and Nutrition (`calories`) — and MUST NOT expose navigation entries, modals, or Quick Capture paths for Goals, Projects, Daily Plans, Weekly Reviews, Planning Hub, Activity Timeline, Progress Insights, hidden Health, Momentum Garden, static `TodayPath`, or the legacy `Ask/Create/Auto` Command Center.

#### Scenario: Clean shell navigation and modals

- **WHEN** a user opens Super Habits on phone or desktop viewports
- **THEN** only the six primary destinations, Settings, and streamlined Quick Capture are reachable
- **AND** no Plan, Weekly Review, Momentum Garden, Project, Goal, or legacy "Describe it" Command Center entry points are rendered.

### Requirement: Retired subsystems are genuinely removed from runtime execution rather than merely hidden

Retiring Goals, Projects, Daily Plans, Weekly Reviews, Planning Hub, Activity Timeline, Progress Insights, hidden Health, Momentum Garden, and Quests/Badges/Streak-Freezes SHALL remove their unreachable UI modules, obsolete runtime logic, background/housekeeping computation (quest rotation, badge unlocks, streak-freeze consumption, Momentum Garden aggregation), and retired reminder schedulers from active execution, retaining only thin isolated backup-compatibility row importers required for historical restore.

#### Scenario: Runtime housekeeping executes zero retired quest, badge, freeze, or planning work

- **WHEN** the application boots, refreshes in the foreground, or reconciles gamification after a task or habit completion
- **THEN** zero quest-rotation writes, badge-unlock writes, streak-freeze writes, Momentum Garden queries, or daily-plan/weekly-review reminder schedules are executed.

### Requirement: Historical user data and Portable Backup Scope 3–10 compatibility survive retirement

Retiring planning, Momentum Garden, and quest/badge/streak-freeze subsystems MUST NOT drop their SQLite tables (`projects`, `goals`, `daily_plans`, `weekly_reviews`, `gamification_events`, `gamification_streak_freezes`, `gamification_quests`, `gamification_badges`) or `project_id`/`goal_id` columns. Portable backup import MUST continue to validate and atomically import historical Format v1–v3 (Scope 2–10) backup files containing rows in those tables, and reward-ledger validation MUST validate row structure and bounds without rejecting historical quest or badge identifiers.

#### Scenario: Historical Scope 10 portable backup imports cleanly after subsystem retirement

- **WHEN** a user imports a pre-reset Scope 10 portable backup file containing `projects`, `goals`, `daily_plans`, `weekly_reviews`, and `gamification_*` rows onto an empty local-only device
- **THEN** validation succeeds, all core and historical rows import atomically in one transaction with zero side-effect replay, and core modules render their restored records accurately.

### Requirement: Gamification stays lightweight (XP, levels, streaks, completion feedback)

The active user interface SHALL retain XP, levels, daily streaks, and satisfying completion feedback (visual pop, optional haptics and chimes) without exposing daily quests, 36-tier badge catalogs, streak-freeze mechanics, Momentum Garden, or duplicate reward chips on the same viewport.

#### Scenario: Completion awards XP and streak without quest or badge chrome

- **WHEN** a user completes a task or habit
- **THEN** XP and daily streak update with completion feedback
- **AND** no quest progress cards, badge grids, streak-freeze counters, or Momentum Garden widgets are shown.

### Requirement: Quick Capture serves the four core capture flows with bounded undo

Quick Capture SHALL provide only Task, Habit, Meal, and Focus capture modes, SHALL protect unsaved typed input via `useUnsavedDraft`, and SHALL restrict Quick Capture Undo to the current in-memory session within a bounded time window (60 seconds) so stale undo actions cannot delete records after reload.

#### Scenario: Quick Capture undo expires on reload

- **WHEN** a user creates a task through Quick Capture and reloads the application
- **THEN** the newly created task persists in SQLite
- **AND** no stale Quick Capture Undo button remains available to delete it.

### Requirement: Settings is consolidated without telemetry or production developer clutter

Settings SHALL organize user preferences into five concise sections (Appearance with a compact Theme Picker preserving all 14 existing theme IDs without expanding the theme system, Accessibility & Feedback, Portable Backup, Module Defaults, and About & Diagnostics), MUST keep Workout effort-scale settings inside Workout defaults rather than Notifications, MUST include no telemetry SDK for the initial local-only PWA release, and MUST NOT render internal developer/rollout diagnostics in production builds.

#### Scenario: Production Settings exposes compact 14-theme picker without developer clutter

- **WHEN** a user opens Settings in a production web build
- **THEN** all 14 existing theme IDs remain selectable via the compact Theme Picker
- **AND** no Developer/Internal banner, telemetry toggle/SDK, legacy Command parser rollout rows, Daily Plan reminder, or Weekly Review reminder controls are rendered.

### Requirement: M1 core data-integrity defects are closed

The data layer SHALL enforce: (1) drag-reordering tasks updates only moved rows' `sort_order` without invalidating undo retraction of untouched spawned daily recurring copies; (2) recurring daily task series count once per series in open-task totals; (3) `incrementHabit` caps binary (`target_per_day = 1`) habits at 1 at the data layer and triggers a screen refresh; (4) habit check-in save confirmation is reported independently of post-commit linked-action errors; and (5) rapid taps on quick-add calorie presets are queued sequentially so none are silently dropped.

#### Scenario: Reordering todos preserves daily recurrence undo

- **WHEN** a user completes a daily recurring task (spawning tomorrow's pristine copy), reorders other tasks, and then uncompletes the daily task
- **THEN** the untouched spawned copy for tomorrow is retracted cleanly without leaving a duplicate.

#### Scenario: Binary habit cap and honest save feedback hold at the data layer

- **WHEN** a binary habit (`target_per_day = 1`) is incremented twice through any write path
- **THEN** its stored daily count remains `1`
- **AND** if a post-commit linked-action dispatch fails after a valid check-in, the UI reflects the saved check-in instead of claiming the check-in did not save.

#### Scenario: Rapid quick-add calorie preset taps are all recorded

- **WHEN** a user taps `200` kcal and immediately taps `100` kcal before the first write completes
- **THEN** both entries are persisted sequentially for a combined `300` kcal.
