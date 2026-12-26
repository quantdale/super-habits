import * as THREE from 'three';
import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import { evaluateStandingYoga } from '@/reboot/workout/studio3d/animations/builders2/yoga/standingYoga';
import { evaluateFloorYoga } from '@/reboot/workout/studio3d/animations/builders2/yoga/floorYoga';
import { evaluatePilatesMat } from '@/reboot/workout/studio3d/animations/builders2/yoga/pilatesMat';
import type {
  YogaPilatesKind,
  YogaPilatesProp,
  YogaPilatesSpec,
  YogaPilatesSubStyle,
} from '@/reboot/workout/studio3d/animations/builders2/yoga/types';

export type { YogaPilatesKind, YogaPilatesProp, YogaPilatesSpec, YogaPilatesSubStyle };

/**
 * Yoga Asanas (Standing, Balance, Floor, Backbend, Inversion, Seated) and Classical Pilates Mat.
 * Modularized across `builders2/yoga/{standingYoga,floorYoga,pilatesMat}.ts`.
 */
export function createYogaPilatesEvaluator(spec: YogaPilatesSpec): ExerciseEvaluator {
  const { rom = 1, isHold = false } = spec;

  return ({ depth, phaseIndex, cycle01, eq }) => {
    const t = ((cycle01 % 1) + 1) % 1;
    const rad = t * Math.PI * 2;
    const sin = Math.sin(rad);
    const cos = Math.cos(rad);
    const wave = 0.5 - 0.5 * cos;
    const pulse2 = 0.5 - 0.5 * Math.cos(rad * 2);
    const romClamped = THREE.MathUtils.clamp(rom, 0.35, 1.25);
    const d = isHold ? (0.86 + sin * 0.04) * romClamped : depth * romClamped;
    const br = sin * 0.015;
    const timing = { t, rad, sin, cos, wave, pulse2, d, br, romClamped, phaseIndex, cycle01 };

    const standing = evaluateStandingYoga(spec, timing, eq);
    if (standing) return standing;

    const floor = evaluateFloorYoga(spec, timing, eq);
    if (floor) return floor;

    return evaluatePilatesMat(spec, timing, eq);
  };
}
