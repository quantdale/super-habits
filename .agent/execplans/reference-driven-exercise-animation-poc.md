# ExecPlan: Reference-Driven 3D Exercise Animation Proof of Concept

Plan-Version: 2
Status: COMPLETED

## Purpose / User Outcome

Establish a fundamentally more reliable, repeatable, **reference-driven 3D exercise animation methodology** for SuperHabits' Workout Studio that eliminates AI-estimated movement inaccuracies by driving animations from real-world human motion references (CC0/permissive optical motion capture, Blender-retargeted clips, and real-world video 3D pose extraction + biomechanical contact solving) rather than hand-guessed parametric sine waves.

Prove the methodology on **exclusively 4 target exercises** where the user personally observed inaccuracies:

1. **Treadmill Run** (`treadmill_run` / `cardio_run`)
2. **Mountain Climber** (`mountain_climber`)
3. **Burpee** (`burpee`)
4. **World's Greatest Stretch** (`worlds_greatest_stretch`)

Preserve SuperHabits' geometric satin-matte studio identity (`FormaRig`, 15 muscle highlight zones, 4 camera angles, 60fps mobile/PWA WebGL performance) and leave the remaining 252 exercises, Habits, Tasks, Passport, Nutrition, Focus, Settings, SQLite schema, and sync/backup untouched. Deliver everything on an isolated git branch (`poc/reference-driven-exercise-animations`) with an accessible live preview and a comprehensive scalability report.

## Context

- Authorities: `AGENTS.md`, `docs/PROJECT_STRUCTURE_MAP.md`, `.cursorrules`, `.cursor/rules/superhabits-rules.mdc`, `.agent/PLANS.md`.
- Branch: `poc/reference-driven-exercise-animations` (branched off `main` at `4fd5f007`). Not merged to `main` and not deployed to production.
- Architecture: `reboot/workout/studio3d/` — `Exercise3DCanvas.tsx` mounts Three.js `FormaRig` (`mannequin.ts`, `RIG_DIMS`) + `buildStudioEquipment` (`equipment.ts`) and calls `evaluateExerciseAnimation(animId, elapsedSec, eq, overrideCycle01)` each frame to produce a `RigPose`.
- Root causes diagnosed on baseline:
  - `cardio_run`: stance phase moved `+Z` against `-Z` belt (literal moonwalking), 50% walking duty factor, flat horizontal shoes.
  - `mountain_climber`: knees dropped onto mat, dead double-foot plank pause at `0.25/0.75`, frozen torso.
  - `burpee`: kneeling transitions, ~6 cm micro push-up shudder, bent-knee jump, sliding hands.
  - `worlds_greatest_stretch`: rigid hovering ribcage, straight-arm XY windmill instead of elbow-to-instep drop + thoracic uncoil, front foot planted off-mat.

## Scope

- Audit baseline 4 exercises via dense 12-frame Side/3-4 strips.
- Research real-world mocap datasets, `AssiamahS/opengym3d`, Mesh2Motion CC0, CMU optical mocap, academic dataset licenses, and video-to-3D-pose pipelines (`MediaPipe PoseLandmarker Heavy` vs `RTMW3D-x`).
- Build `motionClipPlayer.ts` emitting `RigPose` for existing `FormaRig` and generate 4 reference-driven clips in `reboot/workout/studio3d/referenceClips/`.
- Iterate through independent skeptical visual verification (`v3 -> v5 -> v6`) against real references until 4/4 pass.
- Validate via strict biomechanical unit tests, `npm run qa:fast`, `npm run build:web`, `npm run build:e2e`, and live Playwright WebGL checks on `http://localhost:8081`.
- Document methodology, references, results, limitations, and 256-exercise scalability in `docs/workout-studio/reference-driven-poc-report.md`.

## Non-Goals

- Modifying any of the other 252 exercises.
- Modifying Habits, Tasks, Passport, Nutrition, Focus, Settings, SQLite schema, or sync/backup layers.
- Merging into `main` or deploying to production (`super-habits.vercel.app`).
- Using AGPL, copyrighted, or non-commercial academic assets (GymVisual, Fit3D, AMASS, LAFAN1, Bandai) in shipped runtime code.

## Current Checkpoint

- Current milestone: All 6 phases completed and verified.
- Completed:
  - Phase 1: Baseline 12-frame Side & 8-col multi-angle audit completed and root causes documented.
  - Phase 2: Deep research completed (`Mocap & Reference Researcher` subagent `684e8ca6-adeb-4219-a348-f45b234da169` + `AssiamahS/opengym3d` audit + `MediaPipe Heavy` vs `RTMW3D-x` benchmark + license verification).
  - Phase 3: Built `reboot/workout/studio3d/motionClipPlayer.ts` (periodic Catmull-Rom + shortest-arc spherical direction interpolation + right-handed basis re-orthogonalization + arm-reach guard) preserving 100% of `FormaRig`.
  - Phase 4: Retargeted all 4 exercises via three-lane offline pipeline (CMU 120 Hz Vicon BVH, Mesh2Motion CC0 GLB NLA-splice in Blender 4.5, MediaPipe PoseLandmarker Heavy 3D + biomechanical contact solver) and wired ONLY the 4 target exercises.
  - Phase 5: Ran 3 rounds of skeptical independent visual verification (`d8537eca-be65-4244-800a-2173996a8a94`) across 12-frame Side, 12-frame 3/4, 8-col multi-angle, and 36-frame GIF loops -> **4 / 4 PASS on v6**.
  - Phase 6: Passed `tests/referenceMotionClips.test.ts` + `tests/workoutDemoStudio.test.ts` (`20/20`), `npm run qa:fast` (`tsc` 0 errors, `eslint` 0 errors/0 warnings, `195/195` test files / `3,566/3,566` tests PASS, all 5 repo guards OK), `npm run build:web`, `npm run build:e2e`, live Playwright WebGL check on `http://localhost:8081` (`0` errors, all 4 live animated), and authored `docs/workout-studio/reference-driven-poc-report.md`.
- In progress: None.
- Important modified files:
  - `reboot/workout/studio3d/motionClipPlayer.ts`
  - `reboot/workout/studio3d/referenceClips/treadmillRunClip.ts`
  - `reboot/workout/studio3d/referenceClips/mountainClimberClip.ts`
  - `reboot/workout/studio3d/referenceClips/burpeeClip.ts`
  - `reboot/workout/studio3d/referenceClips/worldsGreatestStretchClip.ts`
  - `reboot/workout/studio3d/animations/cardioAnims.ts`
  - `reboot/workout/studio3d/animations/mobilityAnims.ts`
  - `reboot/workout/studio3d/animations/index.ts`
  - `tests/referenceMotionClips.test.ts`
  - `docs/workout-studio/reference-driven-poc-report.md`
  - `.agent/execplans/reference-driven-exercise-animation-poc.md`
- Last successful validation: `npm run qa:fast` (`3,566/3,566` unit tests PASS, `0` TS/ESLint issues), `npm run build:web`, `npm run build:e2e`, live Playwright WebGL verification on `http://localhost:8081` (`0` errors), and v6 independent visual audit (`4/4 PASS`).
- Current failures: None.
- Relevant quarantines: None.
- Blockers: None.
- Condition required to unblock: None.
- Exact resume action after unblock: None.
- Exact next action: None — POC complete on isolated branch `poc/reference-driven-exercise-animations` with live preview running at `http://localhost:8081` for user evaluation.
- Remaining definition of done: None (all items verified and complete).

## Progress

- [x] Phase 1: Baseline audit of the 4 target exercises & FormaRig capabilities
- [x] Phase 2: Research real-world mocap datasets, OpenGym3D, retargeting & video-to-3D pipelines
- [x] Phase 3: Design & prototype reference-driven motion architecture (Blender 4.5 + FormaRig clip player)
- [x] Phase 4: Acquire, retarget, contact-solve & verify all 4 target exercises
- [x] Phase 5: Independent critical visual & motion verification against real references (`4/4 PASS` on v6)
- [x] Phase 6: Full QA, accessible live preview (`http://localhost:8081`), and methodology/scalability report

## Surprises & Discoveries

- 2026-12-17 — Baseline `cardio_run` literally ran backwards on the treadmill belt; static 4-frame contact sheets hid velocity-sign inversion.
- 2026-12-17 — `AssiamahS/opengym3d` (MIT) confirmed real-capture superiority via 3-lane sourcing (CMU optical, Mesh2Motion CC0, MediaPipe video-3D).
- 2026-12-17 — Mesh2Motion CC0 `jog.glb`/`sprint.glb` had exaggerated cartoon bounce (`65-71%` airborne), making CMU 120 Hz Vicon optical mocap (`cmu_35_17.bvh`) decisively superior for realistic running.
- 2026-12-17 — In prone plank/kick-back/mountain-climber 2-bone IK, lifting `ankle.y` (caused by downward-pointing shoe toe clearance or low pelvis) forces the knee downward below the ankle into a visual downward-V kneeling dip. Elevating pelvis naturally during switches + dorsiflexing swinging feet + enforcing `knee.y - ankle.y >= +0.08 m` eliminated the defect completely.
- 2026-12-17 — Arc-length resampling over-weighted knee/ankle travel during Burpee hops, compressing the high-plank + push-up into 9% of the cycle; phase-aware cadence weighting restored textbook `0.25 High Plank -> 0.33 Deep Chest-to-Floor Push-up -> 0.42 High Plank` form.

## Decision Log

- 2026-12-17 — Isolated all POC changes to branch `poc/reference-driven-exercise-animations` off `main` (`4fd5f007`); never merged or deployed to production.
- 2026-12-17 — Retargeted external motion references onto existing `FormaRig` via `motionClipPlayer.ts` instead of replacing character meshes with raw GLBs, preserving geometric satin-matte identity and all 15 muscle highlight zones.
- 2026-12-17 — Used headless Blender 4.5.3 LTS CLI (`--background --factory-startup --python`) + `@gltf-transform/cli` decompression for deterministic offline retargeting, and `MediaPipe PoseLandmarker Heavy` over slower pixel-space `RTMW3D-x` for video-to-3D extraction.
- 2026-12-17 — Excluded non-commercial academic datasets (Fit3D, FLAG3D, AMASS, LAFAN1, Bandai) to keep all shipped motion data cleanly licensed (CC0-1.0, unrestricted CMU MoCap, derived anonymized kinematics).
- 2026-12-17 — Served the hermetic `build:e2e` bundle locally at `http://localhost:8081` (`scripts/serve-e2e.js`) so the user has an immediate live preview with COOP/COEP OPFS support and zero risk of live Supabase or production side effects.

## Validation Ledger

- 2026-12-17 — `npx vitest run tests/referenceMotionClips.test.ts tests/workoutDemoStudio.test.ts --project unit`: PASS (`20/20`).
- 2026-12-17 — Independent Visual Verifier (`d8537eca-be65-4244-800a-2173996a8a94`): v3 (`WGS PASS`, `Run PASS minor`, `MC FAIL`, `Burpee FAIL`) -> v5 (`Run PASS`, `Burpee PASS`, `WGS PASS`, `MC FAIL`) -> v6 (**4/4 PASS** across `v6_side12.png`, `v6_3q12.png`, `v6_multiangle.png`).
- 2026-12-17 — `npm run qa:fast`: PASS (`tsc --noEmit` 0 errors, `eslint . --max-warnings 0` 0 errors/0 warnings, `vitest run --project unit` `195/195` files / `3,566/3,566` tests PASS, all 5 repo guards OK).
- 2026-12-17 — `npm run build:web`: PASS (`dist/` exported).
- 2026-12-17 — `npm run build:e2e`: PASS (hermetic `dist/`, `0` Supabase hosts).
- 2026-12-17 — Live Playwright WebGL verification on `http://localhost:8081`: PASS (all 4 exercises `canvasVisible=true`, `liveAnimated=true`, `TOTAL_ERRORS=0`).

## Changed Files / Areas

- `reboot/workout/studio3d/motionClipPlayer.ts` — Reference motion clip runtime player (periodic Catmull-Rom + shortest-arc spherical direction interpolation + right-handed basis re-orthogonalization).
- `reboot/workout/studio3d/referenceClips/treadmillRunClip.ts` — CMU 120 Hz Vicon retargeted Treadmill Run clip (48 frames).
- `reboot/workout/studio3d/referenceClips/mountainClimberClip.ts` — 7-cycle MediaPipe 3D retargeted Mountain Climber clip (48 frames).
- `reboot/workout/studio3d/referenceClips/burpeeClip.ts` — Blender 4.5 CC0 `burpee.glb` + `pushup.glb` spliced clip (56 frames).
- `reboot/workout/studio3d/referenceClips/worldsGreatestStretchClip.ts` — MediaPipe 3D retargeted World's Greatest Stretch clip (56 frames).
- `reboot/workout/studio3d/animations/cardioAnims.ts` — Wired `cardio_run`, `mountain_climber`, `burpee` to `evaluateReferenceMotionClip` + belt travel sync; other cardio exercises untouched.
- `reboot/workout/studio3d/animations/mobilityAnims.ts` — Wired `worlds_greatest_stretch` to `evaluateReferenceMotionClip`; other mobility exercises untouched.
- `reboot/workout/studio3d/animations/index.ts` — Updated natural cycle durations for `cardio_run` (`0.74 s`) and `mountain_climber` (`1.15 s`).
- `tests/referenceMotionClips.test.ts` — Strict biomechanical & contact invariant tests for all 4 target exercises.
- `docs/workout-studio/reference-driven-poc-report.md` — Comprehensive methodology, references, results, limitations, and 256-exercise scalability report.
- `.agent/execplans/reference-driven-exercise-animation-poc.md` — POC ExecPlan (`Status: COMPLETED`).

## Recovery / Resume Instructions

1. Branch `poc/reference-driven-exercise-animations` contains all POC work cleanly committed without touching `main`.
2. Preview locally anytime via `npm run build:e2e && node scripts/serve-e2e.js --port 8081`.
3. See `docs/workout-studio/reference-driven-poc-report.md` for next-step scaling roadmap.

## Outcomes & Retrospective

- Status: Completed.
- Summary: Established a proven 3-lane reference-driven animation methodology (CMU optical mocap, Blender-spliced CC0 GLBs, and MediaPipe Heavy 3D video extraction + contact solving) retargeted cleanly onto `FormaRig`. All 4 target exercises earned independent skeptical visual `PASS` verdicts, passed all 3,566 unit tests + `qa:fast` + live WebGL checks, and are live for user preview at `http://localhost:8081`.
- Follow-up: Await user evaluation of the live preview before promoting the offline pipeline to `tools/motion-pipeline/` and rolling out quantized clip chunks across the remaining 252 exercises.
