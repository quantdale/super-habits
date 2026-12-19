import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { MovementAnimId, MuscleZoneId } from '@/reboot/workout/exerciseTypes';
import {
  parseCollisionProxiesFromUserData,
  type CollisionModelSpec,
} from '@/reboot/workout/studio3d/collisionModel';

const MODEL_URL = '/studio3d/forma_skinned_v2.glb';

/**
 * Exact channel layout matching `_MUSCLE_0.._MUSCLE_3` RGBA vertex attributes
 * baked into `public/studio3d/forma_skinned_v2.glb`.
 */
export const SKINNED_MUSCLE_ORDER: readonly (MuscleZoneId | '_pad')[] = [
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
  '_pad',
] as const;

export type SkinnedSkeletalClip = {
  readonly animId: MovementAnimId;
  readonly durationSec: number;
  readonly frameCount: number;
  readonly source: string;
  readonly license: string;
  readonly surfaceType: 'treadmill' | 'mat';
  readonly surfaceY: number;
  readonly beltTravelPerCycle: number;
  readonly times: readonly number[];
  readonly positions: Readonly<Record<string, readonly number[]>>;
  readonly rotations: Readonly<Record<string, readonly number[]>>;
};

export const HAND_GRIP_IDS = [
  'pronated_bar',
  'supinated_bar',
  'neutral_grip',
  'hook_grip',
  'goblet_cup',
  'flat_plank',
  'open_reach',
  'fist',
] as const;

export type HandGripId = (typeof HAND_GRIP_IDS)[number];

export type RigSide = 'l' | 'r';

export const CORRECTIVE_MORPH_NAMES = [
  'elbow_flex_l',
  'elbow_flex_r',
  'knee_flex_l',
  'knee_flex_r',
  'shoulder_elev_l',
  'shoulder_elev_r',
  'hip_flex_l',
  'hip_flex_r',
] as const;

type CachedSkinnedTemplate = {
  readonly scene: THREE.Group;
  readonly collisionModel: CollisionModelSpec | null;
};

let cachedTemplatePromise: Promise<CachedSkinnedTemplate> | null = null;

function loadSkinnedTemplate(): Promise<CachedSkinnedTemplate> {
  if (!cachedTemplatePromise) {
    const loader = new GLTFLoader();
    cachedTemplatePromise = new Promise<CachedSkinnedTemplate>((resolve, reject) => {
      loader.load(
        MODEL_URL,
        (gltf) => {
          const collisionModel =
            parseCollisionProxiesFromUserData(gltf.userData) ??
            parseCollisionProxiesFromUserData(gltf.scene.userData);
          resolve({ scene: gltf.scene, collisionModel });
        },
        undefined,
        (err) => {
          cachedTemplatePromise = null;
          reject(err instanceof Error ? err : new Error(String(err)));
        },
      );
    });
  }
  return cachedTemplatePromise;
}

function buildThreeClip(clip: SkinnedSkeletalClip): THREE.AnimationClip {
  const tracks: THREE.KeyframeTrack[] = [];
  const times = Float32Array.from(clip.times);

  for (const [boneName, values] of Object.entries(clip.positions)) {
    tracks.push(
      new THREE.VectorKeyframeTrack(`${boneName}.position`, times, Float32Array.from(values)),
    );
  }
  for (const [boneName, values] of Object.entries(clip.rotations)) {
    tracks.push(
      new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, Float32Array.from(values)),
    );
  }
  return new THREE.AnimationClip(clip.animId, clip.durationSec, tracks);
}

type MuscleUniforms = {
  uMusclePrimary: { value: [THREE.Vector4, THREE.Vector4, THREE.Vector4, THREE.Vector4] };
  uMuscleSecondary: { value: [THREE.Vector4, THREE.Vector4, THREE.Vector4, THREE.Vector4] };
  uMusclePulse: { value: number };
  uMuscleOpacity: { value: number };
};

function attachOrganicMuscleShader(
  material: THREE.MeshStandardMaterial,
  uniforms: MuscleUniforms,
  strengthScale: number,
): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uMusclePrimary = uniforms.uMusclePrimary;
    shader.uniforms.uMuscleSecondary = uniforms.uMuscleSecondary;
    shader.uniforms.uMusclePulse = uniforms.uMusclePulse;
    shader.uniforms.uMuscleOpacity = uniforms.uMuscleOpacity;
    shader.uniforms.uMuscleScale = { value: strengthScale };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 _muscle_0;
attribute vec4 _muscle_1;
attribute vec4 _muscle_2;
attribute vec4 _muscle_3;
varying vec4 vMuscle0;
varying vec4 vMuscle1;
varying vec4 vMuscle2;
varying vec4 vMuscle3;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vMuscle0 = _muscle_0;
vMuscle1 = _muscle_1;
vMuscle2 = _muscle_2;
vMuscle3 = _muscle_3;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec4 uMusclePrimary[4];
uniform vec4 uMuscleSecondary[4];
uniform float uMusclePulse;
uniform float uMuscleOpacity;
uniform float uMuscleScale;
varying vec4 vMuscle0;
varying vec4 vMuscle1;
varying vec4 vMuscle2;
varying vec4 vMuscle3;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
if (uMuscleOpacity > 0.001) {
  float pW = clamp(
    dot(vMuscle0, uMusclePrimary[0]) +
    dot(vMuscle1, uMusclePrimary[1]) +
    dot(vMuscle2, uMusclePrimary[2]) +
    dot(vMuscle3, uMusclePrimary[3]),
    0.0, 1.0
  );
  float sW = clamp(
    dot(vMuscle0, uMuscleSecondary[0]) +
    dot(vMuscle1, uMuscleSecondary[1]) +
    dot(vMuscle2, uMuscleSecondary[2]) +
    dot(vMuscle3, uMuscleSecondary[3]),
    0.0, 1.0
  );
  float wPrimary = smoothstep(0.08, 0.72, pW) * uMuscleOpacity * uMuscleScale;
  float wSecondary = smoothstep(0.08, 0.72, sW) * (1.0 - wPrimary * 0.65) * uMuscleOpacity * uMuscleScale;
  vec3 primaryCol = vec3(0.92, 0.17, 0.09);
  vec3 secondaryCol = vec3(0.95, 0.56, 0.14);
  diffuseColor.rgb = mix(diffuseColor.rgb, secondaryCol, wSecondary * 0.62);
  diffuseColor.rgb = mix(diffuseColor.rgb, primaryCol, wPrimary * 0.80);
}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
if (uMuscleOpacity > 0.001) {
  float pWe = clamp(
    dot(vMuscle0, uMusclePrimary[0]) +
    dot(vMuscle1, uMusclePrimary[1]) +
    dot(vMuscle2, uMusclePrimary[2]) +
    dot(vMuscle3, uMusclePrimary[3]),
    0.0, 1.0
  );
  float sWe = clamp(
    dot(vMuscle0, uMuscleSecondary[0]) +
    dot(vMuscle1, uMuscleSecondary[1]) +
    dot(vMuscle2, uMuscleSecondary[2]) +
    dot(vMuscle3, uMuscleSecondary[3]),
    0.0, 1.0
  );
  float glowP = smoothstep(0.10, 0.75, pWe) * uMuscleOpacity * uMuscleScale * (0.22 + 0.18 * uMusclePulse);
  float glowS = smoothstep(0.10, 0.75, sWe) * uMuscleOpacity * uMuscleScale * (0.10 + 0.08 * uMusclePulse);
  totalEmissiveRadiance += vec3(0.94, 0.22, 0.10) * glowP + vec3(0.96, 0.54, 0.14) * glowS;
}`,
      );
  };
  material.customProgramCacheKey = () => `forma_skinned_v2_muscle_${strengthScale.toFixed(2)}`;
  material.needsUpdate = true;
}

type GripFingerProfile = {
  /** Phalanx flexion in degrees [proximal, mid, distal] for index..pinky (+X = flex) */
  readonly fingerDeg: readonly [number, number, number];
  /** Slight per-finger progression offset for natural curl (pinky slightly tighter) */
  readonly pinkyBiasDeg: number;
  /** Thumb [proximalFlexDeg, proximalAbdDeg, midFlexDeg, distalFlexDeg] */
  readonly thumbDeg: readonly [number, number, number, number];
  /** Finger splay angle around +Z (degrees, positive = spread) */
  readonly splayDeg: number;
};

const HAND_GRIP_PROFILES: Record<HandGripId, GripFingerProfile> = {
  pronated_bar: {
    fingerDeg: [76, 86, 56],
    pinkyBiasDeg: 8,
    thumbDeg: [42, -26, 48, 36],
    splayDeg: 0,
  },
  supinated_bar: {
    fingerDeg: [74, 84, 54],
    pinkyBiasDeg: 8,
    thumbDeg: [40, -24, 46, 34],
    splayDeg: 0,
  },
  neutral_grip: {
    fingerDeg: [72, 82, 52],
    pinkyBiasDeg: 6,
    thumbDeg: [38, -22, 44, 32],
    splayDeg: 0,
  },
  hook_grip: {
    fingerDeg: [82, 90, 62],
    pinkyBiasDeg: 6,
    thumbDeg: [56, -34, 60, 46],
    splayDeg: 0,
  },
  goblet_cup: {
    fingerDeg: [28, 34, 22],
    pinkyBiasDeg: 4,
    thumbDeg: [18, -12, 22, 16],
    splayDeg: 5,
  },
  flat_plank: {
    fingerDeg: [-4, 2, 0],
    pinkyBiasDeg: 0,
    thumbDeg: [-6, 18, 2, 0],
    splayDeg: 6,
  },
  open_reach: {
    fingerDeg: [-6, 4, 2],
    pinkyBiasDeg: 2,
    thumbDeg: [-4, 14, 4, 2],
    splayDeg: 5,
  },
  fist: {
    fingerDeg: [88, 96, 68],
    pinkyBiasDeg: 8,
    thumbDeg: [50, -30, 56, 42],
    splayDeg: 0,
  },
};

const FINGER_NAMES = ['index', 'middle', 'ring', 'pinky'] as const;
const FINGER_SPLAY_SIGN: Record<(typeof FINGER_NAMES)[number], number> = {
  index: -1.1,
  middle: -0.3,
  ring: 0.4,
  pinky: 1.1,
};

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Pre-allocated scratch vectors/quaternions for <0.02 ms/frame PSD morph & grip evaluation
const _uY = new THREE.Vector3();
const _lY = new THREE.Vector3();
const _tY = new THREE.Vector3();
const _cY = new THREE.Vector3();
const _spY = new THREE.Vector3();
const _pelY = new THREE.Vector3();
const _pelZ = new THREE.Vector3();
const _gripEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _gripQuat = new THREE.Quaternion();

function extractWorldAxis(mat: THREE.Matrix4, colIndex: 0 | 1 | 2, out: THREE.Vector3): void {
  const e = mat.elements;
  const o = colIndex * 4;
  out.set(e[o], e[o + 1], e[o + 2]).normalize();
}

export type FormaSkinnedRigController = {
  readonly root: THREE.Group;
  readonly isReady: () => boolean;
  readonly loadPromise: Promise<void>;
  readonly getCollisionModel: () => CollisionModelSpec | null;
  readonly getBone: (name: string) => THREE.Bone | null;
  setClip: (clip: SkinnedSkeletalClip) => void;
  setThreeClip: (clip: THREE.AnimationClip) => void;
  setCycle01: (cycle01: number) => void;
  setHandGrip: (side: RigSide, gripId: HandGripId | null) => void;
  updateCorrectiveMorphs: () => void;
  getGripSocketMatrix: (side: RigSide, out?: THREE.Matrix4) => THREE.Matrix4 | null;
  getHeelSocketPosition: (side: RigSide, out?: THREE.Vector3) => THREE.Vector3 | null;
  setActiveMuscles: (
    primary: readonly MuscleZoneId[],
    secondary: readonly MuscleZoneId[],
    contraction01: number,
    visible: boolean,
  ) => void;
  dispose: () => void;
};

export function createFormaSkinnedRig(): FormaSkinnedRigController {
  const root = new THREE.Group();
  root.visible = false;

  let ready = false;
  let disposed = false;
  let clonedScene: THREE.Object3D | null = null;
  let collisionModel: CollisionModelSpec | null = null;
  let mixer: THREE.AnimationMixer | null = null;
  let activeClipId: string | null = null;
  let activeClipDur = 1;
  let activeAction: THREE.AnimationAction | null = null;
  const clipCache = new Map<string, THREE.AnimationClip>();
  let pendingPoJoClip: SkinnedSkeletalClip | null = null;
  let pendingThreeClip: THREE.AnimationClip | null = null;
  let pendingCycle01 = 0;

  let activeGripL: HandGripId | null = null;
  let activeGripR: HandGripId | null = null;

  const bonesByName = new Map<string, THREE.Bone>();
  const restFingerQuats = new Map<string, THREE.Quaternion>();

  type MorphTargetBinding = {
    readonly mesh: THREE.Mesh;
    readonly indices: Partial<Record<(typeof CORRECTIVE_MORPH_NAMES)[number], number>>;
  };
  const morphBindings: MorphTargetBinding[] = [];

  const uniforms: MuscleUniforms = {
    uMusclePrimary: {
      value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()],
    },
    uMuscleSecondary: {
      value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()],
    },
    uMusclePulse: { value: 0.5 },
    uMuscleOpacity: { value: 1.0 },
  };

  const applyGripSideNow = (side: RigSide, gripId: HandGripId | null) => {
    if (!ready) return;
    if (!gripId) {
      for (const fname of FINGER_NAMES) {
        for (let seg = 1; seg <= 3; seg++) {
          const bname = `${fname}_0${seg}_${side}`;
          const bone = bonesByName.get(bname);
          const restQ = restFingerQuats.get(bname);
          if (bone && restQ) bone.quaternion.copy(restQ);
        }
      }
      for (let seg = 1; seg <= 3; seg++) {
        const bname = `thumb_0${seg}_${side}`;
        const bone = bonesByName.get(bname);
        const restQ = restFingerQuats.get(bname);
        if (bone && restQ) bone.quaternion.copy(restQ);
      }
      return;
    }
    const profile = HAND_GRIP_PROFILES[gripId];
    const deg2rad = Math.PI / 180;
    const splayDir = side === 'l' ? 1 : -1;

    for (const fname of FINGER_NAMES) {
      const bias =
        fname === 'pinky'
          ? profile.pinkyBiasDeg
          : fname === 'ring'
            ? profile.pinkyBiasDeg * 0.5
            : 0;
      const splayRad = profile.splayDeg * FINGER_SPLAY_SIGN[fname] * splayDir * deg2rad;
      for (let seg = 1; seg <= 3; seg++) {
        const bname = `${fname}_0${seg}_${side}`;
        const bone = bonesByName.get(bname);
        const restQ = restFingerQuats.get(bname);
        if (!bone || !restQ) continue;
        const flexRad = (profile.fingerDeg[seg - 1] + bias) * deg2rad;
        _gripEuler.set(flexRad, 0, seg === 1 ? splayRad : 0);
        _gripQuat.setFromEuler(_gripEuler);
        bone.quaternion.copy(restQ).multiply(_gripQuat);
      }
    }

    const [t1Flex, t1Abd, t2Flex, t3Flex] = profile.thumbDeg;
    const thumbSpecs: readonly [string, number, number][] = [
      [`thumb_01_${side}`, t1Flex, t1Abd * splayDir],
      [`thumb_02_${side}`, t2Flex, 0],
      [`thumb_03_${side}`, t3Flex, 0],
    ];
    for (const [bname, rxDeg, rzDeg] of thumbSpecs) {
      const bone = bonesByName.get(bname);
      const restQ = restFingerQuats.get(bname);
      if (!bone || !restQ) continue;
      _gripEuler.set(rxDeg * deg2rad, 0, rzDeg * deg2rad);
      _gripQuat.setFromEuler(_gripEuler);
      bone.quaternion.copy(restQ).multiply(_gripQuat);
    }
  };

  const updateCorrectiveMorphs = () => {
    if (!ready || morphBindings.length === 0) return;

    const uaL = bonesByName.get('upperarm_l');
    const laL = bonesByName.get('lowerarm_l');
    const uaR = bonesByName.get('upperarm_r');
    const laR = bonesByName.get('lowerarm_r');
    const thL = bonesByName.get('thigh_l');
    const cfL = bonesByName.get('calf_l');
    const thR = bonesByName.get('thigh_r');
    const cfR = bonesByName.get('calf_r');
    const sp4 = bonesByName.get('spine_04');
    const pel = bonesByName.get('pelvis');

    let elbowLVal = 0;
    let elbowRVal = 0;
    let kneeLVal = 0;
    let kneeRVal = 0;
    let shElevLVal = 0;
    let shElevRVal = 0;
    let hipFlexLVal = 0;
    let hipFlexRVal = 0;

    if (uaL && laL) {
      extractWorldAxis(uaL.matrixWorld, 1, _uY);
      extractWorldAxis(laL.matrixWorld, 1, _lY);
      const deg = Math.acos(THREE.MathUtils.clamp(_uY.dot(_lY), -1, 1)) * (180 / Math.PI);
      elbowLVal = smoothstep01(45, 140, deg);
    }
    if (uaR && laR) {
      extractWorldAxis(uaR.matrixWorld, 1, _uY);
      extractWorldAxis(laR.matrixWorld, 1, _lY);
      const deg = Math.acos(THREE.MathUtils.clamp(_uY.dot(_lY), -1, 1)) * (180 / Math.PI);
      elbowRVal = smoothstep01(45, 140, deg);
    }
    if (thL && cfL) {
      extractWorldAxis(thL.matrixWorld, 1, _tY);
      extractWorldAxis(cfL.matrixWorld, 1, _cY);
      const deg = Math.acos(THREE.MathUtils.clamp(_tY.dot(_cY), -1, 1)) * (180 / Math.PI);
      kneeLVal = smoothstep01(55, 145, deg);
    }
    if (thR && cfR) {
      extractWorldAxis(thR.matrixWorld, 1, _tY);
      extractWorldAxis(cfR.matrixWorld, 1, _cY);
      const deg = Math.acos(THREE.MathUtils.clamp(_tY.dot(_cY), -1, 1)) * (180 / Math.PI);
      kneeRVal = smoothstep01(55, 145, deg);
    }
    if (sp4) {
      extractWorldAxis(sp4.matrixWorld, 1, _spY);
      if (uaL) {
        extractWorldAxis(uaL.matrixWorld, 1, _uY);
        const elevDeg = Math.acos(THREE.MathUtils.clamp(-_uY.dot(_spY), -1, 1)) * (180 / Math.PI);
        shElevLVal = smoothstep01(90, 155, elevDeg);
      }
      if (uaR) {
        extractWorldAxis(uaR.matrixWorld, 1, _uY);
        const elevDeg = Math.acos(THREE.MathUtils.clamp(-_uY.dot(_spY), -1, 1)) * (180 / Math.PI);
        shElevRVal = smoothstep01(90, 155, elevDeg);
      }
    }
    if (pel) {
      extractWorldAxis(pel.matrixWorld, 1, _pelY);
      extractWorldAxis(pel.matrixWorld, 2, _pelZ);
      if (thL) {
        extractWorldAxis(thL.matrixWorld, 1, _tY);
        const flexDeg = Math.atan2(_tY.dot(_pelZ), -_tY.dot(_pelY)) * (180 / Math.PI);
        hipFlexLVal = smoothstep01(65, 120, flexDeg);
      }
      if (thR) {
        extractWorldAxis(thR.matrixWorld, 1, _tY);
        const flexDeg = Math.atan2(_tY.dot(_pelZ), -_tY.dot(_pelY)) * (180 / Math.PI);
        hipFlexRVal = smoothstep01(65, 120, flexDeg);
      }
    }

    for (const binding of morphBindings) {
      const inf = binding.mesh.morphTargetInfluences;
      if (!inf) continue;
      const idx = binding.indices;
      if (idx.elbow_flex_l !== undefined) inf[idx.elbow_flex_l] = elbowLVal;
      if (idx.elbow_flex_r !== undefined) inf[idx.elbow_flex_r] = elbowRVal;
      if (idx.knee_flex_l !== undefined) inf[idx.knee_flex_l] = kneeLVal;
      if (idx.knee_flex_r !== undefined) inf[idx.knee_flex_r] = kneeRVal;
      if (idx.shoulder_elev_l !== undefined) inf[idx.shoulder_elev_l] = shElevLVal;
      if (idx.shoulder_elev_r !== undefined) inf[idx.shoulder_elev_r] = shElevRVal;
      if (idx.hip_flex_l !== undefined) inf[idx.hip_flex_l] = hipFlexLVal;
      if (idx.hip_flex_r !== undefined) inf[idx.hip_flex_r] = hipFlexRVal;
    }
  };

  const applyThreeClipNow = (threeClip: THREE.AnimationClip) => {
    if (!mixer) return;
    if (activeClipId === threeClip.name && activeAction) return;
    mixer.stopAllAction();
    activeAction = mixer.clipAction(threeClip);
    activeAction.setLoop(THREE.LoopRepeat, Infinity);
    activeAction.play();
    activeClipId = threeClip.name;
    activeClipDur = Math.max(threeClip.duration, 1e-4);
  };

  const applyPoJoClipNow = (clip: SkinnedSkeletalClip) => {
    if (!mixer) return;
    if (activeClipId === clip.animId && activeAction) return;
    let threeClip = clipCache.get(clip.animId);
    if (!threeClip) {
      threeClip = buildThreeClip(clip);
      clipCache.set(clip.animId, threeClip);
    }
    applyThreeClipNow(threeClip);
  };

  const loadPromise = loadSkinnedTemplate()
    .then((template) => {
      if (disposed) return;
      collisionModel = template.collisionModel;
      const cloned = SkeletonUtils.clone(template.scene);

      cloned.traverse((obj) => {
        if ((obj as { isBone?: boolean }).isBone === true) {
          const bone = obj as unknown as THREE.Bone;
          bonesByName.set(bone.name, bone);
          if (/^(thumb|index|middle|ring|pinky)_0[123]_[lr]$/.test(bone.name)) {
            restFingerQuats.set(bone.name, bone.quaternion.clone());
          }
        } else if ((obj as { isMesh?: boolean }).isMesh === true) {
          const mesh = obj as unknown as THREE.Mesh;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.frustumCulled = false;

          if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
            const indices: Partial<Record<(typeof CORRECTIVE_MORPH_NAMES)[number], number>> = {};
            for (const mname of CORRECTIVE_MORPH_NAMES) {
              const mIdx = mesh.morphTargetDictionary[mname];
              if (typeof mIdx === 'number') {
                indices[mname] = mIdx;
              }
            }
            if (Object.keys(indices).length > 0) {
              morphBindings.push({ mesh, indices });
            }
          }

          const geo = mesh.geometry;
          const rawMat = mesh.material;
          const mats: THREE.Material[] = Array.isArray(rawMat) ? rawMat : [rawMat];
          const clonedMats = mats.map((m): THREE.Material => {
            const cm = m.clone();
            if (cm instanceof THREE.MeshStandardMaterial) {
              const nm = (cm.name || '').toLowerCase();
              const hasMuscleAttrs = Boolean(geo.getAttribute('_muscle_0'));
              if (hasMuscleAttrs && (nm === 'forma_body' || nm.startsWith('forma_body.'))) {
                attachOrganicMuscleShader(cm, uniforms, 1.0);
              } else if (
                hasMuscleAttrs &&
                (nm === 'forma_shorts' || nm.startsWith('forma_shorts.'))
              ) {
                attachOrganicMuscleShader(cm, uniforms, 0.52);
              }
            }
            return cm;
          });
          mesh.material = Array.isArray(rawMat) ? clonedMats : clonedMats[0];
        }
      });

      clonedScene = cloned;
      root.add(cloned);
      mixer = new THREE.AnimationMixer(cloned);
      ready = true;

      if (pendingThreeClip) {
        applyThreeClipNow(pendingThreeClip);
      } else if (pendingPoJoClip) {
        applyPoJoClipNow(pendingPoJoClip);
      }

      if (activeAction) {
        mixer.setTime((((pendingCycle01 % 1) + 1) % 1) * activeClipDur);
      }
      if (activeGripL !== null) applyGripSideNow('l', activeGripL);
      if (activeGripR !== null) applyGripSideNow('r', activeGripR);
      cloned.updateMatrixWorld(true);
      updateCorrectiveMorphs();
    })
    .catch(() => {
      // Graceful fallback: `FormaRig` remains active if GLB cannot be fetched
      ready = false;
    });

  return {
    root,
    isReady: () => ready,
    loadPromise,
    getCollisionModel: () => collisionModel,
    getBone: (name: string) => bonesByName.get(name) ?? null,
    setClip: (clip) => {
      pendingPoJoClip = clip;
      pendingThreeClip = null;
      if (ready) {
        applyPoJoClipNow(clip);
      }
    },
    setThreeClip: (clip) => {
      pendingThreeClip = clip;
      pendingPoJoClip = null;
      if (ready) {
        applyThreeClipNow(clip);
      }
    },
    setCycle01: (cycle01) => {
      pendingCycle01 = cycle01;
      if (ready && mixer && activeAction && clonedScene) {
        const wrapped = ((cycle01 % 1) + 1) % 1;
        mixer.setTime(wrapped * activeClipDur);
        if (activeGripL !== null) applyGripSideNow('l', activeGripL);
        if (activeGripR !== null) applyGripSideNow('r', activeGripR);
        clonedScene.updateMatrixWorld(true);
        updateCorrectiveMorphs();
      }
    },
    setHandGrip: (side, gripId) => {
      if (side === 'l') activeGripL = gripId;
      else activeGripR = gripId;
      if (ready && clonedScene) {
        applyGripSideNow(side, gripId);
        clonedScene.updateMatrixWorld(true);
      }
    },
    updateCorrectiveMorphs: () => {
      if (ready && clonedScene) {
        clonedScene.updateMatrixWorld(true);
        updateCorrectiveMorphs();
      }
    },
    getGripSocketMatrix: (side, out) => {
      if (!ready || !clonedScene) return null;
      const sock = bonesByName.get(`grip_socket_${side}`);
      if (!sock) return null;
      clonedScene.updateMatrixWorld(true);
      return (out ?? new THREE.Matrix4()).copy(sock.matrixWorld);
    },
    getHeelSocketPosition: (side, out) => {
      if (!ready || !clonedScene) return null;
      const sock = bonesByName.get(`heel_socket_${side}`);
      if (!sock) return null;
      clonedScene.updateMatrixWorld(true);
      return (out ?? new THREE.Vector3()).setFromMatrixPosition(sock.matrixWorld);
    },
    setActiveMuscles: (primary, secondary, contraction01, visible) => {
      uniforms.uMuscleOpacity.value = visible ? 1.0 : 0.0;
      uniforms.uMusclePulse.value = THREE.MathUtils.clamp(contraction01, 0, 1);
      const pSet = new Set<string>(primary);
      const sSet = new Set<string>(secondary);
      for (let g = 0; g < 4; g++) {
        const b = g * 4;
        uniforms.uMusclePrimary.value[g].set(
          pSet.has(SKINNED_MUSCLE_ORDER[b]) ? 1 : 0,
          pSet.has(SKINNED_MUSCLE_ORDER[b + 1]) ? 1 : 0,
          pSet.has(SKINNED_MUSCLE_ORDER[b + 2]) ? 1 : 0,
          pSet.has(SKINNED_MUSCLE_ORDER[b + 3]) ? 1 : 0,
        );
        uniforms.uMuscleSecondary.value[g].set(
          sSet.has(SKINNED_MUSCLE_ORDER[b]) ? 1 : 0,
          sSet.has(SKINNED_MUSCLE_ORDER[b + 1]) ? 1 : 0,
          sSet.has(SKINNED_MUSCLE_ORDER[b + 2]) ? 1 : 0,
          sSet.has(SKINNED_MUSCLE_ORDER[b + 3]) ? 1 : 0,
        );
      }
    },
    dispose: () => {
      disposed = true;
      ready = false;
      if (mixer) {
        mixer.stopAllAction();
        mixer = null;
      }
      morphBindings.length = 0;
      bonesByName.clear();
      restFingerQuats.clear();
      if (clonedScene) {
        clonedScene.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            const rawMat = obj.material as THREE.Material | THREE.Material[];
            const mats: THREE.Material[] = Array.isArray(rawMat) ? rawMat : [rawMat];
            mats.forEach((m) => {
              m.dispose();
            });
          }
        });
        root.remove(clonedScene);
        clonedScene = null;
      }
    },
  };
}
