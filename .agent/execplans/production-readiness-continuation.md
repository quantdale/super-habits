# ExecPlan: production-readiness continuation

Plan-Version: 2
Status: ACTIVE

## Purpose / User Outcome

Resume the December 6 production-readiness roadmap. Prioritize the shipped local-only PWA's recovery and data correctness, and integrate verified fixes without implicitly releasing unqualified builds.

## Context

`docs/HANDOFF.md` points to `docs/audit/2026-12-06-production-readiness/07-completion-roadmap.md` and its qualification strategy. Remote `main` is `ff863c87`, with WP-01 and its focused browser regression green in push CI 47846166736. Work in `wp02-outbox-hydrate`; this is the only worktree being edited.

## Scope

Continue from the unfinished WP-02 and WP-15 changes, then take independent T1 release blockers in risk order. Update the existing roadmap rather than redefining acceptance.

## Non-Goals

No production deployment, store submission, cloud re-enable, destructive data cleanup, or stash operations. Do not equate a repository push with qualification.

## Current Checkpoint

- Current milestone: integrate the verified candidate into `main` without release authorization.
- Completed: WP-01/WP-03 landed on `main` (`ff863c87`, green push run 47846166736). This worktree implements and verifies WP-02 (B2), WP-20 RA-PLAN-01, WP-15 scoped budgets, WP-12/WP-14 CI lanes, the Vercel Git hold and the recovery runbook.
- In progress: final diff review and commit; no source changes remain outstanding.
- Important modified files: `core/sync/*`, `lib/supabase.ts`, `features/planning-hub/*`, `features/daily-plan/dailyPlan.data.ts`, `.github/workflows/ci.yml`, `vercel.json`, `docs/HANDOFF.md`, roadmap status, new focused tests and runbook.
- Last successful validation: typecheck; lint 0 warnings; unit 4633; integration 1124; full Vitest 5757; browser 18; journeys 80; PWA 13; two-build upgrade 3; sync lane 54; deterministic simulation 23/23 including soak; openspec 91; theme contrast 266; dependency audit clear.
- Current failures: None.
- Relevant quarantines: no change planned.
- Blockers: account-side required checks, approved promotion, privacy wording, telemetry decision and store items remain owner work.
- Exact next action: commit the reviewed candidate and fast-forward `main`, then verify the remote SHA.
- Remaining definition of done: verify remote `main` and report qualification gaps honestly.

## Progress

- [x] Reconcile current Git state and remote CI.
- [x] Complete and verify outbox replay and local write changes.
- [x] Fix the stale guided-plan writer and verify in SQLite and browser.
- [x] Harden CI lanes, restore the Vercel Git hold and document recovery.
- [x] Run the full affected gate set, then integrate.

## Surprises & Discoveries

- Baseline CI on the previous push completed successfully.
- `setRemoteMode` had no caller, so `isRemoteEnabled()` was always true; wiring it to the cloud flag changes only local-only builds. `build:sync` sets the flag, so the 54-test cloud lane still exercises the real path.
- The baseline 5 s default timeout made two subprocess/module-reset tests fail under full-suite load; scoped budgets fixed it without weakening assertions.
- `sim:run` does not start its server. CI starts `serve-e2e.js --dist dist-sim` first. Two of my own servers outlived command timeouts and were terminated by exact PID; ports verified free.
- An earlier worktree had a pre-existing owner stash popped by mistake. It was never dropped (`refs/stash` unchanged) and the owner checkout stayed clean.

## Decision Log

- 2026-12-08 — Choose WP-02 B2: retain coalesced durable outbox intent records. Backfill cannot reconstruct hard-delete intents or their ownership from absent rows. Keep this invariant; improve cost instead of silently dropping evidence.
- 2026-12-08 — Restore `vercel.json` `git.deploymentEnabled.main: false`. Pushing source to `main` must not publish it while qualification is incomplete; this matches the readiness check and avoids an implicit production release.
- 2026-12-08 — Do not rewrite the stale guided-plan draft. The wizard writes only its own fields, and completion is resolved inside the writer transaction.

## Validation Ledger

- 2026-12-08 — `git ls-remote origin refs/heads/main` — `ff863c87`; GitHub push run 47846166736 succeeded.
- 2026-12-08 — `npm run qa:fast` — PASS (typecheck, lint 0 warnings, unit 4633, all contract guards).
- 2026-12-08 — `npm run qa:integration` / `npm test` — PASS (1124; 5757, 2 skipped).
- 2026-12-08 — `npm run build:e2e`, browser 18, journeys 80, PWA 13, two-build 3 — PASS.
- 2026-12-08 — `npm run build:sync && npm run e2e:sync` — PASS 54/54.
- 2026-12-08 — deterministic simulation — PASS 23/23 including `soak-sustained-use`.
- 2026-12-08 — openspec 91/91, theme contrast 266/266, dependency audit clear — PASS.
- 2026-12-08 — `npm run release:readiness` — BLOCKED only by owner markers and inventory; the stale PROD-HOLD blocker is gone.

## Changed Files / Areas

- `core/sync/`, `tests/` — inherited sync index and focused test stabilization.

## Recovery / Resume Instructions

Read `AGENTS.md` and `.agent/PLANS.md`, then `npm run agent:resume -- --plan .agent/execplans/production-readiness-continuation.md` from the campaign worktree. Check Git and continue from Exact next action above.

## Outcomes & Retrospective

Status: active. Prior WP-03 evidence covers the critical settings regression, not the full-scope fresh-context qualification.
