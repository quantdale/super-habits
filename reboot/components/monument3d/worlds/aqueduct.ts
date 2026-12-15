import * as THREE from 'three';
import {
  addArchFacade,
  addBeveledBlock,
  addBlueprintBox,
  addCarvedStairs,
  addGoldenMotes,
  addMesh,
  addSculptedCloud,
  addShaded,
  buildSculptedIsland,
  createSkyLanterns,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  toneColor,
  type BuiltStructureScene,
  type MaterialTone,
} from '@/reboot/components/monument3d/archKit';
import { displaceWatertight, loftProfile } from '@/reboot/studio3d/sculptKit';

function addDesertPalm(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  scale = 1,
  seed = 655,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  // Gently curving segmented desert palm trunk
  const trunk = loftProfile(
    [
      { y: 0, rx: 0.13, rz: 0.13 },
      { y: 0.45, rx: 0.1, rz: 0.1, ox: 0.08 },
      { y: 0.95, rx: 0.085, rz: 0.085, ox: 0.18 },
      { y: 1.45, rx: 0.07, rz: 0.07, ox: 0.24 },
    ],
    6,
  );
  addShaded(g, trunk, 0x8f6240, { jitter: 0.04, seed: seed + 1 });

  // 7 arching emerald palm fronds radiating from the crown
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.2;
    const frondG = new THREE.Group();
    frondG.position.set(0.24, 1.44, 0);
    frondG.rotation.y = a;
    const blade = new THREE.ConeGeometry(0.14, 0.82, 4);
    blade.scale(1, 1, 0.24);
    blade.translate(0, 0.41, 0);
    addShaded(frondG, blade, i % 2 === 0 ? 0x3b8c60 : 0x4da372, {
      rx: 1.18,
      jitter: 0.04,
      seed: seed + 10 + i,
    });
    g.add(frondG);
  }
  parent.add(g);
  return g;
}

function addDesertAgave(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  scale = 1,
  color = 0x3f8c73,
  seed = 650,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  // Two rings of radiating sculpted bladed agave leaves
  for (let ring = 0; ring < 2; ring++) {
    const count = ring === 0 ? 7 : 5;
    const tilt = ring === 0 ? 0.85 : 0.42;
    const len = ring === 0 ? 0.52 : 0.4;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + ring * 0.35;
      const blade = new THREE.ConeGeometry(0.085, len, 4);
      blade.scale(1, 1, 0.38);
      blade.translate(0, len / 2, 0);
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
 * 6. SATURDAY — CANYON AQUEDUCT (True Triple-Arch Roman Viaduct, Waterfall & Sundial)
 */
export function buildAqueduct(tones: MaterialTone[]): BuiltStructureScene {
  const root = new THREE.Group();
  const islandGroup = new THREE.Group();
  const blueprintGroup = new THREE.Group();
  const tierGroups = Array.from({ length: 6 }, () => new THREE.Group());
  const raysGroup = new THREE.Group();
  const crownGroup = new THREE.Group();
  root.add(islandGroup, blueprintGroup, ...tierGroups, raysGroup, crownGroup);

  const sandstone = 0xefd3b0;
  const sandstoneWarm = 0xe2bc92;
  const terracotta = 0xd2774f;
  const mesaDark = 0xb35938;
  const turquoise = 0x26a3b8;
  const brass = 0xdca53e;
  const banner1 = toneColor(tones, 4, 0xd4583b);
  const banner2 = toneColor(tones, 0, 0x3b63bf);

  // Stratified sedimentary canyon mesa island
  buildSculptedIsland(islandGroup, {
    topColor: 0xe6b98e,
    rimColor: 0xd18960,
    rockColor: 0xb96340,
    deepRockColor: 0x994c2e,
    radius: 3.4,
    depth: 1.85,
    sides: 11,
    cragginess: 0.24,
    seed: 601,
  });

  // Bespoke triple-arch Roman viaduct + watch-gate wireframe silhouette (0/6 blueprint)
  addBlueprintBox(blueprintGroup, 4.2, 2.25, 0.95, 0, 1.25, -0.55, 0xdf563b);
  addBlueprintBox(blueprintGroup, 0.56, 1.45, 1.1, -1.65, 3.28, -0.55, 0xdf563b);

  // --- TIER 1: Stepped Turquoise Oasis Pool Basin & Sculpted Desert Agave Rosettes ---
  addShaded(tierGroups[0], new THREE.CylinderGeometry(1.62, 1.56, 0.14, 9), sandstoneWarm, {
    x: 0.25,
    y: 0.14,
    z: 1.22,
    seed: 610,
  });
  addShaded(tierGroups[0], new THREE.CylinderGeometry(1.42, 1.32, 0.16, 9), turquoise, {
    x: 0.25,
    y: 0.19,
    z: 1.22,
    roughness: 0.36,
    metalness: 0.12,
    jitter: 0.025,
    seed: 611,
  });
  // Animated oasis surface water ripple ring around waterfall plunge
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xe2f9fc,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const splashRipple = addMesh(
    tierGroups[0],
    new THREE.RingGeometry(0.28, 0.42, 12),
    rippleMat,
    0.15,
    0.28,
    1.05,
    false,
    false,
  );
  splashRipple.rotation.x = -Math.PI / 2;

  addDesertAgave(tierGroups[0], -1.68, 0.12, 1.36, 0.92, 0x3b8a70, 615);
  addDesertAgave(tierGroups[0], 1.88, 0.12, 1.15, 1.05, 0x327d65, 625);

  // --- TIER 2: Monumental TRUE Triple-Arch Sandstone Roman Viaduct + Carved Voussoir Archivolts ---
  // Three pierced semicircular Roman arch spans side by side!
  for (const ax of [-1.2, 0, 1.2]) {
    addArchFacade(tierGroups[1], {
      x: ax,
      y: 0.12,
      z: -0.55,
      width: 1.22,
      height: 2.22,
      depth: 0.88,
      archWidth: 0.78,
      archHeight: 1.72,
      style: 'round',
      color: sandstone,
      archivoltColor: sandstoneWarm,
      keystoneColor: terracotta,
      seed: 640 + Math.round(ax * 10),
    });
  }
  // Carved terracotta spandrel medallions between adjacent Roman archways
  for (const mx of [-0.6, 0.6]) {
    for (const mz of [-0.09, -1.01]) {
      addShaded(tierGroups[1], new THREE.CylinderGeometry(0.14, 0.14, 0.06, 8), terracotta, {
        x: mx,
        y: 1.94,
        z: mz,
        rx: Math.PI / 2,
        seed: 648,
      });
    }
  }
  // Stepped battered pier buttresses & terracotta impost moldings on all 4 piers
  for (const px of [-1.82, -0.6, 0.6, 1.82]) {
    addBeveledBlock(tierGroups[1], 0.56, 0.24, 1.08, terracotta, px, 0.24, -0.55, {
      bevel: 0.025,
      seed: 650,
    });
    addBeveledBlock(tierGroups[1], 0.48, 0.14, 1.0, sandstoneWarm, px, 1.34, -0.55, {
      bevel: 0.018,
      seed: 651,
    });
  }
  // Projecting corbeled sandstone cornice running along full viaduct crown
  addBeveledBlock(tierGroups[1], 4.38, 0.14, 1.04, sandstoneWarm, 0, 2.34, -0.55, {
    bevel: 0.022,
    seed: 655,
  });

  // --- TIER 3: Channeled Aqueduct Water Trough, Crenellated Parapets & Carved Sluice Spout ---
  addBeveledBlock(tierGroups[2], 4.42, 0.22, 0.18, terracotta, 0, 2.52, -0.14, {
    bevel: 0.02,
    seed: 660,
  });
  addBeveledBlock(tierGroups[2], 4.42, 0.22, 0.18, terracotta, 0, 2.52, -0.96, {
    bevel: 0.02,
    seed: 661,
  });
  // Carved stone sluice spout projecting forward over the oasis pool
  addBeveledBlock(tierGroups[2], 0.74, 0.16, 0.46, sandstoneWarm, 0.15, 2.42, 0.08, {
    bevel: 0.018,
    seed: 662,
  });
  // Flowing turquoise channel water
  const channelWater = addShaded(
    tierGroups[2],
    new THREE.BoxGeometry(4.32, 0.12, 0.66),
    turquoise,
    {
      y: 2.48,
      z: -0.55,
      roughness: 0.35,
      metalness: 0.12,
      seed: 663,
    },
  );
  void channelWater;

  // --- TIER 4: Pierced Sandstone Mesa Watch-Gate Arch & Rock-Cut Cheek-Wall Staircase ---
  addArchFacade(tierGroups[3], {
    x: -1.65,
    y: 2.56,
    z: -0.55,
    rotY: Math.PI / 2,
    width: 1.08,
    height: 1.38,
    depth: 0.44,
    archWidth: 0.56,
    archHeight: 0.98,
    style: 'round',
    color: sandstone,
    archivoltColor: sandstoneWarm,
    keystoneColor: mesaDark,
    seed: 670,
  });
  // Stepped desert watch-gate crown cornice & adobe crenellations
  addBeveledBlock(tierGroups[3], 0.54, 0.16, 1.24, terracotta, -1.65, 4.0, -0.55, {
    bevel: 0.02,
    seed: 671,
  });
  for (const cz of [-1.02, -0.55, -0.08]) {
    addBeveledBlock(tierGroups[3], 0.36, 0.16, 0.22, mesaDark, -1.65, 4.16, cz, {
      bevel: 0.015,
      seed: 672,
    });
  }
  addCarvedStairs(tierGroups[3], {
    steps: 8,
    width: 0.58,
    totalHeight: 2.26,
    totalDepth: 1.72,
    color: sandstone,
    cheekColor: sandstoneWarm,
    x: -1.86,
    y: 0.12,
    z: 0.62,
    seed: 675,
  });

  // --- TIER 5: Cascading Turquoise Waterfall, Rising Mist & Woven Swallowtail Tapestries ---
  const waterMat = matte(0x35b8cc, 0.34, 0.12);
  const foamMat = matte(0xdcf7fa, 0.85, 0);
  const waterStrips: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const strip = addMesh(
      tierGroups[4],
      new THREE.BoxGeometry(0.54 - (i % 2) * 0.12, 0.32, 0.14),
      i % 3 === 0 ? foamMat : waterMat,
      0.15 + ((i % 3) - 1) * 0.05,
      2.3 - i * 0.28,
      0.22 + i * 0.11,
      false,
      false,
    );
    strip.userData = { idx: i };
    waterStrips.push(strip);
  }
  const mistPuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const puffGeo = displaceWatertight(new THREE.IcosahedronGeometry(0.15, 0), {
      ampX: 0.04,
      ampY: 0.03,
      ampZ: 0.04,
      seed: 680 + i,
    });
    const m = addShaded(tierGroups[4], puffGeo, 0xe4f9fb, {
      x: 0.15 + (i - 2.5) * 0.2,
      y: 0.28,
      z: 1.04,
      roughness: 0.94,
      metalness: 0,
      castShadow: false,
      receiveShadow: false,
      seed: 686 + i,
    });
    m.userData = { idx: i };
    mistPuffs.push(m);
  }

  // Hanging woven desert tapestries with brass rod & swallowtail notch swaying beneath arches!
  const banners: THREE.Group[] = [];
  for (const [bx, col] of [
    [-1.2, banner1],
    [1.2, banner2],
  ] as const) {
    const bg = new THREE.Group();
    bg.position.set(bx, 1.88, -0.09);
    addMesh(
      bg,
      new THREE.CylinderGeometry(0.02, 0.02, 0.42, 5),
      matte(brass, 0.4, 0.55),
      0,
      0,
      0,
    ).rotation.z = Math.PI / 2;
    const clothShape = new THREE.Shape();
    clothShape.moveTo(-0.15, 0);
    clothShape.lineTo(0.15, 0);
    clothShape.lineTo(0.15, -0.76);
    clothShape.lineTo(0, -0.58);
    clothShape.lineTo(-0.15, -0.76);
    clothShape.closePath();
    const clothGeo = new THREE.ExtrudeGeometry(clothShape, { depth: 0.03, bevelEnabled: false });
    addShaded(bg, clothGeo, col, { z: -0.015, jitter: 0.03, seed: 695 });
    tierGroups[4].add(bg);
    banners.push(bg);
  }

  // --- TIER 6: Sundial Summit Pavilion & Stone-Ringed Desert Campfire ---
  addShaded(tierGroups[5], new THREE.CylinderGeometry(0.68, 0.76, 0.22, 6), sandstone, {
    x: 1.56,
    y: 2.7,
    z: -0.55,
    seed: 700,
  });
  // Sculpted bronze-and-sandstone sundial gnomon blade + brass dial ring
  addMesh(
    tierGroups[5],
    new THREE.TorusGeometry(0.46, 0.028, 5, 12),
    matte(brass, 0.38, 0.6),
    1.56,
    2.82,
    -0.55,
  ).rotation.x = Math.PI / 2;
  const gnomonShape = new THREE.Shape();
  gnomonShape.moveTo(-0.34, 0);
  gnomonShape.lineTo(0.28, 0);
  gnomonShape.lineTo(0.12, 0.96);
  gnomonShape.closePath();
  const gnomonGeo = new THREE.ExtrudeGeometry(gnomonShape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 1,
  });
  gnomonGeo.translate(0, 0, -0.045);
  addShaded(tierGroups[5], gnomonGeo, mesaDark, {
    x: 1.56,
    y: 2.8,
    z: -0.55,
    ry: 0.4,
    seed: 702,
  });

  // Stone-ringed desert campfire with crossed logs & dual flickering flame tongues
  const fireX = 1.66;
  const fireZ = 1.56;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    addShaded(tierGroups[5], new THREE.DodecahedronGeometry(0.085, 0), mesaDark, {
      x: fireX + Math.cos(a) * 0.26,
      y: 0.18,
      z: fireZ + Math.sin(a) * 0.26,
      seed: 710 + i,
    });
  }
  for (const ry of [0.4, -0.7]) {
    addShaded(tierGroups[5], new THREE.CylinderGeometry(0.036, 0.042, 0.38, 5), 0x5c3c28, {
      x: fireX,
      y: 0.2,
      z: fireZ,
      rz: Math.PI / 2 - 0.18,
      ry,
      seed: 718,
    });
  }
  const fireFlame = addMesh(
    tierGroups[5],
    new THREE.OctahedronGeometry(0.17, 0),
    emissiveGlow(0xff8c38, 1.45),
    fireX,
    0.38,
    fireZ,
    false,
    false,
  );
  fireFlame.scale.set(0.85, 1.4, 0.85);
  // Twin sculpted terracotta amphorae beside campfire & arching oasis desert fan-palm!
  const ampGeo = loftProfile(
    [
      { y: 0, rx: 0.06, rz: 0.06 },
      { y: 0.14, rx: 0.13, rz: 0.13 },
      { y: 0.25, rx: 0.065, rz: 0.065 },
      { y: 0.31, rx: 0.095, rz: 0.095 },
    ],
    7,
  );
  addShaded(tierGroups[5], ampGeo, terracotta, { x: 2.16, y: 0.12, z: 1.46, seed: 719 });
  addShaded(tierGroups[5], ampGeo.clone(), sandstoneWarm, {
    x: 2.34,
    y: 0.12,
    z: 1.28,
    seed: 720,
  });
  addDesertPalm(tierGroups[5], 2.12, 0.12, 0.42, 0.98, 722);

  // --- THRESHOLD 1 (>=3): Soft Diagonal Golden Canyon Sun-Shafts ---
  const shaftBeam1 = createVolumetricBeam({
    topRadius: 0.34,
    bottomRadius: 1.18,
    height: 3.4,
    radialSegs: 12,
    color: 0xffd282,
    opacity: 0.11,
  });
  const shaft1 = addMesh(
    raysGroup,
    shaftBeam1.geometry,
    shaftBeam1.material,
    -0.35,
    2.1,
    0.15,
    false,
    false,
  );
  shaft1.rotation.z = -0.35;

  const shaftBeam2 = createVolumetricBeam({
    topRadius: 0.24,
    bottomRadius: 0.84,
    height: 3.0,
    radialSegs: 10,
    color: 0xffb866,
    opacity: 0.085,
  });
  const shaft2 = addMesh(
    raysGroup,
    shaftBeam2.geometry,
    shaftBeam2.material,
    0.85,
    1.95,
    0.08,
    false,
    false,
  );
  shaft2.rotation.z = -0.35;

  // --- THRESHOLD 3 (>=6): Warm Apricot Desert Clouds & Floating Embers ---
  addSculptedCloud(crownGroup, -2.85, 4.15, -1.55, 0.84, 0xfff0df, 725);
  const motes = addGoldenMotes(crownGroup, 14, 0xffbe66);

  const lanternMeshes = createSkyLanterns(root);
  const hearthLight = new THREE.PointLight(0xff9e44, 0, 7.0, 1.5);
  hearthLight.position.set(1.25, 1.45, 1.45);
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
      dayBg: 0xf9efe2,
      goldenBg: 0xf6d0b2,
      twilightBg: 0x281b2c,
      darkBg: 0x1b1320,
      sunColor: 0xffe9c2,
      hemiSky: 0xfff0dc,
      hemiGround: 0xb36446,
    },
    animate: (t, builtCount) => {
      waterStrips.forEach((w, i) => {
        const flow = (t * 1.42 + i / waterStrips.length) % 1;
        w.position.y = 2.4 - flow * 2.16;
        w.position.z = 0.08 + flow * 0.98;
        w.scale.y = 0.72 + Math.sin(flow * Math.PI) * 0.52;
      });
      splashRipple.scale.setScalar(0.85 + ((t * 0.95) % 1) * 0.95);
      rippleMat.opacity = (1 - ((t * 0.95) % 1)) * 0.5;
      mistPuffs.forEach((m, i) => {
        const cycle = (t * 0.78 + i * 0.17) % 1;
        m.position.y = 0.24 + cycle * 0.56;
        m.scale.setScalar((1 - cycle) * 1.1);
      });
      banners.forEach((b, i) => {
        b.rotation.x = Math.sin(t * 2.2 + i * 1.5) * 0.12 + 0.05;
      });
      fireFlame.scale.set(0.85, 1.25 + Math.sin(t * 7.2) * 0.24, 0.85);
      fireFlame.rotation.y = t * 2.3;
      motes.forEach((m) => {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(t * d.speed + d.phase) * 0.24;
      });
      hearthLight.intensity = builtCount >= 3 ? 1.15 + Math.sin(t * 5.8) * 0.16 : 0;
    },
  };
}
