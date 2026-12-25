import type * as THREE from 'three';
import {
  applyBarGrip,
  applyThumbGrip,
  keyframes,
  positionBandBetween,
  positionBarBetween,
  positionKettlebellAtHand,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  ahead,
  alternate,
  arm,
  ARM,
  behind,
  breath,
  clamp,
  frame,
  handTo,
  leg,
  LEG,
  lerp,
  MAT,
  mix,
  onToes,
  palm,
  plant,
  reach,
  shoulderOf,
  SIDES,
  sideToSide,
  sign,
  standOnToes,
  trunk,
  vec,
  type CoreMove,
  type Phase,
  type Side,
} from '@/reboot/workout/studio3d/animations/builders/core/kit';

// ---------------------------------------------------------------------------
// Rollouts
// ---------------------------------------------------------------------------

export type RolloutMove =
  'standing' | 'standing_negative' | 'single_arm' | 'diagonal' | 'barbell' | 'ball';

const KNEE = vec(0, MAT + 0.062, -0.5);
const both = (action: (side: Side, s: number) => void) =>
  SIDES.forEach((side) => action(side, sign(side)));

/** How far ahead of the shoulder a straight arm meets something at height `y`. */
export const armSpan = (shoulderY: number, y: number, length = ARM) => {
  const drop = clamp(shoulderY - y, -length + 0.02, length - 0.02);
  return Math.sqrt(length * length - drop * drop);
};

/**
 * Kneeling body: hips and shoulders glide forward together. `turn` steers it sideways, `round`
 * hunches the back.
 */
export function kneelingRollout(depth: number, turn = 0, round = 0) {
  const thigh = lerp(1.62, 0.5, depth);
  const spine = lerp(0.3, 0.02, depth);
  const swing = (v: THREE.Vector3) => v.applyAxisAngle(vec(0, 1, 0), turn);
  const pelvis = KNEE.clone().addScaledVector(swing(ahead(thigh)), 0.42);
  const pose = trunk(pelvis, swing(ahead(spine + 0.12 + round)), {
    upper: swing(ahead(spine - lerp(0.18, 0.06, depth) - round)),
    neck: swing(ahead(spine - 0.05)),
    right: swing(vec(-1, 0, 0)),
    gaze: swing(ahead(-1)),
  });
  both((side, s) =>
    plant(
      pose,
      side,
      vec(s * 0.1, MAT + 0.06, KNEE.z - 0.46),
      vec(0, -1, 0.35),
      vec(0, -0.35, -0.94),
    ),
  );
  return { pose, forward: swing(vec(0, 0, 1)), across: swing(vec(1, 0, 0)) };
}

/** From a pike over the feet to a long line on the toes, or down to the knees on the way back. */
export function standingRollout(out: number, kneel: number) {
  const tip = -0.72;
  const toes = onToes(tip, lerp(0.08, 1.05, Math.max(out, kneel)));
  const legAngle = lerp(1.6, 0.13, out);
  const long = vec(0, toes.y, toes.z).addScaledVector(ahead(legAngle), LEG - 0.01);
  const knees = vec(0, MAT + 0.48, toes.z + 0.4);
  const pelvis = mix(long, knees, kneel);
  const spine = lerp(lerp(-0.98, 0.06, out), 0.28, kneel);
  const pose = trunk(pelvis, ahead(spine + 0.1), {
    upper: ahead(spine - 0.06),
    neck: ahead(spine - 0.1),
    gaze: ahead(spine - 1.1),
  });
  both((side, s) => {
    standOnToes(pose, side, s * 0.1, toes);
    pose[`kneePole${side}`].set(0, -1, 0.35);
  });
  return pose;
}

export const rolloutMove =
  (move: RolloutMove): CoreMove =>
  (ctx) => {
    const { cycle01, depth, eq } = ctx;
    eq.floorMat.visible = true;
    const effort = 0.4 + 0.6 * depth;

    if (move === 'ball') {
      const pelvis = KNEE.clone().addScaledVector(ahead(lerp(1.5, 0.78, depth)), 0.42);
      const lean = lerp(1.12, 0.62, depth);
      const pose = trunk(pelvis, ahead(lean), { neck: ahead(lean - 0.1) });
      both((side, s) =>
        plant(
          pose,
          side,
          vec(s * 0.1, MAT + 0.06, KNEE.z - 0.46),
          vec(0, -1, 0.35),
          vec(0, -0.35, -0.94),
        ),
      );
      const ballZ = lerp(0.18, 0.5, depth);
      const ball = eq.use('swissBall').root;
      ball.position.set(0, 0.32, ballZ);
      ball.rotation.x = (ballZ - 0.18) / 0.32;
      const contact = lerp(0.12, -0.12, depth);
      both((side, s) => {
        const elbow = vec(s * 0.17, 0.7, ballZ + contact - 0.06);
        if (depth < 0.999) elbow.y += (1 - depth) * 0.05;
        const from = shoulderOf(pose, side);
        const upper = elbow.sub(from);
        arm(
          pose,
          side,
          upper,
          mix(vec(-s * 0.3, -0.42, 1), vec(-s * 0.3, -0.02, 1), depth),
          'fist',
        );
      });
      return frame(ctx, pose, effort);
    }

    if (move === 'standing' || move === 'standing_negative') {
      const { root: wheel, wheel: roller } = eq.use('abWheel');
      const negative = move === 'standing_negative';
      const out = negative
        ? keyframes(cycle01, [
            [0, 0],
            [0.5, 1],
            [0.58, 1],
            [0.82, 0.5],
            [0.98, 0],
          ])
        : depth;
      const kneel = negative
        ? keyframes(cycle01, [
            [0, 0],
            [0.56, 0],
            [0.68, 0.72],
            [0.78, 1],
            [0.98, 0],
          ])
        : 0;
      const pose = standingRollout(out, kneel);
      const y = MAT + 0.094;
      const s = shoulderOf(pose, 'L');
      const z = s.z + armSpan(s.y, y, ARM - 0.004);
      wheel.position.set(0, y, z);
      roller.rotation.x = z / 0.092;
      both((side, sx) => handTo(pose, side, vec(sx * 0.12, y, z), vec(sx, 0.2, -0.3), 'grip'));
      applyBarGrip(pose, 'pronated');
      if (!negative) return frame(ctx, pose, effort);
      const phase: Phase = cycle01 < 0.5 ? 0 : cycle01 < 0.58 ? 1 : cycle01 < 0.78 ? 2 : 3;
      return frame(ctx, pose, 0.35 + 0.65 * out * (1 - kneel), phase);
    }

    // Kneeling versions with a wheel or a loaded bar.
    const turns = alternate(cycle01);
    const diagonal = move === 'diagonal';
    const roll = diagonal ? Math.max(turns.a, turns.b) : depth;
    // Left first, then right; the wheel runs out along the angle and back along it.
    const turn = diagonal ? (turns.a > 0 ? 1 : -1) * 0.4 * Math.min(1, roll * 1.6) : 0;
    const { pose, forward, across } = kneelingRollout(roll, turn);
    const wheelY = move === 'barbell' ? 0.206 : MAT + 0.094;
    const centre = shoulderOf(pose, 'L').lerp(shoulderOf(pose, 'R'), 0.5);
    const span = armSpan(centre.y, wheelY, move === 'barbell' ? ARM - 0.002 : ARM - 0.006);
    const at = centre.clone().addScaledVector(forward, span).setY(wheelY);

    if (move === 'barbell') {
      eq.barbell.visible = true;
      both((side, s) =>
        handTo(pose, side, at.clone().add(vec(s * 0.2, 0, 0)), vec(s, 0.2, -0.3), 'grip'),
      );
      positionBarBetween(eq.barbell, pose.handR, pose.handL);
      eq.barbell.rotateX(at.z / 0.205);
      applyBarGrip(pose, 'pronated');
      return frame(ctx, pose, effort);
    }

    const { root: wheel, wheel: roller } = eq.use('abWheel');
    wheel.position.copy(at);
    wheel.rotation.y = turn;
    roller.rotation.x = at.z / 0.092;
    if (move === 'single_arm') {
      handTo(pose, 'R', at.clone().add(vec(-0.12, 0, 0)), vec(-1, 0.2, -0.3), 'grip');
      wheel.position.x = pose.handR.x + 0.12;
      const lowBack = pose
        .spineMid!.clone()
        .addScaledVector(pose.torsoForward, -0.14)
        .add(vec(0.02, 0, -0.04));
      handTo(pose, 'L', lowBack, vec(1, 0.4, -0.1));
      applyBarGrip(pose, 'pronated');
      return frame(ctx, pose, effort);
    }
    both((side, s) =>
      handTo(pose, side, at.clone().addScaledVector(across, s * 0.12), vec(s, 0.2, -0.3), 'grip'),
    );
    applyBarGrip(pose, 'pronated', across);
    return frame(ctx, pose, 0.4 + 0.6 * roll, turns.phase);
  };

// ---------------------------------------------------------------------------
// Bird dogs (hands and knees)
// ---------------------------------------------------------------------------

export type QuadMove = 'elbow_to_knee' | 'hold' | 'banded';

export const quadMove =
  (move: QuadMove): CoreMove =>
  (ctx) => {
    const { cycle01, depth, eq } = ctx;
    eq.floorMat.visible = true;
    const crunch = move === 'elbow_to_knee' ? depth : 0;
    const extend = move === 'banded' ? depth : 1 - crunch;
    const hipZ = -0.2;
    const pelvis = vec(0, MAT + 0.482 + breath(cycle01), hipZ);
    const pose = trunk(pelvis, ahead(0.06 + 0.34 * crunch), {
      upper: ahead(0.06 - 0.34 * crunch),
      neck: ahead(0.06 - 0.75 * crunch),
      gaze: vec(0, -1, 0.3 - crunch * 0.8),
    });
    // The left hand and right knee stay down; the right arm and left leg work.
    plant(pose, 'R', vec(-0.1, MAT + 0.06, hipZ - 0.47), vec(0, -1, 0.35), vec(0, -0.3, -0.95));
    const s = shoulderOf(pose, 'L');
    palm(pose, 'L', vec(0.19, MAT + 0.006, s.z + 0.01));

    const down = (angle: number) => vec(0, -Math.cos(angle), -Math.sin(angle));
    leg(
      pose,
      'L',
      down(lerp(move === 'elbow_to_knee' ? -1.05 : 0.02, 1.59, extend)),
      down(lerp(move === 'elbow_to_knee' ? 1.2 : 1.5, 1.61, extend)),
      vec(0, lerp(-0.4, -0.85, extend), -0.5),
    );

    if (move === 'elbow_to_knee') {
      arm(
        pose,
        'R',
        mix(vec(0.62, -0.62, -0.78), ahead(-0.06), extend),
        mix(vec(0.25, -0.2, 0.95), ahead(0.22), extend),
      );
    } else {
      const start = vec(-0.19, MAT + 0.09, s.z + 0.02);
      reach(pose, 'R', ahead(0.1));
      const long = pose.handR.clone();
      const arc = Math.sin(extend * Math.PI) * 0.05;
      handTo(
        pose,
        'R',
        mix(start, long, extend).add(vec(-arc, 0, 0)),
        vec(-0.6, 0.1, -0.8),
        'fist',
      );
    }
    if (move === 'banded') {
      pose.handPostureR = 'grip';
      // Runs from the right fist under the body to the left arch.
      const sole = pose.footL.clone().add(vec(0, -0.01, 0.0));
      const belly = pose.spineMid!.clone().add(vec(0, -0.125, 0));
      const chest = pose.ribcage.clone().add(vec(-0.06, -0.135, 0.04));
      const hip = pose.pelvis.clone().add(vec(0.05, -0.13 - 0.1 * (1 - extend), -0.06));
      positionBandBetween(eq.use('resistanceBand'), [pose.handR, chest, belly, hip, sole]);
    }
    return frame(
      ctx,
      pose,
      move === 'hold' ? 0.8 : 0.5 + 0.5 * Math.max(crunch, move === 'banded' ? extend : 0),
    );
  };

// ---------------------------------------------------------------------------
// Seated and ball twists
// ---------------------------------------------------------------------------

export type TwistMove =
  'plate' | 'medicine_ball' | 'kettlebell' | 'dumbbell' | 'feet_down' | 'ball' | 'wall_pass';

/** Leaning back on the sit bones with the ribs turned `twist` toward the figure's left. */
function vSit(twist: number, feetDown: boolean) {
  const pose = trunk(vec(0, MAT + 0.1, -0.22), behind(0.86), {
    upper: behind(0.98),
    neck: behind(1.25),
    twist,
  });
  both((side, s) => {
    if (feetDown) plant(pose, side, vec(s * 0.1, MAT, 0.42), vec(0, 1, 0.3), vec(0, 0.12, 1));
    else leg(pose, side, ahead(0.72).add(vec(s * 0.02, 0, 0)), ahead(-0.36), vec(0, 0.55, 0.85));
  });
  return pose;
}

export const twistMove =
  (move: TwistMove): CoreMove =>
  (ctx) => {
    const { cycle01, eq } = ctx;
    eq.floorMat.visible = true;

    if (move === 'wall_pass') {
      const wall = eq.use('studioWall').root;
      wall.rotation.y = Math.PI / 2;
      wall.position.set(-0.68, 0, -0.1);
      const wallX = -1.075;
      // Coil to the left, snap to the right, let go, catch the rebound and coil again.
      const twist = keyframes(cycle01, [
        [0, 0.85],
        [0.1, 0.85],
        [0.3, -0.95],
        [0.66, -0.9],
      ]);
      const pose = vSit(twist, true);
      const hold = pose.ribcage
        .clone()
        .addScaledVector(pose.torsoForward, 0.36)
        .add(vec(0, -0.06, 0));
      const ball = eq.use('medicineBall').root;
      ball.position.copy(hold);
      const fly = clamp((cycle01 - 0.3) / 0.36, 0, 1);
      const away = fly < 0.5 ? fly * 2 : 2 - fly * 2;
      const hit = vec(wallX + 0.15, hold.y + 0.06, hold.z + 0.02);
      ball.position.lerp(hit, away);
      ball.position.y += Math.sin(away * Math.PI) * 0.04;
      const open = Math.min(1, away * 2.5) * 0.03;
      both((side, s) => {
        const at = hold
          .clone()
          .addScaledVector(pose.torsoRight, -s * (0.142 + open))
          .addScaledVector(pose.torsoForward, -0.03);
        const out = pose.torsoRight.clone().multiplyScalar(-s);
        handTo(pose, side, at, out.clone().add(vec(0, -0.7, 0)), 'flat');
        pose[`handPalmNormal${side}`] = out;
        pose[`handForward${side}`] = pose.torsoForward.clone().add(vec(0, 0.4, 0));
      });
      const phase: Phase =
        cycle01 < 0.12 || cycle01 > 0.9 ? 0 : cycle01 < 0.46 ? 1 : cycle01 < 0.66 ? 2 : 3;
      return frame(ctx, pose, 0.6 + 0.4 * Math.sin(Math.PI * clamp(cycle01 / 0.4, 0, 1)), phase);
    }

    const { swing: toRight, phase } = sideToSide(cycle01);
    const swing = -toRight;
    const amount = Math.abs(swing);

    if (move === 'ball') {
      const roll = swing * 0.95;
      const pose = trunk(vec(0, 0.52, 0.14), behind(0.4), {
        upper: behind(0.12),
        neck: behind(-0.05),
        twist: roll,
        hipTwist: roll * 0.35,
      });
      shiftUpper(pose, swing * 0.07, amount * 0.045);
      eq.use('swissBall').root.position.set(-swing * 0.02, 0.32, -0.33);
      both((side, s) => {
        plant(pose, side, vec(s * 0.2, MAT, 0.6), vec(s * 0.1, 1, 0.3));
        const at = pose.ribcage
          .clone()
          .addScaledVector(pose.torsoForward, 0.49)
          .addScaledVector(pose.torsoRight, -s * 0.022);
        handTo(pose, side, at, pose.torsoRight.clone().multiplyScalar(-s), 'fist');
      });
      return frame(ctx, pose, 0.55 + 0.45 * amount, phase);
    }

    const pose = vSit(swing * 0.95, move === 'feet_down');
    // From in front of the breastbone down to the floor beside the hip.
    const centre = pose.ribcage.clone().addScaledVector(pose.torsoForward, 0.33);
    const beside = vec(
      swing * 0.36,
      MAT + (move === 'medicine_ball' ? 0.2 : move === 'kettlebell' ? 0.26 : 0.25),
      -0.12,
    );
    const at = centre.lerp(beside, amount * amount * 0.82);
    const right = pose.torsoRight;
    const front = pose.torsoForward;
    const grip = (width: number, posture: 'grip' | 'flat' | 'neutral' | 'fist') =>
      both((side, s) => {
        const hand = at.clone().addScaledVector(right, -s * width);
        handTo(
          pose,
          side,
          hand,
          right
            .clone()
            .multiplyScalar(-s)
            .add(vec(0, -0.6, 0)),
          posture,
        );
        if (posture === 'flat') {
          pose[`handPalmNormal${side}`] = right.clone().multiplyScalar(-s);
          pose[`handForward${side}`] = front.clone();
        }
      });

    if (move === 'plate') {
      const plate = eq.use('weightPlate').root;
      plate.position.copy(at);
      plate.quaternion.setFromUnitVectors(vec(0, 0, 1), front);
      grip(0.185, 'grip');
      applyThumbGrip(pose, front.clone(), front.clone());
      both((side) => (pose[`handGripAxis${side}`] = front.clone().cross(right).normalize()));
    } else if (move === 'medicine_ball') {
      eq.use('medicineBall').root.position.copy(at);
      grip(0.145, 'flat');
    } else if (move === 'kettlebell') {
      eq.kettlebell.visible = true;
      positionKettlebellAtHand(eq.kettlebell, at, vec(0, 1, 0), front);
      grip(0.062, 'grip');
      both((side, s) => (pose[`handGripAxis${side}`] = vec(0, -s, 0)));
    } else if (move === 'dumbbell') {
      eq.dumbbellL.visible = true;
      eq.dumbbellL.position.copy(at);
      eq.dumbbellL.quaternion.setFromUnitVectors(vec(1, 0, 0), right.clone().negate());
      grip(0.168, 'flat');
    } else {
      grip(0.024, 'fist');
    }
    return frame(ctx, pose, 0.5 + 0.5 * amount, phase);
  };

/** Slides the ribs and head sideways while the hips stay put. */
function shiftUpper(pose: RigPose, x: number, y: number) {
  pose.ribcage.y += y;
  pose.head.y += y;
  pose.spineMid!.y += y * 0.5;
  pose.ribcage.x += x;
  pose.head.x += x;
  pose.spineMid!.x += x * 0.5;
}
