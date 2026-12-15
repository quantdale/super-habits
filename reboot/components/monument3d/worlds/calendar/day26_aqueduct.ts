import * as THREE from 'three';
import {
  addArchFacade,
  addArchRow,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCylinder,
  addCactusProp,
  addCarvedStairs,
  addCirclingBirds,
  addFlutedColumn,
  addGoldenMotes,
  addMesh,
  addPalmTree,
  addSculptedCloud,
  addShaded,
  addWaterPool,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { displaceWatertight, loftProfile } from '@/reboot/studio3d/sculptKit';

function addDesertAgave(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  scale = 1,
  color = 0x3b8a70,
  seed = 2680,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  for (let ring = 0; ring < 2; ring++) {
    const count = ring === 0 ? 7 : 5;
    const tilt = ring === 0 ? 0.88 : 0.44;
    const len = ring === 0 ? 0.48 : 0.36;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + ring * 0.35;
      const blade = new THREE.ConeGeometry(0.08, len, 4);
      blade.scale(1, 1, 0.36);
      blade.translate(0, len * 0.5, 0);
      const wrap = new THREE.Group();
      wrap.rotation.y = a;
      addShaded(wrap, blade, ring === 0 ? color : color + 0x0a1610, {
        rx: tilt,
        jitter: 0.04,
        seed: seed + ring * 10 + i,
      });
      g.add(wrap);
    }
  }

  parent.add(g);
  return g;
}

/**
 * Day 26 — Canyon Aqueduct (Classical Roman Two-Tier Sandstone Viaduct & Oasis)
 */
export function buildDay26Aqueduct(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xf9efe2,
      goldenBg: 0xf6d0b2,
      twilightBg: 0x281b2c,
      darkBg: 0x1b1320,
      sunColor: 0xffe9c2,
      hemiSky: 0xfff0dc,
      hemiGround: 0xb36446,
    },
    {
      color: 0xffa04a,
      intensity: 0,
      distance: 7.5,
      decay: 1.5,
      x: 1.15,
      y: 1.45,
      z: 1.45,
    },
  );

  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  const sandstone = 0xefd3b0;
  const sandstoneWarm = 0xe2bc92;
  const sandstoneLight = 0xf5e2c6;
  const terracotta = 0xd2774f;
  const mesaDark = 0xb35938;
  const turquoise = 0x26a3b8;
  const brass = 0xdca53e;
  const bannerRed = 0xc94d38;
  const bannerCobalt = 0x355eb3;

  // Stratified red-ochre desert canyon mesa island
  buildSculptedIsland(islandGroup, {
    topColor: 0xe6b98e,
    rimColor: 0xd18960,
    rockColor: 0xb96340,
    deepRockColor: 0x994c2e,
    radius: 3.45,
    depth: 1.85,
    sides: 11,
    cragginess: 0.24,
    seed: 2601,
  });

  // Architectural blueprint silhouette: lower triple-arch viaduct, upper 6-arch arcade, watch-gate & sundial pavilion
  addBlueprintBox(blueprintGroup, 4.2, 1.92, 0.96, 0, 1.08, -0.58, 0xdf563b);
  addBlueprintBox(blueprintGroup, 4.12, 1.18, 0.72, 0, 2.74, -0.58, 0xdf563b);
  addBlueprintBox(blueprintGroup, 0.62, 1.38, 1.12, -1.84, 4.02, -0.58, 0xdf563b);
  addBlueprintCylinder(blueprintGroup, 0.56, 0.62, 1.08, 6, 1.72, 3.88, -0.58, 0xdf563b);

  const viaductZ = -0.58;
  const brassMat = matte(brass, 0.36, 0.62);

  // =========================================================================
  // STAGES 0..3 — FOUNDATION, OASIS BASIN, BUTTRESS FOOTINGS & CANYON STEPS
  // =========================================================================

  // Stage 0: Recessed turquoise oasis basin & bank coping apron
  addWaterPool(stageGroups[0], {
    x: 0.28,
    y: 0.12,
    z: 1.24,
    width: 2.72,
    depth: 2.08,
    shape: 'octagonal',
    waterColor: turquoise,
    copingColor: sandstoneWarm,
    basinColor: 0x165e6d,
    copingHeight: 0.14,
    seed: 2610,
  });
  // Stepped sandstone oasis bank slabs
  addBeveledBlock(stageGroups[0], 1.18, 0.1, 0.54, sandstone, 0.28, 0.16, 0.16, {
    bevel: 0.014,
    seed: 2612,
  });
  addBeveledBlock(stageGroups[0], 0.86, 0.08, 0.42, sandstoneWarm, -1.06, 0.15, 0.68, {
    bevel: 0.012,
    ry: 0.26,
    seed: 2613,
  });

  // Stage 1: Lower viaduct pier foundation plinths & rear canyon retaining shelf
  for (const [i, px] of [-1.92, -0.64, 0.64, 1.92].entries()) {
    addBeveledBlock(stageGroups[1], 0.62, 0.24, 1.22, terracotta, px, 0.24, viaductZ, {
      bevel: 0.025,
      seed: 2620 + i,
    });
    addBeveledBlock(stageGroups[1], 0.54, 0.12, 1.12, sandstoneWarm, px, 0.4, viaductZ, {
      bevel: 0.016,
      seed: 2625 + i,
    });
  }
  addBeveledBlock(stageGroups[1], 4.5, 0.18, 0.38, mesaDark, 0, 0.21, -1.32, {
    bevel: 0.02,
    seed: 2629,
  });

  // Stage 2: Rock-cut stone staircase climbing left abutment & oasis stone hearth ring
  addCarvedStairs(stageGroups[2], {
    steps: 8,
    width: 0.56,
    totalHeight: 2.0,
    totalDepth: 1.66,
    color: sandstone,
    cheekColor: sandstoneWarm,
    x: -1.94,
    y: 0.12,
    z: 0.56,
    seed: 2630,
  });
  // Stone-ringed desert campfire pit on the right oasis bank
  const fireX = 1.88;
  const fireZ = 1.48;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    addShaded(stageGroups[2], new THREE.DodecahedronGeometry(0.082, 0), mesaDark, {
      x: fireX + Math.cos(a) * 0.25,
      y: 0.18,
      z: fireZ + Math.sin(a) * 0.25,
      seed: 2635 + i,
    });
  }
  for (const ry of [0.42, -0.68]) {
    addShaded(stageGroups[2], new THREE.CylinderGeometry(0.034, 0.04, 0.36, 5), 0x5c3c28, {
      x: fireX,
      y: 0.2,
      z: fireZ,
      rz: Math.PI / 2 - 0.16,
      ry,
      seed: 2644,
    });
  }

  // Stage 3: Stepped battered stone buttresses & cutwater spurs along all 4 lower piers
  for (const [i, px] of [-1.92, -0.64, 0.64, 1.92].entries()) {
    for (const dir of [-1, 1]) {
      const spurZ = viaductZ + dir * 0.54;
      addBeveledBlock(stageGroups[3], 0.38, 0.78, 0.22, sandstoneWarm, px, 0.78, spurZ, {
        bevel: 0.018,
        seed: 2650 + i * 2 + (dir > 0 ? 1 : 0),
      });
      // Sloped triangular stone buttress weather-cap
      addShaded(stageGroups[3], new THREE.ConeGeometry(0.22, 0.26, 4), terracotta, {
        x: px,
        y: 1.28,
        z: spurZ,
        ry: Math.PI / 4,
        seed: 2660 + i * 2 + (dir > 0 ? 1 : 0),
      });
    }
  }

  // =========================================================================
  // STAGES 4..7 — COLOSSAL LOWER TRIPLE-ARCH VIADUCT & MID-TIER CORNICE
  // =========================================================================

  // Stage 4: Colossal lower triple-arch sandstone Roman viaduct
  addArchRow(stageGroups[4], {
    x: 0,
    y: 0.36,
    z: viaductZ,
    count: 3,
    bayWidth: 1.28,
    height: 1.72,
    depth: 0.88,
    archWidth: 0.88,
    archHeight: 1.38,
    style: 'round',
    color: sandstone,
    trimColor: sandstoneWarm,
    pierColor: terracotta,
    includeCornice: false,
    seed: 2670,
  });
  // Flanking solid abutment anchor blocks at left & right ends
  for (const ax of [-2.04, 2.04]) {
    addBeveledBlock(stageGroups[4], 0.32, 1.72, 0.92, sandstoneWarm, ax, 1.22, viaductZ, {
      bevel: 0.02,
      seed: 2678,
    });
  }

  // Stage 5: Carved terracotta spandrel medallions, keystones & impost moldings
  for (const ax of [-1.28, 0, 1.28]) {
    for (const fz of [viaductZ + 0.45, viaductZ - 0.45]) {
      addBeveledBlock(stageGroups[5], 0.16, 0.22, 0.1, terracotta, ax, 1.82, fz, {
        bevel: 0.012,
        seed: 2682,
      });
    }
  }
  for (const mx of [-0.64, 0.64]) {
    for (const mz of [viaductZ + 0.45, viaductZ - 0.45]) {
      addShaded(stageGroups[5], new THREE.CylinderGeometry(0.14, 0.14, 0.06, 8), terracotta, {
        x: mx,
        y: 1.74,
        z: mz,
        rx: Math.PI / 2,
        seed: 2685,
      });
    }
  }

  // Stage 6: Projecting corbelled mid-viaduct sandstone cornice & walkway stringcourse
  addBeveledBlock(stageGroups[6], 4.46, 0.14, 1.08, sandstoneWarm, 0, 2.15, viaductZ, {
    bevel: 0.02,
    seed: 2690,
  });
  addBeveledBlock(stageGroups[6], 4.34, 0.09, 0.98, terracotta, 0, 2.26, viaductZ, {
    bevel: 0.014,
    seed: 2691,
  });
  // Carved under-cornice dentil corbels along front & rear viaduct eaves
  for (let i = 0; i < 11; i++) {
    const cx = -2.0 + i * 0.4;
    for (const cz of [viaductZ + 0.48, viaductZ - 0.48]) {
      addBeveledBlock(stageGroups[6], 0.12, 0.09, 0.1, sandstoneLight, cx, 2.04, cz, {
        bevel: 0.008,
        seed: 2692 + i,
      });
    }
  }

  // Stage 7: Upper arcade continuous plinth & stepped tier pedestals
  addBeveledBlock(stageGroups[7], 4.24, 0.12, 0.78, sandstone, 0, 2.36, viaductZ, {
    bevel: 0.016,
    seed: 2700,
  });
  for (let i = 0; i <= 6; i++) {
    const px = -1.98 + i * 0.66;
    addBeveledBlock(stageGroups[7], 0.24, 0.16, 0.82, sandstoneWarm, px, 2.48, viaductZ, {
      bevel: 0.012,
      seed: 2701 + i,
    });
  }

  // =========================================================================
  // STAGES 8..11 — UPPER 6-ARCH ARCADE, CONDUIT CHANNEL & MESA WATCH-GATE
  // =========================================================================

  // Stage 8: Upper arcade tier of six smaller Roman arches!
  addArchRow(stageGroups[8], {
    x: 0,
    y: 2.46,
    z: viaductZ,
    count: 6,
    bayWidth: 0.66,
    height: 1.0,
    depth: 0.68,
    archWidth: 0.42,
    archHeight: 0.74,
    style: 'round',
    color: sandstoneLight,
    trimColor: sandstoneWarm,
    pierColor: terracotta,
    includeCornice: false,
    seed: 2710,
  });

  // Stage 9: Upper arcade cornice frieze, pilaster ribs & capstone deck
  addBeveledBlock(stageGroups[9], 4.38, 0.12, 0.88, sandstoneWarm, 0, 3.52, viaductZ, {
    bevel: 0.018,
    seed: 2720,
  });
  for (let i = 0; i <= 6; i++) {
    const px = -1.98 + i * 0.66;
    addBeveledBlock(stageGroups[9], 0.14, 0.96, 0.76, sandstone, px, 2.96, viaductZ, {
      bevel: 0.01,
      seed: 2721 + i,
    });
  }

  // Stage 10: Carved open stone water-channel conduit (specus) & overhanging sluice spout
  // Twin stone channel cheek walls
  addBeveledBlock(stageGroups[10], 4.36, 0.22, 0.14, terracotta, 0, 3.69, viaductZ + 0.34, {
    bevel: 0.016,
    seed: 2730,
  });
  addBeveledBlock(stageGroups[10], 4.36, 0.22, 0.14, terracotta, 0, 3.69, viaductZ - 0.34, {
    bevel: 0.016,
    seed: 2731,
  });
  // Recessed dark trough bed & shimmering turquoise flowing conduit water
  addShaded(stageGroups[10], new THREE.BoxGeometry(4.28, 0.06, 0.56), 0x1e6070, {
    y: 3.6,
    z: viaductZ,
    seed: 2732,
  });
  addShaded(stageGroups[10], new THREE.BoxGeometry(4.24, 0.09, 0.52), turquoise, {
    y: 3.67,
    z: viaductZ,
    roughness: 0.28,
    metalness: 0.16,
    seed: 2733,
  });
  // Carved projecting stone sluice gargoyle spout pouring toward the oasis
  addBeveledBlock(stageGroups[10], 0.56, 0.16, 0.52, sandstoneWarm, 0.24, 3.58, viaductZ + 0.56, {
    bevel: 0.016,
    seed: 2734,
  });
  addBeveledBlock(stageGroups[10], 0.36, 0.08, 0.44, turquoise, 0.24, 3.65, viaductZ + 0.56, {
    bevel: 0.008,
    roughness: 0.28,
    metalness: 0.15,
    seed: 2735,
  });

  // Stage 11: Flanking mesa watch-gate arch crowning the left abutment
  addArchFacade(stageGroups[11], {
    x: -1.84,
    y: 3.58,
    z: viaductZ,
    rotY: Math.PI / 2,
    width: 1.04,
    height: 1.24,
    depth: 0.46,
    archWidth: 0.52,
    archHeight: 0.88,
    style: 'round',
    color: sandstone,
    archivoltColor: sandstoneWarm,
    keystoneColor: mesaDark,
    seed: 2740,
  });
  // Stepped side buttress cheeks on watch-gate
  for (const gz of [viaductZ - 0.5, viaductZ + 0.5]) {
    addBeveledBlock(stageGroups[11], 0.52, 1.2, 0.16, sandstoneWarm, -1.84, 4.18, gz, {
      bevel: 0.014,
      seed: 2742,
    });
  }

  // =========================================================================
  // STAGES 12..15 — WATCH-GATE CROWN, SUNDIAL PAVILION & ARCHITECTURAL FINISHING
  // =========================================================================

  // Stage 12: Watch-gate stepped crown cornice & adobe-sandstone merlon crenellations
  addBeveledBlock(stageGroups[12], 0.62, 0.14, 1.22, terracotta, -1.84, 4.88, viaductZ, {
    bevel: 0.018,
    seed: 2746,
  });
  for (const cz of [viaductZ - 0.46, viaductZ, viaductZ + 0.46]) {
    addBeveledBlock(stageGroups[12], 0.4, 0.18, 0.22, mesaDark, -1.84, 5.04, cz, {
      bevel: 0.014,
      seed: 2748,
    });
  }
  // Twin bronze wall sconces flanking the watch-gate
  for (const sz of [viaductZ - 0.36, viaductZ + 0.36]) {
    addMesh(
      stageGroups[12],
      new THREE.CylinderGeometry(0.04, 0.025, 0.14, 6),
      brassMat,
      -1.56,
      4.44,
      sz,
    );
  }

  // Stage 13: Sunlit sundial pavilion crowning the right abutment (drum + 4 fluted columns)
  const pavX = 1.72;
  addShaded(stageGroups[13], new THREE.CylinderGeometry(0.58, 0.66, 0.18, 6), sandstone, {
    x: pavX,
    y: 3.68,
    z: viaductZ,
    seed: 2750,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    addFlutedColumn(
      stageGroups[13],
      pavX + Math.cos(a) * 0.44,
      3.76,
      viaductZ + Math.sin(a) * 0.44,
      {
        height: 0.78,
        radius: 0.068,
        shaftColor: sandstoneLight,
        trimColor: sandstoneWarm,
        capitalAccent: terracotta,
        seed: 2755 + i * 4,
      },
    );
  }

  // Stage 14: Sundial pavilion cornice canopy, brass zodiac ring & tall sculpted gnomon blade
  addShaded(stageGroups[14], new THREE.CylinderGeometry(0.62, 0.58, 0.12, 6), sandstoneWarm, {
    x: pavX,
    y: 4.58,
    z: viaductZ,
    seed: 2770,
  });
  addShaded(stageGroups[14], new THREE.ConeGeometry(0.54, 0.34, 6), terracotta, {
    x: pavX,
    y: 4.81,
    z: viaductZ,
    seed: 2771,
  });
  addMesh(stageGroups[14], new THREE.OctahedronGeometry(0.085, 0), brassMat, pavX, 5.04, viaductZ);
  // Central sundial table + brass dial ring + angled gnomon inside the open pavilion
  addShaded(stageGroups[14], new THREE.CylinderGeometry(0.28, 0.24, 0.22, 6), sandstoneLight, {
    x: pavX,
    y: 3.88,
    z: viaductZ,
    seed: 2772,
  });
  const dialRing = addMesh(
    stageGroups[14],
    new THREE.TorusGeometry(0.24, 0.02, 5, 12),
    brassMat,
    pavX,
    4.0,
    viaductZ,
  );
  dialRing.rotation.x = Math.PI / 2;
  const gnomonShape = new THREE.Shape();
  gnomonShape.moveTo(-0.18, 0);
  gnomonShape.lineTo(0.15, 0);
  gnomonShape.lineTo(0.06, 0.42);
  gnomonShape.closePath();
  const gnomonGeo = new THREE.ExtrudeGeometry(gnomonShape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 1,
  });
  gnomonGeo.translate(0, 0, -0.022);
  addShaded(stageGroups[14], gnomonGeo, mesaDark, {
    x: pavX,
    y: 3.98,
    z: viaductZ,
    ry: 0.45,
    seed: 2774,
  });

  // Stage 15: Finishing details — sculpted Roman amphorae & woven swallowtail canyon tapestries
  const ampGeo = loftProfile(
    [
      { y: 0, rx: 0.058, rz: 0.058 },
      { y: 0.14, rx: 0.125, rz: 0.125 },
      { y: 0.24, rx: 0.062, rz: 0.062 },
      { y: 0.3, rx: 0.09, rz: 0.09 },
    ],
    7,
  );
  addShaded(stageGroups[15], ampGeo, terracotta, { x: 2.28, y: 0.12, z: 1.18, seed: 2780 });
  addShaded(stageGroups[15], ampGeo.clone(), sandstoneWarm, {
    x: 2.44,
    y: 0.12,
    z: 0.96,
    seed: 2781,
  });

  const banners: THREE.Group[] = [];
  for (const [bx, col] of [
    [-1.28, bannerRed],
    [1.28, bannerCobalt],
  ] as const) {
    const bg = new THREE.Group();
    bg.position.set(bx, 1.72, viaductZ + 0.46);
    addMesh(bg, new THREE.CylinderGeometry(0.02, 0.02, 0.4, 5), brassMat, 0, 0, 0).rotation.z =
      Math.PI / 2;
    const clothShape = new THREE.Shape();
    clothShape.moveTo(-0.14, 0);
    clothShape.lineTo(0.14, 0);
    clothShape.lineTo(0.14, -0.72);
    clothShape.lineTo(0, -0.54);
    clothShape.lineTo(-0.14, -0.72);
    clothShape.closePath();
    const clothGeo = new THREE.ExtrudeGeometry(clothShape, { depth: 0.028, bevelEnabled: false });
    addShaded(bg, clothGeo, col, { z: -0.014, jitter: 0.03, seed: 2785 });
    stageGroups[15].add(bg);
    banners.push(bg);
  }

  // =========================================================================
  // EMBELLISHMENT [0] — LANDSCAPE & FLORA (Date Palms, Cacti, Agaves & Rocks)
  // =========================================================================

  addPalmTree(embellishmentGroups[0], 2.18, 0.12, 0.34, {
    scale: 0.94,
    height: 1.72,
    lean: 0.28,
    rotY: -0.8,
    leafColor: 0x3b8c58,
    highlightColor: 0x52a86b,
    seed: 2800,
  });
  addPalmTree(embellishmentGroups[0], -2.36, 0.12, 1.18, {
    scale: 0.78,
    height: 1.55,
    lean: 0.24,
    rotY: 0.7,
    leafColor: 0x368052,
    highlightColor: 0x4d9c66,
    seed: 2808,
  });
  addCactusProp(embellishmentGroups[0], -2.56, 0.12, -0.18, {
    scale: 0.72,
    rotY: 0.5,
    style: 'saguaro',
    seed: 2816,
  });
  addCactusProp(embellishmentGroups[0], 2.52, 0.12, -0.92, {
    scale: 0.85,
    rotY: -0.4,
    style: 'prickly',
    seed: 2822,
  });
  addDesertAgave(embellishmentGroups[0], -1.48, 0.12, 1.62, 0.9, 0x3b8a70, 2830);
  addDesertAgave(embellishmentGroups[0], 1.58, 0.12, 1.98, 0.78, 0x327d65, 2836);

  // Sculpted weathered canyon oasis boulders
  for (const [i, bx, bz, r] of [
    [0, -1.12, 1.96, 0.24],
    [1, 1.72, 0.56, 0.21],
    [2, 2.38, -0.12, 0.28],
    [3, -2.26, -1.26, 0.26],
  ] as const) {
    const rock = displaceWatertight(new THREE.DodecahedronGeometry(r, 0), {
      ampX: r * 0.25,
      ampY: r * 0.2,
      ampZ: r * 0.25,
      seed: 2840 + i,
    });
    const m = addShaded(embellishmentGroups[0], rock, i % 2 === 0 ? terracotta : mesaDark, {
      x: bx,
      y: 0.12 + r * 0.35,
      z: bz,
      jitter: 0.05,
      seed: 2845 + i,
    });
    m.scale.y = 0.66;
  }

  // =========================================================================
  // EMBELLISHMENT [1] — ATMOSPHERIC LIGHT & BEAMS (Sun-Shafts & Campfire Glow)
  // =========================================================================

  const shaft1Data = createVolumetricBeam({
    topRadius: 0.3,
    bottomRadius: 1.05,
    height: 3.4,
    radialSegs: 12,
    color: 0xffd282,
    opacity: 0.13,
  });
  const shaft1 = addMesh(
    embellishmentGroups[1],
    shaft1Data.geometry,
    shaft1Data.material,
    -0.48,
    2.05,
    0.08,
    false,
    false,
  );
  shaft1.rotation.z = -0.34;

  const shaft2Data = createVolumetricBeam({
    topRadius: 0.22,
    bottomRadius: 0.82,
    height: 3.1,
    radialSegs: 10,
    color: 0xffb866,
    opacity: 0.1,
  });
  const shaft2 = addMesh(
    embellishmentGroups[1],
    shaft2Data.geometry,
    shaft2Data.material,
    0.82,
    1.9,
    0.04,
    false,
    false,
  );
  shaft2.rotation.z = -0.34;

  // Oasis campfire flame core & soft additive ember halo
  const fireFlame = addMesh(
    embellishmentGroups[1],
    new THREE.OctahedronGeometry(0.16, 0),
    emissiveGlow(0xff8e3a, 1.45),
    fireX,
    0.37,
    fireZ,
    false,
    false,
  );
  fireFlame.scale.set(0.84, 1.38, 0.84);
  const fireHalo = addMesh(
    embellishmentGroups[1],
    new THREE.IcosahedronGeometry(0.36, 0),
    new THREE.MeshBasicMaterial({
      color: 0xff9e48,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    fireX,
    0.38,
    fireZ,
    false,
    false,
  );

  // =========================================================================
  // EMBELLISHMENT [2] — LIVING MOTION (Cascading Waterfall, Splash Ripple & Mist)
  // =========================================================================

  const waterMat = matte(0x35b8cc, 0.3, 0.14);
  const foamMat = matte(0xe4f9fb, 0.86, 0);
  const waterStrips: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const strip = addMesh(
      embellishmentGroups[2],
      new THREE.BoxGeometry(0.42 - (i % 2) * 0.1, 0.36, 0.12),
      i % 3 === 0 ? foamMat : waterMat,
      0.24 + ((i % 3) - 1) * 0.04,
      3.5 - i * 0.32,
      0.08 + i * 0.11,
      false,
      false,
    );
    strip.userData = { idx: i };
    waterStrips.push(strip);
  }

  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xe2f9fc,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const splashRipple = addMesh(
    embellishmentGroups[2],
    new THREE.RingGeometry(0.24, 0.38, 12),
    rippleMat,
    0.24,
    0.24,
    1.12,
    false,
    false,
  );
  splashRipple.rotation.x = -Math.PI / 2;

  const mistPuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const puffGeo = displaceWatertight(new THREE.IcosahedronGeometry(0.14, 0), {
      ampX: 0.035,
      ampY: 0.025,
      ampZ: 0.035,
      seed: 2860 + i,
    });
    const m = addShaded(embellishmentGroups[2], puffGeo, 0xe8fafc, {
      x: 0.24 + (i - 2.5) * 0.18,
      y: 0.26,
      z: 1.12,
      roughness: 0.94,
      metalness: 0,
      castShadow: false,
      receiveShadow: false,
      seed: 2868 + i,
    });
    m.userData = { idx: i };
    mistPuffs.push(m);
  }

  // =========================================================================
  // EMBELLISHMENT [3] — RADIANT CROWN (Dusk Canyon Clouds, Motes & Birds)
  // =========================================================================

  addSculptedCloud(embellishmentGroups[3], -2.65, 4.95, -1.35, 0.84, 0xfce6d4, 2880);
  addSculptedCloud(embellishmentGroups[3], 2.75, 4.45, -1.15, 0.72, 0xf8d9c0, 2885);
  const motes = addGoldenMotes(embellishmentGroups[3], 14, 0xffbe66, 3.2, 0.7, 4.9);
  const birds = addCirclingBirds(embellishmentGroups[3], {
    x: 0,
    y: 5.35,
    z: -0.2,
    count: 4,
    orbitRadius: 2.55,
    color: 0xf7e8d6,
    wingSpan: 0.28,
    seed: 2892,
  });

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      // Cascading aqueduct waterfall from upper channel down to turquoise oasis
      for (let i = 0; i < waterStrips.length; i++) {
        const w = waterStrips[i];
        const flow = (elapsed * 1.38 + i / waterStrips.length) % 1;
        w.position.y = 3.55 - flow * 3.3;
        w.position.z = 0.06 + flow * 1.06;
        w.scale.y = 0.72 + Math.sin(flow * Math.PI) * 0.52;
      }

      const rippleCycle = (elapsed * 0.95) % 1;
      splashRipple.scale.setScalar(0.85 + rippleCycle * 1.05);
      rippleMat.opacity = (1 - rippleCycle) * 0.5;

      for (let i = 0; i < mistPuffs.length; i++) {
        const m = mistPuffs[i];
        const cycle = (elapsed * 0.76 + i * 0.165) % 1;
        m.position.y = 0.24 + cycle * 0.58;
        m.scale.setScalar((1 - cycle) * 1.08);
      }

      for (let i = 0; i < banners.length; i++) {
        banners[i].rotation.x = Math.sin(elapsed * 2.1 + i * 1.6) * 0.11 + 0.05;
      }

      // Campfire flicker & sun-shaft shimmer
      fireFlame.scale.set(0.84, 1.24 + Math.sin(elapsed * 7.0) * 0.22, 0.84);
      fireFlame.rotation.y = elapsed * 2.1;
      fireHalo.scale.setScalar(0.95 + Math.sin(elapsed * 6.4) * 0.1);
      shaft1Data.material.opacity = 0.11 + Math.sin(elapsed * 1.3) * 0.025;
      shaft2Data.material.opacity = 0.085 + Math.sin(elapsed * 1.3 + 1.1) * 0.02;

      // Crown motes & circling canyon swifts
      for (const m of motes) {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(elapsed * d.speed + d.phase) * 0.22;
      }
      birds.rotation.y = elapsed * 0.28;
      for (const b of birds.children) {
        const d = b.userData as {
          leftWing?: THREE.Object3D;
          rightWing?: THREE.Object3D;
          phase?: number;
          baseY?: number;
        };
        const flap = Math.sin(elapsed * 5.2 + (d.phase ?? 0)) * 0.34;
        if (d.leftWing) d.leftWing.rotation.z = -0.2 + flap;
        if (d.rightWing) d.rightWing.rotation.z = 0.2 - flap;
        if (d.baseY !== undefined) {
          b.position.y = d.baseY + Math.sin(elapsed * 1.6 + (d.phase ?? 0)) * 0.1;
        }
      }

      const isLit = structuralStage >= 8 || embellishmentTier >= 2;
      if (!isLit) {
        hearthLight.intensity = 0;
      } else {
        const tierBoost = embellishmentTier >= 2 ? 0.3 : 0;
        hearthLight.intensity = 1.05 + tierBoost + Math.sin(elapsed * 5.6) * 0.16;
      }
    },
  };
}
