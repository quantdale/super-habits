# 05 — Security, privacy and performance assessment

Detail: `evidence/domain-G.md` (security/privacy), `domain-F.md` (headers,
PWA, rendering), `domain-A.md` (storage), `domain-I.md` (dependencies).

## Security

### Verified sound

- **No secrets in the tree or history.** Full-history scan; `.env` /
  `.env.local` were never committed; only `.env.example` is tracked.
- **Local-only build makes no backend calls by construction.** `lib/supabase.ts`
  constructs no client unless `EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED` is truthy; the
  deployed bundle compiles the flag reader to an empty function (lead C8);
  `local-only-mode.spec.ts` confirms zero Supabase requests on boot (lead E8).
- **Supabase RLS** is owner-scoped (`auth.uid()`) on all 30 tables;
  SECURITY DEFINER functions pin `search_path`.
- **Edge functions** authenticate and allowlist before reading the body,
  enforce body caps and quotas, and log no content.
- **Command Center** writes only through review → confirm; no destructive
  command kinds exist.
- **Simulation data bridge** cannot ship: production builds alias a no-op stub;
  no bridge tokens in the deployed bundle (lead C8).
- **No XSS sinks** in app code (`dangerouslySetInnerHTML`, `eval`,
  `new Function`, `innerHTML` absent on user content).
- **All 8 `patches/`** are benign build/tooling patches.
- **Portable import** rejects unknown and `__proto__` keys, validates before
  write, and is atomic.

### Gaps

| ID            | Sev    | Target    | Summary                                                                                                                                                                                                                                        |
| ------------- | ------ | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RA-SEC-03     | Low    | T1        | No CSP, `frame-ancestors`/`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` (prod headers: COOP/COEP/HSTS only). Low because there is no server-side session or third-party script, but clickjacking/`nosniff` are cheap to close |
| RA-SEC-04     | Low    | T1        | Supabase URL + anon JWT inlined in the prod bundle from Vercel env; inert, but unnecessary while local-only and a foot-gun if the flag is flipped against the paused project                                                                   |
| RA-SEC-05     | Low    | T1-latent | `custom_url` command-parser backend bypasses the cloud gate; `build:web` does not assert release flags                                                                                                                                         |
| RA-SEC-06     | Low    | T1        | Last 8 raw commands persisted indefinitely in local storage                                                                                                                                                                                    |
| RA-SEC-11     | Low    | dev/CI    | Unpinned `npx -y …@latest` MCP servers; CI `setup-cli version: latest`; no workflow `permissions:` block                                                                                                                                       |
| RA-SEC-01/02  | Medium | T3        | Cloud re-enable blockers: anonymous-account abuse (no CAPTCHA path, no quotas on rows/size); migrations cannot build an empty project                                                                                                          |
| RA-SEC-07..09 | Low    | T3        | AI Ask/parse privacy and cost-control gaps                                                                                                                                                                                                     |
| RA-SEC-10     | Info   | —         | Public history contains infrastructure identifiers (project ref, Vercel project JSON); no credentials. Accepted                                                                                                                                |

No Critical or High security vulnerability was found for T1. Dependency
advisories: no new high/critical production advisory beyond the dated
build-time allowlist; non-breaking fixes for terser and node-forge exist and
are unapplied (RA-DEP-01).

## Privacy

| Data flow                         | T1 default build                                        | Cloud enabled (T3)                                    | AI parse/Ask enabled                                                                              |
| --------------------------------- | ------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Leaves the device?                | **No** (verified: zero Supabase requests; no telemetry) | Full recoverable dataset to the owner's Supabase rows | Command text (+ planning answers via Ask history, RA-SEC-07) to the edge function and AI provider |
| Stored outside the user's control | No                                                      | Supabase (paused)                                     | Provider logs per vendor policy                                                                   |

Issues: the **served** `public/privacy.html` is a stale draft with
placeholders (RA-DOC-02, live in production); exports include the full
content of soft-deleted items and this is undisclosed (RA-BKP-06); command
history retention (RA-SEC-06). All three are WP-08/WP-38.

## Performance

### Measured baseline (2026-12-06/07)

| Metric                                      | Value                                                                                                                     | Source               |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| Entry JS (prod)                             | 5,232,252 B raw · 1,309,100 B brotli · single chunk                                                                       | lead C8              |
| Entry JS (hermetic local build, `6b85786b`) | 5,224,115 B                                                                                                               | lead E7              |
| wa-sqlite wasm                              | 621,492 B                                                                                                                 | lead E7              |
| Lighthouse mobile (prod, `10979df6`)        | **48** — FCP 1.1 s, LCP 1.1 s, **TBT 1.13 s**, **CLS 0.71**, Speed Index 6.0 s, **TTI 9.2 s**                             | lead, Lighthouse MCP |
| Startup outbox hydrate                      | measured 1.9 s at 10k rows, 31 s at 40k (desktop Node); ~1.5 s at 1 yr / ~25 s at 4 yrs of corpus-rate use (interpolated) | agent A bench        |
| Vitest suite                                | 48–64 s idle                                                                                                              | lead E5/E6           |
| PR CI wall time                             | ~21–25 min (4 shards)                                                                                                     | agent I              |
| Nightly E2E                                 | ~1.1 h (single worker)                                                                                                    | agent H              |

### Confirmed bottlenecks (ranked)

1. **RA-DATA-01** — O(N²) hydrate of an ever-growing local-only outbox, on
   the main thread, before first paint. Grows with usage; the only perf issue
   that gets worse for every user over time. WP-02.
2. **RA-PERF-02 / RA-PERF-01** — CLS 0.71 and TTI 9.2 s on mobile; one 5.2 MB
   chunk including all 35 icon/text font families from `@expo/vector-icons`.
   WP-36.
3. **RA-DATA-02** — ~30 aggregate queries inside every write transaction on
   unbound datasets (always, in T1). WP-02.
4. **RA-WRK-04 / RA-PLAN-08 / RA-UI-05** — newest-N caps that lose data
   (PRs) and full-table reads on planning/overview/XP paths; missing
   `workout_session_exercises(log_id)` index. WP-32, WP-25, WP-34.
5. **RA-UI-03** — context churn defeating `memo`; all mounted sections
   refresh on foreground. WP-34.

Theoretical / not prioritised: chart rendering with large series
(no evidence of a problem at realistic sizes); export memory copies near the
100 MiB bound (RA-BKP-11, phones untested).

### Verification method for performance WPs

Re-run the same probes after each change: `curl --compressed` sizes of the
entry chunk; Lighthouse mobile on the Vercel preview URL (3 runs, median; the baseline
above is a single run, so re-baseline with 3 runs first);
`evidence/agent-A-hydrate-bench.mjs.txt` methodology as an integration test ceiling;
`tests/integration/corpusPerformance.test.ts` pattern for query ceilings; the
J8 section-switch journey.
