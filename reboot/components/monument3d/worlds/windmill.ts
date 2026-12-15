import * as THREE from 'three';
import {
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addGabledRoof,
  addGoldenMotes,
  addMesh,
  addSculptedBroadTree,
  addSculptedCloud,
  addSculptedPine,
  addShaded,
  addWindow,
  buildSculptedIsland,
  createSkyLanterns,
  createVolumetricBeam,
  matte,
  toneColor,
  type BuiltStructureScene,
  type MaterialTone,
} from '@/reboot/components/monument3d/archKit';
import { displaceWatertight, loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * 3. WEDNESDAY — MEADOW WINDMILL (Dorfromantik Hilltop, Latticed Sails & Orchard)
 */
export function buildWindmill(tones: MaterialTone[]): BuiltStructureScene {
  const root = new THREE.Group();
  const islandGroup = new THREE.Group();
  const blueprintGroup = new THREE.Group();
  const tierGroups = Array.from({ length: 6 }, () => new THREE.Group());
  const raysGroup = new THREE.Group();
  const crownGroup = new THREE.Group();
  root.add(islandGroup, blueprintGroup, ...tierGroups, raysGroup, crownGroup);

  const plaster = 0xf5efe2;
  const fieldstone = 0xb5aa98;
  const timber = 0x724e35;
  const timberDark = 0x543825;
  const wheat = 0xe3b23b;
  const slateRoof = 0x455873;
  const terracotta = 0xc95238;
  const sailTrim = toneColor(tones, 0, 0xd4583b);
  const shutterAccent = toneColor(tones, 2, 0x3b63bf);
  const hubAccent = toneColor(tones, 4, 0xdba232);

  // Rolling terraced Dorfromantik meadow island
  buildSculptedIsland(islandGroup, {
    topColor: 0x6ba367,
    rimColor: 0x548752,
    rockColor: 0x8c745b,
    deepRockColor: 0x735e49,
    radius: 3.35,
    depth: 1.75,
    sides: 11,
    cragginess: 0.2,
    seed: 301,
  });

  // Bespoke tapered windmill tower + conical cap + granary wireframe (0/6 blueprint)
  addBlueprintCylinder(blueprintGroup, 0.78, 1.22, 2.4, 8, 0, 1.32, 0, 0x2b9962);
  addBlueprintCone(blueprintGroup, 0.96, 1.08, 8, 0, 3.78, 0, 0x2b9962);
  addBlueprintBox(blueprintGroup, 1.18, 0.86, 1.0, 1.38, 0.55, -0.15, 0x2b9962);

  // --- TIER 1: Golden Wheat Terrace with Grain Tufts, Split-Rail Fence & Cobble Path ---
  addBeveledBlock(tierGroups[0], 1.72, 0.22, 1.5, 0xc79238, -1.36, 0.21, 0.72, {
    bevel: 0.03,
    seed: 310,
  });
  addBeveledBlock(tierGroups[0], 1.52, 0.14, 1.32, wheat, -1.36, 0.36, 0.72, {
    bevel: 0.025,
    seed: 311,
  });
  // Sculpted swaying golden wheat tufts across the terrace
  const wheatTufts: THREE.Mesh[] = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const tuft = addShaded(tierGroups[0], new THREE.ConeGeometry(0.14, 0.3, 5), 0xf0c954, {
        x: -1.9 + col * 0.36 + (row % 2) * 0.08,
        y: 0.54,
        z: 0.28 + row * 0.42,
        jitter: 0.05,
        seed: 315 + row * 4 + col,
      });
      tuft.userData = { phase: row * 1.1 + col * 0.7 };
      wheatTufts.push(tuft);
    }
  }
  // Rustic split-rail fence along terrace edge
  for (let i = 0; i < 4; i++) {
    addShaded(tierGroups[0], new THREE.CylinderGeometry(0.042, 0.05, 0.42, 5), timber, {
      x: -2.08 + i * 0.48,
      y: 0.34,
      z: 1.58,
      seed: 330 + i,
    });
  }
  addBeveledBlock(tierGroups[0], 1.62, 0.05, 0.055, timber, -1.36, 0.46, 1.58, { seed: 335 });
  addBeveledBlock(tierGroups[0], 1.62, 0.045, 0.05, timberDark, -1.36, 0.3, 1.58, { seed: 336 });
  // Curved stepping-stone cobblestone footpath leading to the mill door
  const stones = [
    { x: 0.04, z: 1.32, s: 0.44, ry: 0.1 },
    { x: 0.24, z: 1.72, s: 0.38, ry: -0.25 },
    { x: 0.56, z: 2.06, s: 0.42, ry: 0.35 },
    { x: 0.94, z: 2.34, s: 0.34, ry: -0.1 },
  ];
  stones.forEach((st, i) => {
    addBeveledBlock(tierGroups[0], st.s, 0.075, st.s * 0.82, 0xd6cdc0, st.x, 0.145, st.z, {
      bevel: 0.015,
      ry: st.ry,
      seed: 340 + i,
    });
  });
  // Subtle clusters of tiny faceted meadow wildflowers beside the cobblestone path
  const flowerCols = [0xf26444, 0xf7d052, 0xf28db2, 0xfff5d6];
  for (const [fx, fz, ci] of [
    [-0.44, 1.66, 0],
    [-0.28, 1.82, 1],
    [0.82, 1.66, 2],
    [1.18, 2.02, 3],
    [0.12, 2.38, 1],
  ] as const) {
    addShaded(tierGroups[0], new THREE.OctahedronGeometry(0.055, 0), flowerCols[ci], {
      x: fx,
      y: 0.16,
      z: fz,
      seed: 345 + ci,
    });
  }

  // --- TIER 2: Battered Fieldstone Base & Whitewashed Timber-Framed Mill Tower ---
  const baseGeo = loftProfile(
    [
      { y: 0.1, rx: 1.24, rz: 1.24 },
      { y: 0.42, rx: 1.16, rz: 1.16 },
      { y: 1.08, rx: 0.98, rz: 0.98 },
    ],
    8,
    { angleOffset: Math.PI / 8 },
  );
  addShaded(tierGroups[1], baseGeo, fieldstone, { jitter: 0.05, aoBottom: 0.16, seed: 350 });

  // Whitewashed plaster upper mill shaft
  const shaftGeo = loftProfile(
    [
      { y: 1.06, rx: 0.98, rz: 0.98 },
      { y: 2.48, rx: 0.78, rz: 0.78 },
    ],
    8,
    { angleOffset: Math.PI / 8 },
  );
  addShaded(tierGroups[1], shaftGeo, plaster, { jitter: 0.025, aoBottom: 0.08, seed: 351 });

  // Horizontal dark timber belt molding between fieldstone & plaster
  addShaded(tierGroups[1], new THREE.CylinderGeometry(1.01, 1.03, 0.11, 8), timberDark, {
    y: 1.08,
    ry: Math.PI / 8,
    seed: 352,
  });

  // Recessed timber mill door with stone threshold & timber lintel
  addBeveledBlock(tierGroups[1], 0.46, 0.62, 0.2, fieldstone, 0, 0.44, 1.04, { seed: 353 });
  addBeveledBlock(tierGroups[1], 0.34, 0.54, 0.14, timber, 0, 0.42, 1.1, { seed: 354 });
  addBeveledBlock(tierGroups[1], 0.56, 0.09, 0.24, timberDark, 0, 0.76, 1.06, { seed: 355 });

  // Warm mullioned upper tower windows with timber sills
  addWindow(tierGroups[1], { x: 0, y: 1.76, z: 0.87, w: 0.26, h: 0.28, frameColor: timberDark });
  addWindow(tierGroups[1], {
    x: -0.87,
    y: 1.76,
    z: 0,
    w: 0.24,
    h: 0.26,
    rotY: -Math.PI / 2,
    frameColor: timberDark,
  });

  // --- TIER 3: Timber-Framed Granary Shed, Gabled Tile Roof, Firewood & Flour Barrel ---
  addBeveledBlock(tierGroups[2], 1.18, 0.86, 1.0, plaster, 1.38, 0.55, -0.15, {
    bevel: 0.02,
    seed: 360,
  });
  // Exposed timber corner posts + half-timbered diagonal framing braces on granary facade
  for (const [gx, gz] of [
    [0.82, -0.62],
    [1.94, -0.62],
    [0.82, 0.32],
    [1.94, 0.32],
  ]) {
    addBeveledBlock(tierGroups[2], 0.09, 0.88, 0.09, timberDark, gx, 0.56, gz, { seed: 361 });
  }
  addBeveledBlock(tierGroups[2], 1.16, 0.06, 0.06, timberDark, 1.38, 0.24, 0.34, { seed: 364 });
  for (const [bx, rz] of [
    [1.04, 0.55],
    [1.72, -0.55],
  ] as const) {
    addBeveledBlock(tierGroups[2], 0.055, 0.42, 0.05, timberDark, bx, 0.42, 0.34, {
      rz,
      seed: 366,
    });
  }
  // Alpine wooden window flowerbox with tiny red & gold blooms beneath granary window
  addBeveledBlock(tierGroups[2], 0.32, 0.075, 0.1, timber, 1.38, 0.44, 0.4, {
    bevel: 0.008,
    seed: 367,
  });
  for (let b = -1; b <= 1; b++) {
    addShaded(
      tierGroups[2],
      new THREE.OctahedronGeometry(0.042, 0),
      b === 0 ? 0xf5cc49 : 0xe0523c,
      { x: 1.38 + b * 0.085, y: 0.495, z: 0.41, seed: 368 + b },
    );
  }
  // Spoked wooden mill-cart wheel leaning artistically against granary outer wall!
  const wheelG = new THREE.Group();
  wheelG.position.set(2.04, 0.34, 0.06);
  wheelG.rotation.set(0, Math.PI / 2, -0.18);
  addMesh(wheelG, new THREE.TorusGeometry(0.24, 0.026, 5, 10), matte(timber, 0.85, 0.05));
  for (let sp = 0; sp < 4; sp++) {
    const spoke = addMesh(
      wheelG,
      new THREE.BoxGeometry(0.024, 0.46, 0.022),
      matte(timberDark, 0.86, 0.04),
    );
    spoke.rotation.z = (sp * Math.PI) / 4;
  }
  tierGroups[2].add(wheelG);
  addGabledRoof(tierGroups[2], {
    x: 1.38,
    y: 0.96,
    z: -0.15,
    width: 1.04,
    depth: 1.24,
    height: 0.58,
    roofColor: terracotta,
    bargeColor: timberDark,
    wallFillColor: plaster,
    rotY: Math.PI / 2,
    seed: 362,
  });
  addWindow(tierGroups[2], { x: 1.38, y: 0.62, z: 0.36, w: 0.26, h: 0.24, frameColor: timberDark });
  // Painted wooden shutters accented by task tone
  for (const sx of [1.18, 1.58]) {
    addBeveledBlock(tierGroups[2], 0.08, 0.26, 0.04, shutterAccent, sx, 0.62, 0.36, {
      bevel: 0.006,
      seed: 363,
    });
  }
  // Stacked firewood logs & coopered wooden flour barrel beside shed
  for (let row = 0; row < 2; row++) {
    for (let j = 0; j < 3 - row; j++) {
      addShaded(tierGroups[2], new THREE.CylinderGeometry(0.06, 0.06, 0.44, 6), timber, {
        x: 1.48,
        y: 0.19 + row * 0.1,
        z: 0.56 + j * 0.13 + row * 0.06,
        rz: Math.PI / 2,
        seed: 365 + row * 3 + j,
      });
    }
  }
  const barrelGeo = loftProfile(
    [
      { y: 0, rx: 0.13, rz: 0.13 },
      { y: 0.16, rx: 0.165, rz: 0.165 },
      { y: 0.32, rx: 0.13, rz: 0.13 },
    ],
    8,
  );
  addShaded(tierGroups[2], barrelGeo, 0x8c5e3c, { x: 0.96, y: 0.12, z: 0.62, seed: 369 });

  // --- TIER 4: Cantilevered Millwright Gallery Deck, Knee-Braces & Rear Tailpole ---
  addShaded(tierGroups[3], new THREE.CylinderGeometry(1.06, 0.88, 0.18, 8), timber, {
    y: 2.52,
    ry: Math.PI / 8,
    seed: 370,
  });
  // Diagonal timber knee-braces supporting gallery ring
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    addBeveledBlock(
      tierGroups[3],
      0.08,
      0.34,
      0.08,
      timberDark,
      Math.cos(a) * 0.86,
      2.34,
      Math.sin(a) * 0.86,
      { ry: -a, rz: 0.52, seed: 372 + i },
    );
  }
  // Upper turret drum & windshaft housing box
  addShaded(tierGroups[3], new THREE.CylinderGeometry(0.75, 0.8, 0.68, 8), plaster, {
    y: 2.94,
    ry: Math.PI / 8,
    seed: 371,
  });
  addBeveledBlock(tierGroups[3], 0.28, 0.28, 0.42, timberDark, 0, 3.04, 0.82, { seed: 379 });
  // Authentic angled rear timber tailpole descending behind the mill cap
  addBeveledBlock(tierGroups[3], 0.08, 2.35, 0.08, timber, 0, 2.05, -1.22, {
    rx: -0.44,
    seed: 380,
  });
  // Projecting timber grain-sack hoist beam with pulley & hanging burlap sack on turret flank!
  addBeveledBlock(tierGroups[3], 0.46, 0.07, 0.07, timberDark, -0.94, 2.94, 0.0, { seed: 381 });
  addMesh(
    tierGroups[3],
    new THREE.CylinderGeometry(0.012, 0.012, 0.44, 5),
    matte(0xc4a474, 0.9, 0.02),
    -1.12,
    2.7,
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
  addShaded(tierGroups[3], sackGeo, 0xd4b687, { x: -1.12, y: 2.26, z: 0, seed: 382 });

  // --- TIER 5: Four Intricately Latticed Rotating Linen Windmill Sails! ---
  const sailsHub = new THREE.Group();
  sailsHub.position.set(0, 3.04, 1.04);
  const hubMat = matte(hubAccent, 0.5, 0.35);
  addMesh(sailsHub, new THREE.CylinderGeometry(0.16, 0.18, 0.28, 8), hubMat, 0, 0, 0).rotation.x =
    Math.PI / 2;
  addMesh(sailsHub, new THREE.OctahedronGeometry(0.11, 0), matte(0x3a4354, 0.5, 0.45), 0, 0, 0.16);
  const timberMat = matte(timber, 0.86, 0.04);
  const linenMat = matte(0xfdf8ee, 0.9, 0.02);
  const trimMat = matte(sailTrim, 0.82, 0.04);

  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    // Main tapered wooden stock spar
    addMesh(arm, new THREE.BoxGeometry(0.08, 1.82, 0.075), timberMat, 0, 0.92, 0);
    // Outer lattice frame rail
    addMesh(arm, new THREE.BoxGeometry(0.04, 1.4, 0.04), timberMat, 0.48, 1.1, 0.03);
    // 6 transverse wooden lattice sail rungs
    for (let r = 0; r < 6; r++) {
      addMesh(
        arm,
        new THREE.BoxGeometry(0.5, 0.036, 0.036),
        timberMat,
        0.24,
        0.46 + r * 0.26,
        0.02,
      );
    }
    // Gently canted linen sail cloth sheet + terracotta tip trim band
    const cloth = addMesh(
      arm,
      new THREE.BoxGeometry(0.42, 1.32, 0.025),
      linenMat,
      0.25,
      1.1,
      0.048,
    );
    cloth.rotation.y = 0.14;
    const tip = addMesh(arm, new THREE.BoxGeometry(0.43, 0.1, 0.035), trimMat, 0.25, 1.71, 0.052);
    tip.rotation.y = 0.14;
    sailsHub.add(arm);
  }
  tierGroups[4].add(sailsHub);

  // --- TIER 6: Faceted Conical Slate Roof Cap, Chimney & Orchard Trees ---
  const capRoof = loftProfile(
    [
      { y: 0, rx: 0.96, rz: 0.96 },
      { y: 0.36, rx: 0.72, rz: 0.72 },
      { y: 0.78, rx: 0.36, rz: 0.36 },
      { y: 1.06, rx: 0.05, rz: 0.05 },
    ],
    8,
    { angleOffset: Math.PI / 8 },
  );
  addShaded(tierGroups[5], capRoof, slateRoof, {
    y: 3.24,
    jitter: 0.04,
    aoBottom: 0.12,
    seed: 390,
  });
  addShaded(tierGroups[5], new THREE.CylinderGeometry(0.03, 0.05, 0.36, 6), 0xdba848, {
    y: 4.44,
    roughness: 0.42,
    metalness: 0.5,
    seed: 391,
  });
  // Stone granary chimney with cap
  addBeveledBlock(tierGroups[5], 0.25, 0.62, 0.25, 0xa8553a, 1.56, 1.56, -0.35, { seed: 392 });
  addBeveledBlock(tierGroups[5], 0.31, 0.08, 0.31, fieldstone, 1.56, 1.9, -0.35, { seed: 393 });
  // Sculpted orchard trees with forked branches & alpine pine
  addSculptedBroadTree(tierGroups[5], -1.68, 0.12, -1.16, 0x358c56, 1.12, {
    highlightColor: 0x52ad6c,
    seed: 395,
  });
  addSculptedBroadTree(tierGroups[5], 1.76, 0.12, -1.36, 0x459e64, 0.92, {
    highlightColor: 0x67ba7e,
    seed: 405,
  });
  addSculptedPine(tierGroups[5], -0.46, 0.12, -1.96, 0.85, 0x287850, 415);

  // --- THRESHOLD 1 (>=3): Soft Sunlit Meadow God Rays ---
  const meadowBeam = createVolumetricBeam({
    topRadius: 0.35,
    bottomRadius: 1.48,
    height: 3.9,
    radialSegs: 12,
    color: 0xffe69c,
    opacity: 0.16,
  });
  const sunShaft = addMesh(
    raysGroup,
    meadowBeam.geometry,
    meadowBeam.material,
    0.48,
    2.45,
    0.3,
    false,
    false,
  );
  sunShaft.rotation.z = 0.24;

  // --- THRESHOLD 3 (>=6): Rising Chimney Smoke Puffs, Pollen Motes & Meadow Clouds ---
  const smokePuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const puffGeo = displaceWatertight(new THREE.IcosahedronGeometry(0.13 + i * 0.03, 0), {
      ampX: 0.03,
      ampY: 0.02,
      ampZ: 0.03,
      seed: 420 + i,
    });
    const p = addShaded(crownGroup, puffGeo, 0xf3eee4, {
      x: 1.56,
      y: 2.0 + i * 0.44,
      z: -0.35,
      roughness: 0.96,
      metalness: 0,
      castShadow: false,
      receiveShadow: false,
      seed: 425 + i,
    });
    p.userData = { idx: i };
    smokePuffs.push(p);
  }
  const motes = addGoldenMotes(crownGroup, 14, 0xffe066);
  addSculptedCloud(crownGroup, -2.95, 4.25, -1.35, 0.82, 0xfaf7f2, 435);

  const lanternMeshes = createSkyLanterns(root);
  const hearthLight = new THREE.PointLight(0xffcb66, 0, 6.2, 1.5);
  hearthLight.position.set(0.8, 1.5, 1.35);
  root.add(hearthLight);

  return {
    root,
    islandGroup,
    blueprintGroup,
    tierGroups,
    raysGroup,
    crownGroup,
    lanternMeshes,
    hearthLight,
    atmosphere: {
      dayBg: 0xeef5ec,
      goldenBg: 0xf8e9cf,
      twilightBg: 0x1c253a,
      darkBg: 0x131a2a,
      sunColor: 0xfff8e3,
      hemiSky: 0xf2faef,
      hemiGround: 0x5c8057,
    },
    animate: (t, builtCount) => {
      sailsHub.rotation.z = -t * 1.1;
      wheatTufts.forEach((w) => {
        const ph = (w.userData as { phase: number }).phase;
        w.rotation.z = Math.sin(t * 2.1 + ph) * 0.08;
      });
      smokePuffs.forEach((p, i) => {
        const cycle = (t * 0.42 + i * 0.25) % 1;
        p.position.y = 1.98 + cycle * 1.55;
        p.position.x = 1.56 + Math.sin(cycle * 5 + i) * 0.16;
        const sc = 0.48 + cycle * 0.88;
        p.scale.setScalar(sc * (1 - cycle * 0.36));
      });
      motes.forEach((m) => {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(t * d.speed + d.phase) * 0.24;
      });
      hearthLight.intensity = builtCount >= 3 ? 0.95 : 0;
    },
  };
}
