# Assurance, tooling and repository contracts

[Review index and evidence key](proposal.md). These findings distinguish an unsuccessful local check from a defect in application behavior. Remote infrastructure was not used.

## What the gates prove

### A01 · High · The fast gate stops in code described as lint-clean — run

`npm run qa:fast` passed `tsc --noEmit`, then stopped at `eslint . --max-warnings 0`: **59 errors, 97 warnings**. Examples include the unused `RewardCelebrationOverlay` import in `app/_layout.tsx:28`, unused `ScrollView` and `triggerBurst` in `reboot/screens/FocusObservatoryScreen.tsx:6,59`, and unnecessary assertions there at :418,434,461. `docs/HANDOFF.md:42` attributes remaining issues to older files and asserts zero V2 errors. `package.json` chains the gate with `&&`; `.github/workflows/ci.yml:67–140` also places lint before tests and the dependency audit in quality. A red lint step can leave these later checks unexecuted. Local Node was 24.3.0 rather than the repository pin; this is not a new hosted CI result.

### A02 · High · Navigation parity aborts test collection — run, known

`TZ=Asia/Manila npm test` produced 344 passing files, one skipped and **one failed suite**, with 4,470 individual tests passed and two skipped. `tests/healthNavigationW10.test.ts:4` imports `scripts/journey-label-parity.mjs:24–40`, whose module initialization parses a `NAV_ITEMS` literal in `app/index.tsx` and calls `process.exit(1)` when absent. That file now mounts providers; `STUDIO_NAV_ITEMS` lives in `reboot/shell/RebootAppShell.tsx:45–110` with different fields. Running the guard independently reproduced the same diagnostic. This is a collection failure before assertions, not evidence of 4,470 tests certifying the active navigation.

### A03 · High · Several qualification lanes cannot reach the behavior they advertise — trace + browser, known in part

`e2e/helpers/dbHarness.ts:335–340,424–428` waits for a Today **tab** before the database-ready check. The local web probe counted zero tabs (S03). `.maestro/flows/native-smoke.yaml:23–36,58–63` expects “Section tabs,” “To Do” and “Start focus”; `.maestro/flows/pomodoro-lifecycle.yaml:19–20` expects “Start focus” and “Pause.” The actual labels are Tasks, Engage Focus and Pause Flow. `.eas/workflows/native-e2e.yml:42,70` references that smoke flow on both platforms. `simulation/scenarios/representative.ts:210–249` still requires Settings (P01). `npm run sim:validate` accepted 21 scenarios across 13 personas; model validity does not establish executable user journeys. No native or full journey result is inferred.

### A04 · High · The two-build upgrade evidence is weaker than the closeout implies — trace

`.agent/execplans/v2-consolidation-stabilization.md:90` cites a direct Playwright invocation of `e2e/pwa-shell-upgrade.spec.ts`. That file skips the entire real two-build group unless `E2E_SHELL_B_READY === '1'` (:80–91); its unconditional test only inspects the generated revision token (:225–233). `package.json:47` defines a distinct preparation and flag-bearing invocation. The recorded command alone does not establish that the group ran. Its first journey also invokes the former todo modal helpers (:108–113) and requires a waiting banner (:128–135), in conflict with S09. This is not a claim that a particular historical run skipped without seeing its environment or report.

### A05 · Medium · Impact-based native coverage misses the current screens — run

`node scripts/qa-impact.mjs --files reboot/screens/FocusObservatoryScreen.tsx` and the same query for `reboot/store/useRebootData.ts` both matched **default**, selecting `qa:fast → qa:full`. `qa/impact-map.json:166–186` attaches native smoke, persistence and lifecycle gates to `app/**`, feature screens, Pomodoro and providers but not `reboot/**`. `package.json:77` does not include native commands in `qa:full`. A change wholly inside the current timer can receive a broad web plan with no native lifecycle lane. The separate UI guardrails config (`eslint.ui-guardrails.config.mjs:26`) also limits its scope to core UI and features.

### A06 · High · A large passing test population is separated from the entry point — inventory

Only `tests/foodAtlas.test.ts`, `tests/livingWorlds.test.ts` and `tests/workoutDemoStudio.test.ts` directly import `@/reboot/` in the tracked test tree. They exercise catalog, world calculations and rig geometry, not the store/screen orchestration behind P02–P28. A TypeScript import walk (method in [coverage](coverage.md)) reached **224 of 461** application-source files. **160** feature files were outside the graph, including all nine files under `features/command/`, `SettingsScreen.tsx`, `WorkoutSessionScreen.tsx` and the older six section screens. This does not mean all retained modules are useless or untested. It means their tests cannot alone certify equivalent user behavior in the new shell; divergent implementations are already visible in recurrence, target handling, recovery and XP.

## Optional backend and release pipeline

### A07 · High · Nightly disposable setup lacks a required input — trace

`.github/workflows/ci.yml:632–652` treats token presence as configuration and passes that token and production-host list. `simulation/backend/provision.ts:176–186,490,528–533` also requires an organization ID via argument or environment. Neither is passed or mapped anywhere in the workflow. On the declared hosted runner, even with the token and host list present and earlier checks healthy, setup reaches a missing precondition. This is independent of the backend's actual availability.

### A08 · High · The disposable lane ends at an HTML file, not a data round trip — trace, known

`.github/workflows/ci.yml:626–652` provisions and exports, then checks for `dist-live/index.html`. It never invokes the round-trip scenarios or asserts a remote row, ownership check, restoration or cleanup result. The workflow itself calls this wiring pending. `simulation/backend/CERTIFICATION.md:22–30` describes a separate opt-in exercise, with an authentication fallback that does not certify anonymous bootstrap. Even a successful configured nightly is not evidence of production backup fidelity.

### A09 · Medium · The nightly project lifecycle can accumulate resources — conditional

The same workflow invokes `run --with-parser --no-teardown` with no reuse argument, despite a comment that the next nightly cleans up the prior project. `simulation/backend/provision.ts:527–557,569–573` chooses a new marker and creates a new project absent an explicit reuse reference; the schema wipe flag is true only on reuse. The supplied flag then leaves the project behind. If provisioning gets past A07, repeated runs can consume project quota without running the promised recovery scenarios. No account inventory was queried.

### A10 · High · Optional provisioning diagnostics can contain sensitive response data — conditional

`simulation/backend/provision.ts:425–436` obtains a multi-key CLI result. Its missing-expected-key error interpolates the complete response rather than just the classification; `failFast` and `runMain` at :72–88 propagate the message to stderr. The nightly job captures command output. If the response contains other credential values when parsing or selection fails, those values can enter retained logs. This is a source-level data-handling risk only. No values were read, generated or printed, and no incident is alleged.

### A11 · High · The disposable schema is not equivalent to the current backup contract — trace

`simulation/backend/provision.ts:47,240–250` uses `simulation/backend/schema.sql`. Its `habits` and `pomodoro_sessions` definitions (:61 and :200) have no habit `unit` or Focus `linked_habit_id`/`linked_habit_name`; the `unit` at :769 belongs to body weight. The fixture also lacks the immutable backup-generation tables. Compare `supabase/migrations/20261208000001_m2_habits_unit_pomodoro_habit_link.sql:1–12,137–142`, the generation migration family starting `20261018000000`, and `core/backup/backup.types.ts:71–78,164,269–270`. A newly provisioned fixture cannot demonstrate current Scope 11 publication and recovery. `npm run supabase:schema:validate` passed its static migration checks; it does not establish that fixture or hosted parity.

### A12 · Medium · The checked-in local backend and account bootstrap assume different auth capabilities — trace

`supabase/config.toml:177–178` disables anonymous sign-in. `lib/supabase.ts:291–309` and `core/auth/accountCoordinator.ts:300–326` use it on a pristine opt-in device. A standard local backend with cloud mode enabled cannot demonstrate that first-use account path as configured. `simulation/backend/CERTIFICATION.md:27–30` independently distinguishes authenticated-role testing from anonymous bootstrap. This is not a defect in the deliberately cloud-disabled shipping default.

### A13 · Medium · Edge deployment and validation have different guarantees — trace

`.github/workflows/ci.yml:52–65` calls the Deno step a type check; `supabase/functions/parse-ai-command/index.js:1` and `supabase/functions/user-ai-ask/index.js:1` opt their entrypoints out with `@ts-nocheck`. Imported helper checking is still useful. `.github/workflows/supabase-deploy.yml:47–59` separately uses a floating CLI and deploys two functions sequentially without a quality dependency. A second failure can leave different revisions active. This is a reproducibility and release-evidence risk, not an assertion that a function is deployed or misconfigured today.

## Maintenance and sources of truth

### A14 · High · The migration scaffolder inserts after the final invariant — trace

`scripts/new-migration.mjs:125–147,182–220` finds the closing brace of `runMigrations` and inserts there. `core/db/client.ts:18,1142–1148` already asserts the final stored version immediately **before** that brace. For a version 29 device and a version 30 target, a correctly advanced expected version would reject 29 before the scaffolded step executes. Leaving the expected version at 29 instead makes a newly upgraded 30 database appear newer at next open (`client.ts:1165–1178`). The generated next steps do not mention this ordering conflict. This is a tooling fault for a future migration, not evidence of a broken current v29 upgrade. The scaffolder was not run.

### A15 · High · Active developer instructions identify different products — trace

`docs/PROJECT_STRUCTURE_MAP.md:5–12,52–58`, `AGENTS.md` (Routing), `.cursor/rules/superhabits-rules.mdc:7–21` and `.agents/skills/feature-module-pattern/SKILL.md:24` describe feature screens, Command Center and modal Settings. `openspec/config.yaml` describes nine directly navigable pages. `openspec/specs/navigation/spec.md:5,25,76` promises retained mounts and modal Settings; `openspec/specs/release-contract-convergence/spec.md:13–17` still describes schema 25. `docs/HANDOFF.md:11–24`, `app/index.tsx` and the actual shell show seven reboot studios over schema 29. `tests/agentDocConsistency.test.ts:44–114` checks selected quoted values, not this routing graph. Work can pass on the wrong surface while the visible behavior remains unchanged. The unfinished Momentum Mosaic and BYOM changes are not evidence of approved requirements for the parked shell.

### A16 · High · Backup instructions describe recovery operations that users cannot perform — trace

`README.md:5–9,47–55` advertises file transfer and a 21-entity Scope 7 remote description. `docs/PROJECT_STRUCTURE_MAP.md` §7 describes portable Scope 10. Runtime constants are 22 recoverable entities, row scope 9, snapshot scope 11, settings version 6 and file format 3 (`core/backup/backup.types.ts:7–9,31–92`, `core/portable/portable.types.ts:28`). `docs/release/local-only-recovery.md:7–9` depends on Settings and discusses clearing origin data after separate verification. P01 prevents that verification through the current UI. This discrepancy affects decisions about the user's only copy, not just terminology. The runbook's warning about irreversible clearing remains important.

### A17 · Medium · Contributor setup contains obsolete runtime switches and contradictory validation directions — trace

`.env.example:9–10` points to `features/command/commandConfig.ts`, absent from Git; the active import graph has no command UI. `docs/codex-workflow.md` says never to feed plain `build:web` to tests, but lists it immediately before Playwright in the web and pre-PR validation policy. The plain export and the hermetic `scripts/build-dist-e2e.mjs:5–21,40–67` have different environment contracts. `scripts/serve-e2e.js:44–83` can refuse the former rather than start a test server. Users following different parts of the same setup guidance can obtain incompatible artifacts and misleading test failures.
