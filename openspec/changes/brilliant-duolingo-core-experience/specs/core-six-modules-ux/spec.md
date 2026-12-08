## Purpose

Define the Refero-locked 70% Brilliant / 30% Duolingo visual standard, upgraded workflows for all six core modules (Today, To Do, Habits, Focus with Option A deadline persistence, Workout, Nutrition), OpenGym-benchmarked Workout capabilities and bounded visual asset gates, shared accessible numeric stepper, and Migration 28.

## ADDED Requirements

### Requirement: Refero-locked 70% Brilliant / 30% Duolingo visual hierarchy and contrast

All six core modules SHALL follow the Refero-locked design tokens: clean white/oatmeal light surfaces (blue-charcoal in dark mode), crisp 1px–2px neutral borders, one section hue per screen for links and primary actions, tactile `Pressable3D` primary/option controls, and WCAG AA contrast across all 14 existing theme IDs without unnecessarily expanding the theme system.

#### Scenario: Section hue discipline and contrast hold across all six modules

- **WHEN** a user views Today, To Do, Habits, Focus, Workout, and Nutrition in light and dark modes
- **THEN** interactive controls use their owning section hue rather than mismatched green links inside Focus, Workout, or Nutrition
- **AND** `npm run validate:themes` passes with zero failures.

### Requirement: Today is an actionable checklist first and compact progress second

Today (`overview`) SHALL display due/overdue tasks, today's scheduled habits with direct check-off, the scheduled workout entry point, and any active Focus timer above the fold on phone and desktop viewports, paired with one compact daily progress summary and a single non-duplicated Streak/XP indicator.

#### Scenario: User completes today's items directly from Today

- **WHEN** a user has a due task and a scheduled habit and opens Today
- **THEN** both items are immediately actionable without scrolling past static quest paths or duplicate summary cards
- **AND** completing either updates the compact progress bar and streak/XP indicator immediately.

### Requirement: To Do, Habits, and Focus deliver reliable daily workflows with Option A deadline persistence

To Do SHALL provide Today, Upcoming, Inbox, and Completed views with preserved daily recurrence correctness. Habits SHALL support optional measurement units (`habits.unit` via Migration 28) alongside binary and count targets. Focus SHALL persist and restore active timers using their actual wall-clock deadline (`runningDeadlineMs`) reconciled once at app boot, ensure exactly-once completion when an active running session expires, MUST prevent false completion of paused, cancelled, interrupted, or invalid sessions (never logging partial sessions), SHALL guard `resume()` idempotently with a fixed notification ID, apply today-grace streak rules, and allow optional association with a Task or Habit (`pomodoro_sessions.linked_habit_id`/`linked_habit_name`).

#### Scenario: Running Focus timer restores cleanly across reload and completes exactly once

- **WHEN** a 25-minute Focus session is running, the user reloads the app before the deadline, and lets the countdown reach zero
- **THEN** the timer restores from the remaining wall-clock deadline and logs exactly one `pomodoro_sessions` row on completion.

#### Scenario: Paused, cancelled, interrupted, or invalid Focus timer never falsely completes

- **WHEN** a Focus timer is paused (or cancelled or holds a malformed deadline) and the user reloads the app after the original target time has passed
- **THEN** zero completed `pomodoro_sessions` rows are logged
- **AND** a paused session restores paused at its remaining seconds while a cancelled or invalid intent is cleared cleanly.

#### Scenario: Measurable habit and Focus habit association persist cleanly

- **WHEN** a user creates a habit "Study" with target `60` and unit `min` and links a Focus session to that habit
- **THEN** both the habit unit and the session's `linked_habit_id` persist in SQLite and survive reload.

### Requirement: Workout delivers OpenGym-benchmarked core training reliability

Workout SHALL provide editable starter templates (Push/Pull/Legs, Upper/Lower, Full Body), explicit `kg`/`lb` training weight unit preference with unit labels across builder/session/history/PRs, comma-decimal support in routine editors, data-layer validation in `logWorkoutSession`, wall-clock rest and active timers with visibility/AppState resync, malformed draft discard recovery, web-safe dialogs replacing `Alert.alert`, all-time PR detection across modalities with an indexed `workout_session_exercises(log_id)` query, corrected double-progression suggestions, post-hoc workout log editing, and a per-exercise progress chart.

#### Scenario: Workout session timers and unit labels remain accurate

- **WHEN** a user configures training weight unit to `lb`, starts a guided workout, backgrounds the tab for 45 seconds during rest, and logs sets
- **THEN** rest and active elapsed timers resync accurately to wall-clock time, weight inputs and history display `lb`, and `logWorkoutSession` rejects invalid negative/NaN set values.

#### Scenario: Corrupted workout draft offers safe discard on web

- **WHEN** `workout_active_session_draft` contains malformed JSON on web
- **THEN** Workout renders a recoverable banner with a web-safe "Discard draft" action instead of crashing or invoking a no-op `Alert.alert`.

### Requirement: Workout optional visual assets enforce licensing, accuracy, target size, and offline fallback

Workout instructional media SHALL be mapped through a stable canonical exercise-ID registry, lazy-loaded as optimized WebP targeting 40 KB per asset (without sacrificing instructional accuracy or visual quality; justified exceptions documented in `assets/asset-manifest.json`), capped to the approved bounded manifest (36 core instructional two-pose exercise diagrams + 8 decorative illustrations, reusing suitable pilot assets where appropriate, max 60 generations), produced without copying OpenGym AGPL code or `gymvisual.com` media, reviewed for anatomical accuracy, and paired with concise technique text and an honest fallback when media is absent or offline.

#### Scenario: Unillustrated or custom exercise remains fully usable offline

- **WHEN** a user trains with a custom exercise or an exercise without a cached illustration while offline
- **THEN** the guided session, set logging, rest timer, and technique text work with zero broken images or network errors.

### Requirement: Nutrition rename and shared accessible numeric quantity stepper

The user-facing Calories module SHALL be labeled **Nutrition** while preserving compatible internal `calories` identifiers and existing stored data. `core/ui/NumberStepperField.tsx` SHALL support direct numeric keyboard entry, decimals (including comma normalization), unit-appropriate `-`/`+` increments, explicit unit suffix, range validation, and accessible screen-reader/keyboard operation without forcing preset quantities, and SHALL be used across Nutrition manual logging, serving scaling, and calorie/macro target editors.

#### Scenario: User logs fractional nutrition quantity via direct input or stepper

- **WHEN** a user opens the Nutrition tab and adjusts a serving or macro quantity using keyboard entry (`1.5` or `1,5`) or the `-`/`+` stepper buttons
- **THEN** the value validates within bounds, recomputes calories accurately, and saves through the canonical `calories` data layer without breaking existing records or `superhabits.calories.viewMode`.
