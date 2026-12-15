import * as THREE from 'three';
import {
  addArchFacade,
  addArchRow,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addCarvedStairs,
  addCirclingBirds,
  addDriftingParticles,
  addGabledRoof,
  addMesh,
  addSculptedBroadTree,
  addSculptedCloud,
  addShaded,
  addSteppedGable,
  addWindow,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { createCurveTube, displaceWatertight, loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * FESTIVAL 3 — ST. PATRICK'S DAY: Tara Emerald Harp-Cloister
 *
 * Distinct from any round pencil tower: lush emerald shamrock hillside island, carved
 * mossy-fieldstone Celtic Gothic trefoil-arch abbey gateway & cloister quadrangle,
 * ornate gable pierced by a sculpted golden Celtic harp rose-window tracery, stepped
 * stone bell-cote, and an adjacent monolithic carved Celtic high-cross garden plinth.
 */
export function buildFestStPatricksDay(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xe3f5eb,
      goldenBg: 0xffefc9,
      twilightBg: 0x3b5861,
      darkBg: 0x162426,
      sunColor: 0xffe8a6,
      hemiSky: 0xdff7ec,
      hemiGround: 0x4b7d5e,
    },
    { color: 0xffcf6e, intensity: 0, distance: 8.2, decay: 1.55, x: -0.2, y: 2.1, z: 0.72 },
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

  // Signature palette: mossy fieldstone, emerald clover, Celtic gold, slate blue-grey
  const mossyStone = 0x7d8b7e;
  const lightAshlar = 0x9aa698;
  const darkStone = 0x5c695e;
  const emeraldClover = 0x2d9b5e;
  const brightClover = 0x3cb872;
  const celticGold = 0xd9a441;
  const slateRoof = 0x4b5d67;
  const deepSlate = 0x35444d;

  const goldMat = matte(celticGold, 0.34, 0.62);

  // --- ISLAND: Lush Emerald Shamrock Hillside Island ---
  buildSculptedIsland(islandGroup, {
    topColor: 0x39a466,
    rimColor: 0x627366,
    rockColor: 0x4d5d66,
    deepRockColor: 0x34424a,
    radius: 3.18,
    depth: 1.78,
    sides: 11,
    cragginess: 0.22,
    seed: 301,
  });

  // --- BLUEPRINT WIREFRAME: Cloister Quadrangle, Abbey Gable Nave, Bell-Cote & High Cross ---
  addBlueprintBox(blueprintGroup, 2.38, 1.38, 2.24, -0.22, 1.08, -0.22, 0x2d9b5e);
  addBlueprintBox(blueprintGroup, 1.78, 2.32, 0.92, -0.22, 1.62, 0.68, 0xd9a441);
  addBlueprintCone(blueprintGroup, 1.12, 0.96, 4, -0.22, 3.28, 0.68, 0xd9a441, Math.PI / 4);
  addBlueprintBox(blueprintGroup, 0.56, 0.72, 0.36, -0.22, 4.18, 0.94, 0xd9a441);
  addBlueprintBox(blueprintGroup, 0.42, 1.56, 0.26, 1.72, 1.18, 0.85, 0x2d9b5e);

  const cx = -0.22; // Shift cloister slightly left to balance the monolithic high cross on the right
  const cz = -0.18;
  const floorY = 0.42;

  // --- STAGE 1 (idx 0): Mossy Fieldstone Cloister Terrace & Emerald Clover Garth ---
  addBeveledBlock(stageGroups[0], 2.74, 0.28, 2.58, darkStone, cx, 0.24, cz, {
    bevel: 0.032,
    seed: 310,
  });
  addBeveledBlock(stageGroups[0], 2.46, 0.1, 2.3, mossyStone, cx, 0.41, cz, {
    bevel: 0.018,
    seed: 311,
  });
  // Sunken lush emerald clover garth lawn inside the cloister quadrangle
  addBeveledBlock(stageGroups[0], 1.28, 0.05, 1.16, emeraldClover, cx, 0.46, cz - 0.16, {
    bevel: 0.012,
    seed: 312,
  });

  // --- STAGE 2 (idx 1): Ashlar Cloister Walks & Octagonal Celtic Knotwork Wellhead ---
  // Stone curbing framing the emerald garth
  for (const [wx, wz, ww, wd] of [
    [cx, cz - 0.76, 1.38, 0.12],
    [cx, cz + 0.44, 1.38, 0.12],
    [cx - 0.66, cz - 0.16, 0.12, 1.24],
    [cx + 0.66, cz - 0.16, 0.12, 1.24],
  ]) {
    addBeveledBlock(stageGroups[1], ww, 0.11, wd, lightAshlar, wx, 0.49, wz, {
      bevel: 0.012,
      seed: 315,
    });
  }
  // Central Celtic abbey stone wellhead with gilded ring accent
  addShaded(stageGroups[1], new THREE.CylinderGeometry(0.24, 0.28, 0.26, 8), lightAshlar, {
    x: cx,
    y: 0.58,
    z: cz - 0.16,
    seed: 318,
  });
  const wellRing = addMesh(
    stageGroups[1],
    new THREE.TorusGeometry(0.24, 0.022, 5, 12),
    goldMat,
    cx,
    0.71,
    cz - 0.16,
  );
  wellRing.rotation.x = Math.PI / 2;

  // --- STAGE 3 (idx 2): Carved Abbey Entrance Steps & Threshold Flagstones ---
  addCarvedStairs(stageGroups[2], {
    steps: 4,
    width: 1.14,
    totalHeight: 0.36,
    totalDepth: 0.58,
    color: lightAshlar,
    cheekColor: darkStone,
    x: cx,
    y: 0.1,
    z: cz + 1.48,
    hasCheeks: true,
    seed: 322,
  });
  // Weathered abbey threshold slab
  addBeveledBlock(stageGroups[2], 1.24, 0.07, 0.32, mossyStone, cx, 0.45, cz + 1.1, {
    bevel: 0.012,
    seed: 325,
  });

  // --- STAGE 4 (idx 3): Adjacent Monolithic Carved High-Cross Garden Plinth ---
  const crossX = 1.72;
  const crossZ = 0.86;
  addBeveledBlock(stageGroups[3], 0.88, 0.18, 0.88, darkStone, crossX, 0.2, crossZ, {
    bevel: 0.022,
    seed: 330,
  });
  addBeveledBlock(stageGroups[3], 0.66, 0.18, 0.66, mossyStone, crossX, 0.36, crossZ, {
    bevel: 0.02,
    seed: 331,
  });
  addBeveledBlock(stageGroups[3], 0.48, 0.24, 0.48, lightAshlar, crossX, 0.54, crossZ, {
    bevel: 0.018,
    seed: 332,
  });

  // --- STAGE 5 (idx 4): Left & Right Pointed-Arch Celtic Cloister Arcades ---
  const cloisterH = 1.14;
  addArchRow(stageGroups[4], {
    x: cx - 1.12,
    y: floorY,
    z: cz - 0.18,
    rotY: -Math.PI / 2,
    count: 3,
    bayWidth: 0.62,
    height: cloisterH,
    depth: 0.2,
    archWidth: 0.42,
    archHeight: 0.9,
    style: 'pointed',
    color: mossyStone,
    trimColor: lightAshlar,
    pierColor: darkStone,
    seed: 340,
  });
  addArchRow(stageGroups[4], {
    x: cx + 1.12,
    y: floorY,
    z: cz - 0.18,
    rotY: Math.PI / 2,
    count: 3,
    bayWidth: 0.62,
    height: cloisterH,
    depth: 0.2,
    archWidth: 0.42,
    archHeight: 0.9,
    style: 'pointed',
    color: mossyStone,
    trimColor: lightAshlar,
    pierColor: darkStone,
    seed: 345,
  });

  // --- STAGE 6 (idx 5): Rear Pointed Cloister Gallery & Buttressed Corner Piers ---
  addArchRow(stageGroups[5], {
    x: cx,
    y: floorY,
    z: cz - 1.12,
    rotY: Math.PI,
    count: 3,
    bayWidth: 0.72,
    height: cloisterH,
    depth: 0.22,
    archWidth: 0.46,
    archHeight: 0.92,
    style: 'pointed',
    color: mossyStone,
    trimColor: lightAshlar,
    pierColor: darkStone,
    seed: 350,
  });
  // Solid buttressed corner stone piers anchoring the rear cloister corners
  for (const [bx, bz] of [
    [cx - 1.14, cz - 1.14],
    [cx + 1.14, cz - 1.14],
  ]) {
    addBeveledBlock(
      stageGroups[5],
      0.34,
      cloisterH + 0.16,
      0.34,
      darkStone,
      bx,
      floorY + (cloisterH + 0.16) * 0.5,
      bz,
      {
        bevel: 0.02,
        seed: 355,
      },
    );
    addShaded(stageGroups[5], new THREE.ConeGeometry(0.2, 0.24, 4), slateRoof, {
      x: bx,
      y: floorY + cloisterH + 0.28,
      z: bz,
      ry: Math.PI / 4,
      seed: 356,
    });
  }

  // --- STAGE 7 (idx 6): Grand Front Trefoil-Arch Abbey Gateway & Flanking Buttresses ---
  const gateZ = cz + 0.92;
  const gateH = 1.48;
  addArchFacade(stageGroups[6], {
    x: cx,
    y: floorY,
    z: gateZ,
    width: 1.96,
    height: gateH,
    depth: 0.28,
    archWidth: 0.98,
    archHeight: 1.18,
    style: 'pointed',
    color: mossyStone,
    archivoltColor: lightAshlar,
    keystoneColor: celticGold,
    seed: 360,
  });
  // Carved trefoil cusp lobes nestled inside the pointed gateway arch head
  for (const sx of [-0.34, 0.34]) {
    addShaded(stageGroups[6], new THREE.DodecahedronGeometry(0.11, 0), lightAshlar, {
      x: cx + sx,
      y: floorY + 0.88,
      z: gateZ + 0.04,
      seed: 363,
    });
  }
  // Stepped Gothic abbey gateway corner buttresses
  for (const sx of [-0.98, 0.98]) {
    addBeveledBlock(
      stageGroups[6],
      0.26,
      gateH + 0.1,
      0.42,
      darkStone,
      cx + sx,
      floorY + gateH * 0.5,
      gateZ + 0.04,
      {
        bevel: 0.02,
        seed: 365,
      },
    );
    addBeveledBlock(
      stageGroups[6],
      0.32,
      0.72,
      0.52,
      darkStone,
      cx + sx,
      floorY + 0.36,
      gateZ + 0.08,
      {
        bevel: 0.02,
        seed: 366,
      },
    );
  }
  // Warm golden hearth light glow tucked inside the recessed abbey gateway portal
  addMesh(
    stageGroups[6],
    new THREE.BoxGeometry(0.92, 1.02, 0.06),
    emissiveGlow(0xffc966, 0.95),
    cx,
    floorY + 0.52,
    gateZ - 0.14,
    false,
    false,
  );

  // --- STAGE 8 (idx 7): Monolithic Carved Celtic High Cross with Pierced Nimbus Ring ---
  const crossGroup = new THREE.Group();
  crossGroup.position.set(crossX, 0.66, crossZ);
  crossGroup.rotation.y = -0.32;
  stageGroups[7].add(crossGroup);
  // Tapered carved high-cross shaft
  const shaftGeo = loftProfile(
    [
      { y: 0, rx: 0.14, rz: 0.1 },
      { y: 0.68, rx: 0.115, rz: 0.085 },
      { y: 1.24, rx: 0.095, rz: 0.075 },
    ],
    4,
    { angleOffset: Math.PI / 4 },
  );
  addShaded(crossGroup, shaftGeo, lightAshlar, { jitter: 0.04, seed: 370 });
  // Cross arms
  addBeveledBlock(crossGroup, 0.68, 0.16, 0.13, lightAshlar, 0, 0.88, 0, {
    bevel: 0.015,
    seed: 371,
  });
  // Iconic circular Celtic wheel nimbus ring
  addMesh(
    crossGroup,
    new THREE.TorusGeometry(0.22, 0.038, 6, 14),
    matte(mossyStone, 0.88, 0.04),
    0,
    0.88,
    0,
  );
  // Carved Celtic high-cross gabled cap & gilded center boss medallion
  addShaded(crossGroup, new THREE.ConeGeometry(0.12, 0.16, 4), mossyStone, {
    y: 1.3,
    ry: Math.PI / 4,
    seed: 372,
  });
  addShaded(crossGroup, new THREE.CylinderGeometry(0.065, 0.065, 0.16, 8), celticGold, {
    y: 0.88,
    rx: Math.PI / 2,
    roughness: 0.34,
    metalness: 0.62,
    seed: 373,
  });

  // --- STAGE 9 (idx 8): Cloister Cornice Stringcourse & Abbey Nave Chamber Depth ---
  const naveBaseY = floorY + gateH;
  // Side & rear walls of the front abbey gatehouse nave block
  addBeveledBlock(
    stageGroups[8],
    1.88,
    1.06,
    0.78,
    mossyStone,
    cx,
    naveBaseY + 0.52,
    gateZ - 0.36,
    {
      bevel: 0.022,
      seed: 376,
    },
  );
  // Molded ashlar stringcourse belt dividing ground gateway and harp rose-window story
  addBeveledBlock(
    stageGroups[8],
    2.16,
    0.11,
    1.04,
    lightAshlar,
    cx,
    naveBaseY + 0.04,
    gateZ - 0.32,
    {
      bevel: 0.016,
      seed: 377,
    },
  );

  // --- STAGE 10 (idx 9): Upper Abbey Gateway Facade & Flanking Glowing Lancet Windows ---
  for (const sx of [-0.66, 0.66]) {
    addWindow(stageGroups[9], {
      x: cx + sx,
      y: naveBaseY + 0.52,
      z: gateZ + 0.05,
      w: 0.22,
      h: 0.52,
      glowColor: 0xffd175,
      frameColor: darkStone,
      mullions: true,
    });
    // Pointed stone hood molding over each lancet
    addShaded(stageGroups[9], new THREE.ConeGeometry(0.16, 0.14, 3), lightAshlar, {
      x: cx + sx,
      y: naveBaseY + 0.84,
      z: gateZ + 0.06,
      seed: 381,
    });
  }
  // Carved circular stone rose-window surround frame in the center of the upper nave
  const roseY = naveBaseY + 0.62;
  const roseZ = gateZ + 0.06;
  addMesh(
    stageGroups[9],
    new THREE.TorusGeometry(0.42, 0.065, 6, 16),
    matte(lightAshlar, 0.86, 0.04),
    cx,
    roseY,
    roseZ,
  );
  // Glowing emerald-and-amber stained glass rose-window backplate
  addMesh(
    stageGroups[9],
    new THREE.CylinderGeometry(0.38, 0.38, 0.05, 14),
    emissiveGlow(0x47d484, 1.05),
    cx,
    roseY,
    roseZ - 0.02,
    false,
    false,
  ).rotation.x = Math.PI / 2;

  // --- STAGE 11 (idx 10): Sculpted Golden Celtic Harp Rose-Window Tracery ---
  const harpG = new THREE.Group();
  harpG.position.set(cx, roseY, roseZ + 0.035);
  stageGroups[10].add(harpG);

  // Inner gilded rose ring
  addMesh(harpG, new THREE.TorusGeometry(0.36, 0.022, 5, 16), goldMat, 0, 0, 0, false, false);

  // Sculpted curved Celtic harp forepillar (left curved bow)
  const forepillarPts = [
    new THREE.Vector3(-0.08, -0.26, 0),
    new THREE.Vector3(-0.24, -0.06, 0),
    new THREE.Vector3(-0.22, 0.14, 0),
    new THREE.Vector3(-0.08, 0.28, 0),
  ];
  addMesh(harpG, createCurveTube(forepillarPts, 0.026, 10, 6), goldMat, 0, 0, 0, false, false);

  // Sculpted S-curved harmonic neck (top arch of the Celtic harp)
  const neckPts = [
    new THREE.Vector3(-0.08, 0.28, 0),
    new THREE.Vector3(0.04, 0.22, 0),
    new THREE.Vector3(0.14, 0.15, 0),
    new THREE.Vector3(0.22, 0.19, 0),
  ];
  addMesh(harpG, createCurveTube(neckPts, 0.024, 10, 6), goldMat, 0, 0, 0, false, false);

  // Tapered angled harp soundbox (right side)
  const soundboxPts = [
    new THREE.Vector3(-0.08, -0.26, 0),
    new THREE.Vector3(0.08, -0.06, 0),
    new THREE.Vector3(0.22, 0.19, 0),
  ];
  addMesh(harpG, createCurveTube(soundboxPts, 0.032, 8, 6), goldMat, 0, 0, 0, false, false);

  // Six delicate vertical golden harp strings spanning the soundbox & harmonic neck
  for (let s = 0; s < 6; s++) {
    const t = (s + 1) / 7;
    const sx = -0.14 + t * 0.3;
    const topY = 0.24 - t * 0.07;
    const botY = -0.22 + t * 0.34;
    const strLen = Math.max(0.08, topY - botY);
    addMesh(
      harpG,
      new THREE.CylinderGeometry(0.007, 0.007, strLen, 4),
      emissiveGlow(0xffe082, 1.2),
      sx,
      (topY + botY) * 0.5,
      0.005,
      false,
      false,
    );
  }

  // --- STAGE 12 (idx 11): Ornate Gable Corner Pinnacles & Blind-Arcade Eaves Frieze ---
  const eaveY = naveBaseY + 1.06;
  addBeveledBlock(stageGroups[11], 2.12, 0.12, 0.96, lightAshlar, cx, eaveY + 0.05, gateZ - 0.36, {
    bevel: 0.016,
    seed: 390,
  });
  for (const sx of [-0.96, 0.96]) {
    addBeveledBlock(
      stageGroups[11],
      0.22,
      0.34,
      0.22,
      lightAshlar,
      cx + sx,
      eaveY + 0.24,
      gateZ - 0.04,
      {
        bevel: 0.014,
        seed: 392,
      },
    );
    addShaded(stageGroups[11], new THREE.ConeGeometry(0.13, 0.3, 4), slateRoof, {
      x: cx + sx,
      y: eaveY + 0.54,
      z: gateZ - 0.04,
      ry: Math.PI / 4,
      seed: 393,
    });
  }

  // --- STAGE 13 (idx 12): Slate Blue-Grey Cloister Gallery Lean-To Roofs ---
  const clRoofY = floorY + cloisterH + 0.08;
  // Left cloister lean-to roof sloping inward toward the emerald garth
  addBeveledBlock(
    stageGroups[12],
    0.62,
    0.085,
    1.98,
    slateRoof,
    cx - 0.94,
    clRoofY + 0.08,
    cz - 0.18,
    {
      bevel: 0.014,
      rz: -0.26,
      seed: 400,
    },
  );
  // Right cloister lean-to roof
  addBeveledBlock(
    stageGroups[12],
    0.62,
    0.085,
    1.98,
    slateRoof,
    cx + 0.94,
    clRoofY + 0.08,
    cz - 0.18,
    {
      bevel: 0.014,
      rz: 0.26,
      seed: 401,
    },
  );
  // Rear cloister lean-to roof
  addBeveledBlock(stageGroups[12], 2.38, 0.085, 0.62, slateRoof, cx, clRoofY + 0.08, cz - 0.94, {
    bevel: 0.014,
    rx: 0.26,
    seed: 402,
  });
  // Dark slate ridge trim along outer cloister perimeter
  addBeveledBlock(stageGroups[12], 2.48, 0.075, 0.1, deepSlate, cx, clRoofY + 0.17, cz - 1.18, {
    bevel: 0.01,
    seed: 403,
  });

  // --- STAGE 14 (idx 13): Steep Pitched Slate Abbey Gateway Gabled Roof ---
  addGabledRoof(stageGroups[13], {
    x: cx,
    y: eaveY + 0.08,
    z: gateZ - 0.36,
    width: 1.98,
    depth: 0.92,
    height: 0.96,
    roofColor: slateRoof,
    bargeColor: deepSlate,
    wallFillColor: mossyStone,
    seed: 410,
  });
  // Ornate front crow-stepped gable parapet screen framing the harp facade
  addSteppedGable(stageGroups[13], {
    x: cx,
    y: eaveY + 0.06,
    z: gateZ + 0.06,
    width: 1.94,
    height: 0.92,
    depth: 0.18,
    steps: 4,
    style: 'stepped',
    wallColor: mossyStone,
    trimColor: lightAshlar,
    seed: 415,
  });

  // --- STAGE 15 (idx 14): Stepped Stone Bell-Cote & Suspended Bronze Abbey Bell ---
  const coteY = eaveY + 0.96;
  // Pierced twin-pillar stone bell-cote turret perched atop the front stepped gable
  addBeveledBlock(stageGroups[14], 0.62, 0.12, 0.3, lightAshlar, cx, coteY + 0.06, gateZ + 0.04, {
    bevel: 0.014,
    seed: 420,
  });
  for (const sx of [-0.21, 0.21]) {
    addBeveledBlock(
      stageGroups[14],
      0.12,
      0.56,
      0.22,
      mossyStone,
      cx + sx,
      coteY + 0.38,
      gateZ + 0.04,
      {
        bevel: 0.012,
        seed: 421,
      },
    );
  }
  addBeveledBlock(stageGroups[14], 0.66, 0.11, 0.28, lightAshlar, cx, coteY + 0.68, gateZ + 0.04, {
    bevel: 0.014,
    seed: 422,
  });
  addShaded(stageGroups[14], new THREE.ConeGeometry(0.32, 0.36, 4), slateRoof, {
    x: cx,
    y: coteY + 0.9,
    z: gateZ + 0.04,
    ry: Math.PI / 4,
    seed: 423,
  });
  // Miniature suspended bronze abbey bell inside the bell-cote opening
  const coteBellPivot = new THREE.Group();
  coteBellPivot.position.set(cx, coteY + 0.62, gateZ + 0.04);
  stageGroups[14].add(coteBellPivot);
  addShaded(coteBellPivot, new THREE.ConeGeometry(0.11, 0.2, 8), celticGold, {
    y: -0.14,
    roughness: 0.36,
    metalness: 0.62,
    seed: 425,
  });

  // --- STAGE 16 (idx 15): Gilded Celtic Trefoil/Shamrock Finial & Ridge Fleurons ---
  const finBaseY = coteY + 1.08;
  addShaded(stageGroups[15], new THREE.CylinderGeometry(0.022, 0.036, 0.28, 6), celticGold, {
    x: cx,
    y: finBaseY + 0.12,
    z: gateZ + 0.04,
    roughness: 0.3,
    metalness: 0.68,
    seed: 430,
  });
  // Sculpted 3-leaf golden shamrock/trefoil finial crowning the bell-cote
  for (const [lx, ly] of [
    [0, 0.35],
    [-0.095, 0.25],
    [0.095, 0.25],
  ]) {
    addMesh(
      stageGroups[15],
      new THREE.OctahedronGeometry(0.075, 0),
      emissiveGlow(0xf5c84c, 1.25),
      cx + lx,
      finBaseY + ly,
      gateZ + 0.04,
      false,
      false,
    );
  }
  // Rear ridge gilded fleuron
  addShaded(stageGroups[15], new THREE.OctahedronGeometry(0.09, 0), celticGold, {
    x: cx,
    y: eaveY + 1.16,
    z: gateZ - 0.78,
    roughness: 0.32,
    metalness: 0.65,
    seed: 432,
  });

  // --- EMBELLISHMENT [0]: Clover Hillocks, Mossy Boulders, Ancient Oak & Stepping Stones ---
  addSculptedBroadTree(embellishmentGroups[0], -2.28, 0.12, -1.05, emeraldClover, 0.96, {
    highlightColor: brightClover,
    trunkColor: 0x563f30,
    leanZ: 0.12,
    seed: 440,
  });
  // Lush clover hillocks dotted with tiny emerald shamrock tufts
  for (const [hx, hz, hr, hIdx] of [
    [1.82, -1.22, 0.42, 0],
    [-1.95, 1.38, 0.36, 1],
    [1.08, 1.98, 0.32, 2],
    [2.32, -0.18, 0.34, 3],
  ]) {
    const moundGeo = displaceWatertight(new THREE.IcosahedronGeometry(hr, 1), {
      ampX: hr * 0.18,
      ampY: hr * 0.12,
      ampZ: hr * 0.18,
      seed: 445 + hIdx,
    });
    const mound = addShaded(
      embellishmentGroups[0],
      moundGeo,
      hIdx % 2 === 0 ? emeraldClover : brightClover,
      {
        x: hx,
        y: 0.16,
        z: hz,
        seed: 450 + hIdx,
      },
    );
    mound.scale.y = 0.52;
  }
  // Mossy boulders tucked near the high cross and oak roots
  for (const [bx, bz, br, bIdx] of [
    [2.28, 0.64, 0.22, 0],
    [-1.92, -1.78, 0.24, 1],
    [1.22, -1.85, 0.2, 2],
  ]) {
    const rock = displaceWatertight(new THREE.DodecahedronGeometry(br, 0), {
      ampX: br * 0.24,
      ampY: br * 0.18,
      ampZ: br * 0.24,
      seed: 460 + bIdx,
    });
    const bm = addShaded(embellishmentGroups[0], rock, mossyStone, {
      x: bx,
      y: 0.18,
      z: bz,
      seed: 465 + bIdx,
    });
    bm.scale.y = 0.68;
  }
  // Abbey stepping stones approaching the front stairs
  for (let s = 0; s < 3; s++) {
    addBeveledBlock(
      embellishmentGroups[0],
      0.34 - s * 0.03,
      0.06,
      0.26,
      lightAshlar,
      cx + (s % 2 === 0 ? -0.08 : 0.1),
      0.14,
      cz + 1.96 + s * 0.36,
      { bevel: 0.01, ry: (s - 1) * 0.12, seed: 470 + s },
    );
  }

  // --- EMBELLISHMENT [1]: Warm Hearth Candlelight & Emerald Dawn Sunbeam ---
  const sunbeam = createVolumetricBeam({
    topRadius: 0.24,
    bottomRadius: 1.05,
    height: 3.3,
    radialSegs: 12,
    color: 0xffe48a,
    opacity: 0.2,
  });
  const sunbeamMesh = addMesh(
    embellishmentGroups[1],
    sunbeam.geometry,
    sunbeam.material,
    cx + 0.15,
    2.25,
    cz - 0.05,
    false,
    false,
  );
  sunbeamMesh.rotation.z = 0.24;
  sunbeamMesh.rotation.x = 0.12;

  const harpGlowBeam = createVolumetricBeam({
    topRadius: 0.2,
    bottomRadius: 0.78,
    height: 1.65,
    radialSegs: 10,
    color: 0x7ef2a6,
    opacity: 0.18,
  });
  const harpBeamMesh = addMesh(
    embellishmentGroups[1],
    harpGlowBeam.geometry,
    harpGlowBeam.material,
    cx,
    roseY,
    roseZ + 0.72,
    false,
    false,
  );
  harpBeamMesh.rotation.x = Math.PI * 0.46;

  // --- EMBELLISHMENT [2]: Drifting Emerald-and-Gold Clover Motes ---
  const cloverMotes = addDriftingParticles(embellishmentGroups[2], {
    count: 20,
    kind: 'mote',
    colors: [0x38d178, celticGold, 0x9cf5b8],
    spread: 3.1,
    minY: 0.65,
    maxY: 4.65,
    size: 0.054,
    seed: 480,
  });

  // --- EMBELLISHMENT [3]: Subtle Pastel Sunlit Rainbow Arc, Clouds & Gliding Birds ---
  // Compact pastel sunlit rainbow arching gracefully above the cloister gable
  const rainbowGroup = new THREE.Group();
  rainbowGroup.position.set(0.15, 3.35, -0.95);
  rainbowGroup.rotation.y = 0.18;
  embellishmentGroups[3].add(rainbowGroup);

  const rainbowColors = [0xffa3b1, 0xffcc8f, 0xfff09e, 0x9ee8b5, 0x9ed8f5];
  const rainbowMats: THREE.MeshBasicMaterial[] = [];
  rainbowColors.forEach((col, rIdx) => {
    const rad = 2.15 - rIdx * 0.085;
    const mat = new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    rainbowMats.push(mat);
    const arcGeo = new THREE.TorusGeometry(rad, 0.036, 5, 22, Math.PI * 0.86);
    const arc = addMesh(rainbowGroup, arcGeo, mat, 0, 0, 0, false, false);
    arc.rotation.z = Math.PI * 0.07;
  });

  const clouds = [
    addSculptedCloud(embellishmentGroups[3], -2.2, 4.75, -1.25, 0.86, 0xf6fbf8, 490),
    addSculptedCloud(embellishmentGroups[3], 2.25, 4.95, -1.15, 0.82, 0xf2faf4, 491),
  ];
  const valleyBirds = addCirclingBirds(embellishmentGroups[3], {
    x: 0,
    y: 5.05,
    z: 0,
    count: 5,
    orbitRadius: 2.5,
    color: 0xf7fbf6,
    wingSpan: 0.28,
    seed: 500,
  });

  // --- PER-FRAME KINETIC ANIMATION ---
  const animate = (elapsed: number, structuralStage: number, embellishmentTier: number) => {
    const isLit = structuralStage >= 8 || embellishmentTier >= 2;
    if (!isLit) {
      hearthLight.intensity = 0;
    } else {
      const base = embellishmentTier >= 2 ? 1.25 : 0.85;
      hearthLight.intensity = base + Math.sin(elapsed * 2.05) * 0.16;
    }

    // Gentle sway of the abbey bell-cote bell
    const bellAmp = embellishmentTier >= 3 ? 0.14 : structuralStage >= 15 ? 0.03 : 0;
    coteBellPivot.rotation.z = Math.sin(elapsed * 1.45) * bellAmp;

    // Breathing dawn sunbeam & emerald harp rose-window beam
    sunbeam.material.opacity = 0.17 + Math.sin(elapsed * 1.35) * 0.05;
    harpGlowBeam.material.opacity = 0.14 + Math.sin(elapsed * 1.85 + 0.9) * 0.045;

    // Subtle shimmer on the pastel sunlit rainbow arc
    rainbowMats.forEach((m, idx) => {
      m.opacity = 0.29 + Math.sin(elapsed * 1.1 + idx * 0.45) * 0.07;
    });

    // Drifting emerald-and-gold clover motes
    for (const p of cloverMotes.particles) {
      const rise = (elapsed * p.speed * 0.25 + p.phase) % 1;
      p.mesh.position.x = p.baseX + Math.sin(elapsed * 0.75 + p.phase) * 0.22;
      p.mesh.position.y = 0.65 + rise * 4.0;
      p.mesh.position.z = p.baseZ + Math.cos(elapsed * 0.68 + p.phase) * 0.22;
      p.mesh.rotation.y = elapsed * p.spinSpeed;
    }

    // Gently bobbing clouds
    clouds.forEach((c, idx) => {
      c.position.y += Math.sin(elapsed * 0.6 + idx * 1.8) * 0.0011;
    });

    // Gliding emerald valley birds
    valleyBirds.rotation.y = elapsed * 0.35;
    for (const child of valleyBirds.children) {
      const data = child.userData as {
        leftWing?: THREE.Object3D;
        rightWing?: THREE.Object3D;
        phase?: number;
        baseY?: number;
      };
      const flap = Math.sin(elapsed * 5.0 + (data.phase ?? 0)) * 0.32;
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
