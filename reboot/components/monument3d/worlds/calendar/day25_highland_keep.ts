import * as THREE from 'three';
import {
  addArchFacade,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addBoat,
  addBridgeArch,
  addCirclingBirds,
  addGabledRoof,
  addGoldenMotes,
  addMesh,
  addSculptedCloud,
  addSculptedPine,
  addShaded,
  addSteppedGable,
  addWaterPool,
  addWindow,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { displaceWatertight, loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * DAY 25 — HIGHLAND LOCH KEEP (Medieval Scottish Crag-Island Tower House & 3-Arch Causeway, Eilean Donan)
 *
 * Dark-slate rocky islet rising from a steel-blue Highland loch island, iconic curved
 * three-arch stone causeway bridge, fortified stone curtain wall & portcullis gatehouse,
 * stout square weathered-granite keep with corner bartizan watch-turrets, unmistakable
 * crow-stepped Scottish stone gables, steep blue-slate pitched roofs, tall stone chimney
 * stacks & royal banner mast.
 */
export function buildDay25HighlandKeep(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xe3ecf2,
      goldenBg: 0xf1d9c6,
      twilightBg: 0x1b2233,
      darkBg: 0x111622,
      sunColor: 0xfff1dc,
      hemiSky: 0xdce8f4,
      hemiGround: 0x45535c,
    },
    {
      color: 0xffb859,
      intensity: 0,
      distance: 7.4,
      decay: 1.55,
      x: -0.42,
      y: 2.05,
      z: 0.45,
    },
  );

  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  // Scottish Highland loch, weathered granite & slate palette
  const lochWater = 0x2e6180;
  const lochDeep = 0x1a3b52;
  const cragSlate = 0x4d565e;
  const graniteWall = 0x8d8b84;
  const graniteDark = 0x6c6c68;
  const quoinPale = 0xb9b4a6;
  const slateRoof = 0x3b4a5c;
  const slateTrim = 0x2a3542;
  const tartanRed = 0xb53232;
  const royalGold = 0xdfb045;
  const heatherDeep = 0x7e4d8c;
  const heatherLight = 0xa269b0;
  const ironDark = 0x2d3238;

  // Castle islet offset back-left so the curved 3-arch causeway sweeps across the steel-blue loch
  const kx = -0.64;
  const kz = -0.48;

  // --- STEEL-BLUE HIGHLAND LOCH ISLAND & DARK-SLATE CRAG ISLET ---
  buildSculptedIsland(islandGroup, {
    topColor: 0x4b5c58,
    rimColor: 0x454f57,
    rockColor: 0x434b53,
    deepRockColor: 0x313840,
    radius: 3.46,
    depth: 1.72,
    sides: 11,
    cragginess: 0.24,
    seed: 2501,
  });

  // Expansive steel-blue Highland loch basin
  const lochPool = addWaterPool(islandGroup, {
    x: 0,
    y: 0.09,
    z: 0,
    width: 6.08,
    depth: 6.08,
    shape: 'round',
    waterColor: lochWater,
    copingColor: cragSlate,
    basinColor: lochDeep,
    copingHeight: 0.1,
    seed: 2504,
  });

  // Outer shore rock abutment where the 3-arch causeway lands on the east bank
  const shoreCrag = displaceWatertight(new THREE.DodecahedronGeometry(0.68, 1), {
    ampX: 0.14,
    ampY: 0.08,
    ampZ: 0.14,
    seed: 2507,
  });
  const shoreMesh = addShaded(islandGroup, shoreCrag, cragSlate, {
    x: 2.38,
    y: 0.18,
    z: 1.46,
    jitter: 0.055,
    seed: 2508,
  });
  shoreMesh.scale.set(1.25, 0.48, 1.05);

  // --- CUSTOM BLUEPRINT WIREFRAME ---
  addBlueprintBox(blueprintGroup, 2.58, 0.92, 2.38, kx + 0.14, 0.88, kz + 0.06, 0x5b8bc9);
  addBlueprintBox(blueprintGroup, 1.38, 1.98, 1.24, kx - 0.18, 2.18, kz - 0.14, 0x5b8bc9);
  addBlueprintCone(
    blueprintGroup,
    0.98,
    0.96,
    4,
    kx - 0.18,
    3.66,
    kz - 0.14,
    0x5b8bc9,
    Math.PI / 4,
  );
  addBlueprintCylinder(blueprintGroup, 0.24, 0.24, 0.88, 8, kx + 0.5, 2.86, kz + 0.46, 0x5b8bc9);
  addBlueprintBox(blueprintGroup, 2.55, 0.42, 0.56, 1.32, 0.42, 0.94, 0x5b8bc9);

  // =========================================================================
  // STAGES 0..3 — CRAG ISLET, 3-ARCH CAUSEWAY, CURTAIN WALL & PORTCULLIS GATE
  // =========================================================================

  // Stage 0: Dark-slate rocky crag islet rising directly from the Highland loch
  const cragGeo = loftProfile(
    [
      { y: 0.12, rx: 1.96, rz: 1.78 },
      { y: 0.46, rx: 1.66, rz: 1.54 },
      { y: 0.68, rx: 1.48, rz: 1.36 },
    ],
    9,
    { angleOffset: 0.35 },
  );
  displaceWatertight(cragGeo, {
    radialAmp: 0.22,
    ampY: 0.04,
    seed: 2512,
    mask: (_vx, vy) => (vy > 0.62 ? 0.18 : 1),
  });
  addShaded(stageGroups[0], cragGeo, cragSlate, {
    x: kx + 0.12,
    y: 0,
    z: kz + 0.04,
    jitter: 0.055,
    aoBottom: 0.18,
    seed: 2513,
  });

  // Stage 1: Iconic curved three-arch Scottish stone causeway bridge with cutwater piers
  const archSpans = [
    { x: 1.94, z: 1.18, rotY: -0.62, span: 0.94 },
    { x: 1.24, z: 0.72, rotY: -0.44, span: 0.96 },
    { x: 0.52, z: 0.42, rotY: -0.24, span: 0.94 },
  ];
  archSpans.forEach((sp, i) => {
    addBridgeArch(stageGroups[1], {
      x: sp.x,
      y: 0.15,
      z: sp.z,
      rotY: sp.rotY,
      span: sp.span,
      width: 0.54,
      archHeight: 0.28,
      style: 'stone',
      deckColor: graniteWall,
      railColor: graniteDark,
      accentColor: quoinPale,
      steps: 6,
      seed: 2518 + i * 5,
    });
  });
  // Cutwater masonry piers planted into the loch between the three arches
  for (const [px, pz, ry] of [
    [1.6, 0.94, -0.52],
    [0.88, 0.56, -0.34],
  ] as const) {
    addBeveledBlock(stageGroups[1], 0.28, 0.46, 0.68, graniteDark, px, 0.3, pz, {
      bevel: 0.02,
      ry,
      seed: 2530,
    });
  }

  // Stage 2: Fortified lower stone curtain wall & cobbled castle courtyard base
  const courtY = 0.66;
  addBeveledBlock(
    stageGroups[2],
    2.38,
    0.58,
    2.12,
    graniteDark,
    kx + 0.12,
    courtY + 0.22,
    kz + 0.04,
    {
      bevel: 0.02,
      seed: 2534,
    },
  );
  addBeveledBlock(stageGroups[2], 2.14, 0.08, 1.88, 0x7b7a74, kx + 0.12, courtY + 0.5, kz + 0.04, {
    bevel: 0.01,
    seed: 2535,
  });

  // Stage 3: Portcullis gatehouse archway facing the causeway landing (+X/+Z approach)
  const gateX = kx + 1.24;
  const gateZ = kz + 0.64;
  addArchFacade(stageGroups[3], {
    x: gateX,
    y: courtY - 0.12,
    z: gateZ,
    rotY: Math.PI / 2 - 0.24,
    width: 0.96,
    height: 1.06,
    depth: 0.38,
    archWidth: 0.48,
    archHeight: 0.72,
    style: 'round',
    color: graniteWall,
    keystoneColor: quoinPale,
    archivoltColor: graniteDark,
    seed: 2538,
  });
  // Iron portcullis lattice bars inside the gatehouse arch
  const portG = new THREE.Group();
  portG.position.set(gateX, courtY + 0.34, gateZ);
  portG.rotation.y = Math.PI / 2 - 0.24;
  const ironMat = matte(ironDark, 0.6, 0.45);
  for (const bx of [-0.14, 0, 0.14]) {
    addMesh(portG, new THREE.BoxGeometry(0.024, 0.46, 0.024), ironMat, bx, 0.08, 0, false, false);
  }
  for (const by of [-0.04, 0.14]) {
    addMesh(portG, new THREE.BoxGeometry(0.42, 0.024, 0.024), ironMat, 0, by, 0, false, false);
  }
  stageGroups[3].add(portG);

  // =========================================================================
  // STAGES 4..7 — CRENELLATED WALLS, STOUT GRANITE KEEP & GREAT HALL WING
  // =========================================================================

  // Stage 4: Crenellated curtain wall battlements (merlons & embrasures) around courtyard
  const wallTopY = courtY + 0.58;
  for (let i = 0; i < 6; i++) {
    const mx = kx - 0.88 + i * 0.4;
    addBeveledBlock(stageGroups[4], 0.22, 0.22, 0.16, graniteWall, mx, wallTopY + 0.08, kz + 1.04, {
      bevel: 0.01,
      seed: 2542 + i,
    });
    addBeveledBlock(stageGroups[4], 0.22, 0.22, 0.16, graniteWall, mx, wallTopY + 0.08, kz - 0.96, {
      bevel: 0.01,
      seed: 2550 + i,
    });
  }
  for (let i = 0; i < 5; i++) {
    const mz = kz - 0.78 + i * 0.4;
    addBeveledBlock(stageGroups[4], 0.16, 0.22, 0.22, graniteWall, kx - 1.0, wallTopY + 0.08, mz, {
      bevel: 0.01,
      seed: 2558 + i,
    });
  }

  // Stage 5: Stout square weathered-granite tower house keep lower stories & corner quoins
  const keepX = kx - 0.18;
  const keepZ = kz - 0.14;
  const keepBaseY = courtY + 0.52;
  // Slightly battered granite plinth base
  const keepPlinth = loftProfile(
    [
      { y: 0, rx: 1.02, rz: 0.92 },
      { y: 0.36, rx: 0.96, rz: 0.86 },
    ],
    4,
    { angleOffset: Math.PI / 4 },
  );
  addShaded(stageGroups[5], keepPlinth, graniteDark, {
    x: keepX,
    y: keepBaseY,
    z: keepZ,
    jitter: 0.042,
    seed: 2564,
  });
  addBeveledBlock(stageGroups[5], 1.38, 1.34, 1.24, graniteWall, keepX, keepBaseY + 0.98, keepZ, {
    bevel: 0.02,
    seed: 2565,
  });
  // Dressed sandstone corner quoins climbing the stout keep
  for (let row = 0; row < 4; row++) {
    const qy = keepBaseY + 0.46 + row * 0.3;
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      addBeveledBlock(
        stageGroups[5],
        0.18,
        0.16,
        0.18,
        quoinPale,
        keepX + sx * 0.64,
        qy,
        keepZ + sz * 0.57,
        { bevel: 0.008, seed: 2568 + row },
      );
    }
  }

  // Stage 6: Fortified courtyard Great Hall wing tucked beside the keep
  const hallX = kx + 0.72;
  const hallZ = kz - 0.36;
  addBeveledBlock(stageGroups[6], 0.86, 1.02, 0.96, graniteWall, hallX, keepBaseY + 0.5, hallZ, {
    bevel: 0.016,
    seed: 2574,
  });
  addBeveledBlock(stageGroups[6], 0.92, 0.1, 1.02, graniteDark, hallX, keepBaseY + 1.02, hallZ, {
    bevel: 0.012,
    seed: 2575,
  });

  // Stage 7: Recessed arrow-slits, arched keep doorway & stone-framed keep windows
  addArchFacade(stageGroups[7], {
    x: keepX,
    y: keepBaseY + 0.06,
    z: keepZ + 0.64,
    width: 0.56,
    height: 0.68,
    depth: 0.14,
    archWidth: 0.28,
    archHeight: 0.48,
    style: 'round',
    color: quoinPale,
    archivoltColor: graniteDark,
    seed: 2578,
  });
  // Dark recessed arrow slits & hooded stone window sills
  for (const [wx, wy, wz, ry] of [
    [keepX - 0.34, keepBaseY + 1.08, keepZ + 0.64, 0],
    [keepX + 0.34, keepBaseY + 1.08, keepZ + 0.64, 0],
    [keepX - 0.71, keepBaseY + 0.92, keepZ, -Math.PI / 2],
    [hallX, keepBaseY + 0.58, hallZ + 0.49, 0],
  ] as const) {
    addBeveledBlock(stageGroups[7], 0.22, 0.34, 0.06, graniteDark, wx, wy, wz, {
      bevel: 0.006,
      ry,
      seed: 2580,
    });
    addBeveledBlock(stageGroups[7], 0.28, 0.055, 0.1, quoinPale, wx, wy - 0.18, wz, {
      bevel: 0.006,
      ry,
      seed: 2581,
    });
  }

  // =========================================================================
  // STAGES 8..11 — CORBEL TABLE, BARTIZAN TURRETS, GATEHOUSE & STEPPED GABLES
  // =========================================================================

  // Stage 8: Upper keep story & projecting Scottish corbel machicolation cornice
  const keepUpperY = keepBaseY + 1.64;
  addBeveledBlock(stageGroups[8], 1.48, 0.12, 1.34, graniteDark, keepX, keepUpperY, keepZ, {
    bevel: 0.014,
    seed: 2585,
  });
  // Rhythmic carved stone corbel brackets under the wall-walk parapet
  for (let c = -2; c <= 2; c++) {
    for (const sz of [-0.66, 0.66]) {
      addBeveledBlock(
        stageGroups[8],
        0.09,
        0.12,
        0.12,
        quoinPale,
        keepX + c * 0.26,
        keepUpperY - 0.08,
        keepZ + sz,
        { bevel: 0.008, seed: 2586 + c },
      );
    }
  }
  addBeveledBlock(stageGroups[8], 1.44, 0.36, 1.3, graniteWall, keepX, keepUpperY + 0.22, keepZ, {
    bevel: 0.014,
    seed: 2592,
  });

  // Stage 9: Three overhanging corner Scottish bartizan watch-turrets with conical slate caps
  for (const [cx, cz] of [
    [-0.72, 0.64],
    [0.72, 0.64],
    [-0.72, -0.64],
  ]) {
    const bx = keepX + cx;
    const bz = keepZ + cz;
    // Stepped conical stone corbel base
    addShaded(stageGroups[9], new THREE.CylinderGeometry(0.22, 0.07, 0.24, 8), graniteDark, {
      x: bx,
      y: keepUpperY - 0.06,
      z: bz,
      seed: 2595,
    });
    // Cylindrical bartizan watch chamber
    addShaded(stageGroups[9], new THREE.CylinderGeometry(0.22, 0.21, 0.48, 8), graniteWall, {
      x: bx,
      y: keepUpperY + 0.28,
      z: bz,
      seed: 2596,
    });
    // Steep blue-slate conical witch-hat roof cap
    addShaded(stageGroups[9], new THREE.ConeGeometry(0.27, 0.5, 8), slateRoof, {
      x: bx,
      y: keepUpperY + 0.74,
      z: bz,
      seed: 2597,
    });
    addShaded(stageGroups[9], new THREE.OctahedronGeometry(0.042, 0), quoinPale, {
      x: bx,
      y: keepUpperY + 1.01,
      z: bz,
      seed: 2598,
    });
  }

  // Stage 10: Upper gatehouse watch-chamber & crenellated parapet over the portcullis
  const gateTopY = courtY + 0.94;
  addBeveledBlock(
    stageGroups[10],
    0.88,
    0.56,
    0.86,
    graniteWall,
    gateX - 0.14,
    gateTopY + 0.26,
    gateZ - 0.06,
    {
      bevel: 0.014,
      ry: -0.24,
      seed: 2602,
    },
  );
  addBeveledBlock(
    stageGroups[10],
    0.96,
    0.12,
    0.94,
    graniteDark,
    gateX - 0.14,
    gateTopY + 0.58,
    gateZ - 0.06,
    {
      bevel: 0.012,
      ry: -0.24,
      seed: 2603,
    },
  );

  // Stage 11: Unmistakable crow-stepped Scottish stone gables on main keep & Great Hall!
  const keepRoofY = keepUpperY + 0.4;
  addSteppedGable(stageGroups[11], {
    x: keepX - 0.64,
    y: keepRoofY,
    z: keepZ,
    rotY: -Math.PI / 2,
    width: 1.24,
    height: 0.96,
    depth: 0.16,
    steps: 5,
    style: 'stepped',
    wallColor: graniteWall,
    trimColor: quoinPale,
    seed: 2606,
  });
  addSteppedGable(stageGroups[11], {
    x: keepX + 0.64,
    y: keepRoofY,
    z: keepZ,
    rotY: Math.PI / 2,
    width: 1.24,
    height: 0.96,
    depth: 0.16,
    steps: 5,
    style: 'stepped',
    wallColor: graniteWall,
    trimColor: quoinPale,
    seed: 2608,
  });
  // Crow-stepped gable crowning the Great Hall wing
  addSteppedGable(stageGroups[11], {
    x: hallX,
    y: keepBaseY + 1.06,
    z: hallZ + 0.44,
    width: 0.88,
    height: 0.68,
    depth: 0.14,
    steps: 4,
    style: 'stepped',
    wallColor: graniteWall,
    trimColor: quoinPale,
    seed: 2610,
  });

  // =========================================================================
  // STAGES 12..15 — BLUE-SLATE ROOFS, STONE CHIMNEY STACKS & ROYAL BANNER MAST
  // =========================================================================

  // Stage 12: Steep Highland blue-slate pitched roof nestled between the keep's crow-stepped gables
  addGabledRoof(stageGroups[12], {
    x: keepX,
    y: keepRoofY,
    z: keepZ,
    rotY: Math.PI / 2,
    width: 1.18,
    depth: 1.16,
    height: 0.92,
    roofColor: slateRoof,
    bargeColor: slateTrim,
    seed: 2614,
  });

  // Stage 13: Steep blue-slate roof on the Great Hall wing & gatehouse slate hip cap
  addGabledRoof(stageGroups[13], {
    x: hallX,
    y: keepBaseY + 1.06,
    z: hallZ,
    width: 0.86,
    depth: 0.82,
    height: 0.64,
    roofColor: slateRoof,
    bargeColor: slateTrim,
    seed: 2618,
  });
  addShaded(stageGroups[13], new THREE.ConeGeometry(0.68, 0.52, 4), slateRoof, {
    x: gateX - 0.14,
    y: gateTopY + 0.88,
    z: gateZ - 0.06,
    ry: Math.PI / 4 - 0.24,
    seed: 2619,
  });

  // Stage 14: Tall weathered-granite chimney stacks & molded sandstone chimney pots
  const chimTopPositions: [number, number, number][] = [
    [keepX - 0.64, keepRoofY + 1.38, keepZ],
    [keepX + 0.64, keepRoofY + 1.32, keepZ],
  ];
  chimTopPositions.forEach(([cx, cy, cz], idx) => {
    addBeveledBlock(stageGroups[14], 0.22, 0.54, 0.26, graniteDark, cx, cy - 0.22, cz, {
      bevel: 0.012,
      seed: 2622 + idx,
    });
    addBeveledBlock(stageGroups[14], 0.28, 0.075, 0.32, quoinPale, cx, cy + 0.06, cz, {
      bevel: 0.008,
      seed: 2624 + idx,
    });
    // Twin clay/stone chimney pots
    for (const pz of [-0.07, 0.07]) {
      addShaded(stageGroups[14], new THREE.CylinderGeometry(0.036, 0.044, 0.14, 6), 0x8e5c45, {
        x: cx,
        y: cy + 0.15,
        z: cz + pz,
        seed: 2626 + idx,
      });
    }
  });

  // Stage 15: Royal banner mast rising from the keep parapet + carved heraldic gate shield
  const mastX = keepX + 0.66;
  const mastZ = keepZ - 0.6;
  const mastBaseY = keepUpperY + 0.36;
  addShaded(stageGroups[15], new THREE.CylinderGeometry(0.022, 0.034, 1.56, 6), 0x4b382a, {
    x: mastX,
    y: mastBaseY + 0.78,
    z: mastZ,
    seed: 2630,
  });
  addShaded(stageGroups[15], new THREE.OctahedronGeometry(0.065, 0), royalGold, {
    x: mastX,
    y: mastBaseY + 1.58,
    z: mastZ,
    roughness: 0.34,
    metalness: 0.58,
    seed: 2631,
  });
  // Carved heraldic crest plaque above the portcullis arch
  addBeveledBlock(
    stageGroups[15],
    0.22,
    0.26,
    0.06,
    tartanRed,
    gateX + 0.14,
    courtY + 0.72,
    gateZ + 0.05,
    {
      bevel: 0.008,
      ry: Math.PI / 2 - 0.24,
      seed: 2632,
    },
  );

  // =========================================================================
  // EMBELLISHMENTS 0..3 — HEATHER/PINE/SKIFF, TORCHES, PENNANT/SMOKE, EAGLES
  // =========================================================================

  // [0] Landscape: Purple Highland heather patches, wind-bent Scots pine, boulders & wooden loch skiff
  const heatherCoords: [number, number, number][] = [
    [kx - 1.38, 0.52, kz + 0.56],
    [kx - 1.18, 0.58, kz - 0.94],
    [kx + 0.94, 0.44, kz - 1.12],
    [2.32, 0.34, 1.72],
    [2.64, 0.3, 1.24],
    [kx - 0.42, 0.46, kz + 1.32],
  ];
  heatherCoords.forEach(([hx, hy, hz], i) => {
    const tuft = displaceWatertight(new THREE.DodecahedronGeometry(0.16 + (i % 2) * 0.04, 0), {
      ampX: 0.05,
      ampY: 0.03,
      ampZ: 0.05,
      seed: 2636 + i,
    });
    const hm = addShaded(embellishmentGroups[0], tuft, i % 2 === 0 ? heatherDeep : heatherLight, {
      x: hx,
      y: hy,
      z: hz,
      jitter: 0.045,
      seed: 2642 + i,
    });
    hm.scale.set(1.3, 0.55, 1.1);
  });

  // Wind-bent Scots pine gripping the outer shoreline crag
  const pine = addSculptedPine(embellishmentGroups[0], 2.52, 0.28, 1.56, 0.96, 0x266647, 2650);
  pine.rotation.z = 0.14;
  pine.rotation.x = -0.06;

  // Small dark-basalt loch shoreline skerries
  for (const [rx, rz, rs] of [
    [-2.08, 1.48, 0.26],
    [-1.78, 1.72, 0.18],
    [1.46, -1.78, 0.24],
  ] as const) {
    const skerry = displaceWatertight(new THREE.DodecahedronGeometry(rs, 0), {
      ampX: rs * 0.25,
      ampY: rs * 0.2,
      ampZ: rs * 0.25,
      seed: 2655,
    });
    const sm = addShaded(embellishmentGroups[0], skerry, cragSlate, {
      x: rx,
      y: 0.18,
      z: rz,
      seed: 2656,
    });
    sm.scale.y = 0.62;
  }

  // Small wooden Highland loch skiff gently moored on the steel-blue loch
  const lochSkiff = addBoat(embellishmentGroups[0], {
    x: 0.34,
    y: 0.16,
    z: 2.08,
    rotY: 0.42,
    length: 1.02,
    style: 'skiff',
    hullColor: 0x6f4a32,
    trimColor: 0xcbb89a,
    seed: 2660,
  });

  // [1] Atmospheric Light & Beams: Warm amber torchlight in gatehouse & keep windows + Highland sunbeam
  for (const [wx, wy, wz, ry] of [
    [keepX - 0.34, keepBaseY + 1.08, keepZ + 0.65, 0],
    [keepX + 0.34, keepBaseY + 1.08, keepZ + 0.65, 0],
    [keepX - 0.72, keepBaseY + 0.92, keepZ, -Math.PI / 2],
    [hallX, keepBaseY + 0.58, hallZ + 0.5, 0],
  ] as const) {
    addWindow(embellishmentGroups[1], {
      x: wx,
      y: wy,
      z: wz,
      w: 0.18,
      h: 0.3,
      rotY: ry,
      glowColor: 0xffc662,
      frameColor: graniteDark,
      mullions: true,
    });
  }
  // Twin glowing amber torches flanking the portcullis gatehouse
  const torchFlames: THREE.Mesh[] = [];
  for (const tzOff of [-0.3, 0.3]) {
    const fl = addMesh(
      embellishmentGroups[1],
      new THREE.OctahedronGeometry(0.068, 0),
      emissiveGlow(0xffb848, 1.5),
      gateX + 0.24,
      courtY + 0.52,
      gateZ + tzOff,
      false,
      false,
    );
    fl.scale.set(0.72, 1.45, 0.72);
    torchFlames.push(fl);
  }
  // Crisp misty Highland sunbeam slanting across the loch and keep
  const highlandBeam = createVolumetricBeam({
    topRadius: 0.36,
    bottomRadius: 1.38,
    height: 3.8,
    radialSegs: 10,
    color: 0xf4e4c4,
    opacity: 0.15,
  });
  const beamMesh = addMesh(
    embellishmentGroups[1],
    highlandBeam.geometry,
    highlandBeam.material,
    keepX + 0.42,
    2.48,
    keepZ + 0.52,
    false,
    false,
  );
  beamMesh.rotation.set(0.24, 0, -0.32);

  // [2] Living Motion: Gently fluttering crimson-tartan royal keep pennant & curling peat-smoke puffs
  const pennantSegs: THREE.Group[] = [];
  const segW = 0.22;
  let prevParent: THREE.Object3D = embellishmentGroups[2];
  for (let s = 0; s < 3; s++) {
    const segG = new THREE.Group();
    if (s === 0) {
      segG.position.set(mastX, mastBaseY + 1.44, mastZ);
    } else {
      segG.position.set(segW * 0.92, 0, 0);
    }
    const segH = 0.28 - s * 0.045;
    addBeveledBlock(segG, segW, segH, 0.024, s === 1 ? royalGold : tartanRed, segW * 0.5, 0, 0, {
      bevel: 0.004,
      seed: 2668 + s,
    });
    prevParent.add(segG);
    prevParent = segG;
    pennantSegs.push(segG);
  }

  // Soft curling peat-smoke puffs rising from the tall stone chimney stacks
  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0xe6edf2,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const smokePuffs: {
    mesh: THREE.Mesh;
    baseX: number;
    baseY: number;
    baseZ: number;
    phase: number;
  }[] = [];
  chimTopPositions.forEach(([cx, cy, cz], ci) => {
    for (let p = 0; p < 4; p++) {
      const puff = addMesh(
        embellishmentGroups[2],
        new THREE.IcosahedronGeometry(0.11, 0),
        smokeMat,
        cx,
        cy + 0.25 + p * 0.24,
        cz,
        false,
        false,
      );
      smokePuffs.push({
        mesh: puff,
        baseX: cx,
        baseY: cy + 0.24,
        baseZ: cz,
        phase: ci * 0.5 + p * 0.25,
      });
    }
  });

  // [3] Radiant Crown: Swirling misty Highland loch clouds, soaring golden eagles & crisp air motes
  const lochClouds = [
    addSculptedCloud(embellishmentGroups[3], -2.62, 4.18, -1.52, 0.84, 0xeef3f8, 2675),
    addSculptedCloud(embellishmentGroups[3], 2.52, 3.74, -1.42, 0.72, 0xe7eef5, 2678),
    addSculptedCloud(embellishmentGroups[3], 0.12, 4.86, -2.02, 0.64, 0xf2f6fa, 2681),
  ];
  const eaglesOrbit = addCirclingBirds(embellishmentGroups[3], {
    x: 0,
    y: 4.32,
    z: -0.25,
    count: 4,
    orbitRadius: 2.56,
    color: 0x6b4d2e,
    wingSpan: 0.4,
    seed: 2685,
  });
  const highlandMotes = addGoldenMotes(embellishmentGroups[3], 14, 0xffe4a8, 3.1, 1.0, 4.9);

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      // Subtle Highland loch water breath & gently bobbing wooden skiff
      lochPool.position.y = 0.09 + Math.sin(elapsed * 1.4) * 0.01;
      lochSkiff.position.y = 0.16 + Math.sin(elapsed * 1.75 + 0.6) * 0.022;
      lochSkiff.rotation.z = Math.sin(elapsed * 1.45) * 0.045;

      // Flickering gatehouse torch flames
      torchFlames.forEach((fl, i) => {
        fl.scale.y = 1.35 + Math.sin(elapsed * 6.8 + i * 1.9) * 0.22;
      });

      // Gently fluttering 3-segment tartan royal keep pennant
      pennantSegs.forEach((seg, i) => {
        seg.rotation.y = Math.sin(elapsed * 3.1 - i * 0.85) * (0.14 + i * 0.06);
      });

      // Soft curling peat-smoke rising and expanding from both chimneys
      smokePuffs.forEach((sp) => {
        const life = (elapsed * 0.28 + sp.phase) % 1;
        sp.mesh.position.y = sp.baseY + life * 1.15;
        sp.mesh.position.x = sp.baseX + life * 0.42 + Math.sin(elapsed * 1.5 + sp.phase * 6) * 0.06;
        sp.mesh.position.z = sp.baseZ - life * 0.18;
        const sc = 0.65 + life * 0.95;
        sp.mesh.scale.setScalar(sc);
      });

      // Soaring Highland golden eagles & drifting loch clouds
      eaglesOrbit.rotation.y = elapsed * 0.3;
      eaglesOrbit.children.forEach((bird) => {
        const d = bird.userData as {
          leftWing: THREE.Group;
          rightWing: THREE.Group;
          phase: number;
          baseY: number;
        };
        const flap = Math.sin(elapsed * 2.5 + d.phase) * 0.18;
        d.leftWing.rotation.z = -0.15 - flap;
        d.rightWing.rotation.z = 0.15 + flap;
        bird.position.y = d.baseY + Math.sin(elapsed * 1.1 + d.phase) * 0.12;
      });
      lochClouds.forEach((c, i) => {
        c.position.y += Math.sin(elapsed * 0.55 + i * 1.8) * 0.0007;
      });
      highlandMotes.forEach((m) => {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(elapsed * d.speed + d.phase) * 0.18;
      });

      // Strict hearthLight invariant
      const isLit = structuralStage >= 8 || embellishmentTier >= 2;
      if (!isLit) {
        hearthLight.intensity = 0;
      } else {
        const stageProgress = Math.min(1, Math.max(0, (structuralStage - 7) / 9));
        const embBoost = embellishmentTier >= 2 ? 0.34 + (embellishmentTier - 2) * 0.14 : 0;
        const base = Math.max(0.45, 0.54 + stageProgress * 0.56 + embBoost);
        hearthLight.intensity = Math.min(1.8, Math.max(0.1, base + Math.sin(elapsed * 2.3) * 0.08));
      }
    },
  };
}
