## Purpose

Define the visual and interaction requirements for Today (approved composition lock), To Do (10/10 visual lock), and Habits (targeted interactive playground refinement).

## ADDED Requirements

### Requirement: Today reproduces the approved Momentum Mosaic composition

Today (`features/overview/`) SHALL present the interactive 7-day date strip, emphasized Momentum XP hero with geometric dimensional sculpture, directly actionable To Do checklist card, colorful illustrated Habit tiles with inline progress indicators, right-rail `Your Activities` cards for Focus, Workout, and Nutrition (with macro progress bars), Level card, and 7-day Consistency bar, adapting cleanly from 2-column desktop to single-column mobile.

#### Scenario: User completes tasks and habits directly from Today

- **WHEN** a user checks off a task or logs a habit increment on Today
- **THEN** the Momentum XP hero, To Do count, Habit tile progress, and Consistency indicators update immediately without leaving Today.

### Requirement: To Do locks the 10/10 visual hierarchy and preserves task contracts

To Do (`features/todos/`) SHALL reproduce the 10/10 sky-blue hero (`N left` + isometric check cube), filter pills, inline search, category-grouped task rows, right-rail Daily Overview and By Category summary cards, and contextual Create/Edit task sheet while preserving `DraggableFlatList` manual sorting, recurring series semantics, double-submit guard, and Linked Actions.

#### Scenario: User filters, searches, and completes tasks on To Do

- **WHEN** a user filters by category or searches tasks and checks off a task on desktop or mobile
- **THEN** the task updates immediately, the Daily Overview and By Category counts recalculate, and the sky-blue hero progress bar reflects the updated completion ratio.

### Requirement: Habits provides an interactive quantitative habit playground

Habits (`features/habits/`) SHALL render colorful geometric-illustrated habit tiles with unit-aware `+step`/`Done` check-in controls, a contextual exact-number check-in/edit sheet backed by `NumberStepperField` and `habits.unit`, a `Today`/`History` view toggle with 7-day consistency matrix and 52-week heatmap, and right-rail Habit Details while preserving effective-dated `rule_history`, pause/archive lifecycle, and reminders.

#### Scenario: User logs quantitative progress with custom units on Habits

- **WHEN** a user taps `+250 mL` on a water habit or enters an exact value in the habit check-in sheet
- **THEN** the tile progress bar and `Today's consistency` hero update immediately and persist to SQLite.
