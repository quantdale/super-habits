# Agent C findings — To Do and planning features (todos, quick-capture, daily-plan, goals, projects, weekly-review, planning-hub, progress, activity)

Repo `D:\Documents\tryPython\superhabits`, branch `main` @ `6b85786b`. Static audit only. I ran no tests, builds or runtime checks.

## Coverage

- **Read fully:**
  - `features/todos/`: todos.data.ts, todos.domain.ts, TodosScreen.tsx, TodoQuickCapture.tsx, todoQuickCapture.submit.ts, todoNotificationActions.data.ts
  - `features/quick-capture/`: quickCapture.domain.ts, QuickCaptureOverlay.tsx, recentCaptures.ts, rebuildRecentCapture.ts
  - `features/daily-plan/`: dailyPlan.data.ts, dailyPlan.domain.ts, DailyPlanView.tsx, DailyPlanHistoryView.tsx
  - `features/goals/`: goals.data.ts, GoalDetailView.tsx, GoalListView.tsx
  - `features/projects/`: projects.data.ts, ProjectDetailView.tsx, ProjectListView.tsx
  - `features/weekly-review/`: weeklyReview.data.ts, .domain.ts, .executor.ts, .summary.ts, .types.ts, .applyNextWeek.ts, weeklyReviewScreenGuards.ts, WeeklyReviewScreen.tsx
  - `features/planning-hub/`: GuidedPlanningFlow.tsx, guidedPlanning.model.ts, PlanningHubScreen.tsx, planningHub.briefing.ts
  - `features/progress/progress.data.ts`, `features/activity/activityTimeline.data.ts`
- **Skimmed (grep for handlers, a11y, load/error paths):**
  - `features/todos/`: TodoItem.tsx, TodoBulkBar.tsx, TodoListToolbar.tsx
  - `features/weekly-review/`: ReviewHistoryView.tsx, weeklyReviewReminder.domain.ts
  - `features/planning-hub/TodayBriefingView.tsx`
  - `features/progress/ProgressInsightsView.tsx`, `features/activity/ActivityTimelineView.tsx`
  - goals/projects domain and types files
  - `core/linked-actions/linkedActions.effects.ts`, `linkedActionsTargetProviders.ts`, `lib/editableDraft.ts`, the modal wiring in `app/index.tsx`
- **Not read in depth:**
  - Visual-token and helper modules: captureType.visual.ts, captureType.mode.ts, CaptureTypePicker.tsx, planningHub.visual.ts, PlanningSummaryRow.tsx, PlanningDisclosure.tsx, progress.visual/narrative/summary/domain, activityTimeline.domain/visual, todos/types.ts, TodoEmptyStateScroll.tsx, guidedPlanning.storage.ts, planningWriteError.ts, quickCaptureCalorie.submit.ts. They hold presentation or style logic only, so the risk is low.
  - The domain tests in `tests/`. I used them only to confirm intended behaviour (agent H owns test quality).

## Findings

### C-01 — The guided planning flow saves a stale snapshot over daily-plan edits and turns a completed plan back into "committed"

- **Category:** data-integrity
- **Severity:** High · **Target:** T1, T2
- **Verification:** STATIC-CONFIRMED · **Confidence:** high
- **Location:**
  - `features/planning-hub/GuidedPlanningFlow.tsx:235-294` (load), `:340-371` (`handleSave`)
  - `features/planning-hub/guidedPlanning.model.ts:116-134` (`buildGuidedSaveUpdates`)
  - `features/planning-hub/PlanningHubScreen.tsx` (Today tab)
  - `features/daily-plan/dailyPlan.data.ts:219-229`
- **Evidence:**
  - The Today tab renders `<GuidedPlanningFlow onPlanSaved=…/>` and `<DailyPlanView key={plan-${todayVersion}-${dayGeneration}}/>` one above the other. Only DailyPlanView is keyed. The guided flow never reloads when DailyPlanView saves.
  - The guided flow reads today's plan once, at mount, into `draftNotes`, `draftReflection` and `draftEnergyScore`. It has no inputs for those fields.
  - `buildGuidedSaveUpdates` sends all of those fields back verbatim, plus `topTodoIds` and `status: 'committed'`.
  - `upsertDailyPlanInTx` writes every field that is defined. On `wasCompleted && !willComplete` it runs `completed_at = NULL`.
- **Current behaviour:**
  - The user opens Plan → Today, then writes notes, reflection and energy in DailyPlanView and saves. Marking the plan Completed has the same effect.
  - The user then steps through the guided flow, which stays visible all day until dismissed, and presses Save.
  - The notes, reflection and energy revert to the mount-time values. The top priorities edited in DailyPlanView are replaced. The plan's status drops from `completed` to `committed` and `completed_at` is cleared, so the Activity Timeline "plan completed" event disappears.
  - `onPlanSaved` then remounts DailyPlanView, which shows the reverted data. Nothing tells the user.
- **Expected behaviour:** The guided flow writes only the fields it edits (`intention`, `focusTargetMinutes`, `topTodoIds`). It never downgrades a `completed` plan.
- **Root cause:**
  - Two editors for the same row on one screen, with a pass-through of a stale snapshot instead of a partial update.
  - `status` is forced unconditionally.
- **Consequence:** Typed reflection or notes are lost without notice, and the plan's completion fact is undone. The risky order (full editor first, then the guided flow) is natural, because the two editors sit one above the other.
- **Proposed resolution:**
  1. Make `buildGuidedSaveUpdates` return only `{intention, focusTargetMinutes, topTodoIds}`.
  2. Leave out `notes`, `reflection` and `energyScore`. `upsertDailyPlanInTx` already skips `undefined` fields.
  3. Set `status: 'committed'` only when the existing status is `draft`. Alternatively, resolve the status in the transaction ("committed unless completed").
  4. Also key `GuidedPlanningFlow` on `todayVersion`, or bump a version from DailyPlanView saves, so its selection reloads.
- **Acceptance criteria:**
  - After a DailyPlanView save of notes/reflection/energy, a guided Save leaves those columns unchanged.
  - A guided Save on a completed plan keeps `status = 'completed'` and its `completed_at`.
- **Required tests:**
  - Unit test for `buildGuidedSaveUpdates`: no notes/reflection/energy keys, no forced status.
  - Integration test: a completed plan plus a guided save keeps `completed_at`.
  - E2E test of the editor-then-guided sequence.
- **Effort:** S · **Related:** C-04

### C-02 — Each daily recurring occurrence counts as a separate task in goal/project rollups, linked lists and weekly-review candidates (#289 is incomplete)

- **Category:** correctness
- **Severity:** Medium · **Target:** T1, T2
- **Verification:** STATIC-CONFIRMED · **Confidence:** high
- **Location:**
  - `features/goals/goals.data.ts:387-391` (`getGoalRollup`), `:301-309` (`listTodosForGoal`)
  - `features/projects/projects.data.ts:464-468` (`getProjectRollup`), `:519-523` (`listProjectRollups`), `:266-274` (`listTodosForProject`)
  - `features/projects/ProjectDetailView.tsx:92` and `:371-380` ("Next up")
  - `features/weekly-review/weeklyReview.summary.ts:64-90`
- **Evidence:**
  - Both rollups use `SELECT COUNT(*) AS total, COALESCE(SUM(completed),0) AS done FROM todos WHERE goal_id|project_id = ? AND deleted_at IS NULL`. Every spawned daily copy is its own row.
  - Since #289 (`fdcbf191`), copies inherit `project_id`/`goal_id`. That was intended to fix "1/1 done = 100%".
  - ProjectDetailView maps linked todos to `{id,title}`, which drops `completed`. "Next up" lists every linked row, including completed copies.
  - The weekly review offers every pending copy in the week as a separate carry-forward candidate (see C-05).
- **Current behaviour:**
  - After N days of a linked daily task, the rollup reads N/(N+1), which approaches 100% regardless of real progress.
  - Project "Next up" fills with dozens of identically titled done copies.
  - The Goal linked list does the same, sorted completed-last.
- **Expected behaviour:**
  - A series counts as one unit of work, either its latest/open occurrence or a per-series aggregate.
  - Lists show pending items, or collapse a series into one item.
- **Root cause:** #289 fixed the lost association but not the counting model. The rollups have no notion of `recurrence_id`.
- **Consequence:** Progress percentages and "Next up" mislead anyone who links a daily habit-like task to a goal or project.
- **Proposed resolution:**
  - In both rollups, count non-recurring rows as they are today, plus one unit per `recurrence_id`. That unit counts as done only when no pending copy exists. Use a `GROUP BY COALESCE(recurrence_id, id)` subquery.
  - In `listTodosFor*`, return `completed` and `recurrence_id`. Render only pending rows in "Next up" (keep `completed` in the ProjectDetailView map), or collapse each series.
- **Acceptance criteria:** A goal whose only linked work is one daily series completed for 10 days reports 0/1 or 1/1 according to the chosen semantics, never 10/11. "Next up" shows no completed rows.
- **Required tests:** Integration tests for rollups with a 10-occurrence series (goal and project), plus a ProjectDetailView list-shape test or an E2E test.
- **Effort:** M · **Related:** C-05, the #289 commit message

### C-03 — A drag reorder rewrites, "touches" and enqueues every pending row, which breaks pristine-spawn undo

- **Category:** correctness
- **Severity:** Medium · **Target:** T1 (T3 for the outbox volume)
- **Verification:** STATIC-CONFIRMED · **Confidence:** high
- **Location:**
  - `features/todos/todos.data.ts:665-691` (`updateTodoOrder`), `:66-67` (`PRISTINE_SPAWN_SQL`), `:84-140` (`removePristineSpawnedCopyWithinTransaction`)
  - `features/todos/TodosScreen.tsx:837-870` (`handleDragEnd`)
- **Evidence:**
  - `handleDragEnd` passes the full pending list.
  - `updateTodoOrder` then runs this for every id, whether or not its position changed, and enqueues each one:
    `UPDATE todos SET sort_order = ?, updated_at = ?, recurrence_touched = 1 WHERE id = ? AND deleted_at IS NULL`
  - The undo of a spawned copy requires `recurrence_touched = 0 AND updated_at = created_at`.
- **Current behaviour:**
  1. The user completes a daily copy, which spawns tomorrow's copy.
  2. The user drags any unrelated task.
  3. The user unchecks the parent.
  4. The spawned copy is no longer "pristine", so it is not retracted. The user now has two pending copies (today and tomorrow).
  - Each drag also writes N rows and N outbox intents, where N is the pending count.
  - The pending list may include rows that are still settling after completion (`TodosScreen.tsx:159-165`), so those get touched too.
- **Expected behaviour:**
  - Only rows whose `sort_order` actually changes are written.
  - `recurrence_touched` is set only for user intent on that row: the moved row, or none.
- **Root cause:** The absolute 1..N renumbering treats every row as user-edited.
- **Consequence:** Duplicate daily copies after an ordinary undo, and outbox churn. DEEP_AUDIT PERF-002 recorded the N-intent cost. It is still accurate, and it now also corrupts undo provenance.
- **Proposed resolution:**
  - In `updateTodoOrder`, add `AND sort_order IS NOT ?` and enqueue only when `changes === 1`.
  - Stop setting `recurrence_touched` in reorder. The undo comment calls a "reordered" copy user-owned. If that is wanted, mark only the explicitly moved id, which the UI would pass.
  - Optional: replace `data.findIndex` inside `map` (O(N²)) with a Map.
- **Acceptance criteria:** Complete a daily copy, reorder an unrelated task, uncheck: the spawned copy is removed. A reorder that moves one item across k positions writes at most k+1 rows.
- **Required tests:** An integration test for the sequence above, and an outbox-count assertion for one drag.
- **Effort:** S · **Related:** PERF-002 (DEEP_AUDIT_2026-07-12)

### C-04 — Unsaved-draft guard gaps: the exact unguarded fields (handoff follow-up)

- **Category:** reliability/ux
- **Severity:** Medium · **Target:** T1
- **Verification:** STATIC-CONFIRMED · **Confidence:** high
- **Location (state that holds typed text saved only by an explicit Save; none of these calls `useUnsavedDraft`):**

  | Surface               | Fields (file:line)                                                                                                                 | In the handoff list? |
  | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
  | Quick capture overlay | `title :69`, `calories :73`; also `priority :70-71`, `mealType :72`, `projectLink :74`                                             | yes                  |
  | Goal detail           | `title :50`, `description :51`, `horizon :52`, `status :53`, `progress :54`, `targetDate :55`, `projectId :56`, `progressText :72` | yes                  |
  | Project detail        | `name :51`, `description :52`, `color :53`, `statusDraft :55`, `targetDate :57`                                                    | yes                  |
  | Weekly review         | `priorities :169`, `newCommitments :170` (title, dueDate, notes), `reflection :171`                                                | yes                  |
  | To Do editor modal    | `title :99`, `notes :104`, `dueDate :105`, `priority :106`, `isRecurring :108`, `linkedActionRows :116`                            | no, new              |
  | Guided planning flow  | `focusMinutes :226`, `intention :227`                                                                                              | no, new              |

  File paths for the table: `features/quick-capture/QuickCaptureOverlay.tsx`, `features/goals/GoalDetailView.tsx`, `features/projects/ProjectDetailView.tsx`, `features/weekly-review/WeeklyReviewScreen.tsx`, `features/todos/TodosScreen.tsx`, `features/planning-hub/GuidedPlanningFlow.tsx`.

- **Evidence:** `grep useUnsavedDraft` finds only CaloriesScreen, DailyPlanView, SessionNotePrompt and TodoQuickCapture. `docs/HANDOFF.md:217-222` records the first four rows of the table as follow-ups. That record is still accurate but incomplete.
- **Current behaviour:** A reload or an accepted PWA update discards these drafts silently. The weekly review is the worst case: a multi-step reflection of up to `MAX_REFLECTION_LENGTH`. Closing the review drawer (`app/index.tsx:754-764`) also discards it with no confirmation.
- **Expected behaviour:** Each form registers `useUnsavedDraft(isDirty && !saving, contentKey)`, following the #329 pattern.
- **Proposed resolution:**
  - **Quick capture:** `useUnsavedDraft(mode==='todo'||mode==='calories' ? (title.trim()!=='' || calories!=='') && !submitting : title.trim()!=='' && !submitting, `${mode}\0${title}\0${calories}`)`.
  - **Goal/Project detail:** after load, store a `loadedRef` snapshot of the fields. Dirty means any field differs from the snapshot; in create mode, any field is non-empty. Pass `dirty && !saving`.
  - **Weekly review:** `dirty = step!=='done' && !executing && (reflection.trim()!=='' || priorities.some(p=>p.text.trim()) || newCommitments.some(c=>c.title.trim()||c.notes?.trim()))`.
  - **To Do modal:** `modalVisible && !isSubmitting && (fields differ from the opened todo, or are non-empty for a new one)`.
  - **Guided flow:** `intention` or `focusMinutes` differ from the loaded draft and `!saving`.
  - Do not register fields that persist on each keystroke.
- **Acceptance criteria:** For each surface, typing and then reloading triggers the beforeunload prompt or the PWA-update confirmation. During an in-flight save the form reports clean.
- **Required tests:** Extend `e2e/unsaved-draft-guard-surfaces.spec.ts` with one case per surface.
- **Effort:** M · **Related:** HANDOFF follow-ups, #329, C-06

### C-05 — The weekly review defaults every unfinished task in the current week, including today and future days, to "carry forward"; recurring copies are offered against the spec

- **Category:** correctness
- **Severity:** Medium · **Target:** T1, T2
- **Verification:** STATIC-CONFIRMED (code path) · **Confidence:** medium (depends on mid-week use, which the code expects)
- **Location:**
  - `features/weekly-review/weeklyReview.domain.ts:33-60` (`getReviewWeek` = the Monday–Sunday week containing today)
  - `weeklyReview.summary.ts:64-90` (`incompleteInWeek` has no `due_date < today` bound)
  - `WeeklyReviewScreen.tsx:212-218` (all candidates are seeded as `carry_forward`), `:951` (all three actions offered for every row)
  - `weeklyReview.executor.ts:188-193`
- **Evidence:**
  - Candidates are `completed===0 && due_date in [Mon..Sun]`.
  - Confirm moves each one to `nextWeekStartDateKey`.
  - The summary module says "the review can be opened mid-week" (habits), and the reminder weekday is user-selectable.
  - `openspec/specs/weekly-review-planning/spec.md:142-151` says: "If V1 cannot safely carry forward a specific recurring Todo state, that action SHALL be disabled… SHALL expose only actions proven compatible." No recurrence check exists. The `TodoSummaryItem` type has no recurrence field.
- **Current behaviour:**
  - A Wednesday review that the user confirms without per-row changes moves Wednesday–Sunday tasks to next Monday.
  - Seven missed copies of a daily task each become candidates, and all seven land on Monday next to Monday's own spawned copy.
  - Expansion idempotency still holds, because `recurrence_date_key` is unchanged.
- **Expected behaviour:**
  - Default to carry-forward only for tasks due before today (or before the end of the week when reviewing on Sunday). Future-dated ones default to "leave".
  - Exclude recurring rows from carry/reschedule, or collapse them per series.
- **Proposed resolution:**
  - Add `isRecurring` and `isFuture` to `TodoSummaryItem`.
  - Seed decisions only for past-due, non-recurring rows.
  - Hide the carry/reschedule actions for recurring rows.
- **Acceptance criteria:** A mid-week review with a task due Friday saves without moving it. A recurring copy offers only "Leave".
- **Required tests:** A summary integration test for future-dated and recurring rows, and a screen-guard unit test for default decisions.
- **Effort:** S–M · **Related:** C-02

### C-06 — The persisted Quick-capture "Undo" has no expiry or confirmation, and destructively deletes entities days later

- **Category:** ux/data-integrity
- **Severity:** Medium · **Target:** T1
- **Verification:** STATIC-CONFIRMED · **Confidence:** high
- **Location:**
  - `features/quick-capture/recentCaptures.ts:35-89` (AsyncStorage list of 5, with no timestamp)
  - `rebuildRecentCapture.ts:39-62`
  - `QuickCaptureOverlay.tsx:179-191`, `:505-535`
- **Evidence:**
  - After a reload, the undo closures are rebuilt as `removeTodo(id)`, `deleteHabit(id)`, `softDeleteProject(id)` or `softDeleteGoal(id)`.
  - The "Undo" pressable calls them immediately.
  - `softDeleteProject` also unlinks every goal, todo and habit from the project (`projects.data.ts:175-214`).
- **Current behaviour:** A project captured last week, which has since collected work, is deleted and all its links severed by one tap on "Undo" in the Add sheet. There is no confirmation, and the action itself cannot be undone.
- **Expected behaviour:** Undo applies only to a just-made capture (for example, within the session or 10 minutes, and only while the entity is unmodified). Otherwise it is hidden, or requires confirmation.
- **Proposed resolution:**
  - Persist `createdAt` and the entity `updated_at` at capture time.
  - After a reload, rebuild an undo only when `now - createdAt < TTL` and the row's `updated_at` is unchanged. Otherwise show the list entry without Undo.
  - Route project/goal undo through `useConfirmationDialog`.
- **Acceptance criteria:** After the TTL, or after an edit, no Undo button is rendered for that capture.
- **Required tests:** Unit tests for the rebuild with stale and edited records.
- **Effort:** S · **Related:** C-07

### C-07 — Goal and Project delete run on one tap with no confirmation

- **Category:** ux
- **Severity:** Medium · **Target:** T1, T2
- **Verification:** STATIC-CONFIRMED · **Confidence:** high
- **Location:**
  - `features/goals/GoalDetailView.tsx:189-197`, button `:603`
  - `features/projects/ProjectDetailView.tsx:180-190`, button `:435-438`
- **Evidence:**
  - `handleDelete` calls `softDeleteGoal` / `softDeleteProject` directly.
  - By contrast, todo delete and bulk delete (`TodosScreen.tsx:545,736`), review delete (`ReviewHistoryView.tsx:92`) and the project lifecycle change all confirm first.
  - Project delete unlinks all children in the same transaction. There is no restore UI.
- **Proposed resolution:** Wrap both calls in `useConfirmationDialog` (danger variant), stating how many linked items will be unlinked.
- **Acceptance criteria:** Cancelling leaves the row intact. E2E tests assert that the dialog appears.
- **Effort:** S · **Related:** C-06

### C-08 — Text typed while a save is in flight is dropped

- **Category:** reliability
- **Severity:** Low · **Target:** T1
- **Verification:** INFERENCE (small timing window) · **Confidence:** medium
- **Location:**
  - `features/quick-capture/QuickCaptureOverlay.tsx:292` (`resetForm()` runs unconditionally after `await addTodo/...`; inputs stay editable)
  - `features/daily-plan/DailyPlanView.tsx:225` (`draft.clear()` after `upsertDailyPlan`)
- **Evidence:**
  - Quick capture: this is the same class #326 fixed in TodoQuickCapture (there, the reset happens only when `current.trim() === trimmed`). The overlay clears whatever the field holds when the write resolves.
  - DailyPlanView: `createEditableFieldOwner.clear()` (`lib/editableDraft.ts:30`) wipes all dirty marks, including fields edited after the save started. The next foreground refresh then `applyIfPristine`-overwrites the newer text with the stored value.
- **Proposed resolution:**
  - Quick capture: snapshot `{title, calories}` at submit and reset only fields that still equal the snapshot.
  - DailyPlanView: clear only the fields whose submitted value equals the current value (`draft.clearIf(field, submitted === current)`), or use a generation counter.
- **Acceptance criteria:** Text typed during a delayed write survives both the save and a later refresh.
- **Required tests:** Unit tests with a deferred-promise data mock.
- **Effort:** S · **Related:** #326, #329, C-04

### C-09 — Linked-action completion of a todo bypasses the reminder cancel and recurrence handling of the other completion paths

- **Category:** correctness
- **Severity:** Low · **Target:** T2 (reminder), T1
- **Verification:** STATIC-CONFIRMED · **Confidence:** high
- **Location:**
  - `features/todos/todos.data.ts:1945-1997` (`completeTodoFromLinkedAction`)
  - `core/linked-actions/linkedActions.effects.ts:52-58`
  - `core/linked-actions/linkedActionsTargetProviders.ts:69-83` (offers recurring todos as targets: "Repeats daily")
  - `todos.data.ts:1342-1368` (`saveTodoLinkedActionRules`)
  - `TodosScreen.tsx` `onSave` (recurring path)
- **Evidence:**
  - The in-app completion (`setTodoCompletion`) and the notification completion (`todoNotificationActions.data.ts:153-182, 222-223`) both call `cancelTodoReminderSafely` and spawn the next daily copy.
  - The linked-action path only runs `UPDATE … completed = 1`.
  - A rule targeting a daily copy fires once on that one instance id. After that it is `already_completed` forever, and tomorrow's copy is never targeted.
  - `saveTodoLinkedActionRules` does not check `deleted_at`.
  - Converting a todo to recurring keeps its source rules, but daily completions never dispatch linked actions, so those rules become dead without notice.
- **Proposed resolution:**
  - Call `cancelTodoReminderSafely` after a successful linked-action completion.
  - Either exclude `recurrence==='daily'` todos from the target picker, or target the series (`recurrence_id`) and resolve the open copy at execution time.
  - Reject or clear rules when converting to recurring.
- **Acceptance criteria:** A linked completion leaves no scheduled reminder. A recurring todo is not offered as a target, or the rule keeps working across days.
- **Effort:** S–M

### C-10 — Unbounded full-table reads behind planning surfaces; the weekly review violates its own "bounded queries" spec

- **Category:** performance
- **Severity:** Medium · **Target:** T1, T2
- **Verification:** STATIC-CONFIRMED · **Confidence:** high
- **Location:**
  - `listTodos()` (all non-deleted todos, completed history included) is called from:
    - `weeklyReview.summary.ts:40`
    - `weeklyReview.executor.ts:121`
    - `GuidedPlanningFlow.tsx:249`
    - `planningHub.briefing.ts`
    - `GoalDetailView.tsx:82-103` (`reloadLinks`, on every link change)
    - `ProjectDetailView.tsx:96-100`
    - `linkedActionsTargetProviders.ts:70`
  - `activityTimeline.data.ts:97-118, 362-376`: every page reads the whole window from every source, then filters by cursor in JS. "All time" plus "Load more" re-reads the full history on each page.
- **Evidence:** `openspec/specs/weekly-review-planning/spec.md:53-58` says the review "SHALL NOT require an unbounded full-history scan on every review render". The summary filters the full todo table in JS. The executor loads the full table just to test whether a few ids exist.
- **Consequence:** Costs grow linearly with lifetime history, which is noticeable on OPFS and low-end Android. The seedMature corpus has 600+ todos. Correctness is not affected.
- **Proposed resolution:**
  - Add date- and id-bounded data functions: `listTodosDueBetween`, `listTodosCompletedBetween`, `listOpenTodos(limit)`, `getLiveTodoStates(ids)`. Use them in the summary, executor, guided flow, briefing and detail candidates.
  - In the activity timeline, push the keyset cursor into each source query (`AND (ts < ? OR (ts = ? AND id > ?))`) with `LIMIT pageSize` per source.
- **Acceptance criteria:** The weekly review summary issues no unbounded todo query (assert the SQL in an integration test). Activity page 2 reads at most `pageSize × sources` rows.
- **Effort:** M · **Related:** PERF-001/002

### C-11 — Missing error states and unhandled rejections in goal/project list and detail loads

- **Category:** ux/reliability
- **Severity:** Low · **Target:** T1
- **Verification:** STATIC-CONFIRMED · **Confidence:** medium
- **Location:**
  - `features/goals/GoalListView.tsx:62-82`: `try/finally` with no catch, so a failure renders the false empty state "No goals" and leaks a rejection.
  - `features/projects/ProjectListView.tsx:57-84`: no catch, so `isLoading` can stay true.
  - `GoalDetailView.tsx:105-132`, `ProjectDetailView.tsx` mount load: no catch.
  - `GuidedPlanningFlow.tsx:235-294`: `listTodos` rejection is uncaught (`finally` only).
- **Contrast:** ProgressInsightsView, ActivityTimelineView, TodayBriefingView, ReviewHistoryView and DailyPlanHistoryView all render error panels with a retry.
- **Proposed resolution:** Add `loadError` state and a retry panel, following the ProgressInsightsView pattern. Wrap the fire-and-forget calls in `void p.catch(...)`.
- **Effort:** S

### C-12 — Quick-capture parser edge cases that rewrite titles or pick the wrong date

- **Category:** correctness
- **Severity:** Low · **Target:** T1
- **Verification:** STATIC-CONFIRMED · **Confidence:** high
- **Location:** `features/quick-capture/quickCapture.domain.ts:203-266`, `:96-144`; `QuickCaptureOverlay.tsx:138-144`
- **Cases:**
  1. `(today|tod)`: "Call Tod" becomes the title "Call", due today. "Tod" is a name, not a common abbreviation for today.
  2. Bare `urgent` is consumed anywhere: "Reply to urgent email" becomes "Reply to email" at urgent priority. This is documented, but lossy.
  3. Weekdays are tried in Sunday→Saturday list order, not text order: "Move monday sync to friday" becomes due Monday, title "Move sync to friday".
  4. `next friday` = `this friday` = `friday`, the nearest occurrence. Many users mean the following week.
  5. "by"/"due" are stranded: "Pay rent by friday" gives the title "Pay rent by".
  6. Mention prefix ties keep the first target: with projects ["Home Renovation", "Home"], `#home` links to "Home Renovation".
  7. `parsed` is memoized on `[mode,title,projects,goals]` with an implicit `now`, so an overlay left open across midnight submits yesterday's "today".
- **Proposed resolution:**
  - Drop `tod`.
  - Require `!urgent`, or allow bare `urgent` only at the start or end.
  - Pick the weekday with the earliest match index.
  - Treat `next <weekday>` as +7 when it falls in the current week (product decision).
  - Consume `by|due` as optional qualifiers.
  - Prefer an exact full-name match on ties.
  - Pass `now` from a day-rollover-keyed value.
- **Required tests:** One `quickCapture.domain` case per item.
- **Effort:** S

### C-13 — Daily-plan priority titles: snapshot-first shows stale names on live plans, and todo deletion rewrites past plans

- **Category:** correctness
- **Severity:** Low · **Target:** T1
- **Verification:** STATIC-CONFIRMED · **Confidence:** high
- **Location:**
  - `features/daily-plan/dailyPlan.domain.ts:198-212` (`resolveTopTodoTitles` prefers the snapshot)
  - `DailyPlanView.tsx:248-256`
  - `features/todos/todos.data.ts` `removeTodoWithinTransaction` (~1865-1898, "F11", prunes the id from every non-deleted `daily_plans` row via `LIKE`)
- **Evidence:**
  - Renaming a todo leaves today's plan showing the old title until the plan is saved again.
  - Deleting a todo removes it, and its snapshot title, from every historical plan, including completed ones, and enqueues each touched plan.
  - This contradicts the comment "save-time snapshot first (survives deletion/renames)".
- **Proposed resolution:**
  - For plans with `date_key >= today`, prefer the live title, falling back to the snapshot.
  - Limit F11 pruning to plans with `date_key >= today`, or to non-completed plans, so history keeps its snapshot.
- **Effort:** S

### C-14 — Accessibility gaps in planning and To Do controls

- **Category:** accessibility
- **Severity:** Low · **Target:** T1, T2
- **Verification:** STATIC-CONFIRMED · **Confidence:** medium
- **Location:**
  - `features/todos/TodosScreen.tsx:1208` (native due-date Pressable) and `:1216` ("✕ clear"): no `accessibilityRole` or label.
  - `features/daily-plan/DailyPlanView.tsx:~402`: candidate rows have no label or selected state.
  - Goal/Project horizon, status and color chips: no `accessibilityState.selected`.
  - QuickCaptureOverlay "Undo" (`:524-528`): uses `hitSlop` with no 44pt minimum.
- **Contrast:** The weekly review decision chips (`WeeklyReviewScreen.tsx:955-960`) and TodoItem do this correctly.
- **Proposed resolution:** Add role, label and `selected` state, following the TodoDecisionsStep pattern.
- **Effort:** S

## Checked and found sound

- **Outbox and transactions:**
  - Every write in todos/goals/projects/dailyPlan/weeklyReview data goes through `runSyncedMutation`/`runBackupMutation` with an in-transaction enqueue.
  - Soft delete is used throughout. `deleted_at IS NULL` filters are present on reads.
  - IDs come from `createId`, date keys from `toDateKey`/`addLocalDays`.
  - Project/goal soft delete enqueues the unlinked children.
- **Recurring todos (migrations 26–27):**
  - The spawn guard `NOT EXISTS(recurrence_id, recurrence_date_key, live OR touched)` is idempotent.
  - Rollover reads the series template, not the latest row.
  - `recurrence_spawned_by_id` gives an exact undo parent.
  - Occurrence date (`recurrence_date_key`) is independent of the visible due date.
  - The notification completion mirrors in-app spawn and claims atomically.
  - Date math is DST-safe (setDate on local dates).
- **Linked actions:** The source event is inserted in the same transaction and dispatched after commit, only for non-recurring 0→1 completions (in-app, bulk and notification paths).
- **#326** TodoQuickCapture: the dirty flag excludes `savingTitle`, and `onPersisted` clears only when unchanged. Sound.
- **#328** Re-tapping the selected capture type keeps the text. Sound.
- **#329** DailyPlanView, To Do quick add and focus note: registered, and clean during save. Sound, apart from the C-08 window.
- **#290** `serializeByWeek` per-week FIFO plus the receipt model: the second run re-reads the committed receipts. A rejected tail does not poison the queue. Sound.
- **#291/#303** The week re-derives on `dayGeneration`. Confirm is hidden and refused while `summary.week !== live week`. The saved week is frozen at confirm start. The confirm step shows the range. Sound.
- **#299** `reorderProjects` validates the full id set in the transaction. Sound.
- **#300/A11** `applyNextWeekPlanSuggestions` resolves live ids in the transaction. Sound.
- **#313** Gating checked. Sound.
- **#289** The association is inherited correctly, and a tombstoned parent is never re-pinned (counting issue in C-02).
- **A17** Carry-forward reads selected ids' completion state in the transaction (`dailyPlan.data.ts:332-385`).
- **Weekly review executor:** skips completed or deleted decisions, and saves the review idempotently by `week_key`.
- **Daily plan:** `completed_at` is set and cleared on status transitions. `MAX_TOP_PRIORITIES` is enforced. History delete is confirmed.
- **Progress data:** bounded aggregate queries. **Activity timeline:** correct windowing and keyset ordering (only the cost is in C-10).
- **Todos:** delete and bulk delete are confirmed. Drag persists only the full pending list, which guards against subset corruption.
- **Layering:** No view imports `getDatabase`/expo-sqlite. Domain files are pure.

## Doc/code drift noticed

- `CLAUDE.md` says "Current stored schema version is 25; add `if (version < 26)`". Migrations 26 and 27 exist, so the next block is `< 28`. The brief already states 27.
- The knowledge base says the recurrence lookup returns the "latest row per recurrence_id". It now reads `todo_recurrence_series`.
- The `DailyPlanView.tsx:248` comment says the snapshot "survives deletion"; F11 prunes it (C-13).
- `features/progress/progress.data.ts:130-141` says `ask.retrieval` reports a lifetime total from `countCompletedTodos()`. That function no longer exists, and ask.retrieval:384 already uses `countTodosCompletedBetween`. The comment is stale.
- Dead code: `getReviewWeekForDate`, `isDateInWeek` and `isDateInNextWeek` in `weeklyReview.domain.ts` are unreferenced, including by tests.
- `docs/HANDOFF.md:217-222` follow-up list is missing the To Do editor modal and the guided flow (C-04).

## Open questions / needs runtime verification

- **Goal/Project create double-submit (NEEDS-RUNTIME):** `handleSave` has no `createSubmitGuard`; it relies only on `disabled={saving}` after a render. To settle it, double-click Save in create mode under CPU throttling and count the rows.
- **#291 product semantics:** a review started on Sunday night and confirmed after midnight attaches the reflection and priorities written about last week to the new, empty week, and last week stays unreviewed. This is pinned as intended by `e2e/weekly-review-stale-week.spec.ts`. Owner should confirm.
- **Missed daily recurrences:** one overdue copy accumulates per day the Todos screen is opened. Is this intended (it amplifies C-02 and C-05)?
- **TodosScreen `handleToggleTodo` (INFERENCE):** it uses toggle semantics computed from the rendered row. A row made stale by a notification completion could be reopened by a tap. To settle it, complete via notification while the list is open, then tap the row.
