# ExecPlan: Resolve Repository Evidence Review (P01–P28, S01–S25, A01–A17)

Plan-Version: 2
Status: COMPLETED

## Purpose / User Outcome

Independently evaluate all 70 findings recorded in `openspec/changes/review-repository-evidence/` (28 product, 25 system, 17 assurance), exercise architectural judgment on which findings are valid vs intentional/disputed, and comprehensively resolve all valid findings across the mounted V2 Living Sanctuary app, core persistence/backup/sync/PWA/notification systems, tooling, CI contracts, tests, and documentation—leaving the repository objectively healthier with zero regressions.

## Context

- Base commit: `21f17f77` (`main`), parked V2 Living Sanctuary shell (`reboot/`) mounted via `app/index.tsx` over SQLite Schema v29 (`core/db/`, `features/*/*.data.ts`, `core/backup/`, `core/portable/`).
- Owner holds preserved untouched: `vercel.json` `git.deploymentEnabled.main: false`, Supabase `kruubbynsmxzxfdunaal` paused, local-only default (`EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED` unset), Pomodoro reload-interrupt policy (`docs/HANDOFF.md`), and WP-02 B2 local-only coalesced outbox retention (`S15`).
- Input evidence: `openspec/changes/review-repository-evidence/` (preserved untouched as the audit record).

## Scope

- **Core Systems (S09, S10, S14, S16, S17, S18, S19, S20, S21, S23, S25):** PWA waiting-worker handshake, `media/` cache revision hashing, bounded post-open local startup, portable export pre-stringify memory guard, AI conversation duplicate-ID rejection & empty-destination check, post-commit restore/import error isolation, sync double-read revision floor safety, native share cache cleanup, bounded assistant context/response reads, and snooze claim release + retryable error propagation on schedule failure.
- **Mounted V2 Product & UX (P01–P28, S01–S08, S11–S13, S24):** Reachable Settings modal & portable backup, in-session Focus & Workout persistence with wall-clock timers and unsaved-draft protection, safe Demo Day confirmation & emptiness checks, isolated read failures & monotonic refresh sequencing, targeted slice refreshes, in-flight double-submit guards & input preservation on errors, external-change & day-rollover refresh subscriptions, confirmation for destructive actions, honest Focus logging, modality-aware workout prescriptions & 0-set guard, accurate exercise demo resolution (`null` on unknown), 28d Pomodoro reads, habit target cap (99), due vs rest-day scheduling, effective-dated habit history/streaks, honest today task/Energy/daily-rollover logic, honest meal/macro/goal handling, durable ledger XP/level/streak & fixed reward IDs, scrollable desktop rail & narrow header wrap, unified URL hash sync, tab/button accessibility semantics (`aria-selected`, `tablist`/`tab`), WCAG AA contrast across all 4 world palettes, reduced-motion & feedback pref alignment, fallback control hiding, safe storage + native theme persistence, web-clean `useNativeDriver: Platform.OS !== 'web'`, and paused 3D RAF stop.
- **Assurance, Tooling & Docs (A01–A17):** Zero-warning repo ESLint, fixed `journey-label-parity.mjs` + `healthNavigationW10.test.ts`, `new-migration.mjs` insertion anchor, `qa/impact-map.json` `reboot/**` coverage, `provision.ts` secret redaction, `simulation/backend/schema.sql` parity, CI disposable-backend `SUPABASE_ORG_ID` + teardown + `supabase-deploy.yml` CLI pinning & Deno check, local `supabase/config.toml` anonymous auth parity, reconciled E2E/Maestro selectors & real two-build PWA upgrade proof, updated architecture/backup docs & `.env.example`, and comprehensive regression tests.

## Non-Goals

- Do not lift production deployment holds (`vercel.json`) or enable/unpause Supabase cloud accounts.
- Do not change WP-02 B2 local-only outbox retention (`S15`) or Pomodoro reload-interrupt policy (`docs/HANDOFF.md`).
- Do not mutate `RecoverableSettingsV6` backup schema for device-local V2 visual preferences (`habitSpecies`, `taskStructureMode`, `waterCups`); keep restored Focus/Workout defaults wired (`S08`).
- Do not modify `openspec/changes/review-repository-evidence/` findings files.

## Current Checkpoint

- Current milestone: COMPLETED (M1–M7 finished and independently verified).
- Completed: M1 (Core systems hardening), M2 (Reboot store, session persistence & domain correctness), M3 (Reboot shell, screens, a11y, contrast & 3D efficiency), M4 (Repo-wide zero-warning ESLint), M5 (Tooling, CI, disposable schema, impact map & qualification parity), M6 (Documentation reconciliation & regression tests), M7 (Full static, unit, integration, OpenSpec, theme, schema, simulation, web build, and real Chromium E2E + two-build PWA shell upgrade verification).
- In progress: None.
- Important modified files: See `Changed Files / Areas` below.
- Last successful validation: `npm run qa:fast && npm run web:hygiene` (exit 0; 0 TS errors, 0 ESLint errors/warnings, 190/190 unit files / 3,442 tests PASS, all 5 repo guards PASS, ports 8081/8082 free); `npm run test:integration` (157 passed, 1 skipped / 1,050 passed, 2 skipped); `npm run openspec:validate` (101/101 PASS); `npm run validate:themes` (266/266 PASS); `npm run supabase:schema:validate` (PASS); `npm run sim:validate` (21/21 scenarios PASS); Chromium Playwright E2E (20/20 PASS); `npm run e2e:shell-upgrade` (3/3 PASS).
- Current failures: None.
- Relevant quarantines: None.
- Blockers: None.
- Condition required to unblock: None.
- Exact resume action after unblock: None.
- Exact next action: None — campaign complete.
- Remaining definition of done: None — all M1–M7 gates validated and green.

## Progress

- [x] M1: Core systems hardening (S09, S10, S14, S16, S17, S18, S19, S20, S21, S23, S25)
- [x] M2: Reboot store, session persistence & domain correctness (P02–P08, P11–P16, P18–P23, P25–P28, S07, S08, S11, S12)
- [x] M3: Reboot shell, screens, accessibility, contrast & 3D efficiency (P01, P05, P06, P09, P10, P13–P15, P17, P18, P23, P24, P27, P28, S01–S07, S12, S13, S24)
- [x] M4: Eliminate all ESLint errors and warnings repo-wide (A01)
- [x] M5: Tooling, CI, disposable schema, impact map & qualification parity (A02–A05, A07–A14)
- [x] M6: Reconcile documentation and add comprehensive regression tests (A06, A15–A17)
- [x] M7: Full verification (`qa:fast`, integration, OpenSpec, `build:e2e`, Playwright E2E + two-build shell upgrade)

## Surprises & Discoveries

- **A17 partial false positive:** `docs/codex-workflow.md` lines 72–73 already specified `npm run build:e2e` before Playwright, not `build:web`. Only `.env.example` referencing removed `features/command/commandConfig.ts` was valid in A17.
- **A01 scope:** All 156 baseline ESLint diagnostics (59 errors, 97 warnings) were confined to `app/_layout.tsx`, `core/ui/BootSplash.tsx`, and `reboot/**`; the rest of the repo was already ESLint-clean.
- **S15 intentional invariant:** Local-only outbox retention is an explicitly decided WP-02 B2 invariant (`docs/HANDOFF.md:277`) and was intentionally preserved.
- **Web browser discoveries during M7:** Running real Chromium Playwright tests uncovered two additional runtime polish gaps in `reboot/`: (1) unconditional `useNativeDriver: true` in 5 `reboot/` animation files emitted `react-native-web` console warnings (fixed to `Platform.OS !== 'web'`); (2) `react-native-web` `Pressable` did not emit DOM `aria-selected="true"` from `accessibilityState={{ selected }}` alone until `aria-selected={active}` was explicitly passed on rail/dock tabs. Both were fixed and re-verified in real Chromium.

## Decision Log

- 2026-12-15 — Preserve `S15` (WP-02 B2 local-only outbox retention), Pomodoro reload-interrupt policy, and device-local V2 visual preference scope (`S08` partial) while wiring Focus/Workout restored timer defaults in `S08`.
- 2026-12-15 — Lift active Focus and Workout session state into `reboot/store/useRebootSession.ts` with wall-clock timing and `useUnsavedDraft` registration so in-app navigation preserves live sessions and PWA updates warn before reload without violating the Pomodoro reload policy.
- 2026-12-15 — Mount `features/settings/SettingsScreen.tsx` inside `RebootAppShell` (desktop rail + mobile top bar + World modal + `#settings`/`#assistant` destinations) so Portable Backup V1, Accessibility, Module Defaults, and Assistant management (`P01`, `S02`, `S24`) are directly reachable.
- 2026-12-15 — Keep `openspec/changes/review-repository-evidence/` untouched as the original audit artifact.

## Validation Ledger

- 2026-12-15 — Baseline `npx eslint .` — FAIL (59 errors, 97 warnings across 15 files).
- 2026-12-15 — `npm run test:integration` — PASS (157 passed, 1 skipped / 1,050 passed, 2 skipped, 0 failures).
- 2026-12-15 — `npm run openspec:validate` — PASS (101 passed, 0 failed).
- 2026-12-15 — `npm run validate:themes` — PASS (266/266 contrast checks).
- 2026-12-15 — `npm run supabase:schema:validate` — PASS (25 migrations, disposable fixture parity verified).
- 2026-12-15 — `npm run sim:validate` — PASS (21 scenarios, apiLeg guards clean).
- 2026-12-15 — `npm run build:e2e` — PASS (hermetic export, 0 Supabase hosts in `dist/`, generated shell revision).
- 2026-12-15 — `npx playwright test --project=chromium e2e/infrastructure.spec.ts e2e/local-only-mode.spec.ts e2e/web-console-warnings.spec.ts e2e/not-found-route.spec.ts e2e/navigation-history.spec.ts` — PASS (20/20 passed in Chromium).
- 2026-12-15 — `npm run e2e:shell-upgrade` — PASS (3/3 passed: real build A -> build B waiting-worker explicit apply + SQLite persistence + offline boot + identical-shell stability).
- 2026-12-15 — Final `npm run qa:fast && npm run web:hygiene` — PASS (0 TypeScript errors, 0 ESLint errors/warnings, 190/190 unit test files / 3,442 tests PASS, `journey-label-parity` / `quarantine-register-parity` / `release-profile-guard` / `cloud-native-isolation` / `release-facts-guard` all PASS, ports 8081 & 8082 free).

## Changed Files / Areas

- **Core Systems & Runtime:** `app/_layout.tsx`, `app/index.tsx`, `core/backup/backupRestore.ts`, `core/notifications/todoReminderActions.ts`, `core/portable/portableExport.ts`, `core/portable/portableFileIo.ts`, `core/portable/portableFormat.ts`, `core/portable/portableImport.ts`, `core/providers/AppProviders.tsx`, `core/providers/NavigationProvider.tsx`, `core/sync/sync.engine.ts`, `core/ui/BootSplash.tsx`, `features/assistant/aiTransport.ts`, `features/assistant/assistantHistory.data.ts`, `features/assistant/assistantRuntime.ts`, `features/habits/habitReminderActions.ts`, `features/habits/notificationActions.data.ts`, `public/sw.js`, `scripts/pwa-shell-revision.mjs`.
- **Mounted V2 Living Sanctuary (`reboot/`):** `reboot/shell/RebootAppShell.tsx`, `reboot/shell/navItems.ts`, `reboot/store/useRebootData.ts`, `reboot/store/useRebootSession.ts`, `reboot/rebootFxContext.ts`, `reboot/soundAndBurst.tsx`, `reboot/theme.ts`, `reboot/types.ts`, `reboot/progression/livingWorlds.ts`, `reboot/nutrition/FoodAtlasCard.tsx`, `reboot/workout/exerciseLibrary.ts`, `reboot/workout/ExerciseDemoStage.tsx`, `reboot/workout/studio3d/Exercise3DCanvas.tsx`, `reboot/workout/studio3d/cameraAngles.ts`, `reboot/components/TactileKit.tsx`, `reboot/components/PolyBackdrop.tsx`, `reboot/components/LivingCulinaryTable.tsx`, `reboot/components/LivingHabitConservatory.tsx`, `reboot/components/LivingTaskMonument.tsx`, `reboot/components/monument3d/Monument3DCanvas.tsx`, `reboot/components/monument3d/cameraPresets.ts`, `reboot/screens/SanctuaryHome.tsx`, `reboot/screens/HabitGardenScreen.tsx`, `reboot/screens/QuestBoardScreen.tsx`, `reboot/screens/FocusObservatoryScreen.tsx`, `reboot/screens/EnergyArenaScreen.tsx`, `reboot/screens/FlavorKitchenScreen.tsx`, `reboot/screens/TrophyVaultScreen.tsx`.
- **Tooling, CI, Schema & Qualification:** `scripts/journey-label-parity.mjs`, `scripts/new-migration.mjs`, `qa/impact-map.json`, `simulation/backend/provision.ts`, `simulation/backend/schema.sql`, `supabase/config.toml`, `.github/workflows/ci.yml`, `.github/workflows/supabase-deploy.yml`, `.maestro/flows/native-smoke.yaml`, `.maestro/flows/pomodoro-lifecycle.yaml`, `e2e/helpers/navigation.ts`, `e2e/helpers/oracles.ts`, `e2e/journeys/three-months-in.spec.ts`, `e2e/local-only-mode.spec.ts`, `e2e/navigation-history.spec.ts`, `e2e/not-found-route.spec.ts`, `e2e/pwa-shell-upgrade.spec.ts`, `e2e/web-console-warnings.spec.ts`.
- **Tests & Documentation:** `tests/rebootEvidenceFixes.test.ts`, `tests/systemsHardeningFixes.test.ts`, `tests/healthNavigationW10.test.ts`, `tests/maestroIosFlowGuards.test.ts`, `AGENTS.md`, `README.md`, `docs/PROJECT_STRUCTURE_MAP.md`, `openspec/config.yaml`, `.agents/skills/feature-module-pattern/SKILL.md`, `.env.example`, `.agent/execplans/resolve-repository-evidence-review.md`.

## Recovery / Resume Instructions

1. Campaign is `COMPLETED`; all changes are uncommitted in the working tree awaiting user review/commit.
2. Re-run `npm run qa:fast` or `npm run test:integration` anytime to re-verify.

## Outcomes & Retrospective

- Status: Completed.
- Summary: All 70 audit findings were independently evaluated; all valid product, systems, tooling, CI, test, and documentation defects were resolved while preserving intentional owner holds (`S15`, Pomodoro reload policy, production deploy holds, and device-local V2 visual preference scope) and documenting the partial false positive in `A17`.
- Follow-up: None required; repository is objectively cleaner, lint-zero, and verified end-to-end across unit, SQLite integration, static guards, and Chromium Playwright + real two-build PWA upgrade suites.
