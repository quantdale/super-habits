import * as THREE from 'three';
import {
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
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
import { loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * Helper: Sculpted Art Deco champagne-gold sunburst arch tier (4 arched crown facades
 * with radiating fan chevrons & recessed dark-bronze triangular facets).
 */
function addDecoSunburstTier(
  parent: THREE.Object3D,
  opts: {
    y: number;
    radius: number;
    height: number;
    goldColor: number;
    bronzeColor: number;
    rays: number;
    seed: number;
  },
): THREE.Group {
  const { y, radius, height, goldColor, bronzeColor, rays, seed } = opts;
  const g = new THREE.Group();
  g.position.set(0, y, 0);

  // Tapered octagonal metallic crown core
  const coreGeo = loftProfile(
    [
      { y: 0, rx: radius * 1.04, rz: radius * 1.04 },
      { y: height * 0.55, rx: radius * 0.92, rz: radius * 0.92 },
      { y: height, rx: radius * 0.74, rz: radius * 0.74 },
    ],
    8,
    { angleOffset: Math.PI / 8 },
  );
  addShaded(g, coreGeo, goldColor, {
    roughness: 0.38,
    metalness: 0.52,
    jitter: 0.028,
    seed: seed + 1,
  });

  // 4 cardinal concentric Art Deco sunburst arches with radial rays
  for (let side = 0; side < 4; side++) {
    const sg = new THREE.Group();
    sg.rotation.y = (side * Math.PI) / 2;
    const zFace = radius * 0.9;
    // Recessed dark-bronze lunette backing
    addBeveledBlock(sg, radius * 1.18, height * 0.68, 0.06, bronzeColor, 0, height * 0.42, zFace, {
      bevel: 0.01,
      roughness: 0.46,
      metalness: 0.44,
      seed: seed + 5 + side,
    });
    // Radiating sunburst fins fanning upward across the lunette
    for (let r = 0; r < rays; r++) {
      const frac = rays === 1 ? 0 : (r / (rays - 1)) * 2 - 1;
      const angle = frac * 0.72;
      addBeveledBlock(
        sg,
        0.032,
        height * 0.72,
        0.045,
        goldColor,
        Math.sin(angle) * radius * 0.34,
        height * 0.42,
        zFace + 0.03,
        {
          bevel: 0.005,
          rz: -angle,
          roughness: 0.34,
          metalness: 0.58,
          seed: seed + 20 + side * 6 + r,
        },
      );
    }
    // Arched stepped champagne-gold hood molding
    addBeveledBlock(sg, radius * 1.32, 0.055, 0.09, goldColor, 0, height * 0.84, zFace + 0.02, {
      bevel: 0.008,
      roughness: 0.34,
      metalness: 0.58,
      seed: seed + 60 + side,
    });
    g.add(sg);
  }

  parent.add(g);
  return g;
}

/**
 * Day 13 — GILDED HORIZON SPIRE (1930s Art Deco Setback Skyscraper & Sunburst Crown)
 * Geometric terrazzo plaza island, stepped black-granite base podium, triple-height gilded
 * brass chevron entrance portal, fluted warm-limestone & dark-bronze lower shaft, rhythmic
 * stepped corner setbacks with geometric eagle fins, slender upper vertical shaft, recessed
 * observation parapet, concentric terraced champagne-gold sunburst arches, and gleaming needle pinnacle.
 */
export function buildDay13DecoSpire(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xe6e8ee,
      goldenBg: 0xf2d7bc,
      twilightBg: 0x161b2e,
      darkBg: 0x0d101d,
      sunColor: 0xffe8c2,
      hemiSky: 0xdce4f5,
      hemiGround: 0x3b3842,
    },
    { color: 0xffd275, intensity: 0, distance: 8.2, decay: 1.45, x: 0, y: 3.1, z: 1.15 },
  );
  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  const terrazzo = 0xd9d2c5;
  const granite = 0x2a2e38;
  const limestone = 0xe3d8c4;
  const limestoneDark = 0xcbbda4;
  const bronze = 0x453b34;
  const brass = 0xd9a845;
  const champagneGold = 0xe8c46a;
  const windowGlow = 0xffe094;

  // --- ISLAND: Geometric metropolitan terrazzo & granite plaza island ---
  buildSculptedIsland(islandGroup, {
    topColor: terrazzo,
    rimColor: 0x464b57,
    rockColor: 0x343844,
    deepRockColor: 0x242730,
    radius: 3.35,
    depth: 1.72,
    sides: 8,
    cragginess: 0.14,
    seed: 1301,
  });

  // --- BLUEPRINT WIREFRAME ---
  const bpCol = 0xe0b24c;
  addBlueprintBox(blueprintGroup, 2.38, 0.72, 2.38, 0, 0.52, 0, bpCol);
  addBlueprintBox(blueprintGroup, 1.62, 1.85, 1.62, 0, 1.82, 0, bpCol);
  addBlueprintBox(blueprintGroup, 1.24, 1.15, 1.24, 0, 3.32, 0, bpCol);
  addBlueprintBox(blueprintGroup, 0.88, 0.92, 0.88, 0, 4.36, 0, bpCol);
  addBlueprintCylinder(blueprintGroup, 0.24, 0.56, 1.12, 8, 0, 5.4, 0, bpCol);
  addBlueprintCone(blueprintGroup, 0.14, 0.95, 8, 0, 6.45, 0, bpCol);

  // --- STAGE 1 (index 0): Geometric terrazzo plaza paving & broad approach steps ---
  addBeveledBlock(stageGroups[0], 4.2, 0.08, 4.2, terrazzo, 0, 0.14, 0, {
    bevel: 0.015,
    seed: 1310,
  });
  // Geometric charcoal-and-brass Deco paving bands
  for (const offset of [-1.75, 1.75]) {
    addBeveledBlock(stageGroups[0], 3.8, 0.03, 0.12, granite, 0, 0.185, offset, {
      bevel: 0.005,
      seed: 1312,
    });
    addBeveledBlock(stageGroups[0], 0.12, 0.03, 3.8, granite, offset, 0.185, 0, {
      bevel: 0.005,
      seed: 1313,
    });
  }
  addBeveledBlock(stageGroups[0], 1.48, 0.12, 0.42, limestoneDark, 0, 0.22, 1.42, {
    bevel: 0.014,
    seed: 1315,
  });

  // --- STAGE 2 (index 1): Stepped black-granite base podium with brass trim bands ---
  addBeveledBlock(stageGroups[1], 2.42, 0.36, 2.42, granite, 0, 0.36, 0, {
    bevel: 0.024,
    roughness: 0.55,
    metalness: 0.18,
    seed: 1320,
  });
  addBeveledBlock(stageGroups[1], 2.48, 0.055, 2.48, brass, 0, 0.55, 0, {
    bevel: 0.008,
    roughness: 0.38,
    metalness: 0.54,
    seed: 1321,
  });
  addBeveledBlock(stageGroups[1], 2.12, 0.32, 2.12, granite, 0, 0.72, 0, {
    bevel: 0.022,
    roughness: 0.55,
    metalness: 0.18,
    seed: 1322,
  });

  // --- STAGE 3 (index 2): Lower bronze-and-limestone lobby block & corner piers ---
  addBeveledBlock(stageGroups[2], 1.9, 0.84, 1.9, limestone, 0, 1.3, 0, {
    bevel: 0.024,
    seed: 1325,
  });
  for (const [cx, cz] of [
    [-0.92, -0.92],
    [0.92, -0.92],
    [-0.92, 0.92],
    [0.92, 0.92],
  ]) {
    addBeveledBlock(stageGroups[2], 0.24, 0.9, 0.24, granite, cx, 1.32, cz, {
      bevel: 0.018,
      roughness: 0.52,
      metalness: 0.2,
      seed: 1326,
    });
  }
  addBeveledBlock(stageGroups[2], 1.98, 0.08, 1.98, brass, 0, 1.74, 0, {
    bevel: 0.012,
    roughness: 0.38,
    metalness: 0.54,
    seed: 1328,
  });

  // --- STAGE 4 (index 3): Triple-height gilded brass chevron entrance portal ---
  // Recessed dark bronze entrance bay
  addBeveledBlock(stageGroups[3], 0.96, 1.18, 0.24, bronze, 0, 1.12, 0.98, {
    bevel: 0.015,
    roughness: 0.45,
    metalness: 0.44,
    seed: 1330,
  });
  // Stepped telescoping gilded brass Deco chevron frames
  for (let i = 0; i < 3; i++) {
    const w = 1.12 - i * 0.18;
    const h = 1.24 - i * 0.16;
    const zOff = 1.06 + i * 0.045;
    addBeveledBlock(stageGroups[3], 0.08, h, 0.08, brass, -w * 0.5, 0.54 + h * 0.5, zOff, {
      bevel: 0.008,
      roughness: 0.36,
      metalness: 0.58,
      seed: 1332 + i,
    });
    addBeveledBlock(stageGroups[3], 0.08, h, 0.08, brass, w * 0.5, 0.54 + h * 0.5, zOff, {
      bevel: 0.008,
      roughness: 0.36,
      metalness: 0.58,
      seed: 1335 + i,
    });
    // Pointed chevron apex bars
    for (const side of [-1, 1]) {
      addBeveledBlock(
        stageGroups[3],
        w * 0.54,
        0.075,
        0.08,
        champagneGold,
        side * w * 0.24,
        0.54 + h + 0.08,
        zOff,
        {
          bevel: 0.008,
          rz: -side * 0.32,
          roughness: 0.34,
          metalness: 0.6,
          seed: 1340 + i * 2 + side,
        },
      );
    }
  }
  // Projecting Deco entrance marquee canopy
  addBeveledBlock(stageGroups[3], 1.14, 0.12, 0.36, granite, 0, 1.02, 1.24, {
    bevel: 0.014,
    seed: 1346,
  });
  addBeveledBlock(stageGroups[3], 1.18, 0.04, 0.38, champagneGold, 0, 1.09, 1.24, {
    bevel: 0.006,
    roughness: 0.35,
    metalness: 0.58,
    seed: 1347,
  });

  // --- STAGE 5 (index 4): Fluted warm-limestone & dark-bronze lower tower shaft ---
  addBeveledBlock(stageGroups[4], 1.56, 1.28, 1.56, limestone, 0, 2.42, 0, {
    bevel: 0.025,
    seed: 1350,
  });
  // Rhythmic vertical limestone flutes & recessed dark-bronze spandrel channels on all 4 sides
  for (let side = 0; side < 4; side++) {
    const fg = new THREE.Group();
    fg.rotation.y = (side * Math.PI) / 2;
    for (let p = -2; p <= 2; p++) {
      addBeveledBlock(fg, 0.11, 1.28, 0.08, limestoneDark, p * 0.3, 2.42, 0.79, {
        bevel: 0.01,
        seed: 1352 + side * 5 + p,
      });
    }
    for (const wx of [-0.45, -0.15, 0.15, 0.45]) {
      addBeveledBlock(fg, 0.14, 1.18, 0.04, bronze, wx, 2.42, 0.78, {
        bevel: 0.005,
        roughness: 0.48,
        metalness: 0.4,
        seed: 1372 + side,
      });
    }
    stageGroups[4].add(fg);
  }

  // --- STAGE 6 (index 5): First rhythmic corner setback & geometric eagle fins ---
  addBeveledBlock(stageGroups[5], 1.62, 0.12, 1.62, brass, 0, 3.1, 0, {
    bevel: 0.015,
    roughness: 0.38,
    metalness: 0.54,
    seed: 1380,
  });
  for (let c = 0; c < 4; c++) {
    const a = (c * Math.PI) / 2 + Math.PI / 4;
    const fx = Math.cos(a) * 1.06;
    const fz = Math.sin(a) * 1.06;
    // Swept geometric Art Deco eagle-wing corner fin
    addBeveledBlock(stageGroups[5], 0.12, 0.42, 0.36, champagneGold, fx, 3.24, fz, {
      bevel: 0.012,
      ry: -a + Math.PI / 2,
      rx: 0.24,
      roughness: 0.34,
      metalness: 0.6,
      seed: 1384 + c,
    });
  }

  // --- STAGE 7 (index 6): Mid-tier stepped limestone & bronze shaft ---
  addBeveledBlock(stageGroups[6], 1.24, 1.04, 1.24, limestone, 0, 3.66, 0, {
    bevel: 0.022,
    seed: 1390,
  });
  for (let side = 0; side < 4; side++) {
    const fg = new THREE.Group();
    fg.rotation.y = (side * Math.PI) / 2;
    for (const px of [-0.42, -0.14, 0.14, 0.42]) {
      addBeveledBlock(fg, 0.095, 1.04, 0.075, limestoneDark, px, 3.66, 0.63, {
        bevel: 0.008,
        seed: 1392 + side,
      });
    }
    for (const wx of [-0.28, 0, 0.28]) {
      addBeveledBlock(fg, 0.13, 0.96, 0.04, bronze, wx, 3.66, 0.62, {
        bevel: 0.004,
        seed: 1396 + side,
      });
    }
    stageGroups[6].add(fg);
  }

  // --- STAGE 8 (index 7): Second setback shoulders & stepped Deco buttress chevrons ---
  addBeveledBlock(stageGroups[7], 1.3, 0.1, 1.3, brass, 0, 4.2, 0, {
    bevel: 0.012,
    roughness: 0.38,
    metalness: 0.54,
    seed: 1400,
  });
  for (let side = 0; side < 4; side++) {
    const sg = new THREE.Group();
    sg.rotation.y = (side * Math.PI) / 2;
    addBeveledBlock(sg, 0.28, 0.34, 0.16, champagneGold, 0, 4.34, 0.58, {
      bevel: 0.012,
      roughness: 0.36,
      metalness: 0.56,
      seed: 1404 + side,
    });
    stageGroups[7].add(sg);
  }

  // --- STAGE 9 (index 8): Slender upper vertical shaft with champagne-gold corner flutes ---
  addBeveledBlock(stageGroups[8], 0.92, 0.88, 0.92, limestone, 0, 4.66, 0, {
    bevel: 0.02,
    seed: 1410,
  });
  for (const [cx, cz] of [
    [-0.46, -0.46],
    [0.46, -0.46],
    [-0.46, 0.46],
    [0.46, 0.46],
  ]) {
    addBeveledBlock(stageGroups[8], 0.11, 0.92, 0.11, champagneGold, cx, 4.68, cz, {
      bevel: 0.01,
      roughness: 0.36,
      metalness: 0.56,
      seed: 1412,
    });
  }

  // --- STAGE 10 (index 9): Recessed observation deck parapet & corner finials ---
  addBeveledBlock(stageGroups[9], 0.98, 0.14, 0.98, granite, 0, 5.14, 0, {
    bevel: 0.015,
    seed: 1418,
  });
  addBeveledBlock(stageGroups[9], 1.02, 0.06, 1.02, champagneGold, 0, 5.23, 0, {
    bevel: 0.008,
    roughness: 0.35,
    metalness: 0.58,
    seed: 1419,
  });
  for (const [cx, cz] of [
    [-0.48, -0.48],
    [0.48, -0.48],
    [-0.48, 0.48],
    [0.48, 0.48],
  ]) {
    addShaded(stageGroups[9], new THREE.ConeGeometry(0.065, 0.24, 4), champagneGold, {
      x: cx,
      y: 5.36,
      z: cz,
      ry: Math.PI / 4,
      roughness: 0.34,
      metalness: 0.6,
      seed: 1422,
    });
  }

  // --- STAGE 11 (index 10): Octagonal champagne-gold crown base collar ---
  addShaded(stageGroups[10], new THREE.CylinderGeometry(0.56, 0.62, 0.24, 8), bronze, {
    y: 5.36,
    ry: Math.PI / 8,
    roughness: 0.44,
    metalness: 0.48,
    seed: 1425,
  });
  addShaded(stageGroups[10], new THREE.CylinderGeometry(0.59, 0.59, 0.06, 8), champagneGold, {
    y: 5.48,
    ry: Math.PI / 8,
    roughness: 0.34,
    metalness: 0.58,
    seed: 1426,
  });

  // --- STAGE 12 (index 11): First terraced tier of concentric champagne-gold sunburst arches ---
  addDecoSunburstTier(stageGroups[11], {
    y: 5.5,
    radius: 0.54,
    height: 0.38,
    goldColor: champagneGold,
    bronzeColor: bronze,
    rays: 5,
    seed: 1430,
  });

  // --- STAGE 13 (index 12): Second narrower terraced tier of sunburst arches ---
  addDecoSunburstTier(stageGroups[12], {
    y: 5.86,
    radius: 0.41,
    height: 0.34,
    goldColor: champagneGold,
    bronzeColor: bronze,
    rays: 5,
    seed: 1450,
  });

  // --- STAGE 14 (index 13): Third crowning sunburst arch tier ---
  addDecoSunburstTier(stageGroups[13], {
    y: 6.18,
    radius: 0.28,
    height: 0.28,
    goldColor: brass,
    bronzeColor: bronze,
    rays: 3,
    seed: 1470,
  });

  // --- STAGE 15 (index 14): Fluted metallic crown lantern collar ---
  const lanternGeo = loftProfile(
    [
      { y: 6.44, rx: 0.22, rz: 0.22 },
      { y: 6.66, rx: 0.16, rz: 0.16 },
      { y: 6.82, rx: 0.09, rz: 0.09 },
    ],
    8,
    { angleOffset: Math.PI / 8 },
  );
  addShaded(stageGroups[14], lanternGeo, champagneGold, {
    roughness: 0.32,
    metalness: 0.62,
    seed: 1485,
  });

  // --- STAGE 16 (index 15): Gleaming needle pinnacle & Deco finial orb ---
  addShaded(stageGroups[15], new THREE.ConeGeometry(0.065, 0.76, 8), champagneGold, {
    y: 7.18,
    roughness: 0.26,
    metalness: 0.72,
    seed: 1490,
  });
  addShaded(stageGroups[15], new THREE.OctahedronGeometry(0.06, 0), 0xfff0b3, {
    y: 7.56,
    roughness: 0.24,
    metalness: 0.74,
    seed: 1491,
  });

  // --- EMBELLISHMENT [0]: Clipped geometric plaza boxwoods, brass Deco streetlamps & inlaid sunburst ---
  const boxwood = 0x3b6f4a;
  for (const [bx, bz] of [
    [-1.62, 1.56],
    [1.62, 1.56],
    [-1.62, -1.56],
    [1.62, -1.56],
  ]) {
    addBeveledBlock(embellishmentGroups[0], 0.56, 0.16, 0.56, granite, bx, 0.24, bz, {
      bevel: 0.016,
      seed: 1500,
    });
    addBeveledBlock(embellishmentGroups[0], 0.44, 0.26, 0.44, boxwood, bx, 0.42, bz, {
      bevel: 0.03,
      seed: 1501,
    });
    // Brass Deco streetlamp standing neatly beside each planter
    const lx = bx * 1.18;
    const lz = bz * 1.02;
    addShaded(embellishmentGroups[0], new THREE.CylinderGeometry(0.025, 0.042, 0.78, 6), brass, {
      x: lx,
      y: 0.54,
      z: lz,
      roughness: 0.36,
      metalness: 0.58,
      seed: 1505,
    });
    addMesh(
      embellishmentGroups[0],
      new THREE.OctahedronGeometry(0.085, 0),
      emissiveGlow(0xffe194, 1.25),
      lx,
      0.96,
      lz,
      false,
      false,
    );
  }
  // Inlaid brass Deco sunburst compass medallion in front terrazzo plaza
  addShaded(embellishmentGroups[0], new THREE.CylinderGeometry(0.46, 0.46, 0.024, 12), brass, {
    y: 0.186,
    z: 2.15,
    roughness: 0.36,
    metalness: 0.56,
    seed: 1510,
  });
  addShaded(embellishmentGroups[0], new THREE.CylinderGeometry(0.24, 0.24, 0.028, 8), granite, {
    y: 0.188,
    z: 2.15,
    seed: 1511,
  });

  // --- EMBELLISHMENT [1]: Illuminated Deco window grids, glowing crown triangles & portal glow ---
  const glowMat = emissiveGlow(windowGlow, 1.25);
  for (let side = 0; side < 4; side++) {
    const wg = new THREE.Group();
    wg.rotation.y = (side * Math.PI) / 2;
    // Lower shaft lit vertical window panes
    for (const wx of [-0.45, -0.15, 0.15, 0.45]) {
      for (let r = 0; r < 3; r++) {
        addMesh(
          wg,
          new THREE.BoxGeometry(0.11, 0.22, 0.025),
          glowMat,
          wx,
          2.02 + r * 0.38,
          0.795,
          false,
          false,
        );
      }
    }
    // Mid shaft lit window panes
    for (const wx of [-0.28, 0, 0.28]) {
      for (let r = 0; r < 2; r++) {
        addMesh(
          wg,
          new THREE.BoxGeometry(0.1, 0.24, 0.025),
          glowMat,
          wx,
          3.44 + r * 0.42,
          0.635,
          false,
          false,
        );
      }
    }
    // Upper shaft glowing strips
    for (const wx of [-0.2, 0.2]) {
      addMesh(wg, new THREE.BoxGeometry(0.12, 0.62, 0.025), glowMat, wx, 4.66, 0.47, false, false);
    }
    // Glowing crown sunburst triangle accents
    addMesh(wg, new THREE.ConeGeometry(0.12, 0.2, 3), glowMat, 0, 5.68, 0.54, false, false);
    addMesh(wg, new THREE.ConeGeometry(0.09, 0.16, 3), glowMat, 0, 6.02, 0.41, false, false);
    embellishmentGroups[1].add(wg);
  }
  // Warm gilded lobby portal glow
  addMesh(
    embellishmentGroups[1],
    new THREE.BoxGeometry(0.58, 0.82, 0.03),
    glowMat,
    0,
    0.96,
    1.11,
    false,
    false,
  );

  // --- EMBELLISHMENT [2]: Slowly sweeping crossed Deco sky searchlights & pulsing apex beacon ---
  const searchlights: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 1.42, 0.24, 1.48);
    // Brass searchlight projector housing
    addShaded(pivot, new THREE.CylinderGeometry(0.09, 0.11, 0.2, 8), brass, {
      y: 0.1,
      roughness: 0.36,
      metalness: 0.58,
      seed: 1520 + side,
    });
    const beam = createVolumetricBeam({
      topRadius: 0.52,
      bottomRadius: 0.1,
      height: 5.4,
      radialSegs: 12,
      color: 0xffe9a6,
      opacity: 0.2,
    });
    const bm = addMesh(pivot, beam.geometry, beam.material, 0, 2.8, 0, false, false);
    bm.rotation.z = 0;
    pivot.rotation.z = side * 0.34;
    pivot.rotation.x = -0.18;
    pivot.userData = { side };
    embellishmentGroups[2].add(pivot);
    searchlights.push(pivot);
  }
  const beaconHalo = addMesh(
    embellishmentGroups[2],
    new THREE.OctahedronGeometry(0.18, 0),
    new THREE.MeshBasicMaterial({
      color: 0xffe494,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    0,
    7.56,
    0,
    false,
    false,
  );
  // Ensure beacon doesn't bloat bounding box — y=7.56 sits cleanly with island at -1.86 -> span ~9.42 <= 10.5

  // --- EMBELLISHMENT [3]: Dramatic dusk clouds & glittering gilded stardust motes ---
  addSculptedCloud(embellishmentGroups[3], -2.55, 5.45, -1.5, 0.78, 0xdccbd6, 1530);
  addSculptedCloud(embellishmentGroups[3], 2.48, 5.85, -1.35, 0.66, 0xead4b4, 1535);
  const stardust = addDriftingParticles(embellishmentGroups[3], {
    count: 20,
    kind: 'mote',
    colors: [0xffe494, 0xf5c85c, 0xfff4d1],
    spread: 3.1,
    minY: 1.2,
    maxY: 6.4,
    size: 0.05,
    seed: 1540,
  });

  // Subtle decorative bronze plaque on rear podium so back elevation stays rich
  addMesh(
    stageGroups[2],
    new THREE.BoxGeometry(0.68, 0.42, 0.04),
    matte(bronze, 0.46, 0.44),
    0,
    1.28,
    -0.96,
  );

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      searchlights.forEach((sl) => {
        const side = (sl.userData as { side: number }).side;
        sl.rotation.z = side * (0.28 + Math.sin(elapsed * 0.65 + side) * 0.16);
        sl.rotation.x = -0.18 + Math.cos(elapsed * 0.48 + side) * 0.1;
      });

      const pulse = 0.85 + Math.sin(elapsed * 2.8) * 0.32;
      beaconHalo.scale.setScalar(pulse);
      beaconHalo.rotation.y = elapsed * 0.9;

      stardust.particles.forEach((pt) => {
        pt.mesh.position.y = pt.baseY + Math.sin(elapsed * pt.speed + pt.phase) * 0.2;
        pt.mesh.rotation.y = elapsed * pt.spinSpeed;
      });

      const lit = structuralStage >= 8 || embellishmentTier >= 2;
      const target = embellishmentTier >= 2 ? 1.48 : 0.96;
      hearthLight.intensity = lit ? target + Math.sin(elapsed * 1.9) * 0.12 : 0;
    },
  };
}
