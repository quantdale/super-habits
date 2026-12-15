import * as THREE from 'three';
import {
  addBeveledBlock,
  addBlueprintBox,
  addCactusProp,
  addCirclingBirds,
  addDriftingParticles,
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
 * Day 20 — TERRACED ADOBE PUEBLO
 * Ancestral Southwestern Stepped Mudbrick Mesa (Taos / Mesa Verde).
 */
export function buildDay20AdobeMesa(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xf5e8d6,
      goldenBg: 0xf2a772,
      twilightBg: 0x3b2436,
      darkBg: 0x1c1220,
      sunColor: 0xffd7a3,
      hemiSky: 0xf5d4b0,
      hemiGround: 0x5c3424,
    },
    {
      color: 0xff9e48,
      intensity: 0,
      distance: 8.4,
      decay: 1.5,
      x: 0.25,
      y: 1.75,
      z: 1.15,
    },
  );
  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  const adobeWarm = 0xd99b6a;
  const adobeLight = 0xe4b082;
  const adobeShadow = 0xc27f52;
  const mesaOchre = 0xc97b4b;
  const pineViga = 0x765136;
  const cedarDark = 0x5c3e28;
  const turquoise = 0x2fa3a8;
  const turquoiseBright = 0x45bdc2;
  const blanketRed = 0xb8382a;
  const blanketGold = 0xe6b445;
  const chiliRed = 0xc42f26;
  const sageGreen = 0x6f8564;

  // --- ISLAND: Red-Ochre Desert Mesa Plateau ---
  buildSculptedIsland(islandGroup, {
    topColor: mesaOchre,
    rimColor: 0xa85535,
    rockColor: 0x853e29,
    deepRockColor: 0x59291c,
    radius: 3.35,
    depth: 1.9,
    sides: 9,
    cragginess: 0.24,
    seed: 2001,
  });

  // --- BLUEPRINT WIREFRAME (4 Asymmetric Receding Adobe Terraces) ---
  addBlueprintBox(blueprintGroup, 3.85, 0.96, 2.25, -0.05, 0.78, -0.35, 0xeb8d54);
  addBlueprintBox(blueprintGroup, 2.85, 0.92, 1.78, -0.22, 1.72, -0.62, 0xeb8d54);
  addBlueprintBox(blueprintGroup, 1.88, 0.88, 1.35, -0.35, 2.62, -0.82, 0xeb8d54);
  addBlueprintBox(blueprintGroup, 1.18, 0.82, 1.02, -0.45, 3.46, -0.94, 0xeb8d54);

  // Helper: traditional leaning Southwestern peeled-pine pole ladder
  const addPoleLadder = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    length: number,
    rotY = 0,
    tiltX = -0.28,
    seedBase = 2100,
  ) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    g.rotation.x = tiltX;
    for (const sx of [-0.12, 0.12]) {
      addShaded(g, new THREE.CylinderGeometry(0.02, 0.026, length, 6), pineViga, {
        x: sx,
        y: length * 0.5,
        seed: seedBase + (sx > 0 ? 1 : 0),
      });
    }
    const rungs = Math.max(4, Math.floor(length / 0.2));
    for (let i = 0; i < rungs; i++) {
      const ry = 0.16 + i * 0.18;
      if (ry > length - 0.26) break;
      addShaded(g, new THREE.CylinderGeometry(0.015, 0.015, 0.28, 5), cedarDark, {
        y: ry,
        rz: Math.PI / 2,
        seed: seedBase + 10 + i,
      });
    }
    parent.add(g);
    return g;
  };

  // Helper: recessed turquoise-painted adobe doorway or window
  const addTurquoiseOpening = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    isDoor: boolean,
    rotY = 0,
    seedBase = 2120,
  ) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    // Recessed turquoise surround frame
    addBeveledBlock(g, w + 0.09, h + 0.08, 0.07, turquoise, 0, 0, 0, {
      bevel: 0.008,
      seed: seedBase,
    });
    // Wooden pine lintel overhead
    addBeveledBlock(g, w + 0.22, 0.065, 0.1, pineViga, 0, h * 0.5 + 0.055, 0.01, {
      bevel: 0.008,
      seed: seedBase + 1,
    });
    // Interior panel (turquoise paneled door or recessed window glass)
    if (isDoor) {
      addBeveledBlock(g, w - 0.02, h - 0.02, 0.05, turquoiseBright, 0, -0.01, 0.015, {
        bevel: 0.006,
        seed: seedBase + 2,
      });
    } else {
      addMesh(
        g,
        new THREE.BoxGeometry(w - 0.04, h - 0.04, 0.04),
        emissiveGlow(0xffb85c, 0.95),
        0,
        0,
        0.02,
        false,
        false,
      );
      addBeveledBlock(g, 0.025, h, 0.06, turquoise, 0, 0, 0.028, {
        bevel: 0.004,
        seed: seedBase + 3,
      });
    }
    parent.add(g);
    return g;
  };

  // --- STAGE 1 (0): Desert Mesa Terrace Pad & Compacted Adobe Plaza ---
  addShaded(stageGroups[0], new THREE.CylinderGeometry(2.85, 2.98, 0.18, 9), adobeShadow, {
    y: 0.2,
    seed: 2005,
  });
  // Low hand-plastered adobe plaza boundary bench wall on front-right
  addBeveledBlock(stageGroups[0], 1.35, 0.24, 0.22, adobeWarm, 1.55, 0.34, 1.98, {
    bevel: 0.035,
    ry: -0.35,
    seed: 2007,
  });
  addBeveledBlock(stageGroups[0], 0.96, 0.22, 0.22, adobeShadow, -1.96, 0.34, 1.56, {
    bevel: 0.035,
    ry: 0.52,
    seed: 2008,
  });

  // --- STAGE 2 (1): Level-1 Broad Ground-Floor Adobe Mudbrick Blocks ---
  addBeveledBlock(stageGroups[1], 2.55, 0.98, 1.98, adobeWarm, -0.45, 0.78, -0.42, {
    bevel: 0.07,
    seed: 2012,
  });
  addBeveledBlock(stageGroups[1], 1.55, 0.94, 1.72, adobeLight, 1.24, 0.76, -0.24, {
    bevel: 0.065,
    seed: 2013,
  });
  addBeveledBlock(stageGroups[1], 1.18, 0.88, 0.96, adobeShadow, -1.32, 0.72, 0.56, {
    bevel: 0.065,
    seed: 2014,
  });

  // --- STAGE 3 (2): Level-1 Recessed Turquoise Doorways & Windows ---
  addTurquoiseOpening(stageGroups[2], -0.18, 0.62, 0.58, 0.34, 0.56, true, 0, 2020);
  addTurquoiseOpening(stageGroups[2], 1.28, 0.62, 0.62, 0.32, 0.54, true, 0, 2025);
  addTurquoiseOpening(stageGroups[2], -1.32, 0.74, 1.04, 0.28, 0.28, false, 0, 2030);
  addTurquoiseOpening(stageGroups[2], 0.45, 0.82, 0.58, 0.24, 0.24, false, 0, 2035);

  // --- STAGE 4 (3): Protruding Peeled-Pine Ceiling Beams (Vigas) on Level 1 ---
  for (let i = 0; i < 9; i++) {
    const vx = -1.52 + i * 0.4;
    const vz = vx < -0.78 ? 1.06 : vx > 0.52 ? 0.66 : 0.6;
    addShaded(stageGroups[3], new THREE.CylinderGeometry(0.032, 0.036, 0.28, 6), pineViga, {
      x: vx,
      y: 1.16,
      z: vz,
      rx: Math.PI / 2,
      seed: 2042 + i,
    });
  }
  for (let i = 0; i < 4; i++) {
    const vz = -1.15 + i * 0.48;
    addShaded(stageGroups[3], new THREE.CylinderGeometry(0.032, 0.035, 0.26, 6), pineViga, {
      x: 2.04,
      y: 1.14,
      z: vz,
      rz: Math.PI / 2,
      seed: 2054 + i,
    });
  }

  // --- STAGE 5 (4): Rounded Earthen Horno Baking Oven on Lower Plaza ---
  const hornoX = 1.66;
  const hornoZ = 1.26;
  const hornoGeo = loftProfile(
    [
      { y: 0, rx: 0.42, rz: 0.42 },
      { y: 0.16, rx: 0.4, rz: 0.4 },
      { y: 0.42, rx: 0.31, rz: 0.31 },
      { y: 0.62, rx: 0.16, rz: 0.16 },
      { y: 0.72, rx: 0.05, rz: 0.05 },
    ],
    9,
  );
  addShaded(stageGroups[4], hornoGeo, adobeLight, {
    x: hornoX,
    y: 0.28,
    z: hornoZ,
    jitter: 0.04,
    seed: 2062,
  });
  // Dark arched firebox opening on horno front
  addBeveledBlock(stageGroups[4], 0.22, 0.26, 0.12, 0x2a1d17, hornoX - 0.12, 0.44, hornoZ + 0.34, {
    bevel: 0.02,
    ry: -0.32,
    seed: 2063,
  });
  // Stacked juniper firewood billets beside the horno
  for (let i = 0; i < 4; i++) {
    addShaded(stageGroups[4], new THREE.CylinderGeometry(0.028, 0.03, 0.36, 5), cedarDark, {
      x: hornoX + 0.44,
      y: 0.32 + (i > 1 ? 0.05 : 0),
      z: hornoZ - 0.18 + (i % 2) * 0.07,
      rx: Math.PI / 2,
      ry: 0.25,
      seed: 2065 + i,
    });
  }

  // --- STAGE 6 (5): Level-2 Asymmetric Receding Adobe Terraces ---
  addBeveledBlock(stageGroups[5], 2.18, 0.94, 1.56, adobeLight, -0.42, 1.72, -0.64, {
    bevel: 0.065,
    seed: 2072,
  });
  addBeveledBlock(stageGroups[5], 1.14, 0.86, 1.24, adobeWarm, 1.02, 1.68, -0.52, {
    bevel: 0.06,
    seed: 2073,
  });

  // --- STAGE 7 (6): Level-2 Turquoise Doorways, Windows & Projecting Vigas ---
  addTurquoiseOpening(stageGroups[6], -0.48, 1.58, 0.15, 0.32, 0.54, true, 0, 2078);
  addTurquoiseOpening(stageGroups[6], 0.98, 1.56, 0.11, 0.3, 0.5, true, 0, 2083);
  addTurquoiseOpening(stageGroups[6], 0.24, 1.76, 0.15, 0.24, 0.24, false, 0, 2088);
  for (let i = 0; i < 7; i++) {
    const vx = -1.28 + i * 0.42;
    addShaded(stageGroups[6], new THREE.CylinderGeometry(0.03, 0.034, 0.26, 6), pineViga, {
      x: vx,
      y: 2.08,
      z: 0.18,
      rx: Math.PI / 2,
      seed: 2092 + i,
    });
  }

  // --- STAGE 8 (7): Lower Leaning Wooden Pole Ladders (Plaza to Level-2 Terrace) ---
  addPoleLadder(stageGroups[7], 0.22, 0.28, 0.98, 1.48, 0.06, -0.32, 2102);
  addPoleLadder(stageGroups[7], -0.94, 0.28, 1.38, 1.42, 0.18, -0.28, 2120);

  // --- STAGE 9 (8): Level-3 Stepped Upper Adobe Sanctuary Rooms ---
  addBeveledBlock(stageGroups[8], 1.72, 0.9, 1.26, adobeWarm, -0.44, 2.62, -0.82, {
    bevel: 0.06,
    seed: 2138,
  });
  addBeveledBlock(stageGroups[8], 0.78, 0.76, 0.96, adobeShadow, 0.66, 2.54, -0.78, {
    bevel: 0.055,
    seed: 2139,
  });

  // --- STAGE 10 (9): Level-3 Turquoise Openings, Vigas & Mid-Tier Ladder ---
  addTurquoiseOpening(stageGroups[9], -0.46, 2.48, -0.18, 0.3, 0.5, true, 0, 2144);
  addTurquoiseOpening(stageGroups[9], 0.64, 2.54, -0.29, 0.24, 0.24, false, 0, 2149);
  for (let i = 0; i < 5; i++) {
    addShaded(stageGroups[9], new THREE.CylinderGeometry(0.028, 0.032, 0.24, 6), pineViga, {
      x: -1.12 + i * 0.44,
      y: 2.96,
      z: -0.16,
      rx: Math.PI / 2,
      seed: 2154 + i,
    });
  }
  addPoleLadder(stageGroups[9], 0.14, 1.24, 0.44, 1.44, -0.08, -0.3, 2162);

  // --- STAGE 11 (10): Level-4 Crowning Summit Adobe Room & Summit Ladder ---
  addBeveledBlock(stageGroups[10], 1.12, 0.84, 0.94, adobeLight, -0.52, 3.46, -0.94, {
    bevel: 0.058,
    seed: 2180,
  });
  addTurquoiseOpening(stageGroups[10], -0.52, 3.42, -0.46, 0.26, 0.36, false, 0, 2184);
  for (let i = 0; i < 3; i++) {
    addShaded(stageGroups[10], new THREE.CylinderGeometry(0.026, 0.03, 0.22, 6), pineViga, {
      x: -0.84 + i * 0.34,
      y: 3.78,
      z: -0.44,
      rx: Math.PI / 2,
      seed: 2189 + i,
    });
  }
  addPoleLadder(stageGroups[10], -1.04, 2.16, 0.02, 1.42, 0.14, -0.28, 2195);

  // --- STAGE 12 (11): Sculpted Rooftop Adobe Parapet Walls (Muretes) ---
  // Summit parapet rim
  for (const sz of [-0.49, -1.39]) {
    addBeveledBlock(stageGroups[11], 1.12, 0.16, 0.1, adobeWarm, -0.52, 3.94, sz, {
      bevel: 0.022,
      seed: 2210,
    });
  }
  for (const sx of [-1.05, 0.01]) {
    addBeveledBlock(stageGroups[11], 0.1, 0.16, 0.92, adobeWarm, sx, 3.94, -0.94, {
      bevel: 0.022,
      seed: 2212,
    });
  }
  // Level-3, Level-2 & Level-1 front terrace parapets
  addBeveledBlock(stageGroups[11], 1.72, 0.15, 0.1, adobeLight, -0.44, 3.12, -0.22, {
    bevel: 0.02,
    seed: 2214,
  });
  addBeveledBlock(stageGroups[11], 2.16, 0.15, 0.1, adobeWarm, -0.42, 2.24, 0.11, {
    bevel: 0.02,
    seed: 2215,
  });
  addBeveledBlock(stageGroups[11], 1.54, 0.15, 0.1, adobeLight, 1.24, 1.28, 0.58, {
    bevel: 0.02,
    seed: 2216,
  });

  // --- STAGE 13 (12): Ceremonial Kiva Roof Hatch & Prayer-Pole Ladder ---
  const kivaX = -1.36;
  const kivaZ = 1.62;
  addShaded(stageGroups[12], new THREE.CylinderGeometry(0.68, 0.74, 0.34, 12), adobeWarm, {
    x: kivaX,
    y: 0.42,
    z: kivaZ,
    seed: 2222,
  });
  addShaded(stageGroups[12], new THREE.CylinderGeometry(0.66, 0.66, 0.08, 12), adobeShadow, {
    x: kivaX,
    y: 0.6,
    z: kivaZ,
    seed: 2223,
  });
  // Timber-framed ceremonial kiva hatch opening
  addBeveledBlock(stageGroups[12], 0.44, 0.12, 0.42, pineViga, kivaX, 0.66, kivaZ, {
    bevel: 0.014,
    seed: 2224,
  });
  addMesh(
    stageGroups[12],
    new THREE.BoxGeometry(0.32, 0.06, 0.3),
    matte(0x231610, 0.94, 0.02),
    kivaX,
    0.71,
    kivaZ,
    false,
    false,
  );
  // Iconic tall twin ceremonial kiva ladder poles piercing skyward from the hatch
  addPoleLadder(stageGroups[12], kivaX, 0.52, kivaZ + 0.04, 1.55, 0.35, -0.14, 2228);

  // --- STAGE 14 (13): Rooftop Wooden Drying Arbor (Ramada) & Adobe Chimney Pots ---
  // Timber shade ramada on Level-2 right terrace
  const rx = 1.08;
  const rz = -0.34;
  for (const [px, pz] of [
    [-0.36, -0.32],
    [0.36, -0.32],
    [-0.36, 0.32],
    [0.36, 0.32],
  ]) {
    addShaded(stageGroups[13], new THREE.CylinderGeometry(0.028, 0.032, 0.68, 6), pineViga, {
      x: rx + px,
      y: 2.44,
      z: rz + pz,
      seed: 2248,
    });
  }
  for (let i = -2; i <= 2; i++) {
    addShaded(stageGroups[13], new THREE.CylinderGeometry(0.02, 0.022, 0.86, 5), cedarDark, {
      x: rx + i * 0.16,
      y: 2.78,
      z: rz,
      rx: Math.PI / 2,
      seed: 2254 + i,
    });
  }
  // Adobe rooftop chimney pot (chimenea) on summit & Level-3 roof
  const chimneyX = -0.84;
  const chimneyZ = -1.12;
  addShaded(stageGroups[13], new THREE.CylinderGeometry(0.12, 0.16, 0.38, 7), adobeShadow, {
    x: chimneyX,
    y: 4.06,
    z: chimneyZ,
    seed: 2262,
  });
  addShaded(stageGroups[13], new THREE.CylinderGeometry(0.11, 0.14, 0.3, 7), adobeWarm, {
    x: 0.72,
    y: 3.04,
    z: -0.96,
    seed: 2263,
  });

  // --- STAGE 15 (14): Hanging Red Chili Ristras & Adobe Wall Niches ---
  const ristraSpots: [number, number, number][] = [
    [0.08, 0.72, 0.62],
    [1.54, 0.72, 0.66],
    [-0.22, 1.66, 0.19],
  ];
  ristraSpots.forEach(([cx, cy, cz], idx) => {
    for (let k = 0; k < 4; k++) {
      addShaded(stageGroups[14], new THREE.DodecahedronGeometry(0.048, 0), chiliRed, {
        x: cx + (k % 2 === 0 ? -0.015 : 0.015),
        y: cy - k * 0.068,
        z: cz,
        seed: 2268 + idx * 5 + k,
      });
    }
  });

  // --- STAGE 16 (15): Summit Sun-Disc Emblem & Turquoise Kiva Trim ---
  addShaded(stageGroups[15], new THREE.CylinderGeometry(0.16, 0.16, 0.06, 10), blanketGold, {
    x: -0.52,
    y: 3.96,
    z: -0.43,
    rx: Math.PI / 2,
    seed: 2285,
  });
  addShaded(stageGroups[15], new THREE.TorusGeometry(0.68, 0.03, 5, 16), turquoise, {
    x: kivaX,
    y: 0.62,
    z: kivaZ,
    rx: Math.PI / 2,
    seed: 2286,
  });

  // --- EMBELLISHMENT [0]: Saguaro & Prickly Cacti, Woven Blankets, Pottery Jars & Sagebrush ---
  addCactusProp(embellishmentGroups[0], -2.42, 0.18, 0.42, {
    scale: 0.92,
    rotY: 0.45,
    style: 'saguaro',
    color: 0x457d4d,
    seed: 2292,
  });
  addCactusProp(embellishmentGroups[0], 2.48, 0.18, -0.35, {
    scale: 0.84,
    rotY: -0.65,
    style: 'saguaro',
    color: 0x4b8552,
    seed: 2296,
  });
  addCactusProp(embellishmentGroups[0], 2.25, 0.2, 1.52, {
    scale: 0.85,
    rotY: 0.2,
    style: 'prickly',
    color: 0x528a56,
    flowerColor: 0xf4a842,
    seed: 2300,
  });
  addCactusProp(embellishmentGroups[0], -2.18, 0.18, -1.42, {
    scale: 0.78,
    rotY: 1.1,
    style: 'prickly',
    color: 0x4a824e,
    flowerColor: 0xf0883c,
    seed: 2304,
  });

  // Woven red-ochre & gold striped Pueblo blankets draped gracefully over terrace parapets
  const blanketSpots: [number, number, number][] = [
    [-0.86, 2.22, 0.18],
    [1.36, 1.26, 0.64],
    [-0.14, 3.1, -0.15],
  ];
  blanketSpots.forEach(([bx, by, bz], idx) => {
    addBeveledBlock(embellishmentGroups[0], 0.36, 0.34, 0.04, blanketRed, bx, by - 0.1, bz, {
      bevel: 0.008,
      seed: 2310 + idx * 3,
    });
    addBeveledBlock(embellishmentGroups[0], 0.37, 0.06, 0.048, blanketGold, bx, by - 0.16, bz, {
      bevel: 0.005,
      seed: 2311 + idx * 3,
    });
    addBeveledBlock(embellishmentGroups[0], 0.37, 0.05, 0.048, turquoiseBright, bx, by - 0.04, bz, {
      bevel: 0.005,
      seed: 2312 + idx * 3,
    });
  });

  // Hand-coiled clay pottery jars (ollas) on the plaza and rooftop terrace
  const jarCoords: [number, number, number][] = [
    [0.72, 0.32, 1.08],
    [0.94, 0.32, 1.24],
    [-0.58, 0.32, 1.28],
    [0.64, 1.28, 0.38],
  ];
  jarCoords.forEach(([jx, jy, jz], idx) => {
    const jarGeo = loftProfile(
      [
        { y: 0, rx: 0.08, rz: 0.08 },
        { y: 0.12, rx: 0.14, rz: 0.14 },
        { y: 0.22, rx: 0.075, rz: 0.075 },
        { y: 0.26, rx: 0.095, rz: 0.095 },
      ],
      8,
    );
    addShaded(embellishmentGroups[0], jarGeo, idx % 2 === 0 ? 0xb55438 : 0xd6a678, {
      x: jx,
      y: jy,
      z: jz,
      seed: 2324 + idx,
    });
  });

  // Dusty desert sagebrush tufts around mesa rim
  for (const [sx, sz] of [
    [-2.48, 1.38],
    [0.65, 2.38],
    [-0.45, 2.48],
    [2.56, 0.56],
  ]) {
    const sageGeo = displaceWatertight(new THREE.IcosahedronGeometry(0.18, 0), {
      ampX: 0.05,
      ampY: 0.04,
      ampZ: 0.05,
      seed: 2332,
    });
    const sm = addShaded(embellishmentGroups[0], sageGeo, sageGreen, {
      x: sx,
      y: 0.22,
      z: sz,
      seed: 2334,
    });
    sm.scale.set(1.2, 0.7, 1.15);
  }

  // --- EMBELLISHMENT [1]: Warm Sunset Terracotta Sun-Shafts & Horno / Doorway Firelight ---
  const hornoFire = addMesh(
    embellishmentGroups[1],
    new THREE.OctahedronGeometry(0.11, 0),
    emissiveGlow(0xff8e36, 1.45),
    hornoX - 0.14,
    0.42,
    hornoZ + 0.38,
    false,
    false,
  );
  // Warm firelight hearth glow spilling from turquoise doorways & kiva hatch
  for (const [fx, fy, fz] of [
    [-0.18, 0.36, 0.78],
    [1.28, 0.36, 0.82],
    [kivaX, 0.74, kivaZ],
  ]) {
    addMesh(
      embellishmentGroups[1],
      new THREE.CylinderGeometry(0.28, 0.38, 0.02, 8),
      new THREE.MeshBasicMaterial({
        color: 0xffa84c,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      fx,
      fy,
      fz,
      false,
      false,
    );
  }

  const sunShaftA = createVolumetricBeam({
    topRadius: 0.48,
    bottomRadius: 1.55,
    height: 4.1,
    radialSegs: 12,
    color: 0xffb36b,
    opacity: 0.2,
  });
  const sunShaftMesh = addMesh(
    embellishmentGroups[1],
    sunShaftA.geometry,
    sunShaftA.material,
    0.35,
    2.55,
    0.4,
    false,
    false,
  );
  sunShaftMesh.rotation.z = -0.32;
  sunShaftMesh.rotation.x = 0.14;

  // --- EMBELLISHMENT [2]: Curling Juniper Smoke Wisps & Drifting Warm Desert Dust Motes ---
  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0xf4e8dc,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const smokeWisps: {
    mesh: THREE.Mesh;
    originX: number;
    originY: number;
    originZ: number;
    phase: number;
  }[] = [];
  const smokeOrigins: [number, number, number][] = [
    [chimneyX, 4.3, chimneyZ],
    [hornoX, 1.04, hornoZ],
  ];
  smokeOrigins.forEach(([ox, oy, oz], oi) => {
    for (let i = 0; i < 4; i++) {
      const puff = addMesh(
        embellishmentGroups[2],
        new THREE.IcosahedronGeometry(0.09 + i * 0.025, 0),
        smokeMat,
        ox,
        oy + i * 0.24,
        oz,
        false,
        false,
      );
      smokeWisps.push({
        mesh: puff,
        originX: ox,
        originY: oy,
        originZ: oz,
        phase: oi * 1.9 + i * 0.72,
      });
    }
  });

  const desertDust = addDriftingParticles(embellishmentGroups[2], {
    count: 16,
    kind: 'mote',
    colors: [0xffcc78, 0xf2a55e, 0xffe4ad],
    spread: 3.1,
    minY: 0.5,
    maxY: 4.1,
    size: 0.05,
    seed: 2350,
  });

  // --- EMBELLISHMENT [3]: Painted Desert Sunset Clouds & Soaring Desert Hawks ---
  const desertHawks = addCirclingBirds(embellishmentGroups[3], {
    x: -0.25,
    y: 4.85,
    z: -0.45,
    count: 4,
    orbitRadius: 2.45,
    color: 0x6e4732,
    wingSpan: 0.34,
    seed: 2360,
  });
  const sunsetCloudA = addSculptedCloud(
    embellishmentGroups[3],
    -2.05,
    4.65,
    -1.62,
    0.76,
    0xf5a884,
    2365,
  );
  const sunsetCloudB = addSculptedCloud(
    embellishmentGroups[3],
    1.88,
    4.32,
    -1.75,
    0.64,
    0xf7c58c,
    2369,
  );
  const sunsetCloudC = addSculptedCloud(
    embellishmentGroups[3],
    0.35,
    5.05,
    -2.05,
    0.58,
    0xeb8d7d,
    2373,
  );

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      const motionMul = embellishmentTier >= 2 ? 1 : 0.35;

      // Flickering horno baking oven ember & sun-shaft shimmer
      hornoFire.scale.setScalar(0.9 + Math.sin(elapsed * 5.2) * 0.16);
      (sunShaftMesh.material as THREE.MeshBasicMaterial).opacity =
        0.18 + Math.sin(elapsed * 1.4) * 0.04;

      // Curling juniper smoke wisps rising gracefully from chimney & horno
      smokeWisps.forEach((w) => {
        const cycle = (elapsed * 0.32 * motionMul + w.phase) % 1;
        w.mesh.position.y = w.originY + cycle * 1.15;
        w.mesh.position.x = w.originX + Math.sin(cycle * Math.PI * 2 + w.phase) * 0.16;
        w.mesh.position.z = w.originZ + Math.cos(cycle * Math.PI * 1.5 + w.phase) * 0.12;
        const sc = 0.65 + cycle * 1.05;
        w.mesh.scale.setScalar(sc);
      });

      // Warm desert dust motes
      desertDust.particles.forEach((p) => {
        p.mesh.position.x = p.baseX + Math.sin(elapsed * 0.65 * p.speed + p.phase) * 0.26;
        p.mesh.position.z = p.baseZ + Math.cos(elapsed * 0.55 * p.speed + p.phase) * 0.24;
        p.mesh.position.y = p.baseY + Math.sin(elapsed * 1.15 + p.phase) * 0.18;
        p.mesh.rotation.y = elapsed * p.spinSpeed;
      });

      // Soaring desert hawks & painted sunset clouds
      desertHawks.rotation.y = -elapsed * 0.3;
      desertHawks.children.forEach((bird) => {
        const d = bird.userData as {
          leftWing?: THREE.Group;
          rightWing?: THREE.Group;
          phase?: number;
          baseY?: number;
        };
        const flap = Math.sin(elapsed * 4.2 + (d.phase ?? 0)) * 0.32;
        if (d.leftWing) d.leftWing.rotation.z = -0.18 - flap;
        if (d.rightWing) d.rightWing.rotation.z = 0.18 + flap;
        bird.position.y = (d.baseY ?? 0) + Math.sin(elapsed * 1.2 + (d.phase ?? 0)) * 0.14;
      });
      sunsetCloudA.position.x = -2.05 + Math.sin(elapsed * 0.22) * 0.22;
      sunsetCloudB.position.x = 1.88 + Math.cos(elapsed * 0.2) * 0.2;
      sunsetCloudC.position.x = 0.35 + Math.sin(elapsed * 0.18 + 1.0) * 0.18;

      const lit = structuralStage >= 8 || embellishmentTier >= 2;
      const baseIntensity = embellishmentTier >= 2 ? 1.4 : 0.92;
      hearthLight.intensity = lit ? baseIntensity + Math.sin(elapsed * 2.6) * 0.09 : 0;
    },
  };
}
