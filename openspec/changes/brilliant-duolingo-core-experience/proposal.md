## Why

With M1 scope frozen and obsolete subsystems retired, the six core modules need a cohesive visual and functional elevation grounded in real design references and practical daily workflows:

- **Visual direction (Refero-locked)**: 70% **Brilliant** (hierarchy, clarity, generous whitespace, calm oatmeal/white stages, legible progress) and 30% **Duolingo** (tactile 3D-lip controls, chunky progress bars, cheerful completion pops). Live captures of `96bcad22` expose mismatched green ghost links inside purple/coral/berry screens, empty-state cards without direct CTAs, duplicate reward chips, and cluttered forms.
- **Workout (OpenGym-benchmarked)**: Gym V2 has a strong 43-exercise catalog and custom-exercise schema, but lacks starter templates (PPL, Upper/Lower, Full Body), explicit `kg`/`lb` training unit preference (`RA-WRK-01`), wall-clock rest/active timers (`RA-WRK-03`), all-time PR accuracy & fixed double progression (`RA-WRK-04`/`06`), post-hoc workout log editing, malformed draft recovery (`RA-WRK-05`), web-safe dialogs (`RA-WRK-08`), and original instructional exercise visuals.
- **Habits, Focus & Nutrition**: Habits lack optional measurement units (`min`, `glasses`, etc.); Focus lacks boot-time deadline-based timer persistence/recovery, wall-clock countdown, and habit association (`RA-FOC-01..05`); Nutrition needs its user-facing rename from `Calories` to `Nutrition` and a unified accessible numeric quantity stepper (`NumberStepperField` is integer-only with hardcoded `±1`).

## What Changes

- **Refero-locked 70% Brilliant / 30% Duolingo Design System**: Refine `core/theme/` and `core/ui/` around white/oatmeal light stages (`#FFFFFF` / `#F5F3F1`, dark `#131722` / `#1A1F2B`), crisp 1px–2px neutral borders, one-hue discipline per section (eliminating mismatched green links inside Focus/Workout/Nutrition), tactile `Pressable3D` actions, and restrained celebratory pops while keeping all 14 existing theme IDs (no unnecessary expansion) and WCAG AA contrast.
- **Today (`features/overview/`)**: Actionable checklist FIRST (overdue/due tasks, today's scheduled habits with direct check-off, scheduled workout card, live Focus banner if active) and compact daily progress + single Streak/XP pill SECOND.
- **To Do (`features/todos/`)**: Clean `Today` / `Upcoming` / `Inbox` / `Completed` views, fast inline creation, priorities, dates, and simple daily recurrence with preserved undo.
- **Habits (`features/habits/`)**: Streamlined schedule setup, optional measurable `unit` column (Migration 28), clear check-in/correction, and streak/history clarity.
- **Focus (`features/pomodoro/`) — Option A Timer Persistence Locked**:
  - Persist and restore the active timer using its actual wall-clock deadline (`runningDeadlineMs`) plus explicit session status (`running | paused | cancelled | interrupted`), reconciled once at **app boot** (`RA-FOC-01`).
  - Ensure **exactly-once completion** when an active running session expires, and **strictly prevent false completion** of paused, cancelled, interrupted, malformed, or invalid sessions (never log partial sessions).
  - Fix wall-clock deadline countdown (`RA-FOC-03`), idempotent resume + fixed notification ID (`RA-FOC-02`), completion sound + wake lock (`RA-FOC-04`), today-grace streak (`RA-FOC-05`), and optional Task **or** Habit association (Migration 28).
- **Workout (`features/workout/`) — OpenGym-benchmarked (independently implemented, zero AGPL code or Gym visual media copied)**:
  - Editable starter templates (`Push / Pull / Legs`, `Upper / Lower`, `Full Body`), explicit `trainingWeightUnit` (`kg`/`lb`, `RA-WRK-01`), routine-editor comma decimals (`RA-WRK-02` tail), `logWorkoutSession` data-layer validation (`RA-WRK-07`), wall-clock rest & active timers with background/visibility resync (`RA-WRK-03`), malformed draft discard recovery (`RA-WRK-05`), web-safe dialogs replacing all 5 `Alert.alert` calls (`RA-WRK-08`), all-time PR detection + corrected double progression + `workout_session_exercises(log_id)` index (`RA-WRK-04`/`06`), post-hoc workout log & set editing, and per-exercise progress chart.
  - **Approved Bounded Visual Asset Production**: Generate via Antigravity built-in `image-generator` subagent (`generate_image`) **36 core instructional two-pose exercise diagrams** + **8 decorative illustrations** (**60-generation ceiling**), reusing suitable Dec 8 pilot artifacts where appropriate. Optimize to WebP with **40 KB per asset as a target** (never sacrificing instructional accuracy or visual quality for an arbitrary limit; document justified exceptions in `assets/asset-manifest.json`), with strict anatomical review, licensing safeguards, provenance, lazy loading, and offline fallback.
- **Nutrition (`features/calories/` — Rename Locked)**:
  - Rename user-facing module/tab label from `Calories` to **`Nutrition`** while preserving internal `calories` identifiers, SQLite tables, and `superhabits.calories.viewMode` storage key, updating `scripts/journey-label-parity.mjs` and E2E selectors in sync.
  - Upgrade `core/ui/NumberStepperField.tsx` into a shared accessible **Numeric Quantity Stepper** (direct keyboard entry, decimals, unit-appropriate increments, explicit unit suffix, range validation, no forced presets) used across manual nutrition logging, serving scaling, and macro/calorie targets.
- **Database Migration 28 (append-only in `core/db/client.ts`)**: `habits.unit`, `pomodoro_sessions.linked_habit_id`, `pomodoro_sessions.linked_habit_name`, `idx_workout_session_exercises_log_id`, and `idx_linked_action_events_occurred_at`.

## Capabilities

### New Capabilities

- `core-six-modules-ux`: Defines the Refero-locked 70% Brilliant / 30% Duolingo visual standard, the six core module workflows (Today, To Do, Habits, Focus with Option A deadline persistence, Workout, Nutrition), OpenGym-benchmarked Workout capabilities and bounded visual asset gates, shared numeric quantity stepper, and Migration 28.

### Modified Capabilities

None (builds on `product-reset-scope` and supersedes older `ui-ux-visual-coherence` / `ui-v2-playful-momentum` visual directives).

## Impact

- **Database**: Append-only Migration 28 in `core/db/client.ts` (v27 -> v28) with full backward compatibility for Scope 3–10 portable backups.
- **UI & Assets**: `core/theme/`, `core/ui/NumberStepperField.tsx`, `core/ui/useConfirmationDialog.tsx`, all 6 feature modules, `scripts/journey-label-parity.mjs`, and lazy-loaded WebP assets under `assets/illustrations/` and `assets/exercises/` with provenance manifest.
- **Verification**: Domain/integration tests for Migration 28, Focus Option A boot recovery/false-completion prevention, wall-clock timers, progression/PRs, numeric stepper, and Workout validation; visual & responsive Playwright QA at 390x844 and 1280x800 against the Refero lock.
