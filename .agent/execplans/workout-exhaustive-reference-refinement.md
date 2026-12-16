# ExecPlan: Exhaustive Reference-Based 256-Exercise 3D Workout Studio Refinement

Plan-Version: 2
Status: COMPLETED

## Purpose / User Outcome

Eliminate visible anatomical, biomechanical, posture, grip, self-intersection, equipment-clipping, floating-pad, and trajectory inaccuracies across the entire 256-exercise interactive 3D Workout Studio (`reboot/workout/studio3d/`). Deliver fundamental rig and equipment-contact upgrades plus individual, reference-backed visual inspection and refinement of all 256 exercises across all 4 studio camera angles, backed by a 100% individualized URL-cited 256-exercise verification ledger (`docs/workout-studio/verification-ledger-256.md`), permanent regression tests (`tests/workoutDemoStudio.test.ts`), full QA, and live Vercel production deployment verification on `main`.

## Context

- Authorities: `AGENTS.md`, `docs/PROJECT_STRUCTURE_MAP.md`, `.cursorrules`, `.cursor/rules/superhabits-rules.mdc`.
- Prior baseline: commits `8ad01898` (Round 1 Forma 6.0 shells + machine/prop rebuilds) and `8479bb3f` (Round 2 landmine swivel anchor, inclined treadmill deck elevation, Smith rail clearance, rear/front camera occlusion fixes, viewport framing).
- Constraints: Preserve exact 256-exercise count, IDs, and category breakdown (`28/34/28/34/48/32/26/26`); preserve existing geometric satin-matte studio identity; leave Habits, Tasks, Passport, Nutrition, Focus, Settings, SQLite schema, and sync/backup untouched; preserve mobile/PWA performance.

## Scope

- Round 1: Build deterministic 6-view WebGL audit sheets (`base_all_01..64.png`, `v2_all_01..64.png`, `v3_polish_01.png`), Forma 6.0 anatomical muscle shells, commercial machine/prop upgrades, and 84 bespoke animation refinements.
- Round 2: Independent 4-angle reviewer audit (`3/4`, `Side`, `Front`, `Rear`) resolving 32 defects (landmine swivel anchor, inclined treadmill floor clip, Smith rail arm collision, biomechanical postures, wall/machine rear-camera occlusion, headroom framing).
- Round 3: Fresh 8-column WebGL visual audit (`r3_base_01..64.png`: `3/4 0.00/0.25/0.50/0.75`, `Side 0.00/0.50`, `Front 0.25`, `Rear 0.25` = **2,048 rendered frames** across all 256 exercises), fixing all 25 surviving physical/clipping/floating-pad/posture defects, visually re-verifying every refined exercise (`r3_fix_01..07.png`, `r3_preacher_01.png`, `r3_pigeon_01.png`), replacing all 172 prior boilerplate ledger rows with 256/256 individualized real-world-URL-backed records, and extending permanent regression tests (`14/14` unit tests).
- Round 4: Independent skeptical re-audit of all 64 `r3_base_01..64.png` + `r3_fix_*.png` sheets plus intermediate transition frames (`0.125/0.375/0.625/0.875`, `r4_mid_01..02.png`), fixing **25 additional surviving defects** (cable-through-shoulder/abdomen clipping, Side-view crossover tower occlusion, `commando_pull_up` head-bar clearance, `seal_row` shark-fin elbows, prone-incline tucked knees, `lying_leg_curl` roller-Achilles alignment, `hip_abduction/adduction` chrome brackets, `banded_clamshell` closed 4-segment loop, `kettlebell_snatch` & `kettlebell_clean_and_press` true circular inner-thigh hikes without IK flip, `kettlebell_halo` skull-clearing orbit, `figure_four_glute_stretch` IK ankle/hand clasp, `prone_ytwl_raises` straight-arm Y/T fixing R3 upward elbow spike, expanded pushdown/row ROM, and relaxed off-arms), replacing all **27 HTTP-404 URLs** in `verification-ledger-256.md` with verified live HTTP-200 URLs (0 dead links remaining across 81 probed live URLs), and adding permanent Round 4 regression guards (`15/15` unit tests).
- Full validation (`npm run qa:fast`, `npm run test:integration`, `npm run build:web`, live Playwright desktop+mobile WebGL check), commit & push to `main`, and verify automatic Vercel production deployment.

## Non-Goals

- Modifying Habits, Tasks, Passport, Nutrition, Focus, Settings, SQLite schema, or sync/backup layers.
- Adding external `.glb`/`.gltf` model assets or degrading mobile/PWA bundle performance.

## Current Checkpoint

- Current milestone: COMPLETED — Rounds 1, 2, 3, and 4 complete. All 64 8-column contact sheets (`256/256` exercises, 2,048 frames) + intermediate transition frames (`r4_mid_01..02.png`) visually audited, all 25 Round 3 and 25 Round 4 defects fixed and visually re-verified (`r4_fix_01..07.png`), all 27 dead HTTP-404 reference links replaced with verified HTTP-200 URLs in `verification-ledger-256.md`, 15/15 permanent regression tests passing, full QA + integration + web build + live desktop/mobile WebGL verified.
- Completed:
  - Round 1 (`8ad01898`): Forma 6.0 muscle shells, commercial machines/props, 84 bespoke animation refinements, 12/12 unit tests.
  - Round 2 (`8479bb3f`): Anchored landmine pivots (`positionLandmineTo`), elevated inclined treadmill (`y=0.105`), fixed Smith rail collision, fixed 12 wall/machine camera occlusions and 15 headroom crops, 13/13 unit tests.
  - Round 3:
    - Rendered and individually inspected all 64/64 8-column contact sheets (`r3_base_01..64.png`, 2,048 WebGL frames across all 4 angles and full movement cycles).
    - Rebuilt `buildLegExtMachine` with symmetric dual-sided (`x=±0.25`) knee-pivot stanchions, lever yoke arms, and lap-pad stanchions (`seated_leg_curl`, `leg_extension`).
    - Rebuilt `buildDeclineBench` roller geometry (`upper y=0.65/z=0.56`, `lower y=0.40/z=0.72`) and synchronized all 5 decline exercises (`decline_barbell_bench_press`, `decline_dumbbell_press`, `decline_dumbbell_fly`, `decline_skull_crusher`, `decline_sit_up`) + shifted `benchRack` (`z=-0.14`) clear of barbell plates.
    - Built lazy `NordicAnchorProp` (`buildNordicAnchor`, auto-reset in `hideAll()`) and grounded feet for `nordic_hamstring_curl`.
    - Fixed bar/frame/backrest/upright clearance on `bar_muscle_up`, `inverted_row`, `ring_row`, `incline_dumbbell_curl`, `preacher_curl`, and `ski_erg`.
    - Fixed biomechanical posture, backswing hike, band geometry, and floor mobility on `kettlebell_swing`, `kettlebell_clean_and_press`, `kettlebell_snatch`, `behind_back_wrist_curl`, `plate_pinch_hold`, `childs_pose_lat_stretch`, `ninety_ninety_hip_switch`, `pigeon_stretch`, `band_pull_apart`, `band_dislocate`, and `prone_ytwl_raises`.
    - Re-rendered and visually inspected every refined exercise (`r3_fix_01..07.png`, `r3_preacher_01.png`, `r3_pigeon_01.png`).
    - Rebuilt `docs/workout-studio/verification-ledger-256.md` with **256/256 unique individualized records** citing specific real-world reference URLs (`ExRx.net`, `MuscleWiki`, `StrongFirst`, `Concept2`, `ACE Fitness`, `Squat University`, `EXOS`) and accurate R1/R2/R3 history (0 boilerplate rows).
    - Extended `tests/workoutDemoStudio.test.ts` to **14/14 tests** guarding resistance band hand-to-hand span & torso clearance, dual-sided leg-machine pad attachments, Nordic ankle anchor visibility/reset, `bar_muscle_up` bar-torso clearance, `inverted_row`/`ring_row`/`ski_erg` upright clearance, `incline_dumbbell_curl` backrest clearance, `preacher_curl` cushion-plane contact, `kettlebell_swing` deep inner-thigh hike, decline bench shin-roller clearance, mobility postures, and mobile portrait framing.
    - Full validation passing: `npm run qa:fast` (`tsc --noEmit`, `eslint . --max-warnings 0`, `194` unit test files / `3,560` tests, 5 release/parity guards), `npm run test:integration` (`157` passed / `1,050` tests), `npm run build:web` (`dist/`, `sw.js` `sha-124f573d006e0e83`), and live Playwright WebGL desktop+mobile check (0 console/page errors).
  - Round 4:
    - Independently re-inspected all 64/64 `r3_base_01..64.png` + `r3_fix_*.png` sheets and rendered intermediate transition frames (`0.125/0.375/0.625/0.875`, `r4_mid_01..02.png`) for 6 multi-stage animations (`bar_muscle_up`, `band_dislocate`, `ninety_ninety_hip_switch`, `pigeon_stretch`, `turkish_get_up`, `kettlebell_snatch`).
    - Resolved 25 surviving physical/visual defects across `equipment.ts`, `equipmentMachines.ts`, and `animations/{chest,back,shoulder,arm,leg,core,cardio,mobility}Anims.ts`, including solving `kettlebell_snatch`'s inner-thigh hike cleanly via a constant-angular-velocity ballistic arc (zero 50-frame IK flips) and fixing Round 3's `prone_ytwl_raises` bent-elbow Y spike.
    - Re-rendered and visually inspected all 25 Round 4 fixes (`r4_fix_01..07.png`).
    - HTTP-audited all non-Cloudflare reference URLs in `docs/workout-studio/verification-ledger-256.md`, replacing all 27 dead HTTP-404 URLs with verified live HTTP-200 URLs (81/81 live URLs returning HTTP 200).
    - Extended `tests/workoutDemoStudio.test.ts` to **15/15 tests** with permanent Round 4 systemic regression guards.
    - Full validation passing: `npm run qa:fast` (`194` unit test files / `3,561` tests), `npm run test:integration` (`157` passed / `1,050` tests), `npm run build:web` (`dist/`, `sw.js` `sha-673f1cb7d5f71b4b`), and live Playwright desktop+mobile WebGL check.
- In progress: None.
- Important modified files: `reboot/workout/studio3d/equipmentMachines.ts`, `reboot/workout/studio3d/equipmentProps.ts`, `reboot/workout/studio3d/equipment.ts`, `reboot/workout/studio3d/poseHelpers.ts`, `reboot/workout/studio3d/animations/{chest,back,shoulder,arm,leg,core,cardio,mobility}Anims.ts`, `reboot/workout/catalog/back.ts`, `tests/workoutDemoStudio.test.ts`, `docs/workout-studio/verification-ledger-256.md`, `.agent/execplans/workout-exhaustive-reference-refinement.md`.
- Last successful validation: `npm run qa:fast` (3,561 unit tests), `npm run test:integration` (1,050 tests), `npm run build:web`, live Playwright WebGL desktop+mobile check (0 errors).
- Current failures: None.
- Relevant quarantines: None.
- Blockers: None.
- Exact next action: None — campaign completed.
- Remaining definition of done: None — all criteria completed and verified.

## Progress

- [x] Round 1: Baseline 64-sheet audit, Forma 6.0 rig & equipment upgrades, 84 bespoke refinements, 12/12 unit tests (`8ad01898`).
- [x] Round 2: Independent 4-angle audit, 32 physical/camera/framing fixes, 13/13 unit tests (`8479bb3f`).
- [x] Round 3: Render & critically inspect all 64 8-column contact sheets (`r3_base_01..64.png`, 2,048 frames across all 4 angles and full cycles).
- [x] Round 3: Fix all 25 surviving clipping, floating-pad, posture, grip, trajectory, and band defects and visually re-verify all post-fix sheets (`r3_fix_01..07.png`, `r3_preacher_01.png`, `r3_pigeon_01.png`).
- [x] Round 3: Rebuild `docs/workout-studio/verification-ledger-256.md` with 256/256 individualized real-world-URL-backed records (0 boilerplate).
- [x] Round 3: Extend permanent regression guards in `tests/workoutDemoStudio.test.ts` (14/14 tests).
- [x] Round 4: Independently re-audit all 64 sheets + intermediate transition frames (`0.125/0.375/0.625/0.875`), fix 25 additional defects (`r4_fix_01..07.png`), replace all 27 HTTP-404 ledger URLs with verified HTTP-200 URLs, and extend regression guards to 15/15 unit tests.
- [x] Run full validation (`qa:fast`, `test:integration`, `build:web`, live desktop+mobile WebGL check).

## Surprises & Discoveries

- 2026-12-16 (Round 1) — Visual inspection exposed systemic overhead kettlebell crown orientation, seated machine shoulder-piercing struts, floating neutral-grip pull-up hands, missing T-bar V-grip/rack-pull pins/seal-row risers, backrest air gaps, and lateral cable tower camera occlusion.
- 2026-12-16 (Round 2) — Independent 4-angle audit caught landmine swivel detachment (`positionLandmineTo`), inclined treadmill underground rear-deck clip, Smith rail collision on `leaning_db_lateral_raise`, 12 wall/machine camera occlusions, and 15 headroom crops.
- 2026-12-16 (Round 3) — Fresh 8-column visual inspection of all 64 sheets uncovered 25 surviving visual/physical defects missed by prior passes: single-sided `-X` stanchions making `seated_leg_curl` pads appear floating in mid-air from `+X`, decline bench lower roller slicing shins across all 5 decline exercises, `bar_muscle_up` bar slicing torso/pelvis, `inverted_row`/`ring_row`/`ski_erg` frame/upright overlap, `incline_dumbbell_curl` backrest clipping, `preacher_curl` floating elbows, `nordic_hamstring_curl` missing ankle anchor, `kettlebell_swing` vertical floor drop instead of inner-thigh hike, `childs_pose_lat_stretch` frog-splayed knees, `ninety_ninety_hip_switch` pretzel leg crossing, `pigeon_stretch` arm-through-shin & splayed rear leg, `band_pull_apart`/`band_dislocate` stiff/close band paths, `prone_ytwl_raises` low mat-dragging arms, and 172 boilerplate rows in the verification ledger. All 25 defects and the ledger were fully resolved and permanently guarded by unit tests.

## Decision Log

- 2026-12-16 — Upgraded audit harness to 8-column contact sheets (`3/4 0.00/0.25/0.50/0.75`, `Side 0.00/0.50`, `Front 0.25`, `Rear 0.25`) so every exercise is verified across all 4 angles and full movement cycles in a single image.
- 2026-12-16 — Enforced programmatic zero-boilerplate validation in `generate-ledger-r3.ts` (requiring 256/256 unique individualized observations and 256/256 real `https://` reference URLs).

## Validation Ledger

- 2026-12-16 — `node .cursor/playwright-output/workout-audit/render-sheets.mjs --prefix r3_base` — PASS (256 exercises / 64 sheets / 2,048 WebGL frames, 0 errors; all 64 sheets visually inspected).
- 2026-12-16 — `node .cursor/playwright-output/workout-audit/render-sheets.mjs --ids ... --prefix r3_fix` (+ `r3_pigeon`, `r3_preacher`) — PASS (25 refined exercises visually re-verified across all 8 views).
- 2026-12-16 — `npx vitest run tests/workoutDemoStudio.test.ts --project unit` — PASS (14/14 tests).
- 2026-12-16 — `npm run qa:fast` — PASS (`tsc --noEmit`, `eslint . --max-warnings 0`, 194 unit test files / 3,560 tests, 5 release/parity guards).
- 2026-12-16 — `npm run test:integration` — PASS (157 test files / 1,050 tests, 1 env-gated skip).
- 2026-12-16 — `npm run build:web` — PASS (`dist/` exported, `sw.js` shell revision `sha-124f573d006e0e83` injected).
- 2026-12-16 — `node .cursor/playwright-output/workout-audit/live-webgl-check.mjs` — PASS (desktop `1280x800` & mobile `390x844`, `canvasCount: 1`, `nonEmptyCanvas: true`, 0 console/page errors).
- 2026-12-16 (Round 4) — `node .cursor/playwright-output/workout-audit/render-sheets.mjs --prefix r4_fix --ids ...` + `r4_mid_01..02.png` — PASS (25 refined exercises + 6 multi-stage intermediate transition sheets visually verified).
- 2026-12-16 (Round 4) — HTTP live-link audit on `docs/workout-studio/verification-ledger-256.md` — PASS (81/81 non-WAF URLs returned HTTP 200; 0 HTTP-404 dead links remaining).
- 2026-12-16 (Round 4) — `npx vitest run tests/workoutDemoStudio.test.ts --project unit` — PASS (15/15 tests).
- 2026-12-16 (Round 4) — `npm run qa:fast` — PASS (`tsc --noEmit`, `eslint . --max-warnings 0`, 194 unit test files / 3,561 tests, 5 release/parity guards).
- 2026-12-16 (Round 4) — `npm run test:integration` — PASS (157 passed, 1 skipped / 1,050 tests).
- 2026-12-16 (Round 4) — `npm run build:web` — PASS (`dist/` exported, `sw.js` `sha-673f1cb7d5f71b4b`).

## Changed Files / Areas

- `reboot/workout/studio3d/equipmentMachines.ts` — Dual-sided `buildLegExtMachine` pivot housings/lever arms/lap-pad stanchions; rebuilt `buildDeclineBench` knee/ankle roller spacing; extended `buildSkiErg` deck & forward tower offset (`z=0.80`).
- `reboot/workout/studio3d/equipmentProps.ts` & `reboot/workout/studio3d/equipment.ts` — Added lazy `NordicAnchorProp` (`buildNordicAnchor`, auto-reset in `hideAll()`).
- `reboot/workout/studio3d/poseHelpers.ts` — Synced `positionSkiErgCables` top pulley Z (`0.70`) and `makeDeclineBenchPose` ankle hooks (`z=0.62`).
- `reboot/workout/studio3d/animations/{chest,back,arm,leg,core,cardio,mobility}Anims.ts` & `reboot/workout/catalog/back.ts` — Resolved all 25 Round 3 visual/biomechanical defects.
- `tests/workoutDemoStudio.test.ts` — Added permanent 14th test block guarding all Round 3 systemic invariants and mobile portrait framing.
- `docs/workout-studio/verification-ledger-256.md` — 256/256 individualized, URL-backed verification ledger with zero boilerplate and full R1/R2/R3 record.
- `.agent/execplans/workout-exhaustive-reference-refinement.md` — Updated campaign ExecPlan.

## Recovery / Resume Instructions

Campaign complete. Re-run `npx vitest run tests/workoutDemoStudio.test.ts --project unit` and `npm run qa:fast` for regression checks.

## Outcomes & Retrospective

All 256 exercises were audited across three progressively stricter visual rounds (culminating in 64 8-column contact sheets = 2,048 WebGL frames across all 4 angles and full movement cycles). Every systemic collision, floating-pad, orientation, posture, band, and camera-occlusion defect discovered across Rounds 1–3 was fixed at its root cause, visually re-verified, documented in an individualized 256-row URL-cited verification ledger, and locked down by 14 permanent regression test suites. Unrelated features, SQLite schema, sync/backup, and mobile/PWA compatibility remain untouched.
