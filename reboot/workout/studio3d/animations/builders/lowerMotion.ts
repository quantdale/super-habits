import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { Side } from '@/reboot/workout/studio3d/rigTypes';
import type { LowerLoad } from '@/reboot/workout/studio3d/animations/builders/lower/loads';
import {
  createLegacyEvaluator,
  type LegacySpec,
} from '@/reboot/workout/studio3d/animations/builders/lower/legacy';
import {
  evalCableBeltSquat,
  evalLandmineHang,
  evalSpanishSquat,
  evalSquat,
  evalWallSit,
} from '@/reboot/workout/studio3d/animations/builders/lower/squats';

import {
  evalBulgarian,
  evalCossack,
  evalForwardLunge,
  evalLateralLunge,
  evalPendulumLunge,
  evalReverseLunge,
  evalSplitSquat,
  evalWalkingLunge,
} from '@/reboot/workout/studio3d/animations/builders/lower/lunges';
import {
  evalDragonSquat,
  evalEccentricDecline,
  evalPistol,
  evalShrimp,
  evalStepDown,
  evalStepUp,
} from '@/reboot/workout/studio3d/animations/builders/lower/singleLeg';

import {
  evalDeadlift,
  evalGoodMorning,
  evalLandmineRdl,
  evalPullThrough,
  evalRdl,
  evalSeatedGoodMorning,
  evalSingleLegHinge,
  evalStaggeredHinge,
  evalSwing,
} from '@/reboot/workout/studio3d/animations/builders/lower/hinges';

import {
  evalBallCurl,
  evalBridgeMarch,
  evalGluteBridge,
  evalHamstringHold,
  evalHamstringSlide,
  evalHamstringWalkout,
  evalHipThrust,
  evalReversePlank,
} from '@/reboot/workout/studio3d/animations/builders/lower/bridges';

import {
  evalBandProneCurl,
  evalBandSeatedCurl,
  evalLegExtension,
  evalLegPress,
  evalLyingLegCurl,
  evalSeatedLegCurl,
  evalSledCalfPress,
} from '@/reboot/workout/studio3d/animations/builders/lower/machines';

import {
  evalBandWalk,
  evalKickback,
  evalSideLying,
  evalStandingAbduction,
  evalStandingAdduction,
} from '@/reboot/workout/studio3d/animations/builders/lower/hipIso';

import {
  evalCalfRaise,
  evalDonkeyCalfRaise,
  evalEccentricHeelDrop,
  evalSeatedCalfRaise,
  evalTibialisRaise,
} from '@/reboot/workout/studio3d/animations/builders/lower/calves';
import {
  evalNordicCurl,
  evalRazorCurl,
  evalReverseNordic,
} from '@/reboot/workout/studio3d/animations/builders/lower/nordics';

const EVALUATORS = {
  squat: evalSquat,
  landmine_sumo_squat: evalLandmineHang,
  landmine_sumo_deadlift: evalLandmineHang,
  cable_belt_squat: evalCableBeltSquat,
  wall_sit: evalWallSit,
  spanish_squat: evalSpanishSquat,
  split_squat: evalSplitSquat,
  bulgarian_squat: evalBulgarian,
  reverse_lunge: evalReverseLunge,
  curtsy_lunge: evalReverseLunge,
  forward_lunge: evalForwardLunge,
  walking_lunge: evalWalkingLunge,
  lateral_lunge: evalLateralLunge,
  side_to_side_lunge: evalLateralLunge,
  cossack: evalCossack,
  pendulum_lunge: evalPendulumLunge,
  pistol: evalPistol,
  dragon_squat: evalDragonSquat,
  shrimp_squat: evalShrimp,
  skater_squat: evalShrimp,
  step_up: evalStepUp,
  step_down: evalStepDown,
  eccentric_decline: evalEccentricDecline,
  deadlift: evalDeadlift,
  rdl: evalRdl,
  landmine_rdl: evalLandmineRdl,
  b_stance_hinge: evalStaggeredHinge,
  single_leg_hinge: evalSingleLegHinge,
  good_morning: evalGoodMorning,
  seated_good_morning: evalSeatedGoodMorning,
  pull_through: evalPullThrough,
  kettlebell_swing: evalSwing,
  bench_hip_thrust: evalHipThrust,
  floor_bridge: evalGluteBridge,
  bridge_march: evalBridgeMarch,
  ball_leg_curl: evalBallCurl,
  hamstring_walkout: evalHamstringWalkout,
  hamstring_slide: evalHamstringSlide,
  hamstring_hold: evalHamstringHold,
  reverse_plank: evalReversePlank,
  sled_leg_press: evalLegPress,
  sled_calf_press: evalSledCalfPress,
  machine_leg_extension: evalLegExtension,
  machine_seated_curl: evalSeatedLegCurl,
  machine_lying_curl: evalLyingLegCurl,
  band_seated_curl: evalBandSeatedCurl,
  band_prone_curl: evalBandProneCurl,
  standing_abduction: evalStandingAbduction,
  standing_adduction: evalStandingAdduction,
  standing_kickback: evalKickback,
  side_lying_abduction: evalSideLying,
  side_lying_adduction: evalSideLying,
  band_walk: evalBandWalk,
  calf_raise: evalCalfRaise,
  single_leg_calf_raise: evalCalfRaise,
  eccentric_heel_drop: evalEccentricHeelDrop,
  donkey_calf_raise: evalDonkeyCalfRaise,
  seated_calf_raise: evalSeatedCalfRaise,
  tibialis_raise: evalTibialisRaise,
  nordic_curl: evalNordicCurl,
  razor_curl: evalRazorCurl,
  reverse_nordic: evalReverseNordic,
};

export type LowerPosture = keyof typeof EVALUATORS;

/** Options shared by the lower-body postures; each posture reads the ones that apply to it. */
export type LowerSpec = {
  posture: LowerPosture;
  load?: LowerLoad;
  /** The side that works, or that holds a single weight. */
  side?: Side;
  /** Range of motion relative to a full rep. */
  rom?: number;
  /** Half the distance between the feet, in metres. */
  stanceHalf?: number;
  /** Trunk lean at the bottom, in radians, when it differs from what the load calls for. */
  torsoLean?: number;
  isHold?: boolean;
  /** Down, half up, down, up. */
  halfRep?: boolean;
  /** What the feet stand on: a wedge board, a low block under the heels, or a foam pad. */
  heels?: 'slant' | 'block' | 'pad';
  box?: boolean;
  /** Rack pins catch the bar at the bottom. */
  pins?: boolean;
  kneeBand?: boolean;
  /** A low block under the front foot, or a taller box for a step-up. */
  platform?: boolean;
  /** Steps out from a narrow stand instead of keeping the feet wide. */
  stepOut?: boolean;
  /** Rings in the hands take part of the bodyweight. */
  assisted?: boolean;
  /** A foam pad marks the depth for the trailing knee. */
  pad?: boolean;
  /** Which way the figure meets the box, or where the free heel taps down. */
  approach?: 'front' | 'side' | 'crossover';
  /** Half the distance between the hands on a bar. */
  grip?: number;
  /** What the load rests on between reps when it is not the floor. */
  from?: 'blocks' | 'pins';
  /** Stops a few centimetres off the floor on the way up. */
  pausedPull?: boolean;
  /** Near-straight knees. */
  stiff?: boolean;
  swing?: 'two_hand' | 'one_hand' | 'switch' | 'overhead' | 'banded' | 'dumbbell';
  heavy?: boolean;
  /** Rises onto the toes at the top of the hip snap. */
  heelPop?: boolean;
  /** The other foot rests on its heel a little ahead. */
  stagger?: boolean;
  /** Soles together, knees wide. */
  frog?: boolean;
  /** Feet above (+) or below (-) the middle of the leg press plate, in metres. */
  footUp?: number;
  /** Both legs lift, the left one lowers alone. */
  twoUpOneDown?: boolean;
  /** What the feet are on for a calf raise; a block by default. */
  on?: 'floor' | 'slant';
  bentKnee?: boolean;
  /** Nordic lower that ends in the hands and pushes back up. */
  handCatch?: boolean;
  walk?: 'lateral' | 'forward' | 'reverse';
  /** Bands from the bar ends to the floor. */
  barBands?: boolean;
};

export type LowerMotionSpec = LowerSpec | LegacySpec;

export function createLowerEvaluator(spec: LowerMotionSpec): ExerciseEvaluator {
  const evaluate = EVALUATORS[spec.posture as LowerPosture];
  if (!evaluate) return createLegacyEvaluator(spec as LegacySpec);
  return (ctx) => evaluate(spec as LowerSpec, ctx);
}
