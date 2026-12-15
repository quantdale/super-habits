import * as THREE from 'three';
import {
  addArchFacade,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addCirclingBirds,
  addDriftingParticles,
  addGabledRoof,
  addMesh,
  addSculptedBroadTree,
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
import { displaceWatertight, loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * Day 11 — MEADOW WINDMILL (Countryside Smock Mill & Granary)
 * Rolling sunlit meadow hilltop island, cobblestone curving path, octagonal brick plinth,
 * tapered whitewashed plaster smock-mill body, arched timber door, attached pitched-roof
 * granary shed, cantilevered wooden turret gallery deck & railings, rotating wind-cap drum,
 * faceted slate-blue conical cap roof, iron wind-shaft & four sweeping diagonal X-cross linen sails.
 */
export function buildDay11Windmill(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xeef5ec,
      goldenBg: 0xf8e9cf,
      twilightBg: 0x1c253a,
      darkBg: 0x131a2a,
      sunColor: 0xfff8e3,
      hemiSky: 0xf2faef,
      hemiGround: 0x5c8057,
    },
    { color: 0xffcb66, intensity: 0, distance: 7.2, decay: 1.5, x: 0.65, y: 1.55, z: 1.35 },
  );
  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  const brick = 0xb55942;
  const brickTrim = 0xc9b8a3;
  const plaster = 0xf5efe2;
  const timber = 0x734e35;
  const timberDark = 0x4f3422;
  const slateRoof = 0x465c78;
  const terracotta = 0xc9543a;
  const shutterBlue = 0x486e96;
  const iron = 0x3b424f;
  const brass = 0xdba53e;
  const wheat = 0xe5b742;
  const linen = 0xfdf8ee;

  // --- ISLAND: Rolling sunlit meadow hilltop island ---
  buildSculptedIsland(islandGroup, {
    topColor: 0x6ba665,
    rimColor: 0x52884f,
    rockColor: 0x8b7359,
    deepRockColor: 0x705b45,
    radius: 3.35,
    depth: 1.72,
    sides: 11,
    cragginess: 0.2,
    seed: 1101,
  });

  // --- BLUEPRINT WIREFRAME ---
  const bpCol = 0x329c64;
  addBlueprintCylinder(blueprintGroup, 0.78, 1.2, 2.6, 8, 0, 1.55, 0, bpCol);
  addBlueprintCylinder(blueprintGroup, 0.76, 0.82, 0.68, 8, 0, 3.2, 0, bpCol);
  addBlueprintCone(blueprintGroup, 0.96, 1.05, 8, 0, 4.05, 0, bpCol);
  addBlueprintBox(blueprintGroup, 1.18, 0.92, 1.02, 1.38, 0.62, -0.18, bpCol);

  // --- STAGE 1 (index 0): Sunlit hilltop meadow knoll & octagonal stone footing ---
  const knollGeo = loftProfile(
    [
      { y: 0.1, rx: 1.95, rz: 1.85 },
      { y: 0.24, rx: 1.62, rz: 1.54 },
      { y: 0.3, rx: 1.46, rz: 1.4 },
    ],
    9,
    { angleOffset: 0.2 },
  );
  addShaded(stageGroups[0], knollGeo, 0x77b06e, { jitter: 0.035, aoBottom: 0.08, seed: 1110 });
  addShaded(stageGroups[0], new THREE.CylinderGeometry(1.3, 1.36, 0.14, 8), brickTrim, {
    y: 0.34,
    ry: Math.PI / 8,
    seed: 1111,
  });

  // --- STAGE 2 (index 1): Cobblestone curving footpath & granary stone footing ---
  const pathStones = [
    { x: 0.0, z: 1.42, w: 0.48, d: 0.36, y: 0.24, ry: 0.04 },
    { x: 0.16, z: 1.8, w: 0.42, d: 0.34, y: 0.18, ry: -0.18 },
    { x: 0.46, z: 2.12, w: 0.44, d: 0.34, y: 0.15, ry: 0.28 },
    { x: 0.84, z: 2.38, w: 0.38, d: 0.32, y: 0.145, ry: -0.12 },
    { x: 1.24, z: 2.52, w: 0.34, d: 0.28, y: 0.145, ry: 0.22 },
  ];
  pathStones.forEach((st, i) => {
    addBeveledBlock(stageGroups[1], st.w, 0.07, st.d, 0xd4cab9, st.x, st.y, st.z, {
      bevel: 0.015,
      ry: st.ry,
      seed: 1115 + i,
    });
  });
  addBeveledBlock(stageGroups[1], 1.28, 0.18, 1.12, brickTrim, 1.4, 0.21, -0.18, {
    bevel: 0.02,
    seed: 1122,
  });

  // --- STAGE 3 (index 2): Octagonal brick plinth base & stone water-table cornice ---
  const plinthGeo = loftProfile(
    [
      { y: 0.38, rx: 1.22, rz: 1.22 },
      { y: 0.72, rx: 1.15, rz: 1.15 },
      { y: 1.1, rx: 1.06, rz: 1.06 },
    ],
    8,
    { angleOffset: Math.PI / 8 },
  );
  addShaded(stageGroups[2], plinthGeo, brick, { jitter: 0.05, aoBottom: 0.16, seed: 1125 });
  addShaded(stageGroups[2], new THREE.CylinderGeometry(1.1, 1.13, 0.1, 8), brickTrim, {
    y: 1.12,
    ry: Math.PI / 8,
    seed: 1126,
  });

  // --- STAGE 4 (index 3): Arched mill doorway surround & heavy arched timber door ---
  addArchFacade(stageGroups[3], {
    x: 0,
    y: 0.36,
    z: 1.11,
    width: 0.62,
    height: 0.72,
    depth: 0.2,
    archWidth: 0.38,
    archHeight: 0.56,
    style: 'round',
    color: brickTrim,
    keystoneColor: 0xe3dacb,
    archivoltColor: 0x9e8f7c,
    seed: 1130,
  });
  addBeveledBlock(stageGroups[3], 0.36, 0.52, 0.08, timber, 0, 0.62, 1.06, {
    bevel: 0.01,
    seed: 1132,
  });
  // Iron strap hinges & stone threshold step
  for (const hy of [0.5, 0.72]) {
    addBeveledBlock(stageGroups[3], 0.28, 0.032, 0.03, iron, 0, hy, 1.11, {
      bevel: 0.004,
      roughness: 0.45,
      metalness: 0.52,
      seed: 1133,
    });
  }
  addBeveledBlock(stageGroups[3], 0.58, 0.09, 0.28, 0xcbc0ae, 0, 0.32, 1.24, {
    bevel: 0.014,
    seed: 1134,
  });

  // --- STAGE 5 (index 4): Lower tapered whitewashed plaster smock-mill body ---
  const lowerBodyGeo = loftProfile(
    [
      { y: 1.14, rx: 1.04, rz: 1.04 },
      { y: 2.02, rx: 0.91, rz: 0.91 },
    ],
    8,
    { angleOffset: Math.PI / 8 },
  );
  addShaded(stageGroups[4], lowerBodyGeo, plaster, { jitter: 0.025, aoBottom: 0.09, seed: 1138 });
  addShaded(stageGroups[4], new THREE.CylinderGeometry(1.06, 1.08, 0.09, 8), timberDark, {
    y: 1.16,
    ry: Math.PI / 8,
    seed: 1139,
  });
  // Exposed timber corner ribs running up the octagonal smock mill corners
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    addBeveledBlock(
      stageGroups[4],
      0.06,
      0.9,
      0.06,
      timberDark,
      Math.cos(a) * 0.97,
      1.58,
      Math.sin(a) * 0.97,
      { ry: -a, rz: 0.12, seed: 1140 + i },
    );
  }

  // --- STAGE 6 (index 5): Upper tapered whitewashed smock-mill body & shuttered windows ---
  const upperBodyGeo = loftProfile(
    [
      { y: 2.0, rx: 0.91, rz: 0.91 },
      { y: 2.74, rx: 0.79, rz: 0.79 },
    ],
    8,
    { angleOffset: Math.PI / 8 },
  );
  addShaded(stageGroups[5], upperBodyGeo, plaster, { jitter: 0.025, aoBottom: 0.07, seed: 1150 });
  addShaded(stageGroups[5], new THREE.CylinderGeometry(0.93, 0.94, 0.075, 8), timber, {
    y: 2.02,
    ry: Math.PI / 8,
    seed: 1151,
  });
  addWindow(stageGroups[5], { x: 0, y: 1.72, z: 0.9, w: 0.24, h: 0.28, frameColor: timberDark });
  addWindow(stageGroups[5], {
    x: -0.89,
    y: 1.72,
    z: 0,
    w: 0.24,
    h: 0.28,
    rotY: -Math.PI / 2,
    frameColor: timberDark,
  });
  addWindow(stageGroups[5], { x: 0, y: 2.34, z: 0.81, w: 0.22, h: 0.24, frameColor: timberDark });
  for (const sx of [-0.18, 0.18]) {
    addBeveledBlock(stageGroups[5], 0.075, 0.28, 0.036, shutterBlue, sx, 1.72, 0.91, {
      bevel: 0.006,
      seed: 1154,
    });
  }

  // --- STAGE 7 (index 6): Attached timber-framed granary shed walls & window ---
  addBeveledBlock(stageGroups[6], 1.18, 0.86, 1.0, plaster, 1.4, 0.7, -0.18, {
    bevel: 0.02,
    seed: 1160,
  });
  for (const [gx, gz] of [
    [0.84, -0.65],
    [1.96, -0.65],
    [0.84, 0.29],
    [1.96, 0.29],
  ]) {
    addBeveledBlock(stageGroups[6], 0.088, 0.88, 0.088, timberDark, gx, 0.71, gz, { seed: 1161 });
  }
  addBeveledBlock(stageGroups[6], 1.18, 0.06, 0.06, timberDark, 1.4, 0.38, 0.31, { seed: 1162 });
  for (const [bx, rz] of [
    [1.06, 0.55],
    [1.74, -0.55],
  ] as const) {
    addBeveledBlock(stageGroups[6], 0.054, 0.42, 0.048, timberDark, bx, 0.56, 0.31, {
      rz,
      seed: 1163,
    });
  }
  addWindow(stageGroups[6], { x: 1.4, y: 0.76, z: 0.33, w: 0.26, h: 0.24, frameColor: timberDark });
  for (const sx of [1.2, 1.6]) {
    addBeveledBlock(stageGroups[6], 0.075, 0.25, 0.038, shutterBlue, sx, 0.76, 0.33, {
      bevel: 0.006,
      seed: 1165,
    });
  }
  // Wooden window flowerbox under granary window
  addBeveledBlock(stageGroups[6], 0.32, 0.07, 0.1, timber, 1.4, 0.58, 0.38, {
    bevel: 0.008,
    seed: 1166,
  });

  // --- STAGE 8 (index 7): Granary pitched terracotta roof & brick chimney ---
  addGabledRoof(stageGroups[7], {
    x: 1.4,
    y: 1.11,
    z: -0.18,
    width: 1.04,
    depth: 1.24,
    height: 0.58,
    roofColor: terracotta,
    bargeColor: timberDark,
    wallFillColor: plaster,
    rotY: Math.PI / 2,
    seed: 1170,
  });
  addBeveledBlock(stageGroups[7], 0.25, 0.64, 0.25, brick, 1.58, 1.72, -0.38, { seed: 1172 });
  addBeveledBlock(stageGroups[7], 0.31, 0.085, 0.31, brickTrim, 1.58, 2.06, -0.38, { seed: 1173 });

  // --- STAGE 9 (index 8): Cantilevered wooden turret gallery deck & knee-braces ---
  addShaded(stageGroups[8], new THREE.CylinderGeometry(1.12, 0.92, 0.18, 8), timber, {
    y: 2.78,
    ry: Math.PI / 8,
    seed: 1178,
  });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    addBeveledBlock(
      stageGroups[8],
      0.078,
      0.36,
      0.078,
      timberDark,
      Math.cos(a) * 0.88,
      2.6,
      Math.sin(a) * 0.88,
      { ry: -a, rz: 0.52, seed: 1180 + i },
    );
  }

  // --- STAGE 10 (index 9): Turret gallery perimeter railings & grain-sack hoist beam ---
  const railR = 1.04;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const nextA = ((i + 1) / 8) * Math.PI * 2 + Math.PI / 8;
    const midA = (a + nextA) * 0.5;
    addBeveledBlock(
      stageGroups[9],
      0.052,
      0.32,
      0.052,
      timberDark,
      Math.cos(a) * railR,
      3.02,
      Math.sin(a) * railR,
      { bevel: 0.006, seed: 1190 + i },
    );
    const chord = 2 * railR * Math.sin(Math.PI / 8);
    const midR = railR * Math.cos(Math.PI / 8);
    addBeveledBlock(
      stageGroups[9],
      chord + 0.02,
      0.044,
      0.048,
      timber,
      Math.cos(midA) * midR,
      3.16,
      Math.sin(midA) * midR,
      { bevel: 0.005, ry: -midA + Math.PI / 2, seed: 1200 + i },
    );
    addBeveledBlock(
      stageGroups[9],
      chord,
      0.034,
      0.038,
      timberDark,
      Math.cos(midA) * midR,
      3.0,
      Math.sin(midA) * midR,
      { bevel: 0.004, ry: -midA + Math.PI / 2, seed: 1210 + i },
    );
  }
  // Projecting grain hoist beam & hanging rope pulley
  addBeveledBlock(stageGroups[9], 0.48, 0.07, 0.07, timberDark, -0.96, 3.22, 0, { seed: 1220 });
  addMesh(
    stageGroups[9],
    new THREE.CylinderGeometry(0.012, 0.012, 0.44, 5),
    matte(0xc4a474, 0.9, 0.02),
    -1.14,
    2.98,
    0,
  );
  const sackGeo = loftProfile(
    [
      { y: 0, rx: 0.11, rz: 0.09 },
      { y: 0.12, rx: 0.12, rz: 0.1 },
      { y: 0.24, rx: 0.055, rz: 0.055 },
      { y: 0.28, rx: 0.07, rz: 0.07 },
    ],
    6,
  );
  addShaded(stageGroups[9], sackGeo, 0xd4b687, { x: -1.14, y: 2.54, z: 0, seed: 1221 });

  // --- STAGE 11 (index 10): Rotating wind-cap drum & rear winding tailpole ---
  addShaded(stageGroups[10], new THREE.CylinderGeometry(0.76, 0.82, 0.66, 8), plaster, {
    y: 3.19,
    ry: Math.PI / 8,
    seed: 1225,
  });
  addShaded(stageGroups[10], new THREE.CylinderGeometry(0.84, 0.84, 0.08, 8), timberDark, {
    y: 2.9,
    ry: Math.PI / 8,
    seed: 1226,
  });
  // Angled rear timber tailpole & brace arms descending behind the cap
  addBeveledBlock(stageGroups[10], 0.075, 2.38, 0.075, timber, 0, 2.24, -1.24, {
    rx: -0.44,
    seed: 1227,
  });
  for (const sx of [-0.36, 0.36]) {
    addBeveledBlock(stageGroups[10], 0.05, 1.05, 0.05, timberDark, sx, 2.7, -0.96, {
      rx: -0.42,
      rz: sx > 0 ? 0.32 : -0.32,
      seed: 1228,
    });
  }

  // --- STAGE 12 (index 11): Wind-shaft housing box & cast-iron wind-shaft collar ---
  addBeveledBlock(stageGroups[11], 0.32, 0.3, 0.44, timberDark, 0, 3.28, 0.84, { seed: 1230 });
  const collarGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.24, 8);
  collarGeo.rotateX(Math.PI / 2);
  addShaded(stageGroups[11], collarGeo, iron, {
    y: 3.28,
    z: 1.02,
    roughness: 0.44,
    metalness: 0.54,
    seed: 1231,
  });

  // --- STAGE 13 (index 12): Faceted slate-blue conical cap roof ---
  const capRoofGeo = loftProfile(
    [
      { y: 0, rx: 0.98, rz: 0.98 },
      { y: 0.34, rx: 0.74, rz: 0.74 },
      { y: 0.74, rx: 0.38, rz: 0.38 },
      { y: 1.08, rx: 0.05, rz: 0.05 },
    ],
    8,
    { angleOffset: Math.PI / 8 },
  );
  addShaded(stageGroups[12], capRoofGeo, slateRoof, {
    y: 3.48,
    jitter: 0.04,
    aoBottom: 0.12,
    topLift: 0.07,
    seed: 1235,
  });
  addShaded(stageGroups[12], new THREE.CylinderGeometry(1.0, 1.02, 0.075, 8), timberDark, {
    y: 3.5,
    ry: Math.PI / 8,
    seed: 1236,
  });

  // --- STAGE 14 (index 13): Gilded weathervane finial atop the conical cap ---
  addShaded(stageGroups[13], new THREE.CylinderGeometry(0.028, 0.048, 0.44, 6), brass, {
    y: 4.74,
    roughness: 0.38,
    metalness: 0.54,
    seed: 1240,
  });
  addShaded(stageGroups[13], new THREE.OctahedronGeometry(0.075, 0), brass, {
    y: 4.98,
    roughness: 0.36,
    metalness: 0.58,
    seed: 1241,
  });
  addBeveledBlock(stageGroups[13], 0.32, 0.04, 0.025, brass, 0.04, 4.86, 0, {
    bevel: 0.005,
    roughness: 0.38,
    metalness: 0.54,
    seed: 1242,
  });

  // --- STAGE 15 (index 14): Iron wind-shaft rotor hub & 4 diagonal X-cross wooden sail frames ---
  const sailsHub = new THREE.Group();
  sailsHub.position.set(0, 3.28, 1.12);
  sailsHub.rotation.z = Math.PI / 4; // Classic diagonal X-cross default pose
  const hubMat = matte(iron, 0.46, 0.52);
  const hubCyl = addMesh(sailsHub, new THREE.CylinderGeometry(0.15, 0.17, 0.26, 8), hubMat);
  hubCyl.rotation.x = Math.PI / 2;
  addMesh(sailsHub, new THREE.OctahedronGeometry(0.11, 0), matte(brass, 0.38, 0.55), 0, 0, 0.16);

  const timberMat = matte(timber, 0.86, 0.04);
  const darkMat = matte(timberDark, 0.86, 0.04);
  const sailArms: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    // Main tapered oak stock spar
    addMesh(arm, new THREE.BoxGeometry(0.08, 1.84, 0.075), timberMat, 0, 0.92, 0);
    // Outer sail lattice rail
    addMesh(arm, new THREE.BoxGeometry(0.04, 1.42, 0.038), darkMat, 0.48, 1.12, 0.03);
    // 6 transverse lattice rungs
    for (let r = 0; r < 6; r++) {
      addMesh(
        arm,
        new THREE.BoxGeometry(0.5, 0.034, 0.034),
        timberMat,
        0.24,
        0.46 + r * 0.26,
        0.02,
      );
    }
    sailsHub.add(arm);
    sailArms.push(arm);
  }
  stageGroups[14].add(sailsHub);

  // --- STAGE 16 (index 15): Four sweeping linen wind sails + leaning spoked cart wheel ---
  // Linen cloth panels attach cleanly to a synchronized sail-cloth rotor at the exact same hub
  const sailClothHub = new THREE.Group();
  sailClothHub.position.copy(sailsHub.position);
  sailClothHub.rotation.copy(sailsHub.rotation);
  const linenMat = matte(linen, 0.9, 0.02);
  const trimMat = matte(terracotta, 0.82, 0.04);
  for (let i = 0; i < 4; i++) {
    const armCloth = new THREE.Group();
    armCloth.rotation.z = (i * Math.PI) / 2;
    const cloth = addMesh(
      armCloth,
      new THREE.BoxGeometry(0.42, 1.34, 0.024),
      linenMat,
      0.25,
      1.12,
      0.048,
    );
    cloth.rotation.y = 0.14;
    const tip = addMesh(
      armCloth,
      new THREE.BoxGeometry(0.43, 0.1, 0.032),
      trimMat,
      0.25,
      1.74,
      0.052,
    );
    tip.rotation.y = 0.14;
    sailClothHub.add(armCloth);
  }
  stageGroups[15].add(sailClothHub);
  void sailArms;

  // Spoked wooden mill-cart wheel leaning against the granary outer wall
  const cartWheel = new THREE.Group();
  cartWheel.position.set(2.05, 0.44, 0.04);
  cartWheel.rotation.set(0, Math.PI / 2, -0.18);
  addMesh(cartWheel, new THREE.TorusGeometry(0.24, 0.026, 5, 10), timberMat);
  for (let sp = 0; sp < 4; sp++) {
    const spoke = addMesh(cartWheel, new THREE.BoxGeometry(0.024, 0.46, 0.022), darkMat);
    spoke.rotation.z = (sp * Math.PI) / 4;
  }
  stageGroups[15].add(cartWheel);

  // --- EMBELLISHMENT [0]: Golden wheat terraces, rail fence, flour sacks & flowering orchard trees ---
  addBeveledBlock(embellishmentGroups[0], 1.72, 0.2, 1.48, 0xc79238, -1.42, 0.2, 0.72, {
    bevel: 0.03,
    seed: 1250,
  });
  addBeveledBlock(embellishmentGroups[0], 1.52, 0.12, 1.3, wheat, -1.42, 0.34, 0.72, {
    bevel: 0.022,
    seed: 1251,
  });
  const wheatTufts: THREE.Mesh[] = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const tuft = addShaded(
        embellishmentGroups[0],
        new THREE.ConeGeometry(0.135, 0.28, 5),
        0xf0c954,
        {
          x: -1.96 + col * 0.36 + (row % 2) * 0.08,
          y: 0.51,
          z: 0.3 + row * 0.4,
          jitter: 0.05,
          seed: 1255 + row * 4 + col,
        },
      );
      tuft.userData = { phase: row * 1.1 + col * 0.7 };
      wheatTufts.push(tuft);
    }
  }
  // Split-rail wooden fence
  for (let i = 0; i < 4; i++) {
    addShaded(embellishmentGroups[0], new THREE.CylinderGeometry(0.04, 0.048, 0.42, 5), timber, {
      x: -2.14 + i * 0.48,
      y: 0.32,
      z: 1.56,
      seed: 1270 + i,
    });
  }
  addBeveledBlock(embellishmentGroups[0], 1.62, 0.048, 0.052, timber, -1.42, 0.44, 1.56, {
    seed: 1275,
  });
  addBeveledBlock(embellishmentGroups[0], 1.62, 0.044, 0.048, timberDark, -1.42, 0.28, 1.56, {
    seed: 1276,
  });
  // Plump burlap flour sacks & coopered barrel beside the mill doorway
  for (const [sx, sz, sc] of [
    [-0.58, 1.26, 1.0],
    [-0.78, 1.18, 0.85],
    [0.92, 0.64, 0.92],
  ] as const) {
    const m = addShaded(embellishmentGroups[0], sackGeo.clone(), 0xd9bc8e, {
      x: sx,
      y: 0.14,
      z: sz,
      seed: 1280,
    });
    m.scale.setScalar(sc);
  }
  // Flowering orchard trees & alpine pine
  addSculptedBroadTree(embellishmentGroups[0], -1.72, 0.12, -1.18, 0x3b9158, 1.08, {
    highlightColor: 0xf7c5d2,
    seed: 1285,
  });
  addSculptedBroadTree(embellishmentGroups[0], 1.82, 0.12, -1.36, 0x469e64, 0.92, {
    highlightColor: 0xffe49e,
    seed: 1295,
  });
  addSculptedPine(embellishmentGroups[0], -0.48, 0.12, -1.96, 0.86, 0x2b7a52, 1305);

  // --- EMBELLISHMENT [1]: Warm daylight sun-shafts & glowing arched mill doorway ---
  const shaftA = createVolumetricBeam({
    topRadius: 0.34,
    bottomRadius: 1.42,
    height: 3.9,
    radialSegs: 12,
    color: 0xffe69c,
    opacity: 0.17,
  });
  const beamA = addMesh(
    embellishmentGroups[1],
    shaftA.geometry,
    shaftA.material,
    0.55,
    2.55,
    0.32,
    false,
    false,
  );
  beamA.rotation.z = 0.24;
  const shaftB = createVolumetricBeam({
    topRadius: 0.24,
    bottomRadius: 0.96,
    height: 3.2,
    radialSegs: 10,
    color: 0xfff0b8,
    opacity: 0.13,
  });
  const beamB = addMesh(
    embellishmentGroups[1],
    shaftB.geometry,
    shaftB.material,
    -0.85,
    2.2,
    0.62,
    false,
    false,
  );
  beamB.rotation.z = 0.24;
  // Glowing arched doorway spill light
  addMesh(
    embellishmentGroups[1],
    new THREE.BoxGeometry(0.32, 0.46, 0.03),
    emissiveGlow(0xffcb66, 1.25),
    0,
    0.61,
    1.105,
    false,
    false,
  );

  // --- EMBELLISHMENT [2]: Rising chimney smoke puffs (plus living sail rotation in animate) ---
  const smokePuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const puffGeo = displaceWatertight(new THREE.IcosahedronGeometry(0.12 + i * 0.028, 0), {
      ampX: 0.028,
      ampY: 0.02,
      ampZ: 0.028,
      seed: 1310 + i,
    });
    const p = addShaded(embellishmentGroups[2], puffGeo, 0xf3eee4, {
      x: 1.58,
      y: 2.15 + i * 0.42,
      z: -0.38,
      roughness: 0.96,
      metalness: 0,
      castShadow: false,
      receiveShadow: false,
      seed: 1315 + i,
    });
    smokePuffs.push(p);
  }

  // --- EMBELLISHMENT [3]: Drifting golden meadow pollen motes, sunlit clouds & gliding songbirds ---
  const pollen = addDriftingParticles(embellishmentGroups[3], {
    count: 16,
    kind: 'pollen',
    spread: 3.1,
    minY: 0.65,
    maxY: 4.5,
    seed: 1325,
  });
  addSculptedCloud(embellishmentGroups[3], -2.65, 4.45, -1.4, 0.78, 0xfaf7f2, 1330);
  addSculptedCloud(embellishmentGroups[3], 2.55, 4.85, -1.6, 0.64, 0xfdf8ef, 1335);
  const birds = addCirclingBirds(embellishmentGroups[3], {
    y: 4.4,
    count: 5,
    orbitRadius: 2.65,
    color: 0xf7f2e8,
    wingSpan: 0.28,
    seed: 1340,
  });

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      // Smooth continuous sail rotation once rotor is built
      const spinSpeed = embellishmentTier >= 3 ? 1.15 : structuralStage >= 15 ? 0.62 : 0;
      const angle = Math.PI / 4 - elapsed * spinSpeed;
      sailsHub.rotation.z = angle;
      sailClothHub.rotation.z = angle;

      wheatTufts.forEach((w) => {
        const ph = (w.userData as { phase: number }).phase;
        w.rotation.z = Math.sin(elapsed * 2.0 + ph) * 0.08;
      });

      smokePuffs.forEach((p, i) => {
        const cycle = (elapsed * 0.42 + i * 0.25) % 1;
        p.position.y = 2.14 + cycle * 1.5;
        p.position.x = 1.58 + Math.sin(cycle * 5 + i) * 0.16;
        const sc = 0.48 + cycle * 0.86;
        p.scale.setScalar(sc * (1 - cycle * 0.36));
      });

      pollen.particles.forEach((pt) => {
        pt.mesh.position.y = pt.baseY + Math.sin(elapsed * pt.speed + pt.phase) * 0.22;
        pt.mesh.position.x = pt.baseX + Math.cos(elapsed * pt.speed * 0.7 + pt.phase) * 0.14;
        pt.mesh.rotation.y = elapsed * pt.spinSpeed;
      });

      birds.rotation.y = elapsed * 0.36;
      birds.children.forEach((b) => {
        const d = b.userData as {
          leftWing: THREE.Group;
          rightWing: THREE.Group;
          phase: number;
          baseY: number;
        };
        const flap = Math.sin(elapsed * 5.6 + d.phase) * 0.36;
        d.leftWing.rotation.z = -0.18 - flap;
        d.rightWing.rotation.z = 0.18 + flap;
        b.position.y = d.baseY + Math.sin(elapsed * 1.9 + d.phase) * 0.1;
      });

      const lit = structuralStage >= 8 || embellishmentTier >= 2;
      const target = embellishmentTier >= 2 ? 1.28 : 0.88;
      hearthLight.intensity = lit ? target + Math.sin(elapsed * 2.2) * 0.1 : 0;
    },
  };
}
