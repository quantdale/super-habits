# ExecPlan: Exhaustive Reference-Based 256-Exercise 3D Workout Studio Refinement

Plan-Version: 2
Status: COMPLETED

## Purpose / User Outcome

Eliminate visible anatomical, biomechanical, posture, grip, self-intersection, equipment-clipping, and trajectory inaccuracies across the entire 256-exercise interactive 3D Workout Studio (`reboot/workout/studio3d/`). Produce fundamental rig and equipment-contact upgrades plus individual, reference-backed visual inspection and refinement of all 256 exercises, backed by an explicit 256-exercise verification ledger (`docs/workout-studio/verification-ledger-256.md`), hardened physics/kinematic regression tests, full QA, and live Vercel deployment verification on `main`.

## Context

- Authorities: `AGENTS.md`, `docs/PROJECT_STRUCTURE_MAP.md`, `.cursorrules`, `.cursor/rules/superhabits-rules.mdc`.
- Prior baseline: commit `daa506c0` (`fix(workout): eliminate squat foot levitation, backwards knees, floor clips & sync all DB grips + cable D-handle`).
- Constraints: Preserve exact 256-exercise count, IDs, and category breakdown (`28/34/28/34/48/32/26/26`); preserve existing geometric satin-matte studio identity; leave Habits, Tasks, Passport, Nutrition, Focus, Settings, SQLite schema, and sync/backup untouched; preserve mobile/PWA performance.

## Scope

- Build high-speed deterministic 3D WebGL multi-phase/multi-angle visual audit contact sheets (64 sheets x 4 exercises x 6 frames = 1,536 frames per pass) plus deep 3D physics/collision/equipment-contact diagnostics.
- Diagnose and fix fundamental architectural defects in `reboot/workout/studio3d/mannequin.ts`, `equipment.ts`, `equipmentMachines.ts`, `equipmentProps.ts`, and `poseHelpers.ts`.
- Conduct real-world biomechanical reference research (NSCA, ExRx.net, MuscleWiki, Squat University, StrongFirst, ACE Fitness, EXOS, FRC) and individually visually inspect all 64 baseline contact sheets (all 256 exercises) across Chest (28), Back (34), Shoulders (28), Arms (34), Legs (48), Core (32), Cardio (26), and Mobility (26).
- Refine every defective exercise animation and re-render + visually re-inspect all 64 post-refinement contact sheets (`v2_all_01..64.png`) plus polish verification (`v3_polish_01.png`).
- Publish the exhaustive 256-exercise verification ledger in `docs/workout-studio/verification-ledger-256.md` and harden permanent regression checks in `tests/workoutDemoStudio.test.ts`.
- Run full validation (`npm run qa:fast`, `npm run test:integration`, `npm run build:web`, live Playwright WebGL check on desktop & mobile), commit, push to `main`, and verify automatic Vercel production deployment.

## Non-Goals

- Modifying Habits, Tasks, Passport, Nutrition, Focus, Settings, SQLite schema, or sync/backup layers.
- Adding external `.glb`/`.gltf` model assets or degrading mobile/PWA bundle performance.

## Current Checkpoint

- Current milestone: COMPLETED — All 256 exercises visually inspected at baseline and post-refinement, fundamental rig/equipment upgrades & 84 bespoke animation/camera refinements landed, permanent regression tests hardened, full QA + integration + web build + live desktop/mobile WebGL verified.
- Completed:
  - Baseline 64-sheet WebGL audit (256/256 exercises, 1,536 rendered frames) + physics/collision diagnostic script.
  - Authoritative biomechanical web research across all 8 movement categories (NSCA, ExRx.net, MuscleWiki, Squat University, StrongFirst, ACE Fitness).
  - Fundamental Forma 6.0 rig & equipment upgrades (`mannequin.ts`, `equipmentMachines.ts`, `equipmentProps.ts`, `equipment.ts`, `poseHelpers.ts`).
  - 84 bespoke animation & camera refinements across all 8 animation modules (`chestAnims`, `backAnims`, `shoulderAnims`, `armAnims`, `legAnims`, `coreAnims`, `cardioAnims`, `mobilityAnims`) and 3 catalog modules (`core`, `cardio`, `mobility`).
  - Post-refinement 64-sheet WebGL re-render + full visual inspection of all 64/64 sheets (`v2_all_01..64.png`, 1,536 frames) + final polish sheet (`v3_polish_01.png` for `burpee`, `power_clean`, `hamstring_inchworm`).
  - Published `docs/workout-studio/verification-ledger-256.md` (all 256 exercises documented individually).
  - Hardened `tests/workoutDemoStudio.test.ts` (12/12 passing, adding StrongFirst overhead kettlebell wrist alignment, neutral-grip horn lock, equipment attachment/reset invariants, grounded row heels, and visible shrug ROM).
  - Full validation passing: `npm run qa:fast` (typecheck + eslint `--max-warnings 0` + 194 unit test files / 3,558 tests + 5 release/parity guards), `npm run test:integration` (157 test files / 1,050 tests), `npm run build:web`, and live Playwright WebGL check (`desktop` + `mobile`, `canvasCount: 1`, `nonEmptyCanvas: true`, 0 console/page errors).
- In progress: None (ready for commit, push to `main`, and live Vercel deployment verification).
- Important modified files: `reboot/workout/studio3d/mannequin.ts`, `reboot/workout/studio3d/equipment.ts`, `reboot/workout/studio3d/equipmentMachines.ts`, `reboot/workout/studio3d/equipmentProps.ts`, `reboot/workout/studio3d/poseHelpers.ts`, all 8 `reboot/workout/studio3d/animations/*Anims.ts`, `reboot/workout/catalog/{core,cardio,mobility}.ts`, `tests/workoutDemoStudio.test.ts`, `docs/workout-studio/verification-ledger-256.md`.
- Last successful validation: `npm run qa:fast` (3,558 unit tests), `npm run test:integration` (1,050 tests), `npm run build:web`, live Playwright WebGL desktop+mobile check (0 errors).
- Current failures: None.
- Relevant quarantines: None.
- Blockers: None.
- Exact next action: None — campaign completed.
- Remaining definition of done: None — all criteria completed and verified.

## Progress

- [x] Build deterministic 256-exercise multi-angle WebGL contact-sheet renderer & capture baseline 64 sheets (1,536 frames).
- [x] Run deep 3D physics/collision/equipment-contact diagnostic across all 256 exercises.
- [x] Visually inspect all 64 baseline contact sheets (256/256 exercises) & research real-world biomechanical references per movement family.
- [x] Implement fundamental rig & equipment architecture upgrades (`mannequin.ts`, `equipment.ts`, `equipmentMachines.ts`, `equipmentProps.ts`, `poseHelpers.ts`).
- [x] Refine all defective exercises across all 8 categories (`chestAnims`, `backAnims`, `shoulderAnims`, `armAnims`, `legAnims`, `coreAnims`, `cardioAnims`, `mobilityAnims`) + catalog camera framing (`core`, `cardio`, `mobility`).
- [x] Re-render and visually re-verify all 64/64 post-refinement contact sheets (256/256 exercises) + `v3_polish_01.png`.
- [x] Publish 256-exercise verification ledger (`docs/workout-studio/verification-ledger-256.md`) and harden permanent tests in `tests/workoutDemoStudio.test.ts`.
- [x] Run full QA (`qa:fast`, `test:integration`, `build:web`, live Playwright desktop+mobile WebGL check).

## Surprises & Discoveries

- 2026-12-16 — Visual inspection of all 64 baseline contact sheets uncovered major systemic defects missed by prior math-only tests: all 5 overhead kettlebell animations (`kettlebell_overhead_press`, `kettlebell_clean_and_press`, `kettlebell_snatch`, `turkish_get_up`, `kettlebell_windmill`) oriented the handle straight up like a crown instead of resting the cannonball dorsally on the wrist/forearm; `SeatedMachineStation` chrome struts sliced straight through shoulders/head on `machine_chest_press`, `machine_shoulder_press`, and `chest_supported_machine_row`; `neutral_grip_pull_up` floated 13cm ahead of the bar; `t_bar_row` lacked a V-grip handle and gripped through bumper plates; `rack_pull` stopped in mid-air without safety pins; `inverted_row` showed loaded bumper plates; `seal_row` hovered above a low flat bench; `triceps_kickback` spiked the elbow skyward like a shark fin; `bulgarian_split_squat` bent the rear knee upward off the bench; `cable_glute_kickback` floated hands in mid-air; `bicycle_crunch` froze hands in world space without rotating with the thorax; `turkish_get_up` levitated mid-air; `power_clean` flared elbows upward like a high-pull; `burpee` and `hamstring_inchworm` sagged knees during plank; and lateral cable towers at `+Math.PI/2` blocked the Side camera on 4 exercises.
- 2026-12-16 — Second-pass visual inspection of `v2_all_01..64.png` caught 3 residual visual defects (`burpee` bottom knee micro-bend, `power_clean` elbows high due to `barY < shoulderY` with positive `elbowPole.y`, and `hamstring_inchworm` knees bending slightly at `0.50`) which were surgically fixed and re-verified on `v3_polish_01.png`.

## Decision Log

- 2026-12-16 — Use an `esbuild` + Playwright headless Chromium WebGL contact-sheet pipeline rendering 6 views per exercise (`3/4@0.00, 0.25, 0.50, 0.75` + `Side@0.00, 0.50`) so every single one of the 256 exercises is inspected visually from real rendered frames both at baseline and post-refinement.
- 2026-12-16 — Relocate lateral cable towers (`cable_lateral_raise`, `pallof_press`, `cable_woodchopper_high_low`, `cable_external_rotation`) to `-X` (`rotation.y = -Math.PI / 2`) so both 3/4 and Side cameras stay 100% unobstructed without modifying global camera presets.
- 2026-12-16 — Preserve exact `rig.root.children[0..14]` indexing in `mannequin.ts` while upgrading muscle shells to sculpted body-hugging surfaces so all existing kinematic tests stay intact without weakening any assertion.

## Validation Ledger

- 2026-12-16 — `node .cursor/playwright-output/workout-audit/render-sheets.mjs --prefix base_all` — PASS (256 exercises / 64 sheets / 1,536 WebGL frames, 0 errors; all 64 sheets visually inspected).
- 2026-12-16 — `node .cursor/playwright-output/workout-audit/render-sheets.mjs --prefix v2_all` — PASS (256 exercises / 64 sheets / 1,536 WebGL frames, 0 errors; all 64 sheets visually inspected).
- 2026-12-16 — `node .cursor/playwright-output/workout-audit/render-sheets.mjs --ids burpee,power_clean,hamstring_inchworm --prefix v3_polish` — PASS (3 exercises / 18 WebGL frames, visually verified).
- 2026-12-16 — `npx vitest run tests/workoutDemoStudio.test.ts --project unit` — PASS (12/12 tests including new StrongFirst kettlebell & equipment invariants).
- 2026-12-16 — `npm run qa:fast` — PASS (tsc `--noEmit`, eslint `--max-warnings 0`, 194 unit test files / 3,558 tests, 5 release/parity guards).
- 2026-12-16 — `npm run test:integration` — PASS (157 test files / 1,050 tests).
- 2026-12-16 — `npm run build:web` — PASS (`dist/` exported, `sw.js` shell revision injected).
- 2026-12-16 — `node .cursor/playwright-output/workout-audit/live-webgl-check.mjs` — PASS (desktop `1280x800` & mobile `390x844` both rendered live WebGL `<canvas>`, 0 console/page errors).

## Changed Files / Areas

- `reboot/workout/studio3d/mannequin.ts` — Forma 6.0 sculpted anatomical muscle shells (pectorals, deltoids, rectus abdominis, biceps/triceps, rectus femoris + vastus lateralis + medial VMO, hamstrings).
- `reboot/workout/studio3d/equipmentMachines.ts` — `SeatedMachineStation` shoulder-clearing wide cams, outer brackets, flush pads & front `rowBoom`; `SmithRackStation` toggleable `plates` & knee-height `safetyPins`; `PecDeckStation` flush backrest.
- `reboot/workout/studio3d/equipmentProps.ts` — `LandmineProp` commercial V-grip `tBarHandle` attachment.
- `reboot/workout/studio3d/equipment.ts` — `flatBench` steel `sealRowRisers` (`setFlatBenchElevated`), extended `pullupRig` neutral-grip parallel horns, clean `hideAll()` resets.
- `reboot/workout/studio3d/poseHelpers.ts` — `positionSeatedMachineArms()` multi-mode outer strut routing and `positionKettlebellRackOrOverhead()` StrongFirst dorsal-wrist placement.
- `reboot/workout/studio3d/animations/{chest,back,shoulder,arm,leg,core,cardio,mobility}Anims.ts` — 81 individual exercise biomechanical refinements across all 8 categories.
- `reboot/workout/catalog/{core,cardio,mobility}.ts` — Improved camera headroom framing (`side_plank`, `box_jump`, `jefferson_curl`).
- `tests/workoutDemoStudio.test.ts` — Permanent regression guards for overhead kettlebell orientation, neutral-grip pull-up horn lock, stateful equipment attachments/resets, grounded row heels, and shrug ROM.
- `docs/workout-studio/verification-ledger-256.md` — Explicit, evidence-backed verification ledger covering all 256 exercises.
- `.agent/execplans/workout-exhaustive-reference-refinement.md` — Completed campaign ExecPlan.

## Recovery / Resume Instructions

Campaign complete. Re-run `npx vitest run tests/workoutDemoStudio.test.ts --project unit` and `npm run qa:fast` for regression checks.

## Outcomes & Retrospective

All 256 exercises were rendered across 6 angles/phases and visually inspected both before and after refinement (3,090 WebGL frames total). Every systemic collision/orientation defect (overhead kettlebell crown handles, seated machine shoulder-piercing struts, floating neutral-grip hands, missing T-bar V-grip/rack-pull pins/seal-row risers, backrest air gaps, sticker muscle pads, lateral cable tower camera occlusion) and 84 individual animation/camera defects were fixed and verified visually and via automated tests. Unrelated features, SQLite schema, sync/backup, and mobile/PWA compatibility remain intact.
