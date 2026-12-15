import * as THREE from 'three';
import {
  addArchRow,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addCarvedStairs,
  addCirclingBirds,
  addDiyaCluster,
  addDriftingParticles,
  addFlutedColumn,
  addGoldenMotes,
  addMesh,
  addRibbedDome,
  addSculptedCloud,
  addSculptedCypress,
  addShaded,
  addWaterPool,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * DAY 22 — GOLDEN-DOME BASILICA (Late Antique Byzantine Pendentive Great Dome & Cascading Half-Domes)
 *
 * Warm Mediterranean stone plaza island, grand stepped narthex portico with striped
 * brick-and-limestone courses, broad rectangular basilica nave reinforced by deep
 * buttress piers, cascading front and rear vaulted half-domes & corner exedra cupolas
 * supporting a colossal central pierced-window saucer dome clad in burnished gold-ochre
 * lead plates, topped by a slender Byzantine cross finial.
 */
export function buildDay22ByzantineBasilica(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xf4ede4,
      goldenBg: 0xf8d7be,
      twilightBg: 0x261d34,
      darkBg: 0x171224,
      sunColor: 0xffedd5,
      hemiSky: 0xfff0dc,
      hemiGround: 0x8a7459,
    },
    {
      color: 0xffc66b,
      intensity: 0,
      distance: 7.8,
      decay: 1.5,
      x: 0,
      y: 2.35,
      z: 0.35,
    },
  );

  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  // Late Antique Byzantine palette (Constantinople / Ravenna)
  const limestone = 0xe5d7be;
  const ochreStone = 0xd2bc97;
  const brickRose = 0xc36548;
  const porphyry = 0x7d3a3c;
  const domeGold = 0xd49c3b;
  const domeRib = 0x9c6e24;
  const imperialGold = 0xe8bc4c;
  const roofTerracotta = 0xbd5c3e;
  const mosaicBlue = 0x35648f;

  // Center basilica slightly back so forecourt fountain & mosaic walkway breathe
  const bx = 0;
  const bz = -0.24;

  // --- WARM MEDITERRANEAN STONE PLAZA ISLAND ---
  buildSculptedIsland(islandGroup, {
    topColor: 0xd9cbb2,
    rimColor: 0xb7a382,
    rockColor: 0x8b7b65,
    deepRockColor: 0x6a5d4c,
    radius: 3.44,
    depth: 1.72,
    sides: 11,
    cragginess: 0.21,
    seed: 2201,
  });

  // Subtle paved limestone plaza ring
  addShaded(islandGroup, new THREE.CylinderGeometry(2.96, 3.04, 0.05, 12), ochreStone, {
    y: 0.13,
    jitter: 0.028,
    seed: 2202,
  });

  // --- CUSTOM BLUEPRINT WIREFRAME ---
  addBlueprintBox(blueprintGroup, 3.04, 1.55, 2.74, bx, 1.12, bz, 0xd99b38);
  addBlueprintBox(blueprintGroup, 2.52, 0.96, 0.62, bx, 0.82, bz + 1.62, 0xd99b38);
  addBlueprintCylinder(blueprintGroup, 1.16, 1.18, 0.55, 12, bx, 2.56, bz, 0xd99b38);
  addBlueprintCone(blueprintGroup, 1.18, 0.72, 12, bx, 3.22, bz, 0xd99b38);

  // =========================================================================
  // STAGES 0..3 — STEPPED STYLOBATE, NARTHEX STAIRS & BASE MASONRY COURSES
  // =========================================================================

  // Stage 0: Broad 3-stepped marble stylobate podium
  addBeveledBlock(stageGroups[0], 3.54, 0.12, 3.82, ochreStone, bx, 0.19, bz + 0.18, {
    bevel: 0.02,
    seed: 2210,
  });
  addBeveledBlock(stageGroups[0], 3.36, 0.11, 3.62, limestone, bx, 0.3, bz + 0.16, {
    bevel: 0.018,
    seed: 2211,
  });
  addBeveledBlock(stageGroups[0], 3.18, 0.09, 3.42, ochreStone, bx, 0.39, bz + 0.14, {
    bevel: 0.014,
    seed: 2212,
  });

  // Stage 1: Grand ceremonial front entrance stairs & forecourt flanking plinths
  addCarvedStairs(stageGroups[1], {
    steps: 4,
    width: 1.56,
    totalHeight: 0.32,
    totalDepth: 0.56,
    color: limestone,
    cheekColor: ochreStone,
    x: bx,
    y: 0.14,
    z: bz + 2.12,
    seed: 2215,
  });
  for (const sx of [-1.18, 1.18]) {
    addBeveledBlock(stageGroups[1], 0.36, 0.24, 0.42, ochreStone, bx + sx, 0.27, bz + 2.04, {
      bevel: 0.014,
      seed: 2216,
    });
  }

  // Stage 2: Striped terracotta-brick & limestone base courses wrapping the basilica nave
  const baseY = 0.43;
  addBeveledBlock(stageGroups[2], 2.94, 0.22, 2.58, brickRose, bx, baseY + 0.11, bz, {
    bevel: 0.014,
    seed: 2220,
  });
  addBeveledBlock(stageGroups[2], 2.98, 0.12, 2.62, limestone, bx, baseY + 0.27, bz, {
    bevel: 0.012,
    seed: 2221,
  });
  // Narthex base terrace wall
  addBeveledBlock(stageGroups[2], 2.58, 0.18, 0.68, brickRose, bx, baseY + 0.09, bz + 1.52, {
    bevel: 0.012,
    seed: 2222,
  });

  // Stage 3: Four deep corner pier footings & projecting north/south buttress plinths
  for (const [cx, cz] of [
    [-1.44, -1.26],
    [1.44, -1.26],
    [-1.44, 1.26],
    [1.44, 1.26],
  ]) {
    addBeveledBlock(stageGroups[3], 0.46, 0.38, 0.46, ochreStone, bx + cx, baseY + 0.19, bz + cz, {
      bevel: 0.016,
      seed: 2225,
    });
  }
  for (const sx of [-1.62, 1.62]) {
    for (const sz of [-0.52, 0.52]) {
      addBeveledBlock(stageGroups[3], 0.38, 0.34, 0.38, brickRose, bx + sx, baseY + 0.17, bz + sz, {
        bevel: 0.015,
        seed: 2227,
      });
    }
  }

  // =========================================================================
  // STAGES 4..7 — NAVE WALLS, NARTHEX PORTICO, BUTTRESS PIERS & APSE BAYS
  // =========================================================================

  // Stage 4: Broad rectangular basilica nave walls with alternating brick & limestone courses
  addBeveledBlock(stageGroups[4], 2.86, 0.42, 2.52, limestone, bx, baseY + 0.54, bz, {
    bevel: 0.014,
    seed: 2230,
  });
  addBeveledBlock(stageGroups[4], 2.9, 0.14, 2.56, brickRose, bx, baseY + 0.81, bz, {
    bevel: 0.01,
    seed: 2231,
  });
  addBeveledBlock(stageGroups[4], 2.84, 0.44, 2.5, limestone, bx, baseY + 1.09, bz, {
    bevel: 0.014,
    seed: 2232,
  });

  // Stage 5: Grand stepped narthex portico arcade & fluted marble columns (+Z facade)
  addArchRow(stageGroups[5], {
    x: bx,
    y: baseY + 0.14,
    z: bz + 1.76,
    count: 5,
    bayWidth: 0.48,
    height: 0.84,
    depth: 0.22,
    style: 'round',
    color: limestone,
    trimColor: brickRose,
    pierColor: ochreStone,
    seed: 2236,
  });
  // Striped brick entablature & portico parapet slab
  addBeveledBlock(stageGroups[5], 2.52, 0.12, 0.62, brickRose, bx, baseY + 1.06, bz + 1.54, {
    bevel: 0.012,
    seed: 2237,
  });
  addBeveledBlock(stageGroups[5], 2.6, 0.08, 0.68, limestone, bx, baseY + 1.15, bz + 1.54, {
    bevel: 0.012,
    seed: 2238,
  });
  // Twin porphyry flanking portico columns
  for (const sx of [-1.22, 1.22]) {
    addFlutedColumn(stageGroups[5], bx + sx, baseY + 0.12, bz + 1.82, {
      height: 0.88,
      radius: 0.085,
      shaftColor: porphyry,
      trimColor: limestone,
      capitalAccent: imperialGold,
      seed: 2240,
    });
  }

  // Stage 6: Monumental stepped exterior buttress piers & side-aisle blind arcades
  for (const sx of [-1.58, 1.58]) {
    for (const sz of [-0.52, 0.52]) {
      addBeveledBlock(
        stageGroups[6],
        0.34,
        1.22,
        0.34,
        ochreStone,
        bx + sx,
        baseY + 0.94,
        bz + sz,
        {
          bevel: 0.016,
          seed: 2244,
        },
      );
      addBeveledBlock(stageGroups[6], 0.38, 0.11, 0.38, brickRose, bx + sx, baseY + 1.56, bz + sz, {
        bevel: 0.012,
        seed: 2245,
      });
      addBeveledBlock(
        stageGroups[6],
        0.28,
        0.46,
        0.28,
        limestone,
        bx + sx * 0.96,
        baseY + 1.84,
        bz + sz,
        {
          bevel: 0.014,
          seed: 2246,
        },
      );
    }
    // Side-aisle arched colonnade gallery
    addArchRow(stageGroups[6], {
      x: bx + (sx > 0 ? 1.44 : -1.44),
      y: baseY + 0.26,
      z: bz,
      rotY: Math.PI / 2,
      count: 3,
      bayWidth: 0.52,
      height: 0.82,
      depth: 0.16,
      style: 'round',
      color: ochreStone,
      trimColor: brickRose,
      pierColor: limestone,
      seed: 2248,
    });
  }

  // Stage 7: Semicircular rear sanctuary apse (-Z) & 4 corner projecting exedra drums
  addShaded(stageGroups[7], new THREE.CylinderGeometry(0.74, 0.78, 1.28, 10), limestone, {
    x: bx,
    y: baseY + 0.64,
    z: bz - 1.38,
    seed: 2252,
  });
  addShaded(stageGroups[7], new THREE.CylinderGeometry(0.79, 0.79, 0.12, 10), brickRose, {
    x: bx,
    y: baseY + 0.96,
    z: bz - 1.38,
    seed: 2253,
  });
  for (const [cx, cz] of [
    [-1.18, -1.12],
    [1.18, -1.12],
    [-1.18, 1.12],
    [1.18, 1.12],
  ]) {
    addShaded(stageGroups[7], new THREE.CylinderGeometry(0.42, 0.44, 1.36, 8), ochreStone, {
      x: bx + cx,
      y: baseY + 0.68,
      z: bz + cz,
      seed: 2255,
    });
  }

  // =========================================================================
  // STAGES 8..11 — CLERESTORY, PENDENTIVE ARCHES, HALF-DOMES & EXEDRA CUPOLAS
  // =========================================================================

  // Stage 8: Upper central square crossing masonry & molded cornice entablature
  const upperY = baseY + 1.32;
  addBeveledBlock(stageGroups[8], 2.52, 0.14, 2.52, brickRose, bx, upperY + 0.06, bz, {
    bevel: 0.014,
    seed: 2260,
  });
  addBeveledBlock(stageGroups[8], 2.42, 0.56, 2.42, limestone, bx, upperY + 0.4, bz, {
    bevel: 0.018,
    seed: 2261,
  });
  addBeveledBlock(stageGroups[8], 2.52, 0.12, 2.52, ochreStone, bx, upperY + 0.72, bz, {
    bevel: 0.014,
    seed: 2262,
  });

  // Stage 9: Four monumental pendentive tympanum walls with rhythmic triple arched windows
  for (const sx of [-1.22, 1.22]) {
    addArchRow(stageGroups[9], {
      x: bx + sx,
      y: upperY + 0.14,
      z: bz,
      rotY: Math.PI / 2,
      count: 3,
      bayWidth: 0.46,
      height: 0.56,
      depth: 0.18,
      style: 'round',
      color: limestone,
      trimColor: brickRose,
      pierColor: ochreStone,
      seed: 2265,
    });
  }
  // Corner pendentive squared shoulders
  for (const [cx, cz] of [
    [-1.08, -1.08],
    [1.08, -1.08],
    [-1.08, 1.08],
    [1.08, 1.08],
  ]) {
    addBeveledBlock(stageGroups[9], 0.42, 0.62, 0.42, brickRose, bx + cx, upperY + 0.42, bz + cz, {
      bevel: 0.015,
      seed: 2268,
    });
  }

  // Stage 10: Cascading front (+Z) and rear (-Z) vaulted half-domes stepping down from crossing
  for (const dir of [-1, 1]) {
    const hdZ = bz + dir * 1.18;
    // Supporting semicircular drum base
    addShaded(stageGroups[10], new THREE.CylinderGeometry(0.84, 0.88, 0.34, 10), ochreStone, {
      x: bx,
      y: upperY + 0.17,
      z: hdZ,
      seed: 2270 + dir,
    });
    // Cascading vaulted half-dome shell in warm burnished gold-ochre lead
    addRibbedDome(stageGroups[10], {
      x: bx,
      y: upperY + 0.28,
      z: hdZ,
      radius: 0.84,
      height: 0.52,
      style: 'saucer',
      domeColor: domeGold,
      ribColor: domeRib,
      drumColor: brickRose,
      drumHeight: 0.14,
      ribs: 8,
      segs: 10,
      finial: 'none',
      roughness: 0.52,
      metalness: 0.28,
      seed: 2274 + dir,
    });
  }

  // Stage 11: Four corner exedra cupolas + rear apse conch dome + side-aisle tiled roofs
  for (const [cx, cz] of [
    [-1.18, -1.12],
    [1.18, -1.12],
    [-1.18, 1.12],
    [1.18, 1.12],
  ]) {
    addRibbedDome(stageGroups[11], {
      x: bx + cx,
      y: baseY + 1.32,
      z: bz + cz,
      radius: 0.42,
      height: 0.34,
      style: 'saucer',
      domeColor: domeGold,
      ribColor: domeRib,
      drumColor: brickRose,
      drumHeight: 0.14,
      ribs: 6,
      segs: 8,
      finial: 'none',
      roughness: 0.54,
      metalness: 0.26,
      seed: 2280,
    });
  }
  // Rear apse lower conch dome
  addRibbedDome(stageGroups[11], {
    x: bx,
    y: baseY + 1.24,
    z: bz - 1.38,
    radius: 0.72,
    height: 0.36,
    style: 'saucer',
    domeColor: roofTerracotta,
    ribColor: domeRib,
    drumColor: brickRose,
    drumHeight: 0.08,
    ribs: 6,
    segs: 10,
    finial: 'none',
    seed: 2284,
  });

  // =========================================================================
  // STAGES 12..15 — PIERCED WINDOW DRUM, GREAT SAUCER DOME & BYZANTINE CROSS
  // =========================================================================

  const domeBaseY = upperY + 0.76;

  // Stage 12: Central cylindrical pierced-window clerestory drum with 12 external buttress piers
  addShaded(stageGroups[12], new THREE.CylinderGeometry(1.24, 1.28, 0.14, 14), ochreStone, {
    x: bx,
    y: domeBaseY + 0.07,
    z: bz,
    seed: 2288,
  });
  addShaded(stageGroups[12], new THREE.CylinderGeometry(1.16, 1.18, 0.48, 14), limestone, {
    x: bx,
    y: domeBaseY + 0.36,
    z: bz,
    seed: 2289,
  });
  const drumWinCount = 12;
  for (let i = 0; i < drumWinCount; i++) {
    const a = (i / drumWinCount) * Math.PI * 2;
    const pierR = 1.22;
    addBeveledBlock(
      stageGroups[12],
      0.11,
      0.52,
      0.16,
      brickRose,
      bx + Math.sin(a) * pierR,
      domeBaseY + 0.36,
      bz + Math.cos(a) * pierR,
      { bevel: 0.01, ry: a, seed: 2290 + i },
    );
  }
  // Molded drum cornice collar
  addShaded(stageGroups[12], new THREE.CylinderGeometry(1.26, 1.22, 0.11, 14), brickRose, {
    x: bx,
    y: domeBaseY + 0.64,
    z: bz,
    seed: 2305,
  });

  // Stage 13: Colossal central burnished gold-ochre Byzantine saucer dome
  addRibbedDome(stageGroups[13], {
    x: bx,
    y: domeBaseY + 0.66,
    z: bz,
    radius: 1.22,
    height: 0.78,
    style: 'saucer',
    domeColor: domeGold,
    ribColor: domeRib,
    drumColor: ochreStone,
    drumHeight: 0.08,
    ribs: 12,
    segs: 14,
    finial: 'none',
    roughness: 0.44,
    metalness: 0.36,
    seed: 2310,
  });

  // Stage 14: Gilded dome crown ring, narthex mosaic pediment & bronze doorway frame
  const apexY = domeBaseY + 0.66 + 0.08 + 0.78;
  addShaded(stageGroups[14], new THREE.CylinderGeometry(0.24, 0.32, 0.14, 10), imperialGold, {
    x: bx,
    y: apexY + 0.05,
    z: bz,
    roughness: 0.36,
    metalness: 0.56,
    seed: 2314,
  });
  // Imperial mosaic tympanum inlaid above central narthex portal
  addBeveledBlock(stageGroups[14], 0.76, 0.24, 0.08, mosaicBlue, bx, baseY + 1.06, bz + 1.88, {
    bevel: 0.01,
    seed: 2315,
  });
  addBeveledBlock(stageGroups[14], 0.56, 0.12, 0.09, imperialGold, bx, baseY + 1.06, bz + 1.89, {
    bevel: 0.008,
    roughness: 0.38,
    metalness: 0.52,
    seed: 2316,
  });

  // Stage 15: Slender golden Byzantine double-barred patriarchal cross finial + half-dome finials
  addShaded(stageGroups[15], new THREE.IcosahedronGeometry(0.11, 0), imperialGold, {
    x: bx,
    y: apexY + 0.19,
    z: bz,
    roughness: 0.32,
    metalness: 0.62,
    seed: 2320,
  });
  addBeveledBlock(stageGroups[15], 0.068, 0.76, 0.068, imperialGold, bx, apexY + 0.6, bz, {
    bevel: 0.01,
    roughness: 0.32,
    metalness: 0.62,
    seed: 2321,
  });
  // Primary crossbar + upper Byzantine patriarchal bar
  addBeveledBlock(stageGroups[15], 0.42, 0.068, 0.068, imperialGold, bx, apexY + 0.68, bz, {
    bevel: 0.01,
    roughness: 0.32,
    metalness: 0.62,
    seed: 2322,
  });
  addBeveledBlock(stageGroups[15], 0.22, 0.056, 0.064, imperialGold, bx, apexY + 0.84, bz, {
    bevel: 0.008,
    roughness: 0.32,
    metalness: 0.62,
    seed: 2323,
  });
  // Small golden orb finials on front & rear half-domes
  for (const dir of [-1, 1]) {
    addShaded(stageGroups[15], new THREE.OctahedronGeometry(0.085, 0), imperialGold, {
      x: bx,
      y: upperY + 0.99,
      z: bz + dir * 1.18,
      roughness: 0.34,
      metalness: 0.58,
      seed: 2325 + dir,
    });
  }

  // =========================================================================
  // EMBELLISHMENTS 0..3 — CYPRESSES & FOUNTAIN, LIGHT SHAFTS, INCENSE, DOVES
  // =========================================================================

  // [0] Landscape: Mediterranean cypresses, octagonal marble courtyard fountain & inlaid mosaic walkway
  addSculptedCypress(embellishmentGroups[0], -2.36, 0.12, 1.38, 1.15, 0x317a53, 2330);
  addSculptedCypress(embellishmentGroups[0], 2.38, 0.12, 1.32, 1.05, 0x2d714d, 2332);
  addSculptedCypress(embellishmentGroups[0], -2.42, 0.12, -1.44, 1.22, 0x357f57, 2334);
  addSculptedCypress(embellishmentGroups[0], 2.42, 0.12, -1.36, 1.12, 0x2e744e, 2336);

  // Octagonal marble courtyard fountain in front-right plaza
  const fx = 1.46;
  const fz = 2.18;
  addWaterPool(embellishmentGroups[0], {
    x: fx,
    y: 0.14,
    z: fz,
    width: 0.96,
    depth: 0.96,
    shape: 'octagonal',
    waterColor: 0x3e98b8,
    copingColor: limestone,
    basinColor: 0x23596e,
    copingHeight: 0.14,
    seed: 2340,
  });
  addShaded(embellishmentGroups[0], new THREE.CylinderGeometry(0.09, 0.13, 0.42, 8), limestone, {
    x: fx,
    y: 0.34,
    z: fz,
    seed: 2341,
  });
  addShaded(embellishmentGroups[0], new THREE.CylinderGeometry(0.24, 0.12, 0.1, 8), ochreStone, {
    x: fx,
    y: 0.54,
    z: fz,
    seed: 2342,
  });
  addShaded(embellishmentGroups[0], new THREE.OctahedronGeometry(0.08, 0), imperialGold, {
    x: fx,
    y: 0.66,
    z: fz,
    roughness: 0.36,
    metalness: 0.54,
    seed: 2343,
  });

  // Inlaid Byzantine mosaic walkway slabs leading up to the narthex steps
  for (let i = 0; i < 4; i++) {
    const mz = bz + 2.52 + i * 0.28;
    addBeveledBlock(embellishmentGroups[0], 1.18, 0.036, 0.22, limestone, bx, 0.16, mz, {
      bevel: 0.006,
      seed: 2346 + i,
    });
    addBeveledBlock(
      embellishmentGroups[0],
      0.34,
      0.042,
      0.14,
      i % 2 === 0 ? mosaicBlue : imperialGold,
      bx,
      0.165,
      mz,
      { bevel: 0.004, seed: 2350 + i },
    );
  }

  // [1] Atmospheric Light & Beams: Golden shafts pouring from dome clerestory ring + apse candle glow
  const clerestoryGlowMat = emissiveGlow(0xffd272, 1.35);
  for (let i = 0; i < drumWinCount; i++) {
    const a = ((i + 0.5) / drumWinCount) * Math.PI * 2;
    const winR = 1.19;
    const pane = addMesh(
      embellishmentGroups[1],
      new THREE.BoxGeometry(0.18, 0.34, 0.05),
      clerestoryGlowMat,
      bx + Math.sin(a) * winR,
      domeBaseY + 0.36,
      bz + Math.cos(a) * winR,
      false,
      false,
    );
    pane.rotation.y = a;
  }
  // Warm apse & narthex glowing sanctuary candles
  addDiyaCluster(embellishmentGroups[1], {
    x: bx,
    y: baseY + 0.16,
    z: bz + 1.62,
    count: 5,
    radius: 0.92,
    layout: 'line',
    clayColor: imperialGold,
    flameColor: 0xffc858,
    scale: 0.85,
    seed: 2356,
  });
  // Luminous angled shafts of golden light streaming from the clerestory dome
  const lightShafts: THREE.Mesh[] = [];
  for (let s = 0; s < 3; s++) {
    const sa = -0.55 + s * 0.55;
    const beam = createVolumetricBeam({
      topRadius: 0.26,
      bottomRadius: 0.88,
      height: 2.9,
      radialSegs: 10,
      color: 0xffda82,
      opacity: 0.16,
    });
    const bm = addMesh(
      embellishmentGroups[1],
      beam.geometry,
      beam.material,
      bx + Math.sin(sa) * 0.62,
      domeBaseY - 0.55,
      bz + Math.cos(sa) * 0.62,
      false,
      false,
    );
    bm.rotation.set(Math.cos(sa) * 0.34, 0, -Math.sin(sa) * 0.34);
    lightShafts.push(bm);
  }

  // [2] Living Motion: Drifting golden incense dust motes + fountain shimmer ring
  const incenseDrift = addDriftingParticles(embellishmentGroups[2], {
    count: 22,
    kind: 'mote',
    colors: [0xffd878, 0xffbd52, 0xfff0b8],
    spread: 2.6,
    minY: 0.85,
    maxY: 3.9,
    size: 0.054,
    seed: 2365,
  });
  const fountainJet = addMesh(
    embellishmentGroups[2],
    loftProfile(
      [
        { y: 0, rx: 0.03, rz: 0.03 },
        { y: 0.18, rx: 0.07, rz: 0.07 },
        { y: 0.28, rx: 0.02, rz: 0.02 },
      ],
      6,
    ),
    emissiveGlow(0xbef2ff, 0.7),
    fx,
    0.58,
    fz,
    false,
    false,
  );

  // [3] Radiant Crown: Dramatic dusk rose-gold clouds, wheeling white doves & radiant golden motes
  const duskClouds = [
    addSculptedCloud(embellishmentGroups[3], -2.65, 4.05, -1.45, 0.82, 0xf6c7b6, 2370),
    addSculptedCloud(embellishmentGroups[3], 2.58, 3.68, -1.52, 0.72, 0xf3b8a6, 2373),
    addSculptedCloud(embellishmentGroups[3], 0.15, 4.72, -2.1, 0.64, 0xfad7c4, 2376),
  ];
  const dovesOrbit = addCirclingBirds(embellishmentGroups[3], {
    x: bx,
    y: 4.18,
    z: bz,
    count: 6,
    orbitRadius: 2.48,
    color: 0xfbf8f2,
    wingSpan: 0.32,
    seed: 2380,
  });
  const crownMotes = addGoldenMotes(embellishmentGroups[3], 14, 0xffe092, 3.1, 1.2, 4.9);

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      // Subtle sunbeam shimmer
      lightShafts.forEach((bm, i) => {
        const mat = bm.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.13 + Math.sin(elapsed * 1.1 + i * 1.4) * 0.035;
      });

      // Spiraling golden incense dust motes
      incenseDrift.particles.forEach((p) => {
        const lift = ((elapsed * (0.12 + p.speed * 0.05) + p.phase * 0.1) % 1) * 3.1;
        p.mesh.position.y = 0.85 + lift;
        p.mesh.position.x = p.baseX + Math.sin(elapsed * 0.9 + p.phase) * 0.24;
        p.mesh.position.z = p.baseZ + Math.cos(elapsed * 0.85 + p.phase) * 0.24;
        p.mesh.rotation.y = elapsed * p.spinSpeed;
      });

      // Fountain splash pulse
      fountainJet.scale.y = 0.88 + Math.sin(elapsed * 3.8) * 0.18;

      // Wheeling white doves with gentle wingbeats
      dovesOrbit.rotation.y = elapsed * 0.36;
      dovesOrbit.children.forEach((bird) => {
        const d = bird.userData as {
          leftWing: THREE.Group;
          rightWing: THREE.Group;
          phase: number;
          baseY: number;
        };
        const flap = Math.sin(elapsed * 5.2 + d.phase) * 0.36;
        d.leftWing.rotation.z = -0.22 - flap;
        d.rightWing.rotation.z = 0.22 + flap;
        bird.position.y = d.baseY + Math.sin(elapsed * 1.8 + d.phase) * 0.1;
      });

      // Gentle dusk clouds & motes
      duskClouds.forEach((c, i) => {
        c.position.y += Math.sin(elapsed * 0.6 + i * 1.7) * 0.0007;
      });
      crownMotes.forEach((m) => {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(elapsed * d.speed + d.phase) * 0.18;
      });

      // Strict hearthLight invariant
      const isLit = structuralStage >= 8 || embellishmentTier >= 2;
      if (!isLit) {
        hearthLight.intensity = 0;
      } else {
        const stageProgress = Math.min(1, Math.max(0, (structuralStage - 7) / 9));
        const embBoost = embellishmentTier >= 2 ? 0.35 + (embellishmentTier - 2) * 0.14 : 0;
        const base = Math.max(0.45, 0.55 + stageProgress * 0.55 + embBoost);
        hearthLight.intensity = Math.min(1.8, Math.max(0.1, base + Math.sin(elapsed * 1.9) * 0.08));
      }
    },
  };
}
