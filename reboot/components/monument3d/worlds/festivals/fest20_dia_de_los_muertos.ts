import * as THREE from 'three';
import {
  addArchFacade,
  addBannerString,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCylinder,
  addCactusProp,
  addCarvedStairs,
  addDiyaCluster,
  addDriftingParticles,
  addFlutedColumn,
  addGlowingLantern,
  addMesh,
  addSculptedCloud,
  addShaded,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { displaceWatertight, loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * Festival 20 — DÍA DE LOS MUERTOS: Zócalo Cempasúchil Pavilion (Talavera Arch & Terraced Ofrenda)
 *
 * Warm colonial stucco courtyard island, three-tiered stepped remembrance plaza
 * platform carpeted in luminous faceted orange cempasúchil (marigold) clusters,
 * framed by a joyful Mexican colonial baroque stucco archway crowned with a
 * scalloped espadaña parapet, cobalt-and-gold Talavera ceramic tile borders,
 * and a wrought-iron bell finial.
 */
export function buildFestDiaDeLosMuertos(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xf7e7d3,
      goldenBg: 0xf5c38b,
      twilightBg: 0x2a1f47,
      darkBg: 0x18112d,
      sunColor: 0xffd594,
      hemiSky: 0xffe8cc,
      hemiGround: 0xa6744f,
    },
    { color: 0xffa838, distance: 8.5, decay: 1.5, x: 0, y: 1.8, z: 0.2 },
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

  // Signature Día de los Muertos Palette
  const marigold = 0xf58216;
  const marigoldGold = 0xffb72b;
  const talaveraCobalt = 0x1d4ed8;
  const stuccoCream = 0xf8ecd9;
  const stuccoWarm = 0xe8d4b7;
  const canteraStone = 0xcbb292;
  const fiestaMagenta = 0xd92b7a;
  const turquoise = 0x1ab2b8;
  const terracotta = 0xc85c3c;
  const wroughtIron = 0x332b29;
  const bronzeGold = 0xe0a535;

  // --- FLOATING ISLAND: Warm Colonial Stucco Courtyard Terrace ---
  buildSculptedIsland(islandGroup, {
    topColor: 0xe3cba9,
    rimColor: 0xc29e74,
    rockColor: 0x8f6b53,
    deepRockColor: 0x5c4237,
    radius: 3.4,
    depth: 1.85,
    sides: 11,
    cragginess: 0.2,
    seed: 2001,
  });

  // --- ARCHITECTURAL BLUEPRINT WIREFRAME ---
  const bpCol = 0xf58216;
  addBlueprintBox(blueprintGroup, 4.3, 0.34, 3.9, 0, 0.29, 0.15, bpCol);
  addBlueprintBox(blueprintGroup, 2.7, 0.85, 1.9, 0, 0.82, 0.32, bpCol);
  addBlueprintBox(blueprintGroup, 3.8, 2.25, 0.42, 0, 1.54, -0.78, bpCol);
  addBlueprintBox(blueprintGroup, 1.9, 1.45, 0.34, 0, 3.35, -0.78, bpCol);
  addBlueprintCylinder(blueprintGroup, 0.22, 0.22, 0.55, 6, 0, 4.35, -0.78, bpCol);

  // --- STAGE 1 (0): Colonial Zócalo Courtyard Base & Stone Curb ---
  addBeveledBlock(stageGroups[0], 4.42, 0.26, 3.95, canteraStone, 0, 0.25, 0.12, {
    bevel: 0.03,
    seed: 2010,
  });
  addBeveledBlock(stageGroups[0], 4.18, 0.1, 3.7, stuccoWarm, 0, 0.4, 0.12, {
    bevel: 0.02,
    seed: 2011,
  });

  // --- STAGE 2 (1): Talavera Ceramic Tile Courtyard Border & Front Entry Steps ---
  addCarvedStairs(stageGroups[1], {
    steps: 3,
    width: 1.65,
    totalHeight: 0.34,
    totalDepth: 0.72,
    color: stuccoCream,
    cheekColor: canteraStone,
    x: 0,
    y: 0.12,
    z: 2.38,
    seed: 2014,
  });
  // Cobalt-and-gold Talavera tile border strips edging the plaza
  for (let i = -4; i <= 4; i++) {
    const col = i % 2 === 0 ? talaveraCobalt : marigoldGold;
    addBeveledBlock(stageGroups[1], 0.34, 0.04, 0.18, col, i * 0.44, 0.46, 1.88, {
      bevel: 0.006,
      seed: 2020 + i,
    });
  }
  for (const sx of [-1.96, 1.96]) {
    for (let j = -3; j <= 3; j++) {
      const col = j % 2 === 0 ? talaveraCobalt : turquoise;
      addBeveledBlock(stageGroups[1], 0.18, 0.04, 0.38, col, sx, 0.46, 0.12 + j * 0.48, {
        bevel: 0.006,
        seed: 2030 + j,
      });
    }
  }

  // --- STAGE 3 (2): Three-Tiered Stepped Remembrance Ofrenda Platform (Tiers 1 & 2) ---
  // Tier 1 wide base
  addBeveledBlock(stageGroups[2], 2.95, 0.32, 2.08, stuccoCream, 0, 0.61, 0.36, {
    bevel: 0.026,
    seed: 2040,
  });
  addBeveledBlock(stageGroups[2], 3.04, 0.06, 2.16, talaveraCobalt, 0, 0.76, 0.36, {
    bevel: 0.01,
    seed: 2041,
  });
  // Tier 2 middle remembrance step
  addBeveledBlock(stageGroups[2], 2.24, 0.32, 1.54, stuccoWarm, 0, 0.93, 0.22, {
    bevel: 0.024,
    seed: 2042,
  });
  addBeveledBlock(stageGroups[2], 2.32, 0.06, 1.62, fiestaMagenta, 0, 1.08, 0.22, {
    bevel: 0.01,
    seed: 2043,
  });

  // --- STAGE 4 (3): Ofrenda Tier 3 Crown Altar, Festive Cloth Runners & Plaza Curbs ---
  addBeveledBlock(stageGroups[3], 1.52, 0.32, 1.04, stuccoCream, 0, 1.25, 0.08, {
    bevel: 0.022,
    seed: 2046,
  });
  addBeveledBlock(stageGroups[3], 1.6, 0.06, 1.12, turquoise, 0, 1.4, 0.08, {
    bevel: 0.01,
    seed: 2047,
  });
  // Draped woven ceremonial runners cascading down the center of the 3 tiers
  addBeveledBlock(stageGroups[3], 0.56, 0.34, 0.06, fiestaMagenta, 0, 1.24, 0.61, {
    bevel: 0.008,
    seed: 2048,
  });
  addBeveledBlock(stageGroups[3], 0.56, 0.34, 0.06, talaveraCobalt, 0, 0.92, 1.0, {
    bevel: 0.008,
    seed: 2049,
  });
  addBeveledBlock(stageGroups[3], 0.56, 0.34, 0.06, marigold, 0, 0.6, 1.41, {
    bevel: 0.008,
    seed: 2050,
  });
  // Low flanking stucco courtyard garden walls
  for (const sx of [-1.72, 1.72]) {
    addBeveledBlock(stageGroups[3], 0.22, 0.38, 1.4, stuccoCream, sx, 0.64, 0.85, {
      bevel: 0.018,
      seed: 2052,
    });
    addBeveledBlock(stageGroups[3], 0.28, 0.08, 1.46, terracotta, sx, 0.84, 0.85, {
      bevel: 0.01,
      seed: 2053,
    });
  }

  // --- STAGE 5 (4): Baroque Stucco Archway Foundation Plinths & Lower Piers ---
  addBeveledBlock(stageGroups[4], 4.08, 0.28, 0.62, canteraStone, 0, 0.59, -0.82, {
    bevel: 0.024,
    seed: 2058,
  });
  for (const px of [-1.82, -0.96, 0.96, 1.82]) {
    addBeveledBlock(stageGroups[4], 0.42, 0.36, 0.56, stuccoWarm, px, 0.82, -0.82, {
      bevel: 0.02,
      seed: 2060,
    });
  }

  // --- STAGE 6 (5): Grand Central Mexican Colonial Baroque Archway ---
  addArchFacade(stageGroups[5], {
    x: 0,
    y: 0.72,
    z: -0.82,
    width: 2.28,
    height: 2.08,
    depth: 0.38,
    archWidth: 1.48,
    archHeight: 1.56,
    style: 'round',
    color: stuccoCream,
    archivoltColor: talaveraCobalt,
    keystoneColor: marigoldGold,
    seed: 2068,
  });

  // --- STAGE 7 (6): Flanking Baroque Wing Archways (Welcoming Colonial Exedra) ---
  for (const side of [-1, 1]) {
    addArchFacade(stageGroups[6], {
      x: side * 1.54,
      y: 0.72,
      z: -0.66,
      rotY: side * -0.26,
      width: 1.06,
      height: 1.72,
      depth: 0.3,
      archWidth: 0.6,
      archHeight: 1.18,
      style: 'round',
      color: stuccoCream,
      archivoltColor: turquoise,
      keystoneColor: fiestaMagenta,
      seed: 2075 + side,
    });
  }

  // --- STAGE 8 (7): Paired Fluted Colonial Columns & Wrought-Iron Banner Posts ---
  for (const cx of [-1.04, 1.04]) {
    addFlutedColumn(stageGroups[7], cx, 0.72, -0.58, {
      height: 1.98,
      radius: 0.11,
      shaftColor: stuccoCream,
      trimColor: canteraStone,
      capitalAccent: marigoldGold,
      seed: 2082 + (cx > 0 ? 4 : 0),
    });
  }
  // Front plaza wrought-iron lamp & papel-picado anchor posts
  const ironMat = matte(wroughtIron, 0.55, 0.45);
  for (const px of [-1.76, 1.76]) {
    addBeveledBlock(stageGroups[7], 0.24, 0.36, 0.24, canteraStone, px, 0.62, 1.62, {
      bevel: 0.018,
      seed: 2090,
    });
    addMesh(
      stageGroups[7],
      new THREE.CylinderGeometry(0.028, 0.036, 1.92, 6),
      ironMat,
      px,
      1.74,
      1.62,
    );
    addShaded(stageGroups[7], new THREE.OctahedronGeometry(0.075, 0), bronzeGold, {
      x: px,
      y: 2.74,
      z: 1.62,
      roughness: 0.38,
      metalness: 0.52,
      seed: 2092,
    });
  }

  // --- STAGE 9 (8): Cobalt-and-Gold Talavera Ceramic Tile Spandrel Borders ---
  // Rhythmic alternating cobalt & gold ceramic tiles inset across the main arch frieze
  for (let i = -5; i <= 5; i++) {
    const col = i % 2 === 0 ? talaveraCobalt : marigoldGold;
    addBeveledBlock(stageGroups[8], 0.17, 0.17, 0.06, col, i * 0.2, 2.58, -0.62, {
      bevel: 0.008,
      seed: 2100 + i,
    });
  }
  // Decorative diamond Talavera ceramic medallions in the spandrels
  for (const sx of [-0.82, 0.82]) {
    addBeveledBlock(stageGroups[8], 0.2, 0.2, 0.06, talaveraCobalt, sx, 2.26, -0.62, {
      bevel: 0.008,
      rz: Math.PI / 4,
      seed: 2112,
    });
    addBeveledBlock(stageGroups[8], 0.11, 0.11, 0.075, marigoldGold, sx, 2.26, -0.615, {
      bevel: 0.006,
      rz: Math.PI / 4,
      seed: 2113,
    });
  }

  // --- STAGE 10 (9): Molded Baroque Cornice Entablature & Corner Pedestals ---
  addBeveledBlock(stageGroups[9], 2.52, 0.16, 0.52, canteraStone, 0, 2.82, -0.82, {
    bevel: 0.024,
    seed: 2120,
  });
  addBeveledBlock(stageGroups[9], 2.66, 0.1, 0.58, stuccoCream, 0, 2.94, -0.82, {
    bevel: 0.018,
    seed: 2121,
  });
  for (const side of [-1, 1]) {
    addBeveledBlock(stageGroups[9], 1.18, 0.12, 0.42, canteraStone, side * 1.54, 2.46, -0.66, {
      bevel: 0.016,
      ry: side * -0.26,
      seed: 2124 + side,
    });
  }

  // --- STAGE 11 (10): Central Remembrance Altar Niche & Golden Sunburst Frame ---
  addBeveledBlock(stageGroups[10], 0.78, 0.68, 0.24, stuccoWarm, 0, 1.76, -0.14, {
    bevel: 0.02,
    seed: 2130,
  });
  // Framed remembrance portrait plaque with cobalt & gold border
  addBeveledBlock(stageGroups[10], 0.52, 0.5, 0.08, talaveraCobalt, 0, 1.78, -0.01, {
    bevel: 0.012,
    seed: 2131,
  });
  addBeveledBlock(stageGroups[10], 0.38, 0.36, 0.09, marigoldGold, 0, 1.78, 0.0, {
    bevel: 0.01,
    seed: 2132,
  });
  // Joyful radiating golden sunburst halo behind the altar niche
  for (let r = 0; r < 7; r++) {
    const a = -Math.PI * 0.42 + (r / 6) * Math.PI * 0.84;
    addShaded(stageGroups[10], new THREE.ConeGeometry(0.04, 0.28, 4), bronzeGold, {
      x: Math.sin(a) * 0.46,
      y: 2.02 + Math.cos(a) * 0.26,
      z: -0.12,
      rz: -a,
      roughness: 0.38,
      metalness: 0.5,
      seed: 2135 + r,
    });
  }

  // --- STAGE 12 (11): Wing Scroll Volutes & Terracotta Tile Cap Moldings ---
  for (const side of [-1, 1]) {
    const wg = new THREE.Group();
    wg.position.set(side * 1.54, 2.52, -0.66);
    wg.rotation.y = side * -0.26;
    // Stepped baroque parapet cresting + terracotta cap
    addBeveledBlock(wg, 0.88, 0.22, 0.24, stuccoCream, 0, 0.11, 0, { bevel: 0.016, seed: 2145 });
    addBeveledBlock(wg, 0.52, 0.18, 0.22, terracotta, 0, 0.28, 0, { bevel: 0.014, seed: 2146 });
    addShaded(wg, new THREE.OctahedronGeometry(0.11, 0), talaveraCobalt, {
      x: side * 0.38,
      y: 0.3,
      z: 0,
      seed: 2148,
    });
    stageGroups[11].add(wg);
  }

  // --- STAGE 13 (12): Lower Scalloped Mexican Espadaña Parapet Tier ---
  // Custom sculpted scalloped colonial gable shape with twin side bell arches
  const espadanaBase = new THREE.Shape();
  espadanaBase.moveTo(-1.26, 0);
  espadanaBase.lineTo(-1.12, 0.38);
  espadanaBase.quadraticCurveTo(-1.02, 0.66, -0.78, 0.72);
  espadanaBase.lineTo(0.78, 0.72);
  espadanaBase.quadraticCurveTo(1.02, 0.66, 1.12, 0.38);
  espadanaBase.lineTo(1.26, 0);
  espadanaBase.closePath();

  // Two side pierced mini bell openings
  for (const bx of [-0.66, 0.66]) {
    const hole = new THREE.Path();
    hole.moveTo(bx - 0.16, 0.1);
    hole.lineTo(bx + 0.16, 0.1);
    hole.lineTo(bx + 0.16, 0.42);
    hole.absarc(bx, 0.42, 0.16, 0, Math.PI, false);
    hole.closePath();
    espadanaBase.holes.push(hole);
  }

  const espBaseGeo = new THREE.ExtrudeGeometry(espadanaBase, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.014,
    bevelSegments: 1,
    curveSegments: 6,
  });
  espBaseGeo.translate(0, 0, -0.14);
  addShaded(stageGroups[12], espBaseGeo, stuccoCream, {
    x: 0,
    y: 2.98,
    z: -0.82,
    seed: 2155,
  });
  // Cobalt ceramic border strip crowning the lower espadaña ledge
  addBeveledBlock(stageGroups[12], 1.72, 0.09, 0.38, talaveraCobalt, 0, 3.72, -0.82, {
    bevel: 0.012,
    seed: 2158,
  });

  // --- STAGE 14 (13): Upper Scalloped Espadaña Belfry Arch & Talavera Trim ---
  const espadanaTop = new THREE.Shape();
  espadanaTop.moveTo(-0.74, 0);
  espadanaTop.quadraticCurveTo(-0.66, 0.48, -0.38, 0.74);
  espadanaTop.quadraticCurveTo(0, 0.96, 0.38, 0.74);
  espadanaTop.quadraticCurveTo(0.66, 0.48, 0.74, 0);
  espadanaTop.closePath();

  const mainBellHole = new THREE.Path();
  mainBellHole.moveTo(-0.24, 0.06);
  mainBellHole.lineTo(0.24, 0.06);
  mainBellHole.lineTo(0.24, 0.44);
  mainBellHole.absarc(0, 0.44, 0.24, 0, Math.PI, false);
  mainBellHole.closePath();
  espadanaTop.holes.push(mainBellHole);

  const espTopGeo = new THREE.ExtrudeGeometry(espadanaTop, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.012,
    bevelSegments: 1,
    curveSegments: 8,
  });
  espTopGeo.translate(0, 0, -0.12);
  addShaded(stageGroups[13], espTopGeo, stuccoCream, {
    x: 0,
    y: 3.74,
    z: -0.82,
    seed: 2162,
  });
  // Scalloped cobalt-and-gold tile crown medallions along the espadaña curves
  for (const [mx, my, col] of [
    [-0.56, 4.18, talaveraCobalt],
    [0.56, 4.18, talaveraCobalt],
    [-0.36, 4.46, marigoldGold],
    [0.36, 4.46, marigoldGold],
    [0, 4.58, talaveraCobalt],
  ]) {
    addShaded(stageGroups[13], new THREE.OctahedronGeometry(0.085, 0), col, {
      x: mx,
      y: my,
      z: -0.68,
      seed: 2166,
    });
  }

  // --- STAGE 15 (14): Baroque Pináculos Urn Finials & Terracotta Ridge Caps ---
  const pinaculoGeo = loftProfile(
    [
      { y: 0, rx: 0.1, rz: 0.1 },
      { y: 0.12, rx: 0.07, rz: 0.07 },
      { y: 0.24, rx: 0.13, rz: 0.13 },
      { y: 0.36, rx: 0.06, rz: 0.06 },
      { y: 0.46, rx: 0.02, rz: 0.02 },
    ],
    7,
  );
  for (const [px, py] of [
    [-1.18, 2.98],
    [1.18, 2.98],
    [-0.78, 3.74],
    [0.78, 3.74],
  ]) {
    addShaded(stageGroups[14], pinaculoGeo.clone(), terracotta, {
      x: px,
      y: py,
      z: -0.82,
      seed: 2170,
    });
  }

  // --- STAGE 16 (15): Suspended Bronze Sanctuary Bell & Wrought-Iron Finial Crest ---
  const bellPivot = new THREE.Group();
  bellPivot.position.set(0, 4.38, -0.82);
  const bellGeo = loftProfile(
    [
      { y: -0.26, rx: 0.15, rz: 0.15 },
      { y: -0.18, rx: 0.11, rz: 0.11 },
      { y: -0.05, rx: 0.085, rz: 0.085 },
      { y: 0, rx: 0.04, rz: 0.04 },
    ],
    8,
  );
  addShaded(bellPivot, bellGeo, bronzeGold, {
    roughness: 0.36,
    metalness: 0.58,
    seed: 2180,
  });
  addMesh(bellPivot, new THREE.SphereGeometry(0.036, 6, 5), ironMat, 0, -0.27, 0);
  stageGroups[15].add(bellPivot);

  // Ornate wrought-iron sunburst finial crowning the espadaña apex
  const finialG = new THREE.Group();
  finialG.position.set(0, 4.66, -0.82);
  addMesh(finialG, new THREE.CylinderGeometry(0.018, 0.024, 0.58, 6), ironMat, 0, 0.28, 0);
  addMesh(finialG, new THREE.BoxGeometry(0.38, 0.032, 0.032), ironMat, 0, 0.38, 0);
  addMesh(finialG, new THREE.TorusGeometry(0.11, 0.016, 5, 10), ironMat, 0, 0.38, 0);
  addShaded(finialG, new THREE.OctahedronGeometry(0.065, 0), marigoldGold, {
    y: 0.6,
    roughness: 0.35,
    metalness: 0.55,
    seed: 2185,
  });
  stageGroups[15].add(finialG);

  // =========================================================================
  // EMBELLISHMENT [0]: Landscape — Marigold Flower Beds, Talavera Urns & Agave Pots
  // =========================================================================
  // Lush faceted cempasúchil (marigold) clusters carpeting all 3 ofrenda tiers & courtyard
  const marigoldSpots: [number, number, number, number][] = [
    [-1.12, 0.84, 1.05, 0.22],
    [-0.64, 0.84, 1.16, 0.19],
    [0.64, 0.84, 1.16, 0.19],
    [1.12, 0.84, 1.05, 0.22],
    [-0.86, 1.16, 0.72, 0.18],
    [0.86, 1.16, 0.72, 0.18],
    [-0.52, 1.48, 0.38, 0.16],
    [0.52, 1.48, 0.38, 0.16],
    [-1.24, 0.54, 1.62, 0.24],
    [1.24, 0.54, 1.62, 0.24],
    [-1.92, 0.48, -0.05, 0.22],
    [1.92, 0.48, -0.05, 0.22],
  ];
  marigoldSpots.forEach(([mx, my, mz, mr], idx) => {
    const clusterGeo = displaceWatertight(new THREE.IcosahedronGeometry(mr, 1), {
      ampX: mr * 0.22,
      ampY: mr * 0.18,
      ampZ: mr * 0.22,
      seed: 2210 + idx,
    });
    const m = addShaded(
      embellishmentGroups[0],
      clusterGeo,
      idx % 3 === 0 ? marigoldGold : marigold,
      { x: mx, y: my, z: mz, jitter: 0.06, seed: 2230 + idx },
    );
    m.scale.y = 0.68;
  });

  // Cobalt-and-gold ceramic Talavera urns filled with cempasúchil
  const talaveraUrnGeo = loftProfile(
    [
      { y: 0, rx: 0.085, rz: 0.085 },
      { y: 0.14, rx: 0.17, rz: 0.17 },
      { y: 0.26, rx: 0.11, rz: 0.11 },
      { y: 0.34, rx: 0.145, rz: 0.145 },
    ],
    8,
  );
  for (const [ux, uy, uz] of [
    [-1.12, 0.46, 1.98],
    [1.12, 0.46, 1.98],
    [-1.72, 0.88, 0.34],
    [1.72, 0.88, 0.34],
  ]) {
    addShaded(embellishmentGroups[0], talaveraUrnGeo.clone(), talaveraCobalt, {
      x: ux,
      y: uy,
      z: uz,
      roughness: 0.45,
      metalness: 0.12,
      seed: 2260,
    });
    addShaded(embellishmentGroups[0], new THREE.DodecahedronGeometry(0.14, 0), marigold, {
      x: ux,
      y: uy + 0.38,
      z: uz,
      seed: 2264,
    });
  }

  // Desert agave pots & prickly pear courtyard planters
  const addAgavePot = (x: number, y: number, z: number, seedBase: number) => {
    addShaded(embellishmentGroups[0], new THREE.CylinderGeometry(0.18, 0.13, 0.22, 7), terracotta, {
      x,
      y: y + 0.11,
      z,
      seed: seedBase,
    });
    for (let l = 0; l < 8; l++) {
      const a = (l / 8) * Math.PI * 2;
      const leafG = new THREE.Group();
      leafG.position.set(x, y + 0.22, z);
      leafG.rotation.y = a;
      addShaded(leafG, new THREE.ConeGeometry(0.055, 0.36, 4), l % 2 === 0 ? 0x3b8c7c : 0x4ea38e, {
        y: 0.14,
        z: 0.11,
        rx: 0.72,
        seed: seedBase + 2 + l,
      });
      embellishmentGroups[0].add(leafG);
    }
  };
  addAgavePot(-2.24, 0.14, 1.38, 2270);
  addAgavePot(2.24, 0.14, 1.38, 2282);
  addCactusProp(embellishmentGroups[0], -2.35, 0.14, -0.82, {
    scale: 0.78,
    style: 'prickly',
    color: 0x468854,
    flowerColor: fiestaMagenta,
    seed: 2295,
  });
  addCactusProp(embellishmentGroups[0], 2.35, 0.14, -0.82, {
    scale: 0.72,
    rotY: 1.4,
    style: 'prickly',
    color: 0x3f7d4c,
    flowerColor: marigold,
    seed: 2299,
  });

  // =========================================================================
  // EMBELLISHMENT [1]: Atmospheric Light — 3 Tiers of Votive Candles & Arch Lantern
  // =========================================================================
  const candleGroups: THREE.Group[] = [
    // Tier 1 votive candle row
    addDiyaCluster(embellishmentGroups[1], {
      x: 0,
      y: 0.8,
      z: 1.3,
      count: 7,
      radius: 1.05,
      layout: 'line',
      clayColor: stuccoCream,
      flameColor: marigoldGold,
      scale: 0.76,
      seed: 2310,
    }),
    // Tier 2 votive candle row
    addDiyaCluster(embellishmentGroups[1], {
      x: 0,
      y: 1.12,
      z: 0.9,
      count: 5,
      radius: 0.74,
      layout: 'line',
      clayColor: stuccoCream,
      flameColor: 0xffd25e,
      scale: 0.74,
      seed: 2320,
    }),
    // Tier 3 altar crown candles
    addDiyaCluster(embellishmentGroups[1], {
      x: 0,
      y: 1.44,
      z: 0.48,
      count: 4,
      radius: 0.48,
      layout: 'line',
      clayColor: marigoldGold,
      flameColor: 0xffe07d,
      scale: 0.72,
      seed: 2330,
    }),
  ];

  // Cozy hanging archway brass lantern
  const archLantern = addGlowingLantern(embellishmentGroups[1], {
    x: 0,
    y: 2.26,
    z: -0.78,
    scale: 0.92,
    style: 'brass',
    color: 0xffcb5c,
    frameColor: wroughtIron,
    cordLength: 0.2,
    seed: 2340,
  });

  // Soft warm amber candlelight glow beam embracing the ofrenda
  const beam = createVolumetricBeam({
    topRadius: 0.24,
    bottomRadius: 1.15,
    height: 2.25,
    radialSegs: 12,
    color: 0xffb84d,
    opacity: 0.16,
  });
  const ofrendaBeam = addMesh(
    embellishmentGroups[1],
    beam.geometry,
    beam.material,
    0,
    1.85,
    0.08,
    false,
    false,
  );

  // =========================================================================
  // EMBELLISHMENT [2]: Living Motion — Colorful Papel Picado Banners & Marigold Petals
  // =========================================================================
  const papelPalette = [fiestaMagenta, marigold, turquoise, talaveraCobalt, marigoldGold];
  const papelFlags = [
    ...addBannerString(embellishmentGroups[2], {
      from: [-1.06, 2.74, -0.58],
      to: [-1.76, 2.62, 1.62],
      sag: 0.26,
      count: 7,
      colors: papelPalette,
      style: 'papel',
      size: 0.2,
      cordColor: wroughtIron,
      seed: 2400,
    }),
    ...addBannerString(embellishmentGroups[2], {
      from: [1.06, 2.74, -0.58],
      to: [1.76, 2.62, 1.62],
      sag: 0.26,
      count: 7,
      colors: [turquoise, fiestaMagenta, marigoldGold, marigold, talaveraCobalt],
      style: 'papel',
      size: 0.2,
      cordColor: wroughtIron,
      seed: 2415,
    }),
    ...addBannerString(embellishmentGroups[2], {
      from: [-1.76, 2.58, 1.62],
      to: [1.76, 2.58, 1.62],
      sag: 0.34,
      count: 9,
      colors: papelPalette,
      style: 'papel',
      size: 0.21,
      cordColor: wroughtIron,
      seed: 2430,
    }),
  ];

  // Drifting luminous orange marigold petals
  const petalsHandle = addDriftingParticles(embellishmentGroups[2], {
    count: 20,
    kind: 'petal',
    colors: [marigold, marigoldGold, 0xff7b29],
    spread: 3.2,
    minY: 0.5,
    maxY: 4.1,
    size: 0.068,
    seed: 2450,
  });

  // =========================================================================
  // EMBELLISHMENT [3]: Radiant Crown — Monarch-Gold Motes & Twilight Dusk Clouds
  // =========================================================================
  const monarchMotes = addDriftingParticles(embellishmentGroups[3], {
    count: 16,
    kind: 'mote',
    colors: [0xff9e2c, marigoldGold, 0xff6b24],
    spread: 3.1,
    minY: 1.5,
    maxY: 5.2,
    size: 0.064,
    seed: 2470,
  });
  const duskClouds = [
    addSculptedCloud(embellishmentGroups[3], -2.55, 4.15, -1.55, 0.76, 0x6f4d85, 2480),
    addSculptedCloud(embellishmentGroups[3], 2.65, 4.45, -1.4, 0.68, 0x8c5684, 2488),
    addSculptedCloud(embellishmentGroups[3], 0.15, 5.15, -2.05, 0.56, 0xa8687c, 2496),
  ];
  const cloudBases = duskClouds.map((c) => c.position.clone());

  // Subtle glowing twilight sky stars above the espadaña
  const starMat = emissiveGlow(0xffe294, 1.35);
  const duskStars: THREE.Mesh[] = [];
  for (const [sx, sy, sz] of [
    [-1.45, 5.15, -1.5],
    [1.52, 5.28, -1.4],
    [0.0, 5.58, -1.15],
  ]) {
    const st = addMesh(
      embellishmentGroups[3],
      new THREE.OctahedronGeometry(0.065, 0),
      starMat,
      sx,
      sy,
      sz,
      false,
      false,
    );
    duskStars.push(st);
  }

  // Collect votive candle flames for animation
  const allFlames: THREE.Mesh[] = [];
  for (const cg of candleGroups) {
    const fl = (cg.userData as { flames?: THREE.Mesh[] }).flames;
    if (fl) allFlames.push(...fl);
  }

  return {
    root,
    islandGroup,
    blueprintGroup,
    stageGroups,
    embellishmentGroups,
    hearthLight,
    atmosphere,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      // Gentle sanctuary bell sway
      bellPivot.rotation.z = Math.sin(elapsed * 1.45) * 0.12;

      // Cozy archway lantern pendulum sway
      archLantern.rotation.z = Math.sin(elapsed * 1.8) * 0.08;
      archLantern.rotation.x = Math.cos(elapsed * 1.35) * 0.05;

      // Warm votive candle flame flicker
      allFlames.forEach((f, idx) => {
        const phase = ((f.userData as { phase?: number }).phase ?? 0) + idx * 0.4;
        f.scale.set(0.68, 1.45 + Math.sin(elapsed * 6.0 + phase) * 0.24, 0.68);
        f.rotation.y = elapsed * 1.5 + phase;
      });
      ofrendaBeam.rotation.y = elapsed * 0.12;
      (ofrendaBeam.material as THREE.MeshBasicMaterial).opacity =
        0.13 + Math.sin(elapsed * 1.6) * 0.03;

      // Joyful papel picado breeze flutter
      papelFlags.forEach((flag) => {
        const phase = (flag.userData as { phase?: number }).phase ?? 0;
        flag.rotation.x = Math.sin(elapsed * 3.1 + phase) * 0.22;
      });

      // Drifting orange marigold petals
      for (const p of petalsHandle.particles) {
        const span = 3.6;
        const dropY = 4.1 - ((4.1 - p.baseY + elapsed * p.speed * 0.4) % span);
        p.mesh.position.set(
          p.baseX + Math.sin(elapsed * 1.1 + p.phase) * 0.26,
          dropY,
          p.baseZ + Math.cos(elapsed * 0.9 + p.phase) * 0.22,
        );
        p.mesh.rotation.set(
          elapsed * p.spinSpeed * 0.7,
          elapsed * p.spinSpeed,
          Math.sin(elapsed + p.phase) * 0.5,
        );
      }

      // Monarch-colored ascending motes
      for (const m of monarchMotes.particles) {
        m.mesh.position.set(
          m.baseX + Math.cos(elapsed * 0.75 + m.phase) * 0.28,
          m.baseY + Math.sin(elapsed * m.speed + m.phase) * 0.3,
          m.baseZ + Math.sin(elapsed * 0.65 + m.phase) * 0.28,
        );
        m.mesh.rotation.y = elapsed * m.spinSpeed;
      }

      duskClouds.forEach((c, idx) => {
        const b = cloudBases[idx];
        c.position.x = b.x + Math.sin(elapsed * 0.3 + idx * 2.1) * 0.24;
        c.position.y = b.y + Math.cos(elapsed * 0.48 + idx) * 0.07;
      });
      duskStars.forEach((st, idx) => {
        const s = 0.85 + Math.sin(elapsed * 2.8 + idx * 1.7) * 0.28;
        st.scale.setScalar(s);
        st.rotation.y = elapsed * 0.9 + idx;
      });

      // Calibrated warm votive hearth glow
      if (structuralStage < 8 && embellishmentTier < 2) {
        hearthLight.intensity = 0;
      } else {
        const boost = embellishmentTier >= 2 ? 0.35 : 0;
        hearthLight.intensity = Math.min(
          1.8,
          Math.max(0.2, 1.05 + boost + Math.sin(elapsed * 3.0) * 0.15),
        );
      }
    },
  };
}
