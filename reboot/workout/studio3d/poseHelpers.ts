import * as THREE from 'three';
import { RIG_DIMS, solveTwoBoneIK, type RigPose } from '@/reboot/workout/studio3d/mannequin';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import type {
  CableCrossoverStation,
  SeatedMachineStation,
  SkiErgStation,
} from '@/reboot/workout/studio3d/equipmentMachines';
import type {
  BattleRopesProp,
  GymRingsProp,
  LandmineProp,
  ResistanceBandProp,
} from '@/reboot/workout/studio3d/equipmentProps';

export type AnimationFrameOutput = {
  pose: RigPose;
  /** 0..3 index matching ExerciseDemoEntry.phaseLabels */
  phaseIndex: 0 | 1 | 2 | 3;
  /** 0..1 contraction intensity for muscle glow pulse */
  contraction01: number;
  /** 0..1 rep cycle progress */
  cycle01: number;
};

export type ExerciseAnimContext = {
  cycle01: number;
  depth: number;
  phaseIndex: 0 | 1 | 2 | 3;
  sine: number;
  eq: EquipmentSet;
};

export type ExerciseEvaluator = (ctx: ExerciseAnimContext) => AnimationFrameOutput;

export function easeInOut(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Athletic rep curve with realistic eccentric / bottom pause / concentric / lockout timing.
 */
export function athleticRepCurve(cycle01: number): { depth: number; phaseIndex: 0 | 1 | 2 | 3 } {
  const t = ((cycle01 % 1) + 1) % 1;
  if (t < 0.38) {
    return { depth: easeInOut(t / 0.38), phaseIndex: 0 };
  }
  if (t < 0.5) {
    return { depth: 1, phaseIndex: 1 };
  }
  if (t < 0.84) {
    return { depth: 1 - easeInOut((t - 0.5) / 0.34), phaseIndex: 2 };
  }
  return { depth: 0, phaseIndex: 3 };
}

const _up = new THREE.Vector3(0, 1, 0);
const _xAxis = new THREE.Vector3(1, 0, 0);
const _zAxis = new THREE.Vector3(0, 0, 1);

export function positionBarBetween(obj: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) {
  obj.position.lerpVectors(a, b, 0.5);
  const dir = new THREE.Vector3().subVectors(b, a);
  if (dir.lengthSq() < 1e-5) return;
  dir.normalize();
  obj.quaternion.setFromUnitVectors(_xAxis, dir);
}

export function positionSegmentBetween(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  if (len > 1e-4) {
    mesh.visible = true;
    mesh.position.lerpVectors(a, b, 0.5);
    mesh.scale.set(1, len, 1);
    mesh.quaternion.setFromUnitVectors(_up, dir.divideScalar(len));
  } else {
    mesh.visible = false;
  }
}

export function toTowerLocal(eq: EquipmentSet, worldPt: THREE.Vector3): THREE.Vector3 {
  eq.cableTower.updateMatrixWorld(true);
  return eq.cableTower.worldToLocal(worldPt.clone());
}

export function positionCableStrands(strands: THREE.Mesh[], pts: THREE.Vector3[]) {
  for (let i = 0; i < strands.length; i++) {
    const seg = strands[i];
    if (i + 1 < pts.length) {
      positionSegmentBetween(seg, pts[i], pts[i + 1]);
    } else {
      seg.visible = false;
    }
  }
}

/**
 * Positions the commercial single-arm cable D-handle cleanly inside `handLocal` (in cableTower local space),
 * aims its chrome stirrup directly toward `pulleyLocal`, and connects the cable strand to the carabiner ring.
 */
export function positionCableDHandle(
  eq: EquipmentSet,
  pulleyLocal: THREE.Vector3,
  handLocal: THREE.Vector3,
) {
  eq.cableDHandle.visible = true;
  eq.cableDHandle.position.copy(handLocal);
  const toPulley = new THREE.Vector3().subVectors(pulleyLocal, handLocal);
  const len = toPulley.length();
  if (len > 1e-4) {
    toPulley.divideScalar(len);
    const zAxis = toPulley;
    const upRef = Math.abs(zAxis.y) > 0.92 ? _xAxis : _up;
    const xAxis = new THREE.Vector3().crossVectors(upRef, zAxis).normalize();
    const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();
    eq.cableDHandle.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis),
    );
    const ringPt = handLocal.clone().addScaledVector(zAxis, Math.min(0.105, len * 0.5));
    positionCableStrands(eq.cableStrands, [pulleyLocal, ringPt]);
  } else {
    positionCableStrands(eq.cableStrands, [pulleyLocal, handLocal]);
  }
}

export function positionCableRope(
  eq: EquipmentSet,
  swivelPos: THREE.Vector3,
  handL: THREE.Vector3,
  handR: THREE.Vector3,
) {
  eq.cableRope.visible = true;
  eq.cableRope.position.copy(swivelPos);

  const placeSide = (strand: THREE.Mesh, stopper: THREE.Mesh, hand: THREE.Vector3) => {
    const dir = new THREE.Vector3().subVectors(hand, swivelPos);
    const len = dir.length();
    if (len < 1e-4) return;
    const unit = dir.clone().divideScalar(len);
    const totalLen = len + 0.05;
    strand.visible = true;
    strand.position.copy(swivelPos).addScaledVector(unit, totalLen * 0.5);
    strand.scale.set(1, totalLen, 1);
    strand.quaternion.setFromUnitVectors(_up, unit);

    stopper.visible = true;
    stopper.position.copy(swivelPos).addScaledVector(unit, totalLen + 0.015);
    stopper.quaternion.setFromUnitVectors(_up, unit);
  };

  placeSide(eq.cableRopeLeft, eq.cableRopeStopL, handL);
  placeSide(eq.cableRopeRight, eq.cableRopeStopR, handR);
}

export function positionCrossoverCables(
  cross: CableCrossoverStation,
  pulleyY: number,
  handL: THREE.Vector3,
  handR: THREE.Vector3,
) {
  cross.pulleyL.position.y = pulleyY;
  cross.pulleyR.position.y = pulleyY;
  cross.handleL.position.copy(handL);
  cross.handleR.position.copy(handR);

  const pL = cross.pulleyL.position;
  const pR = cross.pulleyR.position;
  positionSegmentBetween(cross.strandL, pL, handL);
  positionSegmentBetween(cross.strandR, pR, handR);
  // Strands use station-local points, but Object3D.lookAt expects a world target.
  cross.handleL.lookAt(cross.pulleyL.getWorldPosition(new THREE.Vector3()));
  cross.handleR.lookAt(cross.pulleyR.getWorldPosition(new THREE.Vector3()));
}

export function positionSeatedMachineArms(
  mach: SeatedMachineStation,
  handL: THREE.Vector3,
  handR: THREE.Vector3,
  mode: 'chest_press' | 'shoulder_press' | 'row' = 'chest_press',
) {
  mach.armL.position.copy(handL);
  mach.armR.position.copy(handR);
  const isRow = mode === 'row';
  mach.rowBoom.visible = isRow;
  const camL = isRow ? new THREE.Vector3(0.44, 1.7, 0.5) : new THREE.Vector3(0.48, 1.72, -0.04);
  const camR = isRow ? new THREE.Vector3(-0.44, 1.7, 0.5) : new THREE.Vector3(-0.48, 1.72, -0.04);
  const endL = new THREE.Vector3(handL.x + 0.138, handL.y, handL.z);
  const endR = new THREE.Vector3(handR.x - 0.138, handR.y, handR.z);
  positionSegmentBetween(mach.strutL, camL, endL);
  positionSegmentBetween(mach.strutR, camR, endR);
}

/**
 * Sets mirror-safe world grip axes from desired THUMB directions for Left and Right hands.
 * In `buildArticulatedHand`, Left thumb lies along local -X and Right thumb along local +X.
 * Clears conflicting `handRoll` on any updated side to prevent double-flipping.
 */
export function applyThumbGrip(
  pose: RigPose,
  thumbDirL?: THREE.Vector3,
  thumbDirR?: THREE.Vector3,
) {
  if (thumbDirL && thumbDirL.lengthSq() > 1e-6) {
    pose.handGripAxisL = thumbDirL.clone().normalize().negate();
    pose.handRollL = undefined;
  }
  if (thumbDirR && thumbDirR.lengthSq() > 1e-6) {
    pose.handGripAxisR = thumbDirR.clone().normalize();
    pose.handRollR = undefined;
  }
}

/**
 * Sets pronated (thumbs inward) or supinated (thumbs outward) grip along a horizontal bar axis
 * (defaulting to +X = Right->Left for figures facing +Z).
 */
export function applyBarGrip(
  pose: RigPose,
  mode: 'pronated' | 'supinated',
  barAxis: THREE.Vector3 = _xAxis,
) {
  const axis = barAxis.clone().normalize();
  if (mode === 'supinated') axis.negate();
  pose.handGripAxisL = axis.clone();
  pose.handGripAxisR = axis.clone();
  pose.handRollL = undefined;
  pose.handRollR = undefined;
}

/**
 * Aligns a single hand's closed grip cleanly around an equipment handle shaft (local +X by default)
 * using `thumbHint` to pick the anatomically correct thumb direction along that shaft.
 */
export function alignHandToObjectAxis(
  pose: RigPose,
  side: 'L' | 'R',
  obj: THREE.Object3D,
  thumbHint: THREE.Vector3,
  localAxis: THREE.Vector3 = _xAxis,
) {
  const worldAxis = localAxis.clone().applyQuaternion(obj.quaternion).normalize();
  if (worldAxis.dot(thumbHint) < 0) {
    worldAxis.negate();
  }
  if (side === 'L') {
    pose.handGripAxisL = worldAxis.negate();
    pose.handRollL = undefined;
  } else {
    pose.handGripAxisR = worldAxis;
    pose.handRollR = undefined;
  }
}

/**
 * Aligns both hands cleanly around a pair of dumbbells (each shaft runs along local +X)
 * using explicit thumb hints (e.g. inward for presses, forward/+Z for neutral rows/lunges/raises).
 */
export function alignHandsToDumbbells(
  pose: RigPose,
  dbL: THREE.Object3D,
  dbR: THREE.Object3D,
  thumbHintL: THREE.Vector3,
  thumbHintR: THREE.Vector3,
) {
  alignHandToObjectAxis(pose, 'L', dbL, thumbHintL);
  alignHandToObjectAxis(pose, 'R', dbR, thumbHintR);
}

/**
 * Solves the exact forearm direction from `pose` IK and aligns BOTH the dumbbell shaft (`local +X`)
 * AND the hand grip axis strictly perpendicular to the forearm along `desiredThumbDir`.
 * Guarantees |thumb · shaft| = 1.00, 0mm hand detachment, and zero dumbbell-forearm penetration.
 */
export function syncDumbbellToGrip(
  pose: RigPose,
  side: 'L' | 'R',
  db: THREE.Object3D,
  desiredThumbDir: THREE.Vector3,
) {
  const spineMid = pose.spineMid
    ? pose.spineMid.clone()
    : new THREE.Vector3().lerpVectors(pose.pelvis, pose.ribcage, 0.5);
  const upperSpine = new THREE.Vector3().subVectors(pose.ribcage, spineMid);
  if (upperSpine.lengthSq() < 1e-6) upperSpine.set(0, 1, 0);
  else upperSpine.normalize();

  const torsoFwd = pose.torsoForward.clone();
  if (torsoFwd.lengthSq() < 1e-6) torsoFwd.set(0, 0, 1);
  else torsoFwd.normalize();

  const rawRight = pose.torsoRight.clone();
  if (rawRight.lengthSq() < 1e-6) rawRight.set(-1, 0, 0);
  else rawRight.normalize();

  const orthoRight = new THREE.Vector3().crossVectors(torsoFwd, upperSpine);
  if (orthoRight.lengthSq() < 1e-5) {
    orthoRight.copy(rawRight);
  } else {
    orthoRight.normalize();
    if (orthoRight.dot(rawRight) < 0) orthoRight.negate();
  }

  const lift = THREE.MathUtils.clamp(
    (side === 'L' ? pose.shoulderLiftL : pose.shoulderLiftR) ?? 0,
    -0.035,
    0.055,
  );
  const prot = THREE.MathUtils.clamp(
    (side === 'L' ? pose.shoulderProtractL : pose.shoulderProtractR) ?? 0,
    -0.035,
    0.045,
  );
  const sign = side === 'L' ? -1 : 1;
  const shoulder = pose.ribcage
    .clone()
    .addScaledVector(upperSpine, -0.022 + lift)
    .addScaledVector(orthoRight, sign * RIG_DIMS.shoulderHalfWidth)
    .addScaledVector(torsoFwd, prot);

  const rawHand = side === 'L' ? pose.handL : pose.handR;
  const maxReach = RIG_DIMS.upperArm + RIG_DIMS.forearm - 0.005;
  const hand = clampReach(shoulder, rawHand, maxReach);
  const elbowPole = side === 'L' ? pose.elbowPoleL : pose.elbowPoleR;
  const elbow = solveTwoBoneIK(shoulder, hand, RIG_DIMS.upperArm, RIG_DIMS.forearm, elbowPole);

  const forearmDir = new THREE.Vector3().subVectors(hand, elbow);
  if (forearmDir.lengthSq() < 1e-6) forearmDir.set(0, -1, 0);
  else forearmDir.normalize();

  // Project desiredThumbDir strictly perpendicular to forearmDir so hand & shaft match 100%
  const thumb = desiredThumbDir
    .clone()
    .addScaledVector(forearmDir, -desiredThumbDir.dot(forearmDir));
  if (thumb.lengthSq() < 1e-4) {
    thumb.copy(orthoRight).addScaledVector(forearmDir, -orthoRight.dot(forearmDir));
    if (thumb.lengthSq() < 1e-4) {
      thumb.set(0, 0, 1).addScaledVector(forearmDir, -forearmDir.z);
      if (thumb.lengthSq() < 1e-4) thumb.set(1, 0, 0);
    }
  }
  thumb.normalize();

  const localZ = new THREE.Vector3().crossVectors(thumb, forearmDir).normalize();
  const localY = new THREE.Vector3().crossVectors(localZ, thumb).normalize();
  const mat = new THREE.Matrix4().makeBasis(thumb, localY, localZ);
  db.position.copy(hand);
  db.quaternion.setFromRotationMatrix(mat);

  if (side === 'L') {
    pose.handGripAxisL = thumb.clone().negate();
    pose.handRollL = undefined;
  } else {
    pose.handGripAxisR = thumb.clone();
    pose.handRollR = undefined;
  }
}

/**
 * Convenience wrapper syncing both left and right dumbbells cleanly to their exact forearm-perpendicular grips.
 */
export function syncDualDumbbellsToGrip(
  pose: RigPose,
  dbL: THREE.Object3D,
  dbR: THREE.Object3D,
  desiredThumbL: THREE.Vector3,
  desiredThumbR: THREE.Vector3,
) {
  syncDumbbellToGrip(pose, 'L', dbL, desiredThumbL);
  syncDumbbellToGrip(pose, 'R', dbR, desiredThumbR);
}

export function positionSkiErgCables(
  ski: SkiErgStation,
  handL: THREE.Vector3,
  handR: THREE.Vector3,
) {
  const topL = new THREE.Vector3(0.2, 2.04, 0.7);
  const topR = new THREE.Vector3(-0.2, 2.04, 0.7);
  ski.handleL.position.copy(handL);
  ski.handleR.position.copy(handR);
  positionSegmentBetween(ski.strandL, topL, handL);
  positionSegmentBetween(ski.strandR, topR, handR);
}

export function positionLandmineTo(landmine: LandmineProp, tipTarget: THREE.Vector3) {
  const dir = new THREE.Vector3().subVectors(tipTarget, landmine.basePos);
  const len = dir.length();
  if (len < 1e-4) return;
  dir.normalize();
  // Keep pivot sleeve strictly anchored in the floor swivel socket (zero pivot detachment or floor clipping!)
  landmine.bar.position.copy(landmine.basePos);
  landmine.bar.quaternion.setFromUnitVectors(_zAxis, dir);
}

export function positionRingsAt(
  rings: GymRingsProp,
  gripL: THREE.Vector3,
  gripR: THREE.Vector3,
  yawL = 0,
  yawR = 0,
) {
  rings.ringL.position.copy(gripL);
  rings.ringL.rotation.set(0, yawL, 0);
  rings.ringR.position.copy(gripR);
  rings.ringR.rotation.set(0, yawR, 0);

  const topL = new THREE.Vector3(gripL.x, 2.34, 0);
  const topR = new THREE.Vector3(gripR.x, 2.34, 0);
  const attachL = new THREE.Vector3(gripL.x, gripL.y + 0.21, gripL.z);
  const attachR = new THREE.Vector3(gripR.x, gripR.y + 0.21, gripR.z);
  positionSegmentBetween(rings.strapL, topL, attachL);
  positionSegmentBetween(rings.strapR, topR, attachR);
}

export function positionBandBetween(band: ResistanceBandProp, pts: THREE.Vector3[]) {
  for (let i = 0; i < band.segments.length; i++) {
    const seg = band.segments[i];
    if (i + 1 < pts.length) {
      positionSegmentBetween(seg, pts[i], pts[i + 1]);
    } else {
      seg.visible = false;
    }
  }
}

export function positionBattleRopes(
  ropes: BattleRopesProp,
  handL: THREE.Vector3,
  handR: THREE.Vector3,
  phaseRad: number,
) {
  const anchor = new THREE.Vector3(0, 0.14, 1.48);
  const buildWave = (segs: THREE.Mesh[], start: THREE.Vector3, offsetRad: number) => {
    const n = segs.length;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const x = THREE.MathUtils.lerp(start.x, anchor.x + (start.x > 0 ? 0.04 : -0.04), u);
      const z = THREE.MathUtils.lerp(start.z, anchor.z, u);
      const baseY = THREE.MathUtils.lerp(start.y, anchor.y, u);
      const envelope = Math.sin(u * Math.PI);
      const wave = Math.sin(u * Math.PI * 3.2 - phaseRad + offsetRad) * 0.22 * envelope;
      pts.push(new THREE.Vector3(x, Math.max(0.03, baseY + wave), z));
    }
    for (let i = 0; i < n; i++) {
      positionSegmentBetween(segs[i], pts[i], pts[i + 1]);
    }
  };
  buildWave(ropes.ropeL, handL, 0);
  buildWave(ropes.ropeR, handR, Math.PI);
}

/**
 * Positions a kettlebell so its handle grip bar (local y = +0.050) sits cleanly
 * inside `handPos`, with the cannonball body oriented along `-upDir` (away from the handle).
 */
export function positionKettlebellAtHand(
  kb: THREE.Object3D,
  handPos: THREE.Vector3,
  handleUpDir: THREE.Vector3,
  faceForwardDir?: THREE.Vector3,
) {
  const up = handleUpDir.clone().normalize();
  const fwd = (
    faceForwardDir ? faceForwardDir.clone() : new THREE.Vector3(0, 0, 1)
  ).addScaledVector(up, -(faceForwardDir ? faceForwardDir.dot(up) : up.z));
  if (fwd.lengthSq() < 1e-4) {
    fwd.set(1, 0, 0).addScaledVector(up, -up.x);
  }
  fwd.normalize();
  const right = new THREE.Vector3().crossVectors(up, fwd).normalize();
  fwd.crossVectors(right, up).normalize();
  const m = new THREE.Matrix4().makeBasis(right, up, fwd);
  kb.quaternion.setFromRotationMatrix(m);
  // Shift root down by 0.050m along handleUpDir so the grip bar (local y = +0.050) sits in handPos
  kb.position.copy(handPos).addScaledVector(up, -0.05);
}

/**
 * Authentic StrongFirst / RKC kettlebell rack & overhead placement:
 * Handle grip bar wraps cleanly inside the closed palm at `handPos`, while the cannonball
 * rests naturally against the DORSAL (back/outside) face of the wrist & forearm —
 * never protruding handle-up like a crown or swallowing the fist.
 */
export function positionKettlebellRackOrOverhead(
  kb: THREE.Object3D,
  handPos: THREE.Vector3,
  forearmDir: THREE.Vector3,
  palmForwardDir: THREE.Vector3,
  lateralOutDir?: THREE.Vector3,
) {
  const fa = forearmDir.clone().normalize();
  const palmFwd = palmForwardDir.clone().addScaledVector(fa, -palmForwardDir.dot(fa));
  if (palmFwd.lengthSq() < 1e-4) palmFwd.set(0, 0, 1);
  palmFwd.normalize();

  // Handle arches forward-and-up off the palm so the cannonball (-handleUp) rests cleanly
  // behind/dorsal to the wrist & forearm (and slightly lateral if requested)
  const handleUp = palmFwd.clone().multiplyScalar(0.84).addScaledVector(fa, 0.48);
  if (lateralOutDir) {
    handleUp.addScaledVector(lateralOutDir.clone().normalize(), -0.22);
  }
  handleUp.normalize();
  positionKettlebellAtHand(kb, handPos, handleUp, fa);
}

/**
 * Computes an anatomically smooth curved spine midpoint between pelvis and ribcage
 * (positive archOffset = chest-open extension; negative = rounded flexion).
 */
export function computeCurvedSpineMid(
  pelvis: THREE.Vector3,
  ribcage: THREE.Vector3,
  torsoForward: THREE.Vector3,
  archOffset: number,
): THREE.Vector3 {
  const clamped = THREE.MathUtils.clamp(archOffset, -0.085, 0.085);
  return new THREE.Vector3()
    .lerpVectors(pelvis, ribcage, 0.5)
    .addScaledVector(torsoForward.clone().normalize(), clamped);
}

/**
 * Clamps a target point within `maxDist` of `origin` to prevent unnatural limb hyper-extension.
 */
export function clampReach(
  origin: THREE.Vector3,
  target: THREE.Vector3,
  maxDist: number,
): THREE.Vector3 {
  const delta = new THREE.Vector3().subVectors(target, origin);
  const len = delta.length();
  if (len > maxDist && len > 1e-5) {
    return origin.clone().addScaledVector(delta, maxDist / len);
  }
  return target.clone();
}

export function updateLinePoints(line: THREE.Line, pts: THREE.Vector3[]) {
  const arr = new Float32Array(pts.length * 3);
  for (let i = 0; i < pts.length; i++) {
    arr[i * 3] = pts[i].x;
    arr[i * 3 + 1] = pts[i].y;
    arr[i * 3 + 2] = pts[i].z;
  }
  line.geometry.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  line.geometry.attributes.position.needsUpdate = true;
}

/**
 * Clean standing default pose (facing +Z, figure's right = -X, left = +X).
 */
export function makeStandingBase(pelvisY = 0.88, torsoLeanRad = 0, stanceHalf = 0.16): RigPose {
  const pelvis = new THREE.Vector3(0, pelvisY, 0);
  const sinL = Math.sin(torsoLeanRad);
  const cosL = Math.cos(torsoLeanRad);
  const ribcage = new THREE.Vector3(0, pelvisY + 0.44 * cosL, 0.44 * sinL);
  const head = new THREE.Vector3(0, pelvisY + 0.64 * cosL, 0.64 * sinL);
  const torsoForward = new THREE.Vector3(0, -sinL, cosL).normalize();
  const torsoRight = new THREE.Vector3(-1, 0, 0);

  return {
    pelvis,
    ribcage,
    head,
    torsoForward,
    torsoRight,
    handL: new THREE.Vector3(0.28, pelvisY - 0.04, 0.05),
    handR: new THREE.Vector3(-0.28, pelvisY - 0.04, 0.05),
    footL: new THREE.Vector3(stanceHalf, 0, 0.02),
    footR: new THREE.Vector3(-stanceHalf, 0, 0.02),
    elbowPoleL: new THREE.Vector3(0.25, -0.1, -1).normalize(),
    elbowPoleR: new THREE.Vector3(-0.25, -0.1, -1).normalize(),
    kneePoleL: new THREE.Vector3(0.15, 0.1, 1).normalize(),
    kneePoleR: new THREE.Vector3(-0.15, 0.1, 1).normalize(),
  };
}

/**
 * Clean seated pose on bench or machine seat (facing +Z).
 */
export function makeSeatedBase(
  pelvisY = 0.5,
  pelvisZ = 0,
  leanRad = 0,
  footZ = 0.44,
  stanceHalf = 0.18,
): RigPose {
  const pelvis = new THREE.Vector3(0, pelvisY, pelvisZ);
  const sinL = Math.sin(leanRad);
  const cosL = Math.cos(leanRad);
  const ribcage = new THREE.Vector3(0, pelvisY + 0.44 * cosL, pelvisZ + 0.44 * sinL);
  const head = new THREE.Vector3(0, pelvisY + 0.64 * cosL, pelvisZ + 0.64 * sinL);
  return {
    pelvis,
    ribcage,
    head,
    torsoForward: new THREE.Vector3(0, -sinL, cosL).normalize(),
    torsoRight: new THREE.Vector3(-1, 0, 0),
    handL: new THREE.Vector3(0.28, pelvisY + 0.2, pelvisZ + 0.2),
    handR: new THREE.Vector3(-0.28, pelvisY + 0.2, pelvisZ + 0.2),
    footL: new THREE.Vector3(stanceHalf, 0, footZ),
    footR: new THREE.Vector3(-stanceHalf, 0, footZ),
    elbowPoleL: new THREE.Vector3(0.4, -0.5, -0.7).normalize(),
    elbowPoleR: new THREE.Vector3(-0.4, -0.5, -0.7).normalize(),
    kneePoleL: new THREE.Vector3(0.12, 0.35, 0.92).normalize(),
    kneePoleR: new THREE.Vector3(-0.12, 0.35, 0.92).normalize(),
    headForward: new THREE.Vector3(0, 0, 1),
  };
}

/**
 * Clean supine flat bench pose (head at -Z, feet planted at +Z, chest facing +Y).
 */
export function makeSupineBenchPose(benchTop = 0.48): RigPose {
  return {
    pelvis: new THREE.Vector3(0, benchTop + 0.05, 0.14),
    ribcage: new THREE.Vector3(0, benchTop + 0.08, -0.28),
    head: new THREE.Vector3(0, benchTop + 0.07, -0.51),
    torsoForward: new THREE.Vector3(0, 1, 0),
    torsoRight: new THREE.Vector3(-1, 0, 0),
    handL: new THREE.Vector3(0.32, benchTop + 0.56, -0.24),
    handR: new THREE.Vector3(-0.32, benchTop + 0.56, -0.24),
    footL: new THREE.Vector3(0.24, 0, 0.54),
    footR: new THREE.Vector3(-0.24, 0, 0.54),
    elbowPoleL: new THREE.Vector3(0.65, -0.58, 0.48).normalize(),
    elbowPoleR: new THREE.Vector3(-0.65, -0.58, 0.48).normalize(),
    kneePoleL: new THREE.Vector3(0.2, 0.7, 0.7).normalize(),
    kneePoleR: new THREE.Vector3(-0.2, 0.7, 0.7).normalize(),
    footForwardL: new THREE.Vector3(0.1, 0, 1),
    footForwardR: new THREE.Vector3(-0.1, 0, 1),
  };
}

/**
 * Clean supine decline bench pose (head lower at -Z, knees hooked cleanly over +Z rollers).
 * Calibrated directly to declineBench pad plane (center (0, 0.48, -0.04), rx = -0.28 rad)
 * so the torso rests flush ON TOP of the cushion with zero pad clipping.
 */
export function makeDeclineBenchPose(): RigPose {
  return {
    pelvis: new THREE.Vector3(0, 0.675, 0.14),
    ribcage: new THREE.Vector3(0, 0.556, -0.275),
    head: new THREE.Vector3(0, 0.51, -0.47),
    torsoForward: new THREE.Vector3(0, 0.961, -0.276).normalize(),
    torsoRight: new THREE.Vector3(-1, 0, 0),
    handL: new THREE.Vector3(0.32, 1.06, -0.22),
    handR: new THREE.Vector3(-0.32, 1.06, -0.22),
    footL: new THREE.Vector3(0.15, 0.33, 0.62),
    footR: new THREE.Vector3(-0.15, 0.33, 0.62),
    elbowPoleL: new THREE.Vector3(0.65, -0.55, 0.52).normalize(),
    elbowPoleR: new THREE.Vector3(-0.65, -0.55, 0.52).normalize(),
    kneePoleL: new THREE.Vector3(0.12, 0.85, 0.5).normalize(),
    kneePoleR: new THREE.Vector3(-0.12, 0.85, 0.5).normalize(),
    footForwardL: new THREE.Vector3(0, -0.35, 0.94).normalize(),
    footForwardR: new THREE.Vector3(0, -0.35, 0.94).normalize(),
  };
}

/**
 * Clean quadruped hands-and-knees base pose on the floor mat (facing +Z).
 */
export function makeQuadrupedPose(archDeltaY = 0): RigPose {
  const clampedArch = THREE.MathUtils.clamp(archDeltaY, -0.065, 0.065);
  const pelvis = new THREE.Vector3(0, 0.45, -0.24);
  const ribcage = new THREE.Vector3(0, 0.47, 0.2);
  const spineMid = new THREE.Vector3(0, 0.46 + clampedArch, -0.02);
  const head = new THREE.Vector3(0, 0.49 - clampedArch * 0.55, 0.4);
  return {
    pelvis,
    spineMid,
    ribcage,
    head,
    torsoForward: new THREE.Vector3(0, -1, 0),
    torsoRight: new THREE.Vector3(-1, 0, 0),
    handL: new THREE.Vector3(0.19, 0.032, 0.22),
    handR: new THREE.Vector3(-0.19, 0.032, 0.22),
    footL: new THREE.Vector3(0.13, 0.055, -0.66),
    footR: new THREE.Vector3(-0.13, 0.055, -0.66),
    elbowPoleL: new THREE.Vector3(0.25, 0.2, -0.95).normalize(),
    elbowPoleR: new THREE.Vector3(-0.25, 0.2, -0.95).normalize(),
    kneePoleL: new THREE.Vector3(0, -1, 0.15).normalize(),
    kneePoleR: new THREE.Vector3(0, -1, 0.15).normalize(),
    footForwardL: new THREE.Vector3(0, -0.25, -0.97).normalize(),
    footForwardR: new THREE.Vector3(0, -0.25, -0.97).normalize(),
    headForward: new THREE.Vector3(0, -0.72, 0.69).normalize(),
    handPostureL: 'flat',
    handPostureR: 'flat',
    handForwardL: new THREE.Vector3(0, 0, 1),
    handForwardR: new THREE.Vector3(0, 0, 1),
  };
}
