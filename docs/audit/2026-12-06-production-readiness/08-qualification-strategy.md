# 08 — Final production qualification strategy

Run this after the roadmap's release-blocking work packages are `COMPLETED`.
It produces the evidence for a release decision. A green test suite on its own
is never a release approval.

Qualification is per **release target**:

| Target                                          | What ships                                                                         | Who approves                      |
| ----------------------------------------------- | ---------------------------------------------------------------------------------- | --------------------------------- |
| **T1** local-only web PWA                       | `main` → Vercel `super-habits`, cloud flag unset                                   | Owner                             |
| **T2** native store release (Android, then iOS) | EAS `production` builds via the stores                                             | Owner (R15 final authorization)   |
| **T3** cloud re-enable                          | T1/T2 build with `EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED=1` and a live Supabase project | Owner; out of scope until decided |

Each run records: the exact commit SHA, Node/npm versions, OS, and every
command, report path or CI run ID in a dated evidence folder
(`_AgentArtifacts/superhabits/sessions/<date>-qualification-<target>/`).

## Q1. Source and build integrity (T1, T2)

| #    | Check                    | Command / method                                                             | Pass condition                                                                     |
| ---- | ------------------------ | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Q1.1 | Clean, pushed, exact SHA | `git status --porcelain=v1 --untracked-files=all` empty; SHA = `origin/main` | Exactly the commit being released                                                  |
| Q1.2 | Pinned toolchain         | `node -v` 22.x, `npm -v` 10.x                                                | Matches `.nvmrc` / `engines`                                                       |
| Q1.3 | Static gates             | `npm run typecheck`, `npm run lint`, `npm run qa:fast`                       | 0 errors, 0 warnings, all guards pass                                              |
| Q1.4 | Unit + integration       | `TZ=Asia/Manila npm test` on the pinned runtime, twice                       | 100% pass both times. Only the registered credential-gated skips. No timeouts.     |
| Q1.5 | Timezone matrix          | `npm run qa:timezones`                                                       | All zones pass, including a DST zone                                               |
| Q1.6 | Dependency gate          | `node scripts/audit-runtime-deps.mjs`; `npm audit --omit=dev`                | No new high/critical; every allowlisted item has a current dated reachability note |
| Q1.7 | Hermetic build           | `npm run build:e2e`                                                          | Exits 0, 0 Supabase hosts, no sim bridge, content-derived shell revision           |
| Q1.8 | Reproducibility          | Run `build:e2e` twice from clean on the same SHA                             | Same shell revision (`sha-…`) both times                                           |

## Q2. Functional acceptance (T1)

| #    | Check                                                                                                                                                                                                                                                                                                                                           | Pass condition                                                                                                  |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Q2.1 | Full hosted E2E on the release SHA: `quality`, `e2e`, `e2e-feature 1/4…4/4` push run on `main`                                                                                                                                                                                                                                                  | All jobs `success`. Not cancelled; a cancelled run is re-run, not waived. Retry-report gate clean.              |
| Q2.2 | Visual goldens                                                                                                                                                                                                                                                                                                                                  | `visual` project green with zero retries; CG-10 either fixed or explicitly waived by the owner for this release |
| Q2.3 | Journeys incl. P0                                                                                                                                                                                                                                                                                                                               | `npm run e2e:journeys` green                                                                                    |
| Q2.4 | Deterministic simulation library                                                                                                                                                                                                                                                                                                                | `npm run sim:run -- --mode deterministic` green                                                                 |
| Q2.5 | Manual exploratory pass on the **deployed preview URL** of the release SHA, on Chrome desktop, Android Chrome (installed PWA) and iOS Safari (installed PWA): first run; add/edit/complete/delete in every section; Focus timer across tab sleep; export → clear → import round trip; reload with unsaved drafts; offline launch; update banner | No P0/P1 defect; notes stored                                                                                   |

## Q3. Data integrity and recovery (T1)

| #    | Check                                                                                                                                       | Pass condition                                                                                                                                      |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q3.1 | Export → fresh profile → import, on a dataset with ≥ 1 year of synthetic history in every section (use the simulation HEAVY persona/corpus) | Row-for-row equality for every exported table; documented exclusions only                                                                           |
| Q3.2 | Upgrade path: install the **currently deployed** build, create data, deploy the release build, accept the update                            | All data present, migrations applied once, `db_schema_version` = expected, no console errors (`npm run e2e:shell-upgrade` plus a real-device check) |
| Q3.3 | Interrupted write / reload mid-save (pending-save guard)                                                                                    | No partial rows; draft guard prompts                                                                                                                |
| Q3.4 | Second tab / window                                                                                                                         | Actionable message, first tab stays writable (`two-tabs` journey)                                                                                   |
| Q3.5 | Storage durability                                                                                                                          | `navigator.storage.persisted()` state recorded on Chrome/Android/iOS installed PWAs. Behaviour under storage pressure documented.                   |
| Q3.6 | Corrupt / foreign / oversized import files                                                                                                  | Rejected with readable error, DB unchanged (`portable-backup.spec.ts`)                                                                              |

## Q4. Security and privacy (T1)

| #    | Check                                   | Pass condition                                                                                                                                         |
| ---- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Q4.1 | Deployed bundle scan                    | No secrets. Supabase URL/key absent while local-only (owner removes Vercel env), or presence explicitly accepted. Sim bridge absent.                   |
| Q4.2 | Response headers on the deployed origin | COOP/COEP present; agreed baseline of `X-Content-Type-Options`, `Referrer-Policy`, CSP (per WP) present                                                |
| Q4.3 | Network egress                          | Fresh profile, full manual pass: zero requests to any origin other than the app origin (fonts/assets included) unless documented in the privacy policy |
| Q4.4 | Privacy policy                          | Owner-approved text matches the egress observed in Q4.3 and the data in the export file                                                                |

## Q5. Performance and resources (T1)

Targets are relative to the baseline measured in this audit
([`05-security-privacy-performance.md`](05-security-privacy-performance.md) §Performance)
and must not regress. Absolute targets are set in the relevant WP once measured
on a reference device.

| #    | Check                                  | Pass condition                                                                     |
| ---- | -------------------------------------- | ---------------------------------------------------------------------------------- |
| Q5.1 | Entry bundle size (raw / brotli)       | ≤ baseline (5.22 MB raw / 1.31 MB brotli), or the WP's target after code-splitting |
| Q5.2 | Lighthouse (mobile) on the preview URL | Performance score and LCP/TBT not worse than baseline; PWA installable             |
| Q5.3 | Section switch and interaction budgets | J8 headroom journey and CG-4/CG-5 ceilings green                                   |
| Q5.4 | HEAVY dataset responsiveness           | Corpus performance test green; manual check on a mid-range Android device          |

## Q6. Accessibility (T1)

| #    | Check                                                                                           | Pass condition                       |
| ---- | ----------------------------------------------------------------------------------------------- | ------------------------------------ |
| Q6.1 | Theme contrast                                                                                  | `npm run validate:themes` passes     |
| Q6.2 | Automated a11y scan of every section and modal (axe via Playwright, per WP)                     | No serious/critical violations       |
| Q6.3 | Keyboard-only and screen-reader pass (NVDA/Chrome, TalkBack, VoiceOver) through the Q2.5 script | Every action reachable and announced |
| Q6.4 | Reduced motion and 200% text                                                                    | No loss of content or function       |

## Q7. Operational readiness (T1)

| #    | Check            | Pass condition                                                                                                                                    |
| ---- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q7.1 | Rollback drill   | Vercel "promote previous deployment" executed on a preview, then the PWA update path back to the previous shell verified; documented in a runbook |
| Q7.2 | CI hygiene       | Every CI job has `timeout-minutes`. The release SHA has a completed (not cancelled) push run.                                                     |
| Q7.3 | Support path     | Support contact published (owner item R-series)                                                                                                   |
| Q7.4 | Error visibility | Either a telemetry vendor is live and disclosed, or the owner has recorded "no telemetry for this release" as an accepted risk                    |
| Q7.5 | Docs truth       | `docs/HANDOFF.md`, `CLAUDE.md`, `AGENTS.md` agree with code (schema version, bootstrap order, commands). A doc-consistency guard is in CI.        |

## Q8. Native (T2 only)

| #    | Check                                | Pass condition                                                                                                                 |
| ---- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| Q8.1 | Provision exact SHA on API-36 x86_64 | `npm run qa:native:provision` from a clean checkout                                                                            |
| Q8.2 | Native smoke, persistence, lifecycle | `qa:native:android` + `qa:native:targeted` + `qa:native:lifecycle` green; iOS via `ios-native-e2e.yml` dispatch on main        |
| Q8.3 | Physical-device pass                 | Notifications delivered, Focus timer survives background, export via share sheet, import via document picker                   |
| Q8.4 | Store readiness                      | All R01–R16 and `[OWNER ACTION]` markers in `docs/release/` closed; signing posture verified; version/build numbers consistent |
| Q8.5 | Release build                        | EAS `production` profile build installs and passes Q8.2 smoke                                                                  |

## Verdicts

- **PASS** — every applicable check passes on one SHA, with evidence, and no
  open release-blocking finding remains in
  [`03-findings-register.md`](03-findings-register.md).
- **CONDITIONAL PASS** — every release-blocking check passes. Some
  non-blocking checks fail or were not run, and the owner has signed off each one
  by ID in `docs/HANDOFF.md`, with a dated follow-up WP.
- **FAIL** — any release-blocking check fails, any blocking check was not run
  without an owner waiver, or evidence is missing. Results are never inferred
  from an earlier SHA.

**Release-blocking checks for T1:** Q1.1–Q1.7, Q2.1, Q2.3, Q3.1, Q3.2, Q3.4,
Q3.6, Q4.1, Q4.3, Q4.4, Q7.2, Q7.4 (decision recorded), Q7.5, plus every finding
marked `Blocks: T1` in the register.

**Release-blocking checks for T2:** everything blocking for T1, plus Q8.1–Q8.5
and every finding marked `Blocks: T2`.
