import * as THREE from 'three';
import type { MuscleZoneId } from '@/reboot/workout/exerciseTypes';
import { createSmoothRoundedBox, loftSmoothProfile, smoothMat } from '@/reboot/studio3d/sculptKit';

/**
 * Exact anatomical lengths (meters scale, realistic ~1.80m athletic proportions)
 */
export const RIG_DIMS = {
  upperArm: 0.29,
  forearm: 0.27,
  thigh: 0.42,
  shin: 0.41,
  shoulderHalfWidth: 0.196,
  hipHalfWidth: 0.098,
  torsoHeight: 0.45,
  neckLen: 0.11,
  footLen: 0.225,
} as const;

export type HandPosture = 'grip' | 'flat' | 'neutral' | 'fist';

export type RigPose = {
  pelvis: THREE.Vector3;
  ribcage: THREE.Vector3;
  head: THREE.Vector3;
  /** Optional mid-lumbar spine point for authentic spinal flexion/extension/C-curves */
  spineMid?: THREE.Vector3;
  /** Unit-ish vector pointing out from the front of the chest */
  torsoForward: THREE.Vector3;
  /** Unit-ish vector pointing toward the figure's RIGHT (-X in default facing +Z) */
  torsoRight: THREE.Vector3;
  /** Optional independent pelvis forward/right for authentic thoracic twist (Russian Twist, Open Book, Woodchopper) */
  pelvisForward?: THREE.Vector3;
  pelvisRight?: THREE.Vector3;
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
  /** Optional hand posture overrides ('grip' for bars/bells, 'flat' for floor/bench support, 'neutral', 'fist') */
  handPostureL?: HandPosture;
  handPostureR?: HandPosture;
  /** Optional finger pointing direction for flat/support hands */
  handForwardL?: THREE.Vector3;
  handForwardR?: THREE.Vector3;
  /** Optional outward surface normal supporting flat palms (default +Y on horizontal surfaces) */
  handPalmNormalL?: THREE.Vector3;
  handPalmNormalR?: THREE.Vector3;
  /** Optional forearm/wrist roll in radians around forearm axis (pronation / neutral / supination) */
  handRollL?: number;
  handRollR?: number;
  /** Optional world-space bar/handle grip axis (aligns closed palm & curled fingers cleanly around the bar) */
  handGripAxisL?: THREE.Vector3;
  handGripAxisR?: THREE.Vector3;
  /** Optional clavicular/scapular elevation in meters (-0.035..+0.055) for shrugs, dead hangs, overhead reach */
  shoulderLiftL?: number;
  shoulderLiftR?: number;
  /** Optional scapular protraction/retraction in meters (-0.035..+0.045) for rows, dips, push-up plus */
  shoulderProtractL?: number;
  shoulderProtractR?: number;
};

export type SolvedRigJoints = {
  pelvis: THREE.Vector3;
  spineMid: THREE.Vector3;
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
    showHighlight?: boolean,
  ) => void;
};

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _u = new THREE.Vector3();
const _p = new THREE.Vector3();
const _xAxis = new THREE.Vector3();
const _yAxis = new THREE.Vector3();
const _zAxis = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _rollQuat = new THREE.Quaternion();
const _upLocal = new THREE.Vector3(0, 1, 0);

/**
 * Computes a twist-free anatomical anterior direction for a 2-bone limb using its
 * true geometric bend plane blended smoothly with the pole hint near full extension.
 * Eliminates 180-degree quaternion pops when limbs pass near the pole axis.
 */
function computeAnatomicalLimbForward(
  root: THREE.Vector3,
  mid: THREE.Vector3,
  end: THREE.Vector3,
  poleHint: THREE.Vector3,
  bendSign: 1 | -1,
  fallbackRef: THREE.Vector3,
  out: THREE.Vector3,
): THREE.Vector3 {
  // True geometric bend bisector: points into flexion crease (+1 = arm biceps, -1 = leg quads)
  _v3.subVectors(root, mid);
  if (_v3.lengthSq() > 1e-8) _v3.normalize();
  _v4.subVectors(end, mid);
  if (_v4.lengthSq() > 1e-8) _v4.normalize();
  _v3.add(_v4).multiplyScalar(bendSign);
  const bendLen = _v3.length();

  // Orthogonalized pole hint against chord (end - root)
  _u.subVectors(end, root);
  if (_u.lengthSq() < 1e-8) _u.set(0, -1, 0);
  else _u.normalize();

  _p.copy(poleHint).multiplyScalar(-bendSign);
  _p.addScaledVector(_u, -_p.dot(_u));
  if (_p.lengthSq() < 1e-4) {
    _p.copy(fallbackRef).addScaledVector(_u, -fallbackRef.dot(_u));
    if (_p.lengthSq() < 1e-4) {
      _p.set(0, 0, 1).addScaledVector(_u, -_u.z);
      if (_p.lengthSq() < 1e-4) _p.set(1, 0, 0);
    }
  }
  _p.normalize();

  if (bendLen <= 0.05) {
    return out.copy(_p);
  }
  _v3.divideScalar(bendLen);
  // Smoothstep blend between pole hint (straight limb) and exact geometric bend plane (bent limb)
  const t = THREE.MathUtils.clamp((bendLen - 0.05) / 0.28, 0, 1);
  const w = t * t * (3 - 2 * t);
  out.copy(_p).lerp(_v3, w);
  if (out.lengthSq() < 1e-6) out.copy(_v3);
  else out.normalize();
  return out;
}

/**
 * Clamps a limb target smoothly within anatomical bone length (L1 + L2) so forearms
 * and shins never stretch past 100% bone length.
 */
function clampTargetToReach(
  root: THREE.Vector3,
  target: THREE.Vector3,
  maxReach: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  _v1.subVectors(target, root);
  const dist = _v1.length();
  if (dist > maxReach && dist > 1e-5) {
    return out.copy(root).addScaledVector(_v1, maxReach / dist);
  }
  return out.copy(target);
}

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
      { y: -hh, rx: rx * 0.2, rz: rz * 0.16 },
      { y: -hh * 0.72, rx: rx * botTaper, rz: rz * 0.76 },
      { y: -hh * 0.25, rx: rx * 0.94, rz: rz * 0.96 },
      { y: hh * crown, rx: rx, rz: rz },
      { y: hh * 0.58, rx: rx * topTaper, rz: rz * 0.84 },
      { y: hh, rx: rx * 0.2, rz: rz * 0.16 },
    ],
    segs,
  );
}

/**
 * Creates "Forma 4.0" — Super Habits' commercial-grade, smooth-shaded anatomical studio
 * athlete rig featuring:
 * - Multi-segment articulated spine (Pelvis -> Lumbar/Abdomen -> Thoracic Ribcage -> Neck -> Head)
 * - Independent pelvic & thoracic rotation for true spinal twist & flexion/extension
 * - Clavicular/scapular elevation & protraction for shrugs, dead hangs, rows, and lockouts
 * - 15 anatomically sculpted muscle zones (chest, back, traps, lower_back, shoulders,
 *   biceps, triceps, forearms, core, obliques, glutes, quads, hamstrings, adductors, calves)
 * - Pose-aware gripping/flat/neutral/fist hands with forearm pronation/supination roll
 * - Refined cranial/facial anatomy, sternocleidomastoid neck tendons, tailored compression
 *   shorts, seamless joint transitions, and contoured athletic cross-trainers.
 */
export function buildFormaRig(isDarkTheme: boolean): FormaRig {
  const root = new THREE.Group();

  // Calibrated warm satin-matte studio sculpture materials
  const bodyHex = isDarkTheme ? '#E4DBCC' : '#ECE3D5';
  const bodyToneHex = isDarkTheme ? '#D6CCB9' : '#DFD4C2';
  const shortsHex = '#1F263A';
  const shortsTrimHex = '#313C58';
  const shortsStripeHex = '#E0553A';
  const shoeUpperHex = '#252E45';
  const shoeSoleHex = '#F2ECE2';
  const sockHex = '#323D58';
  const accentHex = '#E4573B';
  const bandHex = '#191E2E';

  const bodyMat = smoothMat(bodyHex, 0.58, 0.04);
  const bodyToneMat = smoothMat(bodyToneHex, 0.64, 0.04);
  const shortsMat = smoothMat(shortsHex, 0.76, 0.05);
  const shortsTrimMat = smoothMat(shortsTrimHex, 0.66, 0.07);
  const shortsStripeMat = smoothMat(shortsStripeHex, 0.54, 0.1);
  const shoeUpperMat = smoothMat(shoeUpperHex, 0.7, 0.06);
  const shoeSoleMat = smoothMat(shoeSoleHex, 0.74, 0.03);
  const sockMat = smoothMat(sockHex, 0.82, 0.02);
  const accentMat = smoothMat(accentHex, 0.52, 0.12);
  const bandMat = smoothMat(bandHex, 0.72, 0.08);

  const allMuscleIds: MuscleZoneId[] = [
    'chest',
    'back',
    'traps',
    'lower_back',
    'shoulders',
    'biceps',
    'triceps',
    'forearms',
    'core',
    'obliques',
    'glutes',
    'quads',
    'hamstrings',
    'adductors',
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
      roughness: id === 'glutes' ? 0.74 : 0.56,
      metalness: 0.05,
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
  // 1A. LOWER TORSO / LUMBAR MUSCLE GROUP (Pelvis -> SpineMid)
  // Body volume is rendered seamlessly by the continuous spline-deformed torsoShellMesh below!
  // =========================================================================
  const abdomenGroup = new THREE.Group();

  // CORE: Sculpted cohesive Rectus Abdominis columns with subtle tendinous intersections (body-hugging)
  const abRows = [
    { y: 0.072, w: 0.068, h: 0.056, z: 0.089 },
    { y: 0.014, w: 0.064, h: 0.058, z: 0.085 },
    { y: -0.048, w: 0.056, h: 0.066, z: 0.084 },
  ];
  for (const row of abRows) {
    for (const side of [-1, 1]) {
      const abGeo = createAnatomicalMuscle(row.w, row.h, 0.011, {
        topTaper: 0.9,
        botTaper: 0.88,
        segs: 12,
      });
      addMusclePad(abdomenGroup, 'core', abGeo, side * 0.032, row.y, row.z, 0.04, side * 0.14, 0);
    }
  }

  // OBLIQUES: Sweeping External Obliques framing the athletic waist V-taper
  for (const side of [-1, 1]) {
    const obGeo = createAnatomicalMuscle(0.064, 0.18, 0.018, {
      topTaper: 0.88,
      botTaper: 0.72,
      segs: 12,
    });
    addMusclePad(
      abdomenGroup,
      'obliques',
      obGeo,
      side * 0.104,
      0.014,
      0.038,
      0,
      side * 0.92,
      side * 0.04,
    );
  }

  // LOWER BACK: Paired Lumbar Erector Spinae columns flanking the spinal groove
  for (const side of [-1, 1]) {
    const erectorGeo = createAnatomicalMuscle(0.048, 0.185, 0.018, {
      topTaper: 0.76,
      botTaper: 0.82,
      segs: 12,
    });
    addMusclePad(
      abdomenGroup,
      'lower_back',
      erectorGeo,
      side * 0.042,
      0.012,
      -0.079,
      -0.04,
      side * -0.18,
      0,
    );
  }

  root.add(abdomenGroup);

  // =========================================================================
  // 1B. UPPER TORSO / THORACIC MUSCLE GROUP (SpineMid -> Ribcage)
  // =========================================================================
  const thoraxGroup = new THREE.Group();

  // Subtle sculpted clavicle collarbones along upper chest line
  for (const side of [-1, 1]) {
    const clavGeo = new THREE.CapsuleGeometry(0.01, 0.115, 4, 10);
    clavGeo.rotateZ(Math.PI / 2 + side * -0.09);
    addSmoothMesh(thoraxGroup, clavGeo, bodyMat, side * 0.088, 0.106, 0.078, 0, side * -0.22, 0);
  }

  // CHEST: Broad sculpted Pectoralis Major (full sternocostal & clavicular fan hugging ribcage)
  for (const side of [-1, 1]) {
    const pecGeo = loftSmoothProfile(
      [
        { y: -0.066, rx: 0.072, rz: 0.005 },
        { y: -0.032, rx: 0.098, rz: 0.017 },
        { y: 0.012, rx: 0.102, rz: 0.02 },
        { y: 0.052, rx: 0.09, rz: 0.016 },
        { y: 0.082, rx: 0.058, rz: 0.006 },
      ],
      18,
    );
    addMusclePad(
      thoraxGroup,
      'chest',
      pecGeo,
      side * 0.082,
      0.046,
      0.092,
      0.05,
      side * 0.29,
      side * -0.06,
    );
  }

  // OBLIQUES (Upper Serratus Anterior rib digitations wrapping below lateral pecs)
  for (const side of [-1, 1]) {
    const serrGeo = createAnatomicalMuscle(0.052, 0.096, 0.013, {
      topTaper: 0.8,
      botTaper: 0.72,
      segs: 10,
    });
    addMusclePad(
      thoraxGroup,
      'obliques',
      serrGeo,
      side * 0.146,
      -0.034,
      0.032,
      0.08,
      side * 1.15,
      side * -0.1,
    );
  }

  // TRAPS: Dedicated Upper & Middle Trapezius diamond hood (conformed flush to upper back/collar)
  const trapsPivot = new THREE.Group();
  const trapGeo = loftSmoothProfile(
    [
      { y: -0.084, rx: 0.032, rz: 0.005 },
      { y: -0.016, rx: 0.088, rz: 0.014 },
      { y: 0.044, rx: 0.128, rz: 0.017 },
      { y: 0.092, rx: 0.064, rz: 0.012 },
      { y: 0.116, rx: 0.038, rz: 0.005 },
    ],
    16,
  );
  addMusclePad(trapsPivot, 'traps', trapGeo, 0, 0.08, -0.073, 0.19, 0, 0);
  // Paired upper-trap ridge slopes bridging neck smoothly downward to acromion
  for (const side of [-1, 1]) {
    const upperTrap = createAnatomicalMuscle(0.05, 0.106, 0.02, {
      topTaper: 0.62,
      botTaper: 0.78,
      segs: 12,
    });
    addMusclePad(
      trapsPivot,
      'traps',
      upperTrap,
      side * 0.082,
      0.12,
      -0.018,
      0.14,
      side * -0.18,
      side * 0.96,
    );
  }
  thoraxGroup.add(trapsPivot);

  // BACK: Sweeping Latissimus Dorsi wings + Teres Major / Rhomboid mid-back relief (body-hugging)
  for (const side of [-1, 1]) {
    const latGeo = loftSmoothProfile(
      [
        { y: -0.114, rx: 0.026, rz: 0.004 },
        { y: -0.036, rx: 0.068, rz: 0.013 },
        { y: 0.044, rx: 0.086, rz: 0.015 },
        { y: 0.098, rx: 0.068, rz: 0.012 },
        { y: 0.12, rx: 0.03, rz: 0.004 },
      ],
      16,
    );
    addMusclePad(
      thoraxGroup,
      'back',
      latGeo,
      side * 0.09,
      -0.016,
      -0.075,
      -0.05,
      side * -0.44,
      side * -0.14,
    );
    // Mid-back rhomboid / infraspinatus scapular contour
    const rhombGeo = createAnatomicalMuscle(0.064, 0.092, 0.011, {
      topTaper: 0.8,
      botTaper: 0.7,
      segs: 12,
    });
    addMusclePad(
      thoraxGroup,
      'back',
      rhombGeo,
      side * 0.062,
      0.04,
      -0.087,
      0.05,
      side * -0.22,
      side * -0.08,
    );
  }

  root.add(thoraxGroup);

  // =========================================================================
  // 2. PELVIS & TAILORED ATHLETIC COMPRESSION SHORTS (Contoured to Hip Sockets!)
  // =========================================================================
  const pelvisGroup = new THREE.Group();

  const pelvisGeo = loftSmoothProfile(
    [
      // Tapered pelvic floor/crotch sitting cleanly at hip-socket level so deep squats never bulge out a box
      { y: -0.074, rx: 0.142, rz: 0.088, oz: -0.002 },
      { y: -0.032, rx: 0.166, rz: 0.102, oz: -0.002 },
      { y: 0.022, rx: 0.156, rz: 0.101 },
      { y: 0.06, rx: 0.142, rz: 0.096 },
      { y: 0.084, rx: 0.135, rz: 0.093 },
    ],
    22,
  );
  addSmoothMesh(pelvisGroup, pelvisGeo, shortsMat);

  // Smooth elastic compression waistband + signature coral front tab
  const waistbandGeo = loftSmoothProfile(
    [
      { y: 0.048, rx: 0.146, rz: 0.101 },
      { y: 0.065, rx: 0.145, rz: 0.1 },
      { y: 0.082, rx: 0.14, rz: 0.097 },
    ],
    22,
  );
  addSmoothMesh(pelvisGroup, waistbandGeo, shortsTrimMat);
  addSmoothMesh(
    pelvisGroup,
    createSmoothRoundedBox(0.038, 0.016, 0.012, 0.004, 2),
    shortsStripeMat,
    0,
    0.065,
    0.099,
  );

  // GLUTES: Anatomically contoured Gluteus Maximus + upper-lateral Gluteus Medius (integrated cleanly)
  for (const side of [-1, 1]) {
    const gluteGeo = loftSmoothProfile(
      [
        { y: -0.062, rx: 0.048, rz: 0.01 },
        { y: -0.018, rx: 0.074, rz: 0.024 },
        { y: 0.026, rx: 0.07, rz: 0.022 },
        { y: 0.06, rx: 0.044, rz: 0.009 },
      ],
      16,
    );
    addMusclePad(
      pelvisGroup,
      'glutes',
      gluteGeo,
      side * 0.066,
      -0.014,
      -0.082,
      -0.06,
      side * -0.18,
      0,
    );
    // Lateral Gluteus Medius shelf
    const gMedGeo = createAnatomicalMuscle(0.058, 0.068, 0.014, {
      topTaper: 0.82,
      botTaper: 0.74,
      segs: 12,
    });
    addMusclePad(pelvisGroup, 'glutes', gMedGeo, side * 0.132, 0.016, -0.042, 0, side * -1.05, 0);
  }

  root.add(pelvisGroup);

  // =========================================================================
  // 3. ANATOMICAL NECK (WITH STERNOCLEIDOMASTOID TENDONS) & SCULPTED ATHLETE HEAD
  // =========================================================================
  const neckGroup = new THREE.Group();
  const neckGeo = loftSmoothProfile(
    [
      { y: -0.076, rx: 0.063, rz: 0.058 },
      { y: -0.028, rx: 0.052, rz: 0.051 },
      { y: 0.022, rx: 0.048, rz: 0.049 },
      { y: 0.064, rx: 0.047, rz: 0.048 },
    ],
    16,
  );
  addSmoothMesh(neckGroup, neckGeo, bodyMat);
  // Subtle sternocleidomastoid V-tendon ridges
  for (const side of [-1, 1]) {
    const scmGeo = new THREE.CapsuleGeometry(0.011, 0.086, 3, 8);
    addSmoothMesh(neckGroup, scmGeo, bodyMat, side * 0.026, -0.012, 0.036, -0.22, 0, side * 0.24);
  }
  root.add(neckGroup);

  const headGroup = new THREE.Group();
  const headGeo = loftSmoothProfile(
    [
      { y: -0.104, rx: 0.024, rz: 0.032, oz: 0.032 },
      {
        y: -0.078,
        rx: 0.056,
        rz: 0.074,
        oz: 0.02,
        shape: (a) => 1 + Math.pow(Math.max(0, Math.cos(a)), 3) * 0.09,
      },
      {
        y: -0.042,
        rx: 0.074,
        rz: 0.088,
        oz: 0.012,
        shape: (a) => 1 + Math.pow(Math.max(0, Math.cos(a)), 4) * 0.06,
      },
      {
        y: -0.008,
        rx: 0.082,
        rz: 0.095,
        oz: 0.008,
        shape: (a) => {
          const nose = Math.pow(Math.max(0, Math.cos(a)), 10);
          const cheek = Math.pow(Math.abs(Math.sin(a)) * Math.max(0, Math.cos(a)), 1.5);
          return 1 + nose * 0.175 + cheek * 0.045;
        },
      },
      {
        y: 0.016,
        rx: 0.082,
        rz: 0.096,
        oz: 0.004,
        shape: (a) => {
          const noseBridge = Math.pow(Math.max(0, Math.cos(a)), 14);
          const orbits = Math.pow(Math.max(0, Math.cos(a)), 2) * (1 - noseBridge);
          return 1 + noseBridge * 0.095 - orbits * 0.038;
        },
      },
      {
        y: 0.036,
        rx: 0.084,
        rz: 0.1,
        oz: 0.004,
        shape: (a) => 1 + Math.pow(Math.max(0, Math.cos(a)), 2.5) * 0.048,
      },
      { y: 0.072, rx: 0.081, rz: 0.097, oz: -0.005 },
      { y: 0.104, rx: 0.062, rz: 0.076, oz: -0.01 },
      { y: 0.122, rx: 0.024, rz: 0.03, oz: -0.01 },
    ],
    22,
  );
  addSmoothMesh(headGroup, headGeo, bodyMat);

  for (const side of [-1, 1]) {
    const earGeo = createSmoothRoundedBox(0.016, 0.046, 0.024, 0.007, 2);
    addSmoothMesh(headGroup, earGeo, bodyToneMat, side * 0.084, -0.006, -0.008, 0, side * -0.18, 0);
  }

  const hairCapGeo = loftSmoothProfile(
    [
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
  // 4. REALISTIC ARMS & ROLLABLE POSE-AWARE ARTICULATED HANDS
  // =========================================================================
  const buildUpperArm = (side: -1 | 1) => {
    const g = new THREE.Group();
    const half = RIG_DIMS.upperArm / 2;

    const armGeo = loftSmoothProfile(
      [
        { y: -half - 0.006, rx: 0.049, rz: 0.05 },
        { y: -half * 0.45, rx: 0.053, rz: 0.055 },
        { y: 0.0, rx: 0.049, rz: 0.051 },
        { y: half * 0.58, rx: 0.043, rz: 0.044 },
        { y: half + 0.004, rx: 0.041, rz: 0.041 },
      ],
      16,
    );
    addSmoothMesh(g, armGeo, bodyMat);

    // SHOULDERS: Broad 3-head anatomical deltoid cap wrapping smoothly over glenohumeral joint
    const deltGeo = loftSmoothProfile(
      [
        { y: -0.058, rx: 0.032, rz: 0.033 },
        { y: -0.032, rx: 0.056, rz: 0.056 },
        { y: 0.004, rx: 0.061, rz: 0.06 },
        { y: 0.046, rx: 0.054, rz: 0.053 },
        { y: 0.096, rx: 0.036, rz: 0.035 },
        { y: 0.124, rx: 0.014, rz: 0.014 },
      ],
      18,
    );
    addMusclePad(g, 'shoulders', deltGeo, side * -0.006, -half + 0.016, 0, 0, 0, side * -0.02);

    // BICEPS: Full-length anterior upper-arm belly blending smoothly into upper arm contour
    const bicepGeo = createAnatomicalMuscle(0.074, RIG_DIMS.upperArm * 0.68, 0.028, {
      topTaper: 0.78,
      botTaper: 0.66,
      crown: 0.04,
      segs: 16,
    });
    addMusclePad(g, 'biceps', bicepGeo, 0, 0.018, 0.038, 0.04, 0, 0);

    // TRICEPS: Full-length horseshoe posterior upper-arm head (lateral + long head)
    const tricepGeo = createAnatomicalMuscle(0.078, RIG_DIMS.upperArm * 0.68, 0.03, {
      topTaper: 0.84,
      botTaper: 0.58,
      crown: -0.08,
      segs: 16,
    });
    addMusclePad(g, 'triceps', tricepGeo, 0, 0.012, -0.038, -0.04, 0, 0);

    return g;
  };

  const buildForearm = (side: -1 | 1) => {
    const g = new THREE.Group();
    // Forearm mesh spans elbow -> wrist (0.232m); wrist -> palm grip center is 0.038m inside handCtrl
    const half = 0.232 / 2;

    const faGeo = loftSmoothProfile(
      [
        { y: -half - 0.004, rx: 0.043, rz: 0.043 },
        { y: -half * 0.45, rx: 0.049, rz: 0.046 },
        { y: 0.0, rx: 0.04, rz: 0.037 },
        { y: half * 0.64, rx: 0.03, rz: 0.024 },
        { y: half + 0.006, rx: 0.028, rz: 0.022 },
      ],
      16,
    );
    addSmoothMesh(g, faGeo, bodyMat);

    // FOREARMS: Brachioradialis & flexor/extensor contour (local -X is lateral for Left arm)
    const faMuscleGeo = createAnatomicalMuscle(0.054, 0.232 * 0.66, 0.028, {
      topTaper: 0.54,
      botTaper: 0.88,
      crown: -0.2,
      segs: 12,
    });
    addMusclePad(g, 'forearms', faMuscleGeo, side * -0.005, -0.02, 0.022);

    return g;
  };

  const buildArticulatedHand = (side: -1 | 1) => {
    const g = new THREE.Group();
    // Inner offset group lets grip/fist hands center the curled palm hollow right on (0,0,0) = bar/handle!
    const handBody = new THREE.Group();
    g.add(handBody);

    // Performance athletic wristband at wrist base
    addSmoothMesh(
      handBody,
      new THREE.CylinderGeometry(0.029, 0.03, 0.015, 14),
      shortsTrimMat,
      0,
      -0.016,
      0,
    );

    const palm = createSmoothRoundedBox(0.068, 0.068, 0.026, 0.011, 2);
    addSmoothMesh(handBody, palm, bodyMat, 0, 0.02, 0);

    const fingersPivot = new THREE.Group();
    fingersPivot.position.set(0, 0.05, 0.002);
    const fingerSpecs = [
      { x: side * -0.023, len: 0.05, r: 0.0078 },
      { x: side * -0.008, len: 0.056, r: 0.008 },
      { x: side * 0.008, len: 0.052, r: 0.0076 },
      { x: side * 0.022, len: 0.042, r: 0.007 },
    ];
    for (const f of fingerSpecs) {
      const fGeo = new THREE.CapsuleGeometry(f.r, f.len * 0.55, 4, 8);
      addSmoothMesh(fingersPivot, fGeo, bodyMat, f.x, f.len * 0.44, 0);
    }
    handBody.add(fingersPivot);

    const thumbPivot = new THREE.Group();
    thumbPivot.position.set(side * -0.031, 0.016, 0.008);
    const thumbGeo = new THREE.CapsuleGeometry(0.0088, 0.028, 4, 8);
    addSmoothMesh(thumbPivot, thumbGeo, bodyMat, 0, 0.02, 0.008, 0.35, 0, side * 0.32);
    handBody.add(thumbPivot);

    const setPosture = (posture: HandPosture) => {
      if (posture === 'flat') {
        handBody.position.set(0, 0.012, 0);
        fingersPivot.rotation.x = 0.04;
        thumbPivot.rotation.set(0.06, 0, side * -0.28);
      } else if (posture === 'neutral') {
        handBody.position.set(0, -0.026, -0.004);
        fingersPivot.rotation.x = 0.48;
        thumbPivot.rotation.set(0.3, 0, side * 0.1);
      } else if (posture === 'fist') {
        handBody.position.set(0, -0.036, -0.016);
        fingersPivot.rotation.x = 1.62;
        thumbPivot.rotation.set(0.92, 0, side * 0.52);
      } else {
        // 'grip': curled fingers & thumb wrap DIRECTLY around (0, 0, 0) bar/handle centerline!
        handBody.position.set(0, -0.038, -0.018);
        fingersPivot.rotation.x = 1.38;
        thumbPivot.rotation.set(0.76, 0, side * 0.44);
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
  upperArmL.name = 'upperArmL';
  upperArmR.name = 'upperArmR';
  forearmL.name = 'forearmL';
  forearmR.name = 'forearmR';
  handCtrlL.group.name = 'handL';
  handCtrlR.group.name = 'handR';
  root.add(upperArmL, upperArmR, forearmL, forearmR, handCtrlL.group, handCtrlR.group);

  // =========================================================================
  // 5. REALISTIC LEGS (QUADS + HAMSTRINGS + ADDUCTORS + TWIN CALVES + TRAINERS)
  // =========================================================================
  const buildThigh = (side: -1 | 1) => {
    const g = new THREE.Group();
    const half = RIG_DIMS.thigh / 2;

    const thighGeo = loftSmoothProfile(
      [
        { y: -half - 0.01, rx: 0.079, rz: 0.085 },
        { y: -half * 0.5, rx: 0.077, rz: 0.083 },
        { y: 0.0, rx: 0.069, rz: 0.073 },
        { y: half * 0.58, rx: 0.059, rz: 0.062 },
        { y: half + 0.008, rx: 0.055, rz: 0.056 },
      ],
      18,
    );
    addSmoothMesh(g, thighGeo, bodyMat);

    // Tailored athletic compression short leg sleeve + subtle lateral stripe
    const shortLegGeo = loftSmoothProfile(
      [
        { y: -half - 0.01, rx: 0.083, rz: 0.089 },
        { y: -half * 0.48, rx: 0.081, rz: 0.087 },
        { y: -0.022, rx: 0.075, rz: 0.079 },
      ],
      18,
    );
    addSmoothMesh(g, shortLegGeo, shortsMat);

    const hemGeo = loftSmoothProfile(
      [
        { y: -0.036, rx: 0.077, rz: 0.081 },
        { y: -0.016, rx: 0.075, rz: 0.079 },
      ],
      18,
    );
    addSmoothMesh(g, hemGeo, shortsTrimMat);

    // QUADS: Full-sweep anatomical Rectus Femoris + Vastus Lateralis + TRUE MEDIAL VMO teardrop
    // Conforms flush to the anterior-lateral thigh from shorts hem down to patellar tendon!
    // Note: in thigh local frame, +Y = hip->knee (down), +Z = anterior (front), so +X = world -X (MEDIAL for Left thigh side=+1!)
    const quadGeo = loftSmoothProfile(
      [
        { y: -0.112, rx: 0.054, rz: 0.01 },
        { y: -0.048, rx: 0.064, rz: 0.018 },
        { y: 0.028, rx: 0.059, rz: 0.018 },
        { y: 0.088, rx: 0.046, rz: 0.013 },
        { y: 0.128, rx: 0.024, rz: 0.005 },
      ],
      18,
    );
    addMusclePad(g, 'quads', quadGeo, side * -0.004, 0.066, 0.054, 0.065, 0, 0);

    // Lateral Vastus Lateralis outer thigh sweep
    const vlGeo = createAnatomicalMuscle(0.044, RIG_DIMS.thigh * 0.5, 0.014, {
      topTaper: 0.78,
      botTaper: 0.62,
      crown: -0.04,
      segs: 12,
    });
    addMusclePad(g, 'quads', vlGeo, side * -0.044, 0.068, 0.026, 0.05, side * -0.82, 0);

    const vmoGeo = createAnatomicalMuscle(0.044, RIG_DIMS.thigh * 0.3, 0.014, {
      topTaper: 0.68,
      botTaper: 0.82,
      crown: 0.14,
      segs: 12,
    });
    // Medial inner-knee VMO teardrop (+side in local X = MEDIAL!)
    addMusclePad(g, 'quads', vmoGeo, side * 0.032, 0.104, 0.038, 0.05, side * 0.52, 0);

    // HAMSTRINGS: Full-length posterior thigh belly hugging hamstring contour cleanly
    const hamGeo = loftSmoothProfile(
      [
        { y: -0.106, rx: 0.052, rz: 0.01 },
        { y: -0.04, rx: 0.062, rz: 0.018 },
        { y: 0.034, rx: 0.054, rz: 0.017 },
        { y: 0.114, rx: 0.028, rz: 0.006 },
      ],
      16,
    );
    addMusclePad(g, 'hamstrings', hamGeo, 0, 0.068, -0.054, -0.065, 0, 0);

    // ADDUCTORS: TRUE MEDIAL inner-thigh contour (+side in local X = MEDIAL!)
    const addGeo = createAnatomicalMuscle(0.06, RIG_DIMS.thigh * 0.44, 0.022, {
      topTaper: 0.88,
      botTaper: 0.52,
      crown: -0.12,
      segs: 12,
    });
    addMusclePad(g, 'adductors', addGeo, side * 0.052, 0.04, 0.006, 0, side * 1.42, side * -0.08);

    return g;
  };

  const buildShin = (side: -1 | 1) => {
    const g = new THREE.Group();
    const half = RIG_DIMS.shin / 2;

    const shinGeo = loftSmoothProfile(
      [
        { y: -half - 0.008, rx: 0.055, rz: 0.056 },
        { y: -half * 0.48, rx: 0.059, rz: 0.067, oz: -0.008 },
        { y: -0.02, rx: 0.052, rz: 0.059, oz: -0.006 },
        { y: half * 0.45, rx: 0.037, rz: 0.042, oz: -0.002 },
        { y: half * 0.82, rx: 0.034, rz: 0.039 },
        { y: half + 0.006, rx: 0.037, rz: 0.042 },
      ],
      18,
    );
    addSmoothMesh(g, shinGeo, bodyMat);

    // Athletic crew sock + twin stripes
    const sockGeo = loftSmoothProfile(
      [
        { y: half * 0.48, rx: 0.039, rz: 0.044 },
        { y: half * 0.82, rx: 0.038, rz: 0.043 },
        { y: half + 0.008, rx: 0.041, rz: 0.045 },
      ],
      16,
    );
    addSmoothMesh(g, sockGeo, sockMat);
    addSmoothMesh(
      g,
      new THREE.TorusGeometry(0.04, 0.0035, 6, 16),
      shoeSoleMat,
      0,
      half * 0.56,
      0,
      Math.PI / 2,
    );

    // CALVES: Twin-headed gastrocnemius relief tapering into Achilles tendon
    for (const headSide of [-1, 1]) {
      const calfHead = createAnatomicalMuscle(0.053, RIG_DIMS.shin * 0.48, 0.043, {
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
        -0.041,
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
  thighL.name = 'thighL';
  thighR.name = 'thighR';
  shinL.name = 'shinL';
  shinR.name = 'shinR';
  root.add(thighL, thighR, shinL, shinR);

  // =========================================================================
  // 6. SEAMLESS ROUNDED ANATOMICAL JOINTS & SCULPTED CROSS-TRAINING SHOES
  // =========================================================================
  const makeSmoothJoint = (r: number, mat: THREE.Material = bodyMat) =>
    addSmoothMesh(root, new THREE.SphereGeometry(r, 14, 10), mat);

  const shoulderJointL = makeSmoothJoint(0.05);
  const shoulderJointR = makeSmoothJoint(0.05);
  const elbowJointL = makeSmoothJoint(0.043);
  const elbowJointR = makeSmoothJoint(0.043);
  const wristJointL = makeSmoothJoint(0.026);
  const wristJointR = makeSmoothJoint(0.026);
  const hipJointL = makeSmoothJoint(0.079, shortsMat);
  const hipJointR = makeSmoothJoint(0.079, shortsMat);
  const kneeJointL = makeSmoothJoint(0.056);
  const kneeJointR = makeSmoothJoint(0.056);
  const ankleJointL = makeSmoothJoint(0.038, sockMat);
  const ankleJointR = makeSmoothJoint(0.038, sockMat);
  const neckBaseJoint = makeSmoothJoint(0.054);

  // Continuous deformable spline-lofted anatomical torso shell (pelvis -> waist -> ribcage -> collar)
  // Eliminates all waist stepping, barrel overlap, and spine creases during flexion/extension/twist!
  type SpineRingDef = {
    u: number;
    rx: number;
    rz: number;
    oz: number;
    sternum: number;
    spineGroove: number;
    shoulderFlare: number;
    liftWeight: number;
  };
  const SPINE_RINGS: readonly SpineRingDef[] = [
    {
      u: -0.08,
      rx: 0.132,
      rz: 0.092,
      oz: -0.003,
      sternum: 0,
      spineGroove: 0.04,
      shoulderFlare: 0,
      liftWeight: 0,
    },
    {
      u: 0.06,
      rx: 0.129,
      rz: 0.092,
      oz: -0.001,
      sternum: 0,
      spineGroove: 0.08,
      shoulderFlare: 0,
      liftWeight: 0,
    },
    {
      u: 0.22,
      rx: 0.125,
      rz: 0.091,
      oz: 0.003,
      sternum: 0,
      spineGroove: 0.1,
      shoulderFlare: 0,
      liftWeight: 0,
    },
    {
      u: 0.38,
      rx: 0.133,
      rz: 0.096,
      oz: 0.006,
      sternum: 0.02,
      spineGroove: 0.095,
      shoulderFlare: 0,
      liftWeight: 0,
    },
    {
      u: 0.52,
      rx: 0.146,
      rz: 0.104,
      oz: 0.008,
      sternum: 0.035,
      spineGroove: 0.09,
      shoulderFlare: 0,
      liftWeight: 0,
    },
    {
      u: 0.66,
      rx: 0.162,
      rz: 0.111,
      oz: 0.009,
      sternum: 0.045,
      spineGroove: 0.095,
      shoulderFlare: 0,
      liftWeight: 0,
    },
    {
      u: 0.8,
      rx: 0.178,
      rz: 0.114,
      oz: 0.009,
      sternum: 0.05,
      spineGroove: 0.09,
      shoulderFlare: 0,
      liftWeight: 0.05,
    },
    {
      u: 0.92,
      rx: 0.191,
      rz: 0.107,
      oz: 0.006,
      sternum: 0.04,
      spineGroove: 0.075,
      shoulderFlare: 0.015,
      liftWeight: 0.2,
    },
    {
      u: 1.02,
      rx: 0.197,
      rz: 0.094,
      oz: 0.001,
      sternum: 0.015,
      spineGroove: 0.05,
      shoulderFlare: 0.032,
      liftWeight: 0.55,
    },
    {
      u: 1.12,
      rx: 0.114,
      rz: 0.072,
      oz: -0.004,
      sternum: 0,
      spineGroove: 0.02,
      shoulderFlare: 0,
      liftWeight: 0.72,
    },
    {
      u: 1.2,
      rx: 0.058,
      rz: 0.055,
      oz: -0.002,
      sternum: 0,
      spineGroove: 0,
      shoulderFlare: 0,
      liftWeight: 0.35,
    },
  ];
  const TORSO_RADIAL = 22;
  const TORSO_RING_COUNT = SPINE_RINGS.length;
  // Precompute unit radial contour multipliers (sin/cos + anatomical sternum/spine sculpting)
  const torsoCos = new Float32Array(TORSO_RADIAL);
  const torsoSin = new Float32Array(TORSO_RADIAL);
  const torsoRingOffsets = SPINE_RINGS.map((ring) => {
    const lx = new Float32Array(TORSO_RADIAL);
    const lz = new Float32Array(TORSO_RADIAL);
    for (let s = 0; s < TORSO_RADIAL; s++) {
      const a = (s / TORSO_RADIAL) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      torsoCos[s] = ca;
      torsoSin[s] = sa;
      const sternum = Math.pow(Math.max(0, ca), 5) * ring.sternum;
      const spine = Math.pow(Math.max(0, -ca), 4) * ring.spineGroove;
      const flare = Math.abs(sa) * ring.shoulderFlare;
      const rMul = 1 - sternum - spine + flare;
      lx[s] = sa * ring.rx * rMul;
      lz[s] = ring.oz + ca * ring.rz * rMul;
    }
    return { lx, lz };
  });

  const torsoPosArr = new Float32Array((TORSO_RING_COUNT * TORSO_RADIAL + 2) * 3);
  const torsoIndices: number[] = [];
  for (let r = 0; r < TORSO_RING_COUNT - 1; r++) {
    const rowA = r * TORSO_RADIAL;
    const rowB = (r + 1) * TORSO_RADIAL;
    for (let s = 0; s < TORSO_RADIAL; s++) {
      const sNext = (s + 1) % TORSO_RADIAL;
      torsoIndices.push(rowA + s, rowA + sNext, rowB + sNext, rowA + s, rowB + sNext, rowB + s);
    }
  }
  const botCapIdx = TORSO_RING_COUNT * TORSO_RADIAL;
  const topCapIdx = botCapIdx + 1;
  for (let s = 0; s < TORSO_RADIAL; s++) {
    const sNext = (s + 1) % TORSO_RADIAL;
    torsoIndices.push(botCapIdx, sNext, s);
    const lastRow = (TORSO_RING_COUNT - 1) * TORSO_RADIAL;
    torsoIndices.push(topCapIdx, lastRow + s, lastRow + sNext);
  }
  const torsoShellGeo = new THREE.BufferGeometry();
  const torsoPosAttr = new THREE.BufferAttribute(torsoPosArr, 3);
  torsoPosAttr.setUsage(THREE.DynamicDrawUsage);
  torsoShellGeo.setAttribute('position', torsoPosAttr);
  torsoShellGeo.setIndex(torsoIndices);
  const torsoShellMesh = addSmoothMesh(root, torsoShellGeo, bodyMat);
  torsoShellMesh.frustumCulled = false;

  const makeAthleticShoe = () => {
    const g = new THREE.Group();
    const L = RIG_DIMS.footLen;

    addSmoothMesh(
      g,
      createSmoothRoundedBox(0.1, 0.012, L * 1.04, 0.004, 2),
      bandMat,
      0,
      0.006,
      0.06,
    );
    addSmoothMesh(
      g,
      createSmoothRoundedBox(0.102, 0.026, L * 1.03, 0.009, 3),
      shoeSoleMat,
      0,
      0.022,
      0.058,
    );
    addSmoothMesh(
      g,
      createSmoothRoundedBox(0.106, 0.018, 0.072, 0.006, 2),
      accentMat,
      0,
      0.024,
      -0.01,
    );
    addSmoothMesh(
      g,
      createSmoothRoundedBox(0.09, 0.048, L * 0.86, 0.016, 3),
      shoeUpperMat,
      0,
      0.05,
      0.05,
    );
    addSmoothMesh(
      g,
      createSmoothRoundedBox(0.082, 0.03, 0.076, 0.014, 3),
      shoeUpperMat,
      0,
      0.041,
      0.132,
      0.16,
    );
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
  shoeL.name = 'shoeL';
  shoeR.name = 'shoeR';

  // =========================================================================
  // 7. MULTI-SEGMENT SPINE + ANALYTICAL IK POSE UPDATER & MUSCLE GLOW
  // =========================================================================
  const spineMid = new THREE.Vector3();
  const neckPos = new THREE.Vector3();
  const neckTop = new THREE.Vector3();
  const neckDir = new THREE.Vector3();
  const shoulderL = new THREE.Vector3();
  const shoulderR = new THREE.Vector3();
  const hipL = new THREE.Vector3();
  const hipR = new THREE.Vector3();
  const elbowL = new THREE.Vector3();
  const elbowR = new THREE.Vector3();
  const kneeL = new THREE.Vector3();
  const kneeR = new THREE.Vector3();
  const visualHandL = new THREE.Vector3();
  const visualHandR = new THREE.Vector3();
  const visualFootL = new THREE.Vector3();
  const visualFootR = new THREE.Vector3();
  const ankleL = new THREE.Vector3();
  const ankleR = new THREE.Vector3();
  const shoeUpL = new THREE.Vector3();
  const shoeUpR = new THREE.Vector3();
  const footFwdL = new THREE.Vector3();
  const footFwdR = new THREE.Vector3();
  const spineDir = new THREE.Vector3();
  const upperSpineDir = new THREE.Vector3();
  const lowerSpineDir = new THREE.Vector3();
  const avgSpineDir = new THREE.Vector3();
  const torsoFwdNorm = new THREE.Vector3();
  const pelvisFwdNorm = new THREE.Vector3();
  const pelvisRightNorm = new THREE.Vector3();
  const midFwdNorm = new THREE.Vector3();
  const armFlexDirL = new THREE.Vector3();
  const armFlexDirR = new THREE.Vector3();
  const legFrontDirL = new THREE.Vector3();
  const legFrontDirR = new THREE.Vector3();
  const defaultFootFwd = new THREE.Vector3();
  const handTipL = new THREE.Vector3();
  const handTipR = new THREE.Vector3();
  const forearmDirL = new THREE.Vector3();
  const forearmDirR = new THREE.Vector3();
  const flatPalmNormal = new THREE.Vector3();
  const flatFingerDir = new THREE.Vector3();
  const wristL = new THREE.Vector3();
  const wristR = new THREE.Vector3();
  const footTargetL = new THREE.Vector3();
  const footTargetR = new THREE.Vector3();
  const gripAxisTmp = new THREE.Vector3();
  const splineCtrl = new THREE.Vector3();
  const splinePt = new THREE.Vector3();
  const splineTan = new THREE.Vector3();
  const splineFwd = new THREE.Vector3();
  const splineLeft = new THREE.Vector3();
  const orthoRight = new THREE.Vector3();
  const orthoPelvisRight = new THREE.Vector3();
  const headFwdVec = new THREE.Vector3();
  const shinUpTmp = new THREE.Vector3();
  const footAntTmp = new THREE.Vector3();

  const ANKLE_HEIGHT = 0.058;
  const WRIST_TO_GRIP = 0.038;
  const FOREARM_MESH_LEN = 0.232;
  const MAX_ARM_REACH = RIG_DIMS.upperArm + RIG_DIMS.forearm - 0.005;
  const MAX_LEG_REACH = RIG_DIMS.thigh + RIG_DIMS.shin - 0.005;
  const MAX_ANKLE_DORSI_DOT = 0.65; // ~40.5° deep-squat ankle dorsiflexion past 90° neutral
  const MIN_ANKLE_PLANTAR_DOT = -0.94; // ~70° plantarflexion past 90° neutral

  const smoothstep01 = (edge0: number, edge1: number, x: number): number => {
    const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  /**
   * Exact orthogonal-decomposition clamp of ankle pitch (`fwd · shinUp ∈ [minPlantar, maxDorsi]`).
   * Guarantees toes never fold impossibly onto the shin and plantarflexion never hits the -shinUp singularity.
   */
  const clampAnklePitch = (
    fwd: THREE.Vector3,
    shinUp: THREE.Vector3,
    anteriorHint: THREE.Vector3,
  ) => {
    const d = fwd.dot(shinUp);
    if (d <= MAX_ANKLE_DORSI_DOT && d >= MIN_ANKLE_PLANTAR_DOT) return;
    const targetD = d > MAX_ANKLE_DORSI_DOT ? MAX_ANKLE_DORSI_DOT : MIN_ANKLE_PLANTAR_DOT;
    _v3.copy(fwd).addScaledVector(shinUp, -d);
    if (_v3.lengthSq() < 1e-4) {
      _v3.copy(anteriorHint).addScaledVector(shinUp, -anteriorHint.dot(shinUp));
      if (_v3.lengthSq() < 1e-4) {
        _v3.copy(pelvisFwdNorm).addScaledVector(shinUp, -pelvisFwdNorm.dot(shinUp));
      }
      if (_v3.lengthSq() < 1e-4) {
        _v3.set(0, 0, 1).addScaledVector(shinUp, -shinUp.z);
        if (_v3.lengthSq() < 1e-4) _v3.set(1, 0, 0);
      }
    }
    _v3.normalize();
    const perpScale = Math.sqrt(Math.max(0, 1 - targetD * targetD));
    fwd.copy(shinUp).multiplyScalar(targetD).addScaledVector(_v3, perpScale).normalize();
  };

  const solveShoeDorsalUp = (
    shinUp: THREE.Vector3,
    footPos: THREE.Vector3,
    footFwd: THREE.Vector3,
    anteriorHint: THREE.Vector3,
    outUp: THREE.Vector3,
  ) => {
    // Exact anatomical dorsal normal: shinUp projected orthogonal to footFwd.
    // Because footFwd·shinUp ∈ [-0.94, +0.62], |shinUp - (shinUp·footFwd)*footFwd| >= 0.341 ALWAYS,
    // guaranteeing zero flips and shoeUp·shinUp > 0 across standing, plank, prone, supine, and inverted poses.
    outUp.copy(shinUp).addScaledVector(footFwd, -shinUp.dot(footFwd));
    if (outUp.lengthSq() < 1e-5) {
      outUp.copy(anteriorHint).addScaledVector(footFwd, -anteriorHint.dot(footFwd));
      if (outUp.lengthSq() < 1e-5) {
        outUp.set(0, 1, 0).addScaledVector(footFwd, -footFwd.y);
        if (outUp.lengthSq() < 1e-5) outUp.set(1, 0, 0);
      }
    }
    outUp.normalize();

    // Blend smoothly toward world +Y ONLY when foot is flat on floor and shin is reasonably upright
    const floorUpW =
      smoothstep01(0.095, 0.025, footPos.y) *
      smoothstep01(0.35, 0.12, Math.abs(footFwd.y)) *
      smoothstep01(0.25, 0.55, shinUp.y);
    if (floorUpW > 0) {
      outUp.lerp(_upLocal, floorUpW);
      outUp.addScaledVector(footFwd, -outUp.dot(footFwd));
      if (outUp.lengthSq() > 1e-5) outUp.normalize();
    }
  };

  const resolveFootFrame = (
    hipPos: THREE.Vector3,
    footPos: THREE.Vector3,
    kneePole: THREE.Vector3,
    overrideFwd: THREE.Vector3 | undefined,
    outFwd: THREE.Vector3,
    outUp: THREE.Vector3,
  ) => {
    shinUpTmp.subVectors(hipPos, footPos);
    if (shinUpTmp.lengthSq() < 1e-6) shinUpTmp.set(0, 1, 0);
    else shinUpTmp.normalize();

    footAntTmp.copy(kneePole).addScaledVector(shinUpTmp, -kneePole.dot(shinUpTmp));
    if (footAntTmp.lengthSq() < 1e-4) {
      footAntTmp.copy(defaultFootFwd).addScaledVector(shinUpTmp, -defaultFootFwd.dot(shinUpTmp));
      if (footAntTmp.lengthSq() < 1e-4) footAntTmp.copy(defaultFootFwd);
    }
    footAntTmp.normalize();

    if (overrideFwd && overrideFwd.lengthSq() > 1e-6) {
      outFwd.copy(overrideFwd).normalize();
    } else {
      // Blend anatomical anterior foot forward with horizontal floor forward when grounded on an upright shin
      // (keeps deep squats, hinges, and deadlifts planted flat without tipping onto tiptoes or snapping on liftoff)
      const groundFwdW =
        smoothstep01(0.16, 0.025, footPos.y) * smoothstep01(0.35, 0.58, shinUpTmp.y);
      outFwd.copy(footAntTmp).lerp(defaultFootFwd, groundFwdW);
      if (outFwd.lengthSq() < 1e-4) outFwd.copy(footAntTmp);
      else outFwd.normalize();
    }

    clampAnklePitch(outFwd, shinUpTmp, footAntTmp);
    solveShoeDorsalUp(shinUpTmp, footPos, outFwd, footAntTmp, outUp);
  };

  const updatePose = (pose: RigPose): SolvedRigJoints => {
    if (pose.spineMid) {
      spineMid.copy(pose.spineMid);
    } else {
      spineMid.lerpVectors(pose.pelvis, pose.ribcage, 0.5);
    }

    spineDir.subVectors(pose.ribcage, pose.pelvis);
    if (spineDir.lengthSq() < 1e-6) spineDir.set(0, 1, 0);
    else spineDir.normalize();

    upperSpineDir.subVectors(pose.ribcage, spineMid);
    if (upperSpineDir.lengthSq() < 1e-6) upperSpineDir.copy(spineDir);
    else upperSpineDir.normalize();

    lowerSpineDir.subVectors(spineMid, pose.pelvis);
    if (lowerSpineDir.lengthSq() < 1e-6) lowerSpineDir.copy(spineDir);
    else lowerSpineDir.normalize();

    avgSpineDir.addVectors(lowerSpineDir, upperSpineDir);
    if (avgSpineDir.lengthSq() < 1e-6) avgSpineDir.copy(spineDir);
    else avgSpineDir.normalize();

    torsoFwdNorm.copy(pose.torsoForward);
    if (torsoFwdNorm.lengthSq() < 1e-6) torsoFwdNorm.set(0, 0, 1);
    else torsoFwdNorm.normalize();

    _v2.copy(pose.torsoRight);
    if (_v2.lengthSq() < 1e-6) _v2.set(-1, 0, 0);
    else _v2.normalize();

    // Re-orthogonalize torsoFwdNorm against upperSpineDir if nearly collinear to prevent thorax flips
    if (Math.abs(torsoFwdNorm.dot(upperSpineDir)) > 0.92) {
      torsoFwdNorm.crossVectors(_v2, upperSpineDir);
      if (torsoFwdNorm.lengthSq() < 1e-6) torsoFwdNorm.set(0, 0, 1);
      else torsoFwdNorm.normalize();
    }

    pelvisFwdNorm.copy(pose.pelvisForward ?? torsoFwdNorm);
    if (pelvisFwdNorm.lengthSq() < 1e-6) pelvisFwdNorm.copy(torsoFwdNorm);
    else pelvisFwdNorm.normalize();

    pelvisRightNorm.copy(pose.pelvisRight ?? _v2);
    if (pelvisRightNorm.lengthSq() < 1e-6) pelvisRightNorm.copy(_v2);
    else pelvisRightNorm.normalize();

    if (Math.abs(pelvisFwdNorm.dot(lowerSpineDir)) > 0.92) {
      pelvisFwdNorm.crossVectors(pelvisRightNorm, lowerSpineDir);
      if (pelvisFwdNorm.lengthSq() < 1e-6) pelvisFwdNorm.copy(torsoFwdNorm);
      else pelvisFwdNorm.normalize();
    }

    // Derive strictly orthogonal anatomical right vectors so shoulder/hip width never skews or collapses
    orthoRight.crossVectors(torsoFwdNorm, upperSpineDir);
    if (orthoRight.lengthSq() < 1e-5) {
      orthoRight.copy(_v2);
    } else {
      orthoRight.normalize();
      if (orthoRight.dot(_v2) < 0) orthoRight.negate();
    }

    orthoPelvisRight.crossVectors(pelvisFwdNorm, lowerSpineDir);
    if (orthoPelvisRight.lengthSq() < 1e-5) {
      orthoPelvisRight.copy(pelvisRightNorm);
    } else {
      orthoPelvisRight.normalize();
      if (orthoPelvisRight.dot(pelvisRightNorm) < 0) orthoPelvisRight.negate();
    }

    // Blended mid-abdomen forward direction distributes spinal twist smoothly
    midFwdNorm.addVectors(pelvisFwdNorm, torsoFwdNorm);
    if (midFwdNorm.lengthSq() < 1e-6) midFwdNorm.copy(torsoFwdNorm);
    else midFwdNorm.normalize();

    // Clavicular/scapular lift & protraction
    const liftL = THREE.MathUtils.clamp(pose.shoulderLiftL ?? 0, -0.035, 0.055);
    const liftR = THREE.MathUtils.clamp(pose.shoulderLiftR ?? 0, -0.035, 0.055);
    const protL = THREE.MathUtils.clamp(pose.shoulderProtractL ?? 0, -0.035, 0.045);
    const protR = THREE.MathUtils.clamp(pose.shoulderProtractR ?? 0, -0.035, 0.045);

    shoulderL
      .copy(pose.ribcage)
      .addScaledVector(upperSpineDir, -0.022 + liftL)
      .addScaledVector(orthoRight, -RIG_DIMS.shoulderHalfWidth)
      .addScaledVector(torsoFwdNorm, protL);
    shoulderR
      .copy(pose.ribcage)
      .addScaledVector(upperSpineDir, -0.022 + liftR)
      .addScaledVector(orthoRight, RIG_DIMS.shoulderHalfWidth)
      .addScaledVector(torsoFwdNorm, protR);

    // Visibly elevate/depress upper-trapezius collar during shrugs & scapular pulls
    const avgLift = (liftL + liftR) * 0.5;
    trapsPivot.position.y = avgLift * 0.72;
    trapsPivot.scale.y = 1 + avgLift * 2.2;

    hipL.copy(pose.pelvis).addScaledVector(orthoPelvisRight, -RIG_DIMS.hipHalfWidth);
    hipR.copy(pose.pelvis).addScaledVector(orthoPelvisRight, RIG_DIMS.hipHalfWidth);

    neckPos.copy(pose.ribcage).addScaledVector(upperSpineDir, 0.02);
    neckDir.subVectors(pose.head, neckPos);
    if (neckDir.lengthSq() < 1e-6) neckDir.copy(upperSpineDir);
    else neckDir.normalize();
    neckTop.copy(pose.head).addScaledVector(neckDir, -0.042);

    // Default horizontal foot forward for standing poses
    defaultFootFwd.set(pelvisFwdNorm.x, 0, pelvisFwdNorm.z);
    if (defaultFootFwd.lengthSq() < 0.01) defaultFootFwd.set(0, 0, 1);
    defaultFootFwd.normalize();

    // Pre-solve approximate knees from raw foot targets so resolveFootFrame uses the TRUE shin
    // direction (knee -> foot) even for deeply bent-knee poses (kneeling, quadruped, seated, squat)!
    solveTwoBoneIK(hipL, pose.footL, RIG_DIMS.thigh, RIG_DIMS.shin, pose.kneePoleL, kneeL);
    solveTwoBoneIK(hipR, pose.footR, RIG_DIMS.thigh, RIG_DIMS.shin, pose.kneePoleR, kneeR);

    // Resolve natural ankle-aware foot frames BEFORE leg IK so shin terminates cleanly at ankle collar
    resolveFootFrame(kneeL, pose.footL, pose.kneePoleL, pose.footForwardL, footFwdL, shoeUpL);
    resolveFootFrame(kneeR, pose.footR, pose.kneePoleR, pose.footForwardR, footFwdR, shoeUpR);

    // Exact shoe OBB minimum-Y support function along world -Y (matches makeAthleticShoe extents:
    // x ∈ [-0.051, 0.051], y ∈ [0, 0.086], z ∈ [-0.057, 0.177])
    const computeMinShoeY = (
      target: THREE.Vector3,
      fwd: THREE.Vector3,
      up: THREE.Vector3,
    ): number => {
      const sideX = up.y * fwd.z - up.z * fwd.y;
      const sideY = up.z * fwd.x - up.x * fwd.z;
      const sideZ = up.x * fwd.y - up.y * fwd.x;
      const sideLen = Math.hypot(sideX, sideY, sideZ);
      const sideDropY = sideLen > 1e-5 ? (Math.abs(sideY) / sideLen) * 0.051 : 0;
      const minUpDrop = Math.min(0, up.y * 0.086);
      return target.y + Math.min(0, fwd.y * 0.177, -fwd.y * 0.057) + minUpDrop - sideDropY;
    };

    // Apply floor toe/heel/dorsum clearance BEFORE leg IK so shoes NEVER detach from ankles or clip floor!
    const applyShoeFloorClearance = (
      target: THREE.Vector3,
      fwd: THREE.Vector3,
      up: THREE.Vector3,
    ) => {
      if (target.y < -0.01) return;
      const minShoeY = computeMinShoeY(target, fwd, up);
      if (minShoeY < 0.004) {
        target.y += 0.004 - minShoeY;
      }
    };
    footTargetL.copy(pose.footL);
    applyShoeFloorClearance(footTargetL, footFwdL, shoeUpL);
    footTargetR.copy(pose.footR);
    applyShoeFloorClearance(footTargetR, footFwdR, shoeUpR);

    // Clamp arm targets to anatomical reach so forearms never stretch like rubber bands
    clampTargetToReach(shoulderL, pose.handL, MAX_ARM_REACH, visualHandL);
    clampTargetToReach(shoulderR, pose.handR, MAX_ARM_REACH, visualHandR);

    // Compute ankle targets (5.8cm above ground-cleared sole along shoeUp) & clamp within anatomical leg reach
    ankleL.copy(footTargetL).addScaledVector(shoeUpL, ANKLE_HEIGHT);
    ankleR.copy(footTargetR).addScaledVector(shoeUpR, ANKLE_HEIGHT);
    clampTargetToReach(hipL, ankleL, MAX_LEG_REACH, ankleL);
    clampTargetToReach(hipR, ankleR, MAX_LEG_REACH, ankleR);

    // Keep shoes 100% locked to solved ankles
    visualFootL.copy(ankleL).addScaledVector(shoeUpL, -ANKLE_HEIGHT);
    visualFootR.copy(ankleR).addScaledVector(shoeUpR, -ANKLE_HEIGHT);

    // Solve exact 2-bone analytical IK for arms and ankle-targeted legs
    solveTwoBoneIK(
      shoulderL,
      visualHandL,
      RIG_DIMS.upperArm,
      RIG_DIMS.forearm,
      pose.elbowPoleL,
      elbowL,
    );
    solveTwoBoneIK(
      shoulderR,
      visualHandR,
      RIG_DIMS.upperArm,
      RIG_DIMS.forearm,
      pose.elbowPoleR,
      elbowR,
    );
    solveTwoBoneIK(hipL, ankleL, RIG_DIMS.thigh, RIG_DIMS.shin, pose.kneePoleL, kneeL);
    solveTwoBoneIK(hipR, ankleR, RIG_DIMS.thigh, RIG_DIMS.shin, pose.kneePoleR, kneeR);

    // Refine shoeUp from exact solved shin direction so ankle collar sits 100% flush with shin,
    // and re-enforce floor clearance if post-IK tilt dipped a toe/heel/edge below y = 0.002!
    const refineShoeUp = (
      hipPos: THREE.Vector3,
      kneePos: THREE.Vector3,
      anklePos: THREE.Vector3,
      footPos: THREE.Vector3,
      rawFootY: number,
      kneePole: THREE.Vector3,
      footFwd: THREE.Vector3,
      outUp: THREE.Vector3,
    ) => {
      shinUpTmp.subVectors(kneePos, anklePos);
      if (shinUpTmp.lengthSq() < 1e-6) shinUpTmp.set(0, 1, 0);
      else shinUpTmp.normalize();

      footAntTmp.copy(kneePole).addScaledVector(shinUpTmp, -kneePole.dot(shinUpTmp));
      if (footAntTmp.lengthSq() < 1e-4) footAntTmp.copy(defaultFootFwd);
      else footAntTmp.normalize();

      clampAnklePitch(footFwd, shinUpTmp, footAntTmp);
      solveShoeDorsalUp(shinUpTmp, footPos, footFwd, footAntTmp, outUp);
      // Keep shoe sole locked 100% cleanly to solved ankle collar after dorsal refinement
      footPos.copy(anklePos).addScaledVector(outUp, -ANKLE_HEIGHT);

      if (rawFootY >= -0.01) {
        for (let pass = 0; pass < 2; pass++) {
          const minShoeY = computeMinShoeY(footPos, footFwd, outUp);
          if (minShoeY >= 0.002) break;
          anklePos.y += 0.002 - minShoeY;
          clampTargetToReach(hipPos, anklePos, MAX_LEG_REACH, anklePos);
          solveTwoBoneIK(hipPos, anklePos, RIG_DIMS.thigh, RIG_DIMS.shin, kneePole, kneePos);
          shinUpTmp.subVectors(kneePos, anklePos);
          if (shinUpTmp.lengthSq() < 1e-6) shinUpTmp.set(0, 1, 0);
          else shinUpTmp.normalize();
          clampAnklePitch(footFwd, shinUpTmp, footAntTmp);
          solveShoeDorsalUp(shinUpTmp, footPos, footFwd, footAntTmp, outUp);
          footPos.copy(anklePos).addScaledVector(outUp, -ANKLE_HEIGHT);
        }
      }
    };
    refineShoeUp(hipL, kneeL, ankleL, visualFootL, pose.footL.y, pose.kneePoleL, footFwdL, shoeUpL);
    refineShoeUp(hipR, kneeR, ankleR, visualFootR, pose.footR.y, pose.kneePoleR, footFwdR, shoeUpR);

    // Orient Multi-Segment Spine muscle groups (clamped Y-scale prevents taffy stretch)
    orientBetween(abdomenGroup, pose.pelvis, spineMid, midFwdNorm, 0.225);
    abdomenGroup.scale.y = THREE.MathUtils.clamp(abdomenGroup.scale.y, 0.8, 1.12);
    orientBetween(thoraxGroup, spineMid, pose.ribcage, torsoFwdNorm, 0.225);
    thoraxGroup.scale.y = THREE.MathUtils.clamp(thoraxGroup.scale.y, 0.8, 1.12);

    // Update continuous quadratic-Bezier spline-lofted anatomical torso shell in-place (zero GC!)
    // Quadratic Bezier P(u) passes EXACTLY through pelvis (u=0), spineMid (u=0.5), ribcage (u=1)
    splineCtrl
      .copy(spineMid)
      .multiplyScalar(2)
      .addScaledVector(pose.pelvis, -0.5)
      .addScaledVector(pose.ribcage, -0.5);

    const torsoLenWorld = Math.max(0.32, pose.pelvis.distanceTo(pose.ribcage));
    for (let r = 0; r < TORSO_RING_COUNT; r++) {
      const def = SPINE_RINGS[r];
      const u = def.u;
      if (u <= 0) {
        splineTan.subVectors(splineCtrl, pose.pelvis).multiplyScalar(2);
        if (splineTan.lengthSq() < 1e-6) splineTan.copy(lowerSpineDir);
        else splineTan.normalize();
        splinePt.copy(pose.pelvis).addScaledVector(splineTan, u * torsoLenWorld);
      } else if (u >= 1) {
        splineTan.subVectors(pose.ribcage, splineCtrl).multiplyScalar(2);
        if (splineTan.lengthSq() < 1e-6) splineTan.copy(upperSpineDir);
        else splineTan.normalize();
        splinePt
          .copy(pose.ribcage)
          .addScaledVector(splineTan, (u - 1) * torsoLenWorld + avgLift * def.liftWeight);
      } else {
        const omt = 1 - u;
        splinePt
          .set(0, 0, 0)
          .addScaledVector(pose.pelvis, omt * omt)
          .addScaledVector(splineCtrl, 2 * omt * u)
          .addScaledVector(pose.ribcage, u * u);
        if (def.liftWeight > 0) {
          splinePt.addScaledVector(upperSpineDir, avgLift * def.liftWeight);
        }
        splineTan
          .set(0, 0, 0)
          .addScaledVector(splineCtrl, 2 * omt)
          .addScaledVector(pose.pelvis, -2 * omt)
          .addScaledVector(pose.ribcage, 2 * u)
          .addScaledVector(splineCtrl, -2 * u);
        if (splineTan.lengthSq() < 1e-6) splineTan.copy(spineDir);
        else splineTan.normalize();
      }

      const uc = THREE.MathUtils.clamp(u, 0, 1);
      const sw = uc * uc * (3 - 2 * uc);
      splineFwd.copy(pelvisFwdNorm).lerp(torsoFwdNorm, sw);
      splineFwd.addScaledVector(splineTan, -splineFwd.dot(splineTan));
      if (splineFwd.lengthSq() < 1e-5) {
        splineFwd.copy(torsoFwdNorm).addScaledVector(splineTan, -torsoFwdNorm.dot(splineTan));
      }
      if (splineFwd.lengthSq() < 1e-5) splineFwd.set(0, 0, 1);
      else splineFwd.normalize();

      splineLeft.crossVectors(splineTan, splineFwd).normalize();
      splineFwd.crossVectors(splineLeft, splineTan).normalize();

      const offsets = torsoRingOffsets[r];
      const baseV = r * TORSO_RADIAL;
      for (let s = 0; s < TORSO_RADIAL; s++) {
        const lx = offsets.lx[s];
        const lz = offsets.lz[s];
        const o3 = (baseV + s) * 3;
        torsoPosArr[o3] = splinePt.x + splineLeft.x * lx + splineFwd.x * lz;
        torsoPosArr[o3 + 1] = splinePt.y + splineLeft.y * lx + splineFwd.y * lz;
        torsoPosArr[o3 + 2] = splinePt.z + splineLeft.z * lx + splineFwd.z * lz;
      }

      if (r === 0) {
        torsoPosArr[botCapIdx * 3] = splinePt.x;
        torsoPosArr[botCapIdx * 3 + 1] = splinePt.y;
        torsoPosArr[botCapIdx * 3 + 2] = splinePt.z;
      } else if (r === TORSO_RING_COUNT - 1) {
        torsoPosArr[topCapIdx * 3] = splinePt.x;
        torsoPosArr[topCapIdx * 3 + 1] = splinePt.y;
        torsoPosArr[topCapIdx * 3 + 2] = splinePt.z;
      }
    }
    torsoPosAttr.needsUpdate = true;
    torsoShellGeo.computeVertexNormals();

    // Independent Pelvis Orientation (stays square during seated/standing twists!)
    pelvisGroup.position.copy(pose.pelvis);
    _yAxis.copy(lowerSpineDir);
    _zAxis.copy(pelvisFwdNorm).addScaledVector(_yAxis, -pelvisFwdNorm.dot(_yAxis));
    if (_zAxis.lengthSq() < 1e-5) _zAxis.copy(torsoFwdNorm);
    _zAxis.normalize();
    _xAxis.crossVectors(_yAxis, _zAxis).normalize();
    _zAxis.crossVectors(_xAxis, _yAxis).normalize();
    _mat4.makeBasis(_xAxis, _yAxis, _zAxis);
    pelvisGroup.quaternion.setFromRotationMatrix(_mat4);

    // Connected Neck & Head with independent cervical gaze (clamped neck scale prevents giraffe stretch)
    orientBetween(neckGroup, neckPos, neckTop, torsoFwdNorm, 0.13);
    neckGroup.scale.y = THREE.MathUtils.clamp(neckGroup.scale.y, 0.72, 1.16);
    neckBaseJoint.position.copy(neckPos);
    headGroup.position.copy(pose.head);
    if (pose.headForward && pose.headForward.lengthSq() > 1e-4) {
      headFwdVec.copy(pose.headForward).normalize();
      _yAxis.copy(neckDir);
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
      headGroup.quaternion.copy(thoraxGroup.quaternion);
    }

    // Arms: twist-free anatomical bend plane (biceps face into flexion crease)
    computeAnatomicalLimbForward(
      shoulderL,
      elbowL,
      visualHandL,
      pose.elbowPoleL,
      1,
      torsoFwdNorm,
      armFlexDirL,
    );
    computeAnatomicalLimbForward(
      shoulderR,
      elbowR,
      visualHandR,
      pose.elbowPoleR,
      1,
      torsoFwdNorm,
      armFlexDirR,
    );
    orientBetween(upperArmL, shoulderL, elbowL, armFlexDirL, RIG_DIMS.upperArm);
    orientBetween(upperArmR, shoulderR, elbowR, armFlexDirR, RIG_DIMS.upperArm);

    // Forearm terminates cleanly at wrist joint (3.8cm proximal to palm grip center for grip/fist/neutral,
    // or right at handPos for flat floor-support hands!)
    const postureL = pose.handPostureL ?? 'grip';
    const postureR = pose.handPostureR ?? 'grip';
    forearmDirL.subVectors(visualHandL, elbowL);
    const faLenL = forearmDirL.length();
    if (faLenL > 1e-5) forearmDirL.divideScalar(faLenL);
    else forearmDirL.set(0, -1, 0);
    forearmDirR.subVectors(visualHandR, elbowR);
    const faLenR = forearmDirR.length();
    if (faLenR > 1e-5) forearmDirR.divideScalar(faLenR);
    else forearmDirR.set(0, -1, 0);

    const isFlatL =
      postureL === 'flat' &&
      (pose.handPalmNormalL !== undefined || forearmDirL.y < -0.35 || visualHandL.y <= 0.14);
    const isFlatR =
      postureR === 'flat' &&
      (pose.handPalmNormalR !== undefined || forearmDirR.y < -0.35 || visualHandR.y <= 0.14);

    const wristBackL = isFlatL ? 0.008 : Math.min(WRIST_TO_GRIP, faLenL * 0.25);
    const wristBackR = isFlatR ? 0.008 : Math.min(WRIST_TO_GRIP, faLenR * 0.25);
    wristL.copy(visualHandL).addScaledVector(forearmDirL, -wristBackL);
    wristR.copy(visualHandR).addScaledVector(forearmDirR, -wristBackR);

    // Pose-aware sculpted athletic hands (solved BEFORE forearm axial twist so the forearm
    // pronates/supinates continuously in sync with the hand's wrist/knuckle plane!):
    // - 'grip'/'fist': curled fingers & thumb wrap DIRECTLY around handPos (bar/dumbbell/handle centerline!)
    // - 'flat': realistic 90-degree wrist dorsiflexion flush on top of floor/bench support surface
    const orientHand = (
      ctrl: { group: THREE.Group; setPosture: (p: HandPosture) => void },
      handPos: THREE.Vector3,
      flexDir: THREE.Vector3,
      posture: HandPosture,
      rollRad: number | undefined,
      handFwdOverride: THREE.Vector3 | undefined,
      palmNormalOverride: THREE.Vector3 | undefined,
      gripAxisOverride: THREE.Vector3 | undefined,
      forearmUnit: THREE.Vector3,
      useFlatSurfaceWrist: boolean,
      tipTmp: THREE.Vector3,
    ) => {
      ctrl.setPosture(posture);

      if (useFlatSurfaceWrist) {
        // Palm faces INTO the support surface (-palmNormal), fingers extend cleanly along the surface
        flatPalmNormal.copy(palmNormalOverride ?? _upLocal).normalize();
        if (handFwdOverride && handFwdOverride.lengthSq() > 1e-5) {
          flatFingerDir.copy(handFwdOverride);
        } else if (Math.abs(forearmUnit.dot(flatPalmNormal)) < 0.45) {
          // Horizontal forearms on mat (forearm plank, glute bridge, frog stretch): extend fingers along forearm!
          flatFingerDir.copy(forearmUnit);
          flatFingerDir.addScaledVector(flatPalmNormal, -flatFingerDir.dot(flatPalmNormal));
          if (flatFingerDir.lengthSq() < 0.04) {
            flatFingerDir.copy(spineDir);
          }
        } else {
          // Vertical support forearms (push-up, quadruped): point fingers along torso/spine projected onto surface
          flatFingerDir.copy(spineDir);
          flatFingerDir.addScaledVector(flatPalmNormal, -flatFingerDir.dot(flatPalmNormal));
          if (flatFingerDir.lengthSq() < 0.04) {
            flatFingerDir.copy(torsoFwdNorm);
            flatFingerDir.addScaledVector(flatPalmNormal, -flatFingerDir.dot(flatPalmNormal));
          }
          if (flatFingerDir.lengthSq() < 0.04) {
            flatFingerDir.set(0, 0, 1);
          }
        }
        flatFingerDir.addScaledVector(flatPalmNormal, -flatFingerDir.dot(flatPalmNormal));
        if (flatFingerDir.lengthSq() < 1e-5) flatFingerDir.set(0, 0, 1);
        flatFingerDir.normalize();

        _yAxis.copy(flatFingerDir);
        _zAxis.copy(flatPalmNormal).negate();
        _xAxis.crossVectors(_yAxis, _zAxis).normalize();
        _zAxis.crossVectors(_xAxis, _yAxis).normalize();
        _mat4.makeBasis(_xAxis, _yAxis, _zAxis);
        ctrl.group.quaternion.setFromRotationMatrix(_mat4);
        ctrl.group.position
          .copy(handPos)
          .addScaledVector(flatPalmNormal, 0.015)
          .addScaledVector(flatFingerDir, 0.008);
        // Never allow flat palms/fingers to sink below the floor plane
        if (palmNormalOverride === undefined && ctrl.group.position.y < 0.016) {
          ctrl.group.position.y = 0.016;
        }
      } else {
        if (gripAxisOverride && gripAxisOverride.lengthSq() > 1e-5) {
          // Align local X (knuckle/grip axis) with bar axis while keeping local Y along forearm
          _yAxis.copy(forearmUnit);
          gripAxisTmp.copy(gripAxisOverride).addScaledVector(_yAxis, -gripAxisOverride.dot(_yAxis));
          if (gripAxisTmp.lengthSq() > 1e-4) {
            _xAxis.copy(gripAxisTmp).normalize();
            _zAxis.crossVectors(_xAxis, _yAxis).normalize();
            _mat4.makeBasis(_xAxis, _yAxis, _zAxis);
            ctrl.group.quaternion.setFromRotationMatrix(_mat4);
          } else {
            tipTmp.copy(handPos).addScaledVector(forearmUnit, 0.06);
            orientBetween(ctrl.group, handPos, tipTmp, flexDir);
          }
        } else {
          tipTmp.copy(handPos).addScaledVector(forearmUnit, 0.06);
          orientBetween(ctrl.group, handPos, tipTmp, flexDir);
        }
        if (rollRad) {
          _rollQuat.setFromAxisAngle(_upLocal, rollRad);
          ctrl.group.quaternion.multiply(_rollQuat);
        }
        // Position hand root right at handPos so curled grip hollow wraps DIRECTLY around the bar/handle!
        ctrl.group.position.copy(handPos);
      }
    };

    orientHand(
      handCtrlL,
      visualHandL,
      armFlexDirL,
      postureL,
      pose.handRollL,
      pose.handForwardL,
      pose.handPalmNormalL,
      pose.handGripAxisL,
      forearmDirL,
      isFlatL,
      handTipL,
    );
    orientHand(
      handCtrlR,
      visualHandR,
      armFlexDirR,
      postureR,
      pose.handRollR,
      pose.handForwardR,
      pose.handPalmNormalR,
      pose.handGripAxisR,
      forearmDirR,
      isFlatR,
      handTipR,
    );

    // Orient forearms with continuous anatomical pronation/supination twist matched to the hand frame!
    const orientForearmWithHand = (
      forearm: THREE.Group,
      elbow: THREE.Vector3,
      wrist: THREE.Vector3,
      handQuat: THREE.Quaternion,
      fallbackFlexDir: THREE.Vector3,
    ) => {
      _yAxis.subVectors(wrist, elbow);
      const len = _yAxis.length();
      if (len < 1e-5) return;
      _yAxis.divideScalar(len);

      // Extract hand's local +X (knuckle/wrist width axis) and project perpendicular to forearm axis
      _xAxis.set(1, 0, 0).applyQuaternion(handQuat);
      _xAxis.addScaledVector(_yAxis, -_xAxis.dot(_yAxis));
      if (_xAxis.lengthSq() > 0.04) {
        _xAxis.normalize();
        _zAxis.crossVectors(_xAxis, _yAxis).normalize();
        _xAxis.crossVectors(_yAxis, _zAxis).normalize();
        _mat4.makeBasis(_xAxis, _yAxis, _zAxis);
        forearm.quaternion.setFromRotationMatrix(_mat4);
        forearm.position.lerpVectors(elbow, wrist, 0.5);
        forearm.scale.set(1, len / FOREARM_MESH_LEN, 1);
      } else {
        orientBetween(forearm, elbow, wrist, fallbackFlexDir, FOREARM_MESH_LEN);
      }
    };

    orientForearmWithHand(forearmL, elbowL, wristL, handCtrlL.group.quaternion, armFlexDirL);
    orientForearmWithHand(forearmR, elbowR, wristR, handCtrlR.group.quaternion, armFlexDirR);

    // Legs: twist-free anatomical bend plane (quads face away from knee flexion crease)
    computeAnatomicalLimbForward(
      hipL,
      kneeL,
      ankleL,
      pose.kneePoleL,
      -1,
      pelvisFwdNorm,
      legFrontDirL,
    );
    computeAnatomicalLimbForward(
      hipR,
      kneeR,
      ankleR,
      pose.kneePoleR,
      -1,
      pelvisFwdNorm,
      legFrontDirR,
    );
    orientBetween(thighL, hipL, kneeL, legFrontDirL, RIG_DIMS.thigh);
    orientBetween(thighR, hipR, kneeR, legFrontDirR, RIG_DIMS.thigh);
    orientBetween(shinL, kneeL, ankleL, legFrontDirL, RIG_DIMS.shin);
    orientBetween(shinR, kneeR, ankleR, legFrontDirR, RIG_DIMS.shin);

    // Seamless anatomical joints (wrist joints sit cleanly at proximal wrist!)
    shoulderJointL.position.copy(shoulderL);
    shoulderJointR.position.copy(shoulderR);
    elbowJointL.position.copy(elbowL);
    elbowJointR.position.copy(elbowR);
    wristJointL.position.copy(wristL);
    wristJointR.position.copy(wristR);
    hipJointL.position.copy(hipL);
    hipJointR.position.copy(hipR);
    kneeJointL.position.copy(kneeL);
    kneeJointR.position.copy(kneeR);
    ankleJointL.position.copy(ankleL);
    ankleJointR.position.copy(ankleR);

    // Athletic cross-trainers locked 100% cleanly to solved ankle collar (floor clearance already applied pre-IK!)
    const orientShoe = (
      shoe: THREE.Group,
      footPos: THREE.Vector3,
      fwd: THREE.Vector3,
      up: THREE.Vector3,
    ) => {
      shoe.position.copy(footPos);
      _zAxis.copy(fwd).normalize();
      _yAxis.copy(up).addScaledVector(_zAxis, -up.dot(_zAxis));
      if (_yAxis.lengthSq() < 1e-5) _yAxis.set(0, 1, 0);
      _yAxis.normalize();
      _xAxis.crossVectors(_yAxis, _zAxis).normalize();
      _yAxis.crossVectors(_zAxis, _xAxis).normalize();
      _mat4.makeBasis(_xAxis, _yAxis, _zAxis);
      shoe.quaternion.setFromRotationMatrix(_mat4);
    };

    orientShoe(shoeL, visualFootL, footFwdL, shoeUpL);
    orientShoe(shoeR, visualFootR, footFwdR, shoeUpR);

    return {
      pelvis: pose.pelvis,
      spineMid: spineMid.clone(),
      ribcage: pose.ribcage,
      neck: neckPos,
      head: pose.head,
      shoulderL,
      shoulderR,
      elbowL,
      elbowR,
      handL: visualHandL.clone(),
      handR: visualHandR.clone(),
      hipL,
      hipR,
      kneeL,
      kneeR,
      footL: visualFootL.clone(),
      footR: visualFootR.clone(),
    };
  };

  const baseColor = new THREE.Color(bodyHex);
  const shortsBaseColor = new THREE.Color(shortsHex);
  const primaryColor = new THREE.Color('#E85238');
  const primaryEmissive = new THREE.Color('#BF3118');
  const secondaryColor = new THREE.Color('#E29A2B');
  const secondaryEmissive = new THREE.Color('#A86A08');

  const setActiveMuscles = (
    primary: readonly MuscleZoneId[],
    secondary: readonly MuscleZoneId[],
    pulse01: number,
    showHighlight = true,
  ) => {
    const pSet = showHighlight ? new Set(primary) : null;
    const sSet = showHighlight ? new Set(secondary) : null;
    for (const id of allMuscleIds) {
      const mat = muscleMats[id];
      if (pSet?.has(id)) {
        mat.color.copy(primaryColor);
        mat.emissive.copy(primaryEmissive);
        mat.emissiveIntensity = 0.21 + pulse01 * 0.28;
      } else if (sSet?.has(id)) {
        mat.color.copy(secondaryColor);
        mat.emissive.copy(secondaryEmissive);
        mat.emissiveIntensity = 0.11 + pulse01 * 0.14;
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
