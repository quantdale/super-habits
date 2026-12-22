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

- Current milestone: correctness and layout lanes.
- Completed: reconciliation; integration branch; clean `npm ci`; runtime audit green.
- In progress: store, nutrition, daily, shell and native lanes.
- Important modified files: see `git diff c8124c17...release/campaign-2-closeout`.
- Last successful validation: `node scripts/audit-runtime-deps.mjs` with 0 high or critical on 2026-12-23.
- Current failures: None.
- Relevant quarantines: Workout overhaul remains parked.
- Blockers: None.
- Exact next action: Collect each lane's commits, merge them into `release/campaign-2-closeout`, then run `npm run qa:fast`.
- Remaining definition of done: lanes merged, reviews resolved, full gates and Linux CI green, merged to `main`, production verified, cleanup and report finished.

## Progress

- [x] Reconcile branches, worktrees, CI and open pull requests.
- [x] Merge the security correction and verify a clean install.
- [ ] Correctness lanes with regression tests.
- [ ] Large-text and responsive fixes.
- [ ] Android verification and flow updates.
- [ ] Independent reviews and corrections.
- [ ] Full gates and Linux CI on the exact candidate.
- [ ] Merge, production verification.
- [ ] Cleanup, archive and report.

## Surprises & Discoveries

- `refreshAll` drops its whole result when any slice refresh starts after it, so the refresh a linked action asks for is discarded by the task slice that follows. Likely cause of the stale habit count.
- iOS simulator E2E runs free on GitHub's macOS runners (`ios-native-e2e.yml`, public repository). EAS builds are paid and not used.

## Decision Log

- 2026-12-23 — One owner per file set; the shared store belongs to one lane, so a post-commit refresh failure is handled once for every caller.
- 2026-12-23 — An active workout keeps the unit it started with. Nothing stored is converted.

## Validation Ledger

- 2026-12-23 — `npm ci` on Node 22.23.2 / npm 10.9.8: PASS. `node scripts/audit-runtime-deps.mjs`: PASS, 0 high or critical. `npm ls plist`: only 5.2.2 under simple-plist.

## Changed Files / Areas

- `reboot/`, `features/settings/`, `e2e/`, `tests/`, `.maestro/`, `openspec/changes/expressive-simplicity/`.

## Recovery / Resume Instructions

1. Read `AGENTS.md`, this plan, and `git worktree list`; in the campaign-2 worktree run `npm run agent:resume -- --plan .agent/execplans/campaign-2-closeout.md`.
2. For each `closeout/*` branch run `git log --oneline release/campaign-2-closeout..<branch>` and merge what is missing.
3. Follow Exact next action.

## Outcomes & Retrospective

- Status: In progress.
