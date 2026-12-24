import * as THREE from 'three';
import type { ExerciseDemoEntry } from '@/reboot/workout/exerciseLibrary';
import { buildMannequin, type Mannequin } from '@/reboot/workout/studio3d/mannequin';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import {
  buildStudioEquipment,
  evaluateExerciseAnimation,
} from '@/reboot/workout/studio3d/animations';
import { createStudioEnvironment } from '@/reboot/workout/studio3d/studioEnv';

/** Where the figure may stand, as pixels kept clear at each edge of the canvas. */
export type FigureInsets = { left: number; top: number; right: number; bottom: number };

/** Camera distance, and how far the picture is shifted so the figure sits inside its insets. */
export type FigureView = { radius: number; x: number; y: number };

const SOFTWARE_WEBGL_RE = /SwiftShader|llvmpipe|Software|Basic Render|Mesa OffScreen/i;
const FIT_CYCLES = [0, 0.2, 0.4, 0.6, 0.8] as const;
const DEFAULT_RADIUS = 3.2;
const DEFAULT_FOCUS_Y = 0.9;

function drawsInSoftware(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return [info ? info.UNMASKED_RENDERER_WEBGL : null, gl.RENDERER].some((name) => {
      const value: unknown = name === null ? null : gl.getParameter(name);
      return typeof value === 'string' && SOFTWARE_WEBGL_RE.test(value);
    });
  } catch {
    return false;
  }
}

function disposeTree(root: THREE.Object3D) {
  root.traverse((child) => {
    const { geometry, material } = child as Partial<THREE.Mesh>;
    geometry?.dispose();
    [material ?? []].flat().forEach((item) => item.dispose());
  });
}

/**
 * The figure, its equipment and the studio lights on a clear background, so an exercise stands
 * directly on a coloured card. Throws when the browser has no WebGL.
 */
export class GymScene {
  readonly renderer: THREE.WebGLRenderer;
  /** Without a graphics card every frame is slow, so shadows and reflections are left out. */
  readonly software: boolean;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(36, 1, 0.1, 45);
  private readonly mannequin: Mannequin = buildMannequin();
  private readonly equipment: ReturnType<typeof buildStudioEquipment>;
  private readonly floor: THREE.Mesh;
  private environment: ReturnType<typeof createStudioEnvironment> | null = null;
  private width = 1;
  private height = 1;

  constructor(dark: boolean, pixelRatio: number) {
    // Kept readable, so a paused figure stays on screen between frames.
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    const { renderer, scene } = this;
    this.software = drawsInSoftware(renderer);
    renderer.setPixelRatio(this.software ? 1 : pixelRatio);
    renderer.setClearColor(0, 0);
    renderer.shadowMap.enabled = !this.software;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    if (!this.software) {
      try {
        this.environment = createStudioEnvironment(renderer, dark);
        scene.environment = this.environment.envMap;
        scene.environmentIntensity = dark ? 0.88 : 1.02;
      } catch {
        // The plain lights below are enough on a card without float textures.
        this.environment = null;
      }
    }

    const light = (color: string, strength: number, x: number, y: number, z: number) => {
      const lamp = new THREE.DirectionalLight(color, strength);
      lamp.position.set(x, y, z);
      scene.add(lamp);
      return lamp;
    };
    scene.add(new THREE.HemisphereLight('#FFF8F0', '#2E3A5E', 0.88));
    const key = light('#FFF1E2', 1.55, 3.4, 6.2, 4.4);
    key.castShadow = !this.software;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, {
      near: 1,
      far: 16,
      left: -2.25,
      right: 2.25,
      top: 2.25,
      bottom: -2.25,
    });
    key.shadow.bias = -0.00035;
    key.shadow.normalBias = 0.014;
    light('#93C2FF', 0.85, -4, 4.1, -3.5);
    light('#FFC094', 0.4, -2.6, 1.8, 3.8);
    light('#EEF4FF', 0.28, 0.4, 7.2, -1.2);

    this.equipment = buildStudioEquipment(dark);
    // The card is the floor: the stone plinth is every part listed before the first machine.
    for (const part of this.equipment.root.children) {
      if (part instanceof THREE.Group) break;
      part.visible = false;
    }
    this.floor = new THREE.Mesh(
      new THREE.CircleGeometry(6, 40),
      new THREE.ShadowMaterial({
        color: dark ? 0x000000 : 0x3a1d12,
        opacity: dark ? 0.34 : 0.2,
      }),
    );
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    scene.add(this.floor, this.equipment.root, this.mannequin.root);
  }

  resize(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /** Puts the figure at a moment of the exercise and returns its animation frame. */
  pose(exercise: ExerciseDemoEntry, seconds: number, cycle?: number, showMuscles = true) {
    const frame = evaluateExerciseAnimation(exercise, seconds, this.equipment, cycle);
    this.mannequin.applyRig(solveRig(frame.pose));
    this.mannequin.setActiveMuscles(
      exercise.primaryMuscles,
      exercise.secondaryMuscles,
      frame.contraction01,
      showMuscles,
    );
    return frame;
  }

  render(exercise: ExerciseDemoEntry, theta: number, phi: number, view: FigureView) {
    this.look(exercise, theta, phi, view.radius);
    this.camera.setViewOffset(this.width, this.height, view.x, view.y, this.width, this.height);
    this.renderer.render(this.scene, this.camera);
  }

  /**
   * Measures the body and equipment through a whole rep, then sizes and places the view so that
   * all of it fits. `closest` limits how far small movements are enlarged.
   */
  fit(
    exercise: ExerciseDemoEntry,
    theta: number,
    phi: number,
    insets: FigureInsets,
    closest: number,
  ): FigureView {
    const { width, height, camera, scene } = this;
    const base = exercise.cameraRadius ?? DEFAULT_RADIUS;
    const boxWidth = Math.max(40, width - insets.left - insets.right);
    const boxHeight = Math.max(40, height - insets.top - insets.bottom);
    const centreX = insets.left + boxWidth / 2;
    const centreY = insets.top + boxHeight / 2;
    const corner = new THREE.Vector3();
    let radius = base * 1.2;
    camera.clearViewOffset();
    for (let pass = 0; ; pass++) {
      let left = Infinity;
      let right = -Infinity;
      let top = Infinity;
      let bottom = -Infinity;
      const visit = (object: THREE.Object3D) => {
        if (!object.visible) return;
        if (object instanceof THREE.Mesh) {
          const geometry = object.geometry as THREE.BufferGeometry;
          if (!geometry.boundingBox) geometry.computeBoundingBox();
          const { min, max } = geometry.boundingBox!;
          for (let i = 0; i < 8; i++) {
            corner
              .set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z)
              .applyMatrix4(object.matrixWorld)
              .project(camera);
            const x = ((corner.x + 1) / 2) * width;
            const y = ((1 - corner.y) / 2) * height;
            left = Math.min(left, x);
            right = Math.max(right, x);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
          }
        }
        object.children.forEach(visit);
      };
      for (const cycle of FIT_CYCLES) {
        this.pose(exercise, 0, cycle);
        this.look(exercise, theta, phi, radius);
        scene.updateMatrixWorld(true);
        camera.updateMatrixWorld(true);
        visit(this.equipment.root);
        visit(this.mannequin.root);
      }
      if (pass === 2) {
        return { radius, x: (left + right) / 2 - centreX, y: (top + bottom) / 2 - centreY };
      }
      const room = Math.min(boxWidth / (right - left), boxHeight / (bottom - top));
      radius = Math.max(base * closest, radius / room);
    }
  }

  dispose() {
    this.environment?.dispose();
    disposeTree(this.floor);
    disposeTree(this.mannequin.root);
    disposeTree(this.equipment.root);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  private look(exercise: ExerciseDemoEntry, theta: number, phi: number, radius: number) {
    const y = exercise.focusY ?? DEFAULT_FOCUS_Y;
    this.camera.position.set(
      radius * Math.sin(phi) * Math.sin(theta),
      y + radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.cos(theta),
    );
    this.camera.lookAt(0, y, 0);
  }
}
