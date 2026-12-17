import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { MuscleZoneId } from '@/reboot/workout/exerciseTypes';
import {
  SKINNED_MUSCLE_ORDER,
  type SkinnedSkeletalClip,
} from '@/reboot/workout/studio3d/skinnedClips/types';

const MODEL_URL = '/studio3d/forma_skinned_v2.glb';

// Module-level cached template so switching between the 4 experimental exercises never re-fetches GLB.
let cachedTemplatePromise: Promise<THREE.Group> | null = null;

function loadSkinnedTemplate(): Promise<THREE.Group> {
  if (!cachedTemplatePromise) {
    const loader = new GLTFLoader();
    cachedTemplatePromise = new Promise<THREE.Group>((resolve, reject) => {
      loader.load(
        MODEL_URL,
        (gltf) => {
          resolve(gltf.scene);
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
  material.customProgramCacheKey = () => `forma_skinned_muscle_${strengthScale.toFixed(2)}`;
  material.needsUpdate = true;
}

export type FormaSkinnedRigController = {
  readonly root: THREE.Group;
  readonly isReady: () => boolean;
  readonly loadPromise: Promise<void>;
  setClip: (clip: SkinnedSkeletalClip) => void;
  setCycle01: (cycle01: number) => void;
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
  let mixer: THREE.AnimationMixer | null = null;
  let activeClipId: string | null = null;
  let activeClipDur = 1;
  let activeAction: THREE.AnimationAction | null = null;
  const clipCache = new Map<string, THREE.AnimationClip>();
  let pendingClip: SkinnedSkeletalClip | null = null;
  let pendingCycle01 = 0;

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

  const applyClipNow = (clip: SkinnedSkeletalClip) => {
    if (!mixer) return;
    if (activeClipId === clip.animId && activeAction) return;
    let threeClip = clipCache.get(clip.animId);
    if (!threeClip) {
      threeClip = buildThreeClip(clip);
      clipCache.set(clip.animId, threeClip);
    }
    mixer.stopAllAction();
    activeAction = mixer.clipAction(threeClip);
    activeAction.setLoop(THREE.LoopRepeat, Infinity);
    activeAction.play();
    activeClipId = clip.animId;
    activeClipDur = clip.durationSec;
  };

  const loadPromise = loadSkinnedTemplate()
    .then((template) => {
      if (disposed) return;
      const cloned = SkeletonUtils.clone(template);
      cloned.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.frustumCulled = false;
          const geo = obj.geometry as THREE.BufferGeometry;
          const rawMat = obj.material as THREE.Material | THREE.Material[];
          const mats: THREE.Material[] = Array.isArray(rawMat) ? rawMat : [rawMat];
          const clonedMats = mats.map((m): THREE.Material => {
            const cm = m.clone();
            if (cm instanceof THREE.MeshStandardMaterial) {
              const nm = (cm.name || '').toLowerCase();
              const hasMuscleAttrs = Boolean(geo.getAttribute('_muscle_0'));
              if (hasMuscleAttrs && nm === 'forma_body') {
                attachOrganicMuscleShader(cm, uniforms, 1.0);
              } else if (hasMuscleAttrs && nm === 'forma_shorts') {
                // Subtle glute glow through compression shorts when glutes are active
                attachOrganicMuscleShader(cm, uniforms, 0.52);
              }
            }
            return cm;
          });
          obj.material = Array.isArray(rawMat) ? clonedMats : clonedMats[0];
        }
      });

      clonedScene = cloned;
      root.add(cloned);
      mixer = new THREE.AnimationMixer(cloned);
      ready = true;
      if (pendingClip) {
        applyClipNow(pendingClip);
        mixer.setTime((((pendingCycle01 % 1) + 1) % 1) * activeClipDur);
      }
    })
    .catch(() => {
      // Graceful fallback: `FormaRig` remains active if GLB cannot be fetched
      ready = false;
    });

  return {
    root,
    isReady: () => ready,
    loadPromise,
    setClip: (clip) => {
      pendingClip = clip;
      if (ready) {
        applyClipNow(clip);
      }
    },
    setCycle01: (cycle01) => {
      pendingCycle01 = cycle01;
      if (ready && mixer && activeAction) {
        const wrapped = ((cycle01 % 1) + 1) % 1;
        mixer.setTime(wrapped * activeClipDur);
      }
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
      if (mixer) {
        mixer.stopAllAction();
        mixer = null;
      }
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
