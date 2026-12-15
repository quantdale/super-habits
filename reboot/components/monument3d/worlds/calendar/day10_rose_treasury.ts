import * as THREE from 'three';
import {
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addCarvedStairs,
  addDiyaCluster,
  addDriftingParticles,
  addFlutedColumn,
  addMesh,
  addSculptedCloud,
  addShaded,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { displaceWatertight, loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * Day 10 — Rose-Rock Canyon Treasury
 * Nabataean Rock-Cut Facade & Broken Pediment Tholos (Al-Khazneh, Petra): glowing rose-sandstone
 * canyon island & sheer cliff wall, recessed niche, broad entrance steps, 6 colossal fluted
 * Corinthian columns, carved lower pediment, split broken-pediment upper wings, central circular
 * tholos pavilion with conical roof & giant crown urn, canyon sunbeam & Petra-by-Night luminaries.
 */
export function buildDay10RoseTreasury(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xf9e5d4,
      goldenBg: 0xf5bfa0,
      twilightBg: 0x261830,
      darkBg: 0x150e1f,
      sunColor: 0xffebd0,
      hemiSky: 0xffdfc2,
      hemiGround: 0x994e3d,
    },
    {
      color: 0xffb852,
      intensity: 0,
      distance: 8.6,
      decay: 1.5,
      x: 0,
      y: 2.35,
      z: 0.95,
    },
  );

  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  // Sculpted Petra rose-red sandstone palette
  const sandFloor = 0xdfb88e;
  const roseCliff = 0xd17964;
  const roseDeep = 0xa35243;
  const roseRockDark = 0x7e3e33;
  const facadeRose = 0xe49c81;
  const facadeTrim = 0xf0bba0;
  const facadeShadow = 0xc36d57;
  const sanctuaryDark = 0x2a1818;
  const oleanderLeaf = 0x4b7752;
  const oleanderBloom = 0xe87892;

  // --- ISLAND: Glowing Desert Canyon Floor & Framing Siq Cheek-Rocks ---
  buildSculptedIsland(islandGroup, {
    topColor: sandFloor,
    rimColor: roseCliff,
    rockColor: roseDeep,
    deepRockColor: roseRockDark,
    radius: 3.45,
    depth: 1.72,
    sides: 11,
    cragginess: 0.22,
    seed: 1001,
  });

  // Flanking Siq canyon-wall cheek outcrops embracing the left and right edges
  for (const [cx, cz, rx, rz, h, sd] of [
    [-2.55, -0.78, 0.72, 1.38, 3.65, 1004],
    [2.55, -0.78, 0.72, 1.38, 3.55, 1006],
  ]) {
    const cheekGeo = loftProfile(
      [
        { y: 0.04, rx: rx * 1.15, rz: rz * 1.08 },
        { y: h * 0.45, rx: rx * 1.04, rz: rz * 0.96 },
        { y: h * 0.85, rx: rx * 0.88, rz: rz * 0.82 },
        { y: h, rx: rx * 0.65, rz: rz * 0.6 },
      ],
      8,
      { angleOffset: 0.3 },
    );
    displaceWatertight(cheekGeo, { radialAmp: 0.14, ampY: 0.06, seed: sd });
    addShaded(islandGroup, cheekGeo, roseDeep, {
      x: cx,
      y: 0,
      z: cz,
      jitter: 0.06,
      aoBottom: 0.2,
      seed: sd + 1,
    });
  }

  // --- BLUEPRINT: Rock-Cut Facade Frame, Broken-Pediment Wings & Central Tholos ---
  addBlueprintBox(blueprintGroup, 3.8, 4.7, 1.15, 0, 2.52, -0.88, 0xe08d6c);
  addBlueprintBox(blueprintGroup, 3.2, 1.85, 0.76, 0, 1.32, -0.18, 0xe08d6c);
  addBlueprintBox(blueprintGroup, 0.96, 1.48, 0.68, -1.16, 3.25, -0.18, 0xe08d6c);
  addBlueprintBox(blueprintGroup, 0.96, 1.48, 0.68, 1.16, 3.25, -0.18, 0xe08d6c);
  addBlueprintCylinder(blueprintGroup, 0.56, 0.56, 1.18, 8, 0, 3.2, -0.15, 0xe08d6c);
  addBlueprintCone(blueprintGroup, 0.62, 0.96, 8, 0, 4.26, -0.15, 0xe08d6c);

  // =========================================================================
  // STAGES 0..3 — TOWERING ROSE CLIFF WALL, PODIUM STEPS, SANCTUARY & PLINTHS
  // =========================================================================

  // Stage 0: Towering sculpted rose-sandstone cliff wall & recessed architectural niche
  const cliffBack = loftProfile(
    [
      { y: 0.05, rx: 2.95, rz: 1.05 },
      { y: 1.8, rx: 2.86, rz: 0.98 },
      { y: 3.7, rx: 2.74, rz: 0.92 },
      { y: 5.1, rx: 2.52, rz: 0.82 },
      { y: 5.45, rx: 2.1, rz: 0.62 },
    ],
    10,
    { angleOffset: 0.25 },
  );
  displaceWatertight(cliffBack, {
    radialAmp: 0.16,
    ampY: 0.07,
    seed: 1010,
    mask: (_x, y, z) => (z > 0.35 && y < 4.9 ? 0.15 : 1),
  });
  addShaded(stageGroups[0], cliffBack, roseCliff, {
    x: 0,
    y: 0,
    z: -1.35,
    jitter: 0.058,
    aoBottom: 0.18,
    seed: 1011,
  });
  // Carved recessed vertical niche backing & framing rock-cut side piers
  addBeveledBlock(stageGroups[0], 3.72, 4.65, 0.36, facadeShadow, 0, 2.48, -0.68, {
    bevel: 0.025,
    seed: 1013,
  });
  for (const sx of [-1.96, 1.96]) {
    addBeveledBlock(stageGroups[0], 0.42, 4.86, 0.86, roseCliff, sx, 2.58, -0.44, {
      bevel: 0.03,
      seed: 1015,
    });
  }

  // Stage 1: Broad carved rose-stone entrance podium & wide ceremonial rock-cut steps
  addBeveledBlock(stageGroups[1], 3.76, 0.42, 1.38, facadeRose, 0, 0.32, -0.06, {
    bevel: 0.022,
    seed: 1018,
  });
  addCarvedStairs(stageGroups[1], {
    steps: 5,
    width: 1.78,
    totalHeight: 0.42,
    totalDepth: 0.68,
    color: facadeTrim,
    cheekColor: facadeShadow,
    x: 0,
    y: 0.12,
    z: 0.9,
    rotY: Math.PI,
    seed: 1020,
  });

  // Stage 2: Deep shadowed Nabataean sanctuary doorway, carved lintel & recessed chamber
  addBeveledBlock(stageGroups[2], 3.32, 1.72, 0.24, facadeRose, 0, 1.38, -0.46, {
    bevel: 0.018,
    seed: 1024,
  });
  // Shadowed inner sanctuary chamber opening
  addBeveledBlock(stageGroups[2], 0.72, 1.24, 0.28, sanctuaryDark, 0, 1.15, -0.36, {
    bevel: 0.008,
    seed: 1025,
  });
  // Carved monolithic portal door jambs & classical pediment cap over the doorway
  for (const sx of [-0.42, 0.42]) {
    addBeveledBlock(stageGroups[2], 0.14, 1.32, 0.16, facadeTrim, sx, 1.18, -0.28, {
      bevel: 0.01,
      seed: 1026,
    });
  }
  addBeveledBlock(stageGroups[2], 1.08, 0.16, 0.22, facadeTrim, 0, 1.88, -0.26, {
    bevel: 0.012,
    seed: 1027,
  });
  // Carved flanking relief wall niches inside the portico
  for (const sx of [-1.14, 1.14]) {
    addBeveledBlock(stageGroups[2], 0.46, 0.96, 0.1, facadeShadow, sx, 1.26, -0.34, {
      bevel: 0.01,
      seed: 1029,
    });
  }

  // Stage 3: Six stepped square Corinthian column plinth pedestals across the lower portico
  const colXs = [-1.52, -0.96, -0.46, 0.46, 0.96, 1.52];
  for (let i = 0; i < colXs.length; i++) {
    addBeveledBlock(stageGroups[3], 0.36, 0.18, 0.36, facadeTrim, colXs[i], 0.6, 0.24, {
      bevel: 0.012,
      seed: 1032 + i,
    });
  }

  // =========================================================================
  // STAGES 4..7 — SIX COLOSSAL CORINTHIAN COLUMNS, ENTABLATURE & PEDIMENT
  // =========================================================================

  // Stage 4: Left three colossal lower fluted Corinthian columns
  for (let i = 0; i < 3; i++) {
    addFlutedColumn(stageGroups[4], colXs[i], 0.68, 0.24, {
      height: 1.56,
      radius: 0.125,
      shaftColor: facadeRose,
      trimColor: facadeTrim,
      capitalAccent: facadeTrim,
      seed: 1040 + i * 3,
    });
  }

  // Stage 5: Right three colossal lower fluted Corinthian columns
  for (let i = 3; i < 6; i++) {
    addFlutedColumn(stageGroups[5], colXs[i], 0.68, 0.24, {
      height: 1.56,
      radius: 0.125,
      shaftColor: facadeRose,
      trimColor: facadeTrim,
      capitalAccent: facadeTrim,
      seed: 1052 + i * 3,
    });
  }

  // Stage 6: Carved lower architrave, Nabataean rosette frieze & projecting dentil cornice
  addBeveledBlock(stageGroups[6], 3.56, 0.16, 0.94, facadeTrim, 0, 2.31, -0.08, {
    bevel: 0.014,
    seed: 1064,
  });
  addBeveledBlock(stageGroups[6], 3.44, 0.18, 0.88, facadeShadow, 0, 2.47, -0.08, {
    bevel: 0.012,
    seed: 1065,
  });
  addBeveledBlock(stageGroups[6], 3.68, 0.14, 1.06, facadeTrim, 0, 2.62, -0.04, {
    bevel: 0.016,
    seed: 1066,
  });
  // Sculpted frieze rosette medallions along the lower entablature
  for (let r = -5; r <= 5; r++) {
    addShaded(stageGroups[6], new THREE.OctahedronGeometry(0.048, 0), facadeTrim, {
      x: r * 0.3,
      y: 2.47,
      z: 0.38,
      seed: 1070 + r,
    });
  }

  // Stage 7: Central classical triangular pediment spanning the inner four columns
  const pedShape = new THREE.Shape();
  pedShape.moveTo(-1.14, 0);
  pedShape.lineTo(1.14, 0);
  pedShape.lineTo(0, 0.44);
  pedShape.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(pedShape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.012,
    bevelSegments: 1,
    curveSegments: 1,
  });
  pedGeo.translate(0, 0, -0.21);
  addShaded(stageGroups[7], pedGeo, facadeRose, {
    x: 0,
    y: 2.68,
    z: 0.18,
    jitter: 0.026,
    seed: 1082,
  });
  // Projecting raking pediment cornice rails & central solar disc tympanum boss
  for (const side of [-1, 1]) {
    addBeveledBlock(stageGroups[7], 1.24, 0.07, 0.52, facadeTrim, side * 0.58, 2.91, 0.2, {
      bevel: 0.008,
      rz: side * -0.365,
      seed: 1084 + side,
    });
  }
  addShaded(stageGroups[7], new THREE.CylinderGeometry(0.11, 0.11, 0.06, 8), facadeTrim, {
    x: 0,
    y: 2.86,
    z: 0.42,
    rx: Math.PI / 2,
    seed: 1086,
  });

  // =========================================================================
  // STAGES 8..11 — UPPER ATTIC, BROKEN-PEDIMENT WINGS & THOLOS COLONNADE
  // =========================================================================

  // Stage 8: Upper rock-cut attic pedestal plinth & recessed upper canyon wall bays
  addBeveledBlock(stageGroups[8], 3.52, 0.28, 0.92, facadeRose, 0, 2.82, -0.14, {
    bevel: 0.016,
    seed: 1090,
  });
  for (const sx of [-1.22, 1.22]) {
    addBeveledBlock(stageGroups[8], 0.88, 1.18, 0.44, facadeShadow, sx, 3.54, -0.34, {
      bevel: 0.016,
      seed: 1092,
    });
  }

  // Stage 9: Left and right upper flanking pavilions with paired fluted Corinthian columns
  for (const [cx, sd] of [
    [-1.52, 1096],
    [-0.92, 1099],
    [0.92, 1102],
    [1.52, 1105],
  ]) {
    addFlutedColumn(stageGroups[9], cx, 2.95, 0.12, {
      height: 1.18,
      radius: 0.098,
      shaftColor: facadeRose,
      trimColor: facadeTrim,
      capitalAccent: facadeTrim,
      seed: sd,
    });
  }

  // Stage 10: Iconic SPLIT BROKEN-PEDIMENT WINGS (Petra's unmistakable upper signature!)
  for (const side of [-1, 1]) {
    // Upper horizontal architrave block over each outer wing
    addBeveledBlock(stageGroups[10], 0.94, 0.15, 0.72, facadeTrim, side * 1.22, 4.19, -0.1, {
      bevel: 0.012,
      seed: 1110 + side,
    });
    // Dramatic raking split-pediment triangle sloping UPWARD toward the outer cliff corners
    const wingShape = new THREE.Shape();
    if (side < 0) {
      wingShape.moveTo(-0.48, 0);
      wingShape.lineTo(0.42, 0);
      wingShape.lineTo(-0.44, 0.44);
    } else {
      wingShape.moveTo(-0.42, 0);
      wingShape.lineTo(0.48, 0);
      wingShape.lineTo(0.44, 0.44);
    }
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.56,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.01,
      bevelSegments: 1,
      curveSegments: 1,
    });
    wingGeo.translate(0, 0, -0.28);
    addShaded(stageGroups[10], wingGeo, facadeRose, {
      x: side * 1.22,
      y: 4.26,
      z: -0.06,
      jitter: 0.025,
      seed: 1114 + side,
    });
    // Bold raking cornice cap along the broken pediment diagonal
    addBeveledBlock(stageGroups[10], 1.04, 0.08, 0.66, facadeTrim, side * 1.21, 4.5, -0.04, {
      bevel: 0.01,
      rz: side * 0.44,
      seed: 1118 + side,
    });
  }

  // Stage 11: Central circular *tholos* pavilion drum & ring of 6 fluted Corinthian columns
  addShaded(stageGroups[11], new THREE.CylinderGeometry(0.56, 0.6, 0.14, 10), facadeTrim, {
    x: 0,
    y: 3.02,
    z: -0.08,
    seed: 1122,
  });
  // Recessed cylindrical core of the tholos
  addShaded(stageGroups[11], new THREE.CylinderGeometry(0.36, 0.37, 1.06, 10), facadeShadow, {
    x: 0,
    y: 3.6,
    z: -0.08,
    seed: 1123,
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    addFlutedColumn(stageGroups[11], Math.cos(a) * 0.46, 3.08, -0.08 + Math.sin(a) * 0.46, {
      height: 1.06,
      radius: 0.072,
      shaftColor: facadeRose,
      trimColor: facadeTrim,
      capitalAccent: facadeTrim,
      seed: 1126 + i * 2,
    });
  }

  // =========================================================================
  // STAGES 12..15 — THOLOS ENTABLATURE, CONICAL ROOF, CROWN URN & RELIEFS
  // =========================================================================

  // Stage 12: Circular molded entablature drum & projecting cornice crowning the tholos
  addShaded(stageGroups[12], new THREE.CylinderGeometry(0.58, 0.55, 0.14, 10), facadeTrim, {
    x: 0,
    y: 4.18,
    z: -0.08,
    seed: 1140,
  });
  addShaded(stageGroups[12], new THREE.CylinderGeometry(0.64, 0.59, 0.1, 10), facadeTrim, {
    x: 0,
    y: 4.3,
    z: -0.08,
    seed: 1141,
  });

  // Stage 13: Steeply pitched faceted conical rose-stone tholos roof with concave flare
  const tholosRoofGeo = loftProfile(
    [
      { y: 0, rx: 0.62, rz: 0.62 },
      { y: 0.24, rx: 0.46, rz: 0.46 },
      { y: 0.54, rx: 0.26, rz: 0.26 },
      { y: 0.84, rx: 0.11, rz: 0.11 },
    ],
    10,
  );
  addShaded(stageGroups[13], tholosRoofGeo, facadeRose, {
    x: 0,
    y: 4.34,
    z: -0.08,
    jitter: 0.032,
    aoBottom: 0.1,
    seed: 1144,
  });

  // Stage 14: Giant carved rose-sandstone crown urn (`Al-Khazneh` treasure urn) atop the tholos
  const urnGeo = loftProfile(
    [
      { y: 0, rx: 0.12, rz: 0.12 },
      { y: 0.09, rx: 0.08, rz: 0.08 },
      { y: 0.24, rx: 0.21, rz: 0.21 },
      { y: 0.36, rx: 0.19, rz: 0.19 },
      { y: 0.46, rx: 0.09, rz: 0.09 },
      { y: 0.54, rx: 0.13, rz: 0.13 },
      { y: 0.62, rx: 0.03, rz: 0.03 },
    ],
    8,
  );
  addShaded(stageGroups[14], urnGeo, facadeTrim, {
    x: 0,
    y: 5.16,
    z: -0.08,
    jitter: 0.028,
    seed: 1148,
  });

  // Stage 15: Broken-pediment eagle acroteria reliefs, rock-cut rim ledges & court flagstones
  for (const side of [-1, 1]) {
    // Carved Nabataean eagle / acroterion silhouette crowning the broken pediment apex
    addShaded(stageGroups[15], new THREE.OctahedronGeometry(0.12, 0), facadeTrim, {
      x: side * 1.62,
      y: 4.82,
      z: -0.04,
      seed: 1152 + side,
    });
    // Flanking lower wing carved pedestal finials
    addBeveledBlock(stageGroups[15], 0.28, 0.16, 0.28, facadeTrim, side * 1.52, 2.76, 0.24, {
      bevel: 0.01,
      seed: 1155 + side,
    });
  }
  // Carved sandstone courtyard flagstones paving the forecourt approach
  for (const [fx, fz, fw, fd, sd] of [
    [-0.92, 1.56, 0.72, 0.44, 1160],
    [0.04, 1.64, 0.86, 0.48, 1161],
    [0.98, 1.54, 0.68, 0.42, 1162],
    [-0.42, 2.18, 0.76, 0.38, 1163],
    [0.52, 2.14, 0.72, 0.36, 1164],
  ]) {
    addBeveledBlock(stageGroups[15], fw, 0.055, fd, 0xd8a886, fx, 0.145, fz, {
      bevel: 0.008,
      ry: ((sd % 3) - 1) * 0.08,
      seed: sd,
    });
  }

  // =========================================================================
  // EMBELLISHMENT [0] — LANDSCAPE: DESERT OLEANDER SHRUBS & SANDSTONE BOULDERS
  // =========================================================================
  for (const [ox, oz, sc, sd] of [
    [-2.05, 1.15, 0.95, 1170],
    [2.08, 1.05, 0.9, 1175],
    [-1.78, 1.98, 0.76, 1180],
    [1.82, 1.92, 0.72, 1185],
  ]) {
    // Multi-lobe desert oleander foliage bush
    for (let l = 0; l < 3; l++) {
      const a = (l / 3) * Math.PI * 2 + sd * 0.3;
      const bush = addShaded(
        embellishmentGroups[0],
        new THREE.DodecahedronGeometry(0.18 * sc, 0),
        oleanderLeaf,
        {
          x: ox + Math.cos(a) * 0.1 * sc,
          y: 0.24 * sc + (l % 2) * 0.06,
          z: oz + Math.sin(a) * 0.1 * sc,
          seed: sd + l,
        },
      );
      bush.scale.y = 0.85;
    }
    // Bright rose-pink desert oleander blossoms
    for (let b = 0; b < 3; b++) {
      const a = (b / 3) * Math.PI * 2 + 0.5;
      addShaded(
        embellishmentGroups[0],
        new THREE.OctahedronGeometry(0.048 * sc, 0),
        oleanderBloom,
        {
          x: ox + Math.cos(a) * 0.14 * sc,
          y: 0.36 * sc + (b % 2) * 0.04,
          z: oz + Math.sin(a) * 0.14 * sc,
          seed: sd + 10 + b,
        },
      );
    }
  }
  // Wind-carved rose sandstone canyon boulders
  for (const [bx, bz, sz, sd] of [
    [-2.35, 0.62, 0.3, 1190],
    [2.32, 0.55, 0.26, 1192],
    [1.56, 2.38, 0.22, 1194],
  ]) {
    const rock = displaceWatertight(new THREE.DodecahedronGeometry(sz, 0), {
      ampX: sz * 0.26,
      ampY: sz * 0.22,
      ampZ: sz * 0.26,
      seed: sd,
    });
    const m = addShaded(embellishmentGroups[0], rock, roseDeep, {
      x: bx,
      y: 0.14 + sz * 0.32,
      z: bz,
      jitter: 0.06,
      seed: sd + 1,
    });
    m.scale.y = 0.68;
  }

  // =========================================================================
  // EMBELLISHMENT [1] — ATMOSPHERIC LIGHT: CANYON SUNBEAM & PETRA CANDLES
  // =========================================================================
  // Dramatic vertical-slanting canyon sunbeam slicing down the rose cliff onto the Treasury
  const canyonSun = createVolumetricBeam({
    topRadius: 0.36,
    bottomRadius: 1.55,
    height: 5.2,
    radialSegs: 14,
    color: 0xffdea0,
    opacity: 0.22,
  });
  const sunMesh = addMesh(
    embellishmentGroups[1],
    canyonSun.geometry,
    canyonSun.material,
    0.18,
    3.15,
    0.65,
    false,
    false,
  );
  sunMesh.rotation.z = -0.14;
  sunMesh.rotation.x = 0.08;

  // Petra-by-Night glowing candle luminaries lining the podium steps & desert forecourt
  const diyaLine1 = addDiyaCluster(embellishmentGroups[1], {
    x: 0,
    y: 0.13,
    z: 1.38,
    count: 9,
    radius: 1.38,
    layout: 'line',
    clayColor: 0xc26846,
    flameColor: 0xffc048,
    scale: 0.88,
    seed: 1200,
  });
  const diyaLine2 = addDiyaCluster(embellishmentGroups[1], {
    x: 0,
    y: 0.54,
    z: 0.54,
    count: 7,
    radius: 1.05,
    layout: 'line',
    clayColor: 0xc26846,
    flameColor: 0xffc854,
    scale: 0.82,
    seed: 1208,
  });
  const diyaCluster = addDiyaCluster(embellishmentGroups[1], {
    x: 0,
    y: 0.13,
    z: 2.08,
    count: 7,
    radius: 0.78,
    layout: 'cluster',
    clayColor: 0xc26846,
    flameColor: 0xffbd42,
    scale: 0.85,
    seed: 1216,
  });
  const allFlames: THREE.Mesh[] = [
    ...((diyaLine1.userData.flames as THREE.Mesh[] | undefined) ?? []),
    ...((diyaLine2.userData.flames as THREE.Mesh[] | undefined) ?? []),
    ...((diyaCluster.userData.flames as THREE.Mesh[] | undefined) ?? []),
  ];

  // =========================================================================
  // EMBELLISHMENT [2] — LIVING MOTION: SHIMMERING DESERT DUST MOTES IN SUNBEAM
  // =========================================================================
  const desertMotes = addDriftingParticles(embellishmentGroups[2], {
    count: 20,
    kind: 'mote',
    colors: [0xffd87a, 0xffb55c, 0xfff0c2],
    spread: 2.4,
    minY: 0.65,
    maxY: 5.2,
    size: 0.052,
    seed: 1225,
  });

  // =========================================================================
  // EMBELLISHMENT [3] — RADIANT CROWN: APRICOT DUSK CLOUDS & CANYON-RIM STARS
  // =========================================================================
  const cloudL = addSculptedCloud(embellishmentGroups[3], -2.25, 5.45, -1.65, 0.76, 0xf6c9ae, 1230);
  const cloudR = addSculptedCloud(embellishmentGroups[3], 2.18, 5.25, -1.55, 0.66, 0xf5bfa4, 1235);

  const starMat = emissiveGlow(0xfff0b8, 1.4);
  const stars: { mesh: THREE.Mesh; phase: number; baseScale: number }[] = [];
  const starCoords: [number, number, number, number][] = [
    [-1.45, 5.85, -1.25, 0.075],
    [-0.55, 6.08, -1.45, 0.09],
    [0.62, 6.02, -1.35, 0.08],
    [1.52, 5.78, -1.2, 0.07],
    [0.02, 6.22, -1.55, 0.068],
    [-2.05, 5.15, -0.85, 0.062],
    [2.05, 5.05, -0.85, 0.062],
  ];
  starCoords.forEach(([sx, sy, sz, rad], idx) => {
    const sm = addMesh(
      embellishmentGroups[3],
      new THREE.OctahedronGeometry(rad, 0),
      starMat,
      sx,
      sy,
      sz,
      false,
      false,
    );
    stars.push({ mesh: sm, phase: idx * 1.15, baseScale: 1 });
  });

  return {
    ...scaffold,
    animate: (t, structuralStage, embellishmentTier) => {
      // Softly flickering Petra-by-Night candle luminary flames
      allFlames.forEach((flame) => {
        const phase = (flame.userData.phase as number | undefined) ?? 0;
        const flick =
          1 + Math.sin(t * 7.8 + phase) * 0.16 + Math.cos(t * 11.4 + phase * 1.7) * 0.08;
        flame.scale.set(0.68, 1.55 * flick, 0.68);
      });

      // Shimmering desert dust motes floating in the canyon sunbeam
      desertMotes.particles.forEach((pt) => {
        pt.mesh.position.set(
          pt.baseX + Math.sin(t * 0.75 + pt.phase) * 0.14,
          pt.baseY + Math.sin(t * pt.speed + pt.phase) * 0.22,
          pt.baseZ + Math.cos(t * 0.65 + pt.phase) * 0.12,
        );
        pt.mesh.rotation.y = t * pt.spinSpeed;
      });

      // Subtle canyon sunbeam shimmer
      canyonSun.material.opacity = 0.2 + Math.sin(t * 1.2) * 0.035;

      // Drifting apricot dusk clouds & twinkling canyon-rim stars
      cloudL.position.x = -2.25 + Math.sin(t * 0.26) * 0.18;
      cloudR.position.x = 2.18 + Math.cos(t * 0.24) * 0.16;
      stars.forEach((st) => {
        const twinkle = st.baseScale * (0.78 + Math.sin(t * 3.2 + st.phase) * 0.34);
        st.mesh.scale.set(twinkle * 0.72, twinkle * 1.28, twinkle * 0.72);
        st.mesh.rotation.y = t * 0.6 + st.phase;
      });

      const isLit = structuralStage >= 8 || embellishmentTier >= 2;
      const tierBoost = embellishmentTier >= 2 ? 0.34 : 0;
      hearthLight.intensity = isLit ? 1.08 + tierBoost + Math.sin(t * 2.4) * 0.14 : 0;
    },
  };
}
