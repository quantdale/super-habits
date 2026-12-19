"""
Stage 2 Methodology Spike — Part A: Native-FPS Shot-Cut Detection, Active-Window
Segmentation, and Autocorrelation/Peak Cadence Extraction.

Fixes the 6 fps + 1.17s Savitzky-Golay aliasing bug in c7344a31/extract_poses.py.
Evaluates the 10 timing-anomaly & complex benchmark exercises directly from
C:\\Users\\palac\\Desktop\\Exercise_Videos via c7344a31/exercise_video_map.json.
"""

from __future__ import annotations

from concurrent.futures import ProcessPoolExecutor, as_completed
import json
import math
import os
import sys
import time
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision as mp_vision
from scipy.signal import find_peaks, savgol_filter

VIDEO_MAP_PATH = Path(
    r"C:\Users\palac\.gemini\antigravity\brain\c7344a31-49bf-475e-9749-85770d5526bf\scratch\exercise_video_map.json"
)
MP_HEAVY_MODEL = Path(
    r"C:\Users\palac\.gemini\antigravity\brain\71df86f9-f35f-471a-ac2c-a2bc777e2af4\scratch\pose_landmarker_heavy.task"
)
SCRATCH_TMP = Path(
    r"C:\Users\palac\.gemini\antigravity\scratch\teamwork_tmp\a514c22a-0642-4dc6-8635-06efb91a1678"
)

# 10 timing-anomaly & benchmark exercises from M2 spec
TARGET_ANIM_IDS = [
    "cardio_run",
    "mountain_climber",
    "cardio_bike",
    "assault_air_bike",
    "jump_rope",
    "jumping_jack",
    "burpee",
    "worlds_greatest_stretch",
    "flat_barbell_bench",
    "turkish_get_up",
]

# Expected cycle semantics and realistic human cadence ranges (1 cycle = 1 L+R stride / crank rev / full rep)
EXPECTED_CYCLE_META: dict[str, dict[str, Any]] = {
    "cardio_run": {"unit": "stride_pair", "range_s": (0.60, 1.05), "old_s": 3.68, "pre_s": 0.92},
    "mountain_climber": {"unit": "stride_pair", "range_s": (0.70, 1.35), "old_s": 3.68, "pre_s": 1.45},
    "cardio_bike": {"unit": "crank_rev", "range_s": (0.60, 1.05), "old_s": 3.68, "pre_s": 1.15},
    "assault_air_bike": {"unit": "crank_rev", "range_s": (0.60, 1.05), "old_s": 3.68, "pre_s": 1.15},
    "jump_rope": {"unit": "bilateral_rep", "range_s": (0.40, 0.85), "old_s": 3.50, "pre_s": 0.72},
    "jumping_jack": {"unit": "bilateral_rep", "range_s": (0.70, 1.35), "old_s": 3.80, "pre_s": 0.92},
    "burpee": {"unit": "multi_stage_complex", "range_s": (2.20, 4.80), "old_s": 3.28, "pre_s": 3.60},
    "worlds_greatest_stretch": {"unit": "unilateral_rep", "range_s": (3.00, 7.50), "old_s": 4.00, "pre_s": 4.40},
    "flat_barbell_bench": {"unit": "bilateral_rep", "range_s": (2.00, 5.00), "old_s": 3.80, "pre_s": 3.00},
    "turkish_get_up": {"unit": "multi_stage_complex", "range_s": (5.50, 13.00), "old_s": 2.83, "pre_s": 4.40},
}

L_SHO, R_SHO = 11, 12
L_ELB, R_ELB = 13, 14
L_WRI, R_WRI = 15, 16
L_HIP, R_HIP = 23, 24
L_KNE, R_KNE = 25, 26
L_ANK, R_ANK = 27, 28
KEY_LMS = [0, L_SHO, R_SHO, L_ELB, R_ELB, L_WRI, R_WRI, L_HIP, R_HIP, L_KNE, R_KNE, L_ANK, R_ANK]


@dataclass
class ShotSegment:
    start_frame: int
    end_frame: int
    start_s: float
    end_s: float
    duration_s: float
    motion_energy: float
    motion_p90: float
    score: float


def detect_shots_and_motion(video_path: str) -> tuple[float, int, list[ShotSegment]]:
    """
    Fast single-pass native-FPS shot-cut & motion-energy detector.
    Downscales frames to 160x90 to scan entire multi-minute videos in ~0.5-2.0s.
    """
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise RuntimeError(f"Cannot open video: {video_path}")
    fps = float(cap.get(cv2.CAP_PROP_FPS) or 25.0)
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)

    prev_gray = None
    prev_hist = None
    frame_diffs: list[float] = []
    hist_diffs: list[float] = []
    sample_frames: list[int] = []

    # Sample at ~6 Hz using cap.grab() for 4-5x faster multi-minute video scanning
    scan_step = max(1, int(round(fps / 6.0)))
    idx = 0
    while True:
        if not cap.grab():
            break
        if idx % scan_step == 0:
            ok, bgr = cap.retrieve()
            if not ok:
                break
            small = cv2.resize(bgr, (160, 90), interpolation=cv2.INTER_AREA)
            gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255.0
            hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV)
            hist = cv2.calcHist([hsv], [0, 1], None, [16, 16], [0, 180, 0, 256])
            cv2.normalize(hist, hist, norm_type=cv2.NORM_L1)

            if prev_gray is not None:
                mad = float(np.mean(np.abs(gray - prev_gray)))
                hd = float(np.sum(np.abs(hist - prev_hist))) * 0.5
                frame_diffs.append(mad)
                hist_diffs.append(hd)
                sample_frames.append(idx)
            prev_gray = gray
            prev_hist = hist
        idx += 1
    cap.release()

    if len(frame_diffs) < 10:
        return fps, idx, [ShotSegment(0, max(0, idx - 1), 0.0, idx / fps, idx / fps, 0.0, 0.0, 0.0)]

    fd = np.array(frame_diffs, dtype=np.float64)
    hd = np.array(hist_diffs, dtype=np.float64)

    hd_med = float(np.median(hd))
    hd_mad = float(np.median(np.abs(hd - hd_med))) + 1e-6
    fd_med = float(np.median(fd))
    fd_mad = float(np.median(np.abs(fd - fd_med))) + 1e-6

    cut_sample_indices = [0]
    min_shot_samples = max(3, int(round(1.5 * (fps / scan_step))))
    for i in range(len(fd)):
        is_cut = (hd[i] > max(0.24, hd_med + 8.0 * hd_mad)) or (
            fd[i] > max(0.11, fd_med + 10.0 * fd_mad) and hd[i] > 0.12
        )
        if is_cut and (i + 1 - cut_sample_indices[-1]) >= min_shot_samples:
            cut_sample_indices.append(i + 1)
    cut_sample_indices.append(len(sample_frames) - 1)

    total_dur = idx / max(fps, 1.0)
    shots: list[ShotSegment] = []
    for k in range(len(cut_sample_indices) - 1):
        si = cut_sample_indices[k]
        ei = cut_sample_indices[k + 1]
        sf = sample_frames[si] if si < len(sample_frames) else 0
        ef = sample_frames[ei] if ei < len(sample_frames) else idx - 1
        if ei <= si + 4:
            continue
        seg_fd = fd[si:max(si + 1, ei - 1)]
        dur_s = (ef - sf) / fps
        if dur_s < 2.8:
            continue
        m_med = float(np.median(seg_fd))
        m_p90 = float(np.percentile(seg_fd, 90))
        t_start = sf / fps
        t_end = ef / fps
        intro_penalty = 0.55 if (total_dur > 45.0 and t_start < 3.0 and len(cut_sample_indices) > 3) else 1.0
        dur_bonus = min(dur_s / 10.0, 1.4)
        # Weight median motion energy higher than p90 so fade-ins don't beat actual exercise motion!
        score = (m_med * 0.65 + m_p90 * 0.35) * dur_bonus * intro_penalty
        shots.append(
            ShotSegment(
                start_frame=sf,
                end_frame=ef,
                start_s=round(t_start, 3),
                end_s=round(t_end, 3),
                duration_s=round(dur_s, 3),
                motion_energy=round(m_med, 5),
                motion_p90=round(m_p90, 5),
                score=round(score, 5),
            )
        )
    if not shots:
        shots.append(ShotSegment(0, idx - 1, 0.0, round(idx / fps, 3), round(idx / fps, 3), float(np.median(fd)), float(np.percentile(fd, 90)), 1.0))
    shots.sort(key=lambda s: s.score, reverse=True)
    return fps, idx, shots


def _angle_deg(a: np.ndarray, b: np.ndarray, c: np.ndarray) -> float:
    v1 = a - b
    v2 = c - b
    n1 = float(np.linalg.norm(v1))
    n2 = float(np.linalg.norm(v2))
    if n1 < 1e-6 or n2 < 1e-6:
        return 180.0
    return float(math.degrees(math.acos(np.clip(float(np.dot(v1, v2) / (n1 * n2)), -1.0, 1.0))))


def _create_image_landmarker() -> mp_vision.PoseLandmarker:
    opts = mp_vision.PoseLandmarkerOptions(
        base_options=mp_python.BaseOptions(
            model_asset_path=str(MP_HEAVY_MODEL),
            delegate=mp_python.BaseOptions.Delegate.CPU,
        ),
        running_mode=mp_vision.RunningMode.IMAGE,
        num_poses=1,
        min_pose_detection_confidence=0.40,
        min_pose_presence_confidence=0.40,
    )
    return mp_vision.PoseLandmarker.create_from_options(opts)


def rank_shots_by_pose_kinetics(
    video_path: str,
    shots: list[ShotSegment],
    src_fps: float,
    max_probe_shots: int = 8,
) -> list[tuple[ShotSegment, float]]:
    """
    Probes up to `max_probe_shots` candidate shots in a SINGLE sequential forward pass
    using 6 frames per shot (zero expensive 4K random H.264 seeks!).
    """
    landmarker = _create_image_landmarker()
    cands = sorted(shots, key=lambda s: s.duration_s * max(s.motion_energy, 0.001), reverse=True)[:max_probe_shots]

    # Map wanted probe frames -> shot index
    frame_to_shot: dict[int, int] = {}
    shot_frames: dict[int, list[tuple[list[list[float]], float]]] = {i: [] for i in range(len(cands))}
    for si, shot in enumerate(cands):
        trim = min(0.4, shot.duration_s * 0.08)
        f0 = max(shot.start_frame, int(round((shot.start_s + trim) * src_fps)))
        f1 = min(shot.end_frame, int(round((shot.end_s - trim) * src_fps)))
        if f1 <= f0 + 6:
            continue
        for fi in np.linspace(f0, f1, 6, dtype=int):
            frame_to_shot[int(fi)] = si

    if not frame_to_shot:
        landmarker.close()
        return [(s, 1.0) for s in cands]

    cap = cv2.VideoCapture(video_path)
    min_f, max_f = min(frame_to_shot.keys()), max(frame_to_shot.keys())
    if min_f > 0:
        cap.set(cv2.CAP_PROP_POS_FRAMES, min_f)
    fidx = min_f
    while fidx <= max_f:
        if not cap.grab():
            break
        if fidx in frame_to_shot:
            ok, bgr = cap.retrieve()
            if ok:
                si = frame_to_shot[fidx]
                h, w = bgr.shape[:2]
                if h > 360:
                    bgr = cv2.resize(bgr, (int(round(w * 360.0 / h)), 360), interpolation=cv2.INTER_AREA)
                rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
                res = landmarker.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb))
                if res.pose_landmarks:
                    ilm = res.pose_landmarks[0]
                    vis_m = float(np.mean([ilm[j].visibility for j in KEY_LMS]))
                    if vis_m >= 0.40:
                        shot_frames[si].append(([[p.x, p.y] for p in ilm], vis_m))
        fidx += 1
    cap.release()
    landmarker.close()

    ranked: list[tuple[ShotSegment, float]] = []
    for si, shot in enumerate(cands):
        items = shot_frames[si]
        if len(items) < 4:
            continue
        arr = np.array([x[0] for x in items], dtype=np.float64)
        vis_list = [x[1] for x in items]
        torso_h = max(0.05, float(np.median(np.linalg.norm(arr[:, L_SHO] - arr[:, L_HIP], axis=1))))
        excursion = float(
            np.sum(np.std(arr[:, [L_WRI, R_WRI, L_KNE, R_KNE, L_ANK, R_ANK, L_HIP, R_HIP], :], axis=0))
        ) / torso_h
        pose_score = excursion * (float(np.mean(vis_list)) ** 1.5) * min(1.3, shot.duration_s / 6.0)
        ranked.append((shot, round(pose_score, 4)))

    ranked.sort(key=lambda x: x[1], reverse=True)
    return ranked


def extract_shot_mediapipe_native(
    video_path: str,
    shot: ShotSegment,
    src_fps: float,
    max_window_s: float = 20.0,
) -> dict[str, Any]:
    """
    Runs MediaPipe PoseLandmarker Heavy at native FPS (24-30 fps; step=2 only if >35 fps)
    on a continuous shot segment, returning full 3D world + 2D image landmarks + visibility.
    """
    step = 2 if src_fps > 35.0 else 1
    eff_fps = src_fps / step

    # Pick centered or active sub-span of shot up to max_window_s (if very long continuous shot > 40s, center around 35% so coach intro is skipped)
    span_s = min(shot.duration_s, max_window_s)
    trim_s = min(0.3, shot.duration_s * 0.05)
    if shot.duration_s > max_window_s * 2.5:
        s_start_s = shot.start_s + shot.duration_s * 0.30
    else:
        s_start_s = shot.start_s + trim_s
    s_end_s = min(shot.end_s - trim_s, s_start_s + span_s)
    f_start = max(shot.start_frame, int(round(s_start_s * src_fps)))
    f_end = min(shot.end_frame, int(round(s_end_s * src_fps)))

    opts = mp_vision.PoseLandmarkerOptions(
        base_options=mp_python.BaseOptions(
            model_asset_path=str(MP_HEAVY_MODEL),
            delegate=mp_python.BaseOptions.Delegate.CPU,
        ),
        running_mode=mp_vision.RunningMode.VIDEO,
        num_poses=1,
        min_pose_detection_confidence=0.40,
        min_tracking_confidence=0.40,
    )
    landmarker = mp_vision.PoseLandmarker.create_from_options(opts)

    cap = cv2.VideoCapture(video_path)
    cap.set(cv2.CAP_PROP_POS_FRAMES, f_start)

    frames: list[dict[str, Any]] = []
    idx = f_start
    while idx < f_end:
        ok, bgr = cap.read()
        if not ok:
            break
        if (idx - f_start) % step == 0:
            h, w = bgr.shape[:2]
            if h > 360:
                scale = 360.0 / h
                bgr_in = cv2.resize(bgr, (int(round(w * scale)), 360), interpolation=cv2.INTER_AREA)
            else:
                bgr_in = bgr
            rgb = cv2.cvtColor(bgr_in, cv2.COLOR_BGR2RGB)
            mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
            ts_ms = int(round((idx - f_start) * 1000.0 / src_fps))
            res = landmarker.detect_for_video(mp_img, ts_ms)
            if res.pose_world_landmarks and res.pose_landmarks:
                wlm = res.pose_world_landmarks[0]
                ilm = res.pose_landmarks[0]
                vis_key = [float(wlm[j].visibility) for j in KEY_LMS]
                vis_mean = float(np.mean(vis_key))
                frames.append(
                    {
                        "frame": idx,
                        "t": round(idx / src_fps, 4),
                        "vis_mean": round(vis_mean, 3),
                        "w3d": [[round(p.x, 4), round(-p.y, 4), round(-p.z, 4)] for p in wlm],
                        "i2d": [[round(p.x, 4), round(p.y, 4), round(p.z, 4)] for p in ilm],
                        "vis": [round(float(p.visibility), 3) for p in wlm],
                    }
                )
        idx += 1

    cap.release()
    landmarker.close()
    return {
        "video": os.path.basename(video_path),
        "src_fps": round(src_fps, 3),
        "eff_fps": round(eff_fps, 3),
        "shot": asdict(shot),
        "frames": frames,
    }


def segment_active_window_and_cadence(
    shot_data: dict[str, Any], anim_id: str
) -> dict[str, Any]:
    """
    Finds the active exercise execution sub-window (trimming stationary coach prep/idle)
    and computes unbiased autocorrelation + harmonic-disambiguated peak cadence.
    """
    frames = shot_data["frames"]
    eff_fps = float(shot_data["eff_fps"])
    if len(frames) < int(eff_fps * 2.0):
        return {"ok": False, "reason": "too_few_tracked_frames", "n_frames": len(frames)}

    # Build kinematic feature matrix at native FPS
    valid = [f for f in frames if f["vis_mean"] >= 0.40]
    if len(valid) < int(eff_fps * 2.0):
        return {"ok": False, "reason": "low_visibility", "n_frames": len(valid)}

    ts = np.array([f["t"] for f in valid], dtype=np.float64)
    # Resample onto uniform native time grid (handles occasional dropped frames cleanly)
    dt = 1.0 / eff_fps
    t_grid = np.arange(ts[0], ts[-1] + 1e-6, dt)
    n = len(t_grid)
    if n < int(eff_fps * 2.0):
        return {"ok": False, "reason": "short_span", "n_frames": n}

    w3d_raw = np.array([f["w3d"] for f in valid], dtype=np.float64)  # [N_valid, 33, 3]
    i2d_raw = np.array([f["i2d"] for f in valid], dtype=np.float64)

    w3d = np.empty((n, 33, 3), dtype=np.float64)
    i2d = np.empty((n, 33, 3), dtype=np.float64)
    for j in range(33):
        for c in range(3):
            w3d[:, j, c] = np.interp(t_grid, ts, w3d_raw[:, j, c])
            i2d[:, j, c] = np.interp(t_grid, ts, i2d_raw[:, j, c])

    # Compute rich per-frame kinematic channels (3D angles + 2D normalized image extremities)
    feats = []
    lr_asym_feats = []
    for k in range(n):
        P = w3d[k]
        I = i2d[k]
        pelvis = 0.5 * (P[L_HIP] + P[R_HIP])
        rib = 0.5 * (P[L_SHO] + P[R_SHO])
        spine = rib - pelvis
        spine_u = spine / max(float(np.linalg.norm(spine)), 1e-6)

        elb_l = _angle_deg(P[L_SHO], P[L_ELB], P[L_WRI])
        elb_r = _angle_deg(P[R_SHO], P[R_ELB], P[R_WRI])
        kne_l = _angle_deg(P[L_HIP], P[L_KNE], P[L_ANK])
        kne_r = _angle_deg(P[R_HIP], P[R_KNE], P[R_ANK])
        hip_l = _angle_deg(rib, P[L_HIP], P[L_KNE])
        hip_r = _angle_deg(rib, P[R_HIP], P[R_KNE])
        sho_l = _angle_deg(pelvis, P[L_SHO], P[L_ELB])
        sho_r = _angle_deg(pelvis, P[R_SHO], P[R_ELB])
        torso_pitch = math.degrees(math.acos(np.clip(float(spine_u[1]), -1.0, 1.0)))

        # Image-space 2D heights/separations normalized by torso image size (catches fast jump rope / wrists!)
        img_torso = max(
            float(np.linalg.norm(I[L_SHO, :2] - I[L_HIP, :2])),
            float(np.linalg.norm(I[R_SHO, :2] - I[R_HIP, :2])),
            0.05,
        )
        ank_ly = (I[L_ANK, 1] - I[L_HIP, 1]) / img_torso
        ank_ry = (I[R_ANK, 1] - I[R_HIP, 1]) / img_torso
        wri_ly = (I[L_WRI, 1] - I[L_SHO, 1]) / img_torso
        wri_ry = (I[R_WRI, 1] - I[R_SHO, 1]) / img_torso
        ank_sep = float(np.linalg.norm(I[L_ANK, :2] - I[R_ANK, :2])) / img_torso
        wri_sep = float(np.linalg.norm(I[L_WRI, :2] - I[R_WRI, :2])) / img_torso
        hip_img_y = float(0.5 * (I[L_HIP, 1] + I[R_HIP, 1])) / img_torso

        feats.append([
            torso_pitch, elb_l, elb_r, kne_l, kne_r, hip_l, hip_r, sho_l, sho_r,
            ank_ly * 45.0, ank_ry * 45.0, wri_ly * 45.0, wri_ry * 45.0,
            ank_sep * 45.0, wri_sep * 45.0, hip_img_y * 45.0,
        ])
        lr_asym_feats.append([
            kne_l - kne_r,
            hip_l - hip_r,
            sho_l - sho_r,
            (P[L_ANK, 2] - P[R_ANK, 2]) * 100.0,
            (P[L_WRI, 2] - P[R_WRI, 2]) * 100.0,
            (P[L_KNE, 1] - P[R_KNE, 1]) * 100.0,
            (I[L_ANK, 0] - I[R_ANK, 0]) / img_torso * 45.0,
            (I[L_KNE, 1] - I[R_KNE, 1]) / img_torso * 45.0,
            (I[L_WRI, 1] - I[R_WRI, 1]) / img_torso * 45.0,
        ])

    X = np.array(feats, dtype=np.float64)
    X_lr = np.array(lr_asym_feats, dtype=np.float64)

    # Light native-FPS Savitzky-Golay: win=5 (~0.17-0.21s), preserves fast 2.5 Hz hops without aliasing!
    win = 5 if n >= 7 else 3
    Xs = savgol_filter(X, window_length=win, polyorder=2, axis=0)
    X_lrs = savgol_filter(X_lr, window_length=win, polyorder=2, axis=0)

    is_fast_cardio = anim_id in ("cardio_run", "mountain_climber", "cardio_bike", "assault_air_bike", "jump_rope", "jumping_jack")
    dX = np.diff(Xs, axis=0, prepend=Xs[:1]) * eff_fps
    vel_energy = np.sqrt(np.mean((dX / (np.std(dX, axis=0) + 1e-6)) ** 2, axis=1))
    k_win = max(5, int(round(1.0 * eff_fps)))
    smooth_e = np.convolve(vel_energy, np.ones(k_win) / k_win, mode="same")
    e_thr = max(0.32 if is_fast_cardio else 0.18, float(np.percentile(smooth_e, 85)) * (0.32 if is_fast_cardio else 0.18))
    active_mask = smooth_e >= e_thr
    # Find ALL contiguous active bursts >= 2.2s and test each (prevents prep/cooldown burst from hiding fast active burst!)
    max_gap = int(round((0.55 if is_fast_cardio else 1.8) * eff_fps))
    bursts: list[tuple[int, int]] = []
    cur_a = None
    gap = 0
    for i in range(n):
        if active_mask[i]:
            if cur_a is None:
                cur_a = i
            gap = 0
        else:
            if cur_a is not None:
                gap += 1
                if gap > max_gap:
                    if (i - gap - cur_a) >= int(eff_fps * 2.2):
                        bursts.append((cur_a, i - gap))
                    cur_a = None
                    gap = 0
    if cur_a is not None and (n - cur_a) >= int(eff_fps * 2.2):
        bursts.append((cur_a, n - 1))
    if not bursts:
        bursts = [(0, n - 1)]
    # Pick burst with highest RMS joint kinetic energy * sqrt(duration)
    best_a, best_b = max(
        bursts,
        key=lambda ab: float(np.mean(smooth_e[ab[0] : ab[1] + 1])) * math.sqrt((ab[1] - ab[0] + 1) / eff_fps),
    )

    Xa = Xs[best_a:best_b + 1]
    Xa_lr = X_lrs[best_a:best_b + 1]
    ta = t_grid[best_a:best_b + 1]
    na = len(ta)

    # Normalize per-channel variance for PCA
    Xa_c = (Xa - Xa.mean(axis=0)) / np.maximum(Xa.std(axis=0), 1e-3)
    _, _, vt = np.linalg.svd(Xa_c, full_matrices=False)
    sig_main = Xa_c @ vt[0]

    # Also compute L-R alternating asymmetry 1st PC (essential for running/cycling/climber!)
    Xa_lrc = (Xa_lr - Xa_lr.mean(axis=0)) / np.maximum(Xa_lr.std(axis=0), 1e-3)
    _, _, vt_lr = np.linalg.svd(Xa_lrc, full_matrices=False)
    sig_lr = Xa_lrc @ vt_lr[0]

    def acf_best_period(sig: np.ndarray, min_s: float = 0.32, max_s: float = 14.0) -> tuple[float | None, float, list[tuple[float, float]]]:
        s = sig - np.mean(sig)
        denom = float(np.dot(s, s))
        if denom < 1e-8:
            return None, 0.0, []
        min_lag = max(3, int(round(min_s * eff_fps)))
        max_lag = min(na - int(round(0.8 * eff_fps)), int(round(max_s * eff_fps)))
        if max_lag <= min_lag + 2:
            return None, 0.0, []
        acf = np.zeros(max_lag + 1, dtype=np.float64)
        for lag in range(1, max_lag + 1):
            a1 = s[:-lag]
            a2 = s[lag:]
            n1 = float(np.linalg.norm(a1))
            n2 = float(np.linalg.norm(a2))
            if n1 > 1e-8 and n2 > 1e-8:
                acf[lag] = float(np.dot(a1, a2) / (n1 * n2))
        # Skip initial lag=0 positive decay lobe up to first local trough or acf < 0.15
        lobe_end = 2
        while lobe_end < max_lag - 1:
            if acf[lobe_end] < 0.15 or (acf[lobe_end] <= acf[lobe_end - 1] and acf[lobe_end] <= acf[lobe_end + 1]):
                break
            lobe_end += 1
        search_start = max(1, max(min_lag - 1, lobe_end))
        if search_start >= max_lag - 3:
            search_start = max(1, min_lag - 1)
        pks, _ = find_peaks(acf[search_start:], height=0.20, distance=max(3, int(round(0.28 * eff_fps))), prominence=0.06)
        pks = pks + search_start
        if len(pks) == 0:
            pks, _ = find_peaks(acf[search_start:], height=0.10, distance=max(3, int(round(0.28 * eff_fps))), prominence=0.03)
            pks = pks + search_start
        if len(pks) == 0:
            return None, 0.0, []
        cands = [(round(int(p) / eff_fps, 3), round(float(acf[p]), 3)) for p in pks]
        max_h = max(h for _, h in cands)
        for dur_c, h_c in cands:
            if h_c >= max(0.32, max_h * 0.85):
                return dur_c, h_c, cands[:6]
        best_p = max(cands, key=lambda x: x[1])
        return best_p[0], best_p[1], cands[:6]

    lr_energy = float(np.mean(np.std(Xa_lr, axis=0)))
    bilateral_energy = float(np.mean(np.std(Xa[:, :9], axis=0)))

    # Cycle-unit-aware minimum cadence bounds
    MIN_CYCLE_S = {
        "cardio_run": 0.56,
        "mountain_climber": 0.62,
        "cardio_bike": 0.56,
        "assault_air_bike": 0.54,
        "jump_rope": 0.36,
        "jumping_jack": 0.65,
        "burpee": 1.60,
        "worlds_greatest_stretch": 2.00,
        "flat_barbell_bench": 1.30,
        "turkish_get_up": 4.50,
    }
    use_lr = anim_id in ("cardio_run", "mountain_climber", "cardio_bike", "assault_air_bike")
    min_cyc_s = MIN_CYCLE_S.get(anim_id, 0.50)
    dur_main, acf_main, cands_main = acf_best_period(sig_main, min_s=min_cyc_s, max_s=14.0)
    dur_lr, acf_lr, cands_lr = acf_best_period(sig_lr, min_s=min_cyc_s, max_s=6.0)

    # Anti-harmonic check on L-R signals: for alternating stride/crank cycles, ACF(T) should have negative half-lag ACF(T/2) < 0.25
    if use_lr and cands_lr:
        s = sig_lr - np.mean(sig_lr)
        for dur_c, h_c in cands_lr:
            lag_t = int(round(dur_c * eff_fps))
            lag_h = max(2, lag_t // 2)
            a1, a2 = s[:-lag_h], s[lag_h:]
            half_acf = float(np.dot(a1, a2) / max(float(np.linalg.norm(a1) * np.linalg.norm(a2)), 1e-8))
            if h_c >= 0.30 and half_acf < 0.25:
                dur_lr, acf_lr = dur_c, h_c
                break

    chosen_sig = sig_lr if (use_lr and dur_lr is not None and acf_lr >= 0.28) else sig_main
    chosen_dur = dur_lr if (use_lr and dur_lr is not None and acf_lr >= 0.28) else dur_main
    chosen_acf = acf_lr if (use_lr and dur_lr is not None and acf_lr >= 0.28) else acf_main

    # Fallback to peak median period if ACF didn't find 2+ full cycles inside active window (e.g. single-rep shots)
    if chosen_dur is None:
        sig_std_fb = (chosen_sig - chosen_sig.min()) / max(chosen_sig.max() - chosen_sig.min(), 1e-6)
        pks_fb, _ = find_peaks(sig_std_fb, distance=max(3, int(round(min_cyc_s * eff_fps))), prominence=0.18)
        if len(pks_fb) >= 2:
            chosen_dur = round(float(np.median(np.diff(ta[pks_fb]))), 3)
            chosen_acf = 0.48
        else:
            tr_fb, _ = find_peaks(-sig_std_fb, distance=max(3, int(round(min_cyc_s * eff_fps))), prominence=0.18)
            if len(tr_fb) >= 2:
                chosen_dur = round(float(np.median(np.diff(ta[tr_fb]))), 3)
                chosen_acf = 0.45

    # Also check vertical jump / ankle bounce for jump_rope specifically
    if anim_id == "jump_rope":
        # High-frequency vertical hop signal from hip + ankle + wrist image Y
        hop_sig = Xa[:, 15] + 0.5 * (Xa[:, 9] + Xa[:, 10])
        dur_hop, acf_hop, cands_hop = acf_best_period(hop_sig, min_s=0.32, max_s=1.5)
        if dur_hop is not None and acf_hop >= 0.35:
            chosen_sig, chosen_dur, chosen_acf = hop_sig, dur_hop, acf_hop
    elif anim_id in ("cardio_bike", "assault_air_bike"):
        # For crank_rev, L-R vertical knee oscillation isolates true crank RPM (note i2d Y is down, w3d Y is up!)
        crank_sig = Xa_lr[:, 5] - Xa_lr[:, 7]
        dur_cr, acf_cr, _ = acf_best_period(crank_sig, min_s=0.52, max_s=2.0)
        if dur_cr is not None and acf_cr >= 0.35:
            chosen_sig, chosen_dur, chosen_acf = crank_sig, dur_cr, acf_cr

    # Peak-to-peak median period check
    sig_std = (chosen_sig - chosen_sig.min()) / max(chosen_sig.max() - chosen_sig.min(), 1e-6)
    min_pk_dist = max(3, int(round((chosen_dur * 0.65 if chosen_dur else 0.32) * eff_fps)))
    pks, _ = find_peaks(sig_std, distance=min_pk_dist, prominence=0.18)
    pk_periods = np.diff(ta[pks]) if len(pks) >= 2 else np.array([])
    med_pk_dur = round(float(np.median(pk_periods)), 3) if len(pk_periods) > 0 else None
    if chosen_dur is None and med_pk_dur is not None and med_pk_dur >= min_cyc_s:
        chosen_dur = med_pk_dur
        chosen_acf = 0.45

    return {
        "ok": True,
        "eff_fps": round(eff_fps, 2),
        "active_window_s": [round(float(ta[0]), 2), round(float(ta[-1]), 2)],
        "active_duration_s": round(float(ta[-1] - ta[0]), 2),
        "mean_vis": round(float(np.mean([f["vis_mean"] for f in valid])), 3),
        "acf_period_s": chosen_dur,
        "acf_conf": chosen_acf,
        "peak_median_period_s": med_pk_dur,
        "n_peaks": int(len(pks)),
        "acf_main_s": dur_main,
        "acf_main_conf": acf_main,
        "acf_lr_s": dur_lr,
        "acf_lr_conf": acf_lr,
        "cands_main": cands_main,
        "cands_lr": cands_lr,
        "lr_energy": round(lr_energy, 2),
        "bilateral_energy": round(bilateral_energy, 2),
        "t_grid": ta.tolist(),
        "w3d_active": w3d[best_a:best_b + 1].tolist(),
        "i2d_active": i2d[best_a:best_b + 1].tolist(),
        "vis_active": [f["vis"] for f in valid[:0]] if False else None,
    }


def process_exercise(args: tuple[str, dict[str, Any], bool]) -> dict[str, Any]:
    anim_id, rec, cache_only = args
    meta = EXPECTED_CYCLE_META[anim_id]
    best_res: dict[str, Any] | None = None
    best_video = None

    if cache_only:
        import glob
        for cpath in sorted(SCRATCH_TMP.glob(f"shot_{anim_id}_*.json")):
            shot_data = json.loads(cpath.read_text(encoding="utf-8"))
            res = segment_active_window_and_cadence(shot_data, anim_id)
            if not res.get("ok"):
                continue
            valid_rate = len([f for f in shot_data["frames"] if f["vis_mean"] >= 0.40]) / max(1, len(shot_data["frames"]))
            if valid_rate < 0.60:
                continue
            sc = float(res["acf_conf"] or 0.0) * float(res["mean_vis"]) * valid_rate * min(1.0, res["active_duration_s"] / 6.0)
            if best_res is None or sc > best_res["_score"]:
                res["_score"] = sc
                best_res = res
                best_video = shot_data["video"]
                cache_path = SCRATCH_TMP / f"part_a_{anim_id}.json"
                cache_payload = {
                    "animId": anim_id,
                    "video": best_video,
                    "videoPath": next((vp for vp in rec["videoFiles"] if os.path.basename(vp) == best_video), rec["videoFiles"][0]),
                    "src_fps": shot_data["src_fps"],
                    "eff_fps": res["eff_fps"],
                    "shot": shot_data["shot"],
                    "active_window_s": res["active_window_s"],
                    "acf_period_s": res["acf_period_s"],
                    "acf_conf": res["acf_conf"],
                    "peak_median_period_s": res["peak_median_period_s"],
                    "frames": [
                        f for f in shot_data["frames"]
                        if res["active_window_s"][0] - 0.05 <= f["t"] <= res["active_window_s"][1] + 0.05
                    ],
                }
                cache_path.write_text(json.dumps(cache_payload), encoding="utf-8")
    else:
        for vpath in rec["videoFiles"]:
            t_v = time.time()
            src_fps, total_f, shots = detect_shots_and_motion(vpath)
            ranked_shots = rank_shots_by_pose_kinetics(vpath, shots, src_fps, max_probe_shots=8)
            probe_list = [s for s, _ in ranked_shots[:2]] if ranked_shots else shots[:2]
            max_win = 24.0 if anim_id == "turkish_get_up" else 16.0
            for shot in probe_list:
                shot_cache = SCRATCH_TMP / f"shot_{anim_id}_{shot.start_frame}_{shot.end_frame}.json"
                if shot_cache.exists():
                    shot_data = json.loads(shot_cache.read_text(encoding="utf-8"))
                else:
                    shot_data = extract_shot_mediapipe_native(vpath, shot, src_fps, max_window_s=max_win)
                    shot_cache.write_text(json.dumps(shot_data), encoding="utf-8")
                res = segment_active_window_and_cadence(shot_data, anim_id)
                if not res.get("ok"):
                    continue
                valid_rate = len([f for f in shot_data["frames"] if f["vis_mean"] >= 0.40]) / max(1, len(shot_data["frames"]))
                if valid_rate < 0.60:
                    continue
                sc = float(res["acf_conf"] or 0.0) * float(res["mean_vis"]) * valid_rate * min(1.0, res["active_duration_s"] / 6.0)
                if best_res is None or sc > best_res["_score"]:
                    res["_score"] = sc
                    best_res = res
                    best_video = os.path.basename(vpath)
                    cache_path = SCRATCH_TMP / f"part_a_{anim_id}.json"
                    cache_payload = {
                        "animId": anim_id,
                        "video": best_video,
                        "videoPath": vpath,
                        "src_fps": src_fps,
                        "eff_fps": res["eff_fps"],
                        "shot": shot_data["shot"],
                        "active_window_s": res["active_window_s"],
                        "acf_period_s": res["acf_period_s"],
                        "acf_conf": res["acf_conf"],
                        "peak_median_period_s": res["peak_median_period_s"],
                        "frames": [
                            f for f in shot_data["frames"]
                            if res["active_window_s"][0] - 0.05 <= f["t"] <= res["active_window_s"][1] + 0.05
                        ],
                    }
                    cache_path.write_text(json.dumps(cache_payload), encoding="utf-8")
            print(f"[{anim_id}] {os.path.basename(vpath)} ({src_fps:.2f}fps, {total_f}f, {len(shots)} shots) in {time.time()-t_v:.1f}s", flush=True)

    est_s = best_res["acf_period_s"] if best_res else None
    lo, hi = meta["range_s"]
    in_range = (est_s is not None) and (lo <= est_s <= hi)
    return {
        "animId": anim_id,
        "video": best_video,
        "cycleUnit": meta["unit"],
        "expectedRangeSec": [lo, hi],
        "oldBaselineSec": meta["old_s"],
        "pre9c31534eSec": meta["pre_s"],
        "effFps": best_res["eff_fps"] if best_res else None,
        "activeWindowSec": best_res["active_window_s"] if best_res else None,
        "acfPeriodSec": est_s,
        "acfConf": best_res["acf_conf"] if best_res else None,
        "peakMedianSec": best_res["peak_median_period_s"] if best_res else None,
        "nPeaks": best_res["n_peaks"] if best_res else 0,
        "acfMainSec": best_res["acf_main_s"] if best_res else None,
        "acfLrSec": best_res["acf_lr_s"] if best_res else None,
        "meanVis": best_res["mean_vis"] if best_res else None,
        "inExpectedHumanRange": in_range,
    }


def main() -> None:
    t0 = time.time()
    cache_only = "--from-cache" in sys.argv
    SCRATCH_TMP.mkdir(parents=True, exist_ok=True)
    vmap = json.loads(VIDEO_MAP_PATH.read_text(encoding="utf-8"))
    by_anim = {r["animId"]: r for r in vmap}

    rows_by_id: dict[str, dict[str, Any]] = {}
    with ProcessPoolExecutor(max_workers=4) as pool:
        futs = {pool.submit(process_exercise, (aid, by_anim[aid], cache_only)): aid for aid in TARGET_ANIM_IDS}
        for fut in as_completed(futs):
            row = fut.result()
            aid = row["animId"]
            rows_by_id[aid] = row
            lo, hi = row["expectedRangeSec"]
            print(
                f"  => {aid:24s} | old={row['oldBaselineSec']:4.2f}s | new_acf={str(row['acfPeriodSec']):>5s}s (conf={row['acfConf']}) "
                f"| pk_med={str(row['peakMedianSec']):>5s}s | fps={row['effFps']} | range={lo}-{hi}s | OK={row['inExpectedHumanRange']}",
                flush=True,
            )

    summary_rows = [rows_by_id[aid] for aid in TARGET_ANIM_IDS]
    out_path = SCRATCH_TMP / "part_a_summary.json"
    out_path.write_text(json.dumps(summary_rows, indent=2), encoding="utf-8")
    print(f"\nCompleted Part A on {len(summary_rows)} exercises in {time.time()-t0:.1f}s -> {out_path}", flush=True)


if __name__ == "__main__":
    main()
