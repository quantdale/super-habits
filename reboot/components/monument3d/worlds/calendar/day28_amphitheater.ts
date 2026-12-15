import * as THREE from 'three';
import {
  addArchRow,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCylinder,
  addCarvedStairs,
  addCirclingBirds,
  addDriftingParticles,
  addFlutedColumn,
  addGabledRoof,
  addGoldenMotes,
  addMesh,
  addOliveTree,
  addSculptedCloud,
  addSculptedCypress,
  addShaded,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { displaceWatertight, loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * Extrudes a clean, watertight curved semicircular marble seating arc (koilon tier)
 * centered at `(cx, y, cz)` sweeping from `startAngle` to `endAngle` (in radians where
 * `0` is `+X`, `PI/2` is `-Z`, and `PI` is `-X`).
 */
function addCurvedMarbleArc(
  parent: THREE.Object3D,
  opts: {
    cx: number;
    y: number;
    cz: number;
    innerR: number;
    outerR: number;
    height: number;
    startAngle: number;
    endAngle: number;
    segments: number;
    color: number;
    seed: number;
  },
): THREE.Mesh {
  const { cx, y, cz, innerR, outerR, height, startAngle, endAngle, segments, color, seed } = opts;
  const shape = new THREE.Shape();
  for (let i = 0; i <= segments; i++) {
    const a = startAngle + (i / segments) * (endAngle - startAngle);
    const px = Math.cos(a) * outerR;
    const py = Math.sin(a) * outerR;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  for (let i = segments; i >= 0; i--) {
    const a = startAngle + (i / segments) * (endAngle - startAngle);
    const px = Math.cos(a) * innerR;
    const py = Math.sin(a) * innerR;
    shape.lineTo(px, py);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 1,
    curveSegments: 1,
  });
  // Rotate so shape's +Y becomes -Z and extrusion +Z becomes +Y
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();

  return addShaded(parent, geo, color, {
    x: cx,
    y,
    z: cz,
    jitter: 0.026,
    aoBottom: 0.1,
    topLift: 0.06,
    seed,
  });
}

/**
 * Day 28 — Sun-Bowl Amphitheater (Hellenistic Greek Semicircular Hillside Theater, Epidaurus)
 */
export function buildDay28Amphitheater(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xebf3fc,
      goldenBg: 0xf7dfbe,
      twilightBg: 0x1d2642,
      darkBg: 0x11172a,
      sunColor: 0xfff5db,
      hemiSky: 0xeaf4ff,
      hemiGround: 0xb89674,
    },
    {
      color: 0xffc46b,
      intensity: 0,
      distance: 7.5,
      decay: 1.5,
      x: 0,
      y: 1.55,
      z: 0.55,
    },
  );

  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  const marbleBright = 0xf6f1e6;
  const marbleWarm = 0xe8decb;
  const limestone = 0xd6c7ac;
  const limestoneDark = 0xb8a484;
  const terracotta = 0xc96444;
  const terracottaSoft = 0xd98664;
  const hillsideEarth = 0xc4aa80;
  const bronze = 0xc9963e;

  // Sunlit Peloponnesian terracotta-and-limestone hillside island
  buildSculptedIsland(islandGroup, {
    topColor: hillsideEarth,
    rimColor: 0xc99c72,
    rockColor: 0xa88262,
    deepRockColor: 0x7d604a,
    radius: 3.5,
    depth: 1.85,
    sides: 12,
    cragginess: 0.22,
    seed: 2801,
  });

  // Gentle theater orientation so the 3/4 view looks right into the sweeping semicircular bowl AND the pedimented skene
  const theaterRotY = -0.32;
  const makeTheaterGroup = (parent: THREE.Object3D): THREE.Group => {
    const g = new THREE.Group();
    g.rotation.y = theaterRotY;
    parent.add(g);
    return g;
  };

  // Blueprint wireframe matching the semicircular stepped bowl + circular orchestra + pedimented skene
  blueprintGroup.rotation.y = theaterRotY;
  addBlueprintCylinder(blueprintGroup, 2.65, 1.35, 1.85, 12, 0, 1.15, -0.35, 0xd47e45);
  addBlueprintCylinder(blueprintGroup, 0.96, 0.96, 0.14, 14, 0, 0.22, 0.52, 0xd47e45);
  addBlueprintBox(blueprintGroup, 2.55, 1.35, 0.78, 0, 0.95, 1.72, 0x3b78b8);

  const orchZ = 0.52;
  const skeneZ = 1.74;
  const arcStart = -0.05 * Math.PI;
  const arcEnd = 1.05 * Math.PI;
  const bronzeMat = matte(bronze, 0.34, 0.64);

  // =========================================================================
  // STAGES 0..3 — HILLSIDE BERM, CIRCULAR ORCHESTRA, ALTAR & LOWER TIERS 1-2
  // =========================================================================

  // Stage 0: Sculpted limestone hillside berm & flanking ashlar retaining walls (analemmata)
  const s0 = makeTheaterGroup(stageGroups[0]);
  addCurvedMarbleArc(s0, {
    cx: 0,
    y: 0.12,
    cz: orchZ,
    innerR: 1.38,
    outerR: 2.74,
    height: 0.34,
    startAngle: arcStart,
    endAngle: arcEnd,
    segments: 16,
    color: limestoneDark,
    seed: 2810,
  });
  addCurvedMarbleArc(s0, {
    cx: 0,
    y: 0.44,
    cz: orchZ,
    innerR: 1.88,
    outerR: 2.72,
    height: 0.58,
    startAngle: arcStart,
    endAngle: arcEnd,
    segments: 16,
    color: hillsideEarth,
    seed: 2812,
  });
  addCurvedMarbleArc(s0, {
    cx: 0,
    y: 0.98,
    cz: orchZ,
    innerR: 2.28,
    outerR: 2.7,
    height: 0.72,
    startAngle: arcStart,
    endAngle: arcEnd,
    segments: 16,
    color: limestoneDark,
    seed: 2814,
  });
  // Flanking ashlar retaining walls (analemmata) framing the open mouth of the koilon
  for (const side of [-1, 1]) {
    const a = side < 0 ? arcEnd : arcStart;
    const wx = Math.cos(a) * 1.98;
    const wz = orchZ - Math.sin(a) * 1.98;
    addBeveledBlock(s0, 1.48, 0.66, 0.18, limestone, wx, 0.45, wz, {
      bevel: 0.016,
      ry: -side * 0.15,
      seed: 2816 + (side > 0 ? 1 : 0),
    });
  }

  // Stage 1: Crisp circular inlaid marble orchestra floor with concentric mosaic rings
  const s1 = makeTheaterGroup(stageGroups[1]);
  // Outer carved marble orchestra curb ring
  addShaded(s1, new THREE.CylinderGeometry(1.06, 1.1, 0.1, 18), limestone, {
    y: 0.17,
    z: orchZ,
    seed: 2820,
  });
  // Main inlaid pale marble orchestra disc
  addShaded(s1, new THREE.CylinderGeometry(0.95, 0.95, 0.11, 18), marbleBright, {
    y: 0.185,
    z: orchZ,
    seed: 2821,
  });
  // Concentric terracotta-and-warm-marble inlaid mosaic rings
  addShaded(s1, new THREE.CylinderGeometry(0.68, 0.68, 0.116, 16), terracottaSoft, {
    y: 0.19,
    z: orchZ,
    seed: 2822,
  });
  addShaded(s1, new THREE.CylinderGeometry(0.56, 0.56, 0.122, 16), marbleBright, {
    y: 0.193,
    z: orchZ,
    seed: 2823,
  });
  // Radial inlaid marble compass spokes across the orchestra floor
  for (let i = 0; i < 4; i++) {
    addBeveledBlock(s1, 1.84, 0.018, 0.045, marbleWarm, 0, 0.252, orchZ, {
      bevel: 0.003,
      ry: (i * Math.PI) / 4,
      seed: 2825 + i,
    });
  }

  // Stage 2: Central carved marble thymele altar plinth & side parodoi stone entryways
  const s2 = makeTheaterGroup(stageGroups[2]);
  addShaded(s2, new THREE.CylinderGeometry(0.24, 0.28, 0.1, 8), limestone, {
    y: 0.29,
    z: orchZ,
    seed: 2830,
  });
  addShaded(s2, new THREE.CylinderGeometry(0.16, 0.18, 0.22, 8), marbleBright, {
    y: 0.44,
    z: orchZ,
    seed: 2831,
  });
  addShaded(s2, new THREE.CylinderGeometry(0.21, 0.18, 0.06, 8), marbleWarm, {
    y: 0.57,
    z: orchZ,
    seed: 2832,
  });
  // Paved parodoi side entrance passages between orchestra and skene
  for (const side of [-1, 1]) {
    addBeveledBlock(s2, 0.96, 0.09, 0.48, marbleWarm, side * 1.46, 0.165, 1.16, {
      bevel: 0.012,
      seed: 2835 + (side > 0 ? 1 : 0),
    });
    // Parodos entrance stone gate pillars
    addBeveledBlock(s2, 0.18, 0.62, 0.18, limestone, side * 1.94, 0.43, 1.24, {
      bevel: 0.014,
      seed: 2838 + (side > 0 ? 1 : 0),
    });
  }

  // Stage 3: Lower koilon seating tiers 1 & 2
  const s3 = makeTheaterGroup(stageGroups[3]);
  const addSeatingTier = (
    parent: THREE.Object3D,
    tierIdx: number,
    innerR: number,
    outerR: number,
    baseY: number,
    stepH: number,
    color: number,
  ) => {
    addCurvedMarbleArc(parent, {
      cx: 0,
      y: baseY,
      cz: orchZ,
      innerR,
      outerR,
      height: stepH,
      startAngle: arcStart,
      endAngle: arcEnd,
      segments: 18,
      color,
      seed: 2840 + tierIdx * 3,
    });
  };
  addSeatingTier(s3, 0, 1.12, 1.32, 0.22, 0.16, marbleBright);
  addSeatingTier(s3, 1, 1.28, 1.48, 0.36, 0.16, marbleWarm);

  // =========================================================================
  // STAGES 4..7 — LOWER KOILON TIERS 3-6, RADIAL STAIRS (KLIMAKES) & DIAZOMA
  // =========================================================================

  // Stage 4: Lower koilon seating tiers 3 & 4
  const s4 = makeTheaterGroup(stageGroups[4]);
  addSeatingTier(s4, 2, 1.44, 1.64, 0.5, 0.16, marbleBright);
  addSeatingTier(s4, 3, 1.6, 1.8, 0.64, 0.16, marbleWarm);

  // Stage 5: Lower koilon seating tiers 5 & 6 + carved front-row proedria marble honor seats
  const s5 = makeTheaterGroup(stageGroups[5]);
  addSeatingTier(s5, 4, 1.76, 1.96, 0.78, 0.16, marbleBright);
  addSeatingTier(s5, 5, 1.92, 2.12, 0.92, 0.16, marbleWarm);
  // 5 carved marble honor thrones (proedria) along the front orchestra rim
  for (let i = 0; i < 5; i++) {
    const a = 0.22 * Math.PI + (i / 4) * (0.56 * Math.PI);
    const tx = Math.cos(a) * 1.18;
    const tz = orchZ - Math.sin(a) * 1.18;
    const throne = new THREE.Group();
    throne.position.set(tx, 0.38, tz);
    throne.rotation.y = a - Math.PI / 2;
    addBeveledBlock(throne, 0.22, 0.12, 0.14, marbleBright, 0, 0.06, 0, {
      bevel: 0.01,
      seed: 2870 + i,
    });
    addBeveledBlock(throne, 0.22, 0.22, 0.05, marbleWarm, 0, 0.15, -0.055, {
      bevel: 0.008,
      seed: 2876 + i,
    });
    s5.add(throne);
  }

  // Stage 6: Radial stepped marble stair aisles (klimakes — 5 crisp radial aisles cutting up the lower bowl)
  const s6 = makeTheaterGroup(stageGroups[6]);
  const aisleAngles = [
    0.12 * Math.PI,
    0.31 * Math.PI,
    0.5 * Math.PI,
    0.69 * Math.PI,
    0.88 * Math.PI,
  ];
  for (let ai = 0; ai < aisleAngles.length; ai++) {
    const a = aisleAngles[ai];
    for (let st = 0; st < 10; st++) {
      const r = 1.12 + st * 0.098;
      const sy = 0.25 + st * 0.088;
      addBeveledBlock(
        s6,
        0.13,
        0.09,
        0.13,
        limestone,
        Math.cos(a) * r,
        sy,
        orchZ - Math.sin(a) * r,
        { bevel: 0.008, ry: a, seed: 2890 + ai * 12 + st },
      );
    }
  }

  // Stage 7: Semicircular diazoma mid-walkway promenade & carved marble parapet divider
  const s7 = makeTheaterGroup(stageGroups[7]);
  addCurvedMarbleArc(s7, {
    cx: 0,
    y: 1.06,
    cz: orchZ,
    innerR: 2.02,
    outerR: 2.28,
    height: 0.12,
    startAngle: arcStart,
    endAngle: arcEnd,
    segments: 18,
    color: limestone,
    seed: 2955,
  });
  addCurvedMarbleArc(s7, {
    cx: 0,
    y: 1.17,
    cz: orchZ,
    innerR: 2.2,
    outerR: 2.28,
    height: 0.14,
    startAngle: arcStart,
    endAngle: arcEnd,
    segments: 18,
    color: marbleBright,
    seed: 2957,
  });

  // =========================================================================
  // STAGES 8..11 — UPPER KOILON TIERS, OUTER RIM WALL & SKENE STAGE COLONNADE
  // =========================================================================

  // Stage 8: Upper koilon seating tiers 7 & 8 + upper radial stair continuations
  const s8 = makeTheaterGroup(stageGroups[8]);
  addSeatingTier(s8, 6, 2.24, 2.42, 1.24, 0.18, marbleBright);
  addSeatingTier(s8, 7, 2.38, 2.56, 1.4, 0.18, marbleWarm);
  for (let ai = 0; ai < aisleAngles.length; ai++) {
    const a = aisleAngles[ai];
    for (let st = 0; st < 5; st++) {
      const r = 2.24 + st * 0.09;
      const sy = 1.28 + st * 0.11;
      addBeveledBlock(
        s8,
        0.13,
        0.1,
        0.13,
        limestone,
        Math.cos(a) * r,
        sy,
        orchZ - Math.sin(a) * r,
        { bevel: 0.008, ry: a, seed: 2970 + ai * 6 + st },
      );
    }
  }

  // Stage 9: Upper koilon tiers 9 & 10 + monumental outer semicircular peribolos rim wall
  const s9 = makeTheaterGroup(stageGroups[9]);
  addSeatingTier(s9, 8, 2.52, 2.68, 1.56, 0.18, marbleBright);
  addCurvedMarbleArc(s9, {
    cx: 0,
    y: 1.72,
    cz: orchZ,
    innerR: 2.6,
    outerR: 2.78,
    height: 0.28,
    startAngle: arcStart,
    endAngle: arcEnd,
    segments: 18,
    color: limestone,
    seed: 3005,
  });
  // Crowning rim wall marble coping blocks
  addCurvedMarbleArc(s9, {
    cx: 0,
    y: 1.98,
    cz: orchZ,
    innerR: 2.57,
    outerR: 2.82,
    height: 0.08,
    startAngle: arcStart,
    endAngle: arcEnd,
    segments: 18,
    color: marbleBright,
    seed: 3007,
  });

  // Stage 10: Raised classical skene proskenion stage platform & marble access steps
  const s10 = makeTheaterGroup(stageGroups[10]);
  addBeveledBlock(s10, 2.62, 0.34, 0.88, limestone, 0, 0.29, skeneZ, {
    bevel: 0.02,
    seed: 3015,
  });
  addBeveledBlock(s10, 2.72, 0.08, 0.96, marbleBright, 0, 0.48, skeneZ, {
    bevel: 0.012,
    seed: 3016,
  });
  addCarvedStairs(s10, {
    steps: 4,
    width: 0.72,
    totalHeight: 0.36,
    totalDepth: 0.42,
    color: marbleBright,
    cheekColor: limestone,
    x: 0,
    y: 0.12,
    z: skeneZ - 0.56,
    rotY: Math.PI,
    seed: 3018,
  });

  // Stage 11: Classical Greek fluted colonnade across the skene proskenion front
  const s11 = makeTheaterGroup(stageGroups[11]);
  const colXs = [-1.14, -0.68, -0.22, 0.22, 0.68, 1.14];
  colXs.forEach((cx, i) => {
    addFlutedColumn(s11, cx, 0.52, skeneZ - 0.34, {
      height: 1.06,
      radius: 0.072,
      shaftColor: marbleBright,
      trimColor: marbleWarm,
      capitalAccent: terracottaSoft,
      seed: 3022 + i * 3,
    });
  });
  // Classical marble architrave beam spanning all 6 fluted columns
  addBeveledBlock(s11, 2.64, 0.12, 0.24, marbleWarm, 0, 1.62, skeneZ - 0.34, {
    bevel: 0.014,
    seed: 3042,
  });

  // =========================================================================
  // STAGES 12..15 — SKENE ARCH PORTALS, FRIEZE, TRIANGULAR PEDIMENTS & ACROTERIA
  // =========================================================================

  // Stage 12: Skene architectural backdrop wall with 3 carved classical arch portals & wing pavilions
  const s12 = makeTheaterGroup(stageGroups[12]);
  addArchRow(s12, {
    x: 0,
    y: 0.52,
    z: skeneZ + 0.12,
    count: 3,
    bayWidth: 0.74,
    height: 1.08,
    depth: 0.22,
    archWidth: 0.44,
    archHeight: 0.84,
    style: 'round',
    color: marbleBright,
    trimColor: marbleWarm,
    pierColor: limestone,
    includeCornice: true,
    seed: 3048,
  });
  // Projecting corner wing pilasters (paraskenia) tying front colonnade to rear arch wall
  for (const side of [-1, 1]) {
    addBeveledBlock(s12, 0.22, 1.08, 0.72, marbleWarm, side * 1.24, 1.06, skeneZ - 0.04, {
      bevel: 0.015,
      seed: 3054 + (side > 0 ? 1 : 0),
    });
  }

  // Stage 13: Sculpted terracotta triglyph frieze, projecting marble cornice & mask medallions
  const s13 = makeTheaterGroup(stageGroups[13]);
  addBeveledBlock(s13, 2.74, 0.12, 0.86, terracottaSoft, 0, 1.68, skeneZ - 0.04, {
    bevel: 0.012,
    seed: 3060,
  });
  for (let i = -5; i <= 5; i++) {
    for (const fz of [skeneZ - 0.47, skeneZ + 0.39]) {
      addBeveledBlock(s13, 0.075, 0.1, 0.05, marbleBright, i * 0.24, 1.68, fz, {
        bevel: 0.005,
        seed: 3062 + i + 5,
      });
    }
  }
  addBeveledBlock(s13, 2.86, 0.1, 0.96, marbleBright, 0, 1.78, skeneZ - 0.04, {
    bevel: 0.016,
    seed: 3076,
  });

  // Stage 14: Stately central triangular classical pediment & flanking terracotta tiled roofs
  const s14 = makeTheaterGroup(stageGroups[14]);
  addGabledRoof(s14, {
    x: 0,
    y: 1.82,
    z: skeneZ - 0.04,
    width: 1.86,
    depth: 0.92,
    height: 0.44,
    roofColor: terracotta,
    bargeColor: marbleBright,
    wallFillColor: marbleWarm,
    seed: 3080,
  });
  // Flanking low classical side-wing roofs
  for (const side of [-1, 1]) {
    addGabledRoof(s14, {
      x: side * 1.12,
      y: 1.82,
      z: skeneZ - 0.04,
      width: 0.62,
      depth: 0.84,
      height: 0.24,
      roofColor: terracotta,
      bargeColor: marbleBright,
      wallFillColor: marbleWarm,
      seed: 3086 + (side > 0 ? 2 : 0),
    });
  }

  // Stage 15: Classical marble acroteria roof ornaments & carved tripod plinths
  const s15 = makeTheaterGroup(stageGroups[15]);
  // Central apex palmette acroterion + corner acroteria
  for (const [ax, ay] of [
    [0, 2.34],
    [-0.96, 1.94],
    [0.96, 1.94],
  ] as const) {
    addShaded(s15, new THREE.OctahedronGeometry(ax === 0 ? 0.11 : 0.075, 0), marbleBright, {
      x: ax,
      y: ay,
      z: skeneZ - 0.46,
      seed: 3092,
    });
    addShaded(s15, new THREE.OctahedronGeometry(ax === 0 ? 0.11 : 0.075, 0), marbleBright, {
      x: ax,
      y: ay,
      z: skeneZ + 0.38,
      seed: 3093,
    });
  }
  // Twin bronze tripod bowls flanking the orchestra stage corners
  for (const side of [-1, 1]) {
    const bx = side * 1.12;
    const bz = 1.08;
    addShaded(s15, new THREE.CylinderGeometry(0.12, 0.16, 0.14, 6), limestone, {
      x: bx,
      y: 0.19,
      z: bz,
      seed: 3096 + (side > 0 ? 1 : 0),
    });
    addMesh(s15, new THREE.CylinderGeometry(0.032, 0.045, 0.44, 6), bronzeMat, bx, 0.46, bz);
    addMesh(s15, new THREE.CylinderGeometry(0.15, 0.07, 0.12, 8), bronzeMat, bx, 0.72, bz);
  }

  // =========================================================================
  // EMBELLISHMENT [0] — LANDSCAPE (Olive Trees, Cypresses, Terracotta Urns & Thyme)
  // =========================================================================

  const e0 = makeTheaterGroup(embellishmentGroups[0]);
  addOliveTree(e0, -2.55, 0.12, 1.05, { scale: 0.94, rotY: 0.4, seed: 3110 });
  addOliveTree(e0, 2.52, 0.12, 1.18, { scale: 0.88, rotY: -0.7, seed: 3116 });
  addSculptedCypress(e0, -2.75, 0.12, -0.82, 0.96, 0x337850, 3122);
  addSculptedCypress(e0, 2.72, 0.12, -0.78, 0.92, 0x2c6b46, 3128);
  addSculptedCypress(e0, 0.0, 0.12, -2.58, 1.04, 0x367d54, 3134);

  // Sculpted terracotta classical amphora urns on plinths flanking the skene steps
  const urnGeo = loftProfile(
    [
      { y: 0, rx: 0.07, rz: 0.07 },
      { y: 0.15, rx: 0.13, rz: 0.13 },
      { y: 0.25, rx: 0.07, rz: 0.07 },
      { y: 0.31, rx: 0.105, rz: 0.105 },
    ],
    8,
  );
  for (const side of [-1, 1]) {
    addShaded(e0, urnGeo.clone(), terracotta, {
      x: side * 1.48,
      y: 0.21,
      z: 1.56,
      seed: 3140 + (side > 0 ? 1 : 0),
    });
  }

  // Wild Mediterranean thyme & rosemary shrub tufts along the hillside boulders
  for (const [i, sx, sz] of [
    [0, -2.06, 1.84],
    [1, 2.12, 1.76],
    [2, -2.62, 0.18],
    [3, 2.66, 0.24],
    [4, -1.62, -2.32],
    [5, 1.65, -2.28],
  ] as const) {
    const bush = displaceWatertight(new THREE.DodecahedronGeometry(0.18, 0), {
      ampX: 0.05,
      ampY: 0.04,
      ampZ: 0.05,
      seed: 3150 + i,
    });
    const m = addShaded(e0, bush, i % 2 === 0 ? 0x6c8c5e : 0x829c70, {
      x: sx,
      y: 0.22,
      z: sz,
      seed: 3160 + i,
    });
    m.scale.y = 0.62;
  }

  // =========================================================================
  // EMBELLISHMENT [1] — ATMOSPHERIC LIGHT & BEAMS (Sunbeams & Twin Braziers)
  // =========================================================================

  const e1 = makeTheaterGroup(embellishmentGroups[1]);
  const sunBeam1 = createVolumetricBeam({
    topRadius: 0.36,
    bottomRadius: 1.24,
    height: 3.9,
    radialSegs: 12,
    color: 0xffdf94,
    opacity: 0.13,
  });
  const sb1 = addMesh(e1, sunBeam1.geometry, sunBeam1.material, -0.1, 2.25, orchZ, false, false);
  sb1.rotation.z = -0.34;

  const sunBeam2 = createVolumetricBeam({
    topRadius: 0.24,
    bottomRadius: 0.88,
    height: 3.2,
    radialSegs: 10,
    color: 0xffe8ad,
    opacity: 0.095,
  });
  const sb2 = addMesh(e1, sunBeam2.geometry, sunBeam2.material, 0.92, 1.95, 0.95, false, false);
  sb2.rotation.z = -0.34;

  // Twin glowing stage tripod brazier flames & soft halos
  const brazierFlames: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const bx = side * 1.12;
    const bz = 1.08;
    const flame = addMesh(
      e1,
      new THREE.OctahedronGeometry(0.11, 0),
      emissiveGlow(0xff963c, 1.45),
      bx,
      0.86,
      bz,
      false,
      false,
    );
    flame.scale.set(0.8, 1.45, 0.8);
    brazierFlames.push(flame);
    addMesh(
      e1,
      new THREE.IcosahedronGeometry(0.24, 0),
      new THREE.MeshBasicMaterial({
        color: 0xffa64d,
        transparent: true,
        opacity: 0.15,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      bx,
      0.86,
      bz,
      false,
      false,
    );
  }

  // =========================================================================
  // EMBELLISHMENT [2] — LIVING MOTION (Shimmering Orchestra Dust Motes & Sparks)
  // =========================================================================

  const stageMotes = addDriftingParticles(embellishmentGroups[2], {
    count: 18,
    kind: 'mote',
    colors: [0xffe084, 0xffc662, 0xfff0b8],
    spread: 2.8,
    minY: 0.45,
    maxY: 3.55,
    size: 0.052,
    seed: 3180,
  });

  // =========================================================================
  // EMBELLISHMENT [3] — RADIANT CROWN (Aegean Clouds, Motes & Gliding Birds)
  // =========================================================================

  addSculptedCloud(embellishmentGroups[3], -2.55, 4.35, -1.55, 0.86, 0xfbf8f2, 3190);
  addSculptedCloud(embellishmentGroups[3], 2.65, 3.85, -1.25, 0.76, 0xf8f3eb, 3195);
  const crownMotes = addGoldenMotes(embellishmentGroups[3], 12, 0xffd880, 3.2, 0.9, 4.4);
  const birds = addCirclingBirds(embellishmentGroups[3], {
    x: 0,
    y: 4.55,
    z: 0,
    count: 5,
    orbitRadius: 2.65,
    color: 0xfbf8f2,
    wingSpan: 0.3,
    seed: 3202,
  });

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      // Flickering classical stage tripod braziers
      for (let i = 0; i < brazierFlames.length; i++) {
        const f = brazierFlames[i];
        f.scale.set(0.8, 1.32 + Math.sin(elapsed * 7.4 + i * 2.1) * 0.24, 0.8);
        f.rotation.y = elapsed * 2.2 + i;
      }

      // Shimmering rising golden orchestra dust motes
      for (const p of stageMotes.particles) {
        const cycle = (elapsed * 0.22 * p.speed + p.phase) % 1;
        p.mesh.position.y = 0.45 + cycle * 3.1;
        p.mesh.position.x = p.baseX + Math.sin(elapsed * p.speed + p.phase) * 0.16;
        p.mesh.position.z = p.baseZ + Math.cos(elapsed * p.speed + p.phase) * 0.16;
        p.mesh.rotation.y = elapsed * p.spinSpeed;
      }

      // Sunbeam gentle warmth pulse
      sunBeam1.material.opacity = 0.115 + Math.sin(elapsed * 1.15) * 0.022;
      sunBeam2.material.opacity = 0.085 + Math.sin(elapsed * 1.15 + 1.0) * 0.018;

      // Crown motes & gliding Aegean birds
      for (const m of crownMotes) {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(elapsed * d.speed + d.phase) * 0.2;
      }
      birds.rotation.y = elapsed * 0.26;
      for (const b of birds.children) {
        const d = b.userData as {
          leftWing?: THREE.Object3D;
          rightWing?: THREE.Object3D;
          phase?: number;
          baseY?: number;
        };
        const flap = Math.sin(elapsed * 4.8 + (d.phase ?? 0)) * 0.32;
        if (d.leftWing) d.leftWing.rotation.z = -0.2 + flap;
        if (d.rightWing) d.rightWing.rotation.z = 0.2 - flap;
        if (d.baseY !== undefined) {
          b.position.y = d.baseY + Math.sin(elapsed * 1.5 + (d.phase ?? 0)) * 0.1;
        }
      }

      const isLit = structuralStage >= 8 || embellishmentTier >= 2;
      if (!isLit) {
        hearthLight.intensity = 0;
      } else {
        const tierBoost = embellishmentTier >= 2 ? 0.32 : 0;
        hearthLight.intensity = 1.02 + tierBoost + Math.sin(elapsed * 5.2) * 0.15;
      }
    },
  };
}
