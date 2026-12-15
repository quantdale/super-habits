import * as THREE from 'three';
import {
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addBridgeArch,
  addCirclingBirds,
  addDriftingParticles,
  addGabledRoof,
  addMesh,
  addSculptedCloud,
  addSculptedPine,
  addShaded,
  addSpokedWheel,
  addWillowTree,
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
 * Day 14 — TIMBER BROOK WATERMILL (Alpine Half-Timbered Overshot Watermill & Sluice)
 * Mossy forest bank & tumbling aqua brook channel island, heavy river-cobble ground floor,
 * arched stone footbridge, raised timber-trestle overhead water sluice trough, giant spoked
 * circular timber overshot waterwheel mounted on the flank, cantilevered cream-stucco
 * half-timbered upper story with diagonal oak beams & shutters, overhanging steep moss-shingle
 * roof & cozy stone gable chimney.
 */
export function buildDay14Watermill(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xe6f2ec,
      goldenBg: 0xf6e6cc,
      twilightBg: 0x1a2634,
      darkBg: 0x111924,
      sunColor: 0xfff5db,
      hemiSky: 0xeaf7f0,
      hemiGround: 0x456b4d,
    },
    { color: 0xffbf5e, intensity: 0, distance: 7.4, decay: 1.5, x: -0.3, y: 1.55, z: 1.25 },
  );
  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  const cobble = 0x938c80;
  const cobbleDark = 0x6f695e;
  const creamStucco = 0xf4ecdc;
  const oak = 0x6e472d;
  const oakDark = 0x4a2f1d;
  const mossShingle = 0x4d6c53;
  const shutterGreen = 0x3b6e52;
  const brookAqua = 0x3ca7b8;
  const foamWhite = 0xe8f9fc;
  const iron = 0x3a404a;
  const brass = 0xd69d3a;

  // --- ISLAND: Mossy alpine forest bank & brook island ---
  buildSculptedIsland(islandGroup, {
    topColor: 0x568d53,
    rimColor: 0x487247,
    rockColor: 0x70675c,
    deepRockColor: 0x554e45,
    radius: 3.45,
    depth: 1.72,
    sides: 11,
    cragginess: 0.22,
    seed: 1401,
  });

  // --- BLUEPRINT WIREFRAME ---
  const bpCol = 0x369472;
  addBlueprintBox(blueprintGroup, 1.72, 0.96, 1.56, -0.45, 0.72, -0.15, bpCol);
  addBlueprintBox(blueprintGroup, 1.98, 1.04, 1.78, -0.45, 1.76, -0.15, bpCol);
  addBlueprintCone(blueprintGroup, 1.38, 1.15, 4, -0.45, 2.86, -0.15, bpCol, Math.PI / 4);
  addBlueprintCylinder(blueprintGroup, 0.92, 0.92, 0.24, 12, 0.72, 1.12, -0.1, bpCol);
  addBlueprintBox(blueprintGroup, 0.36, 0.22, 2.1, 0.72, 2.14, -1.25, bpCol);

  // --- STAGE 1 (index 0): Mossy upper bank terrace & tumbling aqua brook channel ---
  // Elevated mossy terrace under the mill & rear rocky headwaters shelf
  addBeveledBlock(stageGroups[0], 2.55, 0.24, 2.65, 0x5f9658, -0.95, 0.2, -0.35, {
    bevel: 0.04,
    seed: 1410,
  });
  addBeveledBlock(stageGroups[0], 1.35, 0.65, 1.15, cobbleDark, 0.65, 0.42, -2.05, {
    bevel: 0.05,
    seed: 1411,
  });
  // Sunken tumbling aqua brook running front-to-back along the +X flank
  const brookSegments = [
    { x: 0.84, y: 0.145, z: -1.35, w: 0.78, d: 1.45, ry: 0.08 },
    { x: 0.96, y: 0.142, z: 0.05, w: 0.92, d: 1.55, ry: -0.06 },
    { x: 1.18, y: 0.14, z: 1.45, w: 1.04, d: 1.45, ry: -0.22 },
  ];
  brookSegments.forEach((seg, i) => {
    const waterGeo = new THREE.BoxGeometry(seg.w, 0.05, seg.d, 4, 1, 5);
    displaceWatertight(waterGeo, {
      ampY: 0.012,
      seed: 1414 + i,
      mask: (_vx, vy) => (vy > 0 ? 1 : 0),
    });
    addShaded(stageGroups[0], waterGeo, brookAqua, {
      x: seg.x,
      y: seg.y,
      z: seg.z,
      ry: seg.ry,
      roughness: 0.16,
      metalness: 0.2,
      jitter: 0.05,
      topLift: 0.1,
      castShadow: false,
      seed: 1418 + i,
    });
  });

  // --- STAGE 2 (index 1): Heavy river-cobble foundation pad & wheel-pit retaining wall ---
  addBeveledBlock(stageGroups[1], 1.88, 0.24, 1.72, cobbleDark, -0.45, 0.32, -0.15, {
    bevel: 0.025,
    seed: 1425,
  });
  addBeveledBlock(stageGroups[1], 0.22, 0.68, 1.62, cobble, 0.45, 0.48, -0.15, {
    bevel: 0.02,
    seed: 1426,
  });
  // Stepping cobbles leading from the mill door toward the arched footbridge
  for (const [cx, cz, ry] of [
    [-0.4, 0.95, 0.1],
    [0.05, 1.18, -0.2],
    [0.44, 1.32, 0.15],
  ] as const) {
    addBeveledBlock(stageGroups[1], 0.34, 0.065, 0.28, 0xb8b0a2, cx, 0.22, cz, {
      bevel: 0.014,
      ry,
      seed: 1428,
    });
  }

  // --- STAGE 3 (index 2): Arched stone footbridge spanning the aqua brook ---
  addBridgeArch(stageGroups[2], {
    x: 1.24,
    y: 0.14,
    z: 1.44,
    rotY: -0.22,
    span: 1.56,
    width: 0.62,
    archHeight: 0.34,
    style: 'stone',
    deckColor: 0xc2b8a6,
    railColor: cobble,
    accentColor: brass,
    steps: 8,
    seed: 1435,
  });

  // --- STAGE 4 (index 3): Heavy river-cobble ground floor walls & arched oak doorway ---
  addBeveledBlock(stageGroups[3], 1.72, 0.88, 1.56, cobble, -0.45, 0.82, -0.15, {
    bevel: 0.024,
    seed: 1445,
  });
  // Dressed stone corner quoins on all 4 corners of the ground floor
  for (const [qx, qz] of [
    [-1.29, -0.91],
    [0.39, -0.91],
    [-1.29, 0.61],
    [0.39, 0.61],
  ]) {
    for (let r = 0; r < 3; r++) {
      addBeveledBlock(stageGroups[3], 0.16, 0.2, 0.16, cobbleDark, qx, 0.5 + r * 0.29, qz, {
        bevel: 0.012,
        seed: 1448 + r,
      });
    }
  }
  // Heavy oak mill doorway with stone lintel & threshold on +Z face
  addBeveledBlock(stageGroups[3], 0.48, 0.64, 0.16, cobbleDark, -0.45, 0.66, 0.62, {
    bevel: 0.015,
    seed: 1455,
  });
  addBeveledBlock(stageGroups[3], 0.36, 0.56, 0.1, oak, -0.45, 0.62, 0.66, {
    bevel: 0.01,
    seed: 1456,
  });
  addBeveledBlock(stageGroups[3], 0.56, 0.08, 0.2, oakDark, -0.45, 1.0, 0.64, {
    bevel: 0.01,
    seed: 1457,
  });

  // --- STAGE 5 (index 4): Raised timber-trestle support bents for overhead water sluice ---
  for (const tz of [-1.72, -1.16, -0.62]) {
    for (const tx of [0.56, 0.96]) {
      addBeveledBlock(stageGroups[4], 0.085, 1.98, 0.085, oakDark, tx, 1.14, tz, {
        bevel: 0.008,
        rz: tx < 0.76 ? -0.06 : 0.06,
        seed: 1460,
      });
    }
    // Horizontal cross-cap & diagonal X-brace per trestle bent
    addBeveledBlock(stageGroups[4], 0.56, 0.08, 0.1, oak, 0.76, 2.08, tz, {
      bevel: 0.008,
      seed: 1464,
    });
    addBeveledBlock(stageGroups[4], 0.44, 0.055, 0.055, oak, 0.76, 1.38, tz, {
      bevel: 0.006,
      rz: 0.65,
      seed: 1465,
    });
  }

  // --- STAGE 6 (index 5): Overhead wooden water sluice trough feeding the wheel ---
  // Trough bottom plank, left/right side walls, iron tie-straps & flowing aqua water ribbon
  addBeveledBlock(stageGroups[5], 0.38, 0.06, 1.96, oak, 0.76, 2.13, -1.18, {
    bevel: 0.008,
    rx: 0.05,
    seed: 1470,
  });
  for (const sx of [0.59, 0.93]) {
    addBeveledBlock(stageGroups[5], 0.05, 0.18, 1.96, oakDark, sx, 2.22, -1.18, {
      bevel: 0.006,
      rx: 0.05,
      seed: 1471,
    });
  }
  for (const sz of [-1.82, -1.22, -0.62]) {
    addBeveledBlock(stageGroups[5], 0.42, 0.035, 0.045, iron, 0.76, 2.31, sz, {
      bevel: 0.004,
      roughness: 0.44,
      metalness: 0.54,
      seed: 1473,
    });
  }
  addShaded(stageGroups[5], new THREE.BoxGeometry(0.28, 0.055, 1.94), brookAqua, {
    x: 0.76,
    y: 2.21,
    z: -1.18,
    rx: 0.05,
    roughness: 0.15,
    metalness: 0.22,
    castShadow: false,
    seed: 1476,
  });

  // --- STAGE 7 (index 6): Iron-and-oak mill drive axle & splash-guard bearing ---
  const axleGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.62, 8);
  axleGeo.rotateZ(Math.PI / 2);
  addShaded(stageGroups[6], axleGeo, oakDark, { x: 0.6, y: 1.06, z: -0.1, seed: 1480 });
  addBeveledBlock(stageGroups[6], 0.14, 0.96, 0.24, cobbleDark, 0.98, 0.64, -0.1, {
    bevel: 0.015,
    seed: 1481,
  });
  addBeveledBlock(stageGroups[6], 0.18, 0.14, 0.26, iron, 0.98, 1.12, -0.1, {
    bevel: 0.01,
    roughness: 0.44,
    metalness: 0.54,
    seed: 1482,
  });

  // --- STAGE 8 (index 7): Giant spoked circular timber overshot waterwheel on +X flank ---
  const wheelMount = new THREE.Group();
  wheelMount.position.set(0.76, 1.06, -0.1);
  wheelMount.rotation.y = Math.PI / 2;
  const waterwheel = addSpokedWheel(wheelMount, {
    radius: 0.92,
    spokes: 10,
    style: 'waterwheel',
    woodColor: oak,
    rimColor: oakDark,
    hubColor: iron,
    seed: 1485,
  });
  stageGroups[7].add(wheelMount);

  // --- STAGE 9 (index 8): Cantilevered oak floor joists & corbel beams ---
  addBeveledBlock(stageGroups[8], 1.94, 0.14, 1.74, oakDark, -0.45, 1.28, -0.15, {
    bevel: 0.015,
    seed: 1495,
  });
  for (let i = -2; i <= 2; i++) {
    addBeveledBlock(stageGroups[8], 0.08, 0.1, 1.92, oak, -0.45 + i * 0.42, 1.2, -0.15, {
      bevel: 0.008,
      seed: 1496 + i,
    });
  }

  // --- STAGE 10 (index 9): Cantilevered cream-stucco upper story walls ---
  addBeveledBlock(stageGroups[9], 1.94, 1.02, 1.74, creamStucco, -0.45, 1.84, -0.15, {
    bevel: 0.02,
    seed: 1505,
  });

  // --- STAGE 11 (index 10): Authentic Alpine half-timbered dark oak framing & diagonal braces ---
  // Corner posts & upper plate beam
  for (const [tx, tz] of [
    [-1.4, -1.0],
    [0.5, -1.0],
    [-1.4, 0.7],
    [0.5, 0.7],
  ]) {
    addBeveledBlock(stageGroups[10], 0.095, 1.06, 0.095, oakDark, tx, 1.84, tz, {
      bevel: 0.008,
      seed: 1510,
    });
  }
  // Horizontal mid-rail & wall plate bands
  for (const fy of [1.4, 1.82, 2.32]) {
    addBeveledBlock(stageGroups[10], 1.98, 0.065, 1.78, oakDark, -0.45, fy, -0.15, {
      bevel: 0.006,
      seed: 1514,
    });
  }
  // Diagonal oak braces across front (+Z) and rear (-Z) facades
  for (const fz of [0.715, -1.015]) {
    for (const [bx, rz] of [
      [-1.12, 0.56],
      [0.22, -0.56],
      [-0.78, -0.52],
      [-0.12, 0.52],
    ] as const) {
      addBeveledBlock(stageGroups[10], 0.055, 0.48, 0.045, oak, bx, 1.61, fz, {
        bevel: 0.005,
        rz,
        seed: 1520,
      });
    }
  }
  // Vertical timber studs along left (-X) and right (+X) sides
  for (const fx of [-1.415, 0.515]) {
    for (const bz of [-0.55, -0.15, 0.25]) {
      addBeveledBlock(stageGroups[10], 0.048, 1.02, 0.06, oakDark, fx, 1.84, bz, {
        bevel: 0.005,
        seed: 1525,
      });
    }
  }

  // --- STAGE 12 (index 11): Mullioned alpine windows, forest-green shutters & flowerboxes ---
  addWindow(stageGroups[11], { x: -0.45, y: 1.98, z: 0.73, w: 0.34, h: 0.32, frameColor: oakDark });
  addWindow(stageGroups[11], { x: -1.06, y: 1.98, z: 0.73, w: 0.24, h: 0.28, frameColor: oakDark });
  addWindow(stageGroups[11], {
    x: -1.43,
    y: 1.96,
    z: 0.16,
    w: 0.26,
    h: 0.28,
    rotY: -Math.PI / 2,
    frameColor: oakDark,
  });
  for (const sx of [-0.69, -0.21]) {
    addBeveledBlock(stageGroups[11], 0.085, 0.33, 0.036, shutterGreen, sx, 1.98, 0.735, {
      bevel: 0.006,
      seed: 1532,
    });
  }
  // Window flowerbox with tiny crimson alpine geraniums
  addBeveledBlock(stageGroups[11], 0.4, 0.08, 0.12, oak, -0.45, 1.77, 0.78, {
    bevel: 0.008,
    seed: 1534,
  });
  for (let b = -1; b <= 1; b++) {
    addShaded(
      stageGroups[11],
      new THREE.OctahedronGeometry(0.048, 0),
      b === 0 ? 0xf5cc49 : 0xde483b,
      {
        x: -0.45 + b * 0.1,
        y: 1.84,
        z: 0.79,
        seed: 1536 + b,
      },
    );
  }

  // --- STAGE 13 (index 12): Cozy battered river-stone gable chimney on -X flank ---
  const chimGeo = loftProfile(
    [
      { y: 0.26, rx: 0.32, rz: 0.34 },
      { y: 1.4, rx: 0.26, rz: 0.28 },
      { y: 2.75, rx: 0.19, rz: 0.2 },
      { y: 3.45, rx: 0.17, rz: 0.18 },
    ],
    4,
    { angleOffset: Math.PI / 4 },
  );
  addShaded(stageGroups[12], chimGeo, cobble, { x: -1.5, z: -0.34, jitter: 0.05, seed: 1540 });
  addBeveledBlock(stageGroups[12], 0.34, 0.09, 0.36, cobbleDark, -1.5, 3.49, -0.34, {
    bevel: 0.012,
    seed: 1541,
  });

  // --- STAGE 14 (index 13): Overhanging steep moss-shingle gabled roof ---
  addGabledRoof(stageGroups[13], {
    x: -0.45,
    y: 2.34,
    z: -0.15,
    width: 2.02,
    depth: 1.94,
    height: 1.18,
    roofColor: mossShingle,
    bargeColor: oakDark,
    wallFillColor: creamStucco,
    rotY: 0,
    seed: 1545,
  });

  // --- STAGE 15 (index 14): Gable hoist dormer, timber porch canopy & mossy ridge ---
  addBeveledBlock(stageGroups[14], 0.62, 0.38, 0.44, creamStucco, -0.45, 2.72, 0.84, {
    bevel: 0.015,
    seed: 1550,
  });
  addGabledRoof(stageGroups[14], {
    x: -0.45,
    y: 2.88,
    z: 0.86,
    width: 0.68,
    depth: 0.56,
    height: 0.34,
    roofColor: mossShingle,
    bargeColor: oakDark,
    wallFillColor: creamStucco,
    seed: 1551,
  });
  // Timber entrance porch canopy over ground-floor mill door
  addBeveledBlock(stageGroups[14], 0.72, 0.075, 0.38, mossShingle, -0.45, 1.08, 0.8, {
    bevel: 0.01,
    rx: 0.25,
    seed: 1553,
  });

  // --- STAGE 16 (index 15): Roof finial, sluice gate lever & flour barrels at door ---
  addShaded(stageGroups[15], new THREE.CylinderGeometry(0.02, 0.036, 0.34, 6), iron, {
    x: -0.45,
    y: 3.72,
    z: 0.76,
    roughness: 0.4,
    metalness: 0.54,
    seed: 1560,
  });
  addShaded(stageGroups[15], new THREE.OctahedronGeometry(0.055, 0), brass, {
    x: -0.45,
    y: 3.9,
    z: 0.76,
    roughness: 0.34,
    metalness: 0.58,
    seed: 1561,
  });
  // Coopered wooden grain barrels resting beside the mill door
  const barrelGeo = loftProfile(
    [
      { y: 0, rx: 0.12, rz: 0.12 },
      { y: 0.15, rx: 0.15, rz: 0.15 },
      { y: 0.3, rx: 0.12, rz: 0.12 },
    ],
    8,
  );
  addShaded(stageGroups[15], barrelGeo, 0x8a5d3b, { x: -0.96, y: 0.32, z: 0.74, seed: 1564 });
  addShaded(stageGroups[15], barrelGeo.clone(), 0x7c5132, {
    x: -1.16,
    y: 0.32,
    z: 0.56,
    seed: 1565,
  });

  // --- EMBELLISHMENT [0]: Weeping willow, ferns, boulders, stacked firewood & red wildflowers ---
  addWillowTree(embellishmentGroups[0], 2.02, 0.12, -0.68, {
    scale: 1.02,
    rotY: -0.8,
    seed: 1570,
  });
  addSculptedPine(embellishmentGroups[0], -2.18, 0.12, -1.42, 1.05, 0x29724e, 1580);
  addSculptedPine(embellishmentGroups[0], -1.62, 0.12, -2.08, 0.86, 0x328258, 1585);

  // Stacked firewood rack against the stone wall
  for (let row = 0; row < 2; row++) {
    for (let j = 0; j < 3 - row; j++) {
      addShaded(embellishmentGroups[0], new THREE.CylinderGeometry(0.058, 0.058, 0.42, 6), oak, {
        x: -1.65,
        y: 0.38 + row * 0.1,
        z: 0.24 + j * 0.12 + row * 0.06,
        rz: Math.PI / 2,
        seed: 1590 + row * 3 + j,
      });
    }
  }
  // Mossy riverside boulders & forest fern rosettes
  const fernSpots: [number, number][] = [
    [-1.78, 1.12],
    [-1.35, 1.56],
    [1.82, 0.52],
    [0.24, -1.86],
    [1.92, -1.68],
  ];
  fernSpots.forEach(([fx, fz], i) => {
    const fg = new THREE.Group();
    fg.position.set(fx, 0.16, fz);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + i * 0.5;
      addBeveledBlock(
        fg,
        0.08,
        0.025,
        0.28,
        0x3b8a4e,
        Math.cos(a) * 0.12,
        0.06,
        Math.sin(a) * 0.12,
        {
          bevel: 0.004,
          ry: -a + Math.PI / 2,
          rx: 0.36,
          seed: 1600 + i * 5 + k,
        },
      );
    }
    embellishmentGroups[0].add(fg);
  });
  // Bright red alpine wildflowers
  for (const [rx, rz] of [
    [-0.98, 1.52],
    [-0.78, 1.72],
    [0.44, 1.98],
    [1.86, 1.92],
    [-1.92, 0.72],
  ] as const) {
    addShaded(embellishmentGroups[0], new THREE.OctahedronGeometry(0.055, 0), 0xe34b3c, {
      x: rx,
      y: 0.18,
      z: rz,
      seed: 1630,
    });
  }

  // --- EMBELLISHMENT [1]: Warm hearth firelight glow + dappled woodland sunbeams ---
  const sunBeam = createVolumetricBeam({
    topRadius: 0.34,
    bottomRadius: 1.48,
    height: 3.9,
    radialSegs: 12,
    color: 0xffe8a3,
    opacity: 0.16,
  });
  const bm = addMesh(
    embellishmentGroups[1],
    sunBeam.geometry,
    sunBeam.material,
    0.45,
    2.55,
    0.25,
    false,
    false,
  );
  bm.rotation.z = 0.26;
  // Warm firelight hearth window & mill door lantern glow
  addMesh(
    embellishmentGroups[1],
    new THREE.BoxGeometry(0.28, 0.42, 0.03),
    emissiveGlow(0xffb84d, 1.25),
    -0.45,
    0.62,
    0.72,
    false,
    false,
  );
  addMesh(
    embellishmentGroups[1],
    new THREE.OctahedronGeometry(0.07, 0),
    emissiveGlow(0xffd275, 1.35),
    -0.12,
    0.92,
    0.84,
    false,
    false,
  );

  // --- EMBELLISHMENT [2]: Cascading blue-white waterwheel foam & curling chimney smoke ---
  const foamDrops: THREE.Mesh[] = [];
  const foamMat = matte(foamWhite, 0.5, 0.04);
  for (let i = 0; i < 6; i++) {
    const drop = addMesh(
      embellishmentGroups[2],
      new THREE.IcosahedronGeometry(0.085 + (i % 2) * 0.025, 0),
      foamMat,
      0.76,
      1.95 - i * 0.28,
      -0.15 + i * 0.16,
      false,
      false,
    );
    drop.userData = { idx: i };
    foamDrops.push(drop);
  }
  // Swirling tailrace splash ring at bottom of wheel
  const splashFoam = addShaded(
    embellishmentGroups[2],
    new THREE.CylinderGeometry(0.42, 0.48, 0.045, 8),
    foamWhite,
    {
      x: 0.82,
      y: 0.185,
      z: 0.18,
      roughness: 0.4,
      castShadow: false,
      seed: 1640,
    },
  );
  // Curling chimney smoke puffs
  const smokePuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const pGeo = displaceWatertight(new THREE.IcosahedronGeometry(0.11 + i * 0.028, 0), {
      ampX: 0.024,
      ampY: 0.02,
      ampZ: 0.024,
      seed: 1645 + i,
    });
    const p = addShaded(embellishmentGroups[2], pGeo, 0xf2eee6, {
      x: -1.5,
      y: 3.6 + i * 0.36,
      z: -0.34,
      roughness: 0.96,
      metalness: 0,
      castShadow: false,
      receiveShadow: false,
      seed: 1650 + i,
    });
    smokePuffs.push(p);
  }

  // --- EMBELLISHMENT [3]: Drifting forest pollen motes, woodland clouds & darting birds ---
  const pollen = addDriftingParticles(embellishmentGroups[3], {
    count: 16,
    kind: 'pollen',
    colors: [0xffe875, 0xc9f28a, 0xfff5b8],
    spread: 3.1,
    minY: 0.65,
    maxY: 4.35,
    seed: 1660,
  });
  addSculptedCloud(embellishmentGroups[3], -2.55, 4.45, -1.45, 0.78, 0xf7faf5, 1665);
  addSculptedCloud(embellishmentGroups[3], 2.48, 4.78, -1.55, 0.64, 0xfafcf8, 1670);
  const birds = addCirclingBirds(embellishmentGroups[3], {
    y: 4.3,
    count: 5,
    orbitRadius: 2.65,
    color: 0xf4eee6,
    wingSpan: 0.27,
    seed: 1675,
  });

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      // Continuously turning overshot waterwheel (water spills over top toward +Z -> spins negative Z in mount)
      const wheelSpeed = embellishmentTier >= 3 ? 1.25 : structuralStage >= 8 ? 0.78 : 0;
      waterwheel.rotation.z = -elapsed * wheelSpeed;

      foamDrops.forEach((drop, i) => {
        const cycle = (elapsed * 0.95 + i / foamDrops.length) % 1;
        // Arc cascading from sluice mouth (z=-0.22, y=2.12) over the front rim down to the brook
        const angle = -Math.PI * 0.45 + cycle * Math.PI * 0.95;
        drop.position.set(
          0.76 + Math.sin(cycle * 9 + i) * 0.08,
          1.06 + Math.sin(Math.PI * 0.5 - angle) * 0.98,
          -0.1 + Math.cos(Math.PI * 0.5 - angle) * 0.98,
        );
        const sc = 0.6 + Math.sin(cycle * Math.PI) * 0.55;
        drop.scale.setScalar(sc);
      });
      splashFoam.scale.setScalar(0.94 + Math.sin(elapsed * 4.2) * 0.08);

      smokePuffs.forEach((p, i) => {
        const cycle = (elapsed * 0.4 + i * 0.25) % 1;
        p.position.y = 3.58 + cycle * 1.45;
        p.position.x = -1.5 + Math.sin(cycle * 5 + i) * 0.16;
        const sc = 0.46 + cycle * 0.82;
        p.scale.setScalar(sc * (1 - cycle * 0.36));
      });

      pollen.particles.forEach((pt) => {
        pt.mesh.position.y = pt.baseY + Math.sin(elapsed * pt.speed + pt.phase) * 0.2;
        pt.mesh.position.x = pt.baseX + Math.cos(elapsed * pt.speed * 0.7 + pt.phase) * 0.14;
        pt.mesh.rotation.y = elapsed * pt.spinSpeed;
      });

      birds.rotation.y = elapsed * 0.42;
      birds.children.forEach((b) => {
        const d = b.userData as {
          leftWing: THREE.Group;
          rightWing: THREE.Group;
          phase: number;
          baseY: number;
        };
        const flap = Math.sin(elapsed * 6.0 + d.phase) * 0.38;
        d.leftWing.rotation.z = -0.18 - flap;
        d.rightWing.rotation.z = 0.18 + flap;
        b.position.y = d.baseY + Math.sin(elapsed * 2.1 + d.phase) * 0.1;
      });

      const lit = structuralStage >= 8 || embellishmentTier >= 2;
      const target = embellishmentTier >= 2 ? 1.32 : 0.88;
      hearthLight.intensity = lit ? target + Math.sin(elapsed * 2.3) * 0.1 : 0;
    },
  };
}
