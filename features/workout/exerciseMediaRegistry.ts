/**
 * Canonical exercise visual media registry (M2 Task 5.3).
 *
 * Maps exactly 36 core built-in exercises from `exerciseCatalog.ts` to their
 * original two-pose technical diagrams served lazily from `/media/exercises/`
 * (runtime-cached by `public/sw.js`; zero base64 in JS bundles).
 *
 * Seven built-in exercises (`builtin_incline_push_up`, `builtin_assisted_pull_up`,
 * `builtin_single_leg_calf_raise`, `builtin_treadmill_walk`, `builtin_elliptical`,
 * `builtin_jump_rope`, `builtin_farmer_carry`) and all user-created custom
 * exercises intentionally return `null` so the UI exercises its honest
 * text + icon fallback.
 */

export type ExerciseMediaEntry = {
  id: string;
  /** Public WebP path when generated on disk, or null when pending upstream backfill (zero 404s). */
  uri: string | null;
  alt: string;
  techniqueCues: readonly string[];
};

const GENERATED_EXERCISE_DIAGRAM_IDS = new Set<string>([
  'builtin_barbell_bench_press',
  'builtin_dumbbell_bench_press',
  'builtin_push_up',
  'builtin_barbell_row',
  'builtin_lat_pulldown',
  'builtin_pull_up',
  'builtin_single_arm_dumbbell_row',
  'builtin_overhead_press',
  'builtin_dumbbell_shoulder_press',
  'builtin_lateral_raise',
  'builtin_face_pull',
  'builtin_barbell_curl',
  'builtin_dumbbell_curl',
  'builtin_hammer_curl',
  'builtin_triceps_pushdown',
  'builtin_dips',
  'builtin_back_squat',
  'builtin_front_squat',
  'builtin_leg_press',
  'builtin_walking_lunge',
  'builtin_bulgarian_split_squat',
  'builtin_romanian_deadlift',
  'builtin_lying_leg_curl',
  'builtin_hip_thrust',
  'builtin_glute_bridge',
  'builtin_calf_raise',
  'builtin_plank',
  'builtin_side_plank',
  'builtin_dead_bug',
  'builtin_hanging_knee_raise',
  'builtin_burpee',
  'builtin_mountain_climber',
  'builtin_treadmill_run',
  'builtin_stationary_bike',
  'builtin_rowing_machine',
  'builtin_kettlebell_swing',
]);

function exerciseDiagramUri(id: string): string | null {
  return GENERATED_EXERCISE_DIAGRAM_IDS.has(id) ? `/media/exercises/${id}.webp` : null;
}

const EXERCISE_MEDIA_ENTRIES: readonly ExerciseMediaEntry[] = [
  // Push / Chest (3)
  {
    id: 'builtin_barbell_bench_press',
    uri: '/media/exercises/builtin_barbell_bench_press.webp',
    alt: 'Two-pose diagram of Barbell Bench Press showing lockout at top and controlled touch at mid-chest.',
    techniqueCues: [
      'Retract shoulder blades into the bench with feet planted firmly.',
      'Lower the bar under control to mid-chest, keeping elbows ~45° from torso.',
      'Press smoothly back to stacked wrists over shoulders.',
    ],
  },
  {
    id: 'builtin_dumbbell_bench_press',
    uri: '/media/exercises/builtin_dumbbell_bench_press.webp',
    alt: 'Two-pose diagram of Dumbbell Bench Press showing start at chest level and press to top.',
    techniqueCues: [
      'Keep wrists stacked over elbows with a slight 45° elbow tuck.',
      'Lower dumbbells until upper arms reach roughly parallel with the torso.',
      'Drive upward along a slight inward arc without clanking bells.',
    ],
  },
  {
    id: 'builtin_push_up',
    uri: '/media/exercises/builtin_push_up.webp',
    alt: 'Two-pose diagram of Push-up showing high plank start and lowered chest-near-floor finish.',
    techniqueCues: [
      'Brace core and glutes so head, hips, and heels form a straight line.',
      'Lower chest toward the floor with elbows angled ~45° back.',
      'Press through full palms to lock out without sagging the lower back.',
    ],
  },

  // Pull / Back (4)
  {
    id: 'builtin_barbell_row',
    uri: '/media/exercises/builtin_barbell_row.webp',
    alt: 'Two-pose diagram of Barbell Row showing hinged start and bar pulled to lower ribs.',
    techniqueCues: [
      'Hinge at the hips with a flat neutral spine and soft knees.',
      'Pull the bar toward the lower ribs while squeezing shoulder blades together.',
      'Lower under control without jerking the torso upright.',
    ],
  },
  {
    id: 'builtin_lat_pulldown',
    uri: '/media/exercises/builtin_lat_pulldown.webp',
    alt: 'Two-pose diagram of Lat Pulldown showing overhead reach and bar pulled to upper chest.',
    techniqueCues: [
      'Grip slightly wider than shoulders and brace thighs under the pad.',
      'Drive elbows down and back to bring the bar to the upper chest.',
      'Control the return to a full overhead stretch without shrugging.',
    ],
  },
  {
    id: 'builtin_pull_up',
    uri: '/media/exercises/builtin_pull_up.webp',
    alt: 'Two-pose diagram of Pull-up showing dead hang start and chin above bar finish.',
    techniqueCues: [
      'Start from a controlled hang with shoulders engaged, not slumped.',
      'Pull chest toward the bar by driving elbows down toward your ribs.',
      'Lower smoothly to full arm extension before the next rep.',
    ],
  },
  {
    id: 'builtin_single_arm_dumbbell_row',
    uri: '/media/exercises/builtin_single_arm_dumbbell_row.webp',
    alt: 'Two-pose diagram of Single-arm Dumbbell Row supported on a bench.',
    techniqueCues: [
      'Brace one hand and knee on a bench with a flat, square torso.',
      'Row the dumbbell toward your hip pocket rather than straight up to the shoulder.',
      'Pause briefly at the top and lower smoothly without twisting.',
    ],
  },

  // Shoulders (4)
  {
    id: 'builtin_overhead_press',
    uri: '/media/exercises/builtin_overhead_press.webp',
    alt: 'Two-pose diagram of Standing Barbell Overhead Press from collarbones to overhead lockout.',
    techniqueCues: [
      'Brace core and glutes; start with bar resting across front delts.',
      'Press straight upward, clearing the chin and finishing over midfoot.',
      'Avoid leaning back excessively at lockout.',
    ],
  },
  {
    id: 'builtin_dumbbell_shoulder_press',
    uri: '/media/exercises/builtin_dumbbell_shoulder_press.webp',
    alt: 'Two-pose diagram of Dumbbell Shoulder Press from ear level to overhead extension.',
    techniqueCues: [
      'Hold dumbbells slightly in front of the shoulders in the scapular plane.',
      'Press overhead smoothly without shrugging your traps.',
      'Lower under control back to roughly ear height.',
    ],
  },
  {
    id: 'builtin_lateral_raise',
    uri: '/media/exercises/builtin_lateral_raise.webp',
    alt: 'Two-pose diagram of Dumbbell Lateral Raise from sides to shoulder-height abduction.',
    techniqueCues: [
      'Keep a soft bend in the elbows and lead slightly with the elbows.',
      'Raise dumbbells out to shoulder height without swinging the torso.',
      'Lower slowly to maintain tension on the side delts.',
    ],
  },
  {
    id: 'builtin_face_pull',
    uri: '/media/exercises/builtin_face_pull.webp',
    alt: 'Two-pose diagram of Cable Face Pull pulling rope toward forehead with external rotation.',
    techniqueCues: [
      'Set cable at upper-chest or eye height and step back into a balanced stance.',
      'Pull the rope toward your forehead while rotating wrists back.',
      'Squeeze rear delts and upper back for a beat before extending.',
    ],
  },

  // Arms (5)
  {
    id: 'builtin_barbell_curl',
    uri: '/media/exercises/builtin_barbell_curl.webp',
    alt: 'Two-pose diagram of Barbell Curl from extended arms to flexed biceps at chest.',
    techniqueCues: [
      'Keep elbows tucked softly beside your ribs throughout the rep.',
      'Curl smoothly without rocking the hips or shrugging shoulders.',
      'Lower all the way down under control.',
    ],
  },
  {
    id: 'builtin_dumbbell_curl',
    uri: '/media/exercises/builtin_dumbbell_curl.webp',
    alt: 'Two-pose diagram of Dumbbell Curl from neutral hang to supinated peak contraction.',
    techniqueCues: [
      'Keep upper arms steady at your sides.',
      'Rotate palms upward as you curl toward the front of the shoulders.',
      'Control the eccentric lowering back to full extension.',
    ],
  },
  {
    id: 'builtin_hammer_curl',
    uri: '/media/exercises/builtin_hammer_curl.webp',
    alt: 'Two-pose diagram of Hammer Curl maintaining a neutral thumbs-up grip.',
    techniqueCues: [
      'Keep palms facing each other (neutral grip) from bottom to top.',
      'Pivot only at the elbows without swinging the torso.',
      'Lower smoothly to full arm extension.',
    ],
  },
  {
    id: 'builtin_triceps_pushdown',
    uri: '/media/exercises/builtin_triceps_pushdown.webp',
    alt: 'Two-pose diagram of Cable Triceps Pushdown from 90-degree bend to full elbow extension.',
    techniqueCues: [
      'Pin elbows comfortably near your sides with a slight forward lean.',
      'Extend forearms fully downward and squeeze the triceps at lockout.',
      'Return only to ~90° elbow bend so shoulders stay quiet.',
    ],
  },
  {
    id: 'builtin_dips',
    uri: '/media/exercises/builtin_dips.webp',
    alt: 'Two-pose diagram of Parallel Bar Dips from straight-arm support to bent-elbow bottom.',
    techniqueCues: [
      'Depress shoulders away from ears at the top support position.',
      'Lower under control until upper arms reach roughly parallel.',
      'Press back to lockout while keeping core braced.',
    ],
  },

  // Quads / Glutes / Hamstrings / Calves (10)
  {
    id: 'builtin_back_squat',
    uri: '/media/exercises/builtin_back_squat.webp',
    alt: 'Two-pose diagram of Barbell Back Squat from tall standing start to parallel squat bottom.',
    techniqueCues: [
      'Brace core, keep chest tall, and balance bar weight over midfoot.',
      'Sit hips back and down until thighs reach at least parallel, knees tracking over toes.',
      'Drive evenly through whole feet back to standing.',
    ],
  },
  {
    id: 'builtin_front_squat',
    uri: '/media/exercises/builtin_front_squat.webp',
    alt: 'Two-pose diagram of Barbell Front Squat with front-rack elbows high.',
    techniqueCues: [
      'Rest bar across front delts with elbows lifted high.',
      'Descend with an upright torso as knees travel smoothly forward over toes.',
      'Drive elbows up as you stand to keep the bar from rolling forward.',
    ],
  },
  {
    id: 'builtin_leg_press',
    uri: '/media/exercises/builtin_leg_press.webp',
    alt: 'Two-pose diagram of Seated Leg Press from extended knees to controlled flexed depth.',
    techniqueCues: [
      'Keep lower back and hips pressed flat against the seat pad.',
      'Lower the sled smoothly until knees reach ~90° without hips curling up.',
      'Press through midfoot without violently snapping knees into lockout.',
    ],
  },
  {
    id: 'builtin_walking_lunge',
    uri: '/media/exercises/builtin_walking_lunge.webp',
    alt: 'Two-pose diagram of Dumbbell Walking Lunge showing upright stride and 90/90 knee bend.',
    techniqueCues: [
      'Take a controlled step forward with torso tall and core braced.',
      'Lower the back knee gently toward the floor with front shin near vertical.',
      'Drive through the front heel to step cleanly into the next stride.',
    ],
  },
  {
    id: 'builtin_bulgarian_split_squat',
    uri: '/media/exercises/builtin_bulgarian_split_squat.webp',
    alt: 'Two-pose diagram of Bulgarian Split Squat with rear foot elevated on a bench.',
    techniqueCues: [
      'Place rear laces lightly on the bench and keep most weight on the front foot.',
      'Drop hips straight down with a slight natural torso lean.',
      'Drive through the front midfoot to return to standing.',
    ],
  },
  {
    id: 'builtin_romanian_deadlift',
    uri: '/media/exercises/builtin_romanian_deadlift.webp',
    alt: 'Two-pose diagram of Romanian Deadlift showing tall start and hip-hinge stretch.',
    techniqueCues: [
      'Keep a soft knee bend and push hips straight back with a flat spine.',
      'Keep the bar skimming close to your thighs and shins.',
      'Stop once hamstrings feel a firm stretch, then drive hips forward.',
    ],
  },
  {
    id: 'builtin_lying_leg_curl',
    uri: '/media/exercises/builtin_lying_leg_curl.webp',
    alt: 'Two-pose diagram of Lying Leg Curl from straight legs to flexed hamstrings.',
    techniqueCues: [
      'Keep hips pressed down into the pad throughout the curl.',
      'Curl the roller smoothly toward glutes with controlled tempo.',
      'Lower slowly back to a near-full extension without hyperextending knees.',
    ],
  },
  {
    id: 'builtin_hip_thrust',
    uri: '/media/exercises/builtin_hip_thrust.webp',
    alt: 'Two-pose diagram of Barbell Hip Thrust from lowered hips to full glute bridge lockout.',
    techniqueCues: [
      'Anchor upper back across the bench and plant shins vertical at the top.',
      'Drive through heels to extend hips until torso is parallel with the floor.',
      'Keep chin lightly tucked and ribs down to avoid arching the lower back.',
    ],
  },
  {
    id: 'builtin_glute_bridge',
    uri: '/media/exercises/builtin_glute_bridge.webp',
    alt: 'Two-pose diagram of Floor Glute Bridge from supine start to elevated hip bridge.',
    techniqueCues: [
      'Lie flat with knees bent and heels close to glutes.',
      'Squeeze glutes to lift hips until shoulders, hips, and knees align.',
      'Pause briefly at the top and lower smoothly with control.',
    ],
  },
  {
    id: 'builtin_calf_raise',
    uri: '/media/exercises/builtin_calf_raise.webp',
    alt: 'Two-pose diagram of Standing Calf Raise from heel-dropped stretch to high tiptoe peak.',
    techniqueCues: [
      'Lower heels slowly into a full stretch at the bottom.',
      'Press smoothly onto the balls of your feet and pause briefly at peak height.',
      'Avoid bouncing at the bottom of each rep.',
    ],
  },

  // Core / Full-body / Cardio (10)
  {
    id: 'builtin_plank',
    uri: '/media/exercises/builtin_plank.webp',
    alt: 'Two-pose diagram of Forearm Plank showing proper setup and braced straight-line hold.',
    techniqueCues: [
      'Stack elbows directly beneath shoulders and brace abs and glutes.',
      'Maintain a straight line from ears to ankles without hips sagging.',
      'Breathe steadily through the nose while holding tension.',
    ],
  },
  {
    id: 'builtin_side_plank',
    uri: '/media/exercises/builtin_side_plank.webp',
    alt: 'Two-pose diagram of Side Plank showing grounded forearm and elevated straight-line hip hold.',
    techniqueCues: [
      'Align bottom elbow directly under the shoulder and stack feet.',
      'Lift hips so body forms a straight diagonal line.',
      'Keep top shoulder open rather than rolling forward.',
    ],
  },
  {
    id: 'builtin_dead_bug',
    uri: '/media/exercises/builtin_dead_bug.webp',
    alt: 'Two-pose diagram of Dead Bug showing tabletop start and opposite arm-leg extension.',
    techniqueCues: [
      'Press lower back gently into the floor throughout the entire movement.',
      'Extend opposite arm and leg slowly while exhaling.',
      'Return to tabletop before switching sides.',
    ],
  },
  {
    id: 'builtin_hanging_knee_raise',
    uri: '/media/exercises/builtin_hanging_knee_raise.webp',
    alt: 'Two-pose diagram of Hanging Knee Raise from controlled hang to tucked knees.',
    techniqueCues: [
      'Engage shoulders slightly from the hang to stop swinging.',
      'Curl pelvis upward as you bring knees toward your chest.',
      'Lower legs smoothly without letting momentum take over.',
    ],
  },
  {
    id: 'builtin_burpee',
    uri: '/media/exercises/builtin_burpee.webp',
    alt: 'Two-pose diagram of Burpee showing plank floor phase and vertical jump finish.',
    techniqueCues: [
      'Step or hop feet cleanly into a braced plank with hands under shoulders.',
      'Pop feet forward under hips and land softly on midfoot.',
      'Jump vertically with arms overhead and reset smoothly.',
    ],
  },
  {
    id: 'builtin_mountain_climber',
    uri: '/media/exercises/builtin_mountain_climber.webp',
    alt: 'Two-pose diagram of Mountain Climber showing alternating knee drives in high plank.',
    techniqueCues: [
      'Keep shoulders stacked over wrists and hips level.',
      'Drive one knee briskly toward chest while keeping core braced.',
      'Alternate smoothly without letting hips bounce upward.',
    ],
  },
  {
    id: 'builtin_treadmill_run',
    uri: '/media/exercises/builtin_treadmill_run.webp',
    alt: 'Two-pose diagram of Treadmill Run showing tall posture and midfoot stride.',
    techniqueCues: [
      'Keep posture tall with relaxed shoulders and bent elbows swinging fore-aft.',
      'Land softly under your center of mass rather than overstriding.',
      'Maintain steady rhythmic breathing.',
    ],
  },
  {
    id: 'builtin_stationary_bike',
    uri: '/media/exercises/builtin_stationary_bike.webp',
    alt: 'Two-pose diagram of Stationary Bike showing seated cycling posture and pedal stroke.',
    techniqueCues: [
      'Set saddle height so the knee has a slight 25–30° bend at the bottom.',
      'Keep hands light on the bars with relaxed shoulders and neutral back.',
      'Pedal in smooth circles at your target cadence.',
    ],
  },
  {
    id: 'builtin_rowing_machine',
    uri: '/media/exercises/builtin_rowing_machine.webp',
    alt: 'Two-pose diagram of Rowing Machine showing catch start and strong lean-back finish.',
    techniqueCues: [
      'Drive in sequence: legs first, then slight hip hinge, then arms to lower ribs.',
      'Recover in reverse: arms away, hinge forward, then bend knees.',
      'Keep wrists flat and stroke rhythm smooth.',
    ],
  },
  {
    id: 'builtin_kettlebell_swing',
    uri: '/media/exercises/builtin_kettlebell_swing.webp',
    alt: 'Two-pose diagram of Kettlebell Swing from hip-hinge hike to crisp chest-height float.',
    techniqueCues: [
      'Hinge at the hips (not a deep squat) with a flat neutral back.',
      'Snap hips forward explosively to float the bell to chest height.',
      'Let arms act as straps; brace core and glutes at the top.',
    ],
  },
] as const;

const RESOLVED_EXERCISE_MEDIA_ENTRIES: readonly ExerciseMediaEntry[] = EXERCISE_MEDIA_ENTRIES.map(
  (entry) => ({
    ...entry,
    uri: exerciseDiagramUri(entry.id),
  }),
);

const EXERCISE_MEDIA_BY_ID = new Map<string, ExerciseMediaEntry>(
  RESOLVED_EXERCISE_MEDIA_ENTRIES.map((entry) => [entry.id, entry]),
);

/** All 36 canonical core built-in exercise IDs registered for instructional media & cues. */
export const ILLUSTRATED_EXERCISE_IDS: readonly string[] = RESOLVED_EXERCISE_MEDIA_ENTRIES.map(
  (e) => e.id,
);

/**
 * Look up bundled instructional media for an exercise by canonical catalog ID.
 * Returns `null` for the 7 intentionally unillustrated built-in exercises and
 * all custom/free-text exercises so UI renders its honest generic fallback.
 */
export function getExerciseMedia(
  catalogExerciseId: string | null | undefined,
): ExerciseMediaEntry | null {
  if (!catalogExerciseId) return null;
  return EXERCISE_MEDIA_BY_ID.get(catalogExerciseId) ?? null;
}

export function listExerciseMediaEntries(): readonly ExerciseMediaEntry[] {
  return RESOLVED_EXERCISE_MEDIA_ENTRIES;
}
