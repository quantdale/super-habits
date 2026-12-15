import * as THREE from 'three';
import {
  addArchFacade,
  addArchRow,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addCirclingBirds,
  addClockDial,
  addGlowingLantern,
  addGoldenMotes,
  addMesh,
  addSculptedBroadTree,
  addSculptedCloud,
  addShaded,
  addWaterPool,
  addWindow,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * DAY 24 — ASTRONOMICAL CLOCK TOWER (Late Medieval Swiss/Bohemian Gatehouse & Gilded Zodiac Dial, Bern / Prague)
 *
 * Cobblestone medieval town-square island, vaulted sandstone street-gate archway, stepped
 * corner stone turret, warm plaster-and-ashlar square tower shaft with corner quoins,
 * oversized ornate gilded astronomical zodiac clock dial flanked by carved timber oriel bay,
 * overhanging crimson-tiled belfry spirelet & faceted slate-and-copper pointed roof with
 * golden weathervane.
 */
export function buildDay24ClockTower(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xeef2f6,
      goldenBg: 0xf7dfc9,
      twilightBg: 0x202238,
      darkBg: 0x141526,
      sunColor: 0xfff3e0,
      hemiSky: 0xebf2ff,
      hemiGround: 0x73695e,
    },
    {
      color: 0xffc364,
      intensity: 0,
      distance: 7.4,
      decay: 1.55,
      x: 0,
      y: 2.35,
      z: 1.05,
    },
  );

  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  // Late Medieval Bern / Prague architectural palette
  const plasterWarm = 0xe6d6b8;
  const sandstone = 0xc9b492;
  const ashlarDark = 0x998974;
  const cobbleStone = 0x8f887d;
  const timberOak = 0x5c3e2b;
  const tileCrimson = 0xb84333;
  const slateBlue = 0x3e5264;
  const copperPatina = 0x4b9383;
  const goldGilt = 0xe6b43e;
  const ironDark = 0x2f333a;

  const tx = 0;
  const tz = -0.18;

  // --- COBBLESTONE MEDIEVAL TOWN-SQUARE ISLAND ---
  buildSculptedIsland(islandGroup, {
    topColor: 0x9e978b,
    rimColor: 0x7b746a,
    rockColor: 0x625e59,
    deepRockColor: 0x4a4743,
    radius: 3.36,
    depth: 1.7,
    sides: 11,
    cragginess: 0.2,
    seed: 2401,
  });

  // Radial medieval cobblestone town-square ring & street paving
  addShaded(islandGroup, new THREE.CylinderGeometry(2.88, 2.94, 0.05, 12), cobbleStone, {
    y: 0.13,
    jitter: 0.036,
    seed: 2402,
  });
  addBeveledBlock(islandGroup, 1.24, 0.055, 5.4, ashlarDark, tx, 0.14, 0.08, {
    bevel: 0.01,
    seed: 2403,
  });

  // --- CUSTOM BLUEPRINT WIREFRAME ---
  addBlueprintBox(blueprintGroup, 2.16, 1.32, 1.88, tx, 0.82, tz, 0x4e79d4);
  addBlueprintBox(blueprintGroup, 1.82, 2.18, 1.72, tx, 2.58, tz, 0x4e79d4);
  addBlueprintCylinder(blueprintGroup, 0.36, 0.38, 2.32, 8, tx - 1.06, 1.38, tz + 0.72, 0x4e79d4);
  addBlueprintCone(blueprintGroup, 1.28, 1.86, 4, tx, 4.62, tz, 0x4e79d4, Math.PI / 4);

  // =========================================================================
  // STAGES 0..3 — VAULTED STREET-GATE ARCHWAY, WING ARCADES & CORNER TURRET
  // =========================================================================

  // Stage 0: Raised sandstone plinth footings & chamfered carriage-way wheel guards
  for (const sx of [-0.82, 0.82]) {
    addBeveledBlock(stageGroups[0], 0.68, 0.22, 1.98, ashlarDark, tx + sx, 0.24, tz, {
      bevel: 0.02,
      seed: 2410,
    });
    // Rounded sandstone carriage bollards guarding the gate entrance
    addShaded(stageGroups[0], new THREE.CylinderGeometry(0.08, 0.1, 0.32, 6), sandstone, {
      x: tx + sx * 0.72,
      y: 0.3,
      z: tz + 1.04,
      seed: 2412,
    });
  }

  // Stage 1: Vaulted sandstone street-gate archway front & rear facades + open timber gates
  const archBaseY = 0.16;
  addArchFacade(stageGroups[1], {
    x: tx,
    y: archBaseY,
    z: tz + 0.78,
    width: 2.14,
    height: 1.36,
    depth: 0.38,
    archWidth: 1.04,
    archHeight: 1.06,
    style: 'round',
    color: sandstone,
    keystoneColor: goldGilt,
    archivoltColor: ashlarDark,
    seed: 2415,
  });
  addArchFacade(stageGroups[1], {
    x: tx,
    y: archBaseY,
    z: tz - 0.78,
    width: 2.14,
    height: 1.36,
    depth: 0.38,
    archWidth: 1.04,
    archHeight: 1.06,
    style: 'round',
    color: sandstone,
    keystoneColor: ashlarDark,
    archivoltColor: ashlarDark,
    seed: 2416,
  });
  // Side tunnel walls enclosing the vaulted passage
  for (const sx of [-0.82, 0.82]) {
    addBeveledBlock(stageGroups[1], 0.52, 1.34, 1.24, sandstone, tx + sx, archBaseY + 0.68, tz, {
      bevel: 0.015,
      seed: 2418,
    });
    // Heavy oak gate leaves folded open inside the archway
    addBeveledBlock(
      stageGroups[1],
      0.08,
      0.92,
      0.44,
      timberOak,
      tx + sx * 0.56,
      archBaseY + 0.48,
      tz + 0.34,
      { bevel: 0.008, seed: 2419 },
    );
  }
  // Vault soffit slab closing the top of the street passage
  addBeveledBlock(stageGroups[1], 1.2, 0.24, 1.32, ashlarDark, tx, archBaseY + 1.24, tz, {
    bevel: 0.012,
    seed: 2420,
  });

  // Stage 2: Flanking medieval low stone market-wing buttresses & tiled eaves
  addBeveledBlock(stageGroups[2], 0.56, 1.04, 1.34, plasterWarm, tx + 1.32, 0.68, tz - 0.08, {
    bevel: 0.014,
    seed: 2424,
  });
  addBeveledBlock(stageGroups[2], 0.68, 0.14, 1.48, tileCrimson, tx + 1.35, 1.26, tz - 0.08, {
    bevel: 0.012,
    rz: -0.26,
    seed: 2425,
  });
  addBeveledBlock(stageGroups[2], 2.26, 0.12, 2.02, sandstone, tx, 1.56, tz, {
    bevel: 0.016,
    seed: 2426,
  });

  // Stage 3: Stepped corner cylindrical stair turret rising on the front-left corner
  const turX = tx - 1.12;
  const turZ = tz + 0.74;
  addShaded(stageGroups[3], new THREE.CylinderGeometry(0.38, 0.44, 0.36, 8), ashlarDark, {
    x: turX,
    y: 0.34,
    z: turZ,
    seed: 2428,
  });
  addShaded(stageGroups[3], new THREE.CylinderGeometry(0.35, 0.37, 1.34, 8), sandstone, {
    x: turX,
    y: 1.16,
    z: turZ,
    seed: 2429,
  });
  addShaded(stageGroups[3], new THREE.CylinderGeometry(0.4, 0.38, 0.1, 8), ashlarDark, {
    x: turX,
    y: 1.84,
    z: turZ,
    seed: 2430,
  });

  // =========================================================================
  // STAGES 4..7 — SQUARE TOWER SHAFT, QUOINS, ORIEL BAY & UPPER TURRET CAP
  // =========================================================================

  // Stage 4: Warm plaster-and-ashlar square tower shaft rising above the gatehouse
  const shaftBaseY = 1.62;
  addBeveledBlock(stageGroups[4], 1.86, 1.98, 1.74, plasterWarm, tx, shaftBaseY + 0.99, tz, {
    bevel: 0.02,
    seed: 2434,
  });
  // Molded sandstone stringcourse dividing lower & clock stories
  addBeveledBlock(stageGroups[4], 1.98, 0.1, 1.86, sandstone, tx, shaftBaseY + 0.86, tz, {
    bevel: 0.014,
    seed: 2435,
  });

  // Stage 5: Sculpted alternating corner sandstone quoins climbing all 4 edges + heraldic crest
  for (let row = 0; row < 6; row++) {
    const qy = shaftBaseY + 0.18 + row * 0.31;
    const wideX = row % 2 === 0 ? 0.24 : 0.16;
    const wideZ = row % 2 === 0 ? 0.16 : 0.24;
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      addBeveledBlock(
        stageGroups[5],
        wideX,
        0.18,
        wideZ,
        sandstone,
        tx + sx * (0.93 - wideX * 0.32),
        qy,
        tz + sz * (0.87 - wideZ * 0.32),
        { bevel: 0.01, seed: 2440 + row },
      );
    }
  }
  // Heraldic crest shield above street archway
  addBeveledBlock(stageGroups[5], 0.36, 0.42, 0.08, tileCrimson, tx, shaftBaseY + 0.34, tz + 0.9, {
    bevel: 0.014,
    seed: 2448,
  });
  addShaded(stageGroups[5], new THREE.OctahedronGeometry(0.09, 0), goldGilt, {
    x: tx,
    y: shaftBaseY + 0.35,
    z: tz + 0.96,
    roughness: 0.35,
    metalness: 0.56,
    seed: 2449,
  });

  // Stage 6: Carved timber oriel bay window jutting from the right tower facade
  const oriX = tx + 1.06;
  const oriY = shaftBaseY + 1.02;
  // Stepped sandstone corbel brackets beneath the oriel bay
  addShaded(stageGroups[6], new THREE.CylinderGeometry(0.32, 0.12, 0.28, 6), sandstone, {
    x: oriX,
    y: oriY - 0.36,
    z: tz + 0.04,
    seed: 2452,
  });
  addBeveledBlock(stageGroups[6], 0.44, 0.68, 0.78, timberOak, oriX, oriY + 0.08, tz + 0.04, {
    bevel: 0.014,
    seed: 2453,
  });
  addWindow(stageGroups[6], {
    x: oriX + 0.22,
    y: oriY + 0.1,
    z: tz + 0.04,
    w: 0.42,
    h: 0.42,
    rotY: Math.PI / 2,
    glowColor: 0xffd076,
    frameColor: timberOak,
    mullions: true,
  });
  // Steep crimson-tiled mini hip roof crowning the timber oriel bay
  addShaded(stageGroups[6], new THREE.ConeGeometry(0.5, 0.46, 4), tileCrimson, {
    x: oriX,
    y: oriY + 0.65,
    z: tz + 0.04,
    ry: Math.PI / 4,
    seed: 2455,
  });

  // Stage 7: Upper corner stone stair turret shaft & faceted copper-and-slate conical cap
  addShaded(stageGroups[7], new THREE.CylinderGeometry(0.33, 0.35, 0.84, 8), plasterWarm, {
    x: turX,
    y: 2.28,
    z: turZ,
    seed: 2458,
  });
  addShaded(stageGroups[7], new THREE.CylinderGeometry(0.38, 0.35, 0.1, 8), sandstone, {
    x: turX,
    y: 2.74,
    z: turZ,
    seed: 2459,
  });
  addShaded(stageGroups[7], new THREE.ConeGeometry(0.42, 0.88, 8), slateBlue, {
    x: turX,
    y: 3.22,
    z: turZ,
    seed: 2460,
  });
  addShaded(stageGroups[7], new THREE.OctahedronGeometry(0.065, 0), copperPatina, {
    x: turX,
    y: 3.7,
    z: turZ,
    roughness: 0.42,
    metalness: 0.45,
    seed: 2461,
  });

  // =========================================================================
  // STAGES 8..11 — ASTRONOMICAL ZODIAC CLOCK DIAL, AUTOMATON & WATCH GALLERY
  // =========================================================================

  // Stage 8: Ornate gilded & painted fresco clock-chamber surround frame
  const dialY = shaftBaseY + 1.38;
  addBeveledBlock(stageGroups[8], 1.56, 1.48, 0.14, sandstone, tx, dialY, tz + 0.89, {
    bevel: 0.018,
    seed: 2465,
  });
  addBeveledBlock(stageGroups[8], 1.44, 1.36, 0.12, 0x2c3c5c, tx, dialY, tz + 0.92, {
    bevel: 0.012,
    seed: 2466,
  });
  // Gilded spandrel corner rosettes framing the circular zodiac dial
  for (const [cx, cy] of [
    [-0.56, -0.54],
    [0.56, -0.54],
    [-0.56, 0.54],
    [0.56, 0.54],
  ]) {
    addShaded(stageGroups[8], new THREE.OctahedronGeometry(0.085, 0), goldGilt, {
      x: tx + cx,
      y: dialY + cy,
      z: tz + 0.99,
      roughness: 0.34,
      metalness: 0.58,
      seed: 2468,
    });
  }

  // Stage 9: Oversized ornate gilded astronomical zodiac clock dial (+Z) & rear civic clock (-Z)
  const astroDial = addClockDial(stageGroups[9], {
    x: tx,
    y: dialY,
    z: tz + 0.98,
    radius: 0.58,
    astronomical: true,
    faceColor: 0x192b54,
    rimColor: goldGilt,
    handColor: 0xf6cf60,
    accentColor: tileCrimson,
    seed: 2472,
  });
  const rearDial = addClockDial(stageGroups[9], {
    x: tx,
    y: dialY,
    z: tz - 0.92,
    rotY: Math.PI,
    radius: 0.36,
    astronomical: false,
    faceColor: 0xf7f1e3,
    rimColor: goldGilt,
    handColor: ironDark,
    seed: 2476,
  });

  // Stage 10: Miniature gilded astronomical automaton frieze & side tower windows
  addBeveledBlock(stageGroups[10], 1.38, 0.12, 0.24, sandstone, tx, dialY - 0.74, tz + 0.98, {
    bevel: 0.012,
    seed: 2480,
  });
  for (const ax of [-0.46, 0, 0.46]) {
    addShaded(stageGroups[10], new THREE.CylinderGeometry(0.045, 0.055, 0.22, 6), goldGilt, {
      x: tx + ax,
      y: dialY - 0.58,
      z: tz + 1.02,
      roughness: 0.36,
      metalness: 0.54,
      seed: 2482,
    });
  }
  // Recessed gothic-framed windows on left & rear facades
  addWindow(stageGroups[10], {
    x: tx - 0.94,
    y: dialY,
    z: tz - 0.16,
    w: 0.34,
    h: 0.52,
    rotY: -Math.PI / 2,
    glowColor: 0xffd278,
    frameColor: sandstone,
  });

  // Stage 11: Corbelled timber-and-sandstone upper watch-gallery & arched belfry openings
  const galleryY = shaftBaseY + 2.02;
  addBeveledBlock(stageGroups[11], 2.08, 0.14, 1.98, sandstone, tx, galleryY, tz, {
    bevel: 0.018,
    seed: 2486,
  });
  addBeveledBlock(stageGroups[11], 1.72, 0.54, 1.62, plasterWarm, tx, galleryY + 0.34, tz, {
    bevel: 0.012,
    seed: 2487,
  });
  // Arched belfry louver arcades on front & rear faces
  for (const [zOff, ry] of [
    [0.86, 0],
    [-0.86, Math.PI],
  ] as const) {
    addArchRow(stageGroups[11], {
      x: tx,
      y: galleryY + 0.08,
      z: tz + zOff,
      rotY: ry,
      count: 3,
      bayWidth: 0.54,
      height: 0.52,
      depth: 0.16,
      style: 'round',
      color: timberOak,
      trimColor: sandstone,
      pierColor: timberOak,
      seed: 2490,
    });
  }
  // Molded cornice overhang
  addBeveledBlock(stageGroups[11], 2.16, 0.11, 2.04, timberOak, tx, galleryY + 0.66, tz, {
    bevel: 0.016,
    seed: 2492,
  });

  // =========================================================================
  // STAGES 12..15 — FACETED SLATE ROOF, CRIMSON BELFRY SPIRELET & WEATHERVANE
  // =========================================================================

  const roofBaseY = galleryY + 0.7;

  // Stage 12: Steep faceted slate-and-copper pointed hip roof
  const roofGeo = loftProfile(
    [
      { y: 0, rx: 1.48, rz: 1.38 },
      { y: 0.58, rx: 1.06, rz: 0.98 },
      { y: 1.32, rx: 0.44, rz: 0.4 },
      { y: 1.78, rx: 0.12, rz: 0.12 },
    ],
    4,
    { angleOffset: Math.PI / 4 },
  );
  addShaded(stageGroups[12], roofGeo, slateBlue, {
    x: tx,
    y: roofBaseY,
    z: tz,
    jitter: 0.036,
    aoBottom: 0.12,
    topLift: 0.06,
    seed: 2496,
  });
  // Oxidized verdigris copper hip ridges
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    addBeveledBlock(
      stageGroups[12],
      0.06,
      1.92,
      0.06,
      copperPatina,
      tx + Math.sin(a) * 0.74,
      roofBaseY + 0.88,
      tz + Math.cos(a) * 0.68,
      { bevel: 0.008, ry: a, rx: -0.62, roughness: 0.48, metalness: 0.36, seed: 2498 + i },
    );
  }

  // Stage 13: Overhanging crimson-tiled belfry spirelet housing the swinging golden bell chime
  const belZ = tz + 0.94;
  const belY = roofBaseY + 0.12;
  addBeveledBlock(stageGroups[13], 0.56, 0.1, 0.56, timberOak, tx, belY, belZ, {
    bevel: 0.01,
    seed: 2504,
  });
  for (const [cx, cz] of [
    [-0.22, -0.22],
    [0.22, -0.22],
    [-0.22, 0.22],
    [0.22, 0.22],
  ]) {
    addBeveledBlock(stageGroups[13], 0.06, 0.46, 0.06, timberOak, tx + cx, belY + 0.26, belZ + cz, {
      bevel: 0.006,
      seed: 2505,
    });
  }
  addShaded(stageGroups[13], new THREE.ConeGeometry(0.46, 0.58, 4), tileCrimson, {
    x: tx,
    y: belY + 0.78,
    z: belZ,
    ry: Math.PI / 4,
    seed: 2506,
  });
  addShaded(stageGroups[13], new THREE.OctahedronGeometry(0.055, 0), goldGilt, {
    x: tx,
    y: belY + 1.1,
    z: belZ,
    roughness: 0.34,
    metalness: 0.58,
    seed: 2507,
  });

  // Stage 14: Stepped oxidized-copper roof lantern & gilded spire orb
  const spireBaseY = roofBaseY + 1.74;
  addShaded(stageGroups[14], new THREE.CylinderGeometry(0.22, 0.28, 0.28, 8), copperPatina, {
    x: tx,
    y: spireBaseY + 0.14,
    z: tz,
    roughness: 0.45,
    metalness: 0.42,
    seed: 2510,
  });
  addShaded(stageGroups[14], new THREE.ConeGeometry(0.24, 0.52, 8), copperPatina, {
    x: tx,
    y: spireBaseY + 0.52,
    z: tz,
    roughness: 0.42,
    metalness: 0.44,
    seed: 2511,
  });
  addShaded(stageGroups[14], new THREE.IcosahedronGeometry(0.11, 0), goldGilt, {
    x: tx,
    y: spireBaseY + 0.84,
    z: tz,
    roughness: 0.32,
    metalness: 0.62,
    seed: 2512,
  });

  // Stage 15: Ornate golden weathervane (mast, cardinal pointers & arrow vane)
  const vaneY = spireBaseY + 0.94;
  addShaded(stageGroups[15], new THREE.CylinderGeometry(0.016, 0.024, 0.64, 6), goldGilt, {
    x: tx,
    y: vaneY + 0.3,
    z: tz,
    roughness: 0.34,
    metalness: 0.62,
    seed: 2515,
  });
  // Cardinal N/S/E/W crossbars
  addBeveledBlock(stageGroups[15], 0.34, 0.024, 0.024, goldGilt, tx, vaneY + 0.24, tz, {
    bevel: 0.004,
    roughness: 0.34,
    metalness: 0.6,
    seed: 2516,
  });
  addBeveledBlock(stageGroups[15], 0.024, 0.024, 0.34, goldGilt, tx, vaneY + 0.24, tz, {
    bevel: 0.004,
    roughness: 0.34,
    metalness: 0.6,
    seed: 2517,
  });
  // Rotating arrow weathervane finial
  const weatherVane = new THREE.Group();
  weatherVane.position.set(tx, vaneY + 0.48, tz);
  addBeveledBlock(weatherVane, 0.44, 0.028, 0.024, goldGilt, 0, 0, 0, {
    bevel: 0.004,
    roughness: 0.32,
    metalness: 0.64,
    seed: 2518,
  });
  addShaded(weatherVane, new THREE.ConeGeometry(0.055, 0.14, 4), goldGilt, {
    x: 0.24,
    rz: -Math.PI / 2,
    roughness: 0.32,
    metalness: 0.64,
    seed: 2519,
  });
  addBeveledBlock(weatherVane, 0.14, 0.1, 0.018, goldGilt, -0.2, 0.01, 0, {
    bevel: 0.004,
    roughness: 0.32,
    metalness: 0.64,
    seed: 2520,
  });
  stageGroups[15].add(weatherVane);

  // =========================================================================
  // EMBELLISHMENTS 0..3 — MARKET FOUNTAIN & LINDEN, GLOW, CLOCK MOTION, SWIFTS
  // =========================================================================

  // [0] Landscape: Cobbled market fountain, potted geraniums, wrought-iron lanterns & linden tree
  const fx = 1.62;
  const fz = 1.68;
  addWaterPool(embellishmentGroups[0], {
    x: fx,
    y: 0.14,
    z: fz,
    width: 0.98,
    depth: 0.98,
    shape: 'octagonal',
    waterColor: 0x3b96b0,
    copingColor: sandstone,
    basinColor: 0x225668,
    copingHeight: 0.16,
    seed: 2525,
  });
  // Swiss Bernese painted fountain column
  addShaded(embellishmentGroups[0], new THREE.CylinderGeometry(0.085, 0.11, 0.68, 8), tileCrimson, {
    x: fx,
    y: 0.48,
    z: fz,
    seed: 2526,
  });
  addShaded(embellishmentGroups[0], new THREE.OctahedronGeometry(0.11, 0), goldGilt, {
    x: fx,
    y: 0.88,
    z: fz,
    roughness: 0.34,
    metalness: 0.56,
    seed: 2527,
  });

  // Leafy courtyard linden tree on the left square
  addSculptedBroadTree(embellishmentGroups[0], -1.88, 0.14, 1.56, 0x4b8a4e, 1.15, {
    highlightColor: 0x6ea962,
    trunkColor: 0x5c4230,
    seed: 2530,
  });

  // Potted blooming red window geraniums on the oriel & balcony ledges
  for (const [gx, gy, gz] of [
    [oriX + 0.25, oriY - 0.16, tz + 0.04],
    [tx - 0.42, dialY - 0.68, tz + 1.06],
    [tx + 0.42, dialY - 0.68, tz + 1.06],
  ] as const) {
    addBeveledBlock(embellishmentGroups[0], 0.22, 0.08, 0.12, 0xa8553b, gx, gy, gz, {
      bevel: 0.008,
      seed: 2533,
    });
    for (let f = -1; f <= 1; f++) {
      addShaded(embellishmentGroups[0], new THREE.DodecahedronGeometry(0.045, 0), 0xdc3c3c, {
        x: gx + f * 0.06,
        y: gy + 0.065,
        z: gz,
        seed: 2535 + f,
      });
    }
  }

  // Medieval wrought-iron street lantern posts flanking the cobbled street
  for (const [lx, lz] of [
    [-1.18, 2.08],
    [1.18, 2.08],
  ] as const) {
    addShaded(embellishmentGroups[0], new THREE.CylinderGeometry(0.028, 0.042, 0.92, 6), ironDark, {
      x: lx,
      y: 0.6,
      z: lz,
      seed: 2540,
    });
    addBeveledBlock(
      embellishmentGroups[0],
      0.22,
      0.032,
      0.032,
      ironDark,
      lx + (lx < 0 ? 0.08 : -0.08),
      1.04,
      lz,
      {
        bevel: 0.005,
        seed: 2541,
      },
    );
  }

  // [1] Atmospheric Light & Beams: Warm glowing clock-dial backlight + cozy amber archway lantern
  const dialGlowRing = addMesh(
    embellishmentGroups[1],
    new THREE.TorusGeometry(0.64, 0.035, 6, 20),
    emissiveGlow(0xffd26e, 1.35),
    tx,
    dialY,
    tz + 0.99,
    false,
    false,
  );
  // Cozy amber lantern suspended inside the vaulted sandstone archway
  const archLantern = addGlowingLantern(embellishmentGroups[1], {
    x: tx,
    y: archBaseY + 1.12,
    z: tz + 0.56,
    scale: 0.72,
    style: 'brass',
    color: 0xffc65a,
    frameColor: ironDark,
    cordLength: 0.14,
    seed: 2545,
  });
  // Warm light cone pouring down through the vaulted gate
  const gateBeam = createVolumetricBeam({
    topRadius: 0.18,
    bottomRadius: 0.78,
    height: 1.25,
    radialSegs: 10,
    color: 0xffcf74,
    opacity: 0.18,
  });
  addMesh(
    embellishmentGroups[1],
    gateBeam.geometry,
    gateBeam.material,
    tx,
    archBaseY + 0.52,
    tz + 0.56,
    false,
    false,
  );
  // Glowing wrought-iron street lantern bulbs
  for (const [lx, lz] of [
    [-1.02, 2.08],
    [1.02, 2.08],
  ] as const) {
    addMesh(
      embellishmentGroups[1],
      new THREE.OctahedronGeometry(0.068, 0),
      emissiveGlow(0xffcf66, 1.35),
      lx,
      0.96,
      lz,
      false,
      false,
    );
  }

  // [2] Living Motion: Softly bobbing miniature golden chime bell & orbiting gilded sun pointer
  const chimeBell = new THREE.Group();
  chimeBell.position.set(tx, belY + 0.48, belZ);
  addShaded(chimeBell, new THREE.CylinderGeometry(0.015, 0.015, 0.1, 4), ironDark, {
    y: -0.05,
    seed: 2550,
  });
  addShaded(chimeBell, new THREE.ConeGeometry(0.11, 0.18, 8), goldGilt, {
    y: -0.18,
    roughness: 0.34,
    metalness: 0.62,
    seed: 2551,
  });
  addShaded(chimeBell, new THREE.OctahedronGeometry(0.036, 0), goldGilt, {
    y: -0.27,
    roughness: 0.34,
    metalness: 0.62,
    seed: 2552,
  });
  embellishmentGroups[2].add(chimeBell);

  // Orbiting gilded zodiac sun-star indicator circling the astronomical dial perimeter
  const zodiacOrbiter = new THREE.Group();
  zodiacOrbiter.position.set(tx, dialY, tz + 1.12);
  addMesh(
    zodiacOrbiter,
    new THREE.OctahedronGeometry(0.058, 0),
    emissiveGlow(0xffe07d, 1.4),
    0,
    0.48,
    0,
    false,
    false,
  );
  embellishmentGroups[2].add(zodiacOrbiter);

  // [3] Radiant Crown: Sunlit Alpine clouds, drifting golden sparkles & gliding swifts
  const alpineClouds = [
    addSculptedCloud(embellishmentGroups[3], -2.55, 4.42, -1.55, 0.78, 0xfafcff, 2558),
    addSculptedCloud(embellishmentGroups[3], 2.52, 4.02, -1.48, 0.7, 0xfcf6ee, 2561),
    addSculptedCloud(embellishmentGroups[3], 0.22, 5.18, -2.05, 0.62, 0xf8fbff, 2564),
  ];
  const swiftsOrbit = addCirclingBirds(embellishmentGroups[3], {
    x: tx,
    y: 4.55,
    z: tz,
    count: 6,
    orbitRadius: 2.38,
    color: 0x3b4454,
    wingSpan: 0.3,
    seed: 2568,
  });
  const goldenSparkles = addGoldenMotes(embellishmentGroups[3], 15, 0xffdf82, 3.1, 1.2, 5.4);

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      // Continuously sweeping golden astronomical & civic clock hands
      astroDial.minuteHand.rotation.z = -elapsed * 0.62;
      astroDial.hourHand.rotation.z = -elapsed * 0.085;
      rearDial.minuteHand.rotation.z = -elapsed * 0.62;
      rearDial.hourHand.rotation.z = -elapsed * 0.085;

      // Orbiting astronomical sun indicator & gently chiming miniature bell
      zodiacOrbiter.rotation.z = -elapsed * 0.34;
      chimeBell.rotation.z = Math.sin(elapsed * 2.8) * 0.24;
      chimeBell.position.y = belY + 0.48 + Math.abs(Math.sin(elapsed * 2.8)) * 0.025;

      // Gentle breeze on weathervane & archway lantern
      weatherVane.rotation.y = Math.sin(elapsed * 0.55) * 0.42;
      archLantern.rotation.z = Math.sin(elapsed * 1.6) * 0.07;

      // Subtle clock-dial backlight pulse
      const glowMat = dialGlowRing.material as THREE.MeshStandardMaterial;
      glowMat.emissiveIntensity = 1.2 + Math.sin(elapsed * 2.0) * 0.2;

      // Gliding swifts & Alpine clouds
      swiftsOrbit.rotation.y = elapsed * 0.46;
      swiftsOrbit.children.forEach((bird) => {
        const d = bird.userData as {
          leftWing: THREE.Group;
          rightWing: THREE.Group;
          phase: number;
          baseY: number;
        };
        const flap = Math.sin(elapsed * 6.2 + d.phase) * 0.34;
        d.leftWing.rotation.z = -0.2 - flap;
        d.rightWing.rotation.z = 0.2 + flap;
        bird.position.y = d.baseY + Math.sin(elapsed * 1.9 + d.phase) * 0.09;
      });
      alpineClouds.forEach((c, i) => {
        c.position.y += Math.sin(elapsed * 0.6 + i * 1.7) * 0.0007;
      });
      goldenSparkles.forEach((m) => {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(elapsed * d.speed + d.phase) * 0.18;
      });

      // Strict hearthLight invariant
      const isLit = structuralStage >= 8 || embellishmentTier >= 2;
      if (!isLit) {
        hearthLight.intensity = 0;
      } else {
        const stageProgress = Math.min(1, Math.max(0, (structuralStage - 7) / 9));
        const embBoost = embellishmentTier >= 2 ? 0.34 + (embellishmentTier - 2) * 0.14 : 0;
        const base = Math.max(0.45, 0.54 + stageProgress * 0.56 + embBoost);
        hearthLight.intensity = Math.min(1.8, Math.max(0.1, base + Math.sin(elapsed * 2.1) * 0.08));
      }
    },
  };
}
