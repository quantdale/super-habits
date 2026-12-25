# SuperHabits Handoff — Active Development & Continuous Production Testing (Updated 2026-12-23)

> **ACTIVE DEVELOPMENT POLICY (2026-12-15 — Owner-Directed Continuous Production Testing).** Super Habits is under active development on `main` (V2 Living Sanctuary + 393-exercise Forma 4.0 3D Workout Studio). The live production site at `https://super-habits.vercel.app` is the owner's personal testing environment.
>
> **Permanent Deployment & Data Policy:**
>
> - `vercel.json` enables `git.deploymentEnabled.main: true` — pushing to `main` **automatically deploys** to Vercel production (`https://super-habits.vercel.app`) via `npm run build:web` (Node `22.x`). Bot/campaign branches (`snyk-fix-*`, `campaign/*`, `frontend-v3-*`) remain disabled.
> - Production Supabase environment variables (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`) are configured in Vercel Production, preserving existing Supabase configuration and OPFS SQLite personal data (`EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED` remains opt-in/unset).
> - Every production build injects a content-derived `CACHE_VERSION` (`sha-...`) into `dist/sw.js` with `Cache-Control: no-cache, no-store, must-revalidate` so installed PWAs receive updates automatically.
> - Agents no longer need separate manual authorization to deploy after pushing verified changes to `main`. Always run quality gates before pushing and never force-push `main`.

## Campaign 2: Expressive Simplicity (2026-12-23)

Merged as cd42b673 (PR #342): calmer screens, corrected save and progress feedback, 200% text and 400% zoom, Firefox icons, and Android layout and database fixes. Full Linux CI passed on the merged commit's content. Android passed 16 of 16 flows shortly before the last task-saving fixes. iOS flows have not run. Design rules: [design constitution](ui-ux/design-constitution.md). Workout overhaul stays parked.

Known limits:

- Exported files leave out monument stamps, festival choices, plant species, water cups and an unfinished Focus session.
- On Android, a live workout is lost when the app restarts, and the status bar is unreadable in dark Settings.
- Firefox 141 cannot start the app offline; Firefox 153 can.

## Test suite replaced (2026-12-23)

The Vitest, Playwright, simulation and Maestro suites were removed. `npm test` and `npm run test:smoke` replace them and run in CI. The last commit with the old suites is `9aeb201b`; counts and commands for them elsewhere in this file are historical. No automated test drives the interface now, so click through user-visible changes before pushing.

## Final Agent-Native Engineering Closeout (2026-12-21)

- **PR #340 (`chore/agent-native-engineering-closeout`) — Verified Green & Ready for Integration:**
  - **GitHub Actions (Linux CI):** `quality` (including Deno `v2.9.8` edge-function checks, `typecheck`, `lint:nocache`, contract guards, unit + integration tests, runtime dep audit), Linux `visual` (`26/26`), `journeys`, `pwa`, `e2e:simulation`, and all 4 `e2e-feature` shards (`1/4`–`4/4`) passed.
  - **Local Windows verification:** `qa:sync` (`41/41`), `e2e:shell-upgrade` (`3/3`), `visual` (`26/26`), `21/21` deterministic simulation scenarios, and Deno `v2.9.8` verified locally.
  - **Today contrast & shell polish:** The three Today contrast failures reported on 2026-12-20 are resolved.
- **Workout Overhaul Status — PARKED (Protected Assets & References):**
  - The reference-video motion work is retired from the app; see the rebuild below. Strictly preserve all protected Git refs and offline assets: `archive/*` tags, `baseline/poc-reference-anim-v1` (`b5b6cabe`), `archive/poc/reference-driven-exercise-animations`, `archive/workout/leg-press-candidate-20261220`, and the offline 256-exercise reference video library at `C:\Users\palac\Desktop\Exercise_Videos`.

## Workout demo rebuild (2026-12-24)

The exercise demos use one low-poly figure built in code, driven by hand-written motion for all 393 exercises. The skinned model, motion packs, Compare mode and offline motion pipeline from the 2026-12-20 release were removed: they were hard to maintain and still put limbs through each other. Reps now follow each exercise's tempo label. `tests/unit/exercise-demos.test.ts` checks every exercise for sudden jumps, sunken feet and rep speed. `tests/unit/exercise-clipping.test.ts` fails when equipment or a limb passes through the body; `npm run exercises:fix` corrects that automatically, for existing and new exercises ([how it works](../.agents/skills/workout-exercises/SKILL.md)). Browser only; native still shows a text fallback. See the [plan](../.agent/execplans/lowpoly-workout-mannequin.md) and the [reference links per exercise](workout-studio/verification-ledger-256.md).

The figure is separate from the movements and is chosen on one line in `reboot/workout/studio3d/mannequin/index.ts`, however many exercises there are ([how to replace it](../.agents/skills/workout-exercises/SKILL.md#replace-the-mannequin)). The owner paused the redesign on 2026-12-24 and will return to it; the current low-poly figure stays until then. The last draft, a polished low-poly athlete in a male and a female version, is outside the repo in `D:\Documents\tryPython\_AgentArtifacts\superhabits\sessions\20261224-claude-mannequin-muscle\` (`swap-ready/` holds the model files, `polished-*.png` the pictures). It is not approved.

## Current Architecture & Implementation State (V2 Living Sanctuary on `main`)

The shipped app entry point [app/index.tsx](../app/index.tsx) renders `<RebootAppShell />` ([reboot/shell/RebootAppShell.tsx](../reboot/shell/RebootAppShell.tsx)), backed by the existing local-first SQLite database (`core/db/`, **schema version 29**, WAL on native, SQLite WASM + OPFS on web) and feature data layers (`features/*/*.data.ts`) through [reboot/store/useRebootData.ts](../reboot/store/useRebootData.ts).

| Surface                | Key Files                                                                                                                                                                                     | Shipped State                                                                                                                                                                                                                                                                                      |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Shell & Navigation** | `reboot/shell/RebootAppShell.tsx`, `reboot/theme.ts`, `reboot/assets.ts`                                                                                                                      | Single-page shell with 4 low-poly valley world themes (`Sunlit Valley`, `Twilight Ridge`, `Moss Pavilion`, `Canyon Dusk`), responsive desktop sidebar + 6-tab mobile bottom bar (`Today / Habits / Tasks / Focus / Workout / Nutrition`), progressive Quick Add sheet, and Passport in the header. |
| **Today**              | `reboot/screens/SanctuaryHome.tsx`                                                                                                                                                            | Outcome first: due habits and open tasks with their actions lead the page beside compact monument and plant art. Daily energy and the 7-day rhythm open on demand.                                                                                                                                 |
| **Habits**             | `reboot/screens/HabitGardenScreen.tsx`, `reboot/components/habits/`, `reboot/components/monument3d/`, `reboot/progression/almanacEngine.ts`                                                   | Due habits lead with check-in, progress and stage. Monument, species, 21-day history, filters and editing open in dialogs or disclosures.                                                                                                                                                          |
| **Tasks**              | `reboot/screens/QuestBoardScreen.tsx`, `reboot/components/botanical/`, `reboot/progression/taskConservatory.ts`                                                                               | Capture and open tasks lead. Filters, options, recurrence and the task conservatory open on demand.                                                                                                                                                                                                |
| **Focus**              | `reboot/screens/FocusObservatoryScreen.tsx`                                                                                                                                                   | Clock, task and session actions fit above the dock. Sessions survive reload, start only on an explicit Start, and log once on Finish. Presets, soundscapes and history sit below.                                                                                                                  |
| **Workout**            | `reboot/screens/EnergyArenaScreen.tsx`, `reboot/workout/{ExerciseStage,LibraryPage,RoutineBuilder,WorkoutSession}.tsx`, `reboot/workout/studio3d/{mannequin/,rigSolver,animations/,gymScene}` | The next routine leads, and a live session fills the window. 393 exercises shown by one low-poly figure with hand-written motion (no model or clip files). Native uses a fallback.                                                                                                                 |
| **Nutrition**          | `reboot/screens/FlavorKitchenScreen.tsx`, `reboot/components/LivingCulinaryTable.tsx`, `reboot/nutrition/{foodAtlas,FoodAtlasCard}.ts(x)`, `public/media/foods/*.webp`                        | Remaining calories, macros and water lead. One Log food dialog covers the pantry, saved meals and typed entries.                                                                                                                                                                                   |
| **Passport**           | `reboot/screens/TrophyVaultScreen.tsx`                                                                                                                                                        | Streak, level and the last 7 days, then one tab each for the monument, plant, festival and rhythm collections.                                                                                                                                                                                     |

## Historical reboot checklist (Superseded 2026-12-15 snapshot — NOT current status)

> **SUPERSEDED HISTORICAL SNAPSHOT (2026-12-15):** The numbered items below are preserved strictly as a historical record of the initial V2 Living Sanctuary cutover. **Do not act on them as open bugs** — on current `main` (see the 2026-12-21 update above, `AGENTS.md`, and `docs/PROJECT_STRUCTURE_MAP.md`), `RebootAppShell` already wires semantic `accessibilityRole="tab"` tabs, the Settings modal trigger, `scripts/journey-label-parity.mjs`, and zero-warning `npm run lint`. Verify any remaining item directly against current source and CI before acting.

1. **Legacy Navigation & E2E Selector Drift (Intentional V2 Shell Delta):**
   - `tests/healthNavigationW10.test.ts` (`1/188` unit failure) and `scripts/journey-label-parity.mjs` expect the pre-reboot `NAV_ITEMS` array in `app/index.tsx` (`To Do`, `Calories`).
   - Pre-reboot Playwright specs that rely on `e2e/helpers/dbHarness.ts` (`getByRole('tab', { name: 'Today' | 'To Do' })`) or the legacy Settings modal button (`e2e/local-only-mode.spec.ts`, `e2e/not-found-route.spec.ts`, `e2e/web-console-warnings.spec.ts`, and feature journey specs) fail until `RebootAppShell` adds semantic `accessibilityRole="tab"` / Settings access and E2E selectors are updated to the V2 shell.
   - Note: `e2e/infrastructure.spec.ts` (`10/10`) and `npm run test:integration` (`157/157` active files, `1,050/1,050` SQLite tests) pass on `main`.
2. **Settings / Backup & Restore UI Wiring in V2 Shell:**
   - The underlying local-only portable backup, Backup Completeness V2 (`core/backup/`), and `features/settings/SettingsScreen.tsx` remain intact in the repository, but `RebootAppShell` does not yet expose a Settings modal trigger to reach them from the V2 UI.
3. **Native iOS / Android Parity for 3D Canvases & Food Icons:**
   - `Monument3DCanvas`, `LiveMonument` and `ExerciseStage` use WebGL (`three`) on Web/PWA and display graceful fallback cards on native (`Platform.OS !== 'web'`).
   - `FoodIconTile` loads `/media/foods/*.webp` on web (cached offline by `public/sw.js`); native builds need static `require()` asset mapping or bundled asset loading for offline food icons.
4. **Device-Local V2 Preferences vs Backup Manifest:**
   - `habitSpecies`, `taskStructureMode`, and daily `waterCups` persist cross-platform (`localStorage` on web, `AsyncStorage` on native) but are not yet part of `RecoverableSettingsV6` in `core/backup/backupSettings.ts`.
5. **Repo-Wide Legacy Lint Debt:**
   - All V2 files touched during consolidation pass ESLint with `0` errors; older pre-reboot files in the repo still have baseline Prettier/ESLint warnings (`npm run lint` repo-wide is not zero-warning).
6. **Continuous Production Deployment Policy:**
   - `vercel.json` enables automatic production deployments on `main` (`git.deploymentEnabled.main: true`) for personal live testing on `https://super-habits.vercel.app`. Native store submissions and Supabase schema migrations remain separately owner-gated.

## How to Resume Development Later

```bash
# 1. Start from clean main
git checkout main && git pull --ff-only origin main
npm install

# 2. Local development
npx expo start --web

# 3. Verification baseline
npm run typecheck
npm test
npm run test:smoke
npm run openspec:validate
```

**Archived References & Parked Workout Assets Preserved Losslessly:**

- Historical unmerged branch tips and parked workout baselines are preserved as Git tags (`archive/*`, `audit/pre-recovery-f242787`, `baseline/poc-reference-anim-v1` / `b5b6cabe`, `archive/poc/reference-driven-exercise-animations`, `archive/workout/leg-press-candidate-20261220`). The owner released the last two reference branches on 2026-12-24: `backup/pre-wipe-2026-10-15-…-f242787` lives on as tag `audit/pre-recovery-f242787`, and `design/momentum-mosaic-reference` is merged into `main`.
- Offline 256-exercise reference video library is preserved locally at `C:\Users\palac\Desktop\Exercise_Videos` (do not delete or overwrite).
- Consolidation & closeout ExecPlans: `.agent/execplans/v2-consolidation-stabilization.md` and `.agent/execplans/project-parked-closeout-2026-12-15.md`.

---

# Historical Handoff Archive (2026-12-09 — Product Reset Integrated)

> **Product Reset Final Integration (2026-12-09).** All four Super Habits Product Reset milestones (`Rev 2026-12-08-gate-a-r2`, canonical ExecPlan `.agent/execplans/super-habits-product-reset-roadmap.md`, `Status: COMPLETED`) are **merged and integrated into `main`** via normal merge commits with exact-head live GitHub Codex CLEAN PASSes and 100% green CI:
>
> - **PR #331** (`feat/m1-product-reset-alignment`, HEAD `d591dc1a`) — Genuine retirement of obsolete planning/health/legacy-command subsystems (Scope 3–10 backup import preserved), Quick Capture & Settings consolidation, M1 core data fixes. OpenSpec `product-reset-alignment-and-retirement` 22/22 `[x]`.
> - **PR #332** (`feat/m2-brilliant-duolingo-core`, HEAD `c0194f18`) — Refero-locked 70% Brilliant / 30% Duolingo UX across all 6 core modules (Today, To Do, Habits, Focus, Workout, Nutrition), Focus Option A wall-clock deadline persistence, `Nutrition` rename & shared `NumberStepperField`, OpenGym-benchmarked Workout upgrades + 44/44 original WebP visual assets, append-only Migration 28. OpenSpec `brilliant-duolingo-core-experience` 22/22 `[x]`.
> - **PR #333** (`feat/m3-linked-actions-and-pwa-qualification`, HEAD `7f402c79` → `main` `e6dd6cac`) — **`CORE PWA QUALIFIED`**: canonical Linked Actions across all 5 triggers with undo/edit/delete reconciliation, portable export self-validation & crash-escape boundaries, PWA precaching, contrast/a11y/security headers, and full deterministic simulation reconciliation (post-merge `main` CI run `48286202946` 100% `SUCCESS`). OpenSpec `simple-linked-actions-and-pwa-qualification` 21/21 `[x]`.
> - **PR #334** (`feat/m4-optional-byom-ai-assistant`, HEAD `ca464aef` → `main` `8525d28a3265a6fb817f80365e7cd90820ff5af5`) — **`AI LOCALLY QUALIFIED`**: optional off-by-default BYOM OpenAI-compatible AI Assistant, append-only **Migration 29** (current schema version **29**), `sessionStorage` default + opt-in `localStorage` credentials with zero-leak guards, optional conversation backup (off by default), allowlisted capability-driven tool registry, all 8 interactive UI cards, durable checkpoint/retry/stale/undo safety, exact-head Codex CLEAN PASS (`issuecomment-7559877786`, `2026-12-09T17:25:28Z`), PR CI `48360595728` 100% `SUCCESS`, and post-merge `main` CI run [`48364849040`](https://github.com/quantdale/super-habits/actions/runs/48364849040) 100% `SUCCESS` (`quality`, `e2e` including `journeys@main` + complete `scenarios-main` + `dist-sync`, and `e2e-feature 1/4..4/4`). OpenSpec `optional-byom-ai-assistant` 13/14 `[x]` (task `6.2` intentionally deferred as separately authorized live-provider qualification).
> - **Final Qualification Posture & Preserved Holds:**
>   - `CORE PWA QUALIFIED`: **ACHIEVED & INTEGRATED** on `main` (`8525d28a`).
>   - `AI LOCALLY QUALIFIED`: **ACHIEVED & INTEGRATED** on `main` (`8525d28a`).
>   - `AI PROVIDER-QUALIFIED` (installed PWA with live owner credentials): **NOT CLAIMED** (separately authorized activity).
>   - `RELEASED` (production deploy / native stores): **[Superseded historical 2026-12-09 note]** Previously NOT CLAIMED (`WP-08`/`WP-10`/`WP-53` owner gates open; `vercel.json` `git.deploymentEnabled.main: false`; PR `#194` untouched). Superseded on 2026-12-15 for web by the active Continuous Production Testing policy above (`git.deploymentEnabled.main: true`) and on 2026-12-07 for PR `#194` cleanup; Supabase `kruubbynsmxzxfdunaal` remains paused, `EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED` remains unset, and native store submissions remain owner-gated.
>
> ---
>
> _Historical 2026-12-04 baseline handoff preserved below for reference (where statements below predate Schema v29 / the 2026-12-09 Product Reset integration, the top summary above, `.agent/execplans/super-habits-product-reset-roadmap.md`, and `docs/PROJECT_STRUCTURE_MAP.md` are authoritative):_

This is the historical engineering handoff for anyone continuing
[quantdale/super-habits](https://github.com/quantdale/super-habits). It reflected
state as of 2026-12-04, 10:45 Asia/Manila.

`docs/PROJECT-PAUSE-HANDOFF.md` is a historical owner-pause record from
2026-10-18. It is not current status.

> **Continuation (2026-12-08).** The critical local-only import fix is on `main`; push CI [47846166736](https://github.com/quantdale/super-habits/actions/runs/47846166736) succeeded. The [roadmap status](audit/2026-12-06-production-readiness/07-completion-roadmap.md#status) records the later recovery, sync, planning and CI work. The [local-only recovery runbook](release/local-only-recovery.md) covers file restore and release operations. The release is not yet qualified.
>
> **2026-12-06 production-readiness audit — read this next.**
> [`docs/audit/2026-12-06-production-readiness/README.md`](audit/2026-12-06-production-readiness/README.md)
> is the verified state, findings register and completion roadmap as of
> `6b85786b`. It found one **Critical** defect, reproduced at runtime:
> changing any setting permanently disables portable import, the only
> local-only backup path (RA-BKP-01, fix = WP-01). It also corrects several
> statements that used to be below (corrected on 2026-12-07 by WP-00: daily cron,
> issue #23 closed, execplans tracked, `CLAUDE.md`/`AGENTS.md` schema 27 and
> bootstrap order). Still true and unresolved as of 2026-12-06: `main` has no verified branch protection and
> production promotion is not CI-gated (RA-OPS-01). The Git deployment hold was in place at that time (superseded on 2026-12-15 by the active Continuous Production Testing policy at the top of this file). Where this historical section and
> the 2026-12-15+ updates above disagree, the top sections win.
>
> **Repository cleanup (2026-12-07, owner-requested):** the owner lifted the
> "do not touch" rules for PR #194, the six worktrees, the stash and the backup
> branch. Unmerged branch tips are preserved as `archive/*` tags. The remaining
> lossless deletion steps are in
> [`11-repository-cleanup.md`](audit/2026-12-06-production-readiness/11-repository-cleanup.md).

Owner: Michael Dale Palaca (GitHub: quantdale). Timezone: Asia/Manila.

## What this app is

super-habits is an offline-first productivity app for web and mobile. It has a
Today-first dashboard, six section surfaces (Today, To Do, Habits, Focus,
Workout, Calories), progressive Settings, and a Command Center overlay reached
from the global Add flow. It ships as a PWA and as native Android/iOS apps from
one Expo + React Native codebase.

Local SQLite is the source of truth. Optional Supabase backup/restore exists in
the code, but it is **not two-way sync**. Portable file export/import
(Backup V1) works fully offline and is the backup path for the shipping
direction below.

On 2026-12-01 the owner decided to **ship local-only**: hide or disable cloud
account features and point users at file backup. See [Local-only
decision](#local-only-decision).

## Stack

- Expo SDK 55, React Native 0.83.10, Expo Router
- TypeScript 5.9, NativeWind 4
- SQLite via `expo-sqlite` (WAL on native); web uses SQLite WASM + OPFS
- Supabase JS client for optional anonymous auth, push backup, and Restore V2
- Vercel static PWA hosting (`dist/` + SPA rewrites + COOP/COEP)
- Vitest (unit + integration), Playwright (E2E)
- Node.js 22.22.1–22.x (see `.nvmrc`); npm 10.x

## Commands

```bash
npm install
npx expo start          # or: npm run android / ios / web
npm run typecheck       # tsc --noEmit
npm run lint            # eslint . --max-warnings 0
npm test                # vitest unit + integration
npm run test:unit
npm run test:integration
npm run qa:fast         # typecheck, lint, unit, and local contract guards
node scripts/audit-runtime-deps.mjs   # gates new high/critical prod advisories
npm run release:readiness
```

E2E (hermetic web export). Unset ambient Supabase public env vars first, or
`build:e2e` aborts:

```bash
unset EXPO_PUBLIC_SUPABASE_URL EXPO_PUBLIC_SUPABASE_ANON_KEY
npm run build:e2e
npm run e2e
# full local lane (long): npm run e2e:full
```

Web production build: `npm run build:web` → `dist/`. Fresh-machine setup is in
`ONBOARDING.md`. Broader command notes are in `AGENTS.md`.

The repo is not prettier-clean repo-wide. Formatting is enforced incrementally
by the lint-staged pre-commit hook (`npx lint-staged --no-stash`). Do not use
`git stash`. CI has no Prettier gate.

## CI and merge workflow

GitHub Actions workflow: `.github/workflows/ci.yml` (push, pull_request,
daily schedule `0 17 * * *` UTC = 01:00 Asia/Manila, workflow_dispatch). Jobs:

- **quality** — typecheck; Deno check of Supabase edge functions; `npm run lint`;
  theme tokens; openspec contracts; journey-label and quarantine-register
  parity; canonical-name inventory; versioned ExecPlan validation; `npm test`
  with `TZ=Asia/Manila`; `node scripts/audit-runtime-deps.mjs` (fails on a new
  high/critical production advisory that is not in the dated allowlist;
  moderates are report-only).
- **e2e** — PR lane: visual@pr, all journeys, simulation self-test and
  scenario subset (the chromium feature suite moved to `e2e-feature`). The `main` push lane runs
  the fuller suite, including the simulation self-test and scenario library. Do not weaken
  tests, thresholds, or retry-report gates. Visual goldens only from reviewed
  CI artifacts (`npm run visual:update` is local-only and not how CI baselines
  are refreshed).
- **e2e-feature (1/4 … 4/4)** — PR and, since #325, `main` too. The chromium feature suite, split
  into four parallel shards (`--shard=N/4`), each with its own build and
  retry-report gate. It used to run serially inside `e2e` and took ~68 of the
  ~80 minutes of PR feedback. Sharded, PR e2e is four jobs, about 21 minutes. All four shards must be green before merging.
- **nightly** — schedule only.

Merge practice:

- Never force-push `main`. Never commit with `--no-verify`. Re-check that a PR
  is still OPEN and that its head SHA has not moved before merging.
- Squash-merge with `gh pr merge <pr> --squash --match-head-commit <sha>`.
- Do not merge onto a red `main`; fix forward first.
- E2E duration limits throughput. A previous convention capped merges at three
  PRs per green `main` CI run.
- Through late 2026-12-01, PRs also waited on a clean Codex review of the
  current head. **Codex review usage is exhausted** as of this handoff. Do not
  post `@codex review` unless the owner restores that capacity and asks for it.

## Current state

Every PR from #308 through #329 is merged. Squash SHAs (short):

- [#308](https://github.com/quantdale/super-habits/pull/308) 76781e37 - ship local-only mode (cloud account behind flag).
- [#309](https://github.com/quantdale/super-habits/pull/309) 525e169e - docs: handoff reflects local-only.
- [#310](https://github.com/quantdale/super-habits/pull/310) eaf3704a - green main: P6 journey asserts restore gate on local-only build.
- [#311](https://github.com/quantdale/super-habits/pull/311) bd9e13fe - no native-only notifications/Animated warnings on web boot.
- [#312](https://github.com/quantdale/super-habits/pull/312) d2f0be75 - CI runs all journeys on PRs.
- [#313](https://github.com/quantdale/super-habits/pull/313) 798a3684 - goal/project editors wait for the stored row before accepting input.
- [#314](https://github.com/quantdale/super-habits/pull/314) 8c518b56 - Settings shows how old the last file backup is.
- [#315](https://github.com/quantdale/super-habits/pull/315) b764e78f - habits: confirmed check-in count without full history reload.
- [#316](https://github.com/quantdale/super-habits/pull/316) abe3ccba - override ws to patched releases (GHSA-37g9-w4hg-h9qr).
- [#317](https://github.com/quantdale/super-habits/pull/317) f0f6d1f0 - workout test waits for the async XP award.
- [#318](https://github.com/quantdale/super-habits/pull/318) d6514a39 - CI: shard the PR chromium feature suite into four jobs.
- [#319](https://github.com/quantdale/super-habits/pull/319) 9f29c443 - habits: committed count right after removing a check-in.
- [#320](https://github.com/quantdale/super-habits/pull/320) 259c0749 - web: Swipeable rows stop logging the native-driver warning.
- [#321](https://github.com/quantdale/super-habits/pull/321) b9e443a8 - local-only: no sync flush loop when there is no remote.
- [#322](https://github.com/quantdale/super-habits/pull/322) fe16266d - workout builder reopen keeps the just-typed value (gym-v2 flake root cause).
- [#323](https://github.com/quantdale/super-habits/pull/323) cef3e2a1 - habit undo during refresh.
- [#324](https://github.com/quantdale/super-habits/pull/324) 93636e2d - calories: second quick-add preset pressed during refresh is logged.
- [#325](https://github.com/quantdale/super-habits/pull/325) e9292f2c - CI: sharded chromium feature suite on main too.
- [#326](https://github.com/quantdale/super-habits/pull/326) 12abc193 - todos: quick add keeps the next typed task while the previous saves.
- [#327](https://github.com/quantdale/super-habits/pull/327) fb2cc365 - docs: previous handoff (through #326).

#299 to #307 were merged earlier (#306 cross-spawn override d2e7d3b4, #307 first handoff a54a88ed).

### This round (2026-12-04)

Two small fixes, each with an e2e spec that fails on `fb2cc365` and passes on
the fix:

- [#328](https://github.com/quantdale/super-habits/pull/328) d89df838 - Quick capture:
  re-tapping the already-selected capture type no longer wipes the typed title
  and calories (`e2e/quick-capture-reselect-type.spec.ts`). Switching to a
  different type still resets the form, as before.
- [#329](https://github.com/quantdale/super-habits/pull/329) 10979df6 - Unsaved-draft
  guard (`useUnsavedDraft`) now also covers To Do quick add, Daily plan
  intention/notes/reflection, and the Focus session note, so a refresh or PWA
  update asks before discarding typed text
  (`e2e/unsaved-draft-guard-surfaces.spec.ts`). Each form reports clean while
  its own save is in flight.

Both merged on 2026-12-04 after every check on their heads was green
(quality, e2e, e2e-feature 1/4 to 4/4, Vercel, Snyk). Main CI on those merges
was still running when this was written; check `gh run list --branch main`.
After this handoff PR merges, `main` is its squash commit. Check
`gh pr list --state merged` for the exact SHA.

Open PRs besides those (as of 2026-12-04 — **[Superseded historical note]**: the owner lifted the PR `#194` hold on 2026-12-07; see Repository cleanup above): previously [#194](https://github.com/quantdale/super-habits/pull/194) (head 5abd49f4, CI pin to ubuntu-24.04).

### Main CI

- Push run [46854411031](https://github.com/quantdale/super-habits/actions/runs/46854411031)
  on `fb2cc365` (#327) **succeeded**: quality, e2e, and e2e-feature 1/4 to 4/4.
  The push runs on #324, #326, and #325 were cancelled by concurrency when the
  newer push landed. That is expected.
- The later **scheduled** runs on `fb2cc365` (46900640055, 47175489034) succeeded: quality and nightly ran, while e2e and e2e-feature
  were skipped. Skipping those jobs on a schedule is by design, not a failure.

## Local-only, ideas, owner items

- Local-only: cloud sits behind `EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED`, off by default. Vercel production leaves it unset, so prod is local-only.
- WP-02 part B: retain coalesced durable outbox intents in local-only builds (B2). Backfill cannot recreate deleted-row intents and ownership evidence. Replay is now linear and unbound writes with no session candidate skip the adoption scan; durable storage still grows with distinct written records.
- Backup filenames use UTC dates on purpose, per the spec. Do not change to local dates.
- Supabase project `kruubbynsmxzxfdunaal` is paused. `super-habits` is the only Vercel project.

## Things left to do

### OWNER (only Michael can decide or do these)

- **Telemetry vendor.** No production error telemetry exists. Picking a vendor
  also requires privacy-policy and store data-declaration changes (R02/R03).
- **Store/legal inventory R01 to R16** and the `[OWNER ACTION]` markers in
  `docs/release/`: support email, privacy approval, store forms, signing,
  screenshots, and final authorization (R15). The web PWA can ship without the
  native store items. Native cannot.
- **Production promotion policy [Superseded historical 2026-12-04 note].** Previously held via `git.deploymentEnabled.main: false`; superseded on 2026-12-15 by the active Continuous Production Testing policy at the top of this file (`vercel.json` `git.deploymentEnabled.main: true` for personal live testing on `https://super-habits.vercel.app`). Native store submissions remain owner-gated.
- **Review `docs/release/privacy-policy.md`** before publishing. It is still a
  draft.

### NOT APPROVED

- **Replace-with-backup import** (restore a backup file by replacing local
  data). Proposed, not approved, not built. Do not build it without Michael's
  OK.

### PRODUCT JUDGEMENT (needs an owner decision first)

- **Pomodoro resume after reload**
  (`docs/product-notes/pomodoro-resume-after-reload.md`). A durable
  active-timer intent exists, but a session that was still running at reload is
  treated as interrupted and is not resumed. Do not change that behavior
  without an owner decision.

### DO NOT START

- Nothing. ("Issue #23" was known-gaps §23, browser Forward re-entry; it was
  fixed by #167 and its test runs un-quarantined.)

### KNOWN OPEN

- **CG-10: `todos-390-dark` visual golden flake** (see
  `docs/testing/known-gaps.md`). Do not loosen the assertion and do not adopt
  a flaky golden. Goldens come only from reviewed CI artifacts.
- **Open PR #194 [Superseded historical 2026-12-04 note].** Owner lifted the #194 hold during the 2026-12-07 repository cleanup.

### Possible code follow-ups (no owner decision needed)

- Register the Quick capture overlay title/calories with `useUnsavedDraft`. It
  was kept out of #329 so that PR did not touch the same file as #328.
- Check the goal/project detail editors and the weekly review for typed input
  that is only saved explicitly, and register any such input with
  `useUnsavedDraft`. Fields that persist on each keystroke (workout
  `DraftTextField`) must not be registered.

## Local-only decision

Owner decision, 2026-12-01 09:30 Asia/Manila: ship local-only for production.

- The Supabase project `kruubbynsmxzxfdunaal` stays paused. Do not unpause it
  or deploy migrations.
- Hide or disable cloud account surfaces (anonymous backup, recover, sign-in,
  protect, verify) behind one flag/config, default ON for production
  (local-only).
- Skip anonymous sign-in and remote bootstrap entirely in local-only mode: no
  Supabase network calls on boot, no console errors from a dead backend.
- Settings must point to portable file backup (Export/Import data).
- Keep the cloud code paths intact so they can be re-enabled later by flipping
  the flag. No backend changes.
- E2E expected: a fresh profile boots with zero Supabase requests and zero
  console errors; Settings shows file backup and no cloud actions.
- Update privacy/store copy only if it claims cloud backup, and flag that copy
  for owner review.

### Status

Shipped in #308 (merge 76781e37). `lib/cloudAccount.ts` reads
`EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED`; it is opt-in, so the default build is
local-only and creates no Supabase client. Settings shows a local-only Backup
section pointing at Export/Import. Covered by `e2e/local-only-mode.spec.ts`
and `tests/cloudAccount*.test.ts`. The privacy-policy draft still needs owner
review before publishing.

### Unfinished WIP (pushed, no PR, unreviewed)

These branches are snapshots of interrupted work. They are **not merge-ready**.
Do not open a PR until they are rebased, finished, and reviewed.

- `wip/local-only-mode` is superseded by #308; ignore it.
- `wip/web-console-warnings` (`d65c6ec2`) is superseded by
  [#311](https://github.com/quantdale/super-habits/pull/311), which carries its
  spec plus the product fix; ignore it.

## Remaining production-readiness items

From the 2026-12-01 audit (base was then `3c1fd6bf`). Ranked:

1. **[OWNER, decided]** Supabase paused — ship local-only rather than unpause.
   Shipped in #308 (see above).
2. **[SHIPPED #304]** Per-section / overlay error isolation, so one surface
   crash does not take down Settings and portable export.
3. **[OWNER, open]** No production error telemetry. Choosing a vendor requires
   privacy-policy and store data-declaration changes (R02/R03).
4. **[SHIPPED #305]** Settings remote-unreachable degraded mode (copy, disabled
   cloud actions, "Check again"). Still relevant if cloud accounts are
   re-enabled later.
5. **[OWNER, open]** Store/legal inventory R01–R16 and 58 `[OWNER ACTION]`
   markers in `docs/release/` (support email, privacy approval, store forms,
   signing, screenshots, final authorization R15). The web PWA can ship without
   native store items; native cannot.
6. **[ACTIVE POLICY — 2026-12-15]** `vercel.json` automatically deploys `main` pushes to Vercel production (`https://super-habits.vercel.app`) as the owner's personal live testing environment; `scripts/release-readiness.mjs` and `tests/vercelProductionHold.test.ts` enforce `main: true` with no wildcard bypasses of disabled bot/campaign namespaces.
7. **[CODE]** Web console warnings (expo-notifications push-token listener and
   `useNativeDriver` on web): fixed in
   [#311](https://github.com/quantdale/super-habits/pull/311) with
   `e2e/web-console-warnings.spec.ts`.
8. **[PROCESS]** E2E CI length caps merge throughput.

`npm run release:readiness` remains BLOCKED on owner markers and the submission inventory.

## Hosting

- **Vercel:** the only project for this repository is `super-habits`
  (`super-habits.vercel.app`). `vercel.json` sets `git.deploymentEnabled.main: true` so every non-docs push to `main` automatically builds (`npm run build:web`, Node `22.x`) and deploys to production with Vercel Production Supabase env vars and content-derived PWA service worker revisions. Do not recreate the old duplicate Vercel project of the
  legacy compact name; see `docs/branding/canonical-name-migration.md`.
- **Supabase:** project `kruubbynsmxzxfdunaal` is paused (INACTIVE). Do not
  unpause it and do not deploy migrations. Local-only is the shipping path.

## Hard rules for the next agent

- Never force-push `main`. No `git stash`. No `--no-verify`.
- Never expose or commit secrets, API keys, or `.env` files. Only `.env.example`
  is tracked. `.agent/execplans` ARE tracked and CI-validated; update them
  only through their own workflow.
- Never weaken tests, thresholds, or retry-report gates. Visual goldens only
  from reviewed CI artifacts.
- Do not deploy Supabase migrations. Do not unpause `kruubbynsmxzxfdunaal`.
- Do not touch or recreate the old duplicate Vercel project. Do not use any
  Vercel project other than `super-habits`.
- Do not rewrite or delete protected archive/baseline tags or offline workout media: `audit/pre-recovery-f242787`, `archive/*` tags, `baseline/poc-reference-anim-v1` (`b5b6cabe`), `archive/poc/reference-driven-exercise-animations`, `archive/workout/leg-press-candidate-20261220`, and `C:\Users\palac\Desktop\Exercise_Videos`. (PR #194, the old worktrees, the stash and the stale branches were released for cleanup by the owner on 2026-12-07 — see the audit's `11-repository-cleanup.md`.)
- Work from latest `origin/main`. Prefer small, disjoint changes. Feature
  work that was in flight should be finished from the WIP branches above,
  after a rebase, not restarted in parallel on the same files.

## Starting points in the repo

- `README.md` — product overview, quick start, quality gates
- `ONBOARDING.md` — fresh-machine setup
- `AGENTS.md` — agent guide and commands
- `docs/working-rules.md` — layering, sync, and testing rules
- `docs/PROJECT_STRUCTURE_MAP.md` — architecture map
- `docs/release/` — store, privacy, and submission inventory (owner actions)
- `docs/branding/canonical-name-migration.md` — naming / hosting ledger
- `.github/workflows/ci.yml` — the actual CI contract

If this handoff is being continued on the same shared workstation, additional
working notes live outside the repo at `/workspace/pi-sessions/`
(`driver-state.md`, `prod-readiness.md`, `local-only-decision.md`). Treat this
file as the portable source of truth.
