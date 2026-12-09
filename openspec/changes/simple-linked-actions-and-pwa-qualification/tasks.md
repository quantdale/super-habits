## 1. Canonical Linked Actions Triggers & Minute-Based Crediting (Amendment D)

- [x] 1.1 Instrument `workout.completed` in `completeRoutine()` and `logWorkoutSession()`, `pomodoro.focus_completed` in `logPomodoroSession()`, and `calorie.entry_logged` in `addCalorieEntry()` through canonical `core/linked-actions/` operations
- [x] 1.2 Support explicit minute-based crediting from `pomodoro.focus_completed` to linked measurable (`unit = 'min'`) habits without silent inference
- [x] 1.3 Fix `RA-PLAN-09`: cancel todo reminders in `completeTodoFromLinkedAction` and make recurring-todo linked rules series-aware; audit and fix any broken Linked Actions behavior rather than preserving stale passing tests

## 2. Plain-Language Contextual Editors & Progressive Disclosure

- [x] 2.1 Build plain-language contextual link controls inside Task, Habit, Focus, Workout, and Nutrition editors showing exact human-readable outcomes
- [x] 2.2 Move advanced multi-rule management and unsupported-legacy-rule diagnostics behind a progressive-disclosure drawer and replace raw `effect.type` strings in `linkedActionsNotice.ts`

## 3. Integrity, Reconciliation, Retention & Cross-Module Freshness

- [x] 3.1 Implement and test explicit guarantees for idempotency, cycle prevention, duplicate prevention, reward integrity (no double-XP), error recovery, and reconciliation when underlying records are undone, corrected, or deleted
- [x] 3.2 Fix `RA-HAB-03`: skip writing `linked_action_events` when no active rule matches, prune settled events/executions older than 30 days using `idx_linked_action_events_occurred_at`
- [x] 3.3 Wire cross-module refresh signals so Today and all mounted sections update immediately after committed mutations and linked effects

## 4. Backup, Storage & Crash-Escape Hardening

- [x] 4.1 Implement `WP-06` & `WP-07`: export self-validation before download/share, truthful `lastExportAt` after confirmed delivery, local-only preview copy, and actual computed integrity/settings status
- [x] 4.2 Implement `WP-09`: add direct `"Export my data"` + `"Reload"` actions to root/section/modal error boundaries and isolate `SettingsPortableSection` in its own boundary
- [x] 4.3 Implement `WP-11` & `WP-40`: route raw writes through writer queue, preserve OPFS `QuotaExceededError`, surface `navigator.storage.persist()` state in Settings, and allow west-travel same-day editing
- [x] 4.4 Implement `WP-03`: expand `e2e/portable-roundtrip.spec.ts` to full multi-section corpus export -> fresh context -> settings change -> import checksum oracle + production-shape build variant

## 5. PWA Offline, Perf, Contrast, A11y & Security Headers

- [x] 5.1 Implement `WP-33`: precache font/JS assets in `public/sw.js`, block caching `text/html` under missing asset URLs, add `app/+html.tsx` manifest/theme-color, drop portrait lock and `_sitemap`
- [x] 5.2 Implement `WP-34` & `WP-36`: split broad contexts, foreground-refresh active section only, incremental XP totals, all-history zero-data gate, per-family icon imports, lazy-load heavy surfaces, and layout-matched `BootSplash` (CLS < 0.1)
- [x] 5.3 Implement `WP-35` & `WP-37`: expand `validate-theme-contrast.mjs` to all rendered pairs, add ARIA live regions, modal initial focus + focus trap, valid ARIA labels, and Playwright `axe` scan (0 serious/critical)
- [x] 5.4 Implement `WP-38`: add security headers (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, report-only CSP with `'wasm-unsafe-eval'`) to `vercel.json` verifying `crossOriginIsolated`, add `build:web` flag guard, remove `custom_url` bypass, wire command history cleanup, and verify zero telemetry SDKs

## 6. CI Gate Integrity & Independent M3 Qualification

- [x] 6.1 Implement `WP-12`, `WP-13`, `WP-14`: pin remaining CLI/MCP versions, restore gate-script tests, tighten retry-report strictness, fix `qa/impact-map.json` UI -> Playwright mappings, and enable `pwa` + prod-shape lanes on PRs
- [x] 6.2 Run full M3 `CORE PWA QUALIFIED` verification battery on pinned Node `v22.23.2` (unit, integration, timezones, openspec, themes, hermetic build, full Playwright incl. shell upgrade & axe, Lighthouse mobile before/after, runtime dep audit) and record evidence
