# ExecPlan: Elevate Interactive 3D Artistic Quality & Geometric Fidelity

Plan-Version: 2
Status: COMPLETED

## Purpose / User Outcome

Significantly elevate the artistic quality and geometric fidelity of SuperHabits' interactive 3D models — specifically the 7 daily Tasks monuments (`reboot/components/monument3d/`) and the Workout 3D exercise studio (`reboot/workout/studio3d/`) — while preserving the matte, flat-shaded low-poly artistic identity, existing physical footprint, progression mechanics, interactions, camera controls, RAF pause/resume lifecycle, and biomechanical exercise accuracy.

## Context

- Mounted V2 Living Sanctuary shell (`reboot/`) renders two Three.js (`three@^0.187.0`) WebGL scenes on web with clean native fallbacks:
  - Tasks Monuments: `reboot/components/LivingTaskMonument.tsx` → `Monument3DCanvas.tsx` → `builders.ts` + `cameraPresets.ts`.
  - Workout Exercise Studio: `reboot/workout/ExerciseDemoStage.tsx` → `Exercise3DCanvas.tsx` → `mannequin.ts` + `animations.ts` + `cameraAngles.ts` + `exerciseLibrary.ts`.
- Baseline visual audit exposed concrete artistic & geometric defects (Forma floating head/neck gap, boxy stick-on muscle slabs, plain-box gym props, identical 7-sided cylinder monument islands, fake box-lintel arches, flat pyramid roofs, harsh clipped white beam cones, white-hot point light blowouts, and roof color clashes).

## Scope

- Shared pure-Three.js procedural low-poly sculpting engine (`reboot/studio3d/sculptKit.ts`).
- Re-sculpted Workout mannequin Forma 2.0 (`reboot/workout/studio3d/mannequin.ts`), dedicated high-craft gym equipment & architectural studio stage (`reboot/workout/studio3d/equipment.ts` re-exported from `animations.ts`), and studio lighting/cyclorama polish (`Exercise3DCanvas.tsx`).
- Architectural low-poly kit (`reboot/components/monument3d/archKit.ts`), 7 handcrafted daily world builders (`reboot/components/monument3d/worlds/*.ts` wired through `builders.ts`), and sky-dome/shadow/lighting polish (`Monument3DCanvas.tsx`).
- Comprehensive unit test coverage (`tests/monument3d.test.ts`, `tests/workoutDemoStudio.test.ts`), static QA gates, hermetic web export, and live headless Chromium WebGL visual verification.

## Non-Goals

- Photorealistic textures, PBR image maps, external `.glb`/`.gltf` assets, or new npm dependencies.
- Changing Tasks progression rules (6 tiers, thresholds 3/5/6, sky lanterns 7+), Workout exercise catalog mechanics, database schema, or non-3D screens.
- Adding `data-testid` or weakening existing test assertions.

## Current Checkpoint

- Current milestone: All milestones complete (Milestones 1–6 verified and closed).
- Completed: Shared procedural sculpting engine (`sculptKit.ts`), Forma 2.0 anatomical mannequin (`mannequin.ts`), architectural studio podium + all 15 sculpted gym props (`equipment.ts`, `animations.ts`, `Exercise3DCanvas.tsx`), architectural monument kit (`archKit.ts`), all 7 handcrafted Tasks monuments (`worlds/*.ts`, `builders.ts`, `Monument3DCanvas.tsx`), 3 iterative headless WebGL visual audit passes (baseline → v2 → v3/final), unit tests (`tests/monument3d.test.ts` + extended `tests/workoutDemoStudio.test.ts`), `npm run qa:fast` (3,451 unit tests + typecheck + eslint 0 warnings + guards), `npm run build:e2e`, and live-app Chromium WebGL verification.
- In progress: None.
- Important modified files: `reboot/studio3d/sculptKit.ts`, `reboot/workout/studio3d/mannequin.ts`, `reboot/workout/studio3d/equipment.ts`, `reboot/workout/studio3d/animations.ts`, `reboot/workout/studio3d/Exercise3DCanvas.tsx`, `reboot/components/monument3d/archKit.ts`, `reboot/components/monument3d/builders.ts`, `reboot/components/monument3d/Monument3DCanvas.tsx`, `reboot/components/monument3d/worlds/{sanctuary,lighthouse,windmill,observatory,pagoda,aqueduct,belfry}.ts`, `tests/monument3d.test.ts`, `tests/workoutDemoStudio.test.ts`.
- Last successful validation: `npm run qa:fast` PASS (191 files / 3,451 tests, typecheck + eslint 0 warnings + all 5 guards), `npm run build:e2e` PASS, live-app Chromium WebGL check PASS (0 console/page errors) on 2026-12-15.
- Current failures: None.
- Relevant quarantines: None.
- Blockers: None.
- Condition required to unblock: None.
- Exact resume action after unblock: None.
- Exact next action: None — task complete.
- Remaining definition of done: Complete — all milestones, visual audits, unit tests, static gates, and live web build verification passed.

## Progress

- [x] Baseline code mapping, unit test check, and headless WebGL baseline visual audit (2026-12-15)
- [x] Milestone 1: Shared procedural low-poly sculpting engine (`reboot/studio3d/sculptKit.ts`) (2026-12-15)
- [x] Milestone 2: Forma 2.0 anatomical low-poly mannequin (`reboot/workout/studio3d/mannequin.ts`) (2026-12-15)
- [x] Milestone 3: High-craft workout studio stage, 15 gym props, and lighting (`equipment.ts`, `animations.ts`, `Exercise3DCanvas.tsx`) (2026-12-15)
- [x] Milestone 4: Architectural kit & 7 handcrafted Tasks monuments (`archKit.ts`, `worlds/*.ts`, `builders.ts`, `Monument3DCanvas.tsx`) (2026-12-15)
- [x] Milestone 5: Visual art-direction audit & iterative refinement pass across all worlds and exercises (2026-12-15)
- [x] Milestone 6: Unit tests, `npm run qa:fast`, `npm run build:e2e`, live app verification, and ExecPlan closeout (2026-12-15)

## Surprises & Discoveries

- 2026-12-15 — Baseline visual audit exposed a visible neck/head detachment gap on Forma and harsh white `PointLight` blowouts (`intensity = 2.4+`) on Monument walls; both resolved by continuous trapezius-collar neck anchoring and calibrated `PointLight` decay/intensity (`0.95–1.35`).
- 2026-12-15 — Visual inspection of Forma v2 caught an inverted visor rotation (`rotateX(-Math.PI/2)` placed the brow visor on `-Z`), an exposed shoulder cap edge, and shorts hip overhang; fixed and re-verified in turnaround renders.
- 2026-12-15 — Visual inspection of Monument v2/v3 caught Sanctuary hip-ridge curve alignment, Belfry spire top framing, Sanctuary tier-3 pre-roof sun-ray protrusion, and `tones[2]` green roof overrides on cottages; all refined and visually verified across iso/front/side/aerial/day/golden/twilight renders.

## Decision Log

- 2026-12-15 — Keep all 3D geometry 100% procedural in pure Three.js (`flatShading: true`, deterministic per-face vertex-color AO/warmth modulation, custom `loftProfile` / `ExtrudeGeometry` / `LatheGeometry`) — Zero external binary assets, tiny bundle footprint, instant load, crisp matte low-poly identity.
- 2026-12-15 — Decompose monuments into `archKit.ts` + `worlds/*.ts` and workout equipment into `equipment.ts` while preserving every existing export in `builders.ts`, `mannequin.ts`, and `animations.ts` — Clean maintainability with zero breaking changes.
- 2026-12-15 — Harmonize `pieceTones` to refined mineral pigments applied to architectural inlays, shutters, banners, pennants, boat hulls, and keystones rather than clashing full-roof overrides — Preserves priority personalization while keeping every world cohesive.
- 2026-12-15 — Implement soft additive volumetric beams via vertex-color falloff (`createVolumetricBeam`) — Eliminates harsh clipped polygons across WebGL drivers with zero fragile custom shaders.

## Validation Ledger

- 2026-12-15 — `npx vitest run tests/monument3d.test.ts tests/workoutDemoStudio.test.ts tests/rebootEvidenceFixes.test.ts` — PASS — 3 files, 25/25 tests passed.
- 2026-12-15 — `npm run qa:fast` — PASS — `tsc --noEmit` (0 errors), `eslint . --max-warnings 0` (0 warnings), `vitest run --project unit` (191 files / 3,451 tests passed), all 5 repo guards OK.
- 2026-12-15 — `npm run build:e2e` — PASS — hermetic static web export to `dist/` (0 Supabase hosts).
- 2026-12-15 — Headless Chromium WebGL visual audits (`baseline`, `forma-v2`, `forma-v21`, `workout-v2`, `v2-full`, `v3-polished`, `final`) and live built-app verification (`verify-live-app.mjs`) — PASS — 0 console/page errors; all 7 worlds, multi-angle/lighting/tier states, Forma turnaround, and 15 gym props visually verified.

## Changed Files / Areas

- `reboot/studio3d/sculptKit.ts` — Shared procedural low-poly sculpting engine (per-face vertex AO/shading, watertight displacement, `loftProfile`, beveled boxes, pierced arches, soft volumetric beams, gradient sky dome).
- `reboot/workout/studio3d/mannequin.ts` — Forma 2.0 organically lofted athletic mannequin with connected neck/trapezius, sculpted head + flush wrap visor, flush anatomical muscle shells, gripping hands, tailored shorts, and multi-part trainers.
- `reboot/workout/studio3d/equipment.ts` — Multi-tiered architectural studio podium + all 15 sculpted gym equipment models.
- `reboot/workout/studio3d/animations.ts` — Re-exports `buildStudioEquipment` / `EquipmentSet` from `equipment.ts` and aligns cable pulley/stack endpoints.
- `reboot/workout/studio3d/Exercise3DCanvas.tsx` — Studio cyclorama gradient dome, crisp 3-point lighting + `normalBias` shadows, clean disposal.
- `reboot/components/monument3d/archKit.ts` — Architectural low-poly sculpting toolkit (stratified islands, fluted columns, pierced arches, cheek-wall stairs, mullioned windows, tiled pyramid/gabled/swept-pagoda roofs, sculpted trees, flat-bottomed clouds, ornate sky lanterns).
- `reboot/components/monument3d/worlds/{sanctuary,lighthouse,windmill,observatory,pagoda,aqueduct,belfry}.ts` — Handcrafted high-detail procedural 3D builders for all 7 daily Tasks worlds.
- `reboot/components/monument3d/builders.ts` — Clean facade routing to the 7 modular world builders while preserving exact public exports.
- `reboot/components/monument3d/Monument3DCanvas.tsx` — Synced atmospheric sky-gradient dome, balanced 3-point + bounce lighting, crisp shadows, clean disposal.
- `tests/monument3d.test.ts` & `tests/workoutDemoStudio.test.ts` — Geometry health, finite vertex, compact footprint, tier/tone, IK joint continuity, and muscle zone tests.

## Recovery / Resume Instructions

1. Task is complete; all changes are in the local working tree and validated.

## Outcomes & Retrospective

- Status: Completed.
- Summary: Elevated SuperHabits' interactive 3D Tasks monuments (all 7 daily worlds) and Workout 3D Form Studio (Forma mannequin + architectural stage + all 15 gym props) from primitive box/cylinder assemblies into sculpted, matte low-poly architectural and anatomical miniatures while preserving every progression mechanic, interaction, camera preset, RAF lifecycle optimization, and biomechanical accuracy invariant.
- Follow-up: None required.
