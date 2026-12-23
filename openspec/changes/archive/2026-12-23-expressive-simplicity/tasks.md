## 1. Establish the baseline and shared rules

- [x] 1.1 Measure the base branch on disposable local data. Capture first-view screenshots, visible row counts, occlusion, interaction cost and Focus reproductions before editing.
- [x] 1.2 Document the design constitution with measurable hierarchy, artwork, responsive, accessibility and review rules; link it from the agent workflow.
- [x] 1.3 Apply shared controls and layout rules to the mounted shell. Verify dock, rail, Passport, Themes, Settings, Quick Add, history, keyboard and safe areas without Workout-specific changes.

## 2. Put daily work first

- [x] 2.1 Align Today and list counts with local date, effective habit targets and task scope; add tests for partial progress, reversal, future items and rollover.
- [x] 2.2 Put both actionable sections first on Today. Verify empty, one-section, busy, long and finished states, including one whole row of each kind at 390×844.
- [x] 2.3 Lead Habits with two whole rows at 390×844; exercise check-in, management, rest days, history and monument detail.
- [x] 2.4 Lead Tasks with two whole rows at 390×844; exercise capture, filtering, completion, ordering, recurrence, Focus and plant progression.

## 3. Protect Focus intent and time

- [x] 3.1 Separate navigation, actual generic Start 25m and explicit task entry. Test no auto-pin, all eligible tasks, A→B without unpin or reversion, and unlink.
- [x] 3.2 Fit the clock, attribution and actions above the dock at 390×844. Test long titles, non-overlap, presets, soundscapes, logs and safe active/paused controls.
- [x] 3.3 Restore running, paused and overtime V2 sessions without auto-finish. Test interruptions, competing launches, defaults, deliberate discard and legacy recovery isolation.
- [x] 3.4 Verify manual log versus Finish, reassignment, early finish, overshoot, midnight and exactly-once effects using unit, SQLite, failure/retry and reload tests. Update only conflicting V2 interruption expectations.

## 4. Preserve supporting workflows

- [x] 4.1 Simplify Nutrition around intake and logging; verify pantry, hydration, detailed entry, removal, totals and errors.
- [x] 4.2 Simplify Passport around earned progress; verify collection counts, navigation, locked states and detail.
- [x] 4.3 Align Themes and Settings transitions; verify preference persistence, advanced defaults, offline backup and explicit-only assistant configuration without paid calls or real credentials.

## 5. Verify and hand off

- [x] 5.1 Compare matched before/after data at 360×740, 390×844, 430×932, tablet, 1366×768, 1440×900 and large desktop in light and dark. Test bounds, hit targets, keyboard, reading order, large text, reduced motion, loading, errors and performance.
- [x] 5.2 Run impact-mapped QA including fast, integration, timezone, themes, hermetic web, journeys, visual, simulation and applicable native and broad regression gates. Preserve failures and record unavailable checks separately. Native device flows were not run; see section 11 of implementation-report.md.
- [x] 5.3 Obtain independent product, accessibility and engineering review; fix material findings, repeat verification and justify any visual baseline changes with evidence.
- [x] 5.4 Validate OpenSpec and the ExecPlan, check server hygiene, publish the comparison and report on the verified non-main branch. Leave merge to the owner.

## 6. Closeout

- [x] 6.1 Correct the open limitations: save and refresh feedback, workout units, linked counts, meal portions, Focus wording, progression feedback and Settings history, each with a regression test.
- [x] 6.2 Fit 200% text, 400% zoom and long names, and correct the Android defects found on a device.
- [x] 6.3 Obtain independent security, data, UX, accessibility and engineering reviews and resolve material findings.
- [x] 6.4 Pass the full Linux CI on the final commit and merge to `main`. The owner ended further checks on 2026-12-23: iOS flows and the last Android recheck were not run.
