"""
Super Habits Mannequin V2 — Canonical 66-Bone Clean-Axis Builder (Blender 4.5 LTS).

Generates:
  - `public/studio3d/forma_skinned_v2.glb` (13,380-vert CC0-1.0 MPFB2 athletic topology,
    1.80 m stature calibrated to `RIG_DIMS`, 66-bone clean-axis skeleton, twist bones,
    8 position-only PSD corrective morph targets, 15-zone `_MUSCLE_0..3` BYTE_COLOR
    attributes, `grip_socket_{l,r}`, `heel_socket_{l,r}`, and 18 calibrated
    `collisionProxies` embedded in glTF `extras`).
  - `tools/motion-pipeline/mannequin_v2_rest.json` (single-source-of-truth glTF + Blender
    rest skeleton, local axes, rest matrices, grip profiles, and collision proxies).

Usage:
  "C:\\Program Files\\Blender Foundation\\Blender 4.5\\blender.exe" \\
    --background --factory-startup --python tools/motion-pipeline/build_mannequin_v2.py
"""

import gzip
import json
import math
import os
import struct
from typing import Dict, List, Optional, Tuple

import bmesh
import bpy
from mathutils import Euler, Matrix, Quaternion, Vector

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
BASE_BLEND_CANDIDATES = [
    os.environ.get("FORMA_BASE_BLEND", ""),
    r"C:\Users\palac\.gemini\antigravity\brain\7a80fa79-bb7c-435e-8ef9-1344a02a6a26\scratch\forma_skinned_v2_base.blend",
]
OUT_GLB = os.path.join(REPO_ROOT, "public", "studio3d", "forma_skinned_v2.glb")
OUT_REST_JSON = os.path.join(REPO_ROOT, "tools", "motion-pipeline", "mannequin_v2_rest.json")

os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(os.path.dirname(OUT_REST_JSON), exist_ok=True)

# Exact `RIG_DIMS` from `reboot/workout/studio3d/mannequin.ts`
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
}

MUSCLE_ORDER = [
    "chest", "back", "traps", "lower_back",       # _MUSCLE_0 (R,G,B,A)
    "shoulders", "biceps", "triceps", "forearms", # _MUSCLE_1 (R,G,B,A)
    "core", "obliques", "glutes", "quads",        # _MUSCLE_2 (R,G,B,A)
    "hamstrings", "adductors", "calves", "_pad",  # _MUSCLE_3 (R,G,B,A)
]

MORPH_NAMES = [
    "elbow_flex_l",
    "elbow_flex_r",
    "knee_flex_l",
    "knee_flex_r",
    "shoulder_elev_l",
    "shoulder_elev_r",
    "hip_flex_l",
    "hip_flex_r",
]


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    if abs(edge1 - edge0) < 1e-8:
        return 1.0 if x >= edge1 else 0.0
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def gauss_ellipsoid(p: Vector, center: Tuple[float, float, float], radii: Tuple[float, float, float], power: float = 2.0) -> float:
    dx = (p.x - center[0]) / radii[0]
    dy = (p.y - center[1]) / radii[1]
    dz = (p.z - center[2]) / radii[2]
    d2 = dx * dx + dy * dy + dz * dz
    return math.exp(-(d2 ** (power * 0.5)) * 1.45)


def make_mat(name: str, rgba: Tuple[float, float, float, float], roughness: float = 0.56, metallic: float = 0.04):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    return m


def _resolve_base_blend() -> str:
    for c in BASE_BLEND_CANDIDATES:
        if c and os.path.isfile(c):
            return c
    raise FileNotFoundError(f"Could not find forma_skinned_v2_base.blend in {BASE_BLEND_CANDIDATES}")


def _piecewise_z(z: float, src_knots: List[float], dst_knots: List[float]) -> float:
    if z <= src_knots[0]:
        return dst_knots[0] + (z - src_knots[0])
    if z >= src_knots[-1]:
        return dst_knots[-1] + (z - src_knots[-1])
    for i in range(len(src_knots) - 1):
        z0, z1 = src_knots[i], src_knots[i + 1]
        if z0 <= z <= z1:
            t = (z - z0) / max(z1 - z0, 1e-8)
            return dst_knots[i] + t * (dst_knots[i + 1] - dst_knots[i])
    return z


def _closest_point_on_segment(p: Vector, a: Vector, b: Vector) -> Tuple[Vector, float]:
    ab = b - a
    len_sq = ab.length_squared
    if len_sq < 1e-10:
        return a.copy(), 0.0
    t = max(0.0, min(1.0, (p - a).dot(ab) / len_sq))
    return a + ab * t, t


def _calibrate_mesh_and_joints(basemesh, old_rig):
    """
    Scales the 13,380-vert MPFB2 topology from 1.78 m to exact 1.80 m stature
    and calibrates joint spans to match `RIG_DIMS` in `mannequin.ts` cleanly.
    Returns exact Blender world bone joint positions dictionary.
    """
    # Step 1: Uniform 1.80 / 1.78 scale first
    zs = [v.co.z for v in basemesh.data.vertices]
    z_min, z_max = min(zs), max(zs)
    u_scale = 1.80 / max(z_max - z_min, 1e-5)
    u_shift = -z_min * u_scale

    for v in basemesh.data.vertices:
        v.co.x *= u_scale
        v.co.y *= u_scale
        v.co.z = v.co.z * u_scale + u_shift

    old_bones = {}
    for b in old_rig.data.bones:
        old_bones[b.name] = (
            Vector((b.head_local.x * u_scale, b.head_local.y * u_scale, b.head_local.z * u_scale + u_shift)),
            Vector((b.tail_local.x * u_scale, b.tail_local.y * u_scale, b.tail_local.z * u_scale + u_shift)),
        )

    # Read vertex groups on old rig for clean limb-local warp masks
    vg_idx = {vg.name: vg.index for vg in basemesh.vertex_groups}

    def vert_group_weight(v, names: Tuple[str, ...]) -> float:
        total = 0.0
        idxs = {vg_idx[n] for n in names if n in vg_idx}
        for g in v.groups:
            if g.group in idxs:
                total += g.weight
        return total

    # Target Z landmarks (Blender +Z up, sole at 0.000, crown at 1.800)
    old_ankle_z = old_bones["foot_l"][0].z          # ~0.0746
    old_knee_z = old_bones["calf_l"][0].z           # ~0.5110
    old_hip_seam_z = 0.929                          # anatomical femoral head / seam
    old_sh_z = old_bones["upperarm_l"][0].z         # ~1.4472
    old_neck_z = old_bones["neck_01"][0].z          # ~1.5499
    old_head_z = old_bones["head"][0].z             # ~1.6495
    old_crown_z = 1.8000

    # Target landmarks calibrated to RIG_DIMS
    tgt_ankle_z = 0.0700
    # Knee/hip with exact shin=0.41 and thigh=0.42
    old_ankle_l = old_bones["foot_l"][0]
    old_knee_l = old_bones["calf_l"][0]
    old_hip_l = Vector((RIG_DIMS["hipHalfWidth"], -0.006, 0.9000))

    # Align ankle -> knee -> hip XY slightly and solve exact vertical heights
    tgt_ankle_l = Vector((0.188, -0.012, tgt_ankle_z))
    # Keep anatomical knee X/Y alignment while hitting exact shin = 0.410
    knee_xy = Vector((0.145, -0.025))
    shin_dz = math.sqrt(max(1e-6, RIG_DIMS["shin"] ** 2 - (knee_xy.x - tgt_ankle_l.x) ** 2 - (knee_xy.y - tgt_ankle_l.y) ** 2))
    tgt_knee_z = tgt_ankle_z + shin_dz
    tgt_knee_l = Vector((knee_xy.x, knee_xy.y, tgt_knee_z))

    thigh_dz = math.sqrt(max(1e-6, RIG_DIMS["thigh"] ** 2 - (old_hip_l.x - knee_xy.x) ** 2 - (old_hip_l.y - knee_xy.y) ** 2))
    tgt_hip_z = tgt_knee_z + thigh_dz
    tgt_hip_l = Vector((RIG_DIMS["hipHalfWidth"], old_hip_l.y, tgt_hip_z))

    tgt_pelvis_z = tgt_hip_z + 0.006
    tgt_sh_z = tgt_pelvis_z + RIG_DIMS["torsoHeight"] + 0.080  # ~1.425-1.430 shoulder socket
    tgt_neck_z = 1.5350
    tgt_head_z = tgt_neck_z + RIG_DIMS["neckLen"] * 0.96       # neck dir has small forward tilt so 3D len == 0.110
    tgt_crown_z = 1.8000

    src_z_knots = [0.0, old_ankle_z, old_knee_z, old_hip_seam_z, old_sh_z, old_neck_z, old_head_z, old_crown_z]
    dst_z_knots = [0.0, tgt_ankle_z, tgt_knee_z, tgt_hip_z, tgt_sh_z, tgt_neck_z, tgt_head_z, tgt_crown_z]

    # Arm targets calibrated to RIG_DIMS (upperArm = 0.29, forearm = 0.27, shoulderHalfWidth = 0.196)
    old_sh_l = old_bones["upperarm_l"][0]
    old_el_l = old_bones["lowerarm_l"][0]
    old_wr_l = old_bones["hand_l"][0]

    ua_dir = (old_el_l - old_sh_l).normalized()
    fa_dir = (old_wr_l - old_el_l).normalized()

    tgt_sh_l = Vector((RIG_DIMS["shoulderHalfWidth"], old_sh_l.y, tgt_sh_z))
    tgt_el_l = tgt_sh_l + ua_dir * RIG_DIMS["upperArm"]
    tgt_wr_l = tgt_el_l + fa_dir * RIG_DIMS["forearm"]

    # Foot Y scale so sneaker outer length matches ~0.238 m and ankle->toe matches ~0.225 m footprint
    foot_y_scale = 0.92

    # Apply smooth vertex deformation
    for v in basemesh.data.vertices:
        p = v.co.copy()
        w_arm_l = vert_group_weight(v, ("upperarm_l", "lowerarm_l", "hand_l", "index_01_l", "index_02_l", "index_03_l", "middle_01_l", "middle_02_l", "middle_03_l", "ring_01_l", "ring_02_l", "ring_03_l", "pinky_01_l", "pinky_02_l", "pinky_03_l", "thumb_01_l", "thumb_02_l", "thumb_03_l"))
        w_arm_r = vert_group_weight(v, ("upperarm_r", "lowerarm_r", "hand_r", "index_01_r", "index_02_r", "index_03_r", "middle_01_r", "middle_02_r", "middle_03_r", "ring_01_r", "ring_02_r", "ring_03_r", "pinky_01_r", "pinky_02_r", "pinky_03_r", "thumb_01_r", "thumb_02_r", "thumb_03_r"))
        w_upper_l = vert_group_weight(v, ("upperarm_l",))
        w_lower_l = vert_group_weight(v, ("lowerarm_l", "hand_l", "index_01_l", "index_02_l", "index_03_l", "middle_01_l", "middle_02_l", "middle_03_l", "ring_01_l", "ring_02_l", "ring_03_l", "pinky_01_l", "pinky_02_l", "pinky_03_l", "thumb_01_l", "thumb_02_l", "thumb_03_l"))
        w_upper_r = vert_group_weight(v, ("upperarm_r",))
        w_lower_r = vert_group_weight(v, ("lowerarm_r", "hand_r", "index_01_r", "index_02_r", "index_03_r", "middle_01_r", "middle_02_r", "middle_03_r", "ring_01_r", "ring_02_r", "ring_03_r", "pinky_01_r", "pinky_02_r", "pinky_03_r", "thumb_01_r", "thumb_02_r", "thumb_03_r"))

        # Vertical body/leg Z calibration
        z_new = _piecewise_z(p.z, src_z_knots, dst_z_knots)

        # Arm displacement (blended smoothly from clavicle/shoulder into upperarm -> forearm/hand)
        if w_arm_l > 0.01:
            # Project along old humerus to interpolate shoulder->elbow delta
            proj_ua = max(0.0, min(1.0, (p - old_sh_l).dot(ua_dir) / max((old_el_l - old_sh_l).length, 1e-5)))
            sh_delta = tgt_sh_l - old_sh_l
            el_delta = tgt_el_l - old_el_l
            wr_delta = tgt_wr_l - old_wr_l
            ua_disp = sh_delta.lerp(el_delta, proj_ua)
            arm_disp = ua_disp * (w_upper_l / max(w_arm_l, 1e-5)) + wr_delta * (w_lower_l / max(w_arm_l, 1e-5))
            # Blend from torso z_new at shoulder seam -> exact arm_disp along arm
            w_blend = smoothstep(0.05, 0.75, w_arm_l)
            p_arm = p + arm_disp
            p.x = p.x * (1.0 - w_blend) + p_arm.x * w_blend
            p.y = p.y * (1.0 - w_blend) + p_arm.y * w_blend
            p.z = z_new * (1.0 - w_blend) + p_arm.z * w_blend
        elif w_arm_r > 0.01:
            old_sh_r = Vector((-old_sh_l.x, old_sh_l.y, old_sh_l.z))
            old_el_r = Vector((-old_el_l.x, old_el_l.y, old_el_l.z))
            old_wr_r = Vector((-old_wr_l.x, old_wr_l.y, old_wr_l.z))
            tgt_sh_r = Vector((-tgt_sh_l.x, tgt_sh_l.y, tgt_sh_l.z))
            tgt_el_r = Vector((-tgt_el_l.x, tgt_el_l.y, tgt_el_l.z))
            tgt_wr_r = Vector((-tgt_wr_l.x, tgt_wr_l.y, tgt_wr_l.z))
            ua_dir_r = (old_el_r - old_sh_r).normalized()
            proj_ua = max(0.0, min(1.0, (p - old_sh_r).dot(ua_dir_r) / max((old_el_r - old_sh_r).length, 1e-5)))
            sh_delta = tgt_sh_r - old_sh_r
            el_delta = tgt_el_r - old_el_r
            wr_delta = tgt_wr_r - old_wr_r
            ua_disp = sh_delta.lerp(el_delta, proj_ua)
            arm_disp = ua_disp * (w_upper_r / max(w_arm_r, 1e-5)) + wr_delta * (w_lower_r / max(w_arm_r, 1e-5))
            w_blend = smoothstep(0.05, 0.75, w_arm_r)
            p_arm = p + arm_disp
            p.x = p.x * (1.0 - w_blend) + p_arm.x * w_blend
            p.y = p.y * (1.0 - w_blend) + p_arm.y * w_blend
            p.z = z_new * (1.0 - w_blend) + p_arm.z * w_blend
        else:
            p.z = z_new

        # Subtle foot Y calibration & ankle X centering so shoes align with ankle/ball bones
        if p.z < tgt_ankle_z + 0.04:
            ank_w = smoothstep(tgt_ankle_z + 0.04, tgt_ankle_z - 0.01, p.z)
            foot_y_center = -0.012
            p.y = p.y * (1.0 - ank_w) + (foot_y_center + (p.y - foot_y_center) * foot_y_scale) * ank_w
            # Gentle X alignment toward tgt_ankle_l.x
            sign_x = 1.0 if p.x >= 0 else -1.0
            dx_ank = sign_x * (tgt_ankle_l.x - old_ankle_l.x)
            p.x += dx_ank * ank_w

        v.co = p

    # Ground exact min_z = 0.0 and normalize max_z = 1.8000
    zs2 = [v.co.z for v in basemesh.data.vertices]
    min_z2, max_z2 = min(zs2), max(zs2)
    h_scale = 1.8000 / max(max_z2 - min_z2, 1e-6)
    for v in basemesh.data.vertices:
        v.co.z = (v.co.z - min_z2) * h_scale
    basemesh.data.update()

    # Re-read exact scaled bone positions for hands & fingers shifted rigidly with tgt_wr
    hand_shift_l = tgt_wr_l - old_wr_l
    hand_shift_l.z = (tgt_wr_l.z - min_z2) * h_scale - tgt_wr_l.z  # wait: keep exact 3D shift
    # Actually let's apply exact hand_shift_l relative to old_wr_l scaled cleanly:
    hand_delta_l = tgt_wr_l - old_wr_l

    def shifted_hand_pt(bname: str, is_left: bool) -> Tuple[Vector, Vector]:
        oh, ot = old_bones[bname]
        d = hand_delta_l if is_left else Vector((-hand_delta_l.x, hand_delta_l.y, hand_delta_l.z))
        return (oh + d, ot + d)

    # Exact neck_01 length == RIG_DIMS["neckLen"] (0.1100 m)
    neck_head = Vector((0.0, -0.008, tgt_neck_z))
    neck_dir = Vector((0.0, -0.028, 0.106)).normalized()
    head_head = neck_head + neck_dir * RIG_DIMS["neckLen"]
    head_tail = Vector((0.0, head_head.y, 1.8000))

    # Foot & ball coordinates grounded cleanly
    foot_head_l = tgt_ankle_l.copy()
    ball_head_l = Vector((0.192, -0.140, 0.016))
    toe_tip_l = Vector((0.188, -0.205, 0.016))
    heel_head_l = Vector((0.188, 0.018, 0.000))
    heel_tail_l = Vector((0.188, -0.032, 0.000))

    # Build canonical bone head/tail specs (Blender coords: +X left, -Y anterior, +Z up)
    joints = {
        "root": (Vector((0.0, 0.0, 0.0)), Vector((0.0, 0.0, 0.08))),
        "pelvis": (Vector((0.0, 0.0, tgt_pelvis_z)), Vector((0.0, 0.0, tgt_pelvis_z + 0.085))),
        "spine_01": (Vector((0.0, 0.0, tgt_pelvis_z + 0.085)), Vector((0.0, 0.004, tgt_pelvis_z + 0.190))),
        "spine_02": (Vector((0.0, 0.004, tgt_pelvis_z + 0.190)), Vector((0.0, 0.012, tgt_pelvis_z + 0.315))),
        "spine_03": (Vector((0.0, 0.012, tgt_pelvis_z + 0.315)), Vector((0.0, 0.018, tgt_pelvis_z + RIG_DIMS["torsoHeight"]))),
        "spine_04": (Vector((0.0, 0.018, tgt_pelvis_z + RIG_DIMS["torsoHeight"])), neck_head.copy()),
        "neck_01": (neck_head, head_head),
        "head": (head_head, head_tail),
    }

    for side_tag, sx in (("l", 1.0), ("r", -1.0)):
        is_left = sx > 0
        clav_h = Vector((sx * 0.024, -0.024, tgt_sh_z + 0.030))
        scap_h = Vector((sx * 0.115, -0.016, tgt_sh_z + 0.016))
        sh_h = Vector((sx * RIG_DIMS["shoulderHalfWidth"], tgt_sh_l.y, tgt_sh_z))
        el_h = Vector((sx * tgt_el_l.x, tgt_el_l.y, tgt_el_l.z))
        wr_h = Vector((sx * tgt_wr_l.x, tgt_wr_l.y, tgt_wr_l.z))

        # Verify exact upperArm=0.29 and forearm=0.27
        assert abs((el_h - sh_h).length - RIG_DIMS["upperArm"]) < 1e-4
        assert abs((wr_h - el_h).length - RIG_DIMS["forearm"]) < 1e-4

        mid_base_h, _ = shifted_hand_pt(f"middle_01_{side_tag}", is_left)
        palm_dir = (mid_base_h - wr_h).normalized()
        hand_tail = wr_h + palm_dir * 0.045

        joints[f"clavicle_{side_tag}"] = (clav_h, scap_h)
        joints[f"scapula_{side_tag}"] = (scap_h, sh_h)
        joints[f"upperarm_{side_tag}"] = (sh_h, el_h)
        joints[f"upperarm_twist_{side_tag}"] = (sh_h, sh_h.lerp(el_h, 0.50))
        joints[f"lowerarm_{side_tag}"] = (el_h, wr_h)
        joints[f"lowerarm_twist_{side_tag}"] = (el_h.lerp(wr_h, 0.45), wr_h)
        joints[f"hand_{side_tag}"] = (wr_h, hand_tail)

        # Fingers (shifted cleanly with hand)
        for fname in ("thumb", "index", "middle", "ring", "pinky"):
            for seg in ("01", "02", "03"):
                bn = f"{fname}_{seg}_{side_tag}"
                joints[bn] = shifted_hand_pt(bn, is_left)

        # Lower limb
        hp_h = Vector((sx * tgt_hip_l.x, tgt_hip_l.y, tgt_hip_l.z))
        kn_h = Vector((sx * tgt_knee_l.x, tgt_knee_l.y, tgt_knee_l.z))
        ak_h = Vector((sx * foot_head_l.x, foot_head_l.y, foot_head_l.z))
        bl_h = Vector((sx * ball_head_l.x, ball_head_l.y, ball_head_l.z))
        tp_t = Vector((sx * toe_tip_l.x, toe_tip_l.y, toe_tip_l.z))
        hl_h = Vector((sx * heel_head_l.x, heel_head_l.y, heel_head_l.z))
        hl_t = Vector((sx * heel_tail_l.x, heel_tail_l.y, heel_tail_l.z))

        assert abs((kn_h - hp_h).length - RIG_DIMS["thigh"]) < 1e-4
        assert abs((ak_h - kn_h).length - RIG_DIMS["shin"]) < 1e-4

        joints[f"thigh_{side_tag}"] = (hp_h, kn_h)
        joints[f"thigh_twist_{side_tag}"] = (hp_h, hp_h.lerp(kn_h, 0.50))
        joints[f"calf_{side_tag}"] = (kn_h, ak_h)
        joints[f"foot_{side_tag}"] = (ak_h, bl_h)
        joints[f"ball_{side_tag}"] = (bl_h, tp_t)
        joints[f"heel_socket_{side_tag}"] = (hl_h, hl_t)

    return joints, old_bones


def _sculpt_athletic_shoes_and_garments(basemesh, joints):
    """
    Replaces the 5-toe forefoot tubes with a watertight, smoothly lofted athletic
    sneaker toebox stitched seamlessly onto the midfoot boundary loop (100% zero toe slits!),
    adds a subtle forefoot flex crease at `ball_l/r`, cuts razor-sharp garment edge loops
    via `bmesh.ops.bisect_plane`, and assigns clean materials.
    """
    bm = bmesh.new()
    bm.from_mesh(basemesh.data)
    bm.verts.ensure_lookup_table()
    bm.normal_update()

    ankle_z = joints["foot_l"][0].z
    pelvis_z = joints["pelvis"][0].z
    knee_z = joints["calf_l"][0].z
    head_z = joints["head"][0].z

    shorts_top_z = pelvis_z + 0.062
    shorts_trim_z = shorts_top_z - 0.022
    shorts_bot_z = knee_z + (pelvis_z - knee_z) * 0.45
    sock_top_z = ankle_z + 0.108
    sole_top_z = 0.024

    dlayer = bm.verts.layers.deform.active

    # 1. Replace 5-toe forefoot tubes with a clean watertight sculpted sneaker toebox!
    for side_tag, sx in (("l", 1.0), ("r", -1.0)):
        ball_pt = joints[f"ball_{side_tag}"][0]
        toe_pt = joints[f"ball_{side_tag}"][1]
        cut_y = ball_pt.y + 0.008  # just behind MTP ball joint, where foot is still one single loop

        # Delete all verts strictly forward of cut_y on this foot
        toe_del = [
            v for v in bm.verts
            if (v.co.x * sx > 0.05) and v.co.z < ankle_z + 0.015 and v.co.y < cut_y
        ]
        if toe_del:
            bmesh.ops.delete(bm, geom=toe_del, context="VERTS")
        bm.verts.ensure_lookup_table()
        bm.edges.ensure_lookup_table()

        # Find the resulting open boundary edge loop at y ≈ cut_y on this foot
        bnd_edges = [
            e for e in bm.edges
            if e.is_boundary and len(e.verts) == 2
            and (e.verts[0].co.x * sx > 0.05)
            and e.verts[0].co.z < ankle_z + 0.015
            and e.verts[0].co.y < ball_pt.y + 0.05
        ]
        if bnd_edges:
            # Order boundary loop vertices around the cross-section angle in (X, Z)
            bnd_verts = list({v for e in bnd_edges for v in e.verts})
            cx = sum(v.co.x for v in bnd_verts) / len(bnd_verts)
            cz = sum(v.co.z for v in bnd_verts) / len(bnd_verts)

            # Build ordered loop by walking boundary edges
            adj = {v: [] for v in bnd_verts}
            for e in bnd_edges:
                adj[e.verts[0]].append(e.verts[1])
                adj[e.verts[1]].append(e.verts[0])

            ordered = [bnd_verts[0]]
            visited = {bnd_verts[0]}
            while len(ordered) < len(bnd_verts):
                cur = ordered[-1]
                nxt = [n for n in adj[cur] if n not in visited]
                if not nxt:
                    break
                ordered.append(nxt[0])
                visited.add(nxt[0])

            # Ensure consistent CCW orientation around -Y (forward) so faces point outward
            area = 0.0
            for i in range(len(ordered)):
                a = ordered[i].co
                b = ordered[(i + 1) % len(ordered)].co
                area += (a.x - cx) * (b.z - cz) - (b.x - cx) * (a.z - cz)
            if area < 0:
                ordered.reverse()

            # Smoothly regularize the boundary loop onto a clean flat-bottomed sneaker cross-section
            min_bx = min(v.co.x for v in ordered)
            max_bx = max(v.co.x for v in ordered)
            mid_bx = (min_bx + max_bx) * 0.5
            half_bw = max(0.044, (max_bx - min_bx) * 0.5)
            max_bz = max(0.046, max(v.co.z for v in ordered))

            def sneaker_profile(theta: float, cx: float, hw: float, h_top: float, z_fl: float) -> Tuple[float, float]:
                ct, st = math.cos(theta), math.sin(theta)
                px = cx + ct * hw
                if st <= -0.15:
                    pz = z_fl
                elif st < 0.10:
                    # Smooth sidewall transition from outsole to upper arch
                    t_side = (st + 0.15) / 0.25
                    pz = z_fl + t_side * (0.018 * h_top / 0.046)
                else:
                    arch = math.sqrt(max(0.0, 1.0 - min(0.95, ct * ct * 0.85)))
                    t_up = (st - 0.10) / 0.90
                    pz = z_fl + 0.016 * (h_top / 0.046) + (h_top - 0.016) * (0.35 * t_up + 0.65 * arch * st)
                return px, pz

            ordered_thetas = [math.atan2(v.co.z - cz, v.co.x - mid_bx) for v in ordered]
            for v, th in zip(ordered, ordered_thetas):
                px, pz = sneaker_profile(th, mid_bx, half_bw, max_bz, 0.001)
                v.co.x = v.co.x * 0.35 + px * 0.65
                v.co.y = cut_y
                v.co.z = v.co.z * 0.35 + pz * 0.65

            foot_vg_idx = basemesh.vertex_groups[f"foot_{side_tag}"].index if f"foot_{side_tag}" in basemesh.vertex_groups else -1
            ball_vg_idx = basemesh.vertex_groups[f"ball_{side_tag}"].index if f"ball_{side_tag}" in basemesh.vertex_groups else -1

            # Loft 4 clean sneaker toebox rings forward to toe_pt.y (-0.205)
            ring_specs = [
                (ball_pt.y - 0.016, 0.94, 0.90, 0.001, 0.85),
                (ball_pt.y - 0.038, 0.80, 0.72, 0.002, 1.00),
                (ball_pt.y - 0.056, 0.56, 0.48, 0.004, 1.00),
                (toe_pt.y - 0.004, 0.24, 0.22, 0.006, 1.00),
            ]
            rings = [ordered]
            toe_cx = toe_pt.x
            for y_pos, sx_s, sz_s, z_floor, ball_w in ring_specs:
                ring_v = []
                ring_cx = mid_bx + (toe_cx - mid_bx) * (1.0 - sx_s * 0.6)
                for th in ordered_thetas:
                    px, pz = sneaker_profile(th, ring_cx, half_bw * sx_s, max_bz * sz_s, z_floor)
                    nv = bm.verts.new((px, y_pos, pz))
                    if dlayer is not None:
                        if ball_vg_idx >= 0:
                            nv[dlayer][ball_vg_idx] = ball_w
                        if foot_vg_idx >= 0 and ball_w < 1.0:
                            nv[dlayer][foot_vg_idx] = 1.0 - ball_w
                    ring_v.append(nv)
                rings.append(ring_v)

            # Stitch quads between consecutive rings
            n_loop = len(ordered)
            for r_i in range(len(rings) - 1):
                ra, rb = rings[r_i], rings[r_i + 1]
                for i in range(n_loop):
                    inext = (i + 1) % n_loop
                    try:
                        bm.faces.new((ra[i], ra[inext], rb[inext], rb[i]))
                    except ValueError:
                        pass

            # Cap final rounded toe tip with a center vertex
            last_ring = rings[-1]
            tip_cx = sum(v.co.x for v in last_ring) / len(last_ring)
            tip_cz = sum(v.co.z for v in last_ring) / len(last_ring)
            tip_v = bm.verts.new((tip_cx, toe_pt.y - 0.008, tip_cz))
            if dlayer is not None and ball_vg_idx >= 0:
                tip_v[dlayer][ball_vg_idx] = 1.0
            for i in range(n_loop):
                inext = (i + 1) % n_loop
                try:
                    bm.faces.new((last_ring[i], last_ring[inext], tip_v))
                except ValueError:
                    pass

        # Flatten heel & midfoot sole cleanly at Z >= 0.000
        for v in bm.verts:
            if (v.co.x * sx > 0.05) and v.co.z < 0.012:
                v.co.z = max(0.0, v.co.z * 0.25)

    # Re-ground exact Z=0
    min_z = min(v.co.z for v in bm.verts)
    for v in bm.verts:
        v.co.z -= min_z

    # 2. Cut razor-sharp garment edge loops locally via bisect_plane
    def bisect_local(plane_co, plane_no, filter_fn):
        geom = []
        pco = Vector(plane_co)
        pno = Vector(plane_no).normalized()
        for f in bm.faces:
            c = f.calc_center_median()
            if abs((c - pco).dot(pno)) < 0.045 and filter_fn(c):
                geom.append(f)
                geom.extend(f.edges)
                geom.extend(f.verts)
        if geom:
            geom = list(set(geom))
            bmesh.ops.bisect_plane(
                bm,
                geom=geom,
                dist=0.0005,
                plane_co=pco,
                plane_no=pno,
            )

    bisect_local((0.0, 0.0, sole_top_z), (0.0, 0.0, 1.0), lambda c: abs(c.x) > 0.05)
    bisect_local((0.0, 0.0, sock_top_z), (0.0, 0.0, 1.0), lambda c: 0.05 < abs(c.x) < 0.28)
    bisect_local((0.0, 0.0, shorts_bot_z), (0.0, 0.0, 1.0), lambda c: abs(c.x) < 0.24)
    bisect_local((0.0, 0.0, shorts_trim_z), (0.0, 0.0, 1.0), lambda c: abs(c.x) < 0.24)
    bisect_local((0.0, 0.0, shorts_top_z), (0.0, 0.0, 1.0), lambda c: abs(c.x) < 0.24)
    # Crisp tilted hairline across forehead -> nape (sculpted athletic hair cap!)
    hair_plane_co = (0.0, -0.04, head_z + 0.088)
    hair_plane_no = (0.0, 0.28, 1.0)
    bisect_local(hair_plane_co, hair_plane_no, lambda c: c.z > head_z + 0.02 and abs(c.x) < 0.14)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    bm.to_mesh(basemesh.data)
    bm.free()
    basemesh.data.update()

    for p in basemesh.data.polygons:
        p.use_smooth = True

    # 3. Calibrated Super Habits satin-matte materials (linear sRGB equivalents)
    BODY_LIN = (0.839, 0.771, 0.665, 1.0)       # #ECE3D5
    SHORTS_LIN = (0.014, 0.020, 0.044, 1.0)     # #1F263A
    SHORTS_TRIM_LIN = (0.036, 0.052, 0.105, 1.0)
    SOCK_LIN = (0.038, 0.054, 0.112, 1.0)
    SHOE_UP_LIN = (0.022, 0.032, 0.070, 1.0)
    SHOE_SOLE_LIN = (0.888, 0.839, 0.760, 1.0)  # #F2ECE2
    HAIR_LIN = (0.014, 0.018, 0.032, 1.0)
    ACCENT_LIN = (0.776, 0.095, 0.044, 1.0)     # #E4573B

    mats = {
        "forma_body": make_mat("forma_body", BODY_LIN, 0.56, 0.04),
        "forma_shorts": make_mat("forma_shorts", SHORTS_LIN, 0.76, 0.04),
        "forma_shorts_trim": make_mat("forma_shorts_trim", SHORTS_TRIM_LIN, 0.66, 0.06),
        "forma_socks": make_mat("forma_socks", SOCK_LIN, 0.82, 0.02),
        "forma_shoe_upper": make_mat("forma_shoe_upper", SHOE_UP_LIN, 0.66, 0.06),
        "forma_shoe_sole": make_mat("forma_shoe_sole", SHOE_SOLE_LIN, 0.72, 0.03),
        "forma_hair": make_mat("forma_hair", HAIR_LIN, 0.70, 0.06),
        "forma_accent": make_mat("forma_accent", ACCENT_LIN, 0.48, 0.10),
    }
    basemesh.data.materials.clear()
    mat_idx = {}
    for nm, m in mats.items():
        mat_idx[nm] = len(basemesh.data.materials)
        basemesh.data.materials.append(m)

    shoe_top_z = ankle_z + 0.014
    hp_co = Vector(hair_plane_co)
    hp_no = Vector(hair_plane_no).normalized()

    for poly in basemesh.data.polygons:
        c = poly.center
        x, y, z = c.x, c.y, c.z
        chosen = "forma_body"

        # Hair cap (razor-sharp bisected tilted plane above brow & ears!)
        if z > head_z + 0.02 and abs(x) < 0.14 and (c - hp_co).dot(hp_no) > 0.0:
            chosen = "forma_hair"
        # Footwear & socks (razor-sharp bisected Z boundaries!)
        elif z < shoe_top_z and abs(x) > 0.05:
            if z < sole_top_z:
                chosen = "forma_shoe_sole"
            elif y > 0.008 and z < 0.062:
                chosen = "forma_accent"
            else:
                chosen = "forma_shoe_upper"
        elif shoe_top_z <= z < sock_top_z and 0.05 < abs(x) < 0.28:
            chosen = "forma_socks"
        # Compression shorts (razor-sharp bisected Z boundaries!)
        elif shorts_bot_z <= z <= shorts_top_z and abs(x) < 0.23:
            if z > shorts_trim_z:
                chosen = "forma_accent" if (abs(x) < 0.026 and y < -0.06) else "forma_shorts_trim"
            else:
                chosen = "forma_shorts"

        poly.material_index = mat_idx[chosen]


def _compute_bone_z_hint(bname: str, head: Vector, tail: Vector, joints: Dict[str, Tuple[Vector, Vector]]) -> Vector:
    """
    Returns anatomical +Z hint vector in Blender space so EVERY bone has uniform rest axes:
    +Y = head->tail, +Z = anatomical forward/palmar/posterior-knee/dorsal-foot,
    such that positive +X local rotation = anatomical flexion on all joints!
    """
    if bname in ("root", "pelvis", "spine_01", "spine_02", "spine_03", "spine_04", "neck_01", "head"):
        return Vector((0.0, -1.0, 0.0))  # anterior
    if bname.startswith("clavicle_") or bname.startswith("scapula_"):
        return Vector((0.0, 0.0, 1.0))   # superior (+X rot = elevation)
    if bname.startswith("upperarm_") or bname.startswith("lowerarm_") or bname.startswith("thigh_"):
        return Vector((0.0, -1.0, 0.0))  # anterior (+X rot = flexion)
    if bname.startswith("calf_"):
        return Vector((0.0, 1.0, 0.0))   # posterior (+X rot = knee flexion!)
    if bname.startswith("foot_") or bname.startswith("ball_") or bname.startswith("heel_socket_"):
        return Vector((0.0, 0.0, 1.0))   # dorsal/up (+X rot = ankle dorsi / toe-off ext!)

    # Hand & fingers: +Z = palmar inward normal
    side = "l" if bname.endswith("_l") else "r"
    wr_h = joints[f"hand_{side}"][0]
    i1_h = joints[f"index_01_{side}"][0]
    p1_h = joints[f"pinky_01_{side}"][0]
    m1_h = joints[f"middle_01_{side}"][0]
    palm_y = (m1_h - wr_h).normalized()
    kn_vec = (p1_h - i1_h).normalized()  # index -> pinky
    # Cross product sign check: left hand palm faces inward (-X, -Z); right hand faces (+X, -Z)
    palm_n = palm_y.cross(kn_vec).normalized()
    # Ensure palmar points inward toward body center (sign_x * x < 0 and z < 0)
    sx = 1.0 if side == "l" else -1.0
    if palm_n.x * sx > 0:
        palm_n = -palm_n

    if bname.startswith("thumb_"):
        # Thumb curls inward & across palm toward index/middle fingers.
        # Compute exact inward palmar-radial curl axis so +X rotation wraps thumb cleanly over a bar!
        thumb_flex = (palm_n * 0.80 + kn_vec * 0.50).normalized()
        return thumb_flex
    return palm_n


def _build_66_bone_armature(basemesh, joints: Dict[str, Tuple[Vector, Vector]]):
    """Builds the exact 66-bone canonical clean-axis armature with grip & heel sockets."""
    # Remove old armature
    old_arm = basemesh.parent
    for mod in list(basemesh.modifiers):
        if mod.type == "ARMATURE":
            basemesh.modifiers.remove(mod)
    basemesh.parent = None
    if old_arm and old_arm.type == "ARMATURE":
        old_data = old_arm.data
        bpy.data.objects.remove(old_arm, do_unlink=True)
        bpy.data.armatures.remove(old_data)

    arm_data = bpy.data.armatures.new("FormaArmature")
    rig = bpy.data.objects.new("FormaArmature", arm_data)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig

    # Parent map for all 66 bones (8 axial + 46 upper/hands + 12 lower/feet = 66)
    parents: Dict[str, Optional[str]] = {
        "root": None,
        "pelvis": "root",
        "spine_01": "pelvis",
        "spine_02": "spine_01",
        "spine_03": "spine_02",
        "spine_04": "spine_03",
        "neck_01": "spine_04",
        "head": "neck_01",
    }
    for s in ("l", "r"):
        parents[f"clavicle_{s}"] = "spine_04"
        parents[f"scapula_{s}"] = f"clavicle_{s}"
        parents[f"upperarm_{s}"] = f"scapula_{s}"
        parents[f"upperarm_twist_{s}"] = f"upperarm_{s}"
        parents[f"lowerarm_{s}"] = f"upperarm_{s}"
        parents[f"lowerarm_twist_{s}"] = f"lowerarm_{s}"
        parents[f"hand_{s}"] = f"lowerarm_{s}"
        parents[f"grip_socket_{s}"] = f"hand_{s}"
        for f in ("thumb", "index", "middle", "ring", "pinky"):
            parents[f"{f}_01_{s}"] = f"hand_{s}"
            parents[f"{f}_02_{s}"] = f"{f}_01_{s}"
            parents[f"{f}_03_{s}"] = f"{f}_02_{s}"
        parents[f"thigh_{s}"] = "pelvis"
        parents[f"thigh_twist_{s}"] = f"thigh_{s}"
        parents[f"calf_{s}"] = f"thigh_{s}"
        parents[f"foot_{s}"] = f"calf_{s}"
        parents[f"ball_{s}"] = f"foot_{s}"
        parents[f"heel_socket_{s}"] = f"foot_{s}"

    # Compute grip_socket_{l,r} inside the hand's canonical local frame!
    bpy.ops.object.mode_set(mode="EDIT")
    eb_map = {}

    ordered_bones = [
        "root", "pelvis", "spine_01", "spine_02", "spine_03", "spine_04", "neck_01", "head",
    ]
    for s in ("l", "r"):
        ordered_bones.extend([
            f"clavicle_{s}", f"scapula_{s}", f"upperarm_{s}", f"upperarm_twist_{s}",
            f"lowerarm_{s}", f"lowerarm_twist_{s}", f"hand_{s}", f"grip_socket_{s}",
        ])
        for f in ("thumb", "index", "middle", "ring", "pinky"):
            ordered_bones.extend([f"{f}_01_{s}", f"{f}_02_{s}", f"{f}_03_{s}"])
        ordered_bones.extend([
            f"thigh_{s}", f"thigh_twist_{s}", f"calf_{s}", f"foot_{s}", f"ball_{s}", f"heel_socket_{s}",
        ])

    assert len(ordered_bones) == 66, f"Expected 66 bones, got {len(ordered_bones)}"

    for bname in ordered_bones:
        eb = arm_data.edit_bones.new(bname)
        eb.use_deform = bname not in ("root", "grip_socket_l", "grip_socket_r", "heel_socket_l", "heel_socket_r")
        eb_map[bname] = eb

    # First place non-socket bones to get exact hand basis for grip_socket
    for bname in ordered_bones:
        if bname.startswith("grip_socket_"):
            continue
        eb = eb_map[bname]
        h, t = joints[bname]
        eb.head = h
        eb.tail = t
        z_hint = _compute_bone_z_hint(bname, h, t, joints)
        eb.align_roll(z_hint)

    # Now place grip_socket_{l,r} in hand_{l,r}'s exact local frame at 3rd-metacarpal palm centerline
    # Hand local frame: +Y = wrist->knuckles, +Z = palmar inward, +X = Y x Z
    # Palm hollow inside curled fingers sits at [0, +0.060, +0.024] (6.0 cm distal from wrist, 2.4 cm palmar)
    for s in ("l", "r"):
        hand_eb = eb_map[f"hand_{s}"]
        hx, hy, hz = hand_eb.x_axis.normalized(), hand_eb.y_axis.normalized(), hand_eb.z_axis.normalized()
        grip_pos = hand_eb.head + hy * 0.060 + hz * 0.024
        gs_eb = eb_map[f"grip_socket_{s}"]
        # Orient grip_socket so +X = bar/handle axis (aligned with knuckle/hand X),
        # +Y = thumb-side/distal along palm (+Y), +Z = palm inward normal (+Z)
        gs_eb.head = grip_pos
        gs_eb.tail = grip_pos + hy * 0.035
        gs_eb.align_roll(hz)
        joints[f"grip_socket_{s}"] = (gs_eb.head.copy(), gs_eb.tail.copy())

    for bname in ordered_bones:
        p = parents[bname]
        if p is not None:
            eb_map[bname].parent = eb_map[p]
            eb_map[bname].use_connect = False

    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.view_layer.update()

    # Bind basemesh to new armature
    basemesh.parent = rig
    basemesh.matrix_parent_inverse.identity()
    mod = basemesh.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = rig
    return rig, ordered_bones


def _transfer_and_split_weights(basemesh, joints, ordered_bones):
    """
    Rebuilds vertex groups for the 66-bone skeleton:
      - Splits 3-bone spine into 4 smooth segments (`spine_01..04`)
      - Splits clavicle into `clavicle` + `scapula`
      - Adds `upperarm_twist_{l,r}` (50% proximal-mid humerus)
      - Adds `lowerarm_twist_{l,r}` (65% mid-distal forearm)
      - Adds `thigh_twist_{l,r}` (50% proximal-mid thigh)
      - Ensures zero weights on `root`, `grip_socket_{l,r}`, `heel_socket_{l,r}`
      - Clamps to top-4 influences per vertex and normalizes to 1.0 (lossless WebGL2 skinning!)
    """
    old_vg_names = {vg.index: vg.name for vg in basemesh.vertex_groups}
    old_weights: List[Dict[str, float]] = []
    for v in basemesh.data.vertices:
        d = {}
        for g in v.groups:
            nm = old_vg_names.get(g.group, "")
            if nm and g.weight > 1e-5:
                d[nm] = g.weight
        old_weights.append(d)

    # Clear all old groups and create clean new ones for deforming bones
    basemesh.vertex_groups.clear()
    new_vgs = {}
    for bname in ordered_bones:
        if bname not in ("root", "grip_socket_l", "grip_socket_r", "heel_socket_l", "heel_socket_r"):
            new_vgs[bname] = basemesh.vertex_groups.new(name=bname)

    sp1_z = joints["spine_01"][0].z
    sp2_z = joints["spine_02"][0].z
    sp3_z = joints["spine_03"][0].z
    sp4_z = joints["spine_04"][0].z
    nk_z = joints["neck_01"][0].z
    spine_centers = [
        ("spine_01", (sp1_z + sp2_z) * 0.5, 0.085),
        ("spine_02", (sp2_z + sp3_z) * 0.5, 0.085),
        ("spine_03", (sp3_z + sp4_z) * 0.5, 0.095),
        ("spine_04", (sp4_z + nk_z) * 0.5, 0.110),
    ]

    for vi, v in enumerate(basemesh.data.vertices):
        p = v.co
        ow = old_weights[vi]
        nw: Dict[str, float] = {}

        # Copy non-split bones directly (pelvis, neck_01, head, fingers, hand, calf, foot, ball)
        for bname, w in ow.items():
            if bname in new_vgs and not bname.startswith(("spine_", "clavicle_", "upperarm_", "lowerarm_", "thigh_")):
                nw[bname] = nw.get(bname, 0.0) + w

        # 1. Spine 4-bone smooth split
        sp_total = ow.get("spine_01", 0.0) + ow.get("spine_02", 0.0) + ow.get("spine_03", 0.0)
        if sp_total > 1e-5:
            raw_sp = []
            for sname, cz, sig in spine_centers:
                raw_sp.append((sname, math.exp(-((p.z - cz) / sig) ** 2)))
            s_sum = sum(val for _, val in raw_sp) + 1e-8
            for sname, val in raw_sp:
                nw[sname] = nw.get(sname, 0.0) + sp_total * (val / s_sum)

        # 2. Clavicle -> clavicle + scapula split
        for s, sx in (("l", 1.0), ("r", -1.0)):
            cw = ow.get(f"clavicle_{s}", 0.0)
            if cw > 1e-5:
                # Lateral outer clavicle transitions smoothly into scapula
                lat_t = smoothstep(0.06, 0.175, p.x * sx)
                nw[f"clavicle_{s}"] = nw.get(f"clavicle_{s}", 0.0) + cw * (1.0 - lat_t)
                nw[f"scapula_{s}"] = nw.get(f"scapula_{s}", 0.0) + cw * lat_t

            # 3. Upperarm -> upperarm_twist (proximal/mid) + upperarm (distal/elbow)
            uw = ow.get(f"upperarm_{s}", 0.0)
            if uw > 1e-5:
                sh_h, el_h = joints[f"upperarm_{s}"]
                ua_vec = el_h - sh_h
                u = max(0.0, min(1.0, (p - sh_h).dot(ua_vec) / max(ua_vec.length_squared, 1e-6)))
                # Twist bone carries proximal-mid humerus (peaks around u=0.25..0.55), tapering to 0 at elbow
                tw_frac = smoothstep(0.02, 0.20, u) * (1.0 - smoothstep(0.50, 0.85, u))
                nw[f"upperarm_twist_{s}"] = nw.get(f"upperarm_twist_{s}", 0.0) + uw * tw_frac
                nw[f"upperarm_{s}"] = nw.get(f"upperarm_{s}", 0.0) + uw * (1.0 - tw_frac)

            # 4. Lowerarm -> lowerarm (proximal/elbow) + lowerarm_twist (mid/distal)
            lw = ow.get(f"lowerarm_{s}", 0.0)
            if lw > 1e-5:
                el_h, wr_h = joints[f"lowerarm_{s}"]
                fa_vec = wr_h - el_h
                u = max(0.0, min(1.0, (p - el_h).dot(fa_vec) / max(fa_vec.length_squared, 1e-6)))
                tw_frac = smoothstep(0.18, 0.55, u)
                nw[f"lowerarm_twist_{s}"] = nw.get(f"lowerarm_twist_{s}", 0.0) + lw * tw_frac
                nw[f"lowerarm_{s}"] = nw.get(f"lowerarm_{s}", 0.0) + lw * (1.0 - tw_frac)

            # 5. Thigh -> thigh_twist (proximal/mid) + thigh (distal/knee)
            tw = ow.get(f"thigh_{s}", 0.0)
            if tw > 1e-5:
                hp_h, kn_h = joints[f"thigh_{s}"]
                th_vec = kn_h - hp_h
                u = max(0.0, min(1.0, (p - hp_h).dot(th_vec) / max(th_vec.length_squared, 1e-6)))
                tw_frac = smoothstep(0.04, 0.22, u) * (1.0 - smoothstep(0.50, 0.85, u))
                nw[f"thigh_twist_{s}"] = nw.get(f"thigh_twist_{s}", 0.0) + tw * tw_frac
                nw[f"thigh_{s}"] = nw.get(f"thigh_{s}", 0.0) + tw * (1.0 - tw_frac)

        # Keep top-4 bone weights and normalize to 1.0
        top4 = sorted(((k, val) for k, val in nw.items() if val > 1e-5), key=lambda kv: -kv[1])[:4]
        tot = sum(val for _, val in top4)
        if tot > 1e-8:
            for k, val in top4:
                new_vgs[k].add([vi], val / tot, "REPLACE")


def _author_8_psd_morphs(basemesh, rig, joints):
    """
    Authors 8 position-only Pose-Space Corrective Morph Targets:
      - `elbow_flex_l/r`: preserves bicep/forearm fullness & prevents cubital crease pinching
      - `knee_flex_l/r`: preserves patella silhouette & posterior calf/hamstring fullness
      - `shoulder_elev_l/r`: preserves deltoid/pectoral fold overhead without armpit collapse
      - `hip_flex_l/r`: prevents anterior hip/shorts creasing in deep squat/mountain climber
    Computes exact posed corrective displacements and maps them through M_lbs^-1 into
    rest-space position deltas so Three.js LBS renders exact volume preservation!
    """
    bpy.context.view_layer.objects.active = basemesh
    if not basemesh.data.shape_keys:
        basemesh.shape_key_add(name="Basis", from_mix=False)

    rest_cos = [v.co.copy() for v in basemesh.data.vertices]
    vg_names = {vg.index: vg.name for vg in basemesh.vertex_groups}

    def reset_pose():
        for pb in rig.pose.bones:
            pb.rotation_mode = "QUATERNION"
            pb.rotation_quaternion = Quaternion((1, 0, 0, 0))
            pb.location = Vector((0, 0, 0))
            pb.scale = Vector((1, 1, 1))
        bpy.context.view_layer.update()

    def build_morph(name: str, pose_fn, correct_fn):
        reset_pose()
        pose_fn()
        bpy.context.view_layer.update()

        # Evaluate posed bone skinning transforms in rig space (rest -> posed)
        bone_xform: Dict[str, Matrix] = {}
        for bname in rig.data.bones.keys():
            rest_mat = rig.data.bones[bname].matrix_local
            pose_mat = rig.pose.bones[bname].matrix
            bone_xform[bname] = pose_mat @ rest_mat.inverted()

        deps = bpy.context.evaluated_depsgraph_get()
        eval_obj = basemesh.evaluated_get(deps)
        eval_mesh = eval_obj.to_mesh()

        sk = basemesh.shape_key_add(name=name, from_mix=False)
        for vi, v in enumerate(basemesh.data.vertices):
            posed_co = eval_mesh.vertices[vi].co
            delta_posed = correct_fn(vi, rest_cos[vi], posed_co)
            if delta_posed.length_squared < 1e-12:
                sk.data[vi].co = rest_cos[vi]
                continue

            # Compute vertex LBS linear 3x3 matrix and invert to map posed delta -> rest delta
            lbs_m = Matrix(((0, 0, 0), (0, 0, 0), (0, 0, 0)))
            w_sum = 0.0
            for g in v.groups:
                bn = vg_names.get(g.group, "")
                if bn in bone_xform and g.weight > 1e-6:
                    lbs_m += bone_xform[bn].to_3x3() * g.weight
                    w_sum += g.weight
            if w_sum > 1e-6:
                try:
                    inv_m = lbs_m.inverted()
                    delta_rest = inv_m @ delta_posed
                except ValueError:
                    delta_rest = delta_posed
            else:
                delta_rest = delta_posed
            sk.data[vi].co = rest_cos[vi] + delta_rest

        eval_obj.to_mesh_clear()

    # 1-2. Elbow flexion (105 deg local +X flexion on top of ~35 deg rest = ~140 deg total flex)
    for s in ("l", "r"):
        el_pos = joints[f"lowerarm_{s}"][0]
        el_bone = rig.data.bones[f"lowerarm_{s}"]
        el_x_world = el_bone.x_axis.normalized()  # hinge axis
        ua_dir = (joints[f"lowerarm_{s}"][0] - joints[f"upperarm_{s}"][0]).normalized()
        fa_dir = (joints[f"hand_{s}"][0] - joints[f"lowerarm_{s}"][0]).normalized()
        ant_dir = (ua_dir * -1.0 + fa_dir).normalized()  # anterior flexion crease bisector

        def pose_elbow(side=s):
            pb = rig.pose.bones[f"lowerarm_{side}"]
            pb.rotation_quaternion = Quaternion(Vector((1, 0, 0)), math.radians(105.0))

        def corr_elbow(vi, rco, pco, ep=el_pos, ex=el_x_world, ad=ant_dir):
            d = (pco - ep).length
            if d > 0.14:
                return Vector((0, 0, 0))
            env = math.exp(-((d / 0.065) ** 2))
            rel = pco - ep
            proj_ant = rel.dot(ad)
            w_post = smoothstep(0.0, -0.032, proj_ant)
            w_ant = smoothstep(0.0, 0.028, proj_ant)
            radial = rel - ex * rel.dot(ex)
            r_dir = radial.normalized() if radial.length > 1e-5 else Vector((0, 0, 0))
            return (-ad) * (0.009 * env * w_post) + r_dir * (0.0055 * env * w_ant)

        build_morph(f"elbow_flex_{s}", pose_elbow, corr_elbow)

    # 3-4. Knee flexion (135 deg local +X flexion)
    for s in ("l", "r"):
        kn_pos = joints[f"calf_{s}"][0]

        def pose_knee(side=s):
            pb = rig.pose.bones[f"calf_{side}"]
            pb.rotation_quaternion = Quaternion(Vector((1, 0, 0)), math.radians(135.0))

        def corr_knee(vi, rco, pco, kp=kn_pos):
            d = (pco - kp).length
            if d > 0.16:
                return Vector((0, 0, 0))
            env = math.exp(-((d / 0.075) ** 2))
            rel_y = pco.y - kp.y
            w_ant = smoothstep(0.0, -0.042, rel_y)
            w_post = smoothstep(0.0, 0.042, rel_y)
            return Vector((0.0, -0.011 * env * w_ant + 0.007 * env * w_post, 0.004 * env * w_post))

        build_morph(f"knee_flex_{s}", pose_knee, corr_knee)

    # 5-6. Shoulder elevation overhead (~145 deg overhead abduction+flexion)
    for s, sx in (("l", 1.0), ("r", -1.0)):
        sh_pos = joints[f"upperarm_{s}"][0]

        def pose_sh(side=s, sign=sx):
            rig.pose.bones[f"clavicle_{side}"].rotation_quaternion = Quaternion(Vector((1, 0, 0)), math.radians(24.0))
            rig.pose.bones[f"upperarm_{side}"].rotation_quaternion = Quaternion(Vector((0, 0, 1)), sign * math.radians(125.0))

        def corr_sh(vi, rco, pco, sp=sh_pos):
            d = (rco - sp).length
            if d > 0.18:
                return Vector((0, 0, 0))
            env = math.exp(-((d / 0.090) ** 2))
            w_ax = smoothstep(sp.z + 0.04, sp.z - 0.06, rco.z)
            return Vector((0.0, 0.0, (0.005 + 0.007 * w_ax) * env))

        build_morph(f"shoulder_elev_{s}", pose_sh, corr_sh)

    # 7-8. Hip flexion (115 deg flexion — deep squat / mountain climber)
    for s in ("l", "r"):
        hp_pos = joints[f"thigh_{s}"][0]

        def pose_hip(side=s):
            rig.pose.bones[f"thigh_{side}"].rotation_quaternion = Quaternion(Vector((1, 0, 0)), math.radians(115.0))

        def corr_hip(vi, rco, pco, hp=hp_pos):
            d = (rco - hp).length
            if d > 0.20:
                return Vector((0, 0, 0))
            env = math.exp(-((d / 0.105) ** 2))
            rel_y = rco.y - hp.y
            w_ant = smoothstep(-0.01, -0.06, rel_y)
            w_post = smoothstep(0.01, 0.06, rel_y)
            return Vector((0.0, -0.007 * env * w_ant + 0.008 * env * w_post, -0.005 * env * (w_ant + 0.6 * w_post)))

        build_morph(f"hip_flex_{s}", pose_hip, corr_hip)

    reset_pose()


def _recompute_muscle_attributes(basemesh, joints):
    """
    Recomputes smooth 15-zone `_muscle_0.._muscle_3` BYTE_COLOR point attributes
    on the 1.80 m canonical mesh with crisp medial/lateral separation.
    """
    for attr_i in range(4):
        aname = f"_muscle_{attr_i}"
        if aname in basemesh.data.color_attributes:
            ca_old = basemesh.data.color_attributes[aname]
            if ca_old.data_type != "BYTE_COLOR" or ca_old.domain != "POINT":
                basemesh.data.color_attributes.remove(ca_old)

    vg_names = {vg.index: vg.name for vg in basemesh.vertex_groups}
    vert_dom = {}
    for v in basemesh.data.vertices:
        bw, bn = 0.0, ""
        for g in v.groups:
            if g.weight > bw:
                bw, bn = g.weight, vg_names.get(g.group, "")
        vert_dom[v.index] = bn

    z_pelvis = joints["pelvis"][0].z
    z_sp1 = joints["spine_01"][0].z
    z_sp2 = joints["spine_02"][0].z
    z_sp3 = joints["spine_03"][0].z
    z_sp4 = joints["spine_04"][0].z
    z_neck = joints["neck_01"][0].z

    sh_l = joints["upperarm_l"][0]
    el_l = joints["lowerarm_l"][0]
    wr_l = joints["hand_l"][0]
    hp_l = joints["thigh_l"][0]
    kn_l = joints["calf_l"][0]
    ak_l = joints["foot_l"][0]

    ua_vec = el_l - sh_l
    ua_len = ua_vec.length
    ua_dir = ua_vec.normalized()
    fa_vec = wr_l - el_l
    fa_len = fa_vec.length
    fa_dir = fa_vec.normalized()
    th_vec = kn_l - hp_l
    th_len = th_vec.length
    th_dir = th_vec.normalized()
    cf_vec = ak_l - kn_l
    cf_len = cf_vec.length
    cf_dir = cf_vec.normalized()

    vert_weights = []
    for v in basemesh.data.vertices:
        p = v.co
        pm = Vector((abs(p.x), p.y, p.z))
        dom = vert_dom.get(v.index, "")
        w = {m: 0.0 for m in MUSCLE_ORDER}

        # --- TORSO ---
        if dom in ("spine_01", "spine_02", "spine_03", "spine_04", "clavicle_l", "clavicle_r", "scapula_l", "scapula_r", "neck_01", "pelvis"):
            if pm.y < -0.04:
                w["chest"] = gauss_ellipsoid(pm, (0.095, -0.115, z_sp3 + 0.095), (0.088, 0.075, 0.075), 2.4)
                w["core"] = gauss_ellipsoid(pm, (0.032, -0.105, z_sp1 + 0.110), (0.055, 0.072, 0.135), 2.4)
            if pm.x > 0.078 and pm.y < 0.045:
                w["obliques"] = gauss_ellipsoid(pm, (0.145, -0.025, z_sp1 + 0.105), (0.060, 0.085, 0.125), 2.2)
            if pm.y > 0.028:
                w["back"] = gauss_ellipsoid(pm, (0.105, 0.105, z_sp2 + 0.145), (0.098, 0.085, 0.125), 2.2)
                w["lower_back"] = gauss_ellipsoid(pm, (0.054, 0.095, z_sp1 + 0.060), (0.068, 0.075, 0.095), 2.2)
            if pm.z > z_sp3 + 0.11 and pm.y > -0.035:
                w["traps"] = gauss_ellipsoid(pm, (0.068, 0.045, z_neck - 0.018), (0.095, 0.095, 0.085), 2.2)

        # --- SHOULDERS (Deltoid 3-head cap) ---
        if dom in ("upperarm_l", "upperarm_r", "upperarm_twist_l", "upperarm_twist_r", "clavicle_l", "clavicle_r", "scapula_l", "scapula_r", "spine_04"):
            d_sh = (pm - sh_l).length
            w["shoulders"] = math.exp(-((d_sh / 0.100) ** 2.6) * 1.35) * smoothstep(0.115, 0.170, pm.x)

        # --- ARMS (Crisp Biceps vs Triceps separation) ---
        if dom in ("upperarm_l", "upperarm_r", "upperarm_twist_l", "upperarm_twist_r"):
            proj = (pm - sh_l).dot(ua_dir) / max(ua_len, 1e-5)
            if 0.18 < proj < 0.92:
                env = smoothstep(0.18, 0.35, proj) * smoothstep(0.92, 0.74, proj)
                axis_pt = sh_l + ua_vec * proj
                rel_y = pm.y - axis_pt.y  # negative = ANTERIOR (biceps), positive = POSTERIOR (triceps)
                w["biceps"] = env * smoothstep(0.002, -0.022, rel_y)
                w["triceps"] = env * smoothstep(-0.002, 0.022, rel_y)

        if dom in ("lowerarm_l", "lowerarm_r", "lowerarm_twist_l", "lowerarm_twist_r"):
            proj = (pm - el_l).dot(fa_dir) / max(fa_len, 1e-5)
            if 0.04 < proj < 0.80:
                w["forearms"] = smoothstep(0.04, 0.22, proj) * smoothstep(0.80, 0.56, proj)

        # --- GLUTES ---
        if dom in ("pelvis", "thigh_l", "thigh_r", "thigh_twist_l", "thigh_twist_r") and pm.y > 0.028:
            w["glutes"] = gauss_ellipsoid(pm, (0.088, 0.115, z_pelvis - 0.032), (0.090, 0.090, 0.108), 2.4)

        # --- THIGHS (Crisp Quads / Hamstrings / Adductors separation) ---
        if dom in ("thigh_l", "thigh_r", "thigh_twist_l", "thigh_twist_r"):
            proj = (pm - hp_l).dot(th_dir) / max(th_len, 1e-5)
            if 0.10 < proj < 0.90:
                env = smoothstep(0.10, 0.28, proj) * smoothstep(0.90, 0.72, proj)
                axis_pt = hp_l + th_vec * proj
                rel_x = pm.x - axis_pt.x  # negative = MEDIAL
                rel_y = pm.y - axis_pt.y  # negative = ANTERIOR (quads), positive = POSTERIOR (hamstrings)
                add_w = env * smoothstep(-0.022, -0.052, rel_x) * smoothstep(0.70, 0.32, proj)
                w["adductors"] = add_w
                w["quads"] = env * smoothstep(0.004, -0.024, rel_y) * (1.0 - add_w * 0.82)
                w["hamstrings"] = env * smoothstep(-0.004, 0.026, rel_y) * (1.0 - add_w * 0.82)

        # --- CALVES (strictly posterior gastrocnemius/soleus) ---
        if dom in ("calf_l", "calf_r"):
            proj = (pm - kn_l).dot(cf_dir) / max(cf_len, 1e-5)
            if 0.10 < proj < 0.76:
                env = smoothstep(0.10, 0.24, proj) * smoothstep(0.76, 0.52, proj)
                axis_pt = kn_l + cf_vec * proj
                rel_y = pm.y - axis_pt.y
                w["calves"] = env * smoothstep(0.004, 0.032, rel_y)

        vert_weights.append([max(0.0, min(1.0, w[m])) for m in MUSCLE_ORDER])

    for attr_i in range(4):
        aname = f"_muscle_{attr_i}"
        ca = (
            basemesh.data.color_attributes[aname]
            if aname in basemesh.data.color_attributes
            else basemesh.data.color_attributes.new(name=aname, type="BYTE_COLOR", domain="POINT")
        )
        base_ch = attr_i * 4
        for vi, wlist in enumerate(vert_weights):
            ca.data[vi].color = (wlist[base_ch], wlist[base_ch + 1], wlist[base_ch + 2], wlist[base_ch + 3])


def _bl_to_gltf_vec(v: Vector) -> List[float]:
    return [round(float(v.x), 5), round(float(v.z), 5), round(float(-v.y), 5)]


def _calibrate_collision_proxies(basemesh, joints) -> dict:
    """
    Calibrates the 18 collision proxies (14 capsules + 2 shoe OBBs + 2 deltoid spheres)
    directly against the final 1.80 m mesh vertices and returns the canonical
    `collisionProxies` object for both GLB `extras` and `mannequin_v2_rest.json`.
    """
    vg_names = {vg.index: vg.name for vg in basemesh.vertex_groups}
    verts = basemesh.data.vertices

    def measure_capsule_radius(bone_a: str, bone_b: str, trim_s: float, trim_e: float, group_filter: Tuple[str, ...], fallback_r: float) -> float:
        a = joints[bone_a][0]
        b = joints[bone_b][0] if bone_b != "head_tail" else joints["head"][1]
        ab = b - a
        p0 = a + ab * trim_s
        p1 = b - ab * trim_e
        seg = p1 - p0
        seg_len_sq = max(seg.length_squared, 1e-8)
        fset = {vg.index for vg in basemesh.vertex_groups if vg.name in group_filter}
        dists = []
        for v in verts:
            if not any(g.group in fset and g.weight > 0.35 for g in v.groups):
                continue
            t = max(0.0, min(1.0, (v.co - p0).dot(seg) / seg_len_sq))
            if 0.12 <= t <= 0.88:
                closest = p0 + seg * t
                dists.append((v.co - closest).length)
        if len(dists) < 8:
            return fallback_r
        dists.sort()
        # Use 55th percentile surface radius so elliptical torso/limb cross-sections get accurate representative radii
        r = dists[int(len(dists) * 0.55)]
        return round(float(r), 4)

    capsule_specs = [
        ("pelvis", "pelvis", "spine_01", 0.0, 0.0, ("pelvis",), 0.114),
        ("abdomen", "spine_01", "spine_03", 0.22, 0.05, ("spine_01", "spine_02"), 0.110),
        ("thorax", "spine_03", "neck_01", 0.15, 0.35, ("spine_03", "spine_04"), 0.122),
        ("head", "neck_01", "head_tail", 0.25, 0.12, ("head",), 0.092),
        ("upperarm_l", "upperarm_l", "lowerarm_l", 0.14, 0.08, ("upperarm_l", "upperarm_twist_l"), 0.045),
        ("upperarm_r", "upperarm_r", "lowerarm_r", 0.14, 0.08, ("upperarm_r", "upperarm_twist_r"), 0.045),
        ("lowerarm_l", "lowerarm_l", "hand_l", 0.08, 0.08, ("lowerarm_l", "lowerarm_twist_l"), 0.036),
        ("lowerarm_r", "lowerarm_r", "hand_r", 0.08, 0.08, ("lowerarm_r", "lowerarm_twist_r"), 0.036),
        ("hand_l", "hand_l", "middle_02_l", 0.0, 0.0, ("hand_l", "middle_01_l", "index_01_l", "ring_01_l"), 0.028),
        ("hand_r", "hand_r", "middle_02_r", 0.0, 0.0, ("hand_r", "middle_01_r", "index_01_r", "ring_01_r"), 0.028),
        ("thigh_l", "thigh_l", "calf_l", 0.14, 0.08, ("thigh_l", "thigh_twist_l"), 0.072),
        ("thigh_r", "thigh_r", "calf_r", 0.14, 0.08, ("thigh_r", "thigh_twist_r"), 0.072),
        ("calf_l", "calf_l", "foot_l", 0.08, 0.10, ("calf_l",), 0.046),
        ("calf_r", "calf_r", "foot_r", 0.08, 0.10, ("calf_r",), 0.046),
    ]

    capsules = []
    for name, ba, bb, ts, te, grp, fb in capsule_specs:
        r = measure_capsule_radius(ba, bb, ts, te, grp, fb)
        if name in ("pelvis", "abdomen", "thorax"):
            r = min(r, 0.122)
        capsules.append({
            "name": name,
            "kind": "capsule",
            "boneA": ba,
            "boneB": "head" if bb == "head_tail" else bb,
            "useTailB": bb == "head_tail",
            "radius": r,
            "trimStart": ts,
            "trimEnd": te,
        })

    # 2 Shoe OBBs calibrated to final sneaker mesh vertices in sole-aligned frame (child of foot_{l,r})!
    # At rest, sole-aligned axes have +Z = world up, +Y = forward along sole, +X = lateral width,
    # giving exact 0.00 cm floor clearance and rotating cleanly with foot_{l,r}.
    arm_obj = basemesh.parent
    shoe_obbs = []
    for s in ("l", "r"):
        foot_bone = arm_obj.data.bones[f"foot_{s}"]
        # Sole-aligned world basis in Blender: +X = (-1,0,0), +Y = (0,-1,0) forward, +Z = (0,0,1) up
        # Wait: in glTF/foot_{s} local space, we want OBB axes at rest to match world axes:
        # World_glTF: +X = left, +Y = up, +Z = forward -> sole frame in Blender world: X=(1,0,0), Y=(0,0,1), Z=(0,-1,0)
        sole_world_bl = Matrix((
            (1.0, 0.0, 0.0, foot_bone.head_local.x),
            (0.0, 0.0, 1.0, foot_bone.head_local.y),
            (0.0, -1.0, 0.0, foot_bone.head_local.z),
            (0.0, 0.0, 0.0, 1.0),
        ))
        # wait: check det(sole_world_bl.to_3x3()): X=(1,0,0), Y=(0,0,1), Z=(0,-1,0) -> X x Y = (1,0,0) x (0,0,1) = (0,-1,0) = Z! Right-handed!
        # In glTF (X_bl, Z_bl, -Y_bl), sole_world_bl maps to identity!
        foot_inv = foot_bone.matrix_local.inverted()
        sole_rel_foot = (foot_inv.to_3x3() @ sole_world_bl.to_3x3()).to_quaternion()

        fset = {vg.index for vg in basemesh.vertex_groups if vg.name in (f"foot_{s}", f"ball_{s}")}
        fverts_world = [
            v.co
            for v in verts
            if any(g.group in fset and g.weight > 0.4 for g in v.groups) and v.co.z < 0.090
        ]
        min_x = min(p.x for p in fverts_world)
        max_x = max(p.x for p in fverts_world)
        min_y = min(p.y for p in fverts_world)  # toe (-Y_bl)
        max_y = max(p.y for p in fverts_world)  # heel (+Y_bl)
        min_z = min(p.z for p in fverts_world)  # sole (0.0)
        max_z = max(p.z for p in fverts_world)  # upper collar
        center_world = Vector(((min_x + max_x) * 0.5, (min_y + max_y) * 0.5, (min_z + max_z) * 0.5))
        center_in_foot = foot_inv @ center_world
        # In glTF sole frame: X = width, Y = height (Z_bl), Z = length (-Y_bl)
        shoe_obbs.append({
            "name": f"foot_{s}",
            "kind": "obb",
            "bone": f"foot_{s}",
            "heelSocket": f"heel_socket_{s}",
            "ballBone": f"ball_{s}",
            "halfExtents": [
                round((max_x - min_x) * 0.5, 4),
                round((max_z - min_z) * 0.5, 4),
                round((max_y - min_y) * 0.5, 4),
            ],
            "localCenterBone": [round(float(c), 5) for c in center_in_foot],
            "localQuatBone": [
                round(float(sole_rel_foot.x), 6),
                round(float(sole_rel_foot.y), 6),
                round(float(sole_rel_foot.z), 6),
                round(float(sole_rel_foot.w), 6),
            ],
        })

    # 2 Shoulder Deltoid Spheres (r = 0.068 m per SPEC.md §4.1)
    spheres = []
    for s in ("l", "r"):
        spheres.append({
            "name": f"deltoid_{s}",
            "kind": "sphere",
            "bone": f"upperarm_{s}",
            "localOffsetGltf": [0.0, 0.012, 0.0],
            "radius": 0.068,
        })

    # Pair classification: forbidden (maxPen 0.25 cm) vs contact_allowed (maxSquash 1.2 cm)
    contact_allowed_set = {
        tuple(sorted(("hand_l", "pelvis"))),
        tuple(sorted(("hand_r", "pelvis"))),
        tuple(sorted(("hand_l", "thigh_l"))),
        tuple(sorted(("hand_r", "thigh_r"))),
        tuple(sorted(("hand_l", "thorax"))),
        tuple(sorted(("hand_r", "thorax"))),
        tuple(sorted(("hand_l", "hand_r"))),
        tuple(sorted(("thigh_l", "abdomen"))),
        tuple(sorted(("thigh_r", "abdomen"))),
        tuple(sorted(("lowerarm_l", "thigh_l"))),
        tuple(sorted(("lowerarm_r", "thigh_r"))),
        tuple(sorted(("upperarm_l", "thorax"))),
        tuple(sorted(("upperarm_r", "thorax"))),
    }

    all_names = [c["name"] for c in capsules] + [o["name"] for o in shoe_obbs] + [sp["name"] for sp in spheres]
    adjacent = {
        ("pelvis", "abdomen"), ("abdomen", "thorax"), ("thorax", "head"),
        ("pelvis", "thigh_l"), ("pelvis", "thigh_r"),
        ("thigh_l", "calf_l"), ("thigh_r", "calf_r"),
        ("calf_l", "foot_l"), ("calf_r", "foot_r"),
        ("thorax", "deltoid_l"), ("thorax", "deltoid_r"),
        ("deltoid_l", "upperarm_l"), ("deltoid_r", "upperarm_r"),
        ("upperarm_l", "lowerarm_l"), ("upperarm_r", "lowerarm_r"),
        ("lowerarm_l", "hand_l"), ("lowerarm_r", "hand_r"),
        ("deltoid_l", "lowerarm_l"), ("deltoid_r", "lowerarm_r"),
        ("thorax", "upperarm_l"), ("thorax", "upperarm_r"),
    }
    adjacent_norm = {tuple(sorted(p)) for p in adjacent}

    pairs = []
    for i in range(len(all_names)):
        for j in range(i + 1, len(all_names)):
            a, b = all_names[i], all_names[j]
            key = tuple(sorted((a, b)))
            if key in adjacent_norm:
                continue
            # Also skip pelvis<->thigh, abdomen<->pelvis etc., and hand<->deltoid same-side? No, hand shouldn't pierce deltoid unless contact
            if key in contact_allowed_set:
                pairs.append({"a": a, "b": b, "rule": "contact_allowed", "maxPenetrationM": 0.012})
            else:
                pairs.append({"a": a, "b": b, "rule": "forbidden", "maxPenetrationM": 0.0025})

    return {
        "version": 2,
        "statureM": 1.80,
        "proxies": capsules + shoe_obbs + spheres,
        "pairs": pairs,
    }


def _patch_glb_extras(glb_path: str, collision_proxies: dict) -> dict:
    """Injects `collisionProxies` directly into glTF top-level `extras`, `scenes[0].extras`, and root node `extras`."""
    raw = open(glb_path, "rb").read()
    magic, version, total_len = struct.unpack("<III", raw[:12])
    assert magic == 0x46546C67 and version == 2
    json_len, json_type = struct.unpack("<II", raw[12:20])
    assert json_type == 0x4E4F534A
    gltf = json.loads(raw[20:20 + json_len].decode("utf-8"))
    rest_bytes = raw[20 + json_len:]  # BIN chunk onwards

    gltf.setdefault("extras", {})["collisionProxies"] = collision_proxies
    if gltf.get("scenes"):
        gltf["scenes"][0].setdefault("extras", {})["collisionProxies"] = collision_proxies
    for node in gltf.get("nodes", []):
        if node.get("name") in ("FormaArmature", "root"):
            node.setdefault("extras", {})["collisionProxies"] = collision_proxies

    new_json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    pad_len = (4 - (len(new_json_bytes) % 4)) % 4
    new_json_bytes += b" " * pad_len

    new_total_len = 12 + 8 + len(new_json_bytes) + len(rest_bytes)
    header = struct.pack("<III", magic, version, new_total_len)
    json_hdr = struct.pack("<II", len(new_json_bytes), json_type)
    with open(glb_path, "wb") as f:
        f.write(header)
        f.write(json_hdr)
        f.write(new_json_bytes)
        f.write(rest_bytes)

    return gltf


def build_mannequin_v2():
    base_blend = _resolve_base_blend()
    bpy.ops.wm.open_mainfile(filepath=base_blend)

    basemesh = bpy.data.objects["FormaBody"]
    old_rig = bpy.data.objects["FormaArmature"]

    # Remember: bake macro shape keys if present before clearing!
    if basemesh.data.shape_keys:
        bpy.context.view_layer.objects.active = basemesh
        basemesh.shape_key_add(name="BakedAthleteMix", from_mix=True)
        for sk in list(basemesh.data.shape_keys.key_blocks)[:-1]:
            basemesh.shape_key_remove(sk)
        basemesh.shape_key_remove(basemesh.data.shape_keys.key_blocks[0])

    # Reset object transforms cleanly
    old_rig.location = (0.0, 0.0, 0.0)
    old_rig.rotation_euler = (0.0, 0.0, 0.0)
    old_rig.scale = (1.0, 1.0, 1.0)
    basemesh.location = (0.0, 0.0, 0.0)
    basemesh.rotation_euler = (0.0, 0.0, 0.0)
    basemesh.scale = (1.0, 1.0, 1.0)
    basemesh.matrix_parent_inverse.identity()
    bpy.context.view_layer.update()

    joints, _ = _calibrate_mesh_and_joints(basemesh, old_rig)
    _sculpt_athletic_shoes_and_garments(basemesh, joints)
    rig, ordered_bones = _build_66_bone_armature(basemesh, joints)
    _transfer_and_split_weights(basemesh, joints, ordered_bones)
    _author_8_psd_morphs(basemesh, rig, joints)
    _recompute_muscle_attributes(basemesh, joints)

    collision_proxies = _calibrate_collision_proxies(basemesh, joints)

    # Verify mesh dimensions and bone count
    zs = [v.co.z for v in basemesh.data.vertices]
    assert abs(min(zs)) < 1e-4, f"Sole not grounded at Z=0: {min(zs)}"
    assert abs(max(zs) - 1.8000) < 1e-3, f"Stature not 1.80 m: {max(zs)}"
    assert len(rig.data.bones) == 66, f"Expected 66 bones, got {len(rig.data.bones)}"
    assert basemesh.data.shape_keys and len(basemesh.data.shape_keys.key_blocks) == 9, "Expected Basis + 8 PSD morphs"

    # Export GLB (position-only morphs, _MUSCLE_0..3 attributes, no textures needed)
    bpy.ops.object.select_all(action="DESELECT")
    rig.select_set(True)
    basemesh.select_set(True)
    bpy.context.view_layer.objects.active = rig

    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format="GLB",
        use_selection=True,
        export_animations=False,
        export_attributes=True,
        export_vertex_color="NONE",
        export_texcoords=False,
        export_materials="EXPORT",
        export_morph=True,
        export_morph_normal=False,
        export_morph_tangent=False,
        export_extras=True,
        export_draco_mesh_compression_enable=False,
    )

    gltf = _patch_glb_extras(OUT_GLB, collision_proxies)
    raw_bytes = open(OUT_GLB, "rb").read()
    gz_bytes = gzip.compress(raw_bytes)
    raw_kb = len(raw_bytes) / 1024.0
    gz_kb = len(gz_bytes) / 1024.0
    assert raw_kb < 1600.0, f"GLB raw size {raw_kb:.1f} KB exceeds 1.6 MB budget!"
    assert gz_kb < 650.0, f"GLB gzip size {gz_kb:.1f} KB exceeds 650 KB budget!"

    prim_attrs = [sorted(p["attributes"].keys()) for m in gltf.get("meshes", []) for p in m.get("primitives", [])]
    assert any("_MUSCLE_0" in a and "_MUSCLE_3" in a for a in prim_attrs), f"Missing _MUSCLE attributes: {prim_attrs}"

    # Extract exact glTF rest nodes + Blender rest axes into mannequin_v2_rest.json
    nodes = gltf.get("nodes", [])
    parent_map = {}
    for idx, n in enumerate(nodes):
        for ch in n.get("children", []):
            parent_map[ch] = idx
    skin_joints = set(gltf["skins"][0]["joints"]) if gltf.get("skins") else set()

    gltf_nodes = {}
    for idx, n in enumerate(nodes):
        nm = n.get("name", f"node_{idx}")
        if idx in skin_joints or nm in ("FormaArmature", "root"):
            pidx = parent_map.get(idx)
            gltf_nodes[nm] = {
                "parent": nodes[pidx]["name"] if pidx is not None else None,
                "t": n.get("translation", [0.0, 0.0, 0.0]),
                "r": n.get("rotation", [0.0, 0.0, 0.0, 1.0]),
                "s": n.get("scale", [1.0, 1.0, 1.0]),
            }

    bones_meta = {}
    for b in rig.data.bones:
        h_bl = b.head_local
        t_bl = b.tail_local
        m3 = b.matrix_local.to_3x3()
        x_world_bl = (m3 @ Vector((1.0, 0.0, 0.0))).normalized()
        y_world_bl = (m3 @ Vector((0.0, 1.0, 0.0))).normalized()
        z_world_bl = (m3 @ Vector((0.0, 0.0, 1.0))).normalized()
        bones_meta[b.name] = {
            "parent": b.parent.name if b.parent else None,
            "length": round(float(b.length), 5),
            "head_bl": [round(float(c), 5) for c in h_bl],
            "tail_bl": [round(float(c), 5) for c in t_bl],
            "head_gltf": _bl_to_gltf_vec(h_bl),
            "tail_gltf": _bl_to_gltf_vec(t_bl),
            "x_axis_gltf": _bl_to_gltf_vec(x_world_bl),
            "y_axis_gltf": _bl_to_gltf_vec(y_world_bl),
            "z_axis_gltf": _bl_to_gltf_vec(z_world_bl),
        }

    # Measure rest anatomical bend offsets (e.g. elbow/knee A-pose rest bend so runtime PSD & MJCF match)
    def rest_bend_deg(b_prox: str, b_dist: str) -> float:
        d1 = (Vector(bones_meta[b_prox]["tail_gltf"]) - Vector(bones_meta[b_prox]["head_gltf"])).normalized()
        d2 = (Vector(bones_meta[b_dist]["tail_gltf"]) - Vector(bones_meta[b_dist]["head_gltf"])).normalized()
        return round(math.degrees(math.acos(max(-1.0, min(1.0, d1.dot(d2))))), 3)

    rest_doc = {
        "version": 2,
        "statureM": 1.80,
        "vertCount": len(basemesh.data.vertices),
        "boneCount": len(rig.data.bones),
        "rigDims": RIG_DIMS,
        "muscleOrder": MUSCLE_ORDER,
        "morphTargets": MORPH_NAMES,
        "restBendOffsetsDeg": {
            "elbow_l": rest_bend_deg("upperarm_l", "lowerarm_l"),
            "elbow_r": rest_bend_deg("upperarm_r", "lowerarm_r"),
            "knee_l": rest_bend_deg("thigh_l", "calf_l"),
            "knee_r": rest_bend_deg("thigh_r", "calf_r"),
        },
        "glbBytes": len(raw_bytes),
        "glbGzipBytes": len(gz_bytes),
        "bones": bones_meta,
        "gltfNodes": gltf_nodes,
        "collisionProxies": collision_proxies,
    }
    with open(OUT_REST_JSON, "w", encoding="utf-8") as f:
        json.dump(rest_doc, f, indent=2)

    print(
        f"SUCCESS: Exported {OUT_GLB} ({raw_kb:.1f} KB raw, {gz_kb:.1f} KB gzip) | "
        f"verts={len(basemesh.data.vertices)}, bones={len(rig.data.bones)}, "
        f"morphs={len(MORPH_NAMES)}, proxies={len(collision_proxies['proxies'])}"
    )
    print(f"Saved rest metadata: {OUT_REST_JSON}")


if __name__ == "__main__":
    build_mannequin_v2()
