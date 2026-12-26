import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  applyBarGrip,
  computeCurvedSpineMid,
  positionBandBetween,
  positionBarBetween,
  positionCableDHandle,
  positionCableRope,
  positionCableStrands,
  positionCrossoverCables,
  positionKettlebellAtHand,
  positionKettlebellRackOrOverhead,
  positionLandmineTo,
  positionRingsAt,
  syncDualDumbbellsToGrip,
  syncDumbbellToGrip,
  toTowerLocal,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';

export const V_X = new THREE.Vector3(1, 0, 0);
export const V_NX = new THREE.Vector3(-1, 0, 0);
export const V_Y = new THREE.Vector3(0, 1, 0);
export const V_NY = new THREE.Vector3(0, -1, 0);
export const V_Z = new THREE.Vector3(0, 0, 1);
export const V_NZ = new THREE.Vector3(0, 0, -1);

export type SideMode = 'bilateral' | 'left' | 'right' | 'alternating' | 'seesaw';

export type HeldEquipKind =
  | 'none'
  | 'barbell'
  | 'ez_bar'
  | 'trap_bar'
  | 'dumbbells'
  | 'dumbbell_single'
  | 'kettlebell_single'
  | 'kettlebell_dual'
  | 'kettlebell_goblet'
  | 'plate'
  | 'medicine_ball'
  | 'sandbag'
  | 'dowel'
  | 'band_floor'
  | 'band_high'
  | 'band_mid'
  | 'band_hands'
  | 'cable_bar'
  | 'cable_rope'
  | 'cable_d'
  | 'cable_v'
  | 'crossover'
  | 'landmine'
  | 'rings'
  | 'smith';

/** Clamps hand targets within anatomical arm reach so gripped weights stay locked in the palms. */
export function clampPoseArms(pose: RigPose): void {
  pose.handL.copy(solveArm(pose, 'L').hand);
  pose.handR.copy(solveArm(pose, 'R').hand);
}

/** Smoothly evaluates independent L/R effort values [0..1] for bilateral, unilateral, alternating, or seesaw motion. */
export function evalSideWaves(
  cycle01: number,
  depth: number,
  mode: SideMode,
): { l: number; r: number; active: number } {
  const drive = 1 - depth;
  const s = Math.sin(cycle01 * Math.PI * 2);
  switch (mode) {
    case 'left':
      return { l: drive, r: 0, active: drive };
    case 'right':
      return { l: 0, r: drive, active: drive };
    case 'alternating': {
      // Smooth half-cycle pulses: L peaks at 0.25, R peaks at 0.75 (C1 continuous)
      const l = cycle01 < 0.5 ? 0.5 - 0.5 * Math.cos(cycle01 * Math.PI * 4) : 0;
      const r = cycle01 >= 0.5 ? 0.5 - 0.5 * Math.cos((cycle01 - 0.5) * Math.PI * 4) : 0;
      return { l, r, active: Math.max(l, r) };
    }
    case 'seesaw': {
      const l = 0.5 + 0.5 * s;
      const r = 0.5 - 0.5 * s;
      return { l, r, active: Math.abs(s) };
    }
    case 'bilateral':
    default:
      return { l: drive, r: drive, active: drive };
  }
}

/**
 * Spatial world transform: rotates a complete RigPose around Y by `yawRad` and translates it by (dx, dy, dz).
 * Keeps every joint, direction, pole, and hand/foot normal perfectly consistent in world space.
 */
export function transformPoseWorld(
  pose: RigPose,
  dx: number,
  dy: number,
  dz: number,
  yawRad = 0,
): RigPose {
  const q = new THREE.Quaternion().setFromAxisAngle(V_Y, yawRad);
  const offset = new THREE.Vector3(dx, dy, dz);
  const movePt = (v?: THREE.Vector3) => {
    if (!v) return;
    if (yawRad !== 0) v.applyQuaternion(q);
    v.add(offset);
  };
  const rotDir = (v?: THREE.Vector3) => {
    if (!v || yawRad === 0) return;
    v.applyQuaternion(q).normalize();
  };

  movePt(pose.pelvis);
  movePt(pose.ribcage);
  movePt(pose.head);
  movePt(pose.spineMid);
  movePt(pose.handL);
  movePt(pose.handR);
  movePt(pose.footL);
  movePt(pose.footR);

  rotDir(pose.torsoForward);
  rotDir(pose.torsoRight);
  rotDir(pose.pelvisForward);
  rotDir(pose.pelvisRight);
  rotDir(pose.elbowPoleL);
  rotDir(pose.elbowPoleR);
  rotDir(pose.kneePoleL);
  rotDir(pose.kneePoleR);
  rotDir(pose.footForwardL);
  rotDir(pose.footForwardR);
  rotDir(pose.headForward);
  rotDir(pose.handForwardL);
  rotDir(pose.handForwardR);
  rotDir(pose.handPalmNormalL);
  rotDir(pose.handPalmNormalR);
  rotDir(pose.handGripAxisL);
  rotDir(pose.handGripAxisR);

  // Guarantee feet never dip below floor after vertical offsets
  if (pose.footL.y < 0.002) pose.footL.y = 0.002;
  if (pose.footR.y < 0.002) pose.footR.y = 0.002;
  return pose;
}

/**
 * Activates the spatial athletic turf track and smoothly scrolls its distance stripes
 * to communicate continuous locomotion velocity, direction, and ground coverage.
 */
export function showTurfTrack(
  eq: EquipmentSet,
  opts: {
    scrollCycle?: number;
    scrollDir?: 1 | -1;
    lateral?: boolean;
    showGrid?: boolean;
    showLane?: boolean;
  } = {},
) {
  const {
    scrollCycle = 0,
    scrollDir = -1,
    lateral = false,
    showGrid = false,
    showLane = true,
  } = opts;
  const turf = eq.use('turfTrack');
  turf.lane.visible = showLane;
  turf.grid.visible = showGrid;
  turf.root.rotation.y = lateral ? Math.PI / 2 : 0;
  const phase = ((scrollCycle % 1) + 1) % 1;
  const shift = phase * 0.45 * scrollDir;
  for (let i = 0; i < turf.stripes.length; i++) {
    let z = -1.575 + i * 0.45 + shift;
    while (z < -1.75) z += 3.6;
    while (z > 1.75) z -= 3.6;
    turf.stripes[i].position.set(0, 0.0035, z);
  }
  return turf;
}

/** Places up to 5 high-visibility agility cones at exact [x, z] world floor coordinates. */
export function placeAgilityCones(
  eq: EquipmentSet,
  coords: readonly (readonly [number, number])[],
) {
  const prop = eq.use('agilityCones');
  for (let i = 0; i < prop.cones.length; i++) {
    const c = prop.cones[i];
    if (i < coords.length) {
      c.visible = true;
      c.position.set(coords[i][0], 0, coords[i][1]);
    } else {
      c.visible = false;
    }
  }
  return prop;
}

/** Places up to 3 plyometric mini-hurdles at [x, z, rotY] world floor coordinates. */
export function placeMiniHurdles(
  eq: EquipmentSet,
  specs: readonly (readonly [number, number, number])[],
) {
  const prop = eq.use('miniHurdles');
  for (let i = 0; i < prop.hurdles.length; i++) {
    const h = prop.hurdles[i];
    if (i < specs.length) {
      h.visible = true;
      h.position.set(specs[i][0], 0, specs[i][1]);
      h.rotation.set(0, specs[i][2], 0);
    } else {
      h.visible = false;
    }
  }
  return prop;
}

/** Shared calibrated incline-bench base pose matching `equipment.inclineBench` (+0.62 rad backrest). */
export function makeInclineBenchBase(): RigPose {
  const pelvis = new THREE.Vector3(0, 0.595, 0.2);
  const ribcage = new THREE.Vector3(0, 0.89, -0.125);
  const head = new THREE.Vector3(0, 1.035, -0.27);
  const torsoForward = new THREE.Vector3(0, 0.74, 0.67).normalize();
  return {
    pelvis,
    spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.012),
    ribcage,
    head,
    torsoForward,
    torsoRight: new THREE.Vector3(-1, 0, 0),
    handL: new THREE.Vector3(0.32, 1.22, 0.2),
    handR: new THREE.Vector3(-0.32, 1.22, 0.2),
    footL: new THREE.Vector3(0.34, 0.002, 0.74),
    footR: new THREE.Vector3(-0.34, 0.002, 0.74),
    elbowPoleL: new THREE.Vector3(0.65, -0.5, 0.52).normalize(),
    elbowPoleR: new THREE.Vector3(-0.65, -0.5, 0.52).normalize(),
    kneePoleL: new THREE.Vector3(0.22, 0.68, 0.7).normalize(),
    kneePoleR: new THREE.Vector3(-0.22, 0.68, 0.7).normalize(),
  };
}

/** Shared calibrated half-kneeling base pose (L foot forward, R knee resting on mat). */
export function makeHalfKneelingBase(leanRad = 0, mirror = false): RigPose {
  const s = mirror ? -1 : 1;
  const pelvisY = 0.52;
  const pelvis = new THREE.Vector3(0, pelvisY, 0);
  const sinL = Math.sin(leanRad);
  const cosL = Math.cos(leanRad);
  const ribcage = new THREE.Vector3(0, pelvisY + 0.44 * cosL, 0.44 * sinL);
  const head = new THREE.Vector3(0, pelvisY + 0.64 * cosL, 0.64 * sinL);
  const frontFoot = new THREE.Vector3(s * 0.18, 0.004, 0.42);
  const rearFoot = new THREE.Vector3(-s * 0.14, 0.085, -0.44);
  return {
    pelvis,
    ribcage,
    head,
    torsoForward: new THREE.Vector3(0, -sinL, cosL).normalize(),
    torsoRight: new THREE.Vector3(-1, 0, 0),
    handL: new THREE.Vector3(0.26, pelvisY + 0.12, 0.14),
    handR: new THREE.Vector3(-0.26, pelvisY + 0.12, 0.14),
    footL: mirror ? rearFoot : frontFoot,
    footR: mirror ? frontFoot : rearFoot,
    elbowPoleL: new THREE.Vector3(0.3, -0.5, -0.8).normalize(),
    elbowPoleR: new THREE.Vector3(-0.3, -0.5, -0.8).normalize(),
    kneePoleL: mirror
      ? new THREE.Vector3(0, -0.92, 0.38).normalize()
      : new THREE.Vector3(0.08, 0.35, 0.93).normalize(),
    kneePoleR: mirror
      ? new THREE.Vector3(-0.08, 0.35, 0.93).normalize()
      : new THREE.Vector3(0, -0.92, 0.38).normalize(),
    footForwardL: mirror ? new THREE.Vector3(0, -0.5, -0.86).normalize() : V_Z.clone(),
    footForwardR: mirror ? V_Z.clone() : new THREE.Vector3(0, -0.5, -0.86).normalize(),
    headForward: new THREE.Vector3(0, 0, 1),
  };
}

/** Shared calibrated tall-kneeling base pose (both knees on mat, upright torso). */
export function makeTallKneelingBase(leanRad = 0): RigPose {
  const pelvisY = 0.52;
  const sinL = Math.sin(leanRad);
  const cosL = Math.cos(leanRad);
  return {
    pelvis: new THREE.Vector3(0, pelvisY, 0),
    ribcage: new THREE.Vector3(0, pelvisY + 0.44 * cosL, 0.44 * sinL),
    head: new THREE.Vector3(0, pelvisY + 0.64 * cosL, 0.64 * sinL),
    torsoForward: new THREE.Vector3(0, -sinL, cosL).normalize(),
    torsoRight: new THREE.Vector3(-1, 0, 0),
    handL: new THREE.Vector3(0.26, pelvisY + 0.12, 0.14),
    handR: new THREE.Vector3(-0.26, pelvisY + 0.12, 0.14),
    footL: new THREE.Vector3(0.15, 0.085, -0.44),
    footR: new THREE.Vector3(-0.15, 0.085, -0.44),
    elbowPoleL: new THREE.Vector3(0.3, -0.5, -0.8).normalize(),
    elbowPoleR: new THREE.Vector3(-0.3, -0.5, -0.8).normalize(),
    kneePoleL: new THREE.Vector3(0.05, -0.92, 0.38).normalize(),
    kneePoleR: new THREE.Vector3(-0.05, -0.92, 0.38).normalize(),
    footForwardL: new THREE.Vector3(0, -0.5, -0.86).normalize(),
    footForwardR: new THREE.Vector3(0, -0.5, -0.86).normalize(),
    headForward: new THREE.Vector3(0, 0, 1),
  };
}

/** Shared calibrated straight-body plank/push-up pose with raised heels on planted toes. */
export function makeStraightPlankPose(opts: {
  ang: number;
  surfaceY: number;
  footZ: number;
  stanceHalf: number;
  handL: THREE.Vector3;
  handR: THREE.Vector3;
  shiftX?: number;
  handPosture?: 'flat' | 'grip';
  elbowPoleL?: THREE.Vector3;
  elbowPoleR?: THREE.Vector3;
}): RigPose {
  const {
    ang,
    surfaceY,
    footZ,
    stanceHalf,
    handL,
    handR,
    shiftX = 0,
    handPosture = 'flat',
    elbowPoleL,
    elbowPoleR,
  } = opts;
  const footFwd = new THREE.Vector3(0, -0.82, 0.57).normalize();
  const footY = surfaceY + 0.82 * 0.172;
  const anchorY = footY + 0.57 * 0.058;
  const anchorZ = footZ + 0.82 * 0.058;
  const legLen = 0.818 - Math.min(0.026, Math.abs(shiftX) * 0.15);
  const sinA = Math.sin(ang);
  const cosA = Math.cos(ang);

  return {
    pelvis: new THREE.Vector3(shiftX * 0.35, anchorY + sinA * legLen, anchorZ + cosA * legLen),
    ribcage: new THREE.Vector3(
      shiftX,
      anchorY + sinA * (legLen + 0.44),
      anchorZ + cosA * (legLen + 0.44),
    ),
    head: new THREE.Vector3(
      shiftX,
      anchorY + sinA * (legLen + 0.645),
      anchorZ + cosA * (legLen + 0.645),
    ),
    torsoForward: new THREE.Vector3(0, -cosA, sinA).normalize(),
    torsoRight: new THREE.Vector3(-1, 0, 0),
    handL,
    handR,
    footL: new THREE.Vector3(stanceHalf, footY, footZ),
    footR: new THREE.Vector3(-stanceHalf, footY, footZ),
    elbowPoleL: elbowPoleL ?? new THREE.Vector3(0.62, 0.55, -0.56).normalize(),
    elbowPoleR: elbowPoleR ?? new THREE.Vector3(-0.62, 0.55, -0.56).normalize(),
    kneePoleL: new THREE.Vector3(0.04, -0.98, 0.18).normalize(),
    kneePoleR: new THREE.Vector3(-0.04, -0.98, 0.18).normalize(),
    footForwardL: footFwd,
    footForwardR: footFwd.clone(),
    headForward: new THREE.Vector3(
      0,
      -Math.cos(ang * 0.85),
      Math.sin(ang * 0.85) + 0.25,
    ).normalize(),
    handPostureL: handPosture,
    handPostureR: handPosture,
  };
}

/**
 * Mounts and aligns held equipment cleanly to `pose.handL` / `pose.handR` after clamping arm reach.
 */
export function mountHeldEquipment(
  eq: EquipmentSet,
  pose: RigPose,
  equip: HeldEquipKind,
  opts: {
    grip?: 'pronated' | 'supinated' | 'neutral';
    activeSide?: 'L' | 'R' | 'both';
    pulleyY?: number;
    pulleyZ?: number;
    bandAnchor?: THREE.Vector3;
    kbMode?: 'hang' | 'rack' | 'goblet';
    stackLift?: number;
  } = {},
): void {
  const {
    grip = 'pronated',
    activeSide = 'both',
    pulleyY = 1.2,
    pulleyZ = 0.98,
    bandAnchor,
    kbMode = 'hang',
    stackLift = 0.3,
  } = opts;

  clampPoseArms(pose);
  const mid = new THREE.Vector3().lerpVectors(pose.handL, pose.handR, 0.5);

  switch (equip) {
    case 'barbell': {
      eq.barbell.visible = true;
      positionBarBetween(eq.barbell, pose.handR, pose.handL);
      applyBarGrip(pose, grip === 'supinated' ? 'supinated' : 'pronated');
      break;
    }
    case 'ez_bar': {
      const ez = eq.use('ezBar');
      positionBarBetween(ez.root, pose.handR, pose.handL);
      applyBarGrip(pose, grip === 'supinated' ? 'supinated' : 'pronated');
      break;
    }
    case 'dowel': {
      const dowel = eq.use('mobilityDowel');
      positionBarBetween(dowel.root, pose.handR, pose.handL);
      applyBarGrip(pose, grip === 'supinated' ? 'supinated' : 'pronated');
      break;
    }
    case 'trap_bar': {
      const trap = eq.use('trapBar');
      trap.root.position.set(mid.x, mid.y - 0.085, mid.z);
      pose.handGripAxisL = V_NZ.clone();
      pose.handGripAxisR = V_Z.clone();
      break;
    }
    case 'dumbbells': {
      eq.dumbbellL.visible = true;
      eq.dumbbellR.visible = true;
      const tL = grip === 'neutral' ? V_Z : grip === 'supinated' ? V_X : V_NX;
      const tR = grip === 'neutral' ? V_Z : grip === 'supinated' ? V_NX : V_X;
      syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, tL, tR);
      break;
    }
    case 'dumbbell_single': {
      const side = activeSide === 'L' ? 'L' : 'R';
      const db = side === 'L' ? eq.dumbbellL : eq.dumbbellR;
      db.visible = true;
      const t = grip === 'neutral' ? V_Z : side === 'L' ? V_NX : V_X;
      syncDumbbellToGrip(pose, side, db, t);
      break;
    }
    case 'kettlebell_single': {
      const side = activeSide === 'L' ? 'L' : 'R';
      eq.kettlebell.visible = true;
      const hand = side === 'L' ? pose.handL : pose.handR;
      if (kbMode === 'rack') {
        const solved = solveArm(pose, side);
        const fa = new THREE.Vector3().subVectors(solved.hand, solved.elbow).normalize();
        const out = side === 'L' ? V_X : V_NX;
        positionKettlebellRackOrOverhead(eq.kettlebell, hand, fa, pose.torsoForward, out);
        eq.kettlebell.position.addScaledVector(out, 0.065);
        eq.kettlebell.position.addScaledVector(pose.torsoForward, 0.045);
      } else {
        positionKettlebellAtHand(eq.kettlebell, hand, V_Y, pose.torsoForward);
      }
      break;
    }
    case 'kettlebell_dual': {
      eq.kettlebell.visible = true;
      const kbR = eq.use('kettlebellR');
      if (kbMode === 'rack') {
        const sL = solveArm(pose, 'L');
        const sR = solveArm(pose, 'R');
        positionKettlebellRackOrOverhead(
          eq.kettlebell,
          pose.handL,
          new THREE.Vector3().subVectors(sL.hand, sL.elbow).normalize(),
          pose.torsoForward,
          V_X,
        );
        eq.kettlebell.position.addScaledVector(V_X, 0.065);
        eq.kettlebell.position.addScaledVector(pose.torsoForward, 0.045);
        positionKettlebellRackOrOverhead(
          kbR.root,
          pose.handR,
          new THREE.Vector3().subVectors(sR.hand, sR.elbow).normalize(),
          pose.torsoForward,
          V_NX,
        );
        kbR.root.position.addScaledVector(V_NX, 0.065);
        kbR.root.position.addScaledVector(pose.torsoForward, 0.045);
      } else {
        positionKettlebellAtHand(eq.kettlebell, pose.handL, V_Y, pose.torsoForward);
        positionKettlebellAtHand(kbR.root, pose.handR, V_Y, pose.torsoForward);
      }
      break;
    }
    case 'kettlebell_goblet': {
      eq.kettlebell.visible = true;
      const gPos = mid.clone().addScaledVector(pose.torsoForward, 0.075);
      positionKettlebellAtHand(eq.kettlebell, gPos, V_Y, pose.torsoForward);
      break;
    }
    case 'plate': {
      const pl = eq.use('weightPlate');
      pl.root.position.copy(mid).addScaledVector(pose.torsoForward, 0.14);
      pl.root.rotation.set(Math.PI * 0.48, 0, 0);
      break;
    }
    case 'medicine_ball': {
      const mb = eq.use('medicineBall');
      mb.root.position.copy(mid).addScaledVector(pose.torsoForward, 0.075);
      break;
    }
    case 'sandbag': {
      const sb = eq.use('sandbag');
      sb.root.position.copy(mid).addScaledVector(pose.torsoForward, 0.09);
      const dir = new THREE.Vector3().subVectors(pose.handL, pose.handR);
      if (dir.lengthSq() > 1e-4) {
        sb.root.quaternion.setFromUnitVectors(V_X, dir.normalize());
      }
      break;
    }
    case 'band_floor':
    case 'band_high':
    case 'band_mid':
    case 'band_hands': {
      const band = eq.use('resistanceBand');
      if (equip === 'band_hands') {
        positionBandBetween(band, [pose.handL, pose.handR]);
      } else if (equip === 'band_floor' && !bandAnchor) {
        const anchorL = new THREE.Vector3(
          Math.max(0.28, pose.handL.x + 0.04),
          0.03,
          Math.max(0.22, pose.handL.z + 0.08),
        );
        const anchorR = new THREE.Vector3(
          Math.min(-0.28, pose.handR.x - 0.04),
          0.03,
          Math.max(0.22, pose.handR.z + 0.08),
        );
        if (activeSide === 'L') {
          positionBandBetween(band, [anchorL, pose.handL]);
        } else if (activeSide === 'R') {
          positionBandBetween(band, [anchorR, pose.handR]);
        } else {
          positionBandBetween(band, [pose.handL, anchorL, anchorR, pose.handR]);
        }
      } else {
        const anchor =
          bandAnchor ??
          (equip === 'band_floor'
            ? new THREE.Vector3(0, 0.03, 0.24)
            : equip === 'band_high'
              ? new THREE.Vector3(0, 2.15, 0.65)
              : new THREE.Vector3(0, 1.05, 0.92));
        if (activeSide === 'L') {
          positionBandBetween(band, [anchor, pose.handL]);
        } else if (activeSide === 'R') {
          positionBandBetween(band, [anchor, pose.handR]);
        } else if (anchor.z < 0) {
          const aL = new THREE.Vector3(
            Math.max(0.46, Math.abs(pose.handL.x) + 0.14),
            anchor.y,
            anchor.z,
          );
          const aR = new THREE.Vector3(
            -Math.max(0.46, Math.abs(pose.handR.x) + 0.14),
            anchor.y,
            anchor.z,
          );
          positionBandBetween(band, [pose.handL, aL, aR, pose.handR]);
        } else {
          positionBandBetween(band, [pose.handL, anchor, pose.handR]);
        }
      }
      break;
    }
    case 'cable_bar': {
      eq.cableTower.visible = true;
      eq.cableHandle.visible = true;
      positionBarBetween(eq.cableHandle, pose.handR, pose.handL);
      eq.cableStack.position.y = 0.44 + stackLift * 0.44;
      positionCableStrands(eq.cableStrands, [
        new THREE.Vector3(0, pulleyY, pulleyZ),
        toTowerLocal(eq, mid),
      ]);
      applyBarGrip(pose, grip === 'supinated' ? 'supinated' : 'pronated');
      break;
    }
    case 'cable_rope': {
      eq.cableTower.visible = true;
      eq.cableStack.position.y = 0.44 + stackLift * 0.44;
      const swivel = mid.clone().lerp(new THREE.Vector3(0, pulleyY, pulleyZ), 0.18);
      positionCableRope(
        eq,
        toTowerLocal(eq, swivel),
        toTowerLocal(eq, pose.handL),
        toTowerLocal(eq, pose.handR),
      );
      positionCableStrands(eq.cableStrands, [
        new THREE.Vector3(0, pulleyY, pulleyZ),
        toTowerLocal(eq, swivel),
      ]);
      break;
    }
    case 'cable_d': {
      eq.cableTower.visible = true;
      eq.cableStack.position.y = 0.44 + stackLift * 0.44;
      const hand = activeSide === 'L' ? pose.handL : pose.handR;
      positionCableDHandle(eq, new THREE.Vector3(0, pulleyY, pulleyZ), toTowerLocal(eq, hand));
      break;
    }
    case 'cable_v': {
      eq.cableTower.visible = true;
      eq.cableVGrip.visible = true;
      eq.cableVGrip.position.copy(toTowerLocal(eq, mid));
      eq.cableStack.position.y = 0.44 + stackLift * 0.44;
      positionCableStrands(eq.cableStrands, [
        new THREE.Vector3(0, pulleyY, pulleyZ),
        toTowerLocal(eq, mid),
      ]);
      break;
    }
    case 'crossover': {
      const cross = eq.use('cableCrossover');
      positionCrossoverCables(cross, pulleyY, pose.handL, pose.handR);
      break;
    }
    case 'landmine': {
      const lm = eq.use('landmine');
      // Place landmine pivot in front of the athlete (world z = +1.60) so the bar extends back to the hands with zero torso clipping
      lm.root.position.set(0, 0, 2.38);
      const localTip = mid.clone().sub(lm.root.position);
      positionLandmineTo(lm, localTip);
      break;
    }
    case 'rings': {
      const rings = eq.use('gymRings');
      positionRingsAt(rings, pose.handL, pose.handR);
      break;
    }
    case 'smith': {
      const sm = eq.use('smithRack');
      sm.bar.position.set(0, mid.y, mid.z);
      applyBarGrip(pose, grip === 'supinated' ? 'supinated' : 'pronated');
      break;
    }
    case 'none':
    default:
      break;
  }
}
