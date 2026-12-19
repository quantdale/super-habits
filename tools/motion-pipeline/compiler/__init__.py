"""
SuperHabits Mannequin V2 Offline Motion Compiler & Biomechanical QA Suite.

Strictly offline tooling under `tools/motion-pipeline/compiler/` producing
`.shanim` v1-Compact binary packs and `manifest.json` from reference video,
CC0/permissive MoCap, and equipment-coupled MuJoCo + Mink trajectory solves.

Caches, pose extractions, and render artifacts live strictly outside Git at
`C:\\Users\\palac\\.cache\\superhabits-motion\\`.
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any

import numpy as np
from scipy.spatial.transform import Rotation

COMPILER_DIR = Path(__file__).resolve().parent
PIPELINE_DIR = COMPILER_DIR.parent
REPO_ROOT = PIPELINE_DIR.parent.parent
MJCF_DIR = PIPELINE_DIR / "mjcf"
EQUIP_MJCF_DIR = MJCF_DIR / "equipment"
REST_JSON_PATH = PIPELINE_DIR / "mannequin_v2_rest.json"
COLLISION_PAIRS_PATH = MJCF_DIR / "forma_v2_collision_pairs.json"
EXERCISE_SPECS_PATH = PIPELINE_DIR / "exercise_specs.json"
GLB_PATH = REPO_ROOT / "public" / "studio3d" / "forma_skinned_v2.glb"

# Outside-repo cache & artifact directories (SPEC.md §1.3)
CACHE_ROOT = Path(r"C:\Users\palac\.cache\superhabits-motion")
POSE_CACHE_DIR = CACHE_ROOT / "poses"
SMOKE_OUT_DIR = CACHE_ROOT / "smoke_out"
SHEETS_CACHE_DIR = CACHE_ROOT / "sheets"
QA_CACHE_DIR = CACHE_ROOT / "qa"

# External local inputs (read-only)
VIDEO_MAP_PATH = Path(
    r"C:\Users\palac\.gemini\antigravity\brain\c7344a31-49bf-475e-9749-85770d5526bf\scratch\exercise_video_map.json"
)
MP_HEAVY_MODEL = Path(
    r"C:\Users\palac\.gemini\antigravity\brain\71df86f9-f35f-471a-ac2c-a2bc777e2af4\scratch\pose_landmarker_heavy.task"
)
ASSETS_EVAL_DIR = Path(
    r"C:\Users\palac\.gemini\antigravity\brain\7a80fa79-bb7c-435e-8ef9-1344a02a6a26\scratch\assets_eval"
)
MOCAP_SCRATCH_DIR = Path(
    r"C:\Users\palac\.gemini\antigravity\brain\71df86f9-f35f-471a-ac2c-a2bc777e2af4\scratch\mocap"
)
BLENDER_EXE = Path(r"C:\Program Files\Blender Foundation\Blender 4.5\blender.exe")

# Exact 31 active non-finger, non-socket, non-root deform bones shared byte-for-byte with clipLoader.ts
SHANIM_ACTIVE_BONES: tuple[str, ...] = (
    "pelvis",
    "spine_01",
    "spine_02",
    "spine_03",
    "spine_04",
    "neck_01",
    "head",
    "clavicle_l",
    "scapula_l",
    "upperarm_l",
    "upperarm_twist_l",
    "lowerarm_l",
    "lowerarm_twist_l",
    "hand_l",
    "clavicle_r",
    "scapula_r",
    "upperarm_r",
    "upperarm_twist_r",
    "lowerarm_r",
    "lowerarm_twist_r",
    "hand_r",
    "thigh_l",
    "thigh_twist_l",
    "calf_l",
    "foot_l",
    "ball_l",
    "thigh_r",
    "thigh_twist_r",
    "calf_r",
    "foot_r",
    "ball_r",
)

# Exact 8 hand grip IDs matching FormaSkinnedRig.ts HAND_GRIP_IDS
HAND_GRIP_IDS: tuple[str, ...] = (
    "pronated_bar",
    "supinated_bar",
    "neutral_grip",
    "hook_grip",
    "goblet_cup",
    "flat_plank",
    "open_reach",
    "fist",
)
GRIP_NAME_TO_ID: dict[str, int] = {name: i for i, name in enumerate(HAND_GRIP_IDS)}
GRIP_NONE_ID = 255

RIG_DIMS: dict[str, float] = {
    "upperArm": 0.29,
    "forearm": 0.27,
    "thigh": 0.42,
    "shin": 0.41,
    "shoulderHalfWidth": 0.196,
    "hipHalfWidth": 0.098,
    "torsoHeight": 0.45,
    "neckLen": 0.11,
    "footLen": 0.225,
    "ankleHeight": 0.075,
}

BODY_PART_PACKS: tuple[str, ...] = (
    "chest",
    "back",
    "shoulders",
    "arms",
    "legs",
    "core",
    "cardio",
    "mobility",
)


def load_rest_spec() -> dict[str, Any]:
    return json.loads(REST_JSON_PATH.read_text(encoding="utf-8"))


def load_collision_pairs() -> dict[str, Any]:
    return json.loads(COLLISION_PAIRS_PATH.read_text(encoding="utf-8"))


def safe_norm(v: np.ndarray, fallback: np.ndarray | None = None) -> np.ndarray:
    n = float(np.linalg.norm(v))
    if n > 1e-8:
        return v / n
    if fallback is not None:
        return fallback.copy()
    return np.array([0.0, 1.0, 0.0], dtype=np.float64)


def quat_wxyz_to_xyzw(q: np.ndarray) -> np.ndarray:
    return np.array([q[1], q[2], q[3], q[0]], dtype=np.float64)


def quat_xyzw_to_wxyz(q: np.ndarray) -> np.ndarray:
    return np.array([q[3], q[0], q[1], q[2]], dtype=np.float64)


def ensure_cache_dirs() -> None:
    for d in (CACHE_ROOT, POSE_CACHE_DIR, SMOKE_OUT_DIR, SHEETS_CACHE_DIR, QA_CACHE_DIR):
        d.mkdir(parents=True, exist_ok=True)
