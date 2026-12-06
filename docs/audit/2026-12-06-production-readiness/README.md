# Production-readiness audit — 2026-12-06 (entry point)

Independent, evidence-driven audit of the whole repository at
`main` = `origin/main` @ `6b85786b` (#330). Investigation, verification and
planning only: **no application code, tests, configuration or dependencies
were changed.** The only repository changes are this folder and the pointer
in `docs/HANDOFF.md`.

Raw session evidence (logs, screenshots, scripts):
`D:/Documents/tryPython/_AgentArtifacts/superhabits/sessions/20261206-claude-repo-audit/`
(`$S` in these documents). The nine domain reports are copied into
[`evidence/`](evidence/) so the reasoning travels with the repo.

## Executive summary

**Verdict: not production-ready for any release target.** The shipping
target is the local-only web PWA (T1). It is feature-complete for its v1 scope
and has a large, mostly honest test suite: 5741 unit/integration tests pass
on the pinned Node 22, and the last code commit is green in CI. But it has
one Critical defect in the only recovery path, several High issues, and no
production gating.

Most important facts:

1. **Critical — RA-BKP-01 (reproduced).** Changing _any_ setting (even
   Light→Dark) on a local-only device permanently disables portable import,
   which is the only backup/restore path in T1. A user restoring onto a new
   device who touches a preference first cannot restore. Cause: settings
   writes leave an unowned sync-outbox row that local-only builds never
   drain, and import requires an empty outbox.
2. **Same root cause, slower damage — RA-DATA-01.** The local-only outbox grows
   with every new entity and startup hydrate is O(N²): about 1.5 s extra at 1 year
   and about 25 s at 4 years (interpolated from a desktop benchmark; 31 s measured at 40k rows), before first paint.
3. **RA-OPS-01.** `main` has no branch protection and Vercel promotes every
   push to production before CI finishes. #308 reached users while its CI was
   cancelled and the next run failed. The HEAD push run was itself cancelled
   by a 6 h runner hang, and no CI job has a timeout.
4. **RA-DATA-03.** Rolling back a deploy that contains a migration leaves
   users at a "close the other tab" dead end with no way to export.
5. **Silent data damage in specific flows:** the guided planning flow
   overwrites daily-plan edits (RA-PLAN-01). Comma-decimal input is stored
   ×10 ("62,5" → 625 kg, RA-WRK-02).
6. **Privacy:** the privacy page served in production is a draft with
   placeholders (RA-DOC-02).
7. **Docs:** `CLAUDE.md` says schema 25 (the code is at 27) and omits the
   local-only flag. The doc-consistency test that `AGENTS.md` cites was deleted
   in #95.

What is solid (verified): no secrets in the tree or history; the production
bundle is local-only by construction (no backend calls); RLS is owner-scoped;
layering and data invariants hold; import is atomic and validated; offline
boot, the update-while-saving flow and two-tab locking work and are tested.

**Previous handoff accuracy:** its PR/SHA ledger and CI facts are accurate.
It is wrong on four points ("weekday" cron, "issue #23" — actually an
already-fixed known gap, the execplans rule, implied green HEAD). It omits
every Critical/High issue above, the missing branch protection, 32
unarchived OpenSpec changes and the repo-hygiene state. See
[`02-handoff-validation.md`](02-handoff-validation.md).

## Where to start

1. **WP-01** (fix RA-BKP-01) together with **WP-03** (the browser round-trip
   test that would have caught it). Small, isolated, no owner decision.
2. **WP-00** (docs truth) in parallel, so agents stop reading schema 25.
3. Ask the owner for the decisions blocking T1: **WP-10** (gate production),
   **WP-02 part B** (outbox policy), **WP-05** (getting to an importable
   device), **WP-08** (privacy text), **WP-53** (telemetry/runbook).

## Documents

| #   | Document                                                                 | Purpose                                                                              |
| --- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| 01  | [Verified state and architecture](01-verified-state-and-architecture.md) | What exists, how it fits, maturity per area                                          |
| 02  | [Handoff validation](02-handoff-validation.md)                           | Claim-by-claim check of HANDOFF/AGENTS/CLAUDE; corrected facts                       |
| 03  | [Findings register](03-findings-register.md)                             | 107 findings, root-cause clusters, severity, verification, WP mapping                |
| 04  | [Test suite assessment](04-test-suite-assessment.md)                     | Strengths, blind spots, improvement strategy                                         |
| 05  | [Security, privacy, performance](05-security-privacy-performance.md)     | Verified-sound list, gaps, measured baselines                                        |
| 06  | [Readiness gap analysis](06-readiness-gap-analysis.md)                   | Definition of ready; per-dimension status for T1/T2/T3; mandatory list               |
| 07  | [Completion roadmap](07-completion-roadmap.md)                           | Phases, work packages, acceptance criteria, **status table**                         |
| 08  | [Qualification strategy](08-qualification-strategy.md)                   | Final release evidence; PASS / CONDITIONAL / FAIL rules                              |
| 09  | [Evidence and coverage](09-evidence-and-coverage.md)                     | Every command run, CI/hosting evidence, coverage matrix, exclusions                  |
| 10  | [Agent execution protocol](10-agent-execution-protocol.md)               | How to pick up, verify, record and hand off a WP                                     |
| 11  | [Repository cleanup](11-repository-cleanup.md)                           | Branch/worktree cleanup: archive tags pushed; remaining lossless steps for the owner |
| —   | [`evidence/domain-A…I.md`](evidence/)                                    | Full domain reports with file:line traces                                            |

## Definition of done (for the project)

A release target is done when [`08-qualification-strategy.md`](08-qualification-strategy.md)
returns **PASS** (or an owner-signed **CONDITIONAL PASS**) on one exact
commit, every `Blocks:` finding for that target in the register is
`COMPLETED` or owner-waived, and `docs/HANDOFF.md` records the result. A
finding is never closed because code was written. Its acceptance criteria
need recorded evidence.

## Limitations of this audit

- Local runs used Node 24 by default (outside `engines`). The Vitest suite was
  re-confirmed on pinned Node 22.23.2. Builds and E2E ran on Node 24.
- No native device was attached, so native behaviour is unverified.
- Vercel and Supabase dashboards were not accessible.
- Coverage is unmeasured (no provider installed).
- T3 restore execution and the owner-binding tail were only partly read.
- Domain reports were produced by parallel read-only agents. The lead
  re-verified each Critical/High item as follows:
  - RA-BKP-01: reproduced at runtime.
  - RA-OPS-01: `gh` deployments and branch-protection API (404,
    ruleset disabled).
  - RA-DATA-01: outbox schema read; the agent's benchmark output reviewed. The
    original wording was corrected because rows already coalesce per entity.
  - RA-DATA-03: head-version check and bootstrap copy read.
  - RA-PLAN-01: `buildGuidedSaveUpdates` and the plan writer read.
  - RA-WRK-02: `sanitizeNumericInput` pattern read.
  - RA-TST-06: `gh` workflow history — the last 200 iOS runs were skipped and
    none ever succeeded.
  - RA-TST-01: rests on agent H's e2e inventory and is consistent with the
    RA-BKP-01 repro, which no existing test catches.

  Medium/Low items carry only the domain agent's verification class. Re-check
  them when their WP starts.

- Single-sample measurements: one Lighthouse run and one benchmark series.
  The numeric targets in WPs are provisional until measured on a reference
  device.

## Technical-debt register

There is no separate file. Debt items are the register entries in
[`03-findings-register.md`](03-findings-register.md) with category
maintainability, architecture or docs (RA-MNT-01, RA-DOC-01..04, RA-OPS-02,
RA-DEP-02, RA-TST-11..14, and RC-1/RC-4/RC-7 in §0), each mapped to a WP.
