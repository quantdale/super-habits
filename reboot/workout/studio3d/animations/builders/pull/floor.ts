import * as THREE from 'three';
import { clothTails } from '@/reboot/workout/studio3d/animations/builders/pull/gear';
import {
  createBodyweightRow,
  evaluateBackExtension,
  evaluateReverseHyper,
  local,
  lyingProne,
  PRONE_TOES,
  swingLeg,
  trunkAlong,
  type RowChange,
} from '@/reboot/workout/studio3d/animations/builders/pullFloor';
import {
  holdWeight,
  setGrip,
  v,
  type Vec,
} from '@/reboot/workout/studio3d/animations/builders/pullRecipe';
import {
  aimArm,
  computeCurvedSpineMid,
  keyframes,
  positionBarBetween,
  type ExerciseAnimContext,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveArm, solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';

/** Bodyweight rows, back extensions and prone drills with arms or timing of their own. */

const { lerp, smoothstep } = THREE.MathUtils;
const SIDES = ['L', 'R'] as const;
type Side = (typeof SIDES)[number];
const sign = (side: Side) => (side === 'L' ? 1 : -1);
const breath = (cycle01: number) => Math.sin(cycle01 * Math.PI * 2);
const quarter = (cycle01: number) => Math.min(3, Math.floor(cycle01 * 4)) as 0 | 1 | 2 | 3;

// ---------------------------------------------------------------------------
// Rows under rings, straps and bars
// ---------------------------------------------------------------------------

const TUCK = [
  [0.3, -0.7, -0.6],
  [0.12, -0.6, -0.8],
] as const;
const FLARED = [
  [0.85, -0.2, -0.4],
  [0.95, -0.05, -0.3],
] as const;

const ringRow = (change: RowChange) =>
  createBodyweightRow({ posture: 'ring_row', equip: 'rings' }, change);

/** Two towels over the bar; the forehead travels to the fists while the elbows point ahead. */
const towelCurl = createBodyweightRow(
  { posture: 'inverted_row', equip: 'none', style: 'curl', width: 0.13 },
  {
    height: 0.98,
    meet: [0.6, 0.16],
    barAbove: 0.17,
    gear: (eq, pose, barY) =>
      clothTails(eq, pose, {
        L: pose.handL.clone().setY(barY),
        R: pose.handR.clone().setY(barY),
      }),
  },
);

// ---------------------------------------------------------------------------
// Back extensions
// ---------------------------------------------------------------------------

type Spec = Parameters<typeof evaluateBackExtension>[0];
const CHAIR: Spec = { posture: 'back_extension', equip: 'none' };

const zercherExtension: ExerciseEvaluator = (ctx) => {
  const frame = evaluateBackExtension(CHAIR, ctx);
  const { pose } = frame;
  for (const side of SIDES) {
    aimArm(
      pose,
      side,
      local(pose, side, [0.1, -0.85, 0.5]).normalize(),
      local(pose, side, [-0.42, 0.45, 0.8]).normalize(),
    );
    pose[`handPosture${side}`] = 'fist';
  }
  // The bar lies in the bend of both elbows.
  const crook = solveArm(pose, 'L').elbow.lerp(solveArm(pose, 'R').elbow, 0.5);
  crook.add(local(pose, 'L', [0, 0.085, 0.022]));
  positionBarBetween(ctx.eq.barbell, crook.clone().setX(-0.3), crook.clone().setX(0.3));
  ctx.eq.barbell.visible = true;
  return frame;
};

const plateBehindHead: ExerciseEvaluator = (ctx) => {
  const frame = evaluateBackExtension(CHAIR, ctx);
  const { pose } = frame;
  const { root } = ctx.eq.use('weightPlate');
  root.position.copy(pose.head).add(local(pose, 'L', [0, 0, -0.145]));
  root.quaternion.setFromUnitVectors(v(0, 0, 1), pose.torsoForward);
  for (const side of SIDES) {
    pose[`hand${side}`] = root.position.clone().add(local(pose, side, [0.2, -0.02, 0]));
    pose[`elbowPole${side}`] = local(pose, side, [0.95, -0.1, 0.25]).normalize();
    pose[`handGripAxis${side}`] = local(pose, side, [0, 1, 0]);
  }
  return frame;
};

/** Down, up to one line, then a row while the trunk stays level with the legs. */
const extensionRow: ExerciseEvaluator = (ctx) => {
  const { cycle01, eq } = ctx;
  const up = keyframes(cycle01, [
    [0, 1],
    [0.24, 0],
    [0.3, 0],
    [0.5, 1],
  ]);
  const row = keyframes(cycle01, [
    [0, 0],
    [0.52, 0],
    [0.72, 1],
    [0.84, 1],
    [0.98, 0],
  ]);
  const frame = evaluateBackExtension({ ...CHAIR, equip: 'barbell' }, { ...ctx, depth: 1 - up });
  const { pose } = frame;
  for (const side of SIDES) {
    const top = pose.ribcage.clone().add(local(pose, side, [0.34, -0.17, 0.17]));
    pose[`hand${side}`].setX(sign(side) * 0.34).lerp(top, row);
    pose[`elbowPole${side}`] = local(pose, side, [0.6, -0.5, -0.6]).normalize();
    pose[`shoulderProtract${side}`] = lerp(0.03, -0.03, row);
    setGrip(pose, side, 'pronated');
  }
  holdWeight(eq, pose, 'barbell', SIDES);
  return {
    ...frame,
    phaseIndex: cycle01 < 0.27 ? 0 : cycle01 < 0.51 ? 1 : cycle01 < 0.72 ? 2 : 3,
    contraction01: 0.3 + 0.35 * up + 0.35 * row,
  };
};

/** Hips on the front edge of a level pad, ankles between the rollers behind. */
function onLevelBench(ctx: ExerciseAnimContext, raise: number): RigPose {
  ctx.eq.use('ghdBench');
  const a = lerp(-1.12, 0, raise);
  const up = v(0, Math.sin(a), Math.cos(a));
  const front = v(0, -Math.cos(a), Math.sin(a));
  const pose = trunkAlong(v(0, 0.98, 0.02), up, front);
  pose.pelvisForward = v(0, -1, 0).applyAxisAngle(v(1, 0, 0), -a * 0.55);
  pose.pelvisRight = v(-1, 0, 0);
  pose.headForward = front.clone().addScaledVector(up, 0.2).normalize();
  for (const side of SIDES) {
    const s = sign(side);
    const over = side === 'L' ? 0 : 1;
    pose[`foot${side}`].set(s * 0.12, 0.965, -0.866);
    pose[`footForward${side}`] = v(0, -1, 0);
    pose[`kneePole${side}`] = v(0, -1, 0);
    pose[`hand${side}`] = pose.ribcage
      .clone()
      .add(local(pose, side, [-0.1, -0.05 - 0.05 * over, 0.15 + 0.045 * over]));
    pose[`elbowPole${side}`] = local(pose, side, [0.6, -0.8, 0.15]).normalize();
    pose[`handPosture${side}`] = 'neutral';
  }
  return pose;
}

// ---------------------------------------------------------------------------
// Face down on the mat
// ---------------------------------------------------------------------------

/** Straight arm in the plane of the floor: 0 points past the head, 180 toward the feet. */
function sweepArm(
  pose: RigPose,
  side: Side,
  o: { deg: number; lift: number; roll: number; out?: number; reach?: number },
) {
  const s = sign(side);
  const a = THREE.MathUtils.degToRad(o.deg);
  const { shoulder } = solveRig(pose)[side];
  const dir = v(s * (Math.sin(a) + (o.out ?? 0)), o.lift, Math.cos(a)).normalize();
  pose[`hand${side}`] = shoulder.addScaledVector(dir, o.reach ?? 0.515);
  pose[`elbowPole${side}`] = v(s * 0.3, 0.8, -0.5).normalize();
  pose[`handPosture${side}`] = 'flat';
  pose[`handForward${side}`] = dir;
  // Rolling the arm in turns the thumb to the floor and then the palm to the ceiling.
  const normal = v(0, 1, 0).applyAxisAngle(dir, s * o.roll * Math.PI);
  pose[`handPalmNormal${side}`] = normal;
}

const TOES_DOWN = { L: -0.12, R: -0.12 };

const swimmer: ExerciseEvaluator = ({ cycle01, eq }) => {
  eq.floorMat.visible = true;
  const t = keyframes(cycle01, [
    [0, 0],
    [0.08, 0],
    [0.44, 1],
    [0.56, 1],
    [0.94, 0],
  ]);
  const pose = lyingProne(0.5, TOES_DOWN);
  const behind = smoothstep(t, 0.72, 1);
  for (const side of SIDES) {
    const s = sign(side);
    sweepArm(pose, side, { deg: lerp(14, 152, t), lift: 0.06 + 0.2 * t, roll: t, out: 0 });
    // From beside the hips the hands slide in over the small of the back.
    pose[`hand${side}`].lerp(v(s * 0.07, 0.4, -0.02), behind);
    pose[`handForward${side}`]!.lerp(v(-s, 0, -0.35), behind).normalize();
    pose[`handPalmNormal${side}`]!.lerp(v(0, -1, 0), behind).normalize();
    pose[`shoulderLift${side}`] = lerp(0.03, -0.02, t);
  }
  return {
    pose,
    phaseIndex: cycle01 < 0.1 || cycle01 > 0.92 ? 0 : cycle01 < 0.4 ? 1 : cycle01 < 0.58 ? 2 : 3,
    contraction01: 0.55 + 0.35 * t,
    cycle01,
  };
};

const angelToW: ExerciseEvaluator = ({ cycle01, eq }) => {
  eq.floorMat.visible = true;
  const w = keyframes(cycle01, [
    [0, 0],
    [0.06, 0],
    [0.22, 1],
    [0.32, 1],
    [0.46, 0],
  ]);
  const sweep = keyframes(cycle01, [
    [0, 0],
    [0.5, 0],
    [0.7, 1],
    [0.76, 1],
    [0.96, 0],
  ]);
  const pose = lyingProne(0.45, TOES_DOWN);
  for (const side of SIDES) {
    const s = sign(side);
    sweepArm(pose, side, { deg: lerp(12, 160, sweep), lift: 0.1, roll: 0 });
    pose[`shoulderLift${side}`] = lerp(0.03, -0.03, Math.max(w, sweep));
    pose[`shoulderProtract${side}`] = -0.03 * w;
    const { shoulder } = solveRig(pose)[side];
    const elbowsIn = shoulder.clone().add(v(s * 0.2, 0.04, 0.07));
    pose[`hand${side}`].lerp(elbowsIn, w);
    pose[`elbowPole${side}`].lerp(v(s * 0.55, 0.25, -0.8), w).normalize();
    pose[`handForward${side}`]!.lerp(v(s * 0.3, 0.05, 0.95), w).normalize();
  }
  return {
    pose,
    phaseIndex: cycle01 < 0.06 || cycle01 > 0.94 ? 0 : cycle01 < 0.46 ? 1 : cycle01 < 0.74 ? 2 : 3,
    contraction01: 0.45 + 0.5 * Math.max(w, sweep * 0.7),
    cycle01,
  };
};

const cobraHold: ExerciseEvaluator = ({ cycle01, phaseIndex, eq }) => {
  eq.floorMat.visible = true;
  const pose = lyingProne(0.55 + 0.03 * breath(cycle01), TOES_DOWN);
  pose.headForward = v(0, -0.95, 0.3).normalize();
  for (const side of SIDES) {
    pose[`shoulderLift${side}`] = -0.03;
    pose[`shoulderProtract${side}`] = -0.034;
    sweepArm(pose, side, { deg: 152, lift: 0.06, roll: -0.55 });
  }
  return { pose, phaseIndex, contraction01: 0.85, cycle01 };
};

/** A wave that starts at the breastbone and runs out through the toes. */
const dolphin: ExerciseEvaluator = ({ cycle01, eq }) => {
  eq.floorMat.visible = true;
  const wave = (lag: number) => Math.sin((cycle01 - lag) * Math.PI * 2);
  const legs = 0.24 + 0.2 * wave(0.42);
  const pose = lyingProne(0.42 + 0.26 * wave(0), { L: legs, R: legs });
  const rise = 0.022 * (1 + wave(0.22));
  pose.pelvis.y += rise;
  pose.spineMid!.y += rise * 0.6 + 0.01 * wave(0.12);
  for (const side of SIDES) {
    const s = sign(side);
    const foot = pose[`foot${side}`];
    foot.set(s * 0.07, foot.y + rise, foot.z);
    pose[`footForward${side}`] = PRONE_TOES.clone().setY(-0.15 + 0.35 * wave(0.5));
    pose[`shoulderLift${side}`] = 0.045;
    const { shoulder } = solveRig(pose)[side];
    pose[`hand${side}`] = v(s * 0.028, shoulder.y - 0.03 + 0.03 * wave(-0.08), 0);
    const across = shoulder.x - pose[`hand${side}`].x;
    pose[`hand${side}`].z = shoulder.z + Math.sqrt(0.505 ** 2 - across ** 2 - 0.03 ** 2);
    pose[`elbowPole${side}`] = v(s * 0.8, 0.4, -0.3).normalize();
    pose[`handPosture${side}`] = 'flat';
    pose[`handForward${side}`] = v(0, 0, 1);
    pose[`handPalmNormal${side}`] = v(0, 1, 0);
  }
  return { pose, phaseIndex: quarter(cycle01), contraction01: 0.6 + 0.3 * wave(0.42), cycle01 };
};

const dowelLift: ExerciseEvaluator = ({ depth, phaseIndex, cycle01, eq }) => {
  eq.floorMat.visible = true;
  const lift = 1 - depth;
  const pose = lyingProne(0.06 + 0.4 * lift, TOES_DOWN);
  pose.headForward = v(0, -0.95, 0.3).normalize();
  for (const side of SIDES) {
    const s = sign(side);
    pose[`shoulderLift${side}`] = 0.02;
    const { shoulder } = solveRig(pose)[side];
    const dir = v(s * 0.42, lerp(-0.18, 0.12, lift), 0.9).normalize();
    pose[`hand${side}`] = shoulder.addScaledVector(dir, 0.512);
    pose[`elbowPole${side}`] = v(s * 0.6, 0.5, -0.5).normalize();
    pose[`handGripAxis${side}`] = v(1, 0, 0);
  }
  positionBarBetween(eq.use('mobilityDowel').root, pose.handR, pose.handL);
  return { pose, phaseIndex, contraction01: 0.35 + 0.6 * lift, cycle01 };
};

// ---------------------------------------------------------------------------
// Reverse hypers over a box
// ---------------------------------------------------------------------------

const HYPER = { posture: 'reverse_hyper', equip: 'none' } as const;

const spreadHyper: ExerciseEvaluator = (ctx) => {
  const frame = evaluateReverseHyper(HYPER, ctx);
  const lift = 1 - ctx.depth;
  const ang = lerp(-0.48, 0.03, lift);
  const spread = 0.05 + 0.55 * smoothstep(lift, 0.25, 1);
  for (const side of SIDES) swingLeg(frame.pose, side, ang, spread);
  return frame;
};

const wide = (from: Vec, to: Vec) => [from, to] as const;

export const FLOOR_MOVES = {
  ring_row_upright: ringRow({ height: 1.22, meet: [0.3, 0.1], hands: [0.2, 0.28] }),
  strap_row_low: ringRow({
    height: 0.86,
    meet: [0.13, 0.09],
    hands: [0.17, 0.24],
    pole: TUCK,
    turn: [0.9, 1],
  }),
  strap_row_mid: ringRow({
    meet: [0.32, 0.12],
    hands: [0.21, 0.33],
    pole: wide([0.6, -0.5, -0.5], [0.7, -0.45, -0.55]),
    turn: [1, 1],
  }),
  strap_row_high_elbow: ringRow({
    height: 1.0,
    meet: [0.47, 0.13],
    hands: [0.24, 0.42],
    pole: FLARED,
    turn: [0, 0],
  }),
  strap_row_supinated: ringRow({
    meet: [0.21, 0.11],
    hands: [0.18, 0.21],
    pole: TUCK,
    turn: [2, 2],
  }),
  strap_row_rotating: ringRow({
    meet: [0.26, 0.11],
    hands: [0.21, 0.26],
    pole: wide([0.8, -0.3, -0.4], [0.2, -0.6, -0.77]),
    turn: [0, 2],
  }),
  strap_row_wide: ringRow({
    height: 0.9,
    meet: [0.4, 0.14],
    hands: [0.32, 0.5],
    pole: FLARED,
    turn: [0, 0],
  }),
  strap_row_narrow: ringRow({
    meet: [0.27, 0.12],
    hands: [0.08, 0.215],
    pole: TUCK,
    turn: [1, 1],
  }),
  strap_row_steep: ringRow({ height: 0.74, meet: [0.31, 0.1], hands: [0.2, 0.3], turn: [0.6, 1] }),
  strap_row_single_handle: ringRow({
    meet: [0.33, 0.15],
    hands: [0.042, 0.042],
    pole: wide([0.6, -0.6, -0.4], [0.75, -0.55, -0.4]),
    oneHandle: true,
  }),
  strap_row_scapular: ringRow({ hands: [0.2, 0.2], turn: [1, 1], scapular: true }),
  strap_row_hold: ringRow({ meet: [0.3, 0.1], turn: [1, 1], holdAt: 0.56 }),
  bar_row_scapular: createBodyweightRow(
    { posture: 'inverted_row', equip: 'none', width: 0.3 },
    { scapular: true },
  ),
  towel_bar_curl: towelCurl,

  zercher_back_extension: zercherExtension,
  plate_behind_head_extension: plateBehindHead,
  back_extension_barbell_row: extensionRow,
  level_back_extension: (ctx) => {
    const lift = 1 - ctx.depth;
    return {
      pose: onLevelBench(ctx, lift),
      phaseIndex: ctx.phaseIndex,
      contraction01: lift,
      cycle01: ctx.cycle01,
    };
  },
  level_back_hold: (ctx) => {
    const pose = onLevelBench(ctx, 1);
    const swell = 0.006 + 0.006 * breath(ctx.cycle01);
    pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, swell);
    return { pose, phaseIndex: ctx.phaseIndex, contraction01: 0.9, cycle01: ctx.cycle01 };
  },

  prone_swimmer: swimmer,
  prone_angel_to_w: angelToW,
  prone_cobra_hold: cobraHold,
  prone_dolphin: dolphin,
  prone_dowel_lift: dowelLift,

  reverse_hyper_hold: (ctx) => ({
    ...evaluateReverseHyper(HYPER, { ...ctx, depth: 0.02 + 0.02 * breath(ctx.cycle01) }),
    contraction01: 0.9,
  }),
  reverse_hyper_spread: spreadHyper,
} satisfies Record<string, ExerciseEvaluator>;
