import * as THREE from 'three';
import type { MuscleZoneId } from '@/reboot/workout/exerciseTypes';
import {
  RIG_DIMS,
  type RigPose,
  type Side,
  type SolvedLimbs,
  type SolvedRig,
} from '@/reboot/workout/studio3d/rigTypes';

export { RIG_DIMS, type HandPosture, type RigPose } from '@/reboot/workout/studio3d/rigTypes';

/**
 * Low-poly training mannequin.
 *
 * The body is deliberately plain: six-sided prisms for the limbs and trunk, faceted balls for
 * the joints. Parts are rigid and never bend, so nothing can stretch, crease or need skinning.
 * To change the look, edit BODY_PARTS or COLORS; motion lives in `animations/`.
 */

type Paint = MuscleZoneId | 'body' | 'joint' | 'shoe';
type Faces = readonly [Paint, Paint, Paint, Paint, Paint, Paint];
type HalfSize = readonly [halfWidth: number, halfDepth: number];
type PartDef = { bottom: HalfSize; top: HalfSize; faces: Faces };

const COLORS = {
  body: '#CBD3E0',
  joint: '#74829C',
  shoe: '#EF563B',
  primary: '#F0532F',
  secondary: '#F2B134',
} as const;

const MUSCLES: readonly MuscleZoneId[] = [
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

/** Muscles that rest in the darker joint colour, which reads as shorts and joint caps. */
const JOINT_COLORED: ReadonlySet<Paint> = new Set<Paint>(['joint', 'shoulders', 'glutes']);

const all = (paint: Paint): Faces => [paint, paint, paint, paint, paint, paint];

/** Front three faces one paint, back three another. */
const frontBack = (front: Paint, back: Paint): Faces => [front, front, back, back, back, front];

/**
 * Faces run around each part from its front: front, front-left, back-left, back, back-right,
 * front-right. `bottom` is the end nearer the pelvis for the trunk and the far end for limbs.
 */
const BODY_PARTS = {
  chest: { bottom: [0.142, 0.092], top: [0.188, 0.1], faces: frontBack('chest', 'back') },
  belly: {
    bottom: [0.128, 0.09],
    top: [0.132, 0.088],
    faces: ['core', 'obliques', 'lower_back', 'lower_back', 'lower_back', 'obliques'],
  },
  pelvis: { bottom: [0.142, 0.1], top: [0.13, 0.092], faces: frontBack('joint', 'glutes') },
  traps: { bottom: [0.14, 0.082], top: [0.055, 0.05], faces: all('traps') },
  neck: { bottom: [0.047, 0.047], top: [0.043, 0.043], faces: all('body') },
  upperArm: { bottom: [0.04, 0.042], top: [0.05, 0.054], faces: frontBack('biceps', 'triceps') },
  forearm: { bottom: [0.028, 0.028], top: [0.043, 0.043], faces: all('forearms') },
  shin: { bottom: [0.036, 0.036], top: [0.054, 0.058], faces: frontBack('body', 'calves') },
} as const satisfies Record<string, PartDef>;

const THIGH = { bottom: [0.054, 0.056], top: [0.078, 0.084] } as const;
/** Adductors sit on the inner thigh, so the two legs mirror each other. */
const THIGH_FACES: Record<Side, Faces> = {
  L: ['quads', 'quads', 'hamstrings', 'hamstrings', 'hamstrings', 'adductors'],
  R: ['quads', 'adductors', 'hamstrings', 'hamstrings', 'hamstrings', 'quads'],
};

const ANKLE_HEIGHT = 0.058;
const WRIST_TO_GRIP = 0.038;
const MAX_ARM_REACH = RIG_DIMS.upperArm + RIG_DIMS.forearm - 0.005;
/** How far a shoulder blade slides toward a hand that is just out of reach. */
const MAX_SHOULDER_SLIDE = 0.045;
const MAX_LEG_REACH = RIG_DIMS.thigh + RIG_DIMS.shin - 0.005;
/** Shoe extents around the sole point below the ankle. */
const SHOE = { halfWidth: 0.046, heel: 0.057, toe: 0.177, height: 0.07, toeHeight: 0.036 } as const;

// ---------------------------------------------------------------------------
// Vector helpers
// ---------------------------------------------------------------------------

const UP: THREE.Vector3 = new THREE.Vector3(0, 1, 0);
const _basis = new THREE.Matrix4();

const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Unit vector for `v`, or `fallback` when `v` has no direction. */
function unit(v: THREE.Vector3, fallback: THREE.Vector3): THREE.Vector3 {
  return v.lengthSq() < 1e-6 ? fallback.clone().normalize() : v.clone().normalize();
}

/** The first candidate that still has a direction once its component along `axis` is removed. */
function perpendicular(axis: THREE.Vector3, ...candidates: THREE.Vector3[]): THREE.Vector3 {
  for (const candidate of [...candidates, vec(0, 0, 1), vec(1, 0, 0)]) {
    const out = candidate.clone().addScaledVector(axis, -candidate.dot(axis));
    if (out.lengthSq() > 1e-4) return out.normalize();
  }
  return vec(0, 1, 0);
}

/** Points local +Y along `up` and local +Z as close to `front` as possible. */
function orient(obj: THREE.Object3D, up: THREE.Vector3, front: THREE.Vector3) {
  const z = perpendicular(up, front);
  _basis.makeBasis(vec().crossVectors(up, z), up, z);
  obj.quaternion.setFromRotationMatrix(_basis);
}

/** Stretches a unit-length part between two joints. */
function span(
  obj: THREE.Object3D,
  bottom: THREE.Vector3,
  top: THREE.Vector3,
  front: THREE.Vector3,
) {
  const axis = vec().subVectors(top, bottom);
  const length = axis.length();
  if (length < 1e-5) return;
  orient(obj, axis.divideScalar(length), front);
  obj.position.lerpVectors(bottom, top, 0.5);
  obj.scale.set(1, length, 1);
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
    .addScaledVector(trunk.upperUp, -0.022 + lift)
    .addScaledVector(trunk.shoulderAxis, (left ? -1 : 1) * RIG_DIMS.shoulderHalfWidth)
    .addScaledVector(trunk.torsoFront, reachForward);
  const toHand = vec().subVectors(target, shoulder);
  const missing = toHand.length() - MAX_ARM_REACH;
  if (missing > 0) shoulder.add(toHand.setLength(Math.min(missing, MAX_SHOULDER_SLIDE)));
  const hand = clampReach(shoulder, target, MAX_ARM_REACH);
  const elbow = solveTwoBoneIK(shoulder, hand, RIG_DIMS.upperArm, RIG_DIMS.forearm, pole);
  return { shoulder, elbow, hand, pole };
}

// ---------------------------------------------------------------------------
// Foot placement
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
    Math.min(toe.y * SHOE.toe, -toe.y * SHOE.heel) +
    Math.min(0, up.y * SHOE.height) -
    Math.abs(side.y) * SHOE.halfWidth
  );
}

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------

/** Unit-length six-sided prism with one material group per side face. */
function prismGeometry(bottom: HalfSize, top: HalfSize): THREE.BufferGeometry {
  const corner = (i: number, [w, d]: HalfSize, y: number) => {
    const angle = THREE.MathUtils.degToRad(i * 60 - 30);
    return [Math.sin(angle) * w, y, Math.cos(angle) * d];
  };
  const positions: number[] = [];
  const geo = new THREE.BufferGeometry();
  for (let i = 0; i < 6; i++) {
    const b0 = corner(i, bottom, -0.5);
    const b1 = corner(i + 1, bottom, -0.5);
    const t0 = corner(i, top, 0.5);
    const t1 = corner(i + 1, top, 0.5);
    geo.addGroup(positions.length / 3, 12, i);
    positions.push(...b0, ...b1, ...t1, ...b0, ...t1, ...t0);
    positions.push(0, 0.5, 0, ...t0, ...t1, 0, -0.5, 0, ...b1, ...b0);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Wedge-shaped shoe with its origin on the sole below the ankle, toes toward +Z. */
function shoeGeometry(): THREE.BufferGeometry {
  const length = SHOE.heel + SHOE.toe;
  const geo = new THREE.BoxGeometry(SHOE.halfWidth * 2, SHOE.height, length);
  geo.translate(0, SHOE.height / 2, SHOE.toe - length / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getZ(i) > 0 && pos.getY(i) > 0) pos.setY(i, SHOE.toeHeight);
  }
  geo.computeVertexNormals();
  return geo;
}

export type Mannequin = {
  root: THREE.Group;
  updatePose: (pose: RigPose) => SolvedRig;
  setActiveMuscles: (
    primary: readonly MuscleZoneId[],
    secondary: readonly MuscleZoneId[],
    pulse01: number,
    showHighlight?: boolean,
  ) => void;
};

export function buildMannequin(): Mannequin {
  const root = new THREE.Group();
  root.name = 'mannequin';

  const materials = {} as Record<Paint, THREE.MeshStandardMaterial>;
  for (const paint of ['body', 'joint', 'shoe', ...MUSCLES] as const) {
    const color =
      paint === 'shoe' ? COLORS.shoe : JOINT_COLORED.has(paint) ? COLORS.joint : COLORS.body;
    materials[paint] = new THREE.MeshStandardMaterial({
      color,
      flatShading: true,
      roughness: 0.82,
      metalness: 0,
      envMapIntensity: 0.45,
    });
  }

  const add = (geo: THREE.BufferGeometry, paint: Paint | Faces, parent: THREE.Object3D = root) => {
    const material = typeof paint === 'string' ? materials[paint] : paint.map((p) => materials[p]);
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const part = (def: PartDef) => add(prismGeometry(def.bottom, def.top), def.faces);
  const ball = (radius: number, paint: Paint) =>
    add(new THREE.IcosahedronGeometry(radius, 1), paint);

  const chest = part(BODY_PARTS.chest);
  const belly = part(BODY_PARTS.belly);
  const pelvis = part(BODY_PARTS.pelvis);
  const traps = part(BODY_PARTS.traps);
  const neck = part(BODY_PARTS.neck);

  const head = new THREE.Group();
  root.add(head);
  const skull = new THREE.IcosahedronGeometry(0.105, 1);
  skull.scale(0.84, 1.12, 0.98);
  add(skull, 'body', head).position.y = 0.045;
  // A simple visor makes it obvious which way the figure is looking.
  add(new THREE.BoxGeometry(0.12, 0.036, 0.05), 'joint', head).position.set(0, 0.055, 0.079);

  const makeSide = (side: Side) => ({
    shoulder: ball(0.064, 'shoulders'),
    upperArm: part(BODY_PARTS.upperArm),
    elbow: ball(0.045, 'joint'),
    forearm: part(BODY_PARTS.forearm),
    hand: add(new THREE.BoxGeometry(1, 1, 1), 'joint'),
    hip: ball(0.082, 'glutes'),
    thigh: part({ ...THIGH, faces: THIGH_FACES[side] }),
    knee: ball(0.06, 'joint'),
    shin: part(BODY_PARTS.shin),
    shoe: add(shoeGeometry(), 'shoe'),
  });
  const parts = { L: makeSide('L'), R: makeSide('R') };

  // Names let the clipping check report which body part a piece of equipment cuts into.
  for (const [name, mesh] of Object.entries({ chest, belly, pelvis, traps, neck })) {
    mesh.name = name;
  }
  for (const mesh of head.children) mesh.name = 'head';
  for (const side of ['L', 'R'] as const) {
    for (const [name, mesh] of Object.entries(parts[side])) mesh.name = `${name}${side}`;
  }

  const updatePose = (pose: RigPose): SolvedRig => {
    const trunk = solveTrunk(pose);
    const { spineMid, spineUp, upperUp, lowerUp, torsoFront, pelvisFront, hipAxis } = trunk;

    const at = (point: THREE.Vector3, dir: THREE.Vector3, distance: number) =>
      point.clone().addScaledVector(dir, distance);
    const lift = (clampLift(pose.shoulderLiftL) + clampLift(pose.shoulderLiftR)) / 2;
    const chestTop = at(pose.ribcage, upperUp, 0.028 + lift * 0.5);
    span(pelvis, at(pose.pelvis, lowerUp, -0.075), at(pose.pelvis, lowerUp, 0.09), pelvisFront);
    span(belly, at(pose.pelvis, lowerUp, 0.07), at(spineMid, upperUp, 0.05), pelvisFront);
    span(chest, at(spineMid, upperUp, 0.02), chestTop, torsoFront);
    span(traps, chestTop, at(chestTop, upperUp, 0.05 + lift * 0.4), torsoFront);

    const neckBase = at(pose.ribcage, upperUp, 0.04);
    const neckUp = unit(vec().subVectors(pose.head, neckBase), upperUp);
    span(neck, neckBase, pose.head, torsoFront);
    head.position.copy(pose.head);
    const gaze = pose.headForward ?? torsoFront;
    const headUp = perpendicular(unit(gaze, torsoFront), neckUp);
    orient(head, headUp, gaze);

    const floorToe = unit(vec(pelvisFront.x, 0, pelvisFront.z), vec(0, 0, 1));

    const solveSide = (side: Side): SolvedLimbs => {
      const left = side === 'L';
      const p = parts[side];
      const outward = left ? -1 : 1;

      // --- Arm ---
      const { shoulder, elbow, hand, pole } = solveArm(pose, side, trunk);
      const armFront = limbFront(shoulder, elbow, hand, pole, 1, torsoFront);
      const forearmDir = unit(vec().subVectors(hand, elbow), vec(0, -1, 0));

      const palmNormal = left ? pose.handPalmNormalL : pose.handPalmNormalR;
      const isFlat =
        (left ? pose.handPostureL : pose.handPostureR) === 'flat' &&
        (palmNormal !== undefined || forearmDir.y < -0.35 || hand.y <= 0.14);
      span(p.upperArm, elbow, shoulder, armFront);
      span(p.forearm, at(hand, forearmDir, isFlat ? 0 : -WRIST_TO_GRIP), elbow, armFront);
      p.shoulder.position.copy(shoulder);
      p.elbow.position.copy(elbow);

      if (isFlat) {
        const normal = unit(palmNormal ?? UP, UP);
        const alongForearm = Math.abs(forearmDir.dot(normal)) < 0.45;
        const fingers = perpendicular(
          normal,
          (left ? pose.handForwardL : pose.handForwardR) ?? (alongForearm ? forearmDir : spineUp),
          torsoFront,
        );
        orient(p.hand, fingers, normal);
        p.hand.scale.set(0.082, 0.16, 0.03);
        p.hand.position.copy(at(hand, normal, 0.017)).addScaledVector(fingers, 0.035);
      } else {
        // Closed hand centred on the bar or handle, its width running along it.
        const gripAxis = left ? pose.handGripAxisL : pose.handGripAxisR;
        const palm = gripAxis ? vec().crossVectors(gripAxis, forearmDir) : armFront;
        orient(p.hand, forearmDir, unit(palm, armFront));
        p.hand.scale.set(0.084, 0.082, 0.064);
        p.hand.position.copy(hand);
      }

      // --- Leg ---
      const kneePole = left ? pose.kneePoleL : pose.kneePoleR;
      const toeOverride = left ? pose.footForwardL : pose.footForwardR;
      const hip = at(pose.pelvis, hipAxis, outward * RIG_DIMS.hipHalfWidth);
      const sole = (left ? pose.footL : pose.footR).clone();
      const onFloor = sole.y >= -0.01;
      const solveKnee = (foot: THREE.Vector3) =>
        solveTwoBoneIK(hip, foot, RIG_DIMS.thigh, RIG_DIMS.shin, kneePole);

      let knee = solveKnee(sole);
      let shinUp = unit(vec().subVectors(knee, sole), UP);
      let shinFront = perpendicular(shinUp, kneePole, floorToe);
      let toe: THREE.Vector3;
      if (toeOverride && toeOverride.lengthSq() > 1e-6) {
        toe = toeOverride.clone().normalize();
      } else {
        const grounded = smoothstep(0.16, 0.025, sole.y) * smoothstep(0.35, 0.58, shinUp.y);
        toe = unit(shinFront.clone().lerp(floorToe, grounded), shinFront);
      }
      toe = clampAnklePitch(toe, shinUp, shinFront);
      let instep = instepUp(sole, toe, shinUp, shinFront);

      // Settle: raise the foot clear of the floor, then re-solve the knee from the real ankle.
      let ankle = vec();
      for (let pass = 0; pass < 3; pass++) {
        const sink = onFloor ? 0.003 - lowestShoePoint(sole, toe, instep) : 0;
        if (sink > 0) sole.y += sink;
        ankle = clampReach(hip, at(sole, instep, ANKLE_HEIGHT), MAX_LEG_REACH);
        knee = solveKnee(ankle);
        shinUp = unit(vec().subVectors(knee, ankle), UP);
        shinFront = perpendicular(shinUp, kneePole, floorToe);
        toe = clampAnklePitch(toe, shinUp, shinFront);
        instep = instepUp(sole, toe, shinUp, shinFront);
        sole.copy(at(ankle, instep, -ANKLE_HEIGHT));
      }

      const legFront = limbFront(hip, knee, ankle, kneePole, -1, pelvisFront);
      span(p.thigh, knee, hip, legFront);
      span(p.shin, ankle, knee, legFront);
      p.hip.position.copy(hip);
      p.knee.position.copy(knee);
      orient(p.shoe, instep, toe);
      p.shoe.position.copy(sole);

      return { shoulder, elbow, hand, hip, knee, ankle, sole };
    };

    return { L: solveSide('L'), R: solveSide('R') };
  };

  const setActiveMuscles: Mannequin['setActiveMuscles'] = (
    primary,
    secondary,
    pulse01,
    showHighlight = true,
  ) => {
    for (const id of MUSCLES) {
      const level = !showHighlight
        ? null
        : primary.includes(id)
          ? 'primary'
          : secondary.includes(id)
            ? 'secondary'
            : null;
      const color = level ? COLORS[level] : JOINT_COLORED.has(id) ? COLORS.joint : COLORS.body;
      materials[id].color.set(color);
      materials[id].emissive.set(level ? color : '#000000');
      materials[id].emissiveIntensity = level === 'primary' ? 0.12 + pulse01 * 0.2 : 0.08;
    }
  };

  return { root, updatePose, setActiveMuscles };
}
