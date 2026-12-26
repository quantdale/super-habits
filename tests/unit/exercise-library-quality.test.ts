import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  EXERCISE_LIBRARY,
  filterExerciseLibrary,
  findExerciseDemoByName,
  getExerciseDemoById,
} from '@/reboot/workout/exerciseLibrary';
import type { MovementPattern, TrainingStyle } from '@/reboot/workout/exerciseTypes';
import {
  EXERCISE_ANIMATION_REGISTRY,
  evaluateExerciseAnimation,
} from '@/reboot/workout/studio3d/animations';
import { buildStudioEquipment } from '@/reboot/workout/studio3d/equipment';
import { EXERCISE_FITS } from '@/reboot/workout/studio3d/exerciseFits';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';

function normalizeName(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

describe('workout exercise library quality, athleticism & 3D biomechanical fidelity', () => {
  it('maintains unique ids, animIds, canonical names, and zero orphaned fit entries', () => {
    assert.ok(
      EXERCISE_LIBRARY.length >= 4500,
      `expected comprehensive curated library (>= 4500), got ${EXERCISE_LIBRARY.length}`,
    );

    const seenIds = new Set<string>();
    const seenAnimIds = new Set<string>();
    const seenLowerNames = new Set<string>();
    const seenNormalizedNames = new Set<string>();

    for (const exercise of EXERCISE_LIBRARY) {
      assert.ok(!seenIds.has(exercise.id), `duplicate id: ${exercise.id}`);
      seenIds.add(exercise.id);

      assert.ok(!seenAnimIds.has(exercise.animId), `duplicate animId: ${exercise.animId}`);
      seenAnimIds.add(exercise.animId);

      const lower = exercise.name.trim().toLowerCase();
      assert.ok(!seenLowerNames.has(lower), `duplicate name: ${exercise.name}`);
      seenLowerNames.add(lower);

      const normalized = normalizeName(exercise.name);
      assert.ok(
        !seenNormalizedNames.has(normalized),
        `duplicate normalized name: ${exercise.name}`,
      );
      seenNormalizedNames.add(normalized);

      assert.ok(
        Boolean(EXERCISE_ANIMATION_REGISTRY[exercise.animId]),
        `missing animation evaluator for ${exercise.animId}`,
      );
    }

    const orphanedFits = Object.keys(EXERCISE_FITS).filter(
      (animId) => !seenAnimIds.has(animId as never),
    );
    assert.deepEqual(orphanedFits, []);
  });

  it('resolves every exercise cleanly via getExerciseDemoById and findExerciseDemoByName', () => {
    const mismatches: string[] = [];
    for (const exercise of EXERCISE_LIBRARY) {
      if (getExerciseDemoById(exercise.id)?.id !== exercise.id) {
        mismatches.push(`id:${exercise.id}`);
      }
      const byName = findExerciseDemoByName(exercise.name);
      if (!byName || byName.id !== exercise.id) {
        mismatches.push(`name:${exercise.name} -> ${byName?.id ?? 'null'}`);
      }
    }
    assert.deepEqual(mismatches, []);
  });

  it('enforces complete coaching metadata on every exercise', () => {
    const issues: string[] = [];
    for (const exercise of EXERCISE_LIBRARY) {
      if (!exercise.description || exercise.description.trim().length < 15) {
        issues.push(`${exercise.id}: description too short`);
      }
      if (exercise.formCues.length !== 3 || exercise.formCues.some((c) => c.trim().length < 8)) {
        issues.push(`${exercise.id}: invalid formCues`);
      }
      if (!exercise.breathingCue || exercise.breathingCue.trim().length < 8) {
        issues.push(`${exercise.id}: missing breathingCue`);
      }
      if (!exercise.commonMistake || exercise.commonMistake.trim().length < 8) {
        issues.push(`${exercise.id}: missing commonMistake`);
      }
      if (
        exercise.phaseLabels.length !== 4 ||
        exercise.phaseLabels.some((l) => l.trim().length === 0)
      ) {
        issues.push(`${exercise.id}: invalid phaseLabels`);
      }
      if (exercise.primaryMuscles.length === 0) {
        issues.push(`${exercise.id}: empty primaryMuscles`);
      }
    }
    assert.deepEqual(issues, []);
  });

  it('enforces 3D kneeling stance, unilateral articulation, and equipment-prop fidelity', () => {
    const eq = buildStudioEquipment(false);
    const stanceIssues: string[] = [];
    const handSymmetryIssues: string[] = [];
    const footSymmetryIssues: string[] = [];
    const strayBodyweightPropIssues: string[] = [];
    const missingPropIssues: string[] = [];

    for (const exercise of EXERCISE_LIBRARY) {
      let minPelvisY = Infinity;
      let mirroredHands = true;
      let mirroredFeet = true;

      for (const cycle of [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875]) {
        const { pose } = evaluateExerciseAnimation(exercise, 0, eq, cycle);
        solveRig(pose);
        minPelvisY = Math.min(minPelvisY, pose.pelvis.y);

        if (
          Math.hypot(
            pose.handL.x + pose.handR.x,
            pose.handL.y - pose.handR.y,
            pose.handL.z - pose.handR.z,
          ) > 0.04
        ) {
          mirroredHands = false;
        }
        if (
          Math.hypot(
            pose.footL.x + pose.footR.x,
            pose.footL.y - pose.footR.y,
            pose.footL.z - pose.footR.z,
          ) > 0.04
        ) {
          mirroredFeet = false;
        }
        // A planted wide stance (side-to-side lunge) works one leg by moving the hips over it.
        if (Math.abs(pose.pelvis.x) > 0.12) mirroredFeet = false;
      }

      const name = exercise.name;
      if (/\b(tall[- ]kneeling|half[- ]kneeling)\b/i.test(name) && minPelvisY > 0.78) {
        stanceIssues.push(`${exercise.id} (${name}): pelvisY=${minPelvisY.toFixed(2)}`);
      }

      if (
        /\b(single[- ]arm|one[- ]arm|alternating|seesaw)\b/i.test(name) &&
        !/\b(step[- ]up|lunge|march|leg|knee|heel|toe|foot|bound|skip|hop|kick|squat)\b/i.test(
          name,
        ) &&
        mirroredHands
      ) {
        handSymmetryIssues.push(`${exercise.id} (${name})`);
      }

      if (
        /\b(single[- ]leg|pistol|shrimp|bulgarian|split[- ]squat|lateral lunge|side lunge|curtsy lunge)\b/i.test(
          name,
        ) &&
        !/\b(seated|curl|extension|press|calf)\b/i.test(name) &&
        mirroredFeet
      ) {
        footSymmetryIssues.push(`${exercise.id} (${name})`);
      }

      evaluateExerciseAnimation(exercise, 0, eq, 0.5);
      if (exercise.equipment === 'bodyweight') {
        const unexpected: string[] = [];
        if (eq.barbell.visible) unexpected.push('barbell');
        if (eq.dumbbellL.visible || eq.dumbbellR.visible) unexpected.push('dumbbell');
        if (eq.kettlebell.visible) unexpected.push('kettlebell');
        if (eq.built.parallettes?.root.visible) unexpected.push('parallettes');
        if (eq.built.gymRings?.root.visible) unexpected.push('gymRings');
        if (eq.built.medicineBall?.root.visible) unexpected.push('medicineBall');
        if (eq.built.sandbag?.root.visible) unexpected.push('sandbag');
        if (unexpected.length > 0) {
          strayBodyweightPropIssues.push(`${exercise.id}: [${unexpected.join(', ')}]`);
        }
      }

      const hasPlateVisible = Boolean(eq.built.weightPlate?.root.visible);
      const odd = eq.built.oddProps;
      const hasOdd = (...keys: (keyof NonNullable<typeof odd>)[]) =>
        Boolean(odd?.root.visible && keys.some((k) => odd[k].visible));
      const pressArm = eq.built.pressArmKit?.root.visible ? eq.built.pressArmKit : undefined;
      const hasClubOrMaceVisible = Boolean(
        pressArm &&
        (pressArm.clubL.visible ||
          pressArm.clubR.visible ||
          pressArm.maceL.visible ||
          pressArm.maceR.visible),
      );
      const hasSpecialtyBarVisible = Boolean(
        pressArm && (pressArm.swissBar.visible || pressArm.footballBar.visible),
      );
      if (
        exercise.equipment === 'kettlebell' &&
        !eq.kettlebell.visible &&
        !eq.built.kettlebellR?.root.visible &&
        !hasOdd('pinchBlock', 'canL', 'canR')
      ) {
        missingPropIssues.push(`${exercise.id}: missing kettlebell`);
      }
      if (
        exercise.equipment === 'dumbbells' &&
        !eq.dumbbellL.visible &&
        !eq.dumbbellR.visible &&
        !hasOdd('ammoCan') &&
        !hasClubOrMaceVisible
      ) {
        missingPropIssues.push(`${exercise.id}: missing dumbbells`);
      }
      if (
        exercise.equipment === 'barbell' &&
        !eq.barbell.visible &&
        !eq.built.smithRack?.root.visible &&
        !eq.built.camberedBar?.root.visible &&
        !eq.built.axleBar?.root.visible &&
        !(eq.built.pressKit?.root.visible && eq.built.pressKit.camberBar.visible) &&
        !hasOdd('ssb', 'dropBar', 'yoke', 'axle', 'log', 'bambooBar', 'pinchBlock') &&
        !hasSpecialtyBarVisible &&
        !hasPlateVisible
      ) {
        missingPropIssues.push(`${exercise.id}: missing barbell`);
      }
      if (
        exercise.equipment === 'medicine ball' &&
        !eq.built.medicineBall?.root.visible &&
        !hasOdd('stone')
      ) {
        missingPropIssues.push(`${exercise.id}: missing medicine ball`);
      }
      if (exercise.equipment === 'stability ball' && !eq.built.swissBall?.root.visible) {
        missingPropIssues.push(`${exercise.id}: missing stability ball`);
      }
    }

    assert.deepEqual(stanceIssues, []);
    assert.deepEqual(handSymmetryIssues, []);
    assert.deepEqual(footSymmetryIssues, []);
    assert.deepEqual(strayBodyweightPropIssues, []);
    assert.deepEqual(missingPropIssues, []);
  });

  it('delivers deep racket-sport athleticism, mobility, tendon longevity, and versatile gym coverage', () => {
    const byPattern = new Map<MovementPattern, number>();
    const byStyle = new Map<TrainingStyle, number>();
    let dynamicSpatialCount = 0;

    for (const exercise of EXERCISE_LIBRARY) {
      byPattern.set(exercise.movementPattern, (byPattern.get(exercise.movementPattern) ?? 0) + 1);
      byStyle.set(exercise.trainingStyle, (byStyle.get(exercise.trainingStyle) ?? 0) + 1);
      if (
        exercise.spatialMotion === 'linear' ||
        exercise.spatialMotion === 'lateral' ||
        exercise.spatialMotion === 'multidirectional' ||
        exercise.spatialMotion === 'rotational'
      ) {
        dynamicSpatialCount += 1;
      }
    }

    assert.ok((byStyle.get('Strength') ?? 0) >= 600, 'Strength coverage');
    assert.ok((byStyle.get('Hypertrophy') ?? 0) >= 800, 'Hypertrophy coverage');
    assert.ok((byStyle.get('Calisthenics') ?? 0) >= 350, 'Calisthenics coverage');
    assert.ok((byStyle.get('Power') ?? 0) >= 550, 'Power coverage');
    assert.ok((byStyle.get('Conditioning') ?? 0) >= 400, 'Conditioning coverage');
    assert.ok((byStyle.get('Agility') ?? 0) >= 300, 'Agility coverage');
    assert.ok((byStyle.get('Mobility') ?? 0) >= 850, 'Mobility coverage');
    assert.ok((byStyle.get('Stability') ?? 0) >= 750, 'Stability coverage');
    assert.ok((byStyle.get('Recovery') ?? 0) >= 450, 'Recovery coverage');

    const requiredPatterns: [MovementPattern, number][] = [
      ['Tendon & Isometric', 550],
      ['Rotation', 350],
      ['Single-Leg', 250],
      ['Plyometric', 200],
      ['Agility & Footwork', 180],
      ['Sport Drill', 350],
      ['Mobility', 240],
      ['Static Stretch', 220],
      ['Dynamic Stretch', 140],
      ['Balance & Coordination', 180],
      ['Warm-Up & Recovery', 200],
      ['Locomotion', 130],
      ['Carry', 75],
    ];
    for (const [pattern, minCount] of requiredPatterns) {
      assert.ok(
        (byPattern.get(pattern) ?? 0) >= minCount,
        `expected >= ${minCount} exercises for ${pattern}, got ${byPattern.get(pattern) ?? 0}`,
      );
    }

    assert.ok(
      dynamicSpatialCount >= 1350,
      `expected >= 1350 dynamic spatial exercises, got ${dynamicSpatialCount}`,
    );

    // 1. Pro-Tour Tennis, Pickleball & Athletic Court Performance
    assert.ok(filterExerciseLibrary({ query: 'tennis' }).length >= 220);
    assert.ok(filterExerciseLibrary({ query: 'pickleball' }).length >= 150);
    assert.ok(filterExerciseLibrary({ query: 'nvz' }).length >= 35);
    assert.ok(filterExerciseLibrary({ query: 'split-step' }).length >= 45);
    assert.ok(filterExerciseLibrary({ query: 'deceleration' }).length >= 100);
    assert.ok(filterExerciseLibrary({ query: 'snap-down' }).length >= 18);
    assert.ok(filterExerciseLibrary({ query: 'rotational' }).length >= 170);
    assert.ok(filterExerciseLibrary({ query: 'medicine ball' }).length >= 120);
    assert.ok(filterExerciseLibrary({ query: 'single-leg' }).length >= 400);
    assert.ok(filterExerciseLibrary({ query: 'cossack' }).length >= 20);
    assert.ok(filterExerciseLibrary({ query: 'copenhagen' }).length >= 12);

    // 2. Tendon Strengthening, Joint Health & Injury Prevention
    assert.ok(filterExerciseLibrary({ query: 'tendon' }).length >= 600);
    assert.ok(filterExerciseLibrary({ query: 'tennis elbow' }).length >= 30);
    assert.ok(filterExerciseLibrary({ query: 'tyler twist' }).length >= 7);
    assert.ok(filterExerciseLibrary({ query: 'pronation' }).length >= 24);
    assert.ok(filterExerciseLibrary({ query: 'rotator cuff' }).length >= 100);
    assert.ok(filterExerciseLibrary({ query: 'spanish squat' }).length >= 12);
    assert.ok(filterExerciseLibrary({ query: 'slant board' }).length >= 40);
    assert.ok(filterExerciseLibrary({ query: 'soleus' }).length >= 32);
    assert.ok(filterExerciseLibrary({ query: 'achilles' }).length >= 50);
    assert.ok(filterExerciseLibrary({ query: 'rathleff' }).length >= 5);

    // 3. Functional Mobility, Active Flexibility & Fascial Elasticity
    assert.ok(filterExerciseLibrary({ query: '90/90' }).length >= 50);
    assert.ok(filterExerciseLibrary({ query: 'hip airplane' }).length >= 8);
    assert.ok(filterExerciseLibrary({ query: 'thoracic' }).length >= 180);
    assert.ok(filterExerciseLibrary({ query: 'dorsiflexion' }).length >= 35);
    assert.ok(filterExerciseLibrary({ query: 'fascia' }).length >= 75);
    assert.ok(filterExerciseLibrary({ query: 'foam roller' }).length >= 55);

    // 4. Versatile Traditional Strength, Movement & Conditioning Foundation
    assert.ok(filterExerciseLibrary({ query: 'agility ladder' }).length >= 40);
    assert.ok(filterExerciseLibrary({ query: 'yoga' }).length >= 240);
    assert.ok(filterExerciseLibrary({ query: 'pilates' }).length >= 100);
    assert.ok(filterExerciseLibrary({ query: 'kettlebell' }).length >= 250);
    assert.ok(filterExerciseLibrary({ query: 'mace' }).length >= 30);
    assert.ok(filterExerciseLibrary({ query: 'boxing' }).length >= 65);
    assert.ok(filterExerciseLibrary({ query: 'rehab' }).length >= 350);
    assert.ok(filterExerciseLibrary({ query: 'trx' }).length >= 85);
    assert.ok(filterExerciseLibrary({ query: 'armlifting' }).length >= 20);
  });
});
