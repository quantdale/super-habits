# Milestone M5a Pilot Validation Report (14 Pilot Exercises — Remediated)

- **Pipeline**: Offline MuJoCo + Mink 2-pass QP Motion Compiler (`tools/motion-pipeline/compiler/`)
- **QA Gate**: `192` samples/cycle (`96` keyframes + `96` midpoints on decoded `.shanim` v1-Compact binary round-trip + LBS + 8 PSD morph skin evaluation) with hardened zero-false-green checks (`minFootGapCm`, `bilateral_symmetry_roll/lr`, `rom_excursion_travel/angle`, `multi_rep_cycle`, `goblet_kb_upright`, `legpress_seat_gap`, `pecdeck_back_gap`, `equipmentContactAllowedPairs`, full `kb_ball` hand collision checking)
- **Result**: **14 / 14 PASS (`0 BLOCKERs`)**, total binary pack footprint `93,664` bytes across `6` muscle packs (`public/studio3d/manifest.json` version `1`: `11` `MIGRATED_V2`, `3` `HYBRID_V2`, `242` `RETAINED_V1`)
- **Handoff Cadence Artifact**: `tools/motion-pipeline/pilot_cadence_updates.json` (ready for M5b sync into `referenceTempoData.ts`)

---

## 1. Pilot Remediation Pass & Systemic Fixes

Following the independent cold-start pilot review, all 5 systemic compiler/QA gaps and all 11 exercise findings (`7` BLOCKER + `4` MINOR_POLISH) were fixed cleanly without per-`animId` hacks or relaxed tolerances:

1. **Hardened QA Gate (`compiler/qa_gate.py`)**:
   - Enabled **grounded foot-gap gate** (`minFootGapCm <= 1.5 cm`) on floor/mat/bench/standing/lat-pulldown stance phases (`0.09–1.03 cm` across all grounded pilot moves).
   - **Removed** the `kb_ball <-> col_hand_l/r` collision exemption so kettlebell goblet cupping checks full hand-to-ball collision (`0.000 cm` penetration).
   - Added **bilateral symmetry gates** (`torso_roll <= 12.0°`, `lr_asym <= 9.0 cm`), **minimum ROM excursion gates** (`minEndEffectorTravelM`, `minPrimaryJointSweepDeg`), **single-cycle harmonic peak-count gate** (`cycle_peaks == 1`), **upright kettlebell orientation gate** (`kb_upright_dot >= 0.70`), and **flush machine seat/backrest gap gates** (`legpress_seat_gap <= 1.5 cm`, `pecdeck_back_gap <= 2.5 cm`).
   - Wired `equipmentContactAllowedPairs` (`<= 1.0 cm` cushion compression) from M3b's `forma_v2_collision_pairs.json` (`lp_seat`, `lp_back`, `lp_footplate`, `pd_seat`, `pd_back`, `lat_pad`, `foot_plate_l/r`).
2. **Declarative Movement-Family Specs (`compiler/family_templates.py`, `exercise_specs.json`, `compiler/motion_compiler.py`)**:
   - Replaced per-`animId` overrides in `solve_mink_trajectory()` with declarative schema fields (`stanceContactSchedule`, `bilateralSymmetryMode`, `equipmentAnchorSpec`, `romSpec`), normalized `[0..1]` phase excursion mapped onto calibrated machine/cable mechanical workspaces, and M3b `cableTower` mode filtering (`latThighPad` on `lat_pulldown` vs `cableFootPlate` on `cable_row`).
3. **Reference Video Extractor (`compiler/video_extractor.py`)**:
   - Added sub-harmonic (`T/2`) autocorrelation period-doubling rejection (`lateral_raise` `3.96 s` -> `1.680 s` single rep, `cycle_peaks = 1`), and active primary-mover kinetic scoring to reject standing talking-intro shots (`turkish_get_up`, `leg_press`).
4. **All 11 Remediated Pilot Exercises Verified (`14 / 14 PASS`, `0 BLOCKERs`)**:
   - **`mountain_climber`**: Planted straight rear leg (`minFootGapCm = 0.47 cm`) + alternating knee drives + symmetric plank hands (`roll = 8.1°`).
   - **`burpee`**: Symmetric push-up bottom (`roll = 0.4°`, `lr_asym = 2.23 cm`), grounded squat/plank (`minFootGapCm = 0.20 cm`), clean mat clearance during snap-in (`EnvPen = 0.000 cm`).
   - **`flat_barbell_bench`**: Symmetric supine pelvis + thorax alignment on `flatBench` (`roll = 0.1°`, `lr_asym = 0.99 cm`, `GripErr = 0.36 cm`).
   - **`romanian_deadlift`**: Calibrated to `[2.0, 5.0] s` controlled strength cadence (`5.000 s`, `Sweep = 77.7°`, `RefCorr = 0.947`).
   - **`goblet_squat`**: Upright kettlebell (`kb_ball` below `kb_handle`), `goblet_cup` palms clear of `kb_ball` (`SelfPen = 0.000 cm`, `EnvPen = 0.000 cm`), deep squat (`Sweep = 109.5°`).
   - **`kettlebell_swing`**: Deep athletic hip hinge hiking kettlebell between thighs (`wrist_z <= pelvis_z`, `Travel = 1.077 m`) -> crisp chest float (`1.502 s`, `RefCorr = 0.944`).
   - **`lateral_raise`**: True single-rep cycle (`1.680 s`, `cyclePeaks = 1`) with pronated horizontal dumbbell orientation (`RefCorr = 0.958`).
   - **`turkish_get_up`**: Support hand plants on mat before rear leg sweep (`c=0.75`) + overhead wrist stacked vertically over shoulder at top (`c=0.50`, `6.000 s`).
   - **`lat_pulldown`**: Full overhead reach -> upper chest pull (`Travel = 0.611 m`, `Sweep = 105.0°`, `RefCorr = 0.995`) with `latThighPad` active over thighs (`CableClear = 24.39 cm`).
   - **`cable_row`**: Full forward reach -> lower ribs pull (`Travel = 0.558 m`, `Sweep = 91.1°`) with shoes braced cleanly on `cableFootPlate` (`EnvPen = 0.000 cm`, `CableClear = 5.14 cm`).
   - **`leg_press`**: Flush pelvis/back seating on `lp_seat`/`lp_back` (`Squash = 0.871 cm <= 1.0 cm`), deeper sled stroke (`Travel = 0.205 m`, `Sweep = 57.4°`), active exercise `Ref Video` shot.
   - **`pec_deck_fly`**: Synced to M3b `z = 0.16` pivot / `0.44 m` outrigger so handles meet cleanly in front of chest with elbows ahead of backrest (`Sweep = 47.1°`, `GripErr = 1.04 cm`).
   - **`worlds_greatest_stretch`**: Deeper inside-elbow drop -> fuller skyward thoracic rotation (`Sweep = 146.4°`, `RefCorr = 0.862`).

---

## 2. Pilot Comparison vs `9c31534e` Baseline & Reference Video

| `animId`                  | Status (`sourceLane`)         | Baseline Dur (`referenceTempoData.ts`) | Compiled Dur (s) | `cycleUnit`           | Reference Video (`videoFile`)                         |
| ------------------------- | ----------------------------- | -------------------------------------: | ---------------: | --------------------- | ----------------------------------------------------- |
| `cardio_run`              | `MIGRATED_V2` (`lane2_mocap`) |                                 `3.68` |          `0.750` | `stride_pair`         | `211 - Treadmill Run [1080p].mp4`                     |
| `mountain_climber`        | `MIGRATED_V2` (`lane1_video`) |                                 `3.68` |          `1.150` | `stride_pair`         | `208 - Mountain Climber [2160p].mp4`                  |
| `burpee`                  | `MIGRATED_V2` (`lane1_video`) |                                 `3.28` |          `3.875` | `multi_stage_complex` | `219 - Burpee [1080p].mp4`                            |
| `worlds_greatest_stretch` | `MIGRATED_V2` (`lane1_video`) |                                 `4.00` |          `4.000` | `unilateral_rep`      | `250 - World's Greatest Stretch [720p].mp4`           |
| `flat_barbell_bench`      | `HYBRID_V2` (`lane3_hybrid`)  |                                 `3.80` |          `3.800` | `bilateral_rep`       | `009 - Barbell Bench Press [1920p].mp4`               |
| `romanian_deadlift`       | `MIGRATED_V2` (`lane1_video`) |                                 `2.34` |          `5.000` | `bilateral_rep`       | `158 - Romanian Deadlift [00m39s-03m45s] [2160p].mp4` |
| `goblet_squat`            | `MIGRATED_V2` (`lane1_video`) |                                 `3.17` |          `3.086` | `bilateral_rep`       | `141 - Goblet Squat [04m15s-05m18s] [2160p].mp4`      |
| `kettlebell_swing`        | `MIGRATED_V2` (`lane1_video`) |                                 `2.34` |          `1.502` | `bilateral_rep`       | `157 - Kettlebell Swing [00m34s-02m31s] [1080p].mp4`  |
| `lateral_raise`           | `MIGRATED_V2` (`lane1_video`) |                                 `2.00` |          `1.680` | `bilateral_rep`       | `081 - Lateral Raise [1920p].mp4`                     |
| `turkish_get_up`          | `MIGRATED_V2` (`lane1_video`) |                                 `2.83` |          `6.000` | `multi_stage_complex` | `228 - Turkish Get-Up [1440p].mp4`                    |
| `lat_pulldown`            | `MIGRATED_V2` (`lane1_video`) |                                 `3.80` |          `1.800` | `bilateral_rep`       | `045 - Lat Pulldown [1920p].mp4`                      |
| `cable_row`               | `MIGRATED_V2` (`lane1_video`) |                                 `3.80` |          `4.433` | `bilateral_rep`       | `033 - Seated Cable Row [1920p].mp4`                  |
| `leg_press`               | `HYBRID_V2` (`lane3_hybrid`)  |                                 `4.00` |          `4.000` | `bilateral_rep`       | `144 - Leg Press [00m05s-01m57s] [1080p].mp4`         |
| `pec_deck_fly`            | `HYBRID_V2` (`lane3_hybrid`)  |                                 `3.80` |          `3.800` | `bilateral_rep`       | `022 - Pec Deck Machine Fly [1920p].mp4`              |

_(Key calibration corrections vs `9c31534e`: `cardio_run` calibrated to `0.750 s` `stride_pair` with `beltTravelPerCycle = 1.45 m`; `mountain_climber` `1.150 s` `stride_pair`; `turkish_get_up` `6.000 s` `multi_stage_complex`; `lateral_raise` `1.680 s` single rep; `kettlebell_swing` `1.502 s`; `romanian_deadlift` `5.000 s`.)_

---

## 3. Full Hardened `qa_gate.py` Metrics (`192` Samples / Cycle, `0` BLOCKERs)

Source: `C:\Users\palac\.cache\superhabits-motion\qa\pilot\qa_gate_report.json` & `.md`, and `tools/motion-pipeline/pilot_cadence_updates.json`.

| `animId`                  | QA   | SelfPen (cm) | Squash (cm) | EnvPen (cm) | SkinMinY (m) | Drift (cm) | GripErr (cm) | FootGap (cm)* | Travel (m) | Sweep (°) | Peaks | Roll (°) | Asym (cm) | Slip / Cable (cm) | Wrap (cm / °) |
| ------------------------- | ---- | -----------: | ----------: | ----------: | -----------: | ---------: | -----------: | ------------: | ---------: | --------: | ----: | -------: | --------: | ----------------- | ------------- |
| `cardio_run`              | PASS |        0.000 |       0.196 |       0.000 |       0.1080 |       0.00 |         0.00 |          0.09 |      1.168 |     108.0 |     1 |     15.6 |      0.00 | `0.13` slip       | 0.211 / 2.33° |
| `mountain_climber`        | PASS |        0.000 |       0.471 |       0.000 |       0.0230 |       0.00 |         0.00 |          0.47 |      0.507 |     122.1 |     1 |      8.1 |      0.00 | —                 | 0.131 / 2.13° |
| `burpee`                  | PASS |        0.000 |       0.104 |       0.000 |       0.0266 |       0.00 |         0.00 |          0.20 |      2.080 |     151.4 |     1 |      0.4 |      2.23 | —                 | 0.063 / 0.48° |
| `worlds_greatest_stretch` | PASS |        0.000 |       0.457 |       0.000 |       0.0283 |       0.00 |         0.00 |          0.33 |      1.430 |     146.4 |     1 |     33.8 |      0.00 | —                 | 0.011 / 0.16° |
| `flat_barbell_bench`      | PASS |        0.000 |       0.000 |       0.000 |       0.0097 |       1.23 |         0.36 |          0.92 |      0.303 |      75.5 |     1 |      0.1 |      0.99 | —                 | 0.006 / 0.09° |
| `romanian_deadlift`       | PASS |        0.000 |       0.408 |       0.000 |       0.0063 |       0.96 |         0.45 |          0.56 |      0.348 |      77.7 |     1 |      9.1 |      2.50 | —                 | 0.008 / 0.68° |
| `goblet_squat`            | PASS |        0.000 |       0.456 |       0.000 |       0.0069 |       1.14 |         0.97 |          0.55 |      0.368 |     109.5 |     1 |      8.7 |      0.74 | —                 | 0.237 / 0.72° |
| `kettlebell_swing`        | PASS |        0.000 |       0.487 |       0.000 |       0.0060 |       1.94 |         0.00 |          0.54 |      1.077 |      80.5 |     1 |      8.5 |      1.09 | —                 | 0.049 / 0.84° |
| `lateral_raise`           | PASS |        0.000 |       0.000 |       0.000 |       0.0110 |       1.03 |         1.15 |          1.03 |      0.550 |      58.9 |     1 |     10.1 |      4.06 | —                 | 0.015 / 1.02° |
| `turkish_get_up`          | PASS |        0.000 |       0.485 |       0.000 |       0.0149 |       1.53 |         0.00 |          0.28 |      1.293 |     140.9 |     1 |     30.0 |      0.00 | —                 | 0.053 / 1.15° |
| `lat_pulldown`            | PASS |        0.000 |       0.000 |       0.000 |       0.0036 |       0.77 |         0.00 |          0.53 |      0.611 |     105.0 |     1 |     10.6 |      0.98 | `24.39` cable     | 0.143 / 0.60° |
| `cable_row`               | PASS |        0.000 |       0.704 |       0.000 |       0.1854 |       0.32 |         0.43 |         17.29 |      0.558 |      91.1 |     1 |      6.4 |      1.28 | `5.14` cable      | 0.015 / 0.32° |
| `leg_press`               | PASS |        0.000 |       0.871 |       0.000 |       0.1788 |       0.00 |         1.30 |         48.93 |      0.205 |      57.4 |     1 |      7.7 |      1.50 | —                 | 0.007 / 2.54° |
| `pec_deck_fly`            | PASS |        0.000 |       0.000 |       0.000 |       0.0084 |       1.15 |         1.04 |          0.60 |      0.357 |      47.1 |     1 |      7.5 |      1.06 | —                 | 0.000 / 0.06° |

_\*`FootGap (cm)` measures vertical shoe height above the floor/mat plane; on `cable_row` (`17.29 cm`) and `leg_press` (`48.93 cm`), feet are elevated off the floor because they brace directly against `cableFootPlate` / `lp_footplate` (validated via `GripErr` & `EnvPen = 0.000 cm`)._

### Non-Blocking QA Warnings Logged

- `skin_fold_knee_l`: `turkish_get_up@0.750` (`fold_clearance=0.61 cm < 1.2 cm`) during kneeling transition (zero collision proxy penetration).
- `reference_correlation`: `mountain_climber` (`0.243`), `turkish_get_up` (`0.574`), `cable_row` (`0.396`) — oblique/single-view camera differences (`burpee` `0.933`, `worlds_greatest_stretch` `0.862`, `romanian_deadlift` `0.947`, `goblet_squat` `0.926`, `kettlebell_swing` `0.944`, `lateral_raise` `0.958`, `lat_pulldown` `0.995`).

---

## 4. Visual Comparison Sheets & Animated Previews

All 14 multi-angle (`3/4`, `Side`, `Front`, `Rear`) 8-frame sheets + animated GIFs + single-shot `Ref Video` strips live outside Git under `C:\Users\palac\.cache\superhabits-motion\pilot_sheets\`:

1. `cardio_run`: `C:\Users\palac\.cache\superhabits-motion\pilot_sheets\cardio_run_sheet.png` | `cardio_run_preview.gif`
2. `mountain_climber`: `C:\Users\palac\.cache\superhabits-motion\pilot_sheets\mountain_climber_sheet.png` | `mountain_climber_preview.gif`
3. `burpee`: `C:\Users\palac\.cache\superhabits-motion\pilot_sheets\burpee_sheet.png` | `burpee_preview.gif`
4. `worlds_greatest_stretch`: `C:\Users\palac\.cache\superhabits-motion\pilot_sheets\worlds_greatest_stretch_sheet.png` | `worlds_greatest_stretch_preview.gif`
5. `flat_barbell_bench`: `C:\Users\palac\.cache\superhabits-motion\pilot_sheets\flat_barbell_bench_sheet.png` | `flat_barbell_bench_preview.gif`
6. `romanian_deadlift`: `C:\Users\palac\.cache\superhabits-motion\pilot_sheets\romanian_deadlift_sheet.png` | `romanian_deadlift_preview.gif`
7. `goblet_squat`: `C:\Users\palac\.cache\superhabits-motion\pilot_sheets\goblet_squat_sheet.png` | `goblet_squat_preview.gif`
8. `kettlebell_swing`: `C:\Users\palac\.cache\superhabits-motion\pilot_sheets\kettlebell_swing_sheet.png` | `kettlebell_swing_preview.gif`
9. `lateral_raise`: `C:\Users\palac\.cache\superhabits-motion\pilot_sheets\lateral_raise_sheet.png` | `lateral_raise_preview.gif`
10. `turkish_get_up`: `C:\Users\palac\.cache\superhabits-motion\pilot_sheets\turkish_get_up_sheet.png` | `turkish_get_up_preview.gif`
11. `lat_pulldown`: `C:\Users\palac\.cache\superhabits-motion\pilot_sheets\lat_pulldown_sheet.png` | `lat_pulldown_preview.gif`
12. `cable_row`: `C:\Users\palac\.cache\superhabits-motion\pilot_sheets\cable_row_sheet.png` | `cable_row_preview.gif`
13. `leg_press`: `C:\Users\palac\.cache\superhabits-motion\pilot_sheets\leg_press_sheet.png` | `leg_press_preview.gif`
14. `pec_deck_fly`: `C:\Users\palac\.cache\superhabits-motion\pilot_sheets\pec_deck_fly_sheet.png` | `pec_deck_fly_preview.gif`

---

## 5. Runtime Pack Inventory (`public/studio3d/`)

- `public/studio3d/manifest.json` (`version: 1`, `256` exercises: `11` `MIGRATED_V2`, `3` `HYBRID_V2`, `242` `RETAINED_V1`)
- `public/studio3d/packs/back.shanim`: `13,024` bytes (`lat_pulldown`, `cable_row`)
- `public/studio3d/packs/cardio.shanim`: `26,240` bytes (`cardio_run`, `mountain_climber`, `burpee`, `turkish_get_up`)
- `public/studio3d/packs/chest.shanim`: `13,408` bytes (`flat_barbell_bench`, `pec_deck_fly`)
- `public/studio3d/packs/legs.shanim`: `27,200` bytes (`romanian_deadlift`, `goblet_squat`, `kettlebell_swing`, `leg_press`)
- `public/studio3d/packs/mobility.shanim`: `6,416` bytes (`worlds_greatest_stretch`)
- `public/studio3d/packs/shoulders.shanim`: `7,376` bytes (`lateral_raise`)
- **Total pack size**: `93,664` bytes (~`91.5` KiB)
