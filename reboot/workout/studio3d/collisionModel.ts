import * as THREE from 'three';

/**
 * Injectable byte reader seam so collision metadata and `.glb` / `.shanim` assets
 * load seamlessly in both Web (`fetch`) and Node/Vitest (`node:fs/promises`) without WebGL.
 */
export type AssetByteReader = (assetPath: string) => Promise<ArrayBuffer | Uint8Array>;

export type CollisionCapsuleProxy = {
  readonly name: string;
  readonly kind: 'capsule';
  readonly boneA: string;
  readonly boneB: string;
  readonly useTailB?: boolean;
  readonly radius: number;
  readonly trimStart: number;
  readonly trimEnd: number;
};

export type CollisionObbProxy = {
  readonly name: string;
  readonly kind: 'obb';
  readonly bone: string;
  readonly heelSocket: string;
  readonly ballBone: string;
  /** Half-extents in sole/OBB-local space `[halfWidthX, halfHeightY, halfLengthZ]` */
  readonly halfExtents: readonly [number, number, number];
  /** Center offset in bone-local space */
  readonly localCenterBone: readonly [number, number, number];
  /** Optional local orientation `[x, y, z, w]` from bone-local space to OBB axes */
  readonly localQuatBone?: readonly [number, number, number, number];
};

export type CollisionSphereProxy = {
  readonly name: string;
  readonly kind: 'sphere';
  readonly bone: string;
  readonly localOffsetGltf: readonly [number, number, number];
  readonly radius: number;
};

export type CollisionProxy = CollisionCapsuleProxy | CollisionObbProxy | CollisionSphereProxy;

export type CollisionRuleKind = 'forbidden' | 'contact_allowed';

export type CollisionPairRule = {
  readonly a: string;
  readonly b: string;
  readonly rule: CollisionRuleKind;
  readonly maxPenetrationM: number;
};

export type CollisionModelSpec = {
  readonly version: number;
  readonly statureM: number;
  readonly proxies: readonly CollisionProxy[];
  readonly pairs: readonly CollisionPairRule[];
};

export type WorldCapsule = {
  readonly name: string;
  readonly kind: 'capsule';
  readonly p0: THREE.Vector3;
  readonly p1: THREE.Vector3;
  readonly radius: number;
};

export type WorldSphere = {
  readonly name: string;
  readonly kind: 'sphere';
  readonly center: THREE.Vector3;
  readonly radius: number;
};

export type WorldObb = {
  readonly name: string;
  readonly kind: 'obb';
  readonly center: THREE.Vector3;
  /** Orthonormal unit axes [x, y, z] in world space */
  readonly axes: readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3];
  readonly halfExtents: readonly [number, number, number];
};

export type WorldCollisionProxy = WorldCapsule | WorldSphere | WorldObb;

export type CollisionPairViolation = {
  readonly a: string;
  readonly b: string;
  readonly rule: CollisionRuleKind;
  readonly penetrationM: number;
  readonly allowedM: number;
};

export type CollisionCheckResult = {
  readonly passed: boolean;
  readonly maxForbiddenPenetrationM: number;
  readonly maxContactSquashM: number;
  readonly worstForbiddenPair: string;
  readonly violations: readonly CollisionPairViolation[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asNumber(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Invalid collisionModel number for ${label}`);
  }
  return value;
}

function asString(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`Invalid collisionModel string for ${label}`);
  }
  return value;
}

function asVec3Tuple(value: unknown, label: string): readonly [number, number, number] {
  if (!Array.isArray(value) || value.length !== 3) {
    throw new Error(`Invalid collisionModel 3-tuple for ${label}`);
  }
  return [
    asNumber(value[0], `${label}[0]`),
    asNumber(value[1], `${label}[1]`),
    asNumber(value[2], `${label}[2]`),
  ];
}

function parseProxy(raw: unknown, idx: number): CollisionProxy {
  if (!isRecord(raw)) {
    throw new Error(`Invalid collision proxy at index ${idx}`);
  }
  const name = asString(raw.name, `proxies[${idx}].name`);
  const kind = asString(raw.kind, `proxies[${idx}].kind`);
  if (kind === 'capsule') {
    return {
      name,
      kind: 'capsule',
      boneA: asString(raw.boneA, `${name}.boneA`),
      boneB: asString(raw.boneB, `${name}.boneB`),
      useTailB: typeof raw.useTailB === 'boolean' ? raw.useTailB : undefined,
      radius: asNumber(raw.radius, `${name}.radius`),
      trimStart: asNumber(raw.trimStart, `${name}.trimStart`),
      trimEnd: asNumber(raw.trimEnd, `${name}.trimEnd`),
    };
  }
  if (kind === 'obb') {
    return {
      name,
      kind: 'obb',
      bone: asString(raw.bone, `${name}.bone`),
      heelSocket: asString(raw.heelSocket, `${name}.heelSocket`),
      ballBone: asString(raw.ballBone, `${name}.ballBone`),
      halfExtents: asVec3Tuple(raw.halfExtents, `${name}.halfExtents`),
      localCenterBone: asVec3Tuple(raw.localCenterBone, `${name}.localCenterBone`),
      localQuatBone:
        Array.isArray(raw.localQuatBone) && raw.localQuatBone.length === 4
          ? [
              asNumber(raw.localQuatBone[0], `${name}.localQuatBone[0]`),
              asNumber(raw.localQuatBone[1], `${name}.localQuatBone[1]`),
              asNumber(raw.localQuatBone[2], `${name}.localQuatBone[2]`),
              asNumber(raw.localQuatBone[3], `${name}.localQuatBone[3]`),
            ]
          : undefined,
    };
  }
  if (kind === 'sphere') {
    return {
      name,
      kind: 'sphere',
      bone: asString(raw.bone, `${name}.bone`),
      localOffsetGltf: asVec3Tuple(raw.localOffsetGltf, `${name}.localOffsetGltf`),
      radius: asNumber(raw.radius, `${name}.radius`),
    };
  }
  throw new Error(`Unsupported collision proxy kind "${kind}" on "${name}"`);
}

function parsePair(raw: unknown, idx: number): CollisionPairRule {
  if (!isRecord(raw)) {
    throw new Error(`Invalid collision pair at index ${idx}`);
  }
  const rule = raw.rule;
  if (rule !== 'forbidden' && rule !== 'contact_allowed') {
    throw new Error(`Invalid collision pair rule at index ${idx}`);
  }
  return {
    a: asString(raw.a, `pairs[${idx}].a`),
    b: asString(raw.b, `pairs[${idx}].b`),
    rule,
    maxPenetrationM: asNumber(raw.maxPenetrationM, `pairs[${idx}].maxPenetrationM`),
  };
}

export function parseCollisionModelSpec(raw: unknown): CollisionModelSpec {
  if (!isRecord(raw)) {
    throw new Error('collisionProxies block must be a JSON object');
  }
  if (!Array.isArray(raw.proxies) || !Array.isArray(raw.pairs)) {
    throw new Error('collisionProxies block must define proxies and pairs arrays');
  }
  return {
    version: asNumber(raw.version, 'version'),
    statureM: asNumber(raw.statureM, 'statureM'),
    proxies: raw.proxies.map(parseProxy),
    pairs: raw.pairs.map(parsePair),
  };
}

/**
 * Extracts `collisionProxies` from Three.js `gltf.userData`, `gltf.scene.userData`, or node `userData`.
 */
export function parseCollisionProxiesFromUserData(userData: unknown): CollisionModelSpec | null {
  if (!isRecord(userData)) return null;
  if (userData.collisionProxies === undefined) return null;
  return parseCollisionModelSpec(userData.collisionProxies);
}

/**
 * Parses `collisionProxies` from `tools/motion-pipeline/mannequin_v2_rest.json` object.
 */
export function parseCollisionProxiesFromRestJson(restJson: unknown): CollisionModelSpec {
  if (!isRecord(restJson) || restJson.collisionProxies === undefined) {
    throw new Error('mannequin_v2_rest.json does not contain collisionProxies');
  }
  return parseCollisionModelSpec(restJson.collisionProxies);
}

/**
 * Parses the glTF 2.0 JSON chunk directly from raw `.glb` bytes and extracts `extras.collisionProxies`
 * without requiring WebGL or DOM (`GLTFLoader`).
 */
export function parseCollisionProxiesFromGlbBytes(
  glbBytes: ArrayBuffer | Uint8Array,
): CollisionModelSpec {
  const bytes = glbBytes instanceof Uint8Array ? glbBytes : new Uint8Array(glbBytes);
  if (bytes.byteLength < 20) {
    throw new Error('Invalid GLB buffer: too small');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = view.getUint32(0, true);
  const version = view.getUint32(4, true);
  if (magic !== 0x46546c67 || version !== 2) {
    throw new Error('Invalid GLB header magic or version');
  }
  const jsonLen = view.getUint32(12, true);
  const chunkType = view.getUint32(16, true);
  if (chunkType !== 0x4e4f534a || 20 + jsonLen > bytes.byteLength) {
    throw new Error('Invalid GLB JSON chunk');
  }
  const jsonText = new TextDecoder('utf-8').decode(bytes.subarray(20, 20 + jsonLen));
  const gltf: unknown = JSON.parse(jsonText);
  if (!isRecord(gltf)) {
    throw new Error('Invalid glTF root JSON');
  }

  const fromRootExtras = parseCollisionProxiesFromUserData(gltf.extras);
  if (fromRootExtras) return fromRootExtras;

  if (Array.isArray(gltf.scenes) && gltf.scenes.length > 0 && isRecord(gltf.scenes[0])) {
    const fromScene = parseCollisionProxiesFromUserData(gltf.scenes[0].extras);
    if (fromScene) return fromScene;
  }

  if (Array.isArray(gltf.nodes)) {
    for (const node of gltf.nodes) {
      if (isRecord(node)) {
        const fromNode = parseCollisionProxiesFromUserData(node.extras);
        if (fromNode) return fromNode;
      }
    }
  }

  throw new Error('GLB does not contain extras.collisionProxies');
}

const defaultBrowserByteReader: AssetByteReader = async (assetPath: string) => {
  const res = await fetch(assetPath);
  if (!res.ok) {
    throw new Error(`Failed to fetch collision asset ${assetPath}: HTTP ${res.status}`);
  }
  return res.arrayBuffer();
};

/**
 * Loads `CollisionModelSpec` from `.glb` or `mannequin_v2_rest.json` using an injectable `AssetByteReader`.
 */
export async function loadCollisionModel(
  reader: AssetByteReader = defaultBrowserByteReader,
  assetPath = '/studio3d/forma_skinned_v2.glb',
): Promise<CollisionModelSpec> {
  const raw = await reader(assetPath);
  if (assetPath.toLowerCase().endsWith('.json')) {
    const bytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
    const parsed: unknown = JSON.parse(new TextDecoder('utf-8').decode(bytes));
    return parseCollisionProxiesFromRestJson(parsed);
  }
  return parseCollisionProxiesFromGlbBytes(raw);
}

// ============================================================================
// Fast 3D Geometry & Clearance Evaluators
// ============================================================================

const _d1 = new THREE.Vector3();
const _d2 = new THREE.Vector3();
const _r = new THREE.Vector3();
const _c1 = new THREE.Vector3();
const _c2 = new THREE.Vector3();
const _tmpPt = new THREE.Vector3();
const _localPt = new THREE.Vector3();
const _clamped = new THREE.Vector3();

export function pointSegmentDistance(
  point: THREE.Vector3,
  segA: THREE.Vector3,
  segB: THREE.Vector3,
): number {
  _d1.subVectors(segB, segA);
  const lenSq = _d1.lengthSq();
  if (lenSq <= 1e-10) {
    return point.distanceTo(segA);
  }
  _r.subVectors(point, segA);
  const t = Math.max(0, Math.min(1, _r.dot(_d1) / lenSq));
  _c1.copy(segA).addScaledVector(_d1, t);
  return point.distanceTo(_c1);
}

export function segmentSegmentDistance(
  p1: THREE.Vector3,
  q1: THREE.Vector3,
  p2: THREE.Vector3,
  q2: THREE.Vector3,
): number {
  _d1.subVectors(q1, p1);
  _d2.subVectors(q2, p2);
  _r.subVectors(p1, p2);
  const a = _d1.dot(_d1);
  const e = _d2.dot(_d2);
  const f = _d2.dot(_r);
  const eps = 1e-8;
  let s = 0;
  let t = 0;

  if (a <= eps && e <= eps) {
    return p1.distanceTo(p2);
  }
  if (a <= eps) {
    t = Math.max(0, Math.min(1, f / e));
  } else {
    const c = _d1.dot(_r);
    if (e <= eps) {
      s = Math.max(0, Math.min(1, -c / a));
    } else {
      const b = _d1.dot(_d2);
      const denom = a * e - b * b;
      s = denom !== 0 ? Math.max(0, Math.min(1, (b * f - c * e) / denom)) : 0;
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = Math.max(0, Math.min(1, -c / a));
      } else if (t > 1) {
        t = 1;
        s = Math.max(0, Math.min(1, (b - c) / a));
      }
    }
  }
  _c1.copy(p1).addScaledVector(_d1, s);
  _c2.copy(p2).addScaledVector(_d2, t);
  return _c1.distanceTo(_c2);
}

export function capsuleCapsulePenetration(a: WorldCapsule, b: WorldCapsule): number {
  const dist = segmentSegmentDistance(a.p0, a.p1, b.p0, b.p1);
  return a.radius + b.radius - dist;
}

export function capsuleSpherePenetration(cap: WorldCapsule, sph: WorldSphere): number {
  const dist = pointSegmentDistance(sph.center, cap.p0, cap.p1);
  return cap.radius + sph.radius - dist;
}

export function sphereSpherePenetration(a: WorldSphere, b: WorldSphere): number {
  return a.radius + b.radius - a.center.distanceTo(b.center);
}

/**
 * Signed distance from a world point to an oriented bounding box (negative inside, positive outside).
 */
export function pointObbSignedDistance(point: THREE.Vector3, obb: WorldObb): number {
  _r.subVectors(point, obb.center);
  const lx = _r.dot(obb.axes[0]);
  const ly = _r.dot(obb.axes[1]);
  const lz = _r.dot(obb.axes[2]);
  const [hx, hy, hz] = obb.halfExtents;
  const dx = Math.abs(lx) - hx;
  const dy = Math.abs(ly) - hy;
  const dz = Math.abs(lz) - hz;
  const outDist = Math.hypot(Math.max(0, dx), Math.max(0, dy), Math.max(0, dz));
  const inDist = Math.min(0, Math.max(dx, dy, dz));
  return outDist + inDist;
}

function segmentToObbDistance(p0: THREE.Vector3, p1: THREE.Vector3, obb: WorldObb): number {
  // Golden-section search on convex distance-to-OBB function over t in [0, 1]
  const evalAt = (t: number): number => {
    _tmpPt.lerpVectors(p0, p1, t);
    _r.subVectors(_tmpPt, obb.center);
    _localPt.set(_r.dot(obb.axes[0]), _r.dot(obb.axes[1]), _r.dot(obb.axes[2]));
    _clamped.set(
      Math.max(-obb.halfExtents[0], Math.min(obb.halfExtents[0], _localPt.x)),
      Math.max(-obb.halfExtents[1], Math.min(obb.halfExtents[1], _localPt.y)),
      Math.max(-obb.halfExtents[2], Math.min(obb.halfExtents[2], _localPt.z)),
    );
    const out = _localPt.distanceTo(_clamped);
    if (out > 0) return out;
    const dx = Math.abs(_localPt.x) - obb.halfExtents[0];
    const dy = Math.abs(_localPt.y) - obb.halfExtents[1];
    const dz = Math.abs(_localPt.z) - obb.halfExtents[2];
    return Math.max(dx, dy, dz);
  };

  let a = 0;
  let b = 1;
  const phi = (Math.sqrt(5) - 1) * 0.5;
  let x1 = b - phi * (b - a);
  let x2 = a + phi * (b - a);
  let f1 = evalAt(x1);
  let f2 = evalAt(x2);
  for (let i = 0; i < 12; i++) {
    if (f1 < f2) {
      b = x2;
      x2 = x1;
      f2 = f1;
      x1 = b - phi * (b - a);
      f1 = evalAt(x1);
    } else {
      a = x1;
      x1 = x2;
      f1 = f2;
      x2 = a + phi * (b - a);
      f2 = evalAt(x2);
    }
  }
  return Math.min(evalAt(0), evalAt(1), Math.min(f1, f2));
}

export function capsuleObbPenetration(cap: WorldCapsule, obb: WorldObb): number {
  return cap.radius - segmentToObbDistance(cap.p0, cap.p1, obb);
}

export function sphereObbPenetration(sph: WorldSphere, obb: WorldObb): number {
  return sph.radius - pointObbSignedDistance(sph.center, obb);
}

function obbObbPenetration(a: WorldObb, b: WorldObb): number {
  // Fast sphere-envelope pre-check + SAT across face normals
  const ra = Math.hypot(a.halfExtents[0], a.halfExtents[1], a.halfExtents[2]);
  const rb = Math.hypot(b.halfExtents[0], b.halfExtents[1], b.halfExtents[2]);
  const centerDist = a.center.distanceTo(b.center);
  if (centerDist > ra + rb) return ra + rb - centerDist;

  _r.subVectors(b.center, a.center);
  let minOverlap = Infinity;
  const testAxis = (axis: THREE.Vector3) => {
    const projA =
      Math.abs(axis.dot(a.axes[0])) * a.halfExtents[0] +
      Math.abs(axis.dot(a.axes[1])) * a.halfExtents[1] +
      Math.abs(axis.dot(a.axes[2])) * a.halfExtents[2];
    const projB =
      Math.abs(axis.dot(b.axes[0])) * b.halfExtents[0] +
      Math.abs(axis.dot(b.axes[1])) * b.halfExtents[1] +
      Math.abs(axis.dot(b.axes[2])) * b.halfExtents[2];
    const dist = Math.abs(_r.dot(axis));
    const overlap = projA + projB - dist;
    if (overlap < minOverlap) minOverlap = overlap;
  };
  testAxis(a.axes[0]);
  testAxis(a.axes[1]);
  testAxis(a.axes[2]);
  testAxis(b.axes[0]);
  testAxis(b.axes[1]);
  testAxis(b.axes[2]);
  return minOverlap;
}

/**
 * Signed vertical clearance of an OBB's lowest corner above a horizontal surface `planeY` (`y = 0` floor).
 */
export function obbSurfaceClearance(obb: WorldObb, planeY = 0): number {
  const dropY =
    Math.abs(obb.axes[0].y) * obb.halfExtents[0] +
    Math.abs(obb.axes[1].y) * obb.halfExtents[1] +
    Math.abs(obb.axes[2].y) * obb.halfExtents[2];
  return obb.center.y - dropY - planeY;
}

/**
 * Signed vertical clearance of a capsule's lowest surface point above a horizontal surface `planeY`.
 */
export function capsuleSurfaceClearance(cap: WorldCapsule, planeY = 0): number {
  return Math.min(cap.p0.y, cap.p1.y) - cap.radius - planeY;
}

export function proxyPairPenetration(a: WorldCollisionProxy, b: WorldCollisionProxy): number {
  if (a.kind === 'capsule' && b.kind === 'capsule') return capsuleCapsulePenetration(a, b);
  if (a.kind === 'capsule' && b.kind === 'sphere') return capsuleSpherePenetration(a, b);
  if (a.kind === 'sphere' && b.kind === 'capsule') return capsuleSpherePenetration(b, a);
  if (a.kind === 'capsule' && b.kind === 'obb') return capsuleObbPenetration(a, b);
  if (a.kind === 'obb' && b.kind === 'capsule') return capsuleObbPenetration(b, a);
  if (a.kind === 'sphere' && b.kind === 'sphere') return sphereSpherePenetration(a, b);
  if (a.kind === 'sphere' && b.kind === 'obb') return sphereObbPenetration(a, b);
  if (a.kind === 'obb' && b.kind === 'sphere') return sphereObbPenetration(b, a);
  if (a.kind === 'obb' && b.kind === 'obb') return obbObbPenetration(a, b);
  return 0;
}

const _posA = new THREE.Vector3();
const _posB = new THREE.Vector3();
const _span = new THREE.Vector3();

/**
 * Instantiates all world-space collision primitives from bone world matrices and audits all
 * `forbidden` and `contact_allowed` pairs.
 */
export function buildWorldCollisionProxies(
  model: CollisionModelSpec,
  boneWorldMatrices: Readonly<Record<string, THREE.Matrix4>>,
  headTailPosition?: THREE.Vector3,
): Record<string, WorldCollisionProxy> {
  const out: Record<string, WorldCollisionProxy> = {};

  for (const proxy of model.proxies) {
    if (proxy.kind === 'capsule') {
      const mA = boneWorldMatrices[proxy.boneA];
      const mB = boneWorldMatrices[proxy.boneB];
      if (!mA || !mB) continue;
      _posA.setFromMatrixPosition(mA);
      if (proxy.useTailB && headTailPosition) {
        _posB.copy(headTailPosition);
      } else if (proxy.useTailB) {
        // Fallback: extrapolate 0.16m along boneB +Y
        _posB.set(0, 0.16, 0).applyMatrix4(mB);
      } else {
        _posB.setFromMatrixPosition(mB);
      }
      _span.subVectors(_posB, _posA);
      out[proxy.name] = {
        name: proxy.name,
        kind: 'capsule',
        p0: _posA.clone().addScaledVector(_span, proxy.trimStart),
        p1: _posB.clone().addScaledVector(_span, -proxy.trimEnd),
        radius: proxy.radius,
      };
    } else if (proxy.kind === 'sphere') {
      const m = boneWorldMatrices[proxy.bone];
      if (!m) continue;
      const center = new THREE.Vector3(
        proxy.localOffsetGltf[0],
        proxy.localOffsetGltf[1],
        proxy.localOffsetGltf[2],
      ).applyMatrix4(m);
      out[proxy.name] = {
        name: proxy.name,
        kind: 'sphere',
        center,
        radius: proxy.radius,
      };
    } else if (proxy.kind === 'obb') {
      const m = boneWorldMatrices[proxy.bone];
      if (!m) continue;
      const center = new THREE.Vector3(
        proxy.localCenterBone[0],
        proxy.localCenterBone[1],
        proxy.localCenterBone[2],
      ).applyMatrix4(m);
      const ax = new THREE.Vector3();
      const ay = new THREE.Vector3();
      const az = new THREE.Vector3();
      if (proxy.localQuatBone) {
        const obbMat = new THREE.Matrix4().multiplyMatrices(
          m,
          new THREE.Matrix4().makeRotationFromQuaternion(
            new THREE.Quaternion(
              proxy.localQuatBone[0],
              proxy.localQuatBone[1],
              proxy.localQuatBone[2],
              proxy.localQuatBone[3],
            ),
          ),
        );
        obbMat.extractBasis(ax, ay, az);
      } else {
        m.extractBasis(ax, ay, az);
      }
      ax.normalize();
      ay.normalize();
      az.normalize();
      out[proxy.name] = {
        name: proxy.name,
        kind: 'obb',
        center,
        axes: [ax, ay, az],
        halfExtents: proxy.halfExtents,
      };
    }
  }

  return out;
}

export function evaluateCollisionModel(
  model: CollisionModelSpec,
  boneWorldMatrices: Readonly<Record<string, THREE.Matrix4>>,
  headTailPosition?: THREE.Vector3,
): CollisionCheckResult {
  const worldProxies = buildWorldCollisionProxies(model, boneWorldMatrices, headTailPosition);
  let maxForbidden = 0;
  let maxContact = 0;
  let worstForbiddenPair = '';
  const violations: CollisionPairViolation[] = [];

  for (const pair of model.pairs) {
    const pa = worldProxies[pair.a];
    const pb = worldProxies[pair.b];
    if (!pa || !pb) continue;
    const pen = proxyPairPenetration(pa, pb);
    if (pair.rule === 'forbidden') {
      if (pen > maxForbidden) {
        maxForbidden = pen;
        worstForbiddenPair = `${pair.a}<->${pair.b}`;
      }
      if (pen > pair.maxPenetrationM) {
        violations.push({
          a: pair.a,
          b: pair.b,
          rule: pair.rule,
          penetrationM: pen,
          allowedM: pair.maxPenetrationM,
        });
      }
    } else {
      if (pen > maxContact) {
        maxContact = pen;
      }
      if (pen > pair.maxPenetrationM) {
        violations.push({
          a: pair.a,
          b: pair.b,
          rule: pair.rule,
          penetrationM: pen,
          allowedM: pair.maxPenetrationM,
        });
      }
    }
  }

  return {
    passed: violations.length === 0,
    maxForbiddenPenetrationM: maxForbidden,
    maxContactSquashM: maxContact,
    worstForbiddenPair,
    violations,
  };
}
