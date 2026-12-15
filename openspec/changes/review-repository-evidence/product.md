# Mounted product: session, record and progress findings

[Review index and evidence key](proposal.md). Paths in this file are repository-relative; **Store** means `reboot/store/useRebootData.ts`, **Shell** means `reboot/shell/RebootAppShell.tsx`, and unqualified screen names are under `reboot/screens/`. All references are to `21f17f77`, not deployed behavior.

## Recovery and continuity

### P01 · High · The only ordinary local backup path is outside the app users can navigate — trace, known

`app/index.tsx:7–17` mounts only the reboot providers and Shell. Shell:52–138,279–305 has no Settings destination or Settings renderer. The export/import controls are still in `features/settings/SettingsPortableSection.tsx`. The separate `app/_layout.tsx:52–78,131–147` emergency export is confined to a render failure and does not import. In the default local-only configuration (`lib/cloudAccount.ts`, `README.md:5`) a healthy device has no ordinary route to make or restore its only independent copy. The low-space and missing-data messages still direct users to this absent path (`core/storage/storageSafety.ts:101–119,168–174`, `storageSentinel.ts:149`). This is a reachability failure, not evidence that the file format is broken. Also acknowledged in `docs/HANDOFF.md:34–35`.

### P02 · High · Leaving Focus or Workout loses the ongoing session — browser (Focus) + trace (both)

On the isolated web export, Engage Focus changed to Pause Flow. After Habits → Focus the page offered Engage Focus, not Resume Flow. The same result occurred in a second fresh session.

Start Focus, or start a routine and mark sets; switch to Today and return. Shell:279–303,690–705 renders just the current component. `FocusObservatoryScreen.tsx:64–99,201–207` keeps the clock only in component state; `EnergyArenaScreen.tsx:95–99,141–176,237–260` does the same for the active routine, sets, rest and duration. Both save history only on explicit finish. Unmount discards that state. Neither calls the active-timer persistence API (`features/pomodoro/pomodoro.data.ts:747–767`) or the workout recovery path (`features/workout/workout.data.ts`, active-session snapshot functions). The mounted `ActiveSessionProvider` at `app/_layout.tsx:180` is not evidence of participation. This also affects upgrade reloads: `core/ui/UpdateAvailableBanner.tsx:83` checks pending work/drafts, but these sessions do not report them.

### P03 · High · Demo Day writes sample history into the real dataset — trace

`SanctuaryHome.tsx:420–430` offers “Try a Demo Day”; Shell:1101–1110 exposes the same option in the world picker under the same empty-workspace condition. Store:448–453 omits Focus, workout history, older meals and deleted rows from emptiness; :707–935 checks only `seeding`, then makes ordinary habit, completion, task, session, routine and meal writes. There is no demo identity, isolated lifetime or group reversal. A Focus-only user qualifies as empty; the seeded session is mixed with their existing history. A mid-run failure leaves a prefix and only a warning. The rows affect real metrics and backup eligibility: `core/auth/account.data.ts` (`inspectLocalAccountDataState`) counts durable data, and `core/portable/portableImport.ts` requires an empty destination. Deleting visible samples does not equate to a fresh device.

### P04 · High · One failed read can present a populated workspace as empty — trace

Store:154–175,210–272,448–453 initializes empty collections, awaits all nine reads and then every routine's exercises before publishing any feature rows. A single rejected exercise read bypasses _all_ those setters; the catch logs and resolves, and `finally` ends loading. On first load this enables P03. After a committed mutation it leaves stale data while callers proceed as though refresh succeeded (e.g. `FlavorKitchenScreen.tsx:123–143`). A second attempt can duplicate a successful write. No reboot consumer presents `data.loading` or a read failure.

### P05 · High · Multiple submits can duplicate work or undo it while reporting success — conditional

Shell:219–259,847–849,918–926 accepts both keyboard submission and button activation before the first save settles. Quick Add clears after awaiting and has no in-flight guard. `EnergyArenaScreen.tsx:237–260,352–358` likewise keeps Finish actionable through the save. `features/todos/todos.data.ts:268–322` and `features/workout/workout.data.ts:1253–1362` create fresh records, not repeats of one operation. Conversely, Store:524–534 predicts completion from the old object, ignores the result and calls `toggleTodo`; `todos.data.ts:1418–1442,1599–1600` toggles the **current** row. Two rapid taps against the same rendered open task can leave it open despite two completion celebrations. Serialization alone does not prevent either sequence.

### P06 · High · Write rejections have no visible outcome and can erase input — trace

`QuestBoardScreen.tsx:74–85` clears fields before awaiting creation. `FocusObservatoryScreen.tsx:201–207` resets elapsed and overshoot before the log succeeds. `HabitGardenScreen.tsx:1282–1290` closes the detail before deletion. Their event callers do not surface rejected promises; the route's render error boundary is not an async event handler. For a concrete non-storage failure, input a 201-character title (`lib/validation.ts:4–7`, `features/todos/todos.data.ts:286–288`). A rejected write is hard to distinguish from a successful clear. Separately, Store:545–564 applies reordering before persistence with no reversal on rejection, so visible order can disagree with the next launch.

### P07 · High · External changes do not reliably reach the open workspace — trace

`app/_layout.tsx:242–270` executes reminder actions and navigates; `core/providers/NavigationProvider.tsx:278–293` queues a specific habit ID. Its consumer is the unmounted `features/habits/HabitsScreen.tsx:434–449`, not `HabitGardenScreen`. Store:210–273 re-reads on readiness/date callback changes and its own mutations, not section refreshes, route changes, foreground or restore completion. For example a same-day notification completion can update SQLite without refreshing the count; the target habit is not selected. In cloud builds `core/providers/AppProviders.tsx:571–589` can restore after initial loading; `core/backup/backupRestore.ts:1051` and `core/sync/restore.coordinator.ts:666` signal rewards, not Store collections. `GamificationProvider.tsx:149` consumes that signal. Updated XP can coexist with an empty task list until another refresh.

### P08 · Medium · Overlapping refreshes can replace newer state — conditional

Store:210–273 has no ordering check between reading the nine datasets, fetching exercises and applying the results. A refresh holding an old routine list can be delayed on its child reads while a post-delete refresh sees fewer routines and finishes first. The earlier call can then reintroduce the removed parent in memory. The separate water read also sets state after the main snapshot. This is a presentation race, not evidence of SQLite rollback.

### P09 · Medium · Destructive actions lack a recovery step — trace

Task menu delete (`QuestBoardScreen.tsx:559–564`), habit removal (`HabitGardenScreen.tsx:1282–1290`), meal removal (`FlavorKitchenScreen.tsx:442–446`) and routine trash (`EnergyArenaScreen.tsx:1398–1403`) call removal directly. Store exposes no inverse for these operations. The workout exit action at `EnergyArenaScreen.tsx:347–350` immediately clears the active routine. One mistaken activation can cost a user access to extensive work. This does **not** assert that soft-deleted rows have been physically erased.

## Focus and training

### P10 · High · The same Focus control can log 25 minutes for 30 seconds and one minute for 31 seconds — browser + trace

After P02's reset, selecting Log Now **without restarting** showed “25 Minutes of Pure Flow” and “+50 XP UNLOCKED.” Reloading showed “25m logged today.” The 30/31-second boundary below follows from the expression, not a timed browser run.

`FocusObservatoryScreen.tsx:201–216,473–501` leaves “Log Now” available before start and while running. With the default duration, `elapsedTotalSec > 30` switches from the full preset to rounded elapsed minutes. At 0–30 seconds it writes 25 minutes; at 31 seconds it writes one. Store:566–582 fabricates a start by subtracting that amount from now. The resulting row, progress and linked effects are real, despite the claim “recorded every second.” Even if manual full-preset entry is intentional, the discontinuity during a running session is not explained.

### P11 · High · Timer history depends on callback frequency, not elapsed time — conditional

`FocusObservatoryScreen.tsx:84–99` deducts one second per interval; `EnergyArenaScreen.tsx:141–160` increments elapsed and decrements rest the same way. With JS suspended for five minutes, neither accounts for missed ticks on return. Store:566–580,616–656 reconstructs starts from those counts. For a paused and resumed Focus block, the reconstructed start also shifts forward by the pause interval. Both history and the live rest cue can be wrong. No physical background-timing measurement is claimed.

### P12 · High · A routine can persist only partially after a rejected save — trace

Store:586–606 commits `addRoutine` and then awaits individual `addExercise` writes before refreshing. In `EnergyArenaScreen.tsx:272–286` a comma-separated list with one valid name followed by a 101-character name reaches `features/workout/workout.data.ts:185–195,584–602` and `lib/validation.ts:242–245,263–266`. The later validation throws after the parent and first exercise have committed. Retrying can leave two routines. The same partial-success exposure spans the starter packs (`EnergyArenaScreen.tsx:1225–1231`, `HabitGardenScreen.tsx:318–334`).

### P13 · High · Workout records can describe work never performed — browser + trace

On an empty web workspace, installing starter routines, opening Sunlit Mobility Flow, and immediately finishing without a single check produced “0 sets completed • 0 kg moved in 01:00” and “+90 XP UNLOCKED.” Today then showed a one-day streak and 0% Energy (P21). The empty-parent case below is a separate source trace.

`EnergyArenaScreen.tsx:162–176,221–265,352–358` permits immediate finish with zero checked sets and enforces a 60-second minimum. Store:625–656 supplies three completed sets for an empty routine, so an empty parent left by P12 can produce a three-set log while the celebration says zero. `features/workout/workout.data.ts:1276–1285,1355–1382` accepts zero and stores the supplied counts. Session counts, volume history, milestones and downstream automation can be based on invented work.

### P14 · High · Training prescriptions and modalities do not survive the live session boundary — trace

Store:233–241 loads exercises but not `listSets` (`features/workout/workout.data.ts:892`). New exercises are always `weighted_strength` (Store:586–603), even for “Plank.” Every existing exercise, including the demo's timed stretch and bodyweight exercise, starts as three sets of 20 kg × 10 (`EnergyArenaScreen.tsx:162–176,724–778`). Volume always multiplies weight and reps. Store:625–651 forwards the old modality but only kg/reps and completion, omitting exercise identity, time, distance, actual load unit and other modality fields accepted by `workout.data.ts:1253–1274`. A timed prescription can therefore accumulate kilograms without recording time.

### P15 · High · Unrecognized exercises receive unrelated form instruction — probe

`reboot/workout/exerciseLibrary.ts:1345–1395` always returns a demonstration, including a default first entry when no match exists. `EnergyArenaScreen.tsx:123,552,619` uses it for named exercises in both library and session views. Local `tsx` calls to `resolveExerciseDemoByName` returned **Barbell Bench Press** for **Swimming** and **CustomXYZ**, and **World's Greatest Stretch** for **Neck rotation**. The demonstration has specific muscles, equipment and coaching cues. A user looking for guidance on a custom movement can be shown a confident but unrelated exercise.

### P16 · Medium · Recent-session windows masquerade as complete totals — trace

Store:210–234,291–302,392–413 reads only the 40 latest Pomodoro rows of all types (`features/pomodoro/pomodoro.data.ts:449–453`). A 41st focus session today drops a real session from the day's total; breaks also consume the limit. Earlier activity disappears from the 28-day mosaic even inside its date range. Workout logs span only 28 days, but `EnergyArenaScreen.tsx:1182` labels that length “sessions logged.” A session crossing midnight also belongs to different days in Store (end) and reward facts (`features/gamification/gamification.data.ts:447–450,828–829`, start).

## Daily activity, nutrition and progression

### P17 · High · Habit targets offered by the editor are rejected by persistence — probe

`HabitGardenScreen.tsx:269,277–293,1017–1036,1157` accepts and increments targets through 500. Store:477–501 passes them to `features/habits/habits.data.ts:104–106`; `lib/validation.ts:64–67` rejects anything above 99. Local `validateHabitTarget(100)` returned “Daily target cannot exceed 99.” This rejection never becomes field feedback (P06). The adaptive illustration's ability to represent a count is not evidence that the user can save it.

### P18 · High · Off-day habits appear actionable and count against daily progress — trace

Store:244–245,284–287 filters only by current active status. `SanctuaryHome.tsx:92–98` and `HabitGardenScreen.tsx:210–220,228–260` treat all of them as due. A weekday-only habit present on Saturday can appear unfinished and respond with splash/combo feedback, but `features/habits/habits.data.ts:200–233` refuses unscheduled increments. The UI denominator still includes it. This particularly affects existing datasets with schedules; the reboot creator itself does not offer schedule editing.

### P19 · Medium · Current habit rules rewrite the meaning of past activity — trace

`reboot/progression/livingWorlds.ts:486–518` compares every history row with the current target and counts consecutive calendar days up to 90. `HabitGardenScreen.tsx:593–598` colors the 21-day grid using the same current target. Someone who met a target of one yesterday and raised it to two today loses yesterday's completed status. Off-days can interrupt streaks; older streaks cannot exceed the retrieved window. Compare effective-dated rules and lifecycle masking in `features/habits/habits.domain.ts:370–435`.

### P20 · Medium · Demo history is partly impossible — probe

Store:707–803 creates habits now, then attempts check-ins one to five days before creation. `features/habits/habits.data.ts:220–233` returns a refused result, which seeding ignores. With `buildInitialHabitRule('2026-12-15', 1)` and creation on that day, `isHabitActionableOn` returned false for December 14. The supposed five-day habit history is not evidence that the historical UI was exercised. The meal history is a separate write path.

### P21 · High · Old tasks earn today's Energy; future work looks due — trace

`features/todos/todos.data.ts:188–194` lists all non-deleted rows. Store:289,355–384 counts **every** completed task, with no date predicate. Four old completions saturate the 25-point task component indefinitely. `SanctuaryHome.tsx:99,859` likewise includes every pending task, even future recurrence copies, without the due date. Yet `reboot/progression/livingWorlds.ts:1170–1213` buckets earlier completions separately for the monument. The same history can yield full daily task credit and a blank monument. Separately, the Energy empty guard excludes workouts from its check: a workout-only dataset earns zero despite the explicit 12-point bonus.

### P22 · High · Existing daily series lose their rollover path — trace

`features/todos/TodosScreen.tsx:247–286` invokes `findMissingRecurrenceIds` (`todos.domain.ts:58–107`) to identify a daily series without coverage today. A source search finds that as its only production caller. The mounted Store:210–249 reads `listTodos()` only; `QuestBoardScreen.tsx:47–72` partitions rows by completion and priority. An older uncompleted occurrence with no occurrence for today is not materialized by opening Tasks. This is distinct from `todos.data.ts` spawning a successor on completion, which remains available. Due/series controls are also absent, so existing recurring and ordinary rows are difficult to distinguish.

### P23 · High · Quick meal entry invents nutritional facts — trace

Shell:241–252,873–912 takes a calorie number, not a nutrient breakdown. A blank or zero becomes 400 kcal; that produces 25 g protein, 45 g carbs and 13 g fat regardless of the food. Store:662–681 adds **4 g fiber to every meal**, including pantry and custom meals. `features/calories/calories.data.ts:194–222,248–265` writes those values to the ledger and feeds saved-meal maintenance. These are not merely illustrative chart values. A subsequent macro calculation also treats fiber as nutritionally meaningful (`calories.domain.ts:29–39`).

### P24 · Medium · Nutrition defaults and parsing can misrepresent a custom entry — trace

`FlavorKitchenScreen.tsx:54–61,87–96,123–144,644–722` initializes nonzero nutrient fields, allows an atlas selection to replace them, and clears only the name after saving. A new food can inherit the previous food's values. `parseInt` truncates decimals; blank or malformed calories become zero before the data-layer check, and negative macros are clamped by Store:673–678. The toast interpolates the original calorie string rather than the persisted number. A displayed value such as 12.9 can differ from what later analysis sees.

### P25 · Medium · The nutrition dashboard silently substitutes goals — trace

`features/calories/calories.domain.ts:19–26` accepts calorie goals from 500 through 6000 and macro goals including zero. `reboot/progression/livingWorlds.ts:1378–1381` floors calories at 1200, protein/carbs at 50 and fats at 20, with zero replaced by 140/220/70. Store:355–368 applies the calorie floor to Energy too. Someone with a valid stored 1000 kcal goal and zero macro targets sees a different remaining amount and balance judgment. This is a contract mismatch, not an assessment of dietary suitability.

### P26 · High · Two reward channels use the wrong identity — trace

Store:647–657 ignores the newly logged workout's ID and reports a **routine ID**. Store:681 reports a **food name**. `features/gamification/gamification.data.ts:849–872,972–982` looks up a workout log by ID and nutrition by `consumed_on` date, returning no award for an unmatched source. The fast path consequently misses ordinary entries even as `EnergyArenaScreen.tsx:261–267` and `FlavorKitchenScreen.tsx:108–115` show fixed XP. Reconciliation uses the correct keys (`gamification.data.ts:1113–1139`), so a missed immediate credit is not necessarily permanent.

### P27 · High · Passport XP and levels are not the durable ledger — trace

Store:427–446 selects the larger of ledger XP and a temporary calculation over habit counts, completed tasks, all session types, recent workouts and today's meals. The estimate can shrink as meals age out or counts are reversed. Five increments of the same habit contribute 75 estimated XP, despite the per-habit/day identity in `features/gamification/gamification.domain.ts:496–517`. The Store uses constant 250-point levels; the ledger uses a 50-point base and exponent 1.4 (`gamification.types.ts:100–102`, `gamification.domain.ts:208–212`). Shell:223–239 also advertises XP for creating tasks/habits, while those Store creation paths neither record that reward nor increase the estimate. The number celebrated, shown, and recoverable need not agree.

### P28 · Medium · Passport quests, relics and activity days disagree with their labels — trace

`TrophyVaultScreen.tsx:25–119` defines three static quests and six relics independently of ledger quests/badges. Two entries count as “Balanced Meals” without a balance check; a break-only Pomodoro unlocks a deep-focus relic; five partial rows can unlock “Complete 3+ daily habits.” Meal and workout unlocks can disappear tomorrow or after 28 days. Store:392–425 builds activity cells without tasks or meals, so a task-only day can earn XP but remain blank. A zero ledger streak also triggers a separate fallback calculation rather than representing the ledger's zero.
