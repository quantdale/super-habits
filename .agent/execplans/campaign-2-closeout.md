# ExecPlan: Campaign 2 closeout

Plan-Version: 2
Status: ACTIVE

## Purpose / User Outcome

Ship Campaign 2 (Expressive simplicity) correct and verified: remaining defects fixed, `main` updated, production serving the merged commit, repository clean. Owner authorized fixes, merge, push, production deployment and safe cleanup on 2026-12-23.

## Context

Redesign: `openspec/changes/expressive-simplicity/` (report section 11 lists the open limitations). Integration branch `release/campaign-2-closeout` in `D:/Documents/tryPython/_AgentWorktrees/superhabits/campaign-2` starts at `campaign/expressive-simplicity` c8124c17 plus `fix/plist-advisory` 92b11d3c. Lanes reuse sibling worktrees: `c2-settings` (closeout/store), `c2-secondary` (closeout/nutrition), `c2-daily` (closeout/daily), `c2-focus` (closeout/shell). Toolchain in Git Bash: `export PATH="$HOME/AppData/Local/tools/node-v22.23.2-win-x64:$PATH"`. Evidence and the two-slot limiter `heavy.sh`: `D:/Documents/tryPython/_AgentArtifacts/superhabits/sessions/20261223-claude-campaign2-closeout/`.

## Scope

Save/refresh feedback, workout weight units, linked-habit refresh, meal names ending in "×N", Focus wording on Today, progression feedback, Settings history, 200% text and narrow layouts, Android flows, independent review, full gates, merge, production verification, cleanup, final report.

## Non-Goals

No redesign, schema change, cloud enablement, paid builds, Workout animation, choreography, mannequin or library work. No historical weight rewritten. Protected tags, `origin/backup/*`, `origin/design/*` and offline references stay.

## Current Checkpoint

- Current milestone: verify the integrated candidate, then merge.
- Completed: every correctness, large-text and Android lane is merged at 4774f8fe. Reviews: security, progress and data integrity accepted; UX SHIP; engineering MERGE AFTER FIXES, where the only fix is a full browser run on the final commit.
- In progress: accessibility recheck, an independent Android run and the iOS simulator subset.
- Important modified files: see `git diff d7ed041c...release/campaign-2-closeout`.
- Last successful validation: 4774f8fe clean `npm ci`, typecheck, lint and `npm run build:e2e`: PASS.
- Current failures: None.
- Relevant quarantines: Workout overhaul remains parked.
- Blockers: None.
- Exact next action: Read the pull request's Linux jobs, the accessibility recheck and the Android report. Merge with a merge commit only when all pass on the final commit, then verify production.
- Remaining definition of done: Linux CI green on the final commit, merged to `main`, production verified, cleanup and report finished.

## Progress

- [x] Reconcile branches, worktrees, CI and open pull requests.
- [x] Merge the security correction and verify a clean install.
- [x] Correctness lanes with regression tests.
- [x] Large-text and responsive fixes.
- [x] Android verification and flow updates.
- [ ] Independent reviews and corrections.
- [ ] Full gates and Linux CI on the exact candidate.
- [ ] Merge, production verification.
- [ ] Cleanup, archive and report.

## Surprises & Discoveries

- `refreshAll` drops its whole result when any slice refresh starts after it, so the refresh a linked action asks for is discarded by the task slice that follows. Likely cause of the stale habit count.
- iOS simulator E2E runs free on GitHub's macOS runners (`ios-native-e2e.yml`, public repository). EAS builds are paid and not used.

- `ios-native-e2e.yml` asked for scheme `SuperHabits`; Expo generates `superhabits` from app.json. Same on `main`, and no successful run was found. The workflow now reads the name from the workspace.
- Android (API 36) showed defects the browser cannot: function-valued `Pressable` styles are dropped, the Workout hero hides the routines, the keyboard covers inputs, and Settings steppers have no symbol.
- Six `domutils` advisories were published on 2026-12-22 and failed the audit on every branch, including `main`. Only `react-native-svg/css` uses it and no bundle contains it; `css-select` 7.0.0 brings the patched release.
- A monument chosen and completed on a festival day disappeared the next day, in production too. The next affected dates are 24 and 25 December.
- Firefox showed no icons, in production too: `expo-font` rewrote its style element for each font, which dropped a load in progress. Fixed in `patches/expo-font+55.0.8.patch`.
- Android can report a live SQLite statement as released (expo/expo#50939). The refusal comes before any SQL runs, so `core/db/releasedStatementRetry.ts` repeats the call.
- Portable files omit sealed monument stamps, festival choices, plant species, water cups and an unfinished Focus session. Production does too.

## Decision Log

- 2026-12-23 — One owner per file set; the shared store belongs to one lane, so a post-commit refresh failure is handled once for every caller.
- 2026-12-23 — An active workout keeps the unit it started with. Nothing stored is converted.
- 2026-12-23 — Portions written by the app end in an invisible U+200B, so a typed "×2" is never read as a portion. No schema change; if the mark is lost the meal is reused at its full amounts.
- 2026-12-23 — Android defects are fixed in this closeout as bugs. The Workout change is limited to the hero height.
- 2026-12-23 — The species of each plant after the 24th is recorded in the existing preferences JSON. No schema change; older plants keep the default because the choice was never stored.
- 2026-12-23 — Staying in a task field after Enter applies to browsers only. On a phone it would keep the keyboard open and the dock hidden.

## Validation Ledger

- 2026-12-23 — `npm ci` on Node 22.23.2 / npm 10.9.8: PASS. `node scripts/audit-runtime-deps.mjs`: PASS, 0 high or critical. `npm ls plist`: only 5.2.2 under simple-plist.
- 2026-12-23 — c7e25060: typecheck, lint, impact map, five release guards PASS; `npm run qa:integration` 1090 passed, 2 skipped. Unit suite 3731 passed, 1 timed out under load (`workoutMotionQaGate`), 13/13 alone.
- 2026-12-23 — ec2123b5, 1ef4e966, ffadc612: Linux CI PASS, including the runtime audit and the full unit and integration suites.
- 2026-12-23 — 4e4d8e2a on an API 36 emulator: 16 of 16 Android flows PASS, 0 errors in 100 cold starts.
- 2026-12-23 — ffadc612 full Linux browser run 51227952016: 550 passed, 66 skipped, 1 failed (the Rhythm image, whose count the change corrected; baseline updated after viewing).
- 2026-12-23 — 5478b7d0: production to candidate and back in one browser profile, no rows lost; PWA update both ways PASS.

## Changed Files / Areas

- `reboot/`, `features/settings/`, `e2e/`, `tests/`, `.maestro/`, `openspec/changes/expressive-simplicity/`.

## Recovery / Resume Instructions

1. Read `AGENTS.md`, this plan, and `git worktree list`; in the campaign-2 worktree run `npm run agent:resume -- --plan .agent/execplans/campaign-2-closeout.md`.
2. For each `closeout/*` branch run `git log --oneline release/campaign-2-closeout..<branch>` and merge what is missing.
3. Follow Exact next action.

## Outcomes & Retrospective

- Status: In progress.
