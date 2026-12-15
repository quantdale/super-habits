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
  atmosphere: {
    dayBg: number;
    goldenBg: number;
    twilightBg: number;
    darkBg: number;
    sunColor: number;
    hemiSky: number;
    hemiGround: number;
  };
};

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
