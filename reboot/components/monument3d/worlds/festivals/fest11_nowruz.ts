import * as THREE from 'three';
import {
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
  type MonumentAtmosphere,
} from '@/reboot/components/monument3d/archKit';
import { displaceWatertight, loftProfile } from '@/reboot/studio3d/sculptKit';

const NOWRUZ_ATMOSPHERE: MonumentAtmosphere = {
  dayBg: 0xe6f6f7,
  goldenBg: 0xfbe9d2,
  twilightBg: 0x1a2c44,
  darkBg: 0x101d30,
  sunColor: 0xfff5dc,
  hemiSky: 0xdff6fb,
  hemiGround: 0x6b8f5e,
};

/**
 * Festival 11 — NOWRUZ: Persepolis Spring Talar Pavilion
 *
 * Symmetrical Persian chahar-bagh four-quadrant garden island with turquoise
 * cross-channel reflecting pools, raised carved-stone platform, open octagonal
 * fluted cedar-columned talar veranda pavilion with gilded capitals, flat
 * coffered timber canopy roof, turquoise-and-lapis ceramic frieze, and central
 * ceremonial Haft-Sin spring table plinth.
 */
export function buildFestNowruz(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(NOWRUZ_ATMOSPHERE, {
    color: 0xffcf7a,
    intensity: 0,
    distance: 8.2,
    decay: 1.55,
    x: 0,
    y: 2.05,
    z: 0,
  });
  const { root, islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } =
    scaffold;

  // Vernal Persian palette
  const turquoise = 0x1b9aaa;
  const turquoiseBright = 0x35b8c7;
  const lapis = 0x254e8f;
  const limestone = 0xefe2c9;
  const limestoneWarm = 0xe2d2b3;
  const limestoneShadow = 0xd2c09f;
  const meadow = 0x5eb052;
  const sabzehGreen = 0x4ca647;
  const cedar = 0xa66e43;
  const cedarDark = 0x734728;
  const gold = 0xdba43d;
  const hyacinth = 0x8a5cc4;
  const hyacinthLight = 0xb38ce6;
  const crimsonApple = 0xd64844;
  const blossomPink = 0xf49ec0;
  const blossomPale = 0xfed8e8;

  const goldMat = matte(gold, 0.36, 0.56);
  const mirrorMat = matte(0xd9f0f7, 0.16, 0.42);

  // --- Floating Vernal Chahar-Bagh Garden Island ---
  buildSculptedIsland(islandGroup, {
    topColor: meadow,
    rimColor: 0xc9ab84,
    rockColor: 0x99795c,
    deepRockColor: 0x6e5440,
    radius: 3.42,
    depth: 1.75,
    sides: 12,
    cragginess: 0.2,
    seed: 1101,
  });

  // --- Custom Architectural Blueprint Wireframe (Flat Horizontal Talar Silhouette) ---
  addBlueprintBox(blueprintGroup, 4.9, 0.22, 4.9, 0, 0.23, 0, turquoise);
  addBlueprintCylinder(blueprintGroup, 1.72, 1.82, 0.42, 8, 0, 0.54, 0, turquoise);
  addBlueprintCylinder(blueprintGroup, 1.48, 1.48, 1.65, 8, 0, 1.56, 0, lapis);
  addBlueprintBox(blueprintGroup, 3.65, 0.42, 3.65, 0, 2.66, 0, turquoise);
  addBlueprintCylinder(blueprintGroup, 0.72, 0.78, 0.48, 8, 0, 3.16, 0, gold);

  // =========================================================================
  // STAGES 0..3 — CHAHAR-BAGH FOUNDATION, CROSS-CHANNELS & CARVED PLATFORM
  // =========================================================================

  // Stage 0: Outer limestone chahar-bagh garden curb & four sunken verdant beds
  addBeveledBlock(stageGroups[0], 5.04, 0.14, 5.04, limestoneShadow, 0, 0.18, 0, {
    bevel: 0.025,
    seed: 1110,
  });
  addBeveledBlock(stageGroups[0], 4.86, 0.08, 4.86, limestone, 0, 0.26, 0, {
    bevel: 0.014,
    seed: 1111,
  });
  const quadOffsets: [number, number][] = [
    [-1.44, -1.44],
    [1.44, -1.44],
    [-1.44, 1.44],
    [1.44, 1.44],
  ];
  quadOffsets.forEach(([qx, qz], idx) => {
    addBeveledBlock(stageGroups[0], 1.72, 0.1, 1.72, limestoneWarm, qx, 0.3, qz, {
      bevel: 0.014,
      seed: 1112 + idx,
    });
    addBeveledBlock(stageGroups[0], 1.54, 0.08, 1.54, meadow, qx, 0.33, qz, {
      bevel: 0.01,
      seed: 1116 + idx,
    });
  });

  // Stage 1: Four radial turquoise cross-channel reflecting pools (classic chahar-bagh)
  const channelSpec: { x: number; z: number; w: number; d: number }[] = [
    { x: 0, z: 1.88, w: 0.74, d: 1.38 },
    { x: 0, z: -1.88, w: 0.74, d: 1.38 },
    { x: 1.88, z: 0, w: 1.38, d: 0.74 },
    { x: -1.88, z: 0, w: 1.38, d: 0.74 },
  ];
  channelSpec.forEach((ch, idx) => {
    addWaterPool(stageGroups[1], {
      x: ch.x,
      y: 0.28,
      z: ch.z,
      width: ch.w,
      depth: ch.d,
      shape: 'rect',
      waterColor: turquoiseBright,
      copingColor: limestone,
      basinColor: lapis,
      copingHeight: 0.1,
      seed: 1120 + idx * 7,
    });
    // Turquoise tile end-caps terminating each reflecting runnel
    const capX = ch.x === 0 ? 0 : Math.sign(ch.x) * 2.58;
    const capZ = ch.z === 0 ? 0 : Math.sign(ch.z) * 2.58;
    addBeveledBlock(stageGroups[1], 0.34, 0.16, 0.34, turquoise, capX, 0.36, capZ, {
      bevel: 0.014,
      seed: 1124 + idx,
    });
  });

  // Stage 2: Raised two-tier carved Persepolis octagonal stone platform
  const platformY = 0.76;
  addShaded(stageGroups[2], new THREE.CylinderGeometry(1.88, 1.98, 0.24, 8), limestoneWarm, {
    y: 0.4,
    ry: Math.PI / 8,
    seed: 1130,
  });
  addShaded(stageGroups[2], new THREE.CylinderGeometry(1.74, 1.8, 0.26, 8), limestone, {
    y: 0.63,
    ry: Math.PI / 8,
    seed: 1131,
  });
  // Lapis & turquoise dado tile inlay panels on all 8 octagonal riser faces
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const fg = new THREE.Group();
    fg.rotation.y = a;
    addBeveledBlock(fg, 0.92, 0.13, 0.04, i % 2 === 0 ? lapis : turquoise, 0, 0.62, 1.66, {
      bevel: 0.008,
      seed: 1134 + i,
    });
    stageGroups[2].add(fg);
  }

  // Stage 3: Four ceremonial cardinal stair flights & corner stone balustrades
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    addCarvedStairs(stageGroups[3], {
      steps: 4,
      width: 0.68,
      totalHeight: 0.46,
      totalDepth: 0.52,
      color: limestone,
      cheekColor: limestoneShadow,
      x: Math.sin(a) * 1.96,
      y: 0.3,
      z: Math.cos(a) * 1.96,
      rotY: a + Math.PI,
      hasCheeks: true,
      seed: 1142 + i * 5,
    });
  }
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    addBalustrade(stageGroups[3], {
      length: 0.96,
      height: 0.24,
      color: limestone,
      trimColor: turquoise,
      x: Math.sin(a) * 1.62,
      y: platformY,
      z: Math.cos(a) * 1.62,
      rotY: a,
      posts: 5,
      seed: 1160 + i * 4,
    });
  }

  // =========================================================================
  // STAGES 4..7 — OCTAGONAL FLUTED CEDAR TALAR & CEREMONIAL HAFT-SIN TABLE
  // =========================================================================

  // Stage 4: Geometric ceramic star floor medallion & central Haft-Sin table plinth
  addShaded(stageGroups[4], new THREE.CylinderGeometry(1.42, 1.44, 0.04, 8), limestoneWarm, {
    y: platformY + 0.02,
    ry: Math.PI / 8,
    seed: 1170,
  });
  // 8-point star inlay (two rotated squares)
  addBeveledBlock(stageGroups[4], 1.18, 0.036, 1.18, turquoise, 0, platformY + 0.035, 0, {
    bevel: 0.005,
    seed: 1171,
  });
  addBeveledBlock(stageGroups[4], 1.18, 0.038, 1.18, lapis, 0, platformY + 0.038, 0, {
    bevel: 0.005,
    ry: Math.PI / 4,
    seed: 1172,
  });
  // Ceremonial Haft-Sin octagonal carved stone spring table plinth at center
  addShaded(stageGroups[4], new THREE.CylinderGeometry(0.36, 0.44, 0.14, 8), limestoneShadow, {
    y: platformY + 0.1,
    ry: Math.PI / 8,
    seed: 1173,
  });
  addShaded(stageGroups[4], new THREE.CylinderGeometry(0.24, 0.3, 0.24, 8), limestone, {
    y: platformY + 0.28,
    ry: Math.PI / 8,
    seed: 1174,
  });
  addShaded(stageGroups[4], new THREE.CylinderGeometry(0.62, 0.56, 0.09, 8), limestone, {
    y: platformY + 0.44,
    ry: Math.PI / 8,
    seed: 1175,
  });
  // Turquoise silk runner draped cleanly across the Haft-Sin table
  addBeveledBlock(stageGroups[4], 0.96, 0.025, 0.42, turquoise, 0, platformY + 0.49, 0, {
    bevel: 0.004,
    seed: 1176,
  });

  // Stage 5: Inner octagonal ring of 8 slender fluted cedar talar columns with gilded capitals
  const colH = 1.66;
  const innerColR = 1.38;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const cx = Math.sin(a) * innerColR;
    const cz = Math.cos(a) * innerColR;
    addFlutedColumn(stageGroups[5], cx, platformY, cz, {
      height: colH,
      radius: 0.088,
      shaftColor: cedar,
      trimColor: limestone,
      capitalAccent: gold,
      seed: 1180 + i * 5,
    });
    // Persepolis double-saddle gilded timber capital bolster
    addBeveledBlock(stageGroups[5], 0.32, 0.085, 0.16, gold, cx, platformY + colH + 0.035, cz, {
      bevel: 0.012,
      ry: a,
      roughness: 0.42,
      metalness: 0.46,
      seed: 1220 + i,
    });
  }

  // Stage 6: Four outer cardinal veranda column pairs framing the open talar loggias
  const porchPairs: [number, number][] = [
    [-0.58, 1.56],
    [0.58, 1.56],
    [-0.58, -1.56],
    [0.58, -1.56],
    [1.56, -0.58],
    [1.56, 0.58],
    [-1.56, -0.58],
    [-1.56, 0.58],
  ];
  porchPairs.forEach(([px, pz], idx) => {
    addFlutedColumn(stageGroups[6], px, platformY, pz, {
      height: colH,
      radius: 0.072,
      shaftColor: cedarDark,
      trimColor: limestoneWarm,
      capitalAccent: gold,
      seed: 1230 + idx * 4,
    });
  });

  // Stage 7: Carved cedar lattice corner brackets & symbolic Haft-Sin spring offerings
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const bg = new THREE.Group();
    bg.rotation.y = a;
    // Open geometric cedar lattice arch-spandrel panel between diagonal porch columns
    addBeveledBlock(bg, 0.84, 0.14, 0.07, cedarDark, 0, platformY + colH - 0.16, 1.46, {
      bevel: 0.008,
      seed: 1265 + i,
    });
    for (let s = -2; s <= 2; s++) {
      addBeveledBlock(bg, 0.045, 0.24, 0.05, turquoise, s * 0.17, platformY + colH - 0.28, 1.46, {
        bevel: 0.005,
        rz: Math.PI / 4,
        seed: 1270 + i * 5 + s,
      });
    }
    stageGroups[7].add(bg);
  }

  // Ceremonial Haft-Sin table items (mirror, sabzeh wheatgrass dish, apples, painted eggs, golden coins)
  const tableTopY = platformY + 0.505;
  // Gilded ceremonial mirror standing upright on table
  addBeveledBlock(stageGroups[7], 0.24, 0.34, 0.045, gold, 0, tableTopY + 0.17, -0.22, {
    bevel: 0.008,
    roughness: 0.38,
    metalness: 0.52,
    seed: 1290,
  });
  addMesh(
    stageGroups[7],
    new THREE.BoxGeometry(0.17, 0.26, 0.02),
    mirrorMat,
    0,
    tableTopY + 0.17,
    -0.198,
    false,
    false,
  );
  // Central bright emerald sabzeh (wheatgrass sprout mound) in turquoise ceramic dish
  addShaded(stageGroups[7], new THREE.CylinderGeometry(0.16, 0.11, 0.055, 8), turquoise, {
    y: tableTopY + 0.028,
    seed: 1291,
  });
  const sabzehMound = displaceWatertight(new THREE.DodecahedronGeometry(0.13, 0), {
    ampX: 0.02,
    ampY: 0.025,
    ampZ: 0.02,
    seed: 1292,
  });
  const sabMesh = addShaded(stageGroups[7], sabzehMound, sabzehGreen, {
    y: tableTopY + 0.105,
    seed: 1293,
  });
  sabMesh.scale.set(1.08, 0.78, 1.08);
  // Crimson apples (sib), golden coins bowl (sekke), and painted spring eggs
  addShaded(stageGroups[7], new THREE.DodecahedronGeometry(0.065, 0), crimsonApple, {
    x: -0.28,
    y: tableTopY + 0.065,
    z: 0.08,
    seed: 1294,
  });
  addShaded(stageGroups[7], new THREE.DodecahedronGeometry(0.058, 0), crimsonApple, {
    x: -0.21,
    y: tableTopY + 0.058,
    z: 0.17,
    seed: 1295,
  });
  addShaded(stageGroups[7], new THREE.CylinderGeometry(0.1, 0.07, 0.045, 7), lapis, {
    x: 0.27,
    y: tableTopY + 0.024,
    z: 0.1,
    seed: 1296,
  });
  addMesh(
    stageGroups[7],
    new THREE.CylinderGeometry(0.075, 0.075, 0.022, 7),
    goldMat,
    0.27,
    tableTopY + 0.052,
    0.1,
  );
  // Pair of slender brass candlesticks flanking the mirror
  for (const sx of [-0.24, 0.24]) {
    addMesh(
      stageGroups[7],
      new THREE.CylinderGeometry(0.022, 0.042, 0.18, 6),
      goldMat,
      sx,
      tableTopY + 0.09,
      -0.14,
    );
    addMesh(
      stageGroups[7],
      new THREE.OctahedronGeometry(0.032, 0),
      emissiveGlow(0xffd26a, 1.35),
      sx,
      tableTopY + 0.21,
      -0.14,
      false,
      false,
    );
  }

  // =========================================================================
  // STAGES 8..11 — TIMBER ENTABLATURE, COFFERED CEILING & CERAMIC FRIEZE
  // =========================================================================
  const entablatureY = platformY + colH + 0.08;

  // Stage 8: Octagonal cedar architrave lintel beams & projecting timber dentil beam-ends
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const bg = new THREE.Group();
    bg.rotation.y = a;
    addBeveledBlock(bg, 1.24, 0.16, 0.18, cedar, 0, entablatureY + 0.08, 1.38, {
      bevel: 0.015,
      seed: 1300 + i,
    });
    // Projecting carved timber rafter dentils along eaves
    for (let d = -2; d <= 2; d++) {
      addBeveledBlock(bg, 0.075, 0.075, 0.34, cedarDark, d * 0.24, entablatureY + 0.14, 1.54, {
        bevel: 0.008,
        seed: 1310 + i * 5 + d,
      });
    }
    stageGroups[8].add(bg);
  }

  // Stage 9: Deeply recessed coffered cedar timber ceiling with lapis-and-gold star coffer
  addShaded(stageGroups[9], new THREE.CylinderGeometry(1.76, 1.72, 0.09, 8), cedarDark, {
    y: entablatureY + 0.2,
    ry: Math.PI / 8,
    seed: 1340,
  });
  // Radial cedar coffer ribs & central recessed octagonal star medallion
  for (let i = 0; i < 4; i++) {
    addBeveledBlock(stageGroups[9], 3.32, 0.07, 0.12, cedar, 0, entablatureY + 0.16, 0, {
      bevel: 0.01,
      ry: (i * Math.PI) / 4,
      seed: 1342 + i,
    });
  }
  addShaded(stageGroups[9], new THREE.CylinderGeometry(0.68, 0.72, 0.06, 8), lapis, {
    y: entablatureY + 0.14,
    ry: Math.PI / 8,
    seed: 1348,
  });
  addShaded(stageGroups[9], new THREE.CylinderGeometry(0.32, 0.34, 0.07, 8), gold, {
    y: entablatureY + 0.13,
    ry: Math.PI / 8,
    roughness: 0.38,
    metalness: 0.5,
    seed: 1349,
  });

  // Stage 10: Continuous turquoise-and-lapis glazed ceramic frieze band with geometric rosettes
  const friezeY = entablatureY + 0.34;
  addBeveledBlock(stageGroups[10], 3.52, 0.24, 3.52, lapis, 0, friezeY, 0, {
    bevel: 0.018,
    seed: 1350,
  });
  for (let side = 0; side < 4; side++) {
    const fg = new THREE.Group();
    fg.rotation.y = (side * Math.PI) / 2;
    // Turquoise ceramic tile band inset
    addBeveledBlock(fg, 3.24, 0.14, 0.045, turquoise, 0, friezeY, 1.765, {
      bevel: 0.006,
      seed: 1352 + side,
    });
    // Rhythmic cream-and-gold diamond rosette tiles along the frieze
    for (let r = -3; r <= 3; r++) {
      addBeveledBlock(
        fg,
        0.13,
        0.13,
        0.04,
        r % 2 === 0 ? limestone : gold,
        r * 0.44,
        friezeY,
        1.795,
        { bevel: 0.005, rz: Math.PI / 4, seed: 1360 + side * 7 + r },
      );
    }
    stageGroups[10].add(fg);
  }

  // Stage 11: Sculpted overhanging eaves cornice & stepped corner timber corbel brackets
  const eavesY = friezeY + 0.17;
  addBeveledBlock(stageGroups[11], 3.82, 0.1, 3.82, cedar, 0, eavesY, 0, {
    bevel: 0.018,
    seed: 1390,
  });
  for (const [sx, sz] of [
    [-1.72, -1.72],
    [1.72, -1.72],
    [-1.72, 1.72],
    [1.72, 1.72],
  ]) {
    addBeveledBlock(stageGroups[11], 0.28, 0.14, 0.28, cedarDark, sx, eavesY - 0.1, sz, {
      bevel: 0.012,
      seed: 1392,
    });
    addBeveledBlock(stageGroups[11], 0.22, 0.07, 0.22, gold, sx, eavesY - 0.19, sz, {
      bevel: 0.008,
      roughness: 0.4,
      metalness: 0.48,
      seed: 1393,
    });
  }

  // =========================================================================
  // STAGES 12..15 — FLAT COFFERED CANOPY, CLERESTORY LANTERN & MERLON CROWN
  // =========================================================================

  // Stage 12: Broad flat overhanging cedar-and-turquoise talar canopy roof (distinctly flat!)
  const roofY = eavesY + 0.11;
  addBeveledBlock(stageGroups[12], 3.96, 0.12, 3.96, cedarDark, 0, roofY, 0, {
    bevel: 0.02,
    seed: 1400,
  });
  addBeveledBlock(stageGroups[12], 3.66, 0.07, 3.66, limestone, 0, roofY + 0.085, 0, {
    bevel: 0.012,
    seed: 1401,
  });
  // Chamfered turquoise glazed roof trim borders framing the flat terrace deck
  addBeveledBlock(stageGroups[12], 3.82, 0.055, 3.82, turquoise, 0, roofY + 0.05, 0, {
    bevel: 0.008,
    seed: 1402,
  });

  // Stage 13: Stepped recessed octagonal clerestory wind-lantern gallery on the flat canopy
  const lanternBaseY = roofY + 0.12;
  addShaded(stageGroups[13], new THREE.CylinderGeometry(0.96, 1.04, 0.14, 8), limestoneWarm, {
    y: lanternBaseY + 0.07,
    ry: Math.PI / 8,
    seed: 1410,
  });
  addShaded(stageGroups[13], new THREE.CylinderGeometry(0.76, 0.8, 0.34, 8), lapis, {
    y: lanternBaseY + 0.31,
    ry: Math.PI / 8,
    seed: 1411,
  });
  // Eight slender cedar mullion posts around the octagonal clerestory
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    addBeveledBlock(
      stageGroups[13],
      0.07,
      0.38,
      0.07,
      limestone,
      Math.sin(a) * 0.81,
      lanternBaseY + 0.31,
      Math.cos(a) * 0.81,
      { bevel: 0.008, ry: a, seed: 1412 + i },
    );
  }
  // Flat octagonal cedar-and-turquoise cap over the clerestory lantern
  addShaded(stageGroups[13], new THREE.CylinderGeometry(0.96, 1.02, 0.09, 8), cedar, {
    y: lanternBaseY + 0.52,
    ry: Math.PI / 8,
    seed: 1422,
  });
  addShaded(stageGroups[13], new THREE.CylinderGeometry(0.84, 0.9, 0.06, 8), turquoise, {
    y: lanternBaseY + 0.59,
    ry: Math.PI / 8,
    seed: 1423,
  });

  // Stage 14: Iconic Persepolis stepped-merlon crenellations crowning the canopy perimeter
  for (let side = 0; side < 4; side++) {
    const mg = new THREE.Group();
    mg.rotation.y = (side * Math.PI) / 2;
    for (let k = -3; k <= 3; k++) {
      const mx = k * 0.52;
      // Three-step Persian arrow-crenellation merlon
      addBeveledBlock(mg, 0.24, 0.1, 0.09, limestone, mx, roofY + 0.16, 1.84, {
        bevel: 0.008,
        seed: 1430 + side * 8 + k,
      });
      addBeveledBlock(mg, 0.15, 0.08, 0.085, turquoise, mx, roofY + 0.24, 1.84, {
        bevel: 0.007,
        seed: 1460 + side * 8 + k,
      });
      addBeveledBlock(mg, 0.075, 0.07, 0.08, limestone, mx, roofY + 0.31, 1.84, {
        bevel: 0.006,
        seed: 1490 + side * 8 + k,
      });
    }
    stageGroups[14].add(mg);
  }

  // Stage 15: Vernal equinox gilded sunburst finial & four turquoise corner ceramic urns
  const apexY = lanternBaseY + 0.62;
  addShaded(stageGroups[15], new THREE.CylinderGeometry(0.22, 0.34, 0.1, 8), gold, {
    y: apexY + 0.05,
    roughness: 0.36,
    metalness: 0.56,
    seed: 1510,
  });
  addShaded(stageGroups[15], new THREE.CylinderGeometry(0.03, 0.05, 0.42, 6), gold, {
    y: apexY + 0.3,
    roughness: 0.34,
    metalness: 0.58,
    seed: 1511,
  });
  // Geometric 8-ray equinox sunburst crest
  const sunCrest = new THREE.Group();
  sunCrest.position.set(0, apexY + 0.56, 0);
  addMesh(sunCrest, new THREE.OctahedronGeometry(0.12, 0), goldMat, 0, 0, 0);
  for (let r = 0; r < 8; r++) {
    const ra = (r / 8) * Math.PI * 2;
    const ray = addShaded(
      sunCrest,
      new THREE.ConeGeometry(0.032, 0.18, 4),
      r % 2 === 0 ? gold : turquoiseBright,
      {
        x: Math.cos(ra) * 0.16,
        y: Math.sin(ra) * 0.16,
        rz: ra - Math.PI / 2,
        roughness: 0.36,
        metalness: 0.5,
        seed: 1515 + r,
      },
    );
    ray.scale.z = 0.45;
  }
  stageGroups[15].add(sunCrest);

  for (const [ux, uz] of [
    [-1.82, -1.82],
    [1.82, -1.82],
    [-1.82, 1.82],
    [1.82, 1.82],
  ]) {
    const urnGeo = loftProfile(
      [
        { y: 0, rx: 0.08, rz: 0.08 },
        { y: 0.12, rx: 0.13, rz: 0.13 },
        { y: 0.24, rx: 0.06, rz: 0.06 },
        { y: 0.3, rx: 0.09, rz: 0.09 },
      ],
      6,
    );
    addShaded(stageGroups[15], urnGeo, turquoise, {
      x: ux,
      y: roofY + 0.12,
      z: uz,
      seed: 1530,
    });
  }

  // =========================================================================
  // EMBELLISHMENTS 0..3 — BLOSSOM ORCHARD, EQUINOX LIGHT, DRIFT & DAWN SKY
  // =========================================================================

  // Embellishment [0]: Blooming pink almond/apple orchard trees, sabzeh bowls & purple hyacinths
  const orchardSpots: { x: number; z: number; rotY: number; scale: number }[] = [
    { x: -1.68, z: -1.68, rotY: 0.4, scale: 0.9 },
    { x: 1.68, z: -1.68, rotY: 2.1, scale: 0.86 },
    { x: -1.68, z: 1.68, rotY: 4.0, scale: 0.84 },
    { x: 1.68, z: 1.68, rotY: 5.2, scale: 0.88 },
  ];
  orchardSpots.forEach((spot, i) => {
    addSakuraTree(embellishmentGroups[0], spot.x, 0.36, spot.z, {
      scale: spot.scale,
      rotY: spot.rotY,
      lean: 0.18,
      trunkColor: cedarDark,
      blossomColor: blossomPink,
      highlightColor: blossomPale,
      seed: 1600 + i * 17,
    });
  });

  // Bright emerald sabzeh wheatgrass bowls & purple hyacinth clusters along the 4 beds
  const bedAccentCoords: [number, number][] = [
    [-0.94, 1.02],
    [0.94, 1.02],
    [-0.94, -1.02],
    [0.94, -1.02],
  ];
  bedAccentCoords.forEach(([bx, bz], i) => {
    // Turquoise ceramic sabzeh bowl
    addShaded(embellishmentGroups[0], new THREE.CylinderGeometry(0.17, 0.11, 0.09, 7), turquoise, {
      x: bx,
      y: 0.4,
      z: bz,
      seed: 1660 + i * 5,
    });
    const grassGeo = displaceWatertight(new THREE.DodecahedronGeometry(0.15, 0), {
      ampX: 0.025,
      ampY: 0.03,
      ampZ: 0.025,
      seed: 1662 + i * 5,
    });
    const gm = addShaded(embellishmentGroups[0], grassGeo, sabzehGreen, {
      x: bx,
      y: 0.49,
      z: bz,
      seed: 1664 + i * 5,
    });
    gm.scale.set(1.12, 0.72, 1.12);

    // Purple hyacinth spike clusters tucked beside each quadrant bed
    for (let h = 0; h < 3; h++) {
      const hx = bx + Math.sign(bx) * (0.28 + h * 0.11);
      const hz = bz + (h - 1) * 0.16;
      addShaded(
        embellishmentGroups[0],
        new THREE.ConeGeometry(0.055, 0.24, 5),
        h % 2 === 0 ? hyacinth : hyacinthLight,
        { x: hx, y: 0.5, z: hz, seed: 1680 + i * 6 + h },
      );
      addShaded(embellishmentGroups[0], new THREE.ConeGeometry(0.075, 0.1, 5), meadow, {
        x: hx,
        y: 0.4,
        z: hz,
        seed: 1698 + i * 6 + h,
      });
    }
  });

  // Embellishment [1]: Crisp vernal equinox golden sunbeams + turquoise-and-amber pavilion lanterns
  const sunBeamSpecs = [
    { x: -0.65, y: 3.1, z: 0.4, rz: -0.28, rx: 0.12, topR: 0.34, botR: 1.05, h: 3.6, op: 0.18 },
    { x: 0.55, y: 3.25, z: -0.3, rz: -0.26, rx: -0.1, topR: 0.28, botR: 0.92, h: 3.4, op: 0.15 },
  ];
  const sunBeamMats: THREE.MeshBasicMaterial[] = [];
  sunBeamSpecs.forEach((b) => {
    const { geometry, material } = createVolumetricBeam({
      topRadius: b.topR,
      bottomRadius: b.botR,
      height: b.h,
      color: 0xffe49e,
      opacity: b.op,
    });
    const bm = addMesh(embellishmentGroups[1], geometry, material, b.x, b.y, b.z, false, false);
    bm.rotation.set(b.rx, 0, b.rz);
    sunBeamMats.push(material);
  });

  // Four warm turquoise-and-amber hanging lanterns inside the open talar veranda
  const verandaLanterns: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const lan = addGlowingLantern(embellishmentGroups[1], {
      x: Math.sin(a) * 1.18,
      y: entablatureY + 0.06,
      z: Math.cos(a) * 1.18,
      scale: 0.74,
      style: 'brass',
      color: i % 2 === 0 ? 0xffcb66 : 0x56e4ec,
      frameColor: gold,
      cordLength: 0.22,
      seed: 1710 + i * 5,
    });
    verandaLanterns.push(lan);
  }
  // Soft luminous clerestory interior core glow
  addMesh(
    embellishmentGroups[1],
    new THREE.CylinderGeometry(0.64, 0.66, 0.24, 8),
    emissiveGlow(0xffd785, 1.1),
    0,
    lanternBaseY + 0.31,
    0,
    false,
    false,
  );

  // Embellishment [2]: Drifting pink spring almond blossoms & shimmering reflecting-pool water glints
  const driftingPetals = addDriftingParticles(embellishmentGroups[2], {
    count: 20,
    kind: 'petal',
    colors: [blossomPink, blossomPale, 0xfff5f8],
    spread: 3.1,
    minY: 0.75,
    maxY: 3.7,
    size: 0.068,
    seed: 1740,
  });

  const waterGlints: THREE.Mesh[] = [];
  const glintMat = new THREE.MeshBasicMaterial({
    color: 0xd9fbff,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  channelSpec.forEach((ch, idx) => {
    for (let g = 0; g < 2; g++) {
      const alongZ = ch.d > ch.w;
      const offset = g === 0 ? -0.24 : 0.26;
      const gx = ch.x + (alongZ ? 0 : offset);
      const gz = ch.z + (alongZ ? offset : 0);
      const gm = addMesh(
        embellishmentGroups[2],
        new THREE.BoxGeometry(alongZ ? 0.28 : 0.14, 0.012, alongZ ? 0.14 : 0.28),
        glintMat,
        gx,
        0.382,
        gz,
        false,
        false,
      );
      gm.userData = { baseX: gx, baseZ: gz, phase: idx * 1.4 + g * 2.3 };
      waterGlints.push(gm);
    }
  });

  // Embellishment [3]: Clear spring dawn clouds & gliding nightingales/birds
  const clouds: THREE.Group[] = [
    addSculptedCloud(embellishmentGroups[3], -2.65, 4.15, -1.65, 0.86, 0xfff8f2, 1780),
    addSculptedCloud(embellishmentGroups[3], 2.75, 4.45, 1.25, 0.78, 0xfef2eb, 1788),
    addSculptedCloud(embellishmentGroups[3], 0.35, 4.75, -2.45, 0.68, 0xf7fbff, 1796),
  ];
  const nightingales = addCirclingBirds(embellishmentGroups[3], {
    x: 0,
    y: 4.55,
    z: 0,
    count: 5,
    orbitRadius: 2.35,
    color: 0xf7e7d4,
    wingSpan: 0.28,
    seed: 1810,
  });

  return {
    root,
    islandGroup,
    blueprintGroup,
    stageGroups,
    embellishmentGroups,
    hearthLight,
    atmosphere: NOWRUZ_ATMOSPHERE,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      // Gentle vernal breeze on hanging veranda lanterns
      verandaLanterns.forEach((lan, idx) => {
        lan.rotation.z = Math.sin(elapsed * 1.55 + idx * 1.2) * 0.075;
        lan.rotation.x = Math.cos(elapsed * 1.25 + idx * 0.9) * 0.045;
      });

      // Soft sunbeam shimmer
      sunBeamMats.forEach((m, i) => {
        m.opacity = (i === 0 ? 0.17 : 0.14) + Math.sin(elapsed * 1.2 + i * 1.7) * 0.035;
      });

      // Drifting almond spring petals
      driftingPetals.particles.forEach((p) => {
        const span = 2.95;
        const cycleY = (((p.baseY - 0.75 - elapsed * p.speed * 0.36) % span) + span) % span;
        p.mesh.position.y = 0.75 + cycleY;
        p.mesh.position.x = p.baseX + Math.sin(elapsed * 0.85 + p.phase) * 0.28;
        p.mesh.position.z = p.baseZ + Math.cos(elapsed * 0.72 + p.phase) * 0.24;
        p.mesh.rotation.y = elapsed * p.spinSpeed;
        p.mesh.rotation.z = Math.sin(elapsed * 1.4 + p.phase) * 0.55;
      });

      // Shimmering cross-channel water glints
      waterGlints.forEach((gm) => {
        const d = gm.userData as { baseX: number; baseZ: number; phase: number };
        const s = 0.72 + 0.36 * (0.5 + 0.5 * Math.sin(elapsed * 2.2 + d.phase));
        gm.scale.set(s, 1, s);
      });

      // Clear dawn clouds drifting gently & nightingales gliding overhead
      clouds.forEach((c, idx) => {
        c.position.y =
          (idx === 0 ? 4.15 : idx === 1 ? 4.45 : 4.75) +
          Math.sin(elapsed * 0.65 + idx * 1.9) * 0.09;
      });
      nightingales.rotation.y = elapsed * 0.34;
      nightingales.children.forEach((bird) => {
        const d = bird.userData as {
          leftWing: THREE.Group;
          rightWing: THREE.Group;
          phase: number;
          baseY: number;
        };
        const flap = Math.sin(elapsed * 5.2 + d.phase) * 0.38;
        d.rightWing.rotation.z = 0.18 + flap;
        d.leftWing.rotation.z = -0.18 - flap;
        bird.position.y = d.baseY + Math.sin(elapsed * 1.8 + d.phase) * 0.08;
      });

      // Hearth light rule: 0 when structuralStage < 8 && embellishmentTier < 2, smoothly in (0, 1.8] when lit
      const lit = structuralStage >= 8 || embellishmentTier >= 2;
      if (!lit) {
        hearthLight.intensity = 0;
      } else {
        const stageFactor = Math.min(1, Math.max(0.35, (structuralStage - 7) / 9));
        const tierBoost = embellishmentTier >= 2 ? 0.38 : 0;
        const pulse = 0.07 * Math.sin(elapsed * 2.1);
        hearthLight.intensity = Math.min(
          1.8,
          Math.max(0.2, 0.92 * stageFactor + tierBoost + pulse),
        );
      }
    },
  };
}
