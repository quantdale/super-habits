# Single-page navigation

## Purpose

Define the app's single-page navigation model: all six feature sections (Overview, Todos, Habits, Pomodoro, Workout, Calories) render from one root screen behind local `activeSection` state, sections stay mounted (lazily on first activation) so their state survives switching, Settings is a modal overlay, the Command Center is a global overlay, and routed tab/settings/command URLs no longer exist.

## Requirements

### Requirement: Single root entry point with section state

The single root SHALL show one active studio at a time. Users SHALL have persistent, direct access to Today, Habits, Tasks, Focus, Workout and Nutrition through a labeled mobile dock or a left rail from 980px, with Passport and Settings directly reachable without a nested More menu.

#### Scenario: App boots to the Overview section

- **WHEN** the app starts without a recognized destination
- **THEN** Today is selected and visible.

#### Scenario: Tapping a tab switches the visible section

- **WHEN** the user activates Habits by touch or keyboard
- **THEN** Habits becomes the sole visible studio and its selected state is apparent visually and to assistive technology.
- **AND** short viewports retain access to rail controls; the dock does not obscure the last actionable row.

### Requirement: Section switching through NavigationContext

The shell SHALL use the shared active destination for studio switches and modal navigation, preserving web hash aliases, history and Back without adding per-studio routes. Quick Add SHALL remain a shell overlay.

#### Scenario: Overview shortcut switches section

- **WHEN** a user starts Focus from Today or navigates via a supported Focus hash
- **THEN** Focus is selected with the requested launch intent; Back and Forward restore navigation without replaying a start.

#### Scenario: Settings launcher opens the modal

- **WHEN** a user opens Settings or its supported hash
- **THEN** Settings appears as a dismissible modal over the studio, not a standalone route.

#### Scenario: Settings is reloaded

- **WHEN** a user opens Settings, reloads the page and presses Back once
- **THEN** Settings closes and the studio underneath is shown; reloading adds no extra history step, and direct links to a studio or to Settings still open it.

#### Scenario: Quick Add stays directly available

- **WHEN** the user activates Quick Add or presses Cmd+K or Ctrl+K on web
- **THEN** the same accessible task, habit and meal capture opens without switching studios or invoking the assistant; closing returns to the current work.

### Requirement: State-preserving lazy section mounting

The shell SHALL defer unvisited studio content and preserve live session state independently of whether an inactive view remains mounted. Hidden studios SHALL NOT intercept input or appear in the active reading order.

#### Scenario: Timer state survives a section switch

- **WHEN** a user starts or pauses Focus, switches to Tasks and returns
- **THEN** the same timer and attribution remain, with elapsed time advancing only while running.

#### Scenario: Sections mount lazily on first activation

- **WHEN** only Today has been visited
- **THEN** other studio views are not eagerly mounted.

### Requirement: Refresh on activation instead of route focus

Screens rendered inside the root screen SHALL refresh their data when their `isActive` flag transitions from `false` to `true`, via `useActiveForegroundRefresh` (which combines app-state/visibility refresh with activation refresh). `useFocusEffect`-based refreshes SHALL NOT be used for section-switch refresh.

#### Scenario: Returning to a section refreshes its data

- **WHEN** the user switches to the Calories section, adds an entry, switches away, and switches back
- **THEN** the Calories section refreshes its list on the activation transition.

### Requirement: Swipe navigation with edge dead zones

Horizontal pan/swipe gestures SHALL switch between adjacent sections by updating local `activeSection` state. Swipes that start within the 40px left or right screen-edge dead zones SHALL NOT trigger a section switch.

#### Scenario: Swipe from the middle switches section

- **WHEN** the user swipes left from the middle of the screen on the Overview section
- **THEN** the Todos section becomes active.

#### Scenario: Swipe from the edge does not switch section

- **WHEN** the user starts a horizontal swipe within the 40px left or right edge of the screen
- **THEN** no section switch occurs, preserving system back-gesture compatibility.

### Requirement: Settings as a modal overlay

Settings SHALL be presented as a full-screen or near-full-screen modal overlay controlled by `isSettingsOpen` state in the root screen and exposed through `NavigationContext`. Settings data loads when the modal opens, not via `useFocusEffect`. There SHALL be no `/settings` route.

#### Scenario: Opening Settings loads its data

- **WHEN** the user opens the Settings modal
- **THEN** the modal renders `SettingsScreen` and its data loads on open.

#### Scenario: Closing Settings returns to the previous section

- **WHEN** the user closes the Settings modal
- **THEN** the modal is dismissed and the previously active section remains active, with no route change.

### Requirement: Removal of routed tab and utility routes

The `app/(tabs)/` directory (with `_layout.tsx` and all six tab route wrappers), `app/settings.tsx`, and `app/command.tsx` SHALL be removed. No deep-link backward compatibility is required from the removed routes.

#### Scenario: Old routes no longer navigate to sections

- **WHEN** a browser requests the old route `/habits`, `/settings`, or `/command`
- **THEN** the SPA rewrite serves the root screen and there is no dedicated route handler for the old path.
