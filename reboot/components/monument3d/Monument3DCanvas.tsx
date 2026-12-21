import React, { useEffect, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import * as THREE from 'three';
import {
  buildMonumentScene,
  buildStructureScene,
  type BuiltMonumentScene,
  type BuiltStructureScene,
  type MaterialTone,
} from '@/reboot/components/monument3d/builders';
import { CAMERA_PRESETS, type CameraPresetId } from '@/reboot/components/monument3d/cameraPresets';
import { MonumentMedallion } from '@/reboot/components/monument3d/MonumentMedallion';
import { createGradientDome } from '@/reboot/studio3d/sculptKit';
import { MONUMENTS_BY_ID, type MonumentId } from '@/reboot/progression/almanacCatalog';
import type { AlmanacSkyPhase } from '@/reboot/progression/almanacEngine';
import type { MonumentSkyPhase, TaskStructureId } from '@/reboot/progression/livingWorlds';
import { MONO_FONT, SANS_FONT } from '@/reboot/theme';

export type Monument3DCanvasProps = {
  monumentId: MonumentId;
  structuralStage: number; // 0..16
  embellishmentTier: number; // 0..4
  skyPhase: AlmanacSkyPhase;
  isDarkTheme: boolean;
  cameraPreset: CameraPresetId;
  presetTrigger: number;
  reduceMotion?: boolean;
  height?: number;
  /** Optional label for accessibility */
  accessibilityLabel?: string;
};

export type LegacyMonument3DCanvasProps = {
  monumentId?: undefined;
  structureId: TaskStructureId;
  builtCount: number;
  skyLanternsCount: number;
  pieceTones: MaterialTone[];
  skyPhase: MonumentSkyPhase;
  isDarkTheme: boolean;
  cameraPreset: CameraPresetId;
  presetTrigger: number;
  reduceMotion?: boolean;
  height?: number;
  accessibilityLabel?: string;
};

const MIST_TINT = new THREE.Color(0xdbe6f0);
const DAWN_TINT = new THREE.Color(0xf9e2d2);
const RADIANT_TINT = new THREE.Color(0xfff1cc);
const DOME_SKY_TINT = new THREE.Color(0xcbdcf5);
const DOME_DARK_TOP_TINT = new THREE.Color(0x28355a);
const STATIC_POSE_TIME = 1.6;
const SOFTWARE_WEBGL_RENDERER_RE = /SwiftShader|llvmpipe|Software|Basic Render|Mesa OffScreen/i;

function isSoftwareWebGLRenderer(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugInfo) {
      const unmasked = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) as unknown;
      if (typeof unmasked === 'string' && SOFTWARE_WEBGL_RENDERER_RE.test(unmasked)) {
        return true;
      }
    }
    const fallbackRenderer = gl.getParameter(gl.RENDERER) as unknown;
    return (
      typeof fallbackRenderer === 'string' && SOFTWARE_WEBGL_RENDERER_RE.test(fallbackRenderer)
    );
  } catch {
    return false;
  }
}

function disposeObject3D(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if (
      child instanceof THREE.Mesh ||
      child instanceof THREE.LineSegments ||
      child instanceof THREE.Line ||
      child instanceof THREE.Points
    ) {
      const geo = child.geometry as THREE.BufferGeometry | undefined;
      geo?.dispose();
      const mat = child.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m.dispose());
      } else if (mat) {
        mat.dispose();
      }
    }
  });
}

function resolveAlmanacAtmosphere(
  atmosphere: BuiltMonumentScene['atmosphere'],
  skyPhase: AlmanacSkyPhase,
  isDarkTheme: boolean,
  outBg: THREE.Color,
): { sunIntensity: number; hemiIntensity: number } {
  if (isDarkTheme) {
    outBg.setHex(atmosphere.darkBg);
    if (skyPhase === 'radiant') {
      outBg.lerp(new THREE.Color(atmosphere.twilightBg), 0.22);
      return { sunIntensity: 1.12, hemiIntensity: 0.64 };
    }
    if (skyPhase === 'golden') {
      outBg.lerp(new THREE.Color(atmosphere.twilightBg), 0.14);
      return { sunIntensity: 1.04, hemiIntensity: 0.6 };
    }
    return { sunIntensity: 0.94, hemiIntensity: 0.56 };
  }

  switch (skyPhase) {
    case 'mist':
      outBg.setHex(atmosphere.dayBg).lerp(MIST_TINT, 0.42);
      return { sunIntensity: 1.2, hemiIntensity: 0.78 };
    case 'dawn':
      outBg.setHex(atmosphere.dayBg).lerp(DAWN_TINT, 0.34);
      return { sunIntensity: 1.4, hemiIntensity: 0.84 };
    case 'sunlit':
      outBg.setHex(atmosphere.dayBg);
      return { sunIntensity: 1.56, hemiIntensity: 0.88 };
    case 'golden':
      outBg.setHex(atmosphere.goldenBg);
      return { sunIntensity: 1.66, hemiIntensity: 0.91 };
    case 'radiant':
      outBg.setHex(atmosphere.goldenBg).lerp(RADIANT_TINT, 0.28);
      return { sunIntensity: 1.78, hemiIntensity: 0.96 };
    default:
      outBg.setHex(atmosphere.dayBg);
      return { sunIntensity: 1.52, hemiIntensity: 0.86 };
  }
}

function AlmanacMonument3DCanvas({
  monumentId,
  structuralStage,
  embellishmentTier,
  skyPhase,
  isDarkTheme,
  cameraPreset,
  presetTrigger,
  reduceMotion = false,
  height = 330,
  accessibilityLabel,
}: Monument3DCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const wakeLoopRef = useRef<(() => void) | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const clampedStage = Math.max(0, Math.min(16, Math.round(structuralStage)));
  const clampedEmbellishment = Math.max(0, Math.min(4, Math.round(embellishmentTier)));

  // Live reactive ref read inside the RAF loop without tearing down WebGL on habit toggles
  const stateRef = useRef({
    structuralStage: clampedStage,
    embellishmentTier: clampedEmbellishment,
    skyPhase,
    isDarkTheme,
    reduceMotion,
  });
  useEffect(() => {
    stateRef.current = {
      structuralStage: clampedStage,
      embellishmentTier: clampedEmbellishment,
      skyPhase,
      isDarkTheme,
      reduceMotion,
    };
    wakeLoopRef.current?.();
  }, [clampedStage, clampedEmbellishment, skyPhase, isDarkTheme, reduceMotion]);

  const heightRef = useRef(height);
  useEffect(() => {
    heightRef.current = height;
  }, [height]);

  // Smooth orbital camera state
  const orbitRef = useRef({
    theta: CAMERA_PRESETS[cameraPreset].theta,
    targetTheta: CAMERA_PRESETS[cameraPreset].theta,
    phi: CAMERA_PRESETS[cameraPreset].phi,
    targetPhi: CAMERA_PRESETS[cameraPreset].phi,
    radius: CAMERA_PRESETS[cameraPreset].radius,
    targetRadius: CAMERA_PRESETS[cameraPreset].radius,
    targetY: CAMERA_PRESETS[cameraPreset].targetY,
    curTargetY: CAMERA_PRESETS[cameraPreset].targetY,
    dragging: false,
    lastX: 0,
    lastY: 0,
    autoDrift: cameraPreset === 'iso' && !reduceMotion,
  });

  // Update target camera angles when user taps a Camera Preset pill
  useEffect(() => {
    const p = CAMERA_PRESETS[cameraPreset];
    orbitRef.current.targetTheta = p.theta;
    orbitRef.current.targetPhi = p.phi;
    orbitRef.current.targetRadius = p.radius;
    orbitRef.current.targetY = p.targetY;
    orbitRef.current.autoDrift = cameraPreset === 'iso' && !reduceMotion;
    wakeLoopRef.current?.();
  }, [cameraPreset, presetTrigger, reduceMotion]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const container = hostRef.current;
    if (!container) return;

    let disposed = false;
    let initRafId = 0;
    let initTimerId: ReturnType<typeof setTimeout> | null = null;
    let cleanupWebGL: (() => void) | null = null;

    const initWebGL = () => {
      if (disposed || !container.isConnected || hostRef.current !== container) return;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: true,
        });
      } catch {
        if (!disposed) setWebglFailed(true);
        return;
      }

      if (!disposed) setWebglFailed(false);
      const isSoftwareRenderer = isSoftwareWebGLRenderer(renderer.getContext());
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.touchAction = 'pan-y';
      renderer.domElement.style.cursor = 'grab';

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const built: BuiltMonumentScene = buildMonumentScene(monumentId);
      scene.add(built.root);

      const currentBg = new THREE.Color();
      const desiredBg = new THREE.Color();
      const initialLight = resolveAlmanacAtmosphere(
        built.atmosphere,
        stateRef.current.skyPhase,
        stateRef.current.isDarkTheme,
        currentBg,
      );
      desiredBg.copy(currentBg);
      scene.background = currentBg;
      scene.fog = new THREE.FogExp2(currentBg.getHex(), 0.022);

      // Subtle atmospheric sky-gradient dome synced live with skyPhase & theme
      const domeTop = new THREE.Color();
      const domeBottom = new THREE.Color();
      const computeDomeStops = (base: THREE.Color, dark: boolean) => {
        if (dark) {
          domeTop.copy(base).lerp(DOME_DARK_TOP_TINT, 0.28);
          domeBottom.copy(base).multiplyScalar(0.72);
        } else {
          domeTop.copy(base).multiplyScalar(0.93).lerp(DOME_SKY_TINT, 0.14);
          domeBottom.copy(base).multiplyScalar(0.87);
        }
      };
      computeDomeStops(currentBg, stateRef.current.isDarkTheme);
      const skyDome = createGradientDome(
        domeTop.getHex(),
        currentBg.getHex(),
        domeBottom.getHex(),
        56,
      );
      scene.add(skyDome.mesh);

      let lastWidth = Math.max(200, container.clientWidth || 640);
      let lastHeight = Math.max(200, container.clientHeight || heightRef.current);
      renderer.setSize(lastWidth, lastHeight, false);

      const camera = new THREE.PerspectiveCamera(36, lastWidth / lastHeight, 0.2, 85);

      // Stylized Monument Valley / Tiny Glade 3-point lighting rig
      const hemi = new THREE.HemisphereLight(
        built.atmosphere.hemiSky,
        built.atmosphere.hemiGround,
        initialLight.hemiIntensity,
      );
      scene.add(hemi);

      const sun = new THREE.DirectionalLight(built.atmosphere.sunColor, initialLight.sunIntensity);
      sun.position.set(7.5, 13.5, 8.5);
      sun.castShadow = true;
      sun.shadow.mapSize.width = 1024;
      sun.shadow.mapSize.height = 1024;
      sun.shadow.camera.near = 1;
      sun.shadow.camera.far = 32;
      const d = 5.6;
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
      sun.shadow.bias = -0.0004;
      sun.shadow.normalBias = 0.022;
      scene.add(sun);

      const rimLight = new THREE.DirectionalLight(0xc2dcff, 0.44);
      rimLight.position.set(-8, 5.5, -7);
      scene.add(rimLight);

      const bounceFill = new THREE.DirectionalLight(0xffe0c2, 0.22);
      bounceFill.position.set(-5, 2.5, 7);
      scene.add(bounceFill);

      // Per-stage drop-in progress (0..1) and stagger delay for all 16 structural stages
      const initialStage = stateRef.current.structuralStage;
      const stageAnim = built.stageGroups.map((group, idx) => {
        const active = idx < initialStage;
        group.visible = active;
        group.position.y = 0;
        group.scale.setScalar(1);
        return {
          progress: active ? 1 : 0,
          delay: 0,
          wasActive: active,
        };
      });

      // Per-embellishment bloom-in progress (0..1) for all 4 bonus layers
      const initialEmb = stateRef.current.embellishmentTier;
      const embAnim = built.embellishmentGroups.map((group, idx) => {
        const active = initialEmb >= idx + 1;
        group.visible = active;
        group.scale.setScalar(1);
        return {
          progress: active ? 1 : 0,
        };
      });

      built.blueprintGroup.visible = initialStage === 0;

      // Pointer drag-to-orbit handlers (smooth horizontal pan + subtle vertical tilt)
      const dom = renderer.domElement;
      const onPointerDown = (e: PointerEvent) => {
        orbitRef.current.dragging = true;
        orbitRef.current.autoDrift = false;
        orbitRef.current.lastX = e.clientX;
        orbitRef.current.lastY = e.clientY;
        dom.style.cursor = 'grabbing';
        try {
          dom.setPointerCapture(e.pointerId);
        } catch {}
        wakeLoopRef.current?.();
      };
      const onPointerMove = (e: PointerEvent) => {
        if (!orbitRef.current.dragging) return;
        const dx = e.clientX - orbitRef.current.lastX;
        const dy = e.clientY - orbitRef.current.lastY;
        orbitRef.current.lastX = e.clientX;
        orbitRef.current.lastY = e.clientY;
        orbitRef.current.targetTheta -= dx * 0.011;
        orbitRef.current.targetPhi = Math.max(
          0.58,
          Math.min(1.36, orbitRef.current.targetPhi - dy * 0.0055),
        );
        wakeLoopRef.current?.();
      };
      const onPointerUp = (e: PointerEvent) => {
        orbitRef.current.dragging = false;
        dom.style.cursor = 'grab';
        try {
          dom.releasePointerCapture(e.pointerId);
        } catch {}
        wakeLoopRef.current?.();
      };

      dom.addEventListener('pointerdown', onPointerDown);
      dom.addEventListener('pointermove', onPointerMove);
      dom.addEventListener('pointerup', onPointerUp);
      dom.addEventListener('pointercancel', onPointerUp);

      // Responsive ResizeObserver
      let resizeObserver: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => {
          const w = Math.max(200, container.clientWidth || 640);
          const ch = Math.max(200, container.clientHeight || heightRef.current);
          if (w === lastWidth && ch === lastHeight) return;
          lastWidth = w;
          lastHeight = ch;
          camera.aspect = w / ch;
          camera.updateProjectionMatrix();
          renderer.setSize(w, ch, false);
          wakeLoopRef.current?.();
        });
        resizeObserver.observe(container);
      }

      let lastFrameTs = performance.now();
      let animTime = 0;
      let rafId = 0;
      let yieldTimerId: ReturnType<typeof setTimeout> | null = null;
      let isVisibleInViewport = true;
      let isTabVisible = typeof document === 'undefined' || !document.hidden;

      const shouldRun = () => !disposed && isVisibleInViewport && isTabVisible;

      const cancelScheduledFrame = () => {
        if (rafId !== 0) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        if (yieldTimerId !== null) {
          clearTimeout(yieldTimerId);
          yieldTimerId = null;
        }
      };

      const tick = () => {
        rafId = 0;
        if (!shouldRun()) {
          cancelScheduledFrame();
          return;
        }
        const frameStart = performance.now();
        const dt = Math.min(0.05, Math.max(0, (frameStart - lastFrameTs) / 1000));
        lastFrameTs = frameStart;
        const {
          structuralStage: curStage,
          embellishmentTier: curEmb,
          skyPhase: sp,
          isDarkTheme: dark,
          reduceMotion: rm,
        } = stateRef.current;

        if (!rm) {
          animTime += dt;
        }
        const effectiveTime = rm ? STATIC_POSE_TIME : animTime;

        // Smooth atmospheric background, sky-dome gradient & lighting interpolation
        const targetLight = resolveAlmanacAtmosphere(built.atmosphere, sp, dark, desiredBg);
        const bgDelta =
          Math.abs(currentBg.r - desiredBg.r) +
          Math.abs(currentBg.g - desiredBg.g) +
          Math.abs(currentBg.b - desiredBg.b);
        if (bgDelta > 0.001) {
          currentBg.lerp(desiredBg, rm ? 1 : Math.min(1, dt * 3.5));
          computeDomeStops(currentBg, dark);
          skyDome.setColors(domeTop, currentBg, domeBottom);
          if (scene.fog instanceof THREE.FogExp2) {
            scene.fog.color.copy(currentBg);
          }
        }
        const lightStep = rm ? 1 : Math.min(1, dt * 3.5);
        sun.intensity += (targetLight.sunIntensity - sun.intensity) * lightStep;
        hemi.intensity += (targetLight.hemiIntensity - hemi.intensity) * lightStep;

        // Gentle alive floating motion on the diorama island (static when reduceMotion)
        built.root.position.y = rm ? 0 : Math.sin(effectiveTime * 0.92) * 0.065;

        // Blueprint ghost shows when stage === 0
        built.blueprintGroup.visible = curStage === 0;
        if (built.blueprintGroup.visible) {
          built.blueprintGroup.rotation.y = rm ? 0 : Math.sin(effectiveTime * 0.42) * 0.04;
        }

        // 16 progressive structural stages with staggered elastic drop-in & clean undo reversal
        let newlyActivatedOrder = 0;
        for (let idx = 0; idx < built.stageGroups.length; idx++) {
          const group = built.stageGroups[idx];
          const anim = stageAnim[idx];
          const active = idx < curStage;

          if (active) {
            if (!anim.wasActive) {
              anim.wasActive = true;
              if (!rm && anim.progress < 0.05) {
                anim.delay = Math.min(0.36, newlyActivatedOrder * 0.045);
                newlyActivatedOrder += 1;
              } else {
                anim.delay = 0;
              }
            }
            if (rm) {
              anim.delay = 0;
              anim.progress = 1;
              group.visible = true;
              group.position.y = 0;
              group.scale.setScalar(1);
            } else if (anim.delay > 0) {
              anim.delay = Math.max(0, anim.delay - dt);
              group.visible = anim.progress > 0.02;
            } else {
              group.visible = true;
              anim.progress = Math.min(1, anim.progress + dt * 3.1);
              const p = anim.progress;
              const inv = 1 - p;
              const overshoot = Math.sin(p * Math.PI) * 0.11 * inv;
              group.position.y = inv * inv * 1.8 - overshoot;
              const sc = 0.78 + 0.22 * p + overshoot * 0.35;
              group.scale.setScalar(sc);
            }
          } else {
            anim.wasActive = false;
            anim.delay = 0;
            if (rm) {
              anim.progress = 0;
              group.visible = false;
              group.position.y = 0;
              group.scale.setScalar(1);
            } else {
              anim.progress = Math.max(0, anim.progress - dt * 5.2);
              if (anim.progress <= 0.02) {
                group.visible = false;
                group.position.y = 0;
                group.scale.setScalar(1);
              } else {
                group.visible = true;
                group.position.y = (1 - anim.progress) * 1.1;
                group.scale.setScalar(0.78 + 0.22 * anim.progress);
              }
            }
          }
        }

        // 4 progressive bonus embellishments with smooth bloom-in (0.55 -> 1.0)
        for (let j = 0; j < built.embellishmentGroups.length; j++) {
          const group = built.embellishmentGroups[j];
          const anim = embAnim[j];
          const active = curEmb >= j + 1;

          if (active) {
            group.visible = true;
            if (rm) {
              anim.progress = 1;
              group.scale.setScalar(1);
            } else {
              anim.progress = Math.min(1, anim.progress + dt * 2.4);
              const p = anim.progress;
              const ease = 1 - Math.pow(1 - p, 3);
              const bloomOvershoot = Math.sin(p * Math.PI) * 0.07 * (1 - p);
              group.scale.setScalar(0.55 + 0.45 * ease + bloomOvershoot);
            }
          } else if (rm) {
            anim.progress = 0;
            group.visible = false;
            group.scale.setScalar(1);
          } else {
            anim.progress = Math.max(0, anim.progress - dt * 4.5);
            if (anim.progress <= 0.02) {
              group.visible = false;
              group.scale.setScalar(1);
            } else {
              group.visible = true;
              group.scale.setScalar(0.55 + 0.45 * anim.progress);
            }
          }
        }

        // Bespoke per-monument kinetic animations
        built.animate(effectiveTime, curStage, curEmb);

        // Smooth damped orbital camera
        const orb = orbitRef.current;
        if (!rm && orb.autoDrift && !orb.dragging) {
          orb.targetTheta += dt * 0.14;
        }
        const damp = rm ? 1 : Math.min(1, dt * 6.5);
        orb.theta += (orb.targetTheta - orb.theta) * damp;
        orb.phi += (orb.targetPhi - orb.phi) * damp;
        orb.radius += (orb.targetRadius - orb.radius) * damp;
        orb.curTargetY += (orb.targetY - orb.curTargetY) * damp;

        camera.position.set(
          Math.sin(orb.phi) * Math.sin(orb.theta) * orb.radius,
          Math.cos(orb.phi) * orb.radius + orb.curTargetY,
          Math.sin(orb.phi) * Math.cos(orb.theta) * orb.radius,
        );
        camera.lookAt(0, orb.curTargetY, 0);

        renderer.render(scene, camera);

        // Render-on-demand when reduceMotion has converged to all targets
        const bgSettled =
          Math.abs(currentBg.r - desiredBg.r) +
            Math.abs(currentBg.g - desiredBg.g) +
            Math.abs(currentBg.b - desiredBg.b) <=
          0.001;
        const lightsSettled =
          Math.abs(targetLight.sunIntensity - sun.intensity) < 1e-4 &&
          Math.abs(targetLight.hemiIntensity - hemi.intensity) < 1e-4;
        const stagesSettled = stageAnim.every((anim, idx) => {
          const targetProgress = idx < curStage ? 1 : 0;
          return anim.delay === 0 && Math.abs(anim.progress - targetProgress) < 1e-4;
        });
        const embSettled = embAnim.every((anim, j) => {
          const targetProgress = curEmb >= j + 1 ? 1 : 0;
          return Math.abs(anim.progress - targetProgress) < 1e-4;
        });
        const orbitSettled =
          !orb.dragging &&
          Math.abs(orb.targetTheta - orb.theta) < 1e-4 &&
          Math.abs(orb.targetPhi - orb.phi) < 1e-4 &&
          Math.abs(orb.targetRadius - orb.radius) < 1e-4 &&
          Math.abs(orb.targetY - orb.curTargetY) < 1e-4;

        if (rm && bgSettled && lightsSettled && stagesSettled && embSettled && orbitSettled) {
          cancelScheduledFrame();
          return;
        }

        // Yield back to the event loop on software WebGL or slow frames so tab switches,
        // React commits, and SQLite OPFS worker callbacks are never starved.
        const frameMs = performance.now() - frameStart;
        if (isSoftwareRenderer || frameMs > 32) {
          const yieldMs = Math.min(400, Math.max(48, Math.round(frameMs * 1.5)));
          yieldTimerId = setTimeout(() => {
            yieldTimerId = null;
            if (shouldRun() && rafId === 0) {
              rafId = window.requestAnimationFrame(tick);
            }
          }, yieldMs);
        } else {
          rafId = window.requestAnimationFrame(tick);
        }
      };

      const syncLoopState = (immediate = false) => {
        if (!shouldRun()) {
          cancelScheduledFrame();
          return;
        }
        const wasIdle = rafId === 0 && yieldTimerId === null;
        if (immediate) {
          cancelScheduledFrame();
          if (wasIdle) {
            lastFrameTs = performance.now();
          }
          tick();
          return;
        }
        if (yieldTimerId !== null) {
          clearTimeout(yieldTimerId);
          yieldTimerId = null;
        }
        if (rafId === 0) {
          if (wasIdle) {
            lastFrameTs = performance.now();
          }
          rafId = window.requestAnimationFrame(tick);
        }
      };
      wakeLoopRef.current = () => syncLoopState(false);

      const onVisibilityChange = () => {
        const nextTabVisible = typeof document === 'undefined' || !document.hidden;
        if (nextTabVisible === isTabVisible) return;
        isTabVisible = nextTabVisible;
        syncLoopState();
      };
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', onVisibilityChange);
      }

      let intersectionObserver: IntersectionObserver | null = null;
      if (typeof IntersectionObserver !== 'undefined') {
        intersectionObserver = new IntersectionObserver(
          (entries) => {
            const nextVisible = entries.some((entry) => entry.isIntersecting);
            if (nextVisible === isVisibleInViewport) return;
            isVisibleInViewport = nextVisible;
            syncLoopState();
          },
          { threshold: 0.02 },
        );
        intersectionObserver.observe(container);
      }

      cleanupWebGL = () => {
        wakeLoopRef.current = null;
        cancelScheduledFrame();
        if (typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', onVisibilityChange);
        }
        intersectionObserver?.disconnect();
        resizeObserver?.disconnect();
        dom.removeEventListener('pointerdown', onPointerDown);
        dom.removeEventListener('pointermove', onPointerMove);
        dom.removeEventListener('pointerup', onPointerUp);
        dom.removeEventListener('pointercancel', onPointerUp);
        disposeObject3D(skyDome.mesh);
        disposeObject3D(built.root);
        renderer.dispose();
        if (dom.parentNode === container) {
          container.removeChild(dom);
        }
      };

      syncLoopState(true);
    };

    initRafId = window.requestAnimationFrame(() => {
      initRafId = 0;
      if (disposed) return;
      initTimerId = setTimeout(() => {
        initTimerId = null;
        initWebGL();
      }, 0);
    });

    return () => {
      disposed = true;
      wakeLoopRef.current = null;
      if (initRafId !== 0) {
        window.cancelAnimationFrame(initRafId);
        initRafId = 0;
      }
      if (initTimerId !== null) {
        clearTimeout(initTimerId);
        initTimerId = null;
      }
      cleanupWebGL?.();
      cleanupWebGL = null;
    };
  }, [monumentId]);

  const monument = MONUMENTS_BY_ID[monumentId];
  const resolvedA11yLabel =
    accessibilityLabel ??
    `${monument.name} 3D architectural monument, stage ${clampedStage} of 16${
      clampedEmbellishment > 0 ? `, plus ${clampedEmbellishment} of 4 bonus embellishments` : ''
    }`;

  // First-class Non-Web / WebGL-Fallback using MonumentMedallion
  if (Platform.OS !== 'web' || webglFailed) {
    const medallionSize = Math.max(108, Math.min(height - 56, 220));
    const stageSummary =
      clampedStage === 0
        ? 'Blueprint Ready · 0/16 Stages'
        : clampedStage >= 16
          ? clampedEmbellishment > 0
            ? `Complete · +${clampedEmbellishment}/4 Bonus Flourishes`
            : 'Complete · 16/16 Stages Built'
          : `Stage ${clampedStage}/16 · ${monument.stageLabels[clampedStage - 1] ?? 'In Progress'}`;

    return (
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={resolvedA11yLabel}
        style={{
          width: '100%',
          height,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 16,
          paddingVertical: 14,
          gap: 10,
          backgroundColor: isDarkTheme ? '#14192E' : monument.skyHex,
        }}
      >
        <MonumentMedallion
          monument={monument}
          size={medallionSize}
          locked={clampedStage === 0}
          structuralStage={clampedStage}
          embellishmentTier={clampedEmbellishment}
        />
        <View
          style={{
            paddingHorizontal: 12,
            paddingVertical: 5,
            borderRadius: 999,
            backgroundColor: isDarkTheme ? 'rgba(15, 20, 38, 0.88)' : 'rgba(255, 253, 249, 0.92)',
            borderWidth: 1,
            borderColor: isDarkTheme ? 'rgba(243, 233, 210, 0.18)' : 'rgba(28, 26, 36, 0.12)',
            maxWidth: '100%',
          }}
        >
          <Text
            numberOfLines={1}
            style={{
              fontFamily: MONO_FONT,
              fontWeight: '800',
              fontSize: 11,
              color: isDarkTheme ? '#F5F0E6' : '#1C1A24',
            }}
          >
            {stageSummary}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={resolvedA11yLabel}
      style={{ width: '100%', height, overflow: 'hidden' }}
    >
      <div
        ref={hostRef}
        aria-label={resolvedA11yLabel}
        role="img"
        style={{
          width: '100%',
          height: '100%',
          userSelect: 'none',
          WebkitUserSelect: 'none',
        }}
      />
    </View>
  );
}

/**
 * Legacy 6-tier task monument renderer preserved during QuestBoardScreen migration.
 */
function LegacyStructure3DCanvas({
  structureId,
  builtCount,
  skyLanternsCount,
  pieceTones,
  skyPhase,
  isDarkTheme,
  cameraPreset,
  presetTrigger,
  reduceMotion = false,
  height = 330,
  accessibilityLabel,
}: LegacyMonument3DCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const wakeLoopRef = useRef<(() => void) | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const stateRef = useRef({
    builtCount,
    skyLanternsCount,
    skyPhase,
    isDarkTheme,
    reduceMotion,
  });
  useEffect(() => {
    stateRef.current = { builtCount, skyLanternsCount, skyPhase, isDarkTheme, reduceMotion };
    wakeLoopRef.current?.();
  }, [builtCount, skyLanternsCount, skyPhase, isDarkTheme, reduceMotion]);

  const heightRef = useRef(height);
  useEffect(() => {
    heightRef.current = height;
  }, [height]);

  const orbitRef = useRef({
    theta: CAMERA_PRESETS[cameraPreset].theta,
    targetTheta: CAMERA_PRESETS[cameraPreset].theta,
    phi: CAMERA_PRESETS[cameraPreset].phi,
    targetPhi: CAMERA_PRESETS[cameraPreset].phi,
    radius: CAMERA_PRESETS[cameraPreset].radius,
    targetRadius: CAMERA_PRESETS[cameraPreset].radius,
    targetY: CAMERA_PRESETS[cameraPreset].targetY,
    curTargetY: CAMERA_PRESETS[cameraPreset].targetY,
    dragging: false,
    lastX: 0,
    lastY: 0,
    autoDrift: cameraPreset === 'iso' && !reduceMotion,
  });

  useEffect(() => {
    const p = CAMERA_PRESETS[cameraPreset];
    orbitRef.current.targetTheta = p.theta;
    orbitRef.current.targetPhi = p.phi;
    orbitRef.current.targetRadius = p.radius;
    orbitRef.current.targetY = p.targetY;
    orbitRef.current.autoDrift = cameraPreset === 'iso' && !reduceMotion;
    wakeLoopRef.current?.();
  }, [cameraPreset, presetTrigger, reduceMotion]);

  const tonesKey = pieceTones.slice(0, 6).join(',');

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const container = hostRef.current;
    if (!container) return;

    let disposed = false;
    let initRafId = 0;
    let initTimerId: ReturnType<typeof setTimeout> | null = null;
    let cleanupWebGL: (() => void) | null = null;

    const initWebGL = () => {
      if (disposed || !container.isConnected || hostRef.current !== container) return;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: true,
        });
      } catch {
        if (!disposed) setWebglFailed(true);
        return;
      }

      if (!disposed) setWebglFailed(false);
      const isSoftwareRenderer = isSoftwareWebGLRenderer(renderer.getContext());
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.touchAction = 'pan-y';
      renderer.domElement.style.cursor = 'grab';

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const built: BuiltStructureScene = buildStructureScene(
        structureId,
        tonesKey ? (tonesKey.split(',') as MaterialTone[]) : [],
      );
      scene.add(built.root);

      const resolveBgHex = () => {
        const { skyPhase: sp, isDarkTheme: dark } = stateRef.current;
        if (dark) return built.atmosphere.darkBg;
        if (sp === 'twilight') return built.atmosphere.twilightBg;
        if (sp === 'golden') return built.atmosphere.goldenBg;
        return built.atmosphere.dayBg;
      };

      const currentBg = new THREE.Color(resolveBgHex());
      const desiredBg = new THREE.Color(resolveBgHex());
      scene.background = currentBg;
      scene.fog = new THREE.FogExp2(currentBg.getHex(), 0.022);

      const domeTop = new THREE.Color();
      const domeBottom = new THREE.Color();
      const computeDomeStops = (base: THREE.Color) => {
        domeTop.copy(base).multiplyScalar(0.92).lerp(DOME_SKY_TINT, 0.14);
        domeBottom.copy(base).multiplyScalar(0.86);
      };
      computeDomeStops(currentBg);
      const skyDome = createGradientDome(
        domeTop.getHex(),
        currentBg.getHex(),
        domeBottom.getHex(),
        56,
      );
      scene.add(skyDome.mesh);

      let lastWidth = Math.max(200, container.clientWidth || 640);
      let lastHeight = Math.max(200, container.clientHeight || heightRef.current);
      renderer.setSize(lastWidth, lastHeight, false);

      const camera = new THREE.PerspectiveCamera(36, lastWidth / lastHeight, 0.2, 85);

      const hemi = new THREE.HemisphereLight(
        built.atmosphere.hemiSky,
        built.atmosphere.hemiGround,
        0.86,
      );
      scene.add(hemi);

      const sun = new THREE.DirectionalLight(built.atmosphere.sunColor, 1.52);
      sun.position.set(7.5, 13.5, 8.5);
      sun.castShadow = true;
      sun.shadow.mapSize.width = 1024;
      sun.shadow.mapSize.height = 1024;
      sun.shadow.camera.near = 1;
      sun.shadow.camera.far = 32;
      const d = 5.6;
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
      sun.shadow.bias = -0.0004;
      sun.shadow.normalBias = 0.022;
      scene.add(sun);

      const rimLight = new THREE.DirectionalLight(0xc2dcff, 0.44);
      rimLight.position.set(-8, 5.5, -7);
      scene.add(rimLight);

      const bounceFill = new THREE.DirectionalLight(0xffe0c2, 0.22);
      bounceFill.position.set(-5, 2.5, 7);
      scene.add(bounceFill);

      const tierAnim = built.tierGroups.map((_, idx) => ({
        progress: idx < stateRef.current.builtCount ? 1 : 0,
      }));

      const dom = renderer.domElement;
      const onPointerDown = (e: PointerEvent) => {
        orbitRef.current.dragging = true;
        orbitRef.current.autoDrift = false;
        orbitRef.current.lastX = e.clientX;
        orbitRef.current.lastY = e.clientY;
        dom.style.cursor = 'grabbing';
        try {
          dom.setPointerCapture(e.pointerId);
        } catch {}
        wakeLoopRef.current?.();
      };
      const onPointerMove = (e: PointerEvent) => {
        if (!orbitRef.current.dragging) return;
        const dx = e.clientX - orbitRef.current.lastX;
        const dy = e.clientY - orbitRef.current.lastY;
        orbitRef.current.lastX = e.clientX;
        orbitRef.current.lastY = e.clientY;
        orbitRef.current.targetTheta -= dx * 0.011;
        orbitRef.current.targetPhi = Math.max(
          0.58,
          Math.min(1.36, orbitRef.current.targetPhi - dy * 0.0055),
        );
        wakeLoopRef.current?.();
      };
      const onPointerUp = (e: PointerEvent) => {
        orbitRef.current.dragging = false;
        dom.style.cursor = 'grab';
        try {
          dom.releasePointerCapture(e.pointerId);
        } catch {}
        wakeLoopRef.current?.();
      };

      dom.addEventListener('pointerdown', onPointerDown);
      dom.addEventListener('pointermove', onPointerMove);
      dom.addEventListener('pointerup', onPointerUp);
      dom.addEventListener('pointercancel', onPointerUp);

      let resizeObserver: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => {
          const w = Math.max(200, container.clientWidth || 640);
          const ch = Math.max(200, container.clientHeight || heightRef.current);
          if (w === lastWidth && ch === lastHeight) return;
          lastWidth = w;
          lastHeight = ch;
          camera.aspect = w / ch;
          camera.updateProjectionMatrix();
          renderer.setSize(w, ch, false);
          wakeLoopRef.current?.();
        });
        resizeObserver.observe(container);
      }

      let lastFrameTs = performance.now();
      let animTime = 0;
      let rafId = 0;
      let yieldTimerId: ReturnType<typeof setTimeout> | null = null;
      let isVisibleInViewport = true;
      let isTabVisible = typeof document === 'undefined' || !document.hidden;

      const shouldRun = () => !disposed && isVisibleInViewport && isTabVisible;

      const cancelScheduledFrame = () => {
        if (rafId !== 0) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        if (yieldTimerId !== null) {
          clearTimeout(yieldTimerId);
          yieldTimerId = null;
        }
      };

      const tick = () => {
        rafId = 0;
        if (!shouldRun()) {
          cancelScheduledFrame();
          return;
        }
        const frameStart = performance.now();
        const dt = Math.min(0.05, Math.max(0, (frameStart - lastFrameTs) / 1000));
        lastFrameTs = frameStart;
        const {
          builtCount: curBuilt,
          skyLanternsCount: curLanterns,
          skyPhase: sp,
          isDarkTheme: dark,
          reduceMotion: rm,
        } = stateRef.current;

        if (!rm) animTime += dt;
        const elapsed = rm ? STATIC_POSE_TIME : animTime;

        desiredBg.setHex(resolveBgHex());
        const bgDelta =
          Math.abs(currentBg.r - desiredBg.r) +
          Math.abs(currentBg.g - desiredBg.g) +
          Math.abs(currentBg.b - desiredBg.b);
        if (bgDelta > 0.001) {
          currentBg.lerp(desiredBg, rm ? 1 : Math.min(1, dt * 3.5));
          computeDomeStops(currentBg);
          skyDome.setColors(domeTop, currentBg, domeBottom);
          if (scene.fog instanceof THREE.FogExp2) {
            scene.fog.color.copy(currentBg);
          }
        }
        const isNightFeel = dark || sp === 'twilight';
        const targetSun = isNightFeel ? 0.95 : 1.55;
        const targetHemi = isNightFeel ? 0.55 : 0.85;
        const lightStep = rm ? 1 : Math.min(1, dt * 3.5);
        sun.intensity += (targetSun - sun.intensity) * lightStep;
        hemi.intensity += (targetHemi - hemi.intensity) * lightStep;

        built.root.position.y = rm ? 0 : Math.sin(elapsed * 0.95) * 0.07;

        built.blueprintGroup.visible = curBuilt === 0;
        if (built.blueprintGroup.visible) {
          built.blueprintGroup.rotation.y = rm ? 0 : Math.sin(elapsed * 0.4) * 0.04;
        }

        built.tierGroups.forEach((group, idx) => {
          const active = idx < curBuilt;
          const anim = tierAnim[idx];
          if (active) {
            group.visible = true;
            if (rm) {
              anim.progress = 1;
              group.position.y = 0;
              group.scale.setScalar(1);
            } else {
              anim.progress = Math.min(1, anim.progress + dt * 2.8);
              const p = anim.progress;
              const inv = 1 - p;
              const overshoot = Math.sin(p * Math.PI) * 0.12 * inv;
              group.position.y = inv * inv * 2.2 - overshoot;
              const sc = 0.72 + 0.28 * p + overshoot * 0.35;
              group.scale.setScalar(sc);
            }
          } else if (rm) {
            anim.progress = 0;
            group.visible = false;
            group.position.y = 0;
            group.scale.setScalar(1);
          } else {
            anim.progress = Math.max(0, anim.progress - dt * 5.0);
            if (anim.progress <= 0.02) {
              group.visible = false;
              group.position.y = 0;
              group.scale.setScalar(1);
            } else {
              group.position.y = (1 - anim.progress) * 1.4;
              group.scale.setScalar(0.75 + 0.25 * anim.progress);
            }
          }
        });

        built.raysGroup.visible = curBuilt >= 3;
        built.crownGroup.visible = curBuilt >= 6;

        built.lanternMeshes.forEach((lantern, idx) => {
          const active = idx < curLanterns;
          lantern.visible = active;
          if (active) {
            const lanternData = lantern.userData as {
              r: number;
              y: number;
              a: number;
              idx: number;
            };
            const ang = lanternData.a + elapsed * 0.22;
            lantern.position.set(
              Math.cos(ang) * lanternData.r,
              lanternData.y + Math.sin(elapsed * 1.5 + lanternData.idx) * 0.22,
              Math.sin(ang) * lanternData.r,
            );
            lantern.rotation.y = elapsed * 1.2 + lanternData.idx;
          }
        });

        built.animate(elapsed, curBuilt);

        const orb = orbitRef.current;
        if (!rm && orb.autoDrift && !orb.dragging) {
          orb.targetTheta += dt * 0.14;
        }
        const damp = rm ? 1 : Math.min(1, dt * 6.5);
        orb.theta += (orb.targetTheta - orb.theta) * damp;
        orb.phi += (orb.targetPhi - orb.phi) * damp;
        orb.radius += (orb.targetRadius - orb.radius) * damp;
        orb.curTargetY += (orb.targetY - orb.curTargetY) * damp;

        camera.position.set(
          Math.sin(orb.phi) * Math.sin(orb.theta) * orb.radius,
          Math.cos(orb.phi) * orb.radius + orb.curTargetY,
          Math.sin(orb.phi) * Math.cos(orb.theta) * orb.radius,
        );
        camera.lookAt(0, orb.curTargetY, 0);

        renderer.render(scene, camera);

        // Render-on-demand when reduceMotion has converged to all targets
        const bgSettled =
          Math.abs(currentBg.r - desiredBg.r) +
            Math.abs(currentBg.g - desiredBg.g) +
            Math.abs(currentBg.b - desiredBg.b) <=
          0.001;
        const lightsSettled =
          Math.abs(targetSun - sun.intensity) < 1e-4 &&
          Math.abs(targetHemi - hemi.intensity) < 1e-4;
        const tiersSettled = tierAnim.every((anim, idx) => {
          const targetProgress = idx < curBuilt ? 1 : 0;
          return Math.abs(anim.progress - targetProgress) < 1e-4;
        });
        const orbitSettled =
          !orb.dragging &&
          Math.abs(orb.targetTheta - orb.theta) < 1e-4 &&
          Math.abs(orb.targetPhi - orb.phi) < 1e-4 &&
          Math.abs(orb.targetRadius - orb.radius) < 1e-4 &&
          Math.abs(orb.targetY - orb.curTargetY) < 1e-4;

        if (rm && bgSettled && lightsSettled && tiersSettled && orbitSettled) {
          cancelScheduledFrame();
          return;
        }

        // Yield back to the event loop on software WebGL or slow frames so tab switches,
        // React commits, and SQLite OPFS worker callbacks are never starved.
        const frameMs = performance.now() - frameStart;
        if (isSoftwareRenderer || frameMs > 32) {
          const yieldMs = Math.min(400, Math.max(48, Math.round(frameMs * 1.5)));
          yieldTimerId = setTimeout(() => {
            yieldTimerId = null;
            if (shouldRun() && rafId === 0) {
              rafId = window.requestAnimationFrame(tick);
            }
          }, yieldMs);
        } else {
          rafId = window.requestAnimationFrame(tick);
        }
      };

      const syncLoopState = (immediate = false) => {
        if (!shouldRun()) {
          cancelScheduledFrame();
          return;
        }
        const wasIdle = rafId === 0 && yieldTimerId === null;
        if (immediate) {
          cancelScheduledFrame();
          if (wasIdle) {
            lastFrameTs = performance.now();
          }
          tick();
          return;
        }
        if (yieldTimerId !== null) {
          clearTimeout(yieldTimerId);
          yieldTimerId = null;
        }
        if (rafId === 0) {
          if (wasIdle) {
            lastFrameTs = performance.now();
          }
          rafId = window.requestAnimationFrame(tick);
        }
      };
      wakeLoopRef.current = () => syncLoopState(false);

      const onVisibilityChange = () => {
        const nextTabVisible = typeof document === 'undefined' || !document.hidden;
        if (nextTabVisible === isTabVisible) return;
        isTabVisible = nextTabVisible;
        syncLoopState();
      };
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', onVisibilityChange);
      }

      let intersectionObserver: IntersectionObserver | null = null;
      if (typeof IntersectionObserver !== 'undefined') {
        intersectionObserver = new IntersectionObserver(
          (entries) => {
            const nextVisible = entries.some((entry) => entry.isIntersecting);
            if (nextVisible === isVisibleInViewport) return;
            isVisibleInViewport = nextVisible;
            syncLoopState();
          },
          { threshold: 0.02 },
        );
        intersectionObserver.observe(container);
      }

      cleanupWebGL = () => {
        wakeLoopRef.current = null;
        cancelScheduledFrame();
        if (typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', onVisibilityChange);
        }
        intersectionObserver?.disconnect();
        resizeObserver?.disconnect();
        dom.removeEventListener('pointerdown', onPointerDown);
        dom.removeEventListener('pointermove', onPointerMove);
        dom.removeEventListener('pointerup', onPointerUp);
        dom.removeEventListener('pointercancel', onPointerUp);
        disposeObject3D(skyDome.mesh);
        disposeObject3D(built.root);
        renderer.dispose();
        if (dom.parentNode === container) {
          container.removeChild(dom);
        }
      };

      syncLoopState(true);
    };

    initRafId = window.requestAnimationFrame(() => {
      initRafId = 0;
      if (disposed) return;
      initTimerId = setTimeout(() => {
        initTimerId = null;
        initWebGL();
      }, 0);
    });

    return () => {
      disposed = true;
      wakeLoopRef.current = null;
      if (initRafId !== 0) {
        window.cancelAnimationFrame(initRafId);
        initRafId = 0;
      }
      if (initTimerId !== null) {
        clearTimeout(initTimerId);
        initTimerId = null;
      }
      cleanupWebGL?.();
      cleanupWebGL = null;
    };
  }, [structureId, tonesKey]);

  if (Platform.OS !== 'web' || webglFailed) {
    return (
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={
          accessibilityLabel ?? `3D Diorama Stage, ${builtCount} of 6 tiers built`
        }
        style={{
          width: '100%',
          height,
          alignItems: 'center',
          justifyContent: 'center',
          padding: 20,
        }}
      >
        <Text
          style={{
            fontFamily: SANS_FONT,
            fontWeight: '700',
            fontSize: 13,
            color: isDarkTheme ? '#F5F0E6' : '#1C1A24',
          }}
        >
          3D Diorama Stage ({builtCount}/6 tiers built)
        </Text>
      </View>
    );
  }

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel ?? `3D Diorama Stage, ${builtCount} of 6 tiers built`}
      style={{ width: '100%', height, overflow: 'hidden' }}
    >
      <div
        ref={hostRef}
        style={{
          width: '100%',
          height: '100%',
          userSelect: 'none',
          WebkitUserSelect: 'none',
        }}
      />
    </View>
  );
}

export function Monument3DCanvas(props: Monument3DCanvasProps | LegacyMonument3DCanvasProps) {
  if ('monumentId' in props && props.monumentId !== undefined) {
    return <AlmanacMonument3DCanvas {...props} />;
  }
  return <LegacyStructure3DCanvas {...props} />;
}
