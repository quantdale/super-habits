import { showOddPart } from '@/reboot/workout/studio3d/equipmentOddProps';
import { keyframes } from '@/reboot/workout/studio3d/poseHelpers';
import {
  ahead,
  alternate,
  ARM,
  breath,
  clamp,
  forearmOn,
  frame,
  leg,
  lerp,
  MAT,
  onToes,
  palm,
  plant,
  prone,
  shoulderOf,
  SIDES,
  sign,
  standOnToes,
  straightLeg,
  trunk,
  under,
  vec,
  type CoreMove,
  type Phase,
} from '@/reboot/workout/studio3d/animations/builders/core/kit';

/** Face-down plank drills on a pad, sliders and a stability ball. */

const TIP_Z = -0.78;
const PALM_Y = MAT + 0.006;
const ELBOW_Y = MAT + 0.046;
const PAD = 0.06;
const BALL_R = 0.32;

/** Forearm plank, on the mat or with both elbows sunk into a balance pad. */
const forearms =
  (pad: boolean): CoreMove =>
  (ctx) => {
    const { cycle01, eq } = ctx;
    eq.floorMat.visible = true;
    const y = ELBOW_Y + (pad ? PAD - 0.008 : 0);
    const feet = onToes(TIP_Z, 1.15);
    const pose = prone({ ankle: feet, supportY: y, reach: 0.274, hips: breath(cycle01) * 0.6 });
    for (const side of SIDES) {
      standOnToes(pose, side, sign(side) * 0.1, feet);
      const elbow = under(pose, side, y);
      elbow.x = sign(side) * 0.19;
      forearmOn(pose, side, elbow, vec(-sign(side) * 0.12, 0, 1));
      if (pad && side === 'L') {
        const { root } = eq.use('balancePad');
        root.rotation.y = Math.PI / 2;
        root.scale.set(1, 1, 1.15);
        root.position.set(0, MAT, elbow.z + 0.08);
      }
    }
    return frame(ctx, pose, 0.82);
  };

/** One long leg floats up, the whole body rocks back through the standing ankle, and it lowers. */
const legPull: CoreMove = (ctx) => {
  const { cycle01, eq } = ctx;
  eq.floorMat.visible = true;
  const turns = alternate(cycle01);
  const t = Math.max(turns.a, turns.b);
  const half = (cycle01 % 0.5) * 2;
  const rock = keyframes(half, [
    [0, 0],
    [0.4, 0],
    [0.55, 1],
    [0.72, -0.5],
    [0.86, 0],
  ]);
  const feet = onToes(TIP_Z, 1.02 - 0.24 * rock);
  const pose = prone({ ankle: feet, supportY: PALM_Y, reach: ARM, supportZ: 0.44 });
  for (const side of SIDES) {
    standOnToes(pose, side, sign(side) * 0.09, feet);
    palm(pose, side, vec(sign(side) * 0.196, PALM_Y, 0.44));
  }
  const side = turns.a > 0 ? 'R' : 'L';
  if (t > 0) {
    const flat = Math.atan2(feet.y - pose.pelvis.y, pose.pelvis.z - feet.z);
    const angle = flat + t * 0.3;
    // The lifted foot points away.
    const line = vec(0, Math.sin(angle), -Math.cos(angle));
    const planted = vec(0, -Math.sin(feet.pitch), Math.cos(feet.pitch));
    const toes = planted.lerp(
      line
        .clone()
        .add(vec(0, -0.35, 0))
        .normalize(),
      t,
    );
    straightLeg(pose, side, line, toes);
    if (t < 0.1) pose[`kneePole${side}`].set(0, -1, 0.1);
  }
  return frame(ctx, pose, 0.6 + 0.4 * t, turns.phase);
};

/** One hand glides away on a disc while the shoulders sink just enough to let it. */
const sliderReach: CoreMove = (ctx) => {
  const { cycle01, eq } = ctx;
  eq.floorMat.visible = false;
  const turns = alternate(cycle01);
  const out = { L: turns.a, R: turns.b };
  const t = Math.max(turns.a, turns.b);
  const lift = -MAT;
  const feet = onToes(TIP_Z, 1, 0);
  const handZ = 0.42;
  const discTop = PALM_Y + lift + 0.016;
  const pose = prone({
    ankle: feet,
    supportY: discTop,
    reach: ARM - 0.055 * t,
    stance: 0.2,
    roll: (out.R - out.L) * 0.2,
  });
  for (const side of SIDES) {
    standOnToes(pose, side, sign(side) * 0.2, feet);
    const home = Math.min(handZ, shoulderOf(pose, side).z);
    const shoulder = shoulderOf(pose, side);
    const drop = shoulder.y - discTop;
    const far = Math.sqrt(Math.max(0, 0.528 ** 2 - drop * drop));
    const z = lerp(home, shoulder.z + far, out[side]);
    palm(pose, side, vec(sign(side) * 0.196, discTop, z));
    showOddPart(eq, side === 'L' ? 'sliderL' : 'sliderR').position.set(
      sign(side) * 0.196,
      0,
      z + 0.03,
    );
  }
  return frame(ctx, pose, 0.6 + 0.4 * t, turns.phase);
};

/** Knees down, forearms on the ball, small circles drawn with the elbows. */
const kneelStir: CoreMove = (ctx) => {
  const { cycle01: c, eq } = ctx;
  eq.floorMat.visible = true;
  const angle = keyframes(c, [
    [0, 0],
    [0.44, Math.PI * 2],
    [0.5, Math.PI * 2],
    [0.94, 0],
  ]);
  const [x, z] = [Math.sin(angle) * 0.06, (1 - Math.cos(angle)) * 0.055];
  const tilt = 0.98;
  const knee = vec(0, MAT + 0.062, -0.42);
  const pose = trunk(knee.clone().addScaledVector(ahead(tilt), 0.42), ahead(tilt - 0.06), {
    upper: ahead(tilt - 0.14),
    neck: ahead(tilt - 0.1),
    gaze: vec(0, -0.7, 0.7),
  });
  const elbowY = BALL_R * 2 + 0.045;
  const shoulder = shoulderOf(pose, 'L');
  const drop = clamp(shoulder.y - elbowY, 0, 0.27);
  const lead = Math.sqrt(0.274 ** 2 - drop * drop) - 0.03;
  for (const side of SIDES) {
    const s = sign(side);
    plant(pose, side, vec(s * 0.12, 0.085, -0.83), vec(0, -0.9, 0.4), vec(0, -0.5, -0.86));
    forearmOn(pose, side, vec(s * 0.17 + x, elbowY, shoulder.z + lead - z), vec(-s * 0.45, 0, 1));
  }
  const ball = eq.use('swissBall').root;
  ball.position.set(x * 0.5, BALL_R, shoulder.z + lead + 0.08 - z * 0.5);
  ball.rotation.set(-z * 1.5, 0, -x * 1.5);
  const phase: Phase = c < 0.06 || c > 0.94 ? 0 : c < 0.44 ? 2 : c < 0.52 ? 3 : 2;
  return frame(ctx, pose, 0.75, phase);
};

/** Straight arms, a hand on each side of the top of the ball. */
const ballHands: CoreMove = (ctx) => {
  const { cycle01, eq } = ctx;
  eq.floorMat.visible = true;
  const feet = onToes(TIP_Z, 1.15);
  const gripY = BALL_R + 0.235;
  const pose = prone({ ankle: feet, supportY: gripY, reach: 0.515, hips: breath(cycle01) * 0.6 });
  const { z } = shoulderOf(pose, 'L');
  eq.use('swissBall').root.position.set(0, BALL_R, z);
  for (const side of SIDES) {
    const s = sign(side);
    standOnToes(pose, side, s * 0.12, feet);
    palm(
      pose,
      side,
      vec(s * 0.226, gripY, z),
      vec(s * 0.8, 0.1, -0.6),
      vec(s * 0.35, -0.5, 0.8),
      vec(s * 0.7, 0.72, 0),
    );
  }
  return frame(ctx, pose, 0.85);
};

/** Walks the hands out until the ball has rolled from the thighs to the shins, and back. */
const ballWalkout: CoreMove = (ctx) => {
  const { cycle01: c, eq } = ctx;
  eq.floorMat.visible = false;
  const travel = keyframes(c, [
    [0, 0],
    [0.04, 0],
    [0.4, 1],
    [0.56, 1],
    [0.94, 0],
  ]);
  const range = 0.84;
  // Contact on the body, measured down from the hip, moves half as far as the body does.
  const contact = lerp(0.24, 0.24 + range / 2, travel);
  const ballZ = lerp(-0.42, -0.42 + range / 2, travel);
  const palmY = 0.006;
  const shoulderY = palmY + 0.512;
  const legR = lerp(0.075, 0.052, travel);
  const topY = BALL_R * 2 + legR - 0.02;
  // One straight line from the point on the ball to the shoulders.
  const slope = Math.asin(clamp((shoulderY - topY) / (contact + 0.418), -1, 1));
  const pelvis = vec(0, topY, ballZ).addScaledVector(ahead(slope), contact);
  const pose = trunk(pelvis, ahead(slope + 0.02), {
    upper: ahead(slope - 0.02),
    neck: ahead(slope + 0.05),
    gaze: vec(0, -1, 0.4),
  });
  const line = ahead(slope).negate();
  const middle = shoulderOf(pose, 'L').z;
  for (const side of SIDES) {
    const s = sign(side);
    leg(pose, side, line, line, vec(0, -0.35, -0.94));
    pose[`kneePole${side}`].set(0, -1, 0);
    // Each hand stays put while the other one steps past it: two steps each way, per hand.
    const first = side === 'R' ? 0 : 0.5;
    const steps = 2;
    const at = travel * steps + first;
    const n = Math.floor(at);
    const part = at - n;
    const move = clamp((part - 0.25) / 0.5, 0, 1);
    const from = clamp((n - first) / steps, 0, 1);
    const to = clamp((n + 1 - first) / steps, 0, 1);
    const home = middle - travel * range * Math.cos(slope);
    const z = home + lerp(from, to, move * move * (3 - 2 * move)) * range;
    const up = to > from ? Math.sin(move * Math.PI) * 0.045 : 0;
    palm(pose, side, vec(s * 0.2, palmY + up, z), vec(s * 0.4, 0.1, -0.9));
  }
  const ball = eq.use('swissBall').root;
  ball.position.set(0, BALL_R, ballZ);
  ball.rotation.x = (travel * range) / 2 / BALL_R;
  const phase: Phase = c < 0.04 || c > 0.94 ? 0 : c < 0.4 ? 1 : c < 0.56 ? 2 : 3;
  return frame(ctx, pose, 0.6 + 0.4 * travel, phase);
};

export const PLANK_DRILLS = {
  forearm: forearms(false),
  forearm_pad: forearms(true),
  leg_pull: legPull,
  slider_reach: sliderReach,
  ball_kneel_stir: kneelStir,
  ball_hands: ballHands,
  ball_walkout: ballWalkout,
} satisfies Record<string, CoreMove>;

export type PlankDrill = keyof typeof PLANK_DRILLS;
