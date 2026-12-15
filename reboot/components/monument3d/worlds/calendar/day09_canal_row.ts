import * as THREE from 'three';
import {
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBoat,
  addBridgeArch,
  addCarvedStairs,
  addCirclingBirds,
  addDriftingParticles,
  addGabledRoof,
  addMesh,
  addSculptedBroadTree,
  addSculptedCloud,
  addShaded,
  addSteppedGable,
  addWindow,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { displaceWatertight, loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * Day 09 — Gabled Canal Houses
 * 17th-C. Dutch Stepped-Gable Merchant Row & Stone Bridge: quiet canal waterway & brick quay
 * island, single-arch cobblestone canal bridge, three joined narrow merchant houses (brick red,
 * slate green, warm ochre) with cream-mullioned windows, painted shutters, raised stoops,
 * stepped / bell / neck Dutch gables, projecting hoisting beams & moored canal skiff.
 */
export function buildDay09CanalRow(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xe3eef5,
      goldenBg: 0xf7dec5,
      twilightBg: 0x1a263d,
      darkBg: 0x0f1728,
      sunColor: 0xfff6e8,
      hemiSky: 0xe1f0fa,
      hemiGround: 0x45636b,
    },
    {
      color: 0xffc864,
      intensity: 0,
      distance: 8.2,
      decay: 1.5,
      x: 0.1,
      y: 2.15,
      z: 0.85,
    },
  );

  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  // 17th-century Dutch Golden Age palette
  const canalWater = 0x2c7d8c;
  const quayBrick = 0x8f5d4b;
  const cobbleStone = 0x9b9387;
  const bedrock = 0x564e4a;
  const brickRed = 0xa94436;
  const slateGreen = 0x3e675b;
  const warmOchre = 0xc98c42;
  const creamTrim = 0xf4ecdc;
  const roofSlate = 0x434d5c;
  const roofClay = 0x924534;
  const timberDark = 0x362a24;
  const iron = 0x262e38;
  const shutterForest = 0x285c44;
  const shutterBurgundy = 0x7a2c34;
  const shutterNavy = 0x2a4468;

  // --- ISLAND: Brick Quay Floating Island Sliced by a Quiet Dutch Canal Strip ---
  const underRock = loftProfile(
    [
      { y: -1.78, rx: 0.44, rz: 0.42 },
      { y: -1.12, rx: 1.85, rz: 1.75 },
      { y: -0.48, rx: 3.18, rz: 3.05 },
      { y: -0.14, rx: 3.48, rz: 3.32 },
    ],
    10,
    { angleOffset: 0.25 },
  );
  displaceWatertight(underRock, {
    radialAmp: 0.22,
    ampY: 0.06,
    seed: 901,
    mask: (_x, y) => (y > -0.2 ? 0.14 : 1),
  });
  addShaded(islandGroup, underRock, bedrock, { jitter: 0.055, aoBottom: 0.22, seed: 902 });

  // Main rear quay land slab (z from -2.65 to +0.88, top cleanly at y = +0.16)
  addBeveledBlock(islandGroup, 6.2, 0.34, 3.52, cobbleStone, 0, -0.01, -0.88, {
    bevel: 0.03,
    seed: 904,
  });
  // Opposite narrow foreground canal bank (z from +2.18 to +2.88)
  addBeveledBlock(islandGroup, 5.4, 0.34, 0.72, cobbleStone, 0, -0.01, 2.52, {
    bevel: 0.025,
    seed: 905,
  });
  // Recessed tranquil Dutch canal water strip between the two brick quays (z = +0.88..+2.18)
  const waterGeo = new THREE.BoxGeometry(6.05, 0.14, 1.38, 8, 1, 4);
  displaceWatertight(waterGeo, {
    ampY: 0.012,
    seed: 908,
    mask: (_x, y) => (y > 0 ? 1 : 0),
  });
  const canalWaterMesh = addShaded(islandGroup, waterGeo, canalWater, {
    y: -0.03,
    z: 1.53,
    roughness: 0.18,
    metalness: 0.22,
    jitter: 0.04,
    seed: 909,
    castShadow: false,
  });

  // --- BLUEPRINT: Three Joined Narrow Merchant Houses & Arched Canal Bridge ---
  addBlueprintBox(blueprintGroup, 1.24, 2.5, 1.86, -1.3, 1.44, -0.94, 0x3d73c4);
  addBlueprintBox(blueprintGroup, 1.18, 2.74, 1.9, -0.06, 1.56, -0.92, 0x3d73c4);
  addBlueprintBox(blueprintGroup, 1.22, 2.54, 1.84, 1.16, 1.46, -0.94, 0x3d73c4);
  addBlueprintCone(blueprintGroup, 0.68, 0.85, 4, -0.06, 3.36, -0.92, 0x3d73c4, Math.PI / 4);
  addBlueprintBox(blueprintGroup, 0.86, 0.56, 1.68, 1.96, 0.44, 1.52, 0x3d73c4);

  // =========================================================================
  // STAGES 0..3 — BRICK QUAYS, PAVING, STONE CANAL BRIDGE & RAISED STOOPS
  // =========================================================================

  // Stage 0: Brick canal embankment walls, stone coping & wooden mooring fenders
  addBeveledBlock(stageGroups[0], 6.18, 0.28, 0.16, quayBrick, 0, 0.04, 0.84, {
    bevel: 0.014,
    seed: 912,
  });
  addBeveledBlock(stageGroups[0], 6.22, 0.075, 0.22, creamTrim, 0, 0.19, 0.84, {
    bevel: 0.01,
    seed: 913,
  });
  addBeveledBlock(stageGroups[0], 5.38, 0.28, 0.16, quayBrick, 0, 0.04, 2.2, {
    bevel: 0.014,
    seed: 914,
  });
  addBeveledBlock(stageGroups[0], 5.42, 0.075, 0.22, creamTrim, 0, 0.19, 2.2, {
    bevel: 0.01,
    seed: 915,
  });
  // Timber mooring fender posts dipped into canal water
  for (const fx of [-2.45, -1.65, -0.82, 0.15]) {
    addShaded(stageGroups[0], new THREE.CylinderGeometry(0.042, 0.048, 0.44, 6), timberDark, {
      x: fx,
      y: 0.04,
      z: 0.94,
      seed: 918,
    });
  }

  // Stage 1: Cobblestone quay promenade & stepped brick foundation plinths for the 3 houses
  addBeveledBlock(stageGroups[1], 4.02, 0.12, 2.1, 0x7b746b, -0.06, 0.2, -0.94, {
    bevel: 0.015,
    seed: 922,
  });
  for (const [hx, hw, sd] of [
    [-1.3, 1.24, 924],
    [-0.06, 1.2, 925],
    [1.16, 1.22, 926],
  ]) {
    addBeveledBlock(stageGroups[1], hw, 0.24, 1.94, 0x6f6860, hx, 0.32, -0.94, {
      bevel: 0.014,
      seed: sd,
    });
  }

  // Stage 2: Single-arch cobblestone canal bridge spanning the canal on the right
  addBridgeArch(stageGroups[2], {
    x: 1.92,
    y: 0.14,
    z: 1.52,
    rotY: Math.PI / 2,
    span: 1.66,
    width: 0.78,
    archHeight: 0.44,
    style: 'stone',
    deckColor: quayBrick,
    railColor: iron,
    accentColor: 0xdba53e,
    steps: 9,
    seed: 930,
  });
  // Stone keystone crown accents on both bridge faces
  for (const bx of [1.53, 2.31]) {
    addBeveledBlock(stageGroups[2], 0.06, 0.14, 0.12, creamTrim, bx, 0.56, 1.52, {
      bevel: 0.008,
      seed: 932,
    });
  }

  // Stage 3: Raised Dutch stone entry stoops & wrought-iron stoop railings
  const ironMat = matte(iron, 0.6, 0.4);
  for (const [sx, sd] of [
    [-1.56, 936],
    [-0.32, 938],
    [0.9, 940],
  ]) {
    addCarvedStairs(stageGroups[3], {
      steps: 3,
      width: 0.36,
      totalHeight: 0.26,
      totalDepth: 0.34,
      color: 0xb7aea2,
      cheekColor: 0x877f75,
      x: sx,
      y: 0.18,
      z: 0.16,
      rotY: Math.PI,
      seed: sd,
    });
    // Wrought-iron stoop handrail posts
    for (const side of [-0.19, 0.19]) {
      addMesh(
        stageGroups[3],
        new THREE.CylinderGeometry(0.014, 0.014, 0.34, 4),
        ironMat,
        sx + side,
        0.44,
        0.26,
      );
      addMesh(
        stageGroups[3],
        new THREE.BoxGeometry(0.022, 0.022, 0.32),
        ironMat,
        sx + side,
        0.6,
        0.14,
      );
    }
  }

  // =========================================================================
  // STAGES 4..7 — THREE JOINED MERCHANT HOUSE FACADES & PARTY WALLS
  // =========================================================================

  // Stage 4: Left merchant house — Amsterdam clinker brick red (3 stories + recessed front door)
  addBeveledBlock(stageGroups[4], 1.22, 2.28, 1.84, brickRed, -1.3, 1.56, -0.94, {
    bevel: 0.02,
    seed: 944,
  });
  addBeveledBlock(stageGroups[4], 1.26, 0.09, 0.14, creamTrim, -1.3, 2.71, -0.01, {
    bevel: 0.01,
    seed: 945,
  });
  // Recessed paneled Dutch front door with cream pediment surround
  addBeveledBlock(stageGroups[4], 0.36, 0.62, 0.08, creamTrim, -1.56, 0.78, -0.01, {
    bevel: 0.008,
    seed: 946,
  });
  addBeveledBlock(stageGroups[4], 0.26, 0.54, 0.06, shutterForest, -1.56, 0.74, 0.02, {
    bevel: 0.006,
    seed: 947,
  });

  // Stage 5: Center merchant house — Dutch slate-sage green (tallest proud center facade)
  addBeveledBlock(stageGroups[5], 1.18, 2.52, 1.88, slateGreen, -0.06, 1.68, -0.92, {
    bevel: 0.02,
    seed: 950,
  });
  addBeveledBlock(stageGroups[5], 1.22, 0.095, 0.14, creamTrim, -0.06, 2.95, 0.02, {
    bevel: 0.01,
    seed: 951,
  });
  addBeveledBlock(stageGroups[5], 0.36, 0.66, 0.08, creamTrim, -0.32, 0.8, 0.02, {
    bevel: 0.008,
    seed: 952,
  });
  addBeveledBlock(stageGroups[5], 0.26, 0.56, 0.06, timberDark, -0.32, 0.76, 0.05, {
    bevel: 0.006,
    seed: 953,
  });

  // Stage 6: Right merchant house — Warm golden-ochre brick with warehouse basement doors
  addBeveledBlock(stageGroups[6], 1.22, 2.34, 1.82, warmOchre, 1.16, 1.59, -0.94, {
    bevel: 0.02,
    seed: 956,
  });
  addBeveledBlock(stageGroups[6], 1.26, 0.09, 0.14, creamTrim, 1.16, 2.77, -0.02, {
    bevel: 0.01,
    seed: 957,
  });
  addBeveledBlock(stageGroups[6], 0.36, 0.62, 0.08, creamTrim, 0.9, 0.78, -0.02, {
    bevel: 0.008,
    seed: 958,
  });
  addBeveledBlock(stageGroups[6], 0.26, 0.54, 0.06, shutterNavy, 0.9, 0.74, 0.01, {
    bevel: 0.006,
    seed: 959,
  });

  // Stage 7: Joined stone belt courses, vertical party pilasters & rear garden wall
  for (const px of [-1.91, -0.67, 0.54, 1.77]) {
    addBeveledBlock(stageGroups[7], 0.08, 2.38, 0.1, creamTrim, px, 1.58, -0.01, {
      bevel: 0.008,
      seed: 962,
    });
  }
  // Low brick rear courtyard garden wall framing the back of the row
  addBeveledBlock(stageGroups[7], 3.84, 0.52, 0.14, quayBrick, -0.06, 0.44, -2.32, {
    bevel: 0.014,
    seed: 966,
  });

  // =========================================================================
  // STAGES 8..11 — TALL CREAM-MULLIONED WINDOWS, SHUTTERS & FIRST TWO GABLES
  // =========================================================================

  /** Helper: unlit dark-glass Dutch multi-pane window with crisp cream mullions */
  const addDutchWindow = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    shutterColor?: number,
    seed = 970,
  ) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    // Deep reflective indigo-slate pane
    addMesh(
      wg,
      new THREE.BoxGeometry(w, h, 0.028),
      matte(0x2c3c4f, 0.32, 0.18),
      0,
      0,
      0,
      false,
      false,
    );
    const frameMat = matte(creamTrim, 0.84, 0.04);
    // Cream outer frame & sill + sandstone lintel
    addMesh(wg, new THREE.BoxGeometry(w + 0.07, 0.042, 0.065), frameMat, 0, -h / 2 - 0.02, 0.015);
    addMesh(wg, new THREE.BoxGeometry(w + 0.07, 0.045, 0.055), frameMat, 0, h / 2 + 0.02, 0.012);
    addMesh(wg, new THREE.BoxGeometry(0.03, h + 0.04, 0.045), frameMat, -w / 2 - 0.012, 0, 0.008);
    addMesh(wg, new THREE.BoxGeometry(0.03, h + 0.04, 0.045), frameMat, w / 2 + 0.012, 0, 0.008);
    // Fine Dutch 6-pane cream mullions
    addMesh(wg, new THREE.BoxGeometry(0.018, h, 0.038), frameMat, 0, 0, 0.008, false, false);
    addMesh(wg, new THREE.BoxGeometry(w, 0.018, 0.038), frameMat, 0, h * 0.16, 0.008, false, false);
    addMesh(
      wg,
      new THREE.BoxGeometry(w, 0.018, 0.038),
      frameMat,
      0,
      -h * 0.16,
      0.008,
      false,
      false,
    );

    if (shutterColor !== undefined) {
      for (const side of [-1, 1]) {
        addBeveledBlock(
          wg,
          w * 0.34,
          h * 0.96,
          0.03,
          shutterColor,
          side * (w * 0.5 + w * 0.21),
          0,
          0.016,
          { bevel: 0.004, seed: seed + side },
        );
      }
    }
    parent.add(wg);
  };

  // Stage 8: Tall cream-mullioned Dutch windows on Left (brick red) & Center (slate green) houses
  // Left house: parlor + 2nd + 3rd floor
  addDutchWindow(stageGroups[8], -1.02, 0.88, -0.01, 0.32, 0.52, shutterForest, 972);
  addDutchWindow(stageGroups[8], -1.56, 1.62, -0.01, 0.28, 0.46, undefined, 974);
  addDutchWindow(stageGroups[8], -1.02, 1.62, -0.01, 0.28, 0.46, undefined, 975);
  addDutchWindow(stageGroups[8], -1.56, 2.3, -0.01, 0.26, 0.42, undefined, 976);
  addDutchWindow(stageGroups[8], -1.02, 2.3, -0.01, 0.26, 0.42, undefined, 977);
  // Center house: parlor + 2nd + 3rd floor
  addDutchWindow(stageGroups[8], 0.22, 0.9, 0.03, 0.32, 0.54, shutterBurgundy, 980);
  addDutchWindow(stageGroups[8], -0.32, 1.72, 0.03, 0.28, 0.48, undefined, 981);
  addDutchWindow(stageGroups[8], 0.22, 1.72, 0.03, 0.28, 0.48, undefined, 982);
  addDutchWindow(stageGroups[8], -0.32, 2.48, 0.03, 0.26, 0.44, undefined, 983);
  addDutchWindow(stageGroups[8], 0.22, 2.48, 0.03, 0.26, 0.44, undefined, 984);

  // Stage 9: Tall cream-mullioned windows & painted shutters on Right (warm ochre) house
  addDutchWindow(stageGroups[9], 1.44, 0.88, -0.02, 0.32, 0.52, shutterNavy, 988);
  addDutchWindow(stageGroups[9], 0.9, 1.65, -0.02, 0.28, 0.46, undefined, 989);
  addDutchWindow(stageGroups[9], 1.44, 1.65, -0.02, 0.28, 0.46, undefined, 990);
  addDutchWindow(stageGroups[9], 0.9, 2.36, -0.02, 0.26, 0.42, undefined, 991);
  addDutchWindow(stageGroups[9], 1.44, 2.36, -0.02, 0.26, 0.42, undefined, 992);

  // Stage 10: Left house — Authentic Dutch crow-stepped gable (`trapgevel`) with hoist beam
  addSteppedGable(stageGroups[10], {
    x: -1.3,
    y: 2.74,
    z: -0.08,
    width: 1.24,
    height: 1.04,
    depth: 0.22,
    steps: 4,
    style: 'stepped',
    wallColor: brickRed,
    trimColor: creamTrim,
    windowColor: 0xffd178,
    addHoistBeam: true,
    seed: 996,
  });

  // Stage 11: Center house — Authentic Dutch curved bell gable (`klokgevel`) with hoist beam
  addSteppedGable(stageGroups[11], {
    x: -0.06,
    y: 2.98,
    z: -0.04,
    width: 1.2,
    height: 1.12,
    depth: 0.22,
    style: 'bell',
    wallColor: slateGreen,
    trimColor: creamTrim,
    windowColor: 0xffd178,
    addHoistBeam: true,
    seed: 1002,
  });

  // =========================================================================
  // STAGES 12..15 — NECK GABLE, PITCHED ROOFS, HOIST HOOKS & CHIMNEYS
  // =========================================================================

  // Stage 12: Right house — Authentic Dutch neck gable (`halsgevel`) with hoist beam
  addSteppedGable(stageGroups[12], {
    x: 1.16,
    y: 2.8,
    z: -0.08,
    width: 1.24,
    height: 1.06,
    depth: 0.22,
    style: 'neck',
    wallColor: warmOchre,
    trimColor: creamTrim,
    windowColor: 0xffd178,
    addHoistBeam: true,
    seed: 1008,
  });

  // Stage 13: Steep pitched rear Dutch tile & slate roofs running back behind all 3 gables
  addGabledRoof(stageGroups[13], {
    x: -1.3,
    y: 2.7,
    z: -1.0,
    width: 1.2,
    depth: 1.66,
    height: 0.96,
    roofColor: roofSlate,
    bargeColor: timberDark,
    wallFillColor: brickRed,
    seed: 1012,
  });
  addGabledRoof(stageGroups[13], {
    x: -0.06,
    y: 2.94,
    z: -0.98,
    width: 1.16,
    depth: 1.7,
    height: 1.04,
    roofColor: roofClay,
    bargeColor: timberDark,
    wallFillColor: slateGreen,
    seed: 1014,
  });
  addGabledRoof(stageGroups[13], {
    x: 1.16,
    y: 2.76,
    z: -1.0,
    width: 1.2,
    depth: 1.64,
    height: 0.98,
    roofColor: roofSlate,
    bargeColor: timberDark,
    wallFillColor: warmOchre,
    seed: 1016,
  });

  // Stage 14: Iron hoisting pulley hooks, stone gable crest dates & rear dormer
  for (const [hx, hy, hz] of [
    [-1.3, 3.55, 0.24],
    [-0.06, 3.86, 0.28],
    [1.16, 3.63, 0.24],
  ]) {
    addMesh(stageGroups[14], new THREE.TorusGeometry(0.042, 0.012, 4, 8), ironMat, hx, hy, hz);
    addMesh(
      stageGroups[14],
      new THREE.CylinderGeometry(0.008, 0.008, 0.14, 4),
      ironMat,
      hx,
      hy - 0.08,
      hz,
    );
  }

  // Stage 15: Tall brick rooftop chimney stacks with terracotta pots & cast-iron bridge lamp post
  for (const [cx, cy, cz, sd] of [
    [-1.62, 3.56, -1.26, 1020],
    [0.24, 3.88, -1.32, 1022],
    [1.46, 3.64, -1.22, 1024],
  ]) {
    addBeveledBlock(stageGroups[15], 0.24, 0.68, 0.24, quayBrick, cx, cy, cz, {
      bevel: 0.014,
      seed: sd,
    });
    addBeveledBlock(stageGroups[15], 0.3, 0.075, 0.3, creamTrim, cx, cy + 0.36, cz, {
      bevel: 0.008,
      seed: sd + 1,
    });
    addShaded(stageGroups[15], new THREE.CylinderGeometry(0.048, 0.06, 0.14, 6), roofClay, {
      x: cx,
      y: cy + 0.45,
      z: cz,
      seed: sd + 2,
    });
  }
  // Ornate cast-iron Dutch streetlamp standard beside the canal bridge
  addShaded(stageGroups[15], new THREE.CylinderGeometry(0.032, 0.056, 0.28, 6), iron, {
    x: 1.24,
    y: 0.36,
    z: 0.72,
    seed: 1028,
  });
  addShaded(stageGroups[15], new THREE.CylinderGeometry(0.022, 0.03, 1.08, 6), iron, {
    x: 1.24,
    y: 1.0,
    z: 0.72,
    seed: 1029,
  });
  addShaded(stageGroups[15], new THREE.ConeGeometry(0.11, 0.11, 6), iron, {
    x: 1.24,
    y: 1.72,
    z: 0.72,
    seed: 1030,
  });

  // =========================================================================
  // EMBELLISHMENT [0] — LANDSCAPE: CANAL SKIFF, QUAY ELM, GERANIUMS & BOLLARDS
  // =========================================================================
  const skiff = addBoat(embellishmentGroups[0], {
    x: -0.78,
    y: 0.02,
    z: 1.56,
    rotY: 0.08,
    length: 1.24,
    style: 'skiff',
    hullColor: 0x7b4e34,
    trimColor: creamTrim,
    seed: 1035,
  });
  // Leafy Dutch canal-side elm tree on the left brick quay
  addSculptedBroadTree(embellishmentGroups[0], -2.42, 0.18, 0.22, 0x3b7d4e, 1.05, {
    highlightColor: 0x5c9e64,
    trunkColor: 0x5d4232,
    leanZ: 0.12,
    seed: 1040,
  });
  // Colorful geranium window-boxes along the ground-floor parlor sills
  for (const [bx, bz, col, sd] of [
    [-1.02, 0.04, 0xd94545, 1045],
    [0.22, 0.08, 0xe86b7a, 1047],
    [1.44, 0.03, 0xd94545, 1049],
  ]) {
    addBeveledBlock(embellishmentGroups[0], 0.34, 0.075, 0.09, timberDark, bx, 0.59, bz, {
      bevel: 0.006,
      seed: sd,
    });
    for (let f = -1; f <= 1; f++) {
      addShaded(embellishmentGroups[0], new THREE.DodecahedronGeometry(0.042, 0), col, {
        x: bx + f * 0.1,
        y: 0.65,
        z: bz + 0.01,
        seed: sd + 5 + f,
      });
    }
  }
  // Classic Amsterdam cast-iron quay bollards (`Amsterdammertjes`)
  for (const bx of [-1.92, -0.78, 0.38]) {
    addShaded(embellishmentGroups[0], new THREE.CylinderGeometry(0.035, 0.048, 0.28, 6), 0x592626, {
      x: bx,
      y: 0.34,
      z: 0.76,
      seed: 1055,
    });
  }

  // =========================================================================
  // EMBELLISHMENT [1] — ATMOSPHERIC LIGHT: PARLOR WINDOWS & BRIDGE STREETLAMP
  // =========================================================================
  for (const [wx, wy, wz, ww, wh] of [
    [-1.02, 0.88, 0.0, 0.28, 0.46],
    [-1.56, 1.62, 0.0, 0.24, 0.4],
    [0.22, 0.9, 0.04, 0.28, 0.48],
    [-0.32, 1.72, 0.04, 0.24, 0.42],
    [0.22, 1.72, 0.04, 0.24, 0.42],
    [1.44, 0.88, -0.01, 0.28, 0.46],
    [0.9, 1.65, -0.01, 0.24, 0.4],
  ]) {
    addWindow(embellishmentGroups[1], {
      x: wx,
      y: wy,
      z: wz,
      w: ww,
      h: wh,
      glowColor: 0xffcf6e,
      frameColor: creamTrim,
      mullions: true,
    });
  }
  // Glowing streetlamp lantern glass & warm downward cone pool on bridge quay
  addMesh(
    embellishmentGroups[1],
    new THREE.CylinderGeometry(0.072, 0.056, 0.16, 6),
    emissiveGlow(0xffd778, 1.45),
    1.24,
    1.59,
    0.72,
    false,
    false,
  );
  const lampCone = createVolumetricBeam({
    topRadius: 0.08,
    bottomRadius: 0.76,
    height: 1.45,
    radialSegs: 10,
    color: 0xffd274,
    opacity: 0.2,
  });
  addMesh(
    embellishmentGroups[1],
    lampCone.geometry,
    lampCone.material,
    1.24,
    0.86,
    0.72,
    false,
    false,
  );

  // =========================================================================
  // EMBELLISHMENT [2] — LIVING MOTION: CHIMNEY SMOKE PUFFS & CANAL WATER SHEEN
  // =========================================================================
  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0xf4f0ea,
    transparent: true,
    opacity: 0.6,
    roughness: 0.96,
    flatShading: true,
  });
  const smokeSpecs = [
    { x: -1.62, y: 4.1, z: -1.26, offset: 0 },
    { x: -1.62, y: 4.1, z: -1.26, offset: 0.5 },
    { x: 0.24, y: 4.42, z: -1.32, offset: 0.25 },
    { x: 0.24, y: 4.42, z: -1.32, offset: 0.75 },
    { x: 1.46, y: 4.18, z: -1.22, offset: 0.4 },
  ];
  const smokePuffs = smokeSpecs.map((sp) => ({
    ...sp,
    mesh: addMesh(
      embellishmentGroups[2],
      new THREE.IcosahedronGeometry(0.085, 0),
      smokeMat,
      sp.x,
      sp.y,
      sp.z,
      false,
      false,
    ),
  }));

  // Shimmering canal water specular ripple bars
  const sheenMat = new THREE.MeshBasicMaterial({
    color: 0xd8f5fa,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const waterSheens: { mesh: THREE.Mesh; baseX: number }[] = [];
  for (let i = 0; i < 4; i++) {
    const baseX = -1.85 + i * 0.88;
    const m = addMesh(
      embellishmentGroups[2],
      new THREE.BoxGeometry(0.55 - i * 0.06, 0.01, 0.045),
      sheenMat,
      baseX,
      0.055,
      1.32 + (i % 2) * 0.42,
      false,
      false,
    );
    waterSheens.push({ mesh: m, baseX });
  }

  // =========================================================================
  // EMBELLISHMENT [3] — RADIANT CROWN: DUTCH-MASTER CUMULUS CLOUDS & SWANS/BIRDS
  // =========================================================================
  const cloudL = addSculptedCloud(embellishmentGroups[3], -2.35, 4.75, -1.55, 0.88, 0xfaf7f2, 1060);
  const cloudR = addSculptedCloud(embellishmentGroups[3], 2.28, 4.48, -1.68, 0.74, 0xfaf7f2, 1065);
  const birdsOrbit = addCirclingBirds(embellishmentGroups[3], {
    x: 0,
    y: 4.95,
    z: -0.4,
    count: 4,
    orbitRadius: 2.15,
    color: 0xfbf8f2,
    wingSpan: 0.32,
    seed: 1070,
  });
  const twilightMotes = addDriftingParticles(embellishmentGroups[3], {
    count: 12,
    kind: 'mote',
    colors: [0xffd478, 0xffe9b0],
    spread: 2.9,
    minY: 1.0,
    maxY: 4.8,
    size: 0.048,
    seed: 1075,
  });

  return {
    ...scaffold,
    animate: (t, structuralStage, embellishmentTier) => {
      // Gentle bobbing of moored wooden canal skiff & water shimmer
      canalWaterMesh.position.y = -0.03 + Math.sin(t * 1.4) * 0.012;
      skiff.position.y = 0.02 + Math.sin(t * 1.9) * 0.032;
      skiff.rotation.z = Math.sin(t * 1.55) * 0.048;
      skiff.rotation.x = Math.cos(t * 1.25) * 0.028;

      waterSheens.forEach((ws, idx) => {
        ws.mesh.position.x = ws.baseX + Math.sin(t * 1.2 + idx) * 0.08;
        ws.mesh.scale.x = 0.88 + Math.sin(t * 2.1 + idx * 1.3) * 0.18;
      });

      // Rising chimney smoke puffs
      smokePuffs.forEach((sp, idx) => {
        const cycle = (t * 0.36 + sp.offset) % 1;
        sp.mesh.position.set(
          sp.x + Math.sin(t * 1.1 + idx) * 0.07 + cycle * 0.24,
          sp.y + cycle * 0.92,
          sp.z - cycle * 0.14,
        );
        sp.mesh.scale.setScalar(0.55 + cycle * 0.95);
      });

      // Slow Dutch-master clouds & gliding white birds
      cloudL.position.x = -2.35 + Math.sin(t * 0.28) * 0.2;
      cloudR.position.x = 2.28 + Math.cos(t * 0.26) * 0.18;
      birdsOrbit.rotation.y = -t * 0.38;
      birdsOrbit.position.y = 4.95 + Math.sin(t * 1.1) * 0.12;
      birdsOrbit.children.forEach((bird) => {
        const lw = bird.userData.leftWing as THREE.Object3D | undefined;
        const rw = bird.userData.rightWing as THREE.Object3D | undefined;
        const phase = (bird.userData.phase as number | undefined) ?? 0;
        if (lw && rw) {
          const flap = Math.sin(t * 4.4 + phase) * 0.26 + 0.14;
          lw.rotation.z = -flap;
          rw.rotation.z = flap;
        }
      });

      twilightMotes.particles.forEach((pt) => {
        pt.mesh.position.y = pt.baseY + Math.sin(t * pt.speed + pt.phase) * 0.16;
        pt.mesh.rotation.y = t * pt.spinSpeed;
      });

      const isLit = structuralStage >= 8 || embellishmentTier >= 2;
      const tierBoost = embellishmentTier >= 2 ? 0.3 : 0;
      hearthLight.intensity = isLit ? 1.05 + tierBoost + Math.sin(t * 2.1) * 0.13 : 0;
    },
  };
}
