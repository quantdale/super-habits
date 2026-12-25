# ExecPlan: Workout Exercise Library Wave 3 Expansion (4,096 → 8,192 Exercises)

Plan-Version: 2
Status: COMPLETED

## Purpose / User Outcome

Double SuperHabits' live 3D workout exercise library from **4,096** to **8,192** genuinely distinct, researched, kinesiologically accurate exercises (+4,096 new exercises, exact $2^{13}$) in a brand-new isolated Git worktree and branch (`feat/workout-library-8192` off `75da8d63`) without modifying `main`, `feat/workout-library-2048`, `feat/workout-library-4096`, or any of the 7 `audit-2048/*` worktrees. Wave 3 utilized 20 parallel non-Hydrogen subagents (`Model: 'inherit'` — 4 dedicated 3D motion-builder subagents + 16 disjoint domain-catalog subagents) to cover 16 genuinely untapped physical disciplines: Barre/Ballet Conditioning & Floor-Barre (126), Tai Chi (118) & Qigong (97) & Feldenkrais Somatic Arts, Pilates Props & Simulated Reformer/Magic Circle/Overball (222 Pilates total), Suspension Strap (TRX) Complete System (166), Swiss Ball (75) & Floor-Slider Systems (87), Track & Field Athletics (Sprints/Hurdles/Jumps/Throws), 20+ Court/Racquet/Field/Ice/Aquatic/Winter Sport Dryland Systems (622 Sport Drills total), Traditional Martial Arts Kihon/Combos/Judo Uchikomi (60)/Chain-Wrestling (87), Yin (86)/Ashtanga (68)/Prenatal/Prop-Assisted Yoga (418 Yoga total), Otago Fall-Prevention (54)/Postpartum (71)/Schroth (41)/LSVT-BIG (35) Neurological Rehab, Powerlifting Matrix, Armlifting/Grip Sport (29), Tactical Athlete (ACFT/Ruck), and Occupational/Travel Micro-Breaks.

## Context

- Base commit: `75da8d63` (`feat/workout-library-4096`, 4,096 verified zero-clipping 3D exercises).
- Isolated branch & worktree: `feat/workout-library-8192` at `D:/Documents/tryPython/_AgentWorktrees/superhabits/workout-library-8192`.
- Sibling worktrees left strictly untouched: `main` (`2b242aaf`), `feat/workout-library-2048` (`485211b6`), `feat/workout-library-4096` (`75da8d63`), `redesign/quiet-interface` (`10741625`), and all 7 `audit-2048/*` worktrees.
- Subagent model constraint honored: 20/20 subagents invoked strictly with `Model: 'inherit'` (Carbon High; zero `Hydrogen` usage).

## Scope

- Build 4 brand-new dedicated Wave 3 3D motion builder modules under `reboot/workout/studio3d/animations/builders3/` (104 new postures):
  1. `barreDanceTaiChiMotion.ts` (26 Ballet/Barre, Floor-Barre, Dance Cardio, Tai Chi & Qigong postures)
  2. `pilatesSuspensionSliderBallMotion.ts` (26 Pilates Props/Simulated Reformer, Suspension/TRX, Floor-Slider & Swiss-Ball postures)
  3. `trackFieldCourtIceMartialMotion.ts` (28 Track & Field Sprints/Hurdles/Jumps/Throws, Racquet/Court/Field/Ice/Fencing/Swim & Karate/TKD/Judo/Wrestling postures)
  4. `clinicalOtagoTacticalErgonomicMotion.ts` (24 Otago Balance/Gait, LSVT-BIG, Postpartum/Schroth, ACFT Tactical, Armlifting Grip, Highland & Desk/Travel Micro-Break postures)
  5. `index.ts` (`MotionBuilderSpec3` delegating cleanly to `builders3/` or `builders2/`)
- Author +4,096 genuinely distinct exercises across 16 disjoint packs under `reboot/workout/catalog/expanded3/`:
  1. `chestSuspensionBenchExpanded3.ts` (+220 → 580 chest)
  2. `backSuspensionRowingPullExpanded3.ts` (+250 → 722 back)
  3. `shouldersClubBandThrowExpanded3.ts` (+240 → 670 shoulders)
  4. `armsGripArmliftingExpanded3.ts` (+230 → 653 arms)
  5. `legsPowerliftingBiomechExpanded3.ts` (+280) & `legsBarreOtagoRehabExpanded3.ts` (+260 → 1,194 legs)
  6. `corePilatesPropsSliderBallExpanded3.ts` (+260) & `coreMedBallStrongmanFlagsExpanded3.ts` (+220 → 938 core)
  7. `cardioTrackFieldAthleticsExpanded3.ts` (+260), `cardioCourtRacquetFieldSportsExpanded3.ts` (+270), `cardioIceWaterWinterOutdoorExpanded3.ts` (+230) & `cardioTraditionalMartialCombosExpanded3.ts` (+260 → 1,665 cardio)
  8. `mobilityTaiChiQigongSomaticExpanded3.ts` (+266), `mobilityYinAshtangaPropYogaExpanded3.ts` (+280), `mobilityClinicalNeuroPostureExpanded3.ts` (+280) & `mobilityErgonomicTravelAthleteExpanded3.ts` (+290 → 1,770 mobility)
- Wire Wave 3 additively into `expandedAnimIds3.ts`, `exerciseTypes.ts`, `exerciseLibrary.ts`, `animations/expanded3/index.ts`, `animations/index.ts`, `biomechanicsSolver.ts`, and `repTiming.ts`.
- Verify 0 duplicate IDs/names/aliases across all 8,192 exercises (`exercise-names.test.ts` + updated `exercise-library-quality.test.ts`), `0 of 8192 exercises have clipping`, 100% pass on `npm test`, `test:smoke`, `typecheck`, `lint:nocache`, `build:web`, `web:hygiene`, and live Playwright visual QA.

## Non-Goals

- Do not touch `main`, `feat/workout-library-2048`, `feat/workout-library-4096`, `redesign/quiet-interface`, or any `audit-2048/*` worktree.
- Do not modify `builders/*Motion.ts`, `builders2/*Motion.ts`, `catalog/expanded/*`, `catalog/expanded2/*`, `exerciseFits.ts`, `equipmentProps.ts`, `equipment.ts`, or `LibraryPage.tsx`.
- Never use any `Hydrogen` subagent model.
- Do not relax clipping, smoothness, or alias test gates.

## Current Checkpoint

- Current milestone: COMPLETED — All M1–M6 milestones and verification gates passed.
- Completed:
  - M1: Created isolated worktree `feat/workout-library-8192` off `75da8d63`, ran `npm ci`, exported `existing_4096.json`, and authored ExecPlan.
  - M2: Built and pre-flight verified 4 dedicated Wave 3 3D motion builder modules (`builders3/`, 104 postures, 0 floor sinks, 0 jumps, 0 raw clipping) across 4 parallel subagents, plus polished `barreDanceTaiChiMotion.ts` after visual QA so the horizontal wooden barre rail never occludes the default 3/4 camera.
  - M3: Authored +4,096 genuinely distinct exercises across 16 parallel disjoint catalog subagents (`catalog/expanded3/*.ts`).
  - M4: Wired all 16 packs via `widenPack3()` (avoiding TS2590) and achieved **0 duplicate IDs, 0 duplicate animIds, 0 duplicate names, and 0 alias collisions across all 8,192 exercises (~25,000+ aliases)** on the very first integration check.
  - M5: Passed `npm run exercises:check` (`0 of 8192 exercises have clipping`, 0 changes needed to `exerciseFits.ts`), Tier 1 `npm test` (88/88 tests across 18 files, 983,040 IK frames), and Tier 2 `npm run test:smoke` (6/6).
  - M6: Passed `npm run typecheck` (0 errors, 1m 15s), `npm run lint:nocache` (0 errors, 0 warnings), `npm run build:web` (`18MB` entry bundle, `sha-19244944197e63cc`), `web:hygiene`, `validate:themes`, `openspec:validate` (103/103), `brand:inventory`, and live Playwright visual QA across 8 Wave 3 3D demos with 0 console/WebGL errors.
- In progress: None.
- Important modified files: `reboot/workout/expandedAnimIds3.ts`, `reboot/workout/catalog/expanded3/*`, `reboot/workout/studio3d/animations/builders3/*`, `reboot/workout/studio3d/animations/expanded3/index.ts`, `reboot/workout/{exerciseLibrary,exerciseTypes}.ts`, `reboot/workout/studio3d/{animations/index,biomechanicsSolver,repTiming}.ts`, `tests/unit/exercise-library-quality.test.ts`, `.agent/execplans/workout-library-8192-expansion.md`.
- Last successful validation: 2026-12-25 — `exercises:check` (0/8,192 clipping), `npm test` (88/88), `test:smoke` (6/6), `typecheck` (0 errors), `lint:nocache` (0 errors, 0 warnings), `build:web` (18 MB bundle), `web:hygiene` (PASS), live Playwright visual QA (0 console/page errors).
- Current failures: None.
- Relevant quarantines: None.
- Blockers: None.
- Condition required to unblock: None.
- Exact resume action after unblock: None.
- Exact next action: None.
- Remaining definition of done: None — all acceptance criteria met and committed on isolated branch `feat/workout-library-8192`.

## Progress

- [x] M1: Create isolated `feat/workout-library-8192` worktree, `npm ci`, export `existing_4096.json`, author ExecPlan
- [x] M2: Build & pre-flight verify 4 new Wave 3 3D motion modules (`builders3/`) in parallel + wire Wave 3 plumbing
- [x] M3: Author +4,096 distinct Wave 3 exercises across 16 parallel disjoint packs (`catalog/expanded3/*.ts`)
- [x] M4: Wire all 16 packs, deduplicate, and pass `exercise-names.test.ts` + `exercise-library-quality.test.ts` across all 8,192 exercises
- [x] M5: Zero-clipping & smoothness verification across all 8,192 exercises (`exercises:check` + `npm test`)
- [x] M6: Full repo QA (`test:smoke`, `typecheck`, `lint:nocache`, `build:web`, `web:hygiene`), live Playwright visual QA, clean commits, ExecPlan completion

## Surprises & Discoveries

- 2026-12-25 — Enforcing raw un-fitted `createClippingChecker()` (`fit: {}`) pre-flight verification inside all 4 builder subagents and all 16 catalog subagents produced **`0 of 8192 exercises have clipping`** on the very first global `exercises:check` run without needing a single edit to `exerciseFits.ts`.
- 2026-12-25 — Live Playwright visual QA caught an opaque side `studioWall` panel in `barreDanceTaiChiMotion.ts` occluding the default 3/4 camera angle despite having 0 solid clipping; replacing the opaque side/front wall panel with an unobstructed horizontal wooden `mobilityDowel` ballet barre rail resolved the visual framing immediately.

## Decision Log

- 2026-12-25 — Target **8,192 exercises** ($2^{13}$, +4,096 new) in a brand-new worktree `workout-library-8192` off `75da8d63` — preserves `feat/workout-library-4096` intact at 4,096 exercises while doubling library breadth cleanly via 20 parallel non-Hydrogen subagents.
- 2026-12-25 — Assign strictly disjoint domain boundaries and domain-qualified naming across all 16 catalog packs — achieved **0 duplicate IDs, 0 duplicate names, and 0 alias collisions across 8,192 exercises** on first assembly.

## Validation Ledger

- 2026-12-25 — `npm run exercises:check` — PASS (`0 of 8192 exercises have clipping.`, 1m 24s)
- 2026-12-25 — `npm test` (Tier 1) — PASS (`88 tests (18 files)` in 591.3s, 983,040 IK smoothness/floor frames, `exercise-clipping.test.ts`, `exercise-names.test.ts`, `exercise-library-quality.test.ts`)
- 2026-12-25 — `npm run test:smoke` (Tier 2) — PASS (`6 tests (3 files)` in 1.77s)
- 2026-12-25 — `npm run typecheck` — PASS (0 errors, 1m 15s)
- 2026-12-25 — `npm run lint:nocache` — PASS (0 errors, 0 warnings, 5m 44s)
- 2026-12-25 — `npm run build:web` — PASS (`dist/` exported, `entry-*.js` 18 MB, shell revision `sha-19244944197e63cc`)
- 2026-12-25 — `npm run web:hygiene`, `validate:themes`, `openspec:validate` (103/103), `brand:inventory` — ALL PASS
- 2026-12-25 — Live Playwright visual QA on `dist/` (`#workout` → `Exercise library` showing `8192 exercises in 3D`) — PASS (0 console/page/WebGL errors; inspected `Barre First-Arabesque`, `Wave Hands Like Clouds`, `TRX High-Reach Rotational Power Back Pull`, `Track Alternating Hurdle Rhythm Walkovers`, `Judo Ippon-Seoi-Nage Turn-In Uchikomi`, `ACFT Hand-Release Push-Up`, `Band-Reformer Supine Parallel Heel Footwork`, and `Otago Tandem Walk`)

## Changed Files / Areas

- **Brand-New Wave 3 Files (Zero Conflict Risk):**
  - `reboot/workout/expandedAnimIds3.ts`
  - `reboot/workout/catalog/expanded3/{types,index,chestSuspensionBenchExpanded3,backSuspensionRowingPullExpanded3,shouldersClubBandThrowExpanded3,armsGripArmliftingExpanded3,legsPowerliftingBiomechExpanded3,legsBarreOtagoRehabExpanded3,corePilatesPropsSliderBallExpanded3,coreMedBallStrongmanFlagsExpanded3,cardioTrackFieldAthleticsExpanded3,cardioCourtRacquetFieldSportsExpanded3,cardioIceWaterWinterOutdoorExpanded3,cardioTraditionalMartialCombosExpanded3,mobilityTaiChiQigongSomaticExpanded3,mobilityYinAshtangaPropYogaExpanded3,mobilityClinicalNeuroPostureExpanded3,mobilityErgonomicTravelAthleteExpanded3}.ts`
  - `reboot/workout/studio3d/animations/builders3/{index,barreDanceTaiChiMotion,pilatesSuspensionSliderBallMotion,trackFieldCourtIceMartialMotion,clinicalOtagoTacticalErgonomicMotion}.ts`
  - `reboot/workout/studio3d/animations/expanded3/index.ts`
  - `.agent/execplans/workout-library-8192-expansion.md`
- **Minimal Additive Hooks vs `feat/workout-library-4096` (6 files only; `exerciseFits.ts` untouched in Wave 3):**
  - `reboot/workout/{exerciseTypes,exerciseLibrary}.ts`
  - `reboot/workout/studio3d/{animations/index,biomechanicsSolver,repTiming}.ts`
  - `tests/unit/exercise-library-quality.test.ts`

## Recovery / Resume Instructions

1. Campaign is complete on branch `feat/workout-library-8192` in `D:/Documents/tryPython/_AgentWorktrees/superhabits/workout-library-8192` (with `feat/workout-library-4096` also preserved cleanly at `75da8d63`).
2. When ready to integrate after sibling `audit-2048/*` branches complete, merge `feat/workout-library-8192`, run `npm run exercises:fix` if any Wave 1 builder animations changed, and verify `npm test && npm run build:web`.

## Outcomes & Retrospective

- Status: Completed.
- Summary: Expanded SuperHabits' 3D workout library cleanly from 4,096 to **8,192** exercises (+4,096 new) across 104 new biomechanical 3D postures in `builders3/` using 20 parallel non-Hydrogen subagents, achieving 0/8,192 clipping, 0 smoothness jumps, 0 duplicate IDs/names/aliases, 88/88 Tier 1 tests, 6/6 Tier 2 smoke tests, 0 TS/ESLint errors, an 18 MB production web bundle, and verified live 3D rendering in Playwright.
- Follow-up: Both `feat/workout-library-4096` (4,096 exercises) and `feat/workout-library-8192` (8,192 exercises) are isolated, committed, and ready for user review or merge.
