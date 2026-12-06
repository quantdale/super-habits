# 06 — Production-readiness gap analysis

**Definition of production-ready for this project.** A release target is
ready when, on one exact commit: (1) a user's data is never lost or silently
corrupted by normal use, upgrade or rollback; (2) the user can always get
their data out and back in on a new device; (3) what reaches production is
the code that passed the gates; (4) the privacy text matches what the app
does; (5) the evidence in [`08-qualification-strategy.md`](08-qualification-strategy.md)
exists for that commit. Polishing beyond this is enhancement, not readiness.

Classification: **Ready** · **Conditionally ready** · **Not ready** ·
**Unverified** · **N/A**.

## T1 — local-only web PWA (ships today)

| Dimension                 | Status              | Current verified state                                                           | Gap (release-blocking in bold)                                                                                                                         | Remediation           |
| ------------------------- | ------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------- |
| Functional completeness   | Conditionally ready | Six sections, Settings, Command Center, export/import all present and E2E-tested | Owner decision on reaching an importable device (RA-BKP-02)                                                                                            | WP-05                 |
| Correctness               | **Not ready**       | 5741 unit/integration tests pass; targeted E2E pass                              | **RA-PLAN-01** (plan edits overwritten), **RA-WRK-02** (×10 values); 25+ Medium correctness items                                                      | WP-20, WP-30, Phase 3 |
| Data integrity & recovery | **Not ready**       | Import is atomic and validated; export covers every table                        | **RA-BKP-01** (import disabled after any setting — reproduced), **RA-DATA-03** (rollback dead end), RA-UI-01 (export unreachable from crash fallbacks) | WP-01, WP-04, WP-09   |
| Architecture              | Ready (with debt)   | Layering enforced; SQLite-first; durable outbox; error isolation (#304)          | RC-1 outbox policy for local-only needs a decision; RC-4 UI-only rules                                                                                 | WP-02, WP-26          |
| Performance               | Not ready           | Mobile Lighthouse 48; 5.2 MB single chunk                                        | **RA-DATA-01** (startup grows O(N²) with use); CLS 0.71/TTI 9.2 s                                                                                      | WP-02, WP-36          |
| Security                  | Conditionally ready | No secrets; no backend calls; no XSS sinks                                       | Missing security headers (Low); Supabase values in bundle (Low)                                                                                        | WP-38                 |
| Privacy                   | **Not ready**       | No data leaves the device in T1 (verified)                                       | **Served privacy page is a placeholder draft**; deleted-item content in exports undisclosed                                                            | WP-08 (OWNER)         |
| Reliability/resilience    | Not ready           | Offline boot, update-while-saving, two-tab lock handled and tested               | Rollback/migration dead end; OPFS quota message; persistence not surfaced                                                                              | WP-04, WP-11          |
| Testing                   | Conditionally ready | Large, mostly honest suite; CI green on last code commit                         | **No browser recovery round trip (RA-TST-01)**; prod-shape and PWA lanes missing on PRs; gate scripts untested                                         | WP-03, WP-13, WP-14   |
| Accessibility             | Unverified          | Theme contrast validator passes                                                  | Validator misses rendered pairs (update button 1.67:1); no live regions; modal focus; no screen-reader pass ever recorded                              | WP-35, WP-37          |
| UX                        | Conditionally ready | Pop design system, empty/error states mostly present                             | Missing confirmations (goal/project delete), stale Undo, honest backup status                                                                          | WP-07, WP-24          |
| Deployment / release      | **Not ready**       | Vercel auto-deploys `main`; static export reproducible                           | **Production not gated on CI; `main` unprotected (RA-OPS-01)**; CI jobs without timeouts                                                               | WP-10 (OWNER), WP-12  |
| Operations                | **Not ready**       | —                                                                                | **No telemetry decision, no runbook, no rollback policy**                                                                                              | WP-53 (OWNER)         |
| Documentation             | Not ready           | Extensive docs                                                                   | Agent docs wrong on schema/bootstrap/flags; no consistency guard                                                                                       | WP-00                 |

**T1 verdict: NOT READY.** Mandatory before release: WP-00, WP-01, WP-02
(part A + decision), WP-03, WP-04, WP-08, WP-09, WP-10, WP-12, WP-14, WP-20,
WP-30, WP-35, and recorded owner decisions for WP-05 and WP-53. Everything
else is a tracked improvement.

## T2 — native store release

All T1 gaps apply, plus:

| Dimension               | Status         | Gap                                                                                                                                                 |
| ----------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Platform verification   | **Unverified** | No green native run on `main` since 2026-09-24; iOS never completed in Actions (RA-TST-06)                                                          |
| Store/legal             | **Not ready**  | R01–R16 and 58 `[OWNER ACTION]` markers open (owner)                                                                                                |
| Concurrency on native   | Not ready      | Raw writes vs second connection without busy handler (RA-DATA-04)                                                                                   |
| Notifications/lifecycle | Unverified     | Duplicate Focus notification, reminder target handling, permission pre-prompt, iOS 64-limit, Android exact alarms (RA-FOC-02, RA-HAB-04, RA-NOT-01) |
| Licences                | Not ready      | No third-party notices (RA-DEP-03)                                                                                                                  |

**T2 verdict: NOT READY** (owner-blocked regardless of engineering work).

## T3 — cloud re-enable

**N/A until the owner reverses the 2026-12-01 decision.** Known blockers
recorded for that day: RA-DATA-06 (T1 datasets cannot join cloud),
RA-SEC-01/02, RA-BKP-12, RA-DATA-10, RA-SEC-07..09 (WP-70/71).

## Mandatory vs optional

- **Mandatory (T1):** listed under the T1 verdict.
- **Strongly recommended before T1:** WP-06, WP-07, WP-11, WP-13, WP-21–23,
  WP-26, WP-31, WP-36, WP-37 (screen-reader pass at minimum).
- **Optional / future:** WP-15, WP-16, WP-24, WP-25, WP-32–34, WP-40–43,
  WP-50–54.

## Remaining uncertainties

- Real-device magnitude of RA-DATA-01 (desktop benchmark only) and RA-WRK-03.
- RA-UI-02 offline-font behaviour (inferred).
- OPFS quota error shape (RA-DATA-05).
- Vercel/Supabase dashboard state (not visible from the repo).
- Native behaviour of everything (no device attached during the audit).
