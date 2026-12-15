import * as THREE from 'three';
import {
  addArchFacade,
  addBeveledBlock,
  addBlueprintCone,
  addBlueprintCylinder,
  addCrescentMoon,
  addDriftingParticles,
  addFlutedColumn,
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
import { displaceWatertight, loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * Day 16 — CELESTIAL OBSERVATORY
 * Brass-Ringed Split-Dome Alpine Observatory on a Faceted Slate Crag.
 */
export function buildDay16Observatory(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xe3e7f7,
      goldenBg: 0x332b54,
      twilightBg: 0x151936,
      darkBg: 0x0d1024,
      sunColor: 0xffe8c6,
      hemiSky: 0xc2b8f5,
      hemiGround: 0x252b48,
    },
    {
      color: 0xb296ff,
      intensity: 0,
      distance: 8.2,
      decay: 1.5,
      x: 0,
      y: 2.35,
      z: 1.15,
    },
  );
  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  const ivory = 0xf1ebde;
  const ivoryWarm = 0xdcd2be;
  const ashlarMid = 0xe5ddcc;
  const slate = 0x2f3856;
  const slateLight = 0x455074;
  const brass = 0xe0aa3e;
  const indigoAccent = 0x43569e;
  const snowCap = 0xeff3fa;

  const brassMat = matte(brass, 0.34, 0.64);
  const darkIronMat = matte(slate, 0.56, 0.42);

  // --- ISLAND: High Faceted Slate Alpine Crag ---
  buildSculptedIsland(islandGroup, {
    topColor: 0x3b4464,
    rimColor: 0x4f5a7e,
    rockColor: 0x262e47,
    deepRockColor: 0x1a2036,
    radius: 3.3,
    depth: 2.0,
    sides: 10,
    cragginess: 0.27,
    seed: 1601,
  });

  // --- BLUEPRINT WIREFRAME ---
  addBlueprintCylinder(blueprintGroup, 2.38, 2.48, 0.32, 12, 0, 0.28, 0, 0x9b82f6);
  addBlueprintCylinder(blueprintGroup, 1.32, 1.44, 1.72, 12, 0, 1.38, 0, 0x9b82f6);
  addBlueprintCylinder(blueprintGroup, 1.72, 1.54, 0.22, 12, 0, 2.34, 0, 0x9b82f6);
  addBlueprintCylinder(blueprintGroup, 0.92, 1.28, 0.9, 12, 0, 2.94, 0, 0x9b82f6);
  addBlueprintCone(blueprintGroup, 0.92, 0.48, 12, 0, 3.63, 0, 0x9b82f6);

  // --- STAGE 1 (0): Circular Lower Terrace Plinth & Alpine Curb ---
  addShaded(stageGroups[0], new THREE.CylinderGeometry(2.42, 2.58, 0.26, 12), ivoryWarm, {
    y: 0.24,
    seed: 1605,
  });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    addBeveledBlock(
      stageGroups[0],
      0.32,
      0.14,
      0.16,
      slateLight,
      Math.sin(a) * 2.42,
      0.34,
      Math.cos(a) * 2.42,
      { ry: a, bevel: 0.015, seed: 1610 + i },
    );
  }

  // --- STAGE 2 (1): Tiered Star-Chart Terrace & Inlaid Golden Brass Compass Rose ---
  addShaded(stageGroups[1], new THREE.CylinderGeometry(2.08, 2.16, 0.16, 12), ivory, {
    y: 0.44,
    seed: 1625,
  });
  addShaded(stageGroups[1], new THREE.CylinderGeometry(1.88, 1.9, 0.04, 12), slate, {
    y: 0.53,
    seed: 1626,
  });
  const outerZodiac = addMesh(
    stageGroups[1],
    new THREE.TorusGeometry(1.74, 0.042, 6, 24),
    brassMat,
    0,
    0.56,
    0,
  );
  outerZodiac.rotation.x = Math.PI / 2;
  const innerZodiac = addMesh(
    stageGroups[1],
    new THREE.TorusGeometry(1.5, 0.024, 5, 24),
    brassMat,
    0,
    0.56,
    0,
  );
  innerZodiac.rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const isCardinal = i % 2 === 0;
    addBeveledBlock(
      stageGroups[1],
      isCardinal ? 0.08 : 0.045,
      0.032,
      isCardinal ? 0.42 : 0.24,
      brass,
      Math.sin(a) * 1.76,
      0.565,
      Math.cos(a) * 1.76,
      { ry: a, roughness: 0.36, metalness: 0.62, seed: 1630 + i },
    );
  }

  // --- STAGE 3 (2): Crescent Approach Stairs ---
  const stepCount = 5;
  for (let i = 0; i < stepCount; i++) {
    const t = i / (stepCount - 1);
    const radius = 2.82 - t * 0.64;
    const stepH = 0.085 * (i + 1);
    const arcGeo = new THREE.CylinderGeometry(
      radius,
      radius + 0.06,
      stepH,
      8,
      1,
      false,
      -0.38,
      0.76,
    );
    addShaded(stageGroups[2], arcGeo, i % 2 === 0 ? ivory : ashlarMid, {
      y: 0.1 + stepH * 0.5,
      seed: 1640 + i,
    });
  }
  for (const side of [-1, 1]) {
    const ang = side * 0.41;
    addBeveledBlock(
      stageGroups[2],
      0.16,
      0.34,
      0.78,
      ivoryWarm,
      Math.sin(ang) * 2.48,
      0.29,
      Math.cos(ang) * 2.48,
      { ry: ang, bevel: 0.016, seed: 1648 + side },
    );
    addShaded(stageGroups[2], new THREE.OctahedronGeometry(0.08, 0), brass, {
      x: Math.sin(ang) * 2.82,
      y: 0.48,
      z: Math.cos(ang) * 2.82,
      roughness: 0.35,
      metalness: 0.62,
      seed: 1652 + side,
    });
  }

  // --- STAGE 4 (3): Drum Ashlar Foundation Ring & Buttress Footings ---
  addShaded(stageGroups[3], new THREE.CylinderGeometry(1.48, 1.56, 0.24, 12), ivoryWarm, {
    y: 0.64,
    seed: 1656,
  });
  addShaded(stageGroups[3], new THREE.CylinderGeometry(1.42, 1.48, 0.12, 12), slate, {
    y: 0.78,
    seed: 1657,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    addBeveledBlock(
      stageGroups[3],
      0.42,
      0.26,
      0.56,
      ivoryWarm,
      Math.sin(a) * 1.46,
      0.66,
      Math.cos(a) * 1.46,
      { ry: a, bevel: 0.018, seed: 1660 + i },
    );
  }

  // --- STAGE 5 (4): Cylindrical Ivory Ashlar Observatory Drum ---
  const drumGeo = loftProfile(
    [
      { y: 0.82, rx: 1.42, rz: 1.42 },
      { y: 1.45, rx: 1.38, rz: 1.38 },
      { y: 2.18, rx: 1.33, rz: 1.33 },
    ],
    12,
    { angleOffset: Math.PI / 12 },
  );
  addShaded(stageGroups[4], drumGeo, ivory, { jitter: 0.028, seed: 1666 });
  // Ashlar stone stringcourse moldings around drum
  addShaded(stageGroups[4], new THREE.CylinderGeometry(1.41, 1.41, 0.075, 12), ivoryWarm, {
    y: 1.38,
    seed: 1667,
  });
  addShaded(stageGroups[4], new THREE.CylinderGeometry(1.38, 1.38, 0.12, 12), slate, {
    y: 2.08,
    seed: 1668,
  });

  // --- STAGE 6 (5): 4 Sculptural Stepped Stone Buttresses ---
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const buttress = new THREE.Group();
    buttress.rotation.y = a;
    addBeveledBlock(buttress, 0.34, 0.68, 0.48, ivoryWarm, 0, 1.12, 1.44, {
      bevel: 0.018,
      seed: 1672 + i * 3,
    });
    addBeveledBlock(buttress, 0.26, 0.66, 0.34, ivory, 0, 1.72, 1.38, {
      bevel: 0.016,
      seed: 1673 + i * 3,
    });
    addBeveledBlock(buttress, 0.3, 0.08, 0.4, slate, 0, 1.48, 1.43, {
      bevel: 0.012,
      seed: 1674 + i * 3,
    });
    addBeveledBlock(buttress, 0.28, 0.09, 0.36, slate, 0, 2.08, 1.38, {
      bevel: 0.012,
      seed: 1675 + i * 3,
    });
    stageGroups[5].add(buttress);
  }

  // --- STAGE 7 (6): Arched Stone Entrance Portal ---
  addArchFacade(stageGroups[6], {
    x: 0,
    y: 0.56,
    z: 1.44,
    width: 0.86,
    height: 1.14,
    depth: 0.28,
    archWidth: 0.52,
    archHeight: 0.86,
    style: 'round',
    color: ivory,
    archivoltColor: ivoryWarm,
    keystoneColor: brass,
    seed: 1690,
  });
  addBeveledBlock(stageGroups[6], 0.94, 0.1, 0.34, slate, 0, 1.72, 1.44, {
    bevel: 0.014,
    seed: 1692,
  });
  // Recessed glowing oak-and-brass portal transom
  addMesh(
    stageGroups[6],
    new THREE.BoxGeometry(0.46, 0.78, 0.08),
    emissiveGlow(0xffcf74, 1.2),
    0,
    0.96,
    1.37,
    false,
    false,
  );
  addBeveledBlock(stageGroups[6], 0.05, 0.76, 0.1, slate, 0, 0.96, 1.41, {
    bevel: 0.006,
    seed: 1694,
  });

  // --- STAGE 8 (7): Drum Clerestory Windows & Dentil Cornice ---
  const winAngles = [
    Math.PI * 0.5,
    -Math.PI * 0.5,
    Math.PI,
    Math.PI * 0.75,
    -Math.PI * 0.75,
    Math.PI * 0.18,
    -Math.PI * 0.18,
  ];
  winAngles.forEach((ang, idx) => {
    const isFrontFlank = Math.abs(ang) < 0.3;
    addWindow(stageGroups[7], {
      x: Math.sin(ang) * 1.37,
      y: isFrontFlank ? 1.68 : 1.54,
      z: Math.cos(ang) * 1.37,
      w: isFrontFlank ? 0.18 : 0.24,
      h: isFrontFlank ? 0.28 : 0.38,
      rotY: ang,
      glowColor: 0xffd584,
      frameColor: slate,
    });
    void idx;
  });

  // --- STAGE 9 (8): Encircling Observation Deck & Corbel Brackets ---
  addShaded(stageGroups[8], new THREE.CylinderGeometry(1.76, 1.46, 0.2, 12), slate, {
    y: 2.26,
    seed: 1700,
  });
  addShaded(stageGroups[8], new THREE.CylinderGeometry(1.8, 1.76, 0.08, 12), ivoryWarm, {
    y: 2.38,
    seed: 1701,
  });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    addBeveledBlock(
      stageGroups[8],
      0.12,
      0.2,
      0.24,
      ivoryWarm,
      Math.sin(a) * 1.46,
      2.12,
      Math.cos(a) * 1.46,
      { ry: a, bevel: 0.012, seed: 1705 + i },
    );
  }

  // --- STAGE 10 (9): Brass Observation Deck Railings ---
  for (const ry of [2.52, 2.68]) {
    const rail = addMesh(
      stageGroups[9],
      new THREE.TorusGeometry(1.68, 0.026, 5, 24),
      brassMat,
      0,
      ry,
      0,
    );
    rail.rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const px = Math.cos(a) * 1.68;
    const pz = Math.sin(a) * 1.68;
    addShaded(stageGroups[9], new THREE.CylinderGeometry(0.026, 0.032, 0.28, 6), brass, {
      x: px,
      y: 2.55,
      z: pz,
      roughness: 0.36,
      metalness: 0.62,
      seed: 1720 + i,
    });
    if (i % 3 === 0) {
      addMesh(stageGroups[9], new THREE.OctahedronGeometry(0.052, 0), brassMat, px, 2.73, pz);
    }
  }

  // --- STAGE 11 (10): Corner Deck Astrolabes on Fluted Pedestals ---
  const deckAstrolabes: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const ax = Math.sin(a) * 1.62;
    const az = Math.cos(a) * 1.62;
    addFlutedColumn(stageGroups[10], ax, 2.42, az, {
      height: 0.42,
      radius: 0.075,
      shaftColor: ivory,
      trimColor: ivoryWarm,
      capitalAccent: brass,
      seed: 1740 + i * 4,
    });
    const astro = new THREE.Group();
    astro.position.set(ax, 2.98, az);
    addMesh(astro, new THREE.TorusGeometry(0.15, 0.018, 5, 14), brassMat, 0, 0, 0);
    const innerRing = addMesh(
      astro,
      new THREE.TorusGeometry(0.11, 0.014, 5, 12),
      brassMat,
      0,
      0,
      0,
    );
    innerRing.rotation.y = Math.PI / 2;
    addMesh(
      astro,
      new THREE.OctahedronGeometry(0.065, 0),
      emissiveGlow(0xa892ff, 1.35),
      0,
      0,
      0,
      false,
      false,
    );
    stageGroups[10].add(astro);
    deckAstrolabes.push(astro);
  }

  // --- STAGE 12 (11): Rotating Brass Gear-Track Ring ---
  addShaded(stageGroups[11], new THREE.CylinderGeometry(1.36, 1.38, 0.16, 12), slate, {
    y: 2.5,
    seed: 1760,
  });
  const gearTrack = new THREE.Group();
  gearTrack.position.set(0, 2.58, 0);
  const trackTorus = addMesh(
    gearTrack,
    new THREE.TorusGeometry(1.36, 0.045, 6, 24),
    brassMat,
    0,
    0,
    0,
  );
  trackTorus.rotation.x = Math.PI / 2;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    addBeveledBlock(gearTrack, 0.08, 0.085, 0.11, brass, Math.sin(a) * 1.4, 0, Math.cos(a) * 1.4, {
      ry: a,
      bevel: 0.008,
      roughness: 0.34,
      metalness: 0.65,
      seed: 1765 + i,
    });
  }
  stageGroups[11].add(gearTrack);

  // --- STAGE 13 (12): Split Ivory Hemispherical Dome ---
  // Left & right split hemisphere shells leaving an authentic open viewing slit along Z
  addShaded(
    stageGroups[12],
    new THREE.SphereGeometry(1.3, 10, 7, 0.16, Math.PI * 0.84, 0, Math.PI / 2),
    ivory,
    { x: -0.06, y: 2.62, ry: Math.PI / 2, jitter: 0.025, seed: 1790 },
  );
  addShaded(
    stageGroups[12],
    new THREE.SphereGeometry(1.3, 10, 7, Math.PI + 0.16, Math.PI * 0.84, 0, Math.PI / 2),
    ivory,
    { x: 0.06, y: 2.62, ry: Math.PI / 2, jitter: 0.025, seed: 1791 },
  );
  // Subtle dark interior observatory dome bowl for authentic shadow depth inside the slit
  addMesh(
    stageGroups[12],
    new THREE.SphereGeometry(1.18, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.48),
    matte(0x1b2138, 0.92, 0.05),
    0,
    2.62,
    0,
    false,
    false,
  );
  // Sculpted ivory meridian ribs on outer shell
  for (const ang of [Math.PI * 0.22, -Math.PI * 0.22, Math.PI * 0.42, -Math.PI * 0.42]) {
    const rib = addMesh(
      stageGroups[12],
      new THREE.TorusGeometry(1.31, 0.024, 4, 12, Math.PI),
      matte(ivoryWarm, 0.82, 0.08),
      0,
      2.62,
      0,
    );
    rib.rotation.y = ang;
  }

  // --- STAGE 14 (13): Brass Slit Shutter Rails & Sliding Slate Shutters ---
  for (const sx of [-0.24, 0.24]) {
    const slitRail = addMesh(
      stageGroups[13],
      new THREE.TorusGeometry(1.32, 0.036, 5, 14, Math.PI),
      brassMat,
      sx,
      2.62,
      0,
    );
    slitRail.rotation.y = Math.PI / 2;

    const shutter = addMesh(
      stageGroups[13],
      new THREE.TorusGeometry(1.35, 0.052, 4, 12, Math.PI * 0.82),
      darkIronMat,
      sx * 1.38,
      2.63,
      0,
    );
    shutter.rotation.y = Math.PI / 2;
    shutter.rotation.z = 0.14;
  }
  const domeCollar = addMesh(
    stageGroups[13],
    new THREE.TorusGeometry(1.32, 0.038, 5, 20),
    brassMat,
    0,
    2.64,
    0,
  );
  domeCollar.rotation.x = Math.PI / 2;

  // --- STAGE 15 (14): Angled Faceted Brass Refractor Telescope ---
  const scopePivot = new THREE.Group();
  scopePivot.position.set(0, 3.16, 0.08);
  scopePivot.rotation.x = -0.62;

  // Equatorial mount pier & fork cradle
  addMesh(scopePivot, new THREE.CylinderGeometry(0.13, 0.16, 0.28, 8), darkIronMat, 0, -0.14, 0);
  const tubeGeo = loftProfile(
    [
      { y: -0.26, rx: 0.1, rz: 0.1 },
      { y: 0.06, rx: 0.21, rz: 0.21 },
      { y: 0.82, rx: 0.16, rz: 0.16 },
      { y: 1.18, rx: 0.15, rz: 0.15 },
      { y: 1.48, rx: 0.195, rz: 0.195 },
    ],
    8,
  );
  addShaded(scopePivot, tubeGeo, brass, { roughness: 0.34, metalness: 0.65, seed: 1805 });
  addShaded(scopePivot, new THREE.CylinderGeometry(0.205, 0.205, 0.16, 8), indigoAccent, {
    y: 1.38,
    seed: 1806,
  });
  // Parallel brass finder-scope + brackets
  addShaded(scopePivot, new THREE.CylinderGeometry(0.042, 0.052, 0.6, 6), brass, {
    x: 0.24,
    y: 0.54,
    roughness: 0.34,
    metalness: 0.65,
    seed: 1807,
  });
  for (const by of [0.34, 0.72]) {
    addMesh(scopePivot, new THREE.BoxGeometry(0.16, 0.034, 0.034), darkIronMat, 0.16, by, 0);
  }
  // Counterweight shaft & brass discs
  const cwRod = addMesh(
    scopePivot,
    new THREE.CylinderGeometry(0.022, 0.022, 0.46, 6),
    darkIronMat,
    -0.24,
    0.04,
    0,
  );
  cwRod.rotation.z = Math.PI / 2;
  addShaded(scopePivot, new THREE.CylinderGeometry(0.095, 0.095, 0.1, 8), brass, {
    x: -0.4,
    y: 0.04,
    rz: Math.PI / 2,
    roughness: 0.36,
    metalness: 0.62,
    seed: 1808,
  });
  // Luminous sapphire objective lens
  addMesh(
    scopePivot,
    new THREE.CylinderGeometry(0.16, 0.16, 0.04, 8),
    emissiveGlow(0x88dcff, 1.3),
    0,
    1.5,
    0,
    false,
    false,
  );
  stageGroups[14].add(scopePivot);

  // --- STAGE 16 (15): Twin Tilted Concentric Golden Brass Armillary Rings ---
  const ringOuter = new THREE.Group();
  ringOuter.position.set(0, 3.42, 0);
  ringOuter.rotation.set(0.42, 0.2, 0.18);
  addMesh(ringOuter, new THREE.TorusGeometry(1.86, 0.052, 6, 28), brassMat, 0, 0, 0);
  addMesh(ringOuter, new THREE.TorusGeometry(1.76, 0.02, 5, 28), brassMat, 0, 0, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const isCard = i % 2 === 0;
    addMesh(
      ringOuter,
      new THREE.OctahedronGeometry(isCard ? 0.11 : 0.06, 0),
      isCard ? emissiveGlow(0xffe28f, 1.3) : brassMat,
      Math.cos(a) * 1.86,
      Math.sin(a) * 1.86,
      0,
      false,
      false,
    );
  }

  const ringInner = new THREE.Group();
  ringInner.position.set(0, 3.42, 0);
  ringInner.rotation.set(1.12, -0.25, 0.3);
  addMesh(
    ringInner,
    new THREE.TorusGeometry(1.52, 0.042, 6, 24),
    matte(indigoAccent, 0.44, 0.46),
    0,
    0,
    0,
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    addMesh(
      ringInner,
      new THREE.OctahedronGeometry(0.08, 0),
      emissiveGlow(0xc8b5ff, 1.25),
      Math.cos(a) * 1.52,
      Math.sin(a) * 1.52,
      0,
      false,
      false,
    );
  }
  stageGroups[15].add(ringOuter, ringInner);

  // --- EMBELLISHMENT [0]: Alpine Pines, Snow-Dusted Boulders & Stone Sundial ---
  addSculptedPine(embellishmentGroups[0], -2.35, 0.12, -1.15, 0.94, 0x245650, 1820);
  addSculptedPine(embellishmentGroups[0], 2.28, 0.12, -1.24, 0.86, 0x1e4a47, 1825);
  addSculptedPine(embellishmentGroups[0], -2.02, 0.12, 1.48, 0.68, 0x2a6158, 1830);
  addSculptedPine(embellishmentGroups[0], 2.46, 0.12, 0.92, 0.72, 0x23524d, 1835);

  // Snow-dusted alpine crag boulders
  const boulderCoords: [number, number, number][] = [
    [-2.58, 0.22, 0.25],
    [2.52, 0.2, -0.22],
    [-1.45, 0.18, -2.28],
    [1.35, 0.2, -2.36],
  ];
  boulderCoords.forEach(([bx, by, bz], idx) => {
    const bGeo = displaceWatertight(new THREE.DodecahedronGeometry(0.24 + (idx % 2) * 0.06, 0), {
      ampX: 0.06,
      ampY: 0.05,
      ampZ: 0.06,
      seed: 1840 + idx,
    });
    const bm = addShaded(embellishmentGroups[0], bGeo, slateLight, {
      x: bx,
      y: by,
      z: bz,
      seed: 1850 + idx,
    });
    bm.scale.y = 0.72;
    addShaded(embellishmentGroups[0], new THREE.CylinderGeometry(0.16, 0.21, 0.05, 6), snowCap, {
      x: bx,
      y: by + 0.14,
      z: bz,
      seed: 1856 + idx,
    });
  });

  // Carved stone & brass equatorial sundial on front-left terrace
  const sundial = new THREE.Group();
  sundial.position.set(-1.58, 0.54, 1.18);
  addShaded(sundial, new THREE.CylinderGeometry(0.11, 0.15, 0.36, 8), ivoryWarm, {
    y: 0.18,
    seed: 1862,
  });
  addShaded(sundial, new THREE.CylinderGeometry(0.2, 0.18, 0.05, 10), ivory, {
    y: 0.38,
    seed: 1863,
  });
  addShaded(sundial, new THREE.ConeGeometry(0.06, 0.18, 3), brass, {
    y: 0.49,
    rx: -0.32,
    roughness: 0.36,
    metalness: 0.62,
    seed: 1864,
  });
  embellishmentGroups[0].add(sundial);

  // --- EMBELLISHMENT [1]: Crystalline Violet-Gold Starbeam & Warm Portal Glow ---
  const starbeamGroup = new THREE.Group();
  starbeamGroup.position.set(0, 3.22, 0.08);
  starbeamGroup.rotation.x = -0.58;
  const outerBeam = createVolumetricBeam({
    topRadius: 0.92,
    bottomRadius: 0.2,
    height: 3.1,
    radialSegs: 12,
    color: 0xa68cf8,
    opacity: 0.24,
  });
  const outerBeamMesh = addMesh(
    starbeamGroup,
    outerBeam.geometry,
    outerBeam.material,
    0,
    1.72,
    0,
    false,
    false,
  );
  const innerBeam = createVolumetricBeam({
    topRadius: 0.42,
    bottomRadius: 0.1,
    height: 2.8,
    radialSegs: 10,
    color: 0xffd782,
    opacity: 0.22,
  });
  const innerBeamMesh = addMesh(
    starbeamGroup,
    innerBeam.geometry,
    innerBeam.material,
    0,
    1.62,
    0,
    false,
    false,
  );
  embellishmentGroups[1].add(starbeamGroup);

  // Warm portal amber threshold glow disc
  addMesh(
    embellishmentGroups[1],
    new THREE.CylinderGeometry(0.54, 0.68, 0.02, 10),
    new THREE.MeshBasicMaterial({
      color: 0xffce72,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    0,
    0.58,
    1.68,
    false,
    false,
  );

  // --- EMBELLISHMENT [2]: Living Cosmic Stardust Motes & Orbital Sparkle Halo ---
  const stardust = addDriftingParticles(embellishmentGroups[2], {
    count: 18,
    kind: 'mote',
    colors: [0xffe394, 0xc3b0ff, 0x99dcff],
    spread: 3.1,
    minY: 1.2,
    maxY: 4.9,
    size: 0.055,
    seed: 1875,
  });
  const sparkleHalo = new THREE.Group();
  sparkleHalo.position.set(0, 3.42, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addMesh(
      sparkleHalo,
      new THREE.OctahedronGeometry(0.052, 0),
      emissiveGlow(i % 2 === 0 ? 0xffe494 : 0xc6b4ff, 1.35),
      Math.cos(a) * 2.15,
      Math.sin(i * 1.7) * 0.22,
      Math.sin(a) * 2.15,
      false,
      false,
    );
  }
  embellishmentGroups[2].add(sparkleHalo);

  // --- EMBELLISHMENT [3]: Crescent Moon, Twinkling Diamond Stars & High Veil Clouds ---
  const moonPivot = new THREE.Group();
  moonPivot.position.set(0, 4.95, 0);
  const crescent = addCrescentMoon(moonPivot, {
    x: 1.95,
    y: 0.1,
    z: -0.95,
    rotY: -0.45,
    radius: 0.46,
    color: 0xffe69c,
    starColor: 0xfff5cc,
    includeStars: true,
    seed: 1890,
  });
  void crescent;
  embellishmentGroups[3].add(moonPivot);

  const diamondStars = addGoldenMotes(embellishmentGroups[3], 18, 0xf8e7bd, 3.2, 2.2, 5.4);
  const skyCloudA = addSculptedCloud(
    embellishmentGroups[3],
    -2.15,
    4.75,
    -1.55,
    0.68,
    0xd8dcf2,
    1895,
  );
  const skyCloudB = addSculptedCloud(
    embellishmentGroups[3],
    1.75,
    4.45,
    -1.95,
    0.56,
    0xccd2ec,
    1898,
  );

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      const motionActive = embellishmentTier >= 2;
      const orbitSpeed = motionActive ? 1 : 0.35;

      // Smoothly orbiting concentric golden armillary rings
      ringOuter.rotation.y = elapsed * 0.48 * orbitSpeed;
      ringOuter.rotation.x = 0.42 + Math.sin(elapsed * 0.36) * 0.26;
      ringInner.rotation.z = -elapsed * 0.64 * orbitSpeed;
      ringInner.rotation.y = -0.25 + elapsed * 0.24 * orbitSpeed;
      gearTrack.rotation.y = elapsed * 0.16 * orbitSpeed;

      // Subtly tracking refractor telescope
      scopePivot.rotation.x = -0.62 + Math.sin(elapsed * 0.45) * (motionActive ? 0.08 : 0.025);
      scopePivot.rotation.y = Math.sin(elapsed * 0.3) * (motionActive ? 0.12 : 0.04);

      deckAstrolabes.forEach((astro, idx) => {
        astro.rotation.y = elapsed * (idx % 2 === 0 ? 0.85 : -0.85);
        astro.position.y = 2.98 + Math.sin(elapsed * 1.9 + idx * 1.6) * 0.035;
      });

      // Volumetric starbeam shimmer
      starbeamGroup.rotation.x = scopePivot.rotation.x;
      starbeamGroup.rotation.y = scopePivot.rotation.y;
      outerBeamMesh.rotation.y = elapsed * 0.32;
      (outerBeamMesh.material as THREE.MeshBasicMaterial).opacity =
        0.21 + Math.sin(elapsed * 2.0) * 0.05;
      (innerBeamMesh.material as THREE.MeshBasicMaterial).opacity =
        0.19 + Math.cos(elapsed * 2.4) * 0.045;

      // Cosmic stardust motes & orbital halo
      sparkleHalo.rotation.y = -elapsed * 0.38;
      sparkleHalo.rotation.z = Math.sin(elapsed * 0.4) * 0.14;
      stardust.particles.forEach((p) => {
        const a = p.angle + elapsed * 0.22 * p.speed;
        p.mesh.position.x = Math.cos(a) * p.radius;
        p.mesh.position.z = Math.sin(a) * p.radius;
        p.mesh.position.y = p.baseY + Math.sin(elapsed * 1.3 + p.phase) * 0.22;
        p.mesh.rotation.y = elapsed * p.spinSpeed;
      });

      // Crescent moon & diamond stars
      moonPivot.rotation.y = elapsed * 0.18;
      diamondStars.forEach((s) => {
        const d = s.userData as { baseY: number; phase: number; speed: number };
        s.rotation.y = elapsed * 1.3 + d.phase;
        s.scale.setScalar(0.68 + Math.sin(elapsed * 2.3 + d.phase) * 0.28);
      });
      skyCloudA.position.x = -2.15 + Math.sin(elapsed * 0.25) * 0.18;
      skyCloudB.position.x = 1.75 + Math.cos(elapsed * 0.22) * 0.16;

      // Hearth light contract: strictly 0 when structuralStage < 8 && embellishmentTier < 2
      const lit = structuralStage >= 8 || embellishmentTier >= 2;
      const baseIntensity = embellishmentTier >= 2 ? 1.42 : 0.96;
      hearthLight.intensity = lit ? baseIntensity + Math.sin(elapsed * 2.1) * 0.08 : 0;
    },
  };
}
