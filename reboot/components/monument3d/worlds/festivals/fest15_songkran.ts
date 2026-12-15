import * as THREE from 'three';
import {
  addBalustrade,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addCarvedStairs,
  addCirclingBirds,
  addDriftingParticles,
  addFlutedColumn,
  addGlowingLantern,
  addLotusCluster,
  addMesh,
  addPalmTree,
  addSakuraTree,
  addSculptedCloud,
  addShaded,
  addThaiTieredRoof,
  addWaterPool,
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
  dayBg: 0xcbe9f4,
  goldenBg: 0xf7cfa0,
  twilightBg: 0x3b4d7c,
  darkBg: 0x162138,
  sunColor: 0xfff0c8,
  hemiSky: 0x9fd8ef,
  hemiGround: 0xd6b98c,
};

/**
 * Festival 15 — Songkran: Lanna Water-Blessing Sala (Chiang Mai Tiered Pavilion).
 * Sunlit Northern Thai courtyard island with aqua lotus basins, carved sandstone plinth,
 * red-and-gold teak sala colonnade, steeply pitched cascading Thai gable roofs with gilded
 * bargeboards and chofa finials, golden ratchaphruek blossoms, and shimmering water droplets.
 */
export function buildFestSongkran(): BuiltMonumentScene {
  const {
    root,
    islandGroup,
    blueprintGroup,
    stageGroups,
    embellishmentGroups,
    hearthLight,
    atmosphere,
  } = createMonumentScaffold(ATMOSPHERE, {
    color: 0xffc857,
    intensity: 0,
    distance: 8.5,
    decay: 1.55,
    x: 0,
    y: 2.05,
    z: 0,
  });

  // Curated Chiang Mai Lanna Songkran palette
  const teak = 0x8c4f2b;
  const teakDark = 0x5c3018;
  const gold = 0xf0b429;
  const goldDeep = 0xd4961a;
  const aqua = 0x38b6c9;
  const aquaDeep = 0x1c6978;
  const sandstone = 0xfaf8f2;
  const sandstoneWarm = 0xe4d9c3;
  const crimsonLacquer = 0xa12d22;
  const tileTerracotta = 0xb44c2a;
  const silver = 0xdce4ea;

  // --- ISLAND BASE: Sunlit Northern Thai Courtyard Island ---
  buildSculptedIsland(islandGroup, {
    topColor: 0xe9e1cf,
    rimColor: 0xc5af8b,
    rockColor: 0x8e775d,
    deepRockColor: 0x67533f,
    radius: 3.45,
    depth: 1.72,
    sides: 12,
    cragginess: 0.19,
    seed: 1501,
  });

  // Sunlit courtyard sandstone flagstones laid cleanly atop the island surface
  for (const [fx, fz, fw, fd] of [
    [0, 1.92, 1.45, 0.72],
    [0, -1.92, 1.45, 0.72],
    [-2.05, 0, 0.72, 1.85],
    [2.05, 0, 0.72, 1.85],
  ] as const) {
    addBeveledBlock(islandGroup, fw, 0.055, fd, sandstoneWarm, fx, 0.145, fz, {
      bevel: 0.01,
      seed: 1505,
    });
  }

  // --- BLUEPRINT WIREFRAME: Cascading Lanna Sala Silhouette ---
  const bpCol = 0xf0b429;
  addBlueprintBox(blueprintGroup, 3.1, 0.56, 2.7, 0, 0.4, 0, bpCol);
  addBlueprintBox(blueprintGroup, 2.35, 1.45, 1.95, 0, 1.42, 0, bpCol);
  addBlueprintCone(blueprintGroup, 1.95, 1.55, 4, 0, 2.95, 0, bpCol, Math.PI / 4);
  addBlueprintCone(blueprintGroup, 1.25, 1.25, 4, 0, 3.95, 0, bpCol, Math.PI / 4);
  addBlueprintCylinder(blueprintGroup, 0.08, 0.14, 0.65, 6, 0, 4.78, 0, bpCol);

  // ============================================================================
  // STAGES 0..3 — FOUNDATION: Lotus Basins, Stepped Sandstone Plinth & Naga Stairs
  // ============================================================================

  // Stage 0: Twin flanking cool aqua lotus water basins ringing the courtyard
  addWaterPool(stageGroups[0], {
    x: -2.02,
    y: 0.12,
    z: 0.05,
    width: 1.08,
    depth: 2.25,
    shape: 'rect',
    waterColor: aqua,
    copingColor: sandstone,
    basinColor: aquaDeep,
    copingHeight: 0.14,
    seed: 1510,
  });
  addWaterPool(stageGroups[0], {
    x: 2.02,
    y: 0.12,
    z: 0.05,
    width: 1.08,
    depth: 2.25,
    shape: 'rect',
    waterColor: aqua,
    copingColor: sandstone,
    basinColor: aquaDeep,
    copingHeight: 0.14,
    seed: 1514,
  });
  // Front circular ceremonial water-blessing lotus reflection basin
  addWaterPool(stageGroups[0], {
    x: 0,
    y: 0.12,
    z: 2.22,
    width: 1.26,
    depth: 0.92,
    shape: 'octagonal',
    waterColor: aqua,
    copingColor: sandstone,
    basinColor: aquaDeep,
    copingHeight: 0.13,
    seed: 1518,
  });

  // Stage 1: Lower broad carved sandstone temple plinth with gilded molding band
  addBeveledBlock(stageGroups[1], 2.96, 0.24, 2.66, sandstone, 0, 0.24, 0, {
    bevel: 0.025,
    seed: 1520,
  });
  addBeveledBlock(stageGroups[1], 3.04, 0.055, 2.74, gold, 0, 0.365, 0, {
    bevel: 0.01,
    roughness: 0.42,
    metalness: 0.45,
    seed: 1521,
  });

  // Stage 2: Upper stepped carved sandstone sala dais with gilded corner lotus bosses
  addBeveledBlock(stageGroups[2], 2.52, 0.26, 2.22, sandstone, 0, 0.51, 0, {
    bevel: 0.022,
    seed: 1525,
  });
  addBeveledBlock(stageGroups[2], 2.58, 0.055, 2.28, goldDeep, 0, 0.65, 0, {
    bevel: 0.01,
    roughness: 0.4,
    metalness: 0.48,
    seed: 1526,
  });
  for (const [cx, cz] of [
    [-1.26, -1.11],
    [1.26, -1.11],
    [-1.26, 1.11],
    [1.26, 1.11],
  ] as const) {
    addShaded(stageGroups[2], new THREE.OctahedronGeometry(0.095, 0), gold, {
      x: cx,
      y: 0.72,
      z: cz,
      roughness: 0.38,
      metalness: 0.5,
      seed: 1528,
    });
  }

  // Stage 3: Front & rear carved sandstone stairways flanked by sculpted golden Naga serpents
  addCarvedStairs(stageGroups[3], {
    steps: 4,
    width: 0.88,
    totalHeight: 0.54,
    totalDepth: 0.66,
    color: sandstone,
    cheekColor: sandstoneWarm,
    x: 0,
    y: 0.12,
    z: 1.48,
    seed: 1530,
  });
  addCarvedStairs(stageGroups[3], {
    steps: 4,
    width: 0.88,
    totalHeight: 0.54,
    totalDepth: 0.66,
    color: sandstone,
    cheekColor: sandstoneWarm,
    x: 0,
    y: 0.12,
    z: -1.48,
    rotY: Math.PI,
    seed: 1535,
  });
  // Gilded Naga serpent balustrades guarding front entrance steps
  for (const sx of [-0.52, 0.52]) {
    const nagaHead = loftProfile(
      [
        { y: 0, rx: 0.075, rz: 0.09 },
        { y: 0.16, rx: 0.095, rz: 0.11, oz: 0.04 },
        { y: 0.32, rx: 0.12, rz: 0.06, oz: 0.07 },
        { y: 0.42, rx: 0.04, rz: 0.03, oz: 0.05 },
      ],
      6,
    );
    addShaded(stageGroups[3], nagaHead, gold, {
      x: sx,
      y: 0.22,
      z: 1.78,
      roughness: 0.38,
      metalness: 0.48,
      seed: 1538,
    });
  }

  // ============================================================================
  // STAGES 4..7 — COLONNADE, RAILINGS & WATER-BLESSING ALTAR
  // ============================================================================

  // Stage 4: Four massive outer tapered red-and-gold teak corner columns
  const outerCols: [number, number][] = [
    [-1.08, -0.94],
    [1.08, -0.94],
    [-1.08, 0.94],
    [1.08, 0.94],
  ];
  outerCols.forEach(([cx, cz], idx) => {
    addFlutedColumn(stageGroups[4], cx, 0.68, cz, {
      height: 1.46,
      radius: 0.1,
      shaftColor: crimsonLacquer,
      trimColor: gold,
      capitalAccent: goldDeep,
      seed: 1540 + idx * 4,
    });
  });

  // Stage 5: Four inner tall sanctuary teak columns + central bay columns
  const innerCols: [number, number][] = [
    [-0.56, -0.94],
    [0.56, -0.94],
    [-0.56, 0.94],
    [0.56, 0.94],
    [-1.08, 0],
    [1.08, 0],
  ];
  innerCols.forEach(([cx, cz], idx) => {
    addFlutedColumn(stageGroups[5], cx, 0.68, cz, {
      height: 1.46,
      radius: 0.088,
      shaftColor: teak,
      trimColor: gold,
      capitalAccent: crimsonLacquer,
      seed: 1555 + idx * 4,
    });
  });

  // Stage 6: Carved teak open-air sala perimeter bench railings along the side bays
  for (const sx of [-1.08, 1.08]) {
    addBalustrade(stageGroups[6], {
      length: 1.72,
      height: 0.34,
      color: teak,
      trimColor: gold,
      x: sx,
      y: 0.68,
      z: 0,
      rotY: Math.PI / 2,
      posts: 7,
      seed: sx < 0 ? 1565 : 1568,
    });
  }
  // Low gilded entrance threshold sills on front & back
  for (const sz of [-0.94, 0.94]) {
    addBeveledBlock(stageGroups[6], 0.96, 0.06, 0.14, teakDark, 0, 0.71, sz, {
      bevel: 0.008,
      seed: 1570,
    });
  }

  // Stage 7: Central Lanna gilded Songkran water-blessing shrine & sacred vessel pedestal
  const altarG = new THREE.Group();
  altarG.position.set(0, 0.68, -0.18);
  addBeveledBlock(altarG, 0.92, 0.16, 0.66, crimsonLacquer, 0, 0.08, 0, {
    bevel: 0.015,
    seed: 1574,
  });
  addBeveledBlock(altarG, 0.74, 0.16, 0.5, gold, 0, 0.24, 0, {
    bevel: 0.014,
    roughness: 0.38,
    metalness: 0.48,
    seed: 1575,
  });
  // Gilded carved Lanna backdrop arch screen behind the shrine
  addBeveledBlock(altarG, 0.56, 0.66, 0.07, teakDark, 0, 0.62, -0.2, {
    bevel: 0.01,
    seed: 1576,
  });
  addShaded(altarG, new THREE.ConeGeometry(0.28, 0.32, 4), gold, {
    y: 1.08,
    z: -0.2,
    ry: Math.PI / 4,
    roughness: 0.36,
    metalness: 0.52,
    seed: 1577,
  });
  // Sacred golden lotus water-blessing bowl resting on the altar center
  const vesselGeo = loftProfile(
    [
      { y: 0, rx: 0.09, rz: 0.09 },
      { y: 0.06, rx: 0.055, rz: 0.055 },
      { y: 0.14, rx: 0.16, rz: 0.16 },
      { y: 0.22, rx: 0.14, rz: 0.14 },
    ],
    8,
  );
  addShaded(altarG, vesselGeo, gold, {
    y: 0.32,
    z: 0.04,
    roughness: 0.32,
    metalness: 0.58,
    seed: 1578,
  });
  // Shimmering aqua blessed water surface inside the golden vessel
  addMesh(
    altarG,
    new THREE.CylinderGeometry(0.12, 0.12, 0.02, 8),
    emissiveGlow(aqua, 0.85),
    0,
    0.53,
    0.04,
    false,
    false,
  );
  stageGroups[7].add(altarG);

  // ============================================================================
  // STAGES 8..11 — UPPER TEAK BEAMS, GILDED BRACKETS & CLERESTORY
  // ============================================================================

  // Stage 8: Heavy carved teak tie-beams & gilded corner eave brackets (khan thuai)
  addBeveledBlock(stageGroups[8], 2.48, 0.14, 0.16, teakDark, 0, 2.18, 0.94, { seed: 1580 });
  addBeveledBlock(stageGroups[8], 2.48, 0.14, 0.16, teakDark, 0, 2.18, -0.94, { seed: 1581 });
  addBeveledBlock(stageGroups[8], 0.16, 0.14, 2.12, teakDark, -1.08, 2.18, 0, { seed: 1582 });
  addBeveledBlock(stageGroups[8], 0.16, 0.14, 2.12, teakDark, 1.08, 2.18, 0, { seed: 1583 });
  // Angled gilded knee-brackets bracing the overhanging eaves at each outer column
  for (const [bx, bz] of outerCols) {
    const signX = Math.sign(bx);
    addBeveledBlock(stageGroups[8], 0.34, 0.065, 0.065, gold, bx + signX * 0.16, 2.02, bz, {
      bevel: 0.008,
      rz: signX * 0.62,
      roughness: 0.4,
      metalness: 0.48,
      seed: 1585,
    });
  }

  // Stage 9: Carved gilded Lanna openwork valance panels (pha-lae) below the eaves
  for (const sz of [-0.94, 0.94]) {
    addBeveledBlock(stageGroups[9], 2.16, 0.16, 0.06, gold, 0, 2.02, sz, {
      bevel: 0.008,
      roughness: 0.4,
      metalness: 0.48,
      seed: 1588,
    });
    for (const mx of [-0.62, 0, 0.62]) {
      addShaded(stageGroups[9], new THREE.OctahedronGeometry(0.065, 0), crimsonLacquer, {
        x: mx,
        y: 1.94,
        z: sz + Math.sign(sz) * 0.04,
        seed: 1590,
      });
    }
  }
  for (const sx of [-1.08, 1.08]) {
    addBeveledBlock(stageGroups[9], 0.06, 0.14, 1.82, goldDeep, sx, 2.02, 0, {
      bevel: 0.008,
      roughness: 0.42,
      metalness: 0.45,
      seed: 1592,
    });
  }

  // Stage 10: Projecting carved teak veranda rafter apron encircling the pavilion
  addBeveledBlock(stageGroups[10], 2.86, 0.09, 2.52, teak, 0, 2.28, 0, {
    bevel: 0.015,
    seed: 1594,
  });
  for (let i = -3; i <= 3; i++) {
    for (const sz of [-1.32, 1.32]) {
      addBeveledBlock(stageGroups[10], 0.06, 0.055, 0.24, teakDark, i * 0.36, 2.22, sz, {
        bevel: 0.006,
        seed: 1596 + i,
      });
    }
  }

  // Stage 11: Raised carved clerestory teak drum with gilded fretwork panels
  addBeveledBlock(stageGroups[11], 2.08, 0.34, 1.76, crimsonLacquer, 0, 2.48, 0, {
    bevel: 0.016,
    seed: 1598,
  });
  addBeveledBlock(stageGroups[11], 2.16, 0.07, 1.84, gold, 0, 2.66, 0, {
    bevel: 0.01,
    roughness: 0.38,
    metalness: 0.5,
    seed: 1599,
  });

  // ============================================================================
  // STAGES 12..15 — CASCADING MULTI-TIERED THAI ROOFS, GABLES & CHOFA FINIALS
  // ============================================================================

  // Stage 12: Broad lower cascading Lanna tiered gable skirt roof
  addThaiTieredRoof(stageGroups[12], {
    x: 0,
    y: 2.24,
    z: 0,
    width: 3.15,
    depth: 2.55,
    height: 1.05,
    tiers: 2,
    roofColor: teak,
    trimColor: tileTerracotta,
    goldColor: gold,
    gableFillColor: crimsonLacquer,
    seed: 1610,
  });

  // Stage 13: Dramatic upper soaring 3-tier Lanna main gable roof with golden chofa horns
  addThaiTieredRoof(stageGroups[13], {
    x: 0,
    y: 2.66,
    z: 0,
    width: 2.42,
    depth: 1.98,
    height: 1.72,
    tiers: 3,
    roofColor: tileTerracotta,
    trimColor: teak,
    goldColor: gold,
    gableFillColor: crimsonLacquer,
    seed: 1620,
  });

  // Stage 14: Cascading front & rear portico entrance mini-gables
  addThaiTieredRoof(stageGroups[14], {
    x: 0,
    y: 2.1,
    z: 1.18,
    width: 1.38,
    depth: 0.82,
    height: 0.88,
    tiers: 2,
    roofColor: tileTerracotta,
    trimColor: teak,
    goldColor: gold,
    gableFillColor: goldDeep,
    seed: 1630,
  });
  addThaiTieredRoof(stageGroups[14], {
    x: 0,
    y: 2.1,
    z: -1.18,
    rotY: Math.PI,
    width: 1.38,
    depth: 0.82,
    height: 0.88,
    tiers: 2,
    roofColor: tileTerracotta,
    trimColor: teak,
    goldColor: gold,
    gableFillColor: goldDeep,
    seed: 1635,
  });

  // Stage 15: Crowning golden Lanna tiered chatra umbrella spire & hanging gilded eave bells
  const spireG = new THREE.Group();
  spireG.position.set(0, 4.26, 0);
  addShaded(spireG, new THREE.CylinderGeometry(0.032, 0.085, 0.72, 8), gold, {
    y: 0.36,
    roughness: 0.34,
    metalness: 0.56,
    seed: 1640,
  });
  for (let r = 0; r < 4; r++) {
    const discR = 0.2 - r * 0.038;
    addShaded(spireG, new THREE.ConeGeometry(discR, 0.09, 8), gold, {
      y: 0.16 + r * 0.14,
      roughness: 0.34,
      metalness: 0.58,
      seed: 1642 + r,
    });
  }
  addShaded(spireG, new THREE.OctahedronGeometry(0.072, 0), gold, {
    y: 0.78,
    roughness: 0.3,
    metalness: 0.62,
    seed: 1648,
  });
  stageGroups[15].add(spireG);

  // Tiny gilded temple wind-bells along the four lower corners
  const bellMat = matte(gold, 0.36, 0.58);
  for (const [bx, bz] of [
    [-1.48, -1.12],
    [1.48, -1.12],
    [-1.48, 1.12],
    [1.48, 1.12],
  ] as const) {
    addMesh(stageGroups[15], new THREE.ConeGeometry(0.048, 0.1, 6), bellMat, bx, 2.15, bz, false);
  }

  // ============================================================================
  // EMBELLISHMENT [0] — LANDSCAPE: Lotus Basins, Ratchaphruek Tree, Silver Bowls & Palms
  // ============================================================================

  // Floating lotus blossoms in the side & front aqua water basins
  addLotusCluster(embellishmentGroups[0], -2.02, 0.21, 0.42, {
    scale: 0.9,
    pads: 4,
    blossoms: 2,
    petalColor: 0xf7a4bc,
    coreColor: gold,
    seed: 1650,
  });
  addLotusCluster(embellishmentGroups[0], 2.02, 0.21, -0.35, {
    scale: 0.9,
    pads: 4,
    blossoms: 2,
    petalColor: 0xfaf8f2,
    coreColor: gold,
    seed: 1655,
  });
  addLotusCluster(embellishmentGroups[0], 0.12, 0.2, 2.22, {
    scale: 0.78,
    pads: 3,
    blossoms: 2,
    petalColor: 0xf7a4bc,
    coreColor: gold,
    seed: 1658,
  });

  // Golden Ratchaphruek (Thai national golden shower tree) blooming beside the sala
  addSakuraTree(embellishmentGroups[0], -2.32, 0.12, -1.55, {
    scale: 1.05,
    rotY: 0.45,
    lean: 0.26,
    trunkColor: 0x61412b,
    blossomColor: 0xf4c425,
    highlightColor: 0xffe469,
    seed: 1660,
  });

  // Sculpted tropical palms framing the rear-right courtyard
  addPalmTree(embellishmentGroups[0], 2.38, 0.12, -1.52, {
    scale: 0.96,
    height: 1.9,
    lean: 0.32,
    rotY: -0.65,
    leafColor: 0x3b8c4e,
    highlightColor: 0x5eb263,
    seed: 1665,
  });
  addPalmTree(embellishmentGroups[0], 2.52, 0.12, 1.48, {
    scale: 0.78,
    height: 1.65,
    lean: 0.26,
    rotY: -2.2,
    leafColor: 0x37854a,
    highlightColor: 0x58a95d,
    seed: 1668,
  });

  // Ceremonial chased-silver Songkran water-blessing bowls (khan nam) on stone stands
  for (const [sx, sz] of [
    [-1.12, 1.98],
    [1.12, 1.98],
  ] as const) {
    addShaded(embellishmentGroups[0], new THREE.CylinderGeometry(0.14, 0.18, 0.22, 8), sandstone, {
      x: sx,
      y: 0.23,
      z: sz,
      seed: 1670,
    });
    const bowl = loftProfile(
      [
        { y: 0, rx: 0.08, rz: 0.08 },
        { y: 0.08, rx: 0.16, rz: 0.16 },
        { y: 0.15, rx: 0.15, rz: 0.15 },
      ],
      10,
    );
    addShaded(embellishmentGroups[0], bowl, silver, {
      x: sx,
      y: 0.34,
      z: sz,
      roughness: 0.26,
      metalness: 0.68,
      seed: 1672,
    });
    addMesh(
      embellishmentGroups[0],
      new THREE.CylinderGeometry(0.135, 0.135, 0.018, 8),
      emissiveGlow(aqua, 0.75),
      sx,
      0.47,
      sz,
      false,
      false,
    );
  }

  // ============================================================================
  // EMBELLISHMENT [1] — ATMOSPHERIC LIGHT & BEAMS: Tropical Sunbeams & Golden Lanterns
  // ============================================================================

  const beamMeshes: THREE.Mesh[] = [];
  const beamConfigs = [
    { x: -0.45, y: 3.1, z: 0.35, rz: -0.22, rx: 0.12, topR: 0.24, botR: 1.05, h: 4.1 },
    { x: 0.55, y: 2.95, z: -0.25, rz: -0.2, rx: 0.1, topR: 0.2, botR: 0.88, h: 3.8 },
  ];
  for (const bc of beamConfigs) {
    const beam = createVolumetricBeam({
      topRadius: bc.topR,
      bottomRadius: bc.botR,
      height: bc.h,
      color: 0xffe49c,
      opacity: 0.2,
    });
    const m = addMesh(
      embellishmentGroups[1],
      beam.geometry,
      beam.material,
      bc.x,
      bc.y,
      bc.z,
      false,
      false,
    );
    m.rotation.set(bc.rx, 0, bc.rz);
    beamMeshes.push(m);
  }

  // Warm golden Lanna hanging temple lanterns at the 4 pavilion corners
  const lanterns: THREE.Group[] = [];
  for (const [lx, lz] of [
    [-1.42, 1.08],
    [1.42, 1.08],
    [-1.42, -1.08],
    [1.42, -1.08],
  ] as const) {
    const ln = addGlowingLantern(embellishmentGroups[1], {
      x: lx,
      y: 2.18,
      z: lz,
      scale: 0.82,
      style: 'paper',
      color: 0xffd25a,
      frameColor: teakDark,
      cordLength: 0.18,
      hasTassel: true,
      seed: 1680,
    });
    lanterns.push(ln);
  }

  // ============================================================================
  // EMBELLISHMENT [2] — LIVING MOTION: Shimmering Water Droplets & Jasmine Petals
  // ============================================================================

  const waterDroplets = addDriftingParticles(embellishmentGroups[2], {
    count: 16,
    kind: 'mote',
    colors: [0x6de5f5, 0xbaf6ff, 0x38b6c9],
    spread: 3.0,
    minY: 0.45,
    maxY: 2.85,
    size: 0.052,
    seed: 1690,
  });

  const jasminePetals = addDriftingParticles(embellishmentGroups[2], {
    count: 14,
    kind: 'petal',
    colors: [0xfaf8f2, 0xfff5d6, 0xffe178],
    spread: 3.1,
    minY: 0.65,
    maxY: 3.8,
    size: 0.064,
    seed: 1695,
  });

  // ============================================================================
  // EMBELLISHMENT [3] — RADIANT CROWN: Sunny Songkran Clouds & Tropical Birds
  // ============================================================================

  const clouds = [
    addSculptedCloud(embellishmentGroups[3], -2.35, 4.95, -1.45, 0.85, 0xfdfaf3, 1701),
    addSculptedCloud(embellishmentGroups[3], 2.45, 5.25, -1.05, 0.78, 0xfdfaf3, 1702),
    addSculptedCloud(embellishmentGroups[3], 0.35, 5.45, -2.15, 0.72, 0xfff7e6, 1703),
  ];

  const birds = addCirclingBirds(embellishmentGroups[3], {
    x: 0,
    y: 4.85,
    z: 0,
    count: 5,
    orbitRadius: 2.55,
    color: 0xfaf8f2,
    wingSpan: 0.28,
    seed: 1708,
  });

  // ============================================================================
  // PER-FRAME ANIMATION LOOP
  // ============================================================================

  const animate = (elapsed: number, structuralStage: number, embellishmentTier: number) => {
    const lit = structuralStage >= 8 || embellishmentTier >= 2;
    if (!lit) {
      hearthLight.intensity = 0;
    } else {
      const stageFactor = Math.min(1, Math.max(0.35, (structuralStage - 6) / 10));
      const boost = embellishmentTier >= 2 ? 0.32 : 0;
      hearthLight.intensity = Math.min(
        1.75,
        0.72 + stageFactor * 0.48 + boost + Math.sin(elapsed * 2.1) * 0.07,
      );
    }

    // Gentle sunlight beam shimmer
    beamMeshes.forEach((bm, idx) => {
      const mat = bm.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.16 + Math.sin(elapsed * 1.15 + idx * 1.7) * 0.04;
    });

    // Soft pendulum sway on temple lanterns
    lanterns.forEach((ln, idx) => {
      ln.rotation.z = Math.sin(elapsed * 1.35 + idx * 1.2) * 0.065;
      ln.rotation.x = Math.cos(elapsed * 1.05 + idx * 0.9) * 0.04;
    });

    // Sparkling rising Songkran water-blessing droplet shimmer
    waterDroplets.particles.forEach((p) => {
      const cycle = (((elapsed * p.speed * 0.35 + p.phase) % 1) + 1) % 1;
      p.mesh.position.x = p.baseX + Math.sin(elapsed * 1.1 + p.phase) * 0.16;
      p.mesh.position.y = 0.45 + cycle * 2.35;
      p.mesh.position.z = p.baseZ + Math.cos(elapsed * 0.95 + p.phase) * 0.16;
      p.mesh.rotation.y = elapsed * p.spinSpeed;
    });

    // Drifting white jasmine & golden ratchaphruek petals
    jasminePetals.particles.forEach((p) => {
      const drop = (((elapsed * p.speed * 0.22 + p.phase) % 1) + 1) % 1;
      p.mesh.position.x = p.baseX + Math.sin(elapsed * 0.8 + p.phase) * 0.32;
      p.mesh.position.y = 3.7 - drop * 3.05;
      p.mesh.position.z = p.baseZ + Math.cos(elapsed * 0.72 + p.phase) * 0.28;
      p.mesh.rotation.set(elapsed * p.spinSpeed * 0.6, elapsed * p.spinSpeed, 0.4);
    });

    // Sunny clouds drifting lazily
    clouds.forEach((c, idx) => {
      c.position.y += Math.sin(elapsed * 0.55 + idx * 2.1) * 0.0006;
    });

    // Gliding tropical birds orbiting above the golden chofa horns
    birds.rotation.y = elapsed * 0.32;
    birds.children.forEach((bird) => {
      const { leftWing, rightWing, phase, baseY } = bird.userData as {
        leftWing?: THREE.Group;
        rightWing?: THREE.Group;
        phase?: number;
        baseY?: number;
      };
      const ph = phase ?? 0;
      const flap = Math.sin(elapsed * 5.2 + ph) * 0.34;
      if (leftWing) leftWing.rotation.z = -0.22 - flap;
      if (rightWing) rightWing.rotation.z = 0.22 + flap;
      if (baseY !== undefined) {
        bird.position.y = baseY + Math.sin(elapsed * 1.8 + ph) * 0.08;
      }
    });
  };

  return {
    root,
    islandGroup,
    blueprintGroup,
    stageGroups,
    embellishmentGroups,
    hearthLight,
    animate,
    atmosphere,
  };
}
