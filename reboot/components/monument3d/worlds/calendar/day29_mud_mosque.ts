import * as THREE from 'three';
import {
  addArchFacade,
  addArchRow,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addCarvedStairs,
  addCirclingBirds,
  addDriftingParticles,
  addGlowingLantern,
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
import { loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * Sculpted tapering Sudano-Sahelian adobe buttress pilaster (Djenné style).
 */
function addAdobeButtress(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  height: number,
  width: number,
  depth: number,
  color: number,
  seed: number,
): THREE.Mesh {
  const geo = loftProfile(
    [
      { y: 0, rx: width * 0.56, rz: depth * 0.56 },
      { y: height * 0.5, rx: width * 0.48, rz: depth * 0.48 },
      { y: height, rx: width * 0.36, rz: depth * 0.36 },
    ],
    4,
    { angleOffset: Math.PI / 4 },
  );
  return addShaded(parent, geo, color, {
    x,
    y,
    z,
    jitter: 0.036,
    aoBottom: 0.14,
    seed,
  });
}

/**
 * Day 29 — Sahel Great Citadel (Sudano-Sahelian Earthen Buttress Mosque & Toron Spikes, Djenné)
 */
export function buildDay29MudMosque(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xf8ebda,
      goldenBg: 0xf5c896,
      twilightBg: 0x2a1c28,
      darkBg: 0x1b111c,
      sunColor: 0xffe2b0,
      hemiSky: 0xfff0d8,
      hemiGround: 0xb87442,
    },
    {
      color: 0xffb357,
      intensity: 0,
      distance: 7.5,
      decay: 1.5,
      x: 0,
      y: 1.5,
      z: 0.85,
    },
  );

  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  const ochre = 0xd69b62;
  const ochreLight = 0xe3ae78;
  const adobeMid = 0xc98b52;
  const adobeDeep = 0xb0703e;
  const palmWood = 0x4d3423;
  const ceramicWhite = 0xf7f2e6;
  const indigoCloth = 0x35547d;
  const terraCloth = 0xc75632;
  const bronze = 0xc8953a;

  // Sun-baked warm ochre Sahelian laterite terrace island
  buildSculptedIsland(islandGroup, {
    topColor: 0xdca76c,
    rimColor: 0xc2834c,
    rockColor: 0xa46539,
    deepRockColor: 0x804b29,
    radius: 3.45,
    depth: 1.85,
    sides: 11,
    cragginess: 0.22,
    seed: 2901,
  });

  // Blueprint wireframe matching the raised earthen plinth, monumental buttressed mosque & 3 soaring tapering minarets
  addBlueprintBox(blueprintGroup, 3.85, 0.34, 3.05, 0, 0.29, 0.05, 0xd4783b);
  addBlueprintBox(blueprintGroup, 3.12, 1.98, 2.08, 0, 1.45, -0.22, 0xd4783b);
  addBlueprintCone(blueprintGroup, 0.44, 2.25, 4, 0, 3.56, -0.64, 0xd4783b, Math.PI / 4);
  addBlueprintCone(blueprintGroup, 0.36, 1.72, 4, -1.16, 3.28, -0.64, 0xd4783b, Math.PI / 4);
  addBlueprintCone(blueprintGroup, 0.36, 1.72, 4, 1.16, 3.28, -0.64, 0xd4783b, Math.PI / 4);

  const mosqueZ = -0.22;
  const towerZ = -0.62;
  const toronMat = matte(palmWood, 0.9, 0.02);
  const bronzeMat = matte(bronze, 0.38, 0.58);

  /** Adds a crisp horizontal bundle of projecting dark palm-wood toron beams along Z or X */
  const addToronRow = (
    parent: THREE.Object3D,
    positions: readonly [number, number, number][],
    axis: 'x' | 'z',
    length: number,
  ) => {
    const geo =
      axis === 'z'
        ? new THREE.CylinderGeometry(0.022, 0.024, length, 5)
        : new THREE.CylinderGeometry(0.022, 0.024, length, 5);
    if (axis === 'z') geo.rotateX(Math.PI / 2);
    else geo.rotateZ(Math.PI / 2);

    for (const [tx, ty, tz] of positions) {
      addMesh(parent, geo, toronMat, tx, ty, tz, true, false);
    }
  };

  // =========================================================================
  // STAGES 0..3 — EARTHEN PLINTH, GRAND STAIRS, LOWER NAVE & RHYTHMIC BUTTRESSES
  // =========================================================================

  // Stage 0: Broad raised warm-ochre earthen plinth platform with battered clay apron
  addBeveledBlock(stageGroups[0], 3.96, 0.24, 3.14, adobeMid, 0, 0.24, 0.06, {
    bevel: 0.032,
    seed: 2910,
  });
  addBeveledBlock(stageGroups[0], 3.76, 0.14, 2.94, ochreLight, 0, 0.4, 0.06, {
    bevel: 0.022,
    seed: 2911,
  });
  // Clay drainage lip curbs along front terrace rim
  for (const dx of [-1.45, 0, 1.45]) {
    addBeveledBlock(stageGroups[0], 0.34, 0.12, 0.14, adobeDeep, dx, 0.48, 1.54, {
      bevel: 0.015,
      seed: 2913,
    });
  }

  // Stage 1: Grand stepped mudbrick entrance staircases with tapering earthen cheek-walls
  addCarvedStairs(stageGroups[1], {
    steps: 5,
    width: 1.16,
    totalHeight: 0.36,
    totalDepth: 0.64,
    color: ochre,
    cheekColor: adobeMid,
    x: 0,
    y: 0.12,
    z: 1.84,
    seed: 2918,
  });
  addCarvedStairs(stageGroups[1], {
    steps: 4,
    width: 0.72,
    totalHeight: 0.36,
    totalDepth: 0.54,
    color: ochre,
    cheekColor: adobeMid,
    x: 2.16,
    y: 0.12,
    z: 0.55,
    rotY: Math.PI / 2,
    seed: 2920,
  });
  // Rounded earthen entrance stair bollards flanking the front steps
  for (const sx of [-0.66, 0.66]) {
    addAdobeButtress(stageGroups[1], sx, 0.12, 2.12, 0.54, 0.2, 0.2, adobeMid, 2922);
    addShaded(stageGroups[1], new THREE.ConeGeometry(0.085, 0.18, 5), ochreLight, {
      x: sx,
      y: 0.73,
      z: 2.12,
      seed: 2924,
    });
  }

  // Stage 2: Monumental sculpted adobe lower mosque nave & arched entry portal
  const mainBaseGeo = loftProfile(
    [
      { y: 0, rx: 2.12, rz: 1.46 },
      { y: 1.24, rx: 2.02, rz: 1.38 },
    ],
    4,
    { angleOffset: Math.PI / 4 },
  );
  addShaded(stageGroups[2], mainBaseGeo, ochre, {
    y: 0.46,
    z: mosqueZ,
    jitter: 0.032,
    aoBottom: 0.12,
    seed: 2930,
  });
  // Central recessed Sudano-Sahelian arched front sanctuary portal
  addArchFacade(stageGroups[2], {
    x: 0,
    y: 0.46,
    z: mosqueZ + 0.99,
    width: 0.88,
    height: 1.18,
    depth: 0.24,
    archWidth: 0.48,
    archHeight: 0.88,
    style: 'pointed',
    color: ochreLight,
    archivoltColor: adobeMid,
    keystoneColor: adobeDeep,
    seed: 2934,
  });

  // Stage 3: Rhythmic vertical tapering clay buttresses marching across front, rear & sides!
  const frontButtressXs = [-1.42, -0.88, -0.36, 0.36, 0.88, 1.42];
  frontButtressXs.forEach((bx, i) => {
    addAdobeButtress(
      stageGroups[3],
      bx,
      0.46,
      mosqueZ + 0.99,
      1.88,
      0.26,
      0.24,
      adobeMid,
      2940 + i,
    );
    addAdobeButtress(
      stageGroups[3],
      bx,
      0.46,
      mosqueZ - 0.99,
      1.88,
      0.26,
      0.24,
      adobeMid,
      2950 + i,
    );
  });
  const sideButtressZs = [-0.62, -0.08, 0.46];
  sideButtressZs.forEach((bz, i) => {
    addAdobeButtress(
      stageGroups[3],
      -1.48,
      0.46,
      mosqueZ + bz,
      1.88,
      0.24,
      0.26,
      adobeMid,
      2960 + i,
    );
    addAdobeButtress(
      stageGroups[3],
      1.48,
      0.46,
      mosqueZ + bz,
      1.88,
      0.24,
      0.26,
      adobeMid,
      2970 + i,
    );
  });

  // =========================================================================
  // STAGES 4..7 — UPPER ADOBE WALLS, SIDE ARCADE & THREE TAPERING MINARETS
  // =========================================================================

  // Stage 4: Upper sculpted adobe nave wall tier & horizontal clay stringcourse cornice
  const upperNaveGeo = loftProfile(
    [
      { y: 0, rx: 2.02, rz: 1.38 },
      { y: 0.72, rx: 1.94, rz: 1.32 },
    ],
    4,
    { angleOffset: Math.PI / 4 },
  );
  addShaded(stageGroups[4], upperNaveGeo, ochreLight, {
    y: 1.66,
    z: mosqueZ,
    jitter: 0.03,
    seed: 2980,
  });
  addBeveledBlock(stageGroups[4], 3.04, 0.11, 2.04, adobeDeep, 0, 2.38, mosqueZ, {
    bevel: 0.018,
    seed: 2982,
  });

  // Stage 5: Shaded Sahelian earthen courtyard arcade screen flanking the front forecourt
  addArchRow(stageGroups[5], {
    x: -1.36,
    y: 0.46,
    z: 1.06,
    count: 2,
    bayWidth: 0.56,
    height: 1.06,
    depth: 0.24,
    archWidth: 0.34,
    archHeight: 0.78,
    style: 'pointed',
    color: ochre,
    trimColor: ochreLight,
    pierColor: adobeMid,
    includeCornice: true,
    seed: 2988,
  });
  addArchRow(stageGroups[5], {
    x: 1.36,
    y: 0.46,
    z: 1.06,
    count: 2,
    bayWidth: 0.56,
    height: 1.06,
    depth: 0.24,
    archWidth: 0.34,
    archHeight: 0.78,
    style: 'pointed',
    color: ochre,
    trimColor: ochreLight,
    pierColor: adobeMid,
    includeCornice: true,
    seed: 2992,
  });

  // Stage 6: Soaring Central Grand Tapering Mudbrick Minaret (lower & mid shaft)
  const centerShaftGeo = loftProfile(
    [
      { y: 0, rx: 0.66, rz: 0.64 },
      { y: 0.85, rx: 0.54, rz: 0.52 },
      { y: 1.68, rx: 0.4, rz: 0.38 },
    ],
    4,
    { angleOffset: Math.PI / 4 },
  );
  addShaded(stageGroups[6], centerShaftGeo, ochre, {
    x: 0,
    y: 2.34,
    z: towerZ,
    jitter: 0.036,
    aoBottom: 0.14,
    seed: 3000,
  });
  // Sculpted vertical fluted clay ribs climbing the central minaret face
  for (const rx of [-0.22, 0, 0.22]) {
    addAdobeButtress(stageGroups[6], rx, 2.34, towerZ + 0.38, 1.62, 0.13, 0.12, adobeMid, 3004);
  }

  // Stage 7: Twin Flanking Tapering Mudbrick Minarets (completing Djenné's iconic 3-tower silhouette!)
  for (const [idx, tx] of [-1.14, 1.14].entries()) {
    const sideShaftGeo = loftProfile(
      [
        { y: 0, rx: 0.52, rz: 0.5 },
        { y: 0.68, rx: 0.42, rz: 0.4 },
        { y: 1.3, rx: 0.3, rz: 0.28 },
      ],
      4,
      { angleOffset: Math.PI / 4 },
    );
    addShaded(stageGroups[7], sideShaftGeo, ochre, {
      x: tx,
      y: 2.34,
      z: towerZ,
      jitter: 0.036,
      aoBottom: 0.14,
      seed: 3010 + idx * 5,
    });
    for (const rx of [-0.15, 0.15]) {
      addAdobeButtress(
        stageGroups[7],
        tx + rx,
        2.34,
        towerZ + 0.31,
        1.24,
        0.11,
        0.1,
        adobeMid,
        3014 + idx * 5,
      );
    }
  }

  // =========================================================================
  // STAGES 8..11 — SIGNATURE TORON PALM-WOOD SPIKES, PINNACLE PARAPET & VENTS
  // =========================================================================

  // Stage 8: Horizontal projecting dark palm-wood TORON scaffolding beams across ALL facade buttresses!
  const facadeToronsZ: [number, number, number][] = [];
  for (const bx of frontButtressXs) {
    for (const ty of [0.92, 1.38, 1.84, 2.18]) {
      facadeToronsZ.push([bx, ty, mosqueZ + 1.12]);
      facadeToronsZ.push([bx, ty, mosqueZ - 1.12]);
    }
  }
  addToronRow(stageGroups[8], facadeToronsZ, 'z', 0.36);

  const facadeToronsX: [number, number, number][] = [];
  for (const bz of sideButtressZs) {
    for (const ty of [0.92, 1.38, 1.84, 2.18]) {
      facadeToronsX.push([-1.6, ty, mosqueZ + bz]);
      facadeToronsX.push([1.6, ty, mosqueZ + bz]);
    }
  }
  addToronRow(stageGroups[8], facadeToronsX, 'x', 0.36);

  // Stage 9: Dense horizontal palm-wood TORON beams bristling evenly across ALL THREE MINARETS!
  const towerToronsZ: [number, number, number][] = [];
  const towerToronsX: [number, number, number][] = [];
  // Central minaret toron grid
  for (const ty of [2.66, 3.04, 3.42, 3.8]) {
    for (const dx of [-0.18, 0.18]) {
      towerToronsZ.push([dx, ty, towerZ + 0.42]);
      towerToronsZ.push([dx, ty, towerZ - 0.42]);
    }
    for (const dz of [-0.18, 0.18]) {
      towerToronsX.push([-0.42, ty, towerZ + dz]);
      towerToronsX.push([0.42, ty, towerZ + dz]);
    }
  }
  // Flanking twin minarets toron grid
  for (const tx of [-1.14, 1.14]) {
    for (const ty of [2.62, 2.98, 3.34]) {
      for (const dx of [-0.13, 0.13]) {
        towerToronsZ.push([tx + dx, ty, towerZ + 0.34]);
        towerToronsZ.push([tx + dx, ty, towerZ - 0.34]);
      }
      towerToronsX.push([tx - 0.34, ty, towerZ]);
      towerToronsX.push([tx + 0.34, ty, towerZ]);
    }
  }
  addToronRow(stageGroups[9], towerToronsZ, 'z', 0.34);
  addToronRow(stageGroups[9], towerToronsX, 'x', 0.34);

  // Stage 10: Rhythmic conical mudbrick roofline pinnacles (sarafar) crowning every buttress!
  for (const [i, bx] of frontButtressXs.entries()) {
    addShaded(stageGroups[10], new THREE.ConeGeometry(0.11, 0.42, 5), ochreLight, {
      x: bx,
      y: 2.58,
      z: mosqueZ + 0.96,
      seed: 3030 + i,
    });
    addShaded(stageGroups[10], new THREE.ConeGeometry(0.11, 0.42, 5), ochreLight, {
      x: bx,
      y: 2.58,
      z: mosqueZ - 0.96,
      seed: 3040 + i,
    });
  }
  for (const [i, bz] of sideButtressZs.entries()) {
    addShaded(stageGroups[10], new THREE.ConeGeometry(0.105, 0.38, 5), ochreLight, {
      x: -1.44,
      y: 2.56,
      z: mosqueZ + bz,
      seed: 3050 + i,
    });
    addShaded(stageGroups[10], new THREE.ConeGeometry(0.105, 0.38, 5), ochreLight, {
      x: 1.44,
      y: 2.56,
      z: mosqueZ + bz,
      seed: 3055 + i,
    });
  }

  // Stage 11: Flat earthen roof deck ceramic terracotta vent caps & projecting rain gargoyles
  for (let row = 0; row < 2; row++) {
    for (let col = -2; col <= 2; col++) {
      addShaded(stageGroups[11], new THREE.CylinderGeometry(0.06, 0.08, 0.09, 6), adobeDeep, {
        x: col * 0.46,
        y: 2.46,
        z: mosqueZ + 0.14 + row * 0.42,
        seed: 3062 + row * 5 + col,
      });
    }
  }
  for (const gx of [-1.14, 0, 1.14]) {
    addMesh(
      stageGroups[11],
      new THREE.BoxGeometry(0.08, 0.07, 0.34),
      toronMat,
      gx,
      2.34,
      mosqueZ + 1.12,
    );
  }

  // =========================================================================
  // STAGES 12..15 — CONICAL MINARET CROWNS, WHITE CERAMIC FINIALS & DOORS
  // =========================================================================

  // Stage 12: Flanking twin minaret conical tapering mudbrick pinnacles & collar moldings
  for (const [idx, tx] of [-1.14, 1.14].entries()) {
    addBeveledBlock(stageGroups[12], 0.46, 0.1, 0.44, adobeMid, tx, 3.66, towerZ, {
      bevel: 0.015,
      seed: 3080 + idx,
    });
    addShaded(stageGroups[12], new THREE.ConeGeometry(0.24, 0.62, 6), ochreLight, {
      x: tx,
      y: 4.02,
      z: towerZ,
      seed: 3084 + idx,
    });
  }

  // Stage 13: Central Grand Minaret soaring conical mudbrick pinnacle crown
  addBeveledBlock(stageGroups[13], 0.6, 0.12, 0.58, adobeMid, 0, 4.04, towerZ, {
    bevel: 0.018,
    seed: 3090,
  });
  addShaded(stageGroups[13], new THREE.ConeGeometry(0.32, 0.78, 6), ochreLight, {
    x: 0,
    y: 4.49,
    z: towerZ,
    seed: 3091,
  });

  // Stage 14: Iconic WHITE CERAMIC OSTRICH-EGG FINIALS crowning all 3 minarets & corner pinnacles!
  const addCeramicEggFinial = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    scale = 1,
    seed = 3100,
  ) => {
    addMesh(
      parent,
      new THREE.CylinderGeometry(0.016, 0.02, 0.22 * scale, 5),
      bronzeMat,
      x,
      y + 0.08 * scale,
      z,
    );
    const egg = addShaded(parent, new THREE.IcosahedronGeometry(0.095 * scale, 1), ceramicWhite, {
      x,
      y: y + 0.22 * scale,
      z,
      roughness: 0.36,
      metalness: 0.06,
      seed,
    });
    egg.scale.set(0.84, 1.28, 0.84);
  };
  addCeramicEggFinial(stageGroups[14], 0, 4.86, towerZ, 1.18, 3100);
  addCeramicEggFinial(stageGroups[14], -1.14, 4.3, towerZ, 0.96, 3102);
  addCeramicEggFinial(stageGroups[14], 1.14, 4.3, towerZ, 0.96, 3104);
  // Smaller white ceramic eggs on the 4 front corner buttress pinnacles
  for (const [i, cx] of [-1.42, 1.42].entries()) {
    addCeramicEggFinial(stageGroups[14], cx, 2.76, mosqueZ + 0.96, 0.58, 3106 + i);
  }

  // Stage 15: Carved timber sanctuary doors, hanging brass entrance lantern & plinth clay benches
  addBeveledBlock(stageGroups[15], 0.44, 0.78, 0.08, palmWood, 0, 0.86, mosqueZ + 0.94, {
    bevel: 0.01,
    seed: 3115,
  });
  addBeveledBlock(stageGroups[15], 0.06, 0.78, 0.1, bronze, 0, 0.86, mosqueZ + 0.96, {
    bevel: 0.006,
    roughness: 0.36,
    metalness: 0.58,
    seed: 3116,
  });
  addGlowingLantern(stageGroups[15], {
    x: 0,
    y: 1.32,
    z: mosqueZ + 1.04,
    scale: 0.62,
    style: 'brass',
    color: 0xffc864,
    frameColor: bronze,
    cordLength: 0.12,
    seed: 3118,
  });

  // =========================================================================
  // EMBELLISHMENT [0] — LANDSCAPE (Sahelian Palms, Market Awning, Clay Jars & Benches)
  // =========================================================================

  addPalmTree(embellishmentGroups[0], -2.42, 0.12, 0.68, {
    scale: 0.92,
    height: 1.75,
    lean: 0.26,
    rotY: 0.5,
    leafColor: 0x458046,
    highlightColor: 0x629e58,
    seed: 3130,
  });
  addPalmTree(embellishmentGroups[0], 2.48, 0.12, -0.82, {
    scale: 0.84,
    height: 1.62,
    lean: 0.22,
    rotY: -1.1,
    leafColor: 0x3e7842,
    highlightColor: 0x589452,
    seed: 3136,
  });

  // Woven market shade-canopy awning poles & terracotta clay water jars (canari)
  const canopyX = -1.38;
  const canopyZ = 1.98;
  for (const [px, pz] of [
    [-0.52, -0.34],
    [0.52, -0.34],
    [-0.52, 0.34],
    [0.52, 0.34],
  ]) {
    addMesh(
      embellishmentGroups[0],
      new THREE.CylinderGeometry(0.025, 0.032, 0.94, 5),
      toronMat,
      canopyX + px,
      0.58,
      canopyZ + pz,
    );
  }
  // Low earthen market benches
  addBeveledBlock(embellishmentGroups[0], 0.86, 0.18, 0.32, adobeMid, 1.38, 0.21, 1.94, {
    bevel: 0.018,
    seed: 3144,
  });
  // Sculpted terracotta water jars (canari) beside steps & market shade
  const jarGeo = loftProfile(
    [
      { y: 0, rx: 0.07, rz: 0.07 },
      { y: 0.14, rx: 0.145, rz: 0.145 },
      { y: 0.24, rx: 0.08, rz: 0.08 },
      { y: 0.29, rx: 0.1, rz: 0.1 },
    ],
    7,
  );
  for (const [i, jx, jz] of [
    [0, -1.15, 1.88],
    [1, -1.56, 2.04],
    [2, 1.18, 1.86],
  ] as const) {
    addShaded(embellishmentGroups[0], jarGeo.clone(), i % 2 === 0 ? terraCloth : adobeDeep, {
      x: jx,
      y: 0.12,
      z: jz,
      seed: 3148 + i,
    });
  }

  // =========================================================================
  // EMBELLISHMENT [1] — ATMOSPHERIC LIGHT & BEAMS (Golden Sunbeams & Archway Glow)
  // =========================================================================

  const sunBeam1 = createVolumetricBeam({
    topRadius: 0.34,
    bottomRadius: 1.2,
    height: 3.9,
    radialSegs: 12,
    color: 0xffcf78,
    opacity: 0.13,
  });
  const sb1 = addMesh(
    embellishmentGroups[1],
    sunBeam1.geometry,
    sunBeam1.material,
    -0.35,
    2.45,
    0.45,
    false,
    false,
  );
  sb1.rotation.z = -0.36;

  const sunBeam2 = createVolumetricBeam({
    topRadius: 0.22,
    bottomRadius: 0.85,
    height: 3.1,
    radialSegs: 10,
    color: 0xffb85c,
    opacity: 0.095,
  });
  const sb2 = addMesh(
    embellishmentGroups[1],
    sunBeam2.geometry,
    sunBeam2.material,
    1.05,
    2.1,
    0.35,
    false,
    false,
  );
  sb2.rotation.z = -0.36;

  // Warm recessed archway sanctuary glow inside the central arched entry portal
  addMesh(
    embellishmentGroups[1],
    new THREE.BoxGeometry(0.42, 0.72, 0.08),
    emissiveGlow(0xffb54f, 1.25),
    0,
    0.86,
    mosqueZ + 0.99,
    false,
    false,
  );

  // =========================================================================
  // EMBELLISHMENT [2] — LIVING MOTION (Saharan Dust Motes & Swaying Market Awning)
  // =========================================================================

  const awningGroup = new THREE.Group();
  awningGroup.position.set(canopyX, 1.04, canopyZ);
  // Striped indigo-and-terracotta woven Sahelian market canopy top
  for (let i = 0; i < 4; i++) {
    addBeveledBlock(
      awningGroup,
      0.28,
      0.04,
      0.78,
      i % 2 === 0 ? indigoCloth : terraCloth,
      -0.42 + i * 0.28,
      0.02,
      0,
      { bevel: 0.006, rx: 0.08, seed: 3160 + i },
    );
  }
  const awningValance = addBeveledBlock(awningGroup, 1.12, 0.16, 0.03, terraCloth, 0, -0.08, 0.38, {
    bevel: 0.005,
    seed: 3168,
  });
  embellishmentGroups[2].add(awningGroup);

  const saharaMotes = addDriftingParticles(embellishmentGroups[2], {
    count: 18,
    kind: 'mote',
    colors: [0xffcc70, 0xf2a950, 0xffe4a8],
    spread: 3.3,
    minY: 0.55,
    maxY: 4.5,
    size: 0.05,
    seed: 3175,
  });

  // =========================================================================
  // EMBELLISHMENT [3] — RADIANT CROWN (Amber Sunset Clouds, Motes & Desert Birds)
  // =========================================================================

  addSculptedCloud(embellishmentGroups[3], -2.6, 4.65, -1.4, 0.85, 0xfcdcb8, 3185);
  addSculptedCloud(embellishmentGroups[3], 2.7, 4.15, -1.2, 0.74, 0xf8c89c, 3190);
  const crownMotes = addGoldenMotes(embellishmentGroups[3], 12, 0xffbe5c, 3.2, 0.85, 4.9);
  const birds = addCirclingBirds(embellishmentGroups[3], {
    x: 0,
    y: 5.15,
    z: -0.3,
    count: 5,
    orbitRadius: 2.6,
    color: 0xf7ead8,
    wingSpan: 0.28,
    seed: 3196,
  });

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      // Softly swaying woven Sahelian market awning valance
      awningValance.rotation.x = Math.sin(elapsed * 2.3) * 0.14 + 0.06;
      awningGroup.rotation.z = Math.sin(elapsed * 1.4) * 0.025;

      // Drifting warm golden Saharan dust motes
      for (const p of saharaMotes.particles) {
        p.mesh.position.x = p.baseX + Math.sin(elapsed * p.speed + p.phase) * 0.26;
        p.mesh.position.y = p.baseY + Math.cos(elapsed * p.speed * 0.7 + p.phase) * 0.18;
        p.mesh.position.z = p.baseZ + Math.cos(elapsed * p.speed * 0.5 + p.phase) * 0.22;
        p.mesh.rotation.y = elapsed * p.spinSpeed;
      }

      // Golden late-afternoon sunbeam glow
      sunBeam1.material.opacity = 0.115 + Math.sin(elapsed * 1.25) * 0.022;
      sunBeam2.material.opacity = 0.085 + Math.sin(elapsed * 1.25 + 1.0) * 0.018;

      // Crown motes & desert birds circling the three minarets
      for (const m of crownMotes) {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(elapsed * d.speed + d.phase) * 0.22;
      }
      birds.rotation.y = elapsed * 0.29;
      for (const b of birds.children) {
        const d = b.userData as {
          leftWing?: THREE.Object3D;
          rightWing?: THREE.Object3D;
          phase?: number;
          baseY?: number;
        };
        const flap = Math.sin(elapsed * 5.0 + (d.phase ?? 0)) * 0.34;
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
        const tierBoost = embellishmentTier >= 2 ? 0.34 : 0;
        hearthLight.intensity = 1.05 + tierBoost + Math.sin(elapsed * 4.4) * 0.14;
      }
    },
  };
}
