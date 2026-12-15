import * as THREE from 'three';
import {
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCylinder,
  addCirclingBirds,
  addDriftingParticles,
  addGlowingLantern,
  addMesh,
  addSculptedBroadTree,
  addSculptedCloud,
  addSculptedPine,
  addShaded,
  addSpokedWheel,
  addWaterPool,
  addWindow,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { createCurveTube, displaceWatertight, loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * FESTIVAL 4 — EARTH DAY: Living Canopy Treehouse Observatory
 *
 * Distinct from any Victorian glass conservatory: lush terraced living-earth island with
 * cascading teal stream pool, monumental sculpted low-poly ancient heart-tree trunk rising
 * from a river-stone root-plinth, cantilevered spiral cedar timber decks & curved
 * living-roof boardwalks, elevated slatted-timber botanical treehouse observatory cabin,
 * rotating cloth wind-turbine sail, and a sunlit emerald crown canopy.
 */
export function buildFestEarthDay(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xe5f7ec,
      goldenBg: 0xffefc7,
      twilightBg: 0x3b6369,
      darkBg: 0x162624,
      sunColor: 0xffebb0,
      hemiSky: 0xdff7f0,
      hemiGround: 0x5c8a56,
    },
    { color: 0xffd275, intensity: 0, distance: 8.4, decay: 1.55, x: 0.48, y: 2.85, z: 0.55 },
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

  // Signature palette: canopy emerald, warm cedar, stream teal, sunlit pollen gold
  const canopyEmerald = 0x4f9d69;
  const canopyBright = 0x6abf7b;
  const canopyDeep = 0x37764d;
  const cedarTimber = 0xa66e43;
  const darkCedar = 0x73492c;
  const barkBrown = 0x5e3e2b;
  const streamTeal = 0x38b2ac;
  const pollenGold = 0xe8c547;
  const riverStone = 0x8e968e;
  const darkRiverStone = 0x656e67;
  const sailCream = 0xf7f0dd;

  // --- ISLAND: Lush Terraced Living-Earth Island ---
  buildSculptedIsland(islandGroup, {
    topColor: 0x55a365,
    rimColor: 0x8a6a4c,
    rockColor: 0x6b5c4d,
    deepRockColor: 0x4b4138,
    radius: 3.22,
    depth: 1.82,
    sides: 11,
    cragginess: 0.22,
    seed: 401,
  });

  // --- BLUEPRINT WIREFRAME: Heart-Tree Trunk, Spiral Decks, Treehouse Cabin & Canopy Crown ---
  addBlueprintCylinder(blueprintGroup, 0.52, 0.78, 3.1, 8, -0.25, 1.82, -0.15, 0xa66e43);
  addBlueprintCylinder(blueprintGroup, 1.48, 1.48, 0.18, 10, -0.18, 1.48, -0.05, 0x4f9d69);
  addBlueprintBox(blueprintGroup, 1.48, 0.98, 1.24, 0.45, 2.92, 0.36, 0xe8c547);
  addBlueprintCylinder(blueprintGroup, 1.35, 1.85, 1.45, 10, -0.12, 4.18, -0.12, 0x4f9d69);

  const tx = -0.26;
  const tz = -0.18;

  // --- STAGE 1 (idx 0): River-Stone Root-Plinth & Terraced Woodland Mound ---
  addShaded(stageGroups[0], new THREE.CylinderGeometry(1.18, 1.36, 0.36, 10), riverStone, {
    x: tx,
    y: 0.28,
    z: tz,
    seed: 410,
  });
  addShaded(stageGroups[0], new THREE.CylinderGeometry(0.96, 1.12, 0.16, 10), darkRiverStone, {
    x: tx,
    y: 0.5,
    z: tz,
    seed: 411,
  });
  // Secondary rear mossy earth terrace feeding the upper spring
  addShaded(stageGroups[0], new THREE.CylinderGeometry(0.86, 1.02, 0.38, 9), canopyDeep, {
    x: 1.28,
    y: 0.28,
    z: -1.18,
    seed: 412,
  });

  // --- STAGE 2 (idx 1): Cascading Teal Stream Pool & Upper Rock Spring Basin ---
  addWaterPool(stageGroups[1], {
    x: 1.22,
    y: 0.45,
    z: -1.14,
    width: 0.95,
    depth: 0.82,
    shape: 'round',
    waterColor: streamTeal,
    copingColor: riverStone,
    basinColor: 0x1e6b68,
    copingHeight: 0.1,
    seed: 415,
  });
  addWaterPool(stageGroups[1], {
    x: 1.08,
    y: 0.11,
    z: 0.95,
    width: 1.72,
    depth: 1.34,
    shape: 'round',
    waterColor: streamTeal,
    copingColor: riverStone,
    basinColor: 0x1a5c59,
    copingHeight: 0.12,
    seed: 418,
  });
  // Sloped teal stream chute connecting upper spring to lower meadow pool
  addShaded(stageGroups[1], new THREE.BoxGeometry(0.36, 0.08, 1.22), streamTeal, {
    x: 1.16,
    y: 0.34,
    z: -0.14,
    rx: 0.24,
    roughness: 0.18,
    metalness: 0.2,
    seed: 420,
  });

  // --- STAGE 3 (idx 2): Curved Cedar Stream Footbridge & Garden Approach Steps ---
  const bridgeG = new THREE.Group();
  bridgeG.position.set(1.16, 0.28, -0.16);
  bridgeG.rotation.y = 0.06;
  stageGroups[2].add(bridgeG);
  for (let p = -3; p <= 3; p++) {
    const archY = Math.cos((p / 3) * (Math.PI * 0.42)) * 0.16;
    addBeveledBlock(bridgeG, 0.14, 0.048, 0.48, cedarTimber, p * 0.15, archY + 0.08, 0, {
      bevel: 0.008,
      seed: 425 + p,
    });
  }
  for (const sz of [-0.22, 0.22]) {
    const railPts = [
      new THREE.Vector3(-0.48, 0.26, sz),
      new THREE.Vector3(0, 0.46, sz),
      new THREE.Vector3(0.48, 0.26, sz),
    ];
    addMesh(bridgeG, createCurveTube(railPts, 0.022, 8, 5), matte(darkCedar, 0.86, 0.04), 0, 0, 0);
  }
  // Low stone steps leading up onto the root-plinth deck
  for (let s = 0; s < 3; s++) {
    addBeveledBlock(
      stageGroups[2],
      0.56,
      0.1,
      0.24,
      riverStone,
      tx + 0.18,
      0.16 + s * 0.1,
      tz + 1.38 - s * 0.2,
      { bevel: 0.014, seed: 432 + s },
    );
  }

  // --- STAGE 4 (idx 3): Flared Ancient Heart-Tree Buttress Roots ---
  for (let r = 0; r < 5; r++) {
    const a = (r / 5) * Math.PI * 2 + 0.35;
    const rootPts = [
      new THREE.Vector3(tx + Math.sin(a) * 0.34, 1.05, tz + Math.cos(a) * 0.34),
      new THREE.Vector3(tx + Math.sin(a) * 0.68, 0.66, tz + Math.cos(a) * 0.68),
      new THREE.Vector3(tx + Math.sin(a) * 1.04, 0.36, tz + Math.cos(a) * 1.04),
      new THREE.Vector3(tx + Math.sin(a) * 1.24, 0.18, tz + Math.cos(a) * 1.24),
    ];
    addShaded(stageGroups[3], createCurveTube(rootPts, 0.135, 10, 6), barkBrown, {
      jitter: 0.05,
      aoBottom: 0.16,
      seed: 440 + r,
    });
  }

  // --- STAGE 5 (idx 4): Monumental Sculpted Low-Poly Ancient Heart-Tree Trunk ---
  const trunkGeo = loftProfile(
    [
      { y: 0.45, rx: 0.72, rz: 0.68, shape: (a) => 1 + 0.14 * Math.sin(a * 5) },
      { y: 1.05, rx: 0.56, rz: 0.54, ox: 0.05, shape: (a) => 1 + 0.1 * Math.sin(a * 5 + 0.5) },
      {
        y: 1.85,
        rx: 0.48,
        rz: 0.46,
        ox: 0.12,
        oz: 0.04,
        shape: (a) => 1 + 0.08 * Math.sin(a * 5 + 1.1),
      },
      { y: 2.55, rx: 0.44, rz: 0.42, ox: 0.06, oz: -0.02 },
      { y: 3.35, rx: 0.38, rz: 0.36, ox: -0.04, oz: -0.06 },
    ],
    10,
  );
  addShaded(stageGroups[4], trunkGeo, barkBrown, {
    x: tx,
    z: tz,
    jitter: 0.055,
    aoBottom: 0.14,
    seed: 450,
  });

  // --- STAGE 6 (idx 5): Lower Cantilevered Spiral Cedar Timber Deck & Climbing Treads ---
  for (let i = 0; i < 9; i++) {
    const a = 0.2 + i * 0.42;
    const stepY = 0.68 + i * 0.13;
    const rad = 0.92 + Math.sin(i * 0.4) * 0.08;
    const dx = tx + Math.sin(a) * rad;
    const dz = tz + Math.cos(a) * rad;
    addBeveledBlock(stageGroups[5], 0.52, 0.065, 0.34, cedarTimber, dx, stepY, dz, {
      bevel: 0.01,
      ry: a,
      seed: 460 + i,
    });
    // Diagonal cedar knee-brace anchoring deck back into the heart-tree trunk
    if (i % 2 === 0) {
      addBeveledBlock(
        stageGroups[5],
        0.06,
        0.48,
        0.06,
        darkCedar,
        tx + Math.sin(a) * (rad * 0.66),
        stepY - 0.18,
        tz + Math.cos(a) * (rad * 0.66),
        { bevel: 0.008, ry: a, rx: 0.62, seed: 472 + i },
      );
    }
  }

  // --- STAGE 7 (idx 6): Mid-Level Curved Living-Roof Boardwalk & Slatted Railings ---
  for (let i = 0; i < 7; i++) {
    const a = 3.85 + i * 0.4;
    const stepY = 1.78 + i * 0.1;
    const rad = 1.06;
    const bx = tx + Math.sin(a) * rad;
    const bz = tz + Math.cos(a) * rad;
    addBeveledBlock(stageGroups[6], 0.56, 0.075, 0.4, cedarTimber, bx, stepY, bz, {
      bevel: 0.01,
      ry: a,
      seed: 485 + i,
    });
    // Outer vertical cedar railing post
    const ox = tx + Math.sin(a) * (rad + 0.18);
    const oz = tz + Math.cos(a) * (rad + 0.18);
    addBeveledBlock(stageGroups[6], 0.045, 0.34, 0.045, darkCedar, ox, stepY + 0.18, oz, {
      bevel: 0.006,
      seed: 495 + i,
    });
  }
  // Curved handrail tube sweeping along the mid-level boardwalk
  const bwRailPts: THREE.Vector3[] = [];
  for (let i = 0; i < 7; i++) {
    const a = 3.85 + i * 0.4;
    bwRailPts.push(
      new THREE.Vector3(tx + Math.sin(a) * 1.24, 2.12 + i * 0.1, tz + Math.cos(a) * 1.24),
    );
  }
  addMesh(
    stageGroups[6],
    createCurveTube(bwRailPts, 0.025, 14, 5),
    matte(darkCedar, 0.85, 0.04),
    0,
    0,
    0,
  );

  // --- STAGE 8 (idx 7): Spreading Monumental Heart-Tree Bough Limbs ---
  const boughs = [
    [
      new THREE.Vector3(tx + 0.1, 2.18, tz + 0.12),
      new THREE.Vector3(0.45, 2.34, 0.35),
      new THREE.Vector3(1.12, 2.52, 0.62),
    ],
    [
      new THREE.Vector3(tx - 0.12, 2.45, tz + 0.05),
      new THREE.Vector3(-0.98, 2.86, 0.25),
      new THREE.Vector3(-1.52, 3.24, 0.32),
    ],
    [
      new THREE.Vector3(tx + 0.05, 2.65, tz - 0.14),
      new THREE.Vector3(0.48, 3.08, -0.82),
      new THREE.Vector3(0.92, 3.45, -1.24),
    ],
    [
      new THREE.Vector3(tx - 0.08, 2.95, tz - 0.1),
      new THREE.Vector3(-0.62, 3.42, -0.78),
      new THREE.Vector3(-1.05, 3.78, -1.12),
    ],
  ];
  boughs.forEach((pts, idx) => {
    addShaded(stageGroups[7], createCurveTube(pts, 0.15 - idx * 0.012, 10, 6), barkBrown, {
      jitter: 0.045,
      seed: 510 + idx,
    });
  });

  // --- STAGE 9 (idx 8): Elevated Cantilevered Octagonal Observatory Treehouse Deck ---
  const cabinX = 0.42;
  const cabinZ = 0.34;
  const cabinDeckY = 2.44;
  addShaded(stageGroups[8], new THREE.CylinderGeometry(1.06, 1.02, 0.12, 8), cedarTimber, {
    x: cabinX,
    y: cabinDeckY,
    z: cabinZ,
    ry: Math.PI / 8,
    seed: 520,
  });
  // Timber floor joists & diagonal deck struts underneath the observatory platform
  for (let j = 0; j < 4; j++) {
    const a = (j / 4) * Math.PI * 2 + Math.PI / 4;
    addBeveledBlock(
      stageGroups[8],
      0.075,
      0.66,
      0.075,
      darkCedar,
      cabinX + Math.sin(a) * 0.56,
      cabinDeckY - 0.28,
      cabinZ + Math.cos(a) * 0.56,
      { bevel: 0.008, ry: a, rx: -0.45, seed: 524 + j },
    );
  }

  // --- STAGE 10 (idx 9): Slatted-Timber Botanical Treehouse Observatory Cabin ---
  const wallY = cabinDeckY + 0.06;
  const wallH = 0.92;
  // Core warm cedar observatory cabin box
  addBeveledBlock(
    stageGroups[9],
    1.24,
    wallH,
    1.06,
    cedarTimber,
    cabinX,
    wallY + wallH * 0.5,
    cabinZ,
    {
      bevel: 0.02,
      seed: 530,
    },
  );
  // Horizontal slatted-timber louver rain-screen battens wrapping the cabin walls
  for (let l = 0; l < 4; l++) {
    const ly = wallY + 0.14 + l * 0.21;
    addBeveledBlock(stageGroups[9], 1.3, 0.04, 1.12, darkCedar, cabinX, ly, cabinZ, {
      bevel: 0.006,
      seed: 534 + l,
    });
  }
  // Wide panoramic warm-amber observatory windows on front, right, and left
  addWindow(stageGroups[9], {
    x: cabinX,
    y: wallY + 0.48,
    z: cabinZ + 0.55,
    w: 0.68,
    h: 0.48,
    glowColor: 0xffd478,
    frameColor: darkCedar,
    mullions: true,
  });
  addWindow(stageGroups[9], {
    x: cabinX + 0.64,
    y: wallY + 0.48,
    z: cabinZ,
    w: 0.54,
    h: 0.46,
    rotY: Math.PI / 2,
    glowColor: 0xffd478,
    frameColor: darkCedar,
    mullions: true,
  });

  // --- STAGE 11 (idx 10): Semicircular Viewing Balcony, Brass Botanical Telescope & Planter Boxes ---
  // Front-right balcony railing posts & curved cedar rail
  for (let i = 0; i < 5; i++) {
    const a = -0.75 + i * 0.42;
    const rx = cabinX + Math.sin(a) * 0.98;
    const rz = cabinZ + Math.cos(a) * 0.98;
    addBeveledBlock(stageGroups[10], 0.042, 0.34, 0.042, darkCedar, rx, wallY + 0.17, rz, {
      bevel: 0.006,
      seed: 545 + i,
    });
  }
  // Brass canopy-watcher's telescope on cedar tripod
  const scopeG = new THREE.Group();
  scopeG.position.set(cabinX + 0.58, wallY + 0.28, cabinZ + 0.66);
  scopeG.rotation.y = 0.55;
  stageGroups[10].add(scopeG);
  addShaded(scopeG, new THREE.CylinderGeometry(0.036, 0.056, 0.42, 7), pollenGold, {
    y: 0.16,
    rx: Math.PI * 0.38,
    roughness: 0.32,
    metalness: 0.66,
    seed: 552,
  });
  addShaded(scopeG, new THREE.CylinderGeometry(0.02, 0.028, 0.34, 5), darkCedar, {
    y: -0.06,
    seed: 553,
  });
  // Window sill herb planter box
  addBeveledBlock(
    stageGroups[10],
    0.66,
    0.1,
    0.16,
    darkCedar,
    cabinX,
    wallY + 0.18,
    cabinZ + 0.62,
    {
      bevel: 0.01,
      seed: 555,
    },
  );
  for (let f = -2; f <= 2; f++) {
    addShaded(stageGroups[10], new THREE.DodecahedronGeometry(0.065, 0), canopyBright, {
      x: cabinX + f * 0.13,
      y: wallY + 0.26,
      z: cabinZ + 0.62,
      seed: 558 + f,
    });
  }

  // --- STAGE 12 (idx 11): Curved Living-Roof Timber Canopy Blanketed in Emerald Moss & Wildflowers ---
  const roofY = wallY + wallH;
  // Curved barrel/leaf living roof arch over the observatory cabin
  const roofTimberGeo = loftProfile(
    [
      { y: 0, rx: 0.96, rz: 0.84 },
      { y: 0.18, rx: 0.88, rz: 0.76 },
      { y: 0.34, rx: 0.62, rz: 0.54 },
      { y: 0.44, rx: 0.22, rz: 0.2 },
    ],
    8,
    { angleOffset: Math.PI / 8 },
  );
  addShaded(stageGroups[11], roofTimberGeo, darkCedar, {
    x: cabinX,
    y: roofY - 0.02,
    z: cabinZ,
    seed: 565,
  });
  // Lush living sedum/moss roof blanket perched atop the curved timber roof
  const mossRoofGeo = displaceWatertight(
    loftProfile(
      [
        { y: 0.05, rx: 0.99, rz: 0.86 },
        { y: 0.22, rx: 0.89, rz: 0.77 },
        { y: 0.38, rx: 0.6, rz: 0.52 },
        { y: 0.49, rx: 0.2, rz: 0.18 },
      ],
      8,
      { angleOffset: Math.PI / 8 },
    ),
    { radialAmp: 0.05, ampY: 0.03, seed: 568 },
  );
  addShaded(stageGroups[11], mossRoofGeo, canopyEmerald, {
    x: cabinX,
    y: roofY,
    z: cabinZ,
    jitter: 0.05,
    topLift: 0.09,
    seed: 570,
  });
  // Golden wildflower buds dotting the living roof
  for (let w = 0; w < 6; w++) {
    const wa = (w / 6) * Math.PI * 2 + 0.4;
    addShaded(stageGroups[11], new THREE.OctahedronGeometry(0.055, 0), pollenGold, {
      x: cabinX + Math.sin(wa) * 0.58,
      y: roofY + 0.34,
      z: cabinZ + Math.cos(wa) * 0.48,
      seed: 574 + w,
    });
  }

  // --- STAGE 13 (idx 12): Lower Billowing Sunlit Emerald Crown Canopy Clusters ---
  const lowerLobes = [
    { x: tx - 1.15, y: 3.48, z: tz + 0.36, r: 0.82, sy: 0.72, col: canopyDeep },
    { x: tx + 0.92, y: 3.68, z: tz - 0.98, r: 0.86, sy: 0.7, col: canopyEmerald },
    { x: tx - 0.82, y: 3.82, z: tz - 0.96, r: 0.84, sy: 0.74, col: canopyEmerald },
    { x: tx + 0.18, y: 3.74, z: tz - 0.22, r: 0.92, sy: 0.74, col: canopyDeep },
  ];
  lowerLobes.forEach((l, idx) => {
    const geo = displaceWatertight(new THREE.IcosahedronGeometry(l.r, 1), {
      ampX: l.r * 0.16,
      ampY: l.r * 0.12,
      ampZ: l.r * 0.16,
      seed: 585 + idx,
    });
    const m = addShaded(stageGroups[12], geo, l.col, {
      x: l.x,
      y: l.y,
      z: l.z,
      jitter: 0.055,
      aoBottom: 0.15,
      topLift: 0.08,
      seed: 595 + idx,
    });
    m.scale.y = l.sy;
  });

  // --- STAGE 14 (idx 13): Upper Soaring Heart-Tree Sunlit Crown Canopy ---
  const upperLobes = [
    { x: tx - 0.08, y: 4.38, z: tz - 0.14, r: 0.98, sy: 0.72, col: canopyEmerald },
    { x: tx - 0.72, y: 4.18, z: tz + 0.14, r: 0.72, sy: 0.72, col: canopyBright },
    { x: tx + 0.64, y: 4.24, z: tz - 0.42, r: 0.74, sy: 0.74, col: canopyBright },
    { x: tx + 0.05, y: 4.86, z: tz - 0.06, r: 0.64, sy: 0.68, col: canopyBright },
  ];
  upperLobes.forEach((l, idx) => {
    const geo = displaceWatertight(new THREE.IcosahedronGeometry(l.r, 1), {
      ampX: l.r * 0.16,
      ampY: l.r * 0.12,
      ampZ: l.r * 0.16,
      seed: 605 + idx,
    });
    const m = addShaded(stageGroups[13], geo, l.col, {
      x: l.x,
      y: l.y,
      z: l.z,
      jitter: 0.05,
      aoBottom: 0.12,
      topLift: 0.1,
      seed: 615 + idx,
    });
    m.scale.y = l.sy;
  });

  // --- STAGE 15 (idx 14): Timber Wind-Turbine Mast & Nacelle Spar ---
  const mastX = cabinX + 0.88;
  const mastY = roofY + 0.54;
  const mastZ = cabinZ + 0.24;
  addShaded(stageGroups[14], new THREE.CylinderGeometry(0.048, 0.072, 0.92, 6), darkCedar, {
    x: mastX,
    y: mastY - 0.36,
    z: mastZ,
    seed: 625,
  });
  addBeveledBlock(stageGroups[14], 0.2, 0.16, 0.36, cedarTimber, mastX, mastY + 0.06, mastZ, {
    bevel: 0.015,
    seed: 626,
  });
  // Tail vane fin behind the wind-turbine nacelle
  addBeveledBlock(
    stageGroups[14],
    0.032,
    0.24,
    0.32,
    pollenGold,
    mastX,
    mastY + 0.08,
    mastZ - 0.32,
    {
      bevel: 0.005,
      seed: 627,
    },
  );

  // --- STAGE 16 (idx 15): Graceful Rotating Cloth Wind-Turbine Sail ---
  const windTurbineGroup = addSpokedWheel(stageGroups[15], {
    x: mastX,
    y: mastY + 0.06,
    z: mastZ + 0.22,
    radius: 0.78,
    spokes: 5,
    style: 'windmill',
    woodColor: cedarTimber,
    rimColor: darkCedar,
    sailColor: sailCream,
    hubColor: pollenGold,
    seed: 630,
  });

  // --- EMBELLISHMENT [0]: Saplings, Ferns, Rooftop Herb Planters & Stepping Stones ---
  addSculptedBroadTree(embellishmentGroups[0], -2.25, 0.12, 1.15, canopyEmerald, 0.66, {
    highlightColor: canopyBright,
    trunkColor: barkBrown,
    seed: 640,
  });
  addSculptedPine(embellishmentGroups[0], -2.18, 0.12, -1.42, 0.72, canopyDeep, 642);
  addSculptedBroadTree(embellishmentGroups[0], 2.28, 0.12, -0.82, canopyBright, 0.62, {
    highlightColor: 0x86d488,
    trunkColor: barkBrown,
    seed: 644,
  });
  // Sculpted low-poly woodland fern clusters around the stream pool & roots
  for (const [fx, fz, fIdx] of [
    [-1.42, 1.78, 0],
    [0.08, 1.98, 1],
    [2.24, 0.62, 2],
    [2.05, 1.54, 3],
    [-1.65, -0.35, 4],
  ]) {
    for (let frond = 0; frond < 4; frond++) {
      const fa = (frond / 4) * Math.PI * 2 + fIdx * 0.5;
      addBeveledBlock(
        embellishmentGroups[0],
        0.09,
        0.026,
        0.34,
        frond % 2 === 0 ? canopyEmerald : canopyBright,
        fx + Math.sin(fa) * 0.14,
        0.22,
        fz + Math.cos(fa) * 0.14,
        { bevel: 0.004, ry: fa, rx: -0.32, seed: 650 + fIdx * 4 + frond },
      );
    }
  }
  // Stepping stones leading from the meadow rim toward the bridge
  for (let s = 0; s < 3; s++) {
    addShaded(embellishmentGroups[0], new THREE.CylinderGeometry(0.18, 0.21, 0.06, 7), riverStone, {
      x: -0.65 + s * 0.34,
      y: 0.14,
      z: 2.38 - s * 0.22,
      seed: 675 + s,
    });
  }

  // --- EMBELLISHMENT [1]: Golden Dappled Forest Sunbeams & Cozy Cabin Lanterns ---
  const sunbeamMats: THREE.MeshBasicMaterial[] = [];
  for (const [bx, bz, tiltZ] of [
    [-0.95, 0.55, 0.28],
    [0.82, -0.52, 0.22],
    [0.12, 0.85, 0.26],
  ]) {
    const beam = createVolumetricBeam({
      topRadius: 0.18,
      bottomRadius: 0.85,
      height: 3.1,
      radialSegs: 10,
      color: 0xffe484,
      opacity: 0.18,
    });
    const m = addMesh(
      embellishmentGroups[1],
      beam.geometry,
      beam.material,
      bx,
      2.25,
      bz,
      false,
      false,
    );
    m.rotation.z = tiltZ;
    sunbeamMats.push(beam.material);
  }
  const cabinLanterns: THREE.Group[] = [
    addGlowingLantern(embellishmentGroups[1], {
      x: cabinX - 0.58,
      y: cabinDeckY - 0.02,
      z: cabinZ + 0.62,
      scale: 0.62,
      style: 'paper',
      color: 0xffd274,
      frameColor: darkCedar,
      cordLength: 0.14,
      hasTassel: false,
      seed: 685,
    }),
    addGlowingLantern(embellishmentGroups[1], {
      x: cabinX + 0.68,
      y: cabinDeckY - 0.02,
      z: cabinZ + 0.52,
      scale: 0.62,
      style: 'paper',
      color: 0xffd274,
      frameColor: darkCedar,
      cordLength: 0.14,
      hasTassel: false,
      seed: 686,
    }),
  ];

  // --- EMBELLISHMENT [2]: Drifting Golden Pollen Motes & Shimmering Waterfall Droplets ---
  const pollen = addDriftingParticles(embellishmentGroups[2], {
    count: 22,
    kind: 'pollen',
    colors: [pollenGold, 0xfff094, 0x9ce8a0],
    spread: 3.2,
    minY: 0.6,
    maxY: 4.85,
    size: 0.048,
    seed: 690,
  });
  // Animated shimmering waterfall droplets cascading along the stream chute
  const waterfallDrops: THREE.Mesh[] = [];
  const dropGeo = new THREE.OctahedronGeometry(0.055, 0);
  const dropMat = emissiveGlow(0x9ff5f0, 1.05);
  for (let d = 0; d < 7; d++) {
    const dm = addMesh(
      embellishmentGroups[2],
      dropGeo,
      dropMat,
      1.16 + ((d % 3) - 1) * 0.08,
      0.42,
      -0.65 + d * 0.18,
      false,
      false,
    );
    dm.userData = { offset: d / 7, lane: ((d % 3) - 1) * 0.08 };
    waterfallDrops.push(dm);
  }

  // --- EMBELLISHMENT [3]: Bright Sunlit Sky Clouds & Wheeling Forest Birds ---
  const clouds = [
    addSculptedCloud(embellishmentGroups[3], -2.3, 4.95, -1.35, 0.88, 0xfcfbf6, 700),
    addSculptedCloud(embellishmentGroups[3], 2.35, 5.2, -1.05, 0.8, 0xf7fbf8, 701),
    addSculptedCloud(embellishmentGroups[3], 0.25, 5.55, -2.0, 0.72, 0xffffff, 702),
  ];
  const forestBirds = addCirclingBirds(embellishmentGroups[3], {
    x: 0,
    y: 5.25,
    z: 0,
    count: 6,
    orbitRadius: 2.6,
    color: 0xfff9e8,
    wingSpan: 0.28,
    seed: 710,
  });

  // --- PER-FRAME KINETIC ANIMATION ---
  const animate = (elapsed: number, structuralStage: number, embellishmentTier: number) => {
    const isLit = structuralStage >= 8 || embellishmentTier >= 2;
    if (!isLit) {
      hearthLight.intensity = 0;
    } else {
      const base = embellishmentTier >= 2 ? 1.26 : 0.86;
      hearthLight.intensity = base + Math.sin(elapsed * 2.0) * 0.16;
    }

    // Smooth continuous rotation of the cloth wind-turbine sail
    const turbineSpeed = embellishmentTier >= 3 ? 1.05 : structuralStage >= 16 ? 0.42 : 0;
    windTurbineGroup.rotation.z = -elapsed * turbineSpeed;

    // Gentle sway on cozy cabin lanterns & dappled woodland sunbeams
    cabinLanterns.forEach((l, idx) => {
      l.rotation.z = Math.sin(elapsed * 1.55 + idx * 1.4) * 0.07;
    });
    sunbeamMats.forEach((mat, idx) => {
      mat.opacity = 0.15 + Math.sin(elapsed * 1.2 + idx * 1.1) * 0.045;
    });

    // Shimmering waterfall stream droplets cascading from upper spring to lower pool
    for (const dm of waterfallDrops) {
      const data = dm.userData as { offset: number; lane: number };
      const u = (elapsed * 0.65 + data.offset) % 1;
      dm.position.x = 1.16 + data.lane;
      dm.position.y = 0.54 - u * 0.34;
      dm.position.z = -0.72 + u * 1.22;
      const pulse = 0.75 + Math.sin(u * Math.PI) * 0.45;
      dm.scale.setScalar(pulse);
    }

    // Drifting golden pollen motes
    for (const p of pollen.particles) {
      const drift = elapsed * p.speed * 0.55 + p.phase;
      p.mesh.position.x = p.baseX + Math.sin(drift) * 0.26;
      p.mesh.position.y = p.baseY + Math.cos(drift * 0.85) * 0.24;
      p.mesh.position.z = p.baseZ + Math.cos(drift * 0.7) * 0.26;
      p.mesh.rotation.y = elapsed * p.spinSpeed;
    }

    // Drifting sunlit clouds
    clouds.forEach((c, idx) => {
      c.position.y += Math.sin(elapsed * 0.55 + idx * 1.7) * 0.0012;
    });

    // Wheeling forest birds
    forestBirds.rotation.y = elapsed * 0.36;
    for (const child of forestBirds.children) {
      const data = child.userData as {
        leftWing?: THREE.Object3D;
        rightWing?: THREE.Object3D;
        phase?: number;
        baseY?: number;
      };
      const flap = Math.sin(elapsed * 5.2 + (data.phase ?? 0)) * 0.32;
      if (data.leftWing) data.leftWing.rotation.z = -0.18 - flap;
      if (data.rightWing) data.rightWing.rotation.z = 0.18 + flap;
      if (data.baseY !== undefined) {
        child.position.y = data.baseY + Math.sin(elapsed * 1.6 + (data.phase ?? 0)) * 0.08;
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
