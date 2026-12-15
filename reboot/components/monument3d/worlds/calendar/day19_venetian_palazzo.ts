import * as THREE from 'three';
import {
  addArchRow,
  addBalustrade,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCylinder,
  addBoat,
  addCarvedStairs,
  addCirclingBirds,
  addDriftingParticles,
  addGlowingLantern,
  addGoldenMotes,
  addMesh,
  addSculptedCloud,
  addSculptedCypress,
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
 * Day 19 — LAGOON PALAZZO LOGGIA
 * Venetian Gothic Waterfront Palace, Quatrefoil Loggia & Striped Mooring Poles.
 */
export function buildDay19VenetianPalazzo(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xecf1f5,
      goldenBg: 0xf7cbb0,
      twilightBg: 0x2d3054,
      darkBg: 0x151930,
      sunColor: 0xffe4bc,
      hemiSky: 0xd8e8f5,
      hemiGround: 0x3b4852,
    },
    {
      color: 0xffc872,
      intensity: 0,
      distance: 8.6,
      decay: 1.5,
      x: 0,
      y: 2.25,
      z: 0.95,
    },
  );
  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  const istrian = 0xf2eee5;
  const istrianWarm = 0xdfd8c8;
  const roseStucco = 0xd97d6a;
  const roseBlush = 0xe8a596;
  const roseDeep = 0xb85c4a;
  const terracottaTile = 0xc25438;
  const lagoonWater = 0x32a5a8;
  const lagoonBasin = 0x185c66;
  const crimsonPole = 0xb52b2d;
  const brass = 0xe0ae3c;
  const wroughtIron = 0x2d323a;

  // --- ISLAND: Adriatic Lagoon Foundation ---
  buildSculptedIsland(islandGroup, {
    topColor: istrianWarm,
    rimColor: 0x9aa49e,
    rockColor: 0x5c686e,
    deepRockColor: 0x3c474f,
    radius: 3.45,
    depth: 1.75,
    sides: 10,
    cragginess: 0.16,
    seed: 1901,
  });

  // --- BLUEPRINT WIREFRAME ---
  addBlueprintBox(blueprintGroup, 5.1, 0.24, 4.7, 0, 0.24, 0, 0x4fb8bf);
  addBlueprintBox(blueprintGroup, 3.65, 3.15, 2.05, 0, 1.98, -0.72, 0x4fb8bf);
  addBlueprintBox(blueprintGroup, 1.95, 0.32, 0.48, 0, 1.62, 0.48, 0x4fb8bf);
  addBlueprintCylinder(blueprintGroup, 0.95, 2.35, 0.84, 4, 0, 4.0, -0.72, 0x4fb8bf);

  const pz = -0.72;

  // --- STAGE 1 (0): Shimmering Turquoise Grand Canal Lagoon ---
  addWaterPool(stageGroups[0], {
    x: 0,
    y: 0.12,
    z: 0,
    width: 5.15,
    depth: 4.75,
    shape: 'rect',
    waterColor: lagoonWater,
    copingColor: istrian,
    basinColor: lagoonBasin,
    copingHeight: 0.24,
    seed: 1905,
  });

  // --- STAGE 2 (1): Istrian White-Stone Waterfront Quay & Landing Steps ---
  addBeveledBlock(stageGroups[1], 3.92, 0.28, 2.36, istrianWarm, 0, 0.28, pz + 0.08, {
    bevel: 0.02,
    seed: 1910,
  });
  addBeveledBlock(stageGroups[1], 3.98, 0.08, 2.42, istrian, 0, 0.44, pz + 0.08, {
    bevel: 0.012,
    seed: 1911,
  });
  // Waterfront marble landing steps descending cleanly into the Grand Canal
  addCarvedStairs(stageGroups[1], {
    steps: 4,
    width: 1.56,
    totalHeight: 0.34,
    totalDepth: 0.56,
    color: istrian,
    cheekColor: istrianWarm,
    x: 0,
    y: 0.14,
    z: pz + 1.48,
    seed: 1914,
  });

  // --- STAGE 3 (2): Striped Crimson-and-White Timber Mooring Poles (Pali da Casada) ---
  const poleCoords: [number, number, number][] = [
    [-1.72, 1.04, 1.25],
    [-1.12, 1.18, 1.32],
    [1.12, 1.18, 1.32],
    [1.72, 1.04, 1.25],
    [2.02, 0.42, 1.15],
  ];
  poleCoords.forEach(([mx, mz, mh], idx) => {
    const segs = 5;
    const segH = mh / segs;
    for (let s = 0; s < segs; s++) {
      addShaded(
        stageGroups[2],
        new THREE.CylinderGeometry(0.056, 0.06, segH, 8),
        s % 2 === 0 ? crimsonPole : istrian,
        {
          x: mx,
          y: 0.18 + segH * (s + 0.5),
          z: mz,
          seed: 1920 + idx * 7 + s,
        },
      );
    }
    // Gilded brass Venetian acorn finial atop each pole
    addShaded(stageGroups[2], new THREE.OctahedronGeometry(0.072, 0), brass, {
      x: mx,
      y: 0.18 + mh + 0.06,
      z: mz,
      roughness: 0.34,
      metalness: 0.62,
      seed: 1955 + idx,
    });
  });

  // --- STAGE 4 (3): Ground-Floor Istrian Podium & Side/Rear Rose-Terracotta Walls ---
  // Back & side lower enclosure creating depth behind the open water-gate arcade
  addBeveledBlock(stageGroups[3], 3.58, 1.06, 1.72, roseDeep, 0, 1.0, pz - 0.12, {
    bevel: 0.018,
    seed: 1962,
  });
  // Rusticated Istrian stone ground-level flanking wing walls
  for (const sx of [-1.42, 1.42]) {
    addBeveledBlock(stageGroups[3], 0.84, 1.06, 0.24, istrianWarm, sx, 1.0, pz + 0.86, {
      bevel: 0.014,
      seed: 1965 + (sx > 0 ? 1 : 0),
    });
  }

  // --- STAGE 5 (4): Lacy Ground-Floor Water-Gate Arcade (Ogee Arch Row) ---
  addArchRow(stageGroups[4], {
    x: 0,
    y: 0.48,
    z: pz + 0.92,
    count: 5,
    bayWidth: 0.52,
    height: 1.05,
    depth: 0.2,
    archWidth: 0.38,
    archHeight: 0.84,
    style: 'ogee',
    color: istrian,
    trimColor: istrianWarm,
    pierColor: istrianWarm,
    includeCornice: true,
    seed: 1970,
  });
  // Shaded recessed water-portal opening glow behind central bays
  addMesh(
    stageGroups[4],
    new THREE.BoxGeometry(1.78, 0.78, 0.06),
    emissiveGlow(0xffc970, 0.78),
    0,
    0.88,
    pz + 0.74,
    false,
    false,
  );

  // --- STAGE 6 (5): Molded Istrian Marble Piano-Nobile Stringcourse & Corbels ---
  addBeveledBlock(stageGroups[5], 3.84, 0.14, 2.16, istrian, 0, 1.58, pz, {
    bevel: 0.018,
    seed: 1978,
  });
  for (let i = -5; i <= 5; i++) {
    addBeveledBlock(stageGroups[5], 0.09, 0.12, 0.18, istrianWarm, i * 0.34, 1.48, pz + 1.04, {
      bevel: 0.008,
      seed: 1982 + i,
    });
  }

  // --- STAGE 7 (6): Piano-Nobile Rose-Terracotta Walls & Istrian Corner Quoins ---
  addBeveledBlock(stageGroups[6], 3.66, 1.32, 1.98, roseStucco, 0, 2.28, pz - 0.04, {
    bevel: 0.02,
    seed: 1995,
  });
  // Crisp Istrian white marble corner quoins (dentelli) along both front corners
  for (const sx of [-1.84, 1.84]) {
    for (let q = 0; q < 5; q++) {
      addBeveledBlock(stageGroups[6], 0.13, 0.16, 0.2, istrian, sx, 1.74 + q * 0.26, pz + 0.92, {
        bevel: 0.01,
        seed: 2000 + q + (sx > 0 ? 10 : 0),
      });
    }
  }

  // --- STAGE 8 (7): Grand Venetian Gothic Quatrefoil-and-Ogee Central Loggia ---
  // 4-bay lacy white marble ogee arcade centerpiece
  addArchRow(stageGroups[7], {
    x: 0,
    y: 1.64,
    z: pz + 0.98,
    count: 4,
    bayWidth: 0.44,
    height: 1.04,
    depth: 0.18,
    archWidth: 0.33,
    archHeight: 0.8,
    style: 'ogee',
    color: istrian,
    trimColor: istrianWarm,
    pierColor: istrian,
    includeCornice: false,
    seed: 2018,
  });
  // Iconic Venetian Gothic pierced quatrefoil oculus tracery frieze above the ogee arches!
  addBeveledBlock(stageGroups[7], 1.88, 0.28, 0.2, istrianWarm, 0, 2.78, pz + 0.97, {
    bevel: 0.012,
    seed: 2020,
  });
  for (let i = 0; i < 4; i++) {
    const qx = -0.66 + i * 0.44;
    addShaded(stageGroups[7], new THREE.TorusGeometry(0.095, 0.026, 6, 12), istrian, {
      x: qx,
      y: 2.78,
      z: pz + 1.07,
      seed: 2022 + i,
    });
    // Inner dark shadow/gold trefoil heart inside each quatrefoil medallion
    addMesh(
      stageGroups[7],
      new THREE.CylinderGeometry(0.068, 0.068, 0.04, 8),
      emissiveGlow(0xffd27c, 1.0),
      qx,
      2.78,
      pz + 1.04,
      false,
      false,
    ).rotation.x = Math.PI / 2;
  }

  // --- STAGE 9 (8): Cantilevered White Istrian Marble Balcony (Pergolo) ---
  addBeveledBlock(stageGroups[8], 2.02, 0.11, 0.56, istrian, 0, 1.62, pz + 1.24, {
    bevel: 0.014,
    seed: 2030,
  });
  // Sculpted stone balcony support corbels
  for (const cx of [-0.78, -0.26, 0.26, 0.78]) {
    addBeveledBlock(stageGroups[8], 0.14, 0.22, 0.42, istrianWarm, cx, 1.48, pz + 1.18, {
      bevel: 0.012,
      seed: 2032,
    });
  }
  // Intricate white marble balcony balustrades (front + left/right returns)
  addBalustrade(stageGroups[8], {
    length: 1.96,
    height: 0.34,
    color: istrian,
    trimColor: istrianWarm,
    x: 0,
    y: 1.67,
    z: pz + 1.48,
    posts: 9,
    seed: 2036,
  });
  for (const side of [-1, 1]) {
    addBalustrade(stageGroups[8], {
      length: 0.48,
      height: 0.34,
      color: istrian,
      trimColor: istrianWarm,
      x: side * 0.96,
      y: 1.67,
      z: pz + 1.24,
      rotY: Math.PI / 2,
      posts: 3,
      seed: 2046 + side,
    });
  }

  // --- STAGE 10 (9): Flanking Trefoil Gothic Windows & Juliette Sill Balconies ---
  for (const sx of [-1.36, 1.36]) {
    addWindow(stageGroups[9], {
      x: sx,
      y: 2.22,
      z: pz + 0.98,
      w: 0.36,
      h: 0.64,
      glowColor: 0xffd584,
      frameColor: istrian,
    });
    // Carved ogee marble trefoil hood above each flanking window
    addShaded(stageGroups[9], new THREE.ConeGeometry(0.24, 0.22, 4), istrian, {
      x: sx,
      y: 2.66,
      z: pz + 1.0,
      ry: Math.PI / 4,
      seed: 2055 + (sx > 0 ? 1 : 0),
    });
    // Miniature projecting marble sill balcony
    addBeveledBlock(stageGroups[9], 0.52, 0.07, 0.22, istrianWarm, sx, 1.84, pz + 1.06, {
      bevel: 0.01,
      seed: 2058 + (sx > 0 ? 1 : 0),
    });
  }
  // Side facade arched windows
  for (const sx of [-1, 1]) {
    addWindow(stageGroups[9], {
      x: sx * 1.85,
      y: 2.22,
      z: pz,
      w: 0.34,
      h: 0.54,
      rotY: sx * (Math.PI / 2),
      glowColor: 0xffd27a,
      frameColor: istrian,
    });
  }

  // --- STAGE 11 (10): Upper Mezzanine Frieze & Patere Medallions ---
  addBeveledBlock(stageGroups[10], 3.7, 0.66, 2.0, roseBlush, 0, 3.24, pz - 0.04, {
    bevel: 0.018,
    seed: 2064,
  });
  for (const mx of [-1.34, -0.58, 0, 0.58, 1.34]) {
    addWindow(stageGroups[10], {
      x: mx,
      y: 3.24,
      z: pz + 0.98,
      w: 0.24,
      h: 0.26,
      glowColor: 0xffcf78,
      frameColor: istrian,
      mullions: false,
    });
  }
  // Decorative Byzantine-Venetian circular marble patere medallions between mezzanine windows
  for (const px of [-0.96, 0.96]) {
    addShaded(stageGroups[10], new THREE.CylinderGeometry(0.11, 0.11, 0.05, 10), istrian, {
      x: px,
      y: 3.24,
      z: pz + 0.99,
      rx: Math.PI / 2,
      seed: 2070,
    });
  }

  // --- STAGE 12 (11): Molded Istrian Eaves Cornice & Dentil Frieze ---
  addBeveledBlock(stageGroups[11], 3.92, 0.14, 2.24, istrian, 0, 3.62, pz - 0.04, {
    bevel: 0.018,
    seed: 2074,
  });
  for (let i = -7; i <= 7; i++) {
    addBeveledBlock(stageGroups[11], 0.08, 0.08, 0.14, istrianWarm, i * 0.25, 3.53, pz + 1.04, {
      bevel: 0.006,
      seed: 2078 + i,
    });
  }

  // --- STAGE 13 (12): Terracotta Tiled Hip Roof ---
  const hipRoofGeo = loftProfile(
    [
      { y: 3.68, rx: 2.74, rz: 1.62, oz: pz - 0.04 },
      { y: 4.02, rx: 2.02, rz: 1.02, oz: pz - 0.04 },
      { y: 4.34, rx: 1.26, rz: 0.16, oz: pz - 0.04 },
    ],
    4,
    { angleOffset: Math.PI / 4 },
  );
  addShaded(stageGroups[12], hipRoofGeo, terracottaTile, {
    jitter: 0.04,
    aoBottom: 0.12,
    seed: 2096,
  });
  addBeveledBlock(stageGroups[12], 1.84, 0.11, 0.16, roseDeep, 0, 4.38, pz - 0.04, {
    bevel: 0.014,
    seed: 2097,
  });

  // --- STAGE 14 (13): Flared Venetian Funnel Chimneys (Camini alla Veneziana) ---
  const chimneySpots: [number, number, number][] = [
    [-1.42, 4.02, pz - 0.34],
    [1.38, 4.02, pz - 0.34],
    [0.62, 4.12, pz - 0.56],
  ];
  chimneySpots.forEach(([cx, cy, cz], idx) => {
    const funnelGeo = loftProfile(
      [
        { y: 0, rx: 0.11, rz: 0.11 },
        { y: 0.34, rx: 0.095, rz: 0.095 },
        { y: 0.62, rx: 0.21, rz: 0.21 },
        { y: 0.72, rx: 0.23, rz: 0.23 },
      ],
      8,
    );
    addShaded(stageGroups[13], funnelGeo, idx === 1 ? istrianWarm : terracottaTile, {
      x: cx,
      y: cy,
      z: cz,
      seed: 2102 + idx * 3,
    });
    // Moulded chimney crown lip
    addShaded(stageGroups[13], new THREE.CylinderGeometry(0.24, 0.22, 0.06, 8), istrian, {
      x: cx,
      y: cy + 0.73,
      z: cz,
      seed: 2104 + idx * 3,
    });
  });

  // --- STAGE 15 (14): White Istrian Marble Roof Cresting (Merlatura) ---
  for (let i = -6; i <= 6; i++) {
    const cx = i * 0.29;
    const isTall = Math.abs(i) % 2 === 0;
    addBeveledBlock(
      stageGroups[14],
      0.11,
      isTall ? 0.28 : 0.18,
      0.08,
      istrian,
      cx,
      3.8 + (isTall ? 0.04 : 0),
      pz + 1.04,
      { bevel: 0.01, seed: 2115 + i },
    );
    if (isTall) {
      addShaded(stageGroups[14], new THREE.OctahedronGeometry(0.058, 0), istrian, {
        x: cx,
        y: 4.0,
        z: pz + 1.04,
        seed: 2130 + i,
      });
    }
  }

  // --- STAGE 16 (15): Rooftop Wooden Venetian Belvedere Terrace (Altana) ---
  addBeveledBlock(stageGroups[15], 1.18, 0.07, 0.68, 0x8f5b3a, 0, 4.46, pz - 0.04, {
    bevel: 0.008,
    seed: 2145,
  });
  addBalustrade(stageGroups[15], {
    length: 1.14,
    height: 0.22,
    color: 0x8f5b3a,
    trimColor: istrianWarm,
    x: 0,
    y: 4.49,
    z: pz + 0.27,
    posts: 6,
    seed: 2146,
  });
  addBalustrade(stageGroups[15], {
    length: 1.14,
    height: 0.22,
    color: 0x8f5b3a,
    trimColor: istrianWarm,
    x: 0,
    y: 4.49,
    z: pz - 0.35,
    posts: 6,
    seed: 2152,
  });

  // --- EMBELLISHMENT [0]: Moored Venetian Gondola, Potted Cypresses & Wrought-Iron Lamps ---
  const gondola = addBoat(embellishmentGroups[0], {
    x: -0.22,
    y: 0.26,
    z: 1.62,
    rotY: -0.18,
    length: 1.65,
    style: 'skiff',
    hullColor: 0x1f2228,
    trimColor: brass,
    seed: 2160,
  });
  // Iconic Venetian steel/gilded curved ferro bow ornament & crimson velvet seat
  addBeveledBlock(gondola, 0.06, 0.28, 0.04, brass, 0.84, 0.34, 0, {
    bevel: 0.008,
    rz: -0.22,
    roughness: 0.32,
    metalness: 0.68,
    seed: 2164,
  });
  addBeveledBlock(gondola, 0.34, 0.12, 0.26, crimsonPole, -0.05, 0.28, 0, {
    bevel: 0.015,
    seed: 2165,
  });

  // Potted terracotta terrace cypresses flanking the palazzo quay
  for (const [cx, cz] of [
    [-2.08, pz + 0.92],
    [2.08, pz + 0.92],
  ]) {
    addShaded(
      embellishmentGroups[0],
      new THREE.CylinderGeometry(0.18, 0.13, 0.26, 8),
      terracottaTile,
      {
        x: cx,
        y: 0.44,
        z: cz,
        seed: 2168,
      },
    );
    addSculptedCypress(embellishmentGroups[0], cx, 0.56, cz, 0.72, 0x2d744d, 2170);
  }

  // Wrought-iron waterfront lamp standards on the quay corners
  for (const sx of [-1.76, 1.76]) {
    addShaded(
      embellishmentGroups[0],
      new THREE.CylinderGeometry(0.024, 0.036, 0.88, 6),
      wroughtIron,
      {
        x: sx,
        y: 0.88,
        z: pz + 1.2,
        seed: 2175,
      },
    );
    addBeveledBlock(
      embellishmentGroups[0],
      0.22,
      0.03,
      0.03,
      wroughtIron,
      sx - Math.sign(sx) * 0.08,
      1.3,
      pz + 1.2,
      {
        bevel: 0.004,
        seed: 2176,
      },
    );
  }

  // --- EMBELLISHMENT [1]: Golden Ballroom Glow Behind Gothic Loggia & Canal Light Bars ---
  addMesh(
    embellishmentGroups[1],
    new THREE.BoxGeometry(1.72, 0.96, 0.06),
    emissiveGlow(0xffd47a, 1.3),
    0,
    2.14,
    pz + 0.86,
    false,
    false,
  );
  // Shimmering golden canal reflection light bars
  const canalBars: THREE.Mesh[] = [];
  const canalGlowMat = new THREE.MeshBasicMaterial({
    color: 0xffd880,
    transparent: true,
    opacity: 0.3,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (const [bx, bz, bw] of [
    [-0.95, 1.05, 0.54],
    [0.95, 1.05, 0.54],
    [0, 1.22, 0.88],
    [0.65, 1.78, 0.62],
    [-1.15, 1.88, 0.48],
  ]) {
    canalBars.push(
      addMesh(
        embellishmentGroups[1],
        new THREE.BoxGeometry(bw, 0.012, 0.075),
        canalGlowMat,
        bx,
        0.285,
        bz,
        false,
        false,
      ),
    );
  }
  const duskBeam = createVolumetricBeam({
    topRadius: 0.55,
    bottomRadius: 1.55,
    height: 3.4,
    radialSegs: 12,
    color: 0xffcf88,
    opacity: 0.16,
  });
  const duskBeamMesh = addMesh(
    embellishmentGroups[1],
    duskBeam.geometry,
    duskBeam.material,
    0,
    2.45,
    0.45,
    false,
    false,
  );
  duskBeamMesh.rotation.x = 0.22;

  // --- EMBELLISHMENT [2]: Swaying Waterfront Lanterns & Lagoon Shimmer Motes ---
  const quayLanterns: THREE.Group[] = [];
  for (const sx of [-1.62, 1.62]) {
    quayLanterns.push(
      addGlowingLantern(embellishmentGroups[2], {
        x: sx,
        y: 1.3,
        z: pz + 1.2,
        scale: 0.72,
        style: 'brass',
        color: 0xffcb66,
        frameColor: wroughtIron,
        cordLength: 0.1,
        seed: 2185 + (sx > 0 ? 1 : 0),
      }),
    );
  }
  const lagoonMotes = addDriftingParticles(embellishmentGroups[2], {
    count: 16,
    kind: 'mote',
    colors: [0xffd87a, 0xffb36c, 0xfff0b8],
    spread: 3.1,
    minY: 0.55,
    maxY: 4.1,
    size: 0.052,
    seed: 2195,
  });

  // --- EMBELLISHMENT [3]: Golden Adriatic Dusk Clouds, Circling Lagoon Birds & Golden Motes ---
  const lagoonBirds = addCirclingBirds(embellishmentGroups[3], {
    x: 0,
    y: 4.85,
    z: -0.25,
    count: 5,
    orbitRadius: 2.45,
    color: 0xfbf4e8,
    wingSpan: 0.3,
    seed: 2205,
  });
  const duskCloudA = addSculptedCloud(
    embellishmentGroups[3],
    -2.1,
    4.65,
    -1.65,
    0.7,
    0xf7c5a6,
    2210,
  );
  const duskCloudB = addSculptedCloud(
    embellishmentGroups[3],
    1.95,
    4.38,
    -1.75,
    0.6,
    0xf2b59c,
    2214,
  );
  const duskStars = addGoldenMotes(embellishmentGroups[3], 12, 0xffe094, 3.0, 2.4, 5.1);

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      const motionMul = embellishmentTier >= 2 ? 1 : 0.35;

      // Gently bobbing Venetian gondola
      gondola.position.y = 0.26 + Math.sin(elapsed * 1.6) * 0.026 * motionMul;
      gondola.rotation.z = Math.sin(elapsed * 1.3 + 0.5) * 0.045 * motionMul;
      gondola.rotation.x = Math.cos(elapsed * 1.1) * 0.025 * motionMul;

      // Swaying waterfront lanterns
      quayLanterns.forEach((l, idx) => {
        l.rotation.z = Math.sin(elapsed * 1.85 + idx * 1.5) * 0.1 * motionMul;
      });

      // Shimmering canal reflection bars
      canalBars.forEach((bar, idx) => {
        bar.scale.x = 0.86 + Math.sin(elapsed * 2.3 + idx * 1.3) * 0.18;
      });
      (duskBeamMesh.material as THREE.MeshBasicMaterial).opacity =
        0.14 + Math.sin(elapsed * 1.5) * 0.035;

      // Drifting golden lagoon motes
      lagoonMotes.particles.forEach((p) => {
        p.mesh.position.x = p.baseX + Math.sin(elapsed * 0.7 * p.speed + p.phase) * 0.22;
        p.mesh.position.z = p.baseZ + Math.cos(elapsed * 0.65 * p.speed + p.phase) * 0.22;
        p.mesh.position.y = p.baseY + Math.sin(elapsed * 1.3 + p.phase) * 0.2;
        p.mesh.rotation.y = elapsed * p.spinSpeed;
      });

      // Circling lagoon birds & Adriatic dusk clouds
      lagoonBirds.rotation.y = elapsed * 0.32;
      lagoonBirds.children.forEach((bird) => {
        const d = bird.userData as {
          leftWing?: THREE.Group;
          rightWing?: THREE.Group;
          phase?: number;
          baseY?: number;
        };
        const flap = Math.sin(elapsed * 5.4 + (d.phase ?? 0)) * 0.4;
        if (d.leftWing) d.leftWing.rotation.z = -0.22 - flap;
        if (d.rightWing) d.rightWing.rotation.z = 0.22 + flap;
        bird.position.y = (d.baseY ?? 0) + Math.sin(elapsed * 1.5 + (d.phase ?? 0)) * 0.12;
      });
      duskCloudA.position.x = -2.1 + Math.sin(elapsed * 0.22) * 0.22;
      duskCloudB.position.x = 1.95 + Math.cos(elapsed * 0.2) * 0.2;
      duskStars.forEach((s) => {
        const d = s.userData as { phase: number };
        s.rotation.y = elapsed * 1.2 + d.phase;
        s.scale.setScalar(0.7 + Math.sin(elapsed * 2.1 + d.phase) * 0.25);
      });

      const lit = structuralStage >= 8 || embellishmentTier >= 2;
      const baseIntensity = embellishmentTier >= 2 ? 1.44 : 0.96;
      hearthLight.intensity = lit ? baseIntensity + Math.sin(elapsed * 2.0) * 0.08 : 0;
    },
  };
}
