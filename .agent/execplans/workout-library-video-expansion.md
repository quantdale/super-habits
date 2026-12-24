# ExecPlan: Workout Library Expansion from Reference Video Collection

Plan-Version: 2
Status: COMPLETED

## Purpose / User Outcome

Analyzed the 503 organized exercise reference clips in `D:\Documents\tryPython\YTDownloader\downloads\Workout Reels\Organized` using native video understanding, deduplicated against the existing 256 exercises in `reboot/workout/`, and integrated **137 genuinely distinct new 3D exercises** (plus rich search alias enrichment on existing entries) into SuperHabits' live 3D Workout Library — expanding it from **256 to 393 exercises** with 100% (503/503) clip resolution coverage and zero clipping, joint jumps, lint, or build errors.

## Context

- Live Workout library lives in `reboot/workout/exerciseLibrary.ts`, aggregating 8 catalog files in `reboot/workout/catalog/{chest,back,shoulders,arms,legs,core,cardio,mobility}.ts`.
- Each `ExerciseDemoEntry` has a `MovementAnimId` in `reboot/workout/exerciseTypes.ts` and a procedural 3D animation evaluator in `reboot/workout/studio3d/animations/{chest,back,shoulder,arm,leg,core,cardio,mobility}Anims.ts`.
- `EnergyArenaScreen.tsx` dynamically derives counts, filters, search, routine quick-add, and 3D demo stage from `EXERCISE_LIBRARY`.
- Source folder: `D:\Documents\tryPython\YTDownloader\downloads\Workout Reels\Organized` (503 `.mp4` clips across 12 folders + 7 non-exercise items already documented in `_Skipped/`).

## Scope

- Video-analyze representative clips for every distinct new exercise and variation across all 12 source folders via `read_file` (`VideoOptions`).
- Author 137 new `ExerciseDemoEntry` catalog items and 137 hand-crafted 3D animations across all 8 categories, register tempo archetypes and loop durations in `biomechanicsSolver.ts` / `repTiming.ts`, and regenerate `exerciseFits.ts`.
- Enrich aliases on existing entries so duplicates, creator repeats, and minor variations resolve cleanly via `findExerciseDemoByName`.
- Verify with `exercises:check`, `npm test`, `npm run test:smoke`, `npm run typecheck`, `npm run lint:nocache`, `npm run build:web`, live browser visual spot-checks, `npm run web:hygiene`, and `npm run agent:plan:validate`.

## Non-Goals

- Do not bundle raw `.mp4` videos into the repo or web bundle.
- Do not modify unmounted legacy screens (`features/workout/WorkoutScreen.tsx`) or SQLite schema/migrations.
- Do not loosen clipping tolerances in `tests/harness/exerciseClipping.ts`.

## Current Checkpoint

- Current milestone: All 8 phases COMPLETE (393 exercises verified and visually spot-checked).
- Completed: Phases 1–8 — video analysis across all 12 folders, +137 new exercises and 3D animations across all 8 categories, alias enrichment for 503/503 clip coverage, 0/393 clipping, Tier 1 (77/77) & Tier 2 (6/6) tests green, `tsc --noEmit` green, `lint:nocache` 0 errors/0 warnings, `build:web` green, live browser visual verification across 4 new exercises green.
- In progress: None.
- Important modified files: `reboot/workout/exerciseTypes.ts`, `reboot/workout/catalog/{chest,back,shoulders,arms,legs,core,cardio,mobility}.ts`, `reboot/workout/studio3d/animations/{chest,back,shoulder,arm,leg,core,cardio,mobility}Anims.ts`, `reboot/workout/studio3d/{biomechanicsSolver,repTiming,exerciseFits}.ts`.
- Last successful validation: 2026-12-25 — `exercises:check` (0/393 clipping), `npm test` (77/77), `test:smoke` (6/6), `typecheck` (0 errors), `lint:nocache` (0 errors, 0 warnings), `build:web` (dist exported), browser visual verification of 393-exercise library & 4 new 3D demos.
- Current failures: None.
- Relevant quarantines: None.
- Blockers: None.
- Condition required to unblock: None.
- Exact resume action after unblock: None.
- Exact next action: None — task complete.
- Remaining definition of done: Complete.

## Progress

- [x] Phase 1: Analyze Chest, Back, and Shoulders videos
- [x] Phase 2: Implement and verify Chest, Back, and Shoulders exercises (+27 -> 283)
- [x] Phase 3: Analyze, implement, and verify Arms and Core exercises (+20 -> 303)
- [x] Phase 4: Analyze, implement, and verify Legs, Knees, and Feet/Ankles exercises (+31 -> 334)
- [x] Phase 5: Analyze, implement, and verify Athletic, Cardio, and Full Body exercises (+16 -> 350)
- [x] Phase 6: Analyze, implement, and verify Hips, Spine, Ankle, and Shoulder Mobility exercises (+43 -> 393)
- [x] Phase 7: Enrich existing exercise aliases and audit 100% clip coverage (503/503 resolved)
- [x] Phase 8: Full verification (`exercises:check`, `npm test`, `test:smoke`, `typecheck`, `lint:nocache`, `build:web`, live browser visual check, `web:hygiene`, `agent:plan:validate`)

## Surprises & Discoveries

- `Organized/` already included a `manifest.json` / `manifest.md` detailing 503 muted visual exercise clips across 12 folders plus 7 non-exercise clips in `_Skipped/`.
- Fuzzy-match auditing caught ~20 subtle alias collisions (e.g., `Dumbbell Bulgarian Split Squat` matching a split-squat hop alias, `Cable Lat Pullover` matching `dumbbell_pullover`, `Reverse-Grip EZ Bar Curl` matching `ez_bar_curl`, `Barbell Overhead Press` matching `seated_barbell_overhead_press`); adding explicit canonical aliases fixed all of them cleanly.
- Watching the reference videos revealed critical biomechanical distinctions (e.g. `Seated Overhead Cable Curl` performed seated at the lat-pulldown station with elbows pinned high; `Seated Knee-Supported External Rotation` anchoring the elbow atop a bench-planted knee; `Lateral Dead Hang` performed reclining sideways under a low bar; `Frog Reverse Hyperextension` performed prone on a plyo box with knees flared and soles together).

## Decision Log

- 2026-12-25 — Keep the existing 8 `BodyPartCategory` buckets (`chest`, `back`, `shoulders`, `arms`, `legs`, `core`, `cardio`, `mobility`) — preserves UI filter ergonomics and maps Knees + Feet/Ankles strength into `legs`, Athletic/Power/Full Body into `cardio`, and Hips/Posture/Ankle/Shoulder rehab into `mobility`.
- 2026-12-25 — Consolidate creator duplicates and micro-variants into canonical exercises with rich search aliases — avoids redundant clutter while ensuring 100% (503/503) of clip titles resolve cleanly.
- 2026-12-25 — Reuse existing commercial 3D studio props (`plyoBox`, `studioWall`, `smithRack`, `resistanceBand`, `medicineBall`, `weightPlate`, `foamRoller`, `swissBall`, `gymRings`, `cableCrossover`, `cableTower`, `preacherBench`, `inclineBench`, `flatBench`, `legPress`, `treadmill`, `ezBar`, `kettlebell`/`kettlebellR`, `calfBlock`) — keeps bundle size lean with zero clipping regressions.

## Validation Ledger

- 2026-12-25 — `npm run exercises:check` — PASS — 0 of 393 exercises have clipping.
- 2026-12-25 — `npm test` — PASS — Tier 1 77 tests (15 files) passed (smooth joint trajectories, no jumps/NaNs, feet above floor, readable rep speeds, zero clipping).
- 2026-12-25 — `npm run test:smoke` — PASS — Tier 2 6 tests (3 files) passed.
- 2026-12-25 — `npm run typecheck` — PASS — `tsc --noEmit` exited 0.
- 2026-12-25 — `npm run lint:nocache` — PASS — `eslint . --max-warnings 0` exited 0 (0 errors, 0 warnings).
- 2026-12-25 — `npm run build:web` — PASS — exported `dist/` with PWA shell revision `sha-3bc5053f586f1068`.
- 2026-12-25 — Live browser visual verification (`http://127.0.0.1:4173/#workout`) — PASS — confirmed 393 exercises displayed across UI and clean 3D rendering on `Reverse Nordic Curl`, `Box Reverse Hyperextension`, `Seated Cable Chest Fly`, and `Seated Knee-Supported External Rotation`.
- 2026-12-25 — 503-clip coverage & uniqueness audit — PASS — 393 unique IDs, 393 unique `animId`s, 503/503 clips resolved (409/503 exact name/alias match).

## Changed Files / Areas

- `reboot/workout/exerciseTypes.ts` — registered 137 new `MovementAnimId` union members.
- `reboot/workout/catalog/chest.ts` — +2 exercises (+ alias enrichment) -> 30.
- `reboot/workout/catalog/back.ts` — +13 exercises (+ alias enrichment) -> 47.
- `reboot/workout/catalog/shoulders.ts` — +12 exercises (+ alias enrichment) -> 40.
- `reboot/workout/catalog/arms.ts` — +14 exercises (+ alias enrichment) -> 48.
- `reboot/workout/catalog/legs.ts` — +31 exercises (Legs, Knees/ATG, Feet/Ankles/Shins + alias enrichment) -> 79.
- `reboot/workout/catalog/core.ts` — +6 exercises -> 38.
- `reboot/workout/catalog/cardio.ts` — +16 exercises (Athletic, Running, Agility, Power, Full Body) -> 42.
- `reboot/workout/catalog/mobility.ts` — +43 exercises (Hips, Spine/Posture, Ankle/Foot mobility, Shoulder Health & Rehab) -> 69.
- `reboot/workout/studio3d/animations/{chest,back,shoulder,arm,leg,core,cardio,mobility}Anims.ts` — 137 new procedural 3D animations.
- `reboot/workout/studio3d/biomechanicsSolver.ts` & `repTiming.ts` — tempo archetypes & loop durations for new holds, flows, plyometrics, and multi-stage movements.
- `reboot/workout/studio3d/exerciseFits.ts` — regenerated automated contact/clearance fits via `npm run exercises:fix`.
- `.agent/execplans/workout-library-video-expansion.md` — task ExecPlan.

## Recovery / Resume Instructions

1. Task is COMPLETED; no recovery steps required.

## Outcomes & Retrospective

- Status: Completed.
- Summary: Expanded SuperHabits' live 3D Workout Library from 256 to 393 exercises (+137 new exercises across all 8 categories) using native video analysis of the 503-clip organized workout collection, with 503/503 clip coverage, 0/393 clipping, all unit/smoke/typecheck/lint/web-build gates green, and live browser 3D visual verification passed.
- Follow-up: None required; ready for user review or commit/push when desired.
