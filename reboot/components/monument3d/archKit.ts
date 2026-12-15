import * as THREE from 'three';
import {
  createArchMolding,
  createArchWall,
  createBeveledBox,
  createVolumetricBeam,
  displaceWatertight,
  emissiveGlow,
  loftProfile,
  matte,
  matteVertex,
  shadeGeometry,
  signedHash3,
} from '@/reboot/studio3d/sculptKit';

export type MaterialTone = 'terracotta' | 'cobalt' | 'jade';

export type MonumentAtmosphere = {
  dayBg: number;
  goldenBg: number;
  twilightBg: number;
  darkBg: number;
  sunColor: number;
  hemiSky: number;
  hemiGround: number;
};

export type BuiltStructureScene = {
  root: THREE.Group;
  islandGroup: THREE.Group;
  blueprintGroup: THREE.Group;
  /** Exactly 6 progressive architectural tiers (index 0..5). */
  tierGroups: THREE.Group[];
  /** Threshold effects unlocked at >=3 (rays), >=5 (motion), >=6 (crown). */
  raysGroup: THREE.Group;
  crownGroup: THREE.Group;
  /** Up to 8 orbiting sky lanterns for tasks #7+. */
  lanternMeshes: THREE.Group[];
  /** Warm local architectural glow light (enabled once tier >= 2/3). */
  hearthLight: THREE.PointLight;
  /** Per-frame kinetic animations (sails, beams, petals, water, clouds, rings, bells). */
  animate: (elapsed: number, builtCount: number) => void;
  /** Sky & fog palette calibrated for this structure. */
  atmosphere: MonumentAtmosphere;
};

export const MONUMENT_STAGE_COUNT = 16;
export const MONUMENT_EMBELLISHMENT_COUNT = 4;

export type BuiltMonumentScene = {
  root: THREE.Group;
  islandGroup: THREE.Group;
  blueprintGroup: THREE.Group;
  /** Exactly 16 progressive architectural construction stages (index 0..15). Complete at 75% habits! */
  stageGroups: THREE.Group[];
  /** Exactly 4 progressive bonus embellishment layers (index 0..3) unlocked from 76% -> 100% habits:
   *  [0] Landscape & Flora, [1] Atmospheric Light & Beams, [2] Living Motion & Wildlife, [3] Radiant Crown & Sky */
  embellishmentGroups: THREE.Group[];
  hearthLight: THREE.PointLight;
  animate: (elapsed: number, structuralStage: number, embellishmentTier: number) => void;
  atmosphere: MonumentAtmosphere;
};

export type MonumentScaffold = Omit<BuiltMonumentScene, 'animate'>;

export type MonumentHearthOptions = {
  color?: number;
  intensity?: number;
  distance?: number;
  decay?: number;
  x?: number;
  y?: number;
  z?: number;
};

/**
 * Initializes the standard 16-stage + 4-embellishment scene scaffold for any
 * Calendar or Festival 3D monument builder and attaches all groups cleanly to `root`.
 */
export function createMonumentScaffold(
  atmosphere: MonumentAtmosphere,
  hearthOpts?: MonumentHearthOptions,
): MonumentScaffold {
  const root = new THREE.Group();
  root.name = 'monument-root';

  const islandGroup = new THREE.Group();
  islandGroup.name = 'monument-island';

  const blueprintGroup = new THREE.Group();
  blueprintGroup.name = 'monument-blueprint';

  const stageGroups = Array.from({ length: MONUMENT_STAGE_COUNT }, (_, idx) => {
    const g = new THREE.Group();
    g.name = `monument-stage-${idx + 1}`;
    return g;
  });

  const embellishmentNames = [
    'embellishment-landscape',
    'embellishment-light',
    'embellishment-motion',
    'embellishment-crown',
  ];
  const embellishmentGroups = Array.from({ length: MONUMENT_EMBELLISHMENT_COUNT }, (_, idx) => {
    const g = new THREE.Group();
    g.name = embellishmentNames[idx] ?? `embellishment-${idx + 1}`;
    return g;
  });

  const hearthLight = new THREE.PointLight(
    hearthOpts?.color ?? 0xffc870,
    hearthOpts?.intensity ?? 0,
    hearthOpts?.distance ?? 7.5,
    hearthOpts?.decay ?? 1.6,
  );
  hearthLight.position.set(hearthOpts?.x ?? 0, hearthOpts?.y ?? 1.85, hearthOpts?.z ?? 0);

  root.add(islandGroup, blueprintGroup, ...stageGroups, ...embellishmentGroups, hearthLight);

  return {
    root,
    islandGroup,
    blueprintGroup,
    stageGroups,
    embellishmentGroups,
    hearthLight,
    atmosphere,
  };
}

/** Refined mineral pigments harmonized for architectural low-poly materials */
const TONE_COLORS: Record<MaterialTone, number> = {
  terracotta: 0xd4583b,
  cobalt: 0x3b63bf,
  jade: 0x2d8a63,
};

export function toneColor(tones: MaterialTone[], idx: number, fallback: number): number {
  const t = tones[idx];
  return t ? TONE_COLORS[t] : fallback;
}

export { createVolumetricBeam, emissiveGlow, matte, matteVertex };

/* ---------- Shaded Placement Helpers ---------- */

export function addMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

export function addShaded(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  color: number,
  opts?: {
    x?: number;
    y?: number;
    z?: number;
    rx?: number;
    ry?: number;
    rz?: number;
    roughness?: number;
    metalness?: number;
    jitter?: number;
    aoBottom?: number;
    topLift?: number;
    seed?: number;
    castShadow?: boolean;
    receiveShadow?: boolean;
  },
): THREE.Mesh {
  const shaded = shadeGeometry(geo, color, {
    jitter: opts?.jitter ?? 0.032,
    aoBottom: opts?.aoBottom ?? 0.09,
    topLift: opts?.topLift ?? 0.055,
    bottomCool: 0.07,
    seed: opts?.seed ?? 17,
  });
  const mat = matteVertex(opts?.roughness ?? 0.88, opts?.metalness ?? 0.04);
  const mesh = addMesh(
    parent,
    shaded,
    mat,
    opts?.x ?? 0,
    opts?.y ?? 0,
    opts?.z ?? 0,
    opts?.castShadow ?? true,
    opts?.receiveShadow ?? true,
  );
  if (opts?.rx || opts?.ry || opts?.rz) {
    mesh.rotation.set(opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0);
  }
  return mesh;
}

export function addBeveledBlock(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  color: number,
  x = 0,
  y = 0,
  z = 0,
  opts?: {
    bevel?: number;
    ry?: number;
    rx?: number;
    rz?: number;
    roughness?: number;
    metalness?: number;
    seed?: number;
  },
): THREE.Mesh {
  const geo = createBeveledBox(w, h, d, opts?.bevel ?? Math.min(w, h, d) * 0.1);
  return addShaded(parent, geo, color, {
    x,
    y,
    z,
    rx: opts?.rx,
    ry: opts?.ry,
    rz: opts?.rz,
    roughness: opts?.roughness,
    metalness: opts?.metalness,
    seed: opts?.seed,
  });
}

/* ---------- Stratified Sculpted Floating Island ---------- */

export function buildSculptedIsland(
  parent: THREE.Object3D,
  opts: {
    topColor: number;
    rimColor: number;
    rockColor: number;
    deepRockColor?: number;
    radius?: number;
    depth?: number;
    sides?: number;
    cragginess?: number;
    seed?: number;
    hasRubbleShards?: boolean;
  },
): THREE.Group {
  const {
    topColor,
    rimColor,
    rockColor,
    deepRockColor = rockColor,
    radius = 3.25,
    depth = 1.85,
    sides = 11,
    cragginess = 0.22,
    seed = 42,
    hasRubbleShards = true,
  } = opts;

  const g = new THREE.Group();

  // Sculpted stratified inverted cliff bedrock (5 rings from craggy spire tip to wide shelf)
  const rockGeo = loftProfile(
    [
      { y: -depth - 0.14, rx: radius * 0.12, rz: radius * 0.11 },
      { y: -depth * 0.72, rx: radius * 0.44, rz: radius * 0.42 },
      { y: -depth * 0.42, rx: radius * 0.74, rz: radius * 0.72 },
      { y: -depth * 0.18, rx: radius * 0.94, rz: radius * 0.92 },
      { y: -0.1, rx: radius * 0.98, rz: radius * 0.97 },
    ],
    sides,
    { angleOffset: 0.25 },
  );
  displaceWatertight(rockGeo, {
    radialAmp: radius * cragginess * 0.48,
    ampY: depth * 0.08,
    seed: seed + 1,
    mask: (_x, y) => (y > -0.16 ? 0.18 : 1),
  });
  addShaded(g, rockGeo, rockColor, { jitter: 0.06, aoBottom: 0.22, topLift: 0.04, seed: seed + 2 });

  // Secondary rocky outcrop strata ledge hugging the upper cliff rim
  const strataGeo = loftProfile(
    [
      { y: -0.44, rx: radius * 0.9, rz: radius * 0.88 },
      { y: -0.26, rx: radius * 1.02, rz: radius * 1.0 },
      { y: -0.1, rx: radius * 1.01, rz: radius * 0.99 },
    ],
    sides,
    { angleOffset: 0.25 },
  );
  displaceWatertight(strataGeo, {
    radialAmp: radius * cragginess * 0.3,
    ampY: 0.04,
    seed: seed + 3,
    mask: (_x, y) => (y > -0.14 ? 0.25 : 0.9),
  });
  addShaded(g, strataGeo, rimColor, {
    jitter: 0.045,
    aoBottom: 0.14,
    seed: seed + 4,
  });

  // Crisp flat-topped turf / sandstone / stone crown cap (top cleanly at y = +0.12)
  const capGeo = loftProfile(
    [
      { y: -0.12, rx: radius * 1.01, rz: radius * 1.0 },
      { y: 0.04, rx: radius * 1.05, rz: radius * 1.04 },
      { y: 0.12, rx: radius * 0.99, rz: radius * 0.98 },
    ],
    sides,
    { angleOffset: 0.25 },
  );
  displaceWatertight(capGeo, {
    radialAmp: radius * cragginess * 0.2,
    ampY: 0,
    seed: seed + 5,
  });
  addShaded(g, capGeo, topColor, {
    jitter: 0.03,
    aoBottom: 0.06,
    topLift: 0.06,
    seed: seed + 6,
  });

  // Scattered organic rock boulders tucked along the rim
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + seed * 0.37;
    const dist = radius * (0.76 + (i % 2) * 0.1);
    const rSize = 0.16 + (i % 3) * 0.06;
    const boulder = displaceWatertight(new THREE.DodecahedronGeometry(rSize, 0), {
      ampX: rSize * 0.28,
      ampY: rSize * 0.22,
      ampZ: rSize * 0.28,
      seed: seed + 20 + i,
    });
    const bm = addShaded(g, boulder, rimColor, {
      x: Math.cos(a) * dist,
      y: 0.12 + rSize * 0.22,
      z: Math.sin(a) * dist,
      jitter: 0.055,
      seed: seed + 30 + i,
    });
    bm.scale.y = 0.68;
  }

  // Subtle floating mini rock shards hovering beneath the underside spire
  if (hasRubbleShards) {
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + seed * 0.4;
      const rr = radius * (0.36 + i * 0.16);
      const sy = -depth * (0.55 + i * 0.22);
      const sz = 0.14 + (i % 2) * 0.07;
      const shard = displaceWatertight(new THREE.OctahedronGeometry(sz, 0), {
        ampX: sz * 0.25,
        ampY: sz * 0.35,
        ampZ: sz * 0.25,
        seed: seed + 40 + i,
      });
      addShaded(g, shard, deepRockColor, {
        x: Math.cos(a) * rr,
        y: sy,
        z: Math.sin(a) * rr,
        jitter: 0.06,
        seed: seed + 50 + i,
      });
    }
  }

  parent.add(g);
  return g;
}

/* ---------- Classical Architectural Elements ---------- */

export function addFlutedColumn(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  opts: {
    height: number;
    radius?: number;
    shaftColor: number;
    trimColor: number;
    capitalAccent?: number;
    seed?: number;
  },
): THREE.Group {
  const {
    height,
    radius = 0.15,
    shaftColor,
    trimColor,
    capitalAccent = trimColor,
    seed = 70,
  } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const plinthH = Math.min(0.16, height * 0.1);
  const capH = Math.min(0.14, height * 0.09);
  const shaftH = height - plinthH - capH;

  // Stepped square plinth
  addBeveledBlock(g, radius * 2.7, plinthH * 0.65, radius * 2.7, trimColor, 0, plinthH * 0.325, 0, {
    seed: seed + 1,
  });
  // Base torus molding
  addShaded(
    g,
    new THREE.CylinderGeometry(radius * 1.15, radius * 1.32, plinthH * 0.45, 8),
    trimColor,
    { y: plinthH * 0.85, seed: seed + 2 },
  );

  // Tapered entasis fluted shaft (8 facets)
  const shaftGeo = loftProfile(
    [
      { y: 0, rx: radius * 1.06, rz: radius * 1.06 },
      { y: shaftH * 0.35, rx: radius * 1.0, rz: radius * 1.0 },
      { y: shaftH * 0.88, rx: radius * 0.88, rz: radius * 0.88 },
      { y: shaftH, rx: radius * 0.94, rz: radius * 0.94 },
    ],
    8,
    { angleOffset: Math.PI / 8 },
  );
  addShaded(g, shaftGeo, shaftColor, { y: plinthH, jitter: 0.025, seed: seed + 3 });

  // Necking ring + flared echinus + square abacus capital
  addShaded(
    g,
    new THREE.CylinderGeometry(radius * 1.32, radius * 0.92, capH * 0.55, 8),
    capitalAccent,
    { y: plinthH + shaftH + capH * 0.25, seed: seed + 4 },
  );
  addBeveledBlock(
    g,
    radius * 2.75,
    capH * 0.48,
    radius * 2.75,
    trimColor,
    0,
    plinthH + shaftH + capH * 0.76,
    0,
    { seed: seed + 5 },
  );

  parent.add(g);
  return g;
}

export function addArchFacade(
  parent: THREE.Object3D,
  opts: {
    x: number;
    y: number;
    z: number;
    rotY?: number;
    width: number;
    height: number;
    depth: number;
    archWidth: number;
    archHeight: number;
    style?: 'round' | 'pointed' | 'chamfer';
    color: number;
    keystoneColor?: number;
    archivoltColor?: number;
    seed?: number;
  },
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(opts.x, opts.y, opts.z);
  g.rotation.y = opts.rotY ?? 0;

  const archGeo = createArchWall({
    width: opts.width,
    height: opts.height,
    depth: opts.depth,
    archWidth: opts.archWidth,
    archHeight: opts.archHeight,
    style: opts.style ?? 'round',
    bevel: Math.min(0.024, opts.depth * 0.16),
    curveSegs: 8,
  });
  addShaded(g, archGeo, opts.color, { jitter: 0.026, aoBottom: 0.09, seed: opts.seed ?? 80 });

  // Carved projecting archivolt rim molding framing the arch opening for architectural depth
  if (opts.archivoltColor !== undefined && (opts.style ?? 'round') !== 'chamfer') {
    const rimW = Math.min(0.085, (opts.width - opts.archWidth) * 0.28);
    if (rimW > 0.025) {
      const moldGeo = createArchMolding({
        archWidth: opts.archWidth,
        archHeight: opts.archHeight,
        rimWidth: rimW,
        depth: opts.depth + 0.048,
        style: opts.style === 'pointed' ? 'pointed' : 'round',
        curveSegs: 8,
      });
      addShaded(g, moldGeo, opts.archivoltColor, {
        jitter: 0.024,
        aoBottom: 0.08,
        seed: (opts.seed ?? 80) + 3,
      });
    }
  }

  if (opts.keystoneColor !== undefined) {
    const keyH = Math.min(0.22, (opts.height - opts.archHeight) * 0.72);
    if (keyH > 0.04) {
      addBeveledBlock(
        g,
        keyH * 0.78,
        keyH,
        opts.depth + 0.072,
        opts.keystoneColor,
        0,
        opts.archHeight + keyH * 0.35,
        0,
        { bevel: 0.014, seed: (opts.seed ?? 80) + 5 },
      );
    }
  }

  parent.add(g);
  return g;
}

/**
 * Carved classical stone balustrade with bottom curb, rhythmic balusters, and molded top handrail.
 */
export function addBalustrade(
  parent: THREE.Object3D,
  opts: {
    length: number;
    height?: number;
    color: number;
    trimColor?: number;
    x: number;
    y: number;
    z: number;
    rotY?: number;
    posts?: number;
    seed?: number;
  },
): THREE.Group {
  const {
    length,
    height = 0.28,
    color,
    trimColor = color,
    x,
    y,
    z,
    rotY = 0,
    posts = Math.max(3, Math.round(length / 0.22)),
    seed = 95,
  } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  // Lower stone curb & molded top handrail
  addBeveledBlock(g, length, 0.055, 0.085, trimColor, 0, 0.028, 0, {
    bevel: 0.008,
    seed: seed + 1,
  });
  addBeveledBlock(g, length + 0.04, 0.055, 0.095, color, 0, height - 0.028, 0, {
    bevel: 0.009,
    seed: seed + 2,
  });

  // Rhythmic carved balusters
  const span = length - 0.12;
  for (let i = 0; i < posts; i++) {
    const u = posts === 1 ? 0 : i / (posts - 1) - 0.5;
    const isEnd = i === 0 || i === posts - 1;
    addBeveledBlock(
      g,
      isEnd ? 0.075 : 0.042,
      height - 0.07,
      isEnd ? 0.075 : 0.042,
      isEnd ? trimColor : color,
      u * span,
      height / 2,
      0,
      { bevel: 0.006, seed: seed + 5 + i },
    );
  }

  parent.add(g);
  return g;
}

export function addCarvedStairs(
  parent: THREE.Object3D,
  opts: {
    steps: number;
    width: number;
    totalHeight: number;
    totalDepth: number;
    color: number;
    cheekColor?: number;
    x: number;
    y: number;
    z: number;
    rotY?: number;
    hasCheeks?: boolean;
    seed?: number;
  },
): THREE.Group {
  const {
    steps,
    width,
    totalHeight,
    totalDepth,
    color,
    cheekColor = color,
    x,
    y,
    z,
    rotY = 0,
    hasCheeks = true,
    seed = 90,
  } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const sh = totalHeight / steps;
  const sd = totalDepth / steps;
  for (let i = 0; i < steps; i++) {
    const h = sh * (i + 1);
    addBeveledBlock(g, width, h, sd * 1.04, color, 0, h / 2, -totalDepth / 2 + sd * (i + 0.5), {
      bevel: Math.min(0.016, sh * 0.16),
      seed: seed + i,
    });
  }

  if (hasCheeks) {
    const cheekW = Math.min(0.14, width * 0.16);
    for (const sx of [-(width / 2 + cheekW * 0.42), width / 2 + cheekW * 0.42]) {
      // Stepped architectural cheek-walls flanking the stair flight
      const midH = totalHeight * 0.58 + 0.12;
      addBeveledBlock(
        g,
        cheekW,
        totalHeight + 0.16,
        totalDepth * 0.42,
        cheekColor,
        sx,
        (totalHeight + 0.16) / 2,
        -totalDepth * 0.29,
        {
          bevel: 0.014,
          seed: seed + 30,
        },
      );
      addBeveledBlock(
        g,
        cheekW,
        midH,
        totalDepth * 0.58,
        cheekColor,
        sx,
        midH / 2,
        totalDepth * 0.21,
        {
          bevel: 0.014,
          seed: seed + 31,
        },
      );
    }
  }

  parent.add(g);
  return g;
}

export function addWindow(
  parent: THREE.Object3D,
  opts: {
    x: number;
    y: number;
    z: number;
    w: number;
    h: number;
    rotY?: number;
    glowColor?: number;
    frameColor?: number;
    mullions?: boolean;
  },
): THREE.Group {
  const {
    x,
    y,
    z,
    w,
    h,
    rotY = 0,
    glowColor = 0xffd074,
    frameColor = 0x5c4738,
    mullions = true,
  } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  // Warm recessed glowing glass pane
  addMesh(
    g,
    new THREE.BoxGeometry(w, h, 0.03),
    emissiveGlow(glowColor, 1.05),
    0,
    0,
    0,
    false,
    false,
  );
  // Perimeter frame surround + projecting sill
  const fw = 0.032;
  const frameMat = matte(frameColor, 0.84, 0.05);
  addMesh(
    g,
    createBeveledBox(w + fw * 2.4, fw * 1.4, 0.085, 0.008),
    frameMat,
    0,
    -h / 2 - fw * 0.5,
    0.018,
  );
  addMesh(g, createBeveledBox(w + fw * 2, fw, 0.065, 0.006), frameMat, 0, h / 2 + fw * 0.4, 0.012);
  addMesh(g, new THREE.BoxGeometry(fw, h + fw, 0.055), frameMat, -w / 2 - fw * 0.4, 0, 0.008);
  addMesh(g, new THREE.BoxGeometry(fw, h + fw, 0.055), frameMat, w / 2 + fw * 0.4, 0, 0.008);

  if (mullions) {
    addMesh(g, new THREE.BoxGeometry(0.02, h, 0.042), frameMat, 0, 0, 0.008, false, false);
    addMesh(g, new THREE.BoxGeometry(w, 0.02, 0.042), frameMat, 0, 0, 0.008, false, false);
  }

  parent.add(g);
  return g;
}

/* ---------- Sculpted Roofs (Tiled Pyramid, Gabled, Swept Pagoda) ---------- */

export function addTiledPyramidRoof(
  parent: THREE.Object3D,
  opts: {
    x: number;
    y: number;
    z: number;
    width: number;
    height: number;
    roofColor: number;
    fasciaColor: number;
    ridgeColor?: number;
    seed?: number;
  },
): THREE.Group {
  const {
    x,
    y,
    z,
    width,
    height,
    roofColor,
    fasciaColor,
    ridgeColor = fasciaColor,
    seed = 110,
  } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);

  // Overhanging dark eaves fascia + molded cornice lip
  addBeveledBlock(g, width * 1.04, 0.1, width * 1.04, fasciaColor, 0, 0.05, 0, {
    bevel: 0.018,
    seed: seed + 1,
  });

  // Subtle gently-curved 4-sided pyramid roof using 4 stacked rings (bellcast eaves)
  const diag = width * 0.74;
  const roofGeo = loftProfile(
    [
      { y: 0.08, rx: diag, rz: diag },
      { y: height * 0.32, rx: diag * 0.72, rz: diag * 0.72 },
      { y: height * 0.68, rx: diag * 0.36, rz: diag * 0.36 },
      { y: height, rx: 0.05, rz: 0.05 },
    ],
    4,
    { angleOffset: Math.PI / 4 },
  );
  addShaded(g, roofGeo, roofColor, { jitter: 0.036, aoBottom: 0.1, topLift: 0.07, seed: seed + 2 });

  // Two-segment sculpted hip ridge ribs hugging the bellcast corner curve cleanly
  const r0 = diag * 0.99;
  const r1 = diag * 0.715;
  const r2 = 0.055;
  const y0 = 0.09;
  const y1 = height * 0.32;
  const y2 = height;
  const segs = [
    { ra: r0, ya: y0, rb: r1, yb: y1 },
    { ra: r1, ya: y1, rb: r2, yb: y2 },
  ];
  for (let i = 0; i < 4; i++) {
    const cornerG = new THREE.Group();
    cornerG.rotation.y = (i * Math.PI) / 2 + Math.PI / 4;
    segs.forEach((s, si) => {
      const dr = s.ra - s.rb;
      const dy = s.yb - s.ya;
      const segLen = Math.hypot(dr, dy) + 0.03;
      const pitch = Math.atan2(dr, dy);
      addBeveledBlock(
        cornerG,
        0.068,
        segLen,
        0.068,
        ridgeColor,
        0,
        (s.ya + s.yb) / 2 + 0.015,
        (s.ra + s.rb) / 2 + 0.01,
        { bevel: 0.012, rx: -pitch, seed: seed + 10 + i * 2 + si },
      );
    });
    g.add(cornerG);
  }

  // Subtle horizontal stepped terracotta tile courses wrapping the bellcast slope
  for (const frac of [0.28, 0.56]) {
    const courseW = width * (1 - frac * 0.72);
    addBeveledBlock(g, courseW, 0.04, courseW, fasciaColor, 0, height * frac + 0.04, 0, {
      bevel: 0.008,
      seed: seed + Math.round(frac * 100),
    });
  }

  // Stepped terracotta & stone crown cap boss
  addBeveledBlock(g, 0.24, 0.11, 0.24, ridgeColor, 0, height + 0.03, 0, {
    bevel: 0.02,
    seed: seed + 20,
  });

  parent.add(g);
  return g;
}

export function addGabledRoof(
  parent: THREE.Object3D,
  opts: {
    x: number;
    y: number;
    z: number;
    width: number;
    depth: number;
    height: number;
    roofColor: number;
    bargeColor: number;
    wallFillColor?: number;
    rotY?: number;
    seed?: number;
  },
): THREE.Group {
  const {
    x,
    y,
    z,
    width,
    depth,
    height,
    roofColor,
    bargeColor,
    wallFillColor,
    rotY = 0,
    seed = 120,
  } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  // Triangular gable wall fill
  if (wallFillColor !== undefined) {
    const tri = new THREE.Shape();
    tri.moveTo(-width / 2, 0);
    tri.lineTo(width / 2, 0);
    tri.lineTo(0, height - 0.03);
    tri.closePath();
    const fillGeo = new THREE.ExtrudeGeometry(tri, { depth: depth - 0.04, bevelEnabled: false });
    fillGeo.translate(0, 0, -(depth - 0.04) / 2);
    addShaded(g, fillGeo, wallFillColor, { jitter: 0.02, seed: seed + 1 });
  }

  // Two overhanging pitched roof slabs meeting at a molded ridge beam
  const overW = width / 2 + 0.14;
  const slopeLen = Math.hypot(overW, height);
  const angle = Math.atan2(height, overW);

  for (const side of [-1, 1]) {
    addBeveledBlock(
      g,
      slopeLen,
      0.085,
      depth + 0.2,
      roofColor,
      side * (overW * 0.48),
      height * 0.52,
      0,
      { bevel: 0.015, rz: side * -angle, seed: seed + 4 + side },
    );
    // Crisp standing-seam / timber batten ribs running down the roof slope
    const ribCount = Math.max(2, Math.round(depth / 0.36));
    for (let r = 0; r < ribCount; r++) {
      const rz = -depth * 0.42 + (ribCount === 1 ? 0 : (r / (ribCount - 1)) * depth * 0.84);
      addBeveledBlock(
        g,
        slopeLen * 0.96,
        0.028,
        0.034,
        bargeColor,
        side * (overW * 0.48),
        height * 0.555,
        rz,
        { bevel: 0.004, rz: side * -angle, seed: seed + 20 + r },
      );
    }
  }

  // Molded bargeboard gable trim boards on front & rear roof eaves
  for (const ez of [-(depth / 2 + 0.095), depth / 2 + 0.095]) {
    for (const side of [-1, 1]) {
      addBeveledBlock(
        g,
        slopeLen + 0.04,
        0.095,
        0.045,
        bargeColor,
        side * (overW * 0.48),
        height * 0.52,
        ez,
        { bevel: 0.008, rz: side * -angle, seed: seed + 30 + side },
      );
    }
  }

  // Molded ridge beam cap along the peak
  addBeveledBlock(g, 0.11, 0.1, depth + 0.24, bargeColor, 0, height + 0.04, 0, {
    bevel: 0.016,
    seed: seed + 9,
  });

  parent.add(g);
  return g;
}

/**
 * True concave swept upturned Japanese pagoda roof with 4 raised corner hip ridges,
 * dark timber under-eave brackets, and flared upturned corner tips!
 */
export function addPagodaRoof(
  parent: THREE.Object3D,
  opts: {
    x: number;
    y: number;
    z: number;
    width: number;
    height: number;
    roofColor: number;
    woodColor: number;
    trimColor?: number;
    seed?: number;
  },
): THREE.Group {
  const { x, y, z, width, height, roofColor, woodColor, trimColor = woodColor, seed = 130 } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);

  // Dark timber under-eave bracket core (tokyō)
  addBeveledBlock(g, width * 0.72, 0.1, width * 0.72, woodColor, 0, 0.05, 0, {
    bevel: 0.012,
    seed: seed + 1,
  });
  // Secondary flared rafter apron
  addBeveledBlock(g, width * 0.88, 0.055, width * 0.88, woodColor, 0, 0.11, 0, {
    bevel: 0.01,
    seed: seed + 2,
  });

  // Concave swept upturned hip roof (4-sided loft with corner flare & gentle upward curl!)
  const diag = width * 0.72;
  const roofGeo = loftProfile(
    [
      {
        y: 0.11,
        rx: diag * 1.06,
        rz: diag * 1.06,
        // Corners sit at angles PI/4 + k*PI/2 (angleOffset = PI/4 -> s = 0,1,2,3 are corners!)
        shape: () => ({ rMul: 1.04, dy: 0.08 }),
      },
      {
        y: height * 0.22,
        rx: diag * 0.84,
        rz: diag * 0.84,
      },
      {
        y: height * 0.56,
        rx: diag * 0.52,
        rz: diag * 0.52,
      },
      {
        y: height * 0.94,
        rx: diag * 0.22,
        rz: diag * 0.22,
      },
      {
        y: height,
        rx: 0.07,
        rz: 0.07,
      },
    ],
    4,
    { angleOffset: Math.PI / 4 },
  );
  addShaded(g, roofGeo, roofColor, {
    jitter: 0.035,
    aoBottom: 0.12,
    topLift: 0.06,
    seed: seed + 3,
  });

  // Exposed projecting dark-timber under-eave rafter tails (taruki) on all 4 sides
  const rafterCount = Math.max(4, Math.round(width * 2.2));
  for (let side = 0; side < 4; side++) {
    const rfG = new THREE.Group();
    rfG.rotation.y = (side * Math.PI) / 2;
    for (let r = 0; r < rafterCount; r++) {
      const u = (r / (rafterCount - 1) - 0.5) * (width * 0.78);
      addBeveledBlock(rfG, 0.038, 0.038, 0.16, woodColor, u, 0.105, width * 0.44, {
        bevel: 0.005,
        seed: seed + 40 + r,
      });
    }
    g.add(rfG);
  }

  // Sculpted dark ridge spine, upturned corner ornaments & tiny hanging brass wind-bells (fūrin)
  const bellMat = matte(0xdfa73c, 0.4, 0.58);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const tipX = Math.sin(a) * diag * 1.08;
    const tipZ = Math.cos(a) * diag * 1.08;
    const fin = addBeveledBlock(g, 0.09, 0.1, 0.09, trimColor, tipX, 0.22, tipZ, {
      bevel: 0.014,
      ry: a,
      seed: seed + 10 + i,
    });
    fin.rotation.x = 0.25;
    // Tiny hanging bronze wind-bell under upturned corner tip
    addMesh(
      g,
      new THREE.ConeGeometry(0.036, 0.07, 5),
      bellMat,
      tipX * 0.96,
      0.1,
      tipZ * 0.96,
      false,
      false,
    );
  }

  parent.add(g);
  return g;
}

/* ---------- Sculpted Low-Poly Botanicals & Atmosphere ---------- */

export function addSculptedCypress(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  scale = 1,
  color = 0x34825b,
  seed = 150,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  // Tapered root-flared trunk
  const trunk = loftProfile(
    [
      { y: 0, rx: 0.1, rz: 0.1 },
      { y: 0.15, rx: 0.07, rz: 0.07 },
      { y: 0.42, rx: 0.055, rz: 0.055 },
    ],
    6,
  );
  addShaded(g, trunk, 0x674937, { seed: seed + 1 });

  // 3 sculpted organic layered cypress foliage tufts (not a raw single cone!)
  const tiers = [
    { y: 0.62, r: 0.3, h: 0.68, col: color - 0x050c06 },
    { y: 1.04, r: 0.25, h: 0.64, col: color },
    { y: 1.44, r: 0.17, h: 0.56, col: color + 0x08140a },
  ];
  tiers.forEach((tier, i) => {
    const tuft = loftProfile(
      [
        { y: -tier.h * 0.42, rx: tier.r * 0.72, rz: tier.r * 0.72 },
        { y: -tier.h * 0.12, rx: tier.r, rz: tier.r * 0.96 },
        { y: tier.h * 0.26, rx: tier.r * 0.68, rz: tier.r * 0.72 },
        { y: tier.h * 0.58, rx: 0.02, rz: 0.02 },
      ],
      7,
      { angleOffset: i * 0.45 },
    );
    displaceWatertight(tuft, { radialAmp: tier.r * 0.14, ampY: 0.03, seed: seed + 10 + i });
    addShaded(g, tuft, tier.col, { y: tier.y, jitter: 0.045, aoBottom: 0.14, seed: seed + 20 + i });
  });

  parent.add(g);
  return g;
}

export function addSculptedPine(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  scale = 1,
  color = 0x267450,
  seed = 170,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  const trunk = loftProfile(
    [
      { y: 0, rx: 0.12, rz: 0.12 },
      { y: 0.2, rx: 0.085, rz: 0.085 },
      { y: 0.52, rx: 0.065, rz: 0.065 },
    ],
    6,
  );
  addShaded(g, trunk, 0x5c402f, { seed: seed + 1 });

  const whorls = [
    { y: 0.62, r: 0.52, h: 0.56, lift: 0 },
    { y: 0.96, r: 0.43, h: 0.52, lift: 0x060e08 },
    { y: 1.28, r: 0.33, h: 0.48, lift: 0x0c180e },
    { y: 1.56, r: 0.21, h: 0.44, lift: 0x122214 },
  ];
  whorls.forEach((w, i) => {
    const geo = new THREE.ConeGeometry(w.r, w.h, 7, 2);
    displaceWatertight(geo, {
      radialAmp: w.r * 0.16,
      ampY: 0.04,
      seed: seed + 10 + i,
      mask: (_x, vy) => (vy > w.h * 0.35 ? 0 : 1),
    });
    addShaded(g, geo, Math.min(0xffffff, color + w.lift), {
      y: w.y,
      ry: i * 0.55,
      jitter: 0.048,
      aoBottom: 0.16,
      seed: seed + 20 + i,
    });
  });

  parent.add(g);
  return g;
}

export function addSculptedBroadTree(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  leafColor: number,
  scale = 1,
  opts?: {
    highlightColor?: number;
    trunkColor?: number;
    leanZ?: number;
    seed?: number;
  },
): THREE.Group {
  const { highlightColor = leafColor, trunkColor = 0x5e4233, leanZ = 0, seed = 190 } = opts ?? {};
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  // Gnarled curved root-flared main trunk
  const trunk = loftProfile(
    [
      { y: 0, rx: 0.15, rz: 0.15 },
      { y: 0.22, rx: 0.1, rz: 0.1, ox: leanZ * 0.08 },
      { y: 0.52, rx: 0.085, rz: 0.082, ox: leanZ * 0.24 },
      { y: 0.78, rx: 0.062, rz: 0.062, ox: leanZ * 0.42 },
    ],
    6,
  );
  addShaded(g, trunk, trunkColor, { jitter: 0.04, seed: seed + 1 });

  // Two forked secondary limbs reaching into the crown
  const b1 = addShaded(g, new THREE.CylinderGeometry(0.036, 0.056, 0.46, 5), trunkColor, {
    x: -0.14 + leanZ * 0.28,
    y: 0.74,
    z: 0.08,
    rz: 0.56,
    rx: 0.22,
    seed: seed + 2,
  });
  const b2 = addShaded(g, new THREE.CylinderGeometry(0.034, 0.054, 0.48, 5), trunkColor, {
    x: 0.18 + leanZ * 0.36,
    y: 0.78,
    z: -0.08,
    rz: -0.52,
    rx: -0.18,
    seed: seed + 3,
  });
  void b1;
  void b2;

  // 5 layered asymmetric sculpted foliage / blossom clusters
  const lobes = [
    { x: leanZ * 0.45, y: 1.06, z: 0, r: 0.44, sy: 0.78, col: leafColor },
    { x: -0.34 + leanZ * 0.32, y: 0.92, z: 0.18, r: 0.34, sy: 0.74, col: leafColor },
    { x: 0.34 + leanZ * 0.5, y: 0.96, z: -0.14, r: 0.33, sy: 0.76, col: highlightColor },
    { x: 0.06 + leanZ * 0.48, y: 1.22, z: 0.12, r: 0.28, sy: 0.72, col: highlightColor },
    { x: -0.12 + leanZ * 0.38, y: 0.9, z: -0.26, r: 0.28, sy: 0.74, col: leafColor },
  ];
  lobes.forEach((l, i) => {
    const geo = displaceWatertight(new THREE.IcosahedronGeometry(l.r, 1), {
      ampX: l.r * 0.18,
      ampY: l.r * 0.14,
      ampZ: l.r * 0.18,
      seed: seed + 10 + i,
    });
    const m = addShaded(g, geo, l.col, {
      x: l.x,
      y: l.y,
      z: l.z,
      jitter: 0.05,
      aoBottom: 0.14,
      topLift: 0.08,
      seed: seed + 20 + i,
    });
    m.scale.y = l.sy;
  });

  parent.add(g);
  return g;
}

/**
 * Crisp Monument-Valley / low-poly flat-bottomed faceted cloud ribbon.
 */
export function addSculptedCloud(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  scale = 1,
  color = 0xfaf7f2,
  seed = 210,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  const puffs = [
    { x: 0, y: 0.12, z: 0, rx: 0.58, ry: 0.32, rz: 0.38 },
    { x: -0.46, y: 0.05, z: 0.06, rx: 0.42, ry: 0.22, rz: 0.32 },
    { x: 0.5, y: 0.06, z: -0.04, rx: 0.44, ry: 0.24, rz: 0.32 },
    { x: 0.16, y: 0.22, z: 0.05, rx: 0.32, ry: 0.22, rz: 0.26 },
  ];
  puffs.forEach((p, i) => {
    const geo = new THREE.IcosahedronGeometry(1, 0);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < pos.count; v++) {
      const vx = pos.getX(v) * p.rx;
      // Flatten underside sharply for iconic architectural cloud silhouette!
      const rawY = pos.getY(v) * p.ry;
      const vy = rawY < -0.04 ? -0.04 : rawY;
      const vz = pos.getZ(v) * p.rz;
      pos.setXYZ(v, vx, vy, vz);
    }
    pos.needsUpdate = true;
    addShaded(g, geo, color, {
      x: p.x,
      y: p.y,
      z: p.z,
      roughness: 0.95,
      metalness: 0,
      jitter: 0.022,
      aoBottom: 0.08,
      topLift: 0.04,
      seed: seed + i,
      castShadow: false,
      receiveShadow: false,
    });
  });

  parent.add(g);
  return g;
}

export function addGoldenMotes(
  parent: THREE.Object3D,
  count: number,
  color: number,
  spread = 3.6,
  minY = 0.6,
  maxY = 4.6,
): THREE.Mesh[] {
  const mat = emissiveGlow(color, 1.25);
  const geo = new THREE.OctahedronGeometry(0.058, 0);
  const motes: THREE.Mesh[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.4;
    const r = 1.25 + (((i * 37) % 100) / 100) * spread * 0.55;
    const y = minY + (((i * 53) % 100) / 100) * (maxY - minY);
    const m = addMesh(parent, geo, mat, Math.cos(angle) * r, y, Math.sin(angle) * r, false, false);
    m.scale.set(0.75, 1.35, 0.75);
    m.userData = { baseY: y, phase: i * 1.1, speed: 0.7 + (i % 4) * 0.25 };
    motes.push(m);
  }
  return motes;
}

export function addBlueprintBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  color = 0x5c85e6,
): void {
  const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d));
  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.38 }),
  );
  line.position.set(x, y, z);
  parent.add(line);
}

export function addBlueprintCylinder(
  parent: THREE.Object3D,
  rTop: number,
  rBot: number,
  h: number,
  segs: number,
  x: number,
  y: number,
  z: number,
  color = 0x5c85e6,
): void {
  const edges = new THREE.EdgesGeometry(new THREE.CylinderGeometry(rTop, rBot, h, segs));
  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.38 }),
  );
  line.position.set(x, y, z);
  parent.add(line);
}

export function addBlueprintCone(
  parent: THREE.Object3D,
  r: number,
  h: number,
  segs: number,
  x: number,
  y: number,
  z: number,
  color = 0x5c85e6,
  rotY = 0,
): void {
  const edges = new THREE.EdgesGeometry(new THREE.ConeGeometry(r, h, segs));
  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.38 }),
  );
  line.position.set(x, y, z);
  line.rotation.y = rotY;
  parent.add(line);
}

/**
 * Ornate floating low-poly sky lanterns for tasks #7+ (tapered glowing paper lantern,
 * dark timber crown & foot rings, soft additive glow shell, and tiny tassel).
 */
export function createSkyLanterns(root: THREE.Object3D, count = 8): THREE.Group[] {
  const lanterns: THREE.Group[] = [];
  const positions = [
    { r: 3.15, y: 4.55, a: 0.3 },
    { r: 3.35, y: 4.95, a: 2.2 },
    { r: 2.85, y: 5.25, a: 4.1 },
    { r: 3.5, y: 4.25, a: 5.4 },
    { r: 2.6, y: 5.5, a: 1.2 },
    { r: 3.6, y: 4.7, a: 3.3 },
    { r: 2.95, y: 4.15, a: 4.9 },
    { r: 3.25, y: 5.4, a: 0.9 },
  ];
  const colors = [0xffc75f, 0xff8a65, 0xffe082, 0x80deea, 0xf48fb1, 0xffd54f, 0xa5d6a7, 0xb39ddb];
  const rimMat = matte(0x4a382c, 0.85, 0.08);
  const bodyGeo = loftProfile(
    [
      { y: -0.16, rx: 0.09, rz: 0.09 },
      { y: 0.02, rx: 0.15, rz: 0.15 },
      { y: 0.14, rx: 0.125, rz: 0.125 },
      { y: 0.18, rx: 0.08, rz: 0.08 },
    ],
    6,
  );
  const haloGeo = new THREE.OctahedronGeometry(0.28, 0);

  for (let i = 0; i < count; i++) {
    const g = new THREE.Group();
    const p = positions[i % positions.length];
    const c = colors[i % colors.length];
    addMesh(g, bodyGeo, emissiveGlow(c, 1.25), 0, 0, 0, false, false);
    addMesh(g, new THREE.CylinderGeometry(0.09, 0.09, 0.032, 6), rimMat, 0, 0.185, 0, false, false);
    addMesh(
      g,
      new THREE.CylinderGeometry(0.095, 0.095, 0.028, 6),
      rimMat,
      0,
      -0.165,
      0,
      false,
      false,
    );
    addMesh(g, new THREE.ConeGeometry(0.028, 0.12, 4), rimMat, 0, -0.24, 0, false, false);
    addMesh(
      g,
      haloGeo,
      new THREE.MeshBasicMaterial({
        color: c,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      0,
      0.02,
      0,
      false,
      false,
    );
    g.position.set(Math.cos(p.a) * p.r, p.y, Math.sin(p.a) * p.r);
    g.userData = { ...p, idx: i };
    g.visible = false;
    root.add(g);
    lanterns.push(g);
  }
  return lanterns;
}

/** Convenience helper for subtle deterministic placement jitter */
export function detOffset(i: number, seed: number): number {
  return signedHash3(i, seed, i * 3, seed);
}

/* ---------- Internal Geometry & Color Utilities ---------- */

function shiftHexLightness(hex: number, delta: number): number {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.max(0.04, Math.min(0.96, hsl.l + delta)));
  return c.getHex();
}

/**
 * Builds a clean, non-self-intersecting extruded geometric crescent moon centered around (0, 0, 0)
 * facing +Z with horns pointing toward +X.
 */
function createCrescentGeometry(outerR: number, depth: number, segs = 12): THREE.BufferGeometry {
  const r = Math.max(0.04, outerR);
  const d = Math.max(0.012, depth);
  const n = Math.max(8, Math.round(segs));
  const phi = 0.34 * Math.PI;
  const hx = r * Math.cos(phi);
  const hy = r * Math.sin(phi);
  const mx = -r * 0.28;

  // Circle passing through (hx, +hy), (mx, 0), and (hx, -hy)
  const cx = (r * r - mx * mx) / (2 * (hx - mx));
  const rInner = Math.max(0.02, cx - mx);
  const delta = Math.atan2(hy, cx - hx);

  const shape = new THREE.Shape();
  // Outer arc from top horn (+phi) counter-clockwise through (-r, 0) to bottom horn (2*PI - phi)
  for (let i = 0; i <= n; i++) {
    const a = phi + (i / n) * (Math.PI * 2 - 2 * phi);
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  // Inner arc from bottom horn (+delta) through (mx, 0) back toward top horn (-delta)
  for (let i = 1; i < n; i++) {
    const theta = delta * (1 - (2 * i) / n);
    const px = cx - Math.cos(theta) * rInner;
    const py = -Math.sin(theta) * rInner;
    shape.lineTo(px, py);
  }
  shape.closePath();

  const b = Math.min(d * 0.22, r * 0.08);
  const innerD = Math.max(0.006, d - b * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerD,
    bevelEnabled: b > 0.002,
    bevelThickness: b,
    bevelSize: b * 0.65,
    bevelSegments: 1,
    curveSegments: 1,
  });
  geo.translate(0, 0, -innerD / 2);
  geo.computeVertexNormals();
  return geo;
}

function addArchitecturalFinial(
  parent: THREE.Object3D,
  y: number,
  style: 'spire' | 'crescent' | 'cross' | 'orb',
  scale: number,
  color: number,
  seed: number,
): void {
  const s = Math.max(0.18, scale);
  // Lotus / stepped collar pedestal at apex
  addShaded(parent, new THREE.CylinderGeometry(s * 0.14, s * 0.22, s * 0.12, 8), color, {
    y: y + s * 0.05,
    roughness: 0.42,
    metalness: 0.45,
    seed: seed + 1,
  });

  if (style === 'spire') {
    addShaded(parent, new THREE.OctahedronGeometry(s * 0.14, 0), color, {
      y: y + s * 0.18,
      roughness: 0.38,
      metalness: 0.52,
      seed: seed + 2,
    });
    addShaded(parent, new THREE.ConeGeometry(s * 0.09, s * 0.72, 6), color, {
      y: y + s * 0.56,
      roughness: 0.38,
      metalness: 0.52,
      seed: seed + 3,
    });
  } else if (style === 'orb') {
    addShaded(parent, new THREE.CylinderGeometry(s * 0.05, s * 0.07, s * 0.16, 6), color, {
      y: y + s * 0.16,
      roughness: 0.38,
      metalness: 0.52,
      seed: seed + 2,
    });
    addShaded(parent, new THREE.IcosahedronGeometry(s * 0.18, 0), color, {
      y: y + s * 0.36,
      roughness: 0.36,
      metalness: 0.55,
      seed: seed + 3,
    });
    addShaded(parent, new THREE.ConeGeometry(s * 0.05, s * 0.26, 6), color, {
      y: y + s * 0.62,
      roughness: 0.38,
      metalness: 0.52,
      seed: seed + 4,
    });
  } else if (style === 'cross') {
    addShaded(parent, new THREE.IcosahedronGeometry(s * 0.12, 0), color, {
      y: y + s * 0.16,
      roughness: 0.38,
      metalness: 0.52,
      seed: seed + 2,
    });
    addBeveledBlock(parent, s * 0.09, s * 0.62, s * 0.09, color, 0, y + s * 0.48, 0, {
      bevel: s * 0.015,
      roughness: 0.38,
      metalness: 0.52,
      seed: seed + 3,
    });
    addBeveledBlock(parent, s * 0.42, s * 0.085, s * 0.09, color, 0, y + s * 0.58, 0, {
      bevel: s * 0.014,
      roughness: 0.38,
      metalness: 0.52,
      seed: seed + 4,
    });
  } else if (style === 'crescent') {
    addShaded(parent, new THREE.CylinderGeometry(s * 0.036, s * 0.05, s * 0.24, 6), color, {
      y: y + s * 0.2,
      roughness: 0.38,
      metalness: 0.52,
      seed: seed + 2,
    });
    addShaded(parent, new THREE.OctahedronGeometry(s * 0.09, 0), color, {
      y: y + s * 0.28,
      roughness: 0.36,
      metalness: 0.55,
      seed: seed + 3,
    });
    const cresGeo = createCrescentGeometry(s * 0.24, s * 0.06, 10);
    // Rotate horns upward like an Islamic alem finial
    cresGeo.rotateZ(Math.PI / 2);
    addShaded(parent, cresGeo, color, {
      y: y + s * 0.54,
      roughness: 0.35,
      metalness: 0.58,
      seed: seed + 4,
    });
  }
}

/* ---------- World Architectural Primitives (53 Monuments Library) ---------- */

export type DomeStyle = 'hemisphere' | 'bulbous' | 'saucer' | 'onion' | 'pointed';
export type DomeFinialStyle = 'none' | 'spire' | 'crescent' | 'cross' | 'orb';

/**
 * Sculpted ribbed architectural dome supporting hemisphere, bulbous (Mughal),
 * saucer (Byzantine), onion (Russian), and pointed (Persian/Gothic) silhouettes,
 * with cylindrical drum collar, hugging meridian ribs, and optional apex finial.
 */
export function addRibbedDome(
  parent: THREE.Object3D,
  opts: {
    x?: number;
    y?: number;
    z?: number;
    radius: number;
    height?: number;
    style?: DomeStyle;
    domeColor: number;
    ribColor?: number;
    drumColor?: number;
    drumHeight?: number;
    ribs?: number;
    segs?: number;
    finial?: DomeFinialStyle;
    finialColor?: number;
    roughness?: number;
    metalness?: number;
    seed?: number;
  },
): THREE.Group {
  const {
    x = 0,
    y = 0,
    z = 0,
    style = 'hemisphere',
    domeColor,
    ribColor = shiftHexLightness(domeColor, -0.08),
    drumColor = shiftHexLightness(domeColor, -0.05),
    ribs = 8,
    finial = 'spire',
    finialColor = 0xdba43d,
    roughness = 0.84,
    metalness = 0.06,
    seed = 310,
  } = opts;
  const r = Math.max(0.14, opts.radius);
  const segs = Math.max(6, Math.round(opts.segs ?? 10));
  const defaultH =
    style === 'saucer'
      ? r * 0.56
      : style === 'bulbous'
        ? r * 1.24
        : style === 'onion'
          ? r * 1.46
          : style === 'pointed'
            ? r * 1.32
            : r * 0.96;
  const domeH = Math.max(0.12, opts.height ?? defaultH);
  const drumH = Math.max(0, opts.drumHeight ?? r * 0.28);

  const g = new THREE.Group();
  g.position.set(x, y, z);

  // Sculpted cylindrical/polygonal drum collar + cornice ring
  if (drumH > 0.02) {
    addShaded(g, new THREE.CylinderGeometry(r * 1.03, r * 1.06, drumH * 0.24, segs), drumColor, {
      y: drumH * 0.12,
      seed: seed + 1,
    });
    addShaded(g, new THREE.CylinderGeometry(r * 0.96, r * 0.98, drumH * 0.72, segs), drumColor, {
      y: drumH * 0.56,
      seed: seed + 2,
    });
    addShaded(g, new THREE.CylinderGeometry(r * 1.06, r * 1.02, drumH * 0.18, segs), ribColor, {
      y: drumH * 0.94,
      seed: seed + 3,
    });
  }

  // Compute deterministic meridian profile pairs [t, radiusFraction]
  let profilePts: [number, number][];
  if (style === 'saucer') {
    profilePts = [
      [0.0, 1.02],
      [0.2, 0.96],
      [0.44, 0.82],
      [0.68, 0.62],
      [0.86, 0.36],
      [0.96, 0.15],
      [1.0, 0.04],
    ];
  } else if (style === 'bulbous') {
    profilePts = [
      [0.0, 0.88],
      [0.16, 1.04],
      [0.36, 1.09],
      [0.56, 0.96],
      [0.74, 0.68],
      [0.89, 0.34],
      [1.0, 0.04],
    ];
  } else if (style === 'onion') {
    profilePts = [
      [0.0, 0.74],
      [0.14, 1.06],
      [0.32, 1.15],
      [0.5, 0.94],
      [0.68, 0.54],
      [0.84, 0.22],
      [1.0, 0.035],
    ];
  } else if (style === 'pointed') {
    profilePts = [
      [0.0, 0.98],
      [0.2, 0.93],
      [0.42, 0.81],
      [0.64, 0.6],
      [0.82, 0.34],
      [0.94, 0.14],
      [1.0, 0.03],
    ];
  } else {
    profilePts = [
      [0.0, 0.99],
      [0.18, 0.96],
      [0.38, 0.88],
      [0.58, 0.73],
      [0.76, 0.52],
      [0.9, 0.28],
      [1.0, 0.04],
    ];
  }

  const rings = profilePts.map(([t, rf]) => ({
    y: drumH + t * domeH,
    rx: r * rf,
    rz: r * rf,
  }));
  const domeGeo = loftProfile(rings, segs, { capBottom: true, capTop: true });
  addShaded(g, domeGeo, domeColor, {
    roughness,
    metalness,
    jitter: 0.03,
    aoBottom: 0.11,
    topLift: 0.075,
    seed: seed + 10,
  });

  // Sculpted vertical meridian ribs conforming closely to the chosen dome silhouette
  const ribCount = Math.max(0, Math.round(ribs));
  if (ribCount > 0) {
    const ribW = Math.max(0.022, r * 0.052);
    const ribIndices = [0, 2, 4, 6];
    for (let i = 0; i < ribCount; i++) {
      const a = (i / ribCount) * Math.PI * 2;
      const ribG = new THREE.Group();
      ribG.rotation.y = a;
      for (let sIdx = 0; sIdx < ribIndices.length - 1; sIdx++) {
        const [tA, rfA] = profilePts[ribIndices[sIdx]];
        const [tB, rfB] = profilePts[ribIndices[sIdx + 1]];
        const rA = r * rfA + ribW * 0.25;
        const rB = r * rfB + ribW * 0.25;
        const yA = drumH + tA * domeH;
        const yB = drumH + tB * domeH;
        const dr = rA - rB;
        const dy = yB - yA;
        const segLen = Math.hypot(dr, dy);
        if (segLen < 0.015) continue;
        const pitch = Math.atan2(dr, dy);
        addBeveledBlock(
          ribG,
          ribW,
          segLen + ribW * 0.35,
          ribW * 1.15,
          ribColor,
          0,
          (yA + yB) * 0.5,
          (rA + rB) * 0.5,
          {
            bevel: ribW * 0.22,
            rx: -pitch,
            roughness: Math.max(0.32, roughness - 0.06),
            metalness: Math.min(0.6, metalness + 0.04),
            seed: seed + 30 + i * 3 + sIdx,
          },
        );
      }
      g.add(ribG);
    }
  }

  if (finial !== 'none') {
    addArchitecturalFinial(g, drumH + domeH, finial, r * 0.62, finialColor, seed + 80);
  }

  parent.add(g);
  return g;
}

/**
 * Buddhist/Himalayan stupa: tiered square plinth (`medhi`), whitewashed bell dome (`anda`),
 * gilded `harmika` relic cube, and ringed `chatravali` umbrella spire.
 */
export function addStupaBell(
  parent: THREE.Object3D,
  opts: {
    x?: number;
    y?: number;
    z?: number;
    radius?: number;
    height?: number;
    plinthColor?: number;
    domeColor?: number;
    goldColor?: number;
    accentColor?: number;
    plinthTiers?: number;
    spireRings?: number;
    seed?: number;
  } = {},
): THREE.Group {
  const {
    x = 0,
    y = 0,
    z = 0,
    plinthColor = 0xe8dfd0,
    domeColor = 0xf7f3ea,
    goldColor = 0xdba43d,
    accentColor = 0x2a4585,
    seed = 340,
  } = opts;
  const r = Math.max(0.25, opts.radius ?? 0.92);
  const totalH = Math.max(0.9, opts.height ?? r * 2.55);
  const plinthTiers = Math.max(1, Math.round(opts.plinthTiers ?? 3));
  const spireRings = Math.max(3, Math.round(opts.spireRings ?? 6));

  const g = new THREE.Group();
  g.position.set(x, y, z);

  // Tiered square plinth (`medhi`)
  const plinthTotalH = totalH * 0.28;
  const tierH = plinthTotalH / plinthTiers;
  let curY = 0;
  for (let i = 0; i < plinthTiers; i++) {
    const t = i / plinthTiers;
    const w = r * (2.32 - t * 0.42);
    addBeveledBlock(g, w, tierH, w, i % 2 === 0 ? plinthColor : domeColor, 0, curY + tierH / 2, 0, {
      bevel: Math.min(0.024, tierH * 0.18),
      seed: seed + i,
    });
    // Subtle corner accent blocks on lowest plinth
    if (i === 0) {
      for (const [sx, sz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        addBeveledBlock(
          g,
          w * 0.14,
          tierH * 1.15,
          w * 0.14,
          goldColor,
          sx * w * 0.46,
          curY + tierH * 0.56,
          sz * w * 0.46,
          { bevel: 0.01, roughness: 0.48, metalness: 0.35, seed: seed + 10 },
        );
      }
    }
    curY += tierH;
  }

  // Lotus collar + whitewashed bell dome (`anda`)
  const bellH = totalH * 0.34;
  addShaded(g, new THREE.CylinderGeometry(r * 0.96, r * 1.04, bellH * 0.14, 10), goldColor, {
    y: curY + bellH * 0.07,
    roughness: 0.46,
    metalness: 0.38,
    seed: seed + 14,
  });
  const andaGeo = loftProfile(
    [
      { y: curY + bellH * 0.1, rx: r * 0.95, rz: r * 0.95 },
      { y: curY + bellH * 0.28, rx: r * 0.88, rz: r * 0.88 },
      { y: curY + bellH * 0.52, rx: r * 0.82, rz: r * 0.82 },
      { y: curY + bellH * 0.78, rx: r * 0.64, rz: r * 0.64 },
      { y: curY + bellH * 0.94, rx: r * 0.36, rz: r * 0.36 },
      { y: curY + bellH, rx: r * 0.26, rz: r * 0.26 },
    ],
    10,
  );
  addShaded(g, andaGeo, domeColor, {
    jitter: 0.024,
    aoBottom: 0.1,
    topLift: 0.07,
    seed: seed + 15,
  });
  curY += bellH;

  // Gilded square `harmika` relic chamber with 4-face wisdom eye/panel inlays
  const harmW = r * 0.48;
  const harmH = totalH * 0.11;
  addBeveledBlock(g, harmW, harmH, harmW, goldColor, 0, curY + harmH / 2, 0, {
    bevel: Math.min(0.018, harmH * 0.16),
    roughness: 0.4,
    metalness: 0.48,
    seed: seed + 20,
  });
  addBeveledBlock(
    g,
    harmW * 1.18,
    harmH * 0.24,
    harmW * 1.18,
    goldColor,
    0,
    curY + harmH * 0.96,
    0,
    {
      bevel: 0.01,
      roughness: 0.38,
      metalness: 0.5,
      seed: seed + 21,
    },
  );
  for (let side = 0; side < 4; side++) {
    const faceG = new THREE.Group();
    faceG.rotation.y = (side * Math.PI) / 2;
    addBeveledBlock(
      faceG,
      harmW * 0.64,
      harmH * 0.28,
      0.028,
      accentColor,
      0,
      curY + harmH * 0.52,
      harmW * 0.5,
      { bevel: 0.004, seed: seed + 25 + side },
    );
    g.add(faceG);
  }
  curY += harmH * 1.05;

  // Ringed gilded `chatravali` spire + lotus bud pinnacle
  const spireH = totalH * 0.27;
  addShaded(g, new THREE.CylinderGeometry(r * 0.04, r * 0.16, spireH * 0.9, 8), goldColor, {
    y: curY + spireH * 0.45,
    roughness: 0.36,
    metalness: 0.54,
    seed: seed + 30,
  });
  for (let i = 0; i < spireRings; i++) {
    const u = i / spireRings;
    const discR = r * (0.25 * (1 - u * 0.68));
    const discY = curY + spireH * (0.1 + u * 0.72);
    addShaded(g, new THREE.CylinderGeometry(discR * 0.92, discR, spireH * 0.055, 8), goldColor, {
      y: discY,
      roughness: 0.34,
      metalness: 0.56,
      seed: seed + 40 + i,
    });
  }
  // Jewel finial (`hiti`)
  addShaded(g, new THREE.OctahedronGeometry(r * 0.09, 0), goldColor, {
    y: curY + spireH * 0.96,
    roughness: 0.32,
    metalness: 0.6,
    seed: seed + 60,
  });

  parent.add(g);
  return g;
}

export type ArchRowStyle = 'round' | 'pointed' | 'horseshoe' | 'ogee';

/**
 * Pierced multi-bay architectural colonnade wall supporting Roman round, Gothic pointed,
 * Moorish horseshoe, and Mughal/Venetian ogee arches with sculpted piers and cornice.
 */
export function addArchRow(
  parent: THREE.Object3D,
  opts: {
    x?: number;
    y?: number;
    z?: number;
    rotY?: number;
    count: number;
    bayWidth?: number;
    height: number;
    depth?: number;
    archWidth?: number;
    archHeight?: number;
    style?: ArchRowStyle;
    color: number;
    trimColor?: number;
    pierColor?: number;
    includeCornice?: boolean;
    seed?: number;
  },
): THREE.Group {
  const {
    x = 0,
    y = 0,
    z = 0,
    rotY = 0,
    style = 'round',
    color,
    trimColor = shiftHexLightness(color, 0.06),
    pierColor = shiftHexLightness(color, -0.05),
    includeCornice = true,
    seed = 360,
  } = opts;
  const count = Math.max(1, Math.round(opts.count));
  const bayW = Math.max(0.36, opts.bayWidth ?? 0.64);
  const h = Math.max(0.45, opts.height);
  const depth = Math.max(0.08, opts.depth ?? 0.2);
  const totalW = count * bayW;
  const hw = totalW / 2;
  const ahw = Math.max(0.08, Math.min((opts.archWidth ?? bayW * 0.66) / 2, bayW * 0.41));
  const maxAh = Math.max(0.2, Math.min(opts.archHeight ?? h * 0.76, h - 0.1));

  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(-hw, h);
  shape.lineTo(hw, h);
  shape.lineTo(hw, 0);

  const curveSegs = 8;
  // Walk right-to-left along the ground line carving each pierced arch bay cleanly
  for (let k = count - 1; k >= 0; k--) {
    const cx = -hw + (k + 0.5) * bayW;
    if (style === 'pointed') {
      const springY = Math.max(0.06, maxAh - ahw * 1.12);
      shape.lineTo(cx + ahw, 0);
      shape.lineTo(cx + ahw, springY);
      for (let i = 1; i <= curveSegs; i++) {
        const t = i / curveSegs;
        const px = cx + ahw * (1 - t);
        const py = springY + (maxAh - springY) * Math.pow(Math.sin(t * Math.PI * 0.5), 0.85);
        shape.lineTo(px, py);
      }
      for (let i = 1; i <= curveSegs; i++) {
        const t = i / curveSegs;
        const px = cx - ahw * t;
        const py = springY + (maxAh - springY) * Math.pow(Math.sin((1 - t) * Math.PI * 0.5), 0.85);
        shape.lineTo(px, py);
      }
      shape.lineTo(cx - ahw, 0);
    } else if (style === 'horseshoe') {
      const pinch = 0.18 * Math.PI;
      const rHs = Math.max(
        0.07,
        Math.min(ahw, bayW * 0.41, (maxAh - 0.08) / (1 + Math.sin(pinch))),
      );
      const cy = maxAh - rHs;
      const jambX = Math.cos(pinch) * rHs;
      const springY = Math.max(0.05, cy - Math.sin(pinch) * rHs);
      shape.lineTo(cx + jambX, 0);
      shape.lineTo(cx + jambX, springY);
      const stepsHs = 10;
      for (let i = 1; i <= stepsHs; i++) {
        const a = -pinch + (i / stepsHs) * (Math.PI + 2 * pinch);
        shape.lineTo(cx + Math.cos(a) * rHs, cy + Math.sin(a) * rHs);
      }
      shape.lineTo(cx - jambX, 0);
    } else if (style === 'ogee') {
      const springY = Math.max(0.06, maxAh - Math.min(ahw * 1.25, maxAh * 0.62));
      const rise = Math.max(0.08, maxAh - springY);
      shape.lineTo(cx + ahw, 0);
      shape.lineTo(cx + ahw, springY);
      for (let i = 1; i <= curveSegs; i++) {
        const t = i / curveSegs;
        const px = cx + ahw * 0.5 * (1 + Math.cos(t * Math.PI));
        const py = springY + rise * t;
        shape.lineTo(px, py);
      }
      for (let i = 1; i <= curveSegs; i++) {
        const t = i / curveSegs;
        const px = cx - ahw * 0.5 * (1 - Math.cos(t * Math.PI));
        const py = maxAh - rise * t;
        shape.lineTo(px, py);
      }
      shape.lineTo(cx - ahw, 0);
    } else {
      // Semicircular round arch
      const rRound = Math.min(ahw, maxAh * 0.82);
      const springY = Math.max(0.05, maxAh - rRound);
      shape.lineTo(cx + ahw, 0);
      shape.lineTo(cx + ahw, springY);
      for (let i = 1; i <= curveSegs; i++) {
        const a = (i / curveSegs) * Math.PI;
        shape.lineTo(cx + Math.cos(a) * ahw, springY + Math.sin(a) * rRound);
      }
      shape.lineTo(cx - ahw, 0);
    }
  }
  shape.closePath();

  const b = Math.min(0.018, depth * 0.16);
  const innerD = Math.max(0.01, depth - b * 2);
  const wallGeo = new THREE.ExtrudeGeometry(shape, {
    depth: innerD,
    bevelEnabled: b > 0.002,
    bevelThickness: b,
    bevelSize: b * 0.5,
    bevelSegments: 1,
    curveSegments: 1,
  });
  wallGeo.translate(0, 0, -innerD / 2);
  wallGeo.computeVertexNormals();
  addShaded(g, wallGeo, color, { jitter: 0.028, aoBottom: 0.1, seed: seed + 1 });

  // Sculpted pilaster bases & spring-line capitals on every dividing pier
  const pierW = Math.max(0.055, bayW - ahw * 2);
  const capY = Math.max(0.14, maxAh - ahw * 0.85);
  for (let p = 0; p <= count; p++) {
    const px = -hw + p * bayW;
    const w = p === 0 || p === count ? pierW * 0.58 : pierW * 0.92;
    addBeveledBlock(g, w, 0.075, depth + 0.045, pierColor, px, 0.038, 0, {
      bevel: 0.008,
      seed: seed + 20 + p,
    });
    addBeveledBlock(g, w * 1.12, 0.06, depth + 0.055, trimColor, px, capY, 0, {
      bevel: 0.008,
      seed: seed + 40 + p,
    });
  }

  if (includeCornice) {
    addBeveledBlock(g, totalW + 0.08, 0.085, depth + 0.09, trimColor, 0, h + 0.038, 0, {
      bevel: 0.014,
      seed: seed + 70,
    });
  }

  parent.add(g);
  return g;
}

export type SteppedGableStyle = 'stepped' | 'bell' | 'neck';

/**
 * Dutch / Flemish / Scottish crow-stepped, bell-curved (`klokgevel`), or neck (`halsgevel`)
 * architectural gable facade with stone coping caps and optional canal-house hoist beam.
 */
export function addSteppedGable(
  parent: THREE.Object3D,
  opts: {
    x?: number;
    y?: number;
    z?: number;
    rotY?: number;
    width: number;
    height: number;
    depth?: number;
    steps?: number;
    style?: SteppedGableStyle;
    wallColor: number;
    trimColor?: number;
    windowColor?: number;
    addHoistBeam?: boolean;
    seed?: number;
  },
): THREE.Group {
  const {
    x = 0,
    y = 0,
    z = 0,
    rotY = 0,
    style = 'stepped',
    wallColor,
    trimColor = 0xf0e9dc,
    windowColor,
    addHoistBeam = false,
    seed = 390,
  } = opts;
  const w = Math.max(0.4, opts.width);
  const h = Math.max(0.35, opts.height);
  const depth = Math.max(0.08, opts.depth ?? 0.22);
  const steps = Math.max(2, Math.round(opts.steps ?? 4));
  const hw = w / 2;

  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);

  if (style === 'bell') {
    const segs = 10;
    for (let i = 1; i <= segs; i++) {
      const t = i / segs;
      const sCurve = 0.5 * (1 + Math.cos(t * Math.PI));
      const px = -hw * (0.2 + 0.8 * sCurve);
      shape.lineTo(px, h * t);
    }
    shape.lineTo(0, h * 1.04);
    for (let i = 1; i <= segs; i++) {
      const t = 1 - i / segs;
      const sCurve = 0.5 * (1 + Math.cos(t * Math.PI));
      const px = hw * (0.2 + 0.8 * sCurve);
      shape.lineTo(px, h * t);
    }
    shape.lineTo(hw, 0);
  } else if (style === 'neck') {
    const neckW = hw * 0.42;
    shape.lineTo(-hw, h * 0.24);
    shape.lineTo(-hw * 0.72, h * 0.44);
    shape.lineTo(-neckW, h * 0.56);
    shape.lineTo(-neckW, h * 0.92);
    shape.lineTo(0, h * 1.05);
    shape.lineTo(neckW, h * 0.92);
    shape.lineTo(neckW, h * 0.56);
    shape.lineTo(hw * 0.72, h * 0.44);
    shape.lineTo(hw, h * 0.24);
    shape.lineTo(hw, 0);
  } else {
    // Classic crow-stepped gable (`trapgevel`)
    const stepW = (hw * 0.82) / steps;
    const stepH = h / (steps + 0.4);
    for (let i = 0; i < steps; i++) {
      const sx = -hw + i * stepW;
      const sy = (i + 1) * stepH;
      shape.lineTo(sx, sy);
      shape.lineTo(sx + stepW, sy);
    }
    shape.lineTo(-hw + steps * stepW, h);
    shape.lineTo(hw - steps * stepW, h);
    for (let i = steps - 1; i >= 0; i--) {
      const sx = hw - i * stepW;
      const sy = (i + 1) * stepH;
      shape.lineTo(sx - stepW, sy);
      shape.lineTo(sx, sy);
    }
    shape.lineTo(hw, 0);
  }
  shape.closePath();

  const b = Math.min(0.016, depth * 0.16);
  const innerD = Math.max(0.01, depth - b * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerD,
    bevelEnabled: b > 0.002,
    bevelThickness: b,
    bevelSize: b * 0.45,
    bevelSegments: 1,
    curveSegments: 1,
  });
  geo.translate(0, 0, -innerD / 2);
  geo.computeVertexNormals();
  addShaded(g, geo, wallColor, { jitter: 0.03, aoBottom: 0.08, seed: seed + 1 });

  // Sandstone coping trim along steps or crest
  if (style === 'stepped') {
    const stepW = (hw * 0.82) / steps;
    const stepH = h / (steps + 0.4);
    for (let i = 0; i < steps; i++) {
      const sy = (i + 1) * stepH + 0.022;
      const cx = hw - (i + 0.5) * stepW;
      for (const side of [-1, 1]) {
        addBeveledBlock(g, stepW + 0.035, 0.046, depth + 0.048, trimColor, side * cx, sy, 0, {
          bevel: 0.008,
          seed: seed + 10 + i * 2 + (side > 0 ? 1 : 0),
        });
      }
    }
    const apexW = Math.max(0.14, w - steps * stepW * 2);
    addBeveledBlock(g, apexW + 0.05, 0.056, depth + 0.056, trimColor, 0, h + 0.028, 0, {
      bevel: 0.01,
      seed: seed + 30,
    });
  } else {
    addBeveledBlock(g, w * 0.44, 0.065, depth + 0.06, trimColor, 0, h * 0.98, 0, {
      bevel: 0.012,
      seed: seed + 31,
    });
    for (const side of [-1, 1]) {
      addShaded(g, new THREE.OctahedronGeometry(0.06, 0), trimColor, {
        x: side * hw * 0.58,
        y: h * 0.48,
        z: 0,
        seed: seed + 33 + side,
      });
    }
  }

  // Optional attic window / shutter opening
  if (windowColor !== undefined) {
    addWindow(g, {
      x: 0,
      y: h * 0.36,
      z: depth * 0.5 + 0.01,
      w: Math.min(w * 0.24, 0.28),
      h: Math.min(h * 0.34, 0.34),
      glowColor: windowColor,
      frameColor: trimColor,
      mullions: true,
    });
  }

  // Authentic projecting canal-house hoist beam & hook
  if (addHoistBeam) {
    addBeveledBlock(g, 0.06, 0.06, depth + 0.28, 0x3b2f28, 0, h * 0.82, depth * 0.5 + 0.1, {
      bevel: 0.008,
      seed: seed + 40,
    });
  }

  parent.add(g);
  return g;
}

/**
 * Multi-tiered steeply pitched Thai / Lanna / Southeast-Asian temple roof with gilded
 * bargeboards (`bai raka`) and soaring upturned `chofa` gable horn finials.
 */
export function addThaiTieredRoof(
  parent: THREE.Object3D,
  opts: {
    x?: number;
    y?: number;
    z?: number;
    rotY?: number;
    width: number;
    depth: number;
    height?: number;
    tiers?: number;
    roofColor: number;
    trimColor?: number;
    goldColor?: number;
    gableFillColor?: number;
    seed?: number;
  },
): THREE.Group {
  const {
    x = 0,
    y = 0,
    z = 0,
    rotY = 0,
    roofColor,
    trimColor = 0xc9532b,
    goldColor = 0xe4b242,
    gableFillColor = 0x9b2d22,
    seed = 420,
  } = opts;
  const w = Math.max(0.5, opts.width);
  const d = Math.max(0.5, opts.depth);
  const totalH = Math.max(0.5, opts.height ?? w * 0.85);
  const tiers = Math.max(2, Math.min(4, Math.round(opts.tiers ?? 3)));

  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  for (let t = 0; t < tiers; t++) {
    const frac = t / tiers;
    const tw = w * (1 - frac * 0.34);
    const td = d * (1 - frac * 0.2);
    const ty = totalH * frac * 0.44;
    const th = totalH * (0.58 - frac * 0.06);

    // Gable triangular fill on inner tiers
    const tri = new THREE.Shape();
    tri.moveTo(-tw * 0.48, 0);
    tri.lineTo(tw * 0.48, 0);
    tri.lineTo(0, th - 0.02);
    tri.closePath();
    const fillGeo = new THREE.ExtrudeGeometry(tri, {
      depth: Math.max(0.08, td - 0.08),
      bevelEnabled: false,
    });
    fillGeo.translate(0, ty, -(td - 0.08) / 2);
    addShaded(g, fillGeo, t === tiers - 1 ? goldColor : gableFillColor, {
      roughness: t === tiers - 1 ? 0.44 : 0.82,
      metalness: t === tiers - 1 ? 0.42 : 0.06,
      seed: seed + t * 10 + 1,
    });

    // Steep sweeping pitched roof slabs (two-segment curve per side: steep upper + flared lower eave)
    const halfW = tw * 0.56;
    const slopeLen = Math.hypot(halfW, th);
    const slopeAng = Math.atan2(th, halfW);
    for (const side of [-1, 1]) {
      addBeveledBlock(
        g,
        slopeLen,
        0.068,
        td + 0.14,
        t % 2 === 0 ? roofColor : trimColor,
        side * (halfW * 0.48),
        ty + th * 0.5,
        0,
        { bevel: 0.012, rz: side * -slopeAng, seed: seed + t * 10 + 3 + side },
      );
      // Flared upturned lower eave kick (`naga` tail)
      addBeveledBlock(
        g,
        halfW * 0.28,
        0.048,
        td + 0.18,
        goldColor,
        side * (halfW * 0.98),
        ty + 0.05,
        0,
        {
          bevel: 0.008,
          rz: side * 0.24,
          roughness: 0.42,
          metalness: 0.44,
          seed: seed + t * 10 + 5 + side,
        },
      );
      // Gilded front & rear bargeboard (`bai raka`) framing the steep gable
      for (const ez of [-(td * 0.5 + 0.065), td * 0.5 + 0.065]) {
        addBeveledBlock(
          g,
          slopeLen + 0.05,
          0.072,
          0.042,
          goldColor,
          side * (halfW * 0.48),
          ty + th * 0.52,
          ez,
          {
            bevel: 0.008,
            rz: side * -slopeAng,
            roughness: 0.4,
            metalness: 0.46,
            seed: seed + t * 10 + 7,
          },
        );
      }
    }

    // Gilded ridge spine
    addBeveledBlock(g, 0.075, 0.085, td + 0.18, goldColor, 0, ty + th + 0.03, 0, {
      bevel: 0.012,
      roughness: 0.38,
      metalness: 0.48,
      seed: seed + t * 10 + 9,
    });

    // Soaring upturned `chofa` horn finials on front & rear gable peaks
    const chofaScale = t === tiers - 1 ? 1.0 : 0.62;
    const chofaH = totalH * 0.36 * chofaScale;
    for (const dir of [-1, 1]) {
      const chG = new THREE.Group();
      chG.position.set(0, ty + th + 0.02, dir * (td * 0.5 + 0.08));
      chG.rotation.x = dir * 0.28;
      const hornGeo = loftProfile(
        [
          { y: 0, rx: 0.055 * chofaScale, rz: 0.065 * chofaScale },
          { y: chofaH * 0.45, rx: 0.036 * chofaScale, rz: 0.046 * chofaScale, oz: dir * 0.04 },
          {
            y: chofaH,
            rx: 0.012 * chofaScale,
            rz: 0.014 * chofaScale,
            oz: dir * 0.11 * chofaScale,
          },
        ],
        5,
      );
      addShaded(chG, hornGeo, goldColor, {
        roughness: 0.35,
        metalness: 0.54,
        seed: seed + 60 + t * 2 + dir,
      });
      g.add(chG);
    }
  }

  parent.add(g);
  return g;
}

/**
 * Steep Nordic / Borgund stave-church shingle A-frame roof with crossed bargeboards,
 * timber ridge cresting, and sculpted carved Viking dragon-head ridge finials.
 */
export function addStaveRoof(
  parent: THREE.Object3D,
  opts: {
    x?: number;
    y?: number;
    z?: number;
    rotY?: number;
    width: number;
    depth: number;
    height?: number;
    roofColor: number;
    timberColor?: number;
    accentColor?: number;
    tiers?: number;
    hasDragons?: boolean;
    seed?: number;
  },
): THREE.Group {
  const {
    x = 0,
    y = 0,
    z = 0,
    rotY = 0,
    roofColor,
    timberColor = 0x3b2a22,
    accentColor = 0x8f432b,
    hasDragons = true,
    seed = 450,
  } = opts;
  const w = Math.max(0.5, opts.width);
  const d = Math.max(0.5, opts.depth);
  const h = Math.max(0.6, opts.height ?? w * 1.12);
  const tiers = Math.max(1, Math.min(2, Math.round(opts.tiers ?? 1)));

  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  for (let tier = 0; tier < tiers; tier++) {
    const scale = tier === 0 ? 1 : 0.64;
    const tw = w * scale;
    const td = d * (tier === 0 ? 1 : 0.78);
    const ty = tier === 0 ? 0 : h * 0.44;
    const th = h * (tier === 0 ? 0.72 : 0.62);

    // Solid dark-tarred gable triangle fill
    const tri = new THREE.Shape();
    tri.moveTo(-tw * 0.49, 0);
    tri.lineTo(tw * 0.49, 0);
    tri.lineTo(0, th - 0.02);
    tri.closePath();
    const fillGeo = new THREE.ExtrudeGeometry(tri, {
      depth: Math.max(0.08, td - 0.06),
      bevelEnabled: false,
    });
    fillGeo.translate(0, ty, -(td - 0.06) / 2);
    addShaded(g, fillGeo, timberColor, { jitter: 0.035, seed: seed + tier * 20 + 1 });

    // Steeply pitched shingle slopes + layered horizontal shingle lap strips
    const overW = tw * 0.56;
    const slopeLen = Math.hypot(overW, th);
    const angle = Math.atan2(th, overW);
    for (const side of [-1, 1]) {
      addBeveledBlock(
        g,
        slopeLen,
        0.075,
        td + 0.16,
        roofColor,
        side * (overW * 0.48),
        ty + th * 0.5,
        0,
        { bevel: 0.012, rz: side * -angle, seed: seed + tier * 20 + 4 + side },
      );
      // 3 crisp horizontal shingle overlap shadow bands
      for (let lap = 0; lap < 3; lap++) {
        const u = (lap + 0.6) / 3.4;
        addBeveledBlock(
          g,
          0.042,
          0.04,
          td + 0.18,
          timberColor,
          side * (overW * (1 - u)),
          ty + th * u + 0.02,
          0,
          { bevel: 0.005, rz: side * -angle, seed: seed + tier * 20 + 10 + lap },
        );
      }
      // Crossed scissor bargeboards on front & rear gables
      for (const ez of [-(td * 0.5 + 0.07), td * 0.5 + 0.07]) {
        addBeveledBlock(
          g,
          slopeLen + 0.12,
          0.08,
          0.044,
          timberColor,
          side * (overW * 0.45),
          ty + th * 0.54,
          ez,
          { bevel: 0.008, rz: side * -angle, seed: seed + tier * 20 + 15 },
        );
      }
    }

    // Carved ridge spine + openwork sawtooth cresting
    addBeveledBlock(g, 0.085, 0.095, td + 0.2, timberColor, 0, ty + th + 0.04, 0, {
      bevel: 0.012,
      seed: seed + tier * 20 + 18,
    });
    const crestCount = Math.max(3, Math.round(td / 0.26));
    for (let c = 0; c < crestCount; c++) {
      const cz = -td * 0.4 + (crestCount === 1 ? 0 : (c / (crestCount - 1)) * td * 0.8);
      addShaded(g, new THREE.OctahedronGeometry(0.048, 0), accentColor, {
        y: ty + th + 0.12,
        z: cz,
        seed: seed + 50 + c,
      });
    }

    // Carved Viking dragon-head ridge finials sweeping out from both gable peaks
    if (hasDragons) {
      const dScale = tier === tiers - 1 ? 1 : 0.72;
      for (const dir of [-1, 1]) {
        const dg = new THREE.Group();
        dg.position.set(0, ty + th + 0.05, dir * (td * 0.5 + 0.09));
        // Sweeping curved dragon neck
        const neckGeo = loftProfile(
          [
            { y: 0, rx: 0.045 * dScale, rz: 0.055 * dScale },
            { y: 0.14 * dScale, rx: 0.036 * dScale, rz: 0.048 * dScale, oz: dir * 0.09 * dScale },
            { y: 0.28 * dScale, rx: 0.03 * dScale, rz: 0.04 * dScale, oz: dir * 0.16 * dScale },
          ],
          5,
        );
        addShaded(dg, neckGeo, timberColor, { seed: seed + 70 + dir });
        // Dragon snout + pointed crest horn
        addBeveledBlock(
          dg,
          0.055 * dScale,
          0.055 * dScale,
          0.16 * dScale,
          accentColor,
          0,
          0.3 * dScale,
          dir * 0.22 * dScale,
          { bevel: 0.008, rx: dir * -0.25, seed: seed + 74 + dir },
        );
        addShaded(dg, new THREE.ConeGeometry(0.024 * dScale, 0.12 * dScale, 4), accentColor, {
          y: 0.36 * dScale,
          z: dir * 0.12 * dScale,
          rx: dir * -0.5,
          seed: seed + 78 + dir,
        });
        g.add(dg);
      }
    }
  }

  parent.add(g);
  return g;
}

/**
 * Faceted Second-Empire / Parisian steep mansard roof with hip ribs, miniature
 * pedimented dormers, and wrought-iron deck cresting.
 */
export function addMansardRoof(
  parent: THREE.Object3D,
  opts: {
    x?: number;
    y?: number;
    z?: number;
    rotY?: number;
    width: number;
    depth: number;
    height?: number;
    roofColor: number;
    trimColor?: number;
    ironColor?: number;
    dormers?: number;
    windowGlowColor?: number;
    seed?: number;
  },
): THREE.Group {
  const {
    x = 0,
    y = 0,
    z = 0,
    rotY = 0,
    roofColor,
    trimColor = 0xe8dfd0,
    ironColor = 0x2f3540,
    dormers = 2,
    windowGlowColor = 0xffd178,
    seed = 480,
  } = opts;
  const w = Math.max(0.5, opts.width);
  const d = Math.max(0.5, opts.depth);
  const h = Math.max(0.35, opts.height ?? Math.min(w, d) * 0.54);

  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  // Molded lower stone cornice apron
  addBeveledBlock(g, w * 1.05, 0.085, d * 1.05, trimColor, 0, 0.042, 0, {
    bevel: 0.015,
    seed: seed + 1,
  });

  // Steep faceted mansard skirt (4-sided rectangular loft with slight bellcast concavity)
  const diagX = w * 0.72;
  const diagZ = d * 0.72;
  const mansardGeo = loftProfile(
    [
      { y: 0.08, rx: diagX, rz: diagZ },
      { y: h * 0.42, rx: diagX * 0.87, rz: diagZ * 0.87 },
      { y: h * 0.82, rx: diagX * 0.73, rz: diagZ * 0.73 },
      { y: h, rx: diagX * 0.56, rz: diagZ * 0.56 },
    ],
    4,
    { angleOffset: Math.PI / 4 },
  );
  addShaded(g, mansardGeo, roofColor, {
    jitter: 0.032,
    aoBottom: 0.11,
    topLift: 0.06,
    seed: seed + 2,
  });

  // Upper deck cornice lip
  const deckW = w * 0.74;
  const deckD = d * 0.74;
  addBeveledBlock(g, deckW, 0.05, deckD, trimColor, 0, h * 0.84, 0, {
    bevel: 0.01,
    seed: seed + 4,
  });

  // Wrought-iron roof cresting rails & corner pinnacles around upper deck
  const ironH = Math.max(0.11, h * 0.22);
  const crestY = h * 0.87 + ironH * 0.5;
  const hwDeck = deckW * 0.46;
  const hdDeck = deckD * 0.46;
  for (const sz of [-hdDeck, hdDeck]) {
    addBeveledBlock(g, deckW * 0.92, 0.026, 0.026, ironColor, 0, h * 0.87 + ironH, sz, {
      bevel: 0.004,
      roughness: 0.5,
      metalness: 0.45,
      seed: seed + 10,
    });
  }
  for (const sx of [-hwDeck, hwDeck]) {
    addBeveledBlock(g, 0.026, 0.026, deckD * 0.92, ironColor, sx, h * 0.87 + ironH, 0, {
      bevel: 0.004,
      roughness: 0.5,
      metalness: 0.45,
      seed: seed + 11,
    });
  }
  for (const [cx, cz] of [
    [-hwDeck, -hdDeck],
    [hwDeck, -hdDeck],
    [-hwDeck, hdDeck],
    [hwDeck, hdDeck],
  ]) {
    addShaded(g, new THREE.CylinderGeometry(0.018, 0.024, ironH * 1.2, 5), ironColor, {
      x: cx,
      y: crestY,
      z: cz,
      roughness: 0.48,
      metalness: 0.48,
      seed: seed + 14,
    });
    addShaded(g, new THREE.ConeGeometry(0.028, 0.08, 4), ironColor, {
      x: cx,
      y: h * 0.87 + ironH * 1.25,
      z: cz,
      roughness: 0.46,
      metalness: 0.52,
      seed: seed + 15,
    });
  }

  // Optional pedimented miniature dormer windows on front & rear faces
  const dormerCount = Math.max(0, Math.round(dormers));
  if (dormerCount > 0) {
    const dormW = Math.min(0.24, (w * 0.65) / dormerCount);
    const dormH = Math.min(0.28, h * 0.56);
    for (const dir of [-1, 1]) {
      for (let i = 0; i < dormerCount; i++) {
        const u = dormerCount === 1 ? 0 : i / (dormerCount - 1) - 0.5;
        const dx = u * w * 0.52;
        const dz = dir * (d * 0.44);
        const dg = new THREE.Group();
        dg.position.set(dx, h * 0.36, dz);
        dg.rotation.y = dir > 0 ? 0 : Math.PI;
        addBeveledBlock(dg, dormW, dormH, 0.16, trimColor, 0, 0, 0, {
          bevel: 0.01,
          seed: seed + 30 + i,
        });
        addMesh(
          dg,
          new THREE.BoxGeometry(dormW * 0.62, dormH * 0.66, 0.025),
          emissiveGlow(windowGlowColor, 1.0),
          0,
          -0.01,
          0.08,
          false,
          false,
        );
        // Triangular pediment hood
        addShaded(dg, new THREE.ConeGeometry(dormW * 0.72, dormH * 0.36, 4), ironColor, {
          y: dormH * 0.65,
          ry: Math.PI / 4,
          seed: seed + 40 + i,
        });
        g.add(dg);
      }
    }
  }

  parent.add(g);
  return g;
}

/**
 * Classic North American / Dutch harvest barn two-slope gambrel roof with pentagonal
 * gable fill, contrasting bargeboards, and optional louvered ridge ventilator cupola.
 */
export function addGambrelRoof(
  parent: THREE.Object3D,
  opts: {
    x?: number;
    y?: number;
    z?: number;
    rotY?: number;
    width: number;
    depth: number;
    height?: number;
    roofColor: number;
    trimColor?: number;
    wallFillColor?: number;
    hasCupola?: boolean;
    cupolaColor?: number;
    seed?: number;
  },
): THREE.Group {
  const {
    x = 0,
    y = 0,
    z = 0,
    rotY = 0,
    roofColor,
    trimColor = 0xf4efe6,
    wallFillColor = 0xa9382b,
    hasCupola = true,
    cupolaColor = trimColor,
    seed = 510,
  } = opts;
  const w = Math.max(0.5, opts.width);
  const d = Math.max(0.5, opts.depth);
  const h = Math.max(0.45, opts.height ?? w * 0.66);

  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const hw = w * 0.5;
  const knX = hw * 0.66; // Gambrel knee horizontal offset
  const knY = h * 0.62; // Gambrel knee vertical height

  // Pentagonal gable wall fill
  const pent = new THREE.Shape();
  pent.moveTo(-hw, 0);
  pent.lineTo(-knX, knY);
  pent.lineTo(0, h - 0.02);
  pent.lineTo(knX, knY);
  pent.lineTo(hw, 0);
  pent.closePath();
  const fillGeo = new THREE.ExtrudeGeometry(pent, {
    depth: Math.max(0.08, d - 0.04),
    bevelEnabled: false,
  });
  fillGeo.translate(0, 0, -(d - 0.04) / 2);
  addShaded(g, fillGeo, wallFillColor, { jitter: 0.026, seed: seed + 1 });

  // Lower steep slopes + upper gentle slopes on both sides
  const eaveX = hw + 0.1;
  const lowerLen = Math.hypot(eaveX - knX, knY);
  const lowerAng = Math.atan2(knY, eaveX - knX);
  const upperLen = Math.hypot(knX, h - knY) + 0.04;
  const upperAng = Math.atan2(h - knY, knX);

  for (const side of [-1, 1]) {
    addBeveledBlock(
      g,
      lowerLen,
      0.075,
      d + 0.18,
      roofColor,
      side * ((eaveX + knX) * 0.5),
      knY * 0.5,
      0,
      { bevel: 0.012, rz: side * -lowerAng, seed: seed + 4 + side },
    );
    addBeveledBlock(
      g,
      upperLen,
      0.075,
      d + 0.18,
      roofColor,
      side * (knX * 0.5),
      (knY + h) * 0.5,
      0,
      { bevel: 0.012, rz: side * -upperAng, seed: seed + 8 + side },
    );

    // Contrasting white/timber bargeboard trim on front & rear gable edges
    for (const ez of [-(d * 0.5 + 0.085), d * 0.5 + 0.085]) {
      addBeveledBlock(
        g,
        lowerLen + 0.02,
        0.082,
        0.04,
        trimColor,
        side * ((eaveX + knX) * 0.5),
        knY * 0.5,
        ez,
        { bevel: 0.006, rz: side * -lowerAng, seed: seed + 14 + side },
      );
      addBeveledBlock(
        g,
        upperLen + 0.02,
        0.082,
        0.04,
        trimColor,
        side * (knX * 0.5),
        (knY + h) * 0.5,
        ez,
        { bevel: 0.006, rz: side * -upperAng, seed: seed + 18 + side },
      );
    }
  }

  // Molded ridge beam cap
  addBeveledBlock(g, 0.095, 0.085, d + 0.22, trimColor, 0, h + 0.03, 0, {
    bevel: 0.012,
    seed: seed + 22,
  });

  // Optional louvered ridge ventilator cupola + weathervane spire
  if (hasCupola) {
    const cw = Math.min(0.42, w * 0.26);
    const ch = Math.min(0.36, h * 0.42);
    addBeveledBlock(g, cw, ch * 0.3, cw, cupolaColor, 0, h + ch * 0.14, 0, {
      bevel: 0.01,
      seed: seed + 30,
    });
    addBeveledBlock(g, cw * 0.86, ch * 0.65, cw * 0.86, wallFillColor, 0, h + ch * 0.56, 0, {
      bevel: 0.01,
      seed: seed + 31,
    });
    addShaded(g, new THREE.ConeGeometry(cw * 0.78, ch * 0.52, 4), roofColor, {
      y: h + ch * 1.12,
      ry: Math.PI / 4,
      seed: seed + 32,
    });
    addShaded(g, new THREE.CylinderGeometry(0.012, 0.016, ch * 0.55, 5), 0x3b3532, {
      y: h + ch * 1.52,
      seed: seed + 33,
    });
  }

  parent.add(g);
  return g;
}

/**
 * Crisp pierced circular Suzhou moon-gate wall (`ExtrudeGeometry` with circular cutout,
 * sculpted stone surround ring, threshold sill, and optional tiled coping ridge).
 */
export function addMoonGate(
  parent: THREE.Object3D,
  opts: {
    x?: number;
    y?: number;
    z?: number;
    rotY?: number;
    width: number;
    height: number;
    depth?: number;
    openingRadius?: number;
    wallColor?: number;
    rimColor?: number;
    tileColor?: number;
    hasTileCoping?: boolean;
    seed?: number;
  },
): THREE.Group {
  const {
    x = 0,
    y = 0,
    z = 0,
    rotY = 0,
    wallColor = 0xf2ece1,
    rimColor = 0x7d7a74,
    tileColor = 0x3c434d,
    hasTileCoping = true,
    seed = 540,
  } = opts;
  const w = Math.max(0.7, opts.width);
  const h = Math.max(0.7, opts.height);
  const depth = Math.max(0.1, opts.depth ?? 0.22);
  const hw = w / 2;

  const maxR = Math.min(hw - 0.14, h * 0.42);
  const rOpen = Math.max(0.16, Math.min(opts.openingRadius ?? maxR * 0.88, maxR));
  const cy = Math.max(rOpen + 0.09, Math.min(h - rOpen - 0.14, rOpen + 0.11));

  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  // Outer garden wall rectangle with circular moon-gate hole
  const wallShape = new THREE.Shape();
  wallShape.moveTo(-hw, 0);
  wallShape.lineTo(hw, 0);
  wallShape.lineTo(hw, h);
  wallShape.lineTo(-hw, h);
  wallShape.closePath();

  const hole = new THREE.Path();
  const segs = 16;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const px = Math.cos(a) * rOpen;
    const py = cy + Math.sin(a) * rOpen;
    if (i === 0) hole.moveTo(px, py);
    else hole.lineTo(px, py);
  }
  wallShape.holes.push(hole);

  const b = Math.min(0.016, depth * 0.15);
  const innerD = Math.max(0.01, depth - b * 2);
  const wallGeo = new THREE.ExtrudeGeometry(wallShape, {
    depth: innerD,
    bevelEnabled: b > 0.002,
    bevelThickness: b,
    bevelSize: b * 0.45,
    bevelSegments: 1,
    curveSegments: 1,
  });
  wallGeo.translate(0, 0, -innerD / 2);
  wallGeo.computeVertexNormals();
  addShaded(g, wallGeo, wallColor, { jitter: 0.024, aoBottom: 0.09, seed: seed + 1 });

  // Carved stone circular rim ring framing both sides of the aperture
  const rimW = Math.min(0.085, (hw - rOpen) * 0.42);
  const outerRim = new THREE.Shape();
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const px = Math.cos(a) * (rOpen + rimW);
    const py = cy + Math.sin(a) * (rOpen + rimW);
    if (i === 0) outerRim.moveTo(px, py);
    else outerRim.lineTo(px, py);
  }
  const innerRim = new THREE.Path();
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const px = Math.cos(a) * (rOpen - 0.004);
    const py = cy + Math.sin(a) * (rOpen - 0.004);
    if (i === 0) innerRim.moveTo(px, py);
    else innerRim.lineTo(px, py);
  }
  outerRim.holes.push(innerRim);
  const rimGeo = new THREE.ExtrudeGeometry(outerRim, {
    depth: depth + 0.04,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.008,
    bevelSegments: 1,
    curveSegments: 1,
  });
  rimGeo.translate(0, 0, -(depth + 0.04) / 2);
  rimGeo.computeVertexNormals();
  addShaded(g, rimGeo, rimColor, { jitter: 0.03, seed: seed + 4 });

  // Low stone garden threshold step inside sill
  addBeveledBlock(g, rOpen * 1.15, 0.08, depth + 0.18, rimColor, 0, 0.04, 0, {
    bevel: 0.012,
    seed: seed + 6,
  });

  // Optional dark Chinese ceramic tiled wall coping roof
  if (hasTileCoping) {
    addBeveledBlock(g, w + 0.14, 0.06, depth + 0.18, tileColor, 0, h + 0.03, 0, {
      bevel: 0.012,
      seed: seed + 10,
    });
    addBeveledBlock(g, w + 0.08, 0.075, depth * 0.55, tileColor, 0, h + 0.085, 0, {
      bevel: 0.014,
      seed: seed + 11,
    });
  }

  parent.add(g);
  return g;
}

/**
 * Slender Islamic/Ottoman octagonal or cylindrical minaret tower with chamfered square plinth,
 * corbelled gallery balconies (`sherefe`), recessed lantern arcade, pointed cap, and crescent finial.
 */
export function addMinaret(
  parent: THREE.Object3D,
  opts: {
    x?: number;
    y?: number;
    z?: number;
    radius?: number;
    height: number;
    sides?: number;
    shaftColor: number;
    trimColor?: number;
    capColor?: number;
    goldColor?: number;
    balconies?: number;
    seed?: number;
  },
): THREE.Group {
  const {
    x = 0,
    y = 0,
    z = 0,
    shaftColor,
    trimColor = shiftHexLightness(shaftColor, -0.07),
    capColor = 0x45586b,
    goldColor = 0xdba43d,
    seed = 570,
  } = opts;
  const r = Math.max(0.1, opts.radius ?? 0.2);
  const totalH = Math.max(1.0, opts.height);
  const sides = Math.max(6, Math.round(opts.sides ?? 8));
  const balconies = Math.max(1, Math.min(3, Math.round(opts.balconies ?? 1)));

  const g = new THREE.Group();
  g.position.set(x, y, z);

  // Square plinth + octagonal transition collar
  const baseH = totalH * 0.14;
  addBeveledBlock(g, r * 2.45, baseH, r * 2.45, trimColor, 0, baseH * 0.5, 0, {
    bevel: Math.min(0.02, r * 0.12),
    seed: seed + 1,
  });
  addShaded(g, new THREE.CylinderGeometry(r * 1.06, r * 1.38, baseH * 0.45, sides), trimColor, {
    y: baseH + baseH * 0.22,
    seed: seed + 2,
  });

  // Slender tapered octagonal/cylindrical shaft
  const shaftStart = baseH * 1.35;
  const shaftH = totalH * 0.62;
  const shaftGeo = loftProfile(
    [
      { y: shaftStart, rx: r * 1.04, rz: r * 1.04 },
      { y: shaftStart + shaftH * 0.55, rx: r * 0.94, rz: r * 0.94 },
      { y: shaftStart + shaftH, rx: r * 0.84, rz: r * 0.84 },
    ],
    sides,
  );
  addShaded(g, shaftGeo, shaftColor, { jitter: 0.028, aoBottom: 0.1, seed: seed + 4 });

  // Corbelled muqarnas gallery balconies (`sherefe`)
  for (let b = 0; b < balconies; b++) {
    const frac = balconies === 1 ? 0.84 : 0.48 + (b / (balconies - 1)) * 0.42;
    const by = shaftStart + shaftH * frac;
    const localR = r * (1.04 - frac * 0.2);
    // Stepped corbel under-ledge
    addShaded(
      g,
      new THREE.CylinderGeometry(localR * 1.44, localR * 1.02, r * 0.48, sides),
      trimColor,
      {
        y: by - r * 0.18,
        seed: seed + 10 + b * 3,
      },
    );
    // Carved balcony parapet ring
    addShaded(
      g,
      new THREE.CylinderGeometry(localR * 1.46, localR * 1.42, r * 0.36, sides),
      shaftColor,
      { y: by + r * 0.2, seed: seed + 11 + b * 3 },
    );
    addShaded(
      g,
      new THREE.CylinderGeometry(localR * 1.5, localR * 1.48, r * 0.1, sides),
      trimColor,
      { y: by + r * 0.4, seed: seed + 12 + b * 3 },
    );
  }

  // Upper lantern drum + steep pencil/conical cap + gilded crescent finial
  const capStart = shaftStart + shaftH;
  const capH = totalH * 0.24;
  addShaded(g, new THREE.CylinderGeometry(r * 0.86, r * 0.9, r * 0.22, sides), trimColor, {
    y: capStart + r * 0.1,
    seed: seed + 30,
  });
  addShaded(g, new THREE.ConeGeometry(r * 0.86, capH, sides), capColor, {
    y: capStart + r * 0.18 + capH * 0.5,
    roughness: 0.65,
    metalness: 0.18,
    seed: seed + 32,
  });
  addArchitecturalFinial(g, capStart + r * 0.18 + capH, 'crescent', r * 1.35, goldColor, seed + 40);

  parent.add(g);
  return g;
}

/**
 * Recessed reflective low-poly water basin (`rect` | `round` | `octagonal`) with sculpted
 * stone coping rim, recessed dark floor, and subtle faceted specular sheen ripples.
 */
export function addWaterPool(
  parent: THREE.Object3D,
  opts: {
    x?: number;
    y?: number;
    z?: number;
    rotY?: number;
    width: number;
    depth: number;
    shape?: 'rect' | 'round' | 'octagonal';
    waterColor?: number;
    copingColor?: number;
    basinColor?: number;
    copingHeight?: number;
    seed?: number;
  },
): THREE.Group {
  const {
    x = 0,
    y = 0,
    z = 0,
    rotY = 0,
    shape = 'rect',
    waterColor = 0x4ca6c4,
    copingColor = 0xe3d8c5,
    basinColor = 0x265466,
    seed = 600,
  } = opts;
  const w = Math.max(0.36, opts.width);
  const d = Math.max(0.36, opts.depth);
  const copingH = Math.max(0.05, opts.copingHeight ?? 0.11);
  const rimT = Math.min(0.14, Math.min(w, d) * 0.14);

  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  if (shape === 'round' || shape === 'octagonal') {
    const segs = shape === 'octagonal' ? 8 : 14;
    const rx = w * 0.5;
    const rz = d * 0.5;
    const outer = new THREE.Shape();
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2 + (shape === 'octagonal' ? Math.PI / 8 : 0);
      const px = Math.cos(a) * rx;
      const py = Math.sin(a) * rz;
      if (i === 0) outer.moveTo(px, py);
      else outer.lineTo(px, py);
    }
    const inner = new THREE.Path();
    const irx = Math.max(0.12, rx - rimT);
    const irz = Math.max(0.12, rz - rimT);
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2 + (shape === 'octagonal' ? Math.PI / 8 : 0);
      const px = Math.cos(a) * irx;
      const py = Math.sin(a) * irz;
      if (i === 0) inner.moveTo(px, py);
      else inner.lineTo(px, py);
    }
    outer.holes.push(inner);

    const copingGeo = new THREE.ExtrudeGeometry(outer, {
      depth: copingH,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.012,
      bevelSegments: 1,
      curveSegments: 1,
    });
    copingGeo.rotateX(-Math.PI / 2);
    addShaded(g, copingGeo, copingColor, { jitter: 0.03, seed: seed + 1 });

    // Recessed floor
    const floorGeo = new THREE.CylinderGeometry(irx, irx, 0.03, segs);
    floorGeo.scale(1, 1, irz / irx);
    addShaded(g, floorGeo, basinColor, { y: 0.015, seed: seed + 2 });

    // Faceted low-poly water surface with subtle organic facet glint
    const waterGeo = new THREE.CylinderGeometry(irx * 0.99, irx * 0.99, 0.032, segs);
    waterGeo.scale(1, 1, irz / irx);
    displaceWatertight(waterGeo, {
      ampY: 0.008,
      seed: seed + 5,
      mask: (_vx, vy) => (vy > 0 ? 1 : 0),
    });
    addShaded(g, waterGeo, waterColor, {
      y: copingH * 0.62,
      roughness: 0.16,
      metalness: 0.22,
      jitter: 0.045,
      aoBottom: 0.04,
      topLift: 0.1,
      seed: seed + 6,
      castShadow: false,
    });
  } else {
    // Rectangular pool: 4 beveled stone coping curbs + recessed floor + subdivided faceted water
    addBeveledBlock(g, w, copingH, rimT, copingColor, 0, copingH * 0.5, -(d * 0.5 - rimT * 0.5), {
      bevel: 0.012,
      seed: seed + 1,
    });
    addBeveledBlock(g, w, copingH, rimT, copingColor, 0, copingH * 0.5, d * 0.5 - rimT * 0.5, {
      bevel: 0.012,
      seed: seed + 2,
    });
    const innerD = Math.max(0.12, d - rimT * 2);
    const innerW = Math.max(0.12, w - rimT * 2);
    addBeveledBlock(
      g,
      rimT,
      copingH,
      innerD,
      copingColor,
      -(w * 0.5 - rimT * 0.5),
      copingH * 0.5,
      0,
      {
        bevel: 0.012,
        seed: seed + 3,
      },
    );
    addBeveledBlock(g, rimT, copingH, innerD, copingColor, w * 0.5 - rimT * 0.5, copingH * 0.5, 0, {
      bevel: 0.012,
      seed: seed + 4,
    });

    // Recessed floor
    addShaded(g, new THREE.BoxGeometry(innerW, 0.03, innerD), basinColor, {
      y: 0.015,
      seed: seed + 5,
      castShadow: false,
    });

    // Subdivided faceted water sheet with subtle low-poly ripple facets
    const segX = Math.max(3, Math.min(8, Math.round(innerW * 3)));
    const segZ = Math.max(3, Math.min(8, Math.round(innerD * 3)));
    const waterGeo = new THREE.BoxGeometry(innerW * 0.99, 0.03, innerD * 0.99, segX, 1, segZ);
    displaceWatertight(waterGeo, {
      ampY: 0.009,
      seed: seed + 8,
      mask: (_vx, vy) => (vy > 0 ? 1 : 0),
    });
    addShaded(g, waterGeo, waterColor, {
      y: copingH * 0.64,
      roughness: 0.16,
      metalness: 0.22,
      jitter: 0.05,
      aoBottom: 0.03,
      topLift: 0.11,
      seed: seed + 9,
      castShadow: false,
    });
  }

  // Subtle translucent specular sheen bars across the water surface
  const sheenMat = new THREE.MeshBasicMaterial({
    color: 0xe6f9ff,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  for (let i = 0; i < 3; i++) {
    const sw = Math.max(0.12, (w - rimT * 2) * (0.26 - i * 0.05));
    const sx = (i - 1) * (w - rimT * 2) * 0.22;
    const sz = ((i % 2) * 2 - 1) * (d - rimT * 2) * 0.16;
    addMesh(
      g,
      new THREE.BoxGeometry(sw, 0.008, 0.035),
      sheenMat,
      sx,
      copingH * 0.64 + 0.022,
      sz,
      false,
      false,
    );
  }

  parent.add(g);
  return g;
}

/**
 * Curved humped stone or timber footbridge along the X axis with arched spandrels,
 * stepped ascending/descending deck treads, and curved side balustrades.
 */
export function addBridgeArch(
  parent: THREE.Object3D,
  opts: {
    x?: number;
    y?: number;
    z?: number;
    rotY?: number;
    span: number;
    width?: number;
    archHeight?: number;
    style?: 'stone' | 'timber';
    deckColor?: number;
    railColor?: number;
    accentColor?: number;
    steps?: number;
    seed?: number;
  },
): THREE.Group {
  const {
    x = 0,
    y = 0,
    z = 0,
    rotY = 0,
    style = 'stone',
    deckColor = style === 'timber' ? 0x8f5638 : 0xe4dac8,
    railColor = style === 'timber' ? 0xb83b2b : 0xd3c7b2,
    accentColor = 0xdba43d,
    seed = 630,
  } = opts;
  const span = Math.max(0.6, opts.span);
  const w = Math.max(0.28, opts.width ?? 0.64);
  const archH = Math.max(0.12, opts.archHeight ?? span * 0.24);
  const steps = Math.max(5, Math.round(opts.steps ?? 9));

  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const archY = (u: number) => archH * (1 - Math.pow(2 * u - 1, 2));

  // Curved side arch spandrel beams (extruded curved ribbon)
  const spandrelShape = new THREE.Shape();
  const segs = 12;
  const halfSpan = span * 0.5;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const px = -halfSpan + u * span;
    const py = archY(u) + 0.08;
    if (i === 0) spandrelShape.moveTo(px, py);
    else spandrelShape.lineTo(px, py);
  }
  for (let i = segs; i >= 0; i--) {
    const u = i / segs;
    const px = -halfSpan + u * span;
    const thickness = style === 'stone' ? 0.14 + Math.pow(2 * u - 1, 2) * 0.12 : 0.095;
    const py = Math.max(0, archY(u) + 0.08 - thickness);
    spandrelShape.lineTo(px, py);
  }
  spandrelShape.closePath();

  const beamDepth = style === 'stone' ? w : 0.09;
  const offsets = style === 'stone' ? [0] : [-(w * 0.44), w * 0.44];
  offsets.forEach((oz, oi) => {
    const bGeo = new THREE.ExtrudeGeometry(spandrelShape, {
      depth: beamDepth,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.008,
      bevelSegments: 1,
      curveSegments: 1,
    });
    bGeo.translate(0, 0, -beamDepth / 2);
    bGeo.computeVertexNormals();
    addShaded(g, bGeo, style === 'stone' ? deckColor : railColor, {
      z: oz,
      jitter: 0.03,
      seed: seed + 1 + oi,
    });
  });

  // Stepped ascending/descending deck treads following the hump
  const stepW = span / steps;
  for (let i = 0; i < steps; i++) {
    const u = (i + 0.5) / steps;
    const px = -halfSpan + u * span;
    const py = archY(u) + 0.075;
    addBeveledBlock(g, stepW * 1.06, 0.065, w * 0.96, deckColor, px, py, 0, {
      bevel: 0.008,
      seed: seed + 10 + i,
    });
  }

  // Curved side balustrades with stanchions, sloped rail segments & end newel posts
  const railH = Math.max(0.18, Math.min(0.32, archH * 0.65));
  const postCount = Math.max(5, Math.min(9, steps));
  for (const side of [-1, 1]) {
    const rz = side * (w * 0.46);
    const postPts: { x: number; y: number }[] = [];
    for (let i = 0; i < postCount; i++) {
      const u = i / (postCount - 1);
      const px = -halfSpan + u * span;
      const py = archY(u) + 0.09;
      const isEnd = i === 0 || i === postCount - 1;
      const pw = isEnd ? 0.075 : 0.044;
      const ph = isEnd ? railH + 0.07 : railH;
      addBeveledBlock(g, pw, ph, pw, railColor, px, py + ph * 0.5, rz, {
        bevel: 0.007,
        seed: seed + 30 + i,
      });
      if (isEnd) {
        addShaded(g, new THREE.OctahedronGeometry(0.045, 0), accentColor, {
          x: px,
          y: py + ph + 0.03,
          z: rz,
          roughness: 0.4,
          metalness: 0.48,
          seed: seed + 50 + i,
        });
      }
      postPts.push({ x: px, y: py + railH });
    }
    // Connect adjacent post tops with pitched handrail bars
    for (let i = 0; i < postPts.length - 1; i++) {
      const a = postPts[i];
      const b = postPts[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      if (len < 0.01) continue;
      addBeveledBlock(
        g,
        len + 0.02,
        0.045,
        0.056,
        railColor,
        (a.x + b.x) * 0.5,
        (a.y + b.y) * 0.5,
        rz,
        { bevel: 0.007, rz: Math.atan2(dy, dx), seed: seed + 60 + i },
      );
    }
  }

  parent.add(g);
  return g;
}

export type SpokedWheelStyle = 'waterwheel' | 'windmill' | 'prayer';

/**
 * Axle-centered sculpted timber waterwheel, Dutch windmill sail rotor, or ceremonial
 * spoked wheel. Returns `THREE.Group` ready for continuous spin via `wheel.rotation.z`.
 */
export function addSpokedWheel(
  parent: THREE.Object3D,
  opts: {
    x?: number;
    y?: number;
    z?: number;
    rotY?: number;
    radius: number;
    spokes?: number;
    style?: SpokedWheelStyle;
    woodColor?: number;
    rimColor?: number;
    sailColor?: number;
    hubColor?: number;
    seed?: number;
  },
): THREE.Group {
  const {
    x = 0,
    y = 0,
    z = 0,
    rotY = 0,
    style = 'waterwheel',
    woodColor = 0x7a5036,
    rimColor = 0x5c3b28,
    sailColor = 0xf4ecd8,
    hubColor = 0xd49d42,
    seed = 660,
  } = opts;
  const r = Math.max(0.25, opts.radius);
  const defaultSpokes = style === 'windmill' ? 4 : 8;
  const spokes = Math.max(4, Math.round(opts.spokes ?? defaultSpokes));

  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  // Central sculpted timber axle hub & iron/brass cap
  const hubGeo = new THREE.CylinderGeometry(r * 0.14, r * 0.16, r * 0.34, 8);
  hubGeo.rotateX(Math.PI / 2);
  addShaded(g, hubGeo, woodColor, { seed: seed + 1 });

  const capGeo = new THREE.CylinderGeometry(r * 0.09, r * 0.11, r * 0.39, 8);
  capGeo.rotateX(Math.PI / 2);
  addShaded(g, capGeo, hubColor, { roughness: 0.42, metalness: 0.48, seed: seed + 2 });

  if (style === 'windmill') {
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      const armG = new THREE.Group();
      armG.rotation.z = a;
      // Main timber stock spar
      addBeveledBlock(armG, r * 0.065, r, r * 0.055, woodColor, 0, r * 0.5, 0, {
        bevel: 0.008,
        seed: seed + 10 + i,
      });
      // Sail lattice frame + billowing canvas cloth panel
      const sailW = r * 0.3;
      const sailH = r * 0.74;
      const sailOffset = r * 0.16;
      const sailCenterY = r * 0.58;
      addBeveledBlock(armG, sailW, sailH, 0.022, sailColor, sailOffset, sailCenterY, 0.025, {
        bevel: 0.004,
        ry: 0.14,
        seed: seed + 20 + i,
      });
      // Cross lattice battens
      for (let b = 0; b < 4; b++) {
        const by = r * (0.26 + b * 0.21);
        addBeveledBlock(armG, sailW * 1.06, 0.026, 0.036, rimColor, sailOffset, by, 0.01, {
          bevel: 0.004,
          ry: 0.14,
          seed: seed + 30 + b,
        });
      }
      g.add(armG);
    }
  } else {
    // Waterwheel or ceremonial prayer wheel: dual rims + radial spokes + perimeter paddles/medallions
    const rimDepth = style === 'waterwheel' ? r * 0.26 : r * 0.12;
    const rimOffsets = style === 'waterwheel' ? [-rimDepth * 0.42, rimDepth * 0.42] : [0];
    const segLen = 2 * r * Math.sin(Math.PI / spokes) + 0.03;

    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      const nextA = ((i + 0.5) / spokes) * Math.PI * 2;
      const spG = new THREE.Group();
      spG.rotation.z = a;
      addBeveledBlock(spG, r * 0.06, r * 0.96, rimDepth * 0.55, woodColor, 0, r * 0.48, 0, {
        bevel: 0.007,
        seed: seed + 10 + i,
      });
      if (style === 'waterwheel') {
        // Angled scoop paddle bucket at outer rim
        addBeveledBlock(spG, r * 0.18, 0.038, rimDepth * 1.08, rimColor, 0, r * 0.98, 0, {
          bevel: 0.006,
          rz: 0.35,
          seed: seed + 25 + i,
        });
      } else {
        addShaded(spG, new THREE.OctahedronGeometry(r * 0.075, 0), hubColor, {
          y: r * 1.02,
          roughness: 0.38,
          metalness: 0.52,
          seed: seed + 25 + i,
        });
      }
      g.add(spG);

      // Polygonal rim chords connecting spokes
      const chordR = r * Math.cos(Math.PI / spokes);
      for (const rz of rimOffsets) {
        addBeveledBlock(
          g,
          segLen,
          r * 0.095,
          r * 0.06,
          rimColor,
          Math.cos(nextA) * chordR,
          Math.sin(nextA) * chordR,
          rz,
          { bevel: 0.007, rz: nextA + Math.PI / 2, seed: seed + 40 + i },
        );
      }
    }
  }

  parent.add(g);
  return g;
}

export type BoatStyle = 'skiff' | 'sailboat' | 'dragon';

/**
 * Stylized watertight low-poly boat (`skiff` | `sailboat` | `dragon`) oriented with bow
 * along `+X`. Returns `THREE.Group` ready for gentle water bobbing in `animate()`.
 */
export function addBoat(
  parent: THREE.Object3D,
  opts: {
    x?: number;
    y?: number;
    z?: number;
    rotY?: number;
    length?: number;
    style?: BoatStyle;
    hullColor?: number;
    trimColor?: number;
    sailColor?: number;
    seed?: number;
  } = {},
): THREE.Group {
  const {
    x = 0,
    y = 0,
    z = 0,
    rotY = 0,
    style = 'skiff',
    hullColor = style === 'dragon' ? 0xc8372d : 0x7d5135,
    trimColor = style === 'dragon' ? 0xe5b13a : 0xd6c4a5,
    sailColor = 0xf8f1e2,
    seed = 700,
  } = opts;
  const len = Math.max(0.55, opts.length ?? (style === 'dragon' ? 1.55 : 1.15));
  const beam = style === 'dragon' ? len * 0.24 : len * 0.38;
  const hullH = len * 0.16;

  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  // Watertight faceted boat hull with lifted bow/stern sheerline (`+X` bow, `±Z` beam)
  const hullGeo = loftProfile(
    [
      {
        y: 0,
        rx: len * 0.34,
        rz: beam * 0.22,
        shape: (a) => 1 - 0.18 * Math.abs(Math.sin(a)),
      },
      {
        y: hullH * 0.48,
        rx: len * 0.46,
        rz: beam * 0.44,
        shape: (a) => ({
          rMul: 1 - 0.1 * Math.abs(Math.sin(a)),
          dy: hullH * 0.2 * Math.pow(Math.abs(Math.sin(a)), 2),
        }),
      },
      {
        y: hullH,
        rx: len * 0.5,
        rz: beam * 0.5,
        shape: (a) => ({
          rMul: 1 - 0.08 * Math.abs(Math.sin(a)),
          dy: hullH * 0.42 * Math.pow(Math.abs(Math.sin(a)), 2),
        }),
      },
    ],
    10,
  );
  addShaded(g, hullGeo, hullColor, { jitter: 0.036, aoBottom: 0.14, seed: seed + 1 });

  // Trim gunwale rubbing strake + interior wooden thwart benches
  addBeveledBlock(g, len * 0.58, hullH * 0.16, beam * 0.72, trimColor, 0, hullH * 0.92, 0, {
    bevel: 0.008,
    seed: seed + 2,
  });
  for (const bx of [-len * 0.18, len * 0.14]) {
    addBeveledBlock(g, len * 0.1, hullH * 0.16, beam * 0.78, trimColor, bx, hullH * 1.04, 0, {
      bevel: 0.008,
      seed: seed + 4,
    });
  }

  if (style === 'skiff') {
    // Pair of wooden oars resting diagonally across the gunwales + tiny bow lantern
    for (const side of [-1, 1]) {
      addBeveledBlock(
        g,
        len * 0.62,
        0.024,
        0.032,
        trimColor,
        -len * 0.04,
        hullH * 1.14,
        side * beam * 0.26,
        {
          bevel: 0.004,
          ry: side * 0.22,
          seed: seed + 8 + side,
        },
      );
    }
    addMesh(
      g,
      new THREE.OctahedronGeometry(0.045, 0),
      emissiveGlow(0xffcf6e, 1.15),
      len * 0.42,
      hullH * 1.48,
      0,
      false,
      false,
    );
  } else if (style === 'sailboat') {
    const mastH = len * 0.96;
    addShaded(g, new THREE.CylinderGeometry(0.02, 0.03, mastH, 6), 0x5c3e2b, {
      x: len * 0.04,
      y: hullH + mastH * 0.5,
      seed: seed + 10,
    });
    // Horizontal boom
    addBeveledBlock(g, len * 0.52, 0.028, 0.028, 0x5c3e2b, -len * 0.18, hullH + mastH * 0.22, 0, {
      bevel: 0.004,
      seed: seed + 11,
    });
    // Billowing triangular faceted mainsail
    const mainShape = new THREE.Shape();
    mainShape.moveTo(0, 0);
    mainShape.lineTo(-len * 0.48, 0.02);
    mainShape.lineTo(0, mastH * 0.76);
    mainShape.closePath();
    const sailGeo = new THREE.ExtrudeGeometry(mainShape, { depth: 0.024, bevelEnabled: false });
    sailGeo.translate(len * 0.02, hullH + mastH * 0.23, -0.012);
    addShaded(g, sailGeo, sailColor, { jitter: 0.024, seed: seed + 12 });

    // Forward triangular jib sail
    const jibShape = new THREE.Shape();
    jibShape.moveTo(0, 0);
    jibShape.lineTo(len * 0.36, 0);
    jibShape.lineTo(0, mastH * 0.62);
    jibShape.closePath();
    const jibGeo = new THREE.ExtrudeGeometry(jibShape, { depth: 0.02, bevelEnabled: false });
    jibGeo.translate(len * 0.07, hullH + mastH * 0.26, -0.01);
    addShaded(g, jibGeo, shiftHexLightness(sailColor, -0.04), { jitter: 0.02, seed: seed + 13 });

    // Masthead pennant
    addBeveledBlock(g, len * 0.16, 0.048, 0.016, trimColor, -len * 0.05, hullH + mastH * 0.98, 0, {
      bevel: 0.003,
      seed: seed + 14,
    });
  } else if (style === 'dragon') {
    // Sculpted upturned carved dragon-head prow (`+X`)
    const neckGeo = loftProfile(
      [
        { y: 0, rx: beam * 0.22, rz: beam * 0.22 },
        { y: hullH * 0.85, rx: beam * 0.18, rz: beam * 0.18, ox: len * 0.08 },
        { y: hullH * 1.55, rx: beam * 0.16, rz: beam * 0.16, ox: len * 0.12 },
      ],
      6,
    );
    addShaded(g, neckGeo, hullColor, { x: len * 0.44, y: hullH * 0.95, seed: seed + 20 });
    // Dragon snout & golden horns
    addBeveledBlock(
      g,
      len * 0.16,
      hullH * 0.42,
      beam * 0.42,
      trimColor,
      len * 0.61,
      hullH * 2.48,
      0,
      { bevel: 0.012, rz: 0.18, seed: seed + 21 },
    );
    for (const side of [-1, 1]) {
      addShaded(g, new THREE.ConeGeometry(0.022, hullH * 0.62, 4), trimColor, {
        x: len * 0.54,
        y: hullH * 2.75,
        z: side * beam * 0.16,
        rz: 0.42,
        seed: seed + 22 + side,
      });
    }
    // Curled upturned dragon tail (`-X`)
    const tailGeo = loftProfile(
      [
        { y: 0, rx: beam * 0.18, rz: beam * 0.18 },
        { y: hullH * 0.9, rx: beam * 0.12, rz: beam * 0.12, ox: -len * 0.09 },
        { y: hullH * 1.7, rx: beam * 0.05, rz: beam * 0.05, ox: -len * 0.14 },
      ],
      5,
    );
    addShaded(g, tailGeo, trimColor, { x: -len * 0.44, y: hullH * 0.95, seed: seed + 25 });
    // Ceremonial bow drummer's drum
    addShaded(g, new THREE.CylinderGeometry(beam * 0.24, beam * 0.24, hullH * 0.65, 8), 0x8e241d, {
      x: len * 0.26,
      y: hullH * 1.38,
      seed: seed + 26,
    });
  }

  parent.add(g);
  return g;
}

export type ClockDialHandle = {
  group: THREE.Group;
  hourHand: THREE.Group;
  minuteHand: THREE.Group;
};

/**
 * Sculpted gilded tower or zodiac/astronomical clock face facing `+Z`, with separately
 * pivoted `hourHand` and `minuteHand` groups for live rotation in `animate()`.
 */
export function addClockDial(
  parent: THREE.Object3D,
  opts: {
    x?: number;
    y?: number;
    z?: number;
    rotY?: number;
    radius?: number;
    faceColor?: number;
    rimColor?: number;
    handColor?: number;
    accentColor?: number;
    astronomical?: boolean;
    seed?: number;
  } = {},
): ClockDialHandle {
  const {
    x = 0,
    y = 0,
    z = 0,
    rotY = 0,
    astronomical = false,
    faceColor = astronomical ? 0x1d2d56 : 0xf6f0e2,
    rimColor = 0xdba43d,
    handColor = astronomical ? 0xf2c85b : 0x2a2522,
    accentColor = 0xc94a38,
    seed = 730,
  } = opts;
  const r = Math.max(0.14, opts.radius ?? 0.34);

  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  // Molded outer gilded bezel housing
  const bezelGeo = new THREE.CylinderGeometry(r * 1.12, r * 1.16, r * 0.22, 14);
  bezelGeo.rotateX(Math.PI / 2);
  addShaded(group, bezelGeo, rimColor, {
    roughness: 0.38,
    metalness: 0.54,
    seed: seed + 1,
  });

  // Recessed clock face plate
  const faceGeo = new THREE.CylinderGeometry(r * 0.98, r * 0.98, r * 0.14, 14);
  faceGeo.rotateX(Math.PI / 2);
  addShaded(group, faceGeo, faceColor, {
    z: r * 0.07,
    roughness: astronomical ? 0.55 : 0.82,
    metalness: astronomical ? 0.16 : 0.04,
    seed: seed + 2,
  });

  // 12 radial hour tick markers
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const isCardinal = i % 3 === 0;
    const tickL = r * (isCardinal ? 0.2 : 0.12);
    const tickW = r * (isCardinal ? 0.055 : 0.032);
    const dist = r * 0.82;
    addBeveledBlock(
      group,
      tickW,
      tickL,
      r * 0.05,
      astronomical ? rimColor : handColor,
      Math.sin(a) * dist,
      Math.cos(a) * dist,
      r * 0.15,
      { bevel: 0.003, rz: -a, roughness: 0.4, metalness: 0.46, seed: seed + 10 + i },
    );
  }

  // Optional Prague-style astronomical zodiac inner ring + sun/earth disc
  if (astronomical) {
    const ringShape = new THREE.Shape();
    const ringSegs = 14;
    for (let i = 0; i <= ringSegs; i++) {
      const a = (i / ringSegs) * Math.PI * 2;
      const px = Math.cos(a) * r * 0.62;
      const py = Math.sin(a) * r * 0.62;
      if (i === 0) ringShape.moveTo(px, py);
      else ringShape.lineTo(px, py);
    }
    const ringHole = new THREE.Path();
    for (let i = 0; i <= ringSegs; i++) {
      const a = (i / ringSegs) * Math.PI * 2;
      const px = Math.cos(a) * r * 0.48;
      const py = Math.sin(a) * r * 0.48;
      if (i === 0) ringHole.moveTo(px, py);
      else ringHole.lineTo(px, py);
    }
    ringShape.holes.push(ringHole);
    const zGeo = new THREE.ExtrudeGeometry(ringShape, { depth: r * 0.04, bevelEnabled: false });
    addShaded(group, zGeo, rimColor, {
      x: r * 0.06,
      y: r * 0.05,
      z: r * 0.145,
      roughness: 0.36,
      metalness: 0.56,
      seed: seed + 30,
    });
    const innerDisc = new THREE.CylinderGeometry(r * 0.28, r * 0.28, r * 0.04, 10);
    innerDisc.rotateX(Math.PI / 2);
    addShaded(group, innerDisc, accentColor, {
      z: r * 0.15,
      seed: seed + 31,
    });
  }

  // Animated Hour Hand pivot group (pointing upward at rotation.z = 0)
  const hourHand = new THREE.Group();
  hourHand.position.set(0, 0, r * 0.19);
  addBeveledBlock(hourHand, r * 0.072, r * 0.54, r * 0.036, handColor, 0, r * 0.22, 0, {
    bevel: 0.004,
    roughness: 0.38,
    metalness: 0.52,
    seed: seed + 40,
  });
  group.add(hourHand);

  // Animated Minute Hand pivot group
  const minuteHand = new THREE.Group();
  minuteHand.position.set(0, 0, r * 0.225);
  addBeveledBlock(minuteHand, r * 0.048, r * 0.78, r * 0.03, handColor, 0, r * 0.34, 0, {
    bevel: 0.003,
    roughness: 0.38,
    metalness: 0.52,
    seed: seed + 41,
  });
  if (astronomical) {
    addMesh(
      minuteHand,
      new THREE.OctahedronGeometry(r * 0.075, 0),
      emissiveGlow(0xffd66b, 1.15),
      0,
      r * 0.56,
      r * 0.02,
      false,
      false,
    );
  }
  group.add(minuteHand);

  // Central gilded pivot boss
  addShaded(group, new THREE.OctahedronGeometry(r * 0.085, 0), rimColor, {
    z: r * 0.25,
    roughness: 0.34,
    metalness: 0.58,
    seed: seed + 42,
  });

  parent.add(group);
  return { group, hourHand, minuteHand };
}

/* ---------- Biome Flora Primitives ---------- */

/**
 * Curved ringed tropical palm tree with coconut cluster and arching faceted fronds.
 */
export function addPalmTree(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  opts: {
    scale?: number;
    height?: number;
    lean?: number;
    rotY?: number;
    trunkColor?: number;
    leafColor?: number;
    highlightColor?: number;
    fronds?: number;
    seed?: number;
  } = {},
): THREE.Group {
  const {
    scale = 1,
    lean = 0.28,
    rotY = 0,
    trunkColor = 0x876244,
    leafColor = 0x3b8c4c,
    highlightColor = 0x57a85d,
    seed = 760,
  } = opts;
  const h = Math.max(0.8, opts.height ?? 1.75);
  const fronds = Math.max(5, Math.min(9, Math.round(opts.fronds ?? 7)));

  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  g.scale.setScalar(scale);

  // Curved segmented ringed palm trunk
  const trunkGeo = loftProfile(
    [
      { y: 0, rx: 0.125, rz: 0.125 },
      { y: h * 0.22, rx: 0.092, rz: 0.092, ox: lean * 0.14 },
      { y: h * 0.48, rx: 0.08, rz: 0.08, ox: lean * 0.42 },
      { y: h * 0.74, rx: 0.068, rz: 0.068, ox: lean * 0.76 },
      { y: h, rx: 0.056, rz: 0.056, ox: lean },
    ],
    6,
  );
  addShaded(g, trunkGeo, trunkColor, { jitter: 0.045, aoBottom: 0.14, seed: seed + 1 });

  // Cluster of coconuts tucked right below the frond crown
  const crownG = new THREE.Group();
  crownG.position.set(lean, h, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    addShaded(crownG, new THREE.DodecahedronGeometry(0.058, 0), 0x5e3c24, {
      x: Math.cos(a) * 0.075,
      y: -0.05,
      z: Math.sin(a) * 0.075,
      seed: seed + 5 + i,
    });
  }

  // Arching 3-segment faceted palm fronds radiating around the crown
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * Math.PI * 2 + detOffset(i, seed) * 0.18;
    const fg = new THREE.Group();
    fg.rotation.y = a;
    const col = i % 2 === 0 ? leafColor : highlightColor;
    const fLen = 0.64 + (i % 3) * 0.06;
    // Inner rising frond section
    addBeveledBlock(fg, 0.15, 0.028, fLen * 0.46, col, 0, 0.09, fLen * 0.22, {
      bevel: 0.005,
      rx: -0.34,
      seed: seed + 20 + i * 3,
    });
    // Mid arching frond section
    addBeveledBlock(fg, 0.18, 0.026, fLen * 0.42, col, 0, 0.13, fLen * 0.6, {
      bevel: 0.005,
      rx: 0.24,
      seed: seed + 21 + i * 3,
    });
    // Drooping pointed frond tip
    const tipGeo = new THREE.ConeGeometry(0.085, fLen * 0.36, 4);
    tipGeo.rotateX(Math.PI / 2 + 0.62);
    tipGeo.scale(1, 0.32, 1);
    addShaded(fg, tipGeo, highlightColor, {
      y: 0.01,
      z: fLen * 0.92,
      seed: seed + 22 + i * 3,
    });
    crownG.add(fg);
  }

  g.add(crownG);
  parent.add(g);
  return g;
}

/**
 * Japanese flowering cherry (`sakura`) tree with gnarled dark bark limbs and layered
 * pastel pink blossom clouds.
 */
export function addSakuraTree(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  opts: {
    scale?: number;
    rotY?: number;
    lean?: number;
    trunkColor?: number;
    blossomColor?: number;
    highlightColor?: number;
    seed?: number;
  } = {},
): THREE.Group {
  const {
    scale = 1,
    rotY = 0,
    lean = 0.22,
    trunkColor = 0x4c3530,
    blossomColor = 0xf49ec0,
    highlightColor = 0xfdcce0,
    seed = 790,
  } = opts;

  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  g.scale.setScalar(scale);

  // Sweeping gnarled sakura trunk
  const trunkGeo = loftProfile(
    [
      { y: 0, rx: 0.145, rz: 0.14 },
      { y: 0.28, rx: 0.095, rz: 0.092, ox: lean * 0.25 },
      { y: 0.62, rx: 0.075, rz: 0.072, ox: lean * 0.68 },
      { y: 0.92, rx: 0.052, rz: 0.052, ox: lean },
    ],
    6,
  );
  addShaded(g, trunkGeo, trunkColor, { jitter: 0.04, seed: seed + 1 });

  // Reaching forked branches
  addShaded(g, new THREE.CylinderGeometry(0.028, 0.048, 0.56, 5), trunkColor, {
    x: lean * 0.72 - 0.18,
    y: 0.84,
    z: 0.12,
    rz: 0.68,
    rx: 0.24,
    seed: seed + 2,
  });
  addShaded(g, new THREE.CylinderGeometry(0.026, 0.045, 0.58, 5), trunkColor, {
    x: lean * 1.12 + 0.2,
    y: 0.88,
    z: -0.1,
    rz: -0.62,
    rx: -0.2,
    seed: seed + 3,
  });

  // Layered cloud-like blossom lobes (flattened soft painted silhouette)
  const paleBlossom = shiftHexLightness(highlightColor, 0.05);
  const clouds = [
    { x: lean + 0.02, y: 1.18, z: 0, r: 0.48, sy: 0.56, col: blossomColor },
    { x: lean - 0.42, y: 1.0, z: 0.22, r: 0.38, sy: 0.52, col: highlightColor },
    { x: lean + 0.44, y: 1.06, z: -0.16, r: 0.36, sy: 0.54, col: blossomColor },
    { x: lean + 0.1, y: 1.38, z: 0.1, r: 0.32, sy: 0.55, col: paleBlossom },
    { x: lean - 0.14, y: 1.04, z: -0.32, r: 0.3, sy: 0.52, col: highlightColor },
  ];
  clouds.forEach((c, i) => {
    const geo = displaceWatertight(new THREE.IcosahedronGeometry(c.r, 1), {
      ampX: c.r * 0.16,
      ampY: c.r * 0.1,
      ampZ: c.r * 0.16,
      seed: seed + 10 + i,
    });
    const m = addShaded(g, geo, c.col, {
      x: c.x,
      y: c.y,
      z: c.z,
      jitter: 0.036,
      aoBottom: 0.12,
      topLift: 0.08,
      seed: seed + 20 + i,
    });
    m.scale.y = c.sy;
  });

  parent.add(g);
  return g;
}

/**
 * Weeping willow tree with leaning gnarled trunk, leafy crown, and cascading tapered
 * curtain fronds draping around the canopy perimeter.
 */
export function addWillowTree(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  opts: {
    scale?: number;
    rotY?: number;
    trunkColor?: number;
    canopyColor?: number;
    frondColor?: number;
    curtains?: number;
    seed?: number;
  } = {},
): THREE.Group {
  const {
    scale = 1,
    rotY = 0,
    trunkColor = 0x5c4636,
    canopyColor = 0x4f8c56,
    frondColor = 0x6ea868,
    seed = 820,
  } = opts;
  const curtains = Math.max(6, Math.min(12, Math.round(opts.curtains ?? 10)));

  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  g.scale.setScalar(scale);

  // Sturdy slightly leaning trunk
  const trunkGeo = loftProfile(
    [
      { y: 0, rx: 0.16, rz: 0.15 },
      { y: 0.36, rx: 0.11, rz: 0.105, ox: 0.06 },
      { y: 0.85, rx: 0.08, rz: 0.078, ox: 0.14 },
      { y: 1.12, rx: 0.06, rz: 0.06, ox: 0.18 },
    ],
    6,
  );
  addShaded(g, trunkGeo, trunkColor, { jitter: 0.04, seed: seed + 1 });

  // Domed umbrella upper canopy
  const crownGeo = displaceWatertight(new THREE.IcosahedronGeometry(0.56, 1), {
    ampX: 0.08,
    ampY: 0.06,
    ampZ: 0.08,
    seed: seed + 4,
  });
  const crown = addShaded(g, crownGeo, canopyColor, {
    x: 0.16,
    y: 1.32,
    jitter: 0.045,
    aoBottom: 0.14,
    seed: seed + 5,
  });
  crown.scale.set(1.16, 0.72, 1.12);

  // Cascading weeping willow vine curtains draping downward
  for (let i = 0; i < curtains; i++) {
    const a = (i / curtains) * Math.PI * 2 + detOffset(i, seed) * 0.15;
    const dist = 0.46 + (i % 2) * 0.14;
    const drapeLen = 0.78 + (i % 3) * 0.16;
    const vineGeo = loftProfile(
      [
        { y: -drapeLen, rx: 0.018, rz: 0.018 },
        { y: -drapeLen * 0.42, rx: 0.068, rz: 0.055 },
        { y: 0, rx: 0.088, rz: 0.072 },
      ],
      5,
    );
    addShaded(g, vineGeo, i % 2 === 0 ? frondColor : canopyColor, {
      x: 0.16 + Math.cos(a) * dist,
      y: 1.24,
      z: Math.sin(a) * dist,
      ry: -a,
      jitter: 0.04,
      aoBottom: 0.12,
      seed: seed + 20 + i,
    });
  }

  parent.add(g);
  return g;
}

/**
 * Staggered cluster of slender ringed bamboo culms with delicate top leaf-tuft fans.
 */
export function addBambooCluster(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  opts: {
    scale?: number;
    stalks?: number;
    height?: number;
    stalkColor?: number;
    leafColor?: number;
    seed?: number;
  } = {},
): THREE.Group {
  const { scale = 1, stalkColor = 0x5c9648, leafColor = 0x45803c, seed = 850 } = opts;
  const stalks = Math.max(3, Math.min(8, Math.round(opts.stalks ?? 5)));
  const baseH = Math.max(0.8, opts.height ?? 1.8);
  const nodeColor = shiftHexLightness(stalkColor, 0.1);

  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  for (let i = 0; i < stalks; i++) {
    const a = (i / stalks) * Math.PI * 2 + seed * 0.2;
    const rOff = i === 0 ? 0.02 : 0.14 + (i % 2) * 0.09;
    const sx = Math.cos(a) * rOff;
    const sz = Math.sin(a) * rOff;
    const sh = baseH * (0.72 + ((i * 37) % 100) / 220);
    const leanX = Math.cos(a) * 0.1 * (i === 0 ? 0.3 : 1);
    const leanZ = Math.sin(a) * 0.1 * (i === 0 ? 0.3 : 1);

    const culmG = new THREE.Group();
    culmG.position.set(sx, 0, sz);
    culmG.rotation.set(leanZ, 0, -leanX);

    // Tapered slender stalk
    addShaded(culmG, new THREE.CylinderGeometry(0.024, 0.036, sh, 6), stalkColor, {
      y: sh * 0.5,
      jitter: 0.03,
      seed: seed + i * 10 + 1,
    });

    // Crisp raised bamboo node rings
    const nodes = 4;
    for (let n = 1; n <= nodes; n++) {
      const ny = (n / (nodes + 0.4)) * sh;
      addShaded(culmG, new THREE.CylinderGeometry(0.038, 0.038, 0.022, 6), nodeColor, {
        y: ny,
        seed: seed + i * 10 + n + 1,
      });
    }

    // Delicate faceted top bamboo leaf tufts
    for (let l = 0; l < 3; l++) {
      const la = a + (l - 1) * 1.1;
      const ly = sh * (0.76 + l * 0.1);
      addBeveledBlock(
        culmG,
        0.22,
        0.022,
        0.075,
        l === 1 ? nodeColor : leafColor,
        Math.cos(la) * 0.1,
        ly,
        Math.sin(la) * 0.1,
        { bevel: 0.004, ry: -la, rz: -0.28, seed: seed + 50 + i * 3 + l },
      );
    }

    g.add(culmG);
  }

  parent.add(g);
  return g;
}

/**
 * Twisted Mediterranean olive tree with silvery-bark gnarled limbs and wide, airy
 * flat-topped silvery-sage foliage clouds.
 */
export function addOliveTree(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  opts: {
    scale?: number;
    rotY?: number;
    trunkColor?: number;
    leafColor?: number;
    silverColor?: number;
    seed?: number;
  } = {},
): THREE.Group {
  const {
    scale = 1,
    rotY = 0,
    trunkColor = 0x736355,
    leafColor = 0x6f8964,
    silverColor = 0x91a884,
    seed = 880,
  } = opts;

  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  g.scale.setScalar(scale);

  // Knotty gnarled Mediterranean trunk
  const trunkGeo = loftProfile(
    [
      { y: 0, rx: 0.18, rz: 0.16 },
      { y: 0.24, rx: 0.125, rz: 0.115, ox: 0.05, oz: -0.03 },
      { y: 0.52, rx: 0.105, rz: 0.095, ox: -0.04, oz: 0.04 },
      { y: 0.72, rx: 0.08, rz: 0.08, ox: 0.02 },
    ],
    6,
  );
  addShaded(g, trunkGeo, trunkColor, { jitter: 0.05, seed: seed + 1 });

  // 3 sturdy spreading limbs
  const limbs = [
    { x: -0.2, y: 0.78, z: 0.1, rz: 0.62, rx: 0.2 },
    { x: 0.22, y: 0.8, z: 0.06, rz: -0.58, rx: 0.12 },
    { x: 0.02, y: 0.8, z: -0.2, rz: 0.08, rx: -0.6 },
  ];
  limbs.forEach((lb, i) => {
    addShaded(g, new THREE.CylinderGeometry(0.036, 0.058, 0.44, 5), trunkColor, {
      x: lb.x,
      y: lb.y,
      z: lb.z,
      rx: lb.rx,
      rz: lb.rz,
      seed: seed + 3 + i,
    });
  });

  // Airy wide flat-topped silvery-sage foliage clouds
  const puffs = [
    { x: 0, y: 1.08, z: 0, r: 0.44, sy: 0.58, col: leafColor },
    { x: -0.38, y: 0.96, z: 0.18, r: 0.34, sy: 0.54, col: silverColor },
    { x: 0.4, y: 0.98, z: 0.12, r: 0.35, sy: 0.56, col: leafColor },
    { x: 0.04, y: 0.98, z: -0.36, r: 0.33, sy: 0.54, col: silverColor },
    { x: -0.1, y: 1.24, z: -0.06, r: 0.28, sy: 0.55, col: silverColor },
  ];
  puffs.forEach((p, i) => {
    const geo = displaceWatertight(new THREE.IcosahedronGeometry(p.r, 1), {
      ampX: p.r * 0.18,
      ampY: p.r * 0.1,
      ampZ: p.r * 0.18,
      seed: seed + 12 + i,
    });
    const m = addShaded(g, geo, p.col, {
      x: p.x,
      y: p.y,
      z: p.z,
      jitter: 0.045,
      aoBottom: 0.12,
      topLift: 0.08,
      seed: seed + 22 + i,
    });
    m.scale.y = p.sy;
  });

  parent.add(g);
  return g;
}

/**
 * Desert cactus prop supporting iconic fluted `'saguaro'` with upturned elbow arms
 * or clustered `'prickly'` pear pads with bright desert fruit buds.
 */
export function addCactusProp(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  opts: {
    scale?: number;
    rotY?: number;
    style?: 'saguaro' | 'prickly';
    color?: number;
    flowerColor?: number;
    seed?: number;
  } = {},
): THREE.Group {
  const {
    scale = 1,
    rotY = 0,
    style = 'saguaro',
    color = 0x45804d,
    flowerColor = 0xf2a541,
    seed = 910,
  } = opts;

  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  g.scale.setScalar(scale);

  if (style === 'prickly') {
    const pads = [
      { x: 0, y: 0.18, z: 0, sx: 0.22, sy: 0.26, sz: 0.075, rz: 0.05 },
      { x: -0.18, y: 0.36, z: 0.04, sx: 0.18, sy: 0.22, sz: 0.065, rz: 0.42 },
      { x: 0.19, y: 0.38, z: -0.03, sx: 0.19, sy: 0.22, sz: 0.065, rz: -0.36 },
      { x: -0.02, y: 0.48, z: 0.02, sx: 0.16, sy: 0.2, sz: 0.06, rz: -0.08 },
      { x: 0.26, y: 0.58, z: 0.02, sx: 0.13, sy: 0.16, sz: 0.055, rz: -0.2 },
    ];
    pads.forEach((p, i) => {
      const m = addShaded(g, new THREE.DodecahedronGeometry(1, 0), color, {
        x: p.x,
        y: p.y,
        z: p.z,
        rz: p.rz,
        jitter: 0.04,
        seed: seed + i,
      });
      m.scale.set(p.sx, p.sy, p.sz);
    });
    // Tiny bright desert pear buds
    for (const [fx, fy, fz] of [
      [-0.22, 0.56, 0.04],
      [0.29, 0.73, 0.02],
      [-0.02, 0.67, 0.02],
    ]) {
      addShaded(g, new THREE.OctahedronGeometry(0.038, 0), flowerColor, {
        x: fx,
        y: fy,
        z: fz,
        seed: seed + 15,
      });
    }
  } else {
    // Fluted 8-ribbed saguaro column
    const ribbed = (a: number) => 1 + 0.12 * Math.cos(a * 8);
    const trunkGeo = loftProfile(
      [
        { y: 0, rx: 0.135, rz: 0.135, shape: ribbed },
        { y: 0.55, rx: 0.145, rz: 0.145, shape: ribbed },
        { y: 1.15, rx: 0.132, rz: 0.132, shape: ribbed },
        { y: 1.28, rx: 0.095, rz: 0.095, shape: ribbed },
        { y: 1.34, rx: 0.02, rz: 0.02 },
      ],
      16,
    );
    addShaded(g, trunkGeo, color, { jitter: 0.03, aoBottom: 0.12, seed: seed + 1 });

    // Two classic upturned elbow arms
    const arms = [
      { dir: 1, y: 0.52, reach: 0.28, rise: 0.46 },
      { dir: -1, y: 0.68, reach: 0.25, rise: 0.38 },
    ];
    arms.forEach((arm, ai) => {
      const horizGeo = new THREE.CylinderGeometry(0.082, 0.088, arm.reach, 7);
      horizGeo.rotateZ(Math.PI / 2);
      addShaded(g, horizGeo, color, {
        x: arm.dir * (0.08 + arm.reach * 0.5),
        y: arm.y,
        seed: seed + 10 + ai * 3,
      });
      addShaded(g, new THREE.DodecahedronGeometry(0.085, 0), color, {
        x: arm.dir * (0.08 + arm.reach),
        y: arm.y + 0.01,
        seed: seed + 11 + ai * 3,
      });
      const upGeo = loftProfile(
        [
          { y: 0, rx: 0.082, rz: 0.082 },
          { y: arm.rise * 0.82, rx: 0.078, rz: 0.078 },
          { y: arm.rise, rx: 0.02, rz: 0.02 },
        ],
        7,
      );
      addShaded(g, upGeo, color, {
        x: arm.dir * (0.08 + arm.reach),
        y: arm.y,
        seed: seed + 12 + ai * 3,
      });
    });

    // Tiny golden desert crown blossom
    addShaded(g, new THREE.OctahedronGeometry(0.045, 0), flowerColor, {
      y: 1.37,
      seed: seed + 25,
    });
  }

  parent.add(g);
  return g;
}

/**
 * Floating notched lily pads resting on water with sculpted multi-petal low-poly
 * lotus blossoms and glowing golden stamen cores.
 */
export function addLotusCluster(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  opts: {
    scale?: number;
    pads?: number;
    blossoms?: number;
    padColor?: number;
    petalColor?: number;
    coreColor?: number;
    seed?: number;
  } = {},
): THREE.Group {
  const {
    scale = 1,
    padColor = 0x3b8651,
    petalColor = 0xf59ab8,
    coreColor = 0xffcf56,
    seed = 940,
  } = opts;
  const pads = Math.max(2, Math.min(7, Math.round(opts.pads ?? 4)));
  const blossoms = Math.max(1, Math.min(3, Math.round(opts.blossoms ?? 2)));

  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  // Floating notched lily pads
  const padOffsets: [number, number, number][] = [];
  for (let i = 0; i < pads; i++) {
    const a = (i / pads) * Math.PI * 2 + seed * 0.25;
    const dist = i === 0 ? 0.04 : 0.22 + (i % 2) * 0.14;
    const px = Math.cos(a) * dist;
    const pz = Math.sin(a) * dist;
    const pr = 0.16 + (i % 3) * 0.035;
    padOffsets.push([px, pz, pr]);

    const padShape = new THREE.Shape();
    const notch = 0.22;
    const segs = 10;
    padShape.moveTo(0, 0);
    for (let s = 0; s <= segs; s++) {
      const pa = notch + (s / segs) * (Math.PI * 2 - notch * 2);
      padShape.lineTo(Math.cos(pa) * pr, Math.sin(pa) * pr);
    }
    padShape.closePath();
    const padGeo = new THREE.ExtrudeGeometry(padShape, { depth: 0.018, bevelEnabled: false });
    padGeo.rotateX(-Math.PI / 2);
    addShaded(g, padGeo, i % 2 === 0 ? padColor : shiftHexLightness(padColor, 0.05), {
      x: px,
      y: 0.004 + (i % 2) * 0.004,
      z: pz,
      ry: a + 0.6,
      jitter: 0.03,
      seed: seed + i,
      castShadow: false,
    });
  }

  // Sculpted concentric low-poly lotus blossoms resting above selected pads
  const innerPetalCol = shiftHexLightness(petalColor, 0.08);
  for (let b = 0; b < blossoms; b++) {
    const [bx, bz] = padOffsets[b % padOffsets.length];
    const bg = new THREE.Group();
    bg.position.set(bx, 0.025, bz);
    const bScale = b === 0 ? 1 : 0.78;
    bg.scale.setScalar(bScale);

    // Outer ring of 6 splayed petals
    for (let p = 0; p < 6; p++) {
      const pa = (p / 6) * Math.PI * 2;
      const pG = new THREE.Group();
      pG.rotation.y = pa;
      addShaded(pG, new THREE.ConeGeometry(0.048, 0.15, 4), petalColor, {
        y: 0.04,
        z: 0.065,
        rx: 0.92,
        seed: seed + 30 + b * 12 + p,
      });
      bg.add(pG);
    }
    // Inner upright ring of 5 lighter petals
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * Math.PI * 2 + 0.3;
      const pG = new THREE.Group();
      pG.rotation.y = pa;
      addShaded(pG, new THREE.ConeGeometry(0.036, 0.125, 4), innerPetalCol, {
        y: 0.065,
        z: 0.038,
        rx: 0.48,
        seed: seed + 50 + b * 12 + p,
      });
      bg.add(pG);
    }
    // Warm golden stamen core
    addMesh(
      bg,
      new THREE.OctahedronGeometry(0.036, 0),
      emissiveGlow(coreColor, 1.15),
      0,
      0.065,
      0,
      false,
      false,
    );
    g.add(bg);
  }

  parent.add(g);
  return g;
}

/* ---------- Festive & Atmospheric Embellishment Primitives ---------- */

export type LanternStyle = 'silk' | 'brass' | 'paper' | 'star';

/**
 * Top-pivoted hanging silk, brass, paper, or Moravian star lantern with warm emissive core
 * and subtle additive halo. Returns `THREE.Group` ready for pendulum sway in `animate()`.
 */
export function addGlowingLantern(
  parent: THREE.Object3D,
  opts: {
    x?: number;
    y?: number;
    z?: number;
    scale?: number;
    style?: LanternStyle;
    color?: number;
    frameColor?: number;
    cordLength?: number;
    hasTassel?: boolean;
    seed?: number;
  } = {},
): THREE.Group {
  const {
    x = 0,
    y = 0,
    z = 0,
    scale = 1,
    style = 'silk',
    color = style === 'brass' ? 0xffc663 : style === 'star' ? 0xffe494 : 0xff5a42,
    frameColor = style === 'brass' ? 0xc89236 : 0x3b2822,
    hasTassel = style === 'silk' || style === 'paper',
    seed = 970,
  } = opts;
  const cordLen = Math.max(0.06, opts.cordLength ?? 0.24);

  // Pivot sits cleanly at top hook (0, 0, 0) so rotation.z / rotation.x swings naturally
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  // Hanging cord
  addMesh(
    g,
    new THREE.CylinderGeometry(0.008, 0.008, cordLen, 4),
    matte(frameColor, 0.85, 0.1),
    0,
    -cordLen * 0.5,
    0,
    false,
    false,
  );

  const bodyY = -cordLen - 0.14;
  if (style === 'star') {
    // 3D faceted Moravian / Parol star lantern (two interlocking octahedra)
    const starMat = emissiveGlow(color, 1.35);
    addMesh(g, new THREE.OctahedronGeometry(0.15, 0), starMat, 0, bodyY, 0, false, false);
    const second = addMesh(
      g,
      new THREE.OctahedronGeometry(0.15, 0),
      starMat,
      0,
      bodyY,
      0,
      false,
      false,
    );
    second.rotation.set(Math.PI / 4, Math.PI / 4, 0);
  } else if (style === 'brass') {
    // Pierced Moroccan/Ramadan hexagonal brass lantern
    addShaded(g, new THREE.ConeGeometry(0.11, 0.11, 6), frameColor, {
      y: bodyY + 0.14,
      roughness: 0.4,
      metalness: 0.52,
      seed: seed + 1,
    });
    addMesh(
      g,
      new THREE.CylinderGeometry(0.095, 0.075, 0.19, 6),
      emissiveGlow(color, 1.35),
      0,
      bodyY,
      0,
      false,
      false,
    );
    addShaded(g, new THREE.ConeGeometry(0.085, 0.09, 6), frameColor, {
      y: bodyY - 0.135,
      rx: Math.PI,
      roughness: 0.4,
      metalness: 0.52,
      seed: seed + 2,
    });
  } else {
    // Bulbous silk or cylindrical festive paper lantern
    const profile =
      style === 'paper'
        ? [
            { y: -0.13, rx: 0.075, rz: 0.075 },
            { y: -0.02, rx: 0.105, rz: 0.105 },
            { y: 0.09, rx: 0.105, rz: 0.105 },
            { y: 0.14, rx: 0.072, rz: 0.072 },
          ]
        : [
            { y: -0.12, rx: 0.068, rz: 0.068 },
            { y: -0.03, rx: 0.138, rz: 0.138 },
            { y: 0.05, rx: 0.136, rz: 0.136 },
            { y: 0.12, rx: 0.068, rz: 0.068 },
          ];
    const bodyGeo = loftProfile(profile, 8);
    addMesh(g, bodyGeo, emissiveGlow(color, 1.3), 0, bodyY, 0, false, false);
    // Top & bottom timber/gilded end caps
    addShaded(g, new THREE.CylinderGeometry(0.076, 0.076, 0.028, 8), frameColor, {
      y: bodyY + 0.135,
      seed: seed + 3,
      castShadow: false,
    });
    addShaded(g, new THREE.CylinderGeometry(0.074, 0.074, 0.026, 8), frameColor, {
      y: bodyY - 0.132,
      seed: seed + 4,
      castShadow: false,
    });
  }

  if (hasTassel) {
    addShaded(g, new THREE.ConeGeometry(0.026, 0.13, 4), 0xe2a93b, {
      y: bodyY - 0.21,
      seed: seed + 6,
      castShadow: false,
    });
  }

  // Soft additive warm glow shell
  addMesh(
    g,
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    0,
    bodyY,
    0,
    false,
    false,
  );

  parent.add(g);
  return g;
}

/**
 * Miniature Diwali / festival clay oil lamps (`diyas`) with sculpted terracotta saucers
 * and glowing faceted amber flames arranged in a ring, line, or cluster.
 */
export function addDiyaCluster(
  parent: THREE.Object3D,
  opts: {
    x?: number;
    y?: number;
    z?: number;
    count?: number;
    radius?: number;
    layout?: 'ring' | 'line' | 'cluster';
    clayColor?: number;
    flameColor?: number;
    scale?: number;
    seed?: number;
  } = {},
): THREE.Group {
  const {
    x = 0,
    y = 0,
    z = 0,
    layout = 'ring',
    clayColor = 0xb85838,
    flameColor = 0xffbd42,
    scale = 1,
    seed = 1000,
  } = opts;
  const count = Math.max(1, Math.min(16, Math.round(opts.count ?? 6)));
  const r = Math.max(0.16, opts.radius ?? 0.65);

  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  const oilMat = matte(0x3a261c, 0.65, 0.12);
  const flameMat = emissiveGlow(flameColor, 1.5);
  const haloMat = new THREE.MeshBasicMaterial({
    color: flameColor,
    transparent: true,
    opacity: 0.2,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameGeo = new THREE.OctahedronGeometry(0.036, 0);
  const haloGeo = new THREE.OctahedronGeometry(0.08, 0);
  const oilGeo = new THREE.CylinderGeometry(0.056, 0.048, 0.012, 6);
  const flames: THREE.Mesh[] = [];

  for (let i = 0; i < count; i++) {
    let lx = 0;
    let lz = 0;
    let rotY = 0;
    if (layout === 'line') {
      const u = count === 1 ? 0 : i / (count - 1) - 0.5;
      lx = u * r * 2;
      lz = 0;
      rotY = 0;
    } else if (layout === 'cluster') {
      const a = i * 2.39996 + seed * 0.2;
      const dist = i === 0 ? 0 : r * Math.sqrt(i / count);
      lx = Math.cos(a) * dist;
      lz = Math.sin(a) * dist;
      rotY = a;
    } else {
      const a = (i / count) * Math.PI * 2;
      lx = Math.cos(a) * r;
      lz = Math.sin(a) * r;
      rotY = -a;
    }

    const diyaG = new THREE.Group();
    diyaG.position.set(lx, 0, lz);
    diyaG.rotation.y = rotY;

    // Pinched clay saucer bowl
    const bowlGeo = loftProfile(
      [
        { y: 0, rx: 0.05, rz: 0.05 },
        { y: 0.025, rx: 0.082, rz: 0.072, shape: (a) => (Math.sin(a) > 0.5 ? 1.24 : 1) },
        { y: 0.046, rx: 0.076, rz: 0.068, shape: (a) => (Math.sin(a) > 0.5 ? 1.28 : 1) },
      ],
      7,
    );
    addShaded(diyaG, bowlGeo, clayColor, { seed: seed + i, castShadow: false });
    addMesh(diyaG, oilGeo, oilMat, 0, 0.036, 0, false, false);

    // Teardrop faceted flame + tiny warm halo
    const flame = addMesh(diyaG, flameGeo, flameMat, 0.042, 0.086, 0, false, false);
    flame.scale.set(0.68, 1.55, 0.68);
    flame.userData = { phase: i * 1.37 };
    flames.push(flame);
    addMesh(diyaG, haloGeo, haloMat, 0.042, 0.09, 0, false, false);

    g.add(diyaG);
  }

  g.userData = { flames };
  parent.add(g);
  return g;
}

export type BannerStyle = 'pennant' | 'square' | 'papel';

/**
 * Catenary string of colorful geometric prayer flags, triangular bunting, or Mexican
 * `papel picado` banners strung from `from` to `to`.
 * Returns individual top-pivoted `THREE.Group[]` pennants ready for breeze flutter in `animate()`.
 */
export function addBannerString(
  parent: THREE.Object3D,
  opts: {
    from: [number, number, number];
    to: [number, number, number];
    sag?: number;
    count?: number;
    colors?: number[];
    style?: BannerStyle;
    size?: number;
    cordColor?: number;
    seed?: number;
  },
): THREE.Group[] {
  const {
    from,
    to,
    style = 'pennant',
    colors = [0xe8563f, 0xf2b838, 0x3f88d6, 0x3ea86b, 0xd85aa0],
    cordColor = 0x5c493a,
    seed = 1030,
  } = opts;
  const p0 = new THREE.Vector3(from[0], from[1], from[2]);
  const p1 = new THREE.Vector3(to[0], to[1], to[2]);
  const span = Math.max(0.1, p0.distanceTo(p1));
  const sag = opts.sag ?? Math.min(0.65, span * 0.18);
  const count = Math.max(2, Math.min(18, Math.round(opts.count ?? Math.max(4, span * 3.4))));
  const size = Math.max(0.08, opts.size ?? Math.min(0.24, (span / count) * 0.72));

  const pointAt = (t: number): THREE.Vector3 => {
    const pt = new THREE.Vector3().lerpVectors(p0, p1, t);
    pt.y -= 4 * sag * t * (1 - t);
    return pt;
  };

  // Segmented sagging catenary cord
  const cordSegs = Math.max(6, count + 2);
  const cordMat = matte(cordColor, 0.9, 0.05);
  const upVec = new THREE.Vector3(0, 1, 0);
  for (let s = 0; s < cordSegs; s++) {
    const a = pointAt(s / cordSegs);
    const b = pointAt((s + 1) / cordSegs);
    const dir = new THREE.Vector3().subVectors(b, a);
    const segLen = dir.length();
    if (segLen < 1e-4) continue;
    const cordMesh = addMesh(
      parent,
      new THREE.CylinderGeometry(0.009, 0.009, segLen, 4),
      cordMat,
      (a.x + b.x) * 0.5,
      (a.y + b.y) * 0.5,
      (a.z + b.z) * 0.5,
      false,
      false,
    );
    cordMesh.quaternion.setFromUnitVectors(upVec, dir.normalize());
  }

  // Horizontal tangent yaw along the string
  const yaw = Math.atan2(-(p1.z - p0.z), p1.x - p0.x);
  const pennants: THREE.Group[] = [];

  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const pos = pointAt(t);
    const col = colors[i % colors.length];
    const flagG = new THREE.Group();
    flagG.position.copy(pos);
    flagG.rotation.y = yaw;

    const flagShape = new THREE.Shape();
    const hw = size * 0.48;
    const fh = size * (style === 'pennant' ? 1.25 : 1.05);
    if (style === 'pennant') {
      flagShape.moveTo(-hw, 0);
      flagShape.lineTo(hw, 0);
      flagShape.lineTo(0, -fh);
      flagShape.closePath();
    } else if (style === 'papel') {
      // Scalloped papel picado banner with subtle central diamond cutout
      flagShape.moveTo(-hw, 0);
      flagShape.lineTo(hw, 0);
      flagShape.lineTo(hw, -fh * 0.84);
      flagShape.lineTo(hw * 0.5, -fh);
      flagShape.lineTo(0, -fh * 0.84);
      flagShape.lineTo(-hw * 0.5, -fh);
      flagShape.lineTo(-hw, -fh * 0.84);
      flagShape.closePath();

      const hole = new THREE.Path();
      const dr = hw * 0.36;
      const cy = -fh * 0.44;
      hole.moveTo(0, cy + dr);
      hole.lineTo(dr, cy);
      hole.lineTo(0, cy - dr);
      hole.lineTo(-dr, cy);
      hole.closePath();
      flagShape.holes.push(hole);
    } else {
      // Tibetan rectangular prayer flag
      flagShape.moveTo(-hw, 0);
      flagShape.lineTo(hw, 0);
      flagShape.lineTo(hw, -fh);
      flagShape.lineTo(-hw, -fh);
      flagShape.closePath();
    }

    const flagGeo = new THREE.ExtrudeGeometry(flagShape, { depth: 0.012, bevelEnabled: false });
    flagGeo.translate(0, 0, -0.006);
    addShaded(flagG, flagGeo, col, {
      jitter: 0.025,
      aoBottom: 0.05,
      seed: seed + i,
      castShadow: false,
      receiveShadow: false,
    });
    flagG.userData = { phase: i * 0.72, baseRotY: yaw };
    parent.add(flagG);
    pennants.push(flagG);
  }

  return pennants;
}

/**
 * Curved translucent luminous aurora ribbon band sweeping across the sky with smooth
 * additive edge falloff (zero hard polygon seams). Returns `THREE.Mesh` for shimmer animation.
 */
export function addAuroraRibbon(
  parent: THREE.Object3D,
  opts: {
    x?: number;
    y?: number;
    z?: number;
    radius?: number;
    arcAngle?: number;
    height?: number;
    startAngle?: number;
    segments?: number;
    bottomColor?: number;
    topColor?: number;
    opacity?: number;
    waveAmp?: number;
    seed?: number;
  } = {},
): THREE.Mesh {
  const {
    x = 0,
    y = 4.6,
    z = 0,
    arcAngle = Math.PI * 1.15,
    startAngle = -Math.PI * 0.85,
    bottomColor = 0x3ef0a8,
    topColor = 0x9b5cff,
    opacity = 0.42,
    waveAmp = 0.32,
    seed = 1060,
  } = opts;
  const r = Math.max(0.8, opts.radius ?? 3.8);
  const h = Math.max(0.35, opts.height ?? 1.25);
  const segs = Math.max(8, Math.round(opts.segments ?? 24));
  const vRows = 3; // 4 vertical vertices: bottom fade, bright band, upper tint, top fade

  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const cBot = new THREE.Color(bottomColor);
  const cTop = new THREE.Color(topColor);
  const tmp = new THREE.Color();

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = startAngle + u * arcAngle;
    const endFade = Math.sin(u * Math.PI);
    const waveR = r + Math.sin(u * Math.PI * 3 + seed * 0.3) * waveAmp;
    const waveY = Math.cos(u * Math.PI * 2.5 + seed * 0.2) * waveAmp * 0.45;

    for (let j = 0; j <= vRows; j++) {
      const v = j / vRows;
      // Smooth vertical envelope: 0 at bottom & top, luminous peak around v = 0.33
      const vFade = j === 0 || j === vRows ? 0 : j === 1 ? 1.0 : 0.58;
      const strength = Math.pow(endFade, 1.35) * vFade;

      const rr = waveR + v * waveAmp * 0.35;
      const px = Math.cos(a) * rr;
      const py = waveY + (v - 0.35) * h;
      const pz = Math.sin(a) * rr;
      positions.push(px, py, pz);

      tmp.copy(cBot).lerp(cTop, v);
      colors.push(tmp.r * strength, tmp.g * strength, tmp.b * strength);
    }
  }

  const stride = vRows + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < vRows; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, c, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const mesh = addMesh(parent, geo, mat, x, y, z, false, false);
  return mesh;
}

/**
 * Faceted geometric starburst firework cluster hovering above spires.
 * Returns `THREE.Group` ready for gentle pulse and slow rotation in `animate()`.
 */
export function addFireworkBurst(
  parent: THREE.Object3D,
  opts: {
    x?: number;
    y?: number;
    z?: number;
    radius?: number;
    rays?: number;
    primaryColor?: number;
    secondaryColor?: number;
    coreColor?: number;
    seed?: number;
  } = {},
): THREE.Group {
  const {
    x = 0,
    y = 4.5,
    z = 0,
    primaryColor = 0xffcf4d,
    secondaryColor = 0xff6584,
    coreColor = 0xfff5d6,
    seed = 1090,
  } = opts;
  const r = Math.max(0.25, opts.radius ?? 0.72);
  const rays = Math.max(6, Math.min(20, Math.round(opts.rays ?? 12)));

  const g = new THREE.Group();
  g.position.set(x, y, z);

  // Glowing geometric center core + soft additive burst aura
  addMesh(
    g,
    new THREE.OctahedronGeometry(r * 0.16, 0),
    emissiveGlow(coreColor, 1.5),
    0,
    0,
    0,
    false,
    false,
  );
  addMesh(
    g,
    new THREE.IcosahedronGeometry(r * 0.42, 0),
    new THREE.MeshBasicMaterial({
      color: primaryColor,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    0,
    0,
    0,
    false,
    false,
  );

  // Fibonacci-sphere distributed burst rays + diamond spark tips
  const primaryMat = emissiveGlow(primaryColor, 1.35);
  const secondaryMat = emissiveGlow(secondaryColor, 1.35);
  const rayGeo = new THREE.ConeGeometry(r * 0.042, r * 0.62, 4);
  const tipGeo = new THREE.OctahedronGeometry(r * 0.068, 0);
  const up = new THREE.Vector3(0, 1, 0);
  const golden = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < rays; i++) {
    const dy = 1 - (i / Math.max(1, rays - 1)) * 2;
    const radAtY = Math.sqrt(Math.max(0, 1 - dy * dy));
    const theta = golden * i + seed * 0.3;
    const dir = new THREE.Vector3(
      Math.cos(theta) * radAtY,
      dy,
      Math.sin(theta) * radAtY,
    ).normalize();
    const mat = i % 2 === 0 ? primaryMat : secondaryMat;

    const streak = addMesh(
      g,
      rayGeo,
      mat,
      dir.x * r * 0.44,
      dir.y * r * 0.44,
      dir.z * r * 0.44,
      false,
      false,
    );
    streak.quaternion.setFromUnitVectors(up, dir);

    addMesh(g, tipGeo, mat, dir.x * r * 0.92, dir.y * r * 0.92, dir.z * r * 0.92, false, false);
  }

  parent.add(g);
  return g;
}

/**
 * Minimalist origami birds gliding in an orbit group centered at `(x, y, z)`.
 * Rotate the returned `THREE.Group`'s `rotation.y` in `animate()` to glide the flock;
 * each bird child also stores `userData.leftWing`, `userData.rightWing`, and `userData.phase`.
 */
export function addCirclingBirds(
  parent: THREE.Object3D,
  opts: {
    x?: number;
    y?: number;
    z?: number;
    count?: number;
    orbitRadius?: number;
    color?: number;
    wingSpan?: number;
    seed?: number;
  } = {},
): THREE.Group {
  const { x = 0, y = 3.8, z = 0, color = 0xfaf7f0, seed = 1120 } = opts;
  const count = Math.max(1, Math.min(12, Math.round(opts.count ?? 5)));
  const orbitR = Math.max(0.8, opts.orbitRadius ?? 2.8);
  const span = Math.max(0.12, opts.wingSpan ?? 0.3);

  const orbitG = new THREE.Group();
  orbitG.position.set(x, y, z);

  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.04 * (span / 0.3));
  wingShape.lineTo(span * 0.55, -0.02 * (span / 0.3));
  wingShape.lineTo(span * 0.25, -0.09 * (span / 0.3));
  wingShape.lineTo(0, -0.05 * (span / 0.3));
  wingShape.closePath();

  const bodyMat = matte(color, 0.85, 0.02);
  const wingMat = matte(shiftHexLightness(color, -0.04), 0.85, 0.02);

  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + detOffset(i, seed) * 0.28;
    const r = orbitR + detOffset(i + 7, seed) * 0.42;
    const by = detOffset(i + 15, seed) * 0.38;

    const birdG = new THREE.Group();
    birdG.position.set(Math.cos(a) * r, by, Math.sin(a) * r);
    // Orient bird tangent to the counter-clockwise orbit circle
    birdG.rotation.y = -a;

    // Sleek origami diamond body
    const body = addMesh(
      birdG,
      new THREE.OctahedronGeometry(span * 0.16, 0),
      bodyMat,
      0,
      0,
      0,
      false,
      false,
    );
    body.scale.set(0.55, 0.45, 1.8);

    // Left & right swept origami wings pivoted cleanly at the body centerline
    const rightWingG = new THREE.Group();
    const rwGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.012, bevelEnabled: false });
    rwGeo.rotateX(Math.PI / 2);
    addMesh(rightWingG, rwGeo, wingMat, 0, 0, 0, false, false);
    rightWingG.rotation.z = 0.22;
    birdG.add(rightWingG);

    const leftWingG = new THREE.Group();
    const lwGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.012, bevelEnabled: false });
    lwGeo.rotateX(Math.PI / 2);
    lwGeo.scale(-1, 1, 1);
    addMesh(leftWingG, lwGeo, wingMat, 0, 0, 0, false, false);
    leftWingG.rotation.z = -0.22;
    birdG.add(leftWingG);

    birdG.userData = {
      leftWing: leftWingG,
      rightWing: rightWingG,
      phase: i * 1.15,
      baseY: by,
    };
    orbitG.add(birdG);
  }

  parent.add(orbitG);
  return orbitG;
}

export type DriftingParticleKind = 'petal' | 'snowflake' | 'mote' | 'gulal' | 'leaf' | 'pollen';

export type DriftingParticleItem = {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  radius: number;
  angle: number;
  phase: number;
  speed: number;
  spinSpeed: number;
};

export type DriftingParticlesHandle = {
  group: THREE.Group;
  particles: DriftingParticleItem[];
};

const PARTICLE_DEFAULT_COLORS: Record<DriftingParticleKind, number[]> = {
  petal: [0xf7a8c6, 0xfdc8dc, 0xfff0f6],
  snowflake: [0xf2f8ff, 0xd8ecff, 0xffffff],
  mote: [0xffd066, 0xffae42, 0xffe699],
  gulal: [0xff5e9b, 0xffc83d, 0x45d6c5, 0x9c6bff],
  leaf: [0xd9562b, 0xe8902c, 0xc23828, 0xf0be42],
  pollen: [0xffe066, 0xfff099, 0xf5c842],
};

/**
 * Lightweight drifting atmospheric particles (`petal` | `snowflake` | `mote` | `gulal` | `leaf` | `pollen`)
 * returning `{ group, particles }` with deterministic spawn coordinates and motion parameters
 * for smooth looping drift in `animate()`.
 */
export function addDriftingParticles(
  parent: THREE.Object3D,
  opts: {
    count?: number;
    kind?: DriftingParticleKind;
    colors?: number[];
    spread?: number;
    minY?: number;
    maxY?: number;
    size?: number;
    seed?: number;
  } = {},
): DriftingParticlesHandle {
  const { kind = 'mote', spread = 3.4, minY = 0.6, seed = 1150 } = opts;
  const count = Math.max(1, Math.min(40, Math.round(opts.count ?? 16)));
  const maxY = Math.max(minY + 0.5, opts.maxY ?? 4.6);
  const colors =
    opts.colors && opts.colors.length > 0 ? opts.colors : PARTICLE_DEFAULT_COLORS[kind];
  const baseSize = Math.max(
    0.025,
    opts.size ?? (kind === 'gulal' ? 0.14 : kind === 'pollen' ? 0.042 : 0.068),
  );

  const group = new THREE.Group();
  const particles: DriftingParticleItem[] = [];

  // Shared ultra-lightweight geometry per particle kind
  let geo: THREE.BufferGeometry;
  if (kind === 'petal' || kind === 'leaf') {
    geo = new THREE.OctahedronGeometry(baseSize, 0);
    geo.scale(kind === 'leaf' ? 0.9 : 0.72, 0.24, 1.35);
  } else if (kind === 'snowflake') {
    geo = new THREE.OctahedronGeometry(baseSize, 0);
    geo.scale(1, 0.35, 1);
  } else if (kind === 'gulal') {
    geo = new THREE.IcosahedronGeometry(baseSize, 0);
  } else {
    geo = new THREE.OctahedronGeometry(baseSize, 0);
    geo.scale(0.75, 1.25, 0.75);
  }

  const mats = colors.map((col) => {
    if (kind === 'gulal') {
      return new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
    }
    if (kind === 'mote' || kind === 'pollen' || kind === 'snowflake') {
      return emissiveGlow(col, kind === 'snowflake' ? 0.85 : 1.25);
    }
    return matte(col, 0.82, 0.02);
  });

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + detOffset(i, seed) * 0.45;
    const r = 0.85 + Math.abs(detOffset(i + 11, seed)) * spread * 0.65;
    const bx = Math.cos(angle) * r;
    const bz = Math.sin(angle) * r;
    const by = minY + ((Math.abs(detOffset(i + 23, seed)) + i / count) % 1) * (maxY - minY);
    const phase = i * 1.13 + Math.abs(detOffset(i + 31, seed)) * 2.5;
    const speed = 0.45 + (i % 5) * 0.14;
    const spinSpeed = (i % 2 === 0 ? 1 : -1) * (0.7 + (i % 4) * 0.3);

    const mesh = addMesh(group, geo, mats[i % mats.length], bx, by, bz, false, false);
    mesh.userData = { baseX: bx, baseY: by, baseZ: bz, radius: r, angle, phase, speed, spinSpeed };
    particles.push({
      mesh,
      baseX: bx,
      baseY: by,
      baseZ: bz,
      radius: r,
      angle,
      phase,
      speed,
      spinSpeed,
    });
  }

  parent.add(group);
  return { group, particles };
}

/**
 * Crisp extruded glowing geometric crescent moon with soft additive halo and optional
 * twin faceted diamond stars nestled inside the crescent curve.
 */
export function addCrescentMoon(
  parent: THREE.Object3D,
  opts: {
    x?: number;
    y?: number;
    z?: number;
    rotY?: number;
    radius?: number;
    depth?: number;
    color?: number;
    starColor?: number;
    emissiveIntensity?: number;
    includeStars?: boolean;
    seed?: number;
  } = {},
): THREE.Group {
  const {
    x = 0,
    y = 4.8,
    z = 0,
    rotY = 0,
    color = 0xffe494,
    starColor = 0xfff4c2,
    emissiveIntensity = 1.3,
    includeStars = true,
  } = opts;
  const r = Math.max(0.16, opts.radius ?? 0.52);
  const depth = Math.max(0.03, opts.depth ?? r * 0.24);

  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const cresGeo = createCrescentGeometry(r, depth, 14);
  addMesh(g, cresGeo, emissiveGlow(color, emissiveIntensity), 0, 0, 0, false, false);

  // Subtle soft golden moon halo
  addMesh(
    g,
    new THREE.IcosahedronGeometry(r * 1.12, 0),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    -r * 0.14,
    0,
    0,
    false,
    false,
  );

  // Twin crisp faceted diamond stars nested gracefully in the crescent embrace
  if (includeStars) {
    const starMat = emissiveGlow(starColor, emissiveIntensity + 0.15);
    const stars = [
      { x: r * 0.42, y: r * 0.14, s: r * 0.2 },
      { x: r * 0.72, y: -r * 0.22, s: r * 0.13 },
    ];
    for (const st of stars) {
      const sg = new THREE.Group();
      sg.position.set(st.x, st.y, 0);
      const vSpire = addMesh(
        sg,
        new THREE.OctahedronGeometry(st.s, 0),
        starMat,
        0,
        0,
        0,
        false,
        false,
      );
      vSpire.scale.set(0.42, 1.35, 0.42);
      const hSpire = addMesh(
        sg,
        new THREE.OctahedronGeometry(st.s, 0),
        starMat,
        0,
        0,
        0,
        false,
        false,
      );
      hSpire.scale.set(1.35, 0.42, 0.42);
      g.add(sg);
    }
  }

  parent.add(g);
  return g;
}
