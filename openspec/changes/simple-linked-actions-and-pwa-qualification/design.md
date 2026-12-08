# Design: Simple Linked Actions & Core PWA Qualification (Milestone M3)

## 1. Linked Actions Canonical Architecture & Integrity Guarantees (Amendment D)

Reuse `core/linked-actions/linkedActions.engine.ts` and its durable execution model. Do NOT create a parallel automation engine, and do NOT preserve broken Linked Actions behavior merely because legacy tests pass.

### Canonical Trigger Emission (All 5 Operational Modules)

Every supported source trigger is emitted strictly inside its canonical feature `.data.ts` write path (never UI-only):

| User-Facing Plain-Language Link                      | Source Trigger             | Canonical Emitter                                               | Target Effect                                                                        |
| ---------------------------------------------------- | -------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Complete task -> check off / increment habit         | `todo.completed`           | `todos.data.ts` (`setTodoCompletion`, `bulkSetTodosCompletion`) | `habit.increment` / `habit.ensure_daily_target`                                      |
| Complete workout -> check off exercise habit         | `workout.completed`        | `workout.data.ts` (`completeRoutine`, `logWorkoutSession`)      | `habit.increment` / `habit.ensure_daily_target`                                      |
| Complete focus session -> add minutes to study habit | `pomodoro.focus_completed` | `pomodoro.data.ts` (`logPomodoroSession`)                       | `habit.increment` (`amount = roundedFocusMinutes` for `unit = 'min'` habits) or `+1` |
| Log meal -> check off nutrition habit                | `calorie.entry_logged`     | `calories.data.ts` (`addCalorieEntry`)                          | `habit.ensure_daily_target` / `habit.increment`                                      |
| Complete habit -> complete task / log activity       | `habit.completed_for_day`  | `habits.data.ts` (`incrementHabit`)                             | Existing supported targets (behind progressive disclosure)                           |

### Explicit Integrity & Reconciliation Guarantees

1. **Idempotency & Duplicate Prevention**: Durable `linked_action_executions` receipts keyed by `(rule_id, source_event_id)` + chain fingerprint + same-day source-identity dedupe prevent duplicate execution across retries or rapid toggles.
2. **Cycle Prevention**: Engine-originated writes are tagged `origin_kind = 'linked_action'` and never re-emit triggers; self-targeting rules no-op; chain execution is strictly finite.
3. **Reward Integrity**: Authoritative feature rows and linked-effect reversals coordinate with the lightweight XP/streak ledger so linked completions never double-award XP and reversals cleanly reconcile attributable reward state.
4. **Error Recovery**: Post-commit linked-action dispatch failures are captured cleanly without rolling back or misreporting the committed source write; transient failures are recoverable within bounded lookback and retry limits.
5. **Reconciliation on Undo, Correction, and Deletion**:
   - **Undo / Reopen**: Look up un-reversed `applied` executions for the source record/day; decrement linked `habit_completions` by the exact recorded delta (floor 0, hard-delete at 0) or retract only the exact `produced_entity_id` created by that execution; mark execution `reversed` so a later genuine re-completion re-applies cleanly once.
   - **Correction / Edit**: If a linked source record (e.g., edited focus duration or meal date) is corrected, reconcile attributable linked state deterministically rather than leaving stale or duplicate progress.
   - **Deletion**: If a source record is deleted (e.g., deleting a workout log or calorie entry that triggered a link), retract attributable produced effects cleanly; if a target entity is soft-deleted, rules targeting it resolve to `skipped` cleanly and surface repair/cleanup cues in the editor.
   - **Restore**: Importing a portable backup NEVER replays historical linked actions (`linked_action_rules` import inertly; `linked_action_events`/`executions` are never backed up or replayed).

### Operational Hygiene (`RA-HAB-03` & `RA-PLAN-09`)

- Check `hasActiveRulesForSource(...)` before inserting a `linked_action_events` row (zero bloat when no rules match).
- Prune settled (`applied`/`skipped`/`reversed`) events and executions older than 30 days on startup housekeeping using Migration 28's `idx_linked_action_events_occurred_at`.
- In `completeTodoFromLinkedAction`, call `cancelTodoReminderSafely(todoId)` and respect recurring series semantics.
- Broadcast a lightweight cross-module refresh event (`core/notifications/sectionRefreshBus.ts`) on every committed linked effect so Today and target sections update immediately.

## 2. Core PWA & Code-Owned T1 Blocker Hardening

- **Backup & Crash Escape (`WP-03`, `WP-06`, `WP-07`, `WP-09`)**:
  - `exportPortableBackup()` runs `validatePortableBackupFile()` on its own output before download/share (`RA-BKP-03`).
  - Record `lastExportAt` only after confirmed delivery; compute preview `Settings included` / `Integrity` from actual validation results (`RA-BKP-05/08`).
  - Add `"Export my data"` (calling `exportPortableBackup()` directly, zero provider dependency) + `"Reload"` to `ErrorBoundary` (`app/_layout.tsx`), `SectionErrorBoundary`, and isolate `SettingsPortableSection` in its own boundary (`RA-UI-01`).
  - Expand `e2e/portable-roundtrip.spec.ts` to full multi-section corpus export -> fresh browser context -> settings change -> import -> row-for-row checksum oracle, plus production-shape build variant (`EXPO_PUBLIC_SUPABASE_*` present, cloud flag unset).
- **Storage & Timezone (`WP-11`, `WP-40`)**:
  - Route raw writes through the serialized writer queue, set native read-connection busy timeout, preserve `QuotaExceededError` across OPFS worker boundaries without `ROLLBACK` masking it, and surface `navigator.storage.persist()` status in Settings.
  - Allow editing entries dated `max(localToday, recordedDate)` across westward timezone travel.
- **PWA Offline, Perf, Contrast, A11y & Security (`WP-33..38`)**:
  - Update `public/sw.js` (`warmAsset`) to precache `.ttf`/`.otf`/`.woff`/`.woff2` font files and guard runtime caching against caching `text/html` (`index.html`) under non-HTML asset URLs (`RA-UI-02`, `RA-UI-06`).
  - Add `app/+html.tsx` with static `<link rel="manifest">` and `<meta name="theme-color">`; remove `"orientation": "portrait"` lock and disable `_sitemap` export.
  - Split broad Navigation/Gamification contexts (`RA-UI-03`), refresh only active section on foreground, compute incremental XP totals (`RA-UI-05`), check all-history zero-data gate (`RA-UI-08`).
  - Import icon fonts per family (`@expo/vector-icons/MaterialIcons`), lazy-load non-initial heavy tabs/modals, and match `BootSplash` geometry to the shell to bring Lighthouse mobile CLS < 0.1 (`RA-PERF-01/02`).
  - Expand `scripts/validate-theme-contrast.mjs` to cover all rendered banner/button/badge pairs (`RA-UI-04`).
  - Add ARIA live regions, modal initial focus + focus trap, valid tablist/button labels, and Playwright `axe` scan asserting 0 serious/critical violations (`RA-A11Y-01/02`).
  - Add `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, and `Content-Security-Policy-Report-Only` (allowing `'wasm-unsafe-eval'` for wa-sqlite) in `vercel.json` while verifying `crossOriginIsolated === true`; assert default-off flags in `build:web`, remove `custom_url` bypass, and wire command history cleanup (`RA-SEC-03..06`). Confirm zero telemetry SDKs for the initial local-only PWA release (Decision 6).
- **CI & Gate Integrity (`WP-12`, `WP-13`, `WP-14`)**:
  - Pin remaining Supabase CLI/MCP versions, restore gate-script unit tests, make retry-report strict by default unless registered flaky, fix `qa/impact-map.json` UI -> Playwright mappings, and run `pwa` + production-shape lanes on PRs.

## Verification Strategy

- Integration tests for all 5 canonical source triggers, minute-based Focus->Habit crediting, idempotency, cycle prevention, duplicate prevention, reward integrity, error recovery, undo/edit/delete reconciliation, 30-day event pruning, and no-rule zero-write guard.
- Full M3 `CORE PWA QUALIFIED` qualification run on pinned Node `v22.23.2`: `qa:fast`, `test:integration`, `qa:timezones`, `openspec:validate`, `validate:themes`, `build:e2e`, full Playwright (`chromium`, `journeys`, `pwa`, `e2e:shell-upgrade`, `axe` a11y, two-context portable round-trip), Lighthouse mobile before/after, and `audit-runtime-deps.mjs`.
