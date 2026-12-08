# Design: Brilliant/Duolingo Core Experience & OpenGym-Benchmarked Workout (Milestone M2)

## 1. Refero Design Reference Lock (70% Brilliant / 30% Duolingo)

- **Leading Direction (70%)**: **Brilliant — hands-on optimism** (`b36dc35b-59df-4a85-8927-9a46308575e0`, https://brilliant.org) + **Brilliant Home** (`6a057d53-9de3-4d17-a39c-4422875ed521`).
  - _Preserve_: White `#FFFFFF` primary canvas with warm oatmeal `#F5F3F1` secondary stages (dark `#131722` / `#1A1F2B`); crisp 1px–2px neutral dividers `#E4E4E4`; generous breathing room; restrained single-hue accents per screen; legible Nunito hierarchy without uppercase-eyebrow noise; inline confirmation banners (`Practice complete! Nice work.`).
- **Secondary Traits Borrowed (30%)**: **Duolingo — buoyant bite-sized delight** (`bd4b3de7-fd30-4620-a8ca-e850b0f2817b`, https://duolingo.com) + **Duolingo Streak Feedback** (`b1379afa-1037-4f4e-914d-912e4862f171`).
  - _Borrow ONLY_: Tactile `Pressable3D` 3px–4px bottom-lip primary CTAs and selectable option rows; chunky rounded progress bars; cheerful spring check-in pops and brief milestone celebration cards (reusing `react-native-reanimated` + `lib/rewardFeedback.ts`, respecting `useReducedMotion()`).
- **Module Pattern References**:
  - Workout active logging: **Train Fitness** (`28dbdd2e-b252-485d-b557-5f0ec4c95d56` & Flow `7151`) — quiet light-canvas set table with exercise thumbnail, compact columns, checkmarks, top timer/progress bar.
  - Nutrition diary & saved meals: **FoodNoms** (`4fba8767-e42b-4224-905d-6177ff5285eb`) & **Foodllama** (Flows `11777`, `11788`) — top date strip, compact calorie/macro summary, grouped meal cards, one-tap saved meals.
- **Explicit Rejects**: No copied Brilliant/Duolingo mascots or brand lockups; no Duolingo guilt/crying owls, hearts/lives, leaderboards, or gem shops; no mismatched green links inside purple/coral/berry screens; no nested card-inside-card stacks; no decorative gradients or blurry drop shadows.
- **Token Commitments**: Keep Nunito (`@expo-google-fonts/nunito`), retain all 14 existing theme IDs behind the compact picker without unnecessary theme-system expansion, keep per-section hues (`constants/sectionColors.ts`: Sky To Do, Sprout Habits, Grape Focus, Coral Workout, Berry Nutrition) strictly scoped so each screen's interactive links/buttons use its own section hue (Today/Settings use Sprout).

## 2. Database Migration 28 (`core/db/client.ts`)

Append-only `if (version < 28)` block:

1. `ALTER TABLE habits ADD COLUMN unit TEXT;` (nullable; null = binary/count, e.g. `'min'`, `'glasses'`, `'pages'`).
2. `ALTER TABLE pomodoro_sessions ADD COLUMN linked_habit_id TEXT;`
3. `ALTER TABLE pomodoro_sessions ADD COLUMN linked_habit_name TEXT;`
4. `CREATE INDEX IF NOT EXISTS idx_workout_session_exercises_log_id ON workout_session_exercises(log_id);` (`RA-WRK-04`)
5. `CREATE INDEX IF NOT EXISTS idx_linked_action_events_occurred_at ON linked_action_events(occurred_at DESC);` (`RA-HAB-03` prep for M3)

Backup compatibility: new columns default to `null` when importing Scope 2–10 historical files; current export schema includes them cleanly.

## 3. Six-Module Architecture Upgrades

- **Today (`features/overview/`)**: Single-column mobile / balanced 2-column desktop layout: (1) Actionable Checklist Card (overdue + due-today tasks with direct check-off, today's scheduled habits with direct tap-to-increment, scheduled workout start CTA, active Focus banner if running); (2) Compact Daily Progress bar + single Streak/XP pill (removed duplicate sidebar/header chips).
- **To Do (`features/todos/`)**: Segmented view bar (`Today` | `Upcoming` | `Inbox` | `Completed`), fast inline quick-add, clean priority/due-date/recurrence controls, drag reorder in manual sort.
- **Habits (`features/habits/`)**: Clean weekday/target/unit editor (`target_per_day` + optional `unit`), 7-day strip for direct check-in & correction, streak & concise history.
- **Focus (`features/pomodoro/`) — Option A Locked**:
  - Persist active timer in `app_meta` with `{ sessionId, mode, state: 'running' | 'paused', totalSeconds, startedAtIso, runningDeadlineMs, pausedRemainingSeconds, linkedTodoId?, linkedHabitId? }`.
  - Reconcile once at **app boot** (`AppProviders.tsx`), never lazily on `PomodoroScreen` mount (`RA-FOC-01`):
    - If `state === 'running'` and `now < runningDeadlineMs`: restore active running countdown from `runningDeadlineMs - now`.
    - If `state === 'running'` and `now >= runningDeadlineMs`: validate payload integrity, check idempotent `sessionId` absence in `pomodoro_sessions`, log **exactly one** completed focus session (if `mode === 'focus'`), and clear active intent.
    - If `state === 'paused'`: restore paused state at `pausedRemainingSeconds` — **never** auto-complete a paused session regardless of elapsed wall-clock time.
    - If cancelled, interrupted, malformed, or invalid (`totalSeconds <= 0`, missing/NaN deadline, negative duration): clear intent and log **zero** rows (never log partial sessions).
  - Replace tick-counting interval (`PomodoroScreen.tsx:512-546`) with wall-clock deadline math plus `visibilitychange`/`AppState` resync (`RA-FOC-03`).
  - Add in-flight ref guard on `resume()` and fixed notification identifier (`RA-FOC-02`), Web Audio completion chime + Web Wake Lock (`RA-FOC-04`), today-grace streak alignment (`RA-FOC-05`), and optional Task OR Habit picker.
- **Workout (`features/workout/`)**:
  - Independently implement selected OpenGym workflows (zero AGPL code, zero `gymvisual.com` media):
    - `starterTemplates.ts`: 3 editable starter templates (`Push / Pull / Legs`, `Upper / Lower`, `Full Body`) using canonical built-in exercise IDs.
    - `WorkoutPreferences.trainingWeightUnit: 'kg' | 'lb'` (default `'kg'`, no silent rewrite of stored rows) + explicit unit labels everywhere (`RA-WRK-01`).
    - Wire `parseNumericInput(..., { allowDecimal: true })` in `RoutineExerciseCard.tsx` and `RoutineDetailScreen.tsx` (`RA-WRK-02` tail) and validate all set values inside `logWorkoutSession` (`RA-WRK-07`).
    - Wall-clock deadline timers + `AppState`/`visibilitychange` resync in `WorkoutSessionScreen.tsx` (`RA-WRK-03`).
    - Safe `try/catch` + user "Discard corrupted draft" recovery in `WorkoutScreen.tsx` (`RA-WRK-05`) and web-safe modal dialog helper replacing all 5 `Alert.alert` calls (`RA-WRK-08`).
    - All-time SQL aggregate PR query across e1RM, top-set weight, rep PRs, timed & cardio (`RA-WRK-04`), corrected double-progression (hold on missed reps, advance reps when all working sets meet target, advance load at ceiling — `RA-WRK-06`), post-hoc workout log/set editor in `WorkoutHistoryDetail.tsx`, and per-exercise progress chart.
- **Nutrition (`features/calories/`) & Shared Numeric Stepper (`core/ui/NumberStepperField.tsx`)**:
  - Rename user-facing tab & header label to **`Nutrition`** while preserving internal `calories` key, DB tables (`calorie_entries`, `saved_meals`), and AsyncStorage key `superhabits.calories.viewMode`; update `scripts/journey-label-parity.mjs` and E2E tab selectors in sync.
  - Upgrade `NumberStepperField` to support `allowDecimal`, `step` (e.g., `10` for grams, `0.5` for servings, `25`/`50` for kcal), `unit` suffix, `min`/`max`, comma-decimal normalization via `lib/numericInput.ts`, mobile numeric/decimal keyboard, `accessibilityRole="adjustable"` + labeled `-`/`+` buttons (≥44pt), and inline `error`/`helperText`.
  - Use it across Nutrition manual logging, serving scaling, `CalorieGoalModal`, and `MacroTargetsModal` (and reuse directly in M4 AI nutrition cards).

## 4. Visual Asset Production Pipeline (Phase B Only — Amendment E)

- **Tool**: Built-in Antigravity `image-generator` subagent (`generate_image`), standard/lightweight native generation within existing subscription; zero external APIs or paid services.
- **Pilot Reuse**: Reuse suitable Dec 8 pilot artifacts (healthy meal bowl, streak flame badge) after tight whitespace cropping, background/edge inspection, and WebP optimization, keeping decorative character art strictly separate from anatomical exercise diagrams.
- **Style & Separation**:
  - _Decorative set (8 assets)_: Original playful flat 2D rounded vector feel with deep-navy `#1E293B` outlines and pilot palette (`#22C55E`, `#FF6B4A`, `#FFB800`, `#38BDF8`), cropped tightly, converted to optimized WebP.
  - _Instructional workout set (36 core exercises)_: Separate clean anatomical two-pose (start/end) technical diagrams showing accurate stance, grip, equipment, and joint alignment; paired with concise technique cues. Every diagram undergoes anatomy/biomechanics review; rejected diagrams are regenerated (within **60-generation hard cap**) or replaced with text + honest generic fallback.
- **Size Target**: Treat **40 KB per optimized WebP asset as a target**, NEVER sacrificing instructional clarity, anatomical accuracy, or visual quality to hit an arbitrary byte limit; document any justified exception (> 40 KB) with rationale in `assets/asset-manifest.json`.
- **Delivery**: Stable canonical ID registry (`features/workout/exerciseMediaRegistry.ts`), lazy-loaded, selective SW caching, provenance log (`assets/asset-manifest.json`), zero base64 in bundles.

## Verification Strategy

- Unit/integration tests for Migration 28, Focus Option A boot recovery and false-completion prevention (paused/cancelled/interrupted/malformed intents), wall-clock Focus & Workout timers (including backwards clock jump & background resume), double progression, all-time PRs, `logWorkoutSession` validation, post-hoc workout edit, and shared `NumberStepperField`.
- Live Playwright visual inspection at 390x844 and 1280x800 across light/dark themes comparing actual renders against the Refero reference lock; verify asset manifest provenance and offline fallback.
