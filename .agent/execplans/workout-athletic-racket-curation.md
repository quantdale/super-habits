# ExecPlan: Pro-Tour Tennis & Pickleball Athleticism, Mobility, Tendon Longevity & Quality-First Curation

Plan-Version: 2
Status: COMPLETED

## Purpose / User Outcome

Transform SuperHabits' 3D workout library on an isolated branch (`feat/workout-athletic-racket` off `91e32bae`) from an arbitrary power-of-two count-driven expansion into a **quality-first, biomechanically accurate athletic performance, functional mobility, and tendon/joint longevity system** tailored to an athlete training for **pro-level tennis, pickleball, and gym performance** while retaining a versatile all-around strength and conditioning foundation. Removed arbitrary count targets (2,048 / 4,096 / 8,192), pruned 2,610 redundant tempo/pause/1.5-rep/myo-rep micro-clones and off-focus count-padding filler, repaired 100% of all 307 physics-detected 3D stance/symmetry/prop defects (`307 → 0`), and introduced 3 bespoke 3D biomechanical motion builders (`builders4/`, 70 purpose-built postures) powering 402 flagship Pro-Tour Tennis, Pickleball, Hard-Court Deceleration, Rotational Power, Tendon/Joint Longevity, and Kinetic-Chain Mobility drills — resulting in an organic, zero-defect library of **5,984** 3D exercises.

## Context

- Base commit: `91e32bae` (`feat/workout-library-8192`).
- Isolated worktree & branch: `D:/Documents/tryPython/_AgentWorktrees/superhabits/workout-athletic-racket` on `feat/workout-athletic-racket`.
- Sibling worktrees left strictly untouched: `main`, `feat/workout-library-2048`, `feat/workout-library-4096`, `feat/workout-library-8192`, `redesign/quiet-interface`, and all 7 `audit-2048/*` worktrees.
- Empirical 3D audit baseline (`defect_ledger.json` across 8,192 items): 58 kneeling exercises standing upright (`pelvisY > 0.78`), 70 unilateral/alternating hand exercises moving bilaterally, 58 unilateral/split lower-body exercises with symmetric feet, 11 bodyweight floor/sleeper exercises displaying stray parallettes/dumbbells, and 110 exercises missing declared 3D equipment props (`swissBall`, `medicineBall`, `dumbbells`, `kettlebell`). All 307 defects were reduced to **0** across all 5,984 exercises.
- Subagent constraint honored: All parallel subagents ran strictly on `Model: 'inherit'` (Carbon High); zero `Hydrogen` models invoked.

## Scope

- Built and verified 3 bespoke 3D biomechanical motion builder modules under `reboot/workout/studio3d/animations/builders4/` (70 new postures):
  1. `tennisPickleballProMotion.ts` (26 Pro-Tour Tennis stroke/serve/footwork, Pro-Tour Pickleball NVZ/Cossack-dink/2H-roll/firefight/transition-reset/3rd-shot-drive/Erne/ATP/Scorpion, Hard-Court Deceleration/Cutting & Rotational Med-Ball Scoop/Catch postures)
  2. `tendonJointLongevityMotion.ts` (24 Racket Elbow/Forearm/Wrist Tyler-Twist/Offset-Hammer/Deviation/Extensor-Iso-Eccentric/Nerve-Glide, Cuff 90-90 Deceleration/True-Bodyweight-Sleeper/Powell/Foam-Roller-Serratus/Prone-Incline-YTWL, Patellar Spanish/Single-Leg-Slant-Board, Bent-Knee Soleus/Rathleff/4-Way-Ankle-Band/Short-Foot/Copenhagen/Single-Leg-Wall-Sit/Single-Leg-Hip-Thrust-Bridge, and True-Half-Kneeling/True-Tall-Kneeling/Swiss-Ball/Floor-Compression defect-repair postures)
  3. `kineticMobilityFasciaMotion.ts` (20 Hip 90/90 Switch & IR Lift-Off/Airplane/CARs, T-Spine Open-Book/Bretzel/World's-Greatest/Quadruped-Reach-Through, Ankle Knee-to-Wall Glide, Quadruped 360° Wrist Orbits, Active Pigeon/Cossack/Couch, Fascial Spiral/Elastic Pogo Hops, Inchworm-to-Updog, and Pin-and-Stretch Foam-Roller/Lacrosse-Ball MFR postures)
- Upgraded `expanded/types.ts`, `expanded2/types.ts`, and `expanded3/types.ts` (plus `studio3d/animations/expanded{,2,3}/index.ts`) to accept `MotionBuilderSpec4` so existing retained exercises directly leverage `builders4/` postures.
- Executed 8 parallel Curation & Biomechanical Repair packs across all 8 `BodyPartCategory` domains (`8,192 → 5,582` retained, pruning 2,610 redundant micro-clones/proxies and repairing/upgrading 500+ existing 3D animations to `0` stance/symmetry/prop defects).
- Authored 4 flagship Pro-Tour packs under `reboot/workout/catalog/athleticRacket/` (+402 bespoke 3D drills: 108 Pro Tennis & Pickleball Court drills, 94 Hard-Court Deceleration / Rotational Power / Single-Leg S&C drills, 108 Tendon & Joint Longevity drills, and 92 Functional Mobility / Active FRC / Fascia drills), bringing the organic curated total to **5,984** exercises.
- Regenerated `reboot/workout/studio3d/exerciseFits.ts` (`0` orphaned fits, `0` clipping across all 5,984 exercises) and replaced arbitrary power-of-two count assertions in `tests/unit/exercise-library-quality.test.ts` with 3D stance/symmetry/prop physics invariants and racket/athletic/tendon/mobility depth gates.

## Non-Goals

- Did not chase any predetermined or power-of-two exercise count; organic curation yielded 5,984 distinct, quality-verified exercises.
- Did not modify `main`, `feat/workout-library-2048`, `feat/workout-library-4096`, `feat/workout-library-8192`, or any `audit-2048/*` worktree.
- Did not invoke any `Hydrogen` subagent model.
- Did not relax clipping, smoothness, or alias test tolerances.

## Current Checkpoint

- Current milestone: COMPLETED — All 6 milestones completed, verified across all automated CI gates and live Playwright 3D biomechanical inspection.
- Completed:
  - M1: Isolated worktree `workout-athletic-racket` (`feat/workout-athletic-racket`), `npm ci`, empirical 3D physics/redundancy audit (`307` defects cataloged).
  - M2: Built and verified `builders4/` (70 bespoke 3D postures) and wired `athleticRacket/` into catalog, animation registry, biomechanics solver, and rep timing.
  - M3: Completed 8 parallel curation/repair packs (`8,192 → 5,582` retained) and 4 flagship Pro-Tour Tennis/Pickleball/Deceleration/Tendon/Mobility packs (`+402` → `5,984` total).
  - M4: Regenerated `exerciseFits.ts` (`0` orphaned keys), verified `0` alias/name collisions (`exercise-names.test.ts`), and confirmed `0` 3D stance/symmetry/stray-prop/missing-prop defects across all 5,984 exercises.
  - M5: Passed `exercises:check` (`0 of 5984`), `typecheck`, Tier 1 `npm test` (`89/89`), Tier 2 `test:smoke` (`6/6`), `lint:nocache`, `validate:themes`, `openspec:validate`, `brand:inventory`, `build:web` (15 MB `dist/`), and `web:hygiene`.
  - M6: Completed live Playwright visual QA of Pro-Tour Tennis, Pickleball, Tyler-Twist Tendon Armor, Single-Leg Spanish Squat, 90/90 Hip Switch, Open-Stance Forehand Med-Ball Scoop, and repaired Half-Kneeling Cable Chop 3D animations; closed browser/server and confirmed `web:hygiene` PASS.
- In progress: None.
- Important modified files: `.agent/execplans/workout-athletic-racket-curation.md`, `reboot/workout/athleticRacketAnimIds.ts`, `reboot/workout/catalog/athleticRacket/*`, `reboot/workout/studio3d/animations/builders4/*`, `reboot/workout/studio3d/animations/athleticRacket/index.ts`, `reboot/workout/catalog/expanded{,2,3}/*`, `reboot/workout/studio3d/exerciseFits.ts`, `tests/unit/exercise-library-quality.test.ts`.
- Last successful validation: 2026-12-25 — `exercises:check` (0/5984 clipping), `typecheck`, Tier 1 `npm test` (89/89), Tier 2 `test:smoke` (6/6), `lint:nocache` (0 warnings), `build:web` (dist/ sha-353bca4202201e45), `web:hygiene` PASS, Playwright 3D visual QA PASS.
- Current failures: None.
- Relevant quarantines: None.
- Blockers: None.
- Condition required to unblock: None.
- Exact resume action after unblock: None.
- Exact next action: None.
- Remaining definition of done: None.

## Progress

- [x] M1: Isolated worktree setup (`feat/workout-athletic-racket`), `npm ci`, and empirical 3D physics/redundancy audit (`defect_ledger.json`)
- [x] M2: Build & pre-flight verify 3 bespoke 3D motion modules (`builders4/`, 70 postures) in parallel + wire `athleticRacket/` plumbing
- [x] M3: Parallel quality-first pruning & 3D defect repair across all 8 body-part domains + 4 flagship Pro-Tour Tennis/Pickleball/Tendon/Mobility packs
- [x] M4: Global deduplication, alias verification (`exercise-names.test.ts`), and 3D physics/stance/prop re-audit (0 defects)
- [x] M5: Full verification (`exercises:check` 0 clipping, Tier 1 `npm test`, Tier 2 `test:smoke`, `typecheck`, `lint:nocache`, `build:web`, `web:hygiene`)
- [x] M6: Live Playwright 3D biomechanical visual inspection, clean commits on `feat/workout-athletic-racket`, ExecPlan completion

## Surprises & Discoveries

- 2026-12-25 — Physics-based 3D evaluation across all 8,192 exercises uncovered 307 objective animation-to-title mismatches (58 kneeling exercises standing upright, 128 unilateral/alternating exercises moving symmetrically, 11 bodyweight floor/sleeper exercises rendering stray parallettes/dumbbells, and 110 exercises missing declared 3D props like Swiss balls and medicine balls). Upgrading these to true `builders4/` postures eliminated 100% of all 307 defects (`0/5,984`).
- 2026-12-25 — Pruning 2,610 redundant micro-clones while adding 70 bespoke 3D postures and 402 flagship athletic/racket/tendon/mobility exercises reduced the production web JS bundle from 18 MB to 15 MB while expanding tennis coverage to 275 drills, pickleball to 191 drills, deceleration to 126 drills, and tendon prehab to 675 drills.

## Decision Log

- 2026-12-25 — Removed arbitrary power-of-two count assertions (`8192`) from `tests/unit/exercise-library-quality.test.ts` and replaced them with physics-based 3D stance/unilateral/prop fidelity assertions and racket-sport/athletic/tendon/mobility coverage assertions.
- 2026-12-25 — Built dedicated `builders4/` postures to power both the 402 new Pro-Tour Tennis/Pickleball/Tendon/Mobility exercises and the biomechanical repair of retained exercises across `expanded/`, `expanded2/`, and `expanded3/`.
- 2026-12-25 — Kept `studioWall` unrotated at its rear `-Z` anchor and `cableTower` on `-X` across all `builders4/` postures so the default `(+X, +Z)` 3/4 camera angle remains completely unobstructed.

## Validation Ledger

- 2026-12-25 — `npm ci` — PASS (all 9 patches applied).
- 2026-12-25 — `npm run exercises:check` — PASS (`0 of 5984 exercises have clipping.`).
- 2026-12-25 — `node --import tsx scratch/verify_curated_library.ts` — PASS (`stance: 0, symmetryHands: 0, symmetryFeet: 0, bodyweightUnexpectedProps: 0, missingProps: 0, orphanedFits: 0, lookupMismatches: 0`).
- 2026-12-25 — `npm run typecheck` (`tsc --noEmit`) — PASS (0 errors).
- 2026-12-25 — `npm test` (Tier 1) — PASS (`89 tests, 18 files`).
- 2026-12-25 — `npm run test:smoke` (Tier 2) — PASS (`6 tests, 3 files`).
- 2026-12-25 — `npm run lint:nocache` (`eslint . --max-warnings 0`) — PASS (0 errors, 0 warnings).
- 2026-12-25 — `npm run validate:themes && npm run openspec:validate && npm run brand:inventory` — PASS.
- 2026-12-25 — `npm run build:web` — PASS (`dist/` exported cleanly, `sha-353bca4202201e45` injected into `dist/sw.js`).
- 2026-12-25 — Live Playwright Visual QA on `dist/` — PASS (verified `Tennis Pinpoint-Stance Trophy Serve to Arabesque Landing Shadow`, `Pickleball Wide Cossack Dink to Center-Seam Cone Push-Back`, `Standing FlexBar-Dowel Tyler Twist Backhand Eccentric`, `Single-Leg Banded Spanish Squat Hold`, `Hands-Free 90/90 Shin-Box Rotational Hip Switch`, `Half-Kneeling High-to-Low Cable Chop`, and `Tennis Open-Stance Forehand Medicine-Ball Scoop Throw & Hip Catch`).
- 2026-12-25 — `npm run web:hygiene` — PASS (`PORT 8081 FREE`, `PORT 8082 FREE`).

## Changed Files / Areas

- `.agent/execplans/workout-athletic-racket-curation.md`
- `reboot/workout/athleticRacketAnimIds.ts`
- `reboot/workout/exerciseLibrary.ts`
- `reboot/workout/exerciseTypes.ts`
- `reboot/workout/catalog/legs.ts`
- `reboot/workout/catalog/athleticRacket/types.ts`
- `reboot/workout/catalog/athleticRacket/index.ts`
- `reboot/workout/catalog/athleticRacket/racketCourtPerformance.ts`
- `reboot/workout/catalog/athleticRacket/athleticPowerSingleLegCore.ts`
- `reboot/workout/catalog/athleticRacket/tendonJointPrehabLongevity.ts`
- `reboot/workout/catalog/athleticRacket/functionalMobilityFascia.ts`
- `reboot/workout/catalog/expanded/types.ts`
- `reboot/workout/catalog/expanded/chestExpanded.ts`
- `reboot/workout/catalog/expanded/backExpanded.ts`
- `reboot/workout/catalog/expanded/shouldersExpanded.ts`
- `reboot/workout/catalog/expanded/armsExpanded.ts`
- `reboot/workout/catalog/expanded/legsExpanded.ts`
- `reboot/workout/catalog/expanded/coreExpanded.ts`
- `reboot/workout/catalog/expanded/cardioSportsExpanded.ts`
- `reboot/workout/catalog/expanded/mobilityRecoveryExpanded.ts`
- `reboot/workout/catalog/expanded2/types.ts`
- `reboot/workout/catalog/expanded2/chestExpanded2.ts`
- `reboot/workout/catalog/expanded2/backExpanded2.ts`
- `reboot/workout/catalog/expanded2/shouldersExpanded2.ts`
- `reboot/workout/catalog/expanded2/armsExpanded2.ts`
- `reboot/workout/catalog/expanded2/legsExpanded2.ts`
- `reboot/workout/catalog/expanded2/coreExpanded2.ts`
- `reboot/workout/catalog/expanded2/combatSportsExpanded2.ts`
- `reboot/workout/catalog/expanded2/yogaPrimalRehabExpanded2.ts`
- `reboot/workout/catalog/expanded3/types.ts`
- `reboot/workout/catalog/expanded3/chestSuspensionBenchExpanded3.ts`
- `reboot/workout/catalog/expanded3/backSuspensionRowingPullExpanded3.ts`
- `reboot/workout/catalog/expanded3/shouldersClubBandThrowExpanded3.ts`
- `reboot/workout/catalog/expanded3/armsGripArmliftingExpanded3.ts`
- `reboot/workout/catalog/expanded3/legsPowerliftingBiomechExpanded3.ts`
- `reboot/workout/catalog/expanded3/legsBarreOtagoRehabExpanded3.ts`
- `reboot/workout/catalog/expanded3/corePilatesPropsSliderBallExpanded3.ts`
- `reboot/workout/catalog/expanded3/coreMedBallStrongmanFlagsExpanded3.ts`
- `reboot/workout/catalog/expanded3/cardioTrackFieldAthleticsExpanded3.ts`
- `reboot/workout/catalog/expanded3/cardioCourtRacquetFieldSportsExpanded3.ts`
- `reboot/workout/catalog/expanded3/cardioIceWaterWinterOutdoorExpanded3.ts`
- `reboot/workout/catalog/expanded3/cardioTraditionalMartialCombosExpanded3.ts`
- `reboot/workout/catalog/expanded3/mobilityTaiChiQigongSomaticExpanded3.ts`
- `reboot/workout/catalog/expanded3/mobilityYinAshtangaPropYogaExpanded3.ts`
- `reboot/workout/catalog/expanded3/mobilityClinicalNeuroPostureExpanded3.ts`
- `reboot/workout/catalog/expanded3/mobilityErgonomicTravelAthleteExpanded3.ts`
- `reboot/workout/studio3d/biomechanicsSolver.ts`
- `reboot/workout/studio3d/exerciseFits.ts`
- `reboot/workout/studio3d/repTiming.ts`
- `reboot/workout/studio3d/animations/index.ts`
- `reboot/workout/studio3d/animations/athleticRacket/index.ts`
- `reboot/workout/studio3d/animations/builders4/index.ts`
- `reboot/workout/studio3d/animations/builders4/tennisPickleballProMotion.ts`
- `reboot/workout/studio3d/animations/builders4/tendonJointLongevityMotion.ts`
- `reboot/workout/studio3d/animations/builders4/kineticMobilityFasciaMotion.ts`
- `reboot/workout/studio3d/animations/expanded/index.ts`
- `reboot/workout/studio3d/animations/expanded2/index.ts`
- `reboot/workout/studio3d/animations/expanded3/index.ts`
- `tests/unit/exercise-library-quality.test.ts`

## Recovery / Resume Instructions

1. Campaign is completed on isolated branch `feat/workout-athletic-racket` in `D:/Documents/tryPython/_AgentWorktrees/superhabits/workout-athletic-racket`.
2. Do not merge into `main` prematurely; coordinate with any parallel workout UI work before integrating.

## Outcomes & Retrospective

- Status: Completed.
- Summary: Transformed the workout library into a quality-first 5,984-exercise athletic, racket-sport, mobility/fascia, and tendon/joint longevity library with 70 new bespoke 3D biomechanical postures, 402 flagship pro-tour drills, 2,610 redundant filler micro-clones removed, and all 307 physics-detected 3D defects eliminated (`0` clipping, `0` stance/symmetry/prop mismatches).
- Follow-up: Merge `feat/workout-athletic-racket` when ready to ship after coordinating any parallel workout UI work.
