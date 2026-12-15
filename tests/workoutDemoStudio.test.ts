import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  EXERCISE_LIBRARY,
  filterExerciseLibrary,
  resolveExerciseDemoByName,
} from '@/reboot/workout/exerciseLibrary';
import { RIG_DIMS, solveTwoBoneIK } from '@/reboot/workout/studio3d/mannequin';
import {
  buildStudioEquipment,
  evaluateExerciseAnimation,
} from '@/reboot/workout/studio3d/animations';

describe('3D Workout Form Studio library & kinematics', () => {
  it('defines a complete, well-formed exercise catalogue with unique IDs and cues', () => {
    expect(EXERCISE_LIBRARY.length).toBeGreaterThanOrEqual(40);
    const ids = new Set(EXERCISE_LIBRARY.map((e) => e.id));
    expect(ids.size).toBe(EXERCISE_LIBRARY.length);

    for (const ex of EXERCISE_LIBRARY) {
      expect(ex.primaryMuscles.length).toBeGreaterThan(0);
      expect(ex.formCues.length).toBeGreaterThanOrEqual(3);
      expect(ex.phaseLabels.length).toBe(4);
      expect(ex.description.length).toBeGreaterThan(10);
    }
  });

  it('resolves common aliases and starter routine names accurately', () => {
    expect(resolveExerciseDemoByName('Flat Chest Press').id).toBe('barbell_bench_press');
    expect(resolveExerciseDemoByName('Incline Dumbbell Press').id).toBe('incline_dumbbell_press');
    expect(resolveExerciseDemoByName('Single-Arm Cable Row').id).toBe('single_arm_cable_row');
    expect(resolveExerciseDemoByName('Weighted Chin-Ups').id).toBe('pull_up');
    expect(resolveExerciseDemoByName('Barbell Back Squat').id).toBe('back_squat');
    expect(resolveExerciseDemoByName('RDL').id).toBe('romanian_deadlift');
    expect(resolveExerciseDemoByName('World’s Greatest Stretch').id).toBe(
      'worlds_greatest_stretch',
    );
    expect(resolveExerciseDemoByName('Hollow Body Hold').id).toBe('hollow_body_hold');
    expect(resolveExerciseDemoByName('Glute Bridge March').id).toBe('glute_bridge');
  });

  it('filters by alias query and body part', () => {
    const chestPress = filterExerciseLibrary({ query: 'flat chest press' });
    expect(chestPress.some((e) => e.id === 'barbell_bench_press')).toBe(true);

    const backOnly = filterExerciseLibrary({ bodyPart: 'back' });
    expect(backOnly.length).toBeGreaterThanOrEqual(4);
    expect(backOnly.every((e) => e.bodyPart === 'back')).toBe(true);
  });

  it('solves 2-bone analytical IK with exact bone lengths and zero NaNs', () => {
    const root = new THREE.Vector3(0.21, 0.56, -0.28);
    const target = new THREE.Vector3(0.34, 0.72, -0.18);
    const pole = new THREE.Vector3(0.65, -0.58, 0.48).normalize();
    const mid = solveTwoBoneIK(root, target, RIG_DIMS.upperArm, RIG_DIMS.forearm, pole);

    expect(Number.isFinite(mid.x)).toBe(true);
    expect(Number.isFinite(mid.y)).toBe(true);
    expect(Number.isFinite(mid.z)).toBe(true);
    expect(mid.distanceTo(root)).toBeCloseTo(RIG_DIMS.upperArm, 3);
    expect(mid.distanceTo(target)).toBeCloseTo(RIG_DIMS.forearm, 3);
  });

  it('evaluates every exercise animation cleanly across the full rep cycle without NaNs', () => {
    const eq = buildStudioEquipment(false);
    const seenAnims = new Set(EXERCISE_LIBRARY.map((e) => e.animId));
    expect(seenAnims.size).toBeGreaterThanOrEqual(35);

    for (const animId of seenAnims) {
      for (const t of [0, 0.4, 1.1, 1.8, 2.6]) {
        const out = evaluateExerciseAnimation(animId, t, eq);
        const pts = [
          out.pose.pelvis,
          out.pose.ribcage,
          out.pose.head,
          out.pose.handL,
          out.pose.handR,
          out.pose.footL,
          out.pose.footR,
        ];
        for (const p of pts) {
          expect(Number.isFinite(p.x)).toBe(true);
          expect(Number.isFinite(p.y)).toBe(true);
          expect(Number.isFinite(p.z)).toBe(true);
        }
        expect([0, 1, 2, 3]).toContain(out.phaseIndex);
      }
    }
  });
});
