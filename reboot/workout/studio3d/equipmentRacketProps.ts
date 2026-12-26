import * as THREE from 'three';
import { createSmoothRoundedBox } from '@/reboot/studio3d/sculptKit';
import { addPart, type EquipmentMaterials } from '@/reboot/workout/studio3d/equipmentMaterials';

/**
 * Racket-sport gear. A racket or paddle has its origin in the middle of the grip, its shaft along
 * local +Y and its hitting face toward local +Z.
 */
export type RacketProp = { root: THREE.Group };
/** White court lines, 2.2 m long along local X, to be placed on the floor one by one. */
export type CourtLinesProp = { root: THREE.Group; lines: THREE.Mesh[] };

/** Tennis racket, 68 cm from butt to tip. */
export function buildTennisRacket(m: EquipmentMaterials): RacketProp {
  const root = new THREE.Group();
  const headY = 0.425;
  const half = { x: 0.122, y: 0.163 };
  addPart(root, new THREE.CylinderGeometry(0.0155, 0.017, 0.19, 12), m.rubberMat, 0, 0.012, 0);
  addPart(root, new THREE.CylinderGeometry(0.02, 0.02, 0.012, 12), m.stitchMat, 0, -0.086, 0);
  addPart(root, new THREE.CylinderGeometry(0.011, 0.013, 0.07, 10), m.stitchMat, 0, 0.14, 0);
  for (const side of [-1, 1]) {
    const arm = new THREE.CylinderGeometry(0.0085, 0.0085, 0.145, 8);
    addPart(root, arm, m.stitchMat, side * 0.031, 0.238, 0, 0, 0, -side * 0.42);
  }
  const hoop = new THREE.TorusGeometry(1, 0.075, 8, 28);
  hoop.scale(half.x, half.y, 0.13);
  addPart(root, hoop, m.stitchMat, 0, headY, 0);
  const string = (length: number, x: number, y: number, flat: boolean) => {
    const geo = new THREE.CylinderGeometry(0.0016, 0.0016, length, 4);
    if (flat) geo.rotateZ(Math.PI / 2);
    addPart(root, geo, m.turfLineMat, x, y, 0, 0, 0, 0, false, false);
  };
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.025;
    string(2 * half.y * Math.sqrt(1 - (x / half.x) ** 2), x, headY, false);
  }
  for (let i = -5; i <= 5; i++) {
    const y = i * 0.027;
    string(2 * half.x * Math.sqrt(1 - (y / half.y) ** 2), 0, headY + y, true);
  }
  return { root };
}

/** Pickleball paddle, 40 cm from butt to tip. */
export function buildPickleballPaddle(m: EquipmentMaterials): RacketProp {
  const root = new THREE.Group();
  addPart(root, new THREE.CylinderGeometry(0.0155, 0.017, 0.13, 12), m.rubberMat, 0, 0.005, 0);
  addPart(root, new THREE.CylinderGeometry(0.02, 0.02, 0.01, 12), m.stitchMat, 0, -0.062, 0);
  addPart(root, createSmoothRoundedBox(0.075, 0.05, 0.013, 0.006, 2), m.stitchMat, 0, 0.082, 0);
  addPart(root, createSmoothRoundedBox(0.194, 0.236, 0.012, 0.005, 3), m.stitchMat, 0, 0.208, 0);
  addPart(root, createSmoothRoundedBox(0.17, 0.212, 0.0155, 0.004, 3), m.swissBallMat, 0, 0.208, 0);
  return { root };
}

export function buildCourtLines(m: EquipmentMaterials): CourtLinesProp {
  const root = new THREE.Group();
  const lines: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const strip = new THREE.PlaneGeometry(2.2, 0.05);
    strip.rotateX(-Math.PI / 2);
    const line = addPart(root, strip, m.matFloorMat, 0, 0.012, 0, 0, 0, 0, false, true);
    lines.push(line);
  }
  return { root, lines };
}

/** Thick rope hanging 1.35 m down from its origin. */
export function buildHangingRope(m: EquipmentMaterials): RacketProp {
  const root = new THREE.Group();
  addPart(root, new THREE.CylinderGeometry(0.017, 0.017, 1.35, 10), m.stitchMat, 0, -0.675, 0);
  addPart(root, new THREE.CylinderGeometry(0.026, 0.024, 0.07, 10), m.rubberMat, 0, -1.33, 0);
  return { root };
}
