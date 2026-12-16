# Reference-Driven 3D Exercise Animation Proof of Concept

**Branch:** `poc/reference-driven-exercise-animations` (isolated; not merged to `main`, not deployed to production)  
**Scope:** Strictly 4 target exercises (`treadmill_run`, `mountain_climber`, `burpee`, `worlds_greatest_stretch`); the remaining 252 exercises, Habits, Tasks, Passport, Nutrition, Focus, Settings, SQLite schema, and sync/backup are untouched.

---

## 1. Executive Summary

Previous procedural refinement campaigns repeatedly stalled on complex multi-plane exercises because hand-authoring sinusoidal 3D joint curves in code (`Math.sin(ph)`, guessed `pelvis.y` offsets, hand-estimated limb phases) lacks ground-truth human kinematics — and 4-frame static contact sheets hid catastrophic motion bugs (such as **Treadmill Run literally moonwalking backwards on the belt**).

This POC proves a **repeatable, reference-driven offline-to-runtime motion pipeline** that preserves 100% of SuperHabits' satin-matte geometric `FormaRig` identity, 15 muscle highlight zones, 4 camera angles, and offline-first PWA architecture while replacing hand-guessed movement with **genuine human motion references**:

- **Runtime player:** `reboot/workout/studio3d/motionClipPlayer.ts` — periodic Catmull-Rom position interpolation + shortest-arc spherical unit-direction interpolation + right-handed torso/pelvis basis re-orthogonalization + arm-reach guard, emitting standard `RigPose` structs for `FormaRig`.
- **Four reference-driven clips (`reboot/workout/studio3d/referenceClips/`):**
  1. **Treadmill Run (`cardio_run`)** — Retargeted in Blender 4.5 LTS from **CMU Graphics Lab 120 Hz Vicon optical motion capture** (`cmu_35_17.bvh`, frames 29–117; 3.16 m/s real running gait).
  2. **Mountain Climber (`mountain_climber`)** — Extracted from a real studio demonstration video (`mc_1.mp4`, 7 consecutive cycles) via **MediaPipe PoseLandmarker Heavy (3D world meters)**, phase-averaged, mirror-symmetrized, and contact-solved onto `RIG_DIMS`.
  3. **Burpee (`burpee`)** — Spliced in Blender 4.5 LTS from **Mesh2Motion CC0-1.0** `burpee.glb` + `pushup.glb` (for a genuine deep chest-to-floor push-up) with mat contact pinning and pike-hop solving.
  4. **World's Greatest Stretch (`worlds_greatest_stretch`)** — Extracted from a real studio mobility video (`wgs_1.mp4`) via **MediaPipe PoseLandmarker Heavy (3D world meters)**, mirrored L↔R for camera-facing thoracic rotation, and contact-solved onto `RIG_DIMS`.
- **Verification:** Independent skeptical visual verification across 12-frame Side strips, 12-frame 3/4 strips, 8-column multi-angle sheets, and 36-frame animated GIFs drove 3 full audit cycles (`v3 → v5 → v6`) until all **4 / 4 exercises earned clean `PASS`** verdicts, backed by **20/20** studio + biomechanical invariant unit tests, **3,566/3,566** full unit suite tests (`npm run qa:fast`), and live WebGL verification in the built PWA (`0` console/page errors).

---

## 2. Root-Cause Diagnosis: Why Procedural Campaigns Failed & Why OpenGym-Referenced Work Succeeded

### 2.1 Why Procedural Campaigns Failed

Auditing the 4 baseline animations (`baseline_side12.png` + source code in `cardioAnims.ts` and `mobilityAnims.ts`) revealed four systemic failure modes of AI-estimated procedural kinematics:

| Exercise                                                 | Observed Baseline Defect                                                                                                                                              | Root Cause in Procedural Code                                                                                                                                                                                                                         |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Treadmill Run** (`cardio_run`)                         | Runner **moonwalked backwards** on the treadmill belt; 50% walking duty cycle (zero flight phase); flat horizontal shoes; chicken-wing elbows                         | `footL.y = 0.115 + max(0, sin(ph))*0.2` and `footL.z = cos(ph)*0.3` kept the foot grounded during `sin(ph) <= 0` while `cos(ph)` moved **forward (`+Z`)** against the `-Z` belt. Static 4-frame contact sheets cannot detect velocity-sign inversion! |
| **Mountain Climber** (`mountain_climber`)                | Knees dropped onto the floor mat during mid-transitions; dead double-foot plank pauses at `0.25/0.75`; frozen torso                                                   | Pure `cos(ph)` leg targets lifted `foot.y` while keeping `pelvis.y` flat, mathematically forcing 2-bone IK knees downward into the mat.                                                                                                               |
| **Burpee** (`burpee`)                                    | Tabletop kneeling on mat during transitions; ~6 cm micro push-up shudder with straight arms; bent-knee jump; sliding palms                                            | Linear interpolation between hand-guessed waypoints without real push-up depth, hip pike geometry, or contact pinning.                                                                                                                                |
| **World's Greatest Stretch** (`worlds_greatest_stretch`) | Rigid hovering ribcage; straight-arm stick pointing down instead of bent elbow-to-instep drop; twisted/dislocated sky shoulder; front foot planted off-mat (`x=0.36`) | Planar XY windmill arm sweep (`armAng = -0.54π → +0.49π`) on a non-rotating thoracic box instead of true 3D thoracic spine uncoiling.                                                                                                                 |

### 2.2 Why OpenGym / OpenGym3D-Referenced Approaches Succeed

Auditing `AssiamahS/opengym3d` (MIT) and comparing its pipeline against our experiments confirmed the core architectural insight: **separate motion capture from character rendering**.

1. **Real human timing & coordination curves** (asymmetric duty factors, double-frequency COM bounce, contralateral arm-leg phase coupling, thoracic-to-cervical rotation lag) are encoded directly in capture data instead of approximated by `sin(t)`.
2. **Three-lane asset hierarchy** matches the right capture modality to each movement family:
   - **Lane A (Optical MoCap BVH/ASF, e.g. CMU Graphics Lab):** Unmatched biomechanical fidelity for locomotion, jumping, and athletic conditioning.
   - **Lane B (Permissive CC0 3D Rig Animations, e.g. Mesh2Motion CC0 GLB):** Clean bone hierarchies ready for Blender NLA splicing (e.g., combining `burpee.glb` + `pushup.glb`).
   - **Lane C (Real Reference Video → Metric 3D Pose Extraction, e.g. MediaPipe PoseLandmarker Heavy):** Universal fallback for any gym or mobility drill that lacks a permissive optical mocap clip.
3. **Why we retargeted onto `FormaRig` instead of shipping raw `.glb` meshes:** Replacing `FormaRig` with external `.glb` human meshes (as OpenGym3D does) would break SuperHabits' satin-matte geometric visual identity, lose the 15-zone dynamic muscle highlighting, and bloat the offline PWA with binary mesh downloads. Retargeting reference motion into compact `ReferenceMotionClip` pose keyframes preserves **100% of `FormaRig`** while gaining real human kinematics.

---

## 3. Methodologies & Tools Evaluated Empirically

| Methodology / Tool                                                                                                  | Role Tested                                 | Empirical Result                                                                                                                                                                                                                                                                                         | Decision                                             |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| **CMU 120 Hz Vicon Optical MoCap (`cmu_35_17.bvh`) + Blender 4.5**                                                  | Treadmill Run                               | Textbook Novacheck (1998) running gait: 3.16 m/s, `dutyFactor = 0.31`, 37.5% flight phase (`18/48` frames), knee flexion `20–94°`, contralateral arm swing.                                                                                                                                              | **ADOPTED (Lane A — Gold Standard)**                 |
| **Mesh2Motion CC0 GLB (`jog.glb`, `sprint.glb`, `burpee.glb`, `pushup.glb`) + `@gltf-transform/cli` + Blender 4.5** | Running & Burpee                            | `jog.glb`/`sprint.glb` had exaggerated cartoon game bounce (`65–71%` airborne, `dutyFactor = 0.15–0.19`) — inferior to CMU optical mocap for running. However, `burpee.glb` + `pushup.glb` (decompressed from `EXT_meshopt_compression`) spliced cleanly in Blender 4.5 into a crisp competition burpee. | **ADOPTED (Lane B — Selective, verify kinematics!)** |
| **MediaPipe PoseLandmarker Heavy (`pose_landmarker_heavy.task`)**                                                   | Mountain Climber & World's Greatest Stretch | Metric 3D world coordinates (`w3d` in meters), ~100% frame detection, ~20–40 s CPU per 720p video. Multi-cycle phase averaging + L↔R mirror symmetrization cleanly canceled monocular depth bias.                                                                                                        | **ADOPTED (Lane C — Universal Fallback)**            |
| **RTMLib Wholebody3D (`RTMW3D-x`)**                                                                                 | Mountain Climber video benchmark            | Outputs pixel-space XY + metric Z (requiring camera unprojection) and ran >3 min on CPU per short clip without outperforming MediaPipe Heavy on body kinematics.                                                                                                                                         | **REJECTED for CPU batch workflow**                  |
| **Academic Datasets (Fit3D, FLAG3D, AMASS, LAFAN1, Bandai)**                                                        | License audit                               | High biomechanical quality, but strictly **non-commercial / academic-only licenses**.                                                                                                                                                                                                                    | **EXCLUDED from shipped assets**                     |
| **Blender MCP (`localhost:9876`) vs Headless Blender 4.5.3 LTS CLI**                                                | Offline retargeting                         | Local Blender MCP bridge was unavailable without a running GUI listener; headless `blender.exe --background --factory-startup --python ...` executed reliably in ~2–3 s per script and is 100% CI-reproducible.                                                                                          | **ADOPTED Headless Blender 4.5 CLI**                 |
| **12-Frame Multi-Angle Strips + 36-Frame GIFs + Independent Skeptical Verifier**                                    | Visual QA                                   | Caught real defects that automated tests missed (e.g., Burpee `0.25/0.42` compressed plank timing in v4; Mountain Climber downward-V knee dip and crossover asymmetry in v3/v5).                                                                                                                         | **ADOPTED as Mandatory QA Gate**                     |

---

## 4. Per-Exercise References, Pipelines & Verified Results

| Exercise (`animId`)                                      | Ground-Truth Reference & License                                                                                                            | Offline Pipeline & Contact Solving                                                                                                                                                                                                                                        | Key Quantitative Metrics (Final v6)                                                                                                                                                                     | Independent Visual Audit Trail                           |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| **Treadmill Run** (`cardio_run`)                         | CMU Graphics Lab MoCap `35_17.bvh` (120 Hz Vicon optical, frames 29–117). Unrestricted commercial/research use (credit `mocap.cs.cmu.edu`). | Blender 4.5 BVH → `RIG_DIMS` FK, linear progression stripped, belt-height grounding (`y=0.114 m`), belt stripe travel locked to `1.90 m/cycle` (`5 × 0.38 m` stripes, zero loop seam), subtle +3° forward lean & +32% sagittal arm swing.                                 | `48` frames (`37.9 KB` TS), `0.74 s` cycle, `0` forward-sliding stance frames, `18/48` flight frames, `94°` peak knee flexion, arm-leg correlation `< -0.5`.                                            | v3 `PASS (minor polish)` → v5 **`PASS`** → v6 **`PASS`** |
| **Mountain Climber** (`mountain_climber`)                | Studio reference video `mc_1.mp4` (`kLh-uczlPLg`), 7 consecutive cycles (frames 27–177), derived anonymized 3D skeletal kinematics.         | MediaPipe Heavy 3D → 7-cycle phase averaging → exact 50% anti-phase L↔R mirror symmetrization → elevated athletic high-plank (`pelvis.y = 0.635–0.670 m`), dorsiflexed mid-swing feet, locked flat palms (`< 2 cm` drift).                                                | `48` frames (`41.5 KB` TS), `1.15 s` cycle, `minKneeY = 0.273 m`, `min(kneeY - ankleY) = +0.084 m` (zero downward-V), `minFootY = 0.026 m` (exact mat top), L/R mirror error `< 0.015 m`.               | v3 `FAIL` → v5 `FAIL` → v6 **`PASS`**                    |
| **Burpee** (`burpee`)                                    | Mesh2Motion **CC0-1.0** `burpee.glb` + `pushup.glb` (public domain).                                                                        | Decompressed via `@gltf-transform/cli` → NLA-spliced in Blender 4.5 (squat → pike kick-back → high plank → deep chest-to-floor push-up → high plank → pike snap-in → vertical jump → soft landing) → mat hand pinning, globally continuous `footForward` & `handForward`. | `56` frames (`48.6 KB` TS), `3.6 s` cycle, `minChestY = 0.260 m` (deep push-up), `minBurpeeKneeY >= 0.18 m` (zero kneeling), `maxHandY = 2.020 m`, `maxJumpFootClear = 0.198 m`, zero shoe/wrist snaps. | v3 `FAIL` → v5 **`PASS`** → v6 **`PASS`**                |
| **World's Greatest Stretch** (`worlds_greatest_stretch`) | Studio mobility video `wgs_1.mp4` (`CXnge363CH8`), derived anonymized 3D skeletal kinematics.                                               | MediaPipe Heavy 3D → L↔R mirrored so rotation opens toward 3/4 camera → pinned front foot (`x = +0.24 m`, inside mat) & support hand → bent inside elbow drop to instep → smooth thoracic rotation to vertical T-stacked sky reach.                                       | `56` frames (`45.3 KB` TS), `minElbowLY = 0.200 m`, `maxHandLY = 1.341 m`, `maxTwist = 71.0°`, straight rear leg off mat, square forward-tilted pelvis.                                                 | v3 **`PASS`** → v5 **`PASS`** → v6 **`PASS`**            |

---

## 5. Validation Evidence

- **Biomechanical & Studio Kinematic Tests (`tests/referenceMotionClips.test.ts` + `tests/workoutDemoStudio.test.ts`):** `20 / 20 PASS` (covers all 256 exercises for reach, spine integrity, floor clearance, loop wrap, bilateral continuity, shoe/hand smoothness, plus strict per-exercise reference invariants).
- **Full Repository Fast QA (`npm run qa:fast`):**
  - `tsc --noEmit`: `0` errors
  - `eslint . --max-warnings 0`: `0` errors, `0` warnings
  - `vitest run --project unit`: **195 / 195 test files, 3,566 / 3,566 tests PASSED**
  - All 5 repo guards (`journey-label-parity`, `quarantine-register-parity`, `release-profile-guard`, `cloud-native-isolation`, `release-facts-guard`): **OK**
- **Web Exports:** `npm run build:web` and hermetic `npm run build:e2e` both succeeded cleanly.
- **Live Built-App WebGL Verification (`http://localhost:8081` via Playwright):** Opened **Workout → 3D Exercise Library (256)** and loaded all 4 target exercises live — `canvasVisible = true`, `liveAnimated = true`, `TOTAL_ERRORS = 0`.
- **Scope Integrity (`git status --short` / `git diff --stat`):** Only `reboot/workout/studio3d/animations/{cardioAnims,mobilityAnims,index}.ts`, `reboot/workout/studio3d/motionClipPlayer.ts`, `reboot/workout/studio3d/referenceClips/*.ts`, `tests/referenceMotionClips.test.ts`, and POC docs/ExecPlan were touched. All other 252 exercises and all unrelated studios are 100% untouched.

---

## 6. Honest Remaining Limitations

1. **Monocular Video Depth Noise on Floor & Occluded Poses:** MediaPipe Heavy extracts strong sagittal/frontal timing and phase curves from 2D video, but self-occluded floor joints (far knee, wrist rotation, ankle pitch) still require a deterministic **biomechanical contact solver** (mat grounding, palm pinning, shin-ankle pitch clamping, and L↔R mirror symmetrization) rather than raw drop-in landmark playback.
2. **Equipment-Coupled Hand/Prop Grips (Barbells, Dumbbells, Cables, Machines):** The 4 POC exercises are treadmill and bodyweight mat movements. Scaling to barbell/dumbbell/cable/machine exercises requires extending `ReferenceMotionClip` (or pairing clip playback with `poseHelpers.ts` grip/bar constraints) so hands lock rigidly onto moving bar shafts, handles, or cable pulleys without interpenetration.
3. **Splicing Stylized CC0 Game Assets:** CC0 game animations (`Mesh2Motion`) are not always biomechanically faithful out of the box (e.g., `jog.glb` bounced like an arcade sprint; `burpee.glb` omitted the push-up and had low-pelvis kick-backs). Every external asset still requires kinematic inspection + contact/timing validation.
4. **Licensing Discipline:** High-quality academic fitness mocap datasets (Fit3D, FLAG3D, AMASS) remain strictly non-commercial and cannot be shipped directly; production scaling must stay restricted to CC0-1.0, unrestricted CMU MoCap, self-recorded/licensed studio videos (derived anonymized kinematics), or newly purchased commercial mocap packs.
5. **Offline Retargeting Scripts Location:** During this POC, the Python/Blender offline retargeting scripts lived in the agent scratch directory to keep repo churn minimal. Before scaling to 256 exercises, they should be promoted into a clean versioned `tools/motion-pipeline/` directory with a manifest-driven CLI and pinned Python/Blender versions.

---

## 7. Can This Methodology Realistically Scale to All 256 Exercises?

**Yes — decisively yes, with two engineering upgrades before full rollout:**

### 7.1 Bundle Size & Runtime Performance Math

- Current uncompressed JSON-in-TS clips average **~43 KB** for 48–56 frames (`~4.5–6 KB` gzipped per exercise).
- **Upgrade #1 — Compact Quantized Int16 Flat-Array Encoding + Lazy Chunk Loading:**
  - Packing each frame's positions (`mm` integers, `Int16`) and octahedral-encoded unit directions into a typed flat array reduces each clip from `~43 KB` raw to **`~4–6 KB` raw (`~1.5–2.2 KB` gzipped)**.
  - Across all 256 exercises: **`~400–550 KB` total gzipped** — or **< 25 KB on initial load** when dynamically chunked by muscle group (8 lazy chunks of ~50–70 KB gzipped, cached offline by the PWA service worker).
  - Runtime evaluation (`evaluateReferenceMotionClip`) does pure O(1) array indexing + Catmull-Rom interpolation — actually **faster and lower-GC** than complex trigonometric procedural evaluators, maintaining smooth 60 fps on mobile WebGL.

### 7.2 Tiered Library Coverage Strategy (256 Exercises)

Not every exercise needs a bespoke 1-hour retargeting session. The 256-exercise catalog naturally clusters into ~45–60 canonical movement families:

| Tier                                                                                                                                                 | Estimated Share | Reference Lane                                                                                                                                                                                                                                                                                              | Effort / Exercise                                                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| **Tier 1: Locomotion, Plyometrics, Compound Bodyweight & Floor Drills** (~45 exercises: runs, burpees, climbers, jumps, crawls, lunges, push-ups)    | ~18%            | Lane A (CMU Optical BVH) + Lane B (Mesh2Motion CC0) + Lane C (MediaPipe 3D)                                                                                                                                                                                                                                 | 15–30 min/clip via manifest CLI + contact solver                      |
| **Tier 2: Mobility, Yoga, Stretching & Multi-Plane Core** (~55 exercises: WGS, 90/90 switches, pigeon, thoracic rotations, bird-dog, Turkish get-up) | ~22%            | Lane C (Curated side + 3/4 reference videos → MediaPipe Heavy 3D + contact solver)                                                                                                                                                                                                                          | 15–25 min/clip                                                        |
| **Tier 3: Free-Weight, Cable & Machine Strength Patterns** (~156 exercises: presses, rows, curls, squats, hinges, pulldowns, raises)                 | ~60%            | **Upgrade #2:** Capture ~25–30 canonical reference templates (e.g., barbell back squat, RDL, overhead press, bent row, lateral raise, lat pulldown) via Lane A/C, then apply **equipment-lock grip adapters** (barbell / dumbbell / kettlebell / cable / machine) + verified stance/tempo parameterization. | 5–15 min/variant (shared verified human trunk/pelvis/limb kinematics) |

### 7.3 Recommended Next Step After User Preview Evaluation

If the live preview of these 4 exercises meets your bar:

1. Promote the offline Blender 4.5 + MediaPipe Heavy retargeting pipeline into a versioned `tools/motion-pipeline/` package with a per-exercise JSON manifest and automated 12-frame strip + GIF generator.
2. Add quantized binary/Int16 clip encoding + muscle-group lazy chunks to `motionClipPlayer.ts`.
3. Roll out in high-impact batches starting with **Cardio & Mobility** (Tier 1–2, where procedural movement fails worst), gating every batch on the mandatory **Independent Visual Verifier + Biomechanical Invariant** workflow established here.
