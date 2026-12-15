import * as THREE from 'three';
import {
  addArchFacade,
  addArchRow,
  addBalustrade,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCylinder,
  addCarvedStairs,
  addDiyaCluster,
  addDriftingParticles,
  addFlutedColumn,
  addMesh,
  addOliveTree,
  addSculptedCloud,
  addShaded,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * Festival 21 — HANUKKAH: Beit HaOr Nine-Arch Colonnade (Jerusalem-Stone Light Sanctuary)
 *
 * Honey-gold Jerusalem limestone courtyard island, stepped stone terrace plaza,
 * dignified Mediterranean architectural sanctuary defined by nine rhythmically
 * arched recessed bays — the central triumphal arch elevated cleanly above four
 * flanking arches on each side (architecturally honoring the shamash + 8 nights),
 * framed by deep-sapphire and silver-tin trim, flat crenellated limestone parapet,
 * and octagonal stone roof lanterns.
 */
export function buildFestHanukkah(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xeef3f9,
      goldenBg: 0xf4dec0,
      twilightBg: 0x16294a,
      darkBg: 0x0d1830,
      sunColor: 0xfff2d6,
      hemiSky: 0xdbe8f8,
      hemiGround: 0x9c8867,
    },
    { color: 0xffd166, distance: 8.8, decay: 1.5, x: 0, y: 1.95, z: 0.1 },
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

  // Signature Hanukkah Palette
  const jerusalemGold = 0xe8ce9d;
  const limestonePale = 0xf2dfc0;
  const limestoneDeep = 0xc5a876;
  const deepSapphire = 0x1e4e8c;
  const midnightBlue = 0x153563;
  const silverTin = 0xc5d1de;
  const brightSilver = 0xe4ecf5;
  const oliveLeaf = 0x688255;
  const oliveSilver = 0x8ea67c;
  const candleGold = 0xffd166;
  const candleWarm = 0xffb636;

  // --- FLOATING ISLAND: Honey-Gold Jerusalem Limestone Mesa ---
  buildSculptedIsland(islandGroup, {
    topColor: 0xdfc696,
    rimColor: 0xc2a678,
    rockColor: 0x99856a,
    deepRockColor: 0x5c5b6e,
    radius: 3.45,
    depth: 1.85,
    sides: 12,
    cragginess: 0.19,
    seed: 2101,
  });

  // --- ARCHITECTURAL BLUEPRINT WIREFRAME ---
  const bpCol = 0x7baaf2;
  addBlueprintBox(blueprintGroup, 5.1, 0.44, 3.6, 0, 0.34, 0.05, bpCol);
  addBlueprintBox(blueprintGroup, 4.9, 1.82, 0.85, 0, 1.56, -0.62, bpCol);
  addBlueprintBox(blueprintGroup, 1.05, 2.52, 0.98, 0, 1.92, -0.52, bpCol);
  addBlueprintCylinder(blueprintGroup, 0.42, 0.46, 0.96, 8, 0, 3.82, -0.52, bpCol);

  // --- STAGE 1 (0): Broad Jerusalem-Limestone Courtyard Base & Curb ---
  addBeveledBlock(stageGroups[0], 5.25, 0.28, 3.55, limestoneDeep, 0, 0.26, 0.05, {
    bevel: 0.032,
    seed: 2110,
  });
  addBeveledBlock(stageGroups[0], 4.98, 0.14, 3.3, jerusalemGold, 0, 0.45, 0.05, {
    bevel: 0.022,
    seed: 2111,
  });

  // --- STAGE 2 (1): Stepped Stone Terrace Plaza, Front Stairs & Sapphire Medallion ---
  addCarvedStairs(stageGroups[1], {
    steps: 4,
    width: 1.72,
    totalHeight: 0.4,
    totalDepth: 0.82,
    color: limestonePale,
    cheekColor: limestoneDeep,
    x: 0,
    y: 0.12,
    z: 2.1,
    seed: 2114,
  });
  // Dignified inlaid sapphire-and-silver geometric medallion in courtyard center
  addShaded(stageGroups[1], new THREE.CylinderGeometry(0.62, 0.65, 0.025, 8), deepSapphire, {
    x: 0,
    y: 0.535,
    z: 0.72,
    ry: Math.PI / 8,
    seed: 2116,
  });
  addShaded(stageGroups[1], new THREE.CylinderGeometry(0.42, 0.44, 0.034, 6), silverTin, {
    x: 0,
    y: 0.542,
    z: 0.72,
    roughness: 0.38,
    metalness: 0.45,
    seed: 2117,
  });
  addShaded(stageGroups[1], new THREE.CylinderGeometry(0.18, 0.2, 0.042, 6), jerusalemGold, {
    x: 0,
    y: 0.548,
    z: 0.72,
    ry: Math.PI / 6,
    seed: 2118,
  });

  // --- STAGE 3 (2): Elevated Sanctuary Dais Platform & Courtyard Flanking Walls ---
  addBeveledBlock(stageGroups[2], 5.02, 0.24, 1.56, limestonePale, 0, 0.64, -0.68, {
    bevel: 0.024,
    seed: 2120,
  });
  // Ceremonial wide approach step spanning the colonnade front
  addBeveledBlock(stageGroups[2], 4.65, 0.12, 0.34, jerusalemGold, 0, 0.58, 0.22, {
    bevel: 0.015,
    seed: 2121,
  });
  // Subtle sapphire base border strip along the dais riser
  addBeveledBlock(stageGroups[2], 4.96, 0.055, 0.06, deepSapphire, 0, 0.72, 0.11, {
    bevel: 0.006,
    seed: 2122,
  });

  // --- STAGE 4 (3): Deep Recessed Sanctuary Rear Wall & Alcove Dividers ---
  // Solid backing masonry creating true deeply shadowed arched bays behind all 9 arches
  addBeveledBlock(stageGroups[3], 4.94, 1.72, 0.26, limestoneDeep, 0, 1.62, -1.04, {
    bevel: 0.022,
    seed: 2126,
  });
  // Elevated central rear sanctuary bay backing behind the shamash arch
  addBeveledBlock(stageGroups[3], 0.96, 2.38, 0.3, limestoneDeep, 0, 1.95, -0.98, {
    bevel: 0.022,
    seed: 2127,
  });
  // Deep recessed partition ribs separating the 9 individual candle alcoves
  const wingDividerXs = [-2.4, -1.91, -1.42, -0.93, -0.44, 0.44, 0.93, 1.42, 1.91, 2.4];
  wingDividerXs.forEach((dx, idx) => {
    addBeveledBlock(stageGroups[3], 0.12, 1.66, 0.52, jerusalemGold, dx, 1.59, -0.76, {
      bevel: 0.012,
      seed: 2130 + idx,
    });
  });

  // --- STAGE 5 (4): Left Four-Arch Recessed Jerusalem-Stone Colonnade ---
  addArchRow(stageGroups[4], {
    x: -1.42,
    y: 0.76,
    z: -0.5,
    count: 4,
    bayWidth: 0.49,
    height: 1.72,
    depth: 0.24,
    archWidth: 0.33,
    archHeight: 1.24,
    style: 'round',
    color: jerusalemGold,
    trimColor: limestonePale,
    pierColor: limestoneDeep,
    includeCornice: true,
    seed: 2145,
  });

  // --- STAGE 6 (5): Right Four-Arch Recessed Jerusalem-Stone Colonnade ---
  addArchRow(stageGroups[5], {
    x: 1.42,
    y: 0.76,
    z: -0.5,
    count: 4,
    bayWidth: 0.49,
    height: 1.72,
    depth: 0.24,
    archWidth: 0.33,
    archHeight: 1.24,
    style: 'round',
    color: jerusalemGold,
    trimColor: limestonePale,
    pierColor: limestoneDeep,
    includeCornice: true,
    seed: 2160,
  });

  // --- STAGE 7 (6): Elevated Central Triumphal Arch (Architectural Shamash Bay) ---
  // Proudly rises 0.66 units higher and projects cleanly forward of the 8 flanking arches
  addArchFacade(stageGroups[6], {
    x: 0,
    y: 0.76,
    z: -0.38,
    width: 0.94,
    height: 2.38,
    depth: 0.3,
    archWidth: 0.54,
    archHeight: 1.66,
    style: 'round',
    color: limestonePale,
    archivoltColor: deepSapphire,
    keystoneColor: silverTin,
    seed: 2175,
  });
  // Recessed deep-sapphire spandrel plaque crowning the central triumphal arch
  addBeveledBlock(stageGroups[6], 0.68, 0.22, 0.08, deepSapphire, 0, 2.74, -0.22, {
    bevel: 0.01,
    seed: 2178,
  });
  addShaded(stageGroups[6], new THREE.OctahedronGeometry(0.085, 0), brightSilver, {
    x: 0,
    y: 2.74,
    z: -0.17,
    roughness: 0.3,
    metalness: 0.62,
    seed: 2179,
  });

  // --- STAGE 8 (7): Twin Fluted Triumphal Columns & Corner Buttress Pilasters ---
  for (const cx of [-0.5, 0.5]) {
    addFlutedColumn(stageGroups[7], cx, 0.76, -0.22, {
      height: 2.36,
      radius: 0.095,
      shaftColor: limestonePale,
      trimColor: jerusalemGold,
      capitalAccent: silverTin,
      seed: 2185 + (cx > 0 ? 5 : 0),
    });
  }
  // Sturdy corner Jerusalem-stone buttress piers anchoring the outer flanks
  for (const sx of [-2.48, 2.48]) {
    addBeveledBlock(stageGroups[7], 0.34, 1.88, 0.76, jerusalemGold, sx, 1.7, -0.74, {
      bevel: 0.022,
      seed: 2195,
    });
    addBeveledBlock(stageGroups[7], 0.4, 0.14, 0.82, limestonePale, sx, 2.66, -0.74, {
      bevel: 0.016,
      seed: 2196,
    });
  }

  // --- STAGE 9 (8): Deep-Sapphire & Silver-Tin Entablature Stringcourses ---
  // Left & right wing sapphire frieze bands & silver drip-molding
  for (const side of [-1, 1]) {
    addBeveledBlock(stageGroups[8], 1.98, 0.11, 0.34, deepSapphire, side * 1.42, 2.57, -0.5, {
      bevel: 0.012,
      seed: 2202 + side,
    });
    addBeveledBlock(stageGroups[8], 2.02, 0.055, 0.38, silverTin, side * 1.42, 2.65, -0.5, {
      bevel: 0.008,
      roughness: 0.36,
      metalness: 0.5,
      seed: 2205 + side,
    });
  }
  // Central triumphal arch molded cornice & silver-tin architrave
  addBeveledBlock(stageGroups[8], 1.18, 0.14, 0.56, deepSapphire, 0, 3.16, -0.44, {
    bevel: 0.016,
    seed: 2209,
  });
  addBeveledBlock(stageGroups[8], 1.28, 0.09, 0.64, silverTin, 0, 3.26, -0.44, {
    bevel: 0.014,
    roughness: 0.34,
    metalness: 0.54,
    seed: 2210,
  });

  // --- STAGE 10 (9): Courtyard Limestone Balustrades & Side Cloister Returns ---
  for (const side of [-1, 1]) {
    addBalustrade(stageGroups[9], {
      length: 1.42,
      height: 0.28,
      color: limestonePale,
      trimColor: jerusalemGold,
      x: side * 2.4,
      y: 0.52,
      z: 0.84,
      rotY: Math.PI / 2,
      posts: 6,
      seed: 2215 + side,
    });
    addBalustrade(stageGroups[9], {
      length: 1.26,
      height: 0.28,
      color: limestonePale,
      trimColor: jerusalemGold,
      x: side * 1.72,
      y: 0.52,
      z: 1.62,
      posts: 5,
      seed: 2220 + side,
    });
    // Corner carved limestone newel posts with sapphire caps
    addBeveledBlock(stageGroups[9], 0.22, 0.42, 0.22, jerusalemGold, side * 2.4, 0.73, 1.62, {
      bevel: 0.016,
      seed: 2225,
    });
    addShaded(stageGroups[9], new THREE.OctahedronGeometry(0.08, 0), deepSapphire, {
      x: side * 2.4,
      y: 0.99,
      z: 1.62,
      seed: 2226,
    });
  }

  // --- STAGE 11 (10): Silver-Rimmed Alcove Candle Pedestals Across All 9 Bays ---
  const wingBayXs = [-2.155, -1.665, -1.175, -0.685, 0.685, 1.175, 1.665, 2.155];
  wingBayXs.forEach((bx, idx) => {
    addBeveledBlock(stageGroups[10], 0.24, 0.26, 0.26, limestonePale, bx, 0.89, -0.72, {
      bevel: 0.012,
      seed: 2230 + idx,
    });
    addShaded(stageGroups[10], new THREE.CylinderGeometry(0.085, 0.07, 0.055, 8), silverTin, {
      x: bx,
      y: 1.05,
      z: -0.72,
      roughness: 0.34,
      metalness: 0.55,
      seed: 2240 + idx,
    });
  });
  // Elevated central shamash stone-and-silver altar pedestal inside the central triumphal arch
  addBeveledBlock(stageGroups[10], 0.38, 0.46, 0.36, limestonePale, 0, 0.99, -0.62, {
    bevel: 0.016,
    seed: 2250,
  });
  addShaded(stageGroups[10], new THREE.CylinderGeometry(0.13, 0.095, 0.09, 8), brightSilver, {
    x: 0,
    y: 1.26,
    z: -0.62,
    roughness: 0.28,
    metalness: 0.64,
    seed: 2251,
  });

  // --- STAGE 12 (11): Sanctuary Roof Terrace Deck & Central Attic Drum ---
  addBeveledBlock(stageGroups[11], 5.1, 0.16, 0.88, jerusalemGold, 0, 2.66, -0.78, {
    bevel: 0.02,
    seed: 2255,
  });
  // Raised central sanctuary attic chamber supporting the grand roof lantern
  addBeveledBlock(stageGroups[11], 1.18, 0.42, 0.92, jerusalemGold, 0, 3.04, -0.66, {
    bevel: 0.02,
    seed: 2256,
  });
  addBeveledBlock(stageGroups[11], 1.24, 0.08, 0.98, limestonePale, 0, 3.29, -0.66, {
    bevel: 0.014,
    seed: 2257,
  });

  // --- STAGE 13 (12): Flat Crenellated Limestone Parapet Across Both 4-Arch Wings ---
  for (const side of [-1, 1]) {
    const startX = side < 0 ? -2.26 : 0.72;
    for (let m = 0; m < 6; m++) {
      const mx = startX + m * 0.31;
      // Stepped Mediterranean merlon battlement along front & rear parapet edges
      addBeveledBlock(stageGroups[12], 0.19, 0.24, 0.14, limestonePale, mx, 2.86, -0.42, {
        bevel: 0.012,
        seed: 2260 + m + (side > 0 ? 10 : 0),
      });
      addBeveledBlock(stageGroups[12], 0.19, 0.2, 0.14, jerusalemGold, mx, 2.84, -1.14, {
        bevel: 0.012,
        seed: 2280 + m + (side > 0 ? 10 : 0),
      });
    }
  }

  // --- STAGE 14 (13): Elevated Central Crenellated Crown Parapet & Silver Trim ---
  for (let m = -2; m <= 2; m++) {
    addBeveledBlock(stageGroups[13], 0.17, 0.24, 0.14, limestonePale, m * 0.25, 3.43, -0.22, {
      bevel: 0.012,
      seed: 2300 + m,
    });
    addBeveledBlock(stageGroups[13], 0.17, 0.22, 0.14, jerusalemGold, m * 0.25, 3.42, -1.08, {
      bevel: 0.012,
      seed: 2310 + m,
    });
  }
  // Corner sapphire-and-silver finial caps on the central parapet corners
  for (const [cx, cz] of [
    [-0.56, -0.22],
    [0.56, -0.22],
    [-0.56, -1.08],
    [0.56, -1.08],
  ]) {
    addShaded(stageGroups[13], new THREE.OctahedronGeometry(0.068, 0), silverTin, {
      x: cx,
      y: 3.6,
      z: cz,
      roughness: 0.32,
      metalness: 0.58,
      seed: 2320,
    });
  }

  // --- STAGE 15 (14): Twin Flanking Stone Corner Roof Lanterns ---
  for (const sx of [-2.48, 2.48]) {
    const lg = new THREE.Group();
    lg.position.set(sx, 2.74, -0.74);
    addBeveledBlock(lg, 0.44, 0.12, 0.44, limestonePale, 0, 0.06, 0, { bevel: 0.012, seed: 2330 });
    for (const [px, pz] of [
      [-0.15, -0.15],
      [0.15, -0.15],
      [-0.15, 0.15],
      [0.15, 0.15],
    ]) {
      addBeveledBlock(lg, 0.065, 0.42, 0.065, jerusalemGold, px, 0.32, pz, {
        bevel: 0.008,
        seed: 2332,
      });
    }
    addShaded(lg, new THREE.ConeGeometry(0.34, 0.28, 4), silverTin, {
      y: 0.68,
      ry: Math.PI / 4,
      roughness: 0.34,
      metalness: 0.55,
      seed: 2334,
    });
    addShaded(lg, new THREE.OctahedronGeometry(0.055, 0), deepSapphire, { y: 0.86, seed: 2335 });
    stageGroups[14].add(lg);
  }

  // --- STAGE 16 (15): Grand Central Jerusalem-Stone Octagonal Roof Lantern & Silver Spire ---
  const centralLanternG = new THREE.Group();
  centralLanternG.position.set(0, 3.32, -0.66);
  // Octagonal plinth base
  addShaded(centralLanternG, new THREE.CylinderGeometry(0.42, 0.46, 0.16, 8), limestonePale, {
    y: 0.08,
    ry: Math.PI / 8,
    seed: 2340,
  });
  // 8 slender limestone & silver lantern mullions framing the beacon chamber
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    addBeveledBlock(
      centralLanternG,
      0.06,
      0.56,
      0.06,
      i % 2 === 0 ? limestonePale : silverTin,
      Math.cos(a) * 0.34,
      0.44,
      Math.sin(a) * 0.34,
      { bevel: 0.006, ry: -a, seed: 2342 + i },
    );
  }
  // Deep-sapphire cornice collar
  addShaded(centralLanternG, new THREE.CylinderGeometry(0.44, 0.4, 0.1, 8), deepSapphire, {
    y: 0.76,
    ry: Math.PI / 8,
    seed: 2352,
  });
  // Graceful faceted silver-tin saucer dome crowning the central roof lantern
  const lanternDomeGeo = loftProfile(
    [
      { y: 0, rx: 0.4, rz: 0.4 },
      { y: 0.16, rx: 0.36, rz: 0.36 },
      { y: 0.32, rx: 0.22, rz: 0.22 },
      { y: 0.42, rx: 0.05, rz: 0.05 },
    ],
    8,
    { angleOffset: Math.PI / 8 },
  );
  addShaded(centralLanternG, lanternDomeGeo, silverTin, {
    y: 0.8,
    roughness: 0.32,
    metalness: 0.58,
    seed: 2354,
  });
  // Silver finial spire & faceted star-tip
  addMesh(
    centralLanternG,
    new THREE.CylinderGeometry(0.016, 0.024, 0.42, 6),
    matte(brightSilver, 0.28, 0.66),
    0,
    1.38,
    0,
  );
  addShaded(centralLanternG, new THREE.OctahedronGeometry(0.085, 0), brightSilver, {
    y: 1.62,
    roughness: 0.25,
    metalness: 0.7,
    seed: 2356,
  });
  stageGroups[15].add(centralLanternG);

  // =========================================================================
  // EMBELLISHMENT [0]: Landscape — Mediterranean Olive Trees, Stone Benches & Cobalt Planters
  // =========================================================================
  addOliveTree(embellishmentGroups[0], -2.62, 0.14, 1.56, {
    scale: 0.92,
    rotY: 0.4,
    leafColor: oliveLeaf,
    silverColor: oliveSilver,
    seed: 2400,
  });
  addOliveTree(embellishmentGroups[0], 2.66, 0.14, 1.46, {
    scale: 0.86,
    rotY: -1.1,
    leafColor: oliveLeaf,
    silverColor: oliveSilver,
    seed: 2410,
  });

  // Carved Jerusalem-stone meditation benches flanking the courtyard plaza
  for (const sx of [-1.52, 1.52]) {
    addBeveledBlock(embellishmentGroups[0], 0.78, 0.08, 0.28, limestonePale, sx, 0.76, 0.92, {
      bevel: 0.012,
      seed: 2420,
    });
    for (const ox of [-0.26, 0.26]) {
      addBeveledBlock(embellishmentGroups[0], 0.1, 0.2, 0.24, limestoneDeep, sx + ox, 0.62, 0.92, {
        bevel: 0.01,
        seed: 2422,
      });
    }
  }

  // Cobalt-glazed ceramic courtyard planters with Mediterranean rosemary/olive shrubs
  const planterGeo = loftProfile(
    [
      { y: 0, rx: 0.12, rz: 0.12 },
      { y: 0.18, rx: 0.18, rz: 0.18 },
      { y: 0.26, rx: 0.16, rz: 0.16 },
    ],
    8,
  );
  for (const [px, pz] of [
    [-1.08, 1.48],
    [1.08, 1.48],
    [-2.05, 0.42],
    [2.05, 0.42],
  ]) {
    addShaded(embellishmentGroups[0], planterGeo.clone(), deepSapphire, {
      x: px,
      y: 0.52,
      z: pz,
      roughness: 0.38,
      metalness: 0.16,
      seed: 2430,
    });
    addShaded(embellishmentGroups[0], new THREE.DodecahedronGeometry(0.15, 0), oliveSilver, {
      x: px,
      y: 0.84,
      z: pz,
      seed: 2435,
    });
  }

  // =========================================================================
  // EMBELLISHMENT [1]: Atmospheric Light — Nine-Bay Candlelight & Silver-Blue Sky Beam
  // =========================================================================
  const bayFlames: THREE.Mesh[] = [];
  const bayGlowPanels: THREE.Mesh[] = [];
  const flameMat = emissiveGlow(candleGold, 1.55);
  const shamashFlameMat = emissiveGlow(0xfff0a6, 1.75);
  const alcoveGlowMat = emissiveGlow(candleWarm, 0.95);
  const flameGeo = new THREE.OctahedronGeometry(0.068, 0);
  const haloMat = new THREE.MeshBasicMaterial({
    color: candleGold,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // All 8 flanking arched recessed bays lit harmoniously with golden candlelight
  wingBayXs.forEach((bx, idx) => {
    const alcove = addMesh(
      embellishmentGroups[1],
      new THREE.BoxGeometry(0.28, 0.86, 0.04),
      alcoveGlowMat.clone(),
      bx,
      1.32,
      -0.88,
      false,
      false,
    );
    alcove.userData = { phase: idx * 0.78, baseIntensity: 0.88 };
    bayGlowPanels.push(alcove);

    // Tall ivory taper candle + faceted golden flame + warm halo
    addShaded(embellishmentGroups[1], new THREE.CylinderGeometry(0.026, 0.028, 0.24, 6), 0xfaf6ec, {
      x: bx,
      y: 1.19,
      z: -0.72,
      seed: 2450 + idx,
      castShadow: false,
    });
    const fl = addMesh(embellishmentGroups[1], flameGeo, flameMat, bx, 1.39, -0.72, false, false);
    fl.scale.set(0.7, 1.65, 0.7);
    fl.userData = { phase: idx * 0.85, isCentral: false };
    bayFlames.push(fl);
    addMesh(
      embellishmentGroups[1],
      new THREE.OctahedronGeometry(0.14, 0),
      haloMat,
      bx,
      1.4,
      -0.72,
      false,
      false,
    );
  });

  // Central elevated triumphal arch (shamash) glowing brightest and tallest!
  const centralAlcove = addMesh(
    embellishmentGroups[1],
    new THREE.BoxGeometry(0.48, 1.24, 0.05),
    emissiveGlow(candleGold, 1.3),
    0,
    1.58,
    -0.81,
    false,
    false,
  );
  centralAlcove.userData = { phase: 0, baseIntensity: 1.32 };
  bayGlowPanels.push(centralAlcove);

  addShaded(embellishmentGroups[1], new THREE.CylinderGeometry(0.042, 0.045, 0.34, 7), 0xfffcf2, {
    x: 0,
    y: 1.48,
    z: -0.62,
    seed: 2470,
    castShadow: false,
  });
  const centralFlame = addMesh(
    embellishmentGroups[1],
    new THREE.OctahedronGeometry(0.105, 0),
    shamashFlameMat,
    0,
    1.76,
    -0.62,
    false,
    false,
  );
  centralFlame.scale.set(0.75, 1.8, 0.75);
  centralFlame.userData = { phase: 0.2, isCentral: true };
  bayFlames.push(centralFlame);
  addMesh(
    embellishmentGroups[1],
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshBasicMaterial({
      color: 0xffe494,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    0,
    1.76,
    -0.62,
    false,
    false,
  );

  // Warm glowing cores inside the central & corner stone roof lanterns
  addMesh(
    embellishmentGroups[1],
    new THREE.CylinderGeometry(0.24, 0.24, 0.48, 8),
    emissiveGlow(candleGold, 1.4),
    0,
    3.76,
    -0.66,
    false,
    false,
  );
  for (const sx of [-2.48, 2.48]) {
    addMesh(
      embellishmentGroups[1],
      new THREE.CylinderGeometry(0.11, 0.11, 0.32, 6),
      emissiveGlow(candleWarm, 1.25),
      sx,
      3.06,
      -0.74,
      false,
      false,
    );
  }

  // Ceremonial oil lamp row along the front courtyard terrace step
  const stepLampCluster = addDiyaCluster(embellishmentGroups[1], {
    x: 0,
    y: 0.64,
    z: 0.26,
    count: 5,
    radius: 1.55,
    layout: 'line',
    clayColor: silverTin,
    flameColor: candleGold,
    scale: 0.7,
    seed: 2480,
  });
  const stepFlames = (stepLampCluster.userData as { flames?: THREE.Mesh[] }).flames ?? [];

  // Luminous silver-blue sky beam ascending serenely from the central roof lantern
  const skyBeamSpec = createVolumetricBeam({
    topRadius: 0.72,
    bottomRadius: 0.18,
    height: 2.95,
    radialSegs: 12,
    color: 0x99ccff,
    opacity: 0.2,
  });
  const silverSkyBeam = addMesh(
    embellishmentGroups[1],
    skyBeamSpec.geometry,
    skyBeamSpec.material,
    0,
    4.65,
    -0.66,
    false,
    false,
  );

  // =========================================================================
  // EMBELLISHMENT [2]: Living Motion — Drifting Winter Starlight Motes
  // =========================================================================
  const starlightMotes = addDriftingParticles(embellishmentGroups[2], {
    count: 22,
    kind: 'mote',
    colors: [brightSilver, candleGold, 0x9cc8ff],
    spread: 3.2,
    minY: 0.7,
    maxY: 4.8,
    size: 0.052,
    seed: 2500,
  });

  // =========================================================================
  // EMBELLISHMENT [3]: Radiant Crown — Winter Night Stars, Sapphire Clouds & Radiant Halo
  // =========================================================================
  // Crisp faceted 3D winter night stars glistening across the sapphire twilight sky
  const starSpecs: [number, number, number, number][] = [
    [-2.25, 5.15, -1.35, 0.11],
    [-1.15, 5.65, -1.85, 0.085],
    [0.0, 5.9, -1.65, 0.12],
    [1.22, 5.58, -1.75, 0.09],
    [2.32, 5.05, -1.25, 0.105],
    [-1.78, 4.65, 0.85, 0.075],
    [1.82, 4.72, 0.92, 0.075],
  ];
  const nightStars: THREE.Group[] = [];
  const starWhiteMat = emissiveGlow(0xf0f7ff, 1.45);
  const starGoldMat = emissiveGlow(candleGold, 1.4);
  starSpecs.forEach(([sx, sy, sz, sr], idx) => {
    const sg = new THREE.Group();
    sg.position.set(sx, sy, sz);
    const mat = idx % 2 === 0 ? starWhiteMat : starGoldMat;
    const v = addMesh(sg, new THREE.OctahedronGeometry(sr, 0), mat, 0, 0, 0, false, false);
    v.scale.set(0.38, 1.35, 0.38);
    const h = addMesh(sg, new THREE.OctahedronGeometry(sr, 0), mat, 0, 0, 0, false, false);
    h.scale.set(1.35, 0.38, 0.38);
    embellishmentGroups[3].add(sg);
    nightStars.push(sg);
  });

  // Twilight sapphire clouds
  const sapphireClouds = [
    addSculptedCloud(embellishmentGroups[3], -2.65, 4.05, -1.6, 0.72, 0x3b588c, 2530),
    addSculptedCloud(embellishmentGroups[3], 2.7, 4.25, -1.5, 0.66, 0x4b6aa3, 2540),
  ];
  const cloudBases = sapphireClouds.map((c) => c.position.clone());

  // Subtle serene radiant silver-gold halo hovering around the central lantern apex
  const haloRing = addMesh(
    embellishmentGroups[3],
    new THREE.TorusGeometry(0.68, 0.022, 6, 20),
    new THREE.MeshBasicMaterial({
      color: 0xd9ecff,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    0,
    4.92,
    -0.66,
    false,
    false,
  );
  haloRing.rotation.x = Math.PI / 2;
  const innerHalo = addMesh(
    embellishmentGroups[3],
    new THREE.TorusGeometry(0.46, 0.016, 6, 18),
    new THREE.MeshBasicMaterial({
      color: candleGold,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    0,
    4.92,
    -0.66,
    false,
    false,
  );
  innerHalo.rotation.x = Math.PI / 2;

  // Keep reference to midnightBlue for subtle architectural trim consistency
  addBeveledBlock(stageGroups[11], 0.96, 0.05, 0.76, midnightBlue, 0, 2.82, -0.66, {
    bevel: 0.008,
    seed: 2560,
  });

  return {
    root,
    islandGroup,
    blueprintGroup,
    stageGroups,
    embellishmentGroups,
    hearthLight,
    atmosphere,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      // Harmonic serene candlelight flicker across all 9 arched bays
      bayFlames.forEach((fl) => {
        const d = fl.userData as { phase: number; isCentral: boolean };
        const baseY = d.isCentral ? 1.8 : 1.65;
        const baseXZ = d.isCentral ? 0.75 : 0.7;
        fl.scale.set(baseXZ, baseY + Math.sin(elapsed * 5.2 + d.phase) * 0.22, baseXZ);
        fl.rotation.y = elapsed * 1.4 + d.phase;
      });
      bayGlowPanels.forEach((panel) => {
        const d = panel.userData as { phase: number; baseIntensity: number };
        const mat = panel.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = d.baseIntensity + Math.sin(elapsed * 3.4 + d.phase) * 0.16;
      });
      stepFlames.forEach((f, idx) => {
        f.scale.set(0.68, 1.48 + Math.sin(elapsed * 5.6 + idx * 1.1) * 0.22, 0.68);
        f.rotation.y = elapsed * 1.5 + idx;
      });

      // Silver-blue sky beam shimmer
      silverSkyBeam.rotation.y = elapsed * 0.15;
      (silverSkyBeam.material as THREE.MeshBasicMaterial).opacity =
        0.16 + Math.sin(elapsed * 1.5) * 0.04;

      // Drifting winter starlight motes
      for (const m of starlightMotes.particles) {
        m.mesh.position.set(
          m.baseX + Math.sin(elapsed * 0.75 + m.phase) * 0.18,
          m.baseY + Math.sin(elapsed * m.speed + m.phase) * 0.26,
          m.baseZ + Math.cos(elapsed * 0.7 + m.phase) * 0.18,
        );
        m.mesh.rotation.y = elapsed * m.spinSpeed;
      }

      // Winter stars twinkle, sapphire clouds drift, & serene halo rotation
      nightStars.forEach((st, idx) => {
        const s = 0.85 + Math.sin(elapsed * 2.6 + idx * 1.3) * 0.24;
        st.scale.setScalar(s);
        st.rotation.y = elapsed * 0.6 + idx;
      });
      sapphireClouds.forEach((c, idx) => {
        const b = cloudBases[idx];
        c.position.x = b.x + Math.sin(elapsed * 0.28 + idx * 2.4) * 0.22;
        c.position.y = b.y + Math.cos(elapsed * 0.45 + idx) * 0.07;
      });
      haloRing.rotation.z = elapsed * 0.35;
      haloRing.position.y = 4.92 + Math.sin(elapsed * 1.4) * 0.05;
      innerHalo.rotation.z = -elapsed * 0.5;
      innerHalo.position.y = 4.92 + Math.sin(elapsed * 1.4 + 0.6) * 0.05;

      // Calibrated warm nine-bay candlelight hearth illumination
      if (structuralStage < 8 && embellishmentTier < 2) {
        hearthLight.intensity = 0;
      } else {
        const boost = embellishmentTier >= 2 ? 0.38 : 0;
        hearthLight.intensity = Math.min(
          1.8,
          Math.max(0.2, 1.06 + boost + Math.sin(elapsed * 2.6) * 0.14),
        );
      }
    },
  };
}
