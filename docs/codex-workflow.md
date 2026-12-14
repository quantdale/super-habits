# Codex Workflow for SuperHabits

Lightweight Codex runbook pointing to [AGENTS.md](../AGENTS.md) (the single authoritative guide for philosophy, invariants, and commands).

## Branch & Worktree Workflow

- Start independent tasks from updated `main` in an isolated branch/worktree so creative exploration and parallel work stay clean and mergeable.
- Parallelize independent tasks aggressively; serialize or converge edits that touch shared hotspots (schemas, registries, manifests).

## Exploration vs. Hardening

- **Creative exploration:** Prototype, critique, and radically transform UX/UI/architecture directly—do not constrain product discovery to minimal diffs, ExecPlans, or OpenSpec ceremony.
- **Production integration & hardening:** Preserve SQLite/sync/soft-delete/ID/date/migration invariants from `AGENTS.md`, and run `npm run typecheck`, `npm run lint`, `npm test`, plus `npm run build:e2e` + `npm run e2e` for web/UI changes.

## Server Lifecycle Hygiene

- Never await persistent `npm run web` / `npm run web:dev` as a validation gate.
- Use finite commands (`npm run build:e2e`, Playwright via `scripts/serve-e2e.js`, or `npm run web:verify`), and never feed plain `build:web` (which inlines local `.env`) to Playwright.
- Run `npm run web:hygiene` before finishing to ensure ports 8081/8082 are free; terminate only exact owned PIDs.
