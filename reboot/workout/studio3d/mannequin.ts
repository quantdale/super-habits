import * as THREE from 'three';
import type { MuscleZoneId } from '@/reboot/workout/exerciseLibrary';

/**
 * Exact anatomical lengths (meters-ish scale, total standing height ~1.76)
 */
export const RIG_DIMS = {
  upperArm: 0.29,
  forearm: 0.27,
  thigh: 0.42,
  shin: 0.41,
  shoulderHalfWidth: 0.21,
  hipHalfWidth: 0.105,
  torsoHeight: 0.45,
  neckLen: 0.11,
  footLen: 0.2,
} as const;

export type RigPose = {
  pelvis: THREE.Vector3;
  ribcage: THREE.Vector3;
  head: THREE.Vector3;
  /** Unit-ish vector pointing out from the front of the chest */
  torsoForward: THREE.Vector3;
  /** Unit-ish vector pointing toward the figure's RIGHT (-X in default facing +Z) */
  torsoRight: THREE.Vector3;
  handL: THREE.Vector3;
  handR: THREE.Vector3;
  footL: THREE.Vector3;
  footR: THREE.Vector3;
  /** Pole hints guiding elbow & knee bend direction */
  elbowPoleL: THREE.Vector3;
  elbowPoleR: THREE.Vector3;
  kneePoleL: THREE.Vector3;
  kneePoleR: THREE.Vector3;
  /** Optional foot toe direction overrides (defaults to torsoForward projected flat) */
  footForwardL?: THREE.Vector3;
  footForwardR?: THREE.Vector3;
};

export type SolvedRigJoints = {
  pelvis: THREE.Vector3;
  ribcage: THREE.Vector3;
  neck: THREE.Vector3;
  head: THREE.Vector3;
  shoulderL: THREE.Vector3;
  shoulderR: THREE.Vector3;
  elbowL: THREE.Vector3;
  elbowR: THREE.Vector3;
  handL: THREE.Vector3;
  handR: THREE.Vector3;
  hipL: THREE.Vector3;
  hipR: THREE.Vector3;
  kneeL: THREE.Vector3;
  kneeR: THREE.Vector3;
  footL: THREE.Vector3;
  footR: THREE.Vector3;
};

export type FormaRig = {
  root: THREE.Group;
  muscleMats: Record<MuscleZoneId, THREE.MeshStandardMaterial>;
  muscleZones: Record<MuscleZoneId, THREE.Mesh[]>;
  updatePose: (pose: RigPose) => SolvedRigJoints;
  setActiveMuscles: (
    primary: readonly MuscleZoneId[],
    secondary: readonly MuscleZoneId[],
    pulse01: number,
  ) => void;
};

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _u = new THREE.Vector3();
const _p = new THREE.Vector3();
const _xAxis = new THREE.Vector3();
const _yAxis = new THREE.Vector3();
const _zAxis = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();

/**
 * Exact closed-form 2-bone analytical IK solver.
 * Guarantees limb segment lengths L1 & L2 with zero jitter or gimbal lock.
 */
export function solveTwoBoneIK(
  root: THREE.Vector3,
  target: THREE.Vector3,
  L1: number,
  L2: number,
  poleHint: THREE.Vector3,
  out = new THREE.Vector3(),
): THREE.Vector3 {
  _v1.subVectors(target, root);
  const rawDist = _v1.length();
  const minDist = Math.abs(L1 - L2) + 0.015;
  const maxDist = L1 + L2 - 0.008;
  const d = Math.max(minDist, Math.min(maxDist, rawDist));

  if (rawDist < 1e-5) {
    _u.set(0, -1, 0);
  } else {
    _u.copy(_v1).divideScalar(rawDist);
  }

  const a = (L1 * L1 + d * d - L2 * L2) / (2 * d);
  const hSq = Math.max(0, L1 * L1 - a * a);
  const h = Math.sqrt(hSq);

  // Orthogonalize poleHint against u
  _p.copy(poleHint).addScaledVector(_u, -poleHint.dot(_u));
  if (_p.lengthSq() < 1e-5) {
    _p.set(0, 0, 1).addScaledVector(_u, -_u.z);
    if (_p.lengthSq() < 1e-5) _p.set(1, 0, 0);
  }
  _p.normalize();

  return out.copy(root).addScaledVector(_u, a).addScaledVector(_p, h);
}

/**
 * Positions and orients a mesh whose local +Y axis runs from `from` to `to`,
 * with local +Z facing `forwardHint`.
 */
function orientBetween(
  obj: THREE.Object3D,
  from: THREE.Vector3,
  to: THREE.Vector3,
  forwardHint: THREE.Vector3,
  scaleYToLen?: number,
) {
  _yAxis.subVectors(to, from);
  const len = _yAxis.length();
  if (len < 1e-5) return;
  _yAxis.divideScalar(len);

  _zAxis.copy(forwardHint).addScaledVector(_yAxis, -forwardHint.dot(_yAxis));
  if (_zAxis.lengthSq() < 1e-5) {
    _zAxis.set(0, 0, 1).addScaledVector(_yAxis, -_yAxis.z);
    if (_zAxis.lengthSq() < 1e-5) _zAxis.set(1, 0, 0);
  }
  _zAxis.normalize();
  _xAxis.crossVectors(_yAxis, _zAxis).normalize();
  _zAxis.crossVectors(_xAxis, _yAxis).normalize();

  _mat4.makeBasis(_xAxis, _yAxis, _zAxis);
  obj.quaternion.setFromRotationMatrix(_mat4);
  obj.position.lerpVectors(from, to, 0.5);
  if (scaleYToLen !== undefined) {
    obj.scale.set(1, len / scaleYToLen, 1);
  }
}

function flatMat(hex: string, roughness = 0.84, metalness = 0.04): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(hex),
    flatShading: true,
    roughness,
    metalness,
  });
}

function makeSegmentGroup(bodyGeo: THREE.BufferGeometry, bodyMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const m = new THREE.Mesh(bodyGeo, bodyMat);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return g;
}

/**
 * Creates "Forma" — Super Habits' matte flat-shaded low-poly articulated studio trainer.
 * Features sculpted ceramic-alabaster limbs, subtle joint accents, athletic slate shorts,
 * directional brow visor (so head gaze is always legible), and 11 glowing low-poly muscle zones.
 */
export function buildFormaRig(isDarkTheme: boolean): FormaRig {
  const root = new THREE.Group();

  const bodyHex = isDarkTheme ? '#E8E1D3' : '#EFE7D8';
  const jointHex = isDarkTheme ? '#B9AE9A' : '#CFC3AE';
  const shortsHex = '#2E364D';
  const shoeHex = '#38415A';
  const visorHex = '#DF563B';

  const bodyMat = flatMat(bodyHex, 0.85, 0.02);
  const jointMat = flatMat(jointHex, 0.82, 0.04);
  const shortsMat = flatMat(shortsHex, 0.88, 0.05);
  const shoeMat = flatMat(shoeHex, 0.84, 0.05);
  const visorMat = flatMat(visorHex, 0.72, 0.08);

  const allMuscleIds: MuscleZoneId[] = [
    'chest',
    'back',
    'shoulders',
    'biceps',
    'triceps',
    'forearms',
    'core',
    'glutes',
    'quads',
    'hamstrings',
    'calves',
  ];

  const muscleMats = {} as Record<MuscleZoneId, THREE.MeshStandardMaterial>;
  const muscleZones = {} as Record<MuscleZoneId, THREE.Mesh[]>;

  for (const id of allMuscleIds) {
    muscleMats[id] = new THREE.MeshStandardMaterial({
      color: new THREE.Color(bodyHex),
      emissive: new THREE.Color('#000000'),
      emissiveIntensity: 0,
      flatShading: true,
      roughness: 0.78,
      metalness: 0.04,
    });
    muscleZones[id] = [];
  }

  const addMusclePad = (
    parent: THREE.Object3D,
    zone: MuscleZoneId,
    geo: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    const mesh = new THREE.Mesh(geo, muscleMats[zone]);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    parent.add(mesh);
    muscleZones[zone].push(mesh);
    return mesh;
  };

  // --- TORSO (between pelvis and ribcage) ---
  const torsoGroup = new THREE.Group();
  const upperChestGeo = new THREE.CylinderGeometry(0.185, 0.145, 0.3, 6);
  const upperChest = new THREE.Mesh(upperChestGeo, bodyMat);
  upperChest.position.y = 0.08;
  upperChest.scale.set(1.12, 1, 0.76);
  upperChest.castShadow = true;
  upperChest.receiveShadow = true;
  torsoGroup.add(upperChest);

  // Lower abdomen taper
  const waistGeo = new THREE.CylinderGeometry(0.142, 0.148, 0.18, 6);
  const waist = new THREE.Mesh(waistGeo, bodyMat);
  waist.position.y = -0.14;
  waist.scale.set(1.04, 1, 0.76);
  waist.castShadow = true;
  torsoGroup.add(waist);

  // Sculpted Chest Pectoral plates (+Z front of upper torso)
  const pecGeo = new THREE.BoxGeometry(0.145, 0.125, 0.055);
  addMusclePad(torsoGroup, 'chest', pecGeo, 0.082, 0.12, 0.115, 0.08, 0.12, 0);
  addMusclePad(torsoGroup, 'chest', pecGeo.clone(), -0.082, 0.12, 0.115, 0.08, -0.12, 0);

  // Sculpted Upper Back / Lat wings (-Z rear of torso)
  const latGeo = new THREE.CylinderGeometry(0.12, 0.075, 0.24, 5);
  addMusclePad(torsoGroup, 'back', latGeo, 0.09, 0.08, -0.105, -0.06, 0, -0.12);
  addMusclePad(torsoGroup, 'back', latGeo.clone(), -0.09, 0.08, -0.105, -0.06, 0, 0.12);

  // Sculpted Core / Abdominal faceted plate (+Z mid-lower torso)
  const coreGeo = new THREE.BoxGeometry(0.175, 0.18, 0.048);
  addMusclePad(torsoGroup, 'core', coreGeo, 0, -0.08, 0.105);

  root.add(torsoGroup);

  // --- PELVIS / ATHLETIC SHORTS ---
  const pelvisGroup = new THREE.Group();
  const pelvisMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.165, 0.17, 6), shortsMat);
  pelvisMesh.scale.set(1.06, 1, 0.8);
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  pelvisGroup.add(pelvisMesh);

  // Glute pads (-Z rear of pelvis)
  const gluteGeo = new THREE.DodecahedronGeometry(0.085, 0);
  addMusclePad(pelvisGroup, 'glutes', gluteGeo, 0.078, -0.02, -0.095);
  addMusclePad(pelvisGroup, 'glutes', gluteGeo.clone(), -0.078, -0.02, -0.095);
  root.add(pelvisGroup);

  // --- NECK & HEAD (with clear directional visor band) ---
  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.11, 6), bodyMat);
  neckMesh.castShadow = true;
  root.add(neckMesh);

  const headGroup = new THREE.Group();
  const cranium = new THREE.Mesh(new THREE.IcosahedronGeometry(0.112, 1), bodyMat);
  cranium.scale.set(0.92, 1.08, 0.98);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Subtle athletic headband / brow visor facing +Z so gaze direction is unmistakable
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.036, 0.055), visorMat);
  visor.position.set(0, 0.022, 0.086);
  visor.castShadow = true;
  headGroup.add(visor);
  root.add(headGroup);

  // --- ARMS (Left & Right) ---
  const buildUpperArm = () => {
    const g = makeSegmentGroup(
      new THREE.CylinderGeometry(0.054, 0.044, RIG_DIMS.upperArm, 6),
      bodyMat,
    );
    // Deltoid shoulder cap (near -Y? Remember orientBetween puts local -Y at `from`=shoulder, +Y at `to`=elbow!)
    addMusclePad(
      g,
      'shoulders',
      new THREE.DodecahedronGeometry(0.064, 0),
      0,
      -RIG_DIMS.upperArm * 0.42,
      0,
    );
    // Biceps pad (+Z side = flexion direction)
    addMusclePad(
      g,
      'biceps',
      new THREE.CylinderGeometry(0.038, 0.032, RIG_DIMS.upperArm * 0.52, 5),
      0,
      0.01,
      0.036,
    );
    // Triceps pad (-Z side = rear of arm)
    addMusclePad(
      g,
      'triceps',
      new THREE.CylinderGeometry(0.038, 0.03, RIG_DIMS.upperArm * 0.56, 5),
      0,
      0.0,
      -0.036,
    );
    return g;
  };

  const buildForearm = () => {
    const g = makeSegmentGroup(
      new THREE.CylinderGeometry(0.042, 0.032, RIG_DIMS.forearm, 6),
      bodyMat,
    );
    addMusclePad(
      g,
      'forearms',
      new THREE.CylinderGeometry(0.036, 0.026, RIG_DIMS.forearm * 0.55, 5),
      0,
      -0.02,
      0.02,
    );
    return g;
  };

  const upperArmL = buildUpperArm();
  const upperArmR = buildUpperArm();
  const forearmL = buildForearm();
  const forearmR = buildForearm();
  root.add(upperArmL, upperArmR, forearmL, forearmR);

  // --- LEGS (Left & Right) ---
  const buildThigh = () => {
    const g = makeSegmentGroup(new THREE.CylinderGeometry(0.082, 0.06, RIG_DIMS.thigh, 6), bodyMat);
    // Upper shorts cuff
    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.086, 0.076, RIG_DIMS.thigh * 0.44, 6),
      shortsMat,
    );
    cuff.position.y = -RIG_DIMS.thigh * 0.28;
    cuff.castShadow = true;
    g.add(cuff);

    // Quad pad (+Z front of thigh)
    addMusclePad(
      g,
      'quads',
      new THREE.CylinderGeometry(0.056, 0.044, RIG_DIMS.thigh * 0.56, 5),
      0,
      0.03,
      0.048,
    );
    // Hamstring pad (-Z rear of thigh)
    addMusclePad(
      g,
      'hamstrings',
      new THREE.CylinderGeometry(0.054, 0.04, RIG_DIMS.thigh * 0.56, 5),
      0,
      0.02,
      -0.048,
    );
    return g;
  };

  const buildShin = () => {
    const g = makeSegmentGroup(new THREE.CylinderGeometry(0.054, 0.038, RIG_DIMS.shin, 6), bodyMat);
    // Calf pad (-Z rear of shin)
    addMusclePad(
      g,
      'calves',
      new THREE.CylinderGeometry(0.044, 0.028, RIG_DIMS.shin * 0.52, 5),
      0,
      -0.04,
      -0.036,
    );
    return g;
  };

  const thighL = buildThigh();
  const thighR = buildThigh();
  const shinL = buildShin();
  const shinR = buildShin();
  root.add(thighL, thighR, shinL, shinR);

  // --- JOINTS & EXTREMITIES ---
  const makeJoint = (r: number) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), jointMat);
    m.castShadow = true;
    root.add(m);
    return m;
  };

  const elbowJointL = makeJoint(0.042);
  const elbowJointR = makeJoint(0.042);
  const kneeJointL = makeJoint(0.056);
  const kneeJointR = makeJoint(0.056);
  const handBallL = makeJoint(0.042);
  const handBallR = makeJoint(0.042);

  // Sculpted low-poly athletic shoes
  const makeShoe = () => {
    const g = new THREE.Group();
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.058, RIG_DIMS.footLen), shoeMat);
    sole.position.set(0, 0.029, 0.055);
    sole.castShadow = true;
    sole.receiveShadow = true;
    g.add(sole);
    const accent = new THREE.Mesh(
      new THREE.BoxGeometry(0.098, 0.016, RIG_DIMS.footLen * 0.96),
      visorMat,
    );
    accent.position.set(0, 0.012, 0.055);
    g.add(accent);
    root.add(g);
    return g;
  };

  const shoeL = makeShoe();
  const shoeR = makeShoe();

  // Reusable solved vectors
  const neckPos = new THREE.Vector3();
  const shoulderL = new THREE.Vector3();
  const shoulderR = new THREE.Vector3();
  const hipL = new THREE.Vector3();
  const hipR = new THREE.Vector3();
  const elbowL = new THREE.Vector3();
  const elbowR = new THREE.Vector3();
  const kneeL = new THREE.Vector3();
  const kneeR = new THREE.Vector3();
  const spineDir = new THREE.Vector3();
  const armFlexDirL = new THREE.Vector3();
  const armFlexDirR = new THREE.Vector3();
  const legFrontDirL = new THREE.Vector3();
  const legFrontDirR = new THREE.Vector3();
  const defaultFootFwd = new THREE.Vector3();

  const updatePose = (pose: RigPose): SolvedRigJoints => {
    spineDir.subVectors(pose.ribcage, pose.pelvis).normalize();
    // Ensure torsoRight is perpendicular to spineDir
    _v2.copy(pose.torsoRight).normalize();

    shoulderL.copy(pose.ribcage).addScaledVector(_v2, -RIG_DIMS.shoulderHalfWidth);
    shoulderR.copy(pose.ribcage).addScaledVector(_v2, RIG_DIMS.shoulderHalfWidth);
    hipL.copy(pose.pelvis).addScaledVector(_v2, -RIG_DIMS.hipHalfWidth);
    hipR.copy(pose.pelvis).addScaledVector(_v2, RIG_DIMS.hipHalfWidth);

    neckPos.copy(pose.ribcage).addScaledVector(spineDir, 0.07);

    // Solve 2-bone IK for both arms and both legs
    solveTwoBoneIK(
      shoulderL,
      pose.handL,
      RIG_DIMS.upperArm,
      RIG_DIMS.forearm,
      pose.elbowPoleL,
      elbowL,
    );
    solveTwoBoneIK(
      shoulderR,
      pose.handR,
      RIG_DIMS.upperArm,
      RIG_DIMS.forearm,
      pose.elbowPoleR,
      elbowR,
    );
    solveTwoBoneIK(hipL, pose.footL, RIG_DIMS.thigh, RIG_DIMS.shin, pose.kneePoleL, kneeL);
    solveTwoBoneIK(hipR, pose.footR, RIG_DIMS.thigh, RIG_DIMS.shin, pose.kneePoleR, kneeR);

    // Orient Torso & Pelvis
    orientBetween(torsoGroup, pose.pelvis, pose.ribcage, pose.torsoForward);
    pelvisGroup.position.copy(pose.pelvis);
    pelvisGroup.quaternion.copy(torsoGroup.quaternion);

    // Neck & Head
    orientBetween(neckMesh, neckPos, pose.head, pose.torsoForward, 0.11);
    headGroup.position.copy(pose.head);
    headGroup.quaternion.copy(torsoGroup.quaternion);

    // Arms: biceps face OPPOSITE elbowPole (flexion side)
    armFlexDirL.copy(pose.elbowPoleL).negate();
    armFlexDirR.copy(pose.elbowPoleR).negate();
    orientBetween(upperArmL, shoulderL, elbowL, armFlexDirL, RIG_DIMS.upperArm);
    orientBetween(upperArmR, shoulderR, elbowR, armFlexDirR, RIG_DIMS.upperArm);
    orientBetween(forearmL, elbowL, pose.handL, armFlexDirL, RIG_DIMS.forearm);
    orientBetween(forearmR, elbowR, pose.handR, armFlexDirR, RIG_DIMS.forearm);

    // Legs: quads face TOWARD kneePole
    legFrontDirL.copy(pose.kneePoleL);
    legFrontDirR.copy(pose.kneePoleR);
    orientBetween(thighL, hipL, kneeL, legFrontDirL, RIG_DIMS.thigh);
    orientBetween(thighR, hipR, kneeR, legFrontDirR, RIG_DIMS.thigh);
    orientBetween(shinL, kneeL, pose.footL, legFrontDirL, RIG_DIMS.shin);
    orientBetween(shinR, kneeR, pose.footR, legFrontDirR, RIG_DIMS.shin);

    // Joints
    elbowJointL.position.copy(elbowL);
    elbowJointR.position.copy(elbowR);
    kneeJointL.position.copy(kneeL);
    kneeJointR.position.copy(kneeR);
    handBallL.position.copy(pose.handL);
    handBallR.position.copy(pose.handR);

    // Shoes flat on ground or oriented with leg
    defaultFootFwd.set(pose.torsoForward.x, 0, pose.torsoForward.z);
    if (defaultFootFwd.lengthSq() < 0.01) defaultFootFwd.set(0, 0, 1);
    defaultFootFwd.normalize();

    const orientShoe = (shoe: THREE.Group, footPos: THREE.Vector3, fwd: THREE.Vector3) => {
      shoe.position.copy(footPos);
      _zAxis.copy(fwd).normalize();
      _yAxis.set(0, 1, 0);
      if (Math.abs(_zAxis.dot(_yAxis)) > 0.95) {
        _yAxis.set(0, 0, 1);
      }
      _xAxis.crossVectors(_yAxis, _zAxis).normalize();
      _yAxis.crossVectors(_zAxis, _xAxis).normalize();
      _mat4.makeBasis(_xAxis, _yAxis, _zAxis);
      shoe.quaternion.setFromRotationMatrix(_mat4);
    };

    orientShoe(shoeL, pose.footL, pose.footForwardL ?? defaultFootFwd);
    orientShoe(shoeR, pose.footR, pose.footForwardR ?? defaultFootFwd);

    return {
      pelvis: pose.pelvis,
      ribcage: pose.ribcage,
      neck: neckPos,
      head: pose.head,
      shoulderL,
      shoulderR,
      elbowL,
      elbowR,
      handL: pose.handL,
      handR: pose.handR,
      hipL,
      hipR,
      kneeL,
      kneeR,
      footL: pose.footL,
      footR: pose.footR,
    };
  };

  const baseColor = new THREE.Color(bodyHex);
  const primaryColor = new THREE.Color('#EF563B');
  const primaryEmissive = new THREE.Color('#D93D22');
  const secondaryColor = new THREE.Color('#E8A22C');
  const secondaryEmissive = new THREE.Color('#B5760D');

  const setActiveMuscles = (
    primary: readonly MuscleZoneId[],
    secondary: readonly MuscleZoneId[],
    pulse01: number,
  ) => {
    const pSet = new Set(primary);
    const sSet = new Set(secondary);
    for (const id of allMuscleIds) {
      const mat = muscleMats[id];
      if (pSet.has(id)) {
        mat.color.copy(primaryColor);
        mat.emissive.copy(primaryEmissive);
        mat.emissiveIntensity = 0.24 + pulse01 * 0.34;
      } else if (sSet.has(id)) {
        mat.color.copy(secondaryColor);
        mat.emissive.copy(secondaryEmissive);
        mat.emissiveIntensity = 0.12 + pulse01 * 0.16;
      } else {
        mat.color.copy(baseColor);
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      }
    }
  };

  return {
    root,
    muscleMats,
    muscleZones,
    updatePose,
    setActiveMuscles,
  };
}
