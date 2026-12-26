# Workout Library 6k Biomechanical Correction & Main Integration

Plan-Version: 2
Status: ACTIVE

## Purpose / User Outcome

Complete the biomechanical, clipping, limb-positioning, equipment, and coaching-copy audit across the entire curated 5,984-exercise 3D workout library on `feat/workout-library-corrected`, verify representative demos visually in the browser, and merge the fully validated library into `main`.

## Context

- Hub integration branch/worktree: `feat/workout-library-corrected` (`D:/Documents/tryPython/_AgentWorktrees/superhabits/workout-library-corrected`), currently at `de32613e` (after merging `audit-6k/mobility`).
- Nine parallel `audit-6k/*` worktrees were created from `ab9f3eb9` to repair all remaining `old_*` builders and wave 2–4 motion builders:
  - Done & merged: `audit-6k/mobility` (`old_mobility_balance`, `kinetic_mobility_fascia`).
  - Nearly done (unmerged, dirty WIP): `audit-6k/legscore`, `audit-6k/pressarm`, `audit-6k/pullkb`, `audit-6k/racket`.
  - Started (uncommitted WIP): `audit-6k/track` (`old_spatial_athletic`, `track_court_martial`).
  - Not started (clean at `ab9f3eb9`): `audit-6k/clinical` (`clinical_tactical`, `rehab_primal`), `audit-6k/tendon` (`tendon_joint_longevity`), `audit-6k/yoga` (`yoga_pilates`, `pilates_suspension`, `barre_taichi`).
- Authoritative workflow skill: `.agents/skills/workout-exercises/SKILL.md`.
- Core verification gates: `npm run exercises:check`, `npm test`, `npm run test:smoke`, `npm run typecheck`, `npm run lint:nocache`, `npm run build:web`, and live browser spot-checks.

## Scope

- Complete, verify, commit, and merge `audit-6k/legscore`, `audit-6k/pressarm`, `audit-6k/pullkb`, and `audit-6k/racket` into `feat/workout-library-corrected`.
- Sync `audit-6k/track`, `audit-6k/clinical`, `audit-6k/tendon`, and `audit-6k/yoga` to the updated hub, rebuild all remaining unrepaired motion families with accurate biomechanics, zero clipping, accurate equipment/copy, and merge all four into `feat/workout-library-corrected`.
- Delete retired `buildersOld` and superseded wave-builder code once unreferenced.
- Visually spot-check representative 3D exercise demos in the built-in browser.
- Merge `feat/workout-library-corrected` into `main` after passing all CI quality gates and clean up finished `audit-6k/*` worktrees.

## Non-Goals

- Do not alter SQLite schema, sync/backup layers, or unrelated screens outside `reboot/workout/` and its tests/docs.
- Do not loosen clipping tolerance thresholds in `tests/harness/exerciseClipping.ts` to mask form or prop errors.

## Current Checkpoint

- **Current milestone:** Phase 2 — Rebuilding and verifying the 4 remaining slices (`track`, `clinical`, `tendon`, `yoga`) in parallel on top of the unified Phase 1 hub (`e54d7bc6`).
- **Completed work:** Finished, verified (`exercises:check` = 0/5984 clipping, `typecheck` = 0 errors), and merged `audit-6k/legscore`, `audit-6k/pressarm`, `audit-6k/racket`, and `audit-6k/pullkb` into `feat/workout-library-corrected` (`e54d7bc6`); synced all 4 Phase 2 worktrees to `e54d7bc6`. Only `old_spatial_athletic` (179 entries) remains in `buildersOld`.
- **In progress:** Running full `npm test` on `feat/workout-library-corrected` (`e54d7bc6`) while 4 parallel subagents rebuild, test, and commit `audit-6k/track`, `audit-6k/clinical`, `audit-6k/tendon`, and `audit-6k/yoga`.
- **Important modified files:** `.agent/execplans/workout-library-6k-correction.md`, `reboot/workout/studio3d/equipment.ts`, `reboot/workout/studio3d/exerciseFits.ts`, `tests/unit/exercise-library-quality.test.ts`, plus all merged Phase 1 catalog & animation modules.
- **Last successful validation:** `npm run typecheck` (0 errors) and `npm run exercises:check` (0 of 5984 clipping) on `feat/workout-library-corrected` (`e54d7bc6`).
- **Current failures:** None.
- **Relevant quarantines:** None.
- **Blockers:** None.
- **Exact next action:** Verify `npm test` passes on `e54d7bc6`, then receive and merge `track`, `clinical`, `tendon`, and `yoga` into `feat/workout-library-corrected` as each finishes.
- **Remaining definition of done:**
  - All 8 remaining `audit-6k/*` slices merged into `feat/workout-library-corrected` with zero `old_*` families remaining.
  - Retired `buildersOld` files removed cleanly.
  - `npm run exercises:check`, `npm test`, `npm run test:smoke`, `npm run typecheck`, `npm run lint:nocache`, `npm run build:web`, and `npm run agent:plan:validate` all pass.
  - Visual browser spot-checks completed across major workout categories.
  - Merged into `main` cleanly and finished `audit-6k/*` worktrees cleaned up.

## Progress

- [x] 2026-12-26: Audit repository worktrees, branches, and remaining motion families
- [x] 2026-12-26: Finish, test, commit, and merge `audit-6k/legscore` (`6fd47fb6` -> `d126dc7d`)
- [x] 2026-12-26: Finish, test, commit, and merge `audit-6k/pressarm` (`61b562f5` -> `992b6320` + `0b2525cd`)
- [x] 2026-12-26: Finish, test, commit, and merge `audit-6k/pullkb` (`daabb3d1` -> `e54d7bc6`)
- [x] 2026-12-26: Finish, test, commit, and merge `audit-6k/racket` (`17673723` -> `7a8eb1ae`)
- [ ] Sync, rebuild, test, commit, and merge `audit-6k/track`
- [ ] Sync, rebuild, test, commit, and merge `audit-6k/clinical`
- [ ] Sync, rebuild, test, commit, and merge `audit-6k/tendon`
- [ ] Sync, rebuild, test, commit, and merge `audit-6k/yoga`
- [ ] Retire unused `buildersOld` / legacy wave builders and run full CI quality gates
- [ ] Perform live browser visual spot-checks of representative 3D exercise demos
- [ ] Merge `feat/workout-library-corrected` into `main` and clean up finished worktrees

## Surprises & Discoveries

- All 9 `audit-6k/*` worktrees already have `node_modules` populated, enabling immediate parallel testing and `exercises:check` / `exercises:fix` execution.
- `audit-6k/legscore`, `pressarm`, `pullkb`, and `racket` already eliminated their target `old_*` families in commits and were mid-way through final clipping/polish edits when the prior session hit its usage limit.

## Decision Log

- **2026-12-26 — Two-wave parallelization:** Finish and merge the 4 nearly-done slices (`legscore`, `pressarm`, `pullkb`, `racket`) first before launching the 4 remaining slices (`track`, `clinical`, `tendon`, `yoga`) so shared catalog files (like `legsExpanded2.ts`, `armsExpanded2.ts`, `combatSportsExpanded2.ts`) and `exerciseFits.ts` avoid cross-wave merge conflicts.
- **2026-12-26 — Target `main`:** User confirmed merging directly into `main` once all automated gates and browser visual checks pass.

## Validation Ledger

- Pending Phase 1 completion.

## Changed Files / Areas

- `.agent/execplans/workout-library-6k-correction.md` — Campaign tracking and recovery checkpoint.
- `reboot/workout/catalog/**`, `reboot/workout/studio3d/**`, `tests/unit/exercise-*.test.ts` — Workout catalog, 3D motion builders, equipment, fits, and quality tests across the `audit-6k/*` branches.

## Recovery / Resume Instructions

1. Run `npm run agent:resume -- --plan .agent/execplans/workout-library-6k-correction.md` inside `D:/Documents/tryPython/_AgentWorktrees/superhabits/workout-library-corrected`.
2. Inspect `git worktree list` and `git status --short` across `workout-library-corrected` and remaining `audit-6k/*` worktrees.
3. Reconcile `Current Checkpoint` and continue from `Exact next action`.

## Outcomes & Retrospective

Pending completion.
