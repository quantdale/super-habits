# SuperHabits — Copilot Instructions

Read and follow `AGENTS.md` as the single authoritative guide for this repository (`quantdale/super-habits`), including the **Product First, Engineering Second** philosophy, exploration vs. hardening workflow, entity ID prefixes, and all SQLite/sync/security invariants.

## Quick Commands

```bash
npm run typecheck
npm run lint
npm test
npm run build:e2e
npm run e2e
```

## Key Reminders

- Use `await getDatabase()` in `*.data.ts` only; keep `*.domain.ts` pure and screens free of direct DB imports.
- Soft-delete main synced entities, enqueue sync writes, use `createId(prefix)` / `toDateKey()`, and keep migrations in `core/db/client.ts` append-only.
- Never await persistent `npm run web` as a validation gate; run `npm run build:e2e` before Playwright (`workers: 1` locally).
