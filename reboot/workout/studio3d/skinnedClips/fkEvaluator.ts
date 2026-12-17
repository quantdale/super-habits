import * as THREE from 'three';
import type { SkinnedSkeletalClip } from '@/reboot/workout/studio3d/skinnedClips/types';
import {
  FORMA_SKINNED_REST_NODES,
  type GltfRestNode,
} from '@/reboot/workout/studio3d/skinnedClips/skeletonRest';

export type CapsuleSpec = {
  readonly name: string;
  readonly boneA: string;
  readonly boneB: string;
  readonly radius: number;
  readonly trimStart: number;
  readonly trimEnd: number;
};

/**
 * Calibrated anatomical body capsules matching `forma_skinned_v2` (1.78m athletic build).
 * Mirrors `scripts/motion-pipeline/bio_core.py` CAPSULE_DEFS exactly.
 */
export const SKINNED_CAPSULE_SPECS: readonly CapsuleSpec[] = [
  {
    name: 'pelvis',
    boneA: 'pelvis',
    boneB: 'spine_01',
    radius: 0.112,
    trimStart: 0.0,
    trimEnd: 0.0,
  },
  {
    name: 'abdomen',
    boneA: 'spine_01',
    boneB: 'spine_03',
    radius: 0.108,
    trimStart: 0.05,
    trimEnd: 0.05,
  },
  {
    name: 'thorax',
    boneA: 'spine_02',
    boneB: 'neck_01',
    radius: 0.122,
    trimStart: 0.1,
    trimEnd: 0.15,
  },
  { name: 'head', boneA: 'neck_01', boneB: 'head', radius: 0.092, trimStart: 0.15, trimEnd: 0.0 },
  {
    name: 'upperarm_l',
    boneA: 'upperarm_l',
    boneB: 'lowerarm_l',
    radius: 0.043,
    trimStart: 0.14,
    trimEnd: 0.08,
  },
  {
    name: 'upperarm_r',
    boneA: 'upperarm_r',
    boneB: 'lowerarm_r',
    radius: 0.043,
    trimStart: 0.14,
    trimEnd: 0.08,
  },
  {
    name: 'lowerarm_l',
    boneA: 'lowerarm_l',
    boneB: 'hand_l',
    radius: 0.035,
    trimStart: 0.08,
    trimEnd: 0.08,
  },
  {
    name: 'lowerarm_r',
    boneA: 'lowerarm_r',
    boneB: 'hand_r',
    radius: 0.035,
    trimStart: 0.08,
    trimEnd: 0.08,
  },
  {
    name: 'hand_l',
    boneA: 'hand_l',
    boneB: 'middle_02_l',
    radius: 0.028,
    trimStart: 0.0,
    trimEnd: 0.0,
  },
  {
    name: 'hand_r',
    boneA: 'hand_r',
    boneB: 'middle_02_r',
    radius: 0.028,
    trimStart: 0.0,
    trimEnd: 0.0,
  },
  {
    name: 'thigh_l',
    boneA: 'thigh_l',
    boneB: 'calf_l',
    radius: 0.07,
    trimStart: 0.14,
    trimEnd: 0.08,
  },
  {
    name: 'thigh_r',
    boneA: 'thigh_r',
    boneB: 'calf_r',
    radius: 0.07,
    trimStart: 0.14,
    trimEnd: 0.08,
  },
  {
    name: 'calf_l',
    boneA: 'calf_l',
    boneB: 'foot_l',
    radius: 0.045,
    trimStart: 0.08,
    trimEnd: 0.1,
  },
  {
    name: 'calf_r',
    boneA: 'calf_r',
    boneB: 'foot_r',
    radius: 0.045,
    trimStart: 0.08,
    trimEnd: 0.1,
  },
];

export const SKINNED_COLLISION_PAIRS: readonly (readonly [string, string])[] = [
  ['upperarm_l', 'thigh_l'],
  ['upperarm_l', 'thigh_r'],
  ['upperarm_l', 'calf_l'],
  ['upperarm_l', 'calf_r'],
  ['upperarm_l', 'abdomen'],
  ['upperarm_l', 'pelvis'],
  ['upperarm_l', 'head'],
  ['upperarm_r', 'thigh_l'],
  ['upperarm_r', 'thigh_r'],
  ['upperarm_r', 'calf_l'],
  ['upperarm_r', 'calf_r'],
  ['upperarm_r', 'abdomen'],
  ['upperarm_r', 'pelvis'],
  ['upperarm_r', 'head'],
  ['lowerarm_l', 'thigh_l'],
  ['lowerarm_l', 'thigh_r'],
  ['lowerarm_l', 'calf_l'],
  ['lowerarm_l', 'calf_r'],
  ['lowerarm_l', 'thorax'],
  ['lowerarm_l', 'abdomen'],
  ['lowerarm_l', 'pelvis'],
  ['lowerarm_l', 'head'],
  ['lowerarm_r', 'thigh_l'],
  ['lowerarm_r', 'thigh_r'],
  ['lowerarm_r', 'calf_l'],
  ['lowerarm_r', 'calf_r'],
  ['lowerarm_r', 'thorax'],
  ['lowerarm_r', 'abdomen'],
  ['lowerarm_r', 'pelvis'],
  ['lowerarm_r', 'head'],
  ['lowerarm_l', 'lowerarm_r'],
  ['hand_l', 'thigh_l'],
  ['hand_l', 'thigh_r'],
  ['hand_l', 'calf_l'],
  ['hand_l', 'calf_r'],
  ['hand_l', 'thorax'],
  ['hand_l', 'abdomen'],
  ['hand_l', 'pelvis'],
  ['hand_r', 'thigh_l'],
  ['hand_r', 'thigh_r'],
  ['hand_r', 'calf_l'],
  ['hand_r', 'calf_r'],
  ['hand_r', 'thorax'],
  ['hand_r', 'abdomen'],
  ['hand_r', 'pelvis'],
  ['thigh_l', 'thigh_r'],
  ['thigh_l', 'calf_r'],
  ['thigh_r', 'calf_l'],
  ['calf_l', 'calf_r'],
  ['thigh_l', 'thorax'],
  ['thigh_r', 'thorax'],
];

const TOPO_ORDER: string[] = (() => {
  const ordered: string[] = [];
  const visited = new Set<string>();
  const visit = (name: string) => {
    if (visited.has(name)) return;
    const node = FORMA_SKINNED_REST_NODES[name];
    if (!node) return;
    if (node.parent && FORMA_SKINNED_REST_NODES[node.parent]) {
      visit(node.parent);
    }
    visited.add(name);
    ordered.push(name);
  };
  for (const name of Object.keys(FORMA_SKINNED_REST_NODES)) {
    visit(name);
  }
  return ordered;
})();

function samplePositionTrack(
  arr: readonly number[],
  idx0: number,
  idx1: number,
  alpha: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  const o0 = idx0 * 3;
  const o1 = idx1 * 3;
  return out.set(
    arr[o0] + (arr[o1] - arr[o0]) * alpha,
    arr[o0 + 1] + (arr[o1 + 1] - arr[o0 + 1]) * alpha,
    arr[o0 + 2] + (arr[o1 + 2] - arr[o0 + 2]) * alpha,
  );
}

const _q0 = new THREE.Quaternion();
const _q1 = new THREE.Quaternion();

function sampleQuaternionTrack(
  arr: readonly number[],
  idx0: number,
  idx1: number,
  alpha: number,
  out: THREE.Quaternion,
): THREE.Quaternion {
  const o0 = idx0 * 4;
  const o1 = idx1 * 4;
  _q0.set(arr[o0], arr[o0 + 1], arr[o0 + 2], arr[o0 + 3]).normalize();
  _q1.set(arr[o1], arr[o1 + 1], arr[o1 + 2], arr[o1 + 3]).normalize();
  return out.copy(_q0).slerp(_q1, alpha).normalize();
}

export type EvaluatedSkeletonFrame = {
  readonly positions: Record<string, THREE.Vector3>;
  readonly worldMatrices: Record<string, THREE.Matrix4>;
};

/**
 * Deterministically evaluates all 54 glTF joint world transforms of a `SkinnedSkeletalClip`
 * at normalized `cycle01 ∈ [0, 1)` in Three.js Y-up space, matching `THREE.AnimationMixer`.
 */
export function evaluateSkinnedClipFK(
  clip: SkinnedSkeletalClip,
  cycle01: number,
): EvaluatedSkeletonFrame {
  const wrapped = ((cycle01 % 1) + 1) % 1;
  const n = clip.frameCount;
  const fFloat = wrapped * (n - 1);
  const idx0 = Math.min(n - 2, Math.max(0, Math.floor(fFloat)));
  const idx1 = idx0 + 1;
  const alpha = fFloat - idx0;

  const worldMatrices: Record<string, THREE.Matrix4> = {};
  const positions: Record<string, THREE.Vector3> = {};
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const localMat = new THREE.Matrix4();

  for (const name of TOPO_ORDER) {
    const rest: GltfRestNode = FORMA_SKINNED_REST_NODES[name];
    const posTrack = clip.positions[name];
    if (posTrack) {
      samplePositionTrack(posTrack, idx0, idx1, alpha, pos);
    } else {
      pos.set(rest.t[0], rest.t[1], rest.t[2]);
    }
    const rotTrack = clip.rotations[name];
    if (rotTrack) {
      sampleQuaternionTrack(rotTrack, idx0, idx1, alpha, quat);
    } else {
      quat.set(rest.r[0], rest.r[1], rest.r[2], rest.r[3]);
    }
    scale.set(rest.s[0], rest.s[1], rest.s[2]);
    localMat.compose(pos, quat, scale);

    const worldMat = new THREE.Matrix4();
    if (rest.parent && worldMatrices[rest.parent]) {
      worldMat.multiplyMatrices(worldMatrices[rest.parent], localMat);
    } else {
      worldMat.copy(localMat);
    }
    worldMatrices[name] = worldMat;
    positions[name] = new THREE.Vector3().setFromMatrixPosition(worldMat);
  }

  return { positions, worldMatrices };
}

export function segmentSegmentDistance(
  p1: THREE.Vector3,
  q1: THREE.Vector3,
  p2: THREE.Vector3,
  q2: THREE.Vector3,
): number {
  const d1 = new THREE.Vector3().subVectors(q1, p1);
  const d2 = new THREE.Vector3().subVectors(q2, p2);
  const r = new THREE.Vector3().subVectors(p1, p2);
  const a = d1.dot(d1);
  const e = d2.dot(d2);
  const f = d2.dot(r);
  const EPS = 1e-8;
  let s = 0;
  let t = 0;
  if (a <= EPS && e <= EPS) {
    return p1.distanceTo(p2);
  }
  if (a <= EPS) {
    t = Math.max(0, Math.min(1, f / e));
  } else {
    const c = d1.dot(r);
    if (e <= EPS) {
      s = Math.max(0, Math.min(1, -c / a));
    } else {
      const b = d1.dot(d2);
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
  const c1 = p1.clone().addScaledVector(d1, s);
  const c2 = p2.clone().addScaledVector(d2, t);
  return c1.distanceTo(c2);
}

export function jointInteriorAngleDeg(
  a: THREE.Vector3,
  b: THREE.Vector3,
  c: THREE.Vector3,
): number {
  const v1 = new THREE.Vector3().subVectors(a, b);
  const v2 = new THREE.Vector3().subVectors(c, b);
  if (v1.lengthSq() < 1e-10 || v2.lengthSq() < 1e-10) return 180;
  const cos = Math.max(-1, Math.min(1, v1.normalize().dot(v2.normalize())));
  return (Math.acos(cos) * 180) / Math.PI;
}

export type CollisionAuditResult = {
  readonly maxPenetrationCm: number;
  readonly worstPair: string;
  readonly worstCycle01: number;
  readonly offendingFrames: number;
};

export function auditSkinnedClipCollisions(
  clip: SkinnedSkeletalClip,
  sampleCount = 96,
): CollisionAuditResult {
  let maxPen = 0;
  let worstPair = '';
  let worstCycle01 = 0;
  let offendingFrames = 0;

  for (let i = 0; i < sampleCount; i++) {
    const c = i / sampleCount;
    const { positions } = evaluateSkinnedClipFK(clip, c);
    const caps: Record<string, { p0: THREE.Vector3; p1: THREE.Vector3; r: number }> = {};
    for (const spec of SKINNED_CAPSULE_SPECS) {
      const a = positions[spec.boneA];
      const b = positions[spec.boneB];
      if (!a || !b) continue;
      const v = new THREE.Vector3().subVectors(b, a);
      caps[spec.name] = {
        p0: a.clone().addScaledVector(v, spec.trimStart),
        p1: b.clone().addScaledVector(v, -spec.trimEnd),
        r: spec.radius,
      };
    }

    let frameMax = 0;
    for (const [na, nb] of SKINNED_COLLISION_PAIRS) {
      const ca = caps[na];
      const cb = caps[nb];
      if (!ca || !cb) continue;
      const dist = segmentSegmentDistance(ca.p0, ca.p1, cb.p0, cb.p1);
      const pen = ca.r + cb.r - dist;
      if (pen > frameMax) frameMax = pen;
      if (pen > maxPen) {
        maxPen = pen;
        worstPair = `${na}<->${nb}`;
        worstCycle01 = c;
      }
    }
    if (frameMax > 0.002) {
      offendingFrames++;
    }
  }

  return {
    maxPenetrationCm: Number((maxPen * 100).toFixed(3)),
    worstPair,
    worstCycle01,
    offendingFrames,
  };
}
