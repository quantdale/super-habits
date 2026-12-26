import * as THREE from 'three';
import { createSmoothRoundedBox } from '@/reboot/studio3d/sculptKit';
import { addPart, type EquipmentMaterials } from '@/reboot/workout/studio3d/equipmentMaterials';
import { positionSegmentBetween } from '@/reboot/workout/studio3d/poseHelpers';

/**
 * Dedicated 3D props for Yoga, Pilates, Floor Sliders, Suspension Foot Cradles, and Studio Ballet Barre.
 */

export type PilatesRingProp = {
  root: THREE.Group;
  ring: THREE.Group;
};

export type FloorSlidersProp = {
  root: THREE.Group;
  discL: THREE.Group;
  discR: THREE.Group;
};

export type BalletBarreProp = {
  root: THREE.Group;
};

export type YogaStrapProp = {
  root: THREE.Group;
  segments: THREE.Mesh[];
};

export type MiniOverballProp = {
  root: THREE.Group;
};

export type SuspensionFootStrapsProp = {
  root: THREE.Group;
  strapL: THREE.Mesh;
  strapR: THREE.Mesh;
  cradleL: THREE.Group;
  cradleR: THREE.Group;
};

/**
 * Pilates Magic Circle (~34 cm diameter spring ring with twin contoured crescent pads along ±X).
 * Origin sits at the ring center; compress along local X via `ring.scale.set(xScale, yScale, 1)`.
 */
export function buildPilatesRing(m: EquipmentMaterials): PilatesRingProp {
  const root = new THREE.Group();
  const ring = new THREE.Group();
  const radius = 0.168;
  // Flexible covered ring hoop (soft material so hand/thigh contact compresses cleanly)
  addPart(ring, new THREE.TorusGeometry(radius, 0.011, 12, 32), m.padMat, 0, 0, 0);
  // Subtle coral inner trim band
  addPart(ring, new THREE.TorusGeometry(radius - 0.008, 0.004, 8, 28), m.stitchMat, 0, 0, 0);
  // Contoured ergonomic foam grip pads on opposite sides (±X)
  for (const sx of [-1, 1]) {
    addPart(
      ring,
      createSmoothRoundedBox(0.026, 0.105, 0.036, 0.009, 2),
      m.padBolsterMat,
      sx * (radius + 0.004),
      0,
      0,
    );
    addPart(
      ring,
      createSmoothRoundedBox(0.018, 0.088, 0.028, 0.006, 2),
      m.foamRollerMat,
      sx * (radius - 0.008),
      0,
      0,
    );
  }
  root.add(ring);
  return { root, ring };
}

/**
 * Positions a Pilates Magic Circle centered between two contact points (`pointA`, `pointB`),
 * aligning its padded grip axis (±X) along `pointA - pointB` with subtle elastic oval compression.
 */
export function positionPilatesRing(
  prop: PilatesRingProp,
  pointA: THREE.Vector3,
  pointB: THREE.Vector3,
  normalHint: THREE.Vector3 = new THREE.Vector3(0, 0, 1),
): void {
  const span = new THREE.Vector3().subVectors(pointA, pointB);
  const dist = span.length();
  prop.root.position.lerpVectors(pointA, pointB, 0.5);
  if (dist > 1e-4) {
    const xAxis = span.divideScalar(dist);
    const zAxis = normalHint.clone().addScaledVector(xAxis, -normalHint.dot(xAxis));
    if (zAxis.lengthSq() < 1e-4) {
      zAxis.set(0, 1, 0).addScaledVector(xAxis, -xAxis.y);
    }
    zAxis.normalize();
    const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();
    const mat = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
    prop.root.quaternion.setFromRotationMatrix(mat);
  }
  // Elastic oval deformation: rest outer diameter ~0.35m; squeezing narrows X and gently widens Y
  const scaleX = THREE.MathUtils.clamp(dist / 0.35, 0.56, 1.06);
  const scaleY = THREE.MathUtils.clamp(1 + (1 - scaleX) * 0.42, 0.96, 1.18);
  prop.ring.scale.set(scaleX, scaleY, 1);
}

/**
 * Twin low-profile floor gliding discs (16.5 cm diameter × 8 mm thin, matte pad top + coral rim).
 */
export function buildFloorSliders(m: EquipmentMaterials): FloorSlidersProp {
  const root = new THREE.Group();
  const makeDisc = () => {
    const g = new THREE.Group();
    addPart(
      g,
      new THREE.CylinderGeometry(0.082, 0.085, 0.008, 22),
      m.padMat,
      0,
      0.004,
      0,
      0,
      0,
      0,
      false,
      true,
    );
    addPart(
      g,
      new THREE.TorusGeometry(0.08, 0.0035, 8, 24),
      m.stitchMat,
      0,
      0.007,
      0,
      Math.PI / 2,
      0,
      0,
      false,
      true,
    );
    return g;
  };
  const discL = makeDisc();
  const discR = makeDisc();
  root.add(discL, discR);
  return { root, discL, discR };
}

/**
 * Freestanding studio wooden ballet barre (1.36 m oak rail at y = 0.95 m, twin dark-steel stanchions).
 * Default orientation runs along local X; rotate Y by π/2 to place along the dancer's side (+X).
 */
export function buildBalletBarre(m: EquipmentMaterials): BalletBarreProp {
  const root = new THREE.Group();
  // Smooth laminated oak barre rail (radius 0.022m, length 1.38m along X)
  const rail = new THREE.CylinderGeometry(0.021, 0.021, 1.38, 16);
  rail.rotateZ(Math.PI / 2);
  addPart(root, rail, m.woodMat, 0, 0.95, 0);
  // Subtle end-cap rings
  for (const sx of [-0.69, 0.69]) {
    const cap = new THREE.CylinderGeometry(0.023, 0.023, 0.018, 14);
    cap.rotateZ(Math.PI / 2);
    addPart(root, cap, m.brassMat, sx, 0.95, 0);
  }
  // Twin upright steel stanchions with floor stabilizer bars
  for (const sx of [-0.56, 0.56]) {
    addPart(root, new THREE.CylinderGeometry(0.018, 0.02, 0.93, 14), m.steelDarkMat, sx, 0.465, 0);
    // Top saddle collar cradling rail
    addPart(root, createSmoothRoundedBox(0.044, 0.048, 0.048, 0.008, 2), m.steelMat, sx, 0.93, 0);
    // Floor cross-bar base
    addPart(
      root,
      createSmoothRoundedBox(0.056, 0.024, 0.44, 0.006, 2),
      m.steelDarkMat,
      sx,
      0.012,
      0,
    );
    for (const fz of [-0.21, 0.21]) {
      addPart(
        root,
        createSmoothRoundedBox(0.064, 0.028, 0.048, 0.006, 2),
        m.padBolsterMat,
        sx,
        0.014,
        fz,
      );
    }
  }
  // Lower horizontal stiffening rail near floor
  const tie = new THREE.CylinderGeometry(0.012, 0.012, 1.12, 12);
  tie.rotateZ(Math.PI / 2);
  addPart(root, tie, m.steelMat, 0, 0.16, 0);
  return { root };
}

/**
 * Woven cotton yoga strap (4 scalable flat-ribbon segments) for seated folds, Heron, and shoulder binds.
 */
export function buildYogaStrap(m: EquipmentMaterials): YogaStrapProp {
  const root = new THREE.Group();
  const segments: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.026, 1, 0.006), m.corkMat);
    seg.castShadow = true;
    seg.visible = false;
    root.add(seg);
    segments.push(seg);
  }
  return { root, segments };
}

export function positionYogaStrap(strap: YogaStrapProp, pts: THREE.Vector3[]): void {
  for (let i = 0; i < strap.segments.length; i++) {
    const seg = strap.segments[i];
    if (i + 1 < pts.length) {
      positionSegmentBetween(seg, pts[i], pts[i + 1]);
    } else {
      seg.visible = false;
    }
  }
}

/**
 * Soft 19 cm Pilates mini-overball (radius 0.095 m) for inner-thigh, ankle, sacral, or lumbar support.
 */
export function buildMiniOverball(m: EquipmentMaterials): MiniOverballProp {
  const root = new THREE.Group();
  addPart(root, new THREE.SphereGeometry(0.092, 20, 14), m.swissBallMat, 0, 0, 0);
  addPart(
    root,
    new THREE.TorusGeometry(0.091, 0.0035, 8, 22),
    m.turfLineMat,
    0,
    0,
    0,
    Math.PI / 2,
    0,
    0,
    false,
    true,
  );
  return { root };
}

/**
 * Overhead gantry + soft nylon suspension foot-cradle loops for supine/plank/side-plank TRX drills.
 */
export function buildSuspensionFootStraps(m: EquipmentMaterials): SuspensionFootStrapsProp {
  const root = new THREE.Group();
  // Match gymRings overhead gantry geometry cleanly so TRX family feels cohesive
  for (const sx of [-0.66, 0.66]) {
    addPart(root, createSmoothRoundedBox(0.072, 2.38, 0.072, 0.01, 2), m.steelMat, sx, 1.19, -0.78);
    addPart(
      root,
      createSmoothRoundedBox(0.14, 0.044, 0.68, 0.008, 2),
      m.steelDarkMat,
      sx,
      0.022,
      -0.78,
    );
  }
  addPart(root, createSmoothRoundedBox(1.4, 0.068, 0.068, 0.01, 2), m.steelDarkMat, 0, 2.36, -0.78);

  const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.028, 1, 0.007), m.padMat);
  const strapR = new THREE.Mesh(new THREE.BoxGeometry(0.028, 1, 0.007), m.padMat);
  strapL.castShadow = true;
  strapR.castShadow = true;
  root.add(strapL, strapR);

  const makeCradle = () => {
    const g = new THREE.Group();
    // Soft nylon foot-cradle loop hanging beneath strap buckle
    addPart(g, new THREE.TorusGeometry(0.062, 0.01, 10, 20), m.padBolsterMat, 0, 0.02, 0);
    addPart(g, createSmoothRoundedBox(0.044, 0.028, 0.024, 0.006, 2), m.stitchMat, 0, 0.09, 0);
    return g;
  };
  const cradleL = makeCradle();
  const cradleR = makeCradle();
  root.add(cradleL, cradleR);
  return { root, strapL, strapR, cradleL, cradleR };
}

/**
 * Places suspension foot-cradles cleanly around `footL` and `footR` and connects overhead straps.
 * `gantryZ` shifts the overhead crossbar along Z to stay directly above the suspended feet
 * (e.g., `-0.78` for prone/side plank feet, `+0.72` for supine hamstring runners).
 */
export function positionFootStrapsAt(
  straps: SuspensionFootStrapsProp,
  footL: THREE.Vector3,
  footR: THREE.Vector3,
  gantryZ = -0.78,
): void {
  straps.root.position.set(0, 0, gantryZ + 0.78);
  const offsetZ = gantryZ + 0.78;
  const localL = new THREE.Vector3(footL.x, footL.y, footL.z - offsetZ);
  const localR = new THREE.Vector3(footR.x, footR.y, footR.z - offsetZ);

  straps.cradleL.position.copy(localL);
  straps.cradleR.position.copy(localR);

  const topL = new THREE.Vector3(localL.x, 2.34, -0.78);
  const topR = new THREE.Vector3(localR.x, 2.34, -0.78);
  const attachL = new THREE.Vector3(localL.x, localL.y + 0.095, localL.z);
  const attachR = new THREE.Vector3(localR.x, localR.y + 0.095, localR.z);
  positionSegmentBetween(straps.strapL, topL, attachL);
  positionSegmentBetween(straps.strapR, topR, attachR);
}
