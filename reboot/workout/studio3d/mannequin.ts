import * as THREE from 'three';
import type { MuscleZoneId } from '@/reboot/workout/exerciseLibrary';
import { createSmoothRoundedBox, loftSmoothProfile, smoothMat } from '@/reboot/studio3d/sculptKit';

/**
 * Exact anatomical lengths (meters scale, realistic ~1.78m athletic proportions)
 */
export const RIG_DIMS = {
  upperArm: 0.29,
  forearm: 0.27,
  thigh: 0.42,
  shin: 0.41,
  shoulderHalfWidth: 0.192,
  hipHalfWidth: 0.096,
  torsoHeight: 0.45,
  neckLen: 0.11,
  footLen: 0.22,
} as const;

export type HandPosture = 'grip' | 'flat' | 'neutral';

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
  /** Optional independent gaze/face forward vector for natural cervical alignment */
  headForward?: THREE.Vector3;
  /** Optional hand posture overrides ('grip' for bars/bells, 'flat' for floor/bench support, 'neutral' for open) */
  handPostureL?: HandPosture;
  handPostureR?: HandPosture;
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
  const maxDist = L1 + L2 - 0.006;
  const d = Math.max(minDist, Math.min(maxDist, rawDist));

  if (rawDist < 1e-5) {
    _u.set(0, -1, 0);
  } else {
    _u.copy(_v1).divideScalar(rawDist);
  }

  const a = (L1 * L1 + d * d - L2 * L2) / (2 * d);
  const hSq = Math.max(0, L1 * L1 - a * a);
  const h = Math.sqrt(hSq);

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

function addSmoothMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * Smooth organic anatomical muscle belly shell using indexed loftSmoothProfile.
 */
function createAnatomicalMuscle(
  width: number,
  height: number,
  depth: number,
  opts?: { topTaper?: number; botTaper?: number; crown?: number; segs?: number },
): THREE.BufferGeometry {
  const topTaper = opts?.topTaper ?? 0.62;
  const botTaper = opts?.botTaper ?? 0.58;
  const crown = opts?.crown ?? 0.08;
  const segs = opts?.segs ?? 14;
  const hh = height / 2;
  const rx = width / 2;
  const rz = depth / 2;
  return loftSmoothProfile(
    [
      { y: -hh, rx: rx * 0.22, rz: rz * 0.18 },
      { y: -hh * 0.72, rx: rx * botTaper, rz: rz * 0.76 },
      { y: -hh * 0.25, rx: rx * 0.94, rz: rz * 0.96 },
      { y: hh * crown, rx: rx, rz: rz },
      { y: hh * 0.58, rx: rx * topTaper, rz: rz * 0.84 },
      { y: hh, rx: rx * 0.22, rz: rz * 0.18 },
    ],
    segs,
  );
}

/**
 * Creates "Forma Pro" (v3) — Super Habits' smooth-shaded, anatomically proportioned
 * athletic studio trainer with realistic musculature across 11 muscle zones, natural
 * cervical alignment, pose-aware gripping/open hands, tailored compression shorts,
 * and contoured athletic training shoes.
 */
export function buildFormaRig(isDarkTheme: boolean): FormaRig {
  const root = new THREE.Group();

  // Warm satin-matte anatomical studio sculpture materials (high legibility, zero plastic glare)
  const bodyHex = isDarkTheme ? '#E3DACB' : '#EAE1D2';
  const bodyToneHex = isDarkTheme ? '#D6CCB9' : '#DFD4C2';
  const shortsHex = '#21273A';
  const shortsTrimHex = '#323C57';
  const shoeUpperHex = '#273047';
  const shoeSoleHex = '#F0EAE0';
  const sockHex = '#333D58';
  const accentHex = '#E0553A';
  const bandHex = '#1B2030';

  const bodyMat = smoothMat(bodyHex, 0.64, 0.03);
  const bodyToneMat = smoothMat(bodyToneHex, 0.68, 0.03);
  const shortsMat = smoothMat(shortsHex, 0.78, 0.04);
  const shortsTrimMat = smoothMat(shortsTrimHex, 0.7, 0.06);
  const shoeUpperMat = smoothMat(shoeUpperHex, 0.72, 0.05);
  const shoeSoleMat = smoothMat(shoeSoleHex, 0.76, 0.03);
  const sockMat = smoothMat(sockHex, 0.82, 0.02);
  const accentMat = smoothMat(accentHex, 0.56, 0.1);
  const bandMat = smoothMat(bandHex, 0.74, 0.08);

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
      flatShading: false,
      roughness: id === 'glutes' ? 0.76 : 0.6,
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
  // 1. REALISTIC ANATOMICAL TORSO (Pelvis y=-0.22 -> Ribcage y=+0.22 -> Collar y=+0.29)
  // =========================================================================
  const torsoGroup = new THREE.Group();

  const torsoGeo = loftSmoothProfile(
    [
      // Lower waist anchor inside pelvic iliac crest
      { y: -0.235, rx: 0.132, rz: 0.095, oz: -0.004 },
      // Iliac / lower oblique curve
      {
        y: -0.175,
        rx: 0.128,
        rz: 0.094,
        oz: 0.0,
        shape: (a) => ({
          rMul: 1 - Math.pow(Math.max(0, -Math.cos(a)), 3) * 0.08,
        }),
      },
      // Narrow athletic waist with lumbar lordosis curve
      {
        y: -0.11,
        rx: 0.124,
        rz: 0.091,
        oz: 0.004,
        shape: (a) => {
          const spine = Math.pow(Math.max(0, -Math.cos(a)), 4);
          return 1 - spine * 0.1;
        },
      },
      // Lower ribcage / costal arch flare
      {
        y: -0.025,
        rx: 0.144,
        rz: 0.104,
        oz: 0.008,
        shape: (a) => {
          const sternum = Math.pow(Math.max(0, Math.cos(a)), 5);
          const spine = Math.pow(Math.max(0, -Math.cos(a)), 4);
          return 1 - sternum * 0.03 - spine * 0.09;
        },
      },
      // Mid-thoracic ribcage & serratus breadth
      {
        y: 0.065,
        rx: 0.168,
        rz: 0.114,
        oz: 0.009,
        shape: (a) => {
          const sternum = Math.pow(Math.max(0, Math.cos(a)), 5);
          const spine = Math.pow(Math.max(0, -Math.cos(a)), 4);
          return 1 - sternum * 0.055 - spine * 0.095;
        },
      },
      // Upper chest pectoral plane
      {
        y: 0.145,
        rx: 0.184,
        rz: 0.11,
        oz: 0.008,
        shape: (a) => {
          const sternum = Math.pow(Math.max(0, Math.cos(a)), 5);
          const spine = Math.pow(Math.max(0, -Math.cos(a)), 4);
          return 1 - sternum * 0.045 - spine * 0.075;
        },
      },
      // Clavicle & acromion shoulder shelf (broad, smoothly seated into deltoids)
      {
        y: 0.206,
        rx: 0.194,
        rz: 0.094,
        oz: 0.002,
        shape: (a) => 1 + Math.abs(Math.sin(a)) * 0.03,
      },
      // Upper trapezius slope rising smoothly to neck base
      { y: 0.256, rx: 0.104, rz: 0.07, oz: -0.005 },
      // Anatomical neck seat
      { y: 0.29, rx: 0.056, rz: 0.054, oz: -0.002 },
    ],
    22,
  );
  addSmoothMesh(torsoGroup, torsoGeo, bodyMat);

  // CHEST: Sleek sculpted Pectoralis Major wrapping smoothly across the anterior chest wall
  for (const side of [-1, 1]) {
    const pecGeo = loftSmoothProfile(
      [
        { y: -0.052, rx: 0.068, rz: 0.008 },
        { y: -0.022, rx: 0.088, rz: 0.022 },
        { y: 0.016, rx: 0.09, rz: 0.024 },
        { y: 0.05, rx: 0.074, rz: 0.016 },
        { y: 0.068, rx: 0.042, rz: 0.006 },
      ],
      16,
    );
    addMusclePad(
      torsoGroup,
      'chest',
      pecGeo,
      side * 0.076,
      0.125,
      0.091,
      0.08,
      side * 0.28,
      side * -0.04,
    );
  }

  // BACK: Smooth continuous Trapezius diamond hood + sweeping Latissimus Dorsi wings
  const trapGeo = loftSmoothProfile(
    [
      { y: -0.09, rx: 0.032, rz: 0.006 },
      { y: -0.015, rx: 0.09, rz: 0.017 },
      { y: 0.045, rx: 0.132, rz: 0.02 },
      { y: 0.095, rx: 0.064, rz: 0.014 },
      { y: 0.118, rx: 0.038, rz: 0.006 },
    ],
    16,
  );
  addMusclePad(torsoGroup, 'back', trapGeo, 0, 0.172, -0.082, 0.2, 0, 0);

  for (const side of [-1, 1]) {
    const latGeo = loftSmoothProfile(
      [
        { y: -0.115, rx: 0.028, rz: 0.006 },
        { y: -0.035, rx: 0.068, rz: 0.018 },
        { y: 0.05, rx: 0.088, rz: 0.022 },
        { y: 0.105, rx: 0.07, rz: 0.016 },
        { y: 0.128, rx: 0.032, rz: 0.006 },
      ],
      16,
    );
    addMusclePad(
      torsoGroup,
      'back',
      latGeo,
      side * 0.086,
      0.068,
      -0.079,
      -0.06,
      side * -0.4,
      side * -0.14,
    );
  }

  // CORE: Broad, sleek anatomical Rectus Abdominis + Oblique panels nestled cleanly on waist
  const abRows = [
    { y: 0.012, w: 0.072, h: 0.052, z: 0.105 },
    { y: -0.046, w: 0.068, h: 0.05, z: 0.097 },
    { y: -0.104, w: 0.062, h: 0.056, z: 0.091 },
  ];
  for (const row of abRows) {
    for (const side of [-1, 1]) {
      const abGeo = createAnatomicalMuscle(row.w, row.h, 0.018, {
        topTaper: 0.88,
        botTaper: 0.86,
        segs: 12,
      });
      addMusclePad(torsoGroup, 'core', abGeo, side * 0.039, row.y, row.z, 0.09, side * 0.16, 0);
    }
  }
  for (const side of [-1, 1]) {
    const obGeo = createAnatomicalMuscle(0.066, 0.175, 0.02, {
      topTaper: 0.86,
      botTaper: 0.74,
      segs: 12,
    });
    addMusclePad(torsoGroup, 'core', obGeo, side * 0.1, -0.064, 0.044, 0, side * 0.88, side * 0.04);
  }

  root.add(torsoGroup);

  // =========================================================================
  // 2. PELVIS & TAILORED ATHLETIC COMPRESSION SHORTS (Sleek Continuous Hip Taper)
  // =========================================================================
  const pelvisGroup = new THREE.Group();

  const pelvisGeo = loftSmoothProfile(
    [
      { y: -0.105, rx: 0.164, rz: 0.098 },
      { y: -0.042, rx: 0.168, rz: 0.104 },
      { y: 0.022, rx: 0.156, rz: 0.102 },
      { y: 0.062, rx: 0.142, rz: 0.098 },
      { y: 0.086, rx: 0.134, rz: 0.094 },
    ],
    22,
  );
  addSmoothMesh(pelvisGroup, pelvisGeo, shortsMat);

  // Smooth elastic compression waistband + subtle athletic front tab
  const waistbandGeo = loftSmoothProfile(
    [
      { y: 0.046, rx: 0.147, rz: 0.102 },
      { y: 0.063, rx: 0.146, rz: 0.101 },
      { y: 0.08, rx: 0.141, rz: 0.098 },
    ],
    22,
  );
  addSmoothMesh(pelvisGroup, waistbandGeo, shortsTrimMat);
  addSmoothMesh(
    pelvisGroup,
    createSmoothRoundedBox(0.036, 0.016, 0.012, 0.004, 2),
    accentMat,
    0,
    0.063,
    0.1,
  );

  // GLUTES: Sleek anatomical Gluteus Maximus contours integrated flush into shorts
  for (const side of [-1, 1]) {
    const gluteGeo = loftSmoothProfile(
      [
        { y: -0.072, rx: 0.048, rz: 0.014 },
        { y: -0.022, rx: 0.076, rz: 0.032 },
        { y: 0.026, rx: 0.072, rz: 0.028 },
        { y: 0.062, rx: 0.044, rz: 0.012 },
      ],
      16,
    );
    addMusclePad(
      pelvisGroup,
      'glutes',
      gluteGeo,
      side * 0.066,
      -0.02,
      -0.084,
      -0.08,
      side * -0.18,
      0,
    );
  }

  root.add(pelvisGroup);

  // =========================================================================
  // 3. ANATOMICAL NECK & REALISTIC SCULPTED ATHLETE HEAD
  // =========================================================================
  const neckGroup = new THREE.Group();
  const neckGeo = loftSmoothProfile(
    [
      { y: -0.076, rx: 0.062, rz: 0.058 },
      { y: -0.028, rx: 0.052, rz: 0.051 },
      { y: 0.022, rx: 0.048, rz: 0.049 },
      { y: 0.064, rx: 0.047, rz: 0.048 },
    ],
    16,
  );
  addSmoothMesh(neckGroup, neckGeo, bodyMat);
  root.add(neckGroup);

  const headGroup = new THREE.Group();
  // Realistic sculpted anatomical head (cranium, brow ridge, nose bridge, cheekbones, jaw, chin, occiput)
  const headGeo = loftSmoothProfile(
    [
      // Rounded chin apex
      { y: -0.104, rx: 0.024, rz: 0.032, oz: 0.032 },
      // Mandible / jawline taper
      {
        y: -0.078,
        rx: 0.056,
        rz: 0.074,
        oz: 0.02,
        shape: (a) => {
          const chin = Math.pow(Math.max(0, Math.cos(a)), 3);
          return 1 + chin * 0.09;
        },
      },
      // Lower cheeks & mouth plane
      {
        y: -0.042,
        rx: 0.074,
        rz: 0.088,
        oz: 0.012,
        shape: (a) => {
          const mouth = Math.pow(Math.max(0, Math.cos(a)), 4);
          return 1 + mouth * 0.06;
        },
      },
      // Cheekbones (zygomatic arch) & sculpted nose tip/bridge
      {
        y: -0.008,
        rx: 0.082,
        rz: 0.095,
        oz: 0.008,
        shape: (a) => {
          const nose = Math.pow(Math.max(0, Math.cos(a)), 10);
          const cheek = Math.pow(Math.abs(Math.sin(a)) * Math.max(0, Math.cos(a)), 1.5);
          return 1 + nose * 0.17 + cheek * 0.04;
        },
      },
      // Recessed orbital eye-line & nose bridge
      {
        y: 0.016,
        rx: 0.082,
        rz: 0.096,
        oz: 0.004,
        shape: (a) => {
          const noseBridge = Math.pow(Math.max(0, Math.cos(a)), 14);
          const orbits = Math.pow(Math.max(0, Math.cos(a)), 2) * (1 - noseBridge);
          return 1 + noseBridge * 0.09 - orbits * 0.035;
        },
      },
      // Supraorbital brow ridge
      {
        y: 0.036,
        rx: 0.084,
        rz: 0.1,
        oz: 0.004,
        shape: (a) => {
          const brow = Math.pow(Math.max(0, Math.cos(a)), 2.5);
          return 1 + brow * 0.045;
        },
      },
      // Forehead & parietal fullness
      { y: 0.072, rx: 0.081, rz: 0.097, oz: -0.005 },
      // Cranium dome
      { y: 0.104, rx: 0.062, rz: 0.076, oz: -0.01 },
      { y: 0.122, rx: 0.024, rz: 0.03, oz: -0.01 },
    ],
    22,
  );
  addSmoothMesh(headGroup, headGeo, bodyMat);

  // Subtle sculpted ears
  for (const side of [-1, 1]) {
    const earGeo = createSmoothRoundedBox(0.016, 0.046, 0.024, 0.007, 2);
    addSmoothMesh(headGroup, earGeo, bodyToneMat, side * 0.084, -0.006, -0.008, 0, side * -0.18, 0);
  }

  // Sleek sculpted athletic hair cap (closely hugging cranium, temples, and tapered nape)
  // Leaves brow, nose, cheeks, and jawline clean so gaze direction reads naturally & realistically.
  const hairCapGeo = loftSmoothProfile(
    [
      // Tightly tapered nape / occiput edge (no overhang!)
      {
        y: -0.012,
        rx: 0.076,
        rz: 0.088,
        oz: -0.002,
        shape: (a) => {
          const front = Math.max(0, Math.cos(a));
          return { rMul: 1 - front * 0.28, dy: front * 0.064 };
        },
      },
      // Temple & crown hairline band
      {
        y: 0.046,
        rx: 0.085,
        rz: 0.101,
        oz: -0.002,
        shape: (a) => {
          const front = Math.max(0, Math.cos(a));
          return { rMul: 1 + front * 0.01, dy: front * 0.012 };
        },
      },
      // Swept athletic upper volume
      {
        y: 0.084,
        rx: 0.083,
        rz: 0.099,
        oz: -0.005,
        shape: (a) => 1 + Math.max(0, Math.cos(a)) * 0.028,
      },
      { y: 0.112, rx: 0.063, rz: 0.078, oz: -0.009 },
      { y: 0.128, rx: 0.024, rz: 0.032, oz: -0.01 },
    ],
    22,
  );
  addSmoothMesh(headGroup, hairCapGeo, bandMat);

  // Crisp, ultra-slim athletic headband ribbon flush along the hairline (subtle coral front accent)
  const headbandGeo = loftSmoothProfile(
    [
      { y: 0.044, rx: 0.088, rz: 0.105, oz: 0.001 },
      { y: 0.056, rx: 0.088, rz: 0.105, oz: 0.0 },
    ],
    22,
    { capBottom: false, capTop: false },
  );
  addSmoothMesh(headGroup, headbandGeo, shortsTrimMat);

  const browShape = new THREE.Shape();
  const arcSegs = 12;
  const span = Math.PI * 0.44;
  for (let i = 0; i <= arcSegs; i++) {
    const a = -span / 2 + (i / arcSegs) * span;
    const x = Math.sin(a) * 0.09;
    const y = Math.cos(a) * 0.107;
    if (i === 0) browShape.moveTo(x, y);
    else browShape.lineTo(x, y);
  }
  for (let i = arcSegs; i >= 0; i--) {
    const a = -span / 2 + (i / arcSegs) * span;
    browShape.lineTo(Math.sin(a) * 0.084, Math.cos(a) * 0.101);
  }
  browShape.closePath();
  const browGeo = new THREE.ExtrudeGeometry(browShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.0015,
    bevelSegments: 2,
  });
  browGeo.rotateX(Math.PI / 2);
  browGeo.translate(0, 0.004, 0);
  browGeo.computeVertexNormals();
  addSmoothMesh(headGroup, browGeo, accentMat, 0, 0.05, 0.002);

  root.add(headGroup);

  // =========================================================================
  // 4. REALISTIC ARMS & POSE-AWARE ARTICULATED HANDS (GRIP / FLAT / NEUTRAL)
  // =========================================================================
  const buildUpperArm = (side: -1 | 1) => {
    const g = new THREE.Group();
    const half = RIG_DIMS.upperArm / 2;

    const armGeo = loftSmoothProfile(
      [
        { y: -half - 0.006, rx: 0.048, rz: 0.049 },
        { y: -half * 0.45, rx: 0.052, rz: 0.054 },
        { y: 0.0, rx: 0.048, rz: 0.05 },
        { y: half * 0.58, rx: 0.042, rz: 0.043 },
        { y: half + 0.004, rx: 0.04, rz: 0.04 },
      ],
      16,
    );
    addSmoothMesh(g, armGeo, bodyMat);

    // SHOULDERS: Seated anatomical 3-head teardrop deltoid wrapping cleanly over the glenohumeral cap
    const deltGeo = loftSmoothProfile(
      [
        { y: -0.056, rx: 0.026, rz: 0.028 },
        { y: -0.036, rx: 0.054, rz: 0.054 },
        { y: -0.004, rx: 0.062, rz: 0.061 },
        { y: 0.036, rx: 0.055, rz: 0.054 },
        { y: 0.082, rx: 0.036, rz: 0.036 },
        { y: 0.11, rx: 0.014, rz: 0.014 },
      ],
      16,
    );
    addMusclePad(g, 'shoulders', deltGeo, side * -0.006, -half + 0.006, 0, 0, 0, side * -0.04);

    // BICEPS: Fusiform anterior upper-arm belly (+Z flexion side), pitched smoothly along arm taper
    const bicepGeo = createAnatomicalMuscle(0.064, RIG_DIMS.upperArm * 0.56, 0.034, {
      topTaper: 0.76,
      botTaper: 0.64,
      crown: 0.02,
      segs: 14,
    });
    addMusclePad(g, 'biceps', bicepGeo, 0, 0.016, 0.038, 0.05, 0, 0);

    // TRICEPS: Horseshoe posterior upper-arm head (-Z extension side)
    const tricepGeo = createAnatomicalMuscle(0.068, RIG_DIMS.upperArm * 0.58, 0.036, {
      topTaper: 0.82,
      botTaper: 0.58,
      crown: -0.1,
      segs: 14,
    });
    addMusclePad(g, 'triceps', tricepGeo, 0, 0.008, -0.038, -0.05, 0, 0);

    return g;
  };

  const buildForearm = (side: -1 | 1) => {
    const g = new THREE.Group();
    const half = RIG_DIMS.forearm / 2;

    // Realistic proximal brachioradialis fullness tapering cleanly to oval wrist
    const faGeo = loftSmoothProfile(
      [
        { y: -half - 0.004, rx: 0.042, rz: 0.041 },
        { y: -half * 0.45, rx: 0.049, rz: 0.046 },
        { y: 0.0, rx: 0.04, rz: 0.037 },
        { y: half * 0.64, rx: 0.031, rz: 0.025 },
        { y: half + 0.006, rx: 0.03, rz: 0.022 },
      ],
      16,
    );
    addSmoothMesh(g, faGeo, bodyMat);

    // FOREARMS: Brachioradialis & flexor contour
    const faMuscleGeo = createAnatomicalMuscle(0.056, RIG_DIMS.forearm * 0.6, 0.032, {
      topTaper: 0.54,
      botTaper: 0.86,
      crown: -0.2,
      segs: 12,
    });
    addMusclePad(g, 'forearms', faMuscleGeo, side * 0.006, -0.024, 0.024);

    return g;
  };

  /**
   * Articulated sculpted athletic hand supporting 'grip' (bar/dumbbell curl),
   * 'flat' (open palm on mat/bench), and 'neutral' (relaxed athletic hand).
   */
  const buildArticulatedHand = (side: -1 | 1) => {
    const g = new THREE.Group();

    // Subtle athletic wristband wrap right at wrist crease
    addSmoothMesh(
      g,
      new THREE.CylinderGeometry(0.031, 0.032, 0.014, 14),
      shortsTrimMat,
      0,
      -0.022,
      0,
    );

    // Smooth sculpted palm & metacarpal pad (fuller natural human proportion)
    const palm = createSmoothRoundedBox(0.068, 0.07, 0.028, 0.011, 2);
    addSmoothMesh(g, palm, bodyMat, 0, 0.014, 0);

    // Finger pivot (rotates smoothly between curled grip vs open flat palm!)
    const fingersPivot = new THREE.Group();
    fingersPivot.position.set(0, 0.046, 0.002);
    const fingerSpecs = [
      { x: side * -0.023, len: 0.052, r: 0.008 }, // index
      { x: side * -0.008, len: 0.058, r: 0.0082 }, // middle
      { x: side * 0.008, len: 0.054, r: 0.0078 }, // ring
      { x: side * 0.022, len: 0.043, r: 0.0072 }, // pinky
    ];
    for (const f of fingerSpecs) {
      const fGeo = new THREE.CapsuleGeometry(f.r, f.len * 0.55, 4, 8);
      addSmoothMesh(fingersPivot, fGeo, bodyMat, f.x, f.len * 0.44, 0);
    }
    g.add(fingersPivot);

    // Opposable thumb pivot
    const thumbPivot = new THREE.Group();
    thumbPivot.position.set(side * -0.031, 0.012, 0.008);
    const thumbGeo = new THREE.CapsuleGeometry(0.0092, 0.028, 4, 8);
    addSmoothMesh(thumbPivot, thumbGeo, bodyMat, 0, 0.02, 0.008, 0.35, 0, side * 0.32);
    g.add(thumbPivot);

    const setPosture = (posture: HandPosture) => {
      if (posture === 'flat') {
        fingersPivot.rotation.x = 0.06;
        thumbPivot.rotation.set(0.08, 0, side * -0.25);
      } else if (posture === 'neutral') {
        fingersPivot.rotation.x = 0.42;
        thumbPivot.rotation.set(0.28, 0, side * 0.08);
      } else {
        // 'grip' — fingers curled snugly around barbell / dumbbell / pull-up bar
        fingersPivot.rotation.x = 1.18;
        thumbPivot.rotation.set(0.62, 0, side * 0.38);
      }
    };
    setPosture('grip');

    return { group: g, setPosture };
  };

  const upperArmL = buildUpperArm(1);
  const upperArmR = buildUpperArm(-1);
  const forearmL = buildForearm(1);
  const forearmR = buildForearm(-1);
  const handCtrlL = buildArticulatedHand(1);
  const handCtrlR = buildArticulatedHand(-1);
  root.add(upperArmL, upperArmR, forearmL, forearmR, handCtrlL.group, handCtrlR.group);

  // =========================================================================
  // 5. REALISTIC LEGS, SEAMLESS KNEES, TWIN-HEAD CALVES & ATHLETIC TRAINERS
  // =========================================================================
  const buildThigh = (side: -1 | 1) => {
    const g = new THREE.Group();
    const half = RIG_DIMS.thigh / 2;

    // Realistic anatomical femur volume tapering smoothly from hip to knee (no hip overhang!)
    const thighGeo = loftSmoothProfile(
      [
        { y: -half - 0.008, rx: 0.078, rz: 0.084 },
        { y: -half * 0.5, rx: 0.076, rz: 0.082 },
        { y: 0.0, rx: 0.068, rz: 0.072 },
        { y: half * 0.58, rx: 0.057, rz: 0.06 },
        { y: half + 0.006, rx: 0.052, rz: 0.054 },
      ],
      18,
    );
    addSmoothMesh(g, thighGeo, bodyMat);

    // Tailored athletic compression short leg sleeve matching pelvis silhouette seamlessly
    const shortLegGeo = loftSmoothProfile(
      [
        { y: -half - 0.01, rx: 0.082, rz: 0.088 },
        { y: -half * 0.48, rx: 0.08, rz: 0.086 },
        { y: -0.022, rx: 0.074, rz: 0.078 },
      ],
      18,
    );
    addSmoothMesh(g, shortLegGeo, shortsMat);

    const hemGeo = loftSmoothProfile(
      [
        { y: -0.036, rx: 0.076, rz: 0.08 },
        { y: -0.016, rx: 0.074, rz: 0.078 },
      ],
      18,
    );
    addSmoothMesh(g, hemGeo, shortsTrimMat);

    // QUADS: Clean teardrop anterior thigh contour pitched to match femur taper (zero clipping!)
    const quadGeo = createAnatomicalMuscle(0.094, RIG_DIMS.thigh * 0.46, 0.036, {
      topTaper: 0.84,
      botTaper: 0.64,
      crown: 0.06,
      segs: 16,
    });
    addMusclePad(g, 'quads', quadGeo, side * 0.004, 0.076, 0.055, 0.09, 0, 0);

    // HAMSTRINGS: Smooth posterior thigh belly pitched cleanly along rear femur contour
    const hamGeo = createAnatomicalMuscle(0.088, RIG_DIMS.thigh * 0.45, 0.034, {
      topTaper: 0.82,
      botTaper: 0.64,
      crown: -0.06,
      segs: 16,
    });
    addMusclePad(g, 'hamstrings', hamGeo, 0, 0.072, -0.054, -0.09, 0, 0);

    return g;
  };

  const buildShin = (side: -1 | 1) => {
    const g = new THREE.Group();
    const half = RIG_DIMS.shin / 2;

    // Anatomical lower leg: tibial plateau -> high gastrocnemius -> slender Achilles tendon -> ankle
    const shinGeo = loftSmoothProfile(
      [
        { y: -half - 0.006, rx: 0.053, rz: 0.055 },
        { y: -half * 0.48, rx: 0.058, rz: 0.066, oz: -0.008 },
        { y: -0.02, rx: 0.051, rz: 0.058, oz: -0.006 },
        { y: half * 0.45, rx: 0.037, rz: 0.042, oz: -0.002 },
        { y: half * 0.82, rx: 0.034, rz: 0.039 },
        { y: half + 0.006, rx: 0.037, rz: 0.042 },
      ],
      18,
    );
    addSmoothMesh(g, shinGeo, bodyMat);

    // Athletic crew sock rising cleanly out of the trainer collar
    const sockGeo = loftSmoothProfile(
      [
        { y: half * 0.48, rx: 0.039, rz: 0.044 },
        { y: half * 0.82, rx: 0.038, rz: 0.043 },
        { y: half + 0.008, rx: 0.041, rz: 0.045 },
      ],
      16,
    );
    addSmoothMesh(g, sockGeo, sockMat);
    // Subtle twin athletic sock collar stripes
    addSmoothMesh(
      g,
      new THREE.TorusGeometry(0.04, 0.0035, 6, 16),
      shoeSoleMat,
      0,
      half * 0.56,
      0,
      Math.PI / 2,
    );

    // CALVES: Realistic twin-headed gastrocnemius relief tapering into Achilles tendon
    for (const headSide of [-1, 1]) {
      const calfHead = createAnatomicalMuscle(0.052, RIG_DIMS.shin * 0.46, 0.042, {
        topTaper: 0.78,
        botTaper: 0.4,
        crown: -0.2,
        segs: 12,
      });
      addMusclePad(
        g,
        'calves',
        calfHead,
        headSide * 0.018 + side * 0.002,
        -0.06,
        -0.04,
        0,
        headSide * -0.14,
        0,
      );
    }

    return g;
  };

  const thighL = buildThigh(1);
  const thighR = buildThigh(-1);
  const shinL = buildShin(1);
  const shinR = buildShin(-1);
  root.add(thighL, thighR, shinL, shinR);

  // =========================================================================
  // 6. SEAMLESS ROUNDED ANATOMICAL JOINTS & SCULPTED ATHLETIC TRAINING SHOES
  // =========================================================================
  const makeSmoothJoint = (r: number) => {
    const m = addSmoothMesh(root, new THREE.SphereGeometry(r, 14, 10), bodyMat);
    return m;
  };

  const shoulderJointL = makeSmoothJoint(0.044);
  const shoulderJointR = makeSmoothJoint(0.044);
  const elbowJointL = makeSmoothJoint(0.041);
  const elbowJointR = makeSmoothJoint(0.041);
  const kneeJointL = makeSmoothJoint(0.053);
  const kneeJointR = makeSmoothJoint(0.053);

  // Realistic Contoured Athletic Training Shoe (rocker midsole, sculpted knit upper, laces, heel counter)
  const makeAthleticShoe = () => {
    const g = new THREE.Group();
    const L = RIG_DIMS.footLen;

    // Outsole rubber tread layer
    addSmoothMesh(
      g,
      createSmoothRoundedBox(0.1, 0.012, L * 1.04, 0.004, 2),
      bandMat,
      0,
      0.006,
      0.06,
    );
    // Cushioned sculpted EVA foam midsole rocker
    addSmoothMesh(
      g,
      createSmoothRoundedBox(0.102, 0.026, L * 1.03, 0.009, 3),
      shoeSoleMat,
      0,
      0.022,
      0.058,
    );
    // Coral heel stabilizer clip wrapping heel midsole
    addSmoothMesh(
      g,
      createSmoothRoundedBox(0.106, 0.018, 0.072, 0.006, 2),
      accentMat,
      0,
      0.024,
      -0.01,
    );
    // Contoured knit upper shoe body
    addSmoothMesh(
      g,
      createSmoothRoundedBox(0.09, 0.048, L * 0.86, 0.016, 3),
      shoeUpperMat,
      0,
      0.05,
      0.05,
    );
    // Tapered rounded toe box
    addSmoothMesh(
      g,
      createSmoothRoundedBox(0.082, 0.03, 0.076, 0.014, 3),
      shoeUpperMat,
      0,
      0.041,
      0.132,
      0.16,
    );
    // Padded ankle collar + raised tongue + 3 subtle horizontal lace bars
    addSmoothMesh(
      g,
      createSmoothRoundedBox(0.084, 0.028, 0.072, 0.009, 2),
      shortsTrimMat,
      0,
      0.072,
      0.005,
      -0.12,
    );
    for (let i = 0; i < 3; i++) {
      addSmoothMesh(
        g,
        new THREE.CapsuleGeometry(0.0035, 0.032, 3, 6),
        shoeSoleMat,
        0,
        0.072 - i * 0.007,
        0.062 + i * 0.022,
        0,
        0,
        Math.PI / 2,
      );
    }

    root.add(g);
    return g;
  };

  const shoeL = makeAthleticShoe();
  const shoeR = makeAthleticShoe();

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
  const headFwdVec = new THREE.Vector3();

  const updatePose = (pose: RigPose): SolvedRigJoints => {
    spineDir.subVectors(pose.ribcage, pose.pelvis).normalize();
    _v2.copy(pose.torsoRight).normalize();

    shoulderL
      .copy(pose.ribcage)
      .addScaledVector(spineDir, -0.032)
      .addScaledVector(_v2, -RIG_DIMS.shoulderHalfWidth);
    shoulderR
      .copy(pose.ribcage)
      .addScaledVector(spineDir, -0.032)
      .addScaledVector(_v2, RIG_DIMS.shoulderHalfWidth);
    hipL.copy(pose.pelvis).addScaledVector(_v2, -RIG_DIMS.hipHalfWidth);
    hipR.copy(pose.pelvis).addScaledVector(_v2, RIG_DIMS.hipHalfWidth);

    neckPos.copy(pose.ribcage).addScaledVector(spineDir, 0.02);
    neckTop.copy(pose.head).addScaledVector(spineDir, -0.045);

    // Solve exact 2-bone IK for both arms and both legs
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

    // Connected Neck & Head (supports natural independent gaze via pose.headForward!)
    orientBetween(neckGroup, neckPos, neckTop, pose.torsoForward, 0.13);
    headGroup.position.copy(pose.head);
    if (pose.headForward && pose.headForward.lengthSq() > 1e-4) {
      headFwdVec.copy(pose.headForward).normalize();
      _yAxis.copy(spineDir);
      // Orthogonalize gaze against cervical axis cleanly
      _zAxis.copy(headFwdVec);
      _xAxis.crossVectors(_yAxis, _zAxis);
      if (_xAxis.lengthSq() < 1e-4) {
        _xAxis.copy(_v2).negate();
      }
      _xAxis.normalize();
      _yAxis.crossVectors(_zAxis, _xAxis).normalize();
      _mat4.makeBasis(_xAxis, _yAxis, _zAxis);
      headGroup.quaternion.setFromRotationMatrix(_mat4);
    } else {
      headGroup.quaternion.copy(torsoGroup.quaternion);
    }

    // Arms: biceps face OPPOSITE elbowPole (flexion side)
    armFlexDirL.copy(pose.elbowPoleL).negate();
    armFlexDirR.copy(pose.elbowPoleR).negate();
    orientBetween(upperArmL, shoulderL, elbowL, armFlexDirL, RIG_DIMS.upperArm);
    orientBetween(upperArmR, shoulderR, elbowR, armFlexDirR, RIG_DIMS.upperArm);
    orientBetween(forearmL, elbowL, pose.handL, armFlexDirL, RIG_DIMS.forearm);
    orientBetween(forearmR, elbowR, pose.handR, armFlexDirR, RIG_DIMS.forearm);

    // Pose-aware sculpted athletic hands
    handCtrlL.setPosture(pose.handPostureL ?? 'grip');
    handCtrlR.setPosture(pose.handPostureR ?? 'grip');
    handTipL.subVectors(pose.handL, elbowL).normalize().multiplyScalar(0.06).add(pose.handL);
    handTipR.subVectors(pose.handR, elbowR).normalize().multiplyScalar(0.06).add(pose.handR);
    orientBetween(handCtrlL.group, pose.handL, handTipL, armFlexDirL);
    orientBetween(handCtrlR.group, pose.handR, handTipR, armFlexDirR);
    handCtrlL.group.position.copy(pose.handL);
    handCtrlR.group.position.copy(pose.handR);

    // Legs: quads face TOWARD kneePole
    legFrontDirL.copy(pose.kneePoleL);
    legFrontDirR.copy(pose.kneePoleR);
    orientBetween(thighL, hipL, kneeL, legFrontDirL, RIG_DIMS.thigh);
    orientBetween(thighR, hipR, kneeR, legFrontDirR, RIG_DIMS.thigh);
    orientBetween(shinL, kneeL, pose.footL, legFrontDirL, RIG_DIMS.shin);
    orientBetween(shinR, kneeR, pose.footR, legFrontDirR, RIG_DIMS.shin);

    // Seamless anatomical joints
    shoulderJointL.position.copy(shoulderL);
    shoulderJointR.position.copy(shoulderR);
    elbowJointL.position.copy(elbowL);
    elbowJointR.position.copy(elbowR);
    kneeJointL.position.copy(kneeL);
    kneeJointR.position.copy(kneeR);

    // Athletic trainers grounded cleanly or pitched to exercise foot angle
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
  const primaryColor = new THREE.Color('#EB5238');
  const primaryEmissive = new THREE.Color('#CC371E');
  const secondaryColor = new THREE.Color('#E69E28');
  const secondaryEmissive = new THREE.Color('#AD6E0B');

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
        mat.emissiveIntensity = 0.2 + pulse01 * 0.3;
      } else if (sSet.has(id)) {
        mat.color.copy(secondaryColor);
        mat.emissive.copy(secondaryEmissive);
        mat.emissiveIntensity = 0.1 + pulse01 * 0.14;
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
