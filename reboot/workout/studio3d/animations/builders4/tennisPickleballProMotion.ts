import { ATHLETIC } from '@/reboot/workout/studio3d/animations/racket/athletic';
import { PICKLEBALL } from '@/reboot/workout/studio3d/animations/racket/pickleball';
import { ROTATIONAL } from '@/reboot/workout/studio3d/animations/racket/rotational';
import {
  playScript,
  scriptSeconds,
  type Script,
} from '@/reboot/workout/studio3d/animations/racket/scriptKit';
import { TENNIS } from '@/reboot/workout/studio3d/animations/racket/tennis';
import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';

/** Tennis, pickleball, court movement and rotational power, played from the scripts in `racket/`. */
const DRILLS = { ...TENNIS, ...PICKLEBALL, ...ATHLETIC, ...ROTATIONAL };

export type TennisPickleballProSpec = {
  drill: keyof typeof DRILLS;
  /** Left-handed, or the left-side version. */
  left?: boolean;
};

function scriptFor(spec: TennisPickleballProSpec): Script {
  const make: () => Script = DRILLS[spec.drill] ?? DRILLS.splitForehand; // TEMP-WIP
  const script = make();
  return spec.left ? { ...script, mirror: true } : script;
}

export const createTennisPickleballProEvaluator = (
  spec: TennisPickleballProSpec,
): ExerciseEvaluator => playScript(() => scriptFor(spec));

export const tennisPickleballSeconds = (spec: TennisPickleballProSpec): number =>
  scriptSeconds(scriptFor(spec));

export const isRacketHold = (spec: TennisPickleballProSpec): boolean => !!scriptFor(spec).hold;
