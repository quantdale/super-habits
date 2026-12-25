import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EXERCISE_LIBRARY, findExerciseDemoByName } from '@/reboot/workout/exerciseLibrary';

describe('exercise names', () => {
  it('finds each exercise by its own name and by every alias', () => {
    const problems: string[] = [];
    for (const exercise of EXERCISE_LIBRARY) {
      for (const name of [exercise.name, ...exercise.aliases]) {
        const found = findExerciseDemoByName(name);
        if (found?.id !== exercise.id) {
          problems.push(`"${name}" of ${exercise.id} opens ${found?.id ?? 'nothing'}`);
        }
      }
    }
    assert.deepEqual(problems, []);
  });
});
