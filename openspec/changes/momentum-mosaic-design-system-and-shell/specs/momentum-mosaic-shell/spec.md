## Purpose

Define the Momentum Mosaic visual token architecture, no-mascot geometric artwork system, and persistent 9-page OPFS-safe navigation shell with universal supporting-page access and active mini-session persistence.

## ADDED Requirements

### Requirement: Momentum Mosaic dark-default visual tokens and WCAG AA contrast

The application SHALL implement the Momentum Mosaic design system with Dark Color Mosaic (`#20231F` canvas, `#292E27` surface, `#343D2D` emphasized surface) as the fresh-install default while preserving existing users' stored theme preferences and supporting Light (`#F8F7F2` / `#FFFEFB`) and System modes plus all 14 catalog `ThemeId`s. All six core modules SHALL use their Momentum Mosaic color families (`#FFE096`, `#C6DBFF`, `#D1ED9A`, `#DED0FA`, `#FFC9AF`, `#BCE9DB`) with high-contrast dark ink and high-contrast progress fills, and MUST pass `npm run validate:themes` with zero failures.

#### Scenario: Fresh install defaults to Dark Momentum Mosaic while preserving stored preferences

- **WHEN** a new user launches the app with no saved theme preference
- **THEN** the shell renders in Dark Momentum Mosaic (`#20231F` canvas, `#292E27` surfaces)
- **AND** an existing user with a saved Light, System, or catalog theme preference retains that preference across reload and backup restore.

#### Scenario: No mascot or cartoon clipart appears in the application

- **WHEN** any user navigates across all nine destinations and empty states
- **THEN** zero Sprout mascot components or off-style clipart WebPs are rendered
- **AND** geometric artwork renders crisply in both light and dark modes.

### Requirement: Persistent 9-page OPFS-safe navigation with universal supporting-page access

The shell SHALL provide direct one-tap persistent navigation to all six core modules (`Today`, `To Do`, `Habits`, `Focus`, `Workout`, `Nutrition`) via a clean 6-item mobile bottom bar (no 7th center FAB) and an adaptive tablet rail / desktop sidebar (`WORKSPACE` 6 + `PERSONAL` Momentum, Assistant, Settings), while exposing Momentum, Assistant, and Settings from every page header on mobile without requiring return to Today. All nine destinations MUST synchronize with URL hashes for browser Back/Forward and deep-link startup without triggering web OPFS single-tab DB lock errors, MUST preserve scroll positions across switches, and MUST scroll to top when re-selecting the active destination.

#### Scenario: User switches between core and supporting pages with Back/Forward and scroll memory

- **WHEN** a user scrolls down in To Do, taps Habits, opens Settings from Habits, and presses browser Back twice
- **THEN** the app transitions cleanly through Settings -> Habits -> To Do with zero OPFS lock errors
- **AND** To Do restores its prior scroll position.

### Requirement: Persistent active mini-session bar for Focus and Workout

When a Focus or Workout session is active and the user navigates to another destination, the shell SHALL render a persistent `ActiveSessionMiniBar` backed by the canonical Focus (`pomodoro.data.ts`) and Workout (`workout.data.ts`) state without creating duplicate timers or workout drafts, providing live progress, Focus pause/resume, and one-tap return to the active session.

#### Scenario: Active Focus session persists across module navigation

- **WHEN** a user starts a Focus session and taps Today or To Do
- **THEN** the persistent mini-session bar displays the live remaining countdown and pause/return controls
- **AND** tapping return opens the same canonical active Focus session with zero duplicate timers.
