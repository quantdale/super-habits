import * as THREE from 'three';
import {
  addArchFacade,
  addArchRow,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addCarvedStairs,
  addCrescentMoon,
  addDriftingParticles,
  addGlowingLantern,
  addMesh,
  addMinaret,
  addPalmTree,
  addSculptedCloud,
  addShaded,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
  type MonumentAtmosphere,
} from '@/reboot/components/monument3d/archKit';
import { loftProfile } from '@/reboot/studio3d/sculptKit';

const EID_AL_ADHA_ATMOSPHERE: MonumentAtmosphere = {
  dayBg: 0xf7eee2,
  goldenBg: 0xf7d7b2,
  twilightBg: 0x261f33,
  darkBg: 0x161221,
  sunColor: 0xffebd0,
  hemiSky: 0xfae6ce,
  hemiGround: 0x8f6b49,
};

/**
 * Helper: Builds a sculpted terracotta hospitality water amphora jar with flared lip & twin handles.
 */
function addHospitalityAmphora(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  opts: { scale?: number; clayColor: number; bandColor: number; seed: number },
): THREE.Group {
  const { scale = 1, clayColor, bandColor, seed } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  const jarGeo = loftProfile(
    [
      { y: 0, rx: 0.08, rz: 0.08 },
      { y: 0.14, rx: 0.155, rz: 0.155 },
      { y: 0.28, rx: 0.14, rz: 0.14 },
      { y: 0.37, rx: 0.068, rz: 0.068 },
      { y: 0.44, rx: 0.095, rz: 0.095 },
    ],
    8,
  );
  addShaded(g, jarGeo, clayColor, { jitter: 0.04, seed: seed + 1 });
  // Painted deep-teal decorative band around amphora shoulder
  addShaded(g, new THREE.CylinderGeometry(0.148, 0.154, 0.045, 8), bandColor, {
    y: 0.24,
    seed: seed + 2,
  });
  // Twin curved lug handles
  for (const sx of [-1, 1]) {
    addBeveledBlock(g, 0.045, 0.13, 0.032, clayColor, sx * 0.12, 0.33, 0, {
      bevel: 0.006,
      rz: sx * -0.26,
      seed: seed + 4 + sx,
    });
  }

  parent.add(g);
  return g;
}

/**
 * Festival 14 — EID AL-ADHA: Ablaq Hospitality Gateway (Twin-Minaret Stone Caravanserai)
 *
 * Strictly aniconic desert caravanserai stone plaza island with a monumental
 * Levantine/Anatolian alternating cream-and-ochre ablaq striped masonry gateway,
 * deeply recessed stepped geometric muqarnas portal vault with deep-teal tile inlay,
 * flanked symmetrically by two slender octagonal stone lantern minarets framing an
 * open hospitality courtyard with shaded arcades.
 */
export function buildFestEidAlAdha(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(EID_AL_ADHA_ATMOSPHERE, {
    color: 0xffb85c,
    intensity: 0,
    distance: 8.6,
    decay: 1.5,
    x: 0,
    y: 1.95,
    z: 0.85,
  });
  const { root, islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } =
    scaffold;

  // Levantine / Anatolian Ablaq Caravanserai palette (strictly aniconic)
  const cream = 0xf2e8d5;
  const creamShadow = 0xddd0b8;
  const ochre = 0xc98a4b;
  const sienna = 0xb5653b;
  const teal = 0x1f6f78;
  const tealBright = 0x2f9099;
  const desertSand = 0xdec49b;
  const cedar = 0x5c3b24;
  const brass = 0xdfa43b;

  const brassMat = matte(brass, 0.34, 0.56);

  // --- Desert Caravanserai Stone Plaza Island ---
  buildSculptedIsland(islandGroup, {
    topColor: desertSand,
    rimColor: 0xc29768,
    rockColor: 0x996e47,
    deepRockColor: 0x6d4a30,
    radius: 3.48,
    depth: 1.8,
    sides: 11,
    cragginess: 0.24,
    seed: 1401,
  });

  // --- Custom Architectural Blueprint Wireframe (Twin-Minaret Pishtaq Gateway + Open Courtyard) ---
  addBlueprintBox(blueprintGroup, 4.75, 0.24, 4.4, 0, 0.24, -0.05, teal);
  // Monumental central ablaq pishtaq gateway slab
  addBlueprintBox(blueprintGroup, 2.38, 2.75, 0.82, 0, 1.72, 1.12, ochre);
  // Flanking twin slender octagonal minarets
  addBlueprintCylinder(blueprintGroup, 0.22, 0.26, 3.25, 8, -1.56, 2.02, 1.12, teal);
  addBlueprintCone(blueprintGroup, 0.24, 0.92, 8, -1.56, 4.12, 1.12, teal);
  addBlueprintCylinder(blueprintGroup, 0.22, 0.26, 3.25, 8, 1.56, 2.02, 1.12, teal);
  addBlueprintCone(blueprintGroup, 0.24, 0.92, 8, 1.56, 4.12, 1.12, teal);
  // Open U-shaped caravanserai courtyard walls behind the gateway
  addBlueprintBox(blueprintGroup, 4.1, 1.32, 2.65, 0, 1.02, -0.58, ochre);

  // =========================================================================
  // STAGES 0..3 — CARAVANSERAI PLAZA, ENTRY STEPS, COURTYARD STAR & PLINTHS
  // =========================================================================

  // Stage 0: Broad carved sandstone caravanserai plaza base & perimeter retaining curb
  const plazaY = 0.36;
  addBeveledBlock(stageGroups[0], 4.84, 0.18, 4.46, ochre, 0, 0.21, -0.04, {
    bevel: 0.024,
    seed: 1410,
  });
  addBeveledBlock(stageGroups[0], 4.6, 0.09, 4.22, cream, 0, 0.32, -0.04, {
    bevel: 0.015,
    seed: 1411,
  });

  // Stage 1: Welcoming wide stepped stone courtyard entrance stairs & mounting blocks
  addCarvedStairs(stageGroups[1], {
    steps: 4,
    width: 1.62,
    totalHeight: 0.34,
    totalDepth: 0.62,
    color: cream,
    cheekColor: ochre,
    x: 0,
    y: 0.12,
    z: 2.34,
    rotY: Math.PI,
    hasCheeks: true,
    seed: 1415,
  });
  // Carved sandstone traveler mounting blocks flanking the entrance approach
  for (const sx of [-1.24, 1.24]) {
    addBeveledBlock(stageGroups[1], 0.36, 0.26, 0.36, sienna, sx, 0.48, 2.04, {
      bevel: 0.016,
      seed: 1418,
    });
    addBeveledBlock(stageGroups[1], 0.4, 0.07, 0.4, cream, sx, 0.63, 2.04, {
      bevel: 0.01,
      seed: 1419,
    });
  }

  // Stage 2: Raised open hospitality courtyard stone floor with central deep-teal 8-point star inlay
  const courtZ = -0.52;
  addBeveledBlock(stageGroups[2], 3.84, 0.1, 2.86, creamShadow, 0, plazaY + 0.05, courtZ, {
    bevel: 0.014,
    seed: 1422,
  });
  addBeveledBlock(stageGroups[2], 1.44, 0.032, 1.44, teal, 0, plazaY + 0.11, courtZ, {
    bevel: 0.004,
    seed: 1423,
  });
  addBeveledBlock(stageGroups[2], 1.44, 0.036, 1.44, sienna, 0, plazaY + 0.112, courtZ, {
    bevel: 0.004,
    ry: Math.PI / 4,
    seed: 1424,
  });
  addBeveledBlock(stageGroups[2], 0.92, 0.038, 0.92, cream, 0, plazaY + 0.115, courtZ, {
    bevel: 0.004,
    seed: 1425,
  });

  // Stage 3: Heavy banded masonry plinth foundations for central gateway piers & twin minarets
  const gateZ = 1.12;
  const minaretX = 1.56;
  // Twin minaret square stepped plinth bases
  for (const sx of [-minaretX, minaretX]) {
    addBeveledBlock(stageGroups[3], 0.78, 0.3, 0.78, ochre, sx, plazaY + 0.15, gateZ, {
      bevel: 0.018,
      seed: 1430,
    });
    addBeveledBlock(stageGroups[3], 0.68, 0.22, 0.68, cream, sx, plazaY + 0.4, gateZ, {
      bevel: 0.015,
      seed: 1432,
    });
  }
  // Gateway threshold paving & flanking pier base plinths
  addBeveledBlock(stageGroups[3], 2.48, 0.14, 0.94, ochre, 0, plazaY + 0.07, gateZ, {
    bevel: 0.015,
    seed: 1435,
  });

  // =========================================================================
  // STAGES 4..7 — ABLAQ STRIPED GATEWAY PIERS, PORTAL ARCH & COURTYARD ARCADES
  // =========================================================================
  const gateBaseY = plazaY + 0.14;

  // Stage 4: Lower courses of alternating cream-and-ochre ABLAQ striped masonry gateway piers
  const lowerCourses = 7;
  const courseH = 0.22;
  for (let c = 0; c < lowerCourses; c++) {
    const col = c % 2 === 0 ? cream : c % 4 === 1 ? ochre : sienna;
    const cy = gateBaseY + c * courseH + courseH * 0.5;
    for (const sx of [-0.88, 0.88]) {
      addBeveledBlock(stageGroups[4], 0.66, courseH - 0.008, 0.84, col, sx, cy, gateZ, {
        bevel: 0.012,
        seed: 1440 + c * 3 + (sx > 0 ? 1 : 0),
      });
    }
  }
  // Carved recessed side hospitality niches on the front face of both ablaq gateway piers
  for (const sx of [-0.88, 0.88]) {
    addBeveledBlock(stageGroups[4], 0.34, 0.86, 0.08, teal, sx, gateBaseY + 0.68, gateZ + 0.41, {
      bevel: 0.008,
      seed: 1465,
    });
  }

  // Stage 5: Monumental recessed pointed caravanserai portal arch & open studded cedar gates
  addArchFacade(stageGroups[5], {
    x: 0,
    y: gateBaseY,
    z: gateZ - 0.16,
    width: 1.48,
    height: 1.72,
    depth: 0.44,
    archWidth: 1.06,
    archHeight: 1.38,
    style: 'pointed',
    color: cream,
    archivoltColor: sienna,
    keystoneColor: teal,
    seed: 1470,
  });
  // Alternating ablaq stone joggled voussoir accents framing the inner doorway
  addBeveledBlock(stageGroups[5], 1.18, 0.16, 0.18, ochre, 0, gateBaseY + 1.54, gateZ + 0.08, {
    bevel: 0.01,
    seed: 1475,
  });
  // Open welcoming dark cedar caravanserai doors folded back inside the passage
  for (const sx of [-0.46, 0.46]) {
    addBeveledBlock(stageGroups[5], 0.08, 1.08, 0.42, cedar, sx, gateBaseY + 0.54, gateZ - 0.18, {
      bevel: 0.008,
      seed: 1478,
    });
  }

  // Stage 6: West & East shaded caravanserai hospitality courtyard arcades
  const arcadeY = plazaY + 0.08;
  for (const side of [-1, 1]) {
    addArchRow(stageGroups[6], {
      x: side * 1.88,
      y: arcadeY,
      z: -0.46,
      rotY: Math.PI / 2,
      count: 4,
      bayWidth: 0.68,
      height: 1.18,
      depth: 0.24,
      archWidth: 0.44,
      archHeight: 0.88,
      style: 'pointed',
      color: cream,
      trimColor: ochre,
      pierColor: sienna,
      includeCornice: true,
      seed: 1485 + (side > 0 ? 10 : 0),
    });
    // Outer backing masonry wall enclosing the shaded arcade gallery
    addBeveledBlock(stageGroups[6], 0.2, 1.22, 2.86, ochre, side * 2.18, arcadeY + 0.61, -0.46, {
      bevel: 0.018,
      seed: 1502,
    });
  }

  // Stage 7: North back hospitality cloister wall with recessed arched resting alcoves
  addArchRow(stageGroups[7], {
    x: 0,
    y: arcadeY,
    z: -1.82,
    count: 5,
    bayWidth: 0.72,
    height: 1.24,
    depth: 0.24,
    archWidth: 0.46,
    archHeight: 0.92,
    style: 'pointed',
    color: cream,
    trimColor: ochre,
    pierColor: sienna,
    includeCornice: true,
    seed: 1510,
  });
  addBeveledBlock(stageGroups[7], 4.46, 1.28, 0.22, sienna, 0, arcadeY + 0.64, -2.06, {
    bevel: 0.018,
    seed: 1518,
  });

  // =========================================================================
  // STAGES 8..11 — STEPPED MUQARNAS PORTAL VAULT, UPPER ABLAQ PISHTAQ & FRIEZE
  // =========================================================================

  // Stage 8: Deeply recessed stepped geometric MUQARNAS portal vault with deep-teal tile inlay
  const muqarnasBaseY = gateBaseY + 1.38;
  const muqarnasTiers = 5;
  for (let t = 0; t < muqarnasTiers; t++) {
    const frac = t / (muqarnasTiers - 1);
    const tierY = muqarnasBaseY + t * 0.18;
    const spanW = 1.06 + frac * 0.14;
    const zPos = gateZ - 0.14 + frac * 0.44;
    const cells = 5 - Math.floor(t * 0.5);
    const cellW = spanW / cells;
    for (let c = 0; c < cells; c++) {
      const cx = -spanW / 2 + (c + 0.5) * cellW;
      const isTeal = (t + c) % 2 === 0;
      // Corbelled faceted muqarnas stalactite prism
      addBeveledBlock(
        stageGroups[8],
        cellW * 0.92,
        0.19,
        0.16,
        isTeal ? teal : cream,
        cx,
        tierY,
        zPos,
        { bevel: 0.016, seed: 1530 + t * 8 + c },
      );
      // Lower pointed honeycomb facet tucked under each corbel
      addShaded(
        stageGroups[8],
        new THREE.ConeGeometry(cellW * 0.36, 0.16, 4),
        isTeal ? tealBright : ochre,
        {
          x: cx,
          y: tierY - 0.12,
          z: zPos + 0.03,
          rx: Math.PI,
          ry: Math.PI / 4,
          seed: 1570 + t * 8 + c,
        },
      );
    }
  }

  // Stage 9: Upper alternating cream-and-ochre ABLAQ pishtaq frame & deep-teal geometric spandrels
  const upperStartY = gateBaseY + lowerCourses * courseH;
  const upperCourses = 5;
  for (let c = 0; c < upperCourses; c++) {
    const col = c % 2 === 0 ? ochre : cream;
    const cy = upperStartY + c * courseH + courseH * 0.5;
    if (c < 3) {
      // Flanking pier courses framing the upper muqarnas hood
      for (const sx of [-0.88, 0.88]) {
        addBeveledBlock(stageGroups[9], 0.66, courseH - 0.008, 0.84, col, sx, cy, gateZ, {
          bevel: 0.012,
          seed: 1610 + c * 3 + (sx > 0 ? 1 : 0),
        });
      }
    } else {
      // Continuous monumental horizontal ablaq lintel courses spanning the full pishtaq width
      addBeveledBlock(stageGroups[9], 2.42, courseH - 0.008, 0.84, col, 0, cy, gateZ, {
        bevel: 0.014,
        seed: 1622 + c,
      });
    }
  }
  // Deep-teal glazed geometric spandrel medallions on the pishtaq facade
  for (const sx of [-0.88, 0.88]) {
    addBeveledBlock(stageGroups[9], 0.28, 0.28, 0.06, teal, sx, upperStartY + 0.38, gateZ + 0.42, {
      bevel: 0.008,
      rz: Math.PI / 4,
      seed: 1630,
    });
    addBeveledBlock(stageGroups[9], 0.14, 0.14, 0.08, brass, sx, upperStartY + 0.38, gateZ + 0.43, {
      bevel: 0.005,
      roughness: 0.36,
      metalness: 0.54,
      seed: 1632,
    });
  }

  // Stage 10: Shaded courtyard arcade roof decks & stepped sandstone parapet battlements
  const arcadeRoofY = arcadeY + 1.24;
  addBeveledBlock(stageGroups[10], 0.64, 0.12, 2.94, creamShadow, -2.02, arcadeRoofY, -0.46, {
    bevel: 0.014,
    seed: 1640,
  });
  addBeveledBlock(stageGroups[10], 0.64, 0.12, 2.94, creamShadow, 2.02, arcadeRoofY, -0.46, {
    bevel: 0.014,
    seed: 1641,
  });
  addBeveledBlock(stageGroups[10], 4.56, 0.12, 0.64, creamShadow, 0, arcadeRoofY + 0.02, -1.94, {
    bevel: 0.014,
    seed: 1642,
  });
  // Rhythmic caravanserai sandstone crenellation merlons crowning the side & back parapets
  for (let i = -4; i <= 4; i++) {
    addBeveledBlock(stageGroups[10], 0.24, 0.18, 0.12, cream, i * 0.48, arcadeRoofY + 0.16, -2.18, {
      bevel: 0.008,
      seed: 1650 + i,
    });
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      addBeveledBlock(
        stageGroups[10],
        0.12,
        0.18,
        0.24,
        ochre,
        side * 2.26,
        arcadeRoofY + 0.15,
        -1.66 + i * 0.58,
        { bevel: 0.008, seed: 1665 + i },
      );
    }
  }

  // Stage 11: Ornate deep-teal geometric frieze band & stepped crown cornice atop the pishtaq gateway
  const pishtaqTopY = upperStartY + upperCourses * courseH;
  addBeveledBlock(stageGroups[11], 2.52, 0.22, 0.9, teal, 0, pishtaqTopY + 0.11, gateZ, {
    bevel: 0.015,
    seed: 1680,
  });
  // Abstract geometric diamond-and-star brass frieze inlays along the teal band
  for (let k = -3; k <= 3; k++) {
    addBeveledBlock(
      stageGroups[11],
      0.13,
      0.13,
      0.04,
      k % 2 === 0 ? brass : cream,
      k * 0.34,
      pishtaqTopY + 0.11,
      gateZ + 0.455,
      { bevel: 0.005, rz: Math.PI / 4, seed: 1685 + k },
    );
  }
  addBeveledBlock(stageGroups[11], 2.66, 0.14, 0.98, cream, 0, pishtaqTopY + 0.29, gateZ, {
    bevel: 0.018,
    seed: 1695,
  });
  // Stepped ablaq merlon battlements across the monumental gateway crest
  for (let k = -4; k <= 4; k++) {
    addBeveledBlock(
      stageGroups[11],
      0.18,
      0.16,
      0.12,
      k % 2 === 0 ? sienna : cream,
      k * 0.29,
      pishtaqTopY + 0.44,
      gateZ + 0.38,
      { bevel: 0.008, seed: 1700 + k },
    );
  }

  // =========================================================================
  // STAGES 12..15 — TWIN OCTAGONAL LANTERN MINARETS, PORTICO CANOPIES & FINIALS
  // =========================================================================

  // Stage 12: Banded ablaq transitional octagonal pedestals for both flanking minarets
  const minBaseY = plazaY + 0.5;
  for (const sx of [-minaretX, minaretX]) {
    addShaded(stageGroups[12], new THREE.CylinderGeometry(0.32, 0.36, 0.24, 8), sienna, {
      x: sx,
      y: minBaseY + 0.12,
      z: gateZ,
      seed: 1715,
    });
    addShaded(stageGroups[12], new THREE.CylinderGeometry(0.28, 0.32, 0.18, 8), teal, {
      x: sx,
      y: minBaseY + 0.33,
      z: gateZ,
      seed: 1717,
    });
  }

  // Stage 13: Twin slender octagonal stone lantern minarets flanking the ablaq gateway symmetrically
  const minaretStartY = minBaseY + 0.38;
  const minaretH = 3.65;
  for (const [idx, sx] of ([-minaretX, minaretX] as const).entries()) {
    addMinaret(stageGroups[13], {
      x: sx,
      y: minaretStartY,
      z: gateZ,
      radius: 0.21,
      height: minaretH,
      sides: 8,
      shaftColor: cream,
      trimColor: ochre,
      capColor: teal,
      goldColor: brass,
      balconies: 2,
      seed: 1725 + idx * 45,
    });
  }

  // Stage 14: Shaded timber-and-terracotta courtyard portico awnings & corner caravanserai turrets
  for (const side of [-1, 1]) {
    // Warm sienna awnings extending slightly inward over the shaded hospitality arcades
    addBeveledBlock(
      stageGroups[14],
      0.46,
      0.06,
      2.62,
      sienna,
      side * 1.56,
      arcadeRoofY - 0.1,
      -0.46,
      { bevel: 0.008, rz: side * 0.26, seed: 1810 },
    );
    // Rear corner fortified caravanserai turret bastions
    addShaded(stageGroups[14], new THREE.CylinderGeometry(0.32, 0.36, 1.52, 8), ochre, {
      x: side * 2.24,
      y: arcadeY + 0.76,
      z: -2.04,
      seed: 1814,
    });
    addShaded(stageGroups[14], new THREE.ConeGeometry(0.35, 0.36, 8), teal, {
      x: side * 2.24,
      y: arcadeY + 1.7,
      z: -2.04,
      seed: 1816,
    });
  }

  // Stage 15: Burnished-brass geometric crescent crest crowning the ablaq gateway & finial accents
  const crestY = pishtaqTopY + 0.38;
  addMesh(
    stageGroups[15],
    new THREE.CylinderGeometry(0.028, 0.042, 0.42, 6),
    brassMat,
    0,
    crestY + 0.21,
    gateZ,
  );
  addMesh(
    stageGroups[15],
    new THREE.OctahedronGeometry(0.085, 0),
    brassMat,
    0,
    crestY + 0.2,
    gateZ,
  );
  const gateCrescent = addMesh(
    stageGroups[15],
    new THREE.TorusGeometry(0.14, 0.026, 6, 12, Math.PI * 1.4),
    brassMat,
    0,
    crestY + 0.52,
    gateZ,
  );
  gateCrescent.rotation.z = Math.PI * 0.8;
  // Flanking miniature brass finial orbs on the gateway corners
  for (const sx of [-1.18, 1.18]) {
    addMesh(
      stageGroups[15],
      new THREE.CylinderGeometry(0.02, 0.03, 0.22, 6),
      brassMat,
      sx,
      crestY + 0.11,
      gateZ + 0.36,
    );
    addMesh(
      stageGroups[15],
      new THREE.OctahedronGeometry(0.055, 0),
      brassMat,
      sx,
      crestY + 0.25,
      gateZ + 0.36,
    );
  }

  // =========================================================================
  // EMBELLISHMENTS 0..3 — PALMS, AMPHORAE, MATS, PORTAL TORCHLIGHT & DUSK MOON
  // (100% STRICTLY ANICONIC — ZERO HUMAN OR ANIMAL FIGURINES!)
  // =========================================================================

  // Embellishment [0]: Desert date palms, terracotta hospitality water amphorae & woven desert mats
  addPalmTree(embellishmentGroups[0], -2.42, 0.15, 1.48, {
    scale: 0.94,
    height: 1.78,
    lean: 0.26,
    rotY: 0.5,
    leafColor: 0x3b7d4b,
    highlightColor: 0x559c5d,
    fronds: 7,
    seed: 1840,
  });
  addPalmTree(embellishmentGroups[0], 2.42, 0.15, 1.42, {
    scale: 0.9,
    height: 1.72,
    lean: 0.24,
    rotY: 2.7,
    leafColor: 0x3b7d4b,
    highlightColor: 0x559c5d,
    fronds: 7,
    seed: 1855,
  });
  addPalmTree(embellishmentGroups[0], -2.35, 0.15, -1.55, {
    scale: 0.78,
    height: 1.45,
    lean: 0.2,
    rotY: 4.5,
    leafColor: 0x3b7d4b,
    highlightColor: 0x559c5d,
    fronds: 6,
    seed: 1870,
  });

  // Sculpted terracotta hospitality water amphorae near the entrance & courtyard corners
  const amphoraCoords: { x: number; y: number; z: number; scale: number }[] = [
    { x: -1.16, y: plazaY + 0.04, z: 1.68, scale: 0.92 },
    { x: 1.16, y: plazaY + 0.04, z: 1.68, scale: 0.86 },
    { x: -1.36, y: plazaY + 0.1, z: -1.38, scale: 0.95 },
    { x: 1.36, y: plazaY + 0.1, z: -1.38, scale: 0.9 },
    { x: 1.18, y: plazaY + 0.1, z: -1.24, scale: 0.68 },
  ];
  amphoraCoords.forEach((a, idx) => {
    addHospitalityAmphora(embellishmentGroups[0], a.x, a.y, a.z, {
      scale: a.scale,
      clayColor: sienna,
      bandColor: teal,
      seed: 1890 + idx * 7,
    });
  });

  // Woven geometric desert hospitality courtyard mats (kilim carpets, strictly abstract patterns)
  const matCoords: { x: number; z: number; w: number; d: number }[] = [
    { x: -1.04, z: -0.52, w: 0.76, d: 1.24 },
    { x: 1.04, z: -0.52, w: 0.76, d: 1.24 },
  ];
  matCoords.forEach((m, idx) => {
    addBeveledBlock(embellishmentGroups[0], m.w, 0.025, m.d, sienna, m.x, plazaY + 0.115, m.z, {
      bevel: 0.004,
      seed: 1930 + idx * 5,
    });
    addBeveledBlock(
      embellishmentGroups[0],
      m.w * 0.78,
      0.028,
      m.d * 0.82,
      ochre,
      m.x,
      plazaY + 0.118,
      m.z,
      {
        bevel: 0.004,
        seed: 1931 + idx * 5,
      },
    );
    // Geometric diamond stripes woven into the courtyard mat
    for (const dz of [-0.3, 0, 0.3]) {
      addBeveledBlock(
        embellishmentGroups[0],
        0.18,
        0.032,
        0.18,
        dz === 0 ? teal : cream,
        m.x,
        plazaY + 0.122,
        m.z + dz,
        { bevel: 0.003, ry: Math.PI / 4, seed: 1940 + idx * 4 },
      );
    }
  });

  // Embellishment [1]: Warm hospitality torchlight inside the stepped muqarnas vault + glowing minaret balconies
  const portalLanterns: THREE.Group[] = [];
  // Central brass lantern hanging beneath the deeply recessed muqarnas portal vault
  portalLanterns.push(
    addGlowingLantern(embellishmentGroups[1], {
      x: 0,
      y: muqarnasBaseY + 0.1,
      z: gateZ + 0.14,
      scale: 0.88,
      style: 'brass',
      color: 0xffb84d,
      frameColor: brass,
      cordLength: 0.24,
      seed: 1960,
    }),
  );
  // Twin glowing torch-braziers warming the flanking side niches of the ablaq gateway
  const torchFlames: THREE.Mesh[] = [];
  for (const sx of [-0.88, 0.88]) {
    addMesh(
      embellishmentGroups[1],
      new THREE.CylinderGeometry(0.08, 0.05, 0.14, 6),
      brassMat,
      sx,
      gateBaseY + 0.36,
      gateZ + 0.48,
    );
    const flame = addMesh(
      embellishmentGroups[1],
      new THREE.OctahedronGeometry(0.08, 0),
      emissiveGlow(0xffad3b, 1.45),
      sx,
      gateBaseY + 0.49,
      gateZ + 0.48,
      false,
      false,
    );
    flame.scale.set(0.75, 1.35, 0.75);
    torchFlames.push(flame);
  }
  // Glowing lantern rings illuminating both twin minaret balconies
  const balc1Y = minaretStartY + minaretH * (0.14 * 1.35 + 0.62 * 0.48) + 0.08;
  const balc2Y = minaretStartY + minaretH * (0.14 * 1.35 + 0.62 * 0.9) + 0.08;
  for (const sx of [-minaretX, minaretX]) {
    for (const by of [balc1Y, balc2Y]) {
      addMesh(
        embellishmentGroups[1],
        new THREE.TorusGeometry(0.27, 0.028, 5, 8),
        emissiveGlow(0xffc966, 1.35),
        sx,
        by,
        gateZ,
        false,
        false,
      ).rotation.x = Math.PI / 2;
    }
    // Delicate hanging brass lantern at front of lower minaret balcony
    portalLanterns.push(
      addGlowingLantern(embellishmentGroups[1], {
        x: sx,
        y: balc1Y - 0.02,
        z: gateZ + 0.27,
        scale: 0.56,
        style: 'brass',
        color: 0xffc660,
        frameColor: brass,
        cordLength: 0.12,
        seed: 1975,
      }),
    );
  }
  // Warm golden hospitality beam glowing softly out of the stepped muqarnas gateway arch
  const portalBeam = createVolumetricBeam({
    topRadius: 0.36,
    bottomRadius: 0.96,
    height: 2.05,
    color: 0xffc266,
    opacity: 0.2,
  });
  const portalBeamMesh = addMesh(
    embellishmentGroups[1],
    portalBeam.geometry,
    portalBeam.material,
    0,
    gateBaseY + 0.96,
    gateZ + 0.28,
    false,
    false,
  );
  portalBeamMesh.rotation.x = 0.26;

  // Embellishment [2]: Gentle warm rising lantern/incense motes & soft courtyard brazier glow
  const risingMotes = addDriftingParticles(embellishmentGroups[2], {
    count: 22,
    kind: 'mote',
    colors: [0xffb84d, 0xffd98a, 0xf29348],
    spread: 3.0,
    minY: 0.72,
    maxY: 4.5,
    size: 0.058,
    seed: 1990,
  });
  // Softly flickering incense brazier halo resting at the hospitality courtyard heart
  const brazierHaloMat = new THREE.MeshBasicMaterial({
    color: 0xffc46b,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const brazierHalo = addMesh(
    embellishmentGroups[2],
    new THREE.RingGeometry(0.28, 0.44, 8),
    brazierHaloMat,
    0,
    plazaY + 0.14,
    courtZ,
    false,
    false,
  );
  brazierHalo.rotation.x = -Math.PI / 2;

  // Embellishment [3]: Glowing dusk crescent moon & warm amber desert evening clouds
  const duskMoon = addCrescentMoon(embellishmentGroups[3], {
    x: 0,
    y: 5.55,
    z: 0.52,
    rotY: 0.12,
    radius: 0.56,
    depth: 0.12,
    color: 0xffe296,
    starColor: 0xfff3c8,
    emissiveIntensity: 1.36,
    includeStars: true,
    seed: 2010,
  });
  const desertClouds: THREE.Group[] = [
    addSculptedCloud(embellishmentGroups[3], -2.68, 4.45, -1.25, 0.86, 0xf2caa0, 2020),
    addSculptedCloud(embellishmentGroups[3], 2.68, 4.72, -1.05, 0.8, 0xeab68b, 2028),
    addSculptedCloud(embellishmentGroups[3], 0.22, 4.95, -2.35, 0.7, 0xf7d8b4, 2036),
  ];

  return {
    root,
    islandGroup,
    blueprintGroup,
    stageGroups,
    embellishmentGroups,
    hearthLight,
    atmosphere: EID_AL_ADHA_ATMOSPHERE,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      // Gently swaying brass hospitality lanterns
      portalLanterns.forEach((lan, idx) => {
        lan.rotation.z = Math.sin(elapsed * 1.5 + idx * 1.1) * 0.07;
        lan.rotation.x = Math.cos(elapsed * 1.2 + idx * 0.8) * 0.04;
      });

      // Softly flickering hospitality portal torchlight & beam warmth
      torchFlames.forEach((fl, idx) => {
        const flick =
          1 + Math.sin(elapsed * 6.5 + idx * 2.1) * 0.12 + Math.cos(elapsed * 11.2 + idx) * 0.05;
        fl.scale.set(0.75, 1.35 * flick, 0.75);
      });
      portalBeam.material.opacity = 0.18 + Math.sin(elapsed * 3.4) * 0.038;

      // Gentle warm rising lantern/incense motes
      risingMotes.particles.forEach((p) => {
        const span = 3.78;
        const cycleY = (((p.baseY - 0.72 + elapsed * p.speed * 0.38) % span) + span) % span;
        p.mesh.position.y = 0.72 + cycleY;
        p.mesh.position.x = p.baseX + Math.sin(elapsed * 0.85 + p.phase) * 0.22;
        p.mesh.position.z = p.baseZ + Math.cos(elapsed * 0.75 + p.phase) * 0.2;
        p.mesh.rotation.y = elapsed * p.spinSpeed;
      });
      const haloPulse = (elapsed * 0.45) % 1;
      brazierHalo.scale.setScalar(0.8 + haloPulse * 1.15);
      brazierHaloMat.opacity = (1 - haloPulse) * 0.28;

      // Glowing dusk crescent moon & warm amber desert evening clouds
      duskMoon.position.y = 5.55 + Math.sin(elapsed * 0.8) * 0.09;
      desertClouds.forEach((c, idx) => {
        c.position.y =
          (idx === 0 ? 4.45 : idx === 1 ? 4.72 : 4.95) + Math.sin(elapsed * 0.6 + idx * 1.7) * 0.08;
      });

      // Hearth light rule: 0 when structuralStage < 8 && embellishmentTier < 2, smoothly in (0, 1.8] when lit
      const lit = structuralStage >= 8 || embellishmentTier >= 2;
      if (!lit) {
        hearthLight.intensity = 0;
      } else {
        const stageFactor = Math.min(1, Math.max(0.35, (structuralStage - 7) / 9));
        const tierBoost = embellishmentTier >= 2 ? 0.38 : 0;
        const flicker = 0.065 * Math.sin(elapsed * 4.2) + 0.025 * Math.cos(elapsed * 7.8);
        hearthLight.intensity = Math.min(
          1.8,
          Math.max(0.2, 0.96 * stageFactor + tierBoost + flicker),
        );
      }
    },
  };
}
