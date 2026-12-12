## Purpose

Define the visual and interaction studio upgrades for Focus, Workout, and Nutrition while preserving Option A timer persistence, Gym V2 recovery, and Nutrition calculation contracts.

## ADDED Requirements

### Requirement: Focus delivers an immersive dimensional timer studio with Option A persistence

Focus (`features/pomodoro/`) SHALL present a plum-charcoal atmospheric timer stage (`#2E2842` dark / `#EFE9FC` light) with a code-native animated dimensional orbital dial, tabular-nums countdown, Focus/Short Break/Long Break selector, duration presets plus custom duration editor, optional Task/Habit link pill, active pause/resume/end confirmation controls, completion celebration, and right-rail today stats, weekly bar chart, and session history. Focus MUST preserve Option A wall-clock `runningDeadlineIso` persistence, exactly-once completion, and non-logging of paused/cancelled/partial sessions.

#### Scenario: User starts Focus, navigates away, and reloads before deadline

- **WHEN** a user starts a 25-minute Focus session, switches to Nutrition, and reloads the browser
- **THEN** the Focus timer restores accurately from `runningDeadlineIso`, appears in `ActiveSessionMiniBar`, and logs exactly one session upon active completion.

### Requirement: Workout delivers a practical gym performance studio

Workout (`features/workout/`) SHALL present routine selector pills, a peach routine hero with geometric dumbbell artwork, an exercise plan list, and a right rail with recent workouts, training volume chart, body weight, and weekly plan. During an active workout, Workout SHALL display a sticky session status bar, a docked live Rest Timer Bar (`-15s/+15s/Skip/60s`), `kg`/`lb` toggle, framed accurate WebP exercise diagrams rendered on both web and native inside a dark-safe warm-cream inset, and a compact 4-modality set logging grid (`Set | Prev | kg/lb | Reps | Done`) while preserving durable draft and pending-save recovery.

#### Scenario: User logs sets with rest timer and framed exercise diagrams in dark mode

- **WHEN** a user starts a routine in Dark Momentum Mosaic, completes a set, and adjusts weight in `kg` or `lb`
- **THEN** the exercise diagram renders cleanly without harsh white glare, the live Rest Timer Bar activates, set data persists durably, and `ActiveSessionMiniBar` reflects live progress across tabs.

### Requirement: Nutrition delivers an interactive macro and meal-diary studio

Nutrition (`features/calories/`) SHALL present a mint Daily Energy Hero with an animated calorie arc ring, remaining/over-target headline, color-coded Protein/Carbs/Fat progress bars, past/today day navigation, `Diary`/`Form` mode persistence (`superhabits.calories.viewMode`), Meal Diary cards (`Breakfast`, `Lunch`, `Dinner`, `Snacks`) with inline `P/C/F` chips and per-meal `+` buttons, and a contextual food/quantity editor supporting exact numeric entry, unit-appropriate `−/+` steppers, quick multipliers, optional slider, and immediate `kcalFromMacros` recalculation.

#### Scenario: User adjusts food quantity and sees immediate macro recalculation

- **WHEN** a user edits a logged meal item using the quantity stepper or direct numeric input
- **THEN** calories and P/C/F totals recalculate immediately in the editor and update the Daily Energy Hero and Meal Diary upon save.
