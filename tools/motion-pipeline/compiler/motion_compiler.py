"""
Unified MuJoCo + Mink 2-Pass Motion Compiler (`forma_v2.xml` + 48 Equipment MJCFs).

Supports 3 compilation lanes through one physical QP solver:
  - Lane 1 (`lane1_video`): Camera-calibrated RTMPose 2D + MediaPipe Heavy 3D fusion
  - Lane 2 (`lane2_mocap`): ACCAD (CC BY 3.0) / CMU / Mesh2Motion (CC0-1.0) retargeting
  - Lane 3 (`lane3_hybrid`): Equipment-coupled parametric + Mink QP for occluded/machine moves

Operates natively in `forma_v2.xml` glTF Y-up coordinates (+Y up, +Z forward, +X athlete left)
and exports `.shanim` v1-Compact binary blobs via `shanim_encoder.py`.
"""

from __future__ import annotations

import math
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any

import mink
from mink.limits.collision_avoidance_limit import compute_contact_normal_jacobian
import mujoco
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation

from . import (
    ASSETS_EVAL_DIR,
    EQUIP_MJCF_DIR,
    MJCF_DIR,
    RIG_DIMS,
    SHANIM_ACTIVE_BONES,
    load_collision_pairs,
    quat_wxyz_to_xyzw,
    quat_xyzw_to_wxyz,
    safe_norm,
)
from .shanim_encoder import EquipBindingSpec, ShanimClipData, encode_shanim_clip
from .video_extractor import extract_exercise_pose_bundle

SPIKE_DIR = Path(__file__).resolve().parent.parent / "spike"
if str(SPIKE_DIR) not in sys.path:
    sys.path.insert(0, str(SPIKE_DIR))
from bvh_glb_loader import load_bvh, load_glb_animation  # noqa: E402


# ---------------------------------------------------------------------------
# Scene Assembly with Station Root Transforms & Modes
# ---------------------------------------------------------------------------
def build_scene_xml_for_exercise(exercise_spec: dict[str, Any]) -> tuple[str, list[str]]:
    """
    Assembles `forma_v2.xml` with the exercise's active equipment MJCF modules,
    applying any `rootTransform` overrides from `equipmentBindings`.
    Returns `(xml_str, env_geom_names)`.
    """
    forma_path = MJCF_DIR / "forma_v2.xml"
    tree = ET.parse(forma_path)
    root_el = tree.getroot()
    worldbody = root_el.find("worldbody")
    assert worldbody is not None

    bindings_by_sid = {b["stationId"]: b for b in exercise_spec.get("equipmentBindings", [])}
    stations: list[str] = list(exercise_spec.get("equipmentStations", []))
    env_geoms: list[str] = ["studio_floor"]

    for sid in stations:
        eq_path = EQUIP_MJCF_DIR / f"{sid}.xml"
        if not eq_path.exists():
            continue
        inc_tree = ET.parse(eq_path)
        binding = bindings_by_sid.get(sid, {})
        rt = binding.get("rootTransform")

        for child in list(inc_tree.getroot()):
            if sid == "cableTower":
                # Filter optional cableTower attachments based on exercise binding flags
                show_lat = bool(binding.get("showLatThighPad"))
                show_fp = bool(binding.get("showCableFootPlate"))
                if child.tag == "body":
                    for sub in list(child.findall("body")):
                        sname = sub.attrib.get("name", "")
                        if sname == "latThighPad" and not show_lat:
                            child.remove(sub)
                        elif sname == "cableFootPlate" and not show_fp:
                            child.remove(sub)
            if child.tag == "body" and child.attrib.get("name") == f"eq_{sid}" and rt:
                if "pos" in rt:
                    child.attrib["pos"] = " ".join(f"{float(v):.6f}" for v in rt["pos"])
                if "eulerXYZ" in rt:
                    # MuJoCo default euler sequence is xyz
                    child.attrib["euler"] = " ".join(f"{float(v):.6f}" for v in rt["eulerXYZ"])
            for g in child.findall(".//geom"):
                # Normalize M3b X-axis capsules/cylinders: MuJoCo capsule/cylinder axis is local Z,
                # so rotZ(pi/2) leaves axis along Z instead of rotating Z -> X via rotY(pi/2).
                if g.attrib.get("type") in ("capsule", "cylinder") and g.attrib.get("euler") == "0.000000 0.000000 1.570796":
                    g.attrib["euler"] = "0.000000 1.570796 0.000000"
                gname = g.attrib.get("name")
                if gname:
                    env_geoms.append(gname)
            worldbody.append(child)

    ET.indent(root_el, space="  ")
    xml_str = '<?xml version="1.0" encoding="utf-8"?>\n' + ET.tostring(root_el, encoding="unicode") + "\n"
    return xml_str, env_geoms


# ---------------------------------------------------------------------------
# Camera Calibration & Lane 1 Video Fusion (glTF Y-up)
# ---------------------------------------------------------------------------
def fit_pinhole_camera(
    pts_3d_seq: np.ndarray,  # [F, K, 3] Y-up
    pts_2d_seq: np.ndarray,  # [F, K, 2] normalized by img height
    weights: np.ndarray,     # [F, K]
) -> tuple[float, np.ndarray, np.ndarray]:
    def residuals(params: np.ndarray) -> np.ndarray:
        log_f, rx, ry, rz, tx, ty, tz = params
        f = math.exp(log_f)
        R = Rotation.from_rotvec([rx, ry, rz]).as_matrix()
        P_cam = pts_3d_seq @ R.T + np.array([tx, ty, tz])[None, None, :]
        z = np.maximum(P_cam[..., 2], 0.5)
        proj_x = f * (P_cam[..., 0] / z)
        proj_y = -f * (P_cam[..., 1] / z)
        return np.concatenate([
            (weights * (proj_x - pts_2d_seq[..., 0])).ravel(),
            (weights * (proj_y - pts_2d_seq[..., 1])).ravel(),
        ])

    x0 = np.array([math.log(1.6), 0.0, 0.0, 0.0, 0.0, 0.0, 3.5], dtype=np.float64)
    best_res = None
    for yaw in (0.0, math.pi / 2, -math.pi / 2, math.pi):
        x_init = x0.copy()
        x_init[2] = yaw
        sol = least_squares(residuals, x_init, method="lm", max_nfev=120)
        if best_res is None or sol.cost < best_res.cost:
            best_res = sol
    assert best_res is not None
    log_f, rx, ry, rz, tx, ty, tz = best_res.x
    return float(math.exp(log_f)), Rotation.from_rotvec([rx, ry, rz]).as_matrix(), np.array([tx, ty, tz])


def build_lane1_video_targets(
    bundle: dict[str, Any],
    exercise_spec: dict[str, Any],
) -> tuple[dict[str, np.ndarray], dict[str, Any]]:
    """
    Fuses MediaPipe Heavy 3D + RTMPose COCO-WholeBody 2D into calibrated glTF Y-up
    3D joint targets (`+Y` up, `+Z` forward, `+X` athlete left) clamped to RIG_DIMS.
    """
    cycle_frames = bundle["cycleFrames"]
    rtm_data = bundle["rtmData"]
    n = len(cycle_frames)
    w_img, h_img = float(rtm_data["width"]), float(rtm_data["height"])

    mp_w3d = np.array([fr["w3d"] for fr in cycle_frames], dtype=np.float64)
    rtm_by_frame = {r["frame"]: r for r in rtm_data["frames"]}
    k2d_12 = np.zeros((n, 12, 2), dtype=np.float64)
    scores_12 = np.zeros((n, 12), dtype=np.float64)
    coco_12 = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]
    mp_12 = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]

    for i, fr in enumerate(cycle_frames):
        rec = rtm_by_frame.get(fr["frame"])
        if rec and rec["k2d"] is not None:
            pts = np.array(rec["k2d"], dtype=np.float64)
            scs = np.array(rec["scores"], dtype=np.float64)
            for k, ci in enumerate(coco_12):
                k2d_12[i, k, 0] = (pts[ci, 0] - w_img * 0.5) / h_img
                k2d_12[i, k, 1] = (pts[ci, 1] - h_img * 0.5) / h_img
                scores_12[i, k] = scs[ci]

    p3_12 = mp_w3d[:, mp_12, :].copy()
    thigh_l = np.median(np.linalg.norm(p3_12[:, 8] - p3_12[:, 6], axis=1))
    shin_l = np.median(np.linalg.norm(p3_12[:, 10] - p3_12[:, 8], axis=1))
    ua_l = np.median(np.linalg.norm(p3_12[:, 2] - p3_12[:, 0], axis=1))
    fa_l = np.median(np.linalg.norm(p3_12[:, 4] - p3_12[:, 2], axis=1))
    scale = (RIG_DIMS["thigh"] + RIG_DIMS["shin"] + RIG_DIMS["upperArm"] + RIG_DIMS["forearm"]) / max(
        float(thigh_l + shin_l + ua_l + fa_l), 0.2
    )
    p3_12 *= scale
    head_3d = mp_w3d[:, 0, :] * scale

    wts = np.where(scores_12 >= 0.35, scores_12, 0.0)
    f_cam, R_cam, t_cam = fit_pinhole_camera(p3_12, k2d_12, wts)

    P_cam = p3_12 @ R_cam.T + t_cam[None, None, :]
    z_cam = np.maximum(P_cam[..., 2], 0.5)
    proj_x = f_cam * (P_cam[..., 0] / z_cam)
    proj_y = -f_cam * (P_cam[..., 1] / z_cam)
    dx = (k2d_12[..., 0] - proj_x) * (z_cam / f_cam)
    dy = -(k2d_12[..., 1] - proj_y) * (z_cam / f_cam)
    alpha = 0.70 * np.clip(scores_12, 0.0, 1.0)[..., None]
    P_cam_fused = P_cam + np.stack([dx, dy, np.zeros_like(dx)], axis=-1) * alpha
    p3_fused = (P_cam_fused - t_cam[None, None, :]) @ R_cam

    # Canonical glTF Y-up alignment: +Y = up, +Z = forward, +X = athlete left
    hip_mid = 0.5 * (p3_fused[:, 6] + p3_fused[:, 7])
    sho_mid = 0.5 * (p3_fused[:, 0] + p3_fused[:, 1])
    family = exercise_spec["movementFamily"]
    surf_y = float(exercise_spec["surfaceSpec"]["y"])
    stance_sched = exercise_spec.get("stanceContactSchedule", "standing_both")

    if exercise_spec["surfaceSpec"]["type"] == "bench" and stance_sched in ("bench_supine_press", "bench_decline_hooked"):
        # Supine: torso points toward -Z or +Z? In forma_v2 + flatBench:
        # flatBench pad is along Z [-0.63..+0.59]. Head is at -Z (near rack at z=-0.46), feet toward +Z.
        # In glTF Y-up: +X = athlete left (wait: when supine head at -Z, left arm is at -X or +X!).
        # When lying supine with chest up (+Y) and head at -Z, athlete's LEFT side is -X (wait: +X_left x +Y_up = +Z_fwd ->
        # if chest faces +Y_up and head points -Z, then athlete's left is -X!). Let's match exact right-handed basis:
        z_head_to_pelvis = safe_norm(np.mean(hip_mid - sho_mid, axis=0))  # +Z toward feet
        lr_vec = np.mean(p3_fused[:, 0] - p3_fused[:, 1], axis=0)
        x_left = safe_norm(lr_vec - np.dot(lr_vec, z_head_to_pelvis) * z_head_to_pelvis)
        y_up = safe_norm(np.cross(z_head_to_pelvis, x_left))
        z_head_to_pelvis = safe_norm(np.cross(x_left, y_up))
        R_canon = np.stack([x_left, y_up, z_head_to_pelvis], axis=0)
    else:
        up_vec = np.array([0.0, 1.0, 0.0], dtype=np.float64)
        if family in ("plank_core_stability", "push_up_press") or exercise_spec["animId"] in ("mountain_climber", "worlds_greatest_stretch"):
            fwd_raw = np.mean(sho_mid - hip_mid, axis=0)
            fwd_raw[1] = 0.0
            z_fwd = safe_norm(fwd_raw, np.array([0.0, 0.0, 1.0]))
            x_left = safe_norm(np.cross(up_vec, z_fwd))
        else:
            lr_raw = np.mean(p3_fused[:, 0] - p3_fused[:, 1], axis=0)
            lr_raw[1] = 0.0
            x_left = safe_norm(lr_raw, np.array([1.0, 0.0, 0.0]))
            z_fwd = safe_norm(np.cross(x_left, up_vec))
        y_up = safe_norm(np.cross(z_fwd, x_left))
        R_canon = np.stack([x_left, y_up, z_fwd], axis=0)

    def to_gltf(pts: np.ndarray) -> np.ndarray:
        return pts @ R_canon.T

    g_12 = to_gltf(p3_fused)
    g_head = to_gltf(head_3d)

    def clamp_limb(root: np.ndarray, mid: np.ndarray, end: np.ndarray, l1: float, l2: float) -> tuple[np.ndarray, np.ndarray]:
        d1 = np.array([safe_norm(mid[i] - root[i]) for i in range(len(root))])
        mid_c = root + l1 * d1
        d2 = np.array([safe_norm(end[i] - mid[i]) for i in range(len(root))])
        end_c = mid_c + l2 * d2
        return mid_c, end_c

    hip_c = 0.5 * (g_12[:, 6] + g_12[:, 7])
    sho_c = 0.5 * (g_12[:, 0] + g_12[:, 1])
    tho_c = hip_c + RIG_DIMS["torsoHeight"] * np.array([safe_norm(sho_c[i] - hip_c[i]) for i in range(n)])
    head_c = tho_c + 0.22 * np.array([safe_norm(g_head[i] - sho_c[i]) for i in range(n)])

    lr_dir = np.array([safe_norm(g_12[i, 0] - g_12[i, 1], np.array([1.0, 0.0, 0.0])) for i in range(n)])
    sho_offset = np.array([safe_norm(tho_c[i] - hip_c[i]) for i in range(n)])
    sho_l = tho_c - 0.022 * sho_offset + RIG_DIMS["shoulderHalfWidth"] * lr_dir
    sho_r = tho_c - 0.022 * sho_offset - RIG_DIMS["shoulderHalfWidth"] * lr_dir
    hip_lr = np.array([safe_norm(g_12[i, 6] - g_12[i, 7], np.array([1.0, 0.0, 0.0])) for i in range(n)])
    hip_l = hip_c + RIG_DIMS["hipHalfWidth"] * hip_lr
    hip_r = hip_c - RIG_DIMS["hipHalfWidth"] * hip_lr

    elb_l, wri_l = clamp_limb(sho_l, g_12[:, 2], g_12[:, 4], RIG_DIMS["upperArm"], RIG_DIMS["forearm"])
    elb_r, wri_r = clamp_limb(sho_r, g_12[:, 3], g_12[:, 5], RIG_DIMS["upperArm"], RIG_DIMS["forearm"])
    kne_l, ank_l = clamp_limb(hip_l, g_12[:, 8], g_12[:, 10], RIG_DIMS["thigh"], RIG_DIMS["shin"])
    kne_r, ank_r = clamp_limb(hip_r, g_12[:, 9], g_12[:, 11], RIG_DIMS["thigh"], RIG_DIMS["shin"])

    stations = exercise_spec.get("equipmentStations", [])
    pel_mean_xz = np.mean(hip_c[:, [0, 2]], axis=0)
    if stance_sched == "hanging_bar":
        wri_mid_y = float(np.mean(0.5 * (wri_l[:, 1] + wri_r[:, 1])))
        if "pullupRig" in stations:
            tgt_wy = 2.22
        elif "captainsChair" in stations:
            tgt_wy = 1.48
        elif "dipBars" in stations:
            tgt_wy = 1.14
        else:
            tgt_wy = 1.10
        shift = np.array([-pel_mean_xz[0], tgt_wy - wri_mid_y, -pel_mean_xz[1]], dtype=np.float64)
    elif stance_sched == "mat_horizontal":
        all_pts = np.concatenate([hip_c, tho_c, elb_l, elb_r, wri_l, wri_r, kne_l, kne_r, ank_l, ank_r], axis=0)
        min_body_y = float(np.percentile(all_pts[:, 1], 3)) - 0.055
        shift = np.array([-pel_mean_xz[0], surf_y - min_body_y, -pel_mean_xz[1]], dtype=np.float64)
    else:
        min_ank_y = float(np.percentile(np.minimum(ank_l[:, 1], ank_r[:, 1]) - 0.075, 10))
        if family in ("plank_core_stability", "push_up_press") or exercise_spec["animId"] in ("burpee", "mountain_climber"):
            min_wri_y = float(np.percentile(np.minimum(wri_l[:, 1], wri_r[:, 1]) - 0.032, 10))
            min_ank_y = min(min_ank_y, min_wri_y)
        shift = np.array([-pel_mean_xz[0], surf_y - min_ank_y, -pel_mean_xz[1]], dtype=np.float64)

    targets = {
        "pelvis": hip_c + shift,
        "thorax": tho_c + shift,
        "head": head_c + shift,
        "elbow_l": elb_l + shift,
        "elbow_r": elb_r + shift,
        "wrist_l": wri_l + shift,
        "wrist_r": wri_r + shift,
        "knee_l": kne_l + shift,
        "knee_r": kne_r + shift,
        "ankle_l": ank_l + shift,
        "ankle_r": ank_r + shift,
    }
    return targets, {"k2d_12": k2d_12, "scores_12": scores_12, "durationSec": bundle["durationSec"]}


# ---------------------------------------------------------------------------
# Lane 2 Optical MoCap / CC0 3D Loader -> glTF Y-up Targets
# ---------------------------------------------------------------------------
def build_lane2_mocap_targets(exercise_spec: dict[str, Any]) -> tuple[dict[str, np.ndarray], float]:
    mocap = exercise_spec["mocapSource"]
    assert mocap is not None
    kind = mocap["kind"]
    path = ASSETS_EVAL_DIR / mocap["file"]
    surf_y = float(exercise_spec["surfaceSpec"]["y"])

    if kind == "accad_bvh":
        bvh = load_bvh(path)
        names = bvh["joint_names"]
        P = bvh["positions"]  # [F, J, 3] BVH Y-up
        jidx = {n: i for i, n in enumerate(names)}
        run_dir = safe_norm(P[-1, jidx["Hips"]] - P[0, jidx["Hips"]], np.array([0.0, 0.0, 1.0]))
        run_dir[1] = 0.0
        run_dir = safe_norm(run_dir, np.array([0.0, 0.0, 1.0]))
        prog_l = (P[:, jidx["LeftFoot"]] - P[:, jidx["Hips"]]) @ run_dir
        prog_r = (P[:, jidx["RightFoot"]] - P[:, jidx["Hips"]]) @ run_dir
        sig = prog_l - prog_r
        pks = [i for i in range(2, len(sig) - 2) if sig[i] > 0.15 and sig[i] >= sig[i - 1] and sig[i] >= sig[i + 1]]
        a, b = (pks[0], pks[1]) if len(pks) >= 2 else (4, len(P) - 4)
        cycle_P = P[a:b + 1].copy()
        dur_s = (b - a) * bvh["dt"]
        lo_s, hi_s = exercise_spec["cadenceBoundsSec"]
        dur_s = float(np.clip(dur_s, lo_s, hi_s))

        hip0 = cycle_P[:, jidx["Hips"]].copy()
        cycle_P -= np.stack([hip0[:, 0], np.zeros(len(cycle_P)), hip0[:, 2]], axis=1)[:, None, :]

        # Rotate BVH Y-up so +run_dir -> +Z_gltf, +Y -> +Y_gltf, +X_left -> +X_gltf
        up = np.array([0.0, 1.0, 0.0])
        z_fwd = run_dir
        x_left = safe_norm(np.cross(up, z_fwd))
        y_up = safe_norm(np.cross(z_fwd, x_left))
        R_gltf = np.stack([x_left, y_up, z_fwd], axis=0)

        def get_j(nm: str) -> np.ndarray:
            return cycle_P[:, jidx[nm]] @ R_gltf.T

        min_foot_y = float(min(np.min(get_j("LeftFoot")[:, 1]), np.min(get_j("RightFoot")[:, 1])))
        y_off = surf_y + 0.098 - min_foot_y
        # Center athlete slightly behind treadmill console (z = -0.16) so swinging hands clear tm_console
        z_off = -0.16 if "treadmill" in exercise_spec.get("equipmentStations", []) else 0.0
        off = np.array([0.0, y_off, z_off])

        pel = get_j("Hips") + off
        tho = get_j("Spine1") + off
        hd = get_j("Head") + off
        kne_l = get_j("LeftLeg") + off
        kne_r = get_j("RightLeg") + off
        ank_l = get_j("LeftFoot") + off
        ank_r = get_j("RightFoot") + off

        # Athletic forward lean (~8 deg) and ~90 deg bent athletic running/walking arms (anti-phase to legs)
        if exercise_spec["animId"] in ("cardio_run", "incline_treadmill_walk", "high_knees"):
            aid_m = exercise_spec["animId"]
            if aid_m == "cardio_run":
                dur_s = float(np.clip(0.75, lo_s, hi_s))
            elif aid_m == "incline_treadmill_walk":
                dur_s = float(np.clip(1.05, lo_s, hi_s))
            else:
                dur_s = float(np.clip(0.72, lo_s, hi_s))
            tho[:, 2] += 0.055
            hd[:, 2] += 0.080
            if aid_m == "incline_treadmill_walk":
                # Account for -0.10 rad upward treadmill deck slope toward +Z (raise feet cleanly over deck)
                for arr_m in (pel, tho, hd, kne_l, kne_r, ank_l, ank_r):
                    arr_m[:, 1] += np.maximum(0.0, arr_m[:, 2] + 0.5) * 0.11
                # Maintain lateral gait stance width so swing foot clears stance foot cleanly
                ank_l[:, 0] = np.maximum(ank_l[:, 0], 0.125)
                ank_r[:, 0] = np.minimum(ank_r[:, 0], -0.125)
                kne_l[:, 0] = np.maximum(kne_l[:, 0], 0.130)
                kne_r[:, 0] = np.minimum(kne_r[:, 0], -0.130)
            if aid_m == "high_knees":
                # Emphasize high knee drive above hip height
                kne_l[:, 1] = np.maximum(kne_l[:, 1], pel[:, 1] - 0.12)
                kne_r[:, 1] = np.maximum(kne_r[:, 1], pel[:, 1] - 0.12)
            leg_diff = (ank_l[:, 2] - pel[:, 2]) - (ank_r[:, 2] - pel[:, 2])
            amp = max(float(np.max(np.abs(leg_diff))), 0.1)
            arm_l = -leg_diff / amp
            arm_r = -arm_l
            swing_amp = 0.09 if aid_m == "incline_treadmill_walk" else 0.15
            elb_l = np.column_stack([
                tho[:, 0] + 0.23,
                tho[:, 1] - 0.23 + 0.02 * np.abs(arm_l),
                tho[:, 2] - 0.05 + swing_amp * arm_l,
            ])
            elb_r = np.column_stack([
                tho[:, 0] - 0.23,
                tho[:, 1] - 0.23 + 0.02 * np.abs(arm_r),
                tho[:, 2] - 0.05 + swing_amp * arm_r,
            ])
            wri_l = np.column_stack([
                elb_l[:, 0] - 0.04,
                elb_l[:, 1] + 0.13 + 0.07 * arm_l,
                elb_l[:, 2] + 0.22,
            ])
            wri_r = np.column_stack([
                elb_r[:, 0] + 0.04,
                elb_r[:, 1] + 0.13 + 0.07 * arm_r,
                elb_r[:, 2] + 0.22,
            ])
        else:
            elb_l = get_j("LeftForeArm") + off
            elb_r = get_j("RightForeArm") + off
            wri_l = get_j("LeftHand") + off
            wri_r = get_j("RightHand") + off

        targets = {
            "pelvis": pel,
            "thorax": tho,
            "head": hd,
            "elbow_l": elb_l,
            "elbow_r": elb_r,
            "wrist_l": wri_l,
            "wrist_r": wri_r,
            "knee_l": kne_l,
            "knee_r": kne_r,
            "ankle_l": ank_l,
            "ankle_r": ank_r,
        }
        return targets, round(dur_s, 3)

    raise ValueError(f"Unsupported mocap kind: {kind}")


# ---------------------------------------------------------------------------
# Lane 3 Equipment-Coupled Parametric Hybrid Targets (glTF Y-up)
# ---------------------------------------------------------------------------
def build_lane3_hybrid_targets(exercise_spec: dict[str, Any], n: int = 64) -> tuple[dict[str, np.ndarray], float]:
    """
    Generates physically grounded glTF Y-up joint targets anchored to station geometry
    for heavily occluded supine/machine moves or occluded-video fallbacks.
    """
    anim_id = exercise_spec["animId"]
    family = exercise_spec["movementFamily"]
    stations = exercise_spec.get("equipmentStations", [])
    surf_y = float(exercise_spec["surfaceSpec"]["y"])
    lo_s, hi_s = exercise_spec["cadenceBoundsSec"]
    dur_s = float(np.clip(exercise_spec["baselineDurationSec"], lo_s, hi_s))
    if anim_id in ("cardio_bike", "assault_air_bike"):
        dur_s = float(np.clip(0.85, lo_s, hi_s))

    t = np.linspace(0.0, 1.0, n, endpoint=False)
    depth = 0.5 - 0.5 * np.cos(2.0 * math.pi * t)

    def rep(val0: np.ndarray, val1: np.ndarray) -> np.ndarray:
        return val0[None, :] * (1.0 - depth)[:, None] + val1[None, :] * depth[:, None]

    # Standing neutral template
    pelvis = np.tile([0.0, surf_y + 0.90, 0.0], (n, 1))
    thorax = np.tile([0.0, surf_y + 1.35, 0.0], (n, 1))
    head = np.tile([0.0, surf_y + 1.66, 0.0], (n, 1))
    elb_l = np.tile([0.23, surf_y + 1.14, 0.02], (n, 1))
    elb_r = np.tile([-0.23, surf_y + 1.14, 0.02], (n, 1))
    wri_l = np.tile([0.23, surf_y + 0.88, 0.06], (n, 1))
    wri_r = np.tile([-0.23, surf_y + 0.88, 0.06], (n, 1))
    kne_l = np.tile([0.11, surf_y + 0.49, 0.04], (n, 1))
    kne_r = np.tile([-0.11, surf_y + 0.49, 0.04], (n, 1))
    ank_l = np.tile([0.11, surf_y + 0.075, 0.0], (n, 1))
    ank_r = np.tile([-0.11, surf_y + 0.075, 0.0], (n, 1))

    anc = exercise_spec.get("equipmentAnchorSpec", {})
    eq_kind = anc.get("kind", "")
    if eq_kind == "incline_bench_press":
        pelvis = np.tile(anc["pelvisPos"], (n, 1))
        thorax = np.tile(anc["thoraxPos"], (n, 1))
        head = np.tile(anc["headPos"], (n, 1))
        kp, ap = anc["kneePos"], anc["anklePos"]
        kne_l, kne_r = np.tile(kp, (n, 1)), np.tile([-kp[0], kp[1], kp[2]], (n, 1))
        ank_l, ank_r = np.tile(ap, (n, 1)), np.tile([-ap[0], ap[1], ap[2]], (n, 1))
        gw = float(anc.get("gripHalfW", 0.30))
        wz = float(anc.get("wristZ", 0.14))
        wri_l = rep(np.array([gw, anc["wristLockY"], wz]), np.array([gw, anc["wristTouchY"], wz]))
        wri_r = rep(np.array([-gw, anc["wristLockY"], wz]), np.array([-gw, anc["wristTouchY"], wz]))
        elb_l = rep(np.array([gw + 0.02, anc["wristLockY"] - 0.24, wz]), np.array([gw + 0.06, anc["wristTouchY"] - 0.20, wz]))
        elb_r = rep(np.array([-gw - 0.02, anc["wristLockY"] - 0.24, wz]), np.array([-gw - 0.06, anc["wristTouchY"] - 0.20, wz]))
    elif eq_kind == "decline_bench_press":
        pelvis = np.tile(anc["pelvisPos"], (n, 1))
        thorax = np.tile(anc["thoraxPos"], (n, 1))
        head = np.tile(anc["headPos"], (n, 1))
        kp, ap = anc["kneePos"], anc["anklePos"]
        kne_l, kne_r = np.tile(kp, (n, 1)), np.tile([-kp[0], kp[1], kp[2]], (n, 1))
        ank_l, ank_r = np.tile(ap, (n, 1)), np.tile([-ap[0], ap[1], ap[2]], (n, 1))
        gw = float(anc.get("gripHalfW", 0.30))
        wz = float(anc.get("wristZ", -0.14))
        wri_l = rep(np.array([gw, anc["wristLockY"], wz]), np.array([gw, anc["wristTouchY"], wz]))
        wri_r = rep(np.array([-gw, anc["wristLockY"], wz]), np.array([-gw, anc["wristTouchY"], wz]))
        elb_l = rep(np.array([gw + 0.02, anc["wristLockY"] - 0.22, wz]), np.array([gw + 0.05, anc["wristTouchY"] - 0.18, wz]))
        elb_r = rep(np.array([-gw - 0.02, anc["wristLockY"] - 0.22, wz]), np.array([-gw - 0.05, anc["wristTouchY"] - 0.18, wz]))
    elif eq_kind == "smith_rack":
        if anc.get("isBench"):
            by = surf_y
            pelvis = np.tile([0.0, by + 0.162, 0.42], (n, 1))
            thorax = np.tile([0.0, by + 0.165, -0.02], (n, 1))
            head = np.tile([0.0, by + 0.182, -0.24], (n, 1))
            kne_l, kne_r = np.tile([0.28, 0.59, 0.80], (n, 1)), np.tile([-0.28, 0.59, 0.80], (n, 1))
            ank_l, ank_r = np.tile([0.28, 0.068, 0.84], (n, 1)), np.tile([-0.28, 0.068, 0.84], (n, 1))
            wri_l = rep(np.array([0.34, by + 0.58, 0.04]), np.array([0.34, by + 0.32, 0.04]))
            wri_r = rep(np.array([-0.34, by + 0.58, 0.04]), np.array([-0.34, by + 0.32, 0.04]))
            elb_l = rep(np.array([0.32, by + 0.34, 0.04]), np.array([0.32, by + 0.08, 0.04]))
            elb_r = rep(np.array([-0.32, by + 0.34, 0.04]), np.array([-0.32, by + 0.08, 0.04]))
        else:
            pelvis = rep(np.array([0.0, 0.90, 0.18]), np.array([0.0, 0.56, 0.15]))
            thorax = rep(np.array([0.0, 1.35, 0.25]), np.array([0.0, 0.98, 0.24]))
            head = rep(np.array([0.0, 1.66, 0.30]), np.array([0.0, 1.29, 0.29]))
            kne_l = rep(np.array([0.18, 0.49, 0.24]), np.array([0.24, 0.46, 0.36]))
            kne_r = rep(np.array([-0.18, 0.49, 0.24]), np.array([-0.24, 0.46, 0.36]))
            ank_l, ank_r = np.tile([0.18, 0.068, 0.18], (n, 1)), np.tile([-0.18, 0.068, 0.18], (n, 1))
            wri_l = rep(np.array([0.34, 1.44, 0.04]), np.array([0.34, 1.04, 0.04]))
            wri_r = rep(np.array([-0.34, 1.44, 0.04]), np.array([-0.34, 1.04, 0.04]))
            elb_l = rep(np.array([0.42, 1.22, 0.18]), np.array([0.42, 0.86, 0.18]))
            elb_r = rep(np.array([-0.42, 1.22, 0.18]), np.array([-0.42, 0.86, 0.18]))
    elif eq_kind == "hack_squat":
        pelvis = rep(np.array([0.0, 0.96, 0.11]), np.array([0.0, 0.53, 0.44]))
        thorax = rep(np.array([0.0, 1.26, -0.11]), np.array([0.0, 0.83, 0.22]))
        head = rep(np.array([0.0, 1.50, -0.29]), np.array([0.0, 1.07, 0.04]))
        kne_l = rep(np.array([0.18, 0.64, 0.44]), np.array([0.23, 0.60, 0.48]))
        kne_r = rep(np.array([-0.18, 0.64, 0.44]), np.array([-0.23, 0.60, 0.48]))
        ank_l, ank_r = np.tile([0.18, 0.49, 0.48], (n, 1)), np.tile([-0.18, 0.49, 0.48], (n, 1))
        wri_l = thorax + np.array([0.22, 0.14, 0.08])[None, :]
        wri_r = thorax + np.array([-0.22, 0.14, 0.08])[None, :]
        elb_l = thorax + np.array([0.26, -0.04, 0.02])[None, :]
        elb_r = thorax + np.array([-0.26, -0.04, 0.02])[None, :]
    elif eq_kind == "seated_machine":
        pelvis = np.tile(anc["pelvisPos"], (n, 1))
        thorax = np.tile(anc["thoraxPos"], (n, 1))
        head = np.tile(anc["headPos"], (n, 1))
        kp, ap = anc["kneePos"], anc["anklePos"]
        kne_l, kne_r = np.tile(kp, (n, 1)), np.tile([-kp[0], kp[1], kp[2]], (n, 1))
        ank_l, ank_r = np.tile(ap, (n, 1)), np.tile([-ap[0], ap[1], ap[2]], (n, 1))
        m_sm = anc.get("mode", "chest_press")
        if m_sm == "shoulder_press":
            wri_l = rep(np.array([0.30, 0.98, 0.10]), np.array([0.30, 1.24, 0.52]))
            wri_r = rep(np.array([-0.30, 0.98, 0.10]), np.array([-0.30, 1.24, 0.52]))
            elb_l = rep(np.array([0.34, 0.74, 0.04]), np.array([0.32, 1.02, 0.30]))
            elb_r = rep(np.array([-0.34, 0.74, 0.04]), np.array([-0.32, 1.02, 0.30]))
        elif m_sm == "row":
            wri_l = rep(np.array([0.30, 1.18, 0.48]), np.array([0.30, 0.98, 0.08]))
            wri_r = rep(np.array([-0.30, 1.18, 0.48]), np.array([-0.30, 0.98, 0.08]))
            elb_l = rep(np.array([0.34, 1.04, 0.22]), np.array([0.34, 0.92, -0.14]))
            elb_r = rep(np.array([-0.34, 1.04, 0.22]), np.array([-0.34, 0.92, -0.14]))
        else:
            wri_l = rep(np.array([0.30, 1.00, 0.12]), np.array([0.30, 1.24, 0.54]))
            wri_r = rep(np.array([-0.30, 1.00, 0.12]), np.array([-0.30, 1.24, 0.54]))
            elb_l = rep(np.array([0.36, 0.92, -0.04]), np.array([0.32, 1.06, 0.28]))
            elb_r = rep(np.array([-0.36, 0.92, -0.04]), np.array([-0.32, 1.06, 0.28]))
    elif family == "horizontal_press_bench":
        # Supine on flatBench (pad top y = 0.44, z in [-0.63..+0.59]; scoot forward so calves clear front edge z=0.59)
        by = surf_y
        pelvis = np.tile([0.0, by + 0.162, 0.34], (n, 1))
        thorax = np.tile([0.0, by + 0.165, -0.09], (n, 1))
        head = np.tile([0.0, by + 0.182, -0.31], (n, 1))
        kne_l = np.tile([0.26, 0.55, 0.72], (n, 1))
        kne_r = np.tile([-0.26, 0.55, 0.72], (n, 1))
        ank_l = np.tile([0.26, 0.082, 0.79], (n, 1))
        ank_r = np.tile([-0.26, 0.082, 0.79], (n, 1))
        # Natural J-curve bench press path over lower sternum: lockout at y=by+0.58, z=-0.10 -> chest touch at y=by+0.32, z=-0.04
        # Vertical forearms under barbell grip sockets (elb_z == wri_z) with 45-60 deg elbow tuck (elb_x = +/-0.32)
        wri_l = rep(np.array([0.34, by + 0.58, -0.10]), np.array([0.34, by + 0.32, -0.04]))
        wri_r = rep(np.array([-0.34, by + 0.58, -0.10]), np.array([-0.34, by + 0.32, -0.04]))
        elb_l = rep(np.array([0.32, by + 0.34, -0.10]), np.array([0.32, by + 0.08, -0.04]))
        elb_r = rep(np.array([-0.32, by + 0.34, -0.10]), np.array([-0.32, by + 0.08, -0.04]))
    elif exercise_spec.get("equipmentAnchorSpec", {}).get("kind") == "leg_press":
        anc = exercise_spec["equipmentAnchorSpec"]
        pelvis = np.tile(anc["pelvisPos"], (n, 1))
        thorax = np.tile(anc["thoraxPos"], (n, 1))
        head = np.tile(anc["headPos"], (n, 1))
        # Exact 45 deg sled_slide trajectory along [0, 0.710914, 0.703279] with calibrated plate offsets
        s_min = float(anc.get("sledMin", 0.12))
        s_max = float(anc.get("sledMax", 0.44))
        s_axis = np.array([0.0, 0.710914, 0.703279], dtype=np.float64)
        hoff = np.array(anc.get("heelPlateOffset", [0.0, -0.155, -0.018]), dtype=np.float64)
        base_l = np.array([0.16, 0.595, 0.412], dtype=np.float64) + hoff
        base_r = np.array([-0.16, 0.595, 0.412], dtype=np.float64) + hoff
        ank_l = rep(base_l + s_max * s_axis, base_l + s_min * s_axis)
        ank_r = rep(base_r + s_max * s_axis, base_r + s_min * s_axis)
        kne_l = rep(np.array([0.21, 0.62, 0.25]), np.array([0.32, 0.78, -0.02]))
        kne_r = rep(np.array([-0.21, 0.62, 0.25]), np.array([-0.32, 0.78, -0.02]))
        wri_l = np.tile([0.28, 0.33, 0.04], (n, 1))
        wri_r = np.tile([-0.28, 0.33, 0.04], (n, 1))
        elb_l = np.tile([0.28, 0.41, -0.14], (n, 1))
        elb_r = np.tile([-0.28, 0.41, -0.14], (n, 1))
    elif anim_id in ("squat_knee_dominant", "goblet_squat", "back_squat", "front_squat", "bodyweight_squat", "smith_machine_squat"):
        pelvis = rep(np.array([0.0, 0.90, -0.02]), np.array([0.0, 0.52, -0.14]))
        thorax = rep(np.array([0.0, 1.35, 0.0]), np.array([0.0, 0.91, 0.06]))
        head = rep(np.array([0.0, 1.66, 0.0]), np.array([0.0, 1.18, 0.14]))
        kne_l = rep(np.array([0.14, 0.49, 0.05]), np.array([0.21, 0.46, 0.25]))
        kne_r = rep(np.array([-0.14, 0.49, 0.05]), np.array([-0.21, 0.46, 0.25]))
        ank_l = np.tile([0.14, 0.075, 0.0], (n, 1))
        ank_r = np.tile([-0.14, 0.075, 0.0], (n, 1))
        if anim_id == "goblet_squat":
            wri_l = thorax + np.array([0.09, -0.06, 0.22])[None, :]
            wri_r = thorax + np.array([-0.09, -0.06, 0.22])[None, :]
            elb_l = thorax + np.array([0.16, -0.22, 0.14])[None, :]
            elb_r = thorax + np.array([-0.16, -0.22, 0.14])[None, :]
    elif eq_kind == "leg_ext_machine":
        pelvis = np.tile(anc["pelvisPos"], (n, 1))
        thorax = np.tile(anc["thoraxPos"], (n, 1))
        head = np.tile(anc["headPos"], (n, 1))
        kne_l, kne_r = np.tile([0.14, 0.59, 0.38], (n, 1)), np.tile([-0.14, 0.59, 0.38], (n, 1))
        if anc.get("isCurl"):
            ang_c = -1.25 * (1.0 - depth) - 0.10 * depth
            ank_l = np.column_stack([np.full(n, 0.14), 0.565 - 0.295 * np.cos(ang_c), 0.25 - 0.295 * np.sin(ang_c) + 0.090])
            ank_r = np.column_stack([-ank_l[:, 0], ank_l[:, 1], ank_l[:, 2]])
        else:
            ank_l = np.column_stack([np.full(n, 0.14), 0.44 + 0.16 * depth, 0.34 + 0.42 * depth])
            ank_r = np.column_stack([-ank_l[:, 0], ank_l[:, 1], ank_l[:, 2]])
        wri_l, wri_r = np.tile([0.27, 0.58, 0.06], (n, 1)), np.tile([-0.27, 0.58, 0.06], (n, 1))
        elb_l, elb_r = np.tile([0.26, 0.74, -0.02], (n, 1)), np.tile([-0.26, 0.74, -0.02], (n, 1))
    elif eq_kind == "lying_leg_curl":
        pelvis = np.tile(anc["pelvisPos"], (n, 1))
        thorax = np.tile(anc["thoraxPos"], (n, 1))
        head = np.tile(anc["headPos"], (n, 1))
        kne_l, kne_r = np.tile([0.13, 0.655, -0.44], (n, 1)), np.tile([-0.13, 0.655, -0.44], (n, 1))
        ank_l = rep(np.array([0.13, 0.67, -0.82]), np.array([0.13, 1.00, -0.48]))
        ank_r = rep(np.array([-0.13, 0.67, -0.82]), np.array([-0.13, 1.00, -0.48]))
        wri_l, wri_r = np.tile([0.18, 0.44, 0.56], (n, 1)), np.tile([-0.18, 0.44, 0.56], (n, 1))
        elb_l, elb_r = np.tile([0.22, 0.48, 0.42], (n, 1)), np.tile([-0.22, 0.48, 0.42], (n, 1))
    elif eq_kind == "hip_machine":
        pelvis = np.tile(anc["pelvisPos"], (n, 1))
        thorax = np.tile(anc["thoraxPos"], (n, 1))
        head = np.tile(anc["headPos"], (n, 1))
        is_add = bool(anc.get("isAdduction", False))
        ang0, ang1 = (0.94, 0.16) if is_add else (0.16, 0.94)
        ang_h = ang0 * (1.0 - depth) + ang1 * depth
        pad_x = 0.12 + 0.34 * np.sin(ang_h) + 0.06 * np.cos(ang_h)
        pad_z = -0.06 + 0.34 * np.cos(ang_h) - 0.06 * np.sin(ang_h)
        kx = np.maximum(pad_x - 0.148, 0.105)
        kne_l = np.column_stack([kx, np.full(n, 0.60), pad_z - 0.04])
        kne_r = np.column_stack([-kx, kne_l[:, 1], kne_l[:, 2]])
        ank_l = np.column_stack([kx, np.full(n, 0.15), pad_z])
        ank_r = np.column_stack([-kx, ank_l[:, 1], ank_l[:, 2]])
        wri_l, wri_r = np.tile([0.24, 0.56, -0.14], (n, 1)), np.tile([-0.24, 0.56, -0.14], (n, 1))
    elif eq_kind == "seated_calf":
        pelvis = np.tile([0.0, 0.59, -0.26], (n, 1))
        thorax = np.tile([0.0, 1.01, -0.24], (n, 1))
        head = np.tile([0.0, 1.32, -0.22], (n, 1))
        kne_l = rep(np.array([0.16, 0.54, 0.22]), np.array([0.16, 0.63, 0.22]))
        kne_r = rep(np.array([-0.16, 0.54, 0.22]), np.array([-0.16, 0.63, 0.22]))
        ank_l = rep(np.array([0.16, 0.26, 0.22]), np.array([0.16, 0.35, 0.22]))
        ank_r = rep(np.array([-0.16, 0.26, 0.22]), np.array([-0.16, 0.35, 0.22]))
        wri_l, wri_r = np.tile([0.22, 0.62, 0.14], (n, 1)), np.tile([-0.22, 0.62, 0.14], (n, 1))
    elif eq_kind == "pec_deck":
        anc = exercise_spec.get("equipmentAnchorSpec", {})
        pelvis = np.tile(anc.get("pelvisPos", [0.0, 0.58, 0.15]), (n, 1))
        thorax = np.tile(anc.get("thoraxPos", [0.0, 0.98, 0.135]), (n, 1))
        head = np.tile(anc.get("headPos", [0.0, 1.30, 0.15]), (n, 1))
        kp = anc.get("kneePos", [0.16, 0.52, 0.46])
        ap = anc.get("anklePos", [0.16, 0.095, 0.47])
        kne_l = np.tile(kp, (n, 1))
        kne_r = np.tile([-kp[0], kp[1], kp[2]], (n, 1))
        ank_l = np.tile(ap, (n, 1))
        ank_r = np.tile([-ap[0], ap[1], ap[2]], (n, 1))
        piv = anc.get("pivotPos", [0.26, 1.82, 0.16])
        out = anc.get("armOutrigger", [0.0, -0.84, 0.44])
        if anim_id == "reverse_pec_deck":
            yaw_open = float(anc.get("yawOpen", -0.15))
            yaw_closed = float(anc.get("yawClosed", 1.40))
            ang = yaw_open * (1.0 - depth) + yaw_closed * depth
            wri_l = np.column_stack([piv[0] + out[2] * np.sin(ang), np.full(n, piv[1] + out[1]), piv[2] + out[2] * np.cos(ang)])
            wri_r = np.column_stack([-wri_l[:, 0], wri_l[:, 1], wri_l[:, 2]])
            elb_l = rep(np.array([0.28, 0.94, 0.36]), np.array([0.46, 0.94, 0.20]))
            elb_r = rep(np.array([-0.28, 0.94, 0.36]), np.array([-0.46, 0.94, 0.20]))
        else:
            yaw_open = float(anc.get("yawClosed", 0.56))
            yaw_closed = float(anc.get("yawOpen", -0.24))
            ang = yaw_open * (1.0 - depth) + yaw_closed * depth
            wri_l = np.column_stack([
                piv[0] + out[2] * np.sin(ang),
                np.full(n, piv[1] + out[1]),
                piv[2] + out[2] * np.cos(ang),
            ])
            wri_r = np.column_stack([-wri_l[:, 0], wri_l[:, 1], wri_l[:, 2]])
            elb_l = rep(np.array([0.42, 0.91, 0.24]), np.array([0.26, 0.91, 0.36]))
            elb_r = rep(np.array([-0.42, 0.91, 0.24]), np.array([-0.26, 0.91, 0.36]))
    else:
        # Generic controlled standing/hinge/press parametric template
        pelvis = rep(np.array([0.0, surf_y + 0.90, 0.0]), np.array([0.0, surf_y + 0.80, -0.06]))
        thorax = rep(np.array([0.0, surf_y + 1.35, 0.0]), np.array([0.0, surf_y + 1.24, 0.04]))
        head = rep(np.array([0.0, surf_y + 1.66, 0.0]), np.array([0.0, surf_y + 1.54, 0.06]))
        wri_l = rep(np.array([0.24, surf_y + 0.88, 0.08]), np.array([0.24, surf_y + 1.28, 0.24]))
        wri_r = rep(np.array([-0.24, surf_y + 0.88, 0.08]), np.array([-0.24, surf_y + 1.28, 0.24]))

    return {
        "pelvis": pelvis,
        "thorax": thorax,
        "head": head,
        "elbow_l": elb_l,
        "elbow_r": elb_r,
        "wrist_l": wri_l,
        "wrist_r": wri_r,
        "knee_l": kne_l,
        "knee_r": kne_r,
        "ankle_l": ank_l,
        "ankle_r": ank_r,
    }, round(dur_s, 3)


# ---------------------------------------------------------------------------
# Unified 2-Pass MuJoCo + Mink QP Trajectory Optimizer (glTF Y-up)
# ---------------------------------------------------------------------------
def _apply_twist_coupling(model: mujoco.MjModel, q: np.ndarray) -> None:
    for side in ("l", "r"):
        j_ua = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"upperarm_{side}_twist")
        j_uat = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"upperarm_twist_{side}")
        if j_ua >= 0 and j_uat >= 0:
            q[int(model.jnt_qposadr[j_uat])] = 0.5 * q[int(model.jnt_qposadr[j_ua])]
        j_th = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"thigh_{side}_twist")
        j_tht = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"thigh_twist_{side}")
        if j_th >= 0 and j_tht >= 0:
            q[int(model.jnt_qposadr[j_tht])] = 0.5 * q[int(model.jnt_qposadr[j_th])]
    j_pdl = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "pec_arm_l_yaw")
    j_pdr = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "pec_arm_r_yaw")
    if j_pdl >= 0 and j_pdr >= 0:
        avg_yaw = 0.5 * (q[int(model.jnt_qposadr[j_pdl])] - q[int(model.jnt_qposadr[j_pdr])])
        q[int(model.jnt_qposadr[j_pdl])] = avg_yaw
        q[int(model.jnt_qposadr[j_pdr])] = -avg_yaw


def _clamp_joints_to_limits(model: mujoco.MjModel, q: np.ndarray, margin_rad: float = 0.025) -> None:
    for j in range(model.njnt):
        if model.jnt_type[j] == mujoco.mjtJoint.mjJNT_HINGE and model.jnt_limited[j]:
            qa = int(model.jnt_qposadr[j])
            r0 = float(model.jnt_range[j, 0])
            r1 = float(model.jnt_range[j, 1])
            m = min(margin_rad, max(0.0, (r1 - r0) * 0.035))
            q[qa] = float(np.clip(q[qa], r0 + m, r1 - m))


def solve_mink_trajectory(
    exercise_spec: dict[str, Any],
    targets: dict[str, np.ndarray],
    duration_sec: float,
    n_eval: int = 96,
) -> tuple[mujoco.MjModel, np.ndarray, dict[str, Any]]:
    """
    Runs 2-pass MuJoCo + Mink QP optimization on `forma_v2.xml` + station MJCFs:
      - Pass 1: 2x wrapped-cycle QP solve with `ConfigurationLimit`,
                `CollisionAvoidanceLimit`, `push_out_of_collision`, and phase contact pinning.
      - Pass 2: C2 periodic `CubicSpline` + 4-iter feasibility projection + surface lift.
    Returns `(model, q_final [n_eval, nq], solve_meta)`.
    """
    anim_id = exercise_spec["animId"]
    family = exercise_spec["movementFamily"]
    stations = exercise_spec.get("equipmentStations", [])
    surf_y = float(exercise_spec["surfaceSpec"]["y"])
    surf_type = exercise_spec["surfaceSpec"]["type"]
    belt_travel_m = float(exercise_spec.get("beltTravelPerCycle", 0.0))

    scene_xml, env_geoms = build_scene_xml_for_exercise(exercise_spec)
    model = mujoco.MjModel.from_xml_string(scene_xml)
    data = mujoco.MjData(model)
    config = mink.Configuration(model)

    n_in = len(targets["pelvis"])
    t_in = np.linspace(0.0, 1.0, n_in, endpoint=True)
    t_out = np.linspace(0.0, 1.0, n_eval, endpoint=False)
    T: dict[str, np.ndarray] = {}
    for k, arr in targets.items():
        res = np.empty((n_eval, 3), dtype=np.float64)
        for c in range(3):
            res[:, c] = np.interp(t_out, t_in, arr[:, c])
        T[k] = res

    # Phase-based contact pinning & treadmill belt velocity pinning
    stance_l = np.zeros(n_eval, dtype=bool)
    stance_r = np.zeros(n_eval, dtype=bool)
    hand_plant_l = np.zeros(n_eval, dtype=bool)
    hand_plant_r = np.zeros(n_eval, dtype=bool)

    stance_sched = exercise_spec.get("stanceContactSchedule", "standing_both")
    sym_mode = exercise_spec.get("bilateralSymmetryMode", "symmetric")
    eq_anchor = exercise_spec.get("equipmentAnchorSpec", {})
    eq_kind = eq_anchor.get("kind", "")

    if stance_sched != "treadmill_alternating":
        for k_t, arr_t in T.items():
            if float(np.linalg.norm(arr_t[0] - arr_t[-1])) > 0.012:
                mid_p = 0.5 * (arr_t[0] + arr_t[-1])
                for off, w in ((0, 0.50), (1, 0.35), (2, 0.20), (3, 0.08)):
                    arr_t[off] = (1.0 - w) * arr_t[off] + w * mid_p
                    arr_t[-1 - off] = (1.0 - w) * arr_t[-1 - off] + w * mid_p

    def _norm_01(sig: np.ndarray, invert: bool = False) -> np.ndarray:
        lo_v, hi_v = float(np.min(sig)), float(np.max(sig))
        u = np.clip((sig - lo_v) / max(hi_v - lo_v, 0.08), 0.0, 1.0)
        return (1.0 - u) if invert else u

    def _circ_smooth(u: np.ndarray, rad: int = 8, sigma: float = 3.5) -> np.ndarray:
        kx = np.arange(-rad, rad + 1, dtype=np.float64)
        kw = np.exp(-0.5 * (kx / sigma) ** 2)
        kw /= np.sum(kw)
        pad = np.concatenate([u[-rad:], u, u[:rad]])
        sm = np.convolve(pad, kw, mode="valid")
        return _norm_01(sm)

    from scipy.signal import find_peaks as _find_peaks
    def _single_rep_wave(sig: np.ndarray, force_cos: bool = False) -> np.ndarray:
        u = _circ_smooth(_norm_01(sig))
        u = np.roll(u, -int(np.argmin(u)))
        if force_cos:
            return 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        pks, _ = _find_peaks(u, prominence=0.25, distance=max(6, n_eval // 5))
        if len(pks) != 1:
            return 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        return u

    # Enforce L/R target mirroring on symmetric movements so single-camera far-side occlusion never twists spine/limbs
    if sym_mode == "symmetric":
        T["pelvis"][:, 0] = 0.0
        T["thorax"][:, 0] = 0.0
        T["head"][:, 0] = 0.0
        for lk, rk, min_hw in (
            ("wrist_l", "wrist_r", 0.06),
            ("elbow_l", "elbow_r", 0.12),
            ("knee_l", "knee_r", 0.11),
            ("ankle_l", "ankle_r", 0.10),
        ):
            avg_y = 0.5 * (T[lk][:, 1] + T[rk][:, 1])
            avg_z = 0.5 * (T[lk][:, 2] + T[rk][:, 2])
            hx = np.maximum(0.5 * (np.abs(T[lk][:, 0]) + np.abs(T[rk][:, 0])), min_hw)
            T[lk][:, 0], T[lk][:, 1], T[lk][:, 2] = hx, avg_y, avg_z
            T[rk][:, 0], T[rk][:, 1], T[rk][:, 2] = -hx, avg_y, avg_z

    if stance_sched == "treadmill_alternating":
        # Shift periodic gait phase slightly so stance window [s_i..e_i] stays strictly interior away from wrap boundary 0/n_eval
        for k_t in T:
            T[k_t] = np.roll(T[k_t], 16, axis=0)
        # Convert ankle targets to heel_socket targets (ankle - 0.075m) so heel_socket tracks belt cleanly
        T["ankle_l"][:, 1] -= 0.075
        T["ankle_r"][:, 1] -= 0.075
        thr_l = float(np.percentile(T["ankle_l"][:, 1], 28))
        thr_r = float(np.percentile(T["ankle_r"][:, 1], 28))
        stance_l = T["ankle_l"][:, 1] <= thr_l
        stance_r = T["ankle_r"][:, 1] <= thr_r
        for side, mask in (("ankle_l", stance_l), ("ankle_r", stance_r)):
            T[side][mask, 1] = surf_y + 0.046 + (0.10 * T[side][mask, 2] if anim_id == "incline_treadmill_walk" else 0.0)
            if np.any(mask) and belt_travel_m > 0:
                angs = np.where(mask)[0] * (2.0 * math.pi / n_eval)
                mid_ang = math.atan2(float(np.mean(np.sin(angs))), float(np.mean(np.cos(angs))))
                mid_idx = int(round((mid_ang % (2.0 * math.pi)) / (2.0 * math.pi) * n_eval)) % n_eval
                z_mid = float(np.mean(T[side][mask, 2]))
                for k_i in np.where(mask)[0]:
                    diff_i = ((k_i - mid_idx + n_eval // 2) % n_eval) - n_eval // 2
                    T[side][k_i, 2] = z_mid - belt_travel_m * (diff_i / n_eval)
                mask_idx = np.where(mask)[0]
                if len(mask_idx) > 0:
                    shifted = np.roll(mask, 1)
                    starts = np.where(mask & ~shifted)[0]
                    ends = np.where(~mask & np.roll(mask, 1))[0]
                    if len(starts) == 1 and len(ends) == 1:
                        s_i = int(starts[0])
                        e_i = int((ends[0] - 1) % n_eval)
                        step_z = belt_travel_m / float(n_eval)
                        for off in range(1, 7):
                            kb = (s_i - off) % n_eval
                            ka = (e_i + off) % n_eval
                            if not mask[kb]:
                                w_b = max(0.0, (off - 2) / 4.0)
                                z_lin_b = T[side][s_i, 2] + off * step_z
                                T[side][kb, 2] = (1.0 - w_b) * z_lin_b + w_b * T[side][kb, 2]
                                T[side][kb, 1] = max(float(T[side][kb, 1]), surf_y + 0.046 + 0.036 * off)
                            if not mask[ka]:
                                w_a = max(0.0, (off - 2) / 4.0)
                                z_lin_a = T[side][e_i, 2] - off * step_z
                                T[side][ka, 2] = (1.0 - w_a) * z_lin_a + w_a * T[side][ka, 2]
                                T[side][ka, 1] = max(float(T[side][ka, 1]), surf_y + 0.046 + 0.036 * off)
    elif stance_sched == "plank_alternating_drive":
        hand_plant_l[:] = True
        hand_plant_r[:] = True
        # Symmetric plank hands + level torso; half-wave anti-phase knee drives so one foot stays firmly planted straight!
        T["wrist_l"][:] = np.array([0.20, surf_y + 0.104, 0.54])
        T["wrist_r"][:] = np.array([-0.20, surf_y + 0.104, 0.54])
        T["elbow_l"][:] = np.array([0.22, surf_y + 0.37, 0.50])
        T["elbow_r"][:] = np.array([-0.22, surf_y + 0.37, 0.50])
        T["pelvis"][:] = np.array([0.0, surf_y + 0.56, -0.22])
        T["thorax"][:] = np.array([0.0, surf_y + 0.65, 0.22])
        T["head"][:] = np.array([0.0, surf_y + 0.72, 0.46])
        # Align phase to video knee excursion peak if present, then apply clean half-wave drive
        kdiff = T["knee_l"][:, 2] - T["knee_r"][:, 2]
        pk_i = int(np.argmax(kdiff))
        t_sh = (t_out - pk_i / float(n_eval) + 0.25) % 1.0
        s_wave = np.sin(2.0 * np.pi * t_sh)
        drive_l = np.clip(s_wave, 0.0, 1.0) ** 1.25
        drive_r = np.clip(-s_wave, 0.0, 1.0) ** 1.25
        stance_l = drive_l < 0.05
        stance_r = drive_r < 0.05
        T["knee_l"][:, 0] = 0.14
        T["knee_l"][:, 1] = surf_y + 0.29 + 0.12 * drive_l
        T["knee_l"][:, 2] = -0.50 + 0.56 * drive_l
        T["ankle_l"][:, 0] = 0.14
        T["ankle_l"][:, 1] = surf_y + 0.050 + 0.18 * drive_l
        T["ankle_l"][:, 2] = -0.78 + 0.40 * drive_l
        T["knee_r"][:, 0] = -0.14
        T["knee_r"][:, 1] = surf_y + 0.29 + 0.12 * drive_r
        T["knee_r"][:, 2] = -0.50 + 0.56 * drive_r
        T["ankle_r"][:, 0] = -0.14
        T["ankle_r"][:, 1] = surf_y + 0.050 + 0.18 * drive_r
        T["ankle_r"][:, 2] = -0.78 + 0.40 * drive_r
    elif stance_sched == "multi_stage_complex_floor" and sym_mode == "symmetric":
        # Symmetric burpee / multi-stage floor conditioning grounded firmly on mat/floor in plank & squat
        kf_t = np.array([0.00, 0.14, 0.28, 0.36, 0.44, 0.60, 0.76, 0.86, 1.00])
        def interp_bp(pts: list[list[float]]) -> np.ndarray:
            arr = np.array(pts, dtype=np.float64)
            return np.column_stack([np.interp(t_out, kf_t, arr[:, c]) for c in range(3)])
        by = surf_y
        T["pelvis"][:] = interp_bp([
            [0.0, by + 0.56, -0.22], [0.0, by + 0.32, -0.22], [0.0, by + 0.56, -0.22], [0.0, by + 0.56, -0.10],
            [0.0, by + 0.52, -0.02], [0.0, by + 1.10, 0.00], [0.0, by + 0.52, -0.02], [0.0, by + 0.56, -0.10], [0.0, by + 0.56, -0.22],
        ])
        T["thorax"][:] = interp_bp([
            [0.0, by + 0.66, 0.22], [0.0, by + 0.38, 0.22], [0.0, by + 0.66, 0.22], [0.0, by + 0.80, 0.18],
            [0.0, by + 0.92, 0.10], [0.0, by + 1.54, 0.02], [0.0, by + 0.92, 0.10], [0.0, by + 0.80, 0.18], [0.0, by + 0.66, 0.22],
        ])
        T["head"][:] = interp_bp([
            [0.0, by + 0.73, 0.46], [0.0, by + 0.46, 0.46], [0.0, by + 0.73, 0.46], [0.0, by + 1.00, 0.32],
            [0.0, by + 1.22, 0.18], [0.0, by + 1.86, 0.02], [0.0, by + 1.22, 0.18], [0.0, by + 1.00, 0.32], [0.0, by + 0.73, 0.46],
        ])
        w_pts_l = [
            [0.24, by + 0.112, 0.44], [0.28, by + 0.112, 0.44], [0.24, by + 0.112, 0.44], [0.24, by + 0.42, 0.36],
            [0.24, by + 0.90, 0.22], [0.26, by + 2.02, 0.12], [0.24, by + 1.04, 0.20], [0.24, by + 0.36, 0.36], [0.24, by + 0.112, 0.44],
        ]
        T["wrist_l"][:] = interp_bp(w_pts_l)
        T["wrist_r"][:] = interp_bp([[-p[0], p[1], p[2]] for p in w_pts_l])
        e_pts_l = [
            [0.26, by + 0.38, 0.40], [0.36, by + 0.28, 0.34], [0.26, by + 0.38, 0.40], [0.26, by + 0.60, 0.28],
            [0.25, by + 0.96, 0.16], [0.24, by + 1.84, 0.06], [0.25, by + 0.96, 0.16], [0.26, by + 0.50, 0.32], [0.26, by + 0.38, 0.40],
        ]
        T["elbow_l"][:] = interp_bp(e_pts_l)
        T["elbow_r"][:] = interp_bp([[-p[0], p[1], p[2]] for p in e_pts_l])
        a_pts_l = [
            [0.14, by + 0.106, -0.78], [0.14, by + 0.106, -0.78], [0.14, by + 0.106, -0.78], [0.18, by + 0.34, -0.34],
            [0.18, by + 0.098, 0.02], [0.15, by + 0.32, 0.00], [0.18, by + 0.098, 0.02], [0.18, by + 0.34, -0.34], [0.14, by + 0.106, -0.78],
        ]
        T["ankle_l"][:] = interp_bp(a_pts_l)
        T["ankle_r"][:] = interp_bp([[-p[0], p[1], p[2]] for p in a_pts_l])
        k_pts_l = [
            [0.14, by + 0.28, -0.48], [0.14, by + 0.22, -0.48], [0.14, by + 0.28, -0.48], [0.22, by + 0.52, -0.02],
            [0.22, by + 0.46, 0.20], [0.15, by + 0.70, 0.04], [0.22, by + 0.46, 0.20], [0.22, by + 0.52, -0.02], [0.14, by + 0.28, -0.48],
        ]
        T["knee_l"][:] = interp_bp(k_pts_l)
        T["knee_r"][:] = interp_bp([[-p[0], p[1], p[2]] for p in k_pts_l])
        plank_b = (t_out <= 0.28) | (t_out >= 0.96)
        hand_plant_l = plank_b
        hand_plant_r = plank_b
        stance_l = plank_b | ((t_out >= 0.41) & (t_out <= 0.47)) | ((t_out >= 0.73) & (t_out <= 0.79))
        stance_r = stance_l.copy()
    elif stance_sched == "floor_lunge_twist":
        u_rot = _single_rep_wave(T["wrist_l"][:, 1], force_cos=True)
        stance_l[:] = True
        stance_r[:] = True
        hand_plant_r[:] = True
        T["pelvis"][:] = np.tile([0.0, surf_y + 0.52, 0.06], (n_eval, 1))
        T["thorax"][:] = np.column_stack([
            0.05 * u_rot,
            surf_y + 0.56 + 0.26 * u_rot,
            0.36 - 0.04 * u_rot,
        ])
        T["head"][:] = np.column_stack([
            0.08 * u_rot,
            surf_y + 0.62 + 0.38 * u_rot,
            0.54 - 0.12 * u_rot,
        ])
        T["ankle_l"][:] = np.array([0.24, surf_y + 0.079, 0.50])
        T["knee_l"][:] = np.array([0.29, surf_y + 0.50, 0.49])
        T["knee_r"][:] = np.array([-0.14, surf_y + 0.42, -0.14])
        T["ankle_r"][:] = np.array([-0.14, surf_y + 0.076, -0.68])
        T["wrist_r"][:] = np.array([-0.12, surf_y + 0.106, 0.44])
        T["elbow_r"][:] = np.array([-0.16, surf_y + 0.36, 0.40])
        # Deep inside-elbow drop -> wide lateral skyward thoracic reach (clears head cleanly, zero elbow flip)
        T["elbow_l"][:] = np.column_stack([
            0.08 + 0.34 * u_rot,
            surf_y + 0.38 + 0.68 * u_rot,
            0.28 + 0.02 * u_rot,
        ])
        T["wrist_l"][:] = np.column_stack([
            0.10 + 0.34 * u_rot,
            surf_y + 0.28 + 1.04 * u_rot,
            0.40 - 0.02 * u_rot,
        ])
    elif eq_kind == "dumbbell_pullover":
        stance_l[:] = True
        stance_r[:] = True
        from scipy.signal import find_peaks
        u_po = _circ_smooth(_norm_01(0.5 * (T["wrist_l"][:, 1] + T["wrist_r"][:, 1]), invert=True))
        u_po = np.roll(u_po, -int(np.argmin(u_po)))
        pks_p, _ = find_peaks(u_po, prominence=0.25, distance=max(6, n_eval // 5))
        if len(pks_p) != 1:
            u_po = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        # Crosswise upper-back support on rotated flatBench (pos=[0,0,-0.24], rotY=90deg)
        T["pelvis"][:] = np.tile([0.0, 0.565, 0.16], (n_eval, 1))
        T["thorax"][:] = np.tile([0.0, 0.56, -0.14], (n_eval, 1))
        T["head"][:] = np.tile([0.0, 0.50, -0.22], (n_eval, 1))
        T["knee_l"][:] = np.tile([0.24, 0.54, 0.54], (n_eval, 1))
        T["knee_r"][:] = np.tile([-0.24, 0.54, 0.54], (n_eval, 1))
        T["ankle_l"][:] = np.tile([0.24, 0.056, 0.60], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-0.24, 0.056, 0.60], (n_eval, 1))
        wy_po = 1.24 * (1.0 - u_po) + 1.08 * u_po
        wz_po = -0.02 * (1.0 - u_po) - 0.40 * u_po
        T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.02), wy_po, wz_po + 0.02])
        T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.02), wy_po, wz_po - 0.035])
        T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.26), 1.06 - 0.06 * u_po, -0.02 - 0.22 * u_po])
        T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.26), 1.06 - 0.06 * u_po, -0.02 - 0.22 * u_po])
    elif eq_kind == "svend_press":
        stance_l[:] = True
        stance_r[:] = True
        from scipy.signal import find_peaks
        u_sv = _circ_smooth(_norm_01(0.5 * (T["wrist_l"][:, 2] + T["wrist_r"][:, 2])))
        u_sv = np.roll(u_sv, -int(np.argmin(u_sv)))
        pks_s, _ = find_peaks(u_sv, prominence=0.25, distance=max(6, n_eval // 5))
        if len(pks_s) != 1:
            u_sv = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        T["ankle_l"][:] = np.tile([0.14, surf_y + 0.075, 0.0], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-0.14, surf_y + 0.075, 0.0], (n_eval, 1))
        T["knee_l"][:] = np.tile([0.14, surf_y + 0.49, 0.03], (n_eval, 1))
        T["knee_r"][:] = np.tile([-0.14, surf_y + 0.49, 0.03], (n_eval, 1))
        T["pelvis"][:] = np.tile([0.0, surf_y + 0.90, 0.0], (n_eval, 1))
        T["thorax"][:] = np.tile([0.0, surf_y + 1.35, 0.02], (n_eval, 1))
        T["head"][:] = np.tile([0.0, surf_y + 1.66, 0.03], (n_eval, 1))
        wz_sv = 0.40 + 0.28 * u_sv
        T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.17), np.full(n_eval, surf_y + 1.30), wz_sv])
        T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.17), np.full(n_eval, surf_y + 1.30), wz_sv])
        T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.24), np.full(n_eval, surf_y + 1.12), wz_sv - 0.22])
        T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.24), np.full(n_eval, surf_y + 1.12), wz_sv - 0.22])
    elif eq_kind == "incline_bench_press":
        stance_l[:] = True
        stance_r[:] = True
        from scipy.signal import find_peaks
        T["pelvis"][:] = eq_anchor.get("pelvisPos", [0.0, 0.605, 0.215])
        T["thorax"][:] = eq_anchor.get("thoraxPos", [0.0, 0.895, -0.025])
        T["head"][:] = eq_anchor.get("headPos", [0.0, 1.155, -0.185])
        kp = eq_anchor.get("kneePos", [0.24, 0.58, 0.58])
        ap = eq_anchor.get("anklePos", [0.24, 0.082, 0.64])
        T["ankle_l"][:] = ap
        T["ankle_r"][:] = [-ap[0], ap[1], ap[2]]
        T["knee_l"][:] = kp
        T["knee_r"][:] = [-kp[0], kp[1], kp[2]]
        u_ib = _circ_smooth(_norm_01(0.5 * (T["wrist_l"][:, 1] + T["wrist_r"][:, 1])))
        u_ib = np.roll(u_ib, -int(np.argmin(u_ib)))
        pks_i, _ = find_peaks(u_ib, prominence=0.25, distance=max(6, n_eval // 5))
        if len(pks_i) != 1:
            u_ib = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        if eq_anchor.get("isFly"):
            wx_ib = 0.54 - 0.36 * u_ib
            wy_ib = 0.90 + 0.42 * u_ib
            wz_ib = 0.08 + 0.10 * u_ib
            T["wrist_l"][:] = np.column_stack([wx_ib, wy_ib, wz_ib])
            T["wrist_r"][:] = np.column_stack([-wx_ib, wy_ib, wz_ib])
            T["elbow_l"][:] = np.column_stack([0.42 - 0.16 * u_ib, 0.78 + 0.24 * u_ib, wz_ib - 0.06])
            T["elbow_r"][:] = np.column_stack([-(0.42 - 0.16 * u_ib), 0.78 + 0.24 * u_ib, wz_ib - 0.06])
        else:
            gw = float(eq_anchor.get("gripHalfW", 0.30))
            wy_ib = float(eq_anchor.get("wristTouchY", 0.90)) + (float(eq_anchor.get("wristLockY", 1.38)) - float(eq_anchor.get("wristTouchY", 0.90))) * u_ib
            wz_ib = float(eq_anchor.get("wristZ", 0.14))
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, gw), wy_ib, np.full(n_eval, wz_ib)])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -gw), wy_ib, np.full(n_eval, wz_ib)])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, gw + 0.04), wy_ib - 0.22, np.full(n_eval, wz_ib - 0.04)])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -(gw + 0.04)), wy_ib - 0.22, np.full(n_eval, wz_ib - 0.04)])
    elif eq_kind == "decline_bench_press" or stance_sched == "bench_decline_hooked":
        stance_l[:] = True
        stance_r[:] = True
        from scipy.signal import find_peaks
        T["pelvis"][:] = [0.0, 0.758, 0.240]
        ap = [0.20, 0.54, 0.80]
        kp = [0.20, 0.76, 0.56]
        T["ankle_l"][:] = ap
        T["ankle_r"][:] = [-ap[0], ap[1], ap[2]]
        T["knee_l"][:] = kp
        T["knee_r"][:] = [-kp[0], kp[1], kp[2]]
        if family == "core_flexion":
            u_dc = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), 0.715 + 0.34 * u_dc, -0.155 + 0.22 * u_dc])
            T["head"][:] = np.column_stack([np.zeros(n_eval), 0.675 + 0.56 * u_dc, -0.375 + 0.36 * u_dc])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.24), 0.72 + 0.42 * u_dc, -0.22 + 0.32 * u_dc])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.24), 0.72 + 0.42 * u_dc, -0.22 + 0.32 * u_dc])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.14), 0.68 + 0.54 * u_dc, -0.32 + 0.36 * u_dc])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.14), 0.68 + 0.54 * u_dc, -0.32 + 0.36 * u_dc])
        else:
            T["thorax"][:] = eq_anchor.get("thoraxPos", [0.0, 0.68, -0.155])
            T["head"][:] = eq_anchor.get("headPos", [0.0, 0.62, -0.375])
            u_dc = _circ_smooth(_norm_01(0.5 * (T["wrist_l"][:, 1] + T["wrist_r"][:, 1])))
            u_dc = np.roll(u_dc, -int(np.argmin(u_dc)))
            pks_d, _ = find_peaks(u_dc, prominence=0.25, distance=max(6, n_eval // 5))
            if len(pks_d) != 1:
                u_dc = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
            if eq_anchor.get("isFly"):
                wx_dc = 0.54 - 0.36 * u_dc
                wy_dc = 0.76 + 0.44 * u_dc
                wz_dc = -0.10 + 0.06 * u_dc
                T["wrist_l"][:] = np.column_stack([wx_dc, wy_dc, wz_dc])
                T["wrist_r"][:] = np.column_stack([-wx_dc, wy_dc, wz_dc])
                T["elbow_l"][:] = np.column_stack([0.42 - 0.16 * u_dc, 0.62 + 0.28 * u_dc, wz_dc - 0.04])
                T["elbow_r"][:] = np.column_stack([-(0.42 - 0.16 * u_dc), 0.62 + 0.28 * u_dc, wz_dc - 0.04])
            elif eq_anchor.get("isSkullCrusher"):
                gw = float(eq_anchor.get("gripHalfW", 0.22))
                ang_sc = 0.5 * math.pi * (1.0 - u_dc) - 0.15 * u_dc
                wy_sc = 0.96 + 0.28 * np.sin(ang_sc)
                wz_sc = -0.18 - 0.28 * np.cos(ang_sc)
                T["wrist_l"][:] = np.column_stack([np.full(n_eval, gw), wy_sc, wz_sc])
                T["wrist_r"][:] = np.column_stack([np.full(n_eval, -gw), wy_sc, wz_sc])
                T["elbow_l"][:] = np.tile([gw, 0.96, -0.18], (n_eval, 1))
                T["elbow_r"][:] = np.tile([-gw, 0.96, -0.18], (n_eval, 1))
            else:
                gw = float(eq_anchor.get("gripHalfW", 0.30))
                wy_dc = float(eq_anchor.get("wristTouchY", 0.85)) + (float(eq_anchor.get("wristLockY", 1.28)) - float(eq_anchor.get("wristTouchY", 0.85))) * u_dc
                wz_dc = float(eq_anchor.get("wristZ", -0.14))
                T["wrist_l"][:] = np.column_stack([np.full(n_eval, gw), wy_dc, np.full(n_eval, wz_dc)])
                T["wrist_r"][:] = np.column_stack([np.full(n_eval, -gw), wy_dc, np.full(n_eval, wz_dc)])
                T["elbow_l"][:] = np.column_stack([np.full(n_eval, gw + 0.04), wy_dc - 0.20, np.full(n_eval, wz_dc)])
                T["elbow_r"][:] = np.column_stack([np.full(n_eval, -(gw + 0.04)), wy_dc - 0.20, np.full(n_eval, wz_dc)])
    elif stance_sched == "bench_supine_press" and eq_kind != "smith_rack":
        stance_l[:] = True
        stance_r[:] = True
        from scipy.signal import find_peaks
        T["pelvis"][:] = eq_anchor.get("pelvisPos", [0.0, surf_y + 0.162, 0.34])
        T["thorax"][:] = eq_anchor.get("thoraxPos", [0.0, surf_y + 0.165, -0.09])
        T["head"][:] = eq_anchor.get("headPos", [0.0, surf_y + 0.182, -0.31])
        kp = eq_anchor.get("kneePos", [0.26, 0.55, 0.72])
        ap = eq_anchor.get("anklePos", [0.26, 0.082, 0.79])
        T["ankle_l"][:] = ap
        T["ankle_r"][:] = [-ap[0], ap[1], ap[2]]
        T["knee_l"][:] = kp
        T["knee_r"][:] = [-kp[0], kp[1], kp[2]]
        u_bp = _circ_smooth(_norm_01(0.5 * (T["wrist_l"][:, 1] + T["wrist_r"][:, 1])))
        u_bp = np.roll(u_bp, -int(np.argmin(u_bp)))
        pks_b, _ = find_peaks(u_bp, prominence=0.25, distance=max(6, n_eval // 5))
        if len(pks_b) != 1:
            u_bp = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        if eq_anchor.get("isFly"):
            wx_f = 0.54 - 0.36 * u_bp
            wy_f = (surf_y + 0.24) + 0.42 * u_bp
            wz_f = -0.08 + 0.04 * u_bp
            T["wrist_l"][:] = np.column_stack([wx_f, wy_f, wz_f])
            T["wrist_r"][:] = np.column_stack([-wx_f, wy_f, wz_f])
            T["elbow_l"][:] = np.column_stack([0.42 - 0.16 * u_bp, (surf_y + 0.12) + 0.28 * u_bp, wz_f])
            T["elbow_r"][:] = np.column_stack([-(0.42 - 0.16 * u_bp), (surf_y + 0.12) + 0.28 * u_bp, wz_f])
        elif eq_anchor.get("isSkullCrusher"):
            gw = float(eq_anchor.get("gripHalfW", 0.22))
            ang_sc = 0.5 * math.pi * (1.0 - u_bp) - 0.10 * u_bp
            wy_sc = (surf_y + 0.44) + 0.28 * np.sin(ang_sc)
            wz_sc = -0.14 - 0.28 * np.cos(ang_sc)
            if anim_id == "tate_press":
                T["wrist_l"][:] = np.column_stack([0.14 + 0.04 * (1.0 - u_bp), (surf_y + 0.34) + 0.36 * u_bp, np.full(n_eval, -0.08)])
                T["wrist_r"][:] = np.column_stack([-(0.14 + 0.04 * (1.0 - u_bp)), (surf_y + 0.34) + 0.36 * u_bp, np.full(n_eval, -0.08)])
                T["elbow_l"][:] = np.column_stack([0.40 - 0.14 * u_bp, (surf_y + 0.36) + 0.10 * u_bp, np.full(n_eval, -0.10)])
                T["elbow_r"][:] = np.column_stack([-(0.40 - 0.14 * u_bp), (surf_y + 0.36) + 0.10 * u_bp, np.full(n_eval, -0.10)])
            else:
                T["wrist_l"][:] = np.column_stack([np.full(n_eval, gw), wy_sc, wz_sc])
                T["wrist_r"][:] = np.column_stack([np.full(n_eval, -gw), wy_sc, wz_sc])
                T["elbow_l"][:] = np.tile([gw + (0.02 if "ezBar" in stations else 0.0), surf_y + 0.45, -0.14], (n_eval, 1))
                T["elbow_r"][:] = np.tile([-(gw + (0.02 if "ezBar" in stations else 0.0)), surf_y + 0.45, -0.14], (n_eval, 1))
        elif "barbell" in exercise_spec["equipmentStations"] or "ezBar" in exercise_spec["equipmentStations"] or ("dumbbellL" in exercise_spec["equipmentStations"] and "dumbbellR" in exercise_spec["equipmentStations"]):
            gw = float(eq_anchor.get("gripHalfW", 0.34 if "barbell" in exercise_spec["equipmentStations"] else 0.28))
            y_lo = float(eq_anchor.get("barTouchY", surf_y + 0.32))
            y_hi = float(eq_anchor.get("barLockY", surf_y + 0.62))
            bar_y = y_lo + (y_hi - y_lo) * u_bp
            bar_z = -0.04 - 0.06 * u_bp
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, gw), bar_y, bar_z])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -gw), bar_y, bar_z])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, gw + 0.03), bar_y - 0.22, bar_z - 0.04])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -(gw + 0.03)), bar_y - 0.22, bar_z - 0.04])
    elif eq_kind == "roman_chair":
        from scipy.signal import find_peaks
        stance_l[:] = True
        stance_r[:] = True
        u_rc = _circ_smooth(_norm_01(T["thorax"][:, 1]))
        u_rc = np.roll(u_rc, -int(np.argmin(u_rc)))
        pks_r, _ = find_peaks(u_rc, prominence=0.25, distance=max(6, n_eval // 5))
        if len(pks_r) != 1:
            u_rc = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        # Prone on romanChair (rc_hip_pads [0,0.74,0.20] euler=-0.72 -> lift hip/thigh cleanly above pad)
        T["ankle_l"][:] = np.tile([0.14, 0.54, -0.24], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-0.14, 0.54, -0.24], (n_eval, 1))
        T["knee_l"][:] = np.tile([0.14, 0.90, 0.08], (n_eval, 1))
        T["knee_r"][:] = np.tile([-0.14, 0.90, 0.08], (n_eval, 1))
        T["pelvis"][:] = np.tile([0.0, 1.08, 0.42], (n_eval, 1))
        ang_rc = -0.95 * (1.0 - u_rc) + 0.25 * u_rc
        T["thorax"][:] = np.column_stack([np.zeros(n_eval), 1.08 + 0.43 * np.sin(ang_rc), 0.42 + 0.43 * np.cos(ang_rc)])
        T["head"][:] = np.column_stack([np.zeros(n_eval), 1.08 + 0.72 * np.sin(ang_rc), 0.42 + 0.72 * np.cos(ang_rc)])
        T["elbow_l"][:] = T["thorax"] + np.array([0.26, 0.12, 0.08])[None, :]
        T["elbow_r"][:] = T["thorax"] + np.array([-0.26, 0.12, 0.08])[None, :]
        T["wrist_l"][:] = T["head"] + np.array([0.18, 0.08, 0.06])[None, :]
        T["wrist_r"][:] = T["head"] + np.array([-0.18, 0.08, 0.06])[None, :]
    elif eq_kind == "inverted_row":
        from scipy.signal import find_peaks
        stance_l[:] = True
        stance_r[:] = True
        u_ir = _circ_smooth(_norm_01(T["thorax"][:, 1]))
        u_ir = np.roll(u_ir, -int(np.argmin(u_ir)))
        pks_i, _ = find_peaks(u_ir, prominence=0.25, distance=max(6, n_eval // 5))
        if len(pks_i) != 1:
            u_ir = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        use_rings = bool(eq_anchor.get("useRings", False))
        wy_ir = 1.09 if use_rings else 0.96
        gw_ir = 0.24 if use_rings else 0.34
        wz_ir = 0.0 if use_rings else 0.04
        T["ankle_l"][:] = np.tile([0.14, 0.082, 0.96], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-0.14, 0.082, 0.96], (n_eval, 1))
        T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.14), 0.24 + 0.14 * u_ir, np.full(n_eval, 0.62)])
        T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.14), 0.24 + 0.14 * u_ir, np.full(n_eval, 0.62)])
        T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 0.36 + 0.24 * u_ir, np.full(n_eval, 0.30)])
        T["thorax"][:] = np.column_stack([np.zeros(n_eval), 0.44 + 0.34 * u_ir, np.full(n_eval, -0.02)])
        T["head"][:] = np.column_stack([np.zeros(n_eval), 0.50 + 0.36 * u_ir, np.full(n_eval, -0.24)])
        T["wrist_l"][:] = np.tile([gw_ir, wy_ir, wz_ir], (n_eval, 1))
        T["wrist_r"][:] = np.tile([-gw_ir, wy_ir, wz_ir], (n_eval, 1))
        T["elbow_l"][:] = np.column_stack([np.full(n_eval, gw_ir + 0.06), 0.72 - 0.18 * u_ir, -0.02 - 0.14 * u_ir])
        T["elbow_r"][:] = np.column_stack([np.full(n_eval, -(gw_ir + 0.06)), 0.72 - 0.18 * u_ir, -0.02 - 0.14 * u_ir])
    elif eq_kind == "prone_bench_row":
        from scipy.signal import find_peaks
        u_pr = _circ_smooth(_norm_01(0.5 * (T["wrist_l"][:, 1] + T["wrist_r"][:, 1])))
        u_pr = np.roll(u_pr, -int(np.argmin(u_pr)))
        pks_p, _ = find_peaks(u_pr, prominence=0.25, distance=max(6, n_eval // 5))
        if len(pks_p) != 1:
            u_pr = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        if eq_anchor.get("isIncline"):
            stance_l[:] = True
            stance_r[:] = True
            # Prone chest-on-pad facing -Z/+Y (left side at -X_world, feet straddling in front of bench)
            T["ankle_l"][:] = np.tile([-0.34, 0.068, 0.52], (n_eval, 1))
            T["ankle_r"][:] = np.tile([0.34, 0.068, 0.52], (n_eval, 1))
            T["knee_l"][:] = np.tile([-0.34, 0.42, 0.38], (n_eval, 1))
            T["knee_r"][:] = np.tile([0.34, 0.42, 0.38], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.0, 0.58, 0.32], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, 0.90, -0.06], (n_eval, 1))
            T["head"][:] = np.tile([0.0, 1.12, -0.28], (n_eval, 1))
            wy_pr = 0.60 + 0.24 * u_pr
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, -0.32), wy_pr, np.full(n_eval, -0.08)])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, 0.32), wy_pr, np.full(n_eval, -0.08)])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, -0.34), wy_pr + 0.22, np.full(n_eval, -0.08)])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, 0.34), wy_pr + 0.22, np.full(n_eval, -0.08)])
        else:
            # Seal row prone on elevated flatBench (y = 0.68)
            T["pelvis"][:] = np.tile([0.0, 0.89, -0.24], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, 0.89, 0.20], (n_eval, 1))
            T["head"][:] = np.tile([0.0, 0.92, 0.44], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.14, 0.87, -0.62], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.14, 0.87, -0.62], (n_eval, 1))
            T["ankle_l"][:] = np.tile([0.14, 0.87, -0.98], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.14, 0.87, -0.98], (n_eval, 1))
            wy_sr = 0.28 + 0.44 * u_pr
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.26), wy_sr, 0.24 - 0.08 * u_pr])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.26), wy_sr, 0.24 - 0.08 * u_pr])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.30), wy_sr + 0.26, 0.18 - 0.16 * u_pr])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.30), wy_sr + 0.26, 0.18 - 0.16 * u_pr])
    elif eq_kind == "single_arm_bench_row":
        from scipy.signal import find_peaks
        stance_l[:] = True
        stance_r[:] = True
        u_sr = _circ_smooth(_norm_01(T["wrist_r"][:, 1]))
        u_sr = np.roll(u_sr, -int(np.argmin(u_sr)))
        pks_s, _ = find_peaks(u_sr, prominence=0.25, distance=max(6, n_eval // 5))
        if len(pks_s) != 1:
            u_sr = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        # Split floor stance beside flatBench (pad y=0.44 at x=0, z=[-0.63..0.59]), left hand braced on bench!
        T["ankle_l"][:] = np.tile([0.28, 0.075, -0.28], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-0.33, 0.075, -0.46], (n_eval, 1))
        T["knee_l"][:] = np.tile([0.24, 0.48, -0.14], (n_eval, 1))
        T["knee_r"][:] = np.tile([-0.31, 0.46, -0.28], (n_eval, 1))
        T["pelvis"][:] = np.tile([0.04, 0.84, -0.32], (n_eval, 1))
        T["thorax"][:] = np.tile([0.0, 0.96, 0.12], (n_eval, 1))
        T["head"][:] = np.tile([0.0, 1.04, 0.36], (n_eval, 1))
        T["wrist_l"][:] = np.tile([0.08, 0.515, 0.24], (n_eval, 1))
        T["elbow_l"][:] = np.tile([0.14, 0.78, 0.18], (n_eval, 1))
        wy_r = 0.44 + 0.34 * u_sr
        T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.28), wy_r, 0.18 - 0.12 * u_sr])
        T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.30), wy_r + 0.28, 0.14 - 0.12 * u_sr])
    elif eq_kind == "barbell_row" or anim_id == "t_bar_row":
        from scipy.signal import find_peaks
        stance_l[:] = True
        stance_r[:] = True
        is_rack = bool(eq_anchor.get("isRackPull", False))
        is_pend = bool(eq_anchor.get("isPendlay", False))
        u_br = _circ_smooth(_norm_01(0.5 * (T["wrist_l"][:, 1] + T["wrist_r"][:, 1])))
        u_br = np.roll(u_br, -int(np.argmin(u_br)))
        pks_b, _ = find_peaks(u_br, prominence=0.25, distance=max(6, n_eval // 5))
        if len(pks_b) != 1:
            u_br = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        if anim_id == "t_bar_row":
            T["ankle_l"][:] = np.tile([0.22, 0.075, 0.12], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.22, 0.075, 0.12], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.22, 0.47, 0.18], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.22, 0.47, 0.18], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.0, 0.84, 0.02], (n_eval, 1))
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), 1.12 + 0.04 * u_br, np.full(n_eval, 0.25)])
            T["head"][:] = np.column_stack([np.zeros(n_eval), 1.34 + 0.04 * u_br, np.full(n_eval, 0.41)])
            # Exact site_lm_tbar arc from pivot (0, 0.08, -0.78): pitch -0.28 -> -0.58 rad (>0.34m travel)
            p_tb = 0.28 + 0.30 * u_br
            wy_tb = 0.08 + 1.22 * np.sin(p_tb) + 0.115 * np.cos(p_tb)
            wz_tb = -0.78 + 1.22 * np.cos(p_tb) - 0.115 * np.sin(p_tb)
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.105), wy_tb, wz_tb])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.105), wy_tb, wz_tb])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.28), wy_tb + 0.24, wz_tb - 0.08])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.28), wy_tb + 0.24, wz_tb - 0.08])
        elif is_rack:
            T["ankle_l"][:] = np.tile([0.16, 0.075, -0.21], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.16, 0.075, -0.21], (n_eval, 1))
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.16), 0.47 + 0.02 * u_br, -0.17 - 0.02 * u_br])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.16), 0.47 + 0.02 * u_br, -0.17 - 0.02 * u_br])
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 0.80 + 0.10 * u_br, -0.28 + 0.14 * u_br])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), 1.08 + 0.27 * u_br, -0.06 - 0.05 * u_br])
            T["head"][:] = np.column_stack([np.zeros(n_eval), 1.26 + 0.40 * u_br, 0.08 - 0.14 * u_br])
            wy_rk = 0.62 + 0.24 * u_br
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.34), wy_rk, np.full(n_eval, 0.04)])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.34), wy_rk, np.full(n_eval, 0.04)])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.34), wy_rk + 0.28, np.full(n_eval, 0.03)])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.34), wy_rk + 0.28, np.full(n_eval, 0.03)])
        else:
            T["ankle_l"][:] = np.tile([0.16, 0.075, -0.02], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.16, 0.075, -0.02], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.16, 0.47, 0.02], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.16, 0.47, 0.02], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.0, 0.80, -0.18], (n_eval, 1))
            tz_t = 0.18 if is_pend else 0.14
            ty_t = 0.94 if is_pend else 1.06
            T["thorax"][:] = np.tile([0.0, ty_t + 0.03 * u_br[0], tz_t], (n_eval, 1))
            T["thorax"][:, 1] = ty_t + 0.04 * u_br
            T["head"][:] = np.column_stack([np.zeros(n_eval), ty_t + 0.18 + 0.04 * u_br, np.full(n_eval, tz_t + 0.26)])
            wy_br = (0.34 if is_pend else 0.46) + 0.34 * u_br
            wz_br = 0.24 - 0.06 * u_br
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.34), wy_br, wz_br])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.34), wy_br, wz_br])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.36), wy_br + 0.26, wz_br - 0.10])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.36), wy_br + 0.26, wz_br - 0.10])
    elif eq_kind == "shrug":
        from scipy.signal import find_peaks
        stance_l[:] = True
        stance_r[:] = True
        u_sh = _circ_smooth(_norm_01(0.5 * (T["wrist_l"][:, 1] + T["wrist_r"][:, 1])))
        u_sh = np.roll(u_sh, -int(np.argmin(u_sh)))
        pks_s, _ = find_peaks(u_sh, prominence=0.25, distance=max(6, n_eval // 5))
        if len(pks_s) != 1:
            u_sh = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        T["ankle_l"][:] = np.tile([0.14, 0.075, -0.02], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-0.14, 0.075, -0.02], (n_eval, 1))
        T["knee_l"][:] = np.tile([0.14, 0.49, 0.00], (n_eval, 1))
        T["knee_r"][:] = np.tile([-0.14, 0.49, 0.00], (n_eval, 1))
        T["pelvis"][:] = np.tile([0.0, 0.90, -0.04], (n_eval, 1))
        T["thorax"][:] = np.column_stack([np.zeros(n_eval), 1.35 + 0.07 * u_sh, np.zeros(n_eval)])
        T["head"][:] = np.column_stack([np.zeros(n_eval), 1.66 + 0.07 * u_sh, np.full(n_eval, 0.02)])
        if eq_anchor.get("hasBarbell"):
            wy_s = 0.74 + 0.12 * u_sh
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.30), wy_s, np.full(n_eval, 0.16)])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.30), wy_s, np.full(n_eval, 0.16)])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.28), wy_s + 0.28, np.full(n_eval, 0.12)])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.28), wy_s + 0.28, np.full(n_eval, 0.12)])
        else:
            wy_s = 0.74 + 0.12 * u_sh
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.37), wy_s, np.full(n_eval, 0.04)])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.37), wy_s, np.full(n_eval, 0.04)])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.32), wy_s + 0.28, np.full(n_eval, 0.02)])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.32), wy_s + 0.28, np.full(n_eval, 0.02)])
    elif eq_kind == "gorilla_row":
        from scipy.signal import find_peaks
        stance_l[:] = True
        stance_r[:] = True
        u_gr = _circ_smooth(_norm_01(T["wrist_r"][:, 1]))
        u_gr = np.roll(u_gr, -int(np.argmin(u_gr)))
        pks_g, _ = find_peaks(u_gr, prominence=0.25, distance=max(6, n_eval // 5))
        if len(pks_g) != 1:
            u_gr = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        T["ankle_l"][:] = np.tile([0.42, 0.075, -0.14], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-0.42, 0.075, -0.14], (n_eval, 1))
        T["knee_l"][:] = np.tile([0.44, 0.44, -0.02], (n_eval, 1))
        T["knee_r"][:] = np.tile([-0.44, 0.44, -0.02], (n_eval, 1))
        T["pelvis"][:] = np.tile([0.0, 0.72, -0.28], (n_eval, 1))
        T["thorax"][:] = np.tile([0.0, 0.90, 0.06], (n_eval, 1))
        T["head"][:] = np.tile([0.0, 1.04, 0.28], (n_eval, 1))
        T["wrist_l"][:] = np.tile([0.12, 0.36, 0.28], (n_eval, 1))
        T["elbow_l"][:] = np.tile([0.18, 0.64, 0.22], (n_eval, 1))
        wy_gr = 0.36 + 0.34 * u_gr
        T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.12), wy_gr, np.full(n_eval, 0.28)])
        T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.24), wy_gr + 0.28, 0.16 - 0.14 * u_gr])
    elif eq_kind == "meadows_row":
        stance_l[:] = True
        stance_r[:] = True
        u_mr = _single_rep_wave(T["wrist_r"][:, 1], force_cos=True)
        # Stand cleanly on +X side of landmine shaft, closer forward so arm & grip_socket_r comfortably reach site_lm_tip
        T["ankle_l"][:] = np.tile([0.44, 0.075, 0.44], (n_eval, 1))
        T["ankle_r"][:] = np.tile([0.18, 0.075, 0.14], (n_eval, 1))
        T["knee_l"][:] = np.tile([0.42, 0.48, 0.46], (n_eval, 1))
        T["knee_r"][:] = np.tile([0.18, 0.46, 0.20], (n_eval, 1))
        T["pelvis"][:] = np.tile([0.30, 0.78, 0.24], (n_eval, 1))
        T["thorax"][:] = np.tile([0.28, 1.04, 0.46], (n_eval, 1))
        T["head"][:] = np.tile([0.28, 1.24, 0.64], (n_eval, 1))
        T["wrist_l"][:] = np.tile([0.46, 0.56, 0.52], (n_eval, 1))
        T["elbow_l"][:] = np.tile([0.50, 0.84, 0.54], (n_eval, 1))
        v_mr = np.column_stack([np.full(n_eval, 0.06), (0.60 + 0.28 * u_mr) - 0.08, (0.68 - 0.06 * u_mr) + 0.78])
        v_mr = 1.570 * (v_mr / np.maximum(np.linalg.norm(v_mr, axis=1, keepdims=True), 1e-6))
        T["wrist_r"][:] = v_mr + np.array([0.0, 0.08, -0.78])[None, :]
        T["elbow_r"][:] = T["wrist_r"] + np.column_stack([np.full(n_eval, -0.10), np.full(n_eval, 0.26), -0.10 - 0.06 * u_mr])
    elif eq_kind == "single_arm_cable":
        from scipy.signal import find_peaks
        stance_l[:] = True
        stance_r[:] = True
        if eq_anchor.get("isLat"):
            T["ankle_l"][:] = np.tile([0.20, surf_y + 0.075, 0.24], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.20, surf_y + 0.15, -0.52], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.20, surf_y + 0.49, 0.22], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.20, surf_y + 0.12, -0.22], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.0, surf_y + 0.56, -0.04], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, surf_y + 0.98, 0.00], (n_eval, 1))
            T["head"][:] = np.tile([0.0, surf_y + 1.30, 0.02], (n_eval, 1))
            T["wrist_l"][:] = np.tile([0.30, surf_y + 0.60, 0.10], (n_eval, 1))
            T["elbow_l"][:] = np.tile([0.30, surf_y + 0.80, 0.04], (n_eval, 1))
            u_sc = _single_rep_wave(-T["wrist_r"][:, 1], force_cos=True)
            wy_sc = (surf_y + 1.56) * (1.0 - u_sc) + (surf_y + 0.98) * u_sc
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.18), wy_sc, np.full(n_eval, 0.24)])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.24), wy_sc - 0.24, np.full(n_eval, 0.14)])
        else:
            T["ankle_l"][:] = np.tile([0.16, 0.075, -0.10], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.16, 0.075, 0.14], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.16, 0.48, -0.06], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.16, 0.48, 0.16], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.0, 0.88, 0.02], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, 1.32, 0.04], (n_eval, 1))
            T["head"][:] = np.tile([0.0, 1.63, 0.06], (n_eval, 1))
            T["wrist_l"][:] = np.tile([0.22, 0.94, 0.04], (n_eval, 1))
            T["elbow_l"][:] = np.tile([0.24, 1.14, -0.02], (n_eval, 1))
            u_sc = _circ_smooth(_norm_01(T["wrist_r"][:, 2], invert=True))
            u_sc = np.roll(u_sc, -int(np.argmin(u_sc)))
            pks_c, _ = find_peaks(u_sc, prominence=0.25, distance=max(6, n_eval // 5))
            if len(pks_c) != 1:
                u_sc = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
            if "chest_press" in anim_id:
                # cableTower at x=-0.62, euler Y=pi -> pulley at (-0.62, 1.46, -1.08); stand well right of pulley so cable clears torso & arm
                T["ankle_l"][:] = np.tile([-0.06, 0.075, -0.10], (n_eval, 1))
                T["ankle_r"][:] = np.tile([-0.38, 0.075, 0.14], (n_eval, 1))
                T["knee_l"][:] = np.tile([-0.06, 0.48, -0.06], (n_eval, 1))
                T["knee_r"][:] = np.tile([-0.38, 0.48, 0.16], (n_eval, 1))
                T["pelvis"][:] = np.tile([-0.22, 0.88, 0.02], (n_eval, 1))
                T["thorax"][:] = np.tile([-0.22, 1.32, 0.04], (n_eval, 1))
                T["head"][:] = np.tile([-0.22, 1.63, 0.06], (n_eval, 1))
                T["wrist_l"][:] = np.tile([0.00, 0.94, 0.04], (n_eval, 1))
                T["elbow_l"][:] = np.tile([0.02, 1.14, -0.02], (n_eval, 1))
                wz_cp = 0.04 + 0.50 * u_sc
                T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.60), np.full(n_eval, 1.24), wz_cp])
                T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.58), np.full(n_eval, 1.22), wz_cp - 0.24])
            elif "curl" in anim_id:
                T["ankle_l"][:] = np.tile([0.24, 0.048, 0.14], (n_eval, 1))
                T["ankle_r"][:] = np.tile([-0.08, 0.048, 0.34], (n_eval, 1))
                T["knee_l"][:] = np.tile([0.24, 0.48, 0.18], (n_eval, 1))
                T["knee_r"][:] = np.tile([-0.08, 0.48, 0.34], (n_eval, 1))
                T["pelvis"][:] = np.tile([0.08, 0.88, 0.24], (n_eval, 1))
                T["thorax"][:] = np.tile([0.08, 1.32, 0.26], (n_eval, 1))
                T["head"][:] = np.tile([0.08, 1.63, 0.28], (n_eval, 1))
                T["wrist_l"][:] = np.tile([0.30, 0.94, 0.26], (n_eval, 1))
                T["elbow_l"][:] = np.tile([0.32, 1.14, 0.20], (n_eval, 1))
                T["elbow_r"][:] = np.tile([-0.14, 1.14, 0.16], (n_eval, 1))
                ang_bc = -0.35 * math.pi * (1.0 - u_sc) + 0.30 * math.pi * u_sc
                T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.18), 1.14 + 0.28 * np.sin(ang_bc), 0.16 + 0.28 * np.cos(ang_bc)])
            else:
                T["ankle_l"][:] = np.tile([0.44, 0.068, -0.10], (n_eval, 1))
                T["ankle_r"][:] = np.tile([0.12, 0.075, 0.14], (n_eval, 1))
                T["knee_l"][:] = np.tile([0.44, 0.48, -0.06], (n_eval, 1))
                T["knee_r"][:] = np.tile([0.12, 0.48, 0.16], (n_eval, 1))
                T["pelvis"][:] = np.tile([0.28, 0.88, 0.02], (n_eval, 1))
                T["thorax"][:] = np.tile([0.28, 1.32, 0.04], (n_eval, 1))
                T["head"][:] = np.tile([0.28, 1.63, 0.06], (n_eval, 1))
                T["wrist_l"][:] = np.tile([0.50, 0.94, 0.04], (n_eval, 1))
                T["elbow_l"][:] = np.tile([0.52, 1.14, -0.02], (n_eval, 1))
                wz_cr = 0.62 - 0.44 * u_sc
                T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.04), np.full(n_eval, 1.12), wz_cr])
                T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.06), np.full(n_eval, 1.08), wz_cr - 0.24])
    elif eq_kind == "straight_arm_pulldown":
        from scipy.signal import find_peaks
        stance_l[:] = True
        stance_r[:] = True
        u_sap = _circ_smooth(_norm_01(0.5 * (T["wrist_l"][:, 1] + T["wrist_r"][:, 1]), invert=True))
        u_sap = np.roll(u_sap, -int(np.argmin(u_sap)))
        pks_s, _ = find_peaks(u_sap, prominence=0.25, distance=max(6, n_eval // 5))
        if len(pks_s) != 1:
            u_sap = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        T["ankle_l"][:] = np.tile([0.14, 0.075, -0.02], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-0.14, 0.075, -0.02], (n_eval, 1))
        T["knee_l"][:] = np.tile([0.14, 0.48, 0.02], (n_eval, 1))
        T["knee_r"][:] = np.tile([-0.14, 0.48, 0.02], (n_eval, 1))
        T["pelvis"][:] = np.tile([0.0, 0.86, -0.08], (n_eval, 1))
        T["thorax"][:] = np.tile([0.0, 1.24, 0.06], (n_eval, 1))
        T["head"][:] = np.tile([0.0, 1.52, 0.14], (n_eval, 1))
        ang_sap = 0.62 * (1.0 - u_sap) - 1.22 * u_sap
        wy_sap = 1.38 + 0.52 * np.sin(ang_sap)
        wz_sap = 0.10 + 0.52 * np.cos(ang_sap)
        T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.24), wy_sap, wz_sap])
        T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.24), wy_sap, wz_sap])
        T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.26), 1.38 + 0.26 * np.sin(ang_sap), 0.10 + 0.26 * np.cos(ang_sap)])
        T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.26), 1.38 + 0.26 * np.sin(ang_sap), 0.10 + 0.26 * np.cos(ang_sap)])
    elif stance_sched == "bench_supine_press" and eq_kind != "smith_rack":
        stance_l[:] = True
        stance_r[:] = True
        T["pelvis"][:] = eq_anchor.get("pelvisPos", [0.0, surf_y + 0.162, 0.34])
        T["thorax"][:] = eq_anchor.get("thoraxPos", [0.0, surf_y + 0.165, -0.09])
        T["head"][:] = eq_anchor.get("headPos", [0.0, surf_y + 0.182, -0.31])
        kp = eq_anchor.get("kneePos", [0.26, 0.55, 0.72])
        ap = eq_anchor.get("anklePos", [0.26, 0.082, 0.79])
        T["ankle_l"][:] = ap
        T["ankle_r"][:] = [-ap[0], ap[1], ap[2]]
        T["knee_l"][:] = kp
        T["knee_r"][:] = [-kp[0], kp[1], kp[2]]
        if "barbell" in exercise_spec["equipmentStations"]:
            gw = float(eq_anchor.get("gripHalfW", 0.34))
            bar_y = np.clip(0.5 * (T["wrist_l"][:, 1] + T["wrist_r"][:, 1]), surf_y + 0.30, surf_y + 0.60)
            bar_z = 0.5 * (T["wrist_l"][:, 2] + T["wrist_r"][:, 2])
            T["wrist_l"][:, 0], T["wrist_l"][:, 1], T["wrist_l"][:, 2] = gw, bar_y, bar_z
            T["wrist_r"][:, 0], T["wrist_r"][:, 1], T["wrist_r"][:, 2] = -gw, bar_y, bar_z
    elif anim_id == "hip_thrust":
        stance_l[:] = True
        stance_r[:] = True
        u_ht = _single_rep_wave(T["pelvis"][:, 1], force_cos=True)
        # Upper back braced atop rotated flatBench (pos=[0,0,-0.34], rotY=pi/2 -> top y=0.440, z=[-0.50,-0.18])
        T["ankle_l"][:] = np.tile([0.20, 0.075, 0.48], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-0.20, 0.075, 0.48], (n_eval, 1))
        T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.20), 0.47 + 0.03 * u_ht, np.full(n_eval, 0.44)])
        T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.20), 0.47 + 0.03 * u_ht, np.full(n_eval, 0.44)])
        T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 0.31 + 0.25 * u_ht, 0.12 + 0.02 * u_ht])
        T["thorax"][:] = np.column_stack([np.zeros(n_eval), 0.61 + 0.02 * u_ht, np.full(n_eval, -0.14)])
        T["head"][:] = np.column_stack([np.zeros(n_eval), 0.75 + 0.02 * u_ht, np.full(n_eval, -0.28)])
        T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.34), T["pelvis"][:, 1] + 0.155, T["pelvis"][:, 2] + 0.03])
        T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.34), T["pelvis"][:, 1] + 0.155, T["pelvis"][:, 2] + 0.03])
        T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.36), T["thorax"][:, 1] - 0.04, T["pelvis"][:, 2] - 0.06])
        T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.36), T["thorax"][:, 1] - 0.04, T["pelvis"][:, 2] - 0.06])
    elif anim_id == "barbell_good_morning":
        stance_l[:] = True
        stance_r[:] = True
        u_gm = _single_rep_wave(-T["thorax"][:, 1], force_cos=True)
        ang_gm = 0.12 + 0.80 * u_gm
        T["ankle_l"][:] = np.tile([0.16, surf_y + 0.075, 0.0], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-0.16, surf_y + 0.075, 0.0], (n_eval, 1))
        T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.16), surf_y + 0.49 - 0.01 * u_gm, np.full(n_eval, 0.01)])
        T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.16), surf_y + 0.49 - 0.01 * u_gm, np.full(n_eval, 0.01)])
        T["pelvis"][:] = np.column_stack([np.zeros(n_eval), surf_y + 0.89 - 0.03 * u_gm, -0.02 - 0.16 * u_gm])
        sp_dir = np.column_stack([np.zeros(n_eval), np.cos(ang_gm), np.sin(ang_gm)])
        back_dir = np.column_stack([np.zeros(n_eval), sp_dir[:, 2], -sp_dir[:, 1]])
        T["thorax"][:] = T["pelvis"] + 0.320 * sp_dir
        T["head"][:] = T["thorax"] + 0.310 * sp_dir + 0.05 * (-back_dir)
        bar_c = T["thorax"] + 0.16 * sp_dir + 0.23 * back_dir
        T["wrist_l"][:] = bar_c + np.array([0.32, 0.0, 0.0])[None, :]
        T["wrist_r"][:] = bar_c + np.array([-0.32, 0.0, 0.0])[None, :]
        T["elbow_l"][:] = T["thorax"] + np.array([0.42, 0.0, 0.0])[None, :] - 0.14 * sp_dir + 0.18 * back_dir
        T["elbow_r"][:] = T["thorax"] + np.array([-0.42, 0.0, 0.0])[None, :] - 0.14 * sp_dir + 0.18 * back_dir
    elif family == "hip_hinge" and "barbell" in exercise_spec["equipmentStations"] and anim_id not in ("hip_thrust", "barbell_good_morning", "power_clean"):
        stance_l[:] = True
        stance_r[:] = True
        u_rdl = _single_rep_wave(-0.5 * (T["wrist_l"][:, 1] + T["wrist_r"][:, 1]), force_cos=True)
        T["ankle_l"][:] = np.array([0.14, surf_y + 0.075, 0.0])
        T["ankle_r"][:] = np.array([-0.14, surf_y + 0.075, 0.0])
        T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.14), surf_y + 0.49 - 0.02 * u_rdl, 0.02 - 0.03 * u_rdl])
        T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.14), surf_y + 0.49 - 0.02 * u_rdl, 0.02 - 0.03 * u_rdl])
        T["pelvis"][:] = np.column_stack([np.zeros(n_eval), surf_y + 0.90 - 0.11 * u_rdl, -0.01 - 0.18 * u_rdl])
        T["thorax"][:] = np.column_stack([np.zeros(n_eval), surf_y + 1.35 - 0.33 * u_rdl, 0.00 + 0.22 * u_rdl])
        T["head"][:] = np.column_stack([np.zeros(n_eval), surf_y + 1.66 - 0.46 * u_rdl, 0.02 + 0.38 * u_rdl])
        bar_y = surf_y + 0.84 - 0.35 * u_rdl
        bar_z = 0.24 + 0.06 * u_rdl
        T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.34), bar_y, bar_z])
        T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.34), bar_y, bar_z])
        T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.32), bar_y + 0.28, bar_z - 0.02])
        T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.32), bar_y + 0.28, bar_z - 0.02])
    elif eq_kind == "goblet_squat":
        stance_l[:] = True
        stance_r[:] = True
        u_sq = _single_rep_wave(-T["pelvis"][:, 1], force_cos=True)
        pel_lo = float(eq_anchor.get("squatDepthPelvisY", surf_y + 0.46))
        pel_hi = float(eq_anchor.get("standPelvisY", surf_y + 0.90))
        T["pelvis"][:] = np.column_stack([
            np.zeros(n_eval),
            pel_hi - (pel_hi - pel_lo) * u_sq,
            -0.02 - 0.14 * u_sq,
        ])
        T["thorax"][:] = np.column_stack([
            np.zeros(n_eval),
            (surf_y + 1.35) - 0.47 * u_sq,
            0.00 + 0.06 * u_sq,
        ])
        T["head"][:] = np.column_stack([
            np.zeros(n_eval),
            (surf_y + 1.66) - 0.49 * u_sq,
            0.02 + 0.10 * u_sq,
        ])
        T["ankle_l"][:] = np.array([0.18, surf_y + 0.095, 0.0])
        T["ankle_r"][:] = np.array([-0.18, surf_y + 0.095, 0.0])
        T["knee_l"][:] = np.column_stack([0.18 + 0.07 * u_sq, surf_y + 0.49 - 0.04 * u_sq, 0.04 + 0.22 * u_sq])
        T["knee_r"][:] = np.column_stack([-(0.18 + 0.07 * u_sq), surf_y + 0.49 - 0.04 * u_sq, 0.04 + 0.22 * u_sq])
        T["elbow_l"][:, 0] = 0.19
        T["elbow_r"][:, 0] = -0.19
        T["elbow_l"][:, 1] = T["thorax"][:, 1] - 0.18
        T["elbow_r"][:, 1] = T["thorax"][:, 1] - 0.18
        T["elbow_l"][:, 2] = T["thorax"][:, 2] + 0.16
        T["elbow_r"][:, 2] = T["thorax"][:, 2] + 0.16
        # Palms cup upright kettlebell sides at upper chest
        T["wrist_l"][:, 0] = 0.09
        T["wrist_r"][:, 0] = -0.09
        T["wrist_l"][:, 1] = T["thorax"][:, 1] + 0.01
        T["wrist_r"][:, 1] = T["thorax"][:, 1] + 0.01
        T["wrist_l"][:, 2] = T["thorax"][:, 2] + 0.28
        T["wrist_r"][:, 2] = T["thorax"][:, 2] + 0.28
    elif eq_kind == "kettlebell_swing":
        stance_l[:] = True
        stance_r[:] = True
        u_sw = _single_rep_wave(-0.5 * (T["wrist_l"][:, 1] + T["wrist_r"][:, 1]), force_cos=True)
        T["ankle_l"][:] = np.array([0.28, surf_y + 0.074, 0.0])
        T["ankle_r"][:] = np.array([-0.28, surf_y + 0.074, 0.0])
        T["knee_l"][:] = np.column_stack([0.31 + 0.02 * u_sw, surf_y + 0.49 - 0.04 * u_sw, 0.03 + 0.05 * u_sw])
        T["knee_r"][:] = np.column_stack([-(0.31 + 0.02 * u_sw), surf_y + 0.49 - 0.04 * u_sw, 0.03 + 0.05 * u_sw])
        hp = eq_anchor.get("hingePelvis", [0.0, surf_y + 0.78, -0.20])
        ht = eq_anchor.get("hingeThorax", [0.0, surf_y + 1.06, 0.14])
        hh = eq_anchor.get("hingeHead", [0.0, surf_y + 1.21, 0.41])
        T["pelvis"][:] = np.column_stack([np.zeros(n_eval), (surf_y + 0.90) * (1.0 - u_sw) + hp[1] * u_sw, -0.01 * (1.0 - u_sw) + hp[2] * u_sw])
        T["thorax"][:] = np.column_stack([np.zeros(n_eval), (surf_y + 1.35) * (1.0 - u_sw) + ht[1] * u_sw, ht[2] * u_sw])
        T["head"][:] = np.column_stack([np.zeros(n_eval), (surf_y + 1.66) * (1.0 - u_sw) + hh[1] * u_sw, 0.02 * (1.0 - u_sw) + hh[2] * u_sw])
        # Straight-arm StrongFirst swing arc: crisp chest float at u_sw=0 -> deep backswing hike between upper thighs (wrist_z <= pelvis_z)
        ang_sw = 0.05 * (1.0 - u_sw) + float(eq_anchor.get("hikeAngleRad", -2.20)) * u_sw
        arm_len = 0.56
        sho_y = T["thorax"][:, 1] + 0.14
        sho_z = T["thorax"][:, 2] + 0.03
        w_y = sho_y + arm_len * np.sin(ang_sw)
        w_z = sho_z + arm_len * np.cos(ang_sw)
        e_y = sho_y + 0.28 * np.sin(ang_sw)
        e_z = sho_z + 0.28 * np.cos(ang_sw)
        T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.052), w_y, w_z])
        T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.052), w_y, w_z])
        T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.15), e_y, e_z])
        T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.15), e_y, e_z])
    elif eq_kind == "dumbbell_overhead_press":
        stance_l[:] = True
        stance_r[:] = True
        is_seated = bool(eq_anchor.get("seated", False))
        if is_seated:
            pp = eq_anchor.get("pelvisPos", [0.0, 0.59, 0.26])
            tp = eq_anchor.get("thoraxPos", [0.0, 0.99, 0.26])
            hp = eq_anchor.get("headPos", [0.0, 1.30, 0.27])
            kp = eq_anchor.get("kneePos", [0.27, 0.56, 0.58])
            ap = eq_anchor.get("anklePos", [0.27, 0.082, 0.60])
            T["pelvis"][:] = np.array(pp)
            T["thorax"][:] = np.array(tp)
            T["head"][:] = np.array(hp)
            T["knee_l"][:] = np.array(kp)
            T["knee_r"][:] = np.array([-kp[0], kp[1], kp[2]])
            T["ankle_l"][:] = np.array(ap)
            T["ankle_r"][:] = np.array([-ap[0], ap[1], ap[2]])
        else:
            T["ankle_l"][:] = np.array([0.14, surf_y + 0.075, 0.0])
            T["ankle_r"][:] = np.array([-0.14, surf_y + 0.075, 0.0])
            T["knee_l"][:] = np.array([0.14, surf_y + 0.49, 0.03])
            T["knee_r"][:] = np.array([-0.14, surf_y + 0.49, 0.03])
            T["pelvis"][:] = np.array([0.0, surf_y + 0.90, 0.0])
            T["thorax"][:] = np.array([0.0, surf_y + 1.35, 0.02])
            T["head"][:] = np.array([0.0, surf_y + 1.66, 0.03])
        from scipy.signal import find_peaks
        u_press = _circ_smooth(_norm_01(0.5 * (T["wrist_l"][:, 1] + T["wrist_r"][:, 1])))
        u_press = np.roll(u_press, -int(np.argmin(u_press)))
        if exercise_spec.get("romSpec", {}).get("expectSinglePeak"):
            pks_u, _ = find_peaks(u_press, prominence=0.25, distance=max(6, n_eval // 5))
            if len(pks_u) != 1:
                u_press = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        rack_y = float(eq_anchor.get("rackWristY", T["thorax"][0, 1] + 0.16))
        top_y = float(eq_anchor.get("topWristY", T["thorax"][0, 1] + 0.70))
        gw = max(float(eq_anchor.get("gripHalfW", 0.33)), 0.33)
        w_y = rack_y + (top_y - rack_y) * u_press
        w_x = gw - 0.01 * u_press
        wz_base = eq_anchor.get("wristZ")
        w_z = np.full(n_eval, float(wz_base)) if wz_base is not None else (T["thorax"][:, 2] + 0.18 - 0.04 * u_press)
        T["wrist_l"][:, 0], T["wrist_l"][:, 1], T["wrist_l"][:, 2] = w_x, w_y, w_z
        T["wrist_r"][:, 0], T["wrist_r"][:, 1], T["wrist_r"][:, 2] = -w_x, w_y, w_z
        T["elbow_l"][:, 0], T["elbow_l"][:, 1], T["elbow_l"][:, 2] = 0.40 - 0.04 * u_press, w_y - 0.22 - 0.05 * u_press, w_z + 0.04
        T["elbow_r"][:, 0], T["elbow_r"][:, 1], T["elbow_r"][:, 2] = -(0.40 - 0.04 * u_press), w_y - 0.22 - 0.05 * u_press, w_z + 0.04
    elif eq_kind == "dumbbell_lateral_raise":
        stance_l[:] = True
        stance_r[:] = True
        is_seated = bool(eq_anchor.get("seated", False))
        is_leaning = bool(eq_anchor.get("isLeaning", False))
        if is_leaning:
            T["ankle_l"][:] = np.array([0.22, 0.068, 0.04])
            T["ankle_r"][:] = np.array([-0.10, 0.068, 0.04])
            T["knee_l"][:] = np.array([0.20, 0.49, 0.06])
            T["knee_r"][:] = np.array([-0.08, 0.49, 0.06])
            T["pelvis"][:] = np.array([0.08, 0.90, 0.04])
            T["thorax"][:] = np.array([0.08, 1.34, 0.06])
            T["head"][:] = np.array([0.08, 1.65, 0.08])
            T["elbow_l"][:] = np.array([0.30, 1.24, 0.06])
            T["wrist_l"][:] = np.array([0.34, 1.18, 0.08])
            u_raise = _circ_smooth(_norm_01(T["wrist_r"][:, 1]))
            u_raise = np.roll(u_raise, -int(np.argmin(u_raise)))
            T["wrist_r"][:] = np.column_stack([-0.22 - 0.42 * np.sin(0.5 * math.pi * u_raise), 0.88 + 0.52 * u_raise, np.full(n_eval, 0.10)])
            T["elbow_r"][:] = np.column_stack([-0.16 - 0.22 * u_raise, 1.12 + 0.24 * u_raise, np.full(n_eval, 0.06)])
        else:
            if is_seated:
                T["ankle_l"][:] = np.array([0.20, 0.068, 0.56])
                T["ankle_r"][:] = np.array([-0.20, 0.068, 0.56])
                T["knee_l"][:] = np.array([0.20, 0.52, 0.52])
                T["knee_r"][:] = np.array([-0.20, 0.52, 0.52])
                T["pelvis"][:] = np.array([0.0, 0.55, 0.16])
                T["thorax"][:] = np.array([0.0, 0.99, 0.18])
                T["head"][:] = np.array([0.0, 1.30, 0.20])
                base_y = 0.54
            else:
                T["ankle_l"][:] = np.array([0.14, surf_y + 0.068, 0.0])
                T["ankle_r"][:] = np.array([-0.14, surf_y + 0.068, 0.0])
                T["knee_l"][:] = np.array([0.14, surf_y + 0.49, 0.03])
                T["knee_r"][:] = np.array([-0.14, surf_y + 0.49, 0.03])
                T["pelvis"][:] = np.array([0.0, surf_y + 0.90, 0.0])
                T["thorax"][:] = np.array([0.0, surf_y + 1.34, 0.04])
                T["head"][:] = np.array([0.0, surf_y + 1.65, 0.06])
                base_y = surf_y + 0.89
            u_raise = _circ_smooth(_norm_01(0.5 * (T["wrist_l"][:, 1] + T["wrist_r"][:, 1])))
            u_raise = np.roll(u_raise, -int(np.argmin(u_raise)))
            from scipy.signal import find_peaks
            pks_lr, _ = find_peaks(u_raise, prominence=0.25, distance=max(6, n_eval // 5))
            if len(pks_lr) != 1:
                u_raise = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
            top_y = float(eq_anchor.get("topWristY", base_y + 0.51))
            top_x = float(eq_anchor.get("topWristX", 0.74))
            top_z = float(eq_anchor.get("topWristZ", 0.12))
            arm_y = base_y + (top_y - base_y) * u_raise
            arm_x = 0.33 + (top_x - 0.33) * np.sin(0.5 * np.pi * u_raise)
            arm_z = 0.13 + (top_z - 0.13) * u_raise
            T["wrist_l"][:, 0], T["wrist_l"][:, 1], T["wrist_l"][:, 2] = arm_x, arm_y, arm_z
            T["wrist_r"][:, 0], T["wrist_r"][:, 1], T["wrist_r"][:, 2] = -arm_x, arm_y, arm_z
            T["elbow_l"][:, 0], T["elbow_l"][:, 1], T["elbow_l"][:, 2] = 0.30 + 0.21 * u_raise, (base_y + 0.24) + 0.24 * u_raise, 0.07 + 0.05 * u_raise
            T["elbow_r"][:, 0], T["elbow_r"][:, 1], T["elbow_r"][:, 2] = -(0.30 + 0.21 * u_raise), (base_y + 0.24) + 0.24 * u_raise, 0.07 + 0.05 * u_raise
    elif eq_kind == "leg_press":
        u_lp = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        T["pelvis"][:] = np.tile(eq_anchor.get("pelvisPos", [0.0, 0.365, -0.020]), (n_eval, 1))
        T["thorax"][:] = np.tile(eq_anchor.get("thoraxPos", [0.0, 0.588, -0.332]), (n_eval, 1))
        T["head"][:] = np.tile(eq_anchor.get("headPos", [0.0, 0.882, -0.620]), (n_eval, 1))
        s_min = float(eq_anchor.get("sledMin", 0.275))
        s_max = float(eq_anchor.get("sledMax", 0.479))
        s_val = s_max * (1.0 - u_lp) + s_min * u_lp
        s_axis = np.array([0.0, 0.710914, 0.703279], dtype=np.float64)
        hoff = np.array(eq_anchor.get("heelPlateOffset", [0.0, -0.092, -0.045]), dtype=np.float64)
        base_l = np.array([0.16, 0.595, 0.412], dtype=np.float64) + hoff
        base_r = np.array([-0.16, 0.595, 0.412], dtype=np.float64) + hoff
        T["ankle_l"][:] = base_l[None, :] + s_val[:, None] * s_axis[None, :]
        T["ankle_r"][:] = base_r[None, :] + s_val[:, None] * s_axis[None, :]
        T["knee_l"][:] = np.column_stack([0.14 + 0.01 * u_lp, 0.56 + 0.06 * u_lp, 0.34 - 0.14 * u_lp])
        T["knee_r"][:] = np.column_stack([-(0.14 + 0.01 * u_lp), 0.56 + 0.06 * u_lp, 0.34 - 0.14 * u_lp])
        T["wrist_l"][:] = np.tile([0.28, 0.33, 0.04], (n_eval, 1))
        T["wrist_r"][:] = np.tile([-0.28, 0.33, 0.04], (n_eval, 1))
        T["elbow_l"][:] = np.tile([0.31, 0.42, -0.14], (n_eval, 1))
        T["elbow_r"][:] = np.tile([-0.31, 0.42, -0.14], (n_eval, 1))
    elif eq_kind == "seated_calf":
        u_sc = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        T["pelvis"][:] = np.tile([0.0, 0.655, -0.26], (n_eval, 1))
        T["thorax"][:] = np.tile([0.0, 1.06, -0.24], (n_eval, 1))
        T["head"][:] = np.tile([0.0, 1.37, -0.22], (n_eval, 1))
        T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.16), 0.665 + 0.04 * u_sc, np.full(n_eval, 0.18)])
        T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.16), 0.665 + 0.04 * u_sc, np.full(n_eval, 0.18)])
        T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.16), 0.265 + 0.04 * u_sc, np.full(n_eval, 0.22)])
        T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.16), 0.265 + 0.04 * u_sc, np.full(n_eval, 0.22)])
        T["wrist_l"][:] = np.tile([0.24, 0.64, 0.12], (n_eval, 1))
        T["wrist_r"][:] = np.tile([-0.24, 0.64, 0.12], (n_eval, 1))
        T["elbow_l"][:] = np.tile([0.26, 0.80, -0.06], (n_eval, 1))
        T["elbow_r"][:] = np.tile([-0.26, 0.80, -0.06], (n_eval, 1))
    elif eq_kind == "lying_leg_curl":
        u_lc = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        T["pelvis"][:] = np.tile(eq_anchor.get("pelvisPos", [0.0, 0.58, -0.05]), (n_eval, 1))
        T["thorax"][:] = np.tile(eq_anchor.get("thoraxPos", [0.0, 0.61, 0.34]), (n_eval, 1))
        T["head"][:] = np.tile(eq_anchor.get("headPos", [0.0, 0.67, 0.56]), (n_eval, 1))
        T["knee_l"][:] = np.tile([0.15, 0.625, -0.44], (n_eval, 1))
        T["knee_r"][:] = np.tile([-0.15, 0.625, -0.44], (n_eval, 1))
        # Exact 0.41m shin radius around knee trailing cleanly below/behind lc_roller
        ang_lc = 0.15 + 1.10 * u_lc
        th_c = ang_lc - 0.42
        T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.15), 0.625 + 0.41 * np.sin(th_c), -0.44 - 0.41 * np.cos(th_c)])
        T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.15), 0.625 + 0.41 * np.sin(th_c), -0.44 - 0.41 * np.cos(th_c)])
        T["wrist_l"][:] = np.tile([0.24, 0.48, 0.56], (n_eval, 1))
        T["wrist_r"][:] = np.tile([-0.24, 0.48, 0.56], (n_eval, 1))
        T["elbow_l"][:] = np.tile([0.26, 0.52, 0.42], (n_eval, 1))
        T["elbow_r"][:] = np.tile([-0.26, 0.52, 0.42], (n_eval, 1))
    elif eq_kind == "leg_ext_machine":
        u_le = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        T["pelvis"][:] = np.tile(eq_anchor.get("pelvisPos", [0.0, 0.665, 0.07]), (n_eval, 1))
        T["thorax"][:] = np.tile(eq_anchor.get("thoraxPos", [0.0, 1.06, -0.01]), (n_eval, 1))
        T["head"][:] = np.tile(eq_anchor.get("headPos", [0.0, 1.36, -0.05]), (n_eval, 1))
        T["knee_l"][:] = np.tile([0.14, 0.65, 0.36], (n_eval, 1))
        T["knee_r"][:] = np.tile([-0.14, 0.65, 0.36], (n_eval, 1))
        if eq_anchor.get("isCurl"):
            ang_c = -1.25 * (1.0 - u_le) - 0.10 * u_le
            u_r = np.column_stack([np.full(n_eval, 0.14), 0.50 - 0.27 * np.cos(ang_c) + 0.11 * np.sin(ang_c) + 0.13, 0.26 - 0.27 * np.sin(ang_c) + 0.09 * np.cos(ang_c) + 0.16])
            T["ankle_l"][:] = u_r
            T["ankle_r"][:] = np.column_stack([-u_r[:, 0], u_r[:, 1], u_r[:, 2]])
        else:
            T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.14), 0.44 + 0.16 * u_le, 0.34 + 0.42 * u_le])
            T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.14), 0.44 + 0.16 * u_le, 0.34 + 0.42 * u_le])
        T["wrist_l"][:] = np.tile([0.27, 0.58, 0.06], (n_eval, 1))
        T["wrist_r"][:] = np.tile([-0.27, 0.58, 0.06], (n_eval, 1))
        T["elbow_l"][:] = np.tile([0.26, 0.74, -0.02], (n_eval, 1))
        T["elbow_r"][:] = np.tile([-0.26, 0.74, -0.02], (n_eval, 1))
    elif eq_kind == "cycling_erg":
        T["pelvis"][:] = eq_anchor["pelvisPos"]
        T["thorax"][:] = eq_anchor["thoraxPos"]
        T["head"][:] = eq_anchor["headPos"]
        cc = np.array(eq_anchor["crankCenter"], dtype=np.float64)
        cr = float(eq_anchor.get("crankRadius", 0.17))
        px = float(eq_anchor.get("pedalX", 0.165))
        poff = np.array(eq_anchor.get("pedalOffset", [0.0, -0.02, -0.11]), dtype=np.float64)
        ang_c = 2.0 * math.pi * t_out
        T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.14 + poff[0]), cc[1] - cr * np.sin(ang_c) + poff[1], cc[2] + cr * np.cos(ang_c) + poff[2]])
        T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.14 + poff[0]), cc[1] + cr * np.sin(ang_c) + poff[1], cc[2] - cr * np.cos(ang_c) + poff[2]])
        T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.18), 0.60 - 0.14 * np.sin(ang_c), 0.08 + 0.12 * np.cos(ang_c)])
        T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.18), 0.60 + 0.14 * np.sin(ang_c), 0.08 - 0.12 * np.cos(ang_c)])
        if eq_anchor.get("isAssault"):
            sw = 0.28 * np.cos(ang_c)
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.25), np.full(n_eval, 1.16), 0.30 + sw * 0.35])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.25), np.full(n_eval, 1.16), 0.30 - sw * 0.35])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.26), np.full(n_eval, 1.02), 0.08 + sw * 0.22])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.26), np.full(n_eval, 1.02), 0.08 - sw * 0.22])
        else:
            T["wrist_l"][:] = np.tile([0.22, 1.00, 0.36], (n_eval, 1))
            T["wrist_r"][:] = np.tile([-0.22, 1.00, 0.36], (n_eval, 1))
            T["elbow_l"][:] = np.tile([0.24, 1.04, 0.14], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.24, 1.04, 0.14], (n_eval, 1))
    elif eq_kind == "rowing_erg":
        u_row = _circ_smooth(_norm_01(0.5 * (T["wrist_l"][:, 2] + T["wrist_r"][:, 2]), invert=True))
        pz = 0.02 - 0.40 * u_row
        T["pelvis"][:] = np.column_stack([np.zeros(n_eval), np.full(n_eval, 0.50), pz])
        T["thorax"][:] = np.column_stack([np.zeros(n_eval), 0.87 + 0.05 * u_row, pz + 0.14 - 0.24 * u_row])
        T["head"][:] = np.column_stack([np.zeros(n_eval), 1.16 + 0.06 * u_row, pz + 0.18 - 0.30 * u_row])
        T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.16), 0.62 - 0.14 * u_row, pz + 0.24 + 0.12 * u_row])
        T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.16), 0.62 - 0.14 * u_row, pz + 0.24 + 0.12 * u_row])
        T["ankle_l"][:] = np.tile([0.165, 0.40, 0.38], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-0.165, 0.40, 0.38], (n_eval, 1))
        T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.16), np.full(n_eval, 0.85), 0.50 - 0.42 * u_row])
        T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.16), np.full(n_eval, 0.85), 0.50 - 0.42 * u_row])
        T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.24), np.full(n_eval, 0.82), 0.24 - 0.44 * u_row])
        T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.24), np.full(n_eval, 0.82), 0.24 - 0.44 * u_row])
    elif eq_kind == "pullup_bar":
        gw = float(eq_anchor.get("gripHalfW", 0.22 if eq_anchor.get("isNeutral") else 0.34))
        wz = 0.24 if eq_anchor.get("isNeutral") else 0.0
        wy = 2.18 if eq_anchor.get("isNeutral") else 2.22
        T["wrist_l"][:] = np.tile([gw, wy, wz], (n_eval, 1))
        T["wrist_r"][:] = np.tile([-gw, wy, wz], (n_eval, 1))
        if eq_anchor.get("isCoreHang"):
            u_leg = _circ_smooth(_norm_01(0.5 * (T["knee_l"][:, 1] + T["knee_r"][:, 1])))
            T["pelvis"][:] = np.tile([0.0, 0.96, 0.05], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, 1.40, 0.05], (n_eval, 1))
            T["head"][:] = np.tile([0.0, 1.70, 0.07], (n_eval, 1))
            T["elbow_l"][:] = np.tile([gw + 0.02, 1.84, wz + 0.06], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-(gw + 0.02), 1.84, wz + 0.06], (n_eval, 1))
            if anim_id == "hanging_windshield_wiper":
                ang_w = 2.0 * math.pi * t_out
                sx = np.sin(ang_w)
                T["knee_l"][:] = np.column_stack([0.12 + 0.34 * sx, 1.24 + 0.14 * (sx ** 2), np.full(n_eval, 0.44)])
                T["knee_r"][:] = np.column_stack([-0.12 + 0.34 * sx, 1.24 + 0.14 * (sx ** 2), np.full(n_eval, 0.44)])
                T["ankle_l"][:] = np.column_stack([0.12 + 0.60 * sx, 1.38 + 0.26 * (sx ** 2), np.full(n_eval, 0.72)])
                T["ankle_r"][:] = np.column_stack([-0.12 + 0.60 * sx, 1.38 + 0.26 * (sx ** 2), np.full(n_eval, 0.72)])
            else:
                T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.14), 0.64 + 0.50 * u_leg, 0.04 + 0.42 * u_leg])
                T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.14), 0.64 + 0.50 * u_leg, 0.04 + 0.42 * u_leg])
                T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.14), 0.22 + 0.72 * u_leg, 0.00 + 0.72 * u_leg])
                T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.14), 0.22 + 0.72 * u_leg, 0.00 + 0.72 * u_leg])
        else:
            if anim_id == "bar_muscle_up":
                kf_mu = np.array([0.00, 0.18, 0.34, 0.45, 0.55, 0.66, 0.82, 1.00])
                def _imu(pts: list[list[float]]) -> np.ndarray:
                    arr = np.array(pts, dtype=np.float64)
                    return np.column_stack([np.interp(t_out, kf_mu, arr[:, c]) for c in range(3)])
                # Pull around front (+Z=0.16..0.24) of pu_top_bar (z=0, y=2.22), transition chest-over-bar, straight-arm dip lockout above 2.22 m
                T["wrist_l"][:] = np.tile([0.36, 2.22, 0.00], (n_eval, 1))
                T["wrist_r"][:] = np.tile([-0.36, 2.22, 0.00], (n_eval, 1))
                T["pelvis"][:] = _imu([[0.0, 1.02, 0.14], [0.0, 1.48, 0.24], [0.0, 1.92, 0.18], [0.0, 2.20, 0.14], [0.0, 2.20, 0.14], [0.0, 1.92, 0.18], [0.0, 1.48, 0.24], [0.0, 1.02, 0.14]])
                T["thorax"][:] = _imu([[0.0, 1.46, 0.12], [0.0, 1.90, 0.22], [0.0, 2.34, 0.12], [0.0, 2.64, 0.12], [0.0, 2.64, 0.12], [0.0, 2.34, 0.12], [0.0, 1.90, 0.22], [0.0, 1.46, 0.12]])
                T["head"][:] = _imu([[0.0, 1.76, 0.12], [0.0, 2.18, 0.22], [0.0, 2.62, 0.10], [0.0, 2.94, 0.12], [0.0, 2.94, 0.12], [0.0, 2.62, 0.10], [0.0, 2.18, 0.22], [0.0, 1.76, 0.12]])
                T["elbow_l"][:] = _imu([[0.38, 1.88, 0.05], [0.40, 2.02, 0.10], [0.40, 2.46, 0.04], [0.38, 2.50, 0.04], [0.38, 2.50, 0.04], [0.40, 2.46, 0.04], [0.40, 2.02, 0.10], [0.38, 1.88, 0.05]])
                T["elbow_r"][:] = _imu([[-0.38, 1.88, 0.05], [-0.40, 2.02, 0.10], [-0.40, 2.46, 0.04], [-0.38, 2.50, 0.04], [-0.38, 2.50, 0.04], [-0.40, 2.46, 0.04], [-0.40, 2.02, 0.10], [-0.38, 1.88, 0.05]])
                T["knee_l"][:] = _imu([[0.15, 0.60, 0.16], [0.15, 1.06, 0.26], [0.15, 1.42, 0.22], [0.15, 1.76, 0.18], [0.15, 1.76, 0.18], [0.15, 1.42, 0.22], [0.15, 1.06, 0.26], [0.15, 0.60, 0.16]])
                T["knee_r"][:] = _imu([[-0.15, 0.60, 0.16], [-0.15, 1.06, 0.26], [-0.15, 1.42, 0.22], [-0.15, 1.76, 0.18], [-0.15, 1.76, 0.18], [-0.15, 1.42, 0.22], [-0.15, 1.06, 0.26], [-0.15, 0.60, 0.16]])
                T["ankle_l"][:] = _imu([[0.15, 0.24, 0.16], [0.15, 0.68, 0.26], [0.15, 1.04, 0.22], [0.15, 1.38, 0.18], [0.15, 1.38, 0.18], [0.15, 1.04, 0.22], [0.15, 0.68, 0.26], [0.15, 0.24, 0.16]])
                T["ankle_r"][:] = _imu([[-0.15, 0.24, 0.16], [-0.15, 0.68, 0.26], [-0.15, 1.04, 0.22], [-0.15, 1.38, 0.18], [-0.15, 1.38, 0.18], [-0.15, 1.04, 0.22], [-0.15, 0.68, 0.26], [-0.15, 0.24, 0.16]])
            else:
                from scipy.signal import find_peaks
                u_pull = _circ_smooth(_norm_01(T["pelvis"][:, 1]))
                u_pull = np.roll(u_pull, -int(np.argmin(u_pull)))
                pks_u, _ = find_peaks(u_pull, prominence=0.25, distance=max(6, n_eval // 5))
                if len(pks_u) != 1:
                    u_pull = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
                is_mu = anim_id in ("towel_hang",)
                z_b = 0.22 if eq_anchor.get("isNeutral") else 0.20
                hz_b = 0.26
                dy_p = 0.36 if (anim_id in ("archer_pull_up", "commando_pull_up")) else (0.42 if "wide" in anim_id else 0.40)
                y0_p = 1.00 if (is_mu or "wide" in anim_id) else 0.96
                T["pelvis"][:] = np.column_stack([np.zeros(n_eval), y0_p + dy_p * u_pull, np.full(n_eval, z_b)])
                T["thorax"][:] = np.column_stack([np.zeros(n_eval), (y0_p + 0.44) + dy_p * u_pull, np.full(n_eval, z_b)])
                T["head"][:] = np.column_stack([np.zeros(n_eval), (y0_p + 0.72) + (dy_p - 0.02) * u_pull, np.full(n_eval, hz_b)])
                T["elbow_l"][:] = np.column_stack([np.full(n_eval, gw + 0.03), 1.88 + 0.08 * u_pull, np.full(n_eval, wz + 0.08)])
                T["elbow_r"][:] = np.column_stack([np.full(n_eval, -(gw + 0.03)), 1.88 + 0.08 * u_pull, np.full(n_eval, wz + 0.08)])
                T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.15), (y0_p - 0.42) + dy_p * u_pull, np.full(n_eval, z_b)])
                T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.15), (y0_p - 0.42) + dy_p * u_pull, np.full(n_eval, z_b)])
                T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.15), (y0_p - 0.78) + dy_p * u_pull, np.full(n_eval, z_b)])
                T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.15), (y0_p - 0.78) + dy_p * u_pull, np.full(n_eval, z_b)])
    elif eq_kind == "dip_bars":
        from scipy.signal import find_peaks
        u_dip = _circ_smooth(_norm_01(T["thorax"][:, 1], invert=True))
        u_dip = np.roll(u_dip, -int(np.argmin(u_dip)))
        pks_u, _ = find_peaks(u_dip, prominence=0.25, distance=max(6, n_eval // 5))
        if len(pks_u) != 1:
            u_dip = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 1.18 - 0.34 * u_dip, np.full(n_eval, 0.04)])
        T["thorax"][:] = np.column_stack([np.zeros(n_eval), 1.62 - 0.34 * u_dip, np.full(n_eval, 0.07)])
        T["head"][:] = np.column_stack([np.zeros(n_eval), 1.92 - 0.34 * u_dip, np.full(n_eval, 0.09)])
        T["wrist_l"][:] = np.tile([0.30, 1.14, 0.04], (n_eval, 1))
        T["wrist_r"][:] = np.tile([-0.30, 1.14, 0.04], (n_eval, 1))
        T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.32), 1.38 - 0.18 * u_dip, -0.06 - 0.10 * u_dip])
        T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.32), 1.38 - 0.18 * u_dip, -0.06 - 0.10 * u_dip])
        T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.14), 0.74 - 0.34 * u_dip, np.full(n_eval, 0.02)])
        T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.14), 0.74 - 0.34 * u_dip, np.full(n_eval, 0.02)])
        T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.14), 0.38 - 0.34 * u_dip, np.full(n_eval, -0.18)])
        T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.14), 0.38 - 0.34 * u_dip, np.full(n_eval, -0.18)])
    elif eq_kind == "jump_rope":
        from scipy.signal import find_peaks
        u_jmp = _circ_smooth(_norm_01(T["pelvis"][:, 1]))
        u_jmp = np.roll(u_jmp, -int(np.argmin(u_jmp)))
        pks_u, _ = find_peaks(u_jmp, prominence=0.25, distance=max(6, n_eval // 5))
        if len(pks_u) != 1:
            u_jmp = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 0.90 + 0.10 * u_jmp, np.zeros(n_eval)])
        T["thorax"][:] = np.column_stack([np.zeros(n_eval), 1.35 + 0.10 * u_jmp, np.zeros(n_eval)])
        T["head"][:] = np.column_stack([np.zeros(n_eval), 1.66 + 0.10 * u_jmp, np.full(n_eval, 0.02)])
        T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.14), 0.49 + 0.09 * u_jmp, np.full(n_eval, 0.03)])
        T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.14), 0.49 + 0.09 * u_jmp, np.full(n_eval, 0.03)])
        T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.13), 0.075 + 0.10 * u_jmp, np.zeros(n_eval)])
        T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.13), 0.075 + 0.10 * u_jmp, np.zeros(n_eval)])
        T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.26), 1.06 + 0.10 * u_jmp, np.full(n_eval, 0.02)])
        T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.26), 1.06 + 0.10 * u_jmp, np.full(n_eval, 0.02)])
        T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.34), 0.92 + 0.10 * u_jmp + 0.02 * np.sin(2.0 * math.pi * t_out), np.full(n_eval, 0.16)])
        T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.34), 0.92 + 0.10 * u_jmp + 0.02 * np.sin(2.0 * math.pi * t_out), np.full(n_eval, 0.16)])
    elif stance_sched == "multi_stage_complex_floor" and sym_mode == "asymmetric":
        # Turkish Get-Up: plant left hand BEFORE rear leg sweep at c=0.68..0.75 + stack right wrist vertically over shoulder at c=0.50
        kf_t = np.array([0.00, 0.14, 0.17, 0.23, 0.28, 0.31, 0.38, 0.48, 0.58, 0.65, 0.69, 0.75, 0.81, 0.86, 1.00])
        def interp_kf(pts_15: list[list[float]]) -> np.ndarray:
            arr = np.array(pts_15, dtype=np.float64)
            return np.column_stack([np.interp(t_out, kf_t, arr[:, c]) for c in range(3)])
        by = surf_y
        T["pelvis"][:] = interp_kf([
            [0.0, by + 0.258, -0.10], [0.0, by + 0.312, -0.10], [0.0, by + 0.38, -0.07], [0.0, by + 0.48, -0.04], [0.0, by + 0.56, 0.00],
            [0.0, by + 0.62, 0.00], [0.0, by + 0.76, 0.00], [0.0, by + 0.90, 0.00], [0.0, by + 0.76, 0.00],
            [0.0, by + 0.62, 0.00], [0.0, by + 0.52, -0.02], [0.0, by + 0.46, -0.05], [0.0, by + 0.36, -0.07], [0.0, by + 0.312, -0.10], [0.0, by + 0.258, -0.10],
        ])
        T["thorax"][:] = interp_kf([
            [0.0, by + 0.292, -0.52], [0.06, by + 0.54, -0.34], [0.04, by + 0.68, -0.24], [0.02, by + 0.84, -0.12], [0.0, by + 1.00, 0.02],
            [0.0, by + 1.06, 0.01], [0.0, by + 1.20, 0.01], [0.0, by + 1.35, 0.00], [0.0, by + 1.20, 0.01],
            [0.0, by + 1.06, 0.01], [0.02, by + 0.92, -0.08], [0.04, by + 0.82, -0.16], [0.04, by + 0.68, -0.24], [0.06, by + 0.54, -0.34], [0.0, by + 0.292, -0.52],
        ])
        T["head"][:] = interp_kf([
            [0.0, by + 0.326, -0.78], [0.04, by + 0.80, -0.38], [0.03, by + 0.96, -0.28], [0.01, by + 1.14, -0.14], [0.0, by + 1.32, 0.02],
            [0.0, by + 1.38, 0.01], [0.0, by + 1.52, 0.01], [0.0, by + 1.66, 0.00], [0.0, by + 1.52, 0.01],
            [0.0, by + 1.38, 0.01], [0.02, by + 1.24, -0.10], [0.04, by + 1.10, -0.18], [0.03, by + 0.96, -0.28], [0.04, by + 0.80, -0.38], [0.0, by + 0.326, -0.78],
        ])
        T["ankle_r"][:] = interp_kf([
            [-0.18, by + 0.114, 0.26], [-0.18, by + 0.114, 0.26], [-0.18, by + 0.114, 0.26], [-0.18, by + 0.114, 0.26], [-0.18, by + 0.114, 0.26],
            [-0.18, by + 0.36, 0.26], [-0.17, by + 0.36, 0.14], [-0.15, by + 0.078, 0.00], [-0.17, by + 0.36, 0.14],
            [-0.18, by + 0.36, 0.26], [-0.18, by + 0.114, 0.26], [-0.18, by + 0.114, 0.26], [-0.18, by + 0.114, 0.26], [-0.18, by + 0.114, 0.26], [-0.18, by + 0.114, 0.26],
        ])
        T["knee_r"][:] = interp_kf([
            [-0.20, by + 0.46, 0.22], [-0.20, by + 0.46, 0.22], [-0.20, by + 0.46, 0.22], [-0.19, by + 0.47, 0.24], [-0.18, by + 0.48, 0.26],
            [-0.18, by + 0.54, 0.24], [-0.17, by + 0.56, 0.16], [-0.15, by + 0.49, 0.04], [-0.17, by + 0.56, 0.16],
            [-0.18, by + 0.54, 0.24], [-0.18, by + 0.48, 0.26], [-0.19, by + 0.47, 0.24], [-0.20, by + 0.46, 0.22], [-0.20, by + 0.46, 0.22], [-0.20, by + 0.46, 0.22],
        ])
        # Plant left hand firmly BEFORE sweeping left leg back-to-front on descent (c=0.69 -> c=0.75)
        T["ankle_l"][:] = interp_kf([
            [0.18, by + 0.114, 0.68], [0.18, by + 0.114, 0.68], [0.22, by + 0.34, 0.60], [0.24, by + 0.36, 0.04], [0.16, by + 0.134, -0.44],
            [0.20, by + 0.32, -0.34], [0.22, by + 0.36, -0.18], [0.15, by + 0.078, 0.00], [0.22, by + 0.36, -0.18],
            [0.20, by + 0.32, -0.34], [0.16, by + 0.134, -0.44], [0.24, by + 0.36, 0.04], [0.22, by + 0.34, 0.60], [0.18, by + 0.114, 0.68], [0.18, by + 0.114, 0.68],
        ])
        T["knee_l"][:] = interp_kf([
            [0.20, by + 0.20, 0.30], [0.20, by + 0.20, 0.30], [0.24, by + 0.40, 0.34], [0.28, by + 0.40, 0.12], [0.22, by + 0.16, -0.06],
            [0.22, by + 0.36, -0.02], [0.22, by + 0.46, 0.02], [0.18, by + 0.49, 0.04], [0.22, by + 0.46, 0.02],
            [0.22, by + 0.36, -0.02], [0.22, by + 0.16, -0.06], [0.28, by + 0.40, 0.12], [0.24, by + 0.40, 0.34], [0.20, by + 0.20, 0.30], [0.20, by + 0.20, 0.30],
        ])
        T["wrist_l"][:] = interp_kf([
            [0.34, by + 0.138, -0.34], [0.34, by + 0.138, -0.34], [0.34, by + 0.26, -0.26], [0.32, by + 0.50, -0.10], [0.28, by + 0.78, 0.06],
            [0.27, by + 0.80, 0.06], [0.27, by + 0.85, 0.06], [0.26, by + 0.90, 0.06], [0.28, by + 0.72, -0.02],
            [0.31, by + 0.44, -0.18], [0.34, by + 0.138, -0.34], [0.34, by + 0.138, -0.34], [0.34, by + 0.138, -0.34], [0.34, by + 0.138, -0.34], [0.34, by + 0.138, -0.34],
        ])
        T["elbow_l"][:] = interp_kf([
            [0.26, by + 0.19, -0.42], [0.28, by + 0.36, -0.36], [0.28, by + 0.50, -0.26], [0.28, by + 0.72, -0.10], [0.26, by + 0.96, 0.02],
            [0.26, by + 1.00, 0.02], [0.25, by + 1.07, 0.02], [0.25, by + 1.14, 0.02], [0.26, by + 0.94, -0.08],
            [0.27, by + 0.66, -0.24], [0.28, by + 0.38, -0.36], [0.28, by + 0.36, -0.36], [0.28, by + 0.36, -0.36], [0.28, by + 0.36, -0.36], [0.26, by + 0.19, -0.42],
        ])
        # Stack right wrist vertically directly over shoulder (-0.21) at top lock while staying clear of head
        T["elbow_r"][:] = T["thorax"] + np.array([-0.20, 0.36, 0.05])[None, :]
        T["wrist_r"][:] = T["thorax"] + np.array([-0.22, 0.68, 0.08])[None, :]
    elif eq_kind == "lat_pulldown":
        from scipy.signal import find_peaks
        stance_l[:] = True
        stance_r[:] = True
        if sym_mode == "asymmetric":
            # Single-arm kneeling lat pulldown on floorMat (raise feet slightly so toes clear mat)
            T["ankle_l"][:] = np.tile([0.18, surf_y + 0.098, -0.28], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.18, surf_y + 0.098, -0.28], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.18, surf_y + 0.085, 0.02], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.18, surf_y + 0.085, 0.02], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.0, surf_y + 0.56, -0.02], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, surf_y + 0.96, 0.02], (n_eval, 1))
            T["head"][:] = np.tile([0.0, surf_y + 1.28, 0.04], (n_eval, 1))
            T["wrist_l"][:] = np.tile([0.30, surf_y + 0.60, 0.12], (n_eval, 1))
            T["elbow_l"][:] = np.tile([0.30, surf_y + 0.80, 0.06], (n_eval, 1))
            u_pull = _circ_smooth(_norm_01(T["wrist_r"][:, 1], invert=True))
            u_pull = np.roll(u_pull, -int(np.argmin(u_pull)))
            pks_u, _ = find_peaks(u_pull, prominence=0.18, distance=max(6, n_eval // 5))
            if len(pks_u) != 1:
                u_pull = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
            wy_sc = (surf_y + 1.56) * (1.0 - u_pull) + (surf_y + 0.98) * u_pull
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.25), wy_sc, np.full(n_eval, 0.34)])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.28), wy_sc - 0.24, np.full(n_eval, 0.22)])
        else:
            pp = eq_anchor.get("pelvisPos", [0.0, surf_y + 0.130, 0.06])
            kp = eq_anchor.get("kneePos", [0.16, surf_y + 0.065, 0.44])
            ap = eq_anchor.get("anklePos", [0.16, 0.095, 0.45])
            T["pelvis"][:] = pp
            T["knee_l"][:] = kp
            T["knee_r"][:] = [-kp[0], kp[1], kp[2]]
            T["ankle_l"][:] = ap
            T["ankle_r"][:] = [-ap[0], ap[1], ap[2]]
            # Normalized [0..1] video wrist pull phase mapped onto calibrated full overhead -> chest workspace
            u_pull = _circ_smooth(_norm_01(0.5 * (T["wrist_l"][:, 1] + T["wrist_r"][:, 1]), invert=True))
            u_pull = np.roll(u_pull, -int(np.argmin(u_pull)))
            pks_u, _ = find_peaks(u_pull, prominence=0.25, distance=max(6, n_eval // 5))
            if len(pks_u) != 1:
                u_pull = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
            tt = np.array(eq_anchor.get("thoraxTop", [0.0, surf_y + 0.56, 0.02]))
            tp = np.array(eq_anchor.get("thoraxPull", [0.0, surf_y + 0.54, -0.05]))
            ht = np.array(eq_anchor.get("headTop", [0.0, surf_y + 0.87, 0.01]))
            hp = np.array(eq_anchor.get("headPull", [0.0, surf_y + 0.85, -0.07]))
            T["thorax"][:] = tt[None, :] * (1.0 - u_pull)[:, None] + tp[None, :] * u_pull[:, None]
            T["head"][:] = ht[None, :] * (1.0 - u_pull)[:, None] + hp[None, :] * u_pull[:, None]
            by_top = float(eq_anchor.get("barTopY", surf_y + 1.24))
            by_bot = float(eq_anchor.get("barBottomY", surf_y + 0.62))
            bz_top = float(eq_anchor.get("barTopZ", 0.38))
            bz_bot = float(eq_anchor.get("barBottomZ", 0.28))
            gw = 0.055 if "close_grip" in anim_id else float(eq_anchor.get("gripHalfW", 0.30))
            bar_y = by_top * (1.0 - u_pull) + by_bot * u_pull
            bar_z = bz_top * (1.0 - u_pull) + bz_bot * u_pull
            T["wrist_l"][:, 0], T["wrist_l"][:, 1], T["wrist_l"][:, 2] = gw, bar_y, bar_z
            T["wrist_r"][:, 0], T["wrist_r"][:, 1], T["wrist_r"][:, 2] = -gw, bar_y, bar_z
            T["elbow_l"][:, 0], T["elbow_l"][:, 1], T["elbow_l"][:, 2] = 0.24 + 0.06 * u_pull, bar_y - 0.25, bar_z - 0.05
            T["elbow_r"][:, 0], T["elbow_r"][:, 1], T["elbow_r"][:, 2] = -(0.24 + 0.06 * u_pull), bar_y - 0.25, bar_z - 0.05
    elif eq_kind == "cable_row":
        from scipy.signal import find_peaks
        stance_l[:] = True
        stance_r[:] = True
        pp = eq_anchor.get("pelvisPos", [0.0, surf_y + 0.125, -0.09])
        kp = eq_anchor.get("kneePos", [0.35, surf_y + 0.08, 0.34])
        T["pelvis"][:] = pp
        T["knee_l"][:] = kp
        T["knee_r"][:] = [-kp[0], kp[1], kp[2]]
        # Brace heels cleanly against M3b cableFootPlate (site_ct_foot_l/r at [+-0.155, 0.227, 0.6045])
        fp_off = np.array(eq_anchor.get("footPlateOffset", [0.095, 0.065, -0.025]), dtype=np.float64)
        T["ankle_l"][:] = np.array([0.155 + fp_off[0], 0.227 + fp_off[1], 0.6045 + fp_off[2]])
        T["ankle_r"][:] = np.array([-0.155 - fp_off[0], 0.227 + fp_off[1], 0.6045 + fp_off[2]])
        # Normalized [0..1] horizontal video pull phase mapped onto full reach -> lower-ribs workspace
        u_pull = _circ_smooth(_norm_01(0.5 * (T["wrist_l"][:, 2] + T["wrist_r"][:, 2]), invert=True))
        u_pull = np.roll(u_pull, -int(np.argmin(u_pull)))
        pks_c, _ = find_peaks(u_pull, prominence=0.18, distance=max(6, n_eval // 5))
        if len(pks_c) != 1:
            u_pull = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        tr = np.array(eq_anchor.get("thoraxReach", [0.0, surf_y + 0.54, 0.27]))
        tp = np.array(eq_anchor.get("thoraxPull", [0.0, surf_y + 0.56, 0.14]))
        hr = np.array(eq_anchor.get("headReach", [0.0, surf_y + 0.85, 0.30]))
        hp = np.array(eq_anchor.get("headPull", [0.0, surf_y + 0.87, 0.16]))
        T["thorax"][:] = tr[None, :] * (1.0 - u_pull)[:, None] + tp[None, :] * u_pull[:, None]
        T["head"][:] = hr[None, :] * (1.0 - u_pull)[:, None] + hp[None, :] * u_pull[:, None]
        pz_reach = float(eq_anchor.get("pullReachZ", 0.48))
        pz_close = float(eq_anchor.get("pullCloseZ", 0.02))
        pull_y = float(eq_anchor.get("pullY", surf_y + 0.41))
        gw = float(eq_anchor.get("gripHalfW", 0.06))
        pull_z = pz_reach * (1.0 - u_pull) + pz_close * u_pull
        T["wrist_l"][:, 0], T["wrist_l"][:, 1], T["wrist_l"][:, 2] = gw, pull_y, pull_z
        T["wrist_r"][:, 0], T["wrist_r"][:, 1], T["wrist_r"][:, 2] = -gw, pull_y, pull_z
        T["elbow_l"][:, 0], T["elbow_l"][:, 1], T["elbow_l"][:, 2] = 0.22 + 0.04 * u_pull, pull_y - 0.03, pull_z - 0.26
        T["elbow_r"][:, 0], T["elbow_r"][:, 1], T["elbow_r"][:, 2] = -(0.22 + 0.04 * u_pull), pull_y - 0.03, pull_z - 0.26
    elif eq_kind == "cable_crossover":
        from scipy.signal import find_peaks
        stance_l[:] = True
        stance_r[:] = True
        u_fly = _circ_smooth(_norm_01(0.5 * (T["wrist_l"][:, 0] - T["wrist_r"][:, 0]), invert=True))
        u_fly = np.roll(u_fly, -int(np.argmin(u_fly)))
        pks_f, _ = find_peaks(u_fly, prominence=0.25, distance=max(6, n_eval // 5))
        if len(pks_f) != 1:
            u_fly = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        T["pelvis"][:] = np.tile([0.0, surf_y + 0.90, 0.04], (n_eval, 1))
        T["thorax"][:] = np.tile([0.0, surf_y + 1.34, 0.12], (n_eval, 1))
        T["head"][:] = np.tile([0.0, surf_y + 1.65, 0.15], (n_eval, 1))
        T["knee_l"][:] = np.tile([0.14, surf_y + 0.49, 0.08], (n_eval, 1))
        T["knee_r"][:] = np.tile([-0.14, surf_y + 0.49, 0.08], (n_eval, 1))
        T["ankle_l"][:] = np.tile([0.14, surf_y + 0.075, 0.02], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-0.14, surf_y + 0.075, 0.02], (n_eval, 1))
        wx = 0.68 - 0.56 * u_fly
        wz = 0.24 + 0.26 * u_fly
        wy = surf_y + (1.36 - 0.14 * u_fly if "rear_delt" not in anim_id else 1.32)
        T["wrist_l"][:] = np.column_stack([wx, wy if isinstance(wy, np.ndarray) else np.full(n_eval, wy), wz])
        T["wrist_r"][:] = np.column_stack([-wx, T["wrist_l"][:, 1], wz])
        T["elbow_l"][:] = np.column_stack([0.48 - 0.18 * u_fly, T["wrist_l"][:, 1] + 0.02, 0.18 + 0.16 * u_fly])
        T["elbow_r"][:] = np.column_stack([-(0.48 - 0.18 * u_fly), T["wrist_l"][:, 1] + 0.02, 0.18 + 0.16 * u_fly])
    elif eq_kind == "renegade_row":
        from scipy.signal import find_peaks
        stance_l[:] = True
        stance_r[:] = True
        hand_plant_l[:] = True
        by = surf_y
        u_rr = _circ_smooth(_norm_01(T["wrist_r"][:, 1]))
        u_rr = np.roll(u_rr, -int(np.argmin(u_rr)))
        pks_r, _ = find_peaks(u_rr, prominence=0.12, distance=max(5, n_eval // 6))
        if len(pks_r) != 1:
            u_rr = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        T["pelvis"][:] = np.tile([0.0, by + 0.44, -0.22], (n_eval, 1))
        T["thorax"][:] = np.tile([0.0, by + 0.56, 0.22], (n_eval, 1))
        T["head"][:] = np.tile([0.0, by + 0.64, 0.46], (n_eval, 1))
        T["knee_l"][:] = np.tile([0.22, by + 0.30, -0.50], (n_eval, 1))
        T["knee_r"][:] = np.tile([-0.22, by + 0.30, -0.50], (n_eval, 1))
        T["ankle_l"][:] = np.tile([0.22, by + 0.092, -0.78], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-0.22, by + 0.092, -0.78], (n_eval, 1))
        T["wrist_l"][:] = np.tile([0.23, by + 0.16, 0.34], (n_eval, 1))
        T["elbow_l"][:] = np.tile([0.23, by + 0.41, 0.34], (n_eval, 1))
        wy_rr = (by + 0.16) + 0.34 * u_rr
        T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.26), wy_rr, 0.34 - 0.10 * u_rr])
        T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.28), (by + 0.42) + 0.36 * u_rr, 0.32 - 0.18 * u_rr])
    elif anim_id == "superman_hold":
        by = surf_y
        T["pelvis"][:] = np.tile([0.0, by + 0.14, -0.16], (n_eval, 1))
        T["thorax"][:] = np.tile([0.0, by + 0.24, 0.26], (n_eval, 1))
        T["head"][:] = np.tile([0.0, by + 0.34, 0.50], (n_eval, 1))
        T["elbow_l"][:] = np.tile([0.20, by + 0.34, 0.58], (n_eval, 1))
        T["elbow_r"][:] = np.tile([-0.20, by + 0.34, 0.58], (n_eval, 1))
        T["wrist_l"][:] = np.tile([0.18, by + 0.42, 0.84], (n_eval, 1))
        T["wrist_r"][:] = np.tile([-0.18, by + 0.42, 0.84], (n_eval, 1))
        T["knee_l"][:] = np.tile([0.14, by + 0.18, -0.54], (n_eval, 1))
        T["knee_r"][:] = np.tile([-0.14, by + 0.18, -0.54], (n_eval, 1))
        T["ankle_l"][:] = np.tile([0.14, by + 0.24, -0.88], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-0.14, by + 0.24, -0.88], (n_eval, 1))
    elif anim_id == "incline_push_up":
        stance_l[:] = True
        stance_r[:] = True
        hand_plant_l[:] = True
        hand_plant_r[:] = True
        u_dip = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        T["ankle_l"][:] = np.tile([0.16, 0.075, -1.12], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-0.16, 0.075, -1.12], (n_eval, 1))
        T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.16), 0.32 - 0.10 * u_dip, np.full(n_eval, -0.80)])
        T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.16), 0.32 - 0.10 * u_dip, np.full(n_eval, -0.80)])
        T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 0.56 - 0.24 * u_dip, np.full(n_eval, -0.52)])
        T["thorax"][:] = np.column_stack([np.zeros(n_eval), 0.88 - 0.24 * u_dip, np.full(n_eval, -0.12)])
        T["head"][:] = np.column_stack([np.zeros(n_eval), 1.06 - 0.22 * u_dip, np.full(n_eval, 0.00)])
        T["wrist_l"][:] = np.tile([0.24, 0.47, 0.36], (n_eval, 1))
        T["wrist_r"][:] = np.tile([-0.24, 0.47, 0.36], (n_eval, 1))
        T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.36), 0.74 - 0.22 * u_dip, np.full(n_eval, 0.12)])
        T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.36), 0.74 - 0.22 * u_dip, np.full(n_eval, 0.12)])
    elif stance_sched == "plank_both" and surf_type in ("floor", "mat"):
        from scipy.signal import find_peaks
        stance_l[:] = True
        stance_r[:] = True
        hand_plant_l[:] = True
        hand_plant_r[:] = True
        if family == "plank_core_stability":
            u_dip = np.zeros(n_eval, dtype=np.float64)
        else:
            u_dip = _circ_smooth(_norm_01(T["thorax"][:, 1], invert=True))
            u_dip = np.roll(u_dip, -int(np.argmin(u_dip)))
            pks_d, _ = find_peaks(u_dip, prominence=0.12, distance=max(6, n_eval // 5))
            if len(pks_d) != 1 or "clap" in anim_id:
                u_dip = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        by = surf_y
        if anim_id == "ring_push_up":
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 0.84 - 0.22 * u_dip, -0.02 - 0.14 * u_dip])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), 1.16 - 0.36 * u_dip, 0.34 - 0.20 * u_dip])
            T["head"][:] = np.column_stack([np.zeros(n_eval), 1.34 - 0.36 * u_dip, 0.56 - 0.20 * u_dip])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.32), 1.095 + 0.03 * u_dip, 0.44 - 0.26 * u_dip])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.32), 1.095 + 0.03 * u_dip, 0.44 - 0.26 * u_dip])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.33), 1.15 - 0.20 * u_dip, 0.18 - 0.22 * u_dip])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.33), 1.15 - 0.20 * u_dip, 0.18 - 0.22 * u_dip])
            T["knee_l"][:] = np.tile([0.14, 0.46, -0.42], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.14, 0.46, -0.42], (n_eval, 1))
            T["ankle_l"][:] = np.tile([0.14, 0.080, -0.82], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.14, 0.080, -0.82], (n_eval, 1))
        elif anim_id == "plank_shoulder_tap":
            sw = np.sin(2.0 * math.pi * t_out)
            tap_l = np.clip(sw, 0.0, 1.0) ** 1.2
            tap_r = np.clip(-sw, 0.0, 1.0) ** 1.2
            hand_plant_l[:] = tap_l < 0.05
            hand_plant_r[:] = tap_r < 0.05
            T["pelvis"][:] = np.tile([0.0, by + 0.48, -0.20], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, by + 0.62, 0.22], (n_eval, 1))
            T["head"][:] = np.tile([0.0, by + 0.70, 0.48], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.18, by + 0.32, -0.48], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.18, by + 0.32, -0.48], (n_eval, 1))
            T["ankle_l"][:] = np.tile([0.18, by + 0.080, -0.78], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.18, by + 0.080, -0.78], (n_eval, 1))
            T["wrist_l"][:] = np.column_stack([0.22 - 0.30 * tap_l, (by + 0.106) + 0.42 * tap_l, 0.32 + 0.12 * tap_l])
            T["wrist_r"][:] = np.column_stack([-0.22 + 0.30 * tap_r, (by + 0.106) + 0.42 * tap_r, 0.32 + 0.12 * tap_r])
            T["elbow_l"][:] = np.column_stack([0.26 - 0.02 * tap_l, (by + 0.38) + 0.06 * tap_l, 0.24 + 0.10 * tap_l])
            T["elbow_r"][:] = np.column_stack([-0.26 + 0.02 * tap_r, (by + 0.38) + 0.06 * tap_r, 0.24 + 0.10 * tap_r])
        else:
            lat = 0.16 * np.sin(2.0 * math.pi * t_out) if "archer" in anim_id else np.zeros(n_eval, dtype=np.float64)
            y_lift = 0.04 if "archer" in anim_id else 0.0
            T["pelvis"][:] = np.column_stack([0.5 * lat, np.full(n_eval, by + y_lift + 0.45 - 0.20 * u_dip), np.full(n_eval, -0.20)])
            T["thorax"][:] = np.column_stack([lat, np.full(n_eval, by + y_lift + 0.59 - 0.34 * u_dip), np.full(n_eval, 0.22)])
            T["head"][:] = np.column_stack([lat, np.full(n_eval, by + y_lift + 0.67 - 0.34 * u_dip), np.full(n_eval, 0.48)])
            hw = 0.44 if ("wide" in anim_id or "archer" in anim_id) else (0.14 if "diamond" in anim_id else 0.26)
            T["wrist_l"][:] = np.tile([hw, by + 0.106, 0.32], (n_eval, 1))
            T["wrist_r"][:] = np.tile([-hw, by + 0.106, 0.32], (n_eval, 1))
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, hw + 0.08) + 0.4 * lat, by + y_lift + 0.40 - 0.20 * u_dip, np.full(n_eval, 0.22)])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -(hw + 0.08)) + 0.4 * lat, by + y_lift + 0.40 - 0.20 * u_dip, np.full(n_eval, 0.22)])
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.14), np.full(n_eval, by + y_lift + 0.32 - 0.08 * u_dip), np.full(n_eval, -0.48)])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.14), np.full(n_eval, by + y_lift + 0.32 - 0.08 * u_dip), np.full(n_eval, -0.48)])
            T["ankle_l"][:] = np.tile([0.14, by + 0.080, -0.78], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.14, by + 0.080, -0.78], (n_eval, 1))
    elif anim_id == "decline_push_up":
        from scipy.signal import find_peaks
        stance_l[:] = True
        stance_r[:] = True
        hand_plant_l[:] = True
        hand_plant_r[:] = True
        u_dip = _circ_smooth(_norm_01(T["thorax"][:, 1], invert=True))
        u_dip = np.roll(u_dip, -int(np.argmin(u_dip)))
        pks_d, _ = find_peaks(u_dip, prominence=0.12, distance=max(6, n_eval // 5))
        if len(pks_d) != 1:
            u_dip = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        by = surf_y
        T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 0.80 - 0.20 * u_dip, np.full(n_eval, -0.14)])
        T["thorax"][:] = np.column_stack([np.zeros(n_eval), 0.78 - 0.34 * u_dip, np.full(n_eval, 0.28)])
        T["head"][:] = np.column_stack([np.zeros(n_eval), 0.84 - 0.34 * u_dip, np.full(n_eval, 0.54)])
        T["wrist_l"][:] = np.tile([0.26, by + 0.192, 0.40], (n_eval, 1))
        T["wrist_r"][:] = np.tile([-0.26, by + 0.192, 0.40], (n_eval, 1))
        T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.34), 0.56 - 0.18 * u_dip, np.full(n_eval, 0.38)])
        T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.34), 0.56 - 0.18 * u_dip, np.full(n_eval, 0.38)])
        T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.14), 0.72 - 0.10 * u_dip, np.full(n_eval, -0.52)])
        T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.14), 0.72 - 0.10 * u_dip, np.full(n_eval, -0.52)])
        T["ankle_l"][:] = np.tile([0.14, 0.72, -0.92], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-0.14, 0.72, -0.92], (n_eval, 1))
    elif stance_sched in ("sled_45_leg_press", "seated_feet_planted"):
        stance_l[:] = True
        stance_r[:] = True
        if stance_sched == "sled_45_leg_press":
            hand_plant_l[:] = True
            hand_plant_r[:] = True

    # Declarative family & equipment-coupled trajectories (Part B + Part C across legs, cardio, core, mobility)
    if family == "squat_knee_dominant" and not eq_anchor and "legPress" not in stations and "hackSquat" not in stations and "kettlebell" not in stations:
        stance_l[:] = True
        stance_r[:] = True
        is_thr = (anim_id == "barbell_thruster")
        u_sq = _single_rep_wave(-T["pelvis"][:, 1], force_cos=(anim_id in ("landmine_squat", "barbell_thruster", "box_squat", "back_squat")))
        sw = 0.29 if anim_id == "sumo_squat" else (0.20 if anim_id == "landmine_squat" else 0.18)
        pel_lo = 0.48 if anim_id == "landmine_squat" else (0.68 if anim_id == "back_squat" else 0.62)
        pel_z_lo = -0.22 if anim_id == "box_squat" else (-0.12 if anim_id == "landmine_squat" else -0.14)
        az = -0.36 if anim_id == "landmine_squat" else 0.0
        ay_sq = 0.075
        T["ankle_l"][:] = np.tile([sw, surf_y + ay_sq, az], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-sw, surf_y + ay_sq, az], (n_eval, 1))
        T["knee_l"][:] = np.column_stack([np.full(n_eval, sw + 0.21 * u_sq), surf_y + 0.49 - 0.02 * u_sq, az + 0.04 + 0.20 * u_sq])
        T["knee_r"][:] = np.column_stack([np.full(n_eval, -(sw + 0.21 * u_sq)), surf_y + 0.49 - 0.02 * u_sq, az + 0.04 + 0.20 * u_sq])
        T["pelvis"][:] = np.column_stack([np.zeros(n_eval), surf_y + 0.90 - (0.90 - pel_lo) * u_sq, az - 0.02 + pel_z_lo * u_sq])
        T["thorax"][:] = np.column_stack([np.zeros(n_eval), surf_y + 1.35 - (0.41 if anim_id != "landmine_squat" else 0.42) * u_sq, az + (0.02 + 0.02 * u_sq if anim_id == "landmine_squat" else 0.03 + 0.02 * u_sq)])
        T["head"][:] = np.column_stack([np.zeros(n_eval), surf_y + 1.66 - 0.43 * u_sq, az + (0.02 + 0.04 * u_sq if anim_id == "landmine_squat" else (0.00 if is_thr else 0.04) + (0.05 if is_thr else 0.06) * u_sq)])
        if is_thr:
            press_u = np.clip((0.5 - u_sq) * 1.8, 0.0, 1.0)
            wy_th = (surf_y + 1.44 - 0.44 * u_sq) + 0.46 * press_u
            wz_th = 0.35 - 0.15 * press_u
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.34), wy_th, wz_th])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.34), wy_th, wz_th])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.34), wy_th - 0.20, wz_th + 0.16 * (1.0 - press_u)])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.34), wy_th - 0.20, wz_th + 0.16 * (1.0 - press_u)])
        elif anim_id == "front_squat":
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.26), T["thorax"][:, 1] + 0.12, T["thorax"][:, 2] + 0.24])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.26), T["thorax"][:, 1] + 0.12, T["thorax"][:, 2] + 0.24])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.26), T["thorax"][:, 1] + 0.10, T["thorax"][:, 2] + 0.40])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.26), T["thorax"][:, 1] + 0.10, T["thorax"][:, 2] + 0.40])
        elif anim_id == "zercher_squat":
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.18), T["thorax"][:, 1] - 0.04, T["thorax"][:, 2] + 0.32])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.18), T["thorax"][:, 1] - 0.04, T["thorax"][:, 2] + 0.32])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.22), T["thorax"][:, 1] - 0.14, T["thorax"][:, 2] + 0.22])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.22), T["thorax"][:, 1] - 0.14, T["thorax"][:, 2] + 0.22])
        elif anim_id in ("back_squat", "box_squat"):
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.36), T["thorax"][:, 1] + 0.18, T["thorax"][:, 2] - 0.21])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.36), T["thorax"][:, 1] + 0.18, T["thorax"][:, 2] - 0.21])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.42), T["thorax"][:, 1] - 0.14, T["thorax"][:, 2] - 0.20])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.42), T["thorax"][:, 1] - 0.14, T["thorax"][:, 2] - 0.20])
        elif anim_id == "sumo_squat":
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.045), T["pelvis"][:, 1] - 0.14, np.full(n_eval, 0.34)])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.045), T["pelvis"][:, 1] - 0.14, np.full(n_eval, 0.34)])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.20), T["thorax"][:, 1] - 0.16, np.full(n_eval, 0.24)])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.20), T["thorax"][:, 1] - 0.16, np.full(n_eval, 0.24)])
        elif anim_id == "landmine_squat":
            p_lm = -0.82 * (1.0 - u_sq) - 0.50 * u_sq
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.088), 0.08 + 1.57 * np.sin(-p_lm), 1.28 - 1.57 * np.cos(-p_lm)])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.088), 0.08 + 1.57 * np.sin(-p_lm), 1.28 - 1.57 * np.cos(-p_lm)])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.28), T["thorax"][:, 1] - 0.16, T["thorax"][:, 2] + 0.14])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.28), T["thorax"][:, 1] - 0.16, T["thorax"][:, 2] + 0.14])
        else:
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.20), T["thorax"][:, 1] - 0.04 + 0.10 * u_sq, np.full(n_eval, 0.18) + 0.26 * u_sq])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.20), T["thorax"][:, 1] - 0.04 + 0.10 * u_sq, np.full(n_eval, 0.18) + 0.26 * u_sq])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.24), T["thorax"][:, 1] - 0.20 + 0.14 * u_sq, np.full(n_eval, 0.08) + 0.14 * u_sq])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.24), T["thorax"][:, 1] - 0.20 + 0.14 * u_sq, np.full(n_eval, 0.08) + 0.14 * u_sq])
    elif anim_id == "pendulum_sissy_squat":
        stance_l[:] = True
        stance_r[:] = True
        u_ss = _single_rep_wave(-T["pelvis"][:, 1])
        T["ankle_l"][:] = np.tile([0.16, 0.048, 0.0], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-0.16, 0.048, 0.0], (n_eval, 1))
        T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.16), 0.49 - 0.14 * u_ss, 0.04 + 0.28 * u_ss])
        T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.16), 0.49 - 0.14 * u_ss, 0.04 + 0.28 * u_ss])
        T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 0.90 - 0.24 * u_ss, -0.02 - 0.08 * u_ss])
        T["thorax"][:] = np.column_stack([np.zeros(n_eval), 1.35 - 0.34 * u_ss, 0.00 - 0.26 * u_ss])
        T["head"][:] = np.column_stack([np.zeros(n_eval), 1.66 - 0.38 * u_ss, 0.02 - 0.38 * u_ss])
        T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.24), T["thorax"][:, 1] - 0.14, T["thorax"][:, 2] + 0.14])
        T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.24), T["thorax"][:, 1] - 0.14, T["thorax"][:, 2] + 0.14])
        T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.22), T["thorax"][:, 1] - 0.04, T["thorax"][:, 2] + 0.34])
        T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.22), T["thorax"][:, 1] - 0.04, T["thorax"][:, 2] + 0.34])
    elif family == "single_leg_lunge" and not eq_anchor:
        u_sl = _single_rep_wave(-T["pelvis"][:, 1], force_cos=True)
        if anim_id == "lateral_lunge":
            stance_l[:] = True
            stance_r[:] = False
            T["ankle_l"][:] = np.tile([0.16, 0.075, 0.0], (n_eval, 1))
            T["knee_l"][:] = np.column_stack([0.16 - 0.04 * u_sl, np.full(n_eval, 0.49), np.full(n_eval, 0.03)])
            T["ankle_r"][:] = np.column_stack([-0.20 - 0.32 * u_sl, 0.075 + 0.065 * (np.sin(math.pi * u_sl) ** 0.45), np.zeros(n_eval)])
            T["knee_r"][:] = np.column_stack([-0.20 - 0.26 * u_sl, 0.49 - 0.08 * u_sl, 0.03 + 0.12 * u_sl])
            T["pelvis"][:] = np.column_stack([-0.14 * u_sl, 0.90 - 0.24 * u_sl, -0.02 - 0.05 * u_sl])
            T["thorax"][:] = np.column_stack([-0.14 * u_sl, 1.35 - 0.27 * u_sl, 0.02 + 0.05 * u_sl])
            T["head"][:] = np.column_stack([-0.14 * u_sl, 1.66 - 0.29 * u_sl, 0.04 + 0.08 * u_sl])
            T["elbow_l"][:] = T["thorax"] + np.array([0.36, -0.26, 0.0])[None, :]
            T["elbow_r"][:] = T["thorax"] + np.array([-0.36, -0.26, 0.0])[None, :]
            T["wrist_l"][:] = T["thorax"] + np.array([0.38, -0.54, 0.0])[None, :]
            T["wrist_r"][:] = T["thorax"] + np.array([-0.38, -0.54, 0.0])[None, :]
        elif anim_id == "single_leg_glute_bridge":
            by = surf_y
            T["head"][:] = np.tile([0.0, by + 0.135, -0.44], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, by + 0.130, -0.18], (n_eval, 1))
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), by + 0.135 + 0.24 * u_sl, np.full(n_eval, 0.12)])
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.15), by + 0.44 + 0.04 * u_sl, np.full(n_eval, 0.30)])
            T["ankle_l"][:] = np.tile([0.15, by + 0.068, 0.46], (n_eval, 1))
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.15), by + 0.46 + 0.16 * u_sl, np.full(n_eval, 0.44)])
            T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.15), by + 0.62 + 0.24 * u_sl, np.full(n_eval, 0.68)])
            T["elbow_l"][:] = np.tile([0.24, by + 0.10, -0.14], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.24, by + 0.10, -0.14], (n_eval, 1))
            T["wrist_l"][:] = np.tile([0.28, by + 0.078, 0.08], (n_eval, 1))
            T["wrist_r"][:] = np.tile([-0.28, by + 0.078, 0.08], (n_eval, 1))
        elif anim_id == "single_leg_calf_raise":
            stance_l[:] = True
            u_cr = _single_rep_wave(T["pelvis"][:, 1])
            T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.14), 0.265 + 0.105 * u_cr, np.full(n_eval, 0.17)])
            T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.30), 0.36 + 0.095 * u_cr, np.full(n_eval, -0.34)])
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.14), 0.67 + 0.105 * u_cr, np.full(n_eval, 0.17)])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.28), 0.58 + 0.095 * u_cr, np.full(n_eval, -0.02)])
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 1.08 + 0.105 * u_cr, np.full(n_eval, 0.14)])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), 1.53 + 0.105 * u_cr, np.full(n_eval, 0.15)])
            T["head"][:] = np.column_stack([np.zeros(n_eval), 1.84 + 0.105 * u_cr, np.full(n_eval, 0.16)])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.34), 1.25 + 0.095 * u_cr, np.full(n_eval, 0.14)])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.36), 0.95 + 0.095 * u_cr, np.full(n_eval, 0.14)])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.28), 1.25 + 0.095 * u_cr, np.full(n_eval, 0.14)])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.30), 0.97 + 0.095 * u_cr, np.full(n_eval, 0.16)])
        elif anim_id == "pistol_squat":
            stance_l[:] = True
            T["ankle_l"][:] = np.tile([0.10, 0.056, 0.0], (n_eval, 1))
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.12), 0.49 - 0.04 * u_sl, 0.04 + 0.20 * u_sl])
            T["pelvis"][:] = np.column_stack([np.full(n_eval, 0.04), 0.90 - 0.44 * u_sl, -0.02 - 0.12 * u_sl])
            T["thorax"][:] = np.column_stack([np.full(n_eval, 0.04), 1.35 - 0.48 * u_sl, 0.02 + 0.06 * u_sl])
            T["head"][:] = np.column_stack([np.full(n_eval, 0.04), 1.66 - 0.50 * u_sl, 0.04 + 0.10 * u_sl])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.14), 0.62 - 0.14 * u_sl, 0.32 + 0.08 * u_sl])
            T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.14), 0.48 - 0.04 * u_sl, 0.64 + 0.08 * u_sl])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.22), T["thorax"][:, 1] - 0.04, np.full(n_eval, 0.44)])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.14), T["thorax"][:, 1] - 0.04, np.full(n_eval, 0.44)])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.24), T["thorax"][:, 1] - 0.10, np.full(n_eval, 0.22)])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.16), T["thorax"][:, 1] - 0.10, np.full(n_eval, 0.22)])
        elif anim_id == "single_leg_rdl":
            stance_l[:] = True
            u_hg = _single_rep_wave(-T["thorax"][:, 1], force_cos=True)
            T["ankle_l"][:] = np.tile([0.08, 0.075, 0.0], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.08, 0.49, 0.02], (n_eval, 1))
            T["pelvis"][:] = np.column_stack([np.full(n_eval, 0.02), 0.90 - 0.06 * u_hg, -0.02 - 0.08 * u_hg])
            T["thorax"][:] = np.column_stack([np.full(n_eval, 0.02), 1.35 - 0.40 * u_hg, 0.00 + 0.32 * u_hg])
            T["head"][:] = np.column_stack([np.full(n_eval, 0.02), 1.66 - 0.56 * u_hg, 0.02 + 0.54 * u_hg])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.21), 0.52 + 0.36 * u_hg, -0.02 - 0.36 * u_hg])
            T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.21), 0.14 + 0.72 * u_hg, -0.06 - 0.68 * u_hg])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.24), T["thorax"][:, 1] - 0.18, T["thorax"][:, 2] + 0.04])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.26), T["thorax"][:, 1] - 0.38, T["thorax"][:, 2] + 0.12])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.36), T["thorax"][:, 1] - 0.20, T["thorax"][:, 2] + 0.18])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.40), T["thorax"][:, 1] - 0.44, T["thorax"][:, 2] + 0.26])
        elif anim_id == "bulgarian_split_squat":
            stance_r[:] = True
            T["ankle_r"][:] = np.tile([-0.16, 0.075, 0.54], (n_eval, 1))
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.16), 0.49 - 0.04 * u_sl, 0.54 + 0.10 * u_sl])
            T["ankle_l"][:] = np.tile([0.14, 0.60, -0.14], (n_eval, 1))
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.14), 0.48 - 0.08 * u_sl, np.full(n_eval, 0.18)])
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 0.88 - 0.34 * u_sl, np.full(n_eval, 0.24)])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), 1.32 - 0.34 * u_sl, np.full(n_eval, 0.28)])
            T["head"][:] = np.column_stack([np.zeros(n_eval), 1.63 - 0.34 * u_sl, np.full(n_eval, 0.30)])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.32), T["thorax"][:, 1] - 0.20, np.full(n_eval, 0.28)])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.32), T["thorax"][:, 1] - 0.20, np.full(n_eval, 0.28)])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.34), T["pelvis"][:, 1] - 0.08, np.full(n_eval, 0.30)])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.34), T["pelvis"][:, 1] - 0.08, np.full(n_eval, 0.30)])
        elif anim_id == "step_up":
            stance_l[:] = True
            u_up = _single_rep_wave(T["pelvis"][:, 1], force_cos=True)
            T["ankle_l"][:] = np.tile([0.16, 0.578, 0.44], (n_eval, 1))
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.16), 0.90 + 0.08 * u_up, 0.20 + 0.18 * u_up])
            z_step = -0.22 + 0.64 * (u_up ** 1.35)
            y_step = 0.075 + 0.515 * u_up + 0.50 * np.sin(math.pi * u_up)
            T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.16), y_step, z_step])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.16), y_step + 0.40, z_step + 0.04])
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 0.90 + 0.46 * u_up, 0.00 + 0.40 * u_up])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), 1.35 + 0.46 * u_up, 0.06 + 0.36 * u_up])
            T["head"][:] = np.column_stack([np.zeros(n_eval), 1.66 + 0.46 * u_up, 0.08 + 0.34 * u_up])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.38), T["thorax"][:, 1] - 0.20, T["thorax"][:, 2]])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.38), T["thorax"][:, 1] - 0.20, T["thorax"][:, 2]])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.40), T["pelvis"][:, 1] - 0.08, T["pelvis"][:, 2] + 0.04])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.40), T["pelvis"][:, 1] - 0.08, T["pelvis"][:, 2] + 0.04])
        else:
            # lunge, reverse_lunge, curtsy_lunge (stationary split stance, front foot planted flat)
            stance_l[:] = True
            is_cu = (anim_id == "curtsy_lunge")
            lx = 0.22 if is_cu else 0.20
            rx = -0.02 if is_cu else -0.20
            T["ankle_l"][:] = np.tile([lx, 0.075, 0.30], (n_eval, 1))
            T["knee_l"][:] = np.column_stack([np.full(n_eval, lx), 0.49 - 0.02 * u_sl, 0.30 + 0.08 * u_sl])
            T["ankle_r"][:] = np.tile([rx, 0.165, -0.34 if is_cu else -0.30], (n_eval, 1))
            T["knee_r"][:] = np.column_stack([np.full(n_eval, rx), 0.49 - 0.28 * u_sl, np.full(n_eval, -0.14 if is_cu else -0.12)])
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 0.88 - 0.30 * u_sl, np.full(n_eval, 0.14)])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), 1.33 - 0.30 * u_sl, np.full(n_eval, 0.18)])
            T["head"][:] = np.column_stack([np.zeros(n_eval), 1.64 - 0.30 * u_sl, np.full(n_eval, 0.20)])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.38), T["thorax"][:, 1] - 0.22, T["thorax"][:, 2] + 0.02])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.38), T["thorax"][:, 1] - 0.22, T["thorax"][:, 2] + 0.02])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.43), T["pelvis"][:, 1] - 0.04, T["pelvis"][:, 2] + 0.02])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.43), T["pelvis"][:, 1] - 0.04, T["pelvis"][:, 2] + 0.02])
    elif family == "hip_hinge" and anim_id in ("power_clean", "dumbbell_rdl", "trap_bar_deadlift", "cable_pull_through", "glute_bridge"):
        if anim_id == "glute_bridge":
            by = surf_y
            u_gb = _single_rep_wave(T["pelvis"][:, 1])
            T["head"][:] = np.tile([0.0, by + 0.135, -0.44], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, by + 0.130, -0.18], (n_eval, 1))
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), by + 0.135 + 0.25 * u_gb, np.full(n_eval, 0.12)])
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.16), by + 0.44 + 0.04 * u_gb, np.full(n_eval, 0.30)])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.16), by + 0.44 + 0.04 * u_gb, np.full(n_eval, 0.30)])
            T["ankle_l"][:] = np.tile([0.16, by + 0.068, 0.46], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.16, by + 0.068, 0.46], (n_eval, 1))
            T["elbow_l"][:] = np.tile([0.24, by + 0.10, -0.14], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.24, by + 0.10, -0.14], (n_eval, 1))
            T["wrist_l"][:] = np.tile([0.28, by + 0.078, 0.08], (n_eval, 1))
            T["wrist_r"][:] = np.tile([-0.28, by + 0.078, 0.08], (n_eval, 1))
        elif anim_id == "power_clean":
            stance_l[:] = True
            stance_r[:] = True
            u_pc = _single_rep_wave(0.5 * (T["wrist_l"][:, 1] + T["wrist_r"][:, 1]), force_cos=True)
            T["ankle_l"][:] = np.tile([0.16, surf_y + 0.075, 0.0], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.16, surf_y + 0.075, 0.0], (n_eval, 1))
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.16), np.full(n_eval, surf_y + 0.49), 0.06 - 0.04 * u_pc])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.16), np.full(n_eval, surf_y + 0.49), 0.06 - 0.04 * u_pc])
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), surf_y + 0.82 + 0.08 * u_pc, -0.11 + 0.11 * u_pc])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), surf_y + 1.17 + 0.18 * u_pc, 0.10 - 0.08 * u_pc])
            T["head"][:] = np.column_stack([np.zeros(n_eval), surf_y + 1.42 + 0.24 * u_pc, 0.20 - 0.18 * u_pc])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.32), surf_y + 0.64 + 0.78 * u_pc, 0.22 + 0.04 * u_pc])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.32), surf_y + 0.64 + 0.78 * u_pc, 0.22 + 0.04 * u_pc])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.34), surf_y + 0.88 + 0.48 * u_pc, 0.12 - 0.04 * np.sin(math.pi * u_pc) + 0.26 * (u_pc ** 2)])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.34), surf_y + 0.88 + 0.48 * u_pc, 0.12 - 0.04 * np.sin(math.pi * u_pc) + 0.26 * (u_pc ** 2)])
        elif anim_id == "cable_pull_through":
            stance_l[:] = True
            stance_r[:] = True
            u_pt = _single_rep_wave(-T["thorax"][:, 1], force_cos=True)
            T["ankle_l"][:] = np.tile([0.48, 0.075, 0.0], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.48, 0.075, 0.0], (n_eval, 1))
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.48), 0.49 - 0.02 * u_pt, 0.04 - 0.04 * u_pt])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.48), 0.49 - 0.02 * u_pt, 0.04 - 0.04 * u_pt])
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 0.98 - 0.05 * u_pt, 0.02 - 0.14 * u_pt])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), 1.42 - 0.34 * u_pt, 0.04 + 0.24 * u_pt])
            T["head"][:] = np.column_stack([np.zeros(n_eval), 1.73 - 0.46 * u_pt, 0.06 + 0.40 * u_pt])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.035), 0.61 - 0.10 * u_pt, 0.30 - 0.18 * u_pt])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.035), 0.61 - 0.10 * u_pt, 0.30 - 0.18 * u_pt])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.24), T["thorax"][:, 1] - 0.26, T["thorax"][:, 2] + 0.06])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.24), T["thorax"][:, 1] - 0.26, T["thorax"][:, 2] + 0.06])
        else:
            # dumbbell_rdl, trap_bar_deadlift
            stance_l[:] = True
            stance_r[:] = True
            u_hg = _single_rep_wave(-T["thorax"][:, 1])
            is_tb = (anim_id == "trap_bar_deadlift")
            wx = 0.34 if is_tb else 0.34
            az_t = 0.0
            T["ankle_l"][:] = np.tile([0.18 if is_tb else 0.14, 0.075, az_t], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.18 if is_tb else -0.14, 0.075, az_t], (n_eval, 1))
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.19 if is_tb else 0.14) + (0.04 * u_hg if is_tb else 0.0), 0.49 - (0.04 if is_tb else 0.02) * u_hg, az_t + 0.02 + (0.08 if is_tb else -0.03) * u_hg])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.19 if is_tb else -0.14) - (0.04 * u_hg if is_tb else 0.0), 0.49 - (0.04 if is_tb else 0.02) * u_hg, az_t + 0.02 + (0.08 if is_tb else -0.03) * u_hg])
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 0.90 - (0.18 if is_tb else 0.12) * u_hg, az_t - 0.02 - (0.12 if is_tb else 0.18) * u_hg])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), (1.32 - 0.36 * u_hg) if is_tb else (1.35 - 0.42 * u_hg), az_t + (0.08 if is_tb else 0.22) * u_hg])
            T["head"][:] = np.column_stack([np.zeros(n_eval), (1.63 - 0.45 * u_hg) if is_tb else (1.66 - 0.56 * u_hg), az_t + 0.02 + (0.18 if is_tb else 0.38) * u_hg])
            wy_h = (0.84 - 0.34 * u_hg) if is_tb else (0.76 - 0.36 * u_hg)
            wz_h = 0.02 if is_tb else (0.12 + 0.14 * u_hg)
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, wx), wy_h, np.full(n_eval, wz_h) if is_tb else wz_h])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -wx), wy_h, np.full(n_eval, wz_h) if is_tb else wz_h])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.28 if is_tb else wx), wy_h + 0.28, (np.full(n_eval, wz_h) if is_tb else wz_h) + (0.02 if is_tb else -0.02)])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.28 if is_tb else -wx), wy_h + 0.28, (np.full(n_eval, wz_h) if is_tb else wz_h) + (0.02 if is_tb else -0.02)])
    elif family == "calf_ankle" and not eq_anchor:
        stance_l[:] = True
        stance_r[:] = True
        u_ca = _single_rep_wave(T["pelvis"][:, 1])
        if anim_id == "donkey_calf_raise":
            T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.14), 0.252 + 0.105 * u_ca, np.full(n_eval, -0.20)])
            T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.14), 0.252 + 0.105 * u_ca, np.full(n_eval, -0.20)])
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.14), 0.66 + 0.105 * u_ca, np.full(n_eval, -0.20)])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.14), 0.66 + 0.105 * u_ca, np.full(n_eval, -0.20)])
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 1.07 + 0.105 * u_ca, np.full(n_eval, -0.22)])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), 1.04 + 0.06 * u_ca, np.full(n_eval, 0.20)])
            T["head"][:] = np.column_stack([np.zeros(n_eval), 1.14 + 0.06 * u_ca, np.full(n_eval, 0.42)])
            T["elbow_l"][:] = np.tile([0.14, 0.86, 0.20], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.14, 0.86, 0.20], (n_eval, 1))
            T["wrist_l"][:] = np.tile([0.14, 0.625, 0.20], (n_eval, 1))
            T["wrist_r"][:] = np.tile([-0.14, 0.625, 0.20], (n_eval, 1))
        elif anim_id == "tibialis_raise":
            T["ankle_l"][:] = np.tile([0.14, 0.075, 0.16], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.14, 0.075, 0.16], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.14, 0.48, -0.02], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.14, 0.48, -0.02], (n_eval, 1))
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 0.87 + 0.05 * u_ca, np.full(n_eval, -0.22)])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), 1.31 + 0.05 * u_ca, np.full(n_eval, -0.24)])
            T["head"][:] = np.column_stack([np.zeros(n_eval), 1.62 + 0.05 * u_ca, np.full(n_eval, -0.22)])
            T["elbow_l"][:] = np.tile([0.24, 1.06, -0.22], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.24, 1.06, -0.22], (n_eval, 1))
            T["wrist_l"][:] = np.tile([0.24, 0.82, -0.18], (n_eval, 1))
            T["wrist_r"][:] = np.tile([-0.24, 0.82, -0.18], (n_eval, 1))
        else:
            T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.14), 0.254 + 0.105 * u_ca, np.full(n_eval, 0.14)])
            T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.14), 0.254 + 0.105 * u_ca, np.full(n_eval, 0.14)])
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.14), 0.66 + 0.105 * u_ca, np.full(n_eval, 0.14)])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.14), 0.66 + 0.105 * u_ca, np.full(n_eval, 0.14)])
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 1.07 + 0.105 * u_ca, np.full(n_eval, 0.12)])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), 1.52 + 0.105 * u_ca, np.full(n_eval, 0.13)])
            T["head"][:] = np.column_stack([np.zeros(n_eval), 1.83 + 0.105 * u_ca, np.full(n_eval, 0.14)])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.25), 1.26 + 0.105 * u_ca, np.full(n_eval, 0.12)])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.25), 1.26 + 0.105 * u_ca, np.full(n_eval, 0.12)])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.24), 0.98 + 0.105 * u_ca, np.full(n_eval, 0.14)])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.24), 0.98 + 0.105 * u_ca, np.full(n_eval, 0.14)])
    elif anim_id == "nordic_hamstring_curl":
        by = surf_y
        u_nh = _single_rep_wave(-T["thorax"][:, 1], force_cos=True)
        T["ankle_l"][:] = np.tile([0.16, by + 0.137, -0.820], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-0.16, by + 0.137, -0.820], (n_eval, 1))
        T["knee_l"][:] = np.tile([0.16, by + 0.072, -0.415], (n_eval, 1))
        T["knee_r"][:] = np.tile([-0.16, by + 0.072, -0.415], (n_eval, 1))
        ang_n = 0.06 + 1.02 * u_nh
        T["pelvis"][:] = np.column_stack([np.zeros(n_eval), by + 0.072 + 0.415 * np.cos(ang_n), -0.415 + 0.415 * np.sin(ang_n)])
        T["thorax"][:] = np.column_stack([np.zeros(n_eval), T["pelvis"][:, 1] + 0.315 * np.cos(ang_n), T["pelvis"][:, 2] + 0.315 * np.sin(ang_n)])
        T["head"][:] = np.column_stack([np.zeros(n_eval), T["thorax"][:, 1] + 0.310 * np.cos(ang_n), T["thorax"][:, 2] + 0.310 * np.sin(ang_n)])
        T["elbow_l"][:] = T["thorax"] + np.array([0.22, -0.14, 0.14])[None, :]
        T["elbow_r"][:] = T["thorax"] + np.array([-0.22, -0.14, 0.14])[None, :]
        T["wrist_l"][:] = T["thorax"] + np.array([0.22, -0.22, 0.34])[None, :]
        T["wrist_r"][:] = T["thorax"] + np.array([-0.22, -0.22, 0.34])[None, :]
    elif anim_id == "banded_clamshell":
        by = surf_y
        u_cl = _single_rep_wave(T["knee_l"][:, 1], force_cos=True)
        T["head"][:] = np.tile([-0.54, by + 0.275, 0.0], (n_eval, 1))
        T["thorax"][:] = np.tile([-0.24, by + 0.265, 0.0], (n_eval, 1))
        T["pelvis"][:] = np.tile([0.14, by + 0.265, 0.0], (n_eval, 1))
        T["knee_r"][:] = np.tile([0.46, by + 0.16, 0.24], (n_eval, 1))
        T["ankle_r"][:] = np.tile([0.78, by + 0.145, -0.02], (n_eval, 1))
        T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.44), by + 0.275 + 0.58 * u_cl, np.full(n_eval, 0.22)])
        T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.78), by + 0.295 + 0.22 * u_cl, np.full(n_eval, -0.02)])
        T["elbow_r"][:] = np.tile([-0.42, by + 0.24, 0.16], (n_eval, 1))
        T["wrist_r"][:] = np.tile([-0.56, by + 0.27, 0.14], (n_eval, 1))
        T["elbow_l"][:] = np.tile([-0.06, by + 0.365, 0.32], (n_eval, 1))
        T["wrist_l"][:] = np.tile([0.08, by + 0.205, 0.36], (n_eval, 1))
    elif anim_id == "swiss_ball_leg_curl":
        by = surf_y
        u_sb = _single_rep_wave(T["pelvis"][:, 1], force_cos=True)
        T["head"][:] = np.tile([0.0, by + 0.215, -0.68], (n_eval, 1))
        T["thorax"][:] = np.tile([0.0, by + 0.155, -0.42], (n_eval, 1))
        T["pelvis"][:] = np.column_stack([np.zeros(n_eval), by + 0.16 + 0.22 * u_sb, np.full(n_eval, -0.14)])
        T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.14), by + 0.46 + 0.36 * u_sb, 0.22 - 0.12 * u_sb])
        T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.14), by + 0.46 + 0.36 * u_sb, 0.22 - 0.12 * u_sb])
        T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.14), np.full(n_eval, 0.725), 0.72 - 0.28 * u_sb])
        T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.14), np.full(n_eval, 0.725), 0.72 - 0.28 * u_sb])
        T["elbow_l"][:] = np.tile([0.24, by + 0.10, -0.14], (n_eval, 1))
        T["elbow_r"][:] = np.tile([-0.24, by + 0.10, -0.14], (n_eval, 1))
        T["wrist_l"][:] = np.tile([0.28, by + 0.078, 0.08], (n_eval, 1))
        T["wrist_r"][:] = np.tile([-0.28, by + 0.078, 0.08], (n_eval, 1))
    elif anim_id in ("battle_rope_waves", "medicine_ball_slam", "sled_push", "ski_erg", "kettlebell_halo", "kettlebell_snatch", "box_jump", "broad_jump", "jump_squat", "jumping_jack", "split_jump_lunge", "skater_hop"):
        if anim_id == "battle_rope_waves":
            stance_l[:] = True
            stance_r[:] = True
            w_l = np.sin(2.0 * math.pi * t_out)
            T["ankle_l"][:] = np.tile([0.18, 0.048, -0.10], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.18, 0.048, -0.10], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.18, 0.46, 0.06], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.18, 0.46, 0.06], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.0, 0.80, -0.12], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, 1.22, -0.02], (n_eval, 1))
            T["head"][:] = np.tile([0.0, 1.52, 0.04], (n_eval, 1))
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.24), 1.00 + 0.08 * w_l, np.full(n_eval, 0.14)])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.24), 1.00 - 0.08 * w_l, np.full(n_eval, 0.14)])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.24), 0.90 + 0.24 * w_l, np.full(n_eval, 0.42)])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.24), 0.90 - 0.24 * w_l, np.full(n_eval, 0.42)])
        elif anim_id == "ski_erg":
            stance_l[:] = True
            stance_r[:] = True
            u_sk = _single_rep_wave(-0.5 * (T["wrist_l"][:, 1] + T["wrist_r"][:, 1]))
            T["ankle_l"][:] = np.tile([0.15, 0.123, 0.05], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.15, 0.123, 0.05], (n_eval, 1))
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.16), 0.54 - 0.03 * u_sk, 0.07 + 0.04 * u_sk])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.16), 0.54 - 0.03 * u_sk, 0.07 + 0.04 * u_sk])
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 0.94 - 0.10 * u_sk, 0.04 - 0.12 * u_sk])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), 1.39 - 0.34 * u_sk, 0.06 + 0.14 * u_sk])
            T["head"][:] = np.column_stack([np.zeros(n_eval), 1.70 - 0.44 * u_sk, 0.08 + 0.24 * u_sk])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.24), 1.75 - 0.86 * u_sk, 0.36 - 0.34 * u_sk])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.24), 1.75 - 0.86 * u_sk, 0.36 - 0.34 * u_sk])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.26), 1.55 - 0.56 * u_sk, 0.26 - 0.20 * u_sk])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.26), 1.55 - 0.56 * u_sk, 0.26 - 0.20 * u_sk])
        elif anim_id == "kettlebell_halo":
            stance_l[:] = True
            stance_r[:] = True
            ang_h = 2.0 * math.pi * t_out
            u_halo = 0.5 - 0.5 * np.cos(ang_h)
            T["ankle_l"][:] = np.tile([0.20, 0.075, 0.0], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.20, 0.075, 0.0], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.20, 0.49, 0.03], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.20, 0.49, 0.03], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.0, 0.90, 0.0], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, 1.35, 0.02], (n_eval, 1))
            T["head"][:] = np.column_stack([np.zeros(n_eval), 1.56 - 0.02 * u_halo, 0.02 + 0.04 * u_halo])
            # Wide radial halo orbit clearing head, thorax & forearms
            cx = 0.40 * np.sin(ang_h)
            cz = 0.04 + 0.36 * np.cos(ang_h)
            cy = 1.62 + 0.12 * u_halo
            T["wrist_l"][:] = np.column_stack([cx + 0.088, cy, cz])
            T["wrist_r"][:] = np.column_stack([cx - 0.088, cy, cz])
            el_y = 1.46 + 0.18 * u_halo
            el_z = 0.02 + 0.24 * np.cos(ang_h)
            T["elbow_l"][:] = np.column_stack([np.maximum(0.38, cx + 0.24), el_y, el_z])
            T["elbow_r"][:] = np.column_stack([np.minimum(-0.38, cx - 0.24), el_y, el_z])
        elif anim_id == "kettlebell_snatch":
            stance_l[:] = True
            stance_r[:] = True
            u_sn = _single_rep_wave(T["wrist_r"][:, 1], force_cos=True)
            T["ankle_l"][:] = np.tile([0.24, 0.075, 0.0], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.24, 0.075, 0.0], (n_eval, 1))
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.25), 0.49 - 0.04 * (1.0 - u_sn), np.full(n_eval, 0.04)])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.25), 0.49 - 0.04 * (1.0 - u_sn), np.full(n_eval, 0.04)])
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 0.78 + 0.12 * u_sn, -0.20 + 0.20 * u_sn])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), 1.08 + 0.27 * u_sn, 0.12 - 0.10 * u_sn])
            T["head"][:] = np.column_stack([np.zeros(n_eval), 1.24 + 0.42 * u_sn, 0.36 - 0.34 * u_sn])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.34), 0.96 + 0.10 * u_sn, np.full(n_eval, 0.04)])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.28), 1.18 + 0.10 * u_sn, np.full(n_eval, 0.02)])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.39), 0.62 + 1.22 * u_sn, 0.12 + 0.18 * u_sn])
            T["elbow_r"][:] = np.column_stack([-0.38 - 0.10 * np.sin(math.pi * u_sn), 0.56 + 1.00 * u_sn, 0.05 + 0.12 * u_sn])
        elif anim_id == "medicine_ball_slam":
            stance_l[:] = True
            stance_r[:] = True
            u_mb = _single_rep_wave(-T["wrist_l"][:, 1], force_cos=True)
            T["ankle_l"][:] = np.tile([0.22, 0.075, 0.0], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.22, 0.075, 0.0], (n_eval, 1))
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.22), 0.49 - 0.02 * u_mb, 0.02 + 0.12 * u_mb])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.22), 0.49 - 0.02 * u_mb, 0.02 + 0.12 * u_mb])
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 0.90 - 0.06 * u_mb, -0.02 - 0.03 * u_mb])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), 1.35 - 0.30 * u_mb, 0.00 + 0.12 * u_mb])
            T["head"][:] = np.column_stack([np.zeros(n_eval), 1.66 - 0.38 * u_mb, 0.02 + 0.20 * u_mb])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.15), 1.82 - 0.96 * u_mb, 0.32 + 0.10 * u_mb])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.15), 1.82 - 0.96 * u_mb, 0.32 + 0.10 * u_mb])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.20), 1.60 - 0.62 * u_mb, 0.20 + 0.12 * u_mb])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.20), 1.60 - 0.62 * u_mb, 0.20 + 0.12 * u_mb])
        elif anim_id == "sled_push":
            ang_sp = 2.0 * math.pi * t_out
            z_sl = 0.24 + 0.14 * np.sin(ang_sp)
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.26), np.full(n_eval, 1.00), z_sl])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.26), np.full(n_eval, 1.00), z_sl])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.24), np.full(n_eval, 1.04), z_sl - 0.26])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.24), np.full(n_eval, 1.04), z_sl - 0.26])
            T["head"][:] = np.column_stack([np.zeros(n_eval), np.full(n_eval, 1.24), z_sl - 0.36])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), np.full(n_eval, 1.04), z_sl - 0.56])
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), np.full(n_eval, 0.80), z_sl - 0.92])
            s_l = np.sin(ang_sp)
            s_r = np.sin(ang_sp + math.pi)
            T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.20), 0.055 + 0.08 * np.clip(s_l, 0.0, 1.0), z_sl - 1.12 + 0.18 * np.cos(ang_sp)])
            T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.20), 0.055 + 0.08 * np.clip(s_r, 0.0, 1.0), z_sl - 1.12 + 0.18 * np.cos(ang_sp + math.pi)])
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.20), 0.44 + 0.06 * np.clip(s_l, 0.0, 1.0), z_sl - 0.96 + 0.12 * np.cos(ang_sp)])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.20), 0.44 + 0.06 * np.clip(s_r, 0.0, 1.0), z_sl - 0.96 + 0.12 * np.cos(ang_sp + math.pi)])
        elif anim_id == "box_jump":
            kf_t = np.array([0.00, 0.18, 0.34, 0.50, 0.66, 0.82, 1.00])
            def _ibj(pts: list[list[float]]) -> np.ndarray:
                arr = np.array(pts, dtype=np.float64)
                return np.column_stack([np.interp(t_out, kf_t, arr[:, c]) for c in range(3)])
            T["ankle_l"][:] = _ibj([[0.15, 0.048, -0.10], [0.15, 0.048, -0.10], [0.15, 0.78, 0.02], [0.15, 0.575, 0.44], [0.15, 0.78, 0.02], [0.15, 0.048, -0.10], [0.15, 0.048, -0.10]])
            T["ankle_r"][:] = _ibj([[-0.15, 0.048, -0.10], [-0.15, 0.048, -0.10], [-0.15, 0.78, 0.02], [-0.15, 0.575, 0.44], [-0.15, 0.78, 0.02], [-0.15, 0.048, -0.10], [-0.15, 0.048, -0.10]])
            T["knee_l"][:] = _ibj([[0.16, 0.49, -0.06], [0.17, 0.46, 0.04], [0.16, 1.12, 0.12], [0.16, 0.98, 0.46], [0.16, 1.12, 0.12], [0.17, 0.46, 0.04], [0.16, 0.49, -0.06]])
            T["knee_r"][:] = _ibj([[-0.16, 0.49, -0.06], [-0.17, 0.46, 0.04], [-0.16, 1.12, 0.12], [-0.16, 0.98, 0.46], [-0.16, 1.12, 0.12], [-0.17, 0.46, 0.04], [-0.16, 0.49, -0.06]])
            T["pelvis"][:] = _ibj([[0.0, 0.90, -0.12], [0.0, 0.72, -0.18], [0.0, 1.40, 0.08], [0.0, 1.40, 0.42], [0.0, 1.40, 0.08], [0.0, 0.72, -0.18], [0.0, 0.90, -0.12]])
            T["thorax"][:] = _ibj([[0.0, 1.35, -0.10], [0.0, 1.12, -0.02], [0.0, 1.80, 0.16], [0.0, 1.84, 0.44], [0.0, 1.80, 0.16], [0.0, 1.12, -0.02], [0.0, 1.35, -0.10]])
            T["head"][:] = _ibj([[0.0, 1.66, -0.08], [0.0, 1.40, 0.04], [0.0, 2.10, 0.20], [0.0, 2.15, 0.45], [0.0, 2.10, 0.20], [0.0, 1.40, 0.04], [0.0, 1.66, -0.08]])
            T["wrist_l"][:] = T["thorax"] + np.array([0.24, -0.10, 0.24])[None, :]
            T["wrist_r"][:] = T["thorax"] + np.array([-0.24, -0.10, 0.24])[None, :]
            T["elbow_l"][:] = T["thorax"] + np.array([0.26, -0.18, 0.04])[None, :]
            T["elbow_r"][:] = T["thorax"] + np.array([-0.26, -0.18, 0.04])[None, :]
        elif anim_id == "jumping_jack":
            u_jj = _single_rep_wave(0.5 * (T["wrist_l"][:, 1] + T["wrist_r"][:, 1]), force_cos=True)
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 0.90 + 0.09 * np.sin(math.pi * u_jj), np.zeros(n_eval)])
            T["thorax"][:] = T["pelvis"] + np.array([0.0, 0.45, 0.02])[None, :]
            T["head"][:] = T["pelvis"] + np.array([0.0, 0.76, 0.03])[None, :]
            T["ankle_l"][:] = np.column_stack([0.13 + 0.19 * u_jj, 0.062 + 0.09 * np.sin(math.pi * u_jj), np.zeros(n_eval)])
            T["ankle_r"][:] = np.column_stack([-(0.13 + 0.19 * u_jj), 0.062 + 0.09 * np.sin(math.pi * u_jj), np.zeros(n_eval)])
            T["knee_l"][:] = np.column_stack([0.13 + 0.14 * u_jj, T["pelvis"][:, 1] - 0.41, np.full(n_eval, 0.03)])
            T["knee_r"][:] = np.column_stack([-(0.13 + 0.14 * u_jj), T["pelvis"][:, 1] - 0.41, np.full(n_eval, 0.03)])
            ang_a = -0.45 * math.pi * (1.0 - u_jj) + 0.36 * math.pi * u_jj
            T["wrist_l"][:] = np.column_stack([0.24 + 0.54 * np.cos(ang_a), T["thorax"][:, 1] + 0.12 + 0.54 * np.sin(ang_a), np.full(n_eval, 0.04)])
            T["wrist_r"][:] = np.column_stack([-(0.24 + 0.54 * np.cos(ang_a)), T["thorax"][:, 1] + 0.12 + 0.54 * np.sin(ang_a), np.full(n_eval, 0.04)])
            T["elbow_l"][:] = np.column_stack([0.24 + 0.28 * np.cos(ang_a), T["thorax"][:, 1] + 0.12 + 0.28 * np.sin(ang_a), np.full(n_eval, 0.02)])
            T["elbow_r"][:] = np.column_stack([-(0.24 + 0.28 * np.cos(ang_a)), T["thorax"][:, 1] + 0.12 + 0.28 * np.sin(ang_a), np.full(n_eval, 0.02)])
        elif anim_id in ("broad_jump", "jump_squat"):
            by = surf_y
            u_jm = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
            h_arc = np.clip(np.sin(2.0 * math.pi * t_out), 0.0, 1.0)
            z_adv = (0.34 * u_jm) if anim_id == "broad_jump" else np.zeros(n_eval)
            T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.15), by + 0.054 + 0.24 * h_arc, z_adv])
            T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.15), by + 0.054 + 0.24 * h_arc, z_adv])
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.18), by + 0.48 - 0.04 * u_jm + 0.28 * h_arc, z_adv + 0.06 + 0.18 * (1.0 - h_arc)])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.18), by + 0.48 - 0.04 * u_jm + 0.28 * h_arc, z_adv + 0.06 + 0.18 * (1.0 - h_arc)])
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), by + 0.88 - 0.34 * u_jm + 0.42 * h_arc, z_adv - 0.10])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), by + 1.32 - 0.36 * u_jm + 0.42 * h_arc, z_adv + 0.04])
            T["head"][:] = np.column_stack([np.zeros(n_eval), by + 1.63 - 0.38 * u_jm + 0.42 * h_arc, z_adv + 0.08])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.26), T["thorax"][:, 1] - 0.14, z_adv + 0.14])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.26), T["thorax"][:, 1] - 0.14, z_adv + 0.14])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.24), T["thorax"][:, 1] - 0.04 + 0.14 * h_arc, z_adv + 0.34])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.24), T["thorax"][:, 1] - 0.04 + 0.14 * h_arc, z_adv + 0.34])
        elif anim_id == "skater_hop":
            sw_sk = np.cos(2.0 * math.pi * t_out)
            hop_arc = np.sin(2.0 * math.pi * t_out) ** 2
            l_plant = np.clip(sw_sk, 0.0, 1.0)
            r_plant = np.clip(-sw_sk, 0.0, 1.0)
            px = 0.46 * sw_sk
            T["pelvis"][:] = np.column_stack([px, 0.68 + 0.20 * hop_arc, np.full(n_eval, -0.10)])
            T["thorax"][:] = np.column_stack([px, 1.08 + 0.20 * hop_arc, np.full(n_eval, 0.10)])
            T["head"][:] = np.column_stack([px, 1.36 + 0.20 * hop_arc, np.full(n_eval, 0.20)])
            T["ankle_l"][:] = np.column_stack([px + 0.14 - 0.02 * l_plant, 0.058 + 0.18 * hop_arc + 0.20 * r_plant, -0.32 * r_plant])
            T["ankle_r"][:] = np.column_stack([px - 0.14 + 0.02 * r_plant, 0.058 + 0.18 * hop_arc + 0.20 * l_plant, -0.32 * l_plant])
            T["knee_l"][:] = np.column_stack([px + 0.14 - 0.02 * l_plant, 0.42 + 0.18 * hop_arc + 0.08 * r_plant, 0.08 - 0.18 * r_plant])
            T["knee_r"][:] = np.column_stack([px - 0.14 + 0.02 * r_plant, 0.42 + 0.18 * hop_arc + 0.08 * l_plant, 0.08 - 0.18 * l_plant])
            T["wrist_l"][:] = np.column_stack([px + 0.24 - 0.24 * sw_sk, 0.94 + 0.18 * hop_arc, 0.28 + 0.10 * r_plant])
            T["wrist_r"][:] = np.column_stack([px - 0.24 - 0.24 * sw_sk, 0.94 + 0.18 * hop_arc, 0.28 + 0.10 * l_plant])
            T["elbow_l"][:] = np.column_stack([px + 0.28 - 0.10 * sw_sk, 0.90 + 0.18 * hop_arc, 0.04 - 0.10 * l_plant])
            T["elbow_r"][:] = np.column_stack([px - 0.28 - 0.10 * sw_sk, 0.90 + 0.18 * hop_arc, 0.04 - 0.10 * r_plant])
        else:
            # split_jump_lunge
            u_sj = _single_rep_wave(T["pelvis"][:, 1], force_cos=True)
            h_arc = np.clip(np.sin(2.0 * math.pi * t_out), 0.0, 1.0)
            T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.16), 0.056 + 0.14 * h_arc, np.full(n_eval, 0.34)])
            T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.16), 0.056 + 0.14 * h_arc, np.full(n_eval, -0.34)])
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.16), 0.48 - 0.02 * (1.0 - u_sj) + 0.16 * h_arc, np.full(n_eval, 0.38)])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.16), 0.20 + 0.24 * u_sj + 0.16 * h_arc, np.full(n_eval, -0.16)])
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 0.58 + 0.32 * u_sj + 0.18 * h_arc, np.full(n_eval, 0.02)])
            T["thorax"][:] = T["pelvis"] + np.array([0.0, 0.44, 0.04])[None, :]
            T["head"][:] = T["pelvis"] + np.array([0.0, 0.74, 0.06])[None, :]
            T["elbow_l"][:] = T["thorax"] + np.array([0.26, -0.16, 0.04])[None, :]
            T["elbow_r"][:] = T["thorax"] + np.array([-0.26, -0.16, 0.04])[None, :]
            T["wrist_l"][:] = T["thorax"] + np.array([0.24, -0.06, 0.28])[None, :]
            T["wrist_r"][:] = T["thorax"] + np.array([-0.24, -0.06, 0.28])[None, :]
    elif anim_id in (
        "ab_wheel_rollout", "bird_dog", "cable_kneeling_crunch", "captains_chair_leg_raise",
        "cable_woodchopper_high_low", "copenhagen_plank", "dead_bug", "dragon_flag", "farmer_carry",
        "suitcase_carry", "flutter_kicks", "landmine_rotation", "pallof_press",
        "russian_twist", "stir_the_pot", "swiss_ball_pike", "trx_body_saw",
    ):
        by = surf_y
        u_cr = _single_rep_wave(0.5 * (T["wrist_l"][:, 1] + T["wrist_r"][:, 1]), force_cos=True)
        if anim_id == "ab_wheel_rollout":
            T["ankle_l"][:] = np.tile([0.16, by + 0.235, -0.70], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.16, by + 0.235, -0.70], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.16, by + 0.165, -0.34], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.16, by + 0.165, -0.34], (n_eval, 1))
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), by + 0.54 - 0.12 * u_cr, -0.34 + 0.22 * u_cr])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), by + 0.72 - 0.22 * u_cr, 0.02 + 0.30 * u_cr])
            T["head"][:] = np.column_stack([np.zeros(n_eval), by + 0.86 - 0.26 * u_cr, 0.22 + 0.36 * u_cr])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.12), np.full(n_eval, 0.120), 0.34 + 0.34 * u_cr])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.12), np.full(n_eval, 0.120), 0.34 + 0.34 * u_cr])
            T["elbow_l"][:] = 0.5 * (T["thorax"] + T["wrist_l"]) + np.array([0.08, 0.06, 0.0])[None, :]
            T["elbow_r"][:] = 0.5 * (T["thorax"] + T["wrist_r"]) + np.array([-0.08, 0.06, 0.0])[None, :]
        elif anim_id == "bird_dog":
            hand_plant_l[:] = True
            hand_plant_r[:] = True
            T["pelvis"][:] = np.tile([0.0, by + 0.50, -0.22], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, by + 0.54, 0.22], (n_eval, 1))
            T["head"][:] = np.tile([0.0, by + 0.62, 0.46], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.15, by + 0.085, -0.22], (n_eval, 1))
            T["ankle_l"][:] = np.tile([0.15, by + 0.105, -0.58], (n_eval, 1))
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.15), by + 0.095 + 0.38 * u_cr, -0.22 - 0.36 * u_cr])
            T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.15), by + 0.115 + 0.42 * u_cr, -0.58 - 0.38 * u_cr])
            T["wrist_r"][:] = np.tile([-0.18, by + 0.104, 0.24], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.20, by + 0.34, 0.24], (n_eval, 1))
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.18), by + 0.34 + 0.22 * u_cr, 0.24 + 0.24 * u_cr])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.18), by + 0.104 + 0.50 * u_cr, 0.24 + 0.48 * u_cr])
        elif anim_id == "cable_kneeling_crunch":
            T["ankle_l"][:] = np.tile([0.18, by + 0.095, -0.64], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.18, by + 0.095, -0.64], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.18, by + 0.085, -0.32], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.18, by + 0.085, -0.32], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.0, by + 0.52, -0.36], (n_eval, 1))
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), by + 0.94 - 0.26 * u_cr, -0.30 + 0.18 * u_cr])
            T["head"][:] = np.column_stack([np.zeros(n_eval), by + 1.22 - 0.34 * u_cr, -0.26 + 0.18 * u_cr])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.12), by + 1.12 - 0.42 * u_cr, 0.14 + 0.16 * u_cr])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.12), by + 1.12 - 0.42 * u_cr, 0.14 + 0.16 * u_cr])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.20), by + 0.98 - 0.36 * u_cr, 0.00 + 0.14 * u_cr])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.20), by + 0.98 - 0.36 * u_cr, 0.00 + 0.14 * u_cr])
        elif anim_id == "captains_chair_leg_raise":
            T["pelvis"][:] = np.tile([0.0, 1.06, 0.14], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, 1.50, 0.14], (n_eval, 1))
            T["head"][:] = np.tile([0.0, 1.81, 0.16], (n_eval, 1))
            T["elbow_l"][:] = np.tile([0.31, 1.50, 0.14], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.31, 1.50, 0.14], (n_eval, 1))
            T["wrist_l"][:] = np.tile([0.31, 1.50, 0.36], (n_eval, 1))
            T["wrist_r"][:] = np.tile([-0.31, 1.50, 0.36], (n_eval, 1))
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.14), 0.64 + 0.52 * u_cr, 0.16 + 0.36 * u_cr])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.14), 0.64 + 0.52 * u_cr, 0.16 + 0.36 * u_cr])
            T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.14), 0.26 + 0.80 * u_cr, 0.14 + 0.64 * u_cr])
            T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.14), 0.26 + 0.80 * u_cr, 0.14 + 0.64 * u_cr])
        elif anim_id == "cable_woodchopper_high_low":
            stance_l[:] = True
            stance_r[:] = True
            T["ankle_l"][:] = np.tile([0.88, 0.075, 0.22], (n_eval, 1))
            T["ankle_r"][:] = np.tile([0.56, 0.075, 0.22], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.88, 0.49, 0.25], (n_eval, 1))
            T["knee_r"][:] = np.tile([0.56, 0.49, 0.25], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.72, 0.90, 0.22], (n_eval, 1))
            T["thorax"][:] = np.tile([0.72, 1.35, 0.22], (n_eval, 1))
            T["head"][:] = np.tile([0.72, 1.66, 0.16], (n_eval, 1))
            T["wrist_l"][:] = np.column_stack([0.24 + 0.68 * u_cr, 1.54 - 0.72 * u_cr, np.full(n_eval, 0.70)])
            T["wrist_r"][:] = np.column_stack([0.16 + 0.68 * u_cr, 1.54 - 0.72 * u_cr, np.full(n_eval, 0.70)])
            T["elbow_l"][:] = np.column_stack([0.46 + 0.42 * u_cr, 1.42 - 0.36 * u_cr, np.full(n_eval, 0.52)])
            T["elbow_r"][:] = np.column_stack([0.30 + 0.42 * u_cr, 1.38 - 0.36 * u_cr, np.full(n_eval, 0.52)])
        elif anim_id == "pallof_press":
            stance_l[:] = True
            stance_r[:] = True
            T["ankle_l"][:] = np.tile([0.48, 0.075, 0.0], (n_eval, 1))
            T["ankle_r"][:] = np.tile([0.16, 0.075, 0.0], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.48, 0.49, 0.03], (n_eval, 1))
            T["knee_r"][:] = np.tile([0.16, 0.49, 0.03], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.32, 0.90, 0.0], (n_eval, 1))
            T["thorax"][:] = np.tile([0.32, 1.35, 0.02], (n_eval, 1))
            T["head"][:] = np.tile([0.32, 1.66, 0.04], (n_eval, 1))
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.36), np.full(n_eval, 1.24), 0.42 + 0.24 * u_cr])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, 0.28), np.full(n_eval, 1.24), 0.42 + 0.24 * u_cr])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.56), np.full(n_eval, 1.20), 0.22 + 0.20 * u_cr])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, 0.08), np.full(n_eval, 1.20), 0.22 + 0.20 * u_cr])
        elif anim_id == "copenhagen_plank":
            T["elbow_r"][:] = np.tile([0.0, by + 0.095, 0.36], (n_eval, 1))
            T["wrist_r"][:] = np.tile([0.24, by + 0.095, 0.36], (n_eval, 1))
            T["head"][:] = np.tile([0.0, by + 0.44, 0.46], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, by + 0.42, 0.22], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.0, by + 0.44, -0.16], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.0, by + 0.46, -0.46], (n_eval, 1))
            T["ankle_l"][:] = np.tile([0.0, 0.505, -0.74], (n_eval, 1))
            T["knee_r"][:] = np.tile([0.0, by + 0.20, -0.34], (n_eval, 1))
            T["ankle_r"][:] = np.tile([0.0, by + 0.14, -0.46], (n_eval, 1))
            T["elbow_l"][:] = np.tile([0.0, by + 0.62, 0.22], (n_eval, 1))
            T["wrist_l"][:] = np.tile([0.0, by + 0.86, 0.22], (n_eval, 1))
        elif anim_id == "dragon_flag":
            th_df = 0.24 + 0.78 * u_cr
            leg_a = th_df + 1.15 * (1.0 - u_cr)
            T["head"][:] = np.tile([0.0, 0.655, -0.34], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, 0.635, -0.10], (n_eval, 1))
            T["elbow_l"][:] = np.tile([0.29, 0.65, -0.34], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.29, 0.65, -0.34], (n_eval, 1))
            T["wrist_l"][:] = np.tile([0.255, 0.50, -0.52], (n_eval, 1))
            T["wrist_r"][:] = np.tile([-0.255, 0.50, -0.52], (n_eval, 1))
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 0.625 + 0.32 * np.sin(th_df), -0.10 + 0.32 * np.cos(th_df)])
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.14), T["pelvis"][:, 1] + 0.40 * np.sin(leg_a), T["pelvis"][:, 2] + 0.40 * np.cos(leg_a)])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.14), T["pelvis"][:, 1] + 0.40 * np.sin(leg_a), T["pelvis"][:, 2] + 0.40 * np.cos(leg_a)])
            T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.14), T["knee_l"][:, 1] + 0.40 * np.sin(th_df), T["knee_l"][:, 2] + 0.40 * np.cos(th_df)])
            T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.14), T["knee_r"][:, 1] + 0.40 * np.sin(th_df), T["knee_r"][:, 2] + 0.40 * np.cos(th_df)])
        elif anim_id in ("farmer_carry", "suitcase_carry"):
            ang_w = 2.0 * math.pi * t_out
            sw_l = np.clip((np.sin(ang_w) - 0.25) / 0.75, 0.0, 1.0)
            sw_r = np.clip((-np.sin(ang_w) - 0.25) / 0.75, 0.0, 1.0)
            z_sw_l = np.clip((sw_l - 0.22) / 0.78, 0.0, 1.0)
            z_sw_r = np.clip((sw_r - 0.22) / 0.78, 0.0, 1.0)
            stance_l = sw_l < 0.01
            stance_r = sw_r < 0.01
            T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.17), 0.075 + 0.24 * sw_l, 0.12 * z_sw_l])
            T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.17), 0.075 + 0.24 * sw_r, 0.12 * z_sw_r])
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.17), 0.49 + 0.14 * sw_l, 0.04 + 0.14 * z_sw_l])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.17), 0.49 + 0.14 * sw_r, 0.04 + 0.14 * z_sw_r])
            T["pelvis"][:] = np.tile([0.0, 0.90, 0.0], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, 1.35, 0.02], (n_eval, 1))
            T["head"][:] = np.tile([0.0, 1.66, 0.04], (n_eval, 1))
            T["elbow_l"][:] = np.tile([0.33, 1.08, 0.02], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.33, 1.08, 0.02], (n_eval, 1))
            T["wrist_l"][:] = np.tile([0.35, 0.80, 0.02], (n_eval, 1))
            T["wrist_r"][:] = np.tile([-0.35, 0.80, 0.02], (n_eval, 1))
        elif anim_id == "dead_bug":
            sw_db = np.sin(2.0 * math.pi * t_out)
            ext_l = np.clip(sw_db, 0.0, 1.0)
            ext_r = np.clip(-sw_db, 0.0, 1.0)
            T["head"][:] = np.tile([0.0, by + 0.14, -0.44], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, by + 0.135, -0.18], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.0, by + 0.14, 0.12], (n_eval, 1))
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.16), by + 0.44 - 0.24 * ext_l, 0.16 + 0.36 * ext_l])
            T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.16), by + 0.48 - 0.26 * ext_l, 0.48 + 0.38 * ext_l])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.16), by + 0.44 - 0.24 * ext_r, 0.16 + 0.36 * ext_r])
            T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.16), by + 0.48 - 0.26 * ext_r, 0.48 + 0.38 * ext_r])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.24), by + 0.36 - 0.20 * ext_r, -0.16 - 0.22 * ext_r])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.24), by + 0.58 - 0.40 * ext_r, -0.16 - 0.46 * ext_r])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.24), by + 0.36 - 0.20 * ext_l, -0.16 - 0.22 * ext_l])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.24), by + 0.58 - 0.40 * ext_l, -0.16 - 0.46 * ext_l])
        elif anim_id == "flutter_kicks":
            sw_f = np.sin(2.0 * math.pi * t_out)
            T["head"][:] = np.tile([0.0, by + 0.18, -0.44], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, by + 0.14, -0.18], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.0, by + 0.135, 0.12], (n_eval, 1))
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.14), by + 0.24 + 0.16 * sw_f, np.full(n_eval, 0.48)])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.14), by + 0.24 - 0.16 * sw_f, np.full(n_eval, 0.48)])
            T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.14), by + 0.34 + 0.28 * sw_f, np.full(n_eval, 0.82)])
            T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.14), by + 0.34 - 0.28 * sw_f, np.full(n_eval, 0.82)])
            T["elbow_l"][:] = np.tile([0.24, by + 0.10, -0.14], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.24, by + 0.10, -0.14], (n_eval, 1))
            T["wrist_l"][:] = np.tile([0.26, by + 0.078, 0.08], (n_eval, 1))
            T["wrist_r"][:] = np.tile([-0.26, by + 0.078, 0.08], (n_eval, 1))
        elif anim_id == "landmine_rotation":
            stance_l[:] = True
            stance_r[:] = True
            sw_r = np.sin(2.0 * math.pi * t_out)
            T["ankle_l"][:] = np.tile([0.24, 0.075, -0.26], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.24, 0.075, -0.26], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.24, 0.49, -0.24], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.24, 0.49, -0.24], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.0, 0.90, -0.28], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, 1.35, -0.24], (n_eval, 1))
            T["head"][:] = np.tile([0.0, 1.66, -0.20], (n_eval, 1))
            T["wrist_l"][:] = np.column_stack([0.065 + 0.24 * sw_r, 1.18 - 0.04 * (sw_r ** 2), 0.16 - 0.04 * (sw_r ** 2)])
            T["wrist_r"][:] = np.column_stack([-0.065 + 0.24 * sw_r, 1.18 - 0.04 * (sw_r ** 2), 0.16 - 0.04 * (sw_r ** 2)])
            T["elbow_l"][:] = np.column_stack([0.26 + 0.16 * sw_r, 1.14 - 0.04 * (sw_r ** 2), np.full(n_eval, -0.02)])
            T["elbow_r"][:] = np.column_stack([-0.26 + 0.16 * sw_r, 1.14 - 0.04 * (sw_r ** 2), np.full(n_eval, -0.02)])
        elif anim_id == "russian_twist":
            sw_rt = np.sin(2.0 * math.pi * t_out)
            T["pelvis"][:] = np.tile([0.0, by + 0.14, 0.0], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, by + 0.46, -0.24], (n_eval, 1))
            T["head"][:] = np.tile([0.0, by + 0.72, -0.34], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.16, by + 0.36, 0.34], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.16, by + 0.36, 0.34], (n_eval, 1))
            T["ankle_l"][:] = np.tile([0.14, by + 0.24, 0.64], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.14, by + 0.24, 0.64], (n_eval, 1))
            T["wrist_l"][:] = np.column_stack([0.06 + 0.34 * sw_rt, np.full(n_eval, by + 0.56), 0.14 - 0.10 * np.abs(sw_rt)])
            T["wrist_r"][:] = np.column_stack([-0.06 + 0.34 * sw_rt, np.full(n_eval, by + 0.56), 0.14 - 0.10 * np.abs(sw_rt)])
            T["elbow_l"][:] = np.column_stack([0.22 + 0.20 * sw_rt, np.full(n_eval, by + 0.50), 0.02 - 0.08 * np.abs(sw_rt)])
            T["elbow_r"][:] = np.column_stack([-0.22 + 0.20 * sw_rt, np.full(n_eval, by + 0.50), 0.02 - 0.08 * np.abs(sw_rt)])
        elif anim_id == "stir_the_pot":
            ang_st = 2.0 * math.pi * t_out
            T["ankle_l"][:] = np.tile([0.15, by + 0.075, -0.96], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.15, by + 0.075, -0.96], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.15, by + 0.28, -0.60], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.15, by + 0.28, -0.60], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.0, by + 0.50, -0.26], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, by + 0.72, 0.14], (n_eval, 1))
            T["head"][:] = np.tile([0.0, by + 0.94, 0.34], (n_eval, 1))
            dx_s, dz_s = 0.075 * np.sin(ang_st), 0.075 * np.cos(ang_st)
            T["elbow_l"][:] = np.column_stack([0.16 + dx_s, np.full(n_eval, 0.71), 0.86 + dz_s])
            T["elbow_r"][:] = np.column_stack([-0.16 - dx_s, np.full(n_eval, 0.71), 0.86 + dz_s])
            T["wrist_l"][:] = np.column_stack([0.12 + dx_s, np.full(n_eval, 0.75), 1.02 + dz_s])
            T["wrist_r"][:] = np.column_stack([-0.12 - dx_s, np.full(n_eval, 0.75), 1.02 + dz_s])
        elif anim_id == "swiss_ball_pike":
            hand_plant_l[:] = True
            hand_plant_r[:] = True
            T["wrist_l"][:] = np.tile([0.20, by + 0.104, -0.56], (n_eval, 1))
            T["wrist_r"][:] = np.tile([-0.20, by + 0.104, -0.56], (n_eval, 1))
            T["elbow_l"][:] = np.tile([0.20, by + 0.36, -0.56], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.20, by + 0.36, -0.56], (n_eval, 1))
            T["head"][:] = np.tile([0.0, by + 0.66, -0.62], (n_eval, 1))
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), by + 0.60 + 0.04 * u_cr, -0.44 - 0.08 * u_cr])
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), by + 0.56 + 0.38 * u_cr, -0.06 - 0.18 * u_cr])
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.14), by + 0.62 + 0.16 * u_cr, 0.28 - 0.24 * u_cr])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.14), by + 0.62 + 0.16 * u_cr, 0.28 - 0.24 * u_cr])
            T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.14), np.full(n_eval, 0.68), 0.58 - 0.34 * u_cr])
            T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.14), np.full(n_eval, 0.68), 0.58 - 0.34 * u_cr])
        elif anim_id == "trx_body_saw":
            hand_plant_l[:] = True
            hand_plant_r[:] = True
            T["ankle_l"][:] = np.tile([0.16, 0.42, -0.84], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.16, 0.42, -0.84], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.16, 0.42, -0.50], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.16, 0.42, -0.50], (n_eval, 1))
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), np.full(n_eval, 0.42), -0.16 - 0.18 * u_cr])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), np.full(n_eval, 0.42), 0.24 - 0.18 * u_cr])
            T["head"][:] = np.column_stack([np.zeros(n_eval), np.full(n_eval, 0.46), 0.48 - 0.18 * u_cr])
            T["elbow_l"][:] = np.tile([0.20, by + 0.085, 0.26], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.20, by + 0.085, 0.26], (n_eval, 1))
            T["wrist_l"][:] = np.tile([0.18, by + 0.095, 0.48], (n_eval, 1))
            T["wrist_r"][:] = np.tile([-0.18, by + 0.095, 0.48], (n_eval, 1))
    elif family in ("mobility_floor", "mobility_standing") and anim_id in (
        "childs_pose_lat_stretch", "cobra_stretch", "deep_squat_pry", "figure_four_glute_stretch",
        "half_kneeling_hip_flexor", "jefferson_curl", "knee_to_wall_ankle", "ninety_ninety_hip_switch",
        "open_book_rotation", "prone_ytwl_raises", "scorpion_twist", "thoracic_foam_roll",
        "wall_angels", "wrist_mobility_rock",
    ):
        by = surf_y
        u_m = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        if anim_id == "jefferson_curl":
            stance_l[:] = True
            stance_r[:] = True
            T["ankle_l"][:] = np.tile([0.14, 0.575, 0.00], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.14, 0.575, 0.00], (n_eval, 1))
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.14), 0.96 - 0.01 * u_m, 0.03 + 0.02 * u_m])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.14), 0.96 - 0.01 * u_m, 0.03 + 0.02 * u_m])
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 1.35 - 0.06 * u_m, -0.02 - 0.03 * u_m])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), 1.69 - 0.34 * u_m, 0.00 + 0.22 * u_m])
            T["head"][:] = np.column_stack([np.zeros(n_eval), 1.97 - 0.46 * u_m, 0.02 + 0.34 * u_m])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.05), 1.24 - 0.46 * u_m, 0.33 + 0.08 * u_m])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.05), 1.24 - 0.46 * u_m, 0.27 + 0.08 * u_m])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.22), 1.50 - 0.40 * u_m, 0.14 + 0.10 * u_m])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.22), 1.50 - 0.40 * u_m, 0.14 + 0.10 * u_m])
        elif anim_id == "wall_angels":
            stance_l[:] = True
            stance_r[:] = True
            T["ankle_l"][:] = np.tile([0.16, 0.075, -0.02], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.16, 0.075, -0.02], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.16, 0.48, -0.04], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.16, 0.48, -0.04], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.0, 0.88, -0.06], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, 1.33, -0.06], (n_eval, 1))
            T["head"][:] = np.tile([0.0, 1.64, -0.06], (n_eval, 1))
            T["elbow_l"][:] = np.column_stack([0.36 - 0.06 * u_m, 1.24 + 0.28 * u_m, np.full(n_eval, -0.04)])
            T["elbow_r"][:] = np.column_stack([-(0.36 - 0.06 * u_m), 1.24 + 0.28 * u_m, np.full(n_eval, -0.04)])
            T["wrist_l"][:] = np.column_stack([0.40 - 0.14 * u_m, 1.46 + 0.36 * u_m, np.full(n_eval, -0.04)])
            T["wrist_r"][:] = np.column_stack([-(0.40 - 0.14 * u_m), 1.46 + 0.36 * u_m, np.full(n_eval, -0.04)])
        elif anim_id == "knee_to_wall_ankle":
            stance_l[:] = True
            T["ankle_l"][:] = np.tile([0.14, by + 0.075, 0.04], (n_eval, 1))
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.14), np.full(n_eval, by + 0.44), 0.08 - 0.30 * u_m])
            T["knee_r"][:] = np.tile([-0.16, by + 0.085, 0.32], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.16, by + 0.105, 0.64], (n_eval, 1))
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), np.full(n_eval, by + 0.50), 0.30 - 0.20 * u_m])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), np.full(n_eval, by + 0.90), 0.26 - 0.20 * u_m])
            T["head"][:] = np.column_stack([np.zeros(n_eval), np.full(n_eval, by + 1.20), 0.24 - 0.20 * u_m])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.44), np.full(n_eval, by + 0.96), 0.08 - 0.08 * u_m])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.44), np.full(n_eval, by + 0.96), 0.08 - 0.08 * u_m])
            T["wrist_l"][:] = np.tile([0.24, by + 0.98, -0.09], (n_eval, 1))
            T["wrist_r"][:] = np.tile([-0.24, by + 0.98, -0.09], (n_eval, 1))
        elif anim_id == "half_kneeling_hip_flexor":
            stance_l[:] = True
            T["ankle_l"][:] = np.tile([0.18, by + 0.048, 0.38], (n_eval, 1))
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.18), np.full(n_eval, by + 0.46), 0.32 + 0.16 * u_m])
            T["knee_r"][:] = np.tile([-0.18, by + 0.085, -0.26], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.18, by + 0.105, -0.60], (n_eval, 1))
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), by + 0.56 - 0.05 * u_m, -0.04 + 0.20 * u_m])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), by + 0.98 - 0.05 * u_m, -0.06 + 0.18 * u_m])
            T["head"][:] = np.column_stack([np.zeros(n_eval), by + 1.28 - 0.05 * u_m, -0.04 + 0.18 * u_m])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.34), by + 0.78 - 0.05 * u_m, 0.00 + 0.18 * u_m])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.34), by + 0.78 - 0.05 * u_m, 0.00 + 0.18 * u_m])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.24), by + 0.58 - 0.05 * u_m, 0.12 + 0.18 * u_m])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.24), by + 0.58 - 0.05 * u_m, 0.12 + 0.18 * u_m])
        elif anim_id == "thoracic_foam_roll":
            T["ankle_l"][:] = np.tile([0.16, by + 0.068, -0.68], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.16, by + 0.068, -0.68], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.16, by + 0.42, -0.50], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.16, by + 0.42, -0.50], (n_eval, 1))
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), by + 0.24 + 0.08 * u_m, -0.34 + 0.14 * u_m])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), by + 0.26 + 0.12 * u_m, -0.04 + 0.20 * u_m])
            T["head"][:] = np.column_stack([np.zeros(n_eval), by + 0.34 + 0.14 * u_m, 0.20 + 0.20 * u_m])
            T["elbow_l"][:] = T["head"] + np.array([0.28, 0.08, 0.04])[None, :]
            T["elbow_r"][:] = T["head"] + np.array([-0.28, 0.08, 0.04])[None, :]
            T["wrist_l"][:] = T["head"] + np.array([0.16, 0.12, 0.10])[None, :]
            T["wrist_r"][:] = T["head"] + np.array([-0.16, 0.12, 0.10])[None, :]
        elif anim_id in ("cobra_stretch", "childs_pose_lat_stretch", "wrist_mobility_rock"):
            hand_plant_l[:] = True
            hand_plant_r[:] = True
            if anim_id == "cobra_stretch":
                T["ankle_l"][:] = np.tile([0.14, by + 0.09, -0.78], (n_eval, 1))
                T["ankle_r"][:] = np.tile([-0.14, by + 0.09, -0.78], (n_eval, 1))
                T["knee_l"][:] = np.tile([0.14, by + 0.10, -0.46], (n_eval, 1))
                T["knee_r"][:] = np.tile([-0.14, by + 0.10, -0.46], (n_eval, 1))
                T["pelvis"][:] = np.column_stack([np.zeros(n_eval), by + 0.14 + 0.135 * u_m, -0.14 - 0.04 * u_m])
                T["thorax"][:] = np.column_stack([np.zeros(n_eval), by + 0.18 + 0.58 * u_m, 0.22 - 0.14 * u_m])
                T["head"][:] = np.column_stack([np.zeros(n_eval), by + 0.24 + 0.84 * u_m, 0.44 - 0.24 * u_m])
                T["wrist_l"][:] = np.tile([0.22, by + 0.104, 0.24], (n_eval, 1))
                T["wrist_r"][:] = np.tile([-0.22, by + 0.104, 0.24], (n_eval, 1))
                T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.26), by + 0.20 + 0.28 * u_m, np.full(n_eval, 0.20)])
                T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.26), by + 0.20 + 0.28 * u_m, np.full(n_eval, 0.20)])
            elif anim_id == "childs_pose_lat_stretch":
                T["ankle_l"][:] = np.tile([0.14, by + 0.095, -0.54], (n_eval, 1))
                T["ankle_r"][:] = np.tile([-0.14, by + 0.095, -0.54], (n_eval, 1))
                T["knee_l"][:] = np.tile([0.22, by + 0.085, -0.22], (n_eval, 1))
                T["knee_r"][:] = np.tile([-0.22, by + 0.085, -0.22], (n_eval, 1))
                T["pelvis"][:] = np.column_stack([np.zeros(n_eval), by + 0.44 - 0.22 * u_m, -0.24 - 0.18 * u_m])
                T["thorax"][:] = np.column_stack([np.zeros(n_eval), by + 0.52 - 0.28 * u_m, 0.16 - 0.12 * u_m])
                T["head"][:] = np.column_stack([np.zeros(n_eval), by + 0.58 - 0.34 * u_m, 0.40 - 0.10 * u_m])
                T["wrist_l"][:] = np.tile([0.20, by + 0.104, 0.46], (n_eval, 1))
                T["wrist_r"][:] = np.tile([-0.20, by + 0.104, 0.46], (n_eval, 1))
                T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.22), by + 0.30 - 0.16 * u_m, np.full(n_eval, 0.30)])
                T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.22), by + 0.30 - 0.16 * u_m, np.full(n_eval, 0.30)])
            else:
                T["ankle_l"][:] = np.tile([0.16, by + 0.095, -0.56], (n_eval, 1))
                T["ankle_r"][:] = np.tile([-0.16, by + 0.095, -0.56], (n_eval, 1))
                T["knee_l"][:] = np.tile([0.16, by + 0.085, -0.20], (n_eval, 1))
                T["knee_r"][:] = np.tile([-0.16, by + 0.085, -0.20], (n_eval, 1))
                T["pelvis"][:] = np.column_stack([np.zeros(n_eval), np.full(n_eval, by + 0.48), -0.22 + 0.18 * u_m])
                T["thorax"][:] = np.column_stack([np.zeros(n_eval), np.full(n_eval, by + 0.52), 0.18 + 0.22 * u_m])
                T["head"][:] = np.column_stack([np.zeros(n_eval), np.full(n_eval, by + 0.58), 0.42 + 0.22 * u_m])
                T["wrist_l"][:] = np.tile([0.20, by + 0.104, 0.28], (n_eval, 1))
                T["wrist_r"][:] = np.tile([-0.20, by + 0.104, 0.28], (n_eval, 1))
                T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.20), np.full(n_eval, by + 0.32), 0.24 + 0.14 * u_m])
                T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.20), np.full(n_eval, by + 0.32), 0.24 + 0.14 * u_m])
        elif anim_id == "deep_squat_pry":
            stance_l[:] = True
            stance_r[:] = True
            T["ankle_l"][:] = np.tile([0.24, by + 0.048, 0.0], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.24, by + 0.048, 0.0], (n_eval, 1))
            T["knee_l"][:] = np.column_stack([0.24 + 0.12 * u_m, np.full(n_eval, by + 0.43), 0.16 + 0.08 * u_m])
            T["knee_r"][:] = np.column_stack([-(0.24 + 0.12 * u_m), np.full(n_eval, by + 0.43), 0.16 + 0.08 * u_m])
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), by + 0.72 - 0.36 * u_m, -0.04 - 0.10 * u_m])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), by + 1.16 - 0.38 * u_m, np.full(n_eval, 0.02)])
            T["head"][:] = np.column_stack([np.zeros(n_eval), by + 1.46 - 0.38 * u_m, np.full(n_eval, 0.06)])
            T["elbow_l"][:] = np.column_stack([0.20 + 0.10 * u_m, by + 0.84 - 0.38 * u_m, 0.16 + 0.08 * u_m])
            T["elbow_r"][:] = np.column_stack([-(0.20 + 0.10 * u_m), by + 0.84 - 0.38 * u_m, 0.16 + 0.08 * u_m])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.06), by + 0.90 - 0.34 * u_m, np.full(n_eval, 0.28)])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.06), by + 0.90 - 0.34 * u_m, np.full(n_eval, 0.28)])
        elif anim_id == "figure_four_glute_stretch":
            T["head"][:] = np.tile([0.0, by + 0.14, -0.44], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, by + 0.135, -0.18], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.0, by + 0.14, 0.12], (n_eval, 1))
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.14), by + 0.44 + 0.14 * u_m, 0.32 - 0.12 * u_m])
            T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.14), by + 0.38 + 0.18 * u_m, 0.54 - 0.14 * u_m])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.30), by + 0.42 + 0.14 * u_m, 0.24 - 0.10 * u_m])
            T["ankle_r"][:] = np.column_stack([np.full(n_eval, 0.04), by + 0.46 + 0.14 * u_m, 0.34 - 0.12 * u_m])
            T["elbow_l"][:] = np.tile([0.28, by + 0.12, -0.06], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.28, by + 0.12, -0.06], (n_eval, 1))
            T["wrist_l"][:] = np.tile([0.32, by + 0.085, 0.12], (n_eval, 1))
            T["wrist_r"][:] = np.tile([-0.32, by + 0.085, 0.12], (n_eval, 1))
        elif anim_id == "ninety_ninety_hip_switch":
            sw_90 = np.sin(2.0 * math.pi * t_out)
            T["pelvis"][:] = np.tile([0.0, by + 0.14, 0.0], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, by + 0.52, -0.10], (n_eval, 1))
            T["head"][:] = np.tile([0.0, by + 0.82, -0.12], (n_eval, 1))
            T["elbow_l"][:] = np.tile([0.26, by + 0.34, -0.14], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.26, by + 0.34, -0.14], (n_eval, 1))
            T["wrist_l"][:] = np.tile([0.32, by + 0.095, -0.22], (n_eval, 1))
            T["wrist_r"][:] = np.tile([-0.32, by + 0.095, -0.22], (n_eval, 1))
            T["knee_l"][:] = np.column_stack([0.22 + 0.14 * sw_90, by + 0.14 + 0.36 * np.abs(sw_90), 0.34 - 0.12 * sw_90])
            T["knee_r"][:] = np.column_stack([-0.22 + 0.14 * sw_90, by + 0.14 + 0.36 * np.abs(sw_90), 0.34 + 0.12 * sw_90])
            T["ankle_l"][:] = np.column_stack([0.16 + 0.18 * sw_90, by + 0.12 + 0.14 * np.abs(sw_90), 0.54 - 0.10 * sw_90])
            T["ankle_r"][:] = np.column_stack([-0.16 + 0.18 * sw_90, by + 0.12 + 0.14 * np.abs(sw_90), 0.54 + 0.10 * sw_90])
        elif anim_id == "scorpion_twist":
            sw_sc = np.sin(2.0 * math.pi * t_out)
            T["head"][:] = np.tile([0.0, by + 0.16, 0.44], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, by + 0.16, 0.18], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.0, by + 0.215, -0.18], (n_eval, 1))
            T["elbow_l"][:] = np.tile([0.36, by + 0.15, 0.20], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.36, by + 0.15, 0.20], (n_eval, 1))
            T["wrist_l"][:] = np.tile([0.56, by + 0.13, 0.20], (n_eval, 1))
            T["wrist_r"][:] = np.tile([-0.56, by + 0.13, 0.20], (n_eval, 1))
            T["knee_l"][:] = np.column_stack([0.18 - 0.26 * np.clip(sw_sc, 0.0, 1.0), by + 0.195 + 0.26 * np.clip(sw_sc, 0.0, 1.0), np.full(n_eval, -0.48)])
            T["ankle_l"][:] = np.column_stack([0.18 - 0.50 * np.clip(sw_sc, 0.0, 1.0), by + 0.185 + 0.42 * np.clip(sw_sc, 0.0, 1.0), np.full(n_eval, -0.68)])
            T["knee_r"][:] = np.column_stack([-0.18 + 0.26 * np.clip(-sw_sc, 0.0, 1.0), by + 0.195 + 0.26 * np.clip(-sw_sc, 0.0, 1.0), np.full(n_eval, -0.48)])
            T["ankle_r"][:] = np.column_stack([-0.18 + 0.50 * np.clip(-sw_sc, 0.0, 1.0), by + 0.185 + 0.42 * np.clip(-sw_sc, 0.0, 1.0), np.full(n_eval, -0.68)])
        elif anim_id == "open_book_rotation":
            T["head"][:] = np.tile([-0.52, by + 0.275, 0.0], (n_eval, 1))
            T["thorax"][:] = np.tile([-0.22, by + 0.275, 0.0], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.14, by + 0.275, 0.0], (n_eval, 1))
            T["knee_r"][:] = np.tile([0.46, by + 0.18, 0.24], (n_eval, 1))
            T["ankle_r"][:] = np.tile([0.78, by + 0.17, -0.02], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.46, by + 0.29, 0.24], (n_eval, 1))
            T["ankle_l"][:] = np.tile([0.78, by + 0.27, -0.02], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.22, by + 0.18, 0.26], (n_eval, 1))
            T["wrist_r"][:] = np.tile([-0.22, by + 0.20, 0.48], (n_eval, 1))
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, -0.22), by + 0.34 + 0.16 * np.sin(math.pi * u_m), 0.26 - 0.52 * u_m])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, -0.22), by + 0.34 + 0.28 * np.sin(math.pi * u_m), 0.48 - 0.96 * u_m])
        elif anim_id == "prone_ytwl_raises":
            T["head"][:] = np.tile([0.0, by + 0.16, 0.44], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, by + 0.15, 0.18], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.0, by + 0.145, -0.18], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.14, by + 0.12, -0.52], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.14, by + 0.12, -0.52], (n_eval, 1))
            T["ankle_l"][:] = np.tile([0.14, by + 0.11, -0.84], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.14, by + 0.11, -0.84], (n_eval, 1))
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.34), by + 0.14 + 0.18 * u_m, 0.32 + 0.08 * u_m])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.34), by + 0.14 + 0.18 * u_m, 0.32 + 0.08 * u_m])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.44), by + 0.12 + 0.28 * u_m, 0.52 + 0.08 * u_m])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.44), by + 0.12 + 0.28 * u_m, 0.52 + 0.08 * u_m])

    if anim_id in ("band_pull_apart", "reverse_crunch", "frog_groin_stretch", "kettlebell_windmill", "cable_glute_kickback"):
        u_ex = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        by = surf_y
        if anim_id == "band_pull_apart":
            stance_l[:] = True
            stance_r[:] = True
            T["ankle_l"][:] = np.tile([0.14, by + 0.075, 0.0], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.14, by + 0.075, 0.0], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.14, by + 0.49, 0.03], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.14, by + 0.49, 0.03], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.0, by + 0.90, 0.0], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, by + 1.35, 0.02], (n_eval, 1))
            T["head"][:] = np.tile([0.0, by + 1.66, 0.03], (n_eval, 1))
            ang_bp = 0.44 * math.pi * u_ex
            T["elbow_l"][:] = np.column_stack([0.18 + 0.26 * np.sin(ang_bp), np.full(n_eval, by + 1.42), 0.06 + 0.26 * np.cos(ang_bp)])
            T["elbow_r"][:] = np.column_stack([-(0.18 + 0.26 * np.sin(ang_bp)), np.full(n_eval, by + 1.42), 0.06 + 0.26 * np.cos(ang_bp)])
            T["wrist_l"][:] = np.column_stack([0.16 + 0.50 * np.sin(ang_bp), np.full(n_eval, by + 1.44), 0.06 + 0.50 * np.cos(ang_bp)])
            T["wrist_r"][:] = np.column_stack([-(0.16 + 0.50 * np.sin(ang_bp)), np.full(n_eval, by + 1.44), 0.06 + 0.50 * np.cos(ang_bp)])
        elif anim_id == "reverse_crunch":
            T["head"][:] = np.tile([0.0, by + 0.14, -0.44], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, by + 0.135, -0.18], (n_eval, 1))
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), by + 0.14 + 0.10 * u_ex, 0.12 - 0.10 * u_ex])
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.16), by + 0.40 + 0.26 * u_ex, 0.34 - 0.34 * u_ex])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.16), by + 0.40 + 0.26 * u_ex, 0.34 - 0.34 * u_ex])
            T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.16), by + 0.24 + 0.44 * u_ex, 0.56 - 0.36 * u_ex])
            T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.16), by + 0.24 + 0.44 * u_ex, 0.56 - 0.36 * u_ex])
            T["elbow_l"][:] = np.tile([0.24, by + 0.10, -0.14], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.24, by + 0.10, -0.14], (n_eval, 1))
            T["wrist_l"][:] = np.tile([0.28, by + 0.08, 0.08], (n_eval, 1))
            T["wrist_r"][:] = np.tile([-0.28, by + 0.08, 0.08], (n_eval, 1))
        elif anim_id == "frog_groin_stretch":
            hand_plant_l[:] = True
            hand_plant_r[:] = True
            T["knee_l"][:] = np.tile([0.36, by + 0.085, -0.20], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.36, by + 0.085, -0.20], (n_eval, 1))
            T["ankle_l"][:] = np.tile([0.36, by + 0.105, -0.56], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.36, by + 0.105, -0.56], (n_eval, 1))
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), by + 0.42 - 0.08 * u_ex, -0.08 - 0.28 * u_ex])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), np.full(n_eval, by + 0.38), 0.22 - 0.20 * u_ex])
            T["head"][:] = np.column_stack([np.zeros(n_eval), np.full(n_eval, by + 0.44), 0.46 - 0.20 * u_ex])
            T["elbow_l"][:] = np.tile([0.22, by + 0.12, 0.34], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.22, by + 0.12, 0.34], (n_eval, 1))
            T["wrist_l"][:] = np.tile([0.20, by + 0.104, 0.50], (n_eval, 1))
            T["wrist_r"][:] = np.tile([-0.20, by + 0.104, 0.50], (n_eval, 1))
        elif anim_id == "kettlebell_windmill":
            stance_l[:] = True
            stance_r[:] = True
            T["ankle_l"][:] = np.tile([0.16, 0.075, 0.0], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.18, 0.075, 0.0], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.16, 0.49, 0.02], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.18, 0.49, 0.02], (n_eval, 1))
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 0.86 - 0.02 * u_ex, np.zeros(n_eval)])
            T["thorax"][:] = np.column_stack([0.14 * u_ex, 1.31 - 0.22 * u_ex, 0.14 * u_ex])
            T["head"][:] = np.column_stack([0.18 * u_ex, 1.62 - 0.26 * u_ex, 0.20 * u_ex])
            T["elbow_r"][:] = np.column_stack([-0.20 + 0.10 * u_ex, 1.58 - 0.14 * u_ex, 0.04 + 0.08 * u_ex])
            T["wrist_r"][:] = np.column_stack([-0.20 + 0.12 * u_ex, 1.84 - 0.12 * u_ex, 0.04 + 0.06 * u_ex])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.22), 1.06 - 0.42 * u_ex, 0.04 + 0.06 * u_ex])
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.22), 0.80 - 0.46 * u_ex, 0.04 + 0.06 * u_ex])
        elif anim_id == "cable_glute_kickback":
            stance_l[:] = True
            T["ankle_l"][:] = np.tile([0.38, 0.075, 0.0], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.38, 0.49, 0.02], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.22, 0.88, 0.0], (n_eval, 1))
            T["thorax"][:] = np.tile([0.22, 1.24, 0.26], (n_eval, 1))
            T["head"][:] = np.tile([0.22, 1.48, 0.44], (n_eval, 1))
            T["elbow_l"][:] = np.tile([0.42, 1.16, 0.48], (n_eval, 1))
            T["elbow_r"][:] = np.tile([0.02, 1.16, 0.48], (n_eval, 1))
            T["wrist_l"][:] = np.tile([0.38, 1.14, 0.72], (n_eval, 1))
            T["wrist_r"][:] = np.tile([0.06, 1.14, 0.72], (n_eval, 1))
            T["knee_r"][:] = np.column_stack([np.full(n_eval, 0.01), 0.49 + 0.16 * u_ex, 0.02 - 0.34 * u_ex])
            T["ankle_r"][:] = np.column_stack([np.full(n_eval, 0.01), 0.14 + 0.38 * u_ex, -0.02 - 0.66 * u_ex])

    if eq_kind == "seated_bench_isolation":
        from scipy.signal import find_peaks
        stance_l[:] = True
        stance_r[:] = True
        u_iso = _circ_smooth(_norm_01(0.5 * (T["wrist_l"][:, 1] + T["wrist_r"][:, 1]) if sym_mode == "symmetric" else T["wrist_r"][:, 1]))
        u_iso = np.roll(u_iso, -int(np.argmin(u_iso)))
        pks_s, _ = find_peaks(u_iso, prominence=0.25, distance=max(6, n_eval // 5))
        if len(pks_s) != 1:
            u_iso = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        if anim_id in ("incline_y_raise", "spider_curl"):
            T["ankle_l"][:] = np.tile([-0.37, 0.048, 0.54], (n_eval, 1))
            T["ankle_r"][:] = np.tile([0.37, 0.048, 0.54], (n_eval, 1))
            T["knee_l"][:] = np.tile([-0.37, 0.54, 0.40], (n_eval, 1))
            T["knee_r"][:] = np.tile([0.37, 0.54, 0.40], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.0, 0.67, 0.26], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, 0.99, -0.06], (n_eval, 1))
            T["head"][:] = np.tile([0.0, 1.21, -0.28], (n_eval, 1))
            if anim_id == "incline_y_raise":
                T["wrist_l"][:] = np.column_stack([-0.32 - 0.16 * u_iso, 0.58 + 0.72 * u_iso, -0.04 - 0.38 * u_iso])
                T["wrist_r"][:] = np.column_stack([0.32 + 0.16 * u_iso, 0.58 + 0.72 * u_iso, -0.04 - 0.38 * u_iso])
                T["elbow_l"][:] = np.column_stack([-0.34 - 0.10 * u_iso, 0.80 + 0.36 * u_iso, -0.06 - 0.22 * u_iso])
                T["elbow_r"][:] = np.column_stack([0.34 + 0.10 * u_iso, 0.80 + 0.36 * u_iso, -0.06 - 0.22 * u_iso])
            else:
                T["elbow_l"][:] = np.tile([-0.32, 0.82, -0.06], (n_eval, 1))
                T["elbow_r"][:] = np.tile([0.32, 0.82, -0.06], (n_eval, 1))
                T["wrist_l"][:] = np.column_stack([np.full(n_eval, -0.32), 0.56 + 0.36 * u_iso, -0.10 - 0.04 * u_iso])
                T["wrist_r"][:] = np.column_stack([np.full(n_eval, 0.32), 0.56 + 0.36 * u_iso, -0.10 - 0.04 * u_iso])
        elif anim_id == "incline_dumbbell_curl":
            T["ankle_l"][:] = np.tile([0.24, 0.068, 0.60], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.24, 0.068, 0.60], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.24, 0.54, 0.58], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.24, 0.54, 0.58], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.0, 0.59, 0.28], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, 0.91, 0.04], (n_eval, 1))
            T["head"][:] = np.tile([0.0, 1.20, -0.10], (n_eval, 1))
            T["elbow_l"][:] = np.tile([0.32, 0.76, 0.06], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.32, 0.76, 0.06], (n_eval, 1))
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.32), 0.52 + 0.44 * u_iso, 0.06 + 0.22 * u_iso])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.32), 0.52 + 0.44 * u_iso, 0.06 + 0.22 * u_iso])
        elif anim_id == "preacher_curl":
            u_pc_c = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
            T["ankle_l"][:] = np.tile([0.20, 0.075, 0.10], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.20, 0.075, 0.10], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.20, 0.52, 0.12], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.20, 0.52, 0.12], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.0, 0.68, -0.21], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, 1.00, -0.07], (n_eval, 1))
            T["head"][:] = np.tile([0.0, 1.29, -0.02], (n_eval, 1))
            T["elbow_l"][:] = np.tile([0.22, 0.945, 0.25], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.22, 0.945, 0.25], (n_eval, 1))
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.22), 0.77 + 0.24 * u_pc_c, 0.48 - 0.01 * u_pc_c])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.22), 0.77 + 0.24 * u_pc_c, 0.48 - 0.01 * u_pc_c])
        elif anim_id == "bench_dip":
            hand_plant_l[:] = True
            hand_plant_r[:] = True
            T["ankle_l"][:] = np.tile([0.14, 0.048, 0.76], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.14, 0.048, 0.76], (n_eval, 1))
            T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.14), 0.28 - 0.06 * u_iso, np.full(n_eval, 0.42)])
            T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.14), 0.28 - 0.06 * u_iso, np.full(n_eval, 0.42)])
            T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 0.58 - 0.24 * u_iso, np.full(n_eval, 0.12)])
            T["thorax"][:] = np.column_stack([np.zeros(n_eval), 0.98 - 0.24 * u_iso, np.full(n_eval, 0.06)])
            T["head"][:] = np.column_stack([np.zeros(n_eval), 1.28 - 0.24 * u_iso, np.full(n_eval, 0.06)])
            T["wrist_l"][:] = np.tile([0.28, 0.58, -0.16], (n_eval, 1))
            T["wrist_r"][:] = np.tile([-0.28, 0.58, -0.16], (n_eval, 1))
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.30), 0.85 - 0.08 * u_iso, -0.16 - 0.08 * u_iso])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.30), 0.85 - 0.08 * u_iso, -0.16 - 0.08 * u_iso])
        else:
            # Seated on rotated flatBench (top y=0.44, z in [-0.16..+0.16])
            T["ankle_l"][:] = np.tile([0.24, 0.048, 0.44], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.24, 0.048, 0.44], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.24, 0.48, 0.40], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.24, 0.48, 0.40], (n_eval, 1))
            if anim_id == "concentration_curl":
                T["ankle_l"][:] = np.tile([0.40, 0.048, 0.40], (n_eval, 1))
                T["ankle_r"][:] = np.tile([-0.40, 0.048, 0.40], (n_eval, 1))
                T["knee_l"][:] = np.tile([0.38, 0.48, 0.34], (n_eval, 1))
                T["knee_r"][:] = np.tile([-0.38, 0.48, 0.34], (n_eval, 1))
                T["pelvis"][:] = np.tile([0.0, 0.57, 0.02], (n_eval, 1))
                T["thorax"][:] = np.tile([0.0, 0.90, 0.24], (n_eval, 1))
                T["head"][:] = np.tile([0.0, 1.16, 0.36], (n_eval, 1))
                T["elbow_l"][:] = np.tile([0.24, 0.62, 0.32], (n_eval, 1))
                T["wrist_l"][:] = np.tile([0.24, 0.56, 0.36], (n_eval, 1))
                T["elbow_r"][:] = np.tile([-0.20, 0.56, 0.44], (n_eval, 1))
                T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.12), 0.34 + 0.40 * u_iso, np.full(n_eval, 0.48)])
            elif anim_id == "triceps_kickback":
                T["ankle_l"][:] = np.tile([-0.06, 0.048, 0.18], (n_eval, 1))
                T["ankle_r"][:] = np.tile([-0.30, 0.048, -0.14], (n_eval, 1))
                T["knee_l"][:] = np.tile([-0.06, 0.46, 0.20], (n_eval, 1))
                T["knee_r"][:] = np.tile([-0.30, 0.46, -0.08], (n_eval, 1))
                T["pelvis"][:] = np.tile([-0.14, 0.78, -0.18], (n_eval, 1))
                T["thorax"][:] = np.tile([-0.06, 0.98, 0.22], (n_eval, 1))
                T["head"][:] = np.tile([0.0, 1.10, 0.46], (n_eval, 1))
                T["elbow_l"][:] = np.tile([0.16, 0.72, 0.26], (n_eval, 1))
                T["wrist_l"][:] = np.tile([0.20, 0.52, 0.30], (n_eval, 1))
                T["elbow_r"][:] = np.tile([-0.34, 0.96, 0.22], (n_eval, 1))
                ang_kb = -0.5 * math.pi * (1.0 - u_iso)
                T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.36), 0.96 + 0.28 * np.sin(ang_kb), 0.22 - 0.28 * np.cos(ang_kb)])
            else:
                gw_w = 0.34 if "barbell" in stations else 0.28
                T["pelvis"][:] = np.tile([0.0, 0.57, 0.02], (n_eval, 1))
                T["thorax"][:] = np.tile([0.0, 0.96, 0.14], (n_eval, 1))
                T["head"][:] = np.tile([0.0, 1.24, 0.22], (n_eval, 1))
                T["elbow_l"][:] = np.tile([gw_w, 0.64, 0.30], (n_eval, 1))
                T["elbow_r"][:] = np.tile([-gw_w, 0.64, 0.30], (n_eval, 1))
                T["wrist_l"][:] = np.column_stack([np.full(n_eval, gw_w), 0.62 + 0.14 * u_iso, np.full(n_eval, 0.56)])
                T["wrist_r"][:] = np.column_stack([np.full(n_eval, -gw_w), 0.62 + 0.14 * u_iso, np.full(n_eval, 0.56)])
    elif eq_kind == "standing_barbell_motion":
        from scipy.signal import find_peaks
        stance_l[:] = True
        stance_r[:] = True
        u_sb = _circ_smooth(_norm_01(0.5 * (T["wrist_l"][:, 1] + T["wrist_r"][:, 1])))
        u_sb = np.roll(u_sb, -int(np.argmin(u_sb)))
        pks_b, _ = find_peaks(u_sb, prominence=0.25, distance=max(6, n_eval // 5))
        if len(pks_b) != 1:
            u_sb = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        bw = float(eq_anchor.get("barW", 0.34))
        T["ankle_l"][:] = np.tile([0.14, surf_y + 0.048, 0.0], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-0.14, surf_y + 0.048, 0.0], (n_eval, 1))
        T["knee_l"][:] = np.tile([0.14, surf_y + 0.49, 0.03], (n_eval, 1))
        T["knee_r"][:] = np.tile([-0.14, surf_y + 0.49, 0.03], (n_eval, 1))
        T["pelvis"][:] = np.tile([0.0, surf_y + 0.90, 0.0], (n_eval, 1))
        T["thorax"][:] = np.tile([0.0, surf_y + 1.35, 0.02], (n_eval, 1))
        T["head"][:] = np.tile([0.0, surf_y + 1.66, 0.03], (n_eval, 1))
        if anim_id in ("overhead_barbell_press", "push_press", "cuban_press"):
            wy = 1.44 + 0.44 * u_sb if anim_id != "cuban_press" else 1.24 + 0.44 * u_sb
            wz = 0.26 - 0.08 * u_sb if anim_id != "cuban_press" else 0.26 - 0.04 * u_sb
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, bw), wy, wz])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -bw), wy, wz])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, bw + 0.02), wy - 0.24, wz - 0.02])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -(bw + 0.02)), wy - 0.24, wz - 0.02])
        elif anim_id == "barbell_upright_row":
            wy = 0.80 + 0.48 * u_sb
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, bw), wy, np.full(n_eval, 0.26)])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -bw), wy, np.full(n_eval, 0.26)])
            T["elbow_l"][:] = np.column_stack([0.32 + 0.14 * u_sb, wy + 0.18 + 0.04 * u_sb, np.full(n_eval, 0.18)])
            T["elbow_r"][:] = np.column_stack([-(0.32 + 0.14 * u_sb), wy + 0.18 + 0.04 * u_sb, np.full(n_eval, 0.18)])
        elif anim_id == "behind_back_wrist_curl":
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, bw), 0.76 + 0.14 * u_sb, -0.22 - 0.04 * u_sb])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -bw), 0.76 + 0.14 * u_sb, -0.22 - 0.04 * u_sb])
            T["elbow_l"][:] = np.tile([0.32, 1.04, -0.14], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.32, 1.04, -0.14], (n_eval, 1))
        elif anim_id == "drag_curl":
            wy = 0.78 + 0.42 * u_sb
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, bw), wy, np.full(n_eval, 0.24)])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -bw), wy, np.full(n_eval, 0.24)])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.30), 1.06 + 0.04 * u_sb, 0.04 - 0.18 * u_sb])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.30), 1.06 + 0.04 * u_sb, 0.04 - 0.18 * u_sb])
        else:
            ang_c = -0.26 * math.pi * (1.0 - u_sb) + 0.36 * math.pi * u_sb
            wz = 0.28 + 0.22 * np.cos(ang_c)
            wy = 1.04 + 0.22 * np.sin(ang_c)
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, bw), wy, wz])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -bw), wy, wz])
            T["elbow_l"][:] = np.tile([bw, 1.04, 0.16], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-bw, 1.04, 0.16], (n_eval, 1))
    elif eq_kind == "standing_dumbbell_iso":
        from scipy.signal import find_peaks
        stance_l[:] = True
        stance_r[:] = True
        u_sd = _circ_smooth(_norm_01(0.5 * (T["wrist_l"][:, 1] + T["wrist_r"][:, 1])))
        u_sd = np.roll(u_sd, -int(np.argmin(u_sd)))
        pks_d, _ = find_peaks(u_sd, prominence=0.25, distance=max(6, n_eval // 5))
        if len(pks_d) != 1:
            u_sd = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        T["ankle_l"][:] = np.tile([0.14, surf_y + 0.048, 0.0], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-0.14, surf_y + 0.048, 0.0], (n_eval, 1))
        T["knee_l"][:] = np.tile([0.14, surf_y + 0.49, 0.03], (n_eval, 1))
        T["knee_r"][:] = np.tile([-0.14, surf_y + 0.49, 0.03], (n_eval, 1))
        T["pelvis"][:] = np.tile([0.0, surf_y + 0.90, 0.0], (n_eval, 1))
        T["thorax"][:] = np.tile([0.0, surf_y + 1.35, 0.02], (n_eval, 1))
        T["head"][:] = np.tile([0.0, surf_y + 1.66, 0.03], (n_eval, 1))
        if anim_id == "bent_over_rear_delt_fly":
            T["knee_l"][:] = np.tile([0.16, surf_y + 0.47, 0.03], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.16, surf_y + 0.47, 0.03], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.0, surf_y + 0.82, -0.16], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, surf_y + 1.06, 0.18], (n_eval, 1))
            T["head"][:] = np.tile([0.0, surf_y + 1.22, 0.42], (n_eval, 1))
            T["wrist_l"][:] = np.column_stack([0.28 + 0.44 * u_sd, surf_y + 0.62 + 0.48 * u_sd, np.full(n_eval, 0.22)])
            T["wrist_r"][:] = np.column_stack([-(0.28 + 0.44 * u_sd), surf_y + 0.62 + 0.48 * u_sd, np.full(n_eval, 0.22)])
            T["elbow_l"][:] = np.column_stack([0.26 + 0.26 * u_sd, surf_y + 0.84 + 0.26 * u_sd, np.full(n_eval, 0.20)])
            T["elbow_r"][:] = np.column_stack([-(0.26 + 0.26 * u_sd), surf_y + 0.84 + 0.26 * u_sd, np.full(n_eval, 0.20)])
        elif anim_id == "dumbbell_front_raise":
            ang_fr = -0.36 * math.pi * (1.0 - u_sd) + 0.06 * u_sd
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.28), 1.44 + 0.50 * np.sin(ang_fr), 0.14 + 0.50 * np.cos(ang_fr)])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.28), 1.44 + 0.50 * np.sin(ang_fr), 0.14 + 0.50 * np.cos(ang_fr)])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.28), 1.44 + 0.25 * np.sin(ang_fr), 0.10 + 0.25 * np.cos(ang_fr)])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.28), 1.44 + 0.25 * np.sin(ang_fr), 0.10 + 0.25 * np.cos(ang_fr)])
        elif anim_id == "overhead_triceps_ext":
            u_ote = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
            T["ankle_l"][:] = np.tile([0.15, surf_y + 0.075, 0.0], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.15, surf_y + 0.075, 0.0], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, surf_y + 1.35, 0.06], (n_eval, 1))
            T["head"][:] = np.tile([0.0, surf_y + 1.63, 0.28], (n_eval, 1))
            T["elbow_l"][:] = np.tile([0.26, surf_y + 1.71, 0.05], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.26, surf_y + 1.71, 0.05], (n_eval, 1))
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.0), surf_y + 1.50 + 0.54 * u_ote, -0.34 + 0.24 * u_ote])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, 0.0), surf_y + 1.562 + 0.54 * u_ote, -0.300 + 0.24 * u_ote])
        elif anim_id == "cross_body_hammer_curl":
            T["elbow_l"][:] = np.tile([0.30, surf_y + 1.06, 0.06], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.30, surf_y + 1.06, 0.06], (n_eval, 1))
            T["wrist_l"][:] = np.column_stack([0.34 - 0.26 * u_sd, surf_y + 0.80 + 0.44 * u_sd, 0.16 + 0.14 * u_sd])
            T["wrist_r"][:] = np.column_stack([-(0.34 - 0.26 * u_sd), surf_y + 0.80 + 0.44 * u_sd, 0.16 + 0.14 * u_sd])
        else:
            T["elbow_l"][:] = np.tile([0.32, surf_y + 1.06, 0.06], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.32, surf_y + 1.06, 0.06], (n_eval, 1))
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.34), surf_y + 0.80 + 0.48 * u_sd, 0.14 + 0.22 * np.sin(math.pi * u_sd)])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.34), surf_y + 0.80 + 0.48 * u_sd, 0.14 + 0.22 * np.sin(math.pi * u_sd)])
    elif eq_kind == "standing_cable_arm":
        from scipy.signal import find_peaks
        stance_l[:] = True
        stance_r[:] = True
        u_ca = _circ_smooth(_norm_01(0.5 * (T["wrist_l"][:, 1] + T["wrist_r"][:, 1])))
        u_ca = np.roll(u_ca, -int(np.argmin(u_ca)))
        pks_c, _ = find_peaks(u_ca, prominence=0.25, distance=max(6, n_eval // 5))
        if len(pks_c) != 1:
            u_ca = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        T["ankle_l"][:] = np.tile([0.14, surf_y + 0.048, 0.0], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-0.14, surf_y + 0.048, 0.0], (n_eval, 1))
        T["knee_l"][:] = np.tile([0.14, surf_y + 0.49, 0.03], (n_eval, 1))
        T["knee_r"][:] = np.tile([-0.14, surf_y + 0.49, 0.03], (n_eval, 1))
        T["pelvis"][:] = np.tile([0.0, surf_y + 0.90, 0.0], (n_eval, 1))
        T["thorax"][:] = np.tile([0.0, surf_y + 1.35, 0.02], (n_eval, 1))
        T["head"][:] = np.tile([0.0, surf_y + 1.66, 0.03], (n_eval, 1))
        if anim_id == "face_pull":
            T["wrist_l"][:] = np.column_stack([0.12 + 0.14 * u_ca, np.full(n_eval, 1.38), 0.62 - 0.38 * u_ca])
            T["wrist_r"][:] = np.column_stack([-(0.12 + 0.14 * u_ca), np.full(n_eval, 1.38), 0.62 - 0.38 * u_ca])
            T["elbow_l"][:] = np.column_stack([0.24 + 0.14 * u_ca, np.full(n_eval, 1.34), 0.38 - 0.34 * u_ca])
            T["elbow_r"][:] = np.column_stack([-(0.24 + 0.14 * u_ca), np.full(n_eval, 1.34), 0.38 - 0.34 * u_ca])
        elif anim_id == "cable_bicep_curl":
            T["elbow_l"][:] = np.tile([0.26, 1.04, 0.08], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.26, 1.04, 0.08], (n_eval, 1))
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.24), 0.80 + 0.50 * u_ca, 0.32 - 0.06 * u_ca])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.24), 0.80 + 0.50 * u_ca, 0.32 - 0.06 * u_ca])
        elif anim_id == "overhead_cable_triceps_extension":
            T["pelvis"][:] = np.tile([0.0, 0.86, -0.06], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, 1.12, 0.26], (n_eval, 1))
            T["head"][:] = np.tile([0.0, 1.24, 0.46], (n_eval, 1))
            T["elbow_l"][:] = np.tile([0.24, 1.56, 0.26], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.24, 1.56, 0.26], (n_eval, 1))
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.12), 1.62 + 0.14 * u_ca, 0.10 + 0.48 * u_ca])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.12), 1.62 + 0.14 * u_ca, 0.10 + 0.48 * u_ca])
        elif anim_id == "cable_front_raise":
            # cableTower eulerY=pi behind body -> stand right of pulley line so cable passes clear of hip
            T["ankle_l"][:] = np.tile([0.46, surf_y + 0.048, 0.0], (n_eval, 1))
            T["ankle_r"][:] = np.tile([0.22, surf_y + 0.048, 0.0], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.46, surf_y + 0.49, 0.03], (n_eval, 1))
            T["knee_r"][:] = np.tile([0.22, surf_y + 0.49, 0.03], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.34, surf_y + 0.90, 0.0], (n_eval, 1))
            T["thorax"][:] = np.tile([0.34, surf_y + 1.35, 0.02], (n_eval, 1))
            T["head"][:] = np.tile([0.34, surf_y + 1.66, 0.03], (n_eval, 1))
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.18), 0.86 + 0.58 * u_ca, 0.28 + 0.26 * u_ca])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.06), 0.86 + 0.58 * u_ca, 0.28 + 0.26 * u_ca])
            T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.28), 1.12 + 0.28 * u_ca, 0.18 + 0.16 * u_ca])
            T["elbow_r"][:] = np.column_stack([np.full(n_eval, 0.04), 1.12 + 0.28 * u_ca, 0.18 + 0.16 * u_ca])
        else:
            # standing triceps pushdown: stand back from topPulley (z=0.76) so cable clears forehead
            T["ankle_l"][:] = np.tile([0.14, 0.048, -0.16], (n_eval, 1))
            T["ankle_r"][:] = np.tile([-0.14, 0.048, -0.16], (n_eval, 1))
            T["knee_l"][:] = np.tile([0.14, 0.48, -0.10], (n_eval, 1))
            T["knee_r"][:] = np.tile([-0.14, 0.48, -0.10], (n_eval, 1))
            T["pelvis"][:] = np.tile([0.0, 0.88, -0.10], (n_eval, 1))
            T["thorax"][:] = np.tile([0.0, 1.32, 0.00], (n_eval, 1))
            T["head"][:] = np.tile([0.0, 1.62, 0.04], (n_eval, 1))
            T["elbow_l"][:] = np.tile([0.22, 1.18, 0.14], (n_eval, 1))
            T["elbow_r"][:] = np.tile([-0.22, 1.18, 0.14], (n_eval, 1))
            T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.20), 1.32 - 0.36 * u_ca, 0.34 - 0.04 * u_ca])
            T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.20), 1.32 - 0.36 * u_ca, 0.34 - 0.04 * u_ca])
    elif eq_kind == "plate_raise_hold":
        stance_l[:] = True
        stance_r[:] = True
        u_prh = np.zeros(n_eval) if eq_anchor.get("isHold") else (0.5 - 0.5 * np.cos(2.0 * math.pi * t_out))
        T["ankle_l"][:] = np.tile([0.14, surf_y + 0.048, 0.0], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-0.14, surf_y + 0.048, 0.0], (n_eval, 1))
        T["knee_l"][:] = np.tile([0.14, surf_y + 0.49, 0.03], (n_eval, 1))
        T["knee_r"][:] = np.tile([-0.14, surf_y + 0.49, 0.03], (n_eval, 1))
        T["pelvis"][:] = np.tile([0.0, surf_y + 0.90, 0.0], (n_eval, 1))
        T["thorax"][:] = np.tile([0.0, surf_y + 1.35, 0.02], (n_eval, 1))
        T["head"][:] = np.tile([0.0, surf_y + 1.66, 0.03], (n_eval, 1))
        wy_p = 0.92 + 0.54 * u_prh
        wz_p = 0.36 + 0.16 * np.sin(math.pi * u_prh)
        T["wrist_l"][:] = np.column_stack([np.full(n_eval, 0.20), wy_p, wz_p])
        T["wrist_r"][:] = np.column_stack([np.full(n_eval, -0.20), wy_p, wz_p])
        T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.28), wy_p - 0.16, wz_p - 0.26])
        T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.28), wy_p - 0.16, wz_p - 0.26])
    elif eq_kind == "half_kneeling_landmine":
        stance_l[:] = True
        stance_r[:] = True
        u_lm = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        T["ankle_l"][:] = np.tile([0.24, 0.088, 0.15], (n_eval, 1))
        T["knee_l"][:] = np.tile([0.24, 0.53, 0.13], (n_eval, 1))
        T["knee_r"][:] = np.tile([-0.18, 0.22, -0.32], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-0.18, 0.265, -0.60], (n_eval, 1))
        T["pelvis"][:] = np.tile([-0.08, 0.67, -0.16], (n_eval, 1))
        T["thorax"][:] = np.column_stack([np.full(n_eval, -0.08), 1.07 - 0.02 * u_lm, -0.08 + 0.08 * u_lm])
        T["head"][:] = np.column_stack([np.full(n_eval, -0.08), 1.37 - 0.02 * u_lm, -0.02 + 0.08 * u_lm])
        T["elbow_l"][:] = np.tile([0.28, 0.89, -0.06], (n_eval, 1))
        T["wrist_l"][:] = np.tile([0.28, 0.69, 0.04], (n_eval, 1))
        # Exact 1.570m landmine tip sphere centered at (0, 0.08, 1.10), x=-0.38->-0.26 clears thorax & head
        v_lm = np.column_stack([-0.38 + 0.12 * u_lm, (1.14 + 0.34 * u_lm) - 0.08, (0.04 + 0.36 * u_lm) - 1.10])
        v_lm = 1.570 * (v_lm / np.maximum(np.linalg.norm(v_lm, axis=1, keepdims=True), 1e-6))
        T["wrist_r"][:] = v_lm + np.array([0.0, 0.08, 1.10])[None, :]
        T["elbow_r"][:] = T["wrist_r"] + np.column_stack([np.full(n_eval, -0.14), np.full(n_eval, -0.22), np.full(n_eval, -0.14)])
    elif eq_kind == "handstand_push_up":
        hand_plant_l[:] = True
        hand_plant_r[:] = True
        u_hs = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        T["wrist_l"][:] = np.tile([0.28, 0.18, 0.05], (n_eval, 1))
        T["wrist_r"][:] = np.tile([-0.28, 0.18, 0.05], (n_eval, 1))
        T["elbow_l"][:] = np.column_stack([np.full(n_eval, 0.32), 0.45 - 0.10 * u_hs, 0.05 - 0.04 * u_hs])
        T["elbow_r"][:] = np.column_stack([np.full(n_eval, -0.32), 0.45 - 0.10 * u_hs, 0.05 - 0.04 * u_hs])
        T["head"][:] = np.column_stack([np.zeros(n_eval), 0.48 - 0.36 * u_hs, np.full(n_eval, 0.03)])
        T["thorax"][:] = np.column_stack([np.zeros(n_eval), 0.78 - 0.36 * u_hs, np.full(n_eval, -0.01)])
        T["pelvis"][:] = np.column_stack([np.zeros(n_eval), 1.20 - 0.36 * u_hs, np.full(n_eval, -0.05)])
        T["knee_l"][:] = np.column_stack([np.full(n_eval, 0.14), 1.62 - 0.36 * u_hs, np.full(n_eval, -0.08)])
        T["knee_r"][:] = np.column_stack([np.full(n_eval, -0.14), 1.62 - 0.36 * u_hs, np.full(n_eval, -0.08)])
        T["ankle_l"][:] = np.column_stack([np.full(n_eval, 0.14), 2.00 - 0.36 * u_hs, np.full(n_eval, -0.10)])
        T["ankle_r"][:] = np.column_stack([np.full(n_eval, -0.14), 2.00 - 0.36 * u_hs, np.full(n_eval, -0.10)])
    elif eq_kind == "kb_overhead_press":
        stance_l[:] = True
        stance_r[:] = True
        u_kbp = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        T["ankle_l"][:] = np.tile([0.16, surf_y + 0.068, 0.0], (n_eval, 1))
        T["ankle_r"][:] = np.tile([-0.16, surf_y + 0.068, 0.0], (n_eval, 1))
        T["knee_l"][:] = np.tile([0.16, surf_y + 0.49, 0.03], (n_eval, 1))
        T["knee_r"][:] = np.tile([-0.16, surf_y + 0.49, 0.03], (n_eval, 1))
        T["pelvis"][:] = np.tile([0.0, surf_y + 0.90, 0.0], (n_eval, 1))
        T["thorax"][:] = np.tile([0.0, surf_y + 1.35, 0.02], (n_eval, 1))
        T["head"][:] = np.tile([0.0, surf_y + 1.66, 0.03], (n_eval, 1))
        T["wrist_l"][:] = np.tile([0.30, surf_y + 1.00, 0.06], (n_eval, 1))
        T["elbow_l"][:] = np.tile([0.28, surf_y + 1.22, 0.04], (n_eval, 1))
        T["wrist_r"][:] = np.column_stack([-0.24 + 0.02 * u_kbp, surf_y + 1.44 + 0.50 * u_kbp, np.full(n_eval, 0.16)])
        T["elbow_r"][:] = np.column_stack([-0.34 + 0.06 * u_kbp, surf_y + 1.22 + 0.46 * u_kbp, np.full(n_eval, 0.18)])

    # Ensure periodic loop closure on target trajectories (prevents wrap discontinuities at c=0.99->0.00)
    if stance_sched not in ("treadmill_alternating", "plank_alternating_drive") and eq_kind != "cycling_erg":
        w_b = min(8, n_eval // 10)
        for k_t, arr_t in T.items():
            end_val = arr_t[-w_b].copy()
            tgt_val = arr_t[0].copy()
            for j_b in range(w_b):
                a_b = 0.5 - 0.5 * math.cos(math.pi * (j_b + 1) / float(w_b))
                arr_t[n_eval - w_b + j_b] = (1.0 - a_b) * end_val + a_b * tgt_val

    # Initialize root pose near frame 0
    root_jnt = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "root_free")
    root_qadr = int(model.jnt_qposadr[root_jnt])
    root_vadr = int(model.jnt_dofadr[root_jnt])
    q0 = model.qpos0.copy()
    pel_rest_y = 0.900461

    if stance_sched == "bench_supine_press":
        rot_sup = Rotation.from_euler("x", -90.0, degrees=True).as_quat()
        q0[root_qadr + 3:root_qadr + 7] = quat_xyzw_to_wxyz(rot_sup)
        r_mat = Rotation.from_quat(rot_sup).as_matrix()
        q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - r_mat @ np.array([0.0, pel_rest_y, 0.0])
        if surf_type != "mat":
            for s_side in ("l", "r"):
                jt = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"thigh_{s_side}_flex")
                jc = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"calf_{s_side}_flex")
                if jt >= 0:
                    q0[int(model.jnt_qposadr[jt])] = 1.45
                if jc >= 0:
                    q0[int(model.jnt_qposadr[jc])] = 1.45
    elif stance_sched == "sled_45_leg_press":
        lp_pdeg = float(eq_anchor.get("pelvisPitchDeg", -49.0))
        rot_lp = Rotation.from_euler("x", lp_pdeg, degrees=True).as_quat()
        q0[root_qadr + 3:root_qadr + 7] = quat_xyzw_to_wxyz(rot_lp)
        r_mat = Rotation.from_quat(rot_lp).as_matrix()
        q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - r_mat @ np.array([0.0, pel_rest_y, 0.0])
        j_sled = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "sled_slide")
        if j_sled >= 0:
            s_hi = float(eq_anchor.get("sledMax", 0.45))
            q0[int(model.jnt_qposadr[j_sled])] = min(0.47, s_hi + 0.01)
        for jsp_n in ("spine_01_flex", "spine_02_flex", "spine_03_flex"):
            jsp = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, jsp_n)
            if jsp >= 0:
                q0[int(model.jnt_qposadr[jsp])] = 0.08 if jsp_n in ("spine_01_flex", "spine_02_flex") else -0.02
        for s_side in ("l", "r"):
            jt = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"thigh_{s_side}_flex")
            ja = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"thigh_{s_side}_abd")
            jc = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"calf_{s_side}_flex")
            jf = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"foot_{s_side}_dorsi")
            if jt >= 0:
                q0[int(model.jnt_qposadr[jt])] = 1.28
            if ja >= 0:
                q0[int(model.jnt_qposadr[ja])] = -0.18
            if jc >= 0:
                q0[int(model.jnt_qposadr[jc])] = 0.20
            if jf >= 0:
                q0[int(model.jnt_qposadr[jf])] = 0.20
            ju = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"upperarm_{s_side}_flex")
            jua = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"upperarm_{s_side}_abd")
            jl = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"lowerarm_{s_side}_flex")
            if ju >= 0:
                q0[int(model.jnt_qposadr[ju])] = 0.25
            if jua >= 0:
                q0[int(model.jnt_qposadr[jua])] = -0.35
            if jl >= 0:
                q0[int(model.jnt_qposadr[jl])] = 0.45
    elif stance_sched == "multi_stage_complex_floor" and sym_mode == "asymmetric":
        rot_tgu = Rotation.from_euler("x", -84.0, degrees=True).as_quat()
        q0[root_qadr + 3:root_qadr + 7] = quat_xyzw_to_wxyz(rot_tgu)
        r_mat = Rotation.from_quat(rot_tgu).as_matrix()
        q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - r_mat @ np.array([0.0, pel_rest_y, 0.0])
        jc_r = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "calf_r_flex")
        if jc_r >= 0:
            q0[int(model.jnt_qposadr[jc_r])] = 1.4
        jt_r = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "thigh_r_flex")
        if jt_r >= 0:
            q0[int(model.jnt_qposadr[jt_r])] = 0.7
    elif stance_sched in ("plank_alternating_drive", "multi_stage_complex_floor", "floor_lunge_twist", "plank_both") or anim_id == "ab_wheel_rollout":
        tilt_x = 56.0 if stance_sched == "floor_lunge_twist" else (68.0 if anim_id == "ab_wheel_rollout" else 72.0)
        rot_plk = Rotation.from_euler("x", tilt_x, degrees=True).as_quat()
        q0[root_qadr + 3:root_qadr + 7] = quat_xyzw_to_wxyz(rot_plk)
        r_mat = Rotation.from_quat(rot_plk).as_matrix()
        q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - r_mat @ np.array([0.0, pel_rest_y, 0.0])
        if anim_id == "ab_wheel_rollout":
            for s_side in ("l", "r"):
                jt = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"thigh_{s_side}_flex")
                jc = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"calf_{s_side}_flex")
                ju = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"upperarm_{s_side}_flex")
                if jt >= 0:
                    q0[int(model.jnt_qposadr[jt])] = 1.10
                if jc >= 0:
                    q0[int(model.jnt_qposadr[jc])] = 1.45
                if ju >= 0:
                    q0[int(model.jnt_qposadr[ju])] = 1.10
        else:
            for s_side in ("l", "r"):
                jh = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"hand_{s_side}_flex")
                jl = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"lowerarm_{s_side}_flex")
                if jh >= 0:
                    q0[int(model.jnt_qposadr[jh])] = -0.85
                if stance_sched == "floor_lunge_twist" and jl >= 0:
                    q0[int(model.jnt_qposadr[jl])] = 0.45
    elif eq_kind == "half_kneeling_landmine":
        q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - np.array([0.0, pel_rest_y, 0.0])
        for jn, jv in (("thigh_l_flex", 1.35), ("calf_l_flex", 1.35), ("thigh_r_flex", 0.20), ("calf_r_flex", 1.50)):
            jid_k = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, jn)
            if jid_k >= 0:
                q0[int(model.jnt_qposadr[jid_k])] = jv
    elif anim_id == "hip_thrust":
        rot_ht = Rotation.from_euler("x", -62.0, degrees=True).as_quat()
        q0[root_qadr + 3:root_qadr + 7] = quat_xyzw_to_wxyz(rot_ht)
        r_mat = Rotation.from_quat(rot_ht).as_matrix()
        q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - r_mat @ np.array([0.0, pel_rest_y, 0.0])
        for s_side in ("l", "r"):
            jt = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"thigh_{s_side}_flex")
            jc = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"calf_{s_side}_flex")
            if jt >= 0:
                q0[int(model.jnt_qposadr[jt])] = 1.45
            if jc >= 0:
                q0[int(model.jnt_qposadr[jc])] = 1.45
    elif eq_kind == "incline_bench_press":
        rot_inc = Rotation.from_euler("x", -40.0, degrees=True).as_quat()
        q0[root_qadr + 3:root_qadr + 7] = quat_xyzw_to_wxyz(rot_inc)
        r_mat = Rotation.from_quat(rot_inc).as_matrix()
        q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - r_mat @ np.array([0.0, pel_rest_y, 0.0])
    elif eq_kind == "decline_bench_press" or stance_sched == "bench_decline_hooked":
        rot_dec = Rotation.from_euler("x", -106.0, degrees=True).as_quat()
        q0[root_qadr + 3:root_qadr + 7] = quat_xyzw_to_wxyz(rot_dec)
        r_mat = Rotation.from_quat(rot_dec).as_matrix()
        q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - r_mat @ np.array([0.0, pel_rest_y, 0.0])
    elif eq_kind == "inverted_row":
        rot_ir = Rotation.from_euler("x", -66.0, degrees=True).as_quat()
        q0[root_qadr + 3:root_qadr + 7] = quat_xyzw_to_wxyz(rot_ir)
        r_mat = Rotation.from_quat(rot_ir).as_matrix()
        q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - r_mat @ np.array([0.0, pel_rest_y, 0.0])
    elif eq_kind == "roman_chair":
        rot_rc = Rotation.from_euler("x", 74.0, degrees=True).as_quat()
        q0[root_qadr + 3:root_qadr + 7] = quat_xyzw_to_wxyz(rot_rc)
        r_mat = Rotation.from_quat(rot_rc).as_matrix()
        q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - r_mat @ np.array([0.0, pel_rest_y, 0.0])
    elif eq_kind == "dumbbell_overhead_press" and eq_anchor.get("seatedFloor"):
        rot_zp = Rotation.from_euler("x", -12.0, degrees=True).as_quat()
        q0[root_qadr + 3:root_qadr + 7] = quat_xyzw_to_wxyz(rot_zp)
        r_mat = Rotation.from_quat(rot_zp).as_matrix()
        q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - r_mat @ np.array([0.0, pel_rest_y, 0.0])
        for s_side in ("l", "r"):
            jt = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"thigh_{s_side}_flex")
            if jt >= 0:
                q0[int(model.jnt_qposadr[jt])] = 1.48
    elif eq_kind == "seated_bench_isolation":
        if anim_id in ("incline_y_raise", "spider_curl"):
            rot_pr = (Rotation.from_euler("y", 180.0, degrees=True) * Rotation.from_euler("x", 45.0, degrees=True)).as_quat()
            for s_side in ("l", "r"):
                j_uf = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"upperarm_{s_side}_flex")
                jt = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"thigh_{s_side}_flex")
                ja = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"thigh_{s_side}_abd")
                jc = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"calf_{s_side}_flex")
                if j_uf >= 0:
                    q0[int(model.jnt_qposadr[j_uf])] = 0.85
                if jt >= 0:
                    q0[int(model.jnt_qposadr[jt])] = 0.55
                if ja >= 0:
                    q0[int(model.jnt_qposadr[ja])] = -0.32
                if jc >= 0:
                    q0[int(model.jnt_qposadr[jc])] = 0.55
            q0[root_qadr + 3:root_qadr + 7] = quat_xyzw_to_wxyz(rot_pr)
            q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - Rotation.from_quat(rot_pr).as_matrix() @ np.array([0.0, pel_rest_y, 0.0])
        elif anim_id == "triceps_kickback":
            rot_tk = Rotation.from_euler("x", 65.0, degrees=True).as_quat()
            q0[root_qadr + 3:root_qadr + 7] = quat_xyzw_to_wxyz(rot_tk)
            q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - Rotation.from_quat(rot_tk).as_matrix() @ np.array([0.0, pel_rest_y, 0.0])
        else:
            for s_side in ("l", "r"):
                jt = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"thigh_{s_side}_flex")
                jc = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"calf_{s_side}_flex")
                jh = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"hand_{s_side}_flex")
                if jt >= 0:
                    q0[int(model.jnt_qposadr[jt])] = 1.45
                if jc >= 0:
                    q0[int(model.jnt_qposadr[jc])] = 1.45 if anim_id != "bench_dip" else 0.70
                if anim_id == "bench_dip" and jh >= 0:
                    q0[int(model.jnt_qposadr[jh])] = -1.15
            q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - np.array([0.0, pel_rest_y, 0.0])
    elif eq_kind == "handstand_push_up":
        rot_hs = Rotation.from_euler("x", 180.0, degrees=True).as_quat()
        q0[root_qadr + 3:root_qadr + 7] = quat_xyzw_to_wxyz(rot_hs)
        q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - Rotation.from_quat(rot_hs).as_matrix() @ np.array([0.0, pel_rest_y, 0.0])
        for s_side in ("l", "r"):
            j_uf = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"upperarm_{s_side}_flex")
            jh = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"hand_{s_side}_flex")
            if j_uf >= 0:
                q0[int(model.jnt_qposadr[j_uf])] = 2.80
            if jh >= 0:
                q0[int(model.jnt_qposadr[jh])] = -1.15
    elif eq_kind == "prone_bench_row":
        if eq_anchor.get("isIncline"):
            rot_pr = (Rotation.from_euler("y", 180.0, degrees=True) * Rotation.from_euler("x", 45.0, degrees=True)).as_quat()
            for s_side in ("l", "r"):
                j_uf = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"upperarm_{s_side}_flex")
                if j_uf >= 0:
                    q0[int(model.jnt_qposadr[j_uf])] = 0.85
        else:
            rot_pr = Rotation.from_euler("x", 84.0, degrees=True).as_quat()
        q0[root_qadr + 3:root_qadr + 7] = quat_xyzw_to_wxyz(rot_pr)
        r_mat = Rotation.from_quat(rot_pr).as_matrix()
        q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - r_mat @ np.array([0.0, pel_rest_y, 0.0])
    elif eq_kind == "dumbbell_pullover":
        rot_po = Rotation.from_euler("x", -82.0, degrees=True).as_quat()
        q0[root_qadr + 3:root_qadr + 7] = quat_xyzw_to_wxyz(rot_po)
        r_mat = Rotation.from_quat(rot_po).as_matrix()
        q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - r_mat @ np.array([0.0, pel_rest_y, 0.0])
    elif eq_kind == "lying_leg_curl":
        rot_lcurl = Rotation.from_euler("x", 84.0, degrees=True).as_quat()
        q0[root_qadr + 3:root_qadr + 7] = quat_xyzw_to_wxyz(rot_lcurl)
        r_mat = Rotation.from_quat(rot_lcurl).as_matrix()
        q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - r_mat @ np.array([0.0, pel_rest_y, 0.0])
    elif stance_sched == "mat_horizontal":
        if "side_plank" in anim_id or "copenhagen" in anim_id or "clamshell" in anim_id or anim_id == "open_book_rotation":
            rot_m = Rotation.from_euler("z", 82.0, degrees=True).as_quat()
        elif anim_id in ("glute_bridge", "single_leg_glute_bridge", "flutter_kicks", "reverse_crunch", "swiss_ball_leg_curl", "thoracic_foam_roll", "figure_four_glute_stretch", "dead_bug", "hollow_body"):
            rot_m = Rotation.from_euler("x", -82.0, degrees=True).as_quat()
        elif anim_id in ("russian_twist", "deep_squat_pry", "ninety_ninety_hip_switch", "pigeon_stretch", "frog_groin_stretch", "crab_reach", "knee_to_wall_ankle"):
            rot_m = Rotation.from_euler("x", -15.0, degrees=True).as_quat()
        elif anim_id == "half_kneeling_hip_flexor":
            rot_m = Rotation.from_euler("x", 4.0, degrees=True).as_quat()
        elif anim_id == "nordic_hamstring_curl":
            rot_m = Rotation.from_euler("x", 6.0, degrees=True).as_quat()
            for s_side in ("l", "r"):
                jc = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"calf_{s_side}_flex")
                if jc >= 0:
                    q0[int(model.jnt_qposadr[jc])] = 1.70
        elif anim_id == "stir_the_pot":
            rot_m = Rotation.from_euler("x", 56.0, degrees=True).as_quat()
        elif family in ("plank_core_stability", "mobility_floor") and anim_id not in ("cat_cow", "dead_bug"):
            rot_m = Rotation.from_euler("x", 78.0, degrees=True).as_quat()
        else:
            rot_m = Rotation.from_euler("x", -82.0, degrees=True).as_quat()
        q0[root_qadr + 3:root_qadr + 7] = quat_xyzw_to_wxyz(rot_m)
        r_mat = Rotation.from_quat(rot_m).as_matrix()
        q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - r_mat @ np.array([0.0, pel_rest_y, 0.0])
    elif stance_sched == "hanging_bar":
        q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - np.array([0.0, pel_rest_y, 0.0])
        if ("pullupRig" in stations or "gymRings" in stations) and anim_id != "captains_chair_leg_raise":
            for s_side in ("l", "r"):
                j_uf = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"upperarm_{s_side}_flex")
                if j_uf >= 0:
                    q0[int(model.jnt_qposadr[j_uf])] = 2.65
    elif eq_kind == "pec_deck":
        yaw_init = float(eq_anchor.get("yawOpen", -0.15)) if anim_id == "reverse_pec_deck" else float(eq_anchor.get("yawClosed", 0.62))
        j_pl = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "pec_arm_l_yaw")
        j_pr = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "pec_arm_r_yaw")
        if j_pl >= 0:
            q0[int(model.jnt_qposadr[j_pl])] = yaw_init
        if j_pr >= 0:
            q0[int(model.jnt_qposadr[j_pr])] = -yaw_init
        for s_side in ("l", "r"):
            jt = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"thigh_{s_side}_flex")
            jc = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"calf_{s_side}_flex")
            if jt >= 0:
                q0[int(model.jnt_qposadr[jt])] = 1.35
            if jc >= 0:
                q0[int(model.jnt_qposadr[jc])] = 1.35
        q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - np.array([0.0, pel_rest_y, 0.0])
    elif eq_kind == "hack_squat":
        rot_hs = Rotation.from_euler("x", -37.0, degrees=True).as_quat()
        q0[root_qadr + 3:root_qadr + 7] = quat_xyzw_to_wxyz(rot_hs)
        r_mat = Rotation.from_quat(rot_hs).as_matrix()
        q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - r_mat @ np.array([0.0, pel_rest_y, 0.0])
    elif eq_kind == "cycling_erg":
        for s_side, tf, cf in (("l", 0.95, 0.65), ("r", 0.15, 1.25)):
            jt = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"thigh_{s_side}_flex")
            ja = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"thigh_{s_side}_abd")
            jc = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"calf_{s_side}_flex")
            if jt >= 0:
                q0[int(model.jnt_qposadr[jt])] = tf
            if ja >= 0:
                q0[int(model.jnt_qposadr[ja])] = -0.18
            if jc >= 0:
                q0[int(model.jnt_qposadr[jc])] = cf
        q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - np.array([0.0, pel_rest_y, 0.0])
    elif eq_kind in ("rowing_erg", "seated_machine", "leg_ext_machine", "hip_machine", "seated_calf") or stance_sched == "seated_feet_planted" or (eq_kind == "dumbbell_overhead_press" and eq_anchor.get("seated")):
        t_init = 1.45 if (stance_sched == "seated_feet_planted" or eq_kind == "dumbbell_overhead_press") else 1.25
        c_init = 1.45 if (stance_sched == "seated_feet_planted" or eq_kind == "dumbbell_overhead_press") else 1.25
        for s_side in ("l", "r"):
            jt = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"thigh_{s_side}_flex")
            jc = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"calf_{s_side}_flex")
            if jt >= 0:
                q0[int(model.jnt_qposadr[jt])] = t_init
            if jc >= 0:
                q0[int(model.jnt_qposadr[jc])] = c_init
        q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - np.array([0.0, pel_rest_y, 0.0])
    elif stance_sched == "cable_footplate":
        for s_side in ("l", "r"):
            jt = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"thigh_{s_side}_flex")
            ja = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"thigh_{s_side}_abd")
            jtw = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"thigh_{s_side}_twist")
            jc = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"calf_{s_side}_flex")
            jf = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"foot_{s_side}_dorsi")
            if jt >= 0:
                q0[int(model.jnt_qposadr[jt])] = 1.30
            if ja >= 0:
                q0[int(model.jnt_qposadr[ja])] = -0.24
            if jtw >= 0:
                q0[int(model.jnt_qposadr[jtw])] = 0.0
            if jc >= 0:
                q0[int(model.jnt_qposadr[jc])] = 0.85
            if jf >= 0:
                q0[int(model.jnt_qposadr[jf])] = 0.55
        q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - np.array([0.0, pel_rest_y, 0.0])
    else:
        q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - np.array([0.0, pel_rest_y, 0.0])
        if anim_id == "dragon_flag":
            R_df = Rotation.from_euler("x", -85.0, degrees=True).as_matrix()
            q0[root_qadr + 3:root_qadr + 7] = quat_xyzw_to_wxyz(Rotation.from_matrix(R_df).as_quat())
            q0[root_qadr:root_qadr + 3] = T["pelvis"][0] - R_df @ np.array([0.0, pel_rest_y, 0.0])
            for s_side in ("l", "r"):
                jt = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"thigh_{s_side}_flex")
                jc = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"calf_{s_side}_flex")
                ju = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"upperarm_{s_side}_flex")
                ja = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"upperarm_{s_side}_abd")
                jl = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"lowerarm_{s_side}_flex")
                if jt >= 0:
                    q0[int(model.jnt_qposadr[jt])] = 1.10
                if jc >= 0:
                    q0[int(model.jnt_qposadr[jc])] = 1.10
                if ju >= 0:
                    q0[int(model.jnt_qposadr[ju])] = 2.10
                if ja >= 0:
                    q0[int(model.jnt_qposadr[ja])] = 0.50
                if jl >= 0:
                    q0[int(model.jnt_qposadr[jl])] = 0.75
        elif anim_id == "donkey_calf_raise":
            for s_side in ("l", "r"):
                jt = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"thigh_{s_side}_flex")
                ju = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"upperarm_{s_side}_flex")
                if jt >= 0:
                    q0[int(model.jnt_qposadr[jt])] = 1.40
                if ju >= 0:
                    q0[int(model.jnt_qposadr[ju])] = 1.40
        elif anim_id == "step_up":
            jt = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "thigh_l_flex")
            jc = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "calf_l_flex")
            if jt >= 0:
                q0[int(model.jnt_qposadr[jt])] = 0.75
            if jc >= 0:
                q0[int(model.jnt_qposadr[jc])] = 0.75

    # Preset static fixture DOFs on elevated flatBench, upright inclineBench, inclined treadmill
    for bnd in exercise_spec.get("equipmentBindings", []):
        if bnd.get("stationId") == "flatBench" and bnd.get("mode") == "elevated":
            jf = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "flatBench_riser_y")
            if jf >= 0:
                q0[int(model.jnt_qposadr[jf])] = 0.24
        if bnd.get("stationId") == "inclineBench" and bnd.get("mode") == "upright":
            ji = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "ib_backrest_hinge")
            if ji >= 0:
                q0[int(model.jnt_qposadr[ji])] = 0.72
    if anim_id == "incline_treadmill_walk":
        jtm = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "tm_incline_pitch")
        if jtm >= 0:
            q0[int(model.jnt_qposadr[jtm])] = -0.10
    j_bb_f = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "barbell_free")
    if j_bb_f >= 0:
        qa_bb = int(model.jnt_qposadr[j_bb_f])
        q0[qa_bb:qa_bb + 3] = 0.5 * (T["wrist_l"][0] + T["wrist_r"][0])
    if anim_id in ("back_squat", "box_squat", "barbell_good_morning"):
        for s_side in ("l", "r"):
            ja = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"upperarm_{s_side}_abd")
            jf = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"upperarm_{s_side}_flex")
            jtw = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"upperarm_{s_side}_twist")
            jl = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"lowerarm_{s_side}_flex")
            if ja >= 0:
                q0[int(model.jnt_qposadr[ja])] = 0.85
            if jf >= 0:
                q0[int(model.jnt_qposadr[jf])] = -0.25
            if jtw >= 0:
                q0[int(model.jnt_qposadr[jtw])] = 0.0
            if jl >= 0:
                q0[int(model.jnt_qposadr[jl])] = 1.45
    if anim_id == "single_leg_calf_raise":
        jtr = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "thigh_r_flex")
        jta = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "thigh_r_abd")
        jcr = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "calf_r_flex")
        if jtr >= 0:
            q0[int(model.jnt_qposadr[jtr])] = 0.25
        if jta >= 0:
            q0[int(model.jnt_qposadr[jta])] = -0.22
        if jcr >= 0:
            q0[int(model.jnt_qposadr[jcr])] = 1.15
    if anim_id == "nordic_hamstring_curl":
        for s_side in ("l", "r"):
            jth = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"thigh_{s_side}_flex")
            jcf = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"calf_{s_side}_flex")
            jfd = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"foot_{s_side}_dorsi")
            if jth >= 0:
                q0[int(model.jnt_qposadr[jth])] = 0.0
            if jcf >= 0:
                q0[int(model.jnt_qposadr[jcf])] = 1.70
            if jfd >= 0:
                q0[int(model.jnt_qposadr[jfd])] = -0.87
    if anim_id in ("landmine_squat", "landmine_rotation"):
        j_lmp = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "lm_pitch")
        if j_lmp >= 0:
            q0[int(model.jnt_qposadr[j_lmp])] = -0.785
    j_ez_f = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "ezBar_free")
    if j_ez_f >= 0:
        qa_ez = int(model.jnt_qposadr[j_ez_f])
        q0[qa_ez:qa_ez + 3] = 0.5 * (T["wrist_l"][0] + T["wrist_r"][0])
    for sjn, wk in (("dumbbellL_free", "wrist_l"), ("dumbbellR_free", "wrist_r")):
        j_db_f = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, sjn)
        if j_db_f >= 0:
            qa_db = int(model.jnt_qposadr[j_db_f])
            q0[qa_db:qa_db + 3] = T[wk][0]
            if eq_kind == "dumbbell_pullover":
                q0[qa_db + 3:qa_db + 7] = quat_xyzw_to_wxyz(Rotation.from_euler("y", 90.0, degrees=True).as_quat())
            elif anim_id == "overhead_triceps_ext":
                r_ote = Rotation.from_euler("x", -30.0, degrees=True) * Rotation.from_euler("z", 90.0, degrees=True)
                q0[qa_db + 3:qa_db + 7] = quat_xyzw_to_wxyz(r_ote.as_quat())
                for s_side in ("l", "r"):
                    ju = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"upperarm_{s_side}_flex")
                    jl = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"lowerarm_{s_side}_flex")
                    if ju >= 0:
                        q0[int(model.jnt_qposadr[ju])] = 2.55
                    if jl >= 0:
                        q0[int(model.jnt_qposadr[jl])] = 1.45
            elif anim_id == "sumo_squat":
                q0[qa_db + 3:qa_db + 7] = quat_xyzw_to_wxyz(Rotation.from_euler("y", 90.0, degrees=True).as_quat())
            elif anim_id == "jefferson_curl":
                q0[qa_db + 3:qa_db + 7] = quat_xyzw_to_wxyz(Rotation.from_euler("y", 90.0, degrees=True).as_quat())
            elif eq_anchor.get("dbOrientation") != "pronated_horizontal" and eq_kind != "dumbbell_overhead_press" and anim_id != "concentration_curl":
                q0[qa_db + 3:qa_db + 7] = quat_xyzw_to_wxyz(Rotation.from_euler("y", 90.0, degrees=True).as_quat())
    j_tb_f = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "trapBar_free")
    if j_tb_f >= 0:
        qa_tb = int(model.jnt_qposadr[j_tb_f])
        q0[qa_tb:qa_tb + 3] = 0.5 * (T["wrist_l"][0] + T["wrist_r"][0]) - np.array([0.0, 0.085, 0.0])
        for s_side in ("l", "r"):
            ju = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"upperarm_{s_side}_flex")
            jua = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"upperarm_{s_side}_abd")
            jl = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"lowerarm_{s_side}_flex")
            if ju >= 0:
                q0[int(model.jnt_qposadr[ju])] = 0.25
            if jua >= 0:
                q0[int(model.jnt_qposadr[jua])] = -0.45
            if jl >= 0:
                q0[int(model.jnt_qposadr[jl])] = 0.15
    j_mb_f = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "medicineBall_free")
    if j_mb_f >= 0:
        qa_mb = int(model.jnt_qposadr[j_mb_f])
        q0[qa_mb:qa_mb + 3] = 0.5 * (T["wrist_l"][0] + T["wrist_r"][0])
    j_ct_f = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "cableTower_cableAttachmentGrip_free")
    ct_hand_mode = next((b.get("handTargetsFromGripSockets") for b in exercise_spec.get("equipmentBindings", []) if b.get("stationId") == "cableTower"), "both")
    if j_ct_f >= 0:
        qa_ct = int(model.jnt_qposadr[j_ct_f])
        p_ct0 = T["wrist_r"][0] if ct_hand_mode == "R" else (T["wrist_l"][0] if ct_hand_mode == "L" else 0.5 * (T["wrist_l"][0] + T["wrist_r"][0]))
        q0[qa_ct:qa_ct + 3] = p_ct0
        ct_rt = next((b.get("rootTransform", {}) for b in exercise_spec.get("equipmentBindings", []) if b.get("stationId") == "cableTower"), {})
        ct_eu = ct_rt.get("eulerXYZ", [0.0, 0.0, 0.0])
        q0[qa_ct + 3:qa_ct + 7] = quat_xyzw_to_wxyz(Rotation.from_euler("xyz", ct_eu).as_quat())
    j_wp_f = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "weightPlate_free")
    if j_wp_f >= 0:
        qa_wp = int(model.jnt_qposadr[j_wp_f])
        q0[qa_wp:qa_wp + 3] = 0.5 * (T["wrist_l"][0] + T["wrist_r"][0])
    for jsm_n in ("sm_press_cam_l", "sm_press_cam_r"):
        j_sm = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, jsm_n)
        if j_sm >= 0:
            q0[int(model.jnt_qposadr[j_sm])] = -0.50 if eq_anchor.get("mode") == "row" else -0.05
    j_hs = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "hack_sled_slide")
    if j_hs >= 0:
        q0[int(model.jnt_qposadr[j_hs])] = 0.20
    j_lm_p = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "lm_pitch")
    j_lm_y = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "lm_yaw")
    if j_lm_p >= 0:
        q0[int(model.jnt_qposadr[j_lm_p])] = -0.78 if eq_kind == "half_kneeling_landmine" else (-0.75 if anim_id == "landmine_squat" else -0.45)
    if j_lm_y >= 0:
        q0[int(model.jnt_qposadr[j_lm_y])] = -0.06 if eq_kind == "half_kneeling_landmine" else 0.0
    j_smr = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "smith_bar_slide_y")
    if j_smr >= 0:
        q0[int(model.jnt_qposadr[j_smr])] = float(T["wrist_l"][0, 1]) - 1.20
        if not eq_anchor.get("isBench"):
            for s_side in ("l", "r"):
                ju = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"upperarm_{s_side}_flex")
                ja = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"upperarm_{s_side}_abd")
                jl = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"lowerarm_{s_side}_flex")
                if ju >= 0:
                    q0[int(model.jnt_qposadr[ju])] = 0.45
                if ja >= 0:
                    q0[int(model.jnt_qposadr[ja])] = 0.25
                if jl >= 0:
                    q0[int(model.jnt_qposadr[jl])] = 1.40

    if anim_id == "kettlebell_halo":
        j_kb_f = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "kettlebell_free")
        if j_kb_f >= 0:
            qa_kb = int(model.jnt_qposadr[j_kb_f])
            q0[qa_kb:qa_kb + 3] = 0.5 * (T["wrist_l"][0] + T["wrist_r"][0]) + np.array([0.0, 0.050, 0.0])
            q0[qa_kb + 3:qa_kb + 7] = quat_xyzw_to_wxyz(Rotation.from_euler("x", 180.0, degrees=True).as_quat())
    config.update(q0)

    # Build collision limits (18-proxy forbiddenPairs + contactAllowedPairs + equipmentContactAllowedPairs + body vs equipment)
    pair_manifest = load_collision_pairs()
    forbidden_body = [([a], [b]) for a, b in pair_manifest["forbiddenPairs"]]
    contact_allowed_body = [([a], [b]) for a, b in pair_manifest["contactAllowedPairs"]]
    body_proxy_geoms = [
        "col_pelvis", "col_abdomen", "col_thorax", "col_head",
        "col_upperarm_l", "col_upperarm_r", "col_lowerarm_l", "col_lowerarm_r",
        "col_hand_l", "col_hand_r", "col_thigh_l", "col_thigh_r",
        "col_calf_l", "col_calf_r", "col_foot_l", "col_foot_r",
        "col_deltoid_l", "col_deltoid_r",
    ]
    env_pairs_floor = [(["col_foot_l", "col_foot_r"], ["studio_floor"])]
    non_foot_body = [g for g in body_proxy_geoms if g not in ("col_foot_l", "col_foot_r")]
    support_pad_geoms = {
        "mat_slab", "fb_pad", "tm_deck", "ib_seat", "ib_back_pad",
        "dec_pad", "dec_knee_roll", "dec_ankle_roll", "pb_seat", "pb_arm_pad", "plyo_box", "calf_block",
        "lp_seat", "lp_back", "lp_footplate", "pd_seat", "pd_back",
        "lat_pad", "foot_plate_l", "foot_plate_r",
        "sm_seat", "lem_seat", "lem_back", "lem_roller", "lc_roller",
        "hm_seat", "hm_pad_l", "hm_pad_r", "sc_seat", "sc_kneepad", "sc_toeblock",
        "hs_footplate", "hs_backpad", "bike_saddle", "abk_saddle",
        "rw_seat_col", "rw_foot_stretcher", "rc_hip_pads", "rc_footplate", "rc_ankle_roll",
        "cc_arm_l", "cc_arm_r", "cc_back", "sb_sphere", "fr_cyl",
    }
    coupled_grip_geoms = {
        "bb_shaft", "ez_shaft", "dbl_shaft", "dbr_shaft",
        "dbl_head_p", "dbl_head_n", "dbr_head_p", "dbr_head_n",
        "kb_handle", "kbr_handle", "ct_bar_col", "pd_grip_l_col", "pd_grip_r_col",
        "abk_arm_l_col", "abk_arm_r_col", "sm_grip_l", "sm_grip_r", "smr_bar_shaft",
        "rw_bar", "lm_shaft", "ab_axle", "wp_disc", "mb_sphere",
        "pu_top_bar", "dip_l", "dip_r", "ring_l_col", "ring_r_col", "sled_pole_l", "sled_pole_r",
        "jr_h_l", "jr_h_r",
    }
    env_other = [g for g in env_geoms if g != "studio_floor"]
    eq_contact_pairs_raw = pair_manifest.get("equipmentContactAllowedPairs", [])
    eq_contact_set = {(r["bodyGeom"], r["equipGeom"]) for r in eq_contact_pairs_raw if r["equipGeom"] in env_other}
    eq_contact_pairs = [([bg], [eg]) for bg, eg in sorted(eq_contact_set)]

    db_head_geoms = [g for g in env_other if g in ("dbl_head_p", "dbl_head_n", "dbr_head_p", "dbr_head_n")]
    env_rigid_obstacles = [g for g in env_other if g not in support_pad_geoms and g not in coupled_grip_geoms]
    env_pads = [g for g in env_other if g in support_pad_geoms]

    env_pairs_other: list[tuple[list[str], list[str]]] = [(non_foot_body, ["studio_floor"])]
    env_pairs_pads: list[tuple[list[str], list[str]]] = []
    for eg in env_pads:
        allowed_b = [bg for bg in body_proxy_geoms if (bg, eg) not in eq_contact_set]
        if allowed_b:
            env_pairs_pads.append((allowed_b, [eg]))
    if db_head_geoms:
        env_pairs_other.append(([g for g in body_proxy_geoms if g not in ("col_hand_l", "col_hand_r")], db_head_geoms))
    for eg in env_rigid_obstacles:
        allowed_b = [bg for bg in body_proxy_geoms if (bg, eg) not in eq_contact_set and not (eg.startswith("trap_plate_") and bg in ("col_hand_l", "col_hand_r"))]
        if allowed_b:
            env_pairs_other.append((allowed_b, [eg]))

    col_body_limit = mink.CollisionAvoidanceLimit(
        model,
        geom_pairs=forbidden_body,
        gain=0.85,
        minimum_distance_from_collisions=0.008,
        collision_detection_distance=0.045,
        bound_relaxation=0.0,
    )
    col_contact_limit = mink.CollisionAvoidanceLimit(
        model,
        geom_pairs=contact_allowed_body,
        gain=0.92,
        minimum_distance_from_collisions=-0.008 if stance_sched == "sled_45_leg_press" else -0.004,
        collision_detection_distance=0.035,
        bound_relaxation=0.0,
    )
    col_env_limit = mink.CollisionAvoidanceLimit(
        model,
        geom_pairs=env_pairs_other,
        gain=0.88,
        minimum_distance_from_collisions=0.005,
        collision_detection_distance=0.06,
        bound_relaxation=1e-3,
    )
    col_floor_limit = mink.CollisionAvoidanceLimit(
        model,
        geom_pairs=env_pairs_floor,
        gain=0.90,
        minimum_distance_from_collisions=0.004,
        collision_detection_distance=0.04,
        bound_relaxation=0.0,
    )
    rom_limit = mink.ConfigurationLimit(model, gain=0.95)
    limits: list[mink.Limit] = [rom_limit, col_body_limit, col_contact_limit, col_env_limit, col_floor_limit]
    if env_pairs_pads:
        col_pad_limit = mink.CollisionAvoidanceLimit(
            model,
            geom_pairs=env_pairs_pads,
            gain=0.88,
            minimum_distance_from_collisions=-0.008,
            collision_detection_distance=0.045,
            bound_relaxation=5e-3,
        )
        limits.append(col_pad_limit)
    if eq_contact_pairs:
        col_eq_contact_limit = mink.CollisionAvoidanceLimit(
            model,
            geom_pairs=eq_contact_pairs,
            gain=0.90,
            minimum_distance_from_collisions=-0.0085,
            collision_detection_distance=0.035,
            bound_relaxation=0.002,
        )
        limits.append(col_eq_contact_limit)

    # Posture regularization (heavier on fingers, wrists, neck, twist, scapula; zero on all freejoints!)
    posture_cost = np.full(model.nv, 0.14, dtype=np.float64)
    for j in range(model.njnt):
        jname = mujoco.mj_id2name(model, mujoco.mjtObj.mjOBJ_JOINT, j) or ""
        va = int(model.jnt_dofadr[j])
        if model.jnt_type[j] == mujoco.mjtJoint.mjJNT_FREE:
            posture_cost[va:va + 6] = 0.0
            continue
        if jname.startswith(("bike_crank", "ab_crank", "ab_arm_", "rower_seat", "hip_arm_", "hack_sled", "lem_arm")):
            posture_cost[va:va + 1] = 120.0
            continue
        if jname.startswith(("pec_arm_", "sled_slide", "sm_press_", "leg_curl", "seated_calf", "smith_bar", "lm_pitch", "lm_yaw", "ab_roll", "sled_drive", "ring_pendulum")):
            posture_cost[va:va + 1] = 0.0
            continue
        if jname in ("flatBench_riser_y", "ib_backrest_hinge", "tm_incline_pitch"):
            posture_cost[va:va + 1] = 400.0
            continue
        if any(tok in jname for tok in ("thumb_", "index_", "middle_", "ring_", "pinky_")):
            posture_cost[va:va + 1] = 25.0
        elif sym_mode == "symmetric" and any(jname.endswith(sfx) for sfx in ("_lat", "_twist")) and jname.startswith("spine_"):
            posture_cost[va:va + 1] = 18.0
        elif any(tok in jname for tok in ("_twist", "hand_", "neck_", "head_", "scapula_", "clavicle_", "ball_", "foot_")):
            if stance_sched == "sled_45_leg_press" and (jname.endswith(("_dorsi", "_toe")) or "ball_" in jname):
                posture_cost[va:va + 1] = 0.05
            elif stance_sched == "sled_45_leg_press" and ("foot_" in jname):
                posture_cost[va:va + 1] = 2.0
            elif stance_sched == "cable_footplate" and ("foot_" in jname or "ball_" in jname):
                posture_cost[va:va + 1] = 0.05
            elif (family == "calf_ankle" or anim_id in ("single_leg_calf_raise", "nordic_hamstring_curl")) and jname.endswith("_dorsi"):
                posture_cost[va:va + 1] = 0.05
            elif (family == "calf_ankle" or anim_id == "single_leg_calf_raise") and jname.endswith(("_inv", "_yaw")):
                posture_cost[va:va + 1] = 24.0
            elif eq_kind == "cycling_erg" and any(jname.endswith(s) for s in ("_inv", "_rot", "_twist")):
                posture_cost[va:va + 1] = 32.0
            elif eq_kind == "dumbbell_lateral_raise" and ("_twist" in jname or "hand_" in jname):
                posture_cost[va:va + 1] = 0.35
            elif ("hand_" in jname) and anim_id == "trap_bar_deadlift":
                posture_cost[va:va + 1] = 8.0
            elif ("foot_" in jname) and anim_id in ("ski_erg", "jefferson_curl", "step_up", "bulgarian_split_squat", "lunge", "reverse_lunge", "curtsy_lunge", "back_squat", "box_squat", "sumo_squat", "trap_bar_deadlift"):
                posture_cost[va:va + 1] = 24.0
            elif jname.endswith("_dev") and anim_id in ("preacher_curl", "landmine_rotation"):
                posture_cost[va:va + 1] = 4.0 if anim_id == "preacher_curl" else 16.0
            else:
                posture_cost[va:va + 1] = 2.6

    has_coupled_grip = any(s in stations for s in (
        "barbell", "ezBar", "trapBar", "dumbbellL", "dumbbellR", "kettlebell",
        "pecDeck", "cableTower", "seatedMachine", "pullupRig",
        "dipBars", "captainsChair", "gymRings", "bike", "assaultBike", "rower",
        "abWheel", "medicineBall", "weightPlate", "prowlerSled", "landmine", "jumpRope",
    )) or ("smithRack" in stations and not eq_anchor.get("isLeaning"))
    hand_frame = "grip_socket" if has_coupled_grip else "hand"

    use_sym_bp_ori = (
        (
            sym_mode == "symmetric"
            and (
                stance_sched in ("multi_stage_complex_floor", "cable_footplate", "bench_supine_press", "bench_decline_hooked", "mat_horizontal", "hanging_bar", "seated_feet_planted", "bench_prone_elevated", "bench_prone_incline", "roman_chair", "inverted_row", "plank_both")
                or eq_kind in ("renegade_row", "seated_bench_isolation", "standing_barbell_motion", "standing_dumbbell_iso", "standing_cable_arm", "plate_raise_hold", "handstand_push_up", "lying_leg_curl", "seated_calf", "leg_ext_machine")
                or (eq_kind == "dumbbell_overhead_press" and eq_anchor.get("seated"))
                or eq_kind == "hip_machine"
                or (eq_kind == "smith_rack" and not eq_anchor.get("isBench"))
                or anim_id in ("nordic_hamstring_curl", "barbell_thruster", "landmine_squat", "back_squat", "box_squat", "donkey_calf_raise", "step_up", "thoracic_foam_roll", "captains_chair_leg_raise", "hip_thrust", "barbell_good_morning", "power_clean")
            )
        )
        or eq_kind in ("cycling_erg", "rowing_erg")
        or anim_id in ("cable_front_raise", "cable_woodchopper_high_low", "pallof_press", "single_leg_calf_raise", "donkey_calf_raise", "trap_bar_deadlift", "tibialis_raise", "cable_pull_through", "landmine_rotation", "kettlebell_halo")
    ) and "side_plank" not in anim_id and "copenhagen" not in anim_id and anim_id not in ("concentration_curl", "triceps_kickback")
    pel_ori_cost = 24.0 if anim_id in ("donkey_calf_raise",) else (20.0 if (eq_kind in ("renegade_row", "half_kneeling_landmine") or anim_id in ("dragon_flag", "cable_woodchopper_high_low", "pallof_press", "single_leg_calf_raise", "trap_bar_deadlift", "cable_pull_through", "landmine_rotation", "kettlebell_halo")) else (16.0 if eq_kind == "cycling_erg" else (400.0 if stance_sched == "sled_45_leg_press" else (18.0 if eq_kind == "hack_squat" else (12.0 if (use_sym_bp_ori or anim_id == "hanging_windshield_wiper") else 0.0)))))
    thor_ori_cost = 18.0 if anim_id in ("donkey_calf_raise", "kettlebell_halo", "hanging_windshield_wiper") or eq_kind == "half_kneeling_landmine" else (24.0 if stance_sched == "sled_45_leg_press" else (10.0 if eq_kind == "renegade_row" else (8.0 if ((sym_mode == "symmetric" and (stance_sched in ("multi_stage_complex_floor", "bench_supine_press", "bench_decline_hooked", "hanging_bar", "seated_feet_planted", "bench_prone_elevated", "bench_prone_incline", "roman_chair", "inverted_row") or eq_kind == "seated_calf" or anim_id in ("nordic_hamstring_curl", "barbell_thruster", "back_squat", "box_squat", "donkey_calf_raise", "step_up", "thoracic_foam_roll", "dragon_flag", "stir_the_pot", "landmine_squat", "pallof_press", "trap_bar_deadlift", "tibialis_raise", "cable_pull_through"))) or anim_id in ("cable_woodchopper_high_low", "single_leg_calf_raise", "landmine_rotation")) else 0.0)))
    pel_pos_cost = 60.0 if (eq_kind in ("cycling_erg", "half_kneeling_landmine") or anim_id == "t_bar_row") else (2400.0 if stance_sched == "sled_45_leg_press" else (65.0 if (eq_kind == "dumbbell_overhead_press" and eq_anchor.get("seated")) or (eq_kind == "smith_rack" and not eq_anchor.get("isBench")) or anim_id in ("captains_chair_leg_raise", "wall_angels", "knee_to_wall_ankle", "preacher_curl", "open_book_rotation", "stir_the_pot", "dragon_flag", "donkey_calf_raise", "tibialis_raise") else (48.0 if stance_sched in ("cable_footplate",) or eq_kind in ("seated_machine", "leg_ext_machine", "hip_machine", "hack_squat", "roman_chair", "single_arm_cable", "seated_calf", "lying_leg_curl") or anim_id == "nordic_hamstring_curl" else 14.0)))
    thor_pos_cost = 35.0 if eq_kind == "cycling_erg" else (120.0 if stance_sched == "sled_45_leg_press" else (80.0 if anim_id == "dragon_flag" else (60.0 if (eq_kind == "dumbbell_overhead_press" and eq_anchor.get("seated")) or (eq_kind == "smith_rack" and not eq_anchor.get("isBench")) or eq_kind == "half_kneeling_landmine" or anim_id in ("captains_chair_leg_raise", "wall_angels", "knee_to_wall_ankle", "preacher_curl", "stir_the_pot", "open_book_rotation", "donkey_calf_raise", "tibialis_raise", "kettlebell_halo") else (28.0 if stance_sched == "cable_footplate" or eq_kind in ("single_arm_cable", "seated_calf", "lying_leg_curl", "leg_ext_machine") or anim_id in ("back_squat", "box_squat", "barbell_good_morning") else 12.0))))
    t_pelvis = mink.FrameTask("pelvis", "body", position_cost=pel_pos_cost, orientation_cost=pel_ori_cost, lm_damping=2e-2)
    t_thorax = mink.FrameTask("spine_03", "body", position_cost=thor_pos_cost, orientation_cost=thor_ori_cost, lm_damping=2e-2)
    t_head = mink.FrameTask("head", "body", position_cost=65.0 if anim_id == "kettlebell_halo" else (45.0 if (anim_id == "dragon_flag" or eq_kind == "half_kneeling_landmine") else (30.0 if anim_id in ("stir_the_pot", "swiss_ball_leg_curl", "open_book_rotation", "incline_push_up") else (24.0 if (anim_id in ("wall_angels", "knee_to_wall_ankle", "barbell_good_morning") or eq_kind == "pullup_bar") else 3.0))), orientation_cost=0.0, lm_damping=2e-2)
    t_hand_cost = 40.0 if anim_id == "trap_bar_deadlift" else (24.0 if anim_id == "lateral_lunge" else (18.0 if anim_id == "overhead_triceps_ext" else (14.0 if anim_id in ("preacher_curl",) else (26.0 if anim_id in ("back_squat", "box_squat", "rack_pull") else (4.0 if anim_id in ("sumo_squat", "kettlebell_halo", "ski_erg", "medicine_ball_slam") else (6.0 if ("pecDeck" in stations or "seatedMachine" in stations) else (12.0 if (eq_kind == "renegade_row" or anim_id in ("jefferson_curl", "donkey_calf_raise")) else (40.0 if anim_id == "dragon_flag" else (32.0 if stance_sched == "plank_both" else (26.0 if stance_sched in ("bench_decline_hooked", "bench_supine_press") or anim_id in ("step_up", "landmine_squat", "barbell_thruster", "single_leg_calf_raise", "stir_the_pot", "leg_press", "hip_thrust", "power_clean") else (8.0 if anim_id == "barbell_good_morning" else (2.0 if (family == "hip_hinge" and "barbell" in stations) else (4.0 if any(s in stations for s in ("barbell", "dumbbellL", "dumbbellR")) else 12.0)))))))))))))
    t_hand_l = mink.FrameTask(f"{hand_frame}_l", "site" if has_coupled_grip else "body", position_cost=t_hand_cost, orientation_cost=0.0, lm_damping=2e-2)
    t_hand_r = mink.FrameTask(f"{hand_frame}_r", "site" if has_coupled_grip else "body", position_cost=t_hand_cost, orientation_cost=0.0, lm_damping=2e-2)
    elb_cost = 60.0 if anim_id == "captains_chair_leg_raise" else (45.0 if anim_id == "preacher_curl" else (24.0 if anim_id in ("overhead_triceps_ext", "wall_angels", "thoracic_foam_roll", "stir_the_pot", "cable_woodchopper_high_low", "smith_machine_squat") else (8.0 if anim_id in ("trap_bar_deadlift", "hip_thrust", "power_clean", "barbell_good_morning") else (1.0 if anim_id in ("back_squat", "box_squat") else (6.0 if stance_sched in ("bench_supine_press", "bench_decline_hooked") else (0.5 if (family == "hip_hinge" and "barbell" in stations) else 3.0))))))
    t_elb_l = mink.FrameTask("lowerarm_l", "body", position_cost=elb_cost, orientation_cost=0.0, lm_damping=2e-2)
    t_elb_r = mink.FrameTask("lowerarm_r", "body", position_cost=elb_cost, orientation_cost=0.0, lm_damping=2e-2)
    kne_cost = 65.0 if anim_id == "dragon_flag" else (220.0 if anim_id == "nordic_hamstring_curl" else (42.0 if (stance_sched == "cable_footplate" or eq_kind in ("hip_machine", "lying_leg_curl") or anim_id in ("banded_clamshell", "knee_to_wall_ankle", "kettlebell_windmill")) else (28.0 if stance_sched == "hanging_bar" else (18.0 if anim_id in ("incline_y_raise", "spider_curl", "single_leg_calf_raise") else (8.0 if eq_kind == "cycling_erg" else 3.5)))))
    t_kne_l = mink.FrameTask("calf_l", "body", position_cost=kne_cost, orientation_cost=0.0, lm_damping=2e-2)
    t_kne_r = mink.FrameTask("calf_r", "body", position_cost=kne_cost, orientation_cost=0.0, lm_damping=2e-2)
    _heel_075_anims = ("tibialis_raise", "sumo_squat", "lunge", "reverse_lunge", "curtsy_lunge", "lateral_lunge", "single_leg_rdl", "landmine_rotation", "landmine_squat", "farmer_carry", "suitcase_carry", "step_up", "ski_erg", "medicine_ball_slam", "back_squat", "box_squat", "trap_bar_deadlift", "cable_woodchopper_high_low", "pallof_press", "cable_pull_through", "overhead_triceps_ext", "jefferson_curl", "kettlebell_halo", "kettlebell_snatch", "kettlebell_swing", "kettlebell_windmill", "hip_thrust", "barbell_good_morning", "power_clean", "meadows_row", "ez_bar_skull_crusher", "rack_pull", "smith_machine_bench_press")
    use_heel_target = stance_sched in ("treadmill_alternating", "sled_45_leg_press", "cable_footplate") or eq_kind == "cycling_erg" or (eq_kind == "smith_rack" and not eq_anchor.get("isBench")) or ("cableTower" in stations and stance_sched == "standing_both") or anim_id in _heel_075_anims
    if anim_id in _heel_075_anims:
        T["ankle_l"][:, 1] -= 0.065
        T["ankle_r"][:, 1] -= 0.065
    elif use_heel_target and stance_sched != "treadmill_alternating" and eq_kind not in ("cycling_erg", "leg_press", "cable_row") and "smithRack" not in stations:
        T["ankle_l"][:, 1] -= 0.030
        T["ankle_r"][:, 1] -= 0.030
    if anim_id == "medicine_ball_slam":
        t_ank_cost = 3600.0
    elif anim_id in ("kettlebell_swing", "kettlebell_windmill", "inverted_row", "rack_pull", "smith_machine_squat", "cable_pull_through", "ski_erg", "lunge", "reverse_lunge", "curtsy_lunge", "lateral_lunge", "conventional_deadlift"):
        t_ank_cost = 2400.0
    elif anim_id == "ez_bar_skull_crusher":
        t_ank_cost = 2400.0
    elif stance_sched == "sled_45_leg_press":
        t_ank_cost = 800.0
    elif stance_sched == "treadmill_alternating":
        t_ank_cost = 450.0
    elif stance_sched == "cable_footplate":
        t_ank_cost = 600.0
    elif stance_sched in ("seated_lat_thigh_pad", "seated_feet_planted", "bench_decline_hooked", "bench_supine_press"):
        t_ank_cost = 1400.0 if stance_sched == "bench_supine_press" else 180.0
    elif eq_kind == "cycling_erg":
        t_ank_cost = 600.0
    elif stance_sched == "floor_lunge_twist":
        t_ank_cost = 40.0
    elif eq_kind in ("goblet_squat", "kettlebell_swing", "dumbbell_overhead_press", "dumbbell_lateral_raise", "hack_squat") or (family == "hip_hinge" and "barbell" in stations):
        t_ank_cost = 260.0 if eq_kind == "kettlebell_swing" else 140.0
    elif stance_sched == "multi_stage_complex_floor" and sym_mode == "asymmetric":
        t_ank_cost = 280.0
    elif stance_sched == "multi_stage_complex_floor" and sym_mode == "symmetric":
        t_ank_cost = 42.0
    elif eq_kind == "smith_rack":
        t_ank_cost = 400.0
    elif anim_id in ("ski_erg", "medicine_ball_slam", "kettlebell_swing", "kettlebell_windmill", "lateral_lunge", "reverse_lunge", "ez_bar_skull_crusher", "single_leg_rdl", "back_squat", "box_squat", "sumo_squat", "trap_bar_deadlift", "lunge", "curtsy_lunge", "step_up", "farmer_carry", "suitcase_carry", "tibialis_raise", "wall_angels", "jefferson_curl", "nordic_hamstring_curl", "landmine_squat", "landmine_rotation", "kettlebell_halo", "kettlebell_snatch", "power_clean", "hip_thrust", "barbell_good_morning", "meadows_row", "t_bar_row", "half_kneeling_landmine_press"):
        t_ank_cost = 600.0 if anim_id == "nordic_hamstring_curl" else (2600.0 if anim_id in ("sumo_squat", "trap_bar_deadlift", "t_bar_row") else (2400.0 if anim_id in ("kettlebell_halo", "kettlebell_snatch", "kettlebell_swing", "kettlebell_windmill", "power_clean", "barbell_good_morning", "half_kneeling_landmine_press", "ski_erg", "medicine_ball_slam", "lateral_lunge", "ez_bar_skull_crusher") else (1400.0 if anim_id in ("farmer_carry", "suitcase_carry", "back_squat", "box_squat") else 850.0)))
    elif stance_sched == "elevated_or_split_stance" or anim_id == "knee_to_wall_ankle":
        t_ank_cost = 320.0
    elif stance_sched in ("standing_both", "plank_both", "seated_feet_planted") or eq_kind == "dumbbell_pullover":
        t_ank_cost = 420.0 if (eq_kind == "dumbbell_pullover" or "cableTower" in stations or anim_id in ("incline_y_raise", "spider_curl", "kettlebell_snatch", "kettlebell_halo", "landmine_rotation") or family in ("single_leg_lunge", "calf_ankle", "hip_hinge", "squat_knee_dominant", "mobility_standing") or eq_kind in ("standing_barbell_motion", "standing_dumbbell_iso", "standing_cable_arm", "plate_raise_hold", "seated_bench_isolation", "kb_overhead_press")) else 180.0
    elif stance_sched == "hanging_bar":
        t_ank_cost = 95.0
    else:
        t_ank_cost = 40.0
    t_ank_l = mink.FrameTask("heel_socket_l" if use_heel_target else "foot_l", "site" if use_heel_target else "body", position_cost=t_ank_cost, orientation_cost=0.0, lm_damping=2e-2)
    t_ank_r = mink.FrameTask("heel_socket_r" if use_heel_target else "foot_r", "site" if use_heel_target else "body", position_cost=t_ank_cost, orientation_cost=0.0, lm_damping=2e-2)
    t_posture = mink.PostureTask(model, cost=posture_cost)
    t_posture.set_target(q0)

    tasks: list[mink.Task] = [
        t_pelvis, t_thorax, t_head, t_hand_l, t_hand_r,
        t_elb_l, t_elb_r, t_kne_l, t_kne_r, t_ank_l, t_ank_r,
        t_posture,
    ]

    # Coupled rigid barbell / dumbbell / kettlebell / machine / cable RelativeFrameTasks
    equip_tasks: list[mink.Task] = []
    t_hand_l_dn: mink.FrameTask | None = None
    t_hand_r_dn: mink.FrameTask | None = None
    R_l_dn_seq: np.ndarray | None = None
    R_r_dn_seq: np.ndarray | None = None
    if "barbell" in stations:
        t_bb_l = mink.RelativeFrameTask("grip_socket_l", "site", "site_bb_grip_l", "site", position_cost=900.0, orientation_cost=0.1)
        t_bb_r = mink.RelativeFrameTask("grip_socket_r", "site", "site_bb_grip_r", "site", position_cost=900.0, orientation_cost=0.1)
        t_bb_l.set_target(mink.SE3.identity())
        t_bb_r.set_target(mink.SE3.identity())
        equip_tasks.extend([t_bb_l, t_bb_r])
        if anim_id in ("back_squat", "box_squat"):
            t_bb_lv = mink.FrameTask("eq_barbell", "body", position_cost=0.0, orientation_cost=12.0)
            t_bb_lv.set_target(mink.SE3.identity())
            equip_tasks.append(t_bb_lv)
        elif anim_id == "barbell_good_morning":
            t_bb_gm = mink.FrameTask("eq_barbell", "body", position_cost=280.0, orientation_cost=12.0)
            t_bb_gm.set_target(mink.SE3.identity())
            equip_tasks.append(t_bb_gm)
    elif "ezBar" in stations:
        t_ez_l = mink.RelativeFrameTask("grip_socket_l", "site", "site_ez_grip_l", "site", position_cost=600.0, orientation_cost=0.0)
        t_ez_r = mink.RelativeFrameTask("grip_socket_r", "site", "site_ez_grip_r", "site", position_cost=600.0, orientation_cost=0.0)
        t_ez_l.set_target(mink.SE3.identity())
        t_ez_r.set_target(mink.SE3.identity())
        equip_tasks.extend([t_ez_l, t_ez_r])
        if anim_id == "ez_bar_skull_crusher":
            t_ez_rot = mink.FrameTask("eq_ezBar", "body", position_cost=0.0, orientation_cost=6.0)
            t_ez_rot.set_target(mink.SE3.from_rotation(mink.SO3.from_matrix(Rotation.from_euler("x", 180.0, degrees=True).as_matrix())))
            equip_tasks.append(t_ez_rot)
        elif anim_id == "preacher_curl":
            t_ez_flat = mink.FrameTask("eq_ezBar", "body", position_cost=0.0, orientation_cost=0.8)
            t_ez_flat.set_target(mink.SE3.identity())
            equip_tasks.append(t_ez_flat)
    elif "trapBar" in stations:
        t_tr_l = mink.RelativeFrameTask("grip_socket_l", "site", "site_trap_grip_l", "site", position_cost=1200.0, orientation_cost=0.0)
        t_tr_r = mink.RelativeFrameTask("grip_socket_r", "site", "site_trap_grip_r", "site", position_cost=1200.0, orientation_cost=0.0)
        t_tr_l.set_target(mink.SE3.from_translation(np.array([-0.010, 0.0, 0.0])))
        t_tr_r.set_target(mink.SE3.from_translation(np.array([0.010, 0.0, 0.0])))
        t_tb_flat = mink.FrameTask("eq_trapBar", "body", position_cost=0.0, orientation_cost=120.0)
        t_tb_flat.set_target(mink.SE3.identity())
        t_tb_hl = mink.FrameTask("hand_l", "body", position_cost=0.0, orientation_cost=45.0)
        t_tb_hr = mink.FrameTask("hand_r", "body", position_cost=0.0, orientation_cost=45.0)
        d_tb0 = mujoco.MjData(model)
        d_tb0.qpos[:] = model.qpos0
        for sd_tb in ("l", "r"):
            for jn_tb, v_tb in ((f"upperarm_{sd_tb}_flex", 0.0), (f"upperarm_{sd_tb}_abd", -0.25), (f"lowerarm_{sd_tb}_flex", 0.15)):
                ji_tb = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, jn_tb)
                if ji_tb >= 0:
                    d_tb0.qpos[int(model.jnt_qposadr[ji_tb])] = v_tb
        mujoco.mj_forward(model, d_tb0)
        R_hl0 = d_tb0.xmat[mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "hand_l")].reshape(3, 3).copy()
        R_hr0 = d_tb0.xmat[mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "hand_r")].reshape(3, 3).copy()
        R_al_l, _ = Rotation.align_vectors([[0.0, -1.0, 0.0]], [R_hl0[:, 1]])
        R_al_r, _ = Rotation.align_vectors([[0.0, -1.0, 0.0]], [R_hr0[:, 1]])
        t_tb_hl.set_target(mink.SE3.from_rotation(mink.SO3.from_matrix(R_al_l.as_matrix() @ R_hl0)))
        t_tb_hr.set_target(mink.SE3.from_rotation(mink.SO3.from_matrix(R_al_r.as_matrix() @ R_hr0)))
        equip_tasks.extend([t_tr_l, t_tr_r, t_tb_flat, t_tb_hl, t_tb_hr])
    elif "smithRack" in stations and not eq_anchor.get("isLeaning"):
        sr_rt = next((b.get("rootTransform", {}) for b in exercise_spec.get("equipmentBindings", []) if b.get("stationId") == "smithRack"), {})
        sr_flip = Rotation.from_euler("xyz", sr_rt.get("eulerXYZ", [0.0, 0.0, 0.0])).as_matrix()[0, 0] < 0.0
        es_l, es_r = ("site_smith_r", "site_smith_l") if sr_flip else ("site_smith_l", "site_smith_r")
        t_smr_l = mink.RelativeFrameTask("grip_socket_l", "site", es_l, "site", position_cost=1200.0, orientation_cost=0.0)
        t_smr_r = mink.RelativeFrameTask("grip_socket_r", "site", es_r, "site", position_cost=1200.0, orientation_cost=0.0)
        t_smr_l.set_target(mink.SE3.identity())
        t_smr_r.set_target(mink.SE3.identity())
        equip_tasks.extend([t_smr_l, t_smr_r])
    elif "seatedMachine" in stations:
        t_sm_l = mink.RelativeFrameTask("grip_socket_l", "site", "site_sm_l", "site", position_cost=450.0, orientation_cost=0.0)
        t_sm_r = mink.RelativeFrameTask("grip_socket_r", "site", "site_sm_r", "site", position_cost=450.0, orientation_cost=0.0)
        t_sm_l.set_target(mink.SE3.identity())
        t_sm_r.set_target(mink.SE3.identity())
        equip_tasks.extend([t_sm_l, t_sm_r])
    elif "bike" in stations:
        for gs, es in (("grip_socket_l", "site_bike_bar_l"), ("grip_socket_r", "site_bike_bar_r")):
            tb = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=180.0, orientation_cost=0.0)
            tb.set_target(mink.SE3.identity())
            equip_tasks.append(tb)
    elif "assaultBike" in stations:
        for gs, es in (("grip_socket_l", "site_abk_handle_l"), ("grip_socket_r", "site_abk_handle_r")):
            tb = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=180.0, orientation_cost=0.0)
            tb.set_target(mink.SE3.identity())
            equip_tasks.append(tb)
    elif "rower" in stations:
        for gs, es in (("grip_socket_l", "site_rw_handle_l"), ("grip_socket_r", "site_rw_handle_r")):
            tb = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=450.0, orientation_cost=0.0)
            tb.set_target(mink.SE3.identity())
            equip_tasks.append(tb)
    elif "jumpRope" in stations:
        for gs, es in (("grip_socket_l", "site_jr_l"), ("grip_socket_r", "site_jr_r")):
            tb = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=450.0, orientation_cost=0.0)
            tb.set_target(mink.SE3.identity())
            equip_tasks.append(tb)
    elif "pullupRig" in stations:
        sl_n, sr_n = ("site_pu_horn_l", "site_pu_horn_r") if "neutral" in anim_id else ("site_pu_main_l", "site_pu_main_r")
        for gs, es in (("grip_socket_l", sl_n), ("grip_socket_r", sr_n)):
            tp = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=400.0, orientation_cost=0.0)
            tp.set_target(mink.SE3.identity())
            equip_tasks.append(tp)
    elif "dipBars" in stations:
        for gs, es in (("grip_socket_l", "site_dip_l"), ("grip_socket_r", "site_dip_r")):
            tp = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=400.0, orientation_cost=0.0)
            tp.set_target(mink.SE3.identity())
            equip_tasks.append(tp)
    elif "captainsChair" in stations:
        for gs, es in (("grip_socket_l", "site_cc_grip_l"), ("grip_socket_r", "site_cc_grip_r")):
            tp = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=300.0, orientation_cost=0.0)
            tp.set_target(mink.SE3.identity())
            equip_tasks.append(tp)
    elif "gymRings" in stations and anim_id != "trx_body_saw":
        for gs, es in (("grip_socket_l", "site_ring_grip_l"), ("grip_socket_r", "site_ring_grip_r")):
            tp = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=260.0, orientation_cost=0.0)
            tp.set_target(mink.SE3.identity())
            equip_tasks.append(tp)
    elif "abWheel" in stations:
        for gs, es in (("grip_socket_l", "site_ab_l"), ("grip_socket_r", "site_ab_r")):
            tp = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=400.0, orientation_cost=0.0)
            tp.set_target(mink.SE3.identity())
            equip_tasks.append(tp)
        # Keep both palms pronated down (-Y) and fingers forward/slightly-up (+Z, +0.15Y) so fingertips stay high above mat_slab
        R_ab_both = np.column_stack([[1.0, 0.0, 0.0], [0.0, 0.15, 0.988686], [0.0, -0.988686, 0.15]])
        for h_n in ("hand_l", "hand_r"):
            th_ab = mink.FrameTask(h_n, "body", position_cost=0.0, orientation_cost=4.0)
            th_ab.set_target(mink.SE3.from_rotation(mink.SO3.from_matrix(R_ab_both)))
            equip_tasks.append(th_ab)
    elif "weightPlate" in stations:
        for gs, es in (("grip_socket_l", "site_wp_l"), ("grip_socket_r", "site_wp_r")):
            tp = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=400.0, orientation_cost=0.0)
            tp.set_target(mink.SE3.identity())
            equip_tasks.append(tp)
        if eq_kind == "svend_press":
            t_wp_flat = mink.FrameTask("eq_weightPlate", "body", position_cost=0.0, orientation_cost=12.0)
            t_wp_flat.set_target(mink.SE3.identity())
            equip_tasks.append(t_wp_flat)
        elif eq_kind == "plate_raise_hold":
            t_wp_vert = mink.FrameTask("eq_weightPlate", "body", position_cost=0.0, orientation_cost=12.0)
            t_wp_vert.set_target(mink.SE3.identity())
            equip_tasks.append(t_wp_vert)
    elif "medicineBall" in stations:
        for gs, es in (("grip_socket_l", "site_mb_l"), ("grip_socket_r", "site_mb_r")):
            tp = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=400.0, orientation_cost=0.0)
            tp.set_target(mink.SE3.identity())
            equip_tasks.append(tp)
    elif "prowlerSled" in stations:
        for gs, es in (("grip_socket_l", "site_sled_l"), ("grip_socket_r", "site_sled_r")):
            tp = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=400.0, orientation_cost=0.0)
            tp.set_target(mink.SE3.identity())
            equip_tasks.append(tp)
    elif "dumbbellL" in stations and "dumbbellR" not in stations:
        t_dl = mink.RelativeFrameTask("grip_socket_l", "site", "site_db_l_grip", "site", position_cost=900.0, orientation_cost=0.0 if eq_kind == "dumbbell_pullover" or anim_id == "overhead_triceps_ext" else 0.25)
        t_dl.set_target(mink.SE3.identity())
        equip_tasks.append(t_dl)
        if eq_kind == "dumbbell_pullover":
            t_db_vert = mink.FrameTask("eq_dumbbellL", "body", position_cost=0.0, orientation_cost=12.0)
            t_db_vert.set_target(mink.SE3.from_rotation(mink.SO3.from_matrix(Rotation.from_euler("y", 90.0, degrees=True).as_matrix())))
            t_dr_po = mink.RelativeFrameTask("grip_socket_r", "site", "site_db_l_grip", "site", position_cost=350.0, orientation_cost=0.0)
            t_dr_po.set_target(mink.SE3.from_translation(np.array([0.0, 0.0, -0.055])))
            equip_tasks.extend([t_db_vert, t_dr_po])
        elif anim_id == "overhead_triceps_ext":
            r_ote = Rotation.from_euler("x", 3.0, degrees=True) * Rotation.from_euler("z", 90.0, degrees=True)
            t_dl.set_target(mink.SE3.identity())
            t_db_vert = mink.FrameTask("eq_dumbbellL", "body", position_cost=0.0, orientation_cost=60.0)
            t_db_vert.set_target(mink.SE3.from_rotation(mink.SO3.from_matrix(r_ote.as_matrix())))
            t_dr_ote = mink.RelativeFrameTask("grip_socket_r", "site", "site_db_l_grip", "site", position_cost=400.0, orientation_cost=0.0)
            t_dr_ote.set_target(mink.SE3.from_translation(np.array([0.062, 0.0, 0.040])))
            equip_tasks.extend([t_db_vert, t_dr_ote])
        elif anim_id == "sumo_squat":
            t_dl.set_target(mink.SE3.from_translation(np.array([0.0, 0.0, 0.040])))
            t_db_vert = mink.FrameTask("eq_dumbbellL", "body", position_cost=0.0, orientation_cost=12.0)
            t_db_vert.set_target(mink.SE3.from_rotation(mink.SO3.from_matrix(Rotation.from_euler("y", 90.0, degrees=True).as_matrix())))
            t_dr_sum = mink.RelativeFrameTask("grip_socket_r", "site", "site_db_l_grip", "site", position_cost=350.0, orientation_cost=0.0)
            t_dr_sum.set_target(mink.SE3.from_translation(np.array([0.0, 0.0, -0.040])))
            equip_tasks.extend([t_db_vert, t_dr_sum])
        elif anim_id == "jefferson_curl":
            t_dl.set_target(mink.SE3.identity())
            t_db_hor = mink.FrameTask("eq_dumbbellL", "body", position_cost=0.0, orientation_cost=10.0)
            t_db_hor.set_target(mink.SE3.from_rotation(mink.SO3.from_matrix(Rotation.from_euler("y", 90.0, degrees=True).as_matrix())))
            t_dr_sum = mink.RelativeFrameTask("grip_socket_r", "site", "site_db_l_grip", "site", position_cost=350.0, orientation_cost=0.0)
            t_dr_sum.set_target(mink.SE3.from_translation(np.array([0.0, 0.0, -0.045])))
            equip_tasks.extend([t_db_hor, t_dr_sum])
    elif "dumbbellR" in stations and "dumbbellL" not in stations:
        _dbr_no_ori = eq_kind in ("renegade_row", "single_arm_bench_row", "dumbbell_lateral_raise") or anim_id in ("concentration_curl", "single_leg_rdl")
        t_dr = mink.RelativeFrameTask("grip_socket_r", "site", "site_db_r_grip", "site", position_cost=600.0, orientation_cost=0.0 if _dbr_no_ori else 0.30)
        if not _dbr_no_ori:
            R_db_n = Rotation.from_euler("y", 90.0, degrees=True).as_matrix()
            t_dr.set_target(mink.SE3.from_rotation_and_translation(mink.SO3.from_matrix(R_db_n), np.zeros(3)))
            t_dbr_stab = mink.FrameTask("eq_dumbbellR", "body", position_cost=0.0, orientation_cost=4.0)
            t_dbr_stab.set_target(mink.SE3.from_rotation(mink.SO3.from_matrix(R_db_n)))
            equip_tasks.append(t_dbr_stab)
        else:
            t_dr.set_target(mink.SE3.identity())
        equip_tasks.append(t_dr)
    elif "dumbbellL" in stations and "dumbbellR" in stations:
        _db_ori_c = 0.0 if eq_kind == "renegade_row" else (0.05 if (eq_kind == "prone_bench_row" or anim_id == "cuban_press") else 0.35)
        _db_pos_c = 900.0 if eq_kind in ("prone_bench_row", "renegade_row") else 600.0
        t_dl = mink.RelativeFrameTask("grip_socket_l", "site", "site_db_l_grip", "site", position_cost=_db_pos_c, orientation_cost=_db_ori_c)
        t_dr = mink.RelativeFrameTask("grip_socket_r", "site", "site_db_r_grip", "site", position_cost=_db_pos_c, orientation_cost=_db_ori_c)
        if eq_anchor.get("dbOrientation") == "pronated_horizontal":
            # Keep pronated palms facing down (-Y_world at top, inward at bottom) and dumbbells horizontal (+-Z_world)
            t_dl.set_target(mink.SE3.identity())
            t_dr.set_target(mink.SE3.identity())
            t_hand_l_dn = mink.FrameTask("hand_l", "body", position_cost=0.0, orientation_cost=2.6)
            t_hand_r_dn = mink.FrameTask("hand_r", "body", position_cost=0.0, orientation_cost=2.6)
            # X_hand = fingers_cross_palm (dumbbell shaft axis along +-Z), Y_hand = fingers, Z_hand = palm normal
            R_l_down = np.column_stack([[0.0, 0.0, -1.0], [0.0, -1.0, 0.0], [-1.0, 0.0, 0.0]])  # det = +1
            R_l_out = np.column_stack([[0.0, 0.0, -1.0], [1.0, 0.0, 0.0], [0.0, -1.0, 0.0]])    # det = +1
            R_r_down = np.column_stack([[0.0, 0.0, 1.0], [0.0, -1.0, 0.0], [1.0, 0.0, 0.0]])    # det = +1
            R_r_out = np.column_stack([[0.0, 0.0, 1.0], [-1.0, 0.0, 0.0], [0.0, -1.0, 0.0]])    # det = +1
            wy_l = T["wrist_l"][:, 1]
            u_abd = _norm_01(wy_l)
            R_l_dn_seq = np.zeros((n_eval, 3, 3), dtype=np.float64)
            R_r_dn_seq = np.zeros((n_eval, 3, 3), dtype=np.float64)
            for idx_r in range(n_eval):
                a_r = float(u_abd[idx_r]) * (0.5 * math.pi)
                # Smooth abduction rotation around +Z (left) and -Z (right)
                R_l_dn_seq[idx_r] = Rotation.from_euler("z", a_r).as_matrix() @ R_l_down
                R_r_dn_seq[idx_r] = Rotation.from_euler("z", -a_r).as_matrix() @ R_r_down
            equip_tasks.extend([t_hand_l_dn, t_hand_r_dn])
        else:
            R_db_neut = Rotation.from_euler("y", 90.0, degrees=True).as_matrix()
            t_dl.set_target(mink.SE3.from_rotation_and_translation(mink.SO3.from_matrix(R_db_neut), np.zeros(3)))
            t_dr.set_target(mink.SE3.from_rotation_and_translation(mink.SO3.from_matrix(R_db_neut), np.zeros(3)))
            if family in ("single_leg_lunge", "hip_hinge", "loaded_carry") or anim_id == "step_up":
                for eq_dbn in ("eq_dumbbellL", "eq_dumbbellR"):
                    t_dbs = mink.FrameTask(eq_dbn, "body", position_cost=0.0, orientation_cost=14.0 if family == "loaded_carry" else 4.5)
                    t_dbs.set_target(mink.SE3.from_rotation(mink.SO3.from_matrix(R_db_neut)))
                    equip_tasks.append(t_dbs)
        equip_tasks.extend([t_dl, t_dr])
        if eq_kind == "renegade_row":
            t_dl_flat = mink.FrameTask("eq_dumbbellL", "body", position_cost=0.0, orientation_cost=6.0)
            t_dl_flat.set_target(mink.SE3.identity())
            equip_tasks.append(t_dl_flat)
    elif "kettlebell" in stations:
        if eq_anchor.get("kbMode") == "upright_goblet_cup":
            # Palms cup upright kettlebell horns cleanly (+-0.088m lateral, ball hangs straight DOWN)
            t_kb_l = mink.RelativeFrameTask("grip_socket_l", "site", "site_kb_grip", "site", position_cost=220.0, orientation_cost=0.0)
            t_kb_r = mink.RelativeFrameTask("grip_socket_r", "site", "site_kb_grip", "site", position_cost=220.0, orientation_cost=0.0)
            t_kb_l.set_target(mink.SE3.from_translation(np.array([0.088, -0.015, 0.012])))
            t_kb_r.set_target(mink.SE3.from_translation(np.array([-0.088, -0.015, 0.012])))
            t_kb_upright = mink.FrameTask("eq_kettlebell", "body", position_cost=0.0, orientation_cost=24.0)
            t_kb_upright.set_target(mink.SE3.identity())
            equip_tasks.extend([t_kb_l, t_kb_r, t_kb_upright])
        elif anim_id == "kettlebell_snatch":
            t_kb_r = mink.RelativeFrameTask("grip_socket_r", "site", "site_kb_grip", "site", position_cost=80.0, orientation_cost=0.8)
            R_sn = Rotation.from_euler("x", -105.0, degrees=True).as_matrix()
            t_kb_r.set_target(mink.SE3.from_rotation_and_translation(mink.SO3.from_matrix(R_sn), np.array([0.0, 0.020, 0.0])))
            equip_tasks.append(t_kb_r)
        elif eq_anchor.get("kbMode") == "ballistic_hike":
            t_kb_l = mink.RelativeFrameTask("grip_socket_l", "site", "site_kb_grip", "site", position_cost=32.0, orientation_cost=0.8)
            t_kb_r = mink.RelativeFrameTask("grip_socket_r", "site", "site_kb_grip", "site", position_cost=32.0, orientation_cost=0.8)
            R_swing = Rotation.from_euler("x", -105.0, degrees=True).as_matrix()
            t_kb_l.set_target(mink.SE3.from_rotation_and_translation(mink.SO3.from_matrix(R_swing), np.array([0.058, 0.020, 0.0])))
            t_kb_r.set_target(mink.SE3.from_rotation_and_translation(mink.SO3.from_matrix(R_swing), np.array([-0.058, 0.020, 0.0])))
            equip_tasks.extend([t_kb_l, t_kb_r])
        elif anim_id == "kettlebell_halo":
            t_kb_l = mink.RelativeFrameTask("grip_socket_l", "site", "site_kb_grip", "site", position_cost=240.0, orientation_cost=0.0)
            t_kb_r = mink.RelativeFrameTask("grip_socket_r", "site", "site_kb_grip", "site", position_cost=240.0, orientation_cost=0.0)
            t_kb_l.set_target(mink.SE3.from_translation(np.array([0.088, 0.015, 0.0])))
            t_kb_r.set_target(mink.SE3.from_translation(np.array([-0.088, 0.015, 0.0])))
            t_kb_halo = mink.FrameTask("eq_kettlebell", "body", position_cost=160.0, orientation_cost=24.0)
            t_kb_halo.set_target(mink.SE3.identity())
            equip_tasks.extend([t_kb_l, t_kb_r, t_kb_halo])
        else:
            t_kb = mink.RelativeFrameTask("grip_socket_r", "site", "site_kb_grip", "site", position_cost=140.0, orientation_cost=4.0)
            r_hand_to_kb = (
                Rotation.from_euler("y", 58.0, degrees=True).as_matrix()
                @ Rotation.from_euler("x", 92.0, degrees=True).as_matrix()
            )
            R_tgu_kb = r_hand_to_kb.T
            t_kb.set_target(mink.SE3.from_rotation_and_translation(mink.SO3.from_matrix(R_tgu_kb), np.array([0.0, 0.068, 0.0])))
            equip_tasks.append(t_kb)
    elif "pecDeck" in stations:
        t_pd_l = mink.RelativeFrameTask("grip_socket_l", "site", "site_pd_l", "site", position_cost=600.0, orientation_cost=0.0)
        t_pd_r = mink.RelativeFrameTask("grip_socket_r", "site", "site_pd_r", "site", position_cost=600.0, orientation_cost=0.0)
        t_pd_l.set_target(mink.SE3.identity())
        t_pd_r.set_target(mink.SE3.identity())
        equip_tasks.extend([t_pd_l, t_pd_r])
    elif "landmine" in stations:
        if eq_kind == "half_kneeling_landmine":
            t_lm_r = mink.RelativeFrameTask("grip_socket_r", "site", "site_lm_tip", "site", position_cost=1800.0, orientation_cost=0.0)
            t_lm_r.set_target(mink.SE3.identity())
            equip_tasks.append(t_lm_r)
        elif anim_id == "meadows_row":
            t_lm_r = mink.RelativeFrameTask("grip_socket_r", "site", "site_lm_tip", "site", position_cost=450.0, orientation_cost=0.0)
            t_lm_r.set_target(mink.SE3.identity())
            equip_tasks.append(t_lm_r)
        elif anim_id == "t_bar_row":
            for gs, es in (("grip_socket_l", "site_lm_tbar_l"), ("grip_socket_r", "site_lm_tbar_r")):
                tl = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=450.0, orientation_cost=0.0)
                tl.set_target(mink.SE3.identity())
                equip_tasks.append(tl)
        else:
            lm_rt = next((b.get("rootTransform", {}) for b in exercise_spec.get("equipmentBindings", []) if b.get("stationId") == "landmine"), {})
            lm_sgn = -1.0 if Rotation.from_euler("xyz", lm_rt.get("eulerXYZ", [0.0, 0.0, 0.0])).as_matrix()[0, 0] < 0.0 else 1.0
            for gs, sx in (("grip_socket_l", lm_sgn * 0.088), ("grip_socket_r", -lm_sgn * 0.088)):
                tl = mink.RelativeFrameTask(gs, "site", "site_lm_tip", "site", position_cost=450.0, orientation_cost=0.0)
                tl.set_target(mink.SE3.from_translation(np.array([sx, 0.0, 0.025])))
                equip_tasks.append(tl)
    elif "legPress" in stations:
        hoff = np.array(eq_anchor.get("heelPlateOffset", [0.0, -0.092, -0.045]), dtype=np.float64)
        d_lp_tmp = mujoco.MjData(model)
        d_lp_tmp.qpos[:] = model.qpos0
        mujoco.mj_forward(model, d_lp_tmp)
        R_lp_plate = d_lp_tmp.site_xmat[mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_lp_foot_l")].reshape(3, 3)
        hoff_local = R_lp_plate.T @ hoff
        t_lp_l = mink.RelativeFrameTask("heel_socket_l", "site", "site_lp_foot_l", "site", position_cost=800.0, orientation_cost=0.0)
        t_lp_r = mink.RelativeFrameTask("heel_socket_r", "site", "site_lp_foot_r", "site", position_cost=800.0, orientation_cost=0.0)
        t_lp_l.set_target(mink.SE3.from_translation(hoff_local))
        t_lp_r.set_target(mink.SE3.from_translation(hoff_local))
        t_lp_hl = mink.RelativeFrameTask("grip_socket_l", "site", "site_lp_handle_l", "site", position_cost=800.0, orientation_cost=0.0)
        t_lp_hr = mink.RelativeFrameTask("grip_socket_r", "site", "site_lp_handle_r", "site", position_cost=800.0, orientation_cost=0.0)
        t_lp_hl.set_target(mink.SE3.identity())
        t_lp_hr.set_target(mink.SE3.identity())
        equip_tasks.extend([t_lp_l, t_lp_r, t_lp_hl, t_lp_hr])
    elif "cableTower" in stations:
        ct_binding = next((b for b in exercise_spec.get("equipmentBindings", []) if b.get("stationId") == "cableTower"), {})
        ct_att = ct_binding.get("cableAttachment", "")
        ct_rt = ct_binding.get("rootTransform", {})
        ct_R = Rotation.from_euler("xyz", ct_rt.get("eulerXYZ", [0.0, 0.0, 0.0])).as_matrix()
        t_ct_frame: mink.FrameTask | None = mink.FrameTask("cableAttachmentGrip", "body", position_cost=8.0, orientation_cost=8.0)
        equip_tasks.append(t_ct_frame)
        if ct_hand_mode == "R":
            t_ct_r = mink.RelativeFrameTask("grip_socket_r", "site", "site_ct_d_handle", "site", position_cost=120.0, orientation_cost=0.0)
            t_ct_r.set_target(mink.SE3.identity())
            equip_tasks.append(t_ct_r)
        elif ct_att in ("cableVGrip", "cableDHandle", "cableRope", "cableHandle"):
            gw_ct = float(eq_anchor.get("gripHalfW", 0.095)) if anim_id in ("cable_row", "wide_grip_cable_row") else (0.13 if anim_id == "straight_arm_pulldown" else (0.12 if anim_id == "face_pull" else (0.10 if anim_id == "overhead_cable_triceps_extension" else (0.085 if ct_att in ("cableVGrip", "cableHandle") else 0.09))))
            t_ct_l = mink.RelativeFrameTask("grip_socket_l", "site", "site_ct_d_handle", "site", position_cost=120.0, orientation_cost=0.0)
            t_ct_r = mink.RelativeFrameTask("grip_socket_r", "site", "site_ct_d_handle", "site", position_cost=120.0, orientation_cost=0.0)
            if ct_att == "cableHandle" and abs(float(ct_R[0, 0])) < 0.2:
                sgn_z = -1.0 if ct_R[0, 2] < 0.0 else 1.0
                t_ct_l.set_target(mink.SE3.from_translation(np.array([0.0, 0.0, sgn_z * gw_ct])))
                t_ct_r.set_target(mink.SE3.from_translation(np.array([0.0, 0.0, -sgn_z * gw_ct])))
            else:
                sgn_ct = -1.0 if ct_R[0, 0] < 0.0 else 1.0
                t_ct_l.set_target(mink.SE3.from_translation(np.array([sgn_ct * gw_ct, 0.0, 0.0])))
                t_ct_r.set_target(mink.SE3.from_translation(np.array([-sgn_ct * gw_ct, 0.0, 0.0])))
            equip_tasks.extend([t_ct_l, t_ct_r])
        else:
            eb_l, eb_r = ("site_ct_bar_r", "site_ct_bar_l") if ct_R[0, 0] < 0.0 else ("site_ct_bar_l", "site_ct_bar_r")
            t_ct_l = mink.RelativeFrameTask("grip_socket_l", "site", eb_l, "site", position_cost=80.0, orientation_cost=0.0)
            t_ct_r = mink.RelativeFrameTask("grip_socket_r", "site", eb_r, "site", position_cost=80.0, orientation_cost=0.0)
            t_ct_l.set_target(mink.SE3.identity())
            t_ct_r.set_target(mink.SE3.identity())
            equip_tasks.extend([t_ct_l, t_ct_r])
        if stance_sched == "cable_footplate":
            # Brace heel cleanly against -Z face of M3b foot_plate_l/r without fighting ankle dorsi limit
            fp_off = np.array(eq_anchor.get("footPlateOffset", [0.055, 0.065, -0.025]), dtype=np.float64)
            t_fp_l = mink.RelativeFrameTask("heel_socket_l", "site", "site_ct_foot_l", "site", position_cost=900.0, orientation_cost=0.0)
            t_fp_r = mink.RelativeFrameTask("heel_socket_r", "site", "site_ct_foot_r", "site", position_cost=900.0, orientation_cost=0.0)
            t_fp_l.set_target(mink.SE3.from_translation(fp_off))
            t_fp_r.set_target(mink.SE3.from_translation(np.array([-fp_off[0], fp_off[1], fp_off[2]])))
            equip_tasks.extend([t_fp_l, t_fp_r])
    else:
        t_ct_frame = None
        ct_R = np.eye(3, dtype=np.float64)
    d_foot0 = mujoco.MjData(model)
    d_foot0.qpos[:] = model.qpos0
    mujoco.mj_forward(model, d_foot0)
    R_foot_l0 = d_foot0.xmat[mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "foot_l")].reshape(3, 3).copy()
    R_foot_r0 = d_foot0.xmat[mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "foot_r")].reshape(3, 3).copy()
    t_foot_l_p: mink.FrameTask | None = None
    t_foot_r_p: mink.FrameTask | None = None
    R_foot_l_seq: np.ndarray | None = None
    R_foot_r_seq: np.ndarray | None = None
    if family == "calf_ankle" or anim_id == "single_leg_calf_raise":
        t_foot_l_p = mink.FrameTask("foot_l", "body", position_cost=0.0, orientation_cost=24.0 if anim_id == "single_leg_calf_raise" else 40.0)
        equip_tasks.append(t_foot_l_p)
        if anim_id != "single_leg_calf_raise":
            t_foot_r_p = mink.FrameTask("foot_r", "body", position_cost=0.0, orientation_cost=40.0)
            equip_tasks.append(t_foot_r_p)
        u_ft = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_out)
        ang_ft = (12.0 * (1.0 - u_ft) - 22.0 * u_ft) if anim_id == "tibialis_raise" else ((-6.0 * (1.0 - u_ft) + 18.0 * u_ft) if anim_id == "seated_calf_raise" else (-6.0 * (1.0 - u_ft) + 34.0 * u_ft))
        R_foot_l_seq = np.array([Rotation.from_euler("x", float(a_f), degrees=True).as_matrix() @ R_foot_l0 for a_f in ang_ft], dtype=np.float64)
        R_foot_r_seq = np.array([Rotation.from_euler("x", float(a_f), degrees=True).as_matrix() @ R_foot_r0 for a_f in ang_ft], dtype=np.float64)
    elif anim_id in ("ski_erg", "medicine_ball_slam", "kettlebell_swing", "kettlebell_windmill", "lateral_lunge", "ez_bar_skull_crusher", "rack_pull", "smith_machine_bench_press", "sumo_squat", "cable_pull_through", "single_leg_rdl", "farmer_carry", "suitcase_carry", "cable_woodchopper_high_low", "pallof_press", "jefferson_curl", "trap_bar_deadlift", "back_squat", "box_squat", "landmine_rotation", "landmine_squat", "overhead_triceps_ext", "step_up", "lunge", "reverse_lunge", "curtsy_lunge", "kettlebell_halo", "kettlebell_snatch", "power_clean", "t_bar_row", "meadows_row", "half_kneeling_landmine_press"):
        _fc_hi = 100.0 if anim_id in ("ski_erg", "medicine_ball_slam", "kettlebell_swing", "kettlebell_windmill", "lateral_lunge", "ez_bar_skull_crusher", "rack_pull", "smith_machine_bench_press") else (45.0 if anim_id in ("sumo_squat", "back_squat", "box_squat", "farmer_carry", "suitcase_carry", "kettlebell_halo", "trap_bar_deadlift") else 14.0)
        t_foot_l_p = mink.FrameTask("foot_l", "body", position_cost=0.0, orientation_cost=_fc_hi)
        equip_tasks.append(t_foot_l_p)
        if anim_id not in ("single_leg_rdl", "step_up", "lunge", "reverse_lunge", "curtsy_lunge", "lateral_lunge", "half_kneeling_landmine_press"):
            t_foot_r_p = mink.FrameTask("foot_r", "body", position_cost=0.0, orientation_cost=_fc_hi)
            equip_tasks.append(t_foot_r_p)
        R_foot_l_seq = np.tile(R_foot_l0, (n_eval, 1, 1))
        R_foot_r_seq = np.tile(R_foot_r0, (n_eval, 1, 1))
        if anim_id in ("reverse_lunge", "lunge", "curtsy_lunge"):
            t_foot_r_p = mink.FrameTask("foot_r", "body", position_cost=0.0, orientation_cost=14.0)
            equip_tasks.append(t_foot_r_p)
            R_foot_r_seq = np.tile(Rotation.from_euler("x", 18.0, degrees=True).as_matrix() @ R_foot_r0, (n_eval, 1, 1))
    elif stance_sched == "sled_45_leg_press":
        t_foot_l_p = mink.FrameTask("foot_l", "body", position_cost=0.0, orientation_cost=35.0)
        t_foot_r_p = mink.FrameTask("foot_r", "body", position_cost=0.0, orientation_cost=35.0)
        equip_tasks.extend([t_foot_l_p, t_foot_r_p])
        R_lp_rot = Rotation.from_euler("x", -138.0, degrees=True).as_matrix()
        R_foot_l_seq = np.tile(R_lp_rot @ R_foot_l0, (n_eval, 1, 1))
        R_foot_r_seq = np.tile(R_lp_rot @ R_foot_r0, (n_eval, 1, 1))
    elif stance_sched == "cable_footplate":
        t_foot_l_p = mink.FrameTask("foot_l", "body", position_cost=0.0, orientation_cost=40.0)
        t_foot_r_p = mink.FrameTask("foot_r", "body", position_cost=0.0, orientation_cost=40.0)
        equip_tasks.extend([t_foot_l_p, t_foot_r_p])
        R_row_f = Rotation.from_euler("x", -74.0, degrees=True).as_matrix()
        R_foot_l_seq = np.tile(R_row_f @ R_foot_l0, (n_eval, 1, 1))
        R_foot_r_seq = np.tile(R_row_f @ R_foot_r0, (n_eval, 1, 1))
    tasks.extend(equip_tasks)

    def set_targets_at(idx: int) -> None:
        if stance_sched == "sled_45_leg_press":
            lp_pdeg = float(eq_anchor.get("pelvisPitchDeg", -42.5))
            rot_lp = Rotation.from_euler("x", lp_pdeg, degrees=True).as_matrix()
            t_pelvis.set_target(mink.SE3.from_rotation_and_translation(mink.SO3.from_matrix(rot_lp), T["pelvis"][idx]))
            t_thorax.set_target(mink.SE3.from_rotation_and_translation(mink.SO3.from_matrix(rot_lp), T["thorax"][idx]))
        elif eq_kind == "hack_squat":
            rot_hs = Rotation.from_euler("x", -37.0, degrees=True).as_matrix()
            t_pelvis.set_target(mink.SE3.from_rotation_and_translation(mink.SO3.from_matrix(rot_hs), T["pelvis"][idx]))
            t_thorax.set_target(mink.SE3.from_translation(T["thorax"][idx]))
        elif use_sym_bp_ori:
            y_bp = T["thorax"][idx] - T["pelvis"][idx]
            y_bp[0] = 0.0
            y_bp = safe_norm(y_bp, np.array([0.0, 1.0, 0.0]))
            x_bp = np.array([-1.0, 0.0, 0.0], dtype=np.float64) if ((eq_kind == "prone_bench_row" and eq_anchor.get("isIncline")) or anim_id in ("incline_y_raise", "spider_curl")) else np.array([1.0, 0.0, 0.0], dtype=np.float64)
            z_bp = safe_norm(np.cross(x_bp, y_bp))
            R_bp = np.column_stack([x_bp, y_bp, z_bp])
            t_pelvis.set_target(mink.SE3.from_rotation_and_translation(mink.SO3.from_matrix(R_bp), T["pelvis"][idx]))
            if thor_ori_cost > 0:
                t_thorax.set_target(mink.SE3.from_rotation_and_translation(mink.SO3.from_matrix(R_bp), T["thorax"][idx]))
            else:
                t_thorax.set_target(mink.SE3.from_translation(T["thorax"][idx]))
        else:
            t_pelvis.set_target(mink.SE3.from_translation(T["pelvis"][idx]))
            t_thorax.set_target(mink.SE3.from_translation(T["thorax"][idx]))
        t_head.set_target(mink.SE3.from_translation(T["head"][idx]))
        t_hand_l.set_target(mink.SE3.from_translation(T["wrist_l"][idx]))
        t_hand_r.set_target(mink.SE3.from_translation(T["wrist_r"][idx]))
        t_elb_l.set_target(mink.SE3.from_translation(T["elbow_l"][idx]))
        t_elb_r.set_target(mink.SE3.from_translation(T["elbow_r"][idx]))
        t_kne_l.set_target(mink.SE3.from_translation(T["knee_l"][idx]))
        t_kne_r.set_target(mink.SE3.from_translation(T["knee_r"][idx]))
        t_ank_l.set_target(mink.SE3.from_translation(T["ankle_l"][idx]))
        t_ank_r.set_target(mink.SE3.from_translation(T["ankle_r"][idx]))
        if t_hand_l_dn is not None and R_l_dn_seq is not None:
            t_hand_l_dn.set_target(mink.SE3.from_rotation(mink.SO3.from_matrix(R_l_dn_seq[idx])))
        if t_hand_r_dn is not None and R_r_dn_seq is not None:
            t_hand_r_dn.set_target(mink.SE3.from_rotation(mink.SO3.from_matrix(R_r_dn_seq[idx])))
        if anim_id == "kettlebell_halo":
            ang_k = 2.0 * math.pi * float(t_out[idx])
            p_kh = 0.5 * (T["wrist_l"][idx] + T["wrist_r"][idx])
            # Aim kb_ball (-Y_kb) strictly radially outward horizontally away from skull/chest
            down_k = safe_norm(np.array([math.sin(ang_k), -0.10, math.cos(ang_k)]))
            up_kb = -down_k
            x_kb = safe_norm(np.array([1.0, 0.0, 0.0]) - float(up_kb[0]) * up_kb, np.array([0.0, 1.0, 0.0]))
            z_kb = safe_norm(np.cross(x_kb, up_kb))
            R_kh = np.column_stack([x_kb, up_kb, z_kb])
            p_kb_origin = p_kh - R_kh @ np.array([0.0, 0.050, 0.0])
            for t_eq_k in equip_tasks:
                if isinstance(t_eq_k, mink.FrameTask) and t_eq_k.frame_name == "eq_kettlebell":
                    t_eq_k.set_target(mink.SE3.from_rotation_and_translation(mink.SO3.from_matrix(R_kh), p_kb_origin))
        if anim_id == "barbell_good_morning":
            p_gm_bar = 0.5 * (T["wrist_l"][idx] + T["wrist_r"][idx])
            for t_eq_b in equip_tasks:
                if isinstance(t_eq_b, mink.FrameTask) and t_eq_b.frame_name == "eq_barbell":
                    t_eq_b.set_target(mink.SE3.from_translation(p_gm_bar))
        if "t_ct_frame" in locals() and t_ct_frame is not None:
            p_ct_t = T["wrist_r"][idx] if ct_hand_mode == "R" else (T["wrist_l"][idx] if ct_hand_mode == "L" else 0.5 * (T["wrist_l"][idx] + T["wrist_r"][idx]))
            t_ct_frame.set_target(mink.SE3.from_rotation_and_translation(mink.SO3.from_matrix(ct_R), p_ct_t))
        if t_foot_l_p is not None and R_foot_l_seq is not None:
            t_foot_l_p.set_target(mink.SE3.from_rotation(mink.SO3.from_matrix(R_foot_l_seq[idx])))
        if t_foot_r_p is not None and R_foot_r_seq is not None:
            t_foot_r_p.set_target(mink.SE3.from_rotation(mink.SO3.from_matrix(R_foot_r_seq[idx])))

    # Pre-resolve forbidden & contact-allowed geom ID pairs for fast push_out_of_collision
    forbidden_gid_pairs: list[tuple[int, int, float]] = []
    for g1_list, g2_list in forbidden_body:
        g1 = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, g1_list[0])
        g2 = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, g2_list[0])
        if g1 >= 0 and g2 >= 0:
            forbidden_gid_pairs.append((g1, g2, 0.0))
    for g1_list, g2_list in contact_allowed_body:
        g1 = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, g1_list[0])
        g2 = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, g2_list[0])
        if g1 >= 0 and g2 >= 0:
            forbidden_gid_pairs.append((g1, g2, -0.004))
    if "legPress" in stations:
        g_ab = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, "col_abdomen")
        g_lb = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, "lp_back")
        if g_ab >= 0 and g_lb >= 0:
            forbidden_gid_pairs.append((g_ab, g_lb, -0.003))
        g_fp = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, "lp_footplate")
        for fn in ("col_foot_l", "col_foot_r"):
            gf = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, fn)
            if gf >= 0 and g_fp >= 0:
                forbidden_gid_pairs.append((gf, g_fp, -0.002))
    if stance_sched == "cable_footplate":
        for fn, pn in (("col_foot_l", "foot_plate_l"), ("col_foot_r", "foot_plate_r")):
            gf = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, fn)
            gp = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, pn)
            if gf >= 0 and gp >= 0:
                forbidden_gid_pairs.append((gf, gp, -0.002))
    if "trapBar" in stations:
        for hn, pn in (("col_hand_l", "trap_plate_l"), ("col_hand_r", "trap_plate_r")):
            gh = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, hn)
            gp = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, pn)
            if gh >= 0 and gp >= 0:
                forbidden_gid_pairs.append((gh, gp, 0.0))

    def push_out_of_collision(max_iters: int = 6, target_dist: float = 0.006) -> None:
        fromto = np.zeros(6, dtype=np.float64)
        normal = np.zeros(3, dtype=np.float64)
        jac1 = np.zeros((3, model.nv), dtype=np.float64)
        jac2 = np.zeros((3, model.nv), dtype=np.float64)
        for _ in range(max_iters):
            moved = False
            data.qpos[:] = config.q
            mujoco.mj_forward(model, data)
            dq_acc = np.zeros(model.nv, dtype=np.float64)
            for g1, g2, base_thr in forbidden_gid_pairs:
                eff_tgt = target_dist if base_thr == 0.0 else base_thr
                d = float(mujoco.mj_geomDistance(model, data, g1, g2, 0.05, fromto))
                if d < eff_tgt:
                    row = compute_contact_normal_jacobian(model, data, g1, g2, fromto, normal, jac1, jac2)
                    outward = 1.0 if d >= 0.0 else -1.0
                    row_j = outward * row
                    row_j[root_vadr:root_vadr + 6] = 0.0
                    nj2 = float(np.dot(row_j, row_j))
                    if nj2 > 1e-8:
                        dq_acc += ((eff_tgt - d) * 0.72 / nj2) * row_j
                        moved = True
            if not moved:
                break
            config.integrate_inplace(dq_acc, 1.0)
            q_tmp = config.q.copy()
            _clamp_joints_to_limits(model, q_tmp)
            _apply_twist_coupling(model, q_tmp)
            config.update(q_tmp)

    _skin_model = None
    _skin_bone_ids: dict[str, int] = {}
    _allow_skin_floor_lift = surf_type == "mat" and not any(
        s in stations for s in ("abWheel", "pullupRig", "dipBars", "captainsChair", "cableTower", "smithRack", "nordicAnchor")
    )
    if _allow_skin_floor_lift:
        from compiler.qa_gate import load_glb_skin_model, evaluate_deformed_skin_vertices
        _skin_model = load_glb_skin_model()
        _skin_bone_ids = {jn: mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, jn) for jn in _skin_model["jointNames"]}

    def lift_above_floor(q_arr: np.ndarray) -> np.ndarray:
        q_out = q_arr.copy()
        _clamp_joints_to_limits(model, q_out)
        _apply_twist_coupling(model, q_out)
        data.qpos[:] = q_out
        mujoco.mj_forward(model, data)
        check_surfs = ["studio_floor"] + [g for g in env_pads if g in ("tm_deck", "mat_slab")]
        min_d = 0.0
        fromto = np.zeros(6, dtype=np.float64)
        for sname in check_surfs:
            sgid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, sname)
            if sgid < 0:
                continue
            pad_margin = 0.003 if sname == "mat_slab" else (0.005 if sname == "studio_floor" else (0.004 if sname == "tm_deck" else 0.0))
            for bg in body_proxy_geoms:
                gid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, bg)
                if gid >= 0:
                    d = float(mujoco.mj_geomDistance(model, data, gid, sgid, 1.0, fromto)) - pad_margin
                    if d < min_d:
                        min_d = d
        if min_d < -0.0005:
            dy_lift = -min_d + 0.0005
            q_out[root_qadr + 1] += dy_lift
            for j_eq in range(model.njnt):
                if model.jnt_type[j_eq] == mujoco.mjtJoint.mjJNT_FREE:
                    qa_eq = int(model.jnt_qposadr[j_eq])
                    if qa_eq != root_qadr:
                        q_out[qa_eq + 1] += dy_lift
            if j_smr_d >= 0 and "smithRack" in stations and not eq_anchor.get("isLeaning"):
                qa_sm = int(model.jnt_qposadr[j_smr_d])
                q_out[qa_sm] = float(np.clip(q_out[qa_sm] + dy_lift, -0.85, 0.85))
        if _skin_model is not None:
            data.qpos[:] = q_out
            mujoco.mj_forward(model, data)
            w_mats: dict[str, np.ndarray] = {}
            for jn, jbid in _skin_bone_ids.items():
                m4 = np.eye(4, dtype=np.float32)
                m4[:3, :3] = data.xmat[jbid].reshape(3, 3)
                m4[:3, 3] = data.xpos[jbid]
                w_mats[jn] = m4
            verts = evaluate_deformed_skin_vertices(_skin_model, w_mats)
            min_v_y = float(np.min(verts[:, 1]))
            target_skin_y = surf_y - 0.0050
            if min_v_y < target_skin_y:
                dy_skin = target_skin_y - min_v_y
                q_out[root_qadr + 1] += dy_skin
                for j_eq in range(model.njnt):
                    if model.jnt_type[j_eq] == mujoco.mjtJoint.mjJNT_FREE:
                        qa_eq = int(model.jnt_qposadr[j_eq])
                        if qa_eq != root_qadr:
                            q_out[qa_eq + 1] += dy_skin
        return q_out

    # Pre-resolve deterministic machine/erg DOFs (crank angle, assault arms, rower seat, hip machine arms)
    j_crank = -1
    for cname_c in ("bike_crank_angle", "ab_crank_angle"):
        jc = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, cname_c)
        if jc >= 0:
            j_crank = int(model.jnt_qposadr[jc])
            break
    j_ab_arm_l = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "ab_arm_l_swing")
    j_ab_arm_r = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "ab_arm_r_swing")
    j_rw_seat = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "rower_seat_slide")
    j_hip_l = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "hip_arm_l_yaw")
    j_hip_r = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "hip_arm_r_yaw")
    j_hack = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "hack_sled_slide")
    j_lem = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "lem_arm_hinge")
    j_smr_d = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "smith_bar_slide_y")
    j_sc_h = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "seated_calf_hinge")
    j_lc_h = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "leg_curl_hinge")
    j_swb = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "swiss_ball_slide_z")
    j_abw = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "ab_roll_z")
    j_frz = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "roller_slide_z")
    j_slz = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "sled_drive_z")
    j_lp_s = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "sled_slide")

    def enforce_coupled_machine_dofs(q_arr: np.ndarray, idx: int) -> None:
        if j_lp_s >= 0 and eq_kind == "leg_press":
            u_lp = 0.5 - 0.5 * math.cos(2.0 * math.pi * (idx / float(n_eval)))
            s_min = float(eq_anchor.get("sledMin", 0.34))
            s_max = float(eq_anchor.get("sledMax", 0.49))
            q_arr[int(model.jnt_qposadr[j_lp_s])] = s_max * (1.0 - u_lp) + s_min * u_lp
        if j_sc_h >= 0:
            u_sc = 0.5 - 0.5 * math.cos(2.0 * math.pi * (idx / float(n_eval)))
            q_arr[int(model.jnt_qposadr[j_sc_h])] = 0.44 + 0.11 * u_sc
        if j_lc_h >= 0:
            u_lc = 0.5 - 0.5 * math.cos(2.0 * math.pi * (idx / float(n_eval)))
            q_arr[int(model.jnt_qposadr[j_lc_h])] = 0.15 + 1.10 * u_lc
        if j_swb >= 0:
            if anim_id == "stir_the_pot":
                q_arr[int(model.jnt_qposadr[j_swb])] = 0.36
            elif anim_id in ("swiss_ball_leg_curl", "swiss_ball_pike"):
                q_arr[int(model.jnt_qposadr[j_swb])] = float(T["ankle_l"][idx, 2]) - 0.56
            else:
                q_arr[int(model.jnt_qposadr[j_swb])] = 0.0
        if j_abw >= 0:
            q_arr[int(model.jnt_qposadr[j_abw])] = float(T["wrist_l"][idx, 2]) + 0.055 - 0.28
        if j_frz >= 0:
            u_fr = 0.5 - 0.5 * math.cos(2.0 * math.pi * (idx / float(n_eval)))
            q_arr[int(model.jnt_qposadr[j_frz])] = 0.22 * u_fr
        if j_slz >= 0:
            q_arr[int(model.jnt_qposadr[j_slz])] = float(T["wrist_l"][idx, 2]) - 0.18
        if j_crank >= 0:
            ang_c = 2.0 * math.pi * (idx / float(n_eval))
            q_arr[j_crank] = ang_c
            if j_ab_arm_l >= 0 and j_ab_arm_r >= 0:
                sw = 0.28 * math.cos(ang_c)
                q_arr[int(model.jnt_qposadr[j_ab_arm_l])] = sw
                q_arr[int(model.jnt_qposadr[j_ab_arm_r])] = -sw
        if j_rw_seat >= 0:
            q_arr[int(model.jnt_qposadr[j_rw_seat])] = float(T["pelvis"][idx, 2]) + 0.20
        if j_hip_l >= 0 and j_hip_r >= 0 and eq_kind == "hip_machine":
            u_h = 0.5 - 0.5 * math.cos(2.0 * math.pi * (idx / float(n_eval)))
            ang0, ang1 = (0.94, 0.16) if eq_anchor.get("isAdduction") else (0.16, 0.94)
            ang_h = ang0 * (1.0 - u_h) + ang1 * u_h
            q_arr[int(model.jnt_qposadr[j_hip_l])] = ang_h
            q_arr[int(model.jnt_qposadr[j_hip_r])] = -ang_h
        if j_hack >= 0 and eq_kind == "hack_squat":
            u_h = 0.5 - 0.5 * math.cos(2.0 * math.pi * (idx / float(n_eval)))
            q_arr[int(model.jnt_qposadr[j_hack])] = 0.20 - 0.55 * u_h
        if j_lem >= 0 and eq_kind == "leg_ext_machine":
            u_h = 0.5 - 0.5 * math.cos(2.0 * math.pi * (idx / float(n_eval)))
            q_arr[int(model.jnt_qposadr[j_lem])] = (-1.25 + 1.15 * u_h) if eq_anchor.get("isCurl") else (-0.10 - 1.15 * u_h)

    dt_ik = 0.16
    q_pass1 = np.zeros((n_eval, model.nq), dtype=np.float64)
    base_sub = 11 if anim_id in ("turkish_get_up", "burpee") else 6
    first_sub = 28 if anim_id == "turkish_get_up" else 16
    for cycle_rep in range(2):
        for i in range(n_eval):
            set_targets_at(i)
            q_pre = config.q.copy()
            enforce_coupled_machine_dofs(q_pre, i)
            config.update(q_pre)
            q_pt = q0.copy()
            enforce_coupled_machine_dofs(q_pt, i)
            t_posture.set_target(q_pt)
            n_sub = first_sub if (cycle_rep == 0 and i == 0) else base_sub
            for _ in range(n_sub):
                push_out_of_collision(max_iters=3, target_dist=0.005)
                vel = mink.solve_ik(config, tasks, dt_ik, solver="daqp", damping=2e-2, limits=limits)
                config.integrate_inplace(vel, dt_ik)
                q_tmp = config.q.copy()
                enforce_coupled_machine_dofs(q_tmp, i)
                _apply_twist_coupling(model, q_tmp)
                config.update(q_tmp)
            push_out_of_collision(max_iters=4, target_dist=0.006)
            if cycle_rep == 1:
                q_pass1[i] = config.q.copy()

    # Pass 2: C2 periodic CubicSpline smoothing on qpos + 4-iter Mink feasibility projection
    # Ensure quaternion hemisphere continuity on root_free (and any equipment freejoints)
    free_qadrs = [
        int(model.jnt_qposadr[j])
        for j in range(model.njnt)
        if model.jnt_type[j] == mujoco.mjtJoint.mjJNT_FREE
    ]
    for qa in free_qadrs:
        for i in range(1, n_eval):
            if np.dot(q_pass1[i, qa + 3:qa + 7], q_pass1[i - 1, qa + 3:qa + 7]) < 0:
                q_pass1[i, qa + 3:qa + 7] *= -1.0

    # For CubicSpline(bc_type='periodic'), q_wrap[-1] must strictly equal q_wrap[0].
    # First smoothly close any freejoint quaternion flip or Pass-1 drift over the last 6 frames so CubicSpline has zero seam kink.
    for qa in free_qadrs:
        if np.dot(q_pass1[0, qa + 3:qa + 7], q_pass1[-1, qa + 3:qa + 7]) < 0:
            q0_q = q_pass1[0, qa + 3:qa + 7].copy()
            for kb, ab in [(n_eval - 4, 0.2), (n_eval - 3, 0.45), (n_eval - 2, 0.7), (n_eval - 1, 0.9)]:
                qb = (1.0 - ab) * q_pass1[kb, qa + 3:qa + 7] + ab * q0_q
                q_pass1[kb, qa + 3:qa + 7] = qb / max(float(np.linalg.norm(qb)), 1e-12)
    if stance_sched not in ("treadmill_alternating", "plank_alternating_drive"):
        q_p1_end_gap = float(np.degrees(np.max(np.abs(q_pass1[0, 7:] - q_pass1[-1, 7:]))))
        q_p1_pos_gap = float(np.linalg.norm(q_pass1[0, root_qadr:root_qadr + 3] - q_pass1[-1, root_qadr:root_qadr + 3]))
        if q_p1_end_gap > 3.5 or q_p1_pos_gap > 0.008:
            for j_s, a_s in enumerate((0.12, 0.28, 0.48, 0.68, 0.84, 0.94)):
                kb = n_eval - 6 + j_s
                q_b1 = (1.0 - a_s) * q_pass1[kb] + a_s * q_pass1[0]
                for qa in free_qadrs:
                    if np.dot(q_pass1[kb, qa + 3:qa + 7], q_pass1[0, qa + 3:qa + 7]) < 0:
                        q_b1[qa + 3:qa + 7] = (1.0 - a_s) * q_pass1[kb, qa + 3:qa + 7] - a_s * q_pass1[0, qa + 3:qa + 7]
                    q_b1[qa + 3:qa + 7] /= max(float(np.linalg.norm(q_b1[qa + 3:qa + 7])), 1e-12)
                q_pass1[kb] = q_b1

    q_wrap = np.vstack([q_pass1, q_pass1[0:1].copy()])
    t_wrap = np.linspace(0.0, 1.0, n_eval + 1, endpoint=True)
    cs = CubicSpline(t_wrap, q_wrap, axis=0, bc_type="periodic")
    q_smooth = cs(t_out)
    for qa in free_qadrs:
        for i in range(n_eval):
            nrm = float(np.linalg.norm(q_smooth[i, qa + 3:qa + 7]))
            q_smooth[i, qa + 3:qa + 7] /= max(nrm, 1e-12)

    reg_cost = np.full(model.nv, 1.8, dtype=np.float64)
    for j in range(model.njnt):
        jname = mujoco.mj_id2name(model, mujoco.mjtObj.mjOBJ_JOINT, j) or ""
        va = int(model.jnt_dofadr[j])
        if model.jnt_type[j] == mujoco.mjtJoint.mjJNT_FREE:
            reg_cost[va:va + 6] = 0.0
        elif jname in ("flatBench_riser_y", "ib_backrest_hinge", "tm_incline_pitch"):
            reg_cost[va:va + 1] = 400.0
        elif jname.startswith(("bike_crank", "ab_crank", "ab_arm_", "rower_seat", "hip_arm_", "hack_sled", "lem_arm")):
            reg_cost[va:va + 1] = 120.0
        elif jname.startswith(("pec_arm_", "sled_slide", "sm_press_", "leg_curl", "seated_calf", "smith_bar", "lm_pitch", "lm_yaw", "ab_roll", "sled_drive", "ring_pendulum")):
            reg_cost[va:va + 1] = 0.0
    t_smooth_reg = mink.PostureTask(model, cost=reg_cost)
    tasks_p2 = [t_pelvis, t_thorax, t_head, t_hand_l, t_hand_r, t_elb_l, t_elb_r, t_kne_l, t_kne_r, t_ank_l, t_ank_r, t_smooth_reg] + equip_tasks

    # Build pure-position equipment-lock projection tasks (preserves solved orientations while eliminating residual grip/foot gap)
    equip_pos_lock_tasks: list[mink.Task] = []
    t_hand_l_dn: mink.FrameTask | None = None
    t_hand_r_dn: mink.FrameTask | None = None
    R_l_dn_seq: np.ndarray | None = None
    R_r_dn_seq: np.ndarray | None = None
    if "barbell" in stations:
        for gs, es in (("grip_socket_l", "site_bb_grip_l"), ("grip_socket_r", "site_bb_grip_r")):
            tl = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=1800.0, orientation_cost=0.0)
            tl.set_target(mink.SE3.identity())
            equip_pos_lock_tasks.append(tl)
    elif "ezBar" in stations:
        for gs, es in (("grip_socket_l", "site_ez_grip_l"), ("grip_socket_r", "site_ez_grip_r")):
            tl = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=1200.0, orientation_cost=0.0)
            tl.set_target(mink.SE3.identity())
            equip_pos_lock_tasks.append(tl)
    elif "trapBar" in stations:
        tl = mink.RelativeFrameTask("grip_socket_l", "site", "site_trap_grip_l", "site", position_cost=2400.0, orientation_cost=0.0)
        tr = mink.RelativeFrameTask("grip_socket_r", "site", "site_trap_grip_r", "site", position_cost=2400.0, orientation_cost=0.0)
        tl.set_target(mink.SE3.from_translation(np.array([-0.010, 0.0, 0.0])))
        tr.set_target(mink.SE3.from_translation(np.array([0.010, 0.0, 0.0])))
        t_tb_flat_lk = mink.FrameTask("eq_trapBar", "body", position_cost=0.0, orientation_cost=240.0)
        t_tb_flat_lk.set_target(mink.SE3.identity())
        equip_pos_lock_tasks.extend([tl, tr, t_tb_flat_lk])
    elif "smithRack" in stations and not eq_anchor.get("isLeaning"):
        for gs, es in (("grip_socket_l", es_l), ("grip_socket_r", es_r)):
            tl = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=4000.0, orientation_cost=0.0)
            tl.set_target(mink.SE3.identity())
            equip_pos_lock_tasks.append(tl)
    elif "seatedMachine" in stations:
        for gs, es in (("grip_socket_l", "site_sm_l"), ("grip_socket_r", "site_sm_r")):
            tl = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=450.0, orientation_cost=0.0)
            tl.set_target(mink.SE3.identity())
            equip_pos_lock_tasks.append(tl)
    elif "bike" in stations:
        for gs, es in (("grip_socket_l", "site_bike_bar_l"), ("grip_socket_r", "site_bike_bar_r")):
            tl = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=180.0, orientation_cost=0.0)
            tl.set_target(mink.SE3.identity())
            equip_pos_lock_tasks.append(tl)
    elif "assaultBike" in stations:
        for gs, es in (("grip_socket_l", "site_abk_handle_l"), ("grip_socket_r", "site_abk_handle_r")):
            tl = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=180.0, orientation_cost=0.0)
            tl.set_target(mink.SE3.identity())
            equip_pos_lock_tasks.append(tl)
    elif "rower" in stations:
        for gs, es in (("grip_socket_l", "site_rw_handle_l"), ("grip_socket_r", "site_rw_handle_r")):
            tl = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=450.0, orientation_cost=0.0)
            tl.set_target(mink.SE3.identity())
            equip_pos_lock_tasks.append(tl)
    elif "jumpRope" in stations:
        for gs, es in (("grip_socket_l", "site_jr_l"), ("grip_socket_r", "site_jr_r")):
            tl = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=450.0, orientation_cost=0.0)
            tl.set_target(mink.SE3.identity())
            equip_pos_lock_tasks.append(tl)
    elif "dumbbellL" in stations and "dumbbellR" in stations:
        for gs, es in (("grip_socket_l", "site_db_l_grip"), ("grip_socket_r", "site_db_r_grip")):
            tl = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=1200.0, orientation_cost=0.0)
            tl.set_target(mink.SE3.identity())
            equip_pos_lock_tasks.append(tl)
    elif "dumbbellL" in stations and "dumbbellR" not in stations:
        tl = mink.RelativeFrameTask("grip_socket_l", "site", "site_db_l_grip", "site", position_cost=1200.0, orientation_cost=0.0)
        tl.set_target(mink.SE3.identity())
        equip_pos_lock_tasks.append(tl)
        if eq_kind == "dumbbell_pullover":
            tr = mink.RelativeFrameTask("grip_socket_r", "site", "site_db_l_grip", "site", position_cost=350.0, orientation_cost=0.0)
            tr.set_target(mink.SE3.from_translation(np.array([0.0, 0.0, -0.055])))
            equip_pos_lock_tasks.append(tr)
        elif anim_id == "overhead_triceps_ext":
            tl.set_target(mink.SE3.identity())
            tr = mink.RelativeFrameTask("grip_socket_r", "site", "site_db_l_grip", "site", position_cost=400.0, orientation_cost=0.0)
            tr.set_target(mink.SE3.from_translation(np.array([0.062, 0.0, 0.040])))
            equip_pos_lock_tasks.append(tr)
        elif anim_id == "sumo_squat":
            tl.set_target(mink.SE3.identity())
        elif anim_id == "jefferson_curl":
            tl.set_target(mink.SE3.identity())
            tr = mink.RelativeFrameTask("grip_socket_r", "site", "site_db_l_grip", "site", position_cost=350.0, orientation_cost=0.0)
            tr.set_target(mink.SE3.from_translation(np.array([0.0, 0.0, -0.045])))
            equip_pos_lock_tasks.append(tr)
    elif "dumbbellR" in stations and "dumbbellL" not in stations:
        tl = mink.RelativeFrameTask("grip_socket_r", "site", "site_db_r_grip", "site", position_cost=1200.0, orientation_cost=0.0)
        tl.set_target(mink.SE3.identity())
        equip_pos_lock_tasks.append(tl)
    elif "abWheel" in stations:
        for gs, es in (("grip_socket_l", "site_ab_l"), ("grip_socket_r", "site_ab_r")):
            tl = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=900.0, orientation_cost=0.0)
            tl.set_target(mink.SE3.identity())
            equip_pos_lock_tasks.append(tl)
    elif "landmine" in stations:
        if eq_kind == "half_kneeling_landmine" or anim_id == "meadows_row":
            tl = mink.RelativeFrameTask("grip_socket_r", "site", "site_lm_tip", "site", position_cost=3500.0, orientation_cost=0.0)
            tl.set_target(mink.SE3.identity())
            equip_pos_lock_tasks.append(tl)
        elif anim_id == "t_bar_row":
            for gs, es in (("grip_socket_l", "site_lm_tbar_l"), ("grip_socket_r", "site_lm_tbar_r")):
                tl = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=1200.0, orientation_cost=0.0)
                tl.set_target(mink.SE3.identity())
                equip_pos_lock_tasks.append(tl)
        else:
            lm_rt = next((b.get("rootTransform", {}) for b in exercise_spec.get("equipmentBindings", []) if b.get("stationId") == "landmine"), {})
            lm_sgn = -1.0 if Rotation.from_euler("xyz", lm_rt.get("eulerXYZ", [0.0, 0.0, 0.0])).as_matrix()[0, 0] < 0.0 else 1.0
            for gs, sx in (("grip_socket_l", lm_sgn * 0.088), ("grip_socket_r", -lm_sgn * 0.088)):
                tl = mink.RelativeFrameTask(gs, "site", "site_lm_tip", "site", position_cost=900.0, orientation_cost=0.0)
                tl.set_target(mink.SE3.from_translation(np.array([sx, 0.0, 0.025])))
                equip_pos_lock_tasks.append(tl)
    elif "legPress" in stations:
        for hs, es in (("heel_socket_l", "site_lp_foot_l"), ("heel_socket_r", "site_lp_foot_r")):
            tl = mink.RelativeFrameTask(hs, "site", es, "site", position_cost=800.0, orientation_cost=0.0)
            tl.set_target(mink.SE3.from_translation(hoff_local))
            equip_pos_lock_tasks.append(tl)
        for gs, es in (("grip_socket_l", "site_lp_handle_l"), ("grip_socket_r", "site_lp_handle_r")):
            tl = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=800.0, orientation_cost=0.0)
            tl.set_target(mink.SE3.identity())
            equip_pos_lock_tasks.append(tl)
    elif "cableTower" in stations:
        if t_ct_frame is not None:
            equip_pos_lock_tasks.append(t_ct_frame)
        ct_att = next((b.get("cableAttachment", "") for b in exercise_spec.get("equipmentBindings", []) if b.get("stationId") == "cableTower"), "")
        if ct_hand_mode == "R":
            tl = mink.RelativeFrameTask("grip_socket_r", "site", "site_ct_d_handle", "site", position_cost=360.0, orientation_cost=0.0)
            tl.set_target(mink.SE3.identity())
            equip_pos_lock_tasks.append(tl)
        elif ct_att in ("cableVGrip", "cableDHandle", "cableRope", "cableHandle"):
            gw_ct = float(eq_anchor.get("gripHalfW", 0.095)) if anim_id in ("cable_row", "wide_grip_cable_row") else (0.13 if anim_id == "straight_arm_pulldown" else (0.12 if anim_id == "face_pull" else (0.10 if anim_id == "overhead_cable_triceps_extension" else (0.085 if ct_att in ("cableVGrip", "cableHandle") else 0.09))))
            if ct_att == "cableHandle" and abs(float(ct_R[0, 0])) < 0.2:
                sgn_z = -1.0 if ct_R[0, 2] < 0.0 else 1.0
                for gs, sz in (("grip_socket_l", sgn_z * gw_ct), ("grip_socket_r", -sgn_z * gw_ct)):
                    tl = mink.RelativeFrameTask(gs, "site", "site_ct_d_handle", "site", position_cost=360.0, orientation_cost=0.0)
                    tl.set_target(mink.SE3.from_translation(np.array([0.0, 0.0, sz])))
                    equip_pos_lock_tasks.append(tl)
            else:
                sgn_ct = -1.0 if ct_R[0, 0] < 0.0 else 1.0
                for gs, sx in (("grip_socket_l", sgn_ct * gw_ct), ("grip_socket_r", -sgn_ct * gw_ct)):
                    tl = mink.RelativeFrameTask(gs, "site", "site_ct_d_handle", "site", position_cost=360.0, orientation_cost=0.0)
                    tl.set_target(mink.SE3.from_translation(np.array([sx, 0.0, 0.0])))
                    equip_pos_lock_tasks.append(tl)
        else:
            for gs, es in (("grip_socket_l", eb_l), ("grip_socket_r", eb_r)):
                tl = mink.RelativeFrameTask(gs, "site", es, "site", position_cost=360.0, orientation_cost=0.0)
                tl.set_target(mink.SE3.identity())
                equip_pos_lock_tasks.append(tl)
        if stance_sched == "cable_footplate":
            fp_off = np.array(eq_anchor.get("footPlateOffset", [0.056, 0.120, -0.025]), dtype=np.float64)
            for hs, es, sgn_x in (("heel_socket_l", "site_ct_foot_l", 1.0), ("heel_socket_r", "site_ct_foot_r", -1.0)):
                tl = mink.RelativeFrameTask(hs, "site", es, "site", position_cost=1200.0, orientation_cost=0.0)
                tl.set_target(mink.SE3.from_translation(np.array([sgn_x * fp_off[0], fp_off[1], fp_off[2]])))
                equip_pos_lock_tasks.append(tl)

    lock_reg_cost = np.full(model.nv, 0.05 if any(s in stations for s in ("abWheel", "landmine")) else 0.8, dtype=np.float64)
    for j in range(model.njnt):
        jname = mujoco.mj_id2name(model, mujoco.mjtObj.mjOBJ_JOINT, j) or ""
        va = int(model.jnt_dofadr[j])
        if model.jnt_type[j] == mujoco.mjtJoint.mjJNT_FREE:
            if jname == "root_free" and (
                any(s in stations for s in ("legPress", "cableTower", "smithRack", "bike", "assaultBike", "abWheel", "landmine"))
                or stance_sched in ("standing_both", "bench_supine_press", "seated_feet_planted", "seated_lat_thigh_pad", "cable_footplate", "mat_horizontal", "plank_both")
            ):
                lock_reg_cost[va:va + 6] = 2400.0 if stance_sched == "sled_45_leg_press" else (15.0 if eq_anchor.get("isRackPull") else (40.0 if anim_id == "medicine_ball_slam" else (600.0 if (
                    any(s in stations for s in ("smithRack", "abWheel"))
                    or anim_id == "t_bar_row"
                    or (stance_sched in ("standing_both", "bench_supine_press", "plank_both", "mat_horizontal") and "landmine" not in stations)
                ) else (200.0 if eq_kind == "half_kneeling_landmine" else (60.0 if "landmine" in stations else (45.0 if "cableTower" in stations else (25.0 if any(s in stations for s in ("bike", "assaultBike")) else 12.0)))))))
            else:
                lock_reg_cost[va:va + 6] = 0.0
        elif jname in ("flatBench_riser_y", "ib_backrest_hinge", "tm_incline_pitch"):
            lock_reg_cost[va:va + 1] = 400.0
        elif jname.startswith("ab_roll"):
            lock_reg_cost[va:va + 1] = 1.0
        elif jname.startswith(("lm_pitch", "lm_yaw")):
            lock_reg_cost[va:va + 1] = 0.5
        elif jname.startswith(("bike_crank", "ab_crank", "ab_arm_", "rower_seat", "hip_arm_", "hack_sled", "lem_arm")):
            lock_reg_cost[va:va + 1] = 120.0
        elif jname.startswith(("pec_arm_", "sled_slide", "sm_press_", "leg_curl", "seated_calf", "smith_bar", "sled_drive", "ring_pendulum")):
            lock_reg_cost[va:va + 1] = 0.0
        elif anim_id == "t_bar_row" and jname.startswith(("thigh_", "calf_", "foot_")):
            lock_reg_cost[va:va + 1] = 250.0
        elif eq_kind == "half_kneeling_landmine" and jname.startswith("foot_"):
            lock_reg_cost[va:va + 1] = 200.0
    t_lock_reg = mink.PostureTask(model, cost=lock_reg_cost)

    def lock_equipment_contacts(q_in: np.ndarray, idx: int | None = None) -> np.ndarray:
        if not equip_pos_lock_tasks and anim_id != "medicine_ball_slam":
            return q_in
        config.update(q_in)
        q_lt = q_in.copy()
        if idx is not None and "abWheel" not in stations:
            enforce_coupled_machine_dofs(q_lt, idx)
        t_lock_reg.set_target(q_lt)
        if anim_id in ("t_bar_row", "half_kneeling_landmine_press") and idx is not None:
            set_targets_at(idx)
            lock_tasks = [t_ank_l, t_ank_r] + equip_pos_lock_tasks + [t_lock_reg]
        elif stance_sched == "sled_45_leg_press" and idx is not None:
            set_targets_at(idx)
            lock_tasks = [t_pelvis, t_thorax, t_ank_l, t_ank_r] + ([t_foot_l_p, t_foot_r_p] if t_foot_l_p is not None and t_foot_r_p is not None else []) + equip_pos_lock_tasks + [t_lock_reg]
        elif stance_sched == "cable_footplate" and idx is not None:
            set_targets_at(idx)
            lock_tasks = [t_pelvis, t_kne_l, t_kne_r, t_ank_l, t_ank_r] + ([t_foot_l_p, t_foot_r_p] if t_foot_l_p is not None and t_foot_r_p is not None else []) + equip_pos_lock_tasks + [t_lock_reg]
        elif eq_anchor.get("isRackPull") and idx is not None:
            set_targets_at(idx)
            lock_tasks = [t_ank_l, t_ank_r] + equip_pos_lock_tasks + [t_lock_reg]
        elif (eq_kind == "cycling_erg" or eq_kind == "dumbbell_pullover" or stance_sched in ("standing_both", "bench_supine_press", "seated_feet_planted", "seated_lat_thigh_pad", "mat_horizontal", "plank_both") or eq_kind in ("standing_barbell_motion", "standing_dumbbell_iso", "standing_cable_arm", "plate_raise_hold", "seated_bench_isolation", "kb_overhead_press")) and not any(s in stations for s in ("abWheel", "landmine")) and idx is not None:
            set_targets_at(idx)
            lock_tasks = [t_pelvis, t_ank_l, t_ank_r] + equip_pos_lock_tasks + [t_lock_reg]
        else:
            lock_tasks = equip_pos_lock_tasks + [t_lock_reg]
        n_lock = 14 if anim_id == "medicine_ball_slam" else (20 if stance_sched == "sled_45_leg_press" else (20 if any(s in stations for s in ("dumbbellL", "dumbbellR", "barbell", "ezBar", "trapBar")) else (28 if any(s in stations for s in ("abWheel", "landmine")) else (24 if "smithRack" in stations else (18 if "cableTower" in stations else (12 if eq_kind == "cycling_erg" else (10 if any(s in stations for s in ("seatedMachine", "bike", "assaultBike", "rower", "jumpRope")) else 4)))))))
        lock_damp = 1e-2 if stance_sched == "sled_45_leg_press" else (2e-3 if any(s in stations for s in ("abWheel", "landmine")) else 1e-3)
        for _ in range(n_lock):
            vel = mink.solve_ik(config, lock_tasks, 0.08, solver="daqp", damping=lock_damp, limits=limits)
            config.integrate_inplace(vel, 0.08)
            q_tmp = config.q.copy()
            if idx is not None and "abWheel" not in stations:
                enforce_coupled_machine_dofs(q_tmp, idx)
            _clamp_joints_to_limits(model, q_tmp)
            _apply_twist_coupling(model, q_tmp)
            config.update(q_tmp)
        q_out_lk = config.q.copy()
        snap_specs: list[tuple[str, list[tuple[str, str]]]] = []
        if "barbell" in stations:
            snap_specs.append(("barbell_free", [("grip_socket_l", "site_bb_grip_l"), ("grip_socket_r", "site_bb_grip_r")]))
        elif "ezBar" in stations:
            snap_specs.append(("ezBar_free", [("grip_socket_l", "site_ez_grip_l"), ("grip_socket_r", "site_ez_grip_r")]))
        elif "trapBar" in stations:
            snap_specs.append(("trapBar_free", [("grip_socket_l", "site_trap_grip_l"), ("grip_socket_r", "site_trap_grip_r")]))
        if "dumbbellL" in stations:
            snap_specs.append(("dumbbellL_free", [("grip_socket_l", "site_db_l_grip")]))
        if "dumbbellR" in stations:
            snap_specs.append(("dumbbellR_free", [("grip_socket_r", "site_db_r_grip")]))
        if snap_specs:
            data.qpos[:] = q_out_lk
            mujoco.mj_forward(model, data)
            for jn_f, pairs_f in snap_specs:
                jf = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, jn_f)
                if jf < 0:
                    continue
                qa_f = int(model.jnt_qposadr[jf])
                deltas = []
                for gs_n, es_n in pairs_f:
                    gs_i = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, gs_n)
                    es_i = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, es_n)
                    if gs_i >= 0 and es_i >= 0:
                        deltas.append(data.site_xpos[gs_i] - data.site_xpos[es_i])
                if deltas:
                    d_avg = np.mean(deltas, axis=0)
                    d_norm = float(np.linalg.norm(d_avg))
                    if 1e-4 < d_norm <= 0.048:
                        q_out_lk[qa_f:qa_f + 3] += d_avg
        if j_smr_d >= 0 and "smithRack" in stations and not eq_anchor.get("isLeaning"):
            data.qpos[:] = q_out_lk
            mujoco.mj_forward(model, data)
            dys = []
            for gs_n, es_n in (("grip_socket_l", "site_smith_l"), ("grip_socket_r", "site_smith_r")):
                gs_i = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, gs_n)
                es_i = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, es_n)
                if gs_i >= 0 and es_i >= 0:
                    dys.append(float(data.site_xpos[gs_i, 1] - data.site_xpos[es_i, 1]))
            if dys:
                qa_sm = int(model.jnt_qposadr[j_smr_d])
                q_out_lk[qa_sm] = float(np.clip(q_out_lk[qa_sm] + np.mean(dys), -0.85, 0.85))
        if j_abw >= 0:
            data.qpos[:] = q_out_lk
            mujoco.mj_forward(model, data)
            gl_i = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "grip_socket_l")
            gr_i = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "grip_socket_r")
            al_i = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_ab_l")
            ar_i = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_ab_r")
            if gl_i >= 0 and gr_i >= 0 and al_i >= 0 and ar_i >= 0:
                dz_ab = 0.5 * ((data.site_xpos[gl_i][2] - data.site_xpos[al_i][2]) + (data.site_xpos[gr_i][2] - data.site_xpos[ar_i][2]))
                q_out_lk[int(model.jnt_qposadr[j_abw])] = float(np.clip(q_out_lk[int(model.jnt_qposadr[j_abw])] + dz_ab, -0.20, 0.80))
        if "landmine" in stations:
            lm_bid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "eq_landmine")
            j_lp = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "lm_pitch")
            j_ly = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "lm_yaw")
            if lm_bid >= 0 and j_lp >= 0 and j_ly >= 0:
                data.qpos[:] = q_out_lk
                mujoco.mj_forward(model, data)
                p_eq = model.body_pos[lm_bid]
                q_eq = model.body_quat[lm_bid]
                R_eq = Rotation.from_quat([q_eq[1], q_eq[2], q_eq[3], q_eq[0]]).as_matrix()
                gl_i = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "grip_socket_l")
                gr_i = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "grip_socket_r")
                if anim_id == "t_bar_row" and gl_i >= 0 and gr_i >= 0:
                    p_tgt = 0.5 * (data.site_xpos[gl_i] + data.site_xpos[gr_i])
                    v_tgt = R_eq.T @ (p_tgt - p_eq) - np.array([0.0, 0.08, -0.78])
                    p_cur = float(q_out_lk[int(model.jnt_qposadr[j_lp])])
                    y_cur = float(q_out_lk[int(model.jnt_qposadr[j_ly])])
                    for _ in range(3):
                        up_off = Rotation.from_euler("x", p_cur).as_matrix() @ (Rotation.from_euler("y", y_cur).as_matrix() @ np.array([0.0, 0.115, 0.0]))
                        v_sh = v_tgt - up_off
                        vn = float(np.linalg.norm(v_sh))
                        if vn > 1e-4:
                            y_cur = float(np.clip(math.asin(float(np.clip(v_sh[0] / vn, -1.0, 1.0))), -1.10, 1.10))
                            p_cur = float(np.clip(math.atan2(-v_sh[1], v_sh[2]), -1.25, 0.05))
                    q_out_lk[int(model.jnt_qposadr[j_ly])] = y_cur
                    q_out_lk[int(model.jnt_qposadr[j_lp])] = p_cur
                elif eq_kind == "half_kneeling_landmine" or anim_id == "meadows_row":
                    if gr_i >= 0:
                        v_sh = R_eq.T @ (data.site_xpos[gr_i] - p_eq) - np.array([0.0, 0.08, -0.78])
                        vn = float(np.linalg.norm(v_sh))
                        if vn > 1e-4:
                            q_out_lk[int(model.jnt_qposadr[j_ly])] = float(np.clip(math.asin(float(np.clip(v_sh[0] / vn, -1.0, 1.0))), -1.10, 1.10))
                            q_out_lk[int(model.jnt_qposadr[j_lp])] = float(np.clip(math.atan2(-v_sh[1], v_sh[2]), -1.25, 0.05))
        return q_out_lk

    n_p2_sub = 14 if equip_tasks else 8
    q_final = np.zeros_like(q_smooth)
    for i in range(n_eval):
        q_s = q_smooth[i].copy()
        enforce_coupled_machine_dofs(q_s, i)
        config.update(q_s)
        push_out_of_collision(max_iters=5, target_dist=0.006)
        q_sr = config.q.copy()
        enforce_coupled_machine_dofs(q_sr, i)
        t_smooth_reg.set_target(q_sr)
        set_targets_at(i)
        for _ in range(n_p2_sub):
            vel = mink.solve_ik(config, tasks_p2, dt_ik * 0.55, solver="daqp", damping=2.5e-2, limits=limits)
            config.integrate_inplace(vel, dt_ik * 0.55)
            q_tmp = config.q.copy()
            enforce_coupled_machine_dofs(q_tmp, i)
            _apply_twist_coupling(model, q_tmp)
            config.update(q_tmp)
        if not equip_tasks:
            push_out_of_collision(max_iters=5, target_dist=0.006)
        q_fin = lift_above_floor(lock_equipment_contacts(config.q, i))
        enforce_coupled_machine_dofs(q_fin, i)
        q_final[i] = q_fin

    # Final wrap-boundary continuity polish
    for qa in free_qadrs:
        for i in range(1, n_eval):
            if np.dot(q_final[i, qa + 3:qa + 7], q_final[i - 1, qa + 3:qa + 7]) < 0:
                q_final[i, qa + 3:qa + 7] *= -1.0
    wrap_deg = float(np.degrees(np.max(np.abs(q_final[0, 7:] - q_final[-1, 7:]))))
    root_dot = min(1.0, abs(float(np.dot(q_final[0, root_qadr + 3:root_qadr + 7], q_final[-1, root_qadr + 3:root_qadr + 7]))))
    wrap_root_deg = float(np.degrees(2.0 * math.acos(root_dot)))
    wrap_deg_all = max(wrap_deg, wrap_root_deg)
    wrap_pos_m = float(np.linalg.norm(q_final[0, root_qadr:root_qadr + 3] - q_final[-1, root_qadr:root_qadr + 3]))
    if (wrap_deg_all > 4.0 or wrap_pos_m > 0.008) and j_crank < 0:
        q_mid = 0.5 * (q_final[0] + q_final[-1])
        for qa in free_qadrs:
            q0_f = q_final[0, qa + 3:qa + 7]
            qn_f = q_final[-1, qa + 3:qa + 7]
            if np.dot(q0_f, qn_f) < 0:
                qn_f = -qn_f
            qm_q = 0.5 * (q0_f + qn_f)
            q_mid[qa + 3:qa + 7] = qm_q / max(float(np.linalg.norm(qm_q)), 1e-12)
        config.update(q_mid)
        if not equip_tasks:
            push_out_of_collision(max_iters=4, target_dist=0.006)
        q_mid = lift_above_floor(lock_equipment_contacts(config.q, 0))
        enforce_coupled_machine_dofs(q_mid, 0)
        seam_sched = [
            (n_eval - 10, 0.05), (n_eval - 9, 0.12), (n_eval - 8, 0.22), (n_eval - 7, 0.35),
            (n_eval - 6, 0.50), (n_eval - 5, 0.65), (n_eval - 4, 0.78), (n_eval - 3, 0.88),
            (n_eval - 2, 0.95), (n_eval - 1, 0.99), (0, 0.99), (1, 0.92),
            (2, 0.78), (3, 0.60), (4, 0.42), (5, 0.25), (6, 0.12), (7, 0.05),
        ]
        for k_w, a in seam_sched:
            q_b = (1.0 - a) * q_final[k_w] + a * q_mid
            for qa in free_qadrs:
                qk_f = q_final[k_w, qa + 3:qa + 7]
                qm_f = q_mid[qa + 3:qa + 7]
                if np.dot(qk_f, qm_f) < 0:
                    qm_f = -qm_f
                qb_q = (1.0 - a) * qk_f + a * qm_f
                q_b[qa + 3:qa + 7] = qb_q / max(float(np.linalg.norm(qb_q)), 1e-12)
            _apply_twist_coupling(model, q_b)
            config.update(q_b)
            if not equip_tasks:
                push_out_of_collision(max_iters=3, target_dist=0.006)
            q_fin_w = lift_above_floor(lock_equipment_contacts(config.q, k_w))
            enforce_coupled_machine_dofs(q_fin_w, k_w)
            q_final[k_w] = q_fin_w

    # Enforce strict bilateral L/R mirror symmetry for symmetric bilateral exercises
    _has_asym_eq = (
        ("dumbbellL" in stations and "dumbbellR" not in stations)
        or ("dumbbellR" in stations and "dumbbellL" not in stations)
        or ct_hand_mode in ("L", "R")
        or ("kettlebell" in stations and anim_id not in ("goblet_squat", "kettlebell_swing"))
    )
    if sym_mode == "symmetric" and not _has_asym_eq and stance_sched not in ("elevated_or_split_stance", "floor_lunge_twist") and anim_id not in ("archer_push_up", "archer_pull_up", "dumbbell_pullover", "overhead_triceps_ext", "jefferson_curl", "sumo_squat", "trap_bar_deadlift"):
        _sym_pairs: list[tuple[int, int, float]] = []
        for j in range(model.njnt):
            jn = mujoco.mj_id2name(model, mujoco.mjtObj.mjOBJ_JOINT, j) or ""
            qa = int(model.jnt_qposadr[j])
            if "_l_" in jn:
                rn = jn.replace("_l_", "_r_", 1)
                jr = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, rn)
                if jr >= 0:
                    sgn = -1.0 if any(t in jn for t in ("_twist", "_roll", "_yaw", "_axial")) else 1.0
                    _sym_pairs.append((qa, int(model.jnt_qposadr[jr]), sgn))
            elif jn.endswith("_l"):
                rn = jn[:-2] + "_r"
                jr = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, rn)
                if jr >= 0:
                    _sym_pairs.append((qa, int(model.jnt_qposadr[jr]), -1.0))
        _zero_lat_qas = [
            int(model.jnt_qposadr[j]) for j in range(model.njnt)
            if (mujoco.mj_id2name(model, mujoco.mjtObj.mjOBJ_JOINT, j) or "").endswith(("_lat", "_twist"))
            and (mujoco.mj_id2name(model, mujoco.mjtObj.mjOBJ_JOINT, j) or "").startswith(("spine_", "neck_", "head_"))
        ]
        for fi in range(n_eval):
            for ql, qr, sgn in _sym_pairs:
                avg = 0.5 * (float(q_final[fi, ql]) + sgn * float(q_final[fi, qr]))
                q_final[fi, ql] = avg
                q_final[fi, qr] = sgn * avg
            for qz in _zero_lat_qas:
                q_final[fi, qz] = 0.0
            q_final[fi, root_qadr] = 0.0
            rq = q_final[fi, root_qadr + 3:root_qadr + 7]
            rq[2] = 0.0
            rq[3] = 0.0
            rnrm = float(np.linalg.norm(rq))
            if rnrm > 1e-12:
                q_final[fi, root_qadr + 3:root_qadr + 7] = rq / rnrm
            _clamp_joints_to_limits(model, q_final[fi])
            _apply_twist_coupling(model, q_final[fi])
            if equip_pos_lock_tasks:
                q_final[fi] = lift_above_floor(lock_equipment_contacts(q_final[fi], fi))
            else:
                q_final[fi] = lift_above_floor(q_final[fi])

    # Systemic periodic joint smoothness polish (eliminates isolated single-frame IK / pole spikes)
    body_smooth_mask = np.ones(model.nq, dtype=bool)
    for qa in free_qadrs:
        body_smooth_mask[qa:qa + 7] = False
    for j in range(model.njnt):
        jn = mujoco.mj_id2name(model, mujoco.mjtObj.mjOBJ_JOINT, j) or ""
        if jn in ("flatBench_riser_y", "ib_backrest_hinge", "tm_incline_pitch") or jn.startswith((
            "bike_crank", "ab_crank", "ab_arm_", "rower_seat", "hip_arm_", "hack_sled", "lem_arm",
            "pec_arm_", "sled_slide", "sm_press_", "leg_curl", "seated_calf", "smith_bar",
            "lm_pitch", "lm_yaw", "ab_roll", "sled_drive", "ring_pendulum", "swiss_ball", "roller_slide", "weight_stack",
        )):
            q_a = int(model.jnt_qposadr[j])
            body_smooth_mask[q_a:q_a + 1] = False
        elif j_crank >= 0 and not jn.startswith(("spine_", "neck_", "head_", "upperarm_", "lowerarm_", "clavicle_", "scapula_")):
            q_a = int(model.jnt_qposadr[j])
            body_smooth_mask[q_a:q_a + 1] = False
    if True:
        for _spass in range(20):
            q_prev = np.roll(q_final, 1, axis=0)
            q_next = np.roll(q_final, -1, axis=0)
            dq_max = np.maximum(np.abs(q_final - q_prev), np.abs(q_next - q_final))
            spike_cols = body_smooth_mask & (np.max(dq_max, axis=0) > 0.045)
            if _spass < 3:
                cols_s = body_smooth_mask
            elif np.any(spike_cols):
                cols_s = spike_cols
            else:
                break
            if _spass < 3:
                q_final[:, cols_s] = 0.22 * q_prev[:, cols_s] + 0.56 * q_final[:, cols_s] + 0.22 * q_next[:, cols_s]
            else:
                # Targeted local smoothing around spike frames only, preserving rest of cycle
                spike_rows = np.max(dq_max[:, body_smooth_mask], axis=1) > 0.045
                spike_rows = spike_rows | np.roll(spike_rows, 1) | np.roll(spike_rows, -1)
                q_sm = 0.25 * q_prev + 0.50 * q_final + 0.25 * q_next
                for r_idx in np.where(spike_rows)[0]:
                    q_final[r_idx, cols_s] = q_sm[r_idx, cols_s]
            # Also smooth root_free pos + quat cleanly on periodic passes to eliminate any pelvis twist spikes
            if _spass < 3 or float(np.max(np.abs(q_final[:, root_qadr + 3:root_qadr + 7] - q_prev[:, root_qadr + 3:root_qadr + 7]))) > 0.04:
                q_final[:, root_qadr:root_qadr + 3] = 0.22 * q_prev[:, root_qadr:root_qadr + 3] + 0.56 * q_final[:, root_qadr:root_qadr + 3] + 0.22 * q_next[:, root_qadr:root_qadr + 3]
                rq = q_final[:, root_qadr + 3:root_qadr + 7].copy()
                rq_p = q_prev[:, root_qadr + 3:root_qadr + 7].copy()
                rq_n = q_next[:, root_qadr + 3:root_qadr + 7].copy()
                neg_p = np.sum(rq * rq_p, axis=1) < 0
                neg_n = np.sum(rq * rq_n, axis=1) < 0
                rq_p[neg_p] *= -1.0
                rq_n[neg_n] *= -1.0
                rq_sm = 0.22 * rq_p + 0.56 * rq + 0.22 * rq_n
                rq_nrm = np.maximum(np.linalg.norm(rq_sm, axis=1, keepdims=True), 1e-12)
                q_final[:, root_qadr + 3:root_qadr + 7] = rq_sm / rq_nrm
        for i in range(n_eval):
            _apply_twist_coupling(model, q_final[i])
            if "abWheel" not in stations:
                enforce_coupled_machine_dofs(q_final[i], i)
            if equip_pos_lock_tasks:
                q_final[i] = lift_above_floor(lock_equipment_contacts(q_final[i], i))
            else:
                q_final[i] = lift_above_floor(q_final[i])
        # Post-lock adjacent joint continuity guard (eliminates rare single-frame post-lock spikes at seam)
        outer_snap_specs: list[tuple[str, list[tuple[str, str]]]] = []
        if "barbell" in stations:
            outer_snap_specs.append(("barbell_free", [("grip_socket_l", "site_bb_grip_l"), ("grip_socket_r", "site_bb_grip_r")]))
        elif "ezBar" in stations:
            outer_snap_specs.append(("ezBar_free", [("grip_socket_l", "site_ez_grip_l"), ("grip_socket_r", "site_ez_grip_r")]))
        elif "trapBar" in stations:
            outer_snap_specs.append(("trapBar_free", [("grip_socket_l", "site_trap_grip_l"), ("grip_socket_r", "site_trap_grip_r")]))
        if "dumbbellL" in stations:
            outer_snap_specs.append(("dumbbellL_free", [("grip_socket_l", "site_db_l_grip")]))
        if "dumbbellR" in stations:
            outer_snap_specs.append(("dumbbellR_free", [("grip_socket_r", "site_db_r_grip")]))
        for _ps in range(8):
            qp = np.roll(q_final, 1, axis=0)
            qn = np.roll(q_final, -1, axis=0)
            dq_p = np.maximum(np.abs(q_final - qp), np.abs(qn - q_final))
            bad_rows = np.max(dq_p[:, body_smooth_mask], axis=1) > 0.08
            for qa_br in free_qadrs:
                bad_rows |= np.linalg.norm(q_final[:, qa_br:qa_br + 3] - qp[:, qa_br:qa_br + 3], axis=1) > 0.06
                bad_rows |= np.linalg.norm(q_final[:, qa_br + 3:qa_br + 7] - qp[:, qa_br + 3:qa_br + 7], axis=1) > 0.08
            if not np.any(bad_rows):
                break
            bad_w = bad_rows | np.roll(bad_rows, 1) | np.roll(bad_rows, -1)
            for ri in np.where(bad_w)[0]:
                q_final[ri, body_smooth_mask] = 0.25 * qp[ri, body_smooth_mask] + 0.50 * q_final[ri, body_smooth_mask] + 0.25 * qn[ri, body_smooth_mask]
                for qa_br in free_qadrs:
                    if qa_br != root_qadr and anim_id == "overhead_triceps_ext":
                        q_final[ri, qa_br:qa_br + 3] = 0.25 * qp[ri, qa_br:qa_br + 3] + 0.50 * q_final[ri, qa_br:qa_br + 3] + 0.25 * qn[ri, qa_br:qa_br + 3]
                    rq_b = 0.25 * qp[ri, qa_br + 3:qa_br + 7] + 0.50 * q_final[ri, qa_br + 3:qa_br + 7] + 0.25 * qn[ri, qa_br + 3:qa_br + 7]
                    q_final[ri, qa_br + 3:qa_br + 7] = rq_b / max(float(np.linalg.norm(rq_b)), 1e-12)
                _apply_twist_coupling(model, q_final[ri])
                if outer_snap_specs:
                    data.qpos[:] = q_final[ri]
                    mujoco.mj_forward(model, data)
                    for jn_f, pairs_f in outer_snap_specs:
                        jf = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, jn_f)
                        if jf < 0:
                            continue
                        qa_f = int(model.jnt_qposadr[jf])
                        deltas = []
                        for gs_n, es_n in pairs_f:
                            gs_i = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, gs_n)
                            es_i = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, es_n)
                            if gs_i >= 0 and es_i >= 0:
                                deltas.append(data.site_xpos[gs_i] - data.site_xpos[es_i])
                        if deltas:
                            q_final[ri, qa_f:qa_f + 3] += np.mean(deltas, axis=0)
                if j_smr_d >= 0 and "smithRack" in stations and not eq_anchor.get("isLeaning"):
                    data.qpos[:] = q_final[ri]
                    mujoco.mj_forward(model, data)
                    dys = []
                    for gs_n, es_n in (("grip_socket_l", "site_smith_l"), ("grip_socket_r", "site_smith_r")):
                        gs_i = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, gs_n)
                        es_i = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, es_n)
                        if gs_i >= 0 and es_i >= 0:
                            dys.append(float(data.site_xpos[gs_i, 1] - data.site_xpos[es_i, 1]))
                    if dys:
                        qa_sm = int(model.jnt_qposadr[j_smr_d])
                        q_final[ri, qa_sm] = float(np.clip(q_final[ri, qa_sm] + np.mean(dys), -0.85, 0.85))
                q_final[ri] = lift_above_floor(q_final[ri])

    # Drive cableTower weight_stack_y cleanly from pulley-to-grip cable extension
    if "cableTower" in stations:
        j_ws = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "weight_stack_y")
        ct_binding = next((b for b in exercise_spec.get("equipmentBindings", []) if b.get("stationId") == "cableTower"), {})
        pulley_id = ct_binding.get("cablePulleyId", "midPulley")
        pulley_site = {
            "topPulley": "site_ct_top_pulley",
            "lowPulley": "site_ct_low_pulley",
            "midPulley": "site_ct_mid_pulley",
            "floorPulley": "site_ct_floor_pulley",
        }.get(pulley_id, "site_ct_mid_pulley")
        p_sid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, pulley_site)
        gl_sid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "grip_socket_l")
        gr_sid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "grip_socket_r")
        if j_ws >= 0 and p_sid >= 0 and gl_sid >= 0 and gr_sid >= 0:
            ws_qa = int(model.jnt_qposadr[j_ws])
            c_lens = np.zeros(n_eval, dtype=np.float64)
            for i in range(n_eval):
                data.qpos[:] = q_final[i]
                mujoco.mj_forward(model, data)
                g_mid = 0.5 * (data.site_xpos[gl_sid] + data.site_xpos[gr_sid])
                c_lens[i] = float(np.linalg.norm(g_mid - data.site_xpos[p_sid]))
            c_min = float(np.min(c_lens))
            for i in range(n_eval):
                q_final[i, ws_qa] = float(np.clip(0.05 + (c_lens[i] - c_min), 0.0, 0.85))

    return model, q_final, {
        "stanceL": stance_l,
        "stanceR": stance_r,
        "handPlantL": hand_plant_l,
        "handPlantR": hand_plant_r,
        "durationSec": duration_sec,
    }


# ---------------------------------------------------------------------------
# MuJoCo qpos -> `.shanim` v1-Compact Extraction
# ---------------------------------------------------------------------------
def extract_shanim_from_qpos(
    model: mujoco.MjModel,
    q_seq: np.ndarray,
    exercise_spec: dict[str, Any],
    duration_sec: float,
    keyframe_count: int = 48,
) -> tuple[bytes, ShanimClipData]:
    """
    Samples `q_seq` [n_eval, nq] down to `keyframe_count` uniform keyframes in `[0, 1)`,
    extracts exact glTF local bone quaternions for all 31 `SHANIM_ACTIVE_BONES`,
    pelvis position, contraction01, gripState, and dynamic equipment tracks, and encodes `.shanim`.
    """
    n_eval = len(q_seq)
    sample_idx = np.round(np.linspace(0, n_eval, keyframe_count, endpoint=False)).astype(int) % n_eval
    q_keys = q_seq[sample_idx]
    k = len(q_keys)
    b_count = len(SHANIM_ACTIVE_BONES)

    bone_ids = [mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, b) for b in SHANIM_ACTIVE_BONES]
    parent_ids = [int(model.body_parentid[bid]) for bid in bone_ids]
    pelvis_bid = bone_ids[0]

    pelvis_pos = np.zeros((k, 3), dtype=np.float64)
    bone_quats_xyzw = np.zeros((k, b_count, 4), dtype=np.float64)
    data = mujoco.MjData(model)

    raw_bindings = exercise_spec.get("equipmentBindings", [])
    bindings: list[EquipBindingSpec] = []
    for rb in raw_bindings:
        bindings.append(
            EquipBindingSpec(
                station_id=rb["stationId"],
                track_kind=rb.get("trackKind", "none"),
                target_field=rb.get("targetField"),
                dof_id=rb.get("dofId"),
                scale=float(rb.get("scale", 0.001)),
                mode=rb.get("mode"),
                root_transform=rb.get("rootTransform"),
                cable_attachment=rb.get("cableAttachment"),
                cable_pulley_id=rb.get("cablePulleyId"),
                show_lap_pad=rb.get("showLapPad"),
                show_safety_pins=rb.get("showSafetyPins"),
                show_plates=rb.get("showPlates"),
                show_lat_thigh_pad=rb.get("showLatThighPad"),
                show_cable_foot_plate=rb.get("showCableFootPlate"),
                show_t_bar_handle=rb.get("showTBarHandle"),
                hand_targets_from_grip_sockets=rb.get("handTargetsFromGripSockets"),
            )
        )

    dynamic_bindings = [eb for eb in bindings if eb.track_kind != "none"]
    equip_tracks: list[Any] = []
    for eb in dynamic_bindings:
        if eb.track_kind == "transform6":
            equip_tracks.append({"pos": np.zeros((k, 3), dtype=np.float64), "quat": np.zeros((k, 4), dtype=np.float64)})
        elif eb.track_kind == "scalarDof1":
            equip_tracks.append(np.zeros(k, dtype=np.float64))
        elif eb.track_kind == "point3":
            equip_tracks.append(np.zeros((k, 3), dtype=np.float64))

    for fi in range(k):
        data.qpos[:] = q_keys[fi]
        mujoco.mj_forward(model, data)

        pelvis_pos[fi] = data.xpos[pelvis_bid]
        for bi, (bid, pid) in enumerate(zip(bone_ids, parent_ids)):
            if bi == 0:
                # pelvis quaternion in glTF world space (root is identity in Three.js)
                R_loc = data.xmat[bid].reshape(3, 3)
            else:
                R_p = data.xmat[pid].reshape(3, 3)
                R_b = data.xmat[bid].reshape(3, 3)
                R_loc = R_p.T @ R_b
            q_xyzw = Rotation.from_matrix(R_loc).as_quat()
            if fi > 0 and np.dot(q_xyzw, bone_quats_xyzw[fi - 1, bi]) < 0:
                q_xyzw = -q_xyzw
            bone_quats_xyzw[fi, bi] = q_xyzw

        # Extract dynamic equipment tracks
        for ti, eb in enumerate(dynamic_bindings):
            if eb.track_kind == "transform6":
                eq_bid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, f"eq_{eb.station_id}")
                if eq_bid >= 0:
                    equip_tracks[ti]["pos"][fi] = data.xpos[eq_bid]
                    equip_tracks[ti]["quat"][fi] = quat_wxyz_to_xyzw(data.xquat[eq_bid])
                else:
                    equip_tracks[ti]["quat"][fi] = [0.0, 0.0, 0.0, 1.0]
            elif eb.track_kind == "scalarDof1":
                if eb.target_field == "cyclePhase":
                    equip_tracks[ti][fi] = fi / float(k)
                elif eb.dof_id:
                    jid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, eb.dof_id)
                    if jid >= 0:
                        equip_tracks[ti][fi] = float(data.qpos[int(model.jnt_qposadr[jid])])
            elif eb.track_kind == "point3":
                # e.g. landmine tip / grip midpoint
                sid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_lm_tip")
                if sid >= 0:
                    equip_tracks[ti][fi] = data.site_xpos[sid]

    t_cyc = np.linspace(0.0, 1.0, k, endpoint=False)
    contraction01 = 0.5 - 0.5 * np.cos(2.0 * math.pi * t_cyc)

    grip_l = [exercise_spec.get("handGripL", "open_reach")] * k
    grip_r = [exercise_spec.get("handGripR", "open_reach")] * k

    clip = ShanimClipData(
        anim_id=exercise_spec["animId"],
        duration_sec=duration_sec,
        pelvis_pos=pelvis_pos,
        bone_quats_xyzw=bone_quats_xyzw,
        contraction01=contraction01,
        grip_l=grip_l,
        grip_r=grip_r,
        equip_bindings=bindings,
        equip_tracks=equip_tracks,
        is_treadmill=(exercise_spec["surfaceSpec"]["type"] == "treadmill"),
    )
    blob = encode_shanim_clip(clip)
    return blob, clip


def compile_exercise(
    exercise_spec: dict[str, Any],
    keyframe_count: int = 48,
    n_eval: int = 96,
    force_extract: bool = False,
) -> dict[str, Any]:
    """
    Compiles a single exercise through its assigned lane (with deterministic fallback
    to Lane 3 if video tracking fails) and returns compiled `.shanim` blob + QA inputs.
    """
    anim_id = exercise_spec["animId"]
    lane = exercise_spec["primaryLane"]
    video_file = exercise_spec.get("selectedVideoFile")
    fallback_reason: str | None = None
    ref_2d: dict[str, Any] | None = None

    if lane == "lane2_mocap":
        targets, dur_s = build_lane2_mocap_targets(exercise_spec)
        status = "MIGRATED_V2"
    elif lane == "lane3_hybrid":
        targets, dur_s = build_lane3_hybrid_targets(exercise_spec, n=64)
        status = "HYBRID_V2"
    else:
        try:
            bundle = extract_exercise_pose_bundle(exercise_spec, force=force_extract)
            video_file = bundle["selectedVideoFile"]
            targets, ref_2d = build_lane1_video_targets(bundle, exercise_spec)
            lo_s, hi_s = exercise_spec["cadenceBoundsSec"]
            dur_s = float(np.clip(float(bundle["durationSec"]), lo_s, hi_s))
            status = "MIGRATED_V2"
        except Exception as exc:
            fallback_reason = f"video_extract_fallback: {exc}"
            lane = "lane3_hybrid"
            targets, dur_s = build_lane3_hybrid_targets(exercise_spec, n=64)
            status = "HYBRID_V2"

    model, q_final, solve_meta = solve_mink_trajectory(exercise_spec, targets, dur_s, n_eval=n_eval)
    blob, clip = extract_shanim_from_qpos(model, q_final, exercise_spec, dur_s, keyframe_count=keyframe_count)

    return {
        "animId": anim_id,
        "packId": exercise_spec["packId"],
        "status": status,
        "sourceLane": lane,
        "videoFile": video_file,
        "fallbackReason": fallback_reason,
        "durationSec": dur_s,
        "cycleUnit": exercise_spec["cycleUnit"],
        "surfaceSpec": exercise_spec["surfaceSpec"],
        "beltTravelPerCycle": exercise_spec.get("beltTravelPerCycle", 0.0),
        "equipmentBindings": [b.to_manifest_dict() for b in clip.equip_bindings],
        "blob": blob,
        "clip": clip,
        "model": model,
        "q_final": q_final,
        "solve_meta": solve_meta,
        "ref_2d": ref_2d,
    }
