import * as THREE from 'three';
import {
  addArchFacade,
  addBalustrade,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addCarvedStairs,
  addFlutedColumn,
  addGoldenMotes,
  addMesh,
  addSculptedCloud,
  addSculptedCypress,
  addShaded,
  addTiledPyramidRoof,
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
 * 1. MONDAY — SUNLIT SANCTUARY (Monument Valley Pavilion & Archway Sun-Rays)
 */
export function buildSanctuary(tones: MaterialTone[]): BuiltStructureScene {
  const root = new THREE.Group();
  const islandGroup = new THREE.Group();
  const blueprintGroup = new THREE.Group();
  const tierGroups = Array.from({ length: 6 }, () => new THREE.Group());
  const raysGroup = new THREE.Group();
  const crownGroup = new THREE.Group();
  root.add(islandGroup, blueprintGroup, ...tierGroups, raysGroup, crownGroup);

  const stone = 0xf4ede0;
  const stoneWarm = 0xe5d8c2;
  const stoneDeep = 0xd2c2a7;
  const terracottaRoof = 0xcf563a;
  const terracottaDark = 0x993822;
  const brass = 0xd9a246;
  // User task priority tones gracefully personalize inlays, keystones, banners & urn trims
  const accent0 = toneColor(tones, 0, 0x3b63bf);
  const accent1 = toneColor(tones, 1, 0xd4583b);
  const accent2 = toneColor(tones, 2, 0x2d8a63);
  const pennantColor = toneColor(tones, 5, 0xd4583b);

  // Stratified warm limestone floating mesa island
  buildSculptedIsland(islandGroup, {
    topColor: 0xe9dec9,
    rimColor: 0xd6c5aa,
    rockColor: 0xbda98d,
    deepRockColor: 0xa59075,
    radius: 3.3,
    depth: 1.85,
    sides: 11,
    cragginess: 0.22,
    seed: 101,
  });

  // Bespoke Monument Valley pavilion wireframe ghost (0/6 blueprint)
  addBlueprintBox(blueprintGroup, 3.4, 0.45, 3.4, 0, 0.35, 0);
  addBlueprintBox(blueprintGroup, 2.2, 2.1, 2.2, 0, 1.65, 0);
  addBlueprintCone(blueprintGroup, 1.9, 1.18, 4, 0, 3.42, 0, 0x5c85e6, Math.PI / 4);

  // --- TIER 1: Carved Limestone Courtyard, Cheek-Wall Steps & Inlaid Compass Mosaic ---
  addBeveledBlock(tierGroups[0], 3.42, 0.32, 3.42, stone, 0, 0.28, 0, { bevel: 0.04, seed: 11 });
  addBeveledBlock(tierGroups[0], 2.92, 0.16, 2.92, stoneWarm, 0, 0.52, 0, {
    bevel: 0.03,
    seed: 12,
  });
  // Carved stepped plinth rim corners + subtle recessed pilaster bays along plinth flanks
  for (const [cx, cz] of [
    [-1.58, -1.58],
    [1.58, -1.58],
    [-1.58, 1.58],
    [1.58, 1.58],
  ]) {
    addBeveledBlock(tierGroups[0], 0.34, 0.42, 0.34, stoneWarm, cx, 0.33, cz, {
      bevel: 0.025,
      seed: 15,
    });
  }
  for (let side = 0; side < 4; side++) {
    const pG = new THREE.Group();
    pG.rotation.y = (side * Math.PI) / 2;
    for (const px of [-0.96, 0.96]) {
      addBeveledBlock(pG, 0.14, 0.28, 0.08, stoneDeep, px, 0.28, 1.72, {
        bevel: 0.01,
        seed: 17 + side,
      });
    }
    tierGroups[0].add(pG);
  }
  addCarvedStairs(tierGroups[0], {
    steps: 4,
    width: 1.18,
    totalHeight: 0.48,
    totalDepth: 0.96,
    color: stone,
    cheekColor: stoneWarm,
    x: 0,
    y: 0.12,
    z: 2.1,
    seed: 20,
  });
  // Concentric geometric mosaic medallion in the courtyard center
  addShaded(tierGroups[0], new THREE.CylinderGeometry(0.68, 0.72, 0.04, 8), stoneDeep, {
    y: 0.61,
    ry: Math.PI / 8,
    seed: 22,
  });
  addShaded(tierGroups[0], new THREE.CylinderGeometry(0.46, 0.48, 0.05, 4), accent0, {
    y: 0.625,
    ry: Math.PI / 4,
    seed: 23,
  });
  addShaded(tierGroups[0], new THREE.CylinderGeometry(0.18, 0.18, 0.06, 4), brass, {
    y: 0.635,
    roughness: 0.42,
    metalness: 0.5,
    seed: 24,
  });

  // --- TIER 2: Four Sculpted Fluted Colonnade Columns + Pedestal Braziers ---
  const pillarCoords = [
    [-1.02, -1.02],
    [1.02, -1.02],
    [-1.02, 1.02],
    [1.02, 1.02],
  ];
  pillarCoords.forEach(([px, pz], idx) => {
    addFlutedColumn(tierGroups[1], px, 0.6, pz, {
      height: 1.9,
      radius: 0.155,
      shaftColor: stone,
      trimColor: stoneWarm,
      capitalAccent: accent1,
      seed: 30 + idx * 6,
    });
  });
  // Sculpted stone pedestal braziers on front corners
  const brazierBowlGeo = loftProfile(
    [
      { y: 0, rx: 0.1, rz: 0.1 },
      { y: 0.14, rx: 0.075, rz: 0.075 },
      { y: 0.28, rx: 0.19, rz: 0.19 },
      { y: 0.34, rx: 0.16, rz: 0.16 },
    ],
    6,
  );
  for (const bx of [-1.42, 1.42]) {
    addShaded(tierGroups[1], brazierBowlGeo.clone(), stoneDeep, {
      x: bx,
      y: 0.54,
      z: 1.42,
      seed: 55,
    });
    addShaded(tierGroups[1], new THREE.CylinderGeometry(0.13, 0.11, 0.05, 6), 0x3b312a, {
      x: bx,
      y: 0.87,
      z: 1.42,
      seed: 56,
    });
  }

  // --- TIER 3: TRUE Pierced Pointed Monument Valley Archways + Carved Archivolts & Hanging Filigree Lantern ---
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const dist = 1.02;
    addArchFacade(tierGroups[2], {
      x: Math.sin(a) * dist,
      y: 1.38,
      z: Math.cos(a) * dist,
      rotY: a,
      width: 1.88,
      height: 1.24,
      depth: 0.24,
      archWidth: 1.32,
      archHeight: 0.96,
      style: 'pointed',
      color: stone,
      archivoltColor: stoneWarm,
      keystoneColor: accent2,
      seed: 60 + i * 7,
    });
  }
  // Subtle interior diagonal groin-vault stone ribs uniting the 4 columns beneath the ceiling
  for (const ry of [Math.PI / 4, -Math.PI / 4]) {
    addBeveledBlock(tierGroups[2], 2.48, 0.1, 0.12, stoneDeep, 0, 2.52, 0, {
      bevel: 0.014,
      ry,
      seed: 78,
    });
  }
  // Stepped carved cornice entablature crowning all 4 arch facades
  addBeveledBlock(tierGroups[2], 2.52, 0.16, 2.52, stoneWarm, 0, 2.66, 0, {
    bevel: 0.025,
    seed: 80,
  });
  addBeveledBlock(tierGroups[2], 2.66, 0.14, 2.66, stone, 0, 2.8, 0, { bevel: 0.025, seed: 81 });
  // Dentil frieze stone blocks under the cornice
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    g.rotation.y = (i * Math.PI) / 2;
    for (let k = -3; k <= 3; k++) {
      addBeveledBlock(g, 0.12, 0.1, 0.1, stoneDeep, k * 0.34, 2.62, 1.28, {
        bevel: 0.01,
        seed: 85 + k,
      });
    }
    tierGroups[2].add(g);
  }

  // Suspended ornate bronze-and-amber hearth lantern inside the pavilion sanctuary
  const brassMat = matte(brass, 0.42, 0.55);
  addMesh(tierGroups[2], new THREE.CylinderGeometry(0.02, 0.02, 0.72, 6), brassMat, 0, 2.25, 0);
  const hearthLantern = new THREE.Group();
  hearthLantern.position.set(0, 1.72, 0);
  addMesh(
    hearthLantern,
    new THREE.OctahedronGeometry(0.22, 0),
    emissiveGlow(0xffcb66, 1.35),
    0,
    0,
    0,
    false,
    false,
  );
  // Bronze lantern cage rings (equatorial + twin vertical filigree hoops) & crown cap
  addMesh(hearthLantern, new THREE.CylinderGeometry(0.16, 0.22, 0.06, 6), brassMat, 0, 0.18, 0);
  addMesh(hearthLantern, new THREE.CylinderGeometry(0.18, 0.1, 0.07, 6), brassMat, 0, -0.18, 0);
  addMesh(
    hearthLantern,
    new THREE.TorusGeometry(0.26, 0.016, 5, 12),
    brassMat,
    0,
    0,
    0,
  ).rotation.x = Math.PI / 2;
  for (const ry of [0, Math.PI / 2]) {
    const vRing = addMesh(
      hearthLantern,
      new THREE.TorusGeometry(0.24, 0.013, 4, 12),
      brassMat,
      0,
      0,
      0,
    );
    vRing.rotation.y = ry;
  }
  tierGroups[2].add(hearthLantern);

  // Sculpted dancing flame tongues on the corner braziers
  const flames: THREE.Mesh[] = [];
  for (const bx of [-1.42, 1.42]) {
    const fl = addMesh(
      tierGroups[2],
      new THREE.OctahedronGeometry(0.11, 0),
      emissiveGlow(0xff9647, 1.3),
      bx,
      0.98,
      1.42,
      false,
      false,
    );
    fl.scale.set(0.8, 1.45, 0.8);
    flames.push(fl);
  }

  // --- TIER 4: Cantilevered Cypress Garden Terrace, Balustrade & Stone Bench ---
  addBeveledBlock(tierGroups[3], 1.32, 0.22, 1.62, stone, 2.06, 0.92, -0.15, {
    bevel: 0.025,
    seed: 90,
  });
  // Supporting corbel brackets beneath cantilevered balcony
  for (const bz of [-0.55, 0.25]) {
    addBeveledBlock(tierGroups[3], 0.65, 0.36, 0.18, stoneDeep, 1.72, 0.66, bz, {
      bevel: 0.02,
      rz: 0.42,
      seed: 91,
    });
  }
  // Recessed emerald garden moss planter bed
  addBeveledBlock(tierGroups[3], 1.12, 0.1, 1.42, 0x3b8a60, 2.06, 1.07, -0.15, {
    bevel: 0.02,
    seed: 92,
  });
  // Carved stone terrace balustrades framing the garden edge & sculpted stone meditation bench
  addBalustrade(tierGroups[3], {
    length: 1.26,
    height: 0.28,
    color: stone,
    trimColor: stoneWarm,
    x: 2.06,
    y: 1.03,
    z: 0.62,
    posts: 5,
    seed: 93,
  });
  addBalustrade(tierGroups[3], {
    length: 1.54,
    height: 0.28,
    color: stone,
    trimColor: stoneWarm,
    x: 2.68,
    y: 1.03,
    z: -0.15,
    rotY: Math.PI / 2,
    posts: 6,
    seed: 97,
  });
  addBeveledBlock(tierGroups[3], 0.62, 0.08, 0.26, stoneWarm, 1.68, 1.26, 0.05, {
    bevel: 0.015,
    seed: 94,
  });
  for (const bx of [1.46, 1.9]) {
    addBeveledBlock(tierGroups[3], 0.09, 0.16, 0.22, stoneDeep, bx, 1.16, 0.05, {
      bevel: 0.01,
      seed: 95,
    });
  }
  // Sculpted terracotta amphora urn on the terrace corner
  const urnGeo = loftProfile(
    [
      { y: 0, rx: 0.07, rz: 0.07 },
      { y: 0.14, rx: 0.14, rz: 0.14 },
      { y: 0.26, rx: 0.08, rz: 0.08 },
      { y: 0.32, rx: 0.11, rz: 0.11 },
    ],
    7,
  );
  addShaded(tierGroups[3], urnGeo, terracottaRoof, { x: 1.62, y: 1.1, z: -0.68, seed: 96 });

  addSculptedCypress(tierGroups[3], 2.3, 1.1, -0.52, 1.04, 0x2f8258, 100);
  addSculptedCypress(tierGroups[3], 2.18, 1.1, 0.3, 0.78, 0x43996c, 110);
  addSculptedCypress(tierGroups[3], -1.86, 0.44, -1.48, 0.94, 0x29754f, 120);

  // --- TIER 5: Wrapping Monument Valley Ascent Stairway ---
  addCarvedStairs(tierGroups[4], {
    steps: 7,
    width: 0.64,
    totalHeight: 1.52,
    totalDepth: 1.66,
    color: stone,
    cheekColor: stoneWarm,
    x: -1.8,
    y: 0.44,
    z: 0.15,
    seed: 130,
  });
  addBeveledBlock(tierGroups[4], 0.78, 0.22, 0.78, stoneWarm, -1.8, 1.94, -0.84, {
    bevel: 0.025,
    seed: 131,
  });
  // Corner pier post on stair landing with accent cap
  addBeveledBlock(tierGroups[4], 0.18, 0.42, 0.18, stone, -2.08, 2.24, -1.12, {
    bevel: 0.015,
    seed: 132,
  });
  addShaded(tierGroups[4], new THREE.OctahedronGeometry(0.1, 0), accent1, {
    x: -2.08,
    y: 2.52,
    z: -1.12,
    seed: 133,
  });
  addCarvedStairs(tierGroups[4], {
    steps: 4,
    width: 0.56,
    totalHeight: 0.84,
    totalDepth: 0.94,
    color: stone,
    cheekColor: stoneWarm,
    x: -1.25,
    y: 1.98,
    z: -0.94,
    rotY: Math.PI / 2,
    seed: 135,
  });

  // --- TIER 6: Sculpted Terracotta Tiled Pavilion Roof & Rippling Paper Pennant ---
  addTiledPyramidRoof(tierGroups[5], {
    x: 0,
    y: 2.86,
    z: 0,
    width: 2.66,
    height: 1.18,
    roofColor: terracottaRoof,
    fasciaColor: terracottaDark,
    ridgeColor: stoneWarm,
    seed: 140,
  });
  // Brass finial pole & ornamental spheres
  addMesh(tierGroups[5], new THREE.CylinderGeometry(0.028, 0.04, 0.96, 6), brassMat, 0, 4.46, 0);
  addMesh(tierGroups[5], new THREE.OctahedronGeometry(0.09, 0), brassMat, 0, 4.16, 0);
  // Two-segment fluttering swallowtail pennant banner
  const pennantGroup = new THREE.Group();
  pennantGroup.position.set(0, 4.76, 0);
  const flagMat = matte(pennantColor, 0.78, 0.04);
  const seg1 = addMesh(pennantGroup, new THREE.BoxGeometry(0.38, 0.24, 0.03), flagMat, 0.19, 0, 0);
  const flagTail = new THREE.Group();
  flagTail.position.set(0.38, 0, 0);
  const tailGeo = new THREE.ConeGeometry(0.14, 0.42, 3);
  tailGeo.rotateZ(-Math.PI / 2);
  tailGeo.translate(0.21, 0, 0);
  addMesh(flagTail, tailGeo, flagMat, 0, 0, 0);
  pennantGroup.add(flagTail);
  void seg1;
  tierGroups[5].add(pennantGroup);

  // --- THRESHOLD 1 (>=3): Soft-Fading Golden Archway Volumetric Sun-Rays (framed cleanly inside arches) ---
  const beam1 = createVolumetricBeam({
    topRadius: 0.24,
    bottomRadius: 1.08,
    height: 2.18,
    radialSegs: 12,
    color: 0xffe090,
    opacity: 0.2,
  });
  const ray1 = addMesh(raysGroup, beam1.geometry, beam1.material, 0, 1.66, 0, false, false);
  const beam2 = createVolumetricBeam({
    topRadius: 0.16,
    bottomRadius: 0.72,
    height: 1.95,
    radialSegs: 10,
    color: 0xffc864,
    opacity: 0.15,
  });
  const ray2 = addMesh(raysGroup, beam2.geometry, beam2.material, 0.16, 1.58, 0.12, false, false);
  ray2.rotation.z = -0.18;

  // --- THRESHOLD 3 (>=6): Flat-Bottomed Monument Valley Clouds & Golden Dust Motes ---
  const clouds = [
    addSculptedCloud(crownGroup, -3.15, 3.65, -1.6, 0.88, 0xfaf6ef, 150),
    addSculptedCloud(crownGroup, 3.35, 4.05, -1.2, 0.72, 0xfaf6ef, 160),
    addSculptedCloud(crownGroup, 2.45, 2.95, 2.3, 0.56, 0xfaf6ef, 170),
  ];
  const motes = addGoldenMotes(crownGroup, 16, 0xffe08a);

  const lanternMeshes = createSkyLanterns(root);
  const hearthLight = new THREE.PointLight(0xffb85c, 0, 6.5, 1.5);
  hearthLight.position.set(0, 1.75, 0);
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
      dayBg: 0xf3ede1,
      goldenBg: 0xf7e1c4,
      twilightBg: 0x1e2440,
      darkBg: 0x121628,
      sunColor: 0xfff5e0,
      hemiSky: 0xfff7ec,
      hemiGround: 0xbfa98e,
    },
    animate: (t, builtCount) => {
      hearthLantern.rotation.y = t * 0.75;
      hearthLantern.position.y = 1.72 + Math.sin(t * 2.1) * 0.045;
      flames.forEach((f, i) => {
        f.scale.set(0.8, 1.3 + Math.sin(t * 6.5 + i * 2) * 0.25, 0.8);
        f.rotation.y = t * 2.1 + i;
      });
      pennantGroup.rotation.y = Math.sin(t * 2.8) * 0.24;
      flagTail.rotation.y = Math.sin(t * 4.4 - 0.8) * 0.26;
      ray1.rotation.y = t * 0.12;
      (ray1.material as THREE.MeshBasicMaterial).opacity = 0.16 + Math.sin(t * 1.5) * 0.04;
      (ray2.material as THREE.MeshBasicMaterial).opacity = 0.12 + Math.cos(t * 1.8) * 0.03;
      clouds.forEach((c, idx) => {
        c.position.x += Math.sin(t * 0.35 + idx * 2) * 0.0016;
        c.position.y += Math.cos(t * 0.5 + idx) * 0.001;
      });
      motes.forEach((m) => {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(t * d.speed + d.phase) * 0.26;
        m.rotation.y = t * 1.3 + d.phase;
      });
      // Calibrated warm hearth glow (no harsh white blowout)
      hearthLight.intensity = builtCount >= 3 ? 1.15 + Math.sin(t * 3.0) * 0.18 : 0;
    },
  };
}
