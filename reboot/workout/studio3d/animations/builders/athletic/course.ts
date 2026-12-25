import * as THREE from 'three';
import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';
import type { Side } from '@/reboot/workout/studio3d/rigTypes';
import {
  placeAgilityCones,
  showTurfTrack,
} from '@/reboot/workout/studio3d/animations/builders/common';
import { runningLane } from '@/reboot/workout/studio3d/animations/builders/athletic/floor';
import {
  Steps,
  runDrill,
  type Drill,
  type FrameInfo,
  type StepOptions,
} from '@/reboot/workout/studio3d/animations/builders/athletic/footwork';

export type Point = readonly [x: number, z: number];
type Label = 0 | 1 | 2 | 3;

const smooth = (u: number) => {
  const c = Math.max(0, Math.min(1, u));
  return c * c * (3 - 2 * c);
};
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const heading = ([ax, az]: Point, [bx, bz]: Point) => Math.atan2(bx - ax, bz - az);
const other = (side: Side): Side => (side === 'L' ? 'R' : 'L');

type Stance = { height: number; lean: number; guarded: number };
const SPRINT: Stance = { height: 0.85, lean: 0.24, guarded: 0 };
const SHUFFLE: Stance = { height: 0.74, lean: 0.36, guarded: 1 };
const BACK: Stance = { height: 0.79, lean: 0.36, guarded: 0.5 };
const READY: Stance = { height: 0.76, lean: 0.34, guarded: 1 };

type RunOptions = {
  /** Half the distance between the feet, for curves. */
  half?: number;
  steps?: number;
  /** Foot of the last step: the outside foot of the cut that follows. */
  plant?: Side;
  /** Foot of the first step. */
  first?: Side;
  /** Toe direction of the last step, when it already points toward the next leg. */
  plantYaw?: number;
  /** Which way to turn into this leg. */
  turn?: 'left' | 'right';
  stance?: Partial<Stance>;
  step?: StepOptions;
};

/** A cone course: runs, shuffles, backpedals, turns and touches, written leg by leg. */
export class Course {
  readonly steps = new Steps();
  private here: Point;
  private face: number;
  private next: Side = 'L';
  private last: Side | null = null;
  private firstSide: Side | null = null;
  private readonly firstFace: number;
  private readonly turns: { t: number; by: number; over: number }[] = [];
  private readonly stances: { t: number; to: Stance }[] = [];
  private readonly phases: [number, Label][] = [];
  private readonly bumps: { a: number; b: number; dip: number; lean: number; side: number }[] = [];
  private readonly touches: { a: number; b: number; hand: Side; at: Point; y: number }[] = [];

  constructor(start: Point, face = 0) {
    this.here = start;
    this.face = face;
    this.firstFace = face;
  }

  /** The phase label from here on. */
  label(label: Label): this {
    this.phases.push([this.steps.at, label]);
    return this;
  }
  /** Turns the body around beat `at`, by the shorter way unless told otherwise. */
  turnTo(yaw: number, way?: 'left' | 'right', at = this.steps.at, over?: number): this {
    let by = wrapAngle(yaw - this.face);
    if (way === 'left' && by < -0.01) by += Math.PI * 2;
    if (way === 'right' && by > 0.01) by -= Math.PI * 2;
    if (Math.abs(by) > 1e-4) {
      this.turns.push({ t: at, by, over: over ?? Math.max(1.5, Math.abs(by) * 0.85) });
    }
    this.face = yaw;
    return this;
  }
  /** Continues from a point after steps written by hand. */
  at(point: Point): this {
    this.here = point;
    return this;
  }
  private stand(stance: Stance, o?: Partial<Stance>) {
    this.stances.push({ t: this.steps.at, to: { ...stance, ...o } });
  }
  private foot(side: Side, [x, z]: Point, half: number, yaw: number, o: StepOptions) {
    const s = side === 'L' ? half : -half;
    if (side === this.last) this.gather();
    const to: Point = [x + Math.cos(yaw) * s, z - Math.sin(yaw) * s];
    // A foot that hardly travels is not lifted as high as in a full stride.
    const from = this.steps[side].at(-1);
    const far = from ? Math.hypot(to[0] - from.x, to[1] - from.z) : 1;
    const lift = (o.lift ?? 0.1) * Math.min(1, 0.4 + far);
    this.steps.step(side, to[0], to[1], { yaw, ...o, lift });
    this.firstSide ??= side;
    this.last = side;
    this.next = other(side);
  }
  /** Brings the other foot in, so no foot ever has to step twice in a row. */
  private gather() {
    const [x, z] = this.here;
    const side = other(this.last!);
    const s = side === 'L' ? 0.11 : -0.11;
    this.steps.step(side, x + Math.cos(this.face) * s, z - Math.sin(this.face) * s, {
      dt: 0.9,
      swing: 0.95,
      lift: 0.05,
      rise: 0,
      yaw: this.face,
    });
    this.last = side;
  }
  private count(length: number, stride: number, o: RunOptions): number {
    const n = o.steps ?? Math.max(2, Math.round(length / stride));
    if (o.first) this.next = o.first;
    if (!o.plant) return n;
    const last = n % 2 === 1 ? this.next : other(this.next);
    return last === o.plant ? n : n + 1;
  }
  private along(x: number, z: number, i: number, n: number): Point {
    return [
      this.here[0] + ((x - this.here[0]) * i) / n,
      this.here[1] + ((z - this.here[1]) * i) / n,
    ];
  }

  /** Runs straight to a point, facing it. */
  sprint(x: number, z: number, o: RunOptions = {}): this {
    const yaw = heading(this.here, [x, z]);
    this.stand(SPRINT, o.stance);
    this.turnTo(yaw, o.turn);
    const n = this.count(Math.hypot(x - this.here[0], z - this.here[1]), 0.56, o);
    for (let i = 1; i <= n; i++) {
      const plant = i === n && (o.plant !== undefined || o.plantYaw !== undefined);
      this.foot(
        this.next,
        this.along(x, z, i, n),
        plant ? 0.15 : 0.075,
        plant ? (o.plantYaw ?? yaw) : yaw,
        // The first step out of a stop is lower and takes a little longer.
        this.last
          ? { swing: 1.55, lift: 0.2, rise: 0.02, ...o.step }
          : { dt: 1.3, swing: 1.2, lift: 0.12, rise: 0.02, ...o.step },
      );
    }
    this.here = [x, z];
    return this;
  }
  /** Runs along a curve through the points, turning with it. */
  curve(points: readonly Point[], o: RunOptions = {}): this {
    const path = new THREE.CatmullRomCurve3(
      [this.here, ...points].map(([x, z]) => new THREE.Vector3(x, 0, z)),
      false,
      'centripetal',
    );
    this.stand(SPRINT, o.stance);
    const n = this.count(path.getLength(), 0.5, o);
    for (let i = 1; i <= n; i++) {
      const p = path.getPointAt(i / n);
      const d = path.getTangentAt(i / n);
      const yaw = Math.atan2(d.x, d.z);
      this.turnTo(yaw, undefined, this.steps.at + 0.4, 1.8);
      this.foot(this.next, [p.x, p.z], o.half ?? 0.115, yaw, {
        swing: 1.5,
        lift: 0.18,
        rise: 0.02,
        ...o.step,
      });
    }
    this.here = points[points.length - 1];
    return this;
  }
  /** Runs backward (or diagonally backward) to a point while facing `face`. */
  back(x: number, z: number, o: RunOptions & { face?: number } = {}): this {
    this.stand(BACK, o.stance);
    const yaw = o.face ?? this.face;
    this.turnTo(yaw, o.turn);
    const n = this.count(Math.hypot(x - this.here[0], z - this.here[1]), 0.5, o);
    for (let i = 1; i <= n; i++) {
      this.foot(this.next, this.along(x, z, i, n), 0.1, yaw, {
        swing: 1.35,
        lift: 0.11,
        rise: 0.01,
        ...o.step,
      });
    }
    this.here = [x, z];
    return this;
  }
  /** Side-shuffles to a point while facing `face`: lead foot, then trail foot, never crossing. */
  shuffle(
    x: number,
    z: number,
    o: {
      face?: number;
      pairs?: number;
      half?: number;
      /** Ends on a wide plant of the lead foot, ready to push back the other way. */
      open?: boolean;
      stance?: Partial<Stance>;
      step?: StepOptions;
    } = {},
  ): this {
    this.stand(SHUFFLE, o.stance);
    const yaw = o.face ?? this.face;
    this.turnTo(yaw);
    const dx = x - this.here[0];
    const dz = z - this.here[1];
    const lead: Side = dx * Math.cos(yaw) - dz * Math.sin(yaw) >= 0 ? 'L' : 'R';
    const out = lead === 'L' ? 0.2 : -0.2;
    const pairs = o.pairs ?? Math.max(1, Math.round(Math.hypot(dx, dz) / 0.46));
    const half = o.half ?? 0.2;
    const step = { swing: 0.95, lift: 0.045, rise: 0, ...o.step };
    for (let i = 1; i <= pairs; i++) {
      const p = this.along(x, z, i, pairs);
      this.foot(lead, p, half + (i === pairs ? 0.06 : 0), yaw + out, step);
      if (i < pairs || !o.open) this.foot(other(lead), p, half, yaw - out, step);
    }
    this.here = [x, z];
    return this;
  }
  /** Lands on both feet: a jump stop, split step or stick. */
  land(o: StepOptions & { half?: number; stagger?: number; stance?: Partial<Stance> } = {}): this {
    this.stand(READY, o.stance);
    const [x, z] = this.here;
    const h = o.half ?? 0.2;
    const f = (o.stagger ?? 0) / 2;
    const c = Math.cos(this.face);
    const s = Math.sin(this.face);
    this.steps.both(x + c * h + s * f, z - s * h + c * f, x - c * h - s * f, z + s * h - c * f, {
      dt: this.last ? 1.3 : 1,
      swing: 0.9,
      lift: 0.04,
      rise: 0.05,
      ...o,
    });
    this.last = null;
    return this;
  }
  /** Sinks into the stance for some beats. */
  hold(beats: number, dip = 0.05, lean = 0.1): this {
    this.sink(this.steps.at, this.steps.at + beats, dip, lean);
    this.steps.wait(beats);
    return this;
  }
  /** Lowers the hips between two beats, easing in and out around them. */
  sink(a: number, b: number, dip: number, lean = 0.1, side = 0): this {
    this.bumps.push({ a, b, dip, lean, side });
    return this;
  }
  /** Drops to put a hand on a cone (or another low point) and stays there for `beats`. */
  touch(
    hand: Side,
    at: Point,
    beats = 0.7,
    o: { y?: number; dip?: number; lean?: number } = {},
  ): this {
    const a = this.steps.at;
    const dx = at[0] - this.here[0];
    const dz = at[1] - this.here[1];
    const sideways = (Math.cos(this.face) * dx - Math.sin(this.face) * dz) * 0.6;
    this.sink(a, a + beats, o.dip ?? 0.24, o.lean ?? 0.55, Math.max(-0.3, Math.min(0.3, sideways)));
    this.touches.push({ a, b: a + beats, hand, at, y: o.y ?? 0.2 });
    this.steps.wait(beats);
    return this;
  }
  /** Holds one foot off the ground, e.g. to stick a landing on the other leg. */
  lift(side: Side, at: readonly [number, number, number] = [0, 0.28, -0.2], swing = 0.8): this {
    this.steps.hang(side, [side === 'L' ? at[0] : -at[0], at[1], at[2]], { swing });
    this.next = side;
    this.last = null;
    return this;
  }
  /** A single step that opens the hips toward a new direction. */
  open(side: Side, to: Point, yaw: number): this {
    this.turnTo(yaw, undefined, this.steps.at + 0.4);
    this.steps.step(side, to[0], to[1], { yaw, swing: 1, lift: 0.1 });
    this.last = side;
    this.next = other(side);
    this.here = to;
    return this;
  }

  build(
    o: { cones: readonly Point[]; travel?: Point } & Partial<
      Omit<Drill, 'steps' | 'travel' | 'phases'>
    >,
  ): ExerciseEvaluator {
    const { cones, travel, ...rest } = o;
    this.turnTo(this.firstFace);
    if (this.last && this.last === this.firstSide) this.gather();
    const beats = this.steps.at;
    const bump = (a: number, b: number, beat: number, ease = 1) => {
      const value = (t: number) => smooth((t - a + ease) / ease) * smooth((b + ease - t) / ease);
      return Math.max(value(beat), value(beat - beats), value(beat + beats));
    };
    const sum = (key: 'dip' | 'lean' | 'side') => (beat: number) =>
      this.bumps.reduce((v, one) => v + one[key] * bump(one.a, one.b, beat), 0);
    const stance = (key: keyof Stance) => (beat: number) => {
      const list = this.stances;
      let i = list.length - 1;
      while (i >= 0 && list[i].t > beat) i--;
      const now = list[(i + list.length) % list.length];
      const was = list[(i - 1 + 2 * list.length) % list.length];
      const since = i < 0 ? beat + beats - now.t : beat - now.t;
      return was.to[key] + (now.to[key] - was.to[key]) * smooth(since / 1.2);
    };
    const lean = stance('lean');
    const leanMore = sum('lean');
    const props = (frame: FrameInfo) => {
      const shown: Point[] = [];
      if (travel) {
        const sideways = Math.abs(travel[0]) > Math.abs(travel[1]);
        runningLane(sideways ? travel[0] : travel[1], sideways)(frame);
        for (let lap = -3; lap <= 3; lap++) {
          for (const [x, z] of cones) {
            const p = frame.view(x + lap * travel[0], z + lap * travel[1]);
            if (Math.max(Math.abs(p[0]), Math.abs(p[1])) < 1.72) shown.push(p);
          }
        }
      } else {
        showTurfTrack(frame.eq, { showLane: false, showGrid: true });
        for (const [x, z] of cones) shown.push(frame.view(x, z));
      }
      if (shown.length > 0) placeAgilityCones(frame.eq, shown);
    };
    return runDrill({
      yaw: (beat) =>
        this.turns.reduce((yaw, { t, by, over }) => {
          const turned = (b: number) => smooth((b - t) / over + 0.45);
          return yaw + by * (turned(beat) + turned(beat - beats) + turned(beat + beats) - 1);
        }, this.firstFace),
      height: stance('height'),
      guarded: stance('guarded'),
      dip: sum('dip'),
      lean: (beat) => lean(beat) + leanMore(beat),
      sideLean: sum('side'),
      drive: 0.3,
      armGain: 0.8,
      kneesOut: 0.16,
      props,
      ...rest,
      steps: this.steps,
      travel,
      phases: this.phases,
      finish: (pose, frame) => {
        for (const { a, b, hand, at, y } of this.touches) {
          const w = bump(a, b, frame.beat, 0.9);
          if (w <= 0) continue;
          const [x, z] = frame.view(at[0], at[1]);
          const target = new THREE.Vector3(x, y, z);
          const { shoulder } = solveArm(pose, hand);
          const reach = target.clone().sub(shoulder);
          if (reach.length() > 0.51) target.copy(shoulder).addScaledVector(reach.normalize(), 0.51);
          pose[`hand${hand}`].lerp(target, w);
        }
        rest.finish?.(pose, frame);
      },
    });
  }
}
