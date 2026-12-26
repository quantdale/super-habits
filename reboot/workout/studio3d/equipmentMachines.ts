import * as THREE from 'three';
import { createSmoothRoundedBox, loftSmoothProfile } from '@/reboot/studio3d/sculptKit';
import {
  addPart,
  buildBumperPlate,
  buildPulleyWheel,
  buildUpholsteredPad,
  type EquipmentMaterials,
} from '@/reboot/workout/studio3d/equipmentMaterials';

export type DeclineBenchStation = { root: THREE.Group };
export type PreacherBenchStation = {
  root: THREE.Group;
  /** Machine version: a handle bar turning about the elbows. Hidden on the plain bench. */
  curlMachine: THREE.Group;
  curlLever: THREE.Group;
};
export type SmithRackStation = {
  root: THREE.Group;
  bar: THREE.Group;
  plates: THREE.Group;
  safetyPins: THREE.Group;
};
export type PecDeckStation = { root: THREE.Group; armL: THREE.Group; armR: THREE.Group };
export type LegExtMachineStation = {
  root: THREE.Group;
  arm: THREE.Group;
  lapPad: THREE.Group;
  backrest: THREE.Group;
};
export type HackSquatStation = { root: THREE.Group; sled: THREE.Group };
export type HipMachineStation = {
  root: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  setMode: (mode: 'abduction' | 'adduction') => void;
};
export type RomanChairStation = { root: THREE.Group };
export type CaptainsChairStation = { root: THREE.Group };
export type CableCrossoverStation = {
  root: THREE.Group;
  strandL: THREE.Mesh;
  strandR: THREE.Mesh;
  handleL: THREE.Group;
  handleR: THREE.Group;
  pulleyL: THREE.Group;
  pulleyR: THREE.Group;
};
export type SeatedMachineStation = {
  root: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  strutL: THREE.Mesh;
  strutR: THREE.Mesh;
  chestPad: THREE.Group;
  backPad: THREE.Group;
  rowBoom: THREE.Group;
};
export type SeatedCalfStation = { root: THREE.Group; arm: THREE.Group };
export type AssaultBikeStation = {
  root: THREE.Group;
  fan: THREE.Mesh;
  cranks: THREE.Group;
  pedalL: THREE.Group;
  pedalR: THREE.Group;
  armL: THREE.Group;
  /** Foot rests in front of the pedals, shown only when the legs rest. */
  footPegs: THREE.Group;
  armR: THREE.Group;
};
export type SkiErgStation = {
  root: THREE.Group;
  strandL: THREE.Mesh;
  strandR: THREE.Mesh;
  handleL: THREE.Group;
  handleR: THREE.Group;
};

/** 1. Commercial Decline Bench (-18° pad + twin ankle hook rollers) */
export function buildDeclineBench(m: EquipmentMaterials): DeclineBenchStation {
  const root = new THREE.Group();
  const pad = buildUpholsteredPad(0.32, 0.082, 1.18, m.padMat, m.padBolsterMat, m.stitchMat);
  pad.position.set(0, 0.48, -0.04);
  pad.rotation.x = -0.28; // head end (-Z) lower, knee end (+Z) higher
  root.add(pad);

  // Main angled spine beam & legs
  addPart(
    root,
    createSmoothRoundedBox(0.08, 0.065, 1.12, 0.01, 2),
    m.steelMat,
    0,
    0.4,
    -0.04,
    -0.28,
  );
  addPart(root, createSmoothRoundedBox(0.07, 0.24, 0.07, 0.01, 2), m.steelMat, 0, 0.14, -0.44);
  // Trimmed front leg meets spine underside cleanly at z = 0.44 without piercing pad
  addPart(root, createSmoothRoundedBox(0.07, 0.49, 0.07, 0.01, 2), m.steelMat, 0, 0.275, 0.44);
  for (const lz of [-0.44, 0.44]) {
    addPart(root, createSmoothRoundedBox(0.46, 0.046, 0.072, 0.008, 2), m.steelMat, 0, 0.026, lz);
    for (const fx of [-0.22, 0.22]) {
      addPart(
        root,
        createSmoothRoundedBox(0.056, 0.054, 0.086, 0.008, 2),
        m.rubberMat,
        fx,
        0.027,
        lz,
      );
    }
  }
  // Twin knee & ankle foam roller locks cleanly clear of bench pad (+Z end)
  addPart(
    root,
    createSmoothRoundedBox(0.05, 0.19, 0.05, 0.008, 2),
    m.chromeMat,
    0,
    0.595,
    0.515,
    0.63,
  );
  addPart(
    root,
    createSmoothRoundedBox(0.048, 0.34, 0.048, 0.008, 2),
    m.chromeMat,
    0,
    0.525,
    0.645,
    -0.52,
  );
  for (const [ry, rz] of [
    [0.65, 0.56],
    [0.4, 0.72],
  ] as const) {
    const axle = new THREE.CylinderGeometry(0.015, 0.015, 0.46, 12);
    axle.rotateZ(Math.PI / 2);
    addPart(root, axle, m.chromeMat, 0, ry, rz);
    for (const sx of [-0.16, 0.16]) {
      const roller = new THREE.CylinderGeometry(0.05, 0.05, 0.16, 16);
      roller.rotateZ(Math.PI / 2);
      addPart(root, roller, m.padMat, sx, ry, rz);
      const cap = new THREE.CylinderGeometry(0.051, 0.051, 0.012, 14);
      cap.rotateZ(Math.PI / 2);
      addPart(root, cap, m.stitchMat, sx * 1.54, ry, rz);
    }
  }
  return { root };
}

/** Where the preacher curl machine turns, level with elbows resting on the pad. */
export const CURL_LEVER_PIVOT = { x: 0.31, y: 0.88, z: 0.335 } as const;
export const CURL_LEVER_LENGTH = 0.255;

/** 2. Commercial Preacher Curl Bench (45° arm pad + seat + bar cradle) */
export function buildPreacherBench(m: EquipmentMaterials): PreacherBenchStation {
  const root = new THREE.Group();
  // Heavy floor base frame
  addPart(
    root,
    createSmoothRoundedBox(0.56, 0.048, 0.96, 0.009, 2),
    m.steelDarkMat,
    0,
    0.026,
    0.04,
  );
  for (const [fx, fz] of [
    [-0.26, -0.42],
    [0.26, -0.42],
    [-0.26, 0.5],
    [0.26, 0.5],
  ] as const) {
    addPart(
      root,
      createSmoothRoundedBox(0.065, 0.038, 0.075, 0.007, 2),
      m.rubberMat,
      fx,
      0.019,
      fz,
    );
  }
  // Seat column & upholstered seat
  addPart(root, createSmoothRoundedBox(0.065, 0.44, 0.065, 0.009, 2), m.steelMat, 0, 0.24, -0.22);
  const seat = buildUpholsteredPad(0.32, 0.072, 0.28, m.padMat, m.padBolsterMat, m.stitchMat);
  seat.position.set(0, 0.47, -0.22);
  root.add(seat);

  // Angled 45° arm preacher pad column & plush pad
  addPart(
    root,
    createSmoothRoundedBox(0.068, 0.88, 0.068, 0.01, 2),
    m.steelMat,
    0,
    0.48,
    0.22,
    -0.14,
  );
  const armPad = buildUpholsteredPad(0.54, 0.082, 0.36, m.padMat, m.padBolsterMat, m.stitchMat);
  armPad.position.set(0, 0.868, 0.195);
  armPad.rotation.x = 0.72;
  root.add(armPad);

  // Front chrome barbell catch hooks (wide enough to give knees/shins complete clearance)
  for (const sx of [-0.29, 0.29]) {
    addPart(
      root,
      createSmoothRoundedBox(0.042, 0.52, 0.042, 0.006, 2),
      m.steelDarkMat,
      sx,
      0.3,
      0.44,
    );
    addPart(root, createSmoothRoundedBox(0.036, 0.036, 0.1, 0.005, 2), m.chromeMat, sx, 0.57, 0.46);
    addPart(root, createSmoothRoundedBox(0.036, 0.06, 0.022, 0.004, 2), m.stitchMat, sx, 0.6, 0.5);
  }

  // Selectorized curl lever: side arms pivot level with the elbows and carry the handle bar
  const curlMachine = new THREE.Group();
  const curlLever = new THREE.Group();
  const { x: px, y: py, z: pz } = CURL_LEVER_PIVOT;
  for (const sx of [-px, px]) {
    addPart(
      curlMachine,
      createSmoothRoundedBox(0.044, 0.84, 0.05, 0.008, 2),
      m.steelMat,
      sx,
      0.46,
      pz,
    );
    const hub = new THREE.CylinderGeometry(0.04, 0.04, 0.05, 18);
    hub.rotateZ(Math.PI / 2);
    addPart(curlLever, hub, m.plateCoralMat, sx, 0, 0);
    addPart(
      curlLever,
      createSmoothRoundedBox(0.026, 0.034, CURL_LEVER_LENGTH, 0.006, 2),
      m.steelDarkMat,
      sx,
      0,
      CURL_LEVER_LENGTH / 2,
    );
  }
  const handleBar = new THREE.CylinderGeometry(0.014, 0.014, px * 2, 14);
  handleBar.rotateZ(Math.PI / 2);
  addPart(curlLever, handleBar, m.chromeMat, 0, 0, CURL_LEVER_LENGTH);
  for (const sx of [-0.2, 0.2]) {
    const grip = new THREE.CylinderGeometry(0.019, 0.019, 0.13, 14);
    grip.rotateZ(Math.PI / 2);
    addPart(curlLever, grip, m.rubberMat, sx, 0, CURL_LEVER_LENGTH);
  }
  curlLever.position.set(0, py, pz);
  curlMachine.add(curlLever);
  curlMachine.visible = false;
  root.add(curlMachine);
  return { root, curlMachine, curlLever };
}

/** 3. Commercial Smith Machine / Half Power Rack with sliding bar carriage */
export function buildSmithRack(m: EquipmentMaterials): SmithRackStation {
  const root = new THREE.Group();
  for (const sx of [-0.66, 0.66]) {
    // Base skids & rubber feet
    addPart(root, createSmoothRoundedBox(0.11, 0.052, 0.96, 0.01, 2), m.steelDarkMat, sx, 0.028, 0);
    for (const fz of [-0.46, 0.46]) {
      addPart(
        root,
        createSmoothRoundedBox(0.13, 0.036, 0.09, 0.007, 2),
        m.rubberMat,
        sx,
        0.018,
        fz,
      );
    }
    // Main heavy upright + precision chrome linear guide rod
    addPart(root, createSmoothRoundedBox(0.075, 2.22, 0.075, 0.01, 2), m.steelMat, sx, 1.12, -0.06);
    addPart(root, new THREE.CylinderGeometry(0.016, 0.016, 2.12, 14), m.chromeMat, sx, 1.1, 0.04);
    // Rear stabilizer brace
    addPart(
      root,
      createSmoothRoundedBox(0.055, 0.62, 0.055, 0.008, 2),
      m.steelDarkMat,
      sx,
      0.32,
      -0.26,
      0.52,
    );
    // Adjustable red safety stop block
    addPart(
      root,
      createSmoothRoundedBox(0.068, 0.056, 0.08, 0.008, 2),
      m.stitchMat,
      sx,
      0.54,
      0.04,
    );
  }
  // Overhead crossbar
  addPart(root, createSmoothRoundedBox(1.42, 0.072, 0.088, 0.01, 2), m.steelDarkMat, 0, 2.2, -0.04);
  addPart(root, createSmoothRoundedBox(1.36, 0.042, 0.055, 0.007, 2), m.steelMat, 0, 0.04, -0.4);

  // Toggleable knee-height safety catch arms (shown for Rack Pull)
  const safetyPins = new THREE.Group();
  for (const sx of [-0.66, 0.66]) {
    addPart(
      safetyPins,
      createSmoothRoundedBox(0.056, 0.044, 0.42, 0.008, 2),
      m.steelDarkMat,
      sx,
      0.55,
      0.16,
    );
    addPart(
      safetyPins,
      createSmoothRoundedBox(0.058, 0.014, 0.4, 0.004, 1),
      m.stitchMat,
      sx,
      0.576,
      0.16,
    );
    addPart(
      safetyPins,
      createSmoothRoundedBox(0.056, 0.072, 0.028, 0.005, 2),
      m.steelMat,
      sx,
      0.585,
      0.36,
    );
  }
  safetyPins.visible = false;
  root.add(safetyPins);

  // Sliding Smith Barbell Carriage (height controlled via bar.position.y)
  const bar = new THREE.Group();
  const shaft = new THREE.CylinderGeometry(0.017, 0.017, 1.38, 16);
  shaft.rotateZ(Math.PI / 2);
  addPart(bar, shaft, m.chromeMat);
  for (const kx of [-0.34, 0.34]) {
    const knurl = new THREE.CylinderGeometry(0.0182, 0.0182, 0.28, 16);
    knurl.rotateZ(Math.PI / 2);
    addPart(bar, knurl, m.knurlMat, kx, 0, 0, 0, 0, 0, false, true);
  }
  const plates = new THREE.Group();
  for (const sx of [-1, 1]) {
    // Linear bearing sleeve housing riding on chrome guide rod
    addPart(
      bar,
      createSmoothRoundedBox(0.076, 0.11, 0.076, 0.01, 2),
      m.steelDarkMat,
      sx * 0.66,
      0,
      0,
    );
    const sleeve = new THREE.CylinderGeometry(0.025, 0.025, 0.26, 16);
    sleeve.rotateZ(Math.PI / 2);
    addPart(bar, sleeve, m.chromeMat, sx * 0.81, 0, 0);
    const plate = buildBumperPlate(0.19, 0.05, m.plateCoralMat, m.chromeMat);
    plate.position.x = sx * 0.78;
    plates.add(plate);
  }
  bar.add(plates);
  bar.position.set(0, 1.2, 0.04);
  root.add(bar);

  return { root, bar, plates, safetyPins };
}

/** 4. Commercial Pec Deck / Rear Delt Fly Machine (Dual independently pivoting vertical arms) */
export function buildPecDeck(m: EquipmentMaterials): PecDeckStation {
  const root = new THREE.Group();
  // Base platform + rear weight stack tower
  addPart(
    root,
    createSmoothRoundedBox(0.76, 0.052, 1.18, 0.01, 2),
    m.steelDarkMat,
    0,
    0.026,
    -0.06,
  );
  addPart(root, createSmoothRoundedBox(0.56, 1.88, 0.24, 0.018, 2), m.steelMat, 0, 0.96, -0.52);
  addPart(root, createSmoothRoundedBox(0.42, 1.48, 0.14, 0.01, 2), m.plateDarkMat, 0, 0.88, -0.52);
  addPart(root, createSmoothRoundedBox(0.44, 0.1, 0.16, 0.008, 2), m.plateCoralMat, 0, 1.38, -0.52);

  // Overhead twin-pivot boom (extended forward to +0.26m to anchor z=0.16 cam pivots cleanly)
  addPart(root, createSmoothRoundedBox(0.72, 0.074, 0.8, 0.012, 2), m.steelDarkMat, 0, 1.86, -0.14);

  // Upright seat + vertical chest/back pad
  addPart(root, createSmoothRoundedBox(0.072, 0.44, 0.072, 0.01, 2), m.steelMat, 0, 0.24, 0.16);
  const seat = buildUpholsteredPad(0.36, 0.075, 0.34, m.padMat, m.padBolsterMat, m.stitchMat);
  seat.position.set(0, 0.46, 0.16);
  root.add(seat);

  addPart(root, createSmoothRoundedBox(0.07, 1.14, 0.07, 0.01, 2), m.steelMat, 0, 0.61, -0.02);
  const backPad = buildUpholsteredPad(0.3, 0.078, 0.72, m.padMat, m.padBolsterMat, m.stitchMat);
  backPad.position.set(0, 0.92, 0.02);
  backPad.rotation.x = Math.PI / 2;
  root.add(backPad);

  // Dual pivoting cam arms (pivot Y-rotation sweeps hands from wide to front or rear!)
  const makeArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.26, 1.82, 0.16);
    const cam = new THREE.CylinderGeometry(0.068, 0.068, 0.042, 18);
    addPart(pivot, cam, m.chromeMat, 0, 0, 0);
    // Horizontal outrigger + vertical handle drop rod
    addPart(
      pivot,
      createSmoothRoundedBox(0.044, 0.044, 0.48, 0.008, 2),
      m.steelMat,
      0,
      -0.04,
      0.22,
    );
    addPart(pivot, new THREE.CylinderGeometry(0.018, 0.018, 0.98, 14), m.chromeMat, 0, -0.53, 0.44);
    // Ergonomic vertical rubber grip sleeve centered at hand height (y = 1.82 - 0.84 = 0.98)
    addPart(pivot, new THREE.CylinderGeometry(0.023, 0.023, 0.28, 16), m.rubberMat, 0, -0.84, 0.44);
    addPart(pivot, new THREE.CylinderGeometry(0.026, 0.026, 0.018, 14), m.stitchMat, 0, -0.7, 0.44);
    addPart(
      pivot,
      new THREE.CylinderGeometry(0.026, 0.026, 0.018, 14),
      m.stitchMat,
      0,
      -0.98,
      0.44,
    );
    root.add(pivot);
    return pivot;
  };
  const armL = makeArm(1);
  const armR = makeArm(-1);

  return { root, armL, armR };
}

/** 5. Commercial Seated Leg Extension / Seated Leg Curl Station */
export function buildLegExtMachine(m: EquipmentMaterials): LegExtMachineStation {
  /** The lever turns around the seated figure's knee. */
  const KNEE_Z = 0.36;
  const root = new THREE.Group();
  // Widened frame base cleanly supports side weight stack shroud
  addPart(
    root,
    createSmoothRoundedBox(0.96, 0.052, 1.24, 0.01, 2),
    m.steelDarkMat,
    -0.1,
    0.026,
    0.02,
  );
  addPart(root, createSmoothRoundedBox(0.22, 1.38, 0.44, 0.018, 2), m.steelMat, -0.44, 0.72, -0.06);
  addPart(
    root,
    createSmoothRoundedBox(0.14, 0.96, 0.34, 0.01, 2),
    m.plateDarkMat,
    -0.44,
    0.64,
    -0.06,
  );
  addPart(
    root,
    createSmoothRoundedBox(0.16, 0.08, 0.36, 0.008, 2),
    m.plateCoralMat,
    -0.44,
    0.94,
    -0.06,
  );

  // Seat & angled backrest with grounded support posts
  addPart(root, createSmoothRoundedBox(0.076, 0.48, 0.076, 0.01, 2), m.steelMat, 0, 0.26, -0.04);
  const seat = buildUpholsteredPad(0.42, 0.08, 0.46, m.padMat, m.padBolsterMat, m.stitchMat);
  seat.position.set(0, 0.5, 0.02);
  root.add(seat);

  addPart(root, createSmoothRoundedBox(0.068, 0.8, 0.068, 0.01, 2), m.steelMat, 0, 0.44, -0.32);
  addPart(root, createSmoothRoundedBox(0.06, 0.06, 0.09, 0.008, 2), m.steelDarkMat, 0, 0.82, -0.29);
  const back = buildUpholsteredPad(0.38, 0.08, 0.66, m.padMat, m.padBolsterMat, m.stitchMat);
  back.position.set(0, 0.84, -0.26);
  back.rotation.x = 1.34;
  root.add(back);

  // Side support grab handles mounted on under-seat cross-bracket
  addPart(root, createSmoothRoundedBox(0.56, 0.04, 0.04, 0.007, 2), m.steelMat, 0, 0.44, 0.04);
  for (const sx of [-0.26, 0.26]) {
    addPart(root, createSmoothRoundedBox(0.032, 0.1, 0.032, 0.005, 2), m.steelMat, sx, 0.49, 0.04);
    const grip = new THREE.CylinderGeometry(0.017, 0.017, 0.22, 14);
    grip.rotateX(Math.PI / 2);
    addPart(root, grip, m.rubberMat, sx, 0.54, 0.04);
  }

  // Optional thigh lap hold-down roller (dual-sided chrome stanchions at x = ±0.25 bolted to knee pivot frame!)
  const lapPad = new THREE.Group();
  const lapShaft = new THREE.CylinderGeometry(0.015, 0.015, 0.54, 12);
  lapShaft.rotateZ(Math.PI / 2);
  addPart(lapPad, lapShaft, m.chromeMat, 0, 0.72, 0.18);
  const lapBar = new THREE.CylinderGeometry(0.052, 0.052, 0.44, 16);
  lapBar.rotateZ(Math.PI / 2);
  addPart(lapPad, lapBar, m.padMat, 0, 0.72, 0.18);
  for (const lx of [-0.222, 0.222]) {
    const cap = new THREE.CylinderGeometry(0.053, 0.053, 0.012, 14);
    cap.rotateZ(Math.PI / 2);
    addPart(lapPad, cap, m.stitchMat, lx, 0.72, 0.18);
  }
  for (const sx of [-0.25, 0.25]) {
    addPart(
      lapPad,
      createSmoothRoundedBox(0.038, 0.24, 0.038, 0.006, 2),
      m.chromeMat,
      sx,
      0.61,
      0.18,
    );
    addPart(
      lapPad,
      createSmoothRoundedBox(0.044, 0.044, 0.095, 0.006, 2),
      m.steelDarkMat,
      sx,
      0.5,
      0.215,
    );
  }
  lapPad.position.z = KNEE_Z - 0.25;
  root.add(lapPad);

  // Dual-sided knee-axis pivot stanchions grounded to base + twin lever yoke arms + foam shin/ankle roller
  for (const sx of [-0.25, 0.25]) {
    addPart(
      root,
      createSmoothRoundedBox(0.062, 0.5, 0.068, 0.009, 2),
      m.steelMat,
      sx,
      0.27,
      KNEE_Z,
    );
    const cam = new THREE.CylinderGeometry(0.078, 0.078, 0.048, 20);
    cam.rotateZ(Math.PI / 2);
    addPart(root, cam, m.steelDarkMat, sx, 0.52, KNEE_Z);
  }
  addPart(
    root,
    createSmoothRoundedBox(0.56, 0.048, 0.054, 0.008, 2),
    m.steelDarkMat,
    0,
    0.06,
    KNEE_Z,
  );
  addPart(
    root,
    createSmoothRoundedBox(0.24, 0.048, 0.052, 0.008, 2),
    m.steelDarkMat,
    -0.34,
    0.52,
    0.25,
    0,
    -0.55,
  );
  const arm = new THREE.Group();
  arm.position.set(0, 0.52, KNEE_Z);
  for (const sx of [-0.24, 0.24]) {
    addPart(arm, createSmoothRoundedBox(0.04, 0.325, 0.04, 0.007, 2), m.chromeMat, sx, -0.162, 0);
    addPart(
      arm,
      createSmoothRoundedBox(0.038, 0.038, 0.065, 0.006, 2),
      m.chromeMat,
      sx,
      -0.295,
      0.02,
    );
  }
  const roller = new THREE.CylinderGeometry(0.05, 0.05, 0.46, 18);
  roller.rotateZ(Math.PI / 2);
  addPart(arm, roller, m.padMat, 0, -0.295, 0.04);
  for (const rx of [-0.232, 0.232]) {
    const cap = new THREE.CylinderGeometry(0.052, 0.052, 0.014, 16);
    cap.rotateZ(Math.PI / 2);
    addPart(arm, cap, m.stitchMat, rx, -0.295, 0.04);
  }
  root.add(arm);

  return { root, arm, lapPad, backrest: back };
}

/** 6. Commercial 45° Linear Hack Squat Machine */
export function buildHackSquat(m: EquipmentMaterials): HackSquatStation {
  const root = new THREE.Group();
  // Heavy base frame
  addPart(root, createSmoothRoundedBox(0.84, 0.06, 1.72, 0.012, 2), m.steelDarkMat, 0, 0.032, 0.02);
  // Twin 45° linear chrome rails rising up & back (-Z) from base (z=+0.36) to rear uprights (z=-0.78)
  for (const sx of [-0.32, 0.32]) {
    const rail = new THREE.CylinderGeometry(0.024, 0.024, 1.86, 16);
    addPart(root, rail, m.chromeMat, sx, 0.78, -0.21, -0.66, 0, 0);
    // Lower rail mount bracket seated on base frame
    addPart(root, createSmoothRoundedBox(0.072, 0.08, 0.08, 0.01, 2), m.steelMat, sx, 0.07, 0.36);
    // Rear vertical upright column
    addPart(root, createSmoothRoundedBox(0.064, 1.48, 0.064, 0.01, 2), m.steelMat, sx, 0.76, -0.78);
  }
  addPart(root, createSmoothRoundedBox(0.74, 0.066, 0.08, 0.01, 2), m.steelDarkMat, 0, 1.48, -0.78);

  // Angled diamond-plate foot platform at front (+Z) facing up & back (-Z) toward athlete's soles
  const footPlatform = new THREE.Group();
  footPlatform.position.set(0, 0.25, 0.68);
  footPlatform.rotation.x = 0.72;
  addPart(
    footPlatform,
    createSmoothRoundedBox(0.76, 0.56, 0.056, 0.012, 2),
    m.plateDarkMat,
    0,
    0,
    0,
  );
  for (let i = -2; i <= 2; i++) {
    addPart(
      footPlatform,
      createSmoothRoundedBox(0.66, 0.018, 0.01, 0.002, 1),
      m.rubberMat,
      0,
      i * 0.09,
      -0.03,
      0,
      0,
      0,
      false,
      true,
    );
  }
  root.add(footPlatform);
  // Twin rear support struts grounding the upper half of the footplate to the base
  for (const sx of [-0.26, 0.26]) {
    addPart(root, createSmoothRoundedBox(0.052, 0.36, 0.052, 0.008, 2), m.steelMat, sx, 0.21, 0.78);
  }

  // Sliding Backrest + Twin Shoulder Pads + Steel Carriage Frame & Linear Rail Bushings
  const sled = new THREE.Group();
  const backPad = buildUpholsteredPad(0.42, 0.085, 0.76, m.padMat, m.padBolsterMat, m.stitchMat);
  backPad.rotation.x = 0.92; // cushion faces up & forward (+Z) toward athlete's back
  sled.add(backPad);

  // Steel carriage frame behind backrest bridging both linear rail bushings & weight horns
  for (const [cy, cz] of [
    [0.18, -0.2],
    [-0.19, 0.07],
  ] as const) {
    addPart(
      sled,
      createSmoothRoundedBox(0.68, 0.052, 0.052, 0.008, 2),
      m.steelDarkMat,
      0,
      cy,
      cz,
      0.92,
    );
  }
  addPart(
    sled,
    createSmoothRoundedBox(0.36, 0.044, 0.74, 0.008, 2),
    m.steelMat,
    0,
    -0.036,
    -0.048,
    0.92,
  );
  // Top yoke crossbar connecting backrest carriage to twin shoulder pad arms
  addPart(
    sled,
    createSmoothRoundedBox(0.48, 0.054, 0.054, 0.008, 2),
    m.steelDarkMat,
    0,
    0.34,
    -0.28,
    0.92,
  );

  for (const sx of [-0.17, 0.17]) {
    const side = sx > 0 ? 1 : -1;
    // Linear bearing sleeve riding cleanly on chrome guide rail at x = ±0.32
    addPart(
      sled,
      createSmoothRoundedBox(0.068, 0.56, 0.068, 0.01, 2),
      m.steelDarkMat,
      side * 0.32,
      -0.055,
      -0.072,
      -0.66,
    );
    // Steel shoulder pad mounting arm cantilevered forward from top yoke
    addPart(
      sled,
      createSmoothRoundedBox(0.052, 0.052, 0.24, 0.008, 2),
      m.steelMat,
      sx,
      0.39,
      -0.2,
      -0.65,
    );
    // Shoulder pad above backrest with cushion facing down-back onto athlete's shoulders
    const shPad = buildUpholsteredPad(0.14, 0.085, 0.24, m.padMat, m.padBolsterMat, m.stitchMat);
    shPad.position.set(sx, 0.38, -0.14);
    shPad.rotation.x = Math.PI - 0.65;
    sled.add(shPad);
    // Ergonomic chrome-and-rubber shoulder-pad grab handles projecting forward for natural ~90° elbow bend
    addPart(
      sled,
      createSmoothRoundedBox(0.028, 0.028, 0.24, 0.005, 2),
      m.chromeMat,
      sx + side * 0.05,
      0.34,
      0.06,
      0.55,
    );
    const hGrip = new THREE.CylinderGeometry(0.017, 0.017, 0.16, 14);
    hGrip.rotateX(Math.PI / 2 - 0.55);
    addPart(sled, hGrip, m.rubberMat, sx + side * 0.05, 0.28, 0.17);
    // Side weight horns mounted into carriage bushings + Olympic bumper plates
    const horn = new THREE.CylinderGeometry(0.022, 0.022, 0.22, 14);
    horn.rotateZ(Math.PI / 2);
    addPart(sled, horn, m.chromeMat, side * 0.41, -0.055, -0.072);
    const pl = buildBumperPlate(0.17, 0.048, m.plateCoralMat, m.chromeMat);
    pl.position.set(side * 0.44, -0.055, -0.072);
    sled.add(pl);
  }
  sled.position.set(0, 0.88, -0.14);
  root.add(sled);

  return { root, sled };
}

/** 7. Commercial Seated Hip Abductor / Adductor Machine */
export function buildHipMachine(m: EquipmentMaterials): HipMachineStation {
  const root = new THREE.Group();
  addPart(root, createSmoothRoundedBox(0.72, 0.052, 1.4, 0.01, 2), m.steelDarkMat, 0, 0.026, -0.16);
  // Weight stack sits behind the backrest so the legs stay visible from the front
  addPart(root, createSmoothRoundedBox(0.46, 0.86, 0.24, 0.016, 2), m.steelMat, 0, 0.45, -0.7);
  addPart(root, createSmoothRoundedBox(0.34, 0.6, 0.14, 0.01, 2), m.plateDarkMat, 0, 0.4, -0.7);
  addPart(root, createSmoothRoundedBox(0.36, 0.07, 0.16, 0.008, 2), m.plateCoralMat, 0, 0.62, -0.7);

  // Grounded seat post & backrest post
  addPart(root, createSmoothRoundedBox(0.072, 0.44, 0.072, 0.01, 2), m.steelMat, 0, 0.24, -0.2);
  const seat = buildUpholsteredPad(0.44, 0.078, 0.42, m.padMat, m.padBolsterMat, m.stitchMat);
  seat.position.set(0, 0.48, -0.2);
  root.add(seat);

  addPart(root, createSmoothRoundedBox(0.066, 0.8, 0.066, 0.01, 2), m.steelMat, 0, 0.42, -0.51);
  addPart(
    root,
    createSmoothRoundedBox(0.056, 0.056, 0.08, 0.008, 2),
    m.steelDarkMat,
    0,
    0.8,
    -0.49,
  );
  const back = buildUpholsteredPad(0.38, 0.078, 0.64, m.padMat, m.padBolsterMat, m.stitchMat);
  back.position.set(0, 0.82, -0.46);
  back.rotation.x = 1.32;
  root.add(back);

  // Side support handles connected to seat frame
  addPart(root, createSmoothRoundedBox(0.6, 0.036, 0.036, 0.006, 2), m.steelMat, 0, 0.42, -0.14);
  for (const sx of [-0.28, 0.28]) {
    addPart(root, createSmoothRoundedBox(0.03, 0.12, 0.03, 0.005, 2), m.steelMat, sx, 0.48, -0.14);
    const grip = new THREE.CylinderGeometry(0.016, 0.016, 0.2, 12);
    grip.rotateX(Math.PI / 2);
    addPart(root, grip, m.rubberMat, sx, 0.54, -0.14);
  }

  // Dual pivoting leg arms with grounded pivot stanchions, lateral knee pads & footrest pegs
  const makeLegArm = (side: -1 | 1) => {
    addPart(
      root,
      createSmoothRoundedBox(0.052, 0.42, 0.052, 0.008, 2),
      m.steelMat,
      side * 0.12,
      0.23,
      -0.06,
    );
    addPart(
      root,
      new THREE.CylinderGeometry(0.034, 0.034, 0.044, 14),
      m.chromeMat,
      side * 0.12,
      0.44,
      -0.06,
    );
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.12, 0.44, -0.06);
    addPart(
      pivot,
      createSmoothRoundedBox(0.044, 0.044, 0.44, 0.007, 2),
      m.chromeMat,
      0,
      -0.04,
      0.2,
    );
    // Swivel knee pad assembly flips between outer thighs (abduction) and inner thighs (adduction)
    const padAssembly = new THREE.Group();
    padAssembly.position.set(0, 0, 0.34);
    addPart(
      padAssembly,
      createSmoothRoundedBox(0.095, 0.038, 0.044, 0.006, 2),
      m.chromeMat,
      side * 0.042,
      -0.04,
      0,
    );
    addPart(
      padAssembly,
      createSmoothRoundedBox(0.038, 0.19, 0.044, 0.006, 2),
      m.chromeMat,
      side * 0.082,
      0.048,
      0,
    );
    const kneePad = buildUpholsteredPad(0.16, 0.078, 0.22, m.padMat, m.padBolsterMat, m.stitchMat);
    kneePad.position.set(side * 0.06, 0.125, 0);
    kneePad.rotation.z = side * (Math.PI / 2);
    padAssembly.add(kneePad);
    pivot.add(padAssembly);
    // Footrest peg
    addPart(pivot, createSmoothRoundedBox(0.04, 0.24, 0.04, 0.006, 2), m.steelMat, 0, -0.16, 0.4);
    const peg = new THREE.CylinderGeometry(0.016, 0.016, 0.12, 12);
    peg.rotateZ(Math.PI / 2);
    addPart(pivot, peg, m.rubberMat, side * 0.06, -0.26, 0.4);
    root.add(pivot);
    return { pivot, padAssembly };
  };
  const left = makeLegArm(1);
  const right = makeLegArm(-1);

  const setMode = (mode: 'abduction' | 'adduction') => {
    const rotY = mode === 'adduction' ? Math.PI : 0;
    left.padAssembly.rotation.y = rotY;
    right.padAssembly.rotation.y = rotY;
  };
  setMode('abduction');

  return { root, armL: left.pivot, armR: right.pivot, setMode };
}

/** 8. Commercial 45° Roman Chair / Back Extension & GHD Station */
export function buildRomanChair(m: EquipmentMaterials): RomanChairStation {
  const root = new THREE.Group();
  // Grounded A-frame base
  addPart(root, createSmoothRoundedBox(0.68, 0.05, 1.18, 0.01, 2), m.steelDarkMat, 0, 0.026, 0);
  // Diagonal 45° spine rail connecting rear footplate area cleanly to front vertical post
  addPart(
    root,
    createSmoothRoundedBox(0.08, 0.08, 0.98, 0.012, 2),
    m.steelMat,
    0,
    0.41,
    -0.09,
    -0.72,
  );
  // Front vertical support + twin contoured hip pads facing up & back (-Z) toward athlete's hips
  addPart(root, createSmoothRoundedBox(0.07, 0.72, 0.07, 0.01, 2), m.steelMat, 0, 0.38, 0.28);
  addPart(root, createSmoothRoundedBox(0.36, 0.048, 0.06, 0.008, 2), m.steelDarkMat, 0, 0.7, 0.24);
  // Steel mounting crossbar for side grab handles
  addPart(root, createSmoothRoundedBox(0.62, 0.044, 0.048, 0.007, 2), m.steelMat, 0, 0.6, 0.28);
  for (const sx of [-0.14, 0.14]) {
    const hipPad = buildUpholsteredPad(0.2, 0.085, 0.28, m.padMat, m.padBolsterMat, m.stitchMat);
    hipPad.position.set(sx, 0.74, 0.2);
    hipPad.rotation.x = -0.72; // cushion faces up & -Z toward athlete's hips
    root.add(hipPad);
    // Side dip/support grab handles connected via vertical steel brackets
    addPart(
      root,
      createSmoothRoundedBox(0.034, 0.08, 0.038, 0.005, 2),
      m.steelDarkMat,
      sx * 2.1,
      0.63,
      0.28,
    );
    const handle = new THREE.CylinderGeometry(0.018, 0.018, 0.24, 14);
    handle.rotateX(Math.PI / 2);
    addPart(root, handle, m.rubberMat, sx * 2.1, 0.66, 0.32);
  }
  // Angled diamond steel footplate facing up & forward (+Z) toward athlete's soles
  addPart(
    root,
    createSmoothRoundedBox(0.46, 0.032, 0.28, 0.008, 2),
    m.plateDarkMat,
    0,
    0.14,
    -0.46,
    0.72,
  );
  // Rear calf/ankle lock roller pads mounted on grounded chrome stanchion & horizontal axle
  addPart(root, createSmoothRoundedBox(0.046, 0.22, 0.046, 0.007, 2), m.chromeMat, 0, 0.24, -0.4);
  const ankleAxle = new THREE.CylinderGeometry(0.016, 0.016, 0.48, 12);
  ankleAxle.rotateZ(Math.PI / 2);
  addPart(root, ankleAxle, m.chromeMat, 0, 0.34, -0.4);
  for (const sx of [-0.16, 0.16]) {
    const roller = new THREE.CylinderGeometry(0.052, 0.052, 0.16, 16);
    roller.rotateZ(Math.PI / 2);
    addPart(root, roller, m.padMat, sx, 0.34, -0.4);
  }
  return { root };
}

/** 9. Commercial Captain's Chair / Vertical Knee Raise Tower */
export function buildCaptainsChair(m: EquipmentMaterials): CaptainsChairStation {
  const root = new THREE.Group();
  for (const sx of [-0.31, 0.31]) {
    addPart(root, createSmoothRoundedBox(0.08, 0.05, 0.96, 0.009, 2), m.steelDarkMat, sx, 0.026, 0);
    addPart(root, createSmoothRoundedBox(0.068, 1.56, 0.068, 0.01, 2), m.steelMat, sx, 0.8, -0.24);
    // Horizontal forearm arm-rest beam + plush pad (y = 1.38, shoulder-matched ±0.31m width)
    addPart(root, createSmoothRoundedBox(0.06, 0.05, 0.56, 0.008, 2), m.steelMat, sx, 1.34, 0.04);
    const armPad = buildUpholsteredPad(0.13, 0.075, 0.44, m.padMat, m.padBolsterMat, m.stitchMat);
    armPad.position.set(sx, 1.39, 0.04);
    root.add(armPad);
    // Vertical front chrome hand grip
    addPart(root, new THREE.CylinderGeometry(0.019, 0.019, 0.18, 14), m.rubberMat, sx, 1.48, 0.26);
    // Step-up foot pegs supported by horizontal bar & angled gusset bracket from upright
    addPart(root, createSmoothRoundedBox(0.046, 0.042, 0.38, 0.006, 2), m.steelMat, sx, 0.4, -0.05);
    addPart(
      root,
      createSmoothRoundedBox(0.04, 0.34, 0.04, 0.006, 2),
      m.steelDarkMat,
      sx,
      0.31,
      -0.09,
      1.03,
    );
    addPart(
      root,
      createSmoothRoundedBox(0.14, 0.032, 0.09, 0.006, 2),
      m.plateDarkMat,
      sx,
      0.42,
      0.14,
    );
  }
  // Lower rear tie bar & vertical lumbar/thoracic backrest pad
  addPart(root, createSmoothRoundedBox(0.68, 0.05, 0.06, 0.008, 2), m.steelDarkMat, 0, 0.04, -0.24);
  addPart(root, createSmoothRoundedBox(0.68, 0.06, 0.06, 0.008, 2), m.steelDarkMat, 0, 1.32, -0.24);
  const backPad = buildUpholsteredPad(0.36, 0.08, 0.62, m.padMat, m.padBolsterMat, m.stitchMat);
  backPad.position.set(0, 1.38, -0.16);
  backPad.rotation.x = Math.PI / 2;
  root.add(backPad);
  return { root };
}

/** 10. Commercial Dual-Column Cable Crossover / Functional Trainer */
export function buildCableCrossover(m: EquipmentMaterials): CableCrossoverStation {
  const root = new THREE.Group();
  const colX = 1.08;
  for (const sx of [-colX, colX]) {
    const side = sx > 0 ? 1 : -1;
    addPart(root, createSmoothRoundedBox(0.075, 2.24, 0.075, 0.01, 2), m.steelMat, sx, 1.12, -0.18);
    // Widened base extension cleanly seats both main column and side weight stack
    addPart(
      root,
      createSmoothRoundedBox(0.42, 0.052, 0.64, 0.01, 2),
      m.steelDarkMat,
      sx + side * 0.09,
      0.026,
      -0.18,
    );
    // Chrome trolley slide bar
    addPart(root, new THREE.CylinderGeometry(0.014, 0.014, 2.04, 12), m.chromeMat, sx, 1.1, -0.08);
    // Side weight stack guide rods & seated plate stack
    for (const gz of [-0.3, -0.14]) {
      addPart(
        root,
        new THREE.CylinderGeometry(0.009, 0.009, 1.04, 10),
        m.chromeMat,
        sx + side * 0.14,
        0.57,
        gz,
      );
    }
    addPart(
      root,
      createSmoothRoundedBox(0.18, 0.036, 0.28, 0.006, 2),
      m.rubberMat,
      sx + side * 0.14,
      0.07,
      -0.22,
    );
    addPart(
      root,
      createSmoothRoundedBox(0.16, 0.72, 0.24, 0.01, 2),
      m.plateDarkMat,
      sx + side * 0.14,
      0.44,
      -0.22,
    );
    addPart(
      root,
      createSmoothRoundedBox(0.17, 0.06, 0.25, 0.008, 2),
      m.plateCoralMat,
      sx + side * 0.14,
      0.68,
      -0.22,
    );
    addPart(
      root,
      createSmoothRoundedBox(0.24, 0.044, 0.26, 0.008, 2),
      m.steelDarkMat,
      sx + side * 0.09,
      1.08,
      -0.22,
    );
  }
  // High connecting arch beam
  addPart(
    root,
    createSmoothRoundedBox(colX * 2 + 0.14, 0.075, 0.08, 0.01, 2),
    m.steelDarkMat,
    0,
    2.22,
    -0.18,
  );

  // Adjustable left & right pulley carriages
  const pulleyL = buildPulleyWheel(0.05, m.steelDarkMat, m.plateDarkMat, m.chromeMat);
  pulleyL.position.set(colX - 0.04, 1.72, -0.06);
  const pulleyR = buildPulleyWheel(0.05, m.steelDarkMat, m.plateDarkMat, m.chromeMat);
  pulleyR.position.set(-colX + 0.04, 1.72, -0.06);
  root.add(pulleyL, pulleyR);

  const strandL = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 8), m.cableMat);
  const strandR = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 8), m.cableMat);
  root.add(strandL, strandR);

  // Twin ergonomic D-handles
  const makeDHandle = () => {
    const g = new THREE.Group();
    const grip = new THREE.CylinderGeometry(0.016, 0.016, 0.1, 14);
    addPart(g, grip, m.rubberMat);
    addPart(
      g,
      new THREE.TorusGeometry(0.032, 0.006, 8, 16),
      m.chromeMat,
      0,
      0,
      0.04,
      0,
      Math.PI / 2,
      0,
    );
    root.add(g);
    return g;
  };
  const handleL = makeDHandle();
  const handleR = makeDHandle();

  return { root, strandL, strandR, handleL, handleR, pulleyL, pulleyR };
}

/** 11. Commercial Converging Press / Chest-Supported Machine Row Station */
export function buildSeatedMachine(m: EquipmentMaterials): SeatedMachineStation {
  const root = new THREE.Group();
  addPart(root, createSmoothRoundedBox(0.76, 0.052, 1.18, 0.01, 2), m.steelDarkMat, 0, 0.026, 0);
  // Rear/Front support spine + weight stack column (raised to 1.76m so shoulder press clears cams!)
  addPart(root, createSmoothRoundedBox(0.46, 1.76, 0.24, 0.016, 2), m.steelMat, 0, 0.9, -0.48);
  addPart(root, createSmoothRoundedBox(0.34, 1.16, 0.14, 0.01, 2), m.plateDarkMat, 0, 0.74, -0.48);
  addPart(
    root,
    createSmoothRoundedBox(0.36, 0.08, 0.16, 0.008, 2),
    m.plateCoralMat,
    0,
    1.12,
    -0.48,
  );

  // Wide overhead cantilevered boom + twin outer pivot cams (±0.48m — cleanly outside athlete's shoulders!)
  addPart(root, createSmoothRoundedBox(0.14, 0.076, 0.66, 0.012, 2), m.steelDarkMat, 0, 1.76, -0.2);
  addPart(root, createSmoothRoundedBox(1.04, 0.064, 0.076, 0.01, 2), m.steelMat, 0, 1.72, -0.04);
  for (const px of [-0.48, 0.48]) {
    const pivotCam = new THREE.CylinderGeometry(0.048, 0.048, 0.052, 16);
    pivotCam.rotateZ(Math.PI / 2);
    addPart(root, pivotCam, m.chromeMat, px, 1.72, -0.04);
  }

  // Forward-extended row boom + front cams (shown only in chest-supported machine row mode)
  const rowBoom = new THREE.Group();
  addPart(
    rowBoom,
    createSmoothRoundedBox(0.12, 0.068, 0.54, 0.01, 2),
    m.steelDarkMat,
    0,
    1.74,
    0.25,
  );
  addPart(rowBoom, createSmoothRoundedBox(0.96, 0.06, 0.07, 0.01, 2), m.steelMat, 0, 1.7, 0.5);
  for (const px of [-0.44, 0.44]) {
    const cam = new THREE.CylinderGeometry(0.045, 0.045, 0.05, 16);
    cam.rotateZ(Math.PI / 2);
    addPart(rowBoom, cam, m.chromeMat, px, 1.7, 0.5);
  }
  rowBoom.visible = false;
  root.add(rowBoom);

  // Seat
  addPart(root, createSmoothRoundedBox(0.072, 0.44, 0.072, 0.01, 2), m.steelMat, 0, 0.24, 0.04);
  const seat = buildUpholsteredPad(0.36, 0.075, 0.34, m.padMat, m.padBolsterMat, m.stitchMat);
  seat.position.set(0, 0.47, 0.04);
  root.add(seat);

  // Backrest pad positioned flush behind seated torso (used for Machine Chest Press & Shoulder Press)
  const backPad = new THREE.Group();
  addPart(backPad, createSmoothRoundedBox(0.06, 0.88, 0.06, 0.009, 2), m.steelMat, 0, 0.48, -0.2);
  addPart(
    backPad,
    createSmoothRoundedBox(0.054, 0.054, 0.22, 0.008, 2),
    m.steelDarkMat,
    0,
    0.48,
    -0.33,
  );
  addPart(
    backPad,
    createSmoothRoundedBox(0.054, 0.054, 0.07, 0.008, 2),
    m.steelDarkMat,
    0,
    0.88,
    -0.17,
  );
  const bp = buildUpholsteredPad(0.32, 0.08, 0.7, m.padMat, m.padBolsterMat, m.stitchMat);
  bp.position.set(0, 0.9, -0.13);
  bp.rotation.x = 1.48;
  backPad.add(bp);
  root.add(backPad);

  // Front chest support pad facing -Z toward seated athlete's chest (used for Machine Row)
  const chestPad = new THREE.Group();
  addPart(chestPad, createSmoothRoundedBox(0.056, 0.9, 0.056, 0.008, 2), m.steelMat, 0, 0.49, 0.3);
  addPart(
    chestPad,
    createSmoothRoundedBox(0.05, 0.05, 0.08, 0.007, 2),
    m.steelDarkMat,
    0,
    0.92,
    0.275,
  );
  const cp = buildUpholsteredPad(0.28, 0.08, 0.44, m.padMat, m.padBolsterMat, m.stitchMat);
  cp.position.set(0, 0.94, 0.24);
  cp.rotation.x = -1.42; // cushion faces -Z toward seated athlete's chest
  chestPad.add(cp);
  root.add(chestPad);

  // Twin independent converging lever handles with wide outer elbow-clear bracket (±0.13m)
  const makeLever = (side: -1 | 1) => {
    const g = new THREE.Group();
    const handle = new THREE.CylinderGeometry(0.019, 0.019, 0.18, 14);
    handle.rotateZ(Math.PI / 2);
    addPart(g, handle, m.rubberMat, 0, 0, 0);
    addPart(
      g,
      createSmoothRoundedBox(0.028, 0.028, 0.028, 0.005, 1),
      m.stitchMat,
      side * -0.088,
      0,
      0,
    );
    // Outer offset chrome stub connects handle to strut cleanly OUTSIDE the shoulder/arm!
    addPart(
      g,
      createSmoothRoundedBox(0.075, 0.032, 0.032, 0.005, 2),
      m.steelMat,
      side * 0.105,
      0,
      0,
    );
    addPart(
      g,
      createSmoothRoundedBox(0.038, 0.046, 0.046, 0.006, 2),
      m.steelDarkMat,
      side * 0.138,
      0,
      0,
    );
    root.add(g);
    return g;
  };
  const armL = makeLever(1);
  const armR = makeLever(-1);
  const strutGeo = new THREE.CylinderGeometry(0.019, 0.019, 1, 12);
  const strutL = new THREE.Mesh(strutGeo, m.chromeMat);
  const strutR = new THREE.Mesh(strutGeo, m.chromeMat);
  strutL.castShadow = true;
  strutR.castShadow = true;
  root.add(strutL, strutR);

  return { root, armL, armR, strutL, strutR, chestPad, backPad, rowBoom };
}

/** 12. Commercial Seated Calf Raise Machine */
export function buildSeatedCalf(m: EquipmentMaterials): SeatedCalfStation {
  const root = new THREE.Group();
  addPart(root, createSmoothRoundedBox(0.62, 0.05, 1.14, 0.01, 2), m.steelDarkMat, 0, 0.026, 0.04);
  addPart(root, createSmoothRoundedBox(0.068, 0.44, 0.068, 0.01, 2), m.steelMat, 0, 0.24, -0.26);
  const seat = buildUpholsteredPad(0.36, 0.075, 0.32, m.padMat, m.padBolsterMat, m.stitchMat);
  seat.position.set(0, 0.47, -0.26);
  root.add(seat);

  // Raised steel toe block at front
  addPart(root, createSmoothRoundedBox(0.46, 0.14, 0.14, 0.01, 2), m.plateDarkMat, 0, 0.1, 0.24);
  addPart(root, createSmoothRoundedBox(0.44, 0.016, 0.12, 0.004, 1), m.rubberMat, 0, 0.175, 0.24);

  // Grounded vertical pivot stanchion post from base to pivot (0, 0.36, 0.52)
  addPart(root, createSmoothRoundedBox(0.072, 0.35, 0.072, 0.01, 2), m.steelMat, 0, 0.2, 0.52);
  const pivotAxle = new THREE.CylinderGeometry(0.034, 0.034, 0.11, 16);
  pivotAxle.rotateZ(Math.PI / 2);
  addPart(root, pivotAxle, m.chromeMat, 0, 0.36, 0.52);

  // Pivoting knee-pad lever arm connected directly to pivot (0, 0.36, 0.52)
  const arm = new THREE.Group();
  arm.position.set(0, 0.36, 0.52);
  // Diagonal beam from pivot (0,0,0) cleanly to knee pad crossbar (0, 0.28, -0.34)
  addPart(
    arm,
    createSmoothRoundedBox(0.06, 0.06, 0.46, 0.009, 2),
    m.steelMat,
    0,
    0.14,
    -0.17,
    0.69,
  );
  addPart(
    arm,
    createSmoothRoundedBox(0.36, 0.044, 0.044, 0.007, 2),
    m.steelDarkMat,
    0,
    0.28,
    -0.34,
  );
  for (const sx of [-0.14, 0.14]) {
    // Knee pad cushion flipped to face -Y (down onto athlete's knees!)
    const kPad = buildUpholsteredPad(0.14, 0.075, 0.18, m.padMat, m.padBolsterMat, m.stitchMat);
    kPad.position.set(sx, 0.24, -0.34);
    kPad.rotation.x = Math.PI;
    arm.add(kPad);
  }
  // Symmetric weight horn & dual Olympic bumper plates on both sides of arm beam
  const horn = new THREE.CylinderGeometry(0.02, 0.02, 0.44, 14);
  horn.rotateZ(Math.PI / 2);
  addPart(arm, horn, m.chromeMat, 0, 0.07, -0.085);
  for (const sx of [-1, 1]) {
    const plate = buildBumperPlate(0.16, 0.046, m.plateCoralMat, m.chromeMat);
    plate.position.set(sx * 0.14, 0.07, -0.085);
    arm.add(plate);
    const collar = new THREE.CylinderGeometry(0.032, 0.032, 0.024, 14);
    collar.rotateZ(Math.PI / 2);
    addPart(arm, collar, m.stitchMat, sx * 0.185, 0.07, -0.085);
  }
  root.add(arm);

  return { root, arm };
}

/** 13. Commercial Assault Air Bike (Large Fan + Cranks + Dual Moving Push/Pull Arms) */
export function buildAssaultBike(m: EquipmentMaterials): AssaultBikeStation {
  const root = new THREE.Group();
  addPart(root, createSmoothRoundedBox(0.14, 0.054, 1.28, 0.01, 2), m.steelDarkMat, 0, 0.028, 0.04);
  for (const lz of [-0.54, 0.62]) {
    addPart(root, createSmoothRoundedBox(0.54, 0.048, 0.07, 0.009, 2), m.steelMat, 0, 0.026, lz);
  }
  addPart(
    root,
    createSmoothRoundedBox(0.076, 0.52, 0.08, 0.012, 2),
    m.steelMat,
    0,
    0.32,
    0.22,
    -0.78,
  );

  // Large iconic steel air-resistance fan wheel cage
  const fanGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.12, 24);
  fanGeo.rotateZ(Math.PI / 2);
  const fan = new THREE.Mesh(fanGeo, m.plateDarkMat);
  fan.position.set(0, 0.44, 0.44);
  fan.castShadow = true;
  const fanRim = new THREE.CylinderGeometry(0.27, 0.27, 0.126, 24);
  fanRim.rotateZ(Math.PI / 2);
  addPart(fan, fanRim, m.plateCoralMat, 0, 0, 0, 0, 0, 0, false, true);
  for (let i = 0; i < 6; i++) {
    addPart(fan, new THREE.BoxGeometry(0.132, 0.52, 0.02), m.chromeMat, 0, 0, 0, (i * Math.PI) / 6);
  }
  root.add(fan);

  // Seat post & ergonomic saddle
  addPart(
    root,
    createSmoothRoundedBox(0.064, 0.48, 0.064, 0.009, 2),
    m.steelMat,
    0,
    0.28,
    -0.26,
    0.14,
  );
  addPart(
    root,
    createSmoothRoundedBox(0.042, 0.3, 0.042, 0.006, 2),
    m.chromeMat,
    0,
    0.6,
    -0.3,
    0.14,
  );
  const saddle = loftSmoothProfile(
    [
      { y: -0.028, rx: 0.078, rz: 0.13 },
      { y: 0.016, rx: 0.098, rz: 0.142, oz: -0.01 },
      { y: 0.036, rx: 0.066, rz: 0.116, oz: 0.01 },
    ],
    16,
  );
  addPart(root, saddle, m.padMat, 0, 0.77, -0.29);

  // Console mast
  addPart(
    root,
    createSmoothRoundedBox(0.044, 0.44, 0.044, 0.007, 2),
    m.steelDarkMat,
    0,
    0.86,
    0.42,
    -0.18,
  );
  addPart(
    root,
    createSmoothRoundedBox(0.16, 0.1, 0.038, 0.008, 2),
    m.steelDarkMat,
    0,
    1.08,
    0.38,
    -0.4,
  );
  addPart(
    root,
    createSmoothRoundedBox(0.12, 0.065, 0.01, 0.002, 1),
    m.screenGlowMat,
    0,
    1.082,
    0.358,
    -0.4,
    0,
    0,
    false,
    false,
  );

  // Crankset + self-leveling pedals
  const cranks = new THREE.Group();
  cranks.position.set(0, 0.32, 0.04);
  const axle = new THREE.CylinderGeometry(0.018, 0.018, 0.18, 12);
  axle.rotateZ(Math.PI / 2);
  addPart(cranks, axle, m.chromeMat);
  const makePedal = (side: -1 | 1, zOff: number) => {
    addPart(
      cranks,
      createSmoothRoundedBox(0.018, 0.032, 0.19, 0.005, 2),
      m.chromeMat,
      side * 0.09,
      0,
      zOff * 0.5,
    );
    const p = new THREE.Group();
    p.position.set(side * 0.14, 0, zOff);
    addPart(p, createSmoothRoundedBox(0.085, 0.02, 0.11, 0.005, 2), m.rubberMat, 0, -0.008, 0.015);
    cranks.add(p);
    return p;
  };
  const pedalL = makePedal(1, 0.17);
  const pedalR = makePedal(-1, -0.17);
  root.add(cranks);

  // Dual pivoting push/pull handlebar levers (pivot at fan axle y=0.44, z=0.44)
  const makeAirArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.25, 0.44, 0.44);
    addPart(
      pivot,
      new THREE.CylinderGeometry(0.018, 0.018, 0.72, 14),
      m.steelMat,
      0,
      0.34,
      -0.06,
      -0.16,
    );
    addPart(
      pivot,
      new THREE.CylinderGeometry(0.022, 0.022, 0.24, 14),
      m.rubberMat,
      0,
      0.72,
      -0.14,
      -0.16,
    );
    addPart(
      pivot,
      new THREE.CylinderGeometry(0.024, 0.024, 0.016, 12),
      m.stitchMat,
      0,
      0.84,
      -0.16,
      -0.16,
    );
    root.add(pivot);
    return pivot;
  };
  const armL = makeAirArm(1);
  const armR = makeAirArm(-1);

  const footPegs = new THREE.Group();
  footPegs.visible = false;
  const pegBar = new THREE.CylinderGeometry(0.014, 0.014, 0.46, 12);
  pegBar.rotateZ(Math.PI / 2);
  addPart(footPegs, pegBar, m.steelMat, 0, 0.36, 0.345);
  for (const side of [-1, 1]) {
    const peg = new THREE.CylinderGeometry(0.02, 0.02, 0.1, 12);
    peg.rotateZ(Math.PI / 2);
    addPart(footPegs, peg, m.rubberMat, side * 0.17, 0.36, 0.345);
  }
  root.add(footPegs);

  return { root, fan, cranks, pedalL, pedalR, armL, footPegs, armR };
}

/** 14. Commercial Concept-Style SkiErg Tower */
export function buildSkiErg(m: EquipmentMaterials): SkiErgStation {
  const root = new THREE.Group();
  // Standing wooden/rubber ski deck base extending well back (-0.58..+0.88) for generous arm/upright clearance
  addPart(root, createSmoothRoundedBox(0.7, 0.048, 1.46, 0.01, 2), m.plateDarkMat, 0, 0.024, 0.15);
  addPart(root, createSmoothRoundedBox(0.58, 0.012, 1.06, 0.004, 1), m.rubberMat, 0, 0.052, -0.02);

  // Twin vertical matte-black SkiErg columns & flywheel housing cleanly forward at z=0.80
  for (const sx of [-0.22, 0.22]) {
    addPart(root, createSmoothRoundedBox(0.062, 2.08, 0.075, 0.01, 2), m.steelMat, sx, 1.06, 0.8);
  }
  addPart(root, createSmoothRoundedBox(0.56, 0.09, 0.22, 0.014, 2), m.steelDarkMat, 0, 2.08, 0.74);
  // Twin top pulley sheaves aligned to cable emergence points (±0.20, 2.04, 0.70)
  for (const px of [-0.2, 0.2]) {
    const pulley = buildPulleyWheel(0.042, m.steelDarkMat, m.plateDarkMat, m.chromeMat);
    pulley.position.set(px, 2.04, 0.7);
    root.add(pulley);
  }
  // Flywheel damper cage at mid-height
  const cage = new THREE.CylinderGeometry(0.22, 0.22, 0.12, 22);
  cage.rotateX(Math.PI / 2);
  addPart(root, cage, m.plateDarkMat, 0, 0.56, 0.8);
  const rim = new THREE.CylinderGeometry(0.18, 0.18, 0.13, 22);
  rim.rotateX(Math.PI / 2);
  addPart(root, rim, m.plateCoralMat, 0, 0.56, 0.8, 0, 0, 0, false, true);

  // Horizontal monitor crossbar between columns + performance telemetry monitor
  addPart(root, createSmoothRoundedBox(0.46, 0.048, 0.052, 0.008, 2), m.steelMat, 0, 1.48, 0.78);
  addPart(root, createSmoothRoundedBox(0.16, 0.12, 0.036, 0.007, 2), m.steelDarkMat, 0, 1.48, 0.74);
  addPart(
    root,
    createSmoothRoundedBox(0.12, 0.08, 0.01, 0.002, 1),
    m.screenGlowMat,
    0,
    1.48,
    0.72,
    0,
    0,
    0,
    false,
    false,
  );

  const strandL = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 1, 8), m.cableMat);
  const strandR = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 1, 8), m.cableMat);
  root.add(strandL, strandR);

  const makeSkiHandle = () => {
    const g = new THREE.Group();
    addPart(g, new THREE.CylinderGeometry(0.017, 0.015, 0.14, 14), m.rubberMat);
    addPart(g, new THREE.CylinderGeometry(0.019, 0.019, 0.018, 12), m.stitchMat, 0, 0.072, 0);
    root.add(g);
    return g;
  };
  const handleL = makeSkiHandle();
  const handleR = makeSkiHandle();

  return { root, strandL, strandR, handleL, handleR };
}
