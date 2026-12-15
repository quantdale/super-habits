import * as THREE from 'three';
import {
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addBoat,
  addCarvedStairs,
  addCirclingBirds,
  addDriftingParticles,
  addGabledRoof,
  addMesh,
  addRibbedDome,
  addSculptedCloud,
  addSculptedPine,
  addShaded,
  addWindow,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { displaceWatertight, loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * Day 06 — Coastal Lighthouse
 * Maritime Sea-Stack Beacon & Keeper's Cottage: basalt crag in a faceted teal cove,
 * timber jetty pier, cream-and-crimson tapered tower, slate-gabled stone cottage,
 * cantilevered iron watch-deck, Fresnel lantern room, patina copper cupola & sweeping beacon.
 */
export function buildDay06Lighthouse(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xdfeef7,
      goldenBg: 0xf7dec6,
      twilightBg: 0x15233a,
      darkBg: 0x0d1628,
      sunColor: 0xfff7ea,
      hemiSky: 0xdcf1ff,
      hemiGround: 0x266c85,
    },
    {
      color: 0xffd272,
      intensity: 0,
      distance: 8.2,
      decay: 1.5,
      x: 0.2,
      y: 3.65,
      z: 0.25,
    },
  );

  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  // Curated coastal mineral palette
  const seaTeal = 0x228ba6;
  const basalt = 0x465164;
  const basaltDark = 0x333c4c;
  const turfGreen = 0x4b8760;
  const cream = 0xf6efe2;
  const crimson = 0xcb4935;
  const slate = 0x364355;
  const iron = 0x263040;
  const wood = 0x7c553b;
  const woodDark = 0x593c29;
  const copper = 0x2b8b72;
  const brass = 0xdba744;
  const shutterBlue = 0x3b6796;
  const cottageRoof = 0x435368;

  const lx = -0.28;
  const lz = -0.24;

  // --- ISLAND: Faceted Teal Cove Basin & Jagged Basalt Sea-Stack ---
  const seaGeo = loftProfile(
    [
      { y: -0.58, rx: 3.05, rz: 3.0 },
      { y: -0.24, rx: 3.55, rz: 3.48 },
      { y: -0.1, rx: 3.48, rz: 3.42 },
    ],
    12,
    { angleOffset: 0.22 },
  );
  const seaDisc = addShaded(islandGroup, seaGeo, seaTeal, {
    roughness: 0.52,
    metalness: 0.14,
    jitter: 0.032,
    aoBottom: 0.18,
    seed: 601,
  });

  // Animated sea-foam surf ring embracing the basalt cliff base
  const foamMat = new THREE.MeshBasicMaterial({
    color: 0xeaf8fc,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const foamRing = addMesh(
    islandGroup,
    new THREE.RingGeometry(2.26, 2.54, 14),
    foamMat,
    -0.18,
    -0.08,
    -0.16,
    false,
    false,
  );
  foamRing.rotation.x = -Math.PI / 2;

  // Sculpted jagged basalt sea-stack rising cleanly to y = 0.86
  const cliffGeo = loftProfile(
    [
      { y: -0.46, rx: 2.58, rz: 2.48 },
      { y: 0.04, rx: 2.42, rz: 2.34 },
      { y: 0.48, rx: 2.12, rz: 2.06 },
      { y: 0.84, rx: 1.96, rz: 1.92 },
    ],
    10,
    { angleOffset: 0.3 },
  );
  displaceWatertight(cliffGeo, {
    radialAmp: 0.25,
    ampY: 0.06,
    seed: 604,
    mask: (_x, y) => (y > 0.76 ? 0.16 : 1),
  });
  addShaded(islandGroup, cliffGeo, basalt, {
    x: -0.18,
    z: -0.16,
    jitter: 0.065,
    aoBottom: 0.22,
    seed: 605,
  });

  // Coastal meadow turf crown cap (top cleanly at y = 0.98)
  const turfGeo = loftProfile(
    [
      { y: 0.8, rx: 1.98, rz: 1.94 },
      { y: 0.92, rx: 2.02, rz: 1.98 },
      { y: 0.98, rx: 1.9, rz: 1.86 },
    ],
    10,
    { angleOffset: 0.3 },
  );
  displaceWatertight(turfGeo, { radialAmp: 0.14, ampY: 0, seed: 608 });
  addShaded(islandGroup, turfGeo, turfGreen, {
    x: -0.18,
    z: -0.16,
    jitter: 0.038,
    seed: 609,
  });

  // Secondary offshore basalt sea-skerries
  for (const [rx, rz, sz, seed] of [
    [-2.42, 1.48, 0.4, 612],
    [2.52, -1.62, 0.34, 615],
    [-2.18, -1.78, 0.28, 618],
  ]) {
    const skerry = displaceWatertight(new THREE.DodecahedronGeometry(sz, 0), {
      ampX: sz * 0.3,
      ampY: sz * 0.24,
      ampZ: sz * 0.3,
      seed,
    });
    const m = addShaded(islandGroup, skerry, basaltDark, {
      x: rx,
      y: -0.05,
      z: rz,
      jitter: 0.06,
      seed: seed + 1,
    });
    m.scale.y = 0.72;
  }

  // --- BLUEPRINT: Custom Architectural Wireframe ---
  addBlueprintCylinder(blueprintGroup, 0.58, 0.98, 2.7, 8, lx, 2.34, lz, 0x2699b5);
  addBlueprintCylinder(blueprintGroup, 0.54, 0.54, 0.64, 8, lx, 4.02, lz, 0x2699b5);
  addBlueprintCone(blueprintGroup, 0.64, 0.68, 8, lx, 4.7, lz, 0x2699b5);
  addBlueprintBox(blueprintGroup, 1.18, 0.76, 0.94, 0.84, 1.36, 0.26, 0x2699b5);
  addBlueprintBox(blueprintGroup, 0.94, 0.22, 1.84, 1.68, 0.08, 1.18, 0x2699b5);

  // =========================================================================
  // STAGES 0..3 — FOUNDATION, SEAWALL, JETTY PIER & CLIFF STEPS
  // =========================================================================

  // Stage 0: Curved ashlar basalt seawall & retaining cliff buttresses
  for (let i = 0; i < 6; i++) {
    const a = 0.42 + i * 0.42;
    addBeveledBlock(
      stageGroups[0],
      0.44,
      0.28,
      0.16,
      0x6b7485,
      -0.18 + Math.cos(a) * 1.68,
      1.08,
      -0.16 + Math.sin(a) * 1.68,
      { bevel: 0.016, ry: -a + Math.PI / 2, seed: 620 + i },
    );
  }
  // Sea-facing stone breakwater apron below cliff
  for (let i = 0; i < 3; i++) {
    const a = -0.35 + i * 0.48;
    addBeveledBlock(
      stageGroups[0],
      0.56,
      0.44,
      0.34,
      basaltDark,
      -0.18 + Math.cos(a) * 2.15,
      0.16,
      -0.16 + Math.sin(a) * 2.15,
      { bevel: 0.025, ry: -a + Math.PI / 2, seed: 628 + i },
    );
  }

  // Stage 1: Planked timber jetty pier, submerged pilings & mooring bollard
  addBeveledBlock(stageGroups[1], 0.88, 0.075, 1.84, woodDark, 1.68, 0.03, 1.18, { seed: 632 });
  for (let i = 0; i < 9; i++) {
    addBeveledBlock(stageGroups[1], 0.94, 0.045, 0.17, wood, 1.68, 0.085, 0.38 + i * 0.2, {
      bevel: 0.008,
      seed: 635 + i,
    });
  }
  for (const pz of [0.42, 1.16, 1.92]) {
    for (const px of [1.3, 2.06]) {
      addShaded(stageGroups[1], new THREE.CylinderGeometry(0.062, 0.074, 0.64, 6), woodDark, {
        x: px,
        y: -0.08,
        z: pz,
        seed: 646,
      });
    }
  }
  addShaded(stageGroups[1], new THREE.CylinderGeometry(0.056, 0.068, 0.2, 6), iron, {
    x: 2.0,
    y: 0.2,
    z: 0.72,
    seed: 648,
  });
  addMesh(
    stageGroups[1],
    new THREE.TorusGeometry(0.076, 0.018, 4, 8),
    matte(0xc4a474, 0.9, 0.02),
    2.0,
    0.135,
    0.72,
  ).rotation.x = Math.PI / 2;

  // Stage 2: Carved stone cliff steps climbing from pier up to the cottage yard
  addCarvedStairs(stageGroups[2], {
    steps: 6,
    width: 0.56,
    totalHeight: 0.94,
    totalDepth: 0.98,
    color: 0x7a8494,
    cheekColor: basaltDark,
    x: 1.52,
    y: 0.08,
    z: 0.24,
    rotY: -Math.PI / 2,
    seed: 652,
  });
  // Flagstone arrival terrace
  addBeveledBlock(stageGroups[2], 0.72, 0.06, 0.68, 0x858f9e, 0.82, 0.99, 0.86, {
    bevel: 0.01,
    seed: 655,
  });

  // Stage 3: Battered octagonal lighthouse masonry collar & keeper's cottage footing pad
  addShaded(stageGroups[3], new THREE.CylinderGeometry(1.0, 1.14, 0.28, 8), slate, {
    x: lx,
    y: 1.08,
    z: lz,
    ry: Math.PI / 8,
    seed: 658,
  });
  addBeveledBlock(stageGroups[3], 1.26, 0.14, 1.02, slate, 0.84, 1.02, 0.26, {
    bevel: 0.016,
    seed: 659,
  });

  // =========================================================================
  // STAGES 4..7 — PRIMARY TOWER DRUMS & KEEPER'S COTTAGE SHELL
  // =========================================================================

  // Stage 4: Lower cream octagonal tower drum & pedimented stone doorway vestibule
  addShaded(stageGroups[4], new THREE.CylinderGeometry(0.84, 0.98, 0.74, 8), cream, {
    x: lx,
    y: 1.56,
    z: lz,
    ry: Math.PI / 8,
    seed: 662,
  });
  addBeveledBlock(stageGroups[4], 0.46, 0.6, 0.24, slate, lx, 1.42, lz + 0.86, {
    bevel: 0.02,
    seed: 663,
  });
  addShaded(stageGroups[4], new THREE.ConeGeometry(0.34, 0.2, 4), slate, {
    x: lx,
    y: 1.82,
    z: lz + 0.88,
    ry: Math.PI / 4,
    seed: 664,
  });
  addBeveledBlock(stageGroups[4], 0.3, 0.48, 0.14, wood, lx, 1.37, lz + 0.93, {
    bevel: 0.012,
    seed: 665,
  });

  // Stage 5: First bold crimson stripe band, slate stringcourse collar & brass porthole frame
  addShaded(stageGroups[5], new THREE.CylinderGeometry(0.865, 0.88, 0.075, 8), slate, {
    x: lx,
    y: 1.94,
    z: lz,
    ry: Math.PI / 8,
    seed: 668,
  });
  addShaded(stageGroups[5], new THREE.CylinderGeometry(0.76, 0.84, 0.58, 8), crimson, {
    x: lx,
    y: 2.24,
    z: lz,
    ry: Math.PI / 8,
    seed: 669,
  });
  const portholeRing = addMesh(
    stageGroups[5],
    new THREE.TorusGeometry(0.115, 0.022, 5, 10),
    matte(brass, 0.4, 0.56),
    lx,
    2.24,
    lz + 0.8,
  );
  portholeRing.rotation.y = 0;

  // Stage 6: Keeper's stone cottage walls with corner quoins & wooden doorway
  addBeveledBlock(stageGroups[6], 1.18, 0.72, 0.94, cream, 0.84, 1.42, 0.26, {
    bevel: 0.022,
    seed: 672,
  });
  // Stone corner quoin accents
  for (const [qx, qz] of [
    [0.27, 0.71],
    [1.41, 0.71],
    [1.41, -0.19],
    [0.27, -0.19],
  ]) {
    addBeveledBlock(stageGroups[6], 0.1, 0.68, 0.1, 0xd8cfc0, qx, 1.42, qz, {
      bevel: 0.01,
      seed: 674,
    });
  }
  addBeveledBlock(stageGroups[6], 0.24, 0.42, 0.08, wood, 0.52, 1.28, 0.73, {
    bevel: 0.01,
    seed: 676,
  });

  // Stage 7: Cottage shutters, framed window surrounds & low coastal yard wall
  for (const sx of [0.8, 1.18]) {
    addBeveledBlock(stageGroups[7], 0.08, 0.28, 0.045, shutterBlue, sx, 1.44, 0.74, {
      bevel: 0.006,
      seed: 680,
    });
  }
  for (const sz of [0.06, 0.46]) {
    addBeveledBlock(stageGroups[7], 0.045, 0.28, 0.08, shutterBlue, 1.44, 1.44, sz, {
      bevel: 0.006,
      seed: 682,
    });
  }
  // Low stone yard boundary wall behind cottage
  addBeveledBlock(stageGroups[7], 0.92, 0.24, 0.14, 0x6f798a, 0.82, 1.1, -0.62, {
    bevel: 0.015,
    seed: 684,
  });

  // =========================================================================
  // STAGES 8..11 — UPPER SHAFT, COTTAGE ROOF & CHIMNEY, IRON CATWALK
  // =========================================================================

  // Stage 8: Upper cream lighthouse drum & recessed stair slit windows
  addShaded(stageGroups[8], new THREE.CylinderGeometry(0.67, 0.76, 0.66, 8), cream, {
    x: lx,
    y: 2.84,
    z: lz,
    ry: Math.PI / 8,
    seed: 688,
  });
  for (const ang of [Math.PI * 0.25, Math.PI * 1.15]) {
    addBeveledBlock(
      stageGroups[8],
      0.11,
      0.24,
      0.06,
      iron,
      lx + Math.sin(ang) * 0.71,
      2.86,
      lz + Math.cos(ang) * 0.71,
      { ry: ang, seed: 690 },
    );
  }

  // Stage 9: Top crimson octagonal band & upper stone collar
  addShaded(stageGroups[9], new THREE.CylinderGeometry(0.6, 0.67, 0.56, 8), crimson, {
    x: lx,
    y: 3.42,
    z: lz,
    ry: Math.PI / 8,
    seed: 694,
  });
  addShaded(stageGroups[9], new THREE.CylinderGeometry(0.66, 0.62, 0.08, 8), slate, {
    x: lx,
    y: 3.72,
    z: lz,
    ry: Math.PI / 8,
    seed: 695,
  });

  // Stage 10: Keeper's cottage slate gabled roof & stone hearth chimney
  addGabledRoof(stageGroups[10], {
    x: 0.84,
    y: 1.76,
    z: 0.26,
    width: 1.0,
    depth: 1.24,
    height: 0.56,
    roofColor: cottageRoof,
    bargeColor: woodDark,
    wallFillColor: cream,
    rotY: Math.PI / 2,
    seed: 698,
  });
  addBeveledBlock(stageGroups[10], 0.22, 0.64, 0.22, slate, 1.2, 2.08, -0.02, {
    bevel: 0.015,
    seed: 700,
  });
  addBeveledBlock(stageGroups[10], 0.29, 0.085, 0.29, basaltDark, 1.2, 2.42, -0.02, {
    bevel: 0.01,
    seed: 701,
  });

  // Stage 11: Flaring stone corbel brackets & cantilevered octagonal iron watch-deck catwalk
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    addBeveledBlock(
      stageGroups[11],
      0.1,
      0.24,
      0.2,
      slate,
      lx + Math.cos(a) * 0.68,
      3.62,
      lz + Math.sin(a) * 0.68,
      { ry: -a + Math.PI / 2, seed: 704 + i },
    );
  }
  addShaded(stageGroups[11], new THREE.CylinderGeometry(0.9, 0.78, 0.14, 8), slate, {
    x: lx,
    y: 3.76,
    z: lz,
    ry: Math.PI / 8,
    seed: 713,
  });
  const railMat = matte(iron, 0.62, 0.38);
  addMesh(
    stageGroups[11],
    new THREE.TorusGeometry(0.82, 0.022, 5, 8),
    railMat,
    lx,
    4.06,
    lz,
  ).rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addMesh(
      stageGroups[11],
      new THREE.CylinderGeometry(0.02, 0.02, 0.28, 4),
      railMat,
      lx + Math.cos(a) * 0.82,
      3.92,
      lz + Math.sin(a) * 0.82,
    );
  }

  // =========================================================================
  // STAGES 12..15 — LANTERN ROOM, FRESNEL LENS, COPPER CUPOLA & FINIAL
  // =========================================================================

  // Stage 12: Faceted octagonal glass lantern room & wrought-iron mullion cage
  addShaded(stageGroups[12], new THREE.CylinderGeometry(0.54, 0.56, 0.16, 8), slate, {
    x: lx,
    y: 3.9,
    z: lz,
    ry: Math.PI / 8,
    seed: 718,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xd6eff7,
    transparent: true,
    opacity: 0.42,
    roughness: 0.2,
    metalness: 0.12,
    flatShading: true,
  });
  addMesh(
    stageGroups[12],
    new THREE.CylinderGeometry(0.5, 0.51, 0.56, 8),
    glassMat,
    lx,
    4.22,
    lz,
    false,
    false,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    addMesh(
      stageGroups[12],
      new THREE.BoxGeometry(0.038, 0.62, 0.038),
      railMat,
      lx + Math.cos(a) * 0.52,
      4.22,
      lz + Math.sin(a) * 0.52,
    );
  }
  addShaded(stageGroups[12], new THREE.CylinderGeometry(0.58, 0.56, 0.08, 8), slate, {
    x: lx,
    y: 4.54,
    z: lz,
    ry: Math.PI / 8,
    seed: 720,
  });

  // Stage 13: Sculpted brass Fresnel dioptric lens apparatus inside the lantern room
  const brassMat = matte(brass, 0.36, 0.62);
  addShaded(stageGroups[13], new THREE.CylinderGeometry(0.32, 0.36, 0.42, 8), brass, {
    x: lx,
    y: 4.22,
    z: lz,
    roughness: 0.34,
    metalness: 0.58,
    seed: 724,
  });
  for (const ringY of [4.08, 4.22, 4.36]) {
    addMesh(
      stageGroups[13],
      new THREE.TorusGeometry(0.36, 0.022, 4, 8),
      brassMat,
      lx,
      ringY,
      lz,
    ).rotation.x = Math.PI / 2;
  }

  // Stage 14: Patina-copper ribbed cupola dome with brass standing seams
  addRibbedDome(stageGroups[14], {
    x: lx,
    y: 4.56,
    z: lz,
    radius: 0.62,
    height: 0.64,
    drumHeight: 0.08,
    style: 'hemisphere',
    domeColor: copper,
    ribColor: brass,
    drumColor: slate,
    ribs: 8,
    segs: 8,
    finial: 'none',
    roughness: 0.58,
    metalness: 0.28,
    seed: 728,
  });

  // Stage 15: Brass ventilator orb, finial spire, compass weathervane & pier post standard
  addMesh(stageGroups[15], new THREE.OctahedronGeometry(0.11, 0), brassMat, lx, 5.34, lz);
  addMesh(stageGroups[15], new THREE.CylinderGeometry(0.02, 0.032, 0.46, 5), brassMat, lx, 5.6, lz);
  // Weathervane crossbar arrow
  addBeveledBlock(stageGroups[15], 0.38, 0.028, 0.028, brass, lx, 5.64, lz, {
    bevel: 0.004,
    roughness: 0.36,
    metalness: 0.6,
    seed: 734,
  });
  // Pier harbor lamp post iron standard
  addShaded(stageGroups[15], new THREE.CylinderGeometry(0.024, 0.034, 0.72, 5), iron, {
    x: 2.04,
    y: 0.46,
    z: 1.92,
    seed: 736,
  });

  // =========================================================================
  // EMBELLISHMENT [0] — LANDSCAPE: SAILBOAT, SEA-GRASS, PINES & HARBOR CARGO
  // =========================================================================
  const boat = addBoat(embellishmentGroups[0], {
    x: 2.66,
    y: -0.06,
    z: 0.42,
    rotY: -1.15,
    length: 1.12,
    style: 'sailboat',
    hullColor: shutterBlue,
    trimColor: cream,
    sailColor: 0xfaf3e6,
    seed: 740,
  });
  // Windswept coastal pines on leeward cliff edge
  addSculptedPine(embellishmentGroups[0], -1.36, 0.96, 0.56, 0.72, 0x267550, 745);
  addSculptedPine(embellishmentGroups[0], -1.24, 0.96, -1.04, 0.86, 0x1e6343, 750);
  // Sea-grass tufts & coastal pebbles around turf perimeter
  for (const [gx, gz, sc, sd] of [
    [-0.95, 1.32, 1.0, 755],
    [-1.62, -0.22, 0.85, 758],
    [0.34, -1.48, 0.92, 761],
    [1.36, -0.78, 0.8, 764],
  ]) {
    for (let b = 0; b < 3; b++) {
      const a = (b / 3) * Math.PI * 2 + sd * 0.2;
      addShaded(
        embellishmentGroups[0],
        new THREE.ConeGeometry(0.045 * sc, 0.24 * sc, 4),
        0x5d9964,
        {
          x: gx + Math.cos(a) * 0.06,
          y: 1.06,
          z: gz + Math.sin(a) * 0.06,
          rx: Math.sin(a) * 0.26,
          rz: Math.cos(a) * 0.26,
          seed: sd + b,
        },
      );
    }
  }
  // Harbor crate & coopered barrel on pier
  addBeveledBlock(embellishmentGroups[0], 0.26, 0.22, 0.26, 0xb58555, 1.5, 0.22, 1.72, {
    ry: 0.22,
    seed: 768,
  });
  const barrelGeo = loftProfile(
    [
      { y: 0, rx: 0.095, rz: 0.095 },
      { y: 0.14, rx: 0.12, rz: 0.12 },
      { y: 0.27, rx: 0.095, rz: 0.095 },
    ],
    7,
  );
  addShaded(embellishmentGroups[0], barrelGeo, 0x8a5b3a, { x: 1.44, y: 0.11, z: 1.38, seed: 770 });

  // =========================================================================
  // EMBELLISHMENT [1] — ATMOSPHERIC LIGHT: HEARTH GLOW & FRESNEL CORE
  // =========================================================================
  // Glowing Fresnel lantern core inside glass room
  const fresnelGlow = addMesh(
    embellishmentGroups[1],
    new THREE.CylinderGeometry(0.41, 0.43, 0.48, 8),
    emissiveGlow(0xffe288, 1.45),
    lx,
    4.22,
    lz,
    false,
    false,
  );
  // Glowing brass porthole glass
  addMesh(
    embellishmentGroups[1],
    new THREE.CylinderGeometry(0.095, 0.095, 0.06, 8),
    emissiveGlow(0xffd270, 1.25),
    lx,
    2.24,
    lz + 0.79,
    false,
    false,
  ).rotation.x = Math.PI / 2;
  // Warm mullioned cottage hearth windows
  addWindow(embellishmentGroups[1], {
    x: 0.99,
    y: 1.44,
    z: 0.74,
    w: 0.24,
    h: 0.26,
    frameColor: slate,
  });
  addWindow(embellishmentGroups[1], {
    x: 1.44,
    y: 1.44,
    z: 0.26,
    w: 0.26,
    h: 0.26,
    rotY: Math.PI / 2,
    frameColor: slate,
  });
  // Pier harbor lamp flame & warm cottage mist uplight
  addMesh(
    embellishmentGroups[1],
    new THREE.OctahedronGeometry(0.075, 0),
    emissiveGlow(0xffd06e, 1.35),
    2.04,
    0.86,
    1.92,
    false,
    false,
  );
  const cottageGlowBeam = createVolumetricBeam({
    topRadius: 0.22,
    bottomRadius: 0.95,
    height: 1.9,
    radialSegs: 10,
    color: 0xffd27a,
    opacity: 0.16,
  });
  addMesh(
    embellishmentGroups[1],
    cottageGlowBeam.geometry,
    cottageGlowBeam.material,
    0.84,
    2.25,
    0.26,
    false,
    false,
  );

  // =========================================================================
  // EMBELLISHMENT [2] — LIVING MOTION: 360° VOLUMETRIC BEACON & SMOKE WISPS
  // =========================================================================
  const beamPivot = new THREE.Group();
  beamPivot.position.set(lx, 4.22, lz);
  const mainBeam = createVolumetricBeam({
    topRadius: 0.15,
    bottomRadius: 0.84,
    height: 3.25,
    radialSegs: 12,
    color: 0xffebb0,
    opacity: 0.24,
  });
  mainBeam.geometry.rotateZ(Math.PI / 2);
  mainBeam.geometry.translate(1.8, 0, 0);
  addMesh(beamPivot, mainBeam.geometry, mainBeam.material, 0, 0, 0, false, false);

  const oppBeam = createVolumetricBeam({
    topRadius: 0.13,
    bottomRadius: 0.66,
    height: 2.65,
    radialSegs: 10,
    color: 0xffe49a,
    opacity: 0.15,
  });
  oppBeam.geometry.rotateZ(-Math.PI / 2);
  oppBeam.geometry.translate(-1.5, 0, 0);
  addMesh(beamPivot, oppBeam.geometry, oppBeam.material, 0, 0, 0, false, false);
  embellishmentGroups[2].add(beamPivot);

  // Gentle cottage hearth chimney puffs
  const smokePuffs: THREE.Mesh[] = [];
  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0xf4f1eb,
    transparent: true,
    opacity: 0.62,
    roughness: 0.96,
    flatShading: true,
  });
  for (let i = 0; i < 4; i++) {
    const puff = addMesh(
      embellishmentGroups[2],
      new THREE.IcosahedronGeometry(0.08 + i * 0.025, 0),
      smokeMat,
      1.2,
      2.6 + i * 0.28,
      -0.02,
      false,
      false,
    );
    smokePuffs.push(puff);
  }

  // =========================================================================
  // EMBELLISHMENT [3] — RADIANT CROWN: CIRCLING SEA GULLS & COASTAL CLOUDS
  // =========================================================================
  const gullsOrbit = addCirclingBirds(embellishmentGroups[3], {
    x: lx,
    y: 4.85,
    z: lz,
    count: 5,
    orbitRadius: 2.15,
    color: 0xfaf7f2,
    wingSpan: 0.32,
    seed: 780,
  });
  const cloudL = addSculptedCloud(embellishmentGroups[3], -2.65, 4.35, -1.35, 0.78, 0xfaf7f2, 785);
  const cloudR = addSculptedCloud(embellishmentGroups[3], 2.55, 4.05, -1.55, 0.64, 0xfaf7f2, 790);
  const sprayMotes = addDriftingParticles(embellishmentGroups[3], {
    count: 10,
    kind: 'mote',
    colors: [0xfff2c2, 0xd8f4ff],
    spread: 2.8,
    minY: 1.4,
    maxY: 4.9,
    size: 0.048,
    seed: 795,
  });

  return {
    ...scaffold,
    animate: (t, structuralStage, embellishmentTier) => {
      // Gentle harbor swell & foam surf pulse
      seaDisc.position.y = Math.sin(t * 1.45) * 0.032;
      foamRing.scale.setScalar(1 + Math.sin(t * 1.75) * 0.04);
      foamMat.opacity = 0.38 + Math.sin(t * 1.75) * 0.14;

      // Bobbing moored sailboat
      boat.position.y = -0.06 + Math.sin(t * 2.1) * 0.052;
      boat.rotation.z = Math.sin(t * 1.7) * 0.08;
      boat.rotation.x = Math.cos(t * 1.4) * 0.04;

      // Continuous 360° sweeping Fresnel beacon
      beamPivot.rotation.y = t * 0.78;
      fresnelGlow.rotation.y = t * 0.78;

      // Rising chimney hearth wisps
      smokePuffs.forEach((p, idx) => {
        const cycle = (t * 0.42 + idx * 0.25) % 1;
        p.position.set(
          1.2 + Math.sin(t * 1.2 + idx) * 0.08 + cycle * 0.24,
          2.54 + cycle * 1.05,
          -0.02 - cycle * 0.16,
        );
        const s = 0.55 + cycle * 0.9;
        p.scale.setScalar(s);
      });

      // Circling sea gulls with smooth wingbeats
      gullsOrbit.rotation.y = -t * 0.44;
      gullsOrbit.position.y = 4.85 + Math.sin(t * 1.3) * 0.12;
      gullsOrbit.children.forEach((bird) => {
        const lw = bird.userData.leftWing as THREE.Object3D | undefined;
        const rw = bird.userData.rightWing as THREE.Object3D | undefined;
        const phase = (bird.userData.phase as number | undefined) ?? 0;
        if (lw && rw) {
          const flap = Math.sin(t * 5.2 + phase) * 0.32 + 0.16;
          lw.rotation.z = -flap;
          rw.rotation.z = flap;
        }
      });

      // Slow cloud drift & shimmering sea-air motes
      cloudL.position.x = -2.65 + Math.sin(t * 0.35) * 0.18;
      cloudR.position.x = 2.55 + Math.cos(t * 0.32) * 0.16;
      sprayMotes.particles.forEach((pt) => {
        pt.mesh.position.y = pt.baseY + Math.sin(t * pt.speed + pt.phase) * 0.16;
        pt.mesh.rotation.y = t * pt.spinSpeed;
      });

      const isLit = structuralStage >= 8 || embellishmentTier >= 2;
      const tierBoost = embellishmentTier >= 2 ? 0.3 : 0;
      hearthLight.intensity = isLit ? 1.08 + tierBoost + Math.sin(t * 2.3) * 0.14 : 0;
    },
  };
}
