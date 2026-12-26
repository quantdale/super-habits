import * as THREE from 'three';

/** One sampled moment of an arm or leg, all in the same frame of reference. */
export type LimbSample = { root: THREE.Vector3; mid: THREE.Vector3; end: THREE.Vector3 };
/** Bend directions around the loop; `undefined` where the limb already turns calmly. */
export type LimbTurns = (THREE.Vector3 | undefined)[];

/** Furthest an elbow or knee may swing around its limb: metres a second, and metres a sample. */
const SPEED = 3;
const STEP = 0.034;

/**
 * An elbow or knee flips from one side to the other when a hand or foot passes the direction it
 * bends toward. This spreads such a flip over the frames around it, so the joint swings across.
 */
export function calmTurns(samples: readonly LimbSample[], seconds: number, step = STEP): LimbTurns {
  const n = samples.length;
  const limit = Math.min(step, (SPEED * seconds) / n);
  const chords = samples.map(({ root, end }) => end.clone().sub(root).normalize());
  const out = samples.map(({ root, mid }, i) => {
    const away = mid.clone().sub(root);
    return away.addScaledVector(chords[i], -away.dot(chords[i]));
  });
  const radius = out.map((v) => Math.max(0.004, v.length()));
  out.forEach((v) => v.normalize());

  // Swing from the previous sample to each one, apart from the limb's own change of direction.
  const swing = out.map((v, i) => {
    const before = (i + n - 1) % n;
    const carry = new THREE.Quaternion().setFromUnitVectors(chords[before], chords[i]);
    const from = out[before].clone().applyQuaternion(carry);
    return Math.atan2(from.clone().cross(v).dot(chords[i]), from.dot(v));
  });
  const calm = [...swing];
  for (let round = 0; round < 4000; round++) {
    let busy = false;
    for (let i = 0; i < n; i++) {
      const most = limit / Math.max(radius[i], radius[(i + n - 1) % n]);
      const extra = Math.abs(calm[i]) - most;
      if (extra <= 0.002) continue;
      busy = true;
      const half = (Math.sign(calm[i]) * extra) / 2;
      calm[i] -= half * 2;
      calm[(i + 1) % n] += half;
      calm[(i + n - 1) % n] += half;
    }
    if (!busy) break;
  }

  // The added turn at each sample, measured from a stretch that needed no change.
  let sum = 0;
  const added = calm.map((v, i) => (sum += v - swing[i]));
  const rest = calm.findIndex((v, i) => v === swing[i]);
  const base = rest < 0 ? 0 : added[rest];
  return out.map((v, i) => {
    const angle = added[i] - base;
    return Math.abs(angle) < 0.004 ? undefined : v.clone().applyAxisAngle(chords[i], angle);
  });
}

/** Bend direction at a moment of the loop, or undefined to keep the scripted one. */
export function turnAt(
  turns: LimbTurns,
  t: number,
  scripted: THREE.Vector3,
): THREE.Vector3 | undefined {
  const place = t * turns.length;
  const i = Math.floor(place) % turns.length;
  const [a, b] = [turns[i], turns[(i + 1) % turns.length]];
  if (!a && !b) return undefined;
  return (a ?? scripted).clone().lerp(b ?? scripted, place - Math.floor(place));
}
