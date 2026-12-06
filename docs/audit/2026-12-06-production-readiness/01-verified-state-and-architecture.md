# 01 — Verified project state, architecture and repository inventory

## 1. What the project is

An offline-first personal productivity app — Today dashboard plus To Do,
Habits, Focus (Pomodoro), Workout (Gym V2) and Calories — with planning
(daily plan, goals, projects, weekly review), a local reward layer, a Command
Center overlay and portable file backup. One Expo SDK 55 / React Native 0.83
/ React 19 / TypeScript-strict codebase ships as a static PWA on Vercel and as
Android/iOS builds via EAS. Local SQLite is the source of truth.

**Requirements sources, in order of authority used by this audit:** owner
decisions recorded in `docs/HANDOFF.md` (notably the 2026-12-01 local-only
decision) → `openspec/specs/` (59 capability specs; ~25 shipped capabilities
never synced, RA-DOC-04) → code behaviour and its tests. Where they disagree,
the disagreement is a finding.

## 2. Verified current state (2026-12-06, `6b85786b`)

| Aspect                   | State                                                                                       | Evidence            |
| ------------------------ | ------------------------------------------------------------------------------------------- | ------------------- |
| Branch / tree            | `main` = `origin/main`, clean, nothing unpushed                                             | lead baseline       |
| Production               | `10979df6` (#329) on Vercel; local-only (flag unset, verified in bundle)                    | C6, C8              |
| Static gates             | typecheck 0 errors; lint 0 warnings                                                         | E1, E2              |
| Unit + integration       | 5741 pass / 0 fail / 2 credential-gated skips, on pinned Node 22.23.2 and on Node 24        | E5, E6              |
| E2E (targeted, local)    | 34 pass, 4 skipped by design                                                                | E8–E10              |
| Hosted CI                | Last fully green push run on `10979df6`; HEAD push run cancelled by a 6 h infra hang        | C1, C2              |
| Release readiness script | BLOCKED (58 owner markers, R01–R16, stale PROD-HOLD) — from source                          | agent I             |
| Open PRs / issues        | PR #194 (superseded) / none                                                                 | C10                 |
| Development activity     | 380 commits since 2026-10-15, 185 of them fixes (~49%), concentrated in the largest modules | lead churn analysis |

**Bottom line:** feature-complete for its stated v1 scope and unusually well
tested, but still in a stabilisation phase, with one Critical data-recovery
defect, seven High issues, and no production gating.

## 3. Architecture (as implemented)

```
app/_layout.tsx ── AppProviders (bootstrap) ── GlobalCommandCenterHost
app/index.tsx  ── NavigationContext.activeSection → six section screens (+ Settings modal)

features/<x>/<X>Screen.tsx  ──►  <x>.domain.ts (pure)
          │                       ▲
          ▼                       │
features/<x>/<x>.data.ts ──► core/db/client.ts (getDatabase, migrations v27, writer queue)
          │                         │
          └──► core/sync/syncedMutation.ts ──► sync_outbox (durable) ──► SyncEngine ──► SupabaseSyncAdapter
                                                                         (no client in T1 → rows kept: RC-1)
core/portable/*  ── export/validate/preview/atomic import (T1 backup)
core/backup/*    ── Backup V2 / generations / restore (T3, latent)
core/linked-actions/* ── cross-feature rule engine (local operational tables)
core/pwa + public/sw.js (generated cache revision) ── offline shell, update flow
```

Bootstrap (code truth, `core/providers/AppProviders.tsx`): service-worker
registration → Web Locks DB-ownership claim → `initializeDatabase()` →
outbox hydrate → legacy Pomodoro metadata promotion → account bootstrap /
refresh (no-ops without a client) → restore-preview check → linked-action
recovery, backup maintenance, pending theme.

**Assessment:** preserve. Layering is consistently enforced (no
`getDatabase` in screens or domain files; soft delete and enqueue invariants
hold across every data layer reviewed). The weaknesses are not structural
but policy-level: the outbox's behaviour without a remote (RC-1), rules
enforced only in UI (RC-4), and very large modules in Workout and Backup.
No rewrite is justified.

## 4. Repository inventory and maturity

Maturity: **M** mature (stable, tested, few findings) · **S** stabilising
(works, open Medium/High findings) · **L** latent (only reachable in T3) ·
**D** debt (works, maintainability risk).

| Area                                                                                                                 | Size (TS lines, non-test) | Responsibility                                                     | Maturity   | Key findings                              |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------- | ------------------------------------------------------------------ | ---------- | ----------------------------------------- |
| `core/db`                                                                                                            | 1,958                     | Connection, bootstrap DDL, migrations 1–27, writer queue, app_meta | M          | RA-DATA-03, -04, -05                      |
| `core/sync`                                                                                                          | 3,623                     | Outbox, engine, adapter, restore v1                                | S (T1) / L | RA-DATA-01, -02, -10                      |
| `core/auth`                                                                                                          | 2,157                     | Owner binding, account coordinator                                 | L          | RA-DATA-06                                |
| `core/backup`                                                                                                        | 7,145                     | Backup V2, generations, restore V2, settings allowlist             | L + D      | RA-BKP-04, -12, RA-MNT-01                 |
| `core/portable`                                                                                                      | 1,607                     | Portable export/import (T1 backup)                                 | S          | RA-BKP-01, -03, -07, -09                  |
| `core/linked-actions`                                                                                                | 5,634                     | Rule engine                                                        | M          | RA-HAB-03                                 |
| `core/notifications`, `lib/notifications.ts`                                                                         | 1,741 +                   | In-app notices, native scheduling                                  | S (T2)     | RA-HAB-04, RA-NOT-01                      |
| `core/providers`                                                                                                     | 1,960                     | Bootstrap, theme, navigation                                       | S          | RA-DATA-03, RA-UI-03                      |
| `core/ui`, `core/theme`, `constants`                                                                                 | 6,345 + 1,770 + 312       | Primitives, 14 themes                                              | S          | RA-UI-01, -04, RA-A11Y-01                 |
| `core/pwa`, `public/`                                                                                                | 175 + sw.js               | SW registration, offline shell                                     | S          | RA-UI-02, -06                             |
| `core/storage`, `core/simulation`                                                                                    | 770 + 366                 | AsyncStorage helpers; sim bridge (stubbed in prod)                 | M          | —                                         |
| `lib/`                                                                                                               | 2,647                     | ids, time, validation, numeric input, Supabase gate                | S          | RA-WRK-02 (`numericInput`), RA-DATA-08/09 |
| `features/todos`                                                                                                     | 5,111                     | Todos, recurrence, reorder                                         | S          | RA-PLAN-02, -03                           |
| `features/daily-plan`, `goals`, `projects`, `weekly-review`, `planning-hub`, `progress`, `activity`, `quick-capture` | ~14,100                   | Planning                                                           | S          | RA-PLAN-01, -04..12                       |
| `features/habits`                                                                                                    | 6,829                     | Habits, schedules, streaks                                         | S          | RA-HAB-01, -02                            |
| `features/pomodoro`                                                                                                  | 4,938                     | Focus timer, sessions                                              | S          | RA-FOC-01..05                             |
| `features/workout`                                                                                                   | 13,911                    | Gym V2                                                             | S + D      | RA-WRK-01..08, RA-MNT-01                  |
| `features/calories`, `health`                                                                                        | 5,383 + 373               | Calories form/diary; health remnants                               | S          | RA-WRK-09                                 |
| `features/gamification`, `momentum`, `overview`                                                                      | 4,790 + 1,877 + 3,351     | Rewards, momentum, Today                                           | S          | RA-UI-05, -07, -08                        |
| `features/settings`, `shared`                                                                                        | 3,641 + 410               | Settings modal, shared UI                                          | S          | RA-UI-01, RA-BKP-05, -08                  |
| `features/command`                                                                                                   | 8,334                     | Command Center, parser, Ask (gated)                                | M (T1) / L | RA-SEC-05..09                             |
| `supabase/`                                                                                                          | ~9,600 (SQL + JS)         | Edge functions, RLS migrations                                     | L          | RA-SEC-01, -02                            |
| `tests/`                                                                                                             | ~98,600                   | Vitest unit + integration                                          | M          | RA-TST-10, -11                            |
| `e2e/`                                                                                                               | ~41,700                   | Playwright features + journeys                                     | S          | RA-TST-01..05, -08, -09, -12..14          |
| `simulation/`                                                                                                        | ~13,400                   | Scenario/persona platform                                          | M          | —                                         |
| `.maestro/`                                                                                                          | 28 flows                  | Native E2E                                                         | stale      | RA-TST-06                                 |
| `scripts/`                                                                                                           | ~15,300                   | Build, QA, gates, release                                          | S          | RA-CI-03, RA-TST-02/03/07                 |
| `.github/workflows`                                                                                                  | 4 files                   | CI                                                                 | S          | RA-CI-01/02/04, RA-OPS-01                 |
| `docs/`, agent configs, `openspec/`                                                                                  | ~300 + ~600 files         | Guidance, specs, history                                           | D          | RA-DOC-01..04                             |

Exclusions and how they were handled are in
[`09-evidence-and-coverage.md`](09-evidence-and-coverage.md) §4.
