import type * as THREE from 'three';
import {
  applyBarGrip,
  applyThumbGrip,
  positionRingsAt,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  ahead,
  alternate,
  ARM,
  behind,
  breath,
  frame,
  handTo,
  leg,
  lerp,
  MAT,
  mix,
  palm,
  shift,
  shoulderOf,
  SIDES,
  sideToSide,
  sign,
  straightLeg,
  trunk,
  vec,
  type CoreMove,
  type Side,
} from '@/reboot/workout/studio3d/animations/builders/core/kit';

/** Leg work hanging from the bar (`bar_`) or propped in the captain's chair (`chair_`). */
export type HangMove =
  | 'bar_knee_raise'
  | 'bar_oblique'
  | 'bar_wiper'
  | 'bar_toes'
  | 'bar_l_sit'
  | 'chair_knee_raise'
  | 'chair_oblique';

export type SupportMove =
  | 'ring_l'
  | 'tuck'
  | 'single_leg'
  | 'l'
  | 'v'
  | 'floor_tuck'
  | 'straddle'
  | 'scissors'
  | 'tuck_extend';

const both = (action: (side: Side, s: number) => void) =>
  SIDES.forEach((side) => action(side, sign(side)));

/** Leg direction in the side-on plane: 0 hangs down, 90 degrees points forward. */
const forward = (angle: number) => vec(0, -Math.cos(angle), Math.sin(angle));

const turnY = (v: THREE.Vector3, angle: number) => v.applyAxisAngle(vec(0, 1, 0), angle);

/** `side` leans the hips up toward one side: +1 the figure's left, -1 its right. */
export function hangingTrunk(curl: number, side: number, turn: number) {
  const ribs = vec(0, 1.7, -0.03 - curl * 0.12);
  // The spine points up from the hips: tipping it back brings the hips forward and up.
  const upper = vec(0, Math.cos(curl * 0.5), -Math.sin(curl * 0.5));
  const lower = vec(-side * 0.5, Math.cos(curl), -Math.sin(curl)).normalize();
  const pelvis = ribs.clone().addScaledVector(upper, -0.22).addScaledVector(lower, -0.22);
  return trunk(pelvis, lower, {
    upper,
    neck: vec(0, 1, 0.12),
    hipTwist: turn,
    twist: turn * 0.12,
    gaze: vec(0, -0.1, 1),
  });
}

export const hangMove =
  (move: HangMove): CoreMove =>
  (ctx) => {
    const { cycle01, depth, eq } = ctx;
    const chair = move === 'chair_knee_raise' || move === 'chair_oblique';
    const oblique = move === 'bar_oblique' || move === 'chair_oblique';
    const turns = alternate(cycle01);
    const swing = move === 'bar_wiper' ? sideToSide(cycle01) : undefined;
    // The first rep of a loop goes to the figure's right.
    const side = oblique ? turns.b - turns.a : swing ? -swing.swing : 0;
    const raise = swing
      ? 1
      : oblique
        ? Math.max(turns.a, turns.b)
        : move === 'bar_l_sit'
          ? 1
          : depth;

    const curl =
      move === 'bar_toes'
        ? raise * 0.85
        : move === 'bar_l_sit'
          ? 0.1
          : raise * (chair ? 0.34 : 0.55);
    const turn = side * (swing ? 0.85 : chair ? 0.4 : 0.6);
    const pose = hangingTrunk(curl, side * (swing ? 0.6 : 0.75), turn);

    if (chair) {
      eq.use('captainsChair');
      shift(pose, vec(0, -0.05, 0));
      pose.ribcage.z = -0.03;
      both((which, s) => {
        handTo(pose, which, vec(s * 0.31, 1.52, 0.26), vec(s * 0.45, -0.58, -0.68), 'grip');
        pose[`handGripAxis${which}`] = vec(0, -s, 0);
      });
    } else {
      eq.pullupRig.visible = true;
      pose.shoulderLiftL = 0.035;
      pose.shoulderLiftR = 0.035;
      both((which, s) =>
        handTo(pose, which, vec(s * 0.28, 2.22, 0), vec(s * 0.4, 0, -0.9), 'grip'),
      );
      applyBarGrip(pose, 'pronated');
    }

    if (move === 'bar_l_sit') {
      const angle = Math.PI / 2 + breath(cycle01);
      both((which) => straightLeg(pose, which, forward(angle)));
      return frame(ctx, pose, 0.88);
    }
    if (move === 'bar_toes') {
      both((which, s) => {
        const hip = pose.pelvis.clone().addScaledVector(pose.pelvisRight!, -s * 0.098);
        // Insteps meet the bar between the hands.
        const top = vec(s * 0.07, 2.2, 0.06)
          .sub(hip)
          .normalize();
        const angle = Math.atan2(top.z, -top.y);
        const swingUp = forward(lerp(0.02, angle < 0 ? angle + Math.PI * 2 : angle, raise));
        swingUp.x = top.x * raise;
        straightLeg(pose, which, swingUp);
      });
      return frame(ctx, pose, 0.35 + 0.65 * raise);
    }

    both((which) => {
      const thigh = turnY(forward(lerp(0.03, move === 'chair_oblique' ? 1.95 : 2.3, raise)), turn);
      const shin = turnY(forward(lerp(0.03, 0.3, raise)), turn);
      if (swing) {
        // Knees stay tucked and swing over from hip to hip.
        thigh.copy(turnY(forward(1.85), turn)).add(vec(side * 0.35, 0, 0));
        shin.copy(turnY(forward(0.15), turn)).add(vec(side * 0.5, 0, 0));
      }
      leg(pose, which, thigh, shin);
      if (raise < 0.05) pose[`kneePole${which}`].copy(turnY(vec(0, 0, 1), turn));
    });
    if (swing) return frame(ctx, pose, 0.6 + 0.4 * Math.abs(side), swing.phase);
    if (oblique) return frame(ctx, pose, 0.35 + 0.65 * raise, turns.phase);
    return frame(ctx, pose, 0.35 + 0.65 * raise);
  };

/** Straight-arm supports with the legs held in front. */
export const supportMove =
  (move: SupportMove): CoreMove =>
  (ctx) => {
    const { cycle01, depth, eq } = ctx;
    const still = breath(cycle01);
    const onFloor = move === 'floor_tuck';
    const rings = move === 'ring_l';
    const grip = onFloor ? MAT + 0.006 : rings ? 0.62 : 0.185;
    const handX = onFloor ? 0.22 : rings ? 0.27 : 0.24;
    if (!rings) eq.floorMat.visible = true;

    // The V-sit leans back so the hips travel in front of the hands.
    const spine = behind(move === 'v' ? 1.12 : onFloor ? 1.45 : 1.52);
    const pose = trunk(vec(0, 1, 0), spine, {
      upper: move === 'v' || onFloor ? spine.clone().add(vec(0, 0, 0.22)) : undefined,
      neck: vec(0, 1, 0.05),
      gaze: vec(0, -0.05, 1),
    });
    pose.shoulderLiftL = -0.024;
    pose.shoulderLiftR = -0.024;
    const shoulder = shoulderOf(pose, 'L');
    const shoulderZ = move === 'v' ? -0.15 : 0;
    const reachX = handX - shoulder.x;
    const rise = Math.sqrt(ARM * ARM - reachX * reachX - shoulderZ * shoulderZ);
    shift(pose, vec(0, grip + rise - shoulder.y + still * 0.4, shoulderZ - shoulder.z));

    both((side, s) => {
      const at = vec(s * handX, grip, 0);
      if (onFloor) palm(pose, side, at, vec(s * 0.15, 0, -1), vec(s * 0.35, 0, 1));
      else handTo(pose, side, at, vec(s * 0.2, 0, -0.98), 'grip');
    });
    if (!onFloor) applyThumbGrip(pose, vec(0.25, 0, 1), vec(-0.25, 0, 1));

    if (rings) {
      const turnOut = 0.4;
      const [l, r] = [pose.handL.clone(), pose.handR.clone()];
      positionRingsAt(eq.use('gymRings'), l, r, Math.PI / 2 + turnOut, Math.PI / 2 - turnOut);
    } else if (!onFloor) {
      eq.use('parallettes');
    }

    const straight = ahead(move === 'v' ? 0.92 : 0.02);
    if (move === 'tuck_extend') {
      // Knees open from a high tuck until both legs are straight and level.
      both((side) => {
        const thigh = ahead(lerp(1.05, 0.02, depth));
        const shin = ahead(lerp(-1.25, 0.02, depth));
        leg(pose, side, thigh, shin, mix(shin, vec(0, 0.4, 1), 0.7));
        if (depth > 0.97) straightLeg(pose, side, straight, vec(0, 0.14, 1));
      });
      return frame(ctx, pose, 0.6 + 0.4 * depth);
    }
    if (move === 'scissors') {
      const turns = alternate(cycle01);
      both((side) => {
        const line = ahead(0.02 + 0.5 * (side === 'R' ? turns.a : turns.b));
        straightLeg(pose, side, line, line.clone().add(vec(0, 0.12, 0)));
      });
      return frame(ctx, pose, 0.8, turns.phase);
    }
    if (move === 'straddle') {
      both((side, s) => {
        const line = vec(s * 0.78, 0.12, 0.72);
        straightLeg(pose, side, line, line.clone().add(vec(0, 0.12, 0)));
      });
      return frame(ctx, pose, 0.9);
    }
    const tuckedThigh = ahead(onFloor ? 0.95 : 1.05);
    const tuckedShin = ahead(onFloor ? -0.62 : -1.25);
    both((side: Side) => {
      const tucked = move === 'tuck' || onFloor || (move === 'single_leg' && side === 'L');
      if (tucked) leg(pose, side, tuckedThigh, tuckedShin, mix(tuckedShin, vec(0, 0, 1), 0.7));
      else straightLeg(pose, side, straight, straight.clone().add(vec(0, 0.12, 0)));
    });
    return frame(ctx, pose, 0.86);
  };
