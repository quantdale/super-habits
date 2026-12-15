import * as THREE from 'three';
import {
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addCarvedStairs,
  addGoldenMotes,
  addMesh,
  addPagodaRoof,
  addSculptedBroadTree,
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
import { loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * 5. FRIDAY — PAGODA TEA GARDEN (Swept Upturned Eaves, Taiko-Bashi Bridge, Koi Pond & Sakura)
 */
export function buildPagoda(tones: MaterialTone[]): BuiltStructureScene {
  const root = new THREE.Group();
  const islandGroup = new THREE.Group();
  const blueprintGroup = new THREE.Group();
  const tierGroups = Array.from({ length: 6 }, () => new THREE.Group());
  const raysGroup = new THREE.Group();
  const crownGroup = new THREE.Group();
  root.add(islandGroup, blueprintGroup, ...tierGroups, raysGroup, crownGroup);

  const jadeRoof = 0x25745c;
  const vermilion = 0xcf4636;
  const vermilionAccent = toneColor(tones, 0, vermilion);
  const darkWood = 0x453126;
  const stone = 0xcfc8b9;
  const stoneDark = 0x8d887e;
  const brass = 0xdfa73c;
  const creamPaper = emissiveGlow(0xffdd94, 0.95);

  // Sculpted mossy Zen garden island
  buildSculptedIsland(islandGroup, {
    topColor: 0x699b71,
    rimColor: 0x4e7959,
    rockColor: 0x626f68,
    deepRockColor: 0x4b5751,
    radius: 3.35,
    depth: 1.7,
    sides: 11,
    cragginess: 0.2,
    seed: 501,
  });

  // Recessed shimmering turquoise koi pond + natural shoreline boulders
  const pond = addShaded(islandGroup, new THREE.CylinderGeometry(1.48, 1.42, 0.12, 10), 0x2899a4, {
    x: 1.12,
    y: 0.14,
    z: 1.06,
    roughness: 0.42,
    metalness: 0.12,
    jitter: 0.025,
    seed: 505,
  });
  // Gently circling miniature low-poly koi fish beneath pond rim!
  const koiOrbit = new THREE.Group();
  koiOrbit.position.set(1.12, 0.22, 1.06);
  const koiColors = [0xf2643b, 0xfaf3e3, 0xf59d31];
  koiColors.forEach((col, i) => {
    const a = (i / 3) * Math.PI * 2;
    const r = 0.55 + (i % 2) * 0.28;
    const koi = new THREE.Group();
    koi.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    koi.rotation.y = -a;
    addMesh(
      koi,
      new THREE.ConeGeometry(0.055, 0.22, 4),
      matte(col, 0.65, 0.05),
      0,
      0,
      0,
      false,
      false,
    ).rotation.x = Math.PI / 2;
    koiOrbit.add(koi);
  });
  islandGroup.add(koiOrbit);

  // Bespoke 3-tier Japanese pagoda wireframe silhouette (0/6 blueprint)
  addBlueprintBox(blueprintGroup, 2.3, 1.0, 2.3, -0.35, 0.96, -0.35, 0xd9467c);
  addBlueprintBox(blueprintGroup, 1.75, 0.85, 1.75, -0.35, 2.38, -0.35, 0xd9467c);
  addBlueprintBox(blueprintGroup, 1.2, 0.7, 1.2, -0.35, 3.52, -0.35, 0xd9467c);
  addBlueprintCone(blueprintGroup, 0.24, 1.05, 6, -0.35, 4.78, -0.35, 0xd9467c);

  const woodMat = matte(darkWood, 0.85, 0.04);
  const brassMat = matte(brass, 0.38, 0.58);

  // --- TIER 1: Curved Arched Taiko-Bashi Drum Bridge, Sculpted Lotus & Stone Tōrō Lantern ---
  const bridge = new THREE.Group();
  bridge.position.set(1.12, 0.24, 1.06);
  bridge.rotation.y = -0.58;
  // 5-segment gracefully arched bridge deck + curved rails & giboshi brass finial posts
  const segCount = 5;
  for (let i = 0; i < segCount; i++) {
    const u = (i / (segCount - 1)) * 2 - 1; // -1..+1
    const bx = u * 0.72;
    const by = Math.cos(u * Math.PI * 0.48) * 0.24;
    const slope = -Math.sin(u * Math.PI * 0.48) * 0.48;
    addBeveledBlock(bridge, 0.4, 0.075, 0.68, vermilionAccent, bx, by, 0, {
      bevel: 0.01,
      rz: slope,
      seed: 510 + i,
    });
    // Vertical rail balusters & brass-capped corner posts
    for (const sz of [-0.31, 0.31]) {
      addBeveledBlock(bridge, 0.055, 0.26, 0.055, vermilionAccent, bx, by + 0.14, sz, {
        bevel: 0.006,
        seed: 516 + i,
      });
      if (i === 0 || i === 2 || i === 4) {
        addMesh(bridge, new THREE.OctahedronGeometry(0.045, 0), brassMat, bx, by + 0.3, sz);
      }
    }
  }
  // Arched side handrails following the bridge crown
  for (const sz of [-0.31, 0.31]) {
    addBeveledBlock(bridge, 0.72, 0.045, 0.055, vermilionAccent, 0, 0.46, sz, { seed: 525 });
    addBeveledBlock(bridge, 0.6, 0.045, 0.055, vermilionAccent, -0.56, 0.32, sz, {
      rz: 0.38,
      seed: 526,
    });
    addBeveledBlock(bridge, 0.6, 0.045, 0.055, vermilionAccent, 0.56, 0.32, sz, {
      rz: -0.38,
      seed: 527,
    });
  }
  tierGroups[0].add(bridge);

  // Sculpted lily pads & multi-layered pink lotus flower on pond
  for (const [lx, lz, lr, hasFlower] of [
    [1.72, 1.72, 0.24, true],
    [1.36, 1.98, 0.18, false],
    [0.52, 1.76, 0.2, true],
  ] as const) {
    addShaded(tierGroups[0], new THREE.CylinderGeometry(lr, lr, 0.035, 7), 0x359660, {
      x: lx,
      y: 0.215,
      z: lz,
      seed: 530,
    });
    if (hasFlower) {
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        const petal = addShaded(tierGroups[0], new THREE.ConeGeometry(0.055, 0.12, 4), 0xf690b4, {
          x: lx + Math.cos(a) * 0.055,
          y: 0.265,
          z: lz + Math.sin(a) * 0.055,
          rx: Math.sin(a) * 0.45,
          rz: -Math.cos(a) * 0.45,
          seed: 532 + p,
        });
        void petal;
      }
    }
  }
  // Traditional carved stone Tōrō garden lantern beside the pond
  const toro = new THREE.Group();
  toro.position.set(2.26, 0.12, 0.18);
  addShaded(toro, new THREE.CylinderGeometry(0.12, 0.16, 0.14, 6), stoneDark, {
    y: 0.07,
    seed: 540,
  });
  addShaded(toro, new THREE.CylinderGeometry(0.07, 0.08, 0.32, 6), stone, { y: 0.3, seed: 541 });
  addShaded(toro, new THREE.CylinderGeometry(0.16, 0.11, 0.08, 6), stoneDark, {
    y: 0.48,
    seed: 542,
  });
  addMesh(
    toro,
    new THREE.CylinderGeometry(0.09, 0.09, 0.14, 6),
    emissiveGlow(0xffd274, 1.3),
    0,
    0.58,
    0,
    false,
    false,
  );
  addShaded(toro, new THREE.ConeGeometry(0.24, 0.16, 6), stoneDark, { y: 0.72, seed: 543 });
  // Traditional Vermilion Torii Entrance Gate + Tobi-ishi Zen Stepping Stones approaching bridge!
  const torii = new THREE.Group();
  torii.position.set(-0.98, 0.12, 2.12);
  torii.rotation.y = 0.28;
  for (const sx of [-0.42, 0.42]) {
    // Dark stone plinth pedestal (kamebara) + gently canted vermilion pillar (hashira)
    addShaded(torii, new THREE.CylinderGeometry(0.08, 0.1, 0.16, 6), stoneDark, {
      x: sx,
      y: 0.08,
      seed: 544,
    });
    addShaded(torii, new THREE.CylinderGeometry(0.055, 0.068, 1.12, 6), vermilionAccent, {
      x: sx,
      y: 0.66,
      rz: sx > 0 ? 0.04 : -0.04,
      seed: 546,
    });
  }
  // Lower tie beam (nuki) + central golden name tablet (gakuzuka) + sweeping top lintel (kasagi)
  addBeveledBlock(torii, 1.14, 0.075, 0.08, vermilionAccent, 0, 0.98, 0, {
    bevel: 0.01,
    seed: 547,
  });
  addBeveledBlock(torii, 0.14, 0.22, 0.06, darkWood, 0, 1.12, 0.02, { bevel: 0.008, seed: 548 });
  addBeveledBlock(torii, 1.38, 0.095, 0.14, vermilionAccent, 0, 1.24, 0, {
    bevel: 0.012,
    seed: 549,
  });
  addBeveledBlock(torii, 1.46, 0.055, 0.16, darkWood, 0, 1.31, 0, { bevel: 0.01, seed: 551 });
  tierGroups[0].add(torii);

  // Zen Tobi-ishi flat stepping stones winding from the Torii gate toward the stone steps
  for (const [sx, sz, sr] of [
    [-0.92, 1.66, 0.17],
    [-0.64, 1.36, 0.15],
    [-0.42, 1.08, 0.16],
  ] as const) {
    addShaded(tierGroups[0], new THREE.CylinderGeometry(sr, sr * 1.08, 0.055, 7), stone, {
      x: sx,
      y: 0.14,
      z: sz,
      seed: 552,
    });
  }
  // Scattered floating pink sakura blossom petals resting on the koi pond surface
  for (const [fx, fz] of [
    [0.74, 0.68],
    [1.48, 0.82],
    [1.64, 1.32],
    [0.88, 1.44],
  ] as const) {
    addMesh(
      tierGroups[0],
      new THREE.CylinderGeometry(0.045, 0.045, 0.012, 5),
      matte(0xfcb8d0, 0.82, 0),
      fx,
      0.215,
      fz,
      false,
      false,
    );
  }
  tierGroups[0].add(toro);

  // --- TIER 2: Battered Ishigaki Stone Base & Ground Shoji Pavilion with Kumiko Lattice ---
  const px = -0.35;
  const pz = -0.35;
  // Battered sloped stone masonry foundation (ishigaki)
  const ishiGeo = loftProfile(
    [
      { y: 0.1, rx: 1.72, rz: 1.72 },
      { y: 0.48, rx: 1.54, rz: 1.54 },
    ],
    4,
    { angleOffset: Math.PI / 4 },
  );
  addShaded(tierGroups[1], ishiGeo, stone, {
    x: px,
    z: pz,
    jitter: 0.045,
    aoBottom: 0.16,
    seed: 545,
  });
  addCarvedStairs(tierGroups[1], {
    steps: 3,
    width: 0.72,
    totalHeight: 0.36,
    totalDepth: 0.56,
    color: stone,
    cheekColor: stoneDark,
    x: px + 0.0,
    y: 0.12,
    z: pz + 1.35,
    seed: 548,
  });

  // Glowing Shoji tea room core + lacquered vermilion corner pillars + dark kumiko lattice bars!
  addMesh(tierGroups[1], new THREE.BoxGeometry(1.56, 0.96, 1.56), creamPaper, px, 0.96, pz);
  for (const [cx, cz] of [
    [-0.82, -0.82],
    [0.82, -0.82],
    [-0.82, 0.82],
    [0.82, 0.82],
  ]) {
    addBeveledBlock(tierGroups[1], 0.16, 1.04, 0.16, vermilion, px + cx, 0.98, pz + cz, {
      bevel: 0.015,
      seed: 550,
    });
  }
  // Crisp horizontal & vertical shoji kumiko lattice framing on all 4 facades
  for (let side = 0; side < 4; side++) {
    const face = new THREE.Group();
    face.position.set(px, 0.96, pz);
    face.rotation.y = (side * Math.PI) / 2;
    addMesh(face, new THREE.BoxGeometry(1.62, 0.07, 0.06), woodMat, 0, -0.45, 0.79);
    addMesh(face, new THREE.BoxGeometry(1.62, 0.07, 0.06), woodMat, 0, 0.45, 0.79);
    for (const bx of [-0.42, 0, 0.42]) {
      addMesh(face, new THREE.BoxGeometry(0.04, 0.92, 0.04), woodMat, bx, 0, 0.79, false, false);
    }
    addMesh(face, new THREE.BoxGeometry(1.56, 0.035, 0.04), woodMat, 0, 0.04, 0.79, false, false);
    tierGroups[1].add(face);
  }

  // --- TIER 3: Sweeping First Concave Upturned Jade Pagoda Roof ---
  addPagodaRoof(tierGroups[2], {
    x: px,
    y: 1.44,
    z: pz,
    width: 2.66,
    height: 0.7,
    roofColor: jadeRoof,
    woodColor: darkWood,
    trimColor: vermilion,
    seed: 560,
  });

  // --- TIER 4: Second Pagoda Story, Balcony Railing, Hanging Lanterns & Second Swept Roof ---
  // Wrap-around vermilion balcony rail around second floor
  addBeveledBlock(tierGroups[3], 1.56, 0.08, 1.56, darkWood, px, 2.02, pz, { seed: 568 });
  addMesh(tierGroups[3], new THREE.BoxGeometry(1.16, 0.78, 1.16), creamPaper, px, 2.42, pz);
  const hangingLanterns: THREE.Group[] = [];
  for (const [cx, cz] of [
    [-0.62, -0.62],
    [0.62, -0.62],
    [-0.62, 0.62],
    [0.62, 0.62],
  ]) {
    addBeveledBlock(tierGroups[3], 0.13, 0.82, 0.13, vermilion, px + cx, 2.42, pz + cz, {
      bevel: 0.012,
      seed: 570,
    });
    // Hanging chōchin paper lantern beneath upturned corner eaves
    const ln = new THREE.Group();
    ln.position.set(px + cx * 1.65, 2.64, pz + cz * 1.65);
    addMesh(
      ln,
      new THREE.CylinderGeometry(0.012, 0.012, 0.18, 4),
      woodMat,
      0,
      0.09,
      0,
      false,
      false,
    );
    addMesh(
      ln,
      new THREE.OctahedronGeometry(0.11, 0),
      emissiveGlow(0xffba49, 1.35),
      0,
      -0.04,
      0,
      false,
      false,
    );
    tierGroups[3].add(ln);
    hangingLanterns.push(ln);
  }
  addPagodaRoof(tierGroups[3], {
    x: px,
    y: 2.78,
    z: pz,
    width: 2.1,
    height: 0.62,
    roofColor: jadeRoof,
    woodColor: darkWood,
    trimColor: vermilion,
    seed: 575,
  });

  // --- TIER 5: Third Story, Crown Eaves & Sculpted Weeping Cherry Blossom Tree! ---
  addMesh(tierGroups[4], new THREE.BoxGeometry(0.8, 0.62, 0.8), creamPaper, px, 3.52, pz);
  for (const [cx, cz] of [
    [-0.42, -0.42],
    [0.42, -0.42],
    [-0.42, 0.42],
    [0.42, 0.42],
  ]) {
    addBeveledBlock(tierGroups[4], 0.09, 0.64, 0.09, vermilion, px + cx, 3.52, pz + cz, {
      bevel: 0.008,
      seed: 580,
    });
  }
  addPagodaRoof(tierGroups[4], {
    x: px,
    y: 3.8,
    z: pz,
    width: 1.56,
    height: 0.56,
    roofColor: jadeRoof,
    woodColor: darkWood,
    trimColor: vermilion,
    seed: 585,
  });

  // Gnarled weeping Sakura tree arching gracefully over the koi pond!
  addSculptedBroadTree(tierGroups[4], 1.72, 0.12, -0.82, 0xee8db0, 1.38, {
    highlightColor: 0xfdc5d8,
    trunkColor: 0x543a31,
    leanZ: -0.42,
    seed: 590,
  });

  // Gently drifting sakura petals
  const petals: THREE.Mesh[] = [];
  const petalMat = matte(0xfcb8d0, 0.85, 0);
  const petalGeo = new THREE.BoxGeometry(0.1, 0.025, 0.075);
  for (let i = 0; i < 16; i++) {
    const p = addMesh(
      tierGroups[4],
      petalGeo,
      petalMat,
      0.8 + ((i * 29) % 100) / 50 - 0.6,
      0.6 + (i % 6) * 0.45,
      -1.2 + ((i * 43) % 100) / 40,
      false,
      false,
    );
    p.userData = { baseX: p.position.x, baseZ: p.position.z, phase: i * 0.7 };
    petals.push(p);
  }

  // --- TIER 6: Multi-Ring Golden Sorin Spire Finial & Segmented Bamboo Grove ---
  // Dew basin base + bronze mast + 5 sacred sorin rings + lotus jewel finial
  addShaded(tierGroups[5], new THREE.CylinderGeometry(0.18, 0.22, 0.1, 6), brass, {
    x: px,
    y: 4.38,
    z: pz,
    roughness: 0.36,
    metalness: 0.6,
    seed: 600,
  });
  addMesh(tierGroups[5], new THREE.CylinderGeometry(0.032, 0.055, 0.96, 6), brassMat, px, 4.86, pz);
  for (let r = 0; r < 5; r++) {
    const ringR = 0.11 - r * 0.012;
    addMesh(
      tierGroups[5],
      new THREE.TorusGeometry(ringR, 0.016, 4, 10),
      brassMat,
      px,
      4.56 + r * 0.12,
      pz,
    ).rotation.x = Math.PI / 2;
  }
  addMesh(
    tierGroups[5],
    new THREE.OctahedronGeometry(0.12, 0),
    emissiveGlow(0xffe082, 1.35),
    px,
    5.38,
    pz,
    false,
    false,
  );

  // Segmented slender bamboo culms with wispy leaf clusters
  const bambooCoords = [
    [-2.08, 0.85, 1.55],
    [-1.92, 1.05, 1.25],
    [-2.2, 0.64, 1.1],
    [-1.88, -1.42, 1.65],
    [-2.06, -1.24, 1.3],
    [-1.68, -1.58, 1.15],
  ];
  bambooCoords.forEach(([bx, bz, bh], i) => {
    const culm = new THREE.Group();
    culm.position.set(bx, 0.12, bz);
    culm.rotation.z = ((i % 3) - 1) * 0.06;
    addShaded(culm, new THREE.CylinderGeometry(0.038, 0.05, bh, 5), 0x3b915f, {
      y: bh / 2,
      seed: 610 + i,
    });
    // Bamboo node rings
    for (let n = 1; n <= 3; n++) {
      addMesh(
        culm,
        new THREE.CylinderGeometry(0.052, 0.052, 0.025, 5),
        matte(0x276b44, 0.85, 0.02),
        0,
        (bh * n) / 4,
        0,
      );
    }
    // Delicate faceted bamboo leaf fan near top
    const leaf = addShaded(culm, new THREE.ConeGeometry(0.24, 0.34, 5), 0x4ca871, {
      y: bh + 0.06,
      seed: 620 + i,
    });
    leaf.scale.y = 0.72;
    tierGroups[5].add(culm);
  });

  // --- THRESHOLD 1 (>=3): Soft Golden Shoji Lantern Rays ---
  const shojiBeam = createVolumetricBeam({
    topRadius: 0.36,
    bottomRadius: 1.55,
    height: 3.6,
    radialSegs: 12,
    color: 0xffd98a,
    opacity: 0.16,
  });
  addMesh(raysGroup, shojiBeam.geometry, shojiBeam.material, px, 2.45, pz, false, false);

  // --- THRESHOLD 3 (>=6): Tranquil Mist Clouds & Rose-Gold Fireflies ---
  addSculptedCloud(crownGroup, -2.95, 3.95, -1.55, 0.78, 0xfaf5f7, 630);
  addSculptedCloud(crownGroup, 2.85, 3.55, -1.65, 0.66, 0xfaf5f7, 635);
  const motes = addGoldenMotes(crownGroup, 14, 0xffd1e0);

  const lanternMeshes = createSkyLanterns(root);
  const hearthLight = new THREE.PointLight(0xffb85c, 0, 7.0, 1.5);
  hearthLight.position.set(px, 1.75, 0.55);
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
      dayBg: 0xf4eef2,
      goldenBg: 0xf8dfda,
      twilightBg: 0x221c34,
      darkBg: 0x151324,
      sunColor: 0xfff3eb,
      hemiSky: 0xffeef4,
      hemiGround: 0x5c7a66,
    },
    animate: (t, builtCount) => {
      pond.position.y = 0.14 + Math.sin(t * 1.6) * 0.016;
      koiOrbit.rotation.y = t * 0.35;
      hangingLanterns.forEach((ln, i) => {
        ln.rotation.z = Math.sin(t * 1.9 + i * 1.3) * 0.1;
      });
      petals.forEach((p, idx) => {
        const d = p.userData as { baseX: number; baseZ: number; phase: number };
        const fall = 1 - ((t * 0.22 + idx * 0.08) % 1);
        p.position.y = 0.35 + fall * 2.4;
        p.position.x = d.baseX + Math.sin(t * 1.35 + d.phase) * 0.34;
        p.rotation.x = t * 1.7 + d.phase;
        p.rotation.z = t * 1.15;
      });
      motes.forEach((m) => {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(t * d.speed + d.phase) * 0.22;
      });
      hearthLight.intensity = builtCount >= 3 ? 1.15 : 0;
    },
  };
}
