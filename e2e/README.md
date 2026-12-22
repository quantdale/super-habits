# E2E Tests — SuperHabits

Playwright E2E tests for the SuperHabits web app.

## Prerequisites

Build static web output first with `npm run build:e2e`.
`npm run e2e` starts `node scripts/serve-e2e.js` automatically (serves `dist/` on localhost:8081).
Only one tab of localhost:8081 should be open (OPFS lock).

## Running tests

- `npm run e2e` — run the 4 standard projects headless (`chromium`, `journeys`, `pwa`, `visual`)
- `npm run e2e:report` — open the last HTML report
- `npm run e2e:headed` — run `chromium` + `journeys` with visible browser (debug)
- `npm run e2e:debug` — run `chromium` + `journeys` with Playwright inspector
- `npm run e2e:journeys` — run the journey suite (`e2e/journeys/`) headless
- `npm run e2e:journeys:p0` — run only the P0 journeys (quick local check; CI PRs run all journeys)
- `npm run visual` / `npm run visual:update` — run or regenerate platform-scoped visual regression baselines (`visual` project)
- `npm run e2e:simulation` — run opt-in `simulation` self-tests against `dist-sim/` (after `npm run build:e2e:sim`)
- `npm run e2e:sync` — run opt-in `journeys-sync` remote-boundary journeys against `dist-sync/` on `:8082` (see [Dummy-Supabase build](#dummy-supabase-build))
- `npm run qa:affected` — print impact-mapped gates plus targeted executable `e2eSpecs` / `e2eCommands` for changed files (fails closed on missing Git inventory or invalid `--base`)

Concurrent / multi-worktree isolation (isolate ports via `E2E_PORT` / `E2E_SYNC_PORT` and artifact dirs via `E2E_REPORT_DIR` / `E2E_OUTPUT_DIR` so parallel Playwright runs do not clobber reports or traces):

```bash
# POSIX (bash/zsh)
E2E_PORT=8091 E2E_REPORT_DIR=.cursor/playwright-output/r1 E2E_OUTPUT_DIR=.cursor/playwright-output/f1 npm run e2e:journeys:p0
E2E_SYNC_PORT=8092 E2E_REPORT_DIR=.cursor/playwright-output/r-sync E2E_OUTPUT_DIR=.cursor/playwright-output/f-sync npm run e2e:sync
npm run qa:simulation -- --port 8093
```

```powershell
# Windows PowerShell (pwsh — POSIX `VAR=val cmd` fails in PowerShell)
npx cross-env E2E_PORT=8091 E2E_REPORT_DIR=.cursor/playwright-output/r1 E2E_OUTPUT_DIR=.cursor/playwright-output/f1 npm run e2e:journeys:p0
$env:E2E_PORT = '8091'; npx playwright test --project=chromium
npx cross-env E2E_SYNC_PORT=8092 E2E_REPORT_DIR=.cursor/playwright-output/r-sync E2E_OUTPUT_DIR=.cursor/playwright-output/f-sync npm run e2e:sync
npm run qa:simulation -- --port 8093
```

Journey caveats:

- Journeys run against a `dist/` built with `npm run build:e2e`. Playwright does not build.
- Journeys are **session-scoped**: state is seeded once per journey and carried across steps — do not run the suite in random order.
- Sync/restore journeys additionally need the `dist-sync/` build described under [Dummy-Supabase build](#dummy-supabase-build).

## Output

- `.cursor/playwright-output/e2e-report/` (overridable via `E2E_REPORT_DIR`) — HTML report and machine-readable `report.json` (used by `scripts/e2e-retry-report.mjs`)
- `.cursor/playwright-output/e2e-failures/` (overridable via `E2E_OUTPUT_DIR`) — `retain-on-failure` traces, failure screenshots, and failure diagnostic attachments (`qa-diagnostics.json` / `qa-failure-screenshot.png` for standard specs; `qa-journey-diagnostics.json` / `qa-journey-failure-screenshot.png` for `defineJourney` specs)

## Test files

### Feature E2E (default project, `e2e/*.spec.ts`)

helpers/forms.ts — Shared helpers: `fillCaloriesMacros`, `fillRoutineName` (RN Web controlled `TextInput` needs click + `type` with delay, not `fill` alone)
helpers/commandEvaluation.ts / helpers/commandObservation.ts — Legacy pre-M1 command helpers (retired Command Center specs were removed in M1; `openSettingsScreen` in `commandObservation.ts` is still shared by sync journeys)

todos.spec.ts — Todos feature (add, complete, delete, empty state, validation, persistence)
habits.spec.ts — Habits feature (add, keyboard create, insights, increment, scheduled/target history, full delete via V2 `V2ModalDialog` confirmation, persistence)
pomodoro.spec.ts — Pomodoro (start timer, session log, empty history)
workout.spec.ts — Workout (add routine, complete, delete, empty state, validation, persistence)
calories.spec.ts — Nutrition (add meal, validation, plated meals, daily macro totals, empty state, persistence)
settings.spec.ts — Settings backup/restore eligibility and disclosures
boundary.spec.ts — Cross-feature boundary and regression cases
focus-session-intent.spec.ts — Focus start intent, task choice, reload recovery, 390x844 fit
reboot-shell.spec.ts — Shell controls, dock and rail reachability, Quick Add and dialog return
daily-first-view.spec.ts — Whole habit and task rows visible before scrolling at 390x844
infrastructure.spec.ts — Cross-cutting: COEP/COOP headers, SW cache, OPFS lock, crossOriginIsolated

### Journeys (`e2e/journeys/`)

The journey suite is a second Playwright project (serial, longer per-test timeout, `workers: 1`). Each journey is a single continuous, multi-step session driven by a persona — see the [Journey model](#journey-model) below. Journeys are written against real-world, day-spanning, interrupted use, and every mutating step asserts the persisted SQLite state, not only rendered text.

## Journey model

The journeys layer simulates how a real person uses the app over time — create → use → modify → leave → return → fail → recover → continue — with state deliberately carried between steps instead of reset per test. It runs on top of the feature E2E suite, which stays as the fast per-feature smoke layer.

- **Personas.** Behavioural personas drive the nineteen journeys under `e2e/journeys/`: P1 Maya (daily driver), P2 Tom (weekend returner), P3 Priya (power user), P4 Sam (error-prone), P5 Alex (commuter/offline), P6 Jordan (new-device migrator / restore and portable owner recovery), and P7 Sam (broken-cloud degraded mode). A journey names its persona because the persona determines what the "realistic" behaviour is.
- **Session scoping.** One `test.describe.serial` block per journey file, one shared `page`, a single `clearDatabase()` + seed at the start, then ordered steps. A failed step aborts the rest of that journey file only. Do not `clearDatabase()` inside a journey that must accumulate state.
- **Fixtures.** Named volumes shared with the integration level: `SMALL` (empty/1–3 rows), `TYPICAL` (~14 days), `HEAVY` (~90 days, ≥200 todos, ≥600 calorie entries). Heavy fixtures are seeded via `page.evaluate()` through the real data layers, not clicked.
- **Oracles.** Mutating steps assert a triple: the acting surface's UI, an independent surface (Overview aggregate, Settings eligibility, heatmap), and persisted state after a reload — plus a **negative oracle** for what must _not_ have changed.
- **Gated steps.** All decided performance contracts are closed and run ungated with their strict assertions (CG-4 section-switch ≤ 800ms and CG-5 diary search ≤ 500ms, both closed 2026-08-10; see `e2e/journeys/three-months-in.spec.ts` steps 3 and 6). The remaining `test.fixme()`/`test.skip()` sites are lane attributes tracked in `docs/testing/known-gaps.md` (dist-sync remote boundary, opt-in `VISUAL_AUDIT` screenshot harnesses, the two-build PWA shell-upgrade lane, and the credential-gated disposable-cloud integration lane) — never weakened assertions. There is no per-step `quarantine` field in `helpers/journey.ts`: each gate is conditional on a runtime detection, so it belongs in the spec file, and `scripts/quarantine-register-parity.mjs` verifies every gate site is registered. The WM2.4 sustained-headroom floor on the same J8 step is a documented host-load flake class (known-gap 15), not a gate: the ceiling and floor assertions stay exactly as they are.

See `docs/testing/known-gaps.md` and the change's `design.md` for the full model.

## Two-persistence-store reset caveat

The app persists to **two different stores with different clear semantics**:

1. **OPFS SQLite** — the real `expo-sqlite/` AccessHandlePoolVFS pool dir.
2. **AsyncStorage** — user preferences (`superhabits.theme.mode`, `superhabits.theme.slots.v2`, `superhabits.v3.worldTheme`, plus any remaining `superhabits.*` / `sb-*` keys in `localStorage`).

**`clearDatabase()` now clears both stores** (it delegates to the journey reset helper in `e2e/helpers/reset.ts`) and returns to a freshly booted app. A genuinely clean start also needs a fresh service-worker cache if a stale shell is suspected — see the assumptions in the change's `design.md`.

## Clock helper

Day-rollover journeys cross midnight without sleeping, using Playwright's clock API installed **before the app's first render** (bootstrap already captures the real time otherwise):

- `e2e/helpers/clock.ts` — installs `page.clock`, plus `advanceToNextDay()` and `setLocalTime()`.
- Rows written _before_ a clock jump keep their real timestamps — that is intentional (the past is the past); only writes issued after the jump land on the new day.
- The clock works because `toDateKey()` reads `new Date()` at call time and the Pomodoro tick uses `Date.now()` deltas — no application hook is required.

## Failure injectors

Remote behaviour is never exercised against a live Supabase project; failures are injected at the network boundary via `e2e/helpers/failure.ts` using `page.route()` against the Supabase origin:

| Injected condition    | How                                          | Typical use                          |
| --------------------- | -------------------------------------------- | ------------------------------------ |
| Offline               | `context.setOffline(true)`                   | Outbox accumulation, reconnect flush |
| 5xx                   | `route.fulfill({ status: 503 })`             | Backoff, partial-failure requeue     |
| Timeout               | delayed fulfil past the client's abort       | `unavailable` parser branches        |
| Malformed body        | `route.fulfill({ body: '{' })`               | Parser/adapter robustness            |
| Partial batch failure | fulfil per-entity: `todos` 200, `habits` 500 | Per-entity requeue scope             |

Sync journeys therefore require a build that has the Supabase env baked in — see below.

## Dummy-Supabase build

Sync/restore journeys need a `dist/` that was exported with a configuration where `isRemoteEnabled()` is true yet nothing is reachable. Because Expo public env vars are **bundled at export time**, those journeys cannot share the regular `dist/`:

- A second export, `dist-sync/`, is built with **dummy** `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` values pointing at a **non-routable host** (e.g. a `localhost`-style or obviously-fake origin), and is consumed by a dedicated Playwright project.
- **Never pass real credentials.** `EXPO_PUBLIC_*` values are public to the client bundle by design; real project credentials must never appear anywhere in a build, a fixture, or CI.
- The `dist-sync/` build artifact is produced on `main` and `nightly`; the `journeys-sync` suite executes in `nightly` (report-only) and locally via `npm run qa:sync` — never on pull requests.

### The `journeys-sync` project (`npm run e2e:sync`)

The dedicated project selects exactly the remote-boundary journey steps (J3 reconnect-push, J4 backend failures, J5 restore round-trip — all tagged `@sync`) via per-project `grep: /@sync/`, runs them against `dist-sync/` on `localhost:8082` (overridable via `E2E_SYNC_PORT`), and is **opt-in** — the default `npm run e2e` script lists the four standard projects (`chromium`, `journeys`, `pwa`, `visual`) explicitly (with `simulation` and `journeys-sync` opt-in across the 6 total Playwright projects), so PRs never wait on (or require) the `dist-sync/` build.

```bash
# Build the dummy-env export FIRST (sets EXPO_NO_DOTENV=1, dummy Supabase URL/key,
# EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED=1, and injects the generated SW revision):
npm run build:sync

# Then run the dedicated lane:
npm run e2e:sync              # playwright test --project=journeys-sync
```

`npm run e2e:sync` sets `E2E_DIST_DIR=dist-sync` (which defaults `playwright.config.ts` to `:8082` unless `E2E_SYNC_PORT` or `E2E_BASE_URL` overrides it); the DB harness (`APP_BASE_URL` in `e2e/helpers/dbHarness.ts`), its wa-sqlite WASM discovery, the config's `webServer`, and `globalSetup` all read the same env (defaults stay on `:8081`/`dist`, so every other project is unaffected). The static server (`scripts/serve-e2e.js`) takes `--port`/`-p` and `--dist`/`-d` arguments — defaults unchanged (`8081` → `dist/`), and the sync lane passes `--port 8082 --dist dist-sync`.

On a standard `dist/` build the remote-boundary steps stay runtime-gated
(`test.fixme(!<boundaryDetected>, …)` — J4/J5 already were; J3's reconnect-push
step is now gated the same way) and show as skipped there. The real restore and
reconnect assertions run in the `journeys-sync` lane against `dist-sync/`.

## Audit and Failure Handling

- E2E failures are logged; see test output for artifacts.
- Known flaky tests or infrastructure issues are documented in the knowledge base.
- Skipped tests are marked with reasons in the codebase and knowledge base.
- Any skipped or quarantined test is registered in `docs/testing/known-gaps.md` with its reason and a `**Gate site:**` line naming the file — reduced coverage is never silently presented as passing coverage, and an assertion is never weakened to make a test pass. `node scripts/quarantine-register-parity.mjs` enforces this in both directions (unregistered gate sites and entries whose named file no longer carries a gate).

## Notes

- Playwright uses `workers: 1` (see `playwright.config.ts`): parallel workers hit the same OPFS SQLite lock on `localhost:8081` and time out.
- Prefer semantic ARIA locators (`getByRole('button', ...)`, `getByRole('dialog', ...)`, `getByLabel(...)`) on V2 Living Sanctuary controls, which restore explicit web ARIA roles; fall back to `getByText` only for legacy or unrolled RN Web primitives that do not expose an accessible role/name.
- Use `domcontentloaded` instead of `networkidle` for navigation (matching `playwright.config.ts`) — `networkidle` waits for all network activity to stop and can hang on dev servers with live connections; override with `page.waitForLoadState('networkidle')` only when specifically needed.
- Failure screenshots and traces go to `outputDir` in `playwright.config.ts` (`.cursor/playwright-output/e2e-failures/`).
- Tests run against the static web export (`dist/`) served by `scripts/serve-e2e.js`.
- OPFS lock: infrastructure.spec.ts opens two contexts to test the lock
- Data isolation: each test file clears relevant state via page reload
  or direct SQLite state reset where possible; journeys clear once per file at the start instead.
