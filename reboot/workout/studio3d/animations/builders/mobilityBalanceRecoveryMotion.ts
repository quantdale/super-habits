import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import { JOINTS } from '@/reboot/workout/studio3d/animations/builders/mobility/joints';
import { DYNAMIC } from '@/reboot/workout/studio3d/animations/builders/mobility/dynamic';
import { KNEELS } from '@/reboot/workout/studio3d/animations/builders/mobility/kneels';
import { SUPINES } from '@/reboot/workout/studio3d/animations/builders/mobility/supines';
import { JOINT_SHAPES } from '@/reboot/workout/studio3d/animations/builders/mobility/jointShapes';
import { OPENERS } from '@/reboot/workout/studio3d/animations/builders/mobility/openers';
import { LOW_SHAPES } from '@/reboot/workout/studio3d/animations/builders/mobility/lowShapes';
import { FINISHERS } from '@/reboot/workout/studio3d/animations/builders/mobility/finishers';
import { HIP_SHAPES } from '@/reboot/workout/studio3d/animations/builders/mobility/hipShapes';
import { TISSUES } from '@/reboot/workout/studio3d/animations/builders/mobility/tissue';
import { STANDINGS } from '@/reboot/workout/studio3d/animations/builders/mobility/standing';
import { BREATH_SEATS } from '@/reboot/workout/studio3d/animations/builders/mobility/breathSeats';
import { SEATS } from '@/reboot/workout/studio3d/animations/builders/mobility/seats';
import { SIT } from '@/reboot/workout/studio3d/animations/builders/mobility/sit';
import { SUPINE } from '@/reboot/workout/studio3d/animations/builders/mobility/supine';
import { UPRIGHT } from '@/reboot/workout/studio3d/animations/builders/mobility/upright';
import { WALK } from '@/reboot/workout/studio3d/animations/builders/mobility/walk';
import { KNEEL } from '@/reboot/workout/studio3d/animations/builders/mobility/kneel';
import { RELEASE } from '@/reboot/workout/studio3d/animations/builders/mobility/release';
import { BALANCE } from '@/reboot/workout/studio3d/animations/builders/mobility/balance';
import type {
  MobilityOptions,
  Motion,
} from '@/reboot/workout/studio3d/animations/builders/mobility/kit';

const MOTIONS = {
  ...BALANCE,
  ...JOINTS,
  ...RELEASE,
  ...DYNAMIC,
  ...WALK,
  ...KNEEL,
  ...SUPINE,
  ...SIT,
  ...SEATS,
  ...HIP_SHAPES,
  ...LOW_SHAPES,
  ...FINISHERS,
  ...OPENERS,
  ...JOINT_SHAPES,
  ...TISSUES,
  ...STANDINGS,
  ...KNEELS,
  ...SUPINES,
  ...BREATH_SEATS,
  ...UPRIGHT,
} satisfies Record<string, Motion>;

export type MobilityBalanceKind = keyof typeof MOTIONS;

export type MobilityBalanceSpec = MobilityOptions & {
  kind: MobilityBalanceKind;
  /** The pose is held; only the breath moves. */
  isHold?: boolean;
};

export function createMobilityBalanceEvaluator(spec: MobilityBalanceSpec): ExerciseEvaluator {
  const motion: Motion = MOTIONS[spec.kind];
  return (ctx) => motion(ctx, spec);
}
