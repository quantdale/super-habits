import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  aimArm,
  applyBarGrip,
  applyThumbGrip,
  makeDeclineBenchPose,
  makeSeatedBase,
  makeStandingBase,
  makeSupineBenchPose,
  positionBandBetween,
  positionBarBetween,
  positionCableDHandle,
  positionCableRope,
  positionCableStrands,
  positionCrossoverCables,
  positionKettlebellAtHand,
  syncDumbbellToGrip,
  toTowerLocal,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveArm, solveRig } from '@/reboot/workout/studio3d/rigSolver';
import { RIG_DIMS, type RigPose, type Side } from '@/reboot/workout/studio3d/rigTypes';
import {
  attachExtraLoad,
  wrapDorsalBand,
  type ExtraLoad,
} from '@/reboot/workout/studio3d/animations/builders/armExtraLoads';
import {
  V_X,
  V_Y,
  V_Z,
  makeHalfKneelingBase,
  makeTallKneelingBase,
} from '@/reboot/workout/studio3d/animations/builders/common';

/**
 * Parts for arm and shoulder isolation work: bodies, arm directions and ways to attach a load.
 * The figure always faces +Z with its left on +X, also when it lies down or uses a bench.
 */

const DEG = Math.PI / 180;
export const SIDES = ['L', 'R'] as const;
export const sign = (side: Side) => (side === 'L' ? 1 : -1);
export const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/**
 * Where one arm points, in degrees: upper-arm elevation and heading, forearm elevation and
 * heading, then optional forearm roll, wrist curl and wrist tilt toward the thumb.
 *
 * Elevation 0 hangs straight down, 90 is level, 180 straight up; more goes on past vertical and
 * less than 0 goes the opposite way. Heading 0 is out to that arm's side, 90 straight ahead,
 * 180 across the body. Roll 0 is a neutral grip, 90 palms up, -90 palms down.
 */
export type ArmAim = readonly [
  upperElevation: number,
  upperHeading: number,
  forearmElevation: number,
  forearmHeading: number,
  roll?: number,
  curl?: number,
  tilt?: number,
];

export function mixAim(a: ArmAim, b: ArmAim, t: number): ArmAim {
  const mix = (i: number) => THREE.MathUtils.lerp(a[i] ?? 0, b[i] ?? 0, t);
  return [mix(0), mix(1), mix(2), mix(3), mix(4), mix(5), mix(6)];
}

export function limbDirection(side: Side, elevation: number, heading: number): THREE.Vector3 {
  const out = Math.sin(elevation * DEG);
  return vec(
    sign(side) * out * Math.cos(heading * DEG),
    -Math.cos(elevation * DEG),
    out * Math.sin(heading * DEG),
  );
}

/** Thumb direction for a forearm: neutral leads the way the elbow bends, 90 turns the palm up. */
function thumbDirection(side: Side, elevation: number, heading: number, roll: number) {
  const e = elevation * DEG;
  const h = heading * DEG;
  const neutral = vec(
    sign(side) * Math.cos(e) * Math.cos(h),
    Math.sin(e),
    Math.cos(e) * Math.sin(h),
  );
  const palmUp = vec(sign(side) * Math.sin(h), 0, -Math.cos(h));
  return neutral
    .multiplyScalar(Math.cos(roll * DEG))
    .addScaledVector(palmUp, Math.sin(roll * DEG))
    .normalize();
}

/** Thumb direction of each hand once the pose is set. Loads are lined up with it. */
export type Thumbs = Record<Side, THREE.Vector3>;

export function setThumb(pose: RigPose, side: Side, thumb: THREE.Vector3): THREE.Vector3 {
  applyThumbGrip(pose, side === 'L' ? thumb : undefined, side === 'R' ? thumb : undefined);
  return thumb;
}

/**
 * Bends a closed hand at the wrist: `curl` toward the palm, `tilt` toward the thumb. The forearm
 * stays where it is. Returns the thumb direction after the bend.
 */
export function bendWrist(
  pose: RigPose,
  side: Side,
  thumb: THREE.Vector3,
  curl: number,
  tilt = 0,
): THREE.Vector3 {
  const forearm = solveArm(pose, side).forearmDir;
  const across = thumb.clone().addScaledVector(forearm, -thumb.dot(forearm)).normalize();
  const palm =
    side === 'L' ? vec().crossVectors(forearm, across) : vec().crossVectors(across, forearm);
  const straight = forearm
    .clone()
    .multiplyScalar(Math.cos(curl * DEG))
    .addScaledVector(palm, Math.sin(curl * DEG));
  pose[`knuckles${side}`] = straight
    .clone()
    .multiplyScalar(Math.cos(tilt * DEG))
    .addScaledVector(across, Math.sin(tilt * DEG));
  across.multiplyScalar(Math.cos(tilt * DEG)).addScaledVector(straight, -Math.sin(tilt * DEG));
  return setThumb(pose, side, across);
}

/** Points one arm along `aim` and returns its thumb. Set the trunk first. */
export function placeArm(pose: RigPose, side: Side, aim: ArmAim): THREE.Vector3 {
  const [ue, uh, fe, fh, roll = 0, curl = 0, tilt = 0] = aim;
  aimArm(pose, side, limbDirection(side, ue, uh), limbDirection(side, fe, fh));
  const thumb = thumbDirection(side, fe, fh, roll);
  return curl || tilt ? bendWrist(pose, side, thumb, curl, tilt) : setThumb(pose, side, thumb);
}

/** Slides both hands to a fixed distance from the middle, as on a bar, within arm's reach. */
export function gripWidth(pose: RigPose, halfWidth: number) {
  for (const side of SIDES) {
    const hand = pose[`hand${side}`];
    const { shoulder } = solveArm(pose, side);
    hand.x = sign(side) * halfWidth;
    const reach = Math.sqrt(0.524 ** 2 - (halfWidth - RIG_DIMS.shoulderHalfWidth) ** 2);
    const inPlane = vec(0, hand.y - shoulder.y, hand.z - shoulder.z).clampLength(0, reach);
    hand.set(hand.x, shoulder.y + inPlane.y, shoulder.z + inPlane.z);
  }
}

// ---------------------------------------------------------------------------
// Bodies
// ---------------------------------------------------------------------------

export type ArmBase =
  | 'stand'
  | 'split'
  | 'wall'
  /** Back flat to the wall with the feet forward and the knees bent */
  | 'wall_low'
  | 'hinge'
  /** Bent over with a flat bench in front on the left, for the left hand */
  | 'hinge_braced'
  | 'seated'
  | 'seated_fold'
  | 'kneel'
  | 'half_kneel'
  /** The right foot in front, the left knee down */
  | 'half_kneel_right'
  | 'incline'
  | 'prone_incline'
  /** Astride the seat of a steep bench, chest against its backrest */
  | 'chest_braced'
  /** Sideways on the seat of a steep bench, left ribs against its backrest */
  | 'side_braced'
  | 'supine'
  | 'decline'
  | 'supine_floor'
  | 'prone_floor'
  | 'prone_bench'
  | 'preacher'
  | 'concentration'
  | 'standing_concentration'
  | 'forearms_on_thighs';

/** Leans the trunk about the hips by `deg` from upright, forward when positive. */
export function leanTrunk(pose: RigPose, deg: number) {
  const s = Math.sin(deg * DEG);
  const c = Math.cos(deg * DEG);
  pose.ribcage.copy(pose.pelvis).add(vec(0, 0.44 * c, 0.44 * s));
  pose.head.copy(pose.pelvis).add(vec(0, 0.64 * c, 0.64 * s));
  pose.torsoForward.set(0, -s, c);
}

type XYZ = readonly [number, number, number];

function lying(pelvis: XYZ, ribcage: XYZ, head: XYZ, forward: XYZ): RigPose {
  const pose = makeStandingBase();
  pose.pelvis.set(...pelvis);
  pose.ribcage.set(...ribcage);
  pose.head.set(...head);
  pose.torsoForward.set(...forward).normalize();
  return pose;
}

function setLegs(pose: RigPose, foot: XYZ, kneePole: XYZ, toes?: XYZ) {
  for (const side of SIDES) {
    pose[`foot${side}`].set(sign(side) * foot[0], foot[1], foot[2]);
    pose[`kneePole${side}`].set(sign(side) * kneePole[0], kneePole[1], kneePole[2]).normalize();
    if (toes) pose[`footForward${side}`] = vec(...toes).normalize();
  }
}

const LOOK_DOWN: XYZ = [0, -0.72, 0.69];

export function makeArmBody(eq: EquipmentSet, base: ArmBase, lean?: number): RigPose {
  switch (base) {
    case 'split': {
      const pose = makeStandingBase(0.83, (lean ?? 12) * DEG, 0.12);
      pose.footL.set(0.12, 0, 0.26);
      pose.footR.set(-0.12, 0.03, -0.3);
      pose.footForwardR = vec(0, -0.3, 0.95);
      return pose;
    }
    case 'wall':
    case 'wall_low': {
      eq.use('studioWall');
      const low = base === 'wall_low';
      const pose = makeStandingBase(low ? 0.76 : 0.86, 0, 0.15);
      for (const part of [pose.pelvis, pose.ribcage, pose.head]) part.z = -0.265;
      setLegs(pose, [0.15, 0, low ? 0.1 : -0.08], [0.15, 0.1, 1]);
      return pose;
    }
    case 'hinge':
    case 'hinge_braced': {
      const pose = makeStandingBase(0.83, 0, 0.17);
      pose.pelvis.z = -0.2;
      leanTrunk(pose, lean ?? 68);
      pose.head.y += 0.03;
      if (base === 'hinge_braced') {
        eq.flatBench.visible = true;
        eq.flatBench.rotation.y = Math.PI / 2;
        eq.flatBench.position.set(0.42, 0, 0.42);
      }
      pose.headForward = vec(...LOOK_DOWN);
      return pose;
    }
    case 'seated':
      eq.flatBench.visible = true;
      return makeSeatedBase(0.5, 0.1, (lean ?? 2) * DEG, 0.56, 0.2);
    case 'seated_fold': {
      eq.flatBench.visible = true;
      const pose = makeSeatedBase(0.5, 0.2, 0, 0.7, 0.12);
      leanTrunk(pose, lean ?? 62);
      pose.headForward = vec(...LOOK_DOWN);
      return pose;
    }
    case 'kneel':
      eq.floorMat.visible = true;
      return makeTallKneelingBase((lean ?? 0) * DEG);
    case 'half_kneel':
    case 'half_kneel_right':
      eq.floorMat.visible = true;
      return makeHalfKneelingBase((lean ?? 0) * DEG, base === 'half_kneel_right');
    case 'incline': {
      eq.inclineBench.visible = true;
      const pose = lying([0, 0.472, 0.145], [0, 0.772, -0.185], [0, 0.917, -0.33], [0, 0.74, 0.67]);
      setLegs(pose, [0.24, 0, 0.64], [0.2, 0.7, 0.7]);
      return pose;
    }
    case 'prone_incline': {
      eq.inclineBench.visible = true;
      eq.inclineBench.rotation.y = Math.PI;
      const pose = lying(
        [0, 0.622, -0.094],
        [0, 0.877, 0.264],
        [0, 0.99, 0.43],
        [0, -0.814, 0.581],
      );
      setLegs(pose, [0.29, 0.05, -0.72], [0.42, -0.82, 0.38], [0, -0.32, 0.947]);
      pose.headForward = vec(0, -0.55, 0.83);
      return pose;
    }
    case 'chest_braced': {
      eq.inclineBench.visible = true;
      eq.setInclineBenchAngle('upright');
      eq.inclineBench.rotation.y = Math.PI;
      const pose = lying([0, 0.56, -0.17], [0, 0.985, -0.056], [0, 1.18, 0.0], [0, -0.259, 0.966]);
      setLegs(pose, [0.33, 0, 0.02], [0.75, 0.1, 0.65], [0.3, 0, 1]);
      return pose;
    }
    case 'side_braced': {
      eq.inclineBench.visible = true;
      eq.setInclineBenchAngle('upright');
      eq.inclineBench.rotation.y = -Math.PI / 2;
      const pose = lying([-0.3, 0.53, 0], [-0.186, 0.955, 0], [-0.125, 1.15, 0.01], [0, 0, 1]);
      pose.torsoRight.set(-0.966, 0.259, 0);
      for (const side of SIDES) {
        pose[`foot${side}`].set(-0.3 + sign(side) * 0.13, 0, 0.46);
        pose[`kneePole${side}`].set(sign(side) * 0.1, 0.4, 0.9).normalize();
      }
      return pose;
    }
    case 'supine':
      eq.flatBench.visible = true;
      return makeSupineBenchPose(0.48);
    case 'decline':
      eq.use('declineBench');
      return makeDeclineBenchPose();
    case 'supine_floor': {
      eq.floorMat.visible = true;
      const pose = lying([0, 0.125, 0.12], [0, 0.135, -0.32], [0, 0.155, -0.52], [0, 1, 0]);
      setLegs(pose, [0.16, 0, 0.62], [0.1, 0.92, 0.38]);
      return pose;
    }
    case 'prone_floor': {
      eq.floorMat.visible = true;
      const pose = lying([0, 0.13, -0.14], [0, 0.18, 0.29], [0, 0.21, 0.49], [0, -0.99, 0.12]);
      setLegs(pose, [0.13, 0.14, -0.975], [0.14, 0.35, -0.92], [0, -0.55, -0.835]);
      pose.headForward = vec(0, -0.97, 0.24);
      return pose;
    }
    case 'prone_bench': {
      eq.flatBench.visible = true;
      const pose = lying([0, 0.55, -0.06], [0, 0.57, 0.38], [0, 0.59, 0.59], [0, -1, 0.05]);
      setLegs(pose, [0.15, 0.14, -0.78], [0.1, -0.9, 0.4], [0, -0.8, 0.6]);
      pose.headForward = vec(0, -0.97, 0.24);
      return pose;
    }
    case 'preacher': {
      eq.use('preacherBench');
      const pose = lying([0, 0.575, -0.17], [0, 1.005, 0.02], [0, 1.195, 0.085], [0, -0.4, 0.917]);
      setLegs(pose, [0.24, 0, 0.16], [0.45, 0.2, 0.87]);
      pose.shoulderLiftL = pose.shoulderLiftR = 0.04;
      pose.shoulderProtractL = pose.shoulderProtractR = 0.045;
      return pose;
    }
    case 'concentration': {
      eq.flatBench.visible = true;
      eq.flatBench.rotation.y = Math.PI / 2;
      eq.flatBench.position.set(0, 0, -0.08);
      const pose = makeSeatedBase(0.5, -0.02, 0.52, 0.42, 0.36);
      pose.kneePoleL.set(0.38, 0.35, 0.85).normalize();
      pose.kneePoleR.set(-0.54, 0.35, 0.77).normalize();
      pose.headForward = vec(0, -0.5, 0.86);
      return pose;
    }
    case 'standing_concentration': {
      const pose = makeStandingBase(0.8, 0, 0.24);
      pose.pelvis.z = -0.2;
      leanTrunk(pose, 62);
      pose.headForward = vec(0, -0.85, 0.53);
      return pose;
    }
    case 'forearms_on_thighs': {
      eq.flatBench.visible = true;
      eq.flatBench.rotation.y = Math.PI / 2;
      eq.flatBench.position.set(0, 0, -0.1);
      const pose = makeSeatedBase(0.5, -0.04, 0.44, 0.42, 0.2);
      for (const side of SIDES) {
        pose[`hand${side}`].set(sign(side) * 0.19, 0.6, 0.45);
        pose[`elbowPole${side}`].set(sign(side) * 0.12, -0.78, -0.62);
      }
      pose.headForward = vec(0, -0.55, 0.83);
      return pose;
    }
    case 'stand':
    default:
      return makeStandingBase(0.88, (lean ?? 0) * DEG, 0.16);
  }
}

// ---------------------------------------------------------------------------
// The arm that is not working
// ---------------------------------------------------------------------------

export type FreeHand =
  | 'hip'
  | 'side'
  | 'lap'
  | 'low_back'
  | 'thigh'
  | 'belly'
  | 'pad'
  | 'chest'
  | 'post'
  | 'assist'
  | 'frame'
  | 'bench'
  | 'bench_front';

/** `assist` moves an assisting hand from its thigh (0) onto the working hand (1). */
export function placeFreeHand(pose: RigPose, side: Side, where: FreeHand, assist = 0) {
  const s = sign(side);
  const hand = pose[`hand${side}`];
  const pole = pose[`elbowPole${side}`];
  const layFlat = (normal: THREE.Vector3, fingers: THREE.Vector3) => {
    pose[`handPosture${side}`] = 'flat';
    pose[`handPalmNormal${side}`] = normal.clone().normalize();
    pose[`handForward${side}`] = fingers.clone().normalize();
  };
  switch (where) {
    case 'side':
      placeArm(pose, side, [7, 40, 16, 74]);
      return;
    case 'lap':
      // In front of the body, down to the thigh
      placeArm(pose, side, [32, 108, 40, 112]);
      return;
    case 'low_back':
      // The back of a fist against the spine at waist height
      hand.copy(pose.pelvis).add(vec(s * 0.04, 0.16, -0.17));
      pole.set(s, 0.1, -0.55).normalize();
      return;
    case 'thigh':
    case 'assist': {
      const { hip, knee, legFront } = solveRig(pose)[side];
      const thigh = knee.clone().sub(hip);
      hand.copy(hip).addScaledVector(thigh, 0.8).addScaledVector(legFront, 0.085);
      pole.set(s * 0.8, 0.1, -0.6).normalize();
      if (where === 'assist') {
        const held = solveArm(pose, side === 'L' ? 'R' : 'L').hand;
        hand.lerp(held.clone().add(vec(s * 0.11, 0.125, 0.03)), assist);
      }
      layFlat(legFront, thigh);
      return;
    }
    case 'belly':
      hand.copy(pose.ribcage).lerp(pose.pelvis, 0.55).addScaledVector(pose.torsoForward, 0.135);
      hand.x = s * 0.06;
      pole.set(s, 0, 0);
      layFlat(pose.torsoForward, vec(-s, 0, 0));
      return;
    case 'pad':
      placeArm(pose, side, [62, 90, 104, 118]);
      layFlat(vec(0, 0.75, 0.66), vec(-s * 0.9, 0.2, 0.2));
      return;
    case 'chest':
      // A fist at the middle of the chest, holding the still end of a band
      hand.copy(pose.ribcage).add(vec(s * 0.05, 0.08, 0.2));
      pole.set(s, -0.35, 0).normalize();
      return;
    case 'bench':
      // Straight arm to the edge of the seat
      placeArm(pose, side, [16, -10, 12, 0]);
      layFlat(V_Y, vec(s * 0.6, 0, 0.8));
      return;
    case 'bench_front':
      hand.set(s * 0.24, 0.5, 0.4);
      pole.set(s * 0.6, 0.1, -0.8).normalize();
      layFlat(V_Y, V_Z);
      return;
    case 'frame':
      // Round the side of an incline backrest the chest lies on
      placeArm(pose, side, [38, 78, 96, 128]);
      return;
    case 'post':
      // Straight arm to an upright at shoulder height
      placeArm(pose, side, [84, 8, 88, 8]);
      return;
    case 'hip':
    default:
      hand.copy(pose.pelvis).add(vec(s * 0.175, 0.075, 0.045));
      pole.set(s, 0.05, -0.45).normalize();
  }
}

// ---------------------------------------------------------------------------
// Loads
// ---------------------------------------------------------------------------

export type ArmLoad =
  | 'none'
  | 'db'
  | 'db_cupped'
  | 'db_offset_front'
  | 'db_offset_back'
  | 'bar'
  | 'ez'
  | 'dowel'
  | 'kb'
  | 'kb_up'
  | 'kb_horns'
  | 'plate'
  | 'plate_upright'
  | 'plate_pinch'
  | 'sandbag'
  | 'cable_bar'
  | 'cable_rope'
  | 'cable_d'
  | 'cable_v'
  | 'cable_cuff'
  | 'crossover'
  | 'band'
  | 'lever'
  | ExtraLoad;

/** Where the pulley or band anchor stands and how high it is. */
export type PullFrom = readonly [
  from: 'front' | 'behind' | 'left' | 'right',
  height: number,
  /** Extra distance from the body, in metres. */
  gap?: number,
];

/** `anchor` ties the band to the place given by `pull`; the others loop it round the body. */
export type BandPath =
  | 'anchor'
  | 'feet'
  | 'foot'
  | 'cross_foot'
  | 'heels'
  | 'hands'
  | 'wrists'
  | 'dorsal'
  | 'seat'
  | 'behind_back';

export type ArmGrip = 'neutral' | 'supinated' | 'pronated';

export type LoadOptions = {
  sides: readonly Side[];
  thumbs: Thumbs;
  effort: number;
  grip: ArmGrip;
  pull: PullFrom;
  band: BandPath;
  /** Each hand holds the cable from the opposite side. */
  crossed: boolean;
  /** How far in front of the body the crossover columns stand. */
  crossZ: number;
  /** Lets the handle slide toward the fingertips, 0..1. */
  fingerRoll: number;
  /** Depth of a pulley that stands at the side, when it is not just in front of the body. */
  pullZ?: number;
  /** Sideways place of a tower that stands in front or behind. */
  pullX?: number;
};

/** Turns the cable tower to pull from one side and returns the pulley in tower space. */
function standTower(eq: EquipmentSet, pull: PullFrom, x: number, z: number): THREE.Vector3 {
  const [from, height, gap = 0] = pull;
  const tower = eq.cableTower;
  tower.visible = true;
  if (from === 'front') {
    // Pull far-forward towers in closer so the pulley column stays inside the 3/4 camera frame.
    // High pulleys (height > 1.9) sit 0.22 m further back on the tower (local z=0.76 vs 0.98),
    // so keep them slightly further forward so cable D-handles clear the forearm cleanly.
    const frontZ =
      gap > 0 ? (height > 1.9 ? Math.min(gap, 0.24) : Math.min(gap - 0.38, -0.04)) : gap;
    tower.position.set(x, 0, frontZ);
  } else if (from === 'behind') {
    tower.rotation.y = Math.PI;
    tower.position.set(x, 0, -gap);
  } else {
    const s = from === 'left' ? 1 : -1;
    tower.rotation.y = (s * Math.PI) / 2;
    const sideGap = z > 0.6 ? gap - 0.3 : gap;
    const sideZ = z > 0.6 ? Math.min(z, 0.78) : z;
    tower.position.set(s * sideGap, 0, sideZ);
  }
  tower.updateMatrixWorld(true);
  return vec(0, height, height > 1.9 ? 0.76 : 0.98);
}

/** Wraps the wrist cuff around a forearm and runs the cable to it. */
function wearCuff(eq: EquipmentSet, pose: RigPose, side: Side, pulley: THREE.Vector3) {
  const { elbow, hand } = solveArm(pose, side);
  const at = toTowerLocal(eq, elbow.clone().lerp(hand, 0.7));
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

export function attachLoad(eq: EquipmentSet, pose: RigPose, load: ArmLoad, o: LoadOptions) {
  const hands = { L: solveArm(pose, 'L'), R: solveArm(pose, 'R') };
  const mid = hands.L.hand.clone().lerp(hands.R.hand, 0.5);
  const active = o.sides[0];
  const barGrip = () => applyBarGrip(pose, o.grip === 'supinated' ? 'supinated' : 'pronated');
  const holdBar = (bar: THREE.Object3D) => {
    const slide = o.fingerRoll * 0.034;
    positionBarBetween(
      bar,
      hands.R.hand.clone().addScaledVector(hands.R.handDir, slide),
      hands.L.hand.clone().addScaledVector(hands.L.handDir, slide),
    );
    barGrip();
  };
  const towerFor = (x = 0, z = 0) => {
    const pulley = standTower(eq, o.pull, x, z);
    eq.cableStack.position.y = 0.36 + o.effort * 0.22;
    return pulley;
  };

  switch (load) {
    case 'db':
    case 'db_offset_front':
    case 'db_offset_back': {
      const offset = load === 'db' ? 0 : load === 'db_offset_front' ? 0.055 : -0.055;
      for (const side of o.sides) {
        const bell = side === 'L' ? eq.dumbbellL : eq.dumbbellR;
        bell.visible = true;
        syncDumbbellToGrip(pose, side, bell, o.thumbs[side]);
        bell.position
          .addScaledVector(vec(1, 0, 0).applyQuaternion(bell.quaternion), offset)
          .addScaledVector(hands[side].handDir, o.fingerRoll * 0.034);
      }
      return;
    }
    case 'db_cupped': {
      // One dumbbell on end: both palms sit under its top head, the handle hangs between them
      eq.dumbbellL.visible = true;
      const up = hands.L.forearmDir.clone().multiplyScalar(0.55).setX(0).add(V_Y).normalize();
      eq.dumbbellL.quaternion.setFromUnitVectors(V_X, up);
      eq.dumbbellL.position.copy(mid).addScaledVector(up, -0.05);
      return;
    }
    case 'bar':
      eq.barbell.visible = true;
      holdBar(eq.barbell);
      return;
    case 'ez':
      holdBar(eq.use('ezBar').root);
      return;
    case 'dowel':
      holdBar(eq.use('mobilityDowel').root);
      return;
    case 'kb':
    case 'kb_up':
      for (const side of o.sides) {
        const second = side === 'R' && o.sides.length > 1;
        const bell = second ? eq.use('kettlebellR').root : eq.kettlebell;
        bell.visible = true;
        const { hand, handDir, forearmDir } = hands[side];
        const handleUp =
          load === 'kb_up'
            ? handDir.clone().negate()
            : forearmDir.clone().multiplyScalar(-0.6).add(V_Y);
        const face = vec().crossVectors(o.thumbs[side], handleUp);
        positionKettlebellAtHand(bell, hand, handleUp, face);
      }
      return;
    case 'kb_horns': {
      // The ball hangs on the thumb side once the arms are overhead, on the other side below that
      eq.kettlebell.visible = true;
      const thumb = o.thumbs.L.clone().setX(0).normalize();
      const lyingDown = pose.torsoForward.y > 0.5;
      const overhead = lyingDown || mid.y > pose.ribcage.y + 0.12;
      if (overhead) thumb.multiplyScalar(-0.8);
      positionKettlebellAtHand(eq.kettlebell, mid, lyingDown ? thumb : thumb.add(V_Y), V_Z);
      return;
    }
    case 'plate':
    case 'plate_upright': {
      const plate = eq.use('weightPlate').root;
      plate.position.copy(mid);
      const face = load === 'plate' ? o.thumbs[active].clone().setX(0) : vec(0, 0.35, 0.94);
      plate.quaternion.setFromUnitVectors(V_Z, face.normalize());
      return;
    }
    case 'plate_pinch':
      for (const side of o.sides) {
        const second = side === 'R' && o.sides.length > 1;
        const plate = eq.use(second ? 'weightPlateR' : 'weightPlate').root;
        plate.position.copy(hands[side].hand).add(vec(0, -0.175, 0));
        plate.rotation.y = Math.PI / 2;
      }
      return;
    case 'sandbag': {
      const bag = eq.use('sandbag').root;
      const away = hands.L.handDir.clone().setX(0).normalize();
      bag.position.copy(mid).addScaledVector(away, 0.12);
      barGrip();
      return;
    }
    case 'lever': {
      const machine = eq.use('preacherBench');
      machine.curlMachine.visible = true;
      const { elbow, hand } = hands[active];
      machine.curlLever.rotation.x = -Math.atan2(hand.y - elbow.y, hand.z - elbow.z);
      barGrip();
      return;
    }
    case 'cable_bar': {
      const pulley = towerFor();
      eq.cableHandle.visible = true;
      const [l, r] = [toTowerLocal(eq, hands.L.hand), toTowerLocal(eq, hands.R.hand)];
      positionBarBetween(eq.cableHandle, l.x < r.x ? l : r, l.x < r.x ? r : l);
      positionCableStrands(eq.cableStrands, [pulley, toTowerLocal(eq, mid)]);
      barGrip();
      return;
    }
    case 'cable_rope': {
      const pulley = towerFor();
      const centre = toTowerLocal(eq, mid);
      const swivel = centre.clone().add(pulley.clone().sub(centre).setLength(0.13));
      positionCableRope(eq, swivel, toTowerLocal(eq, hands.L.hand), toTowerLocal(eq, hands.R.hand));
      positionCableStrands(eq.cableStrands, [pulley, swivel]);
      return;
    }
    case 'cable_v': {
      const pulley = towerFor();
      const at = toTowerLocal(eq, mid);
      const towardPulley = pulley.clone().sub(at).normalize();
      eq.cableVGrip.visible = true;
      eq.cableVGrip.position.copy(at);
      eq.cableVGrip.quaternion.setFromUnitVectors(V_Z, towardPulley);
      positionCableStrands(eq.cableStrands, [pulley, at.addScaledVector(towardPulley, 0.13)]);
      return;
    }
    case 'cable_d':
    case 'cable_cuff': {
      const inLine = o.pull[0] === 'front' || o.pull[0] === 'behind';
      const pulley = towerFor(inLine ? (o.pullX ?? sign(active) * 0.2) : 0, o.pullZ ?? 0.17);
      if (load === 'cable_cuff') wearCuff(eq, pose, active, pulley);
      else positionCableDHandle(eq, pulley, toTowerLocal(eq, hands[active].hand));
      return;
    }
    case 'crossover': {
      const cross = eq.use('cableCrossover');
      cross.root.position.z = o.crossZ;
      cross.root.updateMatrixWorld(true);
      const l = hands.L.hand.clone().sub(cross.root.position);
      const r = hands.R.hand.clone().sub(cross.root.position);
      positionCrossoverCables(cross, o.pull[1], o.crossed ? r : l, o.crossed ? l : r);
      return;
    }
    case 'band':
      attachBand(eq, pose, o);
      return;
    case 'none':
      return;
    default:
      attachExtraLoad(eq, pose, load, o, towerFor);
  }
}

/** Tied to the upright of the cable tower, or over a pull-up bar when it hangs from above. */
export function bandAnchor(
  eq: EquipmentSet,
  o: Pick<LoadOptions, 'pull' | 'sides' | 'pullZ'>,
  active: Side,
): THREE.Vector3 {
  const [from, height, gap = 0] = o.pull;
  const anchor = vec(0, 2.2, 0.42 + gap);
  if (height > 1.9) {
    eq.pullupRig.visible = true;
    eq.pullupRig.position.z = anchor.z;
    return anchor;
  }
  const inLine = o.sides.length === 1 && (from === 'front' || from === 'behind');
  const post = standTower(eq, o.pull, inLine ? sign(active) * 0.2 : 0, o.pullZ ?? 0.17);
  return anchor.copy(eq.cableTower.localToWorld(post));
}

function attachBand(eq: EquipmentSet, pose: RigPose, o: LoadOptions) {
  const band = eq.use('resistanceBand');
  const hands = { L: solveArm(pose, 'L'), R: solveArm(pose, 'R') };
  const l = hands.L.hand;
  const r = hands.R.hand;
  const active = o.sides[0];
  const single = o.sides.length === 1;
  const underFoot = (side: Side, dz = 0.03) => {
    const foot = pose[`foot${side}`];
    return vec(foot.x + sign(side) * 0.02, 0.02, foot.z + dz);
  };
  switch (o.band) {
    case 'feet':
      positionBandBetween(band, [l, underFoot('L'), underFoot('R'), r]);
      return;
    case 'foot':
      positionBandBetween(band, [hands[active].hand, underFoot(active)]);
      return;
    case 'cross_foot':
      positionBandBetween(band, [hands[active].hand, underFoot(active === 'L' ? 'R' : 'L')]);
      return;
    case 'heels':
      positionBandBetween(band, [l, underFoot('L', -0.12), underFoot('R', -0.12), r]);
      return;
    case 'seat': {
      // Pinned between the thighs and the seat, then up behind the back
      const pinned = (s: number) => vec(s * 0.1, pose.pelvis.y - 0.09, pose.pelvis.z - 0.16);
      positionBandBetween(band, [l, pinned(1), pinned(-1), r]);
      return;
    }
    case 'behind_back': {
      const back = pose.ribcage.clone().add(vec(hands[active].hand.x * 0.55, 0.1, -0.19));
      positionBandBetween(band, [active === 'L' ? r : l, back, hands[active].hand]);
      return;
    }
    case 'dorsal':
      wrapDorsalBand(eq, pose, active, o.thumbs[active], bandAnchor(eq, o, active));
      return;
    case 'hands':
      positionBandBetween(band, [l, r]);
      return;
    case 'wrists': {
      const wrist = (side: Side) => hands[side].hand.clone().lerp(hands[side].elbow, 0.24);
      const thick = vec(0, 0, 0.036);
      const [wl, wr] = [wrist('L'), wrist('R')];
      positionBandBetween(band, [
        wl.clone().add(thick),
        wr.clone().add(thick),
        wr.clone().sub(thick),
        wl.clone().sub(thick),
      ]);
      return;
    }
    case 'anchor':
    default: {
      const anchor = bandAnchor(eq, o, active);
      positionBandBetween(band, single ? [anchor, hands[active].hand] : [l, anchor, r]);
    }
  }
}
