# ExecPlan: Campaign 2 — Expressive simplicity

Plan-Version: 2
Status: COMPLETED

## Purpose / User Outcome

Open Today and act on both kinds of daily work without scrolling, find the rest without guessing, and focus on the intended task. Retain expressive worlds, not a dashboard of competing artwork. Owner approved implementation and review on a remote branch only.

## Context

`campaign/expressive-simplicity` starts at `origin/main` d7ed041c653837dd4a7a689a1e9dd5f570ec53d4 in `D:/Documents/tryPython/_AgentWorktrees/superhabits/campaign-2`. Use Git Bash `export PATH="$HOME/AppData/Local/tools/node-v22.23.2-win-x64:$PATH"`. Evidence root `D:/Documents/tryPython/_AgentArtifacts/superhabits/sessions/20261222-pi-campaign2/` (E). This plan belongs to the orchestrator. Sibling OpenSpec proposal/design/tasks/deltas specify behavior. Use mounted reboot shell, stores, screens, Pop Settings modal and existing domain/data layers. Preserve offline, privacy, local date, accessibility, rewards, history, navigation and platform contracts.

## Scope

Shared hierarchy and constitution; shell, Today, Habits, Tasks, Focus, Nutrition, Passport, Settings and only the accessible assistant. Evidence-led simplification, regression coverage, independent review, corrections and branch handoff. At 390×844 a whole habit and task on Today, two whole rows per respective list, timer actions above dock. Include empty / one-section / partial / busy / long / complete, active and paused, errors, themes and adaptive layouts. Verify direct and generic Focus, reselect, recovery, attribution, boundaries and exactly-once finish.

## Non-Goals

No Workout-specific changes, animation research, references, assets removal, paid AI, owner profiles, production writes, cloud enablement, schema changes, feature expansion, destructive cleanup, main integration or deployment. Only disposable local profiles. No blind screenshot updates or weakened assertions.

## Current Checkpoint

- Current milestone: complete; waiting for owner review.
- Completed: every in-scope surface, four independent reviews, three independent verifications, corrective rounds, final QA, comparison page and report.
- In progress: None.
- Important modified files: see `implementation-report.md` and `git diff d7ed041c...campaign/expressive-simplicity`.
- Last successful validation: see section 9 of `implementation-report.md`.
- Current failures: GitHub CI stops at its dependency audit (`plist`, GHSA-rwwr-mcmf-whxp), which `main` shares.
- Relevant quarantines: Workout overhaul remains parked.
- Blockers: None.
- Condition required to unblock: None.
- Exact resume action after unblock: None.
- Exact next action: None.
- Remaining definition of done: None in this campaign. Merge and deployment belong to the owner.

## Progress

- [x] Isolate branch and identify mounted product and references.
- [x] Establish reproducible baseline, constraints and OpenSpec acceptance scenarios.
- [x] Serial shared foundation, constitution, shell and integration contract.
- [x] Today, lists, Focus, Nutrition, Passport and Settings/assistant changes and regression tests in isolated lanes.
- [x] Integrate by commit, exercise real flows and visual matrix; independent product, accessibility and engineering review.
- [x] Resolve material findings, repeat independent verification and final QA.
- [x] Report and visual comparison, validate plan, non-main push and verify remote.

## Surprises & Discoveries

- Campaign 1 attachment absent in checkout, adjacent artifacts, Downloads or exposed inputs. Use brief as hypotheses, not baseline metrics. Refero individual references unavailable; design scout reviewed Things, Reminders, Todoist and Headspace.
- 390×844 Demo Day action tops 809/1340px with zero whole rows across three daily screens. Focus pins first task, reverts changes until unpin, shows 4/8, Start goes Ready, dock covers controls. Paused +5 resets elapsed. E/before contains capture.cjs and focus.cjs. Low spare RAM: stagger heavy gates.
- Live Habits build monuments; Tasks grow species, contrary to parts of handoff. Legacy timer specs conflict with mounted manual finish and overshoot. Check for paused duration reset, lost session on reload and stale launch link.

## Decision Log

- 2026-12-22 — Direct actions outrank scenery. Integrate compact artwork, reveal detailed progression on demand, preserve ≥980px two-column/rail utility and labeled mobile navigation. Separate checklist from activity scores.
- 2026-12-22 — Explicit in-session change preserves elapsed/status and credits the one session to the latest explicit selection; navigation or competing launches never replace active work. Preserve manual finish and overshoot.
- 2026-12-22 — Secondary lane additionally owns only WaterVesselWidget in TactileKit, its sole Nutrition consumer. Normalize meal language rather than inherit inconsistent selectors; update shared selectors by behavioral intent during integration.
- 2026-12-22 — One writer per tree. Baseline QA writes only generated export and external evidence. Plan and integration serialized. Preserve tested V2 semantics over retired surfaces; require verified behavior before updating expectations.
- 2026-12-22 — One celebration rule (`reboot/screens/useDayFinish.tsx`) for Today, Habits and Tasks: a full screen at most once a day, when nothing due is left. Replaces the full screen at 75% of habits.
- 2026-12-22 — The offline notice takes its own strip in the shell instead of floating over navigation.

## Validation Ledger

- 2026-12-22 — Setup worker: fetched main, branch equality, `npm run dev:doctor`, SQLite, Chromium and `npm run web:hygiene` — PASS. Default Node unsupported; use pinned tools. Deno absent.
- 2026-12-22 — Baseline `npm run qa:fast` PASS 3,632; `npm run build:e2e` PASS, disposable Chromium network fonts blocked, 266 shot/geometry pairs. OpenSpec strict 102, plan validation and 37 targeted PASS after two timeout reruns. Four dependency installs, doctor and SQLite PASS.
- 2026-12-22 — `agent:resume`, status, diff and `qa:impact` confirm partial changes and broad + native gates required. Foundation typecheck PASS, lint FAIL (above), worker interrupted by provider limit. Focus specialist recommends single provider, transition-persisted local intent isolated from legacy timer, stable ID atomic finish and no timestamp dedupe.
- 2026-12-22 — Resumed worker c7b190dd: foundation passed 3633 unit, 27 browser, 266 contrast checks. 24 pairs E/foundation/render. 390×844: 53px header, in-flow dock, 729px unobstructed viewport. Existing Focus callbacks retained (generic Today passes no task; explicit Tasks passes task); provider will own intent.
- 2026-12-22 — Final results, with commits, are in section 9 of `implementation-report.md`. Not run: native devices, Maestro, screen readers, Safari.
- Required matrix: 360×740, 390×844, 430×932, tablet, 1366×768, 1440×900, large desktop, light/dark. Capture geometry, occlusion and screenshots on identical data, test focus, keyboard, accessibility, motion, load/error behavior and performance. Follow docs/testing/autonomous-qa.md, qa/impact-map.json; record failed, skipped and environmental results separately.

## Changed Files / Areas

- `openspec/changes/expressive-simplicity/` — governance, behavior and recovery.
- Foundation 2e5a9a11: AGENTS.md, docs/codex-workflow.md, docs/ui-ux/design-constitution.md, core/providers/NavigationProvider.tsx and navigationContext.ts, reboot/shell/, reboot/components/TactileKit.tsx and V2ModalDialog.tsx, reboot/soundAndBurst.tsx, reboot/theme.ts, global.css, e2e/ and tests/rebootShellA11yAndBoundary.test.ts.

## Recovery / Resume Instructions

1. In campaign tree read AGENTS.md, docs/codex-workflow.md, .agent/PLANS.md, this plan and OpenSpec siblings. Use pinned PATH above.
2. Run `git status --short`, `git diff --stat`, `git diff --name-only`, `git worktree list`, inspect lane HEADs and E. Run `npm run agent:resume -- --plan openspec/changes/expressive-simplicity/execplan.md` and reconcile Git before changes.
3. Run `npm run qa:affected` when applicable with isolated outputs and ports. Follow Exact next action, checkpoint before delegation and after evidence. Validate via `npm run agent:plan:validate -- --plan openspec/changes/expressive-simplicity/execplan.md`.

## Outcomes & Retrospective

- Status: Complete on the remote branch, not merged or deployed. Daily work leads every list, Focus keeps its intent and time, and supporting screens are shorter. The first two of three independent verifications found faults that the authors and suites had missed, mostly between the standard widths and across studios; later campaigns should budget for both.
