import * as THREE from 'three';
import {
  addArchFacade,
  addBalustrade,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addCarvedStairs,
  addDiyaCluster,
  addDriftingParticles,
  addFireworkBurst,
  addFlutedColumn,
  addLotusCluster,
  addMesh,
  addSculptedCloud,
  addShaded,
  addWaterPool,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * Festival 19 — DIWALI: Deepa Stepwell Ghat & Mandapa (Lamp-Lit Baori Shrine)
 *
 * Rich indigo-dusk sandstone island carved with cascading geometric crisscrossing
 * Rajasthani baori stepwell terraces descending to a dark reflective water pool,
 * inlaid geometric courtyard rangoli medallion, carved pillared mandapa porch,
 * and a gracefully curved ribbed sandstone shikhara crowned by a gilded amalaka
 * and kalasha finial.
 */
export function buildFestDiwali(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xf4e4cf,
      goldenBg: 0xf2be86,
      twilightBg: 0x26235c,
      darkBg: 0x151338,
      sunColor: 0xffd28a,
      hemiSky: 0xffe4b8,
      hemiGround: 0x8f5b3c,
    },
    { color: 0xffb347, distance: 8.5, decay: 1.5, x: 0, y: 1.95, z: -0.55 },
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

  // Signature Diwali Palette
  const sandLight = 0xdfb37b;
  const sandMid = 0xc9965c;
  const sandDeep = 0xa67140;
  const terracotta = 0xc95b3c;
  const terracottaDark = 0x993d26;
  const marigold = 0xff9f1c;
  const gold = 0xf7b801;
  const royalIndigo = 0x26235c;
  const deepWater = 0x1b1d4f;
  const magenta = 0xd83f87;
  const flameAmber = 0xffcf54;

  // --- FLOATING ISLAND: Indigo-Dusk Warm Sandstone Mesa ---
  buildSculptedIsland(islandGroup, {
    topColor: 0xd4a66e,
    rimColor: 0xb07c4a,
    rockColor: 0x5c475f,
    deepRockColor: 0x2f2957,
    radius: 3.4,
    depth: 1.85,
    sides: 12,
    cragginess: 0.2,
    seed: 1901,
  });

  // --- ARCHITECTURAL BLUEPRINT WIREFRAME ---
  const bpCol = 0xf7b801;
  addBlueprintBox(blueprintGroup, 4.2, 0.72, 4.1, 0, 0.48, 0.2, bpCol);
  addBlueprintBox(blueprintGroup, 2.5, 0.42, 1.55, 0, 0.34, 1.38, bpCol);
  addBlueprintBox(blueprintGroup, 2.2, 1.38, 1.75, 0, 1.68, -0.55, bpCol);
  addBlueprintCylinder(blueprintGroup, 0.42, 0.92, 2.35, 8, 0, 3.15, -1.22, bpCol);
  addBlueprintCone(blueprintGroup, 0.56, 0.75, 8, 0, 4.72, -1.22, bpCol);

  // --- STAGE 1 (0): Deep Sandstone Ghat Base & Sunken Stepwell Perimeter ---
  addBeveledBlock(stageGroups[0], 4.45, 0.24, 4.35, sandMid, 0, 0.24, 0.12, {
    bevel: 0.03,
    seed: 1910,
  });
  // Perimeter retaining walls framing the front sunken baori pool
  addBeveledBlock(stageGroups[0], 4.45, 0.28, 0.36, sandLight, 0, 0.38, 2.16, {
    bevel: 0.025,
    seed: 1911,
  });
  for (const sx of [-2.02, 2.02]) {
    addBeveledBlock(stageGroups[0], 0.42, 0.52, 2.45, sandMid, sx, 0.52, 1.12, {
      bevel: 0.025,
      seed: 1912 + (sx > 0 ? 1 : 0),
    });
  }
  addBeveledBlock(stageGroups[0], 4.1, 0.42, 2.4, sandDeep, 0, 0.48, -0.82, {
    bevel: 0.03,
    seed: 1915,
  });

  // --- STAGE 2 (1): Dark Reflective Stepwell Water Pool & Lower Ghat Ledge ---
  addWaterPool(stageGroups[1], {
    x: 0,
    y: 0.14,
    z: 1.32,
    width: 2.55,
    depth: 1.48,
    shape: 'rect',
    waterColor: deepWater,
    copingColor: sandLight,
    basinColor: 0x101130,
    copingHeight: 0.14,
    seed: 1920,
  });
  // Submerged lower bathing ghat steps along the water rim
  for (const [gx, gz, gw, gd] of [
    [0, 0.62, 2.35, 0.22],
    [-1.24, 1.32, 0.22, 1.3],
    [1.24, 1.32, 0.22, 1.3],
  ]) {
    addBeveledBlock(stageGroups[1], gw, 0.12, gd, sandMid, gx, 0.28, gz, {
      bevel: 0.014,
      seed: 1924,
    });
  }

  // --- STAGE 3 (2): Cascading Geometric Crisscrossing Baori Stepwell Terraces ---
  // Iconic Chand-Baori style opposing triangular mini-flights along West, East, and North walls
  const addBaoriChevronFlight = (
    parent: THREE.Object3D,
    bx: number,
    by: number,
    bz: number,
    rotY: number,
    seedBase: number,
  ) => {
    const fg = new THREE.Group();
    fg.position.set(bx, by, bz);
    fg.rotation.y = rotY;
    // Recessed shadow niche backing
    addBeveledBlock(fg, 0.72, 0.42, 0.12, sandDeep, 0, 0.21, -0.06, {
      bevel: 0.01,
      seed: seedBase,
    });
    // Left-descending & right-descending symmetric mini-steps meeting at center landing
    for (let s = 0; s < 4; s++) {
      const h = (s + 1) * 0.095;
      const offset = 0.07 + s * 0.082;
      addBeveledBlock(fg, 0.09, h, 0.18, sandLight, -offset, h * 0.5, 0.06, {
        bevel: 0.008,
        seed: seedBase + 2 + s,
      });
      addBeveledBlock(fg, 0.09, h, 0.18, sandLight, offset, h * 0.5, 0.06, {
        bevel: 0.008,
        seed: seedBase + 10 + s,
      });
    }
    // Central triangular landing step
    addBeveledBlock(fg, 0.18, 0.1, 0.22, sandMid, 0, 0.05, 0.08, {
      bevel: 0.01,
      seed: seedBase + 20,
    });
    parent.add(fg);
  };

  // North main baori staircase wall (2 tiers of crisscrossing chevron flights)
  for (const cx of [-0.72, 0, 0.72]) {
    addBaoriChevronFlight(stageGroups[2], cx, 0.28, 0.48, 0, 1930 + Math.round(cx * 10));
  }
  for (const cx of [-0.36, 0.36]) {
    addBaoriChevronFlight(stageGroups[2], cx, 0.54, 0.3, 0, 1945 + Math.round(cx * 10));
  }
  // West & East stepped baori side galleries
  for (const sz of [0.92, 1.66]) {
    addBaoriChevronFlight(stageGroups[2], -1.48, 0.34, sz, Math.PI / 2, 1955 + Math.round(sz * 10));
    addBaoriChevronFlight(stageGroups[2], 1.48, 0.34, sz, -Math.PI / 2, 1965 + Math.round(sz * 10));
  }
  // Stepped terrace stringcourses framing the baori descent
  for (const sx of [-1.72, 1.72]) {
    addBeveledBlock(stageGroups[2], 0.46, 0.36, 1.85, sandLight, sx, 0.66, 1.24, {
      bevel: 0.02,
      seed: 1978,
    });
  }

  // --- STAGE 4 (3): Elevated Sanctuary Courtyard Plinth, Front Steps & Inlaid Rangoli ---
  addBeveledBlock(stageGroups[3], 3.92, 0.24, 2.38, sandLight, 0, 0.84, -0.78, {
    bevel: 0.028,
    seed: 1980,
  });
  addBeveledBlock(stageGroups[3], 3.68, 0.1, 2.18, terracotta, 0, 0.94, -0.78, {
    bevel: 0.016,
    seed: 1981,
  });
  addBeveledBlock(stageGroups[3], 3.52, 0.08, 2.02, sandLight, 0, 0.98, -0.78, {
    bevel: 0.014,
    seed: 1982,
  });
  // Side access stairs climbing from west/east ghat rim onto courtyard terrace
  addCarvedStairs(stageGroups[3], {
    steps: 4,
    width: 0.56,
    totalHeight: 0.46,
    totalDepth: 0.64,
    color: sandLight,
    cheekColor: sandDeep,
    x: -1.72,
    y: 0.52,
    z: 0.36,
    seed: 1984,
  });
  addCarvedStairs(stageGroups[3], {
    steps: 4,
    width: 0.56,
    totalHeight: 0.46,
    totalDepth: 0.64,
    color: sandLight,
    cheekColor: sandDeep,
    x: 1.72,
    y: 0.52,
    z: 0.36,
    seed: 1986,
  });
  // Intricate inlaid geometric Rangoli medallion on the courtyard apron (z = -0.08)
  const rangoliY = 1.025;
  addShaded(stageGroups[3], new THREE.CylinderGeometry(0.56, 0.58, 0.024, 8), royalIndigo, {
    x: 0,
    y: rangoliY,
    z: -0.06,
    ry: Math.PI / 8,
    seed: 1988,
  });
  addShaded(stageGroups[3], new THREE.CylinderGeometry(0.42, 0.44, 0.032, 8), magenta, {
    x: 0,
    y: rangoliY + 0.008,
    z: -0.06,
    seed: 1989,
  });
  // 8 geometric lotus petal diamonds in marigold & gold
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    addShaded(
      stageGroups[3],
      new THREE.BoxGeometry(0.14, 0.036, 0.14),
      p % 2 === 0 ? marigold : gold,
      {
        x: Math.cos(a) * 0.28,
        y: rangoliY + 0.014,
        z: -0.06 + Math.sin(a) * 0.28,
        ry: a + Math.PI / 4,
        seed: 1990 + p,
      },
    );
  }
  addShaded(stageGroups[3], new THREE.CylinderGeometry(0.13, 0.14, 0.044, 8), gold, {
    x: 0,
    y: rangoliY + 0.02,
    z: -0.06,
    roughness: 0.4,
    metalness: 0.45,
    seed: 1999,
  });

  // --- STAGE 5 (4): Garbhagriha Sanctum Molded Plinth & Lower Carved Walls ---
  addBeveledBlock(stageGroups[4], 1.78, 0.22, 1.56, sandMid, 0, 1.12, -1.24, {
    bevel: 0.025,
    seed: 2001,
  });
  // Molded adhishthana stepped shrine base + warm glowing inner sanctuary wall
  addBeveledBlock(stageGroups[4], 1.54, 1.06, 1.34, sandLight, 0, 1.74, -1.26, {
    bevel: 0.025,
    seed: 2002,
  });
  // Recessed terracotta shrine portal facing south toward the stepwell
  addArchFacade(stageGroups[4], {
    x: 0,
    y: 1.22,
    z: -0.58,
    width: 1.38,
    height: 1.04,
    depth: 0.18,
    archWidth: 0.62,
    archHeight: 0.78,
    style: 'pointed',
    color: terracotta,
    archivoltColor: gold,
    keystoneColor: marigold,
    seed: 2004,
  });
  // Carved ratha buttress projections on west, east, and north sanctum faces
  for (const [rx, rz, rw, rd] of [
    [-0.82, -1.26, 0.18, 0.74],
    [0.82, -1.26, 0.18, 0.74],
    [0, -1.96, 0.78, 0.18],
  ]) {
    addBeveledBlock(stageGroups[4], rw, 1.02, rd, sandMid, rx, 1.72, rz, {
      bevel: 0.018,
      seed: 2008,
    });
  }

  // --- STAGE 6 (5): Carved Pillared Mandapa Porch Columns ---
  const mandapaPillars: [number, number][] = [
    [-0.92, 0.16],
    [0.92, 0.16],
    [-0.92, -0.48],
    [0.92, -0.48],
    [-0.36, 0.16],
    [0.36, 0.16],
  ];
  mandapaPillars.forEach(([px, pz], idx) => {
    addFlutedColumn(stageGroups[5], px, 1.02, pz, {
      height: 1.24,
      radius: 0.095,
      shaftColor: sandLight,
      trimColor: sandDeep,
      capitalAccent: terracotta,
      seed: 2015 + idx * 4,
    });
  });

  // --- STAGE 7 (6): Mandapa Carved Brackets, Cusped Lintels & Courtyard Balustrades ---
  // Front & side pierced archway beams spanning the mandapa pillars
  addArchFacade(stageGroups[6], {
    x: 0,
    y: 1.72,
    z: 0.16,
    width: 1.96,
    height: 0.56,
    depth: 0.18,
    archWidth: 0.72,
    archHeight: 0.36,
    style: 'pointed',
    color: sandLight,
    archivoltColor: terracotta,
    keystoneColor: gold,
    seed: 2040,
  });
  for (const sx of [-0.92, 0.92]) {
    addArchFacade(stageGroups[6], {
      x: sx,
      y: 1.72,
      z: -0.16,
      rotY: Math.PI / 2,
      width: 0.76,
      height: 0.56,
      depth: 0.16,
      archWidth: 0.44,
      archHeight: 0.36,
      style: 'pointed',
      color: sandLight,
      archivoltColor: sandDeep,
      seed: 2044,
    });
  }
  // Low stone kakshasana balustrades bordering the courtyard edges
  for (const sx of [-1.42, 1.42]) {
    addBalustrade(stageGroups[6], {
      length: 0.86,
      height: 0.24,
      color: sandLight,
      trimColor: sandDeep,
      x: sx,
      y: 1.02,
      z: 0.22,
      posts: 4,
      seed: 2048,
    });
  }

  // --- STAGE 8 (7): Corner Stepwell Chhatri Kiosk Piers ---
  for (const sx of [-1.88, 1.88]) {
    addBeveledBlock(stageGroups[7], 0.54, 0.42, 0.54, sandMid, sx, 0.74, 2.02, {
      bevel: 0.02,
      seed: 2055,
    });
    for (const [ox, oz] of [
      [-0.18, -0.18],
      [0.18, -0.18],
      [-0.18, 0.18],
      [0.18, 0.18],
    ]) {
      addFlutedColumn(stageGroups[7], sx + ox, 0.94, 2.02 + oz, {
        height: 0.66,
        radius: 0.042,
        shaftColor: sandLight,
        trimColor: terracotta,
        seed: 2060,
      });
    }
  }

  // --- STAGE 9 (8): Deep Overhanging Chhajja Eaves & Terracotta Frieze ---
  addBeveledBlock(stageGroups[8], 2.28, 0.12, 1.05, sandMid, 0, 2.3, -0.18, {
    bevel: 0.02,
    seed: 2070,
  });
  // Angled overhanging stone chhajja drip-eaves around mandapa
  addBeveledBlock(stageGroups[8], 2.48, 0.06, 0.26, terracotta, 0, 2.24, 0.38, {
    bevel: 0.01,
    rx: 0.32,
    seed: 2071,
  });
  for (const sx of [-1.18, 1.18]) {
    addBeveledBlock(stageGroups[8], 0.26, 0.06, 1.12, terracotta, sx, 2.24, -0.18, {
      bevel: 0.01,
      rz: sx > 0 ? -0.32 : 0.32,
      seed: 2072,
    });
  }
  // Sanctum upper cornice entablature
  addBeveledBlock(stageGroups[8], 1.88, 0.16, 1.66, sandMid, 0, 2.34, -1.26, {
    bevel: 0.022,
    seed: 2074,
  });
  addBeveledBlock(stageGroups[8], 1.98, 0.09, 1.76, terracotta, 0, 2.44, -1.26, {
    bevel: 0.014,
    seed: 2075,
  });

  // --- STAGE 10 (9): Stepped Pyramidal Phamsana Mandapa Roof & Corner Chhatri Domes ---
  for (let tier = 0; tier < 4; tier++) {
    const t = tier / 4;
    const rw = 2.08 - t * 1.18;
    const rd = 0.92 - t * 0.46;
    addBeveledBlock(
      stageGroups[9],
      rw,
      0.13,
      rd,
      tier % 2 === 0 ? sandLight : sandMid,
      0,
      2.42 + tier * 0.125,
      -0.18,
      { bevel: 0.018, seed: 2080 + tier },
    );
  }
  addShaded(stageGroups[9], new THREE.OctahedronGeometry(0.11, 0), gold, {
    x: 0,
    y: 2.98,
    z: -0.18,
    roughness: 0.35,
    metalness: 0.55,
    seed: 2086,
  });
  // Corner stepwell chhatri domes
  const chhatriDomeGeo = loftProfile(
    [
      { y: 0, rx: 0.32, rz: 0.32 },
      { y: 0.14, rx: 0.28, rz: 0.28 },
      { y: 0.28, rx: 0.16, rz: 0.16 },
      { y: 0.36, rx: 0.04, rz: 0.04 },
    ],
    8,
  );
  for (const sx of [-1.88, 1.88]) {
    addBeveledBlock(stageGroups[9], 0.62, 0.07, 0.62, terracotta, sx, 1.61, 2.02, {
      bevel: 0.01,
      seed: 2088,
    });
    addShaded(stageGroups[9], chhatriDomeGeo.clone(), sandLight, {
      x: sx,
      y: 1.64,
      z: 2.02,
      seed: 2090,
    });
    addShaded(stageGroups[9], new THREE.ConeGeometry(0.05, 0.14, 6), gold, {
      x: sx,
      y: 2.06,
      z: 2.02,
      roughness: 0.35,
      metalness: 0.55,
      seed: 2092,
    });
  }

  // --- STAGE 11 (10): Lower Ribbed Nagara Shikhara Drum & Cardinal Bhadra Niches ---
  const rathaRib = (a: number) => 1 + 0.1 * Math.cos(a * 8) + 0.055 * Math.cos(a * 4);
  const lowerShikharaGeo = loftProfile(
    [
      { y: 0, rx: 0.88, rz: 0.82, shape: rathaRib },
      { y: 0.34, rx: 0.85, rz: 0.79, shape: rathaRib },
      { y: 0.68, rx: 0.78, rz: 0.73, shape: rathaRib },
    ],
    16,
    { angleOffset: Math.PI / 8 },
  );
  addShaded(stageGroups[10], lowerShikharaGeo, sandLight, {
    x: 0,
    y: 2.48,
    z: -1.26,
    jitter: 0.03,
    seed: 2100,
  });
  // Horizontal carved bhumi molding bands
  for (const by of [2.66, 2.94]) {
    addShaded(stageGroups[10], new THREE.CylinderGeometry(0.84, 0.86, 0.06, 8), terracotta, {
      x: 0,
      y: by,
      z: -1.26,
      ry: Math.PI / 8,
      seed: 2104,
    });
  }

  // --- STAGE 12 (11): Four Miniature Urushringa Corner Spirelets ---
  const urushringaGeo = loftProfile(
    [
      { y: 0, rx: 0.24, rz: 0.24, shape: (a) => 1 + 0.08 * Math.cos(a * 4) },
      { y: 0.38, rx: 0.21, rz: 0.21, shape: (a) => 1 + 0.08 * Math.cos(a * 4) },
      { y: 0.72, rx: 0.13, rz: 0.13 },
      { y: 0.88, rx: 0.04, rz: 0.04 },
    ],
    8,
    { angleOffset: Math.PI / 4 },
  );
  for (const [ux, uz] of [
    [-0.64, -1.84],
    [0.64, -1.84],
    [-0.64, -0.68],
    [0.64, -0.68],
  ]) {
    addShaded(stageGroups[11], urushringaGeo.clone(), sandMid, {
      x: ux,
      y: 2.48,
      z: uz,
      seed: 2110,
    });
    addShaded(stageGroups[11], new THREE.CylinderGeometry(0.09, 0.09, 0.05, 8), gold, {
      x: ux,
      y: 3.38,
      z: uz,
      roughness: 0.35,
      metalness: 0.55,
      seed: 2112,
    });
  }

  // --- STAGE 13 (12): Gracefully Curved Parabolic Ribbed Shikhara Pinnacle ---
  const upperShikharaGeo = loftProfile(
    [
      { y: 0, rx: 0.77, rz: 0.72, shape: rathaRib },
      { y: 0.36, rx: 0.69, rz: 0.65, shape: rathaRib },
      { y: 0.72, rx: 0.58, rz: 0.55, shape: rathaRib },
      { y: 1.06, rx: 0.44, rz: 0.42, shape: rathaRib },
      { y: 1.38, rx: 0.29, rz: 0.28, shape: rathaRib },
    ],
    16,
    { angleOffset: Math.PI / 8 },
  );
  addShaded(stageGroups[12], upperShikharaGeo, sandLight, {
    x: 0,
    y: 3.14,
    z: -1.26,
    jitter: 0.032,
    aoBottom: 0.08,
    topLift: 0.07,
    seed: 2120,
  });
  // Horizontal ribbed stone bhumi-amalaka rings accenting the curvilinear taper
  const ringSpecs: [number, number][] = [
    [3.38, 0.71],
    [3.74, 0.6],
    [4.08, 0.46],
    [4.38, 0.33],
  ];
  ringSpecs.forEach(([ry, rad], idx) => {
    addShaded(
      stageGroups[12],
      new THREE.CylinderGeometry(rad * 0.97, rad * 1.03, 0.055, 8),
      idx % 2 === 0 ? terracotta : sandDeep,
      { x: 0, y: ry, z: -1.26, ry: Math.PI / 8, seed: 2124 + idx },
    );
  });

  // --- STAGE 14 (13): Griva Neck Collar & Cardinal Gavaksa Dormer Medallions ---
  addShaded(stageGroups[13], new THREE.CylinderGeometry(0.24, 0.28, 0.2, 10), sandDeep, {
    x: 0,
    y: 4.58,
    z: -1.26,
    seed: 2135,
  });
  // Four cardinal sculpted chaitya/gavaksa arch medallions on the shikhara
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    addShaded(stageGroups[13], new THREE.OctahedronGeometry(0.16, 0), terracotta, {
      x: Math.sin(a) * 0.56,
      y: 3.68,
      z: -1.26 + Math.cos(a) * 0.53,
      ry: a,
      seed: 2138 + i,
    });
  }

  // --- STAGE 15 (14): Sculpted Gilded Notched Amalaka Crown Disc ---
  const amalakaShape = (a: number) => 1 + 0.14 * Math.cos(a * 12);
  const amalakaGeo = loftProfile(
    [
      { y: 0, rx: 0.26, rz: 0.26, shape: amalakaShape },
      { y: 0.1, rx: 0.42, rz: 0.42, shape: amalakaShape },
      { y: 0.2, rx: 0.4, rz: 0.4, shape: amalakaShape },
      { y: 0.28, rx: 0.22, rz: 0.22, shape: amalakaShape },
    ],
    24,
  );
  addShaded(stageGroups[14], amalakaGeo, gold, {
    x: 0,
    y: 4.66,
    z: -1.26,
    roughness: 0.34,
    metalness: 0.58,
    seed: 2145,
  });
  // Secondary mini chandrika cap disc
  addShaded(stageGroups[14], new THREE.CylinderGeometry(0.18, 0.22, 0.06, 10), sandLight, {
    x: 0,
    y: 4.96,
    z: -1.26,
    seed: 2146,
  });

  // --- STAGE 16 (15): Golden Kalasha Urn Finial & Fluttering Temple Dhvaja Pennant ---
  const kalashaGeo = loftProfile(
    [
      { y: 0, rx: 0.08, rz: 0.08 },
      { y: 0.1, rx: 0.15, rz: 0.15 },
      { y: 0.2, rx: 0.07, rz: 0.07 },
      { y: 0.3, rx: 0.095, rz: 0.095 },
      { y: 0.44, rx: 0.018, rz: 0.018 },
    ],
    8,
  );
  addShaded(stageGroups[15], kalashaGeo, gold, {
    x: 0,
    y: 4.98,
    z: -1.26,
    roughness: 0.28,
    metalness: 0.66,
    seed: 2150,
  });
  const dhvajaPivot = new THREE.Group();
  dhvajaPivot.position.set(0.28, 4.92, -1.26);
  const brassMat = matte(gold, 0.34, 0.62);
  addMesh(dhvajaPivot, new THREE.CylinderGeometry(0.014, 0.018, 0.64, 5), brassMat, 0, 0.22, 0);
  const pennantMesh = addMesh(
    dhvajaPivot,
    new THREE.ConeGeometry(0.11, 0.42, 3),
    matte(terracotta, 0.78, 0.04),
    0.2,
    0.42,
    0,
  );
  pennantMesh.rotation.z = -Math.PI / 2;
  stageGroups[15].add(dhvajaPivot);

  // =========================================================================
  // EMBELLISHMENT [0]: Landscape — Marigold Garlands, Terracotta Urns & Lotuses
  // =========================================================================
  // Catenary marigold garlands draping the mandapa piers
  const addMarigoldGarland = (
    from: [number, number, number],
    to: [number, number, number],
    sag: number,
    beads: number,
    seedBase: number,
  ) => {
    const p0 = new THREE.Vector3(...from);
    const p1 = new THREE.Vector3(...to);
    for (let i = 0; i < beads; i++) {
      const t = (i + 0.5) / beads;
      const pt = new THREE.Vector3().lerpVectors(p0, p1, t);
      pt.y -= 4 * sag * t * (1 - t);
      const col = i % 3 === 0 ? gold : marigold;
      addShaded(embellishmentGroups[0], new THREE.DodecahedronGeometry(0.056, 0), col, {
        x: pt.x,
        y: pt.y,
        z: pt.z,
        seed: seedBase + i,
        castShadow: false,
      });
    }
  };
  addMarigoldGarland([-0.92, 2.18, 0.24], [-0.36, 2.18, 0.24], 0.14, 6, 2200);
  addMarigoldGarland([-0.36, 2.18, 0.24], [0.36, 2.18, 0.24], 0.18, 8, 2210);
  addMarigoldGarland([0.36, 2.18, 0.24], [0.92, 2.18, 0.24], 0.14, 6, 2220);
  addMarigoldGarland([-0.92, 2.18, 0.16], [-0.92, 2.18, -0.48], 0.14, 6, 2230);
  addMarigoldGarland([0.92, 2.18, 0.16], [0.92, 2.18, -0.48], 0.14, 6, 2240);

  // Carved terracotta courtyard urns overflowing with marigolds
  const urnGeo = loftProfile(
    [
      { y: 0, rx: 0.08, rz: 0.08 },
      { y: 0.14, rx: 0.16, rz: 0.16 },
      { y: 0.26, rx: 0.1, rz: 0.1 },
      { y: 0.32, rx: 0.13, rz: 0.13 },
    ],
    7,
  );
  for (const [ux, uy, uz] of [
    [-1.28, 1.02, 0.18],
    [1.28, 1.02, 0.18],
    [-1.42, 0.52, 2.02],
    [1.42, 0.52, 2.02],
  ]) {
    addShaded(embellishmentGroups[0], urnGeo.clone(), terracotta, {
      x: ux,
      y: uy,
      z: uz,
      seed: 2250,
    });
    addShaded(embellishmentGroups[0], new THREE.DodecahedronGeometry(0.11, 0), marigold, {
      x: ux,
      y: uy + 0.36,
      z: uz,
      seed: 2255,
    });
  }

  // Floating lotus blossoms resting gently in the indigo stepwell pool
  const lotusClusters = [
    addLotusCluster(embellishmentGroups[0], -0.58, 0.24, 1.44, {
      scale: 0.82,
      pads: 4,
      blossoms: 2,
      petalColor: 0xf48cb8,
      coreColor: gold,
      seed: 2260,
    }),
    addLotusCluster(embellishmentGroups[0], 0.62, 0.24, 1.18, {
      scale: 0.76,
      pads: 3,
      blossoms: 2,
      petalColor: 0xffb3cf,
      coreColor: gold,
      seed: 2270,
    }),
  ];

  // =========================================================================
  // EMBELLISHMENT [1]: Atmospheric Light — Dozens of Glowing Diyas & Sanctuary Beam
  // =========================================================================
  const diyaGroups: THREE.Group[] = [
    // Ring of diyas encircling the inlaid courtyard rangoli
    addDiyaCluster(embellishmentGroups[1], {
      x: 0,
      y: 1.03,
      z: -0.06,
      count: 8,
      radius: 0.62,
      layout: 'ring',
      clayColor: terracotta,
      flameColor: flameAmber,
      scale: 0.78,
      seed: 2300,
    }),
    // Front stepwell rim line of diyas
    addDiyaCluster(embellishmentGroups[1], {
      x: 0,
      y: 0.52,
      z: 2.12,
      count: 7,
      radius: 1.38,
      layout: 'line',
      clayColor: terracottaDark,
      flameColor: flameAmber,
      scale: 0.82,
      seed: 2310,
    }),
    // Stepwell upper terrace edge diyas overlooking the water
    addDiyaCluster(embellishmentGroups[1], {
      x: 0,
      y: 0.98,
      z: 0.36,
      count: 6,
      radius: 1.05,
      layout: 'line',
      clayColor: terracotta,
      flameColor: marigold,
      scale: 0.76,
      seed: 2320,
    }),
    // Lower baori step tier diyas close to the reflective water
    addDiyaCluster(embellishmentGroups[1], {
      x: 0,
      y: 0.34,
      z: 0.62,
      count: 5,
      radius: 0.92,
      layout: 'line',
      clayColor: terracotta,
      flameColor: flameAmber,
      scale: 0.72,
      seed: 2330,
    }),
  ];
  // West & East stepwell gallery diya lines rotated along Z
  for (const sx of [-1.62, 1.62]) {
    const sideRow = addDiyaCluster(embellishmentGroups[1], {
      x: sx,
      y: 0.85,
      z: 1.24,
      count: 5,
      radius: 0.76,
      layout: 'line',
      clayColor: terracotta,
      flameColor: flameAmber,
      scale: 0.74,
      seed: 2340 + (sx > 0 ? 10 : 0),
    });
    sideRow.rotation.y = Math.PI / 2;
    diyaGroups.push(sideRow);
  }

  // Radiant golden sanctuary inner glow + mirrored amber light pools on the stepwell water
  addMesh(
    embellishmentGroups[1],
    new THREE.BoxGeometry(0.56, 0.72, 0.08),
    emissiveGlow(0xffc95c, 1.45),
    0,
    1.58,
    -0.66,
    false,
    false,
  );
  const reflectionMat = new THREE.MeshBasicMaterial({
    color: flameAmber,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const poolReflections: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const rx = -0.95 + i * 0.38;
    const rz = 0.82 + (i % 2) * 0.34;
    const ref = addMesh(
      embellishmentGroups[1],
      new THREE.CylinderGeometry(0.085, 0.085, 0.008, 6),
      reflectionMat,
      rx,
      0.245,
      rz,
      false,
      false,
    );
    ref.userData = { phase: i * 1.1 };
    poolReflections.push(ref);
  }

  // Ascending warm golden sanctuary volumetric beam
  const beam = createVolumetricBeam({
    topRadius: 0.65,
    bottomRadius: 0.18,
    height: 3.1,
    radialSegs: 12,
    color: 0xffcb66,
    opacity: 0.18,
  });
  const sanctuaryBeam = addMesh(
    embellishmentGroups[1],
    beam.geometry,
    beam.material,
    0,
    2.65,
    -0.55,
    false,
    false,
  );

  // =========================================================================
  // EMBELLISHMENT [2]: Living Motion — Rising Golden-Amber Motes
  // =========================================================================
  const motesHandle = addDriftingParticles(embellishmentGroups[2], {
    count: 20,
    kind: 'mote',
    colors: [flameAmber, marigold, 0xffe89e],
    spread: 3.1,
    minY: 0.55,
    maxY: 4.5,
    size: 0.056,
    seed: 2400,
  });

  // =========================================================================
  // EMBELLISHMENT [3]: Radiant Crown — Gold & Magenta Firework Bursts + Dusk Clouds
  // =========================================================================
  const fireworks = [
    addFireworkBurst(embellishmentGroups[3], {
      x: -2.15,
      y: 5.05,
      z: -0.75,
      radius: 0.66,
      rays: 12,
      primaryColor: gold,
      secondaryColor: magenta,
      coreColor: 0xfff5d6,
      seed: 2450,
    }),
    addFireworkBurst(embellishmentGroups[3], {
      x: 2.08,
      y: 5.3,
      z: -1.05,
      radius: 0.58,
      rays: 10,
      primaryColor: magenta,
      secondaryColor: marigold,
      coreColor: 0xfff0cc,
      seed: 2460,
    }),
    addFireworkBurst(embellishmentGroups[3], {
      x: 0.32,
      y: 5.65,
      z: -2.15,
      radius: 0.52,
      rays: 10,
      primaryColor: gold,
      secondaryColor: 0xff77a9,
      coreColor: 0xfff8df,
      seed: 2470,
    }),
  ];
  const duskClouds = [
    addSculptedCloud(embellishmentGroups[3], -2.65, 3.75, -1.65, 0.72, 0x4c427a, 2480),
    addSculptedCloud(embellishmentGroups[3], 2.75, 4.05, -1.5, 0.64, 0x5d4c85, 2490),
  ];
  const cloudBases = duskClouds.map((c) => c.position.clone());

  // Collect all diya flames for smooth harmonic wave flicker
  const allFlames: THREE.Mesh[] = [];
  for (const dg of diyaGroups) {
    const fl = (dg.userData as { flames?: THREE.Mesh[] }).flames;
    if (fl) allFlames.push(...fl);
  }

  return {
    root,
    islandGroup,
    blueprintGroup,
    stageGroups,
    embellishmentGroups,
    hearthLight,
    atmosphere,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      // Gentle temple pennant breeze
      dhvajaPivot.rotation.y = Math.sin(elapsed * 2.6) * 0.24;

      // Soft lotus bob on dark stepwell pool
      lotusClusters.forEach((lc, idx) => {
        lc.position.y = 0.24 + Math.sin(elapsed * 1.4 + idx * 2.1) * 0.012;
        lc.rotation.y = Math.sin(elapsed * 0.5 + idx) * 0.06;
      });

      // Harmonic flickering diya flame waves & water mirror shimmer
      allFlames.forEach((f, idx) => {
        const phase = ((f.userData as { phase?: number }).phase ?? 0) + idx * 0.35;
        const pulse = 1.45 + Math.sin(elapsed * 5.8 + phase) * 0.26;
        f.scale.set(0.68, pulse, 0.68);
        f.rotation.y = elapsed * 1.6 + phase;
      });
      poolReflections.forEach((ref) => {
        const phase = (ref.userData as { phase?: number }).phase ?? 0;
        const s = 0.9 + Math.sin(elapsed * 3.4 + phase) * 0.24;
        ref.scale.set(s, 1, s);
      });

      // Sanctuary light beam shimmer
      sanctuaryBeam.rotation.y = elapsed * 0.14;
      (sanctuaryBeam.material as THREE.MeshBasicMaterial).opacity =
        0.15 + Math.sin(elapsed * 1.7) * 0.035;

      // Rising warm golden-amber light motes
      for (const p of motesHandle.particles) {
        const span = 3.95;
        const riseY = 0.55 + ((p.baseY - 0.55 + elapsed * p.speed * 0.35) % span);
        p.mesh.position.set(
          p.baseX + Math.sin(elapsed * 0.9 + p.phase) * 0.16,
          riseY,
          p.baseZ + Math.cos(elapsed * 0.8 + p.phase) * 0.16,
        );
        p.mesh.rotation.y = elapsed * p.spinSpeed;
      }

      // Celebratory firework blossom pulse & slow rotation
      fireworks.forEach((fw, idx) => {
        const cycle = 0.82 + Math.sin(elapsed * 1.65 + idx * 2.09) * 0.22;
        fw.scale.setScalar(cycle);
        fw.rotation.y = elapsed * (0.22 + idx * 0.06);
      });
      duskClouds.forEach((c, idx) => {
        const b = cloudBases[idx];
        c.position.x = b.x + Math.sin(elapsed * 0.35 + idx * 2.2) * 0.24;
        c.position.y = b.y + Math.cos(elapsed * 0.5 + idx) * 0.08;
      });

      // Calibrated warm diya/sanctuary hearth light
      if (structuralStage < 8 && embellishmentTier < 2) {
        hearthLight.intensity = 0;
      } else {
        const boost = embellishmentTier >= 2 ? 0.38 : 0;
        hearthLight.intensity = Math.min(
          1.8,
          Math.max(0.2, 1.08 + boost + Math.sin(elapsed * 3.2) * 0.16),
        );
      }
    },
  };
}
