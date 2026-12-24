import React, { useEffect, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import * as THREE from 'three';
import type { ExerciseDemoEntry } from '@/reboot/workout/exerciseLibrary';
import { buildMannequin } from '@/reboot/workout/studio3d/mannequin';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import {
  buildStudioEquipment,
  evaluateExerciseAnimation,
} from '@/reboot/workout/studio3d/animations';
import {
  EXERCISE_CAMERA_ANGLES,
  type ExerciseAngleId,
} from '@/reboot/workout/studio3d/cameraAngles';
import { createStudioEnvironment } from '@/reboot/workout/studio3d/studioEnv';
import { createGradientDome } from '@/reboot/studio3d/sculptKit';
import { SANS_FONT } from '@/reboot/theme';

function disposeObject3D(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if (
      child instanceof THREE.Mesh ||
      child instanceof THREE.Line ||
      child instanceof THREE.LineSegments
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

const SOFTWARE_WEBGL_RENDERER_RE = /SwiftShader|llvmpipe|Software|Basic Render|Mesa OffScreen/i;

function isSoftwareWebGLRenderer(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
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

export type DemoPlaybackSpeed = 0.5 | 1 | 1.5;

export function Exercise3DCanvas({
  exercise,
  angleId,
  angleTrigger,
  playing,
  speed,
  showMuscles = true,
  scrubCycle01 = null,
  zoomMultiplier = 1,
  isDarkTheme,
  height = 310,
  onPhaseChange,
  onFallbackChange,
}: {
  exercise: ExerciseDemoEntry;
  angleId: ExerciseAngleId;
  angleTrigger: number;
  playing: boolean;
  speed: DemoPlaybackSpeed;
  showMuscles?: boolean;
  scrubCycle01?: number | null;
  zoomMultiplier?: number;
  isDarkTheme: boolean;
  height?: number;
  onPhaseChange?: (phaseIndex: 0 | 1 | 2 | 3) => void;
  onFallbackChange?: (isFallback: boolean) => void;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const liveRef = useRef({
    exercise,
    playing,
    speed,
    showMuscles,
    scrubCycle01,
    isDarkTheme,
    dirty: true,
    resetAnim: false,
  });
  const wakeLoopRef = useRef<((forceImmediate?: boolean) => void) | null>(null);
  const lastExerciseIdRef = useRef(exercise.id);

  const onPhaseChangeRef = useRef(onPhaseChange);
  useEffect(() => {
    onPhaseChangeRef.current = onPhaseChange;
  }, [onPhaseChange]);

  useEffect(() => {
    const prev = liveRef.current;
    const exerciseChanged = lastExerciseIdRef.current !== exercise.id;
    lastExerciseIdRef.current = exercise.id;
    const visualChanged =
      exerciseChanged ||
      prev.showMuscles !== showMuscles ||
      prev.scrubCycle01 !== scrubCycle01 ||
      prev.isDarkTheme !== isDarkTheme;
    const playbackChanged = prev.playing !== playing || prev.speed !== speed;

    liveRef.current = {
      exercise,
      playing,
      speed,
      showMuscles,
      scrubCycle01,
      isDarkTheme,
      dirty: prev.dirty || visualChanged,
      resetAnim: prev.resetAnim || exerciseChanged,
    };

    if (visualChanged || playbackChanged) {
      wakeLoopRef.current?.(visualChanged || playing);
    }
  }, [exercise, playing, speed, showMuscles, scrubCycle01, isDarkTheme]);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      onFallbackChange?.(true);
    }
  }, [onFallbackChange]);

  const baseRadius = exercise.cameraRadius ?? 3.2;
  const baseFocusY = exercise.focusY ?? 0.9;
  const preset = EXERCISE_CAMERA_ANGLES[angleId];

  const orbitRef = useRef({
    theta: preset.theta,
    targetTheta: preset.theta,
    phi: preset.phi,
    targetPhi: preset.phi,
    radius: baseRadius * preset.radiusMul * zoomMultiplier,
    targetRadius: baseRadius * preset.radiusMul * zoomMultiplier,
    targetY: baseFocusY,
    curTargetY: baseFocusY,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  // Update smooth camera targets when angle pill, zoom, or selected exercise changes
  useEffect(() => {
    const p = EXERCISE_CAMERA_ANGLES[angleId];
    const r = (exercise.cameraRadius ?? 3.2) * p.radiusMul * zoomMultiplier;
    const fy = exercise.focusY ?? 0.9;
    const thetaOverride = {
      three_quarter: exercise.threeQuarterTheta,
      side: exercise.sideTheta,
      front: exercise.frontTheta,
      rear: exercise.rearTheta,
    }[angleId];
    orbitRef.current.targetTheta = thetaOverride ?? p.theta;
    orbitRef.current.targetPhi = p.phi;
    orbitRef.current.targetRadius = r;
    orbitRef.current.targetY = fy;
    liveRef.current.dirty = true;
    wakeLoopRef.current?.(true);
  }, [
    angleId,
    angleTrigger,
    zoomMultiplier,
    exercise.id,
    exercise.cameraRadius,
    exercise.focusY,
    exercise.threeQuarterTheta,
    exercise.sideTheta,
    exercise.frontTheta,
    exercise.rearTheta,
  ]);

  const onFallbackChangeRef = useRef(onFallbackChange);
  useEffect(() => {
    onFallbackChangeRef.current = onFallbackChange;
  }, [onFallbackChange]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const container = hostRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
        // Keep the last rendered frame readable across yielded software-WebGL frames and paused states.
        preserveDrawingBuffer: true,
      });
    } catch {
      const failTimer = setTimeout(() => {
        setWebglFailed(true);
        onFallbackChangeRef.current?.(true);
      }, 0);
      return () => clearTimeout(failTimer);
    }

    const isSoftwareRenderer = isSoftwareWebGLRenderer(renderer);
    const dpr = isSoftwareRenderer ? 1 : Math.min(window.devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(dpr);
    renderer.shadowMap.enabled = !isSoftwareRenderer;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.cursor = 'grab';
    canvas.style.touchAction = 'pan-y';
    container.innerHTML = '';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const bgHex = isDarkTheme ? '#111527' : '#181E33';
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 8.6, 18.5);

    // Procedural Softbox Studio PMREM Environment for crisp chrome/steel/muscle speculars.
    // Skip on software WebGL (e.g. SwiftShader/llvmpipe) to avoid expensive offscreen PMREM bakes.
    let studioEnv: ReturnType<typeof createStudioEnvironment> | null = null;
    if (!isSoftwareRenderer) {
      try {
        studioEnv = createStudioEnvironment(renderer, isDarkTheme);
        scene.environment = studioEnv.envMap;
        scene.environmentIntensity = isDarkTheme ? 0.88 : 1.02;
      } catch {
        // Fallback gracefully if headless WebGL lacks float render target extensions
        studioEnv = null;
      }
    }

    // Subtle atmospheric studio cyclorama gradient backdrop
    const dome = createGradientDome(
      isDarkTheme ? '#0D1121' : '#14192C',
      isDarkTheme ? '#1D2442' : '#27304F',
      isDarkTheme ? '#0A0D18' : '#111629',
      28,
    );
    scene.add(dome.mesh);

    const camera = new THREE.PerspectiveCamera(36, 1.8, 0.1, 45);

    // Calibrated 4-Light Realistic Athletic Studio Lighting (Softbox Key + Cool Rim + Warm Bounce + Overhead)
    const hemi = new THREE.HemisphereLight('#FFF8F0', '#2E3A5E', 0.88);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF1E2', 1.55);
    keyLight.position.set(3.4, 6.2, 4.4);
    keyLight.castShadow = !isSoftwareRenderer;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    const sc = 2.25;
    keyLight.shadow.camera.left = -sc;
    keyLight.shadow.camera.right = sc;
    keyLight.shadow.camera.top = sc;
    keyLight.shadow.camera.bottom = -sc;
    keyLight.shadow.bias = -0.00035;
    keyLight.shadow.normalBias = 0.014;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#93C2FF', 0.85);
    rimLight.position.set(-4.0, 4.1, -3.5);
    scene.add(rimLight);

    const warmFill = new THREE.DirectionalLight('#FFC094', 0.4);
    warmFill.position.set(-2.6, 1.8, 3.8);
    scene.add(warmFill);

    const overheadFill = new THREE.DirectionalLight('#EEF4FF', 0.28);
    overheadFill.position.set(0.4, 7.2, -1.2);
    scene.add(overheadFill);

    const mannequin = buildMannequin();
    const equipment = buildStudioEquipment(isDarkTheme);
    scene.add(equipment.root);
    scene.add(mannequin.root);

    const resize = () => {
      const w = Math.max(220, container.clientWidth);
      const h = Math.max(200, container.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        resize();
        liveRef.current.dirty = true;
        wakeLoopRef.current?.(false);
      });
      ro.observe(container);
    }

    // Pointer Drag-to-Orbit 360° + Ctrl/Pinch Wheel Zoom
    const onPointerDown = (e: PointerEvent) => {
      orbitRef.current.dragging = true;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
      canvas.style.cursor = 'grabbing';
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore synthetic events
      }
      liveRef.current.dirty = true;
      wakeLoopRef.current?.(true);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!orbitRef.current.dragging) return;
      const dx = e.clientX - orbitRef.current.lastX;
      const dy = e.clientY - orbitRef.current.lastY;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
      orbitRef.current.targetTheta -= dx * 0.011;
      orbitRef.current.targetPhi = Math.max(
        0.5,
        Math.min(1.52, orbitRef.current.targetPhi - dy * 0.006),
      );
      liveRef.current.dirty = true;
      wakeLoopRef.current?.(false);
    };
    const onPointerUp = (e: PointerEvent) => {
      orbitRef.current.dragging = false;
      canvas.style.cursor = 'grab';
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const baseR = liveRef.current.exercise.cameraRadius ?? 3.2;
      const next = orbitRef.current.targetRadius + Math.sign(e.deltaY) * 0.22;
      orbitRef.current.targetRadius = Math.max(baseR * 0.65, Math.min(baseR * 1.55, next));
      liveRef.current.dirty = true;
      wakeLoopRef.current?.(true);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    let rafId = 0;
    let yieldTimerId: ReturnType<typeof setTimeout> | null = null;
    let isDisposed = false;
    let lastTs = performance.now();
    let animElapsed = 0;
    let lastReportedPhase = -1;
    let isInViewport = true;
    let isDocVisible = typeof document === 'undefined' ? true : !document.hidden;

    const cancelScheduledFrame = () => {
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (yieldTimerId !== null) {
        clearTimeout(yieldTimerId);
        yieldTimerId = null;
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      if (isDisposed || !isInViewport || !isDocVisible) {
        cancelScheduledFrame();
        return;
      }
      const frameStart = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const {
        exercise: curEx,
        playing: isPlaying,
        speed: spd,
        showMuscles: musclesVisible,
        scrubCycle01: scrub,
      } = liveRef.current;

      if (liveRef.current.resetAnim) {
        animElapsed = 0;
        lastReportedPhase = -1;
        liveRef.current.resetAnim = false;
      }

      if (isPlaying && scrub === null) {
        animElapsed += dt * spd;
      }

      const frame = evaluateExerciseAnimation(curEx, animElapsed, equipment, scrub ?? undefined);
      mannequin.applyRig(solveRig(frame.pose));
      mannequin.setActiveMuscles(
        curEx.primaryMuscles,
        curEx.secondaryMuscles,
        frame.contraction01,
        musclesVisible,
      );

      if (frame.phaseIndex !== lastReportedPhase) {
        lastReportedPhase = frame.phaseIndex;
        onPhaseChangeRef.current?.(frame.phaseIndex);
      }

      // Smooth damped camera orbit
      const o = orbitRef.current;
      const damp = 1 - Math.exp(-8.5 * dt);
      o.theta += (o.targetTheta - o.theta) * damp;
      o.phi += (o.targetPhi - o.phi) * damp;
      o.radius += (o.targetRadius - o.radius) * damp;
      o.curTargetY += (o.targetY - o.curTargetY) * damp;

      camera.position.set(
        o.radius * Math.sin(o.phi) * Math.sin(o.theta),
        o.curTargetY + o.radius * Math.cos(o.phi),
        o.radius * Math.sin(o.phi) * Math.cos(o.theta),
      );
      camera.lookAt(0, o.curTargetY, 0);

      renderer.render(scene, camera);
      liveRef.current.dirty = false;

      // Stop scheduling RAF when paused/scrubbed and camera has settled to eliminate idle GPU burn.
      const orbitSettled =
        !o.dragging &&
        Math.abs(o.targetTheta - o.theta) < 1e-4 &&
        Math.abs(o.targetPhi - o.phi) < 1e-4 &&
        Math.abs(o.targetRadius - o.radius) < 1e-4 &&
        Math.abs(o.targetY - o.curTargetY) < 1e-4;

      if ((!isPlaying || scrub !== null) && orbitSettled && !liveRef.current.dirty) {
        cancelScheduledFrame();
        return;
      }

      // Yield back to the event loop on software WebGL or slow frames so user input,
      // React commits, and SQLite OPFS worker callbacks are never starved.
      const frameMs = performance.now() - frameStart;
      if (isSoftwareRenderer || frameMs > 32) {
        const yieldMs = Math.min(400, Math.max(32, Math.round(frameMs * 1.5)));
        yieldTimerId = setTimeout(() => {
          yieldTimerId = null;
          if (!isDisposed && isInViewport && isDocVisible && rafId === 0) {
            rafId = requestAnimationFrame(tick);
          }
        }, yieldMs);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    const ensureLoopRunning = (forceImmediate = false) => {
      if (isDisposed || !isInViewport || !isDocVisible) {
        cancelScheduledFrame();
        return;
      }
      if (!liveRef.current.playing && !liveRef.current.dirty && !orbitRef.current.dragging) {
        cancelScheduledFrame();
        return;
      }
      if (forceImmediate && yieldTimerId !== null) {
        clearTimeout(yieldTimerId);
        yieldTimerId = null;
      }
      if (rafId === 0 && yieldTimerId === null) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };
    wakeLoopRef.current = ensureLoopRunning;

    const onVisibilityChange = () => {
      isDocVisible = !document.hidden;
      ensureLoopRunning();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          isInViewport = entries.some((entry) => entry.isIntersecting);
          ensureLoopRunning();
        },
        { threshold: 0.02 },
      );
      io.observe(container);
    }

    ensureLoopRunning();

    return () => {
      isDisposed = true;
      wakeLoopRef.current = null;
      cancelScheduledFrame();
      ro?.disconnect();
      io?.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      studioEnv?.dispose();
      disposeObject3D(dome.mesh);
      disposeObject3D(mannequin.root);
      disposeObject3D(equipment.root);
      renderer.dispose();
    };
  }, [isDarkTheme]);

  if (Platform.OS !== 'web' || webglFailed) {
    return (
      <View
        style={{
          width: '100%',
          height,
          backgroundColor: '#1A1F34',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 20,
          gap: 6,
        }}
      >
        <Text style={{ fontFamily: SANS_FONT, fontWeight: '800', fontSize: 15, color: '#FFFFFF' }}>
          {exercise.name}
        </Text>
        <Text
          style={{
            fontFamily: SANS_FONT,
            fontSize: 12,
            color: 'rgba(255,255,255,0.72)',
            textAlign: 'center',
          }}
        >
          Interactive 3D form animation renders on WebGL displays — follow the coaching cues below.
        </Text>
      </View>
    );
  }

  return (
    <View style={{ width: '100%', height, overflow: 'hidden', backgroundColor: '#181E33' }}>
      <div
        ref={hostRef}
        style={{ width: '100%', height: '100%', position: 'relative' }}
        aria-label={`3D animated form demonstration of ${exercise.name}`}
      />
    </View>
  );
}
