import * as THREE from 'three';
import { applyThumbGrip, easeInOut } from '@/reboot/workout/studio3d/poseHelpers';
import {
  SIDES,
  sign,
  vec,
  type Phase,
} from '@/reboot/workout/studio3d/animations/builders/core/kit';
import { hangRings } from '@/reboot/workout/studio3d/animations/builders/pullHangs';
import {
  at,
  bent,
  type FootKey,
  type Frame,
  type HandOptions,
  type Key,
  type V3,
} from '@/reboot/workout/studio3d/animations/builders2/kb/reel';

/**
 * Bodies held up by their hands: the hands stay put and the trunk is placed from them, so the arms
 * keep their length however the body turns above.
 */

const RISE = 0.44;
const DROP = 0.022;
const rad = THREE.MathUtils.degToRad;

export type Rest = {
  /** Trunk: 0 upright, 90 face down with the head ahead, 180 upside down. */
  lean: number;
  /** Way from the shoulders to the hands: 0 straight down, + ahead of the shoulders. */
  arm?: number;
  /** Shoulder to hand. Shorter bends the elbows. */
  reach?: number;
  /** Hand spacing from the middle and height. */
  x?: number;
  y?: number;
  /** Shoulders pushed toward the ears (+) or away from them. */
  lift?: number;
  /** Shoulder blades pushed forward (+) or squeezed. */
  protract?: number;
  round?: number;
  chin?: number;
  /** Turns the whole figure about the middle between its hands. */
  yaw?: number;
  legL: FootKey;
  legR: FootKey;
};

export const both = (key: FootKey) => ({ legL: key, legR: key });
export const line = (o: Parameters<typeof bent>[2] = {}, hip = 0) =>
  both(bent(hip, 0, { flex: 72, ...o }));
/** Legs spread straight to the sides. */
export const straddle = (out: number, hip = 0) => line({ out }, hip);
export const tucked = (hip = 118, knee = 132) => both(bent(hip, knee, { out: 6, flex: 60 }));

type Hand = Pick<HandOptions, 'flat' | 'pole'>;

/** The key pose of a body resting on its hands. */
export function rest(r: Rest, hand: Hand = {}): Partial<Key> {
  const { lean, arm = 0, reach = 0.522, x = 0.21, y = 0.045 } = r;
  const { lift = 0, protract = 0, round = 0, yaw = 0 } = r;
  const spine = (share: number): V3 => {
    const a = rad(lean + round * share);
    return [0, Math.cos(a), Math.sin(a)];
  };
  const [low, high] = [spine(-0.5), spine(0.5)];
  const flat = Math.sqrt(Math.max(0.01, reach ** 2 - (x - 0.196) ** 2));
  // Shoulders over the hands, then down the spine to the hips.
  const sy = y + Math.cos(rad(arm)) * flat;
  const sz = -Math.sin(rad(arm)) * flat;
  const ry = sy - (lift - DROP) * high[1] - protract * -high[2];
  const rz = sz - (lift - DROP) * high[2] - protract * high[1];
  const hy = ry - (RISE / 2) * (low[1] + high[1]);
  const hz = rz - (RISE / 2) * (low[2] + high[2]);
  const [s, c] = [Math.sin(rad(yaw)), Math.cos(rad(yaw))];
  const turned = (px: number, pz: number): [number, number] => [px * c + pz * s, pz * c - px * s];
  const spot = (side: 1 | -1) => {
    const [hx, z] = turned(side * x, 0);
    const [fx, fz] = turned((hand.flat?.[0] ?? 0) * side, hand.flat?.[2] ?? 1);
    return at(hx, y, z, {
      pole: hand.pole ?? [0.6, -0.1, -0.7],
      flat: hand.flat && [fx, 0, fz],
      shrug: lift,
      protract,
    });
  };
  const [px, pz] = turned(0, hz);
  return {
    hips: [px, hy, pz],
    lean,
    round,
    yaw,
    chin: r.chin ?? 0,
    L: spot(1),
    R: spot(-1),
    legL: r.legL,
    legR: r.legR,
  };
}

const FIELDS = [
  'lean',
  'arm',
  'reach',
  'x',
  'y',
  'lift',
  'protract',
  'round',
  'chin',
  'yaw',
] as const;
const REST_OF: Record<(typeof FIELDS)[number], number> = {
  lean: 0,
  arm: 0,
  reach: 0.522,
  x: 0.21,
  y: 0.045,
  lift: 0,
  protract: 0,
  round: 0,
  chin: 0,
  yaw: 0,
};

export type Stop = { at: number; p?: Phase; c?: number; rest: Rest };

const mixLeg = (a: FootKey, b: FootKey, t: number): FootKey =>
  a.mode === b.mode
    ? { ...a, v: a.v.map((from, i) => from + (b.v[i] - from) * t) }
    : t < 0.5
      ? a
      : b;

/** Fills in the way between poses so that the hands never slip while the body swings over them. */
export function onHands(stops: Stop[], hand: Hand = {}, steps = 7): Key[] {
  return stops.flatMap((stop, i) => {
    const next = stops[(i + 1) % stops.length];
    const span = (next.at - stop.at + 1) % 1 || 1;
    const same = JSON.stringify(stop.rest) === JSON.stringify(next.rest);
    return Array.from({ length: same ? 1 : steps }, (_, k): Key => {
      const t = easeInOut(k / steps);
      const now = { ...stop.rest };
      for (const name of FIELDS) {
        const [a, b] = [stop.rest, next.rest].map((r) => r[name] ?? REST_OF[name]);
        now[name] = a + (b - a) * t;
      }
      now.legL = mixLeg(stop.rest.legL, next.rest.legL, t);
      now.legR = mixLeg(stop.rest.legR, next.rest.legR, t);
      const c = (stop.c ?? 0.8) + ((next.c ?? 0.8) - (stop.c ?? 0.8)) * t;
      return { at: stop.at + (span * k) / steps, p: stop.p, c, ...rest(now, hand) };
    });
  });
}

/** One pose with the small sway of breathing. */
export function still(r: Rest, hand: Hand = {}): Key[] {
  const sway = { ...r, lean: r.lean + 0.6, arm: (r.arm ?? 0) + 0.3 };
  return [
    { at: 0, p: 0, c: 0.85, ...rest(r, hand) },
    { at: 0.25, p: 1, ...rest(sway, hand) },
    { at: 0.5, p: 2, c: 0.95, ...rest(r, hand) },
    { at: 0.75, p: 3, ...rest(sway, hand) },
  ];
}

/** Low bars under the hands; `back` turns the grip so the knuckles face behind the figure. */
export const onBars =
  (back = false) =>
  (f: Frame) => {
    f.eq.use('parallettes');
    const z = back ? -1 : 1;
    applyThumbGrip(f.pose, vec(0.2, 0, z), vec(-0.2, 0, z));
  };

/** Rings held in support or hung from. `out` 0 has the palms facing each other, 1 facing ahead. */
export function rings(f: Frame, out: number, wide = 0.42) {
  hangRings(f.eq, f.pose, -1 - out, wide, 1.3);
  // The forearm rests against the inside of the ring.
  const { ringL, ringR, strapL, strapR } = f.eq.use('gymRings');
  for (const part of [ringL, strapL]) part.position.x += 0.022;
  for (const part of [ringR, strapR]) part.position.x -= 0.022;
}

/** A strong band from ring to ring that carries the shins or feet. */
export function ringBand(f: Frame) {
  const { segments } = f.eq.use('resistanceBand');
  segments.forEach((segment) => (segment.visible = false));
  const under = f.pose.footL.clone().lerp(f.pose.footR, 0.5);
  SIDES.forEach((side, i) => {
    const from = f.pose[`hand${side}`].clone().add(vec(0, -0.03, 0));
    const to = under.clone().add(vec(sign(side) * 0.13, 0.03, 0.06));
    const mesh = segments[i];
    const along = to.clone().sub(from);
    mesh.visible = true;
    mesh.position.copy(from).addScaledVector(along, 0.5);
    mesh.scale.set(1, along.length(), 1);
    mesh.quaternion.setFromUnitVectors(vec(0, 1, 0), along.normalize());
  });
}
