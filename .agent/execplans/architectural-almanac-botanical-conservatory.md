# ExecPlan: Architectural Almanac & Living Botanical Conservatory

Plan-Version: 2
Status: COMPLETED

## Purpose / User Outcome

Transform Super Habits' Habits, Tasks, and Passport reward systems into a meaningful, forgiving, and sustainable long-term progression and permanent collection experience:

1. **Habits — Architectural Almanac:** 3D interactive monument construction featuring **31 genuinely distinctive calendar monuments** (Days 1–31) + **22 culturally authentic annual festival monuments** (**53 bespoke 3D masterpieces**). Each builds across **16 meaningful structural stages**, reaching 100% structural completion & permanent collectibility at **75% daily habit completion** (crediting partial multi-unit progress, diverse habit quantities, rest days, and interruptions), while **76%–100%** rewards **4 progressive bonus embellishment tiers** (Landscape, Light, Motion, Radiance).
2. **Festival Monuments — Annual Discoveries:** Authoritative 2020–2036 date table + pure-TS 1900–2199 fallbacks across all 22 world festivals (handling multi-day windows, Hanukkah Dec→Jan spans, 2033 double Eid al-Fitr, and overlapping celebrations with graceful switching and multi-year commemorations).
3. **Tasks — Living Botanical Conservatory:** 24 genuinely unique zero-clone botanical species across 4 wings with **20 meaningful growth stages (20 tasks = 1 mature specimen)** persisting seamlessly across days, 3 sculpted 12-polygon ceramic vessel shapes, guaranteed unique discovery in Cycle 1, **4 Heritage Cultivar tiers** + Master Botanist seed choice in Cycle 2+, and 100% honest undo/retraction.
4. **Passport — Permanent Collection:** Clean 4-tab museum archive (`Almanac (31)`, `Festivals (22)` with multi-year commemoration seals, `Conservatory` Herbarium with cultivar lineage & nourishing task history, and preserved `Rhythm`), paired with an on-demand interactive **3D Monument Inspector Modal** featuring 360° orbit, 4 camera presets, and a 16-stage + 4-bonus Construction Replay scrubber.

## Context

- Shell: V2 Living Sanctuary (`app/index.tsx` → `reboot/shell/RebootAppShell.tsx`).
- Hybrid zero-migration persistence: live today progress & historical derivation from authoritative SQLite `habits`, `habit_completions`, and `todos`, unioned with sealed past-day monument stamps in `local_only` `app_meta` (`almanac.monument_stamps.v1`, `conservatory.prefs.v1`) so existing data, backups, Supabase, and Schema v29 stay 100% intact.
- Concurrent session boundary strictly respected: `reboot/workout/studio3d/**` and `.agent/execplans/harden-3d-workout-library.md` were never modified, staged, or committed.

## Scope

- Core engines (`core/db/appMeta.ts`, `features/gamification/almanacLedger.data.ts`, `reboot/progression/{festivalCalendar,almanacCatalog,almanacEngine,botanicalCatalog,taskConservatory,livingWorlds}.ts`, `reboot/store/useRebootData.ts`).
- 53 bespoke 3D architectural monuments (`reboot/components/monument3d/{archKit,builders,cameraPresets,Monument3DCanvas,MonumentMedallion,LivingHabitMonument,MonumentInspectorModal}.*`, `worlds/calendar/*.ts` [31], `worlds/festivals/*.ts` [22]).
- 24 bespoke 20-stage botanical species (`reboot/components/botanical/{CeramicPlanterSvg,LowPolyPlantSpecimen,LivingTaskConservatory}.tsx`, `species/*.tsx` [4 wings]).
- Rebuilt screens (`HabitGardenScreen`, `QuestBoardScreen`, `TrophyVaultScreen`, `SanctuaryHome`) + `RitualCheckButton` a11y fix (`TactileKit.tsx`).
- Tests (`tests/{festivalCalendar,almanacEngine,taskConservatory,monument3d}.test.ts`, `e2e/almanac-conservatory.spec.ts`).

## Non-Goals

- Zero modifications to `reboot/workout/**`, `features/workout/**`, Nutrition, Focus, or SQLite schema version.

## Current Checkpoint

- Current milestone: COMPLETE — All 8 phases implemented, verified locally, pushed to `origin/main` (`7a34a7cd`, `5f089afd`, `f9d11318`), automatically deployed by Vercel (`dpl_4SWmGKfBaUiqyg1sWGvRbEJxd2hB`), and verified live at `https://super-habits.vercel.app`.
- Completed: Phases 1–8 fully complete.
- In progress: None.
- Important modified files: See `Changed Files / Areas` below.
- Last successful validation: Live production verification on `https://super-habits.vercel.app` (`HTTP 200`, `COOP: same-origin`, `COEP: require-corp`, `crossOriginIsolated: true`, Habits 3D WebGL canvas live, Tasks Conservatory live, Passport Almanac/Festivals/Conservatory live, `0` console/page errors) + `npm test` (351 files / 4,604 tests PASS) + `e2e/almanac-conservatory.spec.ts` (3/3 PASS) + `e2e/infrastructure.spec.ts` (10/10 PASS).
- Current failures: None.
- Relevant quarantines: None.
- Blockers: None.
- Condition required to unblock: None.
- Exact resume action after unblock: None.
- Exact next action: None — task complete.
- Remaining definition of done: Complete — all criteria verified.

## Progress

- [x] Phase 1: Codebase audit & concurrent-session boundary verification (2026-12-15)
- [x] Phase 2: Creative, cultural, calendar, botanical, and Refero UI research (2026-12-15)
- [x] Phase 3: Core progression engines (Almanac, Festival Calendar, Botanical Conservatory) + upgraded `archKit.ts` (2026-12-15)
- [x] Phase 4: Parallel 3D modeling swarm — all 31 Calendar + 22 Festival monuments (53 total) + `builders.ts` + `Monument3DCanvas.tsx` + `MonumentMedallion.tsx` + `LivingHabitMonument.tsx` + `MonumentInspectorModal.tsx` (2026-12-15)
- [x] Phase 5: Parallel botanical SVG swarm — `CeramicPlanterSvg.tsx` + 24 zero-clone 20-stage species + `LowPolyPlantSpecimen.tsx` + `LivingTaskConservatory.tsx` (2026-12-15)
- [x] Phase 6: Screen & UI rebuild — Habits Almanac, Tasks Conservatory, Passport Permanent Collection, Today SanctuaryHome, `useRebootData.ts` (2026-12-15)
- [x] Phase 7: Automated unit/integration/E2E tests, live Chromium WebGL screenshot inspection & visual/a11y polish (2026-12-15)
- [x] Phase 8: Scoped git commit, push to `main`, live Vercel production verification, and ExecPlan closeout (2026-12-15)

## Surprises & Discoveries

- Node ICU Chinese calendar diverges by 1 day in 2027 & 2030, so verified 2020–2036 static lookup tables lead our calendar resolver.
- Eid al-Fitr occurs twice in 2033 (Jan 3 & Dec 23) and Hanukkah spans Dec→Jan; occurrence resolver returns `FestivalOccurrence[]`.
- Cross-roster silhouette audit caught 4 Calendar/Festival pairs upfront, guaranteeing 53 distinct architectural silhouettes.
- Live Chromium mobile screenshot audit caught that the desktop frosted overlay card overlapped the top of tall domes on 390px phones and that `RitualCheckButton`'s undo button lacked `accessibilityRole="button"`; both were fixed and visually re-verified.

## Decision Log

- 2026-12-15 — Hybrid persistence (authoritative SQLite derivation + `local_only` sealed past-day stamps in `app_meta`) — Preserves Schema v29, backup/restore coherence, and concurrent Workout isolation with zero migration risk.
- 2026-12-15 — 16 structural stages (0%→75% collectible) + 4 living bonus embellishments (76%→100%) — Makes 75% genuine complete victory while keeping 100% a joyful bonus.
- 2026-12-15 — 24 zero-clone 20-stage botanical species with Cycle 1 guaranteed unique order + Cycle 2–4+ Heritage Cultivars — Eliminates duplicate grinding while rewarding long-term cultivation.

## Validation Ledger

- 2026-12-15 — `npm run typecheck` — PASS — 0 TypeScript errors across entire repo.
- 2026-12-15 — Scoped `npx eslint --max-warnings 0` across all created/modified files — PASS — 0 errors, 0 warnings (concurrent Workout files untouched).
- 2026-12-15 — `npm test` — PASS — 351 test files / 4,604 tests passed (including 109 new tests covering all 53 3D monuments, 22 festivals, almanac math, and 24-species botanical conservatory).
- 2026-12-15 — `npm run web:verify` — PASS — HTTP 200, COOP/COEP headers verified, `crossOriginIsolated=true`, clean boot & teardown.
- 2026-12-15 — `npx playwright test e2e/almanac-conservatory.spec.ts e2e/infrastructure.spec.ts --project=chromium` — PASS — 3/3 Almanac/Conservatory E2E + 10/10 Infrastructure E2E passed.
- 2026-12-15 — Live Chromium WebGL visual & mobile overflow audit (`visual-audit.mjs`) — PASS — 0 console/page errors, `scrollWidth === 390` across Today, Habits, Tasks, and Passport, visually verified desktop + mobile renders.
- 2026-12-15 — `npm run build:web` + all 5 repo guards (`journey-label-parity`, `quarantine-register-parity`, `release-profile-guard`, `cloud-native-isolation`, `release-facts-guard`) — PASS.
- 2026-12-15 — Vercel automatic production deployment `dpl_4SWmGKfBaUiqyg1sWGvRbEJxd2hB` (`f9d11318`) — READY & LIVE — verified live at `https://super-habits.vercel.app` (`HTTP 200`, `COOP: same-origin`, `COEP: require-corp`, `crossOriginIsolated: true`, 3D WebGL canvas + Tasks Conservatory + Passport Almanac/Festivals/Conservatory live, `0` errors).

## Changed Files / Areas

- `core/db/appMeta.ts`, `features/gamification/almanacLedger.data.ts` — Local-only sealed monument stamp ledger & conservatory prefs.
- `reboot/progression/{festivalCalendar,almanacCatalog,almanacEngine,botanicalCatalog,taskConservatory,livingWorlds}.ts` — Pure Almanac, 22-festival calendar, and 24-species 20-stage botanical engines.
- `reboot/store/useRebootData.ts` — Full historical habit completions, automatic past-day stamp sealing, live Almanac & Conservatory state.
- `reboot/components/monument3d/**` — Expanded `archKit.ts`, 31 calendar + 22 festival 3D monument builders, `builders.ts`, `cameraPresets.ts`, `Monument3DCanvas.tsx`, `MonumentMedallion.tsx`, `LivingHabitMonument.tsx`, `MonumentInspectorModal.tsx`.
- `reboot/components/botanical/**` — `CeramicPlanterSvg.tsx`, 4 zero-clone species wing renderers (24 species), `LowPolyPlantSpecimen.tsx`, `LivingTaskConservatory.tsx`.
- `reboot/components/TactileKit.tsx`, `reboot/screens/{HabitGardenScreen,QuestBoardScreen,TrophyVaultScreen,SanctuaryHome}.tsx` — Rebuilt Habits, Tasks, Passport, and Today experiences.
- `tests/{festivalCalendar,almanacEngine,taskConservatory,monument3d}.test.ts`, `e2e/almanac-conservatory.spec.ts` — Comprehensive unit & E2E coverage.

## Recovery / Resume Instructions

1. Campaign complete. No remaining actions.

## Outcomes & Retrospective

- Status: Completed.
- Summary: Delivered the complete Architectural Almanac (53 bespoke 3D monuments across 31 calendar days & 22 world festivals with 16 structural stages + 4 bonus embellishment tiers, 75% collectible threshold, multi-day/overlap festival handling, and multi-year commemorations), the Living Botanical Conservatory for Tasks (24 zero-clone 20-stage species, 3 sculpted ceramic vessel shapes, Cycle 1 guaranteed discovery, Cycle 2–4+ Heritage Cultivars), and the evolved Passport Permanent Collection with an interactive 3D Construction Replay Inspector. All work shipped cleanly in 3 atomic commits (`7a34a7cd`, `5f089afd`, `f9d11318`) with zero interference to concurrent Workout session changes and verified live in production on Vercel (`dpl_4SWmGKfBaUiqyg1sWGvRbEJxd2hB`).
- Follow-up: None required.
