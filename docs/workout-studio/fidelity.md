# M6 reference fidelity — 777c9528

**181 historical `reference_correlation` warnings: 180 shipped, one rejected. None cleared by automation.** These are review priorities, not 181 proven animation bugs. The diagnostic decoded all 253 manifest ranges (byte-equal to M6) and three rejected V2 candidates separately. Of these, 227 shipped and two rejected had video-lane pose bundles. No V1 animation was measured. Fold warnings alone don't count.

From `tools/motion-pipeline` with NumPy and SciPy:

```sh
python -B -m unittest compiler.fidelity_test
python -B -m compiler.fidelity
python -B -m compiler.fidelity --cache-root PATH push_up kettlebell_halo
```

The cache root must contain `qa/m6/qa_gate_report.json`, `m6_cache/` and `poses/`. JSON goes to stdout; `warningCounts` filters the historical cohort. Look up `exercises[animId]` for clip source, SHA-256s, frame/time interval, missing RTM matches, joint measurements and flags. Mismatched historical records or changed packed bytes are errors, not retests. Hashes identify inputs read now; historical metadata does not authenticate the original video, bundle or rejected bytes.

## What to check

The old score maximized correlation of averaged wrist and knee height against image Y. Opposite limbs can cancel; missing RTMPose matches became zeros (4,028/8,944 cycle frames across 159 warned IDs). This can distort the score, **not** explain it away. The new check uses cached MediaPipe 3D landmarks, also a compiler input, not independent ground truth.

- Compare bilateral shoulder, elbow, hip and knee interior angles from decoded keys against the actual timestamp span. Require visibility ≥0.5 at all three landmarks for ≥8 frames and ≥70% coverage, with no gap >20% of the cycle. No zero filling. In 145 warnings at least one joint was insufficient; 10 windows differed from nominal duration by >10%.
- Flag differences of ≥20° in 5th–95th percentile range or ≥25° in median. Where both ranges reach 10°, interpolate clip angles at visible timestamps and maximize mean Pearson r over **one** circular key shift for all joints. `commonLag` adds cycles to reference phase to sample the clip. Below 0.75 after alignment: timing if that joint alone can reach 0.75, shape otherwise. These are triage thresholds, not validated tolerances.
- Verify the exact video, full cycle, side and setup before changing a clip. Re-select incomplete or occluded intervals. Compare full-speed and scrubbed motion from multiple angles; angles alone miss direction, axial twist, root path, grip and contact. Even high r can mask offsets; even a large angle difference can reflect a different stance or tracking error.

## Dispositions by animId

**Keep rejected (1).** `kettlebell_halo` was not in a pack. M6 r=0.622; candidate SHA-256 starts `227c3fe3fcfc`. Frames 427–551 (17.7917–22.9583 s): right shoulder range 149° reference vs 44° candidate; 41/63 RTM matches missing, neither elbow sufficiently visible. Recheck the orbit against video; head/forearm and bell/forearm penetration and contact drift remain blockers. This says nothing about shipped V1 form.

**Review timing or shape only (2).** `cable_bicep_curl`: left elbow r=0.855 but right hip −0.550 (0.813 independently); verify torso sway, a small signal. `tate_press`: only right shoulder measurable, best r=0.415; verify elbow path in a clearer view.

**Insufficient evidence (15).** Re-select or inspect manually; no joint qualified for timing in the first two groups. No discrepancy above threshold in a subset is not a match.

- No measurable joint: `barbell_curl`, `cable_kneeling_crunch`, `hammer_curl`, `hanging_leg_raise`, `high_cable_bicep_curl`, `jump_rope`, `nordic_hamstring_curl`, `pike_push_up`, `reverse_barbell_curl`, `seated_barbell_overhead_press`.
- Low motion only: `incline_dumbbell_curl`, `stir_the_pot`.
- Partial agreement only: `cardio_bike`, `hollow_body`, `pallof_press`.

**Review range or posture (163).** Start at the largest flagged absolute difference per ID, not necessarily the primary mover. Signed degrees = clip minus reference; `R` range (negative short, positive excess), `M` median offset. Joint S/E/H/K = shoulder/elbow/hip/knee, l/r = side. `?` marks 144 with additional uncertainty: any joint endpoint missing or unscored, endpoint difference ≥20°, timestamp gap >1.5× median step, or span mismatch >10%. The other 19 still require visual confirmation.

```text
arms (22)
bayesian_cable_curl Hr:R-73?  behind_back_wrist_curl El:M+29?  bench_dip Kr:M+109?
concentration_curl El:R-63?  cross_body_hammer_curl El:R+96  decline_skull_crusher Sr:M-31?
drag_curl Sl:M-26?  dumbbell_curl Er:R+24?  dumbbell_skull_crusher El:M-59?  ez_bar_curl Er:R+52?
overhead_cable_triceps_extension Sl:M+105?  overhead_triceps_ext Sl:M+131?  preacher_curl El:M+59?
reverse_wrist_curl Kr:M+34?  seated_wrist_curl Kr:M+43  single_arm_cable_pushdown El:R-63?
spider_curl Sl:R-100?  straight_bar_triceps_pushdown El:R+26?  towel_hang El:R+76?
triceps_kickback Er:R-44?  triceps_pushdown El:M-38?  zottman_curl Er:R+26?

back (22)
archer_pull_up Sl:R-40?  barbell_row Er:R+50?  barbell_shrug Hl:R-48?  cable_row Kr:M+36?
chest_supported_db_row El:R+26?  close_grip_lat_pulldown Hl:M-38?  dead_hang Sr:R-114?
dumbbell_shrug El:M+29?  inverted_row Er:M-69?  meadows_row Kr:R-59  neutral_grip_pull_up Sr:R-80?
pendlay_row Sr:M-60?  rack_pull Hl:M+58?  ring_row Sl:R-28?  scapular_pull_up Sr:M+145?
seal_row El:R+89?  single_arm_db_row Er:R+33?  single_arm_lat_pulldown Hr:M+50?
single_arm_standing_cable_row Kr:M+56?  straight_arm_pulldown Er:M-41?  wide_grip_cable_row Kr:M+70?
yates_row Hr:M-71

cardio (13)
assault_air_bike El:M-50?  battle_rope_waves Sl:R-56?  box_jump Kr:R+64  broad_jump Hr:M+100?
kettlebell_clean_and_press Hr:R-59?  kettlebell_snatch Kr:M+85  kettlebell_windmill El:R+75
mountain_climber Kl:R+103?  power_clean Kr:M+96?  skater_hop Er:M-96?  sled_push Kl:M+51?
split_jump_lunge El:M-96?  turkish_get_up Sl:M-125?

chest (15)
archer_push_up El:M-41?  cable_crossover El:M-66?  decline_dumbbell_fly Er:M-71?
decline_push_up Sl:R-52?  dumbbell_chest_fly Er:M-43?  dumbbell_floor_press Er:R+75?
dumbbell_pullover Sr:M+50?  incline_dumbbell_fly Sl:M-97?  incline_push_up Sl:R-51?
low_to_high_cable_fly El:M-68?  plyo_clap_push_up Kl:M-56?  push_up Sr:R-43?  ring_push_up El:M-79?
single_arm_cable_chest_press El:R-27?  svend_press Er:R-23?

core (21)
ab_wheel_rollout Sl:R-40?  bicycle_crunch Sr:R+29?  bird_dog Kl:R-85?
cable_woodchopper_high_low Kl:M+28?  captains_chair_leg_raise Hl:M-57?  crunch Sr:R+32?
dead_bug Sl:R+59?  decline_sit_up El:R-41?  dragon_flag Sl:M+76?  farmer_carry Kr:R+69
flutter_kicks Kl:R+54?  hanging_windshield_wiper Hr:R-92?  l_sit_hold Kr:M+102?
landmine_rotation Sr:R-59?  lying_leg_raise El:M-42?  plank_shoulder_tap Kl:M-37?
russian_twist Er:M+41?  side_plank Er:R+41?  suitcase_carry Hl:R+48  swiss_ball_pike Kr:M-68?
trx_body_saw Kr:M-62?

legs (31)
back_squat Hl:R+70?  banded_clamshell Sl:M-102  barbell_good_morning Er:M-76?
bodyweight_squat Er:M-101?  box_squat Sr:M+97?  bulgarian_split_squat Kr:R+77?
cable_glute_kickback Er:M-65?  cable_pull_through El:M+28?  calf_raise El:M+84?
curtsy_lunge Hr:R-71?  dumbbell_rdl Hr:R+55?  front_squat Kl:R+91?  glute_bridge El:M+61?
glute_ham_raise El:M-60?  hip_thrust Kr:M-73?  landmine_squat Er:M-84?  lunge El:M+76
pendulum_sissy_squat Sr:R-77?  pistol_squat El:M-77?  reverse_lunge Hr:R-76?
single_leg_calf_raise El:M+81?  single_leg_glute_bridge Hr:R-65?  single_leg_rdl Hl:M-34?
step_up Hl:M-78?  stiff_leg_deadlift Sr:R-59  sumo_deadlift Er:R-60?  sumo_squat Er:M+25
swiss_ball_leg_curl Sr:M-31?  tibialis_raise Kr:M+87?  trap_bar_deadlift Er:M+57?  wall_sit Kl:R+75?

mobility (24)
band_dislocate El:M-51?  band_pull_apart El:M+68?  cat_cow El:M-36?
childs_pose_lat_stretch Sr:M-83?  cobra_stretch El:R+127?  cossack_squat_shift El:R+34?
crab_reach Hr:R-28?  deep_squat_pry Sl:R-58?  downward_dog_pedal El:M-39?
figure_four_glute_stretch Er:R-31?  frog_groin_stretch El:M-87?  half_kneeling_hip_flexor Kr:M+57?
hamstring_inchworm Kl:M+37?  jefferson_curl Hr:M-76  knee_to_wall_ankle Kl:M-97
ninety_ninety_hip_switch Hl:M-75?  open_book_rotation Sl:R+52?  pigeon_stretch Sl:M-33?
prone_ytwl_raises El:R-59?  scorpion_twist Hr:M+68?  thoracic_foam_roll Sr:M-90?
thread_the_needle Er:R+23?  wall_angels El:M-81?  wrist_mobility_rock Sl:M-43?

shoulders (15)
barbell_upright_row Er:R+72?  bent_over_rear_delt_fly Er:R+35?  bottoms_up_kb_press Sr:R+74?
cable_front_raise Er:R+44  cable_lateral_raise Er:R+59  cuban_press El:M-82?
dumbbell_front_raise Kr:M+27?  face_pull Sl:R-98?  half_kneeling_landmine_press Er:R+54?
handstand_push_up El:M-49?  incline_y_raise Er:M-57?  plate_front_raise El:M-62?  push_press Sl:R-44
seated_db_lateral_raise Sl:M-26?  z_press Sl:M-55
```
