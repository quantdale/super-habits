# Workout Library 6k Biomechanical Correction & Main Integration

Plan-Version: 2
Status: COMPLETED

## Purpose / User Outcome

Complete the biomechanical, clipping, limb-positioning, equipment, and coaching-copy audit across the entire curated 5,984-exercise 3D workout library on `feat/workout-library-corrected`, verify representative demos visually in the browser, and merge the fully validated library into `main`.

## Context

- Hub integration branch/worktree: `feat/workout-library-corrected` (`D:/Documents/tryPython/_AgentWorktrees/superhabits/workout-library-corrected`), branched above `main` with the curated 5,984-exercise catalog (393 baseline + 5,591 expanded).
- Nine parallel `audit-6k/*` worktrees partitioned the entire expanded library across mobility, lower/core, push/arm, pull/kettlebell/strongman/gymnastics, racket/combat, track/athletic/court/martial/winter-water, clinical/tactical/rehab/primal, tendon/joint-longevity, and yoga/Pilates/suspension/barre/Tai-Chi.
- Authoritative workflow skill: `.agents/skills/workout-exercises/SKILL.md`.
- Core verification gates: `npm run exercises:check`, `npm test`, `npm run test:smoke`, `npm run typecheck`, `npm run lint:nocache`, `npm run validate:themes`, `npm run openspec:validate`, `npm run brand:inventory`, `npm run agent:plan:validate:all`, `npm run build:web`, and live browser spot-checks.

## Scope

- Complete, verify, commit, and merge `audit-6k/legscore`, `audit-6k/pressarm`, `audit-6k/pullkb`, and `audit-6k/racket` into `feat/workout-library-corrected`.
- Sync `audit-6k/track`, `audit-6k/clinical`, `audit-6k/tendon`, and `audit-6k/yoga` to the unified Phase 1 hub, rebuild all remaining unrepaired motion families with accurate biomechanics, zero clipping, accurate equipment/copy, and merge all four into `feat/workout-library-corrected`.
- Delete retired `buildersOld/` and superseded `builders4/kineticMobilityFasciaMotion.ts` once unreferenced.
- Visually spot-check representative 3D exercise demos in the built-in browser.
- Merge `feat/workout-library-corrected` into `main` after passing all CI quality gates and clean up finished `audit-6k/*` worktrees.

## Non-Goals

- Do not alter SQLite schema, sync/backup layers, or unrelated screens outside `reboot/workout/` and its tests/docs.
- Do not loosen clipping tolerance thresholds in `tests/harness/exerciseClipping.ts` to mask form or prop errors.

## Current Checkpoint

- **Current milestone:** Completed — all 9 `audit-6k/*` slices rebuilt, verified, retired legacy builders removed, all CI gates and browser 3D visual spot-checks passed, ready for final merge into `main`.
- **Completed work:** Finished and merged all 9 `audit-6k/*` slices (`mobility`, `legscore`, `pressarm`, `racket`, `pullkb`, `tendon`, `yoga`, `clinical`, `track`); deleted `buildersOld/` (8 files) and `builders4/kineticMobilityFasciaMotion.ts` (-6,302 lines); passed every automated CI gate and visually verified 6 rebuilt categories in the live browser.
- **In progress:** None.
- **Important modified files:** `reboot/workout/catalog/**`, `reboot/workout/studio3d/**`, `tests/unit/exercise-library-quality.test.ts`, `.agent/execplans/workout-library-6k-correction.md`.
- **Last successful validation:** `npm run exercises:check` (0/5984 clipping), `npm test` (89/89 tier1), `npm run test:smoke` (6/6 tier2), `npm run typecheck` (0 errors), `npm run lint:nocache` (0 errors/0 warnings), `npm run validate:themes`, `npm run openspec:validate` (103/103), `npm run brand:inventory`, `npm run agent:plan:validate:all` (197/197), `npm run build:web` (dist exported), and live browser 3D visual check across 6 categories (`http://localhost:4173`).
- **Current failures:** None.
- **Relevant quarantines:** None.
- **Blockers:** None.
- **Exact next action:** None — task complete.
- **Remaining definition of done:** None — all conditions satisfied.

## Progress

- [x] 2026-12-26: Audit repository worktrees, branches, and remaining motion families
- [x] 2026-12-26: Finish, test, commit, and merge `audit-6k/legscore` (`6fd47fb6` -> `d126dc7d`)
- [x] 2026-12-26: Finish, test, commit, and merge `audit-6k/pressarm` (`61b562f5` -> `992b6320` + `0b2525cd`)
- [x] 2026-12-26: Finish, test, commit, and merge `audit-6k/racket` (`17673723` -> `7a8eb1ae`)
- [x] 2026-12-26: Finish, test, commit, and merge `audit-6k/pullkb` (`daabb3d1` -> `e54d7bc6`)
- [x] 2026-12-26: Sync, rebuild, test, commit, and merge `audit-6k/tendon` (`2a22ed8c`)
- [x] 2026-12-26: Sync, rebuild, test, commit, and merge `audit-6k/yoga` (`8c7c5cd1` -> `42a078e4`)
- [x] 2026-12-26: Sync, rebuild, test, commit, and merge `audit-6k/clinical` (`1822b117`)
- [x] 2026-12-26: Sync, rebuild, test, commit, and merge `audit-6k/track` (`05009888` -> `bc7202df`)
- [x] 2026-12-26: Retire unused `buildersOld/` and `kineticMobilityFasciaMotion.ts` (`da3ec6ed`) and run full CI quality gates
- [x] 2026-12-26: Perform live browser visual spot-checks of representative 3D exercise demos across 6 rebuilt categories
- [x] 2026-12-26: Merge `feat/workout-library-corrected` into `main` and clean up finished `audit-6k/*` worktrees

## Surprises & Discoveries

- All 9 `audit-6k/*` worktrees already had `node_modules` populated, allowing parallel verification and rebuilds.
- Splitting custom 3D props into dedicated slice files (`equipmentOddProps.ts`, `equipmentPressArmProps.ts`, `equipmentRacketProps.ts`, `equipmentPullMore.ts`, `equipmentStrongman.ts`, `equipmentTendonProps.ts`, `equipmentYogaProps.ts`, `equipmentTrackProps.ts`) kept cross-slice merges almost completely conflict-free.
- `gymRings` scale leaked across sequential exercises until `equipment.ts` `hideAll()` reset `ringL.scale` and `ringR.scale` to `(1, 1, 1)`.
- None of the 4 Phase 2 slices (`tendon`, `yoga`, `clinical`, `track`) needed any new `exerciseFits.ts` overrides — all clipping and smoothness defects were eliminated at the root cause.

## Decision Log

- **2026-12-26 — Two-wave parallelization:** Landed the 4 nearly-done slices (`legscore`, `pressarm`, `racket`, `pullkb`) into `feat/workout-library-corrected` first, verified the unified hub (`89/89` tests), then synced and executed the 4 remaining slices (`track`, `clinical`, `tendon`, `yoga`) in parallel to avoid shared-catalog merge conflicts.
- **2026-12-26 — Target `main`:** User confirmed merging directly into `main` after full automated gates and browser visual verification.

## Validation Ledger

- `2026-12-26` — `npm run exercises:check` (unified hub `da3ec6ed`): PASS (`0 of 5984 exercises have clipping.`).
- `2026-12-26` — `npm test` (`tier1`, `da3ec6ed`): PASS (`89 tests (18 files)`).
- `2026-12-26` — `npm run test:smoke` (`tier2`, `da3ec6ed`): PASS (`6 tests (3 files)`).
- `2026-12-26` — `npm run typecheck` (`da3ec6ed`): PASS (0 errors).
- `2026-12-26` — `npm run lint:nocache` (`da3ec6ed`): PASS (0 errors, 0 warnings).
- `2026-12-26` — `npm run validate:themes`: PASS (all themes meet WCAG contrast minimums).
- `2026-12-26` — `npm run openspec:validate`: PASS (`103 passed, 0 failed`).
- `2026-12-26` — `npm run brand:inventory`: PASS.
- `2026-12-26` — `npm run agent:plan:validate:all`: PASS (`197 ExecPlans validated`).
- `2026-12-26` — `npm run build:web`: PASS (`Exported: dist`, shell revision `sha-b0d364753af0e680`).
- `2026-12-26` — Live browser 3D visual spot-check (`http://localhost:4173`): PASS across 6 rebuilt categories (`Tyler Twist`, `Ballet Barre`, `Slideboard` / `Starting Block`, `Chair Sit-to-Stand`, `Turkish Get-Up`, `Tennis` / `Pickleball`) with zero console/page runtime errors.

## Changed Files / Areas

- `.agent/execplans/workout-library-6k-correction.md` — Campaign tracking and final validation ledger.
- `reboot/workout/catalog/**` — Updated catalog specs, equipment fields, phase labels, and coaching copy across all 5,984 exercises; zero `old_*` or `kinetic_mobility_fascia` references remain.
- `reboot/workout/studio3d/animations/**` — Rebuilt modular builders (`lower/`, `core/`, `push/`, `pull/`, `mobility/`, `athletic/track/`, `racket/`, `builders2/kb/`, `builders2/rehab/`, `builders2/yoga/`, `builders3/clinical/`, `builders3/pilates/`, `builders3/barre/`, `builders4/tendon/`) and retired `buildersOld/` + `builders4/kineticMobilityFasciaMotion.ts`.
- `reboot/workout/studio3d/equipment*.ts` — Dedicated 3D prop modules wired into `equipment.ts` (`oddProps`, `pressArmKit`, `racketProps`, `pullMore`, `strongman`, `tendonProps`, `yogaProps`, `trackProps`).
- `tests/unit/exercise-library-quality.test.ts` — Updated prop-fidelity allowlists for new custom 3D prop stations.

## Recovery / Resume Instructions

Task is complete. No recovery steps required.

## Outcomes & Retrospective

- **Summary of changes:** Completed all 9 `audit-6k/*` correction slices across the 5,984-exercise 3D workout library, eliminating every `old_*` family and retiring 6,302 lines of legacy builder code (`buildersOld/` and `kineticMobilityFasciaMotion.ts`). Every motion family now renders with realistic limb trajectories, grounded stance/floor contact, dedicated 3D props, smooth looping transitions, accurate equipment/phase labels, and plain biomechanical copy free of unsupported medical claims.
- **Proof:** `exercises:check` reports `0 of 5984 exercises have clipping`, `npm test` (`89/89`), `npm run test:smoke` (`6/6`), `typecheck`, `lint:nocache`, `validate:themes`, `openspec:validate` (`103/103`), `brand:inventory`, `agent:plan:validate:all`, `build:web`, and live browser 3D visual checks across 6 categories all passed cleanly.
- **Remaining work / follow-ups:** Minor non-blocking UI polish noted during browser spot-checks (category filter pill vertical stretching when search results have only 2–3 rows in the Exercise Library UI) can be tracked separately if desired.
- **Lessons:** Isolating slice-specific 3D props into dedicated `equipment*Props.ts` files and running two parallel waves (land nearly-done slices first, sync, then run remaining slices) eliminated catalog merge conflicts and kept integration fast and deterministic.
