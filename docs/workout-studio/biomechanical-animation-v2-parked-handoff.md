# Exercise Animation Experiment v2 — Parked Handoff

**Status:** PARKED INDEFINITELY (by user request on 2026-12-18)  
**Branch:** `poc/reference-driven-exercise-animations` (pushed to `origin`)  
**Recoverable Baseline:** Git tag `baseline/poc-reference-anim-v1` → commit `b5b6cabe`  
**Production / `main`:** Untouched (`main` never modified, nothing deployed).  
**Scope:** Strictly 4 experimental exercises (`cardio_run`, `mountain_climber`, `burpee`, `worlds_greatest_stretch`). The remaining 252 exercises remain untouched on `FormaRig`.

---

## 1. Current State at Parking Time

- **Runtime & UI Integration (Complete for the 4 target exercises):**
  - Master skinned rig: `public/studio3d/forma_skinned_v2.glb` (1,233 KB raw / 481 KB gzip; 13,380 verts; 53-bone UE5 `game_engine` skeleton; 15-zone smooth `_MUSCLE_0..3` vertex-color weights).
  - Runtime player: `reboot/workout/studio3d/FormaSkinnedRig.ts` (cached singleton `GLTFLoader` + `SkeletonUtils.clone`, smooth organic 15-zone muscle shader via `onBeforeCompile`, native `THREE.AnimationClip` / `THREE.AnimationMixer`).
  - Four exported quaternion skeletal clips: `reboot/workout/studio3d/skinnedClips/{treadmillRun,mountainClimber,burpee,worldsGreatestStretch}SkinnedClip.ts` + pure-TS FK/collision evaluator (`fkEvaluator.ts`, `skeletonRest.ts`).
  - Canvas & A/B Compare UI: `reboot/workout/studio3d/Exercise3DCanvas.tsx` and `reboot/workout/ExerciseDemoStage.tsx` provide a `Skinned v2 | Baseline v1 | Compare` toggle (including synchronized split-screen side-by-side) exclusively for the 4 experimental exercises.
  - Local static server MIME fix: `scripts/serve-e2e.js` serves `.glb` as `model/gltf-binary` and `.gltf` as `model/gltf+json`.
- **Last Automated Verification State:**
  - `tests/biomechanicalSkinnedClips.test.ts` (latest run right before parking): **12/13 PASS, 1 FAIL**.
    - All 4 exercises achieved **`0.00 cm` max 3D capsule self-penetration (0 offending frames across 96 sampled frames/cycle)** and **`0.00 cm` surface gap**.
    - Single failing test: `mountain_climber` `minKneeY` measured `0.157 m` vs strict assertion `> 0.20 m` (knee clearance above the `0.024 m` mat during mid-swing transition).
  - Prior full `npm run qa:fast` (before the final Mountain Climber parameter tweak): `tsc --noEmit` PASS, `eslint . --max-warnings 0` PASS, and all 195 existing unit suites (3,576 tests) PASS.
  - Prior live Playwright WebGL check (`scripts/motion-pipeline/harnesses/verify_live_app.mjs` against `dist/` on port 8085): PASS (HTTP 200 for `forma_skinned_v2.glb`, 0 console/page errors, all 4 exercises rendered in `Skinned v2` and `Compare` modes).
  - **Important staleness note:** `dist/` and `docs/workout-studio/v2-parked-evidence/comparisons/*` reflect the build immediately prior to the final `build_all_clips.py` Mountain Climber edit (we did not rebuild or re-render after parking was requested).
- **Processes & Subagents:** All background processes (`serve-e2e.js` preview server, diagnostic runner) and the `Skeptical Biomechanics Reviewer` subagent were cleanly terminated before committing.

---

## 2. Approaches Attempted & Comparative Findings

### A. Forensic Audit of Baseline `b5b6cabe` (`FormaRig`)

Measured across 96 frames/cycle (`scripts/motion-pipeline/harnesses/forensic_audit.ts.txt`) and 3-angle baseline filmstrips (`docs/workout-studio/v2-parked-evidence/baseline_sheets/`):

- **Root architectural flaw:** `FormaRig` (`reboot/workout/studio3d/mannequin.ts`) is NOT a hierarchical skinned skeleton — it places disconnected rigid capsules/spheres from world-space Cartesian endpoints via independent 2-bone IK with no clavicles, no multi-bone spine twist, no `ball_l/r` toe-off hinges, no anatomical joint ROM limits, and no 3D self-collision solver.
- **Measured `b5b6cabe` defects:**
  - `cardio_run`: levitates 5–8 cm above treadmill belt on 100% of frames, 3.2 cm L/R limp, 3.6 cm right-knee valgus (positive `kneePoleR.x = +0.2347`), 22.5° torso hunch, 24.8° neck kink, and constant frozen `elbowPoleL/R = [±0.2811, -0.5822, -0.7629]` on every frame.
  - `mountain_climber`: 4.3 cm arm-thigh penetration, 2.2 cm thigh-thorax penetration, upside-down butt-up pike (`pelvis.y > ribcage.y > head.y`), and dead plank pauses.
  - `burpee`: 6.9 cm forearm-thigh penetration, 3.4 cm upperArm-thigh penetration, 3.3 cm forearm-shin penetration, frog-squat arms, bent-knee goalpost jump.
  - `worlds_greatest_stretch`: 8.1 cm upperArm-thigh penetration (35% of cycle), 5.6 cm forearm-shin penetration, dislocated peg shoulder.

### B. Head-to-Head Rig & Motion Prototyping (Treadmill Run)

Compared 3 full WebGL prototypes (`scripts/motion-pipeline/prototype_run_compare.py`):

1. `Mesh2Motion rig + ACCAD optical MoCap`
2. `MPFB2 2.0.18 athletic skinned rig + ACCAD Male2_C3_Run` (**Winner**)
3. `MPFB2 2.0.18 athletic skinned rig + CMU 02_03`

**Winner & Pipeline Built:** MPFB2 2.0.18 (CC0-1.0) sculpted athletic male mesh + 53-bone UE5 `game_engine` skeleton (`scripts/motion-pipeline/build_athlete_rig.py`), driven offline in Blender 4.5 LTS (`scripts/motion-pipeline/bio_core.py`, `build_all_clips.py`) and exported as compact TypeScript quaternion track clips for Three.js `AnimationMixer`.

### C. Motion Sources & Independent Skeptical Review Results

| Exercise                                                 | Motion Source & License                                                                                                              | Blender Audit (Latest)                                                            | Skeptical Reviewer Round 2                                                                                                                     |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **Treadmill Run** (`cardio_run`)                         | ACCAD `Male2_C3_Run.bvh` Vicon optical MoCap (`CC BY 3.0`), frames 9–32, half-cycle symmetrized (`beltTravel = 2.80 m`)              | `0.00 cm` pen, `0.00 cm` gap, knee `63.2°–161.5°`, elbow `64.5°–99.9°`            | **PASS** (after centering `belt_y_offset = 0.03`)                                                                                              |
| **Burpee** (`burpee`)                                    | Mesh2Motion `m2m_burpee_dec.glb` + `m2m_pushup_dec.glb` (`CC0-1.0`), spliced + spine/arm/on-mat hand cleanup                         | `0.00 cm` pen, `0.00 cm` gap, knee `28.6°–179.1°`, elbow `39.3°–169.7°`           | **PASS** (after fixing banana-back, jazz hands, off-mat hands, elbow flare)                                                                    |
| **World's Greatest Stretch** (`worlds_greatest_stretch`) | Timing & posture calibrated to side + front human videos (`ref_wgs.mp4`, `ref_wgs2.mp4`), analytical IK + strict medial arm corridor | `0.00 cm` pen, `0.00 cm` gap, front knee `72.1°–80.9°`, rear knee `161.0°–169.7°` | **PASS** (after fixing `t=0.38` arm-through-knee crossing & hand overlap; optional upward sky gaze & straighter transition elbow also applied) |
| **Mountain Climber** (`mountain_climber`)                | Real 7-cycle cadence waveform extracted from side-view `ref_mc.mp4` (`mc_side_poses.json`), high-plank analytical IK                 | `0.00 cm` pen, `0.00 cm` gap, knee `46.7°–167.4°`, straight arms `169.7°`         | **NEEDS FIX** (neck fixed, but `minKneeY` remained `0.157 m` < `0.20 m` during mid-swing)                                                      |

---

## 3. Hard-Won Technical Discoveries (Do Not Repeat These Mistakes)

1. **MPFB2 Shape-Key Baking Trap:** Calling `basemesh.shape_key_clear()` deletes MPFB2 macro sculpt shape keys instead of baking them, leaving a +15% skeleton-to-mesh mismatch. Always bake via `shape_key_add("BakedAthleteMix", from_mix=True)`, remove all other shape keys first, then remove `"BakedAthleteMix"` last, and assert exact `head_tail` / `shoulder_z` parity.
2. **Exact UE5 `game_engine` Bone Axes in MPFB2:**
   - Arms (`upperarm_l/r`, `lowerarm_l/r`): anterior biceps crease is `-Y`; posterior elbow olecranon pole is **`+Y` (`Vector((0, 1, 0))`)**. Passing `-Y` creates a 180° candy-wrapper arm twist.
   - Legs (`thigh_l/r`, `calf_l/r`): kneecap pole is **`-Y` (`Vector((0, -1, 0))`)**.
   - Hands (`hand_l`, `hand_r`): bone-local **`+Z`** is the palm-inward normal on BOTH hands; bone-local **`+X`** curls all fingers cleanly into the palm on BOTH hands.
3. **Three.js `GLTFLoader` Custom Attribute Lowercasing:** glTF custom vertex attributes `_MUSCLE_0..3` are automatically lowercased by `GLTFLoader` to `_muscle_0..3` on `BufferGeometry.attributes`.
4. **Why Mountain Climber Knees Still Dipped (`minKneeY = 0.157 m`):**
   - With `femur = 0.44 m`, `shin = 0.45 m`, and `pelvis_z ≈ 0.58 m`, any 2-bone leg IK where the ankle travels low (`z ≈ 0.15–0.28 m`) behind the hip creates a hip-ankle chord angled backward-and-down; the forward-downward knee pole forces the knee vertex toward the floor during mid-swing (`d ∈ [0.25, 0.65]`).
   - Raising `mid_arc` alone without checking which exact frame produces `minKneeY = 0.157 m` (e.g., whether it occurs at low `d` before `mid_arc` ramps or due to `shift_pelvis_z` / trailing foot height) did not clear `0.20 m`. The diagnostic command that was about to inspect per-frame `calf_l/r.y` was cancelled on park.
5. **Reference Comparison Sheet Grid Layout:** `scratch/ref_videos/sheet_ref_*.png` are `6×2` contact sheets, NOT `4×3`. `scripts/motion-pipeline/build_comparisons.py` has already been updated to read the 8 uncropped frames directly from `ref_*_frames/`, but the PNGs in `docs/workout-studio/v2-parked-evidence/comparisons/` were NOT re-rendered after that edit.

---

## 4. Unresolved Problems & Candid Limitations

1. **Mountain Climber unresolved knee height:** `tests/biomechanicalSkinnedClips.test.ts` currently has 1 failing assertion (`minKneeY = 0.157 m` vs `> 0.20 m`) and has not yet passed Round 3 visual review.
2. **Fundamental ceiling of 2D-video-calibrated analytical IK (Mountain Climber & World's Greatest Stretch):**
   - Optical MoCap (`ACCAD` for Treadmill Run) and artist-cleaned mocap (`Mesh2Motion` for Burpee) look far more organic than analytical 2-bone IK driven by 2D video waveforms (`Mountain Climber`, `World's Greatest Stretch`), which still feels somewhat robotic in subtle weight transfer, breathing/thoracic micro-motion, hip counter-rotation, and wrist/foot loading.
   - True human realism across diverse floor/gym exercises likely requires **real 3D multi-view / optical MoCap or modern video-to-SMPL-X + physics-tracked motion reconstruction** (e.g., GVHMR / TokenHMR / ProtoMotions / PHC physics tracking) rather than hand-tuned procedural IK curves.
3. **Subtle visual flaws remaining even in Round 2 PASS clips:**
   - Treadmill Run: slight flat-foot initial strike on ACCAD `Male2_C3_Run` rather than crisp midfoot/forefoot sprint roll.
   - Burpee: slightly wide-stanced snap-in squat transition; hands use static `flat_plank_palm` pose with moderately splayed fingers.
   - World's Greatest Stretch: upward sky gaze & straighter transition elbow edits were generated into `worldsGreatestStretchSkinnedClip.ts` right before parking, but were not visually re-rendered or reviewed yet.
4. **Payload & Scaling Tradeoffs (for 256 exercises):**
   - One shared base rig (`forma_skinned_v2.glb`) is `1.23 MB` raw (`481 KB` gzip), which is manageable once, **but** uncompressed TS quaternion clip files are `59–107 KB` each (`~20 MB` raw across 256 exercises if bundled eagerly in JS!). Scaling would require lazy-loaded binary `.glb`/quantized track chunks (e.g., Draco / 16-bit smallest-three quaternion buffers) fetched on demand.
   - The 3D stage is currently web-only WebGL (`Exercise3DCanvas.tsx`); native iOS/Android rendering parity was out of scope.
5. **Stale generated outputs at parking time:**
   - `dist/` was not rebuilt after the final Mountain Climber edit.
   - `docs/workout-studio/v2-parked-evidence/comparisons/*.png` and `*.gif` predate the final Mountain Climber + WGS gaze/elbow edits and the `build_comparisons.py` Row-1 crop fix.

---

## 5. Inventory of Preserved Artifacts

### Committed on `poc/reference-driven-exercise-animations`

- **Runtime & UI:**
  - `public/studio3d/forma_skinned_v2.glb` — 53-bone skinned athletic rig + 15-zone `_MUSCLE_0..3` weights
  - `reboot/workout/studio3d/FormaSkinnedRig.ts` — Three.js skinned rig loader & organic muscle highlight shader
  - `reboot/workout/studio3d/skinnedClips/*.ts` — 4 exported clips + `skeletonRest.ts` + `fkEvaluator.ts` + `types.ts` + `index.ts`
  - `reboot/workout/studio3d/Exercise3DCanvas.tsx` & `reboot/workout/ExerciseDemoStage.tsx` — `Skinned v2 | Baseline v1 | Compare` UI
  - `scripts/serve-e2e.js` — `.glb`/`.gltf` MIME support
- **Tests & Plan:**
  - `tests/biomechanicalSkinnedClips.test.ts` — 13-test deterministic 96-frame FK + 3D capsule collision + ROM suite (12/13 passing at park)
  - `.agent/execplans/biomechanical-exercise-animation-v2.md` — ExecPlan updated to `Status: BLOCKED` (parked)
- **Offline Pipeline, Rig Recipe, Motion Data & Harnesses (`scripts/motion-pipeline/`):**
  - `build_athlete_rig.py`, `bio_core.py`, `build_all_clips.py` — full Blender 4.5 rig & clip pipeline
  - `benchmark_run_bvhs.py`, `prototype_run_compare.py`, `extract_ref_poses.py`, `build_comparisons.py` — research & visual comparison scripts
  - `harnesses/` — Playwright capture/verification scripts (`*.mjs`) and archived TS harness sources (`forensic_audit.ts.txt`, `render_glb_harness.ts.txt`, `render_harness_entry.ts.txt`)
  - `data/` — `forma_skinned_v2_base.blend`, `forma_skinned_v2_rest.json`, `v2_pipeline_audit.json`, `extracted_refs/*.json` (anonymized MediaPipe Heavy landmarks), and `v2_glbs/*.glb` (4 standalone animated GLBs)
- **Visual Evidence (`docs/workout-studio/v2-parked-evidence/`):**
  - `comparisons/` — Tri-panel PNGs + dual-angle animated GIFs for all 4 exercises (from Round 2)
  - `baseline_sheets/` — 3-angle baseline `b5b6cabe` filmstrips
  - `live_app_verify/` — live SuperHabits WebGL screenshots (`Skinned v2` + `Compare`)

### Local Disk Only (Not Committed to Git — Untouched)

- `C:\Users\palac\.gemini\antigravity\brain\7a80fa79-bb7c-435e-8ef9-1344a02a6a26\scratch\`
  - `assets_eval/` (~168 MB): downloaded CMU/ACCAD BVH archives, Mesh2Motion CC0 GLBs, MPFB2 2.0.18 addon + asset packs
  - `ref_videos/` (~14 MB): 5 real-world human reference videos + extracted frames (`ref_run`, `ref_mc`, `ref_burpee`, `ref_wgs`, `ref_wgs2`)
  - `proto_glbs/`, `proto_renders/`, `v2_renders/`, `v2_gif_frames/`

---

## 6. How a Future Agent Should Resume (When a Better Approach Is Chosen)

1. Checkout `poc/reference-driven-exercise-animations` (baseline remains tagged at `baseline/poc-reference-anim-v1`).
2. Read this handoff and `.agent/execplans/biomechanical-exercise-animation-v2.md` before doing any exploration.
3. **Do NOT continue tuning hand-crafted 2-bone IK curves for floor/mobility exercises** unless explicitly directed — instead evaluate genuinely superior capture/synthesis sources:
   - Commercially licensed optical MoCap libraries specifically covering gym/bodyweight/mobility movements, **or**
   - Modern monocular/multi-view 3D human mesh recovery + physics-based tracking (e.g., GVHMR/SMPL-X + MuJoCo/Isaac physics imitation) retargeted directly onto `forma_skinned_v2_base.blend` (or an upgraded SMPL-X-aligned rig) with quantized binary track delivery.
4. Keep `public/studio3d/forma_skinned_v2.glb`, `FormaSkinnedRig.ts`, `ExerciseDemoStage.tsx` Compare mode, and `tests/biomechanicalSkinnedClips.test.ts` — the skinned rig, muscle shader, A/B comparison UI, and 96-frame 3D capsule collision test harness are solid reusable infrastructure regardless of the future motion source.
