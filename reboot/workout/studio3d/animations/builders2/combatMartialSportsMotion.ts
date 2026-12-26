import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import { FIELD_SPORTS } from '@/reboot/workout/studio3d/animations/racket/fieldSports';
import { GRAPPLING } from '@/reboot/workout/studio3d/animations/racket/grappling';
import {
  backBand,
  dumbbells,
  rackKettlebell,
} from '@/reboot/workout/studio3d/animations/racket/props';
import {
  playScript,
  scriptSeconds,
  type Prop,
  type Script,
} from '@/reboot/workout/studio3d/animations/racket/scriptKit';
import {
  fight,
  type Beat,
  type FightStart,
} from '@/reboot/workout/studio3d/animations/racket/strikes';

const FIGHT_GEAR = {
  dumbbells: dumbbells(),
  band: backBand,
  kettlebell: rackKettlebell,
} satisfies Record<string, Prop>;

const SCENES = { ...GRAPPLING, ...FIELD_SPORTS };

export type CombatSportsSpec =
  | {
      /** Strikes and steps in order, each with the phase label it belongs to. */
      beats: readonly Beat[];
      start?: FightStart;
      southpaw?: boolean;
      gear?: keyof typeof FIGHT_GEAR;
    }
  | { scene: keyof typeof SCENES; left?: boolean };

function scriptFor(spec: CombatSportsSpec): Script {
  if ('scene' in spec) {
    const script: Script = SCENES[spec.scene]();
    return spec.left ? { ...script, mirror: true } : script;
  }
  return fight(spec.beats, {
    start: spec.start,
    mirror: spec.southpaw,
    props: spec.gear && [FIGHT_GEAR[spec.gear]],
  });
}

export function createCombatSportsEvaluator(spec: CombatSportsSpec): ExerciseEvaluator {
  return playScript(() => scriptFor(spec));
}

export function combatSportsSeconds(spec: CombatSportsSpec): number {
  return scriptSeconds(scriptFor(spec));
}
