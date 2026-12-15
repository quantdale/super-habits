import * as THREE from 'three';
import {
  addBalustrade,
  addBambooCluster,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addBoat,
  addCarvedStairs,
  addCirclingBirds,
  addDriftingParticles,
  addGlowingLantern,
  addMesh,
  addPagodaRoof,
  addSculptedCloud,
  addShaded,
  addWaterPool,
  addWillowTree,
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
  dayBg: 0xcbe4df,
  goldenBg: 0xf1c292,
  twilightBg: 0x2b3e52,
  darkBg: 0x111e29,
  sunColor: 0xffecc2,
  hemiSky: 0x9ec9cc,
  hemiGround: 0x628056,
};

/**
 * Festival 17 — Dragon Boat Festival: Miluo Wharf Drum-Pavilion (Jiangnan Stilted Boathouse).
 * Flowing jade-green river island with dark timber pilings, mossy reed-banked stone landing steps,
 * asymmetric waterside Jiangnan timber shuixie pavilion with cantilevered vermilion drum-balcony,
 * carved lattice windows, curved dark-slate upturned eaves, and a moored dragon-prow racing boat.
 */
export function buildFestDragonBoat(): BuiltMonumentScene {
  const {
    root,
    islandGroup,
    blueprintGroup,
    stageGroups,
    embellishmentGroups,
    hearthLight,
    atmosphere,
  } = createMonumentScaffold(ATMOSPHERE, {
    color: 0xff9254,
    intensity: 0,
    distance: 8.5,
    decay: 1.55,
    x: 0.2,
    y: 1.95,
    z: 0.35,
  });

  // Curated Miluo Jiangnan Dragon Boat palette
  const jadeWater = 0x2a7b76;
  const jadeDeep = 0x184b48;
  const slateRoof = 0x3b4754;
  const slateDark = 0x26303a;
  const cedar = 0x9c6239;
  const timberDark = 0x57351e;
  const vermilion = 0xd13838;
  const vermilionDeep = 0x9e2323;
  const mossGreen = 0x6a994e;
  const wharfStone = 0xc9c2b2;
  const stoneDark = 0x8d887d;
  const whitewash = 0xf2ede3;
  const gold = 0xe8b43c;

  // --- ISLAND BASE: Flowing Jade-Green River Island with Mossy Reed Banks ---
  buildSculptedIsland(islandGroup, {
    topColor: mossGreen,
    rimColor: 0x4f783b,
    rockColor: 0x5d6763,
    deepRockColor: 0x3f4745,
    radius: 3.55,
    depth: 1.72,
    sides: 12,
    cragginess: 0.22,
    seed: 1701,
  });

  // Flowing jade-green river channel sweeping across the front-right waterfront
  addWaterPool(islandGroup, {
    x: 0.42,
    y: 0.1,
    z: 0.88,
    width: 4.55,
    depth: 3.15,
    shape: 'rect',
    waterColor: jadeWater,
    copingColor: stoneDark,
    basinColor: jadeDeep,
    copingHeight: 0.12,
    seed: 1704,
  });

  // --- BLUEPRINT WIREFRAME: Asymmetric Stilted Boathouse & Cantilevered Drum-Balcony ---
  const bpCol = 0x2a7b76;
  const bpRed = 0xd13838;
  addBlueprintBox(blueprintGroup, 2.75, 0.55, 2.35, -0.55, 0.52, -0.42, bpCol);
  addBlueprintBox(blueprintGroup, 1.95, 1.35, 1.75, -0.68, 1.5, -0.58, bpCol);
  addBlueprintBox(blueprintGroup, 1.25, 0.72, 1.15, 0.78, 1.72, 0.22, bpRed);
  addBlueprintCone(blueprintGroup, 1.65, 0.95, 4, -0.68, 2.95, -0.58, bpCol, Math.PI / 4);
  addBlueprintCylinder(blueprintGroup, 0.25, 0.25, 0.35, 8, 0.78, 1.92, 0.22, bpRed);

  // ============================================================================
  // STAGES 0..3 — STONE BANK, TIMBER RIVER PILINGS & STILTED WHARF DECK
  // ============================================================================

  // Stage 0: Mossy reed-banked stone embankment & carved stone water-landing steps
  addBeveledBlock(stageGroups[0], 2.55, 0.38, 2.15, wharfStone, -1.15, 0.31, -0.88, {
    bevel: 0.025,
    seed: 1710,
  });
  addCarvedStairs(stageGroups[0], {
    steps: 4,
    width: 0.82,
    totalHeight: 0.38,
    totalDepth: 0.62,
    color: wharfStone,
    cheekColor: stoneDark,
    x: -1.45,
    y: 0.14,
    z: 0.48,
    seed: 1712,
  });

  // Stage 1: Dark timber river pilings driven into the jade water + cross-bracing struts
  const pilingPositions: [number, number][] = [
    [-0.92, 0.52],
    [-0.12, 0.52],
    [0.68, 0.52],
    [1.32, 0.52],
    [-0.92, -0.22],
    [-0.12, -0.22],
    [0.68, -0.22],
    [1.32, -0.22],
    [0.68, 1.15],
    [1.32, 1.15],
  ];
  pilingPositions.forEach(([px, pz], i) => {
    addShaded(stageGroups[1], new THREE.CylinderGeometry(0.068, 0.082, 0.88, 7), timberDark, {
      x: px,
      y: 0.44,
      z: pz,
      seed: 1716 + i,
    });
  });
  // Submerged & water-skimming horizontal timber bracing tie-beams
  addBeveledBlock(stageGroups[1], 2.38, 0.075, 0.085, timberDark, 0.2, 0.42, 0.52, { seed: 1728 });
  addBeveledBlock(stageGroups[1], 0.085, 0.075, 1.48, timberDark, 1.32, 0.42, 0.48, { seed: 1729 });

  // Stage 2: Planked cedar wharf deck cantilevered over the river + mooring bollards
  addBeveledBlock(stageGroups[2], 2.86, 0.12, 1.86, cedar, 0.15, 0.82, -0.15, {
    bevel: 0.015,
    seed: 1732,
  });
  // Lower planked river-level boat mooring jetty extending toward the moored dragon boat
  addBeveledBlock(stageGroups[2], 1.12, 0.1, 0.92, cedar, 0.98, 0.52, 0.88, {
    bevel: 0.012,
    seed: 1734,
  });
  addCarvedStairs(stageGroups[2], {
    steps: 3,
    width: 0.58,
    totalHeight: 0.3,
    totalDepth: 0.38,
    color: cedar,
    cheekColor: timberDark,
    x: 0.98,
    y: 0.52,
    z: 0.25,
    rotY: Math.PI,
    seed: 1736,
  });
  // Weathered timber mooring bollards along the jetty edge
  for (const [bx, bz] of [
    [0.54, 1.24],
    [1.42, 1.24],
  ] as const) {
    addShaded(stageGroups[2], new THREE.CylinderGeometry(0.065, 0.075, 0.28, 7), timberDark, {
      x: bx,
      y: 0.68,
      z: bz,
      seed: 1738,
    });
  }

  // Stage 3: Landward stone pavilion base plinth connecting bank & waterside deck
  addBeveledBlock(stageGroups[3], 2.18, 0.42, 1.92, wharfStone, -0.78, 0.68, -0.68, {
    bevel: 0.02,
    seed: 1740,
  });
  addBeveledBlock(stageGroups[3], 2.26, 0.075, 2.0, timberDark, -0.78, 0.9, -0.68, {
    bevel: 0.012,
    seed: 1741,
  });

  // ============================================================================
  // STAGES 4..7 — JIANGNAN SHUIXIE PAVILION COLUMNS, WALLS, LATTICE & GALLERY
  // ============================================================================

  // Stage 4: Eight sturdy dark-cedar structural columns framing the asymmetric shuixie pavilion
  const pavCols: [number, number][] = [
    [-1.68, -1.48],
    [-0.78, -1.48],
    [0.12, -1.48],
    [-1.68, 0.12],
    [-0.78, 0.12],
    [0.12, 0.12],
    [-1.68, -0.68],
    [0.12, -0.68],
  ];
  pavCols.forEach(([cx, cz], i) => {
    addShaded(stageGroups[4], new THREE.CylinderGeometry(0.062, 0.072, 1.48, 8), timberDark, {
      x: cx,
      y: 1.66,
      z: cz,
      seed: 1744 + i,
    });
    // Carved stone drum column plinth (zhuchu)
    addShaded(stageGroups[4], new THREE.CylinderGeometry(0.095, 0.11, 0.12, 8), wharfStone, {
      x: cx,
      y: 0.96,
      z: cz,
      seed: 1754 + i,
    });
  });

  // Stage 5: Whitewashed Jiangnan lime-plaster rear & west walls with dark cedar half-timbering
  addBeveledBlock(stageGroups[5], 1.82, 1.38, 0.14, whitewash, -0.78, 1.62, -1.48, {
    bevel: 0.012,
    seed: 1762,
  });
  addBeveledBlock(stageGroups[5], 0.14, 1.38, 1.62, whitewash, -1.68, 1.62, -0.68, {
    bevel: 0.012,
    seed: 1763,
  });
  // Warm cedar dado wainscoting panels wrapping lower pavilion walls
  addBeveledBlock(stageGroups[5], 1.88, 0.42, 0.18, cedar, -0.78, 1.14, -1.48, { seed: 1764 });
  addBeveledBlock(stageGroups[5], 0.18, 0.42, 1.66, cedar, -1.68, 1.14, -0.68, { seed: 1765 });

  // Stage 6: Carved wooden Jiangnan lattice windows with warm amber interior lantern glow
  addWindow(stageGroups[6], {
    x: -0.78,
    y: 1.68,
    z: 0.12,
    w: 0.96,
    h: 0.68,
    glowColor: 0xffcf70,
    frameColor: timberDark,
    mullions: true,
  });
  addWindow(stageGroups[6], {
    x: 0.12,
    y: 1.68,
    z: -0.68,
    w: 0.88,
    h: 0.66,
    rotY: Math.PI / 2,
    glowColor: 0xffcf70,
    frameColor: timberDark,
    mullions: true,
  });
  addWindow(stageGroups[6], {
    x: -1.72,
    y: 1.72,
    z: -0.68,
    w: 0.66,
    h: 0.54,
    rotY: -Math.PI / 2,
    glowColor: 0xffcf70,
    frameColor: timberDark,
    mullions: true,
  });

  // Stage 7: Open waterside Jiangnan gallery balustrade (meirenkao leaning railings)
  addBalustrade(stageGroups[7], {
    length: 1.82,
    height: 0.34,
    color: cedar,
    trimColor: vermilion,
    x: -0.78,
    y: 0.88,
    z: 0.68,
    posts: 7,
    seed: 1770,
  });
  addBalustrade(stageGroups[7], {
    length: 1.34,
    height: 0.34,
    color: cedar,
    trimColor: vermilion,
    x: 1.48,
    y: 0.88,
    z: -0.28,
    rotY: Math.PI / 2,
    posts: 5,
    seed: 1772,
  });

  // ============================================================================
  // STAGES 8..11 — CANTILEVERED VERMILION DRUM-BALCONY, FESTIVAL DRUM & CLERESTORY
  // ============================================================================

  // Stage 8: Cantilevered vermilion festival drum-balcony projecting over the jade river
  const balconyG = new THREE.Group();
  balconyG.position.set(0.76, 1.44, 0.24);
  // Steep crimson cantilevered timber corbel brackets (dougong) bracing out over the water
  for (const bz of [-0.42, 0, 0.42]) {
    addBeveledBlock(balconyG, 0.92, 0.1, 0.09, vermilionDeep, -0.18, -0.22, bz, {
      bevel: 0.01,
      rz: 0.42,
      seed: 1775,
    });
  }
  // Vermilion lacquer deck floor + corner drum-balcony posts
  addBeveledBlock(balconyG, 1.24, 0.12, 1.18, vermilion, 0, 0, 0, {
    bevel: 0.014,
    seed: 1776,
  });
  addBalustrade(balconyG, {
    length: 1.18,
    height: 0.36,
    color: vermilion,
    trimColor: gold,
    x: 0,
    y: 0.06,
    z: 0.56,
    posts: 5,
    seed: 1777,
  });
  addBalustrade(balconyG, {
    length: 1.12,
    height: 0.36,
    color: vermilion,
    trimColor: gold,
    x: 0.58,
    y: 0.06,
    z: 0,
    rotY: Math.PI / 2,
    posts: 5,
    seed: 1778,
  });
  for (const [px, pz] of [
    [-0.54, 0.52],
    [0.54, 0.52],
    [0.54, -0.52],
    [-0.54, -0.52],
  ] as const) {
    addShaded(balconyG, new THREE.CylinderGeometry(0.048, 0.055, 1.12, 6), vermilion, {
      x: px,
      y: 0.62,
      z: pz,
      seed: 1780,
    });
  }
  stageGroups[8].add(balconyG);

  // Stage 9: Monumental ceremonial Dragon Boat Festival war-drum (longzhou gu) on the balcony!
  const drumG = new THREE.Group();
  drumG.position.set(0.78, 1.52, 0.24);
  // Carved dark-timber X-cradle stand
  for (const sx of [-0.18, 0.18]) {
    addBeveledBlock(drumG, 0.06, 0.42, 0.36, timberDark, sx, 0.21, 0, {
      bevel: 0.006,
      seed: 1784,
    });
  }
  // Barrel-bellied crimson festival war-drum body
  const drumGeo = loftProfile(
    [
      { y: -0.22, rx: 0.22, rz: 0.22 },
      { y: -0.1, rx: 0.28, rz: 0.28 },
      { y: 0.1, rx: 0.28, rz: 0.28 },
      { y: 0.22, rx: 0.22, rz: 0.22 },
    ],
    10,
  );
  drumGeo.rotateX(Math.PI / 2);
  addShaded(drumG, drumGeo, vermilion, { y: 0.42, seed: 1786 });
  // Taut cream rawhide drumheads + gilded brass stud rings on front & back
  const headGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.03, 10);
  headGeo.rotateX(Math.PI / 2);
  addShaded(drumG, headGeo, 0xf6ebd2, { y: 0.42, z: 0.22, seed: 1787 });
  addShaded(drumG, headGeo.clone(), 0xf6ebd2, { y: 0.42, z: -0.22, seed: 1788 });
  addShaded(drumG, new THREE.TorusGeometry(0.23, 0.018, 6, 12), gold, {
    y: 0.42,
    z: 0.21,
    roughness: 0.36,
    metalness: 0.56,
    seed: 1789,
  });
  // Crossed crimson-and-gold ceremonial drumsticks resting atop the drum
  addBeveledBlock(drumG, 0.032, 0.42, 0.032, cedar, -0.06, 0.72, 0.12, { rz: 0.55, seed: 1790 });
  addBeveledBlock(drumG, 0.032, 0.42, 0.032, cedar, 0.06, 0.72, 0.12, { rz: -0.55, seed: 1791 });
  stageGroups[9].add(drumG);

  // Stage 10: Upper pavilion timber clerestory & gilded crimson pavilion plaque (bian'e)
  addBeveledBlock(stageGroups[10], 1.72, 0.32, 1.54, cedar, -0.78, 2.48, -0.68, {
    bevel: 0.012,
    seed: 1794,
  });
  addBeveledBlock(stageGroups[10], 0.72, 0.24, 0.06, vermilionDeep, -0.78, 2.28, 0.16, {
    bevel: 0.008,
    seed: 1795,
  });
  addBeveledBlock(stageGroups[10], 0.62, 0.14, 0.075, gold, -0.78, 2.28, 0.17, {
    bevel: 0.005,
    roughness: 0.38,
    metalness: 0.5,
    seed: 1796,
  });

  // Stage 11: Ceremonial bamboo wharf banner mast & riverboat oar rack on the jetty
  addShaded(stageGroups[11], new THREE.CylinderGeometry(0.032, 0.044, 2.15, 6), cedar, {
    x: 1.38,
    y: 1.58,
    z: 1.15,
    seed: 1798,
  });
  addBeveledBlock(stageGroups[11], 0.48, 0.26, 0.024, vermilion, 1.14, 2.44, 1.15, {
    bevel: 0.004,
    seed: 1799,
  });
  addBeveledBlock(stageGroups[11], 0.18, 0.16, 0.03, gold, 1.14, 2.44, 1.15, {
    bevel: 0.003,
    roughness: 0.38,
    metalness: 0.5,
    seed: 1800,
  });

  // ============================================================================
  // STAGES 12..15 — SWEPT DARK-SLATE JIANGNAN ROOFS & MOORED DRAGON RACING BOAT
  // ============================================================================

  // Stage 12: Lower sweeping dark-slate veranda eaves sheltering the waterside gallery
  addPagodaRoof(stageGroups[12], {
    x: -0.78,
    y: 2.18,
    z: -0.68,
    width: 2.55,
    height: 0.54,
    roofColor: slateRoof,
    woodColor: timberDark,
    trimColor: vermilion,
    seed: 1805,
  });

  // Stage 13: Crowning sweeping dark-slate Jiangnan main pavilion upturned roof
  addPagodaRoof(stageGroups[13], {
    x: -0.78,
    y: 2.66,
    z: -0.68,
    width: 2.38,
    height: 0.94,
    roofColor: slateRoof,
    woodColor: timberDark,
    trimColor: gold,
    seed: 1810,
  });

  // Stage 14: Asymmetric curved dark-slate canopy roof crowning the cantilevered drum-balcony
  addPagodaRoof(stageGroups[14], {
    x: 0.76,
    y: 2.52,
    z: 0.24,
    width: 1.66,
    height: 0.68,
    roofColor: slateDark,
    woodColor: vermilionDeep,
    trimColor: gold,
    seed: 1815,
  });

  // Stage 15: Sleek sculpted carved dragon-prow racing boat moored cleanly beside the wharf!
  const dragonBoat = addBoat(stageGroups[15], {
    x: 0.68,
    y: 0.17,
    z: 1.78,
    rotY: -0.14,
    length: 2.18,
    style: 'dragon',
    hullColor: vermilion,
    trimColor: gold,
    seed: 1820,
  });
  // Gilded ridge roof finials (chiwen) crowning the main Jiangnan roof peak
  addShaded(stageGroups[15], new THREE.OctahedronGeometry(0.11, 0), gold, {
    x: -0.78,
    y: 3.68,
    z: -0.68,
    roughness: 0.34,
    metalness: 0.58,
    seed: 1825,
  });

  // ============================================================================
  // EMBELLISHMENT [0] — LANDSCAPE: Riverside Bamboo, Weeping Willow, Reeds & Coiled Ropes
  // ============================================================================

  // Lush riverside bamboo groves framing the mossy north-west bank
  addBambooCluster(embellishmentGroups[0], -2.35, 0.14, -1.35, {
    scale: 1.04,
    stalks: 6,
    height: 2.05,
    stalkColor: 0x5c9648,
    leafColor: mossGreen,
    seed: 1830,
  });
  addBambooCluster(embellishmentGroups[0], -2.42, 0.14, 0.65, {
    scale: 0.85,
    stalks: 5,
    height: 1.68,
    stalkColor: 0x538c42,
    leafColor: mossGreen,
    seed: 1834,
  });

  // Graceful weeping river willow leaning over the jade river edge
  addWillowTree(embellishmentGroups[0], 2.18, 0.14, -1.25, {
    scale: 1.05,
    rotY: -0.6,
    trunkColor: 0x5d4534,
    canopyColor: 0x4e8a4e,
    frondColor: mossGreen,
    curtains: 10,
    seed: 1838,
  });

  // Sculpted river reed clusters hugging the stone landing embankment
  for (const [rx, rz] of [
    [-1.85, 1.28],
    [-1.48, 1.72],
    [2.15, 0.45],
  ] as const) {
    for (let r = 0; r < 4; r++) {
      addShaded(
        embellishmentGroups[0],
        new THREE.ConeGeometry(0.032, 0.42 + (r % 2) * 0.14, 4),
        mossGreen,
        {
          x: rx + (r - 1.5) * 0.07,
          y: 0.34,
          z: rz + ((r % 2) - 0.5) * 0.08,
          rz: (r - 1.5) * 0.08,
          seed: 1842 + r,
        },
      );
    }
  }

  // Coiled hemp mooring ropes looped beside the timber wharf bollards
  const ropeMat = matte(0xc9a976, 0.92, 0.02);
  for (const [cx, cz] of [
    [0.54, 1.12],
    [1.36, 1.1],
  ] as const) {
    addMesh(
      embellishmentGroups[0],
      new THREE.TorusGeometry(0.11, 0.026, 5, 10),
      ropeMat,
      cx,
      0.59,
      cz,
    ).rotation.x = Math.PI / 2;
    addMesh(
      embellishmentGroups[0],
      new THREE.TorusGeometry(0.07, 0.022, 5, 10),
      ropeMat,
      cx,
      0.62,
      cz,
    ).rotation.x = Math.PI / 2;
  }

  // ============================================================================
  // EMBELLISHMENT [1] — ATMOSPHERIC LIGHT & BEAMS: Crimson Wharf Lanterns & Drum Glow
  // ============================================================================

  const wharfLanterns: THREE.Group[] = [];
  const lanternCoords: [number, number, number][] = [
    [1.46, 2.55, 0.88],
    [1.46, 2.55, -0.4],
    [0.08, 2.55, 0.88],
    [-1.78, 2.26, 0.32],
    [1.38, 2.15, 1.15],
  ];
  lanternCoords.forEach(([lx, ly, lz], i) => {
    const ln = addGlowingLantern(embellishmentGroups[1], {
      x: lx,
      y: ly,
      z: lz,
      scale: 0.84,
      style: 'silk',
      color: i % 2 === 0 ? 0xff4c3b : 0xffbe48,
      frameColor: timberDark,
      cordLength: 0.2,
      hasTassel: true,
      seed: 1850 + i * 3,
    });
    wharfLanterns.push(ln);
  });

  // Warm cantilevered drum-balcony festival volumetric glow
  const drumGlow = createVolumetricBeam({
    topRadius: 0.38,
    bottomRadius: 1.12,
    height: 2.35,
    color: 0xffa64d,
    opacity: 0.19,
  });
  const drumGlowMesh = addMesh(
    embellishmentGroups[1],
    drumGlow.geometry,
    drumGlow.material,
    0.78,
    1.55,
    0.45,
    false,
    false,
  );

  // Warm water reflection sheen beneath the drum balcony lanterns
  addMesh(
    embellishmentGroups[1],
    new THREE.CylinderGeometry(0.45, 0.55, 0.014, 10),
    emissiveGlow(0xffa44c, 0.72),
    0.76,
    0.2,
    0.95,
    false,
    false,
  );

  // ============================================================================
  // EMBELLISHMENT [2] — LIVING MOTION: River Ripples & Drifting Willow Leaves
  // ============================================================================

  // Subtle translucent expanding river ripple rings encircling the dragon boat & pilings
  const rippleRings: THREE.Mesh[] = [];
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xc2f2ec,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  for (const [rx, rz, rRad] of [
    [0.68, 1.78, 0.65],
    [0.25, 1.65, 0.45],
    [1.15, 1.85, 0.42],
  ] as const) {
    const ring = addMesh(
      embellishmentGroups[2],
      new THREE.TorusGeometry(rRad, 0.014, 4, 16),
      rippleMat.clone(),
      rx,
      0.205,
      rz,
      false,
      false,
    );
    ring.rotation.x = Math.PI / 2;
    ring.userData = { baseR: rRad };
    rippleRings.push(ring);
  }

  // Summer willow & bamboo leaves drifting gently on the river breeze
  const riverLeaves = addDriftingParticles(embellishmentGroups[2], {
    count: 14,
    kind: 'leaf',
    colors: [mossGreen, 0x8ebc64, 0xd8a842],
    spread: 3.1,
    minY: 0.45,
    maxY: 3.3,
    size: 0.062,
    seed: 1865,
  });

  // ============================================================================
  // EMBELLISHMENT [3] — RADIANT CROWN: Summer River Clouds & Skimming River Swallows
  // ============================================================================

  const clouds = [
    addSculptedCloud(embellishmentGroups[3], -2.25, 4.75, -1.45, 0.86, 0xf7f5ef, 1871),
    addSculptedCloud(embellishmentGroups[3], 2.38, 5.05, -1.12, 0.82, 0xf7f5ef, 1872),
    addSculptedCloud(embellishmentGroups[3], 0.15, 5.35, -2.05, 0.72, 0xfff3e0, 1873),
  ];

  // Agile dark-indigo Jiangnan river swallows skimming above the roof & river
  const swallows = addCirclingBirds(embellishmentGroups[3], {
    x: 0.15,
    y: 4.35,
    z: 0.25,
    count: 6,
    orbitRadius: 2.45,
    color: 0x2d3a4b,
    wingSpan: 0.26,
    seed: 1878,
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
      const boost = embellishmentTier >= 2 ? 0.34 : 0;
      hearthLight.intensity = Math.min(
        1.76,
        0.74 + stageFactor * 0.46 + boost + Math.sin(elapsed * 2.3) * 0.08,
      );
    }

    // Gently bobbing dragon-prow racing boat moored beside the wooden wharf
    const motionScale = embellishmentTier >= 3 ? 1.0 : 0.35;
    dragonBoat.position.y = 0.17 + Math.sin(elapsed * 1.9) * 0.032 * motionScale;
    dragonBoat.rotation.z = Math.sin(elapsed * 1.45) * 0.035 * motionScale;
    dragonBoat.rotation.x = Math.cos(elapsed * 1.15) * 0.022 * motionScale;

    // Swaying crimson-and-gold wharf lanterns
    wharfLanterns.forEach((ln, idx) => {
      ln.rotation.z = Math.sin(elapsed * 1.55 + idx * 1.15) * 0.075;
      ln.rotation.x = Math.cos(elapsed * 1.2 + idx * 0.85) * 0.045;
    });

    // Subtle drum-balcony warm glow breathing
    const dgMat = drumGlowMesh.material as THREE.MeshBasicMaterial;
    dgMat.opacity = 0.16 + Math.sin(elapsed * 1.4) * 0.04;

    // Expanding river ripple rings around the dragon boat
    rippleRings.forEach((ring, idx) => {
      const cycle = (((elapsed * 0.42 + idx * 0.33) % 1) + 1) % 1;
      const sc = 0.72 + cycle * 0.88;
      ring.scale.set(sc, sc, 1);
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - cycle) * 0.34;
    });

    // Drifting summer leaves
    riverLeaves.particles.forEach((p) => {
      const drift = (((elapsed * p.speed * 0.22 + p.phase) % 1) + 1) % 1;
      p.mesh.position.x = p.baseX + Math.sin(elapsed * 0.85 + p.phase) * 0.34;
      p.mesh.position.y = 3.2 - drift * 2.75;
      p.mesh.position.z = p.baseZ + Math.cos(elapsed * 0.7 + p.phase) * 0.25;
      p.mesh.rotation.set(elapsed * 0.6, elapsed * p.spinSpeed, 0.35);
    });

    // Lazy summer clouds
    clouds.forEach((c, idx) => {
      c.position.y += Math.sin(elapsed * 0.5 + idx * 2.2) * 0.0005;
    });

    // Agile river swallows circling swiftly
    swallows.rotation.y = elapsed * 0.46;
    swallows.children.forEach((bird) => {
      const { leftWing, rightWing, phase, baseY } = bird.userData as {
        leftWing?: THREE.Group;
        rightWing?: THREE.Group;
        phase?: number;
        baseY?: number;
      };
      const ph = phase ?? 0;
      const flap = Math.sin(elapsed * 6.4 + ph) * 0.38;
      if (leftWing) leftWing.rotation.z = -0.2 - flap;
      if (rightWing) rightWing.rotation.z = 0.2 + flap;
      if (baseY !== undefined) {
        bird.position.y = baseY + Math.sin(elapsed * 2.2 + ph) * 0.1;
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
