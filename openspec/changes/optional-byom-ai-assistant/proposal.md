## Why

Milestone M4 begins strictly **after** Milestone M3 achieves `CORE PWA QUALIFIED`. The legacy Command Center (`Ask/Create/Auto` mode switch coupled to paused Supabase Edge Functions) is retired because it required server-side secrets, failed closed in local-only mode, and exposed rigid multi-mode UX.

Users who want conversational help should be able to opt in with their own OpenAI-compatible cloud endpoint (BYOM) while keeping core tracking 100% offline-first, independent, and silent when AI is unconfigured or unavailable.

## What Changes

- **Off-by-Default Isolation**: AI Assistant is completely disabled by default; zero AI network requests occur on boot or ordinary tracking; Supabase remains dormant (`kruubbynsmxzxfdunaal` stays paused). No proactive AI behavior, no local model inference (Ollama/LM Studio), no multi-agent orchestration, and no unnecessary infrastructure.
- **BYOM OpenAI-Compatible Cloud Profiles & Web Credential Model (Decision 2)**:
  - Support multiple saved named OpenAI-compatible HTTPS cloud profiles with strictly one active model at a time (`name`, HTTPS `baseUrl`, `modelId`, optional capability flags), manual model ID entry, optional `GET /models` discovery, and explicit **Test Connection** diagnostics (401/403, unsupported tool calling/structured outputs, browser CORS blocks, 429 rate limits, timeouts, unreachable endpoints).
  - One small `fetch`-based OpenAI-compatible HTTP transport with `AbortController` cancellation, bounded turns/tool calls/retries/context size, and safe bounded structured-intent fallback when tool calling is unsupported.
  - **Web Credential Storage**: Default to **session-only credentials (`sessionStorage`)** — surviving same-tab page reloads while the tab stays open and clearing automatically when the tab closes (distinct from purely in-memory storage, which clears on reload) — PLUS an optional per-profile **"Remember API key on this browser"** (`localStorage`) setting with clear, honest disclosure of browser-storage limitations (never claiming a secure vault) and one-tap Clear Key. Credentials MUST NEVER appear in logs, portable backups, cloud backups, conversation history, bundles, or committed files.
- **Capability-Driven Allowlisted Tool Registry & Hybrid Permission Model (Amendment B)**:
  - Do NOT constrain the assistant to an arbitrary fixed tool count; maintain a minimal, strictly allowlisted, capability-driven tool registry covering:
    1. Tasks: search, create, complete, edit, reschedule.
    2. Habits: create, log progress, edit schedules/targets/units.
    3. Workouts: create routines, add exercises, modify sets, review workout history.
    4. Focus: start focus sessions (respecting live timer lifecycle/conflict rules) and retrieve focus statistics.
    5. Nutrition: log meals, compute/present estimated nutritional values, daily summaries.
    6. Simple cross-module links: propose/create supported contextual links.
    7. Multi-action batches: execute multiple related actions behind a **single confirmation** with explicit handling for partial failures, duplicate execution, stale confirmations, and safe retries.
  - Retain the hybrid app-owned permission model: unambiguous, low-risk single actions execute immediately with safe Undo; consequential edits, estimated nutrition, linked actions, routine changes, Focus starts, and batch mutations require preview and revalidated confirmation. Hard-block database wipes, backup overwrites, credential/permission edits, arbitrary SQL/code, and invented internal IDs.
- **Click-First Interactive Assistant Experience (Amendment C)**:
  - Maintain both a **global assistant launcher** and a **dedicated conversation view**, persistent local conversation history, and explicit functional acceptance criteria for all 8 interactive UI components: single-choice & multi-choice clickable options, numeric input fields with `-`/`+` controls and appropriate units (reusing shared `NumberStepperField`), date/time pickers, editable action-preview cards, batch confirmation, success feedback & safe Undo, appropriate data summaries/simple visualizations, and free-text clarification — preserving conversational context across turns and minimizing unnecessary typing.
- **Database Migration 29 & Optional Conversation Backup (Decision 3)**:
  - Append-only Migration 29 (`ai_conversations`, `ai_messages`) with individual conversation delete and clear-all controls.
  - Support **optional inclusion** of local conversation history in portable exports, **disabled by default**, with credentials unconditionally excluded.

## Capabilities

### New Capabilities

- `byom-ai-assistant`: Defines the opt-in BYOM OpenAI-compatible cloud assistant, accurate sessionStorage/opt-in localStorage web credential boundary, optional conversation-history portable export (off by default), capability-driven allowlisted tool registry with batch-safety guarantees, explicit 8-component interactive conversational UX, and separate mock vs installed-PWA real-provider qualification.

### Modified Capabilities

None (replaces retired `command-center-v2` and `ai-ask` capabilities).

## Impact

- **Prerequisites**: Strictly gated behind M3 `CORE PWA QUALIFIED`. Must not reopen unrelated core scope.
- **Database**: Append-only Migration 29 (`ai_conversations`, `ai_messages`); portable export gains an opt-in (default OFF) toggle for conversation history while unconditionally excluding credentials.
- **Testing**: Deterministic mock OpenAI-compatible HTTP server for CI (`AI LOCALLY QUALIFIED`) plus real-provider connectivity and structured tool-calling verification from the **installed PWA** when authorized credentials are available (`AI PROVIDER-QUALIFIED`), reported distinctly.
