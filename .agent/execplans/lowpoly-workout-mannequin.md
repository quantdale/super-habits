# Low-poly workout mannequin

Plan-Version: 2
Status: COMPLETED

## Purpose / User Outcome

Someone who forgets an exercise can open its demo in the browser, understand the movement and copy it. The figure stays geometric and simple to maintain; realism is not a goal.

## Context

The V2 demos used a skinned human model with motion extracted from videos. Limbs passed through each other, movement was inconsistent, and the model, packs and pipeline were hard to change. Hand-written motion for all 256 exercises already existed as V1.

## Scope

`reboot/workout/` (figure, motion, timing, demo stage), the removed V2 assets and tools, one unit test, and the docs that described them.

## Non-Goals

Android or iOS rendering, database, sync, other studios, and any change to protected Git refs or offline reference videos.

## Current Checkpoint

- Current milestone: Merged to main as 90304002 and accepted by the owner.
- Completed: V2 removal, low-poly figure, tempo-based reps, review of all 256 exercises, fixes, unit test, docs.
- In progress: None.
- Important modified files: reboot/workout/studio3d/, reboot/workout/ExerciseDemoStage.tsx, tests/unit/exercise-demos.test.ts, docs/.
- Last successful validation: See Validation Ledger, 2026-12-24.
- Current failures: None known.
- Relevant quarantines: None.
- Blockers: None.
- Exact next action: None. Overlap checking continues in `.agents/skills/workout-exercises/SKILL.md`.
- Remaining definition of done: None.

## Progress

- [x] Remove the skinned model, motion packs, Compare mode and offline pipeline.
- [x] Build the faceted figure with muscles coloured per segment.
- [x] Make reps follow the tempo label.
- [x] Review all 256 exercises in four views, fix the worst, then review again.
- [x] Add the exercise demo unit test and update docs.
- [x] Owner acceptance.

## Surprises & Discoveries

- Most presses and pulls stopped short of straight arms because the arm bones were about 5% too long for the poses. Shorter bones and a small shoulder slide fixed them together.
- Several multi-stage movements jumped because one stage ended where the next did not begin.
- The Turkish get-up's supporting hand could not reach the floor until the torso leaned toward it.

## Decision Log

- Keep one figure and one motion source. Two renderers doubled the work and hid which one was wrong.
- Keep `docs/workout-studio/verification-ledger-256.md`; its reference links still describe the hand-written motion.

## Validation Ledger

- 2026-12-24: `npm run typecheck`, `npm run lint:nocache`, `npm test` and `npm run build:web` passed locally, and GitHub Actions passed on main at 90304002. The production site showed the new figure in the browser.

## Changed Files / Areas

`reboot/workout/studio3d/`, `reboot/workout/ExerciseDemoStage.tsx`, `reboot/workout/exerciseTypes.ts`, `reboot/workout/catalog/`, `public/sw.js`, `scripts/pwa-shell-revision.mjs`, `tests/unit/exercise-demos.test.ts`, docs. Removed: `public/studio3d/`, `tools/motion-pipeline/`.

## Recovery / Resume Instructions

Read AGENTS.md and this plan, then `git status` on the branch. To change one movement, edit its function in `reboot/workout/studio3d/animations/` and run `npm test`. The removed V2 files remain in Git history on main at 9e547293.

## Outcomes & Retrospective

Accepted by the owner on 2026-12-24. The owner then found equipment passing through limbs, which eye review had missed, so overlap is now measured and fixed by command instead of by looking.
