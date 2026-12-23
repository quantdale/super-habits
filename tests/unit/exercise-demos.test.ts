import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type * as THREE from 'three';
import { EXERCISE_LIBRARY } from '@/reboot/workout/exerciseLibrary';
import {
  buildStudioEquipment,
  evaluateExerciseAnimation,
} from '@/reboot/workout/studio3d/animations';
import { buildMannequin } from '@/reboot/workout/studio3d/mannequin';
import { getCycle01, getLoopSeconds, parseTempo } from '@/reboot/workout/studio3d/repTiming';

const FRAMES = 120;

type Joints = Record<string, THREE.Vector3>;

describe('exercise demos', () => {
  const equipment = buildStudioEquipment(false);
  const mannequin = buildMannequin();

  const sampleRep = (exercise: (typeof EXERCISE_LIBRARY)[number]): Joints[] =>
    Array.from({ length: FRAMES }, (_, i) => {
      const { pose } = evaluateExerciseAnimation(exercise, 0, equipment, i / FRAMES);
      const { L, R } = mannequin.updatePose(pose);
      return {
        pelvis: pose.pelvis.clone(),
        ribcage: pose.ribcage.clone(),
        elbowL: L.elbow.clone(),
        elbowR: R.elbow.clone(),
        handL: L.hand.clone(),
        handR: R.hand.clone(),
        kneeL: L.knee.clone(),
        kneeR: R.knee.clone(),
        ankleL: L.ankle.clone(),
        ankleR: R.ankle.clone(),
      };
    });

  it('moves every exercise smoothly through a whole looping rep', () => {
    const problems: string[] = [];
    for (const exercise of EXERCISE_LIBRARY) {
      const rep = sampleRep(exercise);
      for (const joint of Object.keys(rep[0])) {
        const steps = rep.map((frame, i) => frame[joint].distanceTo(rep[(i + 1) % FRAMES][joint]));
        steps.forEach((step, i) => {
          const at = `${exercise.animId} ${joint} @${(i / FRAMES).toFixed(2)}`;
          if (!Number.isFinite(step)) problems.push(`${at}: not a number`);
          // A teleport is a step far larger than the motion on both sides of it.
          const nearby = Math.max(steps[(i + FRAMES - 2) % FRAMES], steps[(i + 2) % FRAMES]);
          if (step > 0.05 && step > nearby * 2.5) {
            problems.push(`${at}: jumps ${(step * 100).toFixed(0)} cm`);
          }
        });
      }
    }
    assert.deepEqual(problems, []);
  });

  it('keeps the feet out of the floor', () => {
    const sunk = EXERCISE_LIBRARY.filter((exercise) =>
      sampleRep(exercise).some((f) => f.ankleL.y < 0 || f.ankleR.y < 0),
    ).map((exercise) => exercise.animId);
    assert.deepEqual(sunk, []);
  });

  it('gives every exercise a readable rep speed', () => {
    for (const exercise of EXERCISE_LIBRARY) {
      const loop = getLoopSeconds(exercise);
      assert.ok(loop >= 0.4 && loop <= 15, `${exercise.animId} loops in ${loop}s`);
      const cycle = getCycle01(exercise, loop * 1.5);
      assert.ok(cycle >= 0 && cycle < 1, `${exercise.animId} cycle ${cycle}`);
    }
  });

  it('reads tempo labels, giving a 0 a short visible turnaround', () => {
    assert.deepEqual(parseTempo('3-1-1-0'), [3, 1, 1, 0.3]);
  });
});
