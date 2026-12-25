import { keyframes } from '@/reboot/workout/studio3d/poseHelpers';
import {
  ahead,
  clamp,
  frame,
  lerp,
  MAT,
  mix,
  onToes,
  palm,
  shoulderOf,
  SIDES,
  sign,
  standOnToes,
  trunk,
  vec,
  type CoreMove,
  type Phase,
  type Side,
} from '@/reboot/workout/studio3d/animations/builders/core/kit';
import { foldShape } from '@/reboot/workout/studio3d/animations/builders/core/crawls';

/** Toes to hands when folded over, and in a plank with the hands under the shoulders. */
const NEAR = 0.52;
const PLANK = 1.42;
const HEELS = -0.9;
const HAND_Y = MAT + 0.006;

type Times = { down: number; out: number; hold: number; back: number };

/**
 * From standing: roll down, walk the hands out, hold or press, walk them back and roll up. The feet
 * never leave their spot.
 */
export function walkout(times: Times, extra: number, pushUp: boolean): CoreMove {
  const far = PLANK + extra;
  return (ctx) => {
    const c = ctx.cycle01;
    ctx.eq.floorMat.visible = true;
    /** 0 folded, 1 all the way out; one hand moves at a time. */
    const walk = (side: Side) => {
      const back = c > times.hold;
      const [from, to] = back ? [times.hold, times.back] : [times.down, times.out];
      const t = clamp((c - from) / (to - from), 0, 1) * 3.5 - (side === 'R' ? 0 : 0.5);
      const done = clamp(Math.floor(t), 0, 3);
      const swing = done === 3 ? 0 : clamp((t - done) * 1.8, 0, 1);
      const share = (done + swing * swing * (3 - 2 * swing)) / 3;
      return { share: back ? 1 - share : share, lift: Math.sin(swing * Math.PI) ** 2 * 0.045 };
    };
    const hands = { L: walk('L'), R: walk('R') };
    const gap = (hands.L.share + hands.R.share) / 2;
    const fold = keyframes(c, [
      [0, 0],
      [0.03, 0],
      [times.down, 1],
      [times.back, 1],
      [0.98, 0],
    ]);
    const drop = pushUp
      ? keyframes(c, [
          [0, 0],
          [times.out + 0.01, 0],
          [(times.out + times.hold) / 2, 1],
          [times.hold - 0.01, 0],
        ])
      : 0;

    const plankShare = clamp((gap * (far - NEAR)) / (PLANK - NEAR), 0, 1);
    const feet = onToes(HEELS + 0.177, lerp(0.02, 1.02, plankShare));
    const open = gap * gap * (3 - 2 * gap);
    const shape = foldShape(
      feet,
      { y: HAND_Y, z: HEELS + lerp(NEAR, far, gap) },
      lerp(lerp(0.47, 0.5, gap), 0.2, drop),
      open,
    );
    // Rolling down starts at the head and ends at the hips.
    const tall = vec(0, feet.y + 0.812, feet.z + 0.02);
    const hips = clamp(fold * 1.5 - 0.5, 0, 1);
    const lower = lerp(Math.PI / 2, shape.pitch + shape.round, hips);
    const upper = lerp(Math.PI / 2, shape.pitch - shape.round, clamp(fold * 1.15, 0, 1));
    const curl = Math.sin(fold * Math.PI) * 0.3;
    const pose = trunk(mix(tall, shape.pelvis, hips), ahead(lower), {
      upper: ahead(upper),
      neck: ahead(upper - curl + 0.02),
      gaze: ahead(lerp(-0.05, lerp(upper - 1.4, -1.2, open), fold)),
    });
    for (const side of SIDES) {
      const s = sign(side);
      standOnToes(pose, side, s * 0.1, feet);
      const leg = pose.pelvis.clone().sub(pose[`foot${side}`]);
      pose[`kneePole${side}`].set(0, -leg.z, leg.y).normalize();
      const floor = vec(
        s * lerp(0.19, 0.24, drop),
        HAND_Y + hands[side].lift,
        HEELS + lerp(NEAR, far, hands[side].share),
      );
      const hang = shoulderOf(pose, side).add(vec(s * 0.05, -0.51, 0.04));
      const reached = clamp((fold - 0.45) / 0.55, 0, 1);
      const down = reached * reached * (3 - 2 * reached);
      palm(
        pose,
        side,
        mix(hang, floor, down),
        vec(s * lerp(0.3, 0.75, drop), 0.3, -0.8),
        mix(vec(0, -1, 0.2), vec(0, 0, 1), down),
        mix(vec(s, 0, 0.1), vec(0, 1, 0), down),
      );
    }
    const phase: Phase = c < times.down ? 0 : c < times.out ? 1 : c < times.hold ? 2 : 3;
    return frame(ctx, pose, 0.45 + 0.45 * gap, phase);
  };
}
