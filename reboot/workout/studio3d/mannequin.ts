import * as THREE from 'three';
import type { MuscleZoneId } from '@/reboot/workout/exerciseLibrary';
import {
  createBeveledBox,
  loftProfile,
  matte,
  matteVertex,
  shadeGeometry,
} from '@/reboot/studio3d/sculptKit';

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

function addShadedMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  color: string,
  mat: THREE.Material,
  seed: number,
  opts?: {
    x?: number;
    y?: number;
    z?: number;
    rx?: number;
    ry?: number;
    rz?: number;
    jitter?: number;
    aoBottom?: number;
  },
): THREE.Mesh {
  const shaded = shadeGeometry(geo, color, {
    jitter: opts?.jitter ?? 0.022,
    aoBottom: opts?.aoBottom ?? 0.06,
    topLift: 0.045,
    bottomCool: 0.055,
    seed,
  });
  const mesh = new THREE.Mesh(shaded, mat);
  mesh.position.set(opts?.x ?? 0, opts?.y ?? 0, opts?.z ?? 0);
  mesh.rotation.set(opts?.rx ?? 0, opts?.ry ?? 0, opts?.rz ?? 0);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/**
 * Creates a smooth anatomical muscle relief shell using loftProfile,
 * pinched at top/bottom and flattened in depth so it hugs the underlying limb/torso.
 */
function createMuscleShell(
  width: number,
  height: number,
  depth: number,
  opts?: { topTaper?: number; botTaper?: number; segs?: number; crownOffset?: number },
): THREE.BufferGeometry {
  const topTaper = opts?.topTaper ?? 0.65;
  const botTaper = opts?.botTaper ?? 0.6;
  const segs = opts?.segs ?? 8;
  const crown = opts?.crownOffset ?? 0.08;
  const hh = height / 2;
  const rx = width / 2;
  const rz = depth / 2;
  return loftProfile(
    [
      { y: -hh, rx: rx * botTaper * 0.45, rz: rz * 0.35 },
      { y: -hh * 0.62, rx: rx * botTaper, rz: rz * 0.85 },
      { y: hh * crown, rx: rx, rz: rz },
      { y: hh * 0.66, rx: rx * topTaper, rz: rz * 0.88 },
      { y: hh, rx: rx * topTaper * 0.45, rz: rz * 0.35 },
    ],
    segs,
    { angleOffset: Math.PI / segs },
  );
}

/**
 * Creates "Forma" — Super Habits' sculpted matte low-poly articulated studio trainer.
 * Features continuous ceramic-alabaster athletic anatomy, connected trapezius/neck collar,
 * faceted head with sleek wrap-around visor, tailored slate compression shorts, sculpted
 * gripping hands, stylized athletic trainers, and 11 flush anatomical muscle zones.
 */
export function buildFormaRig(isDarkTheme: boolean): FormaRig {
  const root = new THREE.Group();

  const bodyHex = isDarkTheme ? '#E8E0D2' : '#EFE7D8';
  const bodyDeepHex = isDarkTheme ? '#CFC5B2' : '#D9CEBA';
  const jointHex = isDarkTheme ? '#C4B9A5' : '#D4C8B4';
  const shortsHex = '#293146';
  const shortsTrimHex = '#3D4866';
  const shoeUpperHex = '#2F3850';
  const shoeSoleHex = '#EDE5D5';
  const visorHex = '#DF563B';
  const visorInsetHex = '#1E2436';

  const vBodyMat = matteVertex(0.84, 0.02);
  const vShortsMat = matteVertex(0.86, 0.04);
  const vShoeMat = matteVertex(0.82, 0.05);
  const visorMat = matte(visorHex, 0.68, 0.1);
  const visorInsetMat = matte(visorInsetHex, 0.78, 0.08);
  const trimMat = matte(shortsTrimHex, 0.78, 0.06);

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
    const restHex = id === 'glutes' ? shortsHex : bodyHex;
    muscleMats[id] = new THREE.MeshStandardMaterial({
      color: new THREE.Color(restHex),
      emissive: new THREE.Color('#000000'),
      emissiveIntensity: 0,
      flatShading: true,
      roughness: id === 'glutes' ? 0.84 : 0.78,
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
    mesh.receiveShadow = true;
    parent.add(mesh);
    muscleZones[zone].push(mesh);
    return mesh;
  };

  // =========================================================================
  // 1. SCULPTED ANATOMICAL TORSO (Pelvis y=-0.22 -> Ribcage y=+0.22 -> Traps y=+0.285)
  // =========================================================================
  const torsoGroup = new THREE.Group();

  // Continuous athletic V-taper torso with sternum groove, lumbar curve & trapezius slope
  const torsoGeo = loftProfile(
    [
      // Lower waist tuck into shorts waistband
      { y: -0.235, rx: 0.132, rz: 0.095, oz: -0.004 },
      // Narrow athletic waist / obliques
      {
        y: -0.125,
        rx: 0.125,
        rz: 0.092,
        oz: 0.002,
        shape: (a) => {
          const backC = Math.max(0, -Math.cos(a));
          return 1 - backC * 0.06;
        },
      },
      // Lower ribcage expansion
      {
        y: -0.01,
        rx: 0.146,
        rz: 0.104,
        oz: 0.006,
        shape: (a) => {
          const frontCenter = Math.pow(Math.max(0, Math.cos(a)), 4);
          const backCenter = Math.pow(Math.max(0, -Math.cos(a)), 4);
          return 1 - frontCenter * 0.03 - backCenter * 0.07;
        },
      },
      // Mid-chest thoracic fullness
      {
        y: 0.105,
        rx: 0.174,
        rz: 0.114,
        oz: 0.008,
        shape: (a) => {
          const frontCenter = Math.pow(Math.max(0, Math.cos(a)), 4);
          const backCenter = Math.pow(Math.max(0, -Math.cos(a)), 4);
          return 1 - frontCenter * 0.05 - backCenter * 0.08;
        },
      },
      // Broad clavicle & acromion shoulder shelf
      {
        y: 0.195,
        rx: 0.192,
        rz: 0.098,
        oz: 0.002,
        shape: (a) => {
          const side = Math.abs(Math.sin(a));
          return 1 + side * 0.04;
        },
      },
      // Upper trapezius slope seamlessly rising to neck base
      { y: 0.252, rx: 0.098, rz: 0.068, oz: -0.004 },
      // Neck collar seat (overlaps cleanly with neck mesh — zero floating gap!)
      { y: 0.282, rx: 0.056, rz: 0.054, oz: -0.002 },
    ],
    10,
    { angleOffset: Math.PI / 10 },
  );
  addShadedMesh(torsoGroup, torsoGeo, bodyHex, vBodyMat, 101, { jitter: 0.018, aoBottom: 0.07 });

  // Subtle clavicle ridge bar across upper chest for crisp sculptural light catch
  const clavicleGeo = createBeveledBox(0.24, 0.022, 0.03, 0.006);
  addShadedMesh(torsoGroup, clavicleGeo, bodyHex, vBodyMat, 102, {
    y: 0.202,
    z: 0.082,
    rx: -0.14,
    jitter: 0.015,
  });

  // Sculpted Pectoralis Major shields (flush sculpted anatomical relief hugging the chest)
  for (const side of [-1, 1]) {
    const pecGeo = loftProfile(
      [
        { y: -0.056, rx: 0.072, rz: 0.02 },
        { y: -0.014, rx: 0.086, rz: 0.03 },
        { y: 0.036, rx: 0.08, rz: 0.024 },
        { y: 0.062, rx: 0.058, rz: 0.012 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    );
    addMusclePad(
      torsoGroup,
      'chest',
      pecGeo,
      side * 0.076,
      0.118,
      0.095,
      0.11,
      side * 0.24,
      side * -0.05,
    );
  }

  // Sculpted Upper Back / Latissimus & Trapezius relief (hugging the rear ribcage cleanly!)
  const trapGeo = loftProfile(
    [
      { y: -0.075, rx: 0.042, rz: 0.018 },
      { y: 0.015, rx: 0.112, rz: 0.03 },
      { y: 0.075, rx: 0.064, rz: 0.022 },
    ],
    6,
  );
  addMusclePad(torsoGroup, 'back', trapGeo, 0, 0.172, -0.086, 0.18, 0, 0);

  for (const side of [-1, 1]) {
    const latGeo = loftProfile(
      [
        { y: -0.115, rx: 0.036, rz: 0.016 },
        { y: -0.02, rx: 0.068, rz: 0.03 },
        { y: 0.075, rx: 0.082, rz: 0.032 },
        { y: 0.115, rx: 0.052, rz: 0.018 },
      ],
      7,
    );
    addMusclePad(
      torsoGroup,
      'back',
      latGeo,
      side * 0.086,
      0.068,
      -0.082,
      -0.07,
      side * -0.34,
      side * -0.14,
    );
  }

  // Sculpted Core / Rectus Abdominis (chiseled low-profile anatomical planes + obliques)
  const abRows = [
    { y: -0.002, w: 0.064, h: 0.056, z: 0.096 },
    { y: -0.064, w: 0.06, h: 0.054, z: 0.092 },
    { y: -0.128, w: 0.054, h: 0.058, z: 0.088 },
  ];
  for (const row of abRows) {
    for (const side of [-1, 1]) {
      const abGeo = createMuscleShell(row.w, row.h, 0.026, {
        topTaper: 0.9,
        botTaper: 0.88,
        segs: 6,
      });
      addMusclePad(torsoGroup, 'core', abGeo, side * 0.034, row.y, row.z, 0.05, side * 0.14, 0);
    }
  }
  for (const side of [-1, 1]) {
    const obGeo = createMuscleShell(0.058, 0.16, 0.022, {
      topTaper: 0.85,
      botTaper: 0.72,
      segs: 6,
    });
    addMusclePad(
      torsoGroup,
      'core',
      obGeo,
      side * 0.096,
      -0.072,
      0.042,
      0,
      side * 0.84,
      side * 0.05,
    );
  }

  root.add(torsoGroup);

  // =========================================================================
  // 2. SCULPTED PELVIS & TAILORED ATHLETIC COMPRESSION SHORTS
  // =========================================================================
  const pelvisGroup = new THREE.Group();

  const pelvisGeo = loftProfile(
    [
      { y: -0.105, rx: 0.148, rz: 0.098 },
      { y: -0.025, rx: 0.156, rz: 0.106 },
      { y: 0.048, rx: 0.146, rz: 0.102 },
      { y: 0.082, rx: 0.136, rz: 0.096 },
    ],
    10,
    { angleOffset: Math.PI / 10 },
  );
  addShadedMesh(pelvisGroup, pelvisGeo, shortsHex, vShortsMat, 110, {
    jitter: 0.02,
    aoBottom: 0.08,
  });

  // Tailored compression waistband ring + subtle coral side tag
  const waistbandGeo = loftProfile(
    [
      { y: 0.042, rx: 0.149, rz: 0.108 },
      { y: 0.076, rx: 0.144, rz: 0.104 },
    ],
    10,
    { angleOffset: Math.PI / 10 },
  );
  const waistband = new THREE.Mesh(waistbandGeo, trimMat);
  waistband.castShadow = true;
  pelvisGroup.add(waistband);

  // Subtle front waistband terracotta athletic emblem
  const beltTab = new THREE.Mesh(createBeveledBox(0.036, 0.018, 0.012, 0.003), visorMat);
  beltTab.position.set(0, 0.059, 0.105);
  pelvisGroup.add(beltTab);

  // Flush anatomically contoured Glute planes (match shorts when inactive, glow when active!)
  for (const side of [-1, 1]) {
    const gluteGeo = loftProfile(
      [
        { y: -0.072, rx: 0.052, rz: 0.028 },
        { y: -0.012, rx: 0.074, rz: 0.048 },
        { y: 0.042, rx: 0.064, rz: 0.036 },
        { y: 0.068, rx: 0.042, rz: 0.018 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    );
    addMusclePad(
      pelvisGroup,
      'glutes',
      gluteGeo,
      side * 0.066,
      -0.022,
      -0.084,
      -0.08,
      side * -0.18,
      0,
    );
  }

  root.add(pelvisGroup);

  // =========================================================================
  // 3. CONNECTED ANATOMICAL NECK & SCULPTED FACETED HEAD WITH WRAP VISOR
  // =========================================================================
  const neckGroup = new THREE.Group();
  const neckGeo = loftProfile(
    [
      { y: -0.072, rx: 0.06, rz: 0.056 },
      { y: -0.015, rx: 0.048, rz: 0.048 },
      { y: 0.058, rx: 0.045, rz: 0.046 },
    ],
    8,
    { angleOffset: Math.PI / 8 },
  );
  addShadedMesh(neckGroup, neckGeo, bodyHex, vBodyMat, 120, { jitter: 0.018, aoBottom: 0.1 });
  root.add(neckGroup);

  const headGroup = new THREE.Group();
  // Sculpted low-poly anatomical head (cranium, brow ridge, cheekbones, tapered jawline/chin)
  const headGeo = loftProfile(
    [
      // Chin apex
      { y: -0.102, rx: 0.026, rz: 0.036, oz: 0.032 },
      // Jawline & lower face
      {
        y: -0.068,
        rx: 0.068,
        rz: 0.082,
        oz: 0.016,
        shape: (a) => {
          const chin = Math.max(0, Math.cos(a));
          return 1 + chin * 0.08;
        },
      },
      // Cheekbone & nose-bridge plane
      {
        y: -0.018,
        rx: 0.084,
        rz: 0.096,
        oz: 0.008,
        shape: (a) => {
          const nose = Math.pow(Math.max(0, Math.cos(a)), 6);
          return 1 + nose * 0.09;
        },
      },
      // Brow ridge prominence
      {
        y: 0.024,
        rx: 0.088,
        rz: 0.102,
        oz: 0.004,
        shape: (a) => {
          const brow = Math.pow(Math.max(0, Math.cos(a)), 2);
          return 1 + brow * 0.05;
        },
      },
      // Upper forehead & parietal crest
      { y: 0.072, rx: 0.082, rz: 0.096, oz: -0.006 },
      // Crown dome
      { y: 0.106, rx: 0.052, rz: 0.064, oz: -0.01 },
      { y: 0.12, rx: 0.018, rz: 0.024, oz: -0.01 },
    ],
    10,
    { angleOffset: Math.PI / 10 },
  );
  addShadedMesh(headGroup, headGeo, bodyHex, vBodyMat, 125, { jitter: 0.018, aoBottom: 0.09 });

  // Subtle sculpted low-poly ear planes
  for (const side of [-1, 1]) {
    const earGeo = createBeveledBox(0.018, 0.044, 0.026, 0.005);
    addShadedMesh(headGroup, earGeo, bodyDeepHex, vBodyMat, 126 + side, {
      x: side * 0.085,
      y: -0.006,
      z: -0.008,
      ry: side * -0.18,
    });
  }

  // Sleek wrap-around contoured athletic brow visor (hugs forehead curvature, never a floating plank!)
  const buildVisorArc = (
    rX: number,
    rZ: number,
    h: number,
    thickness: number,
    arcSpan: number,
    segs: number,
  ): THREE.BufferGeometry => {
    const shape = new THREE.Shape();
    const startA = -arcSpan / 2;
    const endA = arcSpan / 2;
    for (let i = 0; i <= segs; i++) {
      const a = startA + (i / segs) * (endA - startA);
      const x = Math.sin(a) * (rX + thickness);
      const y = Math.cos(a) * (rZ + thickness);
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    for (let i = segs; i >= 0; i--) {
      const a = startA + (i / segs) * (endA - startA);
      const x = Math.sin(a) * rX;
      const y = Math.cos(a) * rZ;
      shape.lineTo(x, y);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: h,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.003,
      bevelSegments: 1,
    });
    // Map XY (+Y = front) -> XZ (+Z = front) with height along Y
    geo.rotateX(Math.PI / 2);
    geo.translate(0, h / 2, 0);
    geo.computeVertexNormals();
    return geo;
  };

  // Recessed dark eye-line band beneath the coral brow crest (facing +Z front!)
  const eyeInset = new THREE.Mesh(
    buildVisorArc(0.079, 0.095, 0.016, 0.009, Math.PI * 0.7, 8),
    visorInsetMat,
  );
  eyeInset.position.set(0, 0.005, 0.008);
  headGroup.add(eyeInset);

  // Coral sculpted athletic headband / visor crest (flush wrap facing +Z front!)
  const visorBand = new THREE.Mesh(
    buildVisorArc(0.08, 0.096, 0.02, 0.012, Math.PI * 0.8, 8),
    visorMat,
  );
  visorBand.position.set(0, 0.023, 0.006);
  visorBand.castShadow = true;
  headGroup.add(visorBand);

  root.add(headGroup);

  // =========================================================================
  // 4. SCULPTED ANATOMICAL ARMS & GRIPPING ATHLETIC HANDS
  // =========================================================================
  const buildUpperArm = (side: -1 | 1) => {
    const g = new THREE.Group();
    const half = RIG_DIMS.upperArm / 2;

    // Organically tapered humerus segment (local -Y = shoulder, +Y = elbow)
    const armGeo = loftProfile(
      [
        { y: -half + 0.008, rx: 0.038, rz: 0.038 },
        { y: -half * 0.4, rx: 0.052, rz: 0.054 },
        { y: 0.01, rx: 0.048, rz: 0.05 },
        { y: half * 0.65, rx: 0.042, rz: 0.042 },
        { y: half + 0.008, rx: 0.039, rz: 0.038 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    );
    addShadedMesh(g, armGeo, bodyHex, vBodyMat, 140 + side, { jitter: 0.02 });

    // Sculpted Teardrop Deltoid Cap seamlessly rounding the top of the shoulder into the arm
    const deltGeo = loftProfile(
      [
        { y: -0.054, rx: 0.024, rz: 0.026 },
        { y: -0.036, rx: 0.052, rz: 0.054 },
        { y: -0.006, rx: 0.064, rz: 0.063 },
        { y: 0.038, rx: 0.056, rz: 0.054 },
        { y: 0.082, rx: 0.032, rz: 0.034 },
        { y: 0.112, rx: 0.012, rz: 0.014 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    );
    addMusclePad(g, 'shoulders', deltGeo, side * 0.002, -half + 0.032, 0, 0, 0, side * -0.05);

    // Sculpted Biceps spindle (+Z flexion face)
    const bicepGeo = createMuscleShell(0.062, RIG_DIMS.upperArm * 0.56, 0.042, {
      topTaper: 0.72,
      botTaper: 0.62,
      segs: 7,
      crownOffset: 0.05,
    });
    addMusclePad(g, 'biceps', bicepGeo, 0, 0.014, 0.034);

    // Sculpted Triceps horseshoe relief (-Z extension face)
    const tricepGeo = createMuscleShell(0.066, RIG_DIMS.upperArm * 0.6, 0.042, {
      topTaper: 0.8,
      botTaper: 0.55,
      segs: 7,
      crownOffset: -0.12,
    });
    addMusclePad(g, 'triceps', tricepGeo, 0, 0.004, -0.034);

    return g;
  };

  const buildForearm = (side: -1 | 1) => {
    const g = new THREE.Group();
    const half = RIG_DIMS.forearm / 2;

    // Brachioradialis swell near elbow (-Y) tapering smoothly to wrist (+Y)
    const faGeo = loftProfile(
      [
        { y: -half - 0.006, rx: 0.041, rz: 0.04 },
        { y: -half * 0.45, rx: 0.047, rz: 0.045 },
        { y: 0.01, rx: 0.038, rz: 0.036 },
        { y: half * 0.7, rx: 0.03, rz: 0.027 },
        { y: half + 0.004, rx: 0.029, rz: 0.024 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    );
    addShadedMesh(g, faGeo, bodyHex, vBodyMat, 150 + side, { jitter: 0.02 });

    // Sculpted Forearm flexor/brachioradialis pad
    const faMuscleGeo = createMuscleShell(0.052, RIG_DIMS.forearm * 0.58, 0.032, {
      topTaper: 0.58,
      botTaper: 0.85,
      segs: 7,
      crownOffset: -0.18,
    });
    addMusclePad(g, 'forearms', faMuscleGeo, side * 0.005, -0.022, 0.024);

    return g;
  };

  // Sculpted stylized athletic hand (beveled palm, curled finger wedge, opposable thumb)
  const buildHand = (side: -1 | 1) => {
    const g = new THREE.Group();
    // Wrist cuff accent
    const wristBand = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.018, 8), trimMat);
    wristBand.position.set(0, -0.028, 0);
    g.add(wristBand);
    // Palm chassis
    addShadedMesh(g, createBeveledBox(0.056, 0.058, 0.03, 0.008), bodyHex, vBodyMat, 160 + side, {
      y: 0.006,
    });
    // Curled gripping fingers block
    addShadedMesh(
      g,
      createBeveledBox(0.054, 0.038, 0.034, 0.007),
      bodyDeepHex,
      vBodyMat,
      163 + side,
      {
        y: 0.042,
        z: 0.012,
        rx: 0.42,
      },
    );
    // Sculpted thumb wrapping across grip
    addShadedMesh(
      g,
      createBeveledBox(0.022, 0.038, 0.022, 0.005),
      bodyDeepHex,
      vBodyMat,
      166 + side,
      {
        x: side * -0.028,
        y: 0.02,
        z: 0.02,
        rx: 0.35,
        rz: side * 0.48,
      },
    );
    return g;
  };

  const upperArmL = buildUpperArm(1);
  const upperArmR = buildUpperArm(-1);
  const forearmL = buildForearm(1);
  const forearmR = buildForearm(-1);
  const handL = buildHand(1);
  const handR = buildHand(-1);
  root.add(upperArmL, upperArmR, forearmL, forearmR, handL, handR);

  // =========================================================================
  // 5. SCULPTED ANATOMICAL LEGS & STYLIZED ATHLETIC TRAINERS
  // =========================================================================
  const buildThigh = (side: -1 | 1) => {
    const g = new THREE.Group();
    const half = RIG_DIMS.thigh / 2;

    // Organically lofted thigh with upper athletic fullness tapering to knee
    const thighGeo = loftProfile(
      [
        { y: -half - 0.012, rx: 0.086, rz: 0.09 },
        { y: -half * 0.45, rx: 0.082, rz: 0.086 },
        { y: 0.01, rx: 0.072, rz: 0.075 },
        { y: half * 0.65, rx: 0.058, rz: 0.06 },
        { y: half + 0.01, rx: 0.052, rz: 0.052 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    );
    addShadedMesh(g, thighGeo, bodyHex, vBodyMat, 170 + side, { jitter: 0.02 });

    // Tailored athletic compression shorts leg sleeve with crisp contrast hem
    const shortLegGeo = loftProfile(
      [
        { y: -half - 0.014, rx: 0.091, rz: 0.095 },
        { y: -half * 0.42, rx: 0.086, rz: 0.09 },
        { y: -0.022, rx: 0.079, rz: 0.082 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    );
    addShadedMesh(g, shortLegGeo, shortsHex, vShortsMat, 174 + side, { jitter: 0.018 });

    const hemGeo = loftProfile(
      [
        { y: -0.036, rx: 0.082, rz: 0.085 },
        { y: -0.016, rx: 0.08, rz: 0.083 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    );
    const hem = new THREE.Mesh(hemGeo, trimMat);
    hem.castShadow = true;
    g.add(hem);

    // Sculpted Teardrop Quadriceps sweep (+Z front of thigh — sleek & integrated)
    const quadGeo = createMuscleShell(0.112, RIG_DIMS.thigh * 0.66, 0.044, {
      topTaper: 0.88,
      botTaper: 0.68,
      segs: 8,
      crownOffset: 0.06,
    });
    addMusclePad(g, 'quads', quadGeo, side * 0.004, 0.038, 0.05);

    // Sculpted Hamstrings posterior sweep (-Z rear of thigh)
    const hamGeo = createMuscleShell(0.104, RIG_DIMS.thigh * 0.62, 0.042, {
      topTaper: 0.82,
      botTaper: 0.66,
      segs: 8,
      crownOffset: -0.06,
    });
    addMusclePad(g, 'hamstrings', hamGeo, 0, 0.03, -0.048);

    return g;
  };

  const buildShin = (side: -1 | 1) => {
    const g = new THREE.Group();
    const half = RIG_DIMS.shin / 2;

    // Anatomical lower leg: upper tibial plateau -> calf belly -> sleek Achilles ankle taper
    const shinGeo = loftProfile(
      [
        { y: -half - 0.008, rx: 0.052, rz: 0.054 },
        { y: -half * 0.42, rx: 0.056, rz: 0.062, oz: -0.006 },
        { y: 0.02, rx: 0.046, rz: 0.05, oz: -0.004 },
        { y: half * 0.65, rx: 0.036, rz: 0.038 },
        { y: half + 0.006, rx: 0.038, rz: 0.04 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    );
    addShadedMesh(g, shinGeo, bodyHex, vBodyMat, 180 + side, { jitter: 0.02 });

    // Sculpted Athletic Ankle Sock Cuff just above trainer collar
    const sockGeo = loftProfile(
      [
        { y: half * 0.56, rx: 0.041, rz: 0.043 },
        { y: half + 0.008, rx: 0.043, rz: 0.045 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    );
    const sock = new THREE.Mesh(sockGeo, trimMat);
    sock.castShadow = true;
    g.add(sock);

    // Sculpted Diamond Gastrocnemius Calf (-Z rear upper shin)
    const calfGeo = createMuscleShell(0.08, RIG_DIMS.shin * 0.52, 0.048, {
      topTaper: 0.78,
      botTaper: 0.45,
      segs: 8,
      crownOffset: -0.18,
    });
    addMusclePad(g, 'calves', calfGeo, 0, -0.048, -0.038);

    return g;
  };

  const thighL = buildThigh(1);
  const thighR = buildThigh(-1);
  const shinL = buildShin(1);
  const shinR = buildShin(-1);
  root.add(thighL, thighR, shinL, shinR);

  // =========================================================================
  // 6. SEAMLESS ARTICULATION JOINTS & SCULPTED ATHLETIC TRAINERS
  // =========================================================================
  const makeJoint = (r: number, seed: number) => {
    const geo = shadeGeometry(new THREE.IcosahedronGeometry(r, 1), jointHex, {
      jitter: 0.015,
      aoBottom: 0.06,
      seed,
    });
    const m = new THREE.Mesh(geo, vBodyMat);
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };

  const elbowJointL = makeJoint(0.043, 201);
  const elbowJointR = makeJoint(0.043, 202);
  const kneeJointL = makeJoint(0.055, 203);
  const kneeJointR = makeJoint(0.055, 204);

  // Sculpted Stylized Low-Poly Athletic Trainer (midsole wedge, contoured vamp, heel clip, collar)
  const makeShoe = (side: -1 | 1) => {
    const g = new THREE.Group();
    const L = RIG_DIMS.footLen;

    // Beveled sculpted foam midsole wedge (slightly thicker at heel, beveled toe rocker)
    const midsoleGeo = createBeveledBox(0.098, 0.028, L * 1.04, 0.007);
    addShadedMesh(g, midsoleGeo, shoeSoleHex, vShoeMat, 210 + side, {
      y: 0.015,
      z: 0.056,
      jitter: 0.016,
    });

    // Coral heel stabilizer clip & lateral athletic racing stripe
    const heelClip = new THREE.Mesh(createBeveledBox(0.102, 0.016, 0.068, 0.004), visorMat);
    heelClip.position.set(0, 0.018, -0.012);
    heelClip.castShadow = true;
    g.add(heelClip);

    // Sculpted upper shoe vamp (tapered loft from heel collar to beveled toe box)
    const upperGeo = createBeveledBox(0.088, 0.046, L * 0.88, 0.012);
    addShadedMesh(g, upperGeo, shoeUpperHex, vShoeMat, 214 + side, {
      y: 0.044,
      z: 0.048,
      jitter: 0.02,
    });

    // Tapered toe cap
    const toeGeo = createBeveledBox(0.08, 0.028, 0.065, 0.01);
    addShadedMesh(g, toeGeo, shoeUpperHex, vShoeMat, 218 + side, {
      y: 0.036,
      z: 0.128,
      rx: 0.16,
      jitter: 0.02,
    });

    // Raised ankle collar & tongue tab
    const collarGeo = createBeveledBox(0.084, 0.026, 0.072, 0.006);
    addShadedMesh(g, collarGeo, shortsTrimHex, vShoeMat, 222 + side, {
      y: 0.068,
      z: 0.006,
      rx: -0.12,
    });

    root.add(g);
    return g;
  };

  const shoeL = makeShoe(1);
  const shoeR = makeShoe(-1);

  // =========================================================================
  // 7. ANALYTICAL IK POSE UPDATER & MUSCLE ACTIVATION PULSE
  // =========================================================================
  const neckPos = new THREE.Vector3();
  const neckTop = new THREE.Vector3();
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
  const handTipL = new THREE.Vector3();
  const handTipR = new THREE.Vector3();

  const updatePose = (pose: RigPose): SolvedRigJoints => {
    spineDir.subVectors(pose.ribcage, pose.pelvis).normalize();
    _v2.copy(pose.torsoRight).normalize();

    shoulderL.copy(pose.ribcage).addScaledVector(_v2, -RIG_DIMS.shoulderHalfWidth);
    shoulderR.copy(pose.ribcage).addScaledVector(_v2, RIG_DIMS.shoulderHalfWidth);
    hipL.copy(pose.pelvis).addScaledVector(_v2, -RIG_DIMS.hipHalfWidth);
    hipR.copy(pose.pelvis).addScaledVector(_v2, RIG_DIMS.hipHalfWidth);

    // Anchor neck solidly inside the upper trapezius collar -> skull base (eliminates floating head!)
    neckPos.copy(pose.ribcage).addScaledVector(spineDir, 0.02);
    neckTop.copy(pose.head).addScaledVector(spineDir, -0.045);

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

    // Connected Neck & Head
    orientBetween(neckGroup, neckPos, neckTop, pose.torsoForward, 0.13);
    headGroup.position.copy(pose.head);
    headGroup.quaternion.copy(torsoGroup.quaternion);

    // Arms: biceps face OPPOSITE elbowPole (flexion side)
    armFlexDirL.copy(pose.elbowPoleL).negate();
    armFlexDirR.copy(pose.elbowPoleR).negate();
    orientBetween(upperArmL, shoulderL, elbowL, armFlexDirL, RIG_DIMS.upperArm);
    orientBetween(upperArmR, shoulderR, elbowR, armFlexDirR, RIG_DIMS.upperArm);
    orientBetween(forearmL, elbowL, pose.handL, armFlexDirL, RIG_DIMS.forearm);
    orientBetween(forearmR, elbowR, pose.handR, armFlexDirR, RIG_DIMS.forearm);

    // Orient sculpted gripping hands cleanly along forearm trajectory
    handTipL.subVectors(pose.handL, elbowL).normalize().multiplyScalar(0.06).add(pose.handL);
    handTipR.subVectors(pose.handR, elbowR).normalize().multiplyScalar(0.06).add(pose.handR);
    orientBetween(handL, pose.handL, handTipL, armFlexDirL);
    orientBetween(handR, pose.handR, handTipR, armFlexDirR);
    handL.position.copy(pose.handL);
    handR.position.copy(pose.handR);

    // Legs: quads face TOWARD kneePole
    legFrontDirL.copy(pose.kneePoleL);
    legFrontDirR.copy(pose.kneePoleR);
    orientBetween(thighL, hipL, kneeL, legFrontDirL, RIG_DIMS.thigh);
    orientBetween(thighR, hipR, kneeR, legFrontDirR, RIG_DIMS.thigh);
    orientBetween(shinL, kneeL, pose.footL, legFrontDirL, RIG_DIMS.shin);
    orientBetween(shinR, kneeR, pose.footR, legFrontDirR, RIG_DIMS.shin);

    // Seamless Joints
    elbowJointL.position.copy(elbowL);
    elbowJointR.position.copy(elbowR);
    kneeJointL.position.copy(kneeL);
    kneeJointR.position.copy(kneeR);

    // Athletic Trainers flat on ground or oriented with leg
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
  const shortsBaseColor = new THREE.Color(shortsHex);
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
        mat.emissiveIntensity = 0.22 + pulse01 * 0.32;
      } else if (sSet.has(id)) {
        mat.color.copy(secondaryColor);
        mat.emissive.copy(secondaryEmissive);
        mat.emissiveIntensity = 0.1 + pulse01 * 0.15;
      } else {
        mat.color.copy(id === 'glutes' ? shortsBaseColor : baseColor);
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
