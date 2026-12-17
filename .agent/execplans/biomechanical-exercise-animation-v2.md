# ExecPlan: Biomechanically Accurate Exercise Animation Redesign (4 Experimental Exercises)

Plan-Version: 2
Status: BLOCKED

## Purpose / User Outcome

Investigate why the previous reference-driven POC (`b5b6cabe` on `poc/reference-driven-exercise-animations`) still exhibits anatomically incorrect movements, unnatural body coordination, awkward exercise execution, and limb-to-limb/body interpenetration (with Treadmill Run looking especially unnatural). Establish a fundamentally superior, biomechanically accurate, collision-free, scalable human animation methodology and prove it exclusively on the 4 experimental exercises:

1. **Treadmill Run** (`cardio_run`)
2. **Mountain Climber** (`mountain_climber`)
3. **Burpee** (`burpee`)
4. **World's Greatest Stretch** (`worlds_greatest_stretch`)

## Context

- Branch: `poc/reference-driven-exercise-animations` (isolated from `main`; `b5b6cabe` preserved as git tag `baseline/poc-reference-anim-v1`). `main` and production remain untouched.
- **Parked indefinitely by explicit user instruction on 2026-12-18.** All experimental implementations, rig assets, offline pipeline scripts, motion data, and validation evidence have been preserved on this branch and summarized in `docs/workout-studio/biomechanical-animation-v2-parked-handoff.md`.

## Scope

- Forensic root-cause audit of `b5b6cabe` (3D self-intersections, anatomical ROM/coordination errors, 3-angle visuals).
- External research on human biomechanics, optical mocap, Blender skinned rigging/retargeting, Three.js skinned animation, and self-collision avoidance.
- Head-to-head architecture comparison (`FormaRig` vs `Mesh2Motion` vs `MPFB2 2.0.18` 53-bone UE5 skinned rig).
- Prototype implementation, A/B Compare UI, offline Blender 4.5 pipeline, and deterministic 96-frame FK + collision test suite strictly for the 4 target exercises.

## Non-Goals

- Scaling to the remaining 252 exercises prior to user acceptance.
- Merging to `main` or deploying to production.
- Modifying unrelated SuperHabits studios, SQLite schema, or sync/backup layers.

## Current Checkpoint

- Current milestone: Parked indefinitely at late Phase 5 (3/4 exercises passed Round 2 skeptical visual review; 12/13 biomechanical tests passing; Mountain Climber knee clearance unresolved).
- Completed:
  - **Phase 1 (Baseline Forensics)**: Quantified `b5b6cabe` defects across 96 frames/cycle (`scripts/motion-pipeline/harnesses/forensic_audit.ts.txt`) and rendered 3-angle baseline filmstrips (`docs/workout-studio/v2-parked-evidence/baseline_sheets/`).
  - **Phase 2 (External Research)**: Surveyed biomechanics literature, collision-free retargeting, commercial-safe mocap datasets (15 optical running BVHs, Mesh2Motion CC0 animations, MPFB2 2.0.18 CC0 humanoid + 53-bone UE5 skeleton), and 5 real-world human reference videos with MediaPipe Heavy pose extractions (`scripts/motion-pipeline/data/extracted_refs/`).
  - **Phase 3 (Architecture Prototyping)**: Compared 3 Treadmill Run prototypes and selected MPFB2 53-bone skinned athletic rig (`public/studio3d/forma_skinned_v2.glb`, 1,233 KB raw / 481 KB gzip, 15-zone `_MUSCLE_0..3` vertex attributes) + native Three.js `AnimationMixer`.
  - **Phase 4 (Pipeline & Runtime Integration)**: Built offline Blender 4.5 biomechanical pipeline (`scripts/motion-pipeline/bio_core.py`, `build_all_clips.py`), runtime player (`reboot/workout/studio3d/FormaSkinnedRig.ts`), 4 exported quaternion clips (`reboot/workout/studio3d/skinnedClips/*.ts`), `Skinned v2 | Baseline v1 | Compare` split-screen toggle (`Exercise3DCanvas.tsx`, `ExerciseDemoStage.tsx`), `.glb` MIME support (`scripts/serve-e2e.js`), and 13-test deterministic suite (`tests/biomechanicalSkinnedClips.test.ts`).
  - **Phase 5 (Partial Verification & Parking)**: All 4 clips reached `0.00 cm` 3D capsule self-penetration and `0.00 cm` surface gap. Independent Skeptical Biomechanics Reviewer passed `cardio_run`, `burpee`, and `worlds_greatest_stretch` (3/4 PASS) in Round 2; prior full `npm run qa:fast` and live Playwright WebGL check passed. On 2026-12-18 user instructed to stop/park indefinitely, conclude running tasks/subagents, preserve all progress, write concise handoff, and commit & push to `poc/reference-driven-exercise-animations`.
- In progress: None (parked).
- Important modified files:
  - `docs/workout-studio/biomechanical-animation-v2-parked-handoff.md`
  - `docs/workout-studio/v2-parked-evidence/` (comparisons, baseline sheets, live app screenshots)
  - `public/studio3d/forma_skinned_v2.glb`
  - `reboot/workout/ExerciseDemoStage.tsx`
  - `reboot/workout/studio3d/Exercise3DCanvas.tsx`
  - `reboot/workout/studio3d/FormaSkinnedRig.ts`
  - `reboot/workout/studio3d/skinnedClips/*`
  - `scripts/motion-pipeline/*` (pipeline scripts, harnesses, `.blend`, rest JSON, audit JSON, extracted pose JSONs, standalone v2 GLBs)
  - `scripts/serve-e2e.js`
  - `tests/biomechanicalSkinnedClips.test.ts`
  - `.agent/execplans/biomechanical-exercise-animation-v2.md`
- Last successful validation: Prior full `npm run qa:fast` PASS (tsc, eslint `--max-warnings 0`, 195 unit suites / 3,576 tests); live Playwright WebGL check PASS (0 console/page errors, `forma_skinned_v2.glb` HTTP 200); latest `tests/biomechanicalSkinnedClips.test.ts` 12/13 PASS (all 4 exercises `0.00 cm` self-penetration).
- Current failures: `tests/biomechanicalSkinnedClips.test.ts` 1 failing assertion on `mountain_climber` (`minKneeY = 0.157 m` vs `> 0.20 m`). Intentionally left unfixed per user's stop-and-park instruction.
- Relevant quarantines: None.
- Blockers: Parked indefinitely by user request until a fundamentally better motion acquisition/synthesis approach is chosen.
- Condition required to unblock: User decision to resume with a new motion acquisition/synthesis strategy (see `docs/workout-studio/biomechanical-animation-v2-parked-handoff.md`).
- Exact resume action after unblock: Read `docs/workout-studio/biomechanical-animation-v2-parked-handoff.md`, decide whether to replace analytical IK / 2D-video-calibrated clips with optical MoCap or physics-tracked SMPL-X capture, and avoid repeating the documented dead ends.
- Exact next action: None — parked indefinitely per user instruction.
- Remaining definition of done:
  - Resolve `mountain_climber` knee clearance (`minKneeY > 0.20 m`) or replace with superior real 3D capture pipeline.
  - Re-render Tri-Panel comparisons + GIFs with updated `build_comparisons.py` and re-verify 4/4 multi-angle visual quality.
  - Run fresh `npm run qa:fast`, `npm run build:e2e`, and live preview inspection before any user acceptance or scaling discussion.

## Progress

- [x] Phase 1: Empirical forensic audit of `b5b6cabe` baseline (3D collisions, kinematics, multi-angle visuals)
- [x] Phase 2: Extensive external research (biomechanics, mocap datasets, rigging/retargeting, collision prevention, Three.js skinned rigs)
- [x] Phase 3: Experimental comparison of alternative rig & motion architectures
- [x] Phase 4: Real-world reference acquisition, retargeting, biomechanical optimization & runtime implementation for the 4 exercises
- [ ] Phase 5: Complete 4/4 multi-angle collision, kinematic, and reference-aligned visual validation (3/4 passed Round 2; parked before final MC fix/re-render)
- [ ] Phase 6: Final QA gates & user acceptance (parked indefinitely; handoff documented and pushed to experimental branch)

## Surprises & Discoveries

- 2026-12-17 — `treadmillRunClip.ts` uses constant frozen `elbowPoleL/R = [±0.2811, -0.5822, -0.7629]` on every frame and positive `kneePoleR.x = +0.2347` (forcing right knee inward toward left leg).
- 2026-12-17 — `FormaRig` (`mannequin.ts`) is not a skeletal hierarchy; switching to MPFB2 2.0.18 53-bone UE5 skinned mesh + Three.js `AnimationMixer` solved joint disconnect, missing clavicles/toes, and rigid capsule seams.
- 2026-12-17 — MPFB2 `shape_key_clear()` wipes macro sculpt keys unless baked via `shape_key_add(..., from_mix=True)` first.
- 2026-12-17 — MPFB2 UE5 `game_engine` bone axes: arms posterior elbow pole is `+Y`, legs kneecap is `-Y`, hand palm-inward is `+Z`, finger curl is `+X`; Three.js `GLTFLoader` lowercases `_MUSCLE_0..3` to `_muscle_0..3`.
- 2026-12-17 — Optical MoCap (`ACCAD`) and artist-cleaned mocap (`Mesh2Motion`) outperform 2D-video-calibrated analytical IK (`Mountain Climber`, `World's Greatest Stretch`) in subtle whole-body coordination and naturalism.

## Decision Log

- 2026-12-17 — Preserved `b5b6cabe` via git tag `baseline/poc-reference-anim-v1` and isolated all experimental work on `poc/reference-driven-exercise-animations` (never touching `main`).
- 2026-12-17 — Selected MPFB2 2.0.18 53-bone skinned rig (`public/studio3d/forma_skinned_v2.glb`) + native Three.js `AnimationMixer` over `FormaRig` and `Mesh2Motion` base rig.
- 2026-12-18 — Parked development indefinitely per explicit user instruction; preserved all code, rig/motion assets, scripts, and visual evidence on `poc/reference-driven-exercise-animations` with concise handoff (`docs/workout-studio/biomechanical-animation-v2-parked-handoff.md`).

## Validation Ledger

- 2026-12-17 — `build_athlete_rig.py` — PASS — 13,380 verts, 53 bones, 481 KB gzip, 1:1 baked height parity (`1.780 m`), `_MUSCLE_0..3` present.
- 2026-12-17 — `npm run qa:fast` (pre-final-MC-tweak) — PASS — `tsc --noEmit`, `eslint . --max-warnings 0`, 195 unit suites (3,576 tests), and repo guards all passed.
- 2026-12-17 — Live Playwright WebGL verification (`verify_live_app.mjs` on port 8085) — PASS — HTTP 200 for `forma_skinned_v2.glb`, 0 console/page errors, `Skinned v2` and `Compare` rendered cleanly.
- 2026-12-17 — Independent Skeptical Biomechanics Reviewer (Round 2) — PARTIAL (3/4 PASS) — `cardio_run` PASS, `burpee` PASS, `worlds_greatest_stretch` PASS, `mountain_climber` NEEDS FIX (knee clearance).
- 2026-12-17 — Latest `vitest run tests/biomechanicalSkinnedClips.test.ts` (at park) — PARTIAL (12/13 PASS) — All 4 clips `0.00 cm` 3D capsule penetration; `mountain_climber` `minKneeY = 0.157 m` < `0.20 m`.

## Changed Files / Areas

- `docs/workout-studio/biomechanical-animation-v2-parked-handoff.md` — Concise parked handoff for future resumption.
- `docs/workout-studio/v2-parked-evidence/` — Preserved Tri-panel comparison sheets, animated GIFs, baseline filmstrips, and live WebGL captures.
- `public/studio3d/forma_skinned_v2.glb` — Shared 53-bone skinned athletic rig.
- `reboot/workout/studio3d/FormaSkinnedRig.ts` — Runtime skinned rig + organic 15-zone muscle shader.
- `reboot/workout/studio3d/skinnedClips/` — 4 exported quaternion clips + pure-TS FK/collision evaluator.
- `reboot/workout/studio3d/Exercise3DCanvas.tsx` & `reboot/workout/ExerciseDemoStage.tsx` — Skinned v2 / Baseline v1 / Compare split-screen integration (strictly 4 exercises).
- `scripts/motion-pipeline/` — Full offline Blender 4.5 pipeline, research/comparison scripts, harnesses, `.blend`, rest/audit JSONs, extracted pose JSONs, and standalone v2 GLBs.
- `scripts/serve-e2e.js` — Added `.glb`/`.gltf` MIME types.
- `tests/biomechanicalSkinnedClips.test.ts` — 13-test deterministic biomechanical & 3D collision suite.
- `.agent/execplans/biomechanical-exercise-animation-v2.md` — Living ExecPlan (marked `Status: BLOCKED` / parked).

## Recovery / Resume Instructions

1. Read `docs/workout-studio/biomechanical-animation-v2-parked-handoff.md` first.
2. Verify branch is `poc/reference-driven-exercise-animations` and `baseline/poc-reference-anim-v1` points to `b5b6cabe`.
3. Do not repeat procedural/2D-video-IK tuning without a new capture/synthesis plan; consult the handoff's unresolved limitations and recommended next directions.

## Outcomes & Retrospective

- Status: Parked indefinitely (BLOCKED by user pause decision).
- Summary: Replaced disconnected capsule rig with a 53-bone skinned athletic rig, eliminated 3D capsule self-penetration across all 4 exercises (`0.00 cm`), passed independent visual review on 3/4 exercises (`cardio_run`, `burpee`, `worlds_greatest_stretch`), and built reusable A/B compare and collision-testing infrastructure. Parked before final Mountain Climber knee-clearance resolution at user's request to await a better motion methodology.
- Follow-up: Await user decision on a future animation acquisition/synthesis direction.
