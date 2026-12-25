# ExecPlan: Workout Exercise Library Expansion to 2,048 Exercises

Plan-Version: 2
Status: COMPLETED

## Purpose / User Outcome

Expand SuperHabits' live 3D Workout Exercise Library from **393** to **2,048** genuinely distinct, kinesiologically accurate exercises (+1,655 new exercises) spanning resistance/strength, bodyweight/calisthenics, mobility/flexibility, static & dynamic stretching, tendon strengthening & stability, balance & coordination, cardio & conditioning, plyometrics & explosiveness, sports-specific drills, agility/footwork/reaction drills, functional movement, and warm-up/cooldown/recovery — complete with **dynamic spatial 3D movement and ground/course visual references** (turf track with scrolling distance hashes & calibrated 0.5m floor grid, agility ladder, 5 high-vis marker cones, 3 speed mini-hurdles, 5-dot/8-point compass mat, slant board, parallettes, balance pad, mobility dowel, lacrosse ball, yoga block, sandbag) — all developed in complete isolation on branch `feat/workout-library-2048` in a dedicated Git worktree without modifying `main` or the sibling `redesign/quiet-interface` worktree.

## Context

- Base commit on `main`: `37fb91b3` (`feat(workout): grow the 3D exercise library from 256 to 393`).
- Isolated branch & worktree: `feat/workout-library-2048` at `D:/Documents/tryPython/_AgentWorktrees/superhabits/workout-library-2048`.
- Active sibling worktree observed (read-only audit, untouched): `redesign/quiet-interface` at `D:/Documents/tryPython/_AgentWorktrees/superhabits/redesign-quiet-interface`, which modifies `EnergyArenaScreen.tsx`, `ExerciseDemoStage.tsx`, `Exercise3DCanvas.tsx` (refactoring into `LibraryPage.tsx`, `ExerciseStage.tsx`, `gymScene.ts`, `liveExercise.ts`, `workoutModel.ts`), `catalog/legs.ts`, and trims legacy lines in `equipment.ts`, `equipmentMaterials.ts`, `equipmentProps.ts`, `exerciseFits.ts`, and `repTiming.ts`.
- Critical compatibility invariant preserved: `redesign/quiet-interface`'s `workoutModel.ts` declares `Record<'all' | BodyPartCategory, string>`. `BodyPartCategory` remained strictly unchanged at the 8 canonical buckets (`chest`, `back`, `shoulders`, `arms`, `legs`, `core`, `cardio`, `mobility`), while `EquipmentCategory`, `TrainingStyle`, `MovementPattern`, optional `tags`, and optional `spatialMotion` expanded additively without breaking exhaustive types.
- All 3D spatial references (scrolling turf track, calibrated floor grid, agility ladder, cones, mini hurdles, 5-dot/compass mat, etc.) are implemented as lazy `EquipmentSet` stations in `equipmentProps.ts` + `equipment.ts` so they render identically across both `main`'s `Exercise3DCanvas.tsx` and `redesign/quiet-interface`'s `gymScene.ts`/`liveExercise.ts`.

## Scope

- Extended `exerciseTypes.ts` with additive `EquipmentCategory` (31 total types), `TrainingStyle` (9 styles including `Agility`, `Stability`, `Recovery`), `MovementPattern` (23 patterns including `Agility & Footwork`, `Balance & Coordination`, `Tendon & Isometric`, `Static Stretch`, `Dynamic Stretch`, `Sport Drill`, `Locomotion`, `Warm-Up & Recovery`), optional `tags` & `spatialMotion`, and strict `ExpandedAnimId`.
- Added 12 lazy 3D spatial & athletic props in `equipmentProps.ts` / `equipment.ts` (`turfTrack`, `agilityLadder`, `agilityCones`, `miniHurdles`, `dotMat`, `slantBoard`, `parallettes`, `balancePad`, `mobilityDowel`, `lacrosseBall`, `yogaBlock`, `sandbag`) and 6 polygon-offset/soft materials in `equipmentMaterials.ts`.
- Built 7 parametric biomechanical 3D animation engines under `reboot/workout/studio3d/animations/builders/` covering pushing, pulling, lower body & tendons, arms/shoulders/rehab, core/carries/crawls, spatial plyometrics/agility/sports/conditioning, and mobility/stretching/balance/recovery.
- Authored 1,655 genuinely distinct, researched exercises and 3D animation specs across 8 modular catalog packs (`+145` chest, `+195` back, `+175` shoulders, `+175` arms, `+265` legs/tendons, `+185` core/carries, `+265` cardio/plyo/agility/sports, `+250` mobility/stretching/balance/recovery = `+1,655` → **2,048 total**).
- Improved `findExerciseDemoByName` in `exerciseLibrary.ts` to check exact `id`/`name` matches across the entire library before checking `aliases` (eliminating alias shadowing across all 2,048 exercises) and added `tags` to `filterExerciseLibrary` search.
- Added automated catalog-integrity unit tests (`tests/unit/exercise-library-quality.test.ts`).
- Validated all 2,048 exercises with `exercises:check` (0/2,048 clipping), `npm test` (81/81 tests including 120-frame smoothness & floor clearance), `test:smoke` (6/6), `typecheck`, `lint:nocache`, `build:web`, `web:hygiene`, and live Playwright visual spot-checks.
- Kept all work isolated on `feat/workout-library-2048` (NOT merged into `main`).

## Non-Goals

- Do not touch `main`, `redesign/quiet-interface`, or any other branch/worktree.
- Do not modify `EnergyArenaScreen.tsx`, `ExerciseDemoStage.tsx`, `Exercise3DCanvas.tsx`, the 8 existing `reboot/workout/catalog/{chest,back,shoulders,arms,legs,core,cardio,mobility}.ts` files, or SQLite schema/migrations.
- Do not relax clipping tolerances in `tests/harness/exerciseClipping.ts` or smoothness tolerances in `tests/unit/exercise-demos.test.ts`.
- Do not merge `feat/workout-library-2048` into `main`.

## Current Checkpoint

- Current milestone: COMPLETED (M1–M8 all complete and verified).
- Completed:
  - M1: Architecture audit, sibling conflict scan (`redesign/quiet-interface`), isolated branch `feat/workout-library-2048` & worktree setup, baseline verification (`0/393` clipping, `77/77` unit tests), multi-domain kinesiology research.
  - M2: Additive types (`exerciseTypes.ts`), 12 lazy spatial & athletic 3D props (`equipmentProps.ts`/`equipment.ts`/`equipmentMaterials.ts`), and catalog/animation/timing plumbing.
  - M3: 7 parametric biomechanical 3D animation builders under `reboot/workout/studio3d/animations/builders/`.
  - M4–M6: All 8 expanded catalog packs authored (+1,655 exercises → **2,048 total**), cross-pack deduplicated (4 initial collisions replaced with distinct exercises), and wired into `expandedAnimIds.ts`, `catalog/expanded/index.ts`, and `studio3d/animations/expanded/index.ts`.
  - M7: Builder-level geometry + smoothness refinements, `exercises:fix`, `exercises:check` (`0 of 2048`), `exercise-library-quality.test.ts`, full `npm test` (81/81), `test:smoke` (6/6), `typecheck`, `lint:nocache`, `build:web`, `web:hygiene`.
  - M8: Live Playwright visual QA on built `dist/` (`3D Exercise Library (2048)` confirmed, 0 console/WebGL errors, turf/ladder/cones/hurdles/sandbag/dotMat/slantBoard visually verified, floor decal z-fighting caught and eliminated), overlap report vs `redesign/quiet-interface` documented, clean commits on `feat/workout-library-2048`.
- In progress: None.
- Important modified files: See `Changed Files / Areas` below.
- Last successful validation: 2026-12-25 — `exercises:check` (0/2048 clipping), `npm test` (81/81), `test:smoke` (6/6), `typecheck` (0 errors), `lint:nocache` (0 errors, 0 warnings), `build:web` (PASS), `web:hygiene` (PASS), live Playwright visual QA (PASS).
- Current failures: None.
- Relevant quarantines: None.
- Blockers: None.
- Condition required to unblock: None.
- Exact resume action after unblock: None.
- Exact next action: None.
- Remaining definition of done: None — all acceptance criteria met and verified.

## Progress

- [x] M1: Architecture audit, sibling conflict scan, isolated branch/worktree setup, baseline verification, and multi-domain exercise research
- [x] M2: Extend types, register 12 lazy spatial & athletic 3D props, and wire expanded catalog/animation/timing plumbing
- [x] M3: Implement 7 parametric biomechanical 3D animation builders (including dynamic spatial translation, turf scrolling, cones, ladder, hurdles, dot mat)
- [x] M4: Author & verify Pack A — Chest (+145), Back (+195), Shoulders (+175), Arms (+175) = +690 (1,083 total)
- [x] M5: Author & verify Pack B — Legs & Tendons (+265), Core & Carries (+185) = +450 (1,533 total)
- [x] M6: Author & verify Pack C — Cardio, Plyo, Agility & Sports (+265), Mobility, Stretching, Balance & Recovery (+250) = +515 (2,048 total)
- [x] M7: Automated QA, deduplication audit, `exercises:fix` + `exercises:check` (0/2,048 clipping), quality test suite, full `npm test` / `test:smoke` / `typecheck` / `lint:nocache` / `build:web`
- [x] M8: Live browser visual verification of dynamic spatial & static 3D demos, integration/conflict report, clean branch commits, and ExecPlan completion

## Surprises & Discoveries

- 2026-12-25 — Sibling branch `redesign/quiet-interface` defines `BODY_PART_NAMES: Record<'all' | BodyPartCategory, string>` in `reboot/workout/workoutModel.ts` and rewrites `Exercise3DCanvas.tsx` / `ExerciseDemoStage.tsx` / `EnergyArenaScreen.tsx` plus 6 lines in `catalog/legs.ts`. Keeping `BodyPartCategory` unchanged and avoiding UI/legacy catalog files eliminated all UI/schema/catalog conflicts.
- 2026-12-25 — Spreading 8 `as const` arrays totaling 1,655 literal objects directly into `[...A, ...B, ...]` triggered TypeScript `TS2590` ("union type too complex to represent"). Widening each pack via a typed `widenPack()` helper to `readonly ExpandedExerciseSpec<ExpandedAnimId>[]` resolved `TS2590` cleanly while preserving full `ExpandedAnimId` type safety.
- 2026-12-25 — Six existing legacy exercises had aliases matching canonical names of newly added exercises (e.g., `barbell_thruster` had alias `'dumbbell thruster'`), causing `findExerciseDemoByName` to shadow exact matches. Splitting step 1 of `findExerciseDemoByName` into exact `id`/`name` first and exact `alias` second resolved all 6 mismatches cleanly.
- 2026-12-25 — Live Playwright visual QA revealed thin-box z-fighting between `turfTrack`/`dotMat` and the studio floor plinth (`y = 0.004..0.005`) at `4.5m` camera distance. Switching those floor overlays to single-face `PlaneGeometry`/`CircleGeometry` decals (`y = 0.011..0.014`) with `polygonOffset` on `turfMat`/`turfLineMat` eliminated z-fighting completely while keeping `0 of 2048` clipping.

## Decision Log

- 2026-12-25 — Isolate work in `D:/Documents/tryPython/_AgentWorktrees/superhabits/workout-library-2048` on branch `feat/workout-library-2048` — prevents interfering with `main` and `redesign/quiet-interface`.
- 2026-12-25 — Implement dynamic spatial references (`turfTrack` with scrolling stripes & 0.5m floor grid, `agilityLadder`, `agilityCones`, `miniHurdles`, `dotMat`) inside `EquipmentSet` rather than modifying `Exercise3DCanvas.tsx` — guarantees zero conflicts with the sibling UI redesign while communicating displacement, direction, and distance natively in every 3D viewer.
- 2026-12-25 — Use 7 parametric biomechanical 3D animation builders backed by per-exercise authored specs — ensures every single one of the 2,048 exercises has unique, biomechanically accurate motion while remaining maintainable, fast to typecheck, and clean under clipping and smoothness gates.
- 2026-12-25 — Keep all 8 existing `catalog/*.ts` files untouched and put the 1,655 new exercises in `reboot/workout/catalog/expanded/*.ts` — prevents conflicts with `redesign/quiet-interface`'s camera-angle tweaks in `catalog/legs.ts`.

## Validation Ledger

- 2026-12-25 — `npm run exercises:check` (baseline) — PASS — `0 of 393 exercises have clipping.` (7.1s).
- 2026-12-25 — `npm test` (baseline) — PASS — Tier 1 `77 tests (15 files)` in 18.7s.
- 2026-12-25 — `npm run exercises:check` (final 2,048 library) — PASS — `0 of 2048 exercises have clipping.` (14s).
- 2026-12-25 — `npm test` (final Tier 1 suite) — PASS — `81 tests (16 files)` in 89.6s (includes 120-frame smoothness & floor clearance on all 2,048 exercises = 245,760 IK frames, `exercise-clipping.test.ts`, `mannequin-model.test.ts`, and `exercise-library-quality.test.ts`).
- 2026-12-25 — `npm run test:smoke` (final Tier 2 suite) — PASS — `6 tests (3 files)` in 0.9s.
- 2026-12-25 — `npm run typecheck` — PASS — `tsc --noEmit` 0 errors.
- 2026-12-25 — `npm run lint:nocache` — PASS — `eslint . --max-warnings 0` 0 errors, 0 warnings.
- 2026-12-25 — `npm run build:web` — PASS — static web export `dist/` + PWA shell revision `sha-0f7aae6dbda3c483`.
- 2026-12-25 — `npm run web:hygiene` — PASS — ports 8081 & 8082 free.
- 2026-12-25 — Live Playwright visual QA on built `dist/` (`#workout`) — PASS — `3D Exercise Library (2048)` confirmed, instant search/filtering verified, 0 console/WebGL errors, visually inspected `Barbell Bench Press`, `Ladder Forward Icky Shuffle`, `Pro Agility 5-10-5 Shuttle`, `Lateral Mini-Hurdle Double-Leg Hops`, `Sandbag Bear-Hug Carry`, `Star Excursion Anterior Reach`, and `Slant-Board Bodyweight Squat`.

## Changed Files / Areas

- `reboot/workout/exerciseTypes.ts` — additive equipment/style/pattern unions, `SpatialMotionKind`, optional `tags` & `spatialMotion`, wired `ExpandedAnimId`, updated filter groups.
- `reboot/workout/expandedAnimIds.ts` — union of all 8 expanded domain pack IDs (1,655 IDs).
- `reboot/workout/exerciseLibrary.ts` — aggregates `EXPANDED_EXERCISES`, exact-name precedence in `findExerciseDemoByName`, tag search in `filterExerciseLibrary`.
- `reboot/workout/catalog/expanded/{types,index,chestExpanded,backExpanded,shouldersExpanded,armsExpanded,legsExpanded,coreExpanded,cardioSportsExpanded,mobilityRecoveryExpanded}.ts` — 1,655 new researched exercises (+145/+195/+175/+175/+265/+185/+265/+250).
- `reboot/workout/studio3d/{equipmentMaterials,equipmentProps,equipment,exerciseFit,exerciseFits,biomechanicsSolver,repTiming}.ts` — 12 lazy spatial & athletic 3D props, 6 materials (with floor decal `polygonOffset`), held-weight fit registration, expanded timing/tempo lookup, generated fit shifts.
- `reboot/workout/studio3d/animations/{index,expanded/index}.ts` and `reboot/workout/studio3d/animations/builders/{common,pushMotion,pullMotion,lowerMotion,armShoulderIsoMotion,coreCarryMotion,spatialAthleticMotion,mobilityBalanceRecoveryMotion,index}.ts` — 7 parametric biomechanical 3D animation builders & registry wiring.
- `tests/unit/exercise-library-quality.test.ts` — permanent automated quality, uniqueness, lookup, discipline-diversity, and spatial-motion test suite for all 2,048 exercises.
- `.agent/execplans/workout-library-2048-expansion.md` — authoritative ExecPlan and integration report.

## Integration & Conflict Prevention Report (vs. `redesign/quiet-interface`)

Read-only comparison against `main..redesign/quiet-interface` (28 files touched by sibling branch; 0 files modified in `main` or `redesign/quiet-interface` by this session):

- **Zero overlap (100% clean merge):** All UI screens (`EnergyArenaScreen.tsx`, `ExerciseDemoStage.tsx`, `Exercise3DCanvas.tsx`, `LibraryPage.tsx`, `ExerciseStage.tsx`, `workoutModel.ts`), all 8 legacy `reboot/workout/catalog/*.ts` files, `exerciseTypes.ts`, `exerciseLibrary.ts`, `biomechanicsSolver.ts`, `exerciseFit.ts`, `animations/index.ts`, all new `catalog/expanded/*.ts`, all new `animations/builders/*.ts`, and `tests/unit/exercise-library-quality.test.ts`.
- **5 overlapping files (all low-risk, cleanly mergeable):**
  1. `reboot/workout/studio3d/equipment.ts` — sibling trimmed legacy lines (`-53`); ours adds 12 lazy prop registrations & resets (`+93`). Keep both sides' changes cleanly.
  2. `reboot/workout/studio3d/equipmentMaterials.ts` — sibling trimmed 2 lines; ours adds 6 new materials (`turfMat`, `turfLineMat`, `coneMat`, `hurdleMat`, `corkMat`, `sandbagMat`) + `polygonOffset` (`+23`). Keep both.
  3. `reboot/workout/studio3d/equipmentProps.ts` — sibling trimmed legacy prop code (`-63`); ours appends 12 new `build*` functions at the end of the file (`+374`). Keep both.
  4. `reboot/workout/studio3d/repTiming.ts` — sibling adjusted 6 lines; ours adds an 11-line lookup of `EXPANDED_ANIM_TIMING[exercise.animId]?.loopSec`. Keep both.
  5. `reboot/workout/studio3d/exerciseFits.ts` — auto-generated fit table. On integration, accept either side and immediately run `npm run exercises:fix && npm run exercises:check` to regenerate clean unified fits for all 2,048 exercises.
- **UI integration note:** Verify `redesign/quiet-interface`'s new `LibraryPage.tsx` uses virtualization/pagination so rendering 2,048 exercise rows/cards stays smooth (current `ExerciseDemoStage.tsx` paginates 24 at a time and renders instantaneously). `BodyPartCategory` remained unchanged at 8 buckets so `BODY_PART_NAMES` in `workoutModel.ts` compiles without errors.

## Recovery / Resume Instructions

1. Read `AGENTS.md` and this ExecPlan in `D:/Documents/tryPython/_AgentWorktrees/superhabits/workout-library-2048`.
2. Inspect `git log --oneline -n 5` on `feat/workout-library-2048` (branch is ready for review/integration, intentionally not merged into `main`).

## Outcomes & Retrospective

- Status: Completed.
- Summary: Expanded SuperHabits' live 3D workout exercise library from **393 → 2,048** distinct, biomechanically accurate exercises (+1,655 new exercises) across all 8 body-part buckets, 9 training styles, 23 movement patterns, 31 equipment categories, and 361 explicitly dynamic spatial exercises with 12 new 3D spatial/athletic props and 7 parametric animation builders. Achieved **0 of 2,048 clipping**, **81/81 Tier 1 tests**, **6/6 Tier 2 smoke tests**, **0 TS errors**, **0 ESLint errors/warnings**, clean static web build, and verified live 3D visual rendering in Playwright — completely isolated on `feat/workout-library-2048`.
- Follow-up: When ready to combine `feat/workout-library-2048` with `redesign/quiet-interface`, merge the 5 additive `studio3d/` files listed above, run `npm run exercises:fix && npm run exercises:check && npm test`, and verify list virtualization in `LibraryPage.tsx`.
