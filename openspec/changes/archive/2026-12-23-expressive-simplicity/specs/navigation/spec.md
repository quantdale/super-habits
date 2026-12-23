## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: Command center as a global overlay only

**Reason**: The mounted V2 shell already replaced the legacy overlay with Quick Add.
**Migration**: Use the shell's Quick Add control or web shortcut; no command route or retired host is required.
