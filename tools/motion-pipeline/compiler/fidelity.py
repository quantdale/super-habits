"""Read-only, offline joint fidelity triage. Run from tools/motion-pipeline:
python -B -m compiler.fidelity [--cache-root PATH] [ANIM_ID ...]

Emit JSON to stdout. Invalid correspondence is an error, never a similarity score.
See docs/workout-studio/fidelity.md for interpretation and limits.
"""

from __future__ import annotations

import argparse
import json
import struct
from collections import Counter
from hashlib import sha256
from pathlib import Path, PureWindowsPath
from typing import Any

import numpy as np
from scipy.spatial.transform import Rotation

from . import (
    CACHE_ROOT,
    EXERCISE_SPECS_PATH,
    REPO_ROOT,
    SHANIM_ACTIVE_BONES,
    load_rest_spec,
)
from .shanim_encoder import EquipBindingSpec, ShanimClipData, decode_shanim_clip

STUDIO = REPO_ROOT / "public" / "studio3d"
# Same ordering on MediaPipe and the rig; each chain runs proximal to distal.
LANDMARKS = (11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28)
BONES = ("upperarm", "lowerarm", "hand", "thigh", "calf", "foot")
JOINTS = {"shoulder": (6, 0, 2), "elbow": (0, 2, 4), "hip": (0, 6, 8), "knee": (6, 8, 10)}


def clip_landmarks(clip: ShanimClipData, nodes: dict) -> np.ndarray:
    """FK on the decoded keys, using glTF local transforms as in fkEvaluator.ts."""
    positions = {"pelvis": clip.pelvis_pos}
    transforms = {}
    for i, bone in enumerate(SHANIM_ACTIVE_BONES):
        node = nodes[bone]
        local = Rotation.from_quat(clip.bone_quats_xyzw[:, i]).as_matrix() * node["s"]
        if bone == "pelvis":
            transforms[bone] = local
        else:
            parent = node["parent"]
            positions[bone] = positions[parent] + transforms[parent] @ node["t"]
            transforms[bone] = transforms[parent] @ local
    return np.stack([positions[f"{bone}_{side}"] for bone in BONES for side in "lr"], axis=1)


def joint_angles(points: np.ndarray, indices: np.ndarray) -> np.ndarray:
    a, b, c = points[:, indices].transpose(1, 0, 2)
    u, v = a - b, c - b
    if np.any(np.linalg.norm(u, axis=1) < 1e-6) or np.any(np.linalg.norm(v, axis=1) < 1e-6):
        raise ValueError("degenerate joint segment")
    return np.degrees(np.arctan2(np.linalg.norm(np.cross(u, v), axis=1), (u * v).sum(axis=1)))


def phase_correlations(reference: np.ndarray, phase: np.ndarray, motion: np.ndarray) -> np.ndarray:
    """Pearson r at every whole-key lag; sample the clip, not missing reference points."""
    keys = np.arange(len(motion))
    samples = np.interp(phase * len(keys) + keys[:, None], keys, motion, period=len(keys))
    samples -= samples.mean(axis=1, keepdims=True)
    centered = reference - reference.mean()
    denom = np.linalg.norm(samples, axis=1) * np.linalg.norm(centered)
    return np.divide(samples @ centered, denom, out=np.zeros_like(denom), where=denom > 1e-8)


def compare_joints(
    reference: np.ndarray, visibility: np.ndarray, phase: np.ndarray, motion: np.ndarray
) -> dict[str, Any]:
    if not all(np.isfinite(a).all() for a in (reference, visibility, phase, motion)):
        raise ValueError("non-finite pose data")
    if not np.all((visibility >= 0) & (visibility <= 1)):
        raise ValueError("invalid landmark visibility")
    joints = {}
    curves = {}
    for name, chain in JOINTS.items():
        for side, suffix in enumerate("lr"):
            key = f"{name}_{suffix}"
            indices = np.array(chain) + side
            valid = (visibility[:, indices] >= 0.5).all(axis=1)
            t = phase[valid]
            row = joints[key] = {"visibleFrames": len(t), "flags": []}
            if len(t) < max(8, 0.7 * len(phase)) or np.diff(np.r_[0, t, 1]).max() > 0.20:
                row["flags"].append("insufficient")
                continue
            ref = joint_angles(reference[valid], indices)
            sim = joint_angles(motion, indices)
            ref_bounds, sim_bounds = np.percentile(ref, [5, 95]), np.percentile(sim, [5, 95])
            ref_rom, sim_rom = np.ptp(ref_bounds), np.ptp(sim_bounds)
            median_delta = float(np.median(sim) - np.median(ref))
            row.update(
                refDeg=ref_bounds.round(2).tolist(),
                clipDeg=sim_bounds.round(2).tolist(),
                medianDeltaDeg=round(median_delta, 2),
                refSeamDeg=round(float(abs(ref[-1] - ref[0])), 2) if valid[0] and valid[-1] else None,
            )
            if abs(sim_rom - ref_rom) >= 20:
                row["flags"].append("short" if sim_rom < ref_rom else "excess")
            if abs(median_delta) >= 25:
                row["flags"].append("offset")
            if min(ref_rom, sim_rom) < 10:
                row["flags"].append("low_motion")
            else:
                curves[key] = phase_correlations(ref, t, sim)

    return {"commonLag": align_curves(curves, joints), "joints": joints}


def align_curves(curves: dict[str, np.ndarray], joints: dict) -> float | None:
    # The compiler can rotate the cycle origin. Fit ONE shift, never one per limb:
    # otherwise a delayed knee or a wrong alternating pattern could look perfect.
    lag = None
    if curves:
        mean_curve = np.mean(list(curves.values()), axis=0)
        common = int(np.argmax(mean_curve))
        lag = round((common / len(mean_curve) + 0.5) % 1 - 0.5, 4)
        for key, curve in curves.items():
            row = joints[key]
            best = int(np.argmax(curve))
            row.update(
                rawR=round(float(curve[0]), 3),
                alignedR=round(float(curve[common]), 3),
                bestR=round(float(curve[best]), 3),
                bestLag=round((best / len(curve) + 0.5) % 1 - 0.5, 4),
            )
            if curve[common] < 0.75:
                row["flags"].append("timing" if curve[best] >= 0.75 else "shape")
    return lag


def reference_window(aid: str, entry: dict, spec: dict, bundle: dict) -> tuple:
    path = bundle["selectedVideoPath"]
    if (
        bundle["animId"] != aid
        or path not in spec["videoFiles"]
        or not (PureWindowsPath(path).name == entry["videoFile"] == bundle["selectedVideoFile"])
    ):
        raise ValueError("pose identity mismatch")
    duration = float(bundle["durationSec"])
    if (
        not np.isfinite(duration)
        or duration <= 0
        or np.clip(duration, *spec["cadenceBoundsSec"]) != entry["durationSec"]
    ):
        raise ValueError("pose duration mismatch")
    frames = bundle["cycleFrames"]
    numbers, times = frame_times(frames, bundle["activeWindowSec"])
    span = times[-1] - times[0]
    phase = (times - times[0]) / span
    xyz = np.asarray([fr["w3d"] for fr in frames], dtype=float)
    vis = np.asarray([fr["vis"] for fr in frames], dtype=float)
    if xyz.shape != (len(frames), 33, 3) or vis.shape != (len(frames), 33):
        raise ValueError("invalid MediaPipe dimensions")
    tracked = {fr["frame"] for fr in bundle["rtmData"]["frames"] if fr["k2d"] is not None}
    window = {
        "frameRange": numbers[[0, -1]].tolist(),
        "timeRangeSec": times[[0, -1]].tolist(),
        "frames": len(frames),
        "rtmMissing": len(set(numbers) - tracked),
        "bundleSec": duration,
        "spanMismatch": bool(abs(span / duration - 1) > 0.10),
        "gaps": bool(np.diff(times).max() > 1.5 * np.median(np.diff(times))),
    }
    return xyz[:, LANDMARKS], vis[:, LANDMARKS], phase, window


def frame_times(frames: list[dict], active_window: list[float]) -> tuple[np.ndarray, np.ndarray]:
    times = np.array([fr["t"] for fr in frames])
    numbers = np.array([fr["frame"] for fr in frames])
    if (
        len(frames) < 2
        or not np.isfinite(times).all()
        or not np.issubdtype(numbers.dtype, np.integer)
        or numbers[0] < 0
        or np.any(np.diff(times) <= 0)
        or np.any(np.diff(numbers) <= 0)
    ):
        raise ValueError("invalid reference chronology")
    start, end = active_window
    # Match the extractor's 50 ms tolerance; a translated timestamp series
    # would pass a normalized phase check but point at the wrong video span.
    if times[0] < 0 or not (start - 0.05 <= times[0] < times[-1] <= end + 0.05):
        raise ValueError("cycle outside active window")
    # t is frame / source FPS rounded to four decimal places. The two
    # endpoint rounding errors together can account for at most 0.1 ms.
    if not np.allclose(times, numbers / numbers[-1] * times[-1], atol=0.000101, rtol=0):
        raise ValueError("inconsistent frame timestamps")
    return numbers, times


def parse_record(raw: bytes, label: str) -> dict:
    try:
        record = json.loads(raw)
    except (ValueError, UnicodeError) as exc:
        raise ValueError(f"Invalid {label} JSON") from exc
    if not isinstance(record, dict):
        raise ValueError(f"Expected object for {label}")
    return record


def read_clip(aid: str, entry: dict, spec: dict, qa: dict, packs: dict, cache: Path) -> tuple[bytes, dict]:
    m6 = cache / "m6_cache"
    meta = parse_record((m6 / f"{aid}.json").read_bytes(), aid)
    cached = (m6 / f"{aid}.shanim").read_bytes()
    if (
        not (spec["animId"] == meta["animId"] == qa["animId"] == aid)
        or meta["qa"] != qa
        or meta["durationSec"] != qa["durationSec"]
        or (meta["videoFile"] or "").replace("\\", "/").split("/")[-1] != (entry["videoFile"] or "")
        or meta["cycleUnit"] != entry["cycleUnit"]
        or any(meta[k] != spec[k] for k in ("packId", "cycleUnit", "equipmentBindings"))
    ):
        raise ValueError("M6 identity mismatch")
    if entry["status"] == "RETAINED_V1":
        # Rejected V2 candidates have no pack range. Never call these shipped
        # bytes or compare the V1 runtime against a V2 reference by accident.
        if (
            entry["sourceLane"] != "retained_v1"
            or entry["packId"] is not None
            or entry["byteLength"] != 0
            or entry["byteOffset"] != 0
            or qa["passed"] is not False
            or not any(d["severity"] == "BLOCKER" for d in qa["diagnostics"])
        ):
            raise ValueError("invalid rejected candidate")
        return cached, meta

    offset, length = entry["byteOffset"], entry["byteLength"]
    if (
        offset < 0
        or length <= 0
        or qa["passed"] is not True
        or any(
            meta[k] != entry[k]
            for k in ("status", "sourceLane", "packId", "durationSec", "equipmentBindings")
        )
    ):
        raise ValueError("invalid shipped clip metadata")
    packed = packs[entry["packId"]][offset : offset + length]
    if len(packed) != length or packed != cached:
        raise ValueError("shipped byte range and M6 clip differ")
    return packed, meta


def diagnose(aid: str, entry: dict, spec: dict, qa: dict, packs: dict, nodes: dict, cache: Path) -> dict:
    raw, meta = read_clip(aid, entry, spec, qa, packs, cache)
    bindings = [
        EquipBindingSpec(station_id=b["stationId"], track_kind=b["trackKind"], scale=b.get("scale", 0.001))
        for b in meta["equipmentBindings"]
    ]
    clip = decode_shanim_clip(raw, aid, bindings)
    if clip.duration_sec != meta["durationSec"] or len(clip.pelvis_pos) < 2:
        raise ValueError("invalid clip timing")
    lane = meta["sourceLane"]
    rejected = entry["status"] == "RETAINED_V1"
    warnings = [d["bodyPartOrEquipment"] for d in qa["diagnostics"] if d["severity"] == "WARN"]
    warned = "reference_correlation" in warnings
    legacy_r = qa["metrics"]["refCorrelationR"]
    if warned != (legacy_r is not None and legacy_r < 0.75) or (warned and lane != "lane1_video"):
        raise ValueError("inconsistent historical warning")
    result = {
        "clipSource": "rejected_candidate" if rejected else "shipped",
        "lane": lane,
        "pack": meta["packId"],
        "durationSec": clip.duration_sec,
        "clipSha256": sha256(raw).hexdigest(),
        "legacyR": legacy_r,
        "warnings": warnings,
        "blockers": [d["bodyPartOrEquipment"] for d in qa["diagnostics"] if d["severity"] == "BLOCKER"],
    }
    if lane == "lane1_video" and spec["primaryLane"] == lane:
        raw_pose = (cache / "poses" / f"{aid}_bundle.json").read_bytes()
        xyz, vis, phase, window = reference_window(aid, meta, spec, parse_record(raw_pose, aid))
        result.update(bundleSha256=sha256(raw_pose).hexdigest(), window=window)
        result.update(compare_joints(xyz, vis, phase, clip_landmarks(clip, nodes)))
    elif lane not in ("lane2_mocap", "lane3_hybrid"):
        raise ValueError("invalid video lane")
    return dict(result, disposition=disposition(result))


def disposition(result: dict) -> str:
    if result["clipSource"] == "rejected_candidate":
        return "rejected_candidate"
    if "joints" not in result:
        return "no_video_pose"
    joints = result["joints"].values()
    flags = {flag for joint in joints for flag in joint["flags"]}
    if flags & {"short", "excess", "offset"}:
        return "review_range_or_offset"
    if flags & {"timing", "shape"}:
        return "review_timing_or_shape"
    if (
        result["commonLag"] is None
        or result["window"]["gaps"]
        or result["window"]["spanMismatch"]
        or any(j.get("refSeamDeg") is None or j["refSeamDeg"] >= 20 for j in joints)
    ):
        return "limited_evidence"
    return "not_reproduced_on_measured_joints"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache-root", type=Path, default=CACHE_ROOT)
    parser.add_argument("anim_ids", nargs="*")
    args = parser.parse_args()
    manifest = parse_record((STUDIO / "manifest.json").read_bytes(), "manifest")
    specs = parse_record(EXERCISE_SPECS_PATH.read_bytes(), "specs")["exercises"]
    entries = manifest["exercises"]
    report = parse_record((args.cache_root / "qa/m6/qa_gate_report.json").read_bytes(), "M6")["results"]
    history = {row["animId"]: row for row in report}
    if (
        manifest["version"] != 1
        or tuple(manifest["activeBones"]) != SHANIM_ACTIVE_BONES
        or not entries
        or len(history) != len(report)
        or not (entries.keys() == specs.keys() == history.keys())
    ):
        parser.error("manifest, rig, historical report or catalog mismatch")
    packs = {key: (STUDIO / path).read_bytes() for key, path in manifest["packs"].items()}
    nodes = load_rest_spec()["gltfNodes"]
    results = {}
    for aid in sorted(args.anim_ids or entries):
        try:
            results[aid] = diagnose(
                aid, entries[aid], specs[aid], history[aid], packs, nodes, args.cache_root
            )
        except (OSError, KeyError, IndexError, TypeError, ValueError, struct.error) as exc:
            parser.error(f"{aid}: {exc}")
    counts = Counter(row["disposition"] for row in results.values())
    warning_counts = Counter(
        row["disposition"] for row in results.values() if "reference_correlation" in row["warnings"]
    )
    output = {"counts": counts, "warningCounts": warning_counts, "exercises": results}
    print(json.dumps(output, indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
