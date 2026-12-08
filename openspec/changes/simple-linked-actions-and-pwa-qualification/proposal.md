## Why

Code audit of `core/linked-actions/` confirmed that only 2 of 6 declared source triggers (`todo.completed`, `habit.completed_for_day`) were previously emitted; `workout.completed`, `pomodoro.focus_completed`, and `calorie.entry_logged` were hidden/unemitted, while `habit.progress_incremented` is explicitly deferred and hidden in `core/linked-actions/linkedActions.policy.ts` (`Gate A Observation #1` reconciliation: `6 declared -> 5 canonical triggers`). Authoring UI existed only in To Do and Habits, exposed engine jargon (`Trigger`, `Effect`, raw `habit.increment` notice strings), could not reconcile linked effects when underlying records were undone, corrected, or deleted, and wrote unbounded `linked_action_events` even when zero rules existed (`RA-HAB-03`).

Separately, code-owned T1 web PWA release blockers from the 2026-12-06 audit remain open (`WP-03` two-context corpus backup round-trip, `WP-06/07/09` backup self-validation/status/crash-boundary export, `WP-11` storage queue/OPFS quota, `WP-12/13/14` CI/gate integrity, `WP-33/34/35/36/37/38/40` SW font precaching, perf/CLS, contrast, a11y, security headers, timezone travel). Milestone M3 delivers high-integrity, simple-by-default Linked Actions and closes all code-owned core PWA blockers (with no telemetry for the initial local-only PWA release) so Super Habits reaches an independently shippable `CORE PWA QUALIFIED` milestone without depending on AI, cloud accounts, or native stores.

## What Changes

- **Simple Linked Actions by Default & Full Engine Integrity (Amendment D — reusing `core/linked-actions/`, zero parallel engine)**:
  - Reconcile the 6 declared trigger enums to 5 canonical emitted triggers (`Gate A Observation #1`): emit `todo.completed`, `habit.completed_for_day`, `workout.completed` (`completeRoutine` + `logWorkoutSession`), `pomodoro.focus_completed` (`logPomodoroSession`, supporting explicit minute-based crediting toward measurable minute habits), and `calorie.entry_logged` (`addCalorieEntry`) through canonical feature `.data.ts` operations, while keeping `habit.progress_incremented` explicitly deferred (`engineSupport: 'deferred'`, `authoringSupport: 'hidden'`) in `core/linked-actions/linkedActions.policy.ts` to avoid noisy cross-module storms on partial habit ticks.
  - Provide plain-language contextual link controls inside Task, Habit, Focus, Workout, and Nutrition editors (e.g., `"When I finish this workout -> check off Exercise habit"`), surfacing exact plain-language outcomes and moving advanced multi-rule editing and unsupported legacy rule inspection behind progressive disclosure.
  - Enforce explicit correctness guarantees for: **idempotency** (durable execution receipts), **cycle prevention** (no re-trigger from engine-originated writes + finite chain bounds), **duplicate prevention** (same-event & same-day dedupe), **reward integrity** (no double-XP or missing XP across linked effects and reversals), **error recovery** (bounded retry without corrupting committed source writes), and **reconciliation when underlying records are undone, corrected, or deleted** (attributable reversal on undo, safe recalibration on edit/correction, safe skip/cleanup on source or target deletion). Never preserve broken Linked Actions behavior merely because existing tests pass; fix defects and update tests honestly.
  - Fix `RA-HAB-03` (skip inserting `linked_action_events` when no active rule matches; prune settled events/executions older than 30 days using Migration 28's `occurred_at` index) and `RA-PLAN-09` (cancel todo reminders on linked completion; series-aware recurring task targets).
  - Add cross-module refresh signals so Today and every mounted section immediately reflect committed mutations and linked effects.
- **Core PWA & Release-Quality Hardening (Code-Owned T1 Blockers; No Telemetry for v1)**:
  - Backup & Recovery: export self-validation (`WP-06`), truthful backup-age & local-only preview copy (`WP-07`), crash-boundary `"Export my data"` escape hatch on every error boundary (`WP-09`), all-table two-context browser export -> fresh-profile -> import round-trip + production-shape build lane (`WP-03`, `WP-14`).
  - Storage & Timezone: route raw writes through writer queue, preserve OPFS `QuotaExceededError`, surface `navigator.storage.persist()` status (`WP-11`), and fix west-travel day editability (`WP-40`).
  - PWA Offline, Perf, Contrast, A11y & Security: precache fonts & JS-referenced assets in `public/sw.js` + content-type guard against caching `index.html` under missing asset URLs + static `app/+html.tsx` manifest/theme-color + drop `_sitemap` (`WP-33`); split broad contexts + incremental XP + all-history zero-data gate (`WP-34`); expand `validate-theme-contrast.mjs` (`WP-35`); per-family icon imports + lazy chunks + layout-matched boot splash for CLS < 0.1 (`WP-36`); live regions, modal focus trap, valid ARIA, axe 0 serious/critical (`WP-37`); add `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`, and report-only CSP (`'wasm-unsafe-eval'`) to `vercel.json`, add `build:web` release-flag guard, remove `custom_url` bypass, and wire command history cleanup (`WP-38`). Confirm zero telemetry SDKs for the initial local-only PWA release (Decision 6).
  - CI & Test Gate Integrity: pin remaining CLI/MCP versions (`WP-12`), restore gate-script tests, fix retry-report strict classification and `qa/impact-map.json` (`WP-13`), and run PWA + production-shape lanes on PRs (`WP-14`).

## Capabilities

### New Capabilities

- `simple-linked-actions-and-pwa`: Defines plain-language contextual Linked Actions emitted through canonical feature operations with explicit idempotency, cycle/duplicate prevention, reward integrity, error recovery, and undo/edit/delete reconciliation guarantees, plus all code-owned `CORE PWA QUALIFIED` guarantees.

### Modified Capabilities

None (reconciles and extends `linked-actions-policy-truth`, `portable-backup`, and `restore-over-service-worker` without weakening any existing invariant).

## Impact

- **Linked Actions**: `core/linked-actions/`, `features/{todos,habits,pomodoro,workout,calories}/*.data.ts`, contextual link editors, `core/notifications/`.
- **PWA / Infra / CI**: `public/sw.js`, `app/+html.tsx`, `vercel.json`, `core/portable/`, `core/ui/SectionErrorBoundary.tsx`, `core/providers/`, `scripts/`, `.github/workflows/ci.yml`.
- **Release Gate**: Completes all code-owned T1 web PWA release blockers so M3 is independently shippable as `CORE PWA QUALIFIED` before M4 begins.
