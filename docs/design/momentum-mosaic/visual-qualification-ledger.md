# Momentum Mosaic — Visual Qualification Ledger

Tracks real browser-rendered intermediate visual checkpoints across M1–M5 (Amendment #1 & Amendment #7) compared against the pinned Momentum Mosaic HTML prototype (`f2eb93203c24942dd81d2d6dc860a881f04f4c45`).

> Note: Playwright Chromium / WebKit emulation is always distinguished explicitly from physical iPhone Safari / Android device testing. Passing automated tests does not establish visual acceptance; owner visual judgment controls acceptance.

## Baseline (Phase A — `689b190a`)

- Captured 42 reference screenshots (`1440×900` & `390×844`, dark & light, all 9 pages + active Focus/Workout/mini-session) and 12 current-app screenshots (`dist/`).
- Confirmed defects logged: Sprout mascot, sterile white wireframe, broken single-column desktop stretch, 7-item cramped mobile bar, modal-trapped supporting pages, auto-submitting AI prompts, solid-purple PWA icons (`#8B5CF6`), Expo blueprint app icon, raw RN `Text` in gamification.

## M1 Checkpoint — Design System, Artwork Core & 9-Page Shell

- Status: **PASS & MERGED TO `main` (`68d83261`, PR `#335`, exact-head Codex clean on `7bb6cb86f0`, 26/26 Linux visual baselines PASS at `maxDiffPixels: 0`)**.
- Evidence (`2026-12-12`, `feat/mm-m1-design-system-and-shell`):
  - Captured 39 Chromium screenshots across `1440×900`, `390×844`, and `320×640` in Dark (fresh-install default `data-theme="dark"`) and Light (`data-theme="light"`) modes across all 9 destinations (`#overview`, `#todos`, `#habits`, `#pomodoro`, `#workout`, `#calories`, `#momentum`, `#assistant`, `#settings`).
  - Zero console errors and zero page errors across all viewports and themes.
  - Verified direct deep-link startup (`/#todos`), browser `Back`/`Forward` (`#todos` → `#habits` → `#todos` → `#habits`), and OPFS single-tab lock safety.
  - Verified desktop 220px sidebar (`BrandMark` + `WORKSPACE` 6 colored module icon tiles inside warm butter `#FFE096` active pill + `PERSONAL` 3 supporting pages), 6-tab mobile bottom bar with zero overflow even at `320px`, universal mobile supporting-page header icons (`Assistant`, `Momentum`, `Settings`), and `ModuleArt` geometric empty-state artwork replacing retired Sprout/clipart.
  - 3 non-blocking Momentum Mosaic app icon candidates saved to `docs/design/momentum-mosaic/icon-candidates/` (`candidate-a-flat-bevel.jpg`, `candidate-b-soft-3d-clay.jpg`, `candidate-c-editorial-pinwheel.jpg`) for owner selection.
  - Emulation disclosure: Verified on Playwright Chromium desktop/mobile viewports; physical iPhone Safari / Android device testing not yet executed in M1.

## M2 Checkpoint — Today (Approved Lock), To Do (10/10 Lock) & Habits

- Status: **PASS & MERGED TO `main` (`9ac9884c`, PR `#336`, exact-head Codex clean on `c290625c36`, 26/26 Linux visual baselines PASS at `maxDiffPixels: 0`, post-merge `main` CI `49000482232` SUCCESS)**.
- Evidence (`2026-12-12`, `feat/mm-m2-today-todo-habits` rebased onto `68d83261`):
  - Captured 27 Chromium screenshots across `1440×900`, `390×844`, and `320×640` in Dark & Light modes across Today (`overview`), To Do (`todos`), and Habits (`habits`), populated & empty states, with 0 console errors and 0 page errors.
  - Visual review against pinned HTML reference caught and fixed 4 real defects before opening PR:
    1. `WorkspacePage.tsx`: stack header vertically on narrow phones (`<520px`) so titles never squeeze into a narrow column next to action buttons.
    2. `PageHeader.tsx`: apply the same `<520px` vertical header stacking so To Do's `WORKSPACE / TO DO` title & subtitle remain full-width on `390px` and `320px`.
    3. `OverviewScreen.tsx`: removed `alwaysShowSupporting` so desktop Today (`>=1024px`) does not duplicate sidebar Personal nav icons, and aligned primary `+ Add` label to `Quick capture`.
    4. `HabitsScreen.tsx`: added `<SupportingHeaderActions />` so mobile/tablet Habits exposes universal Momentum, Assistant, and Settings access (Amendment #5).
  - Emulation disclosure: Verified on Playwright Chromium desktop/mobile viewports; physical iPhone Safari / Android device testing not yet executed in M2.

## M3 Checkpoint — Focus, Workout & Nutrition Studios

- Status: **PASS & MERGED TO `main` (`fa2d3d8d`, PR `#337`, exact-head Codex clean on `615de70af7`, 26/26 Linux visual baselines PASS at `maxDiffPixels: 0`, post-merge `main` CI `49015648989` SUCCESS)**.
- Evidence (`2026-12-12`, `feat/mm-m3-focus-workout-nutrition` rebased onto `9ac9884c`):
  - Captured 22 Chromium screenshots across `1440×900`, `390×844`, and `320×640` in Dark & Light modes across Focus (idle + active + `ActiveSessionMiniBar` on Today), Workout, and Nutrition, with 0 console errors and 0 page errors.
  - Visual review against pinned HTML reference and proactive pre-PR E2E sweep caught and fixed:
    1. `CaloriesDailyHero.tsx`: dark-mode contrast defect on the `0% of daily goal` footer strip inside the mint hero tile (`1.10:1` dark ink on dark `tokens.surface`); switched to a translucent light pill (`rgba(255, 255, 255, 0.72)`) with `MODULE_TILES.nutrition.ink` and `trackColor="rgba(29, 56, 49, 0.14)"`, verified crisp in re-captured Dark Mode desktop & mobile PNGs and 13/13 `a11y.spec.ts` PASS.
    2. `WorkspacePage.tsx`: restored explicit `flex: 1` on `<SafeAreaView>` and `<ScrollView>` so all `scroll={true}` workspaces own a single bounded viewport scroller on web (`workout-w95.spec.ts` 100% PASS).
    3. Universal 44×44px touch targets across Focus (`Custom focus duration`), Nutrition (`QuantityScalerControl` unit/preset chips, `MealGroupedDayLog` add/edit/delete, `CaloriesEntryFields` macro inputs, `+ Food` header CTA) + `SupportingHeaderActions` wired into all 3 headers (`v2-responsive-sweep.spec.ts` 100% PASS).
  - Emulation disclosure: Verified on Playwright Chromium desktop/mobile viewports; physical iPhone Safari / Android device testing not yet executed in M3.

## M4 Checkpoint — Momentum, Simplified AI Assistant, Settings & Themes

- Status: **PASS (Local Browser Gate + 4 Linux CI Baselines Visually Verified & Adopted on PR `#338`)**; PR `#338` merge gated on external GitHub Codex review usage-limit reset.
- Evidence (`2026-12-13`, `feat/mm-m4-momentum-assistant-settings` rebased onto `fa2d3d8d`, PR `#338`):
  - Captured 19 Chromium screenshots across `1440×900`, `390×844`, and `320×640` in Dark & Light modes across Momentum (`#momentum`), Simplified AI Assistant (`#assistant` off/empty/prefilled-not-sent), and Settings (`#settings`), with 0 console errors and 0 page errors.
  - Verified strictly prefill-only starter suggestions (`ASSISTANT_STARTER_PREFILL: { inputVal: 'Plan my day', stillShowsEmptyHeading: true }` + `tests/assistantStarterPrefill.test.ts`).
  - Visually inspected all 4 refreshed Linux CI PNGs from run `49141342193` artifact `16688385308` (`settings-top-390-light`, `settings-top-1280-dark`, `settings-backup-390-light`, `achievements-390-light`) via `read_file` and adopted into `e2e/__screenshots__/visual-regression.spec.ts/` + `docs/ui-ux/v3-audit/w15/golden-manifest.md`.
  - Visual review caught and fixed:
    1. `app/index.tsx` + `SettingsScreen.tsx`: removed duplicate `"Personal / Settings / Settings"` header + double `<ScrollView>` wrapper and migrated `SettingsScreen` to `WorkspacePage` (`1160px` wide desktop two-column layout + `<SupportingHeaderActions />`), re-verified crisp in desktop Dark/Light & mobile Dark PNGs.
    2. `AssistantSurface.tsx`: restored `inline?: boolean` + `minHeight: 0` + raised all interactive header/composer/drawer controls (including conversation rows in `renderConversationRows`) to `>= 44×44px` CSS hit areas (`e2e/assistant-byom-mock.spec.ts` 3/3 PASS).
  - Emulation disclosure: Verified on Playwright Chromium desktop/mobile viewports; physical iPhone Safari / Android device testing not yet executed in M4.

## M5 Final Qualification — Full Matrix, Legacy Cleanup & Preview Review Package

- Status: **PASS (Local Chromium Qualification Gate)**; stacked M5 PR CI running; M4 PR `#338` & M5 PR merges gated strictly on external GitHub Codex review usage-limit reset.
- Evidence (`2026-12-13`, `feat/mm-m5-cleanup-and-qualification` stacked on `67111852`):
  - `e2e/m5-momentum-mosaic-qualification.spec.ts` **4/4 PASS** (33.7s):
    1. Direct `#hash` deep-link startup (`/#todos`), browser `Back`/`Forward`, and OPFS SQLite persistence across reload (0 console/page errors).
    2. Simultaneous active **Focus + Workout** sessions across modules, `ActiveSessionMiniBar` pause/resume/return, and automatic dual-session restoration across reload (0 console/page errors).
    3. Responsive & theme matrix across `320×640`, `360×780`, `390×844`, `430×932`, `768×1024`, and `1440×900` in Dark & Light modes with `reducedMotion: 'reduce'` (0 horizontal overflow `scrollWidth <= innerWidth + 1`, saved Light/Dark theme persistence across reload, 0 console/page errors).
    4. AI Assistant starter-suggestion prefill-only guard (tapping `"Plan my day"` prefills composer without auto-submitting and fires 0 outbound network requests).
  - `e2e/a11y.spec.ts` **13/13 PASS**; `e2e/portable-backup.spec.ts` **11/11 PASS**.
  - Emulation & device disclosure: Executed on Playwright Chromium desktop/mobile viewports. Playwright WebKit (`webkit-2272`) is not installed on this Windows host, and physical iPhone Safari / physical Android device testing was not executed. Chromium emulation is not represented as physical iPhone Safari qualification.
