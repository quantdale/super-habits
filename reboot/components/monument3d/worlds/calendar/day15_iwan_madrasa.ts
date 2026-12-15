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
  addCrescentMoon,
  addDriftingParticles,
  addGlowingLantern,
  addMesh,
  addMinaret,
  addRibbedDome,
  addSculptedCypress,
  addShaded,
  addWaterPool,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { displaceWatertight } from '@/reboot/studio3d/sculptKit';

/**
 * Day 15 — LAPIS IWAN COURTYARD (Safavid/Timurid Persian Four-Iwan Portal & Ribbed Turquoise Dome)
 * Desert stone forecourt island with long axial turquoise mirror-pool, raised marble plinth,
 * flanking two-story pointed-arch arcades, monumental tall rectangular pishtaq portal screen
 * framing a deep pointed iwan vault with stepped geometric muqarnas niches, lapis-and-saffron
 * tile frieze, twin slender tiled minarets, and a soaring ribbed turquoise bulbous dome with
 * gilded crescent finials.
 */
export function buildDay15IwanMadrasa(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xf4ece0,
      goldenBg: 0xf8dab8,
      twilightBg: 0x161d38,
      darkBg: 0x0d1226,
      sunColor: 0xffebc6,
      hemiSky: 0xfaefe2,
      hemiGround: 0x8c7358,
    },
    { color: 0xffc663, intensity: 0, distance: 8.0, decay: 1.45, x: 0, y: 1.85, z: 0.45 },
  );
  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  const sandstone = 0xe2cfb2;
  const sandstoneWarm = 0xd2b894;
  const marble = 0xf4efe4;
  const lapis = 0x1d4696;
  const turquoise = 0x1fa6b5;
  const turquoiseDeep = 0x157d8c;
  const saffron = 0xe6a832;
  const gold = 0xe8b848;
  const darkAlcove = 0x262f4a;

  // --- ISLAND: Sculpted desert stone & travertine courtyard island ---
  buildSculptedIsland(islandGroup, {
    topColor: 0xdccaa8,
    rimColor: 0xbf9f76,
    rockColor: 0x997958,
    deepRockColor: 0x785d43,
    radius: 3.5,
    depth: 1.72,
    sides: 10,
    cragginess: 0.17,
    seed: 1501,
  });

  // --- BLUEPRINT WIREFRAME ---
  const bpCol = 0x22a6b3;
  addBlueprintBox(blueprintGroup, 3.8, 0.34, 2.3, 0, 0.32, -0.78, bpCol);
  addBlueprintBox(blueprintGroup, 1.94, 3.15, 0.56, 0, 2.02, -0.05, bpCol);
  addBlueprintBox(blueprintGroup, 1.04, 1.88, 1.6, -1.48, 1.4, -0.82, bpCol);
  addBlueprintBox(blueprintGroup, 1.04, 1.88, 1.6, 1.48, 1.4, -0.82, bpCol);
  addBlueprintCylinder(blueprintGroup, 0.88, 0.88, 1.28, 12, 0, 3.62, -1.08, bpCol);
  addBlueprintCone(blueprintGroup, 0.52, 0.72, 10, 0, 4.55, -1.08, bpCol);
  for (const sx of [-1.45, 1.45]) {
    addBlueprintCylinder(blueprintGroup, 0.16, 0.2, 3.6, 8, sx, 2.25, 0.12, bpCol);
  }

  // --- STAGE 1 (index 0): Desert stone forecourt paving with geometric turquoise inlays ---
  addBeveledBlock(stageGroups[0], 4.5, 0.08, 4.2, sandstone, 0, 0.14, 0.25, {
    bevel: 0.015,
    seed: 1510,
  });
  for (const side of [-1, 1]) {
    addBeveledBlock(stageGroups[0], 0.12, 0.028, 3.6, turquoiseDeep, side * 1.15, 0.186, 0.4, {
      bevel: 0.004,
      seed: 1512 + side,
    });
  }

  // --- STAGE 2 (index 1): Long axial turquoise mirror-pool in the forecourt ---
  addWaterPool(stageGroups[1], {
    x: 0,
    y: 0.16,
    z: 1.56,
    width: 1.08,
    depth: 2.26,
    shape: 'rect',
    waterColor: turquoise,
    copingColor: marble,
    basinColor: 0x135361,
    copingHeight: 0.12,
    seed: 1518,
  });

  // --- STAGE 3 (index 2): Raised cream-marble plinth & broad axial approach steps ---
  addBeveledBlock(stageGroups[2], 3.92, 0.34, 2.38, marble, 0, 0.34, -0.78, {
    bevel: 0.024,
    seed: 1525,
  });
  addBeveledBlock(stageGroups[2], 3.98, 0.06, 2.44, turquoiseDeep, 0, 0.52, -0.78, {
    bevel: 0.008,
    seed: 1526,
  });
  addCarvedStairs(stageGroups[2], {
    steps: 4,
    width: 1.24,
    totalHeight: 0.38,
    totalDepth: 0.42,
    color: marble,
    cheekColor: sandstoneWarm,
    x: 0,
    y: 0.16,
    z: 0.56,
    rotY: Math.PI,
    seed: 1528,
  });

  // --- STAGE 4 (index 3): Rear sanctuary hall massing & deep recessed central iwan walls ---
  addBeveledBlock(stageGroups[3], 1.88, 2.24, 1.52, sandstone, 0, 1.66, -1.16, {
    bevel: 0.025,
    seed: 1534,
  });
  // Deep recessed iwan alcove back wall & flanking jamb piers
  addBeveledBlock(stageGroups[3], 1.18, 2.02, 0.1, darkAlcove, 0, 1.56, -0.45, {
    bevel: 0.008,
    seed: 1535,
  });
  for (const side of [-1, 1]) {
    addBeveledBlock(stageGroups[3], 0.34, 2.28, 0.62, sandstoneWarm, side * 0.78, 1.68, -0.22, {
      bevel: 0.016,
      seed: 1536 + side,
    });
  }

  // --- STAGE 5 (index 4): Flanking lower-story pointed-arch madrasa arcades ---
  for (const side of [-1, 1]) {
    const wx = side * 1.44;
    addBeveledBlock(stageGroups[4], 1.02, 0.94, 1.38, sandstone, wx, 1.0, -1.04, {
      bevel: 0.018,
      seed: 1540 + side,
    });
    addArchRow(stageGroups[4], {
      x: wx,
      y: 0.54,
      z: -0.32,
      count: 2,
      bayWidth: 0.52,
      height: 0.96,
      depth: 0.18,
      archWidth: 0.34,
      archHeight: 0.72,
      style: 'pointed',
      color: sandstoneWarm,
      trimColor: turquoise,
      pierColor: sandstone,
      seed: 1545 + side * 10,
    });
  }

  // --- STAGE 6 (index 5): Flanking upper-story pointed-arch loggias & tile balustrades ---
  for (const side of [-1, 1]) {
    const wx = side * 1.44;
    addBeveledBlock(stageGroups[5], 1.0, 0.88, 1.34, sandstone, wx, 1.92, -1.04, {
      bevel: 0.018,
      seed: 1565 + side,
    });
    addArchRow(stageGroups[5], {
      x: wx,
      y: 1.52,
      z: -0.32,
      count: 2,
      bayWidth: 0.52,
      height: 0.9,
      depth: 0.18,
      archWidth: 0.32,
      archHeight: 0.66,
      style: 'pointed',
      color: sandstone,
      trimColor: lapis,
      pierColor: sandstoneWarm,
      seed: 1570 + side * 10,
    });
    // Turquoise ceramic balustrade strip along upper gallery floor
    addBeveledBlock(stageGroups[5], 1.04, 0.16, 0.07, turquoise, wx, 1.6, -0.24, {
      bevel: 0.008,
      seed: 1590 + side,
    });
  }

  // --- STAGE 7 (index 6): Monumental tall rectangular Pishtaq portal screen ---
  addArchFacade(stageGroups[6], {
    x: 0,
    y: 0.54,
    z: -0.02,
    width: 1.94,
    height: 3.16,
    depth: 0.38,
    archWidth: 1.24,
    archHeight: 2.32,
    style: 'pointed',
    color: sandstone,
    archivoltColor: lapis,
    keystoneColor: saffron,
    seed: 1600,
  });

  // --- STAGE 8 (index 7): Stepped geometric Muqarnas honeycomb vault niches inside the iwan ---
  const muqarnasRows = [
    { y: 1.88, count: 5, span: 0.92, z: -0.34, h: 0.2, col: lapis },
    { y: 2.08, count: 4, span: 0.72, z: -0.28, h: 0.2, col: turquoise },
    { y: 2.28, count: 3, span: 0.52, z: -0.22, h: 0.18, col: saffron },
    { y: 2.46, count: 2, span: 0.3, z: -0.17, h: 0.16, col: lapis },
    { y: 2.62, count: 1, span: 0.14, z: -0.12, h: 0.16, col: gold },
  ];
  muqarnasRows.forEach((row, ri) => {
    for (let k = 0; k < row.count; k++) {
      const u = row.count === 1 ? 0 : k / (row.count - 1) - 0.5;
      addBeveledBlock(stageGroups[7], 0.16, row.h, 0.18, row.col, u * row.span, row.y, row.z, {
        bevel: 0.018,
        seed: 1610 + ri * 6 + k,
      });
    }
  });

  // --- STAGE 9 (index 8): Lapis-and-saffron geometric tile frieze framing the Pishtaq ---
  // Outer rectangular framing bands in rich lapis lazuli & saffron mosaic inlay
  addBeveledBlock(stageGroups[8], 2.02, 0.2, 0.42, lapis, 0, 3.64, -0.02, {
    bevel: 0.012,
    seed: 1640,
  });
  addBeveledBlock(stageGroups[8], 1.82, 0.1, 0.44, saffron, 0, 3.44, -0.02, {
    bevel: 0.008,
    seed: 1641,
  });
  for (const side of [-1, 1]) {
    addBeveledBlock(stageGroups[8], 0.14, 3.12, 0.42, lapis, side * 0.92, 2.1, -0.02, {
      bevel: 0.01,
      seed: 1642 + side,
    });
    addBeveledBlock(stageGroups[8], 0.07, 2.94, 0.44, turquoise, side * 0.81, 2.02, -0.02, {
      bevel: 0.006,
      seed: 1645 + side,
    });
  }
  // Recessed sanctuary wooden door & geometric tiled tympanum inside the iwan
  addBeveledBlock(stageGroups[8], 0.52, 0.86, 0.08, 0x6b472d, 0, 0.98, -0.4, {
    bevel: 0.01,
    seed: 1648,
  });
  addBeveledBlock(stageGroups[8], 0.58, 0.08, 0.1, saffron, 0, 1.44, -0.4, {
    bevel: 0.008,
    seed: 1649,
  });

  // --- STAGE 10 (index 9): Lower tiled plinths of the twin slender Persian minarets ---
  for (const side of [-1, 1]) {
    addBeveledBlock(stageGroups[9], 0.48, 0.52, 0.48, lapis, side * 1.46, 0.8, 0.12, {
      bevel: 0.02,
      seed: 1652 + side,
    });
    addBeveledBlock(stageGroups[9], 0.52, 0.08, 0.52, saffron, side * 1.46, 1.08, 0.12, {
      bevel: 0.008,
      seed: 1655 + side,
    });
  }

  // --- STAGE 11 (index 10): Twin slender turquoise-and-lapis tiled minarets ---
  for (const side of [-1, 1]) {
    addMinaret(stageGroups[10], {
      x: side * 1.46,
      y: 1.08,
      z: 0.12,
      radius: 0.19,
      height: 3.15,
      sides: 8,
      shaftColor: turquoise,
      trimColor: lapis,
      capColor: turquoiseDeep,
      goldColor: gold,
      balconies: 2,
      seed: 1660 + side * 20,
    });
  }

  // --- STAGE 12 (index 11): High cylindrical turquoise-tiled dome drum with calligraphy band ---
  addShaded(stageGroups[11], new THREE.CylinderGeometry(0.84, 0.88, 0.68, 12), turquoiseDeep, {
    x: 0,
    y: 3.06,
    z: -1.14,
    seed: 1700,
  });
  addShaded(stageGroups[11], new THREE.CylinderGeometry(0.87, 0.87, 0.14, 12), lapis, {
    x: 0,
    y: 3.14,
    z: -1.14,
    seed: 1701,
  });
  addShaded(stageGroups[11], new THREE.CylinderGeometry(0.89, 0.89, 0.07, 12), saffron, {
    x: 0,
    y: 3.36,
    z: -1.14,
    seed: 1702,
  });

  // --- STAGE 13 (index 12): Soaring ribbed turquoise bulbous dome with gilded crescent finial ---
  addRibbedDome(stageGroups[12], {
    x: 0,
    y: 3.38,
    z: -1.14,
    radius: 0.88,
    height: 1.24,
    drumHeight: 0.14,
    style: 'bulbous',
    domeColor: turquoise,
    ribColor: turquoiseDeep,
    drumColor: lapis,
    ribs: 12,
    segs: 12,
    finial: 'crescent',
    finialColor: gold,
    roughness: 0.42,
    metalness: 0.16,
    seed: 1710,
  });

  // --- STAGE 14 (index 13): Pair of flanking turquoise side cupolas over the wing halls ---
  for (const side of [-1, 1]) {
    addRibbedDome(stageGroups[13], {
      x: side * 1.44,
      y: 2.38,
      z: -1.12,
      radius: 0.36,
      height: 0.46,
      drumHeight: 0.12,
      style: 'pointed',
      domeColor: turquoise,
      ribColor: lapis,
      drumColor: sandstoneWarm,
      ribs: 8,
      segs: 8,
      finial: 'crescent',
      finialColor: gold,
      roughness: 0.44,
      metalness: 0.14,
      seed: 1740 + side * 20,
    });
  }

  // --- STAGE 15 (index 14): Pierced turquoise parapet merlons & pishtaq corner pinnacles ---
  for (let i = -4; i <= 4; i++) {
    addBeveledBlock(stageGroups[14], 0.14, 0.14, 0.1, turquoise, i * 0.22, 3.8, -0.02, {
      bevel: 0.012,
      seed: 1780 + i,
    });
  }
  for (const side of [-1, 1]) {
    addShaded(stageGroups[14], new THREE.ConeGeometry(0.08, 0.28, 6), gold, {
      x: side * 0.96,
      y: 3.88,
      z: -0.02,
      roughness: 0.34,
      metalness: 0.58,
      seed: 1795 + side,
    });
  }

  // --- STAGE 16 (index 15): Courtyard runnel basin & inlaid turquoise tile water spouts ---
  addBeveledBlock(stageGroups[15], 0.28, 0.05, 0.56, turquoise, 0, 0.2, 0.52, {
    bevel: 0.008,
    seed: 1800,
  });
  for (const side of [-1, 1]) {
    addBeveledBlock(stageGroups[15], 0.22, 0.12, 0.22, lapis, side * 0.68, 0.58, 0.32, {
      bevel: 0.015,
      seed: 1802 + side,
    });
    addShaded(stageGroups[15], new THREE.OctahedronGeometry(0.065, 0), gold, {
      x: side * 0.68,
      y: 0.7,
      z: 0.32,
      roughness: 0.34,
      metalness: 0.58,
      seed: 1805 + side,
    });
  }

  // --- EMBELLISHMENT [0]: Paired Persian cypresses, flowering pomegranates & tiled coping ---
  const cypressPos: [number, number, number][] = [
    [-1.28, 1.25, 1.05],
    [1.28, 1.25, 1.05],
    [-1.36, 2.25, 0.92],
    [1.36, 2.25, 0.92],
  ];
  cypressPos.forEach(([cx, cz, sc], i) => {
    addSculptedCypress(embellishmentGroups[0], cx, 0.14, cz, sc, 0x2a6e4c, 1810 + i * 15);
  });
  // Flowering pomegranate shrubs flanking the marble courtyard steps
  for (const [px, pz] of [
    [-1.95, 0.62],
    [1.95, 0.62],
    [-1.85, 1.82],
    [1.85, 1.82],
  ] as const) {
    const bushGeo = displaceWatertight(new THREE.IcosahedronGeometry(0.28, 1), {
      ampX: 0.05,
      ampY: 0.04,
      ampZ: 0.05,
      seed: 1860,
    });
    const bush = addShaded(embellishmentGroups[0], bushGeo, 0x3b7a48, {
      x: px,
      y: 0.32,
      z: pz,
      seed: 1862,
    });
    bush.scale.y = 0.78;
    // Crimson pomegranate blossoms studded over the bush
    for (let f = 0; f < 3; f++) {
      const a = f * 2.1;
      addShaded(embellishmentGroups[0], new THREE.OctahedronGeometry(0.048, 0), 0xd9383a, {
        x: px + Math.cos(a) * 0.2,
        y: 0.38 + (f % 2) * 0.08,
        z: pz + Math.sin(a) * 0.2,
        seed: 1865 + f,
      });
    }
  }
  // Decorative turquoise tile coping medallions along pool rim
  for (const pz of [0.82, 1.56, 2.3]) {
    for (const side of [-1, 1]) {
      addBeveledBlock(embellishmentGroups[0], 0.1, 0.06, 0.16, turquoise, side * 0.56, 0.29, pz, {
        bevel: 0.008,
        seed: 1872,
      });
    }
  }

  // --- EMBELLISHMENT [1]: Warm golden archway illumination revealing muqarnas + lit windows ---
  const archBeam = createVolumetricBeam({
    topRadius: 0.38,
    bottomRadius: 1.05,
    height: 2.35,
    radialSegs: 12,
    color: 0xffd074,
    opacity: 0.19,
  });
  const abm = addMesh(
    embellishmentGroups[1],
    archBeam.geometry,
    archBeam.material,
    0,
    1.62,
    0.18,
    false,
    false,
  );
  abm.rotation.x = 0.32;
  // Warm golden backlight inside the recessed iwan & wing loggia openings
  const warmGlow = emissiveGlow(0xffc966, 1.25);
  addMesh(
    embellishmentGroups[1],
    new THREE.BoxGeometry(0.42, 0.68, 0.03),
    warmGlow,
    0,
    1.04,
    -0.35,
    false,
    false,
  );
  for (const side of [-1, 1]) {
    addMesh(
      embellishmentGroups[1],
      new THREE.BoxGeometry(0.24, 0.42, 0.03),
      warmGlow,
      side * 1.18,
      1.86,
      -0.38,
      false,
      false,
    );
    addMesh(
      embellishmentGroups[1],
      new THREE.BoxGeometry(0.24, 0.42, 0.03),
      warmGlow,
      side * 1.7,
      1.86,
      -0.38,
      false,
      false,
    );
  }

  // --- EMBELLISHMENT [2]: Gently swaying pierced brass portal lantern & shimmering pool bars ---
  const portalLantern = addGlowingLantern(embellishmentGroups[2], {
    x: 0,
    y: 2.52,
    z: -0.02,
    scale: 1.15,
    style: 'brass',
    color: 0xffcf6e,
    frameColor: gold,
    cordLength: 0.34,
    seed: 1880,
  });
  const poolBars: THREE.Mesh[] = [];
  const barMat = new THREE.MeshBasicMaterial({
    color: 0xffe49c,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  for (let i = 0; i < 4; i++) {
    const bar = addMesh(
      embellishmentGroups[2],
      new THREE.BoxGeometry(0.46 - i * 0.05, 0.01, 0.05),
      barMat,
      0,
      0.265,
      0.88 + i * 0.46,
      false,
      false,
    );
    bar.userData = { baseZ: 0.88 + i * 0.46, phase: i * 1.4 };
    poolBars.push(bar);
  }

  // --- EMBELLISHMENT [3]: Deep twilight crescent & stars, golden motes & white courtyard doves ---
  addCrescentMoon(embellishmentGroups[3], {
    x: -1.85,
    y: 5.15,
    z: -1.55,
    rotY: 0.35,
    radius: 0.42,
    color: 0xffe494,
    starColor: 0xfff5cc,
    includeStars: true,
    seed: 1890,
  });
  const twilightMotes = addDriftingParticles(embellishmentGroups[3], {
    count: 18,
    kind: 'mote',
    colors: [0xffe082, 0x6ce8f2, 0xffc663],
    spread: 3.1,
    minY: 0.85,
    maxY: 5.2,
    size: 0.048,
    seed: 1895,
  });
  const doves = addCirclingBirds(embellishmentGroups[3], {
    y: 4.65,
    count: 5,
    orbitRadius: 2.7,
    color: 0xffffff,
    wingSpan: 0.3,
    seed: 1900,
  });

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      // Gentle pendulum sway of the pierced brass iwan portal lantern
      portalLantern.rotation.z = Math.sin(elapsed * 1.45) * 0.09;
      portalLantern.rotation.x = Math.cos(elapsed * 1.1) * 0.045;

      poolBars.forEach((bar) => {
        const d = bar.userData as { baseZ: number; phase: number };
        bar.position.z = d.baseZ + Math.sin(elapsed * 1.2 + d.phase) * 0.08;
        bar.scale.x = 0.85 + Math.sin(elapsed * 1.85 + d.phase) * 0.2;
      });

      twilightMotes.particles.forEach((pt) => {
        pt.mesh.position.y = pt.baseY + Math.sin(elapsed * pt.speed + pt.phase) * 0.22;
        pt.mesh.rotation.y = elapsed * pt.spinSpeed;
      });

      doves.rotation.y = elapsed * 0.32;
      doves.children.forEach((b) => {
        const d = b.userData as {
          leftWing: THREE.Group;
          rightWing: THREE.Group;
          phase: number;
          baseY: number;
        };
        const flap = Math.sin(elapsed * 5.2 + d.phase) * 0.35;
        d.leftWing.rotation.z = -0.16 - flap;
        d.rightWing.rotation.z = 0.16 + flap;
        b.position.y = d.baseY + Math.sin(elapsed * 1.7 + d.phase) * 0.1;
      });

      const lit = structuralStage >= 8 || embellishmentTier >= 2;
      const target = embellishmentTier >= 2 ? 1.45 : 0.92;
      hearthLight.intensity = lit ? target + Math.sin(elapsed * 1.95) * 0.12 : 0;
    },
  };
}
