# Agent F findings: App shell, PWA, theming/accessibility, gamification / momentum / overview

Repository `main` @ `6b85786b`. Read-only audit. The `dist/` numbers come from a local export that already existed (`dist/index.html` mtime 2026-12-06 16:53 +0800, after HEAD's commit time 2026-12-04 11:28). I did not build it. Treat the bundle sizes as indicative of HEAD, not proven.

## Coverage

- **Read fully:**
  - `app/_layout.tsx`, `app/index.tsx`
  - `core/providers/AppProviders.tsx`, `core/providers/NavigationProvider.tsx`, `core/providers/ThemeProvider.tsx`
  - `core/ui/SectionErrorBoundary.tsx`, `core/ui/sectionErrorBoundary.model.ts`, `core/ui/UpdateAvailableBanner.tsx`, `core/ui/Modal.tsx`, `core/ui/InAppNoticeBanner.tsx`, `core/ui/ConnectivityIndicator.tsx`, `core/ui/Screen.tsx` (safe-area part), `core/ui/unsavedDrafts.ts`
  - `core/pwa/registerServiceWorker.ts`, `public/sw.js`, `public/manifest.json`, `public/privacy.html`, `scripts/pwa-shell-revision.mjs`, `vercel.json`, `metro.config.js` (headers), `app.json` (web and plugins)
  - `features/gamification/gamification.data.ts`, `features/gamification/GamificationProvider.tsx`, `features/gamification/RewardCelebrationOverlay.tsx`
  - `features/gamification/gamification.domain.ts` (quests, levels, freezes, badges, `computeActionReward`, lines 365–805)
  - `features/momentum/momentum.data.ts`
  - `features/overview/OverviewScreen.tsx`, `features/overview/overview.domain.ts` (`hasTrackedDashboardData`), `features/overview/FirstRunOnboardingCard.tsx` (handlers)
  - `features/command/CommandCenterProvider.tsx`
  - `lib/useForegroundRefresh.ts`, `lib/foregroundListeners.ts`
  - `scripts/validate-theme-contrast.mjs`
  - Gamification DDL (`core/db/client.ts`, migration 25)
  - `node_modules/@expo/vector-icons/build/createIconSet.js`, `node_modules/expo-font/build/ExpoFontLoader.web.js`, the `fontfaceobserver` load path
- **Skimmed (grep and targeted reads):**
  - `core/theme/**` (registry, theme files and `motion.ts`, through the contrast scripts), `constants/sectionColors.ts`, `core/ui/illustrations/icons/heroIconCommon.tsx`
  - `core/ui/*` primitives (Button, Card, Text, Pressable3D), checked through a Pressable-role scan script
  - `features/settings/SettingsScreen.tsx` (section composition), `core/backup/backupSettings.ts` (slot import)
  - `features/momentum/momentum.domain.ts`, the overview cards
  - `dist/index.html`, `dist/_expo/static/**` (sizes and strings via `agentF_bundle_scan.mjs`)
  - `docs/testing/known-gaps.md`, `docs/audit/DEEP_AUDIT_2026-07-12.md`, `docs/HANDOFF.md`, `AGENTS.md`
  - `docs/audit/*.md`, including `REPOSITORY_REMEDIATION_2026-11-14.md` and `RUNTIME_ADVISORY_REACHABILITY_2026-11-20.md`: keyword grep for `ttf|precache|textOnAccent|aria-live|_sitemap|orientation|SectionErrorBoundary|launcherSuppressed`. The only hits are DEEP_AUDIT OPS-001 (cited in F-02); F-04, F-08 and F-09 are not previously recorded.
- **Not read (scope and time):**
  - Individual overview card bodies, `AchievementsScreen`/`BadgeGrid` render code, `MomentumDetailView` render code
  - `global.css`, `tailwind.config.js` (only checked that they exist and are referenced)
  - `docs/audit/2026-12-06-production-readiness/` (untracked, in progress)
- **Scratch scripts (session folder):** `agentF_bundle_scan.mjs`, `agentF_contrast_extra.mjs` with `agentF_contrast_extra.out.txt`, `agentF_pressable_scan.mjs`, `agentF_import_index.mjs`.

## Findings

### F-01: When a single Settings subsection crashes, Export disappears, and crashes outside a section have no export path at all

- Category: reliability · Severity: **Medium** · Target: T1, T2
- Verification: STATIC-CONFIRMED · Confidence: high
- Location:
  - `app/index.tsx:552-560` (section boundaries), `:749-797` (overlay boundaries)
  - `core/ui/sectionErrorBoundary.model.ts` (`SECTION_CRASH_BODY_TEXT`)
  - `app/_layout.tsx:54` (root `ErrorBoundary`), `:108-147` (ThemedRoot hosts)
  - `features/settings/SettingsScreen.tsx` (single tree), `features/command/CommandCenterProvider.tsx` (CommandScreen)
- Evidence:
  - The #304 boundaries wrap the six sections and five overlays. The fallback copy is "Your other sections still work. Open Settings to back up your data."
  - The whole Settings overlay sits behind one boundary. Appearance, Accessibility, Backup, LocalOnlyBackup, **Portable**, Command, Notifications, Pomodoro, Calories and Developer all render in one tree. A throw in, say, the Notifications or Calories subsection replaces the whole card, Portable export included, with the same "Open Settings to back up" text.
  - These are not wrapped in any SectionErrorBoundary:
    - `CommandScreen` / `GlobalCommandCenterHost`
    - `RewardCelebrationOverlay`, `InAppNoticeBanner`, `UpdateAvailableBanner`, `ConnectivityIndicator`, `NotificationResponseHost`, `TodoReminderHost`
    - `HabitReminderHost`, `WorkoutReminderHost`, `StorageSafetyHost`, `RestorePrompt` (inside AppProviders)
    - The shell rail and tab bar (`ShellRewardChips`, the TabButton tiles)

    A render throw in any of them reaches the expo-router root `ErrorBoundary`. That shows the raw error message and a "Try again" button that re-renders the same tree. It offers no export, no full reload and no route to Settings.

  - `exportPortableBackup()` (`core/portable/portableExport.ts`) imports only DB/backup modules and no React context, so a fallback could call it directly.
- Current: Export, the only T1 backup path, can only be reached through the Settings tree. When that tree is down, the copy points the user to the very surface that is broken.
- Expected: Every crash surface keeps one working path to the portable export.
- Root cause: The boundaries are cut per section, not per data-safety affordance. The root fallback dates from before #304 and was never extended.
- Consequence: A user hit by a rendering bug in an unrelated Settings row, or in a global host, cannot take the one backup that protects them before reinstalling or clearing storage. The impact is low-frequency but falls on data safety.
- Proposed resolution:
  1. Give `SectionErrorBoundary` and the root `ErrorBoundary` fallbacks a direct "Export backup file" button that calls `exportPortableBackup()` and the download helper. Wrap each Settings subsection in its own boundary, or at minimum isolate `Portable`/`Backup` from the rest.
  2. Wrap `CommandScreen` and the global hosts in boundaries that fail closed (render null and log).
  3. Add "Reload app" (`window.location.reload()`) to the root fallback on web.
  4. Use different copy on the Settings card ("Export directly below").
- Acceptance criteria:
  - With a forced throw in any Settings subsection, the Portable export button still renders and produces a file.
  - With a forced throw in CommandScreen or any host, the sections stay usable.
  - The root fallback offers export and reload.
- Required tests: unit test of fallback copy and actions in `sectionErrorBoundary.model`; an E2E test that injects a throw (a test-only flag) into a Settings subsection and into the Command Center and asserts the export download.
- Effort: M · Related: #304, DEEP_AUDIT ERR-002 (fixed by the root boundary, but the root fallback has no export).

### F-02: Offline cold start can show blank icons and a splash of up to 12 s, because fonts and JS-referenced assets are never precached

- Category: reliability (PWA/offline) · Severity: **Medium** · Target: T1
- Verification: INFERENCE (static trace end to end; the visual result needs runtime confirmation) · Confidence: medium-high
- Location: `public/sw.js:73-131` (`extractIndexReferencedAssets`, `warmAsset` dependency regex), `app/_layout.tsx:112-140` (`useFonts`, BootSplash `pointerEvents="auto"`), `expo-font/build/ExpoFontLoader.web.js:139-142`, `@expo/vector-icons/build/createIconSet.js:56-79`
- Evidence:
  - `dist/index.html` references no `.ttf` (0 hits). `dist/_expo/static/css/*.css` has no `url(`. The fonts are loaded only by JS through expo-font, which injects `@font-face` at runtime.
  - The sw.js comment says index.html references are "hashed entry JS/CSS, fonts, favicon". In practice the warm pass also follows only `worker-*.js` and `*.wasm` out of JS (regex at line 123). None of the 35 exported TTFs (5 Nunito plus every vector-icon family), PNG illustrations or WAV sounds are precached.
  - **The certain case:** when an update activates (SKIP_WAITING, or a waiting worker that activates on a later cold start), `activate` deletes every older `superhabits-shell-*` cache, including runtime-cached fonts. The new cache holds no fonts, so the next offline launch has none.
  - **The likely case:** the runtime cache-first handler stores fonts only after a _controlled_ page fetches them. On the first visit, the fonts probably load before `clients.claim()` takes control (a race), so they bypass the handler and get cached only on a later online, controlled visit.
  - **Result on Chromium:**
    - `useFonts` (`_layout.tsx:112`) loads the five Nunito faces through `fontfaceobserver.load(…, 12000)`, which rejects when `document.fonts.load` fails or after at most 12 s. That sets `fontError`, and until then the BootSplash blocks input.
    - Vector-icon fonts are not in `useFonts`. `createIconSet` loads each family on demand and renders `<Text/>` while it is not loaded, so MaterialIcons glyphs (tab glyphs, close buttons, chevrons) stay blank.
    - Nunito falls back to the system font.
  - **Safari/iOS:** `isFontLoadingListenerSupported()` is false, so there is no wait, but the glyphs still fail.
- Current: Offline boot is "working" only for the data shell. The existing first-offline-launch coverage asserts the Today tab name, not glyph rendering.
- Expected: An installed PWA cold-starts offline with its fonts.
- Root cause: The precache discovery is driven by HTML, while expo-font loads fonts from JS.
- Consequence: The core T1 offline promise looks broken: icon-only buttons have no visible glyph, after a 12 s frozen splash on Chromium. Accessible labels still exist, so the app remains operable for screen-reader users.
- Proposed resolution: Have `scripts/pwa-shell-revision.mjs`, which already walks `dist/`, emit a precache manifest (e.g. inject `__SUPERHABITS_PRECACHE__` with the font and `assets/**` URLs the bundle references) that `precacheShell` warms as non-critical. Alternatively, extend the JS dependency regex to `/assets/…\.(ttf|png|wav)` paths. Separately, replace the barrel import to cut the font set (see F-07).
- Acceptance criteria: After install, set the network offline and reload. Then `[...document.fonts].filter(f => f.status === 'loaded').map(f => f.family)` includes `Nunito_400Regular` … `Nunito_900Black` and `MaterialIcons`, and the splash clears in under 2 s. Do not rely on `document.fonts.check()`, which returns true for families that were never registered. The same holds after applying an update and reloading offline.
- Required tests: Extend the existing first-offline-launch Playwright spec with the loaded-FontFace assertion and an "update → offline reload" variant. Add a unit test that the revision script's manifest includes every `dist/assets/**/*.ttf`.
- Effort: M · Related: #293 (first offline launch), AUD-SH05-A (revision injection is sound), DEEP_AUDIT OPS-001 (`docs/audit/DEEP_AUDIT_2026-07-12.md:186-193`) recommended a build-time precache manifest (`injectManifest`). Only the version half of that was implemented, and this finding is the remaining half.

### F-03: Broad shell contexts defeat the screen `memo`, and every mounted section refreshes on every foreground

- Category: performance · Severity: **Medium** · Target: T1, T2
- Verification: STATIC-CONFIRMED (the re-render and refresh fan-out); NEEDS-RUNTIME for the cost · Confidence: high / medium
- Location:
  - `core/providers/NavigationProvider.tsx:316-340` (value literal)
  - `features/gamification/GamificationProvider.tsx:171-181` (value literal)
  - `core/providers/AppProviders.tsx` (`AppBootstrapStateContext` inline value)
  - `app/index.tsx:118-130` (memo comment)
  - `lib/useForegroundRefresh.ts:33-49`
- Evidence:
  - Both provider values are new object literals on every render. React Compiler is not enabled (no babel or app.json flag).
  - `NavigationContext` consumers include HabitsScreen, OverviewScreen (plus DashboardCard, NextBestActionHero, TodayProgressStrip and FirstRunOnboardingCard), HealthScreen, PlanningHubScreen, QuickCaptureOverlay, InAppNoticeBanner, GlobalCommandCenterHost, ShellRewardChips and NotificationResponseHost. All of them re-render on every tab switch and modal toggle, so `memo` does not help them.
  - `useGamification()` is consumed by Calories, Habits, Pomodoro, Todos, Workout, WorkoutSession and Overview, usually only for `recordAction`. Every snapshot, celebration or isLoading change, which means every XP award, re-renders all of them.
  - `useActiveForegroundRefresh` calls `useForegroundRefresh(handleRefresh)` whatever `isActive` is. None of the 7 callers (Calories, Habits, Health, Overview, Pomodoro, Todos, Workout screens) has an `isActive` early return in its refresh callback, so every mounted section re-queries on every visibilitychange or AppState foreground. Overview alone runs 15 parallel reads, including unbounded `listTodos()` (see F-06). The D9b contract (known-gaps line 28) defers only _rollover_ refreshes for inactive sections, not foreground refreshes.
- Current: Tab switches and awards cause broad re-renders. Returning to the tab triggers N section reloads.
- Expected: Consumers that need only actions do not subscribe to changing state. Foreground refresh only for the active section, with inactive ones marked stale as D9b already does for rollover.
- Root cause:
  - One context carries both changing state (`activeSection`, modal flags, snapshot) and stable actions, so action-only consumers re-render on every state change. On a tab switch `activeSection` really changes, so `useMemo` alone cannot fix Navigation; it only removes the extra re-renders caused by parent renders.
  - The foreground listener is not gated.
- Consequence: Contributes to the section-switch latency budget (CG-4: measured 733–761 ms against an 800 ms ceiling, with one 910 ms breach) and to battery and jank on mid-range Android (T2). This is not a correctness problem.
- Proposed resolution:
  - Split each provider into a state context and a stable actions context: `NavigationActionsContext` (`setActiveSection`, open/close functions, `consumePendingHabitFocus`) and `GamificationActionsContext` (`recordAction`). Move the action-only consumers (HabitsScreen, the cards, the hosts and the seven `recordAction` screens) onto them.
  - Memoize the remaining values, the bootstrap value included.
  - Make `useActiveForegroundRefresh` mark inactive sections stale and refresh them on activation.
- Acceptance criteria: React Profiler shows that a tab switch re-renders only the outgoing and incoming sections and the shell. An award does not re-render inactive screens. A foreground with 6 sections mounted produces one section's reads.
- Required tests: unit test of the foreground-listener gating (extend `tests/foregroundListeners*`); a re-run of the CG-4 timing lane before and after.
- Effort: S–M · Related: CG-4, W8-1 perf follow-up, F-06.

### F-04: The theme contrast gate misses rendered pairs, including a 1.67:1 update-banner button in three themes

- Category: accessibility · Severity: **Medium** · Target: T1, T2
- Verification: STATIC-CONFIRMED (ratios computed from theme tokens) · Confidence: high
- Location:
  - `scripts/validate-theme-contrast.mjs` (pair list)
  - `core/ui/UpdateAvailableBanner.tsx:208-211` (Refresh button: `tokens.textOnAccent` on `tokens.accent`)
  - The theme files `midnight-blue`, `royal-purple`, `crimson-red`, `light`, `nord-arctic`
  - `core/ui/SectionErrorBoundary.tsx` (fallback body)
- Evidence (`agentF_contrast_extra.out.txt`):
  - `textOnAccent #FFFFFF` on `accent` measures **1.67:1** in midnight-blue (#7DD3FC), royal-purple (#FBBF24) and crimson-red (#FBBF24). The royal-purple comment that justifies the white pin is wrong for this pair.
  - light `iconMuted #9AA2B1` on `#FFFFFF` measures **2.57:1**, below the 3:1 required for non-text UI. It is used in about 31 places, including modal close icons. It also contradicts the "both stay >= 3:1" comment at `app/index.tsx:186-187`; the rail tile backgrounds differ, so the tile case NEEDS-RUNTIME.
  - nord-arctic `dangerText` on `surface` measures 4.45:1 against the 4.5 required.
  - The SectionErrorBoundary fallback body `#64748b` on `#f8f7ff` measures 4.47:1.
  - The CI gate (`ci.yml:73`) passes because these pairs are not in its list.
- Current: The gate reports pass while rendered text and icons fail WCAG AA.
- Expected: The gate covers every token pair the UI actually renders.
- Root cause: The validator's pair list was hand-curated, and some components use pairs outside it.
- Consequence: Low-vision users cannot read the "Refresh" call to action, the very button that applies updates, in 3 of the 14 shipped themes.
- Proposed resolution:
  - Add `textOnAccent/accent`, `iconMuted/surface|background`, `dangerText/surface` and the boundary fallback pair to the validator.
  - Fix the tokens: derive `textOnAccent` by luminance in `createTheme`, darken light `iconMuted` to ≥3:1, and nudge nord `dangerText`.
  - Use tokens for the fallback colours.
- Acceptance criteria: `npm run validate:themes` fails on HEAD's tokens, then passes after the token fixes.
- Required tests: the validator pairs themselves; a Vitest test that iterates `THEME_REGISTRY` and asserts each new pair.
- Effort: S · Related: none in known-gaps.

### F-05: Missing hardening headers on Vercel (already recorded, still open)

- Category: security · Severity: **Low** (T1: no third-party origins, no `dangerouslySetInnerHTML`/`eval` sinks found) · Target: T1, T3
- Verification: STATIC-CONFIRMED · Confidence: high
- Location: `vercel.json` (headers: only COEP `require-corp` and COOP `same-origin`)
- Evidence: There is no `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors` or `Cache-Control` split. Hashed `/_expo/static/*` should be immutable, while `/sw.js` and `/index.html` should be no-cache. The SPA rewrite `/(.*) → /index.html` serves HTML with a 200 for missing assets, so `nosniff` matters. **This is DEEP_AUDIT_2026-07-12 OPS-003, which is still accurate.** Not a new finding.
- Proposed resolution:
  - Add headers. CSP `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' <supabase origin when T3>; frame-ancestors 'none'`. Verify against the RNW inline styles and the SQLite worker.
  - Add `nosniff`, `Referrer-Policy: no-referrer` and the cache split.
- Acceptance criteria: securityheaders-style check on a preview deploy; the full E2E suite passes on the preview with CSP enforced.
- Required tests: a deploy smoke test that asserts the response headers.
- Effort: S · Related: OPS-003, F-08 (runtime cache can store a rewritten HTML).

### F-06: Gamification ledger and Overview lists are read without bounds on every award, refresh and foreground

- Category: performance · Severity: **Low** (Medium at multi-year data volumes) · Target: T1, T2
- Verification: STATIC-CONFIRMED (query shape); NEEDS-RUNTIME (cost) · Confidence: high
- Location: `features/gamification/gamification.data.ts:292-370` (`readLedgerSnapshot`), `features/overview/OverviewScreen.tsx` (`loadSummaries`: `listTodos()`, `listProjects`, `listGoals`, `listHabits`, `listRoutines`)
- Evidence:
  - `readLedgerSnapshot` selects every `gamification_events` row with no `WHERE` or `LIMIT`, then aggregates and sorts in JS. It runs twice per award (`computeAward` plus `readGamificationSnapshot`), on every provider refresh and on every foreground (F-03). The ledger gains about 5–15 rows per active day and is never pruned.
  - Overview's `listTodos()` is a `SELECT *` over all non-deleted todos, completed ones included, just to compute summaries.
  - By contrast, `momentum.data.ts` bounds every source with `ORDER BY … DESC LIMIT`, which is sound.
- Proposed resolution: Compute totals with SQL aggregates (`SUM(xp)`, `COUNT(*) GROUP BY event_kind`), limit the day-scoped reads to a `date_key` window, and use the existing `(date_key, xp)` index. Give Overview count/today-scoped queries instead of full lists.
- Acceptance criteria: Award and refresh query time stays flat with a seeded 3-year ledger; Overview reads O(today) rows.
- Required tests: a data-layer test with a large seeded ledger asserting identical snapshot output from the aggregate path; a perf smoke test in the CG-4 lane.
- Effort: M · Related: F-03, CG-4.

### F-07: A single 5.2 MB entry bundle carries every vector-icon family through the barrel import

- Category: performance · Severity: **Low** · Target: T1
- Verification: STATIC-CONFIRMED (pre-existing `dist/`) · Confidence: medium (dist provenance)
- Location: 59 sites importing `from '@expo/vector-icons'`; `dist/_expo/static/js/web/entry-*.js` (5,224,114 B); `dist/assets/**` (35 TTFs, MaterialCommunityIcons.ttf at 1.3 MB)
- Evidence: There is no route-level splitting (single route). The bundle holds about 13k glyph-map pairs (~320 KB) for icon sets that are never rendered. All 35 font files ship with the app, though only MaterialIcons, MaterialCommunityIcons (if used) and Nunito are needed. The `todoNotificationActions` chunk is native-only but still exported.
- Proposed resolution: Use per-family imports (`@expo/vector-icons/MaterialIcons`) and lint against the barrel (`no-restricted-imports`). Consider lazy `import()` for the heavy overlays (Achievements, Weekly Review, Command Center).
- Acceptance criteria: The entry bundle shrinks measurably and `dist/assets` contains only the fonts that are used.
- Required tests: a bundle-size budget check in CI (script over `dist/`).
- Effort: S–M · Related: F-02 (fewer fonts to precache), CG-4.

### F-08: PWA metadata and pre-render gaps

- Category: ux / ops · Severity: **Low** · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: high
- Location: `dist/index.html`, `app/_layout.tsx` (Head inside ThemedRoot), `core/providers/AppProviders.tsx` (BootstrapGate copy), `public/manifest.json`, `public/sw.js:162-207`
- Evidence:
  - The static `index.html` has no `<link rel="manifest">`, `theme-color`, `description` or `apple-touch-icon`. `Head` injects them only after the bootstrap gate opens and fonts load, which hurts installability heuristics and the iOS home-screen icon.
  - The prerendered body is the light-theme BootstrapGate text "Checking local backup ownership before remote backup is enabled." That copy describes cloud behaviour in the local-only T1 build, and in dark themes it flashes light (overlaps with **DEEP_AUDIT UX-003, theme flash, still open**; there is no `app/+html.tsx`).
  - `dist/_sitemap.html` (the expo-router dev sitemap) is exported and publicly reachable.
  - The manifest has `orientation: "portrait"`, which locks installed Android tablets and foldables out of the rail layouts the shell supports (≥900 px). It also has no `id`.
  - The runtime cache does not check content-type, so a rewritten `index.html` returned for a missing asset path is cached under that asset URL.
- Proposed resolution:
  - Add `app/+html.tsx` with the manifest link, theme-color, apple-touch-icon and an inline pre-paint theme script (this also fixes UX-003).
  - Use neutral gate copy for T1.
  - Disable the sitemap (`expo-router` plugin option `sitemap: false`).
  - Set `orientation: "any"` and add an `id`.
  - In sw.js, skip `cache.put` when the request destination is not `document` and the response is `text/html`.
- Acceptance criteria: `dist/index.html` contains the manifest link and theme-color; `/_sitemap` returns the SPA, not the sitemap; Lighthouse PWA installability passes.
- Required tests: a unit or E2E check over `dist/index.html`; an sw unit test for the HTML-for-asset case.
- Effort: S · Related: UX-003, F-02.

### F-09: Accessibility of transient UI: no live regions, the celebration auto-dismisses, modal first focus, and the tablist becomes unreachable

- Category: accessibility · Severity: **Low** · Target: T1, T2
- Verification: STATIC-CONFIRMED (missing attributes); INFERENCE (focus target) · Confidence: medium
- Location:
  - `features/gamification/RewardCelebrationOverlay.tsx:207-211, 237-297`
  - `core/ui/InAppNoticeBanner.tsx`, `core/ui/ConnectivityIndicator.tsx`, `core/ui/UpdateAvailableBanner.tsx`
  - `core/ui/Modal.tsx:130-142`
  - `app/index.tsx` (TabButton roving tabindex; `health` tabpanel; tablist children at 613-696 and 711-734)
- Evidence:
  - None of the toast, banner or celebration surfaces sets `aria-live`/`accessibilityLiveRegion` or `role="status"`, so screen readers never announce XP, notices, offline state or updates.
  - The celebration auto-dismisses after 2800 ms even while it has focus or hover (WCAG 2.2.1).
  - Its card is `accessible` with `accessibilityRole="summary"` and wraps the Continue button. On iOS, `accessible` collapses its children, which can hide the button from VoiceOver (T2).
  - In `Modal`, the full-screen scrim "Dismiss" Pressable comes before the panel in the DOM. RNW's focus trap focuses the first focusable descendant, so initial focus likely lands on "Dismiss", not on the dialog content (INFERENCE).
  - When `activeSection === 'health'` (a seventh section with no tab), no TabButton has `tabIndex=0`, so keyboard users cannot Tab into the tablist. The health tabpanel's `aria-labelledby` points at a nonexistent tab id.
  - The capture button, logo and reward chips sit inside the `role="tablist"` View, which is invalid ARIA ownership; the comment at `app/index.tsx:165-168` acknowledges it.
- Proposed resolution:
  - Add `role="status"`/`accessibilityLiveRegion="polite"` to the banners and the celebration.
  - Pause the auto-dismiss on focus or hover, or drop it while a screen reader is enabled.
  - Remove `accessible` from the celebration card wrapper.
  - Move the scrim after the panel, or set `tabIndex=-1` on the scrim.
  - When no tab matches, fall back the roving tabindex to the first tab, and label the health panel by its heading.
  - Move the non-tab children out of the tablist.
- Acceptance criteria: axe reports no ARIA-ownership or labelledby violations; a keyboard Tab from the health section reaches the tablist; screen-reader announcements fire (manual VoiceOver/TalkBack check).
- Required tests: a Playwright and axe pass on the shell with health active; a unit test for roving-index selection.
- Effort: S–M · Related: none recorded.

### F-10: A same-entity foreground award makes reconcile skip an earlier-day check-in, which spends and later refunds a freeze

- Category: correctness · Severity: **Low** · Target: T1, T2
- Verification: INFERENCE (code path confirmed; the effect depends on timing against housekeeping) · Confidence: medium
- Location: `features/gamification/gamification.data.ts` (`awardGamificationAction` → `claimForegroundAward(\`${kind}:${entityId}\`)`; `reconcileDayAwards`skip test against`pendingForegroundAwards`; `computeAward`freeze preparation;`releaseStaleFreezes`)
- Evidence:
  - The pending key has no date, so `reconcileDayAwards` skips every candidate for that `kind:entityId` on every day.
  - Scenario: a habit checked yesterday but left unpaid (crash or reload before the award), then checked again today. During today's foreground award, reconcile skips yesterday's same-habit row. `planAutoFreeze` sees yesterday as missed and spends a banked freeze on it.
  - The next housekeeping pass pays yesterday's award and `releaseStaleFreezes` refunds the freeze.
  - Net effect: a brief wrong freeze count and a misleading "freeze used" state. The ledger is not corrupted (UNIQUE `(event_kind, source_key)`).
- Proposed resolution: Key the pending map with the source key (`${kind}:${actionSourceKey(kind, entityId, dateKey)}`) so only the same day's candidate is skipped.
- Acceptance criteria: With an unpaid prior-day completion of habit H, a foreground award for H today spends no freeze.
- Required tests: a Vitest data test (sql.js harness as in the existing `tests/gamification*.test.ts`) for this scenario.
- Effort: S · Related: #277 (serialisation and freeze-before-XP, verified present).

### F-11: The Overview zero-data gate ignores history older than 7 days for Focus, Workout and Calories users

- Category: ux · Severity: **Low** · Target: T1, T2
- Verification: STATIC-CONFIRMED · Confidence: high
- Location: `features/overview/overview.domain.ts:485` (`hasTrackedDashboardData`); `OverviewScreen.tsx` (momentum loaded with `days: 1`)
- Evidence: The gate's focus, workout and calorie signals cover only the 7-day summary window, and momentum covers only today. A user who used only Focus or only Calories and returns after more than 7 days sees "Nothing tracked yet" and the first-run onboarding card again. `gamificationSnapshot.totalXp`, a durable all-time signal, is available on the screen but unused. Todos, habits, goals and projects are durable entities, so they are unaffected. This is a gap left by #302.
- Proposed resolution: Also treat `totalXp > 0`, or an `EXISTS` over pomodoro, workout or calorie rows, as tracked data.
- Acceptance criteria: With only 10-day-old pomodoro sessions, Overview shows the dashboard and not the onboarding card.
- Required tests: a domain unit test for `hasTrackedDashboardData` with old-only data plus XP.
- Effort: S · Related: #302.

### F-12: Theme slot appearance is not validated on load or import

- Category: correctness · Severity: **Info** · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: medium
- Location: `core/providers/ThemeProvider.tsx` (`resolveSlots`: only `isThemeId`), `core/backup/backupSettings.ts:253-262` (slots sanitised by string length)
- Evidence: A hand-edited or old backup can put a dark theme in the light slot. The app then renders dark under "Light" mode, and system-mode switching appears broken. There is no crash.
- Proposed resolution: In `resolveSlots`, reject IDs whose registry appearance does not match the slot, and fall back to the default.
- Required tests: a unit test of slot resolution with a mismatched appearance.
- Effort: S.

### F-13: Vestigial shell code

- Category: maintainability · Severity: **Low** · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: high
- Location / evidence:
  - `features/command/CommandCenterProvider.tsx`: `launcherSuppressed` is computed but never read. `useCommandLauncherSuppressed` (Pomodoro:226, Workout:571) only causes provider re-renders. `COMMAND_EXPERIMENT_ENABLED = true` is a dead constant gate.
  - `core/ui/UpdateAvailableBanner.tsx` doc refers to a nonexistent "Command Center launcher (zIndex 80)".
  - `app/index.tsx`: the stale comment at 142-145, `RAIL_ITEMS = NAV_ITEMS` and `navActiveSection = activeSection` aliases, and the leftovers from the `health` section with no tab (see F-09).
  - `features/overview/OverviewScreen.tsx:674-681`: a duplicated comment block.
  - Modules with zero production importers (checked by grep): `core/ui/Chip.tsx` and `core/ui/ListRow.tsx` (none, not even tests); `core/ui/CheckNode.tsx` and `core/ui/motion/useXpFloat.ts` (tests only). The `core/ui/illustrations/icons` and `core/theme` barrels are used.
- Proposed resolution: Delete the dead state and hook and the unused modules (or record why they are kept as a design-system reserve), and fix the stale comments.
- Acceptance criteria: `rg` shows no references; typecheck, lint and tests are green.
- Effort: S.

## Checked and found sound

- **Shell revision (AUD-SH05-A):** `scripts/pwa-shell-revision.mjs` injects a content-derived `sha-…` on every export path (`build:web`, `build:e2e`, dist sync) and asserts it is content-derived. sw.js is excluded from the hash. `dist/sw.js` has `CACHE_VERSION = 'sha-724a433134449360'`.
- **COOP/COEP:** consistent across `vercel.json`, `metro.config.js` middleware and `app.json` (expo-router headers and `extra.router.headers`). `public/privacy.html` loads no external resources, so it is COEP-safe. The app makes no third-party resource requests.
- **Update apply flow (#293/#294):** asks for confirmation when drafts are unsaved (bound to the draft revision), waits on `waitForPendingLocalWork(5000)` before SKIP_WAITING and again before reload, blocks with Retry on timeout, falls back to a reload after 10 s, and only the requesting tab reloads (`applyRequested`). The visibility update check is throttled to 1 per hour.
- **SW cache hygiene:** `activate` deletes only `superhabits-shell-*` caches other than the current one. Lookups are scoped to its own `cacheName`. Cross-origin and non-GET requests pass through. A navigation to `/` (with query) is served from the precache. Boot-critical install failures fail loudly.
- **Hash-based navigation:** the URL path is always `/`, so the SPA rewrite and offline navigation fallback suffice.
- **Inactive sections:** marked `inert` and `aria-hidden`. Sections mount lazily on first visit.
- **Reduced motion:** confetti and cross-fades are disabled under reduced motion (`core/theme/motion.ts`). `ThemeProvider` value is memoized.
- **Modal:** children are unmounted while hidden. RNW handles Escape.
- **Pressable roles:** good coverage (scan). The only gaps are in `core/linked-actions` and the MenuSheet container, which are outside my scope.
- **Touch targets:** Button `sm` has hitSlop/minHeight, and the bar tabs have `BAR_TAB_MIN_WIDTH` 44.
- **Safe areas:** `Screen` uses `useSafeAreaInsets`, with a 48 dp Android edge-to-edge fallback.
- **Gamification idempotency:** `UNIQUE(event_kind, source_key)` (migration 25) with `INSERT OR IGNORE`. Quests are PK `(date_key, quest_id)`, freezes PK `date_key`, badges PK `badge_id`.
- **Gamification fixes:** #277 (serialised reward lock, freeze before XP) and #283 (`workoutRewardDateKey`) are present. The AUD-SH16-A quest paid-set fix is present in `computeActionReward`. The legacy todo source keys prevent double pay after the upgrade.
- **Gamification domain:** `levelFromXp` is bounded. Quest rotation is deterministic (FNV-1a plus mulberry32 on the date key). `planAutoFreeze` caps at `MAX_BANKED_FREEZES`.
- **Momentum:** every source is bounded `ORDER BY … DESC LIMIT`, SELECT-only, and the deleted-habit history rule is applied consistently.
- **Contrast gate in CI:** it runs (`ci.yml:73`), though its coverage is incomplete (F-04).
- **Onboarding card:** `addHabit`/`addTodo` are guarded by `pendingAction` with no fake success on failure. Using `.data` from a feature UI component matches the layering rules.
- **Injection sinks:** no `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function` or `window.open` in app/core/features/lib.

## Doc/code drift noticed

- `AGENTS.md:197` says "bump `CACHE_VERSION` on every shell-changing deploy", and the `public/sw.js:5` header comment says the same. Both contradict the generated-revision contract at sw.js:14-24 and in CLAUDE.md.
- The sw.js header comment says the HTML scan picks up fonts. In reality fonts are referenced only from JS (F-02).
- CLAUDE.md says localhost requests are "network-first". The worker actually does a plain network passthrough with no cache.
- CLAUDE.md says schema version 25. The brief says 27, and `core/db/client.ts` has blocks past 25 (migration 26 exists).
- CLAUDE.md and AGENTS.md describe "six sections". `health` is a reachable seventh section with no tab (F-09).
- The CLAUDE.md `createId` prefix list does not include `gxp`, which `gamification.data.ts:750` uses for ledger rows.
- The `SectionErrorBoundary` doc claims "NO theme hook / provider-free primitives", but it imports `core/ui/Text`, which calls `useAppTheme()`/`useCardInk()`.
- The `UpdateAvailableBanner` doc refers to a "Command Center launcher (zIndex 80)" that no longer exists.
- The comment at `app/index.tsx:118-130` claims `memo` prevents rebuilds of inactive screens, which the unmemoized contexts defeat (F-03).
- The `royal-purple` theme comment that justifies white `textOnAccent` is wrong (F-04).

## Open questions / needs runtime verification

1. **F-02:** On a production-like origin, install, go offline after an update and reload. Check `document.fonts.check` for Nunito and MaterialIcons, measure the splash duration, and screenshot the icon glyphs.
2. **F-03:** Run React Profiler on a tab switch and an XP award with all sections mounted, and count the SQL reads per foreground event.
3. **F-09:** Check which element gets initial focus in `Modal` on RNW (scrim "Dismiss" or panel), and whether VoiceOver reaches the celebration's Continue button on iOS.
4. **F-04:** Measure light `iconMuted` against the actual inactive rail tile background, to settle the `app/index.tsx:186` "≥3:1" claim.
5. **Mouse drag:** The section pan gesture (`app/index.tsx:496-524`) is not disabled on the side-rail layout. Check whether a mouse drag on desktop switches sections unintentionally.
6. **InAppNoticeBanner (T2):** It uses RN `SafeAreaView`, which `core/ui/Screen.tsx:36` notes can report a zero inset under Android 15 edge-to-edge. Check whether the banner overlaps the status bar on an Android 15 device.
7. **Unsaved drafts:** The HANDOFF already records the Quick capture overlay and goal/project/review editors as unregistered `useUnsavedDraft` follow-ups. I also noticed TodosScreen `title`/`notes` and HabitsScreen `name` form state that may need the same check. Not re-reported.
