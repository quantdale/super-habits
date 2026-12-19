# SuperHabits 3D Workout Studio — M6 Final Acceptance Report

## 1. Executive Summary

Milestone M6a compiled, biomechanically optimized, QA-gated, and packed the **256-exercise** Workout Studio animation library into `.shanim` v1-Compact binary packs (`public/studio3d/packs/*.shanim`), backed by a unified **MuJoCo + Mink 2-pass QP optimizer** (`tools/motion-pipeline/compiler/motion_compiler.py`) against the synced `forma_v2.xml` mannequin (`mannequin_v2_rest.json`) and 48 calibrated equipment MJCFs.

- **Total Exercises Accounted:** `256`
- **Compiled V2 (`MIGRATED_V2` + `HYBRID_V2`):** `253 / 256` (`98.8%`) — `230` `MIGRATED_V2` + `23` `HYBRID_V2`
- **Quality-First Retained V1 (`RETAINED_V1`):** `3 / 256` (`1.2%`) — `bar_muscle_up`, `kettlebell_halo`, `leg_press`
- **QA Gate Result (`qa_gate.py`, 192 samples/cycle + TS parity + raw adjacent continuity):**
  - Clean PASS (`0` BLOCKER, `0` WARN): `72`
  - PASS with advisory WARN (`0` BLOCKER): `181` (`181` `reference_correlation` + `4` `skin_fold_knee_l/r`)
  - FAIL (`RETAINED_V1`, quarantined from packs): `3`
- **TypeScript Runtime QA Gate (`npx vitest run tests/workoutMotionQaGate.test.ts` + `tests/workoutDemoStudio.test.ts`):** `7/7` + `16/16` tests PASS across all `253` compiled clips decoded through `clipLoader.ts`, `fkEvaluator.ts`, and `collisionModel.ts` and all `256` `referenceTempoData.ts` entries (`0` runtime failures).
- **Binary Payload Footprint:** `3,383,168` bytes (`3.23` MiB) across 8 category `.shanim` packs + `205,422` bytes (`200.6` KiB) `public/studio3d/manifest.json` (`3,588,590` bytes / `3.42` MiB combined).

---

## 2. Pipeline Architecture & Gate 2 Hardening

1. **Three-Lane Reference-Driven Compiler (`tools/motion-pipeline/compiler/`)**
   - **Lane 1 (`lane1_video`, `227` clips):** Native-FPS pose extraction (`RTMPose COCO-WholeBody` 2D + `MediaPipe Pose Landmarker Heavy` 3D prior) with shot-cut isolation, sub-harmonic period-doubling rejection, and active primary-mover kinetic burst selection cached strictly under `C:\Users\palac\.cache\superhabits-motion\poses\`.
   - **Lane 2 (`lane2_mocap`, `3` clips):** Optical MoCap BVH retargeting (`cardio_run`, `incline_treadmill_walk`, `high_knees`) with treadmill belt-speed slip pinning (`0.00 cm` slip) and bent athletic running arms.
   - **Lane 3 (`lane3_hybrid`, `23` clips):** Equipment-coupled parametric Mink QP solves for heavily occluded supine/machine/bench exercises grounded in calibrated reference ROM and cadence bounds.
   - **Declarative Family Specs (`family_templates.py`, `exercise_specs.json`):** Governs stance contact schedules, bilateral symmetry modes, hand grip IDs (`0..7`), equipment anchor bindings, and calibrated workspace excursions without per-frame unnormalized clipping.

2. **Hardened QA Gate (`qa_gate.py`)**
   - **192-sample evaluation** per cycle plus **raw keyframe-to-keyframe adjacent continuity** (`rawMaxAdjDeg <= 15°`, `rawMinAdjDot >= 0.40`).
   - **18-proxy MuJoCo self-collision** (`forbidden <= 0.25 cm`, `contact_allowed <= 1.20 cm`) and **equipment/surface collision** (`<= 0.25 cm`) synchronized with TS `fkEvaluator.ts` + `collisionModel.ts` `10-10-10-2` quantized decoding.
   - **Deformed-skin clearance & fold check** (`minSkinVertY >= surfaceY - 0.01 m` and joint-fold proximity).
   - **Contact/grip/stance fidelity**: stance `minFootGapCm <= 1.5 cm`, `maxGripErrorCm < 1.5 cm` (including `abWheel` and `landmine`), bilateral roll/symmetry gates, single-cycle peak count (`peaks == 1` on bilateral/unilateral reps), and family-calibrated minimum end-effector excursion / joint ROM sweep.

3. **Gate 2 Defects Resolved**
   - **Adjacent continuity & `qa_gate.py` blind spots:** Added raw keyframe-to-keyframe jump gate and TS `fkEvaluator.ts` parity checks; fixed `worlds_greatest_stretch` (`rawMaxAdjDeg = 14.77°`, `rawMinAdjDot = 0.9917`), `banded_clamshell`, `half_kneeling_hip_flexor`, `incline_treadmill_walk`, `knee_to_wall_ankle`, `plank_shoulder_tap`, `scorpion_twist`, `single_arm_lat_pulldown`, `bar_muscle_up` wrap / status quarantine, `cable_front_raise`, `dead_bug`, `skater_hop` (`selfPen = 0.086 cm`, wide lateral excursion), and `landmine_squat` (`selfPen = 0.000 cm`, `squash = 0.631 cm`, `gripErr = 0.62 cm`, upright bottom).
   - **Exercise semantics (`motion_compiler.py`):** Separated `hip_thrust` (bench-braced hip extension bridge, `grip = 0.49 cm`, `sweep = 67.0°`) and `barbell_good_morning` (rear-delt bar placement, `grip = 0.61 cm`, `sweep = 57.0°`) from the standing RDL override; fixed `stance_sched` initialization (`UnboundLocalError`) and updated `z_press` (`minFootGap = 0.13 cm`, cleanly on `floorMat`), `trap_bar_deadlift` (`grip = 1.26 cm`, `sweep = 83.0°`), `rack_pull`, `smith_machine_squat`, `overhead_triceps_ext`, `cable_row`, `wide_grip_cable_row`, `lateral_lunge`, and `deep_squat_pry`.
   - **Renderer & grip telemetry (`render_sheets.py`, `qa_gate.py`):** Wired `abWheel` (`ab_roll_z`) and `landmine` (`point3`) bindings into both `qa_gate.py` grip checks (`ab_wheel_rollout` `1.00 cm`, `landmine_squat` `0.62 cm`, `half_kneeling_landmine_press` `1.19 cm`) and `render_sheets.py`.

---

## 3. Migration Stats & Binary Pack Breakdown

### 3.1 Per-Category Migration & Pack Sizes

| Pack / Category |   Total | `MIGRATED_V2` | `HYBRID_V2` |         `RETAINED_V1` | Pack File                                             | Pack Size (Bytes) |
| --------------- | ------: | ------------: | ----------: | --------------------: | ----------------------------------------------------- | ----------------: |
| `arms`          |      34 |            33 |           1 |                     0 | `public/studio3d/packs/arms.shanim`                   |           467,072 |
| `back`          |      34 |            32 |           1 |   1 (`bar_muscle_up`) | `public/studio3d/packs/back.shanim`                   |           439,680 |
| `cardio`        |      26 |            25 |           0 | 1 (`kettlebell_halo`) | `public/studio3d/packs/cardio.shanim`                 |           328,064 |
| `chest`         |      28 |            18 |          10 |                     0 | `public/studio3d/packs/chest.shanim`                  |           379,136 |
| `core`          |      32 |            32 |           0 |                     0 | `public/studio3d/packs/core.shanim`                   |           414,208 |
| `legs`          |      48 |            39 |           8 |       1 (`leg_press`) | `public/studio3d/packs/legs.shanim`                   |           633,088 |
| `mobility`      |      26 |            26 |           0 |                     0 | `public/studio3d/packs/mobility.shanim`               |           334,144 |
| `shoulders`     |      28 |            25 |           3 |                     0 | `public/studio3d/packs/shoulders.shanim`              |           387,776 |
| **Total**       | **256** |       **230** |      **23** |                 **3** | **8 `.shanim` packs + `manifest.json` (`205,422` B)** |     **3,383,168** |

### 3.2 Source Lane Distribution

- `lane1_video`: `227` (`88.7%`)
- `lane3_hybrid`: `23` (`9.0%`)
- `lane2_mocap`: `3` (`1.2%`)
- `retained_v1`: `3` (`1.2%`)

### 3.3 Rhythmic Cardio & Multi-Stage Timing Verification

All 17 flagged rhythmic/multi-stage exercises compiled cleanly (`MIGRATED_V2`) within calibrated `cycleUnit` cadence bounds with `0.000 cm` self/environment penetration (except `skater_hop` `0.086 cm <= 0.25 cm` tolerance):

| `animId`                 | `cycleUnit`           | Compiled Duration | Key Metric Highlights                                            |
| ------------------------ | --------------------- | ----------------: | ---------------------------------------------------------------- |
| `cardio_run`             | `stride_pair`         |         `0.750 s` | `beltTravelPerCycle = 1.45 m`, `minFootGap = 0.54 cm`            |
| `incline_treadmill_walk` | `stride_pair`         |         `1.050 s` | `beltTravelPerCycle = 0.95 m`, `minFootGap = 3.27 cm`            |
| `cardio_bike`            | `crank_rev`           |         `1.050 s` | `selfPen = 0.000 cm`, `envPen = 0.000 cm`                        |
| `assault_air_bike`       | `crank_rev`           |         `1.100 s` | `selfPen = 0.000 cm`, `envPen = 0.000 cm`                        |
| `jump_rope`              | `bilateral_rep`       |         `0.417 s` | `minFootGap = 0.85 cm`, `selfPen = 0.000 cm`                     |
| `jumping_jack`           | `bilateral_rep`       |         `1.251 s` | `minFootGap = 0.53 cm`, `selfPen = 0.000 cm`                     |
| `mountain_climber`       | `stride_pair`         |         `1.150 s` | `minFootGap = 0.48 cm`, `selfPen = 0.000 cm`                     |
| `cardio_row`             | `bilateral_rep`       |         `2.603 s` | `selfPen = 0.000 cm`, `envPen = 0.000 cm`                        |
| `bicycle_crunch`         | `stride_pair`         |         `1.168 s` | `selfPen = 0.000 cm`, `envPen = 0.000 cm`                        |
| `skater_hop`             | `unilateral_rep`      |         `1.800 s` | `minFootGap = 0.52 cm`, `travel = 1.011 m`, `selfPen = 0.086 cm` |
| `jump_squat`             | `bilateral_rep`       |         `1.668 s` | `minFootGap = 0.47 cm`, `selfPen = 0.000 cm`                     |
| `high_knees`             | `stride_pair`         |         `0.720 s` | `minFootGap = 0.52 cm`, `selfPen = 0.000 cm`                     |
| `battle_rope_waves`      | `bilateral_rep`       |         `1.084 s` | `minFootGap = 0.55 cm`, `selfPen = 0.000 cm`                     |
| `flutter_kicks`          | `stride_pair`         |         `0.960 s` | `minFootGap = 0.63 cm`, `selfPen = 0.000 cm`                     |
| `turkish_get_up`         | `multi_stage_complex` |         `6.000 s` | `minFootGap = 0.36 cm`, `travel = 1.174 m`, `sweep = 122.2°`     |
| `barbell_thruster`       | `multi_stage_complex` |         `1.800 s` | `minFootGap = 0.51 cm`, `selfPen = 0.000 cm`                     |
| `box_jump`               | `bilateral_rep`       |         `2.640 s` | `minFootGap = 0.51 cm`, `selfPen = 0.000 cm`                     |

---

## 4. Visual Verification & Artifacts

- **Ledger & Metadata:**
  - `docs/workout-studio/migration-ledger-256.md` (complete 256-row programmatic ledger sorted by `id`)
  - `public/studio3d/manifest.json` + `public/studio3d/packs/*.shanim`
  - `tools/motion-pipeline/all_256_cadence_updates.json` (1:1 synced into `reboot/workout/studio3d/referenceTempoData.ts` with `0` diffs across 256 exercises)
  - Final Gate 1 **PASS:** `npm run qa:fast` (`195` unit files / `3,569` tests), `npm run test:integration` (`157/158` files / `1,050` tests), `npm run build:web`, hermetic `npm run build:e2e`, `tests/workoutMotionQaGate.test.ts` (`7/7`), `tests/workoutDemoStudio.test.ts` (`16/16`), and `e2e/workout-studio3d.spec.ts` (`1/1`)
  - Final Gate 2 **PASS:** Reviewers 1 & 2 (`0` BLOCKERs) + Empirical Challenger Probes 1–3 across `253` V2 clips and `9` exercises in headless WebGL Desktop (`1280×800`) & MobileNarrow (`390×844`) with `0` console/page/404 errors
  - `C:\Users\palac\.cache\superhabits-motion\qa\m6\qa_gate_report.{json,md}` (outside-repo QA output)
- **Visually Inspected Gate 2 Comparison Sheets (`C:\Users\palac\.cache\superhabits-motion\m6_sheets\*_sheet.png`):**
  - Inspected 18 multi-angle (`3/4`, `Side`, `Front`, `Rear` + `Ref Video`) sheets after final compilation: `hip_thrust`, `barbell_good_morning`, `ab_wheel_rollout`, `deep_squat_pry`, `skater_hop`, `landmine_squat`, `worlds_greatest_stretch`, `power_clean`, `t_bar_row`, `half_kneeling_landmine_press`, `cable_row`, `z_press`, `leaning_db_lateral_raise`, `turkish_get_up`, `trap_bar_deadlift`, `rack_pull`, `smith_machine_squat`, and `overhead_triceps_ext`.

---

## 5. Unresolved Problems, Limitations & Remaining Risks

1. **Three `RETAINED_V1` Clips Quarantined by Quality-First Rule (`ORIGINAL_REQUEST.md` §10):**
   - **`bar_muscle_up` (`back`):** Continuous rigid pull-to-dip transition around `pu_top_bar` causes `col_abdomen<->pu_top_bar` (`14.24 cm > 0.25 cm`) and `col_head<->col_hand_r` (`6.02 cm > 0.25 cm`) penetrations without dynamic grip regripping/wrist-turnover clearance. Kept as `RETAINED_V1`.
   - **`kettlebell_halo` (`cardio`):** Orbiting a rigid 2-hand `kettlebell` close around `col_head` / `col_thorax` hits `col_head<->col_lowerarm_l` (`14.30 cm > 0.25 cm`), `col_lowerarm_l<->kb_ball` (`7.04 cm > 0.25 cm`), and `contact_drift` (`4.28 cm >= 2.0 cm`). Kept as `RETAINED_V1`.
   - **`leg_press` (`legs`):** Hardware constraints in `legPress.xml` (`sled_slide <= 0.480 m`) combined with `forma_v2.xml` capsule radii (`col_abdomen = 0.122 m`, `col_thigh_l = 0.068 m`) and hip/ankle joint limits (`thigh_l_abd >= -0.262 rad`, `foot_l_dorsi <= +0.611 rad`) create an infeasible geometric band where deep knee excursion (`joint_sweep >= 55°`, `ee_travel >= 0.20 m`) cannot simultaneously avoid `col_abdomen<->col_thigh_l` contact squash (`2.75 cm > 1.20 cm`), `lp_footplate` penetration (`1.31 cm > 0.25 cm`), and `grip_err` (`1.63 cm >= 1.50 cm`). Fixing this requires an M3b/M3a MJCF geometry revision (`legPress.xml` sled travel + `forma_v2.xml` thigh/abdomen clearance). Kept as `RETAINED_V1`.
2. **`181` Non-Blocking QA Warnings:**
   - All `181` warnings are advisory `reference_correlation` (`r < 0.75`) flags caused by monocular depth ambiguity, cropped camera views, or deliberate equipment-coupled/bilateral-symmetry regularization, plus `4` `skin_fold_knee_l/r` soft-fold proximity warnings on deep knee-flexion exercises (`childs_pose_lat_stretch`, `glute_bridge`, `hack_squat`, `pigeon_stretch`). Zero `BLOCKER`s exist in any of the `253` packed `.shanim` clips.
3. **Offline Sheet Visual Observations (`render_sheets.py`):**
   - `z_press_sheet.png`: at `c=0.00`, the barbell starts slightly low before pressing overhead across `c=0.12..0.75` (`gripErr = 1.08 cm`, `contactSquash = 1.087 cm`, passing QA).
   - `rack_pull_sheet.png` and `smith_machine_squat_sheet.png`: `render_sheets.py` falls back to generic MJCF XML primitive geometry for `smithRack` rather than a dedicated bespoke Blender proxy; human joint kinematics and MuJoCo collision checks remain exact.
4. **Non-Blocking UI & Cleanup Observations (Gate 2 Challenger & Final Gate 1):**
   - **Narrow viewport `Compare` badge overlap (`390×844`):** `ExerciseDemoStage.tsx:262` (`SKINNED v2` badge at `bottom: 48, right: 14`) overlaps the `Compare` toggle pill by `23 × 12 px` on narrow viewports; non-blocking (rendering and controls remain usable).
   - **Equipment mode-string normalization:** `manifest.json` emits `run` / `fly` / `reverse` for `treadmill` / `pecDeck` vs `EQUIPMENT_INTERACTION_SPECS.modes` (`flat_run` / `incline_walk`, `pec_fly` / `reverse_delt`) — handled safely at runtime, worth normalizing in a future cleanup.
   - **Pre-existing legacy E2E & native deferral:** Legacy `e2e/workout.spec.ts` (`0/18`) & `e2e/workout-gym-v2.spec.ts` (`0/8`) fail due to pre-existing Reboot UI selector drift (`Workout Arena` vs pre-Reboot labels), and native `Platform.OS !== 'web'` keeps its existing Three.js fallback (`.shanim` native asset caching out of M4–M6 scope).
