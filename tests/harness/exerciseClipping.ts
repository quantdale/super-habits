/**
 * Finds places where an exercise demo pushes equipment through the body, or one limb through
 * another. Every body part is a convex solid, so depth is exact: how far past the part's surface
 * the deepest point of the other object gets. Used by the unit test and `npm run exercises:check`.
 */
import * as THREE from 'three';
import type { ExerciseDemoEntry } from '@/reboot/workout/exerciseTypes';
import {
  buildStudioEquipment,
  evaluateExerciseAnimation,
} from '@/reboot/workout/studio3d/animations';
import type { EquipmentSet, LazyStationKey } from '@/reboot/workout/studio3d/equipment';
import { handsHoldingWeights, type ExerciseFit } from '@/reboot/workout/studio3d/exerciseFit';
import { buildMannequin, type BodyPart, type Mannequin } from '@/reboot/workout/studio3d/mannequin';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';

/** Flat [nx, ny, nz, offset, ...]; a point is inside when every n·p + offset is positive. */
type Planes = Float64Array;
type Solid = {
  name: BodyPart;
  mesh: THREE.Mesh;
  local: Planes;
  world: Planes;
  sphere: THREE.Sphere;
};
type Item = { label: string; geometry: Float64Array; segments: boolean; box: THREE.Box3 };

export type Clip = {
  bodyPart: string;
  /** What passes through it, for example "hipMachine.armL 8x40x8cm" or "forearmR". */
  other: string;
  /** Centimetres past the surface of the body part. */
  depthCm: number;
  limitCm: number;
  /** Point in the rep (0..1) where it is deepest. */
  cycle: number;
  /** World position of the deepest contact. */
  at: [number, number, number];
};

/** How far things may overlap before it looks wrong, in metres. */
const LIMIT = {
  /** Steel, plates, bells, cables. */
  hard: 0.018,
  /** Shoes on platforms, pedals and boxes. Shoes are thin, so sinking in shows sooner. */
  shoe: 0.012,
  /** Upholstery and mats give under body weight. */
  soft: 0.032,
  /** Limb against limb: flesh presses together, for example calf and thigh in a deep squat. */
  body: 0.035,
} as const;

const _v = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _sphere = new THREE.Sphere();

function triangles(geometry: THREE.BufferGeometry): Float64Array {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  return Float64Array.from(flat.attributes.position.array);
}

function convexPlanes(geometry: THREE.BufferGeometry): Planes {
  const t = triangles(geometry);
  const center = new THREE.Vector3();
  for (let i = 0; i < t.length; i += 3) center.add(_v.set(t[i], t[i + 1], t[i + 2]));
  center.divideScalar(t.length / 3);
  const planes: number[][] = [];
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < t.length; i += 9) {
    a.fromArray(t, i);
    b.fromArray(t, i + 3).sub(a);
    c.fromArray(t, i + 6).sub(a);
    const n = b.cross(c);
    if (n.lengthSq() < 1e-14) continue;
    n.normalize();
    let d = -n.dot(a);
    if (n.dot(center) + d < 0) {
      n.negate();
      d = -d;
    }
    const known = planes.some(
      (p) => p[0] * n.x + p[1] * n.y + p[2] * n.z > 0.9999 && Math.abs(p[3] - d) < 1e-4,
    );
    if (!known) planes.push([n.x, n.y, n.z, d]);
  }
  return Float64Array.from(planes.flat());
}

/** Rewrites planes so they accept points from the space that `matrix` maps into theirs. */
function planesInto(planes: Planes, matrix: THREE.Matrix4, out: Planes) {
  const e = matrix.elements;
  for (let i = 0; i < planes.length; i += 4) {
    const [x, y, z] = [planes[i], planes[i + 1], planes[i + 2]];
    out[i] = x * e[0] + y * e[1] + z * e[2];
    out[i + 1] = x * e[4] + y * e[5] + z * e[6];
    out[i + 2] = x * e[8] + y * e[9] + z * e[10];
    out[i + 3] = x * e[12] + y * e[13] + z * e[14] + planes[i + 3];
  }
}

/** The mannequin's solids, ready to be placed with `placeSolid`. */
export function createSolids(mannequin: Mannequin): Solid[] {
  return mannequin.solids.map(({ part, mesh }) => {
    const local = convexPlanes(mesh.geometry);
    const world = new Float64Array(local.length);
    return { name: part, mesh, local, world, sphere: new THREE.Sphere() };
  });
}

/** Updates a solid's planes and bounding sphere to where its mesh is now. */
export function placeSolid(s: Solid) {
  planesInto(s.local, _m.copy(s.mesh.matrixWorld).invert(), s.world);
  for (let i = 0; i < s.world.length; i += 4) {
    const k = 1 / Math.hypot(s.world[i], s.world[i + 1], s.world[i + 2]);
    for (let q = 0; q < 4; q++) s.world[i + q] *= k;
  }
  if (!s.mesh.geometry.boundingSphere) s.mesh.geometry.computeBoundingSphere();
  s.sphere.copy(s.mesh.geometry.boundingSphere!).applyMatrix4(s.mesh.matrixWorld);
}

/** Metres from a point to the surface of a placed solid, or 0 when it is inside. */
export function distanceOutside({ world }: Solid, point: THREE.Vector3): number {
  let out = 0;
  for (let i = 0; i < world.length; i += 4) {
    const inward = world[i] * point.x + world[i + 1] * point.y + world[i + 2] * point.z;
    out = Math.max(out, -inward - world[i + 3]);
  }
  return out;
}

/** The part of a triangle or segment deeper than `depth` inside the planes, or null. */
function clipDeeper(shape: number[], planes: Planes, depth: number): number[] | null {
  let poly = shape;
  for (let p = 0; p < planes.length; p += 4) {
    const inside = (i: number) =>
      planes[p] * poly[i] +
      planes[p + 1] * poly[i + 1] +
      planes[p + 2] * poly[i + 2] +
      planes[p + 3] -
      depth;
    const next: number[] = [];
    for (let i = 0; i < poly.length; i += 3) {
      const j = (i + 3) % poly.length;
      const di = inside(i);
      const dj = inside(j);
      if (di >= 0) next.push(poly[i], poly[i + 1], poly[i + 2]);
      if (di >= 0 !== dj >= 0) {
        const k = di / (di - dj);
        for (let q = 0; q < 3; q++) next.push(poly[i + q] + (poly[j + q] - poly[i + q]) * k);
      }
    }
    if (next.length === 0) return null;
    poly = next;
  }
  return poly;
}

/** True when the whole box lies less than `depth` inside, so nothing in it can count. */
function boxStaysOut({ min, max }: THREE.Box3, planes: Planes, depth: number): boolean {
  for (let p = 0; p < planes.length; p += 4) {
    const [x, y, z, d] = [planes[p], planes[p + 1], planes[p + 2], planes[p + 3]];
    const most =
      x * (x > 0 ? max.x : min.x) + y * (y > 0 ? max.y : min.y) + z * (z > 0 ? max.z : min.z);
    if (most + d < depth) return true;
  }
  return false;
}

/** Deepest point of a triangle or segment list inside the planes, if deeper than `floor`. */
function deepest(item: Item, planes: Planes, floor: number) {
  const g = item.geometry;
  const stride = item.segments ? 6 : 9;
  let best: { depth: number; at: number[] } | null = null;
  let depth = floor;
  if (boxStaysOut(item.box, planes, floor)) return best;
  for (let i = 0; i + stride <= g.length; i += stride) {
    let outside = false;
    for (let p = 0; p < planes.length && !outside; p += 4) {
      outside = true;
      for (let k = i; k < i + stride && outside; k += 3) {
        const d =
          planes[p] * g[k] + planes[p + 1] * g[k + 1] + planes[p + 2] * g[k + 2] + planes[p + 3];
        outside = d < depth;
      }
    }
    if (outside) continue;
    const shape = Array.from(g.subarray(i, i + stride));
    let hit = clipDeeper(shape, planes, depth);
    if (!hit) continue;
    let [low, high] = [depth, 0.25];
    while (high - low > 0.0005) {
      const mid = (low + high) / 2;
      const deeper = clipDeeper(shape, planes, mid);
      if (deeper) [low, hit] = [mid, deeper];
      else high = mid;
    }
    depth = low;
    best = { depth, at: hit.slice(0, 3) };
  }
  return best;
}

const base = (name: string) => name.replace(/[LR]$/, '');
const sideOf = (name: string) => (/[LR]$/.test(name) ? name.slice(-1) : '');

/** Body parts that are joined, or that rest on each other in normal anatomy. */
const TOUCHING: Record<string, readonly string[]> = {
  chest: ['belly', 'traps', 'neck', 'shoulder', 'upperArm', 'pelvis'],
  belly: ['pelvis', 'hip', 'thigh', 'traps'],
  pelvis: ['hip', 'thigh'],
  traps: ['neck', 'shoulder', 'head', 'upperArm'],
  neck: ['head', 'shoulder'],
  shoulder: ['upperArm', 'elbow', 'head'],
  upperArm: ['elbow', 'forearm'],
  elbow: ['forearm'],
  hip: ['thigh'],
  thigh: ['knee', 'shin'],
  knee: ['shin', 'shoe', 'hip'],
  shin: ['shoe'],
};

function mayTouch(a: string, b: string): boolean {
  const [x, y] = [base(a), base(b)];
  if (a === b) return true;
  // Hands are meant to hold and press on things, including the other hand.
  if (x === 'hand' || y === 'hand') return true;
  if (sideOf(a) && sideOf(b) && sideOf(a) !== sideOf(b)) {
    return ['hip', 'thigh'].includes(x) && ['hip', 'thigh'].includes(y);
  }
  return !!(TOUCHING[x]?.includes(y) || TOUCHING[y]?.includes(x));
}

/** Bounding size of a part in centimetres, which tells apart the pieces of one machine. */
function sizeOf(object: THREE.Mesh | THREE.Line): string {
  const { geometry } = object;
  if (object instanceof THREE.Line) return 'line';
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const size = geometry.boundingBox!.getSize(new THREE.Vector3()).toArray();
  return `${size.map((n) => Math.round(n * 100)).join('x')}cm`;
}

function bendOf(from: THREE.Vector3, joint: THREE.Vector3, to: THREE.Vector3): number {
  const near = joint.clone().sub(from);
  return THREE.MathUtils.radToDeg(near.angleTo(to.clone().sub(joint)));
}

export type CheckOptions = {
  frames?: number;
  /** Report overlaps from this fraction of the limit, so a fix can aim for some clearance. */
  limitScale?: number;
  /** Replaces the saved fit; `{}` checks the exercise as authored. */
  fit?: ExerciseFit;
};

export type CheckResult = {
  /** Every overlap past its limit through one full rep, worst first. */
  clips: Clip[];
  /** Worst gap in cm between where a hand or foot should be and where the limb can reach. */
  missCm: number;
  /** Shortest and longest distance between hips and chest, in cm. */
  spineCm: [number, number];
  /** Bend of both elbows and both knees in degrees, for each frame in turn. */
  bends: number[];
  /** Both sides of the body do the same thing, so a fix must stay even as well. */
  mirrored: boolean;
  /** Feet that touch the floor at some point, and so must keep their height. */
  grounded: ('footL' | 'footR')[];
  /** Hands that hold a free weight for the whole rep. */
  holding: ('handL' | 'handR')[];
};

const isObject = (v: unknown): v is THREE.Object3D => v instanceof THREE.Object3D;
const isMesh = (v: unknown): v is THREE.Mesh => v instanceof THREE.Mesh;
const isLine = (v: unknown): v is THREE.Line => v instanceof THREE.Line;

export function createClippingChecker() {
  const eq = buildStudioEquipment(false);
  const mannequin = buildMannequin();
  const labels = new Map<THREE.Object3D, string>();
  const items = new Map<THREE.Object3D, Item>();

  const nameParts = (owner: object, prefix: string) => {
    for (const [key, value] of Object.entries(owner)) {
      for (const o of Array.isArray(value) ? value : [value]) {
        if (!isObject(o) || labels.has(o)) continue;
        labels.set(o, key === 'root' ? prefix || 'floor' : prefix ? `${prefix}.${key}` : key);
      }
    }
  };
  nameParts(eq, '');
  const use = eq.use.bind(eq);
  eq.use = ((key: LazyStationKey) => {
    const station = use(key);
    if (!labels.has(station.root)) nameParts(station, key);
    return station;
  }) as EquipmentSet['use'];

  const labelFor = (object: THREE.Object3D): string => {
    let o: THREE.Object3D | null = object;
    while (o && !labels.has(o)) o = o.parent;
    return (o && labels.get(o)) || 'equipment';
  };

  const solids = createSolids(mannequin);
  const bodyItems = solids.map((s): Item => ({
    label: s.name,
    geometry: triangles(s.mesh.geometry),
    segments: false,
    box: new THREE.Box3().setFromArray(triangles(s.mesh.geometry)),
  }));

  const itemFor = (o: THREE.Mesh | THREE.Line): Item => {
    const line = isLine(o);
    const cached = items.get(o);
    if (cached && !line) return cached;
    let geometry = triangles(o.geometry);
    if (line) {
      const pairs: number[] = [];
      const count = Math.min(geometry.length / 3, o.geometry.drawRange.count);
      for (let i = 0; i + 1 < count; i++) pairs.push(...geometry.subarray(i * 3, i * 3 + 6));
      geometry = Float64Array.from(pairs);
    }
    const item = {
      label: `${labelFor(o)} ${sizeOf(o)}`,
      geometry,
      segments: line,
      box: new THREE.Box3().setFromArray(geometry),
    };
    items.set(o, item);
    return item;
  };

  const isSoft = (o: THREE.Mesh | THREE.Line, label: string) =>
    /^(floor|floorMat|resistanceBand|swissBall|foamRoller|battleRopes)\b/.test(label) ||
    [o.material].flat().some((m) => m.userData.soft === true);

  return function check(
    exercise: Pick<ExerciseDemoEntry, 'animId' | 'tempo'>,
    { frames = 24, limitScale = 1, fit }: CheckOptions = {},
  ): CheckResult {
    const worst = new Map<string, Clip>();
    let cycle = 0;
    let miss = 0;
    let mirrored = true;
    const spine: [number, number] = [Infinity, 0];
    const bends: number[] = [];
    const grounded = new Set<'footL' | 'footR'>();
    let holding: CheckResult['holding'] = ['handL', 'handR'];
    const record = (item: Item, solid: Solid, matrix: THREE.Matrix4, limit: number) => {
      const key = `${solid.name}|${item.label}`;
      const local = new Float64Array(solid.world.length);
      planesInto(solid.world, matrix, local);
      const seen = worst.get(key);
      const hit = deepest(item, local, seen ? seen.depthCm / 100 : limit * limitScale);
      if (!hit) return;
      const at = _v.fromArray(hit.at).applyMatrix4(matrix);
      worst.set(key, {
        bodyPart: solid.name,
        other: item.label,
        depthCm: hit.depth * 100,
        limitCm: limit * 100,
        cycle,
        at: [at.x, at.y, at.z],
      });
    };

    for (let f = 0; f < frames; f++) {
      cycle = f / frames;
      const { pose } = evaluateExerciseAnimation(exercise, 0, eq, cycle, fit);
      const solved = solveRig(pose);
      mannequin.applyRig(solved);
      const held = handsHoldingWeights(eq, pose);
      holding = holding.filter((hand) => held.has(hand));
      const back = pose.pelvis.distanceTo(pose.ribcage) * 100;
      spine[0] = Math.min(spine[0], back);
      spine[1] = Math.max(spine[1], back);
      for (const part of ['hand', 'foot'] as const) {
        const [left, right] = [pose[`${part}L`], pose[`${part}R`]];
        const gap = Math.hypot(left.x + right.x, left.y - right.y, left.z - right.z);
        if (gap > 0.02) mirrored = false;
      }
      for (const side of ['L', 'R'] as const) {
        const { shoulder, elbow, hand, hip, knee, ankle } = solved[side];
        bends.push(bendOf(shoulder, elbow, hand), bendOf(hip, knee, ankle));
        if (pose[`foot${side}`].y < 0.02) grounded.add(`foot${side}`);
        miss = Math.max(
          miss,
          solved[side].hand.distanceTo(pose[`hand${side}`]),
          solved[side].sole.distanceTo(pose[`foot${side}`]),
        );
      }
      mannequin.root.updateMatrixWorld(true);
      eq.root.updateMatrixWorld(true);
      solids.forEach(placeSolid);

      eq.root.traverseVisible((o) => {
        if (!isMesh(o) && !isLine(o)) return;
        // Ropes and chains rewrite their points every frame.
        if (isLine(o) || !o.geometry.boundingSphere) {
          o.geometry.computeBoundingSphere();
        }
        _sphere.copy(o.geometry.boundingSphere!).applyMatrix4(o.matrixWorld);
        const toLocal = _m.copy(o.matrixWorld).invert();
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        const box = o.geometry.boundingBox!;
        const reaches = ({ center, radius }: THREE.Sphere) => {
          box.clampPoint(_v.copy(center).applyMatrix4(toLocal), _v);
          return _v.applyMatrix4(o.matrixWorld).distanceTo(center) < radius;
        };
        const near = solids.filter(
          (s) => base(s.name) !== 'hand' && s.sphere.intersectsSphere(_sphere) && reaches(s.sphere),
        );
        if (near.length === 0) return;
        const item = itemFor(o);
        const limit = isSoft(o, item.label) ? LIMIT.soft : LIMIT.hard;
        for (const s of near) {
          const thin = base(s.name) === 'shoe' && limit === LIMIT.hard;
          record(item, s, o.matrixWorld, thin ? LIMIT.shoe : limit);
        }
      });

      for (let a = 0; a < solids.length; a++) {
        for (let b = a + 1; b < solids.length; b++) {
          const [x, y] = [solids[a], solids[b]];
          if (!x.sphere.intersectsSphere(y.sphere) || mayTouch(x.name, y.name)) continue;
          record(bodyItems[b], x, y.mesh.matrixWorld, LIMIT.body);
        }
      }
    }
    const clips = [...worst.values()].sort((p, q) => q.depthCm / q.limitCm - p.depthCm / p.limitCm);
    return {
      clips,
      missCm: miss * 100,
      spineCm: spine,
      bends,
      mirrored,
      grounded: [...grounded],
      holding,
    };
  };
}

export function describeClip(c: Clip): string {
  const at = c.at.map((n) => n.toFixed(2)).join(', ');
  return `${c.bodyPart} <- ${c.other}: ${c.depthCm.toFixed(1)} cm (limit ${c.limitCm.toFixed(1)}) at cycle ${c.cycle.toFixed(2)}, point ${at}`;
}
