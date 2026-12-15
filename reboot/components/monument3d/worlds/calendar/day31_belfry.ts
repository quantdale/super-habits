import * as THREE from 'three';
import {
  addArchFacade,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addCirclingBirds,
  addGoldenMotes,
  addMesh,
  addSculptedCloud,
  addSculptedCypress,
  addShaded,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { displaceWatertight, loftProfile } from '@/reboot/studio3d/sculptKit';

function addSkyCrystalCluster(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  scale = 1,
  color = 0x74dcff,
  seed = 3180,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  const shards = [
    { x: 0, y: 0.22, z: 0, rx: 0, rz: 0, r: 0.085, h: 0.46 },
    { x: -0.09, y: 0.14, z: 0.04, rx: 0.15, rz: 0.34, r: 0.06, h: 0.32 },
    { x: 0.09, y: 0.13, z: -0.05, rx: -0.18, rz: -0.32, r: 0.055, h: 0.28 },
  ];
  const mat = emissiveGlow(color, 1.25);
  shards.forEach((s, i) => {
    const geo = new THREE.ConeGeometry(s.r, s.h, 5);
    const m = addMesh(g, geo, mat, s.x, s.y, s.z, false, false);
    m.rotation.set(s.rx, i * 0.8 + seed * 0.1, s.rz);
  });

  parent.add(g);
  return g;
}

/**
 * Day 31 — Floating Sky Belfry (Celestial Gothic Cloud-Perch Bell Tower & Spiral Stair)
 */
export function buildDay31Belfry(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xe8f0fa,
      goldenBg: 0xf6e4d5,
      twilightBg: 0x19213c,
      darkBg: 0x10162a,
      sunColor: 0xfff8eb,
      hemiSky: 0xe6f2ff,
      hemiGround: 0x7385a6,
    },
    {
      color: 0xffd278,
      intensity: 0,
      distance: 7.5,
      decay: 1.5,
      x: 0,
      y: 2.95,
      z: 0,
    },
  );

  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  const ivory = 0xf5f1e8;
  const stoneTrim = 0xd6cfc2;
  const cobaltRoof = 0x345ec9;
  const cobaltDark = 0x224192;
  const brass = 0xdfa73c;
  const crystalBlue = 0x76dcff;

  // Sculptural levitating sky-stone island with crystalline underside facets
  buildSculptedIsland(islandGroup, {
    topColor: 0xe9e4da,
    rimColor: 0xc2cbd9,
    rockColor: 0x8d99b0,
    deepRockColor: 0x6f7c94,
    radius: 2.95,
    depth: 2.22,
    sides: 9,
    cragginess: 0.28,
    seed: 3101,
  });

  // Crystalline underside quartz facets jutting beneath the floating rock spire
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const c = addSkyCrystalCluster(
      islandGroup,
      Math.cos(a) * 1.15,
      -1.18 - (i % 2) * 0.26,
      Math.sin(a) * 1.15,
      0.72,
      crystalBlue,
      3104 + i,
    );
    c.rotation.x = Math.PI;
  }

  // Custom architectural blueprint wireframe: octagonal sky plaza, 4-arch base, bell chamber & needle spire
  addBlueprintCylinder(blueprintGroup, 1.98, 2.08, 0.26, 8, 0, 0.25, 0, 0x3464dc);
  addBlueprintBox(blueprintGroup, 1.72, 1.72, 1.72, 0, 1.24, 0, 0x3464dc);
  addBlueprintBox(blueprintGroup, 1.38, 1.42, 1.38, 0, 2.96, 0, 0x3464dc);
  addBlueprintCone(blueprintGroup, 1.14, 1.84, 4, 0, 4.74, 0, 0x3464dc, Math.PI / 4);

  const brassMat = matte(brass, 0.34, 0.66);

  // =========================================================================
  // STAGES 0..3 — SKY PLAZA, CORNER OBELISKS, CURB & CENTRAL GIMBAL PLINTH
  // =========================================================================

  // Stage 0: Octagonal alabaster sky plaza deck & inlaid celestial brass meridian ring
  addShaded(stageGroups[0], new THREE.CylinderGeometry(1.94, 2.06, 0.26, 8), ivory, {
    y: 0.24,
    ry: Math.PI / 8,
    seed: 3110,
  });
  addShaded(stageGroups[0], new THREE.CylinderGeometry(1.38, 1.4, 0.04, 8), stoneTrim, {
    y: 0.38,
    ry: Math.PI / 8,
    seed: 3111,
  });
  addMesh(
    stageGroups[0],
    new THREE.TorusGeometry(1.14, 0.032, 5, 16),
    brassMat,
    0,
    0.4,
    0,
  ).rotation.x = Math.PI / 2;

  // Stage 1: Four corner carved stone obelisks with cobalt caps & sky-crystal tips
  for (const [i, [ox, oz]] of (
    [
      [-1.2, -1.2],
      [1.2, -1.2],
      [-1.2, 1.2],
      [1.2, 1.2],
    ] as const
  ).entries()) {
    addBeveledBlock(stageGroups[1], 0.32, 0.14, 0.32, stoneTrim, ox, 0.43, oz, {
      bevel: 0.015,
      seed: 3115 + i * 3,
    });
    addBeveledBlock(stageGroups[1], 0.22, 0.58, 0.22, ivory, ox, 0.76, oz, {
      bevel: 0.014,
      seed: 3116 + i * 3,
    });
    addShaded(stageGroups[1], new THREE.ConeGeometry(0.15, 0.28, 4), cobaltRoof, {
      x: ox,
      y: 1.18,
      z: oz,
      ry: Math.PI / 4,
      seed: 3117 + i * 3,
    });
    addMesh(
      stageGroups[1],
      new THREE.OctahedronGeometry(0.062, 0),
      emissiveGlow(crystalBlue, 1.3),
      ox,
      1.38,
      oz,
      false,
      false,
    );
  }

  // Stage 2: Cardinal plaza stone steps & low carved octagonal parapet bollards
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const stepG = new THREE.Group();
    stepG.rotation.y = a;
    addBeveledBlock(stepG, 0.72, 0.12, 0.28, stoneTrim, 0, 0.18, 2.02, {
      bevel: 0.012,
      seed: 3130 + i,
    });
    addBeveledBlock(stepG, 0.56, 0.1, 0.22, ivory, 0, 0.28, 1.88, {
      bevel: 0.01,
      seed: 3134 + i,
    });
    stageGroups[2].add(stepG);
  }

  // Stage 3: Ground Gothic corner pier pedestals & central sanctuary compass plinth
  for (const [px, pz] of [
    [-0.78, -0.78],
    [0.78, -0.78],
    [-0.78, 0.78],
    [0.78, 0.78],
  ]) {
    addBeveledBlock(stageGroups[3], 0.34, 0.16, 0.34, stoneTrim, px, 0.45, pz, {
      bevel: 0.016,
      seed: 3140,
    });
  }
  addShaded(stageGroups[3], new THREE.CylinderGeometry(0.32, 0.4, 0.14, 8), stoneTrim, {
    y: 0.44,
    seed: 3142,
  });

  // =========================================================================
  // STAGES 4..7 — FOUR-ARCH GOTHIC BASE, FLYING BUTTRESSES & LOWER SPIRAL STAIR
  // =========================================================================

  // Stage 4: Open four-arch Gothic belfry base (pointed arches with archivolts & cobalt keystones)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    addArchFacade(stageGroups[4], {
      x: Math.sin(a) * 0.72,
      y: 0.38,
      z: Math.cos(a) * 0.72,
      rotY: a,
      width: 1.62,
      height: 1.68,
      depth: 0.2,
      archWidth: 1.06,
      archHeight: 1.34,
      style: 'pointed',
      color: ivory,
      archivoltColor: stoneTrim,
      keystoneColor: cobaltRoof,
      seed: 3150 + i * 4,
    });
  }

  // Stage 5: Corner Gothic pier pilasters & 4 graceful flying buttresses springing from the obelisks
  for (const [i, [px, pz]] of (
    [
      [-0.78, -0.78],
      [0.78, -0.78],
      [-0.78, 0.78],
      [0.78, 0.78],
    ] as const
  ).entries()) {
    addBeveledBlock(stageGroups[5], 0.24, 1.72, 0.24, stoneTrim, px, 1.24, pz, {
      bevel: 0.02,
      seed: 3168 + i,
    });
    const ang = Math.atan2(px, pz);
    const flyer = new THREE.Group();
    flyer.rotation.y = ang;
    addBeveledBlock(flyer, 0.11, 0.14, 0.76, ivory, 0, 1.34, 1.38, {
      bevel: 0.012,
      rx: 0.68,
      seed: 3174 + i,
    });
    addBeveledBlock(flyer, 0.075, 0.08, 0.68, stoneTrim, 0, 1.18, 1.4, {
      bevel: 0.008,
      rx: 0.68,
      seed: 3178 + i,
    });
    stageGroups[5].add(flyer);
  }

  // Stage 6: Molded mid-tower Gothic cornice gallery deck & corner stone gargoyle corbels
  addBeveledBlock(stageGroups[6], 1.9, 0.2, 1.9, stoneTrim, 0, 2.12, 0, {
    bevel: 0.024,
    seed: 3185,
  });
  addBeveledBlock(stageGroups[6], 1.76, 0.09, 1.76, ivory, 0, 2.25, 0, {
    bevel: 0.014,
    seed: 3186,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    addBeveledBlock(
      stageGroups[6],
      0.12,
      0.1,
      0.34,
      stoneTrim,
      Math.sin(a) * 1.18,
      2.14,
      Math.cos(a) * 1.18,
      { bevel: 0.01, ry: a, seed: 3188 + i },
    );
  }

  /** Helper to build one Monument-Valley floating corbeled spiral step with brass rail post */
  const addFloatingSpiralStep = (parent: THREE.Object3D, idx: number, totalSteps: number) => {
    const a = (idx / totalSteps) * Math.PI * 1.65;
    const stepG = new THREE.Group();
    stepG.position.set(Math.cos(a) * 1.44, 0.46 + idx * 0.165, Math.sin(a) * 1.44);
    stepG.rotation.y = -a;
    addBeveledBlock(stepG, 0.56, 0.1, 0.28, ivory, 0, 0, 0, {
      bevel: 0.014,
      seed: 3200 + idx,
    });
    // Tapered inverted stone corbel wedge beneath each levitating step
    addShaded(stepG, new THREE.ConeGeometry(0.11, 0.16, 4), stoneTrim, {
      y: -0.12,
      rx: Math.PI,
      ry: Math.PI / 4,
      seed: 3220 + idx,
    });
    // Slender brass handrail post on the outer step edge
    addMesh(stepG, new THREE.CylinderGeometry(0.016, 0.016, 0.34, 4), brassMat, 0.22, 0.2, 0);
    parent.add(stepG);
  };

  // Stage 7: Gravity-defying spiraling floating exterior staircase — lower arc (steps 0..5)
  for (let i = 0; i < 6; i++) {
    addFloatingSpiralStep(stageGroups[7], i, 12);
  }

  // =========================================================================
  // STAGES 8..11 — UPPER SPIRAL STAIR, BELL CHAMBER GALLERY & GOLDEN BRASS BELL
  // =========================================================================

  // Stage 8: Gravity-defying spiraling floating exterior staircase — upper arc (steps 6..11)
  for (let i = 6; i < 12; i++) {
    addFloatingSpiralStep(stageGroups[8], i, 12);
  }

  // Stage 9: Open pointed-arch bell chamber gallery (4 faces) & slender Gothic corner piers
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    addArchFacade(stageGroups[9], {
      x: Math.sin(a) * 0.58,
      y: 2.26,
      z: Math.cos(a) * 0.58,
      rotY: a,
      width: 1.34,
      height: 1.42,
      depth: 0.18,
      archWidth: 0.88,
      archHeight: 1.14,
      style: 'pointed',
      color: ivory,
      archivoltColor: stoneTrim,
      keystoneColor: cobaltDark,
      seed: 3240 + i * 4,
    });
  }
  for (const [px, pz] of [
    [-0.64, -0.64],
    [0.64, -0.64],
    [-0.64, 0.64],
    [0.64, 0.64],
  ]) {
    addBeveledBlock(stageGroups[9], 0.2, 1.44, 0.2, stoneTrim, px, 2.98, pz, {
      bevel: 0.016,
      seed: 3258,
    });
  }

  // Stage 10: Upper belfry cornice, 4 corner Gothic pinnacle spirelets & oak bell headstock
  addBeveledBlock(stageGroups[10], 1.64, 0.18, 1.64, stoneTrim, 0, 3.7, 0, {
    bevel: 0.022,
    seed: 3264,
  });
  for (const [i, [px, pz]] of (
    [
      [-0.72, -0.72],
      [0.72, -0.72],
      [-0.72, 0.72],
      [0.72, 0.72],
    ] as const
  ).entries()) {
    addBeveledBlock(stageGroups[10], 0.16, 0.26, 0.16, ivory, px, 3.88, pz, {
      bevel: 0.012,
      seed: 3266 + i,
    });
    addShaded(stageGroups[10], new THREE.ConeGeometry(0.11, 0.44, 4), cobaltDark, {
      x: px,
      y: 4.22,
      z: pz,
      ry: Math.PI / 4,
      seed: 3270 + i,
    });
  }

  // Stage 11: Hanging lathe-sculpted GOLDEN BRASS BELL inside the open bell chamber!
  const bellPivot = new THREE.Group();
  bellPivot.position.set(0, 3.56, 0);
  // Heavy dark timber bell yoke headstock beam
  addBeveledBlock(bellPivot, 0.54, 0.12, 0.14, 0x5c4230, 0, -0.05, 0, {
    bevel: 0.012,
    seed: 3280,
  });
  // Authentic Lathe-sculpted sanctuary golden brass bell (crown -> waist -> flared sound bow)
  const bellPts = [
    new THREE.Vector2(0.05, 0.0),
    new THREE.Vector2(0.15, -0.04),
    new THREE.Vector2(0.18, -0.14),
    new THREE.Vector2(0.21, -0.32),
    new THREE.Vector2(0.32, -0.48),
    new THREE.Vector2(0.41, -0.58),
    new THREE.Vector2(0.37, -0.6),
    new THREE.Vector2(0.28, -0.5),
  ];
  addShaded(bellPivot, new THREE.LatheGeometry(bellPts, 10), brass, {
    y: -0.14,
    roughness: 0.32,
    metalness: 0.66,
    jitter: 0.028,
    seed: 3282,
  });
  for (const [ry, rr] of [
    [-0.42, 0.235],
    [-0.68, 0.385],
  ] as const) {
    addMesh(bellPivot, new THREE.TorusGeometry(rr, 0.015, 4, 10), brassMat, 0, ry, 0).rotation.x =
      Math.PI / 2;
  }
  addMesh(
    bellPivot,
    new THREE.OctahedronGeometry(0.1, 0),
    emissiveGlow(0xffe082, 1.3),
    0,
    -0.78,
    0,
    false,
    false,
  );
  stageGroups[11].add(bellPivot);

  // =========================================================================
  // STAGES 12..15 — COBALT NEEDLE SPIRE, DORMER SPIRELETS, STAR FINIAL & CRYSTAL
  // =========================================================================

  // Stage 12: Soaring cobalt-tiled Gothic needle spire (concave-swept faceted 4-sided needle)
  const spireGeo = loftProfile(
    [
      { y: 0, rx: 1.16, rz: 1.16 },
      { y: 0.38, rx: 0.82, rz: 0.82 },
      { y: 1.04, rx: 0.4, rz: 0.4 },
      { y: 1.78, rx: 0.05, rz: 0.05 },
    ],
    4,
    { angleOffset: Math.PI / 4 },
  );
  addShaded(stageGroups[12], spireGeo, cobaltRoof, {
    y: 3.78,
    jitter: 0.036,
    aoBottom: 0.14,
    seed: 3290,
  });

  // Stage 13: Four alabaster-and-cobalt dormer spirelets (lucarnes) & Gothic crocket buds along spire ribs
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const lucG = new THREE.Group();
    lucG.rotation.y = a;
    addBeveledBlock(lucG, 0.28, 0.34, 0.26, ivory, 0, 4.06, 0.6, {
      bevel: 0.014,
      seed: 3295 + i,
    });
    addShaded(lucG, new THREE.ConeGeometry(0.22, 0.34, 4), cobaltDark, {
      y: 4.38,
      z: 0.6,
      ry: Math.PI / 4,
      seed: 3300 + i,
    });
    addMesh(lucG, new THREE.OctahedronGeometry(0.04, 0), brassMat, 0, 4.58, 0.6);
    stageGroups[13].add(lucG);

    // Carved Gothic stone crocket buds climbing all 4 diagonal spire hip ribs
    const ribG = new THREE.Group();
    ribG.rotation.y = a + Math.PI / 4;
    for (let k = 0; k < 3; k++) {
      const frac = 0.22 + k * 0.26;
      const rr = (1 - frac) * 1.1 + 0.06;
      const yy = 3.82 + frac * 1.72;
      addShaded(ribG, new THREE.OctahedronGeometry(0.052 - k * 0.008, 0), stoneTrim, {
        y: yy,
        z: rr,
        seed: 3308 + i * 3 + k,
      });
    }
    stageGroups[13].add(ribG);
  }

  // Stage 14: Celestial multi-pointed star finial & burnished brass collar crowning the needle spire
  addMesh(stageGroups[14], new THREE.CylinderGeometry(0.06, 0.09, 0.16, 6), brassMat, 0, 5.62, 0);
  addMesh(stageGroups[14], new THREE.CylinderGeometry(0.022, 0.026, 0.42, 5), brassMat, 0, 5.88, 0);
  const starFinial = new THREE.Group();
  starFinial.position.set(0, 6.14, 0);
  const starMat = emissiveGlow(0xffe28a, 1.35);
  const vStar = addMesh(
    starFinial,
    new THREE.OctahedronGeometry(0.16, 0),
    starMat,
    0,
    0,
    0,
    false,
    false,
  );
  vStar.scale.set(0.45, 1.4, 0.45);
  const hStar = addMesh(
    starFinial,
    new THREE.OctahedronGeometry(0.16, 0),
    starMat,
    0,
    0,
    0,
    false,
    false,
  );
  hStar.scale.set(1.4, 0.45, 0.45);
  const dStar = addMesh(
    starFinial,
    new THREE.OctahedronGeometry(0.16, 0),
    starMat,
    0,
    0,
    0,
    false,
    false,
  );
  dStar.scale.set(0.45, 0.45, 1.4);
  stageGroups[14].add(starFinial);

  // Stage 15: Levitating azure sky-crystal core suspended inside a brass gimbal in the ground hall
  const crystalGroup = new THREE.Group();
  crystalGroup.position.set(0, 1.06, 0);
  const crystalCore = addMesh(
    crystalGroup,
    new THREE.OctahedronGeometry(0.22, 0),
    emissiveGlow(crystalBlue, 1.35),
    0,
    0,
    0,
    false,
    false,
  );
  crystalCore.scale.set(0.82, 1.32, 0.82);
  const crystalRing = addMesh(
    crystalGroup,
    new THREE.TorusGeometry(0.36, 0.022, 5, 16),
    brassMat,
    0,
    0,
    0,
  );
  stageGroups[15].add(crystalGroup);

  // =========================================================================
  // EMBELLISHMENT [0] — LANDSCAPE (Floating Sky-Islets & Glowing Sky Crystals)
  // =========================================================================

  // Glowing azure sky-crystal clusters sprouting around the octagonal sky plaza rim
  for (const [i, cx, cz, sc] of [
    [0, -2.18, 0.52, 0.84],
    [1, 2.22, -0.42, 0.78],
    [2, -0.45, -2.28, 0.82],
    [3, 0.62, 2.24, 0.74],
  ] as const) {
    addSkyCrystalCluster(embellishmentGroups[0], cx, 0.12, cz, sc, crystalBlue, 3330 + i * 5);
  }
  // Twin stationary miniature satellite rock-islets perched off the plaza edge
  for (const [i, ix, iy, iz] of [
    [0, -2.75, 0.55, 1.25],
    [1, 2.72, 0.85, -1.18],
  ] as const) {
    const ig = new THREE.Group();
    ig.position.set(ix, iy, iz);
    const rGeo = displaceWatertight(new THREE.ConeGeometry(0.38, 0.66, 6, 2), {
      radialAmp: 0.07,
      ampY: 0.04,
      seed: 3350 + i,
    });
    addShaded(ig, rGeo, 0x8d99b0, { y: -0.32, rx: Math.PI, seed: 3355 + i });
    addShaded(ig, new THREE.CylinderGeometry(0.4, 0.36, 0.12, 6), 0x6ca478, {
      y: 0.04,
      seed: 3360 + i,
    });
    addSculptedCypress(ig, 0, 0.08, 0, 0.5, 0x35855c, 3365 + i * 4);
    embellishmentGroups[0].add(ig);
  }

  // =========================================================================
  // EMBELLISHMENT [1] — ATMOSPHERIC LIGHT (Celestial Light Pillars & Bell Glow)
  // =========================================================================

  const skyBeam = createVolumetricBeam({
    topRadius: 0.32,
    bottomRadius: 0.98,
    height: 4.9,
    radialSegs: 12,
    color: 0xa8d8ff,
    opacity: 0.18,
  });
  addMesh(embellishmentGroups[1], skyBeam.geometry, skyBeam.material, 0, 2.65, 0, false, false);

  const bellChamberBeam = createVolumetricBeam({
    topRadius: 0.24,
    bottomRadius: 0.76,
    height: 2.2,
    radialSegs: 10,
    color: 0xffdc8a,
    opacity: 0.15,
  });
  addMesh(
    embellishmentGroups[1],
    bellChamberBeam.geometry,
    bellChamberBeam.material,
    0,
    2.96,
    0,
    false,
    false,
  );

  // =========================================================================
  // EMBELLISHMENT [2] — LIVING MOTION (Chime Halo & Orbiting Miniature Sky-Islets)
  // =========================================================================

  const chimeMat = new THREE.MeshBasicMaterial({
    color: 0xffe082,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const chimeRing = addMesh(
    embellishmentGroups[2],
    new THREE.TorusGeometry(0.72, 0.028, 5, 20),
    chimeMat,
    0,
    2.94,
    0,
    false,
    false,
  );
  chimeRing.rotation.x = Math.PI / 2;

  const isletsOrbit = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const islet = new THREE.Group();
    islet.position.set(Math.cos(a) * 2.95, 1.55 + i * 0.68, Math.sin(a) * 2.95);
    const rock = displaceWatertight(new THREE.ConeGeometry(0.38, 0.68, 6, 2), {
      radialAmp: 0.07,
      ampY: 0.04,
      seed: 3380 + i,
    });
    addShaded(islet, rock, 0x8d99b0, { y: -0.32, rx: Math.PI, jitter: 0.05, seed: 3385 + i });
    addShaded(islet, new THREE.CylinderGeometry(0.41, 0.38, 0.12, 6), 0x6ca478, {
      y: 0.04,
      seed: 3390 + i,
    });
    addSculptedCypress(islet, 0, 0.08, 0, 0.52, 0x35855c, 3395 + i * 5);
    isletsOrbit.add(islet);
  }
  embellishmentGroups[2].add(isletsOrbit);

  // =========================================================================
  // EMBELLISHMENT [3] — RADIANT CROWN (Cloud Ring Under Island, Motes & Birds)
  // =========================================================================

  // Luminous sculptural cloud ring nestled gracefully beneath the levitating sky island!
  const cloudRing = new THREE.Group();
  addSculptedCloud(cloudRing, -2.55, -0.25, 1.75, 0.88, 0xfaf7f2, 3410);
  addSculptedCloud(cloudRing, 2.65, -0.45, -1.55, 0.84, 0xf6f3ee, 3415);
  addSculptedCloud(cloudRing, 0.55, -0.75, 2.45, 0.76, 0xfaf7f2, 3420);
  addSculptedCloud(cloudRing, -1.65, -0.65, -2.25, 0.78, 0xf4f0ea, 3425);
  embellishmentGroups[3].add(cloudRing);

  const motes = addGoldenMotes(embellishmentGroups[3], 16, 0xffe08a, 3.3, 0.75, 5.5);
  const birds = addCirclingBirds(embellishmentGroups[3], {
    x: 0,
    y: 5.55,
    z: 0,
    count: 5,
    orbitRadius: 2.55,
    color: 0xfbf8f2,
    wingSpan: 0.28,
    seed: 3435,
  });

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      // Levitating azure crystal & brass gimbal inside the ground Gothic hall
      crystalCore.rotation.y = elapsed * 1.05;
      crystalRing.rotation.x = elapsed * 0.7;
      crystalRing.rotation.y = elapsed * 0.45;
      crystalGroup.position.y = 1.06 + Math.sin(elapsed * 2.1) * 0.065;

      // Rhythmic gently swinging golden brass bell & expanding golden chime halo
      const bellAmp = embellishmentTier >= 3 ? 0.28 : 0.14;
      bellPivot.rotation.z = Math.sin(elapsed * 2.05) * bellAmp;
      const ringPulse = (elapsed * 0.62) % 1;
      chimeRing.scale.setScalar(0.58 + ringPulse * 1.42);
      chimeMat.opacity = (1 - ringPulse) * 0.34;

      // Celestial star finial gentle spin & orbiting miniature sky-islets
      starFinial.rotation.y = elapsed * 0.75;
      isletsOrbit.rotation.y = elapsed * 0.22;
      cloudRing.rotation.y = elapsed * 0.05;

      // Volumetric celestial light pillars gentle pulse
      skyBeam.material.opacity = 0.15 + Math.sin(elapsed * 1.4) * 0.03;
      bellChamberBeam.material.opacity = 0.13 + Math.sin(elapsed * 1.8 + 0.6) * 0.025;

      // Glowing golden motes & celestial birds
      for (const m of motes) {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(elapsed * d.speed + d.phase) * 0.24;
      }
      birds.rotation.y = elapsed * 0.3;
      for (const b of birds.children) {
        const d = b.userData as {
          leftWing?: THREE.Object3D;
          rightWing?: THREE.Object3D;
          phase?: number;
          baseY?: number;
        };
        const flap = Math.sin(elapsed * 4.9 + (d.phase ?? 0)) * 0.33;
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
        const tierBoost = embellishmentTier >= 2 ? 0.35 : 0;
        hearthLight.intensity = 1.05 + tierBoost + Math.sin(elapsed * 3.2) * 0.12;
      }
    },
  };
}
