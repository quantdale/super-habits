import * as THREE from 'three';
import {
  addBambooCluster,
  addBalustrade,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBridgeArch,
  addCarvedStairs,
  addDriftingParticles,
  addGlowingLantern,
  addGoldenMotes,
  addLotusCluster,
  addMesh,
  addPagodaRoof,
  addSakuraTree,
  addSculptedCloud,
  addShaded,
  addWaterPool,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * DAY 21 — PAGODA TEA GARDEN (Three-Tiered Japanese Wooden Pagoda & Vermilion Bridge, Kyoto)
 *
 * Tranquil jade koi pond island, curved vermilion lacquered drum bridge, carved stone
 * ishigaki plinth & shoji-screen tea hall base, three diminishing wooden pagoda stories
 * with crimson pillars, bracket eaves, sweeping jade-slate upturned roofs, hanging red
 * corner wind-chime lanterns, and a tall golden ringed sorin spire.
 */
export function buildDay21Pagoda(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xf4eef2,
      goldenBg: 0xf9dfd6,
      twilightBg: 0x221b33,
      darkBg: 0x151223,
      sunColor: 0xfff2e8,
      hemiSky: 0xffeef4,
      hemiGround: 0x577561,
    },
    {
      color: 0xffb85c,
      intensity: 0,
      distance: 7.4,
      decay: 1.55,
      x: -0.42,
      y: 1.85,
      z: 0.38,
    },
  );

  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  // Cohesive Kyoto mineral palette
  const jadeRoof = 0x25745c;
  const vermilion = 0xcf4535;
  const darkWood = 0x432f24;
  const warmWood = 0x6b4b38;
  const stoneLight = 0xcfc8b9;
  const stoneDark = 0x89847a;
  const shojiCream = 0xf2ead7;
  const brass = 0xdfa73c;

  const woodMat = matte(darkWood, 0.85, 0.04);
  const brassMat = matte(brass, 0.36, 0.58);

  // Pagoda center offset so the jade koi pond & vermilion bridge shine in front-right
  const px = -0.46;
  const pz = -0.44;

  // --- ISLAND & JADE KOI POND ---
  buildSculptedIsland(islandGroup, {
    topColor: 0x65966d,
    rimColor: 0x4b7455,
    rockColor: 0x5e6b64,
    deepRockColor: 0x47524c,
    radius: 3.38,
    depth: 1.68,
    sides: 11,
    cragginess: 0.2,
    seed: 2101,
  });

  // Recessed shimmering jade koi pond
  const pondX = 1.04;
  const pondZ = 1.04;
  const pondPool = addWaterPool(islandGroup, {
    x: pondX,
    y: 0.09,
    z: pondZ,
    width: 2.38,
    depth: 2.18,
    shape: 'round',
    waterColor: 0x289398,
    copingColor: stoneDark,
    basinColor: 0x1a545b,
    copingHeight: 0.09,
    seed: 2105,
  });

  // Miniature low-poly koi circling beneath the water surface
  const koiOrbit = new THREE.Group();
  koiOrbit.position.set(pondX, 0.175, pondZ);
  const koiColors = [0xf2643b, 0xfaf3e3, 0xf59d31];
  koiColors.forEach((col, i) => {
    const a = (i / koiColors.length) * Math.PI * 2;
    const r = 0.46 + (i % 2) * 0.24;
    const koi = new THREE.Group();
    koi.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    koi.rotation.y = -a;
    const body = addMesh(
      koi,
      new THREE.ConeGeometry(0.048, 0.2, 4),
      matte(col, 0.65, 0.05),
      0,
      0,
      0,
      false,
      false,
    );
    body.rotation.x = Math.PI / 2;
    koiOrbit.add(koi);
  });
  islandGroup.add(koiOrbit);

  // --- CUSTOM BLUEPRINT WIREFRAME ---
  addBlueprintBox(blueprintGroup, 2.38, 1.02, 2.38, px, 0.98, pz, 0xd9467c);
  addBlueprintBox(blueprintGroup, 1.82, 0.84, 1.82, px, 2.38, pz, 0xd9467c);
  addBlueprintBox(blueprintGroup, 1.28, 0.68, 1.28, px, 3.54, pz, 0xd9467c);
  addBlueprintCone(blueprintGroup, 0.26, 1.12, 6, px, 4.86, pz, 0xd9467c);
  addBlueprintBox(blueprintGroup, 1.7, 0.45, 0.68, pondX, 0.42, pondZ, 0xd9467c);

  // =========================================================================
  // STAGES 0..3 — FOUNDATION, STONE PLINTH, VERMILION BRIDGE & TORII ENTRY
  // =========================================================================

  // Stage 0: Battered sloped granite ishigaki plinth base
  const ishiGeo = loftProfile(
    [
      { y: 0.1, rx: 1.84, rz: 1.84 },
      { y: 0.48, rx: 1.62, rz: 1.62 },
    ],
    4,
    { angleOffset: Math.PI / 4 },
  );
  addShaded(stageGroups[0], ishiGeo, stoneLight, {
    x: px,
    z: pz,
    jitter: 0.042,
    aoBottom: 0.16,
    seed: 2110,
  });
  addBeveledBlock(stageGroups[0], 2.34, 0.09, 2.34, stoneDark, px, 0.51, pz, {
    bevel: 0.018,
    seed: 2111,
  });

  // Stage 1: Carved stone approach stairs & granite paving slabs
  addCarvedStairs(stageGroups[1], {
    steps: 4,
    width: 0.78,
    totalHeight: 0.42,
    totalDepth: 0.62,
    color: stoneLight,
    cheekColor: stoneDark,
    x: px,
    y: 0.12,
    z: pz + 1.44,
    seed: 2115,
  });
  addBeveledBlock(stageGroups[1], 0.92, 0.06, 0.52, stoneLight, px, 0.14, pz + 1.98, {
    bevel: 0.012,
    seed: 2116,
  });
  // Corner stone plinth cap piers
  for (const [cx, cz] of [
    [-1.12, -1.12],
    [1.12, -1.12],
    [-1.12, 1.12],
    [1.12, 1.12],
  ]) {
    addBeveledBlock(stageGroups[1], 0.24, 0.12, 0.24, stoneDark, px + cx, 0.56, pz + cz, {
      bevel: 0.014,
      seed: 2118,
    });
  }

  // Stage 2: Curved vermilion lacquered drum bridge spanning the koi pond
  addBridgeArch(stageGroups[2], {
    x: pondX,
    y: 0.16,
    z: pondZ,
    rotY: -0.62,
    span: 2.08,
    width: 0.68,
    archHeight: 0.38,
    style: 'timber',
    deckColor: warmWood,
    railColor: vermilion,
    accentColor: brass,
    steps: 9,
    seed: 2120,
  });

  // Stage 3: Dark-timber engawa veranda deck + traditional vermilion Torii gate
  addBeveledBlock(stageGroups[3], 2.16, 0.08, 2.16, darkWood, px, 0.58, pz, {
    bevel: 0.014,
    seed: 2125,
  });
  const torii = new THREE.Group();
  torii.position.set(-1.12, 0.12, 2.06);
  torii.rotation.y = 0.24;
  for (const sx of [-0.42, 0.42]) {
    addShaded(torii, new THREE.CylinderGeometry(0.082, 0.1, 0.16, 6), stoneDark, {
      x: sx,
      y: 0.08,
      seed: 2126,
    });
    addShaded(torii, new THREE.CylinderGeometry(0.054, 0.068, 1.12, 6), vermilion, {
      x: sx,
      y: 0.68,
      rz: sx > 0 ? 0.04 : -0.04,
      seed: 2127,
    });
  }
  addBeveledBlock(torii, 1.16, 0.072, 0.08, vermilion, 0, 1.0, 0, { bevel: 0.01, seed: 2128 });
  addBeveledBlock(torii, 0.14, 0.21, 0.06, darkWood, 0, 1.14, 0.02, { bevel: 0.008, seed: 2129 });
  addBeveledBlock(torii, 1.4, 0.09, 0.14, vermilion, 0, 1.26, 0, { bevel: 0.012, seed: 2130 });
  addBeveledBlock(torii, 1.48, 0.055, 0.16, darkWood, 0, 1.33, 0, { bevel: 0.01, seed: 2131 });
  stageGroups[3].add(torii);

  // =========================================================================
  // STAGES 4..7 — GROUND TEA HALL, KUMIKO LATTICE, BRACKETS & FIRST ROOF
  // =========================================================================

  // Stage 4: Ground shoji tea hall core & vermilion perimeter columns
  addBeveledBlock(stageGroups[4], 1.56, 0.96, 1.56, shojiCream, px, 1.08, pz, {
    bevel: 0.012,
    seed: 2135,
  });
  for (const [cx, cz] of [
    [-0.84, -0.84],
    [0.84, -0.84],
    [-0.84, 0.84],
    [0.84, 0.84],
  ]) {
    addBeveledBlock(stageGroups[4], 0.16, 1.04, 0.16, vermilion, px + cx, 1.1, pz + cz, {
      bevel: 0.015,
      seed: 2136,
    });
  }
  // Intermediate facade pillars
  for (const [cx, cz] of [
    [0, -0.84],
    [0, 0.84],
    [-0.84, 0],
    [0.84, 0],
  ]) {
    addBeveledBlock(stageGroups[4], 0.1, 1.0, 0.1, vermilion, px + cx, 1.08, pz + cz, {
      bevel: 0.01,
      seed: 2138,
    });
  }

  // Stage 5: Kumiko dark-wood shoji lattice grilles on all 4 facades
  for (let side = 0; side < 4; side++) {
    const face = new THREE.Group();
    face.position.set(px, 1.08, pz);
    face.rotation.y = (side * Math.PI) / 2;
    addMesh(face, new THREE.BoxGeometry(1.66, 0.075, 0.06), woodMat, 0, -0.46, 0.79);
    addMesh(face, new THREE.BoxGeometry(1.66, 0.075, 0.06), woodMat, 0, 0.46, 0.79);
    for (const bx of [-0.46, -0.22, 0.22, 0.46]) {
      addMesh(face, new THREE.BoxGeometry(0.036, 0.92, 0.042), woodMat, bx, 0, 0.79, false, false);
    }
    for (const by of [-0.14, 0.16]) {
      addMesh(face, new THREE.BoxGeometry(1.56, 0.032, 0.04), woodMat, 0, by, 0.79, false, false);
    }
    stageGroups[5].add(face);
  }

  // Stage 6: Engawa balustrades & sculpted tokyō bracket eaves supporting first roof
  addBalustrade(stageGroups[6], {
    length: 2.04,
    height: 0.24,
    color: vermilion,
    trimColor: darkWood,
    x: px,
    y: 0.62,
    z: pz - 1.02,
    posts: 6,
    seed: 2142,
  });
  addBalustrade(stageGroups[6], {
    length: 2.04,
    height: 0.24,
    color: vermilion,
    trimColor: darkWood,
    x: px - 1.02,
    y: 0.62,
    z: pz,
    rotY: Math.PI / 2,
    posts: 6,
    seed: 2143,
  });
  addBalustrade(stageGroups[6], {
    length: 2.04,
    height: 0.24,
    color: vermilion,
    trimColor: darkWood,
    x: px + 1.02,
    y: 0.62,
    z: pz,
    rotY: Math.PI / 2,
    posts: 6,
    seed: 2144,
  });
  // Stepped tokyō bracket blocks at the top of the ground columns
  for (const [bx, bz] of [
    [-0.84, -0.84],
    [0.84, -0.84],
    [-0.84, 0.84],
    [0.84, 0.84],
    [0, -0.84],
    [0, 0.84],
    [-0.84, 0],
    [0.84, 0],
  ]) {
    addBeveledBlock(stageGroups[6], 0.24, 0.09, 0.24, darkWood, px + bx, 1.56, pz + bz, {
      bevel: 0.01,
      seed: 2146,
    });
  }

  // Stage 7: First sweeping concave upturned jade-slate pagoda roof
  addPagodaRoof(stageGroups[7], {
    x: px,
    y: 1.54,
    z: pz,
    width: 2.74,
    height: 0.72,
    roofColor: jadeRoof,
    woodColor: darkWood,
    trimColor: vermilion,
    seed: 2150,
  });

  // =========================================================================
  // STAGES 8..11 — SECOND & THIRD PAGODA STORIES, BALCONIES & SECOND ROOF
  // =========================================================================

  // Stage 8: Second-story gallery deck, core walls & crimson pillars
  addBeveledBlock(stageGroups[8], 1.62, 0.085, 1.62, darkWood, px, 2.18, pz, {
    bevel: 0.012,
    seed: 2155,
  });
  addBeveledBlock(stageGroups[8], 1.18, 0.78, 1.18, shojiCream, px, 2.58, pz, {
    bevel: 0.01,
    seed: 2156,
  });
  for (const [cx, cz] of [
    [-0.63, -0.63],
    [0.63, -0.63],
    [-0.63, 0.63],
    [0.63, 0.63],
  ]) {
    addBeveledBlock(stageGroups[8], 0.13, 0.82, 0.13, vermilion, px + cx, 2.58, pz + cz, {
      bevel: 0.012,
      seed: 2158,
    });
  }

  // Stage 9: Second-story wrap-around vermilion balcony rails & kumiko bars
  for (let side = 0; side < 4; side++) {
    const face = new THREE.Group();
    face.position.set(px, 2.58, pz);
    face.rotation.y = (side * Math.PI) / 2;
    addMesh(face, new THREE.BoxGeometry(1.22, 0.055, 0.045), woodMat, 0, -0.36, 0.61);
    addMesh(face, new THREE.BoxGeometry(1.22, 0.055, 0.045), woodMat, 0, 0.36, 0.61);
    for (const bx of [-0.32, 0, 0.32]) {
      addMesh(face, new THREE.BoxGeometry(0.032, 0.72, 0.036), woodMat, bx, 0, 0.61, false, false);
    }
    stageGroups[9].add(face);

    const railAngle = (side * Math.PI) / 2;
    addBalustrade(stageGroups[9], {
      length: 1.54,
      height: 0.2,
      color: vermilion,
      trimColor: darkWood,
      x: px + Math.sin(railAngle) * 0.77,
      y: 2.22,
      z: pz + Math.cos(railAngle) * 0.77,
      rotY: railAngle,
      posts: 5,
      seed: 2160 + side,
    });
  }

  // Stage 10: Second sweeping concave upturned jade-slate pagoda roof
  addPagodaRoof(stageGroups[10], {
    x: px,
    y: 2.94,
    z: pz,
    width: 2.16,
    height: 0.62,
    roofColor: jadeRoof,
    woodColor: darkWood,
    trimColor: vermilion,
    seed: 2166,
  });

  // Stage 11: Third-story sanctuary chamber, slender crimson pillars & upper veranda rail
  addBeveledBlock(stageGroups[11], 1.12, 0.075, 1.12, darkWood, px, 3.46, pz, {
    bevel: 0.01,
    seed: 2170,
  });
  addBeveledBlock(stageGroups[11], 0.82, 0.64, 0.82, shojiCream, px, 3.8, pz, {
    bevel: 0.01,
    seed: 2171,
  });
  for (const [cx, cz] of [
    [-0.43, -0.43],
    [0.43, -0.43],
    [-0.43, 0.43],
    [0.43, 0.43],
  ]) {
    addBeveledBlock(stageGroups[11], 0.095, 0.66, 0.095, vermilion, px + cx, 3.8, pz + cz, {
      bevel: 0.008,
      seed: 2172,
    });
  }
  for (let side = 0; side < 4; side++) {
    const face = new THREE.Group();
    face.position.set(px, 3.8, pz);
    face.rotation.y = (side * Math.PI) / 2;
    addMesh(face, new THREE.BoxGeometry(0.84, 0.045, 0.04), woodMat, 0, 0.3, 0.42);
    addMesh(face, new THREE.BoxGeometry(0.03, 0.58, 0.035), woodMat, 0, 0, 0.42, false, false);
    stageGroups[11].add(face);
  }

  // =========================================================================
  // STAGES 12..15 — THIRD ROOF, HANGING LANTERNS & GOLDEN RINGED SORIN SPIRE
  // =========================================================================

  // Stage 12: Third sweeping crown upturned jade-slate pagoda roof
  addPagodaRoof(stageGroups[12], {
    x: px,
    y: 4.1,
    z: pz,
    width: 1.6,
    height: 0.56,
    roofColor: jadeRoof,
    woodColor: darkWood,
    trimColor: vermilion,
    seed: 2176,
  });

  // Stage 13: Hanging red corner wind-chime paper lanterns beneath 2nd & 3rd roof corners
  const hangingLanterns: THREE.Group[] = [];
  for (const [cx, cz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    const ln2 = addGlowingLantern(stageGroups[13], {
      x: px + cx * 1.06,
      y: 3.08,
      z: pz + cz * 1.06,
      scale: 0.72,
      style: 'paper',
      color: 0xff6247,
      frameColor: darkWood,
      cordLength: 0.16,
      hasTassel: true,
      seed: 2180,
    });
    hangingLanterns.push(ln2);
    const ln3 = addGlowingLantern(stageGroups[13], {
      x: px + cx * 0.78,
      y: 4.22,
      z: pz + cz * 0.78,
      scale: 0.58,
      style: 'paper',
      color: 0xff704f,
      frameColor: darkWood,
      cordLength: 0.14,
      hasTassel: true,
      seed: 2184,
    });
    hangingLanterns.push(ln3);
  }

  // Stage 14: Cast-bronze roban dew basin, fukubachi bowl & central golden sorin mast
  addBeveledBlock(stageGroups[14], 0.36, 0.1, 0.36, brass, px, 4.68, pz, {
    bevel: 0.015,
    roughness: 0.36,
    metalness: 0.58,
    seed: 2188,
  });
  addShaded(stageGroups[14], new THREE.CylinderGeometry(0.14, 0.2, 0.12, 8), brass, {
    x: px,
    y: 4.78,
    z: pz,
    roughness: 0.36,
    metalness: 0.6,
    seed: 2189,
  });
  addMesh(
    stageGroups[14],
    new THREE.CylinderGeometry(0.03, 0.056, 1.06, 8),
    brassMat,
    px,
    5.32,
    pz,
  );

  // Stage 15: Sacred golden sorin kurin rings, flame finial & jewel tip
  for (let r = 0; r < 6; r++) {
    const ringR = 0.125 - r * 0.012;
    const torus = addMesh(
      stageGroups[15],
      new THREE.TorusGeometry(ringR, 0.016, 4, 10),
      brassMat,
      px,
      4.95 + r * 0.115,
      pz,
    );
    torus.rotation.x = Math.PI / 2;
  }
  // Openwork bronze suien flame fins & radiant hōju lotus jewel
  addBeveledBlock(stageGroups[15], 0.18, 0.12, 0.03, brass, px, 5.7, pz, {
    bevel: 0.006,
    roughness: 0.34,
    metalness: 0.62,
    seed: 2192,
  });
  addBeveledBlock(stageGroups[15], 0.03, 0.12, 0.18, brass, px, 5.7, pz, {
    bevel: 0.006,
    roughness: 0.34,
    metalness: 0.62,
    seed: 2193,
  });
  addMesh(
    stageGroups[15],
    new THREE.OctahedronGeometry(0.12, 0),
    emissiveGlow(0xffe184, 1.3),
    px,
    5.9,
    pz,
    false,
    false,
  );

  // =========================================================================
  // EMBELLISHMENTS 0..3 — LANDSCAPE, LIGHT, LIVING MOTION & RADIANT CROWN
  // =========================================================================

  // [0] Landscape: Blooming sakura tree, zen bamboo clusters, stepping stones, lotus & stone toro lantern
  addSakuraTree(embellishmentGroups[0], 1.72, 0.12, -0.88, {
    scale: 1.38,
    lean: -0.34,
    rotY: 0.4,
    seed: 2195,
  });
  addBambooCluster(embellishmentGroups[0], -2.14, 0.12, 0.86, {
    scale: 1.08,
    stalks: 6,
    height: 1.85,
    seed: 2198,
  });
  addBambooCluster(embellishmentGroups[0], -1.86, 0.12, -1.58, {
    scale: 1.14,
    stalks: 5,
    height: 1.95,
    seed: 2201,
  });

  // Mossy tobi-ishi stepping stones winding from the Torii gate to the stairs
  for (const [sx, sz, sr] of [
    [-0.96, 1.62, 0.17],
    [-0.7, 1.34, 0.15],
    [-0.48, 1.06, 0.16],
    [0.05, 1.68, 0.14],
  ] as const) {
    addShaded(
      embellishmentGroups[0],
      new THREE.CylinderGeometry(sr, sr * 1.08, 0.055, 7),
      stoneLight,
      {
        x: sx,
        y: 0.14,
        z: sz,
        seed: 2205,
      },
    );
  }

  // Carved stone Tōrō garden lantern beside the pond
  const toro = new THREE.Group();
  toro.position.set(2.26, 0.12, 0.14);
  addShaded(toro, new THREE.CylinderGeometry(0.12, 0.16, 0.14, 6), stoneDark, {
    y: 0.07,
    seed: 2208,
  });
  addShaded(toro, new THREE.CylinderGeometry(0.068, 0.08, 0.34, 6), stoneLight, {
    y: 0.31,
    seed: 2209,
  });
  addShaded(toro, new THREE.CylinderGeometry(0.16, 0.11, 0.08, 6), stoneDark, {
    y: 0.5,
    seed: 2210,
  });
  addShaded(toro, new THREE.CylinderGeometry(0.09, 0.09, 0.14, 6), stoneLight, {
    y: 0.6,
    seed: 2211,
  });
  addShaded(toro, new THREE.ConeGeometry(0.24, 0.16, 6), stoneDark, { y: 0.74, seed: 2212 });
  embellishmentGroups[0].add(toro);

  // Floating lotus blossoms & lily pads on the koi pond
  addLotusCluster(embellishmentGroups[0], 1.64, 0.17, 1.66, {
    scale: 0.9,
    pads: 4,
    blossoms: 2,
    seed: 2215,
  });
  addLotusCluster(embellishmentGroups[0], 0.42, 0.17, 1.54, {
    scale: 0.78,
    pads: 3,
    blossoms: 1,
    seed: 2218,
  });

  // [1] Atmospheric Light & Beams: Warm glowing shoji screens + glowing toro firebox + volumetric lantern beam
  const shojiGlowMat = emissiveGlow(0xffd98a, 1.12);
  addMesh(
    embellishmentGroups[1],
    new THREE.BoxGeometry(1.59, 0.92, 1.59),
    shojiGlowMat,
    px,
    1.08,
    pz,
    false,
    false,
  );
  addMesh(
    embellishmentGroups[1],
    new THREE.BoxGeometry(1.2, 0.74, 1.2),
    shojiGlowMat,
    px,
    2.58,
    pz,
    false,
    false,
  );
  addMesh(
    embellishmentGroups[1],
    new THREE.BoxGeometry(0.84, 0.6, 0.84),
    shojiGlowMat,
    px,
    3.8,
    pz,
    false,
    false,
  );
  // Warm glowing stone lantern firebox
  addMesh(
    embellishmentGroups[1],
    new THREE.CylinderGeometry(0.096, 0.096, 0.13, 6),
    emissiveGlow(0xffcc66, 1.45),
    2.26,
    0.72,
    0.14,
    false,
    false,
  );
  const shojiBeam = createVolumetricBeam({
    topRadius: 0.34,
    bottomRadius: 1.58,
    height: 3.7,
    radialSegs: 12,
    color: 0xffd788,
    opacity: 0.17,
  });
  addMesh(
    embellishmentGroups[1],
    shojiBeam.geometry,
    shojiBeam.material,
    px,
    2.52,
    pz,
    false,
    false,
  );

  // [2] Living Motion: Drifting pink sakura petals & gently swaying bridge garden lanterns
  const petalDrift = addDriftingParticles(embellishmentGroups[2], {
    count: 20,
    kind: 'petal',
    spread: 3.1,
    minY: 0.35,
    maxY: 3.4,
    size: 0.068,
    seed: 2225,
  });
  const gardenLanterns: THREE.Group[] = [];
  for (const [lx, ly, lz] of [
    [-1.54, 1.38, 2.16],
    [-0.7, 1.38, 1.96],
  ] as const) {
    const gl = addGlowingLantern(embellishmentGroups[2], {
      x: lx,
      y: ly,
      z: lz,
      scale: 0.68,
      style: 'silk',
      color: 0xff6e54,
      frameColor: darkWood,
      cordLength: 0.14,
      seed: 2230,
    });
    gardenLanterns.push(gl);
  }

  // [3] Radiant Crown: Golden evening mist clouds & floating luminous golden motes
  const clouds = [
    addSculptedCloud(embellishmentGroups[3], -2.55, 4.18, -1.45, 0.78, 0xfaf0f2, 2235),
    addSculptedCloud(embellishmentGroups[3], 2.48, 3.72, -1.52, 0.68, 0xfbe8df, 2238),
    addSculptedCloud(embellishmentGroups[3], 0.35, 4.78, -2.18, 0.6, 0xfdebd6, 2241),
  ];
  const goldenMotes = addGoldenMotes(embellishmentGroups[3], 16, 0xffd78c, 3.2, 0.8, 5.1);

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      // Gentle koi pond shimmer & circling koi
      pondPool.position.y = 0.09 + Math.sin(elapsed * 1.55) * 0.012;
      koiOrbit.rotation.y = elapsed * 0.34;

      // Softly swaying corner pagoda lanterns & garden silk lanterns
      hangingLanterns.forEach((ln, i) => {
        ln.rotation.z = Math.sin(elapsed * 1.85 + i * 1.15) * 0.095;
        ln.rotation.x = Math.cos(elapsed * 1.45 + i * 0.8) * 0.05;
      });
      gardenLanterns.forEach((gl, i) => {
        gl.rotation.z = Math.sin(elapsed * 1.7 + i * 1.9) * 0.11;
      });

      // Drifting falling sakura petals
      petalDrift.particles.forEach((p, idx) => {
        const fall = 1 - ((elapsed * (0.14 + p.speed * 0.08) + idx * 0.06) % 1);
        p.mesh.position.y = 0.35 + fall * 3.05;
        p.mesh.position.x = p.baseX + Math.sin(elapsed * 1.2 + p.phase) * 0.32;
        p.mesh.position.z = p.baseZ + Math.cos(elapsed * 0.95 + p.phase) * 0.24;
        p.mesh.rotation.x = elapsed * 1.5 + p.phase;
        p.mesh.rotation.z = elapsed * p.spinSpeed;
      });

      // Floating golden evening clouds & luminous motes
      clouds.forEach((c, i) => {
        c.position.x += Math.sin(elapsed * 0.25 + i * 2.1) * 0.0005;
        c.position.y += Math.sin(elapsed * 0.65 + i * 1.6) * 0.0008;
      });
      goldenMotes.forEach((m) => {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(elapsed * d.speed + d.phase) * 0.2;
      });

      // Strict hearthLight invariant: 0 when structuralStage < 8 && embellishmentTier < 2; smoothly in (0, 1.8] when lit
      const isLit = structuralStage >= 8 || embellishmentTier >= 2;
      if (!isLit) {
        hearthLight.intensity = 0;
      } else {
        const stageProgress = Math.min(1, Math.max(0, (structuralStage - 7) / 9));
        const embBoost = embellishmentTier >= 2 ? 0.32 + (embellishmentTier - 2) * 0.14 : 0;
        const base = Math.max(0.42, 0.52 + stageProgress * 0.56 + embBoost);
        hearthLight.intensity = Math.min(1.8, Math.max(0.1, base + Math.sin(elapsed * 2.1) * 0.08));
      }
    },
  };
}
