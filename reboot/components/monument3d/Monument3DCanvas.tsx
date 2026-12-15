import React, { useEffect, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import * as THREE from 'three';
import {
  buildStructureScene,
  type BuiltStructureScene,
  type MaterialTone,
} from '@/reboot/components/monument3d/builders';
import { CAMERA_PRESETS, type CameraPresetId } from '@/reboot/components/monument3d/cameraPresets';
import { createGradientDome } from '@/reboot/studio3d/sculptKit';
import type { MonumentSkyPhase, TaskStructureId } from '@/reboot/progression/livingWorlds';
import { SANS_FONT } from '@/reboot/theme';

function disposeObject3D(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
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

export function Monument3DCanvas({
  structureId,
  builtCount,
  skyLanternsCount,
  pieceTones,
  skyPhase,
  isDarkTheme,
  cameraPreset,
  presetTrigger,
  height = 330,
}: {
  structureId: TaskStructureId;
  builtCount: number;
  skyLanternsCount: number;
  pieceTones: MaterialTone[];
  skyPhase: MonumentSkyPhase;
  isDarkTheme: boolean;
  cameraPreset: CameraPresetId;
  presetTrigger: number;
  height?: number;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  // Live reactive refs read inside the 60fps RAF loop without tearing down WebGL on every task toggle!
  const stateRef = useRef({
    builtCount,
    skyLanternsCount,
    skyPhase,
    isDarkTheme,
  });
  useEffect(() => {
    stateRef.current = { builtCount, skyLanternsCount, skyPhase, isDarkTheme };
  }, [builtCount, skyLanternsCount, skyPhase, isDarkTheme]);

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
    autoDrift: true,
  });

  // Update target camera angles when user taps a Camera Preset pill
  useEffect(() => {
    const p = CAMERA_PRESETS[cameraPreset];
    orbitRef.current.targetTheta = p.theta;
    orbitRef.current.targetPhi = p.phi;
    orbitRef.current.targetRadius = p.radius;
    orbitRef.current.targetY = p.targetY;
    orbitRef.current.autoDrift = cameraPreset === 'iso';
  }, [cameraPreset, presetTrigger]);

  // Serialize priority tones so we only rebuild geometry when structure or stone tones actually change
  const tonesKey = pieceTones.slice(0, 6).join(',');

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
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
      const timer = setTimeout(() => setWebglFailed(true), 0);
      return () => clearTimeout(timer);
    }

    const clearFailTimer = setTimeout(() => setWebglFailed(false), 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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

    // Subtle atmospheric sky-gradient dome synced live with skyPhase & theme
    const domeTop = new THREE.Color();
    const domeBottom = new THREE.Color();
    const computeDomeStops = (base: THREE.Color) => {
      domeTop.copy(base).multiplyScalar(0.92).lerp(new THREE.Color(0xcbdcf5), 0.14);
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

    const width = Math.max(200, container.clientWidth || 640);
    const h = Math.max(200, container.clientHeight || height);
    renderer.setSize(width, h, false);

    const camera = new THREE.PerspectiveCamera(36, width / h, 0.2, 85);

    // Stylized Monument Valley / Tiny Glade 3-point lighting rig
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

    // Per-tier spring drop-in progress (0..1)
    const tierAnim = built.tierGroups.map((_, idx) => ({
      progress: idx < stateRef.current.builtCount ? 1 : 0,
    }));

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
    };
    const onPointerUp = (e: PointerEvent) => {
      orbitRef.current.dragging = false;
      dom.style.cursor = 'grab';
      try {
        dom.releasePointerCapture(e.pointerId);
      } catch {}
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
        const ch = Math.max(200, container.clientHeight || height);
        camera.aspect = w / ch;
        camera.updateProjectionMatrix();
        renderer.setSize(w, ch, false);
      });
      resizeObserver.observe(container);
    }

    const clock = new THREE.Clock();
    let rafId = 0;
    let disposed = false;
    let isVisibleInViewport = true;
    let isTabVisible = typeof document === 'undefined' || !document.hidden;

    const shouldRun = () => !disposed && isVisibleInViewport && isTabVisible;

    const tick = () => {
      if (!shouldRun()) {
        rafId = 0;
        return;
      }
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;
      const {
        builtCount: curBuilt,
        skyLanternsCount: curLanterns,
        skyPhase: sp,
        isDarkTheme: dark,
      } = stateRef.current;

      // Smooth atmospheric background, sky-dome gradient & sun tint interpolation
      desiredBg.setHex(resolveBgHex());
      const bgDelta =
        Math.abs(currentBg.r - desiredBg.r) +
        Math.abs(currentBg.g - desiredBg.g) +
        Math.abs(currentBg.b - desiredBg.b);
      if (bgDelta > 0.001) {
        currentBg.lerp(desiredBg, Math.min(1, dt * 3.5));
        computeDomeStops(currentBg);
        skyDome.setColors(domeTop, currentBg, domeBottom);
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.copy(currentBg);
        }
      }
      const isNightFeel = dark || sp === 'twilight';
      sun.intensity += ((isNightFeel ? 0.95 : 1.55) - sun.intensity) * Math.min(1, dt * 3.5);
      hemi.intensity += ((isNightFeel ? 0.55 : 0.85) - hemi.intensity) * Math.min(1, dt * 3.5);

      // Gentle alive floating motion on the entire diorama island
      built.root.position.y = Math.sin(elapsed * 0.95) * 0.07;

      // Blueprint ghost shows when structure is still incomplete
      built.blueprintGroup.visible = curBuilt === 0;
      if (built.blueprintGroup.visible) {
        built.blueprintGroup.rotation.y = Math.sin(elapsed * 0.4) * 0.04;
      }

      // Update 6 progressive architectural tiers with crisp spring-drop entrance
      built.tierGroups.forEach((group, idx) => {
        const active = idx < curBuilt;
        const anim = tierAnim[idx];
        if (active) {
          group.visible = true;
          anim.progress = Math.min(1, anim.progress + dt * 2.8);
          const p = anim.progress;
          // Elastic ease-out drop from above
          const inv = 1 - p;
          const overshoot = Math.sin(p * Math.PI) * 0.12 * inv;
          group.position.y = inv * inv * 2.2 - overshoot;
          const sc = 0.72 + 0.28 * p + overshoot * 0.35;
          group.scale.setScalar(sc);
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

      // Milestone threshold effects:
      // >=3 tasks -> Volumetric Light Rays / Glow
      built.raysGroup.visible = curBuilt >= 3;
      // >=6 tasks -> Full Atmospheric Crown (Clouds, Gulls, Motes, Islets)
      built.crownGroup.visible = curBuilt >= 6;

      // Floating Sky Lanterns for tasks #7+
      built.lanternMeshes.forEach((lantern, idx) => {
        const active = idx < curLanterns;
        lantern.visible = active;
        if (active) {
          const d = lantern.userData as { r: number; y: number; a: number; idx: number };
          const ang = d.a + elapsed * 0.22;
          lantern.position.set(
            Math.cos(ang) * d.r,
            d.y + Math.sin(elapsed * 1.5 + d.idx) * 0.22,
            Math.sin(ang) * d.r,
          );
          lantern.rotation.y = elapsed * 1.2 + d.idx;
        }
      });

      // Per-structure kinetic animations (windmill sails, lighthouse beam, armillary rings, petals, waterfall, bell)
      built.animate(elapsed, curBuilt);

      // Smooth damped orbital camera
      const orb = orbitRef.current;
      if (orb.autoDrift && !orb.dragging) {
        orb.targetTheta += dt * 0.14;
      }
      const damp = Math.min(1, dt * 6.5);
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
    };

    const syncLoopState = () => {
      if (shouldRun()) {
        if (rafId === 0) {
          clock.getDelta();
          tick();
        }
      } else if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onVisibilityChange = () => {
      isTabVisible = typeof document === 'undefined' || !document.hidden;
      syncLoopState();
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }

    let intersectionObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          isVisibleInViewport = entries.some((entry) => entry.isIntersecting);
          syncLoopState();
        },
        { threshold: 0.02 },
      );
      intersectionObserver.observe(container);
    }

    syncLoopState();

    return () => {
      clearTimeout(clearFailTimer);
      disposed = true;
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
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
  }, [structureId, tonesKey, height]);

  if (Platform.OS !== 'web' || webglFailed) {
    return (
      <View
        style={{
          width: '100%',
          height,
          alignItems: 'center',
          justifyContent: 'center',
          padding: 20,
        }}
      >
        <Text style={{ fontFamily: SANS_FONT, fontWeight: '700', fontSize: 13, opacity: 0.7 }}>
          3D Diorama Stage ({builtCount}/6 tiers built)
        </Text>
      </View>
    );
  }

  return (
    <View style={{ width: '100%', height, overflow: 'hidden' }}>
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
