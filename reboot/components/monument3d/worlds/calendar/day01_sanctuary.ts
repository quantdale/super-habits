import * as THREE from 'three';
import {
  addArchFacade,
  addBalustrade,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addCarvedStairs,
  addCirclingBirds,
  addDriftingParticles,
  addFlutedColumn,
  addGoldenMotes,
  addMesh,
  addOliveTree,
  addSculptedCloud,
  addSculptedCypress,
  addShaded,
  addTiledPyramidRoof,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * Day 01 — SUNLIT SANCTUARY
 * Mediterranean Limestone Colonnade & Terraced Pavilion with Monument Valley
 * stepped podium, fluted corner columns, pierced pointed arches, cantilevered
 * cypress balcony, wrapping exterior stair, exposed timber framing, terracotta
 * hipped roof, and gilded finial mast.
 */
export function buildDay01Sanctuary(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xf3ede1,
      goldenBg: 0xf7e1c4,
      twilightBg: 0x1e2440,
      darkBg: 0x121628,
      sunColor: 0xfff5e0,
      hemiSky: 0xfff7ec,
      hemiGround: 0xbfa98e,
    },
    {
      color: 0xffbc62,
      intensity: 0,
      distance: 7.5,
      decay: 1.5,
      x: 0,
      y: 1.8,
      z: 0,
    },
  );
  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  // Mediterranean limestone & terracotta architectural palette
  const limestone = 0xf4ede0;
  const limestoneWarm = 0xe6d8c0;
  const travertine = 0xd1be9e;
  const terracotta = 0xcf563a;
  const terracottaDeep = 0x963721;
  const timberDark = 0x5c3f2e;
  const timberWarm = 0x7a553d;
  const cobaltTile = 0x3b63bf;
  const jadeAccent = 0x2d8a63;
  const brass = 0xd9a246;
  const brassMat = matte(brass, 0.4, 0.56);

  // Stratified warm Mediterranean limestone mesa island (top rests cleanly at y = +0.12)
  buildSculptedIsland(islandGroup, {
    topColor: 0xe9dec9,
    rimColor: 0xd6c5aa,
    rockColor: 0xbda98d,
    deepRockColor: 0xa59075,
    radius: 3.3,
    depth: 1.85,
    sides: 11,
    cragginess: 0.21,
    seed: 101,
  });

  // Architectural wireframe blueprint silhouette
  addBlueprintBox(blueprintGroup, 3.48, 0.48, 3.48, 0, 0.36, 0, 0x5c85e6);
  addBlueprintBox(blueprintGroup, 2.28, 2.18, 2.28, 0, 1.68, 0, 0x5c85e6);
  addBlueprintBox(blueprintGroup, 1.3, 0.44, 1.6, 2.04, 1.06, -0.14, 0x5c85e6);
  addBlueprintCone(blueprintGroup, 1.94, 1.2, 4, 0, 3.48, 0, 0x5c85e6, Math.PI / 4);

  // --- STAGE 1 (0): Broad Stepped Limestone Podium & Buttressed Base ---
  addBeveledBlock(stageGroups[0], 3.48, 0.32, 3.48, limestone, 0, 0.28, 0, {
    bevel: 0.04,
    seed: 11,
  });
  for (const [cx, cz] of [
    [-1.6, -1.6],
    [1.6, -1.6],
    [-1.6, 1.6],
    [1.6, 1.6],
  ]) {
    addBeveledBlock(stageGroups[0], 0.36, 0.44, 0.36, limestoneWarm, cx, 0.34, cz, {
      bevel: 0.026,
      seed: 15,
    });
  }
  for (let side = 0; side < 4; side++) {
    const flankG = new THREE.Group();
    flankG.rotation.y = (side * Math.PI) / 2;
    for (const px of [-0.96, 0.96]) {
      addBeveledBlock(flankG, 0.14, 0.28, 0.08, travertine, px, 0.28, 1.75, {
        bevel: 0.01,
        seed: 18 + side,
      });
    }
    stageGroups[0].add(flankG);
  }

  // --- STAGE 2 (1): Upper Stylobate Terrace & Axial Approach Steps ---
  addBeveledBlock(stageGroups[1], 2.94, 0.18, 2.94, limestoneWarm, 0, 0.53, 0, {
    bevel: 0.03,
    seed: 21,
  });
  addCarvedStairs(stageGroups[1], {
    steps: 4,
    width: 1.2,
    totalHeight: 0.5,
    totalDepth: 0.96,
    color: limestone,
    cheekColor: limestoneWarm,
    x: 0,
    y: 0.12,
    z: 2.12,
    seed: 24,
  });

  // --- STAGE 3 (2): Inlaid Mediterranean Compass Mosaic & Courtyard Paving ---
  addShaded(stageGroups[2], new THREE.CylinderGeometry(0.76, 0.8, 0.04, 8), travertine, {
    y: 0.63,
    ry: Math.PI / 8,
    seed: 31,
  });
  addShaded(stageGroups[2], new THREE.CylinderGeometry(0.56, 0.58, 0.048, 8), cobaltTile, {
    y: 0.642,
    ry: Math.PI / 8,
    seed: 32,
  });
  addShaded(stageGroups[2], new THREE.CylinderGeometry(0.36, 0.38, 0.056, 4), terracotta, {
    y: 0.652,
    ry: Math.PI / 4,
    seed: 33,
  });
  addShaded(stageGroups[2], new THREE.CylinderGeometry(0.16, 0.16, 0.064, 4), brass, {
    y: 0.66,
    roughness: 0.4,
    metalness: 0.52,
    seed: 34,
  });
  for (const [sx, sz] of [
    [-0.95, 0],
    [0.95, 0],
    [0, -0.95],
    [0, 0.95],
  ]) {
    addBeveledBlock(stageGroups[2], 0.42, 0.03, 0.42, limestone, sx, 0.635, sz, {
      bevel: 0.006,
      seed: 36,
    });
  }

  // --- STAGE 4 (3): Corner Pedestal Braziers & Colonnade Threshold Curbs ---
  const brazierBowlGeo = loftProfile(
    [
      { y: 0, rx: 0.11, rz: 0.11 },
      { y: 0.14, rx: 0.075, rz: 0.075 },
      { y: 0.29, rx: 0.195, rz: 0.195 },
      { y: 0.35, rx: 0.165, rz: 0.165 },
    ],
    6,
  );
  for (const [bx, bz] of [
    [-1.44, 1.44],
    [1.44, 1.44],
  ]) {
    addShaded(stageGroups[3], brazierBowlGeo.clone(), travertine, {
      x: bx,
      y: 0.56,
      z: bz,
      seed: 41,
    });
    addShaded(stageGroups[3], new THREE.CylinderGeometry(0.135, 0.11, 0.05, 6), 0x3b3029, {
      x: bx,
      y: 0.9,
      z: bz,
      seed: 42,
    });
  }
  for (const [cx, cz] of [
    [-1.04, 0],
    [1.04, 0],
    [0, -1.04],
  ]) {
    addBeveledBlock(
      stageGroups[3],
      cx === 0 ? 1.54 : 0.24,
      0.08,
      cz === 0 ? 1.54 : 0.24,
      travertine,
      cx,
      0.66,
      cz,
      { bevel: 0.012, seed: 45 },
    );
  }

  // --- STAGE 5 (4): Four Sculpted Fluted Corner Columns ---
  const cornerCoords: [number, number][] = [
    [-1.04, -1.04],
    [1.04, -1.04],
    [-1.04, 1.04],
    [1.04, 1.04],
  ];
  cornerCoords.forEach(([px, pz], idx) => {
    addFlutedColumn(stageGroups[4], px, 0.62, pz, {
      height: 1.92,
      radius: 0.158,
      shaftColor: limestone,
      trimColor: limestoneWarm,
      capitalAccent: terracotta,
      seed: 50 + idx * 6,
    });
  });

  // --- STAGE 6 (5): Engaged Flanking Peristyle Pilasters & Corner Plinth Mouldings ---
  for (let side = 0; side < 4; side++) {
    const pilG = new THREE.Group();
    pilG.rotation.y = (side * Math.PI) / 2;
    for (const sx of [-0.74, 0.74]) {
      addBeveledBlock(pilG, 0.14, 1.48, 0.18, limestoneWarm, sx, 1.36, 1.04, {
        bevel: 0.014,
        seed: 60 + side * 3,
      });
      addBeveledBlock(pilG, 0.2, 0.09, 0.24, travertine, sx, 2.1, 1.04, {
        bevel: 0.01,
        seed: 65 + side * 3,
      });
    }
    stageGroups[5].add(pilG);
  }

  // --- STAGE 7 (6): Grand Central Sanctuary Pierced Arch Facades (North & South) ---
  for (const [rotY, dz, sSeed] of [
    [0, 1.04, 70],
    [Math.PI, -1.04, 78],
  ]) {
    addArchFacade(stageGroups[6], {
      x: 0,
      y: 1.38,
      z: dz,
      rotY,
      width: 1.92,
      height: 1.24,
      depth: 0.25,
      archWidth: 1.32,
      archHeight: 0.96,
      style: 'pointed',
      color: limestone,
      archivoltColor: limestoneWarm,
      keystoneColor: cobaltTile,
      seed: sSeed,
    });
  }

  // --- STAGE 8 (7): Side Pierced Arch Facades (East & West) & Groin-Vault Ribs ---
  for (const [rotY, dx, sSeed] of [
    [Math.PI / 2, 1.04, 86],
    [-Math.PI / 2, -1.04, 94],
  ]) {
    addArchFacade(stageGroups[7], {
      x: dx,
      y: 1.38,
      z: 0,
      rotY,
      width: 1.92,
      height: 1.24,
      depth: 0.25,
      archWidth: 1.32,
      archHeight: 0.96,
      style: 'pointed',
      color: limestone,
      archivoltColor: limestoneWarm,
      keystoneColor: jadeAccent,
      seed: sSeed,
    });
  }
  for (const ry of [Math.PI / 4, -Math.PI / 4]) {
    addBeveledBlock(stageGroups[7], 2.52, 0.1, 0.12, travertine, 0, 2.54, 0, {
      bevel: 0.014,
      ry,
      seed: 98,
    });
  }

  // --- STAGE 9 (8): Cantilevered East Garden Balcony & Corbel Brackets ---
  addBeveledBlock(stageGroups[8], 1.34, 0.22, 1.66, limestone, 2.08, 0.94, -0.14, {
    bevel: 0.025,
    seed: 105,
  });
  for (const bz of [-0.56, 0.26]) {
    addBeveledBlock(stageGroups[8], 0.68, 0.36, 0.18, travertine, 1.72, 0.68, bz, {
      bevel: 0.02,
      rz: 0.42,
      seed: 108,
    });
  }
  addBeveledBlock(stageGroups[8], 1.16, 0.08, 1.46, limestoneWarm, 2.08, 1.06, -0.14, {
    bevel: 0.015,
    seed: 110,
  });

  // --- STAGE 10 (9): Carved Stone Balustrades Framing the Garden Balcony ---
  addBalustrade(stageGroups[9], {
    length: 1.28,
    height: 0.28,
    color: limestone,
    trimColor: limestoneWarm,
    x: 2.08,
    y: 1.05,
    z: 0.65,
    posts: 5,
    seed: 114,
  });
  addBalustrade(stageGroups[9], {
    length: 1.58,
    height: 0.28,
    color: limestone,
    trimColor: limestoneWarm,
    x: 2.71,
    y: 1.05,
    z: -0.14,
    rotY: Math.PI / 2,
    posts: 6,
    seed: 118,
  });
  addBalustrade(stageGroups[9], {
    length: 1.28,
    height: 0.28,
    color: limestone,
    trimColor: limestoneWarm,
    x: 2.08,
    y: 1.05,
    z: -0.93,
    posts: 5,
    seed: 122,
  });

  // --- STAGE 11 (10): Wrapping Monument Valley Exterior Stairway (Lower Flight + Landing) ---
  addCarvedStairs(stageGroups[10], {
    steps: 7,
    width: 0.64,
    totalHeight: 1.52,
    totalDepth: 1.66,
    color: limestone,
    cheekColor: limestoneWarm,
    x: -1.82,
    y: 0.44,
    z: 0.16,
    seed: 130,
  });
  addBeveledBlock(stageGroups[10], 0.8, 0.22, 0.8, limestoneWarm, -1.82, 1.94, -0.84, {
    bevel: 0.025,
    seed: 132,
  });
  addBeveledBlock(stageGroups[10], 0.18, 0.44, 0.18, limestone, -2.11, 2.25, -1.13, {
    bevel: 0.015,
    seed: 134,
  });
  addShaded(stageGroups[10], new THREE.OctahedronGeometry(0.105, 0), terracotta, {
    x: -2.11,
    y: 2.54,
    z: -1.13,
    seed: 135,
  });

  // --- STAGE 12 (11): Upper Return Stair Flight, Entablature & Dentil Frieze ---
  addCarvedStairs(stageGroups[11], {
    steps: 4,
    width: 0.56,
    totalHeight: 0.84,
    totalDepth: 0.96,
    color: limestone,
    cheekColor: limestoneWarm,
    x: -1.25,
    y: 1.98,
    z: -0.94,
    rotY: Math.PI / 2,
    seed: 138,
  });
  addBeveledBlock(stageGroups[11], 2.56, 0.16, 2.56, limestoneWarm, 0, 2.68, 0, {
    bevel: 0.024,
    seed: 140,
  });
  addBeveledBlock(stageGroups[11], 2.72, 0.14, 2.72, limestone, 0, 2.82, 0, {
    bevel: 0.024,
    seed: 141,
  });
  for (let side = 0; side < 4; side++) {
    const dentilG = new THREE.Group();
    dentilG.rotation.y = (side * Math.PI) / 2;
    for (let k = -3; k <= 3; k++) {
      addBeveledBlock(dentilG, 0.12, 0.1, 0.1, travertine, k * 0.34, 2.64, 1.3, {
        bevel: 0.01,
        seed: 145 + k,
      });
    }
    stageGroups[11].add(dentilG);
  }

  // --- STAGE 13 (12): Exposed Timber Roof Framing, Eaves Rafters & Tie Beams ---
  addBeveledBlock(stageGroups[12], 2.76, 0.1, 2.76, timberDark, 0, 2.93, 0, {
    bevel: 0.014,
    seed: 150,
  });
  for (const ry of [0, Math.PI / 2]) {
    addBeveledBlock(stageGroups[12], 2.64, 0.12, 0.14, timberWarm, 0, 2.92, 0, {
      bevel: 0.012,
      ry,
      seed: 152,
    });
  }
  for (let side = 0; side < 4; side++) {
    const rafterG = new THREE.Group();
    rafterG.rotation.y = (side * Math.PI) / 2;
    for (let r = -3; r <= 3; r++) {
      addBeveledBlock(rafterG, 0.065, 0.075, 0.36, timberWarm, r * 0.36, 2.91, 1.36, {
        bevel: 0.008,
        seed: 156 + r,
      });
    }
    stageGroups[12].add(rafterG);
  }

  // --- STAGE 14 (13): Sculpted Terracotta Hipped Pavilion Roof ---
  addTiledPyramidRoof(stageGroups[13], {
    x: 0,
    y: 2.96,
    z: 0,
    width: 2.72,
    height: 1.22,
    roofColor: terracotta,
    fasciaColor: terracottaDeep,
    ridgeColor: limestoneWarm,
    seed: 162,
  });

  // --- STAGE 15 (14): Ornate Suspended Sanctuary Hearth Lantern & Roof Antefixes ---
  addMesh(stageGroups[14], new THREE.CylinderGeometry(0.02, 0.02, 0.84, 6), brassMat, 0, 2.34, 0);
  const hearthLantern = new THREE.Group();
  hearthLantern.position.set(0, 1.76, 0);
  addMesh(
    hearthLantern,
    new THREE.OctahedronGeometry(0.22, 0),
    emissiveGlow(0xffcb66, 1.25),
    0,
    0,
    0,
    false,
    false,
  );
  addMesh(hearthLantern, new THREE.CylinderGeometry(0.16, 0.22, 0.06, 6), brassMat, 0, 0.18, 0);
  addMesh(hearthLantern, new THREE.CylinderGeometry(0.18, 0.1, 0.07, 6), brassMat, 0, -0.18, 0);
  const eqRing = addMesh(
    hearthLantern,
    new THREE.TorusGeometry(0.26, 0.016, 5, 12),
    brassMat,
    0,
    0,
    0,
  );
  eqRing.rotation.x = Math.PI / 2;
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
  stageGroups[14].add(hearthLantern);
  // Four terracotta corner antefix ornaments on the eaves
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    addShaded(stageGroups[14], new THREE.OctahedronGeometry(0.085, 0), limestoneWarm, {
      x: Math.sin(a) * 1.92,
      y: 3.12,
      z: Math.cos(a) * 1.92,
      seed: 170 + i,
    });
  }

  // --- STAGE 16 (15): Gilded Finial Crown & Brass Pennant Mast ---
  addShaded(stageGroups[15], new THREE.CylinderGeometry(0.16, 0.22, 0.1, 8), brass, {
    y: 4.24,
    roughness: 0.38,
    metalness: 0.56,
    seed: 176,
  });
  addMesh(stageGroups[15], new THREE.CylinderGeometry(0.028, 0.042, 1.02, 6), brassMat, 0, 4.74, 0);
  addMesh(stageGroups[15], new THREE.OctahedronGeometry(0.095, 0), brassMat, 0, 4.44, 0);
  addMesh(stageGroups[15], new THREE.OctahedronGeometry(0.068, 0), brassMat, 0, 5.28, 0);

  // =========================================================================
  // EMBELLISHMENT [0]: Landscape — Sculpted Cypress Spires, Olive Urns & Bench
  // =========================================================================
  addBeveledBlock(embellishmentGroups[0], 1.12, 0.1, 1.42, 0x3b8a60, 2.08, 1.12, -0.14, {
    bevel: 0.02,
    seed: 180,
  });
  addSculptedCypress(embellishmentGroups[0], 2.34, 1.15, -0.52, 1.04, 0x2f8258, 185);
  addSculptedCypress(embellishmentGroups[0], 2.22, 1.15, 0.32, 0.78, 0x43996c, 190);
  addSculptedCypress(embellishmentGroups[0], -1.94, 0.12, -1.62, 1.06, 0x29754f, 195);
  addOliveTree(embellishmentGroups[0], -2.18, 0.12, 1.44, {
    scale: 0.78,
    rotY: 0.6,
    seed: 200,
  });

  // Carved stone meditation bench on the balcony
  addBeveledBlock(embellishmentGroups[0], 0.64, 0.08, 0.26, limestoneWarm, 1.68, 1.32, 0.05, {
    bevel: 0.014,
    seed: 205,
  });
  for (const bx of [1.46, 1.9]) {
    addBeveledBlock(embellishmentGroups[0], 0.09, 0.16, 0.22, travertine, bx, 1.22, 0.05, {
      bevel: 0.01,
      seed: 206,
    });
  }

  // Sculpted terracotta olive amphora urns
  const urnGeo = loftProfile(
    [
      { y: 0, rx: 0.075, rz: 0.075 },
      { y: 0.14, rx: 0.145, rz: 0.145 },
      { y: 0.26, rx: 0.082, rz: 0.082 },
      { y: 0.33, rx: 0.115, rz: 0.115 },
    ],
    7,
  );
  for (const [ux, uy, uz, uSeed] of [
    [1.64, 1.15, -0.68, 210],
    [-0.92, 0.62, 1.48, 214],
    [0.92, 0.62, 1.48, 218],
  ]) {
    addShaded(embellishmentGroups[0], urnGeo.clone(), terracotta, {
      x: ux,
      y: uy,
      z: uz,
      seed: uSeed,
    });
    addShaded(embellishmentGroups[0], new THREE.DodecahedronGeometry(0.11, 0), 0x6f8f66, {
      x: ux,
      y: uy + 0.38,
      z: uz,
      seed: uSeed + 1,
    });
  }

  // =========================================================================
  // EMBELLISHMENT [1]: Atmospheric Light — Volumetric Sun-Rays & Glowing Braziers
  // =========================================================================
  const beam1 = createVolumetricBeam({
    topRadius: 0.24,
    bottomRadius: 1.1,
    height: 2.22,
    radialSegs: 12,
    color: 0xffe090,
    opacity: 0.2,
  });
  const ray1 = addMesh(
    embellishmentGroups[1],
    beam1.geometry,
    beam1.material,
    0,
    1.7,
    0,
    false,
    false,
  );
  const beam2 = createVolumetricBeam({
    topRadius: 0.16,
    bottomRadius: 0.74,
    height: 1.96,
    radialSegs: 10,
    color: 0xffc864,
    opacity: 0.15,
  });
  const ray2 = addMesh(
    embellishmentGroups[1],
    beam2.geometry,
    beam2.material,
    0.16,
    1.62,
    0.12,
    false,
    false,
  );
  ray2.rotation.z = -0.18;

  const flames: THREE.Mesh[] = [];
  for (const bx of [-1.44, 1.44]) {
    const fl = addMesh(
      embellishmentGroups[1],
      new THREE.OctahedronGeometry(0.12, 0),
      emissiveGlow(0xff9647, 1.35),
      bx,
      1.01,
      1.44,
      false,
      false,
    );
    fl.scale.set(0.8, 1.48, 0.8);
    flames.push(fl);
  }

  // =========================================================================
  // EMBELLISHMENT [2]: Living Motion — Fluttering Pennant & Warm Ember Wisps
  // =========================================================================
  const pennantGroup = new THREE.Group();
  pennantGroup.position.set(0, 5.04, 0);
  const flagMat = matte(terracotta, 0.78, 0.04);
  addMesh(pennantGroup, new THREE.BoxGeometry(0.4, 0.24, 0.03), flagMat, 0.2, 0, 0);
  const flagTail = new THREE.Group();
  flagTail.position.set(0.4, 0, 0);
  const tailGeo = new THREE.ConeGeometry(0.14, 0.44, 3);
  tailGeo.rotateZ(-Math.PI / 2);
  tailGeo.translate(0.22, 0, 0);
  addMesh(flagTail, tailGeo, flagMat, 0, 0, 0);
  pennantGroup.add(flagTail);
  embellishmentGroups[2].add(pennantGroup);

  const embers = addDriftingParticles(embellishmentGroups[2], {
    count: 14,
    kind: 'mote',
    colors: [0xffb74d, 0xff8a3d, 0xffe082],
    spread: 2.3,
    minY: 1.0,
    maxY: 3.8,
    size: 0.052,
    seed: 240,
  });

  // =========================================================================
  // EMBELLISHMENT [3]: Radiant Crown — Gouache Clouds, Golden Motes & Swallows
  // =========================================================================
  const cloudSpecs = [
    { x: -2.85, y: 3.75, z: -1.45, s: 0.82, seed: 250 },
    { x: 2.95, y: 4.15, z: -1.1, s: 0.68, seed: 260 },
    { x: 2.25, y: 3.05, z: 2.1, s: 0.54, seed: 270 },
  ];
  const clouds = cloudSpecs.map((c) => {
    const cg = addSculptedCloud(embellishmentGroups[3], c.x, c.y, c.z, c.s, 0xfaf6ef, c.seed);
    cg.userData = { baseX: c.x, baseY: c.y };
    return cg;
  });
  const motes = addGoldenMotes(embellishmentGroups[3], 16, 0xffe08a, 3.2, 0.8, 4.9);
  const swallows = addCirclingBirds(embellishmentGroups[3], {
    y: 4.55,
    count: 5,
    orbitRadius: 2.65,
    color: 0x3b4866,
    wingSpan: 0.28,
    seed: 280,
  });

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      hearthLantern.rotation.y = elapsed * 0.72;
      hearthLantern.position.y = 1.76 + Math.sin(elapsed * 2.1) * 0.045;

      flames.forEach((f, i) => {
        f.scale.set(0.8, 1.32 + Math.sin(elapsed * 6.4 + i * 2.1) * 0.24, 0.8);
        f.rotation.y = elapsed * 2.1 + i;
      });

      pennantGroup.rotation.y = Math.sin(elapsed * 2.6) * 0.26;
      flagTail.rotation.y = Math.sin(elapsed * 4.3 - 0.8) * 0.28;

      ray1.rotation.y = elapsed * 0.12;
      (ray1.material as THREE.MeshBasicMaterial).opacity = 0.16 + Math.sin(elapsed * 1.5) * 0.04;
      (ray2.material as THREE.MeshBasicMaterial).opacity = 0.12 + Math.cos(elapsed * 1.8) * 0.03;

      embers.particles.forEach((p) => {
        const span = 2.8;
        const rise = ((elapsed * p.speed * 0.42 + p.phase) % span) / span;
        p.mesh.position.x = p.baseX + Math.sin(elapsed * 1.3 + p.phase) * 0.18;
        p.mesh.position.y = 1.0 + rise * span;
        p.mesh.position.z = p.baseZ + Math.cos(elapsed * 1.1 + p.phase) * 0.18;
        p.mesh.rotation.y = elapsed * p.spinSpeed;
      });

      clouds.forEach((c, idx) => {
        const d = c.userData as { baseX: number; baseY: number };
        c.position.x = d.baseX + Math.sin(elapsed * 0.34 + idx * 2.1) * 0.22;
        c.position.y = d.baseY + Math.cos(elapsed * 0.48 + idx) * 0.08;
      });

      motes.forEach((m) => {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(elapsed * d.speed + d.phase) * 0.24;
        m.rotation.y = elapsed * 1.3 + d.phase;
      });

      swallows.rotation.y = elapsed * 0.46;
      swallows.children.forEach((bird) => {
        const ud = bird.userData as {
          leftWing: THREE.Group;
          rightWing: THREE.Group;
          phase: number;
          baseY: number;
        };
        const flap = Math.sin(elapsed * 6.8 + ud.phase) * 0.42;
        ud.leftWing.rotation.z = -0.18 - flap;
        ud.rightWing.rotation.z = 0.18 + flap;
        bird.position.y = ud.baseY + Math.sin(elapsed * 1.9 + ud.phase) * 0.12;
      });

      if (embellishmentTier >= 2) {
        hearthLight.intensity = 1.2 + Math.sin(elapsed * 2.8) * 0.18;
      } else if (structuralStage >= 14) {
        hearthLight.intensity = 0.45 + Math.sin(elapsed * 2.2) * 0.05;
      } else if (structuralStage >= 8) {
        hearthLight.intensity = 0.24 + Math.sin(elapsed * 2.0) * 0.04;
      } else {
        hearthLight.intensity = 0;
      }
    },
  };
}
