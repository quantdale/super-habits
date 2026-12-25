import * as THREE from 'three';
import { createCurveTube, createSmoothRoundedBox } from '@/reboot/studio3d/sculptKit';
import {
  addPart,
  buildBumperPlate,
  buildUpholsteredPad,
  type EquipmentMaterials,
} from '@/reboot/workout/studio3d/equipmentMaterials';

/** Extra gear for pulling exercises: assisted pull-up carriage, bar towels and a dip belt. */

export type PullAssistStation = {
  root: THREE.Group;
  /** Knee pad and its cross beam; `position.y` is the height of the pad surface. */
  carriage: THREE.Group;
  /** Counterweight, which travels the opposite way to the carriage. */
  stack: THREE.Group;
};
export type BarTowelsProp = { root: THREE.Group };
export type WideNeutralBarProp = { root: THREE.Group };
/** Upright post for band work; move `strap` to set the anchor height. */
export type BandPostProp = { root: THREE.Group; strap: THREE.Group };
/** Seat, thigh pad and two levers that swing about `PULLDOWN_PIVOT`. */
export type PulldownMachineStation = {
  root: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
};
export type CamberedBarProp = { root: THREE.Group };
/** Row handles for a landmine: origin and +Z match the landmine bar's pivot and shaft. */
export type LandmineRowBarsProp = { root: THREE.Group; neutral: THREE.Group; wide: THREE.Group };
export type DipBeltProp = { root: THREE.Group; chains: THREE.Mesh[]; plate: THREE.Group };

/** Knee pad riding on the uprights of `pullupRig`, balanced by a weight stack beside it. */
export function buildPullAssist(m: EquipmentMaterials): PullAssistStation {
  const root = new THREE.Group();
  const carriage = new THREE.Group();
  const pad = buildUpholsteredPad(0.44, 0.07, 0.36, m.padMat, m.padBolsterMat, m.stitchMat);
  pad.position.set(0, -0.035, -0.06);
  carriage.add(pad);
  addPart(carriage, createSmoothRoundedBox(1.24, 0.05, 0.06, 0.01, 2), m.steelMat, 0, -0.1, -0.06);
  for (const sx of [-0.66, 0.66]) {
    addPart(
      carriage,
      createSmoothRoundedBox(0.12, 0.14, 0.13, 0.012, 2),
      m.steelDarkMat,
      sx,
      -0.1,
      0,
    );
  }
  root.add(carriage);

  for (const sz of [-0.14, 0.14]) {
    addPart(root, createSmoothRoundedBox(0.04, 1.7, 0.04, 0.008, 2), m.steelMat, 0.9, 0.85, sz);
  }
  addPart(root, createSmoothRoundedBox(0.3, 0.06, 0.4, 0.01, 2), m.steelDarkMat, 0.86, 0.03, 0);
  addPart(root, createSmoothRoundedBox(0.34, 0.06, 0.34, 0.01, 2), m.steelDarkMat, 0.82, 1.7, 0);
  const stack = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    addPart(
      stack,
      createSmoothRoundedBox(0.16, 0.055, 0.22, 0.006, 1),
      i === 5 ? m.plateCoralMat : m.plateDarkMat,
      0.9,
      i * 0.06,
      0,
    );
  }
  root.add(stack);
  return { root, carriage, stack };
}

/** Two towels folded over a pull-up bar at y 2.22, their ends hanging together to be gripped. */
export function buildBarTowels(m: EquipmentMaterials): BarTowelsProp {
  const root = new THREE.Group();
  for (const sx of [-0.2, 0.2]) {
    for (const sz of [-1, 1]) {
      addPart(
        root,
        createSmoothRoundedBox(0.07, 0.14, 0.014, 0.004, 1),
        m.towelMat,
        sx,
        2.176,
        sz * 0.02,
        sz * 0.13,
      );
    }
    addPart(root, createSmoothRoundedBox(0.07, 0.014, 0.05, 0.004, 1), m.towelMat, sx, 2.25, 0);
    // Gripped rope-like section; the loose end falls in front of the forearm
    addPart(root, new THREE.CylinderGeometry(0.018, 0.018, 0.17, 12), m.towelMat, sx, 2.04, 0);
    addPart(
      root,
      createSmoothRoundedBox(0.075, 0.2, 0.016, 0.004, 1),
      m.towelMat,
      sx,
      1.87,
      0.052,
      -0.3,
    );
  }
  return { root };
}

/** Belt worn on the hips (origin at the pelvis) with a plate hanging between the thighs. */
export function buildDipBelt(m: EquipmentMaterials): DipBeltProp {
  const root = new THREE.Group();
  const belt = new THREE.TorusGeometry(0.148, 0.017, 10, 32);
  belt.rotateX(Math.PI / 2);
  belt.scale(1.07, 1.9, 0.94);
  addPart(root, belt, m.stitchMat, 0, 0.03, 0);
  const chains = [0, 1].map(() => {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 1, 8), m.chromeMat);
    chain.castShadow = true;
    root.add(chain);
    return chain;
  });
  const plate = new THREE.Group();
  const disc = buildBumperPlate(0.15, 0.042, m.plateCoralMat, m.chromeMat);
  disc.rotation.y = Math.PI / 2;
  plate.add(disc);
  root.add(plate);
  return { root, chains, plate };
}

/** Pulldown bar with parallel handles; the origin is midway between the hands at x �0.36. */
export function buildWideNeutralBar(m: EquipmentMaterials): WideNeutralBarProp {
  const root = new THREE.Group();
  const shaft = new THREE.CylinderGeometry(0.014, 0.014, 0.78, 14);
  shaft.rotateZ(Math.PI / 2);
  addPart(root, shaft, m.chromeMat, 0, 0.1, 0);
  for (const sx of [-0.36, 0.36]) {
    const grip = new THREE.CylinderGeometry(0.016, 0.016, 0.14, 14);
    grip.rotateX(Math.PI / 2);
    addPart(root, grip, m.rubberMat, sx, 0, 0);
    for (const sz of [-1, 1]) {
      addPart(
        root,
        createSmoothRoundedBox(0.02, 0.125, 0.012, 0.003, 2),
        m.steelDarkMat,
        sx,
        0.05,
        sz * 0.036,
        sz * -0.62,
      );
    }
  }
  addPart(root, new THREE.TorusGeometry(0.02, 0.005, 8, 16), m.chromeMat, 0, 0.128, 0);
  return { root };
}

export function buildBandPost(m: EquipmentMaterials): BandPostProp {
  const root = new THREE.Group();
  addPart(root, createSmoothRoundedBox(0.08, 2.24, 0.08, 0.01, 2), m.steelMat, 0, 1.12, 0);
  addPart(root, createSmoothRoundedBox(0.6, 0.05, 0.1, 0.01, 2), m.steelDarkMat, 0, 0.026, 0);
  addPart(root, createSmoothRoundedBox(0.1, 0.05, 0.6, 0.01, 2), m.steelDarkMat, 0, 0.026, 0.1);
  const strap = new THREE.Group();
  addPart(strap, createSmoothRoundedBox(0.092, 0.05, 0.092, 0.008, 2), m.stitchMat);
  addPart(strap, new THREE.TorusGeometry(0.02, 0.005, 8, 16), m.chromeMat, 0, 0, -0.06);
  strap.position.y = 1.2;
  root.add(strap);
  return { root, strap };
}

/** Lever geometry of the pulldown machine: pivot behind the shoulders, handles in front. */
export const PULLDOWN_PIVOT = { x: 0.52, y: 1.28, z: -0.56, radius: 0.74 } as const;

export function buildPulldownMachine(m: EquipmentMaterials): PulldownMachineStation {
  const root = new THREE.Group();
  const { x: px, y: py, z: pz, radius } = PULLDOWN_PIVOT;
  addPart(root, createSmoothRoundedBox(0.1, 0.05, 1.3, 0.01, 2), m.steelDarkMat, 0, 0.026, -0.05);
  addPart(root, createSmoothRoundedBox(0.8, 0.05, 0.1, 0.01, 2), m.steelDarkMat, 0, 0.026, -0.62);
  addPart(root, createSmoothRoundedBox(0.09, 1.6, 0.09, 0.01, 2), m.steelMat, 0, 0.82, -0.62);
  addPart(
    root,
    createSmoothRoundedBox(px * 2 + 0.06, 0.08, 0.08, 0.01, 2),
    m.steelMat,
    0,
    py,
    pz - 0.05,
  );
  // Seat and thigh pad
  addPart(root, createSmoothRoundedBox(0.07, 0.4, 0.07, 0.01, 2), m.steelMat, 0, 0.23, 0.04);
  const seat = buildUpholsteredPad(0.36, 0.075, 0.36, m.padMat, m.padBolsterMat, m.stitchMat);
  seat.position.set(0, 0.405, 0.06);
  root.add(seat);
  addPart(root, createSmoothRoundedBox(0.052, 0.64, 0.052, 0.008, 2), m.steelMat, 0, 0.34, 0.52);
  addPart(root, createSmoothRoundedBox(0.054, 0.048, 0.3, 0.008, 2), m.steelDarkMat, 0, 0.63, 0.39);
  for (const sx of [-0.15, 0.15]) {
    const roller = new THREE.CylinderGeometry(0.052, 0.052, 0.2, 18);
    roller.rotateZ(Math.PI / 2);
    addPart(root, roller, m.padMat, sx, 0.63, 0.25);
  }
  const makeArm = (s: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(s * px, py, pz);
    const hub = new THREE.CylinderGeometry(0.05, 0.05, 0.07, 16);
    hub.rotateZ(Math.PI / 2);
    addPart(arm, hub, m.chromeMat);
    addPart(arm, createSmoothRoundedBox(0.04, 0.05, radius, 0.01, 2), m.steelMat, 0, 0, radius / 2);
    // Loaded behind the pivot, so pulling the handle down lifts the plate
    addPart(arm, createSmoothRoundedBox(0.04, 0.05, 0.3, 0.01, 2), m.steelMat, 0, 0, -0.15);
    const plate = buildBumperPlate(0.17, 0.05, m.plateCoralMat, m.chromeMat);
    plate.position.set(s * 0.05, 0, -0.27);
    arm.add(plate);
    const handle = new THREE.CylinderGeometry(0.018, 0.018, 0.34, 14);
    handle.rotateZ(Math.PI / 2);
    addPart(arm, handle, m.rubberMat, -s * 0.17, 0, radius);
    root.add(arm);
    return arm;
  };
  return { root, armL: makeArm(1), armR: makeArm(-1) };
}

/** Barbell whose middle dips below the hands, so it clears a bench the hands pull past. */
export function buildCamberedBar(m: EquipmentMaterials): CamberedBarProp {
  const root = new THREE.Group();
  const shape = [
    [-0.62, 0],
    [-0.27, 0],
    [-0.24, -0.02],
    [-0.21, -0.13],
    [-0.17, -0.15],
    [0.17, -0.15],
    [0.21, -0.13],
    [0.24, -0.02],
    [0.27, 0],
    [0.62, 0],
  ].map(([x, y]) => new THREE.Vector3(x, y, 0));
  addPart(root, createCurveTube(shape, 0.016, 60, 12), m.chromeMat);
  for (const sx of [-1, 1]) {
    const sleeve = new THREE.CylinderGeometry(0.025, 0.025, 0.22, 16);
    sleeve.rotateZ(Math.PI / 2);
    addPart(root, sleeve, m.chromeMat, sx * 0.72, 0, 0);
    const plate = buildBumperPlate(0.17, 0.05, m.plateCoralMat, m.chromeMat);
    plate.position.x = sx * 0.69;
    root.add(plate);
  }
  return { root };
}

export function buildLandmineRowBars(m: EquipmentMaterials): LandmineRowBarsProp {
  const root = new THREE.Group();
  const makeSet = (halfWidth: number, crossZ: number) => {
    const set = new THREE.Group();
    addPart(set, createSmoothRoundedBox(0.07, 0.07, 0.09, 0.01, 2), m.steelDarkMat, 0, 0, crossZ);
    addPart(set, createSmoothRoundedBox(0.04, 0.12, 0.04, 0.006, 2), m.steelMat, 0, 0.06, crossZ);
    const cross = new THREE.CylinderGeometry(0.016, 0.016, halfWidth * 2, 14);
    cross.rotateZ(Math.PI / 2);
    addPart(set, cross, m.steelMat, 0, 0.115, crossZ);
    set.visible = false;
    root.add(set);
    return set;
  };
  const neutral = makeSet(0.246, 1.12);
  const wide = makeSet(0.47, 1.22);
  for (const sx of [-1, 1]) {
    const upright = new THREE.CylinderGeometry(0.018, 0.018, 0.18, 14);
    upright.rotateX(Math.PI / 2);
    addPart(neutral, upright, m.rubberMat, sx * 0.23, 0.115, 1.21);
    const grip = new THREE.CylinderGeometry(0.0185, 0.0185, 0.17, 14);
    grip.rotateZ(Math.PI / 2);
    addPart(wide, grip, m.rubberMat, sx * 0.38, 0.115, 1.22);
  }
  return { root, neutral, wide };
}
