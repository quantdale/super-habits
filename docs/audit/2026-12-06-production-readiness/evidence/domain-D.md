# Agent D findings — Habits, Pomodoro/Focus, Notifications, Linked Actions

Repo: `D:\Documents\tryPython\superhabits` @ `6b85786b` (main). Read-only static audit. Nothing was run.

## Coverage

- Read fully: `features/habits/habits.data.ts`, `habits.domain.ts`, `habitStreak.domain.ts`, `habitCheckIn.domain.ts`, `HabitCheckInRow.tsx`, `habitReminders.domain.ts`, `habitReminders.service.ts`, `habitReminderActions.ts`, `notificationActions.data.ts`, `habitsScreen.derivations.ts`, `habitLifecycle.store.ts`; `features/pomodoro/PomodoroScreen.tsx`, `pomodoro.domain.ts`, `pomodoro.data.ts`, `pomodoro.startup.ts`, `pomodoro.presets.store.ts`, `PomodoroPresetManager.tsx`, `pomodoroCommandBridge.tsx`, `BackgroundWarning.tsx`; `core/notifications/HabitReminderHost.tsx`, `notificationResponseDispatcher.ts`, `notificationResponseQueue.ts`, `workoutReminderScheduler.ts`, `dailyPlanReminderScheduler.ts`, `weeklyReviewReminderScheduler.ts`, `notificationPreferences.ts`, `habitDataSignals.ts`, `habitReminderSignals.ts`; `core/linked-actions/linkedActions.engine.ts`, `linkedActions.data.ts`, `linkedActions.effects.ts`, `linkedActions.recovery.ts`, `linkedActions.guards.ts`; `lib/notifications.ts`.
- Read in part: `features/habits/HabitsScreen.tsx` (L1–1110, L1400–1444), `HabitDetailModal.tsx`, `HabitDayStrip.tsx` (a11y grep and wiring), `pomodoro.sessionMeta.ts` (exports), `core/linked-actions/linkedActionsEditor.model.ts` (effect construction), `linkedActions.rows.ts`, `LinkedActionsEditorSection.tsx` / `LinkedActionTargetPickerModal.tsx` (Pressable a11y), `core/notifications/todoReminderScheduler.ts`, `todoReminderActions.ts`, `reminderPlanning.ts` (skimmed; todo reminders belong mainly to the todos auditor). Context outside scope: `app/_layout.tsx` (NotificationResponseHost), `core/providers/AppProviders.tsx` (recovery sweep), `features/overview/OverviewScreen.tsx` + `overview.domain.ts` (focus CTA), `features/command/command.executor.ts`, `core/db/client.ts` (migration 11 and schema), `features/gamification/gamification.data.ts` (focus counts).
- Not read (time, low risk): `HabitProgressInsightsModal.tsx` body, `habitInsights.domain.ts` body, `HabitsOverviewGrid.tsx`, `HabitEditorChoice.tsx`, `habitDayNode.visual.ts`, `ProgressRing.tsx`, `useHabitCheckboxKeyboard.ts`; `GardenGrid.tsx`, `PomodoroPresetSelector.tsx`, `PomodoroSettingsInline.tsx`, `RecentSessionsList.tsx`, `SessionMetaEditModal.tsx`, `SessionNotePrompt.tsx`, `TodoAssociationPicker.tsx`; `linkedActions.policy.ts`, `linkedActions.supportedPaths.ts`, `linkedActionsTargetProviders.ts`, `linkedActionsNotice.ts`, the `*.types.ts`/enums files; `inAppNotices.*`, `TodoReminderHost.tsx`, `WorkoutReminderHost.tsx`.

## Findings

### D-01 — Focus session in flight at reload/kill is reconciled only when Focus is first opened, so the outcome depends on when the user opens it; Today shows a stale "Resume" CTA

- Category: correctness / ux
- Severity: Medium · Target: T1, T2
- Verification: STATIC-CONFIRMED (code path) + INFERENCE (user-visible timing) · Confidence: high
- Location: `features/pomodoro/PomodoroScreen.tsx:335-398` (reconcile effect, runs once per mount); `features/pomodoro/pomodoro.domain.ts:537-553` (`planActiveTimerReconcile`); `features/overview/OverviewScreen.tsx:165,204-207`; `features/overview/overview.domain.ts:664-669`; sections mount lazily (`app/index.tsx`: `mountedSections[section] || isActive`); native starts on `overview`.
- Evidence: the durable intent `pomodoro.active_timer` (app_meta) carries `startedAtIso`, `runningDeadlineIso` / `pausedRemainingSeconds`. The only reader that resolves it is the Focus screen's mount effect. `planActiveTimerReconcile`: `if (intent.mode === 'focus' && nowMs >= endMs) → 'complete-unlogged'` else `'interrupted'`. `complete-unlogged` inserts a completed `pomodoro_sessions` row through `recordCompletedPomodoroSession` and shows "Session recovered … finished while the app was closed". `interrupted` clears the intent and logs nothing. Overview computes `focusTimerActive` as "an intent exists and it is from today", which renders "Resume your focus session / Session in progress".
- Current behaviour (documenting it, not proposing a resume change):
  1. A 25-minute focus is started, and the tab is reloaded or the app killed at minute 5.
  2. If the user opens Focus at minute 6, nothing is logged ("interrupted").
  3. If the user opens Focus at minute 30 or later, a full 25-minute session is logged as completed, even though the user worked 5 minutes.
  4. Until Focus mounts, Today keeps saying "Session in progress / Resume your focus session". Tapping it opens Focus, which then shows idle or the interrupted notice, not a resumed timer.
  5. On native, the timer-end notification scheduled at start is not cancelled until reconcile runs, so "Focus complete" still fires for a session the app will treat as interrupted.
  6. A recovered session does not call `recordAction` (gamification). Focus counts are later read from `pomodoro_sessions`, but the per-action award is skipped (see Open questions).
- Expected: the result of an abandoned session is decided once, from durable state, independent of navigation, and Today never offers "Resume" for a timer the app cannot resume.
- Root cause: reconcile is tied to the Focus screen lifecycle, not app bootstrap. The intent has no heartbeat or last-alive timestamp, so a later reconcile cannot tell "ran to the deadline" from "died early".
- Consequence: wrong focus history and streak/XP (inflated or missing sessions), a misleading CTA on the landing screen, and a phantom completion notification on native. This affects every T1 user who reloads mid-session (common on a web PWA).
- Proposed resolution (needs owner decision; `docs/HANDOFF.md` L197-201 already lists "resume after reload" as pending): whatever resume policy is chosen, (a) run `planActiveTimerReconcile` once at bootstrap (AppProviders, after DB init) rather than on Focus mount; (b) persist a `lastAliveIso` heartbeat (for example on each tick minute or on `visibilitychange`/AppState background) so a reconcile can tell an early death from a natural finish; (c) have Overview show the "in progress" CTA only when a live in-process timer is registered (the command bridge registration already knows `isRunning/isPaused`), not when a bare intent row exists; (d) cancel `intent.notificationId` during reconcile.
- Acceptance criteria: the reconcile outcome for a given intent is the same regardless of which section is opened first. Today never renders "Resume your focus session" after a cold start unless the timer is actually running. No "Focus complete" notification fires for an interrupted session.
- Required tests: unit on reconcile with a heartbeat (early death → interrupted even when `now > deadline`); integration: seed an intent, boot the app on Today, assert reconcile ran and the CTA is absent; e2e: start focus, reload, wait past the deadline (fake clock), open Focus, assert the policy outcome.
- Effort: M · Related: HANDOFF "Pomodoro resume after reload"; doc drift below (`docs/product-notes/pomodoro-resume-after-reload.md`).

### D-02 — Binary habit counts can exceed the target from non-UI writers, after which "uncheck" does not uncheck; Habits screen stays stale after those writes

- Category: correctness / data-integrity (display)
- Severity: Medium · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: high
- Location: `features/command/command.executor.ts:190-226` (`executeLogHabit` → `incrementHabit` with no completed check, Command Center enabled: `features/command/types.ts:1 COMMAND_EXPERIMENT_ENABLED = true`); `features/habits/habits.data.ts:1123-1259` (`incrementHabitFromLinkedAction`: `count = habit_completions.count + excluded.count`, uncapped); `habits.data.ts:182-300` (`incrementHabit` upsert `count = count + 1`, uncapped); `HabitCheckInRow.tsx` binary toggle (`complete ? onDecrement() : onIncrement()`); `habits.data.ts:544-595` (`decrementHabit` subtracts 1); `HabitsScreen.tsx:335-338` (only `setHabitDataRefreshHandler`, fed only by `completeHabitFromNotification` `habits.data.ts:496`).
- Evidence and trace: a binary habit (target 1) checked in the UI gets count 1. A "log <habit>" Command Center command, or a `habit.increment` linked action from a completed todo, adds +1 → count 2. The row still reads "Complete". The user taps to undo → `decrementHabit` → count 1 → still complete. It takes a second tap to clear. Separately, a Command Center log or a linked-action write while Habits is mounted does not call `requestHabitDataRefresh`, and Habits only re-reads on foreground/section activation. When the Command Center overlay is used over the Habits section (the section stays `isActive`), the visible count and streak stay old until the next focus/visibility change.
- Expected: a binary habit's stored count is capped at its target (or the toggle clears the day), and every habit write path signals the Habits screen.
- Root cause: the count cap lives only in the UI (`binaryWrites` guard plus the toggle choice). Data-layer writers do not know about binary semantics. The refresh signal exists but only the notification path uses it.
- Consequence: confusing undo ("I unchecked it and it's still checked"), and a UI/DB mismatch after Command Center or linked-action writes. No corruption: the counts are real rows, synced/backed up as-is.
- Proposed resolution: in `incrementHabit` / `incrementHabitFromLinkedAction`, when the effective target for the date is 1 (binary), use `count = MIN(count + n, target)` (or `ensure` semantics) and return `changed=false` when already at target. Alternatively make the binary toggle's undo delete the day row (`decrementHabit` to 0) instead of −1. Call `requestHabitDataRefresh()` from `executeLogHabit` and after linked-action habit effects (or emit it from the data layer after commit).
- Acceptance criteria: after any sequence of UI, Command Center and linked-action increments on a binary habit, one uncheck tap leaves the day incomplete. The Habits row reflects a Command Center log without leaving the section.
- Required tests: data integration (binary habit: increment twice via different writers → count ≤ 1, or one decrement clears it); screen test or e2e (Command Center "log habit" over Habits → row updates).
- Effort: S–M · Related: D-03.

### D-03 — A post-commit linked-action engine failure makes a committed check-in look failed, which invites a double count

- Category: reliability / ux
- Severity: Low–Medium · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: medium-high
- Location: `features/habits/habits.data.ts:292` (`await linkedActionsEngine.processSourceAction(sourceEvent)` after the completion transaction commits); `core/linked-actions/linkedActions.engine.ts:337-504` (`getLinkedActionEvent`, `createLinkedActionEvent`, `listMatchingLinkedActionRules`, `createLinkedActionExecution`, `claimLinkedActionExecution` run outside the executor `try`; the `catch` itself calls `updateLinkedActionExecution`, which can throw); `HabitsScreen.tsx:625-670` (catch → `setCheckInError('Check-in did not save. Try again.')`, no refresh).
- Evidence: the completion and the threshold event commit first. If any engine bookkeeping query then throws (SQLite busy/OPFS hiccup, malformed rule JSON caught by `rows.ts` parsers `expectNumber`, …), the exception escapes `incrementHabit`. HabitsScreen skips the optimistic count update and refresh and shows "did not save". The DB already holds the +1. A natural retry tap adds another +1 (quantitative), or a binary user sees "unchecked" and taps again → count 2 (feeds D-02). The rest of the rules for that event are deferred to the startup recovery sweep (next launch, 7-day window).
- Expected: once the source write commits, the caller reports success. Linked-action failures are isolated, logged, and left to recovery.
- Root cause: `processSourceAction` is awaited inside the data function's success path with no try/catch around the pre-executor bookkeeping. (Executor errors are already isolated, see "sound" below. The 2026-11-14 remediation C02 fixed post-effect receipt downgrades, not this.)
- Consequence: rare, but when it hits it produces a false error message and a likely duplicate check-in.
- Proposed resolution: wrap the post-commit `processSourceAction` calls (`habits.data.ts:292,507`, `todos.data.ts:1519,1715`, `todoNotificationActions.data.ts:230`) in try/catch that logs and returns the committed result. Optionally schedule an in-session recovery retry instead of waiting for the next launch.
- Acceptance criteria: with the engine forced to throw after commit, `incrementHabit` resolves with the committed count and the UI shows it. The recovery sweep later applies the pending rules.
- Required tests: integration with a mocked engine that throws → `incrementHabit` resolves, count is 1, and no error is surfaced.
- Effort: S · Related: D-02, REPOSITORY_REMEDIATION C02.

### D-04 — `linked_action_events` / `linked_action_executions` grow without bound; an event row is written on every threshold crossing even when no rule exists

- Category: performance / maintainability
- Severity: Low · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: high
- Location: `core/linked-actions/linkedActions.data.ts` (no `DELETE`/prune anywhere); `habits.data.ts:182-300` (event insert whenever `count` crosses the target); `linkedActions.data.ts` `listPendingRecoveryLinkedActionEvents` (`WHERE e.occurred_at >= ?`); `core/db/client.ts:334-412` (migration 11 indexes: `source_lookup(…, occurred_at DESC)` leads with source columns; there is no index led by `occurred_at`).
- Evidence: every habit/todo completion that reaches target inserts an event, with or without rules. Executions accumulate per rule × event. Nothing prunes (compare `processed_notification_actions`, which prunes at 35 days). The startup recovery query filters on `occurred_at` across the table.
- Consequence: slow linear growth (a few rows per day per active user). After years this means a startup scan in the low tens of thousands of rows. Both tables count toward `ACCOUNT_USER_TABLES` (`core/auth/account.types.ts`), so an "empty dataset" check sees operational rows as user data (T3 nuance).
- Proposed resolution: skip the event insert when no enabled rule matches the source (cheap pre-check), or prune events and executions older than the recovery window plus a margin (e.g. 30 days) in startup housekeeping. Add an index on `linked_action_events(occurred_at)` in a new migration if the scan stays.
- Acceptance criteria: row counts are bounded by the retention window. The recovery query uses an index (EXPLAIN QUERY PLAN).
- Required tests: data test, where seeding old events and running housekeeping removes them but keeps those inside the window, and recovery still finds pending recent ones.
- Effort: S · Related: —

### D-05 — Focus Resume has no in-flight guard, and the timer-end notification has no stable identifier (duplicate/orphan "Focus complete" on native)

- Category: reliability
- Severity: Low · Target: T2
- Verification: STATIC-CONFIRMED · Confidence: medium
- Location: `features/pomodoro/PomodoroScreen.tsx:814-839` (`resume` awaits `scheduleTimerEndNotification(remaining, …)` before flipping state); `PomodoroScreen.tsx:1310-1325` (Resume button enabled while paused, `onPress={() => void resume()}`); `lib/notifications.ts` `scheduleTimerEndNotification` (TIME_INTERVAL trigger, no `identifier`, calls `ensureNotificationPermission`, which may show the OS prompt).
- Evidence: a double tap (or a tap while the permission prompt is open) runs `resume` twice. Each schedules its own notification. Only the last `notificationId` is saved in the intent and cancelled later, so the first one fires as an orphan. A rejection inside `resume` is unhandled (`void`).
- Consequence (native only; on web the notification functions return early): a duplicate or stale "Focus complete" notification.
- Proposed resolution: add a `resumingRef` guard like the start claim refs. Schedule with a deterministic identifier (e.g. `pomodoro-timer-end`) so a reschedule replaces the old one. Catch and surface resume errors.
- Acceptance criteria: a rapid double Resume leaves exactly one pending timer notification.
- Required tests: unit/screen test with mocked notifications, where two resume presses produce one schedule call (or an identical identifier).
- Effort: S · Related: D-01.

### D-06 — Web focus completion has no alert (no notification, no sound), and no keep-awake on any platform

- Category: ux
- Severity: Low · Target: T1 (web), T2
- Verification: STATIC-CONFIRMED · Confidence: high
- Location: `lib/notifications.ts` (all functions early-return on web); `lib/rewardFeedback.ts` (tones only for `success`/`milestone` reward tiers, not timer end); no `expo-keep-awake` / Wake Lock usage in `features/pomodoro/`.
- Evidence: on the shipping T1 PWA, a focus session that ends in a background tab is only logged once the tab ticks again. The user gets no audible or visual cue. On a phone the screen can sleep mid-session. `BackgroundWarning` tells the user to keep the tab open, but the timer still cannot alert.
- Proposed resolution (product decision): play a short end-of-session tone (respecting the existing sound preference), optionally change `document.title` and use the Web Notifications API when granted. Add optional keep-awake while running (`expo-keep-awake` on native, Screen Wake Lock on web).
- Acceptance criteria: with sound enabled, a completed focus session on web produces an audible cue. Keep-awake is active only while a session runs.
- Required tests: unit tests for the completion handler invoking the feedback hook; manual or runtime check on device.
- Effort: S–M · Related: —

### D-07 — Timer tick drops fractional seconds and freezes on a backward clock jump

- Category: correctness
- Severity: Low · Target: T1, T2
- Verification: STATIC-CONFIRMED · Confidence: medium
- Location: `features/pomodoro/PomodoroScreen.tsx:512-546` (`deltaSeconds = Math.round((now - lastTickTime.current)/1000); if (deltaSeconds < 1) return; lastTickTime.current = now;`).
- Evidence: the baseline is reset to `now` rather than advanced by `deltaSeconds*1000`, so each tick drops or adds up to ±0.5 s of rounding residue. A wall-clock step backwards (NTP/manual/timezone fix) makes the delta negative and the timer stops until the clock catches up. The durable deadline (`runningDeadlineIso`) exists but the live display does not derive from it.
- Consequence: small drift over long sessions and throttled background tabs. A rare freeze after a clock change.
- Proposed resolution: derive `remaining = ceil((deadlineMs - Date.now())/1000)` each tick from the stored deadline (and use `performance.now()`-based monotonic deltas where available).
- Acceptance criteria: with a fake clock including irregular tick intervals, remaining time matches deadline − now within 1 s, and a backward jump does not freeze the countdown.
- Required tests: unit test on a pure tick helper with jittered intervals and a negative jump.
- Effort: S · Related: D-01.

### D-08 — Reminder "Mark complete" adds one unit for quantitative habits; a second same-day Snooze silently does nothing

- Category: ux
- Severity: Low · Target: T2
- Verification: STATIC-CONFIRMED · Confidence: high (behaviour intended by execplan; UX gap only)
- Location: `features/habits/habitReminderActions.ts` (snooze claim keyed per habit-day → `'duplicate'`); `habits.data.ts:315-537` (`completeHabitFromNotification` +1); `lib/notifications.ts` (action title "Mark complete").
- Evidence: for a target-5 habit, "Mark complete" moves 2/5 → 3/5. A second Snooze on the same day returns `'duplicate'` with no feedback. Both match `openspec/specs/habit-reminders/spec.md` ("mark one legitimate completion, or snooze once") and the tests, so the behaviour is by design.
- Proposed resolution: label the action "Log one" (or "+1") for quantitative habits, and hide/disable Snooze once used, or post a short "Already snoozed today" notification.
- Acceptance criteria: the action label matches the effect for target > 1.
- Required tests: unit test on the category/action builder per habit type.
- Effort: S · Related: —

### D-09 — Unlabeled icon/text Pressables: Focus BackgroundWarning dismiss and linked-action "Remove"

- Category: accessibility
- Severity: Low · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: high
- Location: `features/pomodoro/BackgroundWarning.tsx` (`<Pressable onPress={onDismiss} hitSlop={8}><Text>✕</Text></Pressable>`); `core/linked-actions/LinkedActionsEditorSection.tsx:115,242` (Remove Pressables without `accessibilityRole`/label naming the rule); `LinkedActionTargetPickerModal.tsx:251` (candidate Pressables have no `accessibilityRole="radio"`/`accessibilityState={{selected}}`).
- Evidence: the screen reader announces "✕" with no role. Remove buttons are announced as plain text, and multiple "Remove" items are indistinguishable. The picker's selection state is conveyed only by colour.
- Proposed resolution: add `accessibilityRole="button"` and `accessibilityLabel="Dismiss background warning"` with a 44×44 target. Label Remove as "Remove linked rule <summary>". Give candidates `accessibilityRole="radio"` + `accessibilityState={{ selected }}`.
- Acceptance criteria: an axe/RN a11y snapshot shows a role and name on each control, and selection is exposed.
- Required tests: Playwright accessibility-tree assertions (role/name) on Focus and the linked-action editor.
- Effort: S · Related: —

### D-10 — Pomodoro streak breaks on an empty today, unlike the app-wide streak engine's today-grace

- Category: correctness / ux
- Severity: Low · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: medium-high
- Location: `features/pomodoro/pomodoro.domain.ts:219-227` (`computePomodoroStreakFromHeatmapDays` breaks when today has 0); compare `features/habits/habitStreak.domain.ts` `computeStreakRun` (today grace).
- Evidence: a user with 10 consecutive focus days opens Focus in the morning before a session and sees streak 0. Habits (and gamification streaks) show the run still alive until the day ends.
- Proposed resolution: reuse `computeStreakRun` or apply the same today grace.
- Acceptance criteria: with days D-10…D-1 active and today empty, the Focus streak is 10.
- Required tests: unit test on the streak helper.
- Effort: S · Related: —

### D-11 — Workout-day and timer reminders request OS notification permission implicitly

- Category: ux / privacy-adjacent
- Severity: Low · Target: T2
- Verification: STATIC-CONFIRMED · Confidence: medium
- Location: `core/notifications/workoutReminderScheduler.ts` (reconcile on foreground → `scheduleWorkoutDayReminderNotification` → `ensureNotificationPermission`); `lib/notifications.ts` `scheduleTimerEndNotification` / todo / daily-plan / weekly-review schedulers.
- Evidence: `ensureNotificationPermission` requests permission when undetermined. Starting a focus session or a foreground workout reminder reconcile can therefore pop the OS prompt without an explanatory pre-prompt. On iOS a denial there is sticky, while habit reminders handle permission explicitly (permission ≠ granted → cancel all, no request).
- Proposed resolution: separate "check" from "request". Request only from an explicit user action with a rationale screen. Schedulers should check and no-op when permission is not granted.
- Acceptance criteria: no OS permission prompt appears from a background reconcile or a focus start before the user has opted in.
- Required tests: unit test with mocked permission status `undetermined` → reconcile schedules nothing and does not call `requestPermissionsAsync`.
- Effort: S · Related: store review readiness (T2).

## Checked and found sound

- **Habit increment atomicity / rapid taps:** single `INSERT … ON CONFLICT(habit_id,date_key) DO UPDATE SET count=count+1 RETURNING` inside `runBackupMutation` under the FIFO writer; the actionability gate (`isHabitActionableOn`) runs inside the same lock. Concurrent taps serialize, with no lost update or duplicate row (UNIQUE constraint).
- **Decrement / hard-delete exception:** `UPDATE … WHERE count>0` then `DELETE WHERE count=0` with an `operation:'delete'` outbox intent in the same transaction; matches invariant 7.
- **#315 / #319 / #323:** the UI applies the count returned by the committed transaction (not an optimistic guess) and releases the binary guard at commit; the following `refresh()` reconciles through `useGuardedAsyncRefresh` (stale results are dropped). For UI-originated writes the shown count equals the DB. Remaining divergence comes only from non-UI writers (D-02).
- **Rule history effective dating:** `upsertHabitRule` drops no-op rules; an edit's effective date is clamped to ≥ the first rule; targets/schedules are resolved per date key; lifecycle intervals mask paused/archived days.
- **Streak / DST / midnight:** all day math uses local `toDateKey`, with day stepping via `setDate(±1)` (DST-safe). `useActiveForegroundRefresh(..., dayGeneration)` re-renders on day rollover. `computeStreakRun` is O(days) with a 4000-day cap.
- **Archive/restore/delete:** soft delete plus rule tombstones; lifecycle transitions are synced; the legacy AsyncStorage lifecycle import is idempotent and retries on failure.
- **Habit reminders:** deterministic ids `habit-reminder:{habitId}:{dateKey}`, a 14-day window, diff-based reschedule (title/data/fire time), cancel-all when permission ≠ granted; reconcile after edit/delete/lifecycle/restore/import (`backupRestore.ts:1009-1016`, `portableImport.ts:464`). Direct `reconcile()` calls in `HabitReminderHost` that bypass the coalescer are benign (deterministic ids, inventory read first).
- **Notification action idempotency:** `processed_notification_actions` claim via `INSERT OR IGNORE` inside the same transaction as the completion; 35-day prune; response queue serialized with fingerprint dedupe (AUD-SH17-A); `completeHabitFromNotification` requires today/active/scheduled/count<target.
- **Web inertness:** all `lib/notifications.ts` entry points return early on web; `expoNotifications.web.ts` shim; NotificationResponseHost is native-only.
- **Linked actions cycles:** no effect emits a source event (`linkedActions.effects.ts`), so chains are depth 1. A chain-guard unique index and `UNIQUE(rule_id, source_event_id)` prevent replays; a 5-minute claim lease; stable-source guards (habit.increment produced-row per source day); `ensure_daily_target` uses `MAX(count, desired)` (idempotent).
- **Failure isolation (executor):** effect execution is in try/catch per rule, so one rule's failure doesn't block others; the startup recovery sweep (7 days) retries pending ones.
- **Invariants in scope:** IDs via `createId` (`hcmp`, `pom`, `ppre`); every recoverable write goes through `runBackupMutation`/`runSyncedMutation`; events/executions/processed actions stay local only as documented; no direct DB access in screens.
- **Pomodoro start/complete:** start claim refs prevent double start; the command bridge refuses while running/paused/starting; inserts dedupe by id/started_at; the pending-log retry queue (max 3) covers a failed completion insert; preset read-modify-writes are serialized in one turn (`runPomodoroPresetStateTurn`); the preset manager validates bounds and reports save failures.
- **Performance:** habit strip/derivations parse rule history once per data change; trends grid and pomodoro history are built only when opened; `idx_habit_completions_date_key` and `idx_pomodoro_sessions_started_at` exist (migration 24).

## Doc/code drift noticed

- `docs/product-notes/pomodoro-resume-after-reload.md`: says "Nothing about a running session is persisted… A reload … yields a clean idle state." This is stale: a durable `pomodoro.active_timer` intent exists and is reconciled (complete-unlogged / interrupted). `docs/HANDOFF.md` L197-201 is accurate.
- `docs/linked-actions-readiness.md` references `HabitCircle` onPress/onLongPress, a component that no longer exists (replaced by `HabitCheckInRow`).
- `CLAUDE.md` says schema version 25 / next 26; `AGENTS.md` and code are at 27 (next 28).
- `CLAUDE.md` invariant 7 says habit_completions do "SELECT existing → INSERT or UPDATE". Code uses an atomic upsert (`ON CONFLICT … DO UPDATE`), which is equivalent in effect.

## Open questions / needs runtime verification

- iOS caps pending local notifications at 64. Habit (14 days × N habits) + workout (14) + todo reminders can exceed it, and iOS silently drops the overflow. Needs a device check with ≥5 reminder-enabled habits (T2).
- Android 12+/14: are DATE-trigger reminders exact without `SCHEDULE_EXACT_ALARM`/`USE_EXACT_ALARM`? Inspect the merged manifest of the preview APK and measure delivery skew.
- Web `withTransactionAsync` (not exclusive) may let concurrent reads see uncommitted rows mid-transaction (agent A's domain). That could briefly show a pre-commit count on the habits refresh.
- Does gamification housekeeping/reconcile award XP for sessions logged by D-01 recovery or by the pending-log retry (neither calls `recordAction`)? `gamification.data.ts` counts focus sessions from the table for badges, but per-action XP may be missing. Needs a runtime check.
- D-01 timing: confirm on device that the native timer-end notification fires after a kill (expected yes, since it is OS-scheduled) and observe the Today CTA after a cold start with a stale intent.
