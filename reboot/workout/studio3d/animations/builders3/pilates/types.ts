import type { HeldEquipKind } from '@/reboot/workout/studio3d/animations/builders/common';

export type PilatesSuspensionKind =
  // Pilates Props & Band-Simulated Reformer (9)
  | 'pilates_ring_chest_press'
  | 'pilates_ring_thigh_squeeze'
  | 'pilates_reformer_footwork'
  | 'pilates_reformer_straps_arms'
  | 'pilates_reformer_rowing'
  | 'pilates_reformer_long_box_pull'
  | 'pilates_spine_arc_swan'
  | 'pilates_roller_supine_march'
  | 'pilates_side_lying_clam_series'
  // Suspension Strap (TRX / Rings) Complete System (9)
  | 'trx_chest_press'
  | 'trx_clock_fly'
  | 'trx_ytw_row'
  | 'trx_power_pull'
  | 'trx_atomic_pike'
  | 'trx_sprinter_start'
  | 'trx_crossing_balance_lunge'
  | 'trx_hamstring_runner'
  | 'trx_side_plank_dip'
  // Floor Sliders & Swiss Ball Systems (8)
  | 'slider_body_saw'
  | 'slider_reverse_lunge'
  | 'slider_lateral_lunge'
  | 'slider_mountain_climber'
  | 'ball_stir_the_pot'
  | 'ball_hamstring_curl'
  | 'ball_jackknife_pike'
  | 'ball_wall_squat';

/** Explicit prop cue so every Pilates, slider, roller, band, pad, and TRX exercise renders its authentic equipment. */
export type PilatesSuspensionProp =
  | 'auto'
  | 'none'
  | 'pilates_ring'
  | 'mini_overball'
  | 'foam_roller_long'
  | 'foam_roller_trans'
  | 'band_thighs'
  | 'yoga_strap'
  | 'floor_sliders'
  | 'foot_straps'
  | 'balance_pad'
  | 'yoga_block'
  | 'wall';

/** Optional movement sub-style for distinct variants within a Pilates/slider/TRX kind. */
export type PilatesSuspensionSubStyle =
  | 'default'
  | 'hand_glide_saw'
  | 'kneeling_fallout'
  | 'single_leg_saw'
  | 'knee_side_bridge'
  | 'single_leg_curl'
  | 'wall_ball_alphabet'
  | 'strap_janu'
  | 'strap_heron'
  | 'b_stance'
  | 'half_roll_back'
  | 'tabletop_squeeze'
  | 'rowing_from_chest'
  | 'reclined_thunderbolt'
  | 'high_incline'
  | 'wide_stance'
  | 'lengthened_partial'
  | 'clock_wave'
  | 'fly_low_to_high'
  | 'fly_high_to_low'
  | 'fly_to_press_combo'
  | 'stir_figure_eight'
  | 'stir_ccw'
  | 'stir_alphabet'
  | 'stir_saw'
  | 'calf_rest_pelvic_tilt'
  | 'bridge_arms_crossed'
  | 'knee_telescope'
  | 'ceiling_scapula_peel';

export type PilatesSuspensionSpec = {
  kind: PilatesSuspensionKind;
  equip?: HeldEquipKind;
  rom?: number;
  isHold?: boolean;
  variant?: number;
  prop?: PilatesSuspensionProp;
  subStyle?: PilatesSuspensionSubStyle;
};
