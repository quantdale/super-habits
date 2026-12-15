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
export type PreacherBenchStation = { root: THREE.Group };
export type SmithRackStation = { root: THREE.Group; bar: THREE.Group };
export type PecDeckStation = { root: THREE.Group; armL: THREE.Group; armR: THREE.Group };
export type LegExtMachineStation = { root: THREE.Group; arm: THREE.Group; lapPad: THREE.Group };
export type HackSquatStation = { root: THREE.Group; sled: THREE.Group };
export type HipMachineStation = { root: THREE.Group; armL: THREE.Group; armR: THREE.Group };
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
  chestPad: THREE.Group;
  backPad: THREE.Group;
};
export type SeatedCalfStation = { root: THREE.Group; arm: THREE.Group };
export type AssaultBikeStation = {
  root: THREE.Group;
  fan: THREE.Mesh;
  cranks: THREE.Group;
  pedalL: THREE.Group;
  pedalR: THREE.Group;
  armL: THREE.Group;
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
  addPart(root, createSmoothRoundedBox(0.07, 0.54, 0.07, 0.01, 2), m.steelMat, 0, 0.3, 0.42);
  for (const lz of [-0.44, 0.46]) {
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
  // Twin knee & ankle foam roller locks at +Z end
  addPart(
    root,
    createSmoothRoundedBox(0.052, 0.34, 0.052, 0.008, 2),
    m.chromeMat,
    0,
    0.46,
    0.54,
    0.38,
  );
  for (const [ry, rz] of [
    [0.64, 0.49],
    [0.36, 0.62],
  ] as const) {
    for (const sx of [-0.15, 0.15]) {
      const roller = new THREE.CylinderGeometry(0.05, 0.05, 0.16, 16);
      roller.rotateZ(Math.PI / 2);
      addPart(root, roller, m.padMat, sx, ry, rz);
      const cap = new THREE.CylinderGeometry(0.051, 0.051, 0.012, 14);
      cap.rotateZ(Math.PI / 2);
      addPart(root, cap, m.stitchMat, sx * 1.56, ry, rz);
    }
  }
  return { root };
}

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
  const armPad = buildUpholsteredPad(0.54, 0.085, 0.36, m.padMat, m.padBolsterMat, m.stitchMat);
  armPad.position.set(0, 0.91, 0.16);
  armPad.rotation.x = 0.72;
  root.add(armPad);

  // Front chrome barbell catch hooks
  for (const sx of [-0.26, 0.26]) {
    addPart(
      root,
      createSmoothRoundedBox(0.042, 0.52, 0.042, 0.006, 2),
      m.steelDarkMat,
      sx,
      0.3,
      0.42,
    );
    addPart(root, createSmoothRoundedBox(0.036, 0.036, 0.1, 0.005, 2), m.chromeMat, sx, 0.57, 0.44);
    addPart(root, createSmoothRoundedBox(0.036, 0.06, 0.022, 0.004, 2), m.stitchMat, sx, 0.6, 0.48);
  }
  return { root };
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
    bar.add(plate);
  }
  bar.position.set(0, 1.2, 0.04);
  root.add(bar);

  return { root, bar };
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

  // Overhead twin-pivot boom
  addPart(root, createSmoothRoundedBox(0.72, 0.074, 0.68, 0.012, 2), m.steelDarkMat, 0, 1.86, -0.2);

  // Upright seat + vertical chest/back pad
  addPart(root, createSmoothRoundedBox(0.072, 0.44, 0.072, 0.01, 2), m.steelMat, 0, 0.24, 0.16);
  const seat = buildUpholsteredPad(0.36, 0.075, 0.34, m.padMat, m.padBolsterMat, m.stitchMat);
  seat.position.set(0, 0.46, 0.16);
  root.add(seat);

  addPart(root, createSmoothRoundedBox(0.07, 0.92, 0.07, 0.01, 2), m.steelMat, 0, 0.72, -0.04);
  const backPad = buildUpholsteredPad(0.3, 0.078, 0.72, m.padMat, m.padBolsterMat, m.stitchMat);
  backPad.position.set(0, 0.92, 0.0);
  backPad.rotation.x = Math.PI / 2;
  root.add(backPad);

  // Dual pivoting cam arms (pivot Y-rotation sweeps hands from wide to front or rear!)
  const makeArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.26, 1.82, -0.02);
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
    addPart(pivot, new THREE.CylinderGeometry(0.018, 0.018, 0.86, 14), m.chromeMat, 0, -0.47, 0.44);
    // Ergonomic vertical rubber grip sleeve at shoulder height (y = 1.82 - 0.72 = 1.10)
    addPart(pivot, new THREE.CylinderGeometry(0.023, 0.023, 0.28, 16), m.rubberMat, 0, -0.72, 0.44);
    addPart(
      pivot,
      new THREE.CylinderGeometry(0.026, 0.026, 0.018, 14),
      m.stitchMat,
      0,
      -0.58,
      0.44,
    );
    addPart(
      pivot,
      new THREE.CylinderGeometry(0.026, 0.026, 0.018, 14),
      m.stitchMat,
      0,
      -0.86,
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
  const root = new THREE.Group();
  // Frame & side weight stack shroud
  addPart(root, createSmoothRoundedBox(0.76, 0.052, 1.24, 0.01, 2), m.steelDarkMat, 0, 0.026, 0.02);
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

  // Seat & angled backrest
  addPart(root, createSmoothRoundedBox(0.076, 0.48, 0.076, 0.01, 2), m.steelMat, 0, 0.26, -0.04);
  const seat = buildUpholsteredPad(0.42, 0.08, 0.46, m.padMat, m.padBolsterMat, m.stitchMat);
  seat.position.set(0, 0.5, 0.02);
  root.add(seat);

  const back = buildUpholsteredPad(0.38, 0.08, 0.66, m.padMat, m.padBolsterMat, m.stitchMat);
  back.position.set(0, 0.84, -0.26);
  back.rotation.x = 1.34;
  root.add(back);

  // Side support grab handles
  for (const sx of [-0.26, 0.26]) {
    const grip = new THREE.CylinderGeometry(0.017, 0.017, 0.22, 14);
    grip.rotateX(Math.PI / 2);
    addPart(root, grip, m.rubberMat, sx, 0.54, 0.04);
  }

  // Optional thigh lap hold-down roller (visible for Seated Leg Curl)
  const lapPad = new THREE.Group();
  const lapBar = new THREE.CylinderGeometry(0.052, 0.052, 0.44, 16);
  lapBar.rotateZ(Math.PI / 2);
  addPart(lapPad, lapBar, m.padMat, 0, 0.69, 0.18);
  addPart(
    lapPad,
    createSmoothRoundedBox(0.04, 0.26, 0.04, 0.006, 2),
    m.chromeMat,
    -0.24,
    0.58,
    0.18,
  );
  root.add(lapPad);

  // Knee-axis pivot cam + lever arm + foam shin/ankle roller (origin at knee axis: y=0.52, z=0.25)
  const cam = new THREE.CylinderGeometry(0.08, 0.08, 0.048, 20);
  cam.rotateZ(Math.PI / 2);
  addPart(root, cam, m.steelDarkMat, -0.25, 0.52, 0.25);
  const arm = new THREE.Group();
  arm.position.set(0, 0.52, 0.25);
  addPart(arm, createSmoothRoundedBox(0.042, 0.42, 0.042, 0.007, 2), m.chromeMat, -0.24, -0.21, 0);
  const roller = new THREE.CylinderGeometry(0.05, 0.05, 0.46, 18);
  roller.rotateZ(Math.PI / 2);
  addPart(arm, roller, m.padMat, 0, -0.39, 0.04);
  for (const rx of [-0.232, 0.232]) {
    const cap = new THREE.CylinderGeometry(0.052, 0.052, 0.014, 16);
    cap.rotateZ(Math.PI / 2);
    addPart(arm, cap, m.stitchMat, rx, -0.39, 0.04);
  }
  root.add(arm);

  return { root, arm, lapPad };
}

/** 6. Commercial 45° Linear Hack Squat Machine */
export function buildHackSquat(m: EquipmentMaterials): HackSquatStation {
  const root = new THREE.Group();
  // Heavy base frame
  addPart(root, createSmoothRoundedBox(0.84, 0.06, 1.72, 0.012, 2), m.steelDarkMat, 0, 0.032, 0.02);
  // Twin 45° linear chrome rails rising toward -Z
  for (const sx of [-0.32, 0.32]) {
    const rail = new THREE.CylinderGeometry(0.024, 0.024, 1.95, 16);
    addPart(root, rail, m.chromeMat, sx, 0.82, -0.18, 0.66, 0, 0);
    addPart(root, createSmoothRoundedBox(0.064, 1.48, 0.064, 0.01, 2), m.steelMat, sx, 0.76, -0.78);
  }
  addPart(root, createSmoothRoundedBox(0.74, 0.066, 0.08, 0.01, 2), m.steelDarkMat, 0, 1.48, -0.78);

  // Angled diamond-plate foot platform at front (+Z)
  addPart(
    root,
    createSmoothRoundedBox(0.76, 0.56, 0.056, 0.012, 2),
    m.plateDarkMat,
    0,
    0.26,
    0.66,
    -0.88,
  );

  // Sliding Backrest + Twin Shoulder Pads Carriage
  const sled = new THREE.Group();
  const backPad = buildUpholsteredPad(0.42, 0.085, 0.76, m.padMat, m.padBolsterMat, m.stitchMat);
  backPad.rotation.x = -0.92;
  sled.add(backPad);
  for (const sx of [-0.17, 0.17]) {
    const shPad = buildUpholsteredPad(0.14, 0.085, 0.24, m.padMat, m.padBolsterMat, m.stitchMat);
    shPad.position.set(sx, 0.36, 0.08);
    shPad.rotation.x = 0.28;
    sled.add(shPad);
    // Side weight horns with Olympic bumper plates
    const horn = new THREE.CylinderGeometry(0.022, 0.022, 0.22, 14);
    horn.rotateZ(Math.PI / 2);
    addPart(sled, horn, m.chromeMat, sx * 2.1, -0.06, -0.1);
    const pl = buildBumperPlate(0.17, 0.048, m.plateCoralMat, m.chromeMat);
    pl.position.set(sx * 2.25, -0.06, -0.1);
    sled.add(pl);
  }
  sled.position.set(0, 0.88, -0.14);
  root.add(sled);

  return { root, sled };
}

/** 7. Commercial Seated Hip Abductor / Adductor Machine */
export function buildHipMachine(m: EquipmentMaterials): HipMachineStation {
  const root = new THREE.Group();
  addPart(root, createSmoothRoundedBox(0.72, 0.052, 1.24, 0.01, 2), m.steelDarkMat, 0, 0.026, 0.08);
  // Front weight stack housing
  addPart(root, createSmoothRoundedBox(0.48, 1.32, 0.26, 0.018, 2), m.steelMat, 0, 0.68, 0.66);
  addPart(root, createSmoothRoundedBox(0.36, 0.92, 0.14, 0.01, 2), m.plateDarkMat, 0, 0.6, 0.66);
  addPart(root, createSmoothRoundedBox(0.38, 0.08, 0.16, 0.008, 2), m.plateCoralMat, 0, 0.86, 0.66);

  // Seat & reclined backrest
  const seat = buildUpholsteredPad(0.44, 0.078, 0.42, m.padMat, m.padBolsterMat, m.stitchMat);
  seat.position.set(0, 0.48, -0.2);
  root.add(seat);
  const back = buildUpholsteredPad(0.38, 0.078, 0.64, m.padMat, m.padBolsterMat, m.stitchMat);
  back.position.set(0, 0.82, -0.46);
  back.rotation.x = 1.32;
  root.add(back);

  // Dual pivoting leg arms with lateral knee pads & footrest pegs
  const makeLegArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.12, 0.44, -0.06);
    addPart(
      pivot,
      createSmoothRoundedBox(0.044, 0.044, 0.42, 0.007, 2),
      m.chromeMat,
      0,
      -0.04,
      0.2,
    );
    const kneePad = buildUpholsteredPad(0.08, 0.16, 0.22, m.padMat, m.padBolsterMat, m.stitchMat);
    kneePad.position.set(side * 0.06, 0.12, 0.34);
    pivot.add(kneePad);
    // Footrest peg
    addPart(pivot, createSmoothRoundedBox(0.04, 0.24, 0.04, 0.006, 2), m.steelMat, 0, -0.16, 0.4);
    const peg = new THREE.CylinderGeometry(0.016, 0.016, 0.12, 12);
    peg.rotateZ(Math.PI / 2);
    addPart(pivot, peg, m.rubberMat, side * 0.06, -0.26, 0.4);
    root.add(pivot);
    return pivot;
  };
  const armL = makeLegArm(1);
  const armR = makeLegArm(-1);

  return { root, armL, armR };
}

/** 8. Commercial 45° Roman Chair / Back Extension & GHD Station */
export function buildRomanChair(m: EquipmentMaterials): RomanChairStation {
  const root = new THREE.Group();
  // Grounded A-frame base
  addPart(root, createSmoothRoundedBox(0.68, 0.05, 1.18, 0.01, 2), m.steelDarkMat, 0, 0.026, 0);
  // Diagonal 45° spine rail
  addPart(
    root,
    createSmoothRoundedBox(0.08, 0.08, 1.08, 0.012, 2),
    m.steelMat,
    0,
    0.44,
    -0.06,
    -0.72,
  );
  // Front vertical support & twin contoured hip pads (at y=0.76, z=0.22)
  addPart(root, createSmoothRoundedBox(0.07, 0.72, 0.07, 0.01, 2), m.steelMat, 0, 0.38, 0.28);
  for (const sx of [-0.14, 0.14]) {
    const hipPad = buildUpholsteredPad(0.2, 0.085, 0.28, m.padMat, m.padBolsterMat, m.stitchMat);
    hipPad.position.set(sx, 0.74, 0.2);
    hipPad.rotation.x = 0.72;
    root.add(hipPad);
    // Side dip/support grab handles
    const handle = new THREE.CylinderGeometry(0.018, 0.018, 0.24, 14);
    handle.rotateX(Math.PI / 2);
    addPart(root, handle, m.rubberMat, sx * 2.1, 0.66, 0.32);
  }
  // Rear calf/ankle lock roller pads + diamond steel footplate (at z=-0.46)
  addPart(
    root,
    createSmoothRoundedBox(0.46, 0.032, 0.28, 0.008, 2),
    m.plateDarkMat,
    0,
    0.12,
    -0.46,
    -0.68,
  );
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
  for (const sx of [-0.36, 0.36]) {
    addPart(root, createSmoothRoundedBox(0.08, 0.05, 0.96, 0.009, 2), m.steelDarkMat, sx, 0.026, 0);
    addPart(root, createSmoothRoundedBox(0.068, 1.56, 0.068, 0.01, 2), m.steelMat, sx, 0.8, -0.24);
    // Horizontal forearm arm-rest beam + plush pad (y = 1.38)
    addPart(root, createSmoothRoundedBox(0.06, 0.05, 0.56, 0.008, 2), m.steelMat, sx, 1.34, 0.04);
    const armPad = buildUpholsteredPad(0.13, 0.075, 0.44, m.padMat, m.padBolsterMat, m.stitchMat);
    armPad.position.set(sx, 1.39, 0.04);
    root.add(armPad);
    // Vertical front chrome hand grip
    addPart(root, new THREE.CylinderGeometry(0.019, 0.019, 0.18, 14), m.rubberMat, sx, 1.48, 0.26);
    // Step-up foot pegs
    addPart(
      root,
      createSmoothRoundedBox(0.14, 0.032, 0.09, 0.006, 2),
      m.plateDarkMat,
      sx,
      0.42,
      0.14,
    );
  }
  // Vertical lumbar/thoracic backrest pad
  addPart(root, createSmoothRoundedBox(0.76, 0.06, 0.06, 0.008, 2), m.steelDarkMat, 0, 1.32, -0.24);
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
    addPart(root, createSmoothRoundedBox(0.075, 2.24, 0.075, 0.01, 2), m.steelMat, sx, 1.12, -0.18);
    addPart(
      root,
      createSmoothRoundedBox(0.24, 0.052, 0.64, 0.01, 2),
      m.steelDarkMat,
      sx,
      0.026,
      -0.18,
    );
    // Chrome trolley slide bar
    addPart(root, new THREE.CylinderGeometry(0.014, 0.014, 2.04, 12), m.chromeMat, sx, 1.1, -0.08);
    // Compact side weight stack
    addPart(
      root,
      createSmoothRoundedBox(0.16, 0.72, 0.24, 0.01, 2),
      m.plateDarkMat,
      sx + (sx > 0 ? 0.12 : -0.12),
      0.54,
      -0.22,
    );
    addPart(
      root,
      createSmoothRoundedBox(0.17, 0.06, 0.25, 0.008, 2),
      m.plateCoralMat,
      sx + (sx > 0 ? 0.12 : -0.12),
      0.78,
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
    const grip = new THREE.CylinderGeometry(0.016, 0.016, 0.13, 14);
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
  // Rear/Front support spine + weight stack column
  addPart(root, createSmoothRoundedBox(0.46, 1.54, 0.24, 0.016, 2), m.steelMat, 0, 0.79, -0.48);
  addPart(root, createSmoothRoundedBox(0.34, 1.04, 0.14, 0.01, 2), m.plateDarkMat, 0, 0.68, -0.48);
  addPart(
    root,
    createSmoothRoundedBox(0.36, 0.08, 0.16, 0.008, 2),
    m.plateCoralMat,
    0,
    1.04,
    -0.48,
  );

  // Seat
  addPart(root, createSmoothRoundedBox(0.072, 0.44, 0.072, 0.01, 2), m.steelMat, 0, 0.24, 0.04);
  const seat = buildUpholsteredPad(0.36, 0.075, 0.34, m.padMat, m.padBolsterMat, m.stitchMat);
  seat.position.set(0, 0.47, 0.04);
  root.add(seat);

  // Backrest pad (used for Machine Chest Press & Shoulder Press)
  const backPad = new THREE.Group();
  const bp = buildUpholsteredPad(0.32, 0.08, 0.7, m.padMat, m.padBolsterMat, m.stitchMat);
  bp.position.set(0, 0.9, -0.18);
  bp.rotation.x = 1.48;
  backPad.add(bp);
  root.add(backPad);

  // Front chest support pad (used for Chest-Supported Machine Row)
  const chestPad = new THREE.Group();
  addPart(
    chestPad,
    createSmoothRoundedBox(0.056, 0.74, 0.056, 0.008, 2),
    m.steelMat,
    0,
    0.42,
    0.34,
  );
  const cp = buildUpholsteredPad(0.28, 0.08, 0.44, m.padMat, m.padBolsterMat, m.stitchMat);
  cp.position.set(0, 0.94, 0.28);
  cp.rotation.x = 1.42;
  chestPad.add(cp);
  root.add(chestPad);

  // Twin independent converging lever arms
  const makeLever = (side: -1 | 1) => {
    const g = new THREE.Group();
    const handle = new THREE.CylinderGeometry(0.019, 0.019, 0.2, 14);
    handle.rotateZ(Math.PI / 2);
    addPart(g, handle, m.rubberMat, 0, 0, 0);
    addPart(
      g,
      createSmoothRoundedBox(0.036, 0.48, 0.044, 0.007, 2),
      m.chromeMat,
      side * 0.08,
      0.24,
      -0.04,
    );
    addPart(g, createSmoothRoundedBox(0.03, 0.03, 0.03, 0.005, 1), m.stitchMat, side * -0.09, 0, 0);
    root.add(g);
    return g;
  };
  const armL = makeLever(1);
  const armR = makeLever(-1);

  return { root, armL, armR, chestPad, backPad };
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

  // Pivoting knee-pad lever arm (pivots at front z=0.52)
  const arm = new THREE.Group();
  arm.position.set(0, 0.36, 0.52);
  addPart(
    arm,
    createSmoothRoundedBox(0.06, 0.06, 0.56, 0.009, 2),
    m.steelMat,
    0,
    0.16,
    -0.24,
    -0.22,
  );
  for (const sx of [-0.14, 0.14]) {
    const kPad = buildUpholsteredPad(0.14, 0.075, 0.18, m.padMat, m.padBolsterMat, m.stitchMat);
    kPad.position.set(sx, 0.26, -0.34);
    arm.add(kPad);
  }
  const horn = new THREE.CylinderGeometry(0.02, 0.02, 0.24, 14);
  horn.rotateZ(Math.PI / 2);
  addPart(arm, horn, m.chromeMat, 0, 0.14, -0.02);
  const plate = buildBumperPlate(0.16, 0.046, m.plateCoralMat, m.chromeMat);
  plate.position.set(0.14, 0.14, -0.02);
  arm.add(plate);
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

  return { root, fan, cranks, pedalL, pedalR, armL, armR };
}

/** 14. Commercial Concept-Style SkiErg Tower */
export function buildSkiErg(m: EquipmentMaterials): SkiErgStation {
  const root = new THREE.Group();
  // Standing wooden/rubber ski deck base
  addPart(root, createSmoothRoundedBox(0.68, 0.048, 1.22, 0.01, 2), m.plateDarkMat, 0, 0.024, 0.14);
  addPart(root, createSmoothRoundedBox(0.56, 0.012, 0.92, 0.004, 1), m.rubberMat, 0, 0.052, 0.02);

  // Twin vertical matte-black SkiErg columns & flywheel housing at z=0.68
  for (const sx of [-0.22, 0.22]) {
    addPart(root, createSmoothRoundedBox(0.062, 2.08, 0.075, 0.01, 2), m.steelMat, sx, 1.06, 0.68);
  }
  addPart(root, createSmoothRoundedBox(0.56, 0.09, 0.22, 0.014, 2), m.steelDarkMat, 0, 2.08, 0.62);
  // Flywheel damper cage at mid-height
  const cage = new THREE.CylinderGeometry(0.22, 0.22, 0.12, 22);
  cage.rotateX(Math.PI / 2);
  addPart(root, cage, m.plateDarkMat, 0, 0.56, 0.68);
  const rim = new THREE.CylinderGeometry(0.18, 0.18, 0.13, 22);
  rim.rotateX(Math.PI / 2);
  addPart(root, rim, m.plateCoralMat, 0, 0.56, 0.68, 0, 0, 0, false, true);

  // Performance telemetry monitor
  addPart(root, createSmoothRoundedBox(0.16, 0.12, 0.036, 0.007, 2), m.steelDarkMat, 0, 1.48, 0.62);
  addPart(
    root,
    createSmoothRoundedBox(0.12, 0.08, 0.01, 0.002, 1),
    m.screenGlowMat,
    0,
    1.48,
    0.6,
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
