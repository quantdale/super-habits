# SuperHabits Mannequin V2 & Reference-Driven Motion Compiler — Developer Guide

Durable reference for maintaining and scaling the 3D Workout Studio (`public/studio3d/`, `reboot/workout/studio3d/`, `tools/motion-pipeline/`) from **256 exercises** to **1,000–5,000+ exercises** without repeating prior research.

---

## 1. System Overview & Data Flow

```text
Offline Inputs (strictly outside Git)
  ├─ Local reference videos (24–30 fps) ──▶ compiler/video_extractor.py (RTMPose 2D + MediaPipe Heavy 3D)
  ├─ Permissive MoCap (ACCAD / CMU / M2M) ─▶ spike/bvh_glb_loader.py (pure-Python BVH & glTF-2.0)
  └─ Hybrid equipment-anchored templates ──▶ compiler/family_templates.py
                                                   │
                                                   ▼
  tools/motion-pipeline/mjcf/forma_v2.xml + equipment/*.xml (MuJoCo 4.2 + Mink 1.4 2-Pass QP)
                                                   │
                                                   ▼
  compiler/shanim_encoder.py ──▶ public/studio3d/packs/<category>.shanim + manifest.json
                                                   │
                                                   ▼
  compiler/qa_gate.py (192-sample binary round-trip + TS fkEvaluator parity + raw continuity <= 15 deg / dot >= 0.40 + 18-proxy collision)
  compiler/render_sheets.py (Blender 4.5 multi-angle sheet + GIF + Ref strip)
                                                   │
                                                   ▼
  Runtime Web/PWA: clipLoader.ts (DataView + AssetByteReader) ─▶ FormaSkinnedRig.ts + equipmentInteraction.ts
```

### Key Runtime & Offline Boundaries

- **Strictly Outside Git:** Raw `.mp4` videos, `C:\Users\palac\.venvs\superhabits-motion` (Python 3.13), ONNX/MediaPipe weights, and extracted pose/QA/sheet caches (`C:\Users\palac\.cache\superhabits-motion\`) MUST stay outside `d:\Documents\tryPython\superhabits`.
- **Commercial Licensing Gate:** Use only commercially clean sources (`MPFB2` CC0-1.0, `MuJoCo`/`Mink`/`MediaPipe`/`RTMPose` Apache-2.0, `ACCAD` CC BY 3.0, `CMU`, `Mesh2Motion` CC0-1.0). Never introduce `SMPL`/`SMPL-X`/`AMASS`/`Human3.6M`.
- **App Boundary Invariant:** Keep zero edits to SQLite (`core/db/*`), sync/backup (`core/sync/*`, `core/backup/*`, `core/portable/*`), and non-workout features. Preserve `ExerciseDemoStage` props and `inferExerciseModality`.

---

## 2. Environment Setup (Offline Toolchain)

- **Python 3.13 venv (outside repo):** `C:\Users\palac\.venvs\superhabits-motion\Scripts\python.exe` (`mujoco`, `mink`, `scipy`, `numpy`, `mediapipe`, `rtmlib`, `onnxruntime`, `opencv-python-headless`, `pillow`, `trimesh`).
- **Blender 4.5 LTS:** `C:\Program Files\Blender Foundation\Blender 4.5\blender.exe` (headless `--background --factory-startup --python ...`).
- **Node/Repo Gates:** `npm run qa:fast`, `npx vitest run tests/workoutMotionQaGate.test.ts tests/workoutDemoStudio.test.ts --project unit`, `npm run build:e2e`.

---

## 3. `.shanim` v1-Compact Binary Format & Lazy Runtime

Coordinated byte-for-byte between `tools/motion-pipeline/compiler/shanim_encoder.py` and `reboot/workout/studio3d/clipLoader.ts`:

- **32-Byte Little-Endian Header:** magic `'SHAN'`, `version=1`, `flags` (`hasRootTranslation | loopClosed | isTreadmill`), `frameCount` (`96`), `durationMs`, `boneCount` (`31` matching `SHANIM_ACTIVE_BONES`), `equipTrackCount`, `phaseBounds[4]`, `phaseScrub[4]`, `boneMask` (`0x7FFFFFFF`), `reserved[6]`.
- **Per-Keyframe Block:** `pelvis` translation (`3×int16` in `0.1 mm`), `31×uint32` `10-10-10-2` smallest-three quaternions, `contraction01` (`uint8`), `gripState` (`uint8 gripIdL`, `uint8 gripIdR` across 8 grip profiles `0..7` or `255`), and dynamic `equipTracks` (`transform6`, `scalarDof1`, or `point3`).
- **Zero-JS-Bloat Pack Loading & PWA Caching:**
  - Clips are concatenated into lazy-loaded `.shanim` packs under `public/studio3d/packs/` and indexed by byte range (`byteOffset`, `byteLength`) in `public/studio3d/manifest.json`.
  - `clipLoader.ts` & `collisionModel.ts` accept an injectable `AssetByteReader` (`fetch('/studio3d/...')` in browser; `node:fs` `readFile` in Vitest).
  - `public/sw.js` (`WARMABLE_ASSET_EXTENSIONS`) and `scripts/pwa-shell-revision.mjs` include `.glb` and `.shanim` + `studio3d/` so shell cache revisions rotate deterministically on any 3D asset update.

---

## 4. Common Extension Workflows

### 4.1 Adding New Exercises (Scaling to 1,000–5,000+ Exercises)

1. **Register Exercise Metadata:** Add the new `ExerciseDemoEntry` and `MovementAnimId` in `reboot/workout/exerciseTypes.ts` and `reboot/workout/catalog/<category>.ts` (plus a procedural fallback entry in `reboot/workout/studio3d/animations/` and `referenceTempoData.ts`).
2. **Map Reference & Rebuild Specs:** Map any local reference video or permissive MoCap source, then regenerate `tools/motion-pipeline/exercise_specs.json`:
   ```powershell
   C:\Users\palac\.venvs\superhabits-motion\Scripts\python.exe -m compiler.build_exercise_specs
   ```
   Tune movement-family defaults (`stanceContactSchedule`, `bilateralSymmetryMode`, `equipmentAnchorSpec`, `romSpec`) in `tools/motion-pipeline/compiler/family_templates.py` rather than writing per-`animId` hacks in `motion_compiler.py`.
3. **Compile, Audit (`192` samples/cycle), and Inspect Sheets:**
   ```powershell
   cd tools\motion-pipeline
   C:\Users\palac\.venvs\superhabits-motion\Scripts\python.exe -m compiler.cli --exercises <anim_id> --out-dir C:\Users\palac\.cache\superhabits-motion\test_out
   ```
   Or batch-compile / promote only `0 BLOCKER` exercises via `python -m compiler.batch_m6`.
4. **Scaling Packs Beyond 256 Exercises:** At `~13.1 KiB/clip` (`3,383,168` B / `3.23 MiB` across `253` V2 clips in 8 packs + `205,422` B `manifest.json`; `3` `RETAINED_V1`: `bar_muscle_up`, `kettlebell_halo`, `leg_press`), `1,000–5,000` exercises stay under `~13–65 MiB` total binary data across thematic/sub-category `.shanim` packs (e.g., `legs_squat.shanim`, `back_cable.shanim`), keeping `clipLoader.ts`'s `MAX_CACHED_PACKS` / `MAX_CACHED_CLIPS` LRU cache bounded with `0 KB` added to the JS bundle.

### 4.2 Adding or Modifying Equipment (`equipmentInteraction.ts` + MJCF)

1. Add the Three.js station geometry in `reboot/workout/studio3d/equipment*.ts` and register its `EquipmentInteractionSpec` (supports, grips, attachment points, mechanical DOFs) in `reboot/workout/studio3d/equipmentInteraction.ts`.
2. Add the matching MJCF generator function and `equipmentContactAllowedPairs` entries in `tools/motion-pipeline/mjcf/build_mjcf.py`, then regenerate and validate all MJCF scenes in MuJoCo + Mink:
   ```powershell
   cd tools\motion-pipeline\mjcf
   C:\Users\palac\.venvs\superhabits-motion\Scripts\python.exe build_mjcf.py
   C:\Users\palac\.venvs\superhabits-motion\Scripts\python.exe validate_mjcf.py
   ```

### 4.3 Rebuilding Mannequin V2 (`forma_skinned_v2.glb`)

If bone proportions, `_MUSCLE_0..3` weights, `8` PSD morph targets, `grip_socket_{l,r}`, or the `18` `collisionProxies` change:

```powershell
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" --background --factory-startup --python tools\motion-pipeline\build_mannequin_v2.py
C:\Users\palac\.venvs\superhabits-motion\Scripts\python.exe tools\motion-pipeline\mjcf\build_mjcf.py
C:\Users\palac\.venvs\superhabits-motion\Scripts\python.exe tools\motion-pipeline\mjcf\validate_mjcf.py
```

This keeps `public/studio3d/forma_skinned_v2.glb`, `tools/motion-pipeline/mannequin_v2_rest.json`, and `tools/motion-pipeline/mjcf/forma_v2.xml` synchronized 1:1.

---

## 5. Verification Gates

| Gate                      | Command                                                                 | What It Proves                                                                                        |
| ------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| **MJCF + Mink Physics**   | `python tools\motion-pipeline\mjcf\validate_mjcf.py`                    | 66-bone parity, 1.80 m stature, 48 equipment XMLs, 5 Mink IK scenes                                   |
| **Motion QA Unit Suite**  | `npx vitest run tests/workoutMotionQaGate.test.ts --project unit`       | `.shanim` round-trip, raw continuity, 18-proxy collision, ROM, grip, `equipmentInteraction.ts` parity |
| **Catalog & Tempo Suite** | `npx vitest run tests/workoutDemoStudio.test.ts --project unit`         | 256-exercise invariants, `cycleUnit`/cadence bounds, V1 fallback safety                               |
| **Repo Fast QA**          | `npm run qa:fast`                                                       | Typecheck, 0 ESLint warnings, all unit tests, parity/release guards                                   |
| **WebGL Studio E2E**      | `npm run build:e2e && npx playwright test e2e/workout-studio3d.spec.ts` | Non-blank WebGL canvas, `.glb` + `.shanim` HTTP 200, `Compare` & angles                               |
