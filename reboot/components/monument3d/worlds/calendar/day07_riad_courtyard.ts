import * as THREE from 'three';
import {
  addArchRow,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addCrescentMoon,
  addDriftingParticles,
  addGlowingLantern,
  addMesh,
  addMinaret,
  addOliveTree,
  addRibbedDome,
  addSculptedCloud,
  addShaded,
  addWaterPool,
  addWindow,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * Day 07 — Saffron Riad Courtyard
 * Moroccan / Andalusian Horseshoe-Arch Palace: sun-baked terrace island, sunken octagonal
 * turquoise zellige pool, tiled cross-walkways, four-sided horseshoe colonnades, carved stucco
 * portal, cedar lattice gallery, stepped merlons, emerald eaves, ribbed salon dome & minaret.
 */
export function buildDay07RiadCourtyard(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xf9ecda,
      goldenBg: 0xf7cfa6,
      twilightBg: 0x221b38,
      darkBg: 0x141024,
      sunColor: 0xfff0d4,
      hemiSky: 0xffe8c9,
      hemiGround: 0x9c5c3d,
    },
    {
      color: 0xffbe5c,
      intensity: 0,
      distance: 8.5,
      decay: 1.5,
      x: 0,
      y: 1.85,
      z: 0,
    },
  );

  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  // Moroccan ochre, zellige & glazed emerald palette
  const sandTop = 0xe2c398;
  const sandRim = 0xc38259;
  const rockDeep = 0x8e563a;
  const roseOchre = 0xdf8d60;
  const terracotta = 0xc96b48;
  const stuccoIvory = 0xf4e8d3;
  const zelligeTeal = 0x269aa8;
  const zelligeCobalt = 0x255691;
  const emeraldGlaze = 0x1e7e5c;
  const cedarDark = 0x5c3923;
  const cedarWarm = 0x845435;
  const brass = 0xdba53e;

  // --- ISLAND: Sun-Baked Moroccan Terrace Island ---
  buildSculptedIsland(islandGroup, {
    topColor: sandTop,
    rimColor: sandRim,
    rockColor: rockDeep,
    deepRockColor: 0x6f412b,
    radius: 3.45,
    depth: 1.72,
    sides: 11,
    cragginess: 0.2,
    seed: 701,
  });

  // --- BLUEPRINT: Courtyard Cloister, Salon Dome & Corner Minaret ---
  addBlueprintBox(blueprintGroup, 4.2, 2.0, 4.2, 0, 1.24, 0, 0xd9923b);
  addBlueprintCylinder(blueprintGroup, 0.85, 0.85, 0.25, 8, 0, 0.32, 0, 0x2899a8);
  addBlueprintCone(blueprintGroup, 0.72, 0.92, 8, 0, 3.05, -1.65, 0xd9923b);
  addBlueprintBox(blueprintGroup, 0.72, 3.45, 0.72, 1.72, 1.98, -1.72, 0xd9923b);

  // =========================================================================
  // STAGES 0..3 — TERRACE PLINTH, OCTAGONAL POOL, WALKWAYS & DADO WALLS
  // =========================================================================

  // Stage 0: Raised sun-baked stone courtyard terrace plinth & entry step
  addBeveledBlock(stageGroups[0], 4.46, 0.18, 4.46, 0xdcc5a4, 0, 0.18, 0, {
    bevel: 0.024,
    seed: 704,
  });
  addBeveledBlock(stageGroups[0], 4.2, 0.06, 4.2, stuccoIvory, 0, 0.28, 0, {
    bevel: 0.012,
    seed: 705,
  });
  addBeveledBlock(stageGroups[0], 1.15, 0.11, 0.36, 0xdcc5a4, 0, 0.16, 2.34, {
    bevel: 0.014,
    seed: 706,
  });

  // Stage 1: Sunken octagonal turquoise zellige courtyard pool & central marble fountain tier
  addWaterPool(stageGroups[1], {
    x: 0,
    y: 0.3,
    z: 0,
    width: 1.52,
    depth: 1.52,
    shape: 'octagonal',
    waterColor: zelligeTeal,
    copingColor: stuccoIvory,
    basinColor: 0x195c6b,
    copingHeight: 0.14,
    seed: 710,
  });
  // Sculpted central alabaster lotus fountain basin
  const fountainPedestal = loftProfile(
    [
      { y: 0, rx: 0.14, rz: 0.14 },
      { y: 0.18, rx: 0.08, rz: 0.08 },
      { y: 0.28, rx: 0.24, rz: 0.24 },
      { y: 0.35, rx: 0.22, rz: 0.22 },
      { y: 0.48, rx: 0.06, rz: 0.06 },
    ],
    8,
  );
  addShaded(stageGroups[1], fountainPedestal, stuccoIvory, { y: 0.34, seed: 712 });

  // Stage 2: Tiled geometric cross-walkways & zellige inlay bands radiating from the pool
  for (const [wx, wz, ww, wd, sd] of [
    [0, 1.32, 0.56, 1.24, 715],
    [0, -1.32, 0.56, 1.24, 716],
    [1.32, 0, 1.24, 0.56, 717],
    [-1.32, 0, 1.24, 0.56, 718],
  ]) {
    addBeveledBlock(stageGroups[2], ww, 0.04, wd, 0xe8d9bf, wx, 0.32, wz, {
      bevel: 0.006,
      seed: sd,
    });
    // Cobalt-and-teal mosaic centerline strip
    addBeveledBlock(
      stageGroups[2],
      ww > wd ? ww * 0.85 : 0.14,
      0.046,
      wd > ww ? wd * 0.85 : 0.14,
      zelligeCobalt,
      wx,
      0.326,
      wz,
      { bevel: 0.004, seed: sd + 10 },
    );
  }
  // Four recessed ochre garden beds in courtyard quadrants
  for (const [qx, qz] of [
    [-1.08, -1.08],
    [1.08, -1.08],
    [-1.08, 1.08],
    [1.08, 1.08],
  ]) {
    addBeveledBlock(stageGroups[2], 0.64, 0.055, 0.64, 0xa86f49, qx, 0.325, qz, {
      bevel: 0.008,
      seed: 725,
    });
  }

  // Stage 3: Rose-ochre perimeter base dado & four sturdy cloister corner piers
  for (const [cx, cz] of [
    [-1.98, -1.98],
    [1.98, -1.98],
    [-1.98, 1.98],
    [1.98, 1.98],
  ]) {
    addBeveledBlock(stageGroups[3], 0.32, 1.36, 0.32, terracotta, cx, 0.98, cz, {
      bevel: 0.018,
      seed: 730,
    });
  }
  // Inner courtyard corner colonnade piers
  for (const [cx, cz] of [
    [-1.48, -1.48],
    [1.48, -1.48],
    [-1.48, 1.48],
    [1.48, 1.48],
  ]) {
    addBeveledBlock(stageGroups[3], 0.22, 1.24, 0.22, stuccoIvory, cx, 0.92, cz, {
      bevel: 0.014,
      seed: 734,
    });
  }

  // =========================================================================
  // STAGES 4..7 — HORSESHOE ARCH COLONNADES, CARVED PORTAL & ENCLOSURE WALLS
  // =========================================================================

  // Stage 4: North & South ground-floor horseshoe-arch courtyard colonnades
  addArchRow(stageGroups[4], {
    x: 0,
    y: 0.31,
    z: -1.48,
    count: 3,
    bayWidth: 0.92,
    height: 1.24,
    depth: 0.18,
    archWidth: 0.66,
    archHeight: 0.96,
    style: 'horseshoe',
    color: stuccoIvory,
    trimColor: roseOchre,
    pierColor: 0xe6d4bc,
    seed: 740,
  });
  addArchRow(stageGroups[4], {
    x: 0,
    y: 0.31,
    z: 1.48,
    count: 3,
    bayWidth: 0.92,
    height: 1.24,
    depth: 0.18,
    archWidth: 0.66,
    archHeight: 0.96,
    style: 'horseshoe',
    color: stuccoIvory,
    trimColor: roseOchre,
    pierColor: 0xe6d4bc,
    seed: 745,
  });

  // Stage 5: West & East ground-floor horseshoe-arch courtyard colonnades
  addArchRow(stageGroups[5], {
    x: -1.48,
    y: 0.31,
    z: 0,
    rotY: Math.PI / 2,
    count: 3,
    bayWidth: 0.92,
    height: 1.24,
    depth: 0.18,
    archWidth: 0.66,
    archHeight: 0.96,
    style: 'horseshoe',
    color: stuccoIvory,
    trimColor: roseOchre,
    pierColor: 0xe6d4bc,
    seed: 750,
  });
  addArchRow(stageGroups[5], {
    x: 1.48,
    y: 0.31,
    z: 0,
    rotY: Math.PI / 2,
    count: 3,
    bayWidth: 0.92,
    height: 1.24,
    depth: 0.18,
    archWidth: 0.66,
    archHeight: 0.96,
    style: 'horseshoe',
    color: stuccoIvory,
    trimColor: roseOchre,
    pierColor: 0xe6d4bc,
    seed: 755,
  });

  // Stage 6: Carved stucco South entry portal & studded cedar double doors
  addBeveledBlock(stageGroups[6], 1.18, 1.56, 0.24, stuccoIvory, 0, 1.09, 2.04, {
    bevel: 0.02,
    seed: 760,
  });
  addBeveledBlock(stageGroups[6], 0.94, 0.22, 0.28, zelligeTeal, 0, 1.66, 2.05, {
    bevel: 0.012,
    seed: 761,
  });
  addBeveledBlock(stageGroups[6], 0.68, 1.06, 0.18, cedarDark, 0, 0.86, 2.08, {
    bevel: 0.012,
    seed: 762,
  });
  // Brass knockers on cedar doors
  const brassMat = matte(brass, 0.38, 0.56);
  for (const dx of [-0.14, 0.14]) {
    addMesh(stageGroups[6], new THREE.TorusGeometry(0.042, 0.012, 4, 8), brassMat, dx, 0.88, 2.18);
  }

  // Stage 7: Outer rose-ochre perimeter riad walls enclosing the cloister walkways
  // North, West, East full walls + South left/right wings flanking the portal
  addBeveledBlock(stageGroups[7], 3.84, 1.42, 0.2, roseOchre, 0, 1.02, -1.98, {
    bevel: 0.018,
    seed: 766,
  });
  addBeveledBlock(stageGroups[7], 0.2, 1.42, 3.84, roseOchre, -1.98, 1.02, 0, {
    bevel: 0.018,
    seed: 767,
  });
  addBeveledBlock(stageGroups[7], 0.2, 1.42, 3.84, roseOchre, 1.98, 1.02, 0, {
    bevel: 0.018,
    seed: 768,
  });
  for (const sx of [-1.28, 1.28]) {
    addBeveledBlock(stageGroups[7], 1.32, 1.42, 0.2, roseOchre, sx, 1.02, 1.98, {
      bevel: 0.018,
      seed: 770,
    });
  }

  // =========================================================================
  // STAGES 8..11 — UPPER CEDAR LATTICE GALLERY, SALON & CORNER MINARET
  // =========================================================================

  // Stage 8: Second-story floor slabs & carved stucco courtyard cornice band
  for (const [fx, fz, fw, fd, sd] of [
    [0, -1.73, 4.18, 0.68, 774],
    [0, 1.73, 4.18, 0.68, 775],
    [-1.73, 0, 0.68, 2.84, 776],
    [1.73, 0, 0.68, 2.84, 777],
  ]) {
    addBeveledBlock(stageGroups[8], fw, 0.14, fd, stuccoIvory, fx, 1.62, fz, {
      bevel: 0.014,
      seed: sd,
    });
  }

  // Stage 9: Second-story cedar lattice gallery balustrades, posts & upper perimeter walls
  for (const [wx, wz, ww, wd, sd] of [
    [0, -1.98, 4.06, 0.2, 780],
    [-1.98, 0, 0.2, 4.06, 781],
    [1.98, 0, 0.2, 4.06, 782],
    [0, 1.98, 4.06, 0.2, 783],
  ]) {
    addBeveledBlock(stageGroups[9], ww, 0.88, wd, roseOchre, wx, 2.12, wz, {
      bevel: 0.016,
      seed: sd,
    });
  }
  // Carved cedar mashrabiya lattice railings along the 4 inner upper balconies
  for (let side = 0; side < 4; side++) {
    const railG = new THREE.Group();
    railG.rotation.y = (side * Math.PI) / 2;
    addBeveledBlock(railG, 2.86, 0.06, 0.08, cedarDark, 0, 2.02, -1.48, {
      bevel: 0.008,
      seed: 786 + side,
    });
    addBeveledBlock(railG, 2.82, 0.24, 0.045, cedarWarm, 0, 1.84, -1.48, {
      bevel: 0.006,
      seed: 790 + side,
    });
    for (let p = -2; p <= 2; p++) {
      addBeveledBlock(railG, 0.075, 0.84, 0.075, cedarDark, p * 0.68, 2.1, -1.48, {
        bevel: 0.008,
        seed: 795 + p,
      });
    }
    stageGroups[9].add(railG);
  }

  // Stage 10: Elevated North grand salon pavilion with horseshoe clerestory arcade
  addBeveledBlock(stageGroups[10], 1.72, 0.78, 1.04, terracotta, 0, 2.9, -1.58, {
    bevel: 0.02,
    seed: 802,
  });
  addArchRow(stageGroups[10], {
    x: 0,
    y: 2.52,
    z: -1.04,
    count: 3,
    bayWidth: 0.54,
    height: 0.74,
    depth: 0.14,
    archWidth: 0.36,
    archHeight: 0.56,
    style: 'horseshoe',
    color: stuccoIvory,
    trimColor: zelligeTeal,
    pierColor: roseOchre,
    seed: 805,
  });

  // Stage 11: Slender Moroccan square-plan corner minaret rising at the northeast corner
  addBeveledBlock(stageGroups[11], 0.78, 2.68, 0.78, roseOchre, 1.72, 2.62, -1.72, {
    bevel: 0.022,
    seed: 810,
  });
  // Recessed stucco blind-arch decorative panels on minaret shaft faces
  for (let side = 0; side < 4; side++) {
    const faceG = new THREE.Group();
    faceG.position.set(1.72, 3.05, -1.72);
    faceG.rotation.y = (side * Math.PI) / 2;
    addBeveledBlock(faceG, 0.44, 0.82, 0.04, stuccoIvory, 0, 0, 0.39, {
      bevel: 0.006,
      seed: 814 + side,
    });
    addBeveledBlock(faceG, 0.56, 0.14, 0.05, zelligeTeal, 0, 0.62, 0.395, {
      bevel: 0.006,
      seed: 818 + side,
    });
    stageGroups[11].add(faceG);
  }
  // Slender octagonal minaret upper lantern accent (via archKit addMinaret nested gracefully)
  addMinaret(stageGroups[11], {
    x: 1.72,
    y: 3.92,
    z: -1.72,
    radius: 0.24,
    height: 1.08,
    sides: 8,
    shaftColor: stuccoIvory,
    trimColor: terracotta,
    capColor: emeraldGlaze,
    goldColor: brass,
    balconies: 1,
    seed: 822,
  });

  // =========================================================================
  // STAGES 12..15 — EMERALD EAVES, STEPPED MERLONS, RIBBED DOME & JAMUR
  // =========================================================================

  // Stage 12: Glazed emerald-green tiled courtyard overhanging pent-roof eaves
  for (let side = 0; side < 4; side++) {
    const eaveG = new THREE.Group();
    eaveG.rotation.y = (side * Math.PI) / 2;
    addBeveledBlock(eaveG, 3.36, 0.09, 0.58, emeraldGlaze, 0, 2.6, -1.44, {
      bevel: 0.014,
      rx: 0.34,
      roughness: 0.46,
      metalness: 0.16,
      seed: 826 + side,
    });
    // Cedar under-eave corbel rafters
    for (let r = -3; r <= 3; r++) {
      addBeveledBlock(eaveG, 0.045, 0.045, 0.46, cedarDark, r * 0.46, 2.52, -1.42, {
        bevel: 0.005,
        seed: 830 + r,
      });
    }
    stageGroups[12].add(eaveG);
  }

  // Stage 13: Stepped Moroccan rooftop merlons crowning all four perimeter walls
  for (let side = 0; side < 4; side++) {
    const merlonG = new THREE.Group();
    merlonG.rotation.y = (side * Math.PI) / 2;
    for (let m = -4; m <= 4; m++) {
      const mx = m * 0.44;
      // Stepped saw-tooth merlon silhouette (wide base + narrow top cap)
      addBeveledBlock(merlonG, 0.24, 0.14, 0.18, stuccoIvory, mx, 2.63, 1.98, {
        bevel: 0.008,
        seed: 840 + m,
      });
      addBeveledBlock(merlonG, 0.12, 0.1, 0.16, stuccoIvory, mx, 2.74, 1.98, {
        bevel: 0.006,
        seed: 850 + m,
      });
    }
    stageGroups[13].add(merlonG);
  }

  // Stage 14: Ribbed emerald-and-ivory salon dome crowning the elevated North pavilion
  addRibbedDome(stageGroups[14], {
    x: 0,
    y: 3.28,
    z: -1.58,
    radius: 0.66,
    height: 0.82,
    drumHeight: 0.24,
    style: 'pointed',
    domeColor: emeraldGlaze,
    ribColor: stuccoIvory,
    drumColor: stuccoIvory,
    ribs: 8,
    segs: 10,
    finial: 'orb',
    finialColor: brass,
    roughness: 0.52,
    metalness: 0.18,
    seed: 860,
  });

  // Stage 15: Authentic Moroccan 3-sphere brass `jamur` finial on minaret & corner domelets
  const jamurBaseY = 5.14;
  addMesh(
    stageGroups[15],
    new THREE.CylinderGeometry(0.018, 0.022, 0.64, 5),
    brassMat,
    1.72,
    jamurBaseY + 0.3,
    -1.72,
  );
  for (const [dy, rad] of [
    [0.14, 0.115],
    [0.34, 0.088],
    [0.51, 0.062],
  ]) {
    addShaded(stageGroups[15], new THREE.IcosahedronGeometry(rad, 1), brass, {
      x: 1.72,
      y: jamurBaseY + dy,
      z: -1.72,
      roughness: 0.32,
      metalness: 0.64,
      seed: 868,
    });
  }
  // Corner rooftop finial orbs on the other 3 palace corners
  for (const [fx, fz] of [
    [-1.98, -1.98],
    [-1.98, 1.98],
    [1.98, 1.98],
  ]) {
    addShaded(stageGroups[15], new THREE.OctahedronGeometry(0.11, 0), brass, {
      x: fx,
      y: 2.86,
      z: fz,
      roughness: 0.36,
      metalness: 0.58,
      seed: 874,
    });
  }

  // =========================================================================
  // EMBELLISHMENT [0] — LANDSCAPE: POTTED CITRUS/OLIVE TREES & CUSHIONS
  // =========================================================================
  const treeCoords: [number, number, number][] = [
    [-1.08, -1.08, 880],
    [1.08, -1.08, 884],
    [-1.08, 1.08, 888],
    [1.08, 1.08, 892],
  ];
  for (const [tx, tz, sd] of treeCoords) {
    // Glazed cobalt-and-terracotta planter pot
    const potGeo = loftProfile(
      [
        { y: 0, rx: 0.14, rz: 0.14 },
        { y: 0.22, rx: 0.2, rz: 0.2 },
        { y: 0.26, rx: 0.22, rz: 0.22 },
      ],
      8,
    );
    addShaded(embellishmentGroups[0], potGeo, terracotta, { x: tx, y: 0.34, z: tz, seed: sd });
    addOliveTree(embellishmentGroups[0], tx, 0.52, tz, {
      scale: 0.52,
      rotY: sd * 0.6,
      leafColor: 0x3b7a4c,
      silverColor: 0x5c9665,
      seed: sd + 2,
    });
    // Golden Moroccan Seville oranges glowing in the foliage
    for (let f = 0; f < 3; f++) {
      const a = (f / 3) * Math.PI * 2 + sd;
      addShaded(embellishmentGroups[0], new THREE.IcosahedronGeometry(0.044, 0), 0xf29f29, {
        x: tx + Math.cos(a) * 0.18,
        y: 1.04 + (f % 2) * 0.08,
        z: tz + Math.sin(a) * 0.18,
        seed: sd + 10 + f,
      });
    }
  }
  // Woven Moroccan floor cushions & hammered brass tea tray beside the pool
  for (const [cx, cz, col, ry] of [
    [-0.94, 0.18, 0xc8433b, 0.25],
    [-0.92, -0.22, 0xe3a235, -0.3],
    [0.94, 0.12, 0x2a699e, 0.15],
  ]) {
    const cush = addShaded(
      embellishmentGroups[0],
      new THREE.CylinderGeometry(0.16, 0.18, 0.09, 8),
      col,
      {
        x: cx,
        y: 0.38,
        z: cz,
        ry,
        seed: 902,
      },
    );
    cush.scale.set(1.0, 0.85, 1.15);
  }
  addShaded(embellishmentGroups[0], new THREE.CylinderGeometry(0.16, 0.14, 0.04, 8), brass, {
    x: 0.94,
    y: 0.37,
    z: -0.22,
    roughness: 0.36,
    metalness: 0.58,
    seed: 906,
  });

  // =========================================================================
  // EMBELLISHMENT [1] — ATMOSPHERIC LIGHT: HANGING BRASS LANTERNS & GLOW
  // =========================================================================
  const lanterns: THREE.Group[] = [];
  const lanternCoords: [number, number, number, number][] = [
    [0, 1.44, -1.46, 910],
    [0, 1.44, 1.46, 912],
    [-1.46, 1.44, 0, 914],
    [1.46, 1.44, 0, 916],
  ];
  for (const [lxPos, lyPos, lzPos, sd] of lanternCoords) {
    const l = addGlowingLantern(embellishmentGroups[1], {
      x: lxPos,
      y: lyPos,
      z: lzPos,
      scale: 0.78,
      style: 'brass',
      color: 0xffc860,
      frameColor: brass,
      cordLength: 0.16,
      seed: sd,
    });
    lanterns.push(l);
  }
  // Glowing salon clerestory windows
  for (const wx of [-0.52, 0, 0.52]) {
    addWindow(embellishmentGroups[1], {
      x: wx,
      y: 2.86,
      z: -1.03,
      w: 0.22,
      h: 0.32,
      glowColor: 0xffce6b,
      frameColor: cedarDark,
      mullions: false,
    });
  }
  // Soft golden courtyard lantern uplight beam
  const courtBeam = createVolumetricBeam({
    topRadius: 0.32,
    bottomRadius: 1.38,
    height: 2.35,
    radialSegs: 12,
    color: 0xffca6b,
    opacity: 0.16,
  });
  addMesh(embellishmentGroups[1], courtBeam.geometry, courtBeam.material, 0, 1.85, 0, false, false);

  // =========================================================================
  // EMBELLISHMENT [2] — LIVING MOTION: SHIMMERING FOUNTAIN RIPPLES & JETS
  // =========================================================================
  const rippleMat1 = new THREE.MeshBasicMaterial({
    color: 0xdffbff,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const rippleMat2 = new THREE.MeshBasicMaterial({
    color: 0xc2f2fa,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const ripple1 = addMesh(
    embellishmentGroups[2],
    new THREE.RingGeometry(0.24, 0.31, 8),
    rippleMat1,
    0,
    0.42,
    0,
    false,
    false,
  );
  ripple1.rotation.x = -Math.PI / 2;
  const ripple2 = addMesh(
    embellishmentGroups[2],
    new THREE.RingGeometry(0.42, 0.48, 8),
    rippleMat2,
    0,
    0.422,
    0,
    false,
    false,
  );
  ripple2.rotation.x = -Math.PI / 2;

  // Animated sparkling central fountain water plume droplets
  const droplets: THREE.Mesh[] = [];
  const dropMat = emissiveGlow(0x9ceeff, 0.85, 0.2);
  for (let i = 0; i < 6; i++) {
    const d = addMesh(
      embellishmentGroups[2],
      new THREE.OctahedronGeometry(0.036, 0),
      dropMat,
      0,
      0.86,
      0,
      false,
      false,
    );
    droplets.push(d);
  }

  // =========================================================================
  // EMBELLISHMENT [3] — RADIANT CROWN: CRESCENT MOON & WARM GOLDEN MOTES
  // =========================================================================
  const moon = addCrescentMoon(embellishmentGroups[3], {
    x: -1.65,
    y: 4.95,
    z: -1.55,
    rotY: 0.42,
    radius: 0.56,
    color: 0xffe494,
    starColor: 0xfff4c2,
    includeStars: true,
    seed: 930,
  });
  const warmMotes = addDriftingParticles(embellishmentGroups[3], {
    count: 16,
    kind: 'mote',
    colors: [0xffd26b, 0xffb24c, 0xffe8a3],
    spread: 3.1,
    minY: 1.0,
    maxY: 4.8,
    size: 0.056,
    seed: 935,
  });
  const duskCloud = addSculptedCloud(
    embellishmentGroups[3],
    2.45,
    4.65,
    -1.95,
    0.62,
    0xf7e1c8,
    940,
  );

  return {
    ...scaffold,
    animate: (t, structuralStage, embellishmentTier) => {
      // Gently swaying pierced-brass hanging lanterns
      lanterns.forEach((l, idx) => {
        l.rotation.z = Math.sin(t * 1.65 + idx * 1.2) * 0.075;
        l.rotation.x = Math.cos(t * 1.35 + idx * 0.9) * 0.05;
      });

      // Concentric expanding turquoise courtyard fountain ripples
      const p1 = (t * 0.58) % 1;
      const p2 = (t * 0.58 + 0.5) % 1;
      ripple1.scale.setScalar(0.65 + p1 * 1.25);
      rippleMat1.opacity = (1 - p1) * 0.55;
      ripple2.scale.setScalar(0.55 + p2 * 1.05);
      rippleMat2.opacity = (1 - p2) * 0.45;

      // Fountain water arc droplets
      droplets.forEach((d, idx) => {
        const a = (idx / droplets.length) * Math.PI * 2 + t * 0.8;
        const u = (t * 1.45 + idx * 0.16) % 1;
        const r = 0.04 + u * 0.22;
        const y = 0.82 + 4 * 0.24 * u * (1 - u) - u * 0.28;
        d.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      });

      // Floating crescent moon & drifting golden motes
      moon.position.y = 4.95 + Math.sin(t * 1.1) * 0.1;
      moon.rotation.y = 0.42 + Math.sin(t * 0.5) * 0.12;
      duskCloud.position.x = 2.45 + Math.sin(t * 0.3) * 0.16;

      warmMotes.particles.forEach((pt) => {
        pt.mesh.position.y = pt.baseY + Math.sin(t * pt.speed + pt.phase) * 0.18;
        pt.mesh.rotation.y = t * pt.spinSpeed;
      });

      const isLit = structuralStage >= 8 || embellishmentTier >= 2;
      const tierBoost = embellishmentTier >= 2 ? 0.32 : 0;
      hearthLight.intensity = isLit ? 1.06 + tierBoost + Math.sin(t * 2.1) * 0.14 : 0;
    },
  };
}
