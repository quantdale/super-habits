# 10 — Execution protocol for subsequent agents

This is the operating procedure for any agent (or human) implementing the
roadmap in [`07-completion-roadmap.md`](07-completion-roadmap.md). It
supplements, and never overrides, the hard rules in
[`docs/HANDOFF.md`](../../HANDOFF.md) and `AGENTS.md`.

## 1. Reading order (first session)

1. [`docs/HANDOFF.md`](../../HANDOFF.md) — owner decisions, hard rules, hosting.
2. [`README.md`](README.md) in this folder — verdict, top risks, where to start.
3. [`07-completion-roadmap.md`](07-completion-roadmap.md) — phases, work packages (WPs), status table.
4. The finding entries in [`03-findings-register.md`](03-findings-register.md) that your WP references.
5. `CLAUDE.md` and `AGENTS.md`. **Known drift:** they are wrong in the places
   listed in [`02-handoff-validation.md`](02-handoff-validation.md) §3 (for example,
   `CLAUDE.md` gives schema version 25 when the code is at 27). Where they
   disagree with the code, the code wins. WP-00 fixes them.

Skip the rest unless your WP needs it.

## 2. Before touching a WP

1. `git fetch origin && git status --short && git log --oneline -1 origin/main`.
   The audit baseline is `6b85786b`. If `origin/main` has moved, run
   `git log --oneline 6b85786b..origin/main` and check whether any commit
   already addressed your WP or changed the files it names.
2. Re-verify the finding against current code. Open every `path:line` the
   finding cites. If the code no longer matches, mark the WP `BLOCKED: stale
finding` in the status table and re-derive it; do not implement against a
   stale description.
3. Check the WP's **Prerequisites** and **Owner decision** fields. If an owner
   decision is required and not recorded in `docs/HANDOFF.md`, stop and ask.
   Do not infer approval from this audit.
4. Work on a branch from latest `origin/main`, one WP per PR unless the WP says
   "implement together with".
5. Use a worktree under `D:\Documents\tryPython\_AgentWorktrees\superhabits\<branch-slug>`
   created with Windows git, if you need isolation from the owner's checkout.
   Never touch the owner's existing worktrees, the existing stash, PR #194, or
   branch/tag `audit/pre-recovery-f242787`.

## 3. Toolchain

- Use Node 22.x per `.nvmrc` (22.23.2) and npm 10.x. Node 24 / npm 11 are
  outside the `engines` range. The audit host had Node 24 as default. A
  verified portable Node 22.23.2 exists at
  `D:/Documents/tryPython/_AgentArtifacts/superhabits/sessions/20261114-pi-repository-remediation/toolchain/node-v22.23.2-win-x64/`;
  prepend it to `PATH` for the session.
- Hermetic web build only for tests: `unset EXPO_PUBLIC_SUPABASE_URL
EXPO_PUBLIC_SUPABASE_ANON_KEY && npm run build:e2e`. Never feed
  `npm run build:web` output to tests; it inlines local `.env` values.
- Never `await` `npm run web` (persistent Metro). Finish with
  `npm run web:hygiene` and confirm ports 8081/8082 are free.

## 4. Task lifecycle

Each WP row in the roadmap status table carries exactly one state:

| State                  | Meaning                                                                              | Who sets it                      |
| ---------------------- | ------------------------------------------------------------------------------------ | -------------------------------- |
| `PENDING`              | Not started.                                                                         | Audit                            |
| `IN PROGRESS`          | An agent owns it. Add branch name + date.                                            | Implementer                      |
| `IMPLEMENTED`          | Code written, local gates pass.                                                      | Implementer                      |
| `VERIFICATION PENDING` | PR open; waiting on CI and/or runtime evidence.                                      | Implementer                      |
| `VERIFIED`             | Every acceptance criterion has evidence (CI run ID, test name, screenshot path).     | Implementer, checked by reviewer |
| `COMPLETED`            | Merged to `main`, `main` CI green on the merge (or a later) commit, evidence linked. | Implementer after merge          |
| `BLOCKED`              | Cannot proceed. State the blocker and who can lift it.                               | Anyone                           |
| `DEFERRED`             | Consciously postponed, with reason and owner/date.                                   | Owner only                       |

A WP is never `COMPLETED` because code was written. All of its acceptance
criteria must have recorded evidence. "Tests pass" alone is not evidence for a
user-visible change. User-visible changes need a runtime check on the web
export, and on Android when the WP touches native behaviour (global rule:
compilation ≠ verification).

## 5. Gates per change

Pick the cheapest sufficient set with `npm run qa:affected`, then always:

```bash
npm run typecheck
npm run lint                       # zero warnings
TZ=Asia/Manila npm test            # unit + integration
npm run qa:fast                    # guards (journey labels, quarantine register, release facts, …)
```

Add, per the WP's "Required tests" field:

- `npm run build:e2e && npx playwright test <spec>` for web-visible changes;
- `npm run qa:timezones` for any date-key or day-window logic;
- `npm run qa:native:android` (booted API-36 target) for native-visible changes;
- `npm run openspec:validate` if you touched `openspec/`.

Do not weaken tests, raise timeouts blindly, add retries, or adopt a visual
golden that did not come from a reviewed CI artifact.

## 6. Recording progress

- Update the WP row in `07-completion-roadmap.md` §Status in the same PR as the
  change. Include PR number, merge SHA and evidence links.
- If a finding turns out to be wrong, edit its register entry: set
  `Status: REJECTED` with the evidence. Do not delete it.
- New problems found while implementing get a new ID in the register
  (next free number in the right area) and, if actionable, a WP or an
  explicit deferral.
- Keep `docs/testing/known-gaps.md` the single register for test gaps and
  quarantines (its parity script enforces this).

## 7. When to stop and ask the owner

- Anything in the roadmap marked **OWNER**.
- Any change to backup/restore semantics, the portable file format, data
  retention or deletion behaviour, or the privacy policy.
- Anything that would contact the paused Supabase project, change Vercel
  project settings, or alter release/signing configuration.
- Any change that alters a previously agreed behaviour (for example, Pomodoro
  resume after reload, UTC backup filenames).

## 8. Ending a session mid-WP

1. Push your branch (never `main`, never force).
2. Set the WP state honestly (`IN PROGRESS` with "next action: …").
3. Append a dated entry to the WP row: what is done, what was verified, exact
   next step, open questions.
4. If the session produced evidence, store it under
   `D:\Documents\tryPython\_AgentArtifacts\superhabits\sessions\<yyyymmdd>-<agent>-<slug>\`
   and link it.
5. Confirm `git log --branches --not --remotes` is empty (or report what is
   unpushed).
