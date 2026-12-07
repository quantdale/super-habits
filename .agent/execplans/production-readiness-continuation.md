# ExecPlan: production-readiness continuation

Plan-Version: 2
Status: ACTIVE

## Purpose / User Outcome

Resume the December 6 production-readiness roadmap. Prioritize the shipped local-only PWA's recovery and data correctness, and integrate verified fixes without implicitly releasing unqualified builds.

## Context

`docs/HANDOFF.md` points to `docs/audit/2026-12-06-production-readiness/07-completion-roadmap.md` and its qualification strategy. `d8b16729` is the verified baseline. The continuation worktree is `wp02-outbox-hydrate`.

## Scope

Continue from the unfinished WP-02 and WP-15 changes, then take independent T1 release blockers in risk order. Update the existing roadmap rather than redefining acceptance.

## Non-Goals

No production deployment, store submission, cloud re-enable, destructive data cleanup, or stash operations. Do not equate a repository push with qualification.

## Current Checkpoint

- Current milestone: verify integration of WP-04 and the RA-WRK-02 decimal correction.
- Completed: previous batch integrated at `d8b16729`; push CI run 47890943045 passed all six gating jobs. No deployment was recorded for that SHA. New work distinguishes startup failures, downloads a valid SQLite snapshot on a newer-schema block, and preserves comma decimals in workout entry.
- In progress: WP-04 hosted and native qualification; WP-30 units and set validation remain open.
- Important modified files: `core/db/client.ts`, `core/providers/AppProviders.tsx`, `core/providers/bootstrapErrorMessage.ts`, `core/portable/rawDatabaseRecovery.ts`, `lib/numericInput.ts`, focused integration and browser tests.
- Last successful validation: 5764 Vitest tests passed, 2 skipped; hermetic export; 4 focused Chromium tests and 4 two-tab journey steps passed; full lint, typecheck and static guards passed.
- Current failures: Android smoke blocked by no booted target; iOS command did not complete on Windows. The npm lint wrapper timed out in this harness; the same full ESLint invocation succeeded directly.
- Relevant quarantines: no change.
- Blockers: account-side promotion, privacy, and device qualification remain separate release requirements.
- Exact next action: check hosted CI for the recovery commit on main. If green, implement WP-09 by giving the existing root/section/overlay crash boundaries a provider-independent portable export action; preserve the Settings Portable section in a separate boundary.
- Remaining definition of done: execute and validate remaining release-blocking WPs in the roadmap; keep the production hold until an independently authorized promotion.

## Progress

- [x] Reconcile current Git state and remote CI.
- [x] Complete and verify outbox replay and local write changes.
- [x] Fix the stale guided-plan writer and verify in SQLite and browser.
- [x] Harden CI lanes, restore the Vercel Git hold and document recovery.
- [x] Integrate the first candidate; confirm hosted CI and no deployment record.
- [x] Implement database startup recovery and comma-decimal correction; verify on web.
- [ ] Verify hosted/native results and continue remaining release blockers.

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
- 2026-12-08 — `npm run release:readiness` — BLOCKED by owner markers and inventory; the stale PROD-HOLD blocker is gone.
- 2026-12-08 — GitHub push CI 47890943045 on `d8b16729` — PASS, 6 gating jobs; nightly intentionally skipped. GitHub deployment query returned zero rows.
- 2026-12-08 — WP-04/RA-WRK-02: `TZ=Asia/Manila npm test` 5764 passed, 2 skipped; hermetic export `sha-ac3f7a89ca7d672d`; `e2e/newer-database-recovery.spec.ts` and `e2e/workout-body-weight-validation.spec.ts` 4 passed; two-tabs journey 4 passed; `web:hygiene` pass. Typecheck, full ESLint and static guards pass. Native smoke not certified.

## Changed Files / Areas

- `core/sync/`, `tests/` — indexed sync queue and focused test stabilization.
- `core/db/`, `core/providers/`, `core/portable/` — pre-DDL compatibility check and explicit SQLite recovery download from the singleton connection.
- `lib/numericInput.ts` — decimal comma normalization and parsing; no change to stored units.

## Recovery / Resume Instructions

Read `AGENTS.md` and `.agent/PLANS.md`, then `npm run agent:resume -- --plan .agent/execplans/production-readiness-continuation.md` from the campaign worktree. Check Git and continue from Exact next action above.

## Outcomes & Retrospective

Status: active. Prior WP-03 evidence covers the critical settings regression, not the full-scope fresh-context qualification.
