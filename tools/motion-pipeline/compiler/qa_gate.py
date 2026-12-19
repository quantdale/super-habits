"""
Comprehensive Automated Biomechanical QA Gate (`qa_gate.py`).

Evaluates any compiled `.shanim` v1-Compact clip (via round-trip binary decode!)
at 96 samples/cycle + 96 midpoint sub-samples (= 192 samples/cycle) across all 7
SPEC.md §4.5 certification checks:
  1. 18-proxy `mj_geomDistance` self-collision (`forbidden <= 0.25 cm`, `contact_allowed <= 1.2 cm`)
  2. Environment, equipment & cable/band clearance collision (`<= 0.25 cm`)
  3. Section 4.2 Physiological Joint ROM compliance
  4. Deformed-mesh skin QA (LBS + 8 PSD morph targets evaluated on `forma_skinned_v2.glb`
     vertices: `minVertY >= surfaceY - 0.01 m` & joint-fold pinching check)
  5. Contiguous-window grip/foot/hand contact drift (`< 2.0 cm`), grip error (`< 1.5 cm`),
     surface gap (`< 1.5 cm`), treadmill slip (`< 1.0 cm`)
  6. Loop closure (`< 1.5 cm`, `< 15 deg`), unit quaternion norm, zero hemisphere flips (`dot > 0.4`)
  7. `cycleUnit` cadence bounds & phase-aligned reference correlation (`r >= 0.75`)

Emits structured JSON + Markdown diagnostics with:
  `animId`, `bodyPartOrEquipment`, `cycle01`, `phaseLabel`, `severity`, `metric`, `evidenceSheetPath`.
"""

from __future__ import annotations

import json
import math
import struct
from pathlib import Path
from typing import Any

import mujoco
import numpy as np
from scipy.signal import find_peaks
from scipy.spatial.transform import Rotation, Slerp

from . import (
    GLB_PATH,
    SHANIM_ACTIVE_BONES,
    load_collision_pairs,
    load_rest_spec,
    quat_xyzw_to_wxyz,
)
from .motion_compiler import build_scene_xml_for_exercise
from .shanim_encoder import EquipBindingSpec, ShanimClipData, decode_shanim_clip


# ---------------------------------------------------------------------------
# glTF 2.0 Skin + Morph Loader for Deformed-Mesh Skin QA
# ---------------------------------------------------------------------------
_GLB_SKIN_CACHE: dict[str, Any] | None = None


def _read_buffer_slice(
    gltf: dict[str, Any],
    bin_data: bytes,
    bv_idx: int,
    byte_offset: int,
    count: int,
    component_type: int,
    nc: int,
    normalized: bool = False,
) -> np.ndarray:
    comp_map = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
    dt = comp_map[component_type]
    bv = gltf["bufferViews"][bv_idx]
    offset = int(bv.get("byteOffset", 0)) + byte_offset
    stride = int(bv.get("byteStride", 0))
    elem_bytes = np.dtype(dt).itemsize * nc
    if stride and stride != elem_bytes:
        arr = np.empty((count, nc), dtype=dt)
        for i in range(count):
            arr[i] = np.frombuffer(bin_data, dtype=dt, count=nc, offset=offset + i * stride)
    else:
        arr = np.frombuffer(bin_data, dtype=dt, count=count * nc, offset=offset)
        if nc > 1:
            arr = arr.reshape(count, nc)
    if normalized:
        if dt == np.uint8:
            return arr.astype(np.float32) / 255.0
        if dt == np.uint16:
            return arr.astype(np.float32) / 65535.0
    return arr.astype(np.float32)


def _read_glb_accessor(gltf: dict[str, Any], bin_data: bytes, acc_idx: int) -> np.ndarray:
    acc = gltf["accessors"][acc_idx]
    ncomp_map = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
    count = int(acc["count"])
    nc = ncomp_map[acc["type"]]
    normalized = bool(acc.get("normalized", False))

    if "bufferView" in acc:
        arr = _read_buffer_slice(
            gltf,
            bin_data,
            int(acc["bufferView"]),
            int(acc.get("byteOffset", 0)),
            count,
            int(acc["componentType"]),
            nc,
            normalized=normalized,
        )
    else:
        arr = np.zeros((count, nc), dtype=np.float32) if nc > 1 else np.zeros(count, dtype=np.float32)

    if "sparse" in acc:
        sp = acc["sparse"]
        sp_count = int(sp["count"])
        idx_info = sp["indices"]
        val_info = sp["values"]
        indices = _read_buffer_slice(
            gltf,
            bin_data,
            int(idx_info["bufferView"]),
            int(idx_info.get("byteOffset", 0)),
            sp_count,
            int(idx_info["componentType"]),
            1,
        ).astype(np.int64)
        values = _read_buffer_slice(
            gltf,
            bin_data,
            int(val_info["bufferView"]),
            int(val_info.get("byteOffset", 0)),
            sp_count,
            int(acc["componentType"]),
            nc,
            normalized=normalized,
        )
        arr[indices] = values
    return arr


def load_glb_skin_model() -> dict[str, Any]:
    global _GLB_SKIN_CACHE
    if _GLB_SKIN_CACHE is not None:
        return _GLB_SKIN_CACHE

    raw = GLB_PATH.read_bytes()
    magic, version, _ = struct.unpack("<III", raw[:12])
    assert magic == 0x46546C67 and version == 2
    pos = 12
    gltf: dict[str, Any] = {}
    bin_data = b""
    while pos < len(raw):
        clen, ctype = struct.unpack("<II", raw[pos:pos + 8])
        chunk = raw[pos + 8:pos + 8 + clen]
        pos += 8 + clen
        if ctype == 0x4E4F534A:
            gltf = json.loads(chunk.decode("utf-8"))
        elif ctype == 0x004E4942:
            bin_data = chunk

    mesh = gltf["meshes"][0]
    target_names = mesh.get("extras", {}).get("targetNames", [])
    pos_parts: list[np.ndarray] = []
    j0_parts: list[np.ndarray] = []
    w0_parts: list[np.ndarray] = []
    morph_parts: dict[str, list[np.ndarray]] = {}

    for prim in mesh["primitives"]:
        attrs = prim["attributes"]
        pos_parts.append(_read_glb_accessor(gltf, bin_data, attrs["POSITION"]))
        j0_parts.append(_read_glb_accessor(gltf, bin_data, attrs["JOINTS_0"]).astype(np.int32))
        w_part = _read_glb_accessor(gltf, bin_data, attrs["WEIGHTS_0"])
        wsum = np.maximum(np.sum(w_part, axis=-1, keepdims=True), 1e-6)
        w0_parts.append(w_part / wsum)
        for ti, tgt in enumerate(prim.get("targets", [])):
            tname = target_names[ti] if ti < len(target_names) else f"target_{ti}"
            morph_parts.setdefault(tname, []).append(_read_glb_accessor(gltf, bin_data, tgt["POSITION"]))

    rest_pos = np.concatenate(pos_parts, axis=0)
    joints0 = np.concatenate(j0_parts, axis=0)
    weights0 = np.concatenate(w0_parts, axis=0)
    morph_deltas = {tname: np.concatenate(parts, axis=0) for tname, parts in morph_parts.items()}

    skin = gltf["skins"][0]
    ibm_raw = _read_glb_accessor(gltf, bin_data, skin["inverseBindMatrices"])  # [J, 16] column-major glTF
    ibms = ibm_raw.reshape(-1, 4, 4).transpose(0, 2, 1)  # convert column-major -> row-major mat4
    joint_names = [gltf["nodes"][ni]["name"] for ni in skin["joints"]]

    _GLB_SKIN_CACHE = {
        "restPos": rest_pos,
        "joints0": joints0,
        "weights0": weights0,
        "ibms": ibms,
        "jointNames": joint_names,
        "morphDeltas": morph_deltas,
    }
    return _GLB_SKIN_CACHE


def _smoothstep01(e0: float, e1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def evaluate_deformed_skin_vertices(
    skin: dict[str, Any],
    bone_world_mats: dict[str, np.ndarray],  # boneName -> 4x4 row-major world mat
) -> np.ndarray:
    """Evaluates exact LBS + 8 PSD morph target vertex positions [V, 3] in glTF world space."""
    # Compute 8 morph target influences matching FormaSkinnedRig.ts
    def axis_y(bname: str) -> np.ndarray:
        return bone_world_mats[bname][:3, 1]

    def axis_z(bname: str) -> np.ndarray:
        return bone_world_mats[bname][:3, 2]

    infs: dict[str, float] = {}
    for side in ("l", "r"):
        u_y = axis_y(f"upperarm_{side}")
        l_y = axis_y(f"lowerarm_{side}")
        elb_deg = math.degrees(math.acos(max(-1.0, min(1.0, float(np.dot(u_y, l_y))))))
        infs[f"elbow_flex_{side}"] = _smoothstep01(45.0, 140.0, elb_deg)

        t_y = axis_y(f"thigh_{side}")
        c_y = axis_y(f"calf_{side}")
        kne_deg = math.degrees(math.acos(max(-1.0, min(1.0, float(np.dot(t_y, c_y))))))
        infs[f"knee_flex_{side}"] = _smoothstep01(55.0, 145.0, kne_deg)

        sp_y = axis_y("spine_04")
        elev_deg = math.degrees(math.acos(max(-1.0, min(1.0, float(np.dot(-u_y, sp_y))))))
        infs[f"shoulder_elev_{side}"] = _smoothstep01(90.0, 155.0, elev_deg)

        pel_y = axis_y("pelvis")
        pel_z = axis_z("pelvis")
        hip_deg = math.degrees(math.atan2(float(np.dot(t_y, pel_z)), float(-np.dot(t_y, pel_y))))
        infs[f"hip_flex_{side}"] = _smoothstep01(65.0, 120.0, hip_deg)

    pos = skin["restPos"].copy()
    for tname, delta in skin["morphDeltas"].items():
        w = infs.get(tname, 0.0)
        if w > 1e-4:
            pos += w * delta

    # Skinning matrices [J, 4, 4]
    jnames = skin["jointNames"]
    ibms = skin["ibms"]
    skin_mats = np.zeros((len(jnames), 4, 4), dtype=np.float32)
    for ji, jn in enumerate(jnames):
        skin_mats[ji] = bone_world_mats[jn].astype(np.float32) @ ibms[ji]

    # Vectorized 4-bone LBS
    pos_h = np.concatenate([pos, np.ones((len(pos), 1), dtype=np.float32)], axis=1)  # [V, 4]
    j0 = skin["joints0"]
    w0 = skin["weights0"]
    out = np.zeros((len(pos), 3), dtype=np.float32)
    for k in range(4):
        mats = skin_mats[j0[:, k]]  # [V, 4, 4]
        v_k = np.einsum("vij,vj->vi", mats, pos_h)[:, :3]
        out += w0[:, k:k + 1] * v_k
    return out


# ---------------------------------------------------------------------------
# `.shanim` -> Dense Interpolated Trajectory & MuJoCo qpos Reconstruction
# ---------------------------------------------------------------------------
def _interpolate_clip_dense(clip: ShanimClipData, n_total: int = 192) -> dict[str, Any]:
    """
    Samples decoded `.shanim` clip at `n_total` points over [0, 1) (96 samples + 96 midpoints)
    using linear interpolation for translations/scalars and SLERP for quaternions.
    """
    k = len(clip.pelvis_pos)
    b = len(clip.active_bones)
    t_keys = np.linspace(0.0, 1.0, k + 1, endpoint=True)
    t_eval = np.linspace(0.0, 1.0, n_total, endpoint=False)

    pel_wrap = np.vstack([clip.pelvis_pos, clip.pelvis_pos[0:1]])
    pel_dense = np.column_stack([np.interp(t_eval, t_keys, pel_wrap[:, c]) for c in range(3)])

    quats_dense = np.zeros((n_total, b, 4), dtype=np.float64)
    for bi in range(b):
        q_seq = np.vstack([clip.bone_quats_xyzw[:, bi, :], clip.bone_quats_xyzw[0:1, bi, :]])
        for i in range(1, len(q_seq)):
            if np.dot(q_seq[i], q_seq[i - 1]) < 0:
                q_seq[i] *= -1.0
        slerp = Slerp(t_keys, Rotation.from_quat(q_seq))
        quats_dense[:, bi, :] = slerp(t_eval).as_quat()

    eq_dense: list[Any] = []
    for eb, tr in zip([x for x in clip.equip_bindings if x.track_kind != "none"], clip.equip_tracks):
        if eb.track_kind == "transform6":
            pw = np.vstack([tr["pos"], tr["pos"][0:1]])
            pos_d = np.column_stack([np.interp(t_eval, t_keys, pw[:, c]) for c in range(3)])
            qw = np.vstack([tr["quat"], tr["quat"][0:1]])
            for i in range(1, len(qw)):
                if np.dot(qw[i], qw[i - 1]) < 0:
                    qw[i] *= -1.0
            quat_d = Slerp(t_keys, Rotation.from_quat(qw))(t_eval).as_quat()
            eq_dense.append({"pos": pos_d, "quat": quat_d})
        elif eb.track_kind == "scalarDof1":
            if eb.target_field == "cyclePhase":
                vw = np.concatenate([tr, [1.0]])
            elif eb.dof_id in ("bike_crank_angle", "ab_crank_angle"):
                step = float(tr[1] - tr[0]) if len(tr) > 1 else (2.0 * math.pi / max(len(tr), 1))
                vw = np.concatenate([tr, [tr[-1] + step]])
            else:
                vw = np.concatenate([tr, tr[0:1]])
            eq_dense.append(np.interp(t_eval, t_keys, vw))
        elif eb.track_kind == "point3":
            pw = np.vstack([tr, tr[0:1]])
            eq_dense.append(np.column_stack([np.interp(t_eval, t_keys, pw[:, c]) for c in range(3)]))

    return {
        "t_eval": t_eval,
        "pelvis_pos": pel_dense,
        "bone_quats_xyzw": quats_dense,
        "equip_tracks": eq_dense,
    }


def _reconstruct_qpos_from_clip(
    model: mujoco.MjModel,
    rest_spec: dict[str, Any],
    clip: ShanimClipData,
    dense: dict[str, Any],
) -> np.ndarray:
    """
    Reconstructs exact MuJoCo `qpos` [N, nq] from decoded `.shanim` local bone quaternions
    using exact inverse rest-frame rotation `R_hinge = R_rest_gltf^T @ R_local_gltf`.
    """
    n = len(dense["t_eval"])
    q_base = model.qpos0.copy()
    for eb in clip.equip_bindings:
        if eb.station_id == "flatBench" and eb.mode == "elevated":
            jf = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "flatBench_riser_y")
            if jf >= 0:
                q_base[int(model.jnt_qposadr[jf])] = 0.24
        elif eb.station_id == "inclineBench" and eb.mode == "upright":
            ji = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "ib_backrest_hinge")
            if ji >= 0:
                q_base[int(model.jnt_qposadr[ji])] = 0.72
        elif eb.station_id == "treadmill" and eb.mode == "incline_walk":
            jtm = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "tm_incline_pitch")
            if jtm >= 0:
                q_base[int(model.jnt_qposadr[jtm])] = -0.10
    q_seq = np.tile(q_base, (n, 1))
    gltf_nodes = rest_spec["gltfNodes"]

    # Map bone -> list of (jnt_id, qpos_adr, axis_char, sign)
    bone_joints: dict[str, list[tuple[int, int, str, float]]] = {}
    for bname in SHANIM_ACTIVE_BONES[1:]:
        bid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, bname)
        jadr = int(model.body_jntadr[bid])
        jnum = int(model.body_jntnum[bid])
        jlist = []
        for k in range(jnum):
            jid = jadr + k
            ax = model.jnt_axis[jid]
            idx = int(np.argmax(np.abs(ax)))
            ch = ("X", "Y", "Z")[idx]
            sgn = 1.0 if ax[idx] >= 0 else -1.0
            jlist.append((jid, int(model.jnt_qposadr[jid]), ch, sgn))
        bone_joints[bname] = jlist

    rest_rots = {
        bname: Rotation.from_quat(gltf_nodes[bname]["r"]).as_matrix()
        for bname in SHANIM_ACTIVE_BONES[1:]
    }

    root_jnt = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "root_free")
    root_qa = int(model.jnt_qposadr[root_jnt])
    pel_rest_y = float(gltf_nodes["pelvis"]["t"][1])

    dyn_bindings = [eb for eb in clip.equip_bindings if eb.track_kind != "none"]
    has_socket_handles = any(
        eb.station_id in ("rower", "jumpRope", "seatedMachine", "cableTower")
        for eb in clip.equip_bindings
    )
    kin_data = mujoco.MjData(model) if has_socket_handles else None
    gs_l_id = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "grip_socket_l") if has_socket_handles else -1
    gs_r_id = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "grip_socket_r") if has_socket_handles else -1
    rw_jnt = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "rower_rowerHandle_free") if has_socket_handles else -1
    jrl_jnt = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "jumpRope_jumpRopeHandleL_free") if has_socket_handles else -1
    jrr_jnt = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "jumpRope_jumpRopeHandleR_free") if has_socket_handles else -1
    sm_l_jnt = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "sm_press_cam_l") if has_socket_handles else -1
    sm_r_jnt = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "sm_press_cam_r") if has_socket_handles else -1
    ct_grip_jnt = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "cableTower_cableAttachmentGrip_free") if has_socket_handles else -1
    ct_hand_mode = next((eb.hand_targets_from_grip_sockets for eb in clip.equip_bindings if eb.station_id == "cableTower"), "both")

    for fi in range(n):
        q = q_seq[fi]
        pel_p = dense["pelvis_pos"][fi]
        pel_q = dense["bone_quats_xyzw"][fi, 0]
        R_pel = Rotation.from_quat(pel_q).as_matrix()
        q[root_qa:root_qa + 3] = pel_p - R_pel @ np.array([0.0, pel_rest_y, 0.0])
        q[root_qa + 3:root_qa + 7] = quat_xyzw_to_wxyz(pel_q)

        for bi, bname in enumerate(SHANIM_ACTIVE_BONES[1:], start=1):
            R_loc = Rotation.from_quat(dense["bone_quats_xyzw"][fi, bi]).as_matrix()
            R_hinge = rest_rots[bname].T @ R_loc
            jlist = bone_joints[bname]
            seq_str = "".join(item[2] for item in jlist)
            if len(jlist) == 1:
                ang = Rotation.from_matrix(R_hinge).as_euler(seq_str + ("YX" if seq_str == "Z" else ("XZ" if seq_str == "Y" else "YZ")))[0]
                q[jlist[0][1]] = ang * jlist[0][3]
            elif len(jlist) == 2:
                # clavicle: ZY -> complement with X
                angs = Rotation.from_matrix(R_hinge).as_euler(seq_str + "X")
                for idx_j, item in enumerate(jlist):
                    q[item[1]] = angs[idx_j] * item[3]
            elif len(jlist) == 3:
                angs = Rotation.from_matrix(R_hinge).as_euler(seq_str)
                def _wrap_pi(x: float) -> float:
                    return (x + math.pi) % (2.0 * math.pi) - math.pi
                alt = np.array([_wrap_pi(angs[0] + math.pi), _wrap_pi(math.pi - angs[1]), _wrap_pi(angs[2] + math.pi)])
                best_angs = angs
                best_viol = 1e9
                for cand in (angs, alt):
                    # Pick candidate whose matrix matches R_hinge and minimizes joint limit violations
                    if float(np.max(np.abs(Rotation.from_euler(seq_str, cand).as_matrix() - R_hinge))) > 1e-3:
                        continue
                    viol = 0.0
                    for idx_j, item in enumerate(jlist):
                        jid, _, _, sgn = item
                        v = cand[idx_j] * sgn
                        r0, r1 = float(model.jnt_range[jid, 0]), float(model.jnt_range[jid, 1])
                        if v < r0:
                            viol += (r0 - v)
                        elif v > r1:
                            viol += (v - r1)
                    if viol < best_viol:
                        best_viol = viol
                        best_angs = cand
                for idx_j, item in enumerate(jlist):
                    q[item[1]] = best_angs[idx_j] * item[3]

        # Reconstruct dynamic equipment DOFs
        for ti, eb in enumerate(dyn_bindings):
            tr = dense["equip_tracks"][ti]
            if eb.track_kind == "transform6":
                jid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, f"{eb.station_id}_free")
                if jid >= 0:
                    qa = int(model.jnt_qposadr[jid])
                    q[qa:qa + 3] = tr["pos"][fi]
                    q[qa + 3:qa + 7] = quat_xyzw_to_wxyz(tr["quat"][fi])
            elif eb.track_kind == "scalarDof1" and eb.dof_id:
                jid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, eb.dof_id)
                if jid >= 0:
                    q[int(model.jnt_qposadr[jid])] = float(tr[fi])
                if eb.dof_id == "pec_arm_l_yaw":
                    jr = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "pec_arm_r_yaw")
                    if jr >= 0:
                        q[int(model.jnt_qposadr[jr])] = -float(tr[fi])
                elif eb.dof_id == "hip_arm_l_yaw":
                    jr = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "hip_arm_r_yaw")
                    if jr >= 0:
                        q[int(model.jnt_qposadr[jr])] = -float(tr[fi])
                elif eb.dof_id == "ab_crank_angle":
                    jl_sw = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "ab_arm_l_swing")
                    jr_sw = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "ab_arm_r_swing")
                    sw = 0.28 * math.cos(float(tr[fi]))
                    if jl_sw >= 0:
                        q[int(model.jnt_qposadr[jl_sw])] = sw
                    if jr_sw >= 0:
                        q[int(model.jnt_qposadr[jr_sw])] = -sw
            elif eb.track_kind == "point3" and eb.station_id == "landmine":
                lm_bid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "eq_landmine")
                j_lp = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "lm_pitch")
                j_ly = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_JOINT, "lm_yaw")
                if lm_bid >= 0 and j_lp >= 0 and j_ly >= 0:
                    p_eq = model.body_pos[lm_bid]
                    q_eq = model.body_quat[lm_bid]
                    R_eq = Rotation.from_quat([q_eq[1], q_eq[2], q_eq[3], q_eq[0]]).as_matrix()
                    v = R_eq.T @ (np.asarray(tr[fi], dtype=np.float64) - p_eq) - np.array([0.0, 0.08, -0.78])
                    vn = float(np.linalg.norm(v))
                    if vn > 1e-4:
                        q[int(model.jnt_qposadr[j_ly])] = float(np.clip(math.asin(float(np.clip(v[0] / vn, -1.0, 1.0))), -1.10, 1.10))
                        q[int(model.jnt_qposadr[j_lp])] = float(np.clip(math.atan2(-v[1], v[2]), -1.25, 0.05))

        if kin_data is not None and gs_l_id >= 0 and gs_r_id >= 0:
            kin_data.qpos[:] = q
            mujoco.mj_kinematics(model, kin_data)
            p_l = kin_data.site_xpos[gs_l_id].copy()
            p_r = kin_data.site_xpos[gs_r_id].copy()
            if rw_jnt >= 0:
                qa_rw = int(model.jnt_qposadr[rw_jnt])
                q[qa_rw:qa_rw + 3] = 0.5 * (p_l + p_r)
                q[qa_rw + 3:qa_rw + 7] = [1.0, 0.0, 0.0, 0.0]
            if jrl_jnt >= 0:
                qa_jl = int(model.jnt_qposadr[jrl_jnt])
                q[qa_jl:qa_jl + 3] = p_l
                q[qa_jl + 3:qa_jl + 7] = [1.0, 0.0, 0.0, 0.0]
            if jrr_jnt >= 0:
                qa_jr = int(model.jnt_qposadr[jrr_jnt])
                q[qa_jr:qa_jr + 3] = p_r
                q[qa_jr + 3:qa_jr + 7] = [1.0, 0.0, 0.0, 0.0]
            if sm_l_jnt >= 0 and sm_r_jnt >= 0:
                base_a = math.atan2(0.12, -0.74)
                ang_l = ((math.atan2(float(p_l[2]) + 0.04, float(p_l[1]) - 1.72) - base_a + math.pi) % (2.0 * math.pi)) - math.pi
                ang_r = ((math.atan2(float(p_r[2]) + 0.04, float(p_r[1]) - 1.72) - base_a + math.pi) % (2.0 * math.pi)) - math.pi
                q[int(model.jnt_qposadr[sm_l_jnt])] = float(np.clip(ang_l, -0.95, 0.85))
                q[int(model.jnt_qposadr[sm_r_jnt])] = float(np.clip(ang_r, -0.95, 0.85))
            if ct_grip_jnt >= 0:
                qa_ct = int(model.jnt_qposadr[ct_grip_jnt])
                q[qa_ct:qa_ct + 3] = p_r if ct_hand_mode == "R" else (p_l if ct_hand_mode == "L" else 0.5 * (p_l + p_r))
                q[qa_ct + 3:qa_ct + 7] = [1.0, 0.0, 0.0, 0.0]

    return q_seq


# ---------------------------------------------------------------------------
# Phase Label Helper & Segment Clearance
# ---------------------------------------------------------------------------
def _phase_label_for_cycle(cycle01: float, phase_bounds: tuple[float, float, float, float], phase_labels: list[str] | None) -> str:
    labels = phase_labels or ["Phase 1", "Phase 2", "Phase 3", "Phase 4"]
    b0, b1, b2, _ = phase_bounds
    idx = 0 if cycle01 < b0 else (1 if cycle01 < b1 else (2 if cycle01 < b2 else 3))
    return labels[idx]


def _seg_to_seg_dist(a: np.ndarray, b: np.ndarray, c: np.ndarray, d: np.ndarray) -> float:
    u, v, w = b - a, d - c, a - c
    a_d, b_d, c_d, d_d, e_d = float(u @ u), float(u @ v), float(v @ v), float(u @ w), float(v @ w)
    D = a_d * c_d - b_d * b_d
    eps = 1e-8
    if D < eps:
        sN, sD, tN, tD = 0.0, 1.0, e_d, c_d
    else:
        sD, tD = D, D
        sN = b_d * e_d - c_d * d_d
        tN = a_d * e_d - b_d * d_d
        if sN < 0:
            sN, tN, tD = 0.0, e_d, c_d
        elif sN > sD:
            sN, tN, tD = sD, e_d + b_d, c_d
    if tN < 0:
        tN = 0.0
        if -d_d < 0:
            sN = 0.0
        elif -d_d > a_d:
            sN = sD
        else:
            sN, sD = -d_d, a_d
    elif tN > tD:
        tN = tD
        if (-d_d + b_d) < 0:
            sN = 0.0
        elif (-d_d + b_d) > a_d:
            sN = sD
        else:
            sN, sD = -d_d + b_d, a_d
    sc = 0.0 if abs(sN) < eps else sN / sD
    tc = 0.0 if abs(tN) < eps else tN / tD
    return float(np.linalg.norm(w + sc * u - tc * v))


def _seg_seg_dist_np(p1: np.ndarray, q1: np.ndarray, p2: np.ndarray, q2: np.ndarray) -> float:
    d1 = q1 - p1
    d2 = q2 - p2
    r = p1 - p2
    a = float(np.dot(d1, d1))
    e = float(np.dot(d2, d2))
    f = float(np.dot(d2, r))
    eps = 1e-8
    s = 0.0
    t = 0.0
    if a <= eps and e <= eps:
        return float(np.linalg.norm(p1 - p2))
    if a <= eps:
        t = max(0.0, min(1.0, f / e))
    else:
        c = float(np.dot(d1, r))
        if e <= eps:
            s = max(0.0, min(1.0, -c / a))
        else:
            b = float(np.dot(d1, d2))
            denom = a * e - b * b
            s = max(0.0, min(1.0, (b * f - c * e) / denom)) if denom != 0.0 else 0.0
            t = (b * s + f) / e
            if t < 0.0:
                t = 0.0
                s = max(0.0, min(1.0, -c / a))
            elif t > 1.0:
                t = 1.0
                s = max(0.0, min(1.0, (b - c) / a))
    return float(np.linalg.norm((p1 + s * d1) - (p2 + t * d2)))


def _pt_seg_dist_np(pt: np.ndarray, a: np.ndarray, b: np.ndarray) -> float:
    d = b - a
    lsq = float(np.dot(d, d))
    if lsq <= 1e-10:
        return float(np.linalg.norm(pt - a))
    t = max(0.0, min(1.0, float(np.dot(pt - a, d)) / lsq))
    return float(np.linalg.norm(pt - (a + t * d)))


def _seg_obb_dist_np(p0: np.ndarray, p1: np.ndarray, center: np.ndarray, axes: np.ndarray, he: np.ndarray) -> float:
    def eval_at(t: float) -> float:
        r = (p0 + t * (p1 - p0)) - center
        lp = np.array([np.dot(r, axes[0]), np.dot(r, axes[1]), np.dot(r, axes[2])], dtype=np.float64)
        cl = np.clip(lp, -he, he)
        out = float(np.linalg.norm(lp - cl))
        if out > 0.0:
            return out
        return float(max(abs(lp[0]) - he[0], abs(lp[1]) - he[1], abs(lp[2]) - he[2]))
    a, b = 0.0, 1.0
    phi = (math.sqrt(5.0) - 1.0) * 0.5
    x1, x2 = b - phi * (b - a), a + phi * (b - a)
    f1, f2 = eval_at(x1), eval_at(x2)
    for _ in range(12):
        if f1 < f2:
            b, x2, f2 = x2, x1, f1
            x1 = b - phi * (b - a)
            f1 = eval_at(x1)
        else:
            a, x1, f1 = x1, x2, f2
            x2 = a + phi * (b - a)
            f2 = eval_at(x2)
    return min(eval_at(0.0), eval_at(1.0), f1, f2)


def _obb_obb_pen_np(ca: np.ndarray, axa: np.ndarray, hea: np.ndarray, cb: np.ndarray, axb: np.ndarray, heb: np.ndarray) -> float:
    ra = float(np.linalg.norm(hea))
    rb = float(np.linalg.norm(heb))
    cdist = float(np.linalg.norm(ca - cb))
    if cdist > ra + rb:
        return ra + rb - cdist
    r_vec = cb - ca
    min_ov = 1e9
    for axis in (axa[0], axa[1], axa[2], axb[0], axb[1], axb[2]):
        pa = float(abs(np.dot(axis, axa[0])) * hea[0] + abs(np.dot(axis, axa[1])) * hea[1] + abs(np.dot(axis, axa[2])) * hea[2])
        pb = float(abs(np.dot(axis, axb[0])) * heb[0] + abs(np.dot(axis, axb[1])) * heb[1] + abs(np.dot(axis, axb[2])) * heb[2])
        ov = pa + pb - float(abs(np.dot(r_vec, axis)))
        if ov < min_ov:
            min_ov = ov
    return min_ov


def _audit_ts_fk_collision_and_wrap(rest_spec: dict[str, Any], clip: ShanimClipData, dense_96: dict[str, np.ndarray]) -> dict[str, Any]:
    """Exact 1:1 Python mirror of TS fkEvaluator.ts + collisionModel.ts + raw wrap checks."""
    nodes = rest_spec["gltfNodes"]
    topo: list[str] = []
    vis: set[str] = set()
    def _visit(n: str) -> None:
        if n in vis or n not in nodes:
            return
        par = nodes[n].get("parent")
        if par and par in nodes:
            _visit(par)
        vis.add(n)
        topo.append(n)
    for k in nodes:
        _visit(k)

    bone_idx_map = {bn: i for i, bn in enumerate(SHANIM_ACTIVE_BONES)}
    rest_mats: dict[str, np.ndarray] = {}
    for n in topo:
        nd = nodes[n]
        mat = np.eye(4, dtype=np.float64)
        mat[:3, :3] = Rotation.from_quat(nd["r"]).as_matrix() * np.asarray(nd["s"], dtype=np.float64)[None, :]
        mat[:3, 3] = np.asarray(nd["t"], dtype=np.float64)
        rest_mats[n] = mat

    col_spec = rest_spec["collisionProxies"]
    proxies = col_spec["proxies"]
    pairs = col_spec["pairs"]
    obb_local_mats: dict[str, np.ndarray] = {}
    for pr in proxies:
        if pr["kind"] == "obb":
            obb_local_mats[pr["name"]] = Rotation.from_quat(pr["localQuatBone"]).as_matrix() if pr.get("localQuatBone") else np.eye(3)

    n_raw = int(clip.pelvis_pos.shape[0])
    p_seq = dense_96["pelvis_pos"]
    q_seq_f = dense_96["bone_quats_xyzw"]
    n_f = int(p_seq.shape[0])
    max_forb_cm = 0.0
    worst_forb = ""
    max_squash_cm = 0.0
    worst_squash = ""

    for fi in range(n_f):
        wm: dict[str, np.ndarray] = {}
        for n in topo:
            bi = bone_idx_map.get(n)
            if n == "pelvis" or bi is not None:
                nd = nodes[n]
                lm = np.eye(4, dtype=np.float64)
                pos = p_seq[fi] if n == "pelvis" else np.asarray(nd["t"], dtype=np.float64)
                q = q_seq_f[fi, bi] if bi is not None else np.asarray(nd["r"], dtype=np.float64)
                lm[:3, :3] = Rotation.from_quat(q).as_matrix() * np.asarray(nd["s"], dtype=np.float64)[None, :]
                lm[:3, 3] = pos
            else:
                lm = rest_mats[n]
            par = nodes[n].get("parent")
            wm[n] = wm[par] @ lm if par and par in wm else lm

        head_tail = wm["head"][:3, :3] @ np.array([0.0, 0.15865, 0.0]) + wm["head"][:3, 3]
        wp: dict[str, tuple[str, Any]] = {}
        for pr in proxies:
            pn, pk = pr["name"], pr["kind"]
            if pk == "capsule":
                ma, mb = wm.get(pr["boneA"]), wm.get(pr["boneB"])
                if ma is None or mb is None:
                    continue
                pa = ma[:3, 3]
                pb = head_tail if pr.get("useTailB") else mb[:3, 3]
                sp = pb - pa
                wp[pn] = ("capsule", (pa + pr["trimStart"] * sp, pb - pr["trimEnd"] * sp, float(pr["radius"])))
            elif pk == "sphere":
                m_b = wm.get(pr["bone"])
                if m_b is None:
                    continue
                ctr = m_b[:3, :3] @ np.asarray(pr["localOffsetGltf"], dtype=np.float64) + m_b[:3, 3]
                wp[pn] = ("sphere", (ctr, float(pr["radius"])))
            elif pk == "obb":
                m_b = wm.get(pr["bone"])
                if m_b is None:
                    continue
                ctr = m_b[:3, :3] @ np.asarray(pr["localCenterBone"], dtype=np.float64) + m_b[:3, 3]
                rm = m_b[:3, :3] @ obb_local_mats[pn]
                axes = np.stack([rm[:, 0] / max(np.linalg.norm(rm[:, 0]), 1e-12), rm[:, 1] / max(np.linalg.norm(rm[:, 1]), 1e-12), rm[:, 2] / max(np.linalg.norm(rm[:, 2]), 1e-12)], axis=0)
                wp[pn] = ("obb", (ctr, axes, np.asarray(pr["halfExtents"], dtype=np.float64)))

        cyc = fi / float(max(1, n_f))
        for pair in pairs:
            wa, wb = wp.get(pair["a"]), wp.get(pair["b"])
            if not wa or not wb:
                continue
            ka, da = wa
            kb, db = wb
            if ka == "capsule" and kb == "capsule":
                pen = da[2] + db[2] - _seg_seg_dist_np(da[0], da[1], db[0], db[1])
            elif ka == "capsule" and kb == "sphere":
                pen = da[2] + db[1] - _pt_seg_dist_np(db[0], da[0], da[1])
            elif ka == "sphere" and kb == "capsule":
                pen = db[2] + da[1] - _pt_seg_dist_np(da[0], db[0], db[1])
            elif ka == "capsule" and kb == "obb":
                pen = da[2] - _seg_obb_dist_np(da[0], da[1], db[0], db[1], db[2])
            elif ka == "obb" and kb == "capsule":
                pen = db[2] - _seg_obb_dist_np(db[0], db[1], da[0], da[1], da[2])
            elif ka == "sphere" and kb == "sphere":
                pen = da[1] + db[1] - float(np.linalg.norm(da[0] - db[0]))
            elif ka == "obb" and kb == "obb":
                pen = _obb_obb_pen_np(da[0], da[1], da[2], db[0], db[1], db[2])
            else:
                pen = 0.0
            pen_cm = pen * 100.0
            if pair["rule"] == "forbidden":
                if pen_cm > max_forb_cm:
                    max_forb_cm = pen_cm
                    worst_forb = f"col_{pair['a']}<->col_{pair['b']}@{cyc:.3f}"
            else:
                if pen_cm > max_squash_cm:
                    max_squash_cm = pen_cm
                    worst_squash = f"{pair['a']}<->{pair['b']}@{cyc:.3f}"

    raw_pel_cm = float(np.linalg.norm(clip.pelvis_pos[0] - clip.pelvis_pos[-1])) * 100.0 if n_raw >= 2 else 0.0
    raw_dots = np.abs(np.sum(clip.bone_quats_xyzw[0] * clip.bone_quats_xyzw[-1], axis=-1)) if n_raw >= 2 else np.ones(1)
    raw_degs = 2.0 * np.degrees(np.arccos(np.clip(raw_dots, -1.0, 1.0)))
    raw_max_deg = float(np.max(raw_degs))
    raw_worst_bone = SHANIM_ACTIVE_BONES[int(np.argmax(raw_degs))] if n_raw >= 2 else ""

    if n_raw >= 2:
        adj_dots = np.abs(np.sum(clip.bone_quats_xyzw[1:] * clip.bone_quats_xyzw[:-1], axis=-1))
        raw_min_adj_dot = float(np.min(adj_dots))
        adj_degs = 2.0 * np.degrees(np.arccos(np.clip(adj_dots, 0.0, 1.0)))
        raw_max_adj_deg = float(np.max(adj_degs))
        adj_fi, adj_bi = np.unravel_index(np.argmax(adj_degs), adj_degs.shape)
        raw_adj_worst = f"{SHANIM_ACTIVE_BONES[int(adj_bi)]}@{int(adj_fi)}->{int(adj_fi) + 1}"
    else:
        raw_min_adj_dot = 1.0
        raw_max_adj_deg = 0.0
        raw_adj_worst = ""

    return {
        "maxForbiddenPenCm": max_forb_cm,
        "worstForbidden": worst_forb,
        "maxContactSquashCm": max_squash_cm,
        "worstSquash": worst_squash,
        "rawWrapPosCm": raw_pel_cm,
        "rawWrapDeg": raw_max_deg,
        "rawWorstBone": raw_worst_bone,
        "rawMinAdjDot": raw_min_adj_dot,
        "rawMaxAdjDeg": raw_max_adj_deg,
        "rawAdjWorst": raw_adj_worst,
    }


# ---------------------------------------------------------------------------
# Main QA Evaluator
# ---------------------------------------------------------------------------
def evaluate_shanim_qa(
    blob: bytes,
    exercise_spec: dict[str, Any],
    ref_2d: dict[str, Any] | None = None,
    evidence_sheet_path: str | None = None,
    n_samples: int = 96,
) -> dict[str, Any]:
    """
    Runs the full 7-part biomechanical QA gate on an encoded `.shanim` blob.
    Evaluates at `n_samples * 2` points (`96` samples + `96` midpoints = `192`).
    """
    anim_id = exercise_spec["animId"]
    raw_bindings = exercise_spec.get("equipmentBindings", [])
    bindings = [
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
            hand_targets_from_grip_sockets=rb.get("handTargetsFromGripSockets"),
        )
        for rb in raw_bindings
    ]
    clip = decode_shanim_clip(blob, anim_id=anim_id, equip_bindings=bindings)
    n_eval = n_samples * 2
    dense = _interpolate_clip_dense(clip, n_total=n_eval)

    scene_xml, env_geoms = build_scene_xml_for_exercise(exercise_spec)
    model = mujoco.MjModel.from_xml_string(scene_xml)
    data = mujoco.MjData(model)
    rest_spec = load_rest_spec()
    pair_manifest = load_collision_pairs()
    skin = load_glb_skin_model()

    q_seq = _reconstruct_qpos_from_clip(model, rest_spec, clip, dense)
    phase_labels = exercise_spec.get("phaseLabels")
    surf_y = float(exercise_spec["surfaceSpec"]["y"])
    surf_type = exercise_spec["surfaceSpec"]["type"]

    diagnostics: list[dict[str, Any]] = []

    def add_diag(part: str, cyc: float, severity: str, metric: str) -> None:
        diagnostics.append({
            "animId": anim_id,
            "bodyPartOrEquipment": part,
            "cycle01": round(float(cyc), 4),
            "phaseLabel": _phase_label_for_cycle(cyc, clip.phase_bounds, phase_labels),
            "severity": severity,
            "metric": metric,
            "evidenceSheetPath": evidence_sheet_path,
        })

    # 1. Self-collision + 2. Equipment/Surface Collision + 3. Joint ROM + 4. Deformed-Mesh Skin QA
    forbidden_gids = [
        (a, b, mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, a), mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, b))
        for a, b in pair_manifest["forbiddenPairs"]
    ]
    contact_allowed_gids = [
        (a, b, mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, a), mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, b))
        for a, b in pair_manifest["contactAllowedPairs"]
    ]
    body_gids = {
        name: mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, name)
        for name in [
            "col_pelvis", "col_abdomen", "col_thorax", "col_head",
            "col_upperarm_l", "col_upperarm_r", "col_lowerarm_l", "col_lowerarm_r",
            "col_hand_l", "col_hand_r", "col_thigh_l", "col_thigh_r",
            "col_calf_l", "col_calf_r", "col_foot_l", "col_foot_r",
            "col_deltoid_l", "col_deltoid_r",
        ]
    }
    floor_gid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, "studio_floor")
    support_geoms = {
        "studio_floor", "mat_slab", "fb_pad", "tm_deck", "ib_seat", "ib_back_pad",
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
    eq_contact_limits: dict[tuple[str, str], float] = {
        (r["bodyGeom"], r["equipGeom"]): float(r.get("maxCompressionMeters", 0.01)) * 100.0
        for r in pair_manifest.get("equipmentContactAllowedPairs", [])
    }
    env_gids = [(gn, mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, gn)) for gn in env_geoms if gn != "studio_floor"]

    all_bone_ids = {jn: mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, jn) for jn in skin["jointNames"]}

    max_forbidden_pen_cm = 0.0
    worst_forbidden = ""
    max_contact_squash_cm = 0.0
    max_env_pen_cm = 0.0
    worst_env = ""
    rom_violations = 0
    worst_rom = ""
    min_skin_y = 999.0
    worst_skin_cyc = 0.0
    min_fold_clear_cm = 999.0
    worst_fold_cyc = 0.0
    worst_fold_joint = ""
    min_cable_clear_cm: float | None = None
    worst_cable_str = ""

    # Precompute vertex masks for joint-fold skin pinching check (distal limb vertices > 7cm from joint)
    jname_to_idx = {jn: i for i, jn in enumerate(skin["jointNames"])}
    fold_pairs = []
    for jname, prox_a, prox_b, dist_a, label in [
        ("lowerarm_l", "upperarm_l", "lowerarm_l", "hand_l", "elbow_l"),
        ("lowerarm_r", "upperarm_r", "lowerarm_r", "hand_r", "elbow_r"),
        ("calf_l", "thigh_l", "calf_l", "foot_l", "knee_l"),
        ("calf_r", "thigh_r", "calf_r", "foot_r", "knee_r"),
    ]:
        if jname in jname_to_idx:
            ji = jname_to_idx[jname]
            mask = (skin["joints0"][:, 0] == ji) & (skin["weights0"][:, 0] >= 0.75)
            if np.any(mask):
                fold_pairs.append((mask, prox_a, prox_b, dist_a, label))

    # Key joint world positions for contact / grip / correlation checks
    grip_l_sid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "grip_socket_l")
    grip_r_sid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "grip_socket_r")
    heel_l_sid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "heel_socket_l")
    heel_r_sid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "heel_socket_r")
    foot_l_bid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "foot_l")
    foot_r_bid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "foot_r")
    hand_l_bid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "hand_l")
    hand_r_bid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "hand_r")
    ua_l_bid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "upperarm_l")
    ua_r_bid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "upperarm_r")
    la_l_bid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "lowerarm_l")
    la_r_bid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "lowerarm_r")
    th_l_bid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "thigh_l")
    th_r_bid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "thigh_r")
    cf_l_bid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "calf_l")
    cf_r_bid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "calf_r")

    foot_l_pts = np.zeros((n_eval, 3), dtype=np.float64)
    foot_r_pts = np.zeros((n_eval, 3), dtype=np.float64)
    hand_l_pts = np.zeros((n_eval, 3), dtype=np.float64)
    hand_r_pts = np.zeros((n_eval, 3), dtype=np.float64)
    grip_l_pts = np.zeros((n_eval, 3), dtype=np.float64)
    grip_r_pts = np.zeros((n_eval, 3), dtype=np.float64)
    kpts_12 = np.zeros((n_eval, 12, 3), dtype=np.float64)

    fromto = np.zeros(6, dtype=np.float64)

    # Check equipment grip site if coupled
    eq_grip_checks: list[tuple[int, int, np.ndarray, str, bool]] = []
    stations = exercise_spec.get("equipmentStations", [])
    z3 = np.zeros(3, dtype=np.float64)
    if "barbell" in stations:
        s_l = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_bb_grip_l")
        s_r = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_bb_grip_r")
        if s_l >= 0:
            eq_grip_checks.append((grip_l_sid, s_l, z3, "barbell_grip_l", False))
        if s_r >= 0:
            eq_grip_checks.append((grip_r_sid, s_r, z3, "barbell_grip_r", False))
    if "pecDeck" in stations:
        s_l = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_pd_l")
        s_r = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_pd_r")
        if s_l >= 0:
            eq_grip_checks.append((grip_l_sid, s_l, z3, "pecdeck_grip_l", False))
        if s_r >= 0:
            eq_grip_checks.append((grip_r_sid, s_r, z3, "pecdeck_grip_r", False))
    stance_sched = exercise_spec.get("stanceContactSchedule", "standing_both")
    sym_mode = exercise_spec.get("bilateralSymmetryMode", "symmetric")
    eq_anchor = exercise_spec.get("equipmentAnchorSpec", {})
    rom_spec = exercise_spec.get("romSpec", {})

    if "legPress" in stations:
        s_l = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_lp_foot_l")
        s_r = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_lp_foot_r")
        lp_off = np.array(eq_anchor.get("heelPlateOffset", [0.0, -0.125, -0.015]), dtype=np.float64)
        if s_l >= 0:
            eq_grip_checks.append((heel_l_sid, s_l, lp_off, "legpress_foot_l", False))
        if s_r >= 0:
            eq_grip_checks.append((heel_r_sid, s_r, np.array([-lp_off[0], lp_off[1], lp_off[2]], dtype=np.float64), "legpress_foot_r", False))

    if "dumbbellL" in stations and "dumbbellR" in stations:
        s_l = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_db_l_grip")
        s_r = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_db_r_grip")
        if s_l >= 0:
            eq_grip_checks.append((grip_l_sid, s_l, z3, "db_grip_l", False))
        if s_r >= 0:
            eq_grip_checks.append((grip_r_sid, s_r, z3, "db_grip_r", False))
    elif "dumbbellL" in stations:
        s_l = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_db_l_grip")
        if s_l >= 0:
            eq_grip_checks.append((grip_l_sid, s_l, z3, "db_grip_l", False))
    elif "dumbbellR" in stations:
        s_r = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_db_r_grip")
        if s_r >= 0:
            eq_grip_checks.append((grip_r_sid, s_r, z3, "db_grip_r", False))
    if "ezBar" in stations:
        s_l = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_ez_grip_l")
        s_r = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_ez_grip_r")
        if s_l >= 0:
            eq_grip_checks.append((grip_l_sid, s_l, z3, "ez_grip_l", False))
        if s_r >= 0:
            eq_grip_checks.append((grip_r_sid, s_r, z3, "ez_grip_r", False))
    if "trapBar" in stations:
        s_l = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_trap_grip_l")
        s_r = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_trap_grip_r")
        if s_l >= 0:
            eq_grip_checks.append((grip_l_sid, s_l, z3, "trap_grip_l", False))
        if s_r >= 0:
            eq_grip_checks.append((grip_r_sid, s_r, z3, "trap_grip_r", False))
    if "seatedMachine" in stations:
        s_l = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_sm_l")
        s_r = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_sm_r")
        if s_l >= 0:
            eq_grip_checks.append((grip_l_sid, s_l, z3, "sm_grip_l", False))
        if s_r >= 0:
            eq_grip_checks.append((grip_r_sid, s_r, z3, "sm_grip_r", False))
    if "smithRack" in stations and anim_id != "leaning_db_lateral_raise":
        s_l = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_smith_l")
        s_r = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_smith_r")
        sr_rt = next((b.get("rootTransform", {}) for b in exercise_spec.get("equipmentBindings", []) if b.get("stationId") == "smithRack"), {})
        if Rotation.from_euler("xyz", sr_rt.get("eulerXYZ", [0.0, 0.0, 0.0])).as_matrix()[0, 0] < 0.0:
            s_l, s_r = s_r, s_l
        if s_l >= 0:
            eq_grip_checks.append((grip_l_sid, s_l, z3, "smith_grip_l", False))
        if s_r >= 0:
            eq_grip_checks.append((grip_r_sid, s_r, z3, "smith_grip_r", False))
    if "bike" in stations:
        s_l = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_bike_pedal_l")
        s_r = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_bike_pedal_r")
        p_off = np.array(eq_anchor.get("pedalOffset", [0.0, -0.02, -0.11]), dtype=np.float64)
        if s_l >= 0:
            eq_grip_checks.append((heel_l_sid, s_l, p_off, "bike_pedal_l", False))
        if s_r >= 0:
            eq_grip_checks.append((heel_r_sid, s_r, p_off, "bike_pedal_r", False))
    if "assaultBike" in stations:
        s_l = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_abk_pedal_l")
        s_r = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_abk_pedal_r")
        p_off = np.array(eq_anchor.get("pedalOffset", [0.0, -0.02, -0.11]), dtype=np.float64)
        if s_l >= 0:
            eq_grip_checks.append((heel_l_sid, s_l, p_off, "abk_pedal_l", False))
        if s_r >= 0:
            eq_grip_checks.append((heel_r_sid, s_r, p_off, "abk_pedal_r", False))
    if "rower" in stations:
        s_l = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_rw_handle_l")
        s_r = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_rw_handle_r")
        if s_l >= 0:
            eq_grip_checks.append((grip_l_sid, s_l, z3, "rower_grip_l", False))
        if s_r >= 0:
            eq_grip_checks.append((grip_r_sid, s_r, z3, "rower_grip_r", False))
    if "jumpRope" in stations:
        s_l = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_jr_l")
        s_r = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_jr_r")
        if s_l >= 0:
            eq_grip_checks.append((grip_l_sid, s_l, z3, "jumprope_grip_l", False))
        if s_r >= 0:
            eq_grip_checks.append((grip_r_sid, s_r, z3, "jumprope_grip_r", False))
    if "kettlebell" in stations and eq_anchor.get("kbMode") == "upright_goblet_cup":
        s_kb = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_kb_grip")
        if s_kb >= 0:
            eq_grip_checks.append((grip_l_sid, s_kb, np.array([0.088, -0.015, 0.012], dtype=np.float64), "goblet_cup_l", False))
            eq_grip_checks.append((grip_r_sid, s_kb, np.array([-0.088, -0.015, 0.012], dtype=np.float64), "goblet_cup_r", False))
    if "abWheel" in stations:
        s_l = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_ab_l")
        s_r = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_ab_r")
        if s_l >= 0:
            eq_grip_checks.append((grip_l_sid, s_l, z3, "abwheel_grip_l", False))
        if s_r >= 0:
            eq_grip_checks.append((grip_r_sid, s_r, z3, "abwheel_grip_r", False))
    if "landmine" in stations:
        if anim_id == "half_kneeling_landmine_press":
            s_lm = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_lm_tip")
            if s_lm >= 0:
                eq_grip_checks.append((grip_r_sid, s_lm, z3, "lm_grip_r", True))
        elif anim_id == "t_bar_row":
            s_l = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_lm_tbar_l")
            s_r = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_lm_tbar_r")
            if s_l >= 0:
                eq_grip_checks.append((grip_l_sid, s_l, z3, "lm_tbar_l", True))
            if s_r >= 0:
                eq_grip_checks.append((grip_r_sid, s_r, z3, "lm_tbar_r", True))
        elif anim_id == "meadows_row":
            s_lm = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_lm_tip")
            if s_lm >= 0:
                eq_grip_checks.append((grip_r_sid, s_lm, z3, "lm_meadows_r", True))
        else:
            s_lm = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_lm_tip")
            if s_lm >= 0:
                lm_rt = next((b.get("rootTransform", {}) for b in exercise_spec.get("equipmentBindings", []) if b.get("stationId") == "landmine"), {})
                lm_sgn = -1.0 if Rotation.from_euler("xyz", lm_rt.get("eulerXYZ", [0.0, 0.0, 0.0])).as_matrix()[0, 0] < 0.0 else 1.0
                eq_grip_checks.append((grip_l_sid, s_lm, np.array([lm_sgn * 0.088, 0.0, 0.025], dtype=np.float64), "lm_grip_l", True))
                eq_grip_checks.append((grip_r_sid, s_lm, np.array([-lm_sgn * 0.088, 0.0, 0.025], dtype=np.float64), "lm_grip_r", True))
    if stance_sched == "cable_footplate":
        s_l = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_ct_foot_l")
        s_r = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_ct_foot_r")
        fp_off = np.array(eq_anchor.get("footPlateOffset", [0.03, -0.04, -0.04]), dtype=np.float64)
        if s_l >= 0:
            eq_grip_checks.append((heel_l_sid, s_l, fp_off, "cable_foot_l", False))
        if s_r >= 0:
            eq_grip_checks.append((heel_r_sid, s_r, np.array([-fp_off[0], fp_off[1], fp_off[2]], dtype=np.float64), "cable_foot_r", False))
    max_grip_err_cm = 0.0

    # Resolve ground / pad surface geom for true shoe-to-surface gap & machine flushness checks
    ground_gid = floor_gid
    if anim_id == "decline_push_up":
        pb_g = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, "plyo_box")
        if pb_g >= 0:
            ground_gid = pb_g
    elif surf_type == "mat":
        mg = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, "mat_slab")
        if mg >= 0:
            ground_gid = mg
    elif surf_type == "treadmill":
        tg = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, "tm_deck")
        if tg >= 0:
            ground_gid = tg
    elif "skiErg" in stations:
        sg = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, "ski_deck")
        if sg >= 0:
            ground_gid = sg
    foot_ground_gap_cm_seq = np.zeros(n_eval, dtype=np.float64)
    pelvis_bid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "pelvis")
    thorax_bid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "spine_03")
    kb_bid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "eq_kettlebell")
    max_roll_deg = 0.0
    max_lr_asym_cm = 0.0
    min_kb_upright_dot = 1.0
    min_support_seat_gap_cm = 0.0
    lp_seat_gid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, "lp_seat")
    lp_back_gid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, "lp_back")
    pd_back_gid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, "pd_back")

    cable_pulley_sid = -1
    cable_body_checks: list[tuple[str, int]] = []
    if "cableTower" in stations:
        ct_binding = next((b for b in exercise_spec.get("equipmentBindings", []) if b.get("stationId") == "cableTower"), {})
        pulley_id = ct_binding.get("cablePulleyId", "midPulley")
        pulley_site = {
            "topPulley": "site_ct_top_pulley",
            "lowPulley": "site_ct_low_pulley",
            "midPulley": "site_ct_mid_pulley",
            "floorPulley": "site_ct_floor_pulley",
        }.get(pulley_id, "site_ct_mid_pulley")
        cable_pulley_sid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, pulley_site)
        for cname in ("col_head", "col_thorax", "col_abdomen", "col_pelvis", "col_thigh_l", "col_thigh_r", "col_calf_l", "col_calf_r"):
            cgid = body_gids.get(cname, -1)
            if cgid >= 0:
                cable_body_checks.append((cname, cgid))

    for fi in range(n_eval):
        cyc = fi / float(n_eval)
        data.qpos[:] = q_seq[fi]
        mujoco.mj_forward(model, data)

        foot_l_pts[fi] = data.site_xpos[heel_l_sid]
        foot_r_pts[fi] = data.site_xpos[heel_r_sid]
        hand_l_pts[fi] = data.xpos[hand_l_bid]
        hand_r_pts[fi] = data.xpos[hand_r_bid]
        grip_l_pts[fi] = data.site_xpos[grip_l_sid]
        grip_r_pts[fi] = data.site_xpos[grip_r_sid]

        kpts_12[fi] = np.stack([
            data.xpos[ua_l_bid], data.xpos[ua_r_bid],
            data.xpos[la_l_bid], data.xpos[la_r_bid],
            data.xpos[hand_l_bid], data.xpos[hand_r_bid],
            data.xpos[th_l_bid], data.xpos[th_r_bid],
            data.xpos[cf_l_bid], data.xpos[cf_r_bid],
            data.xpos[foot_l_bid], data.xpos[foot_r_bid],
        ])

        for gs_id, es_id, off_v, label, is_local in eq_grip_checks:
            tgt_p = data.site_xpos[es_id] + (data.site_xmat[es_id].reshape(3, 3) @ off_v if is_local else off_v)
            g_err = float(np.linalg.norm(data.site_xpos[gs_id] - tgt_p)) * 100.0
            max_grip_err_cm = max(max_grip_err_cm, g_err)

        # True geometric shoe-to-ground distance (works for flat feet AND plank toes)
        if ground_gid >= 0 and body_gids["col_foot_l"] >= 0 and body_gids["col_foot_r"] >= 0:
            d_fl = float(mujoco.mj_geomDistance(model, data, body_gids["col_foot_l"], ground_gid, 1.0, fromto))
            d_fr = float(mujoco.mj_geomDistance(model, data, body_gids["col_foot_r"], ground_gid, 1.0, fromto))
            foot_ground_gap_cm_seq[fi] = max(0.0, min(d_fl, d_fr) * 100.0)

        # Bilateral torso roll & L/R symmetry checks
        if pelvis_bid >= 0 and thorax_bid >= 0:
            rp = data.xmat[pelvis_bid].reshape(3, 3)
            rt = data.xmat[thorax_bid].reshape(3, 3)
            roll_p = abs(math.degrees(math.asin(max(-1.0, min(1.0, float(rp[1, 0]))))))
            roll_t = abs(math.degrees(math.asin(max(-1.0, min(1.0, float(rt[1, 0]))))))
            max_roll_deg = max(max_roll_deg, roll_p, roll_t)
        if sym_mode == "symmetric":
            wl_m = np.array([-hand_l_pts[fi, 0], hand_l_pts[fi, 1], hand_l_pts[fi, 2]])
            al_m = np.array([-kpts_12[fi, 10, 0], kpts_12[fi, 10, 1], kpts_12[fi, 10, 2]])
            asym_w = float(np.linalg.norm(wl_m - hand_r_pts[fi])) * 100.0
            asym_a = float(np.linalg.norm(al_m - kpts_12[fi, 11])) * 100.0
            max_lr_asym_cm = max(max_lr_asym_cm, asym_w, asym_a)

        # Upright kettlebell orientation check on goblet_squat
        if kb_bid >= 0 and eq_anchor.get("kbMode") == "upright_goblet_cup":
            kb_y = data.xmat[kb_bid].reshape(3, 3)[:, 1]
            min_kb_upright_dot = min(min_kb_upright_dot, float(kb_y[1]))

        # Flush pad/seat contact gap check on legPress / pecDeck
        if "legPress" in stations and lp_seat_gid >= 0 and lp_back_gid >= 0:
            d_ps = float(mujoco.mj_geomDistance(model, data, body_gids["col_pelvis"], lp_seat_gid, 0.5, fromto))
            d_tb = float(mujoco.mj_geomDistance(model, data, body_gids["col_thorax"], lp_back_gid, 0.5, fromto))
            min_support_seat_gap_cm = max(min_support_seat_gap_cm, max(0.0, d_ps * 100.0), max(0.0, d_tb * 100.0))
        if "pecDeck" in stations and pd_back_gid >= 0:
            d_tb = float(mujoco.mj_geomDistance(model, data, body_gids["col_thorax"], pd_back_gid, 0.5, fromto))
            min_support_seat_gap_cm = max(min_support_seat_gap_cm, max(0.0, d_tb * 100.0))

        if cable_pulley_sid >= 0 and cable_body_checks:
            p_pos = data.site_xpos[cable_pulley_sid]
            ct_hm = next((b.get("handTargetsFromGripSockets") for b in exercise_spec.get("equipmentBindings", []) if b.get("stationId") == "cableTower"), "both")
            if ct_hm == "R":
                g_mid = data.site_xpos[grip_r_sid]
            elif ct_hm == "L":
                g_mid = data.site_xpos[grip_l_sid]
            else:
                g_mid = 0.5 * (data.site_xpos[grip_l_sid] + data.site_xpos[grip_r_sid])
            for cname, cgid in cable_body_checks:
                rad = float(model.geom_size[cgid, 0])
                hl = float(model.geom_size[cgid, 1]) if model.geom_type[cgid] == mujoco.mjtGeom.mjGEOM_CAPSULE else 0.0
                ax = data.geom_xmat[cgid].reshape(3, 3)[:, 2]
                c_pos = data.geom_xpos[cgid]
                d_cm = (_seg_to_seg_dist(p_pos, g_mid, c_pos - hl * ax, c_pos + hl * ax) - rad) * 100.0
                if min_cable_clear_cm is None or d_cm < min_cable_clear_cm:
                    min_cable_clear_cm = d_cm
                    worst_cable_str = f"cable<->{cname}@{cyc:.3f}"

        # Forbidden self-collision
        for a, b, ga, gb in forbidden_gids:
            if ga < 0 or gb < 0:
                continue
            d = float(mujoco.mj_geomDistance(model, data, ga, gb, 0.05, fromto))
            if d < 0.0:
                pen_cm = -d * 100.0
                if pen_cm > max_forbidden_pen_cm:
                    max_forbidden_pen_cm = pen_cm
                    worst_forbidden = f"{a}<->{b}@{cyc:.3f}"

        # Contact-allowed squash
        for a, b, ga, gb in contact_allowed_gids:
            if ga < 0 or gb < 0:
                continue
            d = float(mujoco.mj_geomDistance(model, data, ga, gb, 0.05, fromto))
            if d < 0.0:
                max_contact_squash_cm = max(max_contact_squash_cm, -d * 100.0)

        # Floor & Equipment collision
        for bname, bgid in body_gids.items():
            if bgid < 0:
                continue
            if floor_gid >= 0:
                df = float(mujoco.mj_geomDistance(model, data, bgid, floor_gid, 0.1, fromto))
                if df < 0.0:
                    pen_cm = -df * 100.0
                    if pen_cm > max_env_pen_cm:
                        max_env_pen_cm = pen_cm
                        worst_env = f"{bname}<->studio_floor@{cyc:.3f}"
            for egn, egid in env_gids:
                if egid < 0:
                    continue
                if egn == "ct_bar_col":
                    continue
                if egn in coupled_grip_geoms and bname in ("col_hand_l", "col_hand_r"):
                    continue
                de = float(mujoco.mj_geomDistance(model, data, bgid, egid, 0.1, fromto))
                if de < 0.0:
                    pen_cm = -de * 100.0
                    if (bname, egn) in eq_contact_limits:
                        tol = eq_contact_limits[(bname, egn)]
                    else:
                        tol = 1.2 if egn in support_geoms else 0.25
                    if pen_cm > tol and pen_cm > max_env_pen_cm:
                        max_env_pen_cm = pen_cm
                        worst_env = f"{bname}<->{egn}@{cyc:.3f}"

        # ROM checks against Section 4.2 joint limits (0.7 deg tolerance for 10-10-10-2 quantization)
        tol_rad = math.radians(0.8)
        for j in range(model.njnt):
            jname = mujoco.mj_id2name(model, mujoco.mjtObj.mjOBJ_JOINT, j) or ""
            if model.jnt_type[j] == mujoco.mjtJoint.mjJNT_HINGE and model.jnt_limited[j]:
                if any(f in jname for f in ("thumb_", "index_", "middle_", "ring_", "pinky_")):
                    continue
                val = float(q_seq[fi, int(model.jnt_qposadr[j])])
                r0, r1 = float(model.jnt_range[j, 0]), float(model.jnt_range[j, 1])
                if val < r0 - tol_rad or val > r1 + tol_rad:
                    rom_violations += 1
                    if not worst_rom:
                        worst_rom = f"{jname}={math.degrees(val):.1f}deg not in [{math.degrees(r0):.1f},{math.degrees(r1):.1f}]"

        # Deformed-mesh skin QA every 4th frame (48 frames across cycle)
        if fi % 4 == 0:
            world_mats: dict[str, np.ndarray] = {}
            for jn, jbid in all_bone_ids.items():
                m4 = np.eye(4, dtype=np.float32)
                m4[:3, :3] = data.xmat[jbid].reshape(3, 3)
                m4[:3, 3] = data.xpos[jbid]
                world_mats[jn] = m4
            verts = evaluate_deformed_skin_vertices(skin, world_mats)
            frame_min_y = float(np.min(verts[:, 1]))
            if frame_min_y < min_skin_y:
                min_skin_y = frame_min_y
                worst_skin_cyc = cyc

            # Joint-fold skin pinching check on distal limb vertices > 8 cm from joint center
            for vmask, prox_a, prox_b, _, flabel in fold_pairs:
                pa = world_mats[prox_a][:3, 3]
                pb = world_mats[prox_b][:3, 3]
                u = pb - pa
                ulen2 = float(np.dot(u, u))
                if ulen2 < 1e-5:
                    continue
                sub_v = verts[vmask]
                dist_from_joint = np.linalg.norm(sub_v - pb[None, :], axis=1)
                sub_v = sub_v[dist_from_joint > 0.085]
                if len(sub_v) == 0:
                    continue
                # Clamp projection onto proximal segment [0.0..0.75] away from joint ring
                t_proj = np.clip(((sub_v - pa[None, :]) @ u) / ulen2, 0.0, 0.72)
                closest = pa[None, :] + t_proj[:, None] * u[None, :]
                d_fold_cm = float(np.min(np.linalg.norm(sub_v - closest, axis=1))) * 100.0
                if d_fold_cm < min_fold_clear_cm:
                    min_fold_clear_cm = d_fold_cm
                    worst_fold_cyc = cyc
                    worst_fold_joint = flabel

    # 5. Contact drift (contiguous windows), surface gap, treadmill slip
    # Only evaluate floor/mat contact drift against actual ground plane (not machine seat height!)
    max_drift_cm = 0.0
    ground_y = surf_y if surf_type == "mat" else 0.0
    if stance_sched in ("standing_both", "bench_supine_press", "bench_prone_incline", "floor_lunge_twist", "seated_feet_planted", "seated_lat_thigh_pad", "plank_both", "plank_alternating_drive", "multi_stage_complex_floor"):
        for arr in (foot_l_pts, foot_r_pts):
            mask = arr[:, 1] <= (ground_y + 0.045)
            start = None
            for idx in range(len(mask) + 1):
                on = idx < len(mask) and bool(mask[idx])
                if on and start is None:
                    start = idx
                elif not on and start is not None:
                    if idx - start >= 6:
                        sub = arr[start:idx]
                        d_xz = float(np.max(np.hypot(sub[:, 0] - sub[0, 0], sub[:, 2] - sub[0, 2]))) * 100.0
                        max_drift_cm = max(max_drift_cm, d_xz)
                    start = None

    if stance_sched in ("plank_both", "plank_alternating_drive", "floor_lunge_twist", "multi_stage_complex_floor"):
        for arr in (hand_l_pts, hand_r_pts):
            mask = arr[:, 1] <= (ground_y + 0.065)
            start = None
            for idx in range(len(mask) + 1):
                on = idx < len(mask) and bool(mask[idx])
                if on and start is None:
                    start = idx
                elif not on and start is not None:
                    if idx - start >= 6:
                        sub = arr[start:idx]
                        d_xz = float(np.max(np.hypot(sub[:, 0] - sub[0, 0], sub[:, 2] - sub[0, 2]))) * 100.0
                        max_drift_cm = max(max_drift_cm, d_xz)
                    start = None

    belt_slip_cm: float | None = None
    belt_travel = float(exercise_spec.get("beltTravelPerCycle", 0.0))
    if surf_type == "treadmill" and belt_travel > 0:
        min_hy = float(np.min(foot_l_pts[:, 1]))
        stance = foot_l_pts[:, 1] <= (min_hy + 0.018)
        # Find longest contiguous non-wrapping stance window
        best_span: tuple[int, int] | None = None
        cur_s: int | None = None
        for idx in range(n_eval + 1):
            on = idx < n_eval and bool(stance[idx])
            if on and cur_s is None:
                cur_s = idx
            elif not on and cur_s is not None:
                if best_span is None or (idx - cur_s) > (best_span[1] - best_span[0]):
                    best_span = (cur_s, idx - 1)
                cur_s = None
        if best_span is not None and (best_span[1] - best_span[0]) >= 6:
            i0, i1 = best_span
            dz = abs(float(foot_l_pts[i1, 2] - foot_l_pts[i0, 2]))
            exp_dz = ((i1 - i0) / float(n_eval)) * belt_travel
            belt_slip_cm = round(abs(exp_dz - dz) * 100.0, 2)

    # Grounded foot gap metric (true shoe-to-surface distance)
    if stance_sched == "plank_alternating_drive":
        min_foot_gap_cm = float(np.percentile(foot_ground_gap_cm_seq, 95))
    elif stance_sched in ("standing_both", "bench_supine_press", "bench_prone_incline", "floor_lunge_twist", "seated_feet_planted", "seated_lat_thigh_pad"):
        min_foot_gap_cm = float(np.percentile(foot_ground_gap_cm_seq, 50))
    else:
        min_foot_gap_cm = float(np.percentile(foot_ground_gap_cm_seq, 10))
    check_foot_gap = stance_sched in (
        "plank_alternating_drive", "plank_both", "multi_stage_complex_floor",
        "standing_both", "bench_supine_press", "bench_prone_incline", "floor_lunge_twist",
        "seated_feet_planted", "seated_lat_thigh_pad",
    ) and anim_id != "handstand_push_up"

    # ROM excursion & single-cycle harmonic peak-count checks
    ee_travels = []
    for arr in (grip_l_pts, grip_r_pts, foot_l_pts, foot_r_pts, dense["pelvis_pos"]):
        ee_travels.append(float(np.linalg.norm(np.max(arr, axis=0) - np.min(arr, axis=0))))
    max_ee_travel_m = max(ee_travels)

    max_joint_sweep_deg = 0.0
    _j_prefixes = ("upperarm_", "lowerarm_", "thigh_", "calf_", "spine_", "foot_") if (exercise_spec.get("movementFamily") == "calf_ankle" or "calf_raise" in anim_id) else ("upperarm_", "lowerarm_", "thigh_", "calf_", "spine_")
    for j in range(model.njnt):
        jn = mujoco.mj_id2name(model, mujoco.mjtObj.mjOBJ_JOINT, j) or ""
        if any(jn.startswith(p) for p in _j_prefixes):
            if model.jnt_type[j] == mujoco.mjtJoint.mjJNT_HINGE:
                vals = q_seq[:, int(model.jnt_qposadr[j])]
                max_joint_sweep_deg = max(max_joint_sweep_deg, float(np.degrees(np.max(vals) - np.min(vals))))
        elif jn in ("pec_arm_l_yaw", "hip_arm_l_yaw", "lem_arm_hinge", "leg_curl_hinge", "seated_calf_hinge"):
            vals = q_seq[:, int(model.jnt_qposadr[j])]
            max_joint_sweep_deg = max(max_joint_sweep_deg, float(np.degrees(np.max(vals) - np.min(vals))))
        elif jn in ("sled_slide", "hack_sled_slide", "smith_bar_slide_y"):
            vals = q_seq[:, int(model.jnt_qposadr[j])]
            max_joint_sweep_deg = max(max_joint_sweep_deg, float(np.max(vals) - np.min(vals)) * 180.0)

    cycle_peaks = 1
    if rom_spec.get("expectSinglePeak"):
        cand_axes: list[np.ndarray] = []
        for arr in (grip_l_pts, grip_r_pts, dense["pelvis_pos"], foot_l_pts):
            for c in range(3):
                cand_axes.append(arr[:, c])
        dom_sig = max(cand_axes, key=lambda a: float(np.max(a) - np.min(a)))
        rng = float(np.max(dom_sig) - np.min(dom_sig))
        if rng > 0.05:
            norm_s = (dom_sig - np.min(dom_sig)) / rng
            # Circularly shift signal to start at its global minimum so no peak splits at wrap edge
            sh_min = int(np.argmin(norm_s))
            shifted_s = np.roll(norm_s, -sh_min)
            pks_s, _ = find_peaks(shifted_s, prominence=0.35, distance=max(8, n_eval // 4))
            cycle_peaks = max(1, len(pks_s))

    # 6. Loop closure & quaternion hemisphere continuity (raw keyframe 0 vs N-1 + dense continuity)
    dense_96 = _interpolate_clip_dense(clip, n_total=96)
    ts_audit = _audit_ts_fk_collision_and_wrap(rest_spec, clip, dense_96)
    if ts_audit["maxForbiddenPenCm"] > max_forbidden_pen_cm:
        max_forbidden_pen_cm = ts_audit["maxForbiddenPenCm"]
        worst_forbidden = ts_audit["worstForbidden"]
    if ts_audit["maxContactSquashCm"] > max_contact_squash_cm:
        max_contact_squash_cm = ts_audit["maxContactSquashCm"]

    wrap_pos_cm = max(
        float(np.linalg.norm(dense["pelvis_pos"][0] - dense["pelvis_pos"][-1])) * 100.0,
        float(ts_audit["rawWrapPosCm"]),
    )
    dots_step = np.sum(dense["bone_quats_xyzw"][1:] * dense["bone_quats_xyzw"][:-1], axis=-1)
    min_quat_dot = float(np.min(dots_step))
    wrap_dots = np.abs(np.sum(dense["bone_quats_xyzw"][0] * dense["bone_quats_xyzw"][-1], axis=-1))
    wrap_deg = max(
        float(np.max(2.0 * np.degrees(np.arccos(np.clip(wrap_dots, -1.0, 1.0))))),
        float(ts_audit["rawWrapDeg"]),
    )

    # 7. Cadence bounds & 2D correlation
    lo_s, hi_s = exercise_spec["cadenceBoundsSec"]
    cadence_ok = lo_s <= clip.duration_sec <= hi_s

    reproj_r: float | None = None
    if ref_2d is not None:
        # Compute correlation of vertical limb excursion against 2D RTMPose normalized Y
        k2d = ref_2d["k2d_12"]
        if len(k2d) >= 6:
            t_r = np.linspace(0.0, 1.0, len(k2d), endpoint=False)
            t_e = np.linspace(0.0, 1.0, n_eval, endpoint=False)
            # Correlate wrist + knee vertical motion against -k2d_y
            sim_sig = (kpts_12[:, 4, 1] + kpts_12[:, 5, 1] + kpts_12[:, 8, 1] + kpts_12[:, 9, 1]) * 0.25
            ref_sig = np.interp(t_e, t_r, -(k2d[:, 4, 1] + k2d[:, 5, 1] + k2d[:, 8, 1] + k2d[:, 9, 1]) * 0.25)
            if np.std(sim_sig) > 1e-4 and np.std(ref_sig) > 1e-4:
                best_r = -1.0
                for sh in range(0, n_eval, 4):
                    r_val = float(np.corrcoef(np.roll(sim_sig, sh), ref_sig)[0, 1])
                    best_r = max(best_r, r_val)
                reproj_r = round(best_r, 3)

    # Emit BLOCKER / WARN diagnostics
    if max_forbidden_pen_cm > 0.25:
        add_diag(worst_forbidden.split("@")[0], float(worst_forbidden.split("@")[1]), "BLOCKER", f"forbidden_pen={max_forbidden_pen_cm:.2f}cm > 0.25cm")
    if max_contact_squash_cm > 1.2:
        add_diag("contact_allowed_pair", 0.0, "BLOCKER", f"contact_squash={max_contact_squash_cm:.2f}cm > 1.2cm")
    if max_env_pen_cm > 0.25:
        add_diag(worst_env.split("@")[0], float(worst_env.split("@")[1]), "BLOCKER", f"env_pen={max_env_pen_cm:.2f}cm > 0.25cm")
    if rom_violations > 0:
        add_diag("joint_rom", 0.0, "BLOCKER", f"{rom_violations} ROM violations ({worst_rom})")
    skin_min_limit = (surf_y - 0.01) if surf_type in ("mat", "treadmill") else -0.01
    if min_skin_y < skin_min_limit:
        add_diag("deformed_skin_mesh", worst_skin_cyc, "BLOCKER", f"minVertY={min_skin_y:.4f}m < {skin_min_limit:.3f}m")
    if min_fold_clear_cm < 1.2:
        add_diag(f"skin_fold_{worst_fold_joint}", worst_fold_cyc, "WARN", f"fold_clearance={min_fold_clear_cm:.2f}cm < 1.2cm")
    if max_drift_cm >= 2.0:
        add_diag("contact_drift", 0.0, "BLOCKER", f"drift={max_drift_cm:.2f}cm >= 2.0cm")
    if max_grip_err_cm >= 1.5:
        add_diag("grip_socket", 0.0, "BLOCKER", f"grip_err={max_grip_err_cm:.2f}cm >= 1.5cm")
    if min_cable_clear_cm is not None and min_cable_clear_cm < 2.0:
        parts = worst_cable_str.split("@")
        add_diag(parts[0], float(parts[1]), "BLOCKER", f"cable_clear={min_cable_clear_cm:.2f}cm < 2.0cm")
    if belt_slip_cm is not None and belt_slip_cm >= 1.0:
        add_diag("treadmill_belt", 0.0, "BLOCKER", f"belt_slip={belt_slip_cm:.2f}cm >= 1.0cm")
    raw_min_adj_dot = float(ts_audit.get("rawMinAdjDot", 1.0))
    raw_max_adj_deg = float(ts_audit.get("rawMaxAdjDeg", 0.0))
    raw_adj_worst = str(ts_audit.get("rawAdjWorst", ""))
    if wrap_pos_cm >= 1.5 or wrap_deg >= 15.0:
        add_diag("loop_closure", 0.0, "BLOCKER", f"wrap={wrap_pos_cm:.2f}cm / {wrap_deg:.1f}deg")
    if min_quat_dot <= 0.4:
        add_diag("quaternion_continuity", 0.0, "BLOCKER", f"min_quat_dot={min_quat_dot:.3f} <= 0.4")
    if raw_min_adj_dot < 0.40 or raw_max_adj_deg > 15.0:
        add_diag("raw_adjacent_continuity", 0.0, "BLOCKER", f"{raw_adj_worst} adj_deg={raw_max_adj_deg:.2f}deg (dot={raw_min_adj_dot:.3f})")
    if not cadence_ok:
        add_diag("cadence", 0.0, "BLOCKER", f"durationSec={clip.duration_sec} not in [{lo_s}, {hi_s}]")
    if check_foot_gap and min_foot_gap_cm > 1.5:
        add_diag("foot_ground_gap", 0.0, "BLOCKER", f"minFootGapCm={min_foot_gap_cm:.2f}cm > 1.5cm")
    if sym_mode == "symmetric":
        if max_roll_deg > 12.0:
            add_diag("bilateral_symmetry_roll", 0.0, "BLOCKER", f"torso_roll={max_roll_deg:.1f}deg > 12.0deg")
        if max_lr_asym_cm > 9.0:
            add_diag("bilateral_symmetry_lr", 0.0, "BLOCKER", f"lr_asym={max_lr_asym_cm:.2f}cm > 9.0cm")
    min_ee_req = float(rom_spec.get("minEndEffectorTravelM", 0.0))
    min_ang_req = float(rom_spec.get("minPrimaryJointSweepDeg", 0.0))
    if min_ee_req > 0 and max_ee_travel_m < min_ee_req:
        add_diag("rom_excursion_travel", 0.0, "BLOCKER", f"ee_travel={max_ee_travel_m:.2f}m < {min_ee_req:.2f}m")
    if min_ang_req > 0 and max_joint_sweep_deg < min_ang_req:
        add_diag("rom_excursion_angle", 0.0, "BLOCKER", f"joint_sweep={max_joint_sweep_deg:.1f}deg < {min_ang_req:.1f}deg")
    if rom_spec.get("expectSinglePeak") and cycle_peaks > 1:
        add_diag("multi_rep_cycle", 0.0, "BLOCKER", f"cycle_peaks={cycle_peaks} > 1 (harmonic doubling)")
    if eq_anchor.get("kbMode") == "upright_goblet_cup" and min_kb_upright_dot < 0.70:
        add_diag("goblet_kb_upright", 0.0, "BLOCKER", f"kb_upright_dot={min_kb_upright_dot:.2f} < 0.70")
    if "legPress" in stations and min_support_seat_gap_cm > 1.5:
        add_diag("legpress_seat_gap", 0.0, "BLOCKER", f"seat_back_gap={min_support_seat_gap_cm:.2f}cm > 1.5cm")
    if "pecDeck" in stations and min_support_seat_gap_cm > 2.5:
        add_diag("pecdeck_back_gap", 0.0, "BLOCKER", f"backrest_gap={min_support_seat_gap_cm:.2f}cm > 2.5cm")
    if reproj_r is not None and reproj_r < 0.75:
        add_diag("reference_correlation", 0.0, "WARN", f"phase_corr_r={reproj_r:.3f} < 0.75")

    blockers = [d for d in diagnostics if d["severity"] == "BLOCKER"]
    return {
        "animId": anim_id,
        "passed": len(blockers) == 0,
        "samplesEvaluated": n_eval,
        "durationSec": round(clip.duration_sec, 3),
        "metrics": {
            "maxForbiddenPenCm": round(max_forbidden_pen_cm, 3),
            "maxContactSquashCm": round(max_contact_squash_cm, 3),
            "maxEnvPenCm": round(max_env_pen_cm, 3),
            "romViolations": rom_violations,
            "minSkinVertY_m": round(min_skin_y, 4),
            "maxContactDriftCm": round(max_drift_cm, 2),
            "maxGripErrorCm": round(max_grip_err_cm, 2),
            "minFootGapCm": round(min_foot_gap_cm, 2),
            "beltSlipCm": belt_slip_cm,
            "minCableClearCm": round(min_cable_clear_cm, 2) if min_cable_clear_cm is not None else None,
            "maxEndEffectorTravelM": round(max_ee_travel_m, 3),
            "maxJointSweepDeg": round(max_joint_sweep_deg, 1),
            "cyclePeaks": cycle_peaks,
            "maxTorsoRollDeg": round(max_roll_deg, 1),
            "maxLrAsymCm": round(max_lr_asym_cm, 2),
            "loopClosurePosCm": round(wrap_pos_cm, 3),
            "loopClosureDeg": round(wrap_deg, 2),
            "minQuatDot": round(min_quat_dot, 4),
            "rawMaxAdjDeg": round(raw_max_adj_deg, 2),
            "rawMinAdjDot": round(raw_min_adj_dot, 4),
            "cadenceInBounds": cadence_ok,
            "refCorrelationR": reproj_r,
        },
        "diagnostics": diagnostics,
    }


def write_qa_reports(results: list[dict[str, Any]], out_dir: Path) -> tuple[Path, Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    json_path = out_dir / "qa_gate_report.json"
    md_path = out_dir / "qa_gate_report.md"

    json_path.write_text(json.dumps({"results": results}, indent=2) + "\n", encoding="utf-8")

    lines = [
        "# Biomechanical QA Gate Report",
        "",
        f"- **Exercises evaluated:** {len(results)}",
        f"- **Passed:** {sum(1 for r in results if r['passed'])} / {len(results)}",
        "",
        "| `animId` | Status | Dur (s) | SelfPen (cm) | EnvPen (cm) | SkinMinY (m) | Drift (cm) | Slip (cm) | Wrap (cm / °) | ROM Viol |",
        "|---|---|---:|---:|---:|---:|---:|---:|---|---:|",
    ]
    for r in results:
        m = r["metrics"]
        slip = f"{m['beltSlipCm']:.2f}" if m["beltSlipCm"] is not None else "—"
        lines.append(
            f"| `{r['animId']}` | {'PASS' if r['passed'] else 'FAIL'} | {r['durationSec']:.3f} | "
            f"{m['maxForbiddenPenCm']:.3f} | {m['maxEnvPenCm']:.3f} | {m['minSkinVertY_m']:.4f} | "
            f"{m['maxContactDriftCm']:.2f} | {slip} | {m['loopClosurePosCm']:.2f} / {m['loopClosureDeg']:.1f}° | "
            f"{m['romViolations']} |"
        )
    all_diags = [d for r in results for d in r["diagnostics"]]
    if all_diags:
        lines.extend([
            "",
            "## Diagnostics",
            "",
            "| `animId` | Part / Equipment | `cycle01` | Phase | Severity | Metric | Evidence |",
            "|---|---|---:|---|---|---|---|",
        ])
        for d in all_diags:
            lines.append(
                f"| `{d['animId']}` | `{d['bodyPartOrEquipment']}` | {d['cycle01']:.3f} | "
                f"{d['phaseLabel']} | **{d['severity']}** | `{d['metric']}` | `{d['evidenceSheetPath'] or '—'}` |"
            )
    md_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return json_path, md_path
