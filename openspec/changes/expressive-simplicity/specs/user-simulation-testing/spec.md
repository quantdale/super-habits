## MODIFIED Requirements

### Requirement: Interruption coverage

The suite SHALL interrupt workflows at meaningful points — before input, mid-input, mid-submission, immediately after submission, during a load, and while background work is in flight — by reloading, switching sections, hiding the tab, or restarting the page, and SHALL assert that the resulting state is deterministic and safe.

#### Scenario: Reload immediately after a write

- **WHEN** the page is reloaded immediately after a create action is submitted
- **THEN** the entity is either fully present or fully absent — never partially written — and the outbox reflects the same outcome.

#### Scenario: Section switch during a running timer

- **WHEN** the user switches sections while a Pomodoro session is running and returns later
- **THEN** the timer is still running with the correct remaining time, and the session logs correctly on completion.

#### Scenario: Reload during a running timer discards the session and logs nothing

- **WHEN** a reload interrupts a running timer whose saved recovery intent is malformed and cannot be restored safely
- **THEN** the invalid intent is discarded without a session row, streak credit or later duplication. This discard case does not apply to valid V2 sessions.

#### Scenario: Reload during V2 Focus restores work without logging it

- **WHEN** a running or paused V2 timer is reloaded before or after the target time
- **THEN** the same session is recovered with its attribution and correct running or frozen time, including any overshoot; no row or reward is created merely by reloading.
- **AND** explicit Finish logs exactly once across retries and reloads, while explicit discard logs nothing.

#### Scenario: An abandoned workout session logs nothing

- **WHEN** an active workout session is interrupted by a reload or by ending it early
- **THEN** no `workout_logs` or `workout_session_exercises` rows are written for it, and the routine's history is unchanged.

#### Scenario: Tab hidden mid-session

- **WHEN** the tab is hidden while a timer runs
- **THEN** the background warning is surfaced on return and the elapsed time is computed from wall-clock delta rather than from missed ticks.
