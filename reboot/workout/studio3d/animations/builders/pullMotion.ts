import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import {
  createBodyweightRow,
  evaluateBackExtension,
  evaluateProne,
  evaluateReverseHyper,
  shrugRecipe,
} from '@/reboot/workout/studio3d/animations/builders/pullFloor';
import {
  evaluateHang,
  evaluateLever,
  evaluatePullUp,
  evaluateRingMuscleUp,
  evaluateSkinTheCat,
} from '@/reboot/workout/studio3d/animations/builders/pullHangs';
import {
  facePullRecipe,
  halfKneelingRecipe,
  seatedCableRecipe,
  standingCableRecipe,
  uprightRowRecipe,
} from '@/reboot/workout/studio3d/animations/builders/pullCableRows';
import {
  kneelingPulldownRecipe,
  machineRowRecipe,
  pulldownRecipe,
  straightArmRecipe,
  type MachineRowLine,
} from '@/reboot/workout/studio3d/animations/builders/pullCables';
import {
  runRecipe,
  type PullRecipe,
} from '@/reboot/workout/studio3d/animations/builders/pullRecipe';
import {
  benchRowRecipe,
  bentOverRecipe,
  inclineRowRecipe,
  renegadeRecipe,
  sealRowRecipe,
  tBarRecipe,
} from '@/reboot/workout/studio3d/animations/builders/pullRows';
import {
  createPullMove,
  type PullMove,
} from '@/reboot/workout/studio3d/animations/builders/pull/moves';
import type { HeldEquipKind, SideMode } from '@/reboot/workout/studio3d/animations/builders/common';

export type PullPosture =
  | 'pull_up'
  | 'dead_hang'
  | 'front_lever'
  | 'back_lever'
  | 'skin_the_cat'
  | 'muscle_up'
  | 'lat_pulldown'
  | 'kneeling_pulldown'
  | 'straight_arm_pulldown'
  | 'bent_over_row'
  | 'single_arm_bench_row'
  | 'chest_supported_incline_row'
  | 'seal_row'
  | 'seated_cable_row'
  | 'standing_cable_row'
  | 'half_kneeling_row'
  | 'machine_row'
  | 'inverted_row'
  | 'ring_row'
  | 'renegade_row'
  | 't_bar_row'
  | 'face_pull'
  | 'upright_row'
  | 'shrug'
  | 'back_extension'
  | 'prone_superman'
  | 'reverse_hyper';

/** Sibling exercises that share a posture; a posture ignores styles that are not its own. */
export type PullStyle =
  | 'behind_neck'
  | 'lean_back'
  | 'cross_body'
  | 'lever_machine'
  | 'half_kneeling'
  | 'iliac'
  | 'straight_arm'
  | 'deep_hinge'
  | 'swim'
  | 'scapular'
  | 'scapular_lift'
  | 'deficit'
  | 'dead_stop'
  | 'banded'
  | 'staggered'
  | 'split'
  | 'hand_on_box'
  | 'kroc'
  | 'high'
  | 'rotational'
  | 'low_to_high'
  | 'high_pull'
  | 'cambered'
  | 'tripod'
  | 'three_point'
  | 'lat_sweep'
  | 'helms'
  | 'feet_elevated'
  | 'wide'
  | 'archer'
  | 'curl'
  | 'face_pull'
  | 'rear_delt'
  | 'power'
  | 'behind_back'
  | 'rounded'
  | 'single_leg'
  | 'bench'
  | 'ball';

const RECIPES: Partial<Record<PullPosture, (spec: PullMotionSpec) => PullRecipe>> = {
  lat_pulldown: pulldownRecipe,
  kneeling_pulldown: kneelingPulldownRecipe,
  straight_arm_pulldown: straightArmRecipe,
  machine_row: machineRowRecipe,
  bent_over_row: bentOverRecipe,
  t_bar_row: tBarRecipe,
  seal_row: sealRowRecipe,
  single_arm_bench_row: benchRowRecipe,
  chest_supported_incline_row: inclineRowRecipe,
  renegade_row: renegadeRecipe,
  half_kneeling_row: halfKneelingRecipe,
  seated_cable_row: seatedCableRecipe,
  standing_cable_row: standingCableRecipe,
  face_pull: facePullRecipe,
  upright_row: uprightRowRecipe,
  shrug: shrugRecipe,
};

export type PullMotionSpec = {
  posture: PullPosture;
  style?: PullStyle;
  /** Machine rows: where the handles start and which way the elbows travel. */
  machineLine?: MachineRowLine;
  /** Free-weight rows: elbows wide, at about 45 degrees, or tucked to the ribs. */
  flare?: 'wide' | 'mid' | 'tuck';
  /** Free-weight rows: where the load meets the trunk, in metres up from the hips. */
  pullTo?: number;
  equip: HeldEquipKind;
  sideMode?: SideMode;
  grip?: 'pronated' | 'supinated' | 'neutral' | 'mixed';
  width?: number;
  /** Free-weight rows: how far the trunk leans, in radians from upright. */
  torsoLean?: number;
  isHold?: boolean;
  scapularOnly?: boolean;
  /** Tuck / straddle / full body posture for levers & L-sit pull-ups */
  legMode?: 'straight' | 'tuck' | 'open_tuck' | 'l_sit' | 'single_leg' | 'straddle';
  /** Pull-ups: how the body travels, from a plain chin-over-bar rep to timed lock-offs. */
  bodyPath?:
    'chin' | 'chest' | 'sternum' | 'high' | 'archer' | 'typewriter' | 'lock_offs' | 'lock_off_90';
  gripStyle?: 'false_grip' | 'towel';
  /** Extra load or help: plate on a dip belt, band under one foot, counterweighted knee pad. */
  load?: 'dip_belt' | 'band' | 'knee_pad';
  /** Elbow angle in degrees of a held pull-up; held at the top when left out. */
  holdElbow?: number;
  /** Rings turn from palms-away at the bottom to palms-in at the top. */
  ringTurn?: boolean;
  /** One-arm hang: the helping hand holds a strap below the bar instead of the bar. */
  assistLow?: boolean;
};

/** `move` picks a variation from `pull/`, which decides everything the other options would. */
export type PullSpec = PullMotionSpec & { move?: PullMove };

export function createPullEvaluator(spec: PullSpec): ExerciseEvaluator {
  if (spec.move) return createPullMove(spec.move);
  const recipe = RECIPES[spec.posture]?.(spec);
  if (recipe) return (ctx) => runRecipe(recipe, ctx);

  switch (spec.posture) {
    case 'pull_up':
      return (ctx) => evaluatePullUp(spec, ctx);
    case 'dead_hang':
      return (ctx) => evaluateHang(spec, ctx);
    case 'front_lever':
    case 'back_lever':
      return (ctx) => evaluateLever(spec, ctx);
    case 'skin_the_cat':
      return (ctx) => evaluateSkinTheCat(spec, ctx);
    case 'muscle_up':
      return evaluateRingMuscleUp;
    case 'inverted_row':
    case 'ring_row':
      return createBodyweightRow(spec);
    case 'back_extension':
      return (ctx) => evaluateBackExtension(spec, ctx);
    case 'reverse_hyper':
      return (ctx) => evaluateReverseHyper(spec, ctx);
    default:
      return (ctx) => evaluateProne(spec, ctx);
  }
}
