import * as THREE from 'three';
import { RIG_DIMS, type HandPosture, type RigPose } from '@/reboot/workout/studio3d/mannequin';
import type { AnimationFrameOutput } from '@/reboot/workout/studio3d/poseHelpers';

export type Vec3Tuple = readonly [number, number, number];

export type MotionKeyframe = {
  /** Normalized periodic cycle progress in [0, 1) */
  readonly t: number;
  readonly pelvis: Vec3Tuple;
  readonly spineMid: Vec3Tuple;
  readonly ribcage: Vec3Tuple;
  readonly head: Vec3Tuple;
  readonly torsoForward: Vec3Tuple;
  readonly torsoRight: Vec3Tuple;
  readonly pelvisForward: Vec3Tuple;
  readonly pelvisRight: Vec3Tuple;
  readonly headForward: Vec3Tuple;
  readonly handL: Vec3Tuple;
  readonly handR: Vec3Tuple;
  readonly footL: Vec3Tuple;
  readonly footR: Vec3Tuple;
  readonly elbowPoleL: Vec3Tuple;
  readonly elbowPoleR: Vec3Tuple;
  readonly kneePoleL: Vec3Tuple;
  readonly kneePoleR: Vec3Tuple;
  readonly footForwardL: Vec3Tuple;
  readonly footForwardR: Vec3Tuple;
  readonly handPostureL?: HandPosture;
  readonly handPostureR?: HandPosture;
  readonly handForwardL?: Vec3Tuple;
  readonly handForwardR?: Vec3Tuple;
  readonly handPalmNormalL?: Vec3Tuple;
  readonly handPalmNormalR?: Vec3Tuple;
  readonly shoulderLiftL?: number;
  readonly shoulderLiftR?: number;
  readonly shoulderProtractL?: number;
  readonly shoulderProtractR?: number;
  readonly phaseIndex?: 0 | 1 | 2 | 3;
  readonly contraction01?: number;
};

export type ReferenceMotionClip = {
  readonly id: string;
  /** Real-world motion capture or reference video provenance */
  readonly source: string;
  /** Verified commercial-safe license or derived kinematic status */
  readonly license: string;
  /** Offline Blender / pose-extraction retargeting pipeline description */
  readonly pipeline: string;
  /** Natural single-cycle duration in seconds */
  readonly durationSec: number;
  /** Optional treadmill belt travel (meters/cycle) synced to real stance-foot velocity */
  readonly beltTravelPerCycleM?: number;
  /** Periodic keyframes uniformly or monotonically distributed across [0, 1) */
  readonly frames: readonly MotionKeyframe[];
};

const MAX_ARM_REACH = RIG_DIMS.upperArm + RIG_DIMS.forearm - 0.008;

/**
 * Centripetal-safe periodic Catmull-Rom spline evaluation for a 3-tuple track.
 * Uses tension 0.5 (standard Catmull-Rom) with wrap-around indexing for seamless loops.
 */
function sampleCatmullRom(
  p0: Vec3Tuple,
  p1: Vec3Tuple,
  p2: Vec3Tuple,
  p3: Vec3Tuple,
  u: number,
): THREE.Vector3 {
  const u2 = u * u;
  const u3 = u2 * u;

  const evalAxis = (v0: number, v1: number, v2: number, v3: number) =>
    0.5 *
    (2 * v1 +
      (-v0 + v2) * u +
      (2 * v0 - 5 * v1 + 4 * v2 - v3) * u2 +
      (-v0 + 3 * v1 - 3 * v2 + v3) * u3);

  return new THREE.Vector3(
    evalAxis(p0[0], p1[0], p2[0], p3[0]),
    evalAxis(p0[1], p1[1], p2[1], p3[1]),
    evalAxis(p0[2], p1[2], p2[2], p3[2]),
  );
}

/**
 * Shortest-arc normalized blend for unit direction vectors.
 * Smoothly blends between adjacent frames without shrinking through zero on fast swings.
 */
function sampleUnitDirection(
  d1: Vec3Tuple,
  d2: Vec3Tuple,
  u: number,
  fallback: THREE.Vector3,
): THREE.Vector3 {
  const a = new THREE.Vector3(d1[0], d1[1], d1[2]);
  const b = new THREE.Vector3(d2[0], d2[1], d2[2]);
  if (a.lengthSq() < 1e-8) return fallback.clone();
  if (b.lengthSq() < 1e-8) return a.normalize();
  a.normalize();
  b.normalize();

  const dot = THREE.MathUtils.clamp(a.dot(b), -1, 1);
  if (dot > 0.9995) {
    return a.lerp(b, u).normalize();
  }
  const theta = Math.acos(dot);
  const sinT = Math.sin(theta);
  if (sinT < 1e-4) {
    const out = a.lerp(b, u);
    return out.lengthSq() > 1e-6 ? out.normalize() : fallback.clone();
  }
  const wA = Math.sin((1 - u) * theta) / sinT;
  const wB = Math.sin(u * theta) / sinT;
  return a.multiplyScalar(wA).addScaledVector(b, wB).normalize();
}

function findPeriodicBracket(
  frames: readonly MotionKeyframe[],
  cycle01: number,
): { i0: number; i1: number; i2: number; i3: number; u: number } {
  const n = frames.length;
  const t = ((cycle01 % 1) + 1) % 1;

  // Fast path for uniformly sampled clips (t[i] === i / n)
  const scaled = t * n;
  const approx = Math.floor(scaled) % n;
  const next = (approx + 1) % n;
  const tA = frames[approx].t;
  const tB = next === 0 ? 1.0 : frames[next].t;
  if (t >= tA - 1e-6 && t <= tB + 1e-6 && tB > tA + 1e-6) {
    const u = THREE.MathUtils.clamp((t - tA) / (tB - tA), 0, 1);
    return {
      i0: (approx - 1 + n) % n,
      i1: approx,
      i2: next,
      i3: (next + 1) % n,
      u,
    };
  }

  // General monotonic search fallback
  let idx = n - 1;
  for (let i = 0; i < n; i++) {
    const nextT = i + 1 < n ? frames[i + 1].t : 1.0;
    if (t >= frames[i].t && t < nextT) {
      idx = i;
      break;
    }
  }
  const i1 = idx;
  const i2 = (idx + 1) % n;
  const span = (i2 === 0 ? 1.0 : frames[i2].t) - frames[i1].t;
  const u = span > 1e-6 ? THREE.MathUtils.clamp((t - frames[i1].t) / span, 0, 1) : 0;
  return {
    i0: (i1 - 1 + n) % n,
    i1,
    i2,
    i3: (i2 + 1) % n,
    u,
  };
}

/**
 * Evaluates a retargeted ReferenceMotionClip at normalized cycle position `cycle01` in [0, 1),
 * emitting a strict right-handed, reach-safe `RigPose` for FormaRig.
 */
export function evaluateReferenceMotionClip(
  clip: ReferenceMotionClip,
  cycle01: number,
  fallbackPhaseIndex: 0 | 1 | 2 | 3 = 0,
): AnimationFrameOutput {
  const frames = clip.frames;
  const { i0, i1, i2, i3, u } = findPeriodicBracket(frames, cycle01);
  const f0 = frames[i0];
  const f1 = frames[i1];
  const f2 = frames[i2];
  const f3 = frames[i3];

  const pelvis = sampleCatmullRom(f0.pelvis, f1.pelvis, f2.pelvis, f3.pelvis, u);
  const spineMid = sampleCatmullRom(f0.spineMid, f1.spineMid, f2.spineMid, f3.spineMid, u);
  const ribcage = sampleCatmullRom(f0.ribcage, f1.ribcage, f2.ribcage, f3.ribcage, u);
  const head = sampleCatmullRom(f0.head, f1.head, f2.head, f3.head, u);
  const handL = sampleCatmullRom(f0.handL, f1.handL, f2.handL, f3.handL, u);
  const handR = sampleCatmullRom(f0.handR, f1.handR, f2.handR, f3.handR, u);
  const footL = sampleCatmullRom(f0.footL, f1.footL, f2.footL, f3.footL, u);
  const footR = sampleCatmullRom(f0.footR, f1.footR, f2.footR, f3.footR, u);

  // Enforce strict right-handed orthogonal thorax & pelvis bases so FormaRig never skews
  const lowerSpineDir = new THREE.Vector3().subVectors(spineMid, pelvis);
  if (lowerSpineDir.lengthSq() < 1e-6) lowerSpineDir.set(0, 1, 0);
  else lowerSpineDir.normalize();

  const upperSpineDir = new THREE.Vector3().subVectors(ribcage, spineMid);
  if (upperSpineDir.lengthSq() < 1e-6) upperSpineDir.copy(lowerSpineDir);
  else upperSpineDir.normalize();

  const rawTorsoFwd = sampleUnitDirection(
    f1.torsoForward,
    f2.torsoForward,
    u,
    new THREE.Vector3(0, 0, 1),
  );
  const rawTorsoRight = sampleUnitDirection(
    f1.torsoRight,
    f2.torsoRight,
    u,
    new THREE.Vector3(-1, 0, 0),
  );
  const torsoRight = new THREE.Vector3().crossVectors(rawTorsoFwd, upperSpineDir);
  if (torsoRight.lengthSq() < 1e-5) {
    torsoRight.copy(rawTorsoRight);
  } else {
    torsoRight.normalize();
    if (torsoRight.dot(rawTorsoRight) < 0) torsoRight.negate();
  }
  const torsoForward = new THREE.Vector3().crossVectors(upperSpineDir, torsoRight).normalize();

  const rawPelvisFwd = sampleUnitDirection(f1.pelvisForward, f2.pelvisForward, u, torsoForward);
  const rawPelvisRight = sampleUnitDirection(f1.pelvisRight, f2.pelvisRight, u, torsoRight);
  const pelvisRight = new THREE.Vector3().crossVectors(rawPelvisFwd, lowerSpineDir);
  if (pelvisRight.lengthSq() < 1e-5) {
    pelvisRight.copy(rawPelvisRight);
  } else {
    pelvisRight.normalize();
    if (pelvisRight.dot(rawPelvisRight) < 0) pelvisRight.negate();
  }
  const pelvisForward = new THREE.Vector3().crossVectors(lowerSpineDir, pelvisRight).normalize();

  const headForward = sampleUnitDirection(f1.headForward, f2.headForward, u, torsoForward);
  const elbowPoleL = sampleUnitDirection(
    f1.elbowPoleL,
    f2.elbowPoleL,
    u,
    new THREE.Vector3(0.4, 0, -0.9).normalize(),
  );
  const elbowPoleR = sampleUnitDirection(
    f1.elbowPoleR,
    f2.elbowPoleR,
    u,
    new THREE.Vector3(-0.4, 0, -0.9).normalize(),
  );
  const kneePoleL = sampleUnitDirection(f1.kneePoleL, f2.kneePoleL, u, pelvisForward);
  const kneePoleR = sampleUnitDirection(f1.kneePoleR, f2.kneePoleR, u, pelvisForward);
  const footForwardL = sampleUnitDirection(f1.footForwardL, f2.footForwardL, u, pelvisForward);
  const footForwardR = sampleUnitDirection(f1.footForwardR, f2.footForwardR, u, pelvisForward);

  // Subtle Catmull-Rom reach guard so arms stay strictly inside bone length
  const shoulderLiftL = THREE.MathUtils.lerp(f1.shoulderLiftL ?? 0, f2.shoulderLiftL ?? 0, u);
  const shoulderLiftR = THREE.MathUtils.lerp(f1.shoulderLiftR ?? 0, f2.shoulderLiftR ?? 0, u);
  const shoulderProtractL = THREE.MathUtils.lerp(
    f1.shoulderProtractL ?? 0,
    f2.shoulderProtractL ?? 0,
    u,
  );
  const shoulderProtractR = THREE.MathUtils.lerp(
    f1.shoulderProtractR ?? 0,
    f2.shoulderProtractR ?? 0,
    u,
  );

  const shL = ribcage
    .clone()
    .addScaledVector(upperSpineDir, -0.022 + shoulderLiftL)
    .addScaledVector(torsoRight, -RIG_DIMS.shoulderHalfWidth)
    .addScaledVector(torsoForward, shoulderProtractL);
  const shR = ribcage
    .clone()
    .addScaledVector(upperSpineDir, -0.022 + shoulderLiftR)
    .addScaledVector(torsoRight, RIG_DIMS.shoulderHalfWidth)
    .addScaledVector(torsoForward, shoulderProtractR);

  const clampArm = (sh: THREE.Vector3, hand: THREE.Vector3) => {
    const d = hand.distanceTo(sh);
    if (d > MAX_ARM_REACH && d > 1e-5) {
      hand
        .sub(sh)
        .multiplyScalar(MAX_ARM_REACH / d)
        .add(sh);
    }
  };
  clampArm(shL, handL);
  clampArm(shR, handR);

  const nearest = u < 0.5 ? f1 : f2;
  const pose: RigPose = {
    pelvis,
    spineMid,
    ribcage,
    head,
    torsoForward,
    torsoRight,
    pelvisForward,
    pelvisRight,
    headForward,
    handL,
    handR,
    footL,
    footR,
    elbowPoleL,
    elbowPoleR,
    kneePoleL,
    kneePoleR,
    footForwardL,
    footForwardR,
    handPostureL: nearest.handPostureL ?? 'neutral',
    handPostureR: nearest.handPostureR ?? 'neutral',
    shoulderLiftL: shoulderLiftL || undefined,
    shoulderLiftR: shoulderLiftR || undefined,
    shoulderProtractL: shoulderProtractL || undefined,
    shoulderProtractR: shoulderProtractR || undefined,
  };

  if (f1.handForwardL && f2.handForwardL) {
    pose.handForwardL = sampleUnitDirection(
      f1.handForwardL,
      f2.handForwardL,
      u,
      new THREE.Vector3(0, 0, 1),
    );
  } else if (nearest.handForwardL) {
    pose.handForwardL = new THREE.Vector3(...nearest.handForwardL).normalize();
  }
  if (f1.handForwardR && f2.handForwardR) {
    pose.handForwardR = sampleUnitDirection(
      f1.handForwardR,
      f2.handForwardR,
      u,
      new THREE.Vector3(0, 0, 1),
    );
  } else if (nearest.handForwardR) {
    pose.handForwardR = new THREE.Vector3(...nearest.handForwardR).normalize();
  }

  if (f1.handPalmNormalL && f2.handPalmNormalL) {
    pose.handPalmNormalL = sampleUnitDirection(
      f1.handPalmNormalL,
      f2.handPalmNormalL,
      u,
      new THREE.Vector3(0, 1, 0),
    );
  } else if (nearest.handPalmNormalL) {
    pose.handPalmNormalL = new THREE.Vector3(...nearest.handPalmNormalL).normalize();
  }
  if (f1.handPalmNormalR && f2.handPalmNormalR) {
    pose.handPalmNormalR = sampleUnitDirection(
      f1.handPalmNormalR,
      f2.handPalmNormalR,
      u,
      new THREE.Vector3(0, 1, 0),
    );
  } else if (nearest.handPalmNormalR) {
    pose.handPalmNormalR = new THREE.Vector3(...nearest.handPalmNormalR).normalize();
  }

  const c1 = f1.contraction01 ?? 0.65;
  const c2 = f2.contraction01 ?? 0.65;
  const phaseIndex = nearest.phaseIndex ?? fallbackPhaseIndex;

  return {
    pose,
    phaseIndex,
    contraction01: THREE.MathUtils.lerp(c1, c2, u),
    cycle01: ((cycle01 % 1) + 1) % 1,
  };
}
