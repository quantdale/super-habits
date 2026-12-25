import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  STARTER_ROUTINES,
  changeSet,
  clock,
  describeSets,
  nextOpenExercise,
  sentenceCase,
  sessionTotals,
  setAmount,
  type SetNumbers,
} from '@/reboot/workout/workoutModel';
import { findExerciseDemoByName } from '@/reboot/workout/exerciseLibrary';

const set = (
  weight: number,
  reps: number,
  completed = false,
  durationSeconds = 45,
): SetNumbers => ({
  weight,
  reps,
  durationSeconds,
  completed,
});

describe('workout session model', () => {
  it('writes clocks and sets the way the session shows them', () => {
    assert.equal(clock(5), '0:05');
    assert.equal(clock(135.9), '2:15');
    assert.equal(clock(3849), '1:04:09');
    assert.equal(clock(-3), '0:00');
    assert.equal(sentenceCase('CONTROLLED bottom'), 'Controlled bottom');
    assert.equal(setAmount(set(60, 8)), '60 × 8');
    assert.equal(setAmount(set(0, 1), 'bodyweight'), '1 rep');
    assert.equal(setAmount(set(0, 0), 'timed'), '45 s');
  });

  it('describes a whole exercise in one line', () => {
    assert.equal(describeSets([], undefined, 'kg'), 'No sets');
    assert.equal(describeSets([set(60, 8), set(60, 8)], undefined, 'kg'), '2 sets of 8, 60 kg');
    assert.equal(
      describeSets([set(60, 8), set(70, 5)], 'weighted_strength', 'lb'),
      '2 sets of 5 to 8, 60 to 70 lb',
    );
    assert.equal(describeSets([set(0, 0)], 'timed', 'kg'), '1 set of 45 s');
  });

  it('counts only logged sets, and weight only for weighted exercises', () => {
    const totals = sessionTotals(
      [{ id: 'press' }, { id: 'plank', modality: 'timed' }, { id: 'row' }],
      {
        press: [set(60, 10, true), set(60, 10)],
        plank: [set(20, 10, true)],
        row: [set(50, 10)],
      },
    );
    assert.deepEqual(totals, { done: 2, total: 4, volume: 600, exercises: 2 });
  });

  it('finds the next exercise with sets left, then looks back at skipped ones', () => {
    const exercises = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const sets = { a: [set(1, 1)], b: [set(1, 1, true)], c: [set(1, 1)] };
    assert.equal(nextOpenExercise(exercises, sets, 'a'), 'c');
    assert.equal(nextOpenExercise(exercises, { ...sets, c: [] }, 'c'), 'a');
    assert.equal(nextOpenExercise(exercises, { ...sets, a: [], c: [] }, 'b'), null);
  });

  it('carries a change to later sets planned the same, and leaves logged ones alone', () => {
    const rows = [set(60, 8, true), set(60, 8), set(60, 8), set(80, 8)];
    assert.deepEqual(
      changeSet(rows, 1, 'weight', 2.5).map((row) => row.weight),
      [60, 62.5, 62.5, 80],
    );
    assert.deepEqual(
      changeSet([set(1, 1)], 0, 'weight', -2.5).map((row) => row.weight),
      [0],
    );
    assert.deepEqual(changeSet(rows, 9, 'reps', 1), rows);
  });

  it('has a moving figure for every starter exercise', () => {
    for (const routine of STARTER_ROUTINES) {
      for (const name of routine.exercises) {
        assert.ok(findExerciseDemoByName(name), `${routine.name}: ${name}`);
      }
    }
  });
});
