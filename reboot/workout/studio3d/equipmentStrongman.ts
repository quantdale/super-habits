import * as THREE from 'three';
import { createSmoothRoundedBox } from '@/reboot/studio3d/sculptKit';
import { addPart, type EquipmentMaterials } from '@/reboot/workout/studio3d/equipmentMaterials';

/** Leverage clubs, the strongman yoke and the flag pole. */

/** Shaft along local +Y; the origin is the end of the handle. */
export type LeverProp = { root: THREE.Group };
export type StrongmanYokeProp = {
  root: THREE.Group;
  /** Cross beam and its uprights; the origin is the middle of the beam. */
  frame: THREE.Group;
};
export type FlagPoleProp = { root: THREE.Group };

export const MACE_LENGTH = 0.98;
export const CLUB_LENGTH = 0.5;
export const HEAVY_CLUB_LENGTH = 0.66;

const rod = (radius: number, length: number, top = radius) =>
  new THREE.CylinderGeometry(top, radius, length, 18);

export function buildSteelMace(m: EquipmentMaterials): LeverProp {
  const root = new THREE.Group();
  addPart(root, rod(0.0155, MACE_LENGTH), m.chromeMat, 0, MACE_LENGTH / 2, 0);
  addPart(root, rod(0.0165, 0.42), m.knurlMat, 0, 0.24, 0);
  addPart(root, rod(0.021, 0.03), m.steelDarkMat, 0, 0.012, 0);
  addPart(root, rod(0.026, 0.05), m.steelDarkMat, 0, MACE_LENGTH - 0.085, 0);
  addPart(root, new THREE.SphereGeometry(0.076, 28, 20), m.steelMat, 0, MACE_LENGTH, 0);
  return { root };
}

/** One light turned-wood Indian club. */
export function buildIndianClub(m: EquipmentMaterials): LeverProp {
  const root = new THREE.Group();
  const outline = [
    [0, -0.024],
    [0.017, -0.022],
    [0.025, -0.008],
    [0.02, 0.006],
    [0.0125, 0.018],
    [0.0135, 0.1],
    [0.019, 0.19],
    [0.034, 0.31],
    [0.041, 0.4],
    [0.038, 0.47],
    [0.026, CLUB_LENGTH],
    [0, CLUB_LENGTH + 0.004],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  addPart(root, new THREE.LatheGeometry(outline, 24), m.woodMat);
  addPart(root, rod(0.0355, 0.022, 0.0372), m.stitchMat, 0, 0.33, 0);
  return { root };
}

/** Steel club swung with both hands. */
export function buildHeavyClub(m: EquipmentMaterials): LeverProp {
  const root = new THREE.Group();
  addPart(root, rod(0.026, 0.026), m.steelDarkMat, 0, 0.004, 0);
  addPart(root, rod(0.0155, 0.28), m.knurlMat, 0, 0.15, 0);
  addPart(root, rod(0.018, 0.08, 0.046), m.steelMat, 0, 0.33, 0);
  addPart(root, rod(0.046, HEAVY_CLUB_LENGTH - 0.37, 0.05), m.steelMat, 0, 0.515, 0);
  addPart(root, rod(0.0515, 0.03), m.plateCoralMat, 0, 0.6, 0);
  return { root };
}

/** Loaded yoke: beam across the back on two uprights that stand just off the floor. */
export function buildStrongmanYoke(m: EquipmentMaterials): StrongmanYokeProp {
  const root = new THREE.Group();
  const frame = new THREE.Group();
  const beam = rod(0.026, 1.28);
  beam.rotateZ(Math.PI / 2);
  addPart(frame, beam, m.steelDarkMat);
  for (const x of [-0.66, 0.66]) {
    addPart(frame, createSmoothRoundedBox(0.07, 1.5, 0.07, 0.012, 2), m.steelMat, x, -0.55, 0);
    addPart(frame, createSmoothRoundedBox(0.09, 0.06, 0.86, 0.012, 2), m.steelMat, x, -1.29, 0);
    const peg = rod(0.022, 0.2);
    peg.rotateZ(Math.PI / 2);
    addPart(frame, peg, m.chromeMat, x + Math.sign(x) * 0.09, -0.86, 0);
  }
  root.add(frame);
  return { root, frame };
}

/** Fixed upright pole, 2.4 m tall, standing on a floor plate. Its axis is local Y. */
export function buildFlagPole(m: EquipmentMaterials): FlagPoleProp {
  const root = new THREE.Group();
  addPart(root, rod(0.021, 2.4), m.chromeMat, 0, 1.2, 0);
  addPart(root, rod(0.2, 0.026, 0.19), m.steelDarkMat, 0, 0.013, 0);
  addPart(root, rod(0.045, 0.09, 0.03), m.steelMat, 0, 0.065, 0);
  return { root };
}
