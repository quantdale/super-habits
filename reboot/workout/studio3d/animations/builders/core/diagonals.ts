import * as THREE from 'three';
import {
  keyframes,
  positionCableStrands,
  toTowerLocal,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  bandFromTower,
  cableToHand,
  clamp,
  frame,
  handTo,
  lerp,
  mix,
  placeTower,
  plant,
  SIDES,
  sideToSide,
  sign,
  vec,
  type CoreMove,
  type Phase,
} from '@/reboot/workout/studio3d/animations/builders/core/kit';
import {
  barTo,
  holdAt,
  meet,
  stance,
} from '@/reboot/workout/studio3d/animations/builders/core/standing';

/** One-arm diagonals across the body, a two-hand paddle pull, and standing landmine arcs. */

/** Straps the cuff round the right wrist and runs the cable to it. */
function cuffWrist(eq: EquipmentSet, pose: RigPose, pulleyY: number) {
  const { elbow, hand } = solveArm(pose, 'R');
  const pulley = vec(0, pulleyY, pulleyY > 1.9 ? 0.76 : 0.98);
  const at = toTowerLocal(eq, elbow.clone().lerp(hand, 0.72));
  const along = toTowerLocal(eq, elbow).sub(toTowerLocal(eq, hand)).normalize();
  const pull = pulley.clone().sub(at);
  const front = pull.addScaledVector(along, -pull.dot(along)).normalize();
  eq.cableCuff.visible = true;
  eq.cableCuff.position.copy(at);
  eq.cableCuff.quaternion.setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(vec().crossVectors(along, front), along, front),
  );
  positionCableStrands(eq.cableStrands, [pulley, at.clone().addScaledVector(front, 0.08)]);
}

type Diagonal = {
  /** The end the load is pulled to: up and out, or down to the other hip. */
  finish: 'high' | 'low';
  hold: 'cuff' | 'handle' | 'band';
  pulley: number;
  /** Turns with the arm out of a closed stance instead of staying square. */
  uncoil?: boolean;
  /** Finishes with a bent elbow, the way a hitting arm is cocked. */
  cocked?: boolean;
};

/** The right hand travels between the left hip and a high, open reach on its own side. */
const diagonal =
  ({ finish, hold, pulley, uncoil, cocked }: Diagonal): CoreMove =>
  (ctx) => {
    const { depth, eq } = ctx;
    const up = finish === 'high' ? depth : 1 - depth;
    const turn = uncoil ? lerp(0.6, -0.35, up) : 0;
    const pose = stance(eq, 'stand', { chest: turn, hips: turn * 0.5, dip: 0.15 });
    if (uncoil) {
      plant(pose, 'R', vec(0.02, 0.004, 0.3), vec(0.3, 0, 1), vec(0.55, 0, 0.83));
      plant(pose, 'L', vec(0.17, 0.004, -0.12), vec(0.4, 0, 1), vec(0.75, 0, 0.66));
    }
    const hip = vec(0.2, pose.pelvis.y + 0.05, 0.23);
    const high = cocked ? vec(-0.47, 1.62, -0.02) : vec(-0.5, 1.68, 0.16);
    const front = vec(-0.06, 1.24, 0.47);
    // Swings out in front of the chest rather than through it.
    const bow = front
      .clone()
      .multiplyScalar(2)
      .addScaledVector(hip, -0.5)
      .addScaledVector(high, -0.5);
    const at = mix(mix(hip, bow, up), mix(bow, high, up), up);
    handTo(
      pose,
      'R',
      at,
      mix(vec(-0.7, -0.4, 0.1), cocked ? vec(-1, -0.4, 0) : vec(-0.7, -0.5, -0.3), up),
      hold === 'cuff' ? 'neutral' : 'grip',
    );
    handTo(pose, 'L', vec(0.19, pose.pelvis.y + 0.07, -0.03), vec(1, 0.1, -0.35), 'neutral');
    // Pulled back toward the start: from the left for a high finish, from the right for a low one.
    placeTower(
      eq,
      finish === 'high' ? 'left' : 'right',
      vec(0, 0, cocked ? 0.42 : 0.12),
      0.2 + 0.4 * depth,
    );
    if (hold === 'cuff') cuffWrist(eq, pose, pulley);
    else if (hold === 'band') bandFromTower(eq, pulley, pose.handR);
    else cableToHand(eq, pulley, pose.handR);
    return frame(ctx, pose, 0.45 + 0.55 * depth);
  };

/** Two hands stacked as on a paddle: long reach high in front, hinge, hands out past the hip. */
const paddle: CoreMove = (ctx) => {
  const { cycle01: c, eq } = ctx;
  const pull = keyframes(c, [
    [0, 0],
    [0.08, 0],
    [0.5, 1],
    [0.62, 1],
    [0.95, 0],
  ]);
  const pose = stance(eq, 'stand', {
    chest: 0.4 * pull,
    hips: 0.12 * pull,
    dip: lerp(0.35, 1, pull),
  });
  const top = meet(pose, 0.05, 0.62, 0.47);
  const exit = vec(0.36, pose.pelvis.y + 0.04, 0.12);
  const at = mix(top, exit, pull).add(vec(0.03, 0, 0.14).multiplyScalar(Math.sin(pull * Math.PI)));
  holdAt(pose, at, 0.045);
  placeTower(eq, 'front', vec(0, 0, 0.1), 0.2 + 0.4 * pull);
  bandFromTower(eq, 2.02, at);
  const phase: Phase = c < 0.08 || c > 0.95 ? 0 : c < 0.42 ? 1 : c < 0.62 ? 2 : 3;
  return frame(ctx, pose, 0.45 + 0.55 * pull, phase);
};

type Arc = {
  /** Height of the bar's end beside the hip, and over the top. */
  low: number;
  high: number;
  /** Knee and hip bend beside the hip. */
  dip: number;
  /** Never stops at the hips. */
  flowing?: boolean;
};

/** Hip to hip over the top, the far foot turning with the hips. */
const pivotArc =
  ({ low, high, dip, flowing }: Arc): CoreMove =>
  (ctx) => {
    const { cycle01: c, eq } = ctx;
    const side = sideToSide(c);
    const swing = flowing ? -Math.cos(c * Math.PI * 2) : side.swing;
    const phase: Phase = flowing
      ? c < 0.12 || c > 0.9
        ? 0
        : c < 0.3
          ? 1
          : c < 0.42
            ? 2
            : 3
      : side.phase;
    const down = clamp(Math.abs(swing) ** 1.6, 0, 1);
    const pose = stance(eq, 'stand', {
      chest: swing * 0.62,
      hips: swing * 0.42,
      dip: lerp(0.1, dip, down),
    });
    const tip = barTo(eq, swing * 0.42, lerp(high, low, down), 1.4);
    holdAt(pose, tip, 0.045);
    for (const which of SIDES) {
      pose[`elbowPole${which}`]
        .copy(pose.torsoRight)
        .multiplyScalar(-sign(which))
        .add(vec(0, 0.1, 0));
    }
    return frame(ctx, pose, 0.55 + 0.45 * down, phase);
  };

export const DIAGONAL_DRILLS = {
  cuff_up: diagonal({ finish: 'high', hold: 'cuff', pulley: 0.2 }),
  cuff_down: diagonal({ finish: 'low', hold: 'cuff', pulley: 2.02 }),
  backhand: diagonal({ finish: 'high', hold: 'band', pulley: 0.45, uncoil: true }),
  hitting_arm: diagonal({ finish: 'high', hold: 'handle', pulley: 0.2, cocked: true }),
  paddle,
} satisfies Record<string, CoreMove>;

export const LANDMINE_DRILLS = {
  pivot_power: pivotArc({ low: 0.95, high: 1.32, dip: 0.5 }),
  pivot_flow: pivotArc({ low: 0.84, high: 1.42, dip: 0.6, flowing: true }),
  ground_arc: pivotArc({ low: 0.72, high: 1.42, dip: 1.15 }),
} satisfies Record<string, CoreMove>;

export type DiagonalDrill = keyof typeof DIAGONAL_DRILLS;
export type LandmineDrill = keyof typeof LANDMINE_DRILLS;
