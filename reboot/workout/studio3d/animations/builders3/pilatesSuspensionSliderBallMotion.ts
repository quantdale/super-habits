import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import { evaluateReformerProps } from '@/reboot/workout/studio3d/animations/builders3/pilates/reformerProps';
import { evaluateSuspensionTrx } from '@/reboot/workout/studio3d/animations/builders3/pilates/suspensionTrx';
import { evaluateSlidersAndBall } from '@/reboot/workout/studio3d/animations/builders3/pilates/slidersAndBall';
import type {
  PilatesSuspensionKind,
  PilatesSuspensionProp,
  PilatesSuspensionSpec,
  PilatesSuspensionSubStyle,
} from '@/reboot/workout/studio3d/animations/builders3/pilates/types';

export type {
  PilatesSuspensionKind,
  PilatesSuspensionProp,
  PilatesSuspensionSpec,
  PilatesSuspensionSubStyle,
};

/**
 * Pilates Props, Band-Simulated Reformer, TRX/Suspension Straps, Floor Sliders & Swiss Ball Systems.
 * Modularized across `builders3/pilates/{reformerProps,suspensionTrx,slidersAndBall}.ts`.
 */
export function createPilatesSuspensionEvaluator(spec: PilatesSuspensionSpec): ExerciseEvaluator {
  const { rom = 1, isHold = false } = spec;

  return ({ depth, phaseIndex, cycle01, eq }) => {
    const t = ((cycle01 % 1) + 1) % 1;
    const rad = t * Math.PI * 2;
    const sin = Math.sin(rad);
    const cos = Math.cos(rad);
    const wave = 0.5 - 0.5 * cos;
    const pulse2 = 0.5 - 0.5 * Math.cos(rad * 2);
    const d = (isHold ? 0.82 + sin * 0.04 : depth) * rom;
    const drive = (isHold ? 0.82 + sin * 0.04 : 1 - depth) * rom;
    const br = sin * 0.012;
    const timing = { t, rad, sin, cos, wave, pulse2, d, drive, br, rom, phaseIndex, cycle01 };

    const reformer = evaluateReformerProps(spec, timing, eq);
    if (reformer) return reformer;

    const trx = evaluateSuspensionTrx(spec, timing, eq);
    if (trx) return trx;

    return evaluateSlidersAndBall(spec, timing, eq);
  };
}
