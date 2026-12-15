# ExecPlan: SuperHabits Workout 256-Exercise 3D Studio & Forma 4.0

Plan-Version: 2
Status: COMPLETED

## Purpose / User Outcome

Transformed SuperHabits' Workout experience and interactive 3D Exercise Library into a commercial-grade fitness studio competing with dedicated apps (MuscleWiki, Fitbod, StrengthLog, Hevy) while leaving Tasks monuments completely untouched:

1. Expanded `EXERCISE_LIBRARY` from 48 to **256 distinct, meaningful exercises** grounded in kinesiology research (ExRx, ACE, NSCA, StrengthLog, MuscleWiki), balanced across all 8 categories (28 Chest, 34 Back, 28 Shoulders, 34 Arms, 48 Legs & Glutes, 32 Core, 26 Cardio/Plyo/Conditioning, 26 Mobility/Rehab), spanning free weights, cables, commercial machines, calisthenics/rings, kettlebells, bands, functional gear, and cardio ergometers with zero superficial filler.
2. Elevated the 3D human model to **Forma 4.0** (multi-segment articulated spine with independent pelvis/lumbar/thoracic orientation, clavicular/scapular elevation & protraction, forearm wrist roll/pronation-supination, 15 anatomical muscle highlight zones, refined realistic anatomical sculpting & proportions, and calibrated procedural studio softbox PMREM reflections).
3. Built a comprehensive, lazily-cached suite of **44 commercial gym machines and free-weight/functional equipment assemblies** (15 core stations + 29 lazily-built on-demand commercial machines & props) with fast mobile/PWA startup and zero idle GPU burn.
4. Implemented **256 bespoke biomechanical 3D animations** (every exercise has its own accurate posture, grip, ROM, tempo, gaze, and equipment synchronization verified across full rep cycles).
5. Upgraded `Exercise3DCanvas.tsx`, `ExerciseDemoStage.tsx`, and `EnergyArenaScreen.tsx` with 4 camera angles (3/4, Side, Front, Rear), interactive 4-phase rep-timeline scrubbing, anatomy-glow toggle, speed controls (`0.5×`, `1×`, `1.5×`), breathing & setup cues, related exercises, multi-facet filtering (body part counts, equipment group, difficulty, training style), mobile-smooth paginated rendering, narrow-viewport responsive stage layout, and quick 256-exercise library picker in the Routine Builder.

## Context

- Baseline commit: `1e9b53d8` (48 exercises, Forma 3.0, 15 equipment assemblies).
- Tasks monuments (`reboot/components/monument3d/*`) remained completely untouched.
- Legacy M2 catalog (`features/workout/exerciseCatalog.ts`, `BUILT_IN_EXERCISES`) remained completely untouched.
- Production deployment was not performed (per explicit user instruction).

## Scope

- `reboot/workout/exerciseTypes.ts`, `reboot/workout/catalog/{chest,back,shoulders,arms,legs,core,cardio,mobility}.ts`, `reboot/workout/exerciseLibrary.ts`
- `reboot/workout/studio3d/{studioEnv.ts,mannequin.ts,equipmentMaterials.ts,equipmentMachines.ts,equipmentProps.ts,equipment.ts,poseHelpers.ts,cameraAngles.ts,Exercise3DCanvas.tsx,animations.ts}` and `reboot/workout/studio3d/animations/{index,chestAnims,backAnims,shoulderAnims,armAnims,legAnims,coreAnims,cardioAnims,mobilityAnims}.ts`
- `reboot/workout/ExerciseDemoStage.tsx` and `reboot/screens/EnergyArenaScreen.tsx`
- `tests/workoutDemoStudio.test.ts`

## Non-Goals

- Modifying Tasks monuments (`reboot/components/monument3d/*`).
- Modifying SQLite schema or `features/workout/exerciseCatalog.ts` (`BUILT_IN_EXERCISES`).
- Adding external `.glb`/`.gltf` binary downloads or new npm dependencies.
- Deploying to production without explicit user authorization.

## Current Checkpoint

- Current milestone: All 8 milestones completed and verified.
- Completed: Research-backed 256-exercise catalog; Forma 4.0 anatomical rig & studio PMREM lighting; 44 commercial machines & lazily-cached props; 256 bespoke biomechanical animations; upgraded 3D stage & Arena library UX; headless WebGL visual audits (6 contact sheets, 62 shots) & 256-exercise kinematic integrity sweep with iterative anatomical/cable/mobile refinements; expanded Vitest suite; `npm run qa:fast`, `npm run test:integration`, `npm run build:e2e`, and live desktop + mobile Playwright verification (`Errors: 0`).
- In progress: None.
- Important modified files: `reboot/workout/*`, `reboot/screens/EnergyArenaScreen.tsx`, `tests/workoutDemoStudio.test.ts`, `.agent/execplans/workout-256-3d-exercise-library.md`.
- Last successful validation: `npm run qa:fast` (191 files / 3,453 unit tests + typecheck + ESLint 0 warnings + all 5 guards PASS), `npm run test:integration` (157 files / 1,050 tests PASS), `npm run build:e2e` (hermetic `dist/` export PASS), live desktop (1440×900) & mobile (390×844) Playwright PWA verification (`errors: []`, visually inspected).
- Current failures: None.
- Relevant quarantines: None.
- Blockers: None.
- Condition required to unblock: None.
- Exact resume action after unblock: None.
- Exact next action: None — all acceptance criteria verified and committed on `main` without production deploy.
- Remaining definition of done: None.

## Progress

- [x] Milestone 1: Research authoritative 256-exercise taxonomy & author ExecPlan (2026-12-15)
- [x] Milestone 2: Forma 4.0 realistic articulated athlete rig & procedural studio PMREM lighting (2026-12-15)
- [x] Milestone 3: 44 commercial gym machines & functional props with lazy on-demand caching (2026-12-15)
- [x] Milestone 4: 256-exercise biomechanics catalog (8 modular category files + enriched multi-facet filtering) (2026-12-15)
- [x] Milestone 5: 256 bespoke biomechanical 3D animations (`poseHelpers.ts` + 8 animation modules + exhaustive registry) (2026-12-15)
- [x] Milestone 6: Upgraded `Exercise3DCanvas.tsx`, `ExerciseDemoStage.tsx`, & `EnergyArenaScreen.tsx` (4 angles, phase scrubber, anatomy toggle, speed, multi-filters, mobile-smooth pagination & responsive layout) (2026-12-15)
- [x] Milestone 7: Exhaustive headless WebGL visual audits (6 contact sheets) + 256-exercise kinematic integrity sweep & iterative anatomical/cable/mobile refinement (2026-12-15)
- [x] Milestone 8: Expanded Vitest coverage, `npm run qa:fast`, `npm run test:integration`, `npm run build:e2e`, live desktop/mobile PWA verification, and git commit on `main` (2026-12-15)

## Surprises & Discoveries

- 2026-12-15 — `tests/m2CoreExperience.test.ts` asserts exact legacy counts (`43` built-ins / `36` illustrated / `7` unillustrated) on `features/workout/exerciseCatalog.ts`, so expanding exclusively in `reboot/workout/` preserved M2 compatibility cleanly.
- 2026-12-15 — Visual WebGL contact-sheet inspection caught upper-trapezius slope angle (`side * -0.68` -> `side * 0.94`), rotated cable-tower local-space transforms (`toTowerLocal`), supine floor elbow-pole clearances, and narrow 390px mobile stage overlay collisions — all fixed and visually re-verified.

## Decision Log

- 2026-12-15 — Split 256 exercises into 8 category catalog modules (`reboot/workout/catalog/*.ts`) and 8 animation modules (`reboot/workout/studio3d/animations/*.ts`) behind backward-compatible barrels (`exerciseLibrary.ts`, `animations.ts`).
- 2026-12-15 — Built 29 specialized commercial machines/props lazily on demand (`eq.use(key)`) with `eq.ensureAllBuilt()` for exhaustive geometry testing, preserving instant mobile/PWA startup while modeling 44 total studio equipment stations.
- 2026-12-15 — Expanded `MuscleZoneId` from 11 to 15 anatomical zones (`traps`, `lower_back`, `obliques`, `adductors`) and added procedural zero-asset `PMREMGenerator` studio softbox reflections (`studioEnv.ts`).
- 2026-12-15 — Used React 19 derived exercise-scoped state in `ExerciseDemoStage.tsx` instead of `useEffect` `setState` resets, eliminating cascading renders and passing `eslint --max-warnings 0`.

## Validation Ledger

- 2026-12-15 — `kinematic_audit.ts` (256 exercises × 5 rep phases = 1,280 frames) — PASS — 256 unique IDs, 256 unique animations, 0 NaNs, 0 arm/leg over-stretch, 0 floor clips, 0 torso collapses.
- 2026-12-15 — Headless WebGL visual contact sheets (`sheet_01`..`sheet_06`, 62 studio renders) — PASS — inspected via `read_file` before and after anatomical/cable refinements.
- 2026-12-15 — `npm run qa:fast` — PASS — `tsc --noEmit` (0 errors), `eslint . --max-warnings 0` (0 errors, 0 warnings), Vitest unit suite (`191 passed (191)`, `3,453 tests passed`), all 5 repo guards OK.
- 2026-12-15 — `npm run test:integration` — PASS — `157 passed | 1 skipped (158)`, `1,050 tests passed`.
- 2026-12-15 — `npm run build:e2e` — PASS — hermetic `dist/` static export (`0 Supabase hosts`, shell revision injected).
- 2026-12-15 — Live Playwright desktop (1440×900) & mobile (390×844) PWA audit — PASS — `errors: []` on both viewports, 4 camera angles, phase scrubber, muscle toggle, speed toggle, search, multi-facet filters, and pagination verified + screenshots visually inspected.

## Changed Files / Areas

- `reboot/workout/exerciseTypes.ts` — Expanded 15-zone, 21-equipment, 256-animation taxonomy & filter definitions.
- `reboot/workout/catalog/{chest,back,shoulders,arms,legs,core,cardio,mobility}.ts` — 256 researched exercises with full cues, breathing cues, tempo, training styles, and movement patterns.
- `reboot/workout/exerciseLibrary.ts` — Combined 256-exercise barrel, backward-compatible alias resolver, multi-facet `filterExerciseLibrary`, and `getRelatedExercises`.
- `reboot/workout/studio3d/{studioEnv.ts,cameraAngles.ts,mannequin.ts}` — Procedural studio PMREM reflections, 4-angle camera presets, and Forma 4.0 anatomical athlete rig.
- `reboot/workout/studio3d/{equipmentMaterials.ts,equipmentMachines.ts,equipmentProps.ts,equipment.ts}` — 44 commercial gym machines and functional props with lazy on-demand caching.
- `reboot/workout/studio3d/{poseHelpers.ts,animations.ts}` & `reboot/workout/studio3d/animations/{index,chestAnims,backAnims,shoulderAnims,armAnims,legAnims,coreAnims,cardioAnims,mobilityAnims}.ts` — 256 bespoke biomechanical evaluators with deterministic phase scrubbing.
- `reboot/workout/studio3d/Exercise3DCanvas.tsx` & `reboot/workout/ExerciseDemoStage.tsx` — Upgraded 3D studio stage with PMREM, 4 camera angles, interactive 4-phase timeline scrubber, anatomy toggle, 3 speeds, related movements, and responsive mobile layout.
- `reboot/screens/EnergyArenaScreen.tsx` — Multi-facet filters, category counts, mobile-smooth paginated catalog, stage prev/next stepping, and Routine Builder 256-exercise quick-add.
- `tests/workoutDemoStudio.test.ts` — Exhaustive 256-exercise, 15-zone Forma 4.0, and 44-equipment geometry/kinematics test suite.

## Recovery / Resume Instructions

1. Read `AGENTS.md`, `.agent/PLANS.md`, and `.agent/execplans/workout-256-3d-exercise-library.md`.
2. Run `git status --short` and `git diff --stat`.
3. Run `npm run agent:resume -- --plan .agent/execplans/workout-256-3d-exercise-library.md`.

## Outcomes & Retrospective

- Status: Completed.
- Summary: Delivered a commercial-grade 256-exercise 3D Workout Studio powered by Forma 4.0, 44 lazily-cached gym machines/props, 256 bespoke biomechanical animations, and an upgraded responsive desktop/mobile Arena experience — verified end-to-end with zero regressions and Tasks monuments completely untouched.
- Follow-up: Await user authorization before any production deployment.
