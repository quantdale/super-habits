/**
 * Clears clipping without hand-tuning: tries small shifts of the trunk, hands, feet, elbows and
 * knees, and keeps the smallest set that clears the overlaps found by exerciseClipping.ts.
 * Used by `npm run exercises:fix`.
 */
import type { ExerciseDemoEntry } from '@/reboot/workout/exerciseTypes';
import type { ExerciseFit } from '@/reboot/workout/studio3d/exerciseFit';
import { describeClip, type CheckResult, type createClippingChecker } from './exerciseClipping';

type Part = keyof ExerciseFit;
type Axis = 0 | 1 | 2;
type Move = { parts: Part[]; axis: Axis };
export type FitResult = { animId: ExerciseDemoEntry['animId']; fit: ExerciseFit; left: string[] };
type Checker = ReturnType<typeof createClippingChecker>;

/** Search step sizes in metres. Turning an elbow or knee uses ten times as much. */
const SEARCH_FRAMES = 12;
const STEPS = [0.06, 0.03, 0.015, 0.007];
const TURN = 10;
/** Furthest a part may move before the exercise needs a change to its animation instead. */
const MAX_SHIFT = 0.09;
const MAX_TURN = 1.2;
/** Aim a little inside the limit, so a small later edit does not break the exercise again. */
const CLEARANCE = 0.8;
/** Degrees an elbow or knee may bend differently before it changes the exercise. */
const FREE_BEND = 8;

const isTurn = (part: string) => /elbow|knee/.test(part);

function possibleMoves({ holding, mirrored, clips, ...rest }: CheckResult): Move[] {
  // Feet on the floor stay there, unless they are sunk into a platform they should stand on.
  const grounded = rest.grounded.filter(
    (foot) => !clips.some((c) => c.bodyPart === foot.replace('foot', 'shoe')),
  );
  const moves: Move[] = [];
  const add = (axes: Axis[], ...parts: Part[]) =>
    axes.forEach((axis) => moves.push({ parts, axis }));
  add([1, 2], 'pelvis', 'chest');
  add([1, 2], 'pelvis');
  add([1, 2], 'chest');
  add([1, 2], 'head');
  if (holding.length === 2) add([0, 1, 2], 'handL', 'handR');
  add(grounded.length > 0 ? [0, 2] : [0, 1, 2], 'footL', 'footR');
  add([0, 1, 2], 'elbowL', 'elbowR');
  add([0, 1, 2], 'kneeL', 'kneeR');
  if (mirrored) return moves;
  for (const hand of holding) add([0, 1, 2], hand);
  for (const foot of ['footL', 'footR'] as const) {
    add(grounded.includes(foot) ? [0, 2] : [0, 1, 2], foot);
  }
  for (const one of ['elbowL', 'elbowR', 'kneeL', 'kneeR'] as const) {
    add([0, 1, 2], one);
  }
  add([0], 'pelvis', 'chest');
  return moves;
}

function shifted(fit: ExerciseFit, { parts, axis }: Move, amount: number): ExerciseFit | null {
  const next: ExerciseFit = { ...fit };
  for (const part of parts) {
    const offset: [number, number, number] = [...(fit[part] ?? ([0, 0, 0] as const))];
    // Left and right pairs move apart or together, not both the same way.
    const mirror = axis === 0 && parts[0].endsWith('L') && part.endsWith('R') ? -1 : 1;
    offset[axis] += amount * mirror * (isTurn(part) ? TURN : 1);
    offset[axis] = Number(offset[axis].toFixed(3));
    if (Math.hypot(...offset) > (isTurn(part) ? MAX_TURN : MAX_SHIFT)) return null;
    if (offset.every((n) => n === 0)) delete next[part];
    else next[part] = offset;
  }
  return next;
}

/** Searches for the smallest fit that clears one exercise. */
export function fitExercise(check: Checker, exercise: ExerciseDemoEntry): FitResult {
  const authored = check(exercise, { fit: {} });
  const authoredBends = check(exercise, { frames: SEARCH_FRAMES, fit: {} }).bends;
  const cost = (fit: ExerciseFit) => {
    const { clips, missCm, spineCm, bends } = check(exercise, {
      frames: SEARCH_FRAMES,
      fit,
      limitScale: CLEARANCE,
    });
    let total = Math.max(0, missCm - Math.max(authored.missCm, 2)) * 6;
    // The back may flex a little but must not visibly shrink or stretch.
    total += Math.max(0, authored.spineCm[0] - spineCm[0] - 1.5) * 4;
    total += Math.max(0, spineCm[1] - authored.spineCm[1] - 1.5) * 4;
    // A straight leg stays straight and a deep bend stays deep, so the movement is unchanged.
    for (let joint = 0; joint < 4; joint++) {
      let change = 0;
      for (let i = joint; i < bends.length; i += 4) {
        change = Math.max(change, Math.abs(bends[i] - authoredBends[i]));
      }
      total += Math.max(0, change - FREE_BEND) * 0.3;
    }
    for (const c of clips) total += 2 + (c.depthCm - c.limitCm * CLEARANCE) * 3;
    for (const [part, offset] of Object.entries(fit)) {
      total += Math.hypot(...offset) * (isTurn(part) ? 2 : 20);
    }
    return total;
  };
  let fit: ExerciseFit = {};
  if (authored.clips.length > 0) {
    const moves = possibleMoves(authored);
    let best = cost(fit);
    for (const step of STEPS) {
      let improved = true;
      for (let round = 0; improved && round < 8; round++) {
        improved = false;
        for (const move of moves) {
          for (const amount of [step, -step]) {
            const candidate = shifted(fit, move, amount);
            if (!candidate) continue;
            const value = cost(candidate);
            if (value >= best - 0.02) continue;
            [fit, best, improved] = [candidate, value, true];
            break;
          }
        }
      }
    }
  }
  const left = check(exercise, { fit }).clips.map(describeClip);
  return { animId: exercise.animId, fit, left };
}
