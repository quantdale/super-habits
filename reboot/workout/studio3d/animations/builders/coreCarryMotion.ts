import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { CoreMove } from '@/reboot/workout/studio3d/animations/builders/core/kit';
import {
  BALL_DRILLS,
  type BallDrillName,
} from '@/reboot/workout/studio3d/animations/builders/core/ballDrills';
import {
  DIAGONAL_DRILLS,
  LANDMINE_DRILLS,
  type DiagonalDrill,
  type LandmineDrill,
} from '@/reboot/workout/studio3d/animations/builders/core/diagonals';
import {
  PLANK_DRILLS,
  type PlankDrill,
} from '@/reboot/workout/studio3d/animations/builders/core/plankDrills';
import {
  SIDE_DRILLS,
  type SideDrill,
} from '@/reboot/workout/studio3d/animations/builders/core/sideDrills';
import {
  FLOOR_DRILLS,
  type FloorDrill,
} from '@/reboot/workout/studio3d/animations/builders/core/floorDrills';
import {
  HANG_DRILLS,
  type HangDrill,
} from '@/reboot/workout/studio3d/animations/builders/core/hangDrills';
import {
  QUAD_DRILLS,
  ROLLOUT_DRILLS,
  TWIST_DRILLS,
  type QuadDrill,
  type RolloutDrill,
  type TwistDrill,
} from '@/reboot/workout/studio3d/animations/builders/core/kneelDrills';
import {
  carryMove,
  type CarryMove,
} from '@/reboot/workout/studio3d/animations/builders/core/carries';
import {
  crawlMove,
  type CrawlMove,
} from '@/reboot/workout/studio3d/animations/builders/core/crawls';
import {
  floorMove,
  type FloorMove,
} from '@/reboot/workout/studio3d/animations/builders/core/floor';
import {
  hangMove,
  supportMove,
  type HangMove,
  type SupportMove,
} from '@/reboot/workout/studio3d/animations/builders/core/hanging';
import {
  plankMove,
  type PlankMove,
} from '@/reboot/workout/studio3d/animations/builders/core/planks';
import {
  quadMove,
  rolloutMove,
  twistMove,
  type QuadMove,
  type RolloutMove,
  type TwistMove,
} from '@/reboot/workout/studio3d/animations/builders/core/rolls';
import {
  sidePlankMove,
  type SidePlankMove,
} from '@/reboot/workout/studio3d/animations/builders/core/sidePlanks';
import {
  bendMove,
  chopMove,
  landmineMove,
  pallofMove,
  type BendMove,
  type ChopMove,
  type LandmineMove,
  type PallofMove,
} from '@/reboot/workout/studio3d/animations/builders/core/standing';

const DRILLS: Record<string, Record<string, CoreMove> | undefined> = {
  floor: FLOOR_DRILLS,
  rollout: ROLLOUT_DRILLS,
  quad: QUAD_DRILLS,
  twist: TWIST_DRILLS,
  hang: HANG_DRILLS,
  ball: BALL_DRILLS,
  diagonal: DIAGONAL_DRILLS,
  landmine: LANDMINE_DRILLS,
  plank: PLANK_DRILLS,
  side: SIDE_DRILLS,
};

/** A family of moves and the move itself, such as `plank_long_lever` or `carry_zercher_barbell`. */
export type CoreCarryPosture =
  | `ball_${BallDrillName}`
  | `diagonal_${DiagonalDrill}`
  | `plank_${PlankMove | PlankDrill}`
  | `side_${SidePlankMove | SideDrill}`
  | `floor_${FloorMove | FloorDrill}`
  | `rollout_${RolloutMove | RolloutDrill}`
  | `quad_${QuadMove | QuadDrill}`
  | `twist_${TwistMove | TwistDrill}`
  | `hang_${HangMove | HangDrill}`
  | `support_${SupportMove}`
  | `carry_${CarryMove}`
  | `crawl_${CrawlMove}`
  | `pallof_${PallofMove}`
  | `chop_${ChopMove}`
  | `bend_${BendMove}`
  | `landmine_${LandmineMove | LandmineDrill}`;

export type CoreCarrySpec = {
  posture: CoreCarryPosture;
  isHold?: boolean;
  /** Carries only: a slow high-knee march, on the spot or down the lane, instead of a walk. */
  gait?: 'march' | 'march_in_place';
};

export function createCoreCarryEvaluator({ posture, gait }: CoreCarrySpec): ExerciseEvaluator {
  const split = posture.indexOf('_');
  const family = posture.slice(0, split);
  const move = posture.slice(split + 1);
  const drill = DRILLS[family]?.[move];
  if (drill) return drill;
  switch (family) {
    case 'plank':
      return plankMove(move as PlankMove);
    case 'side':
      return sidePlankMove(move as SidePlankMove);
    case 'floor':
      return floorMove(move as FloorMove);
    case 'rollout':
      return rolloutMove(move as RolloutMove);
    case 'quad':
      return quadMove(move as QuadMove);
    case 'twist':
      return twistMove(move as TwistMove);
    case 'hang':
      return hangMove(move as HangMove);
    case 'support':
      return supportMove(move as SupportMove);
    case 'carry':
      return carryMove(move as CarryMove, gait);
    case 'crawl':
      return crawlMove(move as CrawlMove);
    case 'pallof':
      return pallofMove(move as PallofMove);
    case 'chop':
      return chopMove(move as ChopMove);
    case 'bend':
      return bendMove(move as BendMove);
    case 'landmine':
      return landmineMove(move as LandmineMove);
  }
  throw new Error(`Unknown core posture: ${posture}`);
}
