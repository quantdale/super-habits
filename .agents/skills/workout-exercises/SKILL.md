---
name: workout-exercises
description: Add or change a 3D exercise demo in the Workout library, or replace the mannequin that performs them. Use when touching reboot/workout, exercise animations, gym equipment models, or the mannequin, or when a demo shows equipment or limbs passing through the body.
---

# Workout exercise demos

Hand-written motion plays on one mannequin, and the two never touch: an exercise only describes a pose, and the mannequin only draws the skeleton solved from it. Nothing here needs checking exercise by exercise: a command measures every body part against every piece of equipment through the whole rep, and another command fixes what it finds.

```bash
npm run exercises:check                  # list overlaps in all exercises (about 5 seconds)
npm run exercises:fix                    # fix the ones that fail, save, list what is left
npm run exercises:fix -- leg_press dips  # redo only these animIds from scratch
```

## Add or change an exercise

1. Add the catalog entry in `reboot/workout/catalog/` and its animation in `reboot/workout/studio3d/animations/`. An animation places the pelvis, chest, head, hands and feet for a point in the rep and shows its equipment; the figure solves elbows and knees.
2. Run `npm run exercises:fix`. After changing an existing animation, name its animId so its old fit is recalculated.
3. If something is left, the line says which part, how deep, when in the rep and where. Fix the cause (see below), then run step 2 again.
4. Run `npm test`. It fails on any overlap, on joints that jump, and on feet under the floor.
5. Open the changed exercise in the browser and look at it once. The checks measure overlap, not whether the exercise is performed correctly. Look at the full range, straight elbows and knees at lockout, equipment touching the right place, and `phaseLabels` naming what the figure does at that moment.

Helpers in `poseHelpers.ts` that keep form right: `aimArm` and `aimLeg` place a limb by direction (use one direction twice for a truly straight limb), `keyframes` times a move with several steps, `swingPhase` labels a side-to-side move, and `RigPose.knucklesL/R` bends the wrist.

In most lifts `depth` is 0 at the start of the loop, so a move written as `1 - depth` starts at its peak and its first label names the way back.

Changing shared equipment or the figure can affect many exercises. Run `npm run exercises:check` afterwards.

## Replace the mannequin

The figure is chosen on one line, in `studio3d/mannequin/index.ts`, for every exercise there is. Never edit an exercise to suit a model.

1. Add a file next to `lowPolyMannequin.ts` that returns a `Mannequin` (`mannequinModel.ts`): `root`, `applyRig`, `setActiveMuscles` and `solids`. Building is synchronous, so ship geometry in the bundle.
2. In `applyRig`, place the body from the `SolvedRig` it receives. Joints, limb directions, gaze, hands and feet are already worked out; do not solve them again.
3. Fit the body to `RIG_DIMS` and `FOOT_DIMS` in `rigTypes.ts`. Exercises and machines are built around those lengths.
4. Give `solids` a convex shape for every body part, as thick as the visible body. The overlap check only sees these. If the visible body is one bending skin, add hidden shapes; `buildLowPolyMannequin()` with `root.visible = false` is a ready set to start from. Mark hair and loose cloth with `mesh.userData.loose = true`.
5. Point `buildMannequin` in `index.ts` at it.
6. Run `npm run exercises:fix`. A thicker body may touch equipment the old one cleared, and this adjusts those exercises.
7. Run `npm test` and `npm run lint`. `mannequin-model.test.ts` checks the new model, and lint stops movements and models from importing each other.
8. Open a press, a squat, a pull-up, a push-up and an arms-overhead exercise in the browser.

To change only colours or thickness of the current figure, edit `COLORS` or `BODY_PARTS` in `lowPolyMannequin.ts`, then do steps 6 to 8. To offer more than one figure, choose between them in `index.ts`.

## Reading a result

`shinR <- barbell 124x3x3cm: 3.9 cm (limit 1.8) at cycle 0.63, point -0.17, 0.41, 0.15`

The barbell part that is 124 cm wide goes 3.9 cm into the right shin, 63% of the way through the rep. Limits are in `tests/harness/exerciseClipping.ts`: steel 1.8 cm, padding 3.2 cm, shoes 1.2 cm, limb on limb 3.5 cm. Do not raise a limit to pass one exercise.

## When the automatic fix is not enough

It only adds one small constant shift per body part, and it refuses to change how far knees and elbows bend, so the exercise stays the same. These need a real change:

- **The path is wrong**, such as a bar travelling through the face or a foot through a box corner. Change the path in the animation.
- **The equipment is in the way**, such as a beam where the legs swing. Move that part in `equipment.ts`, `equipmentMachines.ts` or `equipmentProps.ts`.
- **The figure does not fit the machine**, such as a lever that turns 12 cm behind the knee. Thigh is 0.42 m and shin 0.41 m plus 0.058 m to the sole (`RIG_DIMS` in `rigTypes.ts`); line the pivot up with the joint.
- **A handle, rope or kettlebell cuts the forearm.** `settleEquipment.ts` turns these for every exercise at once.

## Files

- `studio3d/animations/`: the motion of each exercise, as a `RigPose`.
- `studio3d/rigTypes.ts`: skeleton sizes, `RigPose` and `SolvedRig`.
- `studio3d/rigSolver.ts`: turns a `RigPose` into a `SolvedRig`. Shared by all models.
- `studio3d/mannequin/`: the model and the line that picks it.
- `studio3d/exerciseFits.ts`: the saved shifts. Generated; do not edit by hand.
- `studio3d/exerciseFit.ts`: applies them, moving a held weight with its hand.
- `tests/harness/exerciseClipping.ts`, `tests/harness/exerciseFitting.ts`: the measuring and the search.

Hands are not measured against equipment, because gripping is contact. Nothing here checks that a foot rests on its surface rather than hovering, or that a movement runs forward rather than backward; that is what step 5 is for.
