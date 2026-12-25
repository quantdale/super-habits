import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { perpendicular, vec } from '@/reboot/workout/studio3d/rigMath';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';
import { RIG_DIMS, type HandPosture, type RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  aimArm,
  aimLeg,
  keyframes,
  positionBandBetween,
  positionCableDHandle,
  positionCableRope,
  positionCableStrands,
  toTowerLocal,
  type AnimationFrameOutput,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';

/**
 * Building blocks for the core, crawl and carry demos. A trunk is described by the direction the
 * spine runs, limbs by the direction they point or the spot they are planted on, so a body that
 * should be straight really is and a planted hand or foot never slides.
 */

export type Side = 'L' | 'R';
export type Phase = 0 | 1 | 2 | 3;
export const SIDES = ['L', 'R'] as const;
export const other = (side: Side): Side => (side === 'L' ? 'R' : 'L');
/** +1 for the figure's left (+X), -1 for its right. */
export const sign = (side: Side) => (side === 'L' ? 1 : -1);
export const { lerp, clamp } = THREE.MathUtils;
export { vec };

/** Top of the floor mat. */
export const MAT = 0.024;
export const BOX_TOP = 0.51;
export const BENCH_TOP = 0.44;
/** Ankle to hip centre of a locked leg, and hip centre to shoulder line. */
export const LEG = 0.822;
export const TORSO = 0.418;
/** Shoulder to palm or grip of a locked arm. */
export const ARM = 0.522;
const Y = vec(0, 1, 0);

/** Direction in the side-on plane, `angle` above straight ahead (+Z). */
export const ahead = (angle: number) => vec(0, Math.sin(angle), Math.cos(angle));
/** Direction in the side-on plane, `angle` above straight behind (-Z). */
export const behind = (angle: number) => vec(0, Math.sin(angle), -Math.cos(angle));
export const mix = (a: THREE.Vector3, b: THREE.Vector3, t: number) => a.clone().lerp(b, t);

export type CoreMove = (ctx: ExerciseAnimContext) => AnimationFrameOutput;

/** Wraps a finished pose for the player. */
export const frame = (
  ctx: ExerciseAnimContext,
  pose: RigPose,
  contraction01: number,
  phaseIndex: Phase = ctx.phaseIndex,
): AnimationFrameOutput => ({ pose, phaseIndex, contraction01, cycle01: ctx.cycle01 });

// ---------------------------------------------------------------------------
// Timing
// ---------------------------------------------------------------------------

/**
 * One rep to each side per loop. `a` and `b` rise to 1, stay there and return in turn;
 * the phases are side one out, side one back, side two out, side two back.
 */
export function alternate(cycle01: number): { a: number; b: number; phase: Phase } {
  const rep = (c: number) =>
    keyframes(c, [
      [0, 0],
      [0.06, 0],
      [0.27, 1],
      [0.42, 1],
      [0.56, 0],
    ]);
  const phase: Phase =
    cycle01 < 0.05 ? 3 : cycle01 < 0.43 ? 0 : cycle01 < 0.55 ? 1 : cycle01 < 0.93 ? 2 : 3;
  return { a: rep(cycle01), b: rep((cycle01 + 0.5) % 1), phase };
}

/** Swings from side one (+1) to side two (-1) with a short stop at both ends. */
export function sideToSide(cycle01: number): { swing: number; phase: Phase } {
  const swing = keyframes(cycle01, [
    [0, -1],
    [0.13, -1],
    [0.33, 1],
    [0.45, 1],
    [0.83, -1],
  ]);
  const phase: Phase =
    cycle01 < 0.13 ? 3 : cycle01 < 0.33 ? 0 : cycle01 < 0.48 ? 1 : cycle01 < 0.83 ? 2 : 3;
  return { swing, phase };
}

/** The small rise of the ribs while holding still. */
export const breath = (cycle01: number) => Math.sin(cycle01 * Math.PI * 2) * 0.005;

// ---------------------------------------------------------------------------
// Trunk
// ---------------------------------------------------------------------------

type TrunkOptions = {
  /** Direction of the upper spine when the back is rounded or bent sideways. */
  upper?: THREE.Vector3;
  /** Direction from the neck to the head. */
  neck?: THREE.Vector3;
  /** The figure's right; made square to the spine for you. */
  right?: THREE.Vector3;
  /** Turns the chest, or the hips, toward the figure's left in radians. */
  twist?: number;
  hipTwist?: number;
  gaze?: THREE.Vector3;
};

/** A whole pose from the hips up. Legs and arms start straight along the body. */
export function trunk(pelvis: THREE.Vector3, spine: THREE.Vector3, o: TrunkOptions = {}): RigPose {
  const lower = spine.clone().normalize();
  const upper = (o.upper ?? spine).clone().normalize();
  const neck = (o.neck ?? upper).clone().normalize();
  const right = o.right ?? vec(-1, 0, 0);
  const axis = (up: THREE.Vector3, turn = 0) => perpendicular(up, right).applyAxisAngle(up, turn);
  const torsoRight = axis(upper, o.twist);
  const pelvisRight = axis(lower, o.hipTwist);
  const spineMid = pelvis.clone().addScaledVector(lower, 0.22);
  const ribcage = spineMid.clone().addScaledVector(upper, 0.22);
  const pose: RigPose = {
    pelvis: pelvis.clone(),
    spineMid,
    ribcage,
    head: ribcage.clone().addScaledVector(neck, 0.2),
    torsoForward: vec().crossVectors(upper, torsoRight),
    torsoRight,
    pelvisForward: vec().crossVectors(lower, pelvisRight),
    pelvisRight,
    handL: vec(),
    handR: vec(),
    footL: vec(),
    footR: vec(),
    elbowPoleL: vec(0.25, -0.1, -1),
    elbowPoleR: vec(-0.25, -0.1, -1),
    kneePoleL: vec(0, 0, 1),
    kneePoleR: vec(0, 0, 1),
    shoulderLiftL: 0,
    shoulderLiftR: 0,
    handPostureL: 'neutral',
    handPostureR: 'neutral',
  };
  if (o.gaze) pose.headForward = o.gaze.clone().normalize();
  for (const side of SIDES) {
    straightLeg(pose, side, lower.clone().negate());
    reach(pose, side, upper.clone().negate());
  }
  return pose;
}

/** Moves everything that has a place, not the directions. */
export function shift(pose: RigPose, by: THREE.Vector3): RigPose {
  const points = [
    pose.pelvis,
    pose.spineMid,
    pose.ribcage,
    pose.head,
    pose.handL,
    pose.handR,
    pose.footL,
    pose.footR,
  ];
  points.forEach((point) => point?.add(by));
  return pose;
}

// ---------------------------------------------------------------------------
// Limbs
// ---------------------------------------------------------------------------

/** Front of a leg pointing along `line`: the front of the hips, swung along with the leg. */
function legFront(pose: RigPose, line: THREE.Vector3) {
  const front = pose.pelvisForward ?? pose.torsoForward;
  const right = pose.pelvisRight ?? pose.torsoRight;
  const down = vec().crossVectors(front, right).normalize();
  const swing = new THREE.Quaternion().setFromUnitVectors(down, line);
  return perpendicular(line, front.clone().applyQuaternion(swing));
}

/** Thigh and shin directions; toes default to a relaxed point. */
export function leg(
  pose: RigPose,
  side: Side,
  thigh: THREE.Vector3,
  shin: THREE.Vector3,
  toes?: THREE.Vector3,
) {
  const line = shin.clone().normalize();
  const bent = thigh.clone().normalize().dot(line) < 0.985;
  const front = bent ? perpendicular(line, thigh) : legFront(pose, line);
  aimLeg(pose, side, thigh, shin, toes ?? line.clone().addScaledVector(front, 0.7));
}

export function straightLeg(pose: RigPose, side: Side, along: THREE.Vector3, toes?: THREE.Vector3) {
  const line = along.clone().normalize();
  const front = legFront(pose, line);
  pose[`kneePole${side}`].copy(front);
  aimLeg(pose, side, line, line, toes ?? line.clone().addScaledVector(front, 0.7));
}

/** Puts a sole on a spot. */
export function plant(
  pose: RigPose,
  side: Side,
  sole: THREE.Vector3,
  knee: THREE.Vector3,
  toes: THREE.Vector3 = vec(0, 0, 1),
) {
  pose[`foot${side}`].copy(sole);
  pose[`kneePole${side}`].copy(knee).normalize();
  pose[`footForward${side}`] = toes.clone().normalize();
}

/** The shoulder joint of an arm that is not reaching for anything. */
export function shoulderOf(pose: RigPose, side: Side): THREE.Vector3 {
  const resting = { ...pose, [`hand${side}`]: pose.ribcage };
  return solveArm(resting, side).shoulder;
}

/** Points a straight arm. */
export function reach(pose: RigPose, side: Side, along: THREE.Vector3, length: number = ARM) {
  pose[`hand${side}`]
    .copy(shoulderOf(pose, side))
    .addScaledVector(along.clone().normalize(), length);
}

export function handTo(
  pose: RigPose,
  side: Side,
  at: THREE.Vector3,
  elbow: THREE.Vector3,
  posture: HandPosture = 'neutral',
) {
  pose[`hand${side}`].copy(at);
  pose[`elbowPole${side}`].copy(elbow).normalize();
  pose[`handPosture${side}`] = posture;
}

/** Lays a palm on a surface. */
export function palm(
  pose: RigPose,
  side: Side,
  at: THREE.Vector3,
  elbow: THREE.Vector3 = vec(sign(side) * 0.3, 0.1, -0.95),
  fingers: THREE.Vector3 = vec(0, 0, 1),
  normal: THREE.Vector3 = Y,
) {
  handTo(pose, side, at, elbow, 'flat');
  pose[`handPalmNormal${side}`] = normal.clone().normalize();
  pose[`handForward${side}`] = fingers.clone().normalize();
}

/** Rests a forearm on a surface with the elbow at `elbow`. */
export function forearmOn(
  pose: RigPose,
  side: Side,
  elbow: THREE.Vector3,
  along: THREE.Vector3 = vec(0, 0, 1),
) {
  const hand = elbow.clone().addScaledVector(along.clone().normalize(), RIG_DIMS.forearm);
  const between = shoulderOf(pose, side).lerp(hand, 0.5);
  handTo(pose, side, hand, elbow.clone().sub(between), 'fist');
}

/** Upper-arm and forearm directions. */
export function arm(
  pose: RigPose,
  side: Side,
  upper: THREE.Vector3,
  fore: THREE.Vector3,
  posture: HandPosture = 'neutral',
) {
  aimArm(pose, side, upper, fore);
  pose[`handPosture${side}`] = posture;
}

// ---------------------------------------------------------------------------
// Face-down bodies
// ---------------------------------------------------------------------------

/**
 * Where the ankle is while the toes stay on one spot. `pitch` is how steeply the foot stands:
 * steeper moves the ankle forward over the toes, flatter lets the body glide back.
 */
export function onToes(tipZ: number, pitch = 1, surface = MAT) {
  const [s, c] = [Math.sin(pitch), Math.cos(pitch)];
  return { y: surface + 0.177 * s + 0.058 * c - 0.004, z: tipZ - 0.177 * c + 0.058 * s, pitch };
}

export type ToeStand = ReturnType<typeof onToes>;

export function standOnToes(pose: RigPose, side: Side, x: number, at: ToeStand) {
  const [s, c] = [Math.sin(at.pitch), Math.cos(at.pitch)];
  plant(pose, side, vec(x, at.y - 0.058 * c, at.z - 0.058 * s), vec(0, -1, 0.1), vec(0, -s, c));
}

/**
 * A face-down body between its ankles and its arms. The shoulders stay `reach` above the support
 * and the legs keep their length, so moving the feet or the hips moves the body the way it would
 * really go. `hips` lifts (+) or drops (-) the hips off the straight line, in radians at the feet.
 */
export function prone(o: {
  ankle: { y: number; z: number };
  supportY: number;
  reach: number;
  /** Where the hands or elbows are; leave out to have them right under the shoulders. */
  supportZ?: number;
  hips?: number;
  stance?: number;
  roll?: number;
  hipRoll?: number;
  shiftX?: number;
  round?: number;
}): RigPose {
  const legLength = Math.sqrt(LEG * LEG - ((o.stance ?? 0.1) - RIG_DIMS.hipHalfWidth) ** 2);
  let shoulderY = o.supportY + o.reach;
  let pelvis = vec();
  let pitch = 0;
  for (let i = 0; i < 6; i++) {
    const straight = Math.asin(clamp((shoulderY - o.ankle.y) / (legLength + TORSO), -1, 1));
    const legAngle = straight + (o.hips ?? 0);
    pelvis = vec(
      o.shiftX ?? 0,
      o.ankle.y + Math.sin(legAngle) * legLength,
      o.ankle.z + Math.cos(legAngle) * legLength,
    );
    pitch = Math.asin(clamp((shoulderY - pelvis.y) / TORSO, -1, 1));
    if (o.supportZ === undefined) break;
    const lean = clamp(pelvis.z + Math.cos(pitch) * TORSO - o.supportZ, -o.reach, o.reach);
    shoulderY = o.supportY + Math.sqrt(o.reach * o.reach - lean * lean);
  }
  const round = o.round ?? 0;
  return trunk(pelvis, ahead(pitch + round), {
    upper: ahead(pitch - round),
    twist: o.roll,
    hipTwist: o.hipRoll,
    neck: ahead(pitch - round * 1.4 + 0.02),
    gaze: vec(0, -1, 0.3),
  });
}

/** The spot at height `y` right below a shoulder. */
export function under(pose: RigPose, side: Side, y: number, forward = 0) {
  const s = shoulderOf(pose, side);
  return vec(s.x, y, s.z + forward);
}

// ---------------------------------------------------------------------------
// Ground that moves
// ---------------------------------------------------------------------------

/** Scrolls the turf by `metres`. The stripes repeat every 0.9 m, so a loop should travel that far. */
export function scrollTurf(eq: EquipmentSet, metres: number, sideways = false) {
  const turf = eq.use('turfTrack');
  turf.root.rotation.y = sideways ? Math.PI / 2 : 0;
  turf.stripes.forEach((stripe, i) => {
    const z = -1.575 + i * 0.45 + metres;
    stripe.position.set(0, 0.0125, THREE.MathUtils.euclideanModulo(z + 1.8, 3.6) - 1.8);
  });
}

/**
 * One foot or hand of a walk that covers `stride` metres per loop. On the ground it moves back
 * exactly as fast as the ground does, then it swings forward again.
 */
export function step(
  cycle01: number,
  offset: number,
  stride: number,
  height: number,
  ground = 0.6,
) {
  const c = THREE.MathUtils.euclideanModulo(cycle01 + offset, 1);
  const far = (stride * ground) / 2;
  if (c < ground) return { travel: far - stride * c, lift: 0 };
  const t = (c - ground) / (1 - ground);
  // Leaves and meets the ground at ground speed.
  const speed = -stride * (1 - ground);
  const [t2, t3] = [t * t, t * t * t];
  const travel = -far + 2 * far * (3 * t2 - 2 * t3) + speed * (2 * t3 - 3 * t2 + t);
  return { travel, lift: Math.sin(t * Math.PI) ** 2 * height };
}

// ---------------------------------------------------------------------------
// Cables and bands
// ---------------------------------------------------------------------------

/** Which way the tower stands from the figure: its left, its right, in front or behind. */
export type TowerSide = 'left' | 'right' | 'front' | 'back';
const TOWER_YAW = { front: 0, left: Math.PI / 2, back: Math.PI, right: -Math.PI / 2 } as const;

export function placeTower(eq: EquipmentSet, at: TowerSide, offset = vec(), stack = 0.3) {
  eq.cableTower.visible = true;
  eq.cableTower.rotation.y = TOWER_YAW[at];
  eq.cableTower.position.copy(offset);
  eq.cableStack.position.y = 0.44 + stack * 0.44;
  eq.cableTower.updateMatrixWorld(true);
}

/** Where the cable leaves the tower at a height, in tower space. */
const pulley = (y: number) => vec(0, y, y > 1.9 ? 0.76 : 0.98);

/** Cable to a single handle in one hand. */
export function cableToHand(eq: EquipmentSet, pulleyY: number, hand: THREE.Vector3) {
  positionCableDHandle(eq, pulley(pulleyY), toTowerLocal(eq, hand));
}

/** Cable that ends between two hands wrapped round one handle. */
export function cableToGrip(eq: EquipmentSet, pulleyY: number, grip: THREE.Vector3) {
  positionCableStrands(eq.cableStrands, [pulley(pulleyY), toTowerLocal(eq, grip)]);
}

export function cableToRope(eq: EquipmentSet, pulleyY: number, pose: RigPose, along = 0.18) {
  const start = eq.cableTower.localToWorld(pulley(pulleyY));
  const swivel = pose.handL.clone().lerp(pose.handR, 0.5).lerp(start, along);
  const local = toTowerLocal(eq, swivel);
  positionCableRope(eq, local, toTowerLocal(eq, pose.handL), toTowerLocal(eq, pose.handR));
  positionCableStrands(eq.cableStrands, [pulley(pulleyY), local]);
}

/** A band looped round the tower post at a height and stretched to one or two points. */
export function bandFromTower(eq: EquipmentSet, anchorY: number, ...to: THREE.Vector3[]) {
  const anchor = eq.cableTower.localToWorld(vec(0, anchorY, 0.98));
  const [first, second] = to;
  positionBandBetween(eq.use('resistanceBand'), second ? [first, anchor, second] : [anchor, first]);
}
