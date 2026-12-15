import * as THREE from 'three';
import {
  addArchFacade,
  addArchRow,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCylinder,
  addCarvedStairs,
  addCirclingBirds,
  addGoldenMotes,
  addMesh,
  addOliveTree,
  addRibbedDome,
  addSculptedCloud,
  addShaded,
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
 * Day 03 — AEGEAN WIND-CHAPEL CLUSTER
 * Santorini Cliffside Village & Twin Blue Domes perched on a dark volcanic caldera
 * cliff with a turquoise sea cove edge, cascading asymmetric whitewashed cubes,
 * zigzag cliff stairway, recessed barrel-vault arch, three-bell Cycladic bell-wall,
 * twin cobalt domes, whitewashed crosses, and swaying bronze bells.
 */
export function buildDay03CycladicCluster(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xe3f1fb,
      goldenBg: 0xfadfc6,
      twilightBg: 0x1c2b4f,
      darkBg: 0x10182e,
      sunColor: 0xfff8eb,
      hemiSky: 0xdff2ff,
      hemiGround: 0x8c8480,
    },
    {
      color: 0xffcb74,
      intensity: 0,
      distance: 7.4,
      decay: 1.5,
      x: 0.2,
      y: 1.85,
      z: 0.4,
    },
  );
  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  // Sun-bleached Santorini Cycladic palette
  const whitewash = 0xf7f5f0;
  const plasterWarm = 0xe8e2d8;
  const plasterShadow = 0xd6cec2;
  const cobaltDome = 0x2659b8;
  const cobaltDeep = 0x1a418f;
  const shutterBlue = 0x4d8ed6;
  const volcanicTop = 0x615654;
  const volcanicRim = 0x4b4244;
  const volcanicDeep = 0x352e32;
  const seaTurquoise = 0x2eb6bf;
  const seaDeep = 0x1c7f91;
  const bougainvillea = 0xd93878;
  const bougainvilleaBright = 0xf25c9b;
  const terracotta = 0xc96240;
  const bronzeMat = matte(0xa67e3b, 0.42, 0.56);

  // Dark volcanic caldera cliff island + carved turquoise sea cove edge
  buildSculptedIsland(islandGroup, {
    topColor: volcanicTop,
    rimColor: volcanicRim,
    rockColor: volcanicDeep,
    deepRockColor: 0x241e22,
    radius: 3.35,
    depth: 1.95,
    sides: 11,
    cragginess: 0.26,
    seed: 303,
  });
  // Recessed turquoise Aegean sea cove tucked along the lower front-right volcanic cliff shelf
  addWaterPool(islandGroup, {
    x: 1.38,
    y: 0.08,
    z: 1.46,
    rotY: -0.35,
    width: 2.05,
    depth: 1.38,
    shape: 'round',
    waterColor: seaTurquoise,
    copingColor: volcanicRim,
    basinColor: seaDeep,
    copingHeight: 0.09,
    seed: 306,
  });

  // Architectural wireframe blueprint silhouette
  addBlueprintBox(blueprintGroup, 3.1, 0.72, 2.7, -0.1, 0.48, -0.1, 0x4d8ed6);
  addBlueprintBox(blueprintGroup, 1.85, 1.55, 1.8, -0.58, 1.72, -0.45, 0x4d8ed6);
  addBlueprintBox(blueprintGroup, 1.3, 1.15, 1.3, 1.02, 1.35, 0.16, 0x4d8ed6);
  addBlueprintCylinder(blueprintGroup, 0.68, 0.72, 0.92, 10, -0.58, 2.98, -0.45, 0x2659b8);
  addBlueprintCylinder(blueprintGroup, 0.48, 0.52, 0.7, 10, 1.02, 2.28, 0.16, 0x2659b8);

  // --- STAGE 1 (0): Volcanic Caldera Retaining Walls & Lower Cliff Apron ---
  addBeveledBlock(stageGroups[0], 2.96, 0.48, 2.52, volcanicRim, -0.35, 0.36, -0.35, {
    bevel: 0.05,
    seed: 310,
  });
  addBeveledBlock(stageGroups[0], 2.52, 0.42, 2.1, plasterShadow, -0.42, 0.78, -0.42, {
    bevel: 0.055,
    seed: 312,
  });
  addBeveledBlock(stageGroups[0], 1.72, 0.32, 1.58, plasterWarm, 0.98, 0.28, 0.18, {
    bevel: 0.045,
    seed: 314,
  });

  // --- STAGE 2 (1): Lower Whitewashed Quay Courtyard & Cove Parapet ---
  addBeveledBlock(stageGroups[1], 1.76, 0.24, 1.52, whitewash, -0.82, 0.24, 1.24, {
    bevel: 0.04,
    seed: 318,
  });
  // Rounded Aegean whitewashed quay parapet overlooking the turquoise cove
  addBeveledBlock(stageGroups[1], 1.72, 0.26, 0.16, whitewash, -0.82, 0.46, 1.94, {
    bevel: 0.045,
    seed: 320,
  });
  addBeveledBlock(stageGroups[1], 0.16, 0.26, 1.32, whitewash, 0.04, 0.46, 1.32, {
    bevel: 0.045,
    seed: 322,
  });

  // --- STAGE 3 (2): Lower East Chapel Sub-Base & Recessed Cellar Arch ---
  addBeveledBlock(stageGroups[2], 1.52, 0.68, 1.44, whitewash, 1.02, 0.76, 0.16, {
    bevel: 0.075,
    seed: 326,
  });
  addArchFacade(stageGroups[2], {
    x: 1.02,
    y: 0.42,
    z: 0.9,
    rotY: 0,
    width: 1.18,
    height: 0.64,
    depth: 0.18,
    archWidth: 0.58,
    archHeight: 0.46,
    style: 'round',
    color: plasterWarm,
    archivoltColor: whitewash,
    seed: 328,
  });
  addBeveledBlock(stageGroups[2], 0.56, 0.44, 0.06, 0x264b73, 1.02, 0.64, 0.84, {
    bevel: 0.008,
    seed: 330,
  });

  // --- STAGE 4 (3): Lower Zigzag Cycladic Cliff Stairway ---
  addCarvedStairs(stageGroups[3], {
    steps: 6,
    width: 0.68,
    totalHeight: 0.84,
    totalDepth: 1.24,
    color: whitewash,
    cheekColor: plasterWarm,
    x: -0.42,
    y: 0.34,
    z: 1.22,
    seed: 334,
  });
  addBeveledBlock(stageGroups[3], 0.86, 0.16, 0.82, whitewash, -0.42, 1.12, 0.34, {
    bevel: 0.035,
    seed: 336,
  });

  // --- STAGE 5 (4): Main Upper Sanctuary Whitewashed Cube & Corner Buttresses ---
  addBeveledBlock(stageGroups[4], 1.94, 1.42, 1.84, whitewash, -0.58, 1.66, -0.46, {
    bevel: 0.1,
    seed: 340,
  });
  for (const [bx, bz] of [
    [-1.56, -1.24],
    [-1.56, 0.28],
    [0.36, -1.24],
  ]) {
    addBeveledBlock(stageGroups[4], 0.28, 1.12, 0.28, plasterWarm, bx, 1.46, bz, {
      bevel: 0.055,
      seed: 344,
    });
  }

  // --- STAGE 6 (5): Cascading Side Chapel Cube & Cobalt-Shuttered Windows ---
  addBeveledBlock(stageGroups[5], 1.36, 1.06, 1.32, whitewash, 1.02, 1.58, 0.16, {
    bevel: 0.085,
    seed: 350,
  });
  addWindow(stageGroups[5], {
    x: 1.02,
    y: 1.56,
    z: 0.84,
    w: 0.34,
    h: 0.44,
    frameColor: shutterBlue,
    glowColor: 0xffd685,
  });
  addWindow(stageGroups[5], {
    x: 1.71,
    y: 1.56,
    z: 0.16,
    w: 0.32,
    h: 0.42,
    rotY: Math.PI / 2,
    frameColor: shutterBlue,
    glowColor: 0xffd685,
  });
  addWindow(stageGroups[5], {
    x: -1.56,
    y: 1.74,
    z: -0.46,
    w: 0.36,
    h: 0.48,
    rotY: -Math.PI / 2,
    frameColor: shutterBlue,
    glowColor: 0xffd685,
  });

  // --- STAGE 7 (6): Recessed Barrel-Vault Passage Archway & Shaded Loggia ---
  addArchFacade(stageGroups[6], {
    x: 0.18,
    y: 1.14,
    z: 0.48,
    rotY: 0,
    width: 1.04,
    height: 1.14,
    depth: 0.44,
    archWidth: 0.62,
    archHeight: 0.82,
    style: 'round',
    color: whitewash,
    archivoltColor: plasterWarm,
    seed: 360,
  });
  // Barrel-vault plastered roof rounding above the passage arch
  const vaultGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.48, 10, 1, false, 0, Math.PI);
  vaultGeo.rotateZ(Math.PI / 2);
  vaultGeo.rotateY(Math.PI / 2);
  addShaded(stageGroups[6], vaultGeo, whitewash, {
    x: 0.18,
    y: 2.22,
    z: 0.48,
    seed: 364,
  });

  // --- STAGE 8 (7): Upper Return Stairway & Rounded Cliffside Terrace Balcony ---
  addCarvedStairs(stageGroups[7], {
    steps: 5,
    width: 0.58,
    totalHeight: 0.72,
    totalDepth: 0.94,
    color: whitewash,
    cheekColor: plasterWarm,
    x: -1.36,
    y: 0.98,
    z: 0.96,
    rotY: Math.PI / 2,
    seed: 370,
  });
  addBeveledBlock(stageGroups[7], 0.96, 0.16, 1.02, plasterWarm, -1.68, 1.08, 0.24, {
    bevel: 0.04,
    seed: 372,
  });
  addBeveledBlock(stageGroups[7], 0.16, 0.34, 1.02, whitewash, -2.1, 1.32, 0.24, {
    bevel: 0.045,
    seed: 374,
  });

  // --- STAGE 9 (8): Rounded Cycladic Vestry Annex & Exterior Arched Alcoves ---
  addShaded(stageGroups[8], new THREE.CylinderGeometry(0.58, 0.64, 1.24, 10), whitewash, {
    x: -0.92,
    y: 1.56,
    z: -1.56,
    seed: 380,
  });
  addShaded(stageGroups[8], new THREE.CylinderGeometry(0.62, 0.6, 0.12, 10), plasterWarm, {
    x: -0.92,
    y: 2.22,
    z: -1.56,
    seed: 382,
  });
  // Arched whitewashed front sanctuary portico niche
  addArchFacade(stageGroups[8], {
    x: -0.58,
    y: 1.16,
    z: 0.48,
    rotY: 0,
    width: 1.06,
    height: 1.12,
    depth: 0.22,
    archWidth: 0.6,
    archHeight: 0.84,
    style: 'round',
    color: whitewash,
    archivoltColor: plasterWarm,
    seed: 386,
  });
  addBeveledBlock(stageGroups[8], 0.56, 0.8, 0.06, shutterBlue, -0.58, 1.56, 0.42, {
    bevel: 0.01,
    seed: 388,
  });

  // --- STAGE 10 (9): Barrel-Vaulted Roof Ribs & Molded Parapet Cornices ---
  addBeveledBlock(stageGroups[9], 2.04, 0.14, 1.94, whitewash, -0.58, 2.4, -0.46, {
    bevel: 0.05,
    seed: 392,
  });
  addBeveledBlock(stageGroups[9], 1.44, 0.12, 1.4, whitewash, 1.02, 2.14, 0.16, {
    bevel: 0.045,
    seed: 394,
  });
  // Barrel-vault plaster crown linking vestry to main chapel
  const vestryVault = new THREE.CylinderGeometry(0.56, 0.56, 0.84, 10, 1, false, 0, Math.PI);
  vestryVault.rotateZ(Math.PI / 2);
  addShaded(stageGroups[9], vestryVault, whitewash, {
    x: -0.92,
    y: 2.24,
    z: -1.48,
    seed: 396,
  });

  // --- STAGE 11 (10): Three-Bell Whitewashed Cycladic Bell-Wall (Kampanario) ---
  addArchRow(stageGroups[10], {
    x: 0.48,
    y: 2.38,
    z: -0.96,
    rotY: -0.22,
    count: 3,
    bayWidth: 0.42,
    height: 0.96,
    depth: 0.2,
    archWidth: 0.27,
    archHeight: 0.68,
    style: 'round',
    color: whitewash,
    trimColor: plasterWarm,
    pierColor: whitewash,
    seed: 400,
  });
  // Stepped Cycladic pediment gable atop the bell-wall
  addBeveledBlock(stageGroups[10], 0.86, 0.24, 0.22, whitewash, 0.48, 3.44, -0.96, {
    bevel: 0.032,
    ry: -0.22,
    seed: 404,
  });
  addBeveledBlock(stageGroups[10], 0.44, 0.2, 0.22, whitewash, 0.48, 3.64, -0.96, {
    bevel: 0.028,
    ry: -0.22,
    seed: 406,
  });

  // --- STAGE 12 (11): Twin Whitewashed Dome Drums & Recessed Clerestory Lights ---
  addShaded(stageGroups[11], new THREE.CylinderGeometry(0.74, 0.78, 0.46, 12), whitewash, {
    x: -0.58,
    y: 2.66,
    z: -0.46,
    seed: 410,
  });
  addShaded(stageGroups[11], new THREE.CylinderGeometry(0.79, 0.76, 0.09, 12), plasterWarm, {
    x: -0.58,
    y: 2.91,
    z: -0.46,
    seed: 411,
  });
  addShaded(stageGroups[11], new THREE.CylinderGeometry(0.54, 0.58, 0.36, 10), whitewash, {
    x: 1.02,
    y: 2.34,
    z: 0.16,
    seed: 414,
  });
  addShaded(stageGroups[11], new THREE.CylinderGeometry(0.58, 0.55, 0.08, 10), plasterWarm, {
    x: 1.02,
    y: 2.54,
    z: 0.16,
    seed: 415,
  });
  // Tiny recessed blue clerestory windows ringing the main dome drum
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addBeveledBlock(
      stageGroups[11],
      0.13,
      0.2,
      0.06,
      shutterBlue,
      -0.58 + Math.sin(a) * 0.75,
      2.66,
      -0.46 + Math.cos(a) * 0.75,
      { bevel: 0.01, ry: a, seed: 420 + i },
    );
  }

  // --- STAGE 13 (12): Primary Vibrant Cobalt Ribbed Hemispherical Dome ---
  addRibbedDome(stageGroups[12], {
    x: -0.58,
    y: 2.92,
    z: -0.46,
    radius: 0.75,
    height: 0.78,
    style: 'hemisphere',
    domeColor: cobaltDome,
    ribColor: cobaltDeep,
    drumColor: whitewash,
    drumHeight: 0.06,
    ribs: 8,
    segs: 12,
    finial: 'none',
    seed: 430,
  });

  // --- STAGE 14 (13): Secondary Vibrant Cobalt Hemispherical Dome ---
  addRibbedDome(stageGroups[13], {
    x: 1.02,
    y: 2.55,
    z: 0.16,
    radius: 0.55,
    height: 0.58,
    style: 'hemisphere',
    domeColor: cobaltDome,
    ribColor: cobaltDeep,
    drumColor: whitewash,
    drumHeight: 0.05,
    ribs: 8,
    segs: 10,
    finial: 'none',
    seed: 440,
  });

  // --- STAGE 15 (14): Three Suspended Bronze Bells in the Cycladic Kampanario ---
  const bellWallG = new THREE.Group();
  bellWallG.position.set(0.48, 2.38, -0.96);
  bellWallG.rotation.y = -0.22;
  const swingingBells: THREE.Group[] = [];
  for (const bx of [-0.42, 0, 0.42]) {
    const bellPivot = new THREE.Group();
    bellPivot.position.set(bx, 0.62, 0);
    addMesh(bellPivot, new THREE.CylinderGeometry(0.012, 0.012, 0.12, 5), bronzeMat, 0, -0.06, 0);
    addMesh(bellPivot, new THREE.ConeGeometry(0.088, 0.15, 7), bronzeMat, 0, -0.16, 0);
    addMesh(bellPivot, new THREE.OctahedronGeometry(0.026, 0), bronzeMat, 0, -0.25, 0);
    bellWallG.add(bellPivot);
    swingingBells.push(bellPivot);
  }
  stageGroups[14].add(bellWallG);

  // --- STAGE 16 (15): Crisp Whitewashed Crosses & Rooftop Chimneys ---
  const addWhiteCross = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    scale: number,
    seed: number,
  ) => {
    const cg = new THREE.Group();
    cg.position.set(x, y, z);
    addShaded(
      cg,
      new THREE.CylinderGeometry(0.07 * scale, 0.1 * scale, 0.1 * scale, 8),
      whitewash,
      {
        y: 0.04 * scale,
        seed: seed + 1,
      },
    );
    addBeveledBlock(cg, 0.075 * scale, 0.46 * scale, 0.075 * scale, whitewash, 0, 0.3 * scale, 0, {
      bevel: 0.012,
      seed: seed + 2,
    });
    addBeveledBlock(cg, 0.3 * scale, 0.072 * scale, 0.072 * scale, whitewash, 0, 0.38 * scale, 0, {
      bevel: 0.012,
      seed: seed + 3,
    });
    parent.add(cg);
  };
  addWhiteCross(stageGroups[15], -0.58, 3.74, -0.46, 1.05, 450);
  addWhiteCross(stageGroups[15], 1.02, 3.16, 0.16, 0.85, 456);
  addWhiteCross(stageGroups[15], 0.48, 3.73, -0.96, 0.72, 462);
  // Iconic Cycladic rounded whitewashed rooftop chimney
  addShaded(stageGroups[15], new THREE.CylinderGeometry(0.1, 0.12, 0.42, 8), whitewash, {
    x: -1.32,
    y: 2.66,
    z: 0.12,
    seed: 468,
  });
  addShaded(stageGroups[15], new THREE.CylinderGeometry(0.14, 0.14, 0.07, 8), plasterWarm, {
    x: -1.32,
    y: 2.88,
    z: 0.12,
    seed: 469,
  });

  // =========================================================================
  // EMBELLISHMENT [0]: Landscape — Cascading Bougainvillea & Terracotta Amphorae
  // =========================================================================
  const bougCoords: [number, number, number, number, number][] = [
    [0.54, 2.36, 0.56, 0.24, bougainvillea],
    [0.72, 2.18, 0.72, 0.21, bougainvilleaBright],
    [0.36, 2.46, 0.64, 0.18, bougainvilleaBright],
    [0.18, 2.38, 0.74, 0.19, bougainvillea],
    [-1.48, 1.62, 0.46, 0.22, bougainvillea],
    [-1.62, 1.44, 0.62, 0.19, bougainvilleaBright],
    [-1.34, 1.76, 0.34, 0.17, 0x3b7d48],
    [0.64, 2.28, 0.42, 0.18, 0x3b7d48],
  ];
  bougCoords.forEach(([bx, by, bz, r, col], idx) => {
    const geo = displaceWatertight(new THREE.IcosahedronGeometry(r, 0), {
      ampX: r * 0.24,
      ampY: r * 0.22,
      ampZ: r * 0.24,
      seed: 480 + idx,
    });
    addShaded(embellishmentGroups[0], geo, col, {
      x: bx,
      y: by,
      z: bz,
      jitter: 0.055,
      seed: 490 + idx,
    });
  });

  // Terracotta Aegean amphorae perched on sunlit steps and quay
  const amphoraGeo = loftProfile(
    [
      { y: 0, rx: 0.06, rz: 0.06 },
      { y: 0.14, rx: 0.135, rz: 0.135 },
      { y: 0.26, rx: 0.07, rz: 0.07 },
      { y: 0.33, rx: 0.095, rz: 0.095 },
    ],
    7,
  );
  for (const [ax, ay, az, aSeed] of [
    [-1.36, 0.36, 1.56, 500],
    [-0.12, 0.36, 1.66, 502],
    [0.44, 1.16, 0.72, 504],
    [1.68, 0.44, 0.62, 506],
  ]) {
    addShaded(embellishmentGroups[0], amphoraGeo.clone(), terracotta, {
      x: ax,
      y: ay,
      z: az,
      seed: aSeed,
    });
  }
  addOliveTree(embellishmentGroups[0], -2.26, 0.12, -1.16, {
    scale: 0.72,
    rotY: 1.1,
    seed: 510,
  });

  // =========================================================================
  // EMBELLISHMENT [1]: Atmospheric Light — Mediterranean Sunbeam & Alcove Lamps
  // =========================================================================
  const sunBeam = createVolumetricBeam({
    topRadius: 0.32,
    bottomRadius: 1.32,
    height: 3.1,
    radialSegs: 12,
    color: 0xfff0b8,
    opacity: 0.18,
  });
  const sunRay = addMesh(
    embellishmentGroups[1],
    sunBeam.geometry,
    sunBeam.material,
    0.26,
    2.45,
    0.52,
    false,
    false,
  );
  sunRay.rotation.z = -0.26;
  sunRay.rotation.x = 0.14;

  // Warm golden alcove lamps glowing in passage & chapel doorway
  const lampMat = emissiveGlow(0xffcf70, 1.35);
  for (const [lx, ly, lz] of [
    [0.18, 1.82, 0.56],
    [-0.58, 1.94, 0.52],
    [1.02, 0.86, 0.96],
  ]) {
    addMesh(
      embellishmentGroups[1],
      new THREE.OctahedronGeometry(0.082, 0),
      lampMat,
      lx,
      ly,
      lz,
      false,
      false,
    );
  }

  // =========================================================================
  // EMBELLISHMENT [2]: Living Motion — Shimmering Sea Ripples & Coastal Sparkles
  // =========================================================================
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xbef7fa,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const ripples: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rx = 1.38 + Math.cos(a) * (0.32 + (i % 2) * 0.26);
    const rz = 1.46 + Math.sin(a) * (0.22 + (i % 2) * 0.18);
    const rp = addMesh(
      embellishmentGroups[2],
      new THREE.RingGeometry(0.08, 0.14, 6),
      rippleMat.clone(),
      rx,
      0.165,
      rz,
      false,
      false,
    );
    rp.rotation.x = -Math.PI / 2;
    rp.userData = { phase: i * 1.05 };
    ripples.push(rp);
  }
  const seaSparkles = addGoldenMotes(embellishmentGroups[2], 10, 0xb8f4ff, 2.2, 0.25, 1.35);

  // =========================================================================
  // EMBELLISHMENT [3]: Radiant Crown — Sunlit Coastal Clouds & Aegean Seabirds
  // =========================================================================
  const cloudSpecs = [
    { x: -2.85, y: 4.15, z: -1.4, s: 0.78, seed: 530 },
    { x: 2.92, y: 3.85, z: -1.2, s: 0.72, seed: 540 },
  ];
  const clouds = cloudSpecs.map((c) => {
    const cg = addSculptedCloud(embellishmentGroups[3], c.x, c.y, c.z, c.s, 0xffffff, c.seed);
    cg.userData = { baseX: c.x, baseY: c.y };
    return cg;
  });

  const seabirds = addCirclingBirds(embellishmentGroups[3], {
    y: 4.35,
    count: 6,
    orbitRadius: 2.75,
    color: 0xfafaf8,
    wingSpan: 0.34,
    seed: 550,
  });

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      // Gently swaying bronze bells in the three-bell Cycladic kampanario
      swingingBells.forEach((b, i) => {
        const amp = embellishmentTier >= 3 ? 0.2 : 0.08;
        b.rotation.z = Math.sin(elapsed * (2.2 + i * 0.35) + i * 1.1) * amp;
      });

      (sunRay.material as THREE.MeshBasicMaterial).opacity = 0.14 + Math.sin(elapsed * 1.4) * 0.04;

      ripples.forEach((rp) => {
        const { phase } = rp.userData as { phase: number };
        const pulse = (Math.sin(elapsed * 2.1 + phase) + 1) * 0.5;
        rp.scale.setScalar(0.75 + pulse * 0.55);
        (rp.material as THREE.MeshBasicMaterial).opacity = 0.2 + (1 - pulse) * 0.42;
      });

      seaSparkles.forEach((m) => {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(elapsed * d.speed + d.phase) * 0.18;
        m.rotation.y = elapsed * 1.4 + d.phase;
      });

      clouds.forEach((c, idx) => {
        const d = c.userData as { baseX: number; baseY: number };
        c.position.x = d.baseX + Math.sin(elapsed * 0.32 + idx * 1.9) * 0.24;
        c.position.y = d.baseY + Math.cos(elapsed * 0.45 + idx) * 0.08;
      });

      seabirds.rotation.y = elapsed * 0.42;
      seabirds.children.forEach((bird) => {
        const ud = bird.userData as {
          leftWing: THREE.Group;
          rightWing: THREE.Group;
          phase: number;
          baseY: number;
        };
        const flap = Math.sin(elapsed * 5.2 + ud.phase) * 0.36;
        ud.leftWing.rotation.z = -0.15 - flap;
        ud.rightWing.rotation.z = 0.15 + flap;
        bird.position.y = ud.baseY + Math.sin(elapsed * 1.6 + ud.phase) * 0.14;
      });

      if (embellishmentTier >= 2) {
        hearthLight.intensity = 1.18 + Math.sin(elapsed * 2.6) * 0.16;
      } else if (structuralStage >= 14) {
        hearthLight.intensity = 0.45 + Math.sin(elapsed * 2.0) * 0.05;
      } else if (structuralStage >= 8) {
        hearthLight.intensity = 0.24 + Math.sin(elapsed * 1.8) * 0.04;
      } else {
        hearthLight.intensity = 0;
      }
    },
  };
}
