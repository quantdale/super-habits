import * as THREE from 'three';
import {
  addBalustrade,
  addBeveledBlock,
  addBlueprintBox,
  addCarvedStairs,
  addDriftingParticles,
  addGlowingLantern,
  addGoldenMotes,
  addMesh,
  addSculptedCloud,
  addSculptedPine,
  addShaded,
  addWindow,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { displaceWatertight } from '@/reboot/studio3d/sculptKit';

/**
 * Adds a snow-dusted alpine pine tree (sculpted pine + crisp white faceted snow caps on upper whorls).
 */
function addSnowDustedPine(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  scale = 1,
  seed = 3080,
): THREE.Group {
  const g = addSculptedPine(parent, x, y, z, scale, 0x265d46, seed);
  // Crisp faceted white snow caps resting over each whorl peak
  const snowCaps = [
    { y: 0.72, r: 0.44, h: 0.24 },
    { y: 1.06, r: 0.36, h: 0.22 },
    { y: 1.38, r: 0.27, h: 0.2 },
    { y: 1.66, r: 0.17, h: 0.18 },
  ];
  snowCaps.forEach((sc, i) => {
    const geo = new THREE.ConeGeometry(sc.r, sc.h, 7, 1);
    displaceWatertight(geo, {
      radialAmp: sc.r * 0.1,
      ampY: 0.02,
      seed: seed + 50 + i,
      mask: (_vx, vy) => (vy > sc.h * 0.2 ? 0 : 1),
    });
    addShaded(g, geo, 0xf2f7fc, {
      y: sc.y,
      ry: i * 0.55,
      roughness: 0.9,
      jitter: 0.02,
      seed: seed + 60 + i,
    });
  });
  return g;
}

/**
 * Adds a pair of classic Tyrolean red-and-white painted wooden shutters flanking a window.
 */
function addTyroleanShutters(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  rotY = 0,
  seed = 3040,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const shutterW = w * 0.44;
  for (const side of [-1, 1]) {
    const sx = side * (w * 0.5 + shutterW * 0.54);
    addBeveledBlock(g, shutterW, h, 0.036, 0xb83a30, sx, 0, 0.02, {
      bevel: 0.005,
      seed: seed + (side > 0 ? 1 : 0),
    });
    // Crisp white alpine diamond/chevron center accent painted on each shutter
    addBeveledBlock(g, shutterW * 0.52, h * 0.42, 0.044, 0xf5eee0, sx, 0, 0.022, {
      bevel: 0.004,
      rz: Math.PI / 4,
      seed: seed + 4 + (side > 0 ? 1 : 0),
    });
  }
  parent.add(g);
  return g;
}

/**
 * Day 30 — Glacier Timber Chalet (Swiss-Tyrolean Deep-Eave Timber Mountain Refuge, Zermatt)
 */
export function buildDay30AlpineChalet(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xe6f0fa,
      goldenBg: 0xf4dcc8,
      twilightBg: 0x162238,
      darkBg: 0x0d1526,
      sunColor: 0xfff4e0,
      hemiSky: 0xdceeff,
      hemiGround: 0x6f7f94,
    },
    {
      color: 0xffb24c,
      intensity: 0,
      distance: 7.5,
      decay: 1.5,
      x: 0.0,
      y: 1.85,
      z: 1.55,
    },
  );

  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  const snow = 0xf4f8fc;
  const snowShadow = 0xdce8f4;
  const granite = 0x7d8794;
  const graniteDark = 0x5c6672;
  const logHoney = 0x8f5b34;
  const plankWarm = 0xa86f42;
  const walnutBeam = 0x4e3220;
  const alpineRed = 0xb83a30;
  const creamTrim = 0xf5eee0;
  const slateRoof = 0x49535e;

  // Snow-mantled craggy granite alpine ledge island
  buildSculptedIsland(islandGroup, {
    topColor: snow,
    rimColor: granite,
    rockColor: 0x6c7888,
    deepRockColor: 0x4f5a68,
    radius: 3.45,
    depth: 1.98,
    sides: 11,
    cragginess: 0.28,
    seed: 3001,
  });

  // Sculpted snowbank drifts hugging the rocky mountain rim
  for (const [i, sx, sz, rx, rz] of [
    [0, -1.78, 1.56, 0.92, 0.56],
    [1, 1.84, 1.44, 0.84, 0.52],
    [2, -0.1, -2.05, 1.45, 0.65],
  ] as const) {
    const drift = displaceWatertight(new THREE.IcosahedronGeometry(0.65, 1), {
      ampX: 0.08,
      ampY: 0.06,
      ampZ: 0.08,
      seed: 3005 + i,
    });
    const m = addShaded(islandGroup, drift, snow, {
      x: sx,
      y: 0.14,
      z: sz,
      jitter: 0.018,
      seed: 3008 + i,
    });
    m.scale.set(rx, 0.24, rz);
  }

  // Blueprint wireframe matching the fieldstone base, chalet logs, balcony & deep-eave asymmetric roof + chimney
  addBlueprintBox(blueprintGroup, 2.74, 0.72, 2.38, 0, 0.48, -0.08, 0x6ca2d8);
  addBlueprintBox(blueprintGroup, 2.58, 1.98, 2.24, 0, 1.84, -0.08, 0x6ca2d8);
  addBlueprintBox(blueprintGroup, 3.85, 1.12, 3.22, -0.14, 3.36, -0.08, 0x6ca2d8);
  addBlueprintBox(blueprintGroup, 0.46, 3.92, 0.52, 1.44, 2.28, -0.42, 0x6ca2d8);

  const chaletZ = -0.08;

  // =========================================================================
  // STAGES 0..3 — FIELDSTONE FOUNDATION, PORCH STAIRS, LOG WALLS & WINDOWS
  // =========================================================================

  // Stage 0: Sturdy stacked-fieldstone snow-grade foundation & cellar timber door
  addBeveledBlock(stageGroups[0], 2.74, 0.72, 2.38, granite, 0, 0.48, chaletZ, {
    bevel: 0.032,
    seed: 3010,
  });
  // Projecting corner stacked-stone quoins around the fieldstone base
  for (const [qx, qz] of [
    [-1.36, chaletZ - 1.18],
    [1.36, chaletZ - 1.18],
    [-1.36, chaletZ + 1.18],
    [1.36, chaletZ + 1.18],
  ]) {
    for (let k = 0; k < 3; k++) {
      addBeveledBlock(stageGroups[0], 0.26, 0.18, 0.26, graniteDark, qx, 0.24 + k * 0.22, qz, {
        bevel: 0.014,
        seed: 3012 + k,
      });
    }
  }
  // Low cellar plank door set in the stone foundation
  addBeveledBlock(stageGroups[0], 0.46, 0.46, 0.08, walnutBeam, 0.68, 0.36, chaletZ + 1.18, {
    bevel: 0.008,
    seed: 3018,
  });

  // Stage 1: Stone porch landing, granite approach steps & timber porch columns
  addBeveledBlock(stageGroups[1], 2.94, 0.12, 0.72, graniteDark, 0, 0.82, chaletZ + 1.46, {
    bevel: 0.016,
    seed: 3020,
  });
  addCarvedStairs(stageGroups[1], {
    steps: 5,
    width: 0.92,
    totalHeight: 0.72,
    totalDepth: 0.76,
    color: granite,
    cheekColor: graniteDark,
    x: -0.34,
    y: 0.12,
    z: chaletZ + 2.1,
    seed: 3022,
  });
  // Heavy walnut porch support posts rising to carry the front gallery
  for (const px of [-1.34, -0.45, 0.45, 1.34]) {
    addBeveledBlock(stageGroups[1], 0.12, 1.06, 0.12, walnutBeam, px, 1.36, chaletZ + 1.72, {
      bevel: 0.012,
      seed: 3025,
    });
  }

  // Stage 2: Ground-floor dark-honey interlocking log-and-plank chalet walls + Blockbau corner log tails!
  for (let row = 0; row < 6; row++) {
    const ly = 0.93 + row * 0.17;
    const col = row % 2 === 0 ? logHoney : plankWarm;
    addBeveledBlock(stageGroups[2], 2.56, 0.165, 2.22, col, 0, ly, chaletZ, {
      bevel: 0.022,
      seed: 3030 + row,
    });
    // Interlocking notched log-corner tails jutting crisply past all 4 corners!
    for (const [cx, cz] of [
      [-1.36, chaletZ - 1.18],
      [1.36, chaletZ - 1.18],
      [-1.36, chaletZ + 1.18],
      [1.36, chaletZ + 1.18],
    ]) {
      addBeveledBlock(stageGroups[2], 0.24, 0.13, 0.13, walnutBeam, cx, ly, cz, {
        bevel: 0.012,
        seed: 3038 + row,
      });
    }
  }

  // Stage 3: Carved heavy timber front entry door & glowing multi-pane ground-floor windows
  addBeveledBlock(stageGroups[3], 0.56, 0.86, 0.1, walnutBeam, -0.34, 1.29, chaletZ + 1.12, {
    bevel: 0.012,
    seed: 3045,
  });
  addBeveledBlock(stageGroups[3], 0.44, 0.74, 0.12, logHoney, -0.34, 1.28, chaletZ + 1.13, {
    bevel: 0.008,
    seed: 3046,
  });
  // Multi-pane ground-floor windows on front, left, right & rear facades
  addWindow(stageGroups[3], {
    x: 0.58,
    y: 1.4,
    z: chaletZ + 1.12,
    w: 0.52,
    h: 0.44,
    glowColor: 0xffc966,
    frameColor: creamTrim,
    mullions: true,
  });
  addWindow(stageGroups[3], {
    x: -1.29,
    y: 1.4,
    z: chaletZ + 0.34,
    w: 0.48,
    h: 0.42,
    rotY: -Math.PI / 2,
    glowColor: 0xffc966,
    frameColor: creamTrim,
    mullions: true,
  });
  addWindow(stageGroups[3], {
    x: -1.29,
    y: 1.4,
    z: chaletZ - 0.42,
    w: 0.48,
    h: 0.42,
    rotY: -Math.PI / 2,
    glowColor: 0xffc966,
    frameColor: creamTrim,
    mullions: true,
  });
  addWindow(stageGroups[3], {
    x: 1.29,
    y: 1.4,
    z: chaletZ + 0.44,
    w: 0.48,
    h: 0.42,
    rotY: Math.PI / 2,
    glowColor: 0xffc966,
    frameColor: creamTrim,
    mullions: true,
  });

  // =========================================================================
  // STAGES 4..7 — TYROLEAN SHUTTERS, CANTILEVERED BALCONY & UPPER STORY
  // =========================================================================

  // Stage 4: Iconic red-and-white painted Tyrolean wooden shutters on all ground windows
  addTyroleanShutters(stageGroups[4], 0.58, 1.4, chaletZ + 1.12, 0.54, 0.44, 0, 3050);
  addTyroleanShutters(stageGroups[4], -1.29, 1.4, chaletZ + 0.34, 0.5, 0.42, -Math.PI / 2, 3056);
  addTyroleanShutters(stageGroups[4], -1.29, 1.4, chaletZ - 0.42, 0.5, 0.42, -Math.PI / 2, 3062);
  addTyroleanShutters(stageGroups[4], 1.29, 1.4, chaletZ + 0.44, 0.5, 0.42, Math.PI / 2, 3068);

  // Stage 5: Cantilevered heavy walnut floor-joist beams carrying the wrap-around balcony
  for (let i = -3; i <= 3; i++) {
    addBeveledBlock(stageGroups[5], 0.1, 0.14, 3.22, walnutBeam, i * 0.44, 1.92, chaletZ + 0.24, {
      bevel: 0.01,
      seed: 3075 + i + 3,
    });
  }
  for (let i = -2; i <= 2; i++) {
    addBeveledBlock(stageGroups[5], 3.36, 0.12, 0.1, walnutBeam, 0, 1.92, chaletZ + i * 0.48, {
      bevel: 0.01,
      seed: 3085 + i + 2,
    });
  }
  // Planked wrap-around balcony deck slab
  addBeveledBlock(stageGroups[5], 3.34, 0.08, 3.16, plankWarm, 0, 2.02, chaletZ + 0.22, {
    bevel: 0.012,
    seed: 3092,
  });

  // Stage 6: Upper-story larch timber walls, balcony French door & multi-pane upper windows with shutters
  for (let row = 0; row < 5; row++) {
    const ly = 2.15 + row * 0.17;
    addBeveledBlock(
      stageGroups[6],
      2.46,
      0.165,
      2.14,
      row % 2 === 0 ? plankWarm : logHoney,
      0,
      ly,
      chaletZ,
      { bevel: 0.02, seed: 3095 + row },
    );
  }
  // Upper front windows + French balcony door with red-and-white shutters
  addWindow(stageGroups[6], {
    x: -0.58,
    y: 2.52,
    z: chaletZ + 1.08,
    w: 0.48,
    h: 0.42,
    glowColor: 0xffcf70,
    frameColor: creamTrim,
    mullions: true,
  });
  addWindow(stageGroups[6], {
    x: 0.58,
    y: 2.52,
    z: chaletZ + 1.08,
    w: 0.48,
    h: 0.42,
    glowColor: 0xffcf70,
    frameColor: creamTrim,
    mullions: true,
  });
  addWindow(stageGroups[6], {
    x: 0,
    y: 2.46,
    z: chaletZ + 1.08,
    w: 0.36,
    h: 0.62,
    glowColor: 0xffc65c,
    frameColor: walnutBeam,
    mullions: true,
  });
  addTyroleanShutters(stageGroups[6], -0.58, 2.52, chaletZ + 1.08, 0.5, 0.42, 0, 3102);
  addTyroleanShutters(stageGroups[6], 0.58, 2.52, chaletZ + 1.08, 0.5, 0.42, 0, 3108);

  // Stage 7: Cantilevered wrap-around carved timber upper balcony balustrades & turned newel posts
  addBalustrade(stageGroups[7], {
    length: 3.3,
    height: 0.34,
    color: logHoney,
    trimColor: walnutBeam,
    x: 0,
    y: 2.06,
    z: chaletZ + 1.74,
    posts: 11,
    seed: 3115,
  });
  addBalustrade(stageGroups[7], {
    length: 3.04,
    height: 0.34,
    color: logHoney,
    trimColor: walnutBeam,
    x: -1.62,
    y: 2.06,
    z: chaletZ + 0.22,
    rotY: Math.PI / 2,
    posts: 10,
    seed: 3118,
  });
  addBalustrade(stageGroups[7], {
    length: 3.04,
    height: 0.34,
    color: logHoney,
    trimColor: walnutBeam,
    x: 1.62,
    y: 2.06,
    z: chaletZ + 0.22,
    rotY: Math.PI / 2,
    posts: 10,
    seed: 3121,
  });

  // =========================================================================
  // STAGES 8..11 — FLOWER BOXES, ATTIC GABLES, STONE CHIMNEY & EAVE BRACES
  // =========================================================================

  // Stage 8: Alpine wooden flower boxes overflowing with evergreen foliage & crimson geraniums
  const addFlowerBox = (
    parent: THREE.Object3D,
    fx: number,
    fy: number,
    fz: number,
    rotY = 0,
    seed = 3130,
  ) => {
    const fg = new THREE.Group();
    fg.position.set(fx, fy, fz);
    fg.rotation.y = rotY;
    addBeveledBlock(fg, 0.56, 0.12, 0.14, walnutBeam, 0, 0, 0, { bevel: 0.01, seed });
    for (let i = -2; i <= 2; i++) {
      addShaded(fg, new THREE.DodecahedronGeometry(0.065, 0), 0x2f7546, {
        x: i * 0.1,
        y: 0.09,
        z: 0,
        seed: seed + 10 + i,
      });
      if (i % 2 === 0) {
        addShaded(fg, new THREE.OctahedronGeometry(0.044, 0), alpineRed, {
          x: i * 0.1,
          y: 0.15,
          z: 0.02,
          seed: seed + 20 + i,
        });
      }
    }
    parent.add(fg);
  };
  addFlowerBox(stageGroups[8], -0.92, 2.38, chaletZ + 1.82, 0, 3130);
  addFlowerBox(stageGroups[8], 0.0, 2.38, chaletZ + 1.82, 0, 3138);
  addFlowerBox(stageGroups[8], 0.92, 2.38, chaletZ + 1.82, 0, 3146);
  addFlowerBox(stageGroups[8], -1.7, 2.38, chaletZ + 0.34, -Math.PI / 2, 3154);
  addFlowerBox(stageGroups[8], 1.7, 2.38, chaletZ + 0.34, Math.PI / 2, 3162);

  // Stage 9: Triangular timber front & rear attic gable walls with exposed trusses & attic diamond window
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-1.26, 0);
  gableShape.lineTo(1.26, 0);
  gableShape.lineTo(0, 1.08);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 2.12, bevelEnabled: false });
  gableGeo.translate(0, 0, -1.06);
  addShaded(stageGroups[9], gableGeo, plankWarm, {
    y: 2.92,
    z: chaletZ,
    jitter: 0.026,
    seed: 3170,
  });
  // Exposed dark walnut gable timber king-post & diagonal struts
  for (const gz of [chaletZ + 1.08, chaletZ - 1.08]) {
    addBeveledBlock(stageGroups[9], 0.11, 0.96, 0.08, walnutBeam, 0, 3.42, gz, {
      bevel: 0.008,
      seed: 3172,
    });
    addBeveledBlock(stageGroups[9], 2.48, 0.11, 0.08, walnutBeam, 0, 2.96, gz, {
      bevel: 0.008,
      seed: 3173,
    });
  }
  // Glowing high attic diamond window on front gable
  addWindow(stageGroups[9], {
    x: 0,
    y: 3.38,
    z: chaletZ + 1.1,
    w: 0.36,
    h: 0.36,
    glowColor: 0xffd274,
    frameColor: creamTrim,
    mullions: true,
  });

  // Stage 10: Heavy stacked-granite gable chimney rising cleanly past the right roof slope
  const chimX = 1.44;
  const chimZ = chaletZ - 0.38;
  addBeveledBlock(stageGroups[10], 0.56, 1.45, 0.58, granite, chimX, 0.84, chimZ, {
    bevel: 0.025,
    seed: 3180,
  });
  addBeveledBlock(stageGroups[10], 0.48, 1.68, 0.5, granite, chimX, 2.38, chimZ, {
    bevel: 0.022,
    seed: 3181,
  });
  addBeveledBlock(stageGroups[10], 0.44, 1.02, 0.44, graniteDark, chimX, 3.7, chimZ, {
    bevel: 0.02,
    seed: 3182,
  });
  // Chimney stone drip-collar & slate smoke cap
  addBeveledBlock(stageGroups[10], 0.56, 0.1, 0.56, granite, chimX, 4.24, chimZ, {
    bevel: 0.015,
    seed: 3183,
  });
  addBeveledBlock(stageGroups[10], 0.52, 0.07, 0.52, slateRoof, chimX, 4.44, chimZ, {
    bevel: 0.01,
    seed: 3184,
  });
  for (const [cx, cz] of [
    [-0.18, -0.18],
    [0.18, -0.18],
    [-0.18, 0.18],
    [0.18, 0.18],
  ]) {
    addBeveledBlock(stageGroups[10], 0.06, 0.18, 0.06, graniteDark, chimX + cx, 4.35, chimZ + cz, {
      bevel: 0.006,
      seed: 3185,
    });
  }

  // Stage 11: Massive projecting walnut roof purlins & diagonal timber knee-braces
  for (const [px, py] of [
    [-1.42, 2.86],
    [-0.78, 3.36],
    [0.78, 3.36],
    [1.42, 2.86],
    [0, 3.94],
  ] as const) {
    addBeveledBlock(stageGroups[11], 0.12, 0.13, 3.52, walnutBeam, px, py, chaletZ + 0.18, {
      bevel: 0.01,
      seed: 3190,
    });
  }
  // Curved/angled timber knee-braces supporting the deep front eave overhang
  for (const bx of [-1.22, 1.22]) {
    addBeveledBlock(stageGroups[11], 0.1, 0.1, 0.72, walnutBeam, bx, 2.68, chaletZ + 1.38, {
      bevel: 0.008,
      rx: -0.68,
      seed: 3195,
    });
  }

  // =========================================================================
  // STAGES 12..15 — BROAD DEEP-EAVE ASYMMETRIC CHALET ROOF, SNOWDRIFTS & FINIAL
  // =========================================================================

  // Stage 12: Broad low-slung deep-overhanging ASYMMETRIC pitched alpine chalet roof!
  // Left eave sweeps noticeably longer & lower over the side log shelter for authentic Swiss-Tyrolean character.
  const roofPeakY = 4.04;
  const roofDepth = 3.58;
  const roofCenterZ = chaletZ + 0.16;

  // Left deep extended roof slope (sweeps further left to cover firewood alcove)
  const leftSpanX = 2.28;
  const leftDropY = 1.44;
  const leftLen = Math.hypot(leftSpanX, leftDropY);
  const leftAngle = Math.atan2(leftDropY, leftSpanX);
  addBeveledBlock(
    stageGroups[12],
    leftLen,
    0.11,
    roofDepth,
    slateRoof,
    -leftSpanX * 0.48,
    roofPeakY - leftDropY * 0.48,
    roofCenterZ,
    { bevel: 0.016, rz: leftAngle, seed: 3200 },
  );

  // Right broad overhanging roof slope
  const rightSpanX = 1.88;
  const rightDropY = 1.18;
  const rightLen = Math.hypot(rightSpanX, rightDropY);
  const rightAngle = Math.atan2(rightDropY, rightSpanX);
  addBeveledBlock(
    stageGroups[12],
    rightLen,
    0.11,
    roofDepth,
    slateRoof,
    rightSpanX * 0.48,
    roofPeakY - rightDropY * 0.48,
    roofCenterZ,
    { bevel: 0.016, rz: -rightAngle, seed: 3201 },
  );

  // Carved walnut bargeboards framing front & rear gable eaves
  for (const bz of [roofCenterZ + roofDepth * 0.5 + 0.01, roofCenterZ - roofDepth * 0.5 - 0.01]) {
    addBeveledBlock(
      stageGroups[12],
      leftLen + 0.05,
      0.13,
      0.06,
      walnutBeam,
      -leftSpanX * 0.48,
      roofPeakY - leftDropY * 0.48,
      bz,
      { bevel: 0.008, rz: leftAngle, seed: 3204 },
    );
    addBeveledBlock(
      stageGroups[12],
      rightLen + 0.05,
      0.13,
      0.06,
      walnutBeam,
      rightSpanX * 0.48,
      roofPeakY - rightDropY * 0.48,
      bz,
      { bevel: 0.008, rz: -rightAngle, seed: 3205 },
    );
  }
  // Support timber posts under the extended left-side alpine eave overhang
  for (const pz of [chaletZ - 0.85, chaletZ + 0.92]) {
    addBeveledBlock(stageGroups[12], 0.12, 2.48, 0.12, walnutBeam, -2.02, 1.36, pz, {
      bevel: 0.012,
      seed: 3208,
    });
  }

  // Stage 13: Crisp faceted alpine snowdrifts blanketing the chalet roof, chimney & hanging icicles!
  const leftSnowGeo = new THREE.BoxGeometry(leftLen * 1.02, 0.19, roofDepth * 1.02, 5, 1, 6);
  displaceWatertight(leftSnowGeo, {
    ampY: 0.045,
    ampX: 0.03,
    ampZ: 0.03,
    seed: 3212,
    mask: (_vx, vy) => (vy > 0 ? 1 : 0.25),
  });
  addShaded(stageGroups[13], leftSnowGeo, snow, {
    x: -leftSpanX * 0.48,
    y: roofPeakY - leftDropY * 0.48 + 0.14,
    z: roofCenterZ,
    rz: leftAngle,
    roughness: 0.9,
    jitter: 0.02,
    seed: 3214,
  });

  const rightSnowGeo = new THREE.BoxGeometry(rightLen * 1.02, 0.18, roofDepth * 1.02, 5, 1, 6);
  displaceWatertight(rightSnowGeo, {
    ampY: 0.045,
    ampX: 0.03,
    ampZ: 0.03,
    seed: 3216,
    mask: (_vx, vy) => (vy > 0 ? 1 : 0.25),
  });
  addShaded(stageGroups[13], rightSnowGeo, snow, {
    x: rightSpanX * 0.48,
    y: roofPeakY - rightDropY * 0.48 + 0.14,
    z: roofCenterZ,
    rz: -rightAngle,
    roughness: 0.9,
    jitter: 0.02,
    seed: 3218,
  });

  // Soft snow cap cushion on the stone chimney & translucent icy teeth along lower eaves
  addBeveledBlock(stageGroups[13], 0.56, 0.09, 0.56, snow, chimX, 4.52, chimZ, {
    bevel: 0.025,
    seed: 3220,
  });
  const icicleMat = matte(0xcce8ff, 0.22, 0.12);
  for (let i = 0; i < 6; i++) {
    const iz = roofCenterZ - 1.3 + i * 0.52;
    addMesh(
      stageGroups[13],
      new THREE.ConeGeometry(0.028, 0.18 + (i % 3) * 0.06, 4),
      icicleMat,
      -leftSpanX * 0.96,
      roofPeakY - leftDropY - 0.06,
      iz,
      false,
      false,
    ).rotation.x = Math.PI;
  }

  // Stage 14: Heavy ridge beam, snow-guard timber logs (Schneefang) & carved Tyrolean gable finial
  addBeveledBlock(
    stageGroups[14],
    0.16,
    0.16,
    roofDepth + 0.22,
    walnutBeam,
    0,
    roofPeakY + 0.14,
    roofCenterZ,
    {
      bevel: 0.018,
      seed: 3225,
    },
  );
  // Traditional alpine snow-guard timber logs resting across lower roof eaves
  addShaded(
    stageGroups[14],
    new THREE.CylinderGeometry(0.052, 0.052, roofDepth * 0.9, 6),
    walnutBeam,
    {
      x: -leftSpanX * 0.78,
      y: roofPeakY - leftDropY * 0.76 + 0.24,
      z: roofCenterZ,
      rx: Math.PI / 2,
      seed: 3227,
    },
  );
  addShaded(
    stageGroups[14],
    new THREE.CylinderGeometry(0.052, 0.052, roofDepth * 0.9, 6),
    walnutBeam,
    {
      x: rightSpanX * 0.74,
      y: roofPeakY - rightDropY * 0.72 + 0.24,
      z: roofCenterZ,
      rx: Math.PI / 2,
      seed: 3228,
    },
  );
  // Carved timber Tyrolean crossed gable finial rising proudly at the front roof peak
  const finZ = roofCenterZ + roofDepth * 0.5 + 0.05;
  addBeveledBlock(stageGroups[14], 0.08, 0.58, 0.08, walnutBeam, 0, roofPeakY + 0.42, finZ, {
    bevel: 0.008,
    seed: 3230,
  });
  addBeveledBlock(stageGroups[14], 0.34, 0.075, 0.06, creamTrim, 0, roofPeakY + 0.54, finZ, {
    bevel: 0.008,
    seed: 3231,
  });
  addShaded(stageGroups[14], new THREE.OctahedronGeometry(0.07, 0), alpineRed, {
    x: 0,
    y: roofPeakY + 0.74,
    z: finZ,
    seed: 3232,
  });

  // Stage 15: Mountain refuge porch details — timber porch bench, alpine bell & hanging lantern bracket
  addBeveledBlock(stageGroups[15], 0.76, 0.12, 0.26, plankWarm, 0.74, 0.96, chaletZ + 1.56, {
    bevel: 0.012,
    seed: 3236,
  });
  for (const bx of [0.46, 1.02]) {
    addBeveledBlock(stageGroups[15], 0.08, 0.18, 0.22, walnutBeam, bx, 0.88, chaletZ + 1.56, {
      bevel: 0.008,
      seed: 3237,
    });
  }
  // Wrought-iron porch lantern bracket next to the entry door
  addBeveledBlock(stageGroups[15], 0.04, 0.04, 0.24, graniteDark, -0.84, 1.72, chaletZ + 1.24, {
    bevel: 0.004,
    seed: 3239,
  });

  // =========================================================================
  // EMBELLISHMENT [0] — LANDSCAPE (Snow-Dusted Pines, Birch Firewood, Skis & Rocks)
  // =========================================================================

  addSnowDustedPine(embellishmentGroups[0], -2.42, 0.12, -1.28, 1.02, 3250);
  addSnowDustedPine(embellishmentGroups[0], -2.62, 0.12, 0.88, 0.86, 3260);
  addSnowDustedPine(embellishmentGroups[0], 2.48, 0.12, -1.12, 0.94, 3270);
  addSnowDustedPine(embellishmentGroups[0], 2.38, 0.12, 1.18, 0.78, 3280);

  // Neatly stacked split birch firewood pile tucked dry beneath the extended left roof overhang!
  const woodX = -1.78;
  for (let row = 0; row < 4; row++) {
    const count = 4 - Math.floor(row / 2);
    for (let k = 0; k < count; k++) {
      const wz = chaletZ - 0.35 + k * 0.16 + (row % 2) * 0.07;
      addShaded(
        embellishmentGroups[0],
        new THREE.CylinderGeometry(0.062, 0.064, 0.42, 6),
        k % 2 === 0 ? 0xeae2d2 : 0xcfb898,
        {
          x: woodX,
          y: 0.18 + row * 0.11,
          z: wz,
          rz: Math.PI / 2,
          seed: 3290 + row * 5 + k,
        },
      );
    }
  }

  // Pair of classic carved wooden skis & poles leaning against the chalet porch!
  for (const [i, sx] of [0.16, 0.28].entries()) {
    addBeveledBlock(
      embellishmentGroups[0],
      0.065,
      1.18,
      0.025,
      i === 0 ? alpineRed : logHoney,
      sx,
      0.68,
      chaletZ + 1.88,
      {
        bevel: 0.005,
        rx: -0.24,
        rz: 0.06,
        seed: 3310 + i,
      },
    );
  }
  addMesh(
    embellishmentGroups[0],
    new THREE.CylinderGeometry(0.012, 0.012, 0.98, 4),
    matte(walnutBeam, 0.85, 0.05),
    0.38,
    0.58,
    chaletZ + 1.88,
  ).rotation.x = -0.24;

  // Mossy snow-dusted granite stepping boulders leading up to the porch stairs
  for (const [i, rx, rz, rad] of [
    [0, -0.34, 2.52, 0.22],
    [1, -0.82, 2.34, 0.19],
    [2, 1.24, 2.08, 0.24],
  ] as const) {
    const bGeo = displaceWatertight(new THREE.DodecahedronGeometry(rad, 0), {
      ampX: rad * 0.24,
      ampY: rad * 0.18,
      ampZ: rad * 0.24,
      seed: 3320 + i,
    });
    const bm = addShaded(embellishmentGroups[0], bGeo, i === 1 ? 0x5c7462 : granite, {
      x: rx,
      y: 0.12 + rad * 0.25,
      z: rz,
      seed: 3325 + i,
    });
    bm.scale.y = 0.56;
  }

  // =========================================================================
  // EMBELLISHMENT [1] — ATMOSPHERIC LIGHT (Cozy Amber Hearth Glow & Porch Lantern)
  // =========================================================================

  // Warm cozy golden amber light cones spilling from the front chalet windows onto the snow
  const glowBeam1 = createVolumetricBeam({
    topRadius: 0.24,
    bottomRadius: 0.92,
    height: 1.9,
    radialSegs: 10,
    color: 0xffb84d,
    opacity: 0.15,
  });
  const gb1 = addMesh(
    embellishmentGroups[1],
    glowBeam1.geometry,
    glowBeam1.material,
    0.58,
    1.15,
    chaletZ + 1.82,
    false,
    false,
  );
  gb1.rotation.x = 0.85;

  const glowBeam2 = createVolumetricBeam({
    topRadius: 0.22,
    bottomRadius: 0.82,
    height: 1.7,
    radialSegs: 10,
    color: 0xffc666,
    opacity: 0.13,
  });
  const gb2 = addMesh(
    embellishmentGroups[1],
    glowBeam2.geometry,
    glowBeam2.material,
    -0.58,
    2.18,
    chaletZ + 1.78,
    false,
    false,
  );
  gb2.rotation.x = 0.82;

  // Warm swinging brass porch lantern hanging beside the timber doorway
  const porchLantern = addGlowingLantern(embellishmentGroups[1], {
    x: -0.84,
    y: 1.72,
    z: chaletZ + 1.34,
    scale: 0.72,
    style: 'brass',
    color: 0xffbe54,
    frameColor: 0x3b2c24,
    cordLength: 0.14,
    seed: 3335,
  });

  // =========================================================================
  // EMBELLISHMENT [2] — LIVING MOTION (Falling Alpine Snowflakes & Chimney Smoke)
  // =========================================================================

  const snowfall = addDriftingParticles(embellishmentGroups[2], {
    count: 26,
    kind: 'snowflake',
    spread: 3.5,
    minY: 0.35,
    maxY: 5.2,
    size: 0.055,
    seed: 3340,
  });

  // Softly rising faceted wood-hearth smoke puffs curling up from the stone gable chimney
  const smokePuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const puffGeo = displaceWatertight(new THREE.IcosahedronGeometry(0.14 + (i % 2) * 0.03, 0), {
      ampX: 0.035,
      ampY: 0.03,
      ampZ: 0.035,
      seed: 3350 + i,
    });
    const puff = addShaded(embellishmentGroups[2], puffGeo, snowShadow, {
      x: chimX,
      y: 4.58 + i * 0.26,
      z: chimZ,
      roughness: 0.96,
      metalness: 0,
      castShadow: false,
      receiveShadow: false,
      seed: 3358 + i,
    });
    smokePuffs.push(puff);
  }

  // =========================================================================
  // EMBELLISHMENT [3] — RADIANT CROWN (Winter Starlight Motes & Twilight Alpine Clouds)
  // =========================================================================

  addSculptedCloud(embellishmentGroups[3], -2.65, 4.95, -1.55, 0.86, 0xeef5fc, 3370);
  addSculptedCloud(embellishmentGroups[3], 2.75, 4.55, -1.3, 0.76, 0xe2edf8, 3375);
  const starMotes = addGoldenMotes(embellishmentGroups[3], 16, 0xfff0c2, 3.4, 1.0, 5.4);

  // Subtle glowing alpine polar star hovering above the chalet ridge
  const northStar = addMesh(
    embellishmentGroups[3],
    new THREE.OctahedronGeometry(0.13, 0),
    emissiveGlow(0xfff4cc, 1.4),
    0,
    5.55,
    chaletZ - 0.35,
    false,
    false,
  );
  northStar.scale.set(0.75, 1.45, 0.75);

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      // Gently falling alpine snowflakes wrapping smoothly from peak sky to snowpack
      for (const p of snowfall.particles) {
        const spanY = 4.85;
        const fallen = (p.baseY - elapsed * (0.48 + p.speed * 0.32) - 0.35) % spanY;
        const wrappedY = 0.35 + ((fallen + spanY) % spanY);
        p.mesh.position.y = wrappedY;
        p.mesh.position.x = p.baseX + Math.sin(elapsed * 0.9 + p.phase) * 0.28;
        p.mesh.position.z = p.baseZ + Math.cos(elapsed * 0.75 + p.phase) * 0.24;
        p.mesh.rotation.y = elapsed * p.spinSpeed;
        p.mesh.rotation.x = elapsed * 0.8;
      }

      // Softly curling chimney hearth smoke puffs
      for (let i = 0; i < smokePuffs.length; i++) {
        const s = smokePuffs[i];
        const cycle = (elapsed * 0.36 + i / smokePuffs.length) % 1;
        s.position.y = 4.56 + cycle * 1.45;
        s.position.x = chimX + Math.sin(cycle * Math.PI * 2 + elapsed * 0.8) * 0.16 + cycle * 0.24;
        s.position.z = chimZ - cycle * 0.18;
        const sc = Math.sin(cycle * Math.PI) * 1.25;
        s.scale.setScalar(Math.max(0.05, sc));
      }

      // Cozy porch lantern sway & hearth window glow pulse
      porchLantern.rotation.z = Math.sin(elapsed * 1.65) * 0.09;
      glowBeam1.material.opacity = 0.13 + Math.sin(elapsed * 3.8) * 0.022;
      glowBeam2.material.opacity = 0.11 + Math.sin(elapsed * 3.8 + 0.8) * 0.018;

      // Winter starlight motes & polar star twinkle
      northStar.rotation.y = elapsed * 0.9;
      northStar.scale.setScalar(0.92 + Math.sin(elapsed * 2.6) * 0.12);
      for (const m of starMotes) {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(elapsed * d.speed + d.phase) * 0.2;
      }

      const isLit = structuralStage >= 8 || embellishmentTier >= 2;
      if (!isLit) {
        hearthLight.intensity = 0;
      } else {
        const tierBoost = embellishmentTier >= 2 ? 0.36 : 0;
        hearthLight.intensity = 1.12 + tierBoost + Math.sin(elapsed * 4.8) * 0.14;
      }
    },
  };
}
