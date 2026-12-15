import * as THREE from 'three';
import {
  addArchFacade,
  addArchRow,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addCarvedStairs,
  addCirclingBirds,
  addDriftingParticles,
  addFlutedColumn,
  addGabledRoof,
  addMesh,
  addOliveTree,
  addRibbedDome,
  addSculptedCloud,
  addShaded,
  addWindow,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
  type MonumentAtmosphere,
} from '@/reboot/components/monument3d/archKit';
import { displaceWatertight, loftProfile } from '@/reboot/studio3d/sculptKit';

const EASTER_ATMOSPHERE: MonumentAtmosphere = {
  dayBg: 0xecf4fc,
  goldenBg: 0xfcead6,
  twilightBg: 0x26284a,
  darkBg: 0x16182e,
  sunColor: 0xfff8e6,
  hemiSky: 0xedf6ff,
  hemiGround: 0x779e69,
};

/**
 * Festival 12 — EASTER: Paschal Cloister Abbey (Sunlit Spring Rotunda)
 *
 * Bright Mediterranean-Romanesque meadow island with a serene square cream-
 * limestone cloister arcade enclosing a flowering spring courtyard, stepped
 * stone chapel nave, signature triple-arched limestone bell-gable (espadaña)
 * holding three bronze bells, and a scalloped terracotta-tiled drum cupola
 * crowning the rotunda.
 */
export function buildFestEaster(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(EASTER_ATMOSPHERE, {
    color: 0xffda8c,
    intensity: 0,
    distance: 8.2,
    decay: 1.55,
    x: 0,
    y: 2.15,
    z: -0.35,
  });
  const { root, islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } =
    scaffold;

  // Mediterranean-Romanesque Paschal palette
  const limestone = 0xf6efe2;
  const limestoneWarm = 0xe8decb;
  const limestoneShadow = 0xd6cab4;
  const terracotta = 0xd97856;
  const terracottaDark = 0xb85e40;
  const lavender = 0xa98fd8;
  const lavenderLight = 0xc9b5ec;
  const meadow = 0x6eb26b;
  const sage = 0x5c9c5e;
  const timber = 0x7a593f;
  const bronze = 0xb8843b;
  const gold = 0xe2b24c;
  const lilyWhite = 0xfdfcf7;

  const bronzeMat = matte(bronze, 0.36, 0.58);
  const goldMat = matte(gold, 0.34, 0.55);

  // --- Bright Mediterranean-Romanesque Meadow Island ---
  buildSculptedIsland(islandGroup, {
    topColor: meadow,
    rimColor: 0xd8cab3,
    rockColor: 0xa6947c,
    deepRockColor: 0x7b6d5b,
    radius: 3.45,
    depth: 1.78,
    sides: 12,
    cragginess: 0.21,
    seed: 1201,
  });

  // --- Custom Architectural Blueprint Wireframe (Cloister + Nave + Rotunda + Espadaña) ---
  addBlueprintBox(blueprintGroup, 3.55, 1.05, 2.35, 0, 0.85, 0.85, lavender);
  addBlueprintBox(blueprintGroup, 2.55, 1.65, 1.48, 0, 1.25, -0.78, lavender);
  addBlueprintCylinder(blueprintGroup, 0.92, 0.96, 1.6, 10, 0, 1.72, -1.22, terracotta);
  addBlueprintCone(blueprintGroup, 0.96, 0.78, 10, 0, 2.92, -1.22, terracotta);
  addBlueprintBox(blueprintGroup, 1.42, 1.38, 0.22, 0, 2.68, -0.1, gold);

  // =========================================================================
  // STAGES 0..3 — ABBEY TERRACE, CLOISTER GARTH, CHAPEL PODIUM & STEPS
  // =========================================================================

  // Stage 0: Broad cream-limestone abbey foundation terrace & parvis forecourt
  addBeveledBlock(stageGroups[0], 4.65, 0.18, 4.45, limestoneShadow, 0, 0.21, 0.05, {
    bevel: 0.025,
    seed: 1210,
  });
  addBeveledBlock(stageGroups[0], 4.42, 0.08, 4.22, limestone, 0, 0.32, 0.05, {
    bevel: 0.014,
    seed: 1211,
  });

  // Stage 1: Flowering spring cloister garth courtyard lawn & limestone cross-paths
  const courtZ = 0.84;
  addBeveledBlock(stageGroups[1], 2.58, 0.06, 1.68, meadow, 0, 0.37, courtZ, {
    bevel: 0.008,
    seed: 1215,
  });
  addBeveledBlock(stageGroups[1], 2.62, 0.07, 0.34, limestoneWarm, 0, 0.38, courtZ, {
    bevel: 0.008,
    seed: 1216,
  });
  addBeveledBlock(stageGroups[1], 0.34, 0.07, 1.72, limestoneWarm, 0, 0.38, courtZ, {
    bevel: 0.008,
    seed: 1217,
  });
  // Central octagonal limestone well pad
  addShaded(stageGroups[1], new THREE.CylinderGeometry(0.42, 0.45, 0.08, 8), limestone, {
    y: 0.4,
    z: courtZ,
    ry: Math.PI / 8,
    seed: 1218,
  });

  // Stage 2: Stepped Romanesque stone podium for chapel nave & apse rotunda
  const chapelZ = -0.82;
  const rotundaZ = -1.24;
  addBeveledBlock(stageGroups[2], 2.86, 0.24, 1.76, limestoneWarm, 0, 0.46, chapelZ, {
    bevel: 0.02,
    seed: 1220,
  });
  addShaded(stageGroups[2], new THREE.CylinderGeometry(1.06, 1.14, 0.28, 10), limestoneWarm, {
    y: 0.48,
    z: rotundaZ,
    seed: 1221,
  });

  // Stage 3: South approach entry stairs & cloister parapet garth curbs
  addCarvedStairs(stageGroups[3], {
    steps: 3,
    width: 1.04,
    totalHeight: 0.26,
    totalDepth: 0.42,
    color: limestone,
    cheekColor: limestoneShadow,
    x: 0,
    y: 0.12,
    z: 2.38,
    rotY: Math.PI,
    hasCheeks: true,
    seed: 1225,
  });
  // Cloister knee-wall plinths supporting the round-arch colonnades
  addBeveledBlock(stageGroups[3], 3.44, 0.22, 0.24, limestoneWarm, 0, 0.47, 1.88, {
    bevel: 0.015,
    seed: 1228,
  });
  addBeveledBlock(stageGroups[3], 0.24, 0.22, 2.1, limestoneWarm, -1.6, 0.47, 0.84, {
    bevel: 0.015,
    seed: 1229,
  });
  addBeveledBlock(stageGroups[3], 0.24, 0.22, 2.1, limestoneWarm, 1.6, 0.47, 0.84, {
    bevel: 0.015,
    seed: 1230,
  });

  // =========================================================================
  // STAGES 4..7 — SQUARE CLOISTER ARCADE, CHAPEL NAVE & ROTUNDA WALLS
  // =========================================================================

  // Stage 4: Serene square cream-limestone round-arch cloister arcade (South, East, West)
  // South cloister facade (two 2-bay wings flanking central arched gateway)
  addArchRow(stageGroups[4], {
    x: -1.04,
    y: 0.56,
    z: 1.88,
    count: 2,
    bayWidth: 0.56,
    height: 0.86,
    depth: 0.2,
    archWidth: 0.36,
    archHeight: 0.64,
    style: 'round',
    color: limestone,
    trimColor: limestoneWarm,
    pierColor: limestoneShadow,
    includeCornice: true,
    seed: 1240,
  });
  addArchRow(stageGroups[4], {
    x: 1.04,
    y: 0.56,
    z: 1.88,
    count: 2,
    bayWidth: 0.56,
    height: 0.86,
    depth: 0.2,
    archWidth: 0.36,
    archHeight: 0.64,
    style: 'round',
    color: limestone,
    trimColor: limestoneWarm,
    pierColor: limestoneShadow,
    includeCornice: true,
    seed: 1245,
  });
  // Central south entry arch portal
  addArchFacade(stageGroups[4], {
    x: 0,
    y: 0.36,
    z: 1.88,
    width: 0.98,
    height: 1.12,
    depth: 0.26,
    archWidth: 0.62,
    archHeight: 0.86,
    style: 'round',
    color: limestone,
    archivoltColor: limestoneWarm,
    keystoneColor: terracotta,
    seed: 1250,
  });
  // West & East cloister round-arch arcades
  addArchRow(stageGroups[4], {
    x: -1.6,
    y: 0.56,
    z: 0.84,
    rotY: Math.PI / 2,
    count: 3,
    bayWidth: 0.62,
    height: 0.86,
    depth: 0.2,
    archWidth: 0.4,
    archHeight: 0.64,
    style: 'round',
    color: limestone,
    trimColor: limestoneWarm,
    pierColor: limestoneShadow,
    includeCornice: true,
    seed: 1255,
  });
  addArchRow(stageGroups[4], {
    x: 1.6,
    y: 0.56,
    z: 0.84,
    rotY: Math.PI / 2,
    count: 3,
    bayWidth: 0.62,
    height: 0.86,
    depth: 0.2,
    archWidth: 0.4,
    archHeight: 0.64,
    style: 'round',
    color: limestone,
    trimColor: limestoneWarm,
    pierColor: limestoneShadow,
    includeCornice: true,
    seed: 1260,
  });

  // Stage 5: Cloister corner piers, stone buttresses & slender inner ambulatory colonnettes
  for (const [cx, cz] of [
    [-1.62, 1.9],
    [1.62, 1.9],
    [-1.62, -0.18],
    [1.62, -0.18],
  ]) {
    addBeveledBlock(stageGroups[5], 0.32, 1.16, 0.32, limestoneWarm, cx, 0.94, cz, {
      bevel: 0.018,
      seed: 1268,
    });
    addBeveledBlock(stageGroups[5], 0.38, 0.09, 0.38, limestone, cx, 1.54, cz, {
      bevel: 0.012,
      seed: 1269,
    });
  }
  // Slender Romanesque inner courtyard colonnettes
  for (const sx of [-1.26, 1.26]) {
    for (const sz of [0.36, 0.84, 1.32]) {
      addFlutedColumn(stageGroups[5], sx, 0.38, sz, {
        height: 1.04,
        radius: 0.055,
        shaftColor: limestone,
        trimColor: limestoneWarm,
        capitalAccent: limestoneShadow,
        seed: 1272,
      });
    }
  }

  // Stage 6: Stepped Romanesque stone chapel nave walls & round-arched portal facade
  const naveBaseY = 0.58;
  addBeveledBlock(stageGroups[6], 2.52, 1.24, 1.32, limestone, 0, naveBaseY + 0.62, chapelZ, {
    bevel: 0.024,
    seed: 1280,
  });
  // Recessed round-arched chapel entrance portal opening onto the cloister garth
  addArchFacade(stageGroups[6], {
    x: 0,
    y: naveBaseY,
    z: -0.12,
    width: 1.06,
    height: 1.18,
    depth: 0.22,
    archWidth: 0.64,
    archHeight: 0.92,
    style: 'round',
    color: limestoneWarm,
    archivoltColor: limestone,
    keystoneColor: terracotta,
    seed: 1282,
  });
  // Warm carved timber chapel doors set inside the recessed arch
  addBeveledBlock(stageGroups[6], 0.58, 0.82, 0.08, timber, 0, naveBaseY + 0.41, -0.18, {
    bevel: 0.008,
    seed: 1285,
  });
  // Romanesque flanking wall buttresses along nave facade
  for (const bx of [-1.26, -0.62, 0.62, 1.26]) {
    addBeveledBlock(stageGroups[6], 0.18, 1.26, 0.22, limestoneWarm, bx, naveBaseY + 0.63, -0.14, {
      bevel: 0.012,
      seed: 1288,
    });
  }

  // Stage 7: Circular 10-sided Romanesque rotunda lower drum body projecting at the apse
  addShaded(stageGroups[7], new THREE.CylinderGeometry(0.94, 0.99, 1.28, 10), limestone, {
    y: naveBaseY + 0.64,
    z: rotundaZ,
    seed: 1295,
  });
  // Rhythmic blind stone pilasters wrapping the rotunda exterior
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    addBeveledBlock(
      stageGroups[7],
      0.085,
      1.22,
      0.085,
      limestoneWarm,
      Math.sin(a) * 0.97,
      naveBaseY + 0.62,
      rotundaZ + Math.cos(a) * 0.97,
      { bevel: 0.008, ry: a, seed: 1300 + i },
    );
  }

  // =========================================================================
  // STAGES 8..11 — CLOISTER ROOFS, CLERESTORY, DRUM GALLERY & ESPADAÑA GABLE
  // =========================================================================

  // Stage 8: Sloping terracotta-tiled lean-to cloister walk roofs
  const cloisterRoofY = 1.56;
  // South walk sloping terracotta roof
  addBeveledBlock(stageGroups[8], 3.56, 0.1, 0.66, terracotta, 0, cloisterRoofY, 1.72, {
    bevel: 0.014,
    rx: 0.22,
    seed: 1315,
  });
  // West & East cloister sloping terracotta roofs
  addBeveledBlock(stageGroups[8], 0.66, 0.1, 2.34, terracotta, -1.46, cloisterRoofY, 0.84, {
    bevel: 0.014,
    rz: 0.22,
    seed: 1316,
  });
  addBeveledBlock(stageGroups[8], 0.66, 0.1, 2.34, terracotta, 1.46, cloisterRoofY, 0.84, {
    bevel: 0.014,
    rz: -0.22,
    seed: 1317,
  });
  // Warm dark timber eaves purlins tucked under the cloister roof edges
  addBeveledBlock(stageGroups[8], 2.52, 0.07, 0.08, timber, 0, cloisterRoofY - 0.1, 1.42, {
    bevel: 0.008,
    seed: 1318,
  });

  // Stage 9: Upper chapel clerestory wall, corbel frieze & round-arched lit windows
  const clereY = naveBaseY + 1.24;
  addBeveledBlock(stageGroups[9], 2.62, 0.12, 1.44, limestoneWarm, 0, clereY + 0.06, chapelZ, {
    bevel: 0.015,
    seed: 1322,
  });
  addBeveledBlock(stageGroups[9], 2.38, 0.48, 1.26, limestone, 0, clereY + 0.34, chapelZ, {
    bevel: 0.016,
    seed: 1323,
  });
  // Warm sunlit stained-glass windows on chapel sides & front clerestory
  for (const wx of [-0.88, 0.88]) {
    addWindow(stageGroups[9], {
      x: wx,
      y: naveBaseY + 0.72,
      z: -0.15,
      w: 0.24,
      h: 0.46,
      glowColor: 0xffe296,
      frameColor: limestoneShadow,
      mullions: true,
    });
  }
  for (const side of [-1, 1]) {
    addWindow(stageGroups[9], {
      x: side * 1.27,
      y: clereY + 0.34,
      z: chapelZ,
      w: 0.24,
      h: 0.32,
      rotY: side * (Math.PI / 2),
      glowColor: 0xdcc6ff,
      frameColor: limestoneShadow,
      mullions: false,
    });
  }

  // Stage 10: Raised 10-sided rotunda drum gallery with blind niches & terracotta cornice
  const drumY = naveBaseY + 1.28;
  addShaded(stageGroups[10], new THREE.CylinderGeometry(0.99, 1.02, 0.12, 10), limestoneWarm, {
    y: drumY + 0.06,
    z: rotundaZ,
    seed: 1330,
  });
  addShaded(stageGroups[10], new THREE.CylinderGeometry(0.84, 0.88, 0.66, 10), limestone, {
    y: drumY + 0.45,
    z: rotundaZ,
    seed: 1331,
  });
  // Glowing arched clerestory lancets around the rotunda drum
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    addWindow(stageGroups[10], {
      x: Math.sin(a) * 0.86,
      y: drumY + 0.45,
      z: rotundaZ + Math.cos(a) * 0.86,
      w: 0.16,
      h: 0.34,
      rotY: a,
      glowColor: 0xffe194,
      frameColor: limestoneShadow,
      mullions: false,
    });
  }
  addShaded(stageGroups[10], new THREE.CylinderGeometry(0.95, 0.9, 0.12, 10), terracottaDark, {
    y: drumY + 0.82,
    z: rotundaZ,
    seed: 1334,
  });

  // Stage 11: Signature TRIPLE-ARCHED LIMESTONE BELL-GABLE (ESPADAÑA) rising above the facade
  const espadanaBaseY = clereY + 0.56;
  const espadanaZ = -0.18;
  // Molded cornice pedestal anchoring the bell-gable
  addBeveledBlock(
    stageGroups[11],
    1.72,
    0.14,
    0.32,
    limestoneWarm,
    0,
    espadanaBaseY + 0.07,
    espadanaZ,
    {
      bevel: 0.015,
      seed: 1340,
    },
  );
  // Lower twin round-arch bell openings side-by-side
  addArchRow(stageGroups[11], {
    x: 0,
    y: espadanaBaseY + 0.14,
    z: espadanaZ,
    count: 2,
    bayWidth: 0.64,
    height: 0.72,
    depth: 0.22,
    archWidth: 0.42,
    archHeight: 0.56,
    style: 'round',
    color: limestone,
    trimColor: limestoneWarm,
    pierColor: limestoneShadow,
    includeCornice: true,
    seed: 1342,
  });
  // Upper crowning single arched bell-cote centered atop the twin arches
  addArchFacade(stageGroups[11], {
    x: 0,
    y: espadanaBaseY + 0.92,
    z: espadanaZ,
    width: 0.78,
    height: 0.68,
    depth: 0.2,
    archWidth: 0.42,
    archHeight: 0.52,
    style: 'round',
    color: limestone,
    archivoltColor: limestoneWarm,
    keystoneColor: terracotta,
    seed: 1348,
  });
  // Stepped curved Romanesque gable shoulders framing the espadaña silhouette
  for (const sx of [-0.56, 0.56]) {
    addBeveledBlock(
      stageGroups[11],
      0.34,
      0.26,
      0.2,
      limestoneWarm,
      sx,
      espadanaBaseY + 1.04,
      espadanaZ,
      { bevel: 0.02, rz: sx > 0 ? -0.45 : 0.45, seed: 1352 },
    );
  }
  // Triangular stone pediment crowning the triple bell-gable
  const pedGeo = new THREE.ConeGeometry(0.56, 0.36, 4);
  pedGeo.rotateY(Math.PI / 4);
  pedGeo.scale(1.05, 1, 0.34);
  addShaded(stageGroups[11], pedGeo, terracotta, {
    y: espadanaBaseY + 1.78,
    z: espadanaZ,
    seed: 1355,
  });

  // =========================================================================
  // STAGES 12..15 — CHAPEL ROOF, SCALLOPED CUPOLA, THREE BRONZE BELLS & CROWN
  // =========================================================================

  // Stage 12: Terracotta-tiled pitched Romanesque chapel nave roof + gable rose medallion
  addGabledRoof(stageGroups[12], {
    x: 0,
    y: clereY + 0.56,
    z: chapelZ - 0.14,
    width: 2.64,
    depth: 1.38,
    height: 0.66,
    roofColor: terracotta,
    bargeColor: terracottaDark,
    wallFillColor: limestone,
    seed: 1360,
  });
  // Decorative lavender-and-gold rosette wheel set into the chapel facade below the bell-gable
  addShaded(stageGroups[12], new THREE.TorusGeometry(0.19, 0.036, 6, 12), limestoneWarm, {
    y: clereY + 0.3,
    z: -0.14,
    seed: 1365,
  });
  addMesh(
    stageGroups[12],
    new THREE.CylinderGeometry(0.15, 0.15, 0.03, 8),
    emissiveGlow(lavenderLight, 0.95),
    0,
    clereY + 0.3,
    -0.14,
    false,
    false,
  ).rotation.x = Math.PI / 2;

  // Stage 13: Scalloped terracotta-tiled drum cupola crowning the rotunda
  const cupolaBaseY = drumY + 0.86;
  addRibbedDome(stageGroups[13], {
    x: 0,
    y: cupolaBaseY,
    z: rotundaZ,
    radius: 0.88,
    height: 0.82,
    style: 'hemisphere',
    domeColor: terracotta,
    ribColor: limestone,
    drumColor: limestoneWarm,
    drumHeight: 0.1,
    ribs: 10,
    segs: 10,
    finial: 'none',
    seed: 1370,
  });
  // Scalloped terracotta eaves skirt tiles ringing the cupola base
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 10;
    addBeveledBlock(
      stageGroups[13],
      0.24,
      0.08,
      0.16,
      terracottaDark,
      Math.sin(a) * 0.88,
      cupolaBaseY + 0.08,
      rotundaZ + Math.cos(a) * 0.88,
      { bevel: 0.01, ry: a, rx: 0.35, seed: 1380 + i },
    );
  }

  // Stage 14: Three sculpted bronze abbey bells hung cleanly in the triple-arched espadaña
  const bellPivots: THREE.Group[] = [];
  const bellCoords: { x: number; y: number; scale: number }[] = [
    { x: -0.32, y: espadanaBaseY + 0.64, scale: 0.94 },
    { x: 0.32, y: espadanaBaseY + 0.64, scale: 0.94 },
    { x: 0, y: espadanaBaseY + 1.38, scale: 1.04 },
  ];
  const bellProfileGeo = loftProfile(
    [
      { y: -0.22, rx: 0.125, rz: 0.125 },
      { y: -0.17, rx: 0.098, rz: 0.098 },
      { y: -0.07, rx: 0.074, rz: 0.074 },
      { y: 0.0, rx: 0.052, rz: 0.052 },
    ],
    8,
  );
  bellCoords.forEach((bc, idx) => {
    const pivot = new THREE.Group();
    pivot.position.set(bc.x, bc.y, espadanaZ);
    pivot.scale.setScalar(bc.scale);
    // Timber bell yoke
    addBeveledBlock(pivot, 0.24, 0.045, 0.055, timber, 0, 0.015, 0, {
      bevel: 0.006,
      seed: 1395 + idx,
    });
    // Flared low-poly bronze bell body
    addMesh(pivot, bellProfileGeo, bronzeMat, 0, -0.01, 0);
    // Brass clapper
    addMesh(pivot, new THREE.OctahedronGeometry(0.032, 0), goldMat, 0, -0.23, 0);
    stageGroups[14].add(pivot);
    bellPivots.push(pivot);
  });

  // Stage 15: Cupola stone lantern turret & understated gilded cross finials
  const cupolaTopY = cupolaBaseY + 0.92;
  addShaded(stageGroups[15], new THREE.CylinderGeometry(0.24, 0.28, 0.34, 8), limestone, {
    y: cupolaTopY + 0.17,
    z: rotundaZ,
    seed: 1410,
  });
  addShaded(stageGroups[15], new THREE.ConeGeometry(0.29, 0.24, 8), terracotta, {
    y: cupolaTopY + 0.44,
    z: rotundaZ,
    seed: 1411,
  });
  // Slender gilded cross finial on cupola lantern
  addMesh(
    stageGroups[15],
    new THREE.BoxGeometry(0.038, 0.36, 0.038),
    goldMat,
    0,
    cupolaTopY + 0.72,
    rotundaZ,
  );
  addMesh(
    stageGroups[15],
    new THREE.BoxGeometry(0.22, 0.038, 0.038),
    goldMat,
    0,
    cupolaTopY + 0.78,
    rotundaZ,
  );
  // Subtle bronze finial crowning the espadaña bell-gable apex
  addMesh(
    stageGroups[15],
    new THREE.BoxGeometry(0.034, 0.28, 0.034),
    goldMat,
    0,
    espadanaBaseY + 2.08,
    espadanaZ,
  );
  addMesh(
    stageGroups[15],
    new THREE.BoxGeometry(0.18, 0.034, 0.034),
    goldMat,
    0,
    espadanaBaseY + 2.13,
    espadanaZ,
  );

  // =========================================================================
  // EMBELLISHMENTS 0..3 — LILIES, LAVENDER, OLIVE, SUNBEAMS, BELLS & DOVES
  // =========================================================================

  // Embellishment [0]: Blooming white Easter lilies, pastel lavender shrubs, olive tree & cloister well
  // Mediterranean olive tree gracing the sunlit abbey terrace
  addOliveTree(embellishmentGroups[0], -2.35, 0.14, 1.32, {
    scale: 0.94,
    rotY: 0.6,
    seed: 1430,
  });
  addOliveTree(embellishmentGroups[0], 2.38, 0.14, -0.95, {
    scale: 0.8,
    rotY: 2.3,
    seed: 1445,
  });

  // Sunlit stone cloister well at the center of the spring garth
  const wellG = new THREE.Group();
  wellG.position.set(0, 0.44, courtZ);
  addShaded(wellG, new THREE.CylinderGeometry(0.24, 0.26, 0.28, 8), limestone, {
    y: 0.14,
    seed: 1460,
  });
  addShaded(wellG, new THREE.CylinderGeometry(0.27, 0.25, 0.06, 8), limestoneWarm, {
    y: 0.3,
    seed: 1461,
  });
  // Dark water surface inside well
  addMesh(
    wellG,
    new THREE.CylinderGeometry(0.18, 0.18, 0.02, 8),
    matte(0x3f8ca8, 0.22, 0.2),
    0,
    0.25,
    0,
  );
  // Twin iron-wood support uprights & miniature terracotta well canopy
  for (const wx of [-0.19, 0.19]) {
    addBeveledBlock(wellG, 0.04, 0.42, 0.04, timber, wx, 0.5, 0, { bevel: 0.005, seed: 1462 });
  }
  addShaded(wellG, new THREE.ConeGeometry(0.32, 0.18, 4), terracotta, {
    y: 0.78,
    ry: Math.PI / 4,
    seed: 1464,
  });
  embellishmentGroups[0].add(wellG);

  // Blooming white spring Easter lilies in the 4 garth quadrants
  const lilySpots: [number, number][] = [
    [-0.68, courtZ + 0.42],
    [0.68, courtZ + 0.42],
    [-0.68, courtZ - 0.42],
    [0.68, courtZ - 0.42],
  ];
  lilySpots.forEach(([lx, lz], i) => {
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + i * 0.7;
      const fx = lx + Math.cos(a) * 0.12;
      const fz = lz + Math.sin(a) * 0.12;
      addShaded(embellishmentGroups[0], new THREE.CylinderGeometry(0.012, 0.016, 0.22, 5), sage, {
        x: fx,
        y: 0.5,
        z: fz,
        seed: 1470 + i * 6 + k,
      });
      // Sculpted white trumpet-lily blossom cone
      const cup = addShaded(
        embellishmentGroups[0],
        new THREE.ConeGeometry(0.068, 0.12, 5),
        lilyWhite,
        {
          x: fx,
          y: 0.63,
          z: fz,
          rx: Math.PI + 0.22,
          ry: a,
          seed: 1485 + i * 6 + k,
        },
      );
      cup.scale.set(1, 1, 1);
      addMesh(
        embellishmentGroups[0],
        new THREE.OctahedronGeometry(0.022, 0),
        goldMat,
        fx,
        0.65,
        fz,
        false,
        false,
      );
    }
  });

  // Pastel lavender shrubs edging the cloister walks & abbey terrace
  const lavenderSpots: [number, number][] = [
    [-2.08, 1.98],
    [2.08, 1.98],
    [-2.14, -0.15],
    [2.14, 0.55],
    [-0.95, 2.24],
    [0.95, 2.24],
  ];
  lavenderSpots.forEach(([sx, sz], i) => {
    const baseGeo = displaceWatertight(new THREE.DodecahedronGeometry(0.22, 0), {
      ampX: 0.04,
      ampY: 0.03,
      ampZ: 0.04,
      seed: 1500 + i,
    });
    const bush = addShaded(embellishmentGroups[0], baseGeo, sage, {
      x: sx,
      y: 0.24,
      z: sz,
      seed: 1510 + i,
    });
    bush.scale.set(1.18, 0.62, 1.08);
    for (let s = 0; s < 4; s++) {
      const sa = (s / 4) * Math.PI * 2 + i * 0.5;
      addShaded(
        embellishmentGroups[0],
        new THREE.ConeGeometry(0.042, 0.19, 5),
        s % 2 === 0 ? lavender : lavenderLight,
        {
          x: sx + Math.cos(sa) * 0.11,
          y: 0.4,
          z: sz + Math.sin(sa) * 0.11,
          seed: 1520 + i * 5 + s,
        },
      );
    }
  });

  // Embellishment [1]: Warm golden-hour sunbeams slanting across the limestone arches + lit windows
  const sunBeamMats: THREE.MeshBasicMaterial[] = [];
  const beamConfigs = [
    { x: -0.78, y: 2.95, z: 0.85, rz: -0.34, rx: 0.16, topR: 0.3, botR: 0.98, h: 3.5, op: 0.18 },
    { x: 0.85, y: 3.1, z: 0.45, rz: -0.32, rx: 0.12, topR: 0.26, botR: 0.86, h: 3.3, op: 0.15 },
  ];
  beamConfigs.forEach((b) => {
    const { geometry, material } = createVolumetricBeam({
      topRadius: b.topR,
      bottomRadius: b.botR,
      height: b.h,
      color: 0xffe59c,
      opacity: b.op,
    });
    const m = addMesh(embellishmentGroups[1], geometry, material, b.x, b.y, b.z, false, false);
    m.rotation.set(b.rx, 0, b.rz);
    sunBeamMats.push(material);
  });
  // Soft warm glow halo behind the chapel portal & cupola lantern
  addMesh(
    embellishmentGroups[1],
    new THREE.CylinderGeometry(0.18, 0.2, 0.24, 8),
    emissiveGlow(0xffdf8c, 1.2),
    0,
    cupolaTopY + 0.17,
    rotundaZ,
    false,
    false,
  );

  // Embellishment [2]: Gently swaying bronze abbey bells chime ripple & drifting pastel spring petals
  const chimeRingMat = new THREE.MeshBasicMaterial({
    color: 0xffe8a3,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const chimeRing = addMesh(
    embellishmentGroups[2],
    new THREE.RingGeometry(0.32, 0.4, 16),
    chimeRingMat,
    0,
    espadanaBaseY + 1.12,
    espadanaZ + 0.14,
    false,
    false,
  );
  const pastelPetals = addDriftingParticles(embellishmentGroups[2], {
    count: 20,
    kind: 'petal',
    colors: [lilyWhite, lavenderLight, 0xfbe0ce],
    spread: 3.1,
    minY: 0.72,
    maxY: 3.85,
    size: 0.065,
    seed: 1560,
  });

  // Embellishment [3]: Bright sunlit spring clouds & wheeling white doves
  const springClouds: THREE.Group[] = [
    addSculptedCloud(embellishmentGroups[3], -2.6, 4.3, 1.35, 0.85, 0xfffdf8, 1580),
    addSculptedCloud(embellishmentGroups[3], 2.7, 4.65, -1.25, 0.82, 0xfefcf6, 1588),
    addSculptedCloud(embellishmentGroups[3], -0.4, 4.95, -2.35, 0.72, 0xfaf6ff, 1596),
  ];
  const whiteDoves = addCirclingBirds(embellishmentGroups[3], {
    x: 0,
    y: 4.68,
    z: -0.25,
    count: 6,
    orbitRadius: 2.35,
    color: 0xffffff,
    wingSpan: 0.3,
    seed: 1610,
  });

  return {
    root,
    islandGroup,
    blueprintGroup,
    stageGroups,
    embellishmentGroups,
    hearthLight,
    atmosphere: EASTER_ATMOSPHERE,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      // Gently swaying bronze abbey bells (subtle idle breeze, richer festive peal at motion tier)
      const bellAmp = embellishmentTier >= 3 ? 0.22 : structuralStage >= 15 ? 0.05 : 0;
      bellPivots.forEach((pivot, idx) => {
        pivot.rotation.z = Math.sin(elapsed * (2.15 + idx * 0.25) + idx * 1.4) * bellAmp;
      });

      // Harmonic chime ring pulse around the triple bell-gable
      const pulsePhase = (elapsed * 0.48) % 1;
      chimeRing.scale.setScalar(0.55 + pulsePhase * 1.55);
      chimeRingMat.opacity = (1 - pulsePhase) * 0.3;

      // Golden-hour sunbeam breathing shimmer
      sunBeamMats.forEach((m, i) => {
        m.opacity = (i === 0 ? 0.17 : 0.14) + Math.sin(elapsed * 1.15 + i * 1.6) * 0.032;
      });

      // Drifting pastel spring petals
      pastelPetals.particles.forEach((p) => {
        const span = 3.1;
        const cycleY = (((p.baseY - 0.72 - elapsed * p.speed * 0.34) % span) + span) % span;
        p.mesh.position.y = 0.72 + cycleY;
        p.mesh.position.x = p.baseX + Math.sin(elapsed * 0.8 + p.phase) * 0.26;
        p.mesh.position.z = p.baseZ + Math.cos(elapsed * 0.7 + p.phase) * 0.24;
        p.mesh.rotation.y = elapsed * p.spinSpeed;
        p.mesh.rotation.z = Math.cos(elapsed * 1.3 + p.phase) * 0.5;
      });

      // Bright spring clouds & wheeling white doves
      springClouds.forEach((c, idx) => {
        c.position.y =
          (idx === 0 ? 4.3 : idx === 1 ? 4.65 : 4.95) + Math.sin(elapsed * 0.62 + idx * 1.8) * 0.09;
      });
      whiteDoves.rotation.y = elapsed * 0.32;
      whiteDoves.children.forEach((dove) => {
        const d = dove.userData as {
          leftWing: THREE.Group;
          rightWing: THREE.Group;
          phase: number;
          baseY: number;
        };
        const flap = Math.sin(elapsed * 4.8 + d.phase) * 0.36;
        d.rightWing.rotation.z = 0.2 + flap;
        d.leftWing.rotation.z = -0.2 - flap;
        dove.position.y = d.baseY + Math.sin(elapsed * 1.6 + d.phase) * 0.08;
      });

      // Hearth light rule: 0 when structuralStage < 8 && embellishmentTier < 2, smoothly in (0, 1.8] when lit
      const lit = structuralStage >= 8 || embellishmentTier >= 2;
      if (!lit) {
        hearthLight.intensity = 0;
      } else {
        const stageFactor = Math.min(1, Math.max(0.35, (structuralStage - 7) / 9));
        const tierBoost = embellishmentTier >= 2 ? 0.36 : 0;
        const pulse = 0.06 * Math.sin(elapsed * 2.0);
        hearthLight.intensity = Math.min(
          1.8,
          Math.max(0.2, 0.94 * stageFactor + tierBoost + pulse),
        );
      }
    },
  };
}
