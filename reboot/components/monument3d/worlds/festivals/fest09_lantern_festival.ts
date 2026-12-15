import * as THREE from 'three';
import {
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addBridgeArch,
  addDriftingParticles,
  addGlowingLantern,
  addLotusCluster,
  addMesh,
  addShaded,
  addWaterPool,
  addWillowTree,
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
  dayBg: 0x3b637a,
  goldenBg: 0x263f54,
  twilightBg: 0x162b3d,
  darkBg: 0x0b1826,
  sunColor: 0xffcf78,
  hemiSky: 0x7da4bd,
  hemiGround: 0x1e384a,
};

/**
 * Festival 09: Lantern Festival — Shangyuan Lake Pavilion (Hexagonal Moon-Bridge Ting)
 * Deep-teal reflective lake island, graceful white-stone arched moon bridge, elevated islet piers,
 * delicate Song/Ming hexagonal wooden pavilion with crimson pillars, carved timber balustrades,
 * double-tiered hexagonal upturned slate-and-crimson eaves, rising sky lanterns, and luminous full moon.
 */
export function buildFestLanternFestival(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(ATMOSPHERE, {
    color: 0xff9d3b,
    distance: 9.0,
    decay: 1.45,
    x: -0.25,
    y: 2.35,
    z: -0.25,
  });

  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  // Palette
  const lanternOrange = 0xf77f00;
  const crimsonLacquer = 0xc1121f;
  const deepTealLake = 0x1d4e68;
  const lakeFloor = 0x113142;
  const cedarWood = 0x7f4f24;
  const darkTimber = 0x472a12;
  const moonWhiteStone = 0xece7dc;
  const stoneShadow = 0xc9c2b2;
  const slateTile = 0x324354;
  const goldFinial = 0xf4c44e;

  const warmPaperMat = emissiveGlow(0xffb84d, 1.25);
  const orangeGlowMat = emissiveGlow(lanternOrange, 1.4);
  const fullMoonMat = emissiveGlow(0xfff1c4, 1.45);
  const goldMat = matte(goldFinial, 0.34, 0.58);

  const pavX = -0.32;
  const pavZ = -0.32;
  const hexR = 1.18;

  // ---------- ISLAND: Deep-Teal Reflective Lake Island ----------
  buildSculptedIsland(islandGroup, {
    topColor: 0x3e6b56,
    rimColor: 0x4b6366,
    rockColor: 0x364d5c,
    deepRockColor: 0x22323d,
    radius: 3.45,
    depth: 1.7,
    sides: 12,
    cragginess: 0.18,
    seed: 901,
  });

  // Expansive calm deep-teal reflective lake occupying the heart of the island
  addWaterPool(islandGroup, {
    x: 0,
    y: 0.12,
    z: 0,
    width: 5.55,
    depth: 5.55,
    shape: 'round',
    waterColor: deepTealLake,
    copingColor: stoneShadow,
    basinColor: lakeFloor,
    copingHeight: 0.11,
    seed: 905,
  });

  // ---------- BLUEPRINT: Hexagonal Pavilion & Moon-Bridge Wireframe ----------
  const bpColor = 0xf77f00;
  addBlueprintCylinder(blueprintGroup, 1.48, 1.56, 0.56, 6, pavX, 0.44, pavZ, bpColor);
  addBlueprintCylinder(blueprintGroup, 1.18, 1.18, 1.5, 6, pavX, 1.48, pavZ, bpColor);
  addBlueprintCone(blueprintGroup, 1.85, 0.85, 6, pavX, 2.7, pavZ, bpColor);
  addBlueprintCylinder(blueprintGroup, 0.78, 0.78, 0.68, 6, pavX, 3.35, pavZ, bpColor);
  addBlueprintCone(blueprintGroup, 1.32, 0.96, 6, pavX, 4.2, pavZ, bpColor);
  addBlueprintBox(blueprintGroup, 1.85, 0.65, 0.68, 1.32, 0.58, 1.15, bpColor);

  // ---------- STAGES 0..3: Stone Islet Piers, Arched Moon Bridge, Shore Terrace, Hexagonal Plinth ----------

  // Stage 0: Elevated hexagonal dressed-stone islet piers rising out of the deep-teal lake
  addShaded(stageGroups[0], new THREE.CylinderGeometry(1.62, 1.78, 0.4, 6), stoneShadow, {
    x: pavX,
    y: 0.32,
    z: pavZ,
    seed: 910,
  });
  addShaded(stageGroups[0], new THREE.CylinderGeometry(1.48, 1.56, 0.22, 6), moonWhiteStone, {
    x: pavX,
    y: 0.62,
    z: pavZ,
    seed: 911,
  });

  // Stage 1: Graceful arched white-stone moon bridge arching from shore terrace to the pavilion islet
  addBridgeArch(stageGroups[1], {
    x: 1.24,
    y: 0.22,
    z: 1.08,
    rotY: -Math.PI * 0.24,
    span: 2.15,
    width: 0.66,
    archHeight: 0.58,
    style: 'stone',
    deckColor: moonWhiteStone,
    railColor: stoneShadow,
    accentColor: goldFinial,
    steps: 9,
    seed: 914,
  });

  // Stage 2: Lakeside shore landing stone terrace & water-edge stepping stones
  addBeveledBlock(stageGroups[2], 1.18, 0.24, 1.12, moonWhiteStone, 2.15, 0.24, 1.92, {
    bevel: 0.025,
    ry: -Math.PI * 0.24,
    seed: 918,
  });
  for (const [sx, sz, sr] of [
    [-2.05, 1.65, 0.28],
    [-1.72, 2.08, 0.24],
    [1.82, -1.78, 0.32],
    [2.12, -1.35, 0.25],
  ] as [number, number, number][]) {
    addShaded(stageGroups[2], new THREE.CylinderGeometry(sr, sr * 1.15, 0.14, 7), stoneShadow, {
      x: sx,
      y: 0.2,
      z: sz,
      seed: 922 + Math.round(sx * 10),
    });
  }

  // Stage 3: Hexagonal raised white-stone pavilion podium & carved threshold steps
  addShaded(stageGroups[3], new THREE.CylinderGeometry(1.36, 1.42, 0.16, 6), moonWhiteStone, {
    x: pavX,
    y: 0.8,
    z: pavZ,
    seed: 926,
  });
  // Entry stone step bridging moon bridge landing to pavilion floor
  addBeveledBlock(
    stageGroups[3],
    0.72,
    0.16,
    0.44,
    moonWhiteStone,
    pavX + 0.96,
    0.72,
    pavZ + 0.92,
    {
      bevel: 0.015,
      ry: -Math.PI * 0.24,
      seed: 928,
    },
  );

  // ---------- STAGES 4..7: Crimson Pillars, Carved Lantern-Balustrades, Lattice Spandrels, Interior ----------

  const pillarY = 0.88;
  const pillarH = 1.48;
  const hexAngles = Array.from({ length: 6 }, (_, i) => (i / 6) * Math.PI * 2 + Math.PI / 6);

  // Stage 4: Six slender crimson-lacquer hexagonal pavilion pillars on carved marble drum bases
  hexAngles.forEach((a, i) => {
    const px = pavX + Math.cos(a) * hexR;
    const pz = pavZ + Math.sin(a) * hexR;
    addShaded(stageGroups[4], new THREE.CylinderGeometry(0.11, 0.14, 0.14, 8), moonWhiteStone, {
      x: px,
      y: pillarY + 0.07,
      z: pz,
      seed: 930 + i,
    });
    addShaded(
      stageGroups[4],
      new THREE.CylinderGeometry(0.074, 0.086, pillarH, 8),
      crimsonLacquer,
      {
        x: px,
        y: pillarY + 0.1 + pillarH * 0.5,
        z: pz,
        seed: 936 + i,
      },
    );
  });

  // Stage 5: Carved timber lantern-balustrades (meirenkao) wrapping 5 sides (leaving bridge entrance open)
  for (let i = 0; i < 6; i++) {
    // Side i=0 faces (+x, +z) toward the moon bridge — keep it open as entry portal!
    if (i === 0) continue;
    const a0 = hexAngles[i];
    const a1 = hexAngles[(i + 1) % 6];
    const midA = (a0 + a1) * 0.5;
    const edgeDist = hexR * Math.cos(Math.PI / 6);
    const edgeLen = hexR * 0.96;
    const ex = pavX + Math.cos(midA) * edgeDist;
    const ez = pavZ + Math.sin(midA) * edgeDist;
    const rotY = -midA + Math.PI / 2;

    // Lower cedar bench seat + upper crimson carved rail + vertical balusters
    addBeveledBlock(stageGroups[5], edgeLen, 0.08, 0.16, cedarWood, ex, pillarY + 0.24, ez, {
      bevel: 0.01,
      ry: rotY,
      seed: 944 + i,
    });
    addBeveledBlock(stageGroups[5], edgeLen, 0.06, 0.11, crimsonLacquer, ex, pillarY + 0.54, ez, {
      bevel: 0.008,
      ry: rotY,
      seed: 950 + i,
    });
    for (let b = -2; b <= 2; b++) {
      const along = b * 0.2;
      const bx = ex + Math.cos(rotY) * along;
      const bz = ez - Math.sin(rotY) * along;
      addBeveledBlock(stageGroups[5], 0.042, 0.3, 0.042, cedarWood, bx, pillarY + 0.39, bz, {
        bevel: 0.005,
        ry: rotY,
        seed: 956 + i * 5 + b,
      });
    }
  }

  // Stage 6: Intricate wooden pierced lattice spandrel arches (queti) & top perimeter beam ring
  for (let i = 0; i < 6; i++) {
    const a0 = hexAngles[i];
    const a1 = hexAngles[(i + 1) % 6];
    const midA = (a0 + a1) * 0.5;
    const edgeDist = hexR * Math.cos(Math.PI / 6);
    const edgeLen = hexR * 1.02;
    const ex = pavX + Math.cos(midA) * edgeDist;
    const ez = pavZ + Math.sin(midA) * edgeDist;
    const rotY = -midA + Math.PI / 2;

    // Upper crimson perimeter lintel beam
    addBeveledBlock(
      stageGroups[6],
      edgeLen,
      0.13,
      0.14,
      crimsonLacquer,
      ex,
      pillarY + pillarH + 0.06,
      ez,
      {
        bevel: 0.012,
        ry: rotY,
        seed: 966 + i,
      },
    );
    // Carved golden-cedar pierced fretwork spandrel valance beneath lintel
    addBeveledBlock(
      stageGroups[6],
      edgeLen * 0.9,
      0.12,
      0.08,
      cedarWood,
      ex,
      pillarY + pillarH - 0.08,
      ez,
      {
        bevel: 0.008,
        ry: rotY,
        seed: 972 + i,
      },
    );
  }

  // Stage 7: Warm wooden interior hexagonal dais + central tea-viewing table with glowing tabletop lantern
  addShaded(stageGroups[7], new THREE.CylinderGeometry(1.06, 1.08, 0.06, 6), cedarWood, {
    x: pavX,
    y: pillarY + 0.03,
    z: pavZ,
    seed: 978,
  });
  addShaded(stageGroups[7], new THREE.CylinderGeometry(0.32, 0.24, 0.34, 6), darkTimber, {
    x: pavX,
    y: pillarY + 0.22,
    z: pavZ,
    seed: 979,
  });
  addMesh(
    stageGroups[7],
    new THREE.OctahedronGeometry(0.11, 0),
    orangeGlowMat,
    pavX,
    pillarY + 0.5,
    pavZ,
    false,
    false,
  );

  // ---------- STAGES 8..11: Lower Bracket Ring, First Hexagonal Swept Roof, Clerestory Gallery, Upper Collar ----------

  const lowerRoofY = pillarY + pillarH + 0.14;

  // Stage 8: Lower hexagonal timber under-eave bracket ring & radiating rafters
  addShaded(stageGroups[8], new THREE.CylinderGeometry(1.36, 1.24, 0.14, 6), darkTimber, {
    x: pavX,
    y: lowerRoofY + 0.04,
    z: pavZ,
    ry: Math.PI / 6,
    seed: 982,
  });
  hexAngles.forEach((a, i) => {
    addBeveledBlock(
      stageGroups[8],
      0.1,
      0.08,
      0.56,
      cedarWood,
      pavX + Math.cos(a) * (hexR + 0.18),
      lowerRoofY + 0.09,
      pavZ + Math.sin(a) * (hexR + 0.18),
      { bevel: 0.008, ry: -a + Math.PI / 2, seed: 984 + i },
    );
  });

  // Stage 9: First-tier sweeping hexagonal upturned slate-and-crimson eaves
  const lowerHexRoofGeo = createHexPagodaRoofGeo(1.86, 0.86);
  addShaded(stageGroups[9], lowerHexRoofGeo, slateTile, {
    x: pavX,
    y: lowerRoofY + 0.06,
    z: pavZ,
    jitter: 0.03,
    aoBottom: 0.12,
    topLift: 0.06,
    seed: 990,
  });
  // Six crimson upturned corner eave ornaments on first tier
  const lowerTips: [number, number, number][] = [];
  hexAngles.forEach((a, i) => {
    const tipR = 1.94;
    const tx = pavX + Math.cos(a) * tipR;
    const tz = pavZ + Math.sin(a) * tipR;
    const ty = lowerRoofY + 0.24;
    lowerTips.push([tx, ty - 0.04, tz]);
    addBeveledBlock(stageGroups[9], 0.12, 0.1, 0.22, crimsonLacquer, tx, ty, tz, {
      bevel: 0.014,
      ry: -a + Math.PI / 2,
      rx: -0.35,
      seed: 992 + i,
    });
  });

  // Stage 10: Upper hexagonal clerestory lantern gallery with glowing warm-paper lattice windows
  const upperGalleryY = lowerRoofY + 0.84;
  addShaded(stageGroups[10], new THREE.CylinderGeometry(0.84, 0.88, 0.62, 6), crimsonLacquer, {
    x: pavX,
    y: upperGalleryY + 0.31,
    z: pavZ,
    ry: Math.PI / 6,
    seed: 998,
  });
  // Glowing lantern-paper translucent clerestory panels on all 6 faces
  for (let i = 0; i < 6; i++) {
    const a0 = hexAngles[i];
    const a1 = hexAngles[(i + 1) % 6];
    const midA = (a0 + a1) * 0.5;
    const dist = 0.77;
    const rotY = -midA + Math.PI / 2;
    const pane = addMesh(
      stageGroups[10],
      new THREE.BoxGeometry(0.54, 0.36, 0.04),
      warmPaperMat,
      pavX + Math.cos(midA) * dist,
      upperGalleryY + 0.32,
      pavZ + Math.sin(midA) * dist,
      false,
      false,
    );
    pane.rotation.y = rotY;
  }

  // Stage 11: Upper timber eave cornice & hexagonal bracket collar
  const upperRoofY = upperGalleryY + 0.62;
  addShaded(stageGroups[11], new THREE.CylinderGeometry(1.06, 0.9, 0.14, 6), darkTimber, {
    x: pavX,
    y: upperRoofY + 0.04,
    z: pavZ,
    ry: Math.PI / 6,
    seed: 1004,
  });
  addShaded(stageGroups[11], new THREE.CylinderGeometry(1.12, 1.06, 0.07, 6), crimsonLacquer, {
    x: pavX,
    y: upperRoofY + 0.12,
    z: pavZ,
    ry: Math.PI / 6,
    seed: 1005,
  });

  // ---------- STAGES 12..15: Second-Tier Sweeping Hexagonal Roof, Crimson Hip Ribs, Lotus Cap & Gold Finial ----------

  // Stage 12: Second-tier steeper sweeping hexagonal upturned slate roof
  const upperHexRoofGeo = createHexPagodaRoofGeo(1.42, 1.08);
  addShaded(stageGroups[12], upperHexRoofGeo, slateTile, {
    x: pavX,
    y: upperRoofY + 0.1,
    z: pavZ,
    jitter: 0.03,
    aoBottom: 0.11,
    topLift: 0.07,
    seed: 1008,
  });

  // Stage 13: Six sculpted crimson-and-gold hip ridge ribs & upturned upper corner scroll tips
  const upperTips: [number, number, number][] = [];
  hexAngles.forEach((a, i) => {
    const tipR = 1.48;
    const tx = pavX + Math.cos(a) * tipR;
    const tz = pavZ + Math.sin(a) * tipR;
    const ty = upperRoofY + 0.28;
    upperTips.push([tx, ty - 0.04, tz]);
    // Sloped hip ridge spine running from apex down to upturned corner
    addBeveledBlock(
      stageGroups[13],
      0.065,
      0.075,
      1.56,
      crimsonLacquer,
      pavX + Math.cos(a) * 0.72,
      upperRoofY + 0.68,
      pavZ + Math.sin(a) * 0.72,
      { bevel: 0.008, ry: -a + Math.PI / 2, rx: 0.62, seed: 1012 + i },
    );
    addBeveledBlock(stageGroups[13], 0.1, 0.09, 0.2, crimsonLacquer, tx, ty, tz, {
      bevel: 0.012,
      ry: -a + Math.PI / 2,
      rx: -0.38,
      seed: 1020 + i,
    });
  });

  // Stage 14: Carved hexagonal lotus-petal roof cap & gilded drum necking
  const apexY = upperRoofY + 1.18;
  addShaded(stageGroups[14], new THREE.CylinderGeometry(0.28, 0.42, 0.18, 6), crimsonLacquer, {
    x: pavX,
    y: apexY,
    z: pavZ,
    seed: 1028,
  });
  addShaded(stageGroups[14], new THREE.CylinderGeometry(0.18, 0.26, 0.16, 6), goldFinial, {
    x: pavX,
    y: apexY + 0.16,
    z: pavZ,
    roughness: 0.34,
    metalness: 0.58,
    seed: 1029,
  });

  // Stage 15: Glowing golden lotus-lantern finial crowning the hexagonal pavilion
  const finialG = new THREE.Group();
  finialG.position.set(pavX, apexY + 0.44, pavZ);
  addMesh(finialG, new THREE.OctahedronGeometry(0.16, 0), orangeGlowMat, 0, 0, 0, false, false);
  addMesh(finialG, new THREE.ConeGeometry(0.14, 0.24, 6), goldMat, 0, 0.22, 0, false, false);
  addMesh(
    finialG,
    new THREE.IcosahedronGeometry(0.28, 0),
    new THREE.MeshBasicMaterial({
      color: lanternOrange,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    0,
    0,
    0,
    false,
    false,
  );
  stageGroups[15].add(finialG);

  // ---------- EMBELLISHMENT [0]: Lakeside Willow, Water Reeds & Floating River Lotus Lanterns ----------
  addWillowTree(embellishmentGroups[0], -2.32, 0.16, -1.78, {
    scale: 1.02,
    rotY: 0.55,
    trunkColor: 0x5c412d,
    canopyColor: 0x3b7a52,
    frondColor: 0x559664,
    curtains: 10,
    seed: 1035,
  });

  // Clusters of slender lakeside water reeds along the rocky rim
  const reedSpots: [number, number][] = [
    [-2.42, 0.95],
    [-1.95, 1.98],
    [1.88, -2.05],
    [2.45, -0.82],
  ];
  reedSpots.forEach(([rx, rz], ri) => {
    for (let s = 0; s < 5; s++) {
      const ox = (s - 2) * 0.08 + (ri % 2) * 0.04;
      const oz = ((s % 3) - 1) * 0.08;
      const rh = 0.52 + (s % 3) * 0.16;
      addShaded(embellishmentGroups[0], new THREE.CylinderGeometry(0.012, 0.022, rh, 4), 0x3d7a4f, {
        x: rx + ox,
        y: 0.18 + rh * 0.5,
        z: rz + oz,
        rz: (s - 2) * 0.08,
        seed: 1040 + ri * 6 + s,
      });
    }
  });

  // Four floating river lotus lantern clusters glowing on the deep-teal lake
  const lotusClusters: THREE.Group[] = [];
  const lotusSpots: [number, number, number][] = [
    [-1.78, 0.21, 1.15],
    [1.65, 0.21, -0.78],
    [-0.18, 0.21, 2.02],
    [0.65, 0.21, -1.95],
  ];
  lotusSpots.forEach(([lx, ly, lz], i) => {
    const lc = addLotusCluster(embellishmentGroups[0], lx, ly, lz, {
      scale: 0.92,
      pads: 4,
      blossoms: 2,
      padColor: 0x2d7348,
      petalColor: i % 2 === 0 ? 0xffa352 : 0xff7b9c,
      coreColor: 0xffe074,
      seed: 1070 + i * 10,
    });
    lc.userData = { baseY: ly, phase: i * 1.5 };
    lotusClusters.push(lc);
  });

  // ---------- EMBELLISHMENT [1]: Hanging Tangerine & Crimson Silk Lanterns + Water Reflections ----------
  const hangingLanterns: THREE.Group[] = [];
  lowerTips.forEach(([tx, ty, tz], i) => {
    hangingLanterns.push(
      addGlowingLantern(embellishmentGroups[1], {
        x: tx,
        y: ty,
        z: tz,
        scale: 0.72,
        style: i % 2 === 0 ? 'silk' : 'paper',
        color: i % 2 === 0 ? lanternOrange : crimsonLacquer,
        frameColor: darkTimber,
        cordLength: 0.16,
        hasTassel: true,
        seed: 1110 + i,
      }),
    );
  });
  upperTips.forEach(([tx, ty, tz], i) => {
    hangingLanterns.push(
      addGlowingLantern(embellishmentGroups[1], {
        x: tx,
        y: ty,
        z: tz,
        scale: 0.56,
        style: 'silk',
        color: i % 2 === 0 ? 0xff9e2c : 0xff493b,
        frameColor: darkTimber,
        cordLength: 0.12,
        hasTassel: true,
        seed: 1125 + i,
      }),
    );
  });

  // Warm pavilion lantern beam & shimmering orange-gold lake reflections
  const pavBeam = createVolumetricBeam({
    topRadius: 0.35,
    bottomRadius: 1.05,
    height: 1.85,
    color: 0xffa63b,
    opacity: 0.18,
  });
  addMesh(
    embellishmentGroups[1],
    pavBeam.geometry,
    pavBeam.material,
    pavX,
    1.8,
    pavZ,
    false,
    false,
  );

  const lakeReflections: THREE.Mesh[] = [];
  const reflMat = new THREE.MeshBasicMaterial({
    color: 0xffb347,
    transparent: true,
    opacity: 0.32,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.35;
    const rr = 1.72 + (i % 2) * 0.42;
    const bar = addMesh(
      embellishmentGroups[1],
      new THREE.BoxGeometry(0.42, 0.01, 0.09),
      reflMat,
      Math.cos(a) * rr,
      0.21,
      Math.sin(a) * rr,
      false,
      false,
    );
    bar.rotation.y = -a;
    bar.userData = { phase: i * 1.1 };
    lakeReflections.push(bar);
  }

  // ---------- EMBELLISHMENT [2]: Rising Glowing Paper Sky-Lanterns ----------
  const skyLanterns: {
    group: THREE.Group;
    bx: number;
    bz: number;
    phase: number;
    speed: number;
  }[] = [];
  const skyBodyGeo = loftProfile(
    [
      { y: -0.1, rx: 0.068, rz: 0.068 },
      { y: 0.02, rx: 0.115, rz: 0.115 },
      { y: 0.14, rx: 0.095, rz: 0.095 },
      { y: 0.18, rx: 0.045, rz: 0.045 },
    ],
    6,
  );
  const skyRimMat = matte(darkTimber, 0.85, 0.04);
  const skyGlowA = emissiveGlow(0xff9f2e, 1.4);
  const skyGlowB = emissiveGlow(0xff6b2b, 1.35);

  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.2;
    const r = 1.45 + (i % 3) * 0.52;
    const bx = Math.cos(a) * r;
    const bz = Math.sin(a) * r;
    const g = new THREE.Group();
    const initY = 1.8 + (i / 10) * 3.8;
    g.position.set(bx, initY, bz);
    addMesh(g, skyBodyGeo, i % 2 === 0 ? skyGlowA : skyGlowB, 0, 0, 0, false, false);
    addMesh(
      g,
      new THREE.CylinderGeometry(0.068, 0.068, 0.02, 6),
      skyRimMat,
      0,
      -0.1,
      0,
      false,
      false,
    );
    addMesh(
      g,
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshBasicMaterial({
        color: lanternOrange,
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      0,
      0.03,
      0,
      false,
      false,
    );
    embellishmentGroups[2].add(g);
    skyLanterns.push({ group: g, bx, bz, phase: i * 0.72, speed: 0.34 + (i % 4) * 0.08 });
  }

  // ---------- EMBELLISHMENT [3]: Luminous Full First-Moon Orb & Drifting Golden Sparks ----------
  const fullMoonGroup = new THREE.Group();
  fullMoonGroup.position.set(1.85, 5.55, -1.65);
  addMesh(
    fullMoonGroup,
    new THREE.IcosahedronGeometry(0.56, 2),
    fullMoonMat,
    0,
    0,
    0,
    false,
    false,
  );
  // Concentric soft luminous moon halos
  addMesh(
    fullMoonGroup,
    new THREE.IcosahedronGeometry(0.84, 1),
    new THREE.MeshBasicMaterial({
      color: 0xffe8a6,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    0,
    0,
    0,
    false,
    false,
  );
  // Twin delicate companion diamond stars beside the full moon
  for (const [sx, sy, sc] of [
    [-0.95, 0.35, 0.1],
    [0.88, -0.25, 0.075],
  ] as [number, number, number][]) {
    addMesh(
      fullMoonGroup,
      new THREE.OctahedronGeometry(sc, 0),
      fullMoonMat,
      sx,
      sy,
      0,
      false,
      false,
    );
  }
  embellishmentGroups[3].add(fullMoonGroup);

  const goldenSparks = addDriftingParticles(embellishmentGroups[3], {
    count: 22,
    kind: 'mote',
    colors: [0xffcc5c, lanternOrange, 0xfff0b0],
    spread: 3.3,
    minY: 1.0,
    maxY: 5.9,
    size: 0.055,
    seed: 1150,
  });

  // ---------- ANIMATION LOOP ----------
  const animate = (elapsed: number, structuralStage: number, embellishmentTier: number) => {
    if (structuralStage < 8 && embellishmentTier < 2) {
      hearthLight.intensity = 0;
    } else {
      const stageFactor = Math.min(1, Math.max(0, (structuralStage - 7) / 9));
      const embBoost = embellishmentTier >= 2 ? 0.34 + (embellishmentTier - 2) * 0.14 : 0;
      const base = Math.max(0.36, 0.56 + stageFactor * 0.58 + embBoost);
      hearthLight.intensity = Math.min(1.75, Math.max(0.15, base + Math.sin(elapsed * 2.1) * 0.07));
    }

    // Swaying hanging pavilion silk lanterns
    hangingLanterns.forEach((l, i) => {
      l.rotation.z = Math.sin(elapsed * 1.55 + i * 0.85) * 0.09;
      l.rotation.x = Math.cos(elapsed * 1.2 + i * 0.7) * 0.05;
    });

    // Serenely rising paper sky-lanterns looping smoothly upward into the evening sky
    const skyMinY = 1.6;
    const skySpan = 4.35;
    for (const sl of skyLanterns) {
      const lift = (elapsed * sl.speed + sl.phase) % skySpan;
      sl.group.position.set(
        sl.bx + Math.sin(elapsed * 0.55 + sl.phase) * 0.24,
        skyMinY + lift,
        sl.bz + Math.cos(elapsed * 0.48 + sl.phase) * 0.24,
      );
      sl.group.rotation.y = elapsed * 0.35 + sl.phase;
    }

    // Floating river lotus lanterns gently bobbing on the teal water
    lotusClusters.forEach((lc) => {
      const baseY = (lc.userData.baseY as number | undefined) ?? 0.21;
      const phase = (lc.userData.phase as number | undefined) ?? 0;
      lc.position.y = baseY + Math.sin(elapsed * 1.6 + phase) * 0.015;
      lc.rotation.y = Math.sin(elapsed * 0.45 + phase) * 0.08;
    });

    // Shimmering water reflections
    lakeReflections.forEach((b) => {
      const phase = (b.userData.phase as number | undefined) ?? 0;
      b.scale.x = 0.82 + 0.28 * Math.sin(elapsed * 2.2 + phase);
    });

    // Luminous full moon serene breathing glow
    const moonScale = 0.96 + 0.05 * Math.sin(elapsed * 1.3);
    fullMoonGroup.scale.setScalar(moonScale);

    // Drifting golden lantern sparks
    for (const p of goldenSparks.particles) {
      p.mesh.position.set(
        p.baseX + Math.sin(elapsed * 0.6 + p.phase) * 0.22,
        p.baseY + Math.sin(elapsed * p.speed + p.phase) * 0.26,
        p.baseZ + Math.cos(elapsed * 0.55 + p.phase) * 0.2,
      );
      p.mesh.rotation.y = elapsed * p.spinSpeed;
    }

    pavBeam.material.opacity = 0.15 + 0.04 * Math.sin(elapsed * 1.6);
  };

  return {
    ...scaffold,
    animate,
  };
}

/**
 * Builds a concave 6-sided Song/Ming hexagonal upturned pavilion roof using `loftProfile`,
 * with vertices aligned to `angleOffset = Math.PI / 6` (matching the 6 crimson pillars)
 * and gracefully flared upward corner tips.
 */
function createHexPagodaRoofGeo(radius: number, height: number): THREE.BufferGeometry {
  return loftProfile(
    [
      {
        y: 0.06,
        rx: radius * 1.04,
        rz: radius * 1.04,
        shape: () => ({ rMul: 1.03, dy: 0.1 }),
      },
      {
        y: height * 0.24,
        rx: radius * 0.82,
        rz: radius * 0.82,
      },
      {
        y: height * 0.54,
        rx: radius * 0.52,
        rz: radius * 0.52,
      },
      {
        y: height * 0.86,
        rx: radius * 0.24,
        rz: radius * 0.24,
      },
      {
        y: height,
        rx: 0.08,
        rz: 0.08,
      },
    ],
    6,
    { angleOffset: Math.PI / 6 },
  );
}
