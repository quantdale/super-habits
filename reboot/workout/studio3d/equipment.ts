import * as THREE from 'three';
import {
  createBeveledBox,
  emissiveGlow,
  loftProfile,
  matte,
  matteVertex,
  shadeGeometry,
} from '@/reboot/studio3d/sculptKit';

export type EquipmentSet = {
  root: THREE.Group;
  hideAll: () => void;
  flatBench: THREE.Group;
  inclineBench: THREE.Group;
  barbell: THREE.Group;
  dumbbellL: THREE.Group;
  dumbbellR: THREE.Group;
  kettlebell: THREE.Group;
  pullupRig: THREE.Group;
  dipBars: THREE.Group;
  cableTower: THREE.Group;
  cableStack: THREE.Mesh;
  cableStrands: THREE.Mesh[];
  cableHandle: THREE.Group;
  floorMat: THREE.Mesh;
  calfBlock: THREE.Mesh;
  legPress: THREE.Group;
  legPressSled: THREE.Group;
  treadmill: THREE.Group;
  treadmillStripes: THREE.Mesh[];
  bike: THREE.Group;
  bikeWheel: THREE.Mesh;
  rower: THREE.Group;
  rowerSeat: THREE.Mesh;
  rowerChain: THREE.Line;
  jumpRopeLine: THREE.Line;
};

function setLinePts(line: THREE.Line, pts: THREE.Vector3[]) {
  const arr = new Float32Array(pts.length * 3);
  for (let i = 0; i < pts.length; i++) {
    arr[i * 3] = pts[i].x;
    arr[i * 3 + 1] = pts[i].y;
    arr[i * 3 + 2] = pts[i].z;
  }
  line.geometry.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  line.geometry.attributes.position.needsUpdate = true;
}

function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

/**
 * Builds an Olympic recessed bumper plate using LatheGeometry (chamfered rubber tire,
 * recessed inner dish, metallic inner hub collar). Axis runs along local X.
 */
function buildBumperPlate(
  outerR: number,
  thickness: number,
  bodyMat: THREE.Material,
  hubMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const ht = thickness / 2;
  const bevel = Math.min(0.012, ht * 0.45);
  const rimW = outerR * 0.19;
  const dishDepth = ht * 0.52;

  const pts = [
    new THREE.Vector2(0.032, -ht * 0.65),
    new THREE.Vector2(outerR - rimW, -dishDepth),
    new THREE.Vector2(outerR - rimW * 0.4, -ht),
    new THREE.Vector2(outerR - bevel, -ht),
    new THREE.Vector2(outerR, -ht + bevel),
    new THREE.Vector2(outerR, ht - bevel),
    new THREE.Vector2(outerR - bevel, ht),
    new THREE.Vector2(outerR - rimW * 0.4, ht),
    new THREE.Vector2(outerR - rimW, dishDepth),
    new THREE.Vector2(0.032, ht * 0.65),
  ];

  const plateGeo = new THREE.LatheGeometry(pts, 12);
  plateGeo.rotateZ(Math.PI / 2);
  addPart(g, plateGeo, bodyMat);

  // Inner brushed steel hub sleeve
  const hubGeo = new THREE.CylinderGeometry(0.044, 0.044, thickness * 0.82, 8);
  hubGeo.rotateZ(Math.PI / 2);
  addPart(g, hubGeo, hubMat, 0, 0, 0, 0, 0, 0, false, true);

  return g;
}

/**
 * Builds a grooved pulley wheel housed in a U-clevis steel bracket.
 */
function buildPulleyWheel(
  radius: number,
  steelMat: THREE.Material,
  wheelMat: THREE.Material,
  chromeMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const wheelGeo = new THREE.CylinderGeometry(radius, radius, 0.022, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  addPart(g, wheelGeo, wheelMat);

  const hubGeo = new THREE.CylinderGeometry(radius * 0.34, radius * 0.34, 0.032, 6);
  hubGeo.rotateZ(Math.PI / 2);
  addPart(g, hubGeo, chromeMat, 0, 0, 0, 0, 0, 0, false, false);

  for (const sx of [-0.02, 0.02]) {
    addPart(g, createBeveledBox(0.012, radius * 1.9, radius * 1.3, 0.002), steelMat, sx, 0, 0);
  }
  return g;
}

/**
 * Builds a beveled upholstered gym pad with lower vinyl bolster and subtle seam rim.
 */
function buildUpholsteredPad(
  w: number,
  h: number,
  d: number,
  padMat: THREE.Material,
  bolsterMat: THREE.Material,
  stitchMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  // Main beveled upper leatherette cushion
  addPart(g, createBeveledBox(w, h * 0.72, d, Math.min(w, h, d) * 0.24), padMat, 0, h * 0.14, 0);
  // Subtle recessed lower backing board / bolster
  addPart(g, createBeveledBox(w * 0.94, h * 0.34, d * 0.96, 0.006), bolsterMat, 0, -h * 0.3, 0);
  // Crisp athletic side piping trim
  addPart(
    g,
    createBeveledBox(w * 1.008, h * 0.1, d * 0.97, 0.002),
    stitchMat,
    0,
    -h * 0.12,
    0,
    0,
    0,
    0,
    false,
    true,
  );
  return g;
}

/**
 * Builds the elevated architectural Super Habits low-poly studio podium + all 15 sculpted gym props.
 */
export function buildStudioEquipment(isDarkTheme: boolean): EquipmentSet {
  const root = new THREE.Group();

  const steelMat = matte('#31394F', 0.52, 0.42);
  const steelDarkMat = matte('#22283A', 0.62, 0.35);
  const rubberMat = matte('#1B2030', 0.9, 0.04);
  const chromeMat = matte('#CFD6E2', 0.32, 0.68);
  const knurlMat = matte('#7B8498', 0.68, 0.45);
  const padMat = matte('#23293D', 0.82, 0.06);
  const padBolsterMat = matte('#181D2D', 0.88, 0.04);
  const stitchMat = matte('#DF563B', 0.74, 0.08);
  const plateCoralMat = matte('#DF563B', 0.68, 0.1);
  const plateDarkMat = matte('#293044', 0.72, 0.16);
  const brassMat = matte('#D4A359', 0.46, 0.48);
  const screenGlowMat = emissiveGlow('#6CE0C8', 0.72, 0.3);
  const matFloorMat = matte(isDarkTheme ? '#2C4E42' : '#458468', 0.9, 0.02);
  const matTrimMat = matte(isDarkTheme ? '#3D6B5B' : '#5EA685', 0.86, 0.03);
  const woodMat = matte('#C29263', 0.82, 0.04);
  const vStageMat = matteVertex(0.88, 0.03);

  // =========================================================================
  // 0. ARCHITECTURAL STUDIO PODIUM (Multi-Tiered Stone Plinth + Training Inlay)
  // =========================================================================
  const podiumMainHex = isDarkTheme ? '#222840' : '#EAE1D1';
  const podiumSkirtHex = isDarkTheme ? '#171C30' : '#D5C8B3';
  const inlayHex = isDarkTheme ? '#1A2034' : '#DDD2BE';

  // Lower architectural chamfered skirt
  const skirtGeo = shadeGeometry(new THREE.CylinderGeometry(1.88, 1.98, 0.14, 16), podiumSkirtHex, {
    jitter: 0.018,
    aoBottom: 0.12,
    seed: 301,
  });
  addPart(root, skirtGeo, vStageMat, 0, -0.15, 0, 0, Math.PI / 16, 0, false, true);

  // Main sunlit stone studio deck
  const deckGeo = shadeGeometry(new THREE.CylinderGeometry(1.76, 1.85, 0.1, 16), podiumMainHex, {
    jitter: 0.014,
    aoBottom: 0.07,
    topLift: 0.03,
    seed: 302,
  });
  addPart(root, deckGeo, vStageMat, 0, -0.05, 0, 0, Math.PI / 16, 0, false, true);

  // Subtle recessed central training disc
  const inlayGeo = shadeGeometry(new THREE.CylinderGeometry(1.18, 1.2, 0.012, 16), inlayHex, {
    jitter: 0.012,
    aoBottom: 0.03,
    seed: 303,
  });
  addPart(root, inlayGeo, vStageMat, 0, -0.002, 0, 0, Math.PI / 16, 0, false, true);

  // Sculpted brass/ochre perimeter calibration ring
  const ringMat = isDarkTheme ? matte('#3A456A', 0.72, 0.22) : brassMat;
  const ringGeo = new THREE.RingGeometry(1.19, 1.235, 32);
  addPart(root, ringGeo, ringMat, 0, 0.005, 0, -Math.PI / 2, 0, 0, false, true);

  // Four subtle architectural cardinal floor tick marks (help spatial reading during 360° orbit)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    addPart(
      root,
      new THREE.BoxGeometry(0.032, 0.006, 0.11),
      ringMat,
      Math.sin(a) * 1.34,
      0.004,
      Math.cos(a) * 1.34,
      0,
      a,
      0,
      false,
      true,
    );
  }

  // Outer subtle architectural rim step
  const outerRingGeo = new THREE.RingGeometry(1.68, 1.72, 32);
  addPart(
    root,
    outerRingGeo,
    isDarkTheme ? steelDarkMat : matte('#D6C9B4', 0.88, 0.04),
    0,
    0.003,
    0,
    -Math.PI / 2,
    0,
    0,
    false,
    true,
  );

  // =========================================================================
  // 1. FLAT BENCH (top surface at y = 0.44, oriented along Z -0.62..+0.58)
  // =========================================================================
  const flatBench = new THREE.Group();
  const fbPad = buildUpholsteredPad(0.32, 0.082, 1.22, padMat, padBolsterMat, stitchMat);
  fbPad.position.set(0, 0.399, -0.02);
  flatBench.add(fbPad);

  // Welded structural box-tube spine
  addPart(flatBench, createBeveledBox(0.085, 0.068, 1.06, 0.01), steelMat, 0, 0.328, -0.02);

  // Front & rear pedestals with triangular gusset plates & rubber stabilizer feet
  for (const lz of [-0.46, 0.42]) {
    addPart(flatBench, createBeveledBox(0.072, 0.31, 0.072, 0.008), steelMat, 0, 0.175, lz);
    // Triangular gusset brace
    addPart(
      flatBench,
      createBeveledBox(0.045, 0.14, 0.045, 0.006),
      steelDarkMat,
      0,
      0.26,
      lz + (lz < 0 ? 0.07 : -0.07),
      lz < 0 ? 0.65 : -0.65,
      0,
      0,
    );
    // Stabilizer crossbar + rubber end-caps
    addPart(flatBench, createBeveledBox(0.42, 0.046, 0.076, 0.008), steelMat, 0, 0.026, lz);
    for (const fx of [-0.21, 0.21]) {
      addPart(flatBench, createBeveledBox(0.055, 0.054, 0.09, 0.008), rubberMat, fx, 0.027, lz);
    }
  }
  // Chrome handle at front foot
  const fbHandle = new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8);
  fbHandle.rotateZ(Math.PI / 2);
  addPart(flatBench, fbHandle, chromeMat, 0, 0.065, 0.51);
  root.add(flatBench);

  // =========================================================================
  // 2. INCLINE BENCH (32° backrest pad + notched adjustment ladder & wheels)
  // =========================================================================
  const inclineBench = new THREE.Group();
  const ibSeat = buildUpholsteredPad(0.32, 0.076, 0.36, padMat, padBolsterMat, stitchMat);
  ibSeat.position.set(0, 0.4, 0.24);
  ibSeat.rotation.x = -0.18;
  inclineBench.add(ibSeat);

  const ibBack = buildUpholsteredPad(0.32, 0.078, 0.84, padMat, padBolsterMat, stitchMat);
  ibBack.position.set(0, 0.68, -0.22);
  ibBack.rotation.x = 0.62;
  inclineBench.add(ibBack);

  // Heavy H-frame rail base + rubber feet + rear transport wheels
  addPart(inclineBench, createBeveledBox(0.11, 0.055, 1.06, 0.008), steelMat, 0, 0.032, 0.0);
  for (const lz of [-0.48, 0.48]) {
    addPart(inclineBench, createBeveledBox(0.46, 0.05, 0.075, 0.008), steelMat, 0, 0.028, lz);
    for (const fx of [-0.22, 0.22]) {
      addPart(inclineBench, createBeveledBox(0.055, 0.058, 0.088, 0.008), rubberMat, fx, 0.029, lz);
    }
  }
  // Twin rear transport wheels
  for (const wx of [-0.14, 0.14]) {
    const wheel = new THREE.CylinderGeometry(0.042, 0.042, 0.022, 8);
    wheel.rotateZ(Math.PI / 2);
    addPart(inclineBench, wheel, rubberMat, wx, 0.042, -0.53);
  }
  // Front seat post + angled backrest ladder support strut
  addPart(inclineBench, createBeveledBox(0.072, 0.36, 0.072, 0.008), steelMat, 0, 0.2, 0.24);
  addPart(
    inclineBench,
    createBeveledBox(0.068, 0.56, 0.068, 0.008),
    steelMat,
    0,
    0.34,
    -0.28,
    -0.12,
    0,
    0,
  );
  // Chrome notched adjustment spine & lock pin
  addPart(
    inclineBench,
    createBeveledBox(0.035, 0.04, 0.44, 0.004),
    chromeMat,
    0,
    0.11,
    -0.14,
    0,
    0,
    0,
  );
  const ibStrut = new THREE.CylinderGeometry(0.015, 0.015, 0.48, 8);
  addPart(inclineBench, ibStrut, chromeMat, 0, 0.36, -0.1, 0.55, 0, 0);
  root.add(inclineBench);

  // =========================================================================
  // 3. OLYMPIC BARBELL (shaft along local X, width 1.86, sculpted bumper plates)
  // =========================================================================
  const barbell = new THREE.Group();
  const shaft = new THREE.CylinderGeometry(0.017, 0.017, 1.24, 10);
  shaft.rotateZ(Math.PI / 2);
  addPart(barbell, shaft, chromeMat);

  // Knurling grip rings & center knurl sleeve
  for (const kx of [-0.34, 0, 0.34]) {
    const kLen = kx === 0 ? 0.14 : 0.26;
    const knurl = new THREE.CylinderGeometry(0.0182, 0.0182, kLen, 10);
    knurl.rotateZ(Math.PI / 2);
    addPart(barbell, knurl, knurlMat, kx, 0, 0, 0, 0, 0, false, true);
  }

  for (const side of [-1, 1]) {
    // Rotating Olympic bar sleeve + inner flange shoulder
    const sleeve = new THREE.CylinderGeometry(0.026, 0.026, 0.34, 10);
    sleeve.rotateZ(Math.PI / 2);
    addPart(barbell, sleeve, chromeMat, side * 0.77, 0, 0);

    const flange = new THREE.CylinderGeometry(0.04, 0.04, 0.026, 10);
    flange.rotateZ(Math.PI / 2);
    addPart(barbell, flange, knurlMat, side * 0.615, 0, 0);

    // 20kg Terracotta-Coral Recessed Olympic Bumper Plate
    const bigPlate = buildBumperPlate(0.205, 0.054, plateCoralMat, chromeMat);
    bigPlate.position.x = side * 0.675;
    barbell.add(bigPlate);

    // 10kg Charcoal Recessed Bumper Plate
    const medPlate = buildBumperPlate(0.158, 0.042, plateDarkMat, chromeMat);
    medPlate.position.x = side * 0.742;
    barbell.add(medPlate);

    // Sculpted Lock-Jaw Collar on outside of plates
    const collar = new THREE.CylinderGeometry(0.039, 0.039, 0.036, 8);
    collar.rotateZ(Math.PI / 2);
    addPart(barbell, collar, stitchMat, side * 0.79, 0, 0);
  }
  root.add(barbell);

  // =========================================================================
  // 4. CHAMFERED HEX DUMBBELLS (L & R)
  // =========================================================================
  const makeDumbbell = () => {
    const g = new THREE.Group();
    // Ergonomic contoured knurled grip handle (subtle palm swell in center)
    const gripGeo = loftProfile(
      [
        { y: -0.092, rx: 0.015, rz: 0.015 },
        { y: -0.04, rx: 0.019, rz: 0.019 },
        { y: 0, rx: 0.021, rz: 0.021 },
        { y: 0.04, rx: 0.019, rz: 0.019 },
        { y: 0.092, rx: 0.015, rz: 0.015 },
      ],
      8,
    );
    gripGeo.rotateZ(Math.PI / 2);
    addPart(g, gripGeo, chromeMat);

    // Chamfered 6-sided rubber hex heads with coral weight-cap inlays
    for (const s of [-1, 1]) {
      const hexHead = loftProfile(
        [
          { y: -0.042, rx: 0.058, rz: 0.058 },
          { y: -0.028, rx: 0.075, rz: 0.075 },
          { y: 0.028, rx: 0.075, rz: 0.075 },
          { y: 0.042, rx: 0.058, rz: 0.058 },
        ],
        6,
      );
      hexHead.rotateZ(Math.PI / 2);
      addPart(g, hexHead, plateDarkMat, s * 0.112, 0, 0);

      const cap = new THREE.CylinderGeometry(0.036, 0.04, 0.01, 6);
      cap.rotateZ(Math.PI / 2);
      addPart(g, cap, plateCoralMat, s * 0.155, 0, 0, 0, 0, 0, false, true);
    }
    root.add(g);
    return g;
  };
  const dumbbellL = makeDumbbell();
  const dumbbellR = makeDumbbell();

  // =========================================================================
  // 5. SCULPTED CAST-IRON KETTLEBELL (Flat bottom, weight band, flared arch)
  // =========================================================================
  const kettlebell = new THREE.Group();
  const kbBodyGeo = loftProfile(
    [
      // Flat machined cast-iron base
      { y: -0.195, rx: 0.072, rz: 0.072 },
      { y: -0.175, rx: 0.105, rz: 0.105 },
      { y: -0.115, rx: 0.122, rz: 0.122 },
      { y: -0.055, rx: 0.102, rz: 0.102 },
      { y: -0.024, rx: 0.068, rz: 0.068 },
    ],
    10,
  );
  addPart(kettlebell, kbBodyGeo, plateDarkMat);

  // Coral competition weight-class collar band
  const kbBand = new THREE.CylinderGeometry(0.07, 0.082, 0.024, 10);
  addPart(kettlebell, kbBand, plateCoralMat, 0, -0.034, 0);

  // Sculpted flared horns & brushed steel top handle arch
  const kbArch = new THREE.TorusGeometry(0.066, 0.016, 7, 12, Math.PI);
  addPart(kettlebell, kbArch, chromeMat, 0, -0.016, 0);
  for (const sx of [-0.064, 0.064]) {
    addPart(
      kettlebell,
      new THREE.CylinderGeometry(0.018, 0.024, 0.042, 7),
      plateDarkMat,
      sx,
      -0.03,
      0,
      0,
      0,
      sx > 0 ? 0.24 : -0.24,
    );
  }
  root.add(kettlebell);

  // =========================================================================
  // 6. POWER-RACK PULL-UP GANTRY (top bar y = 2.22)
  // =========================================================================
  const pullupRig = new THREE.Group();
  for (const sx of [-0.66, 0.66]) {
    // Main beveled steel upright column
    addPart(pullupRig, createBeveledBox(0.082, 2.34, 0.082, 0.01), steelMat, sx, 1.17, 0);
    // Base stabilizer skid + bolted floor plates + rubber pads
    addPart(pullupRig, createBeveledBox(0.16, 0.048, 0.78, 0.008), steelDarkMat, sx, 0.026, 0);
    for (const fz of [-0.36, 0.36]) {
      addPart(pullupRig, createBeveledBox(0.18, 0.032, 0.1, 0.006), rubberMat, sx, 0.016, fz);
    }
    // Lower diagonal floor gusset braces
    for (const fz of [-0.14, 0.14]) {
      addPart(
        pullupRig,
        createBeveledBox(0.042, 0.26, 0.042, 0.006),
        steelDarkMat,
        sx,
        0.14,
        fz,
        fz > 0 ? -0.68 : 0.68,
        0,
        0,
      );
    }
    // Upper 45° corner gusset brace tying upright to overhead crossbeam
    addPart(
      pullupRig,
      createBeveledBox(0.046, 0.34, 0.046, 0.006),
      stitchMat,
      sx + (sx < 0 ? 0.13 : -0.13),
      2.06,
      0,
      0,
      0,
      sx < 0 ? -0.78 : 0.78,
    );
    // Upright cap finial
    addPart(pullupRig, createBeveledBox(0.092, 0.036, 0.092, 0.006), rubberMat, sx, 2.35, 0);
  }
  // Overhead structural crossbeam just behind pull-up bar
  addPart(pullupRig, createBeveledBox(1.36, 0.068, 0.068, 0.008), steelDarkMat, 0, 2.28, -0.055);
  // Main chrome pull-up bar + dark rubberized knurled grip sleeves
  const topBar = new THREE.CylinderGeometry(0.021, 0.021, 1.38, 10);
  topBar.rotateZ(Math.PI / 2);
  addPart(pullupRig, topBar, chromeMat, 0, 2.22, 0);
  for (const gx of [-0.34, 0.34]) {
    const grip = new THREE.CylinderGeometry(0.025, 0.025, 0.24, 10);
    grip.rotateZ(Math.PI / 2);
    addPart(pullupRig, grip, rubberMat, gx, 2.22, 0);
  }
  // Twin neutral-grip forward horn handles
  for (const hx of [-0.22, 0.22]) {
    const horn = new THREE.CylinderGeometry(0.017, 0.017, 0.16, 8);
    horn.rotateX(Math.PI / 2);
    addPart(pullupRig, horn, chromeMat, hx, 2.22, 0.08);
  }
  root.add(pullupRig);

  // =========================================================================
  // 7. PARALLEL DIP BARS (rails at ±0.30, y = 1.14)
  // =========================================================================
  const dipBars = new THREE.Group();
  for (const sx of [-0.3, 0.3]) {
    // Chrome handle rail + contoured rubberized grip sleeve + coral end caps
    const rail = new THREE.CylinderGeometry(0.021, 0.021, 0.92, 10);
    rail.rotateX(Math.PI / 2);
    addPart(dipBars, rail, chromeMat, sx, 1.14, 0);

    const grip = new THREE.CylinderGeometry(0.026, 0.026, 0.44, 10);
    grip.rotateX(Math.PI / 2);
    addPart(dipBars, grip, rubberMat, sx, 1.14, 0.04);

    for (const ez of [-0.46, 0.46]) {
      const cap = new THREE.CylinderGeometry(0.023, 0.023, 0.024, 8);
      cap.rotateX(Math.PI / 2);
      addPart(dipBars, cap, stitchMat, sx, 1.14, ez);
    }

    // Slightly flared angled riser legs for athletic stability
    for (const sz of [-0.39, 0.39]) {
      addPart(
        dipBars,
        createBeveledBox(0.058, 1.12, 0.058, 0.008),
        steelMat,
        sx + (sx > 0 ? 0.025 : -0.025),
        0.57,
        sz,
        0,
        0,
        sx > 0 ? 0.045 : -0.045,
      );
      // Corner gusset at top rail joint
      addPart(
        dipBars,
        createBeveledBox(0.038, 0.14, 0.038, 0.005),
        steelDarkMat,
        sx,
        1.06,
        sz + (sz < 0 ? 0.06 : -0.06),
        sz < 0 ? 0.72 : -0.72,
        0,
        0,
      );
    }
    // Base runner bar with rubber floor feet
    addPart(
      dipBars,
      createBeveledBox(0.1, 0.044, 0.98, 0.008),
      steelDarkMat,
      sx + (sx > 0 ? 0.05 : -0.05),
      0.024,
      0,
    );
    for (const fz of [-0.45, 0.45]) {
      addPart(
        dipBars,
        createBeveledBox(0.12, 0.036, 0.09, 0.006),
        rubberMat,
        sx + (sx > 0 ? 0.05 : -0.05),
        0.018,
        fz,
      );
    }
  }
  // Structural rear cross-brace + low stabilizer tie-bar
  addPart(dipBars, createBeveledBox(0.7, 0.046, 0.068, 0.008), steelMat, 0, 0.028, -0.39);
  addPart(dipBars, createBeveledBox(0.64, 0.04, 0.044, 0.006), steelDarkMat, 0, 0.42, -0.39);
  root.add(dipBars);

  // =========================================================================
  // 8. CABLE TOWER (z = +1.08, layered weight stack, guide rods, pulley wheels)
  // =========================================================================
  const cableTower = new THREE.Group();
  for (const sx of [-0.34, 0.34]) {
    addPart(cableTower, createBeveledBox(0.064, 2.18, 0.064, 0.008), steelMat, sx, 1.09, 1.08);
  }
  // Dual inner brushed-chrome weight-stack guide rods
  for (const gx of [-0.14, 0.14]) {
    addPart(
      cableTower,
      new THREE.CylinderGeometry(0.011, 0.011, 2.08, 8),
      chromeMat,
      gx,
      1.07,
      1.08,
    );
  }
  // Top structural crown shroud + base pedestal with rubber feet
  addPart(cableTower, createBeveledBox(0.78, 0.095, 0.22, 0.012), steelDarkMat, 0, 2.17, 1.06);
  addPart(cableTower, createBeveledBox(0.8, 0.065, 0.48, 0.01), steelDarkMat, 0, 0.034, 1.08);
  addPart(cableTower, createBeveledBox(0.64, 0.04, 0.05, 0.006), steelMat, 0, 0.92, 1.13);

  // Top overhang pulley boom + grooved front & stack pulley wheels
  addPart(cableTower, createBeveledBox(0.07, 0.07, 0.42, 0.008), steelMat, 0, 2.12, 0.88);
  const topPulley = buildPulleyWheel(0.062, steelDarkMat, plateDarkMat, chromeMat);
  topPulley.position.set(0, 2.06, 0.76);
  cableTower.add(topPulley);

  const stackPulley = buildPulleyWheel(0.052, steelDarkMat, plateDarkMat, chromeMat);
  stackPulley.position.set(0, 2.06, 1.06);
  cableTower.add(stackPulley);

  // Static inner vertical stack guide cable connecting top stack pulley to weight stack
  addPart(
    cableTower,
    new THREE.CylinderGeometry(0.007, 0.007, 1.55, 6),
    chromeMat,
    0,
    1.28,
    1.08,
    0,
    0,
    0,
    false,
    false,
  );

  const midPulley = buildPulleyWheel(0.052, steelDarkMat, plateDarkMat, chromeMat);
  midPulley.position.set(0, 1.46, 0.98);
  cableTower.add(midPulley);

  const lowPulley = buildPulleyWheel(0.052, steelDarkMat, plateDarkMat, chromeMat);
  lowPulley.position.set(0, 0.72, 0.98);
  cableTower.add(lowPulley);

  // Layered Weight Stack (root is a Mesh to preserve EquipmentSet['cableStack']: THREE.Mesh!)
  const cableStack = new THREE.Mesh(createBeveledBox(0.38, 0.044, 0.14, 0.006), plateCoralMat);
  cableStack.position.set(0, 0.36, 1.08);
  cableStack.castShadow = true;
  cableStack.receiveShadow = true;
  // Add 7 stacked beveled charcoal plates + chrome selector pin as children of cableStack
  for (let i = 0; i < 7; i++) {
    const py = -0.052 * (i + 1);
    const pMat = i === 0 || i === 4 ? plateCoralMat : plateDarkMat;
    addPart(cableStack, createBeveledBox(0.38, 0.04, 0.14, 0.005), pMat, 0, py, 0);
  }
  // Bright brass selector pin knob
  const selPin = new THREE.CylinderGeometry(0.014, 0.014, 0.04, 8);
  selPin.rotateX(Math.PI / 2);
  addPart(cableStack, selPin, brassMat, 0, -0.156, -0.085, 0, 0, 0, false, false);
  cableTower.add(cableStack);

  const cableMat = matte('#E4EAF2', 0.35, 0.55);
  const cableStrands: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 6), cableMat);
    strand.visible = false;
    cableTower.add(strand);
    cableStrands.push(strand);
  }

  // Sculpted Angled Lat Pulldown / Cable Handle Bar with swivel carabiner & rubber grips
  const cableHandle = new THREE.Group();
  const chCenter = new THREE.CylinderGeometry(0.016, 0.016, 0.44, 8);
  chCenter.rotateZ(Math.PI / 2);
  addPart(cableHandle, chCenter, chromeMat);
  for (const sx of [-1, 1]) {
    const wing = new THREE.CylinderGeometry(0.018, 0.018, 0.19, 8);
    wing.rotateZ(Math.PI / 2 + sx * -0.28);
    addPart(cableHandle, wing, rubberMat, sx * 0.295, -0.025, 0);
    const endCap = new THREE.CylinderGeometry(0.022, 0.022, 0.018, 8);
    endCap.rotateZ(Math.PI / 2 + sx * -0.28);
    addPart(cableHandle, endCap, stitchMat, sx * 0.38, -0.05, 0);
  }
  // Central swivel shackle loop
  addPart(cableHandle, new THREE.TorusGeometry(0.024, 0.006, 6, 10), chromeMat, 0, 0.032, 0);
  cableTower.add(cableHandle);
  root.add(cableTower);

  // =========================================================================
  // 9. BEVELED RIBBED EXERCISE FLOOR MAT
  // =========================================================================
  const floorMat = new THREE.Mesh(createBeveledBox(0.78, 0.024, 1.88, 0.007), matFloorMat);
  floorMat.position.set(0, 0.012, 0);
  floorMat.receiveShadow = true;
  floorMat.castShadow = true;
  // Subtle geometric border bands & center alignment stripe
  for (const sz of [-0.84, 0.84]) {
    addPart(
      floorMat,
      new THREE.BoxGeometry(0.72, 0.004, 0.045),
      matTrimMat,
      0,
      0.013,
      sz,
      0,
      0,
      0,
      false,
      true,
    );
  }
  addPart(
    floorMat,
    new THREE.BoxGeometry(0.018, 0.003, 1.5),
    matTrimMat,
    0,
    0.013,
    0,
    0,
    0,
    0,
    false,
    true,
  );
  root.add(floorMat);

  // =========================================================================
  // 10. CHAMFERED HARDWOOD CALF RAISE BLOCK WITH RUBBER GRIP TOP
  // =========================================================================
  const calfBlock = new THREE.Mesh(createBeveledBox(0.56, 0.132, 0.27, 0.014), woodMat);
  calfBlock.position.set(0, 0.066, 0.06);
  calfBlock.castShadow = true;
  calfBlock.receiveShadow = true;
  // Non-slip dark ribbed rubber tread top
  addPart(
    calfBlock,
    createBeveledBox(0.52, 0.016, 0.23, 0.004),
    rubberMat,
    0,
    0.072,
    0,
    0,
    0,
    0,
    false,
    true,
  );
  // Subtle coral front edge safety strip
  addPart(
    calfBlock,
    createBeveledBox(0.5, 0.014, 0.016, 0.003),
    stitchMat,
    0,
    0.056,
    0.132,
    0,
    0,
    0,
    false,
    false,
  );
  root.add(calfBlock);

  // =========================================================================
  // 11. 45° CARRIAGE LEG PRESS MACHINE
  // =========================================================================
  const legPress = new THREE.Group();
  // Heavy tubular floor chassis with perimeter rails & rear rail-support stanchions
  addPart(legPress, createBeveledBox(0.8, 0.065, 1.66, 0.01), steelDarkMat, 0, 0.034, 0.12);
  for (const sx of [-0.3, 0.3]) {
    addPart(legPress, createBeveledBox(0.062, 1.12, 0.062, 0.008), steelMat, sx, 0.59, 0.96);
    addPart(
      legPress,
      createBeveledBox(0.055, 0.42, 0.055, 0.007),
      steelMat,
      sx,
      0.22,
      -0.46,
      -0.25,
      0,
      0,
    );
  }
  // Top structural cross-beam tying twin guide rails & stanchions cleanly together
  addPart(legPress, createBeveledBox(0.7, 0.064, 0.072, 0.008), steelDarkMat, 0, 1.17, 0.96);

  // Upholstered backrest, headrest & angled seat pad
  const lpBack = buildUpholsteredPad(0.42, 0.08, 0.78, padMat, padBolsterMat, stitchMat);
  lpBack.position.set(0, 0.42, -0.36);
  lpBack.rotation.x = 0.72;
  legPress.add(lpBack);

  const lpSeat = buildUpholsteredPad(0.42, 0.08, 0.32, padMat, padBolsterMat, stitchMat);
  lpSeat.position.set(0, 0.2, 0.04);
  legPress.add(lpSeat);

  // Side safety grab handles next to seat
  for (const sx of [-0.28, 0.28]) {
    const grip = new THREE.CylinderGeometry(0.017, 0.017, 0.24, 8);
    grip.rotateX(Math.PI / 2);
    addPart(legPress, grip, rubberMat, sx, 0.33, 0.04);
    addPart(legPress, createBeveledBox(0.035, 0.24, 0.035, 0.005), stitchMat, sx, 0.2, 0.04);
  }

  // Twin brushed-chrome 45° guide rails + end bumpers
  for (const sx of [-0.3, 0.3]) {
    const rail = new THREE.CylinderGeometry(0.023, 0.023, 1.42, 10);
    addPart(legPress, rail, chromeMat, sx, 0.72, 0.56, -0.78, 0, 0);
  }

  // Sliding Carriage Sled (footplate + diamond ribs + rail bushings + Olympic bumper plates)
  const legPressSled = new THREE.Group();
  addPart(
    legPressSled,
    createBeveledBox(0.64, 0.46, 0.065, 0.012),
    plateDarkMat,
    0,
    0,
    0,
    0.78,
    0,
    0,
  );
  // Subtle non-slip tread ribs across footplate
  for (let i = -2; i <= 2; i++) {
    addPart(
      legPressSled,
      new THREE.BoxGeometry(0.56, 0.014, 0.014),
      steelMat,
      0,
      i * 0.07 * Math.cos(0.78) - 0.02,
      -i * 0.07 * Math.sin(0.78) - 0.03,
      0.78,
      0,
      0,
      false,
      true,
    );
  }
  for (const sx of [-0.36, 0.36]) {
    // Chrome loading horn
    const horn = new THREE.CylinderGeometry(0.022, 0.022, 0.22, 8);
    horn.rotateZ(Math.PI / 2);
    addPart(legPressSled, horn, chromeMat, sx, 0.06, 0.08);
    const lpPlate = buildBumperPlate(0.165, 0.048, plateCoralMat, chromeMat);
    lpPlate.position.set(sx, 0.06, 0.08);
    legPressSled.add(lpPlate);
  }
  legPress.add(legPressSled);
  root.add(legPress);

  // =========================================================================
  // 12. SCULPTED TREADMILL (Motor hood, side foot rails, belt, glowing console)
  // =========================================================================
  const treadmill = new THREE.Group();
  // Chamfered running deck chassis
  addPart(treadmill, createBeveledBox(0.78, 0.11, 1.62, 0.016), plateDarkMat, 0, 0.056, 0.02);
  // Raised brushed-steel side foot landing rails
  for (const sx of [-0.355, 0.355]) {
    addPart(treadmill, createBeveledBox(0.07, 0.03, 1.54, 0.006), steelMat, sx, 0.118, 0.0);
  }
  // Sculpted front motor cowl hood with coral vent bar
  addPart(treadmill, createBeveledBox(0.78, 0.16, 0.3, 0.022), steelDarkMat, 0, 0.095, 0.72);
  addPart(treadmill, createBeveledBox(0.54, 0.022, 0.03, 0.004), stitchMat, 0, 0.162, 0.6);

  // Animated belt tread stripes
  const treadmillStripes: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(createBeveledBox(0.58, 0.01, 0.042, 0.002), plateCoralMat);
    s.position.set(0, 0.114, -0.55 + i * 0.38);
    treadmill.add(s);
    treadmillStripes.push(s);
  }

  // Swept angled uprights + side safety handrails
  for (const sx of [-0.35, 0.35]) {
    addPart(treadmill, createBeveledBox(0.058, 0.94, 0.072, 0.01), steelMat, sx, 0.51, 0.68, -0.14);
    // Horizontal side handrail extending back
    addPart(
      treadmill,
      createBeveledBox(0.042, 0.042, 0.38, 0.008),
      rubberMat,
      sx,
      0.86,
      0.46,
      0.16,
    );
  }
  // Ergonomic beveled console housing + glowing telemetry screen + heart-rate grip bar
  addPart(treadmill, createBeveledBox(0.76, 0.13, 0.25, 0.018), steelDarkMat, 0, 0.97, 0.62, 0.38);
  addPart(
    treadmill,
    createBeveledBox(0.42, 0.014, 0.14, 0.003),
    screenGlowMat,
    0,
    1.032,
    0.6,
    0.38,
    0,
    0,
    false,
    false,
  );
  const tmBar = new THREE.CylinderGeometry(0.016, 0.016, 0.44, 8);
  tmBar.rotateZ(Math.PI / 2);
  addPart(treadmill, tmBar, chromeMat, 0, 0.9, 0.49);
  root.add(treadmill);

  // =========================================================================
  // 13. SCULPTED SPIN BIKE (Tubular frame, spoked flywheel, brake caliper, bullhorn bars)
  // =========================================================================
  const bike = new THREE.Group();
  // Twin stabilizer floor bars + central longitudinal keel
  addPart(bike, createBeveledBox(0.12, 0.052, 1.22, 0.008), steelDarkMat, 0, 0.028, 0.04);
  for (const lz of [-0.54, 0.62]) {
    addPart(bike, createBeveledBox(0.5, 0.048, 0.068, 0.008), steelMat, 0, 0.026, lz);
    for (const fx of [-0.23, 0.23]) {
      addPart(bike, createBeveledBox(0.06, 0.054, 0.082, 0.008), rubberMat, fx, 0.027, lz);
    }
  }
  // Sculpted angular studio bike diamond frame tubes (downtube + chainstay + belt guard)
  addPart(bike, createBeveledBox(0.068, 0.54, 0.072, 0.008), steelMat, 0, 0.3, 0.22, -0.78);
  addPart(bike, createBeveledBox(0.075, 0.14, 0.44, 0.012), steelDarkMat, 0, 0.31, 0.24);
  // Bottom bracket crank housing + dual rotating-feel pedal cranks
  const bb = new THREE.CylinderGeometry(0.062, 0.062, 0.12, 10);
  bb.rotateZ(Math.PI / 2);
  addPart(bike, bb, steelMat, 0, 0.32, 0.06);

  // Spoked weighted flywheel (`bikeWheel` is a Mesh with child spokes & inner rim!)
  const wheelGeo = new THREE.CylinderGeometry(0.245, 0.245, 0.068, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const bikeWheel = new THREE.Mesh(wheelGeo, plateCoralMat);
  bikeWheel.position.set(0, 0.34, 0.44);
  bikeWheel.castShadow = true;
  // Recessed dark hub + 4 spoke bars on flywheel so spin animation is unmistakably readable!
  const hubDisc = new THREE.CylinderGeometry(0.175, 0.175, 0.074, 12);
  hubDisc.rotateZ(Math.PI / 2);
  addPart(bikeWheel, hubDisc, plateDarkMat, 0, 0, 0, 0, 0, 0, false, false);
  for (let i = 0; i < 4; i++) {
    const spoke = createBeveledBox(0.082, 0.38, 0.032, 0.004);
    addPart(bikeWheel, spoke, chromeMat, 0, 0, 0, (i * Math.PI) / 4, 0, 0, false, false);
  }
  bike.add(bikeWheel);

  // Magnetic resistance brake caliper + red tension knob over flywheel
  addPart(bike, createBeveledBox(0.1, 0.065, 0.12, 0.008), steelDarkMat, 0, 0.59, 0.42);
  addPart(bike, new THREE.CylinderGeometry(0.026, 0.022, 0.032, 8), stitchMat, 0, 0.64, 0.42);

  // Seat post (chrome slider inside steel sleeve) & sculpted ergonomic saddle
  addPart(bike, createBeveledBox(0.064, 0.46, 0.064, 0.008), steelMat, 0, 0.26, -0.24, 0.14);
  addPart(bike, createBeveledBox(0.042, 0.32, 0.042, 0.006), chromeMat, 0, 0.58, -0.28, 0.14);
  const saddleGeo = loftProfile(
    [
      { y: -0.028, rx: 0.072, rz: 0.125 },
      { y: 0.015, rx: 0.095, rz: 0.138, oz: -0.01 },
      { y: 0.034, rx: 0.064, rz: 0.112, oz: 0.01 },
    ],
    8,
  );
  addPart(bike, saddleGeo, padMat, 0, 0.755, -0.27);

  // Front stem + curved bullhorn handlebars + tiny glowing cadence monitor
  addPart(bike, createBeveledBox(0.062, 0.52, 0.062, 0.008), steelMat, 0, 0.54, 0.45, -0.18);
  addPart(bike, createBeveledBox(0.044, 0.28, 0.044, 0.006), chromeMat, 0, 0.86, 0.39, -0.18);
  const bkBars = new THREE.CylinderGeometry(0.019, 0.019, 0.48, 8);
  bkBars.rotateZ(Math.PI / 2);
  addPart(bike, bkBars, rubberMat, 0, 1.0, 0.36);
  for (const bx of [-0.23, 0.23]) {
    const horn = new THREE.CylinderGeometry(0.018, 0.018, 0.14, 8);
    horn.rotateX(Math.PI / 2 - 0.35);
    addPart(bike, horn, rubberMat, bx, 1.03, 0.42);
  }
  addPart(bike, createBeveledBox(0.14, 0.08, 0.04, 0.006), steelDarkMat, 0, 1.04, 0.39, -0.45);
  addPart(
    bike,
    createBeveledBox(0.1, 0.052, 0.01, 0.002),
    screenGlowMat,
    0,
    1.042,
    0.368,
    -0.45,
    0,
    0,
    false,
    false,
  );
  root.add(bike);

  // =========================================================================
  // 14. ROWING ERGOMETER (Aluminum monorail, slotted fan-cage flywheel, footrests)
  // =========================================================================
  const rower = new THREE.Group();
  // Brushed aluminum extruded monorail beam
  addPart(rower, createBeveledBox(0.12, 0.072, 1.66, 0.01), chromeMat, 0, 0.28, -0.04);
  addPart(rower, createBeveledBox(0.09, 0.022, 1.64, 0.004), steelDarkMat, 0, 0.32, -0.04);

  // Rear A-frame foot arch & front stabilizer leg with rubber pads
  addPart(rower, createBeveledBox(0.44, 0.048, 0.07, 0.008), steelDarkMat, 0, 0.026, -0.78);
  for (const sx of [-0.15, 0.15]) {
    addPart(
      rower,
      createBeveledBox(0.048, 0.26, 0.055, 0.006),
      steelMat,
      sx,
      0.15,
      -0.78,
      0,
      0,
      sx > 0 ? 0.38 : -0.38,
    );
  }
  addPart(rower, createBeveledBox(0.48, 0.05, 0.08, 0.008), steelDarkMat, 0, 0.026, 0.72);
  for (const sx of [-0.17, 0.17]) {
    addPart(
      rower,
      createBeveledBox(0.052, 0.38, 0.06, 0.007),
      steelMat,
      sx,
      0.21,
      0.72,
      0,
      0,
      sx > 0 ? 0.28 : -0.28,
    );
  }

  // Iconic Slotted Fan-Cage Flywheel Housing (chamfered cage + radial intake fins + monitor arm)
  const rwCage = new THREE.CylinderGeometry(0.245, 0.245, 0.135, 12);
  rwCage.rotateZ(Math.PI / 2);
  addPart(rower, rwCage, plateDarkMat, 0, 0.44, 0.84);
  const rwRim = new THREE.CylinderGeometry(0.215, 0.215, 0.145, 12);
  rwRim.rotateZ(Math.PI / 2);
  addPart(rower, rwRim, plateCoralMat, 0, 0.44, 0.84, 0, 0, 0, false, true);
  // Radial fan damper grille blades on both sides
  for (let i = 0; i < 6; i++) {
    addPart(
      rower,
      new THREE.BoxGeometry(0.154, 0.38, 0.022),
      steelDarkMat,
      0,
      0.44,
      0.84,
      (i * Math.PI) / 6,
      0,
      0,
      false,
      false,
    );
  }
  // Curved Performance Monitor Arm & glowing PM display
  addPart(rower, createBeveledBox(0.036, 0.32, 0.036, 0.005), steelMat, 0.06, 0.64, 0.7, 0.35);
  addPart(rower, createBeveledBox(0.14, 0.11, 0.034, 0.006), steelDarkMat, 0.06, 0.78, 0.62, -0.32);
  addPart(
    rower,
    createBeveledBox(0.105, 0.075, 0.01, 0.002),
    screenGlowMat,
    0.06,
    0.78,
    0.6,
    -0.32,
    0,
    0,
    false,
    false,
  );

  // Angled twin footrests with foot straps
  for (const fx of [-0.14, 0.14]) {
    addPart(rower, createBeveledBox(0.1, 0.22, 0.028, 0.005), steelDarkMat, fx, 0.3, 0.58, -0.65);
    addPart(rower, createBeveledBox(0.11, 0.032, 0.036, 0.004), stitchMat, fx, 0.32, 0.56, -0.65);
  }

  // Ergonomic beveled sliding seat + under-carriage roller brackets
  const rowerSeat = new THREE.Mesh(createBeveledBox(0.28, 0.056, 0.24, 0.012), padMat);
  rowerSeat.position.set(0, 0.355, -0.2);
  rowerSeat.castShadow = true;
  addPart(rowerSeat, createBeveledBox(0.15, 0.036, 0.18, 0.005), steelDarkMat, 0, -0.038, 0);
  rower.add(rowerSeat);

  const rwChainGeo = new THREE.BufferGeometry();
  setLinePts({ geometry: rwChainGeo } as THREE.Line, [
    new THREE.Vector3(0, 0.56, 0.72),
    new THREE.Vector3(0, 0.65, 0.2),
  ]);
  const rowerChain = new THREE.Line(
    rwChainGeo,
    new THREE.LineBasicMaterial({ color: isDarkTheme ? '#E8E1D3' : '#CFD6E2' }),
  );
  rower.add(rowerChain);
  root.add(rower);

  // =========================================================================
  // 15. JUMP ROPE
  // =========================================================================
  const ropeGeo = new THREE.BufferGeometry();
  setLinePts({ geometry: ropeGeo } as THREE.Line, [
    new THREE.Vector3(-0.3, 0.9, 0.1),
    new THREE.Vector3(0, 0.02, 0.4),
    new THREE.Vector3(0.3, 0.9, 0.1),
  ]);
  const jumpRopeLine = new THREE.Line(ropeGeo, new THREE.LineBasicMaterial({ color: '#EF5E42' }));
  root.add(jumpRopeLine);

  const hideAll = () => {
    flatBench.visible = false;
    flatBench.position.set(0, 0, 0);
    flatBench.rotation.set(0, 0, 0);
    inclineBench.visible = false;
    barbell.visible = false;
    dumbbellL.visible = false;
    dumbbellR.visible = false;
    kettlebell.visible = false;
    pullupRig.visible = false;
    dipBars.visible = false;
    cableTower.visible = false;
    cableHandle.scale.set(1, 1, 1);
    floorMat.visible = false;
    calfBlock.visible = false;
    legPress.visible = false;
    treadmill.visible = false;
    bike.visible = false;
    rower.visible = false;
    jumpRopeLine.visible = false;
  };
  hideAll();

  return {
    root,
    hideAll,
    flatBench,
    inclineBench,
    barbell,
    dumbbellL,
    dumbbellR,
    kettlebell,
    pullupRig,
    dipBars,
    cableTower,
    cableStack,
    cableStrands,
    cableHandle,
    floorMat,
    calfBlock,
    legPress,
    legPressSled,
    treadmill,
    treadmillStripes,
    bike,
    bikeWheel,
    rower,
    rowerSeat,
    rowerChain,
    jumpRopeLine,
  };
}
