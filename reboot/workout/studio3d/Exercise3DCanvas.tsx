import React, { useEffect, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import * as THREE from 'three';
import type { ExerciseDemoEntry } from '@/reboot/workout/exerciseLibrary';
import { buildFormaRig } from '@/reboot/workout/studio3d/mannequin';
import {
  buildStudioEquipment,
  evaluateExerciseAnimation,
} from '@/reboot/workout/studio3d/animations';
import {
  EXERCISE_CAMERA_ANGLES,
  type ExerciseAngleId,
} from '@/reboot/workout/studio3d/cameraAngles';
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

export function Exercise3DCanvas({
  exercise,
  angleId,
  angleTrigger,
  playing,
  speed,
  isDarkTheme,
  height = 310,
  onPhaseChange,
  onFallbackChange,
}: {
  exercise: ExerciseDemoEntry;
  angleId: ExerciseAngleId;
  angleTrigger: number;
  playing: boolean;
  speed: 0.5 | 1;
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
    isDarkTheme,
    onPhaseChange,
    dirty: true,
  });
  const wakeLoopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    liveRef.current = {
      exercise,
      playing,
      speed,
      isDarkTheme,
      onPhaseChange,
      dirty: true,
    };
    wakeLoopRef.current?.();
  }, [exercise, playing, speed, isDarkTheme, onPhaseChange]);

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
    radius: baseRadius * preset.radiusMul,
    targetRadius: baseRadius * preset.radiusMul,
    targetY: baseFocusY,
    curTargetY: baseFocusY,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  // Update smooth camera targets when angle pill or selected exercise changes
  useEffect(() => {
    const p = EXERCISE_CAMERA_ANGLES[angleId];
    const r = (exercise.cameraRadius ?? 3.2) * p.radiusMul;
    const fy = exercise.focusY ?? 0.9;
    const resolvedTheta =
      angleId === 'side' && exercise.sideTheta !== undefined
        ? exercise.sideTheta
        : angleId === 'front' && exercise.frontTheta !== undefined
          ? exercise.frontTheta
          : p.theta;
    orbitRef.current.targetTheta = resolvedTheta;
    orbitRef.current.targetPhi = p.phi;
    orbitRef.current.targetRadius = r;
    orbitRef.current.targetY = fy;
    liveRef.current.dirty = true;
    wakeLoopRef.current?.();
  }, [
    angleId,
    angleTrigger,
    exercise.id,
    exercise.cameraRadius,
    exercise.focusY,
    exercise.sideTheta,
    exercise.frontTheta,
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
      });
    } catch {
      const failTimer = setTimeout(() => {
        setWebglFailed(true);
        onFallbackChangeRef.current?.(true);
      }, 0);
      return () => clearTimeout(failTimer);
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(dpr);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.cursor = 'grab';
    canvas.style.touchAction = 'pan-y';
    container.innerHTML = '';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const bgHex = isDarkTheme ? '#121628' : '#1A1F34';
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 8.2, 18.0);

    // Subtle atmospheric studio cyclorama gradient backdrop
    const dome = createGradientDome(
      isDarkTheme ? '#0E1222' : '#14192C',
      isDarkTheme ? '#1D2440' : '#262E4B',
      isDarkTheme ? '#0A0D18' : '#121628',
      28,
    );
    scene.add(dome.mesh);

    const camera = new THREE.PerspectiveCamera(36, 1.8, 0.1, 45);

    // Calibrated 4-Light Realistic Athletic Studio Lighting (Softbox Key + Cool Rim + Warm Bounce + Overhead)
    const hemi = new THREE.HemisphereLight('#FFF8F0', '#2E3A5E', 0.92);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF1E2', 1.6);
    keyLight.position.set(3.4, 6.2, 4.4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    const sc = 2.15;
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

    const warmFill = new THREE.DirectionalLight('#FFC094', 0.42);
    warmFill.position.set(-2.6, 1.8, 3.8);
    scene.add(warmFill);

    const overheadFill = new THREE.DirectionalLight('#EEF4FF', 0.28);
    overheadFill.position.set(0.4, 7.2, -1.2);
    scene.add(overheadFill);

    // Build Low-Poly Mannequin + Studio Equipment
    const rig = buildFormaRig(isDarkTheme);
    const equipment = buildStudioEquipment(isDarkTheme);
    scene.add(equipment.root);
    scene.add(rig.root);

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
      ro = new ResizeObserver(resize);
      ro.observe(container);
    }

    // Pointer Drag-to-Orbit 360°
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
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!orbitRef.current.dragging) return;
      const dx = e.clientX - orbitRef.current.lastX;
      const dy = e.clientY - orbitRef.current.lastY;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
      orbitRef.current.targetTheta -= dx * 0.011;
      orbitRef.current.targetPhi = Math.max(
        0.55,
        Math.min(1.52, orbitRef.current.targetPhi - dy * 0.006),
      );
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

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    let rafId = 0;
    let lastTs = performance.now();
    let animElapsed = 0;
    let lastReportedPhase = -1;
    let isInViewport = true;
    let isDocVisible = typeof document === 'undefined' ? true : !document.hidden;

    const tick = (now: number) => {
      if (!isInViewport || !isDocVisible) {
        rafId = 0;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const {
        exercise: curEx,
        playing: isPlaying,
        speed: spd,
        onPhaseChange: reportPhase,
      } = liveRef.current;

      if (isPlaying) {
        animElapsed += dt * spd;
      }

      // Evaluate biomechanical pose & equipment transforms
      const frame = evaluateExerciseAnimation(curEx.animId, animElapsed, equipment);
      rig.updatePose(frame.pose);
      rig.setActiveMuscles(curEx.primaryMuscles, curEx.secondaryMuscles, frame.contraction01);

      if (frame.phaseIndex !== lastReportedPhase) {
        lastReportedPhase = frame.phaseIndex;
        reportPhase?.(frame.phaseIndex);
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

      // Stop scheduling RAF when paused and camera has settled to eliminate idle GPU burn (S13).
      const orbitSettled =
        !o.dragging &&
        Math.abs(o.targetTheta - o.theta) < 1e-4 &&
        Math.abs(o.targetPhi - o.phi) < 1e-4 &&
        Math.abs(o.targetRadius - o.radius) < 1e-4 &&
        Math.abs(o.targetY - o.curTargetY) < 1e-4;

      if (!isPlaying && orbitSettled && !liveRef.current.dirty) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    const ensureLoopRunning = () => {
      if (isInViewport && isDocVisible && rafId === 0) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };
    wakeLoopRef.current = ensureLoopRunning;

    const wakeOnPointer = () => {
      liveRef.current.dirty = true;
      ensureLoopRunning();
    };
    canvas.addEventListener('pointerdown', wakeOnPointer);
    canvas.addEventListener('pointermove', wakeOnPointer);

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

    rafId = requestAnimationFrame(tick);

    return () => {
      wakeLoopRef.current = null;
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      io?.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      canvas.removeEventListener('pointerdown', wakeOnPointer);
      canvas.removeEventListener('pointermove', wakeOnPointer);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      disposeObject3D(dome.mesh);
      disposeObject3D(rig.root);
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
    <View style={{ width: '100%', height, overflow: 'hidden', backgroundColor: '#1A1F34' }}>
      <div
        ref={hostRef}
        style={{ width: '100%', height: '100%', position: 'relative' }}
        aria-label={`3D animated form demonstration of ${exercise.name}`}
      />
    </View>
  );
}
