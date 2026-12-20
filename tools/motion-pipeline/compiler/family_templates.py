"""
Movement-Family Templates, Cycle-Unit Semantics, Cadence Bounds, Grip Profiles,
and Equipment Binding Rules for all 256 Super Habits Exercises.
"""

from __future__ import annotations

import math
from typing import Any

# Cycle units matching SPEC.md §4.5
CYCLE_UNITS = (
    "stride_pair",
    "crank_rev",
    "bilateral_rep",
    "unilateral_rep",
    "isometric_breath",
    "multi_stage_complex",
)

# Modality-specific cadence bounds [min_s, max_s] matching SPEC.md §4.5 & methodology-research.md
CADENCE_BOUNDS_BY_UNIT: dict[str, tuple[float, float]] = {
    "stride_pair": (0.58, 1.45),
    "crank_rev": (0.55, 1.15),
    "bilateral_rep": (1.40, 5.00),
    "unilateral_rep": (1.50, 7.50),
    "isometric_breath": (2.00, 6.00),
    "multi_stage_complex": (2.00, 13.00),
}

# Specific tighter overrides for fast cardio / plyo / complex moves
CADENCE_OVERRIDES: dict[str, tuple[float, float]] = {
    "cardio_run": (0.65, 0.90),
    "incline_treadmill_walk": (0.80, 1.50),
    "mountain_climber": (0.85, 1.15),
    "high_knees": (0.55, 1.10),
    "cardio_bike": (0.58, 1.05),
    "assault_air_bike": (0.58, 1.10),
    "jump_rope": (0.40, 0.85),
    "jumping_jack": (0.68, 1.35),
    "skater_hop": (0.80, 1.80),
    "battle_rope_waves": (0.45, 1.20),
    "burpee": (2.00, 4.80),
    "turkish_get_up": (6.00, 11.00),
    "worlds_greatest_stretch": (3.00, 7.50),
    "box_jump": (1.50, 3.60),
    "broad_jump": (1.50, 3.60),
    "barbell_thruster": (1.80, 3.80),
    "power_clean": (1.80, 3.80),
    "kettlebell_clean_and_press": (2.20, 4.80),
    "kettlebell_snatch": (1.40, 3.20),
    "medicine_ball_slam": (1.40, 3.20),
    "cardio_row": (1.40, 3.20),
    "ski_erg": (1.20, 2.80),
    "farmer_carry": (0.85, 1.60),
    "suitcase_carry": (0.85, 1.60),
    "sled_push": (0.90, 1.80),
}

# Surface heights (meters in glTF Y-up) matching equipmentInteraction.ts
SURFACE_HEIGHTS_M: dict[str, float] = {
    "floor": 0.0,
    "mat": 0.024,
    "treadmill": 0.111,
    "flatBench": 0.440,
    "flatBench_elevated": 0.680,
    "inclineBench": 0.439,
    "declineBench": 0.480,
    "preacherBench": 0.506,
    "plyoBox": 0.510,
    "calfBlock": 0.140,
    "romanChair": 0.740,
    "captainsChair": 1.390,
    "machine_seat": 0.470,
    "studioWall": 0.0,
}

# Lane 2 CC0/CC-BY MoCap mappings for high-speed locomotion / plyometrics
MOCAP_LANE2_SOURCES: dict[str, dict[str, str]] = {
    "cardio_run": {
        "kind": "accad_bvh",
        "file": "accad/Male1/Male1_C03_Run.bvh",
        "license": "ACCAD (CC BY 3.0)",
    },
    "incline_treadmill_walk": {
        "kind": "accad_bvh",
        "file": "accad/Male1/Male1_B3_Walk.bvh",
        "license": "ACCAD (CC BY 3.0)",
    },
    "high_knees": {
        "kind": "accad_bvh",
        "file": "accad/Male1/Male1_C03_Run.bvh",
        "license": "ACCAD (CC BY 3.0)",
    },
}

# Heavily occluded supine / enclosed machine moves that use Lane 3 equipment-coupled hybrid
LANE3_HYBRID_ANIMS: set[str] = {
    "flat_barbell_bench",
    "flat_dumbbell_bench",
    "incline_barbell_press",
    "incline_dumbbell_press",
    "decline_barbell_bench_press",
    "decline_dumbbell_press",
    "close_grip_bench_press",
    "spoto_press",
    "leg_press",
    "hack_squat",
    "lying_leg_curl",
    "seated_leg_curl",
    "leg_extension",
    "pec_deck_fly",
    "reverse_pec_deck",
    "hip_abduction_machine",
    "hip_adduction_machine",
    "seated_calf_raise",
    "machine_chest_press",
    "machine_shoulder_press",
    "chest_supported_machine_row",
    "smith_machine_bench_press",
    "smith_machine_squat",
}

# Station rootTransform overrides extracted from animations/*.ts
STATION_ROOT_OVERRIDES: dict[str, dict[str, dict[str, Any]]] = {
    "concentration_curl": {"flatBench": {"pos": [0.0, 0.0, -0.08], "eulerXYZ": [0.0, math.pi / 2, 0.0]}},
    "bayesian_cable_curl": {"cableTower": {"pos": [-0.24, 0.0, 0.0], "eulerXYZ": [0.0, math.pi, 0.0]}},
    "overhead_cable_triceps_extension": {"cableTower": {"pos": [0.0, 0.0, 0.0], "eulerXYZ": [0.0, math.pi, 0.0]}},
    "bench_dip": {"flatBench": {"pos": [0.0, 0.0, -0.34], "eulerXYZ": [0.0, math.pi / 2, 0.0]}},
    "seated_wrist_curl": {"flatBench": {"pos": [0.0, 0.0, -0.10], "eulerXYZ": [0.0, math.pi / 2, 0.0]}},
    "reverse_wrist_curl": {"flatBench": {"pos": [0.0, 0.0, -0.10], "eulerXYZ": [0.0, math.pi / 2, 0.0]}},
    "triceps_kickback": {"flatBench": {"pos": [0.24, 0.0, 0.08], "eulerXYZ": [0.0, 0.0, 0.0]}},
    "incline_push_up": {"flatBench": {"pos": [0.0, 0.0, 0.54], "eulerXYZ": [0.0, math.pi / 2, 0.0]}},
    "smith_machine_bench_press": {"flatBench": {"pos": [0.0, 0.0, 0.17], "eulerXYZ": [0.0, 0.0, 0.0]}},
    "single_arm_cable_chest_press": {"cableTower": {"pos": [-0.62, 0.0, -0.10], "eulerXYZ": [0.0, math.pi, 0.0]}},
    "dumbbell_pullover": {"flatBench": {"pos": [0.0, 0.0, -0.24], "eulerXYZ": [0.0, math.pi / 2, 0.0]}},
    "copenhagen_plank": {"flatBench": {"pos": [0.0, 0.0, -0.76], "eulerXYZ": [0.0, math.pi / 2, 0.0]}},
    "pallof_press": {"cableTower": {"pos": [0.0, 0.0, 0.0], "eulerXYZ": [0.0, -math.pi / 2, 0.0]}},
    "cable_woodchopper_high_low": {"cableTower": {"pos": [0.0, 0.0, 0.0], "eulerXYZ": [0.0, -math.pi / 2, 0.0]}},
    "bulgarian_split_squat": {"flatBench": {"pos": [0.0, 0.0, -0.54], "eulerXYZ": [0.0, math.pi / 2, 0.0]}},
    "hip_thrust": {"flatBench": {"pos": [0.0, 0.0, -0.34], "eulerXYZ": [0.0, math.pi / 2, 0.0]}},
    "calf_raise": {"calfBlock": {"pos": [0.0, 0.066, 0.14], "eulerXYZ": [0.0, 0.0, 0.0]}},
    "cable_pull_through": {"cableTower": {"pos": [0.0, 0.0, 0.0], "eulerXYZ": [0.0, math.pi, 0.0]}},
    "single_leg_calf_raise": {"calfBlock": {"pos": [0.0, 0.066, 0.17], "eulerXYZ": [0.0, 0.0, 0.0]}},
    "donkey_calf_raise": {
        "calfBlock": {"pos": [0.0, 0.066, -0.20], "eulerXYZ": [0.0, 0.0, 0.0]},
        "flatBench": {"pos": [0.0, 0.0, 0.18], "eulerXYZ": [0.0, math.pi / 2, 0.0]},
    },
    "cable_external_rotation": {"cableTower": {"pos": [0.0, 0.0, 0.24], "eulerXYZ": [0.0, -math.pi / 2, 0.0]}},
    "cable_lateral_raise": {"cableTower": {"pos": [0.0, 0.0, -0.26], "eulerXYZ": [0.0, -math.pi / 2, 0.0]}},
    "cable_front_raise": {"cableTower": {"pos": [0.0, 0.0, 0.0], "eulerXYZ": [0.0, math.pi, 0.0]}},
    "half_kneeling_landmine_press": {"landmine": {"pos": [0.0, 0.0, 0.32], "eulerXYZ": [0.0, math.pi, 0.0]}},
    "inverted_row": {"smithRack": {"pos": [0.0, 0.0, 0.0], "eulerXYZ": [0.0, math.pi, 0.0]}},
    "box_jump": {"plyoBox": {"pos": [0.0, 0.0, 0.46], "eulerXYZ": [0.0, 0.0, 0.0]}},
    "decline_push_up": {"plyoBox": {"pos": [0.0, 0.0, -0.96], "eulerXYZ": [0.0, 0.0, 0.0]}},
    "ring_push_up": {"gymRings": {"pos": [0.0, 0.0, 0.44], "eulerXYZ": [0.0, 0.0, 0.0]}},
    "trx_body_saw": {"gymRings": {"pos": [0.0, 0.0, -0.86], "eulerXYZ": [0.0, 0.0, 0.0]}},
    "landmine_rotation": {"landmine": {"pos": [0.0, 0.0, 0.60], "eulerXYZ": [0.0, math.pi, 0.0]}},
    "landmine_squat": {"landmine": {"pos": [0.0, 0.0, 0.50], "eulerXYZ": [0.0, math.pi, 0.0]}},
    "box_squat": {"plyoBox": {"pos": [0.0, 0.0, -0.44], "eulerXYZ": [0.0, 0.0, 0.0]}},
    "step_up": {"plyoBox": {"pos": [0.0, 0.0, 0.42], "eulerXYZ": [0.0, 0.0, 0.0]}},
    "leaning_db_lateral_raise": {"smithRack": {"pos": [1.16, 0.0, 0.0], "eulerXYZ": [0.0, 0.0, 0.0]}},
    "cable_rear_delt_fly": {"cableCrossover": {"pos": [0.0, 0.0, 0.48], "eulerXYZ": [0.0, 0.0, 0.0]}},
}


def infer_cycle_unit(anim_id: str, movement_pattern: str, is_hold: bool, unilateral: bool) -> str:
    if anim_id in ("cardio_run", "incline_treadmill_walk", "mountain_climber", "high_knees",
                   "farmer_carry", "suitcase_carry", "sled_push", "bicycle_crunch", "flutter_kicks"):
        return "stride_pair"
    if anim_id in ("cardio_bike", "assault_air_bike"):
        return "crank_rev"
    if anim_id in ("burpee", "turkish_get_up", "bar_muscle_up", "kettlebell_clean_and_press",
                   "barbell_thruster", "power_clean"):
        return "multi_stage_complex"
    if is_hold or anim_id in ("plank", "side_plank", "hollow_body", "l_sit_hold", "wall_sit",
                              "dead_hang", "copenhagen_plank", "bear_plank_hold", "plate_pinch_hold",
                              "superman_hold"):
        return "isometric_breath"
    if unilateral:
        return "unilateral_rep"
    return "bilateral_rep"


def infer_cadence_bounds(anim_id: str, cycle_unit: str) -> list[float]:
    if anim_id in CADENCE_OVERRIDES:
        return list(CADENCE_OVERRIDES[anim_id])
    return list(CADENCE_BOUNDS_BY_UNIT[cycle_unit])


def infer_movement_family(anim_id: str, movement_pattern: str, equipment: str, stations: list[str]) -> str:
    if anim_id in ("cardio_run", "incline_treadmill_walk", "high_knees"):
        return "locomotion_gait"
    if anim_id in ("cardio_bike", "assault_air_bike"):
        return "cycling_erg"
    if anim_id in ("cardio_row", "ski_erg"):
        return "rowing_ski_erg"
    if anim_id in ("jump_rope", "jumping_jack", "skater_hop", "box_jump", "broad_jump",
                   "jump_squat", "split_jump_lunge", "burpee"):
        return "plyo_conditioning"
    if anim_id in ("mountain_climber", "plank", "side_plank", "bear_plank_hold", "copenhagen_plank",
                   "plank_shoulder_tap", "ab_wheel_rollout", "stir_the_pot", "swiss_ball_pike",
                   "trx_body_saw", "bird_dog"):
        return "plank_core_stability"
    if anim_id in ("push_up", "incline_push_up", "decline_push_up", "diamond_push_up",
                   "archer_push_up", "ring_push_up", "plyo_clap_push_up", "pike_push_up",
                   "handstand_push_up"):
        return "push_up_press"
    if "shrug" in anim_id:
        return "shrug_trap"
    if "pullover" in anim_id:
        return "horizontal_press_bench"
    if ("fly" in anim_id and "reverse" not in anim_id and "rear_delt" not in anim_id) or "crossover" in anim_id:
        return "chest_fly"
    if anim_id == "rack_pull":
        return "hip_hinge"
    if movement_pattern == "Horizontal Push":
        if "pecDeck" in stations or "fly" in anim_id or "crossover" in anim_id:
            return "chest_fly"
        return "horizontal_press_bench"
    if movement_pattern == "Vertical Push":
        return "vertical_overhead_press"
    if movement_pattern == "Horizontal Pull":
        return "horizontal_row"
    if movement_pattern == "Vertical Pull":
        return "vertical_pull"
    if movement_pattern == "Squat":
        return "squat_knee_dominant"
    if movement_pattern == "Hip Hinge":
        return "hip_hinge"
    if movement_pattern == "Single-Leg":
        return "single_leg_lunge"
    if movement_pattern == "Carry":
        return "loaded_carry"
    if movement_pattern == "Core Flexion":
        return "core_flexion"
    if movement_pattern == "Rotation":
        return "rotational_core"
    if movement_pattern == "Mobility":
        if "floorMat" in stations or "foamRoller" in stations:
            return "mobility_floor"
        return "mobility_standing"
    if "curl" in anim_id and "leg" not in anim_id and "nordic" not in anim_id:
        return "arm_curl"
    if "triceps" in anim_id or "skull_crusher" in anim_id or "pushdown" in anim_id or "tate_press" in anim_id:
        return "tricep_extension"
    if "dip" in anim_id:
        return "dip_vertical"
    if "calf" in anim_id or "tibialis" in anim_id:
        return "calf_ankle"
    return "isolation_upper_lower"


def infer_hand_grips(anim_id: str, equipment: str, stations: list[str], hand_postures_ts: list[tuple[str, str]]) -> tuple[str, str]:
    posture_map = {side: val for side, val in hand_postures_ts}
    if posture_map:
        def map_ts(p: str) -> str:
            if p == "flat":
                return "flat_plank"
            if p == "open":
                return "open_reach"
            if p == "neutral":
                return "neutral_grip"
            return "pronated_bar"
        g_l = map_ts(posture_map["L"]) if "L" in posture_map else "open_reach"
        g_r = map_ts(posture_map["R"]) if "R" in posture_map else g_l
        if "L" not in posture_map and "R" in posture_map:
            g_l = g_r
        return g_l, g_r

    if "push_up" in anim_id or anim_id in ("plank", "side_plank", "mountain_climber", "burpee",
                                            "bear_plank_hold", "plank_shoulder_tap", "cobra_stretch",
                                            "downward_dog_pedal", "hamstring_inchworm", "crab_reach",
                                            "wrist_mobility_rock", "cat_cow", "bird_dog"):
        return "flat_plank", "flat_plank"
    if anim_id in ("chin_up", "reverse_barbell_curl", "barbell_curl", "ez_bar_curl", "preacher_curl",
                   "spider_curl", "cable_bicep_curl", "bayesian_cable_curl", "high_cable_bicep_curl",
                   "concentration_curl", "incline_dumbbell_curl", "dumbbell_curl", "zottman_curl"):
        return "supinated_bar", "supinated_bar"
    if anim_id in ("hammer_curl", "cross_body_hammer_curl", "neutral_grip_pull_up", "cable_row",
                   "single_arm_db_row", "dumbbell_chest_fly", "incline_dumbbell_fly", "decline_dumbbell_fly",
                   "t_bar_row", "farmer_carry", "suitcase_carry", "dips", "chest_dips", "triceps_kickback",
                   "dumbbell_pullover", "kettlebell_windmill", "svend_press",
                   "seated_db_lateral_raise", "leaning_db_lateral_raise", "lu_raise", "incline_y_raise"):
        return "neutral_grip", "neutral_grip"
    if anim_id == "goblet_squat":
        return "goblet_cup", "goblet_cup"
    if anim_id in ("power_clean", "snatch", "kettlebell_snatch"):
        return "hook_grip", "hook_grip"
    if equipment in ("barbell", "ez-bar", "trap bar", "pull-up bar", "dip bars", "rings", "landmine",
                     "dumbbells", "kettlebell", "cable", "machine", "ab wheel", "battle ropes", "sled", "bands"):
        return "pronated_bar", "pronated_bar"
    if anim_id in ("cardio_run", "high_knees", "jumping_jack", "broad_jump", "box_jump"):
        return "fist", "fist"
    return "open_reach", "open_reach"


def build_equipment_bindings_for_exercise(
    anim_id: str,
    raw_eqs: list[str],
    modes: list[str],
    stations: list[str],
) -> tuple[list[dict[str, Any]], dict[str, Any], float]:
    """
    Constructs `equipmentBindings`, `surfaceSpec`, and `beltTravelPerCycle`
    for `exercise_specs.json` and `manifest.json`.
    """
    overrides = STATION_ROOT_OVERRIDES.get(anim_id, {})
    bindings: list[dict[str, Any]] = []

    def add_binding(station_id: str, track_kind: str = "none", **kwargs: Any) -> None:
        entry: dict[str, Any] = {"stationId": station_id, "trackKind": track_kind}
        if station_id in overrides:
            entry["rootTransform"] = overrides[station_id]
        for k, v in kwargs.items():
            if v is not None:
                entry[k] = v
        bindings.append(entry)

    # Support surfaces first
    surface_spec: dict[str, Any] = {"type": "floor", "y": 0.0, "stationId": None}
    belt_travel = 0.0

    for sid in stations:
        if sid == "floorMat":
            add_binding("floorMat", "none")
            surface_spec = {"type": "mat", "y": SURFACE_HEIGHTS_M["mat"], "stationId": "floorMat"}
        elif sid == "flatBench":
            elevated = "true" in modes or anim_id == "seal_row"
            add_binding("flatBench", "none", mode="elevated" if elevated else "standard")
            if anim_id not in ("hip_thrust", "bulgarian_split_squat", "bench_dip", "donkey_calf_raise",
                               "incline_push_up", "copenhagen_plank"):
                surface_spec = {
                    "type": "bench",
                    "y": SURFACE_HEIGHTS_M["flatBench_elevated" if elevated else "flatBench"],
                    "stationId": "flatBench",
                }
        elif sid == "benchRack":
            add_binding("benchRack", "none")
        elif sid == "inclineBench":
            mode = "upright" if ("upright" in modes or "shoulder" in anim_id or "seated_db_lateral" in anim_id) else "incline"
            add_binding("inclineBench", "none", mode=mode)
            surface_spec = {"type": "bench", "y": SURFACE_HEIGHTS_M["inclineBench"], "stationId": "inclineBench"}
        elif sid == "declineBench":
            add_binding("declineBench", "none")
            surface_spec = {"type": "bench", "y": SURFACE_HEIGHTS_M["declineBench"], "stationId": "declineBench"}
        elif sid == "preacherBench":
            add_binding("preacherBench", "none")
            surface_spec = {"type": "bench", "y": SURFACE_HEIGHTS_M["preacherBench"], "stationId": "preacherBench"}
        elif sid == "plyoBox":
            add_binding("plyoBox", "none")
            if anim_id in ("box_jump", "step_up", "box_squat"):
                surface_spec = {"type": "box", "y": SURFACE_HEIGHTS_M["plyoBox"], "stationId": "plyoBox"}
        elif sid == "studioWall":
            add_binding("studioWall", "none")
            if anim_id == "wall_sit":
                surface_spec = {"type": "wall", "y": 0.0, "stationId": "studioWall"}
        elif sid == "calfBlock":
            add_binding("calfBlock", "none")
            surface_spec = {"type": "box", "y": SURFACE_HEIGHTS_M["calfBlock"], "stationId": "calfBlock"}
        elif sid == "romanChair":
            add_binding("romanChair", "none")
            surface_spec = {"type": "machine", "y": SURFACE_HEIGHTS_M["romanChair"], "stationId": "romanChair"}
        elif sid == "captainsChair":
            add_binding("captainsChair", "none")
            surface_spec = {"type": "machine", "y": SURFACE_HEIGHTS_M["captainsChair"], "stationId": "captainsChair"}
        elif sid in ("barbell", "ezBar", "trapBar", "dumbbellL", "dumbbellR", "kettlebell", "kettlebellR",
                     "weightPlate", "medicineBall"):
            add_binding(sid, "transform6", targetField="transform6", handTargetsFromGripSockets=True)
        elif sid == "pullupRig":
            add_binding("pullupRig", "none")
        elif sid == "dipBars":
            add_binding("dipBars", "none")
        elif sid == "gymRings":
            add_binding("gymRings", "none", handTargetsFromGripSockets="both")
        elif sid == "nordicAnchor":
            add_binding("nordicAnchor", "none")
        elif sid == "abWheel":
            add_binding("abWheel", "scalarDof1", targetField="scalarDof", dofId="ab_roll_z", scale=0.001, handTargetsFromGripSockets="both")
        elif sid == "swissBall":
            add_binding("swissBall", "scalarDof1", targetField="scalarDof", dofId="swiss_ball_slide_z", scale=0.001)
        elif sid == "foamRoller":
            add_binding("foamRoller", "scalarDof1", targetField="scalarDof", dofId="roller_slide_z", scale=0.001)
        elif sid == "prowlerSled":
            add_binding("prowlerSled", "scalarDof1", targetField="scalarDof", dofId="sled_drive_z", scale=0.001)
        elif sid == "landmine":
            show_tbar = anim_id == "t_bar_row"
            add_binding("landmine", "point3", targetField="worldPoint0", showTBarHandle=show_tbar)
        elif sid == "smithRack":
            add_binding("smithRack", "scalarDof1", targetField="scalarDof", dofId="smith_bar_slide_y", scale=0.001,
                        showSafetyPins=True, showPlates=True)
        elif sid == "legPress":
            add_binding("legPress", "scalarDof1", targetField="scalarDof", dofId="sled_slide", scale=0.001)
            surface_spec = {"type": "machine", "y": 0.24, "stationId": "legPress"}
        elif sid == "hackSquat":
            add_binding("hackSquat", "scalarDof1", targetField="scalarDof", dofId="hack_sled_slide", scale=0.001)
        elif sid == "pecDeck":
            mode = "reverse" if anim_id == "reverse_pec_deck" else "fly"
            add_binding("pecDeck", "scalarDof1", targetField="scalarDof", dofId="pec_arm_l_yaw", scale=0.001, mode=mode)
            surface_spec = {"type": "machine", "y": 0.498, "stationId": "pecDeck"}
        elif sid == "legExtMachine":
            add_binding("legExtMachine", "scalarDof1", targetField="scalarDof", dofId="lem_arm_hinge", scale=0.001,
                        showLapPad=(anim_id == "seated_leg_curl"),
                        mode="seated_curl" if anim_id == "seated_leg_curl" else "extension")
            surface_spec = {"type": "machine", "y": 0.54, "stationId": "legExtMachine"}
        elif sid == "legCurlStation":
            add_binding("legCurlStation", "scalarDof1", targetField="scalarDof", dofId="leg_curl_hinge", scale=0.001)
        elif sid == "seatedMachine":
            mode = "row" if "row" in anim_id else ("shoulder_press" if "shoulder" in anim_id else "chest_press")
            add_binding("seatedMachine", "none", mode=mode, handTargetsFromGripSockets="both")
            surface_spec = {"type": "machine", "y": 0.508, "stationId": "seatedMachine"}
        elif sid == "hipMachine":
            mode = "adduction" if "adduction" in anim_id else "abduction"
            add_binding("hipMachine", "scalarDof1", targetField="scalarDof", dofId="hip_arm_l_yaw", scale=0.001, mode=mode)
            surface_spec = {"type": "machine", "y": 0.519, "stationId": "hipMachine"}
        elif sid == "seatedCalf":
            add_binding("seatedCalf", "scalarDof1", targetField="scalarDof", dofId="seated_calf_hinge", scale=0.001)
            surface_spec = {"type": "machine", "y": 0.508, "stationId": "seatedCalf"}
        elif sid == "treadmill":
            is_incline = anim_id == "incline_treadmill_walk"
            belt_travel = 0.95 if is_incline else 1.45
            add_binding("treadmill", "scalarDof1", targetField="cyclePhase", scale=0.0001,
                        mode="incline_walk" if is_incline else "run")
            surface_spec = {"type": "treadmill", "y": SURFACE_HEIGHTS_M["treadmill"], "stationId": "treadmill"}
        elif sid == "bike":
            add_binding("bike", "scalarDof1", targetField="scalarDof", dofId="bike_crank_angle", scale=0.001)
            surface_spec = {"type": "machine", "y": 0.787, "stationId": "bike"}
        elif sid == "assaultBike":
            add_binding("assaultBike", "scalarDof1", targetField="scalarDof", dofId="ab_crank_angle", scale=0.001)
            surface_spec = {"type": "machine", "y": 0.802, "stationId": "assaultBike"}
        elif sid == "rower":
            add_binding("rower", "scalarDof1", targetField="scalarDof", dofId="rower_seat_slide", scale=0.001,
                        handTargetsFromGripSockets="both")
            surface_spec = {"type": "machine", "y": 0.383, "stationId": "rower"}
        elif sid == "skiErg":
            add_binding("skiErg", "none", handTargetsFromGripSockets="both")
        elif sid == "battleRopes":
            add_binding("battleRopes", "scalarDof1", targetField="cyclePhase", scale=0.0001, handTargetsFromGripSockets="both")
        elif sid == "jumpRope":
            add_binding("jumpRope", "none", handTargetsFromGripSockets="both")
        elif sid == "cableTower":
            if "cableVGrip" in raw_eqs:
                att = "cableVGrip"
            elif "cableRope" in raw_eqs or anim_id in ("face_pull", "triceps_pushdown", "overhead_cable_triceps_extension",
                                                        "cable_pull_through", "cable_kneeling_crunch"):
                att = "cableRope"
            elif "single_arm" in anim_id or "bayesian" in anim_id or "cable_lateral" in anim_id or "cable_external" in anim_id:
                att = "cableDHandle"
            elif "kickback" in anim_id:
                att = "ankle_strap"
            else:
                att = "cableHandle"

            if "lat" in anim_id or "high" in anim_id or "pulldown" in anim_id or "pushdown" in anim_id or "woodchopper" in anim_id or "kneeling_crunch" in anim_id:
                pulley = "topPulley"
            elif "bayesian" in anim_id or "cable_row" in anim_id or "wide_grip_cable_row" in anim_id or "bicep_curl" in anim_id or "pull_through" in anim_id or "kickback" in anim_id or "cable_front_raise" in anim_id or "cable_lateral" in anim_id:
                pulley = "lowPulley"
            else:
                pulley = "midPulley"

            is_unilateral_cable = (
                "single_arm" in anim_id
                or "bayesian" in anim_id
                or anim_id in ("cable_lateral_raise", "cable_external_rotation", "single_arm_triceps_pushdown")
            )
            add_binding(
                "cableTower",
                "scalarDof1",
                targetField="scalarDof",
                dofId="weight_stack_y",
                scale=0.001,
                cableAttachment=att,
                cablePulleyId=pulley,
                showLatThighPad=("latThighPad" in raw_eqs),
                showCableFootPlate=("cableFootPlate" in raw_eqs),
                handTargetsFromGripSockets=None if att == "ankle_strap" else ("R" if is_unilateral_cable else "both"),
            )
        elif sid == "cableCrossover":
            add_binding("cableCrossover", "none", handTargetsFromGripSockets="both")
        elif sid == "resistanceBand":
            add_binding("resistanceBand", "none",
                        mode="thigh_loop" if anim_id == "banded_clamshell" else "hand_span",
                        handTargetsFromGripSockets="both")

    return bindings, surface_spec, belt_travel


def infer_declarative_compiler_config(
    anim_id: str,
    family: str,
    cycle_unit: str,
    stations: list[str],
    surface_spec: dict[str, Any],
    raw_eqs: list[str],
) -> dict[str, Any]:
    """
    Produces declarative per-exercise compiler metadata (zero solver hardcoding by animId):
      - stanceContactSchedule: defines grounded limb pinning & alternating schedules
      - bilateralSymmetryMode: 'symmetric' | 'anti_phase' | 'asymmetric'
      - romSpec: minimum end-effector travel, joint angular sweep, and single-peak expectation
      - equipmentAnchorSpec: calibrated mechanical workspace & posture priors for coupled stations
    """
    surf_y = float(surface_spec.get("y", 0.0))
    surf_type = str(surface_spec.get("type", "floor"))

    # 1. Bilateral symmetry mode
    if cycle_unit in ("stride_pair", "crank_rev"):
        sym_mode = "anti_phase"
    elif (
        cycle_unit == "unilateral_rep"
        or anim_id in (
            "turkish_get_up", "side_plank", "copenhagen_plank",
            "russian_twist", "pallof_press", "cable_woodchopper_high_low",
            "landmine_rotation", "plank_shoulder_tap", "bird_dog",
            "windmill", "kettlebell_windmill", "archer_push_up", "archer_pull_up",
            "cable_front_raise", "kettlebell_clean_and_press", "kettlebell_snatch",
            "battle_rope_waves", "kettlebell_halo", "jefferson_curl",
        )
    ):
        sym_mode = "asymmetric"
    else:
        sym_mode = "symmetric"

    # 2. Stance / contact schedule
    if surf_type == "treadmill":
        stance_sched = "treadmill_alternating"
    elif "legPress" in stations:
        stance_sched = "sled_45_leg_press"
    elif "romanChair" in stations:
        stance_sched = "roman_chair"
    elif anim_id in ("inverted_row", "ring_row"):
        stance_sched = "inverted_row"
    elif anim_id == "renegade_row":
        stance_sched = "plank_both"
    elif anim_id == "seal_row":
        stance_sched = "bench_prone_elevated"
    elif anim_id == "chest_supported_db_row":
        stance_sched = "bench_prone_incline"
    elif (
        "pullupRig" in stations
        or "dipBars" in stations
        or "captainsChair" in stations
        or ("gymRings" in stations and anim_id not in ("ring_push_up", "trx_body_saw", "ring_row"))
    ):
        stance_sched = "hanging_bar"
    elif any(s in stations for s in ("legExtMachine", "legCurlStation", "hipMachine", "seatedCalf", "bike", "assaultBike", "rower", "hackSquat")):
        stance_sched = "seated_machine_legs"
    elif "pecDeck" in stations or "seatedMachine" in stations:
        stance_sched = "seated_feet_planted"
    elif "cableTower" in stations:
        if "cableFootPlate" in raw_eqs or anim_id in ("cable_row", "wide_grip_cable_row"):
            stance_sched = "cable_footplate"
        elif "latThighPad" in raw_eqs or anim_id in ("lat_pulldown", "close_grip_lat_pulldown"):
            stance_sched = "seated_lat_thigh_pad"
        elif anim_id == "single_arm_lat_pulldown":
            stance_sched = "elevated_or_split_stance"
        elif "flatBench" in stations:
            stance_sched = "seated_feet_planted"
        else:
            stance_sched = "standing_both"
    elif "declineBench" in stations:
        stance_sched = "bench_decline_hooked"
    elif (
        any(s in stations for s in ("plyoBox", "calfBlock"))
        or anim_id in ("bulgarian_split_squat", "hip_thrust", "bench_dip", "donkey_calf_raise", "nordic_hamstring_curl", "wall_sit", "jump_rope", "broad_jump", "jump_squat", "split_jump_lunge", "skater_hop", "jumping_jack", "high_knees", "decline_push_up", "dragon_flag")
    ):
        stance_sched = "elevated_or_split_stance"
    elif (surf_type in ("bench", "mat") and family not in ("vertical_overhead_press", "push_up_press") and ("press" in family or family in ("chest_fly", "tricep_extension", "elbow_extension", "arm_curl"))) or (family == "horizontal_press_bench" and surf_type in ("bench", "mat")):
        stance_sched = "bench_supine_press" if (family == "horizontal_press_bench" or "press" in family or family == "chest_fly" or "skull" in anim_id or "pullover" in anim_id or "tate_press" in anim_id) else "seated_feet_planted"
    elif anim_id in ("concentration_curl", "preacher_curl", "seated_wrist_curl", "reverse_wrist_curl", "triceps_kickback", "incline_dumbbell_curl", "spider_curl", "incline_y_raise"):
        stance_sched = "seated_feet_planted"
    elif anim_id == "mountain_climber":
        stance_sched = "plank_alternating_drive"
    elif cycle_unit == "multi_stage_complex" and surf_type in ("floor", "mat"):
        stance_sched = "multi_stage_complex_floor" if ("burpee" in anim_id or "plank" in family or "get_up" in anim_id) else "standing_both"
    elif anim_id == "worlds_greatest_stretch":
        stance_sched = "floor_lunge_twist"
    elif (
        surf_type == "mat"
        and family in ("core_flexion", "mobility_floor", "rotational_core", "isolation_upper_lower", "hip_hinge")
    ) or any(s in stations for s in ("foamRoller", "swissBall", "abWheel")) or anim_id in ("side_plank", "copenhagen_plank", "superman_hold", "hollow_body", "bird_dog", "trx_body_saw", "single_leg_glute_bridge"):
        stance_sched = "mat_horizontal"
    elif family in ("plank_core_stability", "push_up_press"):
        stance_sched = "plank_both"
    elif (
        any(s in stations for s in ("plyoBox", "calfBlock"))
        or anim_id in ("bulgarian_split_squat", "hip_thrust", "bench_dip", "donkey_calf_raise", "nordic_hamstring_curl", "wall_sit", "jump_rope", "broad_jump", "jump_squat", "split_jump_lunge", "skater_hop", "jumping_jack", "high_knees")
    ):
        stance_sched = "elevated_or_split_stance"
    else:
        stance_sched = "standing_both"

    # 3. Minimum ROM & peak-count QA contract
    if cycle_unit == "isometric_breath":
        rom_spec = {"minEndEffectorTravelM": 0.0, "minPrimaryJointSweepDeg": 0.0, "expectSinglePeak": False}
    elif cycle_unit in ("stride_pair", "crank_rev"):
        rom_spec = {"minEndEffectorTravelM": 0.25, "minPrimaryJointSweepDeg": 45.0, "expectSinglePeak": False}
    elif cycle_unit == "multi_stage_complex":
        rom_spec = {"minEndEffectorTravelM": 0.45, "minPrimaryJointSweepDeg": 60.0, "expectSinglePeak": False}
    elif family == "calf_ankle" or any(tok in anim_id for tok in ("shrug", "wrist_curl", "scapular", "calf_raise", "tibialis", "external_rotation", "neck_")):
        rom_spec = {"minEndEffectorTravelM": 0.05, "minPrimaryJointSweepDeg": 18.0, "expectSinglePeak": True}
    elif anim_id == "jump_rope":
        rom_spec = {"minEndEffectorTravelM": 0.06, "minPrimaryJointSweepDeg": 14.0, "expectSinglePeak": True}
    elif family in ("core_flexion", "rotational_core", "mobility_floor", "mobility_standing", "plank_core_stability"):
        rom_spec = {"minEndEffectorTravelM": 0.12, "minPrimaryJointSweepDeg": 24.0, "expectSinglePeak": False}
    elif "cableTower" in stations and family in ("vertical_pull", "horizontal_row"):
        rom_spec = {"minEndEffectorTravelM": 0.36, "minPrimaryJointSweepDeg": 48.0, "expectSinglePeak": True}
    elif "legPress" in stations:
        rom_spec = {"minEndEffectorTravelM": 0.20, "minPrimaryJointSweepDeg": 55.0, "expectSinglePeak": True}
    elif "pecDeck" in stations:
        rom_spec = {"minEndEffectorTravelM": 0.30, "minPrimaryJointSweepDeg": 45.0, "expectSinglePeak": True}
    else:
        rom_spec = {"minEndEffectorTravelM": 0.22, "minPrimaryJointSweepDeg": 38.0, "expectSinglePeak": True}

    # 4. Declarative equipment & biomechanical workspace envelope
    eq_anchor: dict[str, Any] = {}
    if stance_sched == "seated_lat_thigh_pad":
        eq_anchor = {
            "kind": "lat_pulldown",
            "pelvisPos": [0.0, surf_y + 0.115, -0.18],
            "thoraxTop": [0.0, surf_y + 0.445, -0.18],
            "thoraxPull": [0.0, surf_y + 0.425, -0.24],
            "headTop": [0.0, surf_y + 0.755, -0.18],
            "headPull": [0.0, surf_y + 0.735, -0.26],
            "kneePos": [0.27, surf_y - 0.120, 0.14],
            "anklePos": [0.27, 0.082, 0.12],
            "barTopY": surf_y + 1.18,
            "barBottomY": surf_y + 0.56,
            "barTopZ": 0.32,
            "barBottomZ": 0.22,
            "gripHalfW": 0.30,
        }
    elif stance_sched == "cable_footplate":
        eq_anchor = {
            "kind": "cable_row",
            "pelvisPos": [0.0, surf_y + 0.165, -0.22],
            "thoraxReach": [0.0, surf_y + 0.605, -0.15],
            "thoraxPull": [0.0, surf_y + 0.545, -0.26],
            "headReach": [0.0, surf_y + 0.905, -0.13],
            "headPull": [0.0, surf_y + 0.845, -0.26],
            "kneePos": [0.26, surf_y + 0.085, 0.20],
            "pullReachZ": 0.46,
            "pullCloseZ": 0.08,
            "pullY": surf_y + 0.45,
            "gripHalfW": 0.26 if "wide" in anim_id else 0.095,
            "footPlateOffset": [0.056, 0.120, -0.025],
        }
    elif "legPress" in stations:
        eq_anchor = {
            "kind": "leg_press",
            "pelvisPos": [0.0, 0.365, -0.020],
            "thoraxPos": [0.0, 0.588, -0.332],
            "headPos": [0.0, 0.882, -0.620],
            "pelvisPitchDeg": -47.0,
            "sledMin": 0.275,
            "sledMax": 0.479,
            "heelPlateOffset": [0.0, -0.092, -0.045],
        }
    elif "pecDeck" in stations:
        is_rev = anim_id == "reverse_pec_deck"
        eq_anchor = {
            "kind": "pec_deck",
            "pelvisPos": [0.0, 0.625, 0.220],
            "thoraxPos": [0.0, 0.940, 0.195],
            "headPos": [0.0, 1.255, 0.238],
            "kneePos": [0.24, 0.56, 0.52],
            "anklePos": [0.21, 0.095, 0.52],
            "yawOpen": -0.15 if is_rev else -0.22,
            "yawClosed": 1.40 if is_rev else 0.62,
            "pivotPos": [0.26, 1.82, 0.16],
            "armOutrigger": [0.0, -0.84, 0.44],
        }
    elif "smithRack" in stations and anim_id != "leaning_db_lateral_raise" and family in ("squat_knee_dominant", "horizontal_press_bench", "vertical_overhead_press"):
        eq_anchor = {
            "kind": "smith_rack",
            "isBench": ("flatBench" in stations),
        }
    elif anim_id in ("inverted_row", "ring_row"):
        eq_anchor = {
            "kind": "inverted_row",
            "useRings": ("gymRings" in stations),
        }
    elif "smithRack" in stations and family == "hip_hinge":
        eq_anchor = {
            "kind": "barbell_row",
            "isRackPull": True,
            "isPendlay": False,
        }
    elif "romanChair" in stations:
        eq_anchor = {
            "kind": "roman_chair",
        }
    elif anim_id == "dumbbell_pullover":
        eq_anchor = {
            "kind": "dumbbell_pullover",
        }
    elif anim_id == "svend_press":
        eq_anchor = {
            "kind": "svend_press",
        }
    elif "inclineBench" in stations and family in ("horizontal_press_bench", "chest_fly"):
        eq_anchor = {
            "kind": "incline_bench_press",
            "isFly": (family == "chest_fly"),
            "pelvisPos": [0.0, 0.605, 0.215],
            "thoraxPos": [0.0, 0.895, -0.025],
            "headPos": [0.0, 1.155, -0.185],
            "kneePos": [0.24, 0.58, 0.58],
            "anklePos": [0.24, 0.068, 0.64],
            "gripHalfW": 0.34 if "barbell" in stations else 0.28,
            "wristTouchY": 0.90,
            "wristLockY": 1.38,
            "wristZ": 0.14,
        }
    elif "declineBench" in stations and ("press" in family or family in ("chest_fly", "tricep_extension", "elbow_extension") or "skull" in anim_id):
        eq_anchor = {
            "kind": "decline_bench_press",
            "isFly": (family == "chest_fly"),
            "isSkullCrusher": ("skull" in anim_id),
            "pelvisPos": [0.0, 0.745, 0.245],
            "thoraxPos": [0.0, 0.68, -0.155],
            "headPos": [0.0, 0.62, -0.375],
            "kneePos": [0.19, 0.80, 0.56],
            "anklePos": [0.19, 0.52, 0.78],
            "gripHalfW": 0.22 if "ezBar" in stations else (0.34 if "barbell" in stations else 0.26),
            "wristTouchY": 0.85,
            "wristLockY": 1.28,
            "wristZ": -0.14,
        }
    elif ("flatBench" in stations or family == "horizontal_press_bench" or family == "chest_fly") and stance_sched == "bench_supine_press":
        is_floor = surf_type == "mat"
        eq_anchor = {
            "kind": "bench_press",
            "isFly": (family == "chest_fly"),
            "isSkullCrusher": ("skull" in anim_id or "tate_press" in anim_id),
            "pelvisPos": [0.0, surf_y + (0.12 if is_floor else 0.162), 0.34],
            "thoraxPos": [0.0, surf_y + (0.125 if is_floor else 0.165), -0.09],
            "headPos": [0.0, surf_y + (0.15 if is_floor else 0.182), -0.31],
            "kneePos": [0.24 if is_floor else 0.24, 0.48 if is_floor else 0.46, 0.62 if is_floor else 0.72],
            "anklePos": [0.24 if is_floor else 0.24, surf_y + 0.048 if is_floor else 0.075, 0.72 if is_floor else 0.72],
            "gripHalfW": 0.22 if "ezBar" in stations else (0.34 if "barbell" in stations else 0.26),
            "barTouchY": surf_y + (0.34 if is_floor else 0.32),
            "barLockY": surf_y + (0.68 if is_floor else 0.59),
        }
    elif stance_sched in ("bench_prone_elevated", "bench_prone_incline"):
        eq_anchor = {
            "kind": "prone_bench_row",
            "isIncline": (stance_sched == "bench_prone_incline"),
        }
    elif anim_id == "single_arm_db_row":
        eq_anchor = {
            "kind": "single_arm_bench_row",
        }
    elif anim_id == "renegade_row":
        eq_anchor = {
            "kind": "renegade_row",
        }
    elif anim_id == "gorilla_row":
        eq_anchor = {
            "kind": "gorilla_row",
        }
    elif anim_id == "meadows_row":
        eq_anchor = {
            "kind": "meadows_row",
        }
    elif family == "horizontal_row" and "barbell" in stations:
        eq_anchor = {
            "kind": "barbell_row",
            "isRackPull": False,
            "isPendlay": ("pendlay" in anim_id),
        }
    elif family == "shrug_trap":
        eq_anchor = {
            "kind": "shrug",
            "hasBarbell": ("barbell" in stations),
        }
    elif "cableTower" in stations and (
        "single_arm" in anim_id
        or "bayesian" in anim_id
        or anim_id in ("cable_lateral_raise", "cable_external_rotation", "single_arm_triceps_pushdown")
    ):
        eq_anchor = {
            "kind": "single_arm_cable",
            "isSeated": ("flatBench" in stations or stance_sched == "seated_lat_thigh_pad"),
            "isLat": (stance_sched == "seated_lat_thigh_pad" or anim_id == "single_arm_lat_pulldown"),
        }
    elif anim_id == "straight_arm_pulldown":
        eq_anchor = {
            "kind": "straight_arm_pulldown",
        }
    elif "cableCrossover" in stations:
        eq_anchor = {
            "kind": "cable_crossover",
        }
    elif "kettlebell" in stations and family == "squat_knee_dominant":
        eq_anchor = {
            "kind": "goblet_squat",
            "kbMode": "upright_goblet_cup",
            "squatDepthPelvisY": surf_y + 0.46,
            "standPelvisY": surf_y + 0.90,
        }
    elif "kettlebell" in stations and family == "hip_hinge" and anim_id != "kettlebell_windmill":
        eq_anchor = {
            "kind": "kettlebell_swing",
            "kbMode": "ballistic_hike",
            "hingePelvis": [0.0, surf_y + 0.78, -0.24],
            "hingeThorax": [0.0, surf_y + 1.06, 0.12],
            "hingeHead": [0.0, surf_y + 1.21, 0.39],
            "hikeWristZ": -0.12,
            "hikeWristY": surf_y + 0.58,
            "hikeAngleRad": -1.90,
        }
    elif anim_id in ("concentration_curl", "preacher_curl", "seated_wrist_curl", "reverse_wrist_curl", "triceps_kickback", "incline_dumbbell_curl", "spider_curl", "incline_y_raise", "bench_dip"):
        eq_anchor = {
            "kind": "seated_bench_isolation",
        }
    elif anim_id == "half_kneeling_landmine_press":
        eq_anchor = {
            "kind": "half_kneeling_landmine",
        }
    elif anim_id == "handstand_push_up":
        eq_anchor = {
            "kind": "handstand_push_up",
        }
    elif anim_id in ("plate_front_raise", "plate_pinch_hold"):
        eq_anchor = {
            "kind": "plate_raise_hold",
            "isHold": (anim_id == "plate_pinch_hold"),
        }
    elif "cableTower" in stations and anim_id in ("face_pull", "cable_bicep_curl", "overhead_cable_triceps_extension", "straight_bar_triceps_pushdown", "triceps_pushdown", "cable_front_raise"):
        eq_anchor = {
            "kind": "standing_cable_arm",
        }
    elif ("kettlebell" in stations or "kettlebellR" in stations) and family == "vertical_overhead_press":
        eq_anchor = {
            "kind": "kb_overhead_press",
            "isBottomsUp": ("bottoms_up" in anim_id),
        }
    elif ("barbell" in stations or "ezBar" in stations) and anim_id in (
        "overhead_barbell_press", "push_press", "barbell_upright_row",
        "barbell_curl", "ez_bar_curl", "reverse_barbell_curl", "drag_curl", "behind_back_wrist_curl",
    ):
        eq_anchor = {
            "kind": "standing_barbell_motion",
            "barW": 0.22 if "ezBar" in stations else 0.34,
        }
    elif anim_id == "cuban_press":
        eq_anchor = {
            "kind": "standing_barbell_motion",
            "barW": 0.28,
        }
    elif anim_id in ("dumbbell_curl", "hammer_curl", "cross_body_hammer_curl", "zottman_curl", "dumbbell_front_raise", "bent_over_rear_delt_fly", "overhead_triceps_ext"):
        eq_anchor = {
            "kind": "standing_dumbbell_iso",
        }
    elif ("barbell" in stations or ("dumbbellL" in stations and "dumbbellR" in stations)) and family == "vertical_overhead_press":
        is_floor = surf_type == "mat"
        is_seated = surf_type == "bench" or is_floor
        is_bb = "barbell" in stations
        eq_anchor = {
            "kind": "dumbbell_overhead_press",
            "seated": is_seated,
            "seatedFloor": is_floor,
            "uprightBench": ("inclineBench" in stations),
            "dbOrientation": "overhead_horizontal",
            "rackWristY": (surf_y + 0.64) if is_floor else ((surf_y + 0.66) if is_seated else (surf_y + 1.44)),
            "topWristY": (surf_y + 1.14) if is_floor else ((surf_y + 1.18) if is_seated else (surf_y + 1.92)),
            "gripHalfW": 0.34 if is_bb else 0.30,
            "wristZ": 0.30 if (is_seated and is_bb) else None,
            "pelvisPos": [0.0, surf_y + 0.185, 0.0] if is_floor else [0.0, 0.59, 0.22 if is_bb else 0.26],
            "thoraxPos": [0.0, surf_y + 0.625, -0.04] if is_floor else [0.0, 0.99, 0.18 if is_bb else 0.26],
            "headPos": [0.0, surf_y + 0.935, -0.02] if is_floor else [0.0, 1.30, 0.18 if is_bb else 0.27],
            "kneePos": [0.37, surf_y + 0.070, 0.36] if is_floor else [0.27, 0.56, 0.58],
            "anklePos": [0.41, surf_y + 0.062, 0.68] if is_floor else [0.27, 0.058, 0.60],
        }
    elif ("dumbbellL" in stations and "dumbbellR" in stations and (
        "lateral_raise" in anim_id or anim_id == "lu_raise"
    )) or anim_id == "leaning_db_lateral_raise":
        eq_anchor = {
            "kind": "dumbbell_lateral_raise",
            "seated": (surf_type == "bench"),
            "isLeaning": (anim_id == "leaning_db_lateral_raise"),
            "dbOrientation": "pronated_horizontal",
            "topWristY": (surf_y + 0.56) if surf_type == "bench" else (surf_y + 1.40),
            "topWristX": 0.74,
            "topWristZ": 0.12,
        }
    elif "seatedCalf" in stations:
        eq_anchor = {
            "kind": "seated_calf",
            "pelvisPos": [0.0, 0.58, -0.20],
            "thoraxPos": [0.0, 1.00, -0.20],
            "headPos": [0.0, 1.31, -0.18],
        }
    elif "hackSquat" in stations:
        eq_anchor = {
            "kind": "hack_squat",
        }
    elif "bike" in stations or "assaultBike" in stations:
        is_abk = "assaultBike" in stations
        eq_anchor = {
            "kind": "cycling_erg",
            "isAssault": is_abk,
            "pelvisPos": [0.0, 0.985 if is_abk else 0.985, -0.10 if is_abk else -0.11],
            "thoraxPos": [0.0, 1.34 if is_abk else 1.34, 0.10 if is_abk else 0.12],
            "headPos": [0.0, 1.60 if is_abk else 1.60, 0.23 if is_abk else 0.25],
            "crankCenter": [0.0, 0.32, 0.04 if is_abk else 0.06],
            "crankRadius": 0.17,
            "pedalX": 0.165,
            "pedalOffset": [0.0, -0.02, -0.11],
        }
    elif "rower" in stations:
        eq_anchor = {
            "kind": "rowing_erg",
            "pelvisPos": [0.0, 0.50, -0.20],
            "footPos": [0.14, 0.35, 0.41],
        }
    elif "pullupRig" in stations:
        eq_anchor = {
            "kind": "pullup_bar",
            "isCoreHang": (family in ("core_flexion", "rotational_core")),
            "isNeutral": ("neutral" in anim_id),
            "gripHalfW": 0.23 if "neutral" in anim_id else 0.34,
        }
    elif "dipBars" in stations:
        eq_anchor = {
            "kind": "dip_bars",
            "gripHalfW": 0.30,
        }
    elif "jumpRope" in stations:
        eq_anchor = {
            "kind": "jump_rope",
        }
    elif "seatedMachine" in stations:
        eq_anchor = {
            "kind": "seated_machine",
            "mode": "row" if "row" in anim_id else ("shoulder_press" if "shoulder" in anim_id else "chest_press"),
            "pelvisPos": [0.0, 0.64, 0.08],
            "thoraxPos": [0.0, 1.04, 0.05],
            "headPos": [0.0, 1.35, 0.06],
            "kneePos": [0.18, 0.56, 0.44],
            "anklePos": [0.18, 0.068, 0.45],
        }
    elif "legExtMachine" in stations:
        eq_anchor = {
            "kind": "leg_ext_machine",
            "isCurl": (anim_id == "seated_leg_curl"),
            "pelvisPos": [0.0, 0.665, 0.07],
            "thoraxPos": [0.0, 1.06, -0.01],
            "headPos": [0.0, 1.36, -0.05],
        }
    elif "legCurlStation" in stations:
        eq_anchor = {
            "kind": "lying_leg_curl",
            "pelvisPos": [0.0, 0.58, -0.05],
            "thoraxPos": [0.0, 0.61, 0.34],
            "headPos": [0.0, 0.67, 0.56],
        }
    elif "hipMachine" in stations:
        eq_anchor = {
            "kind": "hip_machine",
            "isAdduction": ("adduction" in anim_id),
            "pelvisPos": [0.0, 0.65, -0.20],
            "thoraxPos": [0.0, 1.05, -0.26],
            "headPos": [0.0, 1.36, -0.28],
        }
    elif "seatedCalf" in stations:
        eq_anchor = {
            "kind": "seated_calf",
            "pelvisPos": [0.0, 0.58, -0.20],
            "thoraxPos": [0.0, 1.00, -0.20],
            "headPos": [0.0, 1.31, -0.18],
        }
    elif "hackSquat" in stations:
        eq_anchor = {
            "kind": "hack_squat",
        }

    return {
        "stanceContactSchedule": stance_sched,
        "bilateralSymmetryMode": sym_mode,
        "romSpec": rom_spec,
        "equipmentAnchorSpec": eq_anchor,
    }
