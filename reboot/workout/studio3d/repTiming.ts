import type { ExerciseDemoEntry, MovementAnimId } from '@/reboot/workout/exerciseTypes';
import {
  getTempoArchetype,
  type TempoArchetype,
} from '@/reboot/workout/studio3d/biomechanicsSolver';
import { EXPANDED_ANIM_TIMING } from '@/reboot/workout/studio3d/animations/expanded';
import { EXPANDED_ANIM_TIMING_2 } from '@/reboot/workout/studio3d/animations/expanded2';
import { EXPANDED_ANIM_TIMING_3 } from '@/reboot/workout/studio3d/animations/expanded3';
import { ATHLETIC_RACKET_ANIM_TIMING } from '@/reboot/workout/studio3d/animations/athleticRacket';

type TimedExercise = Pick<ExerciseDemoEntry, 'animId' | 'tempo'>;

/**
 * Seconds per loop for movements a "3-1-1-0" style label cannot describe: cardio strides, jumps,
 * flows, and moves that alternate sides within one loop. Everything else follows its label.
 */
const LOOP_SECONDS: Partial<Record<MovementAnimId, number>> = {
  // Cardio and carries
  cardio_run: 0.8,
  incline_treadmill_walk: 1.1,
  backward_treadmill_walk: 1.3,
  heel_to_toe_walk: 2.2,
  sumo_squat_pulse: 1.2,
  cardio_bike: 1.1,
  assault_air_bike: 1.2,
  cardio_row: 2.7,
  ski_erg: 2,
  jump_rope: 0.6,
  high_knees: 0.9,
  jumping_jack: 1.4,
  mountain_climber: 1.3,
  battle_rope_waves: 1.1,
  sled_push: 1.3,
  skater_hop: 2,
  farmer_carry: 1.5,
  suitcase_carry: 1.5,
  bicycle_crunch: 2.4,
  flutter_kicks: 1.2,
  l_sit_flutter_kicks: 1.4,
  dumbbell_wrist_twist: 3.6,
  forward_to_reverse_lunge: 5,
  banded_hip_thrust_march: 3.6,
  goblet_side_squat: 4.8,
  banded_ankle_inversion_eversion: 3.6,
  // Explosive lifts and jumps, slightly slower than real time so the steps are readable
  kettlebell_swing: 1.9,
  kettlebell_snatch: 3,
  kettlebell_clean_and_press: 4.2,
  power_clean: 3,
  barbell_thruster: 3.2,
  push_press: 3.2,
  bar_muscle_up: 3.4,
  medicine_ball_slam: 2.2,
  burpee: 4.2,
  box_jump: 2.8,
  broad_jump: 2.8,
  jump_squat: 2.2,
  split_jump_lunge: 2.4,
  plyo_clap_push_up: 2.6,
  a_skip: 1.2,
  pogo_jumps: 0.85,
  single_leg_pogo_hops: 0.85,
  double_leg_lateral_hops: 1.1,
  alternating_step_up_jumps: 1.8,
  kneeling_squat_jump: 4.4,
  surrender_squat_jump: 5,
  half_kneeling_lunge_jump: 2.8,
  rapid_split_stance_switches: 1.2,
  rotational_med_ball_slam: 3.6,
  plate_toe_taps: 0.9,
  agility_in_in_out_out: 1.4,
  agility_icky_shuffle: 1.8,
  agility_jump_squat: 2.4,
  dumbbell_thruster: 3.2,
  plate_halo_rotational_lunge: 4.2,
  // Alternating sides or multiple stages in one loop
  turkish_get_up: 9,
  cross_body_hammer_curl: 6,
  zottman_curl: 6,
  commando_pull_up: 7,
  archer_pull_up: 8,
  archer_push_up: 7,
  gorilla_row: 4.5,
  renegade_row: 6.5,
  dead_bug: 7,
  bird_dog: 7,
  russian_twist: 3.2,
  plank_shoulder_tap: 4,
  hanging_windshield_wiper: 7,
  landmine_rotation: 4.5,
  dumbbell_front_raise: 6.5,
  cuban_press: 6,
  dumbbell_t_raise: 6.5,
  dumbbell_snatch_press: 6,
  alternating_kb_overhead_press: 5.6,
  kettlebell_halo: 5,
  stir_the_pot: 4,
  // Breathing holds and slow stretches
  towel_hang: 5,
  standing_hip_cars: 6,
  quadruped_hip_circles: 5.2,
  seated_hip_flexor_lifts: 4.2,
  seated_pancake_side_bend: 6.5,
  prone_hip_windshield_wipers: 5,
  duck_walk: 2.2,
  standing_leg_swings: 2.4,
  wide_forward_fold_sway: 5,
  seated_cat_cow: 5.5,
  ankle_circles_rocks: 4,
  plantar_foot_rolling: 3.4,
  half_kneeling_tibial_rotation: 3.8,
  prone_shoulder_swimmers: 6,
  cable_face_pull_to_y_raise: 5.5,
};

const DEFAULT_LOOP_SECONDS: Record<TempoArchetype, number> = {
  strength_controlled: 5,
  hypertrophy_stretch: 5,
  explosive_ballistic: 3,
  plyo_rhythmic: 1.4,
  mobility_flow: 6,
  isometric_breathe: 4.5,
};

/** Where the rep curve turns: end of lowering, end of the pause, end of the lift. */
const PHASE_ENDS: Partial<Record<TempoArchetype, readonly [number, number, number]>> = {
  strength_controlled: [0.4, 0.5, 0.84],
  mobility_flow: [0.42, 0.54, 0.9],
};

/** A "0" in a tempo label still needs a visible turnaround. */
const MIN_PHASE_SECONDS = 0.3;

/** Reads "3-1-1-0" (or "1-1-X-0") as seconds for lower, pause, lift, top. */
export function parseTempo(tempo: string): [number, number, number, number] | null {
  const parts = tempo.split('-');
  if (parts.length !== 4 || !parts.every((p) => /^(\d+|X)$/.test(p))) return null;
  const seconds = parts.map((p) => Math.max(MIN_PHASE_SECONDS, p === 'X' ? 0.7 : Number(p)));
  return [seconds[0], seconds[1], seconds[2], seconds[3]];
}

function getLoopOverride(animId: MovementAnimId): number | undefined {
  return (
    LOOP_SECONDS[animId] ??
    EXPANDED_ANIM_TIMING[animId]?.loopSec ??
    EXPANDED_ANIM_TIMING_2[animId]?.loopSec ??
    EXPANDED_ANIM_TIMING_3[animId]?.loopSec ??
    ATHLETIC_RACKET_ANIM_TIMING[animId]?.loopSec
  );
}

/** Label seconds, when this movement is a plain rep that can follow its label. */
function labelPhases({ animId, tempo }: TimedExercise) {
  if (getLoopOverride(animId) !== undefined) return null;
  const ends = PHASE_ENDS[getTempoArchetype(animId)];
  const seconds = parseTempo(tempo);
  return ends && seconds ? { ends, seconds } : null;
}

export function getLoopSeconds(exercise: TimedExercise): number {
  const phases = labelPhases(exercise);
  if (phases) return phases.seconds.reduce((sum, s) => sum + s, 0);
  return (
    getLoopOverride(exercise.animId) ?? DEFAULT_LOOP_SECONDS[getTempoArchetype(exercise.animId)]
  );
}

/**
 * Converts playback time into the 0..1 position the animations are written against, stretching
 * each phase so it lasts as long as the exercise's tempo label says.
 */
export function getCycle01(exercise: TimedExercise, elapsedSec: number): number {
  const loop = getLoopSeconds(exercise);
  const t = ((elapsedSec % loop) + loop) % loop;
  const phases = labelPhases(exercise);
  if (!phases) return t / loop;

  const bounds = [0, ...phases.ends, 1];
  let start = 0;
  for (let i = 0; i < 4; i++) {
    const length = phases.seconds[i];
    if (t < start + length || i === 3) {
      return Math.min(
        bounds[i] + ((t - start) / length) * (bounds[i + 1] - bounds[i]),
        1 - Number.EPSILON,
      );
    }
    start += length;
  }
  return 0;
}
