# Stage 2 Motion Methodology Research & Empirical Benchmark

**Campaign:** SuperHabits Mannequin V2 & Reference-Driven Motion Compiler  
**Date:** 2026-12-18 (UTC)  
**Branch:** `feat/mannequin-v2-motion-compiler` (forked at `9c31534e`)  
**Python Environment (outside repo):** `C:\Users\palac\.venvs\superhabits-motion` (`Python 3.13.5`, `mujoco 4.2.0`, `mink 1.4.0`, `scipy 1.18.1`, `mediapipe 1.5.0`, `rtmlib 0.0.16`, `onnxruntime 1.32.0`, `opencv-python-headless 5.1.0.95`, `trimesh 5.2.5`)  
**Reproducible Spike Scripts:** `tools/motion-pipeline/spike/` (`part_a_cadence_spike.py`, `spike_humanoid.py`, `bvh_glb_loader.py`, `dump_baseline_poses.mjs`, `part_b_benchmark.py`, `spike_results_summary.json`)

---

## 1. Executive Summary & Compiler Recommendation

Empirical evaluation across the 10 timing-anomaly exercises (Part A) and 5 diverse physical/kinematic benchmark exercises (Part B) confirms:

1. **Part A (Video Segmentation & Cadence):** Replacing the `6.0 fps` + `1.17 s` Savitzky-Golay (`win=7`) pipeline (`c7344a31/extract_poses.py`) with **native-FPS (`23.98–30.0 fps`) shot-cut detection + sparse pose-kinetic shot ranking + active-burst segmentation + first-trough unbiased autocorrelation / peak validation** eliminates multi-stride aliasing and family-median collapse across fast cardio (`cardio_run`: `3.68s → 0.751s`, `jump_rope`: `3.50s → 0.417s`, `jumping_jack`: `3.80s → 1.084s`, `cardio_bike`: `3.68s → 0.960s`, `mountain_climber`: `3.68s → 0.920s`) and complex multi-stage lifts (`turkish_get_up`: `2.83s → 6.006s / 10.844s`).
2. **Part B (Trajectory Optimization & Retargeting):** **Method 1** (Active-Window `RTMPose COCO-WholeBody` 2D + `MediaPipe Heavy` 3D prior → camera-calibrated 2D-reprojection + 3D-prior fusion → **2-pass MuJoCo + Mink QP** with `CollisionAvoidanceLimit`, `ConfigurationLimit`, phase-based contact pinning, and C2 periodic `CubicSpline`) **outperforms both the `9c31534e` procedural baseline and Method 2 (`ACCAD`/`Mesh2Motion`) on 2D human silhouette fidelity (`reproj_rmse_1080p_px`) while achieving `0.000 cm` forbidden capsule self-collision and `0` Section 4.2 joint ROM violations across all 5 benchmarks.**
3. **Recommended M4 Production Compiler Architecture (Hybrid Multi-Lane over One Unified MuJoCo/Mink Optimizer):**
   - **Primary Lane (Reference Video-Driven — ~75–85% of library):** Method 1 (`RTMPose COCO-WholeBody` 2D + `MediaPipe Heavy` 3D + `RIG_DIMS` + MuJoCo/Mink QP + C2 periodic spline), seeded/regularized by exercise-specific equipment constraints (rigid barbell `RelativeFrameTask`/symmetry, bench support plane, cable-clearance corridors).
   - **Locomotion / Plyometric Supplement Lane:** Method 2 (`ACCAD` `CC BY 3.0` / `CMU MoCap` / `Mesh2Motion` `CC0-1.0`) fed through the **exact same** MuJoCo/Mink QP (`CollisionAvoidanceLimit`, `ConfigurationLimit`, treadmill belt sync, C2 spline) where optical MoCap provides cleaner high-speed flight/ballistic dynamics (e.g., sprint/run variants, plyo jumps), calibrated to Part A's native-FPS cadence.
   - **Heavily Occluded / Supine / Machine Fallback Lane:** Keep `9c31534e` parametric/equipment-coupled kinematics (`RETAINED_V1` or `HYBRID_V2` solved through Mink QP + `forma_v2.xml`) wherever monocular video suffers severe bench/machine occlusion (e.g., supine bench press lower-body/pelvis occlusion, enclosed leg-press/hack-squat sleds).

---

## 2. Commercial Licensing & Feasibility Audit

| Technology / Asset                              | License                | Commercial Safe?  | Local Hardware Fit (`RTX 4050 6 GB` + CPU)                                                                                                           | Verdict                                                                                         |
| ----------------------------------------------- | ---------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| **MPFB2 Base Topology**                         | `CC0-1.0`              | Yes               | Offline Blender 4.5.3 LTS                                                                                                                            | **ADOPT (M3a)**                                                                                 |
| **MuJoCo 4.2 + Mink 1.4**                       | `Apache-2.0`           | Yes               | CPU QP (`daqp`), ~1–3 s per 96-frame exercise                                                                                                        | **ADOPT (M3b/M4 Core Solver)**                                                                  |
| **MediaPipe Pose Heavy**                        | `Apache-2.0`           | Yes               | CPU XNNPACK, ~15–25 ms/frame (`24–30 fps`)                                                                                                           | **ADOPT (Part A + 3D Prior)**                                                                   |
| **RTMPose COCO-WholeBody (`rtmlib`)**           | `Apache-2.0`           | Yes               | ONNXRuntime CPU (`~120–180 ms/frame` @ 1080p)                                                                                                        | **ADOPT (Part B 2D Grounding)**                                                                 |
| **ACCAD MoCap**                                 | `CC BY 3.0`            | Yes (with credit) | Pure-Python BVH loader (`< 0.05 s`)                                                                                                                  | **ADOPT (Locomotion Lane)**                                                                     |
| **CMU MoCap**                                   | Unrestricted w/ credit | Yes (with credit) | Pure-Python BVH loader (`< 0.05 s`)                                                                                                                  | **ADOPT (Locomotion Lane)**                                                                     |
| **Mesh2Motion (`m2m_*.glb`)**                   | `CC0-1.0`              | Yes               | Pure-Python GLB loader (`< 0.05 s`, `_dec` GLBs)                                                                                                     | **ADOPT (Supplemental Lane)**                                                                   |
| **Naver `Anny` / `Anny-Fit`**                   | `Apache-2.0`           | Yes               | `anny` body model is lightweight PyTorch, but full `Anny-Fit` (Detectron2 + metric depth + VLM cues) recommends **12–16+ GB VRAM** (`RTX 3090/4090`) | **DEFER** (unnecessary for M4; Method 1 runs CPU-only with exact `RIG_DIMS` + Mink constraints) |
| **SMPL / SMPL-X / AMASS / GVHMR / WHAM / H36M** | Non-commercial         | **NO**            | Excluded by IP Gate (`SPEC.md` §1.3)                                                                                                                 | **REJECTED**                                                                                    |

---

## 3. Stage 2 Part A: Native-FPS Segmentation & Cadence Extraction

### 3.1 Root Causes Fixed vs. `c7344a31/extract_poses.py`

1. **Eliminated 6 Hz + 1.17 s Savitzky-Golay Aliasing:** `extract_poses.py` downsampled to `6.0 fps` with `savgol_filter(win=7)` (`1.17 s` kernel), attenuating every movement faster than `1.5 Hz` (`jump_rope`, `cardio_run`, `jumping_jack`, `cardio_bike`). Part A extracts at native `23.98–30.0 fps` with `savgol_filter(win=5)` (`0.17–0.21 s`).
2. **Sparse Pose-Kinetic Shot Ranking:** Scanning long instructional videos (`60s–433s`) via `6 Hz` `cap.grab()` shot-cut detection + an 8-shot sequential 6-frame MediaPipe probe rejects static talking-head intros, title cards, and stationary holds (e.g., `208 - Mountain Climber` `[20..28s]` had `std_knee_y = 0.0005` static hold, while `[5.16..8.60s]` gave `0.920 s` climbing!).
3. **Cycle-Unit Disambiguation & First-Trough ACF Search:**
   - For `stride_pair` (`cardio_run`, `mountain_climber`), L-R anti-phase PCA + half-lag symmetry check (`ACF(T/2) < 0.25`) separates full 2-step strides from single steps.
   - For `crank_rev` (`cardio_bike`, `assault_air_bike`), opposing-sign fusion of 3D Y-up and 2D image-Y-down L-R knee signals (`w3d_kneY - i2d_kneY`) isolates crank RPM without torso-lean dilution.
   - Skipping the `lag=0` autocorrelation lobe up to the **first local trough** prevents boundary lock onto `min_lag` (`0.333 s`), while burst-gap tuning (`0.55 s` cardio vs `1.8 s` strength/complex) keeps pauses inside slow lifts (`flat_barbell_bench`, `turkish_get_up`).

### 3.2 Empirical Cadence Results (10 Timing-Anomaly Exercises)

| `animId`                  | `cycleUnit`           | Broken `9c31534e` | Pre-`9c31534e` | Native FPS | Active Window (s)  |             **Part A Measured (s)** | `acfConf` | Expected Human Range (s) | Status                                       |
| ------------------------- | --------------------- | ----------------: | -------------: | ---------: | ------------------ | ----------------------------------: | --------: | ------------------------ | -------------------------------------------- |
| `cardio_run`              | `stride_pair`         |            `3.68` |         `0.92` |    `23.98` | `[108.73, 120.45]` |            **`0.751`** (`pk=0.751`) |   `0.936` | `0.60–1.05`              | **PASS**                                     |
| `mountain_climber`        | `stride_pair`         |            `3.68` |         `1.45` |    `25.00` | `[5.16, 8.60]`     |            **`0.920`** (`pk=0.880`) |   `0.306` | `0.70–1.35`              | **PASS**                                     |
| `cardio_bike`             | `crank_rev`           |            `3.68` |         `1.15` |    `25.00` | `[18.24, 29.56]`   |            **`0.960`** (`62.5 RPM`) |   `0.518` | `0.60–1.05`              | **PASS**                                     |
| `assault_air_bike`        | `crank_rev`           |            `3.68` |         `1.15` |    `29.97` | `[5.47, 17.65]`    |           **`1.068`** (`56.2 RPM`*) |   `0.670` | `0.60–1.05`              | _Instructional pace (vs `3.68s` = 16.3 RPM)_ |
| `jump_rope`               | `bilateral_rep`       |            `3.50` |         `0.72` |    `23.98` | `[0.46, 16.39]`    |             **`0.417`** (`39` hops) |   `0.782` | `0.40–0.85`              | **PASS**                                     |
| `jumping_jack`            | `bilateral_rep`       |            `3.80` |         `0.92` |    `23.98` | `[26.86, 31.82]`   |            **`1.084`** (`pk=1.064`) |   `0.739` | `0.70–1.35`              | **PASS**                                     |
| `burpee`                  | `multi_stage_complex` |            `3.28` |         `3.60` |    `24.00` | `[164.96, 171.83]` |            **`2.375`** (`pk=2.375`) |   `0.480` | `2.20–4.80`              | **PASS**                                     |
| `worlds_greatest_stretch` | `unilateral_rep`      |            `4.00` |         `4.40` |    `30.00` | `[21.77, 29.67]`   |            **`3.900`** (`pk=3.900`) |   `0.108` | `3.00–7.50`              | **PASS**                                     |
| `flat_barbell_bench`      | `bilateral_rep`       |            `3.80` |         `3.00` |    `29.97` | `[18.18, 21.02]`   |            **`2.536`** (`pk=2.536`) |   `0.450` | `2.00–5.00`              | **PASS**                                     |
| `turkish_get_up`          | `multi_stage_complex` |            `2.83` |         `4.40` |    `29.97` | `[31.50, 47.45]`   | **`6.006`** (`10.844` full up+down) |   `0.480` | `5.50–13.00`             | **PASS**                                     |

_\*Note on `212 - Assault Air Bike [1080p].mp4` (`433 s` single continuous take): the coach demonstrates steady ~56 RPM (`1.068 s/rev`) while speaking in `[5.47, 17.65]`; M4 can enforce an athlete-target cycling cadence clamp `[0.65, 1.00] s/rev` (`60–92 RPM`) alongside raw extraction._

---

## 4. Stage 2 Part B: Empirical Trajectory Benchmark (`96` Samples / Cycle)

All methods were evaluated against the **exact same** calibrated `1.80 m` `RIG_DIMS` 18-proxy collision model (`spike_humanoid.py`), Section 4.2 joint ROM limits, station surface heights (`floorMat z=0.024 m`, `treadmill z=0.111 m`, `flatBench z=0.441 m`), and `1080p`-normalized 2D RTMPose keypoint reprojection RMSE (`reproj_rmse_1080p_px`).

### 4.1 Quantitative Comparison Table (5 Hard Benchmarks + Method 2)

| Exercise                      | Pipeline                          |     Dur (s) | Forbidden Self-Pen (cm) |         Colliding Frames | Surface Pen (cm) | Surface Gap (cm) | Planted Drift (cm) | Belt Slip (cm) |                ROM Viol. | Loop Closure (cm / °) | 2D Reproj RMSE (1080p px) |
| ----------------------------- | --------------------------------- | ----------: | ----------------------: | -----------------------: | ---------------: | ---------------: | -----------------: | -------------: | -----------------------: | --------------------- | ------------------------: |
| **`cardio_run`**              | Baseline `9c31534e`               |     `3.680` |                 `0.000` |                      `0` |          `5.404` |          `0.000` |             `0.00` |        `77.52` |                      `0` | —                     |                    `58.1` |
|                               | POC `06e3af81`                    |     `0.900` |                 `0.000` |                      `0` |          `0.000` |          `0.000` |                  — |         `0.00` |                      `0` | `<1.5 / <15°`         |                         — |
|                               | **Method 1 (RTMPose+MP+Mink)**    | **`0.751`** |             **`0.000`** |                  **`0`** |      **`0.039`** |      **`0.050`** |           `14.19`* |     **`2.33`** |                  **`0`** | `0.23 / 7.96°`        |                **`34.6`** |
|                               | Method 2 (`ACCAD C03`, CC BY 3.0) |     `0.633` |                 `0.000` |                      `0` |          `0.000` |          `0.050` |           `10.38`* |         `8.53` |                      `0` | `0.00 / 3.42°`        |                    `79.0` |
|                               | Method 2 (`M2M jog`, CC0-1.0)     |     `1.167` |                 `0.000` |                      `0` |          `0.048` |          `0.050` |            `5.91`* |         `4.75` |                      `0` | `0.00 / 1.02°`        |                    `98.0` |
| **`mountain_climber`**        | Baseline `9c31534e`               |     `3.680` |                 `0.000` |                      `0` |          `2.189` |          `7.945` |             `0.00` |              — | **`30`** (`kneeL=25.5°`) | —                     |                    `96.7` |
|                               | POC `06e3af81`                    |     `1.450` |                 `0.000` |                      `0` |          `0.000` |          `0.000` |                  — |              — |      `kneeY=0.157m` fail | —                     |                         — |
|                               | **Method 1 (RTMPose+MP+Mink)**    | **`1.040`** |             **`0.000`** |                  **`0`** |      **`0.014`** |      **`0.050`** |             `2.22` |              — |                  **`0`** | `0.00 / 0.84°`        |                **`74.6`** |
| **`burpee`**                  | Baseline `9c31534e`               |     `3.280` |             **`4.682`** | **`16`** (`arm<->thigh`) |          `2.700` |          `0.000` |             `0.00` |              — |                      `0` | —                     |                   `145.6` |
|                               | POC `06e3af81`                    |     `3.290` |                 `0.000` |                      `0` |          `0.000` |          `0.000` |                  — |              — |                      `0` | —                     |                         — |
|                               | **Method 1 (RTMPose+MP+Mink)**    | **`2.708`** |             **`0.000`** |                  **`0`** |      **`0.049`** |      **`0.050`** |          `55.60`** |              — |                  **`0`** | `0.00 / 2.17°`        |                **`79.0`** |
|                               | Method 2 (`M2M burpee`, CC0-1.0)  |     `3.292` |                 `0.000` |                      `0` |          `0.016` |          `0.050` |             `5.95` |              — |                      `0` | `0.00 / 5.11°`        |                   `158.4` |
| **`worlds_greatest_stretch`** | Baseline `9c31534e`               |     `4.000` |            **`11.197`** | **`16`** (`arm<->thigh`) |          `5.800` |          `0.000` |             `0.00` |              — |                      `0` | —                     |                   `153.9` |
|                               | POC `06e3af81`                    |     `4.400` |                 `0.000` |                      `0` |          `0.000` |          `0.000` |                  — |              — |                      `0` | —                     |                         — |
|                               | **Method 1 (RTMPose+MP+Mink)**    | **`4.333`** |             **`0.000`** |                  **`0`** |      **`0.015`** |          `5.611` |             `8.33` |              — |                  **`0`** | `0.00 / 1.32°`        |               **`132.0`** |
| **`flat_barbell_bench`**      | Baseline `9c31534e`               |     `3.800` |                 `0.000` |                      `0` |          `5.400` |          `0.000` |             `0.00` |              — |                      `0` | —                     |                   `196.8` |
|                               | **Method 1 (RTMPose+MP+Mink)**    | **`2.503`** |             **`0.000`** |                  **`0`** |          `0.591` |          `2.817` |         **`0.82`** |              — |                  **`0`** | `0.00 / 5.19°`        |               **`191.5`** |

_\*On `cardio_run`, `planted_contact_drift_cm` measures lateral X foot wobble only; longitudinal belt tracking is reported under `Belt Slip (cm)`._  
_\*\*On Method 1 `burpee`, `55.60 cm` is a metric artifact of evaluating a single stance mask across both squat-landing (`y ≈ 0`) and plank push-up (`y ≈ +0.75 m`) phases; M4 `qa_gate.py` must measure drift per contiguous contact window._

### 4.2 Key Engineering Findings from the Benchmark

1. **Why Mink `CollisionAvoidanceLimit` Alone Is Not Enough (Critical M4 Solver Discovery):**
   Inspecting `mink.CollisionAvoidanceLimit.compute_qp_inequalities` revealed that when `dist <= minimum_distance_from_collisions`, Mink only imposes `Δd >= 0` (`sign` flips to `+1` when `dist < 0`), preventing deeper penetration **without actively pushing already-intersecting geoms apart**. Furthermore, Pass-2 `CubicSpline` midpoint interpolation can dip across curved limb arcs into `dist < 0`. Adding an outward normal-Jacobian repulsion projection (`push_out_of_collision`, using `sign = +1 if d >= 0 else -1`) before/after Pass-2 Mink steps reduced `m2m_burpee` (`8.25–10.65 cm` raw penetration) and `worlds_greatest_stretch` (`11.20 cm` baseline penetration) to **`0.000 cm`** across all 96 frames.
2. **Shoe OBB Toe-Drop vs. Ankle Height:**
   Pinning `site_ankle` at `surf_z + 0.058 m` fails whenever the foot plantarflexes (`-35°` push-off drops the toe tip `~8 cm` below the ankle!). M4 must constrain `col_shoe_l/r` signed distance directly via `CollisionAvoidanceLimit` + `site_ball_l/r` / `heel_socket_l/r` contact pinning, plus final `mj_geomDistance` surface-clearance verification.
3. **2D + 3D Video Fusion vs. Monocular Occlusion Limits:**
   - On clear/oblique views (`cardio_run`, `mountain_climber`, `burpee`), Method 1 cut 2D reprojection error by **23%–46%** relative to `9c31534e` (`58.1 → 34.6 px`, `145.6 → 79.0 px`).
   - On heavily occluded or close-up oblique angles (`worlds_greatest_stretch` `132 px`, `flat_barbell_bench` `191.5 px`), monocular 2D+3D tracking alone still suffers depth ambiguity and lower-body occlusion (`surface_gap = 5.6 cm` on WGS lunge rear foot; `2.8 cm` thorax gap on bench). Combining Method 1's timing + upper-body trajectory with **explicit equipment-anchored contact tasks** (bench support plane, rigid barbell `RelativeFrameTask`, floor-mat foot/palm pins) solves these cleanly.

---

## 5. Concrete Recommendations for M3 & M4

1. **Adopt Method 1 as Primary Compiler + Method 2 for Locomotion/Plyo + `9c31534e` Hybrid Seed for Occluded Machine/Bench Moves:**
   - Use **Part A's native-FPS pipeline** (`cap.grab()` shot cuts + sequential pose-kinetic probe + first-trough ACF + cycle-unit bounds) across all 256 exercises to build the authoritative `referenceTempoData` and active-window trajectory cache (strictly outside Git).
   - Run **Method 1** (`RTMPose COCO-WholeBody` + `MediaPipe Heavy` + camera calibration + `RIG_DIMS` clamp) into the unified **MuJoCo + Mink 2-pass optimizer** (`forma_v2.xml` + `CollisionAvoidanceLimit` + `push_out_of_collision` + `ConfigurationLimit` + `RelativeFrameTask` equipment constraints + C2 periodic `CubicSpline` + wrap bridge).
   - Use **Method 2** (`ACCAD`, `CMU`, `Mesh2Motion`) as the primary kinematic seed for high-speed running/sprinting/jump locomotion where optical MoCap outperforms 25 fps video, re-timed to Part A's cadence.
2. **M4 `qa_gate.py` Must Enforce:**
   - Contiguous per-phase contact-window drift checks (never lump standing-crouch and plank positions into one mask on complex moves like `burpee` or `turkish_get_up`).
   - Direct `mj_geomDistance` evaluation on all 18 collision proxies (`col_shoe` OBBs included!) against station geoms (`max_surface_pen <= 0.25 cm`).
   - Cycle-unit-specific cadence bounds (`stride_pair`, `crank_rev`, `bilateral_rep`, `unilateral_rep`, `isometric_breath`, `multi_stage_complex`).
3. **Cache & Runtime Performance Notes:**
   - RTMPose `Wholebody` (`yolox_m` + `rtmw-dw-x-l`) runs at ~0.18 s/frame on CPU (`~10–30 s` per exercise active cycle), and MuJoCo+Mink 2-pass optimization runs in **`~1.1–2.8 s`** per 96-frame exercise. Across 256 exercises (grouped into movement families with 4-worker parallel extraction), full-library compilation is feasible in ~25–40 minutes offline.
