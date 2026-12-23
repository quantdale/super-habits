# Codex Workflow for SuperHabits

## Purpose

This is a lightweight Codex runbook for day-to-day execution. It does not replace the canonical repo docs; it points to them.

## Canonical Read Order

Read these first, in order:

1. `AGENTS.md`
2. `docs/PROJECT_STRUCTURE_MAP.md`
3. [Design constitution](ui-ux/design-constitution.md) (for UI implementation and review)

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
- If a task needs changes already in progress elsewhere, finish or merge that earlier task before starting the dependent task's wave.

## Server Lifecycle Rule

- `npm run web` / `npm run web:dev` is a **persistent Metro server**. Never await it as a validation gate; it does not exit on its own.
- Finite web validation only: `npm run build:web`.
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

- Always run `npm run typecheck`, `npm run lint:nocache`, `npm run validate:themes`, and `npm run build:web`.
- For schema changes: also run `npm run supabase:schema:validate`.
- For web/UI changes: apply the [design review checklist](ui-ux/design-constitution.md#review-with-evidence) and verify `npm run build:web`.
- If the worktree is fresh and tools are missing (for example `tsc` not found), run `npm ci` first, then rerun validation.

## Validation Toolbox

- **Openspec platform:** `openspec/` (specs + changes + `config.yaml`) drives spec-first change management through `opsx-*` prompts (`.github/prompts/opsx-*.prompt.md`).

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
