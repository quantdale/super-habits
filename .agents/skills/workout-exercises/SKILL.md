---
name: workout-exercises
description: Add or change a 3D exercise demo in the Workout library. Use when touching reboot/workout, exercise animations, gym equipment models, or the mannequin, or when a demo shows equipment or limbs passing through the body.
---

# Workout exercise demos

One low-poly figure and hand-written motion play every exercise. Nothing here needs checking exercise by exercise: a command measures every body part against every piece of equipment through the whole rep, and another command fixes what it finds.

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
5. Open the changed exercise in the browser and look at it once. The checks measure overlap, not whether the exercise is performed correctly.

Changing shared equipment or the figure can affect many exercises. Run `npm run exercises:check` afterwards.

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

- `studio3d/exerciseFits.ts`: the saved shifts. Generated; do not edit by hand.
- `studio3d/exerciseFit.ts`: applies them, moving a held weight with its hand.
- `tests/harness/exerciseClipping.ts`, `tests/harness/exerciseFitting.ts`: the measuring and the search.

Hands are not measured against equipment, because gripping is contact. Nothing here checks that a foot rests on its surface rather than hovering, or that a movement runs forward rather than backward; that is what step 5 is for.
