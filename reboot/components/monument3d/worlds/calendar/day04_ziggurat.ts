import * as THREE from 'three';
import {
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addCarvedStairs,
  addCirclingBirds,
  addDriftingParticles,
  addGoldenMotes,
  addMesh,
  addPalmTree,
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
 * Day 04 — SAFFRON SUN ZIGGURAT
 * Mesoamerican Four-Stair Step Pyramid rising from an emerald jungle clearing
 * through 8 chamfered battered ochre-limestone tiers, four steep axial
 * staircases with feathered-serpent balustrade ramps, triple-portal summit
 * temple, stepped Maya roof-comb crest, and jade-and-gold solar disc.
 */
export function buildDay04Ziggurat(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xf0ead6,
      goldenBg: 0xf7d8a8,
      twilightBg: 0x20263b,
      darkBg: 0x131726,
      sunColor: 0xfff0cc,
      hemiSky: 0xfff5dc,
      hemiGround: 0x5c734b,
    },
    {
      color: 0xffb342,
      intensity: 0,
      distance: 7.8,
      decay: 1.5,
      x: 0,
      y: 3.45,
      z: 0.35,
    },
  );
  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  // Saffron sandstone, terracotta relief, imperial jade & sun-gold palette
  const saffron = 0xdfa448;
  const ochre = 0xc98a38;
  const stoneCream = 0xebd096;
  const stoneShadow = 0x8f6230;
  const terracottaRelief = 0xb55a30;
  const jade = 0x2b8c68;
  const jadeBright = 0x3ead80;
  const sunGold = 0xf0b83c;
  const jungleTurf = 0x357d49;
  const goldMat = matte(sunGold, 0.34, 0.62);

  // Lush emerald jungle clearing floating island
  buildSculptedIsland(islandGroup, {
    topColor: jungleTurf,
    rimColor: 0x5c5344,
    rockColor: 0x453e33,
    deepRockColor: 0x302b23,
    radius: 3.45,
    depth: 1.85,
    sides: 11,
    cragginess: 0.22,
    seed: 404,
  });

  // Wireframe blueprint silhouette of the stepped pyramid & summit sanctuary
  addBlueprintBox(blueprintGroup, 4.2, 0.85, 4.2, 0, 0.56, 0, 0xd49635);
  addBlueprintBox(blueprintGroup, 3.0, 0.9, 3.0, 0, 1.44, 0, 0xd49635);
  addBlueprintBox(blueprintGroup, 1.9, 0.82, 1.9, 0, 2.3, 0, 0xd49635);
  addBlueprintBox(blueprintGroup, 1.38, 1.38, 1.26, 0, 3.42, 0, 0x2b8c68);
  addBlueprintCone(blueprintGroup, 0.72, 0.95, 4, 0, 4.62, 0, 0xf0b83c, Math.PI / 4);

  // Helper for a chamfered battered Mesoamerican pyramid tier (talud + recessed tablero band)
  const addBatteredTier = (
    parent: THREE.Object3D,
    tierIdx: number,
    baseColor: number,
    trimColor: number,
  ) => {
    const tierH = 0.3;
    const y0 = 0.3 + tierIdx * tierH;
    const w = 4.08 - tierIdx * 0.34;
    const rBot = w * 0.5 * Math.SQRT2;
    const rTop = (w - 0.09) * 0.5 * Math.SQRT2;
    const frustumGeo = loftProfile(
      [
        { y: 0, rx: rBot, rz: rBot },
        { y: tierH * 0.78, rx: rTop * 1.01, rz: rTop * 1.01 },
        { y: tierH, rx: rTop, rz: rTop },
      ],
      4,
      { angleOffset: Math.PI / 4 },
    );
    addShaded(parent, frustumGeo, baseColor, {
      y: y0,
      jitter: 0.036,
      aoBottom: 0.12,
      seed: 410 + tierIdx * 7,
    });
    // Crisp overhanging cornice lip on each tier
    addBeveledBlock(parent, w - 0.03, 0.055, w - 0.03, trimColor, 0, y0 + tierH - 0.025, 0, {
      bevel: 0.01,
      seed: 414 + tierIdx * 7,
    });
  };

  // --- STAGE 1 (0): Ceremonial Flagstone Plaza & Basal Limestone Plinth ---
  addBeveledBlock(stageGroups[0], 4.46, 0.18, 4.46, stoneShadow, 0, 0.21, 0, {
    bevel: 0.03,
    seed: 405,
  });
  for (const [cx, cz] of [
    [-2.14, -2.14],
    [2.14, -2.14],
    [-2.14, 2.14],
    [2.14, 2.14],
  ]) {
    addBeveledBlock(stageGroups[0], 0.34, 0.28, 0.34, ochre, cx, 0.26, cz, {
      bevel: 0.024,
      seed: 408,
    });
  }

  // --- STAGE 2 (1): Battered Chamfered Tiers 1 & 2 ---
  addBatteredTier(stageGroups[1], 0, ochre, stoneCream);
  addBatteredTier(stageGroups[1], 1, saffron, ochre);

  // --- STAGE 3 (2): Battered Chamfered Tiers 3 & 4 ---
  addBatteredTier(stageGroups[2], 2, ochre, stoneCream);
  addBatteredTier(stageGroups[2], 3, saffron, terracottaRelief);

  // --- STAGE 4 (3): Battered Chamfered Tiers 5 & 6 ---
  addBatteredTier(stageGroups[3], 4, ochre, stoneCream);
  addBatteredTier(stageGroups[3], 5, saffron, terracottaRelief);

  // --- STAGE 5 (4): Battered Chamfered Tiers 7 & 8 & Summit Platform ---
  addBatteredTier(stageGroups[4], 6, ochre, stoneCream);
  addBatteredTier(stageGroups[4], 7, saffron, stoneCream);
  addBeveledBlock(stageGroups[4], 1.56, 0.06, 1.56, stoneCream, 0, 2.73, 0, {
    bevel: 0.012,
    seed: 468,
  });

  // --- STAGE 6 (5): North & South Steep Axial Staircases ---
  for (const [rotY, dz, sSeed] of [
    [0, 1.54, 470],
    [Math.PI, -1.54, 480],
  ]) {
    addCarvedStairs(stageGroups[5], {
      steps: 12,
      width: 0.74,
      totalHeight: 2.42,
      totalDepth: 1.42,
      color: stoneCream,
      cheekColor: ochre,
      x: 0,
      y: 0.28,
      z: dz,
      rotY,
      hasCheeks: false,
      seed: sSeed,
    });
  }

  // --- STAGE 7 (6): East & West Steep Axial Staircases ---
  for (const [rotY, dx, sSeed] of [
    [Math.PI / 2, 1.54, 490],
    [-Math.PI / 2, -1.54, 500],
  ]) {
    addCarvedStairs(stageGroups[6], {
      steps: 12,
      width: 0.74,
      totalHeight: 2.42,
      totalDepth: 1.42,
      color: stoneCream,
      cheekColor: ochre,
      x: dx,
      y: 0.28,
      z: 0,
      rotY,
      hasCheeks: false,
      seed: sSeed,
    });
  }

  // --- STAGE 8 (7): Sloped Balustrade Ramps (Alfardas) & Feathered-Serpent Heads ---
  const rampRun = 1.44;
  const rampRise = 2.42;
  const rampLen = Math.hypot(rampRun, rampRise);
  const rampAngle = Math.atan2(rampRun, rampRise); // tilt back from vertical
  for (let side = 0; side < 4; side++) {
    const stairG = new THREE.Group();
    stairG.rotation.y = (side * Math.PI) / 2;
    for (const sx of [-0.44, 0.44]) {
      // Continuous angled limestone balustrade ramp hugging the stairs
      addBeveledBlock(stairG, 0.14, rampLen, 0.22, ochre, sx, 0.28 + rampRise * 0.5, 1.56, {
        bevel: 0.018,
        rx: -rampAngle,
        seed: 510 + side * 4,
      });
      // Sculpted feathered-serpent head block at the base of each balustrade
      const headG = new THREE.Group();
      headG.position.set(sx, 0.36, 2.34);
      addBeveledBlock(headG, 0.22, 0.26, 0.3, saffron, 0, 0.08, 0, {
        bevel: 0.022,
        seed: 520 + side * 4,
      });
      // Serpent open snout + crest plumage
      addBeveledBlock(headG, 0.2, 0.12, 0.18, terracottaRelief, 0, 0.04, 0.16, {
        bevel: 0.015,
        seed: 522 + side * 4,
      });
      addBeveledBlock(headG, 0.26, 0.12, 0.1, jade, 0, 0.22, -0.06, {
        bevel: 0.014,
        seed: 524 + side * 4,
      });
      // Glowing jade serpent eyes
      for (const ex of [-0.08, 0.08]) {
        addShaded(headG, new THREE.OctahedronGeometry(0.032, 0), jadeBright, {
          x: ex,
          y: 0.14,
          z: 0.14,
          seed: 526 + side,
        });
      }
      stairG.add(headG);
    }
    stageGroups[7].add(stairG);
  }

  // --- STAGE 9 (8): Summit Temple Podium & Corner Pilasters ---
  addBeveledBlock(stageGroups[8], 1.46, 0.16, 1.36, ochre, 0, 2.82, 0, {
    bevel: 0.02,
    seed: 540,
  });
  for (const [px, pz] of [
    [-0.64, -0.58],
    [0.64, -0.58],
    [-0.64, 0.58],
    [0.64, 0.58],
  ]) {
    addBeveledBlock(stageGroups[8], 0.22, 0.24, 0.22, stoneCream, px, 2.94, pz, {
      bevel: 0.016,
      seed: 544,
    });
  }

  // --- STAGE 10 (9): Summit Temple Sanctuary Walls & Triple-Portal Front Piers ---
  // Thick rear & side masonry walls enclosing a dark ceremonial sanctuary interior
  addBeveledBlock(stageGroups[9], 1.32, 0.86, 0.24, saffron, 0, 3.32, -0.48, {
    bevel: 0.02,
    seed: 550,
  });
  for (const sx of [-0.56, 0.56]) {
    addBeveledBlock(stageGroups[9], 0.22, 0.86, 1.18, saffron, sx, 3.32, 0, {
      bevel: 0.02,
      seed: 552,
    });
  }
  // Dark recessed interior shadow back-wall for high contrast behind triple portals
  addBeveledBlock(stageGroups[9], 0.94, 0.78, 0.72, 0x3b2618, 0, 3.28, -0.04, {
    bevel: 0.01,
    seed: 554,
  });
  // Four carved triple-portal piers facing +Z (creating 3 distinct temple doorways)
  for (const px of [-0.56, -0.19, 0.19, 0.56]) {
    addBeveledBlock(stageGroups[9], 0.16, 0.86, 0.22, stoneCream, px, 3.32, 0.49, {
      bevel: 0.016,
      seed: 558,
    });
  }

  // --- STAGE 11 (10): Monolithic Stone Lintels & Jade Mosaic Cornice Frieze ---
  addBeveledBlock(stageGroups[10], 1.44, 0.15, 1.34, ochre, 0, 3.8, 0, {
    bevel: 0.018,
    seed: 565,
  });
  addBeveledBlock(stageGroups[10], 1.54, 0.12, 1.44, terracottaRelief, 0, 3.92, 0, {
    bevel: 0.016,
    seed: 567,
  });
  // Jade inlay mosaic plaques along front & rear temple friezes
  for (const dz of [-0.73, 0.73]) {
    for (const jx of [-0.46, 0, 0.46]) {
      addBeveledBlock(stageGroups[10], 0.18, 0.1, 0.05, jade, jx, 3.92, dz, {
        bevel: 0.008,
        seed: 570,
      });
    }
  }

  // --- STAGE 12 (11): Sloped Upper Temple Frieze & Geometric Step-Fret (Greca) ---
  const upperFriezeGeo = loftProfile(
    [
      { y: 0, rx: 1.02, rz: 0.96 },
      { y: 0.28, rx: 0.9, rz: 0.84 },
    ],
    4,
    { angleOffset: Math.PI / 4 },
  );
  addShaded(stageGroups[11], upperFriezeGeo, saffron, {
    y: 3.96,
    seed: 576,
  });
  addBeveledBlock(stageGroups[11], 1.48, 0.11, 1.38, stoneCream, 0, 4.26, 0, {
    bevel: 0.018,
    seed: 578,
  });

  // --- STAGE 13 (12): Corbelled Roof Deck & Four Summit Ceremonial Braziers ---
  addBeveledBlock(stageGroups[12], 1.26, 0.12, 1.16, ochre, 0, 4.35, 0, {
    bevel: 0.016,
    seed: 584,
  });
  const summitBrazierGeo = loftProfile(
    [
      { y: 0, rx: 0.075, rz: 0.075 },
      { y: 0.1, rx: 0.055, rz: 0.055 },
      { y: 0.22, rx: 0.125, rz: 0.125 },
      { y: 0.26, rx: 0.105, rz: 0.105 },
    ],
    6,
  );
  const brazierSpots: [number, number][] = [
    [-0.72, 0.66],
    [0.72, 0.66],
    [-0.72, -0.66],
    [0.72, -0.66],
  ];
  brazierSpots.forEach(([bx, bz], i) => {
    addShaded(stageGroups[12], summitBrazierGeo.clone(), stoneShadow, {
      x: bx,
      y: 2.74,
      z: bz,
      seed: 588 + i,
    });
  });

  // --- STAGE 14 (13): Pierced Stepped Maya Roof-Comb Crest (Crestería) ---
  // Base ridge wall + 4 stepped openwork vertical piers + horizontal tie bars
  addBeveledBlock(stageGroups[13], 1.18, 0.14, 0.24, saffron, 0, 4.46, -0.06, {
    bevel: 0.016,
    seed: 595,
  });
  for (const px of [-0.46, -0.16, 0.16, 0.46]) {
    const pH = Math.abs(px) > 0.3 ? 0.56 : 0.78;
    addBeveledBlock(stageGroups[13], 0.14, pH, 0.18, stoneCream, px, 4.52 + pH * 0.5, -0.06, {
      bevel: 0.014,
      seed: 598,
    });
  }
  addBeveledBlock(stageGroups[13], 1.06, 0.1, 0.2, terracottaRelief, 0, 5.06, -0.06, {
    bevel: 0.012,
    seed: 602,
  });
  addBeveledBlock(stageGroups[13], 0.64, 0.14, 0.2, saffron, 0, 5.26, -0.06, {
    bevel: 0.014,
    seed: 604,
  });

  // --- STAGE 15 (14): Sacred Jade-and-Gold Solar Disc Centerpiece ---
  const solarDisc = new THREE.Group();
  solarDisc.position.set(0, 4.92, 0.08);
  // Outer carved jade stone ring
  const jadeRing = addShaded(solarDisc, new THREE.TorusGeometry(0.28, 0.052, 6, 12), jade, {
    roughness: 0.48,
    metalness: 0.14,
    seed: 610,
  });
  void jadeRing;
  // Burnished gold sun-plate core & 8 triangular solar rays
  const plate = addMesh(
    solarDisc,
    new THREE.CylinderGeometry(0.22, 0.22, 0.07, 10),
    goldMat,
    0,
    0,
    0,
  );
  plate.rotation.x = Math.PI / 2;
  addMesh(
    solarDisc,
    new THREE.OctahedronGeometry(0.11, 0),
    emissiveGlow(0xffcf54, 1.15),
    0,
    0,
    0.04,
    false,
    false,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const ray = addMesh(
      solarDisc,
      new THREE.ConeGeometry(0.045, 0.16, 4),
      goldMat,
      Math.cos(a) * 0.36,
      Math.sin(a) * 0.36,
      0,
    );
    ray.rotation.z = a - Math.PI / 2;
  }
  stageGroups[14].add(solarDisc);

  // --- STAGE 16 (15): Gilded Summit Altar, Roof Merlons & Crest Finials ---
  addBeveledBlock(stageGroups[15], 0.38, 0.24, 0.26, jade, 0, 3.02, 0.18, {
    bevel: 0.016,
    seed: 620,
  });
  addMesh(stageGroups[15], new THREE.OctahedronGeometry(0.1, 0), goldMat, 0, 3.22, 0.18);
  // Stepped Toltec roof-edge merlons crowning all 4 temple cornice corners
  for (const [mx, mz] of [
    [-0.68, -0.62],
    [0.68, -0.62],
    [-0.68, 0.62],
    [0.68, 0.62],
  ]) {
    addBeveledBlock(stageGroups[15], 0.12, 0.22, 0.12, stoneCream, mx, 4.42, mz, {
      bevel: 0.012,
      seed: 624,
    });
    addShaded(stageGroups[15], new THREE.OctahedronGeometry(0.072, 0), jadeBright, {
      x: mx,
      y: 4.58,
      z: mz,
      seed: 626,
    });
  }
  // Golden apex plume atop the stepped roof-comb
  addMesh(stageGroups[15], new THREE.ConeGeometry(0.09, 0.34, 6), goldMat, 0, 5.5, -0.06);

  // =========================================================================
  // EMBELLISHMENT [0]: Landscape — Jungle Palms, Mossy Stelae & Flagstones
  // =========================================================================
  addPalmTree(embellishmentGroups[0], -2.42, 0.12, -1.96, {
    scale: 0.88,
    height: 1.85,
    lean: 0.34,
    rotY: 0.5,
    seed: 640,
  });
  addPalmTree(embellishmentGroups[0], 2.48, 0.12, -1.86, {
    scale: 0.82,
    height: 1.65,
    lean: 0.3,
    rotY: 2.3,
    seed: 650,
  });
  addPalmTree(embellishmentGroups[0], -2.56, 0.12, 1.68, {
    scale: 0.78,
    height: 1.55,
    lean: 0.28,
    rotY: -0.7,
    seed: 660,
  });
  addPalmTree(embellishmentGroups[0], 2.52, 0.12, 1.72, {
    scale: 0.9,
    height: 1.78,
    lean: 0.32,
    rotY: -2.4,
    seed: 670,
  });

  // Mossy carved Maya stone stelae flanking the south ceremonial approach
  for (const [sx, sz, rotY, stSeed] of [
    [-1.42, 2.58, 0.22, 680],
    [1.42, 2.58, -0.22, 686],
  ]) {
    addBeveledBlock(embellishmentGroups[0], 0.3, 0.92, 0.16, ochre, sx, 0.58, sz, {
      bevel: 0.025,
      ry: rotY,
      seed: stSeed,
    });
    addBeveledBlock(embellishmentGroups[0], 0.16, 0.56, 0.05, jade, sx, 0.62, sz + 0.07, {
      bevel: 0.008,
      ry: rotY,
      seed: stSeed + 2,
    });
  }
  // Stone terrace flagstones leading toward the South staircase
  for (const [fx, fz, fw, fd, fSeed] of [
    [0, 2.68, 0.86, 0.34, 690],
    [-0.24, 3.04, 0.44, 0.28, 691],
    [0.28, 3.02, 0.42, 0.26, 692],
  ]) {
    addBeveledBlock(embellishmentGroups[0], fw, 0.05, fd, stoneCream, fx, 0.145, fz, {
      bevel: 0.008,
      seed: fSeed,
    });
  }
  // Low lush jungle fern mounds around the pyramid corners
  for (const [fx, fz, fSeed] of [
    [-2.2, 2.2, 694],
    [2.2, 2.2, 695],
    [-2.2, -2.2, 696],
    [2.2, -2.2, 697],
  ]) {
    const fernGeo = displaceWatertight(new THREE.DodecahedronGeometry(0.26, 0), {
      ampX: 0.08,
      ampY: 0.05,
      ampZ: 0.08,
      seed: fSeed,
    });
    const fm = addShaded(embellishmentGroups[0], fernGeo, 0x2d7d46, {
      x: fx,
      y: 0.24,
      z: fz,
      seed: fSeed + 10,
    });
    fm.scale.y = 0.62;
  }

  // =========================================================================
  // EMBELLISHMENT [1]: Atmospheric Light — Diagonal Equinox Sun-Beam & Braziers
  // =========================================================================
  const equinoxBeam = createVolumetricBeam({
    topRadius: 0.34,
    bottomRadius: 1.46,
    height: 3.9,
    radialSegs: 12,
    color: 0xffdc7a,
    opacity: 0.2,
  });
  const equinoxRay = addMesh(
    embellishmentGroups[1],
    equinoxBeam.geometry,
    equinoxBeam.material,
    0.58,
    3.15,
    1.18,
    false,
    false,
  );
  equinoxRay.rotation.z = 0.32;
  equinoxRay.rotation.x = 0.22;

  const flames: THREE.Mesh[] = [];
  brazierSpots.forEach(([bx, bz]) => {
    const fl = addMesh(
      embellishmentGroups[1],
      new THREE.OctahedronGeometry(0.095, 0),
      emissiveGlow(0xff9238, 1.38),
      bx,
      3.08,
      bz,
      false,
      false,
    );
    fl.scale.set(0.78, 1.5, 0.78);
    flames.push(fl);
  });

  // Warm sanctuary inner amber glow behind the triple portals
  addMesh(
    embellishmentGroups[1],
    new THREE.BoxGeometry(0.76, 0.54, 0.08),
    emissiveGlow(0xffb84d, 1.25),
    0,
    3.24,
    0.34,
    false,
    false,
  );

  // =========================================================================
  // EMBELLISHMENT [2]: Living Motion — Golden Copal Incense & Tropical Birds
  // =========================================================================
  const copalWisps = addDriftingParticles(embellishmentGroups[2], {
    count: 16,
    kind: 'mote',
    colors: [0xffe599, 0xffc864, 0xfff3cc],
    spread: 1.55,
    minY: 3.1,
    maxY: 5.5,
    size: 0.062,
    seed: 710,
  });

  const quetzals = addCirclingBirds(embellishmentGroups[2], {
    y: 4.55,
    count: 5,
    orbitRadius: 2.85,
    color: 0x2fa874,
    wingSpan: 0.34,
    seed: 720,
  });

  // =========================================================================
  // EMBELLISHMENT [3]: Radiant Crown — Golden Solar Halo & Jungle Pollen Motes
  // =========================================================================
  const solarHalo = new THREE.Group();
  solarHalo.position.set(0, 4.92, -0.06);
  addMesh(
    solarHalo,
    new THREE.TorusGeometry(0.72, 0.022, 6, 20),
    emissiveGlow(0xffd666, 1.3),
    0,
    0,
    0,
    false,
    false,
  );
  addMesh(
    solarHalo,
    new THREE.RingGeometry(0.46, 0.88, 16),
    new THREE.MeshBasicMaterial({
      color: 0xffd25a,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    0,
    0,
    0,
    false,
    false,
  );
  embellishmentGroups[3].add(solarHalo);

  const pollen = addDriftingParticles(embellishmentGroups[3], {
    count: 20,
    kind: 'pollen',
    colors: [0xffe678, 0xfff3ad, 0xf5c842],
    spread: 3.3,
    minY: 0.8,
    maxY: 5.4,
    size: 0.048,
    seed: 740,
  });
  const crownMotes = addGoldenMotes(embellishmentGroups[3], 12, 0xffdf7a, 2.8, 3.2, 5.7);
  const mistCloud = addSculptedCloud(
    embellishmentGroups[3],
    -2.8,
    4.35,
    -1.65,
    0.72,
    0xfcf6e8,
    750,
  );
  mistCloud.userData = { baseX: -2.8, baseY: 4.35 };

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      flames.forEach((f, i) => {
        f.scale.set(0.78, 1.35 + Math.sin(elapsed * 6.8 + i * 1.7) * 0.26, 0.78);
        f.rotation.y = elapsed * 2.2 + i;
      });

      (equinoxRay.material as THREE.MeshBasicMaterial).opacity =
        0.16 + Math.sin(elapsed * 1.35) * 0.04;

      copalWisps.particles.forEach((p) => {
        const span = 2.4;
        const rise = ((elapsed * p.speed * 0.36 + p.phase) % span) / span;
        p.mesh.position.x = p.baseX * 0.65 + Math.sin(elapsed * 1.15 + p.phase) * 0.22;
        p.mesh.position.y = 3.1 + rise * span;
        p.mesh.position.z = p.baseZ * 0.65 + Math.cos(elapsed * 1.05 + p.phase) * 0.22;
        p.mesh.rotation.y = elapsed * p.spinSpeed;
      });

      quetzals.rotation.y = elapsed * 0.44;
      quetzals.children.forEach((bird) => {
        const ud = bird.userData as {
          leftWing: THREE.Group;
          rightWing: THREE.Group;
          phase: number;
          baseY: number;
        };
        const flap = Math.sin(elapsed * 5.6 + ud.phase) * 0.38;
        ud.leftWing.rotation.z = -0.16 - flap;
        ud.rightWing.rotation.z = 0.16 + flap;
        bird.position.y = ud.baseY + Math.sin(elapsed * 1.7 + ud.phase) * 0.14;
      });

      solarHalo.rotation.z = elapsed * 0.35;
      solarHalo.scale.setScalar(0.96 + Math.sin(elapsed * 1.8) * 0.05);

      pollen.particles.forEach((p) => {
        p.mesh.position.x = p.baseX + Math.sin(elapsed * 0.72 + p.phase) * 0.24;
        p.mesh.position.y = p.baseY + Math.cos(elapsed * p.speed + p.phase) * 0.22;
        p.mesh.position.z = p.baseZ + Math.sin(elapsed * 0.65 + p.phase * 1.3) * 0.24;
        p.mesh.rotation.y = elapsed * p.spinSpeed;
      });

      crownMotes.forEach((m) => {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(elapsed * d.speed + d.phase) * 0.22;
        m.rotation.y = elapsed * 1.2 + d.phase;
      });

      const cd = mistCloud.userData as { baseX: number; baseY: number };
      mistCloud.position.x = cd.baseX + Math.sin(elapsed * 0.3) * 0.22;
      mistCloud.position.y = cd.baseY + Math.cos(elapsed * 0.44) * 0.08;

      if (embellishmentTier >= 2) {
        hearthLight.intensity = 1.3 + Math.sin(elapsed * 2.9) * 0.18;
      } else if (structuralStage >= 14) {
        hearthLight.intensity = 0.45 + Math.sin(elapsed * 2.1) * 0.05;
      } else if (structuralStage >= 8) {
        hearthLight.intensity = 0.24 + Math.sin(elapsed * 1.8) * 0.04;
      } else {
        hearthLight.intensity = 0;
      }
    },
  };
}
