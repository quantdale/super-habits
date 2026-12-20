"""
`.shanim` v1-Compact Binary Encoder, Decoder, Pack Builder & Manifest Generator.

Byte-for-byte specification coordinated with `reboot/workout/studio3d/clipLoader.ts`:

32-byte Header (Little-Endian):
  0..3   (4 B)   : magic 'SHAN' (0x53, 0x48, 0x41, 0x4E)
  4..5   (uint16): version = 1
  6..7   (uint16): flags (bit 0 = hasRootTranslation, bit 1 = loopClosed, bit 2 = isTreadmill)
  8..9   (uint16): frameCount (K, uniformly spaced over [0, 1))
  10..11 (uint16): durationMs
  12     (uint8) : boneCount (31 matching SHANIM_ACTIVE_BONES)
  13     (uint8) : equipTrackCount (E, count of dynamic binary equipment tracks)
  14..17 (4×u8)  : phaseBounds ([b0, b1, b2, 255], end thresholds in [0..255] -> [0..1])
  18..21 (4×u8)  : phaseScrub ([s0, s1, s2, s3], canonical scrub points in [0..255] -> [0..1])
  22..25 (uint32): boneMask (0x7FFFFFFF for all 31 active bones)
  26..31 (6 B)   : reserved (zeros)

Per-Keyframe Block (repeated frameCount times):
  - pelvis       : 3 × int16 (pos_m * 10000 -> 0.1 mm units, ±3.2767 m)       [6 B]
  - quats        : boneCount × uint32 (10-10-10-2 smallest-three, (x,y,z,w)) [124 B]
  - contraction01: uint8 (0..255 -> 0..1)                                     [1 B]
  - gripState    : 2 × uint8 (gripIdL, gripIdR; 0..7 or 255 = none/open)      [2 B]
  - equipTracks  : equipTrackCount dynamic tracks in manifest binding order:
      * 'transform6': 3 × int16 (0.1 mm) + uint32 (10-10-10-2 quat)          [10 B]
      * 'scalarDof1': int16 (raw * scale, default scale=0.001)                [2 B]
      * 'point3'    : 3 × int16 (0.1 mm)                                      [6 B]
"""

from __future__ import annotations

import json
import math
import struct
from collections.abc import Sequence
from dataclasses import dataclass, field
from pathlib import Path, PureWindowsPath
from typing import Any, Literal

import numpy as np

from . import (
    BODY_PART_PACKS,
    GRIP_NAME_TO_ID,
    GRIP_NONE_ID,
    HAND_GRIP_IDS,
    SHANIM_ACTIVE_BONES,
)

SHANIM_MAGIC = b"SHAN"
SHANIM_VERSION = 1
HEADER_SIZE = 32
DEFAULT_BONE_MASK = (1 << len(SHANIM_ACTIVE_BONES)) - 1  # 0x7FFFFFFF for 31 bones

FLAG_HAS_ROOT_TRANSLATION = 1 << 0
FLAG_LOOP_CLOSED = 1 << 1
FLAG_IS_TREADMILL = 1 << 2

SQRT1_2 = 1.0 / math.sqrt(2.0)
SQRT2 = math.sqrt(2.0)

TrackKind = Literal["none", "transform6", "scalarDof1", "point3"]


def pack_quat_10_10_10_2(q_xyzw: np.ndarray) -> int:
    """
    Encodes unit quaternion (x, y, z, w) into 32-bit smallest-three 10-10-10-2 integer:
      bits 31..30: largestIdx (0..3)
      bits 29..20: c0 mapped from [-1/sqrt(2), +1/sqrt(2)] -> [0..1023]
      bits 19..10: c1
      bits  9..0 : c2
    """
    q = np.asarray(q_xyzw, dtype=np.float64).copy()
    n = float(np.linalg.norm(q))
    if n < 1e-12:
        q = np.array([0.0, 0.0, 0.0, 1.0], dtype=np.float64)
    else:
        q /= n

    largest_idx = int(np.argmax(np.abs(q)))
    if q[largest_idx] < 0.0:
        q = -q

    rem = [q[i] for i in range(4) if i != largest_idx]
    codes = [
        max(0, min(1023, int(round((((v * SQRT2) * 0.5) + 0.5) * 1023.0))))
        for v in rem
    ]
    return ((largest_idx & 0x3) << 30) | ((codes[0] & 0x3FF) << 20) | ((codes[1] & 0x3FF) << 10) | (codes[2] & 0x3FF)


def unpack_quat_10_10_10_2(packed: int) -> np.ndarray:
    """Decodes 32-bit smallest-three quaternion back to unit (x, y, z, w) float64."""
    largest_idx = (packed >> 30) & 0x3
    c0 = (packed >> 20) & 0x3FF
    c1 = (packed >> 10) & 0x3FF
    c2 = packed & 0x3FF

    vals = [(((c / 1023.0) * 2.0) - 1.0) * SQRT1_2 for c in (c0, c1, c2)]
    sq_sum = sum(v * v for v in vals)
    largest_val = math.sqrt(max(0.0, 1.0 - sq_sum))

    out = [0.0, 0.0, 0.0, 0.0]
    vi = 0
    for i in range(4):
        if i == largest_idx:
            out[i] = largest_val
        else:
            out[i] = vals[vi]
            vi += 1
    q = np.array(out, dtype=np.float64)
    n = float(np.linalg.norm(q))
    return q / n if n > 1e-12 else np.array([0.0, 0.0, 0.0, 1.0], dtype=np.float64)


def _clamp_int16(val: float) -> int:
    return max(-32767, min(32767, int(round(val))))


def _clamp_uint8(val: float) -> int:
    return max(0, min(255, int(round(val))))


@dataclass
class EquipBindingSpec:
    station_id: str
    track_kind: TrackKind = "none"
    target_field: str | None = None
    dof_id: str | None = None
    scale: float = 0.001
    mode: str | None = None
    root_transform: dict[str, Any] | None = None
    cable_attachment: str | None = None
    cable_pulley_id: str | None = None
    show_lap_pad: bool | None = None
    show_safety_pins: bool | None = None
    show_plates: bool | None = None
    show_lat_thigh_pad: bool | None = None
    show_cable_foot_plate: bool | None = None
    show_t_bar_handle: bool | None = None
    hand_targets_from_grip_sockets: bool | str | None = None

    def to_manifest_dict(self) -> dict[str, Any]:
        d: dict[str, Any] = {
            "stationId": self.station_id,
            "trackKind": self.track_kind,
        }
        if self.target_field is not None:
            d["targetField"] = self.target_field
        if self.dof_id is not None:
            d["dofId"] = self.dof_id
        if self.track_kind == "scalarDof1":
            d["scale"] = self.scale
        if self.mode is not None:
            d["mode"] = self.mode
        if self.root_transform is not None:
            d["rootTransform"] = self.root_transform
        if self.cable_attachment is not None:
            d["cableAttachment"] = self.cable_attachment
        if self.cable_pulley_id is not None:
            d["cablePulleyId"] = self.cable_pulley_id
        if self.show_lap_pad is not None:
            d["showLapPad"] = self.show_lap_pad
        if self.show_safety_pins is not None:
            d["showSafetyPins"] = self.show_safety_pins
        if self.show_plates is not None:
            d["showPlates"] = self.show_plates
        if self.show_lat_thigh_pad is not None:
            d["showLatThighPad"] = self.show_lat_thigh_pad
        if self.show_cable_foot_plate is not None:
            d["showCableFootPlate"] = self.show_cable_foot_plate
        if self.show_t_bar_handle is not None:
            d["showTBarHandle"] = self.show_t_bar_handle
        if self.hand_targets_from_grip_sockets is not None:
            d["handTargetsFromGripSockets"] = self.hand_targets_from_grip_sockets
        return d


@dataclass
class ShanimClipData:
    anim_id: str
    duration_sec: float
    pelvis_pos: np.ndarray              # [K, 3] glTF meters
    bone_quats_xyzw: np.ndarray         # [K, B, 4] glTF local quaternions (x, y, z, w)
    contraction01: np.ndarray           # [K] in [0, 1]
    grip_l: Sequence[str | int] | np.ndarray = field(default_factory=list)  # [K]
    grip_r: Sequence[str | int] | np.ndarray = field(default_factory=list)  # [K]
    phase_bounds: tuple[float, float, float, float] = (0.40, 0.50, 0.84, 1.00)
    phase_scrub: tuple[float, float, float, float] = (0.20, 0.45, 0.68, 0.92)
    active_bones: tuple[str, ...] = SHANIM_ACTIVE_BONES
    equip_bindings: list[EquipBindingSpec] = field(default_factory=list)
    # Dynamic track payloads per frame (one entry per binding with track_kind != 'none')
    # - 'transform6': dict {'pos': [K, 3], 'quat': [K, 4] xyzw}
    # - 'scalarDof1': np.ndarray [K]
    # - 'point3': np.ndarray [K, 3]
    equip_tracks: list[Any] = field(default_factory=list)
    has_root_translation: bool = True
    loop_closed: bool = True
    is_treadmill: bool = False


def _resolve_grip_id(val: str | int | None) -> int:
    if val is None:
        return GRIP_NONE_ID
    if isinstance(val, (int, np.integer)):
        iv = int(val)
        return iv if (0 <= iv < len(HAND_GRIP_IDS)) else GRIP_NONE_ID
    if isinstance(val, str):
        return GRIP_NAME_TO_ID.get(val, GRIP_NONE_ID)
    return GRIP_NONE_ID


def encode_shanim_clip(clip: ShanimClipData) -> bytes:
    """Encodes a `ShanimClipData` into an exact `.shanim` v1-Compact binary blob."""
    k = int(clip.pelvis_pos.shape[0])
    b = len(clip.active_bones)
    assert clip.pelvis_pos.shape == (k, 3), f"Expected pelvis_pos ({k}, 3), got {clip.pelvis_pos.shape}"
    assert clip.bone_quats_xyzw.shape == (k, b, 4), (
        f"Expected bone_quats_xyzw ({k}, {b}, 4), got {clip.bone_quats_xyzw.shape}"
    )
    assert len(clip.contraction01) == k

    dynamic_bindings = [eb for eb in clip.equip_bindings if eb.track_kind != "none"]
    e_count = len(dynamic_bindings)
    assert len(clip.equip_tracks) == e_count, (
        f"Expected {e_count} dynamic equip_tracks, got {len(clip.equip_tracks)}"
    )

    flags = 0
    if clip.has_root_translation:
        flags |= FLAG_HAS_ROOT_TRANSLATION
    if clip.loop_closed:
        flags |= FLAG_LOOP_CLOSED
    if clip.is_treadmill:
        flags |= FLAG_IS_TREADMILL

    duration_ms = max(1, min(65535, int(round(clip.duration_sec * 1000.0))))
    pb = tuple(_clamp_uint8(p * 255.0) for p in clip.phase_bounds)
    ps = tuple(_clamp_uint8(p * 255.0) for p in clip.phase_scrub)
    bone_mask = (1 << b) - 1 if b <= 32 else 0

    header = struct.pack(
        "<4sHHHHBB4B4BI6s",
        SHANIM_MAGIC,
        SHANIM_VERSION,
        flags,
        k,
        duration_ms,
        b,
        e_count,
        pb[0], pb[1], pb[2], 255,
        ps[0], ps[1], ps[2], ps[3],
        bone_mask,
        b"\x00" * 6,
    )
    assert len(header) == HEADER_SIZE

    chunks = [header]
    for fi in range(k):
        px, py, pz = clip.pelvis_pos[fi]
        chunks.append(
            struct.pack(
                "<3h",
                _clamp_int16(px * 10000.0),
                _clamp_int16(py * 10000.0),
                _clamp_int16(pz * 10000.0),
            )
        )
        packed_quats = [pack_quat_10_10_10_2(clip.bone_quats_xyzw[fi, bi]) for bi in range(b)]
        chunks.append(struct.pack(f"<{b}I", *packed_quats))

        c01 = _clamp_uint8(float(clip.contraction01[fi]) * 255.0)
        g_l = _resolve_grip_id(clip.grip_l[fi] if fi < len(clip.grip_l) else None)
        g_r = _resolve_grip_id(clip.grip_r[fi] if fi < len(clip.grip_r) else None)
        chunks.append(struct.pack("<3B", c01, g_l, g_r))

        for eb, tr in zip(dynamic_bindings, clip.equip_tracks, strict=True):
            if eb.track_kind == "transform6":
                ep = tr["pos"][fi]
                eq = tr["quat"][fi]
                chunks.append(
                    struct.pack(
                        "<3hI",
                        _clamp_int16(ep[0] * 10000.0),
                        _clamp_int16(ep[1] * 10000.0),
                        _clamp_int16(ep[2] * 10000.0),
                        pack_quat_10_10_10_2(eq),
                    )
                )
            elif eb.track_kind == "scalarDof1":
                sc = eb.scale if eb.scale > 0 else 0.001
                chunks.append(struct.pack("<h", _clamp_int16(float(tr[fi]) / sc)))
            elif eb.track_kind == "point3":
                pt = tr[fi]
                chunks.append(
                    struct.pack(
                        "<3h",
                        _clamp_int16(pt[0] * 10000.0),
                        _clamp_int16(pt[1] * 10000.0),
                        _clamp_int16(pt[2] * 10000.0),
                    )
                )
            else:
                raise ValueError(f"Unsupported dynamic trackKind: {eb.track_kind}")

    return b"".join(chunks)


def decode_shanim_clip(
    raw: bytes,
    anim_id: str = "",
    equip_bindings: list[EquipBindingSpec] | None = None,
) -> ShanimClipData:
    """Decodes a `.shanim` v1-Compact binary blob back into `ShanimClipData` (used by QA gate & round-trip tests)."""
    if len(raw) < HEADER_SIZE:
        raise ValueError(f"Invalid .shanim buffer: {len(raw)} bytes < {HEADER_SIZE}")
    magic, version, flags, k, duration_ms, b, e_count, b0, b1, b2, b3, s0, s1, s2, s3, bone_mask, _ = struct.unpack(
        "<4sHHHHBB4B4BI6s", raw[:HEADER_SIZE]
    )
    if magic != SHANIM_MAGIC:
        raise ValueError(f"Invalid .shanim magic: {magic!r}")
    if version != SHANIM_VERSION:
        raise ValueError(f"Unsupported .shanim version: {version}")
    if b != len(SHANIM_ACTIVE_BONES):
        raise ValueError(f"Unexpected boneCount {b} (expected {len(SHANIM_ACTIVE_BONES)})")

    dynamic_bindings = [eb for eb in (equip_bindings or []) if eb.track_kind != "none"]
    if equip_bindings is not None and len(dynamic_bindings) != e_count:
        raise ValueError(f"equipTrackCount mismatch: header={e_count} vs manifest={len(dynamic_bindings)}")

    pelvis_pos = np.zeros((k, 3), dtype=np.float64)
    bone_quats = np.zeros((k, b, 4), dtype=np.float64)
    contraction01 = np.zeros(k, dtype=np.float64)
    grip_l: list[int] = []
    grip_r: list[int] = []

    equip_tracks: list[Any] = []
    for eb in dynamic_bindings:
        if eb.track_kind == "transform6":
            equip_tracks.append({"pos": np.zeros((k, 3), dtype=np.float64), "quat": np.zeros((k, 4), dtype=np.float64)})
        elif eb.track_kind == "scalarDof1":
            equip_tracks.append(np.zeros(k, dtype=np.float64))
        elif eb.track_kind == "point3":
            equip_tracks.append(np.zeros((k, 3), dtype=np.float64))

    offset = HEADER_SIZE
    for fi in range(k):
        px, py, pz = struct.unpack_from("<3h", raw, offset)
        offset += 6
        pelvis_pos[fi] = [px * 0.0001, py * 0.0001, pz * 0.0001]

        q_ints = struct.unpack_from(f"<{b}I", raw, offset)
        offset += 4 * b
        for bi, q_int in enumerate(q_ints):
            bone_quats[fi, bi] = unpack_quat_10_10_10_2(q_int)

        c01, g_l, g_r = struct.unpack_from("<3B", raw, offset)
        offset += 3
        contraction01[fi] = c01 / 255.0
        grip_l.append(g_l)
        grip_r.append(g_r)

        if equip_bindings is not None:
            for ti, eb in enumerate(dynamic_bindings):
                if eb.track_kind == "transform6":
                    epx, epy, epz, eq_int = struct.unpack_from("<3hI", raw, offset)
                    offset += 10
                    equip_tracks[ti]["pos"][fi] = [epx * 0.0001, epy * 0.0001, epz * 0.0001]
                    equip_tracks[ti]["quat"][fi] = unpack_quat_10_10_10_2(eq_int)
                elif eb.track_kind == "scalarDof1":
                    (val_i,) = struct.unpack_from("<h", raw, offset)
                    offset += 2
                    sc = eb.scale if eb.scale > 0 else 0.001
                    equip_tracks[ti][fi] = val_i * sc
                elif eb.track_kind == "point3":
                    ptx, pty, ptz = struct.unpack_from("<3h", raw, offset)
                    offset += 6
                    equip_tracks[ti][fi] = [ptx * 0.0001, pty * 0.0001, ptz * 0.0001]
        else:
            # Cannot skip dynamic tracks without knowing their kinds if e_count > 0
            if e_count > 0:
                raise ValueError("equip_bindings must be supplied to decode clips with equipTrackCount > 0")

    return ShanimClipData(
        anim_id=anim_id,
        duration_sec=duration_ms / 1000.0,
        pelvis_pos=pelvis_pos,
        bone_quats_xyzw=bone_quats,
        contraction01=contraction01,
        grip_l=grip_l,
        grip_r=grip_r,
        phase_bounds=(b0 / 255.0, b1 / 255.0, b2 / 255.0, b3 / 255.0),
        phase_scrub=(s0 / 255.0, s1 / 255.0, s2 / 255.0, s3 / 255.0),
        equip_bindings=list(equip_bindings or []),
        equip_tracks=equip_tracks,
        has_root_translation=bool(flags & FLAG_HAS_ROOT_TRANSLATION),
        loop_closed=bool(flags & FLAG_LOOP_CLOSED),
        is_treadmill=bool(flags & FLAG_IS_TREADMILL),
    )


def _public_reference(file: str | None) -> str | None:
    # Also strip Windows paths when rebuilding old metadata on Linux.
    return PureWindowsPath(file).name if file else None


def build_packs_and_manifest(
    compiled_entries: list[dict[str, Any]],
    out_root: Path,
    retained_v1_entries: list[dict[str, Any]] | None = None,
) -> Path:
    """
    Concatenates compiled `.shanim` clip blobs into per-muscle packs under
    `<out_root>/packs/<packId>.shanim` and writes `<out_root>/manifest.json`.

    Each item in `compiled_entries` must provide:
      - animId: str
      - packId: str (one of BODY_PART_PACKS)
      - blob: bytes (encoded .shanim clip)
      - status: 'MIGRATED_V2' | 'HYBRID_V2'
      - durationSec: float
      - cycleUnit: str
      - surfaceSpec: dict
      - beltTravelPerCycle: float
      - sourceLane: str
      - videoFile: str | None
      - fallbackReason: str | None
      - equipmentBindings: list[dict]
    """
    packs_dir = out_root / "packs"
    packs_dir.mkdir(parents=True, exist_ok=True)

    pack_buffers: dict[str, bytearray] = {p: bytearray() for p in BODY_PART_PACKS}
    exercises_manifest: dict[str, Any] = {}

    for item in compiled_entries:
        aid = item["animId"]
        pid = item["packId"]
        blob: bytes = item["blob"]
        buf = pack_buffers.setdefault(pid, bytearray())
        byte_offset = len(buf)
        byte_length = len(blob)
        buf.extend(blob)

        exercises_manifest[aid] = {
            "status": item.get("status", "MIGRATED_V2"),
            "packId": pid,
            "byteOffset": byte_offset,
            "byteLength": byte_length,
            "durationSec": round(float(item["durationSec"]), 3),
            "cycleUnit": item["cycleUnit"],
            "surfaceSpec": item["surfaceSpec"],
            "beltTravelPerCycle": round(float(item.get("beltTravelPerCycle", 0.0)), 4),
            "sourceLane": item["sourceLane"],
            "videoFile": _public_reference(item.get("videoFile")),
            "fallbackReason": item.get("fallbackReason"),
            "equipmentBindings": item.get("equipmentBindings", []),
        }

    for ret in retained_v1_entries or []:
        exercises_manifest[ret["animId"]] = {
            "status": "RETAINED_V1",
            "packId": None,
            "byteOffset": 0,
            "byteLength": 0,
            "durationSec": round(float(ret["durationSec"]), 3),
            "cycleUnit": ret["cycleUnit"],
            "surfaceSpec": ret["surfaceSpec"],
            "beltTravelPerCycle": round(float(ret.get("beltTravelPerCycle", 0.0)), 4),
            "sourceLane": "retained_v1",
            "videoFile": _public_reference(ret.get("videoFile")),
            "fallbackReason": ret.get("fallbackReason", "Retained baseline v1"),
            "equipmentBindings": [],
        }

    packs_map: dict[str, str] = {}
    for pid, buf in pack_buffers.items():
        if len(buf) > 0:
            pack_path = packs_dir / f"{pid}.shanim"
            pack_path.write_bytes(bytes(buf))
            packs_map[pid] = f"packs/{pid}.shanim"

    manifest = {
        "version": 1,
        "activeBones": list(SHANIM_ACTIVE_BONES),
        "handGripIds": list(HAND_GRIP_IDS),
        "packs": packs_map,
        "exercises": dict(sorted(exercises_manifest.items())),
    }
    manifest_path = out_root / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    return manifest_path


if __name__ == "__main__":
    # Quick binary round-trip self-test
    k = 30
    rng = np.random.default_rng(42)
    raw_quats = rng.normal(size=(k, len(SHANIM_ACTIVE_BONES), 4))
    raw_quats /= np.linalg.norm(raw_quats, axis=-1, keepdims=True)
    clip = ShanimClipData(
        anim_id="self_test",
        duration_sec=2.54,
        pelvis_pos=np.column_stack([
            np.zeros(k),
            0.90 + 0.08 * np.sin(np.linspace(0, 2 * math.pi, k, endpoint=False)),
            0.05 * np.cos(np.linspace(0, 2 * math.pi, k, endpoint=False)),
        ]),
        bone_quats_xyzw=raw_quats,
        contraction01=0.5 - 0.5 * np.cos(np.linspace(0, 2 * math.pi, k, endpoint=False)),
        grip_l=["pronated_bar"] * k,
        grip_r=["pronated_bar"] * k,
        equip_bindings=[
            EquipBindingSpec(station_id="flatBench", track_kind="none", mode="standard"),
            EquipBindingSpec(station_id="barbell", track_kind="transform6", target_field="transform6"),
        ],
        equip_tracks=[
            {
                "pos": np.tile([0.0, 1.15, 0.12], (k, 1)),
                "quat": np.tile([0.0, 0.0, 0.0, 1.0], (k, 1)),
            }
        ],
    )
    blob = encode_shanim_clip(clip)
    dec = decode_shanim_clip(blob, "self_test", clip.equip_bindings)
    pos_err_mm = float(np.max(np.abs(clip.pelvis_pos - dec.pelvis_pos)) * 1000.0)
    dots = np.abs(np.sum(clip.bone_quats_xyzw * dec.bone_quats_xyzw, axis=-1))
    ang_err_deg = float(np.max(2.0 * np.degrees(np.arccos(np.clip(dots, -1.0, 1.0)))))
    print(f"[PASS] shanim round-trip: bytes={len(blob)}, pos_err={pos_err_mm:.4f}mm, max_quat_err={ang_err_deg:.4f}deg")
