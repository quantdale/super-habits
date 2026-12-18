# ExecPlan: Reference-Grounded 3D Workout Motion Overhaul (256 Exercises)

Plan-Version: 2
Status: COMPLETED

## Purpose / User Outcome

Eliminate anatomically unrealistic, stiff, clipping, drifting, and biomechanically inaccurate 3D exercise animations across the 256-exercise workout library (`reboot/workout/studio3d/`) by grounding motion in real human biomechanics extracted from the local 259-video reference corpus (`C:\Users\palac\Desktop\Exercise_Videos`), enforcing universal anti-clipping, joint limits, and contact pinning at runtime, and verifying the results both programmatically (capsule collision, joint limits, contact drift, reference-kinematics fidelity) and visually (multi-frame, multi-angle WebGL contact sheets + side-by-side video frame comparisons).

## Context

- Authorities: `AGENTS.md`, `docs/PROJECT_STRUCTURE_MAP.md`, `.cursorrules`, `.cursor/rules/superhabits-rules.mdc`, `.agent/PLANS.md`.
- 3D Studio architecture: `reboot/workout/studio3d/` — `mannequin.ts` (`FormaRig`, `RigPose`, 2-bone analytical IK), `poseHelpers.ts`, `biomechanicsSolver.ts`, `referenceTempoData.ts`, `equipment*.ts`, `animations/{chest,back,shoulder,arm,leg,core,cardio,mobility}Anims.ts`, `animations/index.ts`.
- Reference corpus: `C:\Users\palac\Desktop\Exercise_Videos` contains 259 local `.mp4` videos covering all 256 exercises (`001`–`256`, 0 missing). Used strictly offline in scratch; never committed or bundled into the repo.

## Scope

1. Exact 1-to-1 mapping of all 256 `EXERCISE_LIBRARY` entries to the 259 local reference videos (256/256 high-confidence matches).
2. Offline 3D human pose extraction pipeline (MediaPipe Pose Landmarker 3D `world_landmarks` + OpenCV in scratch venv) across all 256 exercises (255/256 tracked cleanly, 171 automatic periodic rep detections).
3. Runtime biomechanical solver (`reboot/workout/studio3d/biomechanicsSolver.ts`) with 6 video-calibrated tempo archetypes, scapulohumeral rhythm, and smooth zero-pop torso/head capsule anti-clipping.
4. Video-calibrated rep duration table (`reboot/workout/studio3d/referenceTempoData.ts`) covering all 256 exercises (159 direct video-calibrated, 97 movement-family calibrated).
5. Targeted physical, contact-pinning, anti-clipping, and reference-ROM upgrades across `armAnims.ts`, `backAnims.ts`, `cardioAnims.ts`, `legAnims.ts`, `mobilityAnims.ts`, `shoulderAnims.ts`.
6. Multi-angle visual verification loop rendering 5 8-column WebGL contact sheets (`v5_check_01..05.png`) compared side-by-side with extracted reference video strips (`ref_batch1..2.png`).
7. Permanent regression suite (16th test block in `tests/workoutDemoStudio.test.ts`), `npm run qa:fast`, and `npm run build:web`.

## Non-Goals

- Committing or bundling raw video files or heavy ML models into the repository.
- Modifying Habits, Tasks, Passport, Nutrition, Focus, Settings, SQLite schema, or sync/backup layers.
- Changing the 256-exercise catalog count, IDs, or category breakdown (`28/34/28/34/48/32/26/26`).

## Current Checkpoint

- Current milestone: COMPLETED — All 256 reference videos processed, runtime biomechanical solver and video-calibrated tempo data wired, all HIGH-severity capsule self-collisions and planted-contact drift eliminated across all 256 exercises, shallow-ROM animations upgraded from reference kinematics, visually verified against reference video frames across 4 camera angles, and locked down with permanent regression tests.
- Completed: M1–M7 complete.
- In progress: None.
- Important modified files: `reboot/workout/studio3d/biomechanicsSolver.ts`, `reboot/workout/studio3d/referenceTempoData.ts`, `reboot/workout/studio3d/animations/index.ts`, `reboot/workout/studio3d/animations/{arm,back,cardio,leg,mobility,shoulder}Anims.ts`, `tests/workoutDemoStudio.test.ts`.
- Last successful validation: `npm run qa:fast` (PASS: `tsc --noEmit`, `eslint . --max-warnings 0`, 194 test files / 3,562 unit tests including 16/16 in `tests/workoutDemoStudio.test.ts`, 5 guards) and `npm run build:web` (PASS).
- Current failures: None.
- Relevant quarantines: None.
- Blockers: None.
- Condition required to unblock: None.
- Exact resume action after unblock: None.
- Exact next action: None — task complete.
- Remaining definition of done: None — all criteria completed and verified.

## Progress

- [x] M1: Map 256 exercises to reference videos & validate 3D pose extraction pipeline (256/256 matched).
- [x] M2: Batch-extract 3D human motion profiles, rep cycles, and tempo curves across all 256 reference videos (255/256 tracked, 171 periodic rep detections).
- [x] M3: Build comprehensive physical/kinematic auditor (24-frame capsule self-collision, joint limits, planted contact drift, reference-vs-rig ROM diff) and run baseline report.
- [x] M4: Build runtime biomechanical solver (`biomechanicsSolver.ts`) and compact video-calibrated rep duration table (`referenceTempoData.ts`).
- [x] M5: Upgrade animations across `armAnims.ts`, `backAnims.ts`, `cardioAnims.ts`, `legAnims.ts`, `mobilityAnims.ts`, `shoulderAnims.ts` for zero HIGH self-clipping, zero planted-contact drift, and full reference-grounded ROM.
- [x] M6: Visual verification loop — render 8-column WebGL contact sheets (`v5_check_01..05.png`) and side-by-side reference video keyframe strips (`ref_batch1..2.png`), inspect all 4 angles, and confirm fixes.
- [x] M7: Add permanent 16th regression test suite in `tests/workoutDemoStudio.test.ts`, pass `npm run qa:fast` (3,562 tests) and `npm run build:web`, and validate ExecPlan.

## Surprises & Discoveries

- 2026-12-18 — `C:\Users\palac\Desktop\Exercise_Videos` covers 256/256 exercises (259 files total, 0 missing).
- 2026-12-18 — 24-frame capsule self-collision and contact-drift auditing uncovered 5 HIGH-severity physical defects missed by prior tests (`lateral_lunge` 36cm ground foot slide, `kettlebell_halo` 7cm forearm-through-head clip, `childs_pose_lat_stretch`/`pigeon_stretch`/`frog_groin_stretch` 6–23cm flat-hand sliding) plus `skater_hop` 2.3cm shin-shin clip and `meadows_row`/`burpee`/`mountain_climber`/`worlds_greatest_stretch` forearm-thigh collisions.
- 2026-12-18 — Comparing extracted MediaPipe 3D human joint ROM against the rig surfaced shallow-ROM exercises (`triceps_pushdown` 47° vs 93°, `seated_leg_curl` 54° vs 100°, `cable_row` 57° vs 95°, `lat_pulldown` 61° vs 134°, `leg_press` 44° vs 105°, `pistol_squat` 81° vs 143°, `lateral_raise` 63° vs 108°, `seated_dumbbell_shoulder_press` 90° vs 163°).

## Decision Log

- 2026-12-18 — Adopted Hybrid Reference-Grounded Retargeting + Runtime Biomechanical Solver architecture: offline MediaPipe 3D pose extraction in scratch venv (zero raw videos/models committed), compact video-calibrated runtime tempo table (`referenceTempoData.ts`), 6 C1/C2 biomechanical tempo archetypes + smooth elbow-pole anti-clipping + scapulohumeral rhythm (`biomechanicsSolver.ts`), and targeted equipment-anchored animation upgrades.

## Validation Ledger

- 2026-12-18 — `extract_poses.py` (MediaPipe PoseLandmarker 3D across 256 videos) — PASS (255/256 tracked cleanly, 171 periodic rep detections).
- 2026-12-18 — `deep_physics_audit.mjs` — PASS (reduced HIGH self-clipping & contact-drift violations from 5 to 0 across all 256 exercises at 24 frames/rep).
- 2026-12-18 — `render-sheets.mjs --prefix v5_check` + `make_ref_strip.py` — PASS (5 8-column WebGL contact sheets visually verified across 3/4, Side, Front, Rear alongside real reference video strips).
- 2026-12-18 — `npx vitest run tests/workoutDemoStudio.test.ts --project unit` — PASS (16/16 tests).
- 2026-12-18 — `npm run qa:fast` — PASS (`tsc --noEmit`, `eslint . --max-warnings 0`, 194 test files / 3,562 unit tests, 5 release/parity guards).
- 2026-12-18 — `npm run build:web` — PASS (production web PWA export clean).

## Changed Files / Areas

- `reboot/workout/studio3d/biomechanicsSolver.ts` — Runtime biomechanical rep curves (6 archetypes), scapulohumeral rhythm, and smooth zero-pop torso/head capsule anti-clipping.
- `reboot/workout/studio3d/referenceTempoData.ts` — Video-calibrated rep durations for all 256 `MovementAnimId`s.
- `reboot/workout/studio3d/animations/index.ts` — Wired `evaluateBiomechanicalRepCurve`, `refinePoseBiomechanics`, and `REFERENCE_REP_DURATION_SEC`.
- `reboot/workout/studio3d/animations/{arm,back,cardio,leg,mobility,shoulder}Anims.ts` — Fixed contact drift, capsule self-collisions, and shallow ROMs grounded in reference videos.
- `tests/workoutDemoStudio.test.ts` — Added permanent 16th regression test enforcing video-calibrated tempo bounds, zero forearm-torso/arm-head self-clipping, and zero planted foot/hand drift across all 256 exercises.

## Recovery / Resume Instructions

Campaign complete. Re-run `npx vitest run tests/workoutDemoStudio.test.ts --project unit` and `npm run qa:fast` for regression checks.

## Outcomes & Retrospective

- Status: Completed.
- Summary: Grounded the 256-exercise 3D workout library in real human reference videos via offline MediaPipe 3D pose extraction, added a universal runtime biomechanical solver (`biomechanicsSolver.ts`) and video-calibrated tempo data (`referenceTempoData.ts`), eliminated all HIGH-severity capsule self-clipping and planted-contact drift across all 256 exercises, upgraded shallow-ROM movements to match real human kinematics, visually verified rendered WebGL sheets side-by-side with reference video frames across 4 angles, and locked all invariants into permanent unit tests (`16/16`) with `npm run qa:fast` (3,562 tests) and `npm run build:web` green.
- Follow-up: Future iterations can further expand full-trajectory retargeting for any individual exercise using the offline pipeline established in scratch.
