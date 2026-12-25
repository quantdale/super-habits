import * as THREE from 'three';
import type { PullMotionSpec } from '@/reboot/workout/studio3d/animations/builders/pullMotion';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  aimLeg,
  keyframes,
  positionBandBetween,
  positionSegmentBetween,
  swingPhase,
  type AnimationFrameOutput,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveArm, solveRig } from '@/reboot/workout/studio3d/rigSolver';
import { RIG_DIMS, type RigPose } from '@/reboot/workout/studio3d/rigTypes';

/** Everything that hangs from a bar or rings: pull-ups, hangs, levers and muscle-ups. */

export const BAR_Y = 2.22;
/** Neutral handles of the pull-up rig. */
const HORN = { x: 0.22, z: 0.13 };
export const STRAIGHT_ARM = RIG_DIMS.upperArm + RIG_DIMS.forearm - 0.012;
const SHOULDER_ABOVE_PELVIS = 0.44 - RIG_DIMS.shoulderDrop;
/** The ring gantry is stretched so there is head room above rings hung at bar height. */
const RING_FRAME_STRETCH = 1.45;

const { lerp, degToRad, radToDeg } = THREE.MathUtils;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const mix = (a: THREE.Vector3, b: THREE.Vector3, t: number) => a.clone().lerp(b, t).normalize();

/** Shoulder-to-grip distance at a given elbow angle. */
export function armSpan(elbowDeg: number): number {
  const { upperArm: a, forearm: b } = RIG_DIMS;
  return Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(degToRad(elbowDeg)));
}

/** Pelvis height of an upright body hanging from the bar at a given shoulder-to-grip distance. */
export function pelvisYAt(span: number, handX: number, dz: number, lift: number): number {
  const across = Math.abs(handX) - RIG_DIMS.shoulderHalfWidth;
  const drop = Math.sqrt(Math.max(0.0004, span * span - across * across - dz * dz));
  return BAR_Y - drop - lift - SHOULDER_ABOVE_PELVIS;
}

/**
 * Hangs the rings from a tall frame and turns each one with its hand: 0 palms away, 1 palms
 * facing each other, 2 palms back.
 */
export function hangRings(
  eq: EquipmentSet,
  pose: RigPose,
  turn: number,
  anchorX: number,
  k = RING_FRAME_STRETCH,
) {
  const rings = eq.use('gymRings');
  rings.root.scale.set(1, k, 1);
  for (const side of ['L', 'R'] as const) {
    const s = side === 'L' ? 1 : -1;
    const hand = pose[`hand${side}`];
    const ring = side === 'L' ? rings.ringL : rings.ringR;
    const yaw = -s * turn * (Math.PI / 2);
    const top = v(s * anchorX, 2.34, 0);
    const pull = v(top.x - hand.x, top.y * k - hand.y, top.z - hand.z).normalize();
    ring.position.set(hand.x, hand.y / k, hand.z);
    ring.quaternion
      .setFromUnitVectors(v(0, 1, 0), pull)
      .multiply(new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), yaw));
    ring.scale.set(1, 1 / k, 1);
    const cuff = hand.clone().addScaledVector(pull, 0.21);
    positionSegmentBetween(
      side === 'L' ? rings.strapL : rings.strapR,
      top,
      v(cuff.x, cuff.y / k, cuff.z),
    );
    pose[`handGripAxis${side}`] = v(Math.cos(yaw), 0, -Math.sin(yaw));
  }
}

/** Curls the wrists over the bar so the heel of the hand, not the fingers, carries the weight. */
export function hookWrists(pose: RigPose, curl: THREE.Vector3) {
  const over = curl.clone().normalize();
  const bar = { L: pose.handL.clone(), R: pose.handR.clone() };
  for (const side of ['L', 'R'] as const) {
    pose[`knuckles${side}`] = over.clone();
    // The solver folds the hand about the wrist, so aim the wrist to leave the fist on the bar.
    for (let pass = 0; pass < 3; pass++) {
      const { forearmDir } = solveArm(pose, side);
      pose[`hand${side}`]
        .copy(bar[side])
        .addScaledVector(forearmDir, RIG_DIMS.wristToGrip)
        .addScaledVector(over, -RIG_DIMS.wristToGrip);
    }
  }
}

type Legs = NonNullable<PullMotionSpec['legMode']>;

/**
 * Points a leg relative to the trunk: `hip` and `knee` flexion and sideways `out` in degrees.
 * Works in any orientation, so the same shapes serve hangs, levers and upside-down positions.
 */
export function setLegFromTrunk(
  pose: RigPose,
  side: 'L' | 'R',
  hip: number,
  knee: number,
  out = 4,
  point = 0.9,
) {
  const up = pose.ribcage.clone().sub(pose.pelvis).normalize();
  const front = pose.torsoForward
    .clone()
    .addScaledVector(up, -pose.torsoForward.dot(up))
    .normalize();
  const wide = pose.torsoRight.clone().multiplyScalar(side === 'L' ? -1 : 1);
  const at = (deg: number) =>
    up
      .clone()
      .multiplyScalar(-Math.cos(degToRad(deg)))
      .addScaledVector(front, Math.sin(degToRad(deg)))
      .multiplyScalar(Math.cos(degToRad(out)))
      .addScaledVector(wide, Math.sin(degToRad(out)));
  const shin = at(hip - knee);
  const toes = shin
    .clone()
    .multiplyScalar(point)
    .addScaledVector(at(hip - knee + 90), Math.sqrt(1 - point * point));
  aimLeg(pose, side, at(hip), shin, toes);
  // A straight knee still needs a side to bend towards.
  if (knee < 8) pose[`kneePole${side}`].copy(at(hip + 90)).normalize();
}

export function setLegs(pose: RigPose, hip: number, knee: number, out = 4, point = 0.9) {
  setLegFromTrunk(pose, 'L', hip, knee, out, point);
  setLegFromTrunk(pose, 'R', hip, knee, out, point);
}

export function hangLegs(pose: RigPose, legs: Legs) {
  if (legs === 'l_sit') {
    // Level with the floor even while the trunk leans back.
    setLegs(pose, 90 - radToDeg(Math.asin(pose.torsoForward.y)), 2, 1);
  } else if (legs === 'tuck') {
    setLegs(pose, 105, 115);
  } else {
    setLegs(pose, 3, 18, 2, 0.75);
  }
}

export function uprightBody(x: number, y: number, z: number, lean: number): RigPose {
  const [sin, cos] = [Math.sin(lean), Math.cos(lean)];
  return {
    pelvis: v(x, y, z),
    ribcage: v(x, y + 0.44 * cos, z + 0.44 * sin),
    head: v(x, y + 0.64 * cos, z + 0.64 * sin),
    torsoForward: v(0, -sin, cos),
    torsoRight: v(-1, 0, 0),
    handL: v(0.3, BAR_Y, 0),
    handR: v(-0.3, BAR_Y, 0),
    footL: v(0.1, y - 0.8, z),
    footR: v(-0.1, y - 0.8, z),
    elbowPoleL: v(0.65, -0.65, 0.35),
    elbowPoleR: v(-0.65, -0.65, 0.35),
    kneePoleL: v(0.06, 0.1, 1),
    kneePoleR: v(-0.06, 0.1, 1),
    headForward: v(0, 0.12, 0.99),
  };
}

type Grip = NonNullable<PullMotionSpec['grip']>;

/** Where the left elbow points at the bottom and at the top of a pull. */
function elbowPath(grip: Grip, width: number): [THREE.Vector3, THREE.Vector3] {
  if (grip === 'supinated') {
    return width > 0.3
      ? [v(0.42, -0.45, 0.8), v(0.42, -0.6, 0.68)]
      : [v(0.18, -0.45, 0.87), v(0.18, -0.55, 0.82)];
  }
  if (grip === 'neutral') return [v(0.3, -0.5, 0.8), v(0.32, -0.6, 0.74)];
  if (width >= 0.42) return [v(0.88, -0.45, 0.15), v(0.88, -0.45, 0.1)];
  return [v(0.65, -0.65, 0.35), v(0.65, -0.65, 0.3)];
}

export function gripAxes(pose: RigPose, grip: Grip) {
  if (grip === 'neutral') {
    pose.handGripAxisL = v(0, 0, 1);
    pose.handGripAxisR = v(0, 0, -1);
  } else {
    pose.handGripAxisL = v(grip === 'supinated' ? -1 : 1, 0, 0);
    pose.handGripAxisR = v(grip === 'pronated' ? 1 : -1, 0, 0);
  }
}

/** Belt plate, foot band or kneeling pad that comes with a loaded or assisted pull-up. */
function addLoad(spec: PullMotionSpec, eq: EquipmentSet, pose: RigPose) {
  if (spec.load === 'dip_belt') {
    const belt = eq.use('dipBelt');
    belt.root.position.copy(pose.pelvis);
    belt.root.rotation.x = -Math.asin(pose.torsoForward.y);
    belt.plate.position.set(0, -0.6, 0.1);
    belt.chains.forEach((chain, i) =>
      positionSegmentBetween(chain, v(i ? -0.09 : 0.09, 0.02, 0.12), v(0, -0.46, 0.1)),
    );
  } else if (spec.load === 'band') {
    const { L } = solveRig(pose);
    const sole = L.sole.clone().addScaledVector(L.toeDir, 0.05);
    // One long loop: both strands run from the bar down to the foot standing in it.
    positionBandBetween(eq.use('resistanceBand'), [
      v(0.05, BAR_Y, 0),
      sole.clone().add(v(0.045, 0, 0)),
      sole.clone().add(v(-0.045, 0, 0)),
      v(-0.02, BAR_Y, 0),
    ]);
  } else if (spec.load === 'knee_pad') {
    const machine = eq.use('pullAssist');
    machine.carriage.position.set(0, pose.pelvis.y - 0.47, pose.pelvis.z);
    machine.stack.position.y = 0.1 + (1.75 - pose.pelvis.y) * 1.2;
  }
}

/** Stage of a timed sequence: the index of the first end point not yet reached. */
export function stage(cycle01: number, ends: readonly [number, number, number]): 0 | 1 | 2 | 3 {
  if (cycle01 < ends[0]) return 0;
  if (cycle01 < ends[1]) return 1;
  return cycle01 < ends[2] ? 2 : 3;
}

/** Chest and belly swell slightly while everything that carries load stays put. */
export function breathingSpine(pose: RigPose, breathe: number): THREE.Vector3 {
  return pose.pelvis
    .clone()
    .lerp(pose.ribcage, 0.5)
    .addScaledVector(pose.torsoForward, 0.006 + 0.006 * breathe);
}

export function evaluatePullUp(
  spec: PullMotionSpec,
  { depth, phaseIndex, cycle01, eq }: ExerciseAnimContext,
): AnimationFrameOutput {
  const { grip = 'pronated', legMode = 'straight', bodyPath = 'chin', gripStyle } = spec;
  const rings = spec.equip === 'rings';
  const towels = gripStyle === 'towel';
  const horns = grip === 'neutral' && !rings && !towels;
  const width = horns ? HORN.x : towels ? 0.2 : (spec.width ?? 0.34);
  const breathe = Math.sin(cycle01 * Math.PI * 2);

  // Towels are gripped below the bar, which lowers the whole rep by the same amount.
  const gripY = towels ? 2 : BAR_Y;
  const hooked = gripStyle === 'false_grip';
  const straightAt = pelvisYAt(STRAIGHT_ARM, width, 0.03, 0.045) + (hooked ? 0.022 : 0);
  let pull = 1 - depth;
  let phase = phaseIndex;
  let shiftX = 0;
  let [topY, topLean, topZ] = [1.7, grip === 'neutral' ? 0 : -0.2, -0.02];
  if (bodyPath === 'chest') [topY, topLean, topZ] = [1.78, -0.32, 0.04];
  if (bodyPath === 'sternum') [topY, topLean, topZ] = [1.85, -0.62, 0.11];
  if (bodyPath === 'high') [topY, topLean, topZ] = [1.93, -0.12, -0.16];

  let pelvisY = lerp(straightAt, topY, pull);
  if (spec.isHold) {
    pelvisY = spec.holdElbow ? pelvisYAt(armSpan(spec.holdElbow), width, 0.05, 0) : topY;
    pull = (pelvisY - straightAt) / (topY - straightAt);
  } else if (bodyPath === 'lock_offs' || bodyPath === 'lock_off_90') {
    const at90 = pelvisYAt(armSpan(90), width, 0.05, 0);
    const at120 = pelvisYAt(armSpan(120), width, 0.05, 0.01);
    if (bodyPath === 'lock_offs') {
      pelvisY = keyframes(cycle01, [
        [0, topY],
        [0.12, at90],
        [0.3, at90],
        [0.4, at120],
        [0.58, at120],
        [0.68, straightAt],
        [0.72, straightAt],
        [0.86, topY],
      ]);
      phase = stage(cycle01, [0.3, 0.58, 0.86]);
    } else {
      pelvisY = keyframes(cycle01, [
        [0, topY],
        [0.16, at90],
        [0.5, at90],
        [0.68, topY],
      ]);
      phase = stage(cycle01, [0.16, 0.5, 0.68]);
    }
    pull = (pelvisY - straightAt) / (topY - straightAt);
  } else if (bodyPath === 'typewriter') {
    // Chin stays over the bar; the body glides to the right hand first.
    shiftX = -0.205 * breathe;
    pelvisY = topY - 0.012 * breathe * breathe;
    pull = 1;
    phase = swingPhase(cycle01);
  } else if (bodyPath === 'archer') {
    pull = Math.abs(breathe);
    shiftX = -0.2 * breathe;
    pelvisY = lerp(straightAt, 1.69, pull);
    phase = swingPhase(cycle01);
  }

  const pose = uprightBody(
    shiftX,
    pelvisY + gripY - BAR_Y,
    lerp(-0.02, topZ, pull) +
      (horns ? 0.11 : towels ? -0.03 : hooked || spec.load === 'band' ? -0.04 : 0),
    topLean * pull,
  );
  pose.shoulderLiftL = lerp(0.045, -0.018, pull);
  pose.shoulderLiftR = pose.shoulderLiftL;
  pose.shoulderProtractL = -0.02 * pull;
  pose.shoulderProtractR = -0.02 * pull;
  pose.handL.set(width, gripY, horns ? HORN.z : 0);
  pose.handR.set(-width, gripY, horns ? HORN.z : 0);

  const [low, high] = elbowPath(grip === 'mixed' ? 'pronated' : grip, width);
  let end = high;
  if (bodyPath === 'sternum') end = v(0.6, -0.55, -0.5);
  if (bodyPath === 'high') end = v(0.55, -0.35, -0.75);
  pose.elbowPoleL = mix(low, end, pull);
  pose.elbowPoleR = pose.elbowPoleL.clone();
  if (grip === 'mixed') pose.elbowPoleR = mix(...elbowPath('supinated', 0.34), pull);
  pose.elbowPoleR.x *= -1;

  if (rings) {
    let turn = grip === 'neutral' ? 1 : grip === 'supinated' ? 2 : 0;
    if (spec.ringTurn) turn = pull;
    if (bodyPath === 'archer') {
      // The helping arm stays long and sweeps its ring out to the side.
      const helper = breathe > 0 ? 'L' : 'R';
      const s = helper === 'L' ? 1 : -1;
      const strap = 2.34 * RING_FRAME_STRETCH - BAR_Y;
      const reach = 0.46 * pull;
      const hand = pose[`hand${helper}`];
      hand.set(s * (width + reach), BAR_Y + strap - Math.sqrt(strap * strap - reach * reach), 0);
      hand.copy(solveArm(pose, helper).hand);
      pose[`elbowPole${helper}`]
        .normalize()
        .lerp(v(s * 0.2, -0.9, -0.3).normalize(), THREE.MathUtils.smoothstep(pull, 0, 0.6))
        .normalize();
      turn = pull;
    }
    hangRings(eq, pose, turn, width);
  } else {
    eq.pullupRig.visible = true;
    if (towels) {
      // Fists stacked round a vertical towel, thumbs up.
      eq.use('barTowels');
      pose.handGripAxisL = v(0, -1, 0);
      pose.handGripAxisR = v(0, 1, 0);
    } else {
      gripAxes(pose, grip);
    }
  }

  if (spec.load === 'knee_pad') {
    aimLeg(pose, 'L', v(0.05, -1, 0.02), v(0, -0.02, -1), v(0, -0.75, -0.66));
    aimLeg(pose, 'R', v(-0.05, -1, 0.02), v(0, -0.02, -1), v(0, -0.75, -0.66));
  } else if (spec.load === 'band') {
    setLegFromTrunk(pose, 'L', 20, 6, 0, 0.35);
    setLegFromTrunk(pose, 'R', 3, 45, 3, 0.8);
  } else {
    hangLegs(pose, legMode);
  }
  if (hooked) hookWrists(pose, v(0, 0.25, 0.97));
  addLoad(spec, eq, pose);
  if (spec.isHold) pose.spineMid = breathingSpine(pose, breathe);
  return { pose, phaseIndex: phase, contraction01: spec.isHold ? 0.85 : pull, cycle01 };
}

export function evaluateHang(
  spec: PullMotionSpec,
  { phaseIndex, cycle01, eq }: ExerciseAnimContext,
): AnimationFrameOutput {
  const rings = spec.equip === 'rings';
  const width = spec.width ?? 0.27;
  const oneArm = spec.sideMode === 'right';
  // Packed shoulders sit low on the ribs; a passive hang lets them ride up to the ears.
  const lift = spec.scapularOnly ? -0.03 : 0.045;
  const pelvisY = pelvisYAt(STRAIGHT_ARM, oneArm ? 0.2 : width, 0.01, lift);
  const hooked = spec.gripStyle === 'false_grip';
  const pose = uprightBody(
    oneArm ? 0.2 - width : 0,
    pelvisY + (hooked ? 0.022 : 0),
    hooked ? -0.045 : -0.01,
    0,
  );
  pose.shoulderLiftL = lift;
  pose.shoulderLiftR = lift;
  pose.handL.set(width, BAR_Y, 0);
  pose.handR.set(-width, BAR_Y, 0);
  pose.elbowPoleL.set(0.5, 0, -0.86);
  pose.elbowPoleR.set(-0.5, 0, -0.86);
  if (oneArm) {
    // Weight hangs from the right arm; the left helps lightly on the bar or on a strap.
    if (spec.assistLow) pose.handL.set(0.16, 1.86, 0);
    pose.shoulderLiftL = 0;
    pose.elbowPoleL.set(0.75, -0.6, 0.25);
  }
  if (rings) {
    hangRings(eq, pose, 0.6, width);
  } else {
    eq.pullupRig.visible = true;
    gripAxes(pose, 'pronated');
  }
  if (oneArm && spec.assistLow) {
    positionBandBetween(eq.use('resistanceBand'), [v(0.16, BAR_Y, 0), v(0.16, 1.8, 0)]);
    pose.handGripAxisL = v(0, -1, 0);
  }
  hangLegs(pose, 'straight');
  if (hooked) {
    hookWrists(pose, rings ? v(0, 0.1, 0.99) : v(0, 0.25, 0.97));
  }
  pose.spineMid = breathingSpine(pose, Math.sin(cycle01 * Math.PI * 2));
  return { pose, phaseIndex, contraction01: 0.7, cycle01 };
}

/**
 * Body swung round the hands by `turn` degrees from hanging: 90 is a front lever, 180 upside
 * down, 270 a back lever and about 330 a German hang. `sweep` is how far the arms slope.
 */
export function rotatedBody(turn: number, hands: THREE.Vector3, sweep: number): RigPose {
  const a = degToRad(turn);
  const up = v(0, Math.cos(a), -Math.sin(a));
  const front = v(0, Math.sin(a), Math.cos(a));
  const s = degToRad(sweep);
  const reach = Math.sqrt(STRAIGHT_ARM ** 2 - (hands.x - RIG_DIMS.shoulderHalfWidth) ** 2);
  const ribcage = v(0, hands.y - reach * Math.cos(s), hands.z + reach * Math.sin(s));
  ribcage.addScaledVector(up, RIG_DIMS.shoulderDrop);
  return {
    pelvis: ribcage.clone().addScaledVector(up, -0.44),
    ribcage,
    head: ribcage.clone().addScaledVector(up, 0.2),
    torsoForward: front,
    torsoRight: v(-1, 0, 0),
    handL: hands.clone(),
    handR: v(-hands.x, hands.y, hands.z),
    footL: v(0.1, 1, 0),
    footR: v(-0.1, 1, 0),
    elbowPoleL: v(0.5, 0, 0).addScaledVector(up, -0.6).normalize(),
    elbowPoleR: v(-0.5, 0, 0).addScaledVector(up, -0.6).normalize(),
    kneePoleL: front.clone(),
    kneePoleR: front.clone(),
    headForward: front.clone(),
    shoulderLiftL: 0,
    shoulderLiftR: 0,
  };
}

export function leverLegs(pose: RigPose, legs: Legs) {
  if (legs === 'tuck') setLegs(pose, 126, 136, 2);
  else if (legs === 'open_tuck') setLegs(pose, 90, 95, 2);
  else if (legs === 'straddle') setLegs(pose, 0, 1, 42, 0.94);
  else if (legs === 'single_leg') {
    setLegFromTrunk(pose, 'L', 0, 1, 1, 0.94);
    setLegFromTrunk(pose, 'R', 115, 130, 2);
  } else setLegs(pose, 0, 1, 0, 0.94);
}

/** Shoulder slope of a balanced lever: short levers hang nearly under the hands. */
export const LEVER_SWEEP: Record<Legs, number> = {
  tuck: 24,
  open_tuck: 30,
  single_leg: 36,
  straddle: 40,
  straight: 43,
  l_sit: 43,
};

export function evaluateLever(
  spec: PullMotionSpec,
  { depth, phaseIndex, cycle01, eq }: ExerciseAnimContext,
): AnimationFrameOutput {
  const { legMode = 'straight' } = spec;
  const back = spec.posture === 'back_lever';
  const pull = spec.isHold ? 0 : 1 - depth;
  const sweep = LEVER_SWEEP[legMode];
  const width = spec.width ?? 0.24;
  const pose = rotatedBody(back ? 270 : 90, v(width, BAR_Y, 0), back ? sweep : -sweep);
  if (!spec.isHold) {
    // Rowing the lever: the level trunk rises until the rings reach the lower ribs.
    for (const p of [pose.pelvis, pose.ribcage, pose.head]) p.add(v(0, pull * 0.37, pull * -0.03));
    pose.elbowPoleL.lerp(v(0.55, -0.8, 0.2), Math.min(1, pull * 2)).normalize();
    pose.elbowPoleR.copy(pose.elbowPoleL).setX(-pose.elbowPoleL.x);
    pose.shoulderProtractL = lerp(0.03, -0.03, pull);
    pose.shoulderProtractR = pose.shoulderProtractL;
  }
  leverLegs(pose, legMode);
  if (spec.equip === 'rings') {
    hangRings(eq, pose, spec.isHold ? 0 : 1, width);
  } else {
    eq.pullupRig.visible = true;
    gripAxes(pose, 'pronated');
  }
  pose.spineMid = breathingSpine(pose, Math.sin(cycle01 * Math.PI * 2));
  // Only the deepest tuck rounds the back.
  if (legMode === 'tuck') pose.spineMid.addScaledVector(pose.torsoForward, -0.03);
  return { pose, phaseIndex, contraction01: spec.isHold ? 0.9 : pull, cycle01 };
}

/** Skin the cat (moving) and the German hang it passes through (hold). */
export function evaluateSkinTheCat(
  spec: PullMotionSpec,
  { phaseIndex, cycle01, eq }: ExerciseAnimContext,
): AnimationFrameOutput {
  // Hang, tuck through upside down, lower behind into the stretch, and the same way back.
  const turn = spec.isHold
    ? 336
    : keyframes(cycle01, [
        [0, 0],
        [0.24, 180],
        [0.42, 322],
        [0.54, 322],
        [0.74, 180],
        [0.94, 0],
      ]);
  const pose = rotatedBody(turn, v(0.25, BAR_Y, 0), -26 * Math.sin(degToRad(turn)));
  const tuck = spec.isHold
    ? 0
    : keyframes(cycle01, [
        [0, 0],
        [0.09, 1],
        [0.36, 1],
        [0.44, 0.35],
        [0.52, 0.35],
        [0.6, 1],
        [0.86, 1],
        [0.96, 0],
      ]);
  if (spec.isHold) {
    // Legs hang straight down whatever the trunk angle.
    aimLeg(pose, 'L', v(0.02, -1, 0.06), v(0.02, -1, -0.05), v(0, -0.85, 0.5));
    aimLeg(pose, 'R', v(-0.02, -1, 0.06), v(-0.02, -1, -0.05), v(0, -0.85, 0.5));
    pose.spineMid = breathingSpine(pose, Math.sin(cycle01 * Math.PI * 2));
  } else {
    setLegs(pose, lerp(0, 122, tuck), lerp(6, 132, tuck), -1, 0.85);
  }
  hangRings(eq, pose, 0, 0.25);
  return {
    pose,
    phaseIndex: spec.isHold ? phaseIndex : stage((cycle01 + 0.06) % 1, [0.3, 0.48, 0.6]),
    contraction01: spec.isHold ? 0.5 : tuck,
    cycle01,
  };
}

/** Strict ring muscle-up: support, reverse the turnover, false-grip hang, pull, turn over, press. */
export function evaluateRingMuscleUp({ cycle01, eq }: ExerciseAnimContext): AnimationFrameOutput {
  const ringY = 1.9;
  const at = (support: number, dip: number, high: number, hang: number) =>
    keyframes(cycle01, [
      [0, support],
      [0.1, dip],
      [0.2, high],
      [0.36, hang],
      [0.46, hang],
      [0.62, high],
      [0.72, dip],
      [0.86, support],
    ]);
  const lean = at(0.06, 0.5, -0.32, 0);
  const pose = uprightBody(
    0,
    ringY + at(0.518, 0.16, -0.06, -0.5) - SHOULDER_ABOVE_PELVIS * Math.cos(lean),
    at(0.02, 0.17, -0.2, -0.03) - SHOULDER_ABOVE_PELVIS * Math.sin(lean),
    lean,
  );
  const width = at(0.27, 0.3, 0.27, 0.23);
  pose.handL.set(width, ringY, at(0.02, 0.03, 0.02, 0));
  pose.handR.set(-width, ringY, pose.handL.z);
  // 0 = elbows in front and below the rings (pulling), 1 = elbows high behind (pressing).
  const over = at(1, 1, 0.45, 0);
  pose.elbowPoleL = mix(v(0.35, -0.55, 0.76), v(0.35, 0.3, -0.9), over);
  pose.elbowPoleL.x += 0.5 * Math.sin(over * Math.PI);
  pose.elbowPoleL.normalize();
  pose.elbowPoleR = pose.elbowPoleL.clone().setX(-pose.elbowPoleL.x);
  pose.shoulderLiftL = at(-0.03, 0, -0.01, 0.045);
  pose.shoulderLiftR = pose.shoulderLiftL;
  setLegs(pose, at(2, 14, 24, 8), 8, 1, 0.9);
  hangRings(eq, pose, at(1, 1, 0.9, 0.7), width);
  const hook = at(0, 0.3, 1, 1);
  if (hook > 0.01) hookWrists(pose, mix(v(0, -1, 0.05), v(0, 0.1, 0.99), hook));
  return {
    pose,
    phaseIndex: stage(cycle01, [0.36, 0.46, 0.86]),
    contraction01: at(0.5, 1, 1, 0.3),
    cycle01,
  };
}
