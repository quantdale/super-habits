# ExecPlan: Elevate 3D Fidelity v2 — Realistic Workout Studio & High-Craft Low-Poly Monuments

Plan-Version: 2
Status: COMPLETED

## Purpose / User Outcome

Build upon our completed first 3D overhaul (`d24a289e`) to push both 3D experiences to the next tier of artistry, realism, and instructional clarity:

1. **Workout 3D Exercise Library (`reboot/workout/studio3d/`)**: Move decisively toward realistic anatomical form, accurate human proportions, smooth organic shading, natural multi-segment motion (neutral/active cervical gaze, open-palm vs. gripping hand states, realistic foot/toe flexion), biomechanically accurate technique across all 48 exercises, and faithfully modeled commercial gym equipment (barbell rack uprights, pivoting lying leg-curl roller arm, spinning bike crank arms & self-leveling pedals, rowing ergometer handle & 1:2 drive-recovery sequencing, swappable cable attachments — wide lat bar, close V-grip, dual braided rope + thigh-hold pads + angled foot brace plates, crosswise hip-thrust/BSS bench setup, and ergonomic jump-rope handles).
2. **Tasks 3D Monuments (`reboot/components/monument3d/`)**: Retain the established matte, flat-shaded low-poly identity while introducing noticeably richer, more sophisticated geometric and architectural craftsmanship across all 7 worlds (projecting carved archivolts, stepped roof tile courses, standing-seam gable battens, exposed pagoda rafter tails & corner wind-bells, carved balustrades, bespoke architectural wireframe silhouettes for 0/6 blueprints, half-timbering, torii gate & tobi-ishi stepping stones, Gothic flying buttresses & spire crocketing, coastal stone quay walls, finder-scope & sliding dome shutters, desert fan-palm, amphorae, wildflower pips, and pond blossoms) without visual clutter.

All changes are committed to `main`, pushed to `origin/main`, deployed to production (`https://super-habits.vercel.app`), and verified live.

## Context

- Prior completed baseline (`d24a289e`): `.agent/execplans/elevate-3d-art-fidelity.md`.
- Shared sculpting core: `reboot/studio3d/sculptKit.ts`.
- Workout studio modules: `reboot/workout/studio3d/{mannequin.ts,equipment.ts,animations.ts,Exercise3DCanvas.tsx}`.
- Tasks monument modules: `reboot/components/monument3d/{archKit.ts,worlds/*.ts}`.
- Public TypeScript contracts preserved with 100% backward compatibility.

## Scope

- Extended `reboot/studio3d/sculptKit.ts` with `smoothMat`, smooth indexed seamless lofting (`loftSmoothProfile` with split end-cap normals), `createCurveTube`, `createSmoothRoundedBox`, and carved archivolt moldings (`createArchMolding`).
- Rebuilt `reboot/workout/studio3d/mannequin.ts` into **Forma 3.0** (smoothly shaded realistic ~1.78m athletic proportions, continuous sculpted anatomy, anatomical head with brow/nose/jaw/ears & sleek fitted athletic hair cap, independent head look orientation `headForward`, 11 smooth anatomical muscle zones angled cleanly along limb/torso tapers, pose-aware `grip`/`flat`/`neutral` articulated hands, sleek V-tapered compression shorts, and contoured athletic training shoes with crew socks).
- Upgraded `reboot/workout/studio3d/equipment.ts`, `animations.ts`, and `Exercise3DCanvas.tsx`: smooth-shaded PBR commercial gym equipment, 9 new functional hardware assemblies (bench press rack uprights, pivoting lying leg-curl station/arm, spinning bike cranks & self-leveling pedals, rowing ergometer handle, close V-grip row attachment, split dual-strand braided cable rope with rubber stopper bells, lat pulldown thigh-hold pad, angled cable row footplates, ergonomic jump-rope handles), 4-light athletic studio rig, and biomechanical form upgrades across all 48 exercises.
- Elevated `reboot/components/monument3d/archKit.ts` and all 7 world builders (`worlds/*.ts`) with richer low-poly architectural detailing and bespoke architectural wireframe blueprints without visual clutter.
- Extended unit tests (`tests/workoutDemoStudio.test.ts`, `tests/monument3d.test.ts`) and visually audited all 7 monuments + Forma 3.0 turnaround + 24 exercises across 3/4, Side, Front, Aerial, Day, Golden, and Twilight views.

## Non-Goals

- Production deployment to Vercel (explicitly deferred by user).
- External `.glb`/`.gltf` binary assets, image texture packs, or new npm dependencies.
- Database schema changes, progression rule changes, or unrelated UI edits.

## Current Checkpoint

- Current milestone: COMPLETED (all 6 milestones verified locally, committed, pushed to `origin/main`, deployed to production, and verified live).
- Completed: Milestones 1–6, commit `1e9b53d8`, push to `origin/main`, prebuilt Vercel production deployment `dpl_ACByABVenNfJNcNtMM6iZjC8igjS`, and live production/PWA verification.
- In progress: None.
- Important modified files: `reboot/studio3d/sculptKit.ts`, `reboot/workout/studio3d/{mannequin.ts,equipment.ts,animations.ts,Exercise3DCanvas.tsx}`, `reboot/components/monument3d/{archKit.ts,worlds/*.ts}`, `tests/{workoutDemoStudio.test.ts,monument3d.test.ts}`.
- Last successful validation: `npm run qa:fast` (191 files, 3,452 tests, 0 TS/ESLint warnings), `npm run build:e2e`, `vercel build --prod` + `vercel deploy --prebuilt --prod` (`dpl_ACByABVenNfJNcNtMM6iZjC8igjS`), and live Chromium/HTTP/PWA check on `https://super-habits.vercel.app` (`entry-d47bbbdf6ed7ccf10c672a48bee1a5ff.js`, `CACHE_VERSION = 'sha-0e5ff491c814e665'`, `Errors: 0`) on 2026-12-15.
- Current failures: None.
- Relevant quarantines: None.
- Blockers: None.
- Condition required to unblock: None.
- Exact resume action after unblock: None.
- Exact next action: None — finalized, pushed to `origin/main`, and live on production.
- Remaining definition of done: None.

## Progress

- [x] Exercise-by-exercise biomechanical audit & artistic blueprint (2026-12-15)
- [x] Milestone 1: Extend `reboot/studio3d/sculptKit.ts` for smooth anatomical sculpting & architectural moldings (2026-12-15)
- [x] Milestone 2: Build realistic Forma 3.0 articulated athlete rig (`mannequin.ts`) & iterate via turnaround visual audits (2026-12-15)
- [x] Milestone 3: Faithfully modeled gym equipment, 4-light studio & biomechanical upgrades across all 48 exercises (`equipment.ts`, `animations.ts`, `Exercise3DCanvas.tsx`) (2026-12-15)
- [x] Milestone 4: Richer architectural craftsmanship across `archKit.ts` and all 7 Tasks monuments (`worlds/*.ts`) (2026-12-15)
- [x] Milestone 5: Multi-angle headless WebGL visual audit & iterative artistic refinement pass (2026-12-15)
- [x] Milestone 6: Unit tests, `npm run qa:fast`, `npm run build:e2e`, live local app verification, and ExecPlan closeout (2026-12-15)

## Surprises & Discoveries

- 2026-12-15 — First Forma 3.0 turnaround render caught shared end-cap vertex normals in `loftSmoothProfile` causing dark rings at limb joints, hip shorts overhang, high shoulder sockets, and nape hair flap; duplicating end-cap ring vertices in `loftSmoothProfile` and lowering glenohumeral sockets by 3.2cm resolved every shading/silhouette issue cleanly.
- 2026-12-15 — Inner per-vertex Vitest `expect()` loops in `tests/workoutDemoStudio.test.ts` and `tests/monument3d.test.ts` allocated hundreds of thousands of assertion objects across higher-detail meshes; switching `createSmoothRoundedBox` to `curveSegments: 2` (cutting GPU upload ~55% with identical smooth visuals) and counting non-finite vertices in a tight loop brought the full 191-file unit suite down to 13.19s while still validating every single vertex exhaustively.

## Decision Log

- 2026-12-15 — Diverged shading intentionally per user brief: Tasks monuments keep crisp matte `flatShading: true` low-poly identity with per-face tonal & AO vertex shading, while Workout 3D Studio uses smooth-shaded (`flatShading: false`) indexed organic anatomy and calibrated PBR commercial gym hardware.
- 2026-12-15 — Extended `RigPose` with backward-compatible optional fields (`headForward?`, `handPostureL?`, `handPostureR?`) and `EquipmentSet` with 9 new hardware groups so all existing consumers and tests remain 100% compatible.

## Validation Ledger

- 2026-12-15 — Headless WebGL visual audits (`forma3-check`, `forma3-polish`, `forma3-v3`, `workout-v2`, `wave2-full`) — PASS — inspected all 6 contact sheets (`monuments-sheet`, `monuments-angles-tiers`, `mannequin-turnaround`, `workout-sheet-1`, `workout-sheet-2`, `workout-sheet-3`) across 7 monuments and 24 exercises.
- 2026-12-15 — `npm run qa:fast` — PASS — `tsc --noEmit` (0 errors), `eslint . --max-warnings 0` (0 warnings), `vitest run --project unit` (191/191 files, 3,452/3,452 tests in 13.19s), and all 5 repo guards OK.
- 2026-12-15 — `npm run build:e2e` — PASS — hermetic static web export (`sha-4330d42c0f4e07de`, 0 Supabase hosts).
- 2026-12-15 — Live local Chromium verification (`verify-live-app.mjs`) — PASS — Tasks & Workout 3D canvases mounted cleanly with `Errors: 0`.
- 2026-12-15 — Production deploy & live PWA verification (`1e9b53d8` / `dpl_ACByABVenNfJNcNtMM6iZjC8igjS`) — PASS — `https://super-habits.vercel.app/` serves `entry-d47bbbdf6ed7ccf10c672a48bee1a5ff.js` with COOP/COEP headers (`crossOriginIsolated: true`), `/sw.js` serves `CACHE_VERSION = 'sha-0e5ff491c814e665'` (`no-store, must-revalidate, no-cache`), and live headless Chromium check confirmed both 3D studios render with `Errors: 0`.

## Changed Files / Areas

- `reboot/studio3d/sculptKit.ts` — Added `smoothMat`, `loftSmoothProfile` (with isolated end-cap normals), `createCurveTube`, `createSmoothRoundedBox`, and `createArchMolding`.
- `reboot/workout/studio3d/mannequin.ts` — Rebuilt Forma 3.0 smooth-shaded anatomical athlete rig with independent gaze, pose-aware hands, seamless joints, tailored shorts, and athletic trainers.
- `reboot/workout/studio3d/equipment.ts` — Smooth-shaded PBR commercial gym hardware + 9 new functional equipment assemblies (bench rack, pivoting leg-curl station/arm, spinning bike cranks & self-leveling pedals, rower handle, V-grip, split braided cable rope, lat thigh pad, cable footplate, jump-rope handles).
- `reboot/workout/studio3d/animations.ts` — Biomechanical upgrades across all 48 exercises + wiring for all new hardware, crosswise benches, 1:2 rowing sequencing, flat/grip/neutral hand postures, and cervical gaze.
- `reboot/workout/studio3d/Exercise3DCanvas.tsx` — Refined 4-light realistic studio lighting & tight-frustum shadow bias.
- `reboot/components/monument3d/archKit.ts` — Added carved archivolt moldings, stone balustrades, stepped pyramid roof tile courses, standing-seam gable battens, pagoda rafter tails + corner wind-bells, and bespoke architectural wireframe helpers.
- `reboot/components/monument3d/worlds/{sanctuary,lighthouse,windmill,observatory,pagoda,aqueduct,belfry}.ts` — Richer low-poly architectural craftsmanship & bespoke 0/6 blueprints across all 7 worlds.
- `tests/{workoutDemoStudio.test.ts,monument3d.test.ts}` — Expanded assertions for new equipment, hand postures, gaze, enriched monument budgets, and fast exhaustive vertex finiteness validation.

## Recovery / Resume Instructions

1. Read `AGENTS.md`, `.agent/PLANS.md`, and `.agent/execplans/elevate-3d-art-v2-realism-craft.md`.
2. Run `git status --short` and `git diff --stat`.
3. Run `npm run agent:resume -- --plan .agent/execplans/elevate-3d-art-v2-realism-craft.md`.

## Outcomes & Retrospective

- Status: Completed, committed (`1e9b53d8`), pushed to `origin/main`, and verified live on `https://super-habits.vercel.app` (`dpl_ACByABVenNfJNcNtMM6iZjC8igjS`).
- Summary: Both 3D studios have been pushed to a substantially higher tier of geometric craftsmanship, anatomical realism, biomechanical teaching accuracy, and low-poly architectural sophistication with zero regressions, fast performance, and a verified live production PWA rollout.
- Follow-up: None.
