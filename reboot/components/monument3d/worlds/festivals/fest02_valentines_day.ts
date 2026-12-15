import * as THREE from 'three';
import {
  addArchFacade,
  addArchRow,
  addBalustrade,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCylinder,
  addCarvedStairs,
  addCirclingBirds,
  addDriftingParticles,
  addFlutedColumn,
  addGlowingLantern,
  addMesh,
  addSculptedCloud,
  addSculptedCypress,
  addShaded,
  addWindow,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { createCurveTube, displaceWatertight } from '@/reboot/studio3d/sculptKit';

/**
 * FESTIVAL 2 — VALENTINE'S DAY: Rose-Trellis Belvedere (Veronese Lover's Loggia)
 *
 * Warm blush-limestone terrace island, two-story cream-stone Venetian pavilion with
 * pierced ogee arches, cantilevered carved stone lover's balcony with balustrade, and
 * a graceful arched wrought-iron botanical cupola trellis draped in climbing crimson roses.
 */
export function buildFestValentinesDay(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xffedf1,
      goldenBg: 0xffccd9,
      twilightBg: 0x6f4362,
      darkBg: 0x251727,
      sunColor: 0xffd0c4,
      hemiSky: 0xffe8ef,
      hemiGround: 0xc98b99,
    },
    { color: 0xffbd8a, intensity: 0, distance: 8.0, decay: 1.55, x: 0, y: 2.35, z: 0.95 },
  );

  const {
    root,
    islandGroup,
    blueprintGroup,
    stageGroups,
    embellishmentGroups,
    hearthLight,
    atmosphere,
  } = scaffold;

  // Signature palette: blush alabaster, crimson rose, plum-iron, botanical sage
  const blushStone = 0xfdf0f2;
  const creamStone = 0xf2dfe0;
  const roseLimestone = 0xe2c3c8;
  const crimsonRose = 0xe85d75;
  const softPinkRose = 0xf7a2b4;
  const plumIron = 0x4a3b47;
  const sageLeaf = 0x6da37a;
  const deepSage = 0x4e7e5a;
  const warmGold = 0xe8b95a;

  const ironMat = matte(plumIron, 0.44, 0.56);

  // --- ISLAND: Warm Blush-Limestone Terrace Island ---
  buildSculptedIsland(islandGroup, {
    topColor: 0xf4e0e4,
    rimColor: 0xd9b3bc,
    rockColor: 0x8e6b78,
    deepRockColor: 0x5f4450,
    radius: 3.12,
    depth: 1.74,
    sides: 11,
    cragginess: 0.2,
    seed: 201,
  });

  // --- BLUEPRINT WIREFRAME: Two-Story Venetian Pavilion, Balcony & Arched Cupola ---
  addBlueprintBox(blueprintGroup, 2.86, 0.4, 2.52, 0, 0.32, 0, 0xe85d75);
  addBlueprintBox(blueprintGroup, 2.18, 1.38, 1.78, 0, 1.24, -0.06, 0xf7a2b4);
  addBlueprintBox(blueprintGroup, 1.28, 0.44, 0.68, 0, 2.08, 1.06, 0xe85d75);
  addBlueprintBox(blueprintGroup, 1.98, 1.22, 1.62, 0, 2.6, -0.06, 0xf7a2b4);
  addBlueprintCylinder(blueprintGroup, 0.45, 0.98, 1.32, 8, 0, 3.92, -0.06, 0xe85d75);

  const deckY = 0.5;
  const pavilionZ = -0.08;

  // --- STAGE 1 (idx 0): Broad Blush-Limestone Courtyard Terrace Plinth ---
  addBeveledBlock(stageGroups[0], 3.12, 0.24, 2.74, roseLimestone, 0, 0.22, 0, {
    bevel: 0.032,
    seed: 210,
  });
  addBeveledBlock(stageGroups[0], 2.78, 0.14, 2.38, creamStone, 0, 0.39, 0, {
    bevel: 0.022,
    seed: 211,
  });
  // Inlaid rose-marble courtyard medallion
  addShaded(stageGroups[0], new THREE.CylinderGeometry(0.68, 0.72, 0.03, 12), crimsonRose, {
    y: 0.47,
    z: 0.15,
    seed: 212,
  });

  // --- STAGE 2 (idx 1): Raised Venetian Pavilion Stylobate & Base Moldings ---
  addBeveledBlock(stageGroups[1], 2.36, 0.14, 1.96, blushStone, 0, deckY + 0.05, pavilionZ, {
    bevel: 0.02,
    seed: 215,
  });
  // Corner carved stone piers at terrace perimeter
  for (const [cx, cz] of [
    [-1.4, -1.2],
    [1.4, -1.2],
    [-1.4, 1.2],
    [1.4, 1.2],
  ]) {
    addBeveledBlock(stageGroups[1], 0.26, 0.36, 0.26, blushStone, cx, 0.58, cz, {
      bevel: 0.016,
      seed: 217,
    });
  }

  // --- STAGE 3 (idx 2): Ceremonial Courtyard Entry Stairs ---
  addCarvedStairs(stageGroups[2], {
    steps: 4,
    width: 1.18,
    totalHeight: 0.4,
    totalDepth: 0.64,
    color: blushStone,
    cheekColor: roseLimestone,
    x: 0,
    y: 0.1,
    z: 1.66,
    hasCheeks: true,
    seed: 220,
  });
  addCarvedStairs(stageGroups[2], {
    steps: 3,
    width: 0.84,
    totalHeight: 0.38,
    totalDepth: 0.48,
    color: creamStone,
    cheekColor: roseLimestone,
    x: -1.78,
    y: 0.1,
    z: 0,
    rotY: -Math.PI / 2,
    hasCheeks: false,
    seed: 224,
  });

  // --- STAGE 4 (idx 3): Courtyard Perimeter Balustrades ---
  addBalustrade(stageGroups[3], {
    length: 2.48,
    height: 0.32,
    color: blushStone,
    trimColor: roseLimestone,
    x: 0,
    y: 0.45,
    z: -1.16,
    posts: 8,
    seed: 228,
  });
  addBalustrade(stageGroups[3], {
    length: 2.08,
    height: 0.32,
    color: blushStone,
    trimColor: roseLimestone,
    x: 1.36,
    y: 0.45,
    z: 0,
    rotY: Math.PI / 2,
    posts: 7,
    seed: 230,
  });
  for (const sx of [-0.95, 0.95]) {
    addBalustrade(stageGroups[3], {
      length: 0.68,
      height: 0.32,
      color: blushStone,
      trimColor: roseLimestone,
      x: sx,
      y: 0.45,
      z: 1.16,
      posts: 3,
      seed: 232,
    });
  }

  // --- STAGE 5 (idx 4): Ground-Floor Front & Rear Pierced Venetian Ogee Arcades ---
  const gfY = deckY + 0.12;
  const gfH = 1.24;
  addArchRow(stageGroups[4], {
    x: 0,
    y: gfY,
    z: pavilionZ + 0.82,
    count: 3,
    bayWidth: 0.72,
    height: gfH,
    depth: 0.2,
    archWidth: 0.48,
    archHeight: 0.98,
    style: 'ogee',
    color: blushStone,
    trimColor: creamStone,
    pierColor: roseLimestone,
    seed: 240,
  });
  addArchRow(stageGroups[4], {
    x: 0,
    y: gfY,
    z: pavilionZ - 0.82,
    rotY: Math.PI,
    count: 3,
    bayWidth: 0.72,
    height: gfH,
    depth: 0.2,
    archWidth: 0.48,
    archHeight: 0.98,
    style: 'ogee',
    color: blushStone,
    trimColor: creamStone,
    pierColor: roseLimestone,
    seed: 245,
  });

  // --- STAGE 6 (idx 5): Ground-Floor Left & Right Ogee Side Loggia Walls ---
  addArchRow(stageGroups[5], {
    x: -1.02,
    y: gfY,
    z: pavilionZ,
    rotY: -Math.PI / 2,
    count: 2,
    bayWidth: 0.74,
    height: gfH,
    depth: 0.2,
    archWidth: 0.5,
    archHeight: 0.96,
    style: 'ogee',
    color: creamStone,
    trimColor: blushStone,
    pierColor: roseLimestone,
    seed: 250,
  });
  addArchRow(stageGroups[5], {
    x: 1.02,
    y: gfY,
    z: pavilionZ,
    rotY: Math.PI / 2,
    count: 2,
    bayWidth: 0.74,
    height: gfH,
    depth: 0.2,
    archWidth: 0.5,
    archHeight: 0.96,
    style: 'ogee',
    color: creamStone,
    trimColor: blushStone,
    pierColor: roseLimestone,
    seed: 255,
  });

  // --- STAGE 7 (idx 6): Interior Loggia Columns & Warm Glowing Core Chamber ---
  for (const [kx, kz] of [
    [-0.96, pavilionZ + 0.76],
    [0.96, pavilionZ + 0.76],
    [-0.96, pavilionZ - 0.76],
    [0.96, pavilionZ - 0.76],
  ]) {
    addFlutedColumn(stageGroups[6], kx, gfY, kz, {
      height: gfH,
      radius: 0.095,
      shaftColor: blushStone,
      trimColor: roseLimestone,
      capitalAccent: warmGold,
      seed: 260,
    });
  }
  // Subtle recessed inner pavilion core wall (leaves loggia deep & shadowed)
  addBeveledBlock(
    stageGroups[6],
    1.48,
    gfH - 0.08,
    1.08,
    roseLimestone,
    0,
    gfY + gfH * 0.48,
    pavilionZ,
    {
      bevel: 0.02,
      seed: 265,
    },
  );
  // Glowing ground-floor courtyard archway portal
  addMesh(
    stageGroups[6],
    new THREE.BoxGeometry(0.46, 0.82, 0.06),
    emissiveGlow(0xffc985, 1.0),
    0,
    gfY + 0.44,
    pavilionZ + 0.54,
    false,
    false,
  );

  // --- STAGE 8 (idx 7): Mid-Story Entablature & Carved Stone Balcony Corbel Brackets ---
  const midY = gfY + gfH + 0.08;
  addBeveledBlock(stageGroups[7], 2.38, 0.16, 1.98, blushStone, 0, midY, pavilionZ, {
    bevel: 0.02,
    seed: 270,
  });
  addBeveledBlock(stageGroups[7], 2.48, 0.08, 2.08, roseLimestone, 0, midY + 0.1, pavilionZ, {
    bevel: 0.014,
    seed: 271,
  });
  // Four sculpted stepped stone corbel brackets cantilevering out to carry the lover's balcony
  for (const bx of [-0.48, -0.16, 0.16, 0.48]) {
    addBeveledBlock(
      stageGroups[7],
      0.11,
      0.24,
      0.44,
      roseLimestone,
      bx,
      midY - 0.06,
      pavilionZ + 1.06,
      {
        bevel: 0.014,
        seed: 275,
      },
    );
    addBeveledBlock(
      stageGroups[7],
      0.09,
      0.14,
      0.28,
      creamStone,
      bx,
      midY - 0.2,
      pavilionZ + 0.98,
      {
        bevel: 0.012,
        seed: 276,
      },
    );
  }

  // --- STAGE 9 (idx 8): Cantilevered Carved Stone Lover's Balcony & Balustrade ---
  const balcY = midY + 0.1;
  const balcZ = pavilionZ + 1.18;
  addBeveledBlock(stageGroups[8], 1.38, 0.11, 0.68, blushStone, 0, balcY, balcZ, {
    bevel: 0.018,
    seed: 280,
  });
  addBalustrade(stageGroups[8], {
    length: 1.34,
    height: 0.34,
    color: blushStone,
    trimColor: roseLimestone,
    x: 0,
    y: balcY + 0.05,
    z: balcZ + 0.28,
    posts: 6,
    seed: 282,
  });
  for (const sx of [-0.64, 0.64]) {
    addBalustrade(stageGroups[8], {
      length: 0.56,
      height: 0.34,
      color: blushStone,
      trimColor: roseLimestone,
      x: sx,
      y: balcY + 0.05,
      z: balcZ,
      rotY: Math.PI / 2,
      posts: 3,
      seed: 284,
    });
  }

  // --- STAGE 10 (idx 9): Second-Story Venetian Belvedere Chamber & Balcony Archway ---
  const ufY = balcY + 0.04;
  const ufH = 1.18;
  // Grand lover's balcony front arched portal wall
  addArchFacade(stageGroups[9], {
    x: 0,
    y: ufY,
    z: pavilionZ + 0.74,
    width: 1.98,
    height: ufH,
    depth: 0.2,
    archWidth: 0.78,
    archHeight: 0.94,
    style: 'pointed',
    color: blushStone,
    archivoltColor: roseLimestone,
    keystoneColor: crimsonRose,
    seed: 290,
  });
  // Warm candlelit interior alcove behind the balcony archway
  addMesh(
    stageGroups[9],
    new THREE.BoxGeometry(0.74, 0.92, 0.06),
    emissiveGlow(0xffc780, 1.18),
    0,
    ufY + 0.46,
    pavilionZ + 0.58,
    false,
    false,
  );
  // Side & rear upper story ogee loggia facades
  addArchRow(stageGroups[9], {
    x: 0,
    y: ufY,
    z: pavilionZ - 0.74,
    rotY: Math.PI,
    count: 3,
    bayWidth: 0.66,
    height: ufH,
    depth: 0.18,
    archWidth: 0.42,
    archHeight: 0.88,
    style: 'ogee',
    color: creamStone,
    trimColor: blushStone,
    pierColor: roseLimestone,
    seed: 292,
  });
  addArchRow(stageGroups[9], {
    x: -0.92,
    y: ufY,
    z: pavilionZ,
    rotY: -Math.PI / 2,
    count: 2,
    bayWidth: 0.68,
    height: ufH,
    depth: 0.18,
    archWidth: 0.44,
    archHeight: 0.86,
    style: 'ogee',
    color: creamStone,
    trimColor: blushStone,
    pierColor: roseLimestone,
    seed: 294,
  });
  addArchRow(stageGroups[9], {
    x: 0.92,
    y: ufY,
    z: pavilionZ,
    rotY: Math.PI / 2,
    count: 2,
    bayWidth: 0.68,
    height: ufH,
    depth: 0.18,
    archWidth: 0.44,
    archHeight: 0.86,
    style: 'ogee',
    color: creamStone,
    trimColor: blushStone,
    pierColor: roseLimestone,
    seed: 296,
  });

  // --- STAGE 11 (idx 10): Upper Windows, Rose Medallions & Deep Venetian Cornice ---
  addBeveledBlock(
    stageGroups[10],
    1.44,
    ufH - 0.1,
    1.04,
    creamStone,
    0,
    ufY + ufH * 0.46,
    pavilionZ,
    {
      bevel: 0.02,
      seed: 300,
    },
  );
  // Flanking glowing mullioned windows on front upper facade
  for (const sx of [-0.66, 0.66]) {
    addWindow(stageGroups[10], {
      x: sx,
      y: ufY + 0.56,
      z: pavilionZ + 0.85,
      w: 0.28,
      h: 0.48,
      glowColor: 0xffd088,
      frameColor: plumIron,
      mullions: true,
    });
    // Carved crimson rose medallion spandrels
    addShaded(stageGroups[10], new THREE.CylinderGeometry(0.11, 0.11, 0.04, 8), crimsonRose, {
      x: sx,
      y: ufY + 0.98,
      z: pavilionZ + 0.86,
      rx: Math.PI / 2,
      seed: 305,
    });
  }
  const roofDeckY = ufY + ufH + 0.06;
  addBeveledBlock(stageGroups[10], 2.22, 0.14, 1.82, blushStone, 0, roofDeckY, pavilionZ, {
    bevel: 0.02,
    seed: 310,
  });

  // --- STAGE 12 (idx 11): Rooftop Parapet Balustrades & Stone Corner Urns ---
  addBalustrade(stageGroups[11], {
    length: 2.04,
    height: 0.28,
    color: blushStone,
    trimColor: roseLimestone,
    x: 0,
    y: roofDeckY + 0.06,
    z: pavilionZ + 0.84,
    posts: 7,
    seed: 315,
  });
  addBalustrade(stageGroups[11], {
    length: 2.04,
    height: 0.28,
    color: blushStone,
    trimColor: roseLimestone,
    x: 0,
    y: roofDeckY + 0.06,
    z: pavilionZ - 0.84,
    posts: 7,
    seed: 316,
  });
  for (const sx of [-1.02, 1.02]) {
    addBalustrade(stageGroups[11], {
      length: 1.62,
      height: 0.28,
      color: blushStone,
      trimColor: roseLimestone,
      x: sx,
      y: roofDeckY + 0.06,
      z: pavilionZ,
      rotY: Math.PI / 2,
      posts: 5,
      seed: 318,
    });
  }
  // Sculpted stone urns on all 4 parapet corners
  for (const [ux, uz] of [
    [-1.02, pavilionZ + 0.84],
    [1.02, pavilionZ + 0.84],
    [-1.02, pavilionZ - 0.84],
    [1.02, pavilionZ - 0.84],
  ]) {
    addShaded(stageGroups[11], new THREE.CylinderGeometry(0.11, 0.075, 0.22, 8), creamStone, {
      x: ux,
      y: roofDeckY + 0.44,
      z: uz,
      seed: 322,
    });
    addShaded(stageGroups[11], new THREE.IcosahedronGeometry(0.095, 0), crimsonRose, {
      x: ux,
      y: roofDeckY + 0.58,
      z: uz,
      seed: 323,
    });
  }

  // --- STAGE 13 (idx 12): Graceful Arched Wrought-Iron Botanical Cupola Trellis Ribs ---
  const cupolaBaseY = roofDeckY + 0.08;
  const cupolaR = 0.88;
  const cupolaH = 1.34;
  // Base iron compression ring
  const baseRing = addMesh(
    stageGroups[12],
    new THREE.TorusGeometry(cupolaR, 0.03, 5, 16),
    ironMat,
    0,
    cupolaBaseY + 0.04,
    pavilionZ,
  );
  baseRing.rotation.x = Math.PI / 2;

  // 8 gracefully curved arched wrought-iron trellis ribs meeting at the crown oculus
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const pts = [
      new THREE.Vector3(
        Math.sin(a) * cupolaR,
        cupolaBaseY + 0.04,
        pavilionZ + Math.cos(a) * cupolaR,
      ),
      new THREE.Vector3(
        Math.sin(a) * (cupolaR * 0.96),
        cupolaBaseY + cupolaH * 0.42,
        pavilionZ + Math.cos(a) * (cupolaR * 0.96),
      ),
      new THREE.Vector3(
        Math.sin(a) * (cupolaR * 0.62),
        cupolaBaseY + cupolaH * 0.82,
        pavilionZ + Math.cos(a) * (cupolaR * 0.62),
      ),
      new THREE.Vector3(Math.sin(a) * 0.22, cupolaBaseY + cupolaH, pavilionZ + Math.cos(a) * 0.22),
    ];
    addMesh(stageGroups[12], createCurveTube(pts, 0.028, 12, 6), ironMat, 0, 0, 0);
  }

  // --- STAGE 14 (idx 13): Secondary Wrought-Iron Trellis Hoops & Delicate Lattice Scrolls ---
  for (const [fracY, radFrac] of [
    [0.34, 0.96],
    [0.64, 0.78],
    [0.88, 0.45],
    [1.0, 0.22],
  ]) {
    const hoop = addMesh(
      stageGroups[13],
      new THREE.TorusGeometry(cupolaR * radFrac, 0.022, 5, 16),
      ironMat,
      0,
      cupolaBaseY + cupolaH * fracY,
      pavilionZ,
    );
    hoop.rotation.x = Math.PI / 2;
  }
  // Delicate iron diagonal lattice struts wrapping the lower cupola bays
  for (let i = 0; i < 8; i++) {
    const a1 = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const a2 = ((i + 1) / 8) * Math.PI * 2 + Math.PI / 8;
    const midA = (a1 + a2) / 2;
    const archPts = [
      new THREE.Vector3(
        Math.sin(a1) * cupolaR * 0.96,
        cupolaBaseY + 0.16,
        pavilionZ + Math.cos(a1) * cupolaR * 0.96,
      ),
      new THREE.Vector3(
        Math.sin(midA) * cupolaR * 0.98,
        cupolaBaseY + 0.52,
        pavilionZ + Math.cos(midA) * cupolaR * 0.98,
      ),
      new THREE.Vector3(
        Math.sin(a2) * cupolaR * 0.96,
        cupolaBaseY + 0.16,
        pavilionZ + Math.cos(a2) * cupolaR * 0.96,
      ),
    ];
    addMesh(stageGroups[13], createCurveTube(archPts, 0.016, 8, 5), ironMat, 0, 0, 0);
  }

  // --- STAGE 15 (idx 14): Sculpted Crimson & Blush Climbing Roses Draped on Trellis & Balcony ---
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.2;
    const t = 0.18 + (i % 4) * 0.2;
    const rad = cupolaR * (1 - t * 0.48) + 0.05;
    const ry = cupolaBaseY + cupolaH * t;
    const rx = Math.sin(a) * rad;
    const rz = pavilionZ + Math.cos(a) * rad;

    // Sage foliage cluster
    const leafGeo = displaceWatertight(new THREE.IcosahedronGeometry(0.14, 0), {
      ampX: 0.03,
      ampY: 0.025,
      ampZ: 0.03,
      seed: 340 + i,
    });
    addShaded(stageGroups[14], leafGeo, i % 2 === 0 ? sageLeaf : deepSage, {
      x: rx,
      y: ry,
      z: rz,
      seed: 360 + i,
    });
    // Crimson & blush sculpted rose blossom
    addShaded(
      stageGroups[14],
      new THREE.DodecahedronGeometry(0.088, 0),
      i % 3 === 0 ? softPinkRose : crimsonRose,
      {
        x: rx * 1.07,
        y: ry + 0.04,
        z: rz + Math.cos(a) * 0.06,
        seed: 380 + i,
      },
    );
  }
  // Cascading rose garland spilling over the front lover's balcony balustrade
  for (let b = -2; b <= 2; b++) {
    const gx = b * 0.26;
    const gy = balcY + 0.38 - Math.abs(b) * 0.05;
    addShaded(stageGroups[14], new THREE.IcosahedronGeometry(0.11, 0), sageLeaf, {
      x: gx,
      y: gy,
      z: balcZ + 0.34,
      seed: 400 + b,
    });
    addShaded(
      stageGroups[14],
      new THREE.DodecahedronGeometry(0.078, 0),
      b % 2 === 0 ? crimsonRose : softPinkRose,
      {
        x: gx,
        y: gy + 0.03,
        z: balcZ + 0.41,
        seed: 410 + b,
      },
    );
  }

  // --- STAGE 16 (idx 15): Wrought-Iron Cupola Lantern Crown & Gilded Rose-Bud Finial ---
  const finY = cupolaBaseY + cupolaH;
  addShaded(stageGroups[15], new THREE.ConeGeometry(0.24, 0.34, 8), plumIron, {
    y: finY + 0.16,
    z: pavilionZ,
    roughness: 0.44,
    metalness: 0.56,
    seed: 420,
  });
  addShaded(stageGroups[15], new THREE.CylinderGeometry(0.025, 0.04, 0.32, 6), warmGold, {
    y: finY + 0.44,
    z: pavilionZ,
    roughness: 0.32,
    metalness: 0.65,
    seed: 421,
  });
  // Sculpted glowing rose-gold heart/bud crown gem
  addMesh(
    stageGroups[15],
    new THREE.OctahedronGeometry(0.12, 0),
    emissiveGlow(0xff9bb0, 1.3),
    0,
    finY + 0.64,
    pavilionZ,
    false,
    false,
  );

  // --- EMBELLISHMENT [0]: Terraced Rose Hedges, Cypress Urns & Carved Stone Garden Bench ---
  // Twin cypresses in blush-stone garden urns flanking the rear terrace
  for (const [cx, cz, sIdx] of [
    [-2.2, -1.25, 0],
    [2.22, -1.18, 1],
    [-2.15, 1.32, 2],
    [2.18, 1.28, 3],
  ]) {
    addShaded(embellishmentGroups[0], new THREE.CylinderGeometry(0.2, 0.14, 0.28, 8), creamStone, {
      x: cx,
      y: 0.25,
      z: cz,
      seed: 430 + sIdx,
    });
    addSculptedCypress(
      embellishmentGroups[0],
      cx,
      0.36,
      cz,
      sIdx < 2 ? 0.86 : 0.72,
      0x4f8c62,
      435 + sIdx,
    );
  }
  // Terraced sculpted rose hedges along the island rim
  for (let h = 0; h < 6; h++) {
    const a = (h / 6) * Math.PI * 2 + 0.55;
    const hx = Math.sin(a) * 2.48;
    const hz = Math.cos(a) * 2.18;
    if (hz > 1.35 && Math.abs(hx) < 0.85) continue;
    const bushGeo = displaceWatertight(new THREE.IcosahedronGeometry(0.28, 1), {
      ampX: 0.06,
      ampY: 0.04,
      ampZ: 0.06,
      seed: 445 + h,
    });
    const bush = addShaded(embellishmentGroups[0], bushGeo, sageLeaf, {
      x: hx,
      y: 0.26,
      z: hz,
      seed: 455 + h,
    });
    bush.scale.y = 0.72;
    // Crimson blossoms dotting each rose hedge
    for (let b = 0; b < 3; b++) {
      const ba = a + b * 2.1;
      addShaded(
        embellishmentGroups[0],
        new THREE.DodecahedronGeometry(0.062, 0),
        b % 2 === 0 ? crimsonRose : softPinkRose,
        {
          x: hx + Math.cos(ba) * 0.16,
          y: 0.38 + (b % 2) * 0.05,
          z: hz + Math.sin(ba) * 0.16,
          seed: 465 + h * 3 + b,
        },
      );
    }
  }
  // Carved cream-stone garden bench overlooking the front courtyard
  const benchG = new THREE.Group();
  benchG.position.set(1.52, 0.14, 1.72);
  benchG.rotation.y = -0.48;
  addBeveledBlock(benchG, 0.72, 0.07, 0.28, blushStone, 0, 0.22, 0, { bevel: 0.012, seed: 475 });
  for (const bx of [-0.26, 0.26]) {
    addBeveledBlock(benchG, 0.1, 0.2, 0.24, roseLimestone, bx, 0.1, 0, { bevel: 0.01, seed: 476 });
  }
  embellishmentGroups[0].add(benchG);

  // --- EMBELLISHMENT [1]: Candlelit Balcony Glow Beam & Hanging Golden Lanterns ---
  const candleBeam = createVolumetricBeam({
    topRadius: 0.22,
    bottomRadius: 0.88,
    height: 1.95,
    radialSegs: 12,
    color: 0xffc785,
    opacity: 0.22,
  });
  const beamMesh = addMesh(
    embellishmentGroups[1],
    candleBeam.geometry,
    candleBeam.material,
    0,
    ufY + 0.56,
    balcZ + 0.28,
    false,
    false,
  );
  beamMesh.rotation.x = Math.PI * 0.42;

  const hangingLanterns: THREE.Group[] = [
    addGlowingLantern(embellishmentGroups[1], {
      x: -0.62,
      y: balcY + 1.12,
      z: balcZ + 0.2,
      scale: 0.68,
      style: 'brass',
      color: 0xffcf78,
      frameColor: plumIron,
      cordLength: 0.16,
      seed: 480,
    }),
    addGlowingLantern(embellishmentGroups[1], {
      x: 0.62,
      y: balcY + 1.12,
      z: balcZ + 0.2,
      scale: 0.68,
      style: 'brass',
      color: 0xffcf78,
      frameColor: plumIron,
      cordLength: 0.16,
      seed: 481,
    }),
    addGlowingLantern(embellishmentGroups[1], {
      x: -0.92,
      y: gfY + 1.14,
      z: pavilionZ + 0.96,
      scale: 0.64,
      style: 'brass',
      color: 0xffbe7a,
      frameColor: plumIron,
      cordLength: 0.14,
      seed: 482,
    }),
    addGlowingLantern(embellishmentGroups[1], {
      x: 0.92,
      y: gfY + 1.14,
      z: pavilionZ + 0.96,
      scale: 0.64,
      style: 'brass',
      color: 0xffbe7a,
      frameColor: plumIron,
      cordLength: 0.14,
      seed: 483,
    }),
  ];

  // --- EMBELLISHMENT [2]: Cascading Pink & Crimson Rose Petals ---
  const petals = addDriftingParticles(embellishmentGroups[2], {
    count: 24,
    kind: 'petal',
    colors: [crimsonRose, softPinkRose, 0xffd9e4],
    spread: 3.1,
    minY: 0.55,
    maxY: 4.95,
    size: 0.068,
    seed: 490,
  });

  // --- EMBELLISHMENT [3]: Romantic Twilight Rose Clouds & Gliding Doves ---
  const clouds = [
    addSculptedCloud(embellishmentGroups[3], -2.3, 4.75, -1.45, 0.88, 0xffdfe8, 500),
    addSculptedCloud(embellishmentGroups[3], 2.35, 5.1, -1.05, 0.82, 0xf7cfd9, 501),
    addSculptedCloud(embellishmentGroups[3], 0.15, 5.38, -2.05, 0.74, 0xffeef2, 502),
  ];
  const doves = addCirclingBirds(embellishmentGroups[3], {
    x: 0,
    y: 5.05,
    z: pavilionZ,
    count: 5,
    orbitRadius: 2.55,
    color: 0xfff8fa,
    wingSpan: 0.28,
    seed: 510,
  });

  // --- PER-FRAME KINETIC ANIMATION ---
  const animate = (elapsed: number, structuralStage: number, embellishmentTier: number) => {
    const isLit = structuralStage >= 8 || embellishmentTier >= 2;
    if (!isLit) {
      hearthLight.intensity = 0;
    } else {
      const base = embellishmentTier >= 2 ? 1.24 : 0.84;
      hearthLight.intensity = base + Math.sin(elapsed * 2.15) * 0.18;
    }

    // Soft breathing candlelight glow from the balcony archway
    candleBeam.material.opacity = 0.18 + Math.sin(elapsed * 1.9) * 0.055;

    // Gentle breeze sway on hanging brass lanterns
    hangingLanterns.forEach((l, idx) => {
      l.rotation.z = Math.sin(elapsed * 1.6 + idx * 1.3) * 0.08;
      l.rotation.x = Math.cos(elapsed * 1.2 + idx * 0.9) * 0.04;
    });

    // Cascading rose petals drifting downward & fluttering off the iron cupola
    for (const p of petals.particles) {
      const fall = (elapsed * p.speed * 0.26 + p.phase) % 1;
      const swirl = elapsed * 0.65 + p.phase;
      p.mesh.position.x = p.baseX + Math.sin(swirl) * 0.34;
      p.mesh.position.y = 4.95 - fall * 4.35;
      p.mesh.position.z = p.baseZ + Math.cos(swirl * 0.85) * 0.32;
      p.mesh.rotation.set(
        elapsed * p.spinSpeed * 0.9,
        elapsed * p.spinSpeed * 1.1,
        Math.sin(swirl) * 0.65,
      );
    }

    // Romantic rose clouds floating gently
    clouds.forEach((c, idx) => {
      c.position.y += Math.sin(elapsed * 0.58 + idx * 1.6) * 0.0012;
      c.rotation.y = Math.sin(elapsed * 0.22 + idx) * 0.045;
    });

    // Gliding doves
    doves.rotation.y = elapsed * 0.32;
    for (const child of doves.children) {
      const data = child.userData as {
        leftWing?: THREE.Object3D;
        rightWing?: THREE.Object3D;
        phase?: number;
        baseY?: number;
      };
      const flap = Math.sin(elapsed * 4.8 + (data.phase ?? 0)) * 0.3;
      if (data.leftWing) data.leftWing.rotation.z = -0.18 - flap;
      if (data.rightWing) data.rightWing.rotation.z = 0.18 + flap;
      if (data.baseY !== undefined) {
        child.position.y = data.baseY + Math.sin(elapsed * 1.5 + (data.phase ?? 0)) * 0.08;
      }
    }
  };

  return {
    root,
    islandGroup,
    blueprintGroup,
    stageGroups,
    embellishmentGroups,
    hearthLight,
    animate,
    atmosphere,
  };
}
