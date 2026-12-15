import * as THREE from 'three';
import {
  addArchFacade,
  addBalustrade,
  addBannerString,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCylinder,
  addBoat,
  addCarvedStairs,
  addClockDial,
  addDriftingParticles,
  addFireworkBurst,
  addFlutedColumn,
  addMesh,
  addSculptedCloud,
  addShaded,
  addWaterPool,
  addWindow,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
  type MonumentAtmosphere,
} from '@/reboot/components/monument3d/archKit';
import { loftProfile } from '@/reboot/studio3d/sculptKit';

const ATMOSPHERE: MonumentAtmosphere = {
  dayBg: 0x3b4d75,
  goldenBg: 0x263154,
  twilightBg: 0x18203d,
  darkBg: 0x0d1226,
  sunColor: 0xffe7a8,
  hemiSky: 0x6f84b8,
  hemiGround: 0x232d4a,
};

/**
 * Festival 07: New Year's Eve — Midnight Harbour Grand Arch
 * Waterfront Beaux-Arts curved triple-portal triumphal harbour arch clad in ivory limestone
 * & midnight-indigo brass trim, illuminated circular midnight countdown clock, gilded gallery,
 * and a slender crystal-drop mast topped by a faceted glowing champagne-crystal sphere.
 */
export function buildFestNewYearsEve(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(ATMOSPHERE, {
    color: 0xffe494,
    distance: 9.0,
    decay: 1.45,
    x: 0,
    y: 2.8,
    z: 0.35,
  });

  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  // Palette
  const midnightIndigo = 0x1b2340;
  const champagneGold = 0xe6b84c;
  const ivoryLimestone = 0xefe8d8;
  const travertine = 0xd8cdb8;
  const champagneGlow = 0xfff2b2;
  const harbourWater = 0x1a3e5e;
  const harbourDeep = 0x10273d;

  const goldMat = matte(champagneGold, 0.34, 0.62);
  const crystalGlowMat = emissiveGlow(champagneGlow, 1.45);
  const goldGlowMat = emissiveGlow(champagneGold, 1.3);

  // ---------- ISLAND: Waterfront Harbour Promenade Island ----------
  buildSculptedIsland(islandGroup, {
    topColor: travertine,
    rimColor: 0x8e8679,
    rockColor: 0x3e4659,
    deepRockColor: 0x262d3d,
    radius: 3.45,
    depth: 1.72,
    sides: 12,
    cragginess: 0.18,
    seed: 701,
  });

  // Reflective midnight harbour pool along the front waterfront promenade
  addWaterPool(islandGroup, {
    x: 0,
    y: 0.12,
    z: 1.82,
    width: 4.5,
    depth: 1.85,
    shape: 'rect',
    waterColor: harbourWater,
    copingColor: ivoryLimestone,
    basinColor: harbourDeep,
    copingHeight: 0.11,
    seed: 705,
  });

  // ---------- BLUEPRINT: Curved Triple-Portal Harbour Grand Arch Wireframe ----------
  const bpColor = 0xe6b84c;
  addBlueprintBox(blueprintGroup, 4.4, 0.44, 1.9, 0, 0.35, -0.35, bpColor);
  addBlueprintBox(blueprintGroup, 2.25, 2.35, 1.25, 0, 1.72, -0.55, bpColor);
  addBlueprintBox(blueprintGroup, 1.15, 1.95, 1.05, -1.65, 1.52, -0.25, bpColor);
  addBlueprintBox(blueprintGroup, 1.15, 1.95, 1.05, 1.65, 1.52, -0.25, bpColor);
  addBlueprintBox(blueprintGroup, 1.85, 0.92, 1.0, 0, 3.36, -0.55, bpColor);
  addBlueprintCylinder(blueprintGroup, 0.14, 0.22, 1.65, 8, 0, 4.65, -0.55, bpColor);
  addBlueprintCylinder(blueprintGroup, 0.38, 0.38, 0.72, 8, 0, 5.75, -0.55, bpColor);

  // ---------- STAGES 0..3: Harbour Quay Terraces, Curved Balustrades, Pier Plinths, Paving ----------

  // Stage 0: Stepped Beaux-Arts travertine harbour quay terrace & semicircular podium
  addBeveledBlock(stageGroups[0], 4.85, 0.24, 2.1, travertine, 0, 0.24, -0.45, {
    bevel: 0.03,
    seed: 710,
  });
  addBeveledBlock(stageGroups[0], 4.45, 0.22, 1.75, ivoryLimestone, 0, 0.46, -0.52, {
    bevel: 0.025,
    seed: 711,
  });
  // Rear promenade curved terrace lobe
  addShaded(stageGroups[0], new THREE.CylinderGeometry(2.15, 2.28, 0.24, 10), travertine, {
    y: 0.24,
    z: -1.15,
    seed: 712,
  });

  // Stage 1: Curved Beaux-Arts travertine balustrade terraces & waterfront grand stairs
  addCarvedStairs(stageGroups[1], {
    steps: 4,
    width: 1.52,
    totalHeight: 0.44,
    totalDepth: 0.62,
    color: ivoryLimestone,
    cheekColor: travertine,
    x: 0,
    y: 0.12,
    z: 0.65,
    hasCheeks: true,
    seed: 714,
  });
  for (const side of [-1, 1]) {
    addBalustrade(stageGroups[1], {
      length: 1.48,
      height: 0.3,
      color: ivoryLimestone,
      trimColor: travertine,
      x: side * 1.68,
      y: 0.36,
      z: 0.62,
      rotY: side * -0.18,
      posts: 5,
      seed: 716 + side,
    });
    addBalustrade(stageGroups[1], {
      length: 1.32,
      height: 0.3,
      color: ivoryLimestone,
      trimColor: travertine,
      x: side * 1.52,
      y: 0.36,
      z: -1.68,
      rotY: side * 0.24,
      posts: 5,
      seed: 720 + side,
    });
  }

  // Stage 2: Four massive rusticated pier plinths clad in limestone & midnight-indigo trim
  const pierXs = [-2.02, -0.92, 0.92, 2.02];
  pierXs.forEach((px, idx) => {
    const isInner = idx === 1 || idx === 2;
    const pz = isInner ? -0.55 : -0.26;
    const pw = isInner ? 0.68 : 0.56;
    const pd = isInner ? 1.18 : 0.96;
    addBeveledBlock(stageGroups[2], pw, 0.34, pd, midnightIndigo, px, 0.72, pz, {
      bevel: 0.02,
      ry: isInner ? 0 : px < 0 ? 0.22 : -0.22,
      seed: 724 + idx,
    });
    addBeveledBlock(stageGroups[2], pw * 1.06, 0.08, pd * 1.06, champagneGold, px, 0.91, pz, {
      bevel: 0.01,
      ry: isInner ? 0 : px < 0 ? 0.22 : -0.22,
      roughness: 0.36,
      metalness: 0.58,
      seed: 728 + idx,
    });
  });

  // Stage 3: Midnight-indigo brass-inlaid promenade paving & waterfront harbour quay curb
  addBeveledBlock(stageGroups[3], 2.2, 0.04, 1.38, midnightIndigo, 0, 0.58, -0.55, {
    bevel: 0.008,
    seed: 732,
  });
  addBeveledBlock(stageGroups[3], 1.55, 0.05, 0.12, champagneGold, 0, 0.59, 0.14, {
    bevel: 0.006,
    roughness: 0.36,
    metalness: 0.6,
    seed: 733,
  });
  // Harbour quay twin ceremonial stone bollards flanking stairs
  for (const sx of [-1.05, 1.05]) {
    addShaded(stageGroups[3], new THREE.CylinderGeometry(0.09, 0.11, 0.36, 8), midnightIndigo, {
      x: sx,
      y: 0.54,
      z: 0.78,
      seed: 735 + sx,
    });
    addShaded(stageGroups[3], new THREE.OctahedronGeometry(0.085, 0), champagneGold, {
      x: sx,
      y: 0.77,
      z: 0.78,
      roughness: 0.34,
      metalness: 0.62,
      seed: 737 + sx,
    });
  }

  // ---------- STAGES 4..7: Monumental Curved Triple-Portal Grand Arch & Columns ----------

  // Stage 4: Central monumental triumphal portal arch in ivory limestone
  addArchFacade(stageGroups[4], {
    x: 0,
    y: 0.94,
    z: -0.55,
    width: 2.38,
    height: 2.08,
    depth: 1.06,
    archWidth: 1.32,
    archHeight: 1.66,
    style: 'round',
    color: ivoryLimestone,
    archivoltColor: champagneGold,
    keystoneColor: champagneGold,
    seed: 740,
  });

  // Stage 5: Sweeping curved left & right flanking harbour portals (angled gracefully toward harbour)
  for (const side of [-1, 1]) {
    const wx = side * 1.64;
    const wz = -0.34;
    const wRot = side * -0.22;
    addArchFacade(stageGroups[5], {
      x: wx,
      y: 0.94,
      z: wz,
      rotY: wRot,
      width: 1.18,
      height: 1.74,
      depth: 0.84,
      archWidth: 0.62,
      archHeight: 1.24,
      style: 'round',
      color: ivoryLimestone,
      archivoltColor: midnightIndigo,
      keystoneColor: champagneGold,
      seed: 744 + side,
    });
  }

  // Stage 6: Paired classical fluted Beaux-Arts columns framing both faces of the grand arch
  const colPositions: [number, number][] = [
    [-1.02, 0.04],
    [1.02, 0.04],
    [-1.02, -1.14],
    [1.02, -1.14],
    [-2.14, 0.2],
    [2.14, 0.2],
  ];
  colPositions.forEach(([cx, cz], idx) => {
    addFlutedColumn(stageGroups[6], cx, 0.94, cz, {
      height: idx < 4 ? 1.98 : 1.66,
      radius: idx < 4 ? 0.13 : 0.105,
      shaftColor: ivoryLimestone,
      trimColor: travertine,
      capitalAccent: champagneGold,
      seed: 750 + idx * 5,
    });
  });

  // Stage 7: Midnight-indigo & brass decorative spandrel panels & warm pier gallery windows
  for (const side of [-1, 1]) {
    // Glowing brass-framed harbour gallery niches inside outer wing piers
    addWindow(stageGroups[7], {
      x: side * 2.18,
      y: 1.72,
      z: -0.22,
      w: 0.28,
      h: 0.54,
      rotY: side * (Math.PI / 2 - 0.22),
      glowColor: champagneGlow,
      frameColor: midnightIndigo,
      mullions: true,
    });
    // Midnight-indigo inlaid spandrel plaques on central arch front & back
    for (const sz of [0.02, -1.12]) {
      addBeveledBlock(stageGroups[7], 0.36, 0.26, 0.06, midnightIndigo, side * 0.84, 2.74, sz, {
        bevel: 0.008,
        seed: 760 + side,
      });
      addMesh(
        stageGroups[7],
        new THREE.OctahedronGeometry(0.065, 0),
        goldMat,
        side * 0.84,
        2.74,
        sz + (sz > -0.5 ? 0.04 : -0.04),
        false,
        false,
      );
    }
  }

  // ---------- STAGES 8..11: Entablature, Attic Pedestal, Midnight Countdown Clock & Gilded Gallery ----------

  // Stage 8: Projecting classical entablature, midnight-indigo frieze & gilded cornice across all 3 portals
  addBeveledBlock(stageGroups[8], 2.66, 0.18, 1.28, midnightIndigo, 0, 3.1, -0.55, {
    bevel: 0.018,
    seed: 765,
  });
  addBeveledBlock(stageGroups[8], 2.82, 0.14, 1.4, ivoryLimestone, 0, 3.25, -0.55, {
    bevel: 0.02,
    seed: 766,
  });
  addBeveledBlock(stageGroups[8], 2.74, 0.055, 1.34, champagneGold, 0, 3.01, -0.55, {
    bevel: 0.008,
    roughness: 0.34,
    metalness: 0.62,
    seed: 767,
  });
  for (const side of [-1, 1]) {
    addBeveledBlock(stageGroups[8], 1.34, 0.16, 1.0, midnightIndigo, side * 1.66, 2.74, -0.34, {
      bevel: 0.015,
      ry: side * -0.22,
      seed: 768 + side,
    });
    addBeveledBlock(stageGroups[8], 1.44, 0.12, 1.08, ivoryLimestone, side * 1.66, 2.87, -0.34, {
      bevel: 0.016,
      ry: side * -0.22,
      seed: 770 + side,
    });
  }

  // Stage 9: Monumental central attic pedestal with curved stone scroll volutes
  addBeveledBlock(stageGroups[9], 1.96, 0.88, 1.02, ivoryLimestone, 0, 3.74, -0.55, {
    bevel: 0.024,
    seed: 774,
  });
  addBeveledBlock(stageGroups[9], 2.1, 0.12, 1.14, champagneGold, 0, 4.22, -0.55, {
    bevel: 0.016,
    roughness: 0.36,
    metalness: 0.58,
    seed: 775,
  });
  for (const side of [-1, 1]) {
    // Sculpted Beaux-Arts scroll volutes flanking the attic
    addBeveledBlock(stageGroups[9], 0.34, 0.56, 0.42, travertine, side * 1.12, 3.58, -0.55, {
      bevel: 0.03,
      rz: side * 0.24,
      seed: 776 + side,
    });
    addShaded(stageGroups[9], new THREE.CylinderGeometry(0.14, 0.14, 0.46, 8), champagneGold, {
      x: side * 1.2,
      y: 3.44,
      z: -0.55,
      rx: Math.PI / 2,
      roughness: 0.34,
      metalness: 0.6,
      seed: 778 + side,
    });
  }

  // Stage 10: Illuminated circular midnight countdown clock medallion (front & rear matching plaque)
  const frontClock = addClockDial(stageGroups[10], {
    x: 0,
    y: 3.74,
    z: -0.02,
    radius: 0.42,
    faceColor: champagneGlow,
    rimColor: champagneGold,
    handColor: midnightIndigo,
    accentColor: champagneGold,
    astronomical: false,
    seed: 782,
  });
  // Soft glowing halo ring behind the midnight countdown clock
  const clockHaloGeo = new THREE.CylinderGeometry(0.49, 0.49, 0.05, 16);
  clockHaloGeo.rotateX(Math.PI / 2);
  addMesh(stageGroups[10], clockHaloGeo, goldGlowMat, 0, 3.74, -0.05, false, false);

  // Rear matching midnight-indigo & gold rosette clock medallion
  addClockDial(stageGroups[10], {
    x: 0,
    y: 3.74,
    z: -1.08,
    rotY: Math.PI,
    radius: 0.36,
    faceColor: midnightIndigo,
    rimColor: champagneGold,
    handColor: champagneGlow,
    astronomical: true,
    seed: 785,
  });

  // Stage 11: Crowning gilded balustrade gallery & corner torchere urns
  for (const side of [-1, 1]) {
    addBalustrade(stageGroups[11], {
      length: 1.24,
      height: 0.28,
      color: champagneGold,
      trimColor: ivoryLimestone,
      x: side * 1.66,
      y: 2.93,
      z: 0.08,
      rotY: side * -0.22,
      posts: 5,
      seed: 788 + side,
    });
    // Gilded corner torchere urns perched atop the wing corners
    addShaded(stageGroups[11], new THREE.CylinderGeometry(0.11, 0.07, 0.28, 8), champagneGold, {
      x: side * 2.18,
      y: 3.12,
      z: 0.14,
      roughness: 0.34,
      metalness: 0.62,
      seed: 790 + side,
    });
    addMesh(
      stageGroups[11],
      new THREE.OctahedronGeometry(0.095, 0),
      crystalGlowMat,
      side * 2.18,
      3.34,
      0.14,
      false,
      false,
    );
  }
  addBalustrade(stageGroups[11], {
    length: 1.88,
    height: 0.24,
    color: champagneGold,
    trimColor: midnightIndigo,
    x: 0,
    y: 4.28,
    z: -0.05,
    posts: 7,
    seed: 794,
  });

  // ---------- STAGES 12..15: Cupola Base, Crystal-Drop Mast, Cradle & Champagne Crystal Sphere ----------

  // Stage 12: Stepped octagonal midnight-indigo & gold cupola pedestal
  addShaded(stageGroups[12], new THREE.CylinderGeometry(0.56, 0.72, 0.34, 8), midnightIndigo, {
    y: 4.44,
    z: -0.55,
    seed: 796,
  });
  addShaded(stageGroups[12], new THREE.CylinderGeometry(0.42, 0.56, 0.22, 8), champagneGold, {
    y: 4.72,
    z: -0.55,
    roughness: 0.32,
    metalness: 0.64,
    seed: 797,
  });

  // Stage 13: Slender central crystal-drop lattice mast & gilded collar rings
  const mastBaseY = 4.82;
  addShaded(stageGroups[13], new THREE.CylinderGeometry(0.06, 0.12, 1.38, 8), champagneGold, {
    y: mastBaseY + 0.69,
    z: -0.55,
    roughness: 0.3,
    metalness: 0.66,
    seed: 798,
  });
  for (let r = 0; r < 4; r++) {
    const ry = mastBaseY + 0.22 + r * 0.32;
    const rad = 0.22 - r * 0.03;
    addShaded(stageGroups[13], new THREE.CylinderGeometry(rad, rad, 0.05, 8), midnightIndigo, {
      y: ry,
      z: -0.55,
      seed: 800 + r,
    });
  }

  // Stage 14: Sculpted brass equatorial cradle & filigree collar supporting the countdown sphere
  const sphereY = mastBaseY + 1.56;
  const cradleGeo = loftProfile(
    [
      { y: -0.22, rx: 0.14, rz: 0.14 },
      { y: -0.08, rx: 0.28, rz: 0.28 },
      { y: 0.04, rx: 0.34, rz: 0.34 },
    ],
    8,
  );
  addShaded(stageGroups[14], cradleGeo, champagneGold, {
    y: sphereY - 0.16,
    z: -0.55,
    roughness: 0.3,
    metalness: 0.66,
    seed: 806,
  });

  // Stage 15: Faceted glowing champagne-crystal sphere & rotating meridian crown
  const crystalSphereGroup = new THREE.Group();
  crystalSphereGroup.position.set(0, sphereY + 0.08, -0.55);
  addMesh(
    crystalSphereGroup,
    new THREE.IcosahedronGeometry(0.34, 1),
    crystalGlowMat,
    0,
    0,
    0,
    false,
    false,
  );
  // Faceted gold equatorial collar band & apex diamond finial
  const ring1 = addMesh(
    crystalSphereGroup,
    new THREE.TorusGeometry(0.39, 0.025, 6, 14),
    goldMat,
    0,
    0,
    0,
    false,
    false,
  );
  ring1.rotation.x = Math.PI / 2;
  const ring2 = addMesh(
    crystalSphereGroup,
    new THREE.TorusGeometry(0.39, 0.02, 6, 14),
    goldMat,
    0,
    0,
    0,
    false,
    false,
  );
  ring2.rotation.y = Math.PI / 4;
  // Soft luminous champagne aura shell
  addMesh(
    crystalSphereGroup,
    new THREE.IcosahedronGeometry(0.52, 0),
    new THREE.MeshBasicMaterial({
      color: champagneGlow,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    0,
    0,
    0,
    false,
    false,
  );
  addMesh(
    crystalSphereGroup,
    new THREE.OctahedronGeometry(0.11, 0),
    crystalGlowMat,
    0,
    0.48,
    0,
    false,
    false,
  );
  stageGroups[15].add(crystalSphereGroup);

  // ---------- EMBELLISHMENT [0]: Moored Harbour Skiff, Lampposts & Ribbon Bollards ----------
  const harbourSkiff = addBoat(embellishmentGroups[0], {
    x: 0.95,
    y: 0.19,
    z: 1.92,
    rotY: -0.32,
    length: 1.18,
    style: 'skiff',
    hullColor: midnightIndigo,
    trimColor: champagneGold,
    seed: 810,
  });

  // 4 gilded Beaux-Arts promenade lampposts flanking the waterfront quay
  const lampXs = [-2.25, -1.25, 1.25, 2.25];
  lampXs.forEach((lx, i) => {
    const lz = i === 0 || i === 3 ? 0.96 : 1.02;
    addShaded(
      embellishmentGroups[0],
      new THREE.CylinderGeometry(0.032, 0.052, 0.88, 6),
      midnightIndigo,
      {
        x: lx,
        y: 0.56,
        z: lz,
        seed: 815 + i,
      },
    );
    addShaded(
      embellishmentGroups[0],
      new THREE.CylinderGeometry(0.08, 0.04, 0.08, 6),
      champagneGold,
      {
        x: lx,
        y: 1.02,
        z: lz,
        roughness: 0.34,
        metalness: 0.62,
        seed: 820 + i,
      },
    );
    addMesh(
      embellishmentGroups[0],
      new THREE.OctahedronGeometry(0.095, 0),
      crystalGlowMat,
      lx,
      1.14,
      lz,
      false,
      false,
    );
  });

  // Celebratory gold-and-indigo ribbon bunting strung between promenade lampposts
  const bannersLeft = addBannerString(embellishmentGroups[0], {
    from: [-2.25, 1.02, 0.96],
    to: [-1.25, 1.02, 1.02],
    sag: 0.16,
    count: 5,
    colors: [champagneGold, champagneGlow, midnightIndigo],
    style: 'pennant',
    size: 0.12,
    cordColor: champagneGold,
    seed: 826,
  });
  const bannersRight = addBannerString(embellishmentGroups[0], {
    from: [1.25, 1.02, 1.02],
    to: [2.25, 1.02, 0.96],
    sag: 0.16,
    count: 5,
    colors: [champagneGold, champagneGlow, midnightIndigo],
    style: 'pennant',
    size: 0.12,
    cordColor: champagneGold,
    seed: 828,
  });
  const allBanners = [...bannersLeft, ...bannersRight];

  // ---------- EMBELLISHMENT [1]: Sweeping Volumetric Searchlights & Water Reflections ----------
  const searchlights: THREE.Group[] = [];
  const slConfigs: [number, number, number, number][] = [
    [-2.05, 3.05, -0.25, 0.28],
    [2.05, 3.05, -0.25, -0.28],
    [-1.08, 3.35, -0.55, 0.14],
    [1.08, 3.35, -0.55, -0.14],
  ];
  slConfigs.forEach(([sx, sy, sz, tilt], i) => {
    const pivot = new THREE.Group();
    pivot.position.set(sx, sy, sz);
    const beam = createVolumetricBeam({
      topRadius: 0.42,
      bottomRadius: 0.08,
      height: 2.95,
      color: i % 2 === 0 ? champagneGlow : champagneGold,
      opacity: 0.22,
    });
    addMesh(pivot, beam.geometry, beam.material, 0, 1.48, 0, false, false);
    pivot.rotation.z = tilt;
    pivot.userData = { baseTilt: tilt, phase: i * 1.55 };
    embellishmentGroups[1].add(pivot);
    searchlights.push(pivot);
  });

  // Warm champagne-gold light reflections shimmering across the midnight harbour pool
  const reflectionBars: THREE.Mesh[] = [];
  const reflMat = new THREE.MeshBasicMaterial({
    color: champagneGlow,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (let i = 0; i < 6; i++) {
    const rx = (i - 2.5) * 0.68;
    const rz = 1.42 + (i % 3) * 0.34;
    const bar = addMesh(
      embellishmentGroups[1],
      new THREE.BoxGeometry(0.34 + (i % 2) * 0.18, 0.01, 0.08),
      reflMat,
      rx,
      0.22,
      rz,
      false,
      false,
    );
    bar.userData = { phase: i * 1.15 };
    reflectionBars.push(bar);
  }

  // ---------- EMBELLISHMENT [2]: Pulsing Geometric Firework Bursts (plus Clock Hands in animate) ----------
  const fireworks: THREE.Group[] = [
    addFireworkBurst(embellishmentGroups[2], {
      x: -1.85,
      y: 5.55,
      z: -0.95,
      radius: 0.72,
      rays: 12,
      primaryColor: champagneGold,
      secondaryColor: champagneGlow,
      coreColor: 0xffffff,
      seed: 830,
    }),
    addFireworkBurst(embellishmentGroups[2], {
      x: 1.95,
      y: 5.8,
      z: -0.75,
      radius: 0.8,
      rays: 14,
      primaryColor: 0xffc861,
      secondaryColor: 0x76b8ff,
      coreColor: 0xfff8dc,
      seed: 835,
    }),
    addFireworkBurst(embellishmentGroups[2], {
      x: -0.35,
      y: 6.1,
      z: -1.95,
      radius: 0.62,
      rays: 10,
      primaryColor: 0xff82a9,
      secondaryColor: champagneGold,
      coreColor: 0xfff4d4,
      seed: 840,
    }),
  ];

  // ---------- EMBELLISHMENT [3]: Glittering Midnight Stardust Motes & Festive Sky Clouds ----------
  const stardust = addDriftingParticles(embellishmentGroups[3], {
    count: 24,
    kind: 'mote',
    colors: [champagneGlow, champagneGold, 0xb8d4ff],
    spread: 3.3,
    minY: 1.2,
    maxY: 6.2,
    size: 0.058,
    seed: 850,
  });

  const skyClouds = [
    addSculptedCloud(embellishmentGroups[3], -2.4, 4.95, -1.85, 0.85, 0x3b4870, 855),
    addSculptedCloud(embellishmentGroups[3], 2.35, 5.15, -1.65, 0.78, 0x323e63, 860),
    addSculptedCloud(embellishmentGroups[3], 0.25, 5.45, -2.35, 0.74, 0x45527a, 865),
  ];

  // ---------- ANIMATION LOOP ----------
  const animate = (elapsed: number, structuralStage: number, embellishmentTier: number) => {
    if (structuralStage < 8 && embellishmentTier < 2) {
      hearthLight.intensity = 0;
    } else {
      const stageFactor = Math.min(1, Math.max(0, (structuralStage - 7) / 9));
      const embBoost = embellishmentTier >= 2 ? 0.34 + (embellishmentTier - 2) * 0.14 : 0;
      const base = Math.max(0.36, 0.56 + stageFactor * 0.56 + embBoost);
      hearthLight.intensity = Math.min(1.75, Math.max(0.15, base + Math.sin(elapsed * 2.6) * 0.08));
    }

    // Countdown clock hands approaching midnight (11:55 -> 12:00 continuous festive tick)
    frontClock.minuteHand.rotation.z = -elapsed * 0.55;
    frontClock.hourHand.rotation.z = -elapsed * 0.046 + 0.18;

    // Rotating glowing champagne crystal countdown sphere
    crystalSphereGroup.rotation.y = elapsed * 0.65;
    crystalSphereGroup.position.y = sphereY + 0.08 + Math.sin(elapsed * 1.8) * 0.04;

    // Gentle harbour skiff water bobbing
    harbourSkiff.position.y = 0.19 + Math.sin(elapsed * 1.9) * 0.022;
    harbourSkiff.rotation.z = Math.sin(elapsed * 1.4) * 0.04;

    // Sweeping champagne searchlights
    searchlights.forEach((sl) => {
      const baseTilt = (sl.userData.baseTilt as number | undefined) ?? 0;
      const phase = (sl.userData.phase as number | undefined) ?? 0;
      sl.rotation.z = baseTilt + Math.sin(elapsed * 0.75 + phase) * 0.22;
      sl.rotation.x = Math.cos(elapsed * 0.55 + phase) * 0.14;
    });

    // Shimmering harbour reflections
    reflectionBars.forEach((b) => {
      const phase = (b.userData.phase as number | undefined) ?? 0;
      b.scale.x = 0.8 + 0.32 * Math.sin(elapsed * 2.4 + phase);
    });

    // Festive banner flutter
    allBanners.forEach((b, i) => {
      b.rotation.x = Math.sin(elapsed * 2.5 + i * 0.7) * 0.14;
    });

    // Pulsing & rotating geometric firework bursts
    fireworks.forEach((fw, i) => {
      const cycle = (elapsed * 0.48 + i * 0.33) % 1;
      const bloom = 0.65 + 0.45 * Math.sin(cycle * Math.PI);
      fw.scale.setScalar(bloom);
      fw.rotation.y = elapsed * (i % 2 === 0 ? 0.38 : -0.32);
      fw.rotation.z = Math.sin(elapsed * 0.6 + i) * 0.14;
    });

    // Rising glittering midnight stardust motes
    for (const p of stardust.particles) {
      const driftY = Math.sin(elapsed * p.speed + p.phase) * 0.28;
      p.mesh.position.set(
        p.baseX + Math.cos(elapsed * 0.4 + p.phase) * 0.18,
        p.baseY + driftY,
        p.baseZ + Math.sin(elapsed * 0.38 + p.phase) * 0.18,
      );
      p.mesh.rotation.y = elapsed * p.spinSpeed;
    }

    // Subtle sky cloud float
    skyClouds.forEach((c, i) => {
      c.position.x += Math.sin(elapsed * 0.22 + i * 1.9) * 0.0007;
    });
  };

  return {
    ...scaffold,
    animate,
  };
}
