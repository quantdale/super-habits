# ExecPlan: Comprehensively Harden, Refine & Polish 3D Workout Exercise Library (256 Exercises)

Plan-Version: 2
Status: COMPLETED

## Purpose / User Outcome

Eliminated anatomical inconsistencies, unnatural spine/joint bending or folding, rigid or implausible motion, body-part self-intersection, and equipment-to-body clipping across SuperHabits' entire 256-exercise 3D Workout Studio (`reboot/workout/`), elevating movement realism, rig deformation/joint continuity, and physical equipment interaction across all 8 exercise categories while preserving the existing stylized smooth-geometric Forma visual style.

## Context

- The 3D Workout Studio lives in `reboot/workout/` (256 exercises across 8 category catalogs + 8 bespoke animation modules, Forma articulated rig in `studio3d/mannequin.ts`, pose/equipment helpers in `studio3d/poseHelpers.ts`, and 44 lazily-cached equipment stations in `studio3d/equipment*.ts`).
- `tests/workoutDemoStudio.test.ts` guards the 256-exercise inventory, 15 muscle zones, 4 camera angles, 44 equipment stations, and now enforces permanent anatomical reach, spine integrity, floor clearance, and flip-free kinematic continuity across all 256 exercises.
- Tasks monuments (`reboot/components/monument3d/*`), SQLite schema, legacy M2 `features/workout/exerciseCatalog.ts`, and pre-existing unrelated worktree edits were left completely untouched.

## Scope

- `reboot/workout/studio3d/mannequin.ts` — Forma 4.5 rig hardening: ankle-targeted leg IK, universal zero-flip shoe framing + floor toe clearance, 90° flat-hand surface wrist dorsiflexion, twist-free geometric bend-plane limb orientation, seamless waist/hip/wrist/ankle/neck joint bridges, reach clamping, clamped torso/neck scale.
- `reboot/workout/studio3d/poseHelpers.ts` — Calibrated `makeDeclineBenchPose`, `makeQuadrupedPose`, `positionKettlebellAtHand`, `computeCurvedSpineMid`, `clampReach`.
- `reboot/workout/studio3d/{equipment,equipmentMachines,equipmentProps}.ts` — Fixed orientation, support structures, pad clearances, and `hideAll()` transform resets across 16+ commercial machines & stations.
- `reboot/workout/studio3d/animations/{chestAnims,backAnims,shoulderAnims,armAnims,legAnims,coreAnims,cardioAnims,mobilityAnims}.ts` — Exhaustive audit and biomechanical refinement across all 256 exercises.
- `tests/workoutDemoStudio.test.ts` — Permanent 256-exercise × 10-phase biomechanical & kinematic continuity regression test suite.

## Non-Goals

- Changing the stylized smooth-geometric visual identity of Forma or adding external `.glb`/`.gltf` assets.
- Changing the 256-exercise count, IDs, or category balance (`28/34/28/34/48/32/26/26`).
- Modifying Tasks monuments, SQLite schema, or legacy M2 `features/workout/exerciseCatalog.ts`.
- Deploying to production.

## Current Checkpoint

- Current milestone: All 7 milestones completed and verified.
- Completed: Full 256-exercise × 10-phase biomechanical/collision audit (baseline 16/256 clean, 181 HIGH → final **256/256 clean, 0 HIGH, 0 MED, 0 LOW**); Forma 4.5 rig & poseHelpers upgrades; 16+ commercial machine geometry & support fixes; parallel 8-category swarm refinement across all 256 exercises; full before/after headless WebGL contact sheets (17 sheets × 2 passes = 34 sheets visually inspected); permanent biomechanical invariants added to `tests/workoutDemoStudio.test.ts`; `npm run qa:fast`, `npm run test:integration`, `npm run build:e2e`, and live desktop/mobile Playwright PWA verification (`canvases=1`, `errors=[]`) all PASS.
- In progress: None.
- Important modified files: `reboot/workout/studio3d/{mannequin,poseHelpers,equipment,equipmentMachines,equipmentProps}.ts`, `reboot/workout/studio3d/animations/{chestAnims,backAnims,shoulderAnims,armAnims,legAnims,coreAnims,cardioAnims,mobilityAnims}.ts`, `tests/workoutDemoStudio.test.ts`.
- Last successful validation: `audit_3d_library.ts after` (**256/256 clean, 0 flagged, 0 HIGH**), `npm run qa:fast` (`tsc --noEmit` 0 errors, `eslint . --max-warnings 0` 0 warnings, 194 unit test files / 3,555 tests PASS, all 5 repo guards OK), `npm run test:integration` (157 passed, 1,050 tests PASS), `npm run build:e2e` PASS, live Playwright desktop & mobile WebGL verification (`canvases=1, errors=[]`).
- Current failures: None.
- Relevant quarantines: None.
- Blockers: None.
- Condition required to unblock: None.
- Exact resume action after unblock: None.
- Exact next action: None — task complete.
- Remaining definition of done: None — all acceptance criteria and QA gates validated.

## Progress

- [x] Milestone 1: Comprehensive automated kinematic, self-intersection & equipment-collision audit across all 256 exercises (2026-12-15)
- [x] Milestone 2: Full-library headless WebGL visual contact sheet rendering & visual defect catalog (2026-12-15)
- [x] Milestone 3: Harden Forma rig (`mannequin.ts`) & pose helpers (`poseHelpers.ts`) — spine flexibility, joint bridges, wrist/hand & ankle/shoe realism, twist-free limb framing, reach clamping (2026-12-15)
- [x] Milestone 4: Refine equipment geometry & contact/clearance calibration (`equipment*.ts`) (2026-12-15)
- [x] Milestone 5: Parallel sub-agent swarm refinement across all 8 animation categories (all 256 exercises) (2026-12-15)
- [x] Milestone 6: Re-run automated 256-exercise audit + re-render & visually inspect WebGL contact sheets + iterative polish pass (2026-12-15)
- [x] Milestone 7: Harden Vitest biomechanical/collision regression tests & pass `npm run qa:fast`, `npm run test:integration`, `npm run build:e2e`, and live Playwright Studio verification (2026-12-16)

## Surprises & Discoveries

- 2026-12-15 — Automated 2,560-frame audit + Equipment Geometry Researcher revealed that 3 major machines (`hackSquat`, `legPress`, `romanChair`) plus `rower` foot stretchers, `cableTower` footplate, `seatedMachine` chest pad, and `seatedCalf` knee pads had sign-inverted pitch rotations causing severe body/equipment clipping; fixing the machine geometry first immediately resolved dozens of clips cleanly.
- 2026-12-15 — Solving leg IK directly to ground sole (`y = 0`) instead of the ankle collar (`+0.058m` along shoe up) caused 124 standing exercises to exceed `thigh + shin = 0.83m` (`makeStandingBase` default `pelvisY = 0.88m`). Switching to ankle-targeted leg IK + universal zero-flip dorsal-up shoe framing (`shinUp` blended with `kneePole` under plantarflexion) simultaneously eliminated 95 leg overstretches and all 28 high-severity shoe flips.
- 2026-12-15 — `handPosture: 'flat'` previously oriented palms straight down along the vertical forearm, stabbing hands through the floor on all 26 floor-support exercises. Automatic 90° surface-normal wrist dorsiflexion with smooth wrist bridge spheres eliminated all 26 flat-hand floor stabs globally.
- 2026-12-15 — Computing limb roll from the solved geometric bend plane (`computeAnatomicalLimbForward`) instead of fixed pole hints eliminated 180° quaternion twist pops when limbs pass near pole vectors.

## Decision Log

- 2026-12-15 — Fixed systemic rig (`mannequin.ts`, `poseHelpers.ts`) and equipment (`equipment*.ts`) foundations first, then dispatched 8 parallel category specialists across the disjoint `reboot/workout/studio3d/animations/*.ts` modules so every exercise was thoroughly audited and refined with zero file overlap.
- 2026-12-16 — Codified permanent 256-exercise biomechanical invariants (arm/leg reach, torso/neck lengths, spine kink, torso basis orthogonality, floor clearance, and limb quaternion continuity) directly in `tests/workoutDemoStudio.test.ts` so future additions cannot regress anatomical quality.

## Validation Ledger

- 2026-12-15 — `audit_3d_library.ts baseline` — BASELINE — 16/256 clean, 240 flagged, 181 HIGH (124 leg overstretch, 113 quat flips, 90 arm overstretch, 71 equip clips, 57 floor clips, 44 shoe flips, 32 self-intersections, 26 flat-hand stabs).
- 2026-12-16 — `audit_3d_library.ts after` — PASS — **256/256 clean**, 0 flagged, 0 HIGH, 0 MED, 0 LOW across 2,560 evaluated frames.
- 2026-12-16 — Headless WebGL contact sheets (`sheets_after/`, 17 sheets covering all 256 exercises + 24-cell side/3/4 worst-offender comparison) — PASS — visually inspected via `read_file`.
- 2026-12-16 — `npm run qa:fast` — PASS — `tsc --noEmit` (0 errors), `eslint . --max-warnings 0` (0 errors, 0 warnings), Vitest unit suite (`194 passed (194)`, `3,555 tests passed`), all 5 repo guards OK.
- 2026-12-16 — `npm run test:integration` — PASS — `157 passed | 1 skipped (158)`, `1,050 tests passed`.
- 2026-12-16 — `npm run build:e2e` — PASS — hermetic `dist/` export (`0 Supabase hosts`, shell revision `sha-1116d011052e2093`).
- 2026-12-16 — Live Playwright desktop (1440×900) & mobile (390×844) Studio verification (`verify_live_studio.mjs`) — PASS — `canvases=1`, `errors=[]` on both viewports; screenshots visually verified.

## Changed Files / Areas

- `reboot/workout/studio3d/mannequin.ts` — Forma 4.5 articulated rig upgrades (ankle-targeted leg IK, universal zero-flip shoe frame + toe floor clearance, 90° flat-hand surface wrist bending, twist-free geometric bend-plane limb orientation, seamless waist/hip/wrist/ankle/neck joint bridges, reach clamping).
- `reboot/workout/studio3d/poseHelpers.ts` — Calibrated `makeDeclineBenchPose`, `makeQuadrupedPose`, `positionKettlebellAtHand`, `computeCurvedSpineMid`, `clampReach`.
- `reboot/workout/studio3d/equipment.ts`, `equipmentMachines.ts`, `equipmentProps.ts` — Orientation, support structure, pad clearance, and `hideAll()` transform-reset fixes across 16+ gym stations.
- `reboot/workout/studio3d/animations/{chestAnims,backAnims,shoulderAnims,armAnims,legAnims,coreAnims,cardioAnims,mobilityAnims}.ts` — Comprehensive biomechanical, collision, and realism refinement across all 256 exercises.
- `tests/workoutDemoStudio.test.ts` — Added permanent 256-exercise × 10-phase biomechanical & kinematic continuity test suite.
- `.agent/execplans/harden-3d-workout-library.md` — Living ExecPlan for this campaign.

## Recovery / Resume Instructions

1. Read `AGENTS.md`, `.agent/PLANS.md`, and `.agent/execplans/harden-3d-workout-library.md`.
2. Run `git status --short` and `git diff --stat`.
3. Task is complete; no remaining implementation actions.

## Outcomes & Retrospective

- Status: Completed.
- Summary: Raised the entire 256-exercise 3D Workout Studio from 16/256 clean (181 HIGH-severity defects) to **256/256 clean (0 HIGH, 0 MED, 0 LOW)** across automated biomechanical, self-intersection, floor-clearance, and equipment-collision checks, visually verified across all 256 exercises in headless WebGL contact sheets and live desktop/mobile PWA builds, and locked the standard into `tests/workoutDemoStudio.test.ts`.
- Follow-up: None required; changes are ready for review/commit on the working tree without touching unrelated worktree edits or deploying to production.
