import * as THREE from 'three';
import {
  createSmoothRoundedBox,
  emissiveGlow,
  loftSmoothProfile,
  smoothMat,
} from '@/reboot/studio3d/sculptKit';

export type EquipmentSet = {
  root: THREE.Group;
  hideAll: () => void;
  flatBench: THREE.Group;
  inclineBench: THREE.Group;
  benchRack: THREE.Group;
  legCurlStation: THREE.Group;
  legCurlArm: THREE.Group;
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
  cableVGrip: THREE.Group;
  cableRope: THREE.Group;
  cableRopeLeft: THREE.Mesh;
  cableRopeRight: THREE.Mesh;
  cableRopeStopL: THREE.Mesh;
  cableRopeStopR: THREE.Mesh;
  latThighPad: THREE.Group;
  cableFootPlate: THREE.Group;
  floorMat: THREE.Mesh;
  calfBlock: THREE.Mesh;
  legPress: THREE.Group;
  legPressSled: THREE.Group;
  treadmill: THREE.Group;
  treadmillStripes: THREE.Mesh[];
  bike: THREE.Group;
  bikeWheel: THREE.Mesh;
  bikeCranks: THREE.Group;
  bikePedalL: THREE.Group;
  bikePedalR: THREE.Group;
  rower: THREE.Group;
  rowerSeat: THREE.Mesh;
  rowerHandle: THREE.Group;
  rowerChain: THREE.Line;
  jumpRopeLine: THREE.Line;
  jumpRopeHandleL: THREE.Group;
  jumpRopeHandleR: THREE.Group;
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
 * Builds a calibrated Olympic competition bumper plate using smooth LatheGeometry
 * (chamfered rubber tire, recessed dish face, machined steel center hub + hex bolts).
 * Axis runs along local X.
 */
function buildBumperPlate(
  outerR: number,
  thickness: number,
  bodyMat: THREE.Material,
  hubMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const ht = thickness / 2;
  const bevel = Math.min(0.011, ht * 0.42);
  const rimW = outerR * 0.18;
  const dishDepth = ht * 0.54;

  const pts = [
    new THREE.Vector2(0.032, -ht * 0.68),
    new THREE.Vector2(outerR * 0.46, -dishDepth),
    new THREE.Vector2(outerR - rimW, -dishDepth),
    new THREE.Vector2(outerR - rimW * 0.35, -ht),
    new THREE.Vector2(outerR - bevel, -ht),
    new THREE.Vector2(outerR, -ht + bevel),
    new THREE.Vector2(outerR, ht - bevel),
    new THREE.Vector2(outerR - bevel, ht),
    new THREE.Vector2(outerR - rimW * 0.35, ht),
    new THREE.Vector2(outerR - rimW, dishDepth),
    new THREE.Vector2(outerR * 0.46, dishDepth),
    new THREE.Vector2(0.032, ht * 0.68),
  ];

  const plateGeo = new THREE.LatheGeometry(pts, 28);
  plateGeo.rotateZ(Math.PI / 2);
  plateGeo.computeVertexNormals();
  addPart(g, plateGeo, bodyMat);

  // Machined brushed-steel center hub disc
  const hubGeo = new THREE.CylinderGeometry(outerR * 0.34, outerR * 0.34, thickness * 0.72, 20);
  hubGeo.rotateZ(Math.PI / 2);
  addPart(g, hubGeo, hubMat, 0, 0, 0, 0, 0, 0, false, true);

  return g;
}

/**
 * Builds a grooved commercial cable pulley sheave housed in a U-clevis bracket.
 */
function buildPulleyWheel(
  radius: number,
  steelMat: THREE.Material,
  wheelMat: THREE.Material,
  chromeMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const pts = [
    new THREE.Vector2(radius * 0.32, -0.013),
    new THREE.Vector2(radius, -0.013),
    new THREE.Vector2(radius * 0.84, 0),
    new THREE.Vector2(radius, 0.013),
    new THREE.Vector2(radius * 0.32, 0.013),
  ];
  const wheelGeo = new THREE.LatheGeometry(pts, 20);
  wheelGeo.rotateZ(Math.PI / 2);
  wheelGeo.computeVertexNormals();
  addPart(g, wheelGeo, wheelMat);

  const hubGeo = new THREE.CylinderGeometry(radius * 0.34, radius * 0.34, 0.036, 12);
  hubGeo.rotateZ(Math.PI / 2);
  addPart(g, hubGeo, chromeMat, 0, 0, 0, 0, 0, 0, false, false);

  for (const sx of [-0.021, 0.021]) {
    addPart(
      g,
      createSmoothRoundedBox(0.011, radius * 1.9, radius * 1.32, 0.002, 2),
      steelMat,
      sx,
      0,
      0,
    );
  }
  return g;
}

/**
 * Builds a plush commercial upholstered leatherette gym pad with recessed backing board
 * and athletic coral perimeter piping.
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
  addPart(
    g,
    createSmoothRoundedBox(w, h * 0.74, d, Math.min(w, h, d) * 0.28, 3),
    padMat,
    0,
    h * 0.14,
    0,
  );
  addPart(
    g,
    createSmoothRoundedBox(w * 0.94, h * 0.32, d * 0.96, 0.008, 2),
    bolsterMat,
    0,
    -h * 0.3,
    0,
  );
  addPart(
    g,
    createSmoothRoundedBox(w * 1.006, h * 0.085, d * 0.965, 0.003, 2),
    stitchMat,
    0,
    -h * 0.13,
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
 * Builds the realistic smooth-shaded commercial gym studio platform + all faithfully
 * modeled gym machines, free weights, racks, and swappable cable attachments.
 */
export function buildStudioEquipment(isDarkTheme: boolean): EquipmentSet {
  const root = new THREE.Group();

  // Calibrated smooth PBR commercial gym studio materials
  const steelMat = smoothMat('#353E55', 0.42, 0.56);
  const steelDarkMat = smoothMat('#202637', 0.48, 0.46);
  const rubberMat = smoothMat('#1A1F2E', 0.86, 0.05);
  const chromeMat = smoothMat('#D9E0EA', 0.22, 0.82);
  const knurlMat = smoothMat('#8B95A9', 0.54, 0.62);
  const padMat = smoothMat('#242B3E', 0.68, 0.08);
  const padBolsterMat = smoothMat('#161B29', 0.78, 0.05);
  const stitchMat = smoothMat('#E0563B', 0.6, 0.1);
  const plateCoralMat = smoothMat('#D94E34', 0.56, 0.14);
  const plateDarkMat = smoothMat('#283044', 0.62, 0.18);
  const ropeMat = smoothMat('#1D2230', 0.9, 0.04);
  const brassMat = smoothMat('#D8A85A', 0.34, 0.72);
  const screenGlowMat = emissiveGlow('#6CE0C8', 0.78, 0.25);
  const matFloorMat = smoothMat(isDarkTheme ? '#2B4D41' : '#3F7D63', 0.88, 0.02);
  const matTrimMat = smoothMat(isDarkTheme ? '#3D6B5B' : '#5AA080', 0.84, 0.03);
  const woodMat = smoothMat('#C29263', 0.72, 0.04);

  // =========================================================================
  // 0. ARCHITECTURAL COMMERCIAL GYM PLATFORM (Smooth Stone Plinth + Athletic Deck)
  // =========================================================================
  const podiumMainMat = smoothMat(isDarkTheme ? '#21273E' : '#EAE1D0', 0.84, 0.04);
  const podiumSkirtMat = smoothMat(isDarkTheme ? '#151A2C' : '#D4C7B1', 0.88, 0.04);
  const trainingDeckMat = smoothMat(isDarkTheme ? '#181E31' : '#DFD4C0', 0.86, 0.03);
  const trimRingMat = isDarkTheme ? smoothMat('#47557D', 0.42, 0.52) : brassMat;

  // Lower chamfered architectural plinth skirt (36 segs smooth)
  addPart(
    root,
    new THREE.CylinderGeometry(1.88, 1.98, 0.14, 36),
    podiumSkirtMat,
    0,
    -0.15,
    0,
    0,
    0,
    0,
    false,
    true,
  );
  // Main sunlit architectural platform deck
  addPart(
    root,
    new THREE.CylinderGeometry(1.78, 1.86, 0.1, 36),
    podiumMainMat,
    0,
    -0.05,
    0,
    0,
    0,
    0,
    false,
    true,
  );
  // Recessed center athletic lifting zone disc
  addPart(
    root,
    new THREE.CylinderGeometry(1.2, 1.22, 0.012, 36),
    trainingDeckMat,
    0,
    -0.002,
    0,
    0,
    0,
    0,
    false,
    true,
  );
  // Satin metallic calibration perimeter ring
  addPart(
    root,
    new THREE.RingGeometry(1.205, 1.242, 48),
    trimRingMat,
    0,
    0.005,
    0,
    -Math.PI / 2,
    0,
    0,
    false,
    true,
  );
  // Subtle cardinal orientation & foot-stance alignment tick marks
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    addPart(
      root,
      createSmoothRoundedBox(0.028, 0.005, 0.11, 0.002, 1),
      trimRingMat,
      Math.sin(a) * 1.35,
      0.004,
      Math.cos(a) * 1.35,
      0,
      a,
      0,
      false,
      true,
    );
  }
  addPart(
    root,
    new THREE.RingGeometry(1.7, 1.735, 48),
    isDarkTheme ? steelDarkMat : smoothMat('#D5C8B3', 0.86, 0.04),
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
  // 1. COMMERCIAL FLAT BENCH (top surface at y = 0.44, oriented along Z -0.62..+0.58)
  // =========================================================================
  const flatBench = new THREE.Group();
  const fbPad = buildUpholsteredPad(0.32, 0.084, 1.22, padMat, padBolsterMat, stitchMat);
  fbPad.position.set(0, 0.398, -0.02);
  flatBench.add(fbPad);

  addPart(
    flatBench,
    createSmoothRoundedBox(0.082, 0.068, 1.06, 0.012, 2),
    steelMat,
    0,
    0.326,
    -0.02,
  );
  for (const lz of [-0.46, 0.42]) {
    addPart(flatBench, createSmoothRoundedBox(0.07, 0.31, 0.07, 0.01, 2), steelMat, 0, 0.175, lz);
    addPart(
      flatBench,
      createSmoothRoundedBox(0.044, 0.14, 0.044, 0.006, 2),
      steelDarkMat,
      0,
      0.26,
      lz + (lz < 0 ? 0.07 : -0.07),
      lz < 0 ? 0.65 : -0.65,
      0,
      0,
    );
    addPart(
      flatBench,
      createSmoothRoundedBox(0.42, 0.044, 0.074, 0.009, 2),
      steelMat,
      0,
      0.026,
      lz,
    );
    for (const fx of [-0.21, 0.21]) {
      addPart(
        flatBench,
        createSmoothRoundedBox(0.056, 0.052, 0.088, 0.009, 2),
        rubberMat,
        fx,
        0.026,
        lz,
      );
    }
  }
  const fbHandle = new THREE.CylinderGeometry(0.012, 0.012, 0.14, 12);
  fbHandle.rotateZ(Math.PI / 2);
  addPart(flatBench, fbHandle, chromeMat, 0, 0.064, 0.51);
  root.add(flatBench);

  // =========================================================================
  // 1B. OLYMPIC BENCH PRESS RACK UPRIGHTS (J-Cups & Safety Catch Arms)
  // =========================================================================
  const benchRack = new THREE.Group();
  for (const sx of [-0.54, 0.54]) {
    // Heavy steel base skid + rubber floor end caps
    addPart(
      benchRack,
      createSmoothRoundedBox(0.085, 0.048, 0.72, 0.008, 2),
      steelDarkMat,
      sx,
      0.024,
      -0.34,
    );
    for (const fz of [-0.68, 0.0]) {
      addPart(
        benchRack,
        createSmoothRoundedBox(0.098, 0.036, 0.08, 0.006, 2),
        rubberMat,
        sx,
        0.018,
        fz,
      );
    }
    // Swept angled main upright column
    addPart(
      benchRack,
      createSmoothRoundedBox(0.068, 1.36, 0.068, 0.01, 2),
      steelMat,
      sx,
      0.68,
      -0.46,
      0.06,
      0,
      0,
    );
    // Chrome adjustment strip with dual J-cup catch hooks (flat height & incline height)
    addPart(
      benchRack,
      createSmoothRoundedBox(0.022, 0.78, 0.022, 0.004, 2),
      chromeMat,
      sx,
      0.96,
      -0.425,
      0.06,
      0,
      0,
    );
    for (const jy of [0.94, 1.24]) {
      const jz = jy > 1.0 ? -0.4 : -0.42;
      addPart(
        benchRack,
        createSmoothRoundedBox(0.046, 0.026, 0.1, 0.005, 2),
        steelDarkMat,
        sx,
        jy,
        jz + 0.04,
      );
      addPart(
        benchRack,
        createSmoothRoundedBox(0.046, 0.055, 0.022, 0.004, 2),
        stitchMat,
        sx,
        jy + 0.024,
        jz + 0.082,
      );
    }
    // Safety spotter bar extending forward at lower chest level
    addPart(
      benchRack,
      createSmoothRoundedBox(0.042, 0.038, 0.34, 0.006, 2),
      steelDarkMat,
      sx,
      0.54,
      -0.29,
    );
    addPart(
      benchRack,
      createSmoothRoundedBox(0.044, 0.012, 0.32, 0.003, 1),
      rubberMat,
      sx,
      0.562,
      -0.29,
    );
    // Rear gusset strut
    addPart(
      benchRack,
      createSmoothRoundedBox(0.046, 0.42, 0.046, 0.006, 2),
      steelDarkMat,
      sx,
      0.22,
      -0.55,
      -0.55,
      0,
      0,
    );
  }
  // Low floor tie-bar uniting left & right rack uprights cleanly behind bench head
  addPart(
    benchRack,
    createSmoothRoundedBox(1.14, 0.054, 0.064, 0.008, 2),
    steelMat,
    0,
    0.045,
    -0.56,
  );
  root.add(benchRack);

  // =========================================================================
  // 1C. PIVOTING LYING LEG-CURL LEVER STATION (Cam Housing + Foam Ankle Roller)
  // =========================================================================
  const legCurlStation = new THREE.Group();
  // Grounded rear pivot frame sitting cleanly at the foot end of flatBench (z = -0.46)
  addPart(
    legCurlStation,
    createSmoothRoundedBox(0.56, 0.044, 0.28, 0.008, 2),
    steelDarkMat,
    0,
    0.022,
    -0.46,
  );
  for (const sx of [-0.24, 0.24]) {
    addPart(
      legCurlStation,
      createSmoothRoundedBox(0.052, 0.48, 0.058, 0.008, 2),
      steelMat,
      sx,
      0.26,
      -0.46,
    );
    // Circular brushed-steel pivot cam bearing housing aligned with knee axis (y = 0.48, z = -0.46)
    const cam = new THREE.CylinderGeometry(0.062, 0.062, 0.042, 20);
    cam.rotateZ(Math.PI / 2);
    addPart(legCurlStation, cam, steelDarkMat, sx, 0.48, -0.46);
    const bolt = new THREE.CylinderGeometry(0.024, 0.024, 0.054, 14);
    bolt.rotateZ(Math.PI / 2);
    addPart(legCurlStation, bolt, chromeMat, sx, 0.48, -0.46);
  }

  // Pivoting lever arm + upholstered cylindrical foam ankle roller pad!
  // Pivot origin is exact knee hinge (0, 0.48, -0.46); setting rotation.x = shinAng tracks Forma's heels!
  const legCurlArm = new THREE.Group();
  legCurlArm.position.set(0, 0.48, -0.46);
  for (const sx of [-0.21, 0.21]) {
    const lever = createSmoothRoundedBox(0.032, 0.042, 0.36, 0.006, 2);
    addPart(legCurlArm, lever, chromeMat, sx, 0.02, -0.17);
  }
  // Cross axle bar + plush twin-section foam ankle roller pad resting cleanly behind Forma's Achilles
  const rollerShaft = new THREE.CylinderGeometry(0.015, 0.015, 0.46, 12);
  rollerShaft.rotateZ(Math.PI / 2);
  addPart(legCurlArm, rollerShaft, chromeMat, 0, 0.084, -0.35);

  const rollerPad = new THREE.CylinderGeometry(0.046, 0.046, 0.38, 20);
  rollerPad.rotateZ(Math.PI / 2);
  addPart(legCurlArm, rollerPad, padMat, 0, 0.084, -0.35);
  for (const rx of [-0.192, 0.192]) {
    const cap = new THREE.CylinderGeometry(0.047, 0.047, 0.014, 18);
    cap.rotateZ(Math.PI / 2);
    addPart(legCurlArm, cap, stitchMat, rx, 0.084, -0.35);
  }
  legCurlStation.add(legCurlArm);
  root.add(legCurlStation);

  // =========================================================================
  // 2. INCLINE BENCH (32° backrest pad + notched adjustment ladder & wheels)
  // =========================================================================
  const inclineBench = new THREE.Group();
  const ibSeat = buildUpholsteredPad(0.32, 0.078, 0.36, padMat, padBolsterMat, stitchMat);
  ibSeat.position.set(0, 0.4, 0.24);
  ibSeat.rotation.x = -0.18;
  inclineBench.add(ibSeat);

  const ibBack = buildUpholsteredPad(0.32, 0.08, 0.84, padMat, padBolsterMat, stitchMat);
  ibBack.position.set(0, 0.68, -0.22);
  ibBack.rotation.x = 0.62;
  inclineBench.add(ibBack);

  addPart(
    inclineBench,
    createSmoothRoundedBox(0.105, 0.052, 1.06, 0.01, 2),
    steelMat,
    0,
    0.032,
    0.0,
  );
  for (const lz of [-0.48, 0.48]) {
    addPart(
      inclineBench,
      createSmoothRoundedBox(0.46, 0.048, 0.074, 0.009, 2),
      steelMat,
      0,
      0.028,
      lz,
    );
    for (const fx of [-0.22, 0.22]) {
      addPart(
        inclineBench,
        createSmoothRoundedBox(0.055, 0.056, 0.088, 0.009, 2),
        rubberMat,
        fx,
        0.029,
        lz,
      );
    }
  }
  for (const wx of [-0.14, 0.14]) {
    const wheel = new THREE.CylinderGeometry(0.042, 0.042, 0.022, 16);
    wheel.rotateZ(Math.PI / 2);
    addPart(inclineBench, wheel, rubberMat, wx, 0.042, -0.53);
  }
  addPart(inclineBench, createSmoothRoundedBox(0.07, 0.36, 0.07, 0.01, 2), steelMat, 0, 0.2, 0.24);
  addPart(
    inclineBench,
    createSmoothRoundedBox(0.066, 0.56, 0.066, 0.01, 2),
    steelMat,
    0,
    0.34,
    -0.28,
    -0.12,
    0,
    0,
  );
  addPart(
    inclineBench,
    createSmoothRoundedBox(0.035, 0.04, 0.44, 0.005, 2),
    chromeMat,
    0,
    0.11,
    -0.14,
  );
  addPart(
    inclineBench,
    new THREE.CylinderGeometry(0.015, 0.015, 0.48, 12),
    chromeMat,
    0,
    0.36,
    -0.1,
    0.55,
    0,
    0,
  );
  root.add(inclineBench);

  // =========================================================================
  // 3. CALIBRATED OLYMPIC BARBELL (shaft along local X, competition bumper plates)
  // =========================================================================
  const barbell = new THREE.Group();
  const shaft = new THREE.CylinderGeometry(0.016, 0.016, 1.24, 18);
  shaft.rotateZ(Math.PI / 2);
  addPart(barbell, shaft, chromeMat);

  // Diamond-knurled grip zones & center knurl sleeve
  for (const kx of [-0.34, 0, 0.34]) {
    const kLen = kx === 0 ? 0.14 : 0.28;
    const knurl = new THREE.CylinderGeometry(0.0172, 0.0172, kLen, 18);
    knurl.rotateZ(Math.PI / 2);
    addPart(barbell, knurl, knurlMat, kx, 0, 0, 0, 0, 0, false, true);
  }

  for (const side of [-1, 1]) {
    const sleeve = new THREE.CylinderGeometry(0.025, 0.025, 0.34, 18);
    sleeve.rotateZ(Math.PI / 2);
    addPart(barbell, sleeve, chromeMat, side * 0.77, 0, 0);

    const flange = new THREE.CylinderGeometry(0.039, 0.039, 0.026, 18);
    flange.rotateZ(Math.PI / 2);
    addPart(barbell, flange, knurlMat, side * 0.615, 0, 0);

    // 20kg Calibrated Terracotta-Coral Olympic Bumper Plate (r = 0.205)
    const bigPlate = buildBumperPlate(0.205, 0.054, plateCoralMat, chromeMat);
    bigPlate.position.x = side * 0.675;
    barbell.add(bigPlate);

    // 10kg Charcoal Olympic Bumper Plate
    const medPlate = buildBumperPlate(0.158, 0.042, plateDarkMat, chromeMat);
    medPlate.position.x = side * 0.742;
    barbell.add(medPlate);

    // Quick-release Lock-Jaw Collar
    const collar = new THREE.CylinderGeometry(0.038, 0.038, 0.036, 16);
    collar.rotateZ(Math.PI / 2);
    addPart(barbell, collar, stitchMat, side * 0.79, 0, 0);
  }
  root.add(barbell);

  // =========================================================================
  // 4. COMMERCIAL RUBBER-COATED HEX DUMBBELLS (L & R)
  // =========================================================================
  const makeDumbbell = () => {
    const g = new THREE.Group();
    const gripGeo = loftSmoothProfile(
      [
        { y: -0.094, rx: 0.015, rz: 0.015 },
        { y: -0.04, rx: 0.0185, rz: 0.0185 },
        { y: 0, rx: 0.0205, rz: 0.0205 },
        { y: 0.04, rx: 0.0185, rz: 0.0185 },
        { y: 0.094, rx: 0.015, rz: 0.015 },
      ],
      16,
    );
    gripGeo.rotateZ(Math.PI / 2);
    addPart(g, gripGeo, chromeMat);

    for (const s of [-1, 1]) {
      const headGeo = loftSmoothProfile(
        [
          { y: -0.042, rx: 0.058, rz: 0.058 },
          { y: -0.028, rx: 0.074, rz: 0.074 },
          { y: 0.028, rx: 0.074, rz: 0.074 },
          { y: 0.042, rx: 0.058, rz: 0.058 },
        ],
        12,
      );
      headGeo.rotateZ(Math.PI / 2);
      addPart(g, headGeo, plateDarkMat, s * 0.112, 0, 0);

      const cap = new THREE.CylinderGeometry(0.036, 0.04, 0.01, 16);
      cap.rotateZ(Math.PI / 2);
      addPart(g, cap, plateCoralMat, s * 0.155, 0, 0, 0, 0, 0, false, true);
    }
    root.add(g);
    return g;
  };
  const dumbbellL = makeDumbbell();
  const dumbbellR = makeDumbbell();

  // =========================================================================
  // 5. COMPETITION CAST-IRON KETTLEBELL
  // =========================================================================
  const kettlebell = new THREE.Group();
  const kbBodyGeo = loftSmoothProfile(
    [
      { y: -0.195, rx: 0.074, rz: 0.074 },
      { y: -0.174, rx: 0.106, rz: 0.106 },
      { y: -0.115, rx: 0.122, rz: 0.122 },
      { y: -0.055, rx: 0.102, rz: 0.102 },
      { y: -0.022, rx: 0.068, rz: 0.068 },
    ],
    22,
  );
  addPart(kettlebell, kbBodyGeo, plateDarkMat);

  const kbBand = new THREE.CylinderGeometry(0.07, 0.082, 0.024, 22);
  addPart(kettlebell, kbBand, plateCoralMat, 0, -0.034, 0);

  const kbArch = new THREE.TorusGeometry(0.066, 0.016, 12, 22, Math.PI);
  addPart(kettlebell, kbArch, chromeMat, 0, -0.016, 0);
  for (const sx of [-0.064, 0.064]) {
    addPart(
      kettlebell,
      new THREE.CylinderGeometry(0.018, 0.024, 0.044, 14),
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
  // 6. COMMERCIAL POWER-RACK PULL-UP GANTRY (top bar y = 2.22)
  // =========================================================================
  const pullupRig = new THREE.Group();
  for (const sx of [-0.66, 0.66]) {
    addPart(pullupRig, createSmoothRoundedBox(0.08, 2.34, 0.08, 0.012, 2), steelMat, sx, 1.17, 0);
    addPart(
      pullupRig,
      createSmoothRoundedBox(0.16, 0.048, 0.78, 0.009, 2),
      steelDarkMat,
      sx,
      0.026,
      0,
    );
    for (const fz of [-0.36, 0.36]) {
      addPart(
        pullupRig,
        createSmoothRoundedBox(0.18, 0.032, 0.1, 0.007, 2),
        rubberMat,
        sx,
        0.016,
        fz,
      );
    }
    for (const fz of [-0.14, 0.14]) {
      addPart(
        pullupRig,
        createSmoothRoundedBox(0.042, 0.26, 0.042, 0.006, 2),
        steelDarkMat,
        sx,
        0.14,
        fz,
        fz > 0 ? -0.68 : 0.68,
        0,
        0,
      );
    }
    addPart(
      pullupRig,
      createSmoothRoundedBox(0.044, 0.34, 0.044, 0.006, 2),
      stitchMat,
      sx + (sx < 0 ? 0.13 : -0.13),
      2.06,
      0,
      0,
      0,
      sx < 0 ? -0.78 : 0.78,
    );
    addPart(pullupRig, createSmoothRoundedBox(0.09, 0.034, 0.09, 0.006, 2), rubberMat, sx, 2.35, 0);
  }
  addPart(
    pullupRig,
    createSmoothRoundedBox(1.36, 0.066, 0.066, 0.01, 2),
    steelDarkMat,
    0,
    2.28,
    -0.055,
  );
  const topBar = new THREE.CylinderGeometry(0.02, 0.02, 1.38, 18);
  topBar.rotateZ(Math.PI / 2);
  addPart(pullupRig, topBar, chromeMat, 0, 2.22, 0);
  for (const gx of [-0.34, 0.34]) {
    const grip = new THREE.CylinderGeometry(0.024, 0.024, 0.25, 18);
    grip.rotateZ(Math.PI / 2);
    addPart(pullupRig, grip, rubberMat, gx, 2.22, 0);
  }
  for (const hx of [-0.22, 0.22]) {
    const horn = new THREE.CylinderGeometry(0.017, 0.017, 0.16, 14);
    horn.rotateX(Math.PI / 2);
    addPart(pullupRig, horn, chromeMat, hx, 2.22, 0.08);
  }
  root.add(pullupRig);

  // =========================================================================
  // 7. COMMERCIAL PARALLEL DIP STATION (rails at ±0.30, y = 1.14)
  // =========================================================================
  const dipBars = new THREE.Group();
  for (const sx of [-0.3, 0.3]) {
    const rail = new THREE.CylinderGeometry(0.021, 0.021, 0.92, 18);
    rail.rotateX(Math.PI / 2);
    addPart(dipBars, rail, chromeMat, sx, 1.14, 0);

    const grip = new THREE.CylinderGeometry(0.025, 0.025, 0.44, 18);
    grip.rotateX(Math.PI / 2);
    addPart(dipBars, grip, rubberMat, sx, 1.14, 0.04);

    for (const ez of [-0.46, 0.46]) {
      const cap = new THREE.CylinderGeometry(0.023, 0.023, 0.024, 14);
      cap.rotateX(Math.PI / 2);
      addPart(dipBars, cap, stitchMat, sx, 1.14, ez);
    }

    for (const sz of [-0.39, 0.39]) {
      addPart(
        dipBars,
        createSmoothRoundedBox(0.056, 1.12, 0.056, 0.009, 2),
        steelMat,
        sx + (sx > 0 ? 0.025 : -0.025),
        0.57,
        sz,
        0,
        0,
        sx > 0 ? 0.045 : -0.045,
      );
      addPart(
        dipBars,
        createSmoothRoundedBox(0.036, 0.14, 0.036, 0.006, 2),
        steelDarkMat,
        sx,
        1.06,
        sz + (sz < 0 ? 0.06 : -0.06),
        sz < 0 ? 0.72 : -0.72,
        0,
        0,
      );
    }
    addPart(
      dipBars,
      createSmoothRoundedBox(0.1, 0.044, 0.98, 0.009, 2),
      steelDarkMat,
      sx + (sx > 0 ? 0.05 : -0.05),
      0.024,
      0,
    );
    for (const fz of [-0.45, 0.45]) {
      addPart(
        dipBars,
        createSmoothRoundedBox(0.12, 0.036, 0.09, 0.007, 2),
        rubberMat,
        sx + (sx > 0 ? 0.05 : -0.05),
        0.018,
        fz,
      );
    }
  }
  addPart(dipBars, createSmoothRoundedBox(0.7, 0.046, 0.068, 0.009, 2), steelMat, 0, 0.028, -0.39);
  addPart(
    dipBars,
    createSmoothRoundedBox(0.64, 0.04, 0.044, 0.007, 2),
    steelDarkMat,
    0,
    0.42,
    -0.39,
  );
  root.add(dipBars);

  // =========================================================================
  // 8. COMMERCIAL CABLE TOWER + SWAPPABLE ATTACHMENTS (Lat Bar / V-Grip / Rope)
  // =========================================================================
  const cableTower = new THREE.Group();
  for (const sx of [-0.34, 0.34]) {
    addPart(
      cableTower,
      createSmoothRoundedBox(0.062, 2.18, 0.062, 0.01, 2),
      steelMat,
      sx,
      1.09,
      1.08,
    );
  }
  for (const gx of [-0.14, 0.14]) {
    addPart(
      cableTower,
      new THREE.CylinderGeometry(0.011, 0.011, 2.08, 14),
      chromeMat,
      gx,
      1.07,
      1.08,
    );
  }
  addPart(
    cableTower,
    createSmoothRoundedBox(0.78, 0.095, 0.22, 0.014, 2),
    steelDarkMat,
    0,
    2.17,
    1.06,
  );
  addPart(
    cableTower,
    createSmoothRoundedBox(0.8, 0.065, 0.48, 0.012, 2),
    steelDarkMat,
    0,
    0.034,
    1.08,
  );
  addPart(cableTower, createSmoothRoundedBox(0.64, 0.04, 0.05, 0.007, 2), steelMat, 0, 0.92, 1.13);

  // Overhang pulley boom + precision grooved pulley wheels
  addPart(cableTower, createSmoothRoundedBox(0.068, 0.068, 0.42, 0.01, 2), steelMat, 0, 2.12, 0.88);
  const topPulley = buildPulleyWheel(0.062, steelDarkMat, plateDarkMat, chromeMat);
  topPulley.position.set(0, 2.06, 0.76);
  cableTower.add(topPulley);

  const stackPulley = buildPulleyWheel(0.052, steelDarkMat, plateDarkMat, chromeMat);
  stackPulley.position.set(0, 2.06, 1.06);
  cableTower.add(stackPulley);

  addPart(
    cableTower,
    new THREE.CylinderGeometry(0.0065, 0.0065, 1.55, 10),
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

  // Layered Weight Stack (root is a Mesh preserving EquipmentSet['cableStack']: THREE.Mesh)
  const cableStack = new THREE.Mesh(
    createSmoothRoundedBox(0.38, 0.044, 0.14, 0.007, 2),
    plateCoralMat,
  );
  cableStack.position.set(0, 0.36, 1.08);
  cableStack.castShadow = true;
  cableStack.receiveShadow = true;
  for (let i = 0; i < 7; i++) {
    const py = -0.052 * (i + 1);
    const pMat = i === 0 || i === 4 ? plateCoralMat : plateDarkMat;
    addPart(cableStack, createSmoothRoundedBox(0.38, 0.04, 0.14, 0.006, 2), pMat, 0, py, 0);
  }
  const selPin = new THREE.CylinderGeometry(0.014, 0.014, 0.04, 14);
  selPin.rotateX(Math.PI / 2);
  addPart(cableStack, selPin, brassMat, 0, -0.156, -0.085, 0, 0, 0, false, false);
  cableTower.add(cableStack);

  const cableMat = smoothMat('#DCE3EE', 0.28, 0.74);
  const cableStrands: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 1, 10), cableMat);
    strand.visible = false;
    cableTower.add(strand);
    cableStrands.push(strand);
  }

  // Attachment A: Wide Angled Lat Pulldown Bar
  const cableHandle = new THREE.Group();
  const chCenter = new THREE.CylinderGeometry(0.015, 0.015, 0.44, 14);
  chCenter.rotateZ(Math.PI / 2);
  addPart(cableHandle, chCenter, chromeMat);
  for (const sx of [-1, 1]) {
    const wing = new THREE.CylinderGeometry(0.018, 0.018, 0.19, 14);
    wing.rotateZ(Math.PI / 2 + sx * -0.28);
    addPart(cableHandle, wing, rubberMat, sx * 0.295, -0.025, 0);
    const endCap = new THREE.CylinderGeometry(0.021, 0.021, 0.018, 14);
    endCap.rotateZ(Math.PI / 2 + sx * -0.28);
    addPart(cableHandle, endCap, stitchMat, sx * 0.38, -0.05, 0);
  }
  addPart(cableHandle, new THREE.TorusGeometry(0.023, 0.0055, 8, 16), chromeMat, 0, 0.032, 0);
  cableTower.add(cableHandle);

  // Attachment B: Close Neutral V-Grip Row Handle (`cable_row`)
  const cableVGrip = new THREE.Group();
  for (const sx of [-1, 1]) {
    // Vertical parallel knurled rubber grip bar
    addPart(
      cableVGrip,
      new THREE.CylinderGeometry(0.016, 0.016, 0.14, 14),
      rubberMat,
      sx * 0.095,
      0,
      0,
    );
    // Steel V-arm sweeping forward to central swivel eyelet
    addPart(
      cableVGrip,
      createSmoothRoundedBox(0.016, 0.026, 0.15, 0.004, 2),
      chromeMat,
      sx * 0.05,
      0,
      0.06,
      0,
      sx * -0.58,
      0,
    );
    // End flange knobs
    for (const ey of [-0.072, 0.072]) {
      addPart(
        cableVGrip,
        new THREE.CylinderGeometry(0.02, 0.02, 0.014, 14),
        stitchMat,
        sx * 0.095,
        ey,
        0,
      );
    }
  }
  addPart(
    cableVGrip,
    new THREE.TorusGeometry(0.02, 0.005, 8, 16),
    chromeMat,
    0,
    0,
    0.13,
    0,
    Math.PI / 2,
    0,
  );
  cableTower.add(cableVGrip);

  // Attachment C: Dual-Strand Braided Cable Rope with Rubber Stopper Balls (`face_pull`, `triceps_pushdown`)
  const cableRope = new THREE.Group();
  addPart(cableRope, new THREE.CylinderGeometry(0.018, 0.018, 0.038, 14), chromeMat, 0, 0, 0);
  const cableRopeLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 12), ropeMat);
  const cableRopeRight = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 12), ropeMat);
  cableRopeLeft.castShadow = true;
  cableRopeRight.castShadow = true;
  const stopGeo = new THREE.CylinderGeometry(0.028, 0.022, 0.044, 16);
  const cableRopeStopL = new THREE.Mesh(stopGeo, rubberMat);
  const cableRopeStopR = new THREE.Mesh(stopGeo, rubberMat);
  cableRopeStopL.castShadow = true;
  cableRopeStopR.castShadow = true;
  cableTower.add(cableRope, cableRopeLeft, cableRopeRight, cableRopeStopL, cableRopeStopR);

  // Lat Pulldown Thigh-Hold Pad Assembly (anchors thighs during `lat_pulldown`)
  const latThighPad = new THREE.Group();
  addPart(
    latThighPad,
    createSmoothRoundedBox(0.052, 0.56, 0.052, 0.008, 2),
    steelMat,
    0,
    0.28,
    0.52,
  );
  addPart(
    latThighPad,
    createSmoothRoundedBox(0.054, 0.048, 0.22, 0.008, 2),
    steelDarkMat,
    0,
    0.56,
    0.44,
  );
  for (const sx of [-0.15, 0.15]) {
    const tRoller = new THREE.CylinderGeometry(0.054, 0.054, 0.18, 18);
    tRoller.rotateZ(Math.PI / 2);
    addPart(latThighPad, tRoller, padMat, sx, 0.56, 0.34);
    const tCap = new THREE.CylinderGeometry(0.055, 0.055, 0.012, 16);
    tCap.rotateZ(Math.PI / 2);
    addPart(latThighPad, tCap, stitchMat, sx * 1.62, 0.56, 0.34);
  }
  cableTower.add(latThighPad);

  // Seated Cable Row Angled Steel Foot Brace Plates (braces feet during `cable_row`)
  const cableFootPlate = new THREE.Group();
  addPart(
    cableFootPlate,
    createSmoothRoundedBox(0.075, 0.052, 0.5, 0.008, 2),
    steelMat,
    0,
    0.04,
    0.82,
  );
  for (const sx of [-0.155, 0.155]) {
    addPart(
      cableFootPlate,
      createSmoothRoundedBox(0.145, 0.3, 0.026, 0.006, 2),
      steelDarkMat,
      sx,
      0.22,
      0.62,
      -0.42,
      0,
      0,
    );
    addPart(
      cableFootPlate,
      createSmoothRoundedBox(0.115, 0.24, 0.008, 0.002, 1),
      rubberMat,
      sx,
      0.224,
      0.606,
      -0.42,
      0,
      0,
      false,
      true,
    );
  }
  cableTower.add(cableFootPlate);
  root.add(cableTower);

  // =========================================================================
  // 9. BEVELED RIBBED EXERCISE FLOOR MAT
  // =========================================================================
  const floorMat = new THREE.Mesh(createSmoothRoundedBox(0.8, 0.024, 1.9, 0.009, 2), matFloorMat);
  floorMat.position.set(0, 0.012, 0);
  floorMat.receiveShadow = true;
  floorMat.castShadow = true;
  for (const sz of [-0.85, 0.85]) {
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
    new THREE.BoxGeometry(0.016, 0.003, 1.5),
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
  // 10. CHAMFERED HARDWOOD CALF RAISE BLOCK WITH RUBBER GRIP TREAD
  // =========================================================================
  const calfBlock = new THREE.Mesh(createSmoothRoundedBox(0.56, 0.132, 0.27, 0.014, 2), woodMat);
  calfBlock.position.set(0, 0.066, 0.06);
  calfBlock.castShadow = true;
  calfBlock.receiveShadow = true;
  addPart(
    calfBlock,
    createSmoothRoundedBox(0.52, 0.016, 0.23, 0.005, 2),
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
  addPart(
    calfBlock,
    createSmoothRoundedBox(0.5, 0.014, 0.016, 0.004, 2),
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
  // 11. 45° LINEAR CARRIAGE LEG PRESS MACHINE
  // =========================================================================
  const legPress = new THREE.Group();
  addPart(
    legPress,
    createSmoothRoundedBox(0.8, 0.065, 1.66, 0.012, 2),
    steelDarkMat,
    0,
    0.034,
    0.12,
  );
  for (const sx of [-0.3, 0.3]) {
    addPart(
      legPress,
      createSmoothRoundedBox(0.062, 1.12, 0.062, 0.01, 2),
      steelMat,
      sx,
      0.59,
      0.96,
    );
    addPart(
      legPress,
      createSmoothRoundedBox(0.054, 0.42, 0.054, 0.008, 2),
      steelMat,
      sx,
      0.22,
      -0.46,
      -0.25,
      0,
      0,
    );
  }
  addPart(
    legPress,
    createSmoothRoundedBox(0.7, 0.064, 0.072, 0.01, 2),
    steelDarkMat,
    0,
    1.17,
    0.96,
  );

  const lpBack = buildUpholsteredPad(0.42, 0.08, 0.78, padMat, padBolsterMat, stitchMat);
  lpBack.position.set(0, 0.42, -0.36);
  lpBack.rotation.x = 0.72;
  legPress.add(lpBack);

  const lpSeat = buildUpholsteredPad(0.42, 0.08, 0.32, padMat, padBolsterMat, stitchMat);
  lpSeat.position.set(0, 0.2, 0.04);
  legPress.add(lpSeat);

  for (const sx of [-0.28, 0.28]) {
    const grip = new THREE.CylinderGeometry(0.017, 0.017, 0.24, 14);
    grip.rotateX(Math.PI / 2);
    addPart(legPress, grip, rubberMat, sx, 0.33, 0.04);
    addPart(
      legPress,
      createSmoothRoundedBox(0.035, 0.24, 0.035, 0.006, 2),
      stitchMat,
      sx,
      0.2,
      0.04,
    );
  }

  for (const sx of [-0.3, 0.3]) {
    const rail = new THREE.CylinderGeometry(0.022, 0.022, 1.42, 16);
    addPart(legPress, rail, chromeMat, sx, 0.72, 0.56, -0.78, 0, 0);
  }

  const legPressSled = new THREE.Group();
  addPart(
    legPressSled,
    createSmoothRoundedBox(0.64, 0.46, 0.065, 0.014, 2),
    plateDarkMat,
    0,
    0,
    0,
    0.78,
    0,
    0,
  );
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
    const horn = new THREE.CylinderGeometry(0.022, 0.022, 0.22, 14);
    horn.rotateZ(Math.PI / 2);
    addPart(legPressSled, horn, chromeMat, sx, 0.06, 0.08);
    const lpPlate = buildBumperPlate(0.165, 0.048, plateCoralMat, chromeMat);
    lpPlate.position.set(sx, 0.06, 0.08);
    legPressSled.add(lpPlate);
  }
  legPress.add(legPressSled);
  root.add(legPress);

  // =========================================================================
  // 12. COMMERCIAL TREADMILL (Motor cowl, deck, rails, telemetry console)
  // =========================================================================
  const treadmill = new THREE.Group();
  addPart(
    treadmill,
    createSmoothRoundedBox(0.78, 0.11, 1.62, 0.018, 2),
    plateDarkMat,
    0,
    0.056,
    0.02,
  );
  for (const sx of [-0.355, 0.355]) {
    addPart(
      treadmill,
      createSmoothRoundedBox(0.07, 0.03, 1.54, 0.008, 2),
      steelMat,
      sx,
      0.118,
      0.0,
    );
  }
  addPart(
    treadmill,
    createSmoothRoundedBox(0.78, 0.16, 0.3, 0.024, 3),
    steelDarkMat,
    0,
    0.095,
    0.72,
  );
  addPart(treadmill, createSmoothRoundedBox(0.54, 0.022, 0.03, 0.005, 2), stitchMat, 0, 0.162, 0.6);

  const treadmillStripes: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(createSmoothRoundedBox(0.58, 0.01, 0.042, 0.003, 1), plateCoralMat);
    s.position.set(0, 0.114, -0.55 + i * 0.38);
    treadmill.add(s);
    treadmillStripes.push(s);
  }

  for (const sx of [-0.35, 0.35]) {
    addPart(
      treadmill,
      createSmoothRoundedBox(0.058, 0.94, 0.072, 0.012, 2),
      steelMat,
      sx,
      0.51,
      0.68,
      -0.14,
    );
    addPart(
      treadmill,
      createSmoothRoundedBox(0.042, 0.042, 0.38, 0.01, 2),
      rubberMat,
      sx,
      0.86,
      0.46,
      0.16,
    );
  }
  addPart(
    treadmill,
    createSmoothRoundedBox(0.76, 0.13, 0.25, 0.022, 3),
    steelDarkMat,
    0,
    0.97,
    0.62,
    0.38,
  );
  addPart(
    treadmill,
    createSmoothRoundedBox(0.42, 0.014, 0.14, 0.004, 2),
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
  const tmBar = new THREE.CylinderGeometry(0.016, 0.016, 0.44, 14);
  tmBar.rotateZ(Math.PI / 2);
  addPart(treadmill, tmBar, chromeMat, 0, 0.9, 0.49);
  root.add(treadmill);

  // =========================================================================
  // 13. COMMERCIAL SPIN BIKE (Rotating Cranks + Self-Leveling Pedals + Flywheel)
  // =========================================================================
  const bike = new THREE.Group();
  addPart(bike, createSmoothRoundedBox(0.12, 0.052, 1.22, 0.01, 2), steelDarkMat, 0, 0.028, 0.04);
  for (const lz of [-0.54, 0.62]) {
    addPart(bike, createSmoothRoundedBox(0.5, 0.048, 0.068, 0.009, 2), steelMat, 0, 0.026, lz);
    for (const fx of [-0.23, 0.23]) {
      addPart(bike, createSmoothRoundedBox(0.06, 0.054, 0.082, 0.009, 2), rubberMat, fx, 0.027, lz);
    }
  }
  addPart(bike, createSmoothRoundedBox(0.066, 0.54, 0.072, 0.01, 2), steelMat, 0, 0.3, 0.22, -0.78);
  addPart(bike, createSmoothRoundedBox(0.074, 0.14, 0.44, 0.014, 2), steelDarkMat, 0, 0.31, 0.24);
  const bb = new THREE.CylinderGeometry(0.062, 0.062, 0.13, 18);
  bb.rotateZ(Math.PI / 2);
  addPart(bike, bb, steelMat, 0, 0.32, 0.06);

  // Rotating Crankset & Self-Leveling Platform Pedals (exact 0.17m radius matching footL/footR!)
  const bikeCranks = new THREE.Group();
  bikeCranks.position.set(0, 0.32, 0.06);
  const crankAxle = new THREE.CylinderGeometry(0.018, 0.018, 0.18, 14);
  crankAxle.rotateZ(Math.PI / 2);
  addPart(bikeCranks, crankAxle, chromeMat);

  // Left crank arm (+Z) + self-leveling pedal
  addPart(
    bikeCranks,
    createSmoothRoundedBox(0.018, 0.032, 0.19, 0.005, 2),
    chromeMat,
    0.088,
    0,
    0.085,
  );
  const bikePedalL = new THREE.Group();
  bikePedalL.position.set(0.14, 0, 0.17);
  const spL = new THREE.CylinderGeometry(0.009, 0.009, 0.095, 10);
  spL.rotateZ(Math.PI / 2);
  addPart(bikePedalL, spL, chromeMat, -0.025, 0, 0);
  addPart(
    bikePedalL,
    createSmoothRoundedBox(0.085, 0.02, 0.11, 0.005, 2),
    rubberMat,
    0,
    -0.008,
    0.015,
  );
  bikeCranks.add(bikePedalL);

  // Right crank arm (-Z) + self-leveling pedal
  addPart(
    bikeCranks,
    createSmoothRoundedBox(0.018, 0.032, 0.19, 0.005, 2),
    chromeMat,
    -0.088,
    0,
    -0.085,
  );
  const bikePedalR = new THREE.Group();
  bikePedalR.position.set(-0.14, 0, -0.17);
  const spR = new THREE.CylinderGeometry(0.009, 0.009, 0.095, 10);
  spR.rotateZ(Math.PI / 2);
  addPart(bikePedalR, spR, chromeMat, 0.025, 0, 0);
  addPart(
    bikePedalR,
    createSmoothRoundedBox(0.085, 0.02, 0.11, 0.005, 2),
    rubberMat,
    0,
    -0.008,
    0.015,
  );
  bikeCranks.add(bikePedalR);
  bike.add(bikeCranks);

  // Spoked weighted flywheel (`bikeWheel` Mesh preserving EquipmentSet['bikeWheel']: THREE.Mesh)
  const wheelGeo = new THREE.CylinderGeometry(0.245, 0.245, 0.068, 24);
  wheelGeo.rotateZ(Math.PI / 2);
  const bikeWheel = new THREE.Mesh(wheelGeo, plateCoralMat);
  bikeWheel.position.set(0, 0.34, 0.44);
  bikeWheel.castShadow = true;
  const hubDisc = new THREE.CylinderGeometry(0.175, 0.175, 0.074, 24);
  hubDisc.rotateZ(Math.PI / 2);
  addPart(bikeWheel, hubDisc, plateDarkMat, 0, 0, 0, 0, 0, 0, false, false);
  for (let i = 0; i < 4; i++) {
    addPart(
      bikeWheel,
      createSmoothRoundedBox(0.08, 0.38, 0.03, 0.005, 2),
      chromeMat,
      0,
      0,
      0,
      (i * Math.PI) / 4,
      0,
      0,
      false,
      false,
    );
  }
  bike.add(bikeWheel);

  addPart(bike, createSmoothRoundedBox(0.1, 0.065, 0.12, 0.01, 2), steelDarkMat, 0, 0.59, 0.42);
  addPart(bike, new THREE.CylinderGeometry(0.026, 0.022, 0.032, 16), stitchMat, 0, 0.64, 0.42);

  addPart(
    bike,
    createSmoothRoundedBox(0.062, 0.46, 0.062, 0.009, 2),
    steelMat,
    0,
    0.26,
    -0.24,
    0.14,
  );
  addPart(
    bike,
    createSmoothRoundedBox(0.04, 0.32, 0.04, 0.006, 2),
    chromeMat,
    0,
    0.58,
    -0.28,
    0.14,
  );
  const saddleGeo = loftSmoothProfile(
    [
      { y: -0.028, rx: 0.072, rz: 0.125 },
      { y: 0.015, rx: 0.095, rz: 0.138, oz: -0.01 },
      { y: 0.034, rx: 0.064, rz: 0.112, oz: 0.01 },
    ],
    16,
  );
  addPart(bike, saddleGeo, padMat, 0, 0.755, -0.27);

  addPart(bike, createSmoothRoundedBox(0.06, 0.52, 0.06, 0.009, 2), steelMat, 0, 0.54, 0.45, -0.18);
  addPart(
    bike,
    createSmoothRoundedBox(0.042, 0.28, 0.042, 0.006, 2),
    chromeMat,
    0,
    0.86,
    0.39,
    -0.18,
  );
  const bkBars = new THREE.CylinderGeometry(0.019, 0.019, 0.48, 16);
  bkBars.rotateZ(Math.PI / 2);
  addPart(bike, bkBars, rubberMat, 0, 1.0, 0.36);
  for (const bx of [-0.23, 0.23]) {
    const horn = new THREE.CylinderGeometry(0.018, 0.018, 0.14, 14);
    horn.rotateX(Math.PI / 2 - 0.35);
    addPart(bike, horn, rubberMat, bx, 1.03, 0.42);
  }
  addPart(
    bike,
    createSmoothRoundedBox(0.14, 0.08, 0.04, 0.008, 2),
    steelDarkMat,
    0,
    1.04,
    0.39,
    -0.45,
  );
  addPart(
    bike,
    createSmoothRoundedBox(0.1, 0.052, 0.01, 0.002, 1),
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
  // 14. CONCEPT-STYLE ROWING ERGOMETER (Ergonomic Handle + Fan Cage + Monorail)
  // =========================================================================
  const rower = new THREE.Group();
  addPart(rower, createSmoothRoundedBox(0.12, 0.072, 1.66, 0.012, 2), chromeMat, 0, 0.28, -0.04);
  addPart(rower, createSmoothRoundedBox(0.09, 0.022, 1.64, 0.005, 2), steelDarkMat, 0, 0.32, -0.04);

  addPart(
    rower,
    createSmoothRoundedBox(0.44, 0.048, 0.07, 0.009, 2),
    steelDarkMat,
    0,
    0.026,
    -0.78,
  );
  for (const sx of [-0.15, 0.15]) {
    addPart(
      rower,
      createSmoothRoundedBox(0.048, 0.26, 0.055, 0.007, 2),
      steelMat,
      sx,
      0.15,
      -0.78,
      0,
      0,
      sx > 0 ? 0.38 : -0.38,
    );
  }
  addPart(rower, createSmoothRoundedBox(0.48, 0.05, 0.08, 0.009, 2), steelDarkMat, 0, 0.026, 0.72);
  for (const sx of [-0.17, 0.17]) {
    addPart(
      rower,
      createSmoothRoundedBox(0.052, 0.38, 0.06, 0.008, 2),
      steelMat,
      sx,
      0.21,
      0.72,
      0,
      0,
      sx > 0 ? 0.28 : -0.28,
    );
  }

  const rwCage = new THREE.CylinderGeometry(0.245, 0.245, 0.135, 24);
  rwCage.rotateZ(Math.PI / 2);
  addPart(rower, rwCage, plateDarkMat, 0, 0.44, 0.84);
  const rwRim = new THREE.CylinderGeometry(0.215, 0.215, 0.145, 24);
  rwRim.rotateZ(Math.PI / 2);
  addPart(rower, rwRim, plateCoralMat, 0, 0.44, 0.84, 0, 0, 0, false, true);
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
  addPart(
    rower,
    createSmoothRoundedBox(0.036, 0.32, 0.036, 0.006, 2),
    steelMat,
    0.06,
    0.64,
    0.7,
    0.35,
  );
  addPart(
    rower,
    createSmoothRoundedBox(0.14, 0.11, 0.034, 0.007, 2),
    steelDarkMat,
    0.06,
    0.78,
    0.62,
    -0.32,
  );
  addPart(
    rower,
    createSmoothRoundedBox(0.105, 0.075, 0.01, 0.002, 1),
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

  for (const fx of [-0.14, 0.14]) {
    addPart(
      rower,
      createSmoothRoundedBox(0.1, 0.22, 0.028, 0.006, 2),
      steelDarkMat,
      fx,
      0.3,
      0.58,
      -0.65,
    );
    addPart(
      rower,
      createSmoothRoundedBox(0.11, 0.032, 0.036, 0.005, 2),
      stitchMat,
      fx,
      0.32,
      0.56,
      -0.65,
    );
  }

  const rowerSeat = new THREE.Mesh(createSmoothRoundedBox(0.28, 0.056, 0.24, 0.014, 2), padMat);
  rowerSeat.position.set(0, 0.355, -0.2);
  rowerSeat.castShadow = true;
  addPart(
    rowerSeat,
    createSmoothRoundedBox(0.15, 0.036, 0.18, 0.006, 2),
    steelDarkMat,
    0,
    -0.038,
    0,
  );
  rower.add(rowerSeat);

  // Sculpted Ergonomic Rowing Handle Bar (held by both hands!)
  const rowerHandle = new THREE.Group();
  const rwBar = new THREE.CylinderGeometry(0.017, 0.017, 0.44, 16);
  rwBar.rotateZ(Math.PI / 2);
  addPart(rowerHandle, rwBar, rubberMat);
  for (const sx of [-0.225, 0.225]) {
    const cap = new THREE.CylinderGeometry(0.021, 0.021, 0.016, 14);
    cap.rotateZ(Math.PI / 2);
    addPart(rowerHandle, cap, stitchMat, sx, 0, 0);
  }
  addPart(
    rowerHandle,
    createSmoothRoundedBox(0.044, 0.03, 0.044, 0.006, 2),
    chromeMat,
    0,
    0,
    0.018,
  );
  rower.add(rowerHandle);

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
  // 15. SPEED JUMP ROPE (Sculpted Handles + Dynamic Parabolic Cable Arc)
  // =========================================================================
  const makeJumpRopeHandle = () => {
    const g = new THREE.Group();
    const grip = new THREE.CylinderGeometry(0.015, 0.013, 0.145, 14);
    grip.rotateZ(Math.PI / 2);
    addPart(g, grip, rubberMat);
    const collar = new THREE.CylinderGeometry(0.017, 0.017, 0.024, 14);
    collar.rotateZ(Math.PI / 2);
    addPart(g, collar, stitchMat, 0.072, 0, 0);
    const tip = new THREE.CylinderGeometry(0.008, 0.012, 0.022, 12);
    tip.rotateZ(Math.PI / 2);
    addPart(g, tip, chromeMat, 0.09, 0, 0);
    root.add(g);
    return g;
  };
  const jumpRopeHandleL = makeJumpRopeHandle();
  const jumpRopeHandleR = makeJumpRopeHandle();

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
    benchRack.visible = false;
    benchRack.position.set(0, 0, 0);
    legCurlStation.visible = false;
    legCurlArm.rotation.set(0, 0, 0);
    barbell.visible = false;
    dumbbellL.visible = false;
    dumbbellR.visible = false;
    kettlebell.visible = false;
    pullupRig.visible = false;
    dipBars.visible = false;
    cableTower.visible = false;
    cableHandle.visible = false;
    cableHandle.scale.set(1, 1, 1);
    cableVGrip.visible = false;
    cableRope.visible = false;
    cableRopeLeft.visible = false;
    cableRopeRight.visible = false;
    cableRopeStopL.visible = false;
    cableRopeStopR.visible = false;
    latThighPad.visible = false;
    cableFootPlate.visible = false;
    floorMat.visible = false;
    calfBlock.visible = false;
    legPress.visible = false;
    treadmill.visible = false;
    bike.visible = false;
    rower.visible = false;
    jumpRopeLine.visible = false;
    jumpRopeHandleL.visible = false;
    jumpRopeHandleR.visible = false;
  };
  hideAll();

  return {
    root,
    hideAll,
    flatBench,
    inclineBench,
    benchRack,
    legCurlStation,
    legCurlArm,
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
    cableVGrip,
    cableRope,
    cableRopeLeft,
    cableRopeRight,
    cableRopeStopL,
    cableRopeStopR,
    latThighPad,
    cableFootPlate,
    floorMat,
    calfBlock,
    legPress,
    legPressSled,
    treadmill,
    treadmillStripes,
    bike,
    bikeWheel,
    bikeCranks,
    bikePedalL,
    bikePedalR,
    rower,
    rowerSeat,
    rowerHandle,
    rowerChain,
    jumpRopeLine,
    jumpRopeHandleL,
    jumpRopeHandleR,
  };
}
