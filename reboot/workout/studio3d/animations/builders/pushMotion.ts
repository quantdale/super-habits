import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import {
  createHorizontalPushEvaluator,
  type HorizontalPushSpec,
} from '@/reboot/workout/studio3d/animations/builders/push/horizontal';
import {
  createFrontLoadPushEvaluator,
  type FrontLoadPushSpec,
} from '@/reboot/workout/studio3d/animations/builders/push/frontLoad';
import {
  createGroundDrillEvaluator,
  type GroundDrillSpec,
} from '@/reboot/workout/studio3d/animations/builders/push/groundDrills';
import {
  createMachinePushEvaluator,
  type MachinePushSpec,
} from '@/reboot/workout/studio3d/animations/builders/push/machines';
import {
  createLandminePushEvaluator,
  type LandminePushSpec,
} from '@/reboot/workout/studio3d/animations/builders/push/landmine';
import {
  createOverheadPushEvaluator,
  type OverheadPushSpec,
} from '@/reboot/workout/studio3d/animations/builders/push/overhead';
import {
  createDipEvaluator,
  type DipSpec,
} from '@/reboot/workout/studio3d/animations/builders/push/dips';
import {
  createArmBalanceEvaluator,
  createHandstandEvaluator,
  createPikeEvaluator,
  createSwoopEvaluator,
  type ArmBalanceSpec,
  type HandstandSpec,
  type PikeSpec,
  type SwoopSpec,
} from '@/reboot/workout/studio3d/animations/builders/push/inverted';
import {
  createPlancheLeanEvaluator,
  createPlyoPushUpEvaluator,
  createPushUpEvaluator,
  type PlancheLeanSpec,
  type PlyoPushUpSpec,
  type PushUpSpec,
} from '@/reboot/workout/studio3d/animations/builders/push/pushups';
import {
  createSupinePushEvaluator,
  type SupinePushSpec,
} from '@/reboot/workout/studio3d/animations/builders/push/supine';

export type PushMotionSpec =
  | SupinePushSpec
  | OverheadPushSpec
  | LandminePushSpec
  | HorizontalPushSpec
  | FrontLoadPushSpec
  | GroundDrillSpec
  | MachinePushSpec
  | PushUpSpec
  | PlyoPushUpSpec
  | PlancheLeanSpec
  | PikeSpec
  | SwoopSpec
  | HandstandSpec
  | ArmBalanceSpec
  | DipSpec;

/** Presses, dips and push-ups. Each group of movements has its own file in `push/`. */
export function createPushEvaluator(spec: PushMotionSpec): ExerciseEvaluator {
  switch (spec.kind) {
    case 'supine':
      return createSupinePushEvaluator(spec);
    case 'overhead':
      return createOverheadPushEvaluator(spec);
    case 'landmine':
      return createLandminePushEvaluator(spec);
    case 'front_load':
      return createFrontLoadPushEvaluator(spec);
    case 'ground_drill':
      return createGroundDrillEvaluator(spec);
    case 'horizontal':
      return createHorizontalPushEvaluator(spec);
    case 'machine':
      return createMachinePushEvaluator(spec);
    case 'pushup':
      return createPushUpEvaluator(spec);
    case 'plyo_pushup':
      return createPlyoPushUpEvaluator(spec);
    case 'planche_lean':
      return createPlancheLeanEvaluator(spec);
    case 'pike':
      return createPikeEvaluator(spec);
    case 'swoop':
      return createSwoopEvaluator(spec);
    case 'handstand':
      return createHandstandEvaluator(spec);
    case 'arm_balance':
      return createArmBalanceEvaluator(spec);
    case 'dip':
      return createDipEvaluator(spec);
  }
}
