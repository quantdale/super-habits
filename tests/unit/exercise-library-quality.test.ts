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

describe('workout exercise library quality (2,048 exercises)', () => {
  it('contains exactly 2,048 exercises with unique ids, animIds, and canonical names', () => {
    assert.equal(EXERCISE_LIBRARY.length, 2048);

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
    assert.ok((byStyle.get('Strength') ?? 0) >= 200, 'Strength coverage');
    assert.ok((byStyle.get('Hypertrophy') ?? 0) >= 400, 'Hypertrophy coverage');
    assert.ok((byStyle.get('Calisthenics') ?? 0) >= 120, 'Calisthenics coverage');
    assert.ok((byStyle.get('Power') ?? 0) >= 100, 'Power coverage');
    assert.ok((byStyle.get('Conditioning') ?? 0) >= 100, 'Conditioning coverage');
    assert.ok((byStyle.get('Agility') ?? 0) >= 80, 'Agility coverage');
    assert.ok((byStyle.get('Mobility') ?? 0) >= 180, 'Mobility coverage');
    assert.ok((byStyle.get('Stability') ?? 0) >= 150, 'Stability coverage');
    assert.ok((byStyle.get('Recovery') ?? 0) >= 80, 'Recovery coverage');

    const requiredPatterns: [MovementPattern, number][] = [
      ['Tendon & Isometric', 50],
      ['Balance & Coordination', 40],
      ['Static Stretch', 40],
      ['Dynamic Stretch', 30],
      ['Agility & Footwork', 60],
      ['Plyometric', 60],
      ['Sport Drill', 35],
      ['Locomotion', 30],
      ['Warm-Up & Recovery', 40],
      ['Carry', 25],
    ];
    for (const [pattern, minCount] of requiredPatterns) {
      assert.ok(
        (byPattern.get(pattern) ?? 0) >= minCount,
        `expected >= ${minCount} exercises for ${pattern}, got ${byPattern.get(pattern) ?? 0}`,
      );
    }

    assert.ok(
      dynamicSpatialCount >= 250,
      `expected >= 250 dynamic spatial exercises, got ${dynamicSpatialCount}`,
    );

    // Spot-check search & tag filtering across newly expanded disciplines
    assert.ok(filterExerciseLibrary({ query: 'agility ladder' }).length >= 20);
    assert.ok(filterExerciseLibrary({ query: 'tendon' }).length >= 20);
    assert.ok(filterExerciseLibrary({ query: 'slant board' }).length >= 10);
  });
});
