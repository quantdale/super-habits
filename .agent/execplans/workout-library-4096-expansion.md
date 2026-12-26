# ExecPlan: Workout Exercise Library Wave 2 Expansion (2,048 → 4,096 Exercises)

Plan-Version: 2
Status: COMPLETED

## Purpose / User Outcome

Double SuperHabits' live 3D workout exercise library from **2,048** to **4,096** genuinely distinct, researched, kinesiologically accurate exercises (+2,048 new exercises, exact $2^{12}$) in a brand-new isolated Git worktree and branch (`feat/workout-library-4096`) without modifying `main`, `feat/workout-library-2048`, or any of the 7 active `audit-2048/*` worktrees. Wave 2 delivers deep, authentic expansion across underrepresented physical disciplines — Yoga Asanas (168), Classical Pilates Mat (67), Martial Arts & Combat Conditioning (77 Boxing, 28 Muay Thai, 34 Wrestling/BJJ/Judo, Capoeira), Gymnastics & Street Workout Skill Trees, Hardstyle & Girevoy Kettlebells (267), Steel Mace & Indian Clubs (27+), Strongman & Olympic Complexes, Clinical Physical Therapy & Rehab (389: Thrower's Ten, McGill Big 3, ACL/TKE, Cervical/Elbow/Climber Pulley/Foot), Animal Flow (62) & FRC PAILs/RAILs, Expanded Sports Biomechanics (12+ sports), and Seated/Chair/Low-Impact Accessible Conditioning & Mobility (166) — powered by 4 brand-new dedicated 3D motion builder modules (`builders2/`).

## Context

- Base commit: `485211b6` (`Merge main (workout fixes and redesign) into the 2,048 library`, which combines the Quiet Interface workout UI, `LibraryPage.tsx` 24-item pagination, O(1) `exerciseLibrary.ts` search index, `tests/unit/exercise-names.test.ts`, and all 2,048 Wave 1 exercises).
- Isolated branch & worktree: `feat/workout-library-4096` at `D:/Documents/tryPython/_AgentWorktrees/superhabits/workout-library-4096`.
- Sibling worktrees left strictly untouched: `main` (`2b242aaf`), `feat/workout-library-2048` (`485211b6`), `redesign/quiet-interface` (`10741625`), and all 7 `audit-2048/*` worktrees.
- Engineering target rationale (4,096 vs. 10,000): 4,096 delivers maximum genuine real-world exercise variety without synthetic filler while keeping the web JS bundle at 12 MB, `exercises:check` at ~31s, Tier 1 `npm test` (491,520 IK frames) at ~3m20s, and `tsc --noEmit` at 16s.

## Scope

- Build 4 brand-new dedicated 3D biomechanical motion builders under `reboot/workout/studio3d/animations/builders2/` (103 postures total):
  - `yogaPilatesMotion.ts` (38 Yoga Asana & Classical Pilates Mat postures)
  - `combatMartialSportsMotion.ts` (22 Boxing, Muay Thai, Grappling, Capoeira & Sport postures)
  - `kettlebellStrongmanGymnasticsMotion.ts` (26 KB TGU/Arm-Bar/Windmill/Bent-Press/Bottoms-Up/Halo/Snatch, Mace 360/Flow, Club Mill, Strongman, Olympic, Gymnastics Skill postures)
  - `rehabPrimalAccessibleMotion.ts` (17 Animal Flow, Clinical PT/Rehab, Chair/Desk/Accessible & Restorative postures)
  - `index.ts` (unified `MotionBuilderSpec2` delegating cleanly to `builders2/` or read-only `builders/`)
- Author +2,048 genuinely distinct exercises across 8 disjoint packs under `reboot/workout/catalog/expanded2/`:
  - `chestExpanded2.ts` (+185 → 360 chest)
  - `backExpanded2.ts` (+230 → 472 back)
  - `shouldersExpanded2.ts` (+215 → 430 shoulders)
  - `armsExpanded2.ts` (+200 → 423 arms)
  - `legsExpanded2.ts` (+310 → 654 legs)
  - `coreExpanded2.ts` (+235 → 458 core)
  - `combatSportsExpanded2.ts` (+338 → 645 cardio)
  - `yogaPrimalRehabExpanded2.ts` (+335 → 654 mobility)
- Wire Wave 2 into `expandedAnimIds2.ts`, `exerciseTypes.ts`, `exerciseLibrary.ts`, `animations/expanded2/index.ts`, `animations/index.ts`, `biomechanicsSolver.ts`, and `repTiming.ts`.
- Guarantee zero duplicate IDs, animIds, canonical names, normalized names, or colliding aliases across all 4,096 exercises (`exercise-names.test.ts` + updated `exercise-library-quality.test.ts`).
- Verify `exercises:check` (0/4,096 clipping), `npm test`, `test:smoke`, `typecheck`, `lint:nocache`, `build:web`, `web:hygiene`, `validate:themes`, `openspec:validate`, `brand:inventory`, and live Playwright visual QA on the Quiet Interface `LibraryPage`.

## Non-Goals

- Do not touch `main`, `feat/workout-library-2048`, `redesign/quiet-interface`, or any `audit-2048/*` worktree.
- Do not modify existing `builders/*Motion.ts`, `equipmentProps.ts`, `equipment.ts`, `equipmentMaterials.ts`, or `LibraryPage.tsx`.
- Do not relax clipping or smoothness test tolerances.
- Do not merge `feat/workout-library-4096` into `main`.

## Current Checkpoint

- Current milestone: COMPLETED — All M1–M6 milestones and verification gates passed.
- Completed:
  - M1: Isolated worktree `feat/workout-library-4096` off `485211b6`, clean `npm ci`, baseline 2,048 inventory export, and multi-discipline exercise science research.
  - M2: Authored & pre-flight verified 4 dedicated Wave 2 3D motion builders (`builders2/`, 103 postures, 0 floor sinks, 0 jumps) and wired zero-conflict Wave 2 plumbing.
  - M3: Authored +2,048 genuinely distinct exercises across 8 parallel disjoint packs (`catalog/expanded2/*.ts`).
  - M4: Wired all 8 packs via `widenPack2()` (avoiding TS2590), replaced 11 cross-pack duplicates with distinct exercises, and removed 54 pre-existing baseline colliding aliases so `tests/unit/exercise-names.test.ts` passes 100% across all 4,096 exercises.
  - M5: Resolved all 155 initial clipping findings (2 systemic `builders2/` fixes + 17 motion-spec alignments + `npm run exercises:fix` for minor contact shifts) and 1 smoothness jump (`uneven_bar_band_offset_pull_up`), reaching **0 of 4,096 clipping** and **88/88 Tier 1 tests passing**.
  - M6: Passed `test:smoke` (6/6), `typecheck` (0 errors), `lint:nocache` (0 errors, 0 warnings), `build:web` (12 MB entry bundle, `sha-c9fef00681887048`), `web:hygiene`, `validate:themes`, `openspec:validate` (103/103), `brand:inventory`, and live Playwright visual QA across 6 diverse Wave 2 3D demos with 0 console/WebGL errors.
- In progress: None.
- Important modified files: `reboot/workout/expandedAnimIds2.ts`, `reboot/workout/catalog/expanded2/*`, `reboot/workout/studio3d/animations/builders2/*`, `reboot/workout/studio3d/animations/expanded2/index.ts`, `reboot/workout/studio3d/exerciseFits.ts`, `reboot/workout/{exerciseLibrary,exerciseTypes}.ts`, `reboot/workout/studio3d/{animations/index,biomechanicsSolver,repTiming}.ts`, `tests/unit/exercise-library-quality.test.ts`, plus minimal alias-collision cleanup in baseline `reboot/workout/catalog/{arms,back,legs,mobility}.ts` and `reboot/workout/catalog/expanded/*.ts`.
- Last successful validation: 2026-12-25 — `exercises:check` (0/4,096 clipping), `npm test` (88/88), `test:smoke` (6/6), `typecheck` (0 errors), `lint:nocache` (0 errors, 0 warnings), `build:web` (12 MB bundle), `web:hygiene` (PASS), live Playwright visual QA (0 console/page errors).
- Current failures: None.
- Relevant quarantines: None.
- Blockers: None.
- Condition required to unblock: None.
- Exact resume action after unblock: None.
- Exact next action: None.
- Remaining definition of done: None — all acceptance criteria met and committed on isolated branch `feat/workout-library-4096`.

## Progress

- [x] M1: Worktree setup (`feat/workout-library-4096` from `485211b6`), `npm ci`, 2,048 baseline export, and multi-discipline kinesiology research
- [x] M2: Author & pre-flight validate 4 new dedicated 3D motion builders (`builders2/`) + wire Wave 2 plumbing
- [x] M3: Author +2,048 distinct Wave 2 exercises across 8 disjoint packs (`catalog/expanded2/*.ts`) in parallel
- [x] M4: Cross-pack deduplication (IDs, names, and every alias for `exercise-names.test.ts`) + wire all 8 Wave 2 packs
- [x] M5: Zero-clipping & smoothness verification across all 4,096 exercises (`exercises:fix` + `exercises:check` + `npm test`)
- [x] M6: Full repo QA (`test:smoke`, `typecheck`, `lint:nocache`, `build:web`, `web:hygiene`), live Playwright visual QA on Quiet Interface `LibraryPage`, clean commits, ExecPlan completion

## Surprises & Discoveries

- 2026-12-25 — `485211b6` merged `main`'s `tests/unit/exercise-names.test.ts`, which asserts that every exercise's `name` AND every `alias` resolves uniquely back to that exact exercise. Baseline `485211b6` had 54 colliding duplicate aliases across legacy `catalog/` and Wave 1 `catalog/expanded/`. Removing strictly those 54 shadowed alias strings (while preserving 1–5 unique aliases per entry) resolved all 54 failures cleanly without changing any exercise ID, name, or animation.
- 2026-12-25 — Out of 2,048 exercises authored across 8 parallel subagents, only 1 duplicate ID, 2 duplicate names, and 15 cross-pack alias/concept overlaps occurred; replacing 11 overlapping core/legs/mobility specs with distinct exercises eliminated both exact and conceptual duplicates while maintaining the exact 4,096 count.

## Decision Log

- 2026-12-25 — Target **4,096 exercises** (exact 2× doubling to $2^{12}$, +2,048 new) rather than 10,000 — maximizes genuine discipline breadth without synthetic filler while keeping web bundle (12 MB) and CI latency (~3m20s Tier 1) fast and healthy.
- 2026-12-25 — Place all new motion builders in `reboot/workout/studio3d/animations/builders2/` and all new catalog packs in `reboot/workout/catalog/expanded2/` — leaves `builders/*Motion.ts`, `equipmentProps.ts`, `equipment.ts`, `equipmentMaterials.ts`, and `LibraryPage.tsx` completely untouched for clean integration with sibling `audit-2048/*` worktrees.
- 2026-12-25 — Use `widenPack2()` in `reboot/workout/catalog/expanded2/index.ts` to prevent TypeScript `TS2590` union complexity explosion across 8 large `as const` packs (`tsc --noEmit` completed in 16s).

## Validation Ledger

- 2026-12-25 — `npm run exercises:check` — PASS (`0 of 4096 exercises have clipping.`, 31s)
- 2026-12-25 — `npm test` (Tier 1) — PASS (`88 tests (18 files)` in 200.8s, including 491,520 IK smoothness/floor frames, `exercise-clipping.test.ts`, `exercise-names.test.ts`, `exercise-library-quality.test.ts`)
- 2026-12-25 — `npm run test:smoke` (Tier 2) — PASS (`6 tests (3 files)` in 1.0s)
- 2026-12-25 — `npm run typecheck` — PASS (0 errors, 16s)
- 2026-12-25 — `npm run lint:nocache` — PASS (0 errors, 0 warnings)
- 2026-12-25 — `npm run build:web` — PASS (`dist/` exported, `entry-*.js` 12 MB, shell revision `sha-c9fef00681887048`)
- 2026-12-25 — `npm run web:hygiene` — PASS (ports 8081 & 8082 free)
- 2026-12-25 — `npm run validate:themes`, `npm run openspec:validate` (103/103), `npm run brand:inventory` — ALL PASS
- 2026-12-25 — Live Playwright visual QA on `dist/` (`#workout` → `Exercise library` showing `4096 exercises in 3D`) — PASS (0 console/page/WebGL errors; inspected `Warrior II`, `Pilates Teaser I`, `Muay Thai Lead-Leg Teep`, `Steel Mace 360 Upper-Back Pullover`, `Animal Flow Side Kickthrough`, and `Banded Terminal Knee Extension`)

## Changed Files / Areas

### Brand-New Wave 2 Files (Zero Conflict Risk)

- `reboot/workout/expandedAnimIds2.ts`
- `reboot/workout/catalog/expanded2/{types,index,chestExpanded2,backExpanded2,shouldersExpanded2,armsExpanded2,legsExpanded2,coreExpanded2,combatSportsExpanded2,yogaPrimalRehabExpanded2}.ts`
- `reboot/workout/studio3d/animations/builders2/{index,yogaPilatesMotion,combatMartialSportsMotion,kettlebellStrongmanGymnasticsMotion,rehabPrimalAccessibleMotion}.ts`
- `reboot/workout/studio3d/animations/expanded2/index.ts`
- `.agent/execplans/workout-library-4096-expansion.md`

### Shared Infrastructure Files Touched (Coordinate on Future Merge)

- **Additive 2–7 line Wave 2 wiring hooks:** `reboot/workout/exerciseTypes.ts`, `reboot/workout/exerciseLibrary.ts`, `reboot/workout/studio3d/animations/index.ts`, `reboot/workout/studio3d/biomechanicsSolver.ts`, `reboot/workout/studio3d/repTiming.ts`.
- **Generated contact fits:** `reboot/workout/studio3d/exerciseFits.ts` (+605 lines generated by `npm run exercises:fix`; if merging alongside `audit-2048/*` animation edits, regenerate cleanly via `npm run exercises:fix`).
- **Baseline alias deduplication (54 shadowed alias strings removed so `exercise-names.test.ts` passes):** `reboot/workout/catalog/{arms,back,legs,mobility}.ts` and `reboot/workout/catalog/expanded/{arms,cardioSports,chest,core,legs,mobilityRecovery,shoulders}Expanded.ts`.
- **Quality test updated for 4,096:** `tests/unit/exercise-library-quality.test.ts`.
- **Explicitly untouched (0 overlap with `audit-2048/*` or UI work):** `reboot/workout/studio3d/animations/builders/*Motion.ts`, `equipment.ts`, `equipmentProps.ts`, `equipmentMaterials.ts`, `LibraryPage.tsx`, `workoutModel.ts`, and all SQLite/sync/app files.

## Recovery / Resume Instructions

1. Campaign is complete on branch `feat/workout-library-4096` in `D:/Documents/tryPython/_AgentWorktrees/superhabits/workout-library-4096`.
2. When ready to integrate after `audit-2048/*` finishes, rebase/merge onto `feat/workout-library-2048` (or `main`), re-run `npm run exercises:fix` to regenerate `exerciseFits.ts`, and verify `npm test && npm run build:web`.

## Outcomes & Retrospective

- Status: Completed.
- Summary: Expanded SuperHabits' 3D workout library cleanly from 2,048 to **4,096** exercises (+2,048 new) across 103 new biomechanical 3D postures in `builders2/` with 0/4,096 clipping, 0 smoothness jumps, 0 alias collisions, 88/88 Tier 1 tests, 6/6 Tier 2 smoke tests, 0 TS/ESLint issues, a 12 MB production web bundle, and verified live 3D rendering in Playwright.
- Follow-up: User may merge `feat/workout-library-4096` once sibling `audit-2048/*` branches complete.
