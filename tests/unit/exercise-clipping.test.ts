import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EXERCISE_LIBRARY } from '@/reboot/workout/exerciseLibrary';
import { createClippingChecker, describeClip } from '../harness/exerciseClipping';

describe('exercise demo clipping', () => {
  // Failing here? Run `npm run exercises:fix`, see .agents/skills/workout-exercises/SKILL.md.
  it('keeps equipment and limbs from passing through the body', () => {
    const check = createClippingChecker();
    const overlaps = EXERCISE_LIBRARY.flatMap((exercise) =>
      check(exercise).clips.map((clip) => `${exercise.animId}: ${describeClip(clip)}`),
    );
    assert.deepEqual(overlaps, []);
  });

  it('notices when a body is pushed into its bench', () => {
    const bench = EXERCISE_LIBRARY.find((exercise) => exercise.animId === 'flat_barbell_bench');
    assert.ok(bench);
    const { clips } = createClippingChecker()(bench, { fit: { chest: [0, -0.09, 0] } });
    assert.ok(clips.some((c) => c.bodyPart === 'chest' && c.other.startsWith('flatBench')));
  });
});
