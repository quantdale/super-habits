# Agent G findings — Command Center, Supabase (edge functions + SQL), repo-wide security & privacy

Repo `D:\Documents\tryPython\superhabits` @ `6b85786b` (main). Read-only audit; no builds/tests run.
Secret values were never printed. Project refs and hosts are named by location only.

## Coverage

- **Read fully:**
  - `features/command/`: `commandConfig.ts`, `commandParser.ts`, `mockCommandParser.ts`, `realCommandParser.ts`, `commandInternalRollout.ts`, `commandModePreference.ts`, `commandSurface.ts`, `command.validation.ts`, `command.resolver.ts`, `command.executor.ts`, `command.review.ts`, `askParser.ts`, `autoModeRouter.ts`, `askConversationContextValue.ts`, `AskConversationContext.tsx`, `planningAsk.domain.ts`, `commandHistory.ts`, `commandCenterConfig.ts`
  - `supabase/functions/`: `_shared/aiSecurity.js`, `parse-ai-command/index.js` + `index.ts`, `user-ai-ask/index.js` + `index.ts` + `normalize.js`
  - `supabase/migrations/`: `20260810130000`, `20260814140000` (baseline), `20260814150000` (AI quota), `20260814160000` (row ownership), `20260814170000` (grant convergence), `20260930000000`
  - `supabase/README.md`
  - `lib/`: `supabase.ts`, `cloudAccount.ts`, `supabaseAuthOptions.ts`
  - `core/auth/restoreSession.ts`
  - `public/sw.js`
  - `vercel.json`, `app.json`, `eas.json`, `.gitignore`, `supabase/.gitignore`, `.env.example`, `.mcp.json`, `.vscode/mcp.json`, `.vscode/settings.json`, `.cursor/settings.json`, `.devcontainer/devcontainer.json`
  - All 8 `patches/*.patch`, `plugins/withAndroidCxxRuntime.js`
  - `scripts/build-dist-web.mjs`, `scripts/vercel-ignore-build.sh`, `scripts/metro-sim-bridge-resolver.js`, `metro.config.js`, `core/simulation/dataBridge.stub.ts`
  - `docs/release/privacy-policy.md`, `.github/workflows/supabase-deploy.yml`
- **Skimmed (how):**
  - `features/command/`: `CommandScreen.tsx` (parse/confirm/mode-gating sections, lines 74–400, 580–628), `AutoModeView.tsx` (submit/route + disclosure), `AskConversationView.tsx` (ask flow + disclosure), `DraftPreview.tsx` (grep for notes/icon/color/rows), `parse-ai-command/normalize.js` (validators, grep), `command.v2.domain.ts` (date/color extraction, grep), `ask.retrieval.ts` + `ask.types.ts` (fact shapes/caps), `commandDraftEditor.ts` (head), `types.ts` (flags, executionToken)
  - Remaining 22 migrations: regex inventory of CREATE TABLE / ENABLE RLS / CREATE POLICY / GRANT / REVOKE / SECURITY DEFINER / search_path / UNIQUE, plus a manual spot check of the `saved_meals` and `backup_generation*` policy bodies and of the `reserve_`/`publish_backup_generation` definer headers
  - `core/auth/accountCoordinator.ts` (imported-owner binding, lines 770–940), `core/auth/account.data.ts` (grep for email/token persistence), `core/sync/supabase.adapter.ts` (upsert path, 630–680), `core/sync/outboxAttempts.ts` (failure classes)
  - `public/privacy.html`: sentence-level diff against the md
  - `tests/store-declaration-drift.test.ts`: privacy assertions
  - `docs/release/store-data-declarations.md` (grep)
  - `scripts/release-profile-guard.mjs` (head)
  - `scripts/validate-supabase-schema.mjs` (grep; wired via `tests/backupGenerationSchemaGuard.test.ts`, `tests/planningSchemaConvergence.test.ts`)
  - `simulation/backend/{schema.sql,provision.ts,DRIFT.md}` (grep/head)
  - `.github/workflows/ci.yml` (triggers, secrets, nightly job)
  - `docs/audit/RUNTIME_ADVISORY_REACHABILITY_2026-11-20.md` (overrides), `docs/audit/migration-predeploy-2026-11-27.md` (head), `docs/HANDOFF.md`, `docs/testing/known-gaps.md` (grep)
  - `node_modules/@fission-ai/openspec/scripts/postinstall.js`, `@react-native-community/netinfo` default configs
- **Repo-wide sweeps:**
  - Full-history (`git log --all -p`, 1,830 commits) regex scan for JWTs, `sb_publishable_`/`sb_secret_`, `sk-`, `sk-ant-`, `AIza`, `ghp_`/`github_pat_`, `xox[bp]-`, service-role/OpenAI key assignments, `*.supabase.co`
  - `git ls-files` and history name scan for `.env*`, `.dev.vars`, `.vercel/`, `supabase/.temp/`, build artifacts
  - Current-tree credential-assignment scan; email/UUID scan of tracked docs (masked)
  - XSS-sink grep (`dangerouslySetInnerHTML`, `eval`, `new Function`, `innerHTML`, `postMessage`, `document.write`); deep-link/URL handling grep; console-logging grep; telemetry-SDK grep
  - `package-lock.json` analysis: overrides vs dependents' declared ranges; packages with install scripts
- **Not read (why):**
  - `features/command/`: `command.domain.ts` (local rule parser; only its icon/color nulls and preflight usage checked — out of security scope), `CommandPreview.tsx`, `CommandPrompt.tsx`, `CommandInputCard.tsx`, `CommandParseResultCard.tsx`, `CommandCenterProvider.tsx`, `commandCenterContext.ts`, `commandInput.visual.ts`, `commandScreenUtils.ts`, `CommandSection.tsx`, `ModeToggle.tsx` (only its flag import), `commandProjectColor.ts` (presentational / UI plumbing; they render RN `<Text>`, which is not an HTML sink on web)
  - `core/auth/account.domain.ts` and `account.types.ts` (correctness is agent A's)
  - The 2,000-line backup-generation verifier bodies in `20261115*`/`20261123*`/`20261127*`, beyond their grants (backup protocol correctness is another agent's)

## Findings

### G-01 — The served privacy page (`/privacy.html`) is stale against the local-only release and the md policy

- Category: privacy, docs · Severity: Low · Target: T1, T2
- Verification: STATIC-CONFIRMED · Confidence: high
- Location:
  - `public/privacy.html:114`, `:135` (Expo copies `public/` into `dist/`, so Vercel serves this file)
  - `docs/release/privacy-policy.md:19-23`, `:40-46`
  - `docs/release/store-data-declarations.md:21-25`
  - `tests/store-declaration-drift.test.ts:404-491`
- Evidence:
  - PR #308 (`76781e37`, "ship local-only mode") changed `docs/release/privacy-policy.md`. The last change to `public/privacy.html` is `e1650f9c` (2026-11-23, #278).
  - The md now says: "In the released build **cloud backup is off**: the app creates no account and sends none of your data to a backup service", and it gates backup on "cloud accounts turned on, Supabase configured".
  - The hosted HTML still says: "A build configured with Supabase may automatically create an anonymous account and back up eligible data" and "A Supabase-configured build can create an anonymous session and push eligible records". It has no local-only statement and no mention of the cloud-account flag.
  - `store-data-declarations.md` (2026-09-25) likewise describes a "Supabase-configured build" as the gate.
  - The drift test checks only phrases the two documents share (`anonymous session during startup`, `one-way push plus restore`, …). It never asserts the local-only sentence, so the divergence passes CI.
- Current behaviour: the public, deployed notice describes a backup trigger (Supabase env present) that is no longer how the code works (`lib/supabase.ts:28` requires `isCloudAccountEnabled()`). It also omits the fact that matters most for T1: nothing leaves the device.
- Expected behaviour: `public/privacy.html` renders the same content as the md source of truth (the HTML itself says "Source of truth: docs/release/privacy-policy.md").
- Root cause: two hand-maintained copies. The drift test asserts a fixed list of phrases rather than equality.
- Consequence: users and store reviewers reading `/privacy.html` see conditional cloud-backup language for a build that has none. This is a low-harm over-disclosure, but it is the published notice, and it diverges from the draft the owner is reviewing.
- Proposed resolution:
  1. Regenerate `public/privacy.html` from the md, or apply the #308 wording by hand.
  2. Extend `store-declaration-drift.test.ts` to require `/released build.{0,40}cloud backup is off/i` and `/cloud accounts? (turned )?on/i` in both texts.
  3. Better: add a normalized-text equality check (ignoring the HTML-only "Source of truth" line).
  4. Have the owner re-review `store-data-declarations.md` for the flag-gated posture (HANDOFF already lists privacy/store copy as owner items).
- Acceptance criteria: the hosted HTML contains the local-only statement and the cloud-flag gate, and the test fails if either is removed from only one copy.
- Required tests: the drift-test additions above.
- Effort: S · Related: HANDOFF "Review docs/release/privacy-policy.md", R02/R03.

### G-02 — Ask leaks planning answers (project/goal names, plan intention, top-priority titles) to the provider through conversation context

- Category: privacy · Severity: Low · Target: T3 (only reachable with `EXPO_PUBLIC_AI_ASK_INTERNAL_ROLLOUT=true` + cloud enabled + a server allowlist entry)
- Verification: STATIC-CONFIRMED · Confidence: high
- Location:
  - `features/command/askParser.ts:482-485`, `:556-566` (`isPlanningIntent`, the "never sent upstream" comment)
  - `features/command/AskConversationView.tsx:32-45`
  - `features/command/planningAsk.domain.ts:7-43`
  - `supabase/functions/user-ai-ask/normalize.js:12-15`, `:50-70`
  - `features/command/ask.types.ts:207`
- Evidence:
  - Planning intents (`project_status`, `goal_progress`, `today_focus`) skip the phrase stage "so project/goal names are never sent upstream". The server rejects planning facts in phrase requests.
  - But `AskConversationView.handleAsk` does `addTurn({ question: result.question, answer: result.answer })` for every answer, including the deterministic planning answers. Those answers embed `project.name`, `goal.title`, `planIntention` and top-Todo titles (`formatProjectStatusAnswer`, `formatGoalProgressAnswer`, `formatTodayFocusAnswer`).
  - The next `askParser.ask` sends `conversationContext: turns` in the **classify** call (`askParser.ts:505-514`). The server caps turns at 20 but does not cap per-turn length or exclude planning content.
- Current behaviour: after one planning question, the next Ask request ships that answer, with the planning names, to the model provider.
- Expected behaviour: the stated design invariant holds. Planning names never leave the device.
- Root cause: the invariant was enforced at the phrase-stage boundary only, not at the conversation-history boundary.
- Consequence: limited (internal rollout only). The in-app disclosure ("Your question, recent chat, and relevant app facts may be sent") technically covers it, but the code comments, the server comment and the design spec promise otherwise.
- Proposed resolution: tag turns with `intent`, and drop (or redact to the question only) planning-intent turns when building `conversationContext`. Mirror this on the server: reject turns over N chars, and optionally reject answers marked planning.
- Acceptance criteria: after a planning answer, the next classify body contains no project/goal title or plan intention.
- Required tests: a unit test on the context builder; an `aiEdgeLogPrivacy`-style test that drives `askParser.ask` twice and asserts the second request body.
- Effort: S · Related: G-04.

### G-03 — Remote-parsed drafts are only partly anchored to the user's text and partly unvalidated (habit icon/color, model-chosen dates and targets)

- Category: security, data-integrity · Severity: Low · Target: T3 (remote parse needs `EXPO_PUBLIC_AI_COMMAND_PARSE_MODE=remote_with_fallback` + `…_INTERNAL_ROLLOUT=true` + a backend + the per-device Settings toggle + a server allowlist entry)
- Verification: STATIC-CONFIRMED · Confidence: high
- Location:
  - `features/command/realCommandParser.ts:286-339` (habit), `:385-404`, `:406-455`, `:522-543`, `:575-595`
  - `features/command/command.executor.ts:51-58`, `:230-270`, `:414-463`
  - `features/habits/habits.data.ts:91-104` (`addHabit` has no icon/color check)
  - `supabase/functions/parse-ai-command/normalize.js:219-220`
  - `features/habits/HabitCheckInRow.tsx:332-336`
- Evidence:
  - (a) `icon`/`color` from the model pass `normalizeOptionalString` only, on both the server and the client. `executeCreateHabit` casts `draft.fields.icon as HabitIcon` and writes it. `addHabit` validates name/target/weekdays only. The row is then rendered as `<MaterialIcons name={habit.icon} color={habit.color}>` and synced to the backup. The local rule parser always emits `null` for both. Only `HabitsScreen` edit falls back (`HABIT_ICONS.includes(...)`).
  - (b) The todo `dueDate` is forced to match `today`/`tomorrow`/an explicit date in `rawText` (`resolveAuthoritativeTodoDueDate`). No equivalent exists for:
    - `log_calorie_entry.consumedOn` (any valid past date accepted)
    - `add_todo_to_daily_plan.dateKey` (any date, past or future; the executor does not bound it)
    - `create_project.targetDate`
    - entity references (`todoTitle`, `habitName`, `goalTitle`, `routineName`), which may name a different existing entity than the one typed
  - The local parser only produces dates present in the text (`command.v2.domain.ts:169,276,330,396-403`).
  - (c) Model-supplied `missingFields` with unknown field names are kept forever by `draftFieldStillMissing` (`command.review.ts:282`: `value === undefined → true`). This blocks Confirm on that draft. It fails safe, but the draft is wedged.
- What is sound:
  - All writes go through `prepareCommandReview` → preview → explicit Confirm → `executeDraftAction`, which re-validates.
  - There are no destructive kinds. The allowlisted kinds are create, complete, log, focus, project, goal-progress and plan-add.
  - The remote parser cannot supply `executionToken`, `reviewedOnDateKey` or entity IDs. Targets resolve by exact case-insensitive name against active rows, and ambiguity forces a choice.
  - `log_habit`/`log_workout_routine` are limited to today. Calories are limited to today or a past date. The model's `ready` status is recomputed locally.
- Current behaviour: a misparse or hallucination, or a provider that returns hostile JSON, can persist arbitrary icon/color strings without any check. It can also silently pick a different day or entity than the user typed; the only defence is the user reading the preview rows.
- Expected behaviour: remote fields are held to the same closed vocabularies and text anchoring as the local parser.
- Root cause: client normalizers validate type/shape, not vocabulary or provenance against `rawText`.
- Consequence: low. The data is the user's own and the user confirms it. It is a defence-in-depth gap on the only path where a third party (the model) authors field values. Prompt injection is self-inflicted, because only the user's own text reaches the model.
- Proposed resolution:
  - In `normalizeRemoteHabitDraft`, map `icon` ∉ `HABIT_ICONS` → `null` and `color` ∉ `HABIT_COLORS` → `null`. Mirror this in `parse-ai-command/normalize.js` and add an `assertHabitWrite` vocabulary check in `addHabit`.
  - Anchor `consumedOn`/`dateKey`/`targetDate` the same way as the todo `dueDate`. Without a text signal, null the field, or force `needs_input` with an `ambiguous_date` warning.
  - Optionally emit an `ambiguous_entity` warning when a resolved reference does not occur (normalized) in `rawText`.
  - Drop `missingFields` entries whose `field` is not a known field of the kind.
- Acceptance criteria: a remote payload with `icon:"x"` produces the default icon; a remote `dateKey` absent from the text produces `needs_input`; an unknown missing-field name does not block Confirm.
- Required tests: unit tests in `tests/` for `normalizeRemoteParseResponse` (each case above), and parity tests for `normalize.js` (`commandRemoteParity.contract.test.ts`).
- Effort: S–M · Related: none.

### G-04 — Edge-function cost and latency controls: client gives up at 4.5 s while the server keeps paying for up to ~47 s; prompt size is not bounded by the 280-character limit

- Category: reliability, performance (cost) · Severity: Low · Target: T3
- Verification: INFERENCE (timing) / STATIC-CONFIRMED (code) · Confidence: medium
- Location:
  - `features/command/askParser.ts:34` (`ASK_REQUEST_TIMEOUT_MS = 4_500`)
  - `features/command/realCommandParser.ts:37` (`REMOTE_PARSE_TIMEOUT_MS = 4_500`)
  - `supabase/functions/user-ai-ask/index.js:30-32`, `:300-358` (15 s × 3 attempts, plus 0.4 s/1.2 s backoff; `max_tokens` 1200/1500 on a reasoning model)
  - `supabase/functions/parse-ai-command/index.js:225`
  - `supabase/functions/*/index.js` normalizers (no length cap on `locale`, `timeZone`, or per-turn `question`/`answer`)
- Evidence:
  - The upstream `fetch` does not use `request.signal`, so a client abort does not cancel provider work.
  - One `consumeAiQuota` unit covers up to 3 upstream calls in `user-ai-ask`.
  - The function's own comment says DeepSeek v4 Flash "reasoning_content consumes most of the token budget", which makes 4.5 s round trips unlikely.
  - `locale`/`timeZone` are copied verbatim into `JSON.stringify(input)` inside the prompt. The 32 KB body cap is the real bound, not the 280-character text limit.
- Current behaviour (inferred): many Ask/Auto requests time out client-side (Auto then routes to Create) while the server finishes and bills the call.
- Expected behaviour: the client timeout is at least the server's worst case, or the server aborts upstream on client disconnect. Each quota unit maps to bounded spend.
- Root cause: client and server timeouts were tuned independently, and there is no abort propagation.
- Consequence: wasted provider spend and quota for allowlisted testers, and Ask looks unreliable. The impact is bounded by the allowlist and the 20–30 requests/hour quota.
- Proposed resolution:
  - Pass `request.signal` (combined with `AbortSignal.timeout`) to the upstream fetch.
  - Raise the client timeouts to roughly 20 s for Ask and roughly 16 s for parse, or lower the server budget.
  - Count each upstream attempt against the quota, or cap retries at 1.
  - Cap `locale` ≤ 35 chars, `timeZone` ≤ 64 chars, and conversation `question`/`answer` ≤ 280/1,000 chars on the server.
- Acceptance criteria: an aborted client request produces no further upstream calls; oversize locale/timeZone/turns return 400.
- Required tests: Node tests in the style of `aiEdgeLogPrivacy.test.ts` with an aborting request; normalizer tests for the new caps.
- Effort: S · Related: G-02.

### G-05 — Cloud re-enable opens an anonymous-account storage-abuse surface: public anon key + anonymous sign-in + no per-owner size/row limits + a client that cannot send a CAPTCHA token

- Category: security, ops (cost) · Severity: Medium · Target: T3
- Verification: INFERENCE (hosted Auth/rate-limit settings not visible) · Confidence: medium
- Location:
  - `lib/supabase.ts:297-324` (`signInAnonymously()` with no `options.captchaToken`)
  - All mutable entity tables (`supabase/migrations/20260814140000…`, `20260815100000…`, `20260820010000…`, `20260824010000…`): TEXT columns (`title`, `notes`, `name`, `rule_history`, …) with no `char_length` CHECKs and no per-owner row caps. Only the backup-generation chunk path bounds sizes (`octet_length … > 131072`, `json_array_length … 1..250`).
- Evidence:
  - The design requires anonymous sign-ins (`enable_anonymous_sign_ins` must be on in hosted Auth; the local `config.toml` has it `false`, which governs the local stack only).
  - Any holder of the public anon key (inlined in every cloud build) can mint anonymous users, which are subject only to GoTrue's per-IP anonymous rate limit. Each user then gets full owner CRUD on 22 tables with unbounded TEXT.
  - Supabase's guidance pairs anonymous sign-in with CAPTCHA/Turnstile. Turning CAPTCHA on in the dashboard today would break the boot-time anonymous bootstrap, because the client never obtains or sends a token. The archived execplan `openspec/changes/archive/2026-09-14-add-recoverable-account-v1/execplan.md:167-289` left CAPTCHA as `MANUAL_CONFIGURATION_REQUIRED`.
- Current behaviour (T3): the project's database can be used as free storage by scripted anonymous accounts, limited only by hosted rate limits and plan quotas.
- Expected behaviour: abuse controls proportionate to an unauthenticated write surface.
- Root cause: zero-friction anonymous backup by design, with no server-side quotas.
- Consequence: cost and availability risk to the backup project once unpaused. No cross-tenant data exposure: RLS is owner-scoped (see "Checked and found sound").
- Proposed resolution (owner decision required before T3):
  - (a) Add Turnstile/hCaptcha support to `ensureAnonymousSession` and enable Auth CAPTCHA.
  - (b) Add `CHECK (char_length(title) <= N)`-style limits in a new forward migration, mirroring the local `validateTodo`/`validateHabit` limits.
  - (c) Optionally add a per-owner row-count guard (a trigger or a restrictive policy).
  - (d) Confirm the hosted anonymous-user and sign-in rate limits.
- Acceptance criteria: an anonymous signup without a token is rejected when CAPTCHA is enabled; an oversize row insert fails with 23514; the hosted settings are recorded in the release checklist.
- Required tests: a migration qualification case (oversize insert rejected); a unit test that `ensureAnonymousSession` passes the token.
- Effort: M · Related: known-gaps (live RLS/Auth not inspected), DEEP_AUDIT_2026-07-12 SEC-003.

### G-06 — The "local-only = no network" contract has a hole: the `custom_url` command parser bypasses the cloud-account gate, and no build step asserts the release posture

- Category: security, privacy · Severity: Low · Target: T1 (latent: requires build env vars) / T3
- Verification: STATIC-CONFIRMED (code path) · Confidence: high
- Location:
  - `features/command/commandConfig.ts:53-66` (`isAiCommandRemoteBackendConfigured` returns `customProxyUrl !== null` without consulting `isCloudAccountEnabled`)
  - `features/command/realCommandParser.ts:677-705` (custom_url: POST raw text with **no** auth headers)
  - `lib/cloudAccount.ts:14-22` and `lib/supabase.ts:22-27` (claim the command parser "stays off the network")
  - `tests/commandConfig.test.ts:87-100` (asserts rollout is available with Supabase not configured)
  - `scripts/build-dist-web.mjs` (scans only for the sim bridge)
  - `features/command/commandSurface.ts:16-17,99-100` (`paidProviderReachable: askRolloutEnabled`, which ignores the remote Create parser)
- Evidence: with `EXPO_PUBLIC_AI_COMMAND_PARSE_MODE=remote_with_fallback`, `…_INTERNAL_ROLLOUT=true`, `…_BACKEND_HOST=custom_url` and `…_PROXY_URL=<url>` at build time, a build with `EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED` unset shows the Settings "internal rollout" toggle. Once a user enables it, every Create command's raw text is POSTed to that URL. The request carries no user identity, so the proxy cannot apply per-user quota. The URL is extractable from the public bundle, which makes the proxy an open model endpoint.
- What the repo cannot show: Vercel's environment for `super-habits` (HANDOFF says the cloud flag is unset; AI variables are not mentioned) and EAS dashboard env for `production`/`preview` (those profiles set no `env`, unlike `e2e-test`).
- Current behaviour: the local-only guarantee depends on four further env vars being absent, and nothing checks that at build time.
- Expected behaviour: local-only builds make no remote command or Ask calls, enforced in code and asserted at build.
- Root cause: the cloud gate was added at the Supabase client (`#308`). The non-Supabase AI backend predates it and was not re-gated.
- Consequence: low today (likely unset), but it is a silent posture regression vector for T1 and it contradicts the documented contract.
- Proposed resolution:
  1. Gate `isAiCommandInternalRolloutAvailable` on `isCloudAccountEnabled()`, or introduce an explicit `EXPO_PUBLIC_AI_REMOTE_ENABLED`, and update `commandConfig.test.ts`.
  2. In `build-dist-web.mjs`, print a posture banner and fail when any `EXPO_PUBLIC_AI_*`/`EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED` value is set unless `RELEASE_POSTURE=cloud`. Optionally scan `dist/` for `supabase.co` and the proxy host the way `build:e2e` does.
  3. Fix `commandSurface.paidProviderReachable` to include remote Create.
- Acceptance criteria: with cloud off and custom_url configured, `isAiCommandInternalRolloutAvailable()` is false; `build:web` fails on stray AI/cloud env without an explicit posture.
- Required tests: `commandConfig.test.ts` (new case); `cloudAccount*.test.ts` (parser off when the flag is off); a build-script unit test for the posture check.
- Effort: S · Related: known-gaps line 352 (`.env` inlining incident; recorded), G-01.

### G-07 — No CSP or anti-framing/sniffing headers on the deployed PWA

- Category: security · Severity: Low · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: high
- Location: `vercel.json:27-41` (only `Cross-Origin-Embedder-Policy` and `Cross-Origin-Opener-Policy`); `app.json` router headers (same two).
- Evidence: no `Content-Security-Policy` (including `frame-ancestors`), `X-Content-Type-Options`, `Referrer-Policy` or `Permissions-Policy`. COOP/COEP do not prevent the app being framed by another origin.
- Current/Expected: no defence-in-depth layer. Expected: a CSP compatible with SQLite WASM (`script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self'` plus the Supabase host only in cloud builds; `frame-ancestors 'none'`), together with `nosniff` and `Referrer-Policy: no-referrer`.
- Root cause: headers were added only for `crossOriginIsolated`.
- Consequence: low. No XSS sink was found (see "Checked and found sound") and there is no auth in T1. But all user data lives in this origin's OPFS/localStorage, so any future injection (dependency compromise, a new HTML sink) would have no second barrier.
- Proposed resolution: add the headers in `vercel.json` (and the Metro dev middleware), then verify OPFS/SQLite and the service worker under the CSP with the PWA E2E lane.
- Acceptance criteria: response headers present on `/` and `/index.html`; `npm run e2e` PWA and boot lanes green.
- Required tests: a Playwright header assertion in the PWA project.
- Effort: S · Related: none.

### G-08 — Raw command text persists outside SQLite with no way to clear it

- Category: privacy · Severity: Low · Target: T1, T2
- Verification: STATIC-CONFIRMED · Confidence: high
- Location: `features/command/commandHistory.ts:3-74`; `features/command/CommandScreen.tsx:227-233`.
- Evidence:
  - `recordCommandInvocation(inputText)` runs on every Create parse, before parsing, and stores the last 8 raw commands in AsyncStorage (`localStorage` on web) under `superhabits.command.history`.
  - `clearCommandHistory()` has **no caller** anywhere in the repo.
  - The history is not part of portable export/import and is not touched by item deletion. A user who deletes a todo or calorie entry still has its original text in "recent commands".
- Current/Expected: free text, possibly health-related ("log 900 kcal …"), persists indefinitely outside the documented data store. Expected: a "Clear recent commands" control (Settings or the Command Center), and the privacy policy noting it.
- Root cause: a convenience feature without lifecycle wiring.
- Consequence: minor privacy expectation gap on shared devices; no network exposure.
- Proposed resolution: wire `clearCommandHistory` to a Settings action; optionally skip recording drafts that fail to parse.
- Acceptance criteria: after the action, the history key is absent and the recent-command chips are gone.
- Required tests: unit test for the action; E2E assertion that chips clear.
- Effort: S · Related: none.

### G-09 — The Supabase migration chain cannot provision an empty project; the only fresh-provision path uses a separate hand-maintained schema without the backup-generation and AI-quota objects

- Category: ops, reliability · Severity: Medium · Target: T3
- Verification: STATIC-CONFIRMED · Confidence: high
- Location:
  - `supabase/migrations/20260810130000_add_habits_rule_history.sql:6-7` (`ALTER TABLE public.habits …` runs before `20260814140000` creates `habits`)
  - `supabase/README.md:6` (cites `001_initial_supabase.sql`, which does not exist)
  - `simulation/backend/schema.sql` (24 tables, no `backup_generation*`, no `ai_request_quota`/`consume_ai_request_quota`)
  - `simulation/backend/provision.ts:555-561` (`--with-parser` deploys `parse-ai-command` onto that schema)
- Evidence:
  - Postgres raises "relation public.habits does not exist" on `ALTER TABLE … ADD COLUMN IF NOT EXISTS` against a missing table, so `supabase db reset` or `db push` onto a new project fails at file 1.
  - `docs/audit/migration-predeploy-2026-11-27.md` applied all 24 files only on a fixture that "modeled the historical Habit table".
  - The disposable lane bypasses the chain entirely. A parser deployed there always fails closed: there is no quota RPC, so the function returns 503, and with no allowlist secrets it returns 403. The `--with-parser` lane therefore cannot exercise the parser, and generation-protocol (Scope 10) behaviour is never provisioned end to end.
- Current behaviour: T3 re-enable works only if the paused project (with its historical dashboard-created tables) is restorable. Provisioning a replacement project from the repository is impossible without hand fixes.
- Expected behaviour: `supabase db reset` on an empty database yields the full contract, and the disposable lane provisions from the same chain.
- Root cause: the chain was written as additive convergence over a dashboard-created production schema, and the original bootstrap migration was never committed.
- Consequence: if the paused project is lost or has to be replaced, T3 needs schema archaeology. Test lanes also diverge from production (two schema authorities; `DRIFT.md` acknowledges this).
- Proposed resolution:
  - Add an earlier-timestamped forward bootstrap migration (e.g. `20260801000000_bootstrap_habits.sql` with `CREATE TABLE IF NOT EXISTS public.habits (…)` matching the baseline), so the chain replays from empty while staying a no-op on production. Append-only is preserved, but confirm with the owner how the CLI ledger treats an out-of-order version.
  - Point `provision.ts` at `supabase db push` instead of `schema.sql`.
  - Fix the README.
- Acceptance criteria: `supabase db reset` (local) succeeds from an empty database and `npm run supabase:schema:validate` passes; the disposable lane applies the migrations.
- Required tests: a CI job (or extended `qualify-backup-generations.mjs`) that applies all migrations to an empty Postgres with the Supabase auth shim.
- Effort: M · Related: known-gaps "live project not inspected" (line ~645), migration-predeploy owner decisions 1–4.

### G-10 — The public repository's history exposes infrastructure identifiers (no credentials found)

- Category: security · Severity: Info · Target: T1, T3
- Verification: STATIC-CONFIRMED · Confidence: high
- Location (values intentionally omitted):
  - `supabase/.temp/{project-ref,linked-project.json,pooler-url,…}`: added `6aeecb0a` (2026-05-01), deleted `3e24bbed` (2026-07-13). Contents: production project ref, org id/slug, pooler host. No password in the pooler URL.
  - `.vercel/project.json` (projectId/orgId) on `origin/backup/pre-wipe-2026-10-15-…` (`f242787a`)
  - Production `*.supabase.co` host in 10 tracked files (`.agent/execplans/live-cloud-verification-…md`, `docs/audit/DEEP_AUDIT_2026-07-12.md`, `openspec/changes/{external-blocker-closure,final-certification-closure,harden-native-evidence-and-release-posture}/…`, `scripts/qa-native-provision.mjs:312`, `simulation/backend/CERTIFICATION.md`, `tests/simulation.backend.guard.test.ts:24`)
  - The project ref in plain text at `.github/workflows/supabase-deploy.yml:10,42`
  - `gh repo view` reports the repo as **PUBLIC**.
- Evidence: the full-history scan of all 1,830 commits found **no** JWT/anon key, publishable/secret key, OpenAI/Anthropic/Google/GitHub/Slack token, or service-role assignment. The only JWT-shaped strings are fake fixtures (`tests/simulation.backend.guard.test.ts:106`, `tests/aiEdgeLogPrivacy.test.ts:78,100` sentinel). `.env`/`.env.local` exist locally, are gitignored (`.gitignore:37,63`) and were never committed (`git log --all -- .env .env.local` is empty). `.env.example` holds placeholders only. `.vscode/mcp.json` uses `${input:github_pat}`.
- Consequence: identifiers aid targeting but grant nothing. Security rests on RLS and keys, not obscurity. Note also that the anon key is public by design in any cloud build.
- Proposed resolution: none required. Optionally replace the literal ref in `supabase-deploy.yml` with the secret only. Rotate nothing.
- Acceptance criteria: n/a · Required tests: n/a · Effort: S · Related: none.

### G-11 — Unpinned code execution in dev/agent tooling and CI

- Category: dependencies, ops · Severity: Low · Target: T1, T2 (developer and CI machines, not shipped code)
- Verification: STATIC-CONFIRMED · Confidence: high
- Location:
  - `.mcp.json` and `.vscode/mcp.json`: `npx -y @playwright/mcp@latest`, `@modelcontextprotocol/server-github@latest`, `@modelcontextprotocol/server-fetch` (unversioned), `lighthouse-mcp` (unscoped, unversioned). `context7` and `mobile-mcp` are pinned.
  - `.github/workflows/supabase-deploy.yml:47-49` (`supabase/setup-cli@v1` with `version: latest`, in the job holding `SUPABASE_ACCESS_TOKEN`)
  - `.github/workflows/ci.yml` (no top-level `permissions:` block; the nightly job maps `SUPABASE_ACCESS_TOKEN`, an org-level management token, into `npx tsx simulation/backend/provision.ts`)
- Evidence:
  - Every agent session runs whatever the latest published version of those packages is, with the developer's credentials and the repo.
  - An unscoped name (`lighthouse-mcp`) is the highest takeover risk.
  - The fetch MCP server failed to connect in this session; the official fetch server is the Python `mcp-server-fetch`, so this entry may be non-functional. Unverified offline.
- Consequence: supply-chain exposure of developer machines and the Supabase management token. This is not end-user impact.
- Proposed resolution:
  - Pin exact versions in both MCP configs (as already done for `mobile-mcp`), and remove or replace the fetch entry.
  - Pin `setup-cli` to a version.
  - Add `permissions: contents: read` to `ci.yml`.
  - Consider a project-scoped token for the disposable lane.
- Acceptance criteria: no `@latest`/unversioned `npx -y` in tracked MCP configs; workflows declare minimal permissions.
- Required tests: optional lint script over the MCP configs.
- Effort: S · Related: `docs/audit/RUNTIME_ADVISORY_REACHABILITY_2026-11-20.md` (product-dependency side).

## Checked and found sound

**Command Center (Q1)**

- T1 exposure: Create mode only.
  - `AI_ASK_EXPERIMENT_ENABLED = process.env.EXPO_PUBLIC_AI_ASK_INTERNAL_ROLLOUT === 'true'` (`types.ts:4`).
  - `commandSurface`/`ModeToggle`/`CommandScreen:601-615` hide Ask/Auto.
  - `callAskFunction` refuses without the flag (`askParser.ts:90-99`).
  - With the cloud flag off, `supabase` is `null`, so Ask has no URL and the `supabase_edge` parser reports `remote_not_configured`.
  - The Create path uses the local rule parser (`mockCommandParser` → `parseCommandDraft`) with no network.
- Remote Create needs all of: the parse-mode env, the rollout env, a backend, the device toggle (Settings, visible only when available) and server `AI_COMMAND_INTERNAL_ROLLOUT=true` + `AI_INTERNAL_USER_IDS` allowlist. It falls back to the local parser on any `unavailable` result.
- Payloads leaving the device:
  - Parse: `{rawText, nowIso, locale, timeZone, todayDateKey, tomorrowDateKey}` + `apikey` + bearer (`realCommandParser.ts:754-761`).
  - Ask classify: `{stage, question, conversationContext, nowIso, locale, timeZone, today/tomorrow}`.
  - Ask phrase: `{stage, question, retrievedFacts}`. Facts are pending-todo titles ≤50, calorie/macro totals (no food names), habit names + streak/percent stats ≤50, routine names + counts, focus minutes, daily-overview counts (`ask.types.ts:66-128`, `ask.retrieval.ts:61`).
- The model never authors IDs or execution tokens.
- Every write needs review → preview → Confirm. Confirm re-runs `prepareCommandReview` and `executeDraftAction` re-validates.
- There is a midnight-stale-review guard, a duplicate-submit token guard and an exact-name resolver with ambiguity selection.
- No delete or bulk kinds exist on either side (server schema `enum` plus client `kind` switch).
- The internal-rollout `console.debug` logs only the observation (path/outcome/codes/latency), never text (`CommandScreen.tsx:267-271`).
- Layering: no `getDatabase`/`expo-sqlite` import anywhere in `features/command/`.

**Edge functions (Q2)**

- Requests are authenticated in two layers: `verify_jwt = true` (`config.toml`, travels with deploy), then `/auth/v1/user` verification (`aiSecurity.js:78-116`).
- Allowlist before any body parse or quota (`isInternalAiUserAllowed`).
- 32 KB streamed body bound (`readBoundedJson`); question/rawText ≤ 280 chars; retrievedFacts ≤ 24 KB; ≤ 20 turns.
- Durable per-user quota through a service-role-only `SECURITY DEFINER` RPC with `search_path = public`, revoked from PUBLIC/anon/authenticated (`20260814150000:81-84`).
- Provider timeouts 15 s. Generic 5xx bodies.
- Logs carry only lengths/outcome/intent/requestId. Upstream error bodies are not logged (asserted by `tests/aiEdgeLogPrivacy.test.ts`).
- Secrets come only from `Deno.env`. `store: false`. CORS `*` is acceptable because auth is bearer-header, not cookie.

**SQL / RLS (Q3)**

- All 30 remote tables have explicit `ENABLE ROW LEVEL SECURITY` (statements confirmed per migration).
- Entity tables have four `TO authenticated` policies on `(select auth.uid()) = user_id`, with UPDATE `USING`+`WITH CHECK`.
- The permissive baseline policies are dropped by `20260814160000`. `anon`/PUBLIC grants are revoked (`…160000:131-136`, `…170000:219-238`).
- Anonymous users are isolated by UID (they use the `authenticated` role).
- Generation tables are append-only for clients (no UPDATE/DELETE policies, immutability triggers).
- `SECURITY DEFINER` functions granted to `authenticated` (`reserve_backup_generation_sequence`, `publish_backup_generation`) derive the owner from `auth.uid()`, take no user-id parameter and pin `search_path = pg_catalog`. Internal helpers (`backup_generation_publish_v1`, validators) are revoked, with the final re-revoke in `20261127080000`.
- Uniqueness is owner-scoped everywhere except the global text `id` PK. Every per-day or name unique index includes `user_id`: habit_completions, saved_meals, daily_plans, weekly_reviews, weekly_plan, schedule_overrides; `uq_*_id_user` pairs.
- Global-PK collisions are blocked by RLS. An imported dataset cannot be claimed by a new anonymous account (`accountCoordinator.ts:788-813`, `isImportedOwnerRecoveryEligible`). All backup IDs come from `createId()` (CSPRNG); no deterministic IDs in `*.data.ts`.
- Client/remote column parity is enforced statically (`validate-supabase-schema.mjs`, run via unit tests).

**Secrets & build (Q4)**

- No committed key, token or credential in the current tree or in history.
- No build artifacts (dist, bundles, APK/AAB/IPA) ever committed.
- Local `dist/` and `dist-sim/` contain no Supabase host or JWT. `dist-sync/` contains only `https://dummy.supabase.co`/`dummy-anon-key`.
- `build:web` is deliberately non-hermetic: it inlines the local `.env`, documented in `scripts/build-dist-web.mjs:10-11` and CLAUDE.md.
- Vercel uses dashboard env only (`.env` is gitignored, so it is not uploaded). **I cannot see the Vercel or EAS env.**
- `lib/supabase.ts:19-20` reads URL/key unconditionally, so if they are set in Vercel they are inlined into the T1 bundle even though no client is constructed. The anon key is public by design. Runtime check: fetch the deployed entry bundle and grep for `supabase.co` and `EXPO_PUBLIC_AI`.

**Web attack surface (Q5)**

- No `dangerouslySetInnerHTML`/`eval`/`new Function`/`innerHTML`/`document.write` in app code. All user and model text renders through RN `<Text>`.
- The only `postMessage` consumer is `sw.js` `SKIP_WAITING` (same-origin clients only).
- Deep links: scheme `superhabits`, three routes only, hash navigation allowlisted (`NavigationProvider.tsx:117-118`).
- Supabase `detectSessionInUrl: false`. No `Linking.openURL`/`window.open` of user content.
- The service worker scope is `/`, it caches same-origin GETs only and bypasses cross-origin API/auth.
- Sim bridge cannot ship:
  - The Metro resolver maps `core/simulation/dataBridge` to the stub unless `SH_SIM_BRIDGE === 'armed'`, which is set only by `build-dist-e2e.mjs` for `build:e2e:sim`.
  - The stub returns `false` and installs nothing.
  - `build:web` deletes `EXPO_PUBLIC_SIM_DATA_BRIDGE`, forces `SH_SIM_BRIDGE=disabled`, uses `--clear` and fails on a `__shdatabridge` hit.
  - EAS builds never set the variable, and `release-profile-guard.mjs` refuses it in any profile.

**Privacy (Q6)**

- No telemetry/analytics SDKs among the 41 dependencies.
- Console logs stay on device.
- NetInfo on web polls same-origin `HEAD /` only. The native default URL is Google `generate_204`, but `useNativeReachability: true` should avoid it (NEEDS-RUNTIME, T2).
- Data leaving the device by configuration:
  - T1 default: nothing.
  - Cloud on: eligible backup rows + anonymous auth + optional email.
  - AI parse on: raw command text + date/locale context.
  - Ask on: question, recent turns (see G-02), bounded facts — to a third-party OpenAI-compatible gateway (default `opencode.ai/zen/go/v1` → DeepSeek; an extra sub-processor the policy leaves to owner verification).
- The md policy matches the code except as noted in G-01/G-02. The Auto/Ask in-app disclosures are accurate.

**Supply chain (Q7)**

- All 8 patches are minimal and benign:
  - Six add `-DCMAKE_SHARED_LINKER_FLAGS=-lc++_shared` to Android CMake.
  - `metro-file-map` treats `EACCES` like `ENOENT` in the fallback watcher.
  - `community-cli-plugin` disables `enableStandaloneFuseboxShell`.
  - Installed versions equal lockfile equal patch versions.
- `plugins/withAndroidCxxRuntime.js` only injects the same CMake args.
- `postinstall: patch-package && simple-git-hooks` (pre-commit `npx lint-staged --no-stash`).
- Dependency install scripts: esbuild, better-sqlite3 (dev), unrs-resolver, fsevents (opt), `@fission-ai/openspec` (prints a tip only).
- Overrides:
  - Security-driven and documented in `RUNTIME_ADVISORY_REACHABILITY_2026-11-20.md`. The flat `glob ^9.3.5` downgrades Expo tooling that declares `^13`, and the minimatch gap G1/G2 is recorded there; not re-reported.
  - `zod ^4.6.6` forces zod 4 on `@expo/cli` (declares `^3.25.76`). The rationale is only in the `42605981` commit message; it is a residual risk for less-used CLI paths and belongs in that doc.
  - `metro` pins match `@expo/metro`.

**Auth (security angle)**

- Authorization-sensitive paths use server-verified `getUser()`; the cached session is used only for enqueue ownership.
- The account coordinator signs out non-matching accounts without touching local data.
- No token or email is logged or stored in `app_meta` (only the owner UID and binding state).
- Native sessions are in AsyncStorage (app-sandboxed, `allowBackup: false`); web uses localStorage.

## Doc/code drift noticed

- `features/command/commandSurface.ts:16-17,99-100`: "Ask and Auto are the only paths that call the model provider". Remote Create (`parse-ai-command` → OpenAI) also does (G-06).
- `lib/cloudAccount.ts:19-22`, `lib/supabase.ts:22-27`: "the command parser … stays off the network". This is false for `custom_url` (G-06).
- `askParser.ts:484,558`, `ask.types.ts:207`, `user-ai-ask/normalize.js:14`: "project/goal names never leave the device". Broken via conversation context (G-02).
- `supabase/README.md`:
  - lists `001_initial_supabase.sql` (absent)
  - stops at `20260814160000`
  - says production ACLs "still grant anon" as of 2026-08-14, with no later live status (G-09; live state is in known-gaps)
- `supabase/config.toml`: `enable_anonymous_sign_ins = false` while the product depends on anonymous auth. Local-stack only, but `supabase start` cannot reproduce the bootstrap.
- `public/privacy.html` vs `docs/release/privacy-policy.md` (G-01). `store-data-declarations.md` predates the cloud flag.
- `.github/workflows/supabase-deploy.yml:42`: suggests "link the project locally and commit supabase/.temp/linked-project.json", which contradicts `.gitignore:supabase/.temp/` and the history cleanup in `3e24bbed`.
- `docs/release/privacy-policy.md:5` "Applies to … web (PWA), Android, and iOS". Section 8 ("uninstalling the app removes the local database") does not describe the PWA (OPFS persists until site data is cleared).
- Minor config bug (Low, T3): `commandConfig.ts:32-34` uses `?.trim() ?? DEFAULT`, so an empty-but-set `EXPO_PUBLIC_AI_COMMAND_SUPABASE_FUNCTION_NAME` (as `eas.json` `e2e-test` sets it) yields `''` and a `/functions/v1/` URL instead of the default name. Use `||`.

## Open questions / needs runtime verification

1. **Vercel/EAS env (owner):** confirm that no `EXPO_PUBLIC_AI_*` or `EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED` is set for `super-habits` production/preview and EAS `production`/`preview`. Runtime check: fetch the deployed `/_expo/static/js/web/entry-*.js` and grep for `supabase.co`, `functions/v1`, `remote_with_fallback` (G-06).
2. **Ask latency:** measure classify/phrase round-trip on the deployed function. If p50 > 4.5 s, G-04 rises to Medium for any Ask rollout.
3. **Hosted Auth settings at T3:** anonymous sign-ins, CAPTCHA, anonymous/sign-in rate limits, email confirmations (G-05); the live RLS/ACL state (known-gaps; README says anon grants existed on 2026-08-14).
4. **Native NetInfo:** confirm on Android/iOS that `useNativeReachability` avoids the Google `generate_204` probe (privacy policy "no remote services" claim, T2).
5. **Erasure:** account deletion fails on `backup_generation_publication_user_id_snapshot_id_fkey` (`migration-predeploy-2026-11-27.md` owner decision 4). It is recorded; it blocks any T3 "contact us to delete" promise in the policy.
6. Whether the npm package `@modelcontextprotocol/server-fetch` exists (G-11). Not verifiable offline.
