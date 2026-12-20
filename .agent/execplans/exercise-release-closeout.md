# Exercise engineering release closeout

Plan-Version: 2
Status: ACTIVE

## Purpose / User Outcome

Release the completed engineering checkpoint to main and the established Vercel site per the owner’s later deployment authorization. This does not certify motion quality.

## Context

Main 777c9528, reviewed checkpoint 3fe9b63c. See exercise-quality.md for specific unresolved research and visual findings. Main pushes auto-deploy.

## Scope

Consolidation, safe archive, scoped CI remediation, regression validation, live smoke and cleanup.

## Non-Goals

No redesign, candidate promotion, user-data changes or production configuration changes.

## Current Checkpoint

- Current milestone: Release handoff and deployment verification.
- Completed: Fetched origin; inspected four remote branches, seven worktrees, zero stashes and zero open PRs. No divergence of release branch.
- In progress: Deploy the verified runtime change. Six detached worktrees removed after review and patch preservation. Remote tag archive/workout/leg-press-candidate-20261220 verified at d192fc26.
- Important modified files: tsconfig.json and this plan.
- Last successful validation: Clean-checkout typecheck 5 errors → 0, production and E2E builds passed, focused studio 2/2.
- Current failures: Previous main CI run 50496103221 failed typecheck and 42 E2E cases. Default Python editor lacks motion venv; explicit motion venv verified separately.
- Relevant quarantines: Three V1 fallbacks remain; candidate leg press differs from runtime geometry.
- Blockers: No connected Android device; no iOS host. Subagent quota exhausted during prior work.
- Exact next action: Verify main deployment SHA, asset bytes, cache headers and isolated Workout playback at super-habits.vercel.app.
- Remaining definition of done: Confirm production smoke, compare live bytes and remove merged quality branch. Track unrelated web failures separately.

## Progress

- [x] Inventory repository and prior CI failures.
- [x] Validate release and preserve exclusions.
- [ ] Deploy, verify and clean up.

## Surprises & Discoveries

The generated expo-env.d.ts on this workstation supplies Expo web styles absent from a clean CI checkout. The runtime worktree node_modules is a junction to the primary checkout.

## Decision Log

Keep the historical pre-wipe backup out of main (obsolete tab routes and Vercel metadata). Preserve the approved Momentum reference pinned by docs/design/momentum-mosaic/reference-lock.md. No unverified machine geometry in production.

## Validation Ledger

2026-12-20: fetch, worktree, stash, PR, ignored-file and branch inspection; web ports free. Prior engineering QA is recorded in exercise-quality.md.

Local qa:fast passed, npm test 4624 passed / 2 skipped, OpenSpec 101 passed, 5 timezone lanes passed. Runtime audit: no high or critical findings. Inspector, Python 21/21 and skin 2/2 passed. Full web selection stopped after 3 overview contrast failures (4 passed, 543 not run). Light readings reproduced exactly on prior production 777c9528. No tests weakened. Studio 2/2 passed. Production and hermetic exports passed. Broader journey, sync, simulation and native certification outstanding. Rollback reference: dpl_8beqqRZf4N8NQnPsGaTqeFfqD7Un.

## Changed Files / Areas

Release documentation, TypeScript ambient types, integrated exercise engineering checkpoint.

## Recovery / Resume Instructions

Read AGENTS.md, .agent/PLANS.md and both exercise plans. Run npm run agent:resume -- --plan .agent/execplans/exercise-release-closeout.md, inspect Git state and npm run qa:affected -- --base 777c9528. Check remote main before pushing. Evidence: external session 20261220-pi-closeout.

## Outcomes & Retrospective

Release verification in progress.
