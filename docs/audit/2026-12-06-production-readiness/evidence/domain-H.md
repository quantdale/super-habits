# Agent H findings — Test system (unit, integration, E2E, journeys, simulation, native, gates)

Repo `D:\Documents\tryPython\superhabits` @ `6b85786b`. Everything here was read-only. I ran no tests and no builds.
Scratch scripts and their outputs are in this session folder:
`agent-H-inventory.mjs` → `agent-H-inventory-output.md`, `agent-H-ci-failures.mjs` → `agent-H-ci-failures.txt`,
`agent-H-impact-plan.mjs`, `agent-H-impactmap-check.mjs`, `agent-H-maestro-selectors.mjs`, `agent-H-failed-pr-runs.txt`.

## Coverage

- **Read fully:** `vitest.config.ts`, `playwright.config.ts`, `tests/setup.ts`, `tests/integration/setup.ts`,
  `tests/integration/helpers/db.ts`, `docs/testing/known-gaps.md` (all 944 lines), `scripts/quarantine-register-parity.mjs`,
  `scripts/e2e-retry-report.mjs`, `scripts/qa-timezones.mjs`, `scripts/qa-impact.mjs`, `e2e/helpers/reset.ts`, `e2e/helpers/db.ts`,
  `e2e/fixtures.ts` (first 120 lines), `e2e/portable-backup.spec.ts`, `e2e/navigation-history.spec.ts` (lines 40–115),
  `e2e/local-only-mode.spec.ts` (first 70 lines), `tests/caloriesSurfaceDayRolloverMemo.test.ts` (first 80 lines),
  `tests/habitsScreenDayRollover.test.ts`, `tests/caloriesFractionalPrefillWiring.test.ts`,
  `tests/quickCaptureCalorieCatalogWiring.test.ts`, `tests/cloudAccountSupabaseGate.test.ts` (first 60 lines),
  `.github/workflows/ci.yml` (the test-relevant jobs).
- **Read in part (substantial sections):** `tests/integration/portableExportImport.test.ts` (lines 1–460 and 650–875),
  `tests/todos.data.test.ts` (lines 1–360), `tests/integration/softDelete.test.ts` (lines 1–130),
  `tests/vercelIgnoreBuild.test.ts` (lines 1–80), `e2e/todos.spec.ts` (lines 1–140), `e2e/a11y.spec.ts` (lines 1–60 plus every sleep site),
  `e2e/a11y-audit-contract.spec.ts`, `e2e/helpers/journey.ts` (lines 30–140), `e2e/visual-regression.spec.ts` (lines 700–830),
  `e2e/todos-write-failure.spec.ts` (header and `beforeEach`), `simulation/runner/oracleContract.ts` (header),
  `simulation/scenarios/habitReminderActions.ts` (header), `e2e/pwa-shell-upgrade.spec.ts` (lines 70–100),
  `tests/recurrenceCalendarDst.test.ts` (lines 1–105), `lib/cloudAccount.ts`.
- **Skimmed (by grep outline of test names and oracles):** `e2e/journeys/a-tuesday.spec.ts`, `e2e/journeys/two-tabs.spec.ts`,
  `e2e/journeys/portable-owner-recovery.spec.ts`, `e2e/infrastructure.spec.ts`, `tests/integration/storageWriteFailure.test.ts`,
  `tests/integration/constraints.test.ts`, `simulation/runner/specs/oracleIntegrity.spec.ts`, every `simulation/scenarios/*.ts`,
  `e2e/planning-w1151-timezone.spec.ts`, `tests/time.test.ts` (TZ sites), the corpus integration tests (seeding calls), the 27 `.maestro/flows`
  (tags and selectors via script), `docs/testing/native-e2e.md` (dates), the `.github/workflows/ios-native-e2e.yml` trigger,
  and the `.agent/execplans/parallel-headless-hardening.md` worker rationale.
- **Measured by script or grep across the whole suite:** source-module → test import map; untested domain exports;
  skip/fixme/only/fail/todo; `waitForTimeout`; `force: true`; structural selectors; clock control; fake timers; `Math.random`;
  subprocess spawns; `readFileSync` of source files; per-file Vitest durations (from the lead's idle JSON); timeout failures in
  the lead's Node 22 log; 83 failed CI PR runs (failing step per run); nightly log totals; impact plans; Maestro selectors
  against app source; linux vs win32 golden commit dates.
- **Not read (volume):** most of the ~400 unit and integration files and most of the 128 e2e specs. Assertion-quality
  conclusions rest on the sample above plus suite-wide greps, and they are stated with that scope.

Inventory (script output): 479 source files. Tests: unit 214 files / 54k lines, integration 189 / 44k lines,
e2e 128 specs / 37k lines, simulation 42 / 12.6k lines, 27 Maestro flows. The suite is 717 Playwright tests across the
standard projects; the 2026-12-06 nightly ran 622 passed and 95 skipped in 1.1 h, single worker, unsharded. Coverage is
unmeasured because no coverage provider is installed (Info; not re-reported).

## Findings

### H-01 — The quarantine-register parity guard's "stale entry" direction is a no-op; CG-23 has outlived its gate since #167

- Category: testing · Severity: Medium · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: high
- Location: `scripts/quarantine-register-parity.mjs:263` (`const gateFiles = [...sources.keys()].filter((file) => isScannableFile(file));`) → `:268` `findStaleEntries(registerEntries, gateFiles)`
- **Evidence:** `findStaleEntries` treats its second argument as "files that contain a gate". The CLI instead passes every scannable
  spec and test file, so an entry is only "stale" when its named file no longer exists. `gateStems` (the files that really contain
  a gate) is computed on the line before and is not used for this check.
- **Concrete escape:** known-gaps entry **23** ("Browser Forward re-entry … OPEN — quarantined `test.fixme`", gate site
  `e2e/navigation-history.spec.ts`). PR #167 (7951afdb, 2026-10-30) un-fixmed that test; it now runs ungated
  (`navigation-history.spec.ts:94`). The register still lists it as OPEN, and the guard reports "none stale".
- **Introduced by:** f5de4bb8 (2026-10-01). The helper's unit test (deleted in #95, see H-04) called `findStaleEntries` with a
  correct list, so it never exercised the CLI wiring.
- Current behaviour: the reverse check cannot fail while the named file exists. Expected: it fails when the named file has no gate call.
- Root cause: wrong variable passed in the CLI body.
- Consequence: the register (the declared source of truth for reduced coverage) drifts. Readers believe Forward navigation is
  broken and quarantined when it is fixed and tested. `e2e/README.md:140` claims both directions are enforced.
- **Proposed resolution:**
  1. Pass the gate files: `findStaleEntries(registerEntries, gateStems.map(s => s + '.spec.ts'))`, or change the helper to accept stems.
  2. Delete entry 23.
  3. Widen `GATE_CALL_PATTERNS` to `it.skip(`, `describe.skip(`, `test.describe.skip|fixme(`, `test.fail(`, `it.todo(`, `it.runIf(`.
  4. Scan `simulation/**/specs` and `core/**/__tests__` as well.
- Acceptance: with entry 23 present the script exits 1 naming it; after deletion it exits 0.
- Required tests: restore a small unit test for the CLI's composition (gate list → stale list), not only the helpers.
- Effort: S · Related: CG-23, H-04

### H-02 — The retry-report gate classifies "strict" assertions by title keywords, so most row-oracle tests can pass on a retry unflagged

- Category: testing · Severity: Medium · Target: T1
- Verification: STATIC-CONFIRMED (with CI evidence) · Confidence: high
- Location: `scripts/e2e-retry-report.mjs:30-40` (`STRICT_MARKERS`), `:73-76` `isStrict()`; `playwright.config.ts` `retries: process.env.CI ? 2 : 0`
- **Evidence:** a test counts as strict only if its title or tags contain `@p0`, `ceiling`, `oracle`, `800ms` and similar words.
  - Roughly 17 of about 576 `test(` titles in `e2e/*.spec.ts` carry a marker. This is approximate: multi-line titles and journey
    step names are missed, and journeys tagged `@p0` are covered.
  - 79 of 128 spec files assert SQLite row state (`queryRows`, `expectRows`, `expectOutbox`).
- **CI proof:** run 46664650194 (2026-12-01) printed
  `e2e-retry-report: [flake-class] W11.5 planning write-failure regressions › rejected goal rename keeps the editor and prior values; the retry updates once (attempts: failed → passed)`.
  That is a durable-state oracle ("updates once"), and the lane passed it. The underlying race was later fixed in #313.
- Current behaviour: about 95% of e2e tests may pass on attempt 2 or 3 without failing the gate.
  Expected: any test that asserts persisted state or a timing ceiling is strict.
- Root cause: lexical classification.
- Consequence: real durability races are absorbed by `retries: 2` on PR and main lanes, which is the exact case the gate exists to catch.
- **Proposed resolution (either):**
  - Invert the default: every retried pass fails the gate unless the test is annotated `test.info().annotations.push({type:'flake-tolerant'})`.
  - Or tag strictness structurally: the oracle helpers (`expectRows`, `expectOutbox`, `queryRows`) add a `strict` annotation when they run.
    The gate then reads `results[].annotations` from report.json.
- Acceptance: the W11.5 goal-rename retry above would fail the gate.
- Required tests: a unit test for the gate over a synthetic report: a retried test with the annotation fails; an annotated flake-tolerant one passes.
- Effort: S–M · Related: H-04

### H-03 — For the shipped local-only PWA, the only backup path (portable export → import) has no browser-level round trip of a realistic dataset

- Category: testing · Severity: High · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: high
- Location: `e2e/portable-backup.spec.ts:183-228`, `:230-276`, `:304-349`; `tests/integration/portableExportImport.test.ts:650-867`;
  `simulation/scenarios/longTermUser.ts:205`, `simulation/scenarios/composites.ts:168`; `e2e/fixtures/portable-backup-fixture.json`
- **What the browser lanes cover today:**
  - Import of a file holding 2 todos.
  - A rewards-only round trip.
  - A settings and theme file ("1 records were restored").
  - A 500-row calorie file that is exported but never imported.
- **What the integration test covers:** a strong 22-table round trip with row-level equality. It runs on better-sqlite3 in Node,
  not on wa-sqlite/OPFS, a Blob download or a web `<input type=file>` read.
- **What the simulation layer covers:** the "disaster recovery" and "new-device migration" scenarios explicitly defer the
  restore half to the cloud `@sync` lane (T3) and do not use the portable file.
- `e2e/fixtures/portable-backup-fixture.json` (scope 5, 12 tables) is referenced by no test. It is an orphan.
- Each browser import also reuses the same browser context after `clearDatabase()`, not a fresh profile.
- Current behaviour: no lane imports a multi-section, months-long export through the real browser stack into a fresh profile.
- Root cause: the round-trip contract was proven at integration level, and the browser lane was built for the UI flow.
- **Consequence:** under T1 a device change or browser-storage loss is recoverable only through this file. Browser-only failure
  modes would reach users unnoticed:
  - large JSON parse or memory limits in the tab;
  - OPFS transaction size or time for many thousands of rows;
  - file-reader limits;
  - wa-sqlite type affinity differing from better-sqlite3.
- **Proposed resolution:** add an e2e journey `e2e/journeys/portable-new-device.spec.ts` (`@p0`):
  1. Seed `HEAVY` (or the integration `seedMature` shape through the SQL harness).
  2. Export through the UI and capture the download.
  3. Open a **new BrowserContext**, import the file, and assert per-table `COUNT(*)` and a checksum of the `SELECT *` dump for all
     22 `BACKUP_ENTITIES` plus the reward tables, compared with the source.
  4. Spot-check one surface per section and assert that a reload keeps the data.

  Delete or wire up the orphan fixture.

- Acceptance: the journey runs on PRs, finishes in under 2 min, and fails if any entity row is dropped or altered.
- Required tests: the journey above, plus a size case near realistic upper bounds (for example 20k rows) marked slow and run nightly.
- Effort: M · Related: H-13, `portableLargeDataset.test.ts`

### H-04 — The test-gating scripts have no tests, and the register cites deleted tests

- Category: testing / docs · Severity: Medium · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: high
- Location: aac4b37c (#95, 2026-10-28) deleted `tests/quarantineRegisterParity.test.ts`, `tests/e2eRetryReport.test.ts`,
  `tests/journeyLabelParity.test.ts`, `tests/ciLaneIntegrity.test.ts`, `tests/web-lifecycle.test.ts`, `tests/qaNativeProvision.test.ts` and others.
- **Evidence:**
  - The CI-gating scripts `quarantine-register-parity.mjs`, `e2e-retry-report.mjs`, `journey-label-parity.mjs` and `qa-impact.mjs` now have no unit coverage.
  - H-01 is a live defect in one of them, introduced earlier and never caught.
  - known-gaps CG-8 still says "Parser unit-tested in `tests/journeyLabelParity.test.ts`".
  - CG-9 cites the `web-lifecycle` spec, and the W10 note cites `tests/qaNativeProvision.test.ts`; both files are gone.
- Consequence: the gates' correctness is assumed, not proven, and the register misleads.
- Proposed resolution: restore small behavioural tests for the four gate scripts, each with one negative case. Fix the three register citations.
- Acceptance: each gate script has a test that fails when its core check is disabled.
- Effort: S · Related: H-01, H-02

### H-05 — The `pwa` lane does not run on PRs, and the real two-build shell-upgrade proof (AUD-SH05-A) runs in no workflow

- Category: testing · Severity: Medium · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: high
- Location:
  - `.github/workflows/ci.yml`: the PR lane runs `visual`, `journeys` and the sharded `chromium` project. `--project=pwa` appears
    only in the main-push step (`if: github.event_name != 'pull_request'`) and in nightly.
  - `e2e/pwa-shell-upgrade.spec.ts:86` skips unless `E2E_SHELL_B_READY=1`.
  - `npm run e2e:shell-upgrade` is referenced by no workflow.
- **Evidence:** known-gaps 8a marks the shell upgrade "CLOSED by `e2e:shell-upgrade`", yet in CI its three cases always skip.
  PWA defects #293 and #294 were fixed in November, and the same "PR lane misses a project" pattern turned main red in #308,
  which #312 fixed for journeys only.
- Consequence: a PR that breaks offline boot, the update banner, the flush-before-reload logic or shell revisioning merges green.
  The regression surfaces only on main, or never (shell upgrade). This is the T1 update and delivery mechanism; a stranded shell
  keeps users on an old build.
- **Proposed resolution:**
  1. Add `--project=pwa` to the PR lane (about 2 min per the lead's targeted run: 12 tests in 2.1 min).
  2. Add an `e2e:shell-upgrade` step to the main and nightly lanes, after `build:e2e`.
  3. Re-word 8a as "closed by an on-demand lane, not automated" until step 2 lands.
- Acceptance: the PR CI shows pwa results; the main CI shows three executed (not skipped) shell-upgrade cases.
- Effort: S · Related: CG-7, AUD-SH05-A

### H-06 — No E2E lane runs the shipped production configuration (Supabase env present, cloud flag unset)

- Category: testing · Severity: Medium · Target: T1 (T3 latent)
- Verification: STATIC-CONFIRMED (lane composition); risk is INFERENCE · Confidence: medium
- Location: `scripts/build-dist-e2e.mjs` (strips `EXPO_PUBLIC_SUPABASE_*` and fails on any `supabase.co` leak),
  `scripts/build-dist-sync.mjs:40-42` (sets `EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED: 'true'`), `e2e/local-only-mode.spec.ts`
- **Evidence:** the production bundle the lead captured (`prod-entry.js`) contains one real `https://<redacted>.supabase.co` host.
  Production therefore ships Supabase env with the cloud flag unset.
  - `local-only-mode.spec.ts` proves "no Supabase requests" only on a build with no Supabase URL at all. It would pass even if the flag gate were bypassed.
  - The gate itself is centralised in `lib/supabase.ts` (the only reader of the env) and unit-tested by `tests/cloudAccountSupabaseGate.test.ts`.
  - That unit test cannot verify Metro inlining of `process.env.EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED`.
- Consequence: a regression in how the flag is inlined or gated would make every T1 user's boot call a paused backend (the
  #308 symptoms), and no lane would see it.
- Proposed resolution: add a `dist-prodshape` export built with a dummy non-routable Supabase URL and key and **no** flag. Run
  `local-only-mode.spec.ts` against it (PR lane, one spec) and assert zero `*.supabase.*` requests.
- Acceptance: flipping the gate in `lib/supabase.ts` to ignore the flag makes this lane fail.
- Effort: S–M · Related: #308, #321

### H-07 — `qa:impact` can omit every web Playwright gate for UI changes (including the T1 portable UI)

- Category: testing / process · Severity: Medium · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: high
- Location: `scripts/qa-impact.mjs` `buildImpactPlan` (default gates apply only when some file is unmatched); `qa/impact-map.json`
  rule `native-ui-and-persistence`; `docs/testing/autonomous-qa.md`
- **Evidence (output of `agent-H-impact-plan.mjs`):**
  - `features/settings/SettingsPortableSection.tsx` → gates `qa:fast, qa:integration, qa:native:smoke, qa:native:targeted`.
    That is no Playwright gate, and the native gates are environment-blocked on this host (H-09).
  - `features/todos/TodosScreen.tsx` and `HabitsScreen.tsx` → only `e2e:journeys:p0` (the chromium `todos.spec` is not run).
  - `core/portable/portableImport.ts` and `public/sw.js` → match no rule and fall back to `qa:fast, qa:full`, which is safe.
- Consequence: agents following the documented autonomous-QA flow verify portable and settings UI changes with no browser test.
  This conflicts with the global "runtime evidence" rule. CI still runs everything on PRs, so the impact is local verification quality.
- Proposed resolution: add web gates (`e2e` chromium specs for the touched section, plus `npm run build:e2e`) to the
  `native-ui-and-persistence`, `todos`, `habits` and `calories` rules. Add explicit rules for `core/portable/**`,
  `features/settings/SettingsPortable*`, `core/pwa/**` and `public/sw.js` that name `e2e/portable-backup.spec.ts` and
  `--project=pwa`. Make `qa:impact --validate` assert that every rule matching `**/*.tsx` includes at least one Playwright gate.
- Effort: S · Related: H-03, H-05

### H-08 — `workers: 1` and per-test `clearDatabase()` make the browser suite 1.1 h serial; the stated OPFS rationale contradicts the repo's own journey

- Category: performance (test) · Severity: Medium · Target: T1
- Verification: NEEDS-RUNTIME · Confidence: medium
- Location: `playwright.config.ts` (`workers: 1`, comment on the cross-project reset race); `e2e/README.md:144`; `AGENTS.md:360`; `e2e/journeys/two-tabs.spec.ts:81-89`
- **Evidence:**
  - The rationale given is "parallel workers hit the same OPFS SQLite lock on localhost:8081 and time out".
  - `two-tabs.spec.ts` step 3 asserts that "a fresh context on the same origin loads cleanly (the lock, not the build, blocks tab two)"
    because a new BrowserContext has its own storage partition. Every Playwright test, and every worker, gets a new context.
  - No evidence of worker contention was found: `parallel-headless-hardening.md` concerns parallel branches, and its one
    parallel-port attempt failed on shared artifact paths, not OPFS.
  - Separately, 70 of 107 chromium specs call `clearDatabase()` in `beforeEach`: boot, harness navigation, OPFS wipe, re-boot.
    That costs two app boots per test in a context whose OPFS is already empty.
  - Measured cost: nightly `npm run e2e` takes 1.1 h unsharded; PR feedback needs 4 sharded runners (~21 min).
- Consequence: slow feedback and expensive CI, and pressure to keep lanes off PRs (H-05).
- **Proposed resolution (experiment, then decide):**
  1. Run `npx playwright test --project=chromium --workers=4` locally three times and compare failures with `--workers=1`.
  2. Move timing-ceiling specs (D14 budgets, `three-months-in`, `habits-w7` HEAVY) into a serial project.
  3. Make `clearDatabase()` a no-op when the context is fresh (no prior navigation), or drop it from `beforeEach` where the spec uses the default page fixture.
- Acceptance: the chromium project passes with `--workers≥2` on three consecutive runs and wall-clock time falls proportionally.
- Effort: M · Related: CG-15

### H-09 — Native is effectively untested: no CI lane, Android last green in Sept/Oct, iOS never certified

- Category: testing · Severity: High (T2) / Info (T1) · Target: T2
- Verification: STATIC-CONFIRMED (evidence dating) · Confidence: high
- Location: `.maestro/flows/*` (27 flows); `.eas/workflows/native-e2e.yml`; `.github/workflows/ios-native-e2e.yml`; `simulation-output/native/`; known-gaps capability gap 1
- **Android evidence:**
  - Latest PASS reports in the main checkout: 2026-09-24 (smoke, persistence, lifecycle on Nitro_API_36).
  - A worktree holds a 2026-10-14 portable-backup PASS.
  - Every later report (2026-09-28 → 2026-10-19) is `BLOCKED/ENVIRONMENT`: no booted emulator, wrong API level, or a dirty tree.
  - `.agent/execplans/cx-workout-audit.md` (2026-11-24) records native smoke stopping at preflight with "Maestro unavailable".
- **iOS evidence:**
  - The GitHub Actions lane has 224 runs since 2026-09-25: 220 skipped (label-gated) and 4 cancelled. None completed.
  - The last completed iOS runs documented in `docs/analysis/external-blocker-closure-final-report.md` and
    `docs/ui-ux/v3-audit/post-w17-overnight/NATIVE-CERTIFICATION.md` were 10/13 PASS with 3 failing. They were not certified,
    and those run IDs now return 404.
- **EAS:** blocked (no repository link, plan excludes Maestro).
- Roughly 130 PRs merged since the last green Android run (#200 → #330), including local-only mode, draft guards and the v2 UI.
- Static check: the Maestro text selectors still resolve to app strings. 103 of 105 literal selectors are found; the other 2 are JSX
  line-wrap false positives. So flows are probably not textually rotten, but they are unexecuted.
- Consequence: T2 store readiness has no current native runtime evidence, and native-only paths (notifications, WAL SQLite,
  document picker export/import) are unverified on current source.
- Proposed resolution: before any T2 milestone, run `qa:native:android` (smoke, persistence, lifecycle, portable-backup) on a
  clean tree at the release SHA and record it. Fix the 3 iOS failures. Consider a scheduled self-hosted or Linux Android-emulator
  job running `native-smoke` + `portable-backup` weekly.
- Acceptance: a dated PASS report at the T2 candidate SHA for both platforms.
- Effort: M–L · Related: capability gap 1, P1

### H-10 — Load sensitivity persists beyond the CG-9 fix: the unit tier keeps the 5 s default for subprocess and heavy-import tests

- Category: reliability (test) · Severity: Low · Target: T1
- Verification: STATIC-CONFIRMED + lead runtime logs · Confidence: high
- Location: `vitest.config.ts` (the `unit` project sets no `testTimeout`); `tests/vercelIgnoreBuild.test.ts` (about 7 `git`
  spawns plus `sh` per test); `tests/portableExportSize.test.ts`; `tests/backupGenerationSchemaGuard.test.ts`;
  `tests/auditRuntimeDeps.test.ts`; `tests/restore.coordinator.test.ts:216` (`beforeAll` module re-import)
- **Evidence:**
  - Lead's Node 24 loaded run: 10 timeouts (vercelIgnoreBuild ×9, portableExportSize ×1).
  - Lead's pinned Node 22 run, under heavy host load from concurrent audit agents (494 s): exactly 24 failures, all timeouts.
    15 hit the unit 5 s bound, 6 the integration 15 s bound, 1 a 10 s bound, and 1 the 30 s `beforeAll` hook in restore.coordinator,
    which skipped 20 tests.
  - Idle run: green, 48.5 s. The files pass in isolation (12/12 in 9.4 s).
- Consequence: local runs on a busy Windows host go red with no product cause, which normalises red runs. CI runners are unaffected.
- Proposed resolution: give the unit project a `testTimeout` of 15 000 and `hookTimeout` of 60 000, or set per-file
  `describe(..., { timeout: 30_000 })` on the spawn-based files. Optionally move script and process tests into a separate
  `scripts` Vitest project. Add a note to CG-9 that the class persists in the unit tier and at the integration bound under heavy load.
- Effort: S · Related: CG-9

### H-11 — About 106 of 128 specs run on the real wall clock in a single non-DST zone; there is no DST browser lane and `qa:timezones` is not in CI

- Category: testing (determinism) · Severity: Medium · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: high
- Location: `playwright.config.ts` (`timezoneId: 'Asia/Manila'`); 22 specs use `installClock`/`page.clock`; `scripts/qa-timezones.mjs`
  (4 test files, 5 zones, not in any workflow); `ci.yml:109` ("Full TZ/DST matrix is TST-001", never implemented)
- **Evidence of calendar dependence:**
  - CG-14 skips on Sundays.
  - The W10 note records a Monday-only TEST_BUG in `workout-w9.spec.ts`.
  - PR CI runs at any hour, so a spec straddling Manila midnight (16:00 UTC) can flip.
- **DST coverage:** in-process TZ switching works and is guarded (`tests/time.test.ts:95-99` asserts EDT and EST offsets).
  `recurrenceCalendarDst.test.ts` walks 2 years across 4 zones but has no per-zone applied-offset check. No browser or journey
  test runs in a DST zone.
- Consequence: weekday- and day-boundary bugs show up as intermittent "flakes", and DST-day UI behaviour (day rollover, week
  strips, reminders on web) is unexercised.
- **Proposed resolution:**
  1. Run `qa:timezones` in the `quality` job (about 1 min).
  2. Add a nightly Playwright run of the day-rollover and date-sensitive specs under `timezoneId: 'America/New_York'` with
     `installClock` on a DST-transition date.
  3. Default the chromium project to a fixed clock (a Tuesday at 10:00 local) via a fixture, opting out only where real time is needed.
  4. Add a zone-applied assertion to `recurrenceCalendarDst.test.ts`.
- Effort: M · Related: CG-14, TST-001

### H-12 — Unit "source-pin" tests and hand-mocked SQL tests assert implementation text instead of behaviour

- Category: maintainability / testing · Severity: Low · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: high
- **Source pins:**
  - At least 13 unit files regex `.tsx` source in place of component tests (no React renderer is installed). Examples:
    `tests/caloriesFractionalPrefillWiring.test.ts` (`expect(source).toMatch(/setProtein\(draft\.protein\)/)`),
    `tests/habitsScreenDayRollover.test.ts`, `tests/quickCaptureCalorieCatalogWiring.test.ts`, `tests/caloriesSurfaceDayRolloverMemo.test.ts`,
    and the `*Contrast.test.ts` files.
  - They break on reformatting and pass when the matched text exists but behaviour is broken (dead code, wrong branch).
- **Hand-mocked data tests:**
  - About 15 files (~7,500 lines: `todos.data`, `calories.data`, `habits.data`, `workout.data`, `pomodoro.data` and others) mock
    `getDatabase` with order-sensitive `mockResolvedValueOnce` queues.
  - They contain 27 `expect.stringContaining('UPDATE|INSERT|…')` assertions on SQL text.
  - These duplicate the real-SQLite integration project (189 files) at lower fidelity; `todos.data.test.ts:55-59` says the queues are fragile.
- **Orphan model:** `simulation/scenarios/habitReminderActions.ts` re-implements the reminder action-key formats and is imported by nothing.
- **Domain exports called only from `.tsx`, with no test at all:** `pickNextBestAction`, `formatTodayHeading`, `listEmptyStateCtas`
  (overview); `compareTodosByNextUp` (projects); `parseSummaryPayload` and `parsePlanPayload` (weekly-review history);
  `buildFrequentFoods` (calories). This conflicts with the CLAUDE.md rule "every domain function has a Vitest test".
  Other "unreferenced" exports (`applyRemote*`, `validate*Input`) are reached through integration paths and are not counted.
- Proposed resolution: add unit tests for the listed domain functions. Freeze new source-pin tests: extract the derivation into
  a hook or pure function and test that, as `habitsScreenDerivations` already does. Migrate the hand-mocked SQL assertions to
  integration tests opportunistically. Delete the orphan model.
- Effort: M (incremental)

### H-13 — E2E interactions use `force: true` 231 times, and the global fixture never fails a test on an uncaught page error

- Category: testing · Severity: Low · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: medium
- Location: `e2e/todos.spec.ts` (28 uses, for example the linked-action editor at `:105-132`), `e2e/command.spec.ts` (17), 40 files in total;
  81 structural `locator('..')` or XPath uses; `e2e/fixtures.ts` (records `pageerror` only for failure diagnostics)
- **Evidence:** `click({ force: true })` skips Playwright's visible, enabled, stable and receives-events checks. A control
  covered by an overlay or disabled for real users still "works" in the test. Uncaught exceptions during feature tests are
  ignored unless the spec opts in; only `local-only-mode`, `web-console-warnings` and the journeys check them.
- Proposed resolution: make the fixture fail on any `pageerror` (with an allowlist), and burn down `force: true` file by file, starting with todos and command.
- Effort: M

### H-14 — Fixed sleeps gate assertions in gating specs; the a11y section audit can pass on a not-yet-rendered DOM

- Category: testing · Severity: Low · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: medium
- Location: 144 `waitForTimeout` calls across 42 files; most are in the opt-in audit instruments, but gating specs include
  `e2e/a11y.spec.ts` (26 calls, `:33` `goToTab` then `waitForTimeout(1500)` then audit), `secondary-surfaces-p21b`, `pwa-update`
  and `planning-w12`.
- **Evidence:** `auditSections` asserts only empty violation arrays and never that the target section actually rendered, on an
  empty database. This is mitigated by `a11y-audit-contract.spec.ts` (which proves the auditor can fail) and `v2-surfaces-aa`
  (which audits a seeded TYPICAL state). Negative "nothing else happens" sleeps (pwa-update load counts) are legitimate.
- Proposed resolution: replace readiness sleeps with a section-ready locator wait, and assert a minimum inspected-node count from `auditPage`.
- Effort: S

### H-15 — Windows (win32) visual goldens are stale for 7 cases, so the documented Windows `npm run e2e` / `visual` lane is red

- Category: testing · Severity: Low · Target: T1
- Verification: INFERENCE (could not run visual) · Confidence: medium
- **Evidence:** the linux goldens were updated in #235 (todos quick-add glyph) for `todos-390-dark`, `todos-390-light`,
  `todos-empty-360-light`, `todos-heavy-1280-light` and `todos-long-title-390-light`, and in #308 for `settings-backup-390-light`
  (a 16,282 px diff in CI run 46664650194). The win32 copies remain at 5b4da3e2 (2026-11-16). `focus-idle` and `habits` also
  differ by commit but predate the 11-16 regeneration.
- Consequence: local full batteries on the documented Windows host fail visual cases with no product cause.
- Proposed resolution: regenerate the win32 goldens (`npm run visual:update` on Windows). Add a check that a PR touching a
  `-linux.png` golden touches its `-win32.png` pair, or drop Windows as a golden host.
- Effort: S · Related: CG-10

### H-16 — Every test gate is advisory: `main` is unprotected and nightly is all `continue-on-error`

- Category: ops / testing · Severity: Medium · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: high
- **Evidence:**
  - `gh api …/branches/main/protection` returns 404 "Branch not protected". The only ruleset, "Protect Main", has `enforcement: disabled`.
  - Of 83 failed PR runs between 2026-10-29 and 2026-12-04, 72 failed the visual step (late Oct, merged anyway: "five W15 cases already failing on main") and 29 failed the dependency audit.
  - Every nightly step uses `continue-on-error`, so the scheduled run always shows success. The latest one did pass: 622 passed / 95 skipped, 23/23 scenarios, journeys-sync 54 passed.
- Consequence: red is normal, so a real test failure looks like the usual audit red. The parity, retry and visual gates do not prevent merges.
- Proposed resolution: hand this to Agent I (CI): require `quality` minus the audit, the e2e shards and the visual step, and add nightly failure notification.
- Effort: S · Related: Agent I scope

## Known-gaps register review

| Entry              | Status claimed | Assessment                                                                                                                                                                                                      |
| ------------------ | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CG-1 … CG-7, CG-11 | CLOSED         | Plausible: their fixes and tests exist.                                                                                                                                                                         |
| CG-8               | CLOSED (guard) | Guard exists and is wired into CI; the cited unit test was deleted (H-04).                                                                                                                                      |
| CG-9               | CLOSED         | Fixed for its scope, but the class persists in the unit tier and under heavy load (H-10). Add a note.                                                                                                           |
| CG-10              | OPEN flake     | No visual failure other than the legitimate #308 change across PR runs since 2026-10-31; `todos-390-dark` linux golden was regenerated 11-20. Likely stale: re-verify and close, or re-date.                    |
| 8a shell upgrade   | CLOSED         | Overstated: the lane runs in no workflow (H-05).                                                                                                                                                                |
| 1 native           | —              | Text is dated (Aug–Sep); add Oct–Nov BLOCKED status and iOS 10/13 (H-09).                                                                                                                                       |
| 23 Forward nav     | OPEN           | **Stale**: fixed in #167 (H-01).                                                                                                                                                                                |
| 21, 22, 24–26, P4  | —              | Numbering out of order; entries 24–26 and P4 sit under "Environment notes (not gaps)". Structure needs tidying.                                                                                                 |
| Missing entries    | —              | The 95 skipped standard-lane tests are registered as lanes. Not registered as gaps: "no DST browser lane" (H-11), "native not in CI" beyond capability gap 1, "no browser portable round trip at scale" (H-03). |

## Checked and found sound

- Every current `test.fixme`, `test.skip` and `describe.skipIf` gate site (about 28 files) is registered with a structured
  `**Gate site:**` entry. No `.only`, `it.fails`, `test.fail` or `.todo` exists in the suite. `forbidOnly` is set on CI.
- Integration harness: real bootstrap DDL plus the full migration chain on better-sqlite3, a fresh database per test via
  `vi.resetModules`, a per-call deterministic `expo-crypto` counter (no id collisions), and bigint normalisation.
- `portableExportImport.test.ts` is a strong oracle: it proves export is read-only, writes nothing before confirm, gives
  row-level equality across 22 tables and checks feature-level equivalences. `backupInventoryCoherence.test.ts` keeps the entity lists aligned.
- `softDelete.test.ts` traces prepared statements to prove no `DELETE` and a guarded `UPDATE … deleted_at`;
  `storageWriteFailure` and `constraints` assert real engine rollback and uniqueness.
- Journeys (for example `a-tuesday`) use row, negative and cross-surface oracles and a fake clock; `two-tabs` asserts the lock
  outcome in both directions. Journey contexts inherit `timezoneId`/`locale` (Playwright 1.59 `_setupArtifacts` is `all-hooks-included`).
- The simulation oracle contract fails empty expectations and swallowed reads, with negative controls in `oracleIntegrity.spec.ts`.
  The corpus seeder avoids `Math.random`.
- `a11y-audit-contract.spec.ts` proves the contrast auditor flags real failures; `v2-surfaces-aa` audits a seeded state.
- The visual lane has `retries: 0`, platform-scoped goldens, and readiness self-checks that fail closed (`visual-regression.spec.ts:715+`).
- Recent test-only PRs: #298 added a settled-state assertion; #310 moved restore-gate assertions into a helper with a
  local-only branch (no assertions dropped); #317 waits for the async XP award before reading the ledger. None weakened an oracle.
- Maestro selectors match current app strings (H-09). `qa/impact-map.json` file references resolve (the "missing" ones are globs and labels).
- `vi.stubEnv('TZ')` really switches zone on this Node (`time.test.ts:95-99` guard).

## Doc/code drift noticed

- `e2e/README.md:140`: the parity guard does not enforce the reverse direction (H-01).
- `e2e/README.md:144` and `AGENTS.md:360` (OPFS lock rationale for `workers: 1`) are contradicted by `two-tabs.spec.ts:81-89` (H-08).
- known-gaps CG-8, CG-9 and the W10 note cite deleted tests (H-04); entry 23 is stale (H-01).
- `ci.yml:109` promises a "Full TZ/DST matrix (TST-001)" that does not exist.
- CLAUDE.md says not to add `data-testid` for E2E, yet `testID="portable-last-export"` (`SettingsPortableSection.tsx:297`) and
  `testID="settings-local-only-backup"` (`SettingsLocalOnlyBackupSection.tsx:28`) were added and are used by specs.
- CLAUDE.md "Every new `*.domain.ts` function needs a Vitest test" is unmet for 7 UI-only domain exports (H-12).
- `e2e/fixtures/portable-backup-fixture.json` is unreferenced.

## Open questions / needs runtime verification

- H-08: does `--workers=4` on the chromium project pass three runs in a row? How much time does a fresh-context no-op `clearDatabase` save?
- H-15: run `npm run visual` on Windows to confirm the 7 stale win32 goldens.
- H-06: does a build with Supabase env and no flag issue zero `*.supabase.*` requests in a browser?
- H-03: how long does a browser import of a `seedMature`-sized file take, and how much memory does it use on OPFS?
- CG-10: confirm on two consecutive hosted runs and close.

## Test-improvement strategy (prioritised)

1. **Protect the T1 safety net (this week).**
   - Add `e2e/journeys/portable-new-device.spec.ts` (`@p0`): HEAVY seed, UI export, **new context**, import, per-table
     count and dump-checksum parity for every `BACKUP_SNAPSHOT_ENTITIES` table, reload persistence (H-03).
   - Add a nightly 20k-row variant.
   - Add `--project=pwa` to the PR lane and `e2e:shell-upgrade` to main and nightly (H-05).
   - Add a production-shape `local-only-mode` lane (H-06).
2. **Make the gates honest (S each).**
   - Fix the parity CLI and delete CG-23 (H-01).
   - Annotation-driven strictness in the retry gate (H-02).
   - Restore behavioural tests for the four gate scripts (H-04).
   - Add Playwright gates to the UI rules in the impact map, with a validator rule (H-07).
   - Ask Agent I and the owner to enable required checks (H-16).
3. **Determinism.**
   - `qa:timezones` in `quality`.
   - A default fixed clock fixture for the chromium project.
   - A nightly `America/New_York` DST-date run of the day-rollover specs (`todos-day-rollover`, `habits-day-rollover`,
     `past-midnight-*`, `overview-today-integrity`, `weekly-review-stale-week`) (H-11).
   - A unit-project timeout of 15 s and `hookTimeout` of 60 s (H-10).
   - Fail on `pageerror` in the fixture (H-13).
4. **Speed (measure first).**
   - The `--workers` experiment, with timing-budget specs in a serial project, and a fresh-context no-op `clearDatabase` (H-08).
     Target: chromium suite in under 15 min on one runner.
   - Seed the MATURE corpus once per Vitest run (serialise a better-sqlite3 snapshot and reuse it in
     `corpus*`/`portableLargeDataset`), saving about 60–80 s of the slowest files.
   - Move subprocess tests (`vercelIgnoreBuild`, `auditRuntimeDeps`, `backupGenerationSchemaGuard`) into a `scripts` project.
5. **Close real coverage holes.**
   - Unit tests for `pickNextBestAction`, `formatTodayHeading`, `listEmptyStateCtas`, `compareTodosByNextUp`,
     `parseSummaryPayload`/`parsePlanPayload` and `buildFrequentFoods`.
   - Assert `ALL_TABLES` equals `BACKUP_ENTITIES` and require at least one seeded row per entity in `portableExportImport.test.ts`,
     so a new entity cannot silently skip the round trip.
   - Add soft-delete tests for the newer synced tables (projects, goals, daily_plans, custom_exercises, body_weight_entries,
     linked_action_rules) if they are not already covered by entity-specific files.
6. **Native before T2.** Clean-tree Android run of smoke, persistence, lifecycle and portable-backup at the candidate SHA; fix the 3 failing iOS flows; schedule a weekly Android emulator smoke (H-09).
7. **Hygiene.**
   - Regenerate the win32 goldens and add a pair check (H-15).
   - Burn down `force: true` and structural selectors in `todos.spec` and `command.spec` (H-13).
   - Replace readiness sleeps (H-14).
   - Freeze new source-pin tests and migrate hand-mocked SQL tests to integration (H-12).
   - Tidy register numbering and close or re-date CG-10.
