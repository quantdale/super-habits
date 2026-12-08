## Purpose

Define simple-by-default Linked Actions emitted through canonical feature operations with explicit idempotency, cycle/duplicate prevention, reward integrity, error recovery, and undo/edit/delete reconciliation guarantees, alongside all code-owned Core PWA Qualification guarantees for Milestone M3.

## ADDED Requirements

### Requirement: Supported cross-module triggers are emitted through canonical feature operations with plain-language UI

Task, Habit, Focus, Workout, and Nutrition editors SHALL provide plain-language contextual linking controls that state exactly what a link will do without exposing internal trigger/event/effect/execution jargon, while keeping advanced multi-rule editing and unsupported legacy rule inspection behind progressive disclosure. Per Gate A Observation #1 (`6 declared -> 5 canonical triggers`), all five canonical source triggers (`todo.completed`, `habit.completed_for_day`, `workout.completed`, `pomodoro.focus_completed`, `calorie.entry_logged`) MUST be emitted through canonical feature data-layer operations into the single `core/linked-actions/` engine, while `habit.progress_incremented` MUST remain explicitly deferred (`engineSupport: 'deferred'`, `authoringSupport: 'hidden'`) in `core/linked-actions/linkedActions.policy.ts`.

#### Scenario: User links a workout to an exercise habit in plain language

- **WHEN** a user opens a Workout routine editor, enables the contextual link to check off their "Exercise" habit on completion, and finishes that workout through either guided session finish or quick complete
- **THEN** `workout.completed` emits canonically, the "Exercise" habit increments once for today, Today and Habits reflect the update immediately, and no duplicate XP or cycle occurs.

#### Scenario: User links study focus sessions to a measurable study habit

- **WHEN** a user explicitly links Focus sessions for their "Study" habit (`target_per_day = 60`, `unit = 'min'`) and completes a 25-minute Focus session associated with that habit
- **THEN** `pomodoro.focus_completed` credits 25 minutes once toward the "Study" habit for today
- **AND** an unlinked Focus session MUST NOT silently credit the "Study" habit.

#### Scenario: Partial habit progress trigger stays deferred and hidden

- **WHEN** a habit with `target_per_day > 1` receives a partial increment below its daily target or policy capability parity is inspected
- **THEN** `habit.progress_incremented` remains `deferred` and `hidden` in `core/linked-actions/linkedActions.policy.ts` and only `habit.completed_for_day` serves as the canonical emitted habit trigger.

### Requirement: Linked Actions guarantee idempotency, cycle/duplicate prevention, reward integrity, error recovery, and reconciliation on undo, correction, or deletion

The Linked Actions engine SHALL enforce: (1) durable execution idempotency and duplicate prevention; (2) cycle prevention via engine-origin suppression and finite chain bounds; (3) reward integrity without double-XP across linked effects and reversals; (4) bounded error recovery that never corrupts or misreports a committed source write; and (5) deterministic reconciliation when an underlying source or target record is undone, corrected, or deleted. Importing a portable backup MUST NOT replay historical linked actions.

#### Scenario: Undoing or deleting a linked source record reverses its attributable effect cleanly

- **WHEN** a user completes a reading task linked to a "Read" habit (incrementing it from `0` to `1`) and then unchecks the reading task (or deletes a linked workout/meal log)
- **THEN** the attributable linked effect is reversed cleanly once, reward XP stays consistent without double-counting, and a subsequent genuine completion re-applies cleanly once.

#### Scenario: Soft-deleted target or post-commit error degrades safely

- **WHEN** a linked target entity is soft-deleted or a post-commit linked effect encounters an error
- **THEN** the committed source action remains intact, the broken target resolves cleanly as skipped or recoverable without throwing an unhandled error, and no cycle or duplicate row is created.

### Requirement: Operational linked-action tables stay bounded and recurring/reminder invariants hold

The system MUST NOT insert `linked_action_events` rows when no active rule matches the source action, SHALL prune settled operational event and execution rows older than 30 days, and SHALL cancel scheduled reminders when a linked action completes a task.

#### Scenario: Completing tasks with zero rules creates zero operational event rows

- **WHEN** a user with no linked-action rules completes 50 tasks
- **THEN** `linked_action_events` remains empty (`0` rows).

### Requirement: Core PWA offline reliability, crash-boundary export, accessibility, zero telemetry, and security headers hold

The Core PWA SHALL: (1) precache required font assets in `public/sw.js` and refuse to cache HTML responses under missing asset URLs; (2) expose an `"Export my data"` action on every error boundary and self-validate every portable export before download; (3) pass a full multi-section two-context browser export -> settings-change -> fresh-profile import round-trip; (4) pass expanded theme-contrast validation and automated `axe` scans with zero serious/critical violations; (5) ship zero telemetry SDKs for the initial local-only PWA release; and (6) serve `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`, and report-only CSP alongside COOP/COEP while preserving `crossOriginIsolated === true` and zero cloud/AI network egress on local-only boot.

#### Scenario: Offline cold start after PWA update renders fonts and data cleanly

- **WHEN** a browser applies a service-worker update, goes offline, and cold-reloads Super Habits
- **THEN** Nunito and icon fonts load from cache without a 12-second hang and local SQLite data renders immediately.

#### Scenario: Crash fallback still allows full portable data export

- **WHEN** a Settings subsection or section screen throws a render error
- **THEN** the error boundary displays `"Export my data"` and `"Reload"` actions, and clicking `"Export my data"` downloads a valid portable backup JSON.
