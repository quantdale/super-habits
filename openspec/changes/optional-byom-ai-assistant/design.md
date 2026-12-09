# Design: Optional BYOM AI Assistant (Milestone M4)

## 1. Security, Credential Storage & Transport Boundary (Decision 2)

- **Off by Default**: No provider profile active -> zero network requests, no AI prompts on boot, core tracking unaffected. Supabase (`kruubbynsmxzxfdunaal`) stays dormant. No proactive AI behavior, local model inference, multi-agent orchestration, or unnecessary infrastructure.
- **BYOM Profiles (`app_meta` key `assistant.profiles.v1`)**:
  - Persists non-secret metadata ONLY: `{ id, name, baseUrl (https:// only), modelId, rememberKeyOnBrowser: boolean (default false), supportsTools, supportsModelList, updatedAt }` + `activeProfileId`.
  - Excluded unconditionally from portable backups, cloud backups, logs, and diagnostics.
- **Accurate Web Credential Storage Semantics**:
  - _In-memory only_: cleared immediately on any page reload or tab close.
  - _`sessionStorage` (default session-only mode)_: persists across same-tab page reloads while the tab remains open, and clears automatically when the tab/window closes or when the user taps **Clear key**.
  - _`localStorage` (optional per-profile `"Remember API key on this browser"` opt-in, default OFF)_: persists across browser restarts in that browser profile under a dedicated local-only storage key. UI displays a clear, honest non-vault disclosure (browser storage can be read by scripts on the same origin or local profile access and is not equivalent to native secure keychain storage) plus one-tap **Clear key**.
  - Credentials MUST NEVER be written to SQLite, `app_meta`, portable exports (even when conversation export is enabled), cloud backups, logs, telemetry, bundles, or committed files.
- **Transport (`features/assistant/aiTransport.ts`)**:
  - Single lightweight OpenAI-compatible `/chat/completions` + optional `/models` client using `fetch` + `AbortController`.
  - Direct HTTPS from browser when the provider supports CORS; honest actionable error if CORS blocks it (no public CORS proxies).
  - Hard bounds: `timeoutMs = 20_000`, `maxTurnsPerRequest = 4`, `maxToolCallsPerTurn = 6`, `maxRetries = 1` (transient 5xx/network only, never re-committing writes), `maxContextMessages = 12`, `maxContextBytes = 8_192`.
  - Safe bounded structured-intent JSON fallback when a modest open-weight endpoint does not support OpenAI `tools`; honest error when neither tools nor valid structured JSON succeeds.

## 2. Capability-Driven Allowlisted Tool Registry & Batch Safety (Amendment B)

No arbitrary fixed tool count cap. Expose a minimal, strictly allowlisted, capability-driven registry mapped directly to canonical `.data.ts` / `.domain.ts` operations (reusing trimmed `command.validation.ts`, `command.resolver.ts`, `command.review.ts`, `command.executor.ts` patterns, and core retrievers from `ask.retrieval.ts`). All record content returned to the model is wrapped as untrusted data and never interpreted as instructions or SQL.

| Capability Domain             | Allowlisted Operations                                                          | App-Owned Permission & Undo Policy                                                                                                                                                                                                                                                                                                     |
| ----------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Today & Overview**          | Read today summary & checklist status                                           | Immediate read-only (local deterministic computation)                                                                                                                                                                                                                                                                                  |
| **Tasks (To Do)**             | Search/query, create, complete, edit, reschedule                                | Search: read-only. Unambiguous single `create_todo`: auto-execute + Undo card. Edit/reschedule/ambiguous/bulk: preview + revalidated confirmation                                                                                                                                                                                      |
| **Habits**                    | Query progress/streaks, create habit, log progress, edit schedule/target/unit   | Query: read-only. Unambiguous single-habit check-in (no consequential linked effect): auto-execute + Undo. Create/edit schedule/ambiguous: preview + confirmation                                                                                                                                                                      |
| **Workouts**                  | Review workout history/routines, create routine, add exercises, modify sets     | Review: read-only (also grounds contextual advice separated from mutations). Create routine / add exercises / modify sets: preview + confirmation with real local routine/exercise pickers                                                                                                                                             |
| **Focus**                     | Retrieve focus statistics, start focus session                                  | Stats: read-only. Start session: preview + confirmation respecting active-timer lifecycle & conflict rules                                                                                                                                                                                                                             |
| **Nutrition**                 | Daily/range summaries, estimate & log food entry                                | Summaries: read-only. Estimated nutrition & logging: categorical prep/unit chips + shared `NumberStepperField` + live local kcal/macro recompute from validated per-unit estimate, labeled `Estimate`, mandatory confirmation before logging                                                                                           |
| **Simple Cross-Module Links** | Propose/create supported contextual links                                       | Always preview + confirmation showing exact plain-language link behavior                                                                                                                                                                                                                                                               |
| **Multi-Action Batches**      | Grouped related actions (e.g., create habit + link; routine + exercises + sets) | **Single confirmation** covering all items; assigns local idempotency token (`executionToken`), revalidates current state at confirmation to reject stale drafts, prevents duplicate execution on double-tap/retry, executes transactionally where feasible or reports explicit per-item outcomes and safe recovery on partial failure |

Hard-blocked unconditionally: database wipe, backup replacement/import, credential/profile/permission mutation, external publishing, arbitrary SQL/code execution, invented internal IDs, retired planning entities.

## 3. Click-First Interactive UI Components & Conversation Persistence (Amendment C & Decision 3)

- **Surfaces**: Both a **global assistant launcher** (available across modules when configured, plus Settings -> Assistant setup entry when off) and a **dedicated conversation view** (responsive desktop side drawer / full mobile view) sharing one component architecture.
- **8 Validated Interactive Card & Control Primitives** (`features/assistant/cardSchemas.ts`, zero model-generated HTML/JS):
  1. Single-choice & multi-choice clickable option chips/rows (from real local records or explicitly labeled suggestions).
  2. Numeric input fields with `-`/`+` controls and explicit units (reusing `core/ui/NumberStepperField`).
  3. Date and time selection controls.
  4. Editable action-preview cards (preserving resolved fields across turns so users never retype context).
  5. Batch confirmation card with item-level status & partial-failure recovery actions.
  6. Success feedback card with safe Undo (where supported) and direct deep link to affected records.
  7. Local data summary cards & simple inline progress/bar visualizations.
  8. Free-text clarification fallback when structured controls are insufficient.
- **Database Migration 29 (`core/db/client.ts`) & Optional Backup Inclusion**:
  - `ai_conversations (id TEXT PRIMARY KEY, title TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`
  - `ai_messages (id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL, role TEXT NOT NULL, content TEXT NOT NULL, cards_json TEXT, created_at TEXT NOT NULL)` + index `(conversation_id, created_at)`.
  - Individual conversation delete and clear-all execute truthful hard `DELETE`.
  - **Portable Backup Export (Decision 3)**: Disabled by default; export UI provides an explicit opt-in checkbox `"Include AI conversation history (API keys are never included)"`. When opted in, export includes `ai_conversations` + `ai_messages` and runs a strict credential-exclusion assertion; import restores them atomically when present in the file.

## 4. Verification Strategy

- **Local Mock Qualification (`AI LOCALLY QUALIFIED`)**: Deterministic local HTTP mock OpenAI-compatible server in Vitest + Playwright verifying all 6 mandatory journeys, all 8 interactive UI components, multi-action batch partial failure/duplicate/stale-confirmation/retry guards, prompt-injection containment, capability mismatch, CORS/401/429/timeout, cancellation, credential storage modes (`sessionStorage` reload survival vs tab-close clear vs opt-in `localStorage`), optional conversation backup (off by default, zero key leak), and core offline isolation.
- **Installed PWA Real-Provider Qualification (`AI PROVIDER-QUALIFIED`)**: When authorized owner credentials are available, verify real provider connectivity and structured tool calling directly from the **installed PWA** and report live results distinctly from mock qualification.
