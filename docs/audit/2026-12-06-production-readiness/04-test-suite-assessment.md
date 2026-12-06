# 04 — Test suite assessment

Detail: `evidence/domain-H.md` (inventory, grep classification, 25+ files read
in full, register review table, improvement strategy). Run results:
[`09-evidence-and-coverage.md`](09-evidence-and-coverage.md) §2.

## 1. Inventory and execution

| Layer                                                   | Size                                                            | Where it runs                        | Result in this audit                                                                        |
| ------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------- |
| Unit (Vitest `unit`)                                    | 4,626 tests (measured)                                          | CI `quality`, `TZ=Asia/Manila`       | Pass                                                                                        |
| Integration (Vitest `integration`, real better-sqlite3) | 1,117 tests (measured)                                          | CI `quality`                         | Pass                                                                                        |
| **Total Vitest**                                        | 403 files / 5743 tests                                          |                                      | **5741 pass, 0 fail, 2 skip** on Node 22.23.2 (pinned) and Node 24, idle host (64 s / 48 s) |
| E2E feature specs (Playwright `chromium`)               | 107 top-level spec files                                        | PR + main, 4 shards                  | 12/12 targeted pass locally; CI green on `10979df6`                                         |
| Journeys                                                | 21 journey spec files                                           | PR + main                            | Targeted 10 pass, 4 skip by design (remote-only steps)                                      |
| PWA (`pwa`)                                             | 2 specs                                                         | main push only (**not PRs**)         | 12/12 `pwa-update` pass locally; two-build upgrade in **no workflow**                       |
| Visual goldens                                          | 12 `toHaveScreenshot` call sites (golden count not re-measured) | main push                            | Not run locally (goldens are per-OS; Windows set likely stale, RA-TST-14)                   |
| Simulation                                              | deterministic library + seeded                                  | PR subset, main full, nightly seeded | Not run locally                                                                             |
| Native Maestro                                          | 28 files in `.maestro/`                                         | Manual / label / dispatch only       | **Not run**; no device attached. Last green Android on `main` 2026-09-24 (RA-TST-06)        |
| Coverage                                                | —                                                               | —                                    | **Unmeasured.** No coverage provider is installed; none was added (scope rule)              |

Skips: the only Vitest skips are
`tests/integration/disposableCloudRoundTrip.test.ts` (2, credential-gated,
registered). E2E `test.fixme`/conditional skips are registered in
known-gaps, but the parity guard cannot detect stale registrations
(RA-TST-02).

## 2. Strengths (verified)

- Real-SQLite integration tier exercising migrations, corpus restarts,
  backup validators and race fixes; recent fixes each ship a regression test
  that fails pre-fix.
- Journeys assert persisted DB rows, not only UI.
- Retry-report gate, journey-label parity, quarantine register, release-facts
  guard — the _idea_ of self-policing gates is strong.
- `two-tabs`, offline launch, update-while-saving and draft-guard behaviour
  are tested end to end and pass.

## 3. Weaknesses that matter

| #   | Weakness                                                                                                                                                             | Consequence                                                                                                              | Finding / WP                      |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------- |
| T1  | No browser round trip of a realistic export into a **fresh profile** that has touched a setting                                                                      | The Critical RA-BKP-01 shipped while `portable-backup.spec.ts` was green (its import test calls `clearDatabase()` first) | RA-TST-01 / WP-03                 |
| T2  | No lane matches the production build shape (Supabase URL present, flag unset)                                                                                        | Local-only behaviour is verified on a build that differs from prod                                                       | RA-TST-05 / WP-14                 |
| T3  | `pwa` not on PRs; two-build shell upgrade never runs                                                                                                                 | The update path — how every fix reaches users — is unverified before merge                                               | RA-TST-04 / WP-14                 |
| T4  | Gate scripts have no tests (deleted in #95); quarantine parity cannot see stale entries; retry "strict" keyed on titles; `qa:impact` can skip web gates              | The suite's honesty mechanisms are themselves unverified and already drifted                                             | RA-CI-03, RA-TST-02/03/07 / WP-13 |
| T5  | Every gate is advisory (`main` unprotected)                                                                                                                          | A red check does not stop a merge or a deploy                                                                            | RA-OPS-01 / WP-10                 |
| T6  | Single timezone (Asia/Manila, no DST) for ~106/128 specs; `qa:timezones` not in CI                                                                                   | DST/travel defects (RA-DATA-08) escape                                                                                   | RA-TST-09 / WP-15                 |
| T7  | Unit tier 5 s default timeout; subprocess tests fail under load                                                                                                      | Spurious red on busy hosts                                                                                               | RA-TST-10 / WP-15                 |
| T8  | Native untested in CI; iOS never completed                                                                                                                           | T2 has no current evidence                                                                                               | RA-TST-06 / WP-60                 |
| T9  | Some tests regex source or assert SQL text against a mocked DB; 7 UI-only domain functions untested; `force: true` ×231; page errors not failing tests; fixed sleeps | Tests that can pass while behaviour is broken                                                                            | RA-TST-11..13 / WP-16             |
| T10 | Single E2E worker + per-test wipe (~1.1 h nightly)                                                                                                                   | Throughput caps merges; slow feedback encourages bypass                                                                  | RA-TST-08 / WP-15                 |

## 4. Could the suite catch the defects found here?

| Finding                                | Caught today? | Why not                                                    |
| -------------------------------------- | ------------- | ---------------------------------------------------------- |
| RA-BKP-01 import blocked after setting | No            | Imports always start from a wiped DB                       |
| RA-DATA-01 O(N²) hydrate               | No            | Corpus tests don't measure hydrate against a 4-year outbox |
| RA-PLAN-01 guided flow overwrite       | No            | No test edits in both editors before saving                |
| RA-WRK-02 comma decimals               | No            | Numeric tests use `.` only                                 |
| RA-OPS-01 ungated deploy               | n/a           | Process gap                                                |

This is the central conclusion: **a large, green suite with strong
regression discipline still misses cross-surface and real-user-sequence
defects** because fixtures start from clean states and single surfaces.
The strategy below targets that.

## 5. Test improvement strategy (prioritised)

1. **Sequence tests for the recovery path** (WP-03): fresh context →
   touch settings → import HEAVY export → row-for-row equality. Also: import
   after a crash fallback (WP-09) and after a `SCHEMA_NEWER` gate (WP-04).
2. **Production-shape and update lanes on PRs** (WP-14).
3. **Fix and test the gates** (WP-13) before relying on them in WP-10's
   required checks.
4. **Cross-surface write tests**: for each rule enforced in a screen
   (binary habit cap, daily plan fields, reorder provenance), an integration
   test that writes through every other path (Command Center executor,
   linked-action effects, guided flows) — RC-4.
5. **Locale/units property tests** for `lib/numericInput.ts` and unit display
   (WP-30); **wall-clock timer tests** with fake clocks including backwards
   jumps (WP-31).
6. **DST lane + `qa:timezones` nightly** (WP-15).
7. **Performance ceilings** as tests: hydrate on a 4-year outbox, all-time PR
   query, planning reads (WP-02, WP-25, WP-32).
8. **Accessibility**: axe scan per section and modal (WP-37).
9. **Native freshness**: scheduled or release-gated Android lane (WP-60).
10. **Coverage measurement** (optional, owner/dev decision since it adds a
    dev dependency): `@vitest/coverage-v8` to find untested branches in
    `core/` and `*.data.ts`; use it as a map, not a target.
