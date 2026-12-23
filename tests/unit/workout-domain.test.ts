import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTimerSequence,
  collectSessionSetRecords,
  computeModalityVolume,
  computePersonalRecords,
  computeSessionTotalVolume,
  E1RM_MAX_REPS,
  estimate1RM,
  findNewPersonalRecords,
  normalizeEffort,
  summarizeCompletedSets,
} from '@/features/workout/workout.domain';

describe('features/workout/workout.domain timer sequence and session summarization', () => {
  it('handles non-contiguous set numbers, zero rest, supersets, and timed durations', () => {
    const seq = buildTimerSequence([
      {
        name: 'Bench Press',
        modality: 'weighted_strength',
        superset_group: 'A',
        sets: [
          { set_number: 1, active_seconds: 40, rest_seconds: 0 }, // zero rest -> no rest phase
          { set_number: 3, active_seconds: 40, rest_seconds: 60 }, // final set in superset -> skipped rest
        ],
      },
      {
        name: 'Plank',
        modality: 'timed',
        superset_group: 'A',
        sets: [
          {
            set_number: 1,
            active_seconds: 30,
            rest_seconds: 90,
            target_duration_seconds: 60,
          },
        ],
      },
    ]);

    assert.deepEqual(
      seq.map((p) => [p.exerciseName, p.setNumber, p.phase, p.durationSeconds]),
      [
        ['Bench Press', 1, 'active', 40],
        ['Bench Press', 3, 'active', 40],
        ['Plank', 1, 'active', 60],
      ],
    );
  });

  it('keeps duplicate exercise names distinct by instance index and excludes skipped sets', () => {
    const seq = buildTimerSequence([
      {
        name: 'Squat',
        modality: 'weighted_strength',
        sets: [
          { set_number: 1, active_seconds: 45, rest_seconds: 60 },
          { set_number: 2, active_seconds: 45, rest_seconds: 60 },
        ],
      },
      {
        name: 'Squat',
        modality: 'weighted_strength',
        sets: [{ set_number: 1, active_seconds: 45, rest_seconds: 0 }],
      },
    ]);

    // Phase indices: 0=active(ex0,s1), 1=rest, 2=active(ex0,s2), 3=rest, 4=active(ex1,s1)
    const summary = summarizeCompletedSets(seq, 4, { 2: 'skipped' });
    assert.deepEqual(summary, [
      { exerciseIndex: 0, exerciseName: 'Squat', setsCompleted: 1 },
      { exerciseIndex: 1, exerciseName: 'Squat', setsCompleted: 1 },
    ]);

    const records = collectSessionSetRecords(
      seq,
      4,
      { 2: 'skipped' },
      {
        0: { weight: '100', reps: '5', effort: '8.5' },
        4: { weight: '60', reps: '10', effort: '7' },
      },
      'rpe',
    );
    assert.equal(records.length, 3);
    assert.equal(records[0].completed, true);
    assert.equal(records[0].effortValue, 8.5);
    assert.equal(records[1].completed, false);
    assert.equal(records[2].exerciseIndex, 1);
  });
});

describe('features/workout/workout.domain 1RM, mixed-unit PRs, volume, and effort', () => {
  it('computes Epley 1RM within strength rep bounds and rejects invalid or high-rep sets', () => {
    assert.equal(estimate1RM(100, 1), 100);
    assert.equal(estimate1RM(100, 6), 120);
    assert.equal(estimate1RM(100, E1RM_MAX_REPS), 140);
    assert.equal(estimate1RM(100, E1RM_MAX_REPS + 1), 0);
    assert.equal(estimate1RM(0, 5), 0);
    assert.equal(estimate1RM(-10, 5), 0);
    assert.equal(estimate1RM(Number.NaN, 5), 0);
  });

  it('normalizes mixed kg/lb sets before comparing PRs so 100 lb never beats 80 kg', () => {
    const records = computePersonalRecords(
      [
        {
          exerciseName: 'Bench Press',
          catalogExerciseId: 'bench',
          modality: 'weighted_strength',
          weight: 100,
          weightUnit: 'lb',
          reps: 5,
        },
        {
          exerciseName: 'Bench Press',
          catalogExerciseId: 'bench',
          modality: 'weighted_strength',
          weight: 80,
          weightUnit: 'kg',
          reps: 5,
        },
      ],
      'kg',
    );
    assert.equal(records.length, 1);
    assert.equal(records[0].bestTopSet?.weight, 80);
    assert.equal(records[0].bestTopSet?.weightUnit, 'kg');

    const newPrs = findNewPersonalRecords(
      [
        {
          exerciseName: 'Bench Press',
          catalogExerciseId: 'bench',
          modality: 'weighted_strength',
          weight: 100,
          weightUnit: 'lb',
          reps: 5,
        },
      ],
      [
        {
          exerciseName: 'Bench Press',
          catalogExerciseId: 'bench',
          modality: 'weighted_strength',
          weight: 80,
          weightUnit: 'kg',
          reps: 5,
        },
      ],
      'kg',
    );
    assert.deepEqual(newPrs, []);
  });

  it('computes measurable modality volume and validates RIR/RPE effort ranges', () => {
    const vol = computeSessionTotalVolume(
      [
        { weight: 80, weightUnit: 'kg', reps: 5, completed: true, modality: 'weighted_strength' },
        { weight: 100, weightUnit: 'kg', reps: 5, completed: false, modality: 'weighted_strength' },
        { weight: 50, weightUnit: 'kg', reps: 10, completed: true, modality: 'timed' },
        { weight: null, reps: 10, completed: true, modality: 'bodyweight' },
      ],
      'kg',
    );
    assert.equal(vol, 400);
    assert.equal(
      computeModalityVolume({ modality: 'cardio', weight: 10, reps: 5, completed: true }),
      null,
    );

    assert.deepEqual(normalizeEffort('rir', '0'), { scale: 'rir', value: 0 });
    assert.equal(normalizeEffort('rpe', '0'), null);
    assert.deepEqual(normalizeEffort('rpe', '8.54'), { scale: 'rpe', value: 8.5 });
    assert.equal(normalizeEffort('rpe', '11'), null);
  });
});
