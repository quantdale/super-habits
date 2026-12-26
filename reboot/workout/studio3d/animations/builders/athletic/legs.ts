import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { Side } from '@/reboot/workout/studio3d/rigTypes';
import {
  Steps,
  runDrill,
  type Drill,
  type StepOptions,
} from '@/reboot/workout/studio3d/animations/builders/athletic/footwork';

/** A foot in the air, measured from under the hips. */
export type Place = readonly [out: number, up: number, ahead: number];
/**
 * Footwork on a clock in seconds: `foot` puts a foot down at a time, `hang` passes it through a
 * place in the air. A place in the air may lie past the end of the loop, a step on the ground may not.
 */
export class Legs {
  readonly steps = new Steps({ dt: 0 });
  foot(t: number, side: Side, x: number, z: number, o: StepOptions = {}): this {
    this.steps.at = t;
    this.steps.step(side, x, z, { swing: 0.3, lift: 0.08, rise: 0, ...o });
    return this;
  }
  hang(t: number, side: Side, [out, up, ahead]: Place, swing: number, o: StepOptions = {}): this {
    this.steps.at = t;
    this.steps.hang(side, [side === 'L' ? out : -out, up, ahead], { ...o, swing });
    return this;
  }
  run(total: number, drill: Omit<Drill, 'steps' | 'beats'>): ExerciseEvaluator {
    this.steps.at = total;
    for (const side of ['L', 'R'] as const) {
      for (const mark of this.steps[side]) if (mark.air && mark.t > total) mark.t -= total;
    }
    return runDrill({ height: 0.87, smooth: 0.4, drive: 0.1, ...drill, steps: this.steps });
  }
}
