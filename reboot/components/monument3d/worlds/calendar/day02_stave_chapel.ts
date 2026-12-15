import * as THREE from 'three';
import {
  addArchFacade,
  addArchRow,
  addAuroraRibbon,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addCarvedStairs,
  addDriftingParticles,
  addGlowingLantern,
  addGoldenMotes,
  addMesh,
  addSculptedPine,
  addShaded,
  addStaveRoof,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { displaceWatertight, loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * Day 02 — FJORD STAVE CHAPEL
 * Norwegian Dragon-Head Timber Stave Church set on a mossy granite crag island,
 * with dry-stone sill, vertical dark-pine stave masts, encircling ambulatory
 * arcade, carved round-arch west portal, nested steep A-frame shingle roofs,
 * stepped east apse, tiered ridge bell-turret, and twin Viking dragon-head finials.
 */
export function buildDay02StaveChapel(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xdbe6ee,
      goldenBg: 0xe8d5c2,
      twilightBg: 0x152238,
      darkBg: 0x0c1424,
      sunColor: 0xfff0d6,
      hemiSky: 0xd6e8f8,
      hemiGround: 0x4b5e54,
    },
    {
      color: 0xffb347,
      intensity: 0,
      distance: 7.2,
      decay: 1.55,
      x: 0,
      y: 1.75,
      z: 0.35,
    },
  );
  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  // Nordic tarred timber, mossy granite & warm amber candlelight palette
  const pineTar = 0x3b2820;
  const pineShingle = 0x4d3428;
  const oakSmoked = 0x6b4c38;
  const dragonOchre = 0xa14d2d;
  const ironDark = 0x2c333b;
  const graniteLight = 0x77827d;
  const graniteMid = 0x5c6864;
  const graniteDeep = 0x434e4c;
  const mossTurf = 0x4d7352;
  const ironMat = matte(ironDark, 0.56, 0.42);
  const bronzeMat = matte(0xb8863c, 0.42, 0.54);

  // Craggy mossy Norwegian granite fjord island
  buildSculptedIsland(islandGroup, {
    topColor: mossTurf,
    rimColor: graniteMid,
    rockColor: graniteDeep,
    deepRockColor: 0x313a3a,
    radius: 3.25,
    depth: 1.92,
    sides: 10,
    cragginess: 0.27,
    seed: 202,
  });

  // Wireframe blueprint silhouette of the stave church
  addBlueprintBox(blueprintGroup, 2.75, 0.42, 3.1, 0, 0.34, 0, 0x5c85e6);
  addBlueprintBox(blueprintGroup, 2.3, 1.35, 2.4, 0, 1.22, 0.05, 0x5c85e6);
  addBlueprintCone(blueprintGroup, 1.48, 1.9, 4, 0, 2.86, 0.05, 0x5c85e6, Math.PI / 4);
  addBlueprintCylinder(blueprintGroup, 0.32, 0.36, 0.9, 8, 0, 4.15, 0.05, 0x5c85e6);
  addBlueprintCone(blueprintGroup, 0.34, 0.95, 6, 0, 5.06, 0.05, 0x5c85e6);

  // --- STAGE 1 (0): Mossy Dry-Stone Foundation Sill & Granite Quoins ---
  addBeveledBlock(stageGroups[0], 2.76, 0.32, 2.98, graniteMid, 0, 0.28, 0.04, {
    bevel: 0.04,
    seed: 210,
  });
  for (const [cx, cz] of [
    [-1.32, -1.38],
    [1.32, -1.38],
    [-1.32, 1.46],
    [1.32, 1.46],
  ]) {
    addBeveledBlock(stageGroups[0], 0.3, 0.36, 0.3, graniteLight, cx, 0.3, cz, {
      bevel: 0.028,
      seed: 212,
    });
  }
  addBeveledBlock(stageGroups[0], 1.18, 0.16, 0.62, graniteLight, 0, 0.2, 1.72, {
    bevel: 0.025,
    seed: 214,
  });

  // --- STAGE 2 (1): Heavy Timber Sill Beams (Svill) & Front Timber Steps ---
  for (const dz of [-1.22, 1.3]) {
    addBeveledBlock(stageGroups[1], 2.74, 0.16, 0.2, pineTar, 0, 0.5, dz, {
      bevel: 0.016,
      seed: 220,
    });
  }
  for (const dx of [-1.2, 1.2]) {
    addBeveledBlock(stageGroups[1], 0.2, 0.16, 2.74, pineTar, dx, 0.5, 0.04, {
      bevel: 0.016,
      seed: 222,
    });
  }
  addCarvedStairs(stageGroups[1], {
    steps: 3,
    width: 0.94,
    totalHeight: 0.42,
    totalDepth: 0.72,
    color: oakSmoked,
    cheekColor: pineTar,
    x: 0,
    y: 0.14,
    z: 1.84,
    seed: 225,
  });

  // --- STAGE 3 (2): Nave Decking & Stepped Octagonal East Apse Stone Base ---
  addBeveledBlock(stageGroups[2], 2.34, 0.14, 2.44, oakSmoked, 0, 0.54, 0.04, {
    bevel: 0.018,
    seed: 230,
  });
  addShaded(stageGroups[2], new THREE.CylinderGeometry(0.74, 0.82, 0.44, 8), graniteMid, {
    x: 0,
    y: 0.34,
    z: -1.68,
    ry: Math.PI / 8,
    seed: 232,
  });
  addShaded(stageGroups[2], new THREE.CylinderGeometry(0.64, 0.68, 0.14, 8), pineTar, {
    x: 0,
    y: 0.62,
    z: -1.68,
    ry: Math.PI / 8,
    seed: 234,
  });

  // --- STAGE 4 (3): Ambulatory Dwarf Wainscot Wall & Corner Posts ---
  for (const [cx, cz] of [
    [-1.18, -1.2],
    [1.18, -1.2],
    [-1.18, 1.28],
    [1.18, 1.28],
  ]) {
    addBeveledBlock(stageGroups[3], 0.18, 0.82, 0.18, pineTar, cx, 0.98, cz, {
      bevel: 0.016,
      seed: 240,
    });
  }
  for (const dx of [-1.18, 1.18]) {
    addBeveledBlock(stageGroups[3], 0.14, 0.38, 2.32, pineShingle, dx, 0.76, 0.04, {
      bevel: 0.014,
      seed: 242,
    });
  }
  addBeveledBlock(stageGroups[3], 2.26, 0.38, 0.14, pineShingle, 0, 0.76, -1.2, {
    bevel: 0.014,
    seed: 244,
  });
  for (const sx of [-0.82, 0.82]) {
    addBeveledBlock(stageGroups[3], 0.62, 0.38, 0.14, pineShingle, sx, 0.76, 1.28, {
      bevel: 0.014,
      seed: 246,
    });
  }

  // --- STAGE 5 (4): Twelve Vertical Dark-Pine Stave Masts (Staver) ---
  const staveCoords: [number, number][] = [
    [-0.78, -0.82],
    [0, -0.82],
    [0.78, -0.82],
    [-0.78, 0.04],
    [0.78, 0.04],
    [-0.78, 0.88],
    [0, 0.88],
    [0.78, 0.88],
    [-0.78, -0.4],
    [0.78, -0.4],
    [-0.78, 0.46],
    [0.78, 0.46],
  ];
  staveCoords.forEach(([sx, sz], idx) => {
    addShaded(stageGroups[4], new THREE.CylinderGeometry(0.068, 0.082, 2.02, 7), pineTar, {
      x: sx,
      y: 1.62,
      z: sz,
      seed: 250 + idx,
    });
    addShaded(stageGroups[4], new THREE.CylinderGeometry(0.105, 0.105, 0.09, 7), oakSmoked, {
      x: sx,
      y: 0.66,
      z: sz,
      seed: 265 + idx,
    });
  });

  // --- STAGE 6 (5): Encircling Lower Ambulatory Dwarf Arcade (Svalgang) ---
  addArchRow(stageGroups[5], {
    x: -1.18,
    y: 0.94,
    z: 0.04,
    rotY: Math.PI / 2,
    count: 5,
    bayWidth: 0.44,
    height: 0.56,
    depth: 0.14,
    style: 'round',
    color: pineShingle,
    trimColor: oakSmoked,
    pierColor: pineTar,
    seed: 270,
  });
  addArchRow(stageGroups[5], {
    x: 1.18,
    y: 0.94,
    z: 0.04,
    rotY: -Math.PI / 2,
    count: 5,
    bayWidth: 0.44,
    height: 0.56,
    depth: 0.14,
    style: 'round',
    color: pineShingle,
    trimColor: oakSmoked,
    pierColor: pineTar,
    seed: 276,
  });
  addArchRow(stageGroups[5], {
    x: 0,
    y: 0.94,
    z: -1.2,
    rotY: Math.PI,
    count: 4,
    bayWidth: 0.52,
    height: 0.56,
    depth: 0.14,
    style: 'round',
    color: pineShingle,
    trimColor: oakSmoked,
    pierColor: pineTar,
    seed: 282,
  });

  // --- STAGE 7 (6): Inner Nave Vertical Stave Wall Planks & St. Andrew's Braces ---
  addBeveledBlock(stageGroups[6], 1.54, 1.92, 1.68, pineShingle, 0, 1.58, 0.04, {
    bevel: 0.025,
    seed: 290,
  });
  // Horizontal structural cross-braces & carved exterior vertical plank battens
  for (const by of [1.56, 2.48]) {
    addBeveledBlock(stageGroups[6], 1.64, 0.1, 1.78, pineTar, 0, by, 0.04, {
      bevel: 0.012,
      seed: 292,
    });
  }
  for (const sx of [-0.8, 0.8]) {
    for (const sz of [-0.4, 0.48]) {
      addBeveledBlock(stageGroups[6], 0.05, 0.58, 0.06, oakSmoked, sx, 2.02, sz, {
        bevel: 0.006,
        rx: 0.68,
        seed: 296,
      });
      addBeveledBlock(stageGroups[6], 0.05, 0.58, 0.06, oakSmoked, sx, 2.02, sz, {
        bevel: 0.006,
        rx: -0.68,
        seed: 298,
      });
    }
  }

  // --- STAGE 8 (7): Carved Round-Arch West Portal & Forged-Iron Plank Door ---
  addArchFacade(stageGroups[7], {
    x: 0,
    y: 0.58,
    z: 1.3,
    rotY: 0,
    width: 1.16,
    height: 1.08,
    depth: 0.24,
    archWidth: 0.64,
    archHeight: 0.82,
    style: 'round',
    color: pineTar,
    archivoltColor: dragonOchre,
    keystoneColor: oakSmoked,
    seed: 305,
  });
  // Recessed plank door + forged iron strap hinges
  addBeveledBlock(stageGroups[7], 0.62, 0.82, 0.08, 0x261a15, 0, 0.99, 1.24, {
    bevel: 0.008,
    seed: 308,
  });
  for (const hy of [0.84, 1.12]) {
    addMesh(stageGroups[7], new THREE.BoxGeometry(0.46, 0.045, 0.04), ironMat, 0, hy, 1.29);
  }
  // Small gabled entrance porch canopy framing the west portal
  addStaveRoof(stageGroups[7], {
    x: 0,
    y: 1.56,
    z: 1.44,
    width: 1.18,
    depth: 0.64,
    height: 0.64,
    roofColor: pineShingle,
    timberColor: pineTar,
    accentColor: dragonOchre,
    tiers: 1,
    hasDragons: false,
    seed: 312,
  });

  // --- STAGE 9 (8): Encircling Sloped Ambulatory Pent-Roof Apron ---
  for (const [sideX, rz] of [
    [-1.02, 0.62],
    [1.02, -0.62],
  ]) {
    addBeveledBlock(stageGroups[8], 0.62, 0.08, 2.74, pineShingle, sideX, 1.56, 0.04, {
      bevel: 0.012,
      rz,
      seed: 320,
    });
  }
  for (const [sideZ, rx] of [
    [-1.04, -0.62],
    [1.12, 0.62],
  ]) {
    addBeveledBlock(stageGroups[8], 2.68, 0.08, 0.58, pineShingle, 0, 1.56, sideZ, {
      bevel: 0.012,
      rx,
      seed: 324,
    });
  }
  addBeveledBlock(stageGroups[8], 1.72, 0.1, 1.84, pineTar, 0, 1.76, 0.04, {
    bevel: 0.014,
    seed: 328,
  });

  // --- STAGE 10 (9): Stepped East Apse Drum, Chancel & Circular Ocular Ports ---
  addShaded(stageGroups[9], new THREE.CylinderGeometry(0.58, 0.62, 1.02, 8), pineShingle, {
    x: 0,
    y: 1.18,
    z: -1.68,
    ry: Math.PI / 8,
    seed: 332,
  });
  addBeveledBlock(stageGroups[9], 1.18, 1.24, 0.72, pineShingle, 0, 1.28, -1.12, {
    bevel: 0.018,
    seed: 334,
  });
  // Circular ocular light port frames high on nave walls
  const oculusFrames: [number, number, number, number][] = [
    [-0.79, 2.24, -0.34, Math.PI / 2],
    [-0.79, 2.24, 0.42, Math.PI / 2],
    [0.79, 2.24, -0.34, -Math.PI / 2],
    [0.79, 2.24, 0.42, -Math.PI / 2],
    [0, 2.26, 0.9, 0],
  ];
  oculusFrames.forEach(([ox, oy, oz, rotY], i) => {
    const ring = addShaded(stageGroups[9], new THREE.TorusGeometry(0.11, 0.026, 5, 10), oakSmoked, {
      x: ox,
      y: oy,
      z: oz,
      ry: rotY,
      seed: 340 + i,
    });
    void ring;
  });

  // --- STAGE 11 (10): Conical Shingled East Apse Roof & Chancel Gable ---
  const apseRoofGeo = loftProfile(
    [
      { y: 0, rx: 0.72, rz: 0.72 },
      { y: 0.34, rx: 0.5, rz: 0.5 },
      { y: 0.72, rx: 0.22, rz: 0.22 },
      { y: 0.96, rx: 0.04, rz: 0.04 },
    ],
    8,
    { angleOffset: Math.PI / 8 },
  );
  addShaded(stageGroups[10], apseRoofGeo, pineTar, {
    x: 0,
    y: 1.66,
    z: -1.68,
    seed: 348,
  });
  addShaded(stageGroups[10], new THREE.CylinderGeometry(0.16, 0.18, 0.26, 8), oakSmoked, {
    x: 0,
    y: 2.66,
    z: -1.68,
    seed: 350,
  });
  addShaded(stageGroups[10], new THREE.ConeGeometry(0.22, 0.38, 8), pineTar, {
    x: 0,
    y: 2.94,
    z: -1.68,
    seed: 351,
  });
  addStaveRoof(stageGroups[10], {
    x: 0,
    y: 1.84,
    z: -1.16,
    width: 1.24,
    depth: 0.78,
    height: 0.76,
    roofColor: pineShingle,
    timberColor: pineTar,
    accentColor: dragonOchre,
    tiers: 1,
    hasDragons: false,
    seed: 354,
  });

  // --- STAGE 12 (11): Upper Clerestory Framing & Wall-Plate Cornice ---
  addBeveledBlock(stageGroups[11], 1.32, 0.62, 1.44, pineTar, 0, 2.74, 0.04, {
    bevel: 0.018,
    seed: 360,
  });
  addBeveledBlock(stageGroups[11], 1.72, 0.14, 1.86, oakSmoked, 0, 2.52, 0.04, {
    bevel: 0.015,
    seed: 362,
  });

  // --- STAGE 13 (12): Lower Steep A-Frame Shingle Nave Roof ---
  addStaveRoof(stageGroups[12], {
    x: 0,
    y: 1.84,
    z: 0.04,
    width: 1.94,
    depth: 1.92,
    height: 1.56,
    roofColor: pineShingle,
    timberColor: pineTar,
    accentColor: dragonOchre,
    tiers: 1,
    hasDragons: false,
    seed: 368,
  });

  // --- STAGE 14 (13): Nested Upper Clerestory Steep A-Frame Shingle Roof ---
  addStaveRoof(stageGroups[13], {
    x: 0,
    y: 2.86,
    z: 0.04,
    width: 1.36,
    depth: 1.52,
    height: 1.38,
    roofColor: 0x3f2a21,
    timberColor: pineTar,
    accentColor: dragonOchre,
    tiers: 1,
    hasDragons: false,
    seed: 376,
  });

  // --- STAGE 15 (14): Tiered Central Ridge Bell-Turret (Takrytter) & Spire ---
  addBeveledBlock(stageGroups[14], 0.56, 0.42, 0.56, pineTar, 0, 3.86, 0.04, {
    bevel: 0.016,
    seed: 382,
  });
  // Pierced belfry louver gallery
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addShaded(stageGroups[14], new THREE.CylinderGeometry(0.032, 0.036, 0.56, 5), oakSmoked, {
      x: Math.cos(a) * 0.24,
      y: 4.32,
      z: 0.04 + Math.sin(a) * 0.24,
      seed: 386 + i,
    });
  }
  // Suspended bronze chapel bell inside turret
  const turretBell = new THREE.Group();
  turretBell.position.set(0, 4.54, 0.04);
  addMesh(turretBell, new THREE.ConeGeometry(0.11, 0.18, 7), bronzeMat, 0, -0.14, 0);
  addMesh(turretBell, new THREE.OctahedronGeometry(0.032, 0), ironMat, 0, -0.24, 0);
  stageGroups[14].add(turretBell);

  // Flared octagonal turret canopy + tall slender timber spire
  addShaded(stageGroups[14], new THREE.ConeGeometry(0.42, 0.46, 8), pineShingle, {
    x: 0,
    y: 4.76,
    z: 0.04,
    seed: 394,
  });
  addShaded(stageGroups[14], new THREE.ConeGeometry(0.24, 0.88, 6), pineTar, {
    x: 0,
    y: 5.34,
    z: 0.04,
    seed: 396,
  });

  // --- STAGE 16 (15): Twin Carved Viking Dragon-Head Finials & Iron Spire Cross ---
  const addDragonFinial = (
    parent: THREE.Object3D,
    y: number,
    z: number,
    dir: number,
    scale: number,
    seed: number,
  ) => {
    const dg = new THREE.Group();
    dg.position.set(0, y, z);
    const neckGeo = loftProfile(
      [
        { y: 0, rx: 0.052 * scale, rz: 0.062 * scale },
        { y: 0.16 * scale, rx: 0.042 * scale, rz: 0.052 * scale, oz: dir * 0.11 * scale },
        { y: 0.34 * scale, rx: 0.034 * scale, rz: 0.044 * scale, oz: dir * 0.2 * scale },
      ],
      5,
    );
    addShaded(dg, neckGeo, pineTar, { seed: seed + 1 });
    addBeveledBlock(
      dg,
      0.064 * scale,
      0.064 * scale,
      0.2 * scale,
      dragonOchre,
      0,
      0.36 * scale,
      dir * 0.28 * scale,
      { bevel: 0.008, rx: dir * -0.24, seed: seed + 3 },
    );
    addShaded(dg, new THREE.ConeGeometry(0.028 * scale, 0.16 * scale, 4), dragonOchre, {
      y: 0.44 * scale,
      z: dir * 0.16 * scale,
      rx: dir * -0.52,
      seed: seed + 5,
    });
    // Curling dragon tongue & mane ridge
    addShaded(dg, new THREE.ConeGeometry(0.018 * scale, 0.12 * scale, 4), 0xc96c38, {
      y: 0.34 * scale,
      z: dir * 0.38 * scale,
      rx: dir * 1.35,
      seed: seed + 7,
    });
    parent.add(dg);
  };
  // Grand twin dragon heads on upper clerestory gable peaks
  addDragonFinial(stageGroups[15], 3.84, 0.88, 1, 1.18, 400);
  addDragonFinial(stageGroups[15], 3.84, -0.8, -1, 1.18, 410);
  // Secondary dragon heads on lower nave gable peaks
  addDragonFinial(stageGroups[15], 2.96, 1.08, 1, 0.86, 420);
  addDragonFinial(stageGroups[15], 2.96, -1.0, -1, 0.86, 430);
  // Forged-iron orb & Norse ring-cross crowning the bell-turret spire
  addMesh(stageGroups[15], new THREE.OctahedronGeometry(0.068, 0), ironMat, 0, 5.76, 0.04);
  addMesh(stageGroups[15], new THREE.BoxGeometry(0.036, 0.36, 0.036), ironMat, 0, 5.96, 0.04);
  addMesh(stageGroups[15], new THREE.BoxGeometry(0.24, 0.036, 0.036), ironMat, 0, 6.02, 0.04);
  addMesh(stageGroups[15], new THREE.TorusGeometry(0.085, 0.014, 5, 10), ironMat, 0, 6.02, 0.04);

  // =========================================================================
  // EMBELLISHMENT [0]: Landscape — Nordic Spruce Pines, Rune Stone & Boulders
  // =========================================================================
  addSculptedPine(embellishmentGroups[0], -2.28, 0.12, -1.18, 1.05, 0x255c42, 440);
  addSculptedPine(embellishmentGroups[0], -2.02, 0.12, 1.36, 0.82, 0x2d6b4c, 450);
  addSculptedPine(embellishmentGroups[0], 2.26, 0.12, -1.32, 0.96, 0x21543c, 460);
  addSculptedPine(embellishmentGroups[0], 2.38, 0.12, 0.86, 0.74, 0x2e6e4f, 470);

  // Standing granite Nordic rune stone with ochre carved rune band
  const runeStoneGeo = loftProfile(
    [
      { y: 0, rx: 0.24, rz: 0.12 },
      { y: 0.45, rx: 0.22, rz: 0.1 },
      { y: 0.88, rx: 0.16, rz: 0.08 },
      { y: 1.06, rx: 0.05, rz: 0.04 },
    ],
    6,
  );
  addShaded(embellishmentGroups[0], runeStoneGeo, graniteLight, {
    x: 1.88,
    y: 0.12,
    z: 1.72,
    ry: -0.45,
    seed: 480,
  });
  addBeveledBlock(embellishmentGroups[0], 0.16, 0.44, 0.04, dragonOchre, 1.85, 0.54, 1.78, {
    bevel: 0.006,
    ry: -0.45,
    seed: 482,
  });

  // Mossy glacier boulders
  for (const [bx, bz, br, bSeed] of [
    [-1.68, 2.02, 0.24, 485],
    [1.64, -2.1, 0.28, 488],
    [-2.42, 0.26, 0.22, 491],
  ]) {
    const bGeo = displaceWatertight(new THREE.DodecahedronGeometry(br, 0), {
      ampX: br * 0.25,
      ampY: br * 0.2,
      ampZ: br * 0.25,
      seed: bSeed,
    });
    const bm = addShaded(embellishmentGroups[0], bGeo, graniteMid, {
      x: bx,
      y: 0.14 + br * 0.35,
      z: bz,
      seed: bSeed + 1,
    });
    bm.scale.y = 0.72;
  }

  // =========================================================================
  // EMBELLISHMENT [1]: Atmospheric Light — Candlelight Ocular Ports & Porch Lantern
  // =========================================================================
  const candleMat = emissiveGlow(0xffba52, 1.38);
  oculusFrames.forEach(([ox, oy, oz, rotY]) => {
    const disc = addMesh(
      embellishmentGroups[1],
      new THREE.CylinderGeometry(0.092, 0.092, 0.025, 8),
      candleMat,
      ox,
      oy,
      oz,
      false,
      false,
    );
    disc.rotation.z = Math.PI / 2;
    if (rotY === 0) {
      disc.rotation.set(Math.PI / 2, 0, 0);
    }
  });

  const porchLantern = addGlowingLantern(embellishmentGroups[1], {
    x: 0,
    y: 1.56,
    z: 1.58,
    scale: 0.72,
    style: 'brass',
    color: 0xffbf58,
    frameColor: ironDark,
    cordLength: 0.16,
    seed: 500,
  });

  const doorGlow = createVolumetricBeam({
    topRadius: 0.18,
    bottomRadius: 0.72,
    height: 1.32,
    radialSegs: 10,
    color: 0xffba54,
    opacity: 0.18,
  });
  const doorRay = addMesh(
    embellishmentGroups[1],
    doorGlow.geometry,
    doorGlow.material,
    0,
    0.88,
    1.62,
    false,
    false,
  );
  doorRay.rotation.x = 0.45;

  // =========================================================================
  // EMBELLISHMENT [2]: Living Motion — Drifting Alpine Snowflakes
  // =========================================================================
  const snow = addDriftingParticles(embellishmentGroups[2], {
    count: 28,
    kind: 'snowflake',
    colors: [0xf4faff, 0xd8eeff, 0xffffff],
    spread: 3.4,
    minY: 0.5,
    maxY: 5.2,
    size: 0.056,
    seed: 520,
  });

  // =========================================================================
  // EMBELLISHMENT [3]: Radiant Crown — Shimmering Emerald-Violet Northern Aurora
  // =========================================================================
  const auroraMain = addAuroraRibbon(embellishmentGroups[3], {
    x: 0,
    y: 4.55,
    z: -0.25,
    radius: 3.25,
    arcAngle: Math.PI * 1.15,
    startAngle: -Math.PI * 1.05,
    height: 1.38,
    segments: 26,
    bottomColor: 0x3ef0a8,
    topColor: 0x9b5cff,
    opacity: 0.44,
    waveAmp: 0.28,
    seed: 540,
  });
  const auroraUpper = addAuroraRibbon(embellishmentGroups[3], {
    x: 0,
    y: 5.25,
    z: -0.35,
    radius: 2.85,
    arcAngle: Math.PI * 0.92,
    startAngle: -Math.PI * 0.92,
    height: 1.05,
    segments: 22,
    bottomColor: 0x52f2c8,
    topColor: 0xb66eff,
    opacity: 0.34,
    waveAmp: 0.24,
    seed: 560,
  });
  const polarStars = addGoldenMotes(embellishmentGroups[3], 14, 0xb8ffe8, 3.1, 2.2, 5.6);

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      turretBell.rotation.z = Math.sin(elapsed * 2.1) * 0.14;
      porchLantern.rotation.z = Math.sin(elapsed * 1.9 + 0.4) * 0.09;
      porchLantern.rotation.x = Math.cos(elapsed * 1.5) * 0.05;

      (doorRay.material as THREE.MeshBasicMaterial).opacity = 0.15 + Math.sin(elapsed * 2.2) * 0.04;

      snow.particles.forEach((p) => {
        const span = 4.7;
        const fall = (((p.baseY - 0.5 - elapsed * p.speed * 0.42) % span) + span) % span;
        p.mesh.position.x = p.baseX + Math.sin(elapsed * 0.9 + p.phase) * 0.28;
        p.mesh.position.y = 0.5 + fall;
        p.mesh.position.z = p.baseZ + Math.cos(elapsed * 0.8 + p.phase) * 0.24;
        p.mesh.rotation.y = elapsed * p.spinSpeed;
      });

      auroraMain.rotation.y = Math.sin(elapsed * 0.28) * 0.14;
      auroraMain.position.y = 4.55 + Math.sin(elapsed * 0.72) * 0.12;
      (auroraMain.material as THREE.MeshBasicMaterial).opacity =
        0.38 + Math.sin(elapsed * 1.4) * 0.1;

      auroraUpper.rotation.y = Math.cos(elapsed * 0.24) * 0.16;
      auroraUpper.position.y = 5.25 + Math.cos(elapsed * 0.65) * 0.1;
      (auroraUpper.material as THREE.MeshBasicMaterial).opacity =
        0.28 + Math.cos(elapsed * 1.65) * 0.08;

      polarStars.forEach((m) => {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(elapsed * d.speed + d.phase) * 0.2;
        m.rotation.y = elapsed * 1.2 + d.phase;
      });

      if (embellishmentTier >= 2) {
        hearthLight.intensity = 1.25 + Math.sin(elapsed * 3.1) * 0.18;
      } else if (structuralStage >= 14) {
        hearthLight.intensity = 0.45 + Math.sin(elapsed * 2.1) * 0.05;
      } else if (structuralStage >= 8) {
        hearthLight.intensity = 0.24 + Math.sin(elapsed * 1.9) * 0.04;
      } else {
        hearthLight.intensity = 0;
      }
    },
  };
}
