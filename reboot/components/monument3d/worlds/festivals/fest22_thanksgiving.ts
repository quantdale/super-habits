import * as THREE from 'three';
import {
  addBalustrade,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addCarvedStairs,
  addCirclingBirds,
  addDriftingParticles,
  addGambrelRoof,
  addGlowingLantern,
  addMesh,
  addSculptedBroadTree,
  addSculptedCloud,
  addShaded,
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
 * Festival 22 — THANKSGIVING: Autumn Hearth Grange Hall (Timber Harvest Barn & Cupola)
 *
 * Golden autumn hillside island, stacked grey fieldstone foundation, warm
 * cedar-red clapboard timber-frame harvest hall with crisp cream trim &
 * welcoming covered front porch, classic two-slope gambrel harvest roof with
 * contrasting bargeboards, stone hearth chimney, and a stately octagonal
 * windowed lantern cupola with brass weathervane crowning the ridge.
 */
export function buildFestThanksgiving(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xf4e6d2,
      goldenBg: 0xf2bf80,
      twilightBg: 0x352538,
      darkBg: 0x1c1522,
      sunColor: 0xffd18c,
      hemiSky: 0xffe4bc,
      hemiGround: 0x8a5d3b,
    },
    { color: 0xffb347, distance: 8.8, decay: 1.5, x: 0, y: 2.35, z: 0.4 },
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

  // Signature Thanksgiving Palette
  const cedarRed = 0xb03a2e;
  const barnDeepRed = 0x8a2920;
  const timberBrown = 0x9c6644;
  const darkCedarRoof = 0x5c3c2a;
  const harvestGold = 0xe6b34b;
  const fieldstone = 0x7f7d78;
  const fieldstoneLight = 0x9a968e;
  const pumpkinOrange = 0xd96b27;
  const creamTrim = 0xf4ebd9;
  const crimsonMaple = 0xb8332a;
  const brassGold = 0xd9a13b;
  const hearthGlow = 0xffcb62;

  // --- FLOATING ISLAND: Golden Autumn Hillside ---
  buildSculptedIsland(islandGroup, {
    topColor: 0xc99a44,
    rimColor: 0x946238,
    rockColor: 0x736f69,
    deepRockColor: 0x524e4a,
    radius: 3.45,
    depth: 1.85,
    sides: 11,
    cragginess: 0.21,
    seed: 2201,
  });

  // --- ARCHITECTURAL BLUEPRINT WIREFRAME ---
  const bpCol = 0xe6b34b;
  addBlueprintBox(blueprintGroup, 3.05, 0.44, 3.45, 0, 0.34, -0.1, bpCol);
  addBlueprintBox(blueprintGroup, 2.72, 1.52, 2.86, 0, 1.32, -0.32, bpCol);
  addBlueprintBox(blueprintGroup, 2.55, 0.88, 0.92, 0, 1.0, 1.54, bpCol);
  addBlueprintBox(blueprintGroup, 2.8, 1.55, 2.95, 0, 2.85, -0.32, bpCol);
  addBlueprintCylinder(blueprintGroup, 0.36, 0.38, 0.82, 8, 0, 4.18, -0.32, bpCol);
  addBlueprintCone(blueprintGroup, 0.48, 0.48, 8, 0, 4.82, -0.32, bpCol);

  // --- STAGE 1 (0): Stacked Grey Fieldstone Foundation & Corner Quoins ---
  addBeveledBlock(stageGroups[0], 2.96, 0.46, 3.08, fieldstone, 0, 0.35, -0.32, {
    bevel: 0.032,
    seed: 2210,
  });
  // Individual projecting chamfered fieldstone blocks along foundation skirt
  for (let i = -3; i <= 3; i++) {
    addBeveledBlock(
      stageGroups[0],
      0.34,
      0.22,
      0.14,
      i % 2 === 0 ? fieldstoneLight : fieldstone,
      i * 0.42,
      0.28,
      1.24,
      { bevel: 0.018, seed: 2215 + i },
    );
  }
  for (const sx of [-1.52, 1.52]) {
    for (let j = -3; j <= 3; j++) {
      addBeveledBlock(
        stageGroups[0],
        0.14,
        0.22,
        0.38,
        j % 2 === 0 ? fieldstoneLight : fieldstone,
        sx,
        0.28,
        -0.32 + j * 0.44,
        { bevel: 0.018, seed: 2225 + j },
      );
    }
  }

  // --- STAGE 2 (1): Front Porch Stone Piers, Timber Deck & Entry Steps ---
  addBeveledBlock(stageGroups[1], 2.74, 0.14, 0.98, timberBrown, 0, 0.54, 1.62, {
    bevel: 0.02,
    seed: 2235,
  });
  for (const px of [-1.22, -0.46, 0.46, 1.22]) {
    addBeveledBlock(stageGroups[1], 0.24, 0.38, 0.24, fieldstoneLight, px, 0.31, 1.98, {
      bevel: 0.018,
      seed: 2238,
    });
  }
  addCarvedStairs(stageGroups[1], {
    steps: 3,
    width: 1.04,
    totalHeight: 0.44,
    totalDepth: 0.64,
    color: timberBrown,
    cheekColor: fieldstone,
    x: 0,
    y: 0.12,
    z: 2.38,
    seed: 2242,
  });

  // --- STAGE 3 (2): Warm Cedar-Red Timber-Frame Harvest Hall Walls & Cream Trim ---
  addBeveledBlock(stageGroups[2], 2.72, 1.54, 2.86, cedarRed, 0, 1.35, -0.32, {
    bevel: 0.026,
    seed: 2245,
  });
  // Crisp cream vertical corner boards framing all 4 corners of the grange hall
  for (const [cx, cz] of [
    [-1.36, -1.75],
    [1.36, -1.75],
    [-1.36, 1.11],
    [1.36, 1.11],
  ]) {
    addBeveledBlock(stageGroups[2], 0.14, 1.56, 0.14, creamTrim, cx, 1.35, cz, {
      bevel: 0.012,
      seed: 2248,
    });
  }

  // --- STAGE 4 (3): Stacked Fieldstone Hearth Firebox & Lower Chimney Breast ---
  addBeveledBlock(stageGroups[3], 0.68, 1.28, 1.06, fieldstone, 1.58, 0.78, -0.42, {
    bevel: 0.03,
    seed: 2255,
  });
  // Tapered mid chimney shoulder
  addBeveledBlock(stageGroups[3], 0.56, 0.92, 0.84, fieldstoneLight, 1.54, 1.84, -0.42, {
    bevel: 0.026,
    seed: 2256,
  });
  // Projecting fieldstone water-table ledges on chimney breast
  addBeveledBlock(stageGroups[3], 0.74, 0.08, 1.12, fieldstoneLight, 1.58, 1.4, -0.42, {
    bevel: 0.012,
    seed: 2257,
  });

  // --- STAGE 5 (4): Clapboard Relief Courses & Cross-Braced Double Grange Doors ---
  // Subtle horizontal cedar clapboard batten courses on side walls
  for (const sx of [-1.37, 1.37]) {
    for (let r = 0; r < 4; r++) {
      addBeveledBlock(stageGroups[4], 0.04, 0.06, 2.66, barnDeepRed, sx, 0.82 + r * 0.34, -0.32, {
        bevel: 0.006,
        seed: 2260 + r,
      });
    }
  }
  // Welcoming grand double cross-braced barn/grange doors on the front porch wall
  addBeveledBlock(stageGroups[4], 1.06, 1.18, 0.08, creamTrim, 0, 1.18, 1.12, {
    bevel: 0.012,
    seed: 2266,
  });
  for (const dx of [-0.24, 0.24]) {
    addBeveledBlock(stageGroups[4], 0.44, 1.06, 0.09, barnDeepRed, dx, 1.16, 1.13, {
      bevel: 0.01,
      seed: 2268,
    });
    // Crisp white X cross-bracing on each door leaf
    addBeveledBlock(stageGroups[4], 0.52, 0.055, 0.105, creamTrim, dx, 1.16, 1.14, {
      bevel: 0.006,
      rz: 0.78,
      seed: 2270,
    });
    addBeveledBlock(stageGroups[4], 0.52, 0.055, 0.105, creamTrim, dx, 1.16, 1.14, {
      bevel: 0.006,
      rz: -0.78,
      seed: 2271,
    });
  }

  // --- STAGE 6 (5): Multi-Pane Grange Windows with Cream Frames & Cedar Shutters ---
  // Side windows along West facade
  for (const wz of [-1.02, -0.32, 0.38]) {
    addWindow(stageGroups[5], {
      x: -1.38,
      y: 1.38,
      z: wz,
      w: 0.42,
      h: 0.56,
      rotY: -Math.PI / 2,
      glowColor: hearthGlow,
      frameColor: creamTrim,
    });
  }
  // East windows flanking the stone chimney
  for (const wz of [-1.22, 0.48]) {
    addWindow(stageGroups[5], {
      x: 1.38,
      y: 1.38,
      z: wz,
      w: 0.42,
      h: 0.56,
      rotY: Math.PI / 2,
      glowColor: hearthGlow,
      frameColor: creamTrim,
    });
  }
  // Rear harvest hall windows
  for (const wx of [-0.66, 0.66]) {
    addWindow(stageGroups[5], {
      x: wx,
      y: 1.38,
      z: -1.76,
      w: 0.46,
      h: 0.56,
      rotY: Math.PI,
      glowColor: hearthGlow,
      frameColor: creamTrim,
    });
  }

  // --- STAGE 7 (6): Covered Front Porch Cream Timber Posts & Carved Railings ---
  for (const px of [-1.22, -0.54, 0.54, 1.22]) {
    addBeveledBlock(stageGroups[6], 0.11, 1.18, 0.11, creamTrim, px, 1.2, 1.98, {
      bevel: 0.012,
      seed: 2280,
    });
    // Diagonal timber knee-brace brackets at post tops
    addBeveledBlock(stageGroups[6], 0.065, 0.24, 0.065, timberBrown, px, 1.66, 1.88, {
      bevel: 0.008,
      rx: 0.72,
      seed: 2282,
    });
  }
  // Left & right porch balustrades framing the welcoming stair opening
  for (const sx of [-0.88, 0.88]) {
    addBalustrade(stageGroups[6], {
      length: 0.62,
      height: 0.34,
      color: creamTrim,
      trimColor: timberBrown,
      x: sx,
      y: 0.61,
      z: 1.98,
      posts: 4,
      seed: 2286,
    });
  }
  for (const sx of [-1.22, 1.22]) {
    addBalustrade(stageGroups[6], {
      length: 0.82,
      height: 0.34,
      color: creamTrim,
      trimColor: timberBrown,
      x: sx,
      y: 0.61,
      z: 1.54,
      rotY: Math.PI / 2,
      posts: 4,
      seed: 2290,
    });
  }

  // --- STAGE 8 (7): Sloped Shingled Front Porch Awning Roof & Cream Fascia ---
  // Porch header beam
  addBeveledBlock(stageGroups[7], 2.74, 0.12, 0.14, creamTrim, 0, 1.82, 1.98, {
    bevel: 0.014,
    seed: 2295,
  });
  // Sloped cedar-shingled porch roof awning
  addBeveledBlock(stageGroups[7], 2.94, 0.08, 1.18, darkCedarRoof, 0, 2.02, 1.6, {
    bevel: 0.014,
    rx: 0.34,
    seed: 2296,
  });
  addBeveledBlock(stageGroups[7], 2.98, 0.085, 0.08, creamTrim, 0, 1.84, 2.15, {
    bevel: 0.01,
    seed: 2297,
  });

  // --- STAGE 9 (8): Upper Cornice Belt, Hay-Loft Gable Frame & Arched Fanlight ---
  addBeveledBlock(stageGroups[8], 2.86, 0.12, 2.98, creamTrim, 0, 2.12, -0.32, {
    bevel: 0.016,
    seed: 2300,
  });
  // Decorative hay-loft double shutters & warm arched window on front & rear gables
  addWindow(stageGroups[8], {
    x: 0,
    y: 2.68,
    z: 1.13,
    w: 0.62,
    h: 0.58,
    glowColor: hearthGlow,
    frameColor: creamTrim,
  });
  addWindow(stageGroups[8], {
    x: 0,
    y: 2.68,
    z: -1.76,
    w: 0.56,
    h: 0.54,
    rotY: Math.PI,
    glowColor: hearthGlow,
    frameColor: creamTrim,
  });

  // --- STAGE 10 (9): Tapered Upper Stacked Fieldstone Hearth Chimney & Crown ---
  addBeveledBlock(stageGroups[9], 0.44, 1.72, 0.54, fieldstone, 1.5, 3.12, -0.42, {
    bevel: 0.024,
    seed: 2308,
  });
  // Corbeled grey fieldstone chimney crown & clay chimney pot flue
  addBeveledBlock(stageGroups[9], 0.54, 0.14, 0.64, fieldstoneLight, 1.5, 4.02, -0.42, {
    bevel: 0.016,
    seed: 2309,
  });
  addShaded(stageGroups[9], new THREE.CylinderGeometry(0.11, 0.13, 0.24, 6), 0x8f4c36, {
    x: 1.5,
    y: 4.2,
    z: -0.42,
    seed: 2310,
  });

  // --- STAGE 11 (10): Classic Two-Slope Gambrel Harvest Roof with Cream Bargeboards ---
  addGambrelRoof(stageGroups[10], {
    x: 0,
    y: 2.12,
    z: -0.32,
    width: 2.74,
    depth: 2.88,
    height: 1.62,
    roofColor: darkCedarRoof,
    trimColor: creamTrim,
    wallFillColor: cedarRed,
    hasCupola: false,
    seed: 2320,
  });

  // --- STAGE 12 (11): Projecting Front Hay-Hood Peak & Side Harvest Dormers ---
  // Iconic triangular hay-trolley hood jutting from the front gambrel ridge
  const hoodGeo = new THREE.ConeGeometry(0.46, 0.58, 4);
  hoodGeo.rotateX(Math.PI / 2);
  hoodGeo.rotateZ(Math.PI / 4);
  addShaded(stageGroups[11], hoodGeo, darkCedarRoof, {
    x: 0,
    y: 3.62,
    z: 1.32,
    seed: 2330,
  });
  addBeveledBlock(stageGroups[11], 0.08, 0.08, 0.46, timberBrown, 0, 3.44, 1.28, {
    bevel: 0.01,
    seed: 2331,
  });
  // Twin cozy dormers peeking out on the west gambrel roof slope
  for (const dz of [-0.88, 0.24]) {
    addBeveledBlock(stageGroups[11], 0.42, 0.36, 0.46, cedarRed, -1.16, 2.78, dz, {
      bevel: 0.014,
      seed: 2334,
    });
    addBeveledBlock(stageGroups[11], 0.48, 0.07, 0.54, darkCedarRoof, -1.18, 2.98, dz, {
      bevel: 0.01,
      rz: 0.18,
      seed: 2335,
    });
    addWindow(stageGroups[11], {
      x: -1.38,
      y: 2.78,
      z: dz,
      w: 0.24,
      h: 0.24,
      rotY: -Math.PI / 2,
      glowColor: hearthGlow,
      frameColor: creamTrim,
      mullions: false,
    });
  }

  // --- STAGE 13 (12): Octagonal Cupola Base Skirt Straddling the Gambrel Ridge ---
  const cupolaX = 0;
  const cupolaZ = -0.32;
  const cupolaBaseY = 3.68;
  addShaded(stageGroups[12], new THREE.CylinderGeometry(0.46, 0.52, 0.24, 8), cedarRed, {
    x: cupolaX,
    y: cupolaBaseY + 0.12,
    z: cupolaZ,
    ry: Math.PI / 8,
    seed: 2340,
  });
  addShaded(stageGroups[12], new THREE.CylinderGeometry(0.5, 0.48, 0.08, 8), creamTrim, {
    x: cupolaX,
    y: cupolaBaseY + 0.28,
    z: cupolaZ,
    ry: Math.PI / 8,
    seed: 2341,
  });

  // --- STAGE 14 (13): Stately Octagonal Windowed Lantern Cupola Drum ---
  // 8 vertical cream corner posts framing the octagonal cupola lantern bays
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    addBeveledBlock(
      stageGroups[13],
      0.068,
      0.56,
      0.068,
      creamTrim,
      cupolaX + Math.cos(a) * 0.4,
      cupolaBaseY + 0.6,
      cupolaZ + Math.sin(a) * 0.4,
      { bevel: 0.008, ry: -a, seed: 2345 + i },
    );
  }
  // Upper molded octagonal cornice ring
  addShaded(stageGroups[13], new THREE.CylinderGeometry(0.52, 0.46, 0.1, 8), creamTrim, {
    x: cupolaX,
    y: cupolaBaseY + 0.92,
    z: cupolaZ,
    ry: Math.PI / 8,
    seed: 2355,
  });

  // --- STAGE 15 (14): Flared Octagonal Cupola Roof & Brass Finial Collar ---
  const cupolaRoofGeo = loftProfile(
    [
      { y: 0, rx: 0.58, rz: 0.58 },
      { y: 0.18, rx: 0.4, rz: 0.4 },
      { y: 0.42, rx: 0.19, rz: 0.19 },
      { y: 0.58, rx: 0.03, rz: 0.03 },
    ],
    8,
    { angleOffset: Math.PI / 8 },
  );
  addShaded(stageGroups[14], cupolaRoofGeo, darkCedarRoof, {
    x: cupolaX,
    y: cupolaBaseY + 0.96,
    z: cupolaZ,
    seed: 2360,
  });
  addShaded(stageGroups[14], new THREE.CylinderGeometry(0.065, 0.095, 0.1, 8), brassGold, {
    x: cupolaX,
    y: cupolaBaseY + 1.56,
    z: cupolaZ,
    roughness: 0.34,
    metalness: 0.58,
    seed: 2361,
  });

  // --- STAGE 16 (15): Crisp Brass Weathervane Crowning the Cupola ---
  const weathervanePivot = new THREE.Group();
  weathervanePivot.position.set(cupolaX, cupolaBaseY + 1.62, cupolaZ);
  const brassMat = matte(brassGold, 0.32, 0.64);
  // Vertical spindle + cardinal N/S/E/W arms
  addMesh(weathervanePivot, new THREE.CylinderGeometry(0.016, 0.02, 0.54, 6), brassMat, 0, 0.27, 0);
  addMesh(weathervanePivot, new THREE.BoxGeometry(0.38, 0.022, 0.022), brassMat, 0, 0.24, 0);
  addMesh(weathervanePivot, new THREE.BoxGeometry(0.022, 0.022, 0.38), brassMat, 0, 0.24, 0);
  // Turning directional arrow & stylized harvest tail fin
  const vaneArrow = new THREE.Group();
  vaneArrow.position.set(0, 0.46, 0);
  addMesh(vaneArrow, new THREE.BoxGeometry(0.46, 0.026, 0.026), brassMat, 0, 0, 0);
  const arrowTip = addMesh(vaneArrow, new THREE.ConeGeometry(0.06, 0.16, 4), brassMat, 0.26, 0, 0);
  arrowTip.rotation.z = -Math.PI / 2;
  addMesh(vaneArrow, new THREE.BoxGeometry(0.14, 0.11, 0.02), brassMat, -0.22, 0.02, 0);
  weathervanePivot.add(vaneArrow);
  stageGroups[15].add(weathervanePivot);

  // =========================================================================
  // EMBELLISHMENT [0]: Landscape — Autumn Maples, Wheat Sheaves, Pumpkins & Fence
  // =========================================================================
  // Crimson-and-amber autumn maple trees framing the hillside barn
  addSculptedBroadTree(embellishmentGroups[0], -2.42, 0.14, -1.18, crimsonMaple, 1.08, {
    highlightColor: pumpkinOrange,
    trunkColor: 0x5c3e2c,
    leanZ: -0.1,
    seed: 2400,
  });
  addSculptedBroadTree(embellishmentGroups[0], 2.48, 0.14, 0.92, pumpkinOrange, 0.96, {
    highlightColor: harvestGold,
    trunkColor: 0x5c3e2c,
    leanZ: 0.08,
    seed: 2410,
  });

  // Stacked golden wheat sheaves bound with rustic twine
  const addWheatSheaf = (x: number, y: number, z: number, scale: number, seedBase: number) => {
    const sheafGeo = loftProfile(
      [
        { y: 0, rx: 0.22, rz: 0.22 },
        { y: 0.26, rx: 0.13, rz: 0.13 },
        { y: 0.56, rx: 0.26, rz: 0.26 },
        { y: 0.72, rx: 0.18, rz: 0.18 },
      ],
      8,
    );
    const sg = new THREE.Group();
    sg.position.set(x, y, z);
    sg.scale.setScalar(scale);
    addShaded(sg, sheafGeo, harvestGold, { jitter: 0.055, seed: seedBase });
    addShaded(sg, new THREE.TorusGeometry(0.135, 0.022, 5, 10), timberBrown, {
      y: 0.26,
      rx: Math.PI / 2,
      seed: seedBase + 2,
    });
    embellishmentGroups[0].add(sg);
  };
  addWheatSheaf(-2.12, 0.14, 1.32, 0.95, 2420);
  addWheatSheaf(-1.74, 0.14, 1.56, 0.82, 2424);
  addWheatSheaf(2.12, 0.14, -1.52, 0.88, 2428);

  // Sculpted ribbed harvest pumpkins nestled by the porch steps
  const addPumpkin = (
    x: number,
    y: number,
    z: number,
    r: number,
    col: number,
    seedBase: number,
  ) => {
    const ribbed = (a: number) => 1 + 0.12 * Math.cos(a * 8);
    const pGeo = loftProfile(
      [
        { y: 0, rx: r * 0.65, rz: r * 0.65, shape: ribbed },
        { y: r * 0.5, rx: r, rz: r, shape: ribbed },
        { y: r * 1.05, rx: r * 0.94, rz: r * 0.94, shape: ribbed },
        { y: r * 1.4, rx: r * 0.45, rz: r * 0.45, shape: ribbed },
      ],
      16,
    );
    addShaded(embellishmentGroups[0], pGeo, col, { x, y, z, seed: seedBase });
    addShaded(
      embellishmentGroups[0],
      new THREE.CylinderGeometry(0.018, 0.028, r * 0.48, 5),
      0x4b5c34,
      {
        x,
        y: y + r * 1.52,
        z,
        rz: 0.22,
        seed: seedBase + 1,
      },
    );
  };
  addPumpkin(-0.86, 0.14, 2.38, 0.17, pumpkinOrange, 2440);
  addPumpkin(-1.14, 0.14, 2.2, 0.125, harvestGold, 2443);
  addPumpkin(0.84, 0.14, 2.34, 0.16, pumpkinOrange, 2446);
  addPumpkin(1.12, 0.14, 2.18, 0.115, 0xc84e24, 2449);
  addPumpkin(-0.92, 0.61, 1.72, 0.11, pumpkinOrange, 2452);

  // Rustic split-rail timber fence hugging the autumn hillside rim
  const fencePts: [number, number][] = [
    [-2.58, 0.42],
    [-2.42, 1.54],
    [-1.48, 2.48],
    [1.48, 2.48],
    [2.44, 1.66],
  ];
  const addFenceSegment = (a: [number, number], b: [number, number], seedBase: number) => {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    const yaw = Math.atan2(-dz, dx);
    for (const ry of [0.24, 0.44]) {
      addBeveledBlock(
        embellishmentGroups[0],
        len,
        0.055,
        0.055,
        timberBrown,
        (a[0] + b[0]) * 0.5,
        0.14 + ry,
        (a[1] + b[1]) * 0.5,
        { bevel: 0.008, ry: yaw, seed: seedBase + Math.round(ry * 10) },
      );
    }
  };
  fencePts.forEach(([fx, fz], idx) => {
    addBeveledBlock(embellishmentGroups[0], 0.09, 0.62, 0.09, timberBrown, fx, 0.44, fz, {
      bevel: 0.01,
      seed: 2460 + idx,
    });
  });
  addFenceSegment(fencePts[0], fencePts[1], 2470);
  addFenceSegment(fencePts[1], fencePts[2], 2475);
  addFenceSegment(fencePts[3], fencePts[4], 2480);

  // =========================================================================
  // EMBELLISHMENT [1]: Atmospheric Light — Cupola Firelight, Porch Windows & Lantern
  // =========================================================================
  // Glowing golden glass lantern drum inside the octagonal roof cupola
  const cupolaGlowMesh = addMesh(
    embellishmentGroups[1],
    new THREE.CylinderGeometry(0.35, 0.35, 0.52, 8),
    emissiveGlow(hearthGlow, 1.5),
    cupolaX,
    cupolaBaseY + 0.6,
    cupolaZ,
    false,
    false,
  );
  // Warm porch flanking windows illuminating the covered front porch
  for (const wx of [-0.88, 0.88]) {
    addWindow(embellishmentGroups[1], {
      x: wx,
      y: 1.24,
      z: 1.13,
      w: 0.38,
      h: 0.48,
      glowColor: hearthGlow,
      frameColor: creamTrim,
    });
  }
  // Welcoming brass hanging porch lantern over the front steps
  const porchLantern = addGlowingLantern(embellishmentGroups[1], {
    x: 0,
    y: 1.78,
    z: 1.72,
    scale: 0.72,
    style: 'brass',
    color: hearthGlow,
    frameColor: 0x42332a,
    cordLength: 0.14,
    seed: 2495,
  });

  // Soft golden hearth light rays radiating gently from the octagonal cupola
  const cupolaBeamSpec = createVolumetricBeam({
    topRadius: 0.32,
    bottomRadius: 1.35,
    height: 1.9,
    radialSegs: 12,
    color: 0xffcf70,
    opacity: 0.17,
  });
  const cupolaBeam = addMesh(
    embellishmentGroups[1],
    cupolaBeamSpec.geometry,
    cupolaBeamSpec.material,
    cupolaX,
    cupolaBaseY + 0.65,
    cupolaZ,
    false,
    false,
  );

  // =========================================================================
  // EMBELLISHMENT [2]: Living Motion — Drifting Autumn Maple Leaves & Chimney Smoke
  // =========================================================================
  const leavesHandle = addDriftingParticles(embellishmentGroups[2], {
    count: 22,
    kind: 'leaf',
    colors: [crimsonMaple, pumpkinOrange, harvestGold, 0xc74428],
    spread: 3.3,
    minY: 0.45,
    maxY: 4.3,
    size: 0.072,
    seed: 2510,
  });

  // Soft curling cozy hearth chimney smoke puffs rising smoothly from the stone chimney flue
  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0xf4eee6,
    roughness: 0.96,
    metalness: 0,
    transparent: true,
    opacity: 0.62,
    flatShading: true,
  });
  const smokePuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const puffGeo = displaceWatertight(new THREE.IcosahedronGeometry(0.14, 0), {
      ampX: 0.03,
      ampY: 0.025,
      ampZ: 0.03,
      seed: 2530 + i,
    });
    const puff = addMesh(
      embellishmentGroups[2],
      puffGeo,
      smokeMat.clone(),
      1.5,
      4.38 + i * 0.24,
      -0.42,
      false,
      false,
    );
    puff.userData = { offset: i / 6 };
    smokePuffs.push(puff);
  }

  // =========================================================================
  // EMBELLISHMENT [3]: Radiant Crown — Late-Autumn Sunset Clouds & Migrating Birds
  // =========================================================================
  const sunsetClouds = [
    addSculptedCloud(embellishmentGroups[3], -2.65, 4.35, -1.65, 0.78, 0xf7b980, 2560),
    addSculptedCloud(embellishmentGroups[3], 2.7, 4.65, -1.45, 0.7, 0xf2a06b, 2570),
    addSculptedCloud(embellishmentGroups[3], 0.1, 5.25, -2.1, 0.58, 0xfad29e, 2580),
  ];
  const cloudBases = sunsetClouds.map((c) => c.position.clone());

  // V-formation migrating autumn birds gliding gracefully overhead
  const birdsOrbit = addCirclingBirds(embellishmentGroups[3], {
    x: 0,
    y: 4.85,
    z: -0.2,
    count: 5,
    orbitRadius: 2.35,
    color: 0x5c3e2e,
    wingSpan: 0.32,
    seed: 2590,
  });
  // Arrange the 5 birds into a subtle V-formation wedge along the orbit arc
  birdsOrbit.children.forEach((child, idx) => {
    const rank = idx - 2; // -2, -1, 0 (leader), +1, +2
    const arcAngle = -Math.abs(rank) * 0.26;
    const rad = 2.35 + rank * 0.18;
    const by = Math.abs(rank) * 0.06;
    child.position.set(Math.cos(arcAngle) * rad, by, Math.sin(arcAngle) * rad);
    child.rotation.y = -arcAngle;
    (child.userData as { baseY?: number }).baseY = by;
  });

  return {
    root,
    islandGroup,
    blueprintGroup,
    stageGroups,
    embellishmentGroups,
    hearthLight,
    atmosphere,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      // Gentle autumn breeze turning the cupola brass weathervane
      vaneArrow.rotation.y = Math.sin(elapsed * 0.85) * 0.45 + Math.cos(elapsed * 0.42) * 0.25;

      // Cozy porch lantern pendulum sway
      porchLantern.rotation.z = Math.sin(elapsed * 1.9) * 0.07;

      // Warm hearth firelight breathing inside the octagonal cupola
      const cupolaMat = cupolaGlowMesh.material as THREE.MeshStandardMaterial;
      cupolaMat.emissiveIntensity = 1.42 + Math.sin(elapsed * 2.8) * 0.2;
      cupolaBeam.rotation.y = elapsed * 0.1;
      (cupolaBeam.material as THREE.MeshBasicMaterial).opacity =
        0.14 + Math.sin(elapsed * 2.1) * 0.035;

      // Drifting crisp autumn maple leaves tumbling softly downward
      for (const leaf of leavesHandle.particles) {
        const span = 3.85;
        const yPos = 4.3 - ((4.3 - leaf.baseY + elapsed * leaf.speed * 0.36) % span);
        leaf.mesh.position.set(
          leaf.baseX + Math.sin(elapsed * 1.2 + leaf.phase) * 0.28,
          yPos,
          leaf.baseZ + Math.cos(elapsed * 0.95 + leaf.phase) * 0.24,
        );
        leaf.mesh.rotation.set(
          elapsed * leaf.spinSpeed * 0.8,
          elapsed * leaf.spinSpeed,
          Math.sin(elapsed * 1.5 + leaf.phase) * 0.65,
        );
      }

      // Soft curling cozy hearth chimney smoke rising and dissipating smoothly
      smokePuffs.forEach((puff) => {
        const off = (puff.userData as { offset: number }).offset;
        const u = (elapsed * 0.26 + off) % 1;
        puff.position.set(
          1.5 + Math.sin(u * Math.PI * 2 + elapsed * 0.6) * 0.14 + u * 0.36,
          4.34 + u * 1.45,
          -0.42 - u * 0.22 + Math.cos(u * Math.PI * 1.5) * 0.08,
        );
        const s = 0.65 + u * 1.15;
        puff.scale.setScalar(s);
        const mat = puff.material as THREE.MeshStandardMaterial;
        mat.opacity = Math.sin(u * Math.PI) * 0.62;
      });

      // Late-autumn sunset clouds drifting gently
      sunsetClouds.forEach((c, idx) => {
        const b = cloudBases[idx];
        c.position.x = b.x + Math.sin(elapsed * 0.3 + idx * 2.2) * 0.25;
        c.position.y = b.y + Math.cos(elapsed * 0.46 + idx) * 0.07;
      });

      // V-formation migrating birds gliding smoothly across the sunset sky
      birdsOrbit.rotation.y = elapsed * 0.24;
      birdsOrbit.children.forEach((bird) => {
        const d = bird.userData as {
          leftWing?: THREE.Group;
          rightWing?: THREE.Group;
          phase?: number;
          baseY?: number;
        };
        const ph = d.phase ?? 0;
        const flap = Math.sin(elapsed * 5.2 + ph) * 0.36;
        if (d.rightWing) d.rightWing.rotation.z = 0.18 + flap;
        if (d.leftWing) d.leftWing.rotation.z = -0.18 - flap;
        bird.position.y = (d.baseY ?? 0) + Math.sin(elapsed * 2.1 + ph) * 0.08;
      });

      // Calibrated warm hearth firelight
      if (structuralStage < 8 && embellishmentTier < 2) {
        hearthLight.intensity = 0;
      } else {
        const boost = embellishmentTier >= 2 ? 0.38 : 0;
        hearthLight.intensity = Math.min(
          1.8,
          Math.max(0.2, 1.1 + boost + Math.sin(elapsed * 2.9) * 0.16),
        );
      }
    },
  };
}
