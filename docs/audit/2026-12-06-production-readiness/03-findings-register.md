# 03 — Findings register

Stable IDs: `RA-<AREA>-NN` (RA = readiness audit 2026-12-06). They do not
collide with existing namespaces (`CG-n`, numbered capability gaps in
`docs/testing/known-gaps.md`, `AUD-*`, `R01–R16`, `CORR-*`).
Each entry cites its source domain finding (`A-01`, `B-01`, …). Full evidence
for those (file:line traces, quotes, alternatives, required tests) is in
[`evidence/domain-<X>.md`](evidence/). This register is authoritative for
**severity, status and work-package mapping**. Where it differs from a
domain report, the lead auditor re-assessed the finding (noted in
"Lead note").

**Targets:** T1 local-only web PWA (ships today) · T2 native store release ·
T3 cloud re-enable (deferred). **Blocks:** the release targets this finding
must be resolved (or owner-waived) for.

**Verification:** `RUNTIME` = reproduced by the lead auditor ·
`STATIC` = code path traced (STATIC-CONFIRMED) · `INFER` = strongly supported,
runtime not observed · `NEEDS-RT` = plausible, needs the stated runtime check.

**Status** values follow [`10-agent-execution-protocol.md`](10-agent-execution-protocol.md) §4.
Every finding starts `OPEN` and moves to `REJECTED` (with evidence) or to its
WP's state.

## 0. Root-cause clusters

Several findings share a cause. Fix the cause, not each symptom.

| Cluster  | Root cause                                                                                                                                                                                     | Findings                                       |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| **RC-1** | The durable sync outbox keeps growing and is never drained in local-only builds. Code paths built for cloud (emptiness checks, owner aggregates, startup hydrate) treat its rows as live work. | RA-BKP-01, RA-DATA-01, RA-DATA-02, RA-DATA-06  |
| **RC-2** | Portable export is the only T1 recovery path, but it is not guaranteed reachable, honest or restorable.                                                                                        | RA-BKP-01..07, RA-UI-01, RA-DATA-03, RA-TST-01 |
| **RC-3** | Nothing gates `main` or production: no branch protection, Vercel promotes every push, CI runs get cancelled or hang, and gate scripts are untested.                                            | RA-OPS-01, RA-CI-01..04, RA-TST-02..05         |
| **RC-4** | Rules that live only in UI components are bypassed by other write paths (Command Center, linked actions, guided flows).                                                                        | RA-PLAN-01, RA-HAB-01, RA-WRK-04               |
| **RC-5** | Locale and units: numeric input and unit selection assume `.` decimals and kg.                                                                                                                 | RA-WRK-01, RA-WRK-02                           |
| **RC-6** | Timers derived from tick counts instead of wall-clock time.                                                                                                                                    | RA-WRK-03, RA-FOC-03                           |
| **RC-7** | Agent-facing docs drifted after the doc-consistency guard was deleted (#95).                                                                                                                   | RA-DOC-01..04                                  |

## 1. Summary table

| ID         | Sev          | Target       | Blocks          | Verif.                  | Title                                                                                                                                                                                    | Source                 | WP                        |
| ---------- | ------------ | ------------ | --------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | ------------------------- |
| RA-BKP-01  | **Critical** | T1 T2        | T1 T2           | RUNTIME                 | Any settings change permanently disables portable import                                                                                                                                 | B-01                   | WP-01                     |
| RA-DATA-01 | High         | T1 T2        | T1              | STATIC + bench          | Local-only outbox never drains; startup hydrate is O(N²) on the main thread                                                                                                              | A-01                   | WP-02                     |
| RA-OPS-01  | High         | T1 T2 T3     | T1              | RUNTIME (gh)            | Production deploys ungated: `main` unprotected, Vercel promotes every push before CI                                                                                                     | I-01, H-16             | WP-10                     |
| RA-DATA-03 | High         | T1 T2        | T1              | STATIC                  | DB-open failure or rollback across a migration is a dead end: wrong "another tab" copy, endless retry, no export                                                                         | A-03, I-04             | WP-04                     |
| RA-PLAN-01 | High         | T1 T2        | T1              | STATIC                  | Guided planning flow overwrites daily-plan edits and un-completes a completed plan                                                                                                       | C-01                   | WP-20                     |
| RA-WRK-02  | High         | T1 T2        | T1              | STATIC                  | Comma decimals silently become ×10 values ("62,5" → 625 kg)                                                                                                                              | E-02                   | WP-30                     |
| RA-TST-01  | High         | T1           | T1              | STATIC                  | No browser test of a realistic multi-section export → fresh-profile import                                                                                                               | H-03                   | WP-03                     |
| RA-TST-06  | High         | T2           | T2              | STATIC (gh)             | Native effectively untested: last green Android on `main` 2026-09-24; iOS never completed in Actions                                                                                     | H-09                   | WP-60                     |
| RA-BKP-02  | Medium       | T1 T2        | T1 (owner)      | RUNTIME                 | Import only on an empty device; no in-app way to get one; replace-import unapproved                                                                                                      | B-02                   | WP-05 (OWNER)             |
| RA-BKP-03  | Medium       | T1 T2        | —               | STATIC                  | Export never validates its own output (writer/validator drift has shipped before)                                                                                                        | B-03                   | WP-06                     |
| RA-BKP-04  | Medium       | T1 T2        | —               | STATIC                  | Reward-ledger validation uses current XP/quest/badge constants; any rebalance breaks old backups                                                                                         | B-04                   | WP-06                     |
| RA-BKP-05  | Medium       | T1 T2        | —               | STATIC                  | Backup-age hint counts cancelled downloads/share sheets; never-exported users never prompted                                                                                             | B-06                   | WP-07                     |
| RA-BKP-06  | Medium       | T1 T2        | T1 (owner)      | STATIC                  | Exports contain full content of soft-deleted items; undisclosed in privacy text                                                                                                          | B-07                   | WP-08 (OWNER)             |
| RA-UI-01   | Medium       | T1 T2        | T1              | STATIC                  | A crash in any Settings subsection takes Export down; global crash fallbacks offer no export/reload                                                                                      | F-01                   | WP-09                     |
| RA-DATA-02 | Medium       | T1           | —               | STATIC                  | ~30 full-table aggregates per write inside the transaction on unbound datasets; result discarded in T1                                                                                   | A-02                   | WP-02                     |
| RA-DATA-04 | Medium       | T2 (Low T1)  | T2              | STATIC                  | Raw writes bypass the writer queue (native second connection without busy handler; web rollback bleed)                                                                                   | A-04                   | WP-11                     |
| RA-DATA-05 | Medium       | T1           | —               | NEEDS-RT                | OPFS quota error likely shown as generic error (name lost across worker; failing ROLLBACK masks original)                                                                                | A-05                   | WP-11                     |
| RA-DATA-06 | Medium       | T3           | T3              | STATIC                  | No dataset created on a T1 build can join cloud backup later (`legacy_owner_unknown`)                                                                                                    | A-06                   | WP-70 (OWNER design)      |
| RA-CI-01   | Medium       | T1           | T1              | RUNTIME (gh)            | No `timeout-minutes`; apt hang held a runner 6 h; HEAD has no completed push run                                                                                                         | I-02                   | WP-12                     |
| RA-CI-02   | Medium       | T1           | —               | RUNTIME (gh)            | `cancel-in-progress` cancels `main` push runs (17 of last 25)                                                                                                                            | I-03                   | WP-12                     |
| RA-CI-03   | Medium       | T1           | —               | STATIC                  | Gate scripts lost their tests in #95; two `qa:fast` guards not in GitHub CI                                                                                                              | I-05, H-04             | WP-13                     |
| RA-TST-02  | Medium       | T1           | —               | STATIC                  | Quarantine-register parity never flags stale entries (known-gaps §23 still OPEN though fixed in #167)                                                                                    | H-01                   | WP-13                     |
| RA-TST-03  | Medium       | T1           | —               | STATIC (gh)             | Retry-report "strict" classification keys on title words; DB-row tests can pass on retry                                                                                                 | H-02                   | WP-13                     |
| RA-TST-04  | Medium       | T1           | T1              | STATIC                  | `pwa` project not on PRs; two-build shell upgrade lane in no workflow (always skips)                                                                                                     | H-05                   | WP-14                     |
| RA-TST-05  | Medium       | T1           | T1              | STATIC                  | No browser lane uses the production build shape (Supabase URL present, cloud flag unset)                                                                                                 | H-06                   | WP-14                     |
| RA-TST-07  | Medium       | T1           | —               | STATIC                  | `qa:impact` can drop every web Playwright gate for UI changes                                                                                                                            | H-07                   | WP-13                     |
| RA-TST-08  | Medium       | T1           | —               | NEEDS-RT                | E2E single worker + per-test DB wipe (1.1 h nightly); stated OPFS reason contradicted by `two-tabs` journey                                                                              | H-08                   | WP-15                     |
| RA-TST-09  | Medium       | T1           | —               | STATIC                  | ~106/128 specs on real clock in Asia/Manila only; no DST browser lane; `qa:timezones` not in CI                                                                                          | H-11                   | WP-15                     |
| RA-DOC-01  | Medium       | T1 T3        | T1              | STATIC                  | Agent docs give wrong values (schema 25/<26, bootstrap order, CACHE_VERSION, E2E projects, CI lanes) and omit the cloud flag; circular authority                                         | I-06                   | WP-00                     |
| RA-DOC-02  | Medium       | T1 T2        | T1 (owner)      | STATIC + RUNTIME        | Served `public/privacy.html` is a stale draft with 6 `[OWNER ACTION` placeholders, live in production                                                                                    | I-08, G-01             | WP-08 (OWNER)             |
| RA-PLAN-02 | Medium       | T1 T2        | —               | STATIC                  | Each daily recurring copy counts as a separate task in progress, "Next up", weekly review (#289 incomplete)                                                                              | C-02                   | WP-21                     |
| RA-PLAN-03 | Medium       | T1           | —               | STATIC                  | Drag reorder rewrites/touches every pending row; breaks undo of a just-spawned daily copy                                                                                                | C-03                   | WP-22                     |
| RA-PLAN-04 | Medium       | T1           | —               | STATIC                  | Unsaved-draft guard gaps (Quick capture, Goal/Project detail, Weekly review, To Do editor, guided flow)                                                                                  | C-04, C-08             | WP-23                     |
| RA-PLAN-05 | Medium       | T1 T2        | —               | STATIC                  | Weekly review pre-selects carry-forward for today/future tasks and recurring copies                                                                                                      | C-05                   | WP-21                     |
| RA-PLAN-06 | Medium       | T1           | —               | STATIC                  | Quick-capture Undo survives reloads indefinitely; can delete a project days later                                                                                                        | C-06                   | WP-24                     |
| RA-PLAN-07 | Medium       | T1 T2        | —               | STATIC                  | Goal and Project delete with one tap, no confirmation                                                                                                                                    | C-07                   | WP-24                     |
| RA-PLAN-08 | Medium       | T1 T2        | —               | STATIC                  | Planning surfaces read the whole todo table; Activity "Load more" re-reads all history                                                                                                   | C-10                   | WP-25                     |
| RA-HAB-01  | Medium       | T1           | —               | STATIC                  | Yes/no habit count can exceed target via Command Center/linked action; Habits screen not refreshed                                                                                       | D-02                   | WP-26                     |
| RA-FOC-01  | Medium       | T1 T2        | —               | STATIC                  | Interrupted Focus session settled only when Focus screen opens; outcome depends on timing; stale Resume card                                                                             | D-01                   | WP-27 (policy OWNER)      |
| RA-WRK-01  | Medium       | T1 T2        | —               | STATIC                  | Training weight unit silently from body-weight goal (default kg); editor hard-codes kg; mixed-unit history                                                                               | E-01                   | WP-30                     |
| RA-WRK-03  | Medium       | T1 T2        | —               | STATIC (drift NEEDS-RT) | Guided-session timers tick-count based; stall in background/locked PWA; under-logged active time                                                                                         | E-03                   | WP-31                     |
| RA-WRK-04  | Medium       | T1           | —               | STATIC                  | PRs/totals from newest 5,000 sets; progression from newest 500; unbounded finish-time query; missing index                                                                               | E-04                   | WP-32                     |
| RA-UI-02   | Medium       | T1           | —               | INFER                   | Fonts / JS-referenced assets not precached; offline cold start after update may show blank glyphs + 12 s font wait                                                                       | F-02                   | WP-33                     |
| RA-UI-03   | Medium       | T1 T2        | —               | STATIC                  | Broad Navigation/Gamification contexts defeat screen memo; every mounted section refreshes on foreground                                                                                 | F-03                   | WP-34                     |
| RA-UI-04   | Medium       | T1 T2        | T1              | STATIC                  | Contrast gate misses rendered pairs (update banner Refresh 1.67:1 in 3/14 themes, etc.)                                                                                                  | F-04                   | WP-35                     |
| RA-SEC-01  | Medium       | T3           | T3              | STATIC                  | Anonymous-account abuse: no CAPTCHA path, no size/row limits                                                                                                                             | G-05                   | WP-70                     |
| RA-SEC-02  | Medium       | T3           | T3              | STATIC                  | Supabase migrations cannot build an empty project (first file alters `habits` before creation)                                                                                           | G-09                   | WP-70                     |
| RA-PERF-01 | Medium       | T1           | —               | RUNTIME                 | Single unsplit 5.22 MB entry chunk (1.31 MB brotli); whole `@expo/vector-icons` ships 35 fonts                                                                                           | F-07, lead             | WP-36                     |
| RA-PERF-02 | Medium       | T1           | —               | RUNTIME                 | Production mobile Lighthouse 48: CLS 0.71, TBT 1.13 s, TTI 9.2 s (LCP 1.1 s). Likely the pre-rendered loading screen being replaced by the app shell, plus main-thread bundle evaluation | lead                   | WP-36                     |
| RA-BKP-07  | Low          | T1 T2        | —               | STATIC                  | Rejected-import diagnostics hidden; `source_feature: "constructor"` throws raw TypeError                                                                                                 | B-05                   | WP-06                     |
| RA-BKP-08  | Low          | T1           | —               | STATIC                  | Local-only import preview shows cloud wording; "Settings: included"/"Integrity: Verified" hard-coded                                                                                     | B-08                   | WP-07                     |
| RA-BKP-09  | Low          | T1 T2        | —               | STATIC / NEEDS-RT       | File I/O edge cases: unhandled web read error, plaintext copy in native cache, Android MIME / iOS PWA download                                                                           | B-10                   | WP-06                     |
| RA-BKP-10  | Low          | T1 T2        | —               | STATIC                  | Motion, haptics/sound, card layout, calories view mode not in backup                                                                                                                     | B-11                   | WP-06                     |
| RA-BKP-11  | Low          | T1 T2        | —               | STATIC                  | Multiple full payload copies on main thread; 100 MiB bound untested on phones                                                                                                            | B-12                   | WP-36                     |
| RA-BKP-12  | Low          | T3           | T3              | STATIC                  | Pre-#308 anonymous-account files carry owner fingerprint that blocks cloud binding (AUD-SH01)                                                                                            | B-09                   | WP-70                     |
| RA-DATA-07 | Low          | T1           | —               | STATIC                  | Persistent-storage request fire-and-forget each boot; denial never surfaced                                                                                                              | A-07                   | WP-11                     |
| RA-DATA-08 | Low          | T1 T2        | —               | STATIC                  | After flying west, entries dated "today" in the old zone count as future and can't be edited                                                                                             | A-08                   | WP-40                     |
| RA-DATA-09 | Low          | T1 T3        | —               | STATIC                  | `isRemoteEnabled()`/`setRemoteMode` is a dead switch; real gate is `supabase === null`                                                                                                   | A-09                   | WP-02                     |
| RA-DATA-10 | Low          | T3           | —               | STATIC                  | Hydrate failure can show "Up to date" with unpushed rows                                                                                                                                 | A-10                   | WP-70                     |
| RA-HAB-02  | Low          | T1           | —               | STATIC                  | Linked-action failure after a saved check-in shows "did not save", inviting double count                                                                                                 | D-03                   | WP-26                     |
| RA-HAB-03  | Low          | T1           | —               | STATIC                  | Linked-action events/executions never pruned; event row written with no rule; recovery query unindexed                                                                                   | D-04                   | WP-41                     |
| RA-HAB-04  | Low          | T2           | —               | STATIC                  | Reminder "Mark complete" adds one for target>1; second Snooze same day no-op                                                                                                             | D-08                   | WP-42                     |
| RA-FOC-02  | Low          | T2           | —               | STATIC                  | Resume double-tap runs twice; timer-end notification has no fixed id → duplicate "Focus complete"                                                                                        | D-05                   | WP-27                     |
| RA-FOC-03  | Low          | T1 T2        | —               | STATIC                  | Countdown drifts per tick; freezes on backwards clock jump                                                                                                                               | D-07                   | WP-31                     |
| RA-FOC-04  | Low          | T1 T2        | —               | STATIC                  | Web: no completion notification/sound; no platform keeps screen awake                                                                                                                    | D-06                   | WP-27                     |
| RA-FOC-05  | Low          | T1           | —               | STATIC                  | Focus streak drops to 0 before today's session; app-wide streak keeps today alive                                                                                                        | D-10                   | WP-27                     |
| RA-NOT-01  | Low          | T2           | —               | STATIC                  | Notification-permission prompt without pre-explanation                                                                                                                                   | D-11                   | WP-42                     |
| RA-PLAN-09 | Low          | T1           | —               | STATIC                  | Linked-action todo completion skips reminder cancel; rules on daily recurring task fire once                                                                                             | C-09                   | WP-41                     |
| RA-PLAN-10 | Low          | T1           | —               | STATIC                  | Goal/project loads have no error state                                                                                                                                                   | C-11                   | WP-25                     |
| RA-PLAN-11 | Low          | T1           | —               | STATIC                  | Quick-capture parser edge cases ("Call Tod", `next friday`, `#home`, stale date past midnight)                                                                                           | C-12                   | WP-24                     |
| RA-PLAN-12 | Low          | T1           | —               | STATIC                  | Daily-plan priority titles stale after rename; todo delete rewrites past plans                                                                                                           | C-13                   | WP-20                     |
| RA-WRK-05  | Low          | T1           | —               | STATIC                  | Malformed draft/pending-save record blanks the Workout landing; no discard path                                                                                                          | E-05                   | WP-31                     |
| RA-WRK-06  | Low          | T1           | —               | STATIC                  | PR detection via e1RM only (0 above 12 reps); double progression narrows range; "since first entry" mislabel                                                                             | E-06                   | WP-32                     |
| RA-WRK-07  | Low          | T1           | —               | STATIC                  | `logWorkoutSession` writes unvalidated set values (would make backup unrestorable)                                                                                                       | E-07                   | WP-30                     |
| RA-WRK-08  | Low          | T1           | —               | STATIC                  | `Alert.alert` no-op on web (silent invalid move/start errors); raw ISO in a11y labels                                                                                                    | E-08                   | WP-43                     |
| RA-WRK-09  | Low          | T1           | —               | STATIC                  | Second quick-add kcal preset during save still dropped silently (#324 residual)                                                                                                          | E-09                   | WP-26                     |
| RA-UI-05   | Low          | T1 T2        | —               | STATIC                  | XP ledger read in full on every award/refresh/foreground; Overview reads unbounded lists                                                                                                 | F-06                   | WP-34                     |
| RA-UI-06   | Low          | T1           | —               | STATIC                  | PWA polish: no manifest link/theme-color in HTML, light loading screen mentions remote backup, `_sitemap` exported, portrait lock, SW may cache index.html under missing asset URL       | F-08                   | WP-33                     |
| RA-UI-07   | Low          | T1           | —               | INFER                   | Undated pending-award key may briefly spend and refund a streak freeze                                                                                                                   | F-10                   | WP-34                     |
| RA-UI-08   | Low          | T1           | —               | STATIC                  | Overview zero-data gate ignores Focus/Workout/Calories history older than 7 days                                                                                                         | F-11                   | WP-34                     |
| RA-UI-09   | Info         | T1           | —               | STATIC                  | Theme slot light/dark appearance not checked on load/import                                                                                                                              | F-12                   | WP-35                     |
| RA-A11Y-01 | Low          | T1 T2        | — (recommended) | STATIC                  | No live regions; celebration auto-closes 2.8 s; modal first focus on background; `health` section breaks keyboard tab bar; invalid tab ARIA                                              | F-09                   | WP-37                     |
| RA-A11Y-02 | Low          | T1 T2        | —               | STATIC                  | Unlabelled pressables / chips without selected state (planning, Focus ✕, linked-action Remove, target picker)                                                                            | C-14, D-09             | WP-37                     |
| RA-SEC-03  | Low          | T1           | —               | RUNTIME                 | No CSP, frame-ancestors, nosniff, Referrer-Policy (DEEP_AUDIT OPS-003 still open)                                                                                                        | F-05, G-07, lead       | WP-38                     |
| RA-SEC-04  | Low          | T1           | —               | RUNTIME                 | Production bundle inlines Supabase URL + anon JWT from Vercel env (inert: no client constructed)                                                                                         | lead                   | WP-38 (OWNER: Vercel env) |
| RA-SEC-05  | Low          | T1-latent T3 | —               | STATIC                  | `custom_url` parser backend bypasses cloud gate; `build:web` doesn't assert release flags                                                                                                | G-06                   | WP-38                     |
| RA-SEC-06  | Low          | T1           | —               | STATIC                  | Last 8 raw commands kept forever; `clearCommandHistory` unused                                                                                                                           | G-08                   | WP-38                     |
| RA-SEC-07  | Low          | T3           | —               | STATIC                  | Ask sends planning answers to provider despite "never sent upstream" comment                                                                                                             | G-02                   | WP-71                     |
| RA-SEC-08  | Low          | T3           | —               | STATIC                  | Remote-parser drafts partly validated (icon/color, dates/entity names)                                                                                                                   | G-03                   | WP-71                     |
| RA-SEC-09  | Low          | T3           | —               | STATIC                  | Client 4.5 s give-up vs edge 15 s × 3 provider calls, no abort; uncapped locale/tz/turns                                                                                                 | G-04                   | WP-71                     |
| RA-SEC-10  | Info         | T1 T3        | —               | STATIC                  | Public history holds infra identifiers (no credentials; `.env` never committed)                                                                                                          | G-10                   | — (accept)                |
| RA-SEC-11  | Low          | dev/CI       | —               | STATIC                  | Unpinned `npx -y …@latest` MCP configs; CI `setup-cli latest`, no `permissions:` block                                                                                                   | G-11, I-11, I-15       | WP-12                     |
| RA-TST-10  | Low          | T1           | —               | RUNTIME                 | Unit tier 5 s default timeout; subprocess tests fail under host load (CG-9 fixed only integration)                                                                                       | H-10, lead             | WP-15                     |
| RA-TST-11  | Low          | T1           | —               | STATIC                  | Source-regex / mocked-SQL tests; 7 UI-only domain functions untested                                                                                                                     | H-12                   | WP-16                     |
| RA-TST-12  | Low          | T1           | —               | STATIC                  | `force: true` ×231; fixture doesn't fail on uncaught page errors                                                                                                                         | H-13                   | WP-16                     |
| RA-TST-13  | Low          | T1           | —               | STATIC                  | Fixed sleeps gate assertions; a11y audit doesn't check the section rendered                                                                                                              | H-14                   | WP-16                     |
| RA-TST-14  | Low          | T1           | —               | INFER                   | 7 Windows visual goldens stale after #235/#308                                                                                                                                           | H-15                   | WP-16                     |
| RA-CI-04   | Low          | all          | —               | STATIC                  | Actions v4 (Node 20 deprecated); Supabase CLI and Deno unpinned                                                                                                                          | I-11                   | WP-12                     |
| RA-CI-05   | Low          | T1           | —               | STATIC                  | CI throughput: shard imbalance, six builds per PR                                                                                                                                        | I-12                   | WP-15                     |
| RA-DEP-01  | Low          | T1           | —               | STATIC                  | Advisory record stale; terser and node-forge fixes available, not applied                                                                                                                | I-09                   | WP-50                     |
| RA-DEP-02  | Low          | T1 T2        | —               | STATIC                  | Override/toolchain skew (zod 3→4 forced on @expo/cli, Babel duplicates, engines unenforced)                                                                                              | I-10                   | WP-50                     |
| RA-DEP-03  | Low          | T1 T2        | T2              | STATIC                  | No third-party licence notices (Nunito OFL etc.)                                                                                                                                         | I-16                   | WP-51                     |
| RA-DOC-03  | Low          | T1           | —               | STATIC + lead           | HANDOFF errors/omissions (weekday cron, "issue #23", execplans rule, missing repo-state facts)                                                                                           | I-07                   | WP-00                     |
| RA-DOC-04  | Low          | T1           | —               | STATIC                  | OpenSpec: 32 unarchived changes, shipped work shown open, ~25 capabilities never synced                                                                                                  | I-13                   | WP-52                     |
| RA-OPS-02  | Low          | T1           | —               | STATIC                  | Git hygiene: 138 merged branch heads, superseded PR #194, 6 merged worktrees, old stash                                                                                                  | I-14                   | WP-52 (OWNER)             |
| RA-OPS-03  | High (owner) | T1 T2        | T1 (decision)   | STATIC                  | No production error telemetry or incident runbook; no server-side recovery under local-only                                                                                              | I (ops), HANDOFF       | WP-53 (OWNER)             |
| RA-MNT-01  | Info         | T1           | —               | STATIC                  | Very large modules (`workout.data.ts` 3352 lines; session screen 2124; landing 2063; backup validators/restore 1300+); ~49% of commits since 2026-10-15 are fixes concentrated there     | E-10, B-13, F-13, lead | WP-54                     |

Counts (107 entries): 1 Critical · 8 High (one of them, RA-OPS-03, is an
owner decision) · 41 Medium · 54 Low · 3 Info.

## 2. Release-blocking and high-severity entries (detail)

Lower-severity entries are fully specified in their source evidence file. The
WP in [`07-completion-roadmap.md`](07-completion-roadmap.md) carries the
implementation instructions and acceptance criteria.

### RA-BKP-01 — Any settings change permanently disables portable import (Critical)

- **Verification:** RUNTIME. Lead repro on the hermetic local-only `dist/`
  (`evidence/b01-repro.cjs.txt`, output `evidence/b01-repro.out.txt`, screenshots
  `$S/b01-before.png`, `$S/b01-after-dark.png`). On a fresh profile Settings
  shows Import enabled. After one tap on **Dark** and a reload, Settings
  shows "Import is available only on an empty device. This device contains
  local data, so portable import is paused here." No user row exists.
- **Locations:** `core/sync/syncedMutation.ts` (`enqueueBackupSettingsRecord`,
  `persistSettingsOutboxInTransaction`, `runRecoverableSettingsMutation`);
  callers `core/providers/ThemeProvider.tsx:113,135`, `calories.data.ts`,
  `pomodoro.data.ts`, `workout.data.ts`, reminder prefs;
  `core/sync/supabase.adapter.ts:443-452` (push throws without a client, so
  rows are kept); `core/auth/account.data.ts:355-377` (counts outbox rows);
  `core/backup/backupRestore.ts:508-517` (`isDeviceEmptyForRestore` requires
  0 outbox rows); `features/settings/SettingsPortableSection.tsx`.
- **Root cause:** RC-1. The emptiness predicate was written for cloud restore,
  where the outbox drains. In a local-only build the synthetic
  `user_backup_settings` outbox row is permanent and owner-less.
- **Consequence:** the scenario that needs restore most — a user on a new or
  cleared device who touches a preference before importing — cannot restore.
  The only escape is the browser's "clear site data" or a reinstall, which
  is undocumented. Applies to native too.
- **Resolution:** WP-01. Portable-only emptiness predicate that ignores the
  synthetic settings record, and delete that row inside the import transaction.
  Plus the RC-1 policy decision in WP-02.
- **Why existing tests miss it:** e2e imports call `clearDatabase()` first.
  `local-only-mode.spec.ts` never imports. Integration tests import into
  pristine DBs (RA-TST-01).

### RA-DATA-01 — Local-only outbox never drains; O(N²) startup hydrate (High)

- **Verification:** STATIC plus the agent's read-only desktop benchmark
  ([`evidence/agent-A-hydrate-bench.mjs.txt`](evidence/agent-A-hydrate-bench.mjs.txt),
  [`.out.txt`](evidence/agent-A-hydrate-bench.out.txt)). Measured hydrate
  loop times: N=1k 20 ms, 5k 0.48 s, 10k 1.9 s, 20k 7.6 s, 40k 31 s
  (quadratic). At the corpus rate of about 8.5k new entity rows a year, that is
  about 1.5 s after 1 year and about 25 s after 4 years. Those two figures are
  **interpolated** from the desktop measurements; phones will be slower.
- **Locations / trace:** `evidence/domain-A.md` §A-01 (`core/sync/sync.engine.ts`
  hydrate, `core/sync/syncPersistence.ts`). Lead check: `sync_outbox` has
  `PRIMARY KEY (entity, id)` (`core/db/client.ts:472-479`), so rows already
  coalesce per entity. Growth is bounded by the number of **distinct entities
  ever written** (every todo, completion, calorie entry, workout set, …,
  including deleted ones), not by edit count.
- **Root cause:** RC-1. Every recoverable write upserts an outbox row
  (invariant 2). In T1 nothing ever pushes, so one row per entity ever
  written stays forever, and hydrate does a linear search per row.
- **Consequence:** startup gets slower every week for every T1 user, with no
  timeout and no feedback, before first paint. The export file and the DB
  also grow.
- **Resolution:** WP-02. (a) O(N) hydrate (Map keyed by entity+id) — no owner
  decision needed. (b) Owner/architect decision on the T1 outbox policy: stop
  enqueueing while cloud is disabled and rely on the existing backfill on
  enable, **or** keep today's coalesced rows and accept growth with entity
  count once (a) makes hydrate linear. (c) If (b) stops enqueueing, a one-time
  cleanup of accumulated unowned rows in local-only builds.

### RA-OPS-01 — Production deploys are ungated (High)

- **Verification:** RUNTIME via `gh` (lead C6 and agent I). Vercel promoted
  `10979df6` at 03:04Z while its CI ran 02:57–03:26Z. #308 reached Production
  while its CI was cancelled and the following `main` run failed; Production
  served that code for about 4 h. `main` has no branch protection (ruleset
  15001092 disabled). There were 4 direct pushes to `main` without a PR. Branch
  protection was recorded as CORR-C-01 (2026-10-23) but is absent from
  HANDOFF.
- **Consequence:** any merge that breaks the build or data reaches every PWA
  client within minutes. Combined with RA-DATA-03, a bad migration cannot be
  rolled back safely.
- **Resolution:** WP-10 (OWNER approval: changes Vercel and GitHub settings).
  Enable branch protection with required checks, and make production
  promotion CI-gated (Vercel Deployment Checks bound to the GitHub `quality`
  - `e2e` + `e2e-feature` checks, or `deploymentEnabled.main: false` plus a
    promote job after green CI). This also lets `release-readiness`'s PROD-HOLD
    check be restated honestly.

### RA-DATA-03 — DB-open failure / migration rollback is a dead end (High)

- **Verification:** STATIC (`evidence/domain-A.md` §A-03,
  `evidence/domain-I.md` §I-04).
- **Current behaviour:** when the DB cannot open (schema newer than the code
  after a Vercel rollback, a failing migration, a corrupt file) the bootstrap
  gate blames "another tab", "Try again" loops forever, and the user cannot
  reach Export.
- **Consequence:** rolling back any deploy that contains migration ≥ 28 bricks
  the PWA for every user who already opened the newer build. Nothing on the
  server can recover local data.
- **Resolution:** WP-04. Classify bootstrap failures (lock held / schema newer
  than code / migration failed / storage error). Show accurate copy. Offer
  "Export raw database" (an OPFS file download that bypasses the schema) from
  the gate. Document a forward-fix-only rollback policy for migrations in the
  runbook (WP-53). Add an e2e that opens a DB stamped with
  `db_schema_version = EXPECTED + 1`.

### RA-PLAN-01 — Guided planning overwrites daily-plan edits (High)

- **Verification:** STATIC (`evidence/domain-C.md` §C-01).
- **Behaviour:** the guided flow and the full editor sit on the same Today
  tab. Saving the guided flow writes its stale snapshot of every field.
  Reflection, notes, energy and priorities typed in the editor are lost, and
  a completed plan goes back to "committed" with `completed_at` cleared.
- **Resolution:** WP-20. The guided flow writes only intention, focus target
  and priorities through a field-scoped update, and never downgrades status.

### RA-WRK-02 — Comma decimals become ×10 values (High)

- **Verification:** STATIC (`evidence/domain-E.md` §E-02). Shared helper
  `sanitizeNumericInput` (`lib/numericInput.ts`) strips `,`.
- **Lead note:** raised from Medium to High. Android and iOS numeric keypads in
  comma-decimal locales show `,` as the decimal key. Wrong values are
  persisted silently into history, PRs and backups, and cannot be told apart
  from real values afterwards.
- **Resolution:** WP-30. Accept `,` as a decimal separator when it is the only
  separator. Reject ambiguous input with visible feedback. Add property tests
  over locale-shaped inputs.

### RA-TST-01 — No browser round-trip test for the only T1 backup path (High)

- **Verification:** STATIC (`evidence/domain-H.md` §H-03). Browser imports
  cover two todos, rewards and settings. The 22-table round trip runs only in
  Node/better-sqlite3. `e2e/fixtures/portable-backup-fixture.json` is unused.
- **Resolution:** WP-03. A browser test that seeds a HEAVY multi-section
  dataset, exports, opens a **fresh context**, changes a setting (RA-BKP-01
  regression), imports, and compares every exported table row-for-row through
  the page's DB bridge.

### RA-TST-06 — Native effectively untested (High for T2)

- **Verification:** STATIC + `gh` (`evidence/domain-H.md` §H-09). The last
  Android pass on `main` was 2026-09-24. iOS never completed in GitHub Actions
  (224 runs skipped or cancelled); the best documented result is 10/13.
  The lead confirmed that no Android device was attached on the audit host.
- **Resolution:** WP-60 (T2 only).

### RA-OPS-03 — No production error visibility (High, owner decision)

- **Verification:** STATIC. No telemetry vendor. HANDOFF records this as an
  owner item (R02/R03). Under local-only there is no server and no logs:
  crashes, migration failures and the RC-1 slowdown are invisible.
- **Resolution:** WP-53 (OWNER). Either choose a privacy-compatible vendor and
  update the privacy policy and store declarations, or record "no telemetry
  for v1" as an accepted risk. Then ship an in-app "copy diagnostics" action
  (schema version, error log ring buffer, outbox size) so users can report
  problems.

## 3. Rejected or downgraded during lead review

| Item                                                               | Decision                   | Reason                                                                                                                                             |
| ------------------------------------------------------------------ | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Main is red" (lead's early note)                                  | Rejected                   | Run 47259441341 was _cancelled_ by an infra hang. Recorded as RA-CI-01.                                                                            |
| First-run Vitest failures (10) and the Node 22 run under load (23) | Rejected as defects        | All were timeouts under host load caused by the audit itself. Idle runs: Node 24 5741/0/2, Node 22.23.2 5741/0/2. Residual risk kept as RA-TST-10. |
| B-01 "High"                                                        | Raised to Critical         | Reproduced at runtime. Breaks the only T1 recovery path for a common sequence.                                                                     |
| E-02 "Medium"                                                      | Raised to High             | See RA-WRK-02 lead note.                                                                                                                           |
| A-03 + I-04                                                        | Merged as RA-DATA-03, High | Same dead end. Rollback makes it reachable for every user.                                                                                         |
| C (#313 "found sound")                                             | Unverified                 | Agent C could not open #313. No finding is raised. WP-23 re-checks the goal/project editors anyway.                                                |
