import * as THREE from 'three';
import {
  addArchFacade,
  addBalustrade,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addCarvedStairs,
  addDiyaCluster,
  addDriftingParticles,
  addFlutedColumn,
  addLotusCluster,
  addMesh,
  addSculptedBroadTree,
  addSculptedCloud,
  addShaded,
  addStupaBell,
  addWaterPool,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
  type MonumentAtmosphere,
} from '@/reboot/components/monument3d/archKit';

const ATMOSPHERE: MonumentAtmosphere = {
  dayBg: 0xe6e8f0,
  goldenBg: 0xf4c89e,
  twilightBg: 0x2c345a,
  darkBg: 0x11172b,
  sunColor: 0xffefc9,
  hemiSky: 0xd0d6ec,
  hemiGround: 0xc2ab8e,
};

/**
 * Festival 16 — Vesak: Bodhi Lotus Stupa Terrace (Serene Relic Sanctuary).
 * Tranquil sandstone meditation terrace island with three concentric square plinths,
 * cardinal stairways, monumental whitewashed hemispherical bell-stupa crowned by gilded
 * harmika and chatravali spire, sacred Bodhi tree alcove, saffron lotus lamps, and Vesak full moon.
 */
export function buildFestVesak(): BuiltMonumentScene {
  const {
    root,
    islandGroup,
    blueprintGroup,
    stageGroups,
    embellishmentGroups,
    hearthLight,
    atmosphere,
  } = createMonumentScaffold(ATMOSPHERE, {
    color: 0xffca63,
    intensity: 0,
    distance: 8.5,
    decay: 1.55,
    x: 0.25,
    y: 2.1,
    z: 0.35,
  });

  // Curated Vesak serene sanctuary palette
  const whitewash = 0xf7f5f0;
  const alabaster = 0xe9e3d7;
  const saffronGold = 0xe8a317;
  const goldDeep = 0xc98810;
  const lotusPink = 0xf29bb2;
  const sandstone = 0xd4bfa3;
  const sandstoneDeep = 0xad9679;
  const bodhiGreen = 0x3e7d4f;
  const bodhiGoldLeaf = 0x99b54c;
  const accentIndigo = 0x324772;

  // Offset main stupa slightly right-center so the sacred Bodhi alcove balances the left terrace
  const sx = 0.38;
  const sz = -0.05;

  // --- ISLAND BASE: Tranquil Sandstone Meditation Terrace Island ---
  buildSculptedIsland(islandGroup, {
    topColor: 0xdac8ae,
    rimColor: 0xb79f80,
    rockColor: 0x877665,
    deepRockColor: 0x625447,
    radius: 3.5,
    depth: 1.75,
    sides: 12,
    cragginess: 0.18,
    seed: 1601,
  });

  // Radial meditative sandstone paving walkway around the sanctuary square
  addBeveledBlock(islandGroup, 1.05, 0.045, 0.95, sandstone, sx, 0.14, 2.38, {
    bevel: 0.008,
    seed: 1603,
  });
  addBeveledBlock(islandGroup, 4.95, 0.04, 4.45, alabaster, 0.05, 0.135, -0.05, {
    bevel: 0.012,
    seed: 1604,
  });

  // --- BLUEPRINT WIREFRAME: Concentric Stupa Terrace, Bell Anda & Bodhi Alcove ---
  const bpCol = 0xe8a317;
  addBlueprintBox(blueprintGroup, 3.6, 0.28, 3.6, sx, 0.3, sz, bpCol);
  addBlueprintBox(blueprintGroup, 2.7, 0.28, 2.7, sx, 0.58, sz, bpCol);
  addBlueprintBox(blueprintGroup, 1.9, 0.28, 1.9, sx, 0.86, sz, bpCol);
  addBlueprintCylinder(blueprintGroup, 0.86, 1.02, 1.15, 10, sx, 1.62, sz, bpCol);
  addBlueprintBox(blueprintGroup, 0.52, 0.38, 0.52, sx, 2.42, sz, bpCol);
  addBlueprintCone(blueprintGroup, 0.32, 1.25, 8, sx, 3.3, sz, bpCol);
  addBlueprintBox(blueprintGroup, 1.25, 0.62, 1.35, -2.05, 0.45, -0.25, bpCol);

  // ============================================================================
  // STAGES 0..3 — THREE CONCENTRIC CARVED-STONE PLINTHS & CARDINAL STAIRWAYS
  // ============================================================================

  // Stage 0: First (lowest) concentric square meditation plinth with corner sema markers
  addBeveledBlock(stageGroups[0], 3.52, 0.24, 3.52, sandstone, sx, 0.26, sz, {
    bevel: 0.024,
    seed: 1610,
  });
  for (const [cx, cz] of [
    [-1.72, -1.72],
    [1.72, -1.72],
    [-1.72, 1.72],
    [1.72, 1.72],
  ] as const) {
    addBeveledBlock(stageGroups[0], 0.22, 0.36, 0.22, sandstoneDeep, sx + cx, 0.32, sz + cz, {
      bevel: 0.015,
      seed: 1612,
    });
    addShaded(stageGroups[0], new THREE.ConeGeometry(0.11, 0.16, 4), saffronGold, {
      x: sx + cx,
      y: 0.58,
      z: sz + cz,
      ry: Math.PI / 4,
      roughness: 0.4,
      metalness: 0.46,
      seed: 1614,
    });
  }

  // Stage 1: Lotus-petal stone coping along tier 1 + front shallow lotus offering basins
  addBeveledBlock(stageGroups[1], 3.62, 0.06, 3.62, whitewash, sx, 0.39, sz, {
    bevel: 0.012,
    seed: 1616,
  });
  addWaterPool(stageGroups[1], {
    x: sx - 1.12,
    y: 0.14,
    z: 2.28,
    width: 0.92,
    depth: 0.68,
    shape: 'octagonal',
    waterColor: 0x5ca4b8,
    copingColor: sandstone,
    basinColor: 0x2c5666,
    copingHeight: 0.11,
    seed: 1618,
  });
  addWaterPool(stageGroups[1], {
    x: sx + 1.12,
    y: 0.14,
    z: 2.28,
    width: 0.92,
    depth: 0.68,
    shape: 'octagonal',
    waterColor: 0x5ca4b8,
    copingColor: sandstone,
    basinColor: 0x2c5666,
    copingHeight: 0.11,
    seed: 1620,
  });

  // Stage 2: Four cardinal carved-stone stairways ascending the meditation terrace
  const cardinals = [
    { x: sx, z: sz + 1.98, rotY: 0 },
    { x: sx, z: sz - 1.98, rotY: Math.PI },
    { x: sx + 1.98, z: sz, rotY: Math.PI / 2 },
    { x: sx - 1.98, z: sz, rotY: -Math.PI / 2 },
  ];
  cardinals.forEach((c, i) => {
    addCarvedStairs(stageGroups[2], {
      steps: 3,
      width: 0.72,
      totalHeight: 0.28,
      totalDepth: 0.46,
      color: sandstone,
      cheekColor: sandstoneDeep,
      x: c.x,
      y: 0.14,
      z: c.z,
      rotY: c.rotY,
      seed: 1624 + i * 3,
    });
  });

  // Stage 3: Second concentric carved-stone square meditation plinth with gilded lotus coping
  addBeveledBlock(stageGroups[3], 2.74, 0.26, 2.74, whitewash, sx, 0.54, sz, {
    bevel: 0.022,
    seed: 1630,
  });
  addBeveledBlock(stageGroups[3], 2.82, 0.055, 2.82, saffronGold, sx, 0.68, sz, {
    bevel: 0.01,
    roughness: 0.42,
    metalness: 0.44,
    seed: 1631,
  });

  // ============================================================================
  // STAGES 4..7 — BALUSTRADES, THIRD PLINTH, BODHI ALCOVE & VOTIVE SHRINES
  // ============================================================================

  // Stage 4: Carved sandstone balustrades around the outer terrace edges
  for (const [bx, bz, rotY] of [
    [sx - 1.05, sz + 1.72, 0],
    [sx + 1.05, sz + 1.72, 0],
    [sx - 1.05, sz - 1.72, 0],
    [sx + 1.05, sz - 1.72, 0],
    [sx + 1.72, sz - 1.05, Math.PI / 2],
    [sx + 1.72, sz + 1.05, Math.PI / 2],
  ] as const) {
    addBalustrade(stageGroups[4], {
      length: 0.96,
      height: 0.24,
      color: sandstone,
      trimColor: whitewash,
      x: bx,
      y: 0.41,
      z: bz,
      rotY,
      posts: 4,
      seed: 1635,
    });
  }

  // Stage 5: Third concentric square meditation plinth + upper cardinal stair steps
  addBeveledBlock(stageGroups[5], 2.02, 0.26, 2.02, sandstone, sx, 0.82, sz, {
    bevel: 0.02,
    seed: 1640,
  });
  addBeveledBlock(stageGroups[5], 2.08, 0.055, 2.08, whitewash, sx, 0.96, sz, {
    bevel: 0.01,
    seed: 1641,
  });
  for (const [ux, uz, rY] of [
    [sx, sz + 1.38, 0],
    [sx, sz - 1.38, Math.PI],
    [sx + 1.38, sz, Math.PI / 2],
    [sx - 1.38, sz, -Math.PI / 2],
  ] as const) {
    addCarvedStairs(stageGroups[5], {
      steps: 3,
      width: 0.56,
      totalHeight: 0.28,
      totalDepth: 0.38,
      color: whitewash,
      cheekColor: sandstone,
      x: ux,
      y: 0.41,
      z: uz,
      rotY: rY,
      seed: 1644,
    });
  }

  // Stage 6: Serene carved sandstone alcove sheltering the sacred Bodhi tree (west side)
  const alcoveG = new THREE.Group();
  alcoveG.position.set(-2.08, 0.14, -0.22);
  // Stepped circular/octagonal sacred Bodhi tree planter & stone shrine niche
  addShaded(alcoveG, new THREE.CylinderGeometry(0.76, 0.84, 0.24, 8), sandstone, {
    y: 0.12,
    seed: 1648,
  });
  addShaded(alcoveG, new THREE.CylinderGeometry(0.68, 0.72, 0.08, 8), whitewash, {
    y: 0.27,
    seed: 1649,
  });
  // Dark rich garden soil bed inside the planter
  addShaded(alcoveG, new THREE.CylinderGeometry(0.56, 0.56, 0.05, 8), 0x5d4a3a, {
    y: 0.29,
    seed: 1650,
  });
  // Curved protective carved stone sanctuary screen behind the Bodhi alcove
  for (let i = -2; i <= 2; i++) {
    const a = Math.PI + i * 0.42;
    addBeveledBlock(
      alcoveG,
      0.34,
      0.72,
      0.12,
      sandstone,
      Math.cos(a) * 0.82,
      0.36,
      Math.sin(a) * 0.82,
      {
        bevel: 0.012,
        ry: -a + Math.PI / 2,
        seed: 1652 + i,
      },
    );
  }
  // Small carved stone lotus offering altar in front of the Bodhi tree
  addBeveledBlock(alcoveG, 0.44, 0.24, 0.28, whitewash, 0.22, 0.12, 0.76, {
    bevel: 0.012,
    seed: 1658,
  });
  stageGroups[6].add(alcoveG);

  // Stage 7: Four cardinal relic shrine alcoves (vahalkada) hugging the upper plinth
  const shrineCardinals = [
    { x: sx, z: sz + 1.06, rotY: 0 },
    { x: sx, z: sz - 1.06, rotY: Math.PI },
    { x: sx + 1.06, z: sz, rotY: Math.PI / 2 },
    { x: sx - 1.06, z: sz, rotY: -Math.PI / 2 },
  ];
  shrineCardinals.forEach((sc, i) => {
    addArchFacade(stageGroups[7], {
      x: sc.x,
      y: 0.98,
      z: sc.z,
      rotY: sc.rotY,
      width: 0.64,
      height: 0.62,
      depth: 0.16,
      archWidth: 0.32,
      archHeight: 0.44,
      style: 'pointed',
      color: whitewash,
      archivoltColor: saffronGold,
      keystoneColor: goldDeep,
      seed: 1660 + i * 4,
    });
    // Tiny serene golden seated lotus-emblem glow inside each niche
    addMesh(
      stageGroups[7],
      new THREE.OctahedronGeometry(0.085, 0),
      emissiveGlow(0xffd268, 1.1),
      sc.x,
      1.18,
      sc.z,
      false,
      false,
    );
  });

  // ============================================================================
  // STAGES 8..11 — LOTUS DRUM, CORNER VOTIVE STUPAS & CIRCUMAMBULATION PILLARS
  // ============================================================================

  // Stage 8: Carved lotus-petal pedestal collar on the upper terrace
  addShaded(stageGroups[8], new THREE.CylinderGeometry(0.98, 1.08, 0.18, 12), whitewash, {
    x: sx,
    y: 1.06,
    z: sz,
    seed: 1670,
  });
  // Ring of sculpted pink-and-gold lotus petals crowning the drum rim
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    addShaded(
      stageGroups[8],
      new THREE.ConeGeometry(0.11, 0.2, 4),
      i % 2 === 0 ? lotusPink : saffronGold,
      {
        x: sx + Math.cos(a) * 0.98,
        y: 1.14,
        z: sz + Math.sin(a) * 0.98,
        rx: Math.sin(a) * 0.35,
        rz: -Math.cos(a) * 0.35,
        seed: 1672 + i,
      },
    );
  }

  // Stage 9: Four miniature corner votive stupas on the second meditation terrace
  for (const [cx, cz] of [
    [-1.12, -1.12],
    [1.12, -1.12],
    [-1.12, 1.12],
    [1.12, 1.12],
  ] as const) {
    const mini = new THREE.Group();
    mini.position.set(sx + cx, 0.7, sz + cz);
    addBeveledBlock(mini, 0.34, 0.14, 0.34, sandstone, 0, 0.07, 0, { bevel: 0.01, seed: 1685 });
    addShaded(mini, new THREE.CylinderGeometry(0.11, 0.15, 0.22, 8), whitewash, {
      y: 0.24,
      seed: 1686,
    });
    addShaded(mini, new THREE.ConeGeometry(0.08, 0.28, 6), saffronGold, {
      y: 0.48,
      roughness: 0.36,
      metalness: 0.52,
      seed: 1687,
    });
    stageGroups[9].add(mini);
  }

  // Stage 10: Carved sandstone circumambulation lantern pillars flanking the cardinal paths
  for (const [px, pz] of [
    [sx - 0.56, sz + 2.28],
    [sx + 0.56, sz + 2.28],
    [sx + 2.26, sz - 0.52],
    [sx + 2.26, sz + 0.52],
  ] as const) {
    addFlutedColumn(stageGroups[10], px, 0.14, pz, {
      height: 0.76,
      radius: 0.065,
      shaftColor: sandstone,
      trimColor: whitewash,
      capitalAccent: saffronGold,
      seed: 1690,
    });
  }

  // Stage 11: Carved stone sacred Torana gateway arch at the southern approach
  const toranaG = new THREE.Group();
  toranaG.position.set(sx, 0.14, sz + 2.38);
  for (const tx of [-0.56, 0.56]) {
    addFlutedColumn(toranaG, tx, 0, 0, {
      height: 1.32,
      radius: 0.075,
      shaftColor: sandstone,
      trimColor: sandstoneDeep,
      capitalAccent: saffronGold,
      seed: 1694,
    });
  }
  // Twin curved traditional Torana architrave beams with volute scroll ends
  addBeveledBlock(toranaG, 1.54, 0.09, 0.12, sandstone, 0, 1.36, 0, { bevel: 0.014, seed: 1696 });
  addBeveledBlock(toranaG, 1.42, 0.085, 0.11, whitewash, 0, 1.56, 0, { bevel: 0.012, seed: 1697 });
  for (const vx of [-0.74, 0.74]) {
    addShaded(toranaG, new THREE.CylinderGeometry(0.065, 0.065, 0.13, 8), saffronGold, {
      x: vx,
      y: 1.36,
      rx: Math.PI / 2,
      roughness: 0.38,
      metalness: 0.48,
      seed: 1698,
    });
  }
  // Golden Dharmachakra wheel crest crowning the gateway
  const wheelGeo = new THREE.TorusGeometry(0.14, 0.028, 6, 12);
  addShaded(toranaG, wheelGeo, saffronGold, {
    y: 1.76,
    roughness: 0.35,
    metalness: 0.54,
    seed: 1699,
  });
  stageGroups[11].add(toranaG);

  // ============================================================================
  // STAGES 12..15 — MONUMENTAL BELL-STUPA, GILDED GARLANDS & CHATRAVALI CROWN
  // ============================================================================

  // Stage 12: Monumental whitewashed hemispherical bell-stupa (`anda`), gilded `harmika` & `chatravali` spire
  addStupaBell(stageGroups[12], {
    x: sx,
    y: 1.02,
    z: sz,
    radius: 0.96,
    height: 3.12,
    plinthColor: sandstone,
    domeColor: whitewash,
    goldColor: saffronGold,
    accentColor: accentIndigo,
    plinthTiers: 2,
    spireRings: 7,
    seed: 1710,
  });

  // Stage 13: Gilded ceremonial garland collar & lotus-petal festoons around the bell shoulder
  addShaded(stageGroups[13], new THREE.TorusGeometry(0.84, 0.042, 6, 16), saffronGold, {
    x: sx,
    y: 2.38,
    z: sz,
    rx: Math.PI / 2,
    roughness: 0.36,
    metalness: 0.54,
    seed: 1720,
  });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addShaded(stageGroups[13], new THREE.OctahedronGeometry(0.068, 0), lotusPink, {
      x: sx + Math.cos(a) * 0.85,
      y: 2.32,
      z: sz + Math.sin(a) * 0.85,
      seed: 1722 + i,
    });
  }

  // Stage 14: Gilded cardinal parasol finials rising at the 4 corners of the third plinth
  for (const [cx, cz] of [
    [-0.92, -0.92],
    [0.92, -0.92],
    [-0.92, 0.92],
    [0.92, 0.92],
  ] as const) {
    addShaded(stageGroups[14], new THREE.CylinderGeometry(0.022, 0.028, 0.72, 6), goldDeep, {
      x: sx + cx,
      y: 1.34,
      z: sz + cz,
      roughness: 0.38,
      metalness: 0.52,
      seed: 1730,
    });
    for (let u = 0; u < 3; u++) {
      addShaded(stageGroups[14], new THREE.ConeGeometry(0.14 - u * 0.032, 0.065, 8), saffronGold, {
        x: sx + cx,
        y: 1.54 + u * 0.11,
        z: sz + cz,
        roughness: 0.34,
        metalness: 0.56,
        seed: 1732 + u,
      });
    }
  }

  // Stage 15: Crowning gilded lotus-bud jewel pinnacle & radiant finial collar atop the chatravali
  addShaded(stageGroups[15], new THREE.TorusGeometry(0.18, 0.024, 6, 12), saffronGold, {
    x: sx,
    y: 4.18,
    z: sz,
    roughness: 0.32,
    metalness: 0.6,
    seed: 1740,
  });
  addMesh(
    stageGroups[15],
    new THREE.OctahedronGeometry(0.11, 0),
    emissiveGlow(0xffe184, 1.25),
    sx,
    4.28,
    sz,
    false,
    false,
  );

  // ============================================================================
  // EMBELLISHMENT [0] — LANDSCAPE: Sacred Bodhi Tree, Pink Lotus Offerings & Meditation Benches
  // ============================================================================

  // Sacred spreading Bodhi tree rooted inside the carved stone alcove
  addSculptedBroadTree(embellishmentGroups[0], -2.08, 0.42, -0.22, bodhiGreen, 1.22, {
    highlightColor: bodhiGoldLeaf,
    trunkColor: 0x6b513e,
    leanZ: 0.24,
    seed: 1750,
  });

  // Pink lotus flower offerings floating in the twin front basins
  addLotusCluster(embellishmentGroups[0], sx - 1.12, 0.22, 2.28, {
    scale: 0.78,
    pads: 3,
    blossoms: 2,
    petalColor: lotusPink,
    coreColor: saffronGold,
    seed: 1755,
  });
  addLotusCluster(embellishmentGroups[0], sx + 1.12, 0.22, 2.28, {
    scale: 0.78,
    pads: 3,
    blossoms: 2,
    petalColor: lotusPink,
    coreColor: saffronGold,
    seed: 1758,
  });

  // Tranquil carved sandstone meditation benches along the courtyard perimeter
  for (const [bx, bz, rotY] of [
    [-2.05, 1.48, 0.42],
    [2.45, 1.38, -0.45],
  ] as const) {
    const bench = new THREE.Group();
    bench.position.set(bx, 0.14, bz);
    bench.rotation.y = rotY;
    addBeveledBlock(bench, 0.68, 0.065, 0.28, whitewash, 0, 0.22, 0, { bevel: 0.01, seed: 1760 });
    addBeveledBlock(bench, 0.12, 0.2, 0.24, sandstoneDeep, -0.22, 0.1, 0, { seed: 1761 });
    addBeveledBlock(bench, 0.12, 0.2, 0.24, sandstoneDeep, 0.22, 0.1, 0, { seed: 1762 });
    embellishmentGroups[0].add(bench);
  }

  // ============================================================================
  // EMBELLISHMENT [1] — ATMOSPHERIC LIGHT & BEAMS: Saffron Lotus Lamps & Moonlight Beam
  // ============================================================================

  // Warm glowing saffron lotus lanterns (`diyas`) lining every terrace step & Bodhi altar
  const diyaGroups = [
    addDiyaCluster(embellishmentGroups[1], {
      x: sx,
      y: 0.42,
      z: sz + 1.62,
      count: 6,
      radius: 0.78,
      layout: 'line',
      clayColor: 0xd98424,
      flameColor: 0xffd05c,
      scale: 0.92,
      seed: 1770,
    }),
    addDiyaCluster(embellishmentGroups[1], {
      x: sx,
      y: 0.71,
      z: sz + 1.24,
      count: 5,
      radius: 0.62,
      layout: 'line',
      clayColor: 0xd98424,
      flameColor: 0xffd05c,
      scale: 0.88,
      seed: 1772,
    }),
    addDiyaCluster(embellishmentGroups[1], {
      x: sx,
      y: 0.99,
      z: sz,
      count: 8,
      radius: 0.95,
      layout: 'ring',
      clayColor: lotusPink,
      flameColor: 0xffd86b,
      scale: 0.85,
      seed: 1774,
    }),
    addDiyaCluster(embellishmentGroups[1], {
      x: -1.86,
      y: 0.39,
      z: 0.54,
      count: 3,
      radius: 0.22,
      layout: 'cluster',
      clayColor: 0xd98424,
      flameColor: 0xffd05c,
      scale: 0.85,
      seed: 1776,
    }),
  ];

  // Serene upward volumetric moonlight sanctuary beam rising behind the golden spire
  const moonBeam = createVolumetricBeam({
    topRadius: 1.15,
    bottomRadius: 0.52,
    height: 4.4,
    color: 0xfff0c8,
    opacity: 0.18,
  });
  const moonBeamMesh = addMesh(
    embellishmentGroups[1],
    moonBeam.geometry,
    moonBeam.material,
    sx,
    3.1,
    sz - 0.12,
    false,
    false,
  );

  // ============================================================================
  // EMBELLISHMENT [2] — LIVING MOTION: Floating Lotus-Light Motes & Gilded Bodhi Leaves
  // ============================================================================

  const lotusMotes = addDriftingParticles(embellishmentGroups[2], {
    count: 18,
    kind: 'mote',
    colors: [0xffd86b, 0xf29bb2, 0xfff5d6],
    spread: 3.1,
    minY: 0.55,
    maxY: 4.15,
    size: 0.058,
    seed: 1780,
  });

  const bodhiLeaves = addDriftingParticles(embellishmentGroups[2], {
    count: 12,
    kind: 'leaf',
    colors: [0xe8a317, 0x99b54c, 0x5d9960],
    spread: 2.2,
    minY: 0.65,
    maxY: 2.95,
    size: 0.068,
    seed: 1785,
  });
  // Shift Bodhi leaf cloud closer to the sacred Bodhi alcove
  bodhiLeaves.group.position.set(-1.35, 0, -0.15);

  // ============================================================================
  // EMBELLISHMENT [3] — RADIANT CROWN: Vesak Full Moon Halo & Peaceful Clouds
  // ============================================================================

  const moonG = new THREE.Group();
  moonG.position.set(sx, 4.32, sz - 1.55);
  // Luminous Vesak full moon pearl-gold orb
  addMesh(
    moonG,
    new THREE.IcosahedronGeometry(0.68, 1),
    emissiveGlow(0xfff4d4, 1.35, 0.3),
    0,
    0,
    0,
    false,
    false,
  );
  // Concentric translucent Vesak full moon halo rings
  const haloRing1 = addMesh(
    moonG,
    new THREE.TorusGeometry(0.96, 0.032, 6, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffe49e,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    0,
    0,
    0,
    false,
    false,
  );
  const haloAura = addMesh(
    moonG,
    new THREE.IcosahedronGeometry(1.16, 1),
    new THREE.MeshBasicMaterial({
      color: 0xffdf94,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    0,
    0,
    0,
    false,
    false,
  );
  embellishmentGroups[3].add(moonG);

  const clouds = [
    addSculptedCloud(embellishmentGroups[3], -2.35, 4.65, -1.35, 0.78, 0xf2eee6, 1791),
    addSculptedCloud(embellishmentGroups[3], 2.48, 4.95, -1.15, 0.74, 0xf2eee6, 1792),
    addSculptedCloud(embellishmentGroups[3], -0.45, 5.25, -2.05, 0.66, 0xfaf5eb, 1793),
  ];

  // Subtle decorative pearl matte star specks around the Vesak moon
  const starMat = matte(0xfff4d6, 0.5, 0.2);
  for (const [stx, sty, stz] of [
    [-1.45, 5.1, -1.4],
    [1.85, 5.25, -1.3],
    [1.45, 4.35, -1.6],
  ] as const) {
    addMesh(
      embellishmentGroups[3],
      new THREE.OctahedronGeometry(0.055, 0),
      starMat,
      stx,
      sty,
      stz,
      false,
      false,
    );
  }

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
        1.75,
        0.74 + stageFactor * 0.45 + boost + Math.sin(elapsed * 1.85) * 0.06,
      );
    }

    // Soft diya flame candle-flicker across every terrace step
    diyaGroups.forEach((dg) => {
      const flames = (dg.userData as { flames?: THREE.Mesh[] }).flames ?? [];
      flames.forEach((fl) => {
        const ph = ((fl.userData as { phase?: number }).phase ?? 0) + elapsed * 5.2;
        const pulse = 1 + Math.sin(ph) * 0.14;
        fl.scale.set(0.68, 1.55 * pulse, 0.68);
      });
    });

    // Serene moonlight beam breathing
    const mbMat = moonBeamMesh.material as THREE.MeshBasicMaterial;
    mbMat.opacity = 0.15 + Math.sin(elapsed * 0.95) * 0.04;

    // Gentle rising lotus-light motes
    lotusMotes.particles.forEach((p) => {
      const rise = (((elapsed * p.speed * 0.24 + p.phase) % 1) + 1) % 1;
      p.mesh.position.x = p.baseX + Math.sin(elapsed * 0.65 + p.phase) * 0.2;
      p.mesh.position.y = 0.55 + rise * 3.55;
      p.mesh.position.z = p.baseZ + Math.cos(elapsed * 0.58 + p.phase) * 0.2;
      p.mesh.rotation.y = elapsed * p.spinSpeed * 0.7;
    });

    // Softly drifting gilded Bodhi leaves
    bodhiLeaves.particles.forEach((p) => {
      const fall = (((elapsed * p.speed * 0.2 + p.phase) % 1) + 1) % 1;
      p.mesh.position.x = p.baseX + Math.sin(elapsed * 0.75 + p.phase) * 0.26;
      p.mesh.position.y = 2.85 - fall * 2.25;
      p.mesh.position.z = p.baseZ + Math.cos(elapsed * 0.68 + p.phase) * 0.24;
      p.mesh.rotation.set(elapsed * 0.5, elapsed * p.spinSpeed * 0.7, 0.35);
    });

    // Vesak full moon gentle halo breathing & peaceful cloud float
    haloRing1.rotation.z = elapsed * 0.14;
    const auraScale = 1 + Math.sin(elapsed * 1.1) * 0.05;
    haloAura.scale.setScalar(auraScale);

    clouds.forEach((c, idx) => {
      c.position.x += Math.sin(elapsed * 0.4 + idx * 1.9) * 0.0005;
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
