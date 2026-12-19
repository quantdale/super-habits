import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  EXERCISE_LIBRARY,
  filterExerciseLibrary,
  getRelatedExercises,
  resolveExerciseDemoByName,
} from '@/reboot/workout/exerciseLibrary';
import { RIG_DIMS, buildFormaRig, solveTwoBoneIK } from '@/reboot/workout/studio3d/mannequin';
import {
  buildStudioEquipment,
  evaluateExerciseAnimation,
} from '@/reboot/workout/studio3d/animations';
import { EXERCISE_CAMERA_ANGLES } from '@/reboot/workout/studio3d/cameraAngles';
import {
  evaluateBiomechanicalRepCurve,
  type TempoArchetype,
} from '@/reboot/workout/studio3d/biomechanicsSolver';
import {
  EXERCISE_CYCLE_UNITS,
  REFERENCE_REP_DURATION_SEC,
  getCycleUnitCadenceBounds,
} from '@/reboot/workout/studio3d/referenceTempoData';
import type { ShanimManifest } from '@/reboot/workout/studio3d/skinnedClips/types';
import type { MovementAnimId } from '@/reboot/workout/exerciseTypes';

describe('3D Workout Form Studio library & kinematics', () => {
  it('defines an exact 256-exercise catalogue with unique IDs, animations, and balanced categories', () => {
    expect(EXERCISE_LIBRARY).toHaveLength(256);

    const ids = new Set(EXERCISE_LIBRARY.map((e) => e.id));
    const animIds = new Set(EXERCISE_LIBRARY.map((e) => e.animId));
    expect(ids.size).toBe(256);
    expect(animIds.size).toBe(256);

    const byBodyPart: Record<string, number> = {};
    for (const ex of EXERCISE_LIBRARY) {
      byBodyPart[ex.bodyPart] = (byBodyPart[ex.bodyPart] ?? 0) + 1;
      expect(ex.primaryMuscles.length).toBeGreaterThan(0);
      expect(ex.formCues.length).toBeGreaterThanOrEqual(3);
      expect(ex.phaseLabels.length).toBe(4);
      expect(ex.description.length).toBeGreaterThan(10);
      expect(ex.breathingCue && ex.breathingCue.length).toBeGreaterThan(8);
      expect(ex.trainingStyle.length).toBeGreaterThan(0);
      expect(ex.movementPattern.length).toBeGreaterThan(0);
    }

    expect(byBodyPart).toEqual({
      chest: 28,
      back: 34,
      shoulders: 28,
      arms: 34,
      legs: 48,
      core: 32,
      cardio: 26,
      mobility: 26,
    });
  });

  it('resolves common aliases, starter routine names, and newly expanded movements accurately', () => {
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
    expect(resolveExerciseDemoByName('Hack Squat').id).toBe('hack_squat');
    expect(resolveExerciseDemoByName('Assault Air Bike').id).toBe('assault_air_bike');
    expect(resolveExerciseDemoByName('Wall Angels').id).toBe('wall_angels');
  });

  it('filters by alias query, body part, equipment group, difficulty, and style, and suggests related moves', () => {
    const chestPress = filterExerciseLibrary({ query: 'flat chest press' });
    expect(chestPress.some((e) => e.id === 'barbell_bench_press')).toBe(true);

    const backOnly = filterExerciseLibrary({ bodyPart: 'back' });
    expect(backOnly).toHaveLength(34);
    expect(backOnly.every((e) => e.bodyPart === 'back')).toBe(true);

    const cableLegs = filterExerciseLibrary({ bodyPart: 'legs', equipmentGroup: 'cable' });
    expect(cableLegs.length).toBeGreaterThanOrEqual(2);
    expect(cableLegs.every((e) => e.bodyPart === 'legs' && e.equipment === 'cable')).toBe(true);

    const advancedCalisthenics = filterExerciseLibrary({
      difficulty: 'Advanced',
      trainingStyle: 'Calisthenics',
    });
    expect(advancedCalisthenics.length).toBeGreaterThanOrEqual(4);
    expect(
      advancedCalisthenics.every(
        (e) => e.difficulty === 'Advanced' && e.trainingStyle === 'Calisthenics',
      ),
    ).toBe(true);

    const bench = resolveExerciseDemoByName('Barbell Bench Press');
    const related = getRelatedExercises(bench, 4);
    expect(related).toHaveLength(4);
    expect(related.every((r) => r.id !== bench.id)).toBe(true);
  });

  it('exposes all four studio camera angles including rear view', () => {
    expect(Object.keys(EXERCISE_CAMERA_ANGLES)).toEqual(['three_quarter', 'side', 'front', 'rear']);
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

  it('evaluates all 256 exercise animations cleanly across full rep cycles and deterministic scrub checkpoints', () => {
    const eq = buildStudioEquipment(false);
    const rig = buildFormaRig(false);
    const seenAnims = new Set(EXERCISE_LIBRARY.map((e) => e.animId));
    expect(seenAnims.size).toBe(256);

    let nonFiniteCount = 0;
    for (const animId of seenAnims) {
      for (const c of [0.05, 0.25, 0.45, 0.7, 0.92]) {
        const out = evaluateExerciseAnimation(animId, 0, eq, c);
        const solved = rig.updatePose(out.pose);
        const pts = [
          solved.pelvis,
          solved.ribcage,
          solved.neck,
          solved.head,
          solved.handL,
          solved.handR,
          solved.footL,
          solved.footR,
        ];
        for (const p of pts) {
          if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) {
            nonFiniteCount += 1;
          }
        }
        expect([0, 1, 2, 3]).toContain(out.phaseIndex);
        expect(out.cycle01).toBeCloseTo(c, 5);
      }
    }
    expect(nonFiniteCount).toBe(0);
  });

  it('builds Forma 4.0 articulated rig (15 muscle zones) and all 44 lazy-cached equipment stations with finite vertices', () => {
    for (const isDark of [false, true]) {
      const rig = buildFormaRig(isDark);
      const eq = buildStudioEquipment(isDark);
      eq.ensureAllBuilt();

      const zoneKeys = Object.keys(rig.muscleZones);
      expect(zoneKeys).toHaveLength(15);
      for (const key of zoneKeys) {
        expect(rig.muscleZones[key as keyof typeof rig.muscleZones].length).toBeGreaterThan(0);
      }

      // Verify muscle activation, showHighlight toggle, and reset behavior
      rig.setActiveMuscles(
        ['chest', 'traps', 'obliques', 'adductors'],
        ['core', 'lower_back'],
        0.75,
        true,
      );
      expect(rig.muscleMats.chest.emissiveIntensity).toBeGreaterThan(0.2);
      expect(rig.muscleMats.traps.emissiveIntensity).toBeGreaterThan(0.2);
      expect(rig.muscleMats.obliques.emissiveIntensity).toBeGreaterThan(0.2);
      expect(rig.muscleMats.adductors.emissiveIntensity).toBeGreaterThan(0.2);
      expect(rig.muscleMats.core.emissiveIntensity).toBeGreaterThan(0.1);
      expect(rig.muscleMats.lower_back.emissiveIntensity).toBeGreaterThan(0.1);
      expect(rig.muscleMats.glutes.emissiveIntensity).toBe(0);

      rig.setActiveMuscles(['chest'], ['core'], 0.75, false);
      expect(rig.muscleMats.chest.emissiveIntensity).toBe(0);
      expect(rig.muscleMats.core.emissiveIntensity).toBe(0);

      // Verify finite geometry across Forma 4.0 and all 44 studio machines/props
      let meshCount = 0;
      let nonFiniteVertices = 0;
      for (const root of [rig.root, eq.root]) {
        root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            meshCount += 1;
            const pos = obj.geometry.attributes.position as THREE.BufferAttribute;
            if (!pos || pos.count === 0) {
              nonFiniteVertices += 1;
              return;
            }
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
      expect(meshCount).toBeGreaterThan(400);

      // Pose update connects multi-segment spine, scapula lift, and wrist roll cleanly
      const catCow = evaluateExerciseAnimation('cat_cow', 0, eq, 0.25);
      expect(catCow.pose.spineMid).toBeDefined();
      const solvedCat = rig.updatePose(catCow.pose);
      expect(solvedCat.neck.distanceTo(solvedCat.ribcage)).toBeLessThan(0.08);
      expect(solvedCat.head.distanceTo(solvedCat.neck)).toBeGreaterThan(0.1);
    }
  });

  it('synchronizes legacy and commercial gym machines, swappable cables, and Forma 4.0 hand/gaze rigs', () => {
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

    // Assault Air Bike dual arms + spinning fan + cranks
    evaluateExerciseAnimation('assault_air_bike', 0.3, eq);
    const ab = eq.use('assaultBike');
    expect(ab.root.visible).toBe(true);
    expect(ab.cranks.rotation.x).toBeCloseTo(-ab.pedalL.rotation.x, 5);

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

    // New lazily-cached machines activate cleanly and hide on switch
    evaluateExerciseAnimation('pec_deck_fly', 0.5, eq);
    expect(eq.use('pecDeck').root.visible).toBe(true);
    evaluateExerciseAnimation('hack_squat', 0.5, eq);
    expect(eq.use('hackSquat').root.visible).toBe(true);
    evaluateExerciseAnimation('battle_rope_waves', 0.5, eq);
    expect(eq.use('battleRopes').root.visible).toBe(true);

    // Smith rack bar visibility resets properly after leaning_db_lateral_raise
    evaluateExerciseAnimation('leaning_db_lateral_raise', 0.5, eq);
    evaluateExerciseAnimation('smith_machine_bench_press', 0.5, eq);
    expect(eq.use('smithRack').bar.visible).toBe(true);

    // Upright shoulder-press backrest configuration resets cleanly on hideAll()
    evaluateExerciseAnimation('seated_barbell_overhead_press', 0.5, eq);
    expect(eq.inclineBench.visible).toBe(true);
    const uprightRx = eq.inclineBench.children[1].rotation.x;
    expect(uprightRx).toBeGreaterThan(1.1);
    evaluateExerciseAnimation('incline_dumbbell_press', 0.5, eq);
    expect(eq.inclineBench.children[1].rotation.x).toBeCloseTo(0.62, 2);

    // Commercial single-arm cable D-handle activates on single-arm cable exercises and resets on hideAll()
    evaluateExerciseAnimation('single_arm_lat_pulldown', 0.5, eq);
    expect(eq.cableDHandle.visible).toBe(true);
    evaluateExerciseAnimation('lat_pulldown', 0.5, eq);
    expect(eq.cableDHandle.visible).toBe(false);

    // Flat-palm hand posture & independent gaze update cleanly on Forma 4.0
    const pushUp = evaluateExerciseAnimation('push_up', 1.0, eq);
    expect(pushUp.pose.handPostureL).toBe('flat');
    expect(pushUp.pose.handPostureR).toBe('flat');
    expect(pushUp.pose.headForward).toBeDefined();
    const solved = rig.updatePose(pushUp.pose);
    expect(Number.isFinite(solved.head.y)).toBe(true);
  });

  it('enforces anatomical reach, spine integrity, floor clearance, and flip-free kinematics across all 256 exercises', () => {
    const eq = buildStudioEquipment(false);
    const rig = buildFormaRig(false);
    const cycles = [0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
    const maxArmReach = RIG_DIMS.upperArm + RIG_DIMS.forearm; // 0.56m
    const maxLegReach = RIG_DIMS.thigh + RIG_DIMS.shin; // 0.83m
    const v = new THREE.Vector3();

    const violations: string[] = [];

    for (const ex of EXERCISE_LIBRARY) {
      let prevUpperArmL: THREE.Quaternion | null = null;
      let prevForearmL: THREE.Quaternion | null = null;
      let prevThighL: THREE.Quaternion | null = null;
      let prevShinL: THREE.Quaternion | null = null;

      for (const c of cycles) {
        const out = evaluateExerciseAnimation(ex.animId, 0, eq, c);
        const pose = out.pose;
        const solved = rig.updatePose(pose);

        // 1. Anatomical arm reach (raw target must not wildly overshoot bone length)
        const armL = solved.shoulderL.distanceTo(pose.handL);
        const armR = solved.shoulderR.distanceTo(pose.handR);
        if (Math.max(armL, armR) > maxArmReach * 1.02) {
          violations.push(
            `${ex.animId}@${c}: arm overstretch L=${armL.toFixed(3)} R=${armR.toFixed(3)}`,
          );
        }

        // 2. Anatomical leg reach (measured to ankle collar 0.058m above shoe sole)
        const legL = solved.hipL.distanceTo(pose.footL) - 0.058;
        const legR = solved.hipR.distanceTo(pose.footR) - 0.058;
        if (Math.max(legL, legR) > maxLegReach * 1.03) {
          violations.push(
            `${ex.animId}@${c}: leg overstretch L=${legL.toFixed(3)} R=${legR.toFixed(3)}`,
          );
        }

        // 3. Spine length & smooth curvature (no origami kinks or taffy stretching)
        const torsoLen = solved.pelvis.distanceTo(solved.ribcage);
        const neckLen = solved.ribcage.distanceTo(solved.head);
        if (torsoLen < 0.33 || torsoLen > 0.51) {
          violations.push(`${ex.animId}@${c}: torso length ${torsoLen.toFixed(3)}m`);
        }
        if (neckLen < 0.145 || neckLen > 0.265) {
          violations.push(`${ex.animId}@${c}: neck length ${neckLen.toFixed(3)}m`);
        }
        const lowerDir = new THREE.Vector3().subVectors(solved.spineMid, solved.pelvis).normalize();
        const upperDir = new THREE.Vector3()
          .subVectors(solved.ribcage, solved.spineMid)
          .normalize();
        const kinkDeg = THREE.MathUtils.radToDeg(
          Math.acos(THREE.MathUtils.clamp(lowerDir.dot(upperDir), -1, 1)),
        );
        if (kinkDeg > 42) {
          violations.push(`${ex.animId}@${c}: spine kink ${kinkDeg.toFixed(1)}deg`);
        }

        // 4. Orthogonal torso basis (no thorax collapse/skew)
        const spineDir = new THREE.Vector3().subVectors(solved.ribcage, solved.pelvis).normalize();
        const tFwd = pose.torsoForward.clone().normalize();
        if (Math.abs(tFwd.dot(spineDir)) > 0.72) {
          violations.push(
            `${ex.animId}@${c}: non-orthogonal torsoForward·spine=${tFwd.dot(spineDir).toFixed(2)}`,
          );
        }

        // 5. Floor clearance across rig vertices
        rig.root.updateMatrixWorld(true);
        let minY = Infinity;
        rig.root.traverse((obj) => {
          if (obj instanceof THREE.Mesh && obj.visible) {
            const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
            if (!pos) return;
            const step = Math.max(1, Math.floor(pos.count / 16));
            for (let i = 0; i < pos.count; i += step) {
              v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
              if (v.y < minY) minY = v.y;
            }
          }
        });
        if (minY < -0.03) {
          violations.push(`${ex.animId}@${c}: floor clip minY=${minY.toFixed(3)}m`);
        }

        // 6. Frame-to-frame flip-free limb continuity (no 180-deg quaternion snaps)
        const children = rig.root.children;
        const curUpperArmL = children[5]?.quaternion.clone();
        const curForearmL = children[7]?.quaternion.clone();
        const curThighL = children[11]?.quaternion.clone();
        const curShinL = children[13]?.quaternion.clone();
        const maxJump = ex.bodyPart === 'cardio' ? 115 : 85;
        if (prevUpperArmL && curUpperArmL) {
          const deg = THREE.MathUtils.radToDeg(prevUpperArmL.angleTo(curUpperArmL));
          if (deg > maxJump)
            violations.push(`${ex.animId}@${c}: upperArmL jump ${deg.toFixed(1)}deg`);
        }
        if (prevForearmL && curForearmL) {
          const deg = THREE.MathUtils.radToDeg(prevForearmL.angleTo(curForearmL));
          if (deg > maxJump)
            violations.push(`${ex.animId}@${c}: forearmL jump ${deg.toFixed(1)}deg`);
        }
        if (prevThighL && curThighL) {
          const deg = THREE.MathUtils.radToDeg(prevThighL.angleTo(curThighL));
          if (deg > maxJump) violations.push(`${ex.animId}@${c}: thighL jump ${deg.toFixed(1)}deg`);
        }
        if (prevShinL && curShinL) {
          const deg = THREE.MathUtils.radToDeg(prevShinL.angleTo(curShinL));
          if (deg > maxJump) violations.push(`${ex.animId}@${c}: shinL jump ${deg.toFixed(1)}deg`);
        }
        prevUpperArmL = curUpperArmL ?? null;
        prevForearmL = curForearmL ?? null;
        prevThighL = curThighL ?? null;
        prevShinL = curShinL ?? null;
      }
    }

    expect(violations).toEqual([]);
  });

  it('enforces bilateral continuity, loop wrap-around smoothness, torso handedness, and no joint collapse across all 256 exercises', () => {
    const rig = buildFormaRig(false);
    const eq = buildStudioEquipment(false);
    const cycles = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
    const violations: string[] = [];

    const jointAngleDeg = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
      const ba = new THREE.Vector3().subVectors(a, b);
      const bc = new THREE.Vector3().subVectors(c, b);
      if (ba.lengthSq() < 1e-8 || bc.lengthSq() < 1e-8) return 180;
      return THREE.MathUtils.radToDeg(
        Math.acos(THREE.MathUtils.clamp(ba.normalize().dot(bc.normalize()), -1, 1)),
      );
    };

    const partIndices: readonly [number, string][] = [
      [5, 'upperArmL'],
      [6, 'upperArmR'],
      [7, 'forearmL'],
      [8, 'forearmR'],
      [9, 'handL'],
      [10, 'handR'],
      [11, 'thighL'],
      [12, 'thighR'],
      [13, 'shinL'],
      [14, 'shinR'],
    ];

    for (const ex of EXERCISE_LIBRARY) {
      const firstQuats = new Map<number, THREE.Quaternion>();
      const prevQuats = new Map<number, THREE.Quaternion>();
      let firstPelvis: THREE.Vector3 | null = null;
      let lastPelvis: THREE.Vector3 | null = null;
      const maxJump = ex.bodyPart === 'cardio' ? 120 : 95;

      for (let i = 0; i < cycles.length; i++) {
        const c = cycles[i];
        const out = evaluateExerciseAnimation(ex.animId, 0, eq, c);
        const pose = out.pose;
        const solved = rig.updatePose(pose);

        if (i === 0) firstPelvis = solved.pelvis.clone();
        lastPelvis = solved.pelvis.clone();

        // 1. Strict right-handed torso basis (prevents inside-out thorax mirroring)
        const spineDir = new THREE.Vector3().subVectors(solved.ribcage, solved.pelvis).normalize();
        const tFwd = pose.torsoForward.clone().normalize();
        const tRight = pose.torsoRight.clone().normalize();
        const expRight = new THREE.Vector3().crossVectors(tFwd, spineDir);
        if (expRight.lengthSq() > 1e-4) {
          const align = tRight.dot(expRight.normalize());
          if (align < 0.7) {
            violations.push(`${ex.animId}@${c}: torso handedness skew (${align.toFixed(2)})`);
          }
        }

        // 2. No elbow or knee hyper-collapse (< 25 deg)
        const elL = jointAngleDeg(solved.shoulderL, solved.elbowL, solved.handL);
        const elR = jointAngleDeg(solved.shoulderR, solved.elbowR, solved.handR);
        if (Math.min(elL, elR) < 25) {
          violations.push(
            `${ex.animId}@${c}: elbow collapse L=${elL.toFixed(0)}deg R=${elR.toFixed(0)}deg`,
          );
        }
        const knL = jointAngleDeg(solved.hipL, solved.kneeL, solved.footL);
        const knR = jointAngleDeg(solved.hipR, solved.kneeR, solved.footR);
        if (Math.min(knL, knR) < 25) {
          violations.push(
            `${ex.animId}@${c}: knee collapse L=${knL.toFixed(0)}deg R=${knR.toFixed(0)}deg`,
          );
        }

        // 3. Bilateral limb & wrist quaternion continuity (no 180-deg flips on either side)
        const children = rig.root.children;
        for (const [idx, label] of partIndices) {
          const cur = children[idx]?.quaternion.clone();
          if (!cur) continue;
          if (i === 0) firstQuats.set(idx, cur.clone());
          const prev = prevQuats.get(idx);
          if (prev) {
            const deg = THREE.MathUtils.radToDeg(prev.angleTo(cur));
            if (deg > maxJump) {
              violations.push(`${ex.animId}@${c}: ${label} flip ${deg.toFixed(1)}deg`);
            }
          }
          prevQuats.set(idx, cur);
        }
      }

      // 4. Loop wrap-around continuity (0.9 -> 0.0 must not teleport pelvis or flip limbs)
      if (firstPelvis && lastPelvis && firstPelvis.distanceTo(lastPelvis) > 0.35) {
        violations.push(
          `${ex.animId}: loop wrap pelvis snap ${(firstPelvis.distanceTo(lastPelvis) * 100).toFixed(1)}cm`,
        );
      }
      for (const [idx, label] of partIndices) {
        const q0 = firstQuats.get(idx);
        const qLast = prevQuats.get(idx);
        if (q0 && qLast) {
          const deg = THREE.MathUtils.radToDeg(qLast.angleTo(q0));
          if (deg > maxJump) {
            violations.push(`${ex.animId}: loop wrap ${label} snap ${deg.toFixed(1)}deg`);
          }
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it('enforces bilateral grip mirror symmetry, canonical supinated/pronated thumb orientation, 50-frame shoe/hand smoothness, and dumbbell shaft alignment', () => {
    const rig = buildFormaRig(false);
    const eq = buildStudioEquipment(false);
    const violations: string[] = [];

    const getHandVectors = (handIdx: number, side: 1 | -1) => {
      const q = rig.root.children[handIdx].quaternion;
      const palm = new THREE.Vector3(0, 0, 1).applyQuaternion(q).normalize();
      const thumb = new THREE.Vector3(-side, 0, 0).applyQuaternion(q).normalize();
      return { palm, thumb };
    };

    const supinatedIds = [
      'barbell_curl',
      'ez_bar_curl',
      'preacher_curl',
      'seated_wrist_curl',
      'chin_up',
      'yates_row',
      'cable_bicep_curl',
      'drag_curl',
      'dumbbell_curl',
    ] as const;
    const pronatedIds = [
      'reverse_barbell_curl',
      'pull_up',
      'barbell_row',
      'flat_barbell_bench',
      'conventional_deadlift',
      'behind_back_wrist_curl',
      'reverse_wrist_curl',
      'straight_bar_triceps_pushdown',
      'ez_bar_skull_crusher',
    ] as const;

    for (const id of supinatedIds) {
      const out = evaluateExerciseAnimation(id, 0, eq, 0.25);
      rig.updatePose(out.pose);
      const tRight = out.pose.torsoRight.clone().normalize();
      const { thumb: tL } = getHandVectors(9, 1);
      const { thumb: tR } = getHandVectors(10, -1);
      // Left outward is -torsoRight, Right outward is +torsoRight
      const outL = tL.dot(tRight.clone().negate());
      const outR = tR.dot(tRight);
      if (outL < 0.75 || outR < 0.75) {
        violations.push(
          `${id}: expected supinated thumbs outward, got L=${outL.toFixed(2)} R=${outR.toFixed(2)}`,
        );
      }
    }

    for (const id of pronatedIds) {
      const out = evaluateExerciseAnimation(id, 0, eq, 0.25);
      rig.updatePose(out.pose);
      const tRight = out.pose.torsoRight.clone().normalize();
      const { thumb: tL } = getHandVectors(9, 1);
      const { thumb: tR } = getHandVectors(10, -1);
      const outL = tL.dot(tRight.clone().negate());
      const outR = tR.dot(tRight);
      if (outL > -0.75 || outR > -0.75) {
        violations.push(
          `${id}: expected pronated thumbs inward, got L=${outL.toFixed(2)} R=${outR.toFixed(2)}`,
        );
      }
    }

    const dbAlignedIds = [
      'flat_dumbbell_bench',
      'incline_dumbbell_press',
      'decline_dumbbell_press',
      'dumbbell_floor_press',
      'dumbbell_chest_fly',
      'arnold_press',
      'seated_dumbbell_shoulder_press',
      'dumbbell_shoulder_press',
      'dumbbell_skull_crusher',
      'cross_body_hammer_curl',
      'hammer_curl',
      'zottman_curl',
      'lu_raise',
      'incline_y_raise',
      'tate_press',
      'lateral_raise',
      'seated_db_lateral_raise',
      'lateral_lunge',
      'bulgarian_split_squat',
      'farmer_carry',
      'renegade_row',
      'chest_supported_db_row',
    ] as const;
    const singleArmDbIds = [
      'triceps_kickback',
      'single_arm_db_row',
      'single_leg_rdl',
      'leaning_db_lateral_raise',
      'suitcase_carry',
      'concentration_curl',
    ] as const;
    for (const id of singleArmDbIds) {
      for (const c of [0, 0.25, 0.5, 0.75]) {
        const out = evaluateExerciseAnimation(id, 0, eq, c);
        rig.updatePose(out.pose);
        if (eq.dumbbellR.visible) {
          eq.dumbbellR.updateMatrixWorld(true);
          const shaftR = new THREE.Vector3(1, 0, 0)
            .applyQuaternion(eq.dumbbellR.quaternion)
            .normalize();
          const { thumb: tR } = getHandVectors(10, -1);
          const aR = Math.abs(tR.dot(shaftR));
          if (aR < 0.75) {
            violations.push(`${id}@${c}: single-DB R shaft alignment low R=${aR.toFixed(2)}`);
          }
        }
        if (eq.dumbbellL.visible) {
          eq.dumbbellL.updateMatrixWorld(true);
          const shaftL = new THREE.Vector3(1, 0, 0)
            .applyQuaternion(eq.dumbbellL.quaternion)
            .normalize();
          const { thumb: tL } = getHandVectors(9, 1);
          const aL = Math.abs(tL.dot(shaftL));
          if (aL < 0.75) {
            violations.push(`${id}@${c}: single-DB L shaft alignment low L=${aL.toFixed(2)}`);
          }
        }
      }
    }
    for (const id of dbAlignedIds) {
      for (const c of [0, 0.25, 0.5, 0.75]) {
        const out = evaluateExerciseAnimation(id, 0, eq, c);
        rig.updatePose(out.pose);
        eq.dumbbellL.updateMatrixWorld(true);
        eq.dumbbellR.updateMatrixWorld(true);
        const shaftL = new THREE.Vector3(1, 0, 0)
          .applyQuaternion(eq.dumbbellL.quaternion)
          .normalize();
        const shaftR = new THREE.Vector3(1, 0, 0)
          .applyQuaternion(eq.dumbbellR.quaternion)
          .normalize();
        const { thumb: tL } = getHandVectors(9, 1);
        const { thumb: tR } = getHandVectors(10, -1);
        const aL = Math.abs(tL.dot(shaftL));
        const aR = Math.abs(tR.dot(shaftR));
        if (aL < 0.75 || aR < 0.75) {
          violations.push(
            `${id}@${c}: dumbbell shaft alignment low L=${aL.toFixed(2)} R=${aR.toFixed(2)}`,
          );
        }
      }
    }

    // 50-frame high-frequency audit across all 256 exercises:
    // - true shoe smoothness, zero impossible ankle hyper-dorsiflexion, zero inverted shoes
    // - forearm-to-hand axial pronation/supination alignment & smoothness
    // - dumbbell shaft alignment & hand lock across ALL dual-dumbbell shaft-grip exercises
    // - zero arm reach clamp detachments & zero silently skipped flat hand postures
    // - bilateral grip mirror symmetry across ALL centered symmetric poses
    const shoeLObj = rig.root.getObjectByName('shoeL')!;
    const shoeRObj = rig.root.getObjectByName('shoeR')!;
    const forearmLObj = rig.root.getObjectByName('forearmL')!;
    const forearmRObj = rig.root.getObjectByName('forearmR')!;
    const handLObj = rig.root.getObjectByName('handL')!;
    const handRObj = rig.root.getObjectByName('handR')!;
    expect(shoeLObj).toBeDefined();
    expect(shoeRObj).toBeDefined();
    expect(forearmLObj).toBeDefined();
    expect(forearmRObj).toBeDefined();

    const steps = 50;
    const maxLegReach = RIG_DIMS.thigh + RIG_DIMS.shin - 0.005;
    const ankleHeight = 0.058;
    const vertTmp = new THREE.Vector3();

    for (const ex of EXERCISE_LIBRARY) {
      let firstShoeL: THREE.Quaternion | null = null;
      let firstShoeR: THREE.Quaternion | null = null;
      let firstHandL: THREE.Quaternion | null = null;
      let firstHandR: THREE.Quaternion | null = null;
      let firstForearmL: THREE.Quaternion | null = null;
      let firstForearmR: THREE.Quaternion | null = null;
      let prevShoeL: THREE.Quaternion | null = null;
      let prevShoeR: THREE.Quaternion | null = null;
      let prevHandL: THREE.Quaternion | null = null;
      let prevHandR: THREE.Quaternion | null = null;
      let prevForearmL: THREE.Quaternion | null = null;
      let prevForearmR: THREE.Quaternion | null = null;

      for (let i = 0; i < steps; i++) {
        const c = i / steps;
        const out = evaluateExerciseAnimation(ex.animId, 0, eq, c);
        const pose = out.pose;
        const solved = rig.updatePose(pose);

        const qHandL = handLObj.quaternion.clone();
        const qHandR = handRObj.quaternion.clone();
        const qForearmL = forearmLObj.quaternion.clone();
        const qForearmR = forearmRObj.quaternion.clone();
        const qShoeL = shoeLObj.quaternion.clone();
        const qShoeR = shoeRObj.quaternion.clone();

        if (i === 0) {
          firstShoeL = qShoeL.clone();
          firstShoeR = qShoeR.clone();
          firstHandL = qHandL.clone();
          firstHandR = qHandR.clone();
          firstForearmL = qForearmL.clone();
          firstForearmR = qForearmR.clone();
        }

        // 1. Ankle dorsiflexion, dorsal-up sanity & grounded-squat anti-levitation
        const checkShoeAnat = (
          label: string,
          qShoe: THREE.Quaternion,
          knee: THREE.Vector3,
          rawFoot: THREE.Vector3,
          foot: THREE.Vector3,
        ) => {
          const shoeUp = new THREE.Vector3(0, 1, 0).applyQuaternion(qShoe).normalize();
          const shoeFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(qShoe).normalize();
          const ankle = foot.clone().addScaledVector(shoeUp, ankleHeight);
          const shinUp = new THREE.Vector3().subVectors(knee, ankle).normalize();
          const dorsiDot = shoeFwd.dot(shinUp);
          const upDot = shoeUp.dot(shinUp);
          if (dorsiDot > 0.72) {
            violations.push(
              `${ex.animId}@${c.toFixed(2)}: ${label} hyper-dorsiflexion dot=${dorsiDot.toFixed(2)}`,
            );
          }
          if (upDot < -0.2) {
            violations.push(
              `${ex.animId}@${c.toFixed(2)}: ${label} inverted shoeUp.shinUp=${upDot.toFixed(2)}`,
            );
          }
          // Grounded standing/squatting feet on upright shins must stay planted flat (never float on tiptoes!)
          if (rawFoot.y <= 0.025 && shinUp.y >= 0.58 && foot.y - rawFoot.y > 0.05) {
            violations.push(
              `${ex.animId}@${c.toFixed(2)}: ${label} grounded foot lifted +${((foot.y - rawFoot.y) * 100).toFixed(1)}cm`,
            );
          }
        };
        checkShoeAnat('shoeL', qShoeL, solved.kneeL, pose.footL, solved.footL);
        checkShoeAnat('shoeR', qShoeR, solved.kneeR, pose.footR, solved.footR);

        // 2. Forearm-to-hand axial pronation/supination alignment (no frozen forearm vs twisted wrist)
        const checkForearmTwist = (
          label: string,
          qFa: THREE.Quaternion,
          qH: THREE.Quaternion,
          posture?: string,
        ) => {
          if (posture === 'flat') return;
          const faY = new THREE.Vector3(0, 1, 0).applyQuaternion(qFa).normalize();
          const faX = new THREE.Vector3(1, 0, 0).applyQuaternion(qFa).normalize();
          const hX = new THREE.Vector3(1, 0, 0).applyQuaternion(qH).normalize();
          const hXproj = hX.clone().addScaledVector(faY, -hX.dot(faY));
          if (hXproj.lengthSq() > 0.1) {
            hXproj.normalize();
            const deg = THREE.MathUtils.radToDeg(
              Math.acos(THREE.MathUtils.clamp(faX.dot(hXproj), -1, 1)),
            );
            if (deg > 15) {
              violations.push(
                `${ex.animId}@${c.toFixed(2)}: ${label} wrist twist ${deg.toFixed(1)}deg`,
              );
            }
          }
        };
        checkForearmTwist('L', qForearmL, qHandL, pose.handPostureL);
        checkForearmTwist('R', qForearmR, qHandR, pose.handPostureR);

        // 3. Dynamic dual- & single-dumbbell shaft alignment, forearm clearance & hand lock across ALL 256
        if (i % 10 === 0 && (eq.dumbbellL.visible || eq.dumbbellR.visible)) {
          const bothDb = eq.dumbbellL.visible && eq.dumbbellR.visible;
          const checkDb = (
            db: THREE.Object3D,
            handPos: THREE.Vector3,
            otherHand: THREE.Vector3,
            elbow: THREE.Vector3,
            handIdx: number,
            side: 1 | -1,
            tag: string,
          ) => {
            if (!db.visible) return;
            // Skip two-hand single-dumbbell plate-cupped holds
            if (!bothDb && db.position.distanceTo(otherHand) < 0.16) return;
            const shaft = new THREE.Vector3(1, 0, 0).applyQuaternion(db.quaternion).normalize();
            const { thumb } = getHandVectors(handIdx, side);
            const align = Math.abs(thumb.dot(shaft));
            const faDir = new THREE.Vector3().subVectors(handPos, elbow).normalize();
            const faDot = Math.abs(shaft.dot(faDir));
            const dist = db.position.distanceTo(handPos);
            if (align < 0.9) {
              violations.push(
                `${ex.animId}@${c.toFixed(2)}: ${tag} shaft alignment low=${align.toFixed(2)}`,
              );
            }
            if (faDot > 0.35) {
              violations.push(
                `${ex.animId}@${c.toFixed(2)}: ${tag} shaft skewering forearm |dot|=${faDot.toFixed(2)}`,
              );
            }
            if (dist > 0.025) {
              violations.push(
                `${ex.animId}@${c.toFixed(2)}: ${tag} hand detach ${(dist * 100).toFixed(1)}cm`,
              );
            }
          };
          checkDb(eq.dumbbellL, solved.handL, solved.handR, solved.elbowL, 9, 1, 'dbL');
          checkDb(eq.dumbbellR, solved.handR, solved.handL, solved.elbowR, 10, -1, 'dbR');
        }

        // 4. Zero arm & leg clamp detachments, zero inverted/skipped flat hands, zero backwards knees, exact floor clearance
        const armClampDist = Math.max(
          pose.handL.distanceTo(solved.handL),
          pose.handR.distanceTo(solved.handR),
        );
        if (armClampDist > 0.02) {
          violations.push(
            `${ex.animId}@${c.toFixed(2)}: arm clamp detach ${(armClampDist * 100).toFixed(1)}cm`,
          );
        }
        const upL = new THREE.Vector3(0, 1, 0).applyQuaternion(qShoeL).normalize();
        const upR = new THREE.Vector3(0, 1, 0).applyQuaternion(qShoeR).normalize();
        const rawAnkleL = pose.footL.clone().addScaledVector(upL, ankleHeight);
        const rawAnkleR = pose.footR.clone().addScaledVector(upR, ankleHeight);
        const legClampDist = Math.max(
          Math.max(0, solved.hipL.distanceTo(rawAnkleL) - maxLegReach),
          Math.max(0, solved.hipR.distanceTo(rawAnkleR) - maxLegReach),
        );
        if (legClampDist > 0.01) {
          violations.push(
            `${ex.animId}@${c.toFixed(2)}: leg clamp detach ${(legClampDist * 100).toFixed(1)}cm`,
          );
        }

        const faDirL = new THREE.Vector3().subVectors(solved.handL, solved.elbowL).normalize();
        const faDirR = new THREE.Vector3().subVectors(solved.handR, solved.elbowR).normalize();
        if (
          (pose.handPostureL === 'flat' &&
            pose.handPalmNormalL === undefined &&
            faDirL.y >= -0.35 &&
            solved.handL.y > 0.14) ||
          (pose.handPostureR === 'flat' &&
            pose.handPalmNormalR === undefined &&
            faDirR.y >= -0.35 &&
            solved.handR.y > 0.14)
        ) {
          violations.push(`${ex.animId}@${c.toFixed(2)}: flat hand posture silently skipped`);
        }
        if (pose.handPostureL === 'flat') {
          const palmL = new THREE.Vector3(0, 0, 1).applyQuaternion(qHandL).normalize();
          if (faDirL.dot(palmL) < -0.25) {
            violations.push(
              `${ex.animId}@${c.toFixed(2)}: flat handL inverted faDir.palm=${faDirL.dot(palmL).toFixed(2)}`,
            );
          }
        }
        if (pose.handPostureR === 'flat') {
          const palmR = new THREE.Vector3(0, 0, 1).applyQuaternion(qHandR).normalize();
          if (faDirR.dot(palmR) < -0.25) {
            violations.push(
              `${ex.animId}@${c.toFixed(2)}: flat handR inverted faDir.palm=${faDirR.dot(palmR).toFixed(2)}`,
            );
          }
        }

        // Backwards/flamingo knee check + exact full-vertex floor clearance every 10th frame
        if (i % 10 === 0) {
          const pelFwd = (pose.pelvisForward ?? pose.torsoForward).clone().normalize();
          for (const [kLabel, hip, knee, foot] of [
            ['kneeL', solved.hipL, solved.kneeL, solved.footL],
            ['kneeR', solved.hipR, solved.kneeR, solved.footR],
          ] as const) {
            const v1 = new THREE.Vector3().subVectors(hip, knee).normalize();
            const v2 = new THREE.Vector3().subVectors(foot, knee).normalize();
            const ang = THREE.MathUtils.radToDeg(
              Math.acos(THREE.MathUtils.clamp(v1.dot(v2), -1, 1)),
            );
            if (ang < 150) {
              const patella = v1.add(v2).negate().normalize();
              if (patella.dot(pelFwd) < -0.65) {
                violations.push(
                  `${ex.animId}@${c.toFixed(2)}: ${kLabel} bent backwards patella.pelFwd=${patella.dot(pelFwd).toFixed(2)}`,
                );
              }
            }
          }
          rig.root.updateMatrixWorld(true);
          let minVertY = Infinity;
          rig.root.traverse((obj) => {
            if (obj instanceof THREE.Mesh && obj.visible) {
              const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
              if (!pos) return;
              for (let k = 0; k < pos.count; k++) {
                vertTmp.fromBufferAttribute(pos, k).applyMatrix4(obj.matrixWorld);
                if (vertTmp.y < minVertY) minVertY = vertTmp.y;
              }
            }
          });
          if (minVertY < -0.01) {
            violations.push(
              `${ex.animId}@${c.toFixed(2)}: exact mesh floor clip minY=${(minVertY * 100).toFixed(1)}cm`,
            );
          }
        }

        // 5. High-frequency shoe, forearm & hand smoothness
        if (prevShoeL && prevShoeR && prevHandL && prevHandR && prevForearmL && prevForearmR) {
          const sL = THREE.MathUtils.radToDeg(prevShoeL.angleTo(qShoeL));
          const sR = THREE.MathUtils.radToDeg(prevShoeR.angleTo(qShoeR));
          const hL = THREE.MathUtils.radToDeg(prevHandL.angleTo(qHandL));
          const hR = THREE.MathUtils.radToDeg(prevHandR.angleTo(qHandR));
          const fL = THREE.MathUtils.radToDeg(prevForearmL.angleTo(qForearmL));
          const fR = THREE.MathUtils.radToDeg(prevForearmR.angleTo(qForearmR));
          if (Math.max(sL, sR) > 32) {
            violations.push(
              `${ex.animId}@${c.toFixed(2)}: shoe pop L=${sL.toFixed(1)}deg R=${sR.toFixed(1)}deg`,
            );
          }
          if (Math.max(hL, hR) > 35) {
            violations.push(
              `${ex.animId}@${c.toFixed(2)}: hand snap L=${hL.toFixed(1)}deg R=${hR.toFixed(1)}deg`,
            );
          }
          if (Math.max(fL, fR) > 38) {
            violations.push(
              `${ex.animId}@${c.toFixed(2)}: forearm snap L=${fL.toFixed(1)}deg R=${fR.toFixed(1)}deg`,
            );
          }
        }
        prevShoeL = qShoeL;
        prevShoeR = qShoeR;
        prevHandL = qHandL;
        prevHandR = qHandR;
        prevForearmL = qForearmL;
        prevForearmR = qForearmR;

        // 6. Bilateral mirror symmetry across ALL centered symmetric poses (not only handGripAxis exercises)
        if (
          i % 10 === 0 &&
          Math.abs(pose.pelvis.x) < 0.04 &&
          Math.abs(pose.ribcage.x) < 0.04 &&
          Math.abs(pose.handL.x + pose.handR.x) < 0.04 &&
          Math.abs(pose.handL.y - pose.handR.y) < 0.04 &&
          Math.abs(pose.handL.z - pose.handR.z) < 0.04 &&
          Math.abs(pose.torsoRight.y) < 0.2 &&
          Math.abs(pose.torsoForward.x) < 0.15
        ) {
          const { palm: pL, thumb: tL } = getHandVectors(9, 1);
          const { palm: pR, thumb: tR } = getHandVectors(10, -1);
          const pRmir = new THREE.Vector3(-pR.x, pR.y, pR.z);
          const tRmir = new THREE.Vector3(-tR.x, tR.y, tR.z);
          const palmSym = pL.dot(pRmir);
          const thumbSym = tL.dot(tRmir);
          if (palmSym < 0.7 || thumbSym < 0.7) {
            violations.push(
              `${ex.animId}@${c.toFixed(2)}: bilateral grip mirror broken palmSym=${palmSym.toFixed(2)} thumbSym=${thumbSym.toFixed(2)}`,
            );
          }
        }
      }

      // 7. 50-frame loop wrap-around smoothness (frame 49 -> frame 0)
      if (
        firstShoeL &&
        firstShoeR &&
        firstHandL &&
        firstHandR &&
        firstForearmL &&
        firstForearmR &&
        prevShoeL &&
        prevShoeR &&
        prevHandL &&
        prevHandR &&
        prevForearmL &&
        prevForearmR
      ) {
        const wS = Math.max(
          THREE.MathUtils.radToDeg(prevShoeL.angleTo(firstShoeL)),
          THREE.MathUtils.radToDeg(prevShoeR.angleTo(firstShoeR)),
        );
        const wH = Math.max(
          THREE.MathUtils.radToDeg(prevHandL.angleTo(firstHandL)),
          THREE.MathUtils.radToDeg(prevHandR.angleTo(firstHandR)),
        );
        const wF = Math.max(
          THREE.MathUtils.radToDeg(prevForearmL.angleTo(firstForearmL)),
          THREE.MathUtils.radToDeg(prevForearmR.angleTo(firstForearmR)),
        );
        if (wS > 32 || wH > 35 || wF > 38) {
          violations.push(
            `${ex.animId}: 50-frame wrap snap shoe=${wS.toFixed(1)}deg hand=${wH.toFixed(1)}deg forearm=${wF.toFixed(1)}deg`,
          );
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it('enforces StrongFirst overhead kettlebell orientation, equipment attachment/reset invariants, and contact-first anchors', () => {
    const eq = buildStudioEquipment(true);

    // 1. All 5 overhead kettlebell animations (non-bottoms-up) must rest the cannonball dorsally
    //    behind/outside the wrist/forearm rather than protruding handle-straight-up like a crown.
    const overheadKbChecks: { animId: MovementAnimId; elapsedSec: number }[] = [
      { animId: 'kettlebell_overhead_press', elapsedSec: 0.0 },
      { animId: 'kettlebell_clean_and_press', elapsedSec: 1.8 },
      { animId: 'kettlebell_snatch', elapsedSec: 0.0 },
      { animId: 'turkish_get_up', elapsedSec: 2.2 },
      { animId: 'kettlebell_windmill', elapsedSec: 0.0 },
    ];
    for (const check of overheadKbChecks) {
      eq.hideAll();
      const { pose } = evaluateExerciseAnimation(check.animId, check.elapsedSec, eq);
      expect(eq.kettlebell.visible).toBe(true);
      const handleUpWorld = new THREE.Vector3(0, 1, 0).applyQuaternion(eq.kettlebell.quaternion);
      // Handle must tilt forward (+Z) so the cannonball rests on the dorsal wrist/forearm, not handle.y > 0.85 straight up
      expect(handleUpWorld.y).toBeLessThan(0.65);
      expect(handleUpWorld.z).toBeGreaterThan(0.7);
      // Grip bar (local y = +0.05) must sit cleanly inside handR (< 1cm tolerance)
      const gripWorld = new THREE.Vector3(0, 0.05, 0)
        .applyQuaternion(eq.kettlebell.quaternion)
        .add(eq.kettlebell.position);
      expect(gripWorld.distanceTo(pose.handR)).toBeLessThan(0.01);
    }

    // 2. Neutral-grip pull-up hands must lock onto the extended neutral-grip horns (y=2.22, z=0.13, x=±0.22)
    eq.hideAll();
    const neutralPull = evaluateExerciseAnimation('neutral_grip_pull_up', 1.5, eq);
    expect(neutralPull.pose.handL.distanceTo(new THREE.Vector3(0.22, 2.22, 0.13))).toBeLessThan(
      0.02,
    );
    expect(neutralPull.pose.handR.distanceTo(new THREE.Vector3(-0.22, 2.22, 0.13))).toBeLessThan(
      0.02,
    );

    // 3. Equipment attachment visibility & clean hideAll() reset across stateful props
    eq.hideAll();
    evaluateExerciseAnimation('t_bar_row', 1.5, eq);
    const landmine = eq.use('landmine');
    expect(landmine.tBarHandle.visible).toBe(true);
    eq.hideAll();
    expect(landmine.tBarHandle.visible).toBe(false);

    evaluateExerciseAnimation('rack_pull', 1.5, eq);
    const smith = eq.use('smithRack');
    expect(smith.safetyPins.visible).toBe(true);
    expect(smith.plates.visible).toBe(true);

    eq.hideAll();
    evaluateExerciseAnimation('inverted_row', 1.5, eq);
    expect(smith.plates.visible).toBe(false);
    expect(smith.safetyPins.visible).toBe(false);
    eq.hideAll();
    expect(smith.plates.visible).toBe(true);

    evaluateExerciseAnimation('seal_row', 1.5, eq);
    expect(eq.flatBench.position.y).toBeGreaterThan(0.2);
    eq.hideAll();
    expect(eq.flatBench.position.y).toBe(0);

    evaluateExerciseAnimation('chest_supported_machine_row', 1.5, eq);
    const seatedMach = eq.use('seatedMachine');
    expect(seatedMach.rowBoom.visible).toBe(true);
    eq.hideAll();
    expect(seatedMach.rowBoom.visible).toBe(false);

    // 4. Inverted row & ring row heels must stay grounded (y <= 0.065m)
    for (const rowId of ['inverted_row', 'ring_row'] as const) {
      eq.hideAll();
      const { pose } = evaluateExerciseAnimation(rowId, 1.5, eq);
      expect(pose.footL.y).toBeLessThanOrEqual(0.065);
      expect(pose.footR.y).toBeLessThanOrEqual(0.065);
    }

    // 5. Shrugs must produce visible vertical hand/scapular elevation (>= 8cm)
    for (const shrugId of ['barbell_shrug', 'dumbbell_shrug'] as const) {
      eq.hideAll();
      const topPose = evaluateExerciseAnimation(shrugId, 0.0, eq, 0.0).pose;
      eq.hideAll();
      const botPose = evaluateExerciseAnimation(shrugId, 0.0, eq, 0.5).pose;
      expect(Math.abs(topPose.handL.y - botPose.handL.y)).toBeGreaterThanOrEqual(0.08);
    }
  });

  it('enforces zero equipment floor penetration, anchored landmine pivots, unobstructed wall/machine cameras, and head/hand viewport framing across all 256 exercises', () => {
    const eq = buildStudioEquipment(false);
    eq.ensureAllBuilt();
    const landmine = eq.use('landmine');
    eq.hideAll();
    const alwaysVisTop = new Set(eq.root.children.filter((c) => c.visible));
    const rig = buildFormaRig(false);
    const vTmp = new THREE.Vector3();

    const isVisChain = (obj: THREE.Object3D): boolean => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (!cur.visible) return false;
        cur = cur.parent;
      }
      return true;
    };
    const topChildOf = (obj: THREE.Object3D): THREE.Object3D => {
      let cur = obj;
      while (cur.parent && cur.parent !== eq.root) cur = cur.parent;
      return cur;
    };

    const violations: string[] = [];

    for (const ex of EXERCISE_LIBRARY) {
      for (const c of [0, 0.25, 0.5, 0.75]) {
        eq.hideAll();
        const out = evaluateExerciseAnimation(ex.animId, 0, eq, c);
        const solved = rig.updatePose(out.pose);
        eq.root.updateMatrixWorld(true);

        // 1. Zero equipment floor penetration (excluding studio pedestal meshes)
        eq.root.traverse((obj) => {
          if (obj instanceof THREE.Mesh && isVisChain(obj)) {
            if (alwaysVisTop.has(topChildOf(obj))) return;
            const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
            if (!pos) return;
            const step = Math.max(1, Math.floor(pos.count / 12));
            for (let i = 0; i < pos.count; i += step) {
              vTmp.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
              if (vTmp.y < -0.025) {
                violations.push(
                  `${ex.animId}@${c}: equipment floor clip y=${(vTmp.y * 100).toFixed(1)}cm`,
                );
                return;
              }
            }
          }
        });

        // 2. Exact landmine floor-swivel pivot anchor (bar must never rip out of its socket)
        if (landmine.root.visible) {
          const pivotErr = landmine.bar.position.distanceTo(landmine.basePos);
          if (pivotErr > 0.002) {
            violations.push(
              `${ex.animId}@${c}: landmine pivot detached ${(pivotErr * 100).toFixed(1)}cm`,
            );
          }
        }

        // 3. Head and hand viewport framing across all 4 studio camera angles
        const baseR = ex.cameraRadius ?? 3.2;
        const focusY = ex.focusY ?? 0.9;
        const target = new THREE.Vector3(0, focusY, 0);
        for (const [angleId, preset] of Object.entries(EXERCISE_CAMERA_ANGLES)) {
          const r = baseR * preset.radiusMul;
          const theta =
            angleId === 'side' && ex.sideTheta !== undefined
              ? ex.sideTheta
              : angleId === 'front' && ex.frontTheta !== undefined
                ? ex.frontTheta
                : angleId === 'rear' && ex.rearTheta !== undefined
                  ? ex.rearTheta
                  : preset.theta;
          const cam = new THREE.PerspectiveCamera(36, 1.65, 0.1, 45);
          cam.position.set(
            r * Math.sin(preset.phi) * Math.sin(theta),
            focusY + r * Math.cos(preset.phi),
            r * Math.sin(preset.phi) * Math.cos(theta),
          );
          cam.lookAt(target);
          cam.updateMatrixWorld(true);
          const headTop = solved.head.clone().add(new THREE.Vector3(0, 0.11, 0));
          for (const [lbl, pt] of [
            ['headTop', headTop],
            ['handL', solved.handL],
            ['handR', solved.handR],
          ] as const) {
            const ndc = pt.clone().project(cam);
            if (Math.abs(ndc.x) > 0.96 || Math.abs(ndc.y) > 0.96) {
              violations.push(
                `${ex.animId}@${c} ${angleId}: ${lbl} cropped ndc=(${ndc.x.toFixed(2)},${ndc.y.toFixed(2)})`,
              );
            }
          }
        }
      }
    }

    // 4. Wall exercises must keep Rear preset in front of studio wall plane; seated machines must angle Rear around stack tower
    const byAnim = new Map(EXERCISE_LIBRARY.map((e) => [e.animId, e]));
    for (const wallId of [
      'handstand_push_up',
      'wall_sit',
      'tibialis_raise',
      'wall_angels',
      'knee_to_wall_ankle',
    ] as const) {
      const rearT = byAnim.get(wallId)?.rearTheta;
      expect(rearT).toBeDefined();
      expect(Math.abs(rearT!)).toBeLessThan(Math.PI / 2);
    }
    for (const machId of [
      'machine_chest_press',
      'machine_shoulder_press',
      'chest_supported_machine_row',
      'pec_deck_fly',
      'reverse_pec_deck',
    ] as const) {
      const rearT = byAnim.get(machId)?.rearTheta;
      expect(rearT).toBeDefined();
      expect(Math.abs(Math.abs(rearT!) - Math.PI)).toBeGreaterThan(0.6);
    }
    expect(Math.abs(byAnim.get('leg_press')?.frontTheta ?? 0)).toBeGreaterThan(0.3);

    expect(violations).toEqual([]);
  });

  it('guards Round 3 systemic biomechanical, band, machine-attachment, frame-clearance, and mobile framing invariants', () => {
    const eq = buildStudioEquipment(false);
    eq.ensureAllBuilt();
    const rig = buildFormaRig(false);

    const pointToSegDist2D = (
      px: number,
      py: number,
      ax: number,
      ay: number,
      bx: number,
      by: number,
    ) => {
      const abx = bx - ax;
      const aby = by - ay;
      const lenSq = abx * abx + aby * aby;
      const t =
        lenSq < 1e-8 ? 0 : THREE.MathUtils.clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
      return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
    };

    // 1. Resistance band exact hand-to-hand span & zero torso bisection
    const band = eq.use('resistanceBand');
    for (const bandId of ['band_pull_apart', 'band_dislocate'] as const) {
      for (const c of [0, 0.25, 0.5, 0.75]) {
        const out = evaluateExerciseAnimation(bandId, 0, eq, c);
        const s = rig.updatePose(out.pose);
        eq.root.updateMatrixWorld(true);
        const minX = Math.min(s.handL.x, s.handR.x) - 0.025;
        const maxX = Math.max(s.handL.x, s.handR.x) + 0.025;
        const visSegs = band.segments.filter((seg) => seg.visible);
        expect(visSegs.length).toBeGreaterThanOrEqual(2);
        for (const seg of visSegs) {
          const halfLen = seg.scale.y * 0.5;
          const axis = new THREE.Vector3(0, 1, 0).applyQuaternion(seg.quaternion);
          for (const endSign of [-1, 1]) {
            const pt = seg.position.clone().addScaledVector(axis, endSign * halfLen);
            expect(pt.x).toBeGreaterThanOrEqual(minX);
            expect(pt.x).toBeLessThanOrEqual(maxX);
          }
          if (bandId === 'band_dislocate') {
            // Segment midpoint must clear torso centerline (pelvis <-> ribcage) in YZ by >= 18cm
            const dTorso = pointToSegDist2D(
              seg.position.y,
              seg.position.z,
              s.pelvis.y,
              s.pelvis.z,
              s.ribcage.y,
              s.ribcage.z,
            );
            expect(dTorso).toBeGreaterThanOrEqual(0.18);
          }
        }
      }
    }

    // 2. Seated leg curl / leg extension dual-sided structural pad attachments (no floating pads)
    const legM = eq.use('legExtMachine');
    const lapXs = legM.lapPad.children.map((ch) => ch.position.x);
    expect(lapXs.some((x) => x <= -0.24)).toBe(true);
    expect(lapXs.some((x) => x >= 0.24)).toBe(true);
    const armXs = legM.arm.children.map((ch) => ch.position.x);
    expect(armXs.some((x) => x <= -0.23)).toBe(true);
    expect(armXs.some((x) => x >= 0.23)).toBe(true);

    // 3. Nordic hamstring curl ankle anchor restraint visibility & clean hideAll() reset
    eq.hideAll();
    const nordicOut = evaluateExerciseAnimation('nordic_hamstring_curl', 0, eq, 0.5);
    const nordicAnchor = eq.use('nordicAnchor');
    expect(nordicAnchor.root.visible).toBe(true);
    expect(nordicOut.pose.footL.y).toBeLessThanOrEqual(0.16);
    eq.hideAll();
    expect(nordicAnchor.root.visible).toBe(false);

    // 4. Bar muscle-up zero torso-bar slicing & top support strictly above bar (y = 2.22)
    for (const c of [0, 0.15, 0.25, 0.35, 0.45, 0.5, 0.6, 0.75]) {
      const out = evaluateExerciseAnimation('bar_muscle_up', 0, eq, c);
      const s = rig.updatePose(out.pose);
      const dBar = pointToSegDist2D(2.22, 0, s.pelvis.y, s.pelvis.z, s.ribcage.y, s.ribcage.z);
      expect(dBar).toBeGreaterThanOrEqual(0.12);
    }
    const muTop = rig.updatePose(evaluateExerciseAnimation('bar_muscle_up', 0, eq, 0.58).pose);
    expect(muTop.pelvis.y).toBeGreaterThan(2.25);

    // 5. Inverted row, ring row & SkiErg frame/upright clearance
    const smith = eq.use('smithRack');
    const invOut = evaluateExerciseAnimation('inverted_row', 0, eq, 0.5);
    expect(Math.abs(smith.root.rotation.y - Math.PI)).toBeLessThan(0.05);
    expect(invOut.pose.head.z).toBeLessThan(-0.15);

    for (const c of [0, 0.5]) {
      const rrOut = evaluateExerciseAnimation('ring_row', 0, eq, c);
      expect(rrOut.pose.head.z).toBeLessThan(-0.12);
      const skiOut = evaluateExerciseAnimation('ski_erg', 0, eq, c);
      expect(Math.max(skiOut.pose.handL.z, skiOut.pose.handR.z)).toBeLessThanOrEqual(0.32);
    }

    // 6. Incline dumbbell curl backrest clearance & preacher curl flush cushion contact
    for (const c of [0, 0.5]) {
      const icSolved = rig.updatePose(
        evaluateExerciseAnimation('incline_dumbbell_curl', 0, eq, c).pose,
      );
      expect(Math.abs(icSolved.elbowL.x)).toBeGreaterThanOrEqual(0.2);
      expect(Math.abs(icSolved.elbowR.x)).toBeGreaterThanOrEqual(0.2);
      expect(Math.abs(icSolved.handL.x)).toBeGreaterThanOrEqual(0.24);
    }
    const pcSolved = rig.updatePose(evaluateExerciseAnimation('preacher_curl', 0, eq, 0.5).pose);
    // Distance from elbow to preacher armPad top plane (normal (0, cos 0.72, sin 0.72), pt (0, 0.899, 0.222))
    const padDist =
      (pcSolved.elbowL.y - 0.899) * Math.cos(0.72) + (pcSolved.elbowL.z - 0.222) * Math.sin(0.72);
    expect(padDist).toBeGreaterThanOrEqual(0.0);
    expect(padDist).toBeLessThanOrEqual(0.065);

    // 7. Kettlebell swing StrongFirst deep backswing hike between upper inner thighs
    evaluateExerciseAnimation('kettlebell_swing', 0, eq, 0.5);
    expect(eq.kettlebell.position.z).toBeLessThan(-0.15);

    // 8. Decline bench shins/ankles stay strictly behind lower roller (z = 0.72)
    for (const decId of [
      'decline_barbell_bench_press',
      'decline_dumbbell_press',
      'decline_dumbbell_fly',
      'decline_skull_crusher',
      'decline_sit_up',
    ] as const) {
      const decOut = evaluateExerciseAnimation(decId, 0, eq, 0.25);
      expect(decOut.pose.footL.z).toBeLessThanOrEqual(0.65);
      expect(decOut.pose.footR.z).toBeLessThanOrEqual(0.65);
    }

    // 9. Mobility posture guards (Child's Pose parallel knees, 90/90 flat knees, Pigeon straight rear leg, Prone YTW elevation)
    const cpSolved = rig.updatePose(
      evaluateExerciseAnimation('childs_pose_lat_stretch', 0, eq, 0.5).pose,
    );
    expect(Math.abs(cpSolved.kneeL.x)).toBeLessThan(0.24);
    expect(Math.abs(cpSolved.kneeR.x)).toBeLessThan(0.24);

    for (const c of [0, 0.5]) {
      const n90Solved = rig.updatePose(
        evaluateExerciseAnimation('ninety_ninety_hip_switch', 0, eq, c).pose,
      );
      expect(Math.max(n90Solved.kneeL.y, n90Solved.kneeR.y)).toBeLessThan(0.2);
      expect(n90Solved.kneeL.distanceTo(n90Solved.kneeR)).toBeGreaterThan(0.25);
    }

    const pgSolved = rig.updatePose(evaluateExerciseAnimation('pigeon_stretch', 0, eq, 0.5).pose);
    expect(Math.abs(pgSolved.kneeR.x - pgSolved.hipR.x)).toBeLessThan(0.08);
    expect(pgSolved.head.y).toBeGreaterThan(0.32);

    for (const c of [0, 0.25, 0.5]) {
      const ytwSolved = rig.updatePose(
        evaluateExerciseAnimation('prone_ytwl_raises', 0, eq, c).pose,
      );
      expect(ytwSolved.handL.y).toBeGreaterThanOrEqual(0.34);
      expect(Math.abs(ytwSolved.handL.y - ytwSolved.handR.y)).toBeLessThan(0.005);
      expect(Math.abs(ytwSolved.handL.x + ytwSolved.handR.x)).toBeLessThan(0.005);
    }

    // 10. Mobile portrait aspect framing guard (390x420 studio stage viewport)
    const byAnim = new Map(EXERCISE_LIBRARY.map((e) => [e.animId, e]));
    const mobileTallIds: MovementAnimId[] = [
      'bar_muscle_up',
      'pull_up',
      'kettlebell_snatch',
      'turkish_get_up',
      'burpee',
      'box_jump',
      'band_pull_apart',
      'band_dislocate',
      'jefferson_curl',
      'ski_erg',
      'step_up',
      'dragon_flag',
    ];
    for (const animId of mobileTallIds) {
      const ex = byAnim.get(animId)!;
      const baseR = ex.cameraRadius ?? 3.2;
      const focusY = ex.focusY ?? 0.9;
      const preset = EXERCISE_CAMERA_ANGLES.three_quarter;
      const r = baseR * preset.radiusMul;
      const cam = new THREE.PerspectiveCamera(36, 390 / 420, 0.1, 45);
      cam.position.set(
        r * Math.sin(preset.phi) * Math.sin(preset.theta),
        focusY + r * Math.cos(preset.phi),
        r * Math.sin(preset.phi) * Math.cos(preset.theta),
      );
      cam.lookAt(0, focusY, 0);
      cam.updateMatrixWorld(true);
      for (const c of [0, 0.25, 0.5, 0.75]) {
        const solved = rig.updatePose(evaluateExerciseAnimation(animId, 0, eq, c).pose);
        const headTop = solved.head.clone().add(new THREE.Vector3(0, 0.11, 0));
        const ndc = headTop.project(cam);
        expect(Math.abs(ndc.y)).toBeLessThanOrEqual(0.98);
      }
    }
  });

  it('guards Round 4 systemic cable clearance, kettlebell arc/orbit, crossed pulley, band loop, and posture invariants', () => {
    const eq = buildStudioEquipment(false);
    eq.ensureAllBuilt();
    const rig = buildFormaRig(false);

    // 1. Single-arm cable chest press tower lateral offset clears torso & working shoulder
    evaluateExerciseAnimation('single_arm_cable_chest_press', 0, eq, 0);
    expect(eq.cableTower.position.x).toBeLessThanOrEqual(-0.58);

    // 2. Commando pull-up lateral head-to-bar clearance whenever head rises near bar height (y = 2.22)
    for (let i = 0; i < 20; i++) {
      const c = i / 20;
      const out = evaluateExerciseAnimation('commando_pull_up', 0, eq, c);
      if (out.pose.head.y >= 2.08) {
        expect(Math.abs(out.pose.head.z)).toBeGreaterThanOrEqual(0.14);
      }
    }

    // 3. Seal row wide dumbbell clearance outside bench pad & non-shark-fin elbows
    const sealTop = rig.updatePose(evaluateExerciseAnimation('seal_row', 0, eq, 0).pose);
    expect(Math.abs(sealTop.handL.x)).toBeGreaterThanOrEqual(0.3);
    expect(Math.abs(sealTop.handR.x)).toBeGreaterThanOrEqual(0.3);
    expect(Math.max(sealTop.elbowL.y, sealTop.elbowR.y)).toBeLessThanOrEqual(0.96);

    // 4. Cross-cable rear delt fly forward crossover towers (unobstructed Side view & true X-crossed cables)
    const cross = eq.use('cableCrossover');
    evaluateExerciseAnimation('cable_rear_delt_fly', 0, eq, 0.25);
    expect(cross.root.position.z).toBeGreaterThanOrEqual(0.4);

    // 5. Kettlebell snatch & clean-and-press deep inner-thigh backswing hikes (z <= -0.12)
    const snatchHike = evaluateExerciseAnimation('kettlebell_snatch', 0, eq, 0.5);
    expect(snatchHike.pose.handR.z).toBeLessThanOrEqual(-0.14);
    const cpHike = evaluateExerciseAnimation('kettlebell_clean_and_press', 0, eq, 0);
    expect(cpHike.pose.handR.z).toBeLessThanOrEqual(-0.12);

    // 6. Kettlebell halo skull-clearing 360° orbit (bell center >= 25cm from head center at every phase)
    for (let i = 0; i < 16; i++) {
      const out = evaluateExerciseAnimation('kettlebell_halo', 0, eq, i / 16);
      const bellDist = eq.kettlebell.position.distanceTo(out.pose.head);
      expect(bellDist).toBeGreaterThanOrEqual(0.25);
    }

    // 7. Supine figure-4 glute stretch: crossed ankle clears right knee & both hands clasp behind right thigh
    for (const c of [0, 0.5]) {
      const f4 = rig.updatePose(
        evaluateExerciseAnimation('figure_four_glute_stretch', 0, eq, c).pose,
      );
      expect(f4.footL.distanceTo(f4.kneeR)).toBeGreaterThanOrEqual(0.08);
      expect(Math.abs(f4.handL.x - f4.handR.x)).toBeLessThanOrEqual(0.2);
    }

    // 8. Cable external rotation forward pulley plane (z >= 0.20 clears abdomen across entire gate swing)
    evaluateExerciseAnimation('cable_external_rotation', 0, eq, 0);
    expect(eq.cableTower.position.z).toBeGreaterThanOrEqual(0.2);

    // 9. Prone Y-T-W scapular raises: true straight-arm reach on Y (0.00) & T (0.25) with zero elbow spike
    for (const c of [0, 0.25]) {
      const ytw = rig.updatePose(evaluateExerciseAnimation('prone_ytwl_raises', 0, eq, c).pose);
      expect(ytw.shoulderL.distanceTo(ytw.handL)).toBeGreaterThanOrEqual(0.5);
      expect(ytw.elbowL.y).toBeLessThanOrEqual(0.4);
    }

    // 10. Banded clamshell closed 4-segment mini-band loop around distal thighs
    const band = eq.use('resistanceBand');
    evaluateExerciseAnimation('banded_clamshell', 0, eq, 0);
    expect(band.segments.filter((s) => s.visible).length).toBe(4);

    // 11. Lying leg curl knee-aligned pivot & single-arm cable pushdown full elbow ROM
    evaluateExerciseAnimation('lying_leg_curl', 0, eq, 0);
    expect(eq.legCurlArm.position.y).toBeGreaterThanOrEqual(0.52);
    const pdTop = evaluateExerciseAnimation('single_arm_cable_pushdown', 0, eq, 0.5).pose.handR.y;
    const pdBot = evaluateExerciseAnimation('single_arm_cable_pushdown', 0, eq, 0).pose.handR.y;
    expect(pdTop - pdBot).toBeGreaterThanOrEqual(0.36);
  });

  it('enforces reference-grounded tempo calibration, zero capsule torso/head self-clipping, and zero planted contact drift across all 256 exercises', () => {
    const eq = buildStudioEquipment(false);
    eq.ensureAllBuilt();
    const rig = buildFormaRig(false);

    // 1. All 256 exercises have cycleUnit-aware rep durations & valid biomechanical tempo curves
    const manifestPath = path.resolve(__dirname, '..', 'public', 'studio3d', 'manifest.json');
    const manifest = existsSync(manifestPath)
      ? (JSON.parse(readFileSync(manifestPath, 'utf8')) as ShanimManifest)
      : null;

    let v2ManifestCount = 0;
    for (const ex of EXERCISE_LIBRARY) {
      const dur = REFERENCE_REP_DURATION_SEC[ex.animId];
      const unit = EXERCISE_CYCLE_UNITS[ex.animId];
      expect(unit).toBeDefined();
      expect(Number.isFinite(dur)).toBe(true);
      expect(dur).toBeGreaterThanOrEqual(0.4);
      expect(dur).toBeLessThanOrEqual(12.0);

      const entry = manifest?.exercises[ex.animId];
      if (entry && entry.status !== 'RETAINED_V1') {
        v2ManifestCount++;
        expect(dur).toBeCloseTo(entry.durationSec, 3);
        if (entry.cycleUnit) {
          expect(unit).toBe(entry.cycleUnit);
        }
        const [minSec, maxSec] = getCycleUnitCadenceBounds(ex.animId, unit);
        expect(dur).toBeGreaterThanOrEqual(minSec);
        expect(dur).toBeLessThanOrEqual(maxSec);
      } else {
        expect(dur).toBeGreaterThanOrEqual(0.7);
        expect(dur).toBeLessThanOrEqual(5.0);
      }
    }

    if (manifest) {
      expect(v2ManifestCount).toBeGreaterThanOrEqual(253);
    }

    // M6 cadence anomaly regressions: fast rhythmic cardio/jumping/cycling restored & TGU expanded
    expect(REFERENCE_REP_DURATION_SEC.cardio_run).toBeLessThanOrEqual(1.05);
    expect(REFERENCE_REP_DURATION_SEC.cardio_bike).toBeLessThanOrEqual(1.1);
    expect(REFERENCE_REP_DURATION_SEC.assault_air_bike).toBeLessThanOrEqual(1.15);
    expect(REFERENCE_REP_DURATION_SEC.jump_rope).toBeLessThanOrEqual(0.85);
    expect(REFERENCE_REP_DURATION_SEC.jumping_jack).toBeLessThanOrEqual(1.35);
    expect(REFERENCE_REP_DURATION_SEC.mountain_climber).toBeLessThanOrEqual(1.3);
    expect(REFERENCE_REP_DURATION_SEC.high_knees).toBeLessThanOrEqual(1.1);
    expect(REFERENCE_REP_DURATION_SEC.battle_rope_waves).toBeLessThanOrEqual(1.25);
    expect(REFERENCE_REP_DURATION_SEC.incline_treadmill_walk).toBeLessThanOrEqual(1.5);
    expect(REFERENCE_REP_DURATION_SEC.turkish_get_up).toBeGreaterThanOrEqual(6.0);
    const archetypes: TempoArchetype[] = [
      'strength_controlled',
      'hypertrophy_stretch',
      'explosive_ballistic',
      'plyo_rhythmic',
      'mobility_flow',
      'isometric_breathe',
    ];
    for (const arch of archetypes) {
      expect(evaluateBiomechanicalRepCurve(0, arch).depth).toBeCloseTo(0, 5);
      expect(evaluateBiomechanicalRepCurve(0.5, arch).depth).toBeGreaterThanOrEqual(0.98);
    }

    // 2. 24-frame capsule self-collision & planted contact-drift audit across all 256 exercises
    const segToSegDist = (
      a: THREE.Vector3,
      b: THREE.Vector3,
      c: THREE.Vector3,
      d: THREE.Vector3,
    ) => {
      const u = new THREE.Vector3().subVectors(b, a);
      const v = new THREE.Vector3().subVectors(d, c);
      const w = new THREE.Vector3().subVectors(a, c);
      const aDot = u.dot(u);
      const bDot = u.dot(v);
      const cDot = v.dot(v);
      const dDot = u.dot(w);
      const eDot = v.dot(w);
      const D = aDot * cDot - bDot * bDot;
      const EPS = 1e-7;
      let sN = 0;
      let sD = D;
      let tN = 0;
      let tD = D;
      if (D < EPS) {
        sN = 0;
        sD = 1;
        tN = eDot;
        tD = cDot;
      } else {
        sN = bDot * eDot - cDot * dDot;
        tN = aDot * eDot - bDot * dDot;
        if (sN < 0) {
          sN = 0;
          tN = eDot;
          tD = cDot;
        } else if (sN > sD) {
          sN = sD;
          tN = eDot + bDot;
          tD = cDot;
        }
      }
      if (tN < 0) {
        tN = 0;
        if (-dDot < 0) sN = 0;
        else if (-dDot > aDot) sN = sD;
        else {
          sN = -dDot;
          sD = aDot;
        }
      } else if (tN > tD) {
        tN = tD;
        if (-dDot + bDot < 0) sN = 0;
        else if (-dDot + bDot > aDot) sN = sD;
        else {
          sN = -dDot + bDot;
          sD = aDot;
        }
      }
      const sc = Math.abs(sN) < EPS ? 0 : sN / sD;
      const tc = Math.abs(tN) < EPS ? 0 : tN / tD;
      return w.addScaledVector(u, sc).addScaledVector(v, -tc).length();
    };

    const STEPS = 24;
    const violations: string[] = [];

    for (const ex of EXERCISE_LIBRARY) {
      const footLPos: THREE.Vector3[] = [];
      const footRPos: THREE.Vector3[] = [];
      const handLPos: THREE.Vector3[] = [];
      const handRPos: THREE.Vector3[] = [];
      const flatLFlags: boolean[] = [];
      const flatRFlags: boolean[] = [];

      for (let i = 0; i < STEPS; i++) {
        const c = i / STEPS;
        eq.hideAll();
        const out = evaluateExerciseAnimation(ex.animId, 0, eq, c);
        const s = rig.updatePose(out.pose);

        footLPos.push(s.footL.clone());
        footRPos.push(s.footR.clone());
        handLPos.push(s.handL.clone());
        handRPos.push(s.handR.clone());
        flatLFlags.push(out.pose.handPostureL === 'flat');
        flatRFlags.push(out.pose.handPostureR === 'flat');

        const torsoBot = s.pelvis.clone().lerp(s.ribcage, 0.15);
        const torsoTop = s.pelvis.clone().lerp(s.ribcage, 0.85);
        if (
          segToSegDist(s.elbowL, s.handL, torsoBot, torsoTop) < 0.115 ||
          segToSegDist(s.elbowR, s.handR, torsoBot, torsoTop) < 0.115
        ) {
          violations.push(`${ex.animId}@${c.toFixed(2)}: forearm-torso self-clip`);
          break;
        }
        if (
          segToSegDist(s.elbowL, s.handL, s.head, s.head) < 0.095 ||
          segToSegDist(s.elbowR, s.handR, s.head, s.head) < 0.095
        ) {
          violations.push(`${ex.animId}@${c.toFixed(2)}: arm-head self-clip`);
          break;
        }
      }

      const checkFootDrift = (pts: THREE.Vector3[], label: string) => {
        const grounded = pts.filter((pt) => pt.y <= 0.03);
        if (grounded.length >= Math.floor(STEPS * 0.85)) {
          const p0 = grounded[0];
          const maxDrift = Math.max(...grounded.map((pt) => Math.hypot(pt.x - p0.x, pt.z - p0.z)));
          if (maxDrift > 0.035) {
            violations.push(
              `${ex.animId}: ${label} planted drift ${(maxDrift * 100).toFixed(1)}cm`,
            );
          }
        }
      };
      checkFootDrift(footLPos, 'footL');
      checkFootDrift(footRPos, 'footR');

      const checkHandDrift = (pts: THREE.Vector3[], flats: boolean[], label: string) => {
        const planted = pts.filter((pt, idx) => flats[idx] && pt.y <= 0.08);
        if (planted.length >= Math.floor(STEPS * 0.85)) {
          const p0 = planted[0];
          const maxDrift = Math.max(...planted.map((pt) => pt.distanceTo(p0)));
          if (maxDrift > 0.03) {
            violations.push(
              `${ex.animId}: ${label} flat-hand drift ${(maxDrift * 100).toFixed(1)}cm`,
            );
          }
        }
      };
      checkHandDrift(handLPos, flatLFlags, 'handL');
      checkHandDrift(handRPos, flatRFlags, 'handR');
    }

    expect(violations).toEqual([]);
  });
});
