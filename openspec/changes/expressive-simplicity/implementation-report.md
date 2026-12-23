# Campaign 2: Expressive simplicity — implementation report

Date: 2026-12-22. Branch: `campaign/expressive-simplicity`, from `main` at `d7ed041c`. Nothing was merged to `main` or deployed.

## 1. Executive summary

Super Habits now opens on the work. On a 390×844 phone, Today used to show no whole habit or task; it now shows both lists, and Habits and Tasks lead with their rows. Focus keeps the activity you choose, fits on one screen and survives a reload. Nutrition, Passport and Settings are shorter and easier to scan. The monuments, plants, worlds and celebrations are still here, smaller and closer to what earned them.

Workout code, the database schema and the dependencies did not change.

## 2. Actual scope

Changed: app shell and navigation, Today, Habits, Tasks, Focus, Nutrition, Passport, Themes, Settings, the assistant's settings, shared dialogs, tests, simulations and docs.

Not changed: Workout screens and assets, 3D exercise work, AI architecture, cloud features, stored-data formats. Three small values are new, kept on the device only and never backed up: the running Focus session, the task picked for the next one, and the day already celebrated.

## 3. Before and after

- [Comparison page](https://claude.ai/artifact/Kv3yxEJsD3PBFfGfdZfVua) (private to the owner): eight screens in phone, tablet and laptop sizes. The ordinary day is shown in light and dark; the busy, finished, demo and empty days are in light only.
- All 352 full-size captures (176 pairs, seven sizes) are in the session evidence folder under `compare/`. Both versions use the same data, clock and fonts. The "after" pictures were taken at `81f4adc8`. The later fixes kept every Windows reference screenshot identical, so they were not retaken.

## 4. Changes by module

| Module              | What changed                                                                                                                                                                                                               |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shell               | Labeled navigation reserves its own space instead of floating over content. Passport, Themes, Settings and Quick Add are always reachable. Closing a sheet no longer resets the app, and Back and Forward are predictable. |
| Today               | Compact greeting with day progress, then habits and tasks. Previews say how many items they hide. A failed load never reads as "all done". Festivals and monument progress are named.                                      |
| Habits              | List first; the monument is a strip and its 3D view loads only when opened. One create/edit form, including editing and weekdays. Rest days collapse.                                                                      |
| Tasks               | Capture and rows first. Titles wrap; priority, repeat and due date are written out. The plant is a small card that opens the conservatory.                                                                                 |
| Focus               | No task is picked for you; any open task can be chosen or changed. A running, paused or overtime session survives a reload and is logged once. A forgotten session offers the planned length as well as the full time.     |
| Nutrition           | What remains, macros, water and meals in one view. One Log food dialog for typing, recent meals and the pantry, with portions.                                                                                             |
| Passport            | One summary card, then four collections with visible progress. The page explains why a zero streak can sit beside active days.                                                                                             |
| Settings and Themes | Jump links, a fixed Close button, real switches, and links that open the right section. Settings follows the studio's look until a mode is chosen.                                                                         |
| Assistant           | Its settings are grouped and labeled. Behavior and architecture are unchanged; no paid requests were made.                                                                                                                 |

## 5. Campaign 1 findings

The Campaign 1 audit file was not in the repository or nearby folders, so these come from the campaign brief and were confirmed on the original build before editing.

| Finding                                                       | Result                    |
| ------------------------------------------------------------- | ------------------------- |
| Daily work sat below large artwork on Today, Habits and Tasks | Resolved                  |
| Focus silently linked the first task and reverted changes     | Resolved                  |
| Focus offered 4 of 8 open tasks                               | Resolved: all are offered |
| Start on Today opened a ready screen instead of starting      | Resolved                  |
| Bottom bar covered Focus controls                             | Resolved                  |
| Changing a paused session's length reset its progress         | Resolved                  |
| Nutrition and Passport were long and repetitive               | Resolved                  |
| Navigation labels differed between phone and desktop          | Resolved                  |

## 6. Additional findings

Fixed during the campaign:

- Prompts and celebrations could open behind an open dialog.
- Portion sizes created duplicate saved meals.
- A habit could show different icons on Today and Habits.
- Raw database errors were shown to people.
- Large clock corrections could destroy a Focus session.

Not fixed, and also present in the original:

- Workout can show pounds while saving kilograms if the unit changes mid-session. A separate task is proposed.
- Linked actions date a Focus session by its end, not its start.
- Habit reminders and paused or archived habits cannot be managed in this interface.

## 7. Measured results

Phone, 390×844, ordinary day (4 habits, 8 open tasks), real fonts:

| Measure                                  | Before      | After    |
| ---------------------------------------- | ----------- | -------- |
| Whole habit rows / task rows on Today    | 0 / 0       | 2 / 3    |
| Whole habit rows on Habits               | 0           | 4        |
| Whole task rows on Tasks                 | 0           | 7        |
| Top of the first habit row on Habits     | 1,123 px    | 273 px   |
| Focus controls covered by the bottom bar | up to 34 px | 0        |
| Full height: Focus                       | 1,833 px    | 796 px   |
| Full height: Nutrition                   | 1,858 px    | 877 px   |
| Full height: Passport                    | 4,207 px    | 2,429 px |
| Full height: Settings                    | 5,285 px    | 4,265 px |
| Full height: Settings at 1440×900        | 4,995 px    | 3,487 px |

On the busy day, Today shows 1 habit and 3 tasks. No captured screen scrolls sideways in either version.

Got longer: on the busy day (more than 100 long-titled tasks), the phone Tasks list grew from 10,912 to 13,615 px because titles wrap and details are written out.

Measured by the engineering reviewer on an earlier campaign build, median of four runs, not repeated on the final one: rows ready in about 480 ms (was 619), opening Habits about 70 ms (was 489), layout shift 0.002 (was 0.177). Startup code grew by about 9 KB.

## 8. Product design constitution

`docs/ui-ux/design-constitution.md` is linked from `AGENTS.md`. It covers leading with the work, viewport budgets, the shared language, proportionate celebration, common regressions with good and bad examples, and evidence for review.

Automated protection:

- `e2e/daily-first-view.spec.ts` checks whole rows on Today, Habits and Tasks at 390×844 (this part fails on the original build), that the offline notice covers no navigation, and that Today's greeting stays clear of Start Focus.
- `e2e/gamification.spec.ts` checks the celebration rule: at most one full screen a day, only when nothing due is left, including after a reload, a changed target or a matured plant.
- `e2e/dialog-stacking.spec.ts` checks that a celebration opens above the dialog that earned it. It failed before the fix.
- `e2e/navigation-history.spec.ts` checks that drafts, focus and timers survive opening and closing sheets.

## 9. Verification

Run on the final application code, commit `28a38661`, on Windows with disposable data unless noted.

| Check                                                                | Result                                                                                                                                                                                   |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Types, lint, release and contract guards, theme contrast, impact map | Pass                                                                                                                                                                                     |
| Unit tests                                                           | 3,728 pass                                                                                                                                                                               |
| Integration tests on real SQLite                                     | 1,070 pass, 2 skipped                                                                                                                                                                    |
| Time zones (5)                                                       | Pass                                                                                                                                                                                     |
| Feature E2E (Chromium)                                               | 377 pass, 32 skipped                                                                                                                                                                     |
| User journeys                                                        | 70 pass, 31 skipped                                                                                                                                                                      |
| Offline and updates (PWA)                                            | 13 pass, 3 skipped                                                                                                                                                                       |
| App upgrade between two builds                                       | 3 pass                                                                                                                                                                                   |
| Sync journeys against the test backend                               | 41 pass                                                                                                                                                                                  |
| Simulations                                                          | 21 of 21 pass                                                                                                                                                                            |
| Visual regression, Windows                                           | 26 pass                                                                                                                                                                                  |
| Production-style web build and probe (`web:verify`)                  | Pass                                                                                                                                                                                     |
| Full suite on GitHub's Linux runner                                  | Not completed on `28a38661`; skipped at the owner's request. On `5886af5e`, one commit earlier: 484 pass, 66 skipped, 1 failed. `28a38661` fixes that failure, confirmed on Windows only |

Failures seen on the way, and what they were:

- **XP after a check-in and undo:** one feature test failed once in the final run and passed when its group was rerun, and in 12 repeats. XP is granted just after a check-in is saved. The likely cause is that the undo landed first on a busy machine, so there was nothing left to reward. That code did not change in this campaign, and the cause was not reproduced.
- **Unit test time limits:** five tests in two runs passed their 5-second limit while browser suites ran alongside. A run on a quieter machine passed in full.
- **Simulations:** 19 failed at setup once because a build replaced their files mid-run. The rerun passed.

**Screenshots:** 44 reference images changed, 22 for Windows and 22 for Linux. Each was reviewed on its own before it was accepted. Comparison stays exact, with no tolerance added.

**GitHub CI is red on this branch.** It stops at the dependency audit because of an advisory in `plist` (GHSA-rwwr-mcmf-whxp), which `main` shares. The later CI steps therefore did not run there; the same checks ran locally. No exception was added.

## 10. Independent reviews

Four reviewers who did not build the work examined it. None reported a confirmed blocker.

| Review               | Main findings                                                                                                                                                           | Resolution                                          |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Product and design   | Celebrations were larger for less; long dialogs lost their title and Close; one habit had two looks; links opened Settings at the top; red read as failure              | Fixed                                               |
| Accessibility        | Closing a sheet could reset the app and erase a draft; unnamed monument dialog; selected states not announced; focus lost after completing an item; large-text overflow | Fixed, apart from some mid-word breaks at 200% text |
| Data and correctness | Portions filled the saved-meal list; forgotten Focus sessions logged the whole night; clock changes lost sessions; Workout unit mismatch                                | Fixed, apart from Workout, which is out of scope    |
| Engineering          | Today ignored the saved Focus length; a simulation used old labels; festivals hidden on Today; stale docs                                                               | Fixed                                               |

**Independent verification.** After those fixes, a fresh verifier tested the finished app and compared it with the original. It found no data loss, duplicates or wrong totals. It did find these faults:

| Fault                                                          | Compared with the original | Resolution                          |
| -------------------------------------------------------------- | -------------------------- | ----------------------------------- |
| The offline notice hid Passport, Themes and Settings on phones | Worse                      | Fixed: the notice has its own strip |
| "Good afternoon" ran under Start Focus at some widths          | New                        | Fixed                               |
| Focus reported the session total as time away                  | New                        | Fixed: it states the total only     |
| Habits filled the screen while work was open, and repeated it  | Same                       | Fixed: one shared rule              |
| Reordering a task to an end lost keyboard focus                | Same                       | Fixed                               |

**Second verification.** Another fresh verifier rechecked those five fixes. Four held. The celebration rule failed: a matured plant or a reload could repeat it, and raising a finished habit's target still counted that habit as done. All three were fixed with tests that failed on the earlier build.

**Third verification.** A third fresh verifier tested the final code (`28a38661`) with their own scenarios on phone and desktop. They could not produce a second full screen in one day, a false "All done today!" or lost data. The Focus message and the next-day reset also held. They reported three smaller points:

| Finding                                                                                                          | Compared with the original        | Resolution                                                |
| ---------------------------------------------------------------------------------------------------------------- | --------------------------------- | --------------------------------------------------------- |
| Completing a task linked to a habit saves the habit's progress, but Today shows the old count until it refreshes | Same logic, from reading the code | Deferred: only affects people who already have link rules |
| Ticking the 19th and 20th tasks within a few milliseconds shows the wrong plant stage and skips "Matured!"       | Same logic, from reading the code | Deferred: saved data is correct                           |
| The message for finishing the day on Tasks names the plant but not its stage                                     | New message                       | Accepted: the page header shows the stage                 |

## 11. Limitations and deferred work

- **Not verified:** Android and iOS devices, real screen readers, real system text scaling, Safari, and two real browser tabs. The Android (Maestro) flows were updated for the new labels but not run.
- **Large text:** at 200%, some words break mid-word (Today's greeting, habit names, the Conservatory title) and the bottom menu labels crowd each other, with about 15 px of sideways scroll at 390 px (102 px in the original).
- **Meal names:** a name that really ends in "×2" is read as two servings when reused.
- **Save messages:** "Not saved" can appear if a save worked but the refresh after it failed. A failed pantry log says "not saved" twice.
- **Focus from Today:** the button still reads "Start 25m Focus" while a session is running. Pressing it safely opens that session. Unchanged from the original.
- **Focus finish:** ending a Focus session still shows its own full-screen confirmation, separate from the once-a-day celebration.
- **Monument message:** ticking several habits very quickly can lose the "Monument collected" message. The monument is still collected.
- **Plants:** ticking the 19th and 20th tasks within a few milliseconds shows the wrong stage and loses the "Matured!" message. Saved progress is correct. The original has the same logic.
- **Linked habits:** completing a task that is linked to a habit saves the habit's progress, but Today keeps showing the old count until it refreshes. Nothing is counted twice. The original has the same logic, and no current screen creates these links.
- **History:** reloading inside Settings and then closing it leaves one extra Back step.
- **Old audit specs:** a few optional screenshot-audit specs still target the old screens.
- **Unused code:** `core/ui/Switch.tsx` was no longer used by any screen and was removed at closeout.

Decisions for the owner:

1. Settings now follows the studio's light or dark look until a mode is chosen. Older code called the dark default "owner-approved".
2. The desktop menu no longer shows habit and task counts.
3. New habits default to once a day with no unit; the old default was 8 glasses.
4. Habits no longer fills the screen when three quarters of the day's habits are done. The monument is still collected then, with a message; the full-screen celebration waits until everything due is done. Tasks reports a finished day in a message.

## 12. Git

- Branch: `campaign/expressive-simplicity`, pushed to `origin`.
- Base: `main` at `d7ed041c`, unchanged.
- Application code ends at `28a38661`: 56 commits, 245 files changed, 15784 insertions(+), 11784 deletions(-). Commits after it change documents only.
- No pull request was opened. Nothing was merged or deployed.
- Four helper worktrees remain and were not removed: `c2-daily`, `c2-focus`, `c2-secondary`, `c2-settings`. Their commits are all in the campaign branch.

Run `git log --oneline d7ed041c..campaign/expressive-simplicity` for the full list.

## 13. Recommended next

1. Fix the Workout kg/lb mismatch, because it saves wrong data.
2. Resolve the `plist` security advisory that turns CI red on `main` as well.
3. Test on real Android and iOS devices with system text scaling and a screen reader.
4. Refresh Today when a linked task updates a habit.
5. Bring habit reminders and paused habits into the current interface.
6. Tidy text wrapping at 200%.
