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
  addShaded,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { displaceWatertight, loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * Day 18 — EMERALD ISLE ROUND TOWER
 * Early Medieval Irish Monastic Pencil Tower, Corbelled Oratory & Celtic High Cross (Glendalough).
 */
export function buildDay18RoundTower(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xe3efe8,
      goldenBg: 0xe8d5b7,
      twilightBg: 0x263b47,
      darkBg: 0x132028,
      sunColor: 0xffecd0,
      hemiSky: 0xcbe3d8,
      hemiGround: 0x2e4a38,
    },
    {
      color: 0xffba5c,
      intensity: 0,
      distance: 8.4,
      decay: 1.5,
      x: -0.15,
      y: 3.4,
      z: 0.55,
    },
  );
  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  const mossGreen = 0x3f8a4d;
  const cloverBright = 0x52a35b;
  const graniteBase = 0x8a8882;
  const graniteLight = 0xa29f96;
  const graniteDark = 0x626569;
  const lichenStone = 0x8d9678;
  const oakWood = 0x6e4b30;
  const heatherPurple = 0x9c62a8;
  const heatherLight = 0xb982c4;

  // --- ISLAND: Rolling Emerald-Moss Hillside Knoll ---
  buildSculptedIsland(islandGroup, {
    topColor: mossGreen,
    rimColor: 0x5d7a53,
    rockColor: 0x4b5359,
    deepRockColor: 0x343b42,
    radius: 3.3,
    depth: 1.85,
    sides: 11,
    cragginess: 0.21,
    seed: 1801,
  });

  // --- BLUEPRINT WIREFRAME ---
  addBlueprintCylinder(blueprintGroup, 0.52, 0.74, 3.8, 10, -0.25, 2.35, -0.15, 0x5fb882);
  addBlueprintCone(blueprintGroup, 0.58, 1.15, 10, -0.25, 4.85, -0.15, 0x5fb882);
  addBlueprintBox(blueprintGroup, 1.15, 0.95, 1.38, 1.32, 0.85, 0.28, 0x5fb882);
  addBlueprintBox(blueprintGroup, 0.52, 1.18, 0.16, -1.42, 0.96, 1.05, 0x5fb882);

  const tx = -0.25;
  const tz = -0.15;

  // --- STAGE 1 (0): Emerald Knoll Mound & Circular Granite Foundation Pad ---
  const knollGeo = loftProfile(
    [
      { y: 0.08, rx: 2.85, rz: 2.75 },
      { y: 0.22, rx: 2.35, rz: 2.25 },
      { y: 0.32, rx: 1.65, rz: 1.6 },
    ],
    10,
  );
  displaceWatertight(knollGeo, { radialAmp: 0.16, ampY: 0.025, seed: 1805 });
  addShaded(stageGroups[0], knollGeo, mossGreen, { jitter: 0.035, seed: 1806 });
  // Circular granite foundation pad beneath the round tower
  addShaded(stageGroups[0], new THREE.CylinderGeometry(0.98, 1.08, 0.22, 12), graniteDark, {
    x: tx,
    y: 0.36,
    z: tz,
    seed: 1808,
  });

  // --- STAGE 2 (1): Low Dry-Stone Monastic Ring-Wall (Cashel) & Gateway ---
  const wallSegs = 14;
  for (let i = 0; i < wallSegs; i++) {
    const a = (i / wallSegs) * Math.PI * 2;
    // Leave open front monastic gateway near +Z (a ~ 0)
    if (a < 0.32 || a > Math.PI * 2 - 0.32) continue;
    const rx = Math.sin(a) * 2.55;
    const rz = Math.cos(a) * 2.42;
    const segH = 0.28 + (i % 3) * 0.06;
    addBeveledBlock(
      stageGroups[1],
      0.84,
      segH,
      0.24,
      i % 2 === 0 ? graniteBase : graniteLight,
      rx,
      0.16 + segH * 0.5,
      rz,
      { ry: a, bevel: 0.025, seed: 1812 + i },
    );
  }
  // Twin dry-stone gateway cheek pillars flanking the front entrance gap
  for (const side of [-1, 1]) {
    addBeveledBlock(stageGroups[1], 0.28, 0.56, 0.28, graniteLight, side * 0.58, 0.42, 2.34, {
      bevel: 0.02,
      seed: 1830 + side,
    });
    addBeveledBlock(stageGroups[1], 0.34, 0.08, 0.34, graniteDark, side * 0.58, 0.72, 2.34, {
      bevel: 0.012,
      seed: 1832 + side,
    });
  }

  // --- STAGE 3 (2): Stepped Battered Circular Tower Plinth ---
  addShaded(stageGroups[2], new THREE.CylinderGeometry(0.84, 0.92, 0.24, 12), graniteBase, {
    x: tx,
    y: 0.56,
    z: tz,
    seed: 1836,
  });
  addShaded(stageGroups[2], new THREE.CylinderGeometry(0.75, 0.81, 0.2, 12), graniteLight, {
    x: tx,
    y: 0.76,
    z: tz,
    seed: 1837,
  });

  // --- STAGE 4 (3): Lower Tapered Heather-Granite Pencil Cylinder ---
  const lowerShaft = loftProfile(
    [
      { y: 0.84, rx: 0.75, rz: 0.75 },
      { y: 1.4, rx: 0.71, rz: 0.71 },
      { y: 1.98, rx: 0.67, rz: 0.67 },
    ],
    10,
    { angleOffset: Math.PI / 10 },
  );
  addShaded(stageGroups[3], lowerShaft, graniteBase, {
    x: tx,
    z: tz,
    jitter: 0.048,
    seed: 1842,
  });
  // Weathered heather-granite masonry belt ring
  addShaded(stageGroups[3], new THREE.CylinderGeometry(0.73, 0.74, 0.08, 10), lichenStone, {
    x: tx,
    y: 1.38,
    z: tz,
    seed: 1843,
  });

  // --- STAGE 5 (4): Elevated Narrow Round-Arched Defensive Doorway ---
  addArchFacade(stageGroups[4], {
    x: tx,
    y: 1.32,
    z: tz + 0.69,
    width: 0.44,
    height: 0.68,
    depth: 0.16,
    archWidth: 0.24,
    archHeight: 0.52,
    style: 'round',
    color: graniteLight,
    archivoltColor: graniteDark,
    seed: 1848,
  });
  // Deep recessed timber defensive door + warm interior slit
  addBeveledBlock(stageGroups[4], 0.22, 0.48, 0.08, oakWood, tx, 1.56, tz + 0.65, {
    bevel: 0.008,
    seed: 1849,
  });
  // Projecting granite threshold sill beneath the elevated doorway
  addBeveledBlock(stageGroups[4], 0.42, 0.08, 0.22, graniteDark, tx, 1.3, tz + 0.74, {
    bevel: 0.01,
    seed: 1850,
  });

  // --- STAGE 6 (5): Removable Leaning Wooden Pole Ladder ---
  const ladderG = new THREE.Group();
  ladderG.position.set(tx, 0.34, tz + 1.18);
  ladderG.rotation.x = -0.34;
  const railLen = 1.24;
  for (const sx of [-0.11, 0.11]) {
    addShaded(ladderG, new THREE.CylinderGeometry(0.02, 0.025, railLen, 6), oakWood, {
      x: sx,
      y: railLen * 0.5,
      seed: 1855 + (sx > 0 ? 1 : 0),
    });
  }
  for (let r = 0; r < 7; r++) {
    const ry = 0.14 + r * 0.155;
    addShaded(ladderG, new THREE.CylinderGeometry(0.014, 0.014, 0.25, 5), 0x855c3c, {
      y: ry,
      rz: Math.PI / 2,
      seed: 1860 + r,
    });
  }
  stageGroups[5].add(ladderG);

  // --- STAGE 7 (6): Adjacent Small Stone-Corbelled Oratory Chapel (Walls & Portal) ---
  const ox = 1.34;
  const oz = 0.28;
  addBeveledBlock(stageGroups[6], 1.18, 0.14, 1.42, graniteDark, ox, 0.34, oz, {
    bevel: 0.014,
    seed: 1870,
  });
  addBeveledBlock(stageGroups[6], 1.06, 0.72, 1.3, graniteBase, ox, 0.76, oz, {
    bevel: 0.022,
    seed: 1871,
  });
  // Round-arched west chapel doorway facing front-left
  addArchFacade(stageGroups[6], {
    x: ox,
    y: 0.4,
    z: oz + 0.65,
    width: 0.54,
    height: 0.66,
    depth: 0.14,
    archWidth: 0.28,
    archHeight: 0.48,
    style: 'round',
    color: graniteLight,
    archivoltColor: graniteDark,
    seed: 1872,
  });
  // Recessed glowing amber chapel sanctuary doorway
  addMesh(
    stageGroups[6],
    new THREE.BoxGeometry(0.24, 0.42, 0.06),
    emissiveGlow(0xffc266, 1.05),
    ox,
    0.62,
    oz + 0.61,
    false,
    false,
  );

  // --- STAGE 8 (7): Steep Stone-Corbelled Oratory Roof & Tiny Bell-Turret ---
  addGabledRoof(stageGroups[7], {
    x: ox,
    y: 1.1,
    z: oz,
    width: 1.12,
    depth: 1.36,
    height: 0.78,
    roofColor: graniteDark,
    bargeColor: graniteLight,
    wallFillColor: graniteBase,
    seed: 1878,
  });
  // Tiny stone ridge cross on front gable apex
  addBeveledBlock(stageGroups[7], 0.055, 0.24, 0.055, graniteLight, ox, 1.98, oz + 0.66, {
    bevel: 0.006,
    seed: 1882,
  });
  addBeveledBlock(stageGroups[7], 0.16, 0.05, 0.055, graniteLight, ox, 2.02, oz + 0.66, {
    bevel: 0.006,
    seed: 1883,
  });

  // --- STAGE 9 (8): Mid Tapered Heather-Granite Tower Shaft & Slit Windows ---
  const midShaft = loftProfile(
    [
      { y: 1.96, rx: 0.67, rz: 0.67 },
      { y: 2.58, rx: 0.62, rz: 0.62 },
      { y: 3.18, rx: 0.57, rz: 0.57 },
    ],
    10,
    { angleOffset: Math.PI / 10 },
  );
  addShaded(stageGroups[8], midShaft, graniteLight, {
    x: tx,
    z: tz,
    jitter: 0.05,
    seed: 1888,
  });
  // Staggered narrow medieval arrow-slit windows along mid shaft
  const slits = [
    { y: 2.34, ang: Math.PI * 0.42 },
    { y: 2.78, ang: -Math.PI * 0.52 },
    { y: 2.98, ang: Math.PI * 0.92 },
  ];
  slits.forEach((sl, idx) => {
    addBeveledBlock(
      stageGroups[8],
      0.14,
      0.3,
      0.08,
      graniteDark,
      tx + Math.sin(sl.ang) * 0.62,
      sl.y,
      tz + Math.cos(sl.ang) * 0.62,
      { ry: sl.ang, bevel: 0.008, seed: 1892 + idx },
    );
    addMesh(
      stageGroups[8],
      new THREE.BoxGeometry(0.065, 0.22, 0.05),
      emissiveGlow(0xffba54, 0.85),
      tx + Math.sin(sl.ang) * 0.64,
      sl.y,
      tz + Math.cos(sl.ang) * 0.64,
      false,
      false,
    ).rotation.y = sl.ang;
  });

  // --- STAGE 10 (9): Upper Tapered Belfry Shaft & Granite Stringcourse ---
  const upperShaft = loftProfile(
    [
      { y: 3.16, rx: 0.57, rz: 0.57 },
      { y: 3.68, rx: 0.54, rz: 0.54 },
      { y: 4.18, rx: 0.51, rz: 0.51 },
    ],
    10,
    { angleOffset: Math.PI / 10 },
  );
  addShaded(stageGroups[9], upperShaft, graniteBase, {
    x: tx,
    z: tz,
    jitter: 0.045,
    seed: 1900,
  });
  addShaded(stageGroups[9], new THREE.CylinderGeometry(0.6, 0.61, 0.08, 10), graniteDark, {
    x: tx,
    y: 3.22,
    z: tz,
    seed: 1901,
  });

  // --- STAGE 11 (10): Four Cardinal Top Watch-Windows ---
  const watchGlows: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const wx = tx + Math.sin(a) * 0.52;
    const wz = tz + Math.cos(a) * 0.52;
    addArchFacade(stageGroups[10], {
      x: wx,
      y: 3.56,
      z: wz,
      rotY: a,
      width: 0.34,
      height: 0.44,
      depth: 0.12,
      archWidth: 0.18,
      archHeight: 0.34,
      style: 'round',
      color: graniteLight,
      archivoltColor: graniteDark,
      seed: 1910 + i,
    });
    const glow = addMesh(
      stageGroups[10],
      new THREE.BoxGeometry(0.16, 0.3, 0.06),
      emissiveGlow(0xffc364, 1.3),
      tx + Math.sin(a) * 0.51,
      3.72,
      tz + Math.cos(a) * 0.51,
      false,
      false,
    );
    glow.rotation.y = a;
    watchGlows.push(glow);
  }

  // --- STAGE 12 (11): Corbelled Granite Cornice Ring ---
  addShaded(stageGroups[11], new THREE.CylinderGeometry(0.61, 0.52, 0.16, 10), graniteDark, {
    x: tx,
    y: 4.24,
    z: tz,
    seed: 1922,
  });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    addBeveledBlock(
      stageGroups[11],
      0.1,
      0.14,
      0.16,
      graniteLight,
      tx + Math.sin(a) * 0.54,
      4.18,
      tz + Math.cos(a) * 0.54,
      { ry: a, bevel: 0.01, seed: 1925 + i },
    );
  }

  // --- STAGE 13 (12): Crisp Faceted Conical Granite Cap Roof ---
  const capGeo = loftProfile(
    [
      { y: 4.32, rx: 0.62, rz: 0.62 },
      { y: 4.72, rx: 0.42, rz: 0.42 },
      { y: 5.14, rx: 0.2, rz: 0.2 },
      { y: 5.48, rx: 0.03, rz: 0.03 },
    ],
    10,
    { angleOffset: Math.PI / 10 },
  );
  addShaded(stageGroups[12], capGeo, graniteDark, {
    x: tx,
    z: tz,
    jitter: 0.04,
    aoBottom: 0.12,
    seed: 1940,
  });
  // Overlapping concentric granite cap courses
  addShaded(stageGroups[12], new THREE.CylinderGeometry(0.45, 0.47, 0.055, 10), graniteLight, {
    x: tx,
    y: 4.7,
    z: tz,
    seed: 1941,
  });

  // --- STAGE 14 (13): Carved Apex Finial & Weathered Abbey Headstones ---
  addShaded(stageGroups[13], new THREE.OctahedronGeometry(0.095, 0), graniteLight, {
    x: tx,
    y: 5.56,
    z: tz,
    seed: 1946,
  });
  const graveCoords: [number, number, number][] = [
    [0.52, 0.44, 1.38],
    [0.86, 0.42, 1.56],
    [1.76, 0.36, -0.78],
  ];
  graveCoords.forEach(([gx, gy, gz], idx) => {
    addBeveledBlock(stageGroups[13], 0.18, 0.34, 0.07, graniteBase, gx, gy, gz, {
      bevel: 0.014,
      ry: -0.25 + idx * 0.32,
      rz: (idx - 1) * 0.08,
      seed: 1950 + idx,
    });
  });

  // --- STAGE 15 (14): Monolithic Celtic High Cross Pedestal & Carved Shaft ---
  const cx = -1.42;
  const cz = 1.05;
  addBeveledBlock(stageGroups[14], 0.52, 0.16, 0.52, graniteDark, cx, 0.34, cz, {
    bevel: 0.016,
    ry: 0.3,
    seed: 1958,
  });
  addBeveledBlock(stageGroups[14], 0.36, 0.14, 0.36, graniteBase, cx, 0.48, cz, {
    bevel: 0.014,
    ry: 0.3,
    seed: 1959,
  });
  // Tapered monolithic cross shaft & transverse arms
  const crossG = new THREE.Group();
  crossG.position.set(cx, 0.54, cz);
  crossG.rotation.y = 0.32;
  addBeveledBlock(crossG, 0.16, 1.08, 0.11, graniteLight, 0, 0.54, 0, {
    bevel: 0.014,
    seed: 1960,
  });
  addBeveledBlock(crossG, 0.62, 0.15, 0.11, graniteLight, 0, 0.82, 0, {
    bevel: 0.014,
    seed: 1961,
  });
  stageGroups[14].add(crossG);

  // --- STAGE 16 (15): Pierced Celtic Nimbus Ring & Carved Boss on High Cross ---
  const ringG = new THREE.Group();
  ringG.position.set(cx, 1.36, cz);
  ringG.rotation.y = 0.32;
  addShaded(ringG, new THREE.TorusGeometry(0.21, 0.038, 6, 16), graniteBase, {
    seed: 1966,
  });
  addShaded(ringG, new THREE.OctahedronGeometry(0.068, 0), lichenStone, {
    z: 0.055,
    seed: 1967,
  });
  // Gabled house-shaped cap atop the Celtic High Cross
  addShaded(ringG, new THREE.ConeGeometry(0.11, 0.16, 4), graniteDark, {
    y: 0.32,
    ry: Math.PI / 4,
    seed: 1968,
  });
  stageGroups[15].add(ringG);

  // --- EMBELLISHMENT [0]: Clover Tufts, Heather Bushes, Ancient Oak & Mossy Flagstones ---
  addSculptedBroadTree(embellishmentGroups[0], -1.68, 0.2, -1.36, 0x2f753e, 1.05, {
    highlightColor: 0x4b9952,
    trunkColor: 0x5c422e,
    leanZ: 0.18,
    seed: 1975,
  });

  // Wild emerald clover tufts & purple Irish heather bushes
  const bushCoords: [number, number, number, boolean][] = [
    [-2.08, 0.24, 0.35, true],
    [-1.12, 0.26, 1.92, true],
    [1.92, 0.24, 1.36, true],
    [2.12, 0.22, -0.54, false],
    [-0.58, 0.26, -2.02, false],
    [0.82, 0.24, -1.78, true],
  ];
  bushCoords.forEach(([bx, by, bz, isHeather], idx) => {
    const bushGeo = displaceWatertight(new THREE.IcosahedronGeometry(0.24, 0), {
      ampX: 0.06,
      ampY: 0.04,
      ampZ: 0.06,
      seed: 1982 + idx,
    });
    const bm = addShaded(
      embellishmentGroups[0],
      bushGeo,
      isHeather ? (idx % 2 === 0 ? heatherPurple : heatherLight) : cloverBright,
      { x: bx, y: by, z: bz, seed: 1990 + idx },
    );
    bm.scale.set(1.2, 0.65, 1.15);
  });

  // Mossy abbey flagstones leading through the cashel gateway toward tower & oratory
  const flagCoords: [number, number, number][] = [
    [0, 0.18, 2.28],
    [-0.08, 0.22, 1.86],
    [-0.18, 0.28, 1.44],
    [0.42, 0.26, 1.12],
    [-0.78, 0.26, 1.32],
  ];
  flagCoords.forEach(([fx, fy, fz], idx) => {
    addBeveledBlock(
      embellishmentGroups[0],
      0.34,
      0.045,
      0.26,
      idx % 2 === 0 ? lichenStone : graniteBase,
      fx,
      fy,
      fz,
      { bevel: 0.008, ry: idx * 0.45, seed: 2002 + idx },
    );
  });

  // --- EMBELLISHMENT [1]: Watch-Window Torchlight Halos & Misty Dawn Sunbeam ---
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    addMesh(
      embellishmentGroups[1],
      new THREE.OctahedronGeometry(0.2, 0),
      new THREE.MeshBasicMaterial({
        color: 0xffc66e,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      tx + Math.sin(a) * 0.58,
      3.72,
      tz + Math.cos(a) * 0.58,
      false,
      false,
    );
  }
  const dawnBeam = createVolumetricBeam({
    topRadius: 0.45,
    bottomRadius: 1.65,
    height: 4.5,
    radialSegs: 12,
    color: 0xffe4ad,
    opacity: 0.18,
  });
  const dawnBeamMesh = addMesh(
    embellishmentGroups[1],
    dawnBeam.geometry,
    dawnBeam.material,
    -0.45,
    2.65,
    0.35,
    false,
    false,
  );
  dawnBeamMesh.rotation.z = -0.24;
  dawnBeamMesh.rotation.x = 0.12;

  // --- EMBELLISHMENT [2]: Drifting Irish Mist Ribbons & Emerald Pollen Motes ---
  const mistRibbonGroup = new THREE.Group();
  mistRibbonGroup.position.set(0, 0.88, 0);
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0xeaf6ee,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const seg = addMesh(
      mistRibbonGroup,
      new THREE.TorusGeometry(2.25 + (i % 2) * 0.35, 0.11, 5, 14, Math.PI * 0.45),
      mistMat,
      0,
      (i % 2) * 0.35,
      0,
      false,
      false,
    );
    seg.rotation.x = Math.PI / 2;
    seg.rotation.z = a;
  }
  embellishmentGroups[2].add(mistRibbonGroup);

  const pollen = addDriftingParticles(embellishmentGroups[2], {
    count: 16,
    kind: 'pollen',
    colors: [0xd9f58c, 0xffe885, 0x9de6a8],
    spread: 3.0,
    minY: 0.55,
    maxY: 4.4,
    size: 0.048,
    seed: 2020,
  });

  // --- EMBELLISHMENT [3]: Circling Highland Birds & Sunlit Coastal Clouds ---
  const highlandBirds = addCirclingBirds(embellishmentGroups[3], {
    x: tx,
    y: 5.05,
    z: tz,
    count: 5,
    orbitRadius: 2.3,
    color: 0xf4f2ec,
    wingSpan: 0.3,
    seed: 2030,
  });
  const coastalCloudA = addSculptedCloud(
    embellishmentGroups[3],
    -2.05,
    5.25,
    -1.45,
    0.72,
    0xfaf8f2,
    2035,
  );
  const coastalCloudB = addSculptedCloud(
    embellishmentGroups[3],
    1.85,
    4.65,
    -1.65,
    0.58,
    0xf5f4ee,
    2039,
  );

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      const motionMul = embellishmentTier >= 2 ? 1 : 0.35;

      // Subtle amber torchlight flicker in cardinal watch-windows
      watchGlows.forEach((wg, idx) => {
        const mat = wg.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = 1.15 + Math.sin(elapsed * 3.8 + idx * 1.7) * 0.22;
      });
      (dawnBeamMesh.material as THREE.MeshBasicMaterial).opacity =
        0.16 + Math.sin(elapsed * 1.2) * 0.04;

      // Drifting Irish mist ribbons & emerald pollen motes
      mistRibbonGroup.rotation.y = elapsed * 0.16 * motionMul;
      mistRibbonGroup.position.y = 0.88 + Math.sin(elapsed * 0.7) * 0.08;
      pollen.particles.forEach((p) => {
        p.mesh.position.x = p.baseX + Math.sin(elapsed * 0.75 * p.speed + p.phase) * 0.26;
        p.mesh.position.z = p.baseZ + Math.cos(elapsed * 0.65 * p.speed + p.phase) * 0.26;
        p.mesh.position.y = p.baseY + Math.sin(elapsed * 1.2 + p.phase) * 0.22;
        p.mesh.rotation.y = elapsed * p.spinSpeed;
      });

      // Circling highland birds with wing flap + coastal clouds
      highlandBirds.rotation.y = elapsed * 0.34;
      highlandBirds.children.forEach((bird) => {
        const d = bird.userData as {
          leftWing?: THREE.Group;
          rightWing?: THREE.Group;
          phase?: number;
          baseY?: number;
        };
        const flap = Math.sin(elapsed * 5.8 + (d.phase ?? 0)) * 0.42;
        if (d.leftWing) d.leftWing.rotation.z = -0.22 - flap;
        if (d.rightWing) d.rightWing.rotation.z = 0.22 + flap;
        bird.position.y = (d.baseY ?? 0) + Math.sin(elapsed * 1.6 + (d.phase ?? 0)) * 0.12;
      });
      coastalCloudA.position.x = -2.05 + Math.sin(elapsed * 0.24) * 0.24;
      coastalCloudB.position.x = 1.85 + Math.cos(elapsed * 0.2) * 0.2;

      const lit = structuralStage >= 8 || embellishmentTier >= 2;
      const baseIntensity = embellishmentTier >= 2 ? 1.32 : 0.88;
      hearthLight.intensity = lit ? baseIntensity + Math.sin(elapsed * 2.4) * 0.09 : 0;
    },
  };
}
