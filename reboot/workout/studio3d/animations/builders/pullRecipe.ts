import * as THREE from 'three';
import {
  clampPoseArms,
  evalSideWaves,
  type HeldEquipKind,
  type SideMode,
} from '@/reboot/workout/studio3d/animations/builders/common';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  aimArm,
  aimLeg,
  positionBandBetween,
  positionBarBetween,
  positionCableDHandle,
  positionCableRope,
  positionCableStrands,
  positionCrossoverCables,
  positionKettlebellAtHand,
  swingPhase,
  syncDumbbellToGrip,
  type AnimationFrameOutput,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';

/**
 * A pull described as a body, a hand path and the gear in the hands. Paths and elbow poles are
 * written for the LEFT arm from the stretched to the contracted end; the right arm mirrors them.
 */
export type Vec = readonly [x: number, y: number, z: number];

export type Drive = {
  /** 0 stretched, 1 contracted; the average of both arms. */
  pull: number;
  l: number;
  r: number;
  cycle01: number;
  /** -1..1 breathing wave for holds. */
  breathe: number;
};

/** `neutral` suits raised arms, `hammer` hanging arms and `thumbs_up` arms reaching forward. */
export type HandGrip =
  'pronated' | 'supinated' | 'neutral' | 'hammer' | 'thumbs_up' | readonly [Vec, Vec];

export type PullRecipe = {
  body: (drive: Drive) => RigPose;
  /** Two ends, or stretched / middle / contracted for a curved path. */
  path?: readonly [Vec, Vec] | readonly [Vec, Vec, Vec];
  pole?: readonly [Vec, Vec];
  /** Moves the stretched end of `path` along its line from the shoulder to this distance. */
  reach?: number;
  /** Places both hands instead of `path`, for straight-arm sweeps and lever machines. */
  arms?: (pose: RigPose, drive: Drive) => void;
  grip?: HandGrip;
  side?: SideMode;
  /** Shoulder blade reach and lift, stretched then contracted. */
  protract?: readonly [number, number];
  lift?: readonly [number, number];
  /** Own timing of the two arms, for reps that are not a plain pull and return. */
  waves?: (cycle01: number, depth: number) => { l: number; r: number };
  /** Freezes the pull at this value; only breathing moves. */
  holdAt?: number;
  /** Where the hand that is not working rests. */
  free?: { at: Vec; flat?: boolean; pole?: Vec };
  gear: (eq: EquipmentSet, pose: RigPose, drive: Drive) => void;
};

const { lerp, degToRad } = THREE.MathUtils;
export const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const both = (a: number, b: number, t: number) => lerp(a, b, t);

function along(path: NonNullable<PullRecipe['path']>, t: number): THREE.Vector3 {
  if (path.length === 2) return v(...path[0]).lerp(v(...path[1]), t);
  // Smooth curve that passes through the middle point half way.
  const [a, b, c] = path;
  const [wa, wb, wc] = [(1 - t) * (1 - 2 * t), 4 * t * (1 - t), t * (2 * t - 1)];
  return v(...a)
    .multiplyScalar(wa)
    .addScaledVector(v(...b), wb)
    .addScaledVector(v(...c), wc);
}

/** Thumb direction of the left hand for each grip. */
const THUMBS: Record<Extract<HandGrip, string>, Vec> = {
  pronated: [-1, 0, 0],
  supinated: [1, 0, 0],
  neutral: [0, 0, -1],
  hammer: [0, 0, 1],
  thumbs_up: [0, 1, 0],
};

export function setGrip(pose: RigPose, side: 'L' | 'R', grip: HandGrip, t = 0) {
  const thumb =
    typeof grip === 'string' ? v(...THUMBS[grip]) : v(...grip[0]).lerp(v(...grip[1]), t);
  if (side === 'R') thumb.x *= -1;
  pose[`handGripAxis${side}`] = side === 'L' ? thumb.negate() : thumb;
}

export function runRecipe(recipe: PullRecipe, ctx: ExerciseAnimContext): AnimationFrameOutput {
  const { depth, phaseIndex, cycle01, eq } = ctx;
  const mode = recipe.side ?? 'bilateral';
  const waves = recipe.waves?.(cycle01, depth) ?? evalSideWaves(cycle01, depth, mode);
  const held = recipe.holdAt;
  const l = held ?? waves.l;
  const r = held ?? waves.r;
  const oneArm = mode === 'right' || mode === 'left';
  const drive: Drive = {
    l,
    r,
    pull: oneArm ? Math.max(l, r) : (l + r) / 2,
    cycle01,
    breathe: Math.sin(cycle01 * Math.PI * 2),
  };
  const pose = recipe.body(drive);
  const protract = recipe.protract ?? [0.03, -0.025];
  const lift = recipe.lift ?? [0, -0.012];

  let path = recipe.path;
  if (path && recipe.reach) {
    const open = recipe.body({ ...drive, pull: 0, l: 0, r: 0 });
    const shoulder = open.ribcage
      .clone()
      .addScaledVector(open.torsoRight, -0.196)
      .addScaledVector(open.torsoForward, protract[0])
      .add(v(0, -0.022, 0));
    const start = v(...path[0])
      .sub(shoulder)
      .setLength(recipe.reach)
      .add(shoulder);
    path = [[start.x, start.y, start.z], ...path.slice(1)] as unknown as typeof path;
  }

  for (const side of ['L', 'R'] as const) {
    const t = side === 'L' ? l : r;
    const s = side === 'L' ? 1 : -1;
    const working = !oneArm || side === (mode === 'left' ? 'L' : 'R');
    if (!working) {
      const rest = recipe.free ?? { at: [0.27, 0.6, 0.02] as const };
      pose[`hand${side}`] = v(s * rest.at[0], rest.at[1], rest.at[2]);
      const pole = rest.pole ?? [0.5, 0, -0.86];
      pose[`elbowPole${side}`] = v(s * pole[0], pole[1], pole[2]).normalize();
      if (rest.flat) pose[`handPosture${side}`] = 'flat';
      continue;
    }
    pose[`shoulderProtract${side}`] = lerp(protract[0], protract[1], t);
    pose[`shoulderLift${side}`] = lerp(lift[0], lift[1], t);
    if (path) {
      pose[`hand${side}`] = along(path, t);
      pose[`hand${side}`].x *= s;
    }
    if (recipe.pole) {
      pose[`elbowPole${side}`] = v(...recipe.pole[0])
        .lerp(v(...recipe.pole[1]), t)
        .normalize();
      pose[`elbowPole${side}`].x *= s;
    }
    if (recipe.grip) setGrip(pose, side, recipe.grip, t);
  }
  recipe.arms?.(pose, drive);
  if (held !== undefined) {
    pose.spineMid = pose.pelvis
      .clone()
      .lerp(pose.ribcage, 0.5)
      .addScaledVector(pose.torsoForward, 0.006 + 0.006 * drive.breathe);
  }
  clampPoseArms(pose);
  recipe.gear(eq, pose, drive);
  const sideToSide = mode === 'alternating' || mode === 'seesaw';
  return {
    pose,
    phaseIndex: sideToSide ? swingPhase(cycle01) : phaseIndex,
    contraction01: held !== undefined ? 0.85 : Math.max(l, r),
    cycle01,
  };
}

// ---------------------------------------------------------------------------
// Bodies
// ---------------------------------------------------------------------------

type BodyAt = {
  y: number;
  z?: number;
  lean?: number;
  /** Turn of the chest towards the left side, in radians; hips follow part of the way. */
  yaw?: number;
};

/** Trunk of a given lean over a given pelvis, with neutral limbs to be placed afterwards. */
export function trunk({ y, z = 0, lean = 0, yaw = 0 }: BodyAt): RigPose {
  const [sin, cos] = [Math.sin(lean), Math.cos(lean)];
  const turn = (p: THREE.Vector3, a: number) => p.applyAxisAngle(v(0, 1, 0), a);
  return {
    pelvis: v(0, y, z),
    ribcage: v(0, y + 0.44 * cos, z + 0.44 * sin),
    head: v(0, y + 0.64 * cos, z + 0.64 * sin),
    torsoForward: turn(v(0, -sin, cos), yaw),
    torsoRight: turn(v(-1, 0, 0), yaw),
    pelvisForward: turn(v(0, -sin, cos), yaw * 0.3),
    pelvisRight: turn(v(-1, 0, 0), yaw * 0.3),
    handL: v(0.28, y, z),
    handR: v(-0.28, y, z),
    footL: v(0.17, 0, z),
    footR: v(-0.17, 0, z),
    elbowPoleL: v(0.3, -0.2, -0.93),
    elbowPoleR: v(-0.3, -0.2, -0.93),
    kneePoleL: v(0.12, 0.1, 1),
    kneePoleR: v(-0.12, 0.1, 1),
    // Eyes look a little ahead of where the chest points.
    headForward: v(0, -Math.sin(lean * 0.75), Math.cos(lean * 0.75)),
  };
}

export function standing(
  at: BodyAt & { stance?: number; footZ?: number; frontL?: number; backR?: number },
): RigPose {
  const pose = trunk(at);
  const { stance = 0.17, footZ = 0 } = at;
  pose.footL.set(stance, 0, at.frontL ?? footZ);
  pose.footR.set(-stance, 0, at.backR ?? footZ);
  if (at.backR !== undefined) pose.footForwardR = v(-0.35, 0, 0.94);
  return pose;
}

/** Sitting on `flatBench` with the feet on the floor or on the cable tower's foot plate. */
export function benchSeat(z: number, lean: number, feet: 'floor' | 'plate'): RigPose {
  const pose = trunk({ y: 0.505, z, lean });
  for (const side of ['L', 'R'] as const) {
    const s = side === 'L' ? 1 : -1;
    if (feet === 'plate') {
      pose[`foot${side}`].set(s * 0.155, 0.21, 0.57);
      pose[`footForward${side}`] = v(0, 0.91, 0.42).normalize();
      pose[`kneePole${side}`].set(s * 0.08, 0.8, 0.6).normalize();
    } else {
      pose[`foot${side}`].set(s * 0.18, 0, z + 0.42);
      pose[`kneePole${side}`].set(s * 0.1, 0.3, 1).normalize();
    }
  }
  return pose;
}

const TOES_BACK = v(0, -0.16, -0.99);

/** Both knees down, hips tall, tops of the feet on the mat. */
export function tallKneeling(z: number, lean: number): RigPose {
  const pose = trunk({ y: 0.5, z, lean });
  aimLeg(pose, 'L', v(0.06, -1, 0), v(0, -0.03, -1), TOES_BACK);
  aimLeg(pose, 'R', v(-0.06, -1, 0), v(0, -0.03, -1), TOES_BACK);
  return pose;
}

/** Right knee down, left foot planted in front. */
export function halfKneeling(z: number, lean: number): RigPose {
  const pose = trunk({ y: 0.5, z, lean });
  pose.footL.set(0.16, 0, z + 0.4);
  pose.kneePoleL.set(0.1, 0.4, 0.92).normalize();
  aimLeg(pose, 'R', v(-0.03, -1, 0), v(0, -0.03, -1), TOES_BACK);
  return pose;
}

/**
 * Straight arm swung about the shoulder. `deg` is measured from pointing forward: 90 is overhead,
 * -90 straight down. `x` is the hand's distance from the middle and `bend` a soft elbow.
 */
export function swingArm(pose: RigPose, side: 'L' | 'R', deg: number, x: number, bend = 10) {
  const s = side === 'L' ? 1 : -1;
  const out = THREE.MathUtils.clamp((x - 0.196) / 0.52, -0.9, 0.9) * s;
  const inPlane = Math.sqrt(1 - out * out);
  const dir = (a: number) =>
    v(out, Math.sin(degToRad(a)) * inPlane, Math.cos(degToRad(a)) * inPlane);
  aimArm(pose, side, dir(deg - bend / 2), dir(deg + bend / 2));
}

// ---------------------------------------------------------------------------
// Gear
// ---------------------------------------------------------------------------

/** Pulley positions of the cable tower that stands in front of the athlete. */
export const TOWER = {
  high: v(0, 2.06, 0.76),
  chest: v(0, 1.46, 0.98),
  middle: v(0, 1.0, 0.98),
  waist: v(0, 0.72, 0.98),
  floor: v(0, 0.2, 0.98),
};
export type TowerPulley = keyof typeof TOWER;

const middle = (pose: RigPose) => pose.handL.clone().lerp(pose.handR, 0.5);

function showTower(eq: EquipmentSet, pull: number) {
  eq.cableTower.visible = true;
  eq.cableStack.position.y = 0.44 + pull * 0.42;
}

export function cableBar(
  eq: EquipmentSet,
  pose: RigPose,
  pull: number,
  pulley: TowerPulley,
  { wide = 1, overhead = false } = {},
) {
  showTower(eq, pull);
  eq.cableHandle.visible = true;
  positionBarBetween(eq.cableHandle, pose.handR, pose.handL);
  eq.cableHandle.scale.x = wide;
  const mid = middle(pose);
  const start = TOWER[pulley];
  positionCableStrands(
    eq.cableStrands,
    overhead ? [start, v(0, start.y, mid.z), mid] : [start, mid],
  );
}

/** Wide bar with parallel handles (hands at ±0.36), hanging from the high pulley. */
export function cableWideNeutral(eq: EquipmentSet, pose: RigPose, pull: number) {
  showTower(eq, pull);
  const bar = eq.use('wideNeutralBar');
  const mid = middle(pose);
  bar.root.position.copy(mid);
  positionCableStrands(eq.cableStrands, [
    TOWER.high,
    v(0, TOWER.high.y, mid.z),
    v(0, mid.y + 0.14, mid.z),
  ]);
}

export function cableRope(
  eq: EquipmentSet,
  pose: RigPose,
  pull: number,
  pulley: TowerPulley,
  overhead = false,
) {
  showTower(eq, pull);
  const mid = middle(pose);
  const from = overhead ? v(0, TOWER[pulley].y, mid.z) : TOWER[pulley].clone();
  const spread = pose.handL.x - pose.handR.x;
  const drop = Math.sqrt(Math.max(0.0036, 0.3 * 0.3 - (spread * spread) / 4));
  const swivel = mid.clone().addScaledVector(from.sub(mid).normalize(), drop);
  positionCableRope(eq, swivel, pose.handL, pose.handR);
  positionCableStrands(
    eq.cableStrands,
    overhead ? [TOWER[pulley], v(0, TOWER[pulley].y, mid.z), swivel] : [TOWER[pulley], swivel],
  );
}

/** Close V-handle turned to face its pulley; both hands take its parallel grips. */
export function cableV(eq: EquipmentSet, pose: RigPose, pull: number, pulley: TowerPulley) {
  showTower(eq, pull);
  eq.cableVGrip.visible = true;
  const mid = middle(pose);
  const z = TOWER[pulley].clone().sub(mid).normalize();
  const x = v(1, 0, 0);
  const y = z.clone().cross(x).normalize();
  eq.cableVGrip.position.copy(mid);
  eq.cableVGrip.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  positionCableStrands(eq.cableStrands, [TOWER[pulley], mid.clone().addScaledVector(z, 0.13)]);
  pose.handGripAxisL = y.clone().negate();
  pose.handGripAxisR = y;
}

export function cableHandle(
  eq: EquipmentSet,
  pose: RigPose,
  pull: number,
  pulley: TowerPulley,
  side: 'L' | 'R' = 'R',
) {
  showTower(eq, pull);
  positionCableDHandle(eq, TOWER[pulley], pose[`hand${side}`]);
}

/** Twin pulley columns standing in front at `z`; `crossed` sends each cable to the far hand. */
export function dualCables(
  eq: EquipmentSet,
  pose: RigPose,
  pulleyY: number,
  z: number,
  crossed = false,
) {
  const station = eq.use('cableCrossover');
  station.root.position.set(0, 0, z);
  station.root.updateMatrixWorld(true);
  const left = pose.handL.clone().setZ(pose.handL.z - z);
  const right = pose.handR.clone().setZ(pose.handR.z - z);
  if (crossed) positionCrossoverCables(station, pulleyY, right, left);
  else positionCrossoverCables(station, pulleyY, left, right);
  // Turn each handle about its cable until its bar lies across the palm.
  for (const [handle, near] of [
    [station.handleL, crossed ? 'R' : 'L'],
    [station.handleR, crossed ? 'L' : 'R'],
  ] as const) {
    const bar = pose[`handGripAxis${near}`];
    if (!bar) continue;
    const pull = v(0, 0, 1).applyQuaternion(handle.quaternion);
    const x = bar.clone().cross(pull);
    if (x.lengthSq() < 0.04) continue;
    x.normalize();
    handle.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(x, pull.clone().cross(x), pull),
    );
  }
}

/** Band looped to a post in front; held in both hands or only the working one. */
export function postBand(
  eq: EquipmentSet,
  pose: RigPose,
  anchorY: number,
  z: number,
  { side = 'both', x = 0 }: { side?: 'both' | 'L' | 'R'; x?: number } = {},
) {
  const post = eq.use('bandPost');
  post.root.position.set(x, 0, z);
  post.strap.position.y = anchorY;
  const anchor = v(x, anchorY, z - 0.07);
  const band = eq.use('resistanceBand');
  if (side === 'both') positionBandBetween(band, [pose.handL, anchor, pose.handR]);
  else positionBandBetween(band, [pose[`hand${side}`], anchor]);
}

/** Band held in both hands and pinned under both feet. */
export function floorBand(eq: EquipmentSet, pose: RigPose) {
  positionBandBetween(eq.use('resistanceBand'), [
    pose.handL,
    pose.footL.clone().add(v(0, 0.02, 0.05)),
    pose.footR.clone().add(v(0, 0.02, 0.05)),
    pose.handR,
  ]);
}

/** Puts a free weight into hands whose places and grips are already set. */
export function holdWeight(
  eq: EquipmentSet,
  pose: RigPose,
  kind: HeldEquipKind,
  sides: readonly ('L' | 'R')[],
) {
  const mid = middle(pose);
  switch (kind) {
    case 'barbell':
      eq.barbell.visible = true;
      positionBarBetween(eq.barbell, pose.handR, pose.handL);
      return;
    case 'ez_bar':
      positionBarBetween(eq.use('ezBar').root, pose.handR, pose.handL);
      return;
    case 'trap_bar':
      eq.use('trapBar').root.position.set(mid.x, mid.y - 0.085, mid.z);
      return;
    case 'sandbag': {
      // Hands clamp the ends of the bag just above its middle.
      const bag = eq.use('sandbag');
      bag.root.position.copy(mid).add(v(0, -0.05, 0.02));
      return;
    }
    case 'plate': {
      const plate = eq.use('weightPlate');
      plate.root.position.copy(mid);
      plate.root.quaternion.setFromUnitVectors(v(0, 0, 1), pose.torsoForward.clone().normalize());
      return;
    }
    case 'dumbbells':
    case 'dumbbell_single':
      for (const side of sides) {
        const bell = side === 'L' ? eq.dumbbellL : eq.dumbbellR;
        bell.visible = true;
        const axis = pose[`handGripAxis${side}`] ?? v(0, 0, 1);
        syncDumbbellToGrip(pose, side, bell, side === 'L' ? axis.clone().negate() : axis);
      }
      return;
    case 'kettlebell_single':
    case 'kettlebell_dual':
      for (const side of sides) {
        const bell = side === 'L' ? eq.kettlebell : eq.use('kettlebellR').root;
        bell.visible = true;
        const bar = pose[`handGripAxis${side}`] ?? v(1, 0, 0);
        positionKettlebellAtHand(bell, pose[`hand${side}`], v(0, 1, 0), v(-bar.z, 0, bar.x));
      }
      return;
  }
}
