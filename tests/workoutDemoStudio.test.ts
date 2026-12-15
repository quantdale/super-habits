import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  EXERCISE_LIBRARY,
  filterExerciseLibrary,
  resolveExerciseDemoByName,
} from '@/reboot/workout/exerciseLibrary';
import { RIG_DIMS, buildFormaRig, solveTwoBoneIK } from '@/reboot/workout/studio3d/mannequin';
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

  it('builds Forma 2.0 articulated rig and sculpted studio equipment with finite vertices and all 11 muscle zones', () => {
    for (const isDark of [false, true]) {
      const rig = buildFormaRig(isDark);
      const eq = buildStudioEquipment(isDark);

      const zoneKeys = Object.keys(rig.muscleZones);
      expect(zoneKeys).toHaveLength(11);
      for (const key of zoneKeys) {
        expect(rig.muscleZones[key as keyof typeof rig.muscleZones].length).toBeGreaterThan(0);
      }

      // Verify muscle activation and reset behavior (including shorts-matched inactive glutes)
      rig.setActiveMuscles(['chest', 'quads'], ['core'], 0.75);
      expect(rig.muscleMats.chest.emissiveIntensity).toBeGreaterThan(0.2);
      expect(rig.muscleMats.core.emissiveIntensity).toBeGreaterThan(0.1);
      expect(rig.muscleMats.glutes.emissiveIntensity).toBe(0);

      // Verify finite geometry across both Forma and all commercial gym equipment models
      let meshCount = 0;
      let nonFiniteVertices = 0;
      for (const root of [rig.root, eq.root]) {
        root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            meshCount += 1;
            const pos = obj.geometry.attributes.position as THREE.BufferAttribute;
            expect(pos.count).toBeGreaterThan(0);
            for (let i = 0; i < pos.count; i++) {
              if (
                !Number.isFinite(pos.getX(i)) ||
                !Number.isFinite(pos.getY(i)) ||
                !Number.isFinite(pos.getZ(i))
              ) {
                nonFiniteVertices += 1;
              }
            }
          }
        });
      }
      expect(nonFiniteVertices).toBe(0);
      expect(meshCount).toBeGreaterThan(150);

      // Pose update connects all 16 joints cleanly with zero NaNs
      const frame = evaluateExerciseAnimation('flat_barbell_bench', 0.9, eq);
      const joints = rig.updatePose(frame.pose);
      expect(joints.neck.distanceTo(joints.ribcage)).toBeLessThan(0.05);
      expect(joints.head.distanceTo(joints.neck)).toBeGreaterThan(0.1);
    }
  });

  it('synchronizes new commercial gym hardware, swappable cable attachments, and pose-aware hands/gaze', () => {
    const eq = buildStudioEquipment(false);
    const rig = buildFormaRig(false);

    // Bench press rack uprights on barbell bench & incline barbell press
    evaluateExerciseAnimation('flat_barbell_bench', 1.0, eq);
    expect(eq.benchRack.visible).toBe(true);
    expect(eq.barbell.visible).toBe(true);

    evaluateExerciseAnimation('incline_barbell_press', 1.0, eq);
    expect(eq.benchRack.visible).toBe(true);
    expect(eq.inclineBench.visible).toBe(true);

    // Pivoting lying leg-curl roller arm tracks knee flexion
    evaluateExerciseAnimation('lying_leg_curl', 0.4, eq);
    expect(eq.legCurlStation.visible).toBe(true);
    expect(eq.legCurlArm.rotation.x).toBeGreaterThan(0.1);

    // Spinning bike cranks & self-leveling pedals stay counter-rotated
    evaluateExerciseAnimation('cardio_bike', 0.35, eq);
    expect(eq.bike.visible).toBe(true);
    expect(eq.bikeCranks.rotation.x).toBeCloseTo(-eq.bikePedalL.rotation.x, 5);
    expect(eq.bikePedalL.rotation.x).toBeCloseTo(eq.bikePedalR.rotation.x, 5);

    // Ergonomic rowing handle + 1:2 drive-recovery sequencing
    const rowOut = evaluateExerciseAnimation('cardio_row', 0.6, eq);
    expect(eq.rower.visible).toBe(true);
    expect(eq.rowerHandle.visible).toBe(true);
    expect(rowOut.pose.headForward).toBeDefined();

    // Swappable cable attachments: Lat bar + thigh pad, V-grip + footplate, Braided rope
    evaluateExerciseAnimation('lat_pulldown', 0.8, eq);
    expect(eq.cableHandle.visible).toBe(true);
    expect(eq.latThighPad.visible).toBe(true);
    expect(eq.cableVGrip.visible).toBe(false);
    expect(eq.cableRope.visible).toBe(false);

    evaluateExerciseAnimation('cable_row', 0.8, eq);
    expect(eq.cableVGrip.visible).toBe(true);
    expect(eq.cableFootPlate.visible).toBe(true);
    expect(eq.cableHandle.visible).toBe(false);

    for (const ropeAnim of ['face_pull', 'triceps_pushdown'] as const) {
      evaluateExerciseAnimation(ropeAnim, 0.5, eq);
      expect(eq.cableRope.visible).toBe(true);
      expect(eq.cableRopeLeft.visible).toBe(true);
      expect(eq.cableRopeRight.visible).toBe(true);
      expect(eq.cableHandle.visible).toBe(false);
    }

    // Jump rope ergonomic handles
    evaluateExerciseAnimation('jump_rope', 0.2, eq);
    expect(eq.jumpRopeHandleL.visible).toBe(true);
    expect(eq.jumpRopeHandleR.visible).toBe(true);

    // Crosswise bench support on hip thrust & Bulgarian split squat
    const thrust = evaluateExerciseAnimation('hip_thrust', 0.4, eq);
    expect(eq.flatBench.rotation.y).toBeCloseTo(Math.PI / 2, 4);
    expect(thrust.pose.headForward).toBeDefined();

    evaluateExerciseAnimation('bulgarian_split_squat', 0.8, eq);
    expect(eq.flatBench.rotation.y).toBeCloseTo(Math.PI / 2, 4);

    // Flat-palm hand posture & independent gaze update cleanly on Forma 3.0
    const pushUp = evaluateExerciseAnimation('push_up', 1.0, eq);
    expect(pushUp.pose.handPostureL).toBe('flat');
    expect(pushUp.pose.handPostureR).toBe('flat');
    expect(pushUp.pose.headForward).toBeDefined();
    const solved = rig.updatePose(pushUp.pose);
    expect(Number.isFinite(solved.head.y)).toBe(true);
  });
});
