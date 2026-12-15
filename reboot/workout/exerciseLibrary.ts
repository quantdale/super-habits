import type { WorkoutModality } from '@/core/db/types';

export type MuscleZoneId =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'core'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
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
  | 'cardio';

export type MovementAnimId =
  | 'flat_barbell_bench'
  | 'flat_dumbbell_bench'
  | 'incline_dumbbell_press'
  | 'incline_barbell_press'
  | 'dumbbell_chest_fly'
  | 'push_up'
  | 'incline_push_up'
  | 'barbell_row'
  | 'single_arm_db_row'
  | 'lat_pulldown'
  | 'cable_row'
  | 'pull_up'
  | 'overhead_barbell_press'
  | 'dumbbell_shoulder_press'
  | 'lateral_raise'
  | 'face_pull'
  | 'barbell_curl'
  | 'dumbbell_curl'
  | 'triceps_pushdown'
  | 'overhead_triceps_ext'
  | 'dips'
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
  | 'plank'
  | 'side_plank'
  | 'dead_bug'
  | 'hollow_body'
  | 'hanging_leg_raise'
  | 'russian_twist'
  | 'kettlebell_swing'
  | 'burpee'
  | 'mountain_climber'
  | 'worlds_greatest_stretch'
  | 'cardio_run'
  | 'cardio_bike'
  | 'cardio_row'
  | 'jump_rope'
  | 'farmer_carry';

export type ExerciseDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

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
  primaryMuscles: readonly MuscleZoneId[];
  secondaryMuscles: readonly MuscleZoneId[];
  difficulty: ExerciseDifficulty;
  tempo: string;
  isHold?: boolean;
  unilateral?: boolean;
  animId: MovementAnimId;
  description: string;
  formCues: readonly string[];
  commonMistake: string;
  /** Four phase labels around the movement cycle [eccentric, bottom, concentric, top] */
  phaseLabels: readonly [string, string, string, string];
  /** Optional camera focus height override for optimal 3-angle framing */
  focusY?: number;
  /** Optional base camera radius override */
  cameraRadius?: number;
  /** Optional azimuth overrides so rigs/plates never occlude Front or Side angles */
  sideTheta?: number;
  frontTheta?: number;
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
  { id: 'cardio', label: 'Cardio', color: '#D9467C' },
  { id: 'mobility', label: 'Mobility', color: '#8CAB12' },
];

export const MUSCLE_LABELS: Record<MuscleZoneId, string> = {
  chest: 'Chest',
  back: 'Upper Back & Lats',
  shoulders: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  core: 'Core',
  glutes: 'Glutes',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  calves: 'Calves',
};

export const EXERCISE_LIBRARY: readonly ExerciseDemoEntry[] = [
  // =========================================================================
  // CHEST
  // =========================================================================
  {
    id: 'barbell_bench_press',
    name: 'Barbell Bench Press',
    aliases: [
      'flat chest press',
      'flat bench press',
      'bench press',
      'flat bench',
      'chest press',
      'barbell flat press',
    ],
    bodyPart: 'chest',
    equipment: 'barbell',
    primaryMuscles: ['chest'],
    secondaryMuscles: ['triceps', 'shoulders'],
    difficulty: 'Intermediate',
    tempo: '3-1-1-0',
    animId: 'flat_barbell_bench',
    description:
      'The foundational horizontal press on a flat bench for chest strength and upper-body power.',
    formCues: [
      'Plant feet firmly and pinch shoulder blades into the flat bench.',
      'Lower the bar under control to mid-chest with elbows tucked ~45°.',
      'Press smoothly along a slight upward arc back over the shoulders.',
    ],
    commonMistake: 'Avoid flaring elbows 90° out or bouncing the bar off the sternum.',
    phaseLabels: ['LOWER TO CHEST', 'PAUSE AT CHEST', 'PRESS UP', 'LOCKOUT'],
    focusY: 0.72,
    cameraRadius: 3.2,
    sideTheta: Math.PI / 2 - 0.3,
  },
  {
    id: 'dumbbell_bench_press',
    name: 'Dumbbell Bench Press',
    aliases: [
      'flat dumbbell chest press',
      'db bench',
      'db bench press',
      'flat dumbbell press',
      'dumbbell chest press',
    ],
    bodyPart: 'chest',
    equipment: 'dumbbells',
    primaryMuscles: ['chest'],
    secondaryMuscles: ['triceps', 'shoulders'],
    difficulty: 'Beginner',
    tempo: '3-1-1-0',
    animId: 'flat_dumbbell_bench',
    description:
      'Independent flat-bench pressing that allows a natural wrist angle and deep chest stretch.',
    formCues: [
      'Stack wrists directly over elbows with a subtle 45° elbow tuck.',
      'Lower bells smoothly until upper arms align with the torso.',
      'Drive upward along a gentle inward arc without clanking bells.',
    ],
    commonMistake: 'Avoid letting elbows drop too low below shoulder stability range.',
    phaseLabels: ['LOWER CONTROLLED', 'DEEP STRETCH', 'PRESS INWARD', 'STACKED TOP'],
    focusY: 0.72,
    cameraRadius: 3.1,
  },
  {
    id: 'incline_dumbbell_press',
    name: 'Incline Dumbbell Press',
    aliases: ['incline db press', 'incline chest press', 'incline press'],
    bodyPart: 'chest',
    equipment: 'dumbbells',
    primaryMuscles: ['chest', 'shoulders'],
    secondaryMuscles: ['triceps'],
    difficulty: 'Beginner',
    tempo: '3-1-1-0',
    animId: 'incline_dumbbell_press',
    description: 'Set at a 30° incline to target the clavicular upper chest and front deltoids.',
    formCues: [
      'Keep upper back glued to the 30° incline pad and ribs down.',
      'Lower dumbbells toward the outer upper chest with vertical forearms.',
      'Press straight up above the collarbone to full control.',
    ],
    commonMistake: 'Setting the bench too steep turns this into a shoulder press.',
    phaseLabels: ['LOWER TO UPPER CHEST', 'CONTROLLED BOTTOM', 'DRIVE UP', 'LOCKOUT'],
    focusY: 0.92,
    cameraRadius: 3.15,
  },
  {
    id: 'incline_barbell_press',
    name: 'Incline Barbell Press',
    aliases: ['incline bench', 'incline bench press'],
    bodyPart: 'chest',
    equipment: 'barbell',
    primaryMuscles: ['chest', 'shoulders'],
    secondaryMuscles: ['triceps'],
    difficulty: 'Intermediate',
    tempo: '3-1-1-0',
    animId: 'incline_barbell_press',
    description:
      'Heavy barbell pressing on an angled bench for upper-chest thickness and lockout power.',
    formCues: [
      'Grip slightly outside shoulder width with wrists straight.',
      'Touch the bar high on the chest just below the collarbones.',
      'Drive feet into the floor and press back over the shoulder line.',
    ],
    commonMistake: 'Avoid lifting hips off the seat as the bar gets heavy.',
    phaseLabels: ['LOWER TO COLLARBONE', 'BRIEF TOUCH', 'PRESS UP', 'LOCKOUT'],
    focusY: 0.94,
    cameraRadius: 3.25,
    sideTheta: Math.PI / 2 - 0.3,
  },
  {
    id: 'dumbbell_chest_fly',
    name: 'Dumbbell Chest Fly',
    aliases: ['chest fly', 'flat fly', 'db fly', 'pec fly', 'cable chest fly'],
    bodyPart: 'chest',
    equipment: 'dumbbells',
    primaryMuscles: ['chest'],
    secondaryMuscles: ['shoulders'],
    difficulty: 'Beginner',
    tempo: '3-1-2-0',
    animId: 'dumbbell_chest_fly',
    description: 'Wide-arc horizontal adduction that stretches and isolates the pectoral fibers.',
    formCues: [
      'Keep a soft, fixed 15–20° bend in the elbows throughout.',
      'Open arms wide like hugging a large tree until you feel a chest stretch.',
      'Squeeze the chest to bring bells back together over mid-chest.',
    ],
    commonMistake: 'Do not bend elbows into a press at the bottom of the arc.',
    phaseLabels: ['OPEN WIDE', 'PEAK STRETCH', 'SQUEEZE TOGETHER', 'TOP CONTRACT'],
    focusY: 0.74,
    cameraRadius: 3.15,
  },
  {
    id: 'push_up',
    name: 'Push-Up',
    aliases: ['push-ups', 'pushups', 'push up', 'classic pushup'],
    bodyPart: 'chest',
    equipment: 'bodyweight',
    primaryMuscles: ['chest'],
    secondaryMuscles: ['triceps', 'shoulders', 'core'],
    difficulty: 'Beginner',
    tempo: '2-1-1-0',
    animId: 'push_up',
    description:
      'Classic bodyweight horizontal press that builds chest strength alongside active core bracing.',
    formCues: [
      'Form one rigid line from crown of head through glutes to heels.',
      'Lower chest toward the floor with elbows angled ~45° back.',
      'Press through full palms to protract slightly at the top.',
    ],
    commonMistake: 'Keep hips from sagging toward the mat or piking upward.',
    phaseLabels: ['LOWER CHEST', 'HOVER ABOVE FLOOR', 'PRESS UP', 'HIGH PLANK'],
    focusY: 0.42,
    cameraRadius: 2.95,
  },
  {
    id: 'incline_push_up',
    name: 'Incline Push-Up',
    aliases: ['elevated push-up', 'bench push-up', 'incline pushup'],
    bodyPart: 'chest',
    equipment: 'bodyweight',
    primaryMuscles: ['chest'],
    secondaryMuscles: ['triceps', 'core'],
    difficulty: 'Beginner',
    tempo: '2-1-1-0',
    animId: 'incline_push_up',
    description:
      'Hands-elevated push-up ideal for mastering clean pressing mechanics or high-rep conditioning.',
    formCues: [
      'Place hands solidly on the bench edge under your shoulders.',
      'Keep ribs braced and lower mid-chest cleanly to the bench edge.',
      'Push smoothly back to straight arms without shrugging.',
    ],
    commonMistake: 'Avoid craning your neck forward to touch the bench with your chin.',
    phaseLabels: ['LOWER TO BENCH', 'LIGHT TOUCH', 'PUSH BACK', 'PLANK LOCKOUT'],
    focusY: 0.62,
    cameraRadius: 3.05,
  },

  // =========================================================================
  // BACK
  // =========================================================================
  {
    id: 'barbell_row',
    name: 'Barbell Row',
    aliases: ['bent-over row', 'bent over row', 'barbell bent row', 'pendlay row'],
    bodyPart: 'back',
    equipment: 'barbell',
    primaryMuscles: ['back'],
    secondaryMuscles: ['biceps', 'core', 'hamstrings'],
    difficulty: 'Intermediate',
    tempo: '2-1-1-1',
    animId: 'barbell_row',
    description:
      'Hinged horizontal pull for upper-back density, lats, and posterior-chain stability.',
    formCues: [
      'Hinge at the hips to ~45° with a flat, braced neutral spine.',
      'Row the bar toward the lower ribs while squeezing shoulder blades.',
      'Lower smoothly to full arm hang without jerking your torso upright.',
    ],
    commonMistake: 'Avoid rounding the lower back or swinging torso momentum.',
    phaseLabels: ['EXTEND ARMS', 'FULL STRETCH', 'ROW TO RIBS', 'SQUEEZE BACK'],
    focusY: 0.85,
    cameraRadius: 3.1,
  },
  {
    id: 'single_arm_dumbbell_row',
    name: 'Single-Arm Dumbbell Row',
    aliases: ['one-arm dumbbell row', 'db row', 'dumbbell row', 'bench supported row'],
    bodyPart: 'back',
    equipment: 'dumbbells',
    primaryMuscles: ['back'],
    secondaryMuscles: ['biceps', 'core'],
    difficulty: 'Beginner',
    tempo: '2-1-1-1',
    unilateral: true,
    animId: 'single_arm_db_row',
    description:
      'Bench-braced unilateral row that locks in spine stability while loading one lat deeply.',
    formCues: [
      'Support one hand and knee on the bench with shoulders square.',
      'Sweep the dumbbell back toward your hip pocket, not straight up.',
      'Pause briefly at the top and lower to a smooth stretch.',
    ],
    commonMistake: 'Avoid rotating the torso open to heave the dumbbell higher.',
    phaseLabels: ['REACH DOWN', 'LAT STRETCH', 'DRIVE ELBOW BACK', 'HOLD AT HIP'],
    focusY: 0.78,
    cameraRadius: 3.05,
  },
  {
    id: 'lat_pulldown',
    name: 'Lat Pulldown',
    aliases: ['cable lat pulldown', 'wide grip pulldown', 'pulldown'],
    bodyPart: 'back',
    equipment: 'cable',
    primaryMuscles: ['back'],
    secondaryMuscles: ['biceps', 'forearms'],
    difficulty: 'Beginner',
    tempo: '2-1-1-1',
    animId: 'lat_pulldown',
    description: 'Vertical cable pull for wide lats and controlled scapular depression.',
    formCues: [
      'Grip slightly outside shoulder width and anchor thighs steadily.',
      'Pull elbows down toward your pockets as the bar meets upper chest.',
      'Return smoothly overhead to a full controlled stretch.',
    ],
    commonMistake: 'Do not lean far backward to turn a vertical pull into a row.',
    phaseLabels: ['CONTROLLED RISE', 'OVERHEAD STRETCH', 'PULL TO CHEST', 'SQUEEZE LATS'],
    focusY: 1.18,
    cameraRadius: 3.9,
    frontTheta: -0.56,
  },
  {
    id: 'single_arm_cable_row',
    name: 'Seated Cable Row',
    aliases: ['single-arm cable row', 'cable row', 'low cable row', 'seated row'],
    bodyPart: 'back',
    equipment: 'cable',
    primaryMuscles: ['back'],
    secondaryMuscles: ['biceps', 'core'],
    difficulty: 'Beginner',
    tempo: '2-1-1-1',
    animId: 'cable_row',
    description:
      'Constant-tension horizontal cable pull for mid-back posture and scapular control.',
    formCues: [
      'Sit tall with chest lifted and a slight bend in the knees.',
      'Drive elbows straight back alongside the torso toward the navel.',
      'Reach forward slightly on return without rounding the lower back.',
    ],
    commonMistake: 'Avoid shrugging your shoulders up toward your ears as you pull.',
    phaseLabels: ['EXTEND FORWARD', 'SCAPULAR STRETCH', 'PULL TO NAVEL', 'PEAK SQUEEZE'],
    focusY: 0.85,
    cameraRadius: 3.55,
    frontTheta: -0.58,
  },
  {
    id: 'pull_up',
    name: 'Pull-Up',
    aliases: [
      'pull-ups',
      'pullup',
      'pullups',
      'weighted chin-ups',
      'chin-up',
      'chin-ups',
      'assisted pull-up',
    ],
    bodyPart: 'back',
    equipment: 'pull-up bar',
    primaryMuscles: ['back'],
    secondaryMuscles: ['biceps', 'core', 'forearms'],
    difficulty: 'Advanced',
    tempo: '2-1-1-1',
    animId: 'pull_up',
    description:
      'Gold-standard vertical bodyweight pull building lat width, grip strength, and core tension.',
    formCues: [
      'Begin from an active hang with shoulder blades lightly set down.',
      'Drive elbows down and pull chest toward the overhead bar.',
      'Lower with full control to straight arms before the next rep.',
    ],
    commonMistake: 'Avoid kipping the legs or cutting the bottom range short.',
    phaseLabels: ['LOWER SLOWLY', 'ACTIVE HANG', 'PULL UP', 'CHIN OVER BAR'],
    focusY: 1.32,
    cameraRadius: 4.15,
    sideTheta: Math.PI / 2 - 0.24,
  },

  // =========================================================================
  // SHOULDERS
  // =========================================================================
  {
    id: 'overhead_press',
    name: 'Overhead Press',
    aliases: [
      'military press',
      'ohp',
      'barbell shoulder press',
      'standing overhead press',
      'strict press',
    ],
    bodyPart: 'shoulders',
    equipment: 'barbell',
    primaryMuscles: ['shoulders'],
    secondaryMuscles: ['triceps', 'core'],
    difficulty: 'Intermediate',
    tempo: '2-1-1-0',
    animId: 'overhead_barbell_press',
    description:
      'Strict standing barbell press forging shoulder strength and rock-solid overhead stability.',
    formCues: [
      'Squeeze glutes and brace abs; start with bar resting on front delts.',
      'Press vertically, tucking chin slightly so the bar travels straight up.',
      'Finish with biceps near ears and bar stacked cleanly over midfoot.',
    ],
    commonMistake: 'Avoid hyperextending the lower back as you press overhead.',
    phaseLabels: ['LOWER TO DELTS', 'FRONT RACK', 'PRESS OVERHEAD', 'STACKED LOCKOUT'],
    focusY: 1.24,
    cameraRadius: 3.35,
  },
  {
    id: 'dumbbell_shoulder_press',
    name: 'Dumbbell Shoulder Press',
    aliases: [
      'overhead arnold press',
      'arnold press',
      'db shoulder press',
      'seated shoulder press',
    ],
    bodyPart: 'shoulders',
    equipment: 'dumbbells',
    primaryMuscles: ['shoulders'],
    secondaryMuscles: ['triceps', 'core'],
    difficulty: 'Beginner',
    tempo: '2-1-1-0',
    animId: 'dumbbell_shoulder_press',
    description: 'Balanced bilateral overhead dumbbell press in the joint-friendly scapular plane.',
    formCues: [
      'Hold bells slightly forward of the shoulders, elbows ~30° in front.',
      'Press smoothly overhead without shrugging upper traps.',
      'Lower under control down to ear height.',
    ],
    commonMistake: 'Do not flare elbows completely flat behind the shoulder line.',
    phaseLabels: ['LOWER TO EARS', 'RACKED BASE', 'PRESS SKYWARD', 'OVERHEAD LOCK'],
    focusY: 1.22,
    cameraRadius: 3.25,
  },
  {
    id: 'lateral_raise',
    name: 'Lateral Raise',
    aliases: ['side lateral raise', 'dumbbell lateral raise', 'side raise'],
    bodyPart: 'shoulders',
    equipment: 'dumbbells',
    primaryMuscles: ['shoulders'],
    secondaryMuscles: ['forearms'],
    difficulty: 'Beginner',
    tempo: '2-1-1-1',
    animId: 'lateral_raise',
    description: 'Focused side-delt isolation that sculpts shoulder width with controlled tempo.',
    formCues: [
      'Stand tall with a micro-bend in the elbows and dumbbells at sides.',
      'Sweep arms out slightly forward of the torso up to shoulder height.',
      'Pause briefly at the top and lower slowly against gravity.',
    ],
    commonMistake: 'Avoid swinging hips or raising arms well above shoulder level.',
    phaseLabels: ['LOWER SLOWLY', 'REST AT SIDES', 'SWEEP OUT', 'HOLD AT SHOULDER'],
    focusY: 1.08,
    cameraRadius: 3.15,
  },
  {
    id: 'face_pull',
    name: 'Face Pull',
    aliases: ['cable face pull', 'rope face pull', 'rear delt pull'],
    bodyPart: 'shoulders',
    equipment: 'cable',
    primaryMuscles: ['shoulders', 'back'],
    secondaryMuscles: ['biceps'],
    difficulty: 'Beginner',
    tempo: '2-1-1-1',
    animId: 'face_pull',
    description:
      'Rear-delt and rotator-cuff builder that keeps pressing shoulders healthy and balanced.',
    formCues: [
      'Set cable at upper-chest to eye height and step into an athletic stance.',
      'Pull handles toward your temples while rotating thumbs backward.',
      'Hold the rear-delt squeeze for a full beat before extending.',
    ],
    commonMistake: 'Avoid pulling too low toward the chest or letting elbows drop.',
    phaseLabels: ['EXTEND FORWARD', 'ARMS LONG', 'PULL TO TEMPLES', 'EXTERNAL ROTATE'],
    focusY: 1.15,
    cameraRadius: 3.75,
    frontTheta: -0.56,
  },

  // =========================================================================
  // ARMS
  // =========================================================================
  {
    id: 'barbell_curl',
    name: 'Barbell Curl',
    aliases: ['barbell biceps curl', 'ez bar curl', 'standing barbell curl'],
    bodyPart: 'arms',
    equipment: 'barbell',
    primaryMuscles: ['biceps'],
    secondaryMuscles: ['forearms'],
    difficulty: 'Beginner',
    tempo: '2-1-1-1',
    animId: 'barbell_curl',
    description:
      'Classic bilateral biceps builder allowing strict overload with elbows locked at your sides.',
    formCues: [
      'Pin elbows softly alongside your ribs with palms facing forward.',
      'Curl the bar smoothly up toward shoulder height without leaning back.',
      'Lower all the way down under control to full biceps extension.',
    ],
    commonMistake: 'Avoid swinging hips or letting elbows drift far forward.',
    phaseLabels: ['LOWER CONTROLLED', 'FULL EXTENSION', 'CURL UP', 'PEAK SQUEEZE'],
    focusY: 1.05,
    cameraRadius: 3.05,
  },
  {
    id: 'dumbbell_curl',
    name: 'Dumbbell Curl',
    aliases: ['hammer curl', 'bicep curl', 'biceps curl', 'alternating curl', 'db curl'],
    bodyPart: 'arms',
    equipment: 'dumbbells',
    primaryMuscles: ['biceps'],
    secondaryMuscles: ['forearms'],
    difficulty: 'Beginner',
    tempo: '2-1-1-1',
    animId: 'dumbbell_curl',
    description:
      'Natural-wrist dumbbell curl (supinated or neutral hammer grip) for balanced arm development.',
    formCues: [
      'Keep upper arms quiet and perpendicular to the floor.',
      'Curl smoothly up while squeezing the biceps hard at the top.',
      'Resist gravity on the way down instead of dropping the weights.',
    ],
    commonMistake: 'Avoid shrugging shoulders up as the dumbbells rise.',
    phaseLabels: ['LOWER SLOWLY', 'ARMS LONG', 'CURL SMOOTHLY', 'TOP SQUEEZE'],
    focusY: 1.05,
    cameraRadius: 3.0,
  },
  {
    id: 'triceps_pushdown',
    name: 'Triceps Pushdown',
    aliases: ['tricep pushdown', 'cable pushdown', 'rope pushdown', 'triceps pressdown'],
    bodyPart: 'arms',
    equipment: 'cable',
    primaryMuscles: ['triceps'],
    secondaryMuscles: ['forearms'],
    difficulty: 'Beginner',
    tempo: '2-1-1-1',
    animId: 'triceps_pushdown',
    description: 'Constant-tension cable extension isolating all three heads of the triceps.',
    formCues: [
      'Hinge slightly forward at the hips and pin elbows snugly to your sides.',
      'Extend forearms smoothly until arms lock straight beside the thighs.',
      'Let forearms rise only to ~90° so elbows stay stationary.',
    ],
    commonMistake: 'Do not flare elbows outward or hunch over to press the stack down.',
    phaseLabels: ['BEND TO 90°', 'LOADED TOP', 'EXTEND DOWN', 'TRICEP LOCK'],
    focusY: 1.12,
    cameraRadius: 3.85,
    frontTheta: -0.56,
  },
  {
    id: 'overhead_triceps_extension',
    name: 'Overhead Triceps Extension',
    aliases: ['skull crushers', 'tricep extension', 'french press', 'dumbbell tricep extension'],
    bodyPart: 'arms',
    equipment: 'dumbbells',
    primaryMuscles: ['triceps'],
    secondaryMuscles: ['core'],
    difficulty: 'Beginner',
    tempo: '3-1-1-0',
    animId: 'overhead_triceps_ext',
    description:
      'Long-head triceps builder placing the muscle in a deep overhead stretch before extending.',
    formCues: [
      'Raise dumbbell overhead with elbows pointing forward and ribs braced.',
      'Hinge purely at the elbows to lower the weight smoothly behind the head.',
      'Extend back to straight arms overhead while keeping upper arms still.',
    ],
    commonMistake: 'Keep ribs tucked so your lower back does not arch excessively.',
    phaseLabels: ['LOWER BEHIND HEAD', 'DEEP STRETCH', 'EXTEND UP', 'OVERHEAD LOCK'],
    focusY: 1.24,
    cameraRadius: 3.2,
  },
  {
    id: 'dips',
    name: 'Parallel Bar Dips',
    aliases: ['dips', 'tricep dips', 'chest dips', 'weighted dips'],
    bodyPart: 'arms',
    equipment: 'dip bars',
    primaryMuscles: ['triceps', 'chest'],
    secondaryMuscles: ['shoulders'],
    difficulty: 'Intermediate',
    tempo: '2-1-1-0',
    animId: 'dips',
    description:
      'Compound bodyweight press on parallel bars that loads triceps, lower chest, and front delts.',
    formCues: [
      'Press shoulders down away from ears at the top support position.',
      'Lean torso slightly forward and lower until upper arms reach parallel.',
      'Drive through palms to full controlled lockout.',
    ],
    commonMistake:
      'Avoid shrugging into the shoulders or dropping past comfortable shoulder depth.',
    phaseLabels: ['LOWER CONTROLLED', 'PARALLEL DEPTH', 'DRIVE UP', 'SUPPORT LOCK'],
    focusY: 1.15,
    cameraRadius: 3.25,
  },

  // =========================================================================
  // LEGS & GLUTES
  // =========================================================================
  {
    id: 'back_squat',
    name: 'Barbell Back Squat',
    aliases: ['back squat', 'squat', 'squats', 'barbell squat', 'high bar squat'],
    bodyPart: 'legs',
    equipment: 'barbell',
    primaryMuscles: ['quads', 'glutes'],
    secondaryMuscles: ['hamstrings', 'core'],
    difficulty: 'Intermediate',
    tempo: '3-1-1-0',
    animId: 'back_squat',
    description: 'King of lower-body strength training quads, glutes, and total-body bracing.',
    formCues: [
      'Rest bar across upper traps, brace core, and keep whole foot rooted.',
      'Sit hips back and down while tracking knees cleanly over mid-toes.',
      'Drive powerfully through midfoot to stand tall without knees caving.',
    ],
    commonMistake: 'Avoid lifting heels off the floor or letting knees collapse inward.',
    phaseLabels: ['DESCEND WITH CONTROL', 'BOTTOM PARALLEL', 'DRIVE UP', 'STAND TALL'],
    focusY: 0.92,
    cameraRadius: 3.25,
  },
  {
    id: 'front_squat',
    name: 'Front Squat',
    aliases: ['barbell front squat', 'front rack squat'],
    bodyPart: 'legs',
    equipment: 'barbell',
    primaryMuscles: ['quads'],
    secondaryMuscles: ['glutes', 'core', 'back'],
    difficulty: 'Advanced',
    tempo: '3-1-1-0',
    animId: 'front_squat',
    description: 'Upright-torso squat emphasizing deep quad flexion and thoracic core stability.',
    formCues: [
      'Shelf bar across front delts with elbows pointed high and forward.',
      'Drop hips straight down between ankles while keeping chest proud.',
      'Lead the ascent with high elbows so the bar stays balanced over midfoot.',
    ],
    commonMistake: 'Do not let elbows drop, which pulls the torso forward.',
    phaseLabels: ['DROP UPRIGHT', 'DEEP SQUAT', 'LEAD WITH ELBOWS', 'STAND TALL'],
    focusY: 0.94,
    cameraRadius: 3.25,
  },
  {
    id: 'goblet_squat',
    name: 'Goblet Squat',
    aliases: ['kettlebell squat', 'dumbbell squat', 'bodyweight squat'],
    bodyPart: 'legs',
    equipment: 'kettlebell',
    primaryMuscles: ['quads', 'glutes'],
    secondaryMuscles: ['core'],
    difficulty: 'Beginner',
    tempo: '3-1-1-0',
    animId: 'goblet_squat',
    description:
      'Counterbalanced front-loaded squat that teaches deep, comfortable squat posture effortlessly.',
    formCues: [
      'Hold kettlebell snugly against your chest with elbows tucked down.',
      'Sink hips between heels while pushing knees gently outward.',
      'Stand tall and squeeze glutes cleanly at the top.',
    ],
    commonMistake: 'Avoid letting the weight pull your chest forward off balance.',
    phaseLabels: ['LOWER HIPS', 'DEEP BOTTOM', 'PRESS FLOOR', 'TALL FINISH'],
    focusY: 0.9,
    cameraRadius: 3.1,
  },
  {
    id: 'romanian_deadlift',
    name: 'Romanian Deadlift',
    aliases: ['rdl', 'romanian deadlifts', 'barbell rdl', 'dumbbell rdl', 'stiff leg deadlift'],
    bodyPart: 'legs',
    equipment: 'barbell',
    primaryMuscles: ['hamstrings', 'glutes'],
    secondaryMuscles: ['back', 'forearms'],
    difficulty: 'Intermediate',
    tempo: '3-1-1-0',
    animId: 'romanian_deadlift',
    description:
      'Controlled hip hinge loading the hamstrings and glutes through a deep posterior stretch.',
    formCues: [
      'Unlock knees slightly (~15°) and keep that exact knee angle fixed.',
      'Push hips straight back as the bar glides closely down your thighs and shins.',
      'Drive hips forward to stand tall once hamstrings feel a full stretch.',
    ],
    commonMistake: 'Do not round your lower back to chase extra depth below mid-shin.',
    phaseLabels: ['HINGE HIPS BACK', 'HAMSTRING STRETCH', 'DRIVE HIPS FORWARD', 'STAND TALL'],
    focusY: 0.88,
    cameraRadius: 3.2,
  },
  {
    id: 'conventional_deadlift',
    name: 'Barbell Deadlift',
    aliases: ['deadlift', 'conventional deadlift', 'floor deadlift'],
    bodyPart: 'legs',
    equipment: 'barbell',
    primaryMuscles: ['glutes', 'hamstrings', 'back'],
    secondaryMuscles: ['quads', 'core', 'forearms'],
    difficulty: 'Intermediate',
    tempo: '2-1-1-1',
    animId: 'conventional_deadlift',
    description: 'Full-body floor pull developing posterior-chain power, grip, and spinal bracing.',
    formCues: [
      'Stand with midfoot under the bar, brace lats tight, and pull slack out.',
      'Push the floor away with your legs while keeping the bar close to shins.',
      'Lock hips through cleanly at the top without leaning backward.',
    ],
    commonMistake: 'Avoid yanking the bar off the floor with rounded shoulders.',
    phaseLabels: ['HINGE TO FLOOR', 'SET ON FLOOR', 'PUSH FLOOR AWAY', 'CLEAN LOCKOUT'],
    focusY: 0.84,
    cameraRadius: 3.25,
  },
  {
    id: 'walking_lunge',
    name: 'Walking Lunge',
    aliases: ['lunge', 'lunges', 'dumbbell lunge', 'reverse lunge', 'forward lunge'],
    bodyPart: 'legs',
    equipment: 'dumbbells',
    primaryMuscles: ['quads', 'glutes'],
    secondaryMuscles: ['hamstrings', 'core'],
    difficulty: 'Beginner',
    tempo: '2-1-1-0',
    unilateral: true,
    animId: 'lunge',
    description:
      'Dynamic single-leg lunge building quad strength, hip stability, and athletic balance.',
    formCues: [
      'Keep torso tall with dumbbells hanging steadily at your sides.',
      'Lower back knee smoothly toward the floor with both knees near 90°.',
      'Drive cleanly through the front whole foot to return tall.',
    ],
    commonMistake: 'Avoid narrow tightrope foot placement that causes side-to-side wobble.',
    phaseLabels: ['DROP BACK KNEE', '90/90 SPLIT', 'DRIVE FRONT FOOT', 'TALL STANCE'],
    focusY: 0.86,
    cameraRadius: 3.2,
  },
  {
    id: 'bulgarian_split_squat',
    name: 'Bulgarian Split Squat',
    aliases: ['split squat', 'rear foot elevated split squat', 'rfess'],
    bodyPart: 'legs',
    equipment: 'dumbbells',
    primaryMuscles: ['quads', 'glutes'],
    secondaryMuscles: ['hamstrings', 'core'],
    difficulty: 'Intermediate',
    tempo: '3-1-1-0',
    unilateral: true,
    animId: 'bulgarian_split_squat',
    description:
      'Rear-foot-elevated single-leg squat delivering unmatched quad and glute stimulus.',
    formCues: [
      'Rest back laces lightly on the bench; load 85%+ of weight on front leg.',
      'Lower hips down and slightly back while keeping front heel planted.',
      'Press smoothly through the front foot without locking the knee harshly.',
    ],
    commonMistake: 'Avoid pushing off the rear bench leg or letting front knee cave in.',
    phaseLabels: ['LOWER SMOOTHLY', 'DEEP SPLIT', 'PRESS FRONT LEG', 'TOP CONTROL'],
    focusY: 0.82,
    cameraRadius: 3.25,
  },
  {
    id: 'hip_thrust',
    name: 'Barbell Hip Thrust',
    aliases: ['hip thrust', 'bench hip thrust', 'glute thrust'],
    bodyPart: 'legs',
    equipment: 'barbell',
    primaryMuscles: ['glutes'],
    secondaryMuscles: ['hamstrings', 'core'],
    difficulty: 'Intermediate',
    tempo: '2-1-1-1',
    animId: 'hip_thrust',
    description:
      'Bench-supported hip extension delivering peak glute contraction at full horizontal lockout.',
    formCues: [
      'Rest lower shoulder blades across the bench edge with shins vertical at top.',
      'Keep chin softly tucked and ribs down as you drive hips upward.',
      'Hold a 1-second glute squeeze at full tabletop before lowering.',
    ],
    commonMistake: 'Avoid flaring ribs or overarching your lower back at the top.',
    phaseLabels: ['LOWER HIPS', 'HINGED BOTTOM', 'DRIVE GLUTES UP', 'TABLETOP SQUEEZE'],
    focusY: 0.56,
    cameraRadius: 3.1,
  },
  {
    id: 'glute_bridge',
    name: 'Glute Bridge',
    aliases: ['glute bridge march', 'floor bridge', 'bodyweight glute bridge'],
    bodyPart: 'legs',
    equipment: 'bodyweight',
    primaryMuscles: ['glutes'],
    secondaryMuscles: ['hamstrings', 'core'],
    difficulty: 'Beginner',
    tempo: '2-1-1-1',
    animId: 'glute_bridge',
    description:
      'Accessible floor hip-extension drill waking up glutes and stabilizing the pelvis.',
    formCues: [
      'Lie flat on the mat with knees bent and heels tucked near glutes.',
      'Press through heels to lift hips into a clean shoulder-to-knee ramp.',
      'Squeeze glutes at top and lower vertebrae smoothly to the floor.',
    ],
    commonMistake: 'Do not push knees out excessively or arch into the lower spine.',
    phaseLabels: ['LOWER TO MAT', 'FLOOR RESET', 'LIFT HIPS', 'HOLD BRIDGE'],
    focusY: 0.36,
    cameraRadius: 2.9,
  },
  {
    id: 'leg_press',
    name: 'Leg Press',
    aliases: ['sled leg press', '45 degree leg press', 'machine leg press'],
    bodyPart: 'legs',
    equipment: 'machine',
    primaryMuscles: ['quads', 'glutes'],
    secondaryMuscles: ['hamstrings'],
    difficulty: 'Beginner',
    tempo: '3-1-1-0',
    animId: 'leg_press',
    description: 'Guided reclined sled press enabling heavy quad loading with full back support.',
    formCues: [
      'Plant feet shoulder-width on the sled and keep lower back glued to the pad.',
      'Lower the sled smoothly until knees reach ~90° without hips curling up.',
      'Press smoothly to just shy of full knee lockout.',
    ],
    commonMistake: 'Never let your tailbone curl off the seat pad at the bottom.',
    phaseLabels: ['LOWER SLED', '90° DEPTH', 'PRESS SLED', 'SOFT LOCK'],
    focusY: 0.72,
    cameraRadius: 3.3,
  },
  {
    id: 'lying_leg_curl',
    name: 'Lying Leg Curl',
    aliases: ['hamstring curl', 'prone leg curl', 'leg curl'],
    bodyPart: 'legs',
    equipment: 'machine',
    primaryMuscles: ['hamstrings'],
    secondaryMuscles: ['calves'],
    difficulty: 'Beginner',
    tempo: '2-1-1-1',
    animId: 'lying_leg_curl',
    description:
      'Prone knee-flexion isolation targeting the hamstrings cleanly without lower-back fatigue.',
    formCues: [
      'Press hips flat into the bench pad throughout the entire rep.',
      'Curl heels smoothly toward glutes with toes lightly dorsiflexed.',
      'Lower slowly back toward straight legs without snapping knees.',
    ],
    commonMistake: 'Avoid lifting your hips off the pad to heave the weight up.',
    phaseLabels: ['EXTEND LEGS', 'CONTROLLED STRETCH', 'CURL HEELS UP', 'HAMSTRING SQUEEZE'],
    focusY: 0.56,
    cameraRadius: 3.1,
  },
  {
    id: 'calf_raise',
    name: 'Standing Calf Raise',
    aliases: ['calf raise', 'single-leg calf raise', 'heel raise', 'calf raises'],
    bodyPart: 'legs',
    equipment: 'machine',
    primaryMuscles: ['calves'],
    secondaryMuscles: [],
    difficulty: 'Beginner',
    tempo: '2-2-1-1',
    animId: 'calf_raise',
    description:
      'Full-range ankle plantarflexion off an elevated block for strong, resilient calves.',
    formCues: [
      'Stand on the balls of your feet on the raised edge with knees straight.',
      'Lower heels slowly for a full 2-second stretch below the block.',
      'Rise high onto big-toe mounds and pause cleanly at peak contraction.',
    ],
    commonMistake: 'Avoid bouncing quickly out of the bottom using Achilles momentum.',
    phaseLabels: ['LOWER HEELS', 'DEEP STRETCH', 'RISE ON TOES', 'PEAK PAUSE'],
    focusY: 1.02,
    cameraRadius: 3.55,
  },

  // =========================================================================
  // CORE
  // =========================================================================
  {
    id: 'plank',
    name: 'Forearm Plank',
    aliases: ['plank', 'front plank', 'elbow plank'],
    bodyPart: 'core',
    equipment: 'bodyweight',
    primaryMuscles: ['core'],
    secondaryMuscles: ['shoulders', 'glutes'],
    difficulty: 'Beginner',
    tempo: 'Isometric Hold',
    isHold: true,
    animId: 'plank',
    description: 'Anti-extension core hold building deep abdominal and shoulder-girdle endurance.',
    formCues: [
      'Stack elbows directly beneath shoulders and press forearms into the mat.',
      'Tuck pelvis slightly, squeeze glutes, and brace ribs down.',
      'Breathe steadily through the nose while keeping hips completely level.',
    ],
    commonMistake: 'Do not let the lower back sag or lift hips into a tent.',
    phaseLabels: ['BRACE CORE', 'STEADY BREATH', 'HOLD ALIGNMENT', 'ENGAGED TENSION'],
    focusY: 0.34,
    cameraRadius: 2.85,
  },
  {
    id: 'side_plank',
    name: 'Side Plank',
    aliases: ['lateral plank', 'oblique plank'],
    bodyPart: 'core',
    equipment: 'bodyweight',
    primaryMuscles: ['core'],
    secondaryMuscles: ['shoulders', 'glutes'],
    difficulty: 'Beginner',
    tempo: 'Isometric Hold',
    isHold: true,
    unilateral: true,
    animId: 'side_plank',
    description: 'Anti-lateral-flexion hold targeting the obliques and lateral hip stabilizers.',
    formCues: [
      'Align elbow cleanly under bottom shoulder and stack feet or stagger them.',
      'Lift hips high so head, torso, and legs form one straight diagonal line.',
      'Keep top shoulder stacked vertically above bottom shoulder.',
    ],
    commonMistake: 'Avoid letting hips roll forward or droop toward the floor.',
    phaseLabels: ['LIFT HIPS', 'STACK SHOULDERS', 'STEADY HOLD', 'OBLIQUE BRACE'],
    focusY: 0.42,
    cameraRadius: 2.9,
  },
  {
    id: 'dead_bug',
    name: 'Dead Bug',
    aliases: ['core dead bug', 'alternating dead bug'],
    bodyPart: 'core',
    equipment: 'bodyweight',
    primaryMuscles: ['core'],
    secondaryMuscles: ['quads'],
    difficulty: 'Beginner',
    tempo: '2-1-2-0',
    unilateral: true,
    animId: 'dead_bug',
    description:
      'Supine cross-body stability drill teaching rock-solid lower-back control under limb movement.',
    formCues: [
      'Press lower back firmly into the floor mat with arms up and knees at 90°.',
      'Slowly extend opposite arm and leg toward the floor while exhaling.',
      'Return smoothly to center before switching sides.',
    ],
    commonMistake:
      'Stop lowering the leg immediately if your lower back starts to arch off the mat.',
    phaseLabels: ['EXTEND LEFT/RIGHT', 'LOW HOVER', 'RETURN CENTER', 'SWITCH SIDES'],
    focusY: 0.36,
    cameraRadius: 2.9,
  },
  {
    id: 'hollow_body_hold',
    name: 'Hollow Body Hold',
    aliases: ['hollow body rocks', 'hollow hold', 'hollow rock'],
    bodyPart: 'core',
    equipment: 'bodyweight',
    primaryMuscles: ['core'],
    secondaryMuscles: ['quads', 'shoulders'],
    difficulty: 'Intermediate',
    tempo: 'Isometric Hold',
    isHold: true,
    animId: 'hollow_body',
    description:
      'Gymnastic total-anterior core tension shape that transfers directly to pull-ups and handstands.',
    formCues: [
      'Glue lower back flat against the floor mat with ribs knit downward.',
      'Lift shoulder blades and straight legs a few inches off the mat.',
      'Reach arms long overhead and hold a smooth, quiet banana curve.',
    ],
    commonMistake: 'Bend knees slightly if you feel any gap forming under your lower back.',
    phaseLabels: ['KNIT RIBS', 'LOWER BACK FLAT', 'HOLD SHAPE', 'STEADY BREATH'],
    focusY: 0.34,
    cameraRadius: 2.95,
  },
  {
    id: 'hanging_knee_raise',
    name: 'Hanging Leg Raise',
    aliases: ['hanging knee raise', 'hanging leg raises', 'toes to bar', 'bar leg raise'],
    bodyPart: 'core',
    equipment: 'pull-up bar',
    primaryMuscles: ['core'],
    secondaryMuscles: ['forearms', 'back'],
    difficulty: 'Intermediate',
    tempo: '2-1-1-1',
    animId: 'hanging_leg_raise',
    description: 'Suspended lower-ab curl curling the pelvis upward from a clean dead hang.',
    formCues: [
      'Grip the bar firmly with shoulders lightly engaged to stop swinging.',
      'Raise legs smoothly and curl the pelvis slightly up at the top.',
      'Lower with slow control all the way back to a still hang.',
    ],
    commonMistake: 'Avoid swinging legs backward to build momentum between reps.',
    phaseLabels: ['LOWER SLOWLY', 'STILL HANG', 'RAISE LEGS', 'CURL PELVIS'],
    focusY: 1.28,
    cameraRadius: 4.0,
    sideTheta: Math.PI / 2 - 0.24,
  },
  {
    id: 'russian_twist',
    name: 'Russian Twist',
    aliases: ['seated twist', 'oblique twist', 'weighted twist'],
    bodyPart: 'core',
    equipment: 'bodyweight',
    primaryMuscles: ['core'],
    secondaryMuscles: ['shoulders'],
    difficulty: 'Beginner',
    tempo: '1-0-1-0',
    unilateral: true,
    animId: 'russian_twist',
    description: 'Seated rotational core exercise targeting obliques and anti-rotation control.',
    formCues: [
      'Lean torso back to ~45° with chest open and spine long.',
      'Rotate ribs and shoulders smoothly side-to-side — not just your hands.',
      'Keep knees calm and steady throughout each turn.',
    ],
    commonMistake: 'Avoid rounding the upper back or flailing arms without rotating the torso.',
    phaseLabels: ['ROTATE RIGHT', 'RIGHT TOUCH', 'ROTATE LEFT', 'LEFT TOUCH'],
    focusY: 0.48,
    cameraRadius: 2.9,
  },

  // =========================================================================
  // FULL BODY / CONDITIONING / CARDIO
  // =========================================================================
  {
    id: 'kettlebell_swing',
    name: 'Kettlebell Swing',
    aliases: ['kettlebell swings', 'kb swing', 'russian kettlebell swing'],
    bodyPart: 'legs',
    equipment: 'kettlebell',
    primaryMuscles: ['glutes', 'hamstrings'],
    secondaryMuscles: ['core', 'back', 'shoulders'],
    difficulty: 'Intermediate',
    tempo: 'Explosive',
    animId: 'kettlebell_swing',
    description:
      'Ballistic posterior-chain hip snap building explosive glute power and conditioning.',
    formCues: [
      'Hinge hips back cleanly as the bell passes high between the thighs.',
      'Snap hips powerfully forward to float the bell effortlessly to chest height.',
      'Keep arms relaxed like ropes — power comes from the hips, not shoulders.',
    ],
    commonMistake: 'Do not squat the weight down; keep shins nearly vertical on the hinge.',
    phaseLabels: ['HIKE BACK', 'HINGE LOAD', 'HIP SNAP', 'CHEST FLOAT'],
    focusY: 0.9,
    cameraRadius: 3.25,
  },
  {
    id: 'burpee',
    name: 'Burpee',
    aliases: ['burpees', 'full burpee'],
    bodyPart: 'cardio',
    equipment: 'bodyweight',
    primaryMuscles: ['quads', 'chest', 'core'],
    secondaryMuscles: ['shoulders', 'calves'],
    difficulty: 'Intermediate',
    tempo: 'Athletic Flow',
    animId: 'burpee',
    description:
      'High-output full-body conditioning sequence combining squat, plank, and vertical reach.',
    formCues: [
      'Squat down cleanly to plant both hands shoulder-width on the mat.',
      'Hop feet back into a strong rigid plank without sagging hips.',
      'Snap feet forward and explode tall with hands reaching skyward.',
    ],
    commonMistake: 'Keep core braced as feet jump back so the lower back never dips.',
    phaseLabels: ['PLANT & KICK BACK', 'PLANK DROP', 'SNAP FEET IN', 'JUMP REACH'],
    focusY: 0.96,
    cameraRadius: 3.95,
  },
  {
    id: 'mountain_climber',
    name: 'Mountain Climber',
    aliases: ['mountain climbers', 'plank climbers'],
    bodyPart: 'cardio',
    equipment: 'bodyweight',
    primaryMuscles: ['core'],
    secondaryMuscles: ['shoulders', 'quads'],
    difficulty: 'Beginner',
    tempo: 'Rhythmic',
    unilateral: true,
    animId: 'mountain_climber',
    description:
      'Dynamic plank knee-drive combining core stability with elevated heart-rate conditioning.',
    formCues: [
      'Stack shoulders firmly over wrists in a strong high plank.',
      'Drive one knee crisply toward your chest while keeping hips level.',
      'Alternate legs smoothly with quiet upper-body control.',
    ],
    commonMistake: 'Avoid bouncing hips high into the air as pace increases.',
    phaseLabels: ['DRIVE RIGHT KNEE', 'SWITCH QUICK', 'DRIVE LEFT KNEE', 'HOLD PLANK LINE'],
    focusY: 0.42,
    cameraRadius: 2.95,
  },
  {
    id: 'treadmill_run',
    name: 'Treadmill Run',
    aliases: ['treadmill walk', 'running', 'jogging', 'walking treadmill'],
    bodyPart: 'cardio',
    equipment: 'cardio',
    primaryMuscles: ['quads', 'calves'],
    secondaryMuscles: ['hamstrings', 'glutes', 'core'],
    difficulty: 'Beginner',
    tempo: 'Steady Cadence',
    animId: 'cardio_run',
    description: 'Aerobic running or brisk incline walking stride on the treadmill deck.',
    formCues: [
      'Run tall with a slight forward lean from the ankles, not the waist.',
      'Swing bent arms (~90°) front-to-back smoothly without crossing midline.',
      'Land lightly under your center of mass with quick, relaxed cadence.',
    ],
    commonMistake: 'Avoid overstriding with a heavy heel strike far ahead of the hips.',
    phaseLabels: ['RIGHT DRIVE', 'FLIGHT STRIDE', 'LEFT DRIVE', 'MID-STANCE'],
    focusY: 1.0,
    cameraRadius: 3.45,
    frontTheta: -0.34,
  },
  {
    id: 'stationary_bike',
    name: 'Stationary Bike',
    aliases: ['cycling', 'spin bike', 'indoor bike', 'elliptical'],
    bodyPart: 'cardio',
    equipment: 'cardio',
    primaryMuscles: ['quads'],
    secondaryMuscles: ['glutes', 'calves', 'hamstrings'],
    difficulty: 'Beginner',
    tempo: 'Steady Cadence',
    animId: 'cardio_bike',
    description: 'Low-impact cyclic cardio building leg endurance and aerobic capacity.',
    formCues: [
      'Set saddle height so knee retains a soft ~25° bend at bottom stroke.',
      'Keep shoulders relaxed, chest open, and hands light on the bars.',
      'Spin smooth full circles rather than stomping only downward.',
    ],
    commonMistake: 'Avoid rocking hips side-to-side (a sign the seat is too high).',
    phaseLabels: ['DOWNSTROKE', 'PULL THROUGH', 'RECOVERY', 'TOP DRIVE'],
    focusY: 0.92,
    cameraRadius: 3.25,
  },
  {
    id: 'rowing_machine',
    name: 'Rowing Machine',
    aliases: ['rower', 'erg', 'indoor rowing'],
    bodyPart: 'cardio',
    equipment: 'cardio',
    primaryMuscles: ['back', 'quads'],
    secondaryMuscles: ['glutes', 'biceps', 'core'],
    difficulty: 'Beginner',
    tempo: 'Drive 1 : Recover 2',
    animId: 'cardio_row',
    description:
      'Full-body cyclic ergometer stroke blending powerful leg drive with clean upper-back pull.',
    formCues: [
      'Drive in sequence: Legs push → Hips swing back → Arms pull to lower ribs.',
      'Recover in exact reverse: Arms extend → Hips hinge → Knees bend smoothly.',
      'Keep chain level and shoulders relaxed away from ears.',
    ],
    commonMistake: 'Never bend knees before your hands clear past them on the recovery.',
    phaseLabels: ['CATCH POSITION', 'LEG DRIVE', 'FINISH PULL', 'SMOOTH RECOVERY'],
    focusY: 0.72,
    cameraRadius: 3.45,
  },
  {
    id: 'jump_rope',
    name: 'Jump Rope',
    aliases: ['skipping', 'skip rope', 'double unders'],
    bodyPart: 'cardio',
    equipment: 'cardio',
    primaryMuscles: ['calves'],
    secondaryMuscles: ['quads', 'forearms', 'core'],
    difficulty: 'Beginner',
    tempo: 'Light Bounce',
    animId: 'jump_rope',
    description:
      'Rhythmic elastic plyometric cardio sharpening footwork, calves, and coordination.',
    formCues: [
      'Keep elbows close to ribs and spin the rope smoothly from the wrists.',
      'Jump only 1–2 inches off the floor, landing quietly on balls of feet.',
      'Keep gaze forward and knees softly springy on every touch.',
    ],
    commonMistake: 'Avoid swinging whole arms wide or tucking knees high on basic jumps.',
    phaseLabels: ['WRIST TURN', 'LIGHT HOP', 'SOFT LAND', 'SPRING REBOUND'],
    focusY: 1.04,
    cameraRadius: 3.65,
  },
  {
    id: 'farmer_carry',
    name: 'Farmer Carry',
    aliases: ['farmers walk', 'loaded carry', 'dumbbell carry'],
    bodyPart: 'core',
    equipment: 'dumbbells',
    primaryMuscles: ['forearms', 'core'],
    secondaryMuscles: ['shoulders', 'back', 'glutes'],
    difficulty: 'Beginner',
    tempo: 'Steady March',
    animId: 'farmer_carry',
    description: 'Loaded standing march forging iron grip, traps, and anti-tilt core bracing.',
    formCues: [
      'Stand tall with shoulders packed down and back, chest proud.',
      'Take crisp, controlled steps without letting the weights swing or pull you sideways.',
      'Keep eyes on the horizon and brace ribs steadily.',
    ],
    commonMistake: 'Avoid slouching forward or letting heavy bells bump into your thighs.',
    phaseLabels: ['RIGHT STEP', 'PACK SHOULDERS', 'LEFT STEP', 'TALL BRACE'],
    focusY: 1.0,
    cameraRadius: 3.15,
  },

  // =========================================================================
  // MOBILITY
  // =========================================================================
  {
    id: 'worlds_greatest_stretch',
    name: "World's Greatest Stretch",
    aliases: [
      "world's greatest stretch",
      'worlds greatest stretch',
      'lunge thoracic rotation',
      'mobility flow',
    ],
    bodyPart: 'mobility',
    equipment: 'bodyweight',
    primaryMuscles: ['glutes', 'hamstrings'],
    secondaryMuscles: ['back', 'shoulders', 'core'],
    difficulty: 'Beginner',
    tempo: 'Slow & Fluid',
    unilateral: true,
    animId: 'worlds_greatest_stretch',
    description:
      'All-in-one dynamic mobility sequence opening hip flexors, hamstrings, and thoracic spine.',
    formCues: [
      'Step into a deep runner’s lunge with back leg long and outside hand planted.',
      'Drop inside elbow toward the front ankle to open the hip deeply.',
      'Sweep the inside arm skyward, following your fingertips with your eyes.',
    ],
    commonMistake: 'Move slowly with full exhales rather than rushing the thoracic twist.',
    phaseLabels: ['DEEP LUNGE', 'ELBOW TO ANKLE', 'SKY ROTATION', 'HOLD & BREATHE'],
    focusY: 0.62,
    cameraRadius: 3.05,
  },
];

const BY_ID = new Map(EXERCISE_LIBRARY.map((e) => [e.id, e]));

function normalizeQuery(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’'`]/g, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getExerciseDemoById(id: string): ExerciseDemoEntry | null {
  return BY_ID.get(id) ?? null;
}

/** Generic movement/anatomy words that should not match an unrelated exercise alone. */
const GENERIC_EXERCISE_TOKENS = new Set([
  'left',
  'right',
  'single',
  'double',
  'arm',
  'leg',
  'body',
  'full',
  'upper',
  'lower',
  'weighted',
  'machine',
  'cable',
  'dumbbell',
  'barbell',
  'kettlebell',
  'band',
  'stretch',
  'rotation',
  'hold',
  'raise',
  'raises',
  'press',
  'curl',
  'row',
  'march',
  'walk',
  'flow',
]);

/**
 * Resolves a recognized exercise name (e.g. "Flat Chest Press", "Incline Dumbbell Press",
 * "Weighted Chin-Ups", "Barbell Back Squat", "DB Row") to its matching ExerciseDemoEntry,
 * or returns `null` when the name is unrecognized (P15: never show Barbell Bench Press
 * for "Swimming" or "CustomXYZ").
 */
export function findExerciseDemoByName(name: string): ExerciseDemoEntry | null {
  const q = normalizeQuery(name);
  if (!q) return null;

  // 1. Exact id, canonical name, or alias match
  for (const item of EXERCISE_LIBRARY) {
    if (normalizeQuery(item.id) === q || normalizeQuery(item.name) === q) {
      return item;
    }
    if (item.aliases.some((a) => normalizeQuery(a) === q)) {
      return item;
    }
  }

  // 2. Substring match on canonical name or alias (prefer longest match)
  let bestSub: { item: ExerciseDemoEntry; score: number } | null = null;
  for (const item of EXERCISE_LIBRARY) {
    const candidates = [item.name, ...item.aliases].map(normalizeQuery);
    for (const cand of candidates) {
      if (cand.length >= 4 && (q.includes(cand) || cand.includes(q))) {
        const score = Math.min(q.length, cand.length) * 2 - Math.abs(q.length - cand.length) * 0.2;
        if (!bestSub || score > bestSub.score) {
          bestSub = { item, score };
        }
      }
    }
  }
  if (bestSub && bestSub.score >= 5) {
    return bestSub.item;
  }

  // 3. Token overlap scoring against canonical name + aliases only (excluding
  // broad bodyPart/equipment metadata so e.g. "Neck rotation" never matches
  // "World's Greatest Stretch"). Require either >= 2 matching tokens or a
  // single distinctive non-generic movement token.
  const qTokens = q.split(' ').filter((w) => w.length > 1);
  if (qTokens.length === 0) return null;
  const qTokenSet = new Set(qTokens);
  let bestToken: {
    item: ExerciseDemoEntry;
    score: number;
    matchedCount: number;
    distinctive: boolean;
  } | null = null;

  for (const item of EXERCISE_LIBRARY) {
    const nameTokens = new Set(
      normalizeQuery(`${item.name} ${item.aliases.join(' ')}`)
        .split(' ')
        .filter((w) => w.length > 1),
    );
    let score = 0;
    let matchedCount = 0;
    let distinctive = false;
    for (const t of qTokenSet) {
      const singular = t.endsWith('s') && t.length > 3 ? t.slice(0, -1) : null;
      if (nameTokens.has(t) || (singular && nameTokens.has(singular))) {
        const isGeneric =
          GENERIC_EXERCISE_TOKENS.has(t) ||
          (singular ? GENERIC_EXERCISE_TOKENS.has(singular) : false);
        score += isGeneric ? 2 : 4;
        matchedCount += 1;
        if (!isGeneric) distinctive = true;
      }
    }
    const qualifies =
      distinctive &&
      matchedCount >= 1 &&
      (qTokenSet.size === 1 || matchedCount >= 2 || score >= 4) &&
      matchedCount / qTokenSet.size >= 0.4;
    if (qualifies && (!bestToken || score > bestToken.score)) {
      bestToken = { item, score, matchedCount, distinctive };
    }
  }

  return bestToken?.item ?? null;
}

/**
 * Backwards-compatible resolver that returns the closest library entry (or
 * the default first entry when unmatched). UI surfaces that display form cues
 * should prefer `findExerciseDemoByName` so unrecognized custom movements do
 * not receive unrelated coaching instructions.
 */
export function resolveExerciseDemoByName(name: string): ExerciseDemoEntry {
  return findExerciseDemoByName(name) ?? EXERCISE_LIBRARY[0];
}

/** Infer a sensible default workout modality from an exercise name (P14). */
export function inferExerciseModality(name: string): WorkoutModality {
  const q = normalizeQuery(name);
  if (
    /\b(plank|hold|stretch|mobility|yoga|hang|wall sit|jump rope|run|running|jog|sprint|row erg|bike|cycling|swim|swimming|walk|walking)\b/.test(
      q,
    )
  ) {
    return 'timed';
  }
  const matched = findExerciseDemoByName(name);
  if (matched) {
    if (matched.bodyPart === 'cardio' || matched.bodyPart === 'mobility') return 'timed';
    if (matched.equipment === 'bodyweight') return 'bodyweight';
  }
  if (
    /\b(push ups?|pushups?|pull ups?|pullups?|chin ups?|chinups?|burpees?|crunch(?:es)?|sit ups?|situps?|dips?|glute bridges?|mountain climbers?|bodyweight)\b/.test(
      q,
    )
  ) {
    return 'bodyweight';
  }
  return 'weighted_strength';
}

export function filterExerciseLibrary(options: {
  query?: string;
  bodyPart?: 'all' | BodyPartCategory;
}): ExerciseDemoEntry[] {
  const q = normalizeQuery(options.query ?? '');
  const bp = options.bodyPart ?? 'all';
  return EXERCISE_LIBRARY.filter((item) => {
    if (bp !== 'all' && item.bodyPart !== bp) return false;
    if (!q) return true;
    const hay = normalizeQuery(
      `${item.name} ${item.aliases.join(' ')} ${item.bodyPart} ${item.equipment} ${item.primaryMuscles.join(' ')} ${item.secondaryMuscles.join(' ')}`,
    );
    return q.split(' ').every((token) => hay.includes(token));
  });
}
