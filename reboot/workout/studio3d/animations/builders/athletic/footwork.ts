import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  aimArm,
  easeInOut,
  keyframes,
  type AnimationFrameOutput,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveHip } from '@/reboot/workout/studio3d/rigSolver';
import { RIG_DIMS, type RigPose, type Side } from '@/reboot/workout/studio3d/rigTypes';

/**
 * Footwork written as steps: which foot lands where, on which beat. Everything else follows from
 * the steps: a planted foot never slides, the hips travel over the feet, the heel peels off when
 * the leg runs out of length, and the trunk leans into every change of speed or direction.
 *
 * Course coordinates are metres on the floor, x to the figure's left and z ahead of it at yaw 0.
 * A foot is placed by the middle of its shoe.
 */

type Vec3 = readonly [x: number, y: number, z: number];
/** A constant, `[beat, value]` keys that ease into each other and loop, or a function of the beat. */
export type Track =
  number | readonly (readonly [beat: number, value: number])[] | ((beat: number) => number);

/** One landing. `air` hangs the foot from the body instead (free leg of a one-legged move). */
export type Mark = {
  t: number;
  x: number;
  z: number;
  /** Height of the surface it lands on, or of the hanging foot. */
  y: number;
  air: boolean;
  /** Toe direction, radians from +Z toward +X; from the hips in the air or when left out. */
  yaw?: number;
  /** Beats spent moving there. */
  swing: number;
  /** How high the foot travels on the way. */
  lift: number;
  /** How high the whole body flies if both feet are off the floor on the way. */
  rise: number;
  /** Heel height kept while standing on it, radians. */
  ball?: number;
  /** Goes there turning with the body, for spins in the air. */
  spin?: boolean;
};

export type StepOptions = Partial<
  Pick<Mark, 'y' | 'yaw' | 'swing' | 'lift' | 'rise' | 'ball' | 'spin'>
> & {
  /** Beats after the previous step (default 1). */
  dt?: number;
};

/** Collects steps in order. `at` is the beat of the latest landing. */
export class Steps {
  readonly L: Mark[] = [];
  readonly R: Mark[] = [];
  at = 0;
  constructor(private readonly base: StepOptions = {}) {}

  private mark(side: Side, x: number, z: number, o: StepOptions, air = false) {
    const all = { ...this.base, ...o };
    this[side].push({
      t: this.at,
      x,
      z,
      y: all.y ?? 0,
      air,
      yaw: all.yaw,
      swing: all.swing ?? 1,
      lift: all.lift ?? 0.09,
      rise: all.rise ?? 0.025,
      ball: all.ball,
      spin: all.spin,
    });
  }
  /** One foot lands at (x, z). */
  step(side: Side, x: number, z: number, o: StepOptions = {}): this {
    this.at += o.dt ?? this.base.dt ?? 1;
    this.mark(side, x, z, o);
    return this;
  }
  /** Both feet land together: left at (xl, zl), right at (xr, zr). */
  both(xl: number, zl: number, xr: number, zr: number, o: StepOptions = {}): this {
    this.at += o.dt ?? this.base.dt ?? 1;
    this.mark('L', xl, zl, o);
    this.mark('R', xr, zr, o);
    return this;
  }
  /** Lands both feet hip width around (x, z). */
  hop(x: number, z: number, o: StepOptions & { half?: number } = {}): this {
    const h = o.half ?? 0.1;
    const c = Math.cos(o.yaw ?? 0) * h;
    const s = Math.sin(o.yaw ?? 0) * h;
    return this.both(x + c, z - s, x - c, z + s, o);
  }
  /** Lifts a foot to hang at an offset from the hips; the clock does not move. */
  hang(side: Side, [x, y, z]: Vec3, o: StepOptions = {}): this {
    this.mark(side, x, z, { lift: 0, ...o, y }, true);
    return this;
  }
  /** Stands still. */
  wait(beats: number): this {
    this.at += beats;
    return this;
  }
}

export type FrameInfo = {
  /** Position in the loop, in beats. */
  beat: number;
  cycle01: number;
  eq: EquipmentSet;
  /** Turns a course position into the position on screen. */
  view: (x: number, z: number) => readonly [number, number];
  /** Course position of the hips. */
  hips: readonly [number, number];
  yaw: number;
  /** Height of the body above where it would stand: 0 on the ground, up to `rise` in flight. */
  air: number;
};

export type ArmStyle =
  | 'pump'
  | 'ready'
  | 'wide'
  | 'guard'
  | 'hips'
  | 'hop'
  | 'loose'
  /** Both arms follow the `swing` track: -0.9 behind, 0 down, 1.5 forward, 3 overhead. */
  | 'swing';

export type Drill = {
  steps: Steps;
  /** Beats in a loop; defaults to the beat of the last step. */
  beats?: number;
  /** Course distance covered per loop, with the camera travelling along. */
  travel?: readonly [x: number, z: number];
  /** Course position kept in the middle of the picture; found from the hips when travelling. */
  center?: readonly [x: number, z: number];
  /** Moves the figure off the middle of the picture, to make room for equipment. */
  offset?: readonly [x: number, z: number];
  /** Which way the hips face. */
  yaw?: Track;
  /** Extra turn of the hips and of the chest. */
  hipTurn?: Track;
  chestTurn?: Track;
  /** Hip height above the floor when standing on the drill's stance. */
  height?: Track;
  /** Extra drop of the hips, on top of what landings add. */
  dip?: Track;
  /** Knee bend added by every take-off and landing. */
  land?: number;
  lean?: Track;
  sideLean?: Track;
  /** How strongly the trunk leans into changes of speed. */
  drive?: number;
  /** Beats over which the hips average the feet. */
  smooth?: number;
  /** Moves the hips off the line of the feet, in the direction they face. */
  hipShift?: Track;
  arms?: ArmStyle;
  /** How far the arms swing. */
  armGain?: number;
  /** Turns running arms (0) into a low ready position (1). */
  guarded?: Track;
  /** Turns running arms into a held position: `[raise, flex, out]` for each arm. */
  held?: { weight: Track; L: Vec3; R: Vec3 };
  swing?: Track;
  elbow?: Track;
  /** How far swinging arms spread sideways, radians. */
  spread?: Track;
  /** Height of the floor under the body, when jumps or boxes should not be averaged. */
  ground?: Track;
  /** `[beat, label]`: the phase label from that beat on. */
  phases: readonly (readonly [beat: number, label: 0 | 1 | 2 | 3])[];
  props?: (frame: FrameInfo) => void;
  /** Last word on the pose, e.g. hands on equipment. Runs on the final, on-screen pose. */
  finish?: (pose: RigPose, frame: FrameInfo) => void;
  /** Heel height for all standing feet, radians. */
  ball?: number;
  /** Knees track this far outside the toes. */
  kneesOut?: number;
};

const TAU = Math.PI * 2;
/** From the shoe's middle back to the point under the ankle. */
const SHOE_MIDDLE = 0.06;
/** From under the ankle to the ball of the foot, the hinge when the heel rises. */
const BALL = 0.125;
const LEG = RIG_DIMS.thigh + RIG_DIMS.shin - 0.028;
const MAX_HEEL = 1.05;

const mod = (v: number, n: number) => ((v % n) + n) % n;
const { lerp, clamp } = THREE.MathUtils;

export function track(value: Track | undefined, beat: number, beats: number, fallback = 0): number {
  if (value === undefined) return fallback;
  if (typeof value === 'number') return value;
  if (typeof value === 'function') return value(mod(beat, beats));
  // Keys loop: before the first one the value is still on its way from the last.
  const start = value[0][0];
  return keyframes(
    mod(beat - start, beats) / beats,
    value.map(([at, v]) => [(at - start) / beats, v] as const),
  );
}

/** Direction in the plane of the floor for a yaw. */
const ahead = (yaw: number) => [Math.sin(yaw), Math.cos(yaw)] as const;

/**
 * Points an arm by joint angles: `raise` swings it forward, `flex` bends the elbow. With `inward`
 * null the forearm stays in line with an upper arm that is spread sideways.
 */
export function setArm(
  pose: RigPose,
  side: Side,
  yaw: number,
  raise: number,
  flex: number,
  out = 0.16,
  inward: number | null = 0.12,
) {
  const s = side === 'L' ? 1 : -1;
  const dir = (x: number, y: number, z: number) =>
    new THREE.Vector3(
      x * Math.cos(yaw) + z * Math.sin(yaw),
      y,
      -x * Math.sin(yaw) + z * Math.cos(yaw),
    );
  aimArm(
    pose,
    side,
    dir(s * Math.sin(out), -Math.cos(raise) * Math.cos(out), Math.sin(raise) * Math.cos(out)),
    inward === null
      ? dir(
          s * Math.sin(out),
          -Math.cos(raise + flex) * Math.cos(out),
          Math.sin(raise + flex) * Math.cos(out),
        )
      : dir(-s * inward, -Math.cos(raise + flex), Math.sin(raise + flex)),
  );
  if (flex < 0.35) {
    pose[`elbowPole${side}`].copy(
      dir(s * 0.5, -0.5 * Math.sin(raise) - 0.1, -Math.cos(raise) * 0.8),
    );
  }
}

/** Trunk standing over `(x, y, z)`, leaning ahead and to its left, hips and chest turned. */
export function makeTrunk(
  [x, y, z]: Vec3,
  yaw: number,
  lean: number,
  sideLean = 0,
  hipTurn = 0,
  chestTurn = 0,
): RigPose {
  const [fx, fz] = ahead(yaw);
  const up = new THREE.Vector3(
    fx * Math.sin(lean) + fz * Math.sin(sideLean),
    Math.cos(lean) * Math.cos(sideLean),
    fz * Math.sin(lean) - fx * Math.sin(sideLean),
  ).normalize();
  const pelvis = new THREE.Vector3(x, y, z);
  const facing = (turn: number) => {
    const [ax, az] = ahead(yaw + turn);
    const flat = new THREE.Vector3(ax, 0, az);
    const forward = flat.clone().addScaledVector(up, -flat.dot(up)).normalize();
    return { forward, right: new THREE.Vector3().crossVectors(forward, up).normalize() };
  };
  const chest = facing(chestTurn);
  const hips = facing(hipTurn);
  const point = () => new THREE.Vector3();
  const [gx, gz] = ahead(yaw + chestTurn * 0.4);
  return {
    pelvis,
    ribcage: pelvis.clone().addScaledVector(up, 0.44),
    head: pelvis.clone().addScaledVector(up, 0.64),
    torsoForward: chest.forward,
    torsoRight: chest.right,
    pelvisForward: hips.forward,
    pelvisRight: hips.right,
    handL: point(),
    handR: point(),
    footL: point(),
    footR: point(),
    elbowPoleL: new THREE.Vector3(0.3, -0.4, -0.86),
    elbowPoleR: new THREE.Vector3(-0.3, -0.4, -0.86),
    kneePoleL: new THREE.Vector3(0.1, 0.1, 1),
    kneePoleR: new THREE.Vector3(-0.1, 0.1, 1),
    headForward: new THREE.Vector3(gx, -Math.sin(Math.max(0, lean)) * 0.35, gz).normalize(),
    handPostureL: 'fist',
    handPostureR: 'fist',
  };
}

/** Puts a shoe down: `pitch` lifts the heel about the ball of the foot (negative lifts the toes). */
export function placeFoot(
  pose: RigPose,
  side: Side,
  [x, y, z]: Vec3,
  yaw: number,
  pitch = 0,
  kneesOut = 0.12,
  onBox = false,
) {
  const [fx, fz] = ahead(yaw);
  const back = pitch > 0 ? SHOE_MIDDLE - BALL * (1 - Math.cos(pitch)) : SHOE_MIDDLE;
  // The shoe does not bend, so on top of a box its tip is kept from sinking in.
  const up = pitch > 0 ? (BALL + (onBox ? 0.07 : 0)) * Math.sin(pitch) : 0;
  pose[`foot${side}`].set(x - fx * back, y + up, z - fz * back);
  pose[`footForward${side}`] = new THREE.Vector3(
    fx * Math.cos(pitch),
    -Math.sin(pitch),
    fz * Math.cos(pitch),
  );
  const s = side === 'L' ? 1 : -1;
  const hipFront = pose.pelvisForward ?? pose.torsoForward;
  pose[`kneePole${side}`]
    .set(fx + hipFront.x + s * kneesOut * fz, 0.12, fz + hipFront.z - s * kneesOut * fx)
    .normalize();
}

/** Distance from hip to ankle with the shoe as placed. */
function legLength(pose: RigPose, side: Side, hip: THREE.Vector3): number {
  const toe = pose[`footForward${side}`]!;
  const flat = Math.hypot(toe.x, toe.z) || 1;
  const instep = new THREE.Vector3((-toe.x / flat) * toe.y, flat, (-toe.z / flat) * toe.y);
  return pose[`foot${side}`].clone().addScaledVector(instep, RIG_DIMS.ankleHeight).distanceTo(hip);
}

/** Plants a shoe and peels its heel up just far enough for the leg to reach. */
export function plantFoot(
  pose: RigPose,
  side: Side,
  at: Vec3,
  yaw: number,
  minPitch: number,
  kneesOut?: number,
  onBox = false,
): number {
  const hip = solveHip(pose, side);
  placeFoot(pose, side, at, yaw, minPitch, kneesOut, onBox);
  if (legLength(pose, side, hip) <= LEG) return minPitch;
  let lo = Math.max(0, minPitch);
  let hi = MAX_HEEL;
  for (let i = 0; i < 12; i++) {
    const midPitch = (lo + hi) / 2;
    placeFoot(pose, side, at, yaw, midPitch, kneesOut, onBox);
    if (legLength(pose, side, hip) > LEG) lo = midPitch;
    else hi = midPitch;
  }
  placeFoot(pose, side, at, yaw, hi, kneesOut, onBox);
  return hi;
}

/** Shortens the way to a swinging foot so the leg is never asked to stretch. */
export function keepFootInReach(pose: RigPose, side: Side) {
  const hip = solveHip(pose, side);
  const excess = legLength(pose, side, hip) - LEG;
  if (excess <= 0) return;
  const foot = pose[`foot${side}`];
  foot.addScaledVector(hip.sub(foot).normalize(), excess * 1.05);
}

export function runDrill(drill: Drill): ExerciseEvaluator {
  const { steps, travel = [0, 0] } = drill;
  const beats = drill.beats ?? steps.at;
  const smooth = drill.smooth ?? 1;
  const minPitch = drill.ball ?? 0.14;
  const at = (v: Track | undefined, beat: number, fallback = 0) => track(v, beat, beats, fallback);
  const marks = {
    L: steps.L.slice().sort((a, b) => a.t - b.t),
    R: steps.R.slice().sort((a, b) => a.t - b.t),
  };

  const onBox = [...marks.L, ...marks.R].some((m) => !m.air && m.y > 0.02);

  /** The mark a foot is standing on (or leaving) and the one it goes to next, with loop offsets. */
  const around = (side: Side, beat: number) => {
    const list = marks[side];
    const n = list.length;
    const lap = Math.floor(beat / beats);
    const local = beat - lap * beats;
    let i = -1;
    while (i + 1 < n && list[i + 1].t <= local + 1e-9) i++;
    const get = (k: number) => {
      const laps = lap + Math.floor(k / n);
      const m = list[mod(k, n)];
      return {
        m,
        t: m.t + laps * beats,
        x: m.air ? m.x : m.x + laps * travel[0],
        z: m.air ? m.z : m.z + laps * travel[1],
      };
    };
    return { from: get(i), to: get(i + 1) };
  };
  type Around = ReturnType<typeof around>;
  const swingOf = ({ from, to }: Around) => Math.min(to.m.swing, (to.t - from.t) * 0.92);
  /** 0 while standing, then 0..1 along the way to the next mark. */
  const progress = (a: Around, beat: number) => {
    const swing = swingOf(a);
    return clamp((beat - (a.to.t - swing)) / swing, 0, 1);
  };
  const isPlanted = (side: Side, beat: number) => {
    const a = around(side, beat);
    return !a.from.m.air && progress(a, beat) <= 0;
  };

  // Moments with no foot on the ground, found once.
  const flights: { a: number; b: number; rise: number; y0: number; y1: number }[] = [];
  {
    const edges = new Set<number>();
    for (const side of ['L', 'R'] as const) {
      for (const mark of marks[side]) {
        const a = around(side, mark.t + 1e-6);
        edges.add(mod(a.from.t, beats));
        edges.add(mod(a.to.t - swingOf(a), beats));
      }
    }
    const cuts = [...edges].sort((a, b) => a - b);
    const all = [...cuts, ...cuts.map((c) => c + beats), cuts[0] + 2 * beats];
    let open: number | null = null;
    for (let i = 0; i + 1 < all.length; i++) {
      if (all[i + 1] - all[i] < 1e-6) continue;
      const middle = (all[i] + all[i + 1]) / 2;
      const flying = !isPlanted('L', middle) && !isPlanted('R', middle);
      if (flying && open === null) open = all[i];
      if (!flying && open !== null) {
        // A run already open at the first cut may have begun a lap earlier; its copy is whole.
        if (open > cuts[0] + 1e-6 && open < beats + cuts[0] + 1e-6) {
          const landing = (['L', 'R'] as const)
            .map((s) => around(s, all[i] + 1e-6).from)
            .filter((f) => !f.m.air && Math.abs(f.t - all[i]) < 1e-3);
          const leaving = (['L', 'R'] as const).filter((s) => isPlanted(s, open! - 1e-4));
          flights.push({
            a: open,
            b: all[i],
            rise: Math.max(0, ...landing.map((f) => f.m.rise)),
            y0: Math.max(0, ...leaving.map((s) => around(s, open! - 1e-4).from.m.y)),
            y1: Math.max(0, ...landing.map((f) => f.m.y)),
          });
        }
        open = null;
      }
    }
  }
  const flightAt = (beat: number) => {
    for (const f of flights) {
      const local = f.a + mod(beat - f.a, beats);
      if (local < f.b) return { f, u: (local - f.a) / (f.b - f.a) };
    }
    return null;
  };

  /** Where the feet carry the body, before smoothing: over whatever stands on the ground. */
  const support = (beat: number): [number, number, number] => {
    let sx = 0;
    let sy = 0;
    let sz = 0;
    let sw = 0;
    const add = (x: number, y: number, z: number, w: number) => {
      sx += x * w;
      sy += y * w;
      sz += z * w;
      sw += w;
    };
    for (const side of ['L', 'R'] as const) {
      const a = around(side, beat);
      const u = progress(a, beat);
      const { from, to } = a;
      if (from.m.air && (to.m.air || u <= 0)) continue;
      const e = easeInOut(u);
      if (to.m.air && u > 0) add(from.x, from.m.y, from.z, 0.6 * (1 - u) + 1e-3);
      else if (from.m.air) add(to.x, to.m.y, to.z, 0.18);
      else {
        add(
          lerp(from.x, to.x, e),
          lerp(from.m.y, to.m.y, e),
          lerp(from.z, to.z, e),
          u <= 0 ? 1 : 0.18,
        );
      }
    }
    return sw > 0 ? [sx / sw, sy / sw, sz / sw] : [0, 0, 0];
  };
  // The body's path: the support, averaged over a moving window, tabulated once per loop.
  const TABLE = 960;
  const tabulate = (value: (beat: number) => number, window: number, gain: number) => {
    const half = Math.max(2, Math.round((window / beats) * TABLE));
    const raw = Array.from(
      { length: TABLE },
      (_, i) => value((i / TABLE) * beats) - (gain * i) / TABLE,
    );
    const weights = Array.from(
      { length: 2 * half + 1 },
      (_, k) => 1 + Math.cos(((k - half) / half) * Math.PI),
    );
    const total = weights.reduce((sum, w) => sum + w, 0);
    const table = raw.map(
      (_, i) => weights.reduce((sum, w, k) => sum + w * raw[mod(i + k - half, TABLE)], 0) / total,
    );
    return (beat: number) => {
      const at01 = (beat / beats) * TABLE;
      const i = Math.floor(at01);
      return lerp(table[mod(i, TABLE)], table[mod(i + 1, TABLE)], at01 - i) + (gain * beat) / beats;
    };
  };
  const carryX = tabulate((beat) => support(beat)[0], smooth, travel[0]);
  const carryZ = tabulate((beat) => support(beat)[2], smooth, travel[1]);
  const carry = (beat: number): [number, number] => [carryX(beat), carryZ(beat)];
  const averageGround = tabulate(
    (beat) => {
      const flying = flightAt(beat);
      return flying ? lerp(flying.f.y0, flying.f.y1, flying.u) : support(beat)[1];
    },
    0.3,
    0,
  );
  const groundUnder = (beat: number) =>
    drill.ground === undefined ? averageGround(beat) : at(drill.ground, beat);
  /** Knees give after a landing and load before a take-off. */
  const landing = (beat: number) => {
    if (!drill.land || flights.length === 0 || flightAt(beat)) return 0;
    let since = Infinity;
    let until = Infinity;
    for (const f of flights) {
      since = Math.min(since, mod(beat - f.b, beats));
      until = Math.min(until, mod(f.a - beat, beats));
    }
    const ramp = Math.min(0.55, Math.max(0.05, (since + until) / 2));
    return drill.land * easeInOut(clamp(since / ramp, 0, 1)) * easeInOut(clamp(until / ramp, 0, 1));
  };

  const middle: readonly [number, number] =
    drill.center ??
    (() => {
      if (!drill.travel) return [0, 0] as const;
      let x = 0;
      let z = 0;
      const n = 48;
      for (let i = 0; i < n; i++) {
        const [hx, hz] = carry((i / n) * beats);
        x += (hx - (travel[0] * i) / n) / n;
        z += (hz - (travel[1] * i) / n) / n;
      }
      return [x, z] as const;
    })();
  const [aside, further] = drill.offset ?? [0, 0];
  const center = [middle[0] - aside, middle[1] - further] as const;

  type View = FrameInfo['view'];
  /** The trunk over its feet at a beat, before anything is lowered to fit the legs. */
  const bodyAt = (beat: number, view: View) => {
    const yaw = at(drill.yaw, beat);
    const [fx, fz] = ahead(yaw);
    const shift = at(drill.hipShift, beat);
    const here = carry(beat);
    const h = 0.45;
    const before = carry(beat - h);
    const after = carry(beat + h);
    const gain = (drill.drive ?? 0.35) / (h * h);
    const pushX = clamp((after[0] + before[0] - 2 * here[0]) * gain, -0.32, 0.32);
    const pushZ = clamp((after[1] + before[1] - 2 * here[1]) * gain, -0.32, 0.32);
    const lean = at(drill.lean, beat, 0.12) + pushX * fx + pushZ * fz;
    const sideLean = at(drill.sideLean, beat) + pushX * fz - pushZ * fx;
    const flying = flightAt(beat);
    const air = flying ? 4 * flying.u * (1 - flying.u) * flying.f.rise : 0;
    const ground = groundUnder(beat);
    const [hx, hz] = view(here[0] + fx * shift, here[1] + fz * shift);
    const bend = landing(beat);
    const standing = at(drill.height, beat, 0.86) - at(drill.dip, beat) - bend;
    const pose = makeTrunk(
      [hx, ground + standing + air, hz],
      yaw,
      lean,
      sideLean,
      at(drill.hipTurn, beat),
      at(drill.chestTurn, beat),
    );
    return { pose, yaw, fx, fz, here, hx, hz, flying, air, ground, bend };
  };
  const toeOut = (side: Side) => (side === 'L' ? 0.09 : -0.09);
  /** Heading that keeps counting up through full turns, also from one loop to the next. */
  const lapTurn = TAU * Math.round((at(drill.yaw, beats - 1e-6) - at(drill.yaw, 0)) / TAU);
  const turned = (beat: number) => at(drill.yaw, beat) + Math.floor(beat / beats) * lapTurn;
  /** Toes relative to the hips. A planted foot stays put until the hips twist past it. */
  const toesLanding = (side: Side, { m, t }: Around['from']) =>
    m.air || m.yaw === undefined
      ? ((m.air ? m.yaw : undefined) ?? toeOut(side))
      : mod(m.yaw - turned(t) + Math.PI, TAU) - Math.PI;
  const toesAt = (side: Side, a: Around, u: number, beat: number) => {
    const planted = (when: number) =>
      a.from.m.air
        ? (a.from.m.yaw ?? toeOut(side))
        : clamp(toesLanding(side, a.from) + turned(a.from.t) - turned(when), -1.1, 1.1);
    if (u <= 0) return turned(beat) + planted(beat);
    const left = planted(a.to.t - swingOf(a));
    return turned(beat) + lerp(left, toesLanding(side, a.to), easeInOut(u));
  };

  // Never stand taller than the planted legs allow, even up on the toes. The needed drop is
  // sampled over the loop and smoothed, so the hips sink before a long step instead of at it.
  const DROPS = 240;
  /** Smooth curve that never dips below the samples. */
  const envelope = (raw: number[], w: number) => {
    const near = (list: number[], i: number) =>
      Array.from({ length: 2 * w + 1 }, (_, k) => list[mod(i + k - w, DROPS)]);
    const held = raw.map((_, i) => Math.max(...near(raw, i)));
    return held.map((_, i) => near(held, i).reduce((sum, v) => sum + v, 0) / (2 * w + 1));
  };
  const sampled = (list: number[], beat: number) => {
    const at01 = (mod(beat, beats) / beats) * DROPS;
    const i = Math.floor(at01);
    return lerp(list[i % DROPS], list[(i + 1) % DROPS], at01 - i);
  };
  let drops: number[] | null = null;
  const dropAt = (beat: number) => {
    if (!drops) {
      const raw = Array.from({ length: DROPS }, (_, i) => {
        const when = (i / DROPS) * beats;
        const { pose } = bodyAt(when, (x, z) => [x, z]);
        let drop = 0;
        for (const side of ['L', 'R'] as const) {
          const a = around(side, when);
          if (a.from.m.air || progress(a, when) > 0) continue;
          const toes = toesAt(side, a, 0, when);
          placeFoot(pose, side, [a.from.x, a.from.m.y, a.from.z], toes, 0.72);
          const hip = solveHip(pose, side);
          if (legLength(pose, side, hip) <= LEG) continue;
          const ankle = pose[`foot${side}`];
          const flat = Math.min(LEG - 0.01, Math.hypot(hip.x - ankle.x, hip.z - ankle.z));
          drop = Math.max(drop, hip.y - ankle.y - 0.04 - Math.sqrt(LEG * LEG - flat * flat));
        }
        return drop;
      });
      drops = envelope(raw, Math.max(4, Math.round((0.3 / beats) * DROPS)));
    }
    return sampled(drops, beat);
  };

  /** How far a passing foot swings out so the legs do not brush each other. */
  const clearance = (
    side: Side,
    [x, , z]: Vec3,
    beat: number,
    body: ReturnType<typeof bodyAt>,
    view: View,
  ) => {
    const { spot: near } = footAt(side === 'L' ? 'R' : 'L', beat, body, view, false);
    const { fx, fz } = body;
    const s = side === 'L' ? 1 : -1;
    const apart = s * ((x - near[0]) * fz - (z - near[2]) * fx);
    const past = (x - near[0]) * fx + (z - near[2]) * fz;
    const beside = Math.exp(-((past / 0.2) ** 2)) * easeInOut((apart + 0.12) / 0.1);
    const spin = easeInOut(Math.abs(turned(beat + 0.3) - turned(beat - 0.3)) / 0.5);
    return s * clamp(0.2 - apart, 0, 0.09) * beside * (1 - spin);
  };
  /** Where a foot is and points at a beat, on the way or standing. */
  const footAt = (
    side: Side,
    beat: number,
    body: ReturnType<typeof bodyAt>,
    view: View,
    clear = true,
  ) => {
    const { yaw, fx, fz, hx, hz, ground, air } = body;
    const a = around(side, beat);
    const u = progress(a, beat);
    const e = easeInOut(u);
    const spot = (end: Around['from']): Vec3 => {
      if (!end.m.air) {
        const [vx, vz] = view(end.x, end.z);
        return [vx, end.m.y, vz];
      }
      return [
        hx + end.m.x * fz + end.m.z * fx,
        ground + air + end.m.y,
        hz - end.m.x * fx + end.m.z * fz,
      ];
    };
    const p = spot(a.from);
    const q = spot(a.to);
    const arc = a.to.m.air ? 0 : a.to.m.lift * 4 * e * (1 - e);
    if (a.to.m.spin && u > 0) {
      // Keep the foot's place relative to the turning hips, so the legs do not cross mid-air.
      const offset = (end: Around['from'], when: number) => {
        const [cx, cz] = carry(when);
        const [ex, ez] = ahead(at(drill.yaw, when));
        const [dx, dz] = [end.x - cx, end.z - cz];
        return [dx * ez - dz * ex, dx * ex + dz * ez] as const;
      };
      const [ax, az] = offset(a.from, a.to.t - swingOf(a));
      const [bx, bz] = offset(a.to, a.to.t);
      const side0 = lerp(ax, bx, e);
      const ahead0 = lerp(az, bz, e);
      return {
        a,
        u,
        spot: [
          hx + side0 * fz + ahead0 * fx,
          lerp(p[1], q[1], e) + arc,
          hz - side0 * fx + ahead0 * fz,
        ] as Vec3,
        yaw: yaw + toeOut(side),
        standing: false,
      };
    }
    // Up first and then across; down only once past the edge.
    const climbs = q[1] > p[1] ? u * 1.25 : a.to.m.air || a.from.m.air ? u : u * 1.45 - 0.45;
    const climb = easeInOut(clamp(climbs, 0, 1));
    const place: [number, number, number] = [
      lerp(p[0], q[0], e),
      lerp(p[1], q[1], climb) + arc,
      lerp(p[2], q[2], e),
    ];
    if (clear && u > 0 && a.to.m.lift > 0.06 && !a.to.m.air && !a.from.m.air) {
      const out = clearance(side, place, beat, body, view) * Math.min(1, 6 * e * (1 - e));
      place[0] += out * fz;
      place[2] -= out * fx;
    }
    return {
      a,
      u,
      spot: place as Vec3,
      yaw: toesAt(side, a, u, beat),
      standing: !a.from.m.air && u <= 0,
    };
  };
  // Heels peel off as far as the leg needs; like the hip drop, sampled and smoothed over the loop.
  let pitches: Record<Side, number[]> | null = null;
  const pitchAt = (side: Side, beat: number) => {
    if (!pitches) {
      const raw: Record<Side, number[]> = { L: [], R: [] };
      for (let i = 0; i < DROPS; i++) {
        const when = (i / DROPS) * beats;
        const same: View = (x, z) => [x, z];
        const body = bodyAt(when, same);
        const drop = dropAt(when);
        for (const p of [body.pose.pelvis, body.pose.ribcage, body.pose.head]) p.y -= drop;
        for (const s of ['L', 'R'] as const) {
          const { a, u, spot, yaw } = footAt(s, when, body, same);
          const rest = (end: Around['from']) => (end.m.air ? 0.25 : (end.m.ball ?? minPitch));
          // Toes trail as the foot leaves the ground and come up again before it lands.
          const trail = a.from.m.air || u <= 0 ? 0 : 0.32 * Math.sin(Math.PI * easeInOut(u * 1.2));
          const wanted = lerp(rest(a.from), rest(a.to), easeInOut(u)) + trail;
          raw[s].push(plantFoot(body.pose, s, spot, yaw, wanted, drill.kneesOut, onBox));
        }
      }
      const w = Math.max(3, Math.round((0.24 / beats) * DROPS));
      pitches = { L: envelope(raw.L, w), R: envelope(raw.R, w) };
    }
    return sampled(pitches[side], beat);
  };

  return ({ cycle01, eq }): AnimationFrameOutput => {
    const cycle = mod(cycle01, 1);
    const beat = cycle * beats;
    const view: View = (x, z) =>
      [x - travel[0] * cycle - center[0], z - travel[1] * cycle - center[1]] as const;
    const body = bodyAt(beat, view);
    const { pose, yaw, fx, fz, here, hx, hz, flying, air, ground, bend } = body;
    const drop = dropAt(beat);
    for (const p of [pose.pelvis, pose.ribcage, pose.head]) p.y -= drop;

    for (const side of ['L', 'R'] as const) {
      const foot = footAt(side, beat, body, view);
      placeFoot(pose, side, foot.spot, foot.yaw, pitchAt(side, beat), drill.kneesOut, onBox);
      if (!foot.standing) keepFootInReach(pose, side);
    }

    const chestYaw = yaw + at(drill.chestTurn, beat);
    const reach = (side: Side) => {
      const f = pose[`foot${side}`];
      return (f.x - hx) * fx + (f.z - hz) * fz + 0.8 * (f.y - ground - air);
    };
    const forward = Math.tanh((reach('R') - reach('L')) * 1.6) * (drill.armGain ?? 1);
    for (const side of ['L', 'R'] as const) {
      const s = side === 'L' ? forward : -forward;
      switch (drill.arms ?? 'pump') {
        case 'pump': {
          const g = at(drill.guarded, beat);
          const h = at(drill.held?.weight, beat);
          const [raise, flex, out] = drill.held?.[side] ?? [0, 0, 0];
          setArm(
            pose,
            side,
            chestYaw,
            lerp(lerp(0.02 + s * 0.8, 0.4 + s * 0.12, g), raise, h),
            lerp(lerp(1.5 + s * 0.25, 1.15, g), flex, h),
            lerp(lerp(0.16, 0.42, g), out, h),
            lerp(lerp(0.12, 0, g), 0, h),
          );
          break;
        }
        case 'ready':
          setArm(pose, side, chestYaw, 0.32 + s * 0.12, 1.25, 0.3, 0.05);
          break;
        case 'wide':
          setArm(pose, side, chestYaw, 0.45, 0.75, 0.85, -0.45);
          break;
        case 'guard':
          setArm(pose, side, chestYaw, 0.5, 2.05, 0.18, 0.18);
          break;
        case 'hips':
          setArm(pose, side, chestYaw, -0.5, 1.35, 0.75, 0.75);
          break;
        case 'loose':
          setArm(pose, side, chestYaw, 0.05 + s * 0.35, 0.4 + Math.max(0, s) * 0.3);
          break;
        case 'hop':
          setArm(
            pose,
            side,
            chestYaw,
            0.05 + (flying ? Math.sin(flying.u * Math.PI) : -bend * 2) * 0.55,
            1.45,
            0.24,
          );
          break;
        case 'swing':
          setArm(
            pose,
            side,
            chestYaw,
            at(drill.swing, beat),
            at(drill.elbow, beat, 0.35),
            at(drill.spread, beat, 0.12),
            null,
          );
          break;
      }
    }

    const frame: FrameInfo = { beat, cycle01, eq, view, hips: here, yaw, air };
    drill.props?.(frame);
    drill.finish?.(pose, frame);
    let phaseIndex: 0 | 1 | 2 | 3 = drill.phases[drill.phases.length - 1][1];
    for (const [from, label] of drill.phases) if (beat >= from - 1e-6) phaseIndex = label;
    return {
      pose,
      phaseIndex,
      contraction01: clamp(0.55 + bend + air * 1.5, 0, 1),
      cycle01,
    };
  };
}
