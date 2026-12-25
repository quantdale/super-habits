import * as THREE from 'three';
import { at, perpendicular, unit, vec } from '@/reboot/workout/studio3d/rigMath';
import {
  FOOT_DIMS,
  RIG_DIMS,
  type RigPose,
  type Side,
  type SolvedLimbs,
  type SolvedRig,
} from '@/reboot/workout/studio3d/rigTypes';

/**
 * Turns an exercise pose into a complete skeleton: every joint and the way every part faces.
 * It knows nothing about how the figure looks, so all mannequin models move identically.
 */

const UP: THREE.Vector3 = vec(0, 1, 0);
const MAX_ARM_REACH = RIG_DIMS.upperArm + RIG_DIMS.forearm - 0.005;
/** How far a shoulder blade slides toward a hand that is just out of reach. */
const MAX_SHOULDER_SLIDE = 0.045;
const MAX_LEG_REACH = RIG_DIMS.thigh + RIG_DIMS.shin - 0.005;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function clampReach(root: THREE.Vector3, target: THREE.Vector3, maxReach: number): THREE.Vector3 {
  const offset = vec().subVectors(target, root);
  return offset.clampLength(0, maxReach).add(root);
}

/**
 * Two-bone IK: returns the elbow or knee for a limb running `root` → `target`, bending
 * toward `poleHint`. Bone lengths are always respected.
 */
export function solveTwoBoneIK(
  root: THREE.Vector3,
  target: THREE.Vector3,
  L1: number,
  L2: number,
  poleHint: THREE.Vector3,
  out = new THREE.Vector3(),
): THREE.Vector3 {
  const axis = vec().subVectors(target, root);
  const d = THREE.MathUtils.clamp(axis.length(), Math.abs(L1 - L2) + 0.015, L1 + L2 - 0.006);
  const dir = unit(axis, vec(0, -1, 0));
  const along = (L1 * L1 + d * d - L2 * L2) / (2 * d);
  const outward = Math.sqrt(Math.max(0, L1 * L1 - along * along));
  const pole = perpendicular(dir, poleHint);
  return out.copy(root).addScaledVector(dir, along).addScaledVector(pole, outward);
}

/**
 * Which way the front of a limb faces. Follows the real bend once the limb is clearly bent and
 * the pole hint while it is nearly straight, so limbs never spin as they straighten.
 * `crease` is +1 when the front is inside the bend (biceps) and -1 when outside it (quads).
 */
function limbFront(
  root: THREE.Vector3,
  mid: THREE.Vector3,
  end: THREE.Vector3,
  pole: THREE.Vector3,
  crease: 1 | -1,
  fallback: THREE.Vector3,
): THREE.Vector3 {
  const chord = unit(vec().subVectors(end, root), vec(0, -1, 0));
  const hint = perpendicular(chord, pole.clone().multiplyScalar(-crease), fallback);
  const bend = vec()
    .subVectors(root, mid)
    .normalize()
    .add(vec().subVectors(end, mid).normalize())
    .multiplyScalar(crease);
  const amount = bend.length();
  if (amount <= 0.05) return hint;
  return unit(hint.lerp(bend.divideScalar(amount), smoothstep(0.05, 0.33, amount)), bend);
}

// ---------------------------------------------------------------------------
// Trunk and arms
// ---------------------------------------------------------------------------

const clampLift = (lift = 0) => THREE.MathUtils.clamp(lift, -0.035, 0.055);

/** Axes of the chest and hips. Shoulders and hips keep full width whatever was authored. */
function solveTrunk(pose: RigPose) {
  const spineMid = pose.spineMid ?? vec().lerpVectors(pose.pelvis, pose.ribcage, 0.5);
  const spineUp = unit(vec().subVectors(pose.ribcage, pose.pelvis), UP);
  const upperUp = unit(vec().subVectors(pose.ribcage, spineMid), spineUp);
  const lowerUp = unit(vec().subVectors(spineMid, pose.pelvis), spineUp);
  const torsoRight = unit(pose.torsoRight, vec(-1, 0, 0));
  const pelvisRight = unit(pose.pelvisRight ?? torsoRight, torsoRight);

  // The right vector only decides the facing when "forward" runs along the spine.
  const facing = (forward: THREE.Vector3, up: THREE.Vector3, right: THREE.Vector3) =>
    Math.abs(forward.dot(up)) > 0.92
      ? perpendicular(up, vec().crossVectors(right, up))
      : perpendicular(up, forward);
  const across = (front: THREE.Vector3, up: THREE.Vector3, right: THREE.Vector3) => {
    const out = vec().crossVectors(front, up);
    return out.dot(right) < 0 ? out.negate() : out;
  };
  const torsoFront = facing(unit(pose.torsoForward, vec(0, 0, 1)), upperUp, torsoRight);
  const pelvisFront = facing(
    unit(pose.pelvisForward ?? pose.torsoForward, torsoFront),
    lowerUp,
    pelvisRight,
  );
  return {
    spineMid,
    spineUp,
    upperUp,
    lowerUp,
    torsoFront,
    pelvisFront,
    shoulderAxis: across(torsoFront, upperUp, torsoRight),
    hipAxis: across(pelvisFront, lowerUp, pelvisRight),
  };
}

/** Hip joint of one leg. */
export function solveHip(pose: RigPose, side: Side, trunk = solveTrunk(pose)): THREE.Vector3 {
  return at(pose.pelvis, trunk.hipAxis, (side === 'L' ? -1 : 1) * RIG_DIMS.hipHalfWidth);
}

/** Where the arm ends up for a pose. Animations use this to put weights in the real hand. */
export function solveArm(pose: RigPose, side: Side, trunk = solveTrunk(pose)) {
  const left = side === 'L';
  const lift = clampLift(left ? pose.shoulderLiftL : pose.shoulderLiftR);
  const reachForward = THREE.MathUtils.clamp(
    (left ? pose.shoulderProtractL : pose.shoulderProtractR) ?? 0,
    -0.035,
    0.045,
  );
  const target = left ? pose.handL : pose.handR;
  const pole = left ? pose.elbowPoleL : pose.elbowPoleR;
  const shoulder = pose.ribcage
    .clone()
    .addScaledVector(trunk.upperUp, lift - RIG_DIMS.shoulderDrop)
    .addScaledVector(trunk.shoulderAxis, (left ? -1 : 1) * RIG_DIMS.shoulderHalfWidth)
    .addScaledVector(trunk.torsoFront, reachForward);
  const toHand = vec().subVectors(target, shoulder);
  const missing = toHand.length() - MAX_ARM_REACH;
  if (missing > 0) shoulder.add(toHand.setLength(Math.min(missing, MAX_SHOULDER_SLIDE)));
  const hand = clampReach(shoulder, target, MAX_ARM_REACH);
  const elbow = solveTwoBoneIK(shoulder, hand, RIG_DIMS.upperArm, RIG_DIMS.forearm, pole);
  const forearmDir = unit(vec().subVectors(hand, elbow), vec(0, -1, 0));
  const knuckles = left ? pose.knucklesL : pose.knucklesR;
  const handDir = knuckles ? unit(knuckles, forearmDir) : forearmDir;
  if (knuckles) {
    hand
      .addScaledVector(forearmDir, -RIG_DIMS.wristToGrip)
      .addScaledVector(handDir, RIG_DIMS.wristToGrip);
  }
  return { shoulder, elbow, hand, pole, forearmDir, handDir };
}

// ---------------------------------------------------------------------------
// Feet
// ---------------------------------------------------------------------------

/** Keeps the ankle within a believable range: toes never fold onto the shin or point past it. */
function clampAnklePitch(
  toe: THREE.Vector3,
  shinUp: THREE.Vector3,
  shinFront: THREE.Vector3,
): THREE.Vector3 {
  const pitch = toe.dot(shinUp);
  const limited = THREE.MathUtils.clamp(pitch, -0.94, 0.65);
  if (limited === pitch) return toe;
  return perpendicular(shinUp, toe, shinFront)
    .multiplyScalar(Math.sqrt(1 - limited * limited))
    .addScaledVector(shinUp, limited)
    .normalize();
}

/** Top-of-foot direction, settling flat when the foot rests on the floor under an upright shin. */
function instepUp(
  sole: THREE.Vector3,
  toe: THREE.Vector3,
  shinUp: THREE.Vector3,
  shinFront: THREE.Vector3,
): THREE.Vector3 {
  const up = perpendicular(toe, shinUp, shinFront);
  const flat =
    smoothstep(0.095, 0.025, sole.y) *
    smoothstep(0.35, 0.12, Math.abs(toe.y)) *
    smoothstep(0.25, 0.55, shinUp.y);
  return flat > 0 ? perpendicular(toe, up.lerp(UP, flat)) : up;
}

/** Height of the lowest shoe corner. */
function lowestShoePoint(sole: THREE.Vector3, toe: THREE.Vector3, up: THREE.Vector3): number {
  const side = vec().crossVectors(up, toe);
  return (
    sole.y +
    Math.min(toe.y * FOOT_DIMS.toe, -toe.y * FOOT_DIMS.heel) +
    Math.min(0, up.y * FOOT_DIMS.height) -
    Math.abs(side.y) * FOOT_DIMS.halfWidth
  );
}

// ---------------------------------------------------------------------------
// Whole body
// ---------------------------------------------------------------------------

export function solveRig(pose: RigPose): SolvedRig {
  const trunk = solveTrunk(pose);
  const { spineMid, spineUp, upperUp, lowerUp, torsoFront, pelvisFront } = trunk;

  const neckUp = unit(vec().subVectors(pose.head, at(pose.ribcage, upperUp, 0.04)), upperUp);
  const gaze = pose.headForward ?? torsoFront;
  const headUp = perpendicular(unit(gaze, torsoFront), neckUp);
  const floorToe = unit(vec(pelvisFront.x, 0, pelvisFront.z), vec(0, 0, 1));

  const solveSide = (side: Side): SolvedLimbs => {
    const left = side === 'L';

    // --- Arm ---
    const arm = solveArm(pose, side, trunk);
    const { shoulder, elbow, hand, pole, forearmDir } = arm;
    const armFront = limbFront(shoulder, elbow, hand, pole, 1, torsoFront);

    const palmNormal = left ? pose.handPalmNormalL : pose.handPalmNormalR;
    const handFlat =
      (left ? pose.handPostureL : pose.handPostureR) === 'flat' &&
      (palmNormal !== undefined || forearmDir.y < -0.35 || hand.y <= 0.14);
    let { handDir } = arm;
    let handFront: THREE.Vector3;
    if (handFlat) {
      handFront = unit(palmNormal ?? UP, UP);
      const alongForearm = Math.abs(forearmDir.dot(handFront)) < 0.45;
      handDir = perpendicular(
        handFront,
        (left ? pose.handForwardL : pose.handForwardR) ?? (alongForearm ? forearmDir : spineUp),
        torsoFront,
      );
    } else {
      const gripAxis = left ? pose.handGripAxisL : pose.handGripAxisR;
      handFront = unit(gripAxis ? vec().crossVectors(gripAxis, handDir) : armFront, armFront);
    }

    // --- Leg ---
    const kneePole = left ? pose.kneePoleL : pose.kneePoleR;
    const toeOverride = left ? pose.footForwardL : pose.footForwardR;
    const hip = solveHip(pose, side, trunk);
    const sole = (left ? pose.footL : pose.footR).clone();
    const onFloor = sole.y >= -0.01;
    const solveKnee = (foot: THREE.Vector3) =>
      solveTwoBoneIK(hip, foot, RIG_DIMS.thigh, RIG_DIMS.shin, kneePole);

    let knee = solveKnee(sole);
    let shinUp = unit(vec().subVectors(knee, sole), UP);
    let shinFront = perpendicular(shinUp, kneePole, floorToe);
    let toeDir: THREE.Vector3;
    if (toeOverride && toeOverride.lengthSq() > 1e-6) {
      toeDir = toeOverride.clone().normalize();
    } else {
      const grounded = smoothstep(0.16, 0.025, sole.y) * smoothstep(0.35, 0.58, shinUp.y);
      toeDir = unit(shinFront.clone().lerp(floorToe, grounded), shinFront);
    }
    toeDir = clampAnklePitch(toeDir, shinUp, shinFront);
    let instep = instepUp(sole, toeDir, shinUp, shinFront);

    // Settle: raise the foot clear of the floor, then re-solve the knee from the real ankle.
    let ankle = vec();
    for (let pass = 0; pass < 3; pass++) {
      const sink = onFloor ? 0.003 - lowestShoePoint(sole, toeDir, instep) : 0;
      if (sink > 0) sole.y += sink;
      ankle = clampReach(hip, at(sole, instep, RIG_DIMS.ankleHeight), MAX_LEG_REACH);
      knee = solveKnee(ankle);
      shinUp = unit(vec().subVectors(knee, ankle), UP);
      shinFront = perpendicular(shinUp, kneePole, floorToe);
      toeDir = clampAnklePitch(toeDir, shinUp, shinFront);
      instep = instepUp(sole, toeDir, shinUp, shinFront);
      sole.copy(at(ankle, instep, -RIG_DIMS.ankleHeight));
    }

    const legFront = limbFront(hip, knee, ankle, kneePole, -1, pelvisFront);

    return {
      shoulder,
      elbow,
      hand,
      hip,
      knee,
      ankle,
      sole,
      armFront,
      forearmDir,
      handFlat,
      handDir,
      handFront,
      legFront,
      toeDir,
      instep,
    };
  };

  return {
    pelvis: pose.pelvis,
    spineMid,
    ribcage: pose.ribcage,
    head: pose.head,
    lowerUp,
    upperUp,
    pelvisFront,
    torsoFront,
    headUp,
    gaze,
    shoulderLift: (clampLift(pose.shoulderLiftL) + clampLift(pose.shoulderLiftR)) / 2,
    L: solveSide('L'),
    R: solveSide('R'),
  };
}
