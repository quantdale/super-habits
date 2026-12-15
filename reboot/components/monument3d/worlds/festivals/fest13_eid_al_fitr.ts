import * as THREE from 'three';
import {
  addArchRow,
  addBalustrade,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addCarvedStairs,
  addCrescentMoon,
  addDriftingParticles,
  addGlowingLantern,
  addMesh,
  addPalmTree,
  addRibbedDome,
  addShaded,
  addWaterPool,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
  type MonumentAtmosphere,
} from '@/reboot/components/monument3d/archKit';
import { loftProfile } from '@/reboot/studio3d/sculptKit';

const EID_AL_FITR_ATMOSPHERE: MonumentAtmosphere = {
  dayBg: 0xeaf4f2,
  goldenBg: 0xf8e7d0,
  twilightBg: 0x162444,
  darkBg: 0x0d162c,
  sunColor: 0xfff3d8,
  hemiSky: 0xdff3f0,
  hemiGround: 0x5c7c73,
};

/**
 * Helper: Builds a strictly aniconic, crisp carved geometric 8-point star
 * mashrabiya lattice screen (interlocking cedar/brass diamonds & vertical mullions).
 */
function addMashrabiyaScreen(
  parent: THREE.Object3D,
  opts: {
    x: number;
    y: number;
    z: number;
    rotY?: number;
    width: number;
    height: number;
    frameColor: number;
    latticeColor: number;
    accentColor: number;
    seed: number;
  },
): THREE.Group {
  const { x, y, z, rotY = 0, width, height, frameColor, latticeColor, accentColor, seed } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  // Outer carved perimeter frame rails
  addBeveledBlock(g, width, 0.045, 0.055, frameColor, 0, height / 2 - 0.022, 0, {
    bevel: 0.005,
    seed: seed + 1,
  });
  addBeveledBlock(g, width, 0.045, 0.055, frameColor, 0, -height / 2 + 0.022, 0, {
    bevel: 0.005,
    seed: seed + 2,
  });
  addBeveledBlock(g, 0.045, height, 0.055, frameColor, -width / 2 + 0.022, 0, 0, {
    bevel: 0.005,
    seed: seed + 3,
  });
  addBeveledBlock(g, 0.045, height, 0.055, frameColor, width / 2 - 0.022, 0, 0, {
    bevel: 0.005,
    seed: seed + 4,
  });

  // Interlocking geometric star & diamond lattice bars
  const cols = Math.max(2, Math.round(width / 0.24));
  const spacing = (width - 0.12) / cols;
  for (let i = 0; i < cols; i++) {
    const cx = -((cols - 1) * spacing) / 2 + i * spacing;
    const starSize = Math.min(spacing * 0.62, height * 0.52);
    // 8-point geometric star (square + 45° rotated diamond)
    addBeveledBlock(g, starSize, starSize, 0.032, latticeColor, cx, 0, 0, {
      bevel: 0.004,
      seed: seed + 10 + i * 3,
    });
    addBeveledBlock(g, starSize, starSize, 0.036, accentColor, cx, 0, 0, {
      bevel: 0.004,
      rz: Math.PI / 4,
      roughness: 0.42,
      metalness: 0.45,
      seed: seed + 11 + i * 3,
    });
  }

  parent.add(g);
  return g;
}

/**
 * Festival 13 — EID AL-FITR: Shawwal Mashrabiya Sabil (Crescent Fountain Courtyard)
 *
 * Strictly aniconic Mamluk/Andalusian pearl-limestone terrace island featuring an
 * inlaid eight-pointed geometric marble courtyard pool, airy open stone fountain-
 * pavilion with alternating pointed & horseshoe arches, delicate carved geometric
 * star mashrabiya lattice screens, emerald glazed tile frieze, and a luminous
 * fluted pearl-white ribbed dome topped by a burnished brass crescent finial.
 */
export function buildFestEidAlFitr(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(EID_AL_FITR_ATMOSPHERE, {
    color: 0xffcf70,
    intensity: 0,
    distance: 8.4,
    decay: 1.5,
    x: 0,
    y: 2.15,
    z: 0,
  });
  const { root, islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } =
    scaffold;

  // Shawwal Mamluk/Andalusian palette (strictly geometric & architectural)
  const pearl = 0xf8f4ec;
  const pearlWarm = 0xeae1d0;
  const pearlShadow = 0xd6cbb6;
  const emerald = 0x197b5e;
  const emeraldBright = 0x269b78;
  const brass = 0xe0a938;
  const indigo = 0x213b66;
  const walnut = 0x5c3e29;
  const waterTeal = 0x2fa8a6;

  const brassMat = matte(brass, 0.34, 0.58);

  // --- Pearl-Limestone Terrace Island ---
  buildSculptedIsland(islandGroup, {
    topColor: 0xe6dcc8,
    rimColor: 0xc8b89d,
    rockColor: 0x9b896f,
    deepRockColor: 0x6f5f4c,
    radius: 3.45,
    depth: 1.78,
    sides: 12,
    cragginess: 0.19,
    seed: 1301,
  });

  // --- Custom Architectural Blueprint Wireframe (Courtyard + Sabil + Pointed Ribbed Dome) ---
  addBlueprintBox(blueprintGroup, 4.7, 0.24, 4.7, 0, 0.24, 0, emerald);
  addBlueprintCylinder(blueprintGroup, 1.05, 1.05, 0.22, 8, 0, 0.5, 0, emerald);
  addBlueprintBox(blueprintGroup, 2.52, 1.65, 2.52, 0, 1.32, 0, indigo);
  addBlueprintCylinder(blueprintGroup, 1.04, 1.08, 0.56, 8, 0, 2.45, 0, emerald);
  addBlueprintCone(blueprintGroup, 1.02, 1.38, 12, 0, 3.42, 0, brass);

  // =========================================================================
  // STAGES 0..3 — TERRACE, 8-POINT STAR FLOOR, OCTAGONAL POOL & ENTRY STAIRS
  // =========================================================================

  // Stage 0: Broad pearl-limestone Mamluk/Andalusian terrace plaza with emerald border inlays
  addBeveledBlock(stageGroups[0], 4.86, 0.18, 4.86, pearlShadow, 0, 0.2, 0, {
    bevel: 0.024,
    seed: 1310,
  });
  addBeveledBlock(stageGroups[0], 4.62, 0.08, 4.62, pearl, 0, 0.31, 0, {
    bevel: 0.014,
    seed: 1311,
  });
  // Perimeter emerald ceramic geometric inlay border strips
  for (let side = 0; side < 4; side++) {
    const bg = new THREE.Group();
    bg.rotation.y = (side * Math.PI) / 2;
    addBeveledBlock(bg, 4.18, 0.03, 0.16, emerald, 0, 0.355, 2.08, {
      bevel: 0.004,
      seed: 1312 + side,
    });
    stageGroups[0].add(bg);
  }

  // Stage 1: Raised inner courtyard plinth inlaid with an 8-point geometric marble star floor
  const courtY = 0.5;
  addBeveledBlock(stageGroups[1], 3.48, 0.16, 3.48, pearlWarm, 0, 0.42, 0, {
    bevel: 0.018,
    seed: 1318,
  });
  // Eight-pointed geometric marble star inlay (two rotated overlapping squares)
  addBeveledBlock(stageGroups[1], 2.28, 0.03, 2.28, indigo, 0, courtY + 0.01, 0, {
    bevel: 0.004,
    seed: 1319,
  });
  addBeveledBlock(stageGroups[1], 2.28, 0.034, 2.28, emerald, 0, courtY + 0.012, 0, {
    bevel: 0.004,
    ry: Math.PI / 4,
    seed: 1320,
  });
  addBeveledBlock(stageGroups[1], 1.72, 0.036, 1.72, pearl, 0, courtY + 0.014, 0, {
    bevel: 0.004,
    seed: 1321,
  });

  // Stage 2: Inlaid octagonal geometric marble courtyard fountain pool
  addWaterPool(stageGroups[2], {
    x: 0,
    y: courtY,
    z: 0,
    width: 1.72,
    depth: 1.72,
    shape: 'octagonal',
    waterColor: waterTeal,
    copingColor: pearl,
    basinColor: indigo,
    copingHeight: 0.14,
    seed: 1325,
  });
  // Eight emerald tile accents embedded around the octagonal pool coping corners
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    addBeveledBlock(
      stageGroups[2],
      0.13,
      0.04,
      0.13,
      i % 2 === 0 ? emerald : brass,
      Math.cos(a) * 0.82,
      courtY + 0.15,
      Math.sin(a) * 0.82,
      { bevel: 0.005, ry: -a, seed: 1330 + i },
    );
  }

  // Stage 3: Four cardinal wide entry stair flights & low pierced geometric terrace balustrades
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    addCarvedStairs(stageGroups[3], {
      steps: 3,
      width: 0.84,
      totalHeight: 0.22,
      totalDepth: 0.38,
      color: pearl,
      cheekColor: pearlShadow,
      x: Math.sin(a) * 1.92,
      y: 0.34,
      z: Math.cos(a) * 1.92,
      rotY: a + Math.PI,
      hasCheeks: true,
      seed: 1340 + i * 4,
    });
  }
  for (const [bx, bz, ry] of [
    [-1.25, 1.7, 0],
    [1.25, 1.7, 0],
    [-1.25, -1.7, 0],
    [1.25, -1.7, 0],
    [-1.7, -1.25, Math.PI / 2],
    [-1.7, 1.25, Math.PI / 2],
    [1.7, -1.25, Math.PI / 2],
    [1.7, 1.25, Math.PI / 2],
  ]) {
    addBalustrade(stageGroups[3], {
      length: 0.72,
      height: 0.24,
      color: pearl,
      trimColor: emerald,
      x: bx,
      y: courtY,
      z: bz,
      rotY: ry,
      posts: 4,
      seed: 1360,
    });
  }

  // =========================================================================
  // STAGES 4..7 — OPEN SABIL ARCHES (HORSESHOE + POINTED) & MASHRABIYA SCREENS
  // =========================================================================
  const archH = 1.56;

  // Stage 4: Four sturdy pearl-limestone sabil corner piers with emerald ceramic dado bases
  const pierOff = 1.18;
  for (const [px, pz] of [
    [-pierOff, -pierOff],
    [pierOff, -pierOff],
    [-pierOff, pierOff],
    [pierOff, pierOff],
  ]) {
    addBeveledBlock(stageGroups[4], 0.36, 0.26, 0.36, emerald, px, courtY + 0.13, pz, {
      bevel: 0.016,
      seed: 1370,
    });
    addBeveledBlock(
      stageGroups[4],
      0.32,
      archH - 0.18,
      0.32,
      pearl,
      px,
      courtY + 0.22 + (archH - 0.18) / 2,
      pz,
      {
        bevel: 0.02,
        seed: 1372,
      },
    );
    // Burnished brass pier necking ring
    addBeveledBlock(stageGroups[4], 0.36, 0.055, 0.36, brass, px, courtY + archH - 0.26, pz, {
      bevel: 0.008,
      roughness: 0.36,
      metalness: 0.54,
      seed: 1374,
    });
  }

  // Stage 5: Four airy horseshoe-arch sabil pavilion facades framing the central fountain pool
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    addArchRow(stageGroups[5], {
      x: Math.sin(a) * pierOff,
      y: courtY,
      z: Math.cos(a) * pierOff,
      rotY: a,
      count: 2,
      bayWidth: 1.02,
      height: archH,
      depth: 0.22,
      archWidth: 0.72,
      archHeight: 1.18,
      style: 'horseshoe',
      color: pearl,
      trimColor: pearlWarm,
      pierColor: pearlShadow,
      includeCornice: true,
      seed: 1380 + side * 6,
    });
  }

  // Stage 6: Flanking Andalusian pointed-arch courtyard wings (alternating pointed & horseshoe!)
  const wingSpec: { x: number; z: number; rotY: number }[] = [
    { x: -1.86, z: 0, rotY: Math.PI / 2 },
    { x: 1.86, z: 0, rotY: Math.PI / 2 },
  ];
  wingSpec.forEach((ws, idx) => {
    addArchRow(stageGroups[6], {
      x: ws.x,
      y: 0.36,
      z: ws.z,
      rotY: ws.rotY,
      count: 3,
      bayWidth: 0.74,
      height: 1.24,
      depth: 0.2,
      archWidth: 0.48,
      archHeight: 0.94,
      style: 'pointed',
      color: pearlWarm,
      trimColor: emerald,
      pierColor: pearlShadow,
      includeCornice: true,
      seed: 1410 + idx * 8,
    });
  });

  // Stage 7: Delicate carved geometric star MASHRABIYA lattice screens in upper spandrels & wings
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    const mg = new THREE.Group();
    mg.rotation.y = a;
    // Upper transom geometric star mashrabiya lattice screen spanning across each sabil face
    addMashrabiyaScreen(mg, {
      x: 0,
      y: courtY + archH - 0.19,
      z: pierOff + 0.115,
      width: 1.98,
      height: 0.3,
      frameColor: walnut,
      latticeColor: walnut,
      accentColor: brass,
      seed: 1430 + side * 12,
    });
    // Delicate lower side-bay mashrabiya grilles tucked inside corner arches
    for (const sx of [-0.88, 0.88]) {
      addMashrabiyaScreen(mg, {
        x: sx,
        y: courtY + 0.46,
        z: pierOff,
        width: 0.24,
        height: 0.78,
        frameColor: walnut,
        latticeColor: emerald,
        accentColor: brass,
        seed: 1480 + side * 6,
      });
    }
    stageGroups[7].add(mg);
  }

  // =========================================================================
  // STAGES 8..11 — SABIL FOUNTAIN, EMERALD FRIEZE, SHURFAT & OCTAGONAL DRUM
  // =========================================================================
  const entablatureY = courtY + archH + 0.08;

  // Stage 8: Sculpted two-tier alabaster & brass sabil fountain centerpiece inside the octagonal pool
  const fountGeo = loftProfile(
    [
      { y: 0, rx: 0.28, rz: 0.28 },
      { y: 0.22, rx: 0.14, rz: 0.14 },
      { y: 0.38, rx: 0.36, rz: 0.36 },
      { y: 0.46, rx: 0.32, rz: 0.32 },
      { y: 0.56, rx: 0.1, rz: 0.1 },
      { y: 0.72, rx: 0.2, rz: 0.2 },
      { y: 0.78, rx: 0.08, rz: 0.08 },
    ],
    8,
  );
  addShaded(stageGroups[8], fountGeo, pearl, { y: courtY + 0.06, seed: 1510 });
  // Turquoise water discs resting inside both fountain catch basins
  addShaded(stageGroups[8], new THREE.CylinderGeometry(0.3, 0.3, 0.025, 8), waterTeal, {
    y: courtY + 0.48,
    roughness: 0.18,
    metalness: 0.24,
    seed: 1511,
  });
  addMesh(stageGroups[8], new THREE.ConeGeometry(0.055, 0.16, 6), brassMat, 0, courtY + 0.9, 0);

  // Stage 9: Rich emerald glazed tile frieze with indigo & brass geometric zellij band
  addBeveledBlock(stageGroups[9], 2.74, 0.26, 2.74, emerald, 0, entablatureY + 0.13, 0, {
    bevel: 0.018,
    seed: 1520,
  });
  for (let side = 0; side < 4; side++) {
    const fg = new THREE.Group();
    fg.rotation.y = (side * Math.PI) / 2;
    addBeveledBlock(fg, 2.52, 0.14, 0.04, indigo, 0, entablatureY + 0.13, 1.375, {
      bevel: 0.005,
      seed: 1522 + side,
    });
    // Geometric 8-point brass & pearl star tiles along the emerald frieze
    for (let k = -2; k <= 2; k++) {
      addBeveledBlock(
        fg,
        0.13,
        0.13,
        0.042,
        k % 2 === 0 ? brass : pearl,
        k * 0.48,
        entablatureY + 0.13,
        1.395,
        { bevel: 0.005, rz: Math.PI / 4, seed: 1530 + side * 6 + k },
      );
    }
    stageGroups[9].add(fg);
  }
  // Upper pearl roof slab & projecting cornice
  const roofDeckY = entablatureY + 0.32;
  addBeveledBlock(stageGroups[9], 2.88, 0.12, 2.88, pearl, 0, roofDeckY, 0, {
    bevel: 0.018,
    seed: 1555,
  });

  // Stage 10: Carved Mamluk stepped geometric crenellations (shurfat) along the sabil roofline
  for (let side = 0; side < 4; side++) {
    const cg = new THREE.Group();
    cg.rotation.y = (side * Math.PI) / 2;
    for (let k = -3; k <= 3; k++) {
      const mx = k * 0.38;
      addBeveledBlock(cg, 0.2, 0.11, 0.08, pearl, mx, roofDeckY + 0.11, 1.36, {
        bevel: 0.008,
        seed: 1560 + side * 8 + k,
      });
      addBeveledBlock(cg, 0.11, 0.11, 0.075, emerald, mx, roofDeckY + 0.2, 1.36, {
        bevel: 0.006,
        rz: Math.PI / 4,
        seed: 1590 + side * 8 + k,
      });
    }
    stageGroups[10].add(cg);
  }

  // Stage 11: Transition octagonal stone squinch drum with arched lancet lights & brass collar
  const drumBaseY = roofDeckY + 0.06;
  addShaded(stageGroups[11], new THREE.CylinderGeometry(1.14, 1.24, 0.22, 8), pearlWarm, {
    y: drumBaseY + 0.11,
    ry: Math.PI / 8,
    seed: 1620,
  });
  addShaded(stageGroups[11], new THREE.CylinderGeometry(1.02, 1.08, 0.44, 8), pearl, {
    y: drumBaseY + 0.44,
    ry: Math.PI / 8,
    seed: 1621,
  });
  // Recessed emerald-and-indigo clerestory lancets around all 8 drum facets
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addBeveledBlock(
      stageGroups[11],
      0.24,
      0.28,
      0.06,
      indigo,
      Math.sin(a) * 1.0,
      drumBaseY + 0.44,
      Math.cos(a) * 1.0,
      { bevel: 0.008, ry: a, seed: 1625 + i },
    );
    addMesh(
      stageGroups[11],
      new THREE.BoxGeometry(0.14, 0.2, 0.03),
      emissiveGlow(0xffd782, 1.05),
      Math.sin(a) * 1.02,
      drumBaseY + 0.44,
      Math.cos(a) * 1.02,
      false,
      false,
    ).rotation.y = a;
  }
  addShaded(stageGroups[11], new THREE.CylinderGeometry(1.08, 1.04, 0.08, 8), emerald, {
    y: drumBaseY + 0.69,
    ry: Math.PI / 8,
    seed: 1636,
  });

  // =========================================================================
  // STAGES 12..15 — FLUTED PEARL-WHITE RIBBED DOME, CUPOLETTES & BRASS CRESCENT
  // =========================================================================
  const domeBaseY = drumBaseY + 0.72;

  // Stage 12: Luminous fluted pearl-white pointed ribbed dome
  addRibbedDome(stageGroups[12], {
    x: 0,
    y: domeBaseY,
    z: 0,
    radius: 0.98,
    height: 1.32,
    style: 'pointed',
    domeColor: pearl,
    ribColor: pearlWarm,
    drumColor: emerald,
    drumHeight: 0.12,
    ribs: 12,
    segs: 12,
    finial: 'none',
    seed: 1640,
  });

  // Stage 13: Four corner emerald-glazed miniature lantern cupolettes anchoring the sabil roof
  for (const [cx, cz] of [
    [-1.16, -1.16],
    [1.16, -1.16],
    [-1.16, 1.16],
    [1.16, 1.16],
  ]) {
    addShaded(stageGroups[13], new THREE.CylinderGeometry(0.16, 0.18, 0.26, 8), pearl, {
      x: cx,
      y: roofDeckY + 0.19,
      z: cz,
      seed: 1650,
    });
    addRibbedDome(stageGroups[13], {
      x: cx,
      y: roofDeckY + 0.32,
      z: cz,
      radius: 0.17,
      height: 0.22,
      style: 'pointed',
      domeColor: emerald,
      ribColor: brass,
      drumHeight: 0.02,
      ribs: 6,
      segs: 8,
      finial: 'orb',
      finialColor: brass,
      seed: 1654,
    });
  }

  // Stage 14: Intricate burnished-brass apex collar & geometric lotus crown base
  const domeApexY = domeBaseY + 1.44;
  addShaded(stageGroups[14], new THREE.CylinderGeometry(0.14, 0.26, 0.12, 8), brass, {
    y: domeApexY + 0.04,
    roughness: 0.34,
    metalness: 0.58,
    seed: 1670,
  });
  addShaded(stageGroups[14], new THREE.CylinderGeometry(0.09, 0.13, 0.14, 8), emeraldBright, {
    y: domeApexY + 0.16,
    seed: 1671,
  });

  // Stage 15: Burnished brass crescent finial crowning the fluted pearl dome
  const finialG = new THREE.Group();
  finialG.position.set(0, domeApexY + 0.22, 0);
  addMesh(finialG, new THREE.CylinderGeometry(0.024, 0.036, 0.44, 6), brassMat, 0, 0.22, 0);
  addMesh(finialG, new THREE.OctahedronGeometry(0.085, 0), brassMat, 0, 0.18, 0);
  addMesh(finialG, new THREE.OctahedronGeometry(0.06, 0), brassMat, 0, 0.34, 0);
  // Sculpted burnished-brass crescent horns at top of mast
  const hornCurve = new THREE.TorusGeometry(0.14, 0.028, 6, 12, Math.PI * 1.42);
  const hornMesh = addMesh(finialG, hornCurve, brassMat, 0, 0.56, 0);
  hornMesh.rotation.z = Math.PI * 0.79;
  stageGroups[15].add(finialG);

  // =========================================================================
  // EMBELLISHMENTS 0..3 — PALMS/PLANTERS, FANOUS LANTERNS, SHIMMER & SHAWWAL MOON
  // (100% STRICTLY ANICONIC — ZERO HUMAN OR ANIMAL FIGURINES!)
  // =========================================================================

  // Embellishment [0]: Potted date palms, emerald ceramic planters & sculpted geometric stone benches
  const palmSpots: { x: number; z: number; rotY: number; scale: number }[] = [
    { x: -2.02, z: 1.98, rotY: 0.4, scale: 0.76 },
    { x: 2.02, z: 1.98, rotY: 2.5, scale: 0.74 },
    { x: -2.02, z: -1.98, rotY: 4.1, scale: 0.78 },
    { x: 2.02, z: -1.98, rotY: 5.4, scale: 0.75 },
  ];
  palmSpots.forEach((p, idx) => {
    // Octagonal emerald glazed ceramic planter with burnished brass rim
    addShaded(embellishmentGroups[0], new THREE.CylinderGeometry(0.32, 0.24, 0.3, 8), emerald, {
      x: p.x,
      y: 0.5,
      z: p.z,
      seed: 1700 + idx * 4,
    });
    addShaded(embellishmentGroups[0], new THREE.CylinderGeometry(0.35, 0.33, 0.06, 8), brass, {
      x: p.x,
      y: 0.66,
      z: p.z,
      roughness: 0.36,
      metalness: 0.52,
      seed: 1701 + idx * 4,
    });
    addPalmTree(embellishmentGroups[0], p.x, 0.64, p.z, {
      scale: p.scale,
      height: 1.55,
      lean: 0.22,
      rotY: p.rotY,
      leafColor: 0x2f8754,
      highlightColor: 0x4ca66b,
      fronds: 7,
      seed: 1720 + idx * 11,
    });
  });

  // Sculpted geometric pearl-limestone courtyard benches & emerald ceramic herb planters
  const benchCoords: { x: number; z: number; rotY: number }[] = [
    { x: -1.38, z: 2.18, rotY: 0 },
    { x: 1.38, z: 2.18, rotY: 0 },
    { x: -1.38, z: -2.18, rotY: 0 },
    { x: 1.38, z: -2.18, rotY: 0 },
  ];
  benchCoords.forEach((b, idx) => {
    const bg = new THREE.Group();
    bg.position.set(b.x, 0.35, b.z);
    bg.rotation.y = b.rotY;
    addBeveledBlock(bg, 0.68, 0.08, 0.28, pearl, 0, 0.22, 0, { bevel: 0.01, seed: 1760 + idx });
    addBeveledBlock(bg, 0.12, 0.2, 0.24, pearlWarm, -0.24, 0.1, 0, {
      bevel: 0.008,
      seed: 1765 + idx,
    });
    addBeveledBlock(bg, 0.12, 0.2, 0.24, pearlWarm, 0.24, 0.1, 0, {
      bevel: 0.008,
      seed: 1770 + idx,
    });
    // Emerald geometric cushion/tile strip inlaid on bench top
    addBeveledBlock(bg, 0.52, 0.025, 0.18, emerald, 0, 0.268, 0, {
      bevel: 0.004,
      seed: 1775 + idx,
    });
    embellishmentGroups[0].add(bg);
  });

  // Embellishment [1]: Glowing pierced-brass fanous lanterns inside the mashrabiya arches + dome glow
  const fanousLanterns: THREE.Group[] = [];
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    const fg = new THREE.Group();
    fg.rotation.y = a;
    for (const lx of [-0.51, 0.51]) {
      const lan = addGlowingLantern(fg, {
        x: lx,
        y: courtY + 1.18,
        z: pierOff,
        scale: 0.68,
        style: 'brass',
        color: 0xffcb62,
        frameColor: brass,
        cordLength: 0.18,
        seed: 1800 + side * 6,
      });
      fanousLanterns.push(lan);
    }
    embellishmentGroups[1].add(fg);
  }
  // Golden volumetric dome illumination washing softly around the fluted pearl dome
  const domeLightMat = createVolumetricBeam({
    topRadius: 0.72,
    bottomRadius: 1.48,
    height: 2.35,
    color: 0xffe296,
    opacity: 0.17,
  });
  addMesh(
    embellishmentGroups[1],
    domeLightMat.geometry,
    domeLightMat.material,
    0,
    domeBaseY + 0.92,
    0,
    false,
    false,
  );

  // Embellishment [2]: Shimmering pool light reflections & fountain water glints (lanterns also sway)
  const poolReflections: THREE.Mesh[] = [];
  const reflMat = new THREE.MeshBasicMaterial({
    color: 0xffe6a6,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rx = Math.cos(a) * 0.54;
    const rz = Math.sin(a) * 0.54;
    const rm = addMesh(
      embellishmentGroups[2],
      new THREE.OctahedronGeometry(0.055, 0),
      reflMat,
      rx,
      courtY + 0.115,
      rz,
      false,
      false,
    );
    rm.scale.set(1.4, 0.22, 1.4);
    rm.userData = { phase: i * 0.95 };
    poolReflections.push(rm);
  }
  // Gentle expanding geometric water ripple ring around the sabil fountain base
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xbef7f5,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rippleRing = addMesh(
    embellishmentGroups[2],
    new THREE.RingGeometry(0.32, 0.37, 8),
    rippleMat,
    0,
    courtY + 0.125,
    0,
    false,
    false,
  );
  rippleRing.rotation.x = -Math.PI / 2;

  // Embellishment [3]: Luminous Shawwal crescent moon, 8-point starlight & golden twilight motes
  const shawwalMoon = addCrescentMoon(embellishmentGroups[3], {
    x: 0.95,
    y: 5.55,
    z: -0.55,
    rotY: -0.25,
    radius: 0.54,
    depth: 0.12,
    color: 0xffe69c,
    starColor: 0xfff6d2,
    emissiveIntensity: 1.38,
    includeStars: true,
    seed: 1860,
  });

  // Crisp orbiting 8-point geometric starlight pendants encircling the upper dome sky
  const starOrbit = new THREE.Group();
  starOrbit.position.set(0, 4.75, 0);
  const starGlowMat = emissiveGlow(0xffebad, 1.35);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const sr = 2.05 + (i % 2) * 0.35;
    const sy = ((i % 3) - 1) * 0.34;
    const starG = new THREE.Group();
    starG.position.set(Math.cos(a) * sr, sy, Math.sin(a) * sr);
    addMesh(starG, new THREE.BoxGeometry(0.14, 0.14, 0.04), starGlowMat, 0, 0, 0, false, false);
    const rotSq = addMesh(
      starG,
      new THREE.BoxGeometry(0.14, 0.14, 0.04),
      starGlowMat,
      0,
      0,
      0,
      false,
      false,
    );
    rotSq.rotation.z = Math.PI / 4;
    starG.userData = { baseY: sy, phase: i * 1.15 };
    starOrbit.add(starG);
  }
  embellishmentGroups[3].add(starOrbit);

  const twilightMotes = addDriftingParticles(embellishmentGroups[3], {
    count: 20,
    kind: 'mote',
    colors: [0xffd875, 0xffe9a8, 0x56d8b5],
    spread: 3.1,
    minY: 1.0,
    maxY: 5.2,
    size: 0.056,
    seed: 1890,
  });

  return {
    root,
    islandGroup,
    blueprintGroup,
    stageGroups,
    embellishmentGroups,
    hearthLight,
    atmosphere: EID_AL_FITR_ATMOSPHERE,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      // Gently swaying pierced-brass fanous lanterns inside the mashrabiya arches
      const swayAmp = embellishmentTier >= 3 ? 0.095 : 0.035;
      fanousLanterns.forEach((lan, idx) => {
        lan.rotation.z = Math.sin(elapsed * 1.65 + idx * 0.9) * swayAmp;
        lan.rotation.x = Math.cos(elapsed * 1.35 + idx * 1.2) * swayAmp * 0.6;
      });

      // Soft pulsing dome illumination
      domeLightMat.material.opacity = 0.15 + Math.sin(elapsed * 1.4) * 0.035;

      // Shimmering octagonal pool light reflections & expanding fountain ripple
      poolReflections.forEach((rm) => {
        const d = rm.userData as { phase: number };
        const s = 0.78 + 0.34 * (0.5 + 0.5 * Math.sin(elapsed * 2.4 + d.phase));
        rm.scale.set(1.4 * s, 0.22, 1.4 * s);
      });
      const rPhase = (elapsed * 0.42) % 1;
      rippleRing.scale.setScalar(0.85 + rPhase * 1.25);
      rippleMat.opacity = (1 - rPhase) * 0.34;

      // Shawwal crescent gentle hover, 8-point starlight twinkle & golden twilight motes
      shawwalMoon.position.y = 5.55 + Math.sin(elapsed * 0.85) * 0.1;
      starOrbit.rotation.y = elapsed * 0.18;
      starOrbit.children.forEach((st) => {
        const d = st.userData as { baseY: number; phase: number };
        st.position.y = d.baseY + Math.sin(elapsed * 1.6 + d.phase) * 0.09;
        st.rotation.y = elapsed * 0.9 + d.phase;
      });
      twilightMotes.particles.forEach((p) => {
        const span = 4.2;
        const cycleY = (((p.baseY - 1.0 + elapsed * p.speed * 0.32) % span) + span) % span;
        p.mesh.position.y = 1.0 + cycleY;
        p.mesh.position.x = p.baseX + Math.sin(elapsed * 0.75 + p.phase) * 0.2;
        p.mesh.position.z = p.baseZ + Math.cos(elapsed * 0.68 + p.phase) * 0.2;
        p.mesh.rotation.y = elapsed * p.spinSpeed;
      });

      // Hearth light rule: 0 when structuralStage < 8 && embellishmentTier < 2, smoothly in (0, 1.8] when lit
      const lit = structuralStage >= 8 || embellishmentTier >= 2;
      if (!lit) {
        hearthLight.intensity = 0;
      } else {
        const stageFactor = Math.min(1, Math.max(0.35, (structuralStage - 7) / 9));
        const tierBoost = embellishmentTier >= 2 ? 0.38 : 0;
        const pulse = 0.075 * Math.sin(elapsed * 2.3);
        hearthLight.intensity = Math.min(
          1.8,
          Math.max(0.2, 0.96 * stageFactor + tierBoost + pulse),
        );
      }
    },
  };
}
