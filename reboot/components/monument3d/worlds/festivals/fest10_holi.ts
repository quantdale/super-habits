import * as THREE from 'three';
import {
  addArchRow,
  addBalustrade,
  addBannerString,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addCarvedStairs,
  addCirclingBirds,
  addDriftingParticles,
  addGlowingLantern,
  addMesh,
  addPalmTree,
  addRibbedDome,
  addSculptedBroadTree,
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
  type MonumentAtmosphere,
} from '@/reboot/components/monument3d/archKit';
import { loftProfile } from '@/reboot/studio3d/sculptKit';

const ATMOSPHERE: MonumentAtmosphere = {
  dayBg: 0xffe5cc,
  goldenBg: 0xf4a988,
  twilightBg: 0x803d62,
  darkBg: 0x2c1630,
  sunColor: 0xffdf94,
  hemiSky: 0xffe8c2,
  hemiGround: 0x995346,
};

/**
 * Festival 10: Holi — Vasant Jharokha Haveli (Jaipur Honeycomb Courtyard)
 * Sunlit rose-sandstone courtyard terrace with central scalloped fountain, pink-sandstone
 * Rajasthani horseshoe-arch facade, faceted overhanging jharokha bay balconies, marigold
 * garlands, three unmistakable octagonal domed chhatri kiosks, gulal powder bowls & mist puffs.
 */
export function buildFestHoli(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(ATMOSPHERE, {
    color: 0xffca63,
    distance: 9.0,
    decay: 1.45,
    x: 0,
    y: 2.25,
    z: 0.35,
  });

  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  // Palette
  const roseSandstone = 0xe58c7c;
  const deepSandstone = 0xc4695a;
  const creamTrim = 0xf7e8d6;
  const marigoldSaffron = 0xf7b801;
  const gulalMagenta = 0xe6398e;
  const festivalTurquoise = 0x1ca39c;
  const gulalViolet = 0x9b5de5;
  const goldBrass = 0xe6b543;

  const goldMat = matte(goldBrass, 0.34, 0.58);
  const saffronMat = matte(marigoldSaffron, 0.68, 0.08);
  const magentaMat = matte(gulalMagenta, 0.65, 0.06);
  const turquoiseMat = matte(festivalTurquoise, 0.62, 0.08);

  // ---------- ISLAND: Sunlit Rose-Sandstone Courtyard Terrace Island ----------
  buildSculptedIsland(islandGroup, {
    topColor: 0xefc6b6,
    rimColor: 0xd48573,
    rockColor: 0x9c6558,
    deepRockColor: 0x72473d,
    radius: 3.45,
    depth: 1.7,
    sides: 12,
    cragginess: 0.18,
    seed: 1001,
  });

  // Inlaid Jaipur cream-sandstone geometric courtyard plaza carpet
  addBeveledBlock(islandGroup, 3.6, 0.04, 2.55, creamTrim, 0, 0.14, 0.85, {
    bevel: 0.008,
    seed: 1004,
  });

  // ---------- BLUEPRINT: Jaipur Honeycomb Haveli & 3 Chhatri Domes Wireframe ----------
  const bpColor = 0xe6398e;
  addBlueprintBox(blueprintGroup, 4.3, 1.35, 1.32, 0, 1.15, -1.15, bpColor);
  addBlueprintBox(blueprintGroup, 3.7, 1.25, 1.05, 0, 2.48, -1.18, bpColor);
  addBlueprintBox(blueprintGroup, 2.25, 0.9, 0.88, 0, 3.56, -1.2, bpColor);
  addBlueprintCylinder(blueprintGroup, 0.56, 0.56, 0.72, 8, 0, 4.38, -1.2, bpColor);
  addBlueprintCone(blueprintGroup, 0.64, 0.92, 8, 0, 5.2, -1.2, bpColor);
  addBlueprintCylinder(blueprintGroup, 0.38, 0.38, 0.56, 8, -1.48, 3.42, -1.18, bpColor);
  addBlueprintCone(blueprintGroup, 0.44, 0.68, 8, -1.48, 4.04, -1.18, bpColor);
  addBlueprintCylinder(blueprintGroup, 0.38, 0.38, 0.56, 8, 1.48, 3.42, -1.18, bpColor);
  addBlueprintCone(blueprintGroup, 0.44, 0.68, 8, 1.48, 4.04, -1.18, bpColor);

  // ---------- STAGES 0..3: Courtyard Plinth, Scalloped Garden Fountain, Steps, Arcade Base ----------

  // Stage 0: Sunlit stepped rose-sandstone haveli podium & courtyard terrace border
  addBeveledBlock(stageGroups[0], 4.65, 0.22, 1.68, deepSandstone, 0, 0.23, -1.15, {
    bevel: 0.025,
    seed: 1008,
  });
  addBeveledBlock(stageGroups[0], 4.38, 0.2, 1.44, roseSandstone, 0, 0.44, -1.15, {
    bevel: 0.02,
    seed: 1009,
  });
  // Flanking courtyard terrace arms
  for (const side of [-1, 1]) {
    addBeveledBlock(stageGroups[0], 0.88, 0.28, 1.95, roseSandstone, side * 1.88, 0.26, 0.42, {
      bevel: 0.02,
      seed: 1010 + side,
    });
  }

  // Stage 1: Central scalloped octagonal garden water-fountain with carved lotus spout
  addWaterPool(stageGroups[1], {
    x: 0,
    y: 0.14,
    z: 0.85,
    width: 1.56,
    depth: 1.56,
    shape: 'octagonal',
    waterColor: festivalTurquoise,
    copingColor: creamTrim,
    basinColor: 0x116661,
    copingHeight: 0.14,
    seed: 1014,
  });
  // Central carved sandstone tiered lotus fountain pedestal & turquoise water plume
  const fountGeo = loftProfile(
    [
      { y: 0, rx: 0.24, rz: 0.24 },
      { y: 0.18, rx: 0.12, rz: 0.12 },
      { y: 0.34, rx: 0.32, rz: 0.32 },
      { y: 0.42, rx: 0.16, rz: 0.16 },
      { y: 0.56, rx: 0.08, rz: 0.08 },
    ],
    8,
  );
  addShaded(stageGroups[1], fountGeo, creamTrim, { x: 0, y: 0.2, z: 0.85, seed: 1016 });
  addMesh(
    stageGroups[1],
    new THREE.OctahedronGeometry(0.11, 0),
    emissiveGlow(0x52e5dc, 0.9),
    0,
    0.84,
    0.85,
    false,
    false,
  );

  // Stage 2: Courtyard entrance stairs & carved rose-sandstone perimeter parapet curbs
  addCarvedStairs(stageGroups[2], {
    steps: 3,
    width: 1.24,
    totalHeight: 0.38,
    totalDepth: 0.54,
    color: creamTrim,
    cheekColor: deepSandstone,
    x: 0,
    y: 0.14,
    z: -0.18,
    hasCheeks: true,
    seed: 1020,
  });
  for (const side of [-1, 1]) {
    addBalustrade(stageGroups[2], {
      length: 1.25,
      height: 0.28,
      color: creamTrim,
      trimColor: roseSandstone,
      x: side * 1.48,
      y: 0.14,
      z: 2.1,
      rotY: side * -0.15,
      posts: 5,
      seed: 1024 + side,
    });
  }

  // Stage 3: Ground-floor palace masonry core & sandstone base moldings
  addBeveledBlock(stageGroups[3], 4.18, 1.26, 0.96, deepSandstone, 0, 1.17, -1.34, {
    bevel: 0.02,
    seed: 1028,
  });
  addBeveledBlock(stageGroups[3], 4.3, 0.08, 1.38, creamTrim, 0, 0.56, -1.15, {
    bevel: 0.012,
    seed: 1029,
  });

  // ---------- STAGES 4..7: Horseshoe-Arch Colonnade, Flanking Wings, Glowing Arches, Chhajja Cornice ----------

  // Stage 4: Main 5-bay Rajasthani pink-sandstone scalloped horseshoe-arch colonnade
  addArchRow(stageGroups[4], {
    x: 0,
    y: 0.58,
    z: -0.62,
    count: 5,
    bayWidth: 0.82,
    height: 1.28,
    depth: 0.26,
    archWidth: 0.56,
    archHeight: 0.96,
    style: 'horseshoe',
    color: roseSandstone,
    trimColor: creamTrim,
    pierColor: deepSandstone,
    includeCornice: true,
    seed: 1032,
  });

  // Stage 5: Left & right flanking courtyard horseshoe-arch wings creating an enclosing haveli court
  for (const side of [-1, 1]) {
    addArchRow(stageGroups[5], {
      x: side * 1.88,
      y: 0.4,
      z: 0.42,
      rotY: side * (-Math.PI / 2),
      count: 2,
      bayWidth: 0.86,
      height: 1.32,
      depth: 0.24,
      archWidth: 0.56,
      archHeight: 0.94,
      style: 'horseshoe',
      color: roseSandstone,
      trimColor: creamTrim,
      pierColor: deepSandstone,
      includeCornice: true,
      seed: 1038 + side,
    });
    // Back wall closure behind each courtyard wing
    addBeveledBlock(stageGroups[5], 0.22, 1.34, 1.72, deepSandstone, side * 2.18, 1.07, 0.42, {
      bevel: 0.018,
      seed: 1042 + side,
    });
  }

  // Stage 6: Glowing warm palace windows & colorful stained-glass lattice niches inside ground colonnade
  const windowColors = [0xffcf6e, 0xff8cb8, 0xffd97d, 0x6ce3dc, 0xffcf6e];
  for (let i = 0; i < 5; i++) {
    const wx = (i - 2) * 0.82;
    addWindow(stageGroups[6], {
      x: wx,
      y: 1.08,
      z: -0.84,
      w: 0.36,
      h: 0.58,
      glowColor: windowColors[i],
      frameColor: creamTrim,
      mullions: true,
    });
  }

  // Stage 7: Sculpted overhanging cream-sandstone drip-eave cornice (chhajja) & carved brackets
  addBeveledBlock(stageGroups[7], 4.46, 0.1, 1.56, creamTrim, 0, 1.92, -1.12, {
    bevel: 0.016,
    seed: 1048,
  });
  // Angled sandstone chhajja sun-shade slab projecting across the main facade
  addBeveledBlock(stageGroups[7], 4.42, 0.06, 0.34, roseSandstone, 0, 1.9, -0.34, {
    bevel: 0.01,
    rx: 0.38,
    seed: 1049,
  });
  for (let b = -4; b <= 4; b++) {
    addBeveledBlock(stageGroups[7], 0.07, 0.16, 0.22, creamTrim, b * 0.48, 1.82, -0.46, {
      bevel: 0.008,
      seed: 1052 + b,
    });
  }

  // ---------- STAGES 8..11: Faceted Jharokha Bay Balconies, Balustrades, Honeycomb Upper Story, Marigold Garlands ----------

  // Stage 8: Second-story pink-sandstone facade + 3 projecting faceted overhanging jharokha bay balconies
  addBeveledBlock(stageGroups[8], 3.86, 1.16, 1.12, roseSandstone, 0, 2.54, -1.18, {
    bevel: 0.022,
    seed: 1062,
  });
  // 3 unmistakable faceted semi-octagonal jharokha bay balconies projecting across the front facade!
  for (const jx of [-1.26, 0, 1.26]) {
    addJharokhaBalcony(stageGroups[8], {
      x: jx,
      y: 2.04,
      z: -0.52,
      scale: jx === 0 ? 1.08 : 0.92,
      wallColor: roseSandstone,
      trimColor: creamTrim,
      accentColor: jx === 0 ? marigoldSaffron : gulalMagenta,
      seed: 1065 + Math.round(jx * 10),
    });
  }

  // Stage 9: Carved cream-sandstone balustrades crowning both courtyard wings & side niches
  for (const side of [-1, 1]) {
    addBalustrade(stageGroups[9], {
      length: 1.66,
      height: 0.32,
      color: creamTrim,
      trimColor: roseSandstone,
      x: side * 1.98,
      y: 1.76,
      z: 0.42,
      rotY: side * (-Math.PI / 2),
      posts: 6,
      seed: 1085 + side,
    });
    // Ornamental corner chhatri mini-pinnacles on front tips of courtyard wings
    addShaded(stageGroups[9], new THREE.CylinderGeometry(0.16, 0.18, 0.22, 8), creamTrim, {
      x: side * 1.98,
      y: 1.88,
      z: 1.25,
      seed: 1088 + side,
    });
    addShaded(stageGroups[9], new THREE.ConeGeometry(0.18, 0.28, 8), roseSandstone, {
      x: side * 1.98,
      y: 2.12,
      z: 1.25,
      seed: 1090 + side,
    });
  }

  // Stage 10: Third-story stepped central Jaipur honeycomb pavilion + flanking upper mini-jharokhas
  addBeveledBlock(stageGroups[10], 4.02, 0.1, 1.26, creamTrim, 0, 3.16, -1.18, {
    bevel: 0.015,
    seed: 1094,
  });
  addBeveledBlock(stageGroups[10], 2.38, 0.88, 0.96, roseSandstone, 0, 3.64, -1.2, {
    bevel: 0.02,
    seed: 1095,
  });
  // Honeycomb arched window row across third story
  addArchRow(stageGroups[10], {
    x: 0,
    y: 3.22,
    z: -0.7,
    count: 3,
    bayWidth: 0.72,
    height: 0.82,
    depth: 0.18,
    archWidth: 0.44,
    archHeight: 0.62,
    style: 'horseshoe',
    color: roseSandstone,
    trimColor: creamTrim,
    pierColor: deepSandstone,
    includeCornice: true,
    seed: 1098,
  });
  for (const fx of [-0.72, 0, 0.72]) {
    addWindow(stageGroups[10], {
      x: fx,
      y: 3.55,
      z: -0.78,
      w: 0.28,
      h: 0.42,
      glowColor: 0xffd26e,
      frameColor: creamTrim,
      mullions: false,
    });
  }

  // Stage 11: Colorful marigold-saffron & magenta garland arches festooning the courtyard
  const garlandsA = addBannerString(stageGroups[11], {
    from: [-1.85, 1.72, 1.12],
    to: [0, 1.88, -0.45],
    sag: 0.28,
    count: 7,
    colors: [marigoldSaffron, gulalMagenta, 0xff7b29, festivalTurquoise],
    style: 'papel',
    size: 0.13,
    cordColor: marigoldSaffron,
    seed: 1105,
  });
  const garlandsB = addBannerString(stageGroups[11], {
    from: [1.85, 1.72, 1.12],
    to: [0, 1.88, -0.45],
    sag: 0.28,
    count: 7,
    colors: [marigoldSaffron, gulalMagenta, 0xff7b29, festivalTurquoise],
    style: 'papel',
    size: 0.13,
    cordColor: marigoldSaffron,
    seed: 1108,
  });
  const garlandsFront = addBannerString(stageGroups[11], {
    from: [-1.85, 1.72, 1.12],
    to: [1.85, 1.72, 1.12],
    sag: 0.34,
    count: 9,
    colors: [marigoldSaffron, 0xff8800, gulalMagenta, marigoldSaffron],
    style: 'pennant',
    size: 0.14,
    cordColor: marigoldSaffron,
    seed: 1112,
  });
  const allGarlands = [...garlandsA, ...garlandsB, ...garlandsFront];

  // ---------- STAGES 12..15: Kangura Parapet, 3 Octagonal Chhatri Kiosks, Onion Domes & Kalasha Finials ----------

  // Stage 12: Crowning sandstone roofline cornice & Rajasthani kangura merlon crenellations
  addBeveledBlock(stageGroups[12], 2.58, 0.12, 1.12, creamTrim, 0, 4.12, -1.2, {
    bevel: 0.015,
    seed: 1118,
  });
  for (let m = -5; m <= 5; m++) {
    addShaded(stageGroups[12], new THREE.ConeGeometry(0.08, 0.18, 4), creamTrim, {
      x: m * 0.22,
      y: 4.26,
      z: -0.68,
      ry: Math.PI / 4,
      seed: 1120 + m,
    });
  }
  // Flanking second-story roof parapets supporting side chhatris
  for (const side of [-1, 1]) {
    addBeveledBlock(stageGroups[12], 0.96, 0.12, 1.06, creamTrim, side * 1.48, 3.22, -1.18, {
      bevel: 0.014,
      seed: 1132 + side,
    });
  }

  // Stage 13: Three octagonal open-pillared chhatri roof kiosk pavilions (1 central + 2 flanking)
  const chhatriSpecs = [
    { x: 0, y: 4.18, z: -1.2, r: 0.56, h: 0.68, seed: 1140 },
    { x: -1.48, y: 3.28, z: -1.18, r: 0.38, h: 0.52, seed: 1150 },
    { x: 1.48, y: 3.28, z: -1.18, r: 0.38, h: 0.52, seed: 1160 },
  ];
  chhatriSpecs.forEach((ch) => {
    // Octagonal stepped kiosk base
    addShaded(
      stageGroups[13],
      new THREE.CylinderGeometry(ch.r * 1.06, ch.r * 1.12, 0.1, 8),
      creamTrim,
      {
        x: ch.x,
        y: ch.y + 0.05,
        z: ch.z,
        seed: ch.seed + 1,
      },
    );
    // 8 slender octagonal kiosk columns
    for (let c = 0; c < 8; c++) {
      const a = (c / 8) * Math.PI * 2 + Math.PI / 8;
      addShaded(stageGroups[13], new THREE.CylinderGeometry(0.036, 0.044, ch.h, 6), roseSandstone, {
        x: ch.x + Math.cos(a) * ch.r * 0.86,
        y: ch.y + 0.1 + ch.h * 0.5,
        z: ch.z + Math.sin(a) * ch.r * 0.86,
        seed: ch.seed + 2 + c,
      });
    }
    // Projecting octagonal chhajja eave rim atop columns
    addShaded(
      stageGroups[13],
      new THREE.CylinderGeometry(ch.r * 1.04, ch.r * 1.24, 0.12, 8),
      creamTrim,
      {
        x: ch.x,
        y: ch.y + 0.12 + ch.h,
        z: ch.z,
        seed: ch.seed + 12,
      },
    );
  });

  // Stage 14: Three unmistakable octagonal domed chhatri roof kiosks (onion ribbed domes!)
  chhatriSpecs.forEach((ch, idx) => {
    addRibbedDome(stageGroups[14], {
      x: ch.x,
      y: ch.y + 0.16 + ch.h,
      z: ch.z,
      radius: ch.r * 0.96,
      height: ch.r * 1.42,
      style: 'onion',
      domeColor: idx === 0 ? creamTrim : roseSandstone,
      ribColor: idx === 0 ? roseSandstone : creamTrim,
      drumColor: deepSandstone,
      drumHeight: ch.r * 0.24,
      ribs: 8,
      segs: 8,
      finial: 'spire',
      finialColor: goldBrass,
      seed: 1170 + idx * 15,
    });
  });

  // Stage 15: Gilded kalasha lotus-urn crowns & colorful festive silk pennants atop the chhatris
  chhatriSpecs.forEach((ch, idx) => {
    const topY = ch.y + 0.16 + ch.h + ch.r * 1.66 + ch.r * 0.62 * 0.95;
    addMesh(
      stageGroups[15],
      new THREE.OctahedronGeometry(0.085, 0),
      goldMat,
      ch.x,
      topY,
      ch.z,
      false,
      false,
    );
    const flagCol = idx === 0 ? marigoldSaffron : idx === 1 ? gulalMagenta : festivalTurquoise;
    addBeveledBlock(stageGroups[15], 0.24, 0.11, 0.02, flagCol, ch.x + 0.14, topY - 0.05, ch.z, {
      bevel: 0.004,
      seed: 1215 + idx,
    });
  });

  // ---------- EMBELLISHMENT [0]: Marigold Planters, Gulal Powder Bowls & Neem/Palm Courtyard Foliage ----------
  // Four carved sandstone courtyard bowls filled with vibrant magenta, saffron, turquoise & violet gulal powder
  const gulalBowls: [number, number, THREE.Material][] = [
    [-1.12, 0.68, magentaMat],
    [1.12, 0.68, saffronMat],
    [-0.96, 1.56, turquoiseMat],
    [0.96, 1.56, matte(gulalViolet, 0.65, 0.06)],
  ];
  gulalBowls.forEach(([bx, bz, powderMat], i) => {
    addShaded(embellishmentGroups[0], new THREE.CylinderGeometry(0.24, 0.17, 0.16, 8), creamTrim, {
      x: bx,
      y: 0.22,
      z: bz,
      seed: 1220 + i,
    });
    // Conical mound of vibrant festive gulal powder piled high in each bowl
    addMesh(
      embellishmentGroups[0],
      new THREE.ConeGeometry(0.21, 0.22, 7),
      powderMat,
      bx,
      0.38,
      bz,
      true,
      true,
    );
  });

  // Blooming marigold planters flanking the courtyard entrance steps
  for (const side of [-1, 1]) {
    const mx = side * 0.82;
    const mz = -0.15;
    addShaded(
      embellishmentGroups[0],
      new THREE.CylinderGeometry(0.18, 0.13, 0.22, 8),
      deepSandstone,
      {
        x: mx,
        y: 0.25,
        z: mz,
        seed: 1230 + side,
      },
    );
    addShaded(embellishmentGroups[0], new THREE.DodecahedronGeometry(0.2, 0), marigoldSaffron, {
      x: mx,
      y: 0.44,
      z: mz,
      jitter: 0.05,
      seed: 1234 + side,
    });
  }

  // Lush courtyard palm & neem foliage framing the outer palace terrace
  addPalmTree(embellishmentGroups[0], -2.55, 0.14, -1.65, {
    scale: 1.02,
    height: 1.95,
    lean: 0.25,
    rotY: 0.45,
    leafColor: 0x2e854d,
    highlightColor: 0x4ca662,
    seed: 1240,
  });
  addSculptedBroadTree(embellishmentGroups[0], 2.52, 0.14, -1.55, 0x3b8a4e, 0.96, {
    highlightColor: 0x5ca85e,
    trunkColor: 0x6b4d38,
    leanZ: -0.18,
    seed: 1248,
  });

  // ---------- EMBELLISHMENT [1]: Warm Golden Sunlight Beams & Glowing Arch Lanterns ----------
  const sunBeams: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < 3; i++) {
    const beam = createVolumetricBeam({
      topRadius: 0.35,
      bottomRadius: 1.15,
      height: 3.4,
      color: i === 1 ? 0xffe49e : 0xffd07a,
      opacity: 0.18,
    });
    const bm = addMesh(
      embellishmentGroups[1],
      beam.geometry,
      beam.material,
      (i - 1) * 1.15,
      2.35,
      0.25,
      false,
      false,
    );
    bm.rotation.z = -0.26;
    bm.rotation.x = 0.14;
    sunBeams.push(beam.material);
  }

  const archLanterns: THREE.Group[] = [];
  for (const lx of [-1.64, 0, 1.64]) {
    archLanterns.push(
      addGlowingLantern(embellishmentGroups[1], {
        x: lx,
        y: 1.54,
        z: -0.58,
        scale: 0.62,
        style: 'brass',
        color: 0xffc857,
        frameColor: goldBrass,
        cordLength: 0.12,
        seed: 1260 + Math.round(lx * 10),
      }),
    );
  }

  // ---------- EMBELLISHMENT [2]: Playful Rising Pastel-Bright Gulal Color Mist Puffs ----------
  const gulalPuffs = addDriftingParticles(embellishmentGroups[2], {
    count: 28,
    kind: 'gulal',
    colors: [gulalMagenta, marigoldSaffron, festivalTurquoise, gulalViolet, 0xff6b9d],
    spread: 3.1,
    minY: 0.55,
    maxY: 4.85,
    size: 0.17,
    seed: 1270,
  });

  // ---------- EMBELLISHMENT [3]: Radiant Warm Spring Clouds & Circling Doves ----------
  const springClouds = [
    addSculptedCloud(embellishmentGroups[3], -2.35, 5.15, -1.75, 0.85, 0xfff3e6, 1280),
    addSculptedCloud(embellishmentGroups[3], 2.35, 5.35, -1.45, 0.78, 0xffebd6, 1285),
    addSculptedCloud(embellishmentGroups[3], 0.1, 5.75, -2.25, 0.72, 0xfff7ed, 1290),
  ];

  const dovesOrbit = addCirclingBirds(embellishmentGroups[3], {
    x: 0,
    y: 4.95,
    z: -0.55,
    count: 6,
    orbitRadius: 2.35,
    color: 0xffffff,
    wingSpan: 0.32,
    seed: 1295,
  });

  // ---------- ANIMATION LOOP ----------
  const animate = (elapsed: number, structuralStage: number, embellishmentTier: number) => {
    if (structuralStage < 8 && embellishmentTier < 2) {
      hearthLight.intensity = 0;
    } else {
      const stageFactor = Math.min(1, Math.max(0, (structuralStage - 7) / 9));
      const embBoost = embellishmentTier >= 2 ? 0.34 + (embellishmentTier - 2) * 0.14 : 0;
      const base = Math.max(0.35, 0.56 + stageFactor * 0.56 + embBoost);
      hearthLight.intensity = Math.min(1.75, Math.max(0.15, base + Math.sin(elapsed * 2.2) * 0.07));
    }

    // Playful rising & billowing gulal color mist puffs drifting upward from the courtyard arches
    const minY = 0.55;
    const spanY = 4.3;
    for (const p of gulalPuffs.particles) {
      const cycle = ((elapsed * p.speed * 0.55 + p.phase) % spanY) / spanY;
      const ny = minY + cycle * spanY;
      const puffScale = 0.65 + Math.sin(cycle * Math.PI) * 0.75;
      p.mesh.position.set(
        p.baseX + Math.sin(elapsed * 0.9 + p.phase) * 0.32,
        ny,
        p.baseZ + Math.cos(elapsed * 0.8 + p.phase) * 0.28,
      );
      p.mesh.scale.setScalar(puffScale);
      p.mesh.rotation.y = elapsed * p.spinSpeed * 0.6;
    }

    // Fluttering marigold & festive courtyard garlands
    allGarlands.forEach((b, i) => {
      b.rotation.x = Math.sin(elapsed * 2.6 + i * 0.65) * 0.16;
    });

    // Arch brass lantern gentle breeze sway
    archLanterns.forEach((l, i) => {
      l.rotation.z = Math.sin(elapsed * 1.5 + i * 1.4) * 0.08;
    });

    // Circling spring doves gliding smoothly & flapping wings above the chhatri domes
    dovesOrbit.rotation.y = elapsed * 0.42;
    dovesOrbit.children.forEach((bird) => {
      const leftWing = bird.userData.leftWing as THREE.Object3D | undefined;
      const rightWing = bird.userData.rightWing as THREE.Object3D | undefined;
      const phase = (bird.userData.phase as number | undefined) ?? 0;
      const baseY = (bird.userData.baseY as number | undefined) ?? 0;
      const flap = Math.sin(elapsed * 6.4 + phase) * 0.48;
      if (leftWing) leftWing.rotation.z = -0.22 - flap;
      if (rightWing) rightWing.rotation.z = 0.22 + flap;
      bird.position.y = baseY + Math.sin(elapsed * 2.2 + phase) * 0.08;
    });

    // Warm spring sunlight breathing
    sunBeams.forEach((mat, i) => {
      mat.opacity = 0.15 + 0.04 * Math.sin(elapsed * 1.3 + i * 1.1);
    });

    // Gentle spring cloud drift
    springClouds.forEach((c, i) => {
      c.position.x += Math.sin(elapsed * 0.22 + i * 2.0) * 0.0008;
    });
  };

  return {
    ...scaffold,
    animate,
  };
}

/**
 * Sculpted Rajasthani faceted overhanging jharokha bay balcony with corbelled sandstone
 * bracket base, semi-octagonal projecting screened oriel, curved Bangla canopy eave,
 * and vibrant stained-glass window glint.
 */
function addJharokhaBalcony(
  parent: THREE.Object3D,
  opts: {
    x: number;
    y: number;
    z: number;
    scale: number;
    wallColor: number;
    trimColor: number;
    accentColor: number;
    seed: number;
  },
): THREE.Group {
  const { x, y, z, scale, wallColor, trimColor, accentColor, seed } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  // Corbelled faceted underside bracket base
  const corbelGeo = loftProfile(
    [
      { y: 0, rx: 0.14, rz: 0.1 },
      { y: 0.12, rx: 0.28, rz: 0.2 },
      { y: 0.22, rx: 0.36, rz: 0.26 },
    ],
    6,
  );
  addShaded(g, corbelGeo, trimColor, { seed: seed + 1 });

  // Faceted semi-octagonal bay body + carved balustrade sill
  addShaded(g, new THREE.CylinderGeometry(0.35, 0.35, 0.22, 6), wallColor, {
    y: 0.33,
    seed: seed + 2,
  });
  // Glowing stained-glass oriel bay chamber
  addMesh(
    g,
    new THREE.CylinderGeometry(0.28, 0.28, 0.36, 6),
    emissiveGlow(0xffd272, 1.25),
    0,
    0.58,
    0,
    false,
    false,
  );
  // 4 slender sandstone jharokha mullions framing the projecting bay
  for (let i = 0; i < 4; i++) {
    const a = -Math.PI * 0.38 + (i / 3) * Math.PI * 0.76;
    addShaded(g, new THREE.CylinderGeometry(0.028, 0.032, 0.42, 5), trimColor, {
      x: Math.sin(a) * 0.33,
      y: 0.6,
      z: Math.cos(a) * 0.27,
      seed: seed + 4 + i,
    });
  }
  // Curved Rajasthani Bangla overhanging canopy domelet
  const canopyGeo = loftProfile(
    [
      { y: 0.78, rx: 0.42, rz: 0.32 },
      { y: 0.92, rx: 0.32, rz: 0.24 },
      { y: 1.02, rx: 0.12, rz: 0.1 },
    ],
    6,
  );
  addShaded(g, canopyGeo, trimColor, { seed: seed + 10 });
  addShaded(g, new THREE.OctahedronGeometry(0.065, 0), accentColor, {
    y: 1.08,
    seed: seed + 12,
  });

  parent.add(g);
  return g;
}
