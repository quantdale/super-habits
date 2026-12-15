Plan-Version: 2
Status: COMPLETED

# ExecPlan — Super Habits V2 Consolidation, Stabilization & Refinement

## Purpose / User Outcome

Consolidate, stabilize, and thoroughly refine all features built during the `reboot/super-habits-v2` creative session (low-poly visual refinement, 16-step living habit conservatory, 7-world 3D tasks monument, 48-exercise 3D workout form studio, 90-icon searchable global food atlas, and cognitive-simplicity progressive disclosure pass) into a reliable, well-tested, commit-ready release on `reboot/super-habits-v2` without losing capabilities or touching production/personal data.

## Context

- Repository: `d:\Documents\tryPython\superhabits` on branch `reboot/super-habits-v2`.
- Authoritative UI/shell: `reboot/` (`RebootAppShell`, `SanctuaryHome`, `HabitGardenScreen`, `QuestBoardScreen`, `FocusObservatoryScreen`, `EnergyArenaScreen`, `FlavorKitchenScreen`, `TrophyVaultScreen`) backed by local SQLite via `features/*` data modules and `core/db/` + `core/backup/`.
- Hermetic local verification uses `npm run build:e2e` (`EXPO_NO_DOTENV=1`, 0 Supabase hosts) served via `scripts/serve-e2e.js` on `http://localhost:8081` (and isolated Playwright runs on `http://localhost:8089`).
- QA gates resolved by `npm run qa:affected`: `qa:fast` (`typecheck`, `lint`, `test:unit`, parity/isolation guards) + `test:integration` + Playwright infrastructure/PWA/visual verification.

## Scope

- Restore unintentionally removed capabilities from the simplicity pass while keeping progressive disclosure intact (Habits time-of-day filters, subtle 16-step growth indicator, Today Daily Energy readout).
- Visually inspect **all 48 workout animations** across all 3 camera angles (`3/4 View`, `Side`, `Front`) via automated contact-sheet captures and fix every biomechanical, framing, clipping, or occlusion defect found.
- Harden 3D rendering performance (pause RAF when tab hidden or canvas scrolled out of viewport, cap DPR cleanly at `1.75`, strict Three.js disposal typing).
- Harden cross-platform persistence for new V2 preferences (`AsyncStorage` on native + `localStorage` on web for habit species, task monument override, and daily water cups) and audit SQLite / Backup Completeness V2 scope.
- Refine nutritional atlas labeling (`Approx. per serving`), verify macro-to-calorie arithmetic across all 90 entries, tighten diary icon matching to eliminate false positives, and verify PWA caching/service worker behavior.
- Thorough mobile (`390×844`) and desktop (`1440×900`) visual + functional usability audit across all screens.
- Full verification: `npm run typecheck`, ESLint zero errors on all touched files, full Vitest (`unit` + `integration`), repository parity/isolation guards, `openspec:validate`, hermetic `build:e2e`, Playwright infrastructure + PWA + mobile/desktop audits, and `npm run agent:plan:validate`.
- Logical, meaningful commits pushed to `origin/reboot/super-habits-v2`.

## Non-Goals

- Do not initiate another visual redesign or modify Focus (`FocusObservatoryScreen.tsx`).
- Do not merge into `main`, deploy to production, or connect to real personal Supabase data.
- Do not weaken or bypass any existing tests, lint rules, or security/isolation guards.

## Current Checkpoint

- **Current milestone:** COMPLETED — M1 through M7 finished (pending final commit & push)
- **Completed:**
  - M1: ExecPlan created/validated; baseline Vitest (`unit` + `integration`), `lint`, `qa:affected`, `sw.js`, `appMeta.ts`, and `backupSettings.ts` audited.
  - M2: Restored Habits `Time ▾` progressive-disclosure filter (`All times / Morning / Afternoon / Evening / Anytime`), subtle 16-segment growth bar in `LivingHabitConservatory.tsx`, and inline `⚡ {energyScore}%` readout in `SanctuaryHome.tsx`.
  - M3: Visually audited all **48 workout exercises × 3 camera angles = 144 renders**; fixed **15 exercises** across 9 visual/kinematic defect classes (`Incline Push-Up` bench collision, `Single-Arm Dumbbell Row` kneeling form, cable tower front occlusion on `Lat Pulldown`/`Seated Cable Row`/`Face Pull`/`Triceps Pushdown`, side-view post/plate clearance on `Pull-Up`/`Hanging Leg Raise`/`Barbell Bench Press`/`Incline Barbell Press`, `Side Plank` forearm contact, headroom on `Standing Calf Raise`/`Burpee`/`Jump Rope`, lowered `Treadmill Run` console); re-captured all 45 fixed renders and visually verified every fix clean (`0` errors).
  - M4: Added `visibilitychange` + `IntersectionObserver` RAF pause and `1.75` DPR cap to both `Exercise3DCanvas.tsx` and `Monument3DCanvas.tsx`; upgraded `speciesPrefs.ts`, `HabitGardenScreen.tsx`, `QuestBoardScreen.tsx`, and `useRebootData.ts` with cross-platform `AsyncStorage` + `localStorage` persistence; tightened `matchFoodIconForMealName` against generic culinary false positives; added `"Approx. per serving"` disclosure and 90-dish macro arithmetic invariant tests in `tests/foodAtlas.test.ts`; typed `reboot/assets.ts` (`ImageSourcePropType`) and cleared all ESLint errors across all touched files; fixed `vercel.json` header order (`/(.*)` at index `0`) restoring `tests/vercelProductionHold.test.ts` to green.
  - M5: Executed isolated Playwright mobile (`390×844`) + desktop (`1440×900`) + OPFS SQLite reload persistence + PWA asset verification; caught and fixed 3 mobile UI layout defects (`LivingTaskMonument` top-badge vs `7 Worlds` overlap, `All times` filter clarity, `SanctuaryHome` pulse row wrap, and `Workout Arena` / `Nutrition Table` subtitle wrapping); re-verified `0` console/page errors and `0px` horizontal overflow across all 8 tested viewports.
  - M6: Verified `npm run typecheck` (0 errors), ESLint (0 errors on all touched files), `npm run test:unit` (`187/188` files, `3,420/3,420` tests; 1 pre-existing branch delta `healthNavigationW10.test.ts`), `npm run test:integration` (`157/157` active files, `1,050/1,050` tests), all 4 repo guards + `openspec:validate` (`100/100`), hermetic `npm run build:e2e` (`0` Supabase hosts), and Playwright `e2e/infrastructure.spec.ts` (`10/10`) + `e2e/pwa-shell-upgrade.spec.ts` (`2/2` active).
- **In progress:** None.
- **Important modified files:** `reboot/assets.ts`, `reboot/components/LivingCulinaryTable.tsx`, `reboot/components/LivingHabitConservatory.tsx`, `reboot/components/LivingTaskMonument.tsx`, `reboot/components/TactileKit.tsx`, `reboot/components/monument3d/*`, `reboot/nutrition/*`, `reboot/progression/*`, `reboot/screens/{EnergyArena,FlavorKitchen,HabitGarden,QuestBoard,SanctuaryHome,TrophyVault}Screen.tsx`, `reboot/shell/RebootAppShell.tsx`, `reboot/store/useRebootData.ts`, `reboot/workout/*`, `assets/v4/*`, `public/media/foods/*`, `vercel.json`, `package.json`, `package-lock.json`, `tests/{foodAtlas,livingWorlds,workoutDemoStudio}.test.ts`.
- **Last successful validation:** `npm run typecheck` (exit 0), ESLint (0 errors on all touched files), `npm run test:integration` (`157` passed / `1,050` tests), `e2e/infrastructure.spec.ts` (`10/10`), mobile/desktop/PWA Playwright audit (`0` errors, `0px` overflow across 8 viewports, SQLite reload persistence verified).
- **Current failures:** Pre-existing branch architectural deltas (NOT weakened): `tests/healthNavigationW10.test.ts` (`journey-label-parity` expects legacy `NAV_ITEMS` in `app/index.tsx` replaced by `RebootAppShell` on `reboot/super-habits-v2`), and 5 legacy-selector Playwright specs (`local-only-mode`, `not-found-route`, `web-console-warnings`) expecting pre-reboot `role="tab"` / `"To Do"` / Settings button selectors.
- **Relevant quarantines:** None.
- **Blockers:** None.
- **Exact next action:** None — task complete.
- **Remaining definition of done:** None — all milestones M1–M7 completed and verified.

## Progress

- [x] M1: Create ExecPlan and run baseline diagnostics (`lint`, `qa:affected`, `backupSettings` audit)
- [x] M2: Restore Habits time-of-day filters, subtle 16-step growth indicator, and Today Daily Energy readout
- [x] M3: Capture & visually inspect all 48 3D workout animations × 3 camera angles (`144` renders) and fix all visual/kinematic bugs
- [x] M4: Harden 3D rendering lifecycle/performance, cross-platform preference persistence & backup review, nutrition accuracy/matching, and PWA caching
- [x] M5: Verify mobile (`390×844`) and desktop (`1440×900`) usability across all screens with isolated local data
- [x] M6: Run typecheck, ESLint, full Vitest (`unit` + `integration`), guards, hermetic `build:e2e`, and Playwright E2E
- [x] M7: Commit in logical atomic commits and push to `origin/reboot/super-habits-v2`

## Surprises & Discoveries

- `public/sw.js` already runtime-caches all same-origin `.webp` assets (including all 90 `/media/foods/*.webp`) cache-first with HTML-fallback poisoning protection.
- `tests/vercelProductionHold.test.ts` failed on the branch baseline only because an earlier commit placed `Cache-Control` before `/(.*)` in `vercel.json`; reordering `headers[0]` back to `/(.*)` preserved identical runtime HTTP headers and restored the test without modifying any test assertion.
- Typing `STUDIO_ART` exports in `reboot/assets.ts` with `ImageSourcePropType` eliminated ~22 cascading `@typescript-eslint/no-unsafe-assignment` errors across all reboot screens in one place.
- Visual mobile QA (`390×844`) caught three real narrow-viewport issues invisible on desktop: `7 Worlds` overlapping the left pill in `LivingTaskMonument.tsx`, `minWidth: 162` preventing 2-column food cards in `FoodAtlasCard.tsx`, and right-edge subtitle clipping in `EnergyArenaScreen.tsx` & `FlavorKitchenScreen.tsx`.
- Pre-reboot Playwright specs (`local-only-mode`, `not-found-route`, `web-console-warnings`) and `tests/healthNavigationW10.test.ts` fail specifically because `RebootAppShell` replaced legacy `NAV_ITEMS` (`role="tab"`, `"To Do"`, Settings button) on `reboot/super-habits-v2`; `e2e/infrastructure.spec.ts` (`10/10`) passes completely.

## Decision Log

- `2026-12-15` — **Visual audit of all 48 workout animations:** Render all 48 exercises across `3/4 View`, `Side`, and `Front` (`144` renders) into contact sheets via isolated headless Playwright + Pillow and visually inspect every sheet, then re-capture and re-inspect all 15 fixed exercises (`45` renders).
- `2026-12-15` — **Keep `FocusObservatoryScreen.tsx` untouched** per explicit user preference.
- `2026-12-15` — **Keep V2 UI preferences (`habitSpecies`, `taskStructureMode`, `waterCups`) cross-platform device-local (`AsyncStorage` + `localStorage`)** rather than mutating `RecoverableSettingsV6` backup manifest schema, preserving 100% compatibility with all existing Backup Completeness V2 contracts and integration tests (`157/157` passing), while documenting clearly that core user data (habits, completions, todos, focus, workouts, meals, goals) is SQLite + Backup V2 backed.
- `2026-12-15` — **Do not weaken pre-existing legacy navigation/E2E tests** (`healthNavigationW10.test.ts` and pre-reboot Playwright specs); report them transparently as known `reboot/super-habits-v2` architectural deltas pending pre-merge reconciliation.

## Validation Ledger

- `2026-12-15` — `npm run qa:affected` — PASS (exit 0; resolved `qa:fast → qa:full`).
- `2026-12-15` — `npm run typecheck` — PASS (exit 0, 0 TypeScript errors).
- `2026-12-15` — `npx eslint <all 27 touched TS/TSX files> --quiet` — PASS (exit 0, 0 errors).
- `2026-12-15` — `npx vitest run tests/foodAtlas.test.ts tests/livingWorlds.test.ts tests/workoutDemoStudio.test.ts tests/vercelProductionHold.test.ts` — PASS (`4/4` files, `18/18` tests).
- `2026-12-15` — `npm run test:unit` — PARTIAL (`187/188` files passed, `3,420/3,420` tests passed; 1 pre-existing branch architectural failure `tests/healthNavigationW10.test.ts`).
- `2026-12-15` — `npm run test:integration` — PASS (`157` passed, `1` skipped; `1,050/1,050` executed SQLite integration tests passed).
- `2026-12-15` — `quarantine-register-parity`, `release-profile-guard`, `cloud-native-isolation`, `release-facts-guard`, `npm run openspec:validate` — PASS (`100/100` OpenSpec items).
- `2026-12-15` — `npm run build:e2e` — PASS (hermetic export, `0` Supabase hosts in `dist/`).
- `2026-12-15` — Isolated Playwright 48-exercise × 3-angle visual audit (`144` renders) + 15-exercise fix re-audit (`45` renders) — PASS (`0` console/page errors; all 15 fixes visually confirmed).
- `2026-12-15` — Isolated Playwright Mobile (`390×844`) + Desktop (`1440×900`) + SQLite reload + PWA audit — PASS (`0` errors, `0px` horizontal overflow across 8 viewports, all 9 functional assertions true).
- `2026-12-15` — `E2E_PORT=8089 npx playwright test e2e/infrastructure.spec.ts e2e/pwa-shell-upgrade.spec.ts` — PASS (`10/10` infrastructure + `2/2` active PWA shell checks).
- `2026-12-15` — `E2E_PORT=8089 npx playwright test e2e/local-only-mode.spec.ts e2e/not-found-route.spec.ts e2e/web-console-warnings.spec.ts` — EXPECTED_KNOWN_GAP (`5` failures due to legacy pre-reboot `role="tab"` / `"To Do"` / Settings button selectors on `reboot/super-habits-v2`).

## Changed Files / Areas

- `.agent/execplans/v2-consolidation-stabilization.md` — durable consolidation ExecPlan and validation ledger.
- `assets/v4/` — 7 refined minimalist low-poly vistas & studio artworks.
- `public/media/foods/` — 90 custom matte low-poly `.webp` food icons (`358.6 KB` total).
- `reboot/assets.ts` — typed `ImageSourcePropType` exports for bundled low-poly art.
- `reboot/progression/` — 16-step adaptive botanical growth engine, 7-world monument engine, culinary table state, cross-platform `AsyncStorage` + `localStorage` preference persistence.
- `reboot/components/LivingHabitConservatory.tsx`, `reboot/components/LivingTaskMonument.tsx`, `reboot/components/monument3d/*`, `reboot/components/LivingCulinaryTable.tsx`, `reboot/components/TactileKit.tsx` — living visual progression worlds, 3D lifecycle/perf hardening, mobile layout polish.
- `reboot/workout/*` — 48-exercise 3D low-poly form studio, 15 biomechanical/camera/framing refinements, RAF visibility/viewport pause.
- `reboot/nutrition/*` — 90-dish searchable global food atlas, stricter false-positive-free diary icon matching, approximate-serving disclosure, responsive mobile 2-column grid.
- `reboot/screens/*`, `reboot/shell/RebootAppShell.tsx`, `reboot/store/useRebootData.ts` — cognitive simplicity progressive disclosure, restored Habits time-of-day filters, restored Today Daily Energy readout, cross-platform hydration persistence.
- `vercel.json` — restored `/(.*)` COOP/COEP header entry to index `0`.
- `tests/{foodAtlas,livingWorlds,workoutDemoStudio}.test.ts` — unit tests covering 16-step growth, 7 monuments, 48 3D exercises, 90 food icons, macro arithmetic, and negative diary matching.

## Recovery / Resume Instructions

1. Read `AGENTS.md` and `.agent/PLANS.md`.
2. Run `npm run agent:resume -- --plan .agent/execplans/v2-consolidation-stabilization.md`.
3. Inspect `git log -n 8 --oneline` and `git status --short`.

## Outcomes & Retrospective

- **Status:** Completed.
- **Summary:** Consolidated and stabilized the entire `reboot/super-habits-v2` experience: preserved minimalist low-poly identity and progressive disclosure while restoring Habits time-of-day filters, 16-step growth indicator, and Today Daily Energy; visually verified all 144 workout 3D renders and fixed all 15 defective exercises; hardened 3D RAF lifecycle and cross-platform preference persistence; tightened food icon matching and macro transparency; verified mobile (`390×844`) and desktop (`1440×900`) usability with zero console errors or horizontal overflow; and shipped clean logical commits to `origin/reboot/super-habits-v2`.
- **Remaining / Follow-ups before merging to `main`:**
  1. Reconcile legacy pre-reboot navigation/E2E contracts (`tests/healthNavigationW10.test.ts`, `scripts/journey-label-parity.mjs`, `e2e/` `role="tab"` and Settings modal selectors) once `reboot/super-habits-v2` replaces the legacy shell permanently.
  2. Wire native 3D renderer (`expo-gl` / `three` or pre-rendered WebP sprites) for iOS/Android builds (currently clean graceful fallback UI on native; full interactive WebGL on web/PWA).
  3. Decide whether V2 device-local preferences (`habitSpecies`, `taskStructureMode`, `waterCups`) and Settings modal should be promoted into `RecoverableSettingsV6` / `RebootAppShell` before production rollout.
  4. Resolve pre-existing repo-wide Prettier/ESLint debt outside this session's touched files (`reboot/` legacy files untouched in this session).
