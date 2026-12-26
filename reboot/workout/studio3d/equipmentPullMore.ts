import * as THREE from 'three';
import { createSmoothRoundedBox } from '@/reboot/studio3d/sculptKit';
import {
  addPart,
  buildBumperPlate,
  type EquipmentMaterials,
} from '@/reboot/workout/studio3d/equipmentMaterials';

/** More gear for pulling: a thick axle, wall bars, a hangboard, wrist cuffs and cloth tails. */

export type AxleBarProp = { root: THREE.Group };
export type GhdBenchProp = { root: THREE.Group };
export type StallBarsProp = { root: THREE.Group };
export type HangboardProp = { root: THREE.Group };
/** Padded cuffs, each with its own cable; the axis of a cuff is local Y. */
export type WristCuffsProp = {
  root: THREE.Group;
  cuffL: THREE.Group;
  cuffR: THREE.Group;
  cableL: THREE.Mesh;
  cableR: THREE.Mesh;
};
/** Folded towels or lapels: unit lengths of cloth to stretch between two points. */
export type ClothTailsProp = { root: THREE.Group; tailL: THREE.Mesh; tailR: THREE.Mesh };

const rod = (radius: number, length: number, axis: 'x' | 'y' | 'z' = 'y') => {
  const geometry = new THREE.CylinderGeometry(radius, radius, length, 18);
  if (axis === 'x') geometry.rotateZ(Math.PI / 2);
  if (axis === 'z') geometry.rotateX(Math.PI / 2);
  return geometry;
};

/** Smooth bar twice as thick as a barbell, its axis along X. */
export function buildAxleBar(m: EquipmentMaterials): AxleBarProp {
  const root = new THREE.Group();
  addPart(root, rod(0.026, 1.86, 'x'), m.steelMat);
  for (const side of [-1, 1]) {
    addPart(root, rod(0.042, 0.024, 'x'), m.steelDarkMat, side * 0.615, 0, 0);
    const big = buildBumperPlate(0.205, 0.054, m.plateDarkMat, m.chromeMat);
    big.position.x = side * 0.665;
    const small = buildBumperPlate(0.158, 0.042, m.plateCoralMat, m.chromeMat);
    small.position.x = side * 0.732;
    root.add(big, small);
  }
  return { root };
}

/** Wall bars behind the athlete; the top rung stands out in front, level with a pull-up bar. */
export function buildStallBars(m: EquipmentMaterials): StallBarsProp {
  const root = new THREE.Group();
  for (const x of [-0.56, 0, 0.56]) {
    addPart(root, createSmoothRoundedBox(0.05, 2.36, 0.12, 0.01, 2), m.woodMat, x, 1.18, -0.3);
  }
  for (const x of [-0.56, 0.56]) {
    addPart(root, createSmoothRoundedBox(0.05, 0.1, 0.36, 0.01, 2), m.woodMat, x, 2.24, -0.1);
  }
  for (let i = 0; i < 13; i++)
    addPart(root, rod(0.019, 1.12, 'x'), m.woodMat, 0, 0.16 + i * 0.16, -0.27);
  addPart(root, rod(0.0185, 1.16, 'x'), m.woodMat, 0, 2.22, 0);
  return { root };
}

/** Climbing board with a finger edge, hung on the pull-up rig. The edge is at y 2.22, z 0. */
export function buildHangboard(m: EquipmentMaterials): HangboardProp {
  const root = new THREE.Group();
  addPart(root, createSmoothRoundedBox(0.84, 0.24, 0.03, 0.01, 2), m.woodMat, 0, 2.27, 0.05);
  addPart(root, createSmoothRoundedBox(0.84, 0.045, 0.05, 0.012, 2), m.woodMat, 0, 2.2, 0.02);
  addPart(root, createSmoothRoundedBox(0.84, 0.05, 0.06, 0.012, 2), m.woodMat, 0, 2.36, 0.02);
  return { root };
}

export function buildWristCuffs(m: EquipmentMaterials): WristCuffsProp {
  const root = new THREE.Group();
  const cuff = () => {
    const group = new THREE.Group();
    addPart(group, new THREE.CylinderGeometry(0.041, 0.045, 0.062, 20, 1, true), m.stitchMat);
    addPart(
      group,
      new THREE.TorusGeometry(0.043, 0.006, 8, 24),
      m.plateCoralMat,
      0,
      0,
      0,
      Math.PI / 2,
    );
    root.add(group);
    return group;
  };
  const cable = () => addPart(root, rod(0.0045, 1), m.chromeMat);
  return { root, cuffL: cuff(), cuffR: cuff(), cableL: cable(), cableR: cable() };
}

export function buildClothTails(m: EquipmentMaterials): ClothTailsProp {
  const root = new THREE.Group();
  const tail = () => addPart(root, createSmoothRoundedBox(0.042, 1, 0.022, 0.006, 1), m.towelMat);
  return { root, tailL: tail(), tailR: tail() };
}

/** Level back-extension bench: hip pads in the middle, ankle rollers and a foot plate behind. */
export function buildGhdBench(m: EquipmentMaterials): GhdBenchProp {
  const root = new THREE.Group();
  const box = (w: number, h: number, d: number) => createSmoothRoundedBox(w, h, d, 0.01, 2);
  addPart(root, box(0.62, 0.05, 1.3), m.steelDarkMat, 0, 0.026, -0.4);
  addPart(root, box(0.08, 0.76, 0.08), m.steelMat, 0, 0.42, -0.08);
  addPart(root, box(0.08, 0.72, 0.08), m.steelMat, 0, 0.4, -0.94);
  addPart(root, box(0.08, 0.08, 0.9), m.steelMat, 0, 0.6, -0.5);
  for (const x of [-0.13, 0.13]) {
    addPart(root, rod(0.095, 0.22, 'x'), m.padMat, x, 0.765, -0.06);
    for (const y of [0.878, 1.072]) addPart(root, rod(0.045, 0.16, 'x'), m.padMat, x, y, -0.79);
  }
  for (const y of [0.878, 1.072]) addPart(root, rod(0.014, 0.5, 'x'), m.chromeMat, 0, y, -0.79);
  for (const x of [-0.24, 0.24]) {
    addPart(root, box(0.03, 0.34, 0.04), m.steelDarkMat, x, 0.97, -0.79);
    addPart(root, box(0.03, 0.04, 0.16), m.steelDarkMat, x, 0.82, -0.86);
  }
  addPart(root, box(0.46, 0.34, 0.03), m.plateDarkMat, 0, 0.92, -0.915);
  return { root };
}
