import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { Side } from '@/reboot/workout/studio3d/rigTypes';
import type { Support } from '@/reboot/workout/studio3d/animations/builders/lower/extraLoads';
import type { LegDrive } from '@/reboot/workout/studio3d/animations/builders/lower/hipDirections';
import type { LowerLoad } from '@/reboot/workout/studio3d/animations/builders/lower/loads';
import {
  evalCableBeltSquat,
  evalLandmineHang,
  evalSpanishSquat,
  evalSquat,
  evalWallSit,
} from '@/reboot/workout/studio3d/animations/builders/lower/squats';
import {
  evalHackSquat,
  evalPendulumSquat,
  evalSkiTuck,
  evalStrapJump,
  evalWallSlide,
  evalYokePick,
  evalZercherFloor,
} from '@/reboot/workout/studio3d/animations/builders/lower/squatDrills';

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

import {
  evalCandlestick,
  evalDuckWalk,
  evalFigureFour,
  evalHipHike,
  evalLandmineForwardLunge,
  evalSplitHeelRaise,
  evalStepPattern,
  evalThreeWayLunge,
  evalToeTap,
} from '@/reboot/workout/studio3d/animations/builders/lower/legDrills';

import {
  evalDeadStopSwing,
  evalHingeScoop,
  evalJefferson,
  evalTrapBarHighPull,
} from '@/reboot/workout/studio3d/animations/builders/lower/hingeDrills';

import {
  evalChairCalfRaise,
  evalToeRaise,
} from '@/reboot/workout/studio3d/animations/builders/lower/calfDrills';
import {
  evalGluteHam,
  evalSliderCurl,
  evalSupineLeg,
} from '@/reboot/workout/studio3d/animations/builders/lower/floorLegs';
import {
  evalCuffedLeg,
  evalLateralTap,
} from '@/reboot/workout/studio3d/animations/builders/lower/hipDirections';

const EVALUATORS = {
  chair_calf_raise: evalChairCalfRaise,
  toe_raise: evalToeRaise,
  glute_ham_raise: evalGluteHam,
  slider_curl: evalSliderCurl,
  supine_leg: evalSupineLeg,
  cuffed_leg: evalCuffedLeg,
  lateral_tap: evalLateralTap,
  dead_stop_swing: evalDeadStopSwing,
  hinge_scoop_toss: evalHingeScoop,
  jefferson_deadlift: evalJefferson,
  trap_bar_high_pull: evalTrapBarHighPull,
  candlestick_pistol: evalCandlestick,
  duck_walk: evalDuckWalk,
  figure_four_squat: evalFigureFour,
  hip_hike: evalHipHike,
  landmine_forward_lunge: evalLandmineForwardLunge,
  split_heel_raise: evalSplitHeelRaise,
  step_pattern: evalStepPattern,
  three_way_lunge: evalThreeWayLunge,
  toe_tap: evalToeTap,
  squat: evalSquat,
  hack_squat: evalHackSquat,
  pendulum_squat: evalPendulumSquat,
  yoke_pick: evalYokePick,
  strap_jump: evalStrapJump,
  wall_slide: evalWallSlide,
  zercher_from_floor: evalZercherFloor,
  ski_tuck: evalSkiTuck,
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
  /** Which of the four phase labels names the hold; the second unless set. */
  holdPhase?: 0 | 1 | 2 | 3;
  /** Down, half up, down, up. */
  halfRep?: boolean;
  /** What the feet stand on: a wedge board, a low block under the heels, or a foam pad. */
  heels?: 'slant' | 'block' | 'pad';
  /** Sits to a box; a chair, or a tall box for a shallow squat. */
  box?: boolean | 'chair' | 'high';
  /** Rack pins catch the bar at the bottom, or block it from above. */
  pins?: boolean | 'above';
  kneeBand?: boolean | 'below';
  /** A low block under the front foot, or a taller, half-height or knee-height box for a step-up. */
  platform?: boolean | 'low' | 'mid';
  /** The free knee drives up to hip height on top of the box. */
  kneeDrive?: boolean;
  /** A backpack worn while the hands hold something else. */
  pack?: boolean;
  /** Routine on a step platform, or which drill the leg does on the floor. */
  pattern?: 'basic' | 'repeater' | 'poise' | 'pump' | 'heel_slide' | 'heel_dig' | 'leg_raise';
  /** Which way a cuffed leg moves against its cable or band. */
  drive?: LegDrive;
  /** Feet turned in or out, pulled up toward the shin, or pointed. */
  toes?: 'in' | 'out' | 'up' | 'pointed';
  /** A small ball pinched between the ankles. */
  squeeze?: boolean;
  /** Bodyweight version of a drill that normally has a band or a dumbbell. */
  unbanded?: boolean;
  /** Which band the figure works against, when it is not the usual one for the posture. */
  band?: 'overhead' | 'underfoot' | 'knee_in' | 'forefoot' | 'knees';
  /** Both feet come down for the way back up. */
  bothUp?: boolean;
  /** Both hands hold the back foot. */
  twoHands?: boolean;
  /** The moving foot glides on a floor slider. */
  slider?: boolean;
  /** One hand steadies on an upright dowel. */
  staff?: boolean;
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
  from?: 'blocks' | 'low_blocks' | 'high_blocks' | 'pins';
  /** Stops a few centimetres off the floor on the way up. */
  pausedPull?: boolean | 'knee';
  /** Near-straight knees. */
  stiff?: boolean;
  swing?: 'two_hand' | 'one_hand' | 'switch' | 'overhead' | 'banded' | 'dumbbell' | 'double';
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
  on?: 'floor' | 'slant' | 'wall';
  bentKnee?: boolean;
  /** Nordic lower that ends in the hands and pushes back up. */
  handCatch?: boolean;
  walk?: 'lateral' | 'forward' | 'reverse';
  /** Bands from the bar ends to the floor. */
  barBands?: boolean;
  /** Chains hang from the bar ends and pile up on the floor. */
  chains?: boolean;
  /** Bands from the top of the rack hold up part of the bar. */
  reverseBands?: boolean;
  /** Something fixed in front that the hands rest on. */
  support?: Support;
  /** Hinge first, then squat; `back` returns through the hinge, `up` stands straight up. */
  kang?: 'back' | 'up';
  /** The rep begins at the bottom. */
  fromBottom?: boolean;
  /** Continuous reps that stay in the lower half. */
  pulse?: boolean;
  /** Drops fast into the bottom and stops there. */
  dropIn?: boolean;
  /** Wall sit with one heel lifting at a time. */
  heelMarch?: boolean;
};

export type LowerMotionSpec = LowerSpec;

export function createLowerEvaluator(spec: LowerMotionSpec): ExerciseEvaluator {
  const evaluate = EVALUATORS[spec.posture];
  return (ctx) => evaluate(spec, ctx);
}
