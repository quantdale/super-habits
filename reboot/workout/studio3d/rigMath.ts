import * as THREE from 'three';

/** Vector helpers shared by the rig solver and the mannequin models. */

const _basis = new THREE.Matrix4();

export const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** The point `distance` metres from `point` along `dir`. */
export const at = (point: THREE.Vector3, dir: THREE.Vector3, distance: number) =>
  point.clone().addScaledVector(dir, distance);

/** Unit vector for `v`, or `fallback` when `v` has no direction. */
export function unit(v: THREE.Vector3, fallback: THREE.Vector3): THREE.Vector3 {
  return v.lengthSq() < 1e-6 ? fallback.clone().normalize() : v.clone().normalize();
}

/** The first candidate that still has a direction once its component along `axis` is removed. */
export function perpendicular(axis: THREE.Vector3, ...candidates: THREE.Vector3[]): THREE.Vector3 {
  for (const candidate of [...candidates, vec(0, 0, 1), vec(1, 0, 0)]) {
    const out = candidate.clone().addScaledVector(axis, -candidate.dot(axis));
    if (out.lengthSq() > 1e-4) return out.normalize();
  }
  return vec(0, 1, 0);
}

/** Points local +Y along `up` and local +Z as close to `front` as possible. */
export function orient(obj: THREE.Object3D, up: THREE.Vector3, front: THREE.Vector3) {
  const z = perpendicular(up, front);
  _basis.makeBasis(vec().crossVectors(up, z), up, z);
  obj.quaternion.setFromRotationMatrix(_basis);
}

/** Stretches a unit-length part between two joints. */
export function span(
  obj: THREE.Object3D,
  bottom: THREE.Vector3,
  top: THREE.Vector3,
  front: THREE.Vector3,
) {
  const axis = vec().subVectors(top, bottom);
  const length = axis.length();
  if (length < 1e-5) return;
  orient(obj, axis.divideScalar(length), front);
  obj.position.lerpVectors(bottom, top, 0.5);
  obj.scale.set(1, length, 1);
}
