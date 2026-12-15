import * as THREE from 'three';
import {
  addArchFacade,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addCarvedStairs,
  addCirclingBirds,
  addDriftingParticles,
  addLotusCluster,
  addMesh,
  addPalmTree,
  addSculptedCloud,
  addShaded,
  addWaterPool,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * Helper: Sculpted Khmer corbelled lotus-bud `prang` tower silhouette with redented
 * cruciform tiers and a fluted lotus-bud spire crown.
 */
function addKhmerPrangCrown(
  parent: THREE.Object3D,
  opts: {
    x: number;
    y: number;
    z: number;
    baseRadius: number;
    height: number;
    tiers: number;
    stoneColor: number;
    trimColor: number;
    seed: number;
  },
): THREE.Group {
  const { x, y, z, baseRadius, height, tiers, stoneColor, trimColor, seed } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);

  // Stacked redented lotus-tier moldings tapering along a convex paraboloid curve
  const tierH = (height * 0.72) / tiers;
  for (let i = 0; i < tiers; i++) {
    const u = i / tiers;
    const r = baseRadius * Math.pow(1 - u * 0.56, 0.82);
    const ty = i * tierH;
    // Main cruciform-stepped redented square block
    addBeveledBlock(
      g,
      r * 1.9,
      tierH * 0.88,
      r * 1.9,
      i % 2 === 0 ? stoneColor : trimColor,
      0,
      ty + tierH * 0.44,
      0,
      {
        bevel: Math.min(0.02, r * 0.08),
        seed: seed + i * 3,
      },
    );
    // Projecting axial lotus-petal pediments on all 4 cardinal sides
    addBeveledBlock(g, r * 1.15, tierH * 0.76, r * 2.18, trimColor, 0, ty + tierH * 0.42, 0, {
      bevel: 0.012,
      seed: seed + i * 3 + 1,
    });
    addBeveledBlock(g, r * 2.18, tierH * 0.76, r * 1.15, trimColor, 0, ty + tierH * 0.42, 0, {
      bevel: 0.012,
      seed: seed + i * 3 + 2,
    });
  }

  // Crown fluted lotus-bud apex (8-lobed organic Khmer spire cap)
  const budBaseY = height * 0.7;
  const budH = height * 0.34;
  const topR = baseRadius * 0.46;
  const lotusShape = (a: number) => 1 + 0.09 * Math.cos(a * 8);
  const budGeo = loftProfile(
    [
      { y: budBaseY, rx: topR * 1.04, rz: topR * 1.04, shape: lotusShape },
      { y: budBaseY + budH * 0.28, rx: topR * 0.98, rz: topR * 0.98, shape: lotusShape },
      { y: budBaseY + budH * 0.62, rx: topR * 0.66, rz: topR * 0.66, shape: lotusShape },
      { y: budBaseY + budH * 0.9, rx: topR * 0.26, rz: topR * 0.26 },
      { y: budBaseY + budH, rx: 0.025, rz: 0.025 },
    ],
    16,
  );
  addShaded(g, budGeo, stoneColor, {
    jitter: 0.036,
    aoBottom: 0.1,
    topLift: 0.07,
    seed: seed + 40,
  });

  parent.add(g);
  return g;
}

/**
 * Day 12 — LOTUS SPIRE SANCTUARY (Khmer Quincunx Five-Tower Lotus Temple & Moat, Angkor)
 * Wide reflective lotus moat island, elevated stone causeway bridge with twin carved naga
 * balustrades, outer cloistered gallery colonnade & entrance gopura, raised second sandstone
 * platform with steep axial stairs, inner sanctum terrace, and five unmistakable clustered
 * corbelled lotus-bud prang towers with gilded bronze finials.
 */
export function buildDay12LotusTemple(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xf4eee2,
      goldenBg: 0xf9dfc2,
      twilightBg: 0x202138,
      darkBg: 0x141526,
      sunColor: 0xffecc9,
      hemiSky: 0xfff3de,
      hemiGround: 0x4e664b,
    },
    { color: 0xffb854, intensity: 0, distance: 7.4, decay: 1.5, x: 0, y: 2.1, z: 0.45 },
  );
  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  const sandstone = 0xc4b094;
  const sandstoneLight = 0xd6c5aa;
  const laterite = 0x8f7c66;
  const mossStone = 0x7b8064;
  const darkRecess = 0x3b332b;
  const bronzeGold = 0xdba33b;
  const moatWater = 0x3a8c8a;

  // --- ISLAND: Wide tropical Khmer sanctuary moat island ---
  buildSculptedIsland(islandGroup, {
    topColor: 0x5c8556,
    rimColor: 0x6f685a,
    rockColor: 0x635b4f,
    deepRockColor: 0x4d463c,
    radius: 3.65,
    depth: 1.7,
    sides: 12,
    cragginess: 0.16,
    seed: 1201,
  });

  // --- BLUEPRINT WIREFRAME ---
  const bpCol = 0xd49c48;
  addBlueprintBox(blueprintGroup, 3.2, 0.54, 3.2, 0, 0.5, -0.1, bpCol);
  addBlueprintBox(blueprintGroup, 2.2, 0.56, 2.2, 0, 1.05, -0.1, bpCol);
  addBlueprintCylinder(blueprintGroup, 0.32, 0.54, 2.6, 8, 0, 2.95, -0.1, bpCol);
  addBlueprintCone(blueprintGroup, 0.36, 0.85, 8, 0, 4.55, -0.1, bpCol);
  for (const [cx, cz] of [
    [-0.78, -0.88],
    [0.78, -0.88],
    [-0.78, 0.68],
    [0.78, 0.68],
  ]) {
    addBlueprintCone(blueprintGroup, 0.3, 1.85, 8, cx, 2.65, cz, bpCol);
  }

  // --- STAGE 1 (index 0): Wide reflective rectangular lotus moat ---
  addWaterPool(stageGroups[0], {
    x: 0,
    y: 0.11,
    z: -0.05,
    width: 5.1,
    depth: 5.1,
    shape: 'rect',
    waterColor: moatWater,
    copingColor: laterite,
    basinColor: 0x224c4f,
    copingHeight: 0.13,
    seed: 1210,
  });

  // --- STAGE 2 (index 1): Inner masonry sanctuary island rising out of the moat ---
  addBeveledBlock(stageGroups[1], 3.44, 0.3, 3.44, laterite, 0, 0.25, -0.1, {
    bevel: 0.03,
    seed: 1215,
  });
  addBeveledBlock(stageGroups[1], 3.3, 0.14, 3.3, sandstone, 0, 0.45, -0.1, {
    bevel: 0.02,
    seed: 1216,
  });

  // --- STAGE 3 (index 2): Elevated stone axial causeway bridge across the front moat ---
  addBeveledBlock(stageGroups[2], 0.84, 0.22, 1.38, sandstoneLight, 0, 0.32, 2.18, {
    bevel: 0.022,
    seed: 1220,
  });
  // Stone causeway bridge piers anchored into the moat floor
  for (const pz of [1.85, 2.38, 2.82]) {
    for (const px of [-0.3, 0.3]) {
      addBeveledBlock(stageGroups[2], 0.18, 0.28, 0.18, laterite, px, 0.18, pz, {
        bevel: 0.014,
        seed: 1222,
      });
    }
  }
  addCarvedStairs(stageGroups[2], {
    steps: 3,
    width: 0.8,
    totalHeight: 0.24,
    totalDepth: 0.34,
    color: sandstone,
    cheekColor: laterite,
    x: 0,
    y: 0.12,
    z: 2.94,
    rotY: Math.PI,
    seed: 1225,
  });

  // --- STAGE 4 (index 3): Twin carved Naga serpent balustrades flanking the causeway ---
  for (const side of [-1, 1]) {
    const nx = side * 0.42;
    // Long carved serpent body coping bar along the causeway edge
    addBeveledBlock(stageGroups[3], 0.11, 0.15, 1.32, sandstone, nx, 0.5, 2.18, {
      bevel: 0.018,
      seed: 1230 + side,
    });
    // Flared fanned multi-headed Naga cobra hood rising at the causeway entrance
    const hoodGeo = loftProfile(
      [
        { y: 0, rx: 0.08, rz: 0.07 },
        { y: 0.16, rx: 0.16, rz: 0.06 },
        { y: 0.34, rx: 0.22, rz: 0.05 },
        { y: 0.44, rx: 0.14, rz: 0.04 },
        { y: 0.5, rx: 0.04, rz: 0.03 },
      ],
      8,
    );
    addShaded(stageGroups[3], hoodGeo, sandstoneLight, {
      x: nx * 1.08,
      y: 0.46,
      z: 2.78,
      ry: side * 0.22,
      jitter: 0.035,
      seed: 1234 + side,
    });
    // Tiny sculpted crest bead atop each Naga hood
    addShaded(stageGroups[3], new THREE.OctahedronGeometry(0.045, 0), bronzeGold, {
      x: nx * 1.08,
      y: 0.99,
      z: 2.78,
      roughness: 0.42,
      metalness: 0.46,
      seed: 1236 + side,
    });
  }

  // --- STAGE 5 (index 4): Outer cloistered gallery perimeter plinth & corner pavilions ---
  const galSpan = 3.06;
  const galH = 0.54;
  for (const [cx, cz] of [
    [-galSpan * 0.5, -0.1 - galSpan * 0.5],
    [galSpan * 0.5, -0.1 - galSpan * 0.5],
    [-galSpan * 0.5, -0.1 + galSpan * 0.5],
    [galSpan * 0.5, -0.1 + galSpan * 0.5],
  ]) {
    addBeveledBlock(stageGroups[4], 0.46, galH, 0.46, sandstone, cx, 0.5 + galH * 0.5, cz, {
      bevel: 0.018,
      seed: 1240,
    });
    addBeveledBlock(stageGroups[4], 0.52, 0.12, 0.52, mossStone, cx, 0.5 + galH + 0.06, cz, {
      bevel: 0.015,
      seed: 1241,
    });
  }

  // --- STAGE 6 (index 5): Outer cloistered gallery colonnades along all 4 sides ---
  for (let side = 0; side < 4; side++) {
    const sideG = new THREE.Group();
    sideG.position.set(0, 0.5, -0.1);
    sideG.rotation.y = (side * Math.PI) / 2;
    // Rear gallery inner wall & pillared outer veranda
    addBeveledBlock(sideG, 2.58, 0.48, 0.14, laterite, 0, 0.24, -galSpan * 0.48, {
      bevel: 0.012,
      seed: 1245 + side,
    });
    for (let p = -3; p <= 3; p++) {
      if (side === 2 && Math.abs(p) <= 1) continue; // Leave front gopura entrance open
      addBeveledBlock(
        sideG,
        0.09,
        0.48,
        0.09,
        sandstoneLight,
        p * 0.38,
        0.24,
        -galSpan * 0.5 + 0.12,
        {
          bevel: 0.008,
          seed: 1250 + p,
        },
      );
    }
    // Corbelled gallery stone roof cornice
    addBeveledBlock(sideG, 2.66, 0.11, 0.34, mossStone, 0, 0.52, -galSpan * 0.47, {
      bevel: 0.015,
      seed: 1260 + side,
    });
    addBeveledBlock(sideG, 2.62, 0.09, 0.22, sandstone, 0, 0.61, -galSpan * 0.47, {
      bevel: 0.012,
      seed: 1264 + side,
    });
    stageGroups[5].add(sideG);
  }

  // --- STAGE 7 (index 6): Monumental front entrance Gopura pavilion ---
  addArchFacade(stageGroups[6], {
    x: 0,
    y: 0.5,
    z: 1.44,
    width: 1.06,
    height: 0.88,
    depth: 0.44,
    archWidth: 0.46,
    archHeight: 0.58,
    style: 'pointed',
    color: sandstoneLight,
    archivoltColor: sandstone,
    keystoneColor: bronzeGold,
    seed: 1270,
  });
  addKhmerPrangCrown(stageGroups[6], {
    x: 0,
    y: 1.34,
    z: 1.44,
    baseRadius: 0.32,
    height: 0.68,
    tiers: 3,
    stoneColor: sandstone,
    trimColor: laterite,
    seed: 1272,
  });

  // --- STAGE 8 (index 7): Raised second weathered-sandstone platform ---
  addBeveledBlock(stageGroups[7], 2.34, 0.28, 2.34, laterite, 0, 0.64, -0.1, {
    bevel: 0.025,
    seed: 1280,
  });
  addBeveledBlock(stageGroups[7], 2.2, 0.3, 2.2, sandstone, 0, 0.92, -0.1, {
    bevel: 0.025,
    seed: 1281,
  });
  addBeveledBlock(stageGroups[7], 2.28, 0.09, 2.28, sandstoneLight, 0, 1.1, -0.1, {
    bevel: 0.014,
    seed: 1282,
  });

  // --- STAGE 9 (index 8): Four steep axial Khmer stairways ascending second platform ---
  const stairDirs = [
    { x: 0, z: 1.14, rotY: Math.PI },
    { x: 0, z: -1.34, rotY: 0 },
    { x: 1.24, z: -0.1, rotY: -Math.PI / 2 },
    { x: -1.24, z: -0.1, rotY: Math.PI / 2 },
  ];
  stairDirs.forEach((st, i) => {
    addCarvedStairs(stageGroups[8], {
      steps: 5,
      width: 0.56,
      totalHeight: 0.62,
      totalDepth: 0.48,
      color: sandstoneLight,
      cheekColor: laterite,
      x: st.x,
      y: 0.5,
      z: st.z,
      rotY: st.rotY,
      seed: 1285 + i * 5,
    });
  });

  // --- STAGE 10 (index 9): Inner sanctum terrace & miniature axial steps ---
  addBeveledBlock(stageGroups[9], 1.72, 0.44, 1.72, sandstone, 0, 1.36, -0.1, {
    bevel: 0.024,
    seed: 1300,
  });
  addBeveledBlock(stageGroups[9], 1.8, 0.09, 1.8, sandstoneLight, 0, 1.6, -0.1, {
    bevel: 0.015,
    seed: 1301,
  });
  addCarvedStairs(stageGroups[9], {
    steps: 4,
    width: 0.48,
    totalHeight: 0.5,
    totalDepth: 0.34,
    color: sandstoneLight,
    cheekColor: laterite,
    x: 0,
    y: 1.14,
    z: 0.88,
    rotY: Math.PI,
    seed: 1302,
  });

  // --- STAGE 11 (index 10): Four corner prang tower sanctum bases (quincunx frame) ---
  const cornerCoords: [number, number][] = [
    [-0.68, -0.78],
    [0.68, -0.78],
    [-0.68, 0.58],
    [0.68, 0.58],
  ];
  cornerCoords.forEach(([cx, cz], i) => {
    addBeveledBlock(stageGroups[10], 0.52, 0.62, 0.52, sandstone, cx, 1.94, cz, {
      bevel: 0.02,
      seed: 1310 + i * 3,
    });
    // Projecting cruciform false-door porches
    addBeveledBlock(stageGroups[10], 0.28, 0.52, 0.62, sandstoneLight, cx, 1.9, cz, {
      bevel: 0.012,
      seed: 1311 + i * 3,
    });
    addBeveledBlock(stageGroups[10], 0.62, 0.52, 0.28, sandstoneLight, cx, 1.9, cz, {
      bevel: 0.012,
      seed: 1312 + i * 3,
    });
  });

  // --- STAGE 12 (index 11): Central soaring prang tower sanctum chamber & 4 cardinal porches ---
  addBeveledBlock(stageGroups[11], 0.86, 0.96, 0.86, sandstone, 0, 2.12, -0.1, {
    bevel: 0.028,
    seed: 1325,
  });
  for (let side = 0; side < 4; side++) {
    const pG = new THREE.Group();
    pG.position.set(0, 1.64, -0.1);
    pG.rotation.y = (side * Math.PI) / 2;
    addArchFacade(pG, {
      x: 0,
      y: 0,
      z: 0.48,
      width: 0.58,
      height: 0.86,
      depth: 0.22,
      archWidth: 0.28,
      archHeight: 0.56,
      style: 'pointed',
      color: sandstoneLight,
      archivoltColor: laterite,
      seed: 1328 + side,
    });
    // Dark recessed inner shrine chamber behind doorway
    addBeveledBlock(pG, 0.26, 0.52, 0.06, darkRecess, 0, 0.26, 0.39, {
      bevel: 0.005,
      seed: 1332 + side,
    });
    stageGroups[11].add(pG);
  }

  // --- STAGE 13 (index 12): Lower corbelled tiers on the 4 corner prang towers ---
  cornerCoords.forEach(([cx, cz], i) => {
    addKhmerPrangCrown(stageGroups[12], {
      x: cx,
      y: 2.24,
      z: cz,
      baseRadius: 0.28,
      height: 0.72,
      tiers: 3,
      stoneColor: sandstone,
      trimColor: mossStone,
      seed: 1340 + i * 10,
    });
  });

  // --- STAGE 14 (index 13): Upper lotus-bud crowns on all 4 corner prang towers ---
  cornerCoords.forEach(([cx, cz], i) => {
    addKhmerPrangCrown(stageGroups[13], {
      x: cx,
      y: 2.86,
      z: cz,
      baseRadius: 0.21,
      height: 0.88,
      tiers: 3,
      stoneColor: sandstoneLight,
      trimColor: sandstone,
      seed: 1380 + i * 10,
    });
  });

  // --- STAGE 15 (index 14): Soaring central multi-tiered corbelled lotus-bud prang spire ---
  addKhmerPrangCrown(stageGroups[14], {
    x: 0,
    y: 2.58,
    z: -0.1,
    baseRadius: 0.46,
    height: 2.25,
    tiers: 6,
    stoneColor: sandstoneLight,
    trimColor: sandstone,
    seed: 1420,
  });

  // --- STAGE 16 (index 15): Gilded bronze finials crowning all 5 quincunx towers ---
  const addBronzeFinial = (
    parent: THREE.Object3D,
    fx: number,
    fy: number,
    fz: number,
    s: number,
    sd: number,
  ) => {
    addShaded(parent, new THREE.CylinderGeometry(0.018 * s, 0.055 * s, 0.36 * s, 6), bronzeGold, {
      x: fx,
      y: fy + 0.18 * s,
      z: fz,
      roughness: 0.36,
      metalness: 0.56,
      seed: sd,
    });
    addShaded(parent, new THREE.OctahedronGeometry(0.068 * s, 0), bronzeGold, {
      x: fx,
      y: fy + 0.38 * s,
      z: fz,
      roughness: 0.32,
      metalness: 0.62,
      seed: sd + 1,
    });
  };
  addBronzeFinial(stageGroups[15], 0, 4.84, -0.1, 1.35, 1460);
  cornerCoords.forEach(([cx, cz], i) => {
    addBronzeFinial(stageGroups[15], cx, 3.74, cz, 0.92, 1465 + i * 3);
  });
  addBronzeFinial(stageGroups[15], 0, 2.02, 1.44, 0.72, 1480);

  // --- EMBELLISHMENT [0]: Pink lotus blossoms across moat, stone lions & tropical palms ---
  const lotusSpots: [number, number, number][] = [
    [-1.85, 1.85, 1.0],
    [1.82, 1.9, 0.92],
    [-2.05, -1.78, 0.95],
    [1.98, -1.82, 0.88],
    [-1.98, 0.22, 0.82],
    [2.02, -0.35, 0.85],
  ];
  lotusSpots.forEach(([lx, lz, sc], i) => {
    addLotusCluster(embellishmentGroups[0], lx, 0.21, lz, {
      scale: sc,
      pads: 4,
      blossoms: 2,
      petalColor: i % 2 === 0 ? 0xf59ab8 : 0xf9b8ce,
      seed: 1490 + i * 15,
    });
  });
  // Moss-draped guardian stone lions flanking the front causeway entrance
  for (const side of [-1, 1]) {
    const lx = side * 0.62;
    addBeveledBlock(embellishmentGroups[0], 0.24, 0.14, 0.3, laterite, lx, 0.2, 2.86, {
      bevel: 0.015,
      seed: 1580 + side,
    });
    addBeveledBlock(embellishmentGroups[0], 0.17, 0.24, 0.22, mossStone, lx, 0.38, 2.84, {
      bevel: 0.025,
      seed: 1582 + side,
    });
    addShaded(embellishmentGroups[0], new THREE.DodecahedronGeometry(0.11, 0), sandstone, {
      x: lx,
      y: 0.56,
      z: 2.88,
      seed: 1584 + side,
    });
  }
  // Tropical Khmer palms framing the outer island banks
  addPalmTree(embellishmentGroups[0], -2.85, 0.12, -2.1, {
    scale: 0.96,
    rotY: 0.6,
    lean: 0.34,
    seed: 1590,
  });
  addPalmTree(embellishmentGroups[0], 2.85, 0.12, -2.0, {
    scale: 0.88,
    rotY: -2.4,
    lean: 0.3,
    seed: 1600,
  });
  addPalmTree(embellishmentGroups[0], -2.82, 0.12, 1.95, {
    scale: 0.82,
    rotY: 1.1,
    lean: 0.26,
    seed: 1610,
  });

  // --- EMBELLISHMENT [1]: Warm sunrise gold sunbeams + glowing amber inner sanctum lamps ---
  const sunBeam = createVolumetricBeam({
    topRadius: 0.42,
    bottomRadius: 1.72,
    height: 4.4,
    radialSegs: 12,
    color: 0xffd785,
    opacity: 0.16,
  });
  const beamMesh = addMesh(
    embellishmentGroups[1],
    sunBeam.geometry,
    sunBeam.material,
    0.58,
    2.95,
    0.25,
    false,
    false,
  );
  beamMesh.rotation.z = 0.26;
  // Glowing amber inner sanctum shrine lamps & causeway incense braziers
  const amberGlow = emissiveGlow(0xffb547, 1.35);
  addMesh(
    embellishmentGroups[1],
    new THREE.BoxGeometry(0.24, 0.46, 0.04),
    amberGlow,
    0,
    1.9,
    0.39,
    false,
    false,
  );
  addMesh(
    embellishmentGroups[1],
    new THREE.BoxGeometry(0.24, 0.46, 0.04),
    amberGlow,
    0,
    1.9,
    -0.59,
    false,
    false,
  );
  for (const sx of [-0.36, 0.36]) {
    addShaded(embellishmentGroups[1], new THREE.CylinderGeometry(0.08, 0.05, 0.16, 6), bronzeGold, {
      x: sx,
      y: 1.72,
      z: 0.72,
      seed: 1620,
    });
    addMesh(
      embellishmentGroups[1],
      new THREE.OctahedronGeometry(0.055, 0),
      amberGlow,
      sx,
      1.86,
      0.72,
      false,
      false,
    );
  }

  // --- EMBELLISHMENT [2]: Shimmering moat reflections & drifting incense motes ---
  const shimmerBars: THREE.Mesh[] = [];
  const shimmerMat = new THREE.MeshBasicMaterial({
    color: 0xffe9b5,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const shimmerPos: [number, number, number][] = [
    [-1.95, 0.95, 0.56],
    [1.92, 0.85, 0.52],
    [-1.88, -0.92, 0.62],
    [1.95, -0.82, 0.58],
    [0.0, -2.05, 0.72],
  ];
  shimmerPos.forEach(([sx, sz, w], i) => {
    const bar = addMesh(
      embellishmentGroups[2],
      new THREE.BoxGeometry(w, 0.01, 0.045),
      shimmerMat,
      sx,
      0.215,
      sz,
      false,
      false,
    );
    bar.userData = { baseX: sx, phase: i * 1.35 };
    shimmerBars.push(bar);
  });
  const incense = addDriftingParticles(embellishmentGroups[2], {
    count: 14,
    kind: 'mote',
    colors: [0xffd27a, 0xffe9b0, 0xf2b566],
    spread: 1.9,
    minY: 1.4,
    maxY: 4.4,
    size: 0.044,
    seed: 1630,
  });

  // --- EMBELLISHMENT [3]: Sunrise mist clouds & graceful circling white egrets ---
  addSculptedCloud(embellishmentGroups[3], -2.65, 4.55, -1.55, 0.82, 0xfcf0e0, 1640);
  addSculptedCloud(embellishmentGroups[3], 2.58, 4.95, -1.45, 0.68, 0xfbe6d0, 1645);
  const egrets = addCirclingBirds(embellishmentGroups[3], {
    y: 4.55,
    count: 5,
    orbitRadius: 2.75,
    color: 0xffffff,
    wingSpan: 0.34,
    seed: 1650,
  });

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      shimmerBars.forEach((bar) => {
        const d = bar.userData as { baseX: number; phase: number };
        bar.position.x = d.baseX + Math.sin(elapsed * 1.15 + d.phase) * 0.14;
        bar.scale.x = 0.86 + Math.sin(elapsed * 1.7 + d.phase) * 0.18;
      });

      incense.particles.forEach((pt) => {
        const cycle = (elapsed * 0.16 + pt.phase * 0.15) % 1;
        pt.mesh.position.y = 1.35 + cycle * 3.1;
        pt.mesh.position.x = pt.baseX * 0.65 + Math.sin(elapsed * 0.9 + pt.phase) * 0.18;
        pt.mesh.rotation.y = elapsed * pt.spinSpeed;
      });

      egrets.rotation.y = elapsed * 0.28;
      egrets.children.forEach((b) => {
        const d = b.userData as {
          leftWing: THREE.Group;
          rightWing: THREE.Group;
          phase: number;
          baseY: number;
        };
        const flap = Math.sin(elapsed * 4.4 + d.phase) * 0.34;
        d.leftWing.rotation.z = -0.16 - flap;
        d.rightWing.rotation.z = 0.16 + flap;
        b.position.y = d.baseY + Math.sin(elapsed * 1.5 + d.phase) * 0.12;
      });

      const lit = structuralStage >= 8 || embellishmentTier >= 2;
      const target = embellishmentTier >= 2 ? 1.38 : 0.9;
      hearthLight.intensity = lit ? target + Math.sin(elapsed * 2.0) * 0.12 : 0;
    },
  };
}
