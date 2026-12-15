import * as THREE from 'three';
import {
  addArchFacade,
  addBalustrade,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCylinder,
  addCarvedStairs,
  addCirclingBirds,
  addDriftingParticles,
  addFlutedColumn,
  addMesh,
  addSculptedCloud,
  addSculptedPine,
  addShaded,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { displaceWatertight, loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * FESTIVAL 1 — NEW YEAR'S DAY: First-Light Bell Rotunda (Hatsuhinode Watchtower)
 *
 * Stepped warm alabaster-travertine circular sunrise island, open 8-column classical
 * rotunda colonnade, carved cedar & bronze temple-bell pavilion (shoro) with suspended
 * sculpted bronze bonsho bell, and a gilded meridian sunrise arch facing the dawn horizon.
 */
export function buildFestNewYearsDay(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xffe9d6,
      goldenBg: 0xffcfa8,
      twilightBg: 0x6f4d78,
      darkBg: 0x1e1a2e,
      sunColor: 0xffd994,
      hemiSky: 0xfff1de,
      hemiGround: 0xd4a47e,
    },
    { color: 0xffcb74, intensity: 0, distance: 8.2, decay: 1.55, x: 0, y: 2.05, z: 0.35 },
  );

  const {
    root,
    islandGroup,
    blueprintGroup,
    stageGroups,
    embellishmentGroups,
    hearthLight,
    atmosphere,
  } = scaffold;

  // Signature palette: alabaster, dawn gold, sunrise coral, cedar-bronze
  const alabaster = 0xfaf5ec;
  const travertine = 0xe8dcc8;
  const warmStone = 0xd4c2aa;
  const dawnGold = 0xf5b731;
  const sunriseCoral = 0xf69274;
  const cedarWood = 0x8b5e3c;
  const deepCedar = 0x5c3c26;
  const bronzeDark = 0x6b4e34;
  const bronzeLight = 0x9c7448;

  const goldMat = matte(dawnGold, 0.34, 0.62);
  const bronzeMat = matte(bronzeDark, 0.42, 0.56);

  // --- ISLAND: Warm Alabaster-Travertine Circular Sunrise Terrace ---
  buildSculptedIsland(islandGroup, {
    topColor: 0xf1e6d5,
    rimColor: 0xd9c3a7,
    rockColor: 0x9e836b,
    deepRockColor: 0x6f5947,
    radius: 3.12,
    depth: 1.72,
    sides: 12,
    cragginess: 0.18,
    seed: 101,
  });

  // --- BLUEPRINT WIREFRAME: Rotunda Drum, Colonnade, Bell Frame & Meridian Arch ---
  addBlueprintCylinder(blueprintGroup, 2.28, 2.38, 0.44, 12, 0, 0.34, 0, 0xf5b731);
  addBlueprintCylinder(blueprintGroup, 1.88, 1.88, 1.78, 12, 0, 1.46, 0, 0xf69274);
  addBlueprintBox(blueprintGroup, 1.05, 1.65, 1.05, 0, 1.44, 0, 0xf5b731);
  addBlueprintBox(blueprintGroup, 1.48, 2.15, 0.34, 0, 1.62, 1.82, 0xf5b731);
  addBlueprintCylinder(blueprintGroup, 0.92, 1.98, 0.98, 12, 0, 2.98, 0, 0xf69274);
  addBlueprintCylinder(blueprintGroup, 0.52, 0.52, 0.72, 8, 0, 3.88, 0, 0xf5b731);

  const colR = 1.76;
  const baseTopY = 0.52;

  // --- STAGE 1 (idx 0): Broad Lower Circular Travertine Crepidoma & Compass Ring ---
  addShaded(stageGroups[0], new THREE.CylinderGeometry(2.38, 2.52, 0.22, 16), travertine, {
    y: 0.22,
    seed: 110,
  });
  addShaded(stageGroups[0], new THREE.CylinderGeometry(2.14, 2.24, 0.14, 16), warmStone, {
    y: 0.36,
    seed: 111,
  });
  const outerRing = addMesh(
    stageGroups[0],
    new THREE.TorusGeometry(2.06, 0.028, 5, 24),
    goldMat,
    0,
    0.44,
    0,
    false,
    false,
  );
  outerRing.rotation.x = Math.PI / 2;

  // --- STAGE 2 (idx 1): Upper Alabaster Stylobate & Gilded Meridian Sun-Dial Inlay ---
  addShaded(stageGroups[1], new THREE.CylinderGeometry(1.98, 2.08, 0.16, 16), alabaster, {
    y: 0.46,
    seed: 115,
  });
  // Gilded radial meridian inlay bars pointing toward the dawn horizon
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addBeveledBlock(
      stageGroups[1],
      0.048,
      0.025,
      1.65,
      dawnGold,
      Math.sin(a) * 0.98,
      0.548,
      Math.cos(a) * 0.98,
      { bevel: 0.005, ry: a, roughness: 0.38, metalness: 0.55, seed: 116 + i },
    );
  }
  addShaded(stageGroups[1], new THREE.CylinderGeometry(0.95, 0.98, 0.035, 12), sunriseCoral, {
    y: 0.545,
    seed: 125,
  });

  // --- STAGE 3 (idx 2): Ceremonial Sunrise Front Steps & Rear Horizon Apron ---
  addCarvedStairs(stageGroups[2], {
    steps: 4,
    width: 1.18,
    totalHeight: 0.44,
    totalDepth: 0.72,
    color: alabaster,
    cheekColor: warmStone,
    x: 0,
    y: 0.1,
    z: 2.38,
    hasCheeks: true,
    seed: 130,
  });
  addCarvedStairs(stageGroups[2], {
    steps: 3,
    width: 0.92,
    totalHeight: 0.42,
    totalDepth: 0.52,
    color: travertine,
    cheekColor: warmStone,
    x: 0,
    y: 0.1,
    z: -2.32,
    rotY: Math.PI,
    hasCheeks: false,
    seed: 135,
  });

  // --- STAGE 4 (idx 3): Central Bell-House Plinth & Perimeter Curb Plinths ---
  addShaded(stageGroups[3], new THREE.CylinderGeometry(0.76, 0.86, 0.24, 8), warmStone, {
    y: 0.64,
    ry: Math.PI / 8,
    seed: 140,
  });
  addShaded(stageGroups[3], new THREE.CylinderGeometry(0.64, 0.7, 0.08, 8), travertine, {
    y: 0.78,
    ry: Math.PI / 8,
    seed: 141,
  });
  // Eight carved square column plinth pads around the circular rim
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    addBeveledBlock(
      stageGroups[3],
      0.38,
      0.1,
      0.38,
      travertine,
      Math.sin(a) * colR,
      baseTopY + 0.05,
      Math.cos(a) * colR,
      { bevel: 0.015, ry: a, seed: 145 + i },
    );
  }

  // --- STAGE 5 (idx 4): Four Primary Classical Alabaster Rotunda Columns ---
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 8;
    addFlutedColumn(stageGroups[4], Math.sin(a) * colR, baseTopY + 0.08, Math.cos(a) * colR, {
      height: 1.72,
      radius: 0.135,
      shaftColor: alabaster,
      trimColor: travertine,
      capitalAccent: dawnGold,
      seed: 155 + i * 5,
    });
  }

  // --- STAGE 6 (idx 5): Four Secondary Columns Completing the 8-Column Open Colonnade ---
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + (3 * Math.PI) / 8;
    addFlutedColumn(stageGroups[5], Math.sin(a) * colR, baseTopY + 0.08, Math.cos(a) * colR, {
      height: 1.72,
      radius: 0.135,
      shaftColor: alabaster,
      trimColor: travertine,
      capitalAccent: dawnGold,
      seed: 175 + i * 5,
    });
  }

  // --- STAGE 7 (idx 6): Carved Cedar Temple-Bell Frame (Shoro) Posts & Tie Beams ---
  const bellFramePosts = [
    [-0.46, -0.46],
    [0.46, -0.46],
    [-0.46, 0.46],
    [0.46, 0.46],
  ];
  bellFramePosts.forEach(([px, pz], idx) => {
    // Bronze foot shoe
    addBeveledBlock(stageGroups[6], 0.16, 0.12, 0.16, bronzeDark, px, 0.86, pz, {
      bevel: 0.014,
      roughness: 0.45,
      metalness: 0.5,
      seed: 190 + idx,
    });
    // Gently canted carved cedar post
    const post = addBeveledBlock(
      stageGroups[6],
      0.115,
      1.46,
      0.115,
      cedarWood,
      px * 0.94,
      1.62,
      pz * 0.94,
      { bevel: 0.015, seed: 196 + idx },
    );
    post.rotation.z = px > 0 ? 0.055 : -0.055;
    post.rotation.x = pz > 0 ? -0.055 : 0.055;
  });
  // Horizontal carved cedar cross-ties (nuki)
  for (const ty of [1.22, 2.26]) {
    const span = ty > 2 ? 1.06 : 1.12;
    addBeveledBlock(stageGroups[6], span, 0.09, 0.09, deepCedar, 0, ty, -0.42, {
      bevel: 0.012,
      seed: 204,
    });
    addBeveledBlock(stageGroups[6], span, 0.09, 0.09, deepCedar, 0, ty, 0.42, {
      bevel: 0.012,
      seed: 205,
    });
    addBeveledBlock(stageGroups[6], 0.09, 0.09, span, deepCedar, -0.42, ty, 0, {
      bevel: 0.012,
      seed: 206,
    });
    addBeveledBlock(stageGroups[6], 0.09, 0.09, span, deepCedar, 0.42, ty, 0, {
      bevel: 0.012,
      seed: 207,
    });
  }

  // --- STAGE 8 (idx 7): Gilded Meridian Sunrise Arch & Perimeter Stone Balustrades ---
  addArchFacade(stageGroups[7], {
    x: 0,
    y: baseTopY + 0.02,
    z: 1.84,
    width: 1.54,
    height: 1.98,
    depth: 0.24,
    archWidth: 1.02,
    archHeight: 1.56,
    style: 'round',
    color: alabaster,
    archivoltColor: dawnGold,
    keystoneColor: sunriseCoral,
    seed: 210,
  });
  // Flanking gilded meridian sun-crest wings atop the sunrise arch piers
  for (const sx of [-0.66, 0.66]) {
    addBeveledBlock(stageGroups[7], 0.24, 0.14, 0.3, dawnGold, sx, baseTopY + 2.04, 1.84, {
      bevel: 0.018,
      roughness: 0.38,
      metalness: 0.56,
      seed: 215,
    });
  }
  // Curved stone balustrade segments between the non-entry colonnade bays
  for (let i = 1; i < 7; i++) {
    if (i === 4) continue; // Keep rear step exit clear
    const aMid = (i / 8) * Math.PI * 2 + Math.PI / 4;
    addBalustrade(stageGroups[7], {
      length: 0.96,
      height: 0.32,
      color: alabaster,
      trimColor: warmStone,
      x: Math.sin(aMid) * (colR * 0.96),
      y: baseTopY + 0.02,
      z: Math.cos(aMid) * (colR * 0.96),
      rotY: aMid,
      posts: 4,
      seed: 220 + i * 3,
    });
  }

  // --- STAGE 9 (idx 8): Circular Stepped Alabaster Entablature & Coral Sunrise Frieze ---
  const entabY = baseTopY + 1.8;
  // Hollow circular ring architrave + frieze built from 16 clean faceted segments
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const segW = 2 * colR * Math.sin(Math.PI / 16) + 0.04;
    addBeveledBlock(
      stageGroups[8],
      segW,
      0.16,
      0.34,
      alabaster,
      Math.sin(a) * colR,
      entabY + 0.08,
      Math.cos(a) * colR,
      { bevel: 0.014, ry: a, seed: 240 + i },
    );
    addBeveledBlock(
      stageGroups[8],
      segW * 0.98,
      0.14,
      0.3,
      sunriseCoral,
      Math.sin(a) * colR,
      entabY + 0.22,
      Math.cos(a) * colR,
      { bevel: 0.012, ry: a, seed: 260 + i },
    );
    addBeveledBlock(
      stageGroups[8],
      segW * 1.06,
      0.1,
      0.42,
      travertine,
      Math.sin(a) * colR,
      entabY + 0.34,
      Math.cos(a) * colR,
      { bevel: 0.015, ry: a, seed: 280 + i },
    );
  }

  // --- STAGE 10 (idx 9): Upper Timber Bell-Hanging Yoke Crossbeam & Corbel Brackets ---
  addBeveledBlock(stageGroups[9], 1.18, 0.14, 0.16, cedarWood, 0, 2.38, 0, {
    bevel: 0.018,
    seed: 300,
  });
  addBeveledBlock(stageGroups[9], 0.16, 0.14, 1.18, cedarWood, 0, 2.38, 0, {
    bevel: 0.018,
    seed: 301,
  });
  // Gilded bronze beam end-caps
  for (const [bx, bz] of [
    [-0.6, 0],
    [0.6, 0],
    [0, -0.6],
    [0, 0.6],
  ]) {
    addBeveledBlock(stageGroups[9], 0.17, 0.16, 0.17, dawnGold, bx, 2.38, bz, {
      bevel: 0.016,
      roughness: 0.36,
      metalness: 0.58,
      seed: 305,
    });
  }
  // Central iron-and-bronze suspension hook
  addShaded(stageGroups[9], new THREE.CylinderGeometry(0.06, 0.075, 0.16, 8), bronzeDark, {
    y: 2.26,
    roughness: 0.4,
    metalness: 0.58,
    seed: 310,
  });

  // --- STAGE 11 (idx 10): Suspended Sculpted Bronze Temple Bell (Bonsho) & Striker Log ---
  const bellPivotGroup = new THREE.Group();
  bellPivotGroup.position.set(0, 2.22, 0);
  stageGroups[10].add(bellPivotGroup);

  // Dragon-loop suspension crown (ryuzu)
  const loopMesh = addMesh(
    bellPivotGroup,
    new THREE.TorusGeometry(0.08, 0.024, 5, 10),
    bronzeMat,
    0,
    -0.06,
    0,
  );
  loopMesh.rotation.y = Math.PI / 4;

  // Sculpted flared bronze temple bell body (loftProfile)
  const bellGeo = loftProfile(
    [
      { y: -0.84, rx: 0.34, rz: 0.34 },
      { y: -0.74, rx: 0.305, rz: 0.305 },
      { y: -0.44, rx: 0.275, rz: 0.275 },
      { y: -0.22, rx: 0.245, rz: 0.245 },
      { y: -0.11, rx: 0.15, rz: 0.15 },
      { y: -0.07, rx: 0.07, rz: 0.07 },
    ],
    12,
  );
  addShaded(bellPivotGroup, bellGeo, bronzeDark, {
    roughness: 0.38,
    metalness: 0.62,
    jitter: 0.04,
    seed: 315,
  });
  // Raised gilded bronze horizontal bands & lotus-boss striking medallion
  for (const bandY of [-0.32, -0.58, -0.76]) {
    const rBand = bandY < -0.7 ? 0.318 : bandY < -0.5 ? 0.292 : 0.265;
    const band = addMesh(
      bellPivotGroup,
      new THREE.TorusGeometry(rBand, 0.018, 5, 16),
      matte(bronzeLight, 0.36, 0.64),
      0,
      bandY,
      0,
    );
    band.rotation.x = Math.PI / 2;
  }
  // Striking boss medallions on front & back
  for (const sz of [-0.285, 0.285]) {
    addShaded(bellPivotGroup, new THREE.CylinderGeometry(0.065, 0.065, 0.03, 8), dawnGold, {
      y: -0.66,
      z: sz,
      rx: Math.PI / 2,
      roughness: 0.32,
      metalness: 0.68,
      seed: 320,
    });
  }
  // Suspended cedar striker beam (shumoku) hanging alongside the bell
  addShaded(stageGroups[10], new THREE.CylinderGeometry(0.042, 0.052, 0.68, 7), cedarWood, {
    x: 0.56,
    y: 1.56,
    z: 0,
    rz: Math.PI / 2,
    seed: 324,
  });
  for (const cx of [0.36, 0.72]) {
    addMesh(
      stageGroups[10],
      new THREE.CylinderGeometry(0.008, 0.008, 0.72, 4),
      matte(warmStone, 0.9, 0.02),
      cx,
      1.94,
      0,
      false,
      false,
    );
  }

  // --- STAGE 12 (idx 11): Gilded Dawn Meridian Crest & Entablature Acroteria ---
  // Sculpted rising-sun medallion perched atop the meridian sunrise arch
  const crestGroup = new THREE.Group();
  crestGroup.position.set(0, entabY + 0.56, 1.84);
  stageGroups[11].add(crestGroup);
  addShaded(crestGroup, new THREE.CylinderGeometry(0.24, 0.24, 0.07, 10), dawnGold, {
    rx: Math.PI / 2,
    roughness: 0.3,
    metalness: 0.66,
    seed: 330,
  });
  for (let r = 0; r < 7; r++) {
    const ra = -Math.PI * 0.42 + (r / 6) * Math.PI * 0.84;
    addBeveledBlock(
      crestGroup,
      0.045,
      0.26,
      0.045,
      dawnGold,
      Math.sin(ra) * 0.34,
      Math.cos(ra) * 0.34,
      0,
      { bevel: 0.006, rz: -ra, roughness: 0.32, metalness: 0.65, seed: 331 + r },
    );
  }
  // Eight coral-and-gold acroteria finials above the 8 rotunda columns
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    addShaded(stageGroups[11], new THREE.ConeGeometry(0.085, 0.24, 4), sunriseCoral, {
      x: Math.sin(a) * (colR + 0.04),
      y: entabY + 0.5,
      z: Math.cos(a) * (colR + 0.04),
      ry: a + Math.PI / 4,
      seed: 340 + i,
    });
  }

  // --- STAGE 13 (idx 12): Open Rotunda Ribbed Dome Shell & Radial Alabaster Ribs ---
  const domeBaseY = entabY + 0.38;
  const rotundaDomeGeo = loftProfile(
    [
      { y: 0, rx: 1.94, rz: 1.94 },
      { y: 0.28, rx: 1.72, rz: 1.72 },
      { y: 0.62, rx: 1.28, rz: 1.28 },
      { y: 0.86, rx: 0.78, rz: 0.78 },
    ],
    16,
  );
  addShaded(stageGroups[12], rotundaDomeGeo, alabaster, {
    y: domeBaseY,
    jitter: 0.03,
    topLift: 0.07,
    seed: 350,
  });

  // --- STAGE 14 (idx 13): Terracotta-Coral Dome Banding & Eight Gilded Sun-Ray Ribs ---
  addShaded(stageGroups[13], new THREE.CylinderGeometry(1.78, 1.98, 0.16, 16), sunriseCoral, {
    y: domeBaseY + 0.14,
    seed: 355,
  });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const ribG = new THREE.Group();
    ribG.position.set(0, domeBaseY, 0);
    ribG.rotation.y = a;
    addBeveledBlock(ribG, 0.075, 1.24, 0.085, dawnGold, 0, 0.44, 1.38, {
      bevel: 0.012,
      rx: -0.82,
      roughness: 0.35,
      metalness: 0.6,
      seed: 360 + i,
    });
    stageGroups[13].add(ribG);
  }

  // --- STAGE 15 (idx 14): Hatsuhinode Watchtower Lantern Cupola Drum ---
  const cupY = domeBaseY + 0.84;
  addShaded(stageGroups[14], new THREE.CylinderGeometry(0.76, 0.84, 0.12, 12), travertine, {
    y: cupY + 0.06,
    seed: 370,
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addShaded(stageGroups[14], new THREE.CylinderGeometry(0.05, 0.058, 0.56, 6), alabaster, {
      x: Math.sin(a) * 0.56,
      y: cupY + 0.38,
      z: Math.cos(a) * 0.56,
      seed: 372 + i,
    });
  }
  // Glowing dawn lantern core inside the watchtower cupola
  addMesh(
    stageGroups[14],
    new THREE.CylinderGeometry(0.28, 0.28, 0.42, 8),
    emissiveGlow(0xffd278, 1.15),
    0,
    cupY + 0.38,
    0,
    false,
    false,
  );
  // Cupola mini cap roof
  const cupRoofGeo = loftProfile(
    [
      { y: 0, rx: 0.72, rz: 0.72 },
      { y: 0.24, rx: 0.46, rz: 0.46 },
      { y: 0.42, rx: 0.12, rz: 0.12 },
    ],
    12,
  );
  addShaded(stageGroups[14], cupRoofGeo, sunriseCoral, { y: cupY + 0.66, seed: 380 });

  // --- STAGE 16 (idx 15): Gilded Meridian Halo & Rising-Sun Spire Finial ---
  const finialY = cupY + 1.12;
  addShaded(stageGroups[15], new THREE.CylinderGeometry(0.04, 0.07, 0.36, 6), dawnGold, {
    y: finialY + 0.14,
    roughness: 0.3,
    metalness: 0.7,
    seed: 385,
  });
  addMesh(
    stageGroups[15],
    new THREE.TorusGeometry(0.28, 0.028, 6, 16),
    goldMat,
    0,
    finialY + 0.44,
    0,
  );
  addMesh(
    stageGroups[15],
    new THREE.OctahedronGeometry(0.14, 0),
    emissiveGlow(0xffe07d, 1.35),
    0,
    finialY + 0.44,
    0,
    false,
    false,
  );
  addShaded(stageGroups[15], new THREE.ConeGeometry(0.05, 0.32, 4), dawnGold, {
    y: finialY + 0.84,
    roughness: 0.28,
    metalness: 0.72,
    seed: 388,
  });

  // --- EMBELLISHMENT [0]: Sculpted Winter Pines, Stone Sunrise Steps & Garden Lanterns ---
  addSculptedPine(embellishmentGroups[0], -2.35, 0.12, -1.25, 0.92, 0x2f6e54, 401);
  addSculptedPine(embellishmentGroups[0], 2.38, 0.12, -1.18, 0.84, 0x35785c, 402);
  addSculptedPine(embellishmentGroups[0], -2.28, 0.12, 1.38, 0.72, 0x2c684f, 403);
  addSculptedPine(embellishmentGroups[0], 2.32, 0.12, 1.32, 0.76, 0x397e61, 404);
  // Stepping stones leading out from the front dawn steps
  for (let s = 0; s < 3; s++) {
    const stone = displaceWatertight(new THREE.CylinderGeometry(0.22 - s * 0.02, 0.24, 0.07, 7), {
      radialAmp: 0.03,
      seed: 410 + s,
    });
    addShaded(embellishmentGroups[0], stone, warmStone, {
      x: (s % 2 === 0 ? -1 : 1) * 0.12,
      y: 0.14,
      z: 2.86 + s * 0.36,
      seed: 415 + s,
    });
  }
  // Twin stone toro garden lanterns flanking the stairs
  for (const sx of [-0.95, 0.95]) {
    addBeveledBlock(embellishmentGroups[0], 0.22, 0.42, 0.22, warmStone, sx, 0.32, 2.32, {
      bevel: 0.015,
      seed: 420,
    });
    addMesh(
      embellishmentGroups[0],
      new THREE.BoxGeometry(0.14, 0.16, 0.14),
      emissiveGlow(0xffd27a, 1.2),
      sx,
      0.61,
      2.32,
      false,
      false,
    );
    addShaded(embellishmentGroups[0], new THREE.ConeGeometry(0.2, 0.14, 4), travertine, {
      x: sx,
      y: 0.76,
      z: 2.32,
      ry: Math.PI / 4,
      seed: 421,
    });
  }

  // --- EMBELLISHMENT [1]: Radial Golden Sunrise Volumetric Rays & Warm Dawn Plinth Lamps ---
  const rayMaterials: THREE.MeshBasicMaterial[] = [];
  const rayAngles = [-0.52, -0.26, 0, 0.26, 0.52];
  rayAngles.forEach((ra, idx) => {
    const beam = createVolumetricBeam({
      topRadius: 0.12,
      bottomRadius: 0.72,
      height: 3.1,
      radialSegs: 10,
      color: idx % 2 === 0 ? 0xffd166 : 0xff9f7a,
      opacity: 0.2,
    });
    const m = addMesh(
      embellishmentGroups[1],
      beam.geometry,
      beam.material,
      Math.sin(ra) * 1.15,
      2.35 + Math.cos(ra) * 0.5,
      -0.35,
      false,
      false,
    );
    m.rotation.z = -ra;
    m.rotation.x = 0.28;
    rayMaterials.push(beam.material);
  });

  // Four warm dawn plinth lamps around the stylobate perimeter
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const lx = Math.sin(a) * 2.15;
    const lz = Math.cos(a) * 2.15;
    addShaded(embellishmentGroups[1], new THREE.CylinderGeometry(0.08, 0.11, 0.22, 6), bronzeDark, {
      x: lx,
      y: 0.54,
      z: lz,
      seed: 430 + i,
    });
    addMesh(
      embellishmentGroups[1],
      new THREE.OctahedronGeometry(0.095, 0),
      emissiveGlow(0xffd778, 1.35),
      lx,
      0.73,
      lz,
      false,
      false,
    );
  }

  // --- EMBELLISHMENT [2]: Drifting Champagne-Gold Spark Motes ---
  const sparkMotes = addDriftingParticles(embellishmentGroups[2], {
    count: 18,
    kind: 'mote',
    colors: [0xffe8a3, 0xf5b731, 0xf69274],
    spread: 3.2,
    minY: 0.75,
    maxY: 4.5,
    size: 0.052,
    seed: 440,
  });

  // --- EMBELLISHMENT [3]: Luminous Sunrise Clouds & Soaring Dawn Birds ---
  const clouds = [
    addSculptedCloud(embellishmentGroups[3], -2.35, 4.65, -1.45, 0.92, 0xffeedd, 450),
    addSculptedCloud(embellishmentGroups[3], 2.45, 5.05, -0.95, 0.84, 0xffdfc8, 451),
    addSculptedCloud(embellishmentGroups[3], -0.45, 5.35, -2.15, 0.78, 0xfff4e8, 452),
  ];
  const dawnBirds = addCirclingBirds(embellishmentGroups[3], {
    x: 0,
    y: 4.95,
    z: 0,
    count: 5,
    orbitRadius: 2.55,
    color: 0xfff5e4,
    wingSpan: 0.28,
    seed: 460,
  });

  // --- PER-FRAME KINETIC ANIMATION ---
  const animate = (elapsed: number, structuralStage: number, embellishmentTier: number) => {
    const isLit = structuralStage >= 8 || embellishmentTier >= 2;
    if (!isLit) {
      hearthLight.intensity = 0;
    } else {
      const base = embellishmentTier >= 2 ? 1.28 : 0.86;
      hearthLight.intensity = base + Math.sin(elapsed * 1.9) * 0.16;
    }

    // Gentle slow pendulum sway of the sculpted bronze temple bell
    const bellAmp = embellishmentTier >= 3 ? 0.11 : structuralStage >= 11 ? 0.025 : 0;
    bellPivotGroup.rotation.z = Math.sin(elapsed * 1.15) * bellAmp;
    bellPivotGroup.rotation.x = Math.cos(elapsed * 0.75) * bellAmp * 0.35;

    // Breathing dawn volumetric rays
    rayMaterials.forEach((mat, idx) => {
      mat.opacity = 0.16 + Math.sin(elapsed * 1.4 + idx * 0.7) * 0.055;
    });

    // Drifting champagne-gold spark motes
    for (const p of sparkMotes.particles) {
      const drift = (elapsed * p.speed * 0.28 + p.phase) % 1;
      p.mesh.position.x = p.baseX + Math.sin(elapsed * 0.8 + p.phase) * 0.18;
      p.mesh.position.y = 0.75 + drift * 3.85;
      p.mesh.position.z = p.baseZ + Math.cos(elapsed * 0.7 + p.phase) * 0.18;
      p.mesh.rotation.y = elapsed * p.spinSpeed;
    }

    // Softly drifting sunrise clouds
    clouds.forEach((c, idx) => {
      c.position.y += Math.sin(elapsed * 0.65 + idx * 1.7) * 0.0012;
      c.rotation.y = Math.sin(elapsed * 0.25 + idx) * 0.05;
    });

    // Soaring dawn birds
    dawnBirds.rotation.y = elapsed * 0.34;
    for (const child of dawnBirds.children) {
      const data = child.userData as {
        leftWing?: THREE.Object3D;
        rightWing?: THREE.Object3D;
        phase?: number;
        baseY?: number;
      };
      const flap = Math.sin(elapsed * 5.2 + (data.phase ?? 0)) * 0.32;
      if (data.leftWing) data.leftWing.rotation.z = -0.18 - flap;
      if (data.rightWing) data.rightWing.rotation.z = 0.18 + flap;
      if (data.baseY !== undefined) {
        child.position.y = data.baseY + Math.sin(elapsed * 1.6 + (data.phase ?? 0)) * 0.08;
      }
    }
  };

  return {
    root,
    islandGroup,
    blueprintGroup,
    stageGroups,
    embellishmentGroups,
    hearthLight,
    animate,
    atmosphere,
  };
}
