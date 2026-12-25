import type * as THREE from 'three';
import {
  applyBarGrip,
  keyframes,
  positionSegmentBetween,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  arm,
  breath,
  frame,
  handTo,
  plant,
  SIDES,
  sign,
  trunk,
  vec,
  type Phase,
} from '@/reboot/workout/studio3d/animations/builders/core/kit';
import { march, walk } from '@/reboot/workout/studio3d/animations/builders/core/carries';

/** Holds and walks under the strongman yoke. */

function yoke(eq: EquipmentSet, y: number, z: number, height = 1) {
  const { root, frame: beam } = eq.use('strongmanYoke');
  root.position.set(0, y, z);
  beam.scale.y = height;
  for (const side of SIDES) {
    const { root: plate } = eq.use(side === 'L' ? 'weightPlate' : 'weightPlateR');
    plate.position.set(sign(side) * 0.77, y - 0.86 * height, z);
    plate.rotation.y = Math.PI / 2;
  }
}

/** Beam on the shelf of the upper back, hands pushing the uprights apart. */
function underYoke(eq: EquipmentSet, pose: RigPose) {
  const y = pose.ribcage.y + 0.055;
  const z = pose.ribcage.z - 0.1;
  yoke(eq, y, z);
  for (const side of SIDES) {
    const s = sign(side);
    handTo(pose, side, vec(s * 0.605, y - 0.13, z + 0.045), vec(s * 0.2, -0.8, -0.4));
    pose[`handPosture${side}`] = 'flat';
    pose[`handPalmNormal${side}`] = vec(-s, 0, 0);
    pose[`handForward${side}`] = vec(0, 1, 0.2).normalize();
  }
}

function zercherYoke(eq: EquipmentSet, pose: RigPose) {
  for (const side of SIDES) {
    const s = sign(side);
    arm(pose, side, vec(s * 0.12, -0.88, 0.5), vec(-s * 0.4, 0.82, 0.42), 'fist');
  }
  const crook = solveArm(pose, 'L').elbow.lerp(solveArm(pose, 'R').elbow, 0.5);
  yoke(eq, crook.y + 0.072, crook.z + 0.035, 0.75);
}

const footfalls = (cycle01: number): Phase =>
  cycle01 < 0.25 ? 0 : cycle01 < 0.5 ? 1 : cycle01 < 0.75 ? 2 : 3;

/** Barbell across the upper back with a kettlebell swinging from a band on each sleeve. */
function chaosBar(eq: EquipmentSet, pose: RigPose, cycle01: number) {
  const y = pose.ribcage.y + 0.055;
  const z = pose.ribcage.z - 0.1;
  for (const side of SIDES) {
    const s = sign(side);
    handTo(pose, side, vec(s * 0.36, y, z), vec(s * 0.35, -0.9, -0.3));
  }
  applyBarGrip(pose, 'pronated');
  eq.barbell.visible = true;
  eq.barbell.position.set(0, y, z);
  const { segments } = eq.use('resistanceBand');
  segments.forEach((segment) => (segment.visible = false));
  SIDES.forEach((side, i) => {
    const phase = cycle01 * Math.PI * 2 + i * 1.9;
    const top = vec(sign(side) * 0.93, y, z);
    const low = top
      .clone()
      .add(vec(0.05 * Math.sin(phase), -0.5 - 0.03 * Math.cos(phase * 2), 0.09 * Math.cos(phase)));
    positionSegmentBetween(segments[i], low, top);
    const root: THREE.Object3D = side === 'L' ? eq.kettlebell : eq.use('kettlebellR').root;
    const up = top.sub(low).normalize();
    root.visible = true;
    root.quaternion.setFromUnitVectors(vec(0, 1, 0), up);
    root.position.copy(low).addScaledVector(up, -0.05);
  });
}

export type Timed = { loop: number; evaluate: ExerciseEvaluator };

export const YOKE_MOVES = {
  yoke_hold: {
    loop: 5,
    evaluate: (ctx) => {
      // Set on the shelf, picked, held, and eased back to the start of the next hold.
      const up = keyframes(ctx.cycle01, [
        [0, 0],
        [0.1, 0],
        [0.28, 1],
        [0.84, 1],
        [1, 0],
      ]);
      const pose = trunk(vec(0, 0.832 + 0.034 * up + breath(ctx.cycle01), 0), vec(0, 1, 0.03), {
        gaze: vec(0, 0, 1),
      });
      for (const side of SIDES) {
        const s = sign(side);
        plant(pose, side, vec(s * 0.14, 0, 0), vec(s * 0.2, 0, 1), vec(s * 0.2, 0, 1));
      }
      underYoke(ctx.eq, pose);
      const { cycle01: c } = ctx;
      return frame(ctx, pose, 0.75 + 0.2 * up, c < 0.1 ? 0 : c < 0.28 ? 1 : c < 0.84 ? 2 : 3);
    },
  },
  yoke_walk: {
    loop: 1.15,
    evaluate: (ctx) => {
      const pose = walk(ctx.eq, ctx.cycle01, 0.62);
      underYoke(ctx.eq, pose);
      return frame(ctx, pose, 0.9, footfalls(ctx.cycle01));
    },
  },
  yoke_march: {
    loop: 4.4,
    evaluate: (ctx) => {
      const pose = march(ctx.eq, ctx.cycle01);
      underYoke(ctx.eq, pose);
      return frame(ctx, pose, 0.9, footfalls(ctx.cycle01));
    },
  },
  zercher_yoke_walk: {
    loop: 1.4,
    evaluate: (ctx) => {
      const pose = walk(ctx.eq, ctx.cycle01, 0.7);
      zercherYoke(ctx.eq, pose);
      return frame(ctx, pose, 0.9, footfalls(ctx.cycle01));
    },
  },
  chaos_bar_walk: {
    loop: 2.2,
    evaluate: (ctx) => {
      const pose = walk(ctx.eq, ctx.cycle01, 0.6);
      chaosBar(ctx.eq, pose, ctx.cycle01);
      return frame(ctx, pose, 0.85, footfalls(ctx.cycle01));
    },
  },
} satisfies Record<string, Timed>;
