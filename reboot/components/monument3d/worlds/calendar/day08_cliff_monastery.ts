import * as THREE from 'three';
import {
  addBannerString,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addBridgeArch,
  addCarvedStairs,
  addCirclingBirds,
  addDriftingParticles,
  addMesh,
  addPagodaRoof,
  addSculptedCloud,
  addSculptedPine,
  addShaded,
  addStupaBell,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { displaceWatertight, loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * Day 08 — Cloud-Wall Cliff Monastery
 * Tibetan / Bhutanese Cantilevered Mountain Fortress: sheer faceted highland granite crag,
 * cantilevered stone buttress ledges, zig-zag cliff stairs, inward-battering chalk-ivory wings,
 * stone cleft bridge, maroon parapet friezes, flared gilded roofs, hillside chorten & prayer flags.
 */
export function buildDay08CliffMonastery(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xdcebf7,
      goldenBg: 0xf6dcc4,
      twilightBg: 0x18233c,
      darkBg: 0x0e1526,
      sunColor: 0xfff8ec,
      hemiSky: 0xdff0ff,
      hemiGround: 0x4b5769,
    },
    {
      color: 0xffc862,
      intensity: 0,
      distance: 8.5,
      decay: 1.5,
      x: 0,
      y: 2.85,
      z: 0.45,
    },
  );

  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  // Himalayan Dzong palette
  const granite = 0x5c6573;
  const graniteDark = 0x3e4654;
  const alpineMoss = 0x5b7a58;
  const chalkIvory = 0xf4efe4;
  const stonePlinth = 0x898278;
  const maroon = 0x7e252b;
  const charcoal = 0x28262b;
  const timber = 0x6c452d;
  const gold = 0xe1ab3d;
  const vermilion = 0xc2402d;

  /** Helper: creates authentic inward-battering Himalayan Dzong trapezoid masonry block */
  const addBatteredWing = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    taper: number,
    color: number,
    x: number,
    y: number,
    z: number,
    seed: number,
  ) => {
    const geo = loftProfile(
      [
        { y: 0, rx: w * 0.707, rz: d * 0.707 },
        { y: h, rx: w * taper * 0.707, rz: d * taper * 0.707 },
      ],
      4,
      { angleOffset: Math.PI / 4 },
    );
    return addShaded(parent, geo, color, { x, y, z, jitter: 0.028, aoBottom: 0.12, seed });
  };

  /** Helper: dark-framed Himalayan trapezoidal window frame */
  const addDzongWindow = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rotY = 0,
    seed = 850,
  ) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    wg.rotation.y = rotY;
    // Black trapezoidal surround + overhanging wooden lintel hood
    addBeveledBlock(wg, w + 0.08, h + 0.06, 0.04, charcoal, 0, 0, 0, { bevel: 0.005, seed });
    addBeveledBlock(wg, w + 0.16, 0.055, 0.08, maroon, 0, h * 0.5 + 0.04, 0.02, {
      bevel: 0.006,
      seed: seed + 1,
    });
    addBeveledBlock(wg, w + 0.12, 0.036, 0.06, timber, 0, -h * 0.5 - 0.025, 0.015, {
      bevel: 0.004,
      seed: seed + 2,
    });
    parent.add(wg);
    return wg;
  };

  // --- ISLAND: Towering Sheer Faceted Highland Granite Crag with Gorge Cleft ---
  // Main towering sheer granite crag (back-center)
  const mainCrag = loftProfile(
    [
      { y: -1.85, rx: 0.45, rz: 0.42 },
      { y: -1.15, rx: 1.55, rz: 1.45 },
      { y: -0.35, rx: 2.38, rz: 2.15 },
      { y: 0.52, rx: 2.24, rz: 1.88, oz: -0.18 },
      { y: 1.38, rx: 1.98, rz: 1.56, oz: -0.28 },
      { y: 1.88, rx: 1.72, rz: 1.36, oz: -0.34 },
    ],
    10,
    { angleOffset: 0.25 },
  );
  displaceWatertight(mainCrag, {
    radialAmp: 0.32,
    ampY: 0.09,
    seed: 801,
    mask: (_x, y) => (y > 1.76 ? 0.12 : 1),
  });
  addShaded(islandGroup, mainCrag, granite, { jitter: 0.075, aoBottom: 0.24, seed: 802 });

  // Secondary lower rock spur across the cliff cleft (right-front) for the stupa & stair landing
  const spurCrag = loftProfile(
    [
      { y: -1.35, rx: 0.34, rz: 0.34 },
      { y: -0.42, rx: 1.08, rz: 1.02 },
      { y: 0.42, rx: 1.02, rz: 0.96 },
      { y: 0.86, rx: 0.92, rz: 0.88 },
    ],
    8,
    { angleOffset: 0.3 },
  );
  displaceWatertight(spurCrag, {
    radialAmp: 0.18,
    ampY: 0.05,
    seed: 805,
    mask: (_x, y) => (y > 0.78 ? 0.14 : 1),
  });
  addShaded(islandGroup, spurCrag, graniteDark, {
    x: 1.92,
    y: 0,
    z: 0.92,
    jitter: 0.07,
    aoBottom: 0.22,
    seed: 806,
  });

  // Highland moss & lichen shelf caps
  const mainCap = loftProfile(
    [
      { y: 1.82, rx: 1.66, rz: 1.32, oz: -0.34 },
      { y: 1.94, rx: 1.6, rz: 1.26, oz: -0.34 },
    ],
    10,
    { angleOffset: 0.25 },
  );
  addShaded(islandGroup, mainCap, alpineMoss, { jitter: 0.04, seed: 808 });

  const spurCap = loftProfile(
    [
      { y: 0.82, rx: 0.9, rz: 0.86 },
      { y: 0.92, rx: 0.84, rz: 0.8 },
    ],
    8,
    { angleOffset: 0.3 },
  );
  addShaded(islandGroup, spurCap, alpineMoss, { x: 1.92, z: 0.92, jitter: 0.04, seed: 809 });

  // Sheer granite back-wall pinnacle rising slightly behind the monastery
  const backPeak = loftProfile(
    [
      { y: 0.4, rx: 1.45, rz: 0.92 },
      { y: 2.2, rx: 1.12, rz: 0.72 },
      { y: 3.45, rx: 0.62, rz: 0.44 },
      { y: 4.15, rx: 0.14, rz: 0.12 },
    ],
    7,
    { angleOffset: 0.4 },
  );
  displaceWatertight(backPeak, { radialAmp: 0.2, ampY: 0.08, seed: 811 });
  addShaded(islandGroup, backPeak, graniteDark, {
    x: -0.68,
    y: 0,
    z: -1.68,
    jitter: 0.07,
    seed: 812,
  });

  // --- BLUEPRINT: Custom Cliff Monastery Wireframe ---
  addBlueprintBox(blueprintGroup, 2.05, 1.45, 1.32, -0.08, 2.66, -0.32, 0x5c9be0);
  addBlueprintBox(blueprintGroup, 1.18, 1.15, 1.02, -0.08, 3.92, -0.42, 0x5c9be0);
  addBlueprintCone(blueprintGroup, 0.86, 0.72, 4, -0.08, 4.86, -0.42, 0x5c9be0, Math.PI / 4);
  addBlueprintCylinder(blueprintGroup, 0.36, 0.56, 1.32, 8, 1.92, 1.56, 0.92, 0x5c9be0);

  // =========================================================================
  // STAGES 0..3 — CANTILEVERED BUTTRESSES, CLIFF STAIRS, BRIDGE & PODIUM
  // =========================================================================

  // Stage 0: Cantilevered stone buttress ledges anchored into the sheer cliff face
  for (const [bx, by, bz, bw, bh, bd, sd] of [
    [-0.1, 1.42, 0.38, 1.86, 0.98, 0.54, 815],
    [-1.24, 1.12, 0.12, 0.94, 0.96, 0.76, 816],
    [0.86, 1.18, -0.05, 0.62, 0.88, 0.62, 817],
  ]) {
    addBeveledBlock(stageGroups[0], bw, bh, bd, stonePlinth, bx, by, bz, {
      bevel: 0.025,
      seed: sd,
    });
  }
  // Stepped corbel stone struts bracing the forward ledge
  for (const sx of [-0.72, -0.24, 0.24, 0.72]) {
    addBeveledBlock(stageGroups[0], 0.16, 0.64, 0.32, graniteDark, sx, 1.02, 0.56, {
      bevel: 0.015,
      rx: -0.32,
      seed: 820,
    });
  }

  // Stage 1: Zig-zag rock-cut cliff stairs climbing up from the lower crag flank
  addCarvedStairs(stageGroups[1], {
    steps: 6,
    width: 0.44,
    totalHeight: 0.88,
    totalDepth: 0.92,
    color: stonePlinth,
    cheekColor: graniteDark,
    x: 0.62,
    y: 0.98,
    z: 0.98,
    rotY: -0.58,
    seed: 824,
  });
  addCarvedStairs(stageGroups[1], {
    steps: 5,
    width: 0.42,
    totalHeight: 0.72,
    totalDepth: 0.78,
    color: stonePlinth,
    cheekColor: graniteDark,
    x: 1.56,
    y: 0.22,
    z: 1.42,
    rotY: 0.85,
    seed: 826,
  });

  // Stage 2: Arched stone footbridge spanning the cliff cleft to the stupa spur
  addBridgeArch(stageGroups[2], {
    x: 1.16,
    y: 0.86,
    z: 0.64,
    rotY: -0.42,
    span: 1.38,
    width: 0.46,
    archHeight: 0.32,
    style: 'stone',
    deckColor: stonePlinth,
    railColor: chalkIvory,
    accentColor: gold,
    steps: 7,
    seed: 830,
  });

  // Stage 3: Massive battered stone podium terrace atop the upper granite shelf
  addBatteredWing(stageGroups[3], 2.28, 0.36, 1.48, 0.94, stonePlinth, -0.08, 1.82, -0.28, 834);
  addBatteredWing(stageGroups[3], 1.08, 0.34, 0.94, 0.94, stonePlinth, -1.26, 1.52, 0.08, 836);

  // =========================================================================
  // STAGES 4..7 — INWARD-BATTERING CHALK-IVORY WINGS, WINDOWS & PORTAL
  // =========================================================================

  // Stage 4: Main central chalk-ivory inward-battering fortress wing
  addBatteredWing(stageGroups[4], 2.08, 1.36, 1.28, 0.88, chalkIvory, -0.08, 2.16, -0.28, 840);

  // Stage 5: Staggered lower-left chalk-ivory cliff wing clinging to crag ledge
  addBatteredWing(stageGroups[5], 1.02, 1.12, 0.86, 0.88, chalkIvory, -1.26, 1.84, 0.08, 844);
  // Connecting high stone stair gallery between lower wing & main hall
  addBeveledBlock(stageGroups[5], 0.46, 0.72, 0.56, chalkIvory, -0.78, 2.38, -0.08, {
    bevel: 0.016,
    seed: 846,
  });

  // Stage 6: Iconic dark-framed Himalayan windows arrayed across both fortress wings
  for (const wx of [-0.66, -0.08, 0.5]) {
    addDzongWindow(stageGroups[6], wx, 2.86, 0.34, 0.22, 0.28, 0, 850);
  }
  for (const wx of [-0.52, 0.36]) {
    addDzongWindow(stageGroups[6], wx, 2.42, 0.37, 0.18, 0.22, 0, 856);
  }
  addDzongWindow(stageGroups[6], -1.26, 2.46, 0.49, 0.22, 0.24, 0, 860);
  addDzongWindow(stageGroups[6], 0.92, 2.82, -0.28, 0.22, 0.26, Math.PI / 2, 864);

  // Stage 7: Recessed red-timber monastic doorway portal & carved lintel
  addBeveledBlock(stageGroups[7], 0.42, 0.54, 0.16, maroon, -0.08, 2.42, 0.35, {
    bevel: 0.012,
    seed: 868,
  });
  addBeveledBlock(stageGroups[7], 0.28, 0.44, 0.12, timber, -0.08, 2.38, 0.4, {
    bevel: 0.008,
    seed: 869,
  });
  addBeveledBlock(stageGroups[7], 0.56, 0.09, 0.24, vermilion, -0.08, 2.72, 0.39, {
    bevel: 0.01,
    seed: 870,
  });

  // =========================================================================
  // STAGES 8..11 — CANTILEVERED BALCONY, UPPER SANCTUM, MAROON FRIEZE, STUPA
  // =========================================================================

  // Stage 8: Cantilevered dark-timber cliffside balcony projecting over the drop
  for (const bx of [-0.46, -0.08, 0.3]) {
    addBeveledBlock(stageGroups[8], 0.075, 0.085, 0.44, timber, bx, 2.66, 0.52, {
      bevel: 0.008,
      seed: 874,
    });
  }
  addBeveledBlock(stageGroups[8], 0.98, 0.065, 0.38, timber, -0.08, 2.72, 0.56, {
    bevel: 0.008,
    seed: 876,
  });
  // Carved maroon-and-gold timber balcony balustrade
  addBeveledBlock(stageGroups[8], 0.98, 0.22, 0.055, maroon, -0.08, 2.86, 0.72, {
    bevel: 0.006,
    seed: 877,
  });
  for (const sx of [-0.55, 0.39]) {
    addBeveledBlock(stageGroups[8], 0.055, 0.22, 0.36, maroon, sx, 2.86, 0.56, {
      bevel: 0.006,
      seed: 878,
    });
  }

  // Stage 9: Upper central chalk-ivory sanctum tower rising from the main terrace
  addBatteredWing(stageGroups[9], 1.24, 1.06, 0.96, 0.89, chalkIvory, -0.08, 3.5, -0.34, 882);
  for (const wx of [-0.34, 0.18]) {
    addDzongWindow(stageGroups[9], wx, 4.02, 0.12, 0.19, 0.24, 0, 885);
  }

  // Stage 10: Deep maroon (`khemar`) upper parapet frieze bands with golden medallions
  addBeveledBlock(stageGroups[10], 1.94, 0.24, 1.2, maroon, -0.08, 3.44, -0.28, {
    bevel: 0.014,
    seed: 890,
  });
  addBeveledBlock(stageGroups[10], 0.96, 0.2, 0.82, maroon, -1.26, 2.9, 0.08, {
    bevel: 0.012,
    seed: 891,
  });
  addBeveledBlock(stageGroups[10], 1.18, 0.22, 0.92, maroon, -0.08, 4.48, -0.34, {
    bevel: 0.012,
    seed: 892,
  });
  // Gilded brass frieze bosses along the front maroon bands
  const goldMat = matte(gold, 0.34, 0.62);
  for (const gx of [-0.72, -0.3, 0.12, 0.54]) {
    addMesh(
      stageGroups[10],
      new THREE.CylinderGeometry(0.055, 0.055, 0.04, 6),
      goldMat,
      gx,
      3.44,
      0.34,
    ).rotation.x = Math.PI / 2;
  }

  // Stage 11: Hillside whitewashed Tibetan chorten stupa on the outer rock spur
  addStupaBell(stageGroups[11], {
    x: 1.92,
    y: 0.9,
    z: 0.92,
    radius: 0.44,
    height: 1.38,
    plinthColor: 0xe6ddd0,
    domeColor: chalkIvory,
    goldColor: gold,
    accentColor: maroon,
    plinthTiers: 2,
    spireRings: 5,
    seed: 896,
  });

  // =========================================================================
  // STAGES 12..15 — FLARED GILDED MONASTERY ROOFS & VICTORY BANNERS
  // =========================================================================

  // Stage 12: Flared gilded monastery roof over the main lower terrace wings
  addPagodaRoof(stageGroups[12], {
    x: -0.08,
    y: 3.52,
    z: -0.28,
    width: 2.28,
    height: 0.46,
    roofColor: gold,
    woodColor: vermilion,
    trimColor: gold,
    seed: 900,
  });

  // Stage 13: Grand flared gilded roof crowning the upper central sanctum
  addPagodaRoof(stageGroups[13], {
    x: -0.08,
    y: 4.56,
    z: -0.34,
    width: 1.56,
    height: 0.68,
    roofColor: gold,
    woodColor: vermilion,
    trimColor: gold,
    seed: 904,
  });

  // Stage 14: Flared gilded roof over the staggered lower-left cliff wing
  addPagodaRoof(stageGroups[14], {
    x: -1.26,
    y: 2.96,
    z: 0.08,
    width: 1.24,
    height: 0.48,
    roofColor: gold,
    woodColor: vermilion,
    trimColor: gold,
    seed: 908,
  });

  // Stage 15: Golden ridge victory banners (`gyaltsen`) & sacred dharma wheel crest
  // Central roof-peak gilded `sertog` spire & dharma wheel halo
  addMesh(
    stageGroups[15],
    new THREE.CylinderGeometry(0.032, 0.068, 0.46, 8),
    goldMat,
    -0.08,
    5.42,
    -0.34,
  );
  addMesh(stageGroups[15], new THREE.TorusGeometry(0.14, 0.022, 5, 8), goldMat, -0.08, 5.52, -0.18);
  // Pair of cylindrical gilded victory banners on outer wing corners
  for (const [vx, vy, vz] of [
    [-0.95, 3.92, 0.34],
    [0.82, 3.92, 0.34],
    [-1.26, 3.58, 0.08],
  ]) {
    addShaded(stageGroups[15], new THREE.CylinderGeometry(0.065, 0.052, 0.28, 6), gold, {
      x: vx,
      y: vy,
      z: vz,
      roughness: 0.34,
      metalness: 0.62,
      seed: 912,
    });
    addMesh(stageGroups[15], new THREE.OctahedronGeometry(0.055, 0), goldMat, vx, vy + 0.18, vz);
  }

  // =========================================================================
  // EMBELLISHMENT [0] — LANDSCAPE: CLIFF PINES, CAIRNS & MOUNTAIN WATERFALL
  // =========================================================================
  addSculptedPine(embellishmentGroups[0], -1.85, 1.32, 0.65, 0.68, 0x295f44, 920);
  addSculptedPine(embellishmentGroups[0], 1.48, 0.88, 1.54, 0.56, 0x24553d, 924);
  addSculptedPine(embellishmentGroups[0], -1.62, 1.72, -1.02, 0.72, 0x2d684b, 928);

  // Stacked Himalayan mani cairn stones near the stupa
  for (let c = 0; c < 4; c++) {
    const r = 0.14 - c * 0.024;
    const st = addShaded(
      embellishmentGroups[0],
      new THREE.DodecahedronGeometry(r, 0),
      c % 2 === 0 ? 0xa39a8e : 0x7b756d,
      { x: 2.38, y: 0.94 + c * 0.095, z: 0.52, seed: 932 + c },
    );
    st.scale.y = 0.55;
  }

  // Vertical mountain waterfall thread cascading down the cliff cleft
  const waterfallMat = new THREE.MeshBasicMaterial({
    color: 0xc2effa,
    transparent: true,
    opacity: 0.74,
    depthWrite: false,
  });
  const waterfallStream = addMesh(
    embellishmentGroups[0],
    new THREE.BoxGeometry(0.18, 2.35, 0.06),
    waterfallMat,
    0.96,
    0.36,
    0.18,
    false,
    false,
  );
  // Waterfall mist foam cloud at the base of the gorge
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0xebf8ff,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const waterfallMist = addMesh(
    embellishmentGroups[0],
    new THREE.IcosahedronGeometry(0.28, 0),
    mistMat,
    0.98,
    -0.78,
    0.26,
    false,
    false,
  );

  // =========================================================================
  // EMBELLISHMENT [1] — ATMOSPHERIC LIGHT: BUTTER-LAMP GLOW & ALPINE SUNBEAMS
  // =========================================================================
  const lampMat = emissiveGlow(0xffc95c, 1.35);
  for (const [lxPos, lyPos, lzPos] of [
    [-0.66, 2.86, 0.37],
    [-0.08, 2.86, 0.37],
    [0.5, 2.86, 0.37],
    [-0.52, 2.42, 0.4],
    [0.36, 2.42, 0.4],
    [-1.26, 2.46, 0.52],
    [-0.34, 4.02, 0.15],
    [0.18, 4.02, 0.15],
  ]) {
    addMesh(
      embellishmentGroups[1],
      new THREE.BoxGeometry(0.16, 0.18, 0.025),
      lampMat,
      lxPos,
      lyPos,
      lzPos,
      false,
      false,
    );
  }
  // Crisp high-altitude sunbeams slanting across the gilded monastery roofs
  const sunBeam1 = createVolumetricBeam({
    topRadius: 0.28,
    bottomRadius: 1.25,
    height: 3.1,
    radialSegs: 12,
    color: 0xfff0c2,
    opacity: 0.17,
  });
  const sb1 = addMesh(
    embellishmentGroups[1],
    sunBeam1.geometry,
    sunBeam1.material,
    0.25,
    4.15,
    0.1,
    false,
    false,
  );
  sb1.rotation.z = -0.24;

  // =========================================================================
  // EMBELLISHMENT [2] — LIVING MOTION: 5-COLOR PRAYER FLAG STRINGS
  // =========================================================================
  const tibetanColors = [0x2e6fd6, 0xf7f5ee, 0xd94336, 0x2e9958, 0xf2be36];
  const flags1 = addBannerString(embellishmentGroups[2], {
    from: [0.82, 3.62, 0.3],
    to: [1.92, 2.18, 0.92],
    sag: 0.28,
    count: 9,
    colors: tibetanColors,
    style: 'square',
    size: 0.16,
    seed: 942,
  });
  const flags2 = addBannerString(embellishmentGroups[2], {
    from: [-1.26, 3.45, 0.08],
    to: [0.78, 3.82, 0.34],
    sag: 0.22,
    count: 10,
    colors: tibetanColors,
    style: 'square',
    size: 0.15,
    seed: 948,
  });
  const allFlags = [...flags1, ...flags2];

  // =========================================================================
  // EMBELLISHMENT [3] — RADIANT CROWN: VALLEY CLOUDS, SOARING EAGLES & SNOW
  // =========================================================================
  const valleyCloud1 = addSculptedCloud(
    embellishmentGroups[3],
    -2.35,
    0.45,
    1.45,
    0.92,
    0xfaf7f2,
    955,
  );
  const valleyCloud2 = addSculptedCloud(
    embellishmentGroups[3],
    2.25,
    0.18,
    -1.25,
    0.85,
    0xf8f3eb,
    960,
  );
  const valleyCloud3 = addSculptedCloud(
    embellishmentGroups[3],
    0.35,
    -0.22,
    2.15,
    0.78,
    0xfaf7f2,
    965,
  );
  const eaglesOrbit = addCirclingBirds(embellishmentGroups[3], {
    x: 0,
    y: 4.95,
    z: -0.2,
    count: 4,
    orbitRadius: 2.35,
    color: 0x4b3b30,
    wingSpan: 0.38,
    seed: 970,
  });
  const snowDust = addDriftingParticles(embellishmentGroups[3], {
    count: 16,
    kind: 'snowflake',
    colors: [0xf4f9ff, 0xfff5dc],
    spread: 3.1,
    minY: 1.2,
    maxY: 5.4,
    size: 0.052,
    seed: 975,
  });

  return {
    ...scaffold,
    animate: (t, structuralStage, embellishmentTier) => {
      // Mountain prayer flags snapping & rippling in alpine wind
      allFlags.forEach((flag) => {
        const phase = (flag.userData.phase as number | undefined) ?? 0;
        flag.rotation.x = Math.sin(t * 4.4 + phase) * 0.28 + 0.14;
        flag.rotation.z = Math.cos(t * 3.1 + phase) * 0.12;
      });

      // Shimmering waterfall cascade & base mist pulse
      waterfallMat.opacity = 0.66 + Math.sin(t * 5.0) * 0.12;
      waterfallStream.scale.x = 0.92 + Math.sin(t * 6.2) * 0.08;
      waterfallMist.scale.setScalar(0.9 + Math.sin(t * 2.8) * 0.14);

      // Sea of sunlit valley clouds slowly drifting beneath the cliff
      valleyCloud1.position.x = -2.35 + Math.sin(t * 0.32) * 0.22;
      valleyCloud2.position.x = 2.25 + Math.cos(t * 0.28) * 0.22;
      valleyCloud3.position.x = 0.35 + Math.sin(t * 0.35 + 1.2) * 0.2;

      // Soaring Himalayan eagles
      eaglesOrbit.rotation.y = t * 0.34;
      eaglesOrbit.position.y = 4.95 + Math.sin(t * 0.95) * 0.14;
      eaglesOrbit.children.forEach((bird) => {
        const lw = bird.userData.leftWing as THREE.Object3D | undefined;
        const rw = bird.userData.rightWing as THREE.Object3D | undefined;
        const phase = (bird.userData.phase as number | undefined) ?? 0;
        if (lw && rw) {
          const glide = Math.sin(t * 2.6 + phase) * 0.16 + 0.08;
          lw.rotation.z = -glide;
          rw.rotation.z = glide;
        }
      });

      // Snow-dust motes drifting gently down
      snowDust.particles.forEach((pt) => {
        const fallSpan = 4.2;
        const y = 5.4 - ((5.4 - pt.baseY + t * pt.speed * 0.32) % fallSpan);
        pt.mesh.position.set(
          pt.baseX + Math.sin(t * 0.9 + pt.phase) * 0.16,
          y,
          pt.baseZ + Math.cos(t * 0.8 + pt.phase) * 0.16,
        );
        pt.mesh.rotation.y = t * pt.spinSpeed;
      });

      const isLit = structuralStage >= 8 || embellishmentTier >= 2;
      const tierBoost = embellishmentTier >= 2 ? 0.32 : 0;
      hearthLight.intensity = isLit ? 1.05 + tierBoost + Math.sin(t * 2.0) * 0.14 : 0;
    },
  };
}
