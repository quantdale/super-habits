import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  aimLeg,
  computeCurvedSpineMid,
  keyframes,
  positionSegmentBetween,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import { RIG_DIMS, type RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  lockoutAngle,
  makeLine,
  plankPose,
} from '@/reboot/workout/studio3d/animations/builders/push/pushups';
import {
  ARM_REACH,
  breath,
  mix,
  mixV,
  on,
  plantHand,
  shoulderAt,
  SIDES,
  v,
  type Phase,
  type Side,
} from '@/reboot/workout/studio3d/animations/builders/push/shared';

export type GroundDrillSpec = {
  kind: 'ground_drill';
  /**
   * `slider_*` glide the hands on discs: `slider_reach` sends the right hand out and back,
   * `slider_reset` lowers through a fly and comes back up from the knees.
   * `knuckles`, `finger_push`, `dorsal_rock` and `fist_hold` load the wrists on all fours.
   */
  drill:
    | 'slider_reach'
    | 'slider_reset'
    | 'cobra'
    | 'fist_hold'
    | 'knuckles'
    | 'finger_push'
    | 'dorsal_rock'
    | 'press_float'
    | 'strap_pike'
    | 'tuck_planche_press'
    | 'impossible_dip'
    | 'russian_dip';
  /** Path of the sliding hand. */
  path?: 'forward' | 'diagonal' | 'circle' | 'reverse_circle';
  /** Neutral grip on low bars (cobra). */
  parallettes?: boolean;
  /** Legs wide (press float). */
  straddle?: boolean;
  hold?: boolean;
};

const FLOOR = 0.032;
const SLIDE = 0.045;
const SPINE = 0.44;
const LEG = 0.818;

export function createGroundDrillEvaluator(spec: GroundDrillSpec): ExerciseEvaluator {
  switch (spec.drill) {
    case 'slider_reach':
      return sliderReach(spec.path ?? 'forward');
    case 'slider_reset':
      return sliderReset;
    case 'cobra':
      return cobra(spec.parallettes);
    case 'press_float':
      return pressFloat(spec);
    case 'strap_pike':
      return strapPike;
    case 'tuck_planche_press':
      return tuckPlanchePress;
    case 'impossible_dip':
      return forearmDip(false);
    case 'russian_dip':
      return forearmDip(true);
    default:
      return wristDrill(spec.drill);
  }
}

/** Shows a disc under each sliding hand. */
function putSliders(eq: EquipmentSet, pose: RigPose, sides: readonly Side[]) {
  const sliders = eq.use('floorSliders');
  for (const side of SIDES) {
    const disc = side === 'L' ? sliders.discL : sliders.discR;
    disc.visible = sides.includes(side);
    disc.position.copy(pose[`hand${side}`]).setY(0.012);
  }
}

const bentBack = v(0.4, 0.5, -0.75);

/** The left arm bends under the chest while the straight right arm glides out on a disc. */
function sliderReach(path: NonNullable<GroundDrillSpec['path']>): ExerciseEvaluator {
  const line = makeLine('floor', 0.2);
  const lowAngle = Math.asin((0.2 - line.pivot.y) / line.length);
  const handZ = line.pivot.z + line.length * Math.cos(Math.asin((0.53 - line.pivot.y) / 1.265));
  const base = { L: v(0.22, FLOOR, handZ - 0.02), R: v(-0.22, SLIDE, handZ) };
  const top = lockoutAngle(line, base, lowAngle, 0.015);
  const circling = path === 'circle' || path === 'reverse_circle';

  return ({ eq, depth, phaseIndex, cycle01 }) => {
    eq.floorMat.visible = true;
    let down = depth;
    let out = depth;
    let heading = path === 'diagonal' ? 0.75 : 0.02;
    let phase: Phase = phaseIndex;
    if (circling) {
      down = keyframes(cycle01, [
        [0, 0],
        [0.32, 1],
        [0.56, 1],
        [0.88, 0],
      ]);
      out = keyframes(cycle01, [
        [0, 0],
        [0.24, 1],
        [0.62, 1],
        [0.88, 0],
      ]);
      // Forward and round to the side, or the same arc the other way
      const sweep = keyframes(cycle01, [
        [0, 0],
        [0.2, 0],
        [0.62, 1],
        [0.95, 1],
        [1, 0],
      ]);
      heading = 1.5 * (path === 'circle' ? sweep : 1 - sweep);
      phase = cycle01 < 0.24 ? 0 : cycle01 < 0.6 ? 1 : cycle01 < 0.86 ? 2 : 3;
    }
    const pose = plankPose(line, mix(top, lowAngle, down), 0.05 * down, 0.01);
    const s = shoulderAt(pose, 'R');
    const flat = Math.sqrt(Math.max(0, 0.505 ** 2 - (s.y - SLIDE) ** 2));
    const far = v(s.x - Math.sin(heading) * flat, SLIDE, s.z + Math.cos(heading) * flat);
    plantHand(pose, 'L', base.L);
    plantHand(
      pose,
      'R',
      mixV(base.R, far, out),
      undefined,
      v(-Math.sin(heading * out), 0, Math.cos(heading * out)),
    );
    pose.elbowPoleL.copy(bentBack).normalize();
    pose.elbowPoleR.set(-0.5, 0.7, -0.4).normalize();
    putSliders(eq, pose, ['R']);
    return { pose, phaseIndex: phase, contraction01: 0.35 + 0.65 * down, cycle01 };
  };
}

/** Straight body to the mat through a wide fly, then the knees go down for the way back up. */
const sliderReset: ExerciseEvaluator = ({ eq, cycle01 }) => {
  eq.floorMat.visible = true;
  const open = keyframes(cycle01, [
    [0, 0],
    [0.42, 1],
    [0.54, 1],
    [0.64, 0],
  ]);
  // 1 while the knees carry the weight on the mat
  const kneel = keyframes(cycle01, [
    [0, 0],
    [0.4, 0],
    [0.48, 1],
    [0.84, 1],
    [0.96, 0],
  ]);
  const rise = keyframes(cycle01, [
    [0, 1],
    [0.52, 0],
    [0.62, 0.06],
    [0.8, 1],
  ]);
  const line = makeLine('floor');
  const at = {
    L: v(mix(0.24, 0.67, open), SLIDE, 0.38),
    R: v(-mix(0.24, 0.67, open), SLIDE, 0.38),
  };
  const plank = lockoutAngle(line, at, 0.01, 0.01);
  // Shins tip down until the knees touch, and the trunk hinges up from them
  const shin = mix(plank, -0.24, kneel);
  const knee = line.pivot.clone().add(v(0, 0.41 * Math.sin(shin), 0.41 * Math.cos(shin)));
  const place = (angle: number) => {
    const along = v(0, Math.sin(angle), Math.cos(angle));
    const pose = plankPose(line, angle, 0, 0.01);
    pose.pelvis.copy(knee).addScaledVector(along, RIG_DIMS.thigh);
    pose.ribcage.copy(pose.pelvis).addScaledVector(along, SPINE);
    pose.head.copy(pose.ribcage).addScaledVector(along, 0.2);
    return pose;
  };
  let straight = -0.1;
  while (straight < 0.9) {
    const pose = place(straight + 0.005);
    if (shoulderAt(pose, 'L').distanceTo(at.L) > ARM_REACH) break;
    straight += 0.005;
  }
  const flat = Math.asin(THREE.MathUtils.clamp((0.155 - knee.y) / 0.86, -0.3, 0.5));
  // The last few centimetres to the mat come as the knees go down
  const land = keyframes(cycle01, [
    [0, 0],
    [0.4, 0],
    [0.48, 1],
    [0.86, 1],
    [0.98, 0],
  ]);
  const pose = place(mix(Math.max(flat, plank), mix(flat, straight, rise), land));
  for (const side of SIDES) {
    plantHand(pose, side, at[side], undefined, on(side, v(0.25 * open, 0, 1)));
    pose[`elbowPole${side}`].copy(on(side, v(0.55, 0.6, -0.55))).normalize();
    if (kneel > 0) pose[`kneePole${side}`].set(0, -1, 0.3).normalize();
  }
  putSliders(eq, pose, SIDES);
  const phaseIndex: Phase = cycle01 < 0.42 ? 0 : cycle01 < 0.6 ? 1 : cycle01 < 0.84 ? 2 : 3;
  return { pose, phaseIndex, contraction01: 0.35 + 0.65 * open, cycle01 };
};

/** Hips and thighs stay down while the elbows open from a sphinx to a cobra. */
function cobra(parallettes = false): ExerciseEvaluator {
  const handY = parallettes ? 0.196 : FLOOR;
  const place = (angle: number) => {
    const pose = plankPose(makeLine('floor', 0.09), 0);
    const along = v(0, Math.sin(angle), Math.cos(angle));
    const chest = v(0, -along.z, along.y);
    pose.pelvis.set(0, 0.125, -0.08);
    pose.ribcage.copy(pose.pelvis).addScaledVector(along, SPINE);
    pose.head
      .copy(pose.ribcage)
      .addScaledVector(v(0, Math.sin(angle + 0.35), Math.cos(angle + 0.35)), 0.2);
    pose.torsoForward = chest;
    pose.headForward = v(0, 0.02, 1).normalize();
    pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, chest, 0.03 + 0.03 * angle);
    for (const side of SIDES) {
      aimLeg(pose, side, on(side, v(0.03, -0.09, -1)), v(0, -0.02, -1), v(0, -0.25, -1));
    }
    return pose;
  };
  const handZ = parallettes ? 0.5 : 0.52;
  const hand = v(parallettes ? 0.2 : 0.19, handY, handZ);
  let high = 0.3;
  while (high < 1.2) {
    if (shoulderAt(place(high + 0.005), 'L').distanceTo(hand) > ARM_REACH) break;
    high += 0.005;
  }
  const low = parallettes ? 0.36 : 0.3;
  return ({ eq, depth, phaseIndex, cycle01 }) => {
    eq.floorMat.visible = true;
    const pose = place(mix(high, low, depth));
    for (const side of SIDES) {
      const at = on(side, hand);
      if (parallettes) {
        pose[`hand${side}`].copy(at);
        pose[`handGripAxis${side}`] = v(0, 0, side === 'L' ? -1 : 1);
      } else plantHand(pose, side, at);
      pose[`elbowPole${side}`].copy(on(side, v(0.06, -0.75, -0.66))).normalize();
    }
    if (parallettes) {
      const bars = eq.use('parallettes').root;
      bars.position.set(0, 0, handZ);
      bars.scale.set(hand.x / 0.24, 1, 1);
    }
    return { pose, phaseIndex, contraction01: 0.4 + 0.6 * (1 - depth), cycle01 };
  };
}

/** On hands and knees, arms straight, working the fingers and wrists. */
function wristDrill(
  drill: 'fist_hold' | 'knuckles' | 'finger_push' | 'dorsal_rock',
): ExerciseEvaluator {
  return ({ eq, depth, phaseIndex, cycle01 }) => {
    eq.floorMat.visible = true;
    const work = 1 - depth;
    const lift = drill === 'knuckles' ? 0.075 * work : 0;
    // Forward at the start of the push, back at the end of it
    const rock =
      drill === 'finger_push'
        ? mix(0.15, -0.09, work)
        : drill === 'knuckles'
          ? mix(-0.02, 0.05, work)
          : drill === 'dorsal_rock'
            ? mix(-0.02, -0.13, work)
            : 0;
    const sway = drill === 'fist_hold' ? 0.002 * breath(cycle01) : 0;
    const handZ = drill === 'dorsal_rock' ? 0.24 : 0.3;
    const y = drill === 'fist_hold' ? 0.062 : FLOOR;
    const pose = plankPose(makeLine('knees'), 0.1);
    const reach = drill === 'dorsal_rock' ? 0.505 : ARM_REACH - 0.004;
    const ribZ = handZ + rock;
    const drop = Math.sqrt(reach ** 2 - rock ** 2);
    pose.ribcage.set(0, y + lift + drop + 0.024 + sway, ribZ);
    pose.pelvis.set(0, 0.5, ribZ - Math.sqrt(SPINE ** 2 - (pose.ribcage.y - 0.5) ** 2));
    const along = pose.ribcage.clone().sub(pose.pelvis).normalize();
    pose.head.copy(pose.ribcage).addScaledVector(along, 0.2);
    pose.torsoForward = v(0, -along.z, along.y);
    pose.torsoRight = v(-1, 0, 0);
    pose.headForward = v(0, -0.8, 0.6).normalize();
    pose.shoulderProtractL = pose.shoulderProtractR =
      0.02 + (drill === 'knuckles' ? 0.025 * work : 0);
    // Knees stay on their spot while the trunk rocks
    const knee = v(0, 0.082, handZ - SPINE);
    for (const side of SIDES) {
      const x = side === 'L' ? 0.1 : -0.1;
      pose[`foot${side}`].set(x, 0.05 + 0.06, knee.z - 0.41);
      pose[`footForward${side}`] = v(0, -0.12, -1).normalize();
      pose[`kneePole${side}`].set(0, -0.8, 0.6).normalize();
      const at = on(side, v(drill === 'dorsal_rock' ? 0.17 : 0.2, y, handZ));
      if (drill === 'fist_hold') {
        pose[`hand${side}`].copy(at);
        pose[`handPosture${side}`] = 'fist';
        pose[`handGripAxis${side}`] = v(0, 0, side === 'L' ? -1 : 1);
      } else if (drill === 'dorsal_rock') {
        // Backs of the hands down, fingers pointing at each other
        plantHand(pose, side, at, v(0, -1, 0), on(side, v(-1, 0, 0)));
      } else {
        // The heel of the hand peels up while the knuckles and fingers stay down
        const tip = drill === 'knuckles' ? 0.98 * work : 0.08 + 0.58 * work;
        at.y += drill === 'knuckles' ? lift : 0.042 * work;
        const fingers = on(side, v(0.08, -Math.sin(tip), Math.cos(tip)));
        const normal = v(0, Math.cos(tip), Math.sin(tip));
        plantHand(pose, side, at, normal, fingers);
      }
      pose[`elbowPole${side}`].copy(on(side, v(0.4, 0.1, -0.9))).normalize();
    }
    const effort = drill === 'fist_hold' ? 0.75 : 0.35 + 0.6 * work;
    return { pose, phaseIndex, contraction01: effort, cycle01 };
  };
}

/** Ankle, chest and spine length give the hips, on the upper side of the line. */
function hipsBetween(ankle: THREE.Vector3, leg: number, rib: THREE.Vector3) {
  const dy = rib.y - ankle.y;
  const dz = rib.z - ankle.z;
  const d = Math.min(Math.hypot(dy, dz), leg + SPINE);
  const along = (leg * leg - SPINE * SPINE + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, leg * leg - along * along));
  const uy = dy / Math.hypot(dy, dz);
  const uz = dz / Math.hypot(dy, dz);
  return v(
    0,
    ankle.y + uy * along + Math.abs(uz) * off,
    ankle.z + uz * along - uy * off * Math.sign(uz),
  );
}

function invertedTrunk(pelvis: THREE.Vector3, rib: THREE.Vector3): RigPose {
  const pose = plankPose(makeLine('floor'), 0);
  const along = rib.clone().sub(pelvis).normalize();
  pose.pelvis.copy(pelvis);
  pose.ribcage.copy(rib);
  pose.head.copy(rib).addScaledVector(along, 0.2);
  pose.torsoForward = v(0, -along.z, along.y);
  pose.torsoRight = v(-1, 0, 0);
  for (const side of SIDES) pose[`kneePole${side}`].set(0, 0.2, 0.98).normalize();
  return pose;
}

/** Hips stacked over straight arms while the toes leave the box. */
function pressFloat({ straddle, hold }: GroundDrillSpec): ExerciseEvaluator {
  return ({ eq, depth, phaseIndex, cycle01 }) => {
    eq.floorMat.visible = true;
    const float = hold ? 1 : 1 - depth;
    const breathe = hold ? 0.003 * breath(cycle01) : 0;
    const stance = straddle ? 0.3 : 0.07;
    const handZ = 0.24;
    // Shoulders lean past the fingertips as the feet lighten
    const rib = v(0, FLOOR + 0.545 + breathe, handZ + mix(-0.03, 0.045, float));
    const ankle = v(0, mix(0.665, hold ? 0.72 : 0.8, float) + breathe, mix(-0.4, -0.38, float));
    const leg = Math.sqrt(LEG ** 2 - Math.max(0, stance - 0.098) ** 2);
    const pose = invertedTrunk(hipsBetween(ankle, leg, rib), rib);
    const toes = v(0, mix(-0.68, -0.93, float), mix(0.73, 0.36, float)).normalize();
    const sole = ankle.clone().addScaledVector(v(0, toes.z, -toes.y), -RIG_DIMS.ankleHeight);
    for (const side of SIDES) {
      pose[`foot${side}`].copy(sole).setX(side === 'L' ? stance : -stance);
      pose[`footForward${side}`] = toes.clone();
      pose[`shoulderLift${side}`] = 0.03;
      plantHand(pose, side, on(side, v(0.22, FLOOR, handZ)), undefined, on(side, v(0.12, 0, 1)));
      pose[`elbowPole${side}`].copy(on(side, v(0.6, 0.3, -0.74))).normalize();
    }
    eq.use('plyoBox').root.position.set(0, 0, -0.5);
    return { pose, phaseIndex, contraction01: 0.45 + 0.5 * float, cycle01 };
  };
}

/** Feet in low straps: straight arms push the hips from a plank up over the shoulders. */
const strapPike: ExerciseEvaluator = ({ eq, depth, phaseIndex, cycle01 }) => {
  eq.floorMat.visible = true;
  const pike = 1 - depth;
  const handZ = 0.52;
  const rib = v(0, FLOOR + mix(0.535, 0.548, pike), handZ + mix(0.0, -0.03, pike));
  const ankle = v(0, mix(0.33, 0.44, pike), 0);
  const straight = LEG + SPINE;
  const far = handZ - Math.sqrt(straight ** 2 - (rib.y - 0.33) ** 2) + 0.004;
  ankle.z = mix(far, handZ - 0.5, pike);
  const pose = invertedTrunk(hipsBetween(ankle, LEG, rib), rib);
  const front = pose.pelvis.clone().sub(ankle).normalize();
  const leg = ankle.clone().sub(pose.pelvis).normalize();
  const toes = v(0, leg.z, -leg.y)
    .negate()
    .multiplyScalar(0.55)
    .addScaledVector(leg, 0.83)
    .normalize();
  const instep = v(0, toes.z, -toes.y);
  const rings = eq.use('gymRings');
  const hang = -0.42;
  rings.root.position.set(0, 0, hang);
  for (const side of SIDES) {
    const x = side === 'L' ? 0.1 : -0.1;
    pose[`foot${side}`].copy(ankle).addScaledVector(instep, -RIG_DIMS.ankleHeight).setX(x);
    pose[`footForward${side}`] = toes.clone();
    pose[`kneePole${side}`].set(0, -front.z, front.y);
    pose[`shoulderLift${side}`] = 0.03 * pike;
    plantHand(pose, side, on(side, v(0.21, FLOOR, handZ)), undefined, on(side, v(0.1, 0, 1)));
    pose[`elbowPole${side}`].copy(on(side, v(0.6, 0.3, -0.74))).normalize();
    // The instep rests in the bottom of the ring
    const cradle = v(x, ankle.y - 0.055, ankle.z - hang + leg.z * 0.05);
    const top = v(x, 2.34, 0);
    const up = top.clone().sub(cradle).normalize();
    const ring = rings[`ring${side}`];
    ring.position.copy(cradle);
    ring.quaternion.setFromUnitVectors(v(0, 1, 0), up);
    positionSegmentBetween(rings[`strap${side}`], top, cradle.clone().addScaledVector(up, 0.21));
  }
  return { pose, phaseIndex, contraction01: 0.4 + 0.6 * pike, cycle01 };
};

/** Knees tucked to the chest over the bars while the arms bend and straighten. */
const tuckPlanchePress: ExerciseEvaluator = ({ eq, depth, phaseIndex, cycle01 }) => {
  eq.floorMat.visible = true;
  const shift = v(0, -0.2 * depth, 0.1 * depth);
  const rib = v(0, 0.735, 0.18).add(shift);
  const pelvis = v(0, 0.74, -0.25).add(shift);
  const pose = invertedTrunk(pelvis, rib);
  pose.spineMid = computeCurvedSpineMid(pelvis, rib, pose.torsoForward, -0.06);
  pose.headForward = v(0, -0.75, 0.66).normalize();
  eq.use('parallettes').root.position.set(0, 0, 0);
  for (const side of SIDES) {
    pose[`shoulderProtract${side}`] = mix(0.04, 0.005, depth);
    pose[`hand${side}`].copy(on(side, v(0.24, 0.196, 0)));
    pose[`handGripAxis${side}`] = v(0, 0, side === 'L' ? -1 : 1);
    pose[`elbowPole${side}`].copy(on(side, v(0.3, 0.35, -0.9))).normalize();
    aimLeg(pose, side, on(side, v(-0.03, -0.42, 0.9)), v(0, 0.02, -1), v(0, 0.1, -1));
  }
  return { pose, phaseIndex, contraction01: 0.4 + 0.6 * depth, cycle01 };
};

const BAR = 1.15;
const HAND_Z = 0.1;

/**
 * Dips that use the forearms. Both sink back until the forearms lie along the rails; the Russian
 * version passes through a deep dip on the way down and up.
 */
function forearmDip(russian: boolean): ExerciseEvaluator {
  // Shoulder positions (y, z)
  const top = v(0, BAR + 0.505, HAND_Z + 0.06);
  const deep = v(0, BAR + 0.2, HAND_Z + 0.1);
  const forearms = v(0, BAR + (russian ? 0.285 : 0.31), HAND_Z - 0.3);
  return ({ eq, depth, phaseIndex, cycle01 }) => {
    eq.dipBars.visible = true;
    let phase: Phase = phaseIndex;
    let at: THREE.Vector3;
    // 1 with the forearms on the rails
    let rest: number;
    let down: number;
    if (russian) {
      const stage = (a: number, b: number, c: number, d: number, e: number) =>
        keyframes(cycle01, [
          [0, a],
          [0.24, b],
          [0.4, c],
          [0.52, c],
          [0.68, d],
          [0.9, e],
        ]);
      at = v(
        0,
        stage(top.y, deep.y, forearms.y, deep.y, top.y),
        stage(top.z, deep.z, forearms.z, deep.z, top.z),
      );
      rest = stage(0, 0, 1, 0, 0);
      down = stage(0, 1, 1, 1, 0);
      phase = cycle01 < 0.24 ? 0 : cycle01 < 0.52 ? 1 : cycle01 < 0.7 ? 2 : 3;
    } else {
      at = mixV(top, forearms, depth);
      rest = depth;
      down = depth;
    }
    const lean = russian ? mix(mix(0.12, 0.5, down), 0.3, rest) : mix(0.05, 0.2, depth);
    const along = v(0, Math.cos(lean), Math.sin(lean));
    const pose = invertedTrunk(v(0, 1, 0), v(0, 1, 0).addScaledVector(along, SPINE));
    pose.torsoForward = v(0, -along.z, along.y);
    pose.headForward = v(0, -0.1, 1).normalize();
    // Moves the trunk so the shoulders sit where the path wants them
    const by = at.clone().sub(shoulderAt(pose, 'L')).setX(0);
    for (const p of [pose.pelvis, pose.ribcage, pose.head]) p.add(by);
    for (const side of SIDES) {
      pose[`hand${side}`].copy(on(side, v(0.3, BAR, HAND_Z)));
      pose[`handGripAxis${side}`] = v(0, 0, side === 'L' ? -1 : 1);
      pose[`elbowPole${side}`]
        .copy(on(side, v(0.25, mix(0.2, -0.75, rest), mix(-0.95, -0.6, rest))))
        .normalize();
      pose[`foot${side}`].copy(on(side, v(0.09, pose.pelvis.y - 0.64, pose.pelvis.z - 0.26)));
      pose[`footForward${side}`] = v(0, -0.88, 0.2).normalize();
      pose[`kneePole${side}`].set(0, 0.1, 1).normalize();
    }
    return { pose, phaseIndex: phase, contraction01: 0.35 + 0.65 * down, cycle01 };
  };
}
