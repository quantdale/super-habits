# Agent E findings — Workout (Gym V2), Calories, Health feature domains

Repo `D:\Documents\tryPython\superhabits` @ `6b85786b` (main). Read-only static audit; nothing was run.

## Coverage

- Read fully:
  - Workout: `features/workout/workout.data.ts` (3352), `workout.domain.ts` (1501), `WorkoutGymPanels.tsx`, `WorkoutHistoryDetail.tsx`, `workoutTimerTick.ts`, `workoutSessionView.ts`, `DraftNumberField.tsx`, `DraftTextField.tsx`, `workoutWriteFailure.ts`.
  - Calories: `features/calories/calories.data.ts` (876), `calories.domain.ts`, `CaloriesScreen.tsx` (1137), `QuickAddKcal.tsx`.
  - Health: `features/health/health.domain.ts`.
  - Shared helpers: `lib/numericInput.ts`, `core/ui/stepperInput.ts`, `lib/validation.ts` (calorie and workout validators), `lib/id.ts`.
  - Backup contract: `core/backup/backupValidators.ts` (workout, body-weight and calorie rules).
  - Plan for #279: `.agent/execplans/cx-workout-audit.md`.
- Read in large part:
  - `WorkoutSessionScreen.tsx` (2124): lines 1–2124 read, apart from some render helpers that I skimmed.
  - `WorkoutScreen.tsx` (2063): read 1–140 and 440–1740, which includes the week editor, day sheet and reschedule modals. The tail render from 1740 was skimmed.
  - `RoutineDetailScreen.tsx` (1367): read 1–1040, covering the builder queue, the #322 change and the field commits.
- Skimmed (grep / targeted reads):
  - Workout: `RoutineExerciseCard.tsx` (placeholder and commit paths).
  - Health: `HealthScreen.tsx` (load path and refresh only).
  - Calories charts: `DailyCalorieChart.tsx` (read the render), `MacroTrendChart.tsx` (window options), `CaloriesHistorySection.tsx` (props).
  - Calories modals: `CalorieGoalModal.tsx` and `MacroTargetsModal.tsx` (validation paths), plus `lib/validation.ts` `validateCalorieGoal`.
  - `CustomExerciseManager.tsx`: imports and the archive confirm/update path only.
  - DB indexes: the relevant blocks of `core/db/client.ts`.
  - Fixes: `git show` for #279, #283 (e20430b8, gamification side), #286 (87021afd), #317 (f0f6d1f0, test-only), #322 (fe16266d) and #324 (93636e2d).
  - Tests: `tests/workout.pr.test.ts`, to confirm intended PR behaviour.
- Not read:
  - `exerciseCatalog.ts`, `workoutLanding*.ts`, the `WeeklyVolumeChart.tsx` body, `health.visual.ts`, `SavedMealSearchModal.tsx`, `DiaryDayNavigator.tsx`, `MealGroupedDayLog.tsx`, `SavedMealChips.tsx`, `CaloriesDiaryView.tsx`, `CaloriesFormView.tsx` and `CaloriesEntryFields.tsx` were only line-counted or grepped. They are presentational or catalog data, and time ran short.
  - Pure presentational visual files (`*.visual.ts`) beyond contrast-irrelevant logic.

## Findings

### E-01 — The training weight unit is implicit and unlabeled, so lb lifters' sets are stored as kg, and mixed-unit history is shown without units

- Category: data-integrity
- Severity: Medium · Target: T1, T2
- Verification: STATIC-CONFIRMED · Confidence: high
- Location:
  - `features/workout/WorkoutSessionScreen.tsx:317,333` (weightUnit seeding) and the weight input label (around line 1574, "Weight");
  - `features/workout/WorkoutScreen.tsx:1061` (`displayWeightUnit = resolveWeightUnit(workoutPreferences?.goalWeight?.unit)`);
  - `features/workout/WorkoutGymPanels.tsx` `formatRecord` / `formatPerformanceLine`;
  - `features/workout/WorkoutHistoryDetail.tsx` `formatSetLine`;
  - `RoutineDetailScreen.tsx:791` and `RoutineExerciseCard.tsx:288` (`placeholder="Load + (kg)"`).
- Evidence:
  - `if (!resume?.weightUnit) setWeightUnit(preferences.goalWeight?.unit ?? 'kg');`. The only source of the training unit is the unit of the optional body-weight _goal_. There is no training-unit preference.
  - `collectSessionSetRecords` / `buildSessionLogExercises` stamp that unit on every non-null weight. Someone who lifts in lb and never sets a goal weight gets every set stored as `weight_unit='kg'`.
  - The session weight field is labeled only "Weight". The unit appears only in the small "target X kg" text and in rows already recorded.
  - Routine target loads (`target_load`) and `progression_increment` are unitless numbers. The editor hint hard-codes "(kg)", yet the session renders them as `target ${targetLoad} ${weightUnit}`. A goal set in lb therefore reinterprets "100 (kg)" as 100 lb.
  - Display side:
    - `formatRecord` prints `top ${bestTopSetWeight}`, which is normalised to the display unit and left unrounded (e.g. `top 45.359237`);
    - next to it, `best reps X @ ${bestRepSet.weight}` is in the set's _original_ unit;
    - history `w × r` lines and the volume totals carry no unit at all.
- Current behaviour: the unit is chosen silently from an unrelated setting. Weights are written in the wrong unit when that setting is absent or changes, and records mix units without labels.
- Expected behaviour: an explicit training-unit preference (falling back to locale), the unit visible on every weight input and weight display, and display values rounded consistently.
- Root cause: Gym V2 reused `workout_preferences.goalWeight.unit` as the training unit. A grep outside `features/workout` finds no other unit control: `goalWeight` in `core/backup/backupSettings.ts` is the only persisted unit. Routine prescriptions were never unit-stamped.
- Consequence: wrong numbers in progress, PR and 1RM history for any lb user who has not set a goal weight in lb. PR comparisons convert "kg" to display units, so a 225 lb bench stored as 225 kg reads as about 496 lb after the goal unit is later set to lb. This is corrupt training history, carried into backups, and it cannot be repaired after the fact.
- Proposed resolution:
  - Add `trainingWeightUnit` to `WorkoutPreferences` (an app_meta recoverable setting), defaulting to the goal unit or else locale.
  - Seed `weightUnit` from it in `WorkoutSessionScreen` and show the unit in the input label ("Weight (lb)").
  - Replace the hard-coded "(kg)" placeholders with the preference.
  - In `formatRecord`, convert `bestRepSet.weight` to the display unit and round, and append the unit to every weight string, including history and volume.
  - Optionally stamp a unit on `routine_exercise_sets.target_load` in a new migration block.
- Acceptance criteria:
  - With no goal weight and the preference set to lb, a logged set stores `weight_unit='lb'`.
  - Every weight display shows its unit, rounded to at most 1 decimal.
  - The builder placeholder follows the preference.
- Required tests:
  - Domain: `formatRecord`-style formatter output with mixed-unit inputs.
  - E2E: an lb preference, then a set is logged, and history shows "lb".
  - Unit: the preference read/write and its backup round trip.
- Effort: M · Related: E-02, #286 (stores the draft unit but not a preference)

### E-02 — Comma decimal separators are silently stripped, inflating workout and body-weight values by 10× or more

- Category: data-integrity
- Severity: Medium · Target: T1, T2
- Verification: STATIC-CONFIRMED (sanitizer behaviour) / INFERENCE (that comma-locale mobile keyboards produce `,` in these fields) · Confidence: high
- Already recorded?: no. `docs/audit/*`, `known-gaps.md` and `HANDOFF.md` have no record. The "en-US" comment was added in 2027000f (shared input primitives) as an implementation note, not a recorded product decision.
- Location:
  - `lib/numericInput.ts:17-21,39` (`DECIMAL_ALLOWED_PATTERN = /[^0-9.]/g`);
  - users in my scope: `WorkoutSessionScreen.tsx` weight / distance / pace inputs (`sanitizeNumericInput(t, { allowDecimal: true })`) and the `WorkoutScreen.tsx` body-weight modal (around lines 1580–1708).
- Evidence:
  - The sanitizer removes every character outside `[0-9.]`, so `"62,5"` becomes `"625"` and `"80,5"` becomes `"805"`.
  - Body weight accepts anything in (0, 1000], so 805 is saved.
  - Session weight has no upper bound, so 625 kg is saved and becomes a "PR".
  - The file's own comment says "Locale note: the app is en-US; the decimal point is the only accepted decimal separator". However, iOS and Android `decimal-pad` keyboards in comma locales (de, fr, es, pt-BR, id and others) show only `,`, so the user types exactly this.
  - Behaviour is inconsistent elsewhere:
    - integer steppers (`core/ui/stepperInput.ts`) _truncate_ at `,`;
    - the routine builder does `Number("62,5")`, which gives NaN and is rejected with an error;
    - Calories macros produce a misleading "must be 0 or greater".
- Current behaviour: a silent change of magnitude on the most common decimal inputs (load, body weight, distance).
- Expected behaviour: treat a single `,` as the decimal separator (or reject it visibly). Never drop it silently.
- Root cause: the character-class strip in `sanitizeNumericInput` treats `,` as noise.
- Consequence: any comma-locale user, a large share of non-US users and especially on mobile web, records body weight and lifts 10× too high. This pollutes PRs, trends, progression suggestions and backups. Nothing visibly goes wrong, so it is not noticed until later.
- Proposed resolution:
  - In `sanitizeNumericInput` with `allowDecimal`, map the first `,` to `.` before stripping, and keep at most one separator.
  - Apply the same in `parseNumericInput`.
  - Align `sanitizeStepperInput`, which should keep its truncation for integers.
  - Ownership of the helper overlaps with the shared-lib auditor. The effect is in this scope.
- Acceptance criteria: `sanitizeNumericInput("62,5",{allowDecimal:true}) === "62.5"`, and body weight "80,5" saves 80.5.
- Required tests: unit tests for `lib/numericInput.ts` (comma, multiple separators, leading comma); E2E typing "80,5" into body weight.
- Effort: S · Related: E-01, C04 class (writer accepts a value the user did not mean)

### E-03 — The guided-session timer counts ticks instead of using wall-clock time, so rest and work countdowns stall when the PWA is backgrounded or the screen locks

- Category: reliability
- Severity: Medium · Target: T1 (web PWA), T2
- Verification: INFERENCE (code is static-confirmed; the size of the throttling is browser and OS dependent) · Confidence: medium-high
- Location: `features/workout/workoutTimerTick.ts:104-110` (`tickCountdown`); `WorkoutSessionScreen.tsx:897-943` (setInterval loop) and `:1117` (`activeDurationSeconds: elapsedSecondsRef.current` for resumed sessions).
- Evidence:
  - `deps.remaining.current = prev - 1` runs once per `setInterval` callback.
  - Nothing anchors the countdown to `Date.now()`, and nothing resyncs on `visibilitychange` / `AppState`.
  - Browsers throttle background timers (Chrome to at most 1/min after 5 min hidden; iOS Safari suspends hidden PWAs entirely).
  - A user who locks the phone during a 2:00 rest comes back to a countdown that has barely moved, or has frozen.
  - `elapsedSeconds` is also tick-counted. Resumed sessions log `activeDurationSeconds` from it, so the logged duration is short.
  - On native, the rest notification (scheduled by wall clock) fires while the in-app countdown still shows time remaining.
  - Keep-awake helps only while the screen is on.
- Current behaviour: the timer is wrong after any background period. Rest "ends" late, and resumed-session duration is undercounted.
- Expected behaviour: the phase end is stored as an absolute timestamp, `remaining = ceil((phaseEndsAt - now)/1000)` on each tick, and it is recomputed immediately on visibility/AppState resume. Elapsed time is derived from the wall clock minus paused spans.
- Root cause: the decrement-per-tick design in `tickCountdown`.
- Consequence: the core gym use case (phone locked between sets) shows the wrong rest time. Users over-rest or lose trust in the timer, and duration stats are skewed.
- Proposed resolution:
  - Keep `phaseEndsAtMs` in a ref (persisted in the draft).
  - Make `tickCountdown` compute from `Date.now()`, advancing through several phases if more than one expired while hidden. Strength sets keep 'pause-at-zero'.
  - Add a `visibilitychange` / `AppState` listener that forces a tick.
  - Derive elapsed time the same way.
- Acceptance criteria: with the tab hidden for 90 s during a 120 s rest, the countdown shows about 30 s within 1 s of becoming visible.
- Required tests:
  - Unit test of `tickCountdown` with an injected clock jump.
  - Playwright: emulate a hidden page with a faked clock, then assert remaining time.
- Effort: M · Related: NEEDS-RUNTIME confirmation on iOS Safari standalone. Precedent: `docs/audit/DEEP_AUDIT_2026-07-12.md:319` recorded the same throttled-tab drift for Pomodoro; the Workout timer is not recorded. The HANDOFF Pomodoro resume note is a separate product decision.

### E-04 — Personal records and training totals are computed from at most the latest 5,000 set rows, and progression from the latest 500

- Category: correctness, performance
- Severity: Medium · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: high
- Location:
  - `workout.data.ts:2597` (`listWorkoutPerformanceRows(limit = 5_000)`) and `:1580` (`LIMIT 500` in `listRecentLoggedSets`) and `:1601-1626` (`listRecentWorkoutSetOutcomes(limit = 500)`, clamped to 2000);
  - `WorkoutScreen.tsx:615,1064,1085` (`computePersonalRecords` / `computeTrainingTotals` over those rows);
  - `workout.data.ts:1637` (`listLoggedSetsForExerciseNames`, which is _unbounded_).
- Evidence:
  - The landing "Progress" records are labeled as all-time bests but derive from the newest 5,000 sets. At about 20 sets per session × 4 sessions a week, that is roughly 15 months, after which older PRs silently vanish.
  - `computeTrainingTotals` joins the 364-day logs to the same capped rows, so heavy users see undercounted totals.
  - Progression recommendations and entry prefill use the newest 500 sets overall, not per exercise. An exercise trained monthly falls outside the window and gets "insufficient history".
  - The finish-time PR query (`listLoggedSetsForExerciseNames`) has no LIMIT. Its cost grows with history on every finish.
  - The 14-read landing refresh runs on every tab activation.
  - There is no index on `workout_session_exercises(log_id)` or `(exercise_name)`.
- Current behaviour: the analytics are correct only for small histories. Their costs scale with history.
- Expected behaviour: per-exercise aggregate queries (MAX by exercise name / catalog id in SQL), per-exercise LIMITs for progression, and indexes to support them.
- Root cause: in-memory aggregation over a fixed global cap.
- Consequence: long-term users, the most engaged ones, see all-time PRs disappear from the landing Progress panel and see undercounted totals. The finish-time and live PR celebrations are _not_ affected: they use the unbounded per-exercise `listLoggedSetsForExerciseNames`, which is correct but costs more as history grows.
- Proposed resolution:
  - Add a `listExerciseBests()` SQL aggregate.
  - Window progression input per exercise (`ROW_NUMBER() OVER (PARTITION BY exercise ...) <= N`).
  - Add `CREATE INDEX` on `workout_session_exercises(log_id)` and `(exercise_name)` in a v28 migration block.
  - Gate the heavy reads on `historyOpen`.
- Acceptance criteria: with a seeded 20k-set history, the oldest PR still shows. Landing refresh p95 stays within the existing perf budget.
- Required tests: integration test with a large seeded dataset asserting the oldest PR survives; a perf lane addition.
- Effort: M · Related: known-gaps perf lanes (they cover "three-months-in" data, not multi-year)

### E-05 — A malformed draft or pending-save record blanks the whole Workout landing with no recovery path

- Category: reliability
- Severity: Low (low likelihood, high impact) · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: high
- Location:
  - `workout.data.ts:1986-1998` (`readWorkoutSessionDraft` throws) and `:2157,2191` (pending save);
  - `WorkoutScreen.tsx:577-650` (single `Promise.all`);
  - `lib/useForegroundRefresh.ts:39` (`void onRefresh()`).
- Evidence:
  - `if (!draft) throw new Error('The workout draft could not be read.')` fails closed by design. `JSON.parse` can also throw.
  - The landing's `Promise.all([... getWorkoutSessionDraft(), getWorkoutPendingSave(), ...])` rejects as a whole. The rejection is unhandled, so no state is set: routines, plan and history never render.
  - "Discard draft" needs the `draft` state, so the user has no way out.
  - Starting a routine hits the same throw inside `prepareWorkoutSessionStart`, and the error is shown through `Alert.alert`, which is a no-op on web (the file's own comment at line 567 says so).
  - A malformed record can come from an older or newer build writing a different draft shape, or from manual storage damage.
- Expected behaviour:
  - Load the draft and pending save with an individual catch.
  - Surface a "This in-progress workout can't be read — discard it?" card that calls a data-level `clearCorruptWorkoutSessionDraft()`.
  - Keep the rest of the landing working.
- Consequence: the Workout section is unusable until the user wipes the app's site data, which destroys all local data in T1.
- Proposed resolution: wrap the two reads with `Promise.allSettled` or a per-read catch, add an explicit corrupt-record state and discard action, and replace `Alert.alert` in `startRoutineById` with inline error state.
- Acceptance criteria: with garbage in app_meta `workout.active_session_draft`, the landing renders, offers a discard, and discarding restores normal start.
- Required tests: unit test of the landing loader with a throwing draft read; E2E seeding a malformed draft.
- Effort: S · Related: E-08 (Alert.alert on web)

### E-06 — PR detection and the progression and trend maths have semantic gaps

- Category: correctness
- Severity: Low · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: high
- Location: `workout.domain.ts:320` (`E1RM_MAX_REPS = 12`), `:502` (`findNewPersonalRecords`), `:1347` (double progression), `:1409` (`computeBodyWeightTrend`); `WorkoutGymPanels.tsx` BodyWeightCard label.
- Evidence:
  1. `findNewPersonalRecords` compares only the estimated 1RM. Callers pass only completed sets with weight > 0 and reps > 0 (`WorkoutSessionScreen.tsx:760,1083-1086`), so timed and cardio sets never reach it. However:
     - `estimate1RM` returns 0 above 12 reps. Once an exercise has any history, a weighted set above 12 reps can never be a PR, even a heavier one (for example 15 reps at a new top weight);
     - first-time exercises are always flagged, which is documented and tested (`tests/workout.pr.test.ts:103-110`), so that part is intended;
     - duration, distance and top-weight bests are never detected, although `computePersonalRecords` computes them for the Progress panel.
  2. Double progression, not-at-ceiling branch (`workout.domain.ts:1347-1348`): `const nextMin = Math.min(maxReps, minReps + 1); const nextMax = Math.min(maxReps, maxReps + 1);`, so `nextMax` is always `maxReps`. Each success narrows the target range (8–12 → 9–12 → … → 12–12) instead of asking for more reps inside a fixed range.
  3. The body-weight trend "since first entry" uses the oldest of the latest 90 entries (`listBodyWeightEntries(limit = 90)`), not the first entry ever.
- Consequence: high-rep and endurance progress never earns a PR; a progression suggestion that does not match the standard double-progression scheme; a misleading trend label after 90 weigh-ins.
- Proposed resolution:
  - Fall back to a top-weight comparison when the 1RM is 0 (reps above 12), and add duration/distance PRs as a follow-up.
  - Confirm the intended double-progression semantics with the owner.
  - Relabel the trend "over last N entries", or query the first entry.
- Acceptance criteria: a 15-rep set at a new top weight is flagged. The trend label matches the data window.
- Required tests: a domain test for a high-rep PR and a double-progression range test.
- Effort: S · Related: E-04

### E-07 — The session-set writer does not validate values at the data layer, unlike the routine writers

- Category: data-integrity
- Severity: Low · Target: T1
- Verification: STATIC-CONFIRMED (gap) / INFERENCE (not reachable through the current UI) · Confidence: medium
- Location: `workout.data.ts:1079-1261` (`logWorkoutSession`), compared with `lib/validation.ts` `assertSetPrescriptionWrite` / `assertExerciseProgressionWrite`; restore rules in `core/backup/backupValidators.ts` (weight finite ≥0, reps/duration integer ≥0).
- Evidence:
  - Session-set weight, reps, duration, distance, pace and effort are inserted as given.
  - The rule that a writer must not accept what restore rejects (the C04 / A13 class fixed for routines) is not applied here.
  - Today the UI sanitisers (integer steppers, `[0-9.]` strip) keep values in range. The draft is normalised on read, but a future input path, a draft-shape change or a Command Center action could write a NaN or fractional rep that then makes the whole backup file unrestorable (one rejected row rejects the file).
- Proposed resolution: add `assertSessionSetWrite()` in `lib/validation.ts` that mirrors the backup validator, and call it in `logWorkoutSession` before insert.
- Acceptance criteria: `logWorkoutSession` with `reps: 2.5` or `weight: NaN` throws and writes nothing.
- Required tests: data-layer unit or integration test for the rejection; a backup round trip of a logged session.
- Effort: S · Related: C04 / A13 remediation records in `docs/audit/REPOSITORY_REMEDIATION_2026-11-14.md`

### E-08 — Workout UX and accessibility issues: silent web alerts, history rows that lose the routine name, raw ISO timestamps in accessibility labels

- Category: ux, accessibility
- Severity: Low · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: high
- Location:
  - `WorkoutScreen.tsx:742,777,792,871,1554` (`Alert.alert`; `static alert() {}` in react-native-web);
  - `:1284-1289` (recent-session row);
  - `WorkoutGymPanels.tsx` (body-weight Edit/Delete labels).
- Evidence:
  1. `Alert.alert` is a no-op on web, and these paths use it: "Move workout" with an invalid date (`:1554`), so pressing it does nothing visible; "No exercises" on start (`:777`); start failures (`:742,792,871`). The file's own comment at `:567` acknowledges the no-op, and the reschedule modal already has a `ValidationError` slot (`rescheduleError`) that is unused for this path.
  2. The recent sessions list renders `routine?.name ?? 'Workout'` from live routines only. It ignores the `log.routine_name` snapshot that `WorkoutHistoryDetail` already prefers, so every session of a deleted or renamed routine reads "Workout" or shows the new name.
  3. `accessibilityLabel={`Open session from ${log.completed_at}`}` and the body-weight Edit/Delete labels read raw ISO timestamps (e.g. "2026-12-05T18:22:04.118Z") to screen readers.
- Proposed resolution: set `rescheduleError` / an inline error state instead of `Alert.alert`; use `log.routine_name ?? routine?.name`; format dates with the existing display formatter for labels.
- Acceptance criteria: on web, an invalid reschedule date shows inline text; a deleted routine's history rows keep its name; labels read as a human date.
- Required tests: E2E for the reschedule validation on web; component or domain test for the label formatter.
- Effort: S · Related: E-05

### E-09 — Quick-add kcal presets: a second tap during an in-flight commit is still dropped silently (residual from #324)

- Category: ux
- Severity: Low · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: medium
- Location: `features/calories/QuickAddKcal.tsx` (shared `createSubmitGuard` for presets and manual Add); `CaloriesScreen.tsx` `handleQuickAddKcal`.
- Evidence: #324 made the handler resolve after the commit and refresh without blocking, which narrows the window, but the guard still swallows a second preset press during the commit. No pending or disabled visual state tells the user the tap was ignored. Someone who taps "+100" twice quickly expects 200 and gets 100.
- Proposed resolution: either queue preset presses (each its own entry) or show a pressed/disabled state while the guard is held.
- Acceptance criteria: two rapid preset taps produce either two entries or a visible disabled state on the second tap.
- Required tests: component or E2E double-tap test.
- Effort: S · Related: #324

### E-10 — Maintainability: very large workout modules and duplicated logic

- Category: maintainability
- Severity: Info · Target: T1, T2
- Verification: STATIC-CONFIRMED · Confidence: high
- Location / evidence:
  - Line counts: `workout.data.ts` 3352, `WorkoutSessionScreen.tsx` 2124, `WorkoutScreen.tsx` 2063, `workout.domain.ts` 1501, `RoutineDetailScreen.tsx` 1367, `CaloriesScreen.tsx` 1137, `calories.data.ts` 876.
  - Duplicated logic:
    - the `supports_external_load` defaulting (`=== undefined ? modality === 'weighted_strength' : === 1`) is repeated in about 6 places (e.g. `RoutineDetailScreen.tsx:414-417`);
    - draft and pending-save map serialisation is duplicated;
    - the volume computation is duplicated between the summary and the saved views;
    - `formatMetricNumber` exists in two files;
    - `parseCustomAreas` is used to parse `aliases`.
  - Dead code: a `void previousRestPhase;` leftover in the session screen.
  - `RoutineDetailScreen` mixes builder, picker, custom-exercise creation and rename in one component with about 30 `useState`s.
- Proposed resolution:
  - Split `workout.data.ts` by aggregate (routines, sessions, plan, body weight, custom exercises, recovery records).
  - Extract the session timer engine into a hook.
  - Centralise `supportsExternalLoad(row)` in `exerciseCatalog.ts`.
  - Do this alongside E-03 and E-04 work rather than as a standalone refactor.
- Effort: L · Related: E-03, E-04

## Checked and found sound

- **Hard-delete triple:**
  - `deleteWorkoutLog` (`workout.data.ts:463-517`) hard-deletes sets, then exercises, then the log inside one `runSyncedMutation`.
  - Each child gets its own delete intent; the log delete goes through the record.
  - Intents and rows commit together.
- **Soft delete:** `deleteRoutine` soft-deletes the routine, its exercises and sets, plan rows and overrides, enqueues each, and replaces linked-action rules, all in one transaction. Every list query filters on `deleted_at IS NULL`.
- **Enqueue on write:** every routine, set, plan, override, body-weight, custom-exercise and calorie writer I read goes through `runBackupMutation` / `runSyncedMutation`. Settings go through `runRecoverableSettingsMutation`. I found no unenqueued recoverable write.
- **Multi-row atomicity:** `duplicateRoutine`, `updateExerciseOrder`, `upsertWeeklyPlanEntry`, `applyScheduleOverride`, `rescheduleWorkoutDate` and `copyCalorieEntriesFromDay` each run in a single transaction.
- **Session save:**
  - `logWorkoutSession` is idempotent on `routine_id + started_at`, and uses the pending `routineSnapshot` so a routine deleted mid-session still saves.
  - `resolveSessionSave` fails closed unless the result is `applied` with a log id.
  - The summary writes the pending save _before_ clearing the draft (AUD-SH04-B ordering).
  - The finish failure path re-persists the pending save with the error.
- **#279:** the late-save completion time, timed duration at expiry, rest extension on resume, rename identity and body-weight restore bound are all present in the code. The leads it left open were closed by #286.
- **#283 (e20430b8):** `workoutRewardDateKey` and the SQL `WORKOUT_REWARD_DAY_FILTER` encode the same rule: the finish day, or the save day when the save lands outside the 7-day window. `workout_logs.created_at` and `completed_at` are both ISO strings from `nowIso()`, so the string range comparisons are valid. The log id stays the award identity. Sound within this scope; the gamification side belongs to another agent.
- **#317 (f0f6d1f0):** test-only. The E2E now polls the XP ledger, which is written fire-and-forget, instead of reading it once, and the expected rows stay exact. Sound, with no product change. It confirms the saved view intentionally does not await the award.
- **#286:** the draft stores `weightUnit` and resume uses it before the preferences. The rest adjustment checkpoints the draft.
- **#322:** the open-time refresh waits on `pendingBuilderMutationsRef`. Cleanup invalidates in-flight refreshes through the snapshot sequencer and clears rows. Combined with `DraftTextField` seeding once per mount, a reopen cannot show a stale snapshot. Sound.
- **Builder write queue:** writes are serialised; a failure is surfaced and then followed by a refresh; Start waits for the queue.
- **IDs:** all workout and calorie IDs come from `createId` with prefixes documented in `lib/id.ts`.
- **Dates:** `toDateKey` is used for `measured_on`, `consumed_on` and schedule keys.
- **Calories maths and writes:**
  - kcal maths: `kcalFromMacros` is P·4 + net carbs·4 + fibre·2 + fat·9, rounded; `resolveEntryKcal` honours an explicit kcal; `updateCalorieEntry` keeps its explicit-kcal fallback inside the transaction.
  - Saved meals: `deleteSavedMeal` hard-deletes and enqueues the remote delete intent in the same transaction, as documented. `upsertSavedMeal` is best-effort after the entry, by design, using `ON CONFLICT(food_name COLLATE NOCASE)`.
  - Date contract: `assertConsumableDateKey` accepts past and today only, and `resolveCalorieSurfaceDay` clamps future selections. Day rollover goes through `dayGeneration`.
  - View mode: the Form/Diary mode persists in AsyncStorage behind `createPreferencePrecedenceGuard`, so a late load cannot override a user tap.
  - Validation: calorie entry validation (name ≤100, macros 0–999, kcal integer 1–9999) matches the backup validator's acceptance range.
- **Health:** `HealthScreen` loads only today's logs, entries and goal, inside a try/catch. `kcalGoalDeltaLabel` reports "over" correctly.
- **Charts:** all series have a fixed size that does not grow with history: the 8-week volume chart, the 7-entry body-weight chart, the 7/30-day macro trend, and the calorie year chart. The year chart (`DailyCalorieChart` via `buildDailyTrend(summary364)`, default 365) always renders 365 animated bars, each with a `topLabelComponent`, inside a horizontal scroll. It is fixed-cost and gated on `historyOpen`, but it is the heaviest chart and worth a perf check on low-end Android (NEEDS-RUNTIME, not a finding).
- **Body weight:** writers enforce (0, 1000], matching the restore bound.

## Doc/code drift noticed

- `CLAUDE.md` invariant 4's prefix list omits `sset`, `cex`, `wplan`, `wover` and `bw`, along with `proj`, `goal`, `dplan`, `wrev`, `link`, `ppre` and `gxp`. `lib/id.ts` holds the authoritative table.
- `CLAUDE.md` says schema version 25 with the next block at `< 26`. The code is at 27 (already noted by the lead).
- `lib/numericInput.ts` says "the app is en-US". Neither the product docs nor the PWA locale handling restrict users to en-US (see E-02).

## Open questions / needs runtime verification

- E-03: measure the drift of the rest countdown after 60 s and 5 min hidden, on Chrome Android (installed PWA) and iOS Safari standalone.
- E-06(2): is the narrowing double-progression range intended product behaviour?
- There is no way to clear a weekly plan day back to "unplanned", or to delete a date override. `workout.data.ts` exports only `upsertWeeklyPlanEntry`, `setWorkoutScheduleOverride` and `rescheduleWorkoutDate` (plus the remote apply functions), and the week editor and day sheet offer only Rest or a routine. Once a day is assigned it can only be switched. An owner decision is needed on whether this is a gap (Low if it is).
- E-01: does the owner want a separate training-unit preference, or a single app-wide unit setting?
