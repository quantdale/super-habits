#!/usr/bin/env python3
"""
SuperHabits Mannequin V2 & 44-Station Physical Equipment MJCF Builder.

Generates:
1. `tools/motion-pipeline/mjcf/forma_v2.xml` — canonical 66-bone 1.80 m humanoid MJCF
   synced 1:1 with `tools/motion-pipeline/mannequin_v2_rest.json` (when present, with
   RIG_DIMS 1.80 m fallback), enforcing Section 4.2 Physiological Joint ROM limits,
   twist couplings, `grip_socket_{l,r}`, `heel_socket_{l,r}`, and the 18 calibrated body
   collision proxy geoms.
2. `tools/motion-pipeline/mjcf/forma_v2_collision_pairs.json` — explicit `forbidden` vs
   `contact_allowed` geom pair allowlist/forbidden list for Mink `CollisionAvoidanceLimit`
   and `qa_gate`.
3. `tools/motion-pipeline/mjcf/equipment/<station_id>.xml` — modular MJCF bodies,
   mechanical `slide`/`hinge`/`free` joints, grip `<site>`s, and collision geoms for all
   44+ stations across all 21 `EquipmentCategory` values matching `equipmentInteraction.ts`.
4. Scene assembler helper (`assemble_scene_xml`) composing `forma_v2.xml` with any
   combination of equipment stations for MuJoCo + Mink trajectory optimization.
"""

from __future__ import annotations

import argparse
import json
import math
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any

import numpy as np
from scipy.spatial.transform import Rotation

MJCF_DIR = Path(__file__).resolve().parent
PIPELINE_DIR = MJCF_DIR.parent
DEFAULT_REST_JSON = PIPELINE_DIR / "mannequin_v2_rest.json"
EQUIP_DIR = MJCF_DIR / "equipment"

# Exact RIG_DIMS (meters, 1.80 m stature) from reboot/workout/studio3d/mannequin.ts
RIG_DIMS = {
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

# Canonical 66-bone order matching SPEC.md §4.1
CANONICAL_66_BONES = [
    "root",
    "pelvis",
    "spine_01",
    "spine_02",
    "spine_03",
    "spine_04",
    "neck_01",
    "head",
    *[
        f"{base}_{side}"
        for side in ("l", "r")
        for base in (
            "clavicle",
            "scapula",
            "upperarm",
            "upperarm_twist",
            "lowerarm",
            "lowerarm_twist",
            "hand",
            "grip_socket",
            "thumb_01",
            "thumb_02",
            "thumb_03",
            "index_01",
            "index_02",
            "index_03",
            "middle_01",
            "middle_02",
            "middle_03",
            "ring_01",
            "ring_02",
            "ring_03",
            "pinky_01",
            "pinky_02",
            "pinky_03",
            "thigh",
            "thigh_twist",
            "calf",
            "foot",
            "ball",
            "heel_socket",
        )
    ],
]


def deg2rad(deg: float) -> float:
    return deg * math.pi / 180.0


def fmt(vals: list[float] | tuple[float, ...] | np.ndarray) -> str:
    return " ".join(f"{float(v):.6f}" for v in vals)


def load_rest_spec(rest_json_path: Path) -> dict[str, Any] | None:
    if rest_json_path.exists():
        with rest_json_path.open("r", encoding="utf-8") as f:
            return json.load(f)
    return None


def _fallback_rig_dims_bones() -> dict[str, dict[str, Any]]:
    """Fallback 1.80 m RIG_DIMS hierarchy when mannequin_v2_rest.json is not present."""
    d = RIG_DIMS
    ankle_y = d["ankleHeight"]
    knee_y = ankle_y + d["shin"]
    hip_y = knee_y + d["thigh"]
    pelvis_y = hip_y + 0.025
    spine_seg = d["torsoHeight"] / 4.0
    thorax_top_y = pelvis_y + 0.05 + d["torsoHeight"]
    neck_top_y = thorax_top_y + d["neckLen"]
    sh_x = d["shoulderHalfWidth"]
    hip_x = d["hipHalfWidth"]
    ua_len = d["upperArm"]
    fa_len = d["forearm"]

    bones: dict[str, dict[str, Any]] = {
        "root": {"parent": None, "head_gltf": [0.0, 0.0, 0.0], "tail_gltf": [0.0, 0.08, 0.0], "length": 0.08},
        "pelvis": {"parent": "root", "head_gltf": [0.0, pelvis_y, 0.0], "tail_gltf": [0.0, pelvis_y + 0.05, 0.0], "length": 0.05},
        "spine_01": {"parent": "pelvis", "head_gltf": [0.0, pelvis_y + 0.05, 0.0], "tail_gltf": [0.0, pelvis_y + 0.05 + spine_seg, 0.0], "length": spine_seg},
        "spine_02": {"parent": "spine_01", "head_gltf": [0.0, pelvis_y + 0.05 + spine_seg, 0.0], "tail_gltf": [0.0, pelvis_y + 0.05 + 2 * spine_seg, 0.0], "length": spine_seg},
        "spine_03": {"parent": "spine_02", "head_gltf": [0.0, pelvis_y + 0.05 + 2 * spine_seg, 0.0], "tail_gltf": [0.0, pelvis_y + 0.05 + 3 * spine_seg, 0.0], "length": spine_seg},
        "spine_04": {"parent": "spine_03", "head_gltf": [0.0, pelvis_y + 0.05 + 3 * spine_seg, 0.0], "tail_gltf": [0.0, thorax_top_y, 0.0], "length": spine_seg},
        "neck_01": {"parent": "spine_04", "head_gltf": [0.0, thorax_top_y, 0.0], "tail_gltf": [0.0, neck_top_y, 0.0], "length": d["neckLen"]},
        "head": {"parent": "neck_01", "head_gltf": [0.0, neck_top_y, 0.0], "tail_gltf": [0.0, 1.800, 0.0], "length": 1.800 - neck_top_y},
    }
    sh_y = thorax_top_y - 0.052
    for side_tag, sx in (("l", 1.0), ("r", -1.0)):
        elbow_y = sh_y - ua_len
        wrist_y = elbow_y - fa_len
        bones[f"clavicle_{side_tag}"] = {"parent": "spine_04", "head_gltf": [sx * 0.032, thorax_top_y - 0.035, 0.015], "tail_gltf": [sx * 0.118, sh_y + 0.01, 0.005], "length": 0.09}
        bones[f"scapula_{side_tag}"] = {"parent": f"clavicle_{side_tag}", "head_gltf": [sx * 0.118, sh_y + 0.01, 0.005], "tail_gltf": [sx * sh_x, sh_y, 0.0], "length": 0.08}
        bones[f"upperarm_{side_tag}"] = {"parent": f"scapula_{side_tag}", "head_gltf": [sx * sh_x, sh_y, 0.0], "tail_gltf": [sx * sh_x, elbow_y, 0.0], "length": ua_len}
        bones[f"upperarm_twist_{side_tag}"] = {"parent": f"upperarm_{side_tag}", "head_gltf": [sx * sh_x, sh_y, 0.0], "tail_gltf": [sx * sh_x, sh_y - ua_len * 0.5, 0.0], "length": ua_len * 0.5}
        bones[f"lowerarm_{side_tag}"] = {"parent": f"upperarm_{side_tag}", "head_gltf": [sx * sh_x, elbow_y, 0.0], "tail_gltf": [sx * sh_x, wrist_y, 0.0], "length": fa_len}
        bones[f"lowerarm_twist_{side_tag}"] = {"parent": f"lowerarm_{side_tag}", "head_gltf": [sx * sh_x, elbow_y - fa_len * 0.45, 0.0], "tail_gltf": [sx * sh_x, wrist_y, 0.0], "length": fa_len * 0.55}
        bones[f"hand_{side_tag}"] = {"parent": f"lowerarm_{side_tag}", "head_gltf": [sx * sh_x, wrist_y, 0.0], "tail_gltf": [sx * sh_x, wrist_y - 0.085, 0.0], "length": 0.085}
        bones[f"grip_socket_{side_tag}"] = {"parent": f"hand_{side_tag}", "head_gltf": [sx * sh_x, wrist_y - 0.042, 0.016], "tail_gltf": [sx * sh_x, wrist_y - 0.062, 0.016], "length": 0.02}
        for fname, bx in (("thumb", -0.018), ("index", -0.012), ("middle", 0.0), ("ring", 0.012), ("pinky", 0.022)):
            for p_idx in (1, 2, 3):
                bname = f"{fname}_0{p_idx}_{side_tag}"
                pb = f"hand_{side_tag}" if p_idx == 1 else f"{fname}_0{p_idx - 1}_{side_tag}"
                y0 = wrist_y - 0.082 - (p_idx - 1) * 0.022
                bones[bname] = {"parent": pb, "head_gltf": [sx * (sh_x + bx), y0, 0.0], "tail_gltf": [sx * (sh_x + bx), y0 - 0.022, 0.0], "length": 0.022}
        bones[f"thigh_{side_tag}"] = {"parent": "pelvis", "head_gltf": [sx * hip_x, hip_y, 0.0], "tail_gltf": [sx * hip_x, knee_y, 0.0], "length": d["thigh"]}
        bones[f"thigh_twist_{side_tag}"] = {"parent": f"thigh_{side_tag}", "head_gltf": [sx * hip_x, hip_y, 0.0], "tail_gltf": [sx * hip_x, hip_y - d["thigh"] * 0.5, 0.0], "length": d["thigh"] * 0.5}
        bones[f"calf_{side_tag}"] = {"parent": f"thigh_{side_tag}", "head_gltf": [sx * hip_x, knee_y, 0.0], "tail_gltf": [sx * hip_x, ankle_y, 0.0], "length": d["shin"]}
        bones[f"foot_{side_tag}"] = {"parent": f"calf_{side_tag}", "head_gltf": [sx * hip_x, ankle_y, 0.0], "tail_gltf": [sx * hip_x, 0.025, 0.140], "length": 0.14}
        bones[f"ball_{side_tag}"] = {"parent": f"foot_{side_tag}", "head_gltf": [sx * hip_x, 0.025, 0.140], "tail_gltf": [sx * hip_x, 0.020, 0.215], "length": 0.075}
        bones[f"heel_socket_{side_tag}"] = {"parent": f"foot_{side_tag}", "head_gltf": [sx * hip_x, 0.0, -0.025], "tail_gltf": [sx * hip_x, 0.0, 0.015], "length": 0.04}
    return bones


def _joint_specs_for_bone(bname: str, rest_bend: dict[str, float]) -> list[dict[str, Any]]:
    """
    Returns Section 4.2 Physiological Joint ROM definitions per canonical bone.
    When `mannequin_v2_rest.json` provides `restBendOffsetsDeg`, elbow and knee ranges
    are shifted cleanly so anatomical 0 deg extension and +145 deg flexion map accurately
    from the glTF rest pose.
    """
    if bname == "root":
        return [{"type": "free", "name": "root_free"}]
    if bname == "pelvis":
        return []
    if bname in ("spine_01", "spine_02"):
        return [
            {"name": f"{bname}_flex", "axis": [1, 0, 0], "range_deg": (-5.25, 11.375), "damping": 4.0},
            {"name": f"{bname}_lat", "axis": [0, 0, 1], "range_deg": (-5.25, 5.25), "damping": 4.0},
            {"name": f"{bname}_twist", "axis": [0, 1, 0], "range_deg": (-7.0, 7.0), "damping": 3.5},
        ]
    if bname in ("spine_03", "spine_04"):
        return [
            {"name": f"{bname}_flex", "axis": [1, 0, 0], "range_deg": (-9.75, 21.125), "damping": 4.0},
            {"name": f"{bname}_lat", "axis": [0, 0, 1], "range_deg": (-9.75, 9.75), "damping": 4.0},
            {"name": f"{bname}_twist", "axis": [0, 1, 0], "range_deg": (-13.0, 13.0), "damping": 3.5},
        ]
    if bname == "neck_01":
        return [
            {"name": "neck_01_flex", "axis": [1, 0, 0], "range_deg": (-22.5, 25.0), "damping": 2.0},
            {"name": "neck_01_lat", "axis": [0, 0, 1], "range_deg": (-17.5, 17.5), "damping": 2.0},
            {"name": "neck_01_yaw", "axis": [0, 1, 0], "range_deg": (-32.5, 32.5), "damping": 1.8},
        ]
    if bname == "head":
        return [
            {"name": "head_flex", "axis": [1, 0, 0], "range_deg": (-22.5, 25.0), "damping": 1.5},
            {"name": "head_lat", "axis": [0, 0, 1], "range_deg": (-17.5, 17.5), "damping": 1.5},
            {"name": "head_yaw", "axis": [0, 1, 0], "range_deg": (-32.5, 32.5), "damping": 1.5},
        ]
    if bname.startswith("clavicle_"):
        s = 1.0 if bname.endswith("_l") else -1.0
        return [
            {"name": f"{bname}_elev", "axis": [0, 0, s], "range_deg": (-8.0, 32.0), "damping": 2.0},
            {"name": f"{bname}_protr", "axis": [0, s, 0], "range_deg": (-15.0, 22.0), "damping": 2.0},
        ]
    if bname.startswith("scapula_"):
        s = 1.0 if bname.endswith("_l") else -1.0
        return [{"name": f"{bname}_axial", "axis": [s, 0, 0], "range_deg": (-10.0, 10.0), "damping": 1.5}]
    if bname.startswith("upperarm_twist_"):
        return [{"name": bname, "axis": [0, 1, 0], "range_deg": (-42.5, 42.5), "damping": 0.5}]
    if bname.startswith("upperarm_"):
        s = 1.0 if bname.endswith("_l") else -1.0
        return [
            {"name": f"{bname}_flex", "axis": [1, 0, 0], "range_deg": (-50.0, 175.0), "damping": 2.0},
            {"name": f"{bname}_abd", "axis": [0, 0, -s], "range_deg": (-45.0, 170.0), "damping": 2.0},
            {"name": f"{bname}_twist", "axis": [0, 1, 0], "range_deg": (-70.0, 85.0), "damping": 1.5},
        ]
    if bname.startswith("lowerarm_twist_"):
        return [{"name": bname, "axis": [0, 1, 0], "range_deg": (-85.0, 85.0), "damping": 0.4}]
    if bname.startswith("lowerarm_"):
        side = "l" if bname.endswith("_l") else "r"
        off = float(rest_bend.get(f"elbow_{side}", 0.0))
        return [{"name": f"{bname}_flex", "axis": [1, 0, 0], "range_deg": (0.0 - off, 145.0 - off), "damping": 1.5}]
    if bname.startswith("hand_"):
        s = 1.0 if bname.endswith("_l") else -1.0
        return [
            {"name": f"{bname}_flex", "axis": [1, 0, 0], "range_deg": (-70.0, 75.0), "damping": 0.8},
            {"name": f"{bname}_dev", "axis": [0, 0, s], "range_deg": (-20.0, 35.0), "damping": 0.8},
            {"name": f"{bname}_roll", "axis": [0, 1, 0], "range_deg": (-25.0, 25.0), "damping": 0.5},
        ]
    if bname.startswith("grip_socket_") or bname.startswith("heel_socket_"):
        return []
    if any(bname.startswith(f) for f in ("thumb_", "index_", "middle_", "ring_", "pinky_")):
        return [{"name": f"{bname}_flex", "axis": [1, 0, 0], "range_deg": (-10.0, 90.0), "damping": 0.1}]
    if bname.startswith("thigh_twist_"):
        return [{"name": bname, "axis": [0, 1, 0], "range_deg": (-20.0, 20.0), "damping": 0.8}]
    if bname.startswith("thigh_"):
        s = 1.0 if bname.endswith("_l") else -1.0
        return [
            {"name": f"{bname}_flex", "axis": [1, 0, 0], "range_deg": (-20.0, 125.0), "damping": 3.0},
            {"name": f"{bname}_abd", "axis": [0, 0, -s], "range_deg": (-15.0, 45.0), "damping": 3.0},
            {"name": f"{bname}_twist", "axis": [0, 1, 0], "range_deg": (-35.0, 40.0), "damping": 2.0},
        ]
    if bname.startswith("calf_"):
        side = "l" if bname.endswith("_l") else "r"
        off = float(rest_bend.get(f"knee_{side}", 0.0))
        return [{"name": f"{bname}_flex", "axis": [1, 0, 0], "range_deg": (0.0 - off, 145.0 - off), "damping": 2.5}]
    if bname.startswith("foot_"):
        s = 1.0 if bname.endswith("_l") else -1.0
        return [
            {"name": f"{bname}_dorsi", "axis": [1, 0, 0], "range_deg": (-50.0, 35.0), "damping": 1.2},
            {"name": f"{bname}_inv", "axis": [0, 0, s], "range_deg": (-15.0, 15.0), "damping": 1.0},
            {"name": f"{bname}_yaw", "axis": [0, 1, 0], "range_deg": (-10.0, 10.0), "damping": 0.8},
        ]
    if bname.startswith("ball_"):
        return [{"name": f"{bname}_toe", "axis": [1, 0, 0], "range_deg": (-15.0, 65.0), "damping": 0.5}]
    return []


def _compute_gltf_world_frames(gltf_nodes: dict[str, Any]) -> dict[str, tuple[np.ndarray, Rotation]]:
    cache: dict[str, tuple[np.ndarray, Rotation]] = {}

    def resolve(name: str) -> tuple[np.ndarray, Rotation]:
        if name in cache:
            return cache[name]
        nd = gltf_nodes[name]
        t = np.array(nd["t"], dtype=float)
        r = Rotation.from_quat(nd["r"])  # scipy uses [x, y, z, w], matching glTF
        p = nd["parent"]
        if p is None or p == "FormaArmature" or p not in gltf_nodes:
            cache[name] = (t, r)
        else:
            pt, pr = resolve(p)
            cache[name] = (pt + pr.apply(t), pr * r)
        return cache[name]

    for k in gltf_nodes:
        if k != "FormaArmature":
            resolve(k)
    return cache


def _resolve_collision_proxies(
    rest_spec: dict[str, Any] | None,
    bones: dict[str, dict[str, Any]],
    world_frames: dict[str, tuple[np.ndarray, Rotation]],
) -> tuple[dict[str, list[dict[str, Any]]], list[tuple[str, str]], list[tuple[str, str]], list[tuple[str, str]]]:
    """
    Returns:
    - proxies_by_bone: boneName -> list of MuJoCo geom specs
    - adjacent_excluded_pairs
    - contact_allowed_pairs
    - forbidden_pairs
    """
    if rest_spec and isinstance(rest_spec.get("collisionProxies"), dict):
        cp = rest_spec["collisionProxies"]
        proxies_raw = cp["proxies"]
        pairs_raw = cp["pairs"]
    else:
        # Fallback calibrated 18 proxies
        proxies_raw = [
            {"name": "pelvis", "kind": "capsule", "boneA": "pelvis", "boneB": "spine_01", "useTailB": False, "radius": 0.1536, "trimStart": 0.0, "trimEnd": 0.0},
            {"name": "abdomen", "kind": "capsule", "boneA": "spine_01", "boneB": "spine_03", "useTailB": False, "radius": 0.1465, "trimStart": 0.05, "trimEnd": 0.05},
            {"name": "thorax", "kind": "capsule", "boneA": "spine_02", "boneB": "spine_04", "useTailB": False, "radius": 0.1771, "trimStart": 0.1, "trimEnd": 0.05},
            {"name": "head", "kind": "capsule", "boneA": "neck_01", "boneB": "head", "useTailB": True, "radius": 0.1252, "trimStart": 0.25, "trimEnd": 0.12},
            {"name": "upperarm_l", "kind": "capsule", "boneA": "upperarm_l", "boneB": "lowerarm_l", "useTailB": False, "radius": 0.0515, "trimStart": 0.14, "trimEnd": 0.08},
            {"name": "upperarm_r", "kind": "capsule", "boneA": "upperarm_r", "boneB": "lowerarm_r", "useTailB": False, "radius": 0.0515, "trimStart": 0.14, "trimEnd": 0.08},
            {"name": "lowerarm_l", "kind": "capsule", "boneA": "lowerarm_l", "boneB": "hand_l", "useTailB": False, "radius": 0.0368, "trimStart": 0.08, "trimEnd": 0.08},
            {"name": "lowerarm_r", "kind": "capsule", "boneA": "lowerarm_r", "boneB": "hand_r", "useTailB": False, "radius": 0.0368, "trimStart": 0.08, "trimEnd": 0.08},
            {"name": "hand_l", "kind": "capsule", "boneA": "hand_l", "boneB": "middle_02_l", "useTailB": False, "radius": 0.0383, "trimStart": 0.0, "trimEnd": 0.0},
            {"name": "hand_r", "kind": "capsule", "boneA": "hand_r", "boneB": "middle_02_r", "useTailB": False, "radius": 0.0383, "trimStart": 0.0, "trimEnd": 0.0},
            {"name": "thigh_l", "kind": "capsule", "boneA": "thigh_l", "boneB": "calf_l", "useTailB": False, "radius": 0.0944, "trimStart": 0.14, "trimEnd": 0.08},
            {"name": "thigh_r", "kind": "capsule", "boneA": "thigh_r", "boneB": "calf_r", "useTailB": False, "radius": 0.0944, "trimStart": 0.14, "trimEnd": 0.08},
            {"name": "calf_l", "kind": "capsule", "boneA": "calf_l", "boneB": "foot_l", "useTailB": False, "radius": 0.0691, "trimStart": 0.08, "trimEnd": 0.1},
            {"name": "calf_r", "kind": "capsule", "boneA": "calf_r", "boneB": "foot_r", "useTailB": False, "radius": 0.0691, "trimStart": 0.08, "trimEnd": 0.1},
            {"name": "foot_l", "kind": "obb", "bone": "foot_l", "halfExtents": [0.0487, 0.0469, 0.1194], "localCenterGltf": [0.0091, -0.0231, 0.06595]},
            {"name": "foot_r", "kind": "obb", "bone": "foot_r", "halfExtents": [0.0487, 0.0469, 0.1194], "localCenterGltf": [-0.0091, -0.0231, 0.06595]},
            {"name": "deltoid_l", "kind": "sphere", "bone": "upperarm_l", "localOffsetGltf": [0.0, 0.012, 0.0], "radius": 0.068},
            {"name": "deltoid_r", "kind": "sphere", "bone": "upperarm_r", "localOffsetGltf": [0.0, 0.012, 0.0], "radius": 0.068},
        ]
        pairs_raw = []

    proxies_by_bone: dict[str, list[dict[str, Any]]] = {}
    proxy_bone_map: dict[str, str] = {}

    for pr in proxies_raw:
        pname = f"col_{pr['name']}"
        kind = pr["kind"]
        if kind == "capsule":
            ba = pr["boneA"]
            bb = pr["boneB"]
            pos_a = np.array(bones[ba]["head_gltf"], dtype=float)
            pos_b = np.array(bones[bb]["tail_gltf"] if pr.get("useTailB") else bones[bb]["head_gltf"], dtype=float)
            span = pos_b - pos_a
            p0 = pos_a + span * float(pr.get("trimStart", 0.0))
            p1 = pos_b - span * float(pr.get("trimEnd", 0.0))
            if np.linalg.norm(p1 - p0) < 1e-4:
                p1 = p0 + np.array([0.0, 0.01, 0.0])
            wa_pos, wa_rot = world_frames[ba]
            loc0 = wa_rot.inv().apply(p0 - wa_pos)
            loc1 = wa_rot.inv().apply(p1 - wa_pos)
            spec = {
                "name": pname,
                "bone": ba,
                "type": "capsule",
                "fromto": [float(v) for v in loc0] + [float(v) for v in loc1],
                "size": [float(pr["radius"])],
            }
            proxies_by_bone.setdefault(ba, []).append(spec)
            proxy_bone_map[pname] = ba
        elif kind == "obb":
            b = pr["bone"]
            center = pr.get("localCenterBone") or pr["localCenterGltf"]
            spec: dict[str, Any] = {
                "name": pname,
                "bone": b,
                "type": "box",
                "pos": [float(v) for v in center],
                "size": [float(v) for v in pr["halfExtents"]],
            }
            if "localQuatBone" in pr:
                qx, qy, qz, qw = [float(v) for v in pr["localQuatBone"]]
                spec["quat"] = [qw, qx, qy, qz]
            proxies_by_bone.setdefault(b, []).append(spec)
            proxy_bone_map[pname] = b
        elif kind == "sphere":
            b = pr["bone"]
            offset = pr.get("localOffsetBone") or pr["localOffsetGltf"]
            spec = {
                "name": pname,
                "bone": b,
                "type": "sphere",
                "pos": [float(v) for v in offset],
                "size": [float(pr["radius"])],
            }
            proxies_by_bone.setdefault(b, []).append(spec)
            proxy_bone_map[pname] = b

    adjacent_excluded = [
        ("col_pelvis", "col_abdomen"),
        ("col_pelvis", "col_thigh_l"),
        ("col_pelvis", "col_thigh_r"),
        ("col_abdomen", "col_thorax"),
        ("col_thorax", "col_head"),
        ("col_thorax", "col_deltoid_l"),
        ("col_thorax", "col_deltoid_r"),
        ("col_deltoid_l", "col_upperarm_l"),
        ("col_deltoid_r", "col_upperarm_r"),
        ("col_upperarm_l", "col_lowerarm_l"),
        ("col_upperarm_r", "col_lowerarm_r"),
        ("col_lowerarm_l", "col_hand_l"),
        ("col_lowerarm_r", "col_hand_r"),
        ("col_thigh_l", "col_calf_l"),
        ("col_thigh_r", "col_calf_r"),
        ("col_calf_l", "col_foot_l"),
        ("col_calf_r", "col_foot_r"),
    ]

    if pairs_raw:
        contact_allowed = [(f"col_{p['a']}", f"col_{p['b']}") for p in pairs_raw if p["rule"] == "contact_allowed"]
        forbidden = [(f"col_{p['a']}", f"col_{p['b']}") for p in pairs_raw if p["rule"] == "forbidden"]
    else:
        contact_allowed = [
            ("col_pelvis", "col_hand_l"),
            ("col_pelvis", "col_hand_r"),
            ("col_abdomen", "col_thigh_l"),
            ("col_abdomen", "col_thigh_r"),
            ("col_thorax", "col_hand_l"),
            ("col_thorax", "col_hand_r"),
            ("col_lowerarm_l", "col_thigh_l"),
            ("col_lowerarm_r", "col_thigh_r"),
            ("col_hand_l", "col_hand_r"),
            ("col_hand_l", "col_thigh_l"),
            ("col_hand_r", "col_thigh_r"),
        ]
        all_names = list(proxy_bone_map.keys())
        excl = {tuple(sorted(x)) for x in adjacent_excluded + contact_allowed}
        forbidden = []
        for i in range(len(all_names)):
            for j in range(i + 1, len(all_names)):
                pair = tuple(sorted((all_names[i], all_names[j])))
                if pair not in excl:
                    forbidden.append((pair[0], pair[1]))

    return proxies_by_bone, adjacent_excluded, contact_allowed, forbidden


def build_forma_v2_xml(rest_spec: dict[str, Any] | None = None) -> tuple[str, dict[str, Any]]:
    use_gltf_nodes = bool(rest_spec and isinstance(rest_spec.get("gltfNodes"), dict) and isinstance(rest_spec.get("bones"), dict))
    if use_gltf_nodes:
        assert rest_spec is not None
        bones = rest_spec["bones"]
        gltf_nodes = rest_spec["gltfNodes"]
        world_frames = _compute_gltf_world_frames(gltf_nodes)
        rest_bend = rest_spec.get("restBendOffsetsDeg", {})
    else:
        bones = _fallback_rig_dims_bones()
        gltf_nodes = {}
        world_frames = {
            bname: (np.array(binfo["head_gltf"], dtype=float), Rotation.identity())
            for bname, binfo in bones.items()
        }
        rest_bend = {}

    assert all(b in bones for b in CANONICAL_66_BONES), "Missing canonical bone in rest spec"
    assert len(bones) == 66, f"Expected 66 canonical bones, got {len(bones)}"

    children_map: dict[str | None, list[str]] = {}
    for bname in CANONICAL_66_BONES:
        binfo = bones[bname]
        children_map.setdefault(binfo["parent"], []).append(bname)

    proxies_by_bone, adj_excl, contact_allowed, forbidden = _resolve_collision_proxies(
        rest_spec, bones, world_frames
    )
    proxy_to_bone: dict[str, str] = {}
    for bname, plist in proxies_by_bone.items():
        for p in plist:
            proxy_to_bone[p["name"]] = bname

    root_el = ET.Element("mujoco", {"model": "forma_v2"})
    ET.SubElement(root_el, "compiler", {"angle": "radian", "coordinate": "local", "inertiafromgeom": "auto"})
    ET.SubElement(root_el, "option", {"gravity": "0 -9.81 0", "timestep": "0.005"})

    default_el = ET.SubElement(root_el, "default")
    ET.SubElement(default_el, "joint", {"armature": "0.01", "limited": "true"})
    ET.SubElement(default_el, "geom", {"rgba": "0.92 0.89 0.84 1", "contype": "1", "conaffinity": "7"})

    worldbody = ET.SubElement(root_el, "worldbody")
    ET.SubElement(
        worldbody,
        "geom",
        {
            "name": "studio_floor",
            "type": "plane",
            "pos": "0 0 0",
            "zaxis": "0 1 0",
            "size": "4 4 0.1",
            "contype": "4",
            "conaffinity": "3",
            "rgba": "0.14 0.17 0.24 1",
        },
    )

    def emit_body(parent_el: ET.Element, bname: str) -> None:
        binfo = bones[bname]
        if use_gltf_nodes and bname in gltf_nodes:
            nd = gltf_nodes[bname]
            rel_pos = nd["t"]
            qx, qy, qz, qw = nd["r"]
            quat_str = f"{qw:.6f} {qx:.6f} {qy:.6f} {qz:.6f}"
        else:
            p = binfo["parent"]
            if p is None:
                rel_pos = binfo["head_gltf"]
            else:
                rel_pos = [binfo["head_gltf"][i] - bones[p]["head_gltf"][i] for i in range(3)]
            quat_str = "1 0 0 0"

        body_el = ET.SubElement(parent_el, "body", {"name": bname, "pos": fmt(rel_pos), "quat": quat_str})
        ET.SubElement(
            body_el,
            "inertial",
            {"pos": "0 0 0", "mass": "0.01" if "socket" in bname else "1.0", "diaginertia": "0.001 0.001 0.001"},
        )

        for j in _joint_specs_for_bone(bname, rest_bend):
            if j.get("type") == "free":
                ET.SubElement(body_el, "freejoint", {"name": j["name"]})
            else:
                r0, r1 = j["range_deg"]
                ET.SubElement(
                    body_el,
                    "joint",
                    {
                        "name": j["name"],
                        "type": "hinge",
                        "axis": fmt(j["axis"]),
                        "range": f"{deg2rad(r0):.6f} {deg2rad(r1):.6f}",
                        "damping": str(j.get("damping", 1.0)),
                    },
                )

        # Visual bone segment in body local frame (+Y along bone length)
        wpos, wrot = world_frames[bname]
        tail_world = np.array(binfo["tail_gltf"], dtype=float)
        local_tail = wrot.inv().apply(tail_world - wpos)
        length = float(np.linalg.norm(local_tail))
        if length > 1e-4 and bname != "root" and "socket" not in bname:
            ET.SubElement(
                body_el,
                "geom",
                {
                    "name": f"vis_{bname}",
                    "type": "capsule",
                    "fromto": f"0 0 0 {fmt(local_tail)}",
                    "size": "0.012" if any(f in bname for f in ("thumb", "index", "middle", "ring", "pinky")) else "0.020",
                    "contype": "0",
                    "conaffinity": "0",
                    "rgba": "0.88 0.84 0.78 0.45",
                },
            )

        if bname in ("grip_socket_l", "grip_socket_r", "heel_socket_l", "heel_socket_r"):
            ET.SubElement(body_el, "site", {"name": bname, "pos": "0 0 0", "size": "0.016", "rgba": "0.89 0.34 0.23 1"})
        if bname == "head":
            ET.SubElement(body_el, "site", {"name": "site_head_top", "pos": fmt(local_tail), "size": "0.015", "rgba": "0.2 0.8 0.9 1"})

        for p in proxies_by_bone.get(bname, []):
            attrs: dict[str, str] = {
                "name": p["name"],
                "type": p["type"],
                "contype": "1",
                "conaffinity": "7",
                "rgba": "0.22 0.65 0.85 0.35",
            }
            if "fromto" in p:
                attrs["fromto"] = fmt(p["fromto"])
            if "pos" in p:
                attrs["pos"] = fmt(p["pos"])
            if "quat" in p:
                attrs["quat"] = fmt(p["quat"])
            attrs["size"] = fmt(p["size"])
            ET.SubElement(body_el, "geom", attrs)

        for child in children_map.get(bname, []):
            emit_body(body_el, child)

    for top_b in children_map.get(None, []):
        emit_body(worldbody, top_b)

    eq_el = ET.SubElement(root_el, "equality")
    for side in ("l", "r"):
        ET.SubElement(
            eq_el,
            "joint",
            {"joint1": f"upperarm_twist_{side}", "joint2": f"upperarm_{side}_twist", "polycoef": "0 0.5 0 0 0"},
        )
        ET.SubElement(
            eq_el,
            "joint",
            {"joint1": f"thigh_twist_{side}", "joint2": f"thigh_{side}_twist", "polycoef": "0 0.5 0 0 0"},
        )

    contact_el = ET.SubElement(root_el, "contact")
    excluded_body_pairs: set[tuple[str, str]] = set()
    for a, b in adj_excl + contact_allowed:
        if a in proxy_to_bone and b in proxy_to_bone:
            ba, bb = proxy_to_bone[a], proxy_to_bone[b]
            if ba == bb:
                continue
            key = tuple(sorted((ba, bb)))
            if key not in excluded_body_pairs:
                excluded_body_pairs.add(key)
                ET.SubElement(contact_el, "exclude", {"body1": ba, "body2": bb})

    pair_manifest = {
        "syncedFromRestJson": use_gltf_nodes,
        "proxyCount": len(proxy_to_bone),
        "boneCount": len(bones),
        "statureMeters": 1.800,
        "minimumDistanceMeters": 0.008,
        "detectionDistanceMeters": 0.040,
        "contactAllowedMaxCompressionMeters": 0.012,
        "equipmentContactAllowedMaxCompressionMeters": 0.010,
        "adjacentExcludedPairs": [list(p) for p in adj_excl],
        "contactAllowedPairs": [list(p) for p in contact_allowed],
        "equipmentContactAllowedPairs": [
            {"station": "legPress", "bodyGeom": "col_pelvis", "equipGeom": "lp_seat", "rule": "contact_allowed", "maxCompressionMeters": 0.010},
            {"station": "legPress", "bodyGeom": "col_pelvis", "equipGeom": "lp_back", "rule": "contact_allowed", "maxCompressionMeters": 0.010},
            {"station": "legPress", "bodyGeom": "col_abdomen", "equipGeom": "lp_back", "rule": "contact_allowed", "maxCompressionMeters": 0.010},
            {"station": "legPress", "bodyGeom": "col_thorax", "equipGeom": "lp_back", "rule": "contact_allowed", "maxCompressionMeters": 0.010},
            {"station": "legPress", "bodyGeom": "col_head", "equipGeom": "lp_back", "rule": "contact_allowed", "maxCompressionMeters": 0.010},
            {"station": "legPress", "bodyGeom": "col_foot_l", "equipGeom": "lp_footplate", "rule": "contact_allowed", "maxCompressionMeters": 0.010},
            {"station": "legPress", "bodyGeom": "col_foot_r", "equipGeom": "lp_footplate", "rule": "contact_allowed", "maxCompressionMeters": 0.010},
            {"station": "pecDeck", "bodyGeom": "col_pelvis", "equipGeom": "pd_seat", "rule": "contact_allowed", "maxCompressionMeters": 0.010},
            {"station": "pecDeck", "bodyGeom": "col_thorax", "equipGeom": "pd_back", "rule": "contact_allowed", "maxCompressionMeters": 0.010},
            {"station": "cableTower", "bodyGeom": "col_thigh_l", "equipGeom": "lat_pad", "rule": "contact_allowed", "maxCompressionMeters": 0.010},
            {"station": "cableTower", "bodyGeom": "col_thigh_r", "equipGeom": "lat_pad", "rule": "contact_allowed", "maxCompressionMeters": 0.010},
            {"station": "cableTower", "bodyGeom": "col_foot_l", "equipGeom": "foot_plate_l", "rule": "contact_allowed", "maxCompressionMeters": 0.010},
            {"station": "cableTower", "bodyGeom": "col_foot_r", "equipGeom": "foot_plate_r", "rule": "contact_allowed", "maxCompressionMeters": 0.010},
        ],
        "forbiddenPairs": [list(p) for p in forbidden],
    }

    ET.indent(root_el, space="  ")
    xml_str = '<?xml version="1.0" encoding="utf-8"?>\n' + ET.tostring(root_el, encoding="unicode") + "\n"
    return xml_str, pair_manifest


def _equipment_definitions() -> list[dict[str, Any]]:
    """
    Canonical 44+ station definitions matching `reboot/workout/studio3d/equipmentInteraction.ts` 1:1.
    Free-joint auxiliary bodies (`topLevelBodies`) are emitted at top level in `<mujocoinclude>`
    since MuJoCo requires `<freejoint>` to be a direct child of `<worldbody>`.
    """
    return [
        # --- 10 SUPPORT SURFACES (+ benchRack companion) ---
        {
            "id": "floorMat",
            "pos": [0, 0.012, 0],
            "geoms": [{"name": "mat_slab", "type": "box", "pos": [0, 0, 0], "size": [0.42, 0.012, 0.97], "contype": 4, "conaffinity": 3, "rgba": "0.25 0.49 0.39 1"}],
        },
        {
            "id": "flatBench",
            "pos": [0, 0, 0],
            "joints": [{"name": "flatBench_riser_y", "type": "slide", "axis": [0, 1, 0], "range": [0.0, 0.24]}],
            "geoms": [
                {"name": "fb_pad", "type": "box", "pos": [0, 0.398, -0.02], "size": [0.16, 0.042, 0.61], "contype": 4, "conaffinity": 3, "rgba": "0.14 0.17 0.25 1"},
                {"name": "fb_frame", "type": "box", "pos": [0, 0.326, -0.02], "size": [0.041, 0.034, 0.53], "contype": 2, "conaffinity": 1},
                {"name": "fb_leg_f", "type": "box", "pos": [0, 0.175, 0.42], "size": [0.21, 0.175, 0.037], "contype": 2, "conaffinity": 1},
                {"name": "fb_leg_r", "type": "box", "pos": [0, 0.175, -0.46], "size": [0.21, 0.175, 0.037], "contype": 2, "conaffinity": 1},
            ],
            "sites": [
                {"name": "site_fb_grip_l", "pos": [0.155, 0.415, -0.56]},
                {"name": "site_fb_grip_r", "pos": [-0.155, 0.415, -0.56]},
            ],
        },
        {
            "id": "benchRack",
            "pos": [0, 0, 0],
            "geoms": [
                {"name": "rack_up_l", "type": "box", "pos": [0.54, 0.68, -0.46], "euler": [0.06, 0, 0], "size": [0.034, 0.68, 0.034], "contype": 2, "conaffinity": 1},
                {"name": "rack_up_r", "type": "box", "pos": [-0.54, 0.68, -0.46], "euler": [0.06, 0, 0], "size": [0.034, 0.68, 0.034], "contype": 2, "conaffinity": 1},
                {"name": "rack_cross", "type": "box", "pos": [0, 0.045, -0.56], "size": [0.57, 0.027, 0.032], "contype": 2, "conaffinity": 1},
            ],
        },
        {
            "id": "inclineBench",
            "pos": [0, 0, 0],
            "geoms": [
                {"name": "ib_seat", "type": "box", "pos": [0, 0.4, 0.24], "euler": [-0.18, 0, 0], "size": [0.16, 0.039, 0.18], "contype": 4, "conaffinity": 3},
                {"name": "ib_base", "type": "box", "pos": [0, 0.032, 0], "size": [0.23, 0.028, 0.53], "contype": 2, "conaffinity": 1},
            ],
            "children": [
                {
                    "name": "ibBack",
                    "pos": [0, 0.44, 0.04],
                    "joints": [{"name": "ib_backrest_hinge", "type": "hinge", "axis": [1, 0, 0], "range": [0.0, 0.72]}],
                    "geoms": [{"name": "ib_back_pad", "type": "box", "pos": [0, 0.24, -0.26], "euler": [0.62, 0, 0], "size": [0.16, 0.04, 0.42], "contype": 4, "conaffinity": 3}],
                }
            ],
        },
        {
            "id": "declineBench",
            "pos": [0, 0, 0],
            "geoms": [
                {"name": "dec_pad", "type": "box", "pos": [0, 0.48, -0.04], "euler": [-0.28, 0, 0], "size": [0.16, 0.041, 0.59], "contype": 4, "conaffinity": 3},
                {"name": "dec_knee_roll", "type": "capsule", "pos": [0, 0.65, 0.56], "euler": [0, math.pi / 2, 0], "size": [0.05, 0.23], "contype": 4, "conaffinity": 3},
                {"name": "dec_ankle_roll", "type": "capsule", "pos": [0, 0.4, 0.72], "euler": [0, math.pi / 2, 0], "size": [0.05, 0.23], "contype": 4, "conaffinity": 3},
            ],
        },
        {
            "id": "preacherBench",
            "pos": [0, 0, 0],
            "geoms": [
                {"name": "pb_seat", "type": "box", "pos": [0, 0.47, -0.22], "size": [0.16, 0.036, 0.14], "contype": 4, "conaffinity": 3},
                {"name": "pb_arm_pad", "type": "box", "pos": [0, 0.868, 0.195], "euler": [0.72, 0, 0], "size": [0.27, 0.041, 0.18], "contype": 4, "conaffinity": 3},
                {"name": "pb_cradle_l", "type": "box", "pos": [0.29, 0.3, 0.44], "size": [0.021, 0.26, 0.021], "contype": 2, "conaffinity": 1},
                {"name": "pb_cradle_r", "type": "box", "pos": [-0.29, 0.3, 0.44], "size": [0.021, 0.26, 0.021], "contype": 2, "conaffinity": 1},
            ],
        },
        {
            "id": "plyoBox",
            "pos": [0, 0, 0],
            "geoms": [{"name": "plyo_box", "type": "box", "pos": [0, 0.255, 0], "size": [0.31, 0.255, 0.26], "contype": 4, "conaffinity": 3, "rgba": "0.78 0.58 0.39 1"}],
        },
        {
            "id": "studioWall",
            "pos": [0, 0, 0],
            "geoms": [{"name": "wall_panel", "type": "box", "pos": [0, 1.16, -0.44], "size": [0.77, 1.16, 0.045], "contype": 4, "conaffinity": 3, "rgba": "0.2 0.24 0.35 1"}],
        },
        {
            "id": "calfBlock",
            "pos": [0, 0.066, 0.06],
            "geoms": [{"name": "calf_block", "type": "box", "pos": [0, 0, 0], "size": [0.28, 0.074, 0.135], "contype": 4, "conaffinity": 3, "rgba": "0.78 0.58 0.39 1"}],
        },
        {
            "id": "romanChair",
            "pos": [0, 0, 0],
            "geoms": [
                {"name": "rc_hip_pads", "type": "box", "pos": [0, 0.74, 0.2], "euler": [-0.72, 0, 0], "size": [0.24, 0.043, 0.14], "contype": 4, "conaffinity": 3},
                {"name": "rc_footplate", "type": "box", "pos": [0, 0.14, -0.46], "euler": [0.72, 0, 0], "size": [0.23, 0.016, 0.14], "contype": 4, "conaffinity": 3},
                {"name": "rc_ankle_roll", "type": "capsule", "pos": [0, 0.34, -0.4], "euler": [0, math.pi / 2, 0], "size": [0.052, 0.24], "contype": 4, "conaffinity": 3},
                {"name": "rc_base", "type": "box", "pos": [0, 0.026, 0], "size": [0.34, 0.025, 0.59], "contype": 2, "conaffinity": 1},
            ],
            "sites": [{"name": "site_rc_handle_l", "pos": [0.294, 0.66, 0.32]}, {"name": "site_rc_handle_r", "pos": [-0.294, 0.66, 0.32]}],
        },
        {
            "id": "captainsChair",
            "pos": [0, 0, 0],
            "geoms": [
                {"name": "cc_arm_l", "type": "box", "pos": [0.31, 1.39, 0.04], "size": [0.065, 0.038, 0.22], "contype": 4, "conaffinity": 3},
                {"name": "cc_arm_r", "type": "box", "pos": [-0.31, 1.39, 0.04], "size": [0.065, 0.038, 0.22], "contype": 4, "conaffinity": 3},
                {"name": "cc_back", "type": "box", "pos": [0, 1.38, -0.16], "size": [0.18, 0.31, 0.04], "contype": 4, "conaffinity": 3},
                {"name": "cc_up_l", "type": "box", "pos": [0.31, 0.8, -0.24], "size": [0.034, 0.78, 0.034], "contype": 2, "conaffinity": 1},
                {"name": "cc_up_r", "type": "box", "pos": [-0.31, 0.8, -0.24], "size": [0.034, 0.78, 0.034], "contype": 2, "conaffinity": 1},
            ],
            "sites": [{"name": "site_cc_grip_l", "pos": [0.31, 1.48, 0.26]}, {"name": "site_cc_grip_r", "pos": [-0.31, 1.48, 0.26]}],
        },

        # --- 9 RIGID COUPLED BARS & FREE WEIGHTS (11 nodes) ---
        {
            "id": "barbell",
            "pos": [0, 0.9, 0.2],
            "freejoint": True,
            "geoms": [
                {"name": "bb_shaft", "type": "capsule", "pos": [0, 0, 0], "euler": [0, math.pi / 2, 0], "size": [0.0172, 0.62], "contype": 2, "conaffinity": 1, "rgba": "0.86 0.89 0.94 1"},
                {"name": "bb_plate_l", "type": "cylinder", "pos": [0.7, 0, 0], "euler": [0, math.pi / 2, 0], "size": [0.205, 0.095], "contype": 2, "conaffinity": 1, "rgba": "0.86 0.31 0.21 1"},
                {"name": "bb_plate_r", "type": "cylinder", "pos": [-0.7, 0, 0], "euler": [0, math.pi / 2, 0], "size": [0.205, 0.095], "contype": 2, "conaffinity": 1, "rgba": "0.86 0.31 0.21 1"},
            ],
            "sites": [{"name": "site_bb_grip_l", "pos": [0.34, 0, 0]}, {"name": "site_bb_grip_r", "pos": [-0.34, 0, 0]}],
        },
        {
            "id": "ezBar",
            "pos": [0, 0.9, 0.2],
            "freejoint": True,
            "geoms": [
                {"name": "ez_shaft", "type": "capsule", "pos": [0, 0.01, 0], "euler": [0, math.pi / 2, 0], "size": [0.025, 0.48], "contype": 2, "conaffinity": 1},
                {"name": "ez_plate_l", "type": "cylinder", "pos": [0.545, 0, 0], "euler": [0, math.pi / 2, 0], "size": [0.145, 0.065], "contype": 2, "conaffinity": 1},
                {"name": "ez_plate_r", "type": "cylinder", "pos": [-0.545, 0, 0], "euler": [0, math.pi / 2, 0], "size": [0.145, 0.065], "contype": 2, "conaffinity": 1},
            ],
            "sites": [{"name": "site_ez_grip_l", "pos": [0.22, 0.036, 0.018]}, {"name": "site_ez_grip_r", "pos": [-0.22, 0.036, 0.018]}],
        },
        {
            "id": "trapBar",
            "pos": [0, 0.205, 0],
            "freejoint": True,
            "geoms": [
                {"name": "trap_front", "type": "capsule", "pos": [0, 0, 0.32], "euler": [0, math.pi / 2, 0], "size": [0.018, 0.22], "contype": 2, "conaffinity": 1},
                {"name": "trap_rear", "type": "capsule", "pos": [0, 0, -0.32], "euler": [0, math.pi / 2, 0], "size": [0.018, 0.22], "contype": 2, "conaffinity": 1},
                {"name": "trap_plate_l", "type": "cylinder", "pos": [0.47, 0, 0], "euler": [0, math.pi / 2, 0], "size": [0.205, 0.085], "contype": 2, "conaffinity": 1},
                {"name": "trap_plate_r", "type": "cylinder", "pos": [-0.47, 0, 0], "euler": [0, math.pi / 2, 0], "size": [0.205, 0.085], "contype": 2, "conaffinity": 1},
            ],
            "sites": [{"name": "site_trap_grip_l", "pos": [0.34, 0.085, 0]}, {"name": "site_trap_grip_r", "pos": [-0.34, 0.085, 0]}],
        },
        {
            "id": "pullupRig",
            "pos": [0, 0, 0],
            "geoms": [
                {"name": "pu_top_bar", "type": "capsule", "pos": [0, 2.22, 0], "euler": [0, math.pi / 2, 0], "size": [0.024, 0.68], "contype": 2, "conaffinity": 1},
                {"name": "pu_up_l", "type": "box", "pos": [0.66, 1.17, 0], "size": [0.04, 1.17, 0.04], "contype": 2, "conaffinity": 1},
                {"name": "pu_up_r", "type": "box", "pos": [-0.66, 1.17, 0], "size": [0.04, 1.17, 0.04], "contype": 2, "conaffinity": 1},
            ],
            "sites": [
                {"name": "site_pu_main_l", "pos": [0.34, 2.22, 0]},
                {"name": "site_pu_main_r", "pos": [-0.34, 2.22, 0]},
                {"name": "site_pu_horn_l", "pos": [0.22, 2.22, 0.13]},
                {"name": "site_pu_horn_r", "pos": [-0.22, 2.22, 0.13]},
            ],
        },
        {
            "id": "landmine",
            "pos": [0, 0, 0],
            "geoms": [{"name": "lm_base", "type": "box", "pos": [0, 0.02, -0.78], "size": [0.16, 0.02, 0.16], "contype": 2, "conaffinity": 1}],
            "children": [
                {
                    "name": "lm_bar",
                    "pos": [0, 0.08, -0.78],
                    "joints": [
                        {"name": "lm_pitch", "type": "hinge", "axis": [1, 0, 0], "range": [-1.25, 0.05]},
                        {"name": "lm_yaw", "type": "hinge", "axis": [0, 1, 0], "range": [-1.1, 1.1]},
                    ],
                    "geoms": [
                        {"name": "lm_shaft", "type": "capsule", "pos": [0, 0, 0.81], "size": [0.02, 0.78], "contype": 2, "conaffinity": 1},
                        {"name": "lm_plate", "type": "cylinder", "pos": [0, 0, 1.44], "size": [0.18, 0.024], "contype": 2, "conaffinity": 1},
                    ],
                    "sites": [
                        {"name": "site_lm_tip", "pos": [0, 0, 1.57]},
                        {"name": "site_lm_tbar_l", "pos": [0.105, 0.115, 1.22]},
                        {"name": "site_lm_tbar_r", "pos": [-0.105, 0.115, 1.22]},
                    ],
                }
            ],
        },
        {
            "id": "dumbbellL",
            "pos": [0.28, 0.9, 0.1],
            "freejoint": True,
            "geoms": [
                {"name": "dbl_shaft", "type": "capsule", "pos": [0, 0, 0], "euler": [0, math.pi / 2, 0], "size": [0.0205, 0.094], "contype": 2, "conaffinity": 1},
                {"name": "dbl_head_p", "type": "cylinder", "pos": [0.112, 0, 0], "euler": [0, math.pi / 2, 0], "size": [0.074, 0.042], "contype": 2, "conaffinity": 1},
                {"name": "dbl_head_n", "type": "cylinder", "pos": [-0.112, 0, 0], "euler": [0, math.pi / 2, 0], "size": [0.074, 0.042], "contype": 2, "conaffinity": 1},
            ],
            "sites": [{"name": "site_db_l_grip", "pos": [0, 0, 0]}],
        },
        {
            "id": "dumbbellR",
            "pos": [-0.28, 0.9, 0.1],
            "freejoint": True,
            "geoms": [
                {"name": "dbr_shaft", "type": "capsule", "pos": [0, 0, 0], "euler": [0, math.pi / 2, 0], "size": [0.0205, 0.094], "contype": 2, "conaffinity": 1},
                {"name": "dbr_head_p", "type": "cylinder", "pos": [0.112, 0, 0], "euler": [0, math.pi / 2, 0], "size": [0.074, 0.042], "contype": 2, "conaffinity": 1},
                {"name": "dbr_head_n", "type": "cylinder", "pos": [-0.112, 0, 0], "euler": [0, math.pi / 2, 0], "size": [0.074, 0.042], "contype": 2, "conaffinity": 1},
            ],
            "sites": [{"name": "site_db_r_grip", "pos": [0, 0, 0]}],
        },
        {
            "id": "kettlebell",
            "pos": [0, 0.7, 0.2],
            "freejoint": True,
            "geoms": [
                {"name": "kb_handle", "type": "capsule", "pos": [0, 0.05, 0], "euler": [0, math.pi / 2, 0], "size": [0.016, 0.066], "contype": 2, "conaffinity": 1},
                {"name": "kb_ball", "type": "sphere", "pos": [0, -0.115, 0], "size": [0.122], "contype": 2, "conaffinity": 1, "rgba": "0.18 0.2 0.28 1"},
            ],
            "sites": [{"name": "site_kb_grip", "pos": [0, 0.05, 0]}],
        },
        {
            "id": "kettlebellR",
            "pos": [-0.24, 0.2, 0.2],
            "freejoint": True,
            "geoms": [
                {"name": "kbr_handle", "type": "capsule", "pos": [0, 0.05, 0], "euler": [0, math.pi / 2, 0], "size": [0.016, 0.066], "contype": 2, "conaffinity": 1},
                {"name": "kbr_ball", "type": "sphere", "pos": [0, -0.115, 0], "size": [0.122], "contype": 2, "conaffinity": 1},
            ],
            "sites": [{"name": "site_kbr_grip", "pos": [0, 0.05, 0]}],
        },
        {
            "id": "weightPlate",
            "pos": [0, 0.9, 0.25],
            "freejoint": True,
            "geoms": [{"name": "wp_disc", "type": "cylinder", "pos": [0, 0, 0], "size": [0.195, 0.022], "contype": 2, "conaffinity": 1}],
            "sites": [{"name": "site_wp_l", "pos": [0.165, 0, 0]}, {"name": "site_wp_r", "pos": [-0.165, 0, 0]}],
        },
        {
            "id": "medicineBall",
            "pos": [0, 0.95, 0.25],
            "freejoint": True,
            "geoms": [{"name": "mb_sphere", "type": "sphere", "pos": [0, 0, 0], "size": [0.145], "contype": 2, "conaffinity": 1}],
            "sites": [{"name": "site_mb_l", "pos": [0.145, 0, 0]}, {"name": "site_mb_r", "pos": [-0.145, 0, 0]}],
        },

        # --- 7 BODYWEIGHT / SUSPENSION / FLOOR PROPS ---
        {
            "id": "dipBars",
            "pos": [0, 0, 0],
            "geoms": [
                {"name": "dip_l", "type": "capsule", "pos": [0.3, 1.14, 0], "size": [0.025, 0.46], "contype": 2, "conaffinity": 1},
                {"name": "dip_r", "type": "capsule", "pos": [-0.3, 1.14, 0], "size": [0.025, 0.46], "contype": 2, "conaffinity": 1},
                {"name": "dip_cross", "type": "box", "pos": [0, 0.09, -0.39], "size": [0.35, 0.09, 0.034], "contype": 2, "conaffinity": 1},
            ],
            "sites": [{"name": "site_dip_l", "pos": [0.3, 1.14, 0.04]}, {"name": "site_dip_r", "pos": [-0.3, 1.14, 0.04]}],
        },
        {
            "id": "gymRings",
            "pos": [0, 0, 0],
            "geoms": [
                {"name": "gr_up_l", "type": "box", "pos": [0.66, 1.19, 0], "size": [0.038, 1.19, 0.038], "contype": 2, "conaffinity": 1},
                {"name": "gr_up_r", "type": "box", "pos": [-0.66, 1.19, 0], "size": [0.038, 1.19, 0.038], "contype": 2, "conaffinity": 1},
            ],
            "sites": [{"name": "site_gr_anchor_l", "pos": [0.32, 2.34, 0]}, {"name": "site_gr_anchor_r", "pos": [-0.32, 2.34, 0]}],
            "children": [
                {
                    "name": "ringL",
                    "pos": [0.32, 2.34, 0],
                    "joints": [{"name": "ring_pendulum_l_x", "type": "hinge", "axis": [1, 0, 0], "range": [-0.95, 0.95]}],
                    "geoms": [{"name": "ring_l_col", "type": "cylinder", "pos": [0, -1.14, 0], "size": [0.121, 0.016], "contype": 2, "conaffinity": 1}],
                    "sites": [{"name": "site_ring_grip_l", "pos": [0, -1.245, 0]}],
                },
                {
                    "name": "ringR",
                    "pos": [-0.32, 2.34, 0],
                    "joints": [{"name": "ring_pendulum_r_x", "type": "hinge", "axis": [1, 0, 0], "range": [-0.95, 0.95]}],
                    "geoms": [{"name": "ring_r_col", "type": "cylinder", "pos": [0, -1.14, 0], "size": [0.121, 0.016], "contype": 2, "conaffinity": 1}],
                    "sites": [{"name": "site_ring_grip_r", "pos": [0, -1.245, 0]}],
                },
            ],
        },
        {
            "id": "nordicAnchor",
            "pos": [0, 0, 0],
            "geoms": [
                {"name": "na_roller", "type": "capsule", "pos": [0, 0.225, -0.56], "euler": [0, math.pi / 2, 0], "size": [0.048, 0.21], "contype": 4, "conaffinity": 3},
                {"name": "na_base", "type": "box", "pos": [0, 0.016, -0.58], "size": [0.28, 0.016, 0.12], "contype": 2, "conaffinity": 1},
            ],
        },
        {
            "id": "abWheel",
            "pos": [0, 0.092, 0.28],
            "joints": [{"name": "ab_roll_z", "type": "slide", "axis": [0, 0, 1], "range": [-0.2, 0.8]}],
            "geoms": [{"name": "ab_axle", "type": "capsule", "pos": [0, 0, 0], "euler": [0, math.pi / 2, 0], "size": [0.019, 0.17], "contype": 2, "conaffinity": 1}],
            "sites": [{"name": "site_ab_l", "pos": [0.12, 0, 0]}, {"name": "site_ab_r", "pos": [-0.12, 0, 0]}],
            "children": [
                {
                    "name": "ab_wheel_spin_body",
                    "pos": [0, 0, 0],
                    "joints": [{"name": "ab_wheel_spin", "type": "hinge", "axis": [1, 0, 0], "range": [-12.0, 12.0]}],
                    "geoms": [{"name": "ab_tire", "type": "cylinder", "pos": [0, 0, 0], "euler": [0, math.pi / 2, 0], "size": [0.092, 0.04], "contype": 2, "conaffinity": 1}],
                }
            ],
        },
        {
            "id": "swissBall",
            "pos": [0, 0.32, 0.56],
            "joints": [{"name": "swiss_ball_slide_z", "type": "slide", "axis": [0, 0, 1], "range": [-1.5, 1.0]}],
            "geoms": [{"name": "sb_sphere", "type": "sphere", "pos": [0, 0, 0], "size": [0.32], "contype": 4, "conaffinity": 3}],
        },
        {
            "id": "foamRoller",
            "pos": [0, 0.099, -0.09],
            "joints": [{"name": "roller_slide_z", "type": "slide", "axis": [0, 0, 1], "range": [-0.8, 0.8]}],
            "geoms": [{"name": "fr_cyl", "type": "capsule", "pos": [0, 0, 0], "euler": [0, math.pi / 2, 0], "size": [0.075, 0.24], "contype": 4, "conaffinity": 3}],
        },
        {
            "id": "prowlerSled",
            "pos": [0, 0, 0.52],
            "joints": [{"name": "sled_drive_z", "type": "slide", "axis": [0, 0, 1], "range": [-0.2, 0.5]}],
            "geoms": [
                {"name": "sled_ski_l", "type": "box", "pos": [0.26, 0.016, 0], "size": [0.045, 0.016, 0.46], "contype": 2, "conaffinity": 1},
                {"name": "sled_ski_r", "type": "box", "pos": [-0.26, 0.016, 0], "size": [0.045, 0.016, 0.46], "contype": 2, "conaffinity": 1},
                {"name": "sled_pole_l", "type": "capsule", "pos": [0.26, 0.5, -0.34], "euler": [math.pi / 2, 0, 0], "size": [0.026, 0.48], "contype": 2, "conaffinity": 1},
                {"name": "sled_pole_r", "type": "capsule", "pos": [-0.26, 0.5, -0.34], "euler": [math.pi / 2, 0, 0], "size": [0.026, 0.48], "contype": 2, "conaffinity": 1},
            ],
            "sites": [{"name": "site_sled_l", "pos": [0.26, 0.82, -0.34]}, {"name": "site_sled_r", "pos": [-0.26, 0.82, -0.34]}],
        },

        # --- 19 ARTICULATED MACHINES, CABLES & CONDITIONING ---
        {
            "id": "smithRack",
            "pos": [0, 0, 0],
            "geoms": [
                {"name": "smr_up_l", "type": "box", "pos": [0.66, 1.12, -0.06], "size": [0.038, 1.11, 0.038], "contype": 2, "conaffinity": 1},
                {"name": "smr_up_r", "type": "box", "pos": [-0.66, 1.12, -0.06], "size": [0.038, 1.11, 0.038], "contype": 2, "conaffinity": 1},
            ],
            "children": [
                {
                    "name": "smith_bar",
                    "pos": [0, 1.2, 0.04],
                    "joints": [{"name": "smith_bar_slide_y", "type": "slide", "axis": [0, 1, 0], "range": [-0.85, 0.85]}],
                    "geoms": [{"name": "smr_bar_shaft", "type": "capsule", "pos": [0, 0, 0], "euler": [0, math.pi / 2, 0], "size": [0.0182, 0.69], "contype": 2, "conaffinity": 1}],
                    "sites": [{"name": "site_smith_l", "pos": [0.34, 0, 0]}, {"name": "site_smith_r", "pos": [-0.34, 0, 0]}],
                }
            ],
        },
        {
            "id": "legPress",
            "pos": [0, 0, 0],
            "geoms": [
                {"name": "lp_seat", "type": "box", "pos": [0, 0.2, 0.04], "size": [0.21, 0.04, 0.16], "contype": 4, "conaffinity": 3},
                {"name": "lp_back", "type": "box", "pos": [0, 0.42, -0.36], "euler": [0.72, 0, 0], "size": [0.21, 0.04, 0.39], "contype": 4, "conaffinity": 3},
            ],
            "sites": [
                {"name": "site_lp_handle_l", "pos": [0.28, 0.33, 0.04]},
                {"name": "site_lp_handle_r", "pos": [-0.28, 0.33, 0.04]},
                {"name": "site_lp_seat", "pos": [0, 0.24, 0.04]},
                {"name": "site_lp_back", "pos": [0, 0.4501, -0.3336]},
            ],
            "children": [
                {
                    "name": "legPressSled",
                    "pos": [0, 0.595, 0.412],
                    "joints": [{"name": "sled_slide", "type": "slide", "axis": [0, math.cos(0.78), math.sin(0.78)], "range": [-0.08, 0.48]}],
                    # Adjustable footplate mounted below the carriage, not parallel to its crossbar.
                    # With the spec heel offset, each sole lands on the tread 6 mm proud of the plate.
                    "geoms": [{"name": "lp_footplate", "type": "box", "pos": [0, -0.150, 0.0875], "euler": [-0.20, 0, 0], "size": [0.32, 0.23, 0.033], "contype": 4, "conaffinity": 3}],
                    "sites": [{"name": "site_lp_foot_l", "pos": [0.16, -0.168, 0.115]}, {"name": "site_lp_foot_r", "pos": [-0.16, -0.168, 0.115]}],
                }
            ],
        },
        {
            "id": "hackSquat",
            "pos": [0, 0, 0],
            "geoms": [{"name": "hs_footplate", "type": "box", "pos": [0, 0.25, 0.68], "euler": [0.72, 0, 0], "size": [0.38, 0.28, 0.028], "contype": 4, "conaffinity": 3}],
            "children": [
                {
                    "name": "hack_sled",
                    "pos": [0, 0.88, -0.14],
                    "joints": [{"name": "hack_sled_slide", "type": "slide", "axis": [0, math.cos(0.66), -math.sin(0.66)], "range": [-0.45, 0.35]}],
                    "geoms": [{"name": "hs_backpad", "type": "box", "pos": [0, 0, 0], "euler": [0.92, 0, 0], "size": [0.21, 0.043, 0.38], "contype": 4, "conaffinity": 3}],
                    "sites": [{"name": "site_hs_l", "pos": [0.22, 0.28, 0.17]}, {"name": "site_hs_r", "pos": [-0.22, 0.28, 0.17]}],
                }
            ],
        },
        {
            "id": "pecDeck",
            "pos": [0, 0, 0],
            "geoms": [
                {"name": "pd_seat", "type": "box", "pos": [0, 0.46, 0.16], "size": [0.18, 0.038, 0.17], "contype": 4, "conaffinity": 3},
                {"name": "pd_back", "type": "box", "pos": [0, 0.92, 0.02], "size": [0.15, 0.36, 0.039], "contype": 4, "conaffinity": 3},
                {"name": "pd_tower", "type": "box", "pos": [0, 0.96, -0.52], "size": [0.28, 0.94, 0.12], "contype": 2, "conaffinity": 1},
            ],
            "children": [
                {
                    "name": "pd_armL",
                    "pos": [0.26, 1.82, 0.16],
                    "joints": [{"name": "pec_arm_l_yaw", "type": "hinge", "axis": [0, 1, 0], "range": [-0.35, 3.1]}],
                    "geoms": [{"name": "pd_grip_l_col", "type": "capsule", "pos": [0, -0.84, 0.44], "euler": [math.pi / 2, 0, 0], "size": [0.023, 0.14], "contype": 2, "conaffinity": 1}],
                    "sites": [{"name": "site_pd_l", "pos": [0, -0.84, 0.44]}],
                },
                {
                    "name": "pd_armR",
                    "pos": [-0.26, 1.82, 0.16],
                    "joints": [{"name": "pec_arm_r_yaw", "type": "hinge", "axis": [0, 1, 0], "range": [-3.1, 0.35]}],
                    "geoms": [{"name": "pd_grip_r_col", "type": "capsule", "pos": [0, -0.84, 0.44], "euler": [math.pi / 2, 0, 0], "size": [0.023, 0.14], "contype": 2, "conaffinity": 1}],
                    "sites": [{"name": "site_pd_r", "pos": [0, -0.84, 0.44]}],
                },
            ],
        },
        {
            "id": "legExtMachine",
            "pos": [0, 0, 0],
            "geoms": [
                {"name": "lem_seat", "type": "box", "pos": [0, 0.5, 0.02], "size": [0.21, 0.04, 0.23], "contype": 4, "conaffinity": 3},
                {"name": "lem_back", "type": "box", "pos": [0, 0.84, -0.26], "euler": [1.34, 0, 0], "size": [0.19, 0.04, 0.33], "contype": 4, "conaffinity": 3},
                {"name": "lem_stack", "type": "box", "pos": [-0.44, 0.72, -0.06], "size": [0.11, 0.69, 0.22], "contype": 2, "conaffinity": 1},
            ],
            "sites": [{"name": "site_lem_l", "pos": [0.26, 0.54, 0.04]}, {"name": "site_lem_r", "pos": [-0.26, 0.54, 0.04]}],
            "children": [
                {
                    "name": "lem_arm",
                    "pos": [0, 0.52, 0.25],
                    "joints": [{"name": "lem_arm_hinge", "type": "hinge", "axis": [1, 0, 0], "range": [-1.85, 0.65]}],
                    "geoms": [{"name": "lem_roller", "type": "capsule", "pos": [0, -0.295, 0.04], "euler": [0, math.pi / 2, 0], "size": [0.05, 0.23], "contype": 4, "conaffinity": 3}],
                }
            ],
        },
        {
            "id": "legCurlStation",
            "pos": [0, 0, 0],
            "geoms": [{"name": "lc_base", "type": "box", "pos": [0, 0.022, -0.46], "size": [0.28, 0.022, 0.14], "contype": 2, "conaffinity": 1}],
            "children": [
                {
                    "name": "legCurlArm",
                    "pos": [0, 0.54, -0.44],
                    "joints": [{"name": "leg_curl_hinge", "type": "hinge", "axis": [1, 0, 0], "range": [0.0, 1.9]}],
                    "geoms": [{"name": "lc_roller", "type": "capsule", "pos": [0, 0.048, -0.34], "euler": [0, math.pi / 2, 0], "size": [0.046, 0.19], "contype": 4, "conaffinity": 3}],
                }
            ],
        },
        {
            "id": "seatedMachine",
            "pos": [0, 0, 0],
            "geoms": [
                {"name": "sm_seat", "type": "box", "pos": [0, 0.47, 0.04], "size": [0.18, 0.038, 0.17], "contype": 4, "conaffinity": 3},
                {"name": "sm_stack", "type": "box", "pos": [0, 0.9, -0.48], "size": [0.23, 0.88, 0.12], "contype": 2, "conaffinity": 1},
            ],
            "children": [
                {
                    "name": "sm_armL",
                    "pos": [0.48, 1.72, -0.04],
                    "joints": [{"name": "sm_press_cam_l", "type": "hinge", "axis": [1, 0, 0], "range": [-0.95, 0.85]}],
                    "geoms": [{"name": "sm_grip_l", "type": "capsule", "pos": [-0.18, -0.74, 0.12], "euler": [0, math.pi / 2, 0], "size": [0.019, 0.09], "contype": 2, "conaffinity": 1}],
                    "sites": [{"name": "site_sm_l", "pos": [-0.18, -0.74, 0.12]}],
                },
                {
                    "name": "sm_armR",
                    "pos": [-0.48, 1.72, -0.04],
                    "joints": [{"name": "sm_press_cam_r", "type": "hinge", "axis": [1, 0, 0], "range": [-0.95, 0.85]}],
                    "geoms": [{"name": "sm_grip_r", "type": "capsule", "pos": [0.18, -0.74, 0.12], "euler": [0, math.pi / 2, 0], "size": [0.019, 0.09], "contype": 2, "conaffinity": 1}],
                    "sites": [{"name": "site_sm_r", "pos": [0.18, -0.74, 0.12]}],
                },
            ],
        },
        {
            "id": "hipMachine",
            "pos": [0, 0, 0],
            "geoms": [
                {"name": "hm_seat", "type": "box", "pos": [0, 0.48, -0.2], "size": [0.22, 0.039, 0.21], "contype": 4, "conaffinity": 3},
                {"name": "hm_stack", "type": "box", "pos": [0, 0.45, 0.66], "size": [0.23, 0.43, 0.12], "contype": 2, "conaffinity": 1},
            ],
            "children": [
                {
                    "name": "hm_armL",
                    "pos": [0.12, 0.44, -0.06],
                    "joints": [{"name": "hip_arm_l_yaw", "type": "hinge", "axis": [0, 1, 0], "range": [0.0, 0.95]}],
                    "geoms": [{"name": "hm_pad_l", "type": "box", "pos": [0.06, 0.125, 0.34], "size": [0.039, 0.11, 0.08], "contype": 4, "conaffinity": 3}],
                },
                {
                    "name": "hm_armR",
                    "pos": [-0.12, 0.44, -0.06],
                    "joints": [{"name": "hip_arm_r_yaw", "type": "hinge", "axis": [0, 1, 0], "range": [-0.95, 0.0]}],
                    "geoms": [{"name": "hm_pad_r", "type": "box", "pos": [-0.06, 0.125, 0.34], "size": [0.039, 0.11, 0.08], "contype": 4, "conaffinity": 3}],
                },
            ],
        },
        {
            "id": "seatedCalf",
            "pos": [0, 0, 0],
            "geoms": [
                {"name": "sc_seat", "type": "box", "pos": [0, 0.47, -0.26], "size": [0.18, 0.038, 0.16], "contype": 4, "conaffinity": 3},
                {"name": "sc_toeblock", "type": "box", "pos": [0, 0.1, 0.24], "size": [0.23, 0.075, 0.07], "contype": 4, "conaffinity": 3},
            ],
            "children": [
                {
                    "name": "sc_arm",
                    "pos": [0, 0.36, 0.52],
                    "joints": [{"name": "seated_calf_hinge", "type": "hinge", "axis": [1, 0, 0], "range": [0.0, 0.55]}],
                    "geoms": [{"name": "sc_kneepad", "type": "box", "pos": [0, 0.24, -0.34], "size": [0.18, 0.038, 0.09], "contype": 4, "conaffinity": 3}],
                }
            ],
        },
        {
            "id": "treadmill",
            "pos": [0, 0, 0],
            "joints": [{"name": "tm_incline_pitch", "type": "hinge", "axis": [1, 0, 0], "range": [-0.16, 0.0]}],
            "geoms": [
                {"name": "tm_deck", "type": "box", "pos": [0, 0.056, 0.02], "size": [0.39, 0.055, 0.81], "contype": 4, "conaffinity": 3, "rgba": "0.15 0.18 0.26 1"},
                {"name": "tm_up_l", "type": "box", "pos": [0.35, 0.51, 0.68], "euler": [-0.14, 0, 0], "size": [0.029, 0.47, 0.036], "contype": 2, "conaffinity": 1},
                {"name": "tm_up_r", "type": "box", "pos": [-0.35, 0.51, 0.68], "euler": [-0.14, 0, 0], "size": [0.029, 0.47, 0.036], "contype": 2, "conaffinity": 1},
                {"name": "tm_console", "type": "box", "pos": [0, 0.97, 0.62], "euler": [0.38, 0, 0], "size": [0.38, 0.065, 0.125], "contype": 2, "conaffinity": 1},
            ],
            "sites": [{"name": "site_tm_belt_center", "pos": [0, 0.111, 0.02]}, {"name": "site_tm_bar", "pos": [0, 0.9, 0.49]}],
        },
        {
            "id": "bike",
            "pos": [0, 0, 0],
            "geoms": [
                {"name": "bike_saddle", "type": "box", "pos": [0, 0.755, -0.27], "size": [0.095, 0.032, 0.14], "contype": 4, "conaffinity": 3},
                {"name": "bike_wheel", "type": "cylinder", "pos": [0, 0.34, 0.44], "euler": [0, math.pi / 2, 0], "size": [0.245, 0.037], "contype": 2, "conaffinity": 1},
            ],
            "sites": [{"name": "site_bike_bar_l", "pos": [0.22, 1.0, 0.36]}, {"name": "site_bike_bar_r", "pos": [-0.22, 1.0, 0.36]}],
            "children": [
                {
                    "name": "bikeCranks",
                    "pos": [0, 0.32, 0.06],
                    "joints": [{"name": "bike_crank_angle", "type": "hinge", "axis": [1, 0, 0], "range": [-6.2832, 6.2832]}],
                    "geoms": [],
                    "sites": [{"name": "site_bike_pedal_l", "pos": [0.14, 0, 0.17]}, {"name": "site_bike_pedal_r", "pos": [-0.14, 0, -0.17]}],
                }
            ],
        },
        {
            "id": "assaultBike",
            "pos": [0, 0, 0],
            "geoms": [
                {"name": "abk_saddle", "type": "box", "pos": [0, 0.77, -0.29], "size": [0.098, 0.032, 0.142], "contype": 4, "conaffinity": 3},
                {"name": "abk_fan", "type": "cylinder", "pos": [0, 0.44, 0.44], "euler": [0, math.pi / 2, 0], "size": [0.3, 0.063], "contype": 2, "conaffinity": 1},
            ],
            "children": [
                {
                    "name": "abk_cranks",
                    "pos": [0, 0.32, 0.04],
                    "joints": [{"name": "ab_crank_angle", "type": "hinge", "axis": [1, 0, 0], "range": [-6.2832, 6.2832]}],
                    "geoms": [],
                    "sites": [{"name": "site_abk_pedal_l", "pos": [0.14, 0, 0.17]}, {"name": "site_abk_pedal_r", "pos": [-0.14, 0, -0.17]}],
                },
                {
                    "name": "abk_armL",
                    "pos": [0.25, 0.44, 0.44],
                    "joints": [{"name": "ab_arm_l_swing", "type": "hinge", "axis": [1, 0, 0], "range": [-0.35, 0.35]}],
                    "geoms": [{"name": "abk_arm_l_col", "type": "capsule", "pos": [0, 0.72, -0.14], "euler": [math.pi / 2, 0, 0], "size": [0.022, 0.12], "contype": 2, "conaffinity": 1}],
                    "sites": [{"name": "site_abk_handle_l", "pos": [0, 0.72, -0.14]}],
                },
                {
                    "name": "abk_armR",
                    "pos": [-0.25, 0.44, 0.44],
                    "joints": [{"name": "ab_arm_r_swing", "type": "hinge", "axis": [1, 0, 0], "range": [-0.35, 0.35]}],
                    "geoms": [{"name": "abk_arm_r_col", "type": "capsule", "pos": [0, 0.72, -0.14], "euler": [math.pi / 2, 0, 0], "size": [0.022, 0.12], "contype": 2, "conaffinity": 1}],
                    "sites": [{"name": "site_abk_handle_r", "pos": [0, 0.72, -0.14]}],
                },
            ],
        },
        {
            "id": "rower",
            "pos": [0, 0, 0],
            "geoms": [
                {"name": "rw_rail", "type": "box", "pos": [0, 0.28, -0.04], "size": [0.06, 0.036, 0.83], "contype": 2, "conaffinity": 1},
                {"name": "rw_foot_stretcher", "type": "box", "pos": [0, 0.3, 0.58], "euler": [0.65, 0, 0], "size": [0.19, 0.11, 0.014], "contype": 4, "conaffinity": 3},
                {"name": "rw_flywheel", "type": "cylinder", "pos": [0, 0.44, 0.84], "euler": [0, math.pi / 2, 0], "size": [0.245, 0.072], "contype": 2, "conaffinity": 1},
            ],
            "sites": [{"name": "site_rw_pulley", "pos": [0, 0.56, 0.72]}],
            "children": [
                {
                    "name": "rowerSeat",
                    "pos": [0, 0.355, -0.2],
                    "joints": [{"name": "rower_seat_slide", "type": "slide", "axis": [0, 0, 1], "range": [-0.35, 0.45]}],
                    "geoms": [{"name": "rw_seat_col", "type": "box", "pos": [0, 0, 0], "size": [0.14, 0.028, 0.12], "contype": 4, "conaffinity": 3}],
                }
            ],
            "topLevelBodies": [
                {
                    "name": "rowerHandle",
                    "pos": [0, 0.74, 0.4],
                    "freejoint": True,
                    "geoms": [{"name": "rw_bar", "type": "capsule", "pos": [0, 0, 0], "euler": [0, math.pi / 2, 0], "size": [0.017, 0.22], "contype": 2, "conaffinity": 1}],
                    "sites": [{"name": "site_rw_handle_l", "pos": [0.16, 0, 0]}, {"name": "site_rw_handle_r", "pos": [-0.16, 0, 0]}],
                }
            ],
        },
        {
            "id": "skiErg",
            "pos": [0, 0, 0],
            "geoms": [
                {"name": "ski_deck", "type": "box", "pos": [0, 0.024, 0.15], "size": [0.35, 0.024, 0.73], "contype": 4, "conaffinity": 3},
                {"name": "ski_col_l", "type": "box", "pos": [0.22, 1.06, 0.8], "size": [0.031, 1.04, 0.038], "contype": 2, "conaffinity": 1},
                {"name": "ski_col_r", "type": "box", "pos": [-0.22, 1.06, 0.8], "size": [0.031, 1.04, 0.038], "contype": 2, "conaffinity": 1},
            ],
            "sites": [{"name": "site_ski_pulley_l", "pos": [0.2, 2.04, 0.7]}, {"name": "site_ski_pulley_r", "pos": [-0.2, 2.04, 0.7]}],
        },
        {
            "id": "battleRopes",
            "pos": [0, 0, 0],
            "geoms": [{"name": "br_post", "type": "cylinder", "pos": [0, 0.19, 1.48], "euler": [math.pi / 2, 0, 0], "size": [0.052, 0.17], "contype": 2, "conaffinity": 1}],
            "sites": [{"name": "site_br_anchor_l", "pos": [0.04, 0.14, 1.48]}, {"name": "site_br_anchor_r", "pos": [-0.04, 0.14, 1.48]}],
        },
        {
            "id": "jumpRope",
            "pos": [0, 0, 0],
            "geoms": [],
            "topLevelBodies": [
                {
                    "name": "jumpRopeHandleL",
                    "pos": [0.32, 0.94, 0.16],
                    "freejoint": True,
                    "geoms": [{"name": "jr_h_l", "type": "capsule", "pos": [0, 0, 0], "euler": [0, math.pi / 2, 0], "size": [0.015, 0.073], "contype": 2, "conaffinity": 1}],
                    "sites": [{"name": "site_jr_l", "pos": [0, 0, 0]}],
                },
                {
                    "name": "jumpRopeHandleR",
                    "pos": [-0.32, 0.94, 0.16],
                    "freejoint": True,
                    "geoms": [{"name": "jr_h_r", "type": "capsule", "pos": [0, 0, 0], "euler": [0, math.pi / 2, 0], "size": [0.015, 0.073], "contype": 2, "conaffinity": 1}],
                    "sites": [{"name": "site_jr_r", "pos": [0, 0, 0]}],
                },
            ],
        },
        {
            "id": "cableTower",
            "pos": [0, 0, 0],
            "geoms": [
                {"name": "ct_up_l", "type": "box", "pos": [0.34, 1.09, 1.08], "size": [0.031, 1.09, 0.031], "contype": 2, "conaffinity": 1},
                {"name": "ct_up_r", "type": "box", "pos": [-0.34, 1.09, 1.08], "size": [0.031, 1.09, 0.031], "contype": 2, "conaffinity": 1},
                {"name": "ct_base", "type": "box", "pos": [0, 0.034, 1.08], "size": [0.4, 0.033, 0.24], "contype": 2, "conaffinity": 1},
            ],
            "sites": [
                {"name": "site_ct_top_pulley", "pos": [0, 2.06, 0.76]},
                {"name": "site_ct_mid_pulley", "pos": [0, 1.46, 0.98]},
                {"name": "site_ct_low_pulley", "pos": [0, 0.72, 0.98]},
                {"name": "site_ct_floor_pulley", "pos": [0, 0.2, 0.98]},
            ],
            "children": [
                {
                    "name": "cableStack",
                    "pos": [0, 0.36, 1.08],
                    "joints": [{"name": "weight_stack_y", "type": "slide", "axis": [0, 1, 0], "range": [0.0, 0.9]}],
                    "geoms": [{"name": "ct_stack_col", "type": "box", "pos": [0, 0, 0], "size": [0.19, 0.16, 0.07], "contype": 2, "conaffinity": 1}],
                },
                {
                    "name": "latThighPad",
                    "pos": [0, 0, 0],
                    "geoms": [
                        {"name": "ct_lat_base", "type": "box", "pos": [0, 0.022, 0.79], "size": [0.03, 0.021, 0.29], "contype": 2, "conaffinity": 1},
                        {"name": "ct_lat_post", "type": "box", "pos": [0, 0.3175, 0.52], "size": [0.026, 0.3175, 0.026], "contype": 2, "conaffinity": 1},
                        {"name": "ct_lat_boom", "type": "box", "pos": [0, 0.63, 0.39], "size": [0.027, 0.024, 0.15], "contype": 2, "conaffinity": 1},
                        {"name": "lat_pad", "type": "capsule", "pos": [0, 0.63, 0.25], "euler": [0, math.pi / 2, 0], "size": [0.052, 0.19], "contype": 4, "conaffinity": 3},
                    ],
                    "sites": [
                        {"name": "site_ct_lat_pad_l", "pos": [0.15, 0.63, 0.25]},
                        {"name": "site_ct_lat_pad_r", "pos": [-0.15, 0.63, 0.25]},
                    ],
                },
                {
                    "name": "cableFootPlate",
                    "pos": [0, 0, 0],
                    "geoms": [
                        {"name": "ct_fp_base", "type": "box", "pos": [0, 0.04, 0.82], "size": [0.0375, 0.026, 0.25], "contype": 2, "conaffinity": 1},
                        {"name": "ct_fp_cross", "type": "box", "pos": [0, 0.08, 0.59], "size": [0.18, 0.023, 0.025], "contype": 2, "conaffinity": 1},
                        {"name": "foot_plate_l", "type": "box", "pos": [0.155, 0.22, 0.62], "euler": [0.42, 0, 0], "size": [0.0725, 0.15, 0.013], "contype": 4, "conaffinity": 3},
                        {"name": "foot_plate_r", "type": "box", "pos": [-0.155, 0.22, 0.62], "euler": [0.42, 0, 0], "size": [0.0725, 0.15, 0.013], "contype": 4, "conaffinity": 3},
                    ],
                    "sites": [
                        {"name": "site_ct_foot_l", "pos": [0.155, 0.227, 0.6045]},
                        {"name": "site_ct_foot_r", "pos": [-0.155, 0.227, 0.6045]},
                    ],
                },
            ],
            "topLevelBodies": [
                {
                    "name": "cableAttachmentGrip",
                    "pos": [0, 1.45, 0.45],
                    "freejoint": True,
                    "geoms": [{"name": "ct_bar_col", "type": "capsule", "pos": [0, 0, 0], "euler": [0, math.pi / 2, 0], "size": [0.018, 0.28], "contype": 2, "conaffinity": 1}],
                    "sites": [
                        {"name": "site_ct_bar_l", "pos": [0.3, 0, 0]},
                        {"name": "site_ct_bar_r", "pos": [-0.3, 0, 0]},
                        {"name": "site_ct_d_handle", "pos": [0, 0, 0]},
                    ],
                }
            ],
        },
        {
            "id": "cableCrossover",
            "pos": [0, 0, 0],
            "geoms": [
                {"name": "ccx_col_l", "type": "box", "pos": [1.08, 1.12, -0.18], "size": [0.038, 1.12, 0.038], "contype": 2, "conaffinity": 1},
                {"name": "ccx_col_r", "type": "box", "pos": [-1.08, 1.12, -0.18], "size": [0.038, 1.12, 0.038], "contype": 2, "conaffinity": 1},
                {"name": "ccx_arch", "type": "box", "pos": [0, 2.22, -0.18], "size": [1.15, 0.038, 0.04], "contype": 2, "conaffinity": 1},
            ],
            "children": [
                {
                    "name": "ccx_pulleyL",
                    "pos": [1.04, 1.72, -0.06],
                    "joints": [{"name": "pulley_height_l", "type": "slide", "axis": [0, 1, 0], "range": [-1.5, 0.3]}],
                    "geoms": [],
                    "sites": [{"name": "site_ccx_pulley_l", "pos": [0, 0, 0]}],
                },
                {
                    "name": "ccx_pulleyR",
                    "pos": [-1.04, 1.72, -0.06],
                    "joints": [{"name": "pulley_height_r", "type": "slide", "axis": [0, 1, 0], "range": [-1.5, 0.3]}],
                    "geoms": [],
                    "sites": [{"name": "site_ccx_pulley_r", "pos": [0, 0, 0]}],
                },
            ],
        },
        {
            "id": "resistanceBand",
            "pos": [0, 1.1, 0.25],
            "freejoint": True,
            "geoms": [{"name": "band_span_proxy", "type": "capsule", "pos": [0, 0, 0], "euler": [0, math.pi / 2, 0], "size": [0.011, 0.22], "contype": 2, "conaffinity": 1}],
            "sites": [{"name": "site_band_l", "pos": [0.22, 0, 0]}, {"name": "site_band_r", "pos": [-0.22, 0, 0]}],
        },
    ]


def _emit_equip_body(parent_el: ET.Element, node: dict[str, Any], prefix_id: str) -> None:
    b_attrs: dict[str, str] = {"name": node.get("name", f"eq_{prefix_id}")}
    if "pos" in node:
        b_attrs["pos"] = fmt(node["pos"])
    if "euler" in node:
        b_attrs["euler"] = fmt(node["euler"])
    body_el = ET.SubElement(parent_el, "body", b_attrs)

    if node.get("freejoint"):
        ET.SubElement(body_el, "freejoint", {"name": f"{prefix_id}_free"})
        ET.SubElement(body_el, "inertial", {"pos": "0 0 0", "mass": "5.0", "diaginertia": "0.05 0.05 0.05"})
    elif node.get("joints"):
        ET.SubElement(body_el, "inertial", {"pos": "0 0 0", "mass": "5.0", "diaginertia": "0.05 0.05 0.05"})

    for j in node.get("joints", []):
        r0, r1 = j["range"]
        ET.SubElement(
            body_el,
            "joint",
            {"name": j["name"], "type": j["type"], "axis": fmt(j["axis"]), "range": f"{r0:.5f} {r1:.5f}", "damping": "0.5"},
        )

    for g in node.get("geoms", []):
        g_attrs: dict[str, str] = {
            "name": g["name"],
            "type": g["type"],
            "pos": fmt(g["pos"]),
            "size": fmt(g["size"]),
            "contype": str(g.get("contype", 2)),
            "conaffinity": str(g.get("conaffinity", 1)),
            "rgba": g.get("rgba", "0.28 0.33 0.45 1"),
        }
        if "euler" in g:
            g_attrs["euler"] = fmt(g["euler"])
        ET.SubElement(body_el, "geom", g_attrs)

    for s in node.get("sites", []):
        ET.SubElement(body_el, "site", {"name": s["name"], "pos": fmt(s["pos"]), "size": "0.015", "rgba": "0.95 0.55 0.2 1"})

    for ch in node.get("children", []):
        _emit_equip_body(body_el, ch, prefix_id=f"{prefix_id}_{ch['name']}")


def build_equipment_xmls() -> list[str]:
    EQUIP_DIR.mkdir(parents=True, exist_ok=True)
    defs = _equipment_definitions()
    station_ids: list[str] = []
    for d in defs:
        sid = d["id"]
        station_ids.append(sid)
        inc_el = ET.Element("mujocoinclude")
        _emit_equip_body(inc_el, {**d, "name": f"eq_{sid}"}, prefix_id=sid)
        for tb in d.get("topLevelBodies", []):
            _emit_equip_body(inc_el, tb, prefix_id=f"{sid}_{tb['name']}")
        ET.indent(inc_el, space="  ")
        out_path = EQUIP_DIR / f"{sid}.xml"
        out_path.write_text(
            '<?xml version="1.0" encoding="utf-8"?>\n' + ET.tostring(inc_el, encoding="unicode") + "\n",
            encoding="utf-8",
        )
    return station_ids


def assemble_scene_xml(station_ids: list[str], out_path: Path | None = None) -> str:
    forma_path = MJCF_DIR / "forma_v2.xml"
    tree = ET.parse(forma_path)
    root_el = tree.getroot()
    worldbody = root_el.find("worldbody")
    assert worldbody is not None

    for sid in station_ids:
        eq_path = EQUIP_DIR / f"{sid}.xml"
        if not eq_path.exists():
            raise FileNotFoundError(f"Unknown equipment MJCF station: {eq_path}")
        inc_tree = ET.parse(eq_path)
        for child in list(inc_tree.getroot()):
            worldbody.append(child)

    ET.indent(root_el, space="  ")
    xml_str = '<?xml version="1.0" encoding="utf-8"?>\n' + ET.tostring(root_el, encoding="unicode") + "\n"
    if out_path is not None:
        out_path.write_text(xml_str, encoding="utf-8")
    return xml_str


def main() -> None:
    parser = argparse.ArgumentParser(description="Build Mannequin V2 & 44-station equipment MJCFs")
    parser.add_argument("--rest-json", type=Path, default=DEFAULT_REST_JSON)
    parser.add_argument("--require-rest-json", action="store_true")
    args = parser.parse_args()

    rest_spec = load_rest_spec(args.rest_json)
    if args.require_rest_json and rest_spec is None:
        raise FileNotFoundError(f"Missing required rest spec: {args.rest_json}")

    xml_str, pair_manifest = build_forma_v2_xml(rest_spec)
    forma_out = MJCF_DIR / "forma_v2.xml"
    forma_out.write_text(xml_str, encoding="utf-8")

    pairs_out = MJCF_DIR / "forma_v2_collision_pairs.json"
    pairs_out.write_text(json.dumps(pair_manifest, indent=2) + "\n", encoding="utf-8")

    station_ids = build_equipment_xmls()
    source_label = str(args.rest_json) if rest_spec is not None else "RIG_DIMS (initial 1.80m estimate)"
    print(
        f"Generated forma_v2.xml ({pair_manifest['boneCount']} bones, "
        f"{pair_manifest['proxyCount']} proxies, synced={pair_manifest['syncedFromRestJson']}) "
        f"from {source_label} + {len(station_ids)} equipment MJCF modules in {EQUIP_DIR}"
    )


if __name__ == "__main__":
    main()
