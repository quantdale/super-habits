import * as THREE from 'three';
import {
  addArchFacade,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addCarvedStairs,
  addCrescentMoon,
  addDriftingParticles,
  addFlutedColumn,
  addGlowingLantern,
  addMansardRoof,
  addMesh,
  addSculptedBroadTree,
  addSculptedCloud,
  addShaded,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { createCurveTube, loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * FESTIVAL 5 — HALLOWEEN: Samhain Lantern Belfry (Victorian Mansard Manor)
 *
 * Autumn-oak twilight hillside island, stepped aged-limestone porch, cozy-spooky
 * asymmetric Second-Empire stone manor with tall pointed lancet windows, steep
 * purple-slate mansard roof crowned by wrought-iron widow's-walk cresting, and a
 * charmingly crooked timber lantern turret silhouetted against a glowing crescent moon.
 */
export function buildFestHalloween(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xd9cfe8,
      goldenBg: 0xc28fa8,
      twilightBg: 0x3a2a54,
      darkBg: 0x161124,
      sunColor: 0xffc688,
      hemiSky: 0x9b82bd,
      hemiGround: 0x453542,
    },
    { color: 0xff9d38, intensity: 0, distance: 8.5, decay: 1.5, x: 0.15, y: 2.2, z: 0.72 },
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

  // Signature palette: purple slate, pumpkin amber, aged limestone, wrought-iron midnight
  const purpleSlate = 0x3e2f5b;
  const deepSlate = 0x2b2042;
  const pumpkinAmber = 0xf28c28;
  const warmCandle = 0xffbd52;
  const agedLimestone = 0xcfc4b8;
  const weatheredStone = 0xa89d92;
  const ironMidnight = 0x231e2e;
  const darkTimber = 0x3e2d26;
  const autumnRusset = 0xc95a28;
  const autumnGold = 0xe89432;

  const ironMat = matte(ironMidnight, 0.44, 0.56);

  // Helper for tall pointed Gothic-Victorian lancet windows glowing with pumpkin-amber warmth
  const addLancetWindow = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rotY = 0,
  ) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    wg.rotation.y = rotY;
    // Glowing pointed lancet pane
    const shape = new THREE.Shape();
    const hw = w * 0.5;
    const springY = h * 0.62 - h * 0.5;
    shape.moveTo(-hw, -h * 0.5);
    shape.lineTo(hw, -h * 0.5);
    shape.lineTo(hw, springY);
    shape.quadraticCurveTo(hw * 0.8, h * 0.35, 0, h * 0.5);
    shape.quadraticCurveTo(-hw * 0.8, h * 0.35, -hw, springY);
    shape.closePath();
    const glassGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false });
    glassGeo.translate(0, 0, -0.015);
    addMesh(wg, glassGeo, emissiveGlow(pumpkinAmber, 1.25), 0, 0, 0, false, false);
    // Wrought-iron mullions & sill
    addMesh(
      wg,
      new THREE.BoxGeometry(0.022, h * 0.92, 0.045),
      ironMat,
      0,
      -0.02,
      0.012,
      false,
      false,
    );
    addMesh(
      wg,
      new THREE.BoxGeometry(w * 0.96, 0.022, 0.045),
      ironMat,
      0,
      -0.04,
      0.012,
      false,
      false,
    );
    addBeveledBlock(wg, w + 0.09, 0.052, 0.09, weatheredStone, 0, -h * 0.5 - 0.025, 0.02, {
      bevel: 0.008,
      seed: 515,
    });
    // Pointed iron hood trim
    addShaded(wg, new THREE.ConeGeometry(w * 0.68, h * 0.28, 3), ironMidnight, {
      y: h * 0.42,
      z: 0.02,
      roughness: 0.48,
      metalness: 0.5,
      seed: 516,
    });
    parent.add(wg);
  };

  // --- ISLAND: Autumn-Oak Twilight Hillside Island ---
  buildSculptedIsland(islandGroup, {
    topColor: 0x5c4840,
    rimColor: 0x483b4a,
    rockColor: 0x342c3d,
    deepRockColor: 0x221c29,
    radius: 3.15,
    depth: 1.8,
    sides: 11,
    cragginess: 0.24,
    seed: 501,
  });

  // --- BLUEPRINT WIREFRAME: Asymmetric Manor Block, Mansard Roof, Porch & Crooked Turret ---
  addBlueprintBox(blueprintGroup, 2.06, 2.18, 1.72, -0.26, 1.56, -0.14, 0xf28c28);
  addBlueprintBox(blueprintGroup, 1.98, 0.96, 1.62, -0.26, 3.12, -0.14, 0x9b82bd);
  addBlueprintBox(blueprintGroup, 1.18, 0.92, 0.68, -0.26, 0.96, 1.04, 0xf28c28);
  addBlueprintCylinder(blueprintGroup, 0.44, 0.48, 2.86, 8, 1.02, 2.02, 0.24, 0x9b82bd);
  addBlueprintCone(blueprintGroup, 0.58, 1.38, 8, 1.06, 4.12, 0.24, 0xf28c28);

  const mx = -0.26;
  const mz = -0.14;
  const tx = 1.02;
  const tz = 0.24;
  const baseFloorY = 0.52;

  // --- STAGE 1 (idx 0): Stepped Aged-Limestone Manor Cellar Plinth ---
  addBeveledBlock(stageGroups[0], 2.52, 0.3, 2.12, weatheredStone, mx, 0.24, mz, {
    bevel: 0.03,
    seed: 510,
  });
  addBeveledBlock(stageGroups[0], 2.3, 0.16, 1.92, agedLimestone, mx, 0.44, mz, {
    bevel: 0.02,
    seed: 511,
  });
  // Octagonal turret stone foundation drum
  addShaded(stageGroups[0], new THREE.CylinderGeometry(0.62, 0.68, 0.42, 8), weatheredStone, {
    x: tx,
    y: 0.3,
    z: tz,
    ry: Math.PI / 8,
    seed: 512,
  });

  // --- STAGE 2 (idx 1): Stepped Aged-Limestone Porch Deck & Front Entry Stairs ---
  addBeveledBlock(stageGroups[1], 1.34, 0.38, 0.72, weatheredStone, mx, 0.3, mz + 1.14, {
    bevel: 0.02,
    seed: 518,
  });
  addBeveledBlock(stageGroups[1], 1.4, 0.08, 0.78, agedLimestone, mx, 0.51, mz + 1.14, {
    bevel: 0.014,
    seed: 519,
  });
  addCarvedStairs(stageGroups[1], {
    steps: 4,
    width: 0.88,
    totalHeight: 0.42,
    totalDepth: 0.56,
    color: agedLimestone,
    cheekColor: weatheredStone,
    x: mx,
    y: 0.1,
    z: mz + 1.76,
    hasCheeks: true,
    seed: 520,
  });

  // --- STAGE 3 (idx 2): Cobblestone Apron & Recessed Cellar Grate Alcoves ---
  addBeveledBlock(stageGroups[2], 1.12, 0.07, 1.05, weatheredStone, 0.92, 0.14, 1.16, {
    bevel: 0.014,
    seed: 525,
  });
  for (const sx of [mx - 0.68, mx + 0.68]) {
    addMesh(
      stageGroups[2],
      new THREE.BoxGeometry(0.28, 0.14, 0.05),
      emissiveGlow(0xd96b1c, 0.75),
      sx,
      0.26,
      mz + 1.05,
      false,
      false,
    );
    addMesh(stageGroups[2], new THREE.BoxGeometry(0.32, 0.03, 0.07), ironMat, sx, 0.26, mz + 1.07);
  }

  // --- STAGE 4 (idx 3): Wrought-Iron Porch Railings & Carved Limestone Porch Columns ---
  for (const sx of [mx - 0.58, mx + 0.58]) {
    addFlutedColumn(stageGroups[3], sx, 0.55, mz + 1.44, {
      height: 1.08,
      radius: 0.075,
      shaftColor: agedLimestone,
      trimColor: weatheredStone,
      capitalAccent: ironMidnight,
      seed: 530,
    });
    // Wrought-iron side porch railings
    addBeveledBlock(stageGroups[3], 0.035, 0.035, 0.58, ironMidnight, sx, 0.92, mz + 1.14, {
      bevel: 0.005,
      roughness: 0.45,
      metalness: 0.55,
      seed: 532,
    });
    for (let p = 0; p < 3; p++) {
      addBeveledBlock(
        stageGroups[3],
        0.022,
        0.36,
        0.022,
        ironMidnight,
        sx,
        0.74,
        mz + 0.94 + p * 0.2,
        { bevel: 0.004, roughness: 0.45, metalness: 0.55, seed: 534 + p },
      );
    }
  }

  // --- STAGE 5 (idx 4): Main Second-Empire Stone Manor Ground-Floor Block & Entry Portal ---
  const gfH = 1.16;
  addBeveledBlock(stageGroups[4], 2.08, gfH, 1.72, agedLimestone, mx, baseFloorY + gfH * 0.5, mz, {
    bevel: 0.024,
    seed: 540,
  });
  // Rusticated corner limestone quoins
  for (const [qx, qz] of [
    [mx - 1.04, mz + 0.86],
    [mx + 1.04, mz + 0.86],
    [mx - 1.04, mz - 0.86],
    [mx + 1.04, mz - 0.86],
  ]) {
    for (let q = 0; q < 4; q++) {
      addBeveledBlock(
        stageGroups[4],
        0.16,
        0.16,
        0.16,
        weatheredStone,
        qx,
        baseFloorY + 0.14 + q * 0.28,
        qz,
        { bevel: 0.012, seed: 542 + q },
      );
    }
  }
  // Pointed arched manor front doorway portal
  addArchFacade(stageGroups[4], {
    x: mx,
    y: baseFloorY,
    z: mz + 0.88,
    width: 0.92,
    height: 1.06,
    depth: 0.14,
    archWidth: 0.52,
    archHeight: 0.86,
    style: 'pointed',
    color: weatheredStone,
    archivoltColor: ironMidnight,
    keystoneColor: agedLimestone,
    seed: 548,
  });
  // Warm candlelit arched entry door glow
  addMesh(
    stageGroups[4],
    new THREE.BoxGeometry(0.46, 0.78, 0.04),
    emissiveGlow(pumpkinAmber, 1.15),
    mx,
    baseFloorY + 0.42,
    mz + 0.86,
    false,
    false,
  );

  // --- STAGE 6 (idx 5): Ground-Floor Tall Pointed Lancet Windows & Porch Portico Roof ---
  addLancetWindow(stageGroups[5], mx - 0.68, baseFloorY + 0.58, mz + 0.88, 0.28, 0.66, 0);
  addLancetWindow(stageGroups[5], mx + 0.68, baseFloorY + 0.58, mz + 0.88, 0.28, 0.66, 0);
  addLancetWindow(
    stageGroups[5],
    mx - 1.06,
    baseFloorY + 0.58,
    mz + 0.22,
    0.28,
    0.66,
    -Math.PI / 2,
  );
  addLancetWindow(
    stageGroups[5],
    mx - 1.06,
    baseFloorY + 0.58,
    mz - 0.36,
    0.28,
    0.66,
    -Math.PI / 2,
  );
  addLancetWindow(stageGroups[5], mx, baseFloorY + 0.58, mz - 0.88, 0.3, 0.66, Math.PI);
  // Peaked slate porch portico roof hood
  addBeveledBlock(
    stageGroups[5],
    1.48,
    0.09,
    0.82,
    agedLimestone,
    mx,
    baseFloorY + 1.12,
    mz + 1.18,
    {
      bevel: 0.014,
      seed: 554,
    },
  );
  addShaded(stageGroups[5], new THREE.ConeGeometry(0.92, 0.42, 4), purpleSlate, {
    x: mx,
    y: baseFloorY + 1.36,
    z: mz + 1.18,
    ry: Math.PI / 4,
    seed: 555,
  });

  // --- STAGE 7 (idx 6): Asymmetric Right-Wing Turret Stone Tower Base ---
  addShaded(stageGroups[6], new THREE.CylinderGeometry(0.5, 0.56, 1.38, 8), agedLimestone, {
    x: tx,
    y: baseFloorY + 0.68,
    z: tz,
    ry: Math.PI / 8,
    seed: 560,
  });
  addLancetWindow(stageGroups[6], tx + 0.22, baseFloorY + 0.72, tz + 0.46, 0.22, 0.56, 0.42);
  addLancetWindow(
    stageGroups[6],
    tx + 0.48,
    baseFloorY + 0.72,
    tz + 0.04,
    0.22,
    0.56,
    Math.PI * 0.48,
  );

  // --- STAGE 8 (idx 7): Mid-Story Limestone Belt Course & Carved Corbel Brackets ---
  const midY = baseFloorY + gfH;
  addBeveledBlock(stageGroups[7], 2.24, 0.12, 1.88, weatheredStone, mx, midY + 0.06, mz, {
    bevel: 0.018,
    seed: 566,
  });
  addShaded(stageGroups[7], new THREE.CylinderGeometry(0.58, 0.52, 0.14, 8), weatheredStone, {
    x: tx,
    y: midY + 0.24,
    z: tz,
    ry: Math.PI / 8,
    seed: 567,
  });

  // --- STAGE 9 (idx 8): Second-Floor Aged-Limestone Manor Story & Deep Bracketed Cornice ---
  const ufY = midY + 0.12;
  const ufH = 1.06;
  addBeveledBlock(stageGroups[8], 1.98, ufH, 1.62, agedLimestone, mx, ufY + ufH * 0.5, mz, {
    bevel: 0.022,
    seed: 572,
  });
  // Projecting corner stone pilasters & carved eave brackets
  for (let b = -3; b <= 3; b++) {
    addBeveledBlock(
      stageGroups[8],
      0.07,
      0.12,
      0.12,
      weatheredStone,
      mx + b * 0.28,
      ufY + ufH - 0.04,
      mz + 0.84,
      {
        bevel: 0.008,
        seed: 575 + b,
      },
    );
  }

  // --- STAGE 10 (idx 9): Upper Lancet Windows & Tall Left-Wing Stone Manor Chimney ---
  addLancetWindow(stageGroups[9], mx - 0.54, ufY + 0.52, mz + 0.83, 0.28, 0.64, 0);
  addLancetWindow(stageGroups[9], mx + 0.04, ufY + 0.52, mz + 0.83, 0.28, 0.64, 0);
  addLancetWindow(stageGroups[9], mx + 0.58, ufY + 0.52, mz + 0.83, 0.26, 0.6, 0);
  addLancetWindow(stageGroups[9], mx - 1.01, ufY + 0.52, mz + 0.18, 0.26, 0.6, -Math.PI / 2);
  addLancetWindow(stageGroups[9], mx, ufY + 0.52, mz - 0.83, 0.28, 0.62, Math.PI);
  // Tall weathered limestone & dark brick chimney stack rising up the left facade
  addBeveledBlock(
    stageGroups[9],
    0.36,
    2.75,
    0.36,
    weatheredStone,
    mx - 1.12,
    baseFloorY + 1.48,
    mz - 0.42,
    {
      bevel: 0.02,
      seed: 585,
    },
  );

  // --- STAGE 11 (idx 10): Charming Crooked Timber Lantern Turret Shaft ---
  const turretGroup = new THREE.Group();
  turretGroup.position.set(tx, midY + 0.3, tz);
  // Intentional cozy-spooky Storybook tilt for the upper timber lantern turret!
  turretGroup.rotation.set(0.032, 0, -0.068);
  stageGroups[10].add(turretGroup);

  // Flared timber-framed corbelled belfry apron
  const corbelGeo = loftProfile(
    [
      { y: 0, rx: 0.48, rz: 0.48 },
      { y: 0.24, rx: 0.58, rz: 0.58 },
      { y: 0.72, rx: 0.54, rz: 0.54 },
    ],
    8,
    { angleOffset: Math.PI / 8 },
  );
  addShaded(turretGroup, corbelGeo, darkTimber, { jitter: 0.045, seed: 590 });
  // Eight vertical timber corner posts framing the open lantern belfry gallery
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    addBeveledBlock(
      turretGroup,
      0.068,
      0.78,
      0.068,
      darkTimber,
      Math.sin(a) * 0.46,
      1.08,
      Math.cos(a) * 0.46,
      { bevel: 0.008, ry: a, seed: 595 + i },
    );
  }
  addShaded(turretGroup, new THREE.CylinderGeometry(0.54, 0.52, 0.09, 8), darkTimber, {
    y: 1.48,
    ry: Math.PI / 8,
    seed: 605,
  });

  // --- STAGE 12 (idx 11): Glowing Pumpkin-Amber Turret Lantern Core & Iron Cage ---
  const turretGlowGroup = new THREE.Group();
  turretGlowGroup.position.set(tx, midY + 0.3, tz);
  turretGlowGroup.rotation.set(0.032, 0, -0.068);
  stageGroups[11].add(turretGlowGroup);

  const turretCoreMat = emissiveGlow(pumpkinAmber, 1.38);
  addMesh(
    turretGlowGroup,
    new THREE.CylinderGeometry(0.32, 0.34, 0.66, 8),
    turretCoreMat,
    0,
    1.08,
    0,
    false,
    false,
  );
  // Wrought-iron lantern mullions & cornice ring wrapping the glowing glass
  for (const ry of [0.84, 1.08, 1.32]) {
    const ring = addMesh(
      turretGlowGroup,
      new THREE.TorusGeometry(0.37, 0.018, 5, 14),
      ironMat,
      0,
      ry,
      0,
    );
    ring.rotation.x = Math.PI / 2;
  }

  // --- STAGE 13 (idx 12): Steep Purple-Slate Second-Empire Mansard Roof with Widow's Walk ---
  const roofY = ufY + ufH;
  addMansardRoof(stageGroups[12], {
    x: mx,
    y: roofY,
    z: mz,
    width: 2.04,
    depth: 1.68,
    height: 1.04,
    roofColor: purpleSlate,
    trimColor: agedLimestone,
    ironColor: ironMidnight,
    dormers: 2,
    windowGlowColor: pumpkinAmber,
    seed: 615,
  });

  // --- STAGE 14 (idx 13): Ornate Wrought-Iron Widow's-Walk Spirelets & Chimney Pots ---
  const walkY = roofY + 1.04;
  // Central wrought-iron widow's-walk scroll crest
  addBeveledBlock(stageGroups[13], 1.12, 0.04, 0.04, ironMidnight, mx, walkY + 0.16, mz, {
    bevel: 0.006,
    roughness: 0.44,
    metalness: 0.56,
    seed: 620,
  });
  for (const sx of [-0.46, 0, 0.46]) {
    addShaded(stageGroups[13], new THREE.ConeGeometry(0.036, 0.24, 4), ironMidnight, {
      x: mx + sx,
      y: walkY + 0.24,
      z: mz,
      roughness: 0.44,
      metalness: 0.56,
      seed: 622,
    });
  }
  // Chimney crown cornice & twin terracotta-slate chimney pots
  addBeveledBlock(
    stageGroups[13],
    0.44,
    0.1,
    0.44,
    agedLimestone,
    mx - 1.12,
    baseFloorY + 2.88,
    mz - 0.42,
    {
      bevel: 0.014,
      seed: 625,
    },
  );
  for (const pz of [-0.5, -0.34]) {
    addShaded(stageGroups[13], new THREE.CylinderGeometry(0.06, 0.075, 0.26, 6), deepSlate, {
      x: mx - 1.12,
      y: baseFloorY + 3.06,
      z: mz + pz,
      seed: 626,
    });
  }

  // --- STAGE 15 (idx 14): Crooked Steep Purple-Slate Witch-Hat Turret Spire Roof ---
  const turretRoofGroup = new THREE.Group();
  turretRoofGroup.position.set(tx, midY + 0.3, tz);
  turretRoofGroup.rotation.set(0.032, 0, -0.068);
  stageGroups[14].add(turretRoofGroup);

  const spireGeo = loftProfile(
    [
      { y: 1.5, rx: 0.68, rz: 0.68 },
      { y: 1.78, rx: 0.46, rz: 0.46, ox: 0.02 },
      { y: 2.26, rx: 0.24, rz: 0.24, ox: 0.05 },
      { y: 2.82, rx: 0.04, rz: 0.04, ox: 0.09 },
    ],
    8,
    { angleOffset: Math.PI / 8 },
  );
  addShaded(turretRoofGroup, spireGeo, purpleSlate, {
    jitter: 0.038,
    aoBottom: 0.12,
    topLift: 0.06,
    seed: 632,
  });
  // Miniature gablet dormer perched on the crooked turret spire
  addBeveledBlock(turretRoofGroup, 0.18, 0.22, 0.18, darkTimber, 0, 1.78, 0.44, {
    bevel: 0.01,
    seed: 634,
  });
  addMesh(
    turretRoofGroup,
    new THREE.BoxGeometry(0.1, 0.13, 0.03),
    emissiveGlow(warmCandle, 1.2),
    0,
    1.76,
    0.54,
    false,
    false,
  );

  // --- STAGE 16 (idx 15): Wrought-Iron Spire Finial & Samhain Weathervane ---
  const finialGroup = new THREE.Group();
  finialGroup.position.set(tx, midY + 0.3, tz);
  finialGroup.rotation.set(0.032, 0, -0.068);
  stageGroups[15].add(finialGroup);

  addShaded(finialGroup, new THREE.CylinderGeometry(0.018, 0.032, 0.56, 6), ironMidnight, {
    x: 0.09,
    y: 3.08,
    roughness: 0.42,
    metalness: 0.58,
    seed: 640,
  });
  // Weathervane horizontal arrow & glowing amber lantern-star finial tip
  addBeveledBlock(finialGroup, 0.46, 0.028, 0.028, ironMidnight, 0.09, 3.16, 0, {
    bevel: 0.004,
    roughness: 0.42,
    metalness: 0.58,
    seed: 641,
  });
  addMesh(
    finialGroup,
    new THREE.OctahedronGeometry(0.085, 0),
    emissiveGlow(pumpkinAmber, 1.35),
    0.09,
    3.38,
    0,
    false,
    false,
  );

  // --- EMBELLISHMENT [0]: Carved Glowing Harvest Pumpkins, Gnarled Autumn Oaks & Iron Gate ---
  const addPumpkin = (
    px: number,
    py: number,
    pz: number,
    r: number,
    rotY: number,
    seed: number,
  ) => {
    const pg = new THREE.Group();
    pg.position.set(px, py, pz);
    pg.rotation.y = rotY;
    const pGeo = loftProfile(
      [
        { y: -r * 0.72, rx: r * 0.58, rz: r * 0.58, shape: (a) => 1 + 0.1 * Math.cos(a * 6) },
        { y: -r * 0.25, rx: r, rz: r, shape: (a) => 1 + 0.12 * Math.cos(a * 6) },
        { y: r * 0.28, rx: r * 0.96, rz: r * 0.96, shape: (a) => 1 + 0.12 * Math.cos(a * 6) },
        { y: r * 0.68, rx: r * 0.52, rz: r * 0.52 },
      ],
      12,
    );
    addShaded(pg, pGeo, pumpkinAmber, { jitter: 0.04, seed });
    // Curved green stem
    addShaded(pg, new THREE.CylinderGeometry(0.018, 0.032, r * 0.55, 5), 0x456e3a, {
      y: r * 0.85,
      rz: 0.24,
      seed: seed + 1,
    });
    // Glowing carved jack-o'-lantern eyes & warm grin
    const eyeMat = emissiveGlow(0xffe178, 1.45);
    addMesh(
      pg,
      new THREE.ConeGeometry(r * 0.16, r * 0.18, 3),
      eyeMat,
      -r * 0.3,
      r * 0.14,
      r * 0.92,
      false,
      false,
    );
    addMesh(
      pg,
      new THREE.ConeGeometry(r * 0.16, r * 0.18, 3),
      eyeMat,
      r * 0.3,
      r * 0.14,
      r * 0.92,
      false,
      false,
    );
    addMesh(
      pg,
      new THREE.BoxGeometry(r * 0.72, r * 0.13, r * 0.08),
      eyeMat,
      0,
      -r * 0.16,
      r * 0.94,
      false,
      false,
    );
    embellishmentGroups[0].add(pg);
  };

  addPumpkin(mx - 0.54, 0.64, mz + 1.54, 0.15, 0.22, 650);
  addPumpkin(mx + 0.56, 0.62, mz + 1.56, 0.13, -0.35, 652);
  addPumpkin(mx - 0.74, 0.24, mz + 2.02, 0.17, 0.18, 654);
  addPumpkin(tx + 0.42, 0.24, tz + 1.15, 0.16, -0.45, 656);

  // Twin gnarled autumn oak trees flanking the manor
  addSculptedBroadTree(embellishmentGroups[0], -2.28, 0.12, -0.78, autumnRusset, 0.96, {
    highlightColor: autumnGold,
    trunkColor: 0x3b2c26,
    leanZ: -0.14,
    seed: 660,
  });
  addSculptedBroadTree(embellishmentGroups[0], 2.26, 0.12, -1.04, autumnGold, 0.84, {
    highlightColor: 0xf0ae42,
    trunkColor: 0x3b2c26,
    leanZ: 0.1,
    seed: 665,
  });

  // Arched wrought-iron garden gate at the front footpath
  const gateX = mx;
  const gateZ = 2.38;
  for (const sx of [-0.52, 0.52]) {
    addBeveledBlock(
      embellishmentGroups[0],
      0.16,
      0.78,
      0.16,
      weatheredStone,
      gateX + sx,
      0.48,
      gateZ,
      {
        bevel: 0.014,
        seed: 670,
      },
    );
    addBeveledBlock(embellishmentGroups[0], 0.2, 0.08, 0.2, agedLimestone, gateX + sx, 0.9, gateZ, {
      bevel: 0.01,
      seed: 671,
    });
  }
  const archPts = [
    new THREE.Vector3(gateX - 0.52, 0.9, gateZ),
    new THREE.Vector3(gateX - 0.28, 1.24, gateZ),
    new THREE.Vector3(gateX, 1.34, gateZ),
    new THREE.Vector3(gateX + 0.28, 1.24, gateZ),
    new THREE.Vector3(gateX + 0.52, 0.9, gateZ),
  ];
  addMesh(embellishmentGroups[0], createCurveTube(archPts, 0.024, 12, 5), ironMat, 0, 0, 0);

  // --- EMBELLISHMENT [1]: Flickering Pumpkin-Amber Candlelight Beams & Gatepost Lanterns ---
  const beamMats: THREE.MeshBasicMaterial[] = [];
  // Warm glow streaming outward from the front lancet facade
  const facadeBeam = createVolumetricBeam({
    topRadius: 0.26,
    bottomRadius: 1.05,
    height: 1.95,
    radialSegs: 12,
    color: pumpkinAmber,
    opacity: 0.2,
  });
  const fbMesh = addMesh(
    embellishmentGroups[1],
    facadeBeam.geometry,
    facadeBeam.material,
    mx,
    ufY + 0.45,
    mz + 1.48,
    false,
    false,
  );
  fbMesh.rotation.x = Math.PI * 0.44;
  beamMats.push(facadeBeam.material);

  // Beacon ray sweeping softly from the crooked lantern turret
  const turretBeam = createVolumetricBeam({
    topRadius: 0.22,
    bottomRadius: 0.88,
    height: 2.05,
    radialSegs: 10,
    color: warmCandle,
    opacity: 0.22,
  });
  const tbMesh = addMesh(
    embellishmentGroups[1],
    turretBeam.geometry,
    turretBeam.material,
    tx + 0.16,
    midY + 1.38,
    tz + 0.85,
    false,
    false,
  );
  tbMesh.rotation.x = Math.PI * 0.45;
  tbMesh.rotation.z = -0.15;
  beamMats.push(turretBeam.material);

  const gateLanterns: THREE.Group[] = [
    addGlowingLantern(embellishmentGroups[1], {
      x: gateX - 0.52,
      y: 1.18,
      z: gateZ,
      scale: 0.58,
      style: 'brass',
      color: pumpkinAmber,
      frameColor: ironMidnight,
      cordLength: 0.1,
      seed: 680,
    }),
    addGlowingLantern(embellishmentGroups[1], {
      x: gateX + 0.52,
      y: 1.18,
      z: gateZ,
      scale: 0.58,
      style: 'brass',
      color: pumpkinAmber,
      frameColor: ironMidnight,
      cordLength: 0.1,
      seed: 681,
    }),
  ];

  // --- EMBELLISHMENT [2]: Drifting Autumn Oak Leaves & Golden Firefly Wisps ---
  const autumnLeaves = addDriftingParticles(embellishmentGroups[2], {
    count: 20,
    kind: 'leaf',
    colors: [autumnRusset, pumpkinAmber, 0xa83324, autumnGold],
    spread: 3.2,
    minY: 0.5,
    maxY: 4.5,
    size: 0.072,
    seed: 690,
  });
  const fireflies = addDriftingParticles(embellishmentGroups[2], {
    count: 12,
    kind: 'mote',
    colors: [0xffd86b, pumpkinAmber, 0xffef9e],
    spread: 2.8,
    minY: 0.65,
    maxY: 3.6,
    size: 0.044,
    seed: 695,
  });

  // --- EMBELLISHMENT [3]: Luminous Glowing Crescent Moon & Twilight Clouds ---
  const moonGroup = addCrescentMoon(embellishmentGroups[3], {
    x: -1.42,
    y: 4.88,
    z: -1.35,
    rotY: 0.24,
    radius: 0.62,
    depth: 0.14,
    color: 0xffe699,
    starColor: 0xfff5cc,
    emissiveIntensity: 1.35,
    includeStars: true,
    seed: 705,
  });
  const clouds = [
    addSculptedCloud(embellishmentGroups[3], 2.15, 4.78, -1.55, 0.88, 0x62537a, 710),
    addSculptedCloud(embellishmentGroups[3], -2.25, 4.35, -1.65, 0.78, 0x73628c, 711),
    addSculptedCloud(embellishmentGroups[3], 0.35, 5.25, -2.05, 0.74, 0x56486e, 712),
  ];

  // --- PER-FRAME KINETIC ANIMATION ---
  const animate = (elapsed: number, structuralStage: number, embellishmentTier: number) => {
    const isLit = structuralStage >= 8 || embellishmentTier >= 2;
    if (!isLit) {
      hearthLight.intensity = 0;
    } else {
      const base = embellishmentTier >= 2 ? 1.32 : 0.88;
      // Cozy organic candlelight flicker strictly bounded inside (0, 1.8]
      const flicker = Math.sin(elapsed * 3.8) * 0.12 + Math.sin(elapsed * 7.3) * 0.06;
      hearthLight.intensity = Math.max(0.25, Math.min(1.75, base + flicker));
    }

    // Flickering pumpkin-amber turret core & volumetric beams
    turretCoreMat.emissiveIntensity = 1.25 + Math.sin(elapsed * 4.2) * 0.18;
    beamMats.forEach((mat, idx) => {
      mat.opacity = 0.17 + Math.sin(elapsed * 3.4 + idx * 1.4) * 0.05;
    });

    // Subtle wind sway on iron gatepost lanterns
    gateLanterns.forEach((l, idx) => {
      l.rotation.z = Math.sin(elapsed * 1.8 + idx * 1.6) * 0.07;
    });

    // Swirling autumn oak leaves falling through the twilight
    for (const p of autumnLeaves.particles) {
      const fall = (elapsed * p.speed * 0.24 + p.phase) % 1;
      const swirl = elapsed * 0.7 + p.phase;
      p.mesh.position.x = p.baseX + Math.sin(swirl) * 0.38;
      p.mesh.position.y = 4.55 - fall * 4.05;
      p.mesh.position.z = p.baseZ + Math.cos(swirl * 0.82) * 0.36;
      p.mesh.rotation.set(
        elapsed * p.spinSpeed,
        elapsed * p.spinSpeed * 1.2,
        Math.sin(swirl) * 0.75,
      );
    }

    // Bobbing golden firefly wisps
    for (const f of fireflies.particles) {
      const t = elapsed * f.speed * 0.9 + f.phase;
      f.mesh.position.x = f.baseX + Math.sin(t) * 0.25;
      f.mesh.position.y = f.baseY + Math.sin(t * 1.4) * 0.22;
      f.mesh.position.z = f.baseZ + Math.cos(t * 0.85) * 0.25;
    }

    // Gentle celestial hover on the glowing crescent moon & drifting twilight clouds
    moonGroup.position.y = 4.88 + Math.sin(elapsed * 0.75) * 0.08;
    clouds.forEach((c, idx) => {
      c.position.y += Math.sin(elapsed * 0.52 + idx * 1.5) * 0.0011;
    });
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
