import * as THREE from 'three';
import {
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addCarvedStairs,
  addCirclingBirds,
  addGabledRoof,
  addGoldenMotes,
  addMesh,
  addSculptedCloud,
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
 * Helper: Builds a sweeping curved Inca stone agricultural terrace (`anden`) arc
 * centered at `(cx, baseY, cz)` with polygonal granite retaining wall and emerald turf top.
 */
function addCurvedTerrace(
  parent: THREE.Object3D,
  opts: {
    cx: number;
    baseY: number;
    cz: number;
    innerR: number;
    outerR: number;
    height: number;
    startAngle: number;
    endAngle: number;
    wallColor: number;
    turfColor: number;
    segs?: number;
    seed?: number;
  },
): void {
  const {
    cx,
    baseY,
    cz,
    innerR,
    outerR,
    height,
    startAngle,
    endAngle,
    wallColor,
    turfColor,
    segs = 12,
    seed = 2300,
  } = opts;

  const arcShape = new THREE.Shape();
  for (let i = 0; i <= segs; i++) {
    const a = startAngle + (i / segs) * (endAngle - startAngle);
    const px = Math.cos(a) * outerR;
    const py = Math.sin(a) * outerR;
    if (i === 0) arcShape.moveTo(px, py);
    else arcShape.lineTo(px, py);
  }
  for (let i = segs; i >= 0; i--) {
    const a = startAngle + (i / segs) * (endAngle - startAngle);
    const px = Math.cos(a) * innerR;
    const py = Math.sin(a) * innerR;
    arcShape.lineTo(px, py);
  }
  arcShape.closePath();

  const wallGeo = new THREE.ExtrudeGeometry(arcShape, {
    depth: Math.max(0.08, height - 0.04),
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 1,
    curveSegments: 1,
  });
  wallGeo.rotateX(Math.PI / 2);
  addShaded(parent, wallGeo, wallColor, {
    x: cx,
    y: baseY + height - 0.04,
    z: cz,
    jitter: 0.045,
    aoBottom: 0.16,
    seed,
  });

  // Recessed emerald Andean turf bed crowning the terrace
  const turfShape = new THREE.Shape();
  const tOut = Math.max(innerR + 0.04, outerR - 0.05);
  for (let i = 0; i <= segs; i++) {
    const a = startAngle + (i / segs) * (endAngle - startAngle);
    const px = Math.cos(a) * tOut;
    const py = Math.sin(a) * tOut;
    if (i === 0) turfShape.moveTo(px, py);
    else turfShape.lineTo(px, py);
  }
  for (let i = segs; i >= 0; i--) {
    const a = startAngle + (i / segs) * (endAngle - startAngle);
    const px = Math.cos(a) * innerR;
    const py = Math.sin(a) * innerR;
    turfShape.lineTo(px, py);
  }
  turfShape.closePath();
  const turfGeo = new THREE.ExtrudeGeometry(turfShape, { depth: 0.055, bevelEnabled: false });
  turfGeo.rotateX(Math.PI / 2);
  addShaded(parent, turfGeo, turfColor, {
    x: cx,
    y: baseY + height + 0.015,
    z: cz,
    jitter: 0.036,
    seed: seed + 3,
  });
}

/**
 * Helper: Builds a precision-fitted Inca granite front wall with authentic trapezoidal doorway
 * (wider at threshold, narrowing toward the monolithic lintel).
 */
function addTrapezoidalDoorWall(
  parent: THREE.Object3D,
  opts: {
    x: number;
    y: number;
    z: number;
    rotY?: number;
    width: number;
    height: number;
    depth: number;
    doorBotW: number;
    doorTopW: number;
    doorH: number;
    stoneColor: number;
    lintelColor: number;
    seed: number;
  },
): void {
  const {
    x,
    y,
    z,
    rotY = 0,
    width,
    height,
    depth,
    doorBotW,
    doorTopW,
    doorH,
    stoneColor,
    lintelColor,
    seed,
  } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const hw = width * 0.5;
  const hdb = doorBotW * 0.5;
  const hdt = doorTopW * 0.5;

  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(-hw * 0.96, height);
  shape.lineTo(hw * 0.96, height);
  shape.lineTo(hw, 0);
  shape.lineTo(hdb, 0);
  shape.lineTo(hdt, doorH);
  shape.lineTo(-hdt, doorH);
  shape.lineTo(-hdb, 0);
  shape.closePath();

  const innerD = Math.max(0.06, depth - 0.02);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerD,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.008,
    bevelSegments: 1,
    curveSegments: 1,
  });
  geo.translate(0, 0, -innerD / 2);
  geo.computeVertexNormals();
  addShaded(g, geo, stoneColor, { jitter: 0.04, aoBottom: 0.12, seed });

  // Heavy monolithic stone doorway lintel slab
  addBeveledBlock(g, doorTopW + 0.22, 0.095, depth + 0.04, lintelColor, 0, doorH + 0.045, 0, {
    bevel: 0.012,
    seed: seed + 2,
  });

  parent.add(g);
}

/**
 * DAY 23 — ANDEAN CLOUD CITADEL (Imperial Inca Polygonal Stone Terraces & Sun Temple, Machu Picchu)
 *
 * Dramatic stepped emerald Andean mountain-ridge island sculpted with sweeping curved
 * stone agricultural terraces (andenes), precision-fitted polygonal grey-granite retaining
 * walls, narrow climbing stone stairways, signature curved horseshoe Temple of the Sun
 * (Torreón), flanked by two trapezoidal-doorway granite halls with steeply pitched golden
 * ichu-grass thatched gable roofs, and a carved summit Intihuatana sundial stone.
 */
export function buildDay23IncaCitadel(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xe6f1f4,
      goldenBg: 0xf6dfc2,
      twilightBg: 0x1e2538,
      darkBg: 0x131926,
      sunColor: 0xfff5dc,
      hemiSky: 0xdff2ff,
      hemiGround: 0x456b49,
    },
    {
      color: 0xffc460,
      intensity: 0,
      distance: 7.5,
      decay: 1.55,
      x: 0.15,
      y: 2.1,
      z: 0.35,
    },
  );

  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  // Machu Picchu Andean granite, emerald terrace & golden ichu-thatch palette
  const graniteLight = 0xb5b7b2;
  const graniteMid = 0x919692;
  const graniteDark = 0x6f7473;
  const turfBright = 0x529656;
  const turfMid = 0x43824c;
  const cropEmerald = 0x64ad4d;
  const ichuGold = 0xc9a34c;
  const ichuTrim = 0x9c7830;
  const timberDark = 0x57402c;
  const sunGold = 0xe8ba46;
  const orchidPink = 0xdb628f;

  // --- STEPPED EMERALD ANDEAN MOUNTAIN-RIDGE ISLAND ---
  buildSculptedIsland(islandGroup, {
    topColor: turfMid,
    rimColor: 0x3b6e44,
    rockColor: 0x64696b,
    deepRockColor: 0x494e52,
    radius: 3.44,
    depth: 1.78,
    sides: 11,
    cragginess: 0.27,
    seed: 2301,
  });

  // Dramatic rear mountain ridge hump rising beneath the Intihuatana & upper citadel
  const ridgeGeo = loftProfile(
    [
      { y: 0.08, rx: 2.45, rz: 1.85 },
      { y: 0.72, rx: 1.95, rz: 1.48 },
      { y: 1.18, rx: 1.42, rz: 1.08 },
    ],
    9,
    { angleOffset: 0.3 },
  );
  displaceWatertight(ridgeGeo, { radialAmp: 0.22, ampY: 0.05, seed: 2304 });
  addShaded(islandGroup, ridgeGeo, 0x457d4c, {
    x: -0.35,
    y: 0,
    z: -0.78,
    jitter: 0.045,
    aoBottom: 0.16,
    seed: 2305,
  });

  // --- CUSTOM BLUEPRINT WIREFRAME ---
  addBlueprintBox(blueprintGroup, 3.8, 0.72, 2.4, 0, 0.56, 0.45, 0x5ec484);
  addBlueprintCylinder(blueprintGroup, 0.68, 0.72, 0.92, 10, 0.05, 1.56, 0.36, 0x5ec484);
  addBlueprintBox(blueprintGroup, 1.18, 1.24, 0.88, -1.26, 1.78, -0.38, 0x5ec484);
  addBlueprintBox(blueprintGroup, 1.16, 1.22, 0.88, 1.24, 1.66, -0.34, 0x5ec484);
  addBlueprintCone(blueprintGroup, 0.52, 0.92, 6, -0.25, 2.86, -1.28, 0x5ec484);

  // =========================================================================
  // STAGES 0..3 — SWEEPING CURVED STONE TERRACES (ANDENES) & CLIMBING STAIRS
  // =========================================================================

  // Stage 0: Lowest sweeping curved stone agricultural terrace (Anden 1)
  addCurvedTerrace(stageGroups[0], {
    cx: -0.05,
    baseY: 0.12,
    cz: -0.58,
    innerR: 1.78,
    outerR: 2.94,
    height: 0.34,
    startAngle: 0.08 * Math.PI,
    endAngle: 0.92 * Math.PI,
    wallColor: graniteMid,
    turfColor: turfBright,
    segs: 14,
    seed: 2310,
  });

  // Stage 1: Second sweeping curved stone terrace (Anden 2) stepping upward
  addCurvedTerrace(stageGroups[1], {
    cx: -0.05,
    baseY: 0.44,
    cz: -0.58,
    innerR: 1.28,
    outerR: 2.38,
    height: 0.36,
    startAngle: 0.06 * Math.PI,
    endAngle: 0.94 * Math.PI,
    wallColor: graniteLight,
    turfColor: turfMid,
    segs: 13,
    seed: 2315,
  });

  // Stage 2: Third & fourth upper stepped terraces forming the Sacred Plaza plateau
  addCurvedTerrace(stageGroups[2], {
    cx: -0.05,
    baseY: 0.78,
    cz: -0.58,
    innerR: 0.45,
    outerR: 1.82,
    height: 0.38,
    startAngle: -0.05 * Math.PI,
    endAngle: 1.05 * Math.PI,
    wallColor: graniteMid,
    turfColor: turfBright,
    segs: 12,
    seed: 2320,
  });
  // Rear granite retaining wall plateau supporting the twin halls
  addBeveledBlock(stageGroups[2], 3.45, 0.42, 1.56, graniteMid, 0, 0.98, -0.55, {
    bevel: 0.025,
    seed: 2323,
  });
  addBeveledBlock(stageGroups[2], 3.32, 0.08, 1.44, turfBright, 0, 1.2, -0.55, {
    bevel: 0.012,
    seed: 2324,
  });

  // Stage 3: Narrow climbing Inca stone stairways cutting through the curved terraces
  addCarvedStairs(stageGroups[3], {
    steps: 6,
    width: 0.44,
    totalHeight: 0.68,
    totalDepth: 0.96,
    color: graniteLight,
    cheekColor: graniteDark,
    x: -0.82,
    y: 0.14,
    z: 1.72,
    rotY: -0.34,
    seed: 2328,
  });
  addCarvedStairs(stageGroups[3], {
    steps: 5,
    width: 0.42,
    totalHeight: 0.56,
    totalDepth: 0.76,
    color: graniteLight,
    cheekColor: graniteDark,
    x: 0.88,
    y: 0.48,
    z: 1.18,
    rotY: 0.36,
    seed: 2331,
  });

  // =========================================================================
  // STAGES 4..7 — HORSESHOE TEMPLE OF THE SUN (TORREÓN) & GRANITE HALL WALLS
  // =========================================================================

  // Stage 4: Sculpted bedrock outcrop & curved dry-stone podium of the Torreón
  const torX = 0.04;
  const torZ = 0.44;
  const torBaseY = 1.14;
  const outcropGeo = displaceWatertight(new THREE.DodecahedronGeometry(0.76, 1), {
    ampX: 0.12,
    ampY: 0.08,
    ampZ: 0.12,
    seed: 2335,
  });
  const outcrop = addShaded(stageGroups[4], outcropGeo, graniteDark, {
    x: torX,
    y: torBaseY + 0.06,
    z: torZ,
    jitter: 0.055,
    seed: 2336,
  });
  outcrop.scale.set(1.15, 0.52, 1.05);
  addShaded(stageGroups[4], new THREE.CylinderGeometry(0.68, 0.74, 0.22, 12), graniteMid, {
    x: torX,
    y: torBaseY + 0.24,
    z: torZ,
    seed: 2338,
  });

  // Stage 5: Signature curved horseshoe Temple of the Sun (Torreón) polygonal masonry walls
  const torWallShape = new THREE.Shape();
  const hSegs = 14;
  const hStart = -0.18 * Math.PI;
  const hEnd = 1.18 * Math.PI;
  const rOut = 0.68;
  const rIn = 0.51;
  for (let i = 0; i <= hSegs; i++) {
    const a = hStart + (i / hSegs) * (hEnd - hStart);
    const px = Math.cos(a) * rOut;
    const py = Math.sin(a) * rOut;
    if (i === 0) torWallShape.moveTo(px, py);
    else torWallShape.lineTo(px, py);
  }
  for (let i = hSegs; i >= 0; i--) {
    const a = hStart + (i / hSegs) * (hEnd - hStart);
    const px = Math.cos(a) * rIn;
    const py = Math.sin(a) * rIn;
    torWallShape.lineTo(px, py);
  }
  torWallShape.closePath();

  const torWallGeo = new THREE.ExtrudeGeometry(torWallShape, {
    depth: 0.76,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 1,
    curveSegments: 1,
  });
  torWallGeo.rotateX(Math.PI / 2);
  addShaded(stageGroups[5], torWallGeo, graniteLight, {
    x: torX,
    y: torBaseY + 1.08,
    z: torZ,
    jitter: 0.042,
    aoBottom: 0.14,
    seed: 2342,
  });
  // Precision recessed trapezoidal solar windows piercing the curved Torreón facade
  for (const wa of [0.22 * Math.PI, 0.5 * Math.PI, 0.78 * Math.PI]) {
    addBeveledBlock(
      stageGroups[5],
      0.16,
      0.22,
      0.08,
      0x2f3437,
      torX + Math.cos(wa) * 0.66,
      torBaseY + 0.74,
      torZ + Math.sin(wa) * 0.66,
      { bevel: 0.006, ry: -wa + Math.PI / 2, seed: 2345 },
    );
  }
  // Carved inner ceremonial stone altar slab inside the horseshoe chamber
  addBeveledBlock(stageGroups[5], 0.42, 0.24, 0.34, graniteDark, torX, torBaseY + 0.44, torZ, {
    bevel: 0.014,
    seed: 2347,
  });

  // Stage 6: Left granite ceremonial hall walls with iconic trapezoidal doorway
  const lhX = -1.24;
  const lhY = 1.22;
  const lhZ = -0.34;
  addTrapezoidalDoorWall(stageGroups[6], {
    x: lhX,
    y: lhY,
    z: lhZ + 0.42,
    width: 1.18,
    height: 0.78,
    depth: 0.14,
    doorBotW: 0.36,
    doorTopW: 0.24,
    doorH: 0.56,
    stoneColor: graniteLight,
    lintelColor: graniteDark,
    seed: 2350,
  });
  addBeveledBlock(stageGroups[6], 1.16, 0.78, 0.14, graniteMid, lhX, lhY + 0.39, lhZ - 0.42, {
    bevel: 0.012,
    seed: 2351,
  });
  for (const sx of [-0.52, 0.52]) {
    addBeveledBlock(stageGroups[6], 0.14, 0.78, 0.86, graniteMid, lhX + sx, lhY + 0.39, lhZ, {
      bevel: 0.012,
      seed: 2352,
    });
  }
  // Dark interior floor recess
  addBeveledBlock(stageGroups[6], 0.94, 0.06, 0.72, graniteDark, lhX, lhY + 0.03, lhZ, {
    bevel: 0.008,
    seed: 2353,
  });

  // Stage 7: Right granite sanctuary hall walls with trapezoidal doorway & rear niche
  const rhX = 1.24;
  const rhY = 1.22;
  const rhZ = -0.34;
  addTrapezoidalDoorWall(stageGroups[7], {
    x: rhX,
    y: rhY,
    z: rhZ + 0.42,
    width: 1.16,
    height: 0.76,
    depth: 0.14,
    doorBotW: 0.35,
    doorTopW: 0.23,
    doorH: 0.54,
    stoneColor: graniteLight,
    lintelColor: graniteDark,
    seed: 2356,
  });
  addBeveledBlock(stageGroups[7], 1.14, 0.76, 0.14, graniteMid, rhX, rhY + 0.38, rhZ - 0.42, {
    bevel: 0.012,
    seed: 2357,
  });
  for (const sx of [-0.51, 0.51]) {
    addBeveledBlock(stageGroups[7], 0.14, 0.76, 0.86, graniteMid, rhX + sx, rhY + 0.38, rhZ, {
      bevel: 0.012,
      seed: 2358,
    });
  }
  addBeveledBlock(stageGroups[7], 0.92, 0.06, 0.72, graniteDark, rhX, rhY + 0.03, rhZ, {
    bevel: 0.008,
    seed: 2359,
  });

  // =========================================================================
  // STAGES 8..11 — STONE GABLES, SACRED PLAZA, SUMMIT MOUND & INTIHUATANA
  // =========================================================================

  // Stage 8: High triangular Inca granite gable end walls with stone tie-pegs (clavos)
  for (const [hx, hy, hz, hw, hd] of [
    [lhX, lhY + 0.76, lhZ, 1.18, 0.86],
    [rhX, rhY + 0.74, rhZ, 1.16, 0.86],
  ] as const) {
    for (const sx of [-hw * 0.44, hw * 0.44]) {
      const tri = new THREE.Shape();
      tri.moveTo(-hd * 0.5, 0);
      tri.lineTo(hd * 0.5, 0);
      tri.lineTo(0, 0.62);
      tri.closePath();
      const gGeo = new THREE.ExtrudeGeometry(tri, { depth: 0.13, bevelEnabled: false });
      gGeo.translate(0, 0, -0.065);
      gGeo.rotateY(Math.PI / 2);
      addShaded(stageGroups[8], gGeo, graniteLight, {
        x: hx + sx,
        y: hy,
        z: hz,
        jitter: 0.038,
        seed: 2362,
      });
      // Projecting stone roof-tie pegs (clavos)
      addBeveledBlock(stageGroups[8], 0.18, 0.05, 0.06, graniteDark, hx + sx, hy + 0.34, hz, {
        bevel: 0.006,
        seed: 2364,
      });
    }
  }

  // Stage 9: Sacred Plaza dry-stone enclosure walls & monolithic stone ceremonial bench
  addBeveledBlock(stageGroups[9], 0.96, 0.24, 0.14, graniteMid, 0, 1.32, -0.82, {
    bevel: 0.012,
    seed: 2368,
  });
  addBeveledBlock(stageGroups[9], 0.52, 0.22, 0.28, graniteLight, 0, 1.31, -0.44, {
    bevel: 0.014,
    seed: 2369,
  });
  for (const sx of [-0.52, 0.52]) {
    addBeveledBlock(stageGroups[9], 0.12, 0.26, 0.58, graniteMid, sx, 1.33, -0.62, {
      bevel: 0.01,
      seed: 2370,
    });
  }

  // Stage 10: Carved stepped pyramidal summit platform for the Intihuatana
  const intX = -0.22;
  const intZ = -1.36;
  addBeveledBlock(stageGroups[10], 1.56, 0.38, 1.18, graniteMid, intX, 1.38, intZ, {
    bevel: 0.02,
    seed: 2374,
  });
  addBeveledBlock(stageGroups[10], 1.22, 0.34, 0.92, graniteLight, intX, 1.72, intZ, {
    bevel: 0.018,
    seed: 2375,
  });
  addBeveledBlock(stageGroups[10], 0.88, 0.24, 0.68, graniteMid, intX, 1.98, intZ, {
    bevel: 0.015,
    seed: 2376,
  });
  addCarvedStairs(stageGroups[10], {
    steps: 5,
    width: 0.34,
    totalHeight: 0.82,
    totalDepth: 0.64,
    color: graniteLight,
    cheekColor: graniteDark,
    x: intX + 0.56,
    y: 1.22,
    z: intZ + 0.52,
    rotY: 0.45,
    seed: 2378,
  });

  // Stage 11: Iconic carved summit Intihuatana sundial stone ("Hitching Post of the Sun")
  const intTopY = 2.1;
  // Sculpted polygonal monolithic altar base rock with carved cardinal shelves
  addBeveledBlock(stageGroups[11], 0.54, 0.22, 0.44, graniteLight, intX, intTopY + 0.11, intZ, {
    bevel: 0.024,
    seed: 2380,
  });
  addBeveledBlock(
    stageGroups[11],
    0.38,
    0.14,
    0.32,
    graniteDark,
    intX + 0.06,
    intTopY + 0.26,
    intZ - 0.04,
    {
      bevel: 0.018,
      seed: 2381,
    },
  );
  // Precision-carved vertical faceted gnomon pillar aligned to the Andean solstices
  const gnomonGeo = loftProfile(
    [
      { y: 0, rx: 0.14, rz: 0.12 },
      { y: 0.28, rx: 0.11, rz: 0.095 },
      { y: 0.56, rx: 0.085, rz: 0.075 },
    ],
    4,
    { angleOffset: Math.PI / 4 },
  );
  addShaded(stageGroups[11], gnomonGeo, graniteLight, {
    x: intX,
    y: intTopY + 0.3,
    z: intZ,
    rz: 0.08,
    jitter: 0.032,
    seed: 2382,
  });

  // =========================================================================
  // STAGES 12..15 — TIMBER RAFTERS, GOLDEN ICHU-THATCH ROOFS & SUN CROWN
  // =========================================================================

  // Stage 12: Exposed dark timber pole rafters & tie-beams on both granite halls
  for (const [hx, hy, hz] of [
    [lhX, lhY + 0.78, lhZ],
    [rhX, rhY + 0.76, rhZ],
  ] as const) {
    addBeveledBlock(stageGroups[12], 1.24, 0.06, 0.06, timberDark, hx, hy + 0.62, hz, {
      bevel: 0.008,
      seed: 2386,
    });
    for (const rx of [-0.42, 0, 0.42]) {
      addBeveledBlock(stageGroups[12], 0.05, 0.06, 0.98, timberDark, hx + rx, hy + 0.03, hz, {
        bevel: 0.006,
        seed: 2387,
      });
    }
  }

  // Stage 13: Steeply pitched golden ichu-grass thatched gable roof on left hall
  addGabledRoof(stageGroups[13], {
    x: lhX,
    y: lhY + 0.76,
    z: lhZ,
    rotY: Math.PI / 2,
    width: 0.94,
    depth: 1.24,
    height: 0.68,
    roofColor: ichuGold,
    bargeColor: ichuTrim,
    seed: 2390,
  });

  // Stage 14: Steeply pitched golden ichu-grass thatched gable roof on right sanctuary hall
  addGabledRoof(stageGroups[14], {
    x: rhX,
    y: rhY + 0.74,
    z: rhZ,
    rotY: Math.PI / 2,
    width: 0.94,
    depth: 1.22,
    height: 0.66,
    roofColor: ichuGold,
    bargeColor: ichuTrim,
    seed: 2394,
  });

  // Stage 15: Ceremonial golden Inti sun-disc emblem & carved granite coping on Torreón
  for (let i = 0; i < 7; i++) {
    const a = hStart + 0.08 + (i / 6) * (hEnd - hStart - 0.16);
    addBeveledBlock(
      stageGroups[15],
      0.16,
      0.06,
      0.2,
      graniteDark,
      torX + Math.cos(a) * 0.6,
      torBaseY + 1.12,
      torZ + Math.sin(a) * 0.6,
      { bevel: 0.008, ry: -a, seed: 2398 + i },
    );
  }
  // Golden Inti sun-disc crest perched at the Torreón's sacred front rim
  const sunDiscGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.045, 10);
  sunDiscGeo.rotateX(Math.PI / 2);
  addShaded(stageGroups[15], sunDiscGeo, sunGold, {
    x: torX,
    y: torBaseY + 1.32,
    z: torZ + 0.62,
    roughness: 0.34,
    metalness: 0.58,
    seed: 2406,
  });
  addShaded(stageGroups[15], new THREE.OctahedronGeometry(0.08, 0), sunGold, {
    x: intX,
    y: intTopY + 0.92,
    z: intZ,
    roughness: 0.34,
    metalness: 0.58,
    seed: 2407,
  });

  // =========================================================================
  // EMBELLISHMENTS 0..3 — CROPS/CRAGS, MORNING SUNBEAMS, MIST RIBBONS, CONDORS
  // =========================================================================

  // [0] Landscape: Terraced emerald crops, highland orchids, stone aqueduct & dramatic peak crags
  // Neat curved crop furrows along Andenes 1 & 2
  for (const [rCrop, yCrop, count] of [
    [2.64, 0.51, 9],
    [2.08, 0.85, 7],
  ] as const) {
    for (let i = 0; i < count; i++) {
      const a = 0.16 * Math.PI + (i / (count - 1)) * 0.68 * Math.PI;
      const cx = -0.05 + Math.cos(a) * rCrop;
      const cz = -0.58 + Math.sin(a) * rCrop;
      const tuft = displaceWatertight(new THREE.DodecahedronGeometry(0.11, 0), {
        ampX: 0.025,
        ampY: 0.02,
        ampZ: 0.025,
        seed: 2410 + i,
      });
      const cm = addShaded(embellishmentGroups[0], tuft, i % 3 === 0 ? turfBright : cropEmerald, {
        x: cx,
        y: yCrop,
        z: cz,
        seed: 2415 + i,
      });
      cm.scale.set(1.25, 0.58, 0.9);
      if (i % 3 === 1) {
        addShaded(embellishmentGroups[0], new THREE.OctahedronGeometry(0.042, 0), orchidPink, {
          x: cx + 0.05,
          y: yCrop + 0.07,
          z: cz,
          seed: 2425 + i,
        });
      }
    }
  }

  // Carved granite stone aqueduct channel cascading down the right terrace flank
  for (let step = 0; step < 3; step++) {
    const aqY = 1.24 - step * 0.34;
    const aqZ = -0.02 + step * 0.58;
    addBeveledBlock(embellishmentGroups[0], 0.24, 0.1, 0.52, graniteDark, 1.88, aqY, aqZ, {
      bevel: 0.01,
      seed: 2430 + step,
    });
    addMesh(
      embellishmentGroups[0],
      new THREE.BoxGeometry(0.11, 0.03, 0.5),
      matte(0x4cb0c8, 0.2, 0.18),
      1.88,
      aqY + 0.055,
      aqZ,
      false,
      false,
    );
  }

  // Iconic jagged Huayna Picchu rocky mountain peak crag rising behind the citadel
  const peakSpecs = [
    { x: -1.78, y: 1.58, z: -1.82, r: 0.72, h: 1.88 },
    { x: 1.62, y: 1.38, z: -1.76, r: 0.58, h: 1.48 },
    { x: -1.16, y: 1.34, z: -2.08, r: 0.48, h: 1.28 },
  ];
  peakSpecs.forEach((pk, idx) => {
    const cragGeo = new THREE.ConeGeometry(pk.r, pk.h, 6, 2);
    displaceWatertight(cragGeo, {
      radialAmp: pk.r * 0.2,
      ampY: 0.06,
      seed: 2440 + idx,
      mask: (_vx, vy) => (vy > pk.h * 0.35 ? 0.15 : 1),
    });
    addShaded(embellishmentGroups[0], cragGeo, idx % 2 === 0 ? graniteDark : 0x526e58, {
      x: pk.x,
      y: pk.y,
      z: pk.z,
      jitter: 0.055,
      aoBottom: 0.18,
      seed: 2445 + idx,
    });
  });

  // [1] Atmospheric Light & Beams: Crisp golden Andean morning sunbeams + warm Torreón sanctuary torch
  const sunbeamA = createVolumetricBeam({
    topRadius: 0.34,
    bottomRadius: 1.26,
    height: 3.4,
    radialSegs: 10,
    color: 0xffe296,
    opacity: 0.17,
  });
  const sbMeshA = addMesh(
    embellishmentGroups[1],
    sunbeamA.geometry,
    sunbeamA.material,
    intX + 0.28,
    2.65,
    intZ + 0.42,
    false,
    false,
  );
  sbMeshA.rotation.set(0.28, 0, -0.34);

  const sunbeamB = createVolumetricBeam({
    topRadius: 0.28,
    bottomRadius: 1.05,
    height: 3.1,
    radialSegs: 10,
    color: 0xffd782,
    opacity: 0.14,
  });
  const sbMeshB = addMesh(
    embellishmentGroups[1],
    sunbeamB.geometry,
    sunbeamB.material,
    torX + 0.35,
    2.05,
    torZ + 0.35,
    false,
    false,
  );
  sbMeshB.rotation.set(0.26, 0, -0.32);

  // Warm glowing sanctuary brazier/torch inside the curved Torreón Sun Temple
  addShaded(embellishmentGroups[1], new THREE.CylinderGeometry(0.11, 0.07, 0.16, 6), graniteDark, {
    x: torX,
    y: torBaseY + 0.62,
    z: torZ,
    seed: 2452,
  });
  const torchFlame = addMesh(
    embellishmentGroups[1],
    new THREE.OctahedronGeometry(0.11, 0),
    emissiveGlow(0xffbf48, 1.5),
    torX,
    torBaseY + 0.78,
    torZ,
    false,
    false,
  );
  torchFlame.scale.set(0.8, 1.45, 0.8);

  // [2] Living Motion: Drifting misty Andean cloud ribbons weaving gently across the terraces
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0xf4f9fc,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const mistRibbons: THREE.Group[] = [];
  for (let m = 0; m < 4; m++) {
    const mg = new THREE.Group();
    const baseY = 0.72 + m * 0.44;
    const baseZ = 1.65 - m * 0.76;
    const baseX = (m % 2 === 0 ? -1 : 1) * (1.25 + m * 0.18);
    for (let k = 0; k < 3; k++) {
      const puff = addMesh(
        mg,
        new THREE.IcosahedronGeometry(0.28 - k * 0.04, 0),
        mistMat,
        (k - 1) * 0.34,
        k * 0.03,
        0,
        false,
        false,
      );
      puff.scale.set(1.55, 0.38, 0.82);
    }
    mg.position.set(baseX, baseY, baseZ);
    mg.userData = { baseX, baseY, phase: m * 1.45 };
    embellishmentGroups[2].add(mg);
    mistRibbons.push(mg);
  }

  // [3] Radiant Crown: Soaring Andean condors, radiant mountain sun-motes & sunlit ridge clouds
  const condorsOrbit = addCirclingBirds(embellishmentGroups[3], {
    x: 0,
    y: 4.12,
    z: -0.35,
    count: 5,
    orbitRadius: 2.55,
    color: 0x2d323b,
    wingSpan: 0.42,
    seed: 2460,
  });
  const mountainClouds = [
    addSculptedCloud(embellishmentGroups[3], -2.45, 3.88, -1.65, 0.8, 0xf7fbfe, 2465),
    addSculptedCloud(embellishmentGroups[3], 2.48, 3.56, -1.42, 0.7, 0xfbf4e8, 2468),
  ];
  const sunMotes = addGoldenMotes(embellishmentGroups[3], 15, 0xffe082, 3.2, 1.1, 4.7);

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      // Flickering Torreón sanctuary flame
      torchFlame.scale.y = 1.35 + Math.sin(elapsed * 6.4) * 0.2;
      torchFlame.rotation.y = elapsed * 1.8;

      // Drifting misty cloud ribbons weaving through the high terraces
      mistRibbons.forEach((mg) => {
        const d = mg.userData as { baseX: number; baseY: number; phase: number };
        mg.position.x = d.baseX + Math.sin(elapsed * 0.42 + d.phase) * 0.65;
        mg.position.y = d.baseY + Math.cos(elapsed * 0.65 + d.phase) * 0.08;
      });

      // Majestically soaring Andean condors (wide slow glides)
      condorsOrbit.rotation.y = elapsed * 0.28;
      condorsOrbit.children.forEach((bird) => {
        const d = bird.userData as {
          leftWing: THREE.Group;
          rightWing: THREE.Group;
          phase: number;
          baseY: number;
        };
        const flap = Math.sin(elapsed * 2.2 + d.phase) * 0.16;
        d.leftWing.rotation.z = -0.14 - flap;
        d.rightWing.rotation.z = 0.14 + flap;
        bird.position.y = d.baseY + Math.sin(elapsed * 0.95 + d.phase) * 0.14;
      });

      mountainClouds.forEach((c, i) => {
        c.position.y += Math.sin(elapsed * 0.55 + i * 1.9) * 0.0007;
      });
      sunMotes.forEach((m) => {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(elapsed * d.speed + d.phase) * 0.18;
      });

      // Strict hearthLight invariant
      const isLit = structuralStage >= 8 || embellishmentTier >= 2;
      if (!isLit) {
        hearthLight.intensity = 0;
      } else {
        const stageProgress = Math.min(1, Math.max(0, (structuralStage - 7) / 9));
        const embBoost = embellishmentTier >= 2 ? 0.34 + (embellishmentTier - 2) * 0.14 : 0;
        const base = Math.max(0.45, 0.55 + stageProgress * 0.55 + embBoost);
        hearthLight.intensity = Math.min(1.8, Math.max(0.1, base + Math.sin(elapsed * 2.4) * 0.08));
      }
    },
  };
}
