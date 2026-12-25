import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  EXERCISE_LIBRARY,
  filterExerciseLibrary,
  findExerciseDemoByName,
  getExerciseDemoById,
} from '@/reboot/workout/exerciseLibrary';
import { EXERCISE_ANIMATION_REGISTRY } from '@/reboot/workout/studio3d/animations';
import type { MovementPattern, TrainingStyle } from '@/reboot/workout/exerciseTypes';

function normalizeName(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

describe('workout exercise library quality (8,192 exercises)', () => {
  it('contains exactly 8,192 exercises with unique ids, animIds, and canonical names', () => {
    assert.equal(EXERCISE_LIBRARY.length, 8192);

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

  it('covers all major physical disciplines and dynamic spatial movement patterns', () => {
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

    // Verify rich representation across all requested disciplines
    assert.ok((byStyle.get('Strength') ?? 0) >= 900, 'Strength coverage');
    assert.ok((byStyle.get('Hypertrophy') ?? 0) >= 1300, 'Hypertrophy coverage');
    assert.ok((byStyle.get('Calisthenics') ?? 0) >= 550, 'Calisthenics coverage');
    assert.ok((byStyle.get('Power') ?? 0) >= 650, 'Power coverage');
    assert.ok((byStyle.get('Conditioning') ?? 0) >= 750, 'Conditioning coverage');
    assert.ok((byStyle.get('Agility') ?? 0) >= 400, 'Agility coverage');
    assert.ok((byStyle.get('Mobility') ?? 0) >= 1100, 'Mobility coverage');
    assert.ok((byStyle.get('Stability') ?? 0) >= 1100, 'Stability coverage');
    assert.ok((byStyle.get('Recovery') ?? 0) >= 700, 'Recovery coverage');

    const requiredPatterns: [MovementPattern, number][] = [
      ['Tendon & Isometric', 650],
      ['Balance & Coordination', 320],
      ['Static Stretch', 320],
      ['Dynamic Stretch', 160],
      ['Agility & Footwork', 240],
      ['Plyometric', 240],
      ['Sport Drill', 550],
      ['Locomotion', 200],
      ['Warm-Up & Recovery', 380],
      ['Carry', 110],
    ];
    for (const [pattern, minCount] of requiredPatterns) {
      assert.ok(
        (byPattern.get(pattern) ?? 0) >= minCount,
        `expected >= ${minCount} exercises for ${pattern}, got ${byPattern.get(pattern) ?? 0}`,
      );
    }

    assert.ok(
      dynamicSpatialCount >= 1850,
      `expected >= 1850 dynamic spatial exercises, got ${dynamicSpatialCount}`,
    );

    // Spot-check search & tag filtering across Wave 1 + Wave 2 + Wave 3 disciplines
    assert.ok(filterExerciseLibrary({ query: 'agility ladder' }).length >= 45);
    assert.ok(filterExerciseLibrary({ query: 'tendon' }).length >= 700);
    assert.ok(filterExerciseLibrary({ query: 'slant board' }).length >= 35);
    assert.ok(filterExerciseLibrary({ query: 'yoga' }).length >= 380);
    assert.ok(filterExerciseLibrary({ query: 'yin yoga' }).length >= 75);
    assert.ok(filterExerciseLibrary({ query: 'ashtanga' }).length >= 60);
    assert.ok(filterExerciseLibrary({ query: 'pilates' }).length >= 200);
    assert.ok(filterExerciseLibrary({ query: 'magic circle' }).length >= 40);
    assert.ok(filterExerciseLibrary({ query: 'reformer' }).length >= 45);
    assert.ok(filterExerciseLibrary({ query: 'chair' }).length >= 175);
    assert.ok(filterExerciseLibrary({ query: 'animal flow' }).length >= 55);
    assert.ok(filterExerciseLibrary({ query: 'kettlebell' }).length >= 300);
    assert.ok(filterExerciseLibrary({ query: 'mace' }).length >= 35);
    assert.ok(filterExerciseLibrary({ query: 'indian club' }).length >= 20);
    assert.ok(filterExerciseLibrary({ query: 'muay thai' }).length >= 25);
    assert.ok(filterExerciseLibrary({ query: 'boxing' }).length >= 140);
    assert.ok(filterExerciseLibrary({ query: 'wrestling' }).length >= 75);
    assert.ok(filterExerciseLibrary({ query: 'judo' }).length >= 50);
    assert.ok(filterExerciseLibrary({ query: 'rehab' }).length >= 480);
    assert.ok(filterExerciseLibrary({ query: 'barre' }).length >= 115);
    assert.ok(filterExerciseLibrary({ query: 'tai chi' }).length >= 105);
    assert.ok(filterExerciseLibrary({ query: 'qigong' }).length >= 85);
    assert.ok(filterExerciseLibrary({ query: 'trx' }).length >= 150);
    assert.ok(filterExerciseLibrary({ query: 'slider' }).length >= 75);
    assert.ok(filterExerciseLibrary({ query: 'swiss ball' }).length >= 65);
    assert.ok(filterExerciseLibrary({ query: 'otago' }).length >= 45);
    assert.ok(filterExerciseLibrary({ query: 'postpartum' }).length >= 60);
    assert.ok(filterExerciseLibrary({ query: 'schroth' }).length >= 35);
    assert.ok(filterExerciseLibrary({ query: 'lsvt' }).length >= 30);
    assert.ok(filterExerciseLibrary({ query: 'armlifting' }).length >= 25);
    assert.ok(filterExerciseLibrary({ query: 'hurdle' }).length >= 60);
    assert.ok(filterExerciseLibrary({ query: 'tennis' }).length >= 50);
    assert.ok(filterExerciseLibrary({ query: 'pickleball' }).length >= 15);
    assert.ok(filterExerciseLibrary({ query: 'fencing' }).length >= 15);
    assert.ok(filterExerciseLibrary({ query: 'hockey' }).length >= 55);
  });
});
