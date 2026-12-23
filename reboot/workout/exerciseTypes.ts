export type MuscleZoneId =
  | 'chest'
  | 'back'
  | 'traps'
  | 'lower_back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'core'
  | 'obliques'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'adductors'
  | 'calves';

export type BodyPartCategory =
  'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'core' | 'cardio' | 'mobility';

export type EquipmentCategory =
  | 'barbell'
  | 'dumbbells'
  | 'bodyweight'
  | 'cable'
  | 'machine'
  | 'kettlebell'
  | 'pull-up bar'
  | 'dip bars'
  | 'cardio'
  | 'ez-bar'
  | 'trap bar'
  | 'landmine'
  | 'bands'
  | 'rings'
  | 'plyo box'
  | 'medicine ball'
  | 'stability ball'
  | 'ab wheel'
  | 'battle ropes'
  | 'sled'
  | 'foam roller';

export type TrainingStyle =
  'Strength' | 'Hypertrophy' | 'Calisthenics' | 'Power' | 'Conditioning' | 'Mobility';

export type MovementPattern =
  | 'Horizontal Push'
  | 'Vertical Push'
  | 'Horizontal Pull'
  | 'Vertical Pull'
  | 'Squat'
  | 'Hip Hinge'
  | 'Single-Leg'
  | 'Carry'
  | 'Core Stability'
  | 'Core Flexion'
  | 'Rotation'
  | 'Isolation'
  | 'Plyometric'
  | 'Cardio'
  | 'Mobility';

export type ExerciseDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export type MovementAnimId =
  // =========================================================================
  // CHEST (28)
  // =========================================================================
  | 'flat_barbell_bench'
  | 'flat_dumbbell_bench'
  | 'incline_dumbbell_press'
  | 'incline_barbell_press'
  | 'dumbbell_chest_fly'
  | 'push_up'
  | 'incline_push_up'
  | 'decline_barbell_bench_press'
  | 'decline_dumbbell_press'
  | 'incline_dumbbell_fly'
  | 'decline_dumbbell_fly'
  | 'barbell_floor_press'
  | 'dumbbell_floor_press'
  | 'spoto_press'
  | 'machine_chest_press'
  | 'pec_deck_fly'
  | 'smith_machine_bench_press'
  | 'cable_crossover'
  | 'mid_cable_chest_fly'
  | 'low_to_high_cable_fly'
  | 'single_arm_cable_chest_press'
  | 'dumbbell_pullover'
  | 'svend_press'
  | 'chest_dips'
  | 'decline_push_up'
  | 'archer_push_up'
  | 'ring_push_up'
  | 'plyo_clap_push_up'
  // =========================================================================
  // BACK (34)
  // =========================================================================
  | 'barbell_row'
  | 'single_arm_db_row'
  | 'lat_pulldown'
  | 'cable_row'
  | 'pull_up'
  | 'chin_up'
  | 'neutral_grip_pull_up'
  | 'wide_grip_pull_up'
  | 'commando_pull_up'
  | 'archer_pull_up'
  | 'scapular_pull_up'
  | 'dead_hang'
  | 'bar_muscle_up'
  | 'inverted_row'
  | 'ring_row'
  | 'pendlay_row'
  | 'yates_row'
  | 't_bar_row'
  | 'meadows_row'
  | 'seal_row'
  | 'chest_supported_db_row'
  | 'chest_supported_machine_row'
  | 'gorilla_row'
  | 'renegade_row'
  | 'close_grip_lat_pulldown'
  | 'single_arm_lat_pulldown'
  | 'straight_arm_pulldown'
  | 'wide_grip_cable_row'
  | 'single_arm_standing_cable_row'
  | 'rack_pull'
  | 'barbell_shrug'
  | 'dumbbell_shrug'
  | 'back_extension'
  | 'superman_hold'
  // =========================================================================
  // SHOULDERS (28)
  // =========================================================================
  | 'overhead_barbell_press'
  | 'dumbbell_shoulder_press'
  | 'lateral_raise'
  | 'face_pull'
  | 'seated_barbell_overhead_press'
  | 'seated_dumbbell_shoulder_press'
  | 'arnold_press'
  | 'push_press'
  | 'z_press'
  | 'machine_shoulder_press'
  | 'half_kneeling_landmine_press'
  | 'kettlebell_overhead_press'
  | 'bottoms_up_kb_press'
  | 'pike_push_up'
  | 'handstand_push_up'
  | 'cable_lateral_raise'
  | 'leaning_db_lateral_raise'
  | 'seated_db_lateral_raise'
  | 'lu_raise'
  | 'dumbbell_front_raise'
  | 'plate_front_raise'
  | 'cable_front_raise'
  | 'bent_over_rear_delt_fly'
  | 'reverse_pec_deck'
  | 'cable_rear_delt_fly'
  | 'barbell_upright_row'
  | 'cuban_press'
  | 'incline_y_raise'
  // =========================================================================
  // ARMS (34)
  // =========================================================================
  | 'barbell_curl'
  | 'dumbbell_curl'
  | 'triceps_pushdown'
  | 'overhead_triceps_ext'
  | 'dips'
  | 'ez_bar_curl'
  | 'hammer_curl'
  | 'cross_body_hammer_curl'
  | 'incline_dumbbell_curl'
  | 'preacher_curl'
  | 'spider_curl'
  | 'concentration_curl'
  | 'bayesian_cable_curl'
  | 'cable_bicep_curl'
  | 'high_cable_bicep_curl'
  | 'zottman_curl'
  | 'drag_curl'
  | 'close_grip_bench_press'
  | 'ez_bar_skull_crusher'
  | 'dumbbell_skull_crusher'
  | 'decline_skull_crusher'
  | 'overhead_cable_triceps_extension'
  | 'single_arm_cable_pushdown'
  | 'straight_bar_triceps_pushdown'
  | 'triceps_kickback'
  | 'tate_press'
  | 'diamond_push_up'
  | 'bench_dip'
  | 'reverse_barbell_curl'
  | 'seated_wrist_curl'
  | 'reverse_wrist_curl'
  | 'behind_back_wrist_curl'
  | 'plate_pinch_hold'
  | 'towel_hang'
  // =========================================================================
  // LEGS & GLUTES (48)
  // =========================================================================
  | 'back_squat'
  | 'front_squat'
  | 'goblet_squat'
  | 'romanian_deadlift'
  | 'conventional_deadlift'
  | 'lunge'
  | 'bulgarian_split_squat'
  | 'hip_thrust'
  | 'glute_bridge'
  | 'leg_press'
  | 'lying_leg_curl'
  | 'calf_raise'
  | 'kettlebell_swing'
  | 'bodyweight_squat'
  | 'sumo_squat'
  | 'zercher_squat'
  | 'box_squat'
  | 'hack_squat'
  | 'pendulum_sissy_squat'
  | 'leg_extension'
  | 'smith_machine_squat'
  | 'landmine_squat'
  | 'reverse_lunge'
  | 'lateral_lunge'
  | 'curtsy_lunge'
  | 'step_up'
  | 'pistol_squat'
  | 'wall_sit'
  | 'sumo_deadlift'
  | 'trap_bar_deadlift'
  | 'dumbbell_rdl'
  | 'single_leg_rdl'
  | 'stiff_leg_deadlift'
  | 'barbell_good_morning'
  | 'seated_leg_curl'
  | 'nordic_hamstring_curl'
  | 'glute_ham_raise'
  | 'swiss_ball_leg_curl'
  | 'single_leg_glute_bridge'
  | 'cable_pull_through'
  | 'cable_glute_kickback'
  | 'hip_abduction_machine'
  | 'hip_adduction_machine'
  | 'banded_clamshell'
  | 'seated_calf_raise'
  | 'single_leg_calf_raise'
  | 'donkey_calf_raise'
  | 'tibialis_raise'
  // =========================================================================
  // CORE (32)
  // =========================================================================
  | 'plank'
  | 'side_plank'
  | 'dead_bug'
  | 'hollow_body'
  | 'hanging_leg_raise'
  | 'russian_twist'
  | 'farmer_carry'
  | 'ab_wheel_rollout'
  | 'stir_the_pot'
  | 'swiss_ball_pike'
  | 'trx_body_saw'
  | 'bird_dog'
  | 'plank_shoulder_tap'
  | 'bear_plank_hold'
  | 'copenhagen_plank'
  | 'crunch'
  | 'bicycle_crunch'
  | 'reverse_crunch'
  | 'v_up'
  | 'flutter_kicks'
  | 'lying_leg_raise'
  | 'decline_sit_up'
  | 'cable_kneeling_crunch'
  | 'toes_to_bar'
  | 'captains_chair_leg_raise'
  | 'hanging_windshield_wiper'
  | 'dragon_flag'
  | 'l_sit_hold'
  | 'pallof_press'
  | 'cable_woodchopper_high_low'
  | 'landmine_rotation'
  | 'suitcase_carry'
  // =========================================================================
  // CARDIO, PLYOMETRICS & CONDITIONING (26)
  // =========================================================================
  | 'burpee'
  | 'mountain_climber'
  | 'cardio_run'
  | 'cardio_bike'
  | 'cardio_row'
  | 'jump_rope'
  | 'assault_air_bike'
  | 'ski_erg'
  | 'incline_treadmill_walk'
  | 'power_clean'
  | 'barbell_thruster'
  | 'kettlebell_clean_and_press'
  | 'kettlebell_snatch'
  | 'turkish_get_up'
  | 'kettlebell_windmill'
  | 'kettlebell_halo'
  | 'box_jump'
  | 'broad_jump'
  | 'jump_squat'
  | 'split_jump_lunge'
  | 'skater_hop'
  | 'jumping_jack'
  | 'high_knees'
  | 'battle_rope_waves'
  | 'medicine_ball_slam'
  | 'sled_push'
  // =========================================================================
  // MOBILITY, STRETCHING & REHAB (26)
  // =========================================================================
  | 'worlds_greatest_stretch'
  | 'cat_cow'
  | 'thread_the_needle'
  | 'open_book_rotation'
  | 'thoracic_foam_roll'
  | 'cobra_stretch'
  | 'childs_pose_lat_stretch'
  | 'jefferson_curl'
  | 'ninety_ninety_hip_switch'
  | 'pigeon_stretch'
  | 'half_kneeling_hip_flexor'
  | 'deep_squat_pry'
  | 'cossack_squat_shift'
  | 'frog_groin_stretch'
  | 'downward_dog_pedal'
  | 'hamstring_inchworm'
  | 'figure_four_glute_stretch'
  | 'wall_angels'
  | 'band_pull_apart'
  | 'band_dislocate'
  | 'cable_external_rotation'
  | 'prone_ytwl_raises'
  | 'knee_to_wall_ankle'
  | 'scorpion_twist'
  | 'crab_reach'
  | 'wrist_mobility_rock';

export type ExerciseCameraPreset = {
  theta: number;
  phi: number;
  radius: number;
  targetY: number;
};

export type ExerciseDemoEntry = {
  id: string;
  name: string;
  aliases: readonly string[];
  bodyPart: BodyPartCategory;
  equipment: EquipmentCategory;
  trainingStyle: TrainingStyle;
  movementPattern: MovementPattern;
  primaryMuscles: readonly MuscleZoneId[];
  secondaryMuscles: readonly MuscleZoneId[];
  difficulty: ExerciseDifficulty;
  tempo: string;
  isHold?: boolean;
  unilateral?: boolean;
  animId: MovementAnimId;
  description: string;
  formCues: readonly string[];
  breathingCue?: string;
  commonMistake: string;
  /** Four phase labels around the movement cycle [eccentric, bottom, concentric, top] */
  phaseLabels: readonly [string, string, string, string];
  /** Optional camera focus height override for optimal multi-angle framing */
  focusY?: number;
  /** Optional base camera radius override */
  cameraRadius?: number;
  /** Optional azimuth overrides so rigs/plates never block the view of the body */
  threeQuarterTheta?: number;
  sideTheta?: number;
  frontTheta?: number;
  rearTheta?: number;
};

export const BODY_PART_FILTERS: readonly {
  id: 'all' | BodyPartCategory;
  label: string;
  color: string;
}[] = [
  { id: 'all', label: 'All Moves', color: '#DF563B' },
  { id: 'chest', label: 'Chest', color: '#DF563B' },
  { id: 'back', label: 'Back', color: '#3464DC' },
  { id: 'shoulders', label: 'Shoulders', color: '#E49B23' },
  { id: 'arms', label: 'Arms', color: '#6F52D9' },
  { id: 'legs', label: 'Legs & Glutes', color: '#2B9962' },
  { id: 'core', label: 'Core', color: '#1F96B5' },
  { id: 'cardio', label: 'Cardio & Power', color: '#D9467C' },
  { id: 'mobility', label: 'Mobility', color: '#8CAB12' },
];

export const EQUIPMENT_FILTER_GROUPS: readonly {
  id: 'all' | EquipmentCategory | 'bars' | 'functional';
  label: string;
  matches?: readonly EquipmentCategory[];
}[] = [
  { id: 'all', label: 'All Gear' },
  { id: 'barbell', label: 'Barbell', matches: ['barbell', 'ez-bar', 'trap bar', 'landmine'] },
  { id: 'dumbbells', label: 'Dumbbells' },
  { id: 'cable', label: 'Cable' },
  { id: 'machine', label: 'Machine' },
  { id: 'bodyweight', label: 'Bodyweight' },
  { id: 'kettlebell', label: 'Kettlebell' },
  { id: 'bars', label: 'Bars & Rings', matches: ['pull-up bar', 'dip bars', 'rings'] },
  {
    id: 'functional',
    label: 'Functional',
    matches: [
      'bands',
      'plyo box',
      'medicine ball',
      'stability ball',
      'ab wheel',
      'battle ropes',
      'sled',
      'foam roller',
    ],
  },
  { id: 'cardio', label: 'Cardio' },
];

export const DIFFICULTY_FILTERS: readonly ('All' | ExerciseDifficulty)[] = [
  'All',
  'Beginner',
  'Intermediate',
  'Advanced',
];

export const STYLE_FILTERS: readonly ('All' | TrainingStyle)[] = [
  'All',
  'Strength',
  'Hypertrophy',
  'Calisthenics',
  'Power',
  'Conditioning',
  'Mobility',
];

export const MUSCLE_LABELS: Record<MuscleZoneId, string> = {
  chest: 'Chest',
  back: 'Lats & Mid-Back',
  traps: 'Traps',
  lower_back: 'Lower Back',
  shoulders: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  core: 'Abs & Core',
  obliques: 'Obliques',
  glutes: 'Glutes',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  adductors: 'Adductors',
  calves: 'Calves',
};
