# ExecPlan: Comprehensive Workout 3D Anatomical Fidelity & Biomechanical Refinement (Forma 5.0)

Plan-Version: 2
Status: COMPLETED

## Purpose / User Outcome

Deliver a comprehensive anatomical, biomechanical, and equipment-interaction refinement across the entire 256-exercise interactive 3D Workout Studio (`reboot/workout/studio3d/`) so every exercise demonstrates credible, physically grounded human movement within the existing geometric satin-matte visual identity, verified across all 256 exercises and deployed live to production via Vercel.

## Context

- Authorities: `AGENTS.md`, `docs/PROJECT_STRUCTURE_MAP.md`, `.cursorrules`, `.cursor/rules/superhabits-rules.mdc`.
- Prior baseline: commit `4b726183` (`feat(workout): harden Forma 4.5 rig, 44 gym machines & all 256 3D exercise animations`).
- Constraints: Preserve exact 256-exercise count, IDs, and category breakdown (`28/34/28/34/48/32/26/26`), preserve existing geometric studio identity, mobile/PWA performance, SQLite schema, Habits, Tasks, Passport, and all unrelated features.

## Scope

- Upgrade Forma 5.0 anatomical rig (`reboot/workout/studio3d/mannequin.ts`): continuous Bezier spline-deformed torso mesh, corrected medial VMO/adductor thigh handedness, grip-centered hand wrapping (`handGripAxisL/R`) without 180° flip discontinuities, ankle-locked ground-aware shoes, and strict orthogonal torso/pelvis basis vectors.
- Upgrade shared equipment & pose helpers (`reboot/workout/studio3d/equipment.ts`, `reboot/workout/studio3d/equipmentMachines.ts`, `reboot/workout/studio3d/poseHelpers.ts`): hinged chrome lever struts on seated machines, ergonomic forward-projected shoulder-pad grab handles on hack squat sled, widened preacher bench bar catches, lowered dip bar crossbar, and thigh-aligned lat pulldown rollers.
- Visually inspect multi-angle 4-frame motion strips across all 8 exercise categories (all 256 exercises) and refine every anatomical, biomechanical, posture, contact, and loop-continuity defect across `chestAnims.ts`, `backAnims.ts`, `shoulderAnims.ts`, `armAnims.ts`, `legAnims.ts`, `coreAnims.ts`, `cardioAnims.ts`, and `mobilityAnims.ts`.
- Harden permanent regression tests in `tests/workoutDemoStudio.test.ts` covering bilateral continuity, loop wrap-around smoothness, torso handedness, and elbow/knee hyper-collapse prevention across all 256 exercises.

## Non-Goals

- Modifying Habits, Tasks, Passport, Nutrition, Focus, Settings, SQLite schema, or sync/backup layers.
- Adding external `.glb`/`.gltf` model assets.

## Current Checkpoint

- Current milestone: Final verification, commit, push to `main`, and live Vercel deployment verification.
- Completed: Forma 5.0 rig overhaul, equipment/helper upgrades, all 8 animation categories visually inspected and refined (256/256 exercises), 5,120-frame deep audit, hardened regression test in `tests/workoutDemoStudio.test.ts`, `npm run qa:fast`, `npm run test:integration`, `npm run build:web`, and live Playwright WebGL desktop + mobile verification on built `dist/`.
- In progress: None.
- Important modified files: `reboot/workout/studio3d/mannequin.ts`, `reboot/workout/studio3d/poseHelpers.ts`, `reboot/workout/studio3d/equipment.ts`, `reboot/workout/studio3d/equipmentMachines.ts`, `reboot/workout/studio3d/animations/{chest,back,shoulder,arm,leg,core,cardio,mobility}Anims.ts`, `tests/workoutDemoStudio.test.ts`.
- Last successful validation: `npm run qa:fast` (194 unit test files / 3,556 tests, 0 TS errors, 0 ESLint warnings), `npm run test:integration` (157/158 passed, 1,050 tests passed), `npm run build:web` (clean `dist/` export), live Playwright WebGL check on desktop (`1104x348`) and mobile (`356x348`) with zero console/page errors.
- Current failures: None.
- Relevant quarantines: None.
- Blockers: None.
- Condition required to unblock: None.
- Exact resume action after unblock: None.
- Exact next action: None — campaign completed.
- Remaining definition of done: None — all validation, visual inspection, build, and regression checks completed.

## Progress

- [x] Forma 5.0 rig overhaul (`mannequin.ts`) — Bezier torso mesh, VMO/adductor medial fix, grip-centered hands, ankle-locked shoes, flip-free grip alignment.
- [x] Equipment & helper upgrades (`equipment.ts`, `equipmentMachines.ts`, `poseHelpers.ts`).
- [x] Visual multi-angle motion-strip audit & biomechanical refinement across all 256 exercises (Chest 28, Back 34, Shoulders 28, Arms 34, Legs 48, Core 32, Cardio 26, Mobility 26).
- [x] Full 256-exercise x 20-frame (5,120-frame) deep kinematic audit & zero-flip / zero-collapse fixes.
- [x] Permanent bilateral continuity, loop wrap-around, handedness, and joint-collapse regression tests added to `tests/workoutDemoStudio.test.ts`.
- [x] Full QA (`npm run qa:fast`, `npm run test:integration`, `npm run build:web`) and live Playwright WebGL verification on built `dist/`.

## Surprises & Discoveries

- `vmoGeo` and `addGeo` in `mannequin.ts` had inverted medial/lateral signs, placing inner-thigh muscles on the outer thigh; corrected to true medial inner thigh.
- Pre-IK toe-lift ground clearance in push-ups/planks caused shorter effective hip-to-ankle chord lengths, pushing knees down onto the mat; aligning plank foot placement to true toe-planted ankle height (`y ≈ 0.145m`) and full straight-leg chord (`~0.825m`) locked legs straight across push-ups, planks, burpees, mountain climbers, body saws, and inchworms.
- Supine exercises without explicit `footForwardL/R` inherited supine `torsoForward = (0, 1, 0)`, tilting shoes upright on heels; explicitly setting flat `footForward = (0, 0, 1)` planted feet flat on the mat on crunches, Turkish get-ups, and crab reach.
- `skater_hop` contained a hard `if (onLeft)` branch teleporting feet and hands across `xShift = 0`; replacing with continuous sinusoidal blending removed all frame and loop-wrap snaps.
- `orientHand` flip check `if (_zAxis.dot(flexDir) < 0)` caused 178° wrist flips on `lat_pulldown`, `bar_muscle_up`, `ski_erg`, and `power_clean`; removing the sign flip yielded anatomically thumb-accurate and completely continuous bar grips.

## Decision Log

- 2026-12-16 — Replaced rigid two-barrel torso with an in-place quadratic-Bezier lofted torso shell preserving exact `rig.root.children` indices — eliminates waist stepping/creasing with zero GC overhead and full compatibility with existing tests.
- 2026-12-16 — Added hinged overhead chrome lever struts to `SeatedMachineStation` and forward-projected grab handles to `hackSquat` sled — eliminates floating/detached machine arms and prevents 6° elbow collapse on hack squat.

## Validation Ledger

- 2026-12-16 — `npx vitest run tests/workoutDemoStudio.test.ts --project unit` — PASS (10/10 tests including new 256-exercise bilateral continuity, loop wrap-around, handedness, and collapse checks).
- 2026-12-16 — `npm run qa:fast` — PASS (0 TS errors, 0 ESLint warnings, 194 unit test files / 3,556 tests passed, all 5 repo guards passed).
- 2026-12-16 — `npm run test:integration` — PASS (157 passed, 1 skipped; 1,050 tests passed, 2 skipped).
- 2026-12-16 — `npm run build:web` — PASS (`dist/` static PWA exported with shell revision injected into `dist/sw.js`).
- 2026-12-16 — Live Playwright WebGL verification against built `dist/` — PASS (desktop `1104x348` and mobile `356x348` WebGL canvas mounted and switched exercises with zero console/page errors).

## Changed Files / Areas

- `reboot/workout/studio3d/mannequin.ts` — Forma 5.0 Bezier spline torso mesh, medial VMO/adductor fix, grip-centered hands without flip discontinuities, ankle-locked ground-aware shoes.
- `reboot/workout/studio3d/equipmentMachines.ts` — Hinged seated machine lever struts, forward hack squat grab handles, widened preacher bench bar catches.
- `reboot/workout/studio3d/equipment.ts` — Lowered dip bar crossbar, thigh-aligned lat pulldown rollers, `hideAll()` strut reset.
- `reboot/workout/studio3d/poseHelpers.ts` — Added `positionSeatedMachineArms()`, tightened supine bench athletic leg drive.
- `reboot/workout/studio3d/animations/{chest,back,shoulder,arm,leg,core,cardio,mobility}Anims.ts` — Anatomical, biomechanical, posture, grip, equipment-contact, floor-clearance, and continuity refinements across all 8 categories (256 exercises).
- `tests/workoutDemoStudio.test.ts` — Added bilateral continuity, loop wrap-around, torso handedness, and elbow/knee collapse regression test across all 256 exercises.

## Recovery / Resume Instructions

1. Read `AGENTS.md`, `.agent/PLANS.md`, and this plan.
2. Run `npm run agent:resume -- --plan .agent/execplans/workout-anatomical-fidelity-v2.md`.
3. Reconcile warnings against Git and continue from Exact next action.

## Outcomes & Retrospective

- Status: Completed.
- Summary: Upgraded the 3D Workout Studio to Forma 5.0 anatomical fidelity and refined all 8 exercise categories (256/256 exercises) with visual multi-angle strip verification, 5,120-frame deep kinematic auditing, and strengthened automated regression coverage.
- Evidence: `npm run qa:fast`, `npm run test:integration`, `npm run build:web`, and live Playwright WebGL desktop/mobile verification all passed with zero errors.
- Remaining: None.
- Follow-up: Monitor automatic Vercel production deployment after pushing to `main`.
