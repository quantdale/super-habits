import * as THREE from 'three';
import {
  addBalustrade,
  addBambooCluster,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addCarvedStairs,
  addDriftingParticles,
  addGlowingLantern,
  addGoldenMotes,
  addMesh,
  addMoonGate,
  addPagodaRoof,
  addSakuraTree,
  addSculptedCloud,
  addShaded,
  addWaterPool,
  addWindow,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  type BuiltMonumentScene,
  type MonumentAtmosphere,
} from '@/reboot/components/monument3d/archKit';
import { displaceWatertight } from '@/reboot/studio3d/sculptKit';

const ATMOSPHERE: MonumentAtmosphere = {
  dayBg: 0xd6e2ee,
  goldenBg: 0xe8b98a,
  twilightBg: 0x1f2d5a,
  darkBg: 0x0d1530,
  sunColor: 0xfff2cf,
  hemiSky: 0x8ea4d2,
  hemiGround: 0x454f69,
};

/**
 * Festival 18 — Mid-Autumn Festival: Guanghan Moon-Gazing Tower (Scholar's Pavilion & Moon Gate).
 * Classical Suzhou whitewashed garden terrace island with still mirror-pool, crisp circular
 * whitewashed Suzhou Moon Gate pierced through a dark-tile-capped wall, graceful two-story
 * timber moon-viewing pavilion (wangyue lou), blooming golden osmanthus, and full harvest moon.
 */
export function buildFestMidAutumn(): BuiltMonumentScene {
  const {
    root,
    islandGroup,
    blueprintGroup,
    stageGroups,
    embellishmentGroups,
    hearthLight,
    atmosphere,
  } = createMonumentScaffold(ATMOSPHERE, {
    color: 0xffcf60,
    intensity: 0,
    distance: 8.8,
    decay: 1.5,
    x: 0.45,
    y: 2.25,
    z: -0.25,
  });

  // Curated Suzhou Mid-Autumn Moon-Gazing palette
  const moonCream = 0xfff6d6;
  const whitewash = 0xf2efe9;
  const stonePale = 0xd6d0c4;
  const stoneRim = 0x8c877f;
  const inkSlate = 0x363d4a;
  const slateDark = 0x242933;
  const osmanthusGold = 0xf2b705;
  const goldSoft = 0xffdf73;
  const midnightIndigo = 0x1f2d5a;
  const poolDeep = 0x121c3b;
  const cedar = 0x7c4a2d;
  const rosewood = 0x522e1b;

  // Center coordinates for the two-story Moon-Gazing Tower (wangyue lou) & Suzhou Moon Gate
  const tx = 0.96;
  const tz = -0.58;
  const gx = -0.96;
  const gz = 0.24;

  // --- ISLAND BASE: Classical Suzhou Whitewashed Garden Terrace Island ---
  buildSculptedIsland(islandGroup, {
    topColor: 0xddd7ca,
    rimColor: 0xa6a095,
    rockColor: 0x5c6270,
    deepRockColor: 0x383e4a,
    radius: 3.5,
    depth: 1.74,
    sides: 12,
    cragginess: 0.19,
    seed: 1801,
  });

  // Dark pebble garden courtyard edging slab
  addBeveledBlock(islandGroup, 4.95, 0.04, 4.55, stonePale, 0, 0.135, -0.05, {
    bevel: 0.01,
    seed: 1804,
  });

  // --- BLUEPRINT WIREFRAME: Suzhou Moon Gate, Two-Story Wangyue Lou & Harvest Moon ---
  const bpCol = 0xf2b705;
  const bpSlate = 0x8ea4d2;
  addBlueprintBox(blueprintGroup, 2.32, 1.92, 0.28, gx, 1.1, gz, bpSlate);
  addBlueprintBox(blueprintGroup, 1.92, 1.25, 1.82, tx, 1.12, tz, bpSlate);
  addBlueprintBox(blueprintGroup, 1.48, 1.05, 1.42, tx, 2.45, tz, bpCol);
  addBlueprintCone(blueprintGroup, 1.45, 0.85, 4, tx, 3.55, tz, bpCol, Math.PI / 4);
  addBlueprintCylinder(blueprintGroup, 0.62, 0.62, 0.14, 14, gx, 1.22, -1.35, bpCol);

  // ============================================================================
  // STAGES 0..3 — MIRROR-POOL, ZIGZAG CAUSEWAY, TOWER PLINTH & GARDEN WALLS
  // ============================================================================

  // Stage 0: Tranquil still indigo mirror-pool spanning the foreground scholar's garden
  addWaterPool(stageGroups[0], {
    x: -0.15,
    y: 0.13,
    z: 1.55,
    width: 3.85,
    depth: 1.85,
    shape: 'rect',
    waterColor: midnightIndigo,
    copingColor: stonePale,
    basinColor: poolDeep,
    copingHeight: 0.12,
    seed: 1810,
  });

  // Stage 1: Classical Suzhou zigzag stone garden causeway (jiuquqiao) across the mirror-pool
  addBeveledBlock(stageGroups[1], 1.18, 0.08, 0.44, whitewash, -1.15, 0.24, 1.35, {
    bevel: 0.01,
    ry: 0.12,
    seed: 1814,
  });
  addBeveledBlock(stageGroups[1], 0.44, 0.08, 0.92, whitewash, -0.58, 0.24, 1.65, {
    bevel: 0.01,
    seed: 1815,
  });
  addBeveledBlock(stageGroups[1], 1.32, 0.08, 0.44, whitewash, 0.12, 0.24, 1.92, {
    bevel: 0.01,
    ry: -0.08,
    seed: 1816,
  });
  // Low stone bridge piers beneath the zigzag walkway
  for (const [px, pz] of [
    [-1.45, 1.35],
    [-0.58, 1.35],
    [-0.58, 1.92],
    [0.52, 1.92],
  ] as const) {
    addShaded(stageGroups[1], new THREE.CylinderGeometry(0.06, 0.07, 0.22, 6), stoneRim, {
      x: px,
      y: 0.16,
      z: pz,
      seed: 1818,
    });
  }

  // Stage 2: Elevated carved granite foundation plinth for the two-story tower + steps
  addBeveledBlock(stageGroups[2], 2.24, 0.34, 2.12, stonePale, tx, 0.31, tz, {
    bevel: 0.022,
    seed: 1822,
  });
  addBeveledBlock(stageGroups[2], 2.32, 0.06, 2.2, stoneRim, tx, 0.49, tz, {
    bevel: 0.01,
    seed: 1823,
  });
  addCarvedStairs(stageGroups[2], {
    steps: 3,
    width: 0.74,
    totalHeight: 0.36,
    totalDepth: 0.48,
    color: stonePale,
    cheekColor: stoneRim,
    x: tx,
    y: 0.14,
    z: tz + 1.24,
    seed: 1825,
  });

  // Stage 3: Whitewashed Suzhou scholar's courtyard wing-walls with ink-slate tiled coping
  addBeveledBlock(stageGroups[3], 0.22, 1.48, 2.15, whitewash, -2.18, 0.88, -0.78, {
    bevel: 0.014,
    seed: 1828,
  });
  addBeveledBlock(stageGroups[3], 0.34, 0.08, 2.26, inkSlate, -2.18, 1.65, -0.78, {
    bevel: 0.012,
    seed: 1829,
  });
  addBeveledBlock(stageGroups[3], 1.78, 1.42, 0.22, whitewash, -1.28, 0.85, -1.85, {
    bevel: 0.014,
    seed: 1830,
  });
  addBeveledBlock(stageGroups[3], 1.88, 0.08, 0.34, inkSlate, -1.28, 1.59, -1.85, {
    bevel: 0.012,
    seed: 1831,
  });

  // ============================================================================
  // STAGES 4..7 — SUZHOU MOON GATE, TOWER GROUND STORY & COVERED GALLERY CORRIDOR
  // ============================================================================

  // Stage 4: Iconic crisp circular whitewashed Suzhou Moon Gate pierced cleanly through the wall!
  addMoonGate(stageGroups[4], {
    x: gx,
    y: 0.14,
    z: gz,
    rotY: 0.08,
    width: 2.28,
    height: 1.88,
    depth: 0.24,
    openingRadius: 0.72,
    wallColor: whitewash,
    rimColor: stoneRim,
    tileColor: inkSlate,
    hasTileCoping: true,
    seed: 1835,
  });

  // Stage 5: Ground-story cedar colonnade of the Wangyue Lou moon-viewing tower
  const groundCols: [number, number][] = [
    [-0.86, -0.82],
    [0.86, -0.82],
    [-0.86, 0.82],
    [0.86, 0.82],
    [0, -0.82],
    [0, 0.82],
    [-0.86, 0],
    [0.86, 0],
  ];
  groundCols.forEach(([cx, cz], i) => {
    addShaded(stageGroups[5], new THREE.CylinderGeometry(0.056, 0.066, 1.24, 8), rosewood, {
      x: tx + cx,
      y: 1.14,
      z: tz + cz,
      seed: 1840 + i,
    });
    addShaded(stageGroups[5], new THREE.CylinderGeometry(0.088, 0.1, 0.1, 8), stonePale, {
      x: tx + cx,
      y: 0.56,
      z: tz + cz,
      seed: 1850 + i,
    });
  });

  // Stage 6: Ground-story whitewashed scholar's study enclosure & warm cedar lattice windows
  addBeveledBlock(stageGroups[6], 1.54, 1.16, 1.48, whitewash, tx, 1.1, tz, {
    bevel: 0.015,
    seed: 1860,
  });
  addWindow(stageGroups[6], {
    x: tx,
    y: 1.14,
    z: tz + 0.76,
    w: 0.72,
    h: 0.62,
    glowColor: 0xffe08a,
    frameColor: rosewood,
    mullions: true,
  });
  addWindow(stageGroups[6], {
    x: tx - 0.78,
    y: 1.14,
    z: tz,
    w: 0.64,
    h: 0.58,
    rotY: -Math.PI / 2,
    glowColor: 0xffe08a,
    frameColor: rosewood,
    mullions: true,
  });
  addWindow(stageGroups[6], {
    x: tx + 0.78,
    y: 1.14,
    z: tz,
    w: 0.64,
    h: 0.58,
    rotY: Math.PI / 2,
    glowColor: 0xffe08a,
    frameColor: rosewood,
    mullions: true,
  });

  // Stage 7: Covered timber scholar's corridor (lang) joining the Moon Gate to the tower
  addBeveledBlock(stageGroups[7], 0.92, 0.14, 0.68, stonePale, 0.06, 0.21, -0.05, {
    bevel: 0.01,
    seed: 1865,
  });
  for (const [lx, lz] of [
    [-0.12, -0.34],
    [0.24, -0.34],
    [-0.12, 0.24],
    [0.24, 0.24],
  ] as const) {
    addShaded(stageGroups[7], new THREE.CylinderGeometry(0.042, 0.048, 1.24, 6), cedar, {
      x: lx,
      y: 0.9,
      z: lz,
      seed: 1866,
    });
  }
  addBalustrade(stageGroups[7], {
    length: 0.68,
    height: 0.28,
    color: cedar,
    trimColor: rosewood,
    x: 0.06,
    y: 0.28,
    z: 0.24,
    posts: 4,
    seed: 1868,
  });

  // ============================================================================
  // STAGES 8..11 — SECOND-STORY MOON-VIEWING CHAMBER, GALLERIES & WALL DETAILS
  // ============================================================================

  // Stage 8: Second-story cantilevered cedar balcony deck & Suzhou lattice balustrades
  addBeveledBlock(stageGroups[8], 1.98, 0.11, 1.88, cedar, tx, 1.98, tz, {
    bevel: 0.015,
    seed: 1872,
  });
  addBalustrade(stageGroups[8], {
    length: 1.88,
    height: 0.34,
    color: cedar,
    trimColor: osmanthusGold,
    x: tx,
    y: 2.04,
    z: tz + 0.88,
    posts: 7,
    seed: 1873,
  });
  addBalustrade(stageGroups[8], {
    length: 1.88,
    height: 0.34,
    color: cedar,
    trimColor: osmanthusGold,
    x: tx,
    y: 2.04,
    z: tz - 0.88,
    posts: 7,
    seed: 1874,
  });
  addBalustrade(stageGroups[8], {
    length: 1.76,
    height: 0.34,
    color: cedar,
    trimColor: osmanthusGold,
    x: tx - 0.92,
    y: 2.04,
    z: tz,
    rotY: Math.PI / 2,
    posts: 6,
    seed: 1875,
  });
  addBalustrade(stageGroups[8], {
    length: 1.76,
    height: 0.34,
    color: cedar,
    trimColor: osmanthusGold,
    x: tx + 0.92,
    y: 2.04,
    z: tz,
    rotY: Math.PI / 2,
    posts: 6,
    seed: 1876,
  });

  // Stage 9: Second-story Guanghan moon-viewing chamber with glowing cedar lattice galleries
  addBeveledBlock(stageGroups[9], 1.28, 1.02, 1.24, whitewash, tx, 2.55, tz, {
    bevel: 0.014,
    seed: 1880,
  });
  for (const [cx, cz] of [
    [-0.66, -0.64],
    [0.66, -0.64],
    [-0.66, 0.64],
    [0.66, 0.64],
  ] as const) {
    addShaded(stageGroups[9], new THREE.CylinderGeometry(0.048, 0.054, 1.08, 8), rosewood, {
      x: tx + cx,
      y: 2.58,
      z: tz + cz,
      seed: 1882,
    });
  }
  addWindow(stageGroups[9], {
    x: tx,
    y: 2.58,
    z: tz + 0.64,
    w: 0.72,
    h: 0.56,
    glowColor: 0xffe49c,
    frameColor: rosewood,
    mullions: true,
  });
  addWindow(stageGroups[9], {
    x: tx - 0.66,
    y: 2.58,
    z: tz,
    w: 0.66,
    h: 0.54,
    rotY: -Math.PI / 2,
    glowColor: 0xffe49c,
    frameColor: rosewood,
    mullions: true,
  });
  addWindow(stageGroups[9], {
    x: tx + 0.66,
    y: 2.58,
    z: tz,
    w: 0.66,
    h: 0.54,
    rotY: Math.PI / 2,
    glowColor: 0xffe49c,
    frameColor: rosewood,
    mullions: true,
  });
  // Scholar's moon-viewing tea table on the upper front gallery
  addBeveledBlock(stageGroups[9], 0.36, 0.16, 0.24, rosewood, tx - 0.18, 2.12, tz + 0.72, {
    bevel: 0.008,
    seed: 1886,
  });

  // Stage 10: Stepped Suzhou matouqiang horse-head wall gable ends & gilded Guanghan name plaque
  addBeveledBlock(stageGroups[10], 0.26, 0.32, 0.58, whitewash, -2.18, 1.78, -1.55, {
    bevel: 0.01,
    seed: 1890,
  });
  addBeveledBlock(stageGroups[10], 0.36, 0.075, 0.68, inkSlate, -2.18, 1.96, -1.55, {
    bevel: 0.01,
    seed: 1891,
  });
  // Inscribed golden Guanghan pavilion plaque centered over the upper gallery
  addBeveledBlock(stageGroups[10], 0.62, 0.2, 0.055, rosewood, tx, 2.98, tz + 0.68, {
    bevel: 0.006,
    seed: 1892,
  });
  addBeveledBlock(stageGroups[10], 0.5, 0.11, 0.068, osmanthusGold, tx, 2.98, tz + 0.69, {
    bevel: 0.004,
    roughness: 0.36,
    metalness: 0.54,
    seed: 1893,
  });

  // Stage 11: Carved circular Suzhou lattice medallion window (loucang) & stone garden lantern
  addShaded(stageGroups[11], new THREE.TorusGeometry(0.28, 0.036, 6, 14), stoneRim, {
    x: -2.18,
    y: 0.98,
    z: -0.78,
    ry: Math.PI / 2,
    seed: 1895,
  });
  addBeveledBlock(stageGroups[11], 0.04, 0.52, 0.04, rosewood, -2.18, 0.98, -0.78, { seed: 1896 });
  addBeveledBlock(stageGroups[11], 0.04, 0.04, 0.52, rosewood, -2.18, 0.98, -0.78, { seed: 1897 });
  // Carved stone scholar's garden lantern near the mirror pool corner
  const lanternStand = new THREE.Group();
  lanternStand.position.set(2.12, 0.14, 1.38);
  addShaded(lanternStand, new THREE.CylinderGeometry(0.11, 0.14, 0.14, 6), stoneRim, {
    y: 0.07,
    seed: 1898,
  });
  addShaded(lanternStand, new THREE.CylinderGeometry(0.06, 0.07, 0.38, 6), stonePale, {
    y: 0.33,
    seed: 1899,
  });
  addMesh(
    lanternStand,
    new THREE.CylinderGeometry(0.085, 0.085, 0.14, 6),
    emissiveGlow(0xffd668, 1.25),
    0,
    0.58,
    0,
    false,
    false,
  );
  addShaded(lanternStand, new THREE.ConeGeometry(0.22, 0.15, 6), inkSlate, { y: 0.72, seed: 1900 });
  stageGroups[11].add(lanternStand);

  // ============================================================================
  // STAGES 12..15 — INK-SLATE CURVED EAVES & LUMINOUS FULL HARVEST MOON
  // ============================================================================

  // Stage 12: Sweeping curved ink-slate lower pavilion eave roof between stories
  addPagodaRoof(stageGroups[12], {
    x: tx,
    y: 1.72,
    z: tz,
    width: 2.52,
    height: 0.54,
    roofColor: inkSlate,
    woodColor: rosewood,
    trimColor: osmanthusGold,
    seed: 1905,
  });

  // Stage 13: Curved ink-slate tiled roof sheltering the covered gallery corridor
  addBeveledBlock(stageGroups[13], 0.96, 0.09, 0.88, rosewood, 0.06, 1.54, -0.05, {
    bevel: 0.012,
    seed: 1908,
  });
  addBeveledBlock(stageGroups[13], 1.06, 0.12, 0.54, inkSlate, 0.06, 1.66, -0.25, {
    bevel: 0.012,
    rx: -0.34,
    seed: 1909,
  });
  addBeveledBlock(stageGroups[13], 1.06, 0.12, 0.54, inkSlate, 0.06, 1.66, 0.15, {
    bevel: 0.012,
    rx: 0.34,
    seed: 1910,
  });
  addBeveledBlock(stageGroups[13], 1.1, 0.075, 0.12, slateDark, 0.06, 1.78, -0.05, {
    bevel: 0.01,
    seed: 1911,
  });

  // Stage 14: Crowning graceful curved ink-slate roof topping the two-story Wangyue Lou
  addPagodaRoof(stageGroups[14], {
    x: tx,
    y: 3.04,
    z: tz,
    width: 2.18,
    height: 0.88,
    roofColor: inkSlate,
    woodColor: rosewood,
    trimColor: osmanthusGold,
    seed: 1915,
  });
  // Gilded baoding lotus-urn finial spire crowning the roof apex
  addShaded(stageGroups[14], new THREE.CylinderGeometry(0.028, 0.075, 0.38, 8), osmanthusGold, {
    x: tx,
    y: 4.1,
    z: tz,
    roughness: 0.32,
    metalness: 0.6,
    seed: 1918,
  });
  addShaded(stageGroups[14], new THREE.OctahedronGeometry(0.088, 0), osmanthusGold, {
    x: tx,
    y: 4.32,
    z: tz,
    roughness: 0.3,
    metalness: 0.64,
    seed: 1919,
  });

  // Stage 15: Sculpted luminous golden full harvest moon framed right behind the Suzhou Moon Gate!
  const harvestMoonG = new THREE.Group();
  harvestMoonG.position.set(gx - 0.04, 1.24, -1.25);
  // Subtle faceted pearl-gold harvest moon sphere
  addMesh(
    harvestMoonG,
    new THREE.IcosahedronGeometry(0.68, 2),
    emissiveGlow(moonCream, 1.38, 0.28),
    0,
    0,
    0,
    false,
    false,
  );
  // Warm golden outer rim ring highlighting the lunar disc
  addMesh(
    harvestMoonG,
    new THREE.TorusGeometry(0.76, 0.026, 6, 22),
    emissiveGlow(osmanthusGold, 1.15),
    0,
    0,
    0,
    false,
    false,
  );
  stageGroups[15].add(harvestMoonG);

  // ============================================================================
  // EMBELLISHMENT [0] — LANDSCAPE: Golden Osmanthus Tree, Bamboo & Taihu Scholar's Rock
  // ============================================================================

  // Blooming golden osmanthus tree (`guihua`) curving gracefully beside the Moon Gate
  addSakuraTree(embellishmentGroups[0], -2.25, 0.14, 0.85, {
    scale: 1.05,
    rotY: 0.38,
    lean: 0.28,
    trunkColor: 0x543a2b,
    blossomColor: osmanthusGold,
    highlightColor: goldSoft,
    seed: 1925,
  });

  // Slender bamboo stalks framing the rear-right courtyard beside the tower
  addBambooCluster(embellishmentGroups[0], 2.38, 0.14, -1.48, {
    scale: 1.0,
    stalks: 6,
    height: 2.15,
    stalkColor: 0x4f8448,
    leafColor: 0x3b6e3c,
    seed: 1930,
  });
  addBambooCluster(embellishmentGroups[0], -2.42, 0.14, -1.65, {
    scale: 0.86,
    stalks: 4,
    height: 1.85,
    stalkColor: 0x487a43,
    leafColor: 0x366637,
    seed: 1932,
  });

  // Sculpted Suzhou scholar's Taihu limestone garden rock mounted on a carved plinth
  const taihuG = new THREE.Group();
  taihuG.position.set(1.98, 0.14, 0.48);
  addBeveledBlock(taihuG, 0.56, 0.14, 0.44, stoneRim, 0, 0.07, 0, { bevel: 0.012, seed: 1935 });
  const rockGeo = displaceWatertight(new THREE.DodecahedronGeometry(0.32, 1), {
    ampX: 0.09,
    ampY: 0.14,
    ampZ: 0.08,
    seed: 1936,
  });
  const rockMesh = addShaded(taihuG, rockGeo, 0xccc6ba, {
    y: 0.46,
    jitter: 0.055,
    aoBottom: 0.18,
    seed: 1937,
  });
  rockMesh.scale.set(0.88, 1.48, 0.72);
  embellishmentGroups[0].add(taihuG);

  // ============================================================================
  // EMBELLISHMENT [1] — ATMOSPHERIC LIGHT & BEAMS: Golden Eave Lanterns & Moon Reflection
  // ============================================================================

  const eaveLanterns: THREE.Group[] = [];
  const lanternAnchors: [number, number, number][] = [
    [tx - 0.92, 3.06, tz + 0.92],
    [tx + 0.92, 3.06, tz + 0.92],
    [tx - 0.92, 3.06, tz - 0.92],
    [tx + 0.92, 3.06, tz - 0.92],
    [gx, 1.72, gz + 0.14],
  ];
  lanternAnchors.forEach(([lx, ly, lz], i) => {
    const ln = addGlowingLantern(embellishmentGroups[1], {
      x: lx,
      y: ly,
      z: lz,
      scale: i === 4 ? 0.74 : 0.82,
      style: 'silk',
      color: i % 2 === 0 ? osmanthusGold : 0xffaa3b,
      frameColor: rosewood,
      cordLength: i === 4 ? 0.14 : 0.22,
      hasTassel: true,
      seed: 1940 + i * 3,
    });
    eaveLanterns.push(ln);
  });

  // Shimmering harvest moon reflection & soft light ripples resting on the dark mirror-pool
  const moonReflectionG = new THREE.Group();
  moonReflectionG.position.set(gx + 0.12, 0.225, 1.56);
  addMesh(
    moonReflectionG,
    new THREE.CylinderGeometry(0.42, 0.42, 0.01, 16),
    new THREE.MeshBasicMaterial({
      color: moonCream,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    }),
    0,
    0,
    0,
    false,
    false,
  );
  const reflectionBars: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const bar = addMesh(
      moonReflectionG,
      new THREE.BoxGeometry(0.56 - i * 0.09, 0.008, 0.055),
      new THREE.MeshBasicMaterial({
        color: goldSoft,
        transparent: true,
        opacity: 0.42 - i * 0.06,
        depthWrite: false,
      }),
      0,
      0.006,
      0.34 + i * 0.14,
      false,
      false,
    );
    reflectionBars.push(bar);
  }
  embellishmentGroups[1].add(moonReflectionG);

  // Soft silvery-gold moonlight beam streaming gently through the Suzhou Moon Gate
  const gateBeam = createVolumetricBeam({
    topRadius: 0.46,
    bottomRadius: 0.85,
    height: 2.45,
    color: moonCream,
    opacity: 0.16,
  });
  const gateBeamMesh = addMesh(
    embellishmentGroups[1],
    gateBeam.geometry,
    gateBeam.material,
    gx,
    1.08,
    gz + 0.52,
    false,
    false,
  );
  gateBeamMesh.rotation.x = Math.PI / 2 - 0.22;

  // ============================================================================
  // EMBELLISHMENT [2] — LIVING MOTION: Drifting Golden Osmanthus Petals
  // ============================================================================

  const osmanthusPetals = addDriftingParticles(embellishmentGroups[2], {
    count: 20,
    kind: 'petal',
    colors: [osmanthusGold, goldSoft, moonCream],
    spread: 3.15,
    minY: 0.55,
    maxY: 3.85,
    size: 0.058,
    seed: 1955,
  });

  // ============================================================================
  // EMBELLISHMENT [3] — RADIANT CROWN: Harvest Moon Halo, Starlight Motes & Midnight Clouds
  // ============================================================================

  // Radiant translucent harvest moon aura embracing the full moon behind the gate
  const moonAuraG = new THREE.Group();
  moonAuraG.position.set(gx - 0.04, 1.24, -1.25);
  const auraOuter = addMesh(
    moonAuraG,
    new THREE.IcosahedronGeometry(1.18, 1),
    new THREE.MeshBasicMaterial({
      color: osmanthusGold,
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
  const auraHaloRing = addMesh(
    moonAuraG,
    new THREE.TorusGeometry(1.04, 0.025, 6, 24),
    new THREE.MeshBasicMaterial({
      color: moonCream,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    0,
    0,
    0,
    false,
    false,
  );
  embellishmentGroups[3].add(moonAuraG);

  // Twinkling Mid-Autumn starlight diamond motes hovering gently in the upper sky
  const starMotes = addGoldenMotes(embellishmentGroups[3], 12, moonCream, 3.2, 3.2, 5.1);

  // Quiet midnight silver-indigo sculpted clouds drifting behind the moon-gazing tower
  const clouds = [
    addSculptedCloud(embellishmentGroups[3], -2.25, 4.75, -1.55, 0.78, 0xd4dcf0, 1961),
    addSculptedCloud(embellishmentGroups[3], 2.32, 5.05, -1.25, 0.74, 0xd4dcf0, 1962),
    addSculptedCloud(embellishmentGroups[3], 0.18, 5.25, -2.05, 0.68, 0xe8ecf7, 1963),
  ];

  // ============================================================================
  // PER-FRAME ANIMATION LOOP
  // ============================================================================

  const animate = (elapsed: number, structuralStage: number, embellishmentTier: number) => {
    const lit = structuralStage >= 8 || embellishmentTier >= 2;
    if (!lit) {
      hearthLight.intensity = 0;
    } else {
      const stageFactor = Math.min(1, Math.max(0.35, (structuralStage - 6) / 10));
      const boost = embellishmentTier >= 2 ? 0.34 : 0;
      hearthLight.intensity = Math.min(
        1.76,
        0.74 + stageFactor * 0.45 + boost + Math.sin(elapsed * 1.9) * 0.06,
      );
    }

    // Soft pendulum sway on the golden-amber eave lanterns
    eaveLanterns.forEach((ln, idx) => {
      ln.rotation.z = Math.sin(elapsed * 1.3 + idx * 1.1) * 0.065;
      ln.rotation.x = Math.cos(elapsed * 1.05 + idx * 0.8) * 0.04;
    });

    // Shimmering mirror-pool reflection ripples
    reflectionBars.forEach((bar, idx) => {
      bar.position.x = Math.sin(elapsed * 1.6 + idx * 1.3) * 0.065;
      bar.scale.x = 1 + Math.sin(elapsed * 2.1 + idx) * 0.14;
    });

    // Gentle volumetric moonlight shimmer through the Moon Gate
    const gbMat = gateBeamMesh.material as THREE.MeshBasicMaterial;
    gbMat.opacity = 0.13 + Math.sin(elapsed * 0.9) * 0.035;

    // Drifting golden osmanthus petals across the tranquil garden
    osmanthusPetals.particles.forEach((p) => {
      const fall = (((elapsed * p.speed * 0.2 + p.phase) % 1) + 1) % 1;
      p.mesh.position.x = p.baseX + Math.sin(elapsed * 0.72 + p.phase) * 0.34;
      p.mesh.position.y = 3.75 - fall * 3.15;
      p.mesh.position.z = p.baseZ + Math.cos(elapsed * 0.65 + p.phase) * 0.26;
      p.mesh.rotation.set(elapsed * 0.55, elapsed * p.spinSpeed * 0.75, 0.35);
    });

    // Radiant harvest moon halo pulse & starlight twinkle
    auraHaloRing.rotation.z = elapsed * 0.12;
    auraOuter.scale.setScalar(1 + Math.sin(elapsed * 1.05) * 0.05);

    starMotes.forEach((m) => {
      const { baseY, phase, speed } = m.userData as {
        baseY: number;
        phase: number;
        speed: number;
      };
      m.position.y = baseY + Math.sin(elapsed * speed + phase) * 0.12;
      const tw = 0.8 + Math.sin(elapsed * 2.4 + phase) * 0.25;
      m.scale.set(0.75 * tw, 1.35 * tw, 0.75 * tw);
    });

    clouds.forEach((c, idx) => {
      c.position.x += Math.sin(elapsed * 0.38 + idx * 1.8) * 0.0005;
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
