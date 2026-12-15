import * as THREE from 'three';
import {
  addArchFacade,
  addArchRow,
  addBalustrade,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addCarvedStairs,
  addCirclingBirds,
  addDriftingParticles,
  addFlutedColumn,
  addGlowingLantern,
  addGoldenMotes,
  addMesh,
  addOliveTree,
  addSculptedCloud,
  addSculptedCypress,
  addShaded,
  addTiledPyramidRoof,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * Day 27 — Cypress Hill Campanile (Italian Renaissance Striated Marble Bell Tower & Octagonal Baptistery)
 */
export function buildDay27TuscanCampanile(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xf8f1e4,
      goldenBg: 0xf7d8ae,
      twilightBg: 0x222038,
      darkBg: 0x161526,
      sunColor: 0xffefc8,
      hemiSky: 0xfff5e4,
      hemiGround: 0xa67452,
    },
    {
      color: 0xffc66b,
      intensity: 0,
      distance: 7.5,
      decay: 1.5,
      x: -0.78,
      y: 4.5,
      z: -0.32,
    },
  );

  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  const marbleCream = 0xf5efe3;
  const marbleWarm = 0xe4dac6;
  const marbleGreen = 0x2d5944;
  const marbleGreenDark = 0x214434;
  const terracotta = 0xc95f3c;
  const terracottaDark = 0x9e4326;
  const travertine = 0xd7c7ad;
  const bronze = 0xc8953c;

  // Sunlit rolling Tuscan clay & olive-meadow hillside island
  buildSculptedIsland(islandGroup, {
    topColor: 0x9aa86c,
    rimColor: 0xc98a5b,
    rockColor: 0xa86c48,
    deepRockColor: 0x825136,
    radius: 3.4,
    depth: 1.85,
    sides: 11,
    cragginess: 0.22,
    seed: 2701,
  });

  // Subtle sculpted hillside knoll lifting the northwest piazza side
  addShaded(islandGroup, new THREE.CylinderGeometry(2.55, 2.95, 0.14, 10), 0x8e9d62, {
    x: -0.15,
    y: 0.16,
    z: -0.15,
    seed: 2704,
  });

  const towerX = -0.82;
  const towerZ = -0.35;
  const bapX = 1.06;
  const bapZ = 0.46;

  // Blueprint wireframe matching the tall square campanile + asymmetric octagonal baptistery
  addBlueprintBox(blueprintGroup, 1.32, 4.7, 1.32, towerX, 2.7, towerZ, 0x3b7a5e);
  addBlueprintCone(blueprintGroup, 1.04, 1.05, 4, towerX, 5.58, towerZ, 0x3b7a5e, Math.PI / 4);
  addBlueprintCylinder(blueprintGroup, 0.96, 0.98, 1.48, 8, bapX, 1.12, bapZ, 0xc95f3c);
  addBlueprintCone(blueprintGroup, 1.04, 0.78, 8, bapX, 2.25, bapZ, 0xc95f3c, Math.PI / 8);

  const bronzeMat = matte(bronze, 0.34, 0.65);

  /** Helper to build alternating cream & forest-green Tuscan marble horizontal courses on a square tower story */
  const addStripedTowerStory = (
    parent: THREE.Object3D,
    baseY: number,
    storyH: number,
    w: number,
    stripes: number,
    seedBase: number,
  ) => {
    const bandH = storyH / stripes;
    for (let i = 0; i < stripes; i++) {
      const col = i % 2 === 0 ? marbleCream : marbleGreen;
      const bw = i % 2 === 1 ? w + 0.015 : w;
      addBeveledBlock(parent, bw, bandH, bw, col, towerX, baseY + bandH * (i + 0.5), towerZ, {
        bevel: 0.01,
        seed: seedBase + i,
      });
    }
  };

  // =========================================================================
  // STAGES 0..3 — MARBLE PIAZZA, BALUSTRADE & OCTAGONAL BAPTISTERY LOWER DRUM
  // =========================================================================

  // Stage 0: Stepped travertine & cream-marble piazza terrace + front carved steps
  addBeveledBlock(stageGroups[0], 3.92, 0.16, 3.04, travertine, 0.08, 0.22, 0.08, {
    bevel: 0.02,
    seed: 2710,
  });
  addBeveledBlock(stageGroups[0], 3.68, 0.1, 2.8, marbleCream, 0.08, 0.34, 0.08, {
    bevel: 0.014,
    seed: 2711,
  });
  // Green marble geometric piazza inlay border
  addBeveledBlock(stageGroups[0], 3.44, 0.025, 2.56, marbleGreen, 0.08, 0.39, 0.08, {
    bevel: 0.004,
    seed: 2712,
  });
  addBeveledBlock(stageGroups[0], 3.24, 0.03, 2.36, marbleCream, 0.08, 0.396, 0.08, {
    bevel: 0.004,
    seed: 2713,
  });
  addCarvedStairs(stageGroups[0], {
    steps: 4,
    width: 1.05,
    totalHeight: 0.28,
    totalDepth: 0.62,
    color: marbleCream,
    cheekColor: travertine,
    x: -0.15,
    y: 0.12,
    z: 1.84,
    seed: 2714,
  });

  // Stage 1: Piazza hilltop stone balustrades + stepped plinths for campanile & baptistery
  addBalustrade(stageGroups[1], {
    length: 1.38,
    height: 0.24,
    color: marbleCream,
    trimColor: travertine,
    x: -1.16,
    y: 0.38,
    z: 1.42,
    seed: 2718,
  });
  addBalustrade(stageGroups[1], {
    length: 1.18,
    height: 0.24,
    color: marbleCream,
    trimColor: travertine,
    x: -1.8,
    y: 0.38,
    z: 0.82,
    rotY: Math.PI / 2,
    seed: 2720,
  });
  // Campanile stepped square marble plinth
  addBeveledBlock(stageGroups[1], 1.56, 0.18, 1.56, travertine, towerX, 0.48, towerZ, {
    bevel: 0.018,
    seed: 2722,
  });
  addBeveledBlock(stageGroups[1], 1.44, 0.12, 1.44, marbleGreen, towerX, 0.62, towerZ, {
    bevel: 0.014,
    seed: 2723,
  });
  // Baptistery stepped octagonal base plinth
  addShaded(stageGroups[1], new THREE.CylinderGeometry(1.04, 1.1, 0.18, 8), travertine, {
    x: bapX,
    y: 0.48,
    z: bapZ,
    ry: Math.PI / 8,
    seed: 2724,
  });

  // Stage 2: Octagonal baptistery lower horizontally-striped cream-and-green marble drum
  const bapBands = [
    { h: 0.18, col: marbleCream, r: 0.96 },
    { h: 0.14, col: marbleGreen, r: 0.97 },
    { h: 0.18, col: marbleCream, r: 0.96 },
    { h: 0.14, col: marbleGreen, r: 0.97 },
    { h: 0.18, col: marbleCream, r: 0.96 },
  ];
  let bapY = 0.56;
  bapBands.forEach((b, i) => {
    addShaded(stageGroups[2], new THREE.CylinderGeometry(b.r, b.r, b.h, 8), b.col, {
      x: bapX,
      y: bapY + b.h * 0.5,
      z: bapZ,
      ry: Math.PI / 8,
      seed: 2730 + i,
    });
    bapY += b.h;
  });
  // 8 corner forest-green marble octagonal pilasters
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    addBeveledBlock(
      stageGroups[2],
      0.11,
      0.86,
      0.11,
      marbleGreenDark,
      bapX + Math.sin(a) * 0.96,
      0.99,
      bapZ + Math.cos(a) * 0.96,
      { bevel: 0.01, ry: a, seed: 2736 + i },
    );
  }

  // Stage 3: Baptistery blind arcade gallery, gilded bronze portal doors & cornice
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const fx = bapX + Math.sin(a) * 0.88;
    const fz = bapZ + Math.cos(a) * 0.88;
    if (i === 0) {
      // Front gilded bronze "Gates of Paradise" portal framed in marble
      addBeveledBlock(stageGroups[3], 0.42, 0.68, 0.12, marbleWarm, fx, 0.92, fz, {
        bevel: 0.012,
        ry: a,
        seed: 2745,
      });
      addBeveledBlock(stageGroups[3], 0.3, 0.58, 0.14, bronze, fx, 0.88, fz, {
        bevel: 0.008,
        ry: a,
        roughness: 0.36,
        metalness: 0.62,
        seed: 2746,
      });
    } else {
      // Recessed blind marble arch molding on remaining 7 octagonal faces
      addArchFacade(stageGroups[3], {
        x: fx,
        y: 0.62,
        z: fz,
        rotY: a,
        width: 0.62,
        height: 0.72,
        depth: 0.1,
        archWidth: 0.34,
        archHeight: 0.54,
        style: 'round',
        color: marbleCream,
        archivoltColor: marbleGreen,
        seed: 2748 + i,
      });
    }
  }
  addShaded(stageGroups[3], new THREE.CylinderGeometry(1.02, 0.99, 0.1, 8), travertine, {
    x: bapX,
    y: 1.42,
    z: bapZ,
    ry: Math.PI / 8,
    seed: 2758,
  });

  // =========================================================================
  // STAGES 4..7 — CAMPANILE STRIATED MARBLE SHAFT (1-LIGHT -> 2-LIGHT WINDOWS)
  // =========================================================================

  // Stage 4: Campanile ground story (y = 0.68..1.66) — striped marble + arched portal
  addStripedTowerStory(stageGroups[4], 0.68, 0.98, 1.32, 6, 2760);
  addArchFacade(stageGroups[4], {
    x: towerX,
    y: 0.68,
    z: towerZ + 0.66,
    width: 0.74,
    height: 0.84,
    depth: 0.14,
    archWidth: 0.42,
    archHeight: 0.66,
    style: 'round',
    color: marbleWarm,
    archivoltColor: marbleGreen,
    keystoneColor: terracotta,
    seed: 2768,
  });
  addBeveledBlock(stageGroups[4], 0.4, 0.62, 0.08, 0x4b3426, towerX, 1.0, towerZ + 0.64, {
    bevel: 0.008,
    seed: 2769,
  });
  // Story stringcourse cornice
  addBeveledBlock(stageGroups[4], 1.44, 0.09, 1.44, travertine, towerX, 1.7, towerZ, {
    bevel: 0.014,
    seed: 2770,
  });

  // Stage 5: Campanile 2nd story (y = 1.74..2.62) — striped marble + 1-LIGHT arched lancet windows (monofora)
  addStripedTowerStory(stageGroups[5], 1.74, 0.88, 1.26, 6, 2772);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const wx = towerX + Math.sin(a) * 0.64;
    const wz = towerZ + Math.cos(a) * 0.64;
    addArchFacade(stageGroups[5], {
      x: wx,
      y: 1.88,
      z: wz,
      rotY: a,
      width: 0.46,
      height: 0.64,
      depth: 0.1,
      archWidth: 0.22,
      archHeight: 0.48,
      style: 'round',
      color: marbleCream,
      archivoltColor: marbleGreenDark,
      seed: 2780 + i * 2,
    });
    // Dark recessed interior backing behind the 1-light opening
    addBeveledBlock(
      stageGroups[5],
      0.2,
      0.44,
      0.04,
      0x272a30,
      towerX + Math.sin(a) * 0.61,
      2.12,
      towerZ + Math.cos(a) * 0.61,
      { bevel: 0.004, ry: a, seed: 2788 + i },
    );
  }
  addBeveledBlock(stageGroups[5], 1.38, 0.09, 1.38, travertine, towerX, 2.66, towerZ, {
    bevel: 0.014,
    seed: 2794,
  });

  // Stage 6: Campanile 3rd story (y = 2.70..3.54) — striped marble + 2-LIGHT arched windows (bifora)
  addStripedTowerStory(stageGroups[6], 2.7, 0.84, 1.22, 6, 2800);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const wx = towerX + Math.sin(a) * 0.62;
    const wz = towerZ + Math.cos(a) * 0.62;
    addArchRow(stageGroups[6], {
      x: wx,
      y: 2.84,
      z: wz,
      rotY: a,
      count: 2,
      bayWidth: 0.36,
      height: 0.62,
      depth: 0.1,
      archWidth: 0.22,
      archHeight: 0.48,
      style: 'round',
      color: marbleCream,
      trimColor: marbleWarm,
      pierColor: marbleGreen,
      includeCornice: false,
      seed: 2810 + i * 3,
    });
    addBeveledBlock(
      stageGroups[6],
      0.62,
      0.46,
      0.04,
      0x272a30,
      towerX + Math.sin(a) * 0.59,
      3.08,
      towerZ + Math.cos(a) * 0.59,
      { bevel: 0.004, ry: a, seed: 2824 + i },
    );
  }
  addBeveledBlock(stageGroups[6], 1.34, 0.09, 1.34, travertine, towerX, 3.58, towerZ, {
    bevel: 0.014,
    seed: 2830,
  });

  // Stage 7: Campanile 4th transitional story (y = 3.62..4.18) — striped marble + clock medallion
  addStripedTowerStory(stageGroups[7], 3.62, 0.56, 1.18, 4, 2832);
  // Sculpted marble & bronze civic clock medallion on front face
  addShaded(stageGroups[7], new THREE.CylinderGeometry(0.24, 0.24, 0.07, 12), marbleCream, {
    x: towerX,
    y: 3.9,
    z: towerZ + 0.6,
    rx: Math.PI / 2,
    seed: 2838,
  });
  addMesh(
    stageGroups[7],
    new THREE.TorusGeometry(0.24, 0.022, 5, 14),
    bronzeMat,
    towerX,
    3.9,
    towerZ + 0.62,
  );
  addMesh(
    stageGroups[7],
    new THREE.BoxGeometry(0.025, 0.16, 0.02),
    bronzeMat,
    towerX,
    3.96,
    towerZ + 0.64,
  );
  addMesh(
    stageGroups[7],
    new THREE.BoxGeometry(0.12, 0.025, 0.02),
    bronzeMat,
    towerX + 0.05,
    3.9,
    towerZ + 0.64,
  );
  // Belfry sill cornice
  addBeveledBlock(stageGroups[7], 1.32, 0.09, 1.32, travertine, towerX, 4.22, towerZ, {
    bevel: 0.014,
    seed: 2840,
  });

  // =========================================================================
  // STAGES 8..11 — 3-LIGHT OPEN BELFRY, CORBELLED CORNICE & BAPTISTERY ATTIC
  // =========================================================================

  // Stage 8: Open 3-LIGHT arched belfry chamber (trifora) on all 4 sides! (y = 4.26..5.10)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    addArchRow(stageGroups[8], {
      x: towerX + Math.sin(a) * 0.54,
      y: 4.26,
      z: towerZ + Math.cos(a) * 0.54,
      rotY: a,
      count: 3,
      bayWidth: 0.36,
      height: 0.84,
      depth: 0.14,
      archWidth: 0.24,
      archHeight: 0.66,
      style: 'round',
      color: marbleCream,
      trimColor: marbleWarm,
      pierColor: marbleGreen,
      includeCornice: false,
      seed: 2845 + i * 4,
    });
  }
  // Corner belfry marble piers (striped green/cream)
  for (const [cx, cz] of [
    [-0.54, -0.54],
    [0.54, -0.54],
    [-0.54, 0.54],
    [0.54, 0.54],
  ]) {
    addBeveledBlock(stageGroups[8], 0.2, 0.86, 0.2, marbleGreen, towerX + cx, 4.69, towerZ + cz, {
      bevel: 0.014,
      seed: 2862,
    });
  }

  // Stage 9: Corbelled Tuscan cornice & overhanging belfry parapet (beccatelli brackets)
  for (let side = 0; side < 4; side++) {
    const cg = new THREE.Group();
    cg.position.set(towerX, 5.06, towerZ);
    cg.rotation.y = (side * Math.PI) / 2;
    for (let k = -2; k <= 2; k++) {
      addBeveledBlock(cg, 0.1, 0.16, 0.16, travertine, k * 0.24, 0, 0.63, {
        bevel: 0.01,
        seed: 2866 + side * 5 + k,
      });
    }
    stageGroups[9].add(cg);
  }
  addBeveledBlock(stageGroups[9], 1.48, 0.13, 1.48, marbleCream, towerX, 5.18, towerZ, {
    bevel: 0.018,
    seed: 2890,
  });
  addBeveledBlock(stageGroups[9], 1.42, 0.08, 1.42, marbleGreen, towerX, 5.28, towerZ, {
    bevel: 0.012,
    seed: 2891,
  });

  // Stage 10: Baptistery upper striped attic clerestory drum & molded cornice
  addShaded(stageGroups[10], new THREE.CylinderGeometry(0.92, 0.94, 0.16, 8), marbleCream, {
    x: bapX,
    y: 1.54,
    z: bapZ,
    ry: Math.PI / 8,
    seed: 2895,
  });
  addShaded(stageGroups[10], new THREE.CylinderGeometry(0.93, 0.93, 0.12, 8), marbleGreen, {
    x: bapX,
    y: 1.68,
    z: bapZ,
    ry: Math.PI / 8,
    seed: 2896,
  });
  addShaded(stageGroups[10], new THREE.CylinderGeometry(0.92, 0.92, 0.16, 8), marbleCream, {
    x: bapX,
    y: 1.82,
    z: bapZ,
    ry: Math.PI / 8,
    seed: 2897,
  });
  addShaded(stageGroups[10], new THREE.CylinderGeometry(1.04, 0.96, 0.12, 8), travertine, {
    x: bapX,
    y: 1.94,
    z: bapZ,
    ry: Math.PI / 8,
    seed: 2898,
  });

  // Stage 11: Campanile belfry interior timber bell-frame cradle & arched stone vault soffit
  addBeveledBlock(stageGroups[11], 0.96, 0.1, 0.14, 0x5c3e2a, towerX, 4.98, towerZ, {
    bevel: 0.01,
    seed: 2902,
  });
  addBeveledBlock(stageGroups[11], 0.14, 0.1, 0.96, 0x5c3e2a, towerX, 4.98, towerZ, {
    bevel: 0.01,
    seed: 2903,
  });
  addBeveledBlock(stageGroups[11], 1.12, 0.08, 1.12, marbleWarm, towerX, 4.3, towerZ, {
    bevel: 0.01,
    seed: 2904,
  });

  // =========================================================================
  // STAGES 12..15 — BAPTISTERY TENT ROOF & LANTERN, CAMPANILE PYRAMID CAP & FINIAL
  // =========================================================================

  // Stage 12: Baptistery octagonal terracotta tent roof with raised marble hip ribs
  const bapRoofGeo = loftProfile(
    [
      { y: 0, rx: 1.08, rz: 1.08 },
      { y: 0.28, rx: 0.78, rz: 0.78 },
      { y: 0.58, rx: 0.42, rz: 0.42 },
      { y: 0.72, rx: 0.24, rz: 0.24 },
    ],
    8,
    { angleOffset: Math.PI / 8 },
  );
  addShaded(stageGroups[12], bapRoofGeo, terracotta, {
    x: bapX,
    y: 1.98,
    z: bapZ,
    jitter: 0.036,
    aoBottom: 0.12,
    seed: 2910,
  });
  // 8 crisp marble hip ribs running down the octagonal roof slopes
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const ribG = new THREE.Group();
    ribG.position.set(bapX, 2.0, bapZ);
    ribG.rotation.y = a;
    addBeveledBlock(ribG, 0.055, 0.055, 1.04, marbleCream, 0, 0.36, 0.62, {
      bevel: 0.008,
      rx: 0.74,
      seed: 2912 + i,
    });
    stageGroups[12].add(ribG);
  }

  // Stage 13: Baptistery crowning octagonal marble & bronze lantern cupola
  addShaded(stageGroups[13], new THREE.CylinderGeometry(0.28, 0.3, 0.1, 8), marbleCream, {
    x: bapX,
    y: 2.72,
    z: bapZ,
    ry: Math.PI / 8,
    seed: 2925,
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addFlutedColumn(stageGroups[13], bapX + Math.cos(a) * 0.21, 2.76, bapZ + Math.sin(a) * 0.21, {
      height: 0.34,
      radius: 0.032,
      shaftColor: marbleCream,
      trimColor: marbleGreen,
      seed: 2928 + i,
    });
  }
  addShaded(stageGroups[13], new THREE.ConeGeometry(0.29, 0.32, 8), bronze, {
    x: bapX,
    y: 3.24,
    z: bapZ,
    ry: Math.PI / 8,
    roughness: 0.38,
    metalness: 0.56,
    seed: 2936,
  });
  addMesh(stageGroups[13], new THREE.OctahedronGeometry(0.065, 0), bronzeMat, bapX, 3.45, bapZ);

  // Stage 14: Campanile terracotta pyramid cap & corner marble acroteria pinnacles
  addTiledPyramidRoof(stageGroups[14], {
    x: towerX,
    y: 5.3,
    z: towerZ,
    width: 1.44,
    height: 1.02,
    roofColor: terracotta,
    fasciaColor: terracottaDark,
    ridgeColor: marbleCream,
    seed: 2940,
  });
  for (const [px, pz] of [
    [-0.64, -0.64],
    [0.64, -0.64],
    [-0.64, 0.64],
    [0.64, 0.64],
  ]) {
    addShaded(stageGroups[14], new THREE.ConeGeometry(0.08, 0.24, 4), marbleCream, {
      x: towerX + px,
      y: 5.44,
      z: towerZ + pz,
      ry: Math.PI / 4,
      seed: 2946,
    });
  }

  // Stage 15: Campanile bronze orb & weather-cross finial + carved Tuscan marble piazza wellhead
  addMesh(stageGroups[15], new THREE.OctahedronGeometry(0.095, 0), bronzeMat, towerX, 6.38, towerZ);
  addMesh(
    stageGroups[15],
    new THREE.CylinderGeometry(0.02, 0.024, 0.38, 5),
    bronzeMat,
    towerX,
    6.62,
    towerZ,
  );
  addMesh(
    stageGroups[15],
    new THREE.BoxGeometry(0.24, 0.036, 0.03),
    bronzeMat,
    towerX,
    6.68,
    towerZ,
  );

  // Carved marble courtyard wellhead (pozzo) between campanile & baptistery
  addShaded(stageGroups[15], new THREE.CylinderGeometry(0.24, 0.26, 0.26, 8), marbleWarm, {
    x: 0.02,
    y: 0.52,
    z: 0.78,
    seed: 2952,
  });
  addShaded(stageGroups[15], new THREE.CylinderGeometry(0.28, 0.25, 0.06, 8), marbleCream, {
    x: 0.02,
    y: 0.66,
    z: 0.78,
    seed: 2953,
  });

  // =========================================================================
  // EMBELLISHMENT [0] — LANDSCAPE (Marching Tuscan Cypresses, Olive Tree & Walls)
  // =========================================================================

  // Iconic marching row of slender Tuscan cypresses curving along the hillside flank
  const cypressSpots = [
    { x: -2.42, z: -0.78, s: 1.05 },
    { x: -2.56, z: 0.02, s: 0.94 },
    { x: -2.32, z: 0.86, s: 0.88 },
    { x: -1.78, z: -1.86, s: 0.98 },
    { x: 2.38, z: -0.72, s: 0.92 },
  ];
  cypressSpots.forEach((c, i) => {
    addSculptedCypress(
      embellishmentGroups[0],
      c.x,
      0.12,
      c.z,
      c.s,
      i % 2 === 0 ? 0x2d6b47 : 0x367850,
      2960 + i * 7,
    );
  });

  // Gnarled Tuscan olive tree beside the baptistery flank
  addOliveTree(embellishmentGroups[0], 2.24, 0.12, 1.38, {
    scale: 0.92,
    rotY: 0.6,
    seed: 2998,
  });

  // Low dry-stone Tuscan hillside terrace retaining walls & terracotta pots
  addBeveledBlock(embellishmentGroups[0], 1.56, 0.22, 0.2, travertine, 1.44, 0.22, -1.64, {
    bevel: 0.018,
    ry: -0.22,
    seed: 3005,
  });
  addBeveledBlock(embellishmentGroups[0], 1.18, 0.18, 0.18, travertine, -1.42, 0.2, 2.02, {
    bevel: 0.016,
    ry: 0.18,
    seed: 3006,
  });
  for (const [px, pz] of [
    [-0.78, 1.56],
    [0.48, 1.56],
  ]) {
    addShaded(embellishmentGroups[0], new THREE.CylinderGeometry(0.11, 0.07, 0.16, 7), terracotta, {
      x: px,
      y: 0.46,
      z: pz,
      seed: 3008,
    });
    addShaded(embellishmentGroups[0], new THREE.DodecahedronGeometry(0.11, 0), 0x3e8054, {
      x: px,
      y: 0.6,
      z: pz,
      seed: 3009,
    });
  }

  // =========================================================================
  // EMBELLISHMENT [1] — ATMOSPHERIC LIGHT & BEAMS (Tuscan Sunbeams & Lantern)
  // =========================================================================

  const sunBeam1 = createVolumetricBeam({
    topRadius: 0.32,
    bottomRadius: 1.18,
    height: 4.0,
    radialSegs: 12,
    color: 0xffd98c,
    opacity: 0.13,
  });
  const sb1 = addMesh(
    embellishmentGroups[1],
    sunBeam1.geometry,
    sunBeam1.material,
    0.25,
    2.55,
    0.25,
    false,
    false,
  );
  sb1.rotation.z = -0.32;

  const sunBeam2 = createVolumetricBeam({
    topRadius: 0.24,
    bottomRadius: 0.86,
    height: 3.2,
    radialSegs: 10,
    color: 0xffe4a6,
    opacity: 0.095,
  });
  const sb2 = addMesh(
    embellishmentGroups[1],
    sunBeam2.geometry,
    sunBeam2.material,
    1.15,
    2.1,
    0.58,
    false,
    false,
  );
  sb2.rotation.z = -0.32;

  // Glowing brass belfry lantern & warm baptistery cupola glow core
  const belfryLantern = addGlowingLantern(embellishmentGroups[1], {
    x: towerX,
    y: 4.95,
    z: towerZ + 0.32,
    scale: 0.72,
    style: 'brass',
    color: 0xffcf70,
    frameColor: bronze,
    cordLength: 0.14,
    seed: 3020,
  });
  addMesh(
    embellishmentGroups[1],
    new THREE.CylinderGeometry(0.13, 0.13, 0.28, 6),
    emissiveGlow(0xffcf72, 1.3),
    bapX,
    2.92,
    bapZ,
    false,
    false,
  );

  // =========================================================================
  // EMBELLISHMENT [2] — LIVING MOTION (Swinging Bronze Bell & Golden Pollen)
  // =========================================================================

  const bellPivot = new THREE.Group();
  bellPivot.position.set(towerX, 4.94, towerZ);
  addBeveledBlock(bellPivot, 0.42, 0.09, 0.11, 0x5c3e2a, 0, -0.04, 0, { seed: 3030 });
  const bellPts = [
    new THREE.Vector2(0.04, 0.0),
    new THREE.Vector2(0.12, -0.03),
    new THREE.Vector2(0.14, -0.11),
    new THREE.Vector2(0.16, -0.26),
    new THREE.Vector2(0.24, -0.38),
    new THREE.Vector2(0.3, -0.45),
    new THREE.Vector2(0.27, -0.46),
    new THREE.Vector2(0.21, -0.39),
  ];
  addShaded(bellPivot, new THREE.LatheGeometry(bellPts, 10), bronze, {
    y: -0.09,
    roughness: 0.34,
    metalness: 0.64,
    seed: 3032,
  });
  addMesh(
    bellPivot,
    new THREE.OctahedronGeometry(0.075, 0),
    emissiveGlow(0xffe082, 1.25),
    0,
    -0.58,
    0,
    false,
    false,
  );
  embellishmentGroups[2].add(bellPivot);

  const pollen = addDriftingParticles(embellishmentGroups[2], {
    count: 18,
    kind: 'pollen',
    spread: 3.3,
    minY: 0.6,
    maxY: 5.0,
    seed: 3040,
  });

  // =========================================================================
  // EMBELLISHMENT [3] — RADIANT CROWN (Golden-Hour Clouds, Motes & Swifts)
  // =========================================================================

  addSculptedCloud(embellishmentGroups[3], -2.55, 5.25, -1.45, 0.84, 0xfff0dc, 3050);
  addSculptedCloud(embellishmentGroups[3], 2.55, 4.35, -1.25, 0.78, 0xfde4c6, 3055);
  const motes = addGoldenMotes(embellishmentGroups[3], 12, 0xffd278, 3.2, 0.9, 5.4);
  const swifts = addCirclingBirds(embellishmentGroups[3], {
    x: towerX * 0.4,
    y: 5.75,
    z: 0,
    count: 5,
    orbitRadius: 2.55,
    color: 0xf7efe4,
    wingSpan: 0.27,
    seed: 3060,
  });

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      // Gently swinging Renaissance bronze bell inside the 3-light belfry
      bellPivot.rotation.z = Math.sin(elapsed * 2.15) * 0.28;
      belfryLantern.rotation.z = Math.sin(elapsed * 1.45 + 0.5) * 0.08;

      // Drifting golden Tuscan pollen
      for (const p of pollen.particles) {
        p.mesh.position.x = p.baseX + Math.sin(elapsed * p.speed + p.phase) * 0.24;
        p.mesh.position.y = p.baseY + Math.cos(elapsed * p.speed * 0.8 + p.phase) * 0.2;
        p.mesh.position.z = p.baseZ + Math.cos(elapsed * p.speed * 0.6 + p.phase) * 0.2;
        p.mesh.rotation.y = elapsed * p.spinSpeed;
      }

      // Soft golden afternoon sunbeam pulse
      sunBeam1.material.opacity = 0.115 + Math.sin(elapsed * 1.2) * 0.022;
      sunBeam2.material.opacity = 0.085 + Math.sin(elapsed * 1.2 + 0.9) * 0.018;

      // Crown motes & wheeling swifts
      for (const m of motes) {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(elapsed * d.speed + d.phase) * 0.22;
      }
      swifts.rotation.y = elapsed * 0.34;
      for (const b of swifts.children) {
        const d = b.userData as {
          leftWing?: THREE.Object3D;
          rightWing?: THREE.Object3D;
          phase?: number;
          baseY?: number;
        };
        const flap = Math.sin(elapsed * 5.6 + (d.phase ?? 0)) * 0.36;
        if (d.leftWing) d.leftWing.rotation.z = -0.22 + flap;
        if (d.rightWing) d.rightWing.rotation.z = 0.22 - flap;
        if (d.baseY !== undefined) {
          b.position.y = d.baseY + Math.sin(elapsed * 1.8 + (d.phase ?? 0)) * 0.1;
        }
      }

      const isLit = structuralStage >= 8 || embellishmentTier >= 2;
      if (!isLit) {
        hearthLight.intensity = 0;
      } else {
        const tierBoost = embellishmentTier >= 2 ? 0.34 : 0;
        hearthLight.intensity = 1.0 + tierBoost + Math.sin(elapsed * 3.4) * 0.12;
      }
    },
  };
}
