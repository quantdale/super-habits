import * as THREE from 'three';
import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import { evaluateBalletBarre } from '@/reboot/workout/studio3d/animations/builders3/barre/balletBarre';
import { evaluateTaiChiQigong } from '@/reboot/workout/studio3d/animations/builders3/barre/taiChiQigong';
import type {
  BarreDanceTaiChiKind,
  BarreDanceTaiChiSpec,
  BarreDanceTaiChiSubStyle,
} from '@/reboot/workout/studio3d/animations/builders3/barre/types';

export type { BarreDanceTaiChiKind, BarreDanceTaiChiSpec, BarreDanceTaiChiSubStyle };

/**
 * Ballet/Barre Conditioning, Dance Conditioning, Tai Chi (Taijiquan) & Qigong Flows.
 * Modularized across `builders3/barre/{balletBarre,taiChiQigong}.ts`.
 */
export function createBarreDanceTaiChiEvaluator(spec: BarreDanceTaiChiSpec): ExerciseEvaluator {
  const { rom = 1, isHold = false } = spec;

  return ({ depth, phaseIndex, cycle01, eq }) => {
    const t = ((cycle01 % 1) + 1) % 1;
    const rad = t * Math.PI * 2;
    const sin = Math.sin(rad);
    const cos = Math.cos(rad);
    const sin2 = Math.sin(rad * 2);
    const cos2 = Math.cos(rad * 2);
    const wave = 0.5 - 0.5 * cos;
    const pulse2 = 0.5 - 0.5 * cos2;
    const romClamped = THREE.MathUtils.clamp(rom, 0.35, 1.25);
    const d = isHold ? (0.82 + sin * 0.05) * romClamped : depth * romClamped;
    const br = sin * 0.016;
    const timing = {
      t,
      rad,
      sin,
      cos,
      sin2,
      cos2,
      wave,
      pulse2,
      romClamped,
      d,
      br,
      phaseIndex,
      cycle01,
    };

    const barre = evaluateBalletBarre(spec, timing, eq);
    if (barre) return barre;

    return evaluateTaiChiQigong(spec, timing, eq);
  };
}
