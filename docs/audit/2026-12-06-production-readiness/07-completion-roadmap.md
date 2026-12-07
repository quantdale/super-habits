# 07 — Completion roadmap and work packages

Read [`10-agent-execution-protocol.md`](10-agent-execution-protocol.md) before
starting any work package (WP). Finding IDs refer to
[`03-findings-register.md`](03-findings-register.md). Detailed evidence and
alternatives are in `evidence/domain-*.md` under the finding's source ID.

## Strategy

- **Order by risk to user data, then by what unblocks verification.** The T1
  release blockers are about the only recovery path (RC-1/RC-2) and about
  untested code reaching production (RC-3). They come first.
- **Keep the architecture.** The layering, the SQLite-first model, the outbox
  and the backup code are sound and heavily tested. No rewrite is
  recommended. The large modules (RA-MNT-01) are split only where a WP
  already touches them.
- **One WP, one PR**, unless a WP says "together with". Each PR carries its
  test, and the test must fail on the pre-fix commit (repo convention since
  #326).
- **Do not touch** without a WP: `core/backup/generations/**`, the Supabase
  migrations, the portable file format version, the cloud/account code
  paths (T3), the Pomodoro resume policy, or UTC backup filenames.
- **Owner approval required** where marked **OWNER**. Never infer approval
  from this document.
- **Parallel-safe groups** are listed per phase. WPs that edit the same
  files are never run in parallel. In particular, WP-01/02/06 all touch
  `core/sync` or `core/portable`, so they are serial.

```
Phase 0 (docs truth) ──► Phase 1 (T1 recovery path) ──► Phase 2 (gating/CI/tests) ──► T1 QUALIFICATION
                              │                                │
                              └──► Phase 3 (data correctness) ─┴──► Phase 4 (UX/perf/a11y) ──► Phase 5 (deps/ops)
Phase 6 (T2 native) needs Phases 1–3 and owner store items.   Phase 7 (T3 cloud) needs an owner decision.
```

T1 qualification ([`08-qualification-strategy.md`](08-qualification-strategy.md))
requires WP-00, WP-01, WP-02 (part A plus the recorded part-B decision), WP-03,
WP-04, WP-08, WP-09, WP-10, WP-12, WP-14, WP-20, WP-30, WP-35, the owner
decisions in WP-05 and WP-53, and every `Blocks: T1` finding resolved or waived.
This is the same list as the T1 verdict in
[`06-readiness-gap-analysis.md`](06-readiness-gap-analysis.md).

---

## Phase 0 — Documentation truth (no behaviour change)

### WP-00 — Correct the agent-facing docs and restore a doc-consistency guard

- **Findings:** RA-DOC-01, RA-DOC-03, plus doc-drift notes in every
  `evidence/domain-*.md`.
- **Owner:** none needed for factual corrections. Retiring or bannering
  historical docs is reversible but must be listed in the PR.
- **Tasks:**
  1. `CLAUDE.md`: schema version **27**, next block `if (version < 28)`.
     Bootstrap order as in `core/providers/AppProviders.tsx` (SW registration
     at `:143` first, then the Web Locks DB-ownership claim, then
     `initializeDatabase()`, …). Add `EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED` as the first
     environment flag (opt-in, unset = local-only). Fix the ID-prefix list
     (add `sset`, `wplan`, `wover`, `bw`, `cex`, `proj`, `goal`, `dplan`,
     `wrev`, `link`, `gxp`, `cmd`). Note that native uses a second read
     connection (per RA-DATA-04) so the single-connection wording is accurate.
  2. `AGENTS.md`: `:197` (CACHE_VERSION is generated, never bumped by hand),
     `:171-179` (bootstrap order), `:321` (`npm run e2e` = chromium, journeys,
     pwa, visual), `:462-480` (four CI jobs; current PR lane), `:166`
     (`remoteMode` is not the gate; `supabase === null` is — see RA-DATA-09),
     and remove the claim that `tests/agentDocConsistency.test.ts` exists.
  3. `public/sw.js:5` header comment: remove "Bump CACHE_VERSION".
  4. `README.md:5,202-209,226`: local-only product description; cloud needs
     the flag; handoff date.
  5. `docs/HANDOFF.md`: "weekday" → daily cron; "issue #23" → known-gaps
     §23, **already fixed by #167** (`e2e/navigation-history.spec.ts:94`
     runs); the `.agent/execplans` rule (they are tracked and CI-validated);
     add a "Repository state" section (branch protection off, unarchived
     OpenSpec changes, worktrees, stash, PR #194 superseded by #193); note
     that nightly lanes are `continue-on-error`.
  6. `docs/testing/known-gaps.md`: §23 → CLOSED (#167); line ~292 (a flush
     with no client now keeps records); CG-8/CG-9/W10 citations of tests
     deleted in #95; add CG entries for RA-BKP-01 and RA-TST-10.
  7. Banner as historical: `docs/master-context.md`, `docs/master-context/*`,
     `docs/knowledge-base/PROJECT_STRUCTURE_MAP.md`, `docs/working-rules.md`
     (its `build:web` → `e2e` instruction is unsafe), `docs/repo-map.md`. Remove
     the filler stub at `docs/PROJECT_STRUCTURE_MAP.md:3-7`.
  8. Restore a **doc-consistency test** (`tests/agentDocConsistency.test.ts`)
     that derives values from code (`EXPECTED_SCHEMA_VERSION` in
     `core/db/client.ts`, the projects in the `package.json` `e2e` script,
     the `ci.yml` cron and job names) and asserts the same values in `CLAUDE.md`,
     `AGENTS.md`, `docs/HANDOFF.md`, and `.cursor/rules/superhabits-rules.mdc`.
- **Acceptance:** every row of the drift table in `evidence/domain-I.md`
  (I-06) is fixed or its file bannered. The new test fails if `CLAUDE.md`
  says 25. `npm run brand:inventory` and `qa:fast` pass.
- **Tests:** the new doc-consistency test; `npm run qa:fast`.
- **Parallel:** safe with everything except WP-13 (both edit known-gaps).

---

## Phase 1 — T1 recovery path (release-blocking)

### WP-01 — Portable import works after settings changes · RA-BKP-01 (Critical)

- **Files:** `core/backup/backupRestore.ts` (leave `isDeviceEmptyForRestore`
  unchanged for cloud), `core/auth/account.data.ts`
  (`inspectLocalAccountDataState`: add a per-entity outbox count),
  `core/portable/portableImport.ts` (`preparePortableImport` ~`:182`,
  in-transaction re-check ~~`:323`, `confirmPortableImport`),
  `features/settings/SettingsPortableSection.tsx` (~~`:60`).
- **Tasks:** add `isDeviceEmptyForPortableImport(local)`, which ignores outbox
  rows with `entity = 'user_backup_settings'`. Use it in the three
  portable call sites. Inside the import transaction, delete those settings
  outbox rows when no owner is bound (the import sets `backupDirty='1'`, and
  backfill recaptures settings if cloud is ever enabled).
- **Acceptance:** on a fresh local-only profile, changing the theme mode or
  slot, pomodoro defaults, calorie goal, or reminder prefs leaves Import
  enabled. Import applies the file's settings. Afterwards there are zero
  unowned `user_backup_settings` outbox rows. A device with any entity row
  (active or tombstoned) is still blocked (D10 unchanged).
- **Tests:** integration (`enqueueBackupSettingsRecord` → prepare `ready` →
  confirm `restored` → outbox assertion; tombstone still blocks); e2e in
  WP-03 (tap Dark, then import succeeds); keep `evidence/b01-repro.cjs.txt` behaviour as
  the e2e scenario.
- **Prerequisite:** none. **Do first.**

### WP-02 — Outbox policy for local-only builds · RA-DATA-01, RA-DATA-02, RA-DATA-09

- **Part A (no owner needed):** make startup hydrate O(N) (index the
  in-memory queue by `entity:id` instead of a linear search per row) in
  `core/sync/sync.engine.ts`. Skip the per-write owner aggregates (A-02) when
  `!isSupabaseConfigured()`. Remove or rename the dead `remoteMode` switch,
  or wire it to the real gate.
- **Part B (OWNER/architect decision — record in HANDOFF):** choose one.
  - **B1 (recommended):** while `isCloudAccountEnabled()` is false, record
    writes without appending outbox rows. On first enable, rely on
    `core/backup/backupBackfill.ts` to capture the full dataset. This changes
    invariant 2 for T1 builds; update `CLAUDE.md` and add a migration-free
    one-time cleanup of accumulated unowned rows.
  - **B2:** keep today's behaviour (`sync_outbox` already coalesces to one row
    per `entity, id` via its primary key). Growth then tracks the number of
    distinct entities ever written, which part A makes cheap to hydrate.
    Accept the storage and export-size cost.
- **Acceptance:** cold-start hydrate scales linearly. Re-run the method in
  `evidence/agent-A-hydrate-bench.mjs.txt` at N = 40k: it must take under 1 % of
  today's 31 s. That figure is a **provisional** target to be replaced by a
  measured budget on a reference phone. Write latency on an unbound dataset
  no longer runs the aggregates. With B1, the outbox stays empty across a 10k-write
  local-only simulation.
- **Tests:** a perf integration test with a ceiling (pattern of
  `corpusPerformance.test.ts`); unit test for the hydrate index; with B1, an
  integration test that enabling cloud backfills everything.
- **Prerequisite:** WP-01 merged (same files).

### WP-03 — Browser round-trip test for portable backup · RA-TST-01, RA-TST-05

- **Files:** new `e2e/portable-roundtrip.spec.ts`; use the unused
  `e2e/fixtures/portable-backup-fixture.json` or the simulation HEAVY seed.
- **Tasks:** seed every section on context A. Export through the UI. Open a
  **fresh browser context** B, change a setting there (RA-BKP-01 regression),
  then import and confirm. Compare row counts and checksums for all exported
  tables through the page DB bridge. Run it in the `chromium` project on PRs.
  Add one variant built in the production shape (Supabase URL present, cloud
  flag unset) — see WP-14.
- **Acceptance:** fails on `6b85786b` (because of RA-BKP-01). Passes after WP-01.
  Runs in under 60 s.
- **Prerequisite:** WP-01 (can be written first, landing red-then-green).

### WP-04 — Bootstrap failure classification and an escape hatch · RA-DATA-03

- **Files:** `core/providers/AppProviders.tsx` (bootstrap gate),
  `core/db/client.ts` (surface "schema newer than code" as a typed error
  instead of a generic failure), new raw-DB export helper under
  `core/portable/`.
- **Tasks:** distinguish `LOCK_HELD`, `SCHEMA_NEWER`, `MIGRATION_FAILED`,
  `STORAGE_ERROR`. Give each accurate copy. Bound "Try again". On web, offer
  "Download raw database file" (read the OPFS file without opening the
  schema). Write the rollback policy into the WP-53 runbook: never roll back
  across a migration; forward-fix only.
- **Acceptance:** an e2e stamps `db_schema_version = EXPECTED + 1` and sees the
  `SCHEMA_NEWER` copy plus a working raw download. The `two-tabs` journey
  still shows the lock copy.
- **Prerequisite:** none. Parallel-safe with WP-01.

### WP-05 — Getting to an importable device · RA-BKP-02 · **OWNER**

- **Decision needed:** offer an in-app "Erase all local data" (with export
  first) **or** document the browser "clear site data" path. Replace-import
  remains **NOT APPROVED** (HANDOFF).
- **Acceptance (once decided):** a user with local data can reach an
  importable state from inside the app or with documented steps, with a
  confirmation that names what will be lost.

### WP-06 — Backup files that stay restorable · RA-BKP-03, RA-BKP-04, RA-BKP-07, RA-BKP-09, RA-BKP-10

- **Tasks:**
  1. Export runs the import validator on the produced payload before
     offering the file, and fails loudly on mismatch.
  2. Version the reward-ledger constants used by validation, or validate
     structurally (types/ranges), so a future XP/quest rebalance cannot
     invalidate old files.
  3. Show rejection diagnostics (field path + reason). Guard
     `source_feature` lookups with `Object.hasOwn`.
  4. Handle web `FileReader` errors. Delete the native cache copy after
     sharing.
  5. Decide which remaining preferences belong in the backup (motion,
     haptics/sound, card layout, calories view mode). Add them to the settings
     allowlist, or document their exclusion.
- **Acceptance:** a property test generates random valid datasets and checks
  that export, then validate, then import is the identity. A fixture file from
  each released format version stays importable (golden files under
  `tests/fixtures/portable/`).
- **Prerequisite:** WP-01.

### WP-07 — Honest backup status · RA-BKP-05, RA-BKP-08

- **Tasks:** record "last export" only after delivery is confirmed (web
  download started without error; native share result not dismissed). Show
  a gentle reminder when no export has ever happened and data exists. Make
  local-only preview copy local. Compute "Settings included" and
  "Integrity" from the actual validation result.
- **Acceptance:** a cancelled share does not update the age. A never-exported
  user with data sees the prompt. e2e in `portable-backup.spec.ts`.

### WP-08 — Privacy text matches behaviour · RA-DOC-02, RA-BKP-06 · **OWNER**

- **Tasks (owner approves wording):** regenerate the served
  `public/privacy.html` from `docs/release/privacy-policy.md`. Resolve the 6
  `[OWNER ACTION` placeholders. Disclose that exports include deleted items,
  **or** decide to exclude tombstones from portable export (a product
  decision that needs a format note). Extend the existing drift test so
  the served HTML is checked, not only the markdown.
- **Acceptance:** the production `privacy.html` has no placeholders. The drift
  test covers the served file.

### WP-09 — Export reachable from every crash fallback · RA-UI-01

- **Files:** Settings section boundaries, root and overlay error boundaries
  (`core/ui`/`core/providers`).
- **Tasks:** give every fallback an "Export my data" action that calls
  `exportPortableBackup()` directly (it has no provider dependency), plus
  "Reload". Isolate the Portable section in its own boundary.
- **Acceptance:** an e2e forces a throw in a sibling Settings subsection and
  the Command Center, and exports from the fallback.

---

## Phase 2 — Gating, CI and test-system integrity

### WP-10 — Gate production on CI · RA-OPS-01 · **OWNER** (GitHub + Vercel settings)

- **Tasks:** enable branch protection on `main` (required: `quality`, `e2e`,
  `e2e-feature (1/4…4/4)`; no direct pushes). Make Vercel production
  promotion depend on green checks (Vercel Deployment Checks, or
  `git.deploymentEnabled.main: false` plus a GitHub Actions promote job).
  Then restate `scripts/release-readiness.mjs` PROD-HOLD as "production
  promotion is CI-gated" (owner wording, per HANDOFF).
- **Acceptance:** a test PR with a failing check cannot merge. A green merge
  reaches Production only after its push run succeeds. `release:readiness` no
  longer reports the stale PROD-HOLD.

### WP-11 — Storage robustness · RA-DATA-04, RA-DATA-05, RA-DATA-07

- **Tasks:** route raw writes through the writer queue. Set a busy timeout on
  the native read connection. Preserve error names across the OPFS worker and
  never let a ROLLBACK failure replace the original error. Request
  `navigator.storage.persist()` once, record the result, and surface a denial
  in Settings with guidance to install the PWA.
- **Acceptance:** an injected `QuotaExceededError` shows the storage-full
  copy (integration with a fake VFS error, plus a manual Chrome check).
  Settings shows the persistence state.
- **Tests:** unit and integration; native lock behaviour in WP-60.

### WP-12 — CI hardening · RA-CI-01, RA-CI-02, RA-CI-04, RA-SEC-11

- **Tasks:** `timeout-minutes` on every job (quality 20, e2e 60, e2e-feature
  40, nightly 120) and on the `playwright install --with-deps` step (10).
  Make `cancel-in-progress` conditional, so it is false for
  `refs/heads/main` pushes. Bump actions to Node-24 majors (checkout,
  setup-node, cache, upload-artifact). Pin the Supabase CLI and Deno versions.
  Add `permissions: contents: read` at workflow level. Pin MCP configs to
  versions.
- **Acceptance:** `ci.yml` lint (actionlint) passes, every merge commit on
  `main` gets a completed push run, and there are no Node-20 deprecation warnings.

### WP-13 — Make the test gates trustworthy · RA-CI-03, RA-TST-02, RA-TST-03, RA-TST-07

- **Tasks:**
  1. Restore unit tests for the gate scripts deleted in #95
     (`evidence/domain-I.md` lists them in `agent-I-deleted-files-pr95.txt`).
  2. Fix `scripts/quarantine-register-parity.mjs:263/268` so the stale
     check runs over gated specs only.
  3. Base the retry-report "strict" classification on the spec's DB/row
     assertions, not its title. Simplest is "any retry is a failure unless
     the test is registered as flaky".
  4. Fix `qa/impact-map.json` so UI files map to web Playwright gates.
  5. Run `release-profile-guard` and `cloud-native-isolation` in CI
     `quality`.
- **Acceptance:** each script has a test with a negative control. A DB-row
  test that passes only on retry fails the gate.

### WP-14 — Release-critical lanes on PRs · RA-TST-04, RA-TST-05

- **Tasks:** run the `pwa` project on PRs. Wire `e2e:shell-upgrade` (two-build
  upgrade) into the `main` push lane. Add a production-shape build
  (`build:e2e` variant with a dummy Supabase URL/key present and the cloud
  flag unset) and run `local-only-mode.spec.ts` plus WP-03 on it.
- **Acceptance:** each lane appears in CI with non-zero executed tests and
  no unconditional skips.

### WP-15 — Suite speed and determinism · RA-TST-08, RA-TST-09, RA-TST-10, RA-CI-05

- **Tasks:** measure whether separate browser contexts allow `workers > 1`
  (the `two-tabs` journey suggests the OPFS lock is per context). If so,
  shard by context and drop per-test wipes where isolation is by context.
  Add a DST zone lane (e.g. `America/New_York`) for journeys plus
  `npm run qa:timezones` in nightly. Give the unit project an explicit
  timeout for subprocess tests (`vercelIgnoreBuild`, `portableExportSize`) or
  move them to integration. Rebalance shards.
- **Acceptance:** feature-suite wall time is reduced with zero new flakes over
  10 repeated runs (`npm run qa:repeat`), and the DST lane is green.

### WP-16 — Test hygiene · RA-TST-11..14

- Replace source-regex tests with behaviour tests where a real-SQLite
  helper exists. Test the 7 UI-only domain functions. Reduce `force: true`.
  Fail tests on uncaught page errors in the shared fixture. Replace fixed
  sleeps with state waits. Regenerate Windows goldens only from reviewed
  artifacts.

---

## Phase 3 — Data correctness

Parallel-safe groups: {WP-20, WP-21, WP-22} are serial with each other
(same todo/daily-plan files); {WP-26, WP-27}; {WP-30, WP-31, WP-32} serial;
the groups are parallel to each other.

| WP        | Findings                                   | Files (main)                                                                 | Change                                                                                                                                                                                                                                      | Acceptance / tests                                                                                   |
| --------- | ------------------------------------------ | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| **WP-20** | RA-PLAN-01, RA-PLAN-12                     | `features/daily-plan/*`                                                      | Guided flow writes only its fields; never downgrades `completed`; snapshot titles refresh on rename; deletes don't rewrite past plans                                                                                                       | Integration: edit reflection → guided save → reflection intact, status stays completed; e2e on Today |
| **WP-21** | RA-PLAN-02, RA-PLAN-05                     | `features/goals`, `projects`, `weekly-review`, `todos.domain.ts`             | Count a recurring series once (latest open occurrence) in progress / Next up / review candidates; review pre-selects only overdue-this-week non-recurring                                                                                   | Domain tests with series fixtures; weekly-review e2e                                                 |
| **WP-22** | RA-PLAN-03                                 | `features/todos/todos.data.ts` reorder                                       | Reorder writes only `sort_order` of moved rows, without touching edit provenance                                                                                                                                                            | Integration: complete daily → reorder → uncomplete removes spawned copy                              |
| **WP-23** | RA-PLAN-04                                 | Quick capture, goal/project detail, weekly review, To Do editor, guided flow | Register explicit-save inputs with `useUnsavedDraft`; keep text typed during in-flight save                                                                                                                                                 | Extend `e2e/unsaved-draft-guard-surfaces.spec.ts` per surface                                        |
| **WP-24** | RA-PLAN-06, RA-PLAN-07, RA-PLAN-11         | `features/quick-capture`, goal/project views                                 | Undo expires (session + time-bound); delete confirmations; parser fixes per `evidence/domain-C.md` C-12                                                                                                                                     | Parser unit tables; e2e delete confirm                                                               |
| **WP-25** | RA-PLAN-08, RA-PLAN-10                     | planning data readers, Activity                                              | Bounded/windowed queries; keyset pagination for "Load more"; error states                                                                                                                                                                   | Corpus perf test ceiling; e2e error state                                                            |
| **WP-26** | RA-HAB-01, RA-HAB-02, RA-WRK-09            | `features/habits/habits.data.ts`, linked-action effects, calories quick-add  | Enforce the binary-habit cap in the data layer; report the save result separately from the linked-action outcome; queue (not drop) a second quick-add                                                                                       | Integration: command-center increment cannot exceed target; e2e double tap                           |
| **WP-27** | RA-FOC-01, RA-FOC-02, RA-FOC-04, RA-FOC-05 | `features/pomodoro/*`                                                        | Settle interrupted sessions once at boot using a periodic last-alive stamp; Today Resume only while running; fixed notification id and cancel on settle; idempotent Resume. **Resume-vs-interrupt policy stays as is unless OWNER decides** | Integration with fake clock; native lifecycle lane (WP-60)                                           |
| **WP-30** | RA-WRK-01, RA-WRK-02, RA-WRK-07            | `lib/numericInput.ts`, workout settings/editor/history, `workout.data.ts`    | Comma decimal support; explicit training-unit preference (migrate existing as kg with no value rewrite); unit labels + rounding; validate set values at the data layer                                                                      | Property tests for numeric input; integration for unit display; e2e entering "62,5"                  |
| **WP-31** | RA-WRK-03, RA-FOC-03, RA-WRK-05            | guided-session timer, pomodoro countdown                                     | Derive remaining time from wall-clock deadlines; resync on foreground/visibility; tolerate malformed drafts with a discard path                                                                                                             | Fake-timer unit tests incl. backwards clock jump; e2e background tab                                 |
| **WP-32** | RA-WRK-04, RA-WRK-06                       | `workout.data.ts`, `workout.domain.ts`, migration 28 index                   | All-time PR via aggregate query (not newest-N); add index `workout_session_exercises(log_id)`; PR rules beyond e1RM; owner confirms double-progression intent                                                                               | Corpus perf test; domain tests                                                                       |

---

## Phase 4 — UX, performance, accessibility

| WP        | Findings                               | Change                                                                                                                                                                                                                                                                                                                                                                                                      | Acceptance                                                                                                                                                                              |
| --------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **WP-33** | RA-UI-02, RA-UI-06                     | Precache fonts and JS-referenced assets in the generated SW manifest; HTML manifest link + theme-color; dark-aware loading screen without remote-backup copy; drop `_sitemap`; don't cache HTML under asset URLs                                                                                                                                                                                            | PWA e2e: apply update → offline reload → fonts loaded (`document.fonts.check`)                                                                                                          |
| **WP-34** | RA-UI-03, RA-UI-05, RA-UI-07, RA-UI-08 | Split contexts by concern; refresh only the active section on foreground; incremental XP totals; dated pending-award key; zero-data gate over all history                                                                                                                                                                                                                                                   | React profiler counts in a dev harness; J8 headroom journey; unit tests                                                                                                                 |
| **WP-35** | RA-UI-04, RA-UI-09                     | Add every rendered pair to `validate-theme-contrast.mjs`; derive `textOnAccent` from luminance; validate theme slot on load/import                                                                                                                                                                                                                                                                          | Validator fails on current values, passes after fix                                                                                                                                     |
| **WP-36** | RA-PERF-01, RA-PERF-02, RA-BKP-11      | Import icon fonts per family; lazy-load Workout/Calories/Settings/Command Center chunks; make the pre-rendered loading screen match the shell's layout box (CLS); stream or chunk export serialization                                                                                                                                                                                                      | Entry chunk ≤ 3 MB raw (provisional; replace with a measured target); Lighthouse mobile CLS < 0.1 and TBT/TTI better than baseline (48 / CLS 0.71 / TBT 1.13 s / TTI 9.2 s, 2026-12-07) |
| **WP-37** | RA-A11Y-01, RA-A11Y-02                 | Live regions for banners/celebration; no auto-close on reward; modal initial focus + focus trap; valid tablist ARIA; labels + `accessibilityState.selected`                                                                                                                                                                                                                                                 | axe scan per section (new e2e) with zero serious/critical; manual NVDA/TalkBack pass                                                                                                    |
| **WP-38** | RA-SEC-03..06                          | Vercel headers: `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors`/`X-Frame-Options`, a report-only CSP first (wasm needs `'wasm-unsafe-eval'`); `build:web` asserts release flags (cloud and AI unset unless intended); gate `custom_url` backend behind the cloud flag; cap and clear command history. **OWNER:** remove `EXPO_PUBLIC_SUPABASE_*` from Vercel production env while local-only | `curl -I` shows headers; COOP/COEP still give `crossOriginIsolated`; bundle scan has no Supabase URL                                                                                    |
| **WP-40** | RA-DATA-08                             | Treat "today" across a timezone change as the max of old/new local date for editability                                                                                                                                                                                                                                                                                                                     | `qa:timezones` cases                                                                                                                                                                    |
| **WP-41** | RA-HAB-03, RA-PLAN-09                  | Prune linked-action events/executions (retention window); skip event rows with no rule; index recovery query; cancel reminders on linked completion; series-aware rule targets                                                                                                                                                                                                                              | Integration retention test                                                                                                                                                              |
| **WP-42** | RA-HAB-04, RA-NOT-01                   | Reminder "Mark complete" respects targets; snooze repeats; permission pre-prompt                                                                                                                                                                                                                                                                                                                            | Native lifecycle lane                                                                                                                                                                   |
| **WP-43** | RA-WRK-08                              | Web-safe dialog helper replacing `Alert.alert` on web; human-readable a11y dates                                                                                                                                                                                                                                                                                                                            | e2e on web                                                                                                                                                                              |

---

## Phase 5 — Dependencies, docs, operations

| WP        | Findings             | Change                                                                                                                                                                                                                           | Owner?                                     |
| --------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| **WP-50** | RA-DEP-01, RA-DEP-02 | Apply available non-breaking fixes (terser, node-forge); refresh dated advisory allowlist; review the zod override against @expo/cli; enforce engines (`engine-strict` in `.npmrc`)                                              | no                                         |
| **WP-51** | RA-DEP-03            | Generate third-party licence notices (OFL for Nunito, MIT/Apache list) shipped in-app/web                                                                                                                                        | no (T2 required)                           |
| **WP-52** | RA-DOC-04, RA-OPS-02 | Archive shipped OpenSpec changes after checking each against code (`evidence/domain-I.md` I-13 has the per-change table); sync capabilities to `openspec/specs`; owner prunes merged branches/worktrees/stash and closes PR #194 | OWNER for branch/worktree/stash/PR cleanup |
| **WP-53** | RA-OPS-03            | Runbook: deploy, verify, rollback (Vercel promote previous — never across a migration), incident triage; telemetry decision; in-app "copy diagnostics"                                                                           | OWNER (telemetry, support contact)         |
| **WP-54** | RA-MNT-01            | Split `workout.data.ts` and the two workout screens along existing seams when WP-30..32 touch them; no standalone refactor PRs                                                                                                   | no                                         |

---

## Phase 6 — T2 native release

### WP-60 — Native qualification · RA-TST-06, RA-DATA-04 (native), RA-FOC-02, RA-HAB-04, RA-NOT-01

- **Prerequisites:** Phases 1–3 merged; owner store items R01–R16 and the
  58 `[OWNER ACTION]` markers in `docs/release/` in progress.
- **Tasks:** from a clean checkout of the release SHA: `npm run
qa:native:provision`, `qa:native:android`, `qa:native:targeted`,
  `qa:native:lifecycle` on API-36. Dispatch `ios-native-e2e.yml` on `main` and
  fix it until it completes. Run a physical-device pass (notifications,
  background timer, share-sheet export, document-picker import, the iOS
  64-pending-notification limit, Android exact alarms). Add a scheduled native
  lane or a release-checklist gate so native evidence stays fresh.
- **Acceptance:** Q8.1–Q8.5 in [`08-qualification-strategy.md`](08-qualification-strategy.md).

## Phase 7 — T3 cloud re-enable (only after an owner decision)

| WP        | Findings                                                | Change                                                                                                                                                                                                                                                                             |
| --------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **WP-70** | RA-DATA-06, RA-DATA-10, RA-SEC-01, RA-SEC-02, RA-BKP-12 | Design T1→cloud onboarding (origin marker written during T1; binding path for `legacy_owner_unknown`); CAPTCHA-capable anonymous sign-in + per-user row/size limits; migrations that build an empty project; truthful sync status on hydrate failure; disposable-cloud lane gating |
| **WP-71** | RA-SEC-07..09                                           | Ask/parse privacy: honour "never sent upstream"; validate remote drafts fully; abort provider calls when the client gives up; cap request fields                                                                                                                                   |

---

## Status

| WP    | Phase | Blocks | Owner gate  | State                                     | Branch / PR / evidence                                                                                                                                                                                                                                                                                |
| ----- | ----- | ------ | ----------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| WP-00 | 0     | T1     | —           | IMPLEMENTED (2026-12-07, on main)         | Tasks 1–5, 7, 8 done; `tests/agentDocConsistency.test.ts` restored. Open: task 6 rest (known-gaps ~292, CG-8/9/W10 citations, new CG entries for RA-BKP-01/RA-TST-10). COMPLETED once main CI is green                                                                                                |
| WP-01 | 1     | T1 T2  | —           | COMPLETED                                 | `7a1d9620`; integration 6/6, browser regression, and [green main push](https://github.com/quantdale/super-habits/actions/runs/47846166736).                                                                                                                                                           |
| WP-02 | 1     | T1     | Part B      | COMPLETED                                 | B2 recorded in HANDOFF. Indexed replay (host in-memory ~31 s → tens of ms, 40k rows), SQLite tripwire, unbound write fast path, 54 remote-boundary tests and green [main CI](https://github.com/quantdale/super-habits/actions/runs/47890943045). Reference-phone release profiling remains separate. |
| WP-03 | 1     | T1     | —           | IN PROGRESS                               | `ebeb70a2`: focused settings import regression red/green and green on main. Still needs all-table, two-context corpus oracle and production-shape variant.                                                                                                                                            |
| WP-04 | 1     | T1     | —           | VERIFICATION PENDING                      | Newer schema is refused before DDL; the recovery gate exports the current handle as SQLite, not private OPFS pool files. SQLite integrity/row oracle and the two-tabs journey passed. Native not verified; awaiting hosted CI.                                                                        |
| WP-05 | 1     | T1     | **OWNER**   | IMPLEMENTED                               | Selected documented recovery via fresh profile or browser clear-site-data after export. See `docs/release/local-only-recovery.md`; no in-app erase or replace-import.                                                                                                                                 |
| WP-06 | 1     | —      | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-07 | 1     | —      | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-08 | 1     | T1     | **OWNER**   | BLOCKED (owner wording)                   |                                                                                                                                                                                                                                                                                                       |
| WP-09 | 1     | T1     | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-10 | 2     | T1     | **OWNER**   | BLOCKED (account settings)                | Repository hold restored and guarded. Verify required GitHub checks and approved Vercel promotion independently before release.                                                                                                                                                                       |
| WP-11 | 2     | T2     | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-12 | 2     | T1     | —           | IN PROGRESS                               | Timeouts, SHA-scoped main runs, read-only defaults, Node 24 actions, and pinned Deno passed on `d8b16729`. Remaining Supabase CLI/MCP pins and actionlint are open.                                                                                                                                   |
| WP-13 | 2     | —      | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-14 | 2     | T1     | —           | IN PROGRESS                               | PWA lifecycle 13/13 and two-build upgrade 3/3 passed locally; the main lane passed in 47890943045. The production-shape variant and hosted PR lifecycle evidence remain.                                                                                                                              |
| WP-15 | 2     | —      | —           | IN PROGRESS                               | Scoped budgets for two tests whose 5 s default timed out under baseline Windows suite load; assertions unchanged. Separate-context workers, DST CI and shard measurements remain.                                                                                                                     |
| WP-16 | 2     | —      | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-20 | 3     | T1     | —           | IN PROGRESS                               | RA-PLAN-01 fixed and verified with SQLite + browser stale-wizard tests. RA-PLAN-12 title/retention contract still open.                                                                                                                                                                               |
| WP-21 | 3     | —      | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-22 | 3     | —      | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-23 | 3     | —      | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-24 | 3     | —      | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-25 | 3     | —      | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-26 | 3     | —      | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-27 | 3     | —      | policy      | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-30 | 3     | T1     | —           | IN PROGRESS                               | RA-WRK-02 fixed; Chromium verifies 62,5 is stored as 62.5 kg. Training-unit preference and set-validation changes (RA-WRK-01/07) remain.                                                                                                                                                              |
| WP-31 | 3     | —      | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-32 | 3     | —      | intent      | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-33 | 4     | —      | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-34 | 4     | —      | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-35 | 4     | T1     | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-36 | 4     | —      | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-37 | 4     | —      | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-38 | 4     | —      | Vercel env  | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-40 | 4     | —      | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-41 | 4     | —      | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-42 | 4     | T2     | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-43 | 4     | —      | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-50 | 5     | —      | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-51 | 5     | T2     | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-52 | 5     | —      | cleanup     | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-53 | 5     | T1     | **OWNER**   | BLOCKED (release decision)                | Recovery and migration-safe rollback runbook added; support contact, diagnostics, telemetry acceptance and operational drill remain.                                                                                                                                                                  |
| WP-54 | 5     | —      | —           | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-60 | 6     | T2     | store items | PENDING                                   |                                                                                                                                                                                                                                                                                                       |
| WP-70 | 7     | T3     | **OWNER**   | DEFERRED (local-only decision 2026-12-01) |                                                                                                                                                                                                                                                                                                       |
| WP-71 | 7     | T3     | **OWNER**   | DEFERRED                                  |                                                                                                                                                                                                                                                                                                       |

Every finding in the register maps to a WP, except RA-SEC-10 (accepted:
public identifiers only, no credentials).
