import * as THREE from 'three';
import { addPart, type EquipmentMaterials } from '@/reboot/workout/studio3d/equipmentMaterials';

/** Ribbed elastomer resistance bar for Tyler Twist and Reverse Tyler Twist (axis along local X). */
export type FlexBarProp = { root: THREE.Group };

/** Compact rolled towel wedge placed under toes for Rathleff plantar-fascia windlass raises (axis along local X). */
export type RolledTowelProp = { root: THREE.Group };

export function buildFlexBar(m: EquipmentMaterials): FlexBarProp {
  const root = new THREE.Group();
  const barLen = 0.34;
  const core = new THREE.CylinderGeometry(0.02, 0.02, barLen, 18);
  core.rotateZ(Math.PI / 2);
  addPart(root, core, m.bandMat, 0, 0, 0, 0, 0, 0, true, false);

  // Tactile grip ribs along the elastomer shaft
  for (let i = -4; i <= 4; i += 1) {
    const rib = new THREE.TorusGeometry(0.021, 0.0028, 8, 18);
    rib.rotateY(Math.PI / 2);
    addPart(root, rib, m.stitchMat, i * 0.032, 0, 0, 0, 0, 0, false, false);
  }
  for (const sx of [-barLen / 2, barLen / 2]) {
    const cap = new THREE.SphereGeometry(0.02, 14, 10);
    addPart(root, cap, m.bandMat, sx, 0, 0, 0, 0, 0, false, false);
  }
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.userData.soft = true;
    }
  });
  return { root };
}

export function buildRolledTowel(m: EquipmentMaterials): RolledTowelProp {
  const root = new THREE.Group();
  const width = 0.28;
  const radius = 0.02;
  const roll = new THREE.CylinderGeometry(radius, radius, width, 18);
  roll.rotateZ(Math.PI / 2);
  addPart(root, roll, m.towelMat, 0, radius, 0, 0, 0, 0, true, true);

  for (const sx of [-0.085, 0.085]) {
    const stripe = new THREE.CylinderGeometry(radius + 0.0008, radius + 0.0008, 0.018, 18);
    stripe.rotateZ(Math.PI / 2);
    addPart(root, stripe, m.plateCoralMat, sx, radius, 0, 0, 0, 0, false, false);
  }
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.userData.soft = true;
    }
  });
  return { root };
}
