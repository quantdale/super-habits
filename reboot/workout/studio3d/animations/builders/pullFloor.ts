import * as THREE from 'three';
import { evalSideWaves } from '@/reboot/workout/studio3d/animations/builders/common';
import { hangRings, hookWrists } from '@/reboot/workout/studio3d/animations/builders/pullHangs';
import type { PullMotionSpec } from '@/reboot/workout/studio3d/animations/builders/pullMotion';
import {
  cableBar,
  cableRope,
  floorBand,
  holdWeight,
  setGrip,
  standing,
  v,
  type PullRecipe,
  type Vec,
} from '@/reboot/workout/studio3d/animations/builders/pullRecipe';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  aimLeg,
  computeCurvedSpineMid,
  positionBandBetween,
  positionBarBetween,
  swingPhase,
  type AnimationFrameOutput,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import { RIG_DIMS, type RigPose } from '@/reboot/workout/studio3d/rigTypes';

/** Bodyweight rows, shrugs and everything done face down. */

const { lerp, smoothstep } = THREE.MathUtils;
const SIDES = ['L', 'R'] as const;
type Side = (typeof SIDES)[number];
const sign = (side: Side) => (side === 'L' ? 1 : -1);
const breath = (cycle01: number) => Math.sin(cycle01 * Math.PI * 2);

/** Trunk whose spine points along `up` with the chest facing `front`. */
export function trunkAlong(
  pelvis: THREE.Vector3,
  up: THREE.Vector3,
  front: THREE.Vector3,
): RigPose {
  const at = (d: number) => pelvis.clone().addScaledVector(up, d);
  return {
    pelvis,
    ribcage: at(0.44),
    head: at(0.64),
    torsoForward: front.clone(),
    torsoRight: v(-1, 0, 0),
    handL: at(0.44),
    handR: at(0.44),
    footL: pelvis.clone(),
    footR: pelvis.clone(),
    elbowPoleL: v(1, 0, 0),
    elbowPoleR: v(-1, 0, 0),
    kneePoleL: front.clone(),
    kneePoleR: front.clone(),
  };
}

/** Direction in the trunk's own frame: outwards to `side`, towards the head, out of the chest. */
export function local(pose: RigPose, side: Side, [x, y, z]: Vec): THREE.Vector3 {
  const up = pose.ribcage.clone().sub(pose.pelvis).normalize();
  return up
    .multiplyScalar(y)
    .addScaledVector(pose.torsoForward, z)
    .addScaledVector(pose.torsoRight, -sign(side) * x);
}

/** Hands placed from the ribcage point in the trunk's own frame. */
function handsOn(pose: RigPose, at: Vec, pole: Vec) {
  for (const side of SIDES) {
    pose[`hand${side}`] = pose.ribcage.clone().add(local(pose, side, at));
    pose[`elbowPole${side}`] = local(pose, side, pole).normalize();
  }
}

/** Fingertips beside the temples, elbows wide. */
function handsAtTemples(pose: RigPose) {
  for (const side of SIDES) {
    pose[`hand${side}`] = pose.head.clone().add(local(pose, side, [0.15, 0, 0.03]));
    pose[`elbowPole${side}`] = local(pose, side, [0.95, -0.25, -0.1]).normalize();
    pose[`handPosture${side}`] = 'neutral';
  }
}

// ---------------------------------------------------------------------------
// Bodyweight rows
// ---------------------------------------------------------------------------

const LEG = RIG_DIMS.thigh + RIG_DIMS.shin - 0.006;
const HEEL_TOES = v(0, 0.88, 0.48).normalize();
const HEEL_UP = v(0, 0.48, -0.88).normalize();

type RowLine = {
  /** Height of the bar or rings. */
  height: number;
  /** Where the grip meets the body: up from the hips and out of the trunk's centre. */
  meet: readonly [up: number, out: number];
  hands: readonly [hang: number, top: number];
  pole: readonly [Vec, Vec];
};

/** What a variation does differently from the plain row its spec describes. */
export type RowChange = Partial<RowLine> & {
  /** Turn of the rings at the hang and at the top: 0 palms down, 1 facing, 2 palms up. */
  turn?: readonly [number, number];
  /** Elbows stay locked; only the shoulder blades lift the chest. */
  scapular?: boolean;
  /** Stays this far up. */
  holdAt?: number;
  /** Both hands side by side on one handle. */
  oneHandle?: boolean;
  /** Bar this far above the hands, and what the hands hold instead. */
  barAbove?: number;
  gear?: (eq: EquipmentSet, pose: RigPose, barY: number) => void;
};

function rowLine(spec: PullMotionSpec): RowLine {
  const { style, grip, sideMode } = spec;
  const rings = spec.posture === 'ring_row';
  const w = spec.width ?? 0.3;
  const tuck = [
    [0.4, -0.6, -0.6],
    [0.3, -0.6, -0.74],
  ] as const;
  const flared = [
    [0.8, -0.35, -0.4],
    [0.9, -0.2, -0.4],
  ] as const;
  const mid = [
    [0.65, -0.5, -0.5],
    [0.65, -0.45, -0.6],
  ] as const;
  const line: RowLine = rings
    ? { height: 0.92, meet: [0.27, 0.1], hands: [0.2, 0.29], pole: tuck }
    : { height: 0.92, meet: [0.33, 0.165], hands: [w, w], pole: mid };
  if (sideMode === 'right') {
    return { ...line, hands: [0.1, rings ? 0.24 : 0.14], pole: tuck };
  }
  switch (style) {
    case 'feet_elevated':
      return { ...line, height: 1.06 };
    case 'wide':
      return { ...line, meet: [0.38, 0.165], pole: flared };
    case 'archer':
      return { ...line, meet: [0.36, 0.17], hands: rings ? [0.24, 0.24] : [w, w] };
    case 'curl':
      // Elbows stay in front while the forehead travels to the bar.
      return {
        ...line,
        height: 1.02,
        meet: [0.6, 0.2],
        pole: [
          [0.12, -0.7, 0.7],
          [0.12, -0.75, 0.65],
        ],
      };
    case 'face_pull':
      return { height: 1.22, meet: [0.58, 0.1], hands: [0.17, 0.3], pole: flared };
    case 'rear_delt':
      return {
        height: 1.34,
        meet: [0.74, 0.02],
        hands: [0.17, 0.42],
        pole: [
          [0.85, -0.4, -0.3],
          [0.75, -0.65, -0.05],
        ],
      };
    default:
      return grip === 'supinated' ? { ...line, meet: [0.29, 0.165], pole: tuck } : line;
  }
}

/** A plank that turns about the heels between a straight-arm hang and the grip at `meet`. */
function plankPath(line: RowLine, floorY: number, gripZ: number, scapular = false) {
  const ankleY = floorY + 0.055 + RIG_DIMS.ankleHeight * HEEL_UP.y;
  const along = LEG + line.meet[0];
  const solve = (f: (a: number) => number, from: number, to: number) => {
    let [lo, hi] = [from, to];
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (f(mid) < 0) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  const top = solve(
    (a) => ankleY + along * Math.sin(a) + line.meet[1] * Math.cos(a) - line.height,
    -0.3,
    1.3,
  );
  const ankleZ = gripZ + along * Math.cos(top) - line.meet[1] * Math.sin(top);
  const across = line.hands[0] - RIG_DIMS.shoulderHalfWidth;
  const straight = (blade: number) =>
    solve(
      (a) => {
        const s = LEG + 0.44;
        const y = ankleY + s * Math.sin(a) + blade * Math.cos(a) - RIG_DIMS.shoulderDrop;
        const z = ankleZ - s * Math.cos(a) + blade * Math.sin(a);
        return 0.518 - Math.hypot(across, line.height - y, gripZ - z);
      },
      top - 0.8,
      top,
    );
  return {
    ankleY,
    ankleZ,
    hang: straight(scapular ? 0.045 : 0.03),
    top: scapular ? straight(-0.035) : top,
  };
}

export function createBodyweightRow(spec: PullMotionSpec, change: RowChange = {}) {
  const rings = spec.posture === 'ring_row';
  const { style, sideMode = 'bilateral', grip = 'pronated' } = spec;
  const oneArm = sideMode === 'right';
  const archer = style === 'archer';
  const raised = style === 'feet_elevated';
  const line: RowLine = { ...rowLine(spec), ...change };
  const { scapular, holdAt } = change;
  const gripZ = rings ? 0 : -0.04;
  const path = plankPath(line, raised ? 0.5 : 0, gripZ, scapular);

  return ({ depth, phaseIndex, cycle01, eq }: ExerciseAnimContext): AnimationFrameOutput => {
    const { l, r } = evalSideWaves(cycle01, depth, sideMode);
    const moving = archer || oneArm ? Math.max(l, r) : (l + r) / 2;
    const pull = holdAt === undefined ? moving : holdAt + 0.02 * breath(cycle01);
    const a = lerp(path.hang, path.top, pull);
    const up = v(0, Math.sin(a), -Math.cos(a));
    const front = v(0, Math.cos(a), Math.sin(a));
    const ankle = v(0, path.ankleY, path.ankleZ);
    const pose = trunkAlong(
      ankle.clone().addScaledVector(up, archer ? LEG - 0.014 : LEG),
      up,
      front,
    );
    // An archer row carries the chest over to the bending arm.
    const shift = archer ? 0.2 * (l - r) : 0;
    pose.pelvis.x = shift * 0.62;
    pose.ribcage.x = shift;
    pose.head.x = shift * 1.15;
    pose.headForward = front.clone().addScaledVector(up, -0.12).normalize();

    for (const side of SIDES) {
      const s = sign(side);
      const t = holdAt === undefined ? (side === 'L' ? l : r) : pull;
      pose[`foot${side}`]
        .copy(ankle)
        .addScaledVector(HEEL_UP, -RIG_DIMS.ankleHeight)
        .setX(s * (oneArm ? 0.27 : 0.13));
      if (oneArm) pose[`foot${side}`].z -= 0.035;
      pose[`footForward${side}`] = HEEL_TOES.clone();
      const x =
        archer && rings
          ? 0.24 + 0.29 * (side === 'L' ? r : l)
          : lerp(line.hands[0], line.hands[1], t);
      pose[`hand${side}`] = v(s * x, line.height, gripZ);
      const from = v(...line.pole[0]);
      const pole = from.lerp(v(...line.pole[1]), t);
      pose[`elbowPole${side}`] = local(pose, side, [pole.x, pole.y, pole.z]).normalize();
      pose[`shoulderProtract${side}`] = scapular
        ? lerp(0.045, -0.035, pull)
        : lerp(0.03, -0.025, archer ? t : pull);
    }
    if (oneArm) {
      // The free hand rests on its own hip.
      pose.shoulderProtractL = 0;
      pose.handL = pose.pelvis.clone().add(local(pose, 'L', [0.17, 0.05, 0.05]));
      pose.elbowPoleL = local(pose, 'L', [0.85, 0, -0.5]).normalize();
      pose.handPostureL = 'neutral';
    }

    if (rings) {
      let turn = 0.25 + 0.75 * pull;
      if (style === 'face_pull') turn = 0;
      if (style === 'rear_delt') turn = 0.9 * pull;
      if (change.turn) turn = lerp(change.turn[0], change.turn[1], pull);
      if (oneArm) {
        // The spare ring hangs still beside the working one.
        const both = { ...pose, handL: v(0.34, line.height, 0) };
        hangRings(eq, both, turn, 0.24, 1);
        pose.handGripAxisR = both.handGripAxisR;
      } else if (change.oneHandle) {
        const middle = v(0, line.height, gripZ);
        const both = { ...pose, handL: middle, handR: middle.clone() };
        hangRings(eq, both, 0, 0, 1);
        pose.handGripAxisL = both.handGripAxisL;
        pose.handGripAxisR = both.handGripAxisR;
      } else {
        hangRings(eq, pose, turn, archer ? 0.3 : 0.26, 1);
      }
      if (spec.gripStyle === 'false_grip') {
        hookWrists(pose, front.clone().addScaledVector(up, 0.6));
      }
    } else {
      const smith = eq.use('smithRack');
      smith.root.rotation.y = Math.PI;
      smith.plates.visible = false;
      const barY = line.height + (change.barAbove ?? 0);
      smith.bar.position.set(0, barY, -gripZ);
      const palms = grip === 'supinated' ? 'supinated' : 'pronated';
      if (change.gear) change.gear(eq, pose, barY);
      else setGrip(pose, 'R', palms);
      if (!oneArm && !change.gear) setGrip(pose, 'L', palms);
    }
    if (raised) eq.use('plyoBox').root.position.set(0, 0, path.ankleZ + 0.13);

    return {
      pose,
      phaseIndex: archer ? swingPhase(cycle01) : phaseIndex,
      contraction01: pull,
      cycle01,
    };
  };
}

// ---------------------------------------------------------------------------
// Shrugs
// ---------------------------------------------------------------------------

export function shrugRecipe(spec: PullMotionSpec): PullRecipe {
  const { equip, style, sideMode } = spec;
  const oneArm = sideMode === 'right';
  const rope = equip === 'cable_rope';
  const cable = rope || equip === 'cable_bar';
  const power = style === 'power';
  const behind = style === 'behind_back';
  const smith = equip === 'smith';
  const bodyZ = smith ? -0.1 : cable ? -0.08 : 0;

  let [x, z] = [spec.width ?? 0.3, 0.14];
  if (behind) z = -0.19;
  if (equip === 'trap_bar') [x, z] = [0.34, 0.03];
  if (smith) z = 0.04;
  if (cable) z = 0.16;
  if (equip === 'dumbbell_single') [x, z] = [0.29, 0.02];
  if (equip === 'band_floor') [x, z] = [0.27, 0.05];
  const hammer = rope || ['trap_bar', 'dumbbell_single', 'band_floor'].includes(equip);

  return {
    side: sideMode,
    protract: behind ? [0, -0.05] : cable ? [0.03, -0.03] : [0.01, -0.015],
    lift: [-0.03, power ? 0.09 : 0.08],
    grip: hammer ? 'hammer' : 'pronated',
    pole: [
      [0.3, 0, -0.95],
      [0.3, 0, -0.95],
    ],
    body: ({ pull }) => {
      // The power version dips and snaps the hips before the shoulders rise.
      const drive = power ? smoothstep(pull, 0, 0.6) : 1;
      return standing({
        y: lerp(0.8, 0.885, drive),
        z: bodyZ + lerp(-0.1, 0, drive),
        lean: lerp(0.3, behind ? -0.02 : cable ? -0.03 : 0.02, drive),
        footZ: bodyZ + 0.02,
      });
    },
    free: { at: [0.27, 0.84, 0], pole: [0.95, 0, -0.3] },
    arms: (pose, { l, r }) => {
      for (const side of oneArm ? (['R'] as const) : SIDES) {
        const handX = rope ? lerp(0.07, 0.12, side === 'L' ? l : r) : x;
        const { shoulder } = solveRig(pose)[side];
        // Straight arms: the hands travel exactly as far as the shoulders do.
        const drop = Math.sqrt(
          0.516 ** 2 - (handX - Math.abs(shoulder.x)) ** 2 - (z - shoulder.z) ** 2,
        );
        pose[`hand${side}`].set(sign(side) * handX, shoulder.y - drop, z);
      }
    },
    gear: (eq, pose, { pull }) => {
      if (smith) eq.use('smithRack').bar.position.set(0, pose.handL.y, z);
      else if (equip === 'cable_bar') cableBar(eq, pose, pull * 0.4, 'floor');
      else if (rope) cableRope(eq, pose, pull * 0.4, 'floor');
      else if (equip === 'band_floor') floorBand(eq, pose);
      else holdWeight(eq, pose, equip, oneArm ? ['R'] : SIDES);
    },
  };
}

// ---------------------------------------------------------------------------
// 45-degree back extensions
// ---------------------------------------------------------------------------

export function evaluateBackExtension(
  spec: PullMotionSpec,
  { depth, phaseIndex, cycle01, eq }: ExerciseAnimContext,
): AnimationFrameOutput {
  const { equip, style, isHold } = spec;
  eq.use('romanChair');
  const ext = isHold ? 1 : 1 - depth;
  const rounded = style === 'rounded';
  const ang = lerp(rounded ? 1.78 : 2.0, 0.76, ext);
  const pose = trunkAlong(
    v(0, 0.96, 0.17),
    v(0, Math.cos(ang), Math.sin(ang)),
    v(0, -Math.sin(ang), Math.cos(ang)),
  );
  if (rounded) {
    // The spine curls over the pad at the bottom and unrolls from the hips up.
    const curl = 1 - smoothstep(ext, 0.1, 1);
    const front = pose.torsoForward.clone();
    pose.pelvisForward = front.clone().applyAxisAngle(v(1, 0, 0), -0.45 * curl);
    pose.pelvisRight = v(-1, 0, 0);
    pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, front, -0.085 * curl);
    pose.torsoForward.applyAxisAngle(v(1, 0, 0), 0.55 * curl);
    const neck = ang + 0.75 * curl;
    pose.head = pose.ribcage.clone().add(v(0, 0.2 * Math.cos(neck), 0.2 * Math.sin(neck)));
    pose.headForward = v(0, -Math.sin(neck), Math.cos(neck));
  }
  if (isHold) {
    pose.spineMid = computeCurvedSpineMid(
      pose.pelvis,
      pose.ribcage,
      pose.torsoForward,
      0.006 + 0.006 * breath(cycle01),
    );
  }
  for (const side of SIDES) {
    pose[`foot${side}`].set(sign(side) * 0.15, 0.258, -0.372);
    pose[`footForward${side}`] = v(0, -0.66, 0.75).normalize();
    pose[`kneePole${side}`] = v(0, -0.66, 0.75).normalize();
  }
  if (style === 'single_leg') {
    // The spare leg hovers above the roller.
    aimLeg(pose, 'R', v(-0.08, -0.34, -0.94), v(-0.04, -0.34, -0.94), v(0, -0.9, -0.3));
  }

  if (equip === 'barbell') {
    // The bar hangs from straight arms under the shoulders.
    for (const side of SIDES) {
      pose[`hand${side}`] = v(sign(side) * 0.27, pose.ribcage.y - 0.53, pose.ribcage.z + 0.02);
      pose[`elbowPole${side}`] = local(pose, side, [0.6, -0.6, -0.5]).normalize();
      setGrip(pose, side, 'pronated');
    }
    holdWeight(eq, pose, 'barbell', SIDES);
  } else if (equip === 'plate') {
    handsOn(pose, [0.17, -0.06, 0.18], [0.75, -0.6, 0.1]);
    for (const side of SIDES) pose[`handGripAxis${side}`] = local(pose, side, [0, 1, 0]);
    holdWeight(eq, pose, 'plate', SIDES);
  } else if (equip === 'band_floor') {
    // Both ends are held at the collarbones; the loop runs under the front of the bench.
    handsOn(pose, [0.13, 0.03, 0.14], [0.6, -0.8, 0.1]);
    positionBandBetween(eq.use('resistanceBand'), [pose.handL, v(0, 0.05, 0.5), pose.handR]);
  } else {
    // Arms crossed over the chest, one above the other.
    for (const side of SIDES) {
      const over = side === 'L' ? 0 : 1;
      pose[`hand${side}`] = pose.ribcage
        .clone()
        .add(local(pose, side, [-0.1, -0.05 - 0.05 * over, 0.15 + 0.045 * over]));
      pose[`elbowPole${side}`] = local(pose, side, [0.6, -0.8, 0.15]).normalize();
      pose[`handPosture${side}`] = 'neutral';
    }
  }
  return { pose, phaseIndex, contraction01: isHold ? 0.85 : ext, cycle01 };
}

// ---------------------------------------------------------------------------
// Prone raises
// ---------------------------------------------------------------------------

export const PRONE_TOES = v(0, -0.25, -0.97).normalize();

/** Lying face down; `chest` lifts the ribs and each leg can rise on its own. */
export function lyingProne(chest: number, legs: Record<Side, number>): RigPose {
  const pose = trunkAlong(v(0, 0.15, -0.06), v(0, 0.08, 1).normalize(), v(0, -1, 0));
  pose.ribcage = v(0, 0.185 + chest * 0.14, 0.36 - chest * 0.02);
  pose.head = v(0, 0.205 + chest * 0.2, 0.56 - chest * 0.03);
  pose.spineMid = v(0, 0.165 + chest * 0.04, 0.15);
  pose.torsoForward = v(0, -0.96, 0.22 + chest * 0.3).normalize();
  pose.headForward = v(0, -0.85 + chest * 0.12, 0.5 + chest * 0.15).normalize();
  pose.pelvisForward = v(0, -1, 0);
  pose.pelvisRight = v(-1, 0, 0);
  for (const side of SIDES) {
    pose[`foot${side}`].set(sign(side) * 0.13, 0.17 + legs[side] * 0.24, -0.9 + legs[side] * 0.05);
    pose[`footForward${side}`] = PRONE_TOES.clone();
    pose[`kneePole${side}`] = v(sign(side) * 0.12, -0.99, 0).normalize();
  }
  return pose;
}

function reachOverhead(pose: RigPose, side: Side, lift: number) {
  pose[`hand${side}`].set(sign(side) * 0.24, 0.13 + lift * 0.3, 0.85 - lift * 0.05);
  pose[`elbowPole${side}`] = v(sign(side) * 0.55, 0.35, -0.7).normalize();
  pose[`handPosture${side}`] = 'flat';
  pose[`handForward${side}`] = v(0, 0.02 + lift * 0.4, 1).normalize();
  pose[`handPalmNormal${side}`] = v(0, 1, 0);
}

/** Centre of a body part resting on a ball, `phi` radians behind its top. */
const overBall = (radius: number, gap: number, phi: number) =>
  v(0, radius + (radius + gap) * Math.cos(phi), -(radius + gap) * Math.sin(phi));

function ballBackExtension(lift: number, eq: EquipmentSet): RigPose {
  const [radius, gap, phi] = [0.32, 0.12, 0.92];
  eq.use('swissBall').root.position.set(0, radius, 0);
  const pelvis = overBall(radius, gap, phi);
  const flex = 1 - lift;
  // From wrapped over the ball to one line with the legs.
  const straight = v(0, 0.61, 0.79).normalize();
  const draped = overBall(radius, gap, phi - 2 * Math.asin(0.22 / (radius + gap)))
    .sub(pelvis)
    .normalize();
  const up = straight.lerp(draped, flex).normalize();
  const front = v(0, -up.z, up.y);
  const pose = trunkAlong(pelvis, up, front);
  const bend = 0.6 * flex;
  const turned = (dir: THREE.Vector3, a: number) => dir.clone().applyAxisAngle(v(1, 0, 0), a);
  pose.torsoForward = turned(front, bend);
  pose.pelvisForward = turned(front, -bend);
  pose.pelvisRight = v(-1, 0, 0);
  pose.spineMid = pelvis
    .clone()
    .lerp(pose.ribcage, 0.5)
    .addScaledVector(front, -0.075 * flex);
  pose.head = pose.ribcage.clone().addScaledVector(turned(up, bend * 1.2), 0.2);
  pose.headForward = turned(front, bend).addScaledVector(up, 0.25).normalize();
  handsAtTemples(pose);
  for (const side of SIDES) {
    const s = sign(side);
    pose[`foot${side}`].set(s * 0.2, 0.13, -1.09);
    pose[`footForward${side}`] = v(0, -0.75, 0.66).normalize();
    pose[`kneePole${side}`] = v(s * 0.1, -0.75, 0.65).normalize();
  }
  return pose;
}

export function evaluateProne(
  spec: PullMotionSpec,
  { depth, phaseIndex, cycle01, eq }: ExerciseAnimContext,
): AnimationFrameOutput {
  const { style, sideMode, equip } = spec;
  const lift = 1 - depth;
  if (style === 'ball') {
    return { pose: ballBackExtension(lift, eq), phaseIndex, contraction01: lift, cycle01 };
  }

  eq.floorMat.visible = true;
  if (sideMode === 'alternating') {
    // Opposite arm and leg rise together.
    const { l, r } = evalSideWaves(cycle01, depth, 'alternating');
    const active = Math.max(l, r);
    const pose = lyingProne(0.2 + 0.25 * active, { L: r, R: l });
    reachOverhead(pose, 'L', l);
    reachOverhead(pose, 'R', r);
    return { pose, phaseIndex: swingPhase(cycle01), contraction01: active, cycle01 };
  }
  if (equip === 'dowel') {
    const pose = lyingProne(0.62, { L: 0, R: 0 });
    // Up and over the back of the head on the way to the shoulder blades.
    const path = new THREE.QuadraticBezierCurve3(
      v(0.36, 0.34, 0.82),
      v(0.42, 0.72, 0.62),
      v(0.38, 0.44, 0.35),
    );
    const hand = path.getPoint(lift);
    for (const side of SIDES) {
      const s = sign(side);
      pose[`hand${side}`] = v(s * hand.x, hand.y, hand.z);
      pose[`elbowPole${side}`] = v(s * 0.85, -0.15, -0.5).normalize();
      pose[`shoulderLift${side}`] = lerp(0.02, -0.03, lift);
      pose[`handGripAxis${side}`] = v(1, 0, 0);
    }
    positionBarBetween(eq.use('mobilityDowel').root, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  }
  const pose = lyingProne(lift, { L: -0.12, R: -0.12 });
  handsAtTemples(pose);
  return { pose, phaseIndex, contraction01: lift, cycle01 };
}

// ---------------------------------------------------------------------------
// Reverse hypers
// ---------------------------------------------------------------------------

export function swingLeg(pose: RigPose, side: Side, ang: number, out = 0.05) {
  const leg = v(sign(side) * out, Math.sin(ang), -Math.cos(ang));
  const toes = v(0, -Math.cos(ang), -Math.sin(ang)).addScaledVector(leg, 0.9);
  aimLeg(pose, side, leg, leg, toes);
  pose[`kneePole${side}`] = v(sign(side) * out, -Math.cos(ang), -Math.sin(ang)).normalize();
}

function holdSides(pose: RigPose, at: Vec, pole: Vec, bar: Vec) {
  for (const side of SIDES) {
    const s = sign(side);
    pose[`hand${side}`] = v(s * at[0], at[1], at[2]);
    pose[`elbowPole${side}`] = v(s * pole[0], pole[1], pole[2]).normalize();
    pose[`handGripAxis${side}`] = v(bar[0], bar[1] * s, bar[2]);
  }
  pose.headForward = v(0, -0.85, 0.52).normalize();
}

/** Hips on a small ball, palms on the floor in front of it. */
function overSmallBall(eq: EquipmentSet, phi: number): RigPose {
  const [radius, gap] = [0.256, 0.11];
  const ball = eq.use('swissBall').root;
  ball.scale.setScalar(radius / 0.32);
  ball.position.set(0, radius, 0);
  const ribPhi = phi - 2 * Math.asin(0.22 / (radius + gap));
  const pelvis = overBall(radius, gap, phi);
  const ribs = overBall(radius, gap, ribPhi);
  const up = ribs.clone().sub(pelvis).normalize();
  const pose = trunkAlong(pelvis, up, v(0, -up.z, up.y));
  pose.spineMid = overBall(radius, gap, (phi + ribPhi) / 2);
  pose.pelvisForward = v(0, -Math.cos(phi - 0.15), Math.sin(phi - 0.15));
  pose.pelvisRight = v(-1, 0, 0);
  pose.torsoForward = v(0, -Math.cos(ribPhi + 0.15), Math.sin(ribPhi + 0.15));
  pose.head = ribs.clone().add(v(0, -0.09, 0.18));
  pose.headForward = v(0, -0.95, 0.3).normalize();
  for (const side of SIDES) {
    const s = sign(side);
    pose[`hand${side}`].set(s * 0.24, 0.025, 0.36);
    pose[`elbowPole${side}`] = v(s * 0.7, 0.1, -0.6).normalize();
    pose[`handPosture${side}`] = 'flat';
    pose[`handForward${side}`] = v(s * 0.15, 0, 1).normalize();
    pose[`handPalmNormal${side}`] = v(0, 1, 0);
  }
  return pose;
}

export function evaluateReverseHyper(
  spec: PullMotionSpec,
  { depth, phaseIndex, cycle01, eq }: ExerciseAnimContext,
): AnimationFrameOutput {
  const { style, sideMode } = spec;
  const lift = 1 - depth;
  let pose: RigPose;
  // Legs from the floor, or a deeper hang off the high bench, up to level with the back.
  let hang = -0.48;
  if (style === 'bench') {
    eq.flatBench.visible = true;
    eq.setFlatBenchElevated(true);
    pose = trunkAlong(v(0, 0.8, -0.66), v(0, 0, 1), v(0, -1, 0));
    holdSides(pose, [0.17, 0.62, 0.1], [0.8, 0.5, 0.1], [0, 0, 1]);
    hang = -0.86;
  } else if (style === 'ball') {
    pose = overSmallBall(eq, 0.6);
    hang = -0.5;
  } else {
    eq.use('plyoBox').root.position.set(0, 0, 0.24);
    pose = trunkAlong(v(0, 0.58, -0.02), v(0, 0.045, 1).normalize(), v(0, -1, 0));
    holdSides(pose, [0.32, 0.36, 0.46], [0.6, 0.4, 0.7], [0, 1, 0]);
  }

  const ang = lerp(hang, 0.03, lift);
  swingLeg(pose, 'R', ang);
  // In the single-leg version the other leg keeps hanging.
  swingLeg(pose, 'L', sideMode === 'right' ? hang : ang);

  if (style === 'banded') {
    const legs = solveRig(pose);
    const heel = (side: Side) => legs[side].ankle.clone().add(v(0, -0.02, -0.05));
    positionBandBetween(eq.use('resistanceBand'), [
      v(0.33, 0.06, 0.05),
      heel('L'),
      heel('R'),
      v(-0.33, 0.06, 0.05),
    ]);
  }
  return { pose, phaseIndex, contraction01: lift, cycle01 };
}
