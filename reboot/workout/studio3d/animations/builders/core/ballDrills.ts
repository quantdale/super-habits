import type * as THREE from 'three';
import { easeInOut, keyframes } from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  clamp,
  frame,
  handTo,
  mix,
  SIDES,
  sign,
  vec,
  type CoreMove,
  type Phase,
} from '@/reboot/workout/studio3d/animations/builders/core/kit';
import {
  meet,
  stance,
  type Stance,
} from '@/reboot/workout/studio3d/animations/builders/core/standing';

/** Medicine-ball throws into a wall, and swings that are stopped dead without letting go. */

/** Loop position, then where the ball is: turned left, above level, away from the shoulders. */
type Stop = [at: number, yaw: number, rise: number, away: number, dip?: number];

type BallDrill = {
  stance: Stance;
  path: Stop[];
  /** How much of the turn the hips share. */
  hips?: number;
  /** Ends of the first three phases. */
  phases: [number, number, number];
  /** Leaves the hands, meets the wall and comes back between these moments. */
  wall?: { on: 'left' | 'right' | 'front'; release: number; caught: number; rise?: number };
  /** One hand drives from behind the ball, the other steadies it. */
  punch?: boolean;
};

const WALL_AT = 1.32;
const BALL = 0.145;

/** Palms flat on both sides of the ball, or one behind it for a shot-put punch. */
function hold(
  pose: RigPose,
  at: THREE.Vector3,
  along: THREE.Vector3,
  drive: number,
  open: number,
  punchSide: 'L' | 'R' = 'R',
) {
  const right = pose.torsoRight;
  for (const side of SIDES) {
    const s = sign(side);
    const isDriver = side === punchSide;
    const out = right.clone().multiplyScalar(-s);
    const driveOut = right.clone().multiplyScalar(-s);
    if (drive >= 0 && isDriver) out.copy(mix(driveOut, along.clone().negate(), drive)).normalize();
    if (drive > 0 && !isDriver) out.addScaledVector(along, -0.6 * drive).normalize();
    const elbow = out.clone().add(vec(0, -0.75, 0));
    if (drive >= 0 && isDriver) {
      // High and wide behind the ball, wherever the arm is on its way out.
      elbow
        .copy(driveOut)
        .multiplyScalar(1 - 0.8 * drive)
        .add(vec(0, 0.15 + 0.5 * drive, 0))
        .addScaledVector(pose.torsoForward, -0.35);
    }
    handTo(pose, side, at.clone().addScaledVector(out, BALL + open), elbow, 'flat');
    pose[`handPalmNormal${side}`] = out;
    pose[`handForward${side}`] = mix(along, vec(0, 1, 0), isDriver ? Math.max(0, drive) : 0);
  }
}

const drill =
  (spec: BallDrill): CoreMove =>
  (ctx) => {
    const { cycle01: c, eq } = ctx;
    const { path, wall } = spec;
    const along = (pick: (stop: Stop) => number) =>
      keyframes(
        c,
        path.map((stop) => [stop[0], pick(stop)]),
      );
    const yaw = along((stop) => stop[1]);
    const rise = along((stop) => stop[2]);
    const away = along((stop) => stop[3]);
    const pose = stance(eq, spec.stance, {
      hips: yaw * (spec.hips ?? 0),
      chest: yaw * 0.72,
      dip: along((stop) => stop[4] ?? 0.2),
    });
    const at = meet(pose, yaw, rise, away);
    const line = vec(
      Math.sin(yaw) * Math.cos(rise),
      Math.sin(rise),
      Math.cos(yaw) * Math.cos(rise),
    );
    const ball = eq.use('medicineBall').root;
    ball.position.copy(at);

    let gone = 0;
    if (wall) {
      const { root } = eq.use('studioWall');
      const front = wall.on === 'front';
      const onRight = wall.on === 'right';
      root.rotation.y = front ? Math.PI : onRight ? Math.PI / 2 : -Math.PI / 2;
      root.position.set(
        front ? 0 : onRight ? -WALL_AT + 0.395 : WALL_AT - 0.395,
        0,
        front ? WALL_AT - 0.395 : 0.12,
      );
      const flight = clamp((c - wall.release) / (wall.caught - wall.release), 0, 1);
      gone = flight < 0.5 ? flight * 2 : 2 - flight * 2;
      const hit = at.clone().add(vec(0, wall.rise ?? 0.08, 0));
      if (front) hit.z = WALL_AT - BALL - 0.005;
      else if (onRight) {
        hit.x = -WALL_AT + BALL + 0.005;
        hit.z += (at.x - hit.x) * 0.35;
      } else {
        hit.x = WALL_AT - BALL - 0.005;
        hit.z += (hit.x - at.x) * 0.35;
      }
      ball.position.lerp(hit, gone);
      ball.position.y += Math.sin(gone * Math.PI) * 0.04;
    }
    const drive = spec.punch ? clamp((away - 0.3) / 0.22, 0, 1) : -1;
    hold(pose, at, line, drive, Math.min(1, gone * 6) * 0.075, wall?.on === 'right' ? 'L' : 'R');
    const [a, b, d] = spec.phases;
    const phase: Phase = c < a ? 0 : c < b ? 1 : c < d ? 2 : 3;
    const speed = easeInOut(clamp(1 - Math.abs(c - a - 0.12) * 4, 0, 1));
    return frame(ctx, pose, 0.6 + 0.4 * speed, phase);
  };

const HIP = 0.44;

export const BALL_DRILLS = {
  /** Kneeling side-on, the knee by the -X far wall up: from the far hip into the wall. */
  kneel_scoop: drill({
    stance: 'half_right_up',
    path: [
      [0, 0, -0.45, 0.42],
      [0.08, 0, -0.45, 0.42],
      [0.26, 0.95, -0.95, HIP],
      [0.32, 0.95, -0.95, HIP],
      [0.44, -0.95, -0.12, 0.46],
      [0.72, -0.95, -0.12, 0.46],
      [0.94, 0, -0.45, 0.42],
    ],
    phases: [0.08, 0.32, 0.6],
    wall: { on: 'right', release: 0.44, caught: 0.74 },
  }),
  kneel_shot_put: drill({
    stance: 'half_right_up',
    punch: true,
    path: [
      [0, 0.1, -0.12, 0.29],
      [0.1, 0.1, -0.12, 0.29],
      [0.26, 0.75, -0.08, 0.29],
      [0.34, 0.75, -0.08, 0.29],
      [0.45, -1.3, 0, 0.56],
      [0.76, -1.3, 0, 0.56],
      [0.94, 0.1, -0.12, 0.29],
    ],
    phases: [0.1, 0.34, 0.6],
    wall: { on: 'right', release: 0.45, caught: 0.74 },
  }),
  /** The throw is quick; the catch is drawn out to a dead stop beside the far hip. */
  kneel_catch: drill({
    stance: 'half_right_up',
    path: [
      [0, 0.95, -0.95, HIP],
      [0.1, -0.95, -0.12, 0.46],
      [0.34, -0.95, -0.12, 0.46],
      [0.62, 0.95, -0.95, HIP],
      [1, 0.95, -0.95, HIP],
    ],
    phases: [0.22, 0.38, 0.62],
    wall: { on: 'right', release: 0.1, caught: 0.34 },
  }),
  kneel_fake: drill({
    stance: 'half_left_up',
    path: [
      [0, 0, -0.45, 0.42],
      [0.06, 0, -0.45, 0.42],
      [0.24, -0.95, -0.95, HIP],
      [0.32, -0.95, -0.95, HIP],
      [0.39, 0, -0.14, 0.46],
      [0.86, 0, -0.14, 0.46],
      [1, 0, -0.45, 0.42],
    ],
    phases: [0.06, 0.32, 0.46],
  }),
  stand_fake: drill({
    stance: 'stand',
    hips: 0.5,
    path: [
      [0, -0.95, -0.95, HIP, 0.7],
      [0.2, -0.95, -0.95, HIP, 0.7],
      [0.29, 0.45, -0.45, 0.46, 0.3],
      [0.78, 0.45, -0.45, 0.46, 0.3],
      [1, -0.95, -0.95, HIP, 0.7],
    ],
    phases: [0.2, 0.28, 0.4],
  }),
  stand_fake_punch: drill({
    stance: 'stand',
    hips: 0.5,
    punch: true,
    path: [
      [0, -0.55, -0.1, 0.29, 0.4],
      [0.2, -0.55, -0.1, 0.29, 0.4],
      [0.29, 1.3, -0.02, 0.56, 0.25],
      [0.78, 1.3, -0.02, 0.56, 0.25],
      [1, -0.55, -0.1, 0.29, 0.4],
    ],
    phases: [0.2, 0.28, 0.4],
  }),
  /** Square to the wall: across to one hip and back out to the front. */
  front_scoop: drill({
    stance: 'stand',
    hips: 0.15,
    path: [
      [0, 0, -0.55, 0.42, 0.75],
      [0.08, 0, -0.55, 0.42, 0.75],
      [0.26, -0.95, -0.95, HIP, 0.9],
      [0.32, -0.95, -0.95, HIP, 0.9],
      [0.44, 0, -0.05, 0.46, 0.4],
      [0.72, 0, -0.05, 0.46, 0.4],
      [0.94, 0, -0.55, 0.42, 0.75],
    ],
    phases: [0.08, 0.32, 0.6],
    wall: { on: 'front', release: 0.44, caught: 0.74, rise: 0.22 },
  }),
  chop_stop: drill({
    stance: 'stand',
    hips: 0.5,
    path: [
      [0, -0.6, 0.95, 0.455, 0.12],
      [0.2, -0.6, 0.95, 0.455, 0.12],
      [0.3, 0.85, -0.95, 0.455, 1.05],
      [0.78, 0.85, -0.95, 0.455, 1.05],
      [1, -0.6, 0.95, 0.455, 0.12],
    ],
    phases: [0.2, 0.28, 0.42],
  }),
  lift_stop: drill({
    stance: 'stand',
    hips: 0.5,
    path: [
      [0, -0.75, -1, 0.455, 0.9],
      [0.2, -0.75, -1, 0.455, 0.9],
      [0.3, 0.75, 0.45, 0.455, 0.1],
      [0.78, 0.75, 0.45, 0.455, 0.1],
      [1, -0.75, -1, 0.455, 0.9],
    ],
    phases: [0.2, 0.28, 0.42],
  }),
} satisfies Record<string, CoreMove>;

export type BallDrillName = keyof typeof BALL_DRILLS;
