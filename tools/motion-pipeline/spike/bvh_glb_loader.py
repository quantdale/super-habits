"""
Pure-Python BVH (ACCAD / CMU) and glTF-2.0 GLB (Mesh2Motion) skeletal animation loader
for Stage 2 Methodology Spike (Part B — Method 2).

Outputs canonical Super Habits Y-up joint positions (or MuJoCo Z-up) scaled cleanly
to 1.80 m RIG_DIMS stature, with zero Blender subprocess overhead.
"""

from __future__ import annotations

import json
import math
import struct
from pathlib import Path
from typing import Any

import numpy as np


def _euler_matrix_deg(angles: list[float], axes: list[str]) -> np.ndarray:
    R = np.eye(3, dtype=np.float64)
    for ang_deg, ax in zip(angles, axes):
        th = math.radians(ang_deg)
        c, s = math.cos(th), math.sin(th)
        if ax == "Xrotation":
            Ri = np.array([[1, 0, 0], [0, c, -s], [0, s, c]], dtype=np.float64)
        elif ax == "Yrotation":
            Ri = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]], dtype=np.float64)
        elif ax == "Zrotation":
            Ri = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]], dtype=np.float64)
        else:
            Ri = np.eye(3, dtype=np.float64)
        R = R @ Ri
    return R


def _quat_xyzw_to_mat(q: np.ndarray) -> np.ndarray:
    x, y, z, w = q / max(float(np.linalg.norm(q)), 1e-12)
    return np.array(
        [
            [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
            [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
            [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
        ],
        dtype=np.float64,
    )


def load_bvh(path: str | Path) -> dict[str, Any]:
    """
    Parses a BVH file and evaluates world joint positions for every frame.
    Returns {fps, dt, joint_names, positions: [F, J, 3] in Y-up meters}.
    """
    lines = Path(path).read_text(encoding="utf-8", errors="ignore").splitlines()
    joints: list[dict[str, Any]] = []
    stack: list[int] = []
    ch_offset = 0
    i = 0
    while i < len(lines):
        toks = lines[i].strip().split()
        i += 1
        if not toks:
            continue
        kw = toks[0]
        if kw in ("ROOT", "JOINT"):
            name = toks[1]
            parent = stack[-1] if stack else -1
            idx = len(joints)
            joints.append(
                {
                    "name": name,
                    "parent": parent,
                    "offset": np.zeros(3, dtype=np.float64),
                    "channels": [],
                    "ch_start": ch_offset,
                    "is_end": False,
                }
            )
            stack.append(idx)
        elif kw == "End":
            parent = stack[-1]
            idx = len(joints)
            joints.append(
                {
                    "name": joints[parent]["name"] + "_End",
                    "parent": parent,
                    "offset": np.zeros(3, dtype=np.float64),
                    "channels": [],
                    "ch_start": ch_offset,
                    "is_end": True,
                }
            )
            stack.append(idx)
        elif kw == "OFFSET":
            joints[stack[-1]]["offset"] = np.array([float(toks[1]), float(toks[2]), float(toks[3])], dtype=np.float64)
        elif kw == "CHANNELS":
            nc = int(toks[1])
            joints[stack[-1]]["channels"] = toks[2 : 2 + nc]
            ch_offset += nc
        elif kw == "}":
            stack.pop()
        elif kw == "MOTION":
            break

    n_frames = 0
    dt = 1.0 / 120.0
    while i < len(lines):
        line = lines[i].strip()
        i += 1
        if line.startswith("Frames:"):
            n_frames = int(line.split(":")[1].strip())
        elif line.startswith("Frame Time:"):
            dt = float(line.split(":")[1].strip())
            break

    motion_rows: list[list[float]] = []
    for line in lines[i:]:
        s = line.strip()
        if not s:
            continue
        motion_rows.append([float(x) for x in s.split()])
    M = np.array(motion_rows[:n_frames] if n_frames else motion_rows, dtype=np.float64)
    n_frames = len(M)
    n_j = len(joints)

    # Evaluate FK per frame
    world_pos = np.zeros((n_frames, n_j, 3), dtype=np.float64)
    for f in range(n_frames):
        row = M[f]
        rots = [np.eye(3, dtype=np.float64) for _ in range(n_j)]
        poss = [np.zeros(3, dtype=np.float64) for _ in range(n_j)]
        for j_idx, j in enumerate(joints):
            p_idx = j["parent"]
            off = j["offset"].copy()
            chs = j["channels"]
            cs = j["ch_start"]
            t_local = np.zeros(3, dtype=np.float64)
            rot_axes: list[str] = []
            rot_vals: list[float] = []
            for k, c in enumerate(chs):
                val = float(row[cs + k])
                if c == "Xposition":
                    t_local[0] = val
                elif c == "Yposition":
                    t_local[1] = val
                elif c == "Zposition":
                    t_local[2] = val
                else:
                    rot_axes.append(c)
                    rot_vals.append(val)
            R_loc = _euler_matrix_deg(rot_vals, rot_axes) if rot_axes else np.eye(3, dtype=np.float64)
            if p_idx < 0:
                poss[j_idx] = off + t_local
                rots[j_idx] = R_loc
            else:
                poss[j_idx] = poss[p_idx] + rots[p_idx] @ (off + t_local)
                rots[j_idx] = rots[p_idx] @ R_loc
            world_pos[f, j_idx] = poss[j_idx]

    # Auto-detect BVH unit scale from total vertical body height in frame 0 (target ~1.72m head-to-heel)
    y_span = float(world_pos[0, :, 1].max() - world_pos[0, :, 1].min())
    scale = 1.72 / max(y_span, 1e-4) if (y_span > 3.0 or y_span < 0.8) else 1.0
    world_pos *= scale

    return {
        "fps": round(1.0 / dt, 3),
        "dt": dt,
        "scale_applied": round(scale, 5),
        "joint_names": [j["name"] for j in joints],
        "positions": world_pos,  # [F, J, 3] in BVH Y-up meters
    }


def _read_accessor(gltf: dict[str, Any], bin_data: bytes, acc_idx: int) -> np.ndarray:
    acc = gltf["accessors"][acc_idx]
    bv = gltf["bufferViews"][acc["bufferView"]]
    offset = int(bv.get("byteOffset", 0)) + int(acc.get("byteOffset", 0))
    count = int(acc["count"])
    comp_map = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
    ncomp_map = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
    dt = comp_map[acc["componentType"]]
    nc = ncomp_map[acc["type"]]
    stride = int(bv.get("byteStride", 0))
    elem_bytes = np.dtype(dt).itemsize * nc
    if stride and stride != elem_bytes:
        arr = np.empty((count, nc), dtype=dt)
        for i in range(count):
            pos = offset + i * stride
            arr[i] = np.frombuffer(bin_data, dtype=dt, count=nc, offset=pos)
        return arr.astype(np.float64)
    arr = np.frombuffer(bin_data, dtype=dt, count=count * nc, offset=offset)
    return arr.reshape(count, nc).astype(np.float64) if nc > 1 else arr.astype(np.float64)


def _slerp(q0: np.ndarray, q1: np.ndarray, a: float) -> np.ndarray:
    q0 = q0 / max(float(np.linalg.norm(q0)), 1e-12)
    q1 = q1 / max(float(np.linalg.norm(q1)), 1e-12)
    dot = float(np.dot(q0, q1))
    if dot < 0.0:
        q1 = -q1
        dot = -dot
    if dot > 0.9995:
        q = q0 + a * (q1 - q0)
        return q / max(float(np.linalg.norm(q)), 1e-12)
    th0 = math.acos(min(1.0, dot))
    sin0 = math.sin(th0)
    return (math.sin((1.0 - a) * th0) * q0 + math.sin(a * th0) * q1) / sin0


def load_glb_animation(path: str | Path, n_samples: int = 96, anim_index: int = 0) -> dict[str, Any]:
    """
    Parses a glTF 2.0 GLB skeletal animation (e.g., Mesh2Motion) in pure Python
    and evaluates world joint positions across [0..duration] in Y-up meters.
    """
    raw = Path(path).read_bytes()
    magic, version, total_len = struct.unpack("<III", raw[:12])
    assert magic == 0x46546C67, f"Not a GLB file: {path}"
    pos = 12
    gltf = None
    bin_data = b""
    while pos < len(raw):
        clen, ctype = struct.unpack("<II", raw[pos : pos + 8])
        chunk = raw[pos + 8 : pos + 8 + clen]
        pos += 8 + clen
        if ctype == 0x4E4F534A:
            gltf = json.loads(chunk.decode("utf-8"))
        elif ctype == 0x004E4942:
            bin_data = chunk
    assert gltf is not None

    nodes = gltf["nodes"]
    n_nodes = len(nodes)
    parents = [-1] * n_nodes
    for idx, nd in enumerate(nodes):
        for ch in nd.get("children", []):
            parents[ch] = idx

    # Topological order (parents before children)
    order: list[int] = []
    roots = [i for i, p in enumerate(parents) if p < 0]
    queue = list(roots)
    while queue:
        cur = queue.pop(0)
        order.append(cur)
        for ch in nodes[cur].get("children", []):
            queue.append(ch)

    base_t = [np.array(nd.get("translation", [0.0, 0.0, 0.0]), dtype=np.float64) for nd in nodes]
    base_r = [np.array(nd.get("rotation", [0.0, 0.0, 0.0, 1.0]), dtype=np.float64) for nd in nodes]
    base_s = [np.array(nd.get("scale", [1.0, 1.0, 1.0]), dtype=np.float64) for nd in nodes]

    anim = gltf["animations"][anim_index]
    samplers = anim["samplers"]
    tracks: dict[tuple[int, str], tuple[np.ndarray, np.ndarray]] = {}
    t_max = 0.0
    for ch in anim["channels"]:
        tgt = ch["target"]
        node_idx = tgt.get("node")
        if node_idx is None:
            continue
        smp = samplers[ch["sampler"]]
        ts = _read_accessor(gltf, bin_data, smp["input"])
        vs = _read_accessor(gltf, bin_data, smp["output"])
        t_max = max(t_max, float(ts[-1]))
        tracks[(node_idx, tgt["path"])] = (ts, vs)

    times = np.linspace(0.0, t_max, n_samples, endpoint=False)
    world_pos = np.zeros((n_samples, n_nodes, 3), dtype=np.float64)

    for fi, t in enumerate(times):
        M_world = [np.eye(4, dtype=np.float64) for _ in range(n_nodes)]
        for ni in order:
            tr = base_t[ni].copy()
            ro = base_r[ni].copy()
            sc = base_s[ni].copy()
            if (ni, "translation") in tracks:
                ts, vs = tracks[(ni, "translation")]
                idx = int(np.searchsorted(ts, t, side="right")) - 1
                idx = max(0, min(len(ts) - 2, idx)) if len(ts) > 1 else 0
                if len(ts) > 1 and ts[idx + 1] > ts[idx]:
                    a = float(np.clip((t - ts[idx]) / (ts[idx + 1] - ts[idx]), 0.0, 1.0))
                    tr = (1.0 - a) * vs[idx] + a * vs[idx + 1]
                else:
                    tr = vs[idx]
            if (ni, "rotation") in tracks:
                ts, vs = tracks[(ni, "rotation")]
                idx = int(np.searchsorted(ts, t, side="right")) - 1
                idx = max(0, min(len(ts) - 2, idx)) if len(ts) > 1 else 0
                if len(ts) > 1 and ts[idx + 1] > ts[idx]:
                    a = float(np.clip((t - ts[idx]) / (ts[idx + 1] - ts[idx]), 0.0, 1.0))
                    ro = _slerp(vs[idx], vs[idx + 1], a)
                else:
                    ro = vs[idx]
            if (ni, "scale") in tracks:
                ts, vs = tracks[(ni, "scale")]
                idx = int(np.searchsorted(ts, t, side="right")) - 1
                idx = max(0, min(len(ts) - 2, idx)) if len(ts) > 1 else 0
                if len(ts) > 1 and ts[idx + 1] > ts[idx]:
                    a = float(np.clip((t - ts[idx]) / (ts[idx + 1] - ts[idx]), 0.0, 1.0))
                    sc = (1.0 - a) * vs[idx] + a * vs[idx + 1]
                else:
                    sc = vs[idx]

            R3 = _quat_xyzw_to_mat(ro) * sc[None, :]
            M_loc = np.eye(4, dtype=np.float64)
            M_loc[:3, :3] = R3
            M_loc[:3, 3] = tr
            p = parents[ni]
            M_world[ni] = M_world[p] @ M_loc if p >= 0 else M_loc
            world_pos[fi, ni] = M_world[ni][:3, 3]

    return {
        "duration_s": round(t_max, 4),
        "times": times,
        "joint_names": [nd.get("name", f"node_{i}") for i, nd in enumerate(nodes)],
        "positions": world_pos,  # [F, J, 3] in glTF Y-up meters
    }


if __name__ == "__main__":
    accad_run = r"C:\Users\palac\.gemini\antigravity\brain\7a80fa79-bb7c-435e-8ef9-1344a02a6a26\scratch\assets_eval\accad\Male1\Male1_C03_Run.bvh"
    b = load_bvh(accad_run)
    print("ACCAD Run:", b["positions"].shape, "fps=", b["fps"], "scale=", b["scale_applied"], "joints[:10]=", b["joint_names"][:10])
    m2m_burpee = r"C:\Users\palac\.gemini\antigravity\brain\7a80fa79-bb7c-435e-8ef9-1344a02a6a26\scratch\assets_eval\m2m_burpee.glb"
    g = load_glb_animation(m2m_burpee, n_samples=48)
    print("M2M Burpee:", g["positions"].shape, "dur=", g["duration_s"], "joints[:15]=", g["joint_names"][:15])
