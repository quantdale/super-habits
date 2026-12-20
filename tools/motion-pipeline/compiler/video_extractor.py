"""
Reference Video Pose & Cadence Extractor (Production M4 Compiler Module).

Combines:
- Native-FPS (24-30 fps) shot-cut detection (`cap.grab()` 6 Hz scan)
- Sparse sequential MediaPipe PoseLandmarker Heavy shot-kinetic ranking
- Active-burst segmentation + unbiased first-trough ACF & harmonic disambiguation
- Clean representative cycle snapping + RTMPose COCO-WholeBody 2D keypoint extraction
- Deterministic winner selection for multi-video exercises (054, 216, 223)

All pose caches are stored strictly outside Git in
`C:\\Users\\palac\\.cache\\superhabits-motion\\content-v1\\poses\\`.
"""

from __future__ import annotations

import math
import os
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision as mp_vision
from mediapipe.tasks.python.vision.pose_landmarker import PoseLandmarker
from scipy.signal import find_peaks, savgol_filter

from . import COMPILER_DIR, MP_HEAVY_MODEL
from .content_cache import (
    POSE_CACHE_DIR,
    digest,
    file_digest,
    read_record,
    versions,
    write_record,
)

L_SHO, R_SHO = 11, 12
L_ELB, R_ELB = 13, 14
L_WRI, R_WRI = 15, 16
L_HIP, R_HIP = 23, 24
L_KNE, R_KNE = 25, 26
L_ANK, R_ANK = 27, 28
KEY_LMS = [0, L_SHO, R_SHO, L_ELB, R_ELB, L_WRI, R_WRI, L_HIP, R_HIP, L_KNE, R_KNE, L_ANK, R_ANK]

_RTM_MODE = "balanced"
_RTM_WHOLEBODY: Any = None
_RTM_MODEL_KEY: str | None = None
_MP_IMAGE_LANDMARKER: Any = None
_MP_MODEL_KEY: str | None = None


def _rtm_model_key() -> str:
    # Mirror rtmlib's resolution without invoking its downloading constructor on a hit.
    from rtmlib import Wholebody
    from rtmlib.tools.file import _get_rtmhub_dir

    config = Wholebody.MODE[_RTM_MODE]
    checkpoints = Path(_get_rtmhub_dir()) / "checkpoints"
    weights = {}
    for role in ("det", "pose"):
        archive = checkpoints / Path(config[role]).name
        model = archive if archive.exists() else archive.with_suffix(".onnx")
        weights[role] = file_digest(model)
    return digest([config, weights, versions("rtmlib", "onnxruntime")])


def _extractor_key() -> str:
    return digest([file_digest(Path(__file__)), file_digest(COMPILER_DIR / "content_cache.py"),
                   cv2.__version__, np.__version__, versions("scipy", "mediapipe")])


def pose_environment() -> str:
    return digest([_extractor_key(), file_digest(MP_HEAVY_MODEL), _rtm_model_key()])


def bundle_key(spec: dict[str, Any], environment: str) -> str:
    paths = set(spec.get("videoFiles", []))
    if spec.get("selectedVideoFile"):
        paths.add(spec["selectedVideoFile"])
    return digest([environment, spec, {path: file_digest(Path(path)) for path in paths}])


def read_pose_bundle(spec: dict[str, Any], key: str) -> dict[str, Any] | None:
    return read_record(POSE_CACHE_DIR / f"{spec['animId']}_bundle.json", key)


def get_rtm_wholebody() -> Any:
    global _RTM_WHOLEBODY, _RTM_MODEL_KEY
    model_key = _rtm_model_key()
    if _RTM_WHOLEBODY is None or model_key != _RTM_MODEL_KEY:
        import onnxruntime as ort
        ort.set_default_logger_severity(3)
        from rtmlib import Wholebody
        _RTM_WHOLEBODY = Wholebody(mode=_RTM_MODE, backend="onnxruntime", device="cpu")
        _RTM_MODEL_KEY = model_key
    return _RTM_WHOLEBODY


def get_mp_image_landmarker() -> PoseLandmarker:
    global _MP_IMAGE_LANDMARKER, _MP_MODEL_KEY
    model_key = file_digest(MP_HEAVY_MODEL)
    if _MP_IMAGE_LANDMARKER is None or model_key != _MP_MODEL_KEY:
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
        _MP_IMAGE_LANDMARKER = mp_vision.PoseLandmarker.create_from_options(opts)
        _MP_MODEL_KEY = model_key
    return _MP_IMAGE_LANDMARKER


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


def _angle_deg(a: np.ndarray, b: np.ndarray, c: np.ndarray) -> float:
    v1 = a - b
    v2 = c - b
    n1 = float(np.linalg.norm(v1))
    n2 = float(np.linalg.norm(v2))
    if n1 < 1e-6 or n2 < 1e-6:
        return 180.0
    return float(math.degrees(math.acos(np.clip(float(np.dot(v1, v2) / (n1 * n2)), -1.0, 1.0))))


def _video_key(video_path: str) -> str:
    return digest([video_path, file_digest(Path(video_path)), _extractor_key()])


def detect_shots_and_motion(video_path: str, *, force: bool = False) -> tuple[float, int, list[ShotSegment]]:
    vkey = _video_key(video_path)
    shot_meta_cache = POSE_CACHE_DIR / f"shots_{vkey}.json"
    cached = None if force else read_record(shot_meta_cache, vkey)
    if cached is not None:
        return float(cached["fps"]), int(cached["total_frames"]), [ShotSegment(**s) for s in cached["shots"]]

    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise RuntimeError(f"Cannot open video: {video_path}")
    fps = float(cap.get(cv2.CAP_PROP_FPS) or 25.0)

    prev_gray = None
    prev_hist = None
    frame_diffs: list[float] = []
    hist_diffs: list[float] = []
    sample_frames: list[int] = []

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

            if prev_gray is not None and prev_hist is not None:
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
    min_shot_samples = max(2, int(round(0.8 * (fps / scan_step))))
    for i in range(len(fd)):
        is_cut = (hd[i] > max(0.20, hd_med + 7.0 * hd_mad)) or (
            fd[i] > max(0.065, fd_med + 6.5 * fd_mad)
        )
        if is_cut and (i + 1 - cut_sample_indices[-1]) >= min_shot_samples:
            cut_sample_indices.append(i + 1)
    cut_sample_indices.append(len(sample_frames) - 1)

    total_dur = idx / max(fps, 1.0)
    shots: list[ShotSegment] = []
    for k in range(len(cut_sample_indices) - 1):
        si = cut_sample_indices[k]
        ei = cut_sample_indices[k + 1]
        # Keep shot bounds strictly inside the cut boundaries so end_frame never bleeds into the next shot
        si_safe = si + 1 if k > 0 else si
        ei_safe = max(si_safe + 1, ei - 1) if (k + 1 < len(cut_sample_indices) - 1) else ei
        sf = sample_frames[si_safe] if si_safe < len(sample_frames) else 0
        ef = sample_frames[ei_safe] if ei_safe < len(sample_frames) else idx - 1
        if ei_safe <= si_safe + 4:
            continue
        seg_fd = fd[si_safe:max(si_safe + 1, ei_safe)]
        dur_s = (ef - sf) / fps
        if dur_s < 1.25:
            continue
        m_med = float(np.median(seg_fd))
        m_p90 = float(np.percentile(seg_fd, 90))
        t_start = sf / fps
        t_end = ef / fps
        intro_penalty = 0.55 if (total_dur > 45.0 and t_start < 3.0 and len(cut_sample_indices) > 3) else 1.0
        dur_bonus = min(dur_s / 10.0, 1.4)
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
        shots.append(
            ShotSegment(0, max(0, idx - 1), 0.0, round(idx / fps, 3), round(idx / fps, 3), float(np.median(fd)), float(np.percentile(fd, 90)), 1.0)
        )
    shots.sort(key=lambda s: s.score, reverse=True)
    write_record(shot_meta_cache, vkey, {"fps": fps, "total_frames": idx, "shots": [asdict(s) for s in shots]})
    return fps, idx, shots


def rank_shots_by_pose_kinetics(
    video_path: str,
    shots: list[ShotSegment],
    src_fps: float,
    max_probe_shots: int = 3,
    exercise_spec: dict[str, Any] | None = None,
) -> list[tuple[ShotSegment, float]]:
    landmarker = get_mp_image_landmarker()
    cands = sorted(shots, key=lambda s: s.duration_s * max(s.motion_energy, 0.001), reverse=True)[:max_probe_shots]

    frame_to_shot: dict[int, int] = {}
    shot_frames: dict[int, list[tuple[list[list[float]], list[list[float]], float]]] = {i: [] for i in range(len(cands))}
    for si, shot in enumerate(cands):
        trim = min(0.4, shot.duration_s * 0.08)
        f0 = max(shot.start_frame, int(round((shot.start_s + trim) * src_fps)))
        f1 = min(shot.end_frame, int(round((shot.end_s - trim) * src_fps)))
        if f1 <= f0 + 6:
            continue
        for fi in np.linspace(f0, f1, 5, dtype=int):
            frame_to_shot[int(fi)] = si

    if not frame_to_shot:
        return [(s, 1.0) for s in cands]

    cap = cv2.VideoCapture(video_path)
    for fidx in sorted(frame_to_shot.keys()):
        cap.set(cv2.CAP_PROP_POS_FRAMES, fidx)
        ok, bgr = cap.read()
        if not ok:
            continue
        si = frame_to_shot[fidx]
        h, w = bgr.shape[:2]
        if h > 360:
            bgr = cv2.resize(bgr, (int(round(w * 360.0 / h)), 360), interpolation=cv2.INTER_AREA)
        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        res = landmarker.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb))
        if res.pose_landmarks and res.pose_world_landmarks:
            ilm = res.pose_landmarks[0]
            wlm = res.pose_world_landmarks[0]
            vis_m = float(np.mean([ilm[j].visibility for j in KEY_LMS]))
            if vis_m >= 0.40:
                shot_frames[si].append((
                    [[p.x, p.y] for p in ilm],
                    [[p.x, -p.y, -p.z] for p in wlm],
                    vis_m,
                ))
    cap.release()

    is_lower_primary = bool(
        exercise_spec
        and (
            exercise_spec.get("bodyPart") == "legs"
            or exercise_spec.get("movementFamily") in ("squat_knee_dominant", "hip_hinge")
            or "legPress" in exercise_spec.get("equipmentStations", [])
        )
    )
    stance_sched = (exercise_spec or {}).get("stanceContactSchedule", "")
    is_seated_or_supine = stance_sched in (
        "sled_45_leg_press", "seated_feet_planted", "seated_lat_thigh_pad", "cable_footplate", "bench_supine_press"
    )

    ranked: list[tuple[ShotSegment, float]] = []
    for si, shot in enumerate(cands):
        items = shot_frames[si]
        if len(items) < 4:
            continue
        arr = np.array([x[0] for x in items], dtype=np.float64)
        warr = np.array([x[1] for x in items], dtype=np.float64)
        vis_list = [x[2] for x in items]
        torso_h = max(0.05, float(np.median(np.linalg.norm(arr[:, L_SHO] - arr[:, L_HIP], axis=1))))
        excursion = float(
            np.sum(np.std(arr[:, [L_WRI, R_WRI, L_KNE, R_KNE, L_ANK, R_ANK, L_HIP, R_HIP], :], axis=0))
        ) / torso_h

        # Primary joint angle excursion distinguishes true athletic reps from static talking presenters
        kne_ang = np.array([_angle_deg(warr[k, L_HIP], warr[k, L_KNE], warr[k, L_ANK]) for k in range(len(warr))])
        hip_ang = np.array([_angle_deg(warr[k, L_SHO], warr[k, L_HIP], warr[k, L_KNE]) for k in range(len(warr))])
        sho_ang = np.array([_angle_deg(warr[k, L_HIP], warr[k, L_SHO], warr[k, L_ELB]) for k in range(len(warr))])
        elb_ang = np.array([_angle_deg(warr[k, L_SHO], warr[k, L_ELB], warr[k, L_WRI]) for k in range(len(warr))])
        lower_deg_std = float(np.std(kne_ang) + np.std(hip_ang))
        upper_deg_std = float(np.std(sho_ang) + np.std(elb_ang))
        if is_lower_primary:
            mover_factor = max(0.08, min(2.5, lower_deg_std / 12.0))
            if lower_deg_std < 8.0:
                # Reject talking presenter standing nearly straight-legged while gesturing with hands
                mover_factor *= 0.12
        else:
            mover_factor = max(0.15, min(2.5, (lower_deg_std + upper_deg_std) / 22.0))
            if stance_sched == "standing_both" and "hinge" not in (exercise_spec or {}).get("movementFamily", ""):
                # Prefer clean upright reps over bending down to pick weights off the floor
                if float(np.median(hip_ang)) < 152.0 or float(np.std(hip_ang)) > 14.0:
                    mover_factor *= 0.18

        # Penalize standing presenter shots on seated/sled/bench machine exercises
        if is_seated_or_supine:
            ank_drop = float(np.median(arr[:, L_ANK, 1] - arr[:, L_HIP, 1])) / torso_h
            if stance_sched == "sled_45_leg_press":
                elev_frac = float(np.mean(arr[:, L_ANK, 1] < arr[:, L_HIP, 1] + 0.1 * torso_h))
                mover_factor *= 2.8 if elev_frac >= 0.4 else 0.04
            elif ank_drop > 0.95:
                mover_factor *= 0.06

        pose_score = excursion * mover_factor * (float(np.mean(vis_list)) ** 1.5) * min(1.3, shot.duration_s / 6.0)
        ranked.append((shot, round(pose_score, 4)))

    ranked.sort(key=lambda x: x[1], reverse=True)
    return ranked


def extract_shot_mediapipe_native(
    video_path: str,
    shot: ShotSegment,
    src_fps: float,
    max_window_s: float = 8.0,
) -> dict[str, Any]:
    step = max(2, int(round(src_fps / 12.0))) if src_fps > 20.0 else 1
    eff_fps = src_fps / step

    span_s = min(shot.duration_s, max_window_s)
    trim_s = min(0.3, shot.duration_s * 0.05)
    s_start_s = shot.start_s + shot.duration_s * 0.30 if shot.duration_s > max_window_s * 2.5 else shot.start_s + trim_s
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
                bgr_in = cv2.resize(bgr, (int(round(w * 360.0 / h)), 360), interpolation=cv2.INTER_AREA)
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
    return {
        "video": os.path.basename(video_path),
        "src_fps": round(src_fps, 3),
        "eff_fps": round(eff_fps, 3),
        "shot": asdict(shot),
        "frames": frames,
    }


def segment_active_window_and_cadence(
    shot_data: dict[str, Any],
    exercise_spec: dict[str, Any],
) -> dict[str, Any]:
    anim_id = exercise_spec["animId"]
    cycle_unit = exercise_spec["cycleUnit"]
    lo_s, hi_s = exercise_spec["cadenceBoundsSec"]
    frames = shot_data["frames"]
    eff_fps = float(shot_data["eff_fps"])
    min_frames_req = max(12, int(eff_fps * 1.15))
    if len(frames) < min_frames_req:
        return {"ok": False, "reason": "too_few_tracked_frames", "n_frames": len(frames)}

    valid = [f for f in frames if f["vis_mean"] >= 0.40]
    if len(valid) < min_frames_req:
        return {"ok": False, "reason": "low_visibility", "n_frames": len(valid)}

    ts = np.array([f["t"] for f in valid], dtype=np.float64)
    dt = 1.0 / eff_fps
    t_grid = np.arange(ts[0], ts[-1] + 1e-6, dt)
    n = len(t_grid)
    if n < min_frames_req:
        return {"ok": False, "reason": "short_span", "n_frames": n}

    w3d_raw = np.array([f["w3d"] for f in valid], dtype=np.float64)
    i2d_raw = np.array([f["i2d"] for f in valid], dtype=np.float64)
    w3d = np.empty((n, 33, 3), dtype=np.float64)
    i2d = np.empty((n, 33, 3), dtype=np.float64)
    for j in range(33):
        for c in range(3):
            w3d[:, j, c] = np.interp(t_grid, ts, w3d_raw[:, j, c])
            i2d[:, j, c] = np.interp(t_grid, ts, i2d_raw[:, j, c])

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
            kne_l - kne_r, hip_l - hip_r, sho_l - sho_r,
            (P[L_ANK, 2] - P[R_ANK, 2]) * 100.0,
            (P[L_WRI, 2] - P[R_WRI, 2]) * 100.0,
            (P[L_KNE, 1] - P[R_KNE, 1]) * 100.0,
            (I[L_ANK, 0] - I[R_ANK, 0]) / img_torso * 45.0,
            (I[L_KNE, 1] - I[R_KNE, 1]) / img_torso * 45.0,
            (I[L_WRI, 1] - I[R_WRI, 1]) / img_torso * 45.0,
        ])

    X = np.array(feats, dtype=np.float64)
    X_lr = np.array(lr_asym_feats, dtype=np.float64)
    win = 5 if n >= 7 else 3
    Xs = np.asarray(savgol_filter(X, window_length=win, polyorder=2, axis=0))
    X_lrs = np.asarray(savgol_filter(X_lr, window_length=win, polyorder=2, axis=0))

    is_fast_cardio = cycle_unit in ("stride_pair", "crank_rev") or anim_id in ("jump_rope", "jumping_jack")
    dX = np.diff(Xs, axis=0, prepend=Xs[:1]) * eff_fps
    vel_energy = np.sqrt(np.mean((dX / (np.std(dX, axis=0) + 1e-6)) ** 2, axis=1))
    k_win = max(5, int(round(1.0 * eff_fps)))
    smooth_e = np.convolve(vel_energy, np.ones(k_win) / k_win, mode="same")
    e_thr = max(0.32 if is_fast_cardio else 0.18, float(np.percentile(smooth_e, 85)) * (0.32 if is_fast_cardio else 0.18))
    active_mask = smooth_e >= e_thr
    max_gap = int(round((0.55 if is_fast_cardio else 1.8) * eff_fps))

    bursts: list[tuple[int, int]] = []
    cur_a = None
    gap = 0
    for i in range(n):
        if active_mask[i]:
            if cur_a is None:
                cur_a = i
            gap = 0
        elif cur_a is not None:
            gap += 1
            if gap > max_gap:
                if (i - gap - cur_a) >= int(eff_fps * 1.15):
                    bursts.append((cur_a, i - gap))
                cur_a = None
                gap = 0
    if cur_a is not None and (n - cur_a) >= int(eff_fps * 1.15):
        bursts.append((cur_a, n - 1))
    if not bursts:
        bursts = [(0, n - 1)]

    best_a, best_b = max(
        bursts,
        key=lambda ab: float(np.mean(smooth_e[ab[0]:ab[1] + 1])) * math.sqrt((ab[1] - ab[0] + 1) / eff_fps),
    )

    Xa = Xs[best_a:best_b + 1]
    Xa_lr = X_lrs[best_a:best_b + 1]
    ta = t_grid[best_a:best_b + 1]
    na = len(ta)

    Xa_c = (Xa - Xa.mean(axis=0)) / np.maximum(Xa.std(axis=0), 1e-3)
    _, _, vt = np.linalg.svd(Xa_c, full_matrices=False)
    sig_main = Xa_c @ vt[0]

    Xa_lrc = (Xa_lr - Xa_lr.mean(axis=0)) / np.maximum(Xa_lr.std(axis=0), 1e-3)
    _, _, vt_lr = np.linalg.svd(Xa_lrc, full_matrices=False)
    sig_lr = Xa_lrc @ vt_lr[0]

    def acf_best_period(sig: np.ndarray, min_s: float, max_s: float) -> tuple[float | None, float, list[tuple[float, float]]]:
        s = sig - np.mean(sig)
        if float(np.dot(s, s)) < 1e-8:
            return None, 0.0, []
        min_lag = max(3, int(round(min_s * eff_fps)))
        max_lag = min(na - int(round(0.6 * eff_fps)), int(round(max_s * eff_fps)))
        if max_lag <= min_lag + 2:
            return None, 0.0, []
        acf = np.zeros(max_lag + 1, dtype=np.float64)
        for lag in range(1, max_lag + 1):
            a1, a2 = s[:-lag], s[lag:]
            n1, n2 = float(np.linalg.norm(a1)), float(np.linalg.norm(a2))
            if n1 > 1e-8 and n2 > 1e-8:
                acf[lag] = float(np.dot(a1, a2) / (n1 * n2))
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
        chosen = max(cands, key=lambda x: x[1])
        for dur_c, h_c in cands:
            if h_c >= max(0.32, max_h * 0.85):
                chosen = (dur_c, h_c)
                break
        # Sub-harmonic check: avoid locking onto 2-rep period when T/2 is already a valid single-rep fundamental
        dur_sel, h_sel = chosen
        lag_half = int(round(dur_sel * 0.5 * eff_fps))
        if lag_half >= min_lag and (dur_sel * 0.5) >= min_s and lag_half < len(acf):
            h_half = float(acf[lag_half])
            if h_half >= max(0.30, 0.55 * h_sel):
                return round(lag_half / eff_fps, 3), round(h_half, 3), cands[:6]
        return dur_sel, h_sel, cands[:6]

    min_cyc_s = max(0.32, lo_s * 0.85)
    max_cyc_s = max(min_cyc_s + 0.5, hi_s * 1.15)
    use_lr = cycle_unit in ("stride_pair", "crank_rev")

    dur_main, acf_main, _ = acf_best_period(sig_main, min_s=min_cyc_s, max_s=max_cyc_s)
    dur_lr, acf_lr, cands_lr = acf_best_period(sig_lr, min_s=min_cyc_s, max_s=min(max_cyc_s, 6.0))

    if use_lr and cands_lr:
        s = sig_lr - np.mean(sig_lr)
        for dur_c, h_c in cands_lr:
            lag_h = max(2, int(round(dur_c * eff_fps)) // 2)
            a1, a2 = s[:-lag_h], s[lag_h:]
            half_acf = float(np.dot(a1, a2) / max(float(np.linalg.norm(a1) * np.linalg.norm(a2)), 1e-8))
            if h_c >= 0.30 and half_acf < 0.25:
                dur_lr, acf_lr = dur_c, h_c
                break

    chosen_sig = sig_lr if (use_lr and dur_lr is not None and acf_lr >= 0.28) else sig_main
    chosen_dur = dur_lr if (use_lr and dur_lr is not None and acf_lr >= 0.28) else dur_main
    chosen_acf = acf_lr if (use_lr and dur_lr is not None and acf_lr >= 0.28) else acf_main

    if anim_id == "jump_rope":
        hop_sig = Xa[:, 15] + 0.5 * (Xa[:, 9] + Xa[:, 10])
        dur_hop, acf_hop, _ = acf_best_period(hop_sig, min_s=0.32, max_s=1.5)
        if dur_hop is not None and acf_hop >= 0.35:
            chosen_sig, chosen_dur, chosen_acf = hop_sig, dur_hop, acf_hop
    elif cycle_unit == "crank_rev":
        crank_sig = Xa_lr[:, 5] - Xa_lr[:, 7]
        dur_cr, acf_cr, _ = acf_best_period(crank_sig, min_s=0.50, max_s=2.0)
        if dur_cr is not None and acf_cr >= 0.35:
            chosen_sig, chosen_dur, chosen_acf = crank_sig, dur_cr, acf_cr

    if chosen_dur is None:
        sig_std_fb = (chosen_sig - chosen_sig.min()) / max(chosen_sig.max() - chosen_sig.min(), 1e-6)
        pks_fb, _ = find_peaks(sig_std_fb, distance=max(3, int(round(min_cyc_s * eff_fps))), prominence=0.18)
        if len(pks_fb) >= 2:
            chosen_dur = round(float(np.median(np.diff(ta[pks_fb]))), 3)
            chosen_acf = 0.45

    return {
        "ok": True,
        "eff_fps": round(eff_fps, 2),
        "active_window_s": [round(float(ta[0]), 2), round(float(ta[-1]), 2)],
        "active_duration_s": round(float(ta[-1] - ta[0]), 2),
        "mean_vis": round(float(np.mean([f["vis_mean"] for f in valid])), 3),
        "kinetic_excursion": round(float(np.mean(np.std(Xa[:, :9], axis=0)) + 0.5 * np.mean(np.std(Xa[:, 9:], axis=0))), 3),
        "acf_period_s": chosen_dur,
        "acf_conf": chosen_acf,
    }


def select_clean_cycle(part_a: dict[str, Any], exercise_spec: dict[str, Any]) -> tuple[list[dict[str, Any]], float]:
    frames = part_a["frames"]
    eff_fps = float(part_a["eff_fps"])
    lo_s, hi_s = exercise_spec["cadenceBoundsSec"]
    period_s = float(part_a.get("acf_period_s") or exercise_spec["baselineDurationSec"])
    if exercise_spec["cycleUnit"] == "stride_pair" and period_s < lo_s * 0.75:
        period_s *= 2.0
    period_s = float(np.clip(period_s, lo_s, hi_s))

    n_target = max(12, int(round(period_s * eff_fps)))
    if len(frames) <= n_target + 4:
        span_dur = float(frames[-1]["t"] - frames[0]["t"]) if len(frames) >= 2 else period_s
        if part_a.get("acf_period_s") is None:
            actual_d = float(np.clip(span_dur, lo_s, hi_s))
        else:
            actual_d = float(np.clip(period_s, lo_s, hi_s))
        return frames, round(actual_d, 3)

    pts = np.array([fr["w3d"] for fr in frames], dtype=np.float64)[:, [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28], :]
    vis = np.array([fr["vis_mean"] for fr in frames], dtype=np.float64)
    tol = max(2, int(round(0.15 * n_target)))
    expect_single_peak = bool(exercise_spec.get("romSpec", {}).get("expectSinglePeak", False))
    # Scalar energy proxy for peak-count anti-doubling guard
    mover_1d = np.linalg.norm(pts[:, 4] - pts[:, 0], axis=1) + np.linalg.norm(pts[:, 5] - pts[:, 1], axis=1)
    if exercise_spec.get("bodyPart") == "legs" or exercise_spec.get("movementFamily") in ("squat_knee_dominant", "hip_hinge"):
        mover_1d = pts[:, 6, 1] + pts[:, 7, 1]  # pelvis Y vertical motion

    best_span = (0, min(len(frames) - 1, n_target))
    best_cost = 1e9
    for i0 in range(0, len(frames) - (n_target - tol) - 1):
        for n_len in range(max(10, n_target - tol), min(len(frames) - 1 - i0, n_target + tol) + 1):
            i1 = i0 + n_len
            v_mean = float(np.mean(vis[i0:i1 + 1]))
            if v_mean < 0.45:
                continue
            ep_diff = float(np.mean(np.linalg.norm(pts[i1] - pts[i0], axis=1)))
            cyc_exc = float(np.mean(np.std(pts[i0:i1 + 1], axis=0)))
            if cyc_exc < 0.015:
                continue
            peak_pen = 1.0
            if expect_single_peak and n_len >= 12:
                seg1d = mover_1d[i0:i1 + 1]
                rng = float(np.max(seg1d) - np.min(seg1d))
                if rng > 1e-4:
                    norm1d = (seg1d - np.min(seg1d)) / rng
                    pks_c, _ = find_peaks(norm1d, prominence=0.35, distance=max(4, int(0.32 * n_len)))
                    vls_c, _ = find_peaks(-norm1d, prominence=0.35, distance=max(4, int(0.32 * n_len)))
                    n_dom = max(len(pks_c), len(vls_c))
                    if n_dom > 1:
                        peak_pen = 1.0 + 4.0 * (n_dom - 1)
            cost = (ep_diff * peak_pen) / (max(v_mean, 0.2) * max(cyc_exc, 0.02))
            if cost < best_cost:
                best_cost = cost
                best_span = (i0, i1)

    i0, i1 = best_span
    actual_dur = float(np.clip((i1 - i0) / eff_fps, lo_s, hi_s))
    return frames[i0:i1 + 1], round(actual_dur, 3)


def run_rtmpose_on_cycle(
    video_path: str, frame_indices: list[int], cache_path: Path, max_samples: int = 22, *, force: bool = False,
) -> dict[str, Any]:
    key = digest([_video_key(video_path), _rtm_model_key(), frame_indices, max_samples])
    cached = None if force else read_record(cache_path, key)
    if cached is not None:
        return cached

    if len(frame_indices) > max_samples:
        sel_idx = np.unique(np.round(np.linspace(0, len(frame_indices) - 1, max_samples)).astype(int))
        frame_indices = [frame_indices[int(i)] for i in sel_idx]

    rtm = get_rtm_wholebody()
    cap = cv2.VideoCapture(video_path)
    w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))

    results = []
    for fidx in sorted(set(frame_indices)):
        cap.set(cv2.CAP_PROP_POS_FRAMES, fidx)
        ok, bgr = cap.read()
        if not ok:
            continue
        scale_xy = 1.0
        if h > 480:
            scale_xy = h / 480.0
            bgr_in = cv2.resize(bgr, (int(round(w / scale_xy)), 480), interpolation=cv2.INTER_AREA)
        else:
            bgr_in = bgr
        kpts, scores = rtm(bgr_in)
        if len(kpts) > 0:
            best = int(np.argmax(np.mean(scores[:, :17], axis=1)))
            k2d_scaled = kpts[best][:23] * scale_xy
            results.append({
                "frame": fidx,
                "k2d": np.round(k2d_scaled, 2).tolist(),
                "scores": np.round(scores[best][:23], 3).tolist(),
            })
        else:
            results.append({"frame": fidx, "k2d": None, "scores": None})
    cap.release()
    payload = {"width": w, "height": h, "frames": results}
    write_record(cache_path, key, payload)
    return payload


def extract_exercise_pose_bundle(exercise_spec: dict[str, Any], force: bool = False) -> dict[str, Any]:
    """
    Runs deterministic video selection (handling duplicate videos 054, 216, 223),
    native-FPS MediaPipe Heavy active-window extraction, clean cycle selection,
    and RTMPose COCO-WholeBody 2D extraction. Caches strictly under POSE_CACHE_DIR.
    """
    anim_id = exercise_spec["animId"]
    bundle_cache = POSE_CACHE_DIR / f"{anim_id}_bundle.json"
    video_files: list[str] = exercise_spec.get("videoFiles", [])
    if not video_files:
        raise FileNotFoundError(f"No reference videos configured for {anim_id}")

    key = bundle_key(exercise_spec, pose_environment())
    cached = None if force else read_pose_bundle(exercise_spec, key)
    if cached is not None:
        return cached

    candidates: list[dict[str, Any]] = []
    # Deterministic sorted order across duplicate videos
    for vpath in sorted(video_files):
        if not os.path.exists(vpath):
            continue
        vkey = _video_key(vpath)
        src_fps, _, shots = detect_shots_and_motion(vpath, force=force)
        ranked_shots = rank_shots_by_pose_kinetics(vpath, shots, src_fps, max_probe_shots=3, exercise_spec=exercise_spec)
        probe_pairs = ranked_shots[:2] if ranked_shots else [(s, 1.0) for s in shots[:2]]
        max_win = 13.0 if exercise_spec["cycleUnit"] == "multi_stage_complex" else 7.0

        for shot, pose_score in probe_pairs:
            shot_cache = POSE_CACHE_DIR / f"{anim_id}_{vkey}_{shot.start_frame}_{shot.end_frame}.json"
            shot_key = digest([vkey, asdict(shot), src_fps, max_win, file_digest(MP_HEAVY_MODEL)])
            shot_data = None if force else read_record(shot_cache, shot_key)
            if shot_data is None:
                shot_data = extract_shot_mediapipe_native(vpath, shot, src_fps, max_window_s=max_win)
                write_record(shot_cache, shot_key, shot_data)

            seg = segment_active_window_and_cadence(shot_data, exercise_spec)
            if not seg.get("ok"):
                continue
            valid_rate = len([f for f in shot_data["frames"] if f["vis_mean"] >= 0.40]) / max(1, len(shot_data["frames"]))
            kin_exc = float(seg.get("kinetic_excursion", 1.0))
            score = (
                float(seg["mean_vis"])
                * valid_rate
                * max(0.25, float(seg["acf_conf"] or 0.25))
                * min(1.0, float(seg["active_duration_s"]) / 5.0)
                * min(3.0, max(0.1, kin_exc / 6.0))
                * min(2.0, max(0.2, float(pose_score)))
            )
            candidates.append({
                "score": round(score, 5),
                "videoPath": vpath,
                "videoFile": os.path.basename(vpath),
                "src_fps": src_fps,
                "shot_data": shot_data,
                "seg": seg,
                "valid_rate": round(valid_rate, 3),
            })
            if len(video_files) == 1 and valid_rate >= 0.65 and float(seg["mean_vis"]) >= 0.55 and float(seg.get("acf_conf") or 0.0) >= 0.30:
                break

    if not candidates:
        raise RuntimeError(f"Video pose extraction failed across all shots for {anim_id}")

    candidates.sort(key=lambda c: (-c["score"], c["videoFile"]))
    best = candidates[0]
    seg = best["seg"]
    part_a_payload = {
        "animId": anim_id,
        "video": best["videoFile"],
        "videoPath": best["videoPath"],
        "src_fps": best["src_fps"],
        "eff_fps": seg["eff_fps"],
        "active_window_s": seg["active_window_s"],
        "acf_period_s": seg["acf_period_s"],
        "acf_conf": seg["acf_conf"],
        "mean_vis": seg["mean_vis"],
        "frames": [
            f for f in best["shot_data"]["frames"]
            if seg["active_window_s"][0] - 0.05 <= f["t"] <= seg["active_window_s"][1] + 0.05
        ],
    }

    cycle_frames, period_s = select_clean_cycle(part_a_payload, exercise_spec)
    f0, f1 = cycle_frames[0]["frame"], cycle_frames[-1]["frame"]
    rtm_cache = POSE_CACHE_DIR / f"rtm_{anim_id}_{_video_key(best['videoPath'])}_{f0}_{f1}.json"
    rtm_data = run_rtmpose_on_cycle(best["videoPath"], [f["frame"] for f in cycle_frames], rtm_cache, force=force)

    bundle = {
        "animId": anim_id,
        "selectedVideoFile": best["videoFile"],
        "selectedVideoPath": best["videoPath"],
        "videoSelectionReason": f"score={best['score']:.4f}, vis={seg['mean_vis']:.3f}, active={seg['active_duration_s']:.2f}s (from {len(candidates)} candidate shots)",
        "durationSec": period_s,
        "effFps": seg["eff_fps"],
        "activeWindowSec": seg["active_window_s"],
        "cycleFrames": cycle_frames,
        "rtmData": rtm_data,
    }
    write_record(bundle_cache, key, bundle)
    return bundle
