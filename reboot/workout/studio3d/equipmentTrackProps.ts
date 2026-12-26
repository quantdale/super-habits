import * as THREE from 'three';
import { createSmoothRoundedBox, smoothMat } from '@/reboot/studio3d/sculptKit';
import { addPart, type EquipmentMaterials } from '@/reboot/workout/studio3d/equipmentMaterials';

/** Commercial lateral slideboard: slick ice-white deck with angled dark bumpers at x = ±0.98m. */
export type SlideBoardProp = { root: THREE.Group };

export function buildSlideBoard(m: EquipmentMaterials): SlideBoardProp {
  const root = new THREE.Group();
  const deckMat = smoothMat('#E8EEF4', 0.18, 0.08);
  const deck = new THREE.PlaneGeometry(1.94, 0.56);
  deck.rotateX(-Math.PI / 2);
  addPart(root, deck, deckMat, 0, 0.004, 0, 0, 0, 0, false, true);

  for (const z of [-0.278, 0.278]) {
    const trim = new THREE.PlaneGeometry(1.94, 0.018);
    trim.rotateX(-Math.PI / 2);
    addPart(root, trim, m.stitchMat, 0, 0.005, z, 0, 0, 0, false, true);
  }
  for (const s of [-1, 1]) {
    addPart(
      root,
      createSmoothRoundedBox(0.055, 0.052, 0.58, 0.012, 2),
      m.rubberMat,
      s * 0.995,
      0.026,
      0,
    );
    addPart(
      root,
      createSmoothRoundedBox(0.016, 0.054, 0.54, 0.004, 1),
      m.stitchMat,
      s * 0.968,
      0.027,
      0,
    );
  }
  return { root };
}

/** Track sprint starting blocks: center rail plus front (left) and rear (right) angled pedals. */
export type StartingBlocksProp = {
  root: THREE.Group;
  frontPedal: THREE.Group;
  rearPedal: THREE.Group;
};

export function buildStartingBlocks(m: EquipmentMaterials): StartingBlocksProp {
  const root = new THREE.Group();
  addPart(root, createSmoothRoundedBox(0.044, 0.016, 0.68, 0.004, 1), m.steelMat, 0, 0.008, -0.46);
  const makePedal = (side: 1 | -1, z: number, tilt: number) => {
    const g = new THREE.Group();
    g.position.set(side * 0.12, 0, z);
    addPart(g, createSmoothRoundedBox(0.11, 0.014, 0.12, 0.004, 1), m.steelDarkMat, 0, 0.007, 0);
    addPart(
      g,
      createSmoothRoundedBox(0.105, 0.11, 0.022, 0.006, 2),
      m.rubberMat,
      0,
      0.055,
      -0.045,
      tilt,
    );
    addPart(
      g,
      createSmoothRoundedBox(0.028, 0.014, 0.06, 0.004, 1),
      m.chromeMat,
      -side * 0.06,
      0.008,
      0,
    );
    root.add(g);
    return g;
  };
  const frontPedal = makePedal(1, -0.36, 0.62);
  const rearPedal = makePedal(-1, -0.62, 0.48);
  return { root, frontPedal, rearPedal };
}
