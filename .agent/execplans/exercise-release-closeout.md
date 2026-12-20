# Exercise engineering release closeout

Plan-Version: 2
Status: COMPLETED

## Purpose / User Outcome

Release the completed engineering checkpoint to main and the established Vercel site per the owner’s later deployment authorization. This does not certify motion quality.

## Context

Main 777c9528, reviewed checkpoint 3fe9b63c. See exercise-quality.md for specific unresolved research and visual findings. Main pushes auto-deploy.

## Scope

Consolidation, safe archive, scoped CI remediation, regression validation, live smoke and cleanup.

## Non-Goals

No redesign, candidate promotion, user-data changes or production configuration changes.

## Current Checkpoint

- Current milestone: Bounded engineering release complete; motion quality remains separate.
- Completed: Fetched origin; inspected four remote branches, seven worktrees, zero stashes and zero open PRs. No divergence of release branch.
- In progress: None. Six detached worktrees removed after review and patch preservation. Remote tag archive/workout/leg-press-candidate-20261220 verified at d192fc26. Removed merged local and remote quality/exercise-inspector.
- Important modified files: tsconfig.json, tests/workoutMotionQaGate.test.ts, docs/HANDOFF.md and exercise plans.
- Last successful validation: Clean-checkout typecheck 5 errors → 0, production and E2E builds passed, focused studio 2/2.
- Current failures: Previous main CI run 50496103221 failed typecheck and 42 E2E cases. Default Python editor lacks motion venv; explicit motion venv verified separately.
- Relevant quarantines: Three V1 fallbacks remain; candidate leg press differs from runtime geometry.
- Blockers: None for this web deployment. No Android device or iOS host for native certification. Subagent quota exhausted during prior work.
- Exact next action: None — task complete.
- Remaining definition of done: None for the bounded web release. Accessibility remediation and visual acceptance are not claimed.

## Progress

- [x] Inventory repository and prior CI failures.
- [x] Validate release and preserve exclusions.
- [x] Deploy, verify and clean up.

## Surprises & Discoveries

The generated expo-env.d.ts on this workstation supplies Expo web styles absent from a clean CI checkout. The runtime worktree node_modules is a junction to the primary checkout.

## Decision Log

Keep the historical pre-wipe backup out of main (obsolete tab routes and Vercel metadata). Preserve the approved Momentum reference pinned by docs/design/momentum-mosaic/reference-lock.md. No unverified machine geometry in production.

## Validation Ledger

- 2026-12-20: `npm run qa:fast` — PASS; 3575 unit tests with the manifest guard. `npm test` — 4625 passed, 2 skipped. Run 50588044252 passed clean typecheck but failed legacy naming. Fixed nine source labels without changing the existing cache directory; `npm run brand:inventory` passed. Motion venv compiler Pyright passed, Blender 4.5.3 imports passed; broader Python static checking still reports 35 diagnostics including MuJoCo binding types and optional geometry names. No solver change.
- 2026-12-20: `npm run build:web` — PASS; `npm run build:e2e` — PASS. Vercel live smoke and Git byte comparison passed for all ten Studio assets.
- 2026-12-20: `npm run web:hygiene` — PASS; ports 8081 and 8082 free. Completed fetch, worktree, stash, PR, ignored-file and branch inspection. Prior engineering QA is recorded in exercise-quality.md.

Local qa:fast passed, npm test 4624 passed / 2 skipped, OpenSpec 101 passed, 5 timezone lanes passed. Runtime audit: no high or critical findings. Inspector, Python 21/21 and skin 2/2 passed. Full web selection stopped after 3 overview contrast failures (4 passed, 543 not run). Light readings reproduced exactly on prior production 777c9528. No tests weakened. Studio 2/2 passed. Production and hermetic exports passed. Broader journey, sync, simulation and native certification outstanding. Rollback reference: dpl_8beqqRZf4N8NQnPsGaTqeFfqD7Un.

## Changed Files / Areas

Release documentation, TypeScript ambient types, integrated exercise engineering checkpoint.

## Recovery / Resume Instructions

Read AGENTS.md, .agent/PLANS.md and both exercise plans. Run npm run agent:resume -- --plan .agent/execplans/exercise-release-closeout.md, inspect Git state and npm run qa:affected -- --base 777c9528. Check remote main before pushing. Evidence: external session 20261220-pi-closeout.

## Outcomes & Retrospective

Main runtime d4d1bf65 deployed to https://super-habits.vercel.app (dpl_9x4BLxMAyX7ZU7sk9m2FBp2aN6Ze). The live manifest, GLB and all eight packs exactly matched Git. Service worker sha-1ab8307d41bc05ba sent no-store. Isolated live Chromium opened the 256-entry library, paused, resumed and compared both rigs at 390 px with no runtime or HTTP errors. Vertical badge clearance improved from −31 to +92 px. Four local PWA checks passed. CI confirmed clean-checkout typecheck. Added a release regression check for missing manifest and private paths. Consult the separate exercise-quality plan for unresolved visual work.
