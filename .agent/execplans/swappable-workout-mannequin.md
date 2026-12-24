# Swappable workout mannequin

Plan-Version: 2
Status: COMPLETED

## Purpose / User Outcome

A future agent can replace the workout mannequin by adding one model file and changing one line, and every exercise uses it, whether the library has 256 exercises or more than 1,000. Movement stays exactly as it is today.

## Context

`mannequin.ts` held both the skeleton maths that exercises rely on and the visible body, so a new body meant copying the solver. The overlap check also measured whatever meshes the figure happened to have. The owner paused the redesign on 2026-12-24 and asked for the existing figure in a form that is ready to hand over.

## Scope

`reboot/workout/studio3d/`, the overlap check in `tests/harness/`, workout unit tests, import rules in `eslint.config.mjs`, and the docs that describe them.

## Non-Goals

A new look, male and female versions, native rendering, and any change to how an exercise moves.

## Current Checkpoint

- Current milestone: Complete.
- Completed: Split into rigSolver, rigMath and mannequin/; model contract and tests; import rules; trial swap; docs; full checks; browser look.
- In progress: None.
- Important modified files: reboot/workout/studio3d/, tests/harness/exerciseClipping.ts, tests/unit/mannequin-model.test.ts, eslint.config.mjs.
- Last successful validation: See Validation Ledger.
- Current failures: None.
- Relevant quarantines: None.
- Blockers: None.
- Exact next action: None — task complete.
- Remaining definition of done: None.

## Progress

- [x] Separate the skeleton solver from the visible body.
- [x] Define what a model must provide and test whichever model is active.
- [x] Stop movements and models from importing each other.
- [x] Prove the swap with a very different model.
- [x] Update the skill, handoff and structure map.
- [x] Full checks and browser look.

## Surprises & Discoveries

- Nothing needed reverting: the redesign was only ever previewed outside the repo.
- The trial model stuck out 9 cm past its hidden solids with the arms overhead. The overlap check would have missed that, so the model test now measures it.

## Decision Log

- One `buildMannequin` line instead of a registry of models. There is one figure today; a choice between figures can be made in the same place later.
- A model receives a `SolvedRig`, not a `RigPose`, so every model bends and grips the same way.
- `solids` is separate from the visible meshes, because a skinned body cannot be measured as convex parts.

## Validation Ledger

- 2026-12-24: Every body part, equipment piece and muscle colour compared before and after, 256 exercises at 24 points each: PASS, identical to a thousandth of a millimetre.
- 2026-12-24: Trial swap of the polished athlete (male and female) by changing one line: PASS for typecheck, movement tests and `npm run exercises:check`; the model test correctly reported its bulging top. Removed afterwards.
- 2026-12-24: Import rules tried with three deliberate mistakes: PASS, all three reported.
- 2026-12-24: `npm run typecheck`, `npm run lint:nocache`, `npm test`, `npm run test:smoke`, `npm run exercises:check` and `npm run build:web`: PASS locally. The built app showed the unchanged figure in the browser.
- 2026-12-24: The overlap check run on the library four times over (1,024 exercises): PASS in 19 seconds in one process.

## Changed Files / Areas

- `reboot/workout/studio3d/rigSolver.ts`, `rigMath.ts`, `rigTypes.ts`: the skeleton.
- `reboot/workout/studio3d/mannequin/`: the contract, the current model and the line that picks it.
- `tests/unit/mannequin-model.test.ts`, `tests/harness/exerciseClipping.ts`: checks for any model.
- `scripts/exercises.mjs`: shorter worker command lines, for larger libraries.

## Recovery / Resume Instructions

Read AGENTS.md, this plan and `.agents/skills/workout-exercises/SKILL.md`, then `git status`.

## Outcomes & Retrospective

The existing figure and its movement are unchanged. A new model now needs one file and one changed line. The redesign is paused; `docs/HANDOFF.md` says where the last draft is.
