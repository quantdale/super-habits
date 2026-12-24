import * as THREE from 'three';
import type { MuscleZoneId } from '@/reboot/workout/exerciseTypes';
import {
  LIMB_PARTS,
  type BodySolid,
  type Mannequin,
} from '@/reboot/workout/studio3d/mannequin/mannequinModel';
import { at, orient, span } from '@/reboot/workout/studio3d/rigMath';
import { FOOT_DIMS, type Side, type SolvedRig } from '@/reboot/workout/studio3d/rigTypes';

/**
 * Low-poly training mannequin.
 *
 * The body is deliberately plain: six-sided prisms for the limbs and trunk, faceted balls for
 * the joints. Parts are rigid and never bend, so nothing can stretch, crease or need skinning.
 * To change the look, edit BODY_PARTS or COLORS.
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

const WRIST_TO_GRIP = 0.038;
const TOE_HEIGHT = 0.036;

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
  const length = FOOT_DIMS.heel + FOOT_DIMS.toe;
  const geo = new THREE.BoxGeometry(FOOT_DIMS.halfWidth * 2, FOOT_DIMS.height, length);
  geo.translate(0, FOOT_DIMS.height / 2, FOOT_DIMS.toe - length / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getZ(i) > 0 && pos.getY(i) > 0) pos.setY(i, TOE_HEIGHT);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildLowPolyMannequin(): Mannequin {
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
  const face = add(skull, 'body', head);
  face.position.y = 0.045;
  // A simple visor makes it obvious which way the figure is looking.
  const visor = add(new THREE.BoxGeometry(0.12, 0.036, 0.05), 'joint', head);
  visor.position.set(0, 0.055, 0.079);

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

  const applyRig = (rig: SolvedRig) => {
    const { spineMid, upperUp, lowerUp, torsoFront, pelvisFront, shoulderLift } = rig;
    const chestTop = at(rig.ribcage, upperUp, 0.028 + shoulderLift * 0.5);
    span(pelvis, at(rig.pelvis, lowerUp, -0.075), at(rig.pelvis, lowerUp, 0.09), pelvisFront);
    span(belly, at(rig.pelvis, lowerUp, 0.07), at(spineMid, upperUp, 0.05), pelvisFront);
    span(chest, at(spineMid, upperUp, 0.02), chestTop, torsoFront);
    span(traps, chestTop, at(chestTop, upperUp, 0.05 + shoulderLift * 0.4), torsoFront);
    span(neck, at(rig.ribcage, upperUp, 0.04), rig.head, torsoFront);
    head.position.copy(rig.head);
    orient(head, rig.headUp, rig.gaze);

    for (const side of ['L', 'R'] as const) {
      const p = parts[side];
      const limb = rig[side];
      const wrist = at(limb.hand, limb.forearmDir, limb.handFlat ? 0 : -WRIST_TO_GRIP);
      span(p.upperArm, limb.elbow, limb.shoulder, limb.armFront);
      span(p.forearm, wrist, limb.elbow, limb.armFront);
      p.shoulder.position.copy(limb.shoulder);
      p.elbow.position.copy(limb.elbow);

      orient(p.hand, limb.handDir, limb.handFront);
      if (limb.handFlat) {
        p.hand.scale.set(0.082, 0.16, 0.03);
        p.hand.position.copy(at(at(limb.hand, limb.handFront, 0.017), limb.handDir, 0.035));
      } else {
        // Closed hand centred on the bar or handle, its width running along it.
        p.hand.scale.set(0.084, 0.082, 0.064);
        p.hand.position.copy(limb.hand);
      }

      span(p.thigh, limb.knee, limb.hip, limb.legFront);
      span(p.shin, limb.ankle, limb.knee, limb.legFront);
      p.hip.position.copy(limb.hip);
      p.knee.position.copy(limb.knee);
      orient(p.shoe, limb.instep, limb.toeDir);
      p.shoe.position.copy(limb.sole);
    }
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

  // Every visible part is already convex, so the parts double as the solids.
  const solids: BodySolid[] = [
    { part: 'chest', mesh: chest },
    { part: 'belly', mesh: belly },
    { part: 'pelvis', mesh: pelvis },
    { part: 'traps', mesh: traps },
    { part: 'neck', mesh: neck },
    { part: 'head', mesh: face },
    { part: 'head', mesh: visor },
  ];
  for (const side of ['L', 'R'] as const) {
    for (const limb of LIMB_PARTS) solids.push({ part: `${limb}${side}`, mesh: parts[side][limb] });
  }

  return { root, applyRig, setActiveMuscles, solids };
}
