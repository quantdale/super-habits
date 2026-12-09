## 1. Migration 29, BYOM Profiles, Credential Storage & Optional Backup

- [x] 1.1 Verify Milestone M3 is `CORE PWA QUALIFIED` before starting M4 work
- [x] 1.2 Add append-only Migration 29 (`if (version < 29)`) in `core/db/client.ts` for local-only `ai_conversations` and `ai_messages` tables
- [x] 1.3 Add optional conversation-history export toggle (disabled by default) to `core/portable/` with strict credential-exclusion assertions and atomic import support
- [x] 1.4 Implement `features/assistant/aiProfiles.ts` for multi-profile metadata in `app_meta` (one active model, HTTPS-only `baseUrl`, `modelId`, capability flags), default `sessionStorage` credential storage (distinct from in-memory), optional per-profile `"Remember API key on this browser"` (`localStorage`) toggle with honest non-vault disclosure, masked status, and one-tap Clear Key

## 2. Bounded OpenAI-Compatible Transport & Tool Loop

- [x] 2.1 Implement `features/assistant/aiTransport.ts` using a single lightweight `fetch` client with `AbortController` cancellation, `/models` optional discovery, Test Connection diagnostics (401/403, CORS, 429, timeout, capability mismatch), and bounded non-mutating retries
- [x] 2.2 Implement `features/assistant/assistantRuntime.ts` with capped turns/tool calls/context/duration and safe structured-intent fallback when an endpoint lacks OpenAI tool calling

## 3. Capability-Driven Tool Registry, Hybrid Permissions & Batch Safety (Amendment B)

- [x] 3.1 Extract and trim reusable local validation, entity resolution, execution-token review, and core-module fact retrievers from `features/command/` (removing retired planning intents)
- [x] 3.2 Implement the minimal, strictly allowlisted, capability-driven tool registry covering Tasks (search/create/complete/edit/reschedule), Habits (create/log/edit schedule), Workouts (create routine/add exercises/modify sets/review history), Focus (start session/stats), Nutrition (log/estimate/daily summaries), and simple cross-module links
- [x] 3.3 Implement hybrid app-owned permissions (auto-execute+undo for unambiguous low-risk single actions; revalidated preview+confirm for consequential/estimated/batch operations) with safe partial-failure, duplicate-execution, stale-confirmation, retry, and prompt-injection guards

## 4. Click-First Interactive Assistant Experience (Amendment C)

- [x] 4.1 Build both the global assistant launcher (when configured, plus Settings -> Assistant setup) and the dedicated responsive conversation view (`features/assistant/AssistantSurface.tsx`) with persistent local history, per-thread delete, clear-all, and cross-turn context preservation
- [x] 4.2 Build and validate all 8 interactive UI primitives (single/multi-choice clickable options, numeric `-`/`+` stepper with units reusing `NumberStepperField`, date/time picker, editable action-preview cards, batch confirmation with item-level outcomes, success + safe Undo + deep link, local data summaries/simple visualizations, and free-text clarification fallback)

## 5. Legacy Command Center Retirement

- [x] 5.1 Remove superseded legacy Command Center files (`realCommandParser.ts`, `askParser.ts`, `autoModeRouter.ts`, `ModeToggle.tsx`, `commandConfig.ts`, `commandInternalRollout.ts`, `planningAsk.domain.ts`) and reconcile legacy `command-center-v2`/`ai-ask` specs

## 6. Mock Qualification & Installed-PWA Real-Provider Verification

- [x] 6.1 Build deterministic mock OpenAI-compatible HTTP server tests (Vitest + Playwright) covering all 6 mandatory journeys, all 8 interactive components, batch safety (partial failure/duplicate/stale/retry), prompt injection, capability mismatch, CORS/401/429/timeout, cancellation, credential modes & zero-leak guard, optional conversation backup, and core offline isolation (`AI LOCALLY QUALIFIED`)
- [ ] 6.2 When authorized credentials are available, verify real provider connectivity and structured tool calling from the **installed PWA** and report `AI PROVIDER-QUALIFIED` distinctly from mock results _(requires owner-authorized live provider credentials; not claimed from mock qualification)_
