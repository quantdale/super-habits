import * as THREE from 'three';
import {
  buildMonumentScene,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/builders';
import type { MonumentId } from '@/reboot/progression/almanacCatalog';
import { MAX_EMBELLISHMENT_TIERS, MAX_STRUCTURAL_STAGES } from '@/reboot/progression/almanacEngine';

/** Where the building rests, and where a turn settles back to. */
const REST = { theta: 0.62, phi: 1.12, radius: 16.6, y: 2.35 };
const FIELD_OF_VIEW = 36;
const STILL_TIME = 1.6;
const STILL_SIZE = 300;
/** Beams and glows are drawn for a dark sky; on a pale card they need to be fainter. */
const DAYLIGHT_GLOW = 0.3;
const RADIANS_PER_PIXEL = 0.0125;

export type MonumentLook = { background: string; dark: boolean };

type LitMaterial = THREE.Material & { emissive?: THREE.Color; emissiveIntensity?: number };

function eachMaterial(root: THREE.Object3D, visit: (material: LitMaterial) => void) {
  root.traverse((object) => {
    const { material } = object as THREE.Mesh;
    if (Array.isArray(material)) material.forEach((item) => visit(item));
    else if (material) visit(material);
  });
}

/** One monument in the card's own colour, with the lights of the full 3D view. */
class MonumentStage {
  readonly renderer: THREE.WebGLRenderer;
  readonly built: BuiltMonumentScene;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.2, 85);
  private readonly sun: THREE.DirectionalLight;
  private readonly hemi: THREE.HemisphereLight;
  private readonly glows = new Map<LitMaterial, number>();
  private dark = false;

  constructor(monumentId: MonumentId, pixelRatio: number) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.built = buildMonumentScene(monumentId);
    this.scene.add(this.built.root);
    const { atmosphere } = this.built;
    this.hemi = new THREE.HemisphereLight(atmosphere.hemiSky, atmosphere.hemiGround, 0.96);
    this.sun = new THREE.DirectionalLight(atmosphere.sunColor, 1.78);
    this.sun.position.set(7.5, 13.5, 8.5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, {
      near: 1,
      far: 32,
      left: -5.6,
      right: 5.6,
      top: 5.6,
      bottom: -5.6,
    });
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.022;
    const rim = new THREE.DirectionalLight(0xc2dcff, 0.44);
    rim.position.set(-8, 5.5, -7);
    const fill = new THREE.DirectionalLight(0xffe0c2, 0.22);
    fill.position.set(-5, 2.5, 7);
    this.scene.add(this.hemi, this.sun, rim, fill);
    eachMaterial(this.built.root, (material) => {
      if (material.blending === THREE.AdditiveBlending) this.glows.set(material, material.opacity);
    });
  }

  resize(width: number, height: number, shiftX: number, shiftY: number) {
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.setViewOffset(width, height, -shiftX, shiftY, width, height);
    this.camera.updateProjectionMatrix();
  }

  look({ background, dark }: MonumentLook) {
    this.dark = dark;
    this.renderer.setClearColor(new THREE.Color(background), 1);
    this.sun.intensity = dark ? 0.94 : 1.78;
    this.hemi.intensity = dark ? 0.56 : 0.96;
  }

  /** Shows `level` finished parts at rest: the structure first, then its extras. */
  settle(level: number) {
    this.built.stageGroups.forEach((group, index) => {
      group.visible = index < level;
      group.position.y = 0;
      group.scale.setScalar(1);
    });
    this.built.embellishmentGroups.forEach((group, index) => {
      group.visible = level - MAX_STRUCTURAL_STAGES > index;
      group.scale.setScalar(1);
    });
    this.built.blueprintGroup.visible = level === 0;
  }

  animate(time: number, level: number) {
    this.glows.forEach((opacity, material) => {
      material.opacity = opacity;
    });
    this.built.animate(
      time,
      Math.min(MAX_STRUCTURAL_STAGES, level),
      Math.max(0, level - MAX_STRUCTURAL_STAGES),
    );
    this.glows.forEach((_, material) => {
      this.glows.set(material, material.opacity);
      if (!this.dark) material.opacity *= DAYLIGHT_GLOW;
    });
  }

  render(theta: number, phi: number) {
    this.camera.position.set(
      Math.sin(phi) * Math.sin(theta) * REST.radius,
      Math.cos(phi) * REST.radius + REST.y,
      Math.sin(phi) * Math.cos(theta) * REST.radius,
    );
    this.camera.lookAt(0, REST.y, 0);
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.built.root.traverse((object) => (object as THREE.Mesh).geometry?.dispose());
    eachMaterial(this.built.root, (material) => material.dispose());
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

const stills = new Map<string, string>();

const stillKey = (monumentId: MonumentId, level: number, look: MonumentLook) =>
  `${monumentId}|${level}|${look.background}|${look.dark}`;

export function cachedMonumentStill(monumentId: MonumentId, level: number, look: MonumentLook) {
  return stills.get(stillKey(monumentId, level, look)) ?? null;
}

/** A picture of the same model for the small cards. Throws when WebGL is not available. */
export function renderMonumentStill(
  monumentId: MonumentId,
  level: number,
  look: MonumentLook,
): string {
  const key = stillKey(monumentId, level, look);
  const known = stills.get(key);
  if (known) return known;
  const stage = new MonumentStage(monumentId, Math.min(2, window.devicePixelRatio || 1));
  try {
    stage.resize(STILL_SIZE, STILL_SIZE, 0, 0);
    stage.look(look);
    stage.settle(level);
    stage.animate(STILL_TIME, level);
    stage.render(REST.theta, REST.phi);
    const picture = stage.renderer.domElement.toDataURL('image/png');
    stills.set(key, picture);
    return picture;
  } finally {
    stage.dispose();
  }
}

type Part = { progress: number; delay: number };

/**
 * The building a person can turn, flick and tap. It draws only while something moves, so a card
 * that nobody touches costs nothing.
 */
export class LiveMonumentView {
  readonly canvas: HTMLCanvasElement;
  onTurn: () => void = () => {};
  private readonly stage: MonumentStage;
  private readonly parts: Part[];
  private readonly lit: { material: LitMaterial; intensity: number }[] = [];
  private theta: number;
  private phi = REST.phi;
  private targetPhi = REST.phi;
  private velocity = 0;
  private arriving: boolean;
  private dragging = false;
  private visible = false;
  private frame = 0;
  private lastFrame = 0;
  private clock = 0;
  private awakeUntil = 0;
  private tapClock = -1;
  private size = { width: 0, height: 0 };

  constructor(
    monumentId: MonumentId,
    private level: number,
    look: MonumentLook,
    private calm: boolean,
  ) {
    this.stage = new MonumentStage(
      monumentId,
      Math.min(2, Math.max(1.5, window.devicePixelRatio || 1)),
    );
    this.stage.look(look);
    this.stage.settle(level);
    this.arriving = !calm;
    this.theta = REST.theta - (calm ? 0 : 0.9);
    this.parts = this.groups().map((_, index) => ({ progress: index < level ? 1 : 0, delay: 0 }));
    const seen = new Set<LitMaterial>();
    eachMaterial(this.stage.built.root, (material) => {
      const intensity = material.emissiveIntensity ?? 0;
      if (seen.has(material) || intensity <= 0 || !material.emissive?.getHex()) return;
      seen.add(material);
      this.lit.push({ material, intensity });
    });
    this.canvas = this.stage.renderer.domElement;
    this.listen();
  }

  setLevel(level: number) {
    if (level === this.level) return;
    this.level = level;
    this.wake(1.4);
  }

  setLook(look: MonumentLook) {
    this.stage.look(look);
    this.wake();
  }

  setCalm(calm: boolean) {
    this.calm = calm;
    this.wake();
  }

  resize(width: number, height: number, shiftX: number, shiftY: number) {
    if (width < 1 || height < 1) return;
    this.size = { width, height };
    this.stage.resize(width, height, shiftX, shiftY);
    this.wake();
  }

  setVisible(visible: boolean) {
    this.visible = visible;
    if (visible) {
      this.lastFrame = 0;
      this.wake();
    } else {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
  }

  dispose() {
    this.setVisible(false);
    this.stage.dispose();
    this.canvas.remove();
  }

  private groups() {
    return [...this.stage.built.stageGroups, ...this.stage.built.embellishmentGroups];
  }

  private wake(seconds = 0.6) {
    this.awakeUntil = Math.max(this.awakeUntil, performance.now() + seconds * 1000);
    if (!this.frame && this.visible) this.frame = requestAnimationFrame(this.tick);
  }

  private tap() {
    this.tapClock = 0;
    this.wake();
  }

  private listen() {
    const { canvas } = this;
    let x = 0;
    let y = 0;
    let time = 0;
    let moved = 0;
    canvas.addEventListener('pointerdown', (event) => {
      this.dragging = true;
      this.arriving = false;
      this.velocity = 0;
      x = event.clientX;
      y = event.clientY;
      time = event.timeStamp;
      moved = 0;
      canvas.setPointerCapture(event.pointerId);
      this.wake();
    });
    canvas.addEventListener('pointermove', (event) => {
      if (!this.dragging) return;
      const dx = event.clientX - x;
      const dy = event.clientY - y;
      const seconds = Math.max(4, event.timeStamp - time) / 1000;
      x = event.clientX;
      y = event.clientY;
      time = event.timeStamp;
      moved += Math.abs(dx) + Math.abs(dy);
      this.theta -= dx * RADIANS_PER_PIXEL;
      this.targetPhi = Math.max(0.62, Math.min(1.36, this.targetPhi - dy * 0.006));
      this.velocity = this.velocity * 0.55 + ((-dx * RADIANS_PER_PIXEL) / seconds) * 0.45;
      if (moved > 12) this.onTurn();
      this.wake();
    });
    const release = (event: PointerEvent) => {
      if (!this.dragging) return;
      this.dragging = false;
      if (event.timeStamp - time > 90 || this.calm) this.velocity = 0;
      this.velocity = Math.max(-11, Math.min(11, this.velocity));
      this.targetPhi = REST.phi;
      if (moved < 7 && event.type === 'pointerup') this.tap();
      this.wake();
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        this.arriving = false;
        const direction = event.key === 'ArrowLeft' ? 1 : -1;
        if (this.calm) this.theta += direction * 0.3;
        else this.velocity = direction * 1.6;
        this.onTurn();
        this.wake();
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        this.tap();
      }
    });
  }

  private tick = (now: number) => {
    this.frame = 0;
    if (!this.visible || !this.size.width) return;
    const seconds = Math.min(0.05, this.lastFrame ? (now - this.lastFrame) / 1000 : 0.016);
    this.lastFrame = now;
    this.clock += seconds;
    let moving = this.turn(seconds);
    moving = this.assemble(seconds) || moving;
    this.stage.animate(this.calm ? STILL_TIME : this.clock, this.level);
    moving = this.answerTap(seconds) || moving;
    this.stage.render(this.theta, this.phi);
    if (moving || now < this.awakeUntil) this.frame = requestAnimationFrame(this.tick);
    else this.lastFrame = 0;
  };

  private turn(seconds: number): boolean {
    let moving = this.dragging;
    if (this.arriving) {
      this.theta += (REST.theta - this.theta) * Math.min(1, seconds * 3.2);
      if (Math.abs(REST.theta - this.theta) < 0.002) this.arriving = false;
      moving = true;
    }
    if (!this.dragging && Math.abs(this.velocity) > 0.02) {
      this.theta += this.velocity * seconds;
      this.velocity *= Math.exp(-seconds * 1.5);
      moving = true;
    }
    const tilt = this.targetPhi - this.phi;
    this.phi += tilt * Math.min(1, seconds * (this.dragging ? 16 : 5));
    return moving || Math.abs(tilt) > 0.002;
  }

  /** New parts fall into place one after another; undone parts lift away. */
  private assemble(seconds: number): boolean {
    let moving = false;
    let order = 0;
    this.groups().forEach((group, index) => {
      const part = this.parts[index];
      const wanted = index < this.level;
      if (this.calm) {
        part.progress = wanted ? 1 : 0;
        group.visible = wanted;
        group.position.y = 0;
        group.scale.setScalar(1);
        return;
      }
      if (wanted && part.progress < 1) {
        moving = true;
        if (part.progress === 0 && part.delay === 0) {
          part.delay = 0.001 + Math.min(0.36, order * 0.05);
          order += 1;
        }
        if (part.delay > 0.001) {
          part.delay = Math.max(0.001, part.delay - seconds);
          return;
        }
        part.progress = Math.min(1, part.progress + seconds * 2.3);
      }
      if (!wanted && part.progress > 0) {
        moving = true;
        part.progress = Math.max(0, part.progress - seconds * 5);
      }
      if (!wanted || part.progress === 1) part.delay = 0;
      const rest = 1 - part.progress;
      const bounce = Math.sin(part.progress * Math.PI) * 0.11 * rest;
      group.visible = part.progress > 0.02;
      if (index < MAX_STRUCTURAL_STAGES) {
        group.position.y = wanted ? rest * rest * 2.6 - bounce : rest * 1.1;
        group.scale.setScalar(0.78 + 0.22 * part.progress + bounce * 0.35);
      } else {
        group.scale.setScalar(0.55 + 0.45 * part.progress);
      }
    });
    this.stage.built.blueprintGroup.visible = this.level === 0;
    return moving;
  }

  /** A small hop, and the windows glow. */
  private answerTap(seconds: number): boolean {
    let lift = 0;
    let glow = 0;
    if (this.tapClock >= 0) {
      this.tapClock += seconds;
      const progress = this.tapClock / 1.1;
      if (progress >= 1) {
        this.tapClock = -1;
      } else {
        glow = Math.sin(progress * Math.PI);
        if (!this.calm) lift = Math.sin(Math.min(1, progress * 2.6) * Math.PI) * 0.42;
      }
    }
    this.stage.built.root.position.y = lift;
    this.lit.forEach(({ material, intensity }) => {
      material.emissiveIntensity = intensity * (1 + glow * 1.1);
    });
    if (glow) this.stage.built.hearthLight.intensity += glow * 9;
    return this.tapClock >= 0;
  }
}

/** Parts on show: 16 of structure, then up to 4 extras. */
export function monumentLevel(structuralStage: number, embellishmentTier: number): number {
  const stage = Math.max(0, Math.min(MAX_STRUCTURAL_STAGES, Math.round(structuralStage)));
  if (stage < MAX_STRUCTURAL_STAGES) return stage;
  return stage + Math.max(0, Math.min(MAX_EMBELLISHMENT_TIERS, Math.round(embellishmentTier)));
}
