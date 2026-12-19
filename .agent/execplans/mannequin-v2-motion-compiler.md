# ExecPlan: Super Habits Mannequin V2 & Reference-Driven Motion Compiler

Plan-Version: 2
Status: COMPLETED

## Purpose / User Outcome

Eliminate anatomically unrealistic movement, limb-to-limb/torso/equipment/surface clipping, joint-limit violations, contact drift, and rhythmic cadence bugs across the SuperHabits 3D Workout Studio by building:

1. **Mannequin V2 (`FormaRigV2`)**: a CC0-1.0 MPFB2-derived `1.80 m` (`RIG_DIMS`-calibrated) 66-bone clean-axis skinned mannequin with baked twist bones, 8 pose-space corrective morph targets, 15-zone `_MUSCLE_0..3` vertex highlighting, 8 parameterized hand grip postures at `grip_socket_l/r`, and 18 GLB-embedded collision proxies.
2. **Universal MuJoCo + Mink Constraint & Equipment System**: calibrated `forma_v2.xml` MJCF humanoid + 44-station `EquipmentInteractionSpec` across all 21 `EquipmentCategory` values with `CollisionAvoidanceLimit`, contact-allowed semantics, phase-based contact pinning, and C2 periodic loop closure.
3. **Reference-Driven Motion Compiler & `.shanim` v1-Compact Runtime**: native-FPS (24-30 fps) active-window pose extraction (`RTMPose COCO-WholeBody` + `MediaPipe Heavy`, Apache-2.0) + permissive MoCap (`ACCAD` CC BY 3.0 / `CMU` / `Mesh2Motion` CC0-1.0) -> MuJoCo/Mink trajectory optimization -> quantized `.shanim` binary packs (`~330-460 KB` gzip for 256 exercises, `0 KB` JS bundle bloat) lazy-loaded with PWA SW caching (`public/sw.js` + `scripts/pwa-shell-revision.mjs`), plus `Skinned v2 | Baseline v1 | Compare` UI.
4. **Automated Biomechanical QA & Visual/WebGL E2E Certification**: dense `>= 60-96` sample/cycle collision, mesh-grounding, joint ROM, grip/contact drift, cadence/cycle-unit, reference-correlation gate (`tools/motion-pipeline/qa_gate.py` + `tests/workoutMotionQaGate.test.ts`), and `e2e/workout-studio3d.spec.ts` WebGL E2E smoke.
5. **Pilot Validation & Full 256-Exercise Migration**: empirically prove V2 beats `9c31534e` on a 12+ exercise pilot set before migrating and accounting for all 256 exercises (`docs/workout-studio/migration-ledger-256.md`), keeping the architecture scalable to 1,000-5,000+ exercises.

## Context

- **Authorities:** `AGENTS.md`, `.agent/PLANS.md`, `docs/PROJECT_STRUCTURE_MAP.md`, `.cursorrules`, `.cursor/rules/superhabits-rules.mdc`, and teamwork specification `SPEC.md` (`orchestrator_1/SPEC.md`).
- **Branch & Baselines:** `feat/mannequin-v2-motion-compiler` forked at `9c31534e` (matching `main`, with `FormaRig` + `biomechanicsSolver.ts` + `referenceTempoData.ts` + 16/16 `tests/workoutDemoStudio.test.ts`). Parked POC branch `poc/reference-driven-exercise-animations` (`06e3af81`, diverged from `4fd5f007`) holds salvageable MPFB2 53-bone GLB, `FormaSkinnedRig.ts`, `fkEvaluator.ts`, and `Compare` UI.
- **Offline Reference Corpus:** `C:\Users\palac\Desktop\Exercise_Videos` (259 `.mp4` files, `5.50 GB`, 256/256 mapped in `c7344a31/scratch/exercise_video_map.json`). Strictly offline input; never committed or bundled.
- **Python Environment:** Dedicated outside-repo Python 3.13 venv at `C:\Users\palac\.venvs\superhabits-motion` (`mujoco`, `mink`, `scipy`, `numpy`, `mediapipe`, `rtmlib`, `onnxruntime`, `opencv-python-headless`, `pillow`, `trimesh`) plus Blender 4.5.3 LTS (`C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`).
- **Licensing Gate:** Zero non-commercial `SMPL`/`SMPL-X`/`AMASS`/`Human3.6M`/`GVHMR`/`WHAM` dependencies. Commercially safe stack only (`CC0-1.0`, `Apache-2.0`, `BSD-3`, `CC BY 3.0`, `CMU`).

## Scope

- `reboot/workout/**` (preserving 256-exercise catalog counts `28/34/28/34/48/32/26/26`, `ExerciseDemoStage` props, `inferExerciseModality`)
- `public/studio3d/**`, `public/sw.js`, `scripts/pwa-shell-revision.mjs`, `scripts/serve-e2e.js`
- `tools/motion-pipeline/**` (outside-repo venv & caches)
- `tests/workout*`, `e2e/workout-studio3d.spec.ts`
- `docs/workout-studio/**`, `docs/PROJECT_STRUCTURE_MAP.md`

## Non-Goals

- Modifying Habits, Tasks, Focus, Nutrition, Passport, Settings, SQLite schema (`core/db/*`), sync/backup (`core/sync/*`, `core/backup/*`, `core/portable/*`), or `app/` routing.
- Changing the 256-exercise catalog size, IDs, `animId`s, 15 `MuscleZoneId`s, or 21 `EquipmentCategory` values.
- Committing `.mp4` videos, `.venv` directories, ML model weights, or raw pose caches into Git.
- Adding `data-testid` attributes or `StyleSheet.create`.
- Native `expo-gl` + `expo-file-system` `.shanim` asset caching (out of M4 web-only scope; native keeps its existing fallback).

## Current Checkpoint

- Current milestone: Final Gate 1 & Gate 2 Certification Complete (M1–M6b Complete).
- Completed:
  - M1: Archaeology, Baseline Audit & `SPEC.md` (`9c31534e` baseline 16/16).
  - M2: Created & validated `.agent/execplans/mannequin-v2-motion-compiler.md`; provisioned outside-repo Python 3.13 venv (`C:\Users\palac\.venvs\superhabits-motion`); completed Stage 2 Part A (native 24–30 fps cadence on 10 anomaly exercises) & Part B (Method 1 vs Method 2 vs baseline benchmark on 5 hard exercises) -> `docs/workout-studio/methodology-research.md`.
  - M3a: Authored 66-bone clean-axis `1.80 m` `public/studio3d/forma_skinned_v2.glb` (`1,267,920` B, 13,380 verts, twist bones, 8 PSD morphs, `_MUSCLE_0..3`, `grip_socket_{l,r}`, `heel_socket_{l,r}`, 18 `collisionProxies`) + `tools/motion-pipeline/mannequin_v2_rest.json`, `build_mannequin_v2.py`, `reboot/workout/studio3d/FormaSkinnedRig.ts`, and `collisionModel.ts`.
  - M3b: Built `tools/motion-pipeline/mjcf/forma_v2.xml`, `forma_v2_collision_pairs.json`, `48` modular equipment MJCF XMLs (`mjcf/equipment/*.xml`), `build_mjcf.py`, `validate_mjcf.py`, and `reboot/workout/studio3d/equipmentInteraction.ts` across all 44+ stations / 21 `EquipmentCategory` values.
  - M4: Implemented `tools/motion-pipeline/compiler/` (`video_extractor.py`, `motion_compiler.py`, `family_templates.py`, `shanim_encoder.py`, `qa_gate.py`, `render_sheets.py`, `cli.py`), `.shanim` v1-Compact `clipLoader.ts`, `skinnedClips/{types,fkEvaluator,index}.ts`, `Exercise3DCanvas.tsx` / `ExerciseDemoStage.tsx` `Skinned v2 | Baseline v1 | Compare` UI, `public/sw.js` + `scripts/pwa-shell-revision.mjs` + `scripts/serve-e2e.js` `.glb`/`.shanim` caching, `tests/workoutMotionQaGate.test.ts`, and `e2e/workout-studio3d.spec.ts`.
  - M5a/b: Compiled, audited (192 samples/cycle), and visually inspected 14 pilot exercises (`14/14 PASS`, `0 BLOCKERs`) in `docs/workout-studio/pilot-validation-report.md` and `tools/motion-pipeline/pilot_cadence_updates.json`.
  - M6a & Gate 2 Repairs (1–3): Re-compiled and audited all 256 exercises (`batch_m6.py` + `qa_gate.py` 192 samples/cycle + TS parity + raw keyframe continuity `<= 15 deg`, `dot >= 0.40`) -> **`253/256` (`98.8%`) Compiled V2** (`230 MIGRATED_V2` [`227 lane1_video` + `3 lane2_mocap`] + `23 HYBRID_V2` [`lane3_hybrid`]) + **`3` `RETAINED_V1`** (`bar_muscle_up`, `kettlebell_halo`, `leg_press`); `72` clean PASS (`0` BLOCKER, `0` WARN), `181` PASS with advisory WARN (`181` `reference_correlation` + `4` `skin_fold_knee_l/r`), `3` FAIL (`RETAINED_V1`); packs total `3,383,168` B (`3.23 MiB`) across `8` `.shanim` files + `manifest.json` (`205,422` B). Resolved `FormaSkinnedRig.ts` material prefix match + grip reset, `equipmentInteraction.ts` parity fixes, `stance_sched` init, `abWheel`/`landmine` grip telemetry, and `eslint.config.mjs`/`.gitignore` hygiene; updated `docs/workout-studio/migration-ledger-256.md` and `docs/workout-studio/final-acceptance-report.md`.
  - M6b & Final Gate 1 / Gate 2 Certification: Synced `referenceTempoData.ts` 1:1 (`0` diffs across 256 exercises), permanent regression tests `tests/workoutMotionQaGate.test.ts` (`7/7`) & `tests/workoutDemoStudio.test.ts` (`16/16`), durable docs (`docs/PROJECT_STRUCTURE_MAP.md`, `docs/workout-studio/motion-compiler-architecture.md`, `final-acceptance-report.md`); passed Final Gate 1 (`npm run qa:fast` 195 unit files / 3,569 tests, `npm run test:integration` 157/158 files / 1,050 tests, `npm run build:web`, hermetic `npm run build:e2e`, `e2e/workout-studio3d.spec.ts` `1/1`) and Gate 2 (Reviewers 1 & 2 `0` BLOCKERs, Empirical Challenger Probe 1–3 across 253 V2 clips + 9 exercises in Desktop `1280×800` & MobileNarrow `390×844` headless WebGL with `0` console/page/404 errors).
- In progress: None.
- Important modified files: `public/studio3d/**`, `reboot/workout/studio3d/**`, `reboot/workout/ExerciseDemoStage.tsx`, `tools/motion-pipeline/**`, `public/sw.js`, `scripts/{pwa-shell-revision.mjs,serve-e2e.js}`, `tests/{workoutMotionQaGate.test.ts,workoutDemoStudio.test.ts}`, `e2e/workout-studio3d.spec.ts`, `eslint.config.mjs`, `.gitignore`, `docs/PROJECT_STRUCTURE_MAP.md`, `docs/workout-studio/**`, `.agent/execplans/mannequin-v2-motion-compiler.md`.
- Last successful validation: Final Gate 1 (`npm run qa:fast`, `npm run test:integration`, `npm run build:web`, `npm run build:e2e`, `e2e/workout-studio3d.spec.ts` `1/1`), Final Gate 2 (Reviewers 1 & 2 `0` BLOCKERs + Challenger Probes 1–3 PASS), `npx vitest run tests/agentDocConsistency.test.ts --project unit`, and `npm run agent:plan:validate -- --plan .agent/execplans/mannequin-v2-motion-compiler.md`.
- Current failures: None.
- Relevant quarantines: `bar_muscle_up` (`col_abdomen<->pu_top_bar` `14.24 cm` / `col_head<->col_hand_r` `6.02 cm`), `kettlebell_halo` (`col_head<->col_lowerarm_l` `14.30 cm` / `kb_ball` `7.04 cm` / `contact_drift` `4.28 cm`), and `leg_press` (`legPress.xml` `0.480 m` sled + `col_abdomen<->col_thigh_l` `2.75 cm` / `lp_footplate` `1.31 cm` / `grip_err` `1.63 cm`) intentionally remain `RETAINED_V1` in `manifest.json` per Quality-First Rule.
- Blockers: None.
- Condition required to unblock: None.
- Exact resume action after unblock: None.
- Exact next action: None — campaign complete; ready for user evaluation on branch `feat/mannequin-v2-motion-compiler`.
- Remaining definition of done: None — all M1–M6b deliverables and Final Gate 1 & Gate 2 checks validated.

## Progress

- [x] M1: Archaeology, Baseline Audit & `SPEC.md` (2026-12-18)
- [x] M2: ExecPlan & Motion Methodology Spike (`tools/motion-pipeline/spike/`, `docs/workout-studio/methodology-research.md`) (2026-12-18)
- [x] M3: Mannequin V2 (66-bone GLB) & 44-Station Equipment MJCF Spec (2026-12-19)
- [x] M4: Reference-Driven Motion Compiler, `.shanim` Runtime, PWA Caching & QA/E2E Gate (2026-12-19)
- [x] M5: Pilot Validation (14 Pilot Exercises) & Cadence Overhaul (2026-12-19)
- [x] M6a: 256-Exercise Batch Migration, Gate 2 Repairs & Acceptance Ledger (`253/256` V2, `3` `RETAINED_V1`) (2026-12-19)
- [x] M6b & Final Certification: Cadence/Test Sync (`referenceTempoData.ts` 1:1 across 256 exercises), Durable Docs, `qa:fast` + `test:integration` + `build:web` + `build:e2e` + `workout-studio3d.spec.ts` + Gate 2 Reviewers & Challenger PASS (2026-12-19)

## Surprises & Discoveries

- 2026-12-18 (M1): `referenceTempoData.ts` timing anomalies traced to `c7344a31/scratch/extract_poses.py` sampling unsegmented 29s-433s videos at `6.0 fps` with a `1.17 s` Savitzky-Golay filter (`win=7`) + family-median fallbacks (`3.68s`/`3.80s`/`4.20s` clusters), slowing `cardio_run` (`3.68s`), `jump_rope` (`3.50s`), `cardio_bike` (`3.68s`), and `mountain_climber` (`3.68s`) by 2.5x-4.9x while making `turkish_get_up` (`2.83s`) 3x too fast.
- 2026-12-18 (M1): `0 / 16` existing `e2e/workout*.spec.ts` tests exercise `Exercise3DCanvas` / WebGL rendering.
- 2026-12-18 (M2): Raw RGB `frame_diff` shot ranking falsely favors static/talking-head segments with animated text overlays or camera zooms (e.g., `208 - Mountain Climber` `[20..28s]` had `std_knee_y = 0.0005`); an 8-shot sequential 6-frame sparse MediaPipe pose-kinetic probe eliminates talking heads and static holds while avoiding expensive 4K random seeks.
- 2026-12-18 (M2): `mink.CollisionAvoidanceLimit` prevents _new_ crossings when `dist > d_min` (`gain * (dist - d_min)`), but when `dist < 0` (from initial pose or `CubicSpline` midpoint interpolation across curved arcs) it only constrains `Δd >= 0` (`sign` flips to `+1`) rather than pushing out. Adding outward normal-Jacobian repulsion (`push_out_of_collision`) before/after Pass-2 Mink QP reduced `m2m_burpee` and `worlds_greatest_stretch` forbidden penetrations (`8–11 cm`) to `0.000 cm` across all 96 samples.
- 2026-12-18 (M2): `Naver Anny-Fit` (Apache-2.0) requires Detectron2 + metric depth + VLM cues (~12–16+ GB VRAM recommended), exceeding the local 6 GB RTX 4050 GPU, whereas Method 1 (`RTMPose` + `MediaPipe Heavy` + `MuJoCo/Mink`) runs cleanly on CPU in ~1–3 s/clip solver time.
- 2026-12-19 (M5/M6a/Gate 2): Enforcing the Quality-First Rule (`0` BLOCKERs at 192 samples/cycle + raw adjacent-frame continuity `<= 15 deg`, `dot >= 0.40` + TS `fkEvaluator.ts` parity) fixed `trap_bar_deadlift` (`grip = 1.26 cm`, `sweep = 83.0°`) and `stance_sched` initialization while quarantining `bar_muscle_up` (`14.24 cm` `pu_top_bar`), `kettlebell_halo` (`14.30 cm` head/lowerarm + `7.04 cm` `kb_ball` + `4.28 cm` drift), and `leg_press` (`0.480 m` sled + `2.75 cm` thigh/abdomen squash) safely as `RETAINED_V1`.
- 2026-12-19 (Gate 2 Repair 3): `FormaSkinnedRig.ts` needed material prefix matching + grip reset across clip switches, `equipmentInteraction.ts` needed MJCF parity fixes (including `abWheel`/`landmine` bindings), and `eslint.config.mjs` / `.gitignore` needed hygiene updates to keep `tools/motion-pipeline/` caches untracked and lint clean.

## Decision Log

- 2026-12-18 — Use commercially clean stack only (`MPFB2` CC0-1.0, `Blender 4.5` offline authoring, `MuJoCo` + `Mink` Apache-2.0, `RTMPose COCO-WholeBody` Apache-2.0, `MediaPipe Heavy` Apache-2.0, `ACCAD` CC BY 3.0 / `CMU` / `Mesh2Motion` CC0-1.0); exclude all `SMPL`/`SMPL-X`/`AMASS`/`Human3.6M` dependencies.
- 2026-12-18 — Deliver compiled skeletal & equipment clips as quantized `.shanim` v1-Compact binary packs lazy-loaded by muscle group (`0 KB` JS bundle bloat) with injectable `AssetByteReader` for Node/Vitest vs Web `fetch`.
- 2026-12-18 — Isolate Python venv (`C:\Users\palac\.venvs\superhabits-motion`), ML weights, and pose caches strictly outside the Git repository.
- 2026-12-18 (M2) — Adopt **Method 1** (Active-Window `RTMPose COCO-WholeBody` 2D + `MediaPipe Heavy` 3D prior + camera calibration + `RIG_DIMS` + 2-pass MuJoCo/Mink QP + `push_out_of_collision` + C2 periodic spline) as primary M4 compiler, supplemented by **Method 2** (`ACCAD`/`CMU`/`Mesh2Motion`) for high-speed locomotion/plyo and `9c31534e` equipment-anchored fallback for heavily occluded bench/machine exercises.

## Validation Ledger

- 2026-12-18 — `npx vitest run tests/workoutDemoStudio.test.ts --project unit` — PASS (16/16 baseline invariants on `9c31534e`).
- 2026-12-18 — `npm run agent:plan:validate -- --plan .agent/execplans/mannequin-v2-motion-compiler.md` — PASS (`Status: ACTIVE`).
- 2026-12-18 — `C:\Users\palac\.venvs\superhabits-motion\Scripts\python.exe` import probe — PASS (`mujoco 4.2.0`, `mink 1.4.0`, `mediapipe 1.5.0`, `rtmlib 0.0.16`, `scipy 1.18.1`, `trimesh 5.2.5`, `onnxruntime 1.32.0`).
- 2026-12-18 — `tools/motion-pipeline/spike/part_a_cadence_spike.py` — PASS (native 23.98–30.0 fps segmentation & cadence across 10 timing-anomaly exercises: `cardio_run 0.751s`, `mountain_climber 0.920s`, `cardio_bike 0.960s`, `assault_air_bike 1.068s`, `jump_rope 0.417s`, `jumping_jack 1.084s`, `burpee 2.375s`, `worlds_greatest_stretch 3.900s`, `flat_barbell_bench 2.536s`, `turkish_get_up 6.006s / 10.844s`).
- 2026-12-18 — `tools/motion-pipeline/spike/part_b_benchmark.py` — PASS (`0.000 cm` forbidden self-collision and `0` ROM violations across all 5 exercises for Method 1 and Method 2 vs `4.682–11.197 cm` collision / `30` ROM violations in `9c31534e`; 2D reprojection RMSE improved 23%–46% on clear/oblique moves).
- 2026-12-19 — M3a/M3b `tools/motion-pipeline/mjcf/validate_mjcf.py` + `build_mannequin_v2.py` — PASS (`forma_skinned_v2.glb` 66-bone 1.80 m clean-axis GLB + `forma_v2.xml` + 48 equipment MJCF modules + 5 Mink IK benchmark scenes).
- 2026-12-19 — M5a `python -m compiler.cli --pilot` (`qa_gate.py` 192 samples/cycle) — PASS (`14/14` pilot exercises, `0` BLOCKERs, `pilot-validation-report.md`).
- 2026-12-19 — Gate 2 Repair 3 `batch_m6.py` + `qa_gate.py` (192 samples/cycle + TS parity + raw continuity `<= 15 deg` / `dot >= 0.40` across 256 exercises) — PASS (`253/256` Compiled V2 [`230 MIGRATED_V2` (`227 lane1_video` + `3 lane2_mocap`) + `23 HYBRID_V2` (`lane3_hybrid`)] + `3` `RETAINED_V1`; `72` clean PASS, `181` PASS with advisory WARN [`181` `reference_correlation` + `4` `skin_fold_knee_l/r`], `0` BLOCKERs in packs; `8` packs `3,383,168` B / `3.23 MiB` + `manifest.json` `205,422` B).
- 2026-12-19 — `npx vitest run tests/workoutMotionQaGate.test.ts tests/workoutDemoStudio.test.ts --project unit` — PASS (`7/7` + `16/16` across `253` compiled clips and `256` `referenceTempoData.ts` entries).
- 2026-12-19 — Final Gate 1 (`npm run qa:fast`, `npm run test:integration`, `npm run build:web`, `npm run build:e2e`, `e2e/workout-studio3d.spec.ts`) — PASS (`195` unit files / `3,569` tests, `157/158` integration files / `1,050` tests, `workout-studio3d.spec.ts` `1/1`).
- 2026-12-19 — Final Gate 2 (Reviewers 1 & 2 + Empirical Challenger Probes 1–3 across `253` V2 clips and `9` exercises in Desktop `1280×800` & MobileNarrow `390×844` headless WebGL) — PASS (`0` BLOCKERs, `0` console/page/404 errors).
- 2026-12-19 — `npm run agent:plan:validate -- --plan .agent/execplans/mannequin-v2-motion-compiler.md` — PASS (`Status: COMPLETED`).

## Changed Files / Areas

- `.agent/execplans/mannequin-v2-motion-compiler.md` — Campaign ExecPlan (`Plan-Version: 2`, synced through Gate 2 Repair 3).
- `public/studio3d/` — `forma_skinned_v2.glb`, `manifest.json` (`205,422` B), and 8 muscle-group `packs/*.shanim` (`3,383,168` B / `3.23 MiB` total).
- `reboot/workout/studio3d/` & `reboot/workout/ExerciseDemoStage.tsx` — `FormaSkinnedRig.ts` (material prefix match + grip reset), `collisionModel.ts`, `equipmentInteraction.ts` (MJCF parity fixes), `clipLoader.ts`, `skinnedClips/{types,fkEvaluator,index}.ts`, `Exercise3DCanvas.tsx` (`Skinned v2 | Baseline v1 | Compare` + V1 fallback), `equipmentMachines.ts`, `referenceTempoData.ts`.
- `tools/motion-pipeline/` — `build_mannequin_v2.py`, `mannequin_v2_rest.json`, `mjcf/` (`forma_v2.xml`, `forma_v2_collision_pairs.json`, `build_mjcf.py`, `validate_mjcf.py`, 48 `equipment/*.xml`), `compiler/` (`cli.py`, `batch_m6.py`, `video_extractor.py`, `motion_compiler.py`, `family_templates.py`, `build_exercise_specs.py`, `shanim_encoder.py`, `qa_gate.py`, `render_sheets.py`), `spike/*`, `exercise_specs.json`, `all_256_cadence_updates.json`, `pilot_cadence_updates.json`.
- `public/sw.js`, `scripts/pwa-shell-revision.mjs`, `scripts/serve-e2e.js`, `eslint.config.mjs`, `.gitignore` — `.glb`/`.shanim` PWA caching, E2E MIME headers, and lint/ignore hygiene.
- `tests/workoutMotionQaGate.test.ts`, `tests/workoutDemoStudio.test.ts`, `e2e/workout-studio3d.spec.ts` — Binary `.shanim` + 18-proxy collision + WebGL E2E verification.
- `docs/PROJECT_STRUCTURE_MAP.md` & `docs/workout-studio/` — `motion-compiler-architecture.md`, `methodology-research.md`, `pilot-validation-report.md`, `migration-ledger-256.md`, `final-acceptance-report.md`.

## Recovery / Resume Instructions

1. Read `AGENTS.md`, `.agent/PLANS.md`, and `.agent/execplans/mannequin-v2-motion-compiler.md`.
2. Check `git status --short` and `git diff --stat`.
3. Run `npm run agent:resume -- --plan .agent/execplans/mannequin-v2-motion-compiler.md`.
4. Continue from `Exact next action` in `Current Checkpoint`.

## Outcomes & Retrospective

- Status: Completed (M1–M6b & Final Gate 1/2 certification complete).
- Summary: Delivered the 66-bone Mannequin V2 (`forma_skinned_v2.glb`), 48-module MuJoCo/Mink physics model (`mjcf/`), offline 3-lane reference-driven motion compiler (`tools/motion-pipeline/compiler/`), `.shanim` v1-Compact 8-pack runtime (`3,383,168` B / `3.23 MiB` across `253/256` compiled V2 exercises + `3` `RETAINED_V1` + `205,422` B `manifest.json`), hardened 192-sample + raw-continuity `qa_gate.py`, 1:1 `referenceTempoData.ts` tempo sync, durable documentation, and full Gate 1 + Gate 2 verification.
- Follow-up: Optional non-blocking cleanups logged in `docs/workout-studio/final-acceptance-report.md` §5 (`390×844` `Compare` `SKINNED v2` badge overlap `23×12 px`, `manifest.json` equipment mode-string normalization, legacy pre-Reboot E2E selector updates, and native `.shanim` caching).
