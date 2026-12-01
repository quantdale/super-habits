# SuperHabits handoff (2026-12-01)

This is the current engineering handoff for anyone continuing
[quantdale/super-habits](https://github.com/quantdale/super-habits). It reflects
state as of 2026-12-01, 21:00 Asia/Manila.

`docs/PROJECT-PAUSE-HANDOFF.md` is a historical owner-pause record from
2026-10-18. It is not current status.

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
weekday schedule, workflow_dispatch). Jobs:

- **quality** — typecheck; Deno check of Supabase edge functions; `npm run lint`;
  theme tokens; openspec contracts; journey-label and quarantine-register
  parity; canonical-name inventory; versioned ExecPlan validation; `npm test`
  with `TZ=Asia/Manila`; `node scripts/audit-runtime-deps.mjs` (fails on a new
  high/critical production advisory that is not in the dated allowlist;
  moderates are report-only).
- **e2e** — about 1h05–1h25. PR lane is a subset (feature E2E, visual@pr, P0
  journeys, simulation validate, dist-sync build). The `main` push lane runs
  the fuller suite, including full journeys and simulation. Do not weaken
  tests, thresholds, or retry-report gates. Visual goldens only from reviewed
  CI artifacts (`npm run visual:update` is local-only and not how CI baselines
  are refreshed).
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

`main` is `d2e7d3b4ffb7891ef06c1e82ca80525e3ff12ad5` (`d2e7d3b4`),
[#306](https://github.com/quantdale/super-habits/pull/306).

Main CI on that SHA was still running at handoff time:
[run 46648882471](https://github.com/quantdale/super-habits/actions/runs/46648882471).
The previous `main` SHA `4a8872ef` was red only on the runtime audit
(`cross-spawn` / [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m));
tests and e2e on that run passed. #306 overrides `cross-spawn` to `^7.1.2`
and was merged 2026-12-01 20:42 Asia/Manila, with owner approval, without a
Codex receipt.

Recent merges, one line each:

- [#299](https://github.com/quantdale/super-habits/pull/299) `cc2ba316` —
  projects reorder, rollup window, target-date, archived-goal, and status-save
  integrity.
- [#300](https://github.com/quantdale/super-habits/pull/300) `3c1fd6bf` —
  Command Center refuses a daily-plan add whose Todo vanished after review.
- [#301](https://github.com/quantdale/super-habits/pull/301) `eb79fa02` —
  refuse a project color the writer cannot commit.
- [#302](https://github.com/quantdale/super-habits/pull/302) `c91752e2` —
  Overview zero-data gate counts completed and historical work.
- [#303](https://github.com/quantdale/super-habits/pull/303) `ca7756eb` —
  refuse a review that crossed local midnight instead of writing the next day.
- [#304](https://github.com/quantdale/super-habits/pull/304) `322ea675` —
  isolate section and overlay crashes to their own surface.
- [#305](https://github.com/quantdale/super-habits/pull/305) `4a8872ef` —
  Settings no longer promises cloud backup when the remote is unreachable;
  "Check again" retries without risking local data.
- [#306](https://github.com/quantdale/super-habits/pull/306) `d2e7d3b4` —
  `cross-spawn` override to `^7.1.2` for GHSA-ghv9-86vm-4v8m.

The only open PR at handoff, besides any follow-up to this document, is
[#194](https://github.com/quantdale/super-habits/pull/194) (`ci: pin Linux jobs
to ubuntu-24.04 for Playwright`). **Do not touch, update, or merge #194.**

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

### Unfinished WIP (pushed, no PR, unreviewed)

These branches are snapshots of interrupted work. They are **not merge-ready**.
Do not open a PR until they are rebased, finished, and reviewed.

- [`wip/local-only-mode`](https://github.com/quantdale/super-habits/tree/wip/local-only-mode)
  at `ae0d9d8ae2e332146c989c61e260c9f1ea64500a`. Branched from `ca7756eb`
  (#303), **not rebased onto #305 or #306**. Overlaps #305 in
  `core/auth/accountCoordinator.ts` and `features/settings/SettingsScreen.tsx`.
  Adds `lib/cloudAccount.ts` (`EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED` is opt-in;
  default is local-only and no Supabase client is constructed), Settings copy
  pointing at portable backup, a coordinator short-circuit, a privacy-policy
  draft, and `tests/cloudAccount.test.ts`. The planned local-only E2E is not
  in this snapshot. Pre-commit `eslint --fix` passed; earlier in-progress
  notes recorded `no-unsafe-*` hints in `accountCoordinator.ts` (around
  L289/L318 at the time). Rebase onto current `main`, finish the E2E contract,
  and get the privacy-copy change in front of the owner before merging.
- [`wip/web-console-warnings`](https://github.com/quantdale/super-habits/tree/wip/web-console-warnings)
  at `d65c6ec2eec49ecd6a4500b0d48d3e744ba474ef`. Also from `ca7756eb`. Contains
  only `e2e/web-console-warnings.spec.ts` (asserts a clean web boot has no
  expo-notifications / `useNativeDriver` warnings). There is no product fix
  yet; the spec would fail on current `main`.

## Remaining production-readiness items

From the 2026-12-01 audit (base was then `3c1fd6bf`). Ranked:

1. **[OWNER, decided]** Supabase paused — ship local-only rather than unpause.
   Implementation is the unfinished WIP above, not on `main` yet.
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
6. **[OWNER wording, then code]** `scripts/release-readiness.mjs` still treats a
   production deployment hold (`vercel.json` `git.deploymentEnabled.main ===
false`) as required. That hold was deliberately lifted in #133, so the
   script cannot currently report a clean verdict. Do not weaken the check
   silently; the owner must state the intended policy first.
7. **[CODE, unfinished]** Web console warnings (expo-notifications push-token
   listener and `useNativeDriver` on web). Spec-only WIP above.
8. **[PROCESS]** E2E CI length caps merge throughput.

`npm run release:readiness` is therefore still BLOCKED on owner markers and
the stale PROD-HOLD check.

## Hosting

- **Vercel:** the only project for this repository is `super-habits`
  (`super-habits.vercel.app`). `main` auto-deploys (the production hold was
  lifted in #133). Do not recreate the old duplicate Vercel project of the
  legacy compact name; see `docs/branding/canonical-name-migration.md`.
- **Supabase:** project `kruubbynsmxzxfdunaal` is paused (INACTIVE). Do not
  unpause it and do not deploy migrations. Local-only is the shipping path.

## Hard rules for the next agent

- Never force-push `main`. No `git stash`. No `--no-verify`.
- Never expose or commit secrets, API keys, or `.env` files. Only `.env.example`
  is tracked. Never commit `.agent/execplans`.
- Never weaken tests, thresholds, or retry-report gates. Visual goldens only
  from reviewed CI artifacts.
- Do not deploy Supabase migrations. Do not unpause `kruubbynsmxzxfdunaal`.
- Do not touch or recreate the old duplicate Vercel project. Do not use any
  Vercel project other than `super-habits`.
- Do not touch PR #194, and do not use or rewrite branch/tag
  `audit/pre-recovery-f242787`.
- Do not start issue #23 (Forward button) without an explicit owner request.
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
