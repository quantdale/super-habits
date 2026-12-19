"""
Stage 2 Methodology Spike — Part B: Empirical Retargeting & Trajectory Optimization Benchmark.

Compares on 5 hard exercises (cardio_run, mountain_climber, burpee,
worlds_greatest_stretch, flat_barbell_bench):
  - Baseline (9c31534e FormaRig + 06e3af81 POC audit)
  - Method 1: Active-Window RTMPose COCO-WholeBody (2D) + MediaPipe Heavy (3D prior)
              -> Camera-Calibrated 2D-Reprojection + 3D-Prior MuJoCo/Mink QP Optimization
  - Method 2: Permissive Optical MoCap / CC0 3D (ACCAD CC BY 3.0, CMU, Mesh2Motion CC0-1.0)
              -> MuJoCo/Mink Retargeting (on cardio_run & burpee)
"""

from __future__ import annotations

import json
import math
import os
import sys
import time
from pathlib import Path
from typing import Any

import cv2
import mink
from mink.limits.collision_avoidance_limit import compute_contact_normal_jacobian
import mujoco
import numpy as np
from rtmlib import Wholebody
from scipy.interpolate import CubicSpline
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation

SPIKE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SPIKE_DIR))

from bvh_glb_loader import load_bvh, load_glb_animation
from spike_humanoid import (
    BODY_GEOMS,
    CONTACT_ALLOWED_PAIRS,
    FORBIDDEN_BODY_PAIRS,
    RIG_DIMS,
    SURFACE_Z,
    audit_mj_trajectory,
    build_collision_pairs,
    load_spike_model,
    mj_to_sh,
    sh_to_mj,
)

SCRATCH_TMP = Path(
    r"C:\Users\palac\.gemini\antigravity\scratch\teamwork_tmp\a514c22a-0642-4dc6-8635-06efb91a1678"
)
ASSETS_EVAL = Path(
    r"C:\Users\palac\.gemini\antigravity\brain\7a80fa79-bb7c-435e-8ef9-1344a02a6a26\scratch\assets_eval"
)
MOCAP_SCRATCH = Path(
    r"C:\Users\palac\.gemini\antigravity\brain\71df86f9-f35f-471a-ac2c-a2bc777e2af4\scratch\mocap"
)

BENCHMARK_EXERCISES = [
    "cardio_run",
    "mountain_climber",
    "burpee",
    "worlds_greatest_stretch",
    "flat_barbell_bench",
]

EXERCISE_STATIONS = {
    "cardio_run": ("treadmill", SURFACE_Z["treadmill"], "env_treadmill"),
    "mountain_climber": ("mat", SURFACE_Z["mat"], "env_mat"),
    "burpee": ("mat", SURFACE_Z["mat"], "env_mat"),
    "worlds_greatest_stretch": ("mat", SURFACE_Z["mat"], "env_mat"),
    "flat_barbell_bench": ("flat_bench", SURFACE_Z["flat_bench"], "env_bench"),
}

# COCO-WholeBody index -> MediaPipe index mapping for 2D/3D fusion
COCO_TO_MP = [
    (5, 11),   # l_shoulder
    (6, 12),   # r_shoulder
    (7, 13),   # l_elbow
    (8, 14),   # r_elbow
    (9, 15),   # l_wrist
    (10, 16),  # r_wrist
    (11, 23),  # l_hip
    (12, 24),  # r_hip
    (13, 25),  # l_knee
    (14, 26),  # r_knee
    (15, 27),  # l_ankle
    (16, 28),  # r_ankle
    (17, 31),  # l_bigtoe
    (19, 29),  # l_heel
    (20, 32),  # r_bigtoe
    (22, 30),  # r_heel
]

_RTM_WHOLEBODY = None


def get_rtm_wholebody() -> Wholebody:
    global _RTM_WHOLEBODY
    if _RTM_WHOLEBODY is None:
        _RTM_WHOLEBODY = Wholebody(mode="balanced", backend="onnxruntime", device="cpu")
    return _RTM_WHOLEBODY


def _seg_to_seg_dist(a: np.ndarray, b: np.ndarray, c: np.ndarray, d: np.ndarray) -> float:
    u = b - a
    v = d - c
    w = a - c
    a_dot = float(np.dot(u, u))
    b_dot = float(np.dot(u, v))
    c_dot = float(np.dot(v, v))
    d_dot = float(np.dot(u, w))
    e_dot = float(np.dot(v, w))
    D = a_dot * c_dot - b_dot * b_dot
    eps = 1e-8
    if D < eps:
        sN, sD = 0.0, 1.0
        tN, tD = e_dot, c_dot
    else:
        sD = D
        tD = D
        sN = b_dot * e_dot - c_dot * d_dot
        tN = a_dot * e_dot - b_dot * d_dot
        if sN < 0.0:
            sN, tN, tD = 0.0, e_dot, c_dot
        elif sN > sD:
            sN, tN, tD = sD, e_dot + b_dot, c_dot
    if tN < 0.0:
        tN = 0.0
        if -d_dot < 0.0:
            sN = 0.0
        elif -d_dot > a_dot:
            sN = sD
        else:
            sN, sD = -d_dot, a_dot
    elif tN > tD:
        tN = tD
        if (-d_dot + b_dot) < 0.0:
            sN = 0.0
        elif (-d_dot + b_dot) > a_dot:
            sN = sD
        else:
            sN, sD = -d_dot + b_dot, a_dot
    sc = 0.0 if abs(sN) < eps else sN / sD
    tc = 0.0 if abs(tN) < eps else tN / tD
    diff = w + sc * u - tc * v
    return float(np.linalg.norm(diff))


def _joint_interior_deg(a: np.ndarray, b: np.ndarray, c: np.ndarray) -> float:
    v1 = a - b
    v2 = c - b
    n1, n2 = float(np.linalg.norm(v1)), float(np.linalg.norm(v2))
    if n1 < 1e-6 or n2 < 1e-6:
        return 180.0
    return float(math.degrees(math.acos(np.clip(float(np.dot(v1, v2) / (n1 * n2)), -1.0, 1.0))))


def _safe_norm(v: np.ndarray, fb: np.ndarray | None = None) -> np.ndarray:
    n = float(np.linalg.norm(v))
    if n > 1e-7:
        return v / n
    return fb.copy() if fb is not None else np.array([0.0, 0.0, 1.0], dtype=np.float64)


# ---------------------------------------------------------------------------
# Baseline 9c31534e Unified Audit
# ---------------------------------------------------------------------------
def audit_baseline_9c31534e(
    anim_id: str,
    baseline_entry: dict[str, Any],
    ref_2d_sample: dict[str, Any] | None = None,
) -> dict[str, Any]:
    frames = baseline_entry["frames"]
    n = len(frames)
    station, surf_z, _ = EXERCISE_STATIONS[anim_id]
    allowed = CONTACT_ALLOWED_PAIRS.get(anim_id, set())

    # Map baseline SolvedRigJoints (Y-up -> MuJoCo Z-up) into exact 18 capsule segments
    max_pen_cm = 0.0
    pen_frames = 0
    worst_pair = ""
    max_surf_pen_cm = 0.0
    min_shoe_gaps_cm: list[float] = []
    thorax_bench_gaps_cm: list[float] = []
    rom_violations = 0
    worst_rom = ""

    foot_l_pts, foot_r_pts, hand_l_pts, hand_r_pts = [], [], [], []
    # Also store joint coords [N, 12, 3] for 2D reprojection check
    mj_kpts = []

    for i, fr in enumerate(frames):
        J = {k: sh_to_mj(np.array(fr[k], dtype=np.float64)) for k in (
            "pelvis", "spineMid", "ribcage", "neck", "head",
            "shoulderL", "shoulderR", "elbowL", "elbowR", "handL", "handR",
            "hipL", "hipR", "kneeL", "kneeR", "footL", "footR"
        )}
        mj_kpts.append(np.stack([
            J["shoulderL"], J["shoulderR"], J["elbowL"], J["elbowR"],
            J["handL"], J["handR"], J["hipL"], J["hipR"],
            J["kneeL"], J["kneeR"], J["footL"], J["footR"],
        ]))
        foot_l_pts.append(J["footL"])
        foot_r_pts.append(J["footR"])
        hand_l_pts.append(J["handL"])
        hand_r_pts.append(J["handR"])

        # Capsule segments matching spike_humanoid.py
        sh_mid = 0.5 * (J["shoulderL"] + J["shoulderR"])
        caps = {
            "col_pelvis": (J["hipL"], J["hipR"], 0.108),
            "col_abdomen": (J["pelvis"], J["spineMid"], 0.105),
            "col_thorax": (J["spineMid"], J["ribcage"], 0.120),
            "col_head": (J["neck"] + 0.03 * _safe_norm(J["head"] - J["neck"]), J["head"], 0.092),
            "col_upperarm_l": (J["shoulderL"], J["elbowL"], 0.043),
            "col_upperarm_r": (J["shoulderR"], J["elbowR"], 0.043),
            "col_lowerarm_l": (J["elbowL"], J["handL"], 0.035),
            "col_lowerarm_r": (J["elbowR"], J["handR"], 0.035),
            "col_hand_l": (J["handL"], J["handL"] + 0.05 * _safe_norm(J["handL"] - J["elbowL"]), 0.028),
            "col_hand_r": (J["handR"], J["handR"] + 0.05 * _safe_norm(J["handR"] - J["elbowR"]), 0.028),
            "col_thigh_l": (J["hipL"], J["kneeL"], 0.070),
            "col_thigh_r": (J["hipR"], J["kneeR"], 0.070),
            "col_calf_l": (J["kneeL"], J["footL"], 0.045),
            "col_calf_r": (J["kneeR"], J["footR"], 0.045),
        }
        # Trim joint ends by 12% so adjacent joints don't false-trigger
        def trimmed(a: np.ndarray, b: np.ndarray, r: float):
            d = b - a
            return a + 0.12 * d, b - 0.12 * d, r

        frame_pen = 0.0
        for a_name, b_name in FORBIDDEN_BODY_PAIRS:
            if a_name not in caps or b_name not in caps:
                continue
            if (a_name, b_name) in allowed or (b_name, a_name) in allowed:
                continue
            a0, a1, ra = trimmed(*caps[a_name])
            b0, b1, rb = trimmed(*caps[b_name])
            dist = _seg_to_seg_dist(a0, a1, b0, b1) - (ra + rb)
            if dist < 0.0:
                pen = -dist * 100.0
                frame_pen = max(frame_pen, pen)
                if pen > max_pen_cm:
                    max_pen_cm = pen
                    worst_pair = f"{a_name}<->{b_name}@{i/n:.2f}"
        if frame_pen > 0.25:
            pen_frames += 1

        # Surface penetration / gap check
        sole_l_z = J["footL"][2] - 0.058
        sole_r_z = J["footR"][2] - 0.058
        if station in ("mat", "treadmill"):
            # Check feet, hands, knees, pelvis vs surf_z
            for pt, rad in [
                (J["handL"], 0.028),
                (J["handR"], 0.028),
                (J["kneeL"], 0.055),
                (J["kneeR"], 0.055),
                (J["pelvis"], 0.108),
            ]:
                if pt[2] - rad < surf_z:
                    max_surf_pen_cm = max(max_surf_pen_cm, (surf_z - (pt[2] - rad)) * 100.0)
            for sz in (sole_l_z, sole_r_z):
                if sz < surf_z:
                    max_surf_pen_cm = max(max_surf_pen_cm, (surf_z - sz) * 100.0)
            min_shoe_gaps_cm.append(max(0.0, min(sole_l_z - surf_z, sole_r_z - surf_z) * 100.0))
        elif station == "flat_bench":
            pel_bot = J["pelvis"][2] - 0.108
            tho_bot = J["ribcage"][2] - 0.120
            if pel_bot < surf_z:
                max_surf_pen_cm = max(max_surf_pen_cm, (surf_z - pel_bot) * 100.0)
            if tho_bot < surf_z:
                max_surf_pen_cm = max(max_surf_pen_cm, (surf_z - tho_bot) * 100.0)
            thorax_bench_gaps_cm.append(max(0.0, tho_bot - surf_z) * 100.0)
            for sz in (sole_l_z, sole_r_z):
                if sz < 0.0:
                    max_surf_pen_cm = max(max_surf_pen_cm, -sz * 100.0)

        # Joint ROM sanity (elbow/knee >= 35 deg interior = <=145 deg flex, <= 180 deg)
        for jname, ang in [
            ("elbowL", _joint_interior_deg(J["shoulderL"], J["elbowL"], J["handL"])),
            ("elbowR", _joint_interior_deg(J["shoulderR"], J["elbowR"], J["handR"])),
            ("kneeL", _joint_interior_deg(J["hipL"], J["kneeL"], J["footL"])),
            ("kneeR", _joint_interior_deg(J["hipR"], J["kneeR"], J["footR"])),
        ]:
            if ang < 34.0:
                rom_violations += 1
                worst_rom = f"{jname}_interior={ang:.1f}deg<35"

    # Contact drift & belt slip
    foot_l_arr = np.array(foot_l_pts)
    foot_r_arr = np.array(foot_r_pts)
    hand_l_arr = np.array(hand_l_pts)
    hand_r_arr = np.array(hand_r_pts)
    drift_cm = 0.0
    belt_slip_cm = None

    if anim_id == "cardio_run":
        # In cardioAnims.ts, footL is on belt when sin(ph) <= 0 (stance half-cycle) and belt travels 1.52m
        # Foot z in SH = cos(ph)*0.3 -> total stance excursion = 0.60m vs beltTravel = 1.52m!
        stance_l = np.array([fr["footL"][1] <= 0.125 for fr in frames])
        idxs = np.where(stance_l)[0]
        if len(idxs) >= 4:
            dy_foot = abs(float(foot_l_arr[idxs[-1], 1] - foot_l_arr[idxs[0], 1]))
            # Expected travel during stance fraction (len(idxs)/n * 1.52m)
            exp_travel = (len(idxs) / n) * 1.52
            belt_slip_cm = round(abs(exp_travel - dy_foot) * 100.0, 2)
    else:
        for arr in (foot_l_arr, foot_r_arr):
            mask = (arr[:, 2] - 0.058) <= (surf_z + 0.03)
            if np.sum(mask) >= int(0.8 * n):
                sub = arr[mask]
                drift_cm = max(drift_cm, float(np.max(np.hypot(sub[:, 0] - sub[0, 0], sub[:, 1] - sub[0, 1])) * 100.0))
        for i_h, arr in enumerate((hand_l_arr, hand_r_arr)):
            key = "handPostureL" if i_h == 0 else "handPostureR"
            mask = np.array([fr[key] == "flat" and (sh_to_mj(np.array(fr["handL" if i_h == 0 else "handR"]))[2] <= surf_z + 0.06) for fr in frames])
            if np.sum(mask) >= int(0.8 * n):
                sub = arr[mask]
                drift_cm = max(drift_cm, float(np.max(np.hypot(sub[:, 0] - sub[0, 0], sub[:, 1] - sub[0, 1])) * 100.0))

    reproj_err = None
    if ref_2d_sample is not None:
        reproj_err = compute_best_2d_reproj_rmse(np.array(mj_kpts), ref_2d_sample)

    surf_gap = float(np.median(thorax_bench_gaps_cm)) if thorax_bench_gaps_cm else (
        float(np.percentile(min_shoe_gaps_cm, 15)) if min_shoe_gaps_cm else 0.0
    )

    return {
        "duration_sec": baseline_entry["durationSec"],
        "max_forbidden_pen_cm": round(max_pen_cm, 3),
        "collision_frames_gt_025cm": int(pen_frames),
        "worst_collision_pair": worst_pair,
        "max_surface_pen_cm": round(max_surf_pen_cm, 3),
        "surface_gap_cm": round(surf_gap, 3),
        "planted_contact_drift_cm": round(drift_cm, 2),
        "belt_slip_cm": belt_slip_cm,
        "rom_violations": int(rom_violations),
        "worst_rom_violation": worst_rom,
        "reproj_rmse_1080p_px": reproj_err,
    }


# ---------------------------------------------------------------------------
# Camera Calibration & 2D Reprojection Error
# ---------------------------------------------------------------------------
def run_rtmpose_on_cycle(video_path: str, frame_indices: list[int], cache_path: Path) -> dict[str, Any]:
    if cache_path.exists():
        return json.loads(cache_path.read_text(encoding="utf-8"))

    rtm = get_rtm_wholebody()
    cap = cv2.VideoCapture(video_path)
    w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))

    results = []
    # Read sequentially in sorted frame order for speed
    wanted = set(frame_indices)
    max_f = max(frame_indices)
    min_f = min(frame_indices)
    cap.set(cv2.CAP_PROP_POS_FRAMES, min_f)
    fidx = min_f
    while fidx <= max_f:
        ok, bgr = cap.read()
        if not ok:
            break
        if fidx in wanted:
            kpts, scores = rtm(bgr)
            if len(kpts) > 0:
                best = int(np.argmax(np.mean(scores[:, :17], axis=1)))
                results.append({
                    "frame": fidx,
                    "k2d": np.round(kpts[best][:23], 2).tolist(),
                    "scores": np.round(scores[best][:23], 3).tolist(),
                })
            else:
                results.append({"frame": fidx, "k2d": None, "scores": None})
        fidx += 1
    cap.release()
    payload = {"width": w, "height": h, "frames": results}
    cache_path.write_text(json.dumps(payload), encoding="utf-8")
    return payload


def fit_pinhole_camera(
    pts_3d_seq: np.ndarray,  # [F, K, 3]
    pts_2d_seq: np.ndarray,  # [F, K, 2] normalized by img height (with cx,cy centered)
    weights: np.ndarray,     # [F, K]
) -> tuple[float, np.ndarray, np.ndarray]:
    """
    Fits single static camera (focal_norm, R_cam, t_cam) over an active window.
    pts_2d_seq are normalized: x = (u - w/2)/h, y = (v - h/2)/h.
    """
    def residuals(params):
        log_f, rx, ry, rz, tx, ty, tz = params
        f = math.exp(log_f)
        R = Rotation.from_rotvec([rx, ry, rz]).as_matrix()
        P_cam = pts_3d_seq @ R.T + np.array([tx, ty, tz])[None, None, :]
        z = np.maximum(P_cam[..., 2], 0.5)
        proj_x = f * (P_cam[..., 0] / z)
        proj_y = -f * (P_cam[..., 1] / z)  # image Y down vs Y-up/Z-up
        res_x = weights * (proj_x - pts_2d_seq[..., 0])
        res_y = weights * (proj_y - pts_2d_seq[..., 1])
        return np.concatenate([res_x.ravel(), res_y.ravel()])

    x0 = np.array([math.log(1.6), 0.0, 0.0, 0.0, 0.0, 0.0, 3.5], dtype=np.float64)
    # Try 4 yaw initializations (0, 90, 180, -90 deg) so side/oblique cameras converge globally
    best_res = None
    for yaw in (0.0, math.pi / 2, -math.pi / 2, math.pi):
        x_init = x0.copy()
        x_init[2] = yaw
        sol = least_squares(residuals, x_init, method="lm", max_nfev=120)
        if best_res is None or sol.cost < best_res.cost:
            best_res = sol

    log_f, rx, ry, rz, tx, ty, tz = best_res.x
    return float(math.exp(log_f)), Rotation.from_rotvec([rx, ry, rz]).as_matrix(), np.array([tx, ty, tz])


def compute_best_2d_reproj_rmse(
    mj_kpts_12: np.ndarray,  # [F, 12, 3] in MuJoCo Z-up
    ref_2d_sample: dict[str, Any],
) -> float:
    """
    Fits optimal static pinhole camera from 3D trajectory [F, 12, 3] to reference RTMPose 2D
    keypoints [F_ref, 12, 2] (resampled to match) and returns RMSE in 1080p-normalized pixels.
    """
    pts2d_raw = ref_2d_sample["k2d_12"]  # [F_ref, 12, 2] normalized (u - w/2)/h, (v - h/2)/h
    w_raw = ref_2d_sample["scores_12"]   # [F_ref, 12]
    n_f = len(mj_kpts_12)
    n_r = len(pts2d_raw)
    if n_r < 4:
        return 999.0

    # Resample reference 2D to n_f frames
    t_f = np.linspace(0.0, 1.0, n_f, endpoint=False)
    t_r = np.linspace(0.0, 1.0, n_r, endpoint=False)
    p2d = np.empty((n_f, 12, 2), dtype=np.float64)
    wts = np.empty((n_f, 12), dtype=np.float64)
    for k in range(12):
        for c in range(2):
            p2d[:, k, c] = np.interp(t_f, t_r, pts2d_raw[:, k, c])
        wts[:, k] = np.interp(t_f, t_r, w_raw[:, k])
    wts = np.where(wts >= 0.35, wts, 0.0)

    # Convert MuJoCo Z-up to camera-friendly Y-up (x, z, -y) before yaw search
    p3d_yup = mj_to_sh(mj_kpts_12)
    # Try best phase shift over 8 offsets (since baseline cycle01 start phase may differ from video!)
    best_rmse = 999.0
    for shift in range(0, n_f, max(1, n_f // 8)):
        p3_shifted = np.roll(p3d_yup, shift, axis=0)
        f, R, t = fit_pinhole_camera(p3_shifted[::3], p2d[::3], wts[::3])
        P_cam = p3_shifted @ R.T + t[None, None, :]
        z = np.maximum(P_cam[..., 2], 0.5)
        px = f * (P_cam[..., 0] / z)
        py = -f * (P_cam[..., 1] / z)
        err2 = ((px - p2d[..., 0]) ** 2 + (py - p2d[..., 1]) ** 2) * (wts > 0)
        denom = max(1, int(np.sum(wts > 0)))
        rmse_1080 = math.sqrt(float(np.sum(err2)) / denom) * 1080.0
        best_rmse = min(best_rmse, rmse_1080)
    return round(best_rmse, 1)


# ---------------------------------------------------------------------------
# Cycle Selection & Target Extraction for Method 1
# ---------------------------------------------------------------------------
def select_clean_cycle(part_a: dict[str, Any], anim_id: str) -> tuple[list[dict[str, Any]], float]:
    """
    Selects one clean representative cycle from Part A active frames by snapping
    start/end frames near period_s to minimize pose endpoint discrepancy * (1/vis).
    """
    frames = part_a["frames"]
    eff_fps = float(part_a["eff_fps"])
    period_s = float(part_a.get("acf_period_s") or 1.0)
    if anim_id == "mountain_climber" and period_s < 0.60:
        period_s *= 2.0
    n_target = max(12, int(round(period_s * eff_fps)))
    if len(frames) <= n_target + 4:
        return frames, period_s

    pts = np.array([fr["w3d"] for fr in frames], dtype=np.float64)[:, [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28], :]
    vis = np.array([fr["vis_mean"] for fr in frames], dtype=np.float64)
    tol = max(2, int(round(0.15 * n_target)))

    best_span = (0, n_target)
    best_cost = 1e9
    for i0 in range(0, len(frames) - (n_target - tol) - 1):
        for n_len in range(max(10, n_target - tol), min(len(frames) - 1 - i0, n_target + tol) + 1):
            i1 = i0 + n_len
            v_mean = float(np.mean(vis[i0 : i1 + 1]))
            if v_mean < 0.45:
                continue
            ep_diff = float(np.mean(np.linalg.norm(pts[i1] - pts[i0], axis=1)))
            cost = ep_diff / max(v_mean, 0.2)
            if cost < best_cost:
                best_cost = cost
                best_span = (i0, i1)

    i0, i1 = best_span
    actual_dur = (i1 - i0) / eff_fps
    return frames[i0 : i1 + 1], round(actual_dur, 3)


def align_and_fuse_video_targets(
    cycle_frames: list[dict[str, Any]],
    rtm_data: dict[str, Any],
    anim_id: str,
) -> tuple[dict[str, np.ndarray], dict[str, Any]]:
    """
    Aligns MediaPipe Heavy 3D world landmarks onto MuJoCo canonical frame + RIG_DIMS,
    calibrates pinhole camera to RTMPose 2D keypoints, and refines 3D targets using
    2D reprojection rays + 3D depth prior.
    """
    n = len(cycle_frames)
    w_img, h_img = float(rtm_data["width"]), float(rtm_data["height"])

    # Extract MediaPipe 3D (already Y-up in part_a JSON!)
    mp_w3d = np.array([fr["w3d"] for fr in cycle_frames], dtype=np.float64)  # [N, 33, 3]
    mp_vis = np.array([fr["vis"] for fr in cycle_frames], dtype=np.float64)

    # Extract RTMPose 2D normalized to [-0.5..0.5] by image height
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

    # Rescale MediaPipe 3D bone lengths to exact RIG_DIMS
    p3_12 = mp_w3d[:, mp_12, :].copy()  # [N, 12, 3] in Y-up
    # Measure mean thigh+shin+upperarm+forearm in MP3D to compute global scale factor -> RIG_DIMS
    thigh_l = np.median(np.linalg.norm(p3_12[:, 8] - p3_12[:, 6], axis=1))
    shin_l = np.median(np.linalg.norm(p3_12[:, 10] - p3_12[:, 8], axis=1))
    ua_l = np.median(np.linalg.norm(p3_12[:, 2] - p3_12[:, 0], axis=1))
    fa_l = np.median(np.linalg.norm(p3_12[:, 4] - p3_12[:, 2], axis=1))
    scale = (RIG_DIMS["thigh"] + RIG_DIMS["shin"] + RIG_DIMS["upperArm"] + RIG_DIMS["forearm"]) / max(
        thigh_l + shin_l + ua_l + fa_l, 0.2
    )
    p3_12 *= scale
    head_3d = mp_w3d[:, 0, :] * scale

    # Calibrate camera against RTMPose 2D
    wts = np.where(scores_12 >= 0.35, scores_12, 0.0)
    f_cam, R_cam, t_cam = fit_pinhole_camera(p3_12, k2d_12, wts)

    # Fuse: project p3_12 into camera, compute 2D RTMPose pixel residual, backproject perpendicular to ray
    P_cam = p3_12 @ R_cam.T + t_cam[None, None, :]
    z_cam = np.maximum(P_cam[..., 2], 0.5)
    proj_x = f_cam * (P_cam[..., 0] / z_cam)
    proj_y = -f_cam * (P_cam[..., 1] / z_cam)
    dx = (k2d_12[..., 0] - proj_x) * (z_cam / f_cam)
    dy = -(k2d_12[..., 1] - proj_y) * (z_cam / f_cam)
    alpha = 0.72 * np.clip(scores_12, 0.0, 1.0)[..., None]
    delta_cam = np.stack([dx, dy, np.zeros_like(dx)], axis=-1) * alpha
    P_cam_fused = P_cam + delta_cam
    p3_fused = (P_cam_fused - t_cam[None, None, :]) @ R_cam  # back to Y-up world

    # Canonical orientation alignment into MuJoCo Z-up (-Y = forward, +X = athlete left, +Z = up)
    # Build canonical world frame from exercise kinematics
    hip_mid = 0.5 * (p3_fused[:, 6] + p3_fused[:, 7])
    sho_mid = 0.5 * (p3_fused[:, 0] + p3_fused[:, 1])
    if anim_id == "flat_barbell_bench":
        # Supine: head -> pelvis defines -Y -> +Y? No: pelvis at -Y, head at +Y (matching makeSupineBenchPose)
        axis_y_mj = _safe_norm(np.mean(sho_mid - hip_mid, axis=0))  # torso axis toward head (+Y in MJ)
        lr_vec = np.mean(p3_fused[:, 0] - p3_fused[:, 1], axis=0)  # L - R (+X in MJ)
        axis_x_mj = _safe_norm(lr_vec - np.dot(lr_vec, axis_y_mj) * axis_y_mj)
        axis_z_mj = _safe_norm(np.cross(axis_x_mj, axis_y_mj))  # chest up (+Z)
        axis_y_mj = _safe_norm(np.cross(axis_z_mj, axis_x_mj))
        R_canon = np.stack([axis_x_mj, axis_y_mj, axis_z_mj], axis=0)  # rows = MJ X, Y, Z in Y-up
    else:
        # Upright / prone / lunge: Y-up gravity -> +Z in MuJoCo; forward from cross(left_vec, up) or mean spine
        up_vec = np.array([0.0, 1.0, 0.0], dtype=np.float64)
        if anim_id in ("mountain_climber", "worlds_greatest_stretch"):
            # Torso points forward (-Y in MJ)
            fwd_raw = np.mean(sho_mid - hip_mid, axis=0)
            fwd_raw[1] = 0.0
            fwd_mj = _safe_norm(fwd_raw)  # equals -Y_mj
        else:
            # Facing direction from shoulder L-R cross up: in Y-up, (+X_left) x (+Y_up) = +Z_fwd
            lr_raw = np.mean(p3_fused[:, 0] - p3_fused[:, 1], axis=0)
            lr_raw[1] = 0.0
            lr_u = _safe_norm(lr_raw)
            fwd_mj = _safe_norm(np.cross(lr_u, up_vec))
        y_mj = -fwd_mj
        x_mj = _safe_norm(np.cross(y_mj, up_vec))
        z_mj = _safe_norm(np.cross(x_mj, y_mj))
        R_canon = np.stack([x_mj, y_mj, z_mj], axis=0)

    def to_mj(pts: np.ndarray) -> np.ndarray:
        return pts @ R_canon.T

    mj_12 = to_mj(p3_fused)
    mj_head = to_mj(head_3d)

    # Enforce exact RIG_DIMS segment lengths along fused directions (eliminates monocular stretch!)
    def clamp_limb(root: np.ndarray, mid: np.ndarray, end: np.ndarray, l1: float, l2: float):
        d1 = np.array([_safe_norm(mid[i] - root[i]) for i in range(len(root))])
        mid_c = root + l1 * d1
        d2 = np.array([_safe_norm(end[i] - mid[i]) for i in range(len(root))])
        end_c = mid_c + l2 * d2
        return mid_c, end_c

    hip_c = 0.5 * (mj_12[:, 6] + mj_12[:, 7])
    sho_c = 0.5 * (mj_12[:, 0] + mj_12[:, 1])
    tho_c = hip_c + RIG_DIMS["torsoHeight"] * np.array([_safe_norm(sho_c[i] - hip_c[i]) for i in range(n)])
    head_c = tho_c + 0.20 * np.array([_safe_norm(mj_head[i] - sho_c[i]) for i in range(n)])

    # Re-center shoulders & hips at exact RIG_DIMS half-widths around thorax & pelvis
    lr_dir = np.array([_safe_norm(mj_12[i, 0] - mj_12[i, 1]) for i in range(n)])
    sho_l = tho_c - 0.022 * np.array([_safe_norm(tho_c[i] - hip_c[i]) for i in range(n)]) + RIG_DIMS["shoulderHalfWidth"] * lr_dir
    sho_r = tho_c - 0.022 * np.array([_safe_norm(tho_c[i] - hip_c[i]) for i in range(n)]) - RIG_DIMS["shoulderHalfWidth"] * lr_dir
    hip_lr = np.array([_safe_norm(mj_12[i, 6] - mj_12[i, 7]) for i in range(n)])
    hip_l = hip_c + RIG_DIMS["hipHalfWidth"] * hip_lr
    hip_r = hip_c - RIG_DIMS["hipHalfWidth"] * hip_lr

    elb_l, wri_l = clamp_limb(sho_l, mj_12[:, 2], mj_12[:, 4], RIG_DIMS["upperArm"], RIG_DIMS["forearm"])
    elb_r, wri_r = clamp_limb(sho_r, mj_12[:, 3], mj_12[:, 5], RIG_DIMS["upperArm"], RIG_DIMS["forearm"])
    kne_l, ank_l = clamp_limb(hip_l, mj_12[:, 8], mj_12[:, 10], RIG_DIMS["thigh"], RIG_DIMS["shin"])
    kne_r, ank_r = clamp_limb(hip_r, mj_12[:, 9], mj_12[:, 11], RIG_DIMS["thigh"], RIG_DIMS["shin"])

    # Ground vertical & XY alignment to station surface
    _, surf_z, _ = EXERCISE_STATIONS[anim_id]
    if anim_id == "flat_barbell_bench":
        # Center pelvis on bench surface (pelvis capsule bottom >= surf_z -> pelvis center ~ surf_z + 0.115)
        pel_mean_xy = np.mean(hip_c[:, :2], axis=0)
        z_shift = (surf_z + 0.115) - float(np.mean(hip_c[:, 2]))
        shift = np.array([-pel_mean_xy[0], -0.14 - pel_mean_xy[1], z_shift])
    else:
        # Lowest ankle sole (ankle_z - 0.058) lands cleanly at surf_z
        min_sole_z = float(np.percentile(np.minimum(ank_l[:, 2], ank_r[:, 2]) - 0.058, 10))
        if anim_id in ("mountain_climber", "burpee"):
            min_hand_z = float(np.percentile(np.minimum(wri_l[:, 2], wri_r[:, 2]) - 0.028, 10))
            min_sole_z = min(min_sole_z, min_hand_z)
        pel_mean_xy = np.mean(hip_c[:, :2], axis=0)
        shift = np.array([-pel_mean_xy[0], -pel_mean_xy[1], surf_z - min_sole_z])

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
    return targets, {"k2d_12": k2d_12, "scores_12": scores_12}


# ---------------------------------------------------------------------------
# 2-Pass MuJoCo + Mink QP Trajectory Optimizer
# ---------------------------------------------------------------------------
def solve_mink_trajectory(
    anim_id: str,
    targets: dict[str, np.ndarray],
    duration_s: float,
    n_out: int = 96,
    belt_travel_m: float = 0.0,
) -> tuple[mujoco.MjModel, np.ndarray, dict[str, Any]]:
    """
    Runs 2-pass MuJoCo + Mink QP trajectory optimization:
      Pass 1: 2x wrapped-cycle solve with ConfigurationLimit, VelocityLimit,
              CollisionAvoidanceLimit, and phase-based contact pinning.
      Pass 2: C2 periodic CubicSpline smoothing + 3-iter Mink feasibility projection.
    """
    station, surf_z, env_geom = EXERCISE_STATIONS[anim_id]
    model, data = load_spike_model(station)
    config = mink.Configuration(model)

    n_in = len(targets["pelvis"])
    # Resample input targets cleanly to n_out frames
    t_in = np.linspace(0.0, 1.0, n_in, endpoint=True)
    t_out = np.linspace(0.0, 1.0, n_out, endpoint=False)
    T: dict[str, np.ndarray] = {}
    for k, arr in targets.items():
        res = np.empty((n_out, 3), dtype=np.float64)
        for c in range(3):
            res[:, c] = np.interp(t_out, t_in, arr[:, c])
        T[k] = res

    # Detect contact masks and apply contact pinning to targets
    stance_l = np.zeros(n_out, dtype=bool)
    stance_r = np.zeros(n_out, dtype=bool)
    hand_plant_l = np.zeros(n_out, dtype=bool)
    hand_plant_r = np.zeros(n_out, dtype=bool)

    if anim_id == "cardio_run":
        # Stance is lower 40% of ankle height trajectory per foot; enforce circularly-contiguous zero-slip belt travel
        thr_l = float(np.percentile(T["ankle_l"][:, 2], 40))
        thr_r = float(np.percentile(T["ankle_r"][:, 2], 40))
        stance_l = T["ankle_l"][:, 2] <= thr_l
        stance_r = T["ankle_r"][:, 2] <= thr_r
        for side, mask in (("ankle_l", stance_l), ("ankle_r", stance_r)):
            T[side][mask, 2] = surf_z + 0.062
            if np.any(mask) and belt_travel_m > 0:
                # Circular mean index of stance phase
                angs = np.where(mask)[0] * (2.0 * math.pi / n_out)
                mid_ang = math.atan2(float(np.mean(np.sin(angs))), float(np.mean(np.cos(angs))))
                mid_idx = int(round((mid_ang % (2.0 * math.pi)) / (2.0 * math.pi) * n_out)) % n_out
                y_mid = float(np.mean(T[side][mask, 1]))
                for k_i in np.where(mask)[0]:
                    diff_i = ((k_i - mid_idx + n_out // 2) % n_out) - n_out // 2
                    T[side][k_i, 1] = y_mid + belt_travel_m * (diff_i / n_out)
                # Blend non-stance frames smoothly back to periodic endpoints
                sw_idxs = np.where(~mask)[0]
                if len(sw_idxs) > 0 and np.any(mask):
                    pass  # CubicSpline in Pass 2 + Mink ensures smooth swing return
    elif anim_id == "mountain_climber":
        hand_plant_l[:] = True
        hand_plant_r[:] = True
        for side in ("wrist_l", "wrist_r"):
            xy = np.mean(T[side][:, :2], axis=0)
            T[side][:, 0] = xy[0]
            T[side][:, 1] = xy[1]
            T[side][:, 2] = surf_z + 0.042
        # Clamp ankles >= surf_z + 0.058
        T["ankle_l"][:, 2] = np.maximum(T["ankle_l"][:, 2], surf_z + 0.058)
        T["ankle_r"][:, 2] = np.maximum(T["ankle_r"][:, 2], surf_z + 0.058)
        # Ensure authentic plank incline (shoulders higher than pelvis)
        T["thorax"][:, 2] = np.maximum(T["thorax"][:, 2], T["pelvis"][:, 2] + 0.06)
    elif anim_id == "burpee":
        # Hands planted when within 12cm of mat; feet planted when within 10cm of mat
        hand_plant_l = T["wrist_l"][:, 2] <= (surf_z + 0.12)
        hand_plant_r = T["wrist_r"][:, 2] <= (surf_z + 0.12)
        stance_l = T["ankle_l"][:, 2] <= (surf_z + 0.11)
        stance_r = T["ankle_r"][:, 2] <= (surf_z + 0.11)
        for side, mask in (("wrist_l", hand_plant_l), ("wrist_r", hand_plant_r)):
            if np.any(mask):
                xy = np.median(T[side][mask, :2], axis=0)
                T[side][mask, 0] = xy[0]
                T[side][mask, 1] = xy[1]
                T[side][mask, 2] = surf_z + 0.042
        for side, mask in (("ankle_l", stance_l), ("ankle_r", stance_r)):
            if np.any(mask):
                xy = np.median(T[side][mask, :2], axis=0)
                T[side][mask, 0] = xy[0]
                T[side][mask, 1] = xy[1]
                T[side][mask, 2] = surf_z + 0.058
        # Enforce bilateral symmetry for clean burpee
        for l_k, r_k in [("wrist_l", "wrist_r"), ("elbow_l", "elbow_r"), ("knee_l", "knee_r"), ("ankle_l", "ankle_r")]:
            avg_y = 0.5 * (T[l_k][:, 1] + T[r_k][:, 1])
            avg_z = 0.5 * (T[l_k][:, 2] + T[r_k][:, 2])
            half_x = 0.5 * np.abs(T[l_k][:, 0] - T[r_k][:, 0])
            T[l_k][:, 0], T[r_k][:, 0] = half_x, -half_x
            T[l_k][:, 1], T[r_k][:, 1] = avg_y, avg_y
            T[l_k][:, 2], T[r_k][:, 2] = avg_z, avg_z
    elif anim_id == "worlds_greatest_stretch":
        # Front foot (L) and rear foot (R) + right hand planted on mat
        stance_l[:] = True
        stance_r[:] = True
        hand_plant_r[:] = True
        for side, z_off in (("ankle_l", 0.058), ("ankle_r", 0.145), ("wrist_r", 0.042)):
            xy = np.median(T[side][:, :2], axis=0)
            T[side][:, 0] = xy[0]
            T[side][:, 1] = xy[1]
            T[side][:, 2] = surf_z + z_off
    elif anim_id == "flat_barbell_bench":
        # Supine pelvis & thorax on bench top (surf_z=0.441), feet on floor (z=0.058), rigid barbell symmetry
        T["pelvis"][:, 0] = 0.0
        T["pelvis"][:, 1] = -0.14
        T["pelvis"][:, 2] = surf_z + 0.115
        T["thorax"][:, 0] = 0.0
        T["thorax"][:, 1] = 0.28
        T["thorax"][:, 2] = surf_z + 0.125
        T["head"][:, 0] = 0.0
        T["head"][:, 1] = 0.50
        T["head"][:, 2] = surf_z + 0.11
        stance_l[:] = True
        stance_r[:] = True
        T["ankle_l"][:] = np.array([0.22, -0.54, 0.058])
        T["ankle_r"][:] = np.array([-0.22, -0.54, 0.058])
        T["knee_l"][:] = np.array([0.20, -0.42, 0.45])
        T["knee_r"][:] = np.array([-0.20, -0.42, 0.45])
        # Rigid barbell coupling: symmetric X=+-0.34m, identical Y & Z
        bar_y = 0.5 * (T["wrist_l"][:, 1] + T["wrist_r"][:, 1])
        bar_z = 0.5 * (T["wrist_l"][:, 2] + T["wrist_r"][:, 2])
        # Clamp bar height to realistic chest touch .. lockout [surf_z + 0.24 .. surf_z + 0.62]
        bar_z = np.clip(bar_z, surf_z + 0.24, surf_z + 0.62)
        T["wrist_l"][:, 0], T["wrist_l"][:, 1], T["wrist_l"][:, 2] = 0.34, bar_y, bar_z
        T["wrist_r"][:, 0], T["wrist_r"][:, 1], T["wrist_r"][:, 2] = -0.34, bar_y, bar_z

    # Initialize configuration near frame 0
    config.update_from_keyframe("home") if False else None
    q0 = model.qpos0.copy()
    q0[:3] = T["pelvis"][0]
    if anim_id == "flat_barbell_bench":
        # Supine: rotate pelvis -90 deg around X so +Z torso points toward +Y (head) and -Y chest faces +Z (up)
        # Wait: in MJ, standing chest faces -Y, head is +Z. Rotate +90 deg around X:
        # +Z -> -Y? No, around +X by -90 deg: (0,0,1) -> (0,+1,0) [head at +Y], (0,-1,0) -> (0,0,+1) [chest faces +Z up]!
        rot_supine = Rotation.from_euler("x", -90.0, degrees=True).as_quat()  # xyzw
        q0[3:7] = [rot_supine[3], rot_supine[0], rot_supine[1], rot_supine[2]]
    elif anim_id in ("mountain_climber", "worlds_greatest_stretch"):
        rot_plank = Rotation.from_euler("x", 68.0, degrees=True).as_quat()
        q0[3:7] = [rot_plank[3], rot_plank[0], rot_plank[1], rot_plank[2]]
    config.update(q0)

    forbidden_body, body_env = build_collision_pairs(model, anim_id, [env_geom])
    col_body_limit = mink.CollisionAvoidanceLimit(
        model,
        geom_pairs=forbidden_body,
        gain=0.85,
        minimum_distance_from_collisions=0.008,
        collision_detection_distance=0.05,
        bound_relaxation=0.0,
    )
    col_env_limit = mink.CollisionAvoidanceLimit(
        model,
        geom_pairs=body_env,
        gain=0.90,
        minimum_distance_from_collisions=0.002,
        collision_detection_distance=0.06,
        bound_relaxation=0.0,
    )
    rom_limit = mink.ConfigurationLimit(model, gain=0.95)
    limits = [rom_limit, col_body_limit, col_env_limit]

    # Per-DOF PostureTask cost: keep unconstrained axial twist / wrist / neck DOFs tightly regularized
    posture_cost = np.full(model.nv, 0.12, dtype=np.float64)
    posture_cost[:6] = 0.0  # don't pull free root back to q0!
    for j in range(1, model.njnt):
        jname = mujoco.mj_id2name(model, mujoco.mjtObj.mjOBJ_JOINT, j)
        vadr = int(model.jnt_dofadr[j])
        if any(tok in jname for tok in ("wrist_", "forearm_", "_rot", "clav_", "neck_", "head_", "ankle_", "ball_")):
            posture_cost[vadr] = 2.5

    # Define Mink FrameTasks + PostureTask
    t_pelvis = mink.FrameTask("site_pelvis", "site", position_cost=12.0, orientation_cost=0.0, lm_damping=2e-2)
    t_thorax = mink.FrameTask("site_thorax", "site", position_cost=12.0, orientation_cost=0.0, lm_damping=2e-2)
    t_head = mink.FrameTask("site_head", "site", position_cost=3.0, orientation_cost=0.0, lm_damping=2e-2)
    t_hand_l = mink.FrameTask("site_wrist_l", "site", position_cost=12.0, orientation_cost=0.0, lm_damping=2e-2)
    t_hand_r = mink.FrameTask("site_wrist_r", "site", position_cost=12.0, orientation_cost=0.0, lm_damping=2e-2)
    t_elb_l = mink.FrameTask("site_elbow_l", "site", position_cost=3.0, orientation_cost=0.0, lm_damping=2e-2)
    t_elb_r = mink.FrameTask("site_elbow_r", "site", position_cost=3.0, orientation_cost=0.0, lm_damping=2e-2)
    t_kne_l = mink.FrameTask("site_knee_l", "site", position_cost=3.5, orientation_cost=0.0, lm_damping=2e-2)
    t_kne_r = mink.FrameTask("site_knee_r", "site", position_cost=3.5, orientation_cost=0.0, lm_damping=2e-2)
    t_ank_l = mink.FrameTask("site_ankle_l", "site", position_cost=14.0, orientation_cost=0.0, lm_damping=2e-2)
    t_ank_r = mink.FrameTask("site_ankle_r", "site", position_cost=14.0, orientation_cost=0.0, lm_damping=2e-2)
    t_posture = mink.PostureTask(model, cost=posture_cost)
    t_posture.set_target(q0)

    tasks = [t_pelvis, t_thorax, t_head, t_hand_l, t_hand_r, t_elb_l, t_elb_r, t_kne_l, t_kne_r, t_ank_l, t_ank_r, t_posture]

    dt_ik = 0.16

    def set_targets_at(idx: int) -> None:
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

    def push_out_of_collision(max_iters: int = 8, target_dist: float = 0.006) -> None:
        fromto = np.zeros(6, dtype=np.float64)
        normal = np.zeros(3, dtype=np.float64)
        jac1 = np.zeros((3, model.nv), dtype=np.float64)
        jac2 = np.zeros((3, model.nv), dtype=np.float64)
        for _ in range(max_iters):
            moved = False
            data.qpos[:] = config.q
            mujoco.mj_forward(model, data)
            dq_acc = np.zeros(model.nv, dtype=np.float64)
            for g1_list, g2_list in forbidden_body:
                g1 = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, g1_list[0])
                g2 = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, g2_list[0])
                d = float(mujoco.mj_geomDistance(model, data, g1, g2, 0.05, fromto))
                if d < target_dist:
                    row = compute_contact_normal_jacobian(model, data, g1, g2, fromto, normal, jac1, jac2)
                    # When d < 0, MuJoCo flips fromto normal inward; outward sign is +1 if d >= 0 else -1
                    outward = 1.0 if d >= 0.0 else -1.0
                    row_j = outward * row
                    row_j[:6] = 0.0
                    nj2 = float(np.dot(row_j, row_j))
                    if nj2 > 1e-8:
                        dq_acc += ((target_dist - d) * 0.75 / nj2) * row_j
                        moved = True
            if not moved:
                break
            config.integrate_inplace(dq_acc, 1.0)
            # Clamp to joint limits
            q_tmp = config.q.copy()
            for j in range(1, model.njnt):
                if model.jnt_limited[j]:
                    qa = int(model.jnt_qposadr[j])
                    q_tmp[qa] = float(np.clip(q_tmp[qa], model.jnt_range[j, 0], model.jnt_range[j, 1]))
            config.update(q_tmp)

    # Pass 1: 2x wrapped cycle QP solve (1st cycle warms up, 2nd cycle captured)
    q_pass1 = np.zeros((n_out, model.nq), dtype=np.float64)
    for cycle_rep in range(2):
        for i in range(n_out):
            set_targets_at(i)
            n_sub = 16 if (cycle_rep == 0 and i == 0) else 6
            for _ in range(n_sub):
                push_out_of_collision(max_iters=3, target_dist=0.005)
                vel = mink.solve_ik(config, tasks, dt_ik, solver="daqp", damping=2e-2, limits=limits)
                config.integrate_inplace(vel, dt_ik)
            push_out_of_collision(max_iters=5, target_dist=0.006)
            if cycle_rep == 1:
                q_pass1[i] = config.q.copy()

    # Pass 2: C2 periodic CubicSpline smoothing on qpos + 4-iter Mink feasibility projection
    for i in range(1, n_out):
        if np.dot(q_pass1[i, 3:7], q_pass1[i - 1, 3:7]) < 0:
            q_pass1[i, 3:7] *= -1.0
    q_wrap = np.vstack([q_pass1, q_pass1[0:1].copy()])
    if np.dot(q_wrap[-1, 3:7], q_wrap[-2, 3:7]) < 0:
        q_wrap[-1, 3:7] *= -1.0
    t_wrap = np.linspace(0.0, 1.0, n_out + 1, endpoint=True)
    cs = CubicSpline(t_wrap, q_wrap, axis=0, bc_type="periodic")
    q_smooth = cs(t_out)
    for i in range(n_out):
        q_smooth[i, 3:7] /= max(float(np.linalg.norm(q_smooth[i, 3:7])), 1e-12)

    q_final = np.zeros_like(q_smooth)
    # In Pass 2 feasibility projection, track the smooth periodic spline while prioritizing CollisionAvoidance + ROM
    t_smooth_reg = mink.PostureTask(model, cost=np.concatenate([np.full(6, 0.0), np.full(model.nv - 6, 4.0)]))
    tasks_p2 = [t_pelvis, t_thorax, t_head, t_hand_l, t_hand_r, t_elb_l, t_elb_r, t_kne_l, t_kne_r, t_ank_l, t_ank_r, t_smooth_reg]
    for i in range(n_out):
        config.update(q_smooth[i])
        push_out_of_collision(max_iters=6, target_dist=0.006)
        t_smooth_reg.set_target(config.q.copy())
        set_targets_at(i)
        for _ in range(4):
            vel = mink.solve_ik(config, tasks_p2, dt_ik * 0.35, solver="daqp", damping=3e-2, limits=limits)
            config.integrate_inplace(vel, dt_ik * 0.35)
        push_out_of_collision(max_iters=6, target_dist=0.006)
        # Exact surface-penetration safety lift (0.0mm residual env penetration)
        data.qpos[:] = config.q
        mujoco.mj_forward(model, data)
        min_d_env = 0.0
        for bg in BODY_GEOMS:
            g1 = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, bg)
            g2 = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, env_geom)
            fromto = np.zeros(6, dtype=np.float64)
            d_e = float(mujoco.mj_geomDistance(model, data, g1, g2, 1.0, fromto))
            if d_e < min_d_env:
                min_d_env = d_e
        if min_d_env < -0.0005:
            q_lifted = config.q.copy()
            q_lifted[2] += (-min_d_env + 0.0005)
            config.update(q_lifted)
        q_final[i] = config.q.copy()

    # Final periodic wrap polish on joints + surface safety lift
    for i in range(1, n_out):
        if np.dot(q_final[i, 3:7], q_final[i - 1, 3:7]) < 0:
            q_final[i, 3:7] *= -1.0
    wrap_deg = float(np.degrees(np.max(np.abs(q_final[0, 7:] - q_final[-1, 7:]))))
    if wrap_deg > 8.0:
        # Smoothly bridge the last 4 and first 4 frames toward the circular midpoint across the wrap
        q_mid = 0.5 * (q_final[0] + q_final[-1])
        q_mid[3:7] /= max(float(np.linalg.norm(q_mid[3:7])), 1e-12)
        for k_w, alpha in [(n_out - 4, 0.2), (n_out - 3, 0.4), (n_out - 2, 0.65), (n_out - 1, 0.9), (0, 0.9), (1, 0.65), (2, 0.4), (3, 0.2)]:
            q_b = (1.0 - alpha) * q_final[k_w] + alpha * q_mid
            q_b[3:7] /= max(float(np.linalg.norm(q_b[3:7])), 1e-12)
            config.update(q_b)
            push_out_of_collision(max_iters=6, target_dist=0.008)
            data.qpos[:] = config.q
            mujoco.mj_forward(model, data)
            min_d_env = 0.0
            for bg in BODY_GEOMS:
                g1 = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, bg)
                g2 = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, env_geom)
                fromto = np.zeros(6, dtype=np.float64)
                d_e = float(mujoco.mj_geomDistance(model, data, g1, g2, 1.0, fromto))
                if d_e < min_d_env:
                    min_d_env = d_e
            if min_d_env < -0.0005:
                q_lifted = config.q.copy()
                q_lifted[2] += (-min_d_env + 0.0005)
                config.update(q_lifted)
            q_final[k_w] = config.q.copy()

    audit = audit_mj_trajectory(
        model,
        q_final,
        anim_id=anim_id,
        surface_name=station,
        surface_z=surf_z,
        env_geom_name=env_geom,
        stance_mask_l=stance_l,
        stance_mask_r=stance_r,
        hand_plant_l=hand_plant_l,
        hand_plant_r=hand_plant_r,
        belt_travel_m=belt_travel_m,
    )
    return model, q_final, audit


def extract_mj_12_kpts(model: mujoco.MjModel, q_seq: np.ndarray) -> np.ndarray:
    data = mujoco.MjData(model)
    site_names = [
        "site_shoulder_l", "site_shoulder_r", "site_elbow_l", "site_elbow_r",
        "site_wrist_l", "site_wrist_r", "site_hip_l", "site_hip_r",
        "site_knee_l", "site_knee_r", "site_ankle_l", "site_ankle_r",
    ]
    sids = [mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, s) for s in site_names]
    out = np.zeros((len(q_seq), 12, 3), dtype=np.float64)
    for i, q in enumerate(q_seq):
        data.qpos[:] = q
        mujoco.mj_forward(model, data)
        for k, sid in enumerate(sids):
            out[i, k] = data.site_xpos[sid]
    return out


# ---------------------------------------------------------------------------
# Method 2: ACCAD / CMU / Mesh2Motion Extraction -> MuJoCo/Mink Targets
# ---------------------------------------------------------------------------
def build_method2_targets(source_kind: str) -> tuple[str, dict[str, np.ndarray], float, float, str]:
    """
    Returns (anim_id, targets_mj, duration_s, belt_travel_m, license_label).
    """
    if source_kind == "accad_run":
        bvh = load_bvh(ASSETS_EVAL / "accad" / "Male1" / "Male1_C03_Run.bvh")
        names = bvh["joint_names"]
        P = bvh["positions"]  # [F, J, 3] BVH Y-up
        jidx = {n: i for i, n in enumerate(names)}
        # Detect clean 1 L+R stride cycle from LeftFoot - RightFoot forward separation
        lf_z = P[:, jidx["LeftFoot"], 2] - P[:, jidx["Hips"], 2]
        rf_z = P[:, jidx["RightFoot"], 2] - P[:, jidx["Hips"], 2]
        # Find 2 consecutive positive peaks of LeftFoot forward (or Z diff)
        diff = lf_z - rf_z
        # In ACCAD C03_Run, athlete runs along +Z or +X; use norm of foot-hip projection onto pelvis velocity
        vel_hip = np.mean(P[-1, jidx["Hips"]] - P[0, jidx["Hips"]])
        run_dir = _safe_norm(P[-1, jidx["Hips"]] - P[0, jidx["Hips"]])
        run_dir[1] = 0.0
        run_dir = _safe_norm(run_dir)
        prog_l = (P[:, jidx["LeftFoot"]] - P[:, jidx["Hips"]]) @ run_dir
        prog_r = (P[:, jidx["RightFoot"]] - P[:, jidx["Hips"]]) @ run_dir
        sig = prog_l - prog_r
        pks = [i for i in range(2, len(sig) - 2) if sig[i] > 0.2 and sig[i] >= sig[i - 1] and sig[i] >= sig[i + 1]]
        a, b = (pks[0], pks[1]) if len(pks) >= 2 else (4, len(P) - 4)
        cycle_P = P[a : b + 1]
        dur_s = (b - a) * bvh["dt"]
        belt_m = float(np.linalg.norm((cycle_P[-1, jidx["Hips"], [0, 2]] - cycle_P[0, jidx["Hips"], [0, 2]])))
        # Strip horizontal root drift & orient run_dir -> -Y in MuJoCo (Z_sh -> -Y_mj)
        hip0 = cycle_P[:, jidx["Hips"]].copy()
        cycle_P = cycle_P - np.stack([hip0[:, 0], np.zeros(len(cycle_P)), hip0[:, 2]], axis=1)[:, None, :]
        up = np.array([0.0, 1.0, 0.0])
        y_mj = -run_dir  # +run_dir = forward = -Y_mj
        x_mj = _safe_norm(np.cross(y_mj, up))
        z_mj = _safe_norm(np.cross(x_mj, y_mj))
        R_mj = np.stack([x_mj, y_mj, z_mj], axis=0)

        def get_j(nm: str) -> np.ndarray:
            return cycle_P[:, jidx[nm]] @ R_mj.T

        min_foot_z = float(min(np.min(get_j("LeftFoot")[:, 2]), np.min(get_j("RightFoot")[:, 2])))
        z_off = SURFACE_Z["treadmill"] + 0.058 - min_foot_z
        targets = {
            "pelvis": get_j("Hips") + [0, 0, z_off],
            "thorax": get_j("Spine1") + [0, 0, z_off],
            "head": get_j("Head") + [0, 0, z_off],
            "elbow_l": get_j("LeftForeArm") + [0, 0, z_off],
            "elbow_r": get_j("RightForeArm") + [0, 0, z_off],
            "wrist_l": get_j("LeftHand") + [0, 0, z_off],
            "wrist_r": get_j("RightHand") + [0, 0, z_off],
            "knee_l": get_j("LeftLeg") + [0, 0, z_off],
            "knee_r": get_j("RightLeg") + [0, 0, z_off],
            "ankle_l": get_j("LeftFoot") + [0, 0, z_off],
            "ankle_r": get_j("RightFoot") + [0, 0, z_off],
        }
        return "cardio_run", targets, round(dur_s, 3), round(belt_m, 3), "ACCAD Male1_C03_Run (CC BY 3.0)"

    if source_kind == "m2m_jog":
        g = load_glb_animation(MOCAP_SCRATCH / "jog_raw.glb", n_samples=64)
        jidx = {n: i for i, n in enumerate(g["joint_names"])}
        P = g["positions"]
        # M2M GLB is Y-up facing +Z; scale stature from standing thigh+shin length to exact RIG_DIMS
        leg_len = float(np.median(
            np.linalg.norm(P[:, jidx["calf_l"]] - P[:, jidx["thigh_l"]], axis=1) +
            np.linalg.norm(P[:, jidx["foot_l"]] - P[:, jidx["calf_l"]], axis=1)
        ))
        P = P * ((RIG_DIMS["thigh"] + RIG_DIMS["shin"]) / max(leg_len, 0.2))
        # Strip horizontal drift & map Y-up -> MuJoCo Z-up
        hip_p = P[:, jidx["pelvis"]].copy()
        P = P - np.stack([hip_p[:, 0], np.zeros(len(P)), hip_p[:, 2]], axis=1)[:, None, :]
        P_mj = sh_to_mj(P)
        min_foot_z = float(min(np.min(P_mj[:, jidx["foot_l"], 2]), np.min(P_mj[:, jidx["foot_r"], 2])))
        z_off = SURFACE_Z["treadmill"] + 0.058 - min_foot_z
        targets = {
            "pelvis": P_mj[:, jidx["pelvis"]] + [0, 0, z_off],
            "thorax": P_mj[:, jidx["spine_03"]] + [0, 0, z_off],
            "head": P_mj[:, jidx["head"]] + [0, 0, z_off],
            "elbow_l": P_mj[:, jidx["lowerarm_l"]] + [0, 0, z_off],
            "elbow_r": P_mj[:, jidx["lowerarm_r"]] + [0, 0, z_off],
            "wrist_l": P_mj[:, jidx["hand_l"]] + [0, 0, z_off],
            "wrist_r": P_mj[:, jidx["hand_r"]] + [0, 0, z_off],
            "knee_l": P_mj[:, jidx["calf_l"]] + [0, 0, z_off],
            "knee_r": P_mj[:, jidx["calf_r"]] + [0, 0, z_off],
            "ankle_l": P_mj[:, jidx["foot_l"]] + [0, 0, z_off],
            "ankle_r": P_mj[:, jidx["foot_r"]] + [0, 0, z_off],
        }
        return "cardio_run", targets, round(g["duration_s"], 3), 1.85, "Mesh2Motion jog_raw.glb (CC0-1.0)"

    if source_kind == "m2m_burpee":
        g = load_glb_animation(ASSETS_EVAL / "m2m_burpee_dec.glb", n_samples=72)
        jidx = {n: i for i, n in enumerate(g["joint_names"])}
        P = g["positions"]
        leg_len = float(np.median(
            np.linalg.norm(P[:, jidx["calf_l"]] - P[:, jidx["thigh_l"]], axis=1) +
            np.linalg.norm(P[:, jidx["foot_l"]] - P[:, jidx["calf_l"]], axis=1)
        ))
        P = P * ((RIG_DIMS["thigh"] + RIG_DIMS["shin"]) / max(leg_len, 0.2))
        P_mj = sh_to_mj(P)
        min_foot_z = float(min(np.min(P_mj[:, jidx["foot_l"], 2]) - 0.058, np.min(P_mj[:, jidx["foot_r"], 2]) - 0.058))
        min_hand_z = float(min(np.min(P_mj[:, jidx["hand_l"], 2]) - 0.028, np.min(P_mj[:, jidx["hand_r"], 2]) - 0.028))
        z_off = SURFACE_Z["mat"] - min(min_foot_z, min_hand_z)
        pel_xy = np.mean(P_mj[:, jidx["pelvis"], :2], axis=0)
        shift = np.array([-pel_xy[0], -pel_xy[1], z_off])
        targets = {
            "pelvis": P_mj[:, jidx["pelvis"]] + shift,
            "thorax": P_mj[:, jidx["spine_03"]] + shift,
            "head": P_mj[:, jidx["head"]] + shift,
            "elbow_l": P_mj[:, jidx["lowerarm_l"]] + shift,
            "elbow_r": P_mj[:, jidx["lowerarm_r"]] + shift,
            "wrist_l": P_mj[:, jidx["hand_l"]] + shift,
            "wrist_r": P_mj[:, jidx["hand_r"]] + shift,
            "knee_l": P_mj[:, jidx["calf_l"]] + shift,
            "knee_r": P_mj[:, jidx["calf_r"]] + shift,
            "ankle_l": P_mj[:, jidx["foot_l"]] + shift,
            "ankle_r": P_mj[:, jidx["foot_r"]] + shift,
        }
        return "burpee", targets, round(g["duration_s"], 3), 0.0, "Mesh2Motion m2m_burpee_dec.glb (CC0-1.0)"

    raise ValueError(source_kind)


def main() -> None:
    t0 = time.time()
    baseline_all = json.loads((SCRATCH_TMP / "baseline_5_poses.json").read_text(encoding="utf-8"))
    report: dict[str, Any] = {"exercises": {}, "method2_extras": {}}

    ref_2d_by_ex: dict[str, dict[str, Any]] = {}

    for anim_id in BENCHMARK_EXERCISES:
        t_ex = time.time()
        pa_path = SCRATCH_TMP / f"part_a_{anim_id}.json"
        if not pa_path.exists():
            print(f"[SKIP] Missing {pa_path} — Part A must complete first")
            continue
        part_a = json.loads(pa_path.read_text(encoding="utf-8"))
        cycle_frames, period_s = select_clean_cycle(part_a, anim_id)
        f0, f1 = cycle_frames[0]["frame"], cycle_frames[-1]["frame"]
        rtm_cache = SCRATCH_TMP / f"rtm_{anim_id}_{f0}_{f1}.json"
        rtm_data = run_rtmpose_on_cycle(part_a["videoPath"], [f["frame"] for f in cycle_frames], rtm_cache)

        targets_m1, ref_2d = align_and_fuse_video_targets(cycle_frames, rtm_data, anim_id)
        ref_2d_by_ex[anim_id] = ref_2d
        belt_m = 1.40 if anim_id == "cardio_run" else 0.0

        m1_model, m1_q, m1_audit = solve_mink_trajectory(
            anim_id, targets_m1, duration_s=period_s, n_out=96, belt_travel_m=belt_m
        )
        m1_kpts = extract_mj_12_kpts(m1_model, m1_q)
        m1_audit["duration_sec"] = round(period_s, 3)
        m1_audit["reproj_rmse_1080p_px"] = compute_best_2d_reproj_rmse(m1_kpts, ref_2d)

        base_audit = audit_baseline_9c31534e(anim_id, baseline_all[anim_id], ref_2d)

        report["exercises"][anim_id] = {
            "baseline_9c31534e": base_audit,
            "method1_rtmpose_mp_mink": m1_audit,
        }
        print(
            f"[{anim_id}] done in {time.time()-t_ex:.1f}s | "
            f"base_pen={base_audit['max_forbidden_pen_cm']}cm reproj={base_audit['reproj_rmse_1080p_px']}px | "
            f"M1_pen={m1_audit['max_forbidden_pen_cm']}cm reproj={m1_audit['reproj_rmse_1080p_px']}px "
            f"surf_pen={m1_audit['max_surface_pen_cm']}cm gap={m1_audit['surface_gap_cm']}cm"
        )

    # Method 2 benchmarks (ACCAD Run CC BY 3.0, Mesh2Motion Jog CC0-1.0, Mesh2Motion Burpee CC0-1.0)
    for src_kind in ("accad_run", "m2m_jog", "m2m_burpee"):
        t_m2 = time.time()
        anim_id, targets_m2, dur_s, belt_m, lic_label = build_method2_targets(src_kind)
        m2_model, m2_q, m2_audit = solve_mink_trajectory(
            anim_id, targets_m2, duration_s=dur_s, n_out=96, belt_travel_m=belt_m
        )
        m2_kpts = extract_mj_12_kpts(m2_model, m2_q)
        m2_audit["duration_sec"] = dur_s
        m2_audit["source"] = lic_label
        if anim_id in ref_2d_by_ex:
            m2_audit["reproj_rmse_1080p_px"] = compute_best_2d_reproj_rmse(m2_kpts, ref_2d_by_ex[anim_id])
        report["method2_extras"][src_kind] = m2_audit
        print(
            f"[Method 2: {src_kind} -> {anim_id}] {time.time()-t_m2:.1f}s | "
            f"dur={dur_s}s pen={m2_audit['max_forbidden_pen_cm']}cm "
            f"surf_pen={m2_audit['max_surface_pen_cm']}cm gap={m2_audit['surface_gap_cm']}cm "
            f"slip={m2_audit['belt_slip_cm']}cm reproj={m2_audit.get('reproj_rmse_1080p_px')}px"
        )

    out_path = SCRATCH_TMP / "part_b_benchmark_results.json"
    out_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"\nCompleted Part B benchmark in {time.time()-t0:.1f}s -> {out_path}")


if __name__ == "__main__":
    main()
