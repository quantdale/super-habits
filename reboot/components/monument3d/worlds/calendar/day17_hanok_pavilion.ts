import * as THREE from 'three';
import {
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCylinder,
  addDriftingParticles,
  addGlowingLantern,
  addLotusCluster,
  addMesh,
  addSculptedCloud,
  addShaded,
  addWaterPool,
  addWillowTree,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * Day 17 — MOON-POND HANOK PAVILION
 * Joseon Korean Lakeside Timber Pavilion (Gyeonghoeru) over a Granite Lotus Pond.
 */
export function buildDay17HanokPavilion(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xe6eff0,
      goldenBg: 0xf4cfb0,
      twilightBg: 0x24334b,
      darkBg: 0x121c2c,
      sunColor: 0xffe9c8,
      hemiSky: 0xcbe4e8,
      hemiGround: 0x2f4348,
    },
    {
      color: 0xffc774,
      intensity: 0,
      distance: 8.5,
      decay: 1.55,
      x: 0,
      y: 2.05,
      z: 0.35,
    },
  );
  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  const graniteLight = 0xd8d3c8;
  const graniteMid = 0xbfbab0;
  const graniteDark = 0x8e8b84;
  const pineWarm = 0xa87144;
  const pineDark = 0x5c3e2a;
  const koreanRed = 0xa6352c;
  const dancheongTeal = 0x2f8a78;
  const dancheongRed = 0xc94032;
  const dancheongGold = 0xe0b248;
  const giwaSlate = 0x353c48;
  const giwaWhite = 0xf0ece2;
  const hanjiCream = 0xf5ecd8;
  const pondWater = 0x2d7f8c;
  const pondBasin = 0x17454f;

  // --- ISLAND: Calm Lakeside Stone Terrace Island ---
  buildSculptedIsland(islandGroup, {
    topColor: 0x6f8764,
    rimColor: 0x8a897e,
    rockColor: 0x5a5f5d,
    deepRockColor: 0x3e4445,
    radius: 3.4,
    depth: 1.75,
    sides: 8,
    cragginess: 0.15,
    seed: 1701,
  });

  // --- BLUEPRINT WIREFRAME ---
  addBlueprintBox(blueprintGroup, 4.9, 0.24, 4.5, 0, 0.24, 0, 0x4ca9b8);
  addBlueprintBox(blueprintGroup, 3.2, 0.95, 2.3, 0, 0.86, -0.2, 0x4ca9b8);
  addBlueprintBox(blueprintGroup, 3.6, 1.1, 2.6, 0, 1.92, -0.2, 0x4ca9b8);
  addBlueprintCylinder(blueprintGroup, 1.15, 2.45, 1.12, 4, 0, 3.04, -0.2, 0x4ca9b8);

  // --- STAGE 1 (0): Square Granite-Walled Reflective Lotus Pond ---
  addWaterPool(stageGroups[0], {
    x: 0,
    y: 0.12,
    z: 0,
    width: 4.95,
    depth: 4.55,
    shape: 'rect',
    waterColor: pondWater,
    copingColor: graniteLight,
    basinColor: pondBasin,
    copingHeight: 0.22,
    seed: 1705,
  });
  // Corner granite coping anchor stones
  for (const sx of [-2.42, 2.42]) {
    for (const sz of [-2.22, 2.22]) {
      addBeveledBlock(stageGroups[0], 0.26, 0.28, 0.26, graniteMid, sx, 0.26, sz, {
        bevel: 0.016,
        seed: 1708,
      });
    }
  }

  // --- STAGE 2 (1): Central Submerged Granite Pavilion Island Platform ---
  addBeveledBlock(stageGroups[1], 3.16, 0.28, 2.32, graniteMid, 0, 0.26, -0.28, {
    bevel: 0.022,
    seed: 1712,
  });
  addBeveledBlock(stageGroups[1], 3.24, 0.09, 2.4, graniteLight, 0, 0.42, -0.28, {
    bevel: 0.014,
    seed: 1713,
  });

  // --- STAGE 3 (2): Three Slender Flat Granite Footbridges ---
  const bridgeXs = [-0.94, 0, 0.94];
  bridgeXs.forEach((bx, idx) => {
    // Granite bridge slab spanning from front pond rim (z = +2.15) to pavilion island (z = +0.86)
    addBeveledBlock(stageGroups[2], 0.44, 0.085, 1.38, graniteLight, bx, 0.39, 1.5, {
      bevel: 0.012,
      seed: 1718 + idx * 4,
    });
    // Low side granite bridge curbs
    for (const side of [-1, 1]) {
      addBeveledBlock(stageGroups[2], 0.055, 0.1, 1.34, graniteMid, bx + side * 0.21, 0.45, 1.5, {
        bevel: 0.008,
        seed: 1719 + idx * 4 + side,
      });
    }
    // Mid-span stone bridge pier standing in water
    addBeveledBlock(stageGroups[2], 0.26, 0.26, 0.18, graniteDark, bx, 0.24, 1.5, {
      bevel: 0.012,
      seed: 1721 + idx * 4,
    });
    // Bridge entrance threshold stone on shore
    addBeveledBlock(stageGroups[2], 0.56, 0.07, 0.26, graniteLight, bx, 0.36, 2.26, {
      bevel: 0.01,
      seed: 1723 + idx * 4,
    });
  });

  // --- STAGE 4 (3): Grid of Tall Granite Support Piers (Outer Square + Inner Cylindrical) ---
  const pierXs = [-1.32, -0.44, 0.44, 1.32];
  const pierZs = [-1.2, -0.28, 0.64];
  pierXs.forEach((px, ix) => {
    pierZs.forEach((pz, iz) => {
      const isInner = ix > 0 && ix < 3 && iz === 1;
      // Stone base plinth
      addBeveledBlock(stageGroups[3], 0.26, 0.1, 0.26, graniteDark, px, 0.5, pz, {
        bevel: 0.01,
        seed: 1735 + ix * 5 + iz,
      });
      if (isInner) {
        addShaded(stageGroups[3], new THREE.CylinderGeometry(0.095, 0.11, 0.78, 8), graniteLight, {
          x: px,
          y: 0.92,
          z: pz,
          seed: 1745 + ix * 5 + iz,
        });
      } else {
        addBeveledBlock(stageGroups[3], 0.19, 0.78, 0.19, graniteLight, px, 0.92, pz, {
          bevel: 0.014,
          seed: 1755 + ix * 5 + iz,
        });
      }
      // Dark timber cushion capital on top of each stone pier
      addBeveledBlock(stageGroups[3], 0.24, 0.07, 0.24, pineDark, px, 1.33, pz, {
        bevel: 0.008,
        seed: 1765 + ix * 5 + iz,
      });
    });
  });

  // --- STAGE 5 (4): Broad Elevated Wooden Pavilion Veranda Deck ---
  // Longitudinal and transverse heavy timber floor girders
  for (const gz of pierZs) {
    addBeveledBlock(stageGroups[4], 3.42, 0.1, 0.14, pineDark, 0, 1.4, gz, {
      bevel: 0.01,
      seed: 1776,
    });
  }
  for (const gx of pierXs) {
    addBeveledBlock(stageGroups[4], 0.14, 0.1, 2.48, pineDark, gx, 1.4, -0.28, {
      bevel: 0.01,
      seed: 1778,
    });
  }
  // Wide elevated wooden veranda deck (maru)
  addBeveledBlock(stageGroups[4], 3.56, 0.1, 2.58, pineWarm, 0, 1.48, -0.28, {
    bevel: 0.014,
    seed: 1780,
  });
  // Perimeter red-lacquered deck apron trim
  addBeveledBlock(stageGroups[4], 3.64, 0.06, 2.66, koreanRed, 0, 1.44, -0.28, {
    bevel: 0.008,
    seed: 1781,
  });

  // --- STAGE 6 (5): Warm Red-and-Pine Lattice Balustrade (Gyejanak) ---
  const railY = 1.54;
  const railH = 0.28;
  const deckW = 3.52;
  const deckD = 2.54;
  const deckZ = -0.28;

  // Front & back handrails + lattice rails
  for (const side of [-1, 1]) {
    const rz = deckZ + side * (deckD * 0.5 - 0.05);
    addBeveledBlock(stageGroups[5], deckW, 0.045, 0.065, koreanRed, 0, railY + railH, rz, {
      bevel: 0.006,
      seed: 1785 + side,
    });
    addBeveledBlock(
      stageGroups[5],
      deckW - 0.08,
      0.032,
      0.045,
      pineWarm,
      0,
      railY + railH * 0.45,
      rz,
      {
        bevel: 0.004,
        seed: 1787 + side,
      },
    );
    for (let i = 0; i <= 8; i++) {
      const px = -deckW * 0.48 + (i / 8) * (deckW * 0.96);
      const isCorner = i === 0 || i === 8;
      addBeveledBlock(
        stageGroups[5],
        isCorner ? 0.075 : 0.038,
        railH + (isCorner ? 0.06 : 0),
        isCorner ? 0.075 : 0.038,
        isCorner ? koreanRed : pineWarm,
        px,
        railY + railH * 0.5,
        rz,
        { bevel: 0.005, seed: 1790 + i },
      );
    }
  }
  // Left & right handrails + posts
  for (const side of [-1, 1]) {
    const rx = side * (deckW * 0.5 - 0.05);
    addBeveledBlock(stageGroups[5], 0.065, 0.045, deckD, koreanRed, rx, railY + railH, deckZ, {
      bevel: 0.006,
      seed: 1802 + side,
    });
    addBeveledBlock(
      stageGroups[5],
      0.045,
      0.032,
      deckD - 0.08,
      pineWarm,
      rx,
      railY + railH * 0.45,
      deckZ,
      {
        bevel: 0.004,
        seed: 1804 + side,
      },
    );
    for (let i = 1; i < 6; i++) {
      const pz = deckZ - deckD * 0.46 + (i / 6) * (deckD * 0.92);
      addBeveledBlock(stageGroups[5], 0.038, railH, 0.038, pineWarm, rx, railY + railH * 0.5, pz, {
        bevel: 0.005,
        seed: 1808 + i,
      });
    }
  }

  // --- STAGE 7 (6): Open Timber Pavilion Pillars & Raised Inner Royal Floor ---
  addBeveledBlock(stageGroups[6], 2.52, 0.08, 1.56, pineWarm, 0, 1.56, deckZ, {
    bevel: 0.01,
    seed: 1815,
  });
  const colXs = [-1.36, -0.46, 0.46, 1.36];
  const colZs = [deckZ - 0.96, deckZ + 0.96];
  colXs.forEach((cx, ix) => {
    colZs.forEach((cz, iz) => {
      addShaded(stageGroups[6], new THREE.CylinderGeometry(0.085, 0.095, 0.08, 8), graniteLight, {
        x: cx,
        y: 1.56,
        z: cz,
        seed: 1818 + ix * 3 + iz,
      });
      addShaded(stageGroups[6], new THREE.CylinderGeometry(0.068, 0.076, 1.06, 8), koreanRed, {
        x: cx,
        y: 2.12,
        z: cz,
        seed: 1828 + ix * 3 + iz,
      });
    });
  });
  // Side middle timber pillars
  for (const sx of [-1.36, 1.36]) {
    addShaded(stageGroups[6], new THREE.CylinderGeometry(0.068, 0.076, 1.06, 8), koreanRed, {
      x: sx,
      y: 2.12,
      z: deckZ,
      seed: 1840,
    });
  }

  // --- STAGE 8 (7): Folded Changho Screen Doors & Warm Translucent Core ---
  // Glowing translucent hanji inner pavilion core
  addBeveledBlock(stageGroups[7], 2.08, 0.88, 1.24, pineDark, 0, 2.02, deckZ, {
    bevel: 0.012,
    seed: 1845,
  });
  // Luminous hanji paper shoji panels on front, back & sides
  for (const side of [-1, 1]) {
    for (const px of [-0.66, 0, 0.66]) {
      addMesh(
        stageGroups[7],
        new THREE.BoxGeometry(0.54, 0.72, 0.03),
        emissiveGlow(0xffdf9e, 1.05),
        px,
        2.02,
        deckZ + side * 0.63,
        false,
        false,
      );
      // Delicate pine lattice mullions
      addBeveledBlock(stageGroups[7], 0.56, 0.025, 0.045, pineWarm, px, 2.02, deckZ + side * 0.64, {
        bevel: 0.003,
        seed: 1848,
      });
      addBeveledBlock(stageGroups[7], 0.025, 0.74, 0.045, pineWarm, px, 2.02, deckZ + side * 0.64, {
        bevel: 0.003,
        seed: 1849,
      });
    }
  }
  // Folded-up outer changho summer screens suspended horizontally under the front veranda lintel
  for (const px of [-0.91, 0, 0.91]) {
    addBeveledBlock(stageGroups[7], 0.76, 0.045, 0.34, hanjiCream, px, 2.48, deckZ + 0.82, {
      bevel: 0.006,
      rx: 0.14,
      seed: 1852,
    });
    addBeveledBlock(stageGroups[7], 0.8, 0.022, 0.36, pineWarm, px, 2.46, deckZ + 0.82, {
      bevel: 0.004,
      rx: 0.14,
      seed: 1853,
    });
  }

  // --- STAGE 9 (8): Upper Timber Lintel Beams & Coffered Ceiling ---
  addBeveledBlock(stageGroups[8], 2.94, 0.12, 2.08, pineDark, 0, 2.66, deckZ, {
    bevel: 0.012,
    seed: 1858,
  });
  for (const bz of [deckZ - 0.96, deckZ + 0.96]) {
    addBeveledBlock(stageGroups[8], 3.16, 0.09, 0.13, dancheongTeal, 0, 2.62, bz, {
      bevel: 0.008,
      seed: 1860,
    });
  }
  for (const bx of [-1.36, 1.36]) {
    addBeveledBlock(stageGroups[8], 0.13, 0.09, 2.2, dancheongTeal, bx, 2.62, deckZ, {
      bevel: 0.008,
      seed: 1862,
    });
  }

  // --- STAGE 10 (9): Colorful Teal-and-Vermilion Dancheong Bracket Eaves ---
  const bracketY = 2.75;
  for (let i = 0; i < 7; i++) {
    const bx = -1.32 + (i / 6) * 2.64;
    for (const sz of [-1, 1]) {
      const bz = deckZ + sz * 1.04;
      addBeveledBlock(stageGroups[9], 0.18, 0.075, 0.22, dancheongTeal, bx, bracketY, bz, {
        bevel: 0.008,
        seed: 1865 + i,
      });
      addBeveledBlock(stageGroups[9], 0.13, 0.065, 0.28, dancheongRed, bx, bracketY + 0.065, bz, {
        bevel: 0.007,
        seed: 1875 + i,
      });
      addBeveledBlock(stageGroups[9], 0.09, 0.04, 0.32, dancheongGold, bx, bracketY + 0.11, bz, {
        bevel: 0.005,
        seed: 1885 + i,
      });
    }
  }
  for (let i = 0; i < 5; i++) {
    const bz = deckZ - 0.88 + (i / 4) * 1.76;
    for (const sx of [-1, 1]) {
      const bx = sx * 1.44;
      addBeveledBlock(stageGroups[9], 0.22, 0.075, 0.18, dancheongTeal, bx, bracketY, bz, {
        bevel: 0.008,
        seed: 1895 + i,
      });
      addBeveledBlock(stageGroups[9], 0.28, 0.065, 0.13, dancheongRed, bx, bracketY + 0.065, bz, {
        bevel: 0.007,
        seed: 1902 + i,
      });
    }
  }

  // --- STAGE 11 (10): Deep Overhanging Rafter Apron & Painted Rafter Tails ---
  addBeveledBlock(stageGroups[10], 3.74, 0.08, 2.74, pineDark, 0, 2.9, deckZ, {
    bevel: 0.012,
    seed: 1910,
  });
  for (let i = 0; i < 11; i++) {
    const rx = -1.68 + (i / 10) * 3.36;
    for (const sz of [-1, 1]) {
      addBeveledBlock(
        stageGroups[10],
        0.048,
        0.048,
        0.34,
        i % 2 === 0 ? dancheongTeal : pineWarm,
        rx,
        2.9,
        deckZ + sz * 1.38,
        { bevel: 0.005, seed: 1915 + i },
      );
    }
  }
  for (let i = 0; i < 7; i++) {
    const rz = deckZ - 1.16 + (i / 6) * 2.32;
    for (const sx of [-1, 1]) {
      addBeveledBlock(
        stageGroups[10],
        0.34,
        0.048,
        0.048,
        i % 2 === 0 ? dancheongRed : pineWarm,
        sx * 1.88,
        2.9,
        rz,
        { bevel: 0.005, seed: 1930 + i },
      );
    }
  }

  // --- STAGE 12 (11): Sweeping Concave Giwa Lower Eaves Skirt ---
  const roofLowerGeo = loftProfile(
    [
      {
        y: 2.94,
        rx: 2.82,
        rz: 2.18,
        oz: deckZ,
        shape: () => ({ rMul: 1.04, dy: 0.13 }),
      },
      {
        y: 3.16,
        rx: 2.38,
        rz: 1.78,
        oz: deckZ,
      },
      {
        y: 3.44,
        rx: 1.92,
        rz: 1.38,
        oz: deckZ,
      },
    ],
    4,
    { angleOffset: Math.PI / 4 },
  );
  addShaded(stageGroups[11], roofLowerGeo, giwaSlate, {
    jitter: 0.032,
    aoBottom: 0.14,
    seed: 1945,
  });

  // --- STAGE 13 (12): Sweeping Concave Giwa Upper Hipped Roof & Tile Ribs ---
  const roofUpperGeo = loftProfile(
    [
      { y: 3.42, rx: 1.96, rz: 1.4, oz: deckZ },
      { y: 3.74, rx: 1.44, rz: 0.92, oz: deckZ },
      { y: 4.08, rx: 0.94, rz: 0.42, oz: deckZ },
      { y: 4.24, rx: 0.72, rz: 0.12, oz: deckZ },
    ],
    4,
    { angleOffset: Math.PI / 4 },
  );
  addShaded(stageGroups[12], roofUpperGeo, giwaSlate, {
    jitter: 0.03,
    aoBottom: 0.1,
    seed: 1950,
  });
  // Crisp parallel ceramic tile ribs across front & back roof slopes
  for (let i = -5; i <= 5; i++) {
    const tx = i * 0.3;
    for (const sz of [-1, 1]) {
      addBeveledBlock(stageGroups[12], 0.036, 0.038, 1.48, 0x262c36, tx, 3.58, deckZ + sz * 0.78, {
        bevel: 0.004,
        rx: sz * 0.56,
        seed: 1955 + i,
      });
    }
  }

  // --- STAGE 14 (13): White Yangseong Ridge Spine & Diagonal Hip Ridges ---
  addBeveledBlock(stageGroups[13], 1.56, 0.16, 0.18, giwaWhite, 0, 4.28, deckZ, {
    bevel: 0.022,
    seed: 1970,
  });
  addBeveledBlock(stageGroups[13], 1.68, 0.06, 0.22, giwaSlate, 0, 4.38, deckZ, {
    bevel: 0.01,
    seed: 1971,
  });
  // Four sweeping white diagonal hip ridges running from the ridge ends to upturned roof corners
  const corners = [
    { sx: -1, sz: -1 },
    { sx: 1, sz: -1 },
    { sx: -1, sz: 1 },
    { sx: 1, sz: 1 },
  ];
  corners.forEach(({ sx, sz }, idx) => {
    const start = new THREE.Vector3(sx * 0.74, 4.26, deckZ + sz * 0.08);
    const end = new THREE.Vector3(sx * 2.04, 3.09, deckZ + sz * 1.58);
    const mid = start.clone().add(end).multiplyScalar(0.5);
    const dir = end.clone().sub(start);
    const len = dir.length();
    const hipMesh = addBeveledBlock(
      stageGroups[13],
      0.085,
      0.1,
      len,
      giwaWhite,
      mid.x,
      mid.y,
      mid.z,
      { bevel: 0.012, seed: 1975 + idx },
    );
    hipMesh.lookAt(end);
  });

  // --- STAGE 15 (14): Ceramic Guardian Finials (Japsang) & Upturned Eave Tips ---
  for (const sx of [-0.84, 0.84]) {
    addBeveledBlock(stageGroups[14], 0.14, 0.26, 0.2, giwaWhite, sx, 4.44, deckZ, {
      bevel: 0.018,
      rz: -sx * 0.18,
      seed: 1982,
    });
  }
  corners.forEach(({ sx, sz }, idx) => {
    // 3 miniature ceramic guardian figurines marching down each lower corner hip
    for (let f = 0; f < 3; f++) {
      const t = 0.56 + f * 0.14;
      const fx = sx * (0.74 + (2.02 - 0.74) * t);
      const fy = 4.26 + (3.14 - 4.26) * t + 0.09;
      const fz = deckZ + sz * (0.08 + (1.56 - 0.08) * t);
      addShaded(stageGroups[14], new THREE.ConeGeometry(0.042, 0.13, 5), giwaWhite, {
        x: fx,
        y: fy,
        z: fz,
        seed: 1986 + idx * 4 + f,
      });
    }
    // Upturned corner horn cap
    addBeveledBlock(
      stageGroups[14],
      0.14,
      0.11,
      0.14,
      giwaSlate,
      sx * 2.06,
      3.14,
      deckZ + sz * 1.6,
      { bevel: 0.014, ry: Math.PI / 4, seed: 2000 + idx },
    );
  });

  // --- STAGE 16 (15): Painted Front Calligraphy Plaque (Hyeonpan) & Eave Wind-Chimes ---
  addBeveledBlock(stageGroups[15], 0.78, 0.28, 0.07, 0x222630, 0, 2.74, deckZ + 1.18, {
    bevel: 0.01,
    rx: 0.14,
    seed: 2006,
  });
  addBeveledBlock(stageGroups[15], 0.84, 0.33, 0.045, dancheongGold, 0, 2.74, deckZ + 1.16, {
    bevel: 0.008,
    rx: 0.14,
    seed: 2007,
  });
  const bellMat = matte(dancheongGold, 0.36, 0.62);
  corners.forEach(({ sx, sz }) => {
    addMesh(
      stageGroups[15],
      new THREE.ConeGeometry(0.045, 0.09, 5),
      bellMat,
      sx * 1.98,
      2.96,
      deckZ + sz * 1.52,
      false,
      false,
    );
  });

  // --- EMBELLISHMENT [0]: Floating Pink Lotus Pads, Weeping Willow & Granite Lanterns ---
  const lotusGroups: THREE.Group[] = [];
  lotusGroups.push(
    addLotusCluster(embellishmentGroups[0], -1.82, 0.27, 1.48, {
      scale: 0.96,
      pads: 5,
      blossoms: 2,
      petalColor: 0xf7a1be,
      seed: 2010,
    }),
  );
  lotusGroups.push(
    addLotusCluster(embellishmentGroups[0], 1.88, 0.27, 1.38, {
      scale: 0.92,
      pads: 4,
      blossoms: 2,
      petalColor: 0xffb3cb,
      seed: 2018,
    }),
  );
  lotusGroups.push(
    addLotusCluster(embellishmentGroups[0], 1.96, 0.27, -1.62, {
      scale: 0.84,
      pads: 4,
      blossoms: 1,
      petalColor: 0xf599b8,
      seed: 2026,
    }),
  );

  // Graceful weeping willow leaning over rear-left pond bank
  addWillowTree(embellishmentGroups[0], -2.38, 0.16, -1.78, {
    scale: 1.06,
    rotY: 0.65,
    canopyColor: 0x4b8a58,
    frondColor: 0x6ca86c,
    curtains: 10,
    seed: 2035,
  });

  // Twin carved granite Joseon garden lanterns flanking the stone bridges
  for (const sx of [-1.52, 1.52]) {
    const lanternStone = new THREE.Group();
    lanternStone.position.set(sx, 0.34, 2.24);
    addBeveledBlock(lanternStone, 0.24, 0.08, 0.24, graniteMid, 0, 0.04, 0, {
      bevel: 0.01,
      seed: 2042,
    });
    addShaded(lanternStone, new THREE.CylinderGeometry(0.065, 0.085, 0.34, 6), graniteLight, {
      y: 0.25,
      seed: 2043,
    });
    addMesh(
      lanternStone,
      new THREE.CylinderGeometry(0.085, 0.085, 0.15, 6),
      emissiveGlow(0xffd27a, 1.25),
      0,
      0.48,
      0,
      false,
      false,
    );
    addShaded(lanternStone, new THREE.ConeGeometry(0.22, 0.16, 6), graniteMid, {
      y: 0.62,
      seed: 2044,
    });
    embellishmentGroups[0].add(lanternStone);
  }

  // --- EMBELLISHMENT [1]: Warm Paper Lanterns Under Eaves & Luminous Pond Reflections ---
  const eavesLanterns: THREE.Group[] = [];
  const lanternPositions: [number, number, number][] = [
    [-1.56, 2.86, deckZ + 1.22],
    [1.56, 2.86, deckZ + 1.22],
    [-1.56, 2.86, deckZ - 1.22],
    [1.56, 2.86, deckZ - 1.22],
    [0, 2.82, deckZ + 1.24],
  ];
  lanternPositions.forEach(([lx, ly, lz], idx) => {
    eavesLanterns.push(
      addGlowingLantern(embellishmentGroups[1], {
        x: lx,
        y: ly,
        z: lz,
        scale: 0.78,
        style: 'paper',
        color: idx === 4 ? 0xffd178 : 0xff7852,
        frameColor: pineDark,
        cordLength: 0.18,
        seed: 2050 + idx * 5,
      }),
    );
  });

  // Luminous golden water reflection bars across the front lotus pond
  const reflectionBars: THREE.Mesh[] = [];
  const reflMat = new THREE.MeshBasicMaterial({
    color: 0xffd98a,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const reflConfigs = [
    { x: -1.48, z: 1.56, w: 0.56 },
    { x: 1.48, z: 1.56, w: 0.56 },
    { x: -0.48, z: 1.42, w: 0.32 },
    { x: 0.48, z: 1.42, w: 0.32 },
    { x: 0, z: 1.88, w: 0.82 },
  ];
  reflConfigs.forEach((rc) => {
    const bar = addMesh(
      embellishmentGroups[1],
      new THREE.BoxGeometry(rc.w, 0.012, 0.08),
      reflMat,
      rc.x,
      0.275,
      rc.z,
      false,
      false,
    );
    reflectionBars.push(bar);
  });

  // Subtle moonlight veil descending onto the water pavilion
  const moonVeil = createVolumetricBeam({
    topRadius: 0.65,
    bottomRadius: 1.75,
    height: 3.4,
    radialSegs: 12,
    color: 0xffe4a8,
    opacity: 0.15,
  });
  const moonVeilMesh = addMesh(
    embellishmentGroups[1],
    moonVeil.geometry,
    moonVeil.material,
    0,
    2.85,
    deckZ,
    false,
    false,
  );

  // --- EMBELLISHMENT [2]: Pond Shimmer Ripples & Drifting Lakeside Firefly Motes ---
  const fireflies = addDriftingParticles(embellishmentGroups[2], {
    count: 16,
    kind: 'mote',
    colors: [0xffe084, 0xfff2bd, 0x9ef0dc],
    spread: 3.1,
    minY: 0.45,
    maxY: 3.6,
    size: 0.052,
    seed: 2075,
  });
  const pondRipples: THREE.Mesh[] = [];
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xcff6ff,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });
  for (const [rx, rz] of [
    [-1.78, 1.44],
    [1.84, 1.36],
    [1.88, -1.52],
  ]) {
    const rRing = addMesh(
      embellishmentGroups[2],
      new THREE.TorusGeometry(0.38, 0.012, 4, 14),
      rippleMat,
      rx,
      0.275,
      rz,
      false,
      false,
    );
    rRing.rotation.x = Math.PI / 2;
    pondRipples.push(rRing);
  }

  // --- EMBELLISHMENT [3]: Glowing Full Harvest Moon & Drifting Silk Mist Clouds ---
  const harvestMoon = new THREE.Group();
  harvestMoon.position.set(1.68, 4.72, -1.78);
  addMesh(
    harvestMoon,
    new THREE.IcosahedronGeometry(0.62, 1),
    emissiveGlow(0xfff0c2, 1.25),
    0,
    0,
    0,
    false,
    false,
  );
  addMesh(
    harvestMoon,
    new THREE.IcosahedronGeometry(0.84, 1),
    new THREE.MeshBasicMaterial({
      color: 0xffe49c,
      transparent: true,
      opacity: 0.15,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    0,
    0,
    0,
    false,
    false,
  );
  embellishmentGroups[3].add(harvestMoon);

  const mistCloudA = addSculptedCloud(
    embellishmentGroups[3],
    -2.05,
    4.35,
    -1.55,
    0.72,
    0xf7f2e8,
    2090,
  );
  const mistCloudB = addSculptedCloud(
    embellishmentGroups[3],
    1.15,
    4.18,
    -1.95,
    0.62,
    0xf3ece0,
    2094,
  );
  const mistCloudC = addSculptedCloud(
    embellishmentGroups[3],
    2.15,
    3.88,
    -0.75,
    0.5,
    0xf7f2e8,
    2098,
  );

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      const motionMul = embellishmentTier >= 2 ? 1 : 0.35;

      // Gently swaying paper lanterns
      eavesLanterns.forEach((lantern, idx) => {
        lantern.rotation.z = Math.sin(elapsed * 1.65 + idx * 1.3) * 0.095 * motionMul;
        lantern.rotation.x = Math.cos(elapsed * 1.25 + idx * 0.9) * 0.06 * motionMul;
      });

      // Subtly bobbing lotus clusters & pond ripples
      lotusGroups.forEach((lotus, idx) => {
        lotus.position.y = 0.27 + Math.sin(elapsed * 1.4 + idx * 2.1) * 0.018 * motionMul;
        lotus.rotation.y = Math.sin(elapsed * 0.5 + idx) * 0.08;
      });
      pondRipples.forEach((r, idx) => {
        const pulse = 0.85 + ((elapsed * 0.38 + idx * 0.33) % 1) * 0.55;
        r.scale.set(pulse, pulse, 1);
      });
      reflectionBars.forEach((bar, idx) => {
        bar.scale.x = 0.88 + Math.sin(elapsed * 2.2 + idx * 1.4) * 0.16;
      });
      (moonVeilMesh.material as THREE.MeshBasicMaterial).opacity =
        0.13 + Math.sin(elapsed * 1.4) * 0.03;

      // Firefly / water-light motes
      fireflies.particles.forEach((p) => {
        p.mesh.position.x = p.baseX + Math.sin(elapsed * 0.8 * p.speed + p.phase) * 0.22;
        p.mesh.position.z = p.baseZ + Math.cos(elapsed * 0.7 * p.speed + p.phase) * 0.22;
        p.mesh.position.y = p.baseY + Math.sin(elapsed * 1.35 + p.phase) * 0.18;
        p.mesh.rotation.y = elapsed * p.spinSpeed;
      });

      // Harvest moon & silk mist clouds
      harvestMoon.position.y = 4.72 + Math.sin(elapsed * 0.65) * 0.07;
      mistCloudA.position.x = -2.05 + Math.sin(elapsed * 0.26) * 0.24;
      mistCloudB.position.x = 1.15 + Math.cos(elapsed * 0.22) * 0.22;
      mistCloudC.position.x = 2.15 + Math.sin(elapsed * 0.3 + 1.2) * 0.18;

      const lit = structuralStage >= 8 || embellishmentTier >= 2;
      const baseIntensity = embellishmentTier >= 2 ? 1.38 : 0.94;
      hearthLight.intensity = lit ? baseIntensity + Math.sin(elapsed * 1.9) * 0.08 : 0;
    },
  };
}
