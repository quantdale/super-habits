"""Read-only contact diagnostic for the shipped treadmill stride pairs."""

from __future__ import annotations

import json
from hashlib import sha256
from itertools import product
from typing import Any

import numpy as np
from scipy.spatial.transform import Rotation, Slerp

from . import REPO_ROOT, SHANIM_ACTIVE_BONES, load_rest_spec
from .shanim_encoder import EquipBindingSpec, ShanimClipData, decode_shanim_clip


def _sample_foot(clip: ShanimClipData, rest: dict, side: str, incline: bool) -> tuple[np.ndarray, np.ndarray]:
    """Heel socket and eight shoe OBB corners in deck coordinates, at keys and midpoints."""
    nodes = rest["gltfNodes"]
    n = len(clip.pelvis_pos)
    keys = np.arange(n + 1)
    samples = np.arange(2 * n) / 2
    pelvis = np.empty((2 * n, 3))
    pelvis[::2] = clip.pelvis_pos
    pelvis[1::2] = (clip.pelvis_pos + np.roll(clip.pelvis_pos, -1, axis=0)) / 2

    # Inverse of equipmentInteraction.ts's runtime group transform, not the MJCF incline.
    basis = Rotation.from_euler("x", 0.13 if incline else 0).as_matrix()
    origin = basis @ [0, -0.105 if incline else 0, 0]
    foot = f"foot_{side}"
    for bone in ("pelvis", f"thigh_{side}", f"calf_{side}", foot):
        node = nodes[bone]
        translation = pelvis if bone == "pelvis" else node["t"]
        origin = origin + np.einsum("...ij,...j->...i", basis, translation)
        q = clip.bone_quats_xyzw[:, clip.active_bones.index(bone)]
        rotation = Slerp(keys, Rotation.from_quat(np.vstack((q, q[0]))))(samples)
        basis = basis @ (rotation.as_matrix() * node["s"])

    proxy = next(p for p in rest["collisionProxies"]["proxies"] if p["name"] == foot)
    heel = origin + basis @ nodes[proxy["heelSocket"]]["t"]
    center = origin + basis @ proxy["localCenterBone"]
    axes = basis @ Rotation.from_quat(proxy["localQuatBone"]).as_matrix()
    axes /= np.linalg.norm(axes, axis=1, keepdims=True)
    offsets = np.array(list(product((-1, 1), repeat=3))) * proxy["halfExtents"]
    corners = center[:, None, :] + offsets @ axes.transpose(0, 2, 1)
    return heel, corners


def _stance_windows(gap: np.ndarray) -> list[np.ndarray]:
    # Relative height finds candidate stances even when the entire shoe floats or sinks.
    low = gap <= gap.min() + 0.018
    starts = np.flatnonzero(low & ~np.roll(low, 1))
    if not len(starts):
        raise ValueError("No distinct stance and swing")
    windows = []
    for start in starts:
        end = start
        while low[(end + 1) % len(low)]:
            end += 1
        windows.append(np.arange(start, end + 1) % len(low))
    return windows


def _validate_geometry(heel: np.ndarray, corners: np.ndarray, deck_y: float) -> None:
    if (heel.ndim != 2 or heel.shape[1] != 3 or not len(heel) or corners.ndim != 3
            or corners.shape[0] != len(heel) or not corners.shape[1] or corners.shape[2] != 3):
        raise ValueError("Expected matching heel (N, 3) and shoe (N, K, 3) samples")
    if not (np.isfinite(heel).all() and np.isfinite(corners).all() and np.isfinite(deck_y)):
        raise ValueError("Non-finite contact geometry")


def diagnose_foot(heel: np.ndarray, corners: np.ndarray, deck_y: float, travel: float) -> list[dict[str, Any]]:
    """Measure every low-shoe window, including the last-to-first interval exactly once."""
    if not np.isfinite(travel) or travel <= 0:
        raise ValueError("Expected positive belt travel per cycle")
    _validate_geometry(heel, corners, deck_y)
    gap = corners[:, :, 1].min(axis=1) - deck_y
    step = travel / len(heel)
    reports = []
    for indices in _stance_windows(gap):
        points = heel[indices][:, [0, 2]]
        expected_z = -step * np.arange(len(indices))
        drift = points - points[0]
        drift[:, 1] -= expected_z
        peak_index = np.argmax(np.abs(drift[:, 1]))
        peak_z = drift[peak_index, 1]
        peak_drift = np.linalg.norm(drift, axis=1).max()

        # Track the SAME material point across each interval. Differencing successive
        # lowest corners would count a heel-to-toe change of support as sliding.
        shoe = corners[indices]
        support = (shoe[:-1, :, 1] + shoe[1:, :, 1]).argmin(axis=1)
        delta = np.diff(shoe, axis=0)[np.arange(len(support)), support][:, [0, 2]]
        delta[:, 1] += step
        sliding = np.linalg.norm(delta, axis=1).sum()
        low, high = gap[indices].min(), gap[indices].max()
        findings = []
        if len(indices) < 7:
            findings.append("short_stance")
        if abs(peak_z) >= 0.01:
            findings.append("belt_slip")
        if peak_drift >= 0.02:
            findings.append("contact_drift")
        if high > 0.015:
            findings.append("gap")
        if low < -0.012:
            findings.append("penetration")
        reports.append({
            "startSample": int(indices[0]), "endSample": int(indices[-1]),
            "wraps": bool(indices[-1] < indices[0]), "samples": len(indices),
            "expectedZCm": round(float(expected_z[-1]) * 100, 3),
            "heelDeltaZCm": round(float(points[-1, 1] - points[0, 1]) * 100, 3),
            "signedEndSlipCm": round(float(drift[-1, 1]) * 100, 3),
            "signedPeakSlipCm": round(float(peak_z) * 100, 3),
            "peakSlipSample": int(indices[peak_index]),
            "maxLateralCm": round(float(np.abs(drift[:, 0]).max()) * 100, 3),
            "maxContactDriftCm": round(float(peak_drift) * 100, 3),
            "slidingPathCm": round(float(sliding) * 100, 3),
            "minGapCm": round(float(low) * 100, 3), "maxGapCm": round(float(high) * 100, 3),
            "minGapSample": int(indices[np.argmin(gap[indices])]),
            "maxGapSample": int(indices[np.argmax(gap[indices])]),
            "findings": findings,
        })
    return reports


def _treadmill_binding(anim_id: str, entry: dict[str, Any]) -> dict[str, Any]:
    surface = entry["surfaceSpec"]
    if (entry["cycleUnit"] != "stride_pair" or surface["type"] != "treadmill"
            or surface["stationId"] != "treadmill"):
        raise ValueError(f"Expected treadmill stride pair: {anim_id}")
    binding, = entry["equipmentBindings"]
    if (binding["stationId"] != "treadmill" or binding["targetField"] != "cyclePhase"
            or binding["trackKind"] != "scalarDof1" or binding.get("rootTransform") is not None
            or binding["mode"] not in ("run", "flat_run", "incline_walk")):
        raise ValueError(f"Unsupported treadmill binding: {anim_id}")
    return binding


def shipped_report() -> dict[str, Any]:
    studio = REPO_ROOT / "public" / "studio3d"
    try:
        manifest = json.loads((studio / "manifest.json").read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise ValueError("Cannot read the shipped treadmill manifest") from exc
    if manifest["activeBones"] != list(SHANIM_ACTIVE_BONES):
        raise ValueError("Unexpected .shanim bone order")
    rest = load_rest_spec()
    report = {}
    for anim_id in ("cardio_run", "incline_treadmill_walk"):
        entry = manifest["exercises"][anim_id]
        binding = _treadmill_binding(anim_id, entry)
        track = EquipBindingSpec("treadmill", "scalarDof1", scale=binding["scale"])
        with (studio / manifest["packs"][entry["packId"]]).open("rb") as pack:
            pack.seek(entry["byteOffset"])
            raw = pack.read(entry["byteLength"])
        if len(raw) != entry["byteLength"]:
            raise ValueError(f"Truncated pack range: {anim_id}")
        clip = decode_shanim_clip(raw, anim_id, [track])
        if not clip.is_treadmill or not clip.loop_closed:
            raise ValueError(f"Expected looping treadmill clip: {anim_id}")
        # Exercise3DCanvas.tsx overrides the stripe positions after applying the equipment track.
        travel = entry["beltTravelPerCycle"]
        result = {
            "clipSha256": sha256(raw).hexdigest(),
            "durationSec": clip.duration_sec,
            "mode": binding["mode"],
            "samplesPerCycle": 2 * len(clip.pelvis_pos),
            "beltTravelPerCycleM": travel,
        }
        for side in ("l", "r"):
            heel, corners = _sample_foot(clip, rest, side, binding["mode"] == "incline_walk")
            result[f"foot_{side}"] = diagnose_foot(heel, corners, entry["surfaceSpec"]["y"], travel)
        report[anim_id] = result
    return report


if __name__ == "__main__":
    print(json.dumps(shipped_report(), indent=2, allow_nan=False))
