import * as THREE from 'three';
import type { MovementAnimId } from '@/reboot/workout/exerciseTypes';
import {
  buildWorldCollisionProxies,
  capsuleSurfaceClearance,
  evaluateCollisionModel,
  obbSurfaceClearance,
  type CollisionModelSpec,
  type CollisionPairViolation,
} from '@/reboot/workout/studio3d/collisionModel';
import type { EquipmentStationId } from '@/reboot/workout/studio3d/equipmentInteraction';
import type {
  ShanimEquipmentBinding,
  SkinnedSkeletalClip,
} from '@/reboot/workout/studio3d/skinnedClips/types';

export type GltfRestNode = {
  readonly parent: string | null;
  readonly t: readonly [number, number, number];
  readonly r: readonly [number, number, number, number];
  readonly s: readonly [number, number, number];
};

/** Exact `head` bone length in `tools/motion-pipeline/mannequin_v2_rest.json` (meters). */
export const HEAD_TAIL_LOCAL_Y = 0.15865;

/**
 * Exact 66-bone glTF rest-pose node hierarchy matching `public/studio3d/forma_skinned_v2.glb`
 * and `tools/motion-pipeline/mannequin_v2_rest.json`.
 */
export const MANNEQUIN_V2_REST_NODES: Readonly<Record<string, GltfRestNode>> = {
  head: {
    parent: 'neck_01',
    t: [0, 0.1100001, 0],
    r: [-0.1287675, 0, 0, 0.9916748],
    s: [1, 0.9999999, 0.9999999],
  },
  neck_01: {
    parent: 'spine_04',
    t: [0, 0.1863617, 0],
    r: [0.0591064, -1e-7, 0, 0.9982517],
    s: [1, 0.9999998, 0.9999999],
  },
  upperarm_twist_l: {
    parent: 'upperarm_l',
    t: [-1e-7, 0, 0],
    r: [0, -1e-7, 2e-7, 1],
    s: [1, 1.0000001, 1.0000001],
  },
  lowerarm_twist_l: {
    parent: 'lowerarm_l',
    t: [-2e-7, 0.1215, 0],
    r: [0, -1e-7, -1e-7, 1],
    s: [1, 1, 1],
  },
  grip_socket_l: {
    parent: 'hand_l',
    t: [-1e-7, 0.06, 0.024],
    r: [2e-7, 2e-7, -4e-7, 1],
    s: [1, 0.9999999, 1],
  },
  thumb_03_l: {
    parent: 'thumb_02_l',
    t: [-1e-7, 0.0405844, -1e-7],
    r: [0.080005, -0.0152388, -0.1134718, 0.9901975],
    s: [0.9999999, 1, 1],
  },
  thumb_02_l: {
    parent: 'thumb_01_l',
    t: [0, 0.0340567, 1e-7],
    r: [-0.0693616, -0.022232, -0.1791654, 0.981119],
    s: [1, 0.9999999, 0.9999999],
  },
  thumb_01_l: {
    parent: 'hand_l',
    t: [-0.0270318, 0.0418178, 0.0040811],
    r: [0.2761569, 0.2399347, 0.4826653, 0.7957405],
    s: [1.0000001, 0.9999999, 0.9999999],
  },
  index_03_l: {
    parent: 'index_02_l',
    t: [-2e-7, 0.02582, 0],
    r: [0.0601354, 0.0000966, 0.0001632, 0.9981902],
    s: [0.9999999, 1, 1],
  },
  index_02_l: {
    parent: 'index_01_l',
    t: [1e-7, 0.0288197, -1e-7],
    r: [0.1040963, -0.0083179, -0.0214497, 0.9943011],
    s: [0.9999999, 1, 1],
  },
  index_01_l: {
    parent: 'hand_l',
    t: [-0.0288918, 0.1149174, 0.0045982],
    r: [0.1320488, 0.0098519, 0.0737414, 0.9884474],
    s: [0.9999999, 0.9999999, 1],
  },
  middle_03_l: {
    parent: 'middle_02_l',
    t: [-1e-7, 0.0304095, 1e-7],
    r: [0.0610424, -0.0082919, -0.0155265, 0.99798],
    s: [0.9999999, 0.9999999, 0.9999999],
  },
  middle_02_l: {
    parent: 'middle_01_l',
    t: [0, 0.0374461, -1e-7],
    r: [0.0551192, 0.0115362, 0.0293716, 0.997981],
    s: [1, 0.9999999, 1],
  },
  middle_01_l: {
    parent: 'hand_l',
    t: [-1e-7, 0.1141243, -1e-7],
    r: [0.1584698, -0.0111834, -0.0695038, 0.9848511],
    s: [0.9999999, 0.9999999, 1],
  },
  ring_03_l: {
    parent: 'ring_02_l',
    t: [0, 0.027592, 1e-7],
    r: [0.0559205, -0.017787, -0.034816, 0.9976695],
    s: [0.9999999, 0.9999999, 0.9999999],
  },
  ring_02_l: {
    parent: 'ring_01_l',
    t: [0, 0.0329827, 1e-7],
    r: [0.0657205, 0.0135694, 0.0371157, 0.9970552],
    s: [0.9999999, 1, 0.9999999],
  },
  ring_01_l: {
    parent: 'hand_l',
    t: [0.0216333, 0.1075202, -0.0006528],
    r: [0.1400619, -0.02253, -0.1572114, 0.9773227],
    s: [1, 0.9999999, 0.9999999],
  },
  pinky_03_l: {
    parent: 'pinky_02_l',
    t: [0, 0.0172647, 1e-7],
    r: [-0.0051161, -0.0061554, -0.0105232, 0.9999126],
    s: [0.9999999, 1, 0.9999999],
  },
  pinky_02_l: {
    parent: 'pinky_01_l',
    t: [0, 0.0238028, 0],
    r: [0.0811503, 0.0104253, 0.021411, 0.9964173],
    s: [1, 1, 0.9999999],
  },
  pinky_01_l: {
    parent: 'hand_l',
    t: [0.0422001, 0.0968693, 0.0045982],
    r: [0.1804447, -0.040162, -0.2135123, 0.959291],
    s: [1, 0.9999999, 1],
  },
  hand_l: {
    parent: 'lowerarm_l',
    t: [-2e-7, 0.27, 0],
    r: [0.048329, 0.6853154, 0.0054745, 0.7266203],
    s: [1.0000001, 1.0000002, 1.0000001],
  },
  lowerarm_l: {
    parent: 'upperarm_l',
    t: [-2e-7, 0.2899998, 0],
    r: [0.3839083, 0.0157519, 0.0371129, 0.9224907],
    s: [0.9999999, 0.9999999, 1],
  },
  upperarm_l: {
    parent: 'scapula_l',
    t: [0, 0.0825987, 0],
    r: [-0.2344464, 0.6633824, -0.2213426, 0.6752527],
    s: [1, 1.0000001, 1],
  },
  scapula_l: {
    parent: 'clavicle_l',
    t: [0, 0.0924175, -1e-7],
    r: [-0.0213958, 0.0100725, -0.0574689, 0.9980672],
    s: [0.9999999, 1, 0.9999999],
  },
  clavicle_l: {
    parent: 'spine_04',
    t: [0.024, 0.1147837, 0.0262428],
    r: [-0.5917551, -0.4747062, -0.4804863, 0.4400147],
    s: [1.0000001, 1.0000004, 1],
  },
  upperarm_twist_r: {
    parent: 'upperarm_r',
    t: [-1e-7, -1e-7, 0],
    r: [0, 0, -1e-7, 1],
    s: [1, 1, 1],
  },
  lowerarm_twist_r: {
    parent: 'lowerarm_r',
    t: [0, 0.1215001, -1e-7],
    r: [1e-7, 1e-7, 1e-7, 1],
    s: [1, 1, 1],
  },
  grip_socket_r: {
    parent: 'hand_r',
    t: [1e-7, 0.06, 0.0240001],
    r: [3e-7, 1e-7, 4e-7, 1],
    s: [0.9999999, 1, 1],
  },
  thumb_03_r: {
    parent: 'thumb_02_r',
    t: [1e-7, 0.0405844, 0],
    r: [0.0800049, 0.0152388, 0.1134718, 0.9901975],
    s: [1, 1, 0.9999999],
  },
  thumb_02_r: {
    parent: 'thumb_01_r',
    t: [-1e-7, 0.0340567, 1e-7],
    r: [-0.0693615, 0.0222321, 0.1791653, 0.981119],
    s: [0.9999999, 0.9999999, 0.9999999],
  },
  thumb_01_r: {
    parent: 'hand_r',
    t: [0.0270317, 0.0418178, 0.0040811],
    r: [0.2761568, -0.2399345, -0.4826654, 0.7957405],
    s: [1.0000001, 1, 0.9999999],
  },
  index_03_r: {
    parent: 'index_02_r',
    t: [-1e-7, 0.02582, 0],
    r: [0.0601354, -0.0000967, -0.0001633, 0.9981902],
    s: [1, 1.0000001, 1],
  },
  index_02_r: {
    parent: 'index_01_r',
    t: [0, 0.0288198, 0],
    r: [0.1040964, 0.008318, 0.0214499, 0.9943011],
    s: [1, 1, 1],
  },
  index_01_r: {
    parent: 'hand_r',
    t: [0.0288917, 0.1149174, 0.0045983],
    r: [0.1320488, -0.0098516, -0.0737415, 0.9884474],
    s: [0.9999999, 1, 0.9999999],
  },
  middle_03_r: {
    parent: 'middle_02_r',
    t: [0, 0.0304095, 0],
    r: [0.0610425, 0.0082919, 0.0155265, 0.9979799],
    s: [1, 1, 1],
  },
  middle_02_r: {
    parent: 'middle_01_r',
    t: [0, 0.0374461, 0],
    r: [0.0551191, -0.0115362, -0.0293717, 0.997981],
    s: [1, 1.0000001, 1.0000001],
  },
  middle_01_r: {
    parent: 'hand_r',
    t: [0, 0.1141243, 0],
    r: [0.1584698, 0.0111837, 0.0695038, 0.984851],
    s: [1, 1, 1],
  },
  ring_03_r: {
    parent: 'ring_02_r',
    t: [0, 0.027592, 0],
    r: [0.0559206, 0.017787, 0.034816, 0.9976695],
    s: [0.9999999, 0.9999999, 0.9999999],
  },
  ring_02_r: {
    parent: 'ring_01_r',
    t: [0, 0.0329828, -1e-7],
    r: [0.0657206, -0.0135694, -0.0371157, 0.9970552],
    s: [1, 1, 1.0000001],
  },
  ring_01_r: {
    parent: 'hand_r',
    t: [-0.0216333, 0.1075202, -0.0006527],
    r: [0.1400619, 0.0225302, 0.1572114, 0.9773227],
    s: [0.9999999, 1.0000001, 1],
  },
  pinky_03_r: {
    parent: 'pinky_02_r',
    t: [0, 0.0172648, 0],
    r: [-0.0051161, 0.0061554, 0.0105231, 0.9999126],
    s: [1, 1, 0.9999999],
  },
  pinky_02_r: {
    parent: 'pinky_01_r',
    t: [0, 0.0238028, 0],
    r: [0.0811502, -0.0104253, -0.021411, 0.9964173],
    s: [0.9999999, 0.9999999, 0.9999999],
  },
  pinky_01_r: {
    parent: 'hand_r',
    t: [-0.0422002, 0.0968693, 0.0045983],
    r: [0.1804449, 0.0401622, 0.2135123, 0.959291],
    s: [0.9999998, 1, 0.9999999],
  },
  hand_r: {
    parent: 'lowerarm_r',
    t: [0, 0.2700001, -1e-7],
    r: [0.048329, -0.6853155, -0.0054746, 0.7266203],
    s: [1.0000001, 1.0000002, 1],
  },
  lowerarm_r: {
    parent: 'upperarm_r',
    t: [0, 0.2899999, 0],
    r: [0.3839083, -0.0157519, -0.0371128, 0.9224906],
    s: [0.9999999, 1.0000001, 1],
  },
  upperarm_r: {
    parent: 'scapula_r',
    t: [0, 0.0825987, 1e-7],
    r: [-0.2344463, -0.6633824, 0.2213425, 0.6752527],
    s: [1.0000001, 1.0000002, 1],
  },
  scapula_r: {
    parent: 'clavicle_r',
    t: [0, 0.0924175, 0],
    r: [-0.0213958, -0.0100724, 0.0574689, 0.9980672],
    s: [1, 0.9999999, 0.9999999],
  },
  clavicle_r: {
    parent: 'spine_04',
    t: [-0.024, 0.1147837, 0.0262428],
    r: [-0.5917552, 0.4747061, 0.4804862, 0.4400148],
    s: [0.9999999, 0.9999999, 0.9999999],
  },
  spine_04: {
    parent: 'spine_03',
    t: [0, 0.1351333, 0],
    r: [0.0920622, 0, 0, 0.9957533],
    s: [1, 1, 1],
  },
  spine_03: {
    parent: 'spine_02',
    t: [0, 0.1252557, 0],
    r: [0.0097487, 0, 0, 0.9999525],
    s: [1, 0.9999999, 1],
  },
  spine_02: {
    parent: 'spine_01',
    t: [0, 0.1050762, 0],
    r: [-0.0129177, 0, 0, 0.9999166],
    s: [1, 0.9999999, 0.9999999],
  },
  spine_01: { parent: 'pelvis', t: [0, 0.085, 0], r: [-0.0190372, 0, 0, 0.9998188], s: [1, 1, 1] },
  thigh_twist_l: { parent: 'thigh_l', t: [0, -1e-7, 0], r: [0, 0, 0, 1], s: [1, 1, 1] },
  ball_l: {
    parent: 'foot_l',
    t: [0, 0.1389822, 0],
    r: [0.1979888, 0.0091827, -0.0454149, 0.9791086],
    s: [0.9999999, 1.0000001, 1.0000001],
  },
  heel_socket_l: {
    parent: 'foot_l',
    t: [-0.000937, -0.0004317, -0.0761508],
    r: [0.1981775, 0.0030951, -0.0153094, 0.9800417],
    s: [0.9999998, 1.0000001, 0.9999999],
  },
  foot_l: {
    parent: 'calf_l',
    t: [0, 0.4100001, 0],
    r: [-0.0358085, 0.8235821, -0.5645439, 0.0414799],
    s: [0.9999999, 1.0000002, 0.9999999],
  },
  calf_l: {
    parent: 'thigh_l',
    t: [0, 0.42, 0],
    r: [0.0035653, 0.9992533, -0.0384734, 0.0000241],
    s: [1, 1, 0.9999999],
  },
  thigh_l: {
    parent: 'pelvis',
    t: [0.098, -0.006, 0.006],
    r: [0.0012709, -0.0225891, -0.9981697, 0.0560841],
    s: [0.9999915, 0.9999999, 0.9999986],
  },
  thigh_twist_r: { parent: 'thigh_r', t: [0, -1e-7, 0], r: [0, 0, 0, 1], s: [1, 1, 1] },
  ball_r: {
    parent: 'foot_r',
    t: [0, 0.1389822, 0],
    r: [0.1979888, -0.0091827, 0.0454149, 0.9791086],
    s: [0.9999999, 1.0000001, 1.0000001],
  },
  heel_socket_r: {
    parent: 'foot_r',
    t: [0.000937, -0.0004317, -0.0761508],
    r: [0.1981775, -0.0030951, 0.0153094, 0.9800417],
    s: [0.9999998, 1.0000001, 0.9999999],
  },
  foot_r: {
    parent: 'calf_r',
    t: [0, 0.4100001, 0],
    r: [-0.0358085, -0.8235821, 0.5645439, 0.0414799],
    s: [0.9999999, 1.0000002, 0.9999999],
  },
  calf_r: {
    parent: 'thigh_r',
    t: [0, 0.42, 0],
    r: [0.0035653, -0.9992533, 0.0384734, 0.0000241],
    s: [1, 1, 0.9999999],
  },
  thigh_r: {
    parent: 'pelvis',
    t: [-0.098, -0.006, 0.006],
    r: [0.0012709, 0.0225891, 0.9981697, 0.0560841],
    s: [0.9999915, 0.9999999, 0.9999986],
  },
  pelvis: { parent: 'root', t: [0, 0.9004608, 0], r: [0, 0, 0, 1], s: [1, 1, 1] },
  root: { parent: null, t: [0, 0, 0], r: [0, 0, 0, 1], s: [1, 1, 1] },
};

const TOPO_ORDER: string[] = (() => {
  const ordered: string[] = [];
  const visited = new Set<string>();
  const visit = (name: string) => {
    if (visited.has(name)) return;
    const node = MANNEQUIN_V2_REST_NODES[name];
    if (!node) return;
    if (node.parent && MANNEQUIN_V2_REST_NODES[node.parent]) {
      visit(node.parent);
    }
    visited.add(name);
    ordered.push(name);
  };
  for (const name of Object.keys(MANNEQUIN_V2_REST_NODES)) {
    visit(name);
  }
  return ordered;
})();

function samplePositionTrack(
  arr: readonly number[] | Float32Array,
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
  arr: readonly number[] | Float32Array,
  idx0: number,
  idx1: number,
  alpha: number,
  out: THREE.Quaternion,
): THREE.Quaternion {
  const o0 = idx0 * 4;
  const o1 = idx1 * 4;
  _q0.set(arr[o0], arr[o0 + 1], arr[o0 + 2], arr[o0 + 3]).normalize();
  _q1.set(arr[o1], arr[o1 + 1], arr[o1 + 2], arr[o1 + 3]).normalize();
  return out.slerpQuaternions(_q0, _q1, alpha);
}

export type EvaluatedSkeletonFrame = {
  readonly positions: Readonly<Record<string, THREE.Vector3>>;
  readonly worldMatrices: Readonly<Record<string, THREE.Matrix4>>;
  readonly headTailPosition: THREE.Vector3;
};

/**
 * Deterministically evaluates all 66 glTF joint world transforms of a `SkinnedSkeletalClip`
 * (including decoded `.shanim` clips) at normalized `cycle01 ∈ [0, 1)` in Three.js Y-up space,
 * matching `THREE.AnimationMixer` 1:1.
 */
export function evaluateSkinnedClipFK(
  clip: SkinnedSkeletalClip,
  cycle01: number,
): EvaluatedSkeletonFrame {
  const wrapped = ((cycle01 % 1) + 1) % 1;
  const sampleTotal = Math.max(2, clip.times.length);
  const fFloat = wrapped * (sampleTotal - 1);
  const idx0 = Math.min(sampleTotal - 2, Math.max(0, Math.floor(fFloat)));
  const idx1 = idx0 + 1;
  const alpha = fFloat - idx0;

  const worldMatrices: Record<string, THREE.Matrix4> = {};
  const positions: Record<string, THREE.Vector3> = {};
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const localMat = new THREE.Matrix4();

  for (const name of TOPO_ORDER) {
    const rest = MANNEQUIN_V2_REST_NODES[name];
    const posTrack = clip.positions[name];
    if (posTrack && posTrack.length >= (idx1 + 1) * 3) {
      samplePositionTrack(posTrack, idx0, idx1, alpha, pos);
    } else {
      pos.set(rest.t[0], rest.t[1], rest.t[2]);
    }
    const rotTrack = clip.rotations[name];
    if (rotTrack && rotTrack.length >= (idx1 + 1) * 4) {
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

  const headTailPosition = new THREE.Vector3(0, HEAD_TAIL_LOCAL_Y, 0);
  if (worldMatrices.head) {
    headTailPosition.applyMatrix4(worldMatrices.head);
  }

  return { positions, worldMatrices, headTailPosition };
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
  readonly passed: boolean;
  readonly maxForbiddenPenetrationCm: number;
  readonly maxContactSquashCm: number;
  readonly worstPair: string;
  readonly worstCycle01: number;
  readonly offendingFrames: number;
  readonly violations: readonly CollisionPairViolation[];
};

/**
 * Runs a deterministic multi-sample 3D self-collision audit using the canonical
 * `CollisionModelSpec` exported in `public/studio3d/forma_skinned_v2.glb`.
 */
export function evaluateClipSelfCollision(
  clip: SkinnedSkeletalClip,
  collisionModel: CollisionModelSpec,
  sampleCount = 96,
): CollisionAuditResult {
  let maxForbidden = 0;
  let maxContact = 0;
  let worstPair = '';
  let worstCycle01 = 0;
  let offendingFrames = 0;
  const allViolations: CollisionPairViolation[] = [];

  for (let i = 0; i < sampleCount; i++) {
    const c = i / sampleCount;
    const { worldMatrices, headTailPosition } = evaluateSkinnedClipFK(clip, c);
    const res = evaluateCollisionModel(collisionModel, worldMatrices, headTailPosition);
    if (res.maxForbiddenPenetrationM > maxForbidden) {
      maxForbidden = res.maxForbiddenPenetrationM;
      worstPair = res.worstForbiddenPair;
      worstCycle01 = c;
    }
    if (res.maxContactSquashM > maxContact) {
      maxContact = res.maxContactSquashM;
    }
    if (!res.passed) {
      offendingFrames += 1;
      for (const v of res.violations) {
        allViolations.push(v);
      }
    }
  }

  return {
    passed: allViolations.length === 0,
    maxForbiddenPenetrationCm: Number((maxForbidden * 100).toFixed(3)),
    maxContactSquashCm: Number((maxContact * 100).toFixed(3)),
    worstPair,
    worstCycle01,
    offendingFrames,
    violations: allViolations,
  };
}

export type KinematicAuditResult = {
  readonly passed: boolean;
  readonly nonFiniteBoneFrames: number;
  readonly minFloorClearanceCm: number;
  readonly minJointInteriorDeg: number;
  readonly loopPelvisGapCm: number;
  readonly selfCollision: CollisionAuditResult | null;
  readonly issues: readonly string[];
};

const SUPPORTED_TORSO_PROXIES = new Set(['pelvis', 'abdomen', 'thorax', 'head']);

const HANGING_OR_SLOPED_STATIONS = new Set<EquipmentStationId>([
  'captainsChair',
  'romanChair',
  'declineBench',
  'pullupRig',
  'dipBars',
  'gymRings',
]);

const HANGING_OR_SLOPED_ANIM_IDS = new Set<MovementAnimId>([
  'back_extension',
  'glute_ham_raise',
  'captains_chair_leg_raise',
  'decline_sit_up',
  'decline_barbell_bench_press',
  'decline_dumbbell_fly',
  'decline_dumbbell_press',
  'decline_skull_crusher',
]);

function usesHangingOrSlopedStation(clip: SkinnedSkeletalClip): boolean {
  if (HANGING_OR_SLOPED_ANIM_IDS.has(clip.animId)) return true;
  if ('equipmentBindings' in clip) {
    const bindings = (clip as { readonly equipmentBindings?: readonly ShanimEquipmentBinding[] })
      .equipmentBindings;
    if (bindings) {
      return bindings.some((b) => HANGING_OR_SLOPED_STATIONS.has(b.stationId));
    }
  }
  return false;
}

function proxySurfaceClearance(
  proxy: ReturnType<typeof buildWorldCollisionProxies>[string],
  planeY: number,
): number {
  if (proxy.kind === 'obb') return obbSurfaceClearance(proxy, planeY);
  if (proxy.kind === 'capsule') return capsuleSurfaceClearance(proxy, planeY);
  return proxy.center.y - proxy.radius - planeY;
}

/**
 * Full deterministic 96-frame kinematic & anatomical QA audit for a `SkinnedSkeletalClip`.
 */
export function auditSkinnedClipKinematics(
  clip: SkinnedSkeletalClip,
  collisionModel?: CollisionModelSpec,
  sampleCount = 96,
): KinematicAuditResult {
  const issues: string[] = [];
  let nonFiniteBoneFrames = 0;
  let minFloorClearanceM = Infinity;
  let minSupportClearanceM = Infinity;
  let minJointInteriorDeg = 180;

  const surfacePlaneY = clip.surfaceY ?? 0;
  const checkHorizontalSupportPlane = surfacePlaneY > 0 && !usesHangingOrSlopedStation(clip);
  const isFullBodySurface =
    clip.surfaceType === 'mat' || clip.surfaceType === 'treadmill' || clip.surfaceType === 'floor';

  for (let i = 0; i < sampleCount; i++) {
    const c = i / sampleCount;
    const { positions, worldMatrices, headTailPosition } = evaluateSkinnedClipFK(clip, c);

    let frameNonFinite = false;
    for (const p of Object.values(positions)) {
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) {
        frameNonFinite = true;
        break;
      }
    }
    if (frameNonFinite) {
      nonFiniteBoneFrames += 1;
      issues.push(`${clip.animId}@${c.toFixed(3)}: non-finite bone position`);
      continue;
    }

    const elbowL = jointInteriorAngleDeg(
      positions.upperarm_l,
      positions.lowerarm_l,
      positions.hand_l,
    );
    const elbowR = jointInteriorAngleDeg(
      positions.upperarm_r,
      positions.lowerarm_r,
      positions.hand_r,
    );
    const kneeL = jointInteriorAngleDeg(positions.thigh_l, positions.calf_l, positions.foot_l);
    const kneeR = jointInteriorAngleDeg(positions.thigh_r, positions.calf_r, positions.foot_r);
    const frameMinAngle = Math.min(elbowL, elbowR, kneeL, kneeR);
    if (frameMinAngle < minJointInteriorDeg) {
      minJointInteriorDeg = frameMinAngle;
    }
    if (frameMinAngle < 22) {
      issues.push(`${clip.animId}@${c.toFixed(3)}: joint collapse ${frameMinAngle.toFixed(1)}deg`);
    }

    if (collisionModel) {
      const worldProxies = buildWorldCollisionProxies(
        collisionModel,
        worldMatrices,
        headTailPosition,
      );
      for (const [proxyName, proxy] of Object.entries(worldProxies)) {
        // Global studio floor clearance (y = 0.0) across all body proxies
        const floorClr = proxySurfaceClearance(proxy, 0);
        if (floorClr < minFloorClearanceM) {
          minFloorClearanceM = floorClr;
        }

        // Support surface clearance: full-body surfaces check all proxies;
        // elevated flat benches/seats check torso/pelvis support proxies;
        // hanging/sloped stations skip the flat horizontal surfaceY cutoff.
        if (checkHorizontalSupportPlane) {
          if (isFullBodySurface || SUPPORTED_TORSO_PROXIES.has(proxyName)) {
            const supClr = proxySurfaceClearance(proxy, surfacePlaneY);
            if (supClr < minSupportClearanceM) {
              minSupportClearanceM = supClr;
            }
          }
        }
      }
    }
  }

  if (minFloorClearanceM < -0.01) {
    issues.push(
      `${clip.animId}: floor penetration ${(minFloorClearanceM * 100).toFixed(2)}cm below y=0`,
    );
  }

  // SPEC §4.2: contact_allowed support compression up to 1.2 cm (-0.012 m)
  const supportTolM = clip.surfaceType === 'floor' ? -0.01 : -0.012;
  if (checkHorizontalSupportPlane && minSupportClearanceM < supportTolM) {
    issues.push(
      `${clip.animId}: surface penetration ${(minSupportClearanceM * 100).toFixed(2)}cm below surfaceY=${surfacePlaneY}`,
    );
  }

  const f0 = evaluateSkinnedClipFK(clip, 0);
  const fEnd = evaluateSkinnedClipFK(clip, 1 - 1 / sampleCount);
  const loopPelvisGapM =
    f0.positions.pelvis && fEnd.positions.pelvis
      ? f0.positions.pelvis.distanceTo(fEnd.positions.pelvis)
      : 0;
  // Allow single-step travel within loop tolerance (~4cm at 96 samples even for fast jumps/sprints)
  if (loopPelvisGapM > 0.05) {
    issues.push(`${clip.animId}: loop pelvis gap ${(loopPelvisGapM * 100).toFixed(2)}cm`);
  }

  const selfCollision = collisionModel
    ? evaluateClipSelfCollision(clip, collisionModel, sampleCount)
    : null;
  if (selfCollision && !selfCollision.passed) {
    issues.push(
      `${clip.animId}: self-collision ${selfCollision.worstPair} (${selfCollision.maxForbiddenPenetrationCm}cm at ${selfCollision.worstCycle01.toFixed(2)})`,
    );
  }

  return {
    passed: issues.length === 0,
    nonFiniteBoneFrames,
    minFloorClearanceCm: Number.isFinite(minFloorClearanceM)
      ? Number((minFloorClearanceM * 100).toFixed(3))
      : 0,
    minJointInteriorDeg: Number(minJointInteriorDeg.toFixed(2)),
    loopPelvisGapCm: Number((loopPelvisGapM * 100).toFixed(3)),
    selfCollision,
    issues,
  };
}
