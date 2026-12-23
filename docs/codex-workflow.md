# Codex Workflow for SuperHabits

## Purpose

This is a lightweight Codex runbook for day-to-day execution. It does not replace the canonical repo docs; it points to them.

## Canonical Read Order

Read these first, in order:

1. `AGENTS.md`
2. `docs/PROJECT_STRUCTURE_MAP.md`
3. [Design constitution](ui-ux/design-constitution.md) (for UI implementation and review)
4. `docs/testing/autonomous-qa.md` (when planning QA/verification escalation)

Cursor rule files (`.cursorrules`, `.cursor/rules/superhabits-rules.mdc`) are secondary references, not Codex first-read documents.

## Repo State

- Treat the repository as recovered and clean unless the current task shows otherwise.
- Start each task from updated `main`.
- Create a dedicated branch for the task.
- Use a dedicated worktree for that branch when the task may run in parallel with other active work.

## Branch and Worktree Workflow

- Use branch-per-task. Do not stack unrelated work on the same branch.
- Use worktree-per-task when multiple tasks are active at the same time.
- Keep each worktree scoped to its assigned task so diffs stay reviewable and merge conflicts stay local.
- When running Playwright or simulation lanes concurrently across worktrees, isolate both ports (`E2E_PORT` / `E2E_SYNC_PORT`) and artifact directories (`E2E_REPORT_DIR` / `E2E_OUTPUT_DIR`) so parallel runs do not clobber reports or traces:
  - Windows `pwsh`: `npx cross-env E2E_PORT=8091 E2E_REPORT_DIR=.cursor/playwright-output/r1 E2E_OUTPUT_DIR=.cursor/playwright-output/f1 npm run e2e:journeys:p0` (or `$env:E2E_PORT='8091'; npm run ...`), `npx cross-env E2E_SYNC_PORT=8092 E2E_REPORT_DIR=.cursor/playwright-output/r-sync E2E_OUTPUT_DIR=.cursor/playwright-output/f-sync npm run e2e:sync`, `npm run qa:simulation -- --port 8093`
  - POSIX bash/zsh: `E2E_PORT=8091 E2E_REPORT_DIR=.cursor/playwright-output/r1 E2E_OUTPUT_DIR=.cursor/playwright-output/f1 npm run e2e:journeys:p0`, `E2E_SYNC_PORT=8092 E2E_REPORT_DIR=.cursor/playwright-output/r-sync E2E_OUTPUT_DIR=.cursor/playwright-output/f-sync npm run e2e:sync`, `npm run qa:simulation -- --port 8093`
- If a task needs changes already in progress elsewhere, finish or merge that earlier task before starting the dependent task's wave.

## Server Lifecycle Rule

- `npm run web` / `npm run web:dev` is a **persistent Metro server**. Never await it as a validation gate; it does not exit on its own.
- Finite web validation only: `npm run build:e2e` (the hermetic export), Playwright (server owned by `scripts/serve-e2e.js`), or `npm run web:verify` (build → owned server → bounded probe → guaranteed cleanup → port release).
- Never feed a Playwright lane a `dist/` made by plain `build:web`: that export inlines local `.env` Supabase credentials.
- Before finishing a task/campaign, run `npm run web:hygiene`; free only exact campaign-owned PIDs, and never use `taskkill /IM node.exe` / `killall node`.

## Wave-Based Execution

- Organize concurrent work into waves.
- A wave may contain multiple tasks only when they are parallel-safe.
- Start the next wave only after the current wave is complete and its results are understood.
- If any task in a wave changes shared assumptions, re-evaluate the remaining queued work before starting the next wave.

## Parallel-Safe vs Overlapping

- Parallel-safe tasks touch different files or clearly isolated docs/modules and do not depend on each other's output.
- Overlapping tasks touch the same files, the same logical contract, or any shared context where one task can invalidate the other's assumptions.
- Shared file ownership is enough to treat tasks as overlapping, even when the intended edits look small.
- When unsure, serialize the tasks into separate waves.

## Task Routing

- **UI / feature tasks:** Read the live V2 screen under `reboot/screens/*.tsx` (or `features/settings/SettingsScreen.tsx` for Settings) and `reboot/store/useRebootData.ts`, then the matching `features/*/*.domain.ts` and `features/*/*.data.ts`. **Do not edit non-Settings `features/*/*Screen.tsx`** — those are unmounted legacy code.
- **Data / DB / sync tasks:** Read target `features/*/*.data.ts`, `core/db/client.ts`, `core/db/types.ts`, relevant `core/sync/` / `core/backup/` / `core/portable/` files, and `lib/id.ts` + `lib/time.ts`. Follow `docs/PROJECT_STRUCTURE_MAP.md` §8 when adding a new backed-up entity table.

## Working Rules

- Read full touched files before editing.
- Prefer the smallest correct change.
- Preserve layer boundaries (`reboot/` & `*Screen.tsx` never import `getDatabase`/`expo-sqlite`; `*.domain.ts` is pure).
- Preserve sync, soft-delete, ID, date, and append-only migration invariants.
- If docs conflict with current code, trust code and call out the conflict.

## Validation Policy

- Always start with `npm run qa:fast` (typecheck + cached `lint` + unit tests + `qa:impact:validate` + 5 parity/release guards; use `npm run lint:nocache` for a cold ESLint check) and inspect `npm run qa:affected`.
- For business logic or persistence changes: targeted `npx vitest run --project unit ...` and `npm run qa:integration` (real `better-sqlite3`).
- For web/UI changes: apply the [design review checklist](ui-ux/design-constitution.md#review-with-evidence); `npm run build:e2e`; run impacted Playwright specs (or `npm run qa:journeys`); run full `npm run e2e` (`chromium` + `journeys` + `pwa` + `visual`) when web infra or cross-cutting UI behavior changed.
- If the worktree is fresh and tools are missing (for example `tsc` not found), run `npm ci` first, then rerun validation.

## Validation Toolbox

- **Openspec platform:** `openspec/` (specs + changes + `config.yaml`) drives spec-first change management through `opsx-*` prompts (`.github/prompts/opsx-*.prompt.md`).
- **Simulation scripts:** `npm run sim:validate`, `npm run qa:simulation` (or `npm run sim:run -- <args>` with `--mode deterministic|seeded`), and `npm run sim:repro:capture` / `npm run sim:repro:replay`. See `simulation/README.md`.
- **Sync lane:** `npm run build:sync` + `npm run e2e:sync` runs `journeys-sync` against dummy-Supabase `dist-sync/` on `:8082` (nightly report-only).

## Reporting Expectations

For each task, report:

- root cause
- touched files
- commands run
- pass/fail results
- skipped checks and why
- remaining risks or assumptions

## Scope Notes

This file is Codex-facing only. It does not replace or modify Cursor workflows. Keep it short and link to canonical docs instead of copying large rule blocks.
