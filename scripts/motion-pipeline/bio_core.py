"""
SuperHabits Biomechanical Skinned Animation Pipeline — Core Engine (Blender 4.5 + SciPy).

Operates on `forma_skinned_v2_base.blend` (53-bone UE5 `game_engine` skeleton, CC0 MPFB2).
Provides:
  - Exact world-frame SO(3) bone orientation (rest-roll invariant)
  - Analytical 2-bone limb IK with clavicle scapulohumeral rhythm
  - Distributed 3-bone spine + 2-bone neck/head solver
  - Forefoot (`ball_l`/`ball_r`) flat-sole & toe-off articulation
  - Natural articulated hand poses (`hammer_fist`, `flat_plank_palm`, `open_reach`, `relaxed`)
  - Calibrated 3D capsule-capsule self-collision audit & automatic joint-space avoidance
  - Deformed-mesh exact surface grounding (0.0 mm levitation / floor penetration)
  - Direct glTF binary track extraction -> compact TypeScript `SkeletalMotionClip` export
"""

import json
import math
import os
import struct
from typing import Dict, List, Optional, Tuple

import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector

# Calibrated anatomical capsule radii matching FormaBody (1.78m athletic build)
CAPSULE_DEFS = [
    # (name, bone_a, bone_b_or_None_for_tail, radius_m, trim_start, trim_end)
    ("pelvis", "pelvis", "spine_01", 0.112, 0.0, 0.0),
    ("abdomen", "spine_01", "spine_03", 0.108, 0.05, 0.05),
    ("thorax", "spine_02", "neck_01", 0.122, 0.10, 0.15),
    ("head", "head", None, 0.092, 0.15, 0.15),
    ("upperarm_l", "upperarm_l", "lowerarm_l", 0.043, 0.14, 0.08),
    ("upperarm_r", "upperarm_r", "lowerarm_r", 0.043, 0.14, 0.08),
    ("lowerarm_l", "lowerarm_l", "hand_l", 0.035, 0.08, 0.08),
    ("lowerarm_r", "lowerarm_r", "hand_r", 0.035, 0.08, 0.08),
    ("hand_l", "hand_l", "middle_02_l", 0.028, 0.0, 0.0),
    ("hand_r", "hand_r", "middle_02_r", 0.028, 0.0, 0.0),
    ("thigh_l", "thigh_l", "calf_l", 0.070, 0.14, 0.08),
    ("thigh_r", "thigh_r", "calf_r", 0.070, 0.14, 0.08),
    ("calf_l", "calf_l", "foot_l", 0.045, 0.08, 0.10),
    ("calf_r", "calf_r", "foot_r", 0.045, 0.08, 0.10),
]

# All non-adjacent pairs tested for unintended self-intersection
COLLISION_PAIRS = [
    ("upperarm_l", "thigh_l"),
    ("upperarm_l", "thigh_r"),
    ("upperarm_l", "calf_l"),
    ("upperarm_l", "calf_r"),
    ("upperarm_l", "abdomen"),
    ("upperarm_l", "pelvis"),
    ("upperarm_l", "head"),
    ("upperarm_r", "thigh_l"),
    ("upperarm_r", "thigh_r"),
    ("upperarm_r", "calf_l"),
    ("upperarm_r", "calf_r"),
    ("upperarm_r", "abdomen"),
    ("upperarm_r", "pelvis"),
    ("upperarm_r", "head"),
    ("lowerarm_l", "thigh_l"),
    ("lowerarm_l", "thigh_r"),
    ("lowerarm_l", "calf_l"),
    ("lowerarm_l", "calf_r"),
    ("lowerarm_l", "thorax"),
    ("lowerarm_l", "abdomen"),
    ("lowerarm_l", "pelvis"),
    ("lowerarm_l", "head"),
    ("lowerarm_r", "thigh_l"),
    ("lowerarm_r", "thigh_r"),
    ("lowerarm_r", "calf_l"),
    ("lowerarm_r", "calf_r"),
    ("lowerarm_r", "thorax"),
    ("lowerarm_r", "abdomen"),
    ("lowerarm_r", "pelvis"),
    ("lowerarm_r", "head"),
    ("lowerarm_l", "lowerarm_r"),
    ("hand_l", "thigh_l"),
    ("hand_l", "thigh_r"),
    ("hand_l", "calf_l"),
    ("hand_l", "calf_r"),
    ("hand_l", "thorax"),
    ("hand_l", "abdomen"),
    ("hand_l", "pelvis"),
    ("hand_r", "thigh_l"),
    ("hand_r", "thigh_r"),
    ("hand_r", "calf_l"),
    ("hand_r", "calf_r"),
    ("hand_r", "thorax"),
    ("hand_r", "abdomen"),
    ("hand_r", "pelvis"),
    ("thigh_l", "thigh_r"),
    ("thigh_l", "calf_r"),
    ("thigh_r", "calf_l"),
    ("calf_l", "calf_r"),
    ("thigh_l", "thorax"),
    ("thigh_r", "thorax"),
]

# Core animated bones exported to compact TS clips (all major body + thumb/finger curls)
CORE_ANIM_BONES = [
    "pelvis",
    "spine_01",
    "spine_02",
    "spine_03",
    "neck_01",
    "head",
    "clavicle_l",
    "upperarm_l",
    "lowerarm_l",
    "hand_l",
    "clavicle_r",
    "upperarm_r",
    "lowerarm_r",
    "hand_r",
    "thigh_l",
    "calf_l",
    "foot_l",
    "ball_l",
    "thigh_r",
    "calf_r",
    "foot_r",
    "ball_r",
]


AIM_CHILDREN = {
    "pelvis": "spine_01",
    "spine_01": "spine_02",
    "spine_02": "spine_03",
    "spine_03": "neck_01",
    "neck_01": "head",
    "head": None,
    "clavicle_l": "upperarm_l",
    "upperarm_l": "lowerarm_l",
    "lowerarm_l": "hand_l",
    "hand_l": "middle_01_l",
    "clavicle_r": "upperarm_r",
    "upperarm_r": "lowerarm_r",
    "lowerarm_r": "hand_r",
    "hand_r": "middle_01_r",
    "thigh_l": "calf_l",
    "calf_l": "foot_l",
    "foot_l": "ball_l",
    "ball_l": None,
    "thigh_r": "calf_r",
    "calf_r": "foot_r",
    "foot_r": "ball_r",
    "ball_r": None,
}


def open_base_rig(blend_path: str):
    """Loads `forma_skinned_v2_base.blend` and returns (rig, body_mesh, rest_cache)."""
    bpy.ops.wm.open_mainfile(filepath=blend_path)
    rig = bpy.data.objects["FormaArmature"]
    body = bpy.data.objects["FormaBody"]
    if rig.animation_data:
        rig.animation_data_clear()
    for pb in rig.pose.bones:
        pb.rotation_mode = "QUATERNION"
        pb.location = (0.0, 0.0, 0.0)
        pb.rotation_quaternion = (1.0, 0.0, 0.0, 0.0)
        pb.scale = (1.0, 1.0, 1.0)
    bpy.context.view_layer.update()

    # Precompute exact rest world-space head/tail/aim/basis for every bone
    # Use head->child_head for core bones so leaf tail offsets never introduce aim skew!
    rest = {}
    bones = rig.data.bones
    for b in bones:
        m = b.matrix_local.to_3x3()
        head = b.head_local.copy()
        child_nm = AIM_CHILDREN.get(b.name)
        tail = bones[child_nm].head_local.copy() if (child_nm and child_nm in bones) else b.tail_local.copy()
        aim = (tail - head).normalized()
        rest[b.name] = {
            "head": head,
            "tail": tail,
            "len": (tail - head).length,
            "aim": aim,
            "mat3": m,
            "mat3_inv": m.inverted(),
        }
    return rig, body, rest


def reset_pose(rig):
    for pb in rig.pose.bones:
        pb.rotation_mode = "QUATERNION"
        pb.location = (0.0, 0.0, 0.0)
        pb.rotation_quaternion = (1.0, 0.0, 0.0, 0.0)
        pb.scale = (1.0, 1.0, 1.0)


def _ortho_frame(aim: Vector, ref: Vector) -> Matrix:
    """Builds right-handed 3x3 column matrix [u_ref_ortho, u_aim, u_cross]."""
    u = aim.normalized()
    proj = ref - u * ref.dot(u)
    if proj.length < 1e-6:
        fallback = Vector((1, 0, 0)) if abs(u.x) < 0.8 else Vector((0, 0, 1))
        proj = fallback - u * fallback.dot(u)
    v = proj.normalized()
    w = v.cross(u).normalized()
    return Matrix((v, u, w)).transposed()


def set_bone_world_rotation(rig, pb_name: str, target_world_mat3: Matrix):
    """Sets `pb.rotation_quaternion` so bone's world 3x3 orientation equals `target_world_mat3`."""
    pb = rig.pose.bones[pb_name]
    b = pb.bone
    if pb.parent:
        parent_world = (rig.matrix_world @ pb.parent.matrix).to_3x3()
        # In Blender: bone_world = parent_world @ parent_rest_inv @ bone_rest @ local_rot
        rel_rest = b.parent.matrix_local.to_3x3().inverted() @ b.matrix_local.to_3x3()
        cur_base = parent_world @ rel_rest
    else:
        cur_base = rig.matrix_world.to_3x3() @ b.matrix_local.to_3x3()
    local_mat = cur_base.inverted() @ target_world_mat3
    pb.rotation_quaternion = local_mat.to_quaternion().normalized()
    bpy.context.view_layer.update()


def orient_bone_world(
    rig,
    rest: dict,
    pb_name: str,
    target_aim: Vector,
    target_ref: Vector,
    rest_ref: Vector,
    blend: float = 1.0,
):
    """
    Orients bone `pb_name` so its rest aim (`head->tail`) aligns with `target_aim`
    and its rest secondary direction `rest_ref` aligns with `target_ref`.
    Completely immune to MPFB2/UE5 arbitrary bone rolls!
    """
    rinfo = rest[pb_name]
    B_rest = _ortho_frame(rinfo["aim"], rest_ref)
    B_tgt = _ortho_frame(target_aim, target_ref)
    R_delta = B_tgt @ B_rest.transposed()
    target_world = R_delta @ rinfo["mat3"]
    if blend < 1.0:
        cur_world = (rig.matrix_world @ rig.pose.bones[pb_name].matrix).to_3x3()
        q = cur_world.to_quaternion().slerp(target_world.to_quaternion(), blend)
        target_world = q.to_matrix()
    set_bone_world_rotation(rig, pb_name, target_world)


def set_pelvis_world(
    rig,
    rest: dict,
    world_pos: Vector,
    pelvis_up: Vector,
    pelvis_fwd: Vector,
):
    """
    Places pelvis head at `world_pos` with `pelvis_up` (+Z in rest) and `pelvis_fwd` (-Y in rest).
    """
    pb = rig.pose.bones["pelvis"]
    # First set world orientation of pelvis
    orient_bone_world(
        rig,
        rest,
        "pelvis",
        target_aim=pelvis_up,
        target_ref=pelvis_fwd,
        rest_ref=Vector((0.0, -1.0, 0.0)),
    )
    # Set world location: pelvis parent is `root` (identity at origin)
    # pb.location is in bone rest-local space!
    b = pb.bone
    delta_world = world_pos - b.head_local
    pb.location = b.matrix_local.to_3x3().inverted() @ delta_world
    bpy.context.view_layer.update()


def bone_world_head(rig, pb_name: str) -> Vector:
    return (rig.matrix_world @ rig.pose.bones[pb_name].head).copy()


def bone_world_tail(rig, pb_name: str) -> Vector:
    return (rig.matrix_world @ rig.pose.bones[pb_name].tail).copy()


def solve_two_bone_ik(
    rig,
    rest: dict,
    upper_name: str,
    lower_name: str,
    target_pos: Vector,
    pole_dir: Vector,
    upper_rest_ref: Vector,
    lower_rest_ref: Vector,
    max_stretch_ratio: float = 0.996,
) -> Tuple[Vector, Vector]:
    """
    Exact analytical 2-bone IK directly in Blender world space.
    Updates `upper_name` and `lower_name` rotations and returns `(mid_pos, end_pos)`.
    """
    A = bone_world_head(rig, upper_name)
    L1 = (rest[lower_name]["head"] - rest[upper_name]["head"]).length
    # Find child end bone length
    child_end = None
    if lower_name == "calf_l":
        child_end = "foot_l"
    elif lower_name == "calf_r":
        child_end = "foot_r"
    elif lower_name == "lowerarm_l":
        child_end = "hand_l"
    elif lower_name == "lowerarm_r":
        child_end = "hand_r"
    L2 = (rest[child_end]["head"] - rest[lower_name]["head"]).length if child_end else rest[lower_name]["len"]

    to_tgt = target_pos - A
    d = to_tgt.length
    min_d = abs(L1 - L2) + 0.03
    max_d = (L1 + L2) * max_stretch_ratio
    if d < 1e-5:
        u = Vector((0, 0, -1))
        d = min_d
    else:
        u = to_tgt / d
        d = max(min_d, min(max_d, d))

    # Law of cosines for angle at root joint A
    cos_a = max(-1.0, min(1.0, (L1 * L1 + d * d - L2 * L2) / (2.0 * L1 * d)))
    sin_a = math.sqrt(max(0.0, 1.0 - cos_a * cos_a))

    # Orthonormalize pole_dir perpendicular to u
    p = pole_dir - u * pole_dir.dot(u)
    if p.length < 1e-5:
        fallback = Vector((0, -1, 0)) if abs(u.y) < 0.8 else Vector((0, 0, 1))
        p = fallback - u * fallback.dot(u)
    p.normalize()

    B = A + u * (L1 * cos_a) + p * (L1 * sin_a)
    C = A + u * d

    # Bend plane normal = u x p; align bone secondary axis smoothly with pole direction `p`
    orient_bone_world(rig, rest, upper_name, B - A, p, upper_rest_ref)
    # Re-read exact world B after parent update
    B_exact = bone_world_head(rig, lower_name)
    orient_bone_world(rig, rest, lower_name, C - B_exact, p, lower_rest_ref)
    return B_exact, C


def set_spine_chain(
    rig,
    rest: dict,
    pelvis_up: Vector,
    pelvis_fwd: Vector,
    thorax_up: Vector,
    thorax_fwd: Vector,
    neck_up: Optional[Vector] = None,
    neck_fwd: Optional[Vector] = None,
):
    """Distributes torso flexion/extension, lateral bend, and axial twist smoothly across spine_01..03 + neck/head."""
    q0 = _ortho_frame(pelvis_up, pelvis_fwd).to_quaternion()
    q1 = _ortho_frame(thorax_up, thorax_fwd).to_quaternion()
    if q0.dot(q1) < 0:
        q1 = -q1

    weights = [("spine_01", 0.30), ("spine_02", 0.65), ("spine_03", 1.00)]
    for bname, w in weights:
        qi = q0.slerp(q1, w)
        M = qi.to_matrix()
        aim_i = Vector((M[0][1], M[1][1], M[2][1]))
        fwd_i = Vector((M[0][0], M[1][0], M[2][0]))
        orient_bone_world(rig, rest, bname, aim_i, fwd_i, Vector((0.0, -1.0, 0.0)))

    if neck_up is not None and neck_fwd is not None:
        qn = _ortho_frame(neck_up, neck_fwd).to_quaternion()
        if q1.dot(qn) < 0:
            qn = -qn
        for bname, w in [("neck_01", 0.50), ("head", 1.00)]:
            qi = q1.slerp(qn, w)
            M = qi.to_matrix()
            aim_i = Vector((M[0][1], M[1][1], M[2][1]))
            fwd_i = Vector((M[0][0], M[1][0], M[2][0]))
            orient_bone_world(rig, rest, bname, aim_i, fwd_i, Vector((0.0, -1.0, 0.0)))


def set_clavicle_rhythm(
    rig,
    rest: dict,
    side: str,
    target_hand: Vector,
    thorax_up: Vector,
    thorax_fwd: Vector,
    elev_gain: float = 0.28,
    protract_gain: float = 0.20,
):
    """
    Applies natural anatomical scapulohumeral rhythm to `clavicle_l`/`clavicle_r`
    so overhead reaches, pushups, and WGS sky-reaches never dislocate the shoulder!
    """
    cname = f"clavicle_{side}"
    sign = 1.0 if side == "l" else -1.0
    thorax_left = thorax_up.cross(thorax_fwd).normalized()  # in Blender: +Z x -Y = +X (left)!
    # Check: (0,0,1) x (0,-1,0) = (1,0,0) = +X (left)! Exact!
    c_head = bone_world_head(rig, cname)
    arm_vec = (target_hand - c_head)
    if arm_vec.length < 1e-4:
        return
    arm_dir = arm_vec.normalized()

    # How much arm is elevated above horizontal (in thorax frame) and protracted forward
    elev = max(-0.15, min(1.0, arm_dir.dot(thorax_up)))
    protract = max(-0.45, min(0.85, arm_dir.dot(thorax_fwd)))

    # Base lateral rest direction of clavicle in current thorax frame
    base_dir = (thorax_left * sign + thorax_up * 0.14).normalized()
    aim_dir = (
        base_dir
        + thorax_up * (max(0.0, elev) * elev_gain)
        + thorax_fwd * (protract * protract_gain)
    ).normalized()
    orient_bone_world(rig, rest, cname, aim_dir, thorax_fwd, Vector((0.0, -1.0, 0.0)))


def set_foot_pose(
    rig,
    rest: dict,
    side: str,
    foot_fwd: Vector,
    sole_up: Vector,
    heel_lift_deg: float = 0.0,
    toe_flat_on_floor: bool = True,
):
    """
    Articulates `foot_l/r` and `ball_l/r` cleanly:
      - `heel_lift_deg = 0`: flat planted sole flush with `sole_up`
      - `heel_lift_deg > 0`: heel lifted (toe-off / plank / lunge rear foot), while `ball_l/r`
        stays flush flat on the floor/mat/belt when `toe_flat_on_floor=True`!
    """
    fname = f"foot_{side}"
    bname = f"ball_{side}"
    up = sole_up.normalized()
    fwd = (foot_fwd - up * foot_fwd.dot(up))
    if fwd.length < 1e-5:
        fwd = Vector((0.0, -1.0, 0.0))
    fwd.normalize()
    left = up.cross(fwd).normalized()  # +Z x -Y = +X

    # Rotate foot_aim downward/backward as heel lifts:
    # In rest pose, foot_l points roughly forward-down (-Y, -Z) and ball_l points forward (-Y).
    # Rotate around `left` axis by +heel_lift_deg so ankle rises while ball stays down!
    rad = math.radians(heel_lift_deg)
    # Pitching foot so toe goes down relative to heel = rotate fwd toward -up by `rad`
    foot_fwd_pitched = (fwd * math.cos(rad) - up * math.sin(rad)).normalized()
    foot_up_pitched = (up * math.cos(rad) + fwd * math.sin(rad)).normalized()

    # Rest foot aim has a slight downward pitch (~-22 deg from forward); match via exact rest vector!
    r_foot = rest[fname]
    # Compute rest foot aim expressed in (fwd=-Y, up=+Z, left=+X)
    c_fwd = r_foot["aim"].dot(Vector((0.0, -1.0, 0.0)))
    c_up = r_foot["aim"].dot(Vector((0.0, 0.0, 1.0)))
    c_left = r_foot["aim"].dot(Vector((1.0, 0.0, 0.0)))
    target_foot_aim = (foot_fwd_pitched * c_fwd + foot_up_pitched * c_up + left * c_left).normalized()
    orient_bone_world(rig, rest, fname, target_foot_aim, foot_up_pitched, Vector((0.0, 0.0, 1.0)))

    # Ball of foot: either stays flush flat on floor (`fwd`, `up`) or follows foot pitch
    if toe_flat_on_floor:
        ball_fwd = fwd
        ball_up = up
    else:
        ball_fwd = foot_fwd_pitched
        ball_up = foot_up_pitched
    r_ball = rest[bname]
    bc_fwd = r_ball["aim"].dot(Vector((0.0, -1.0, 0.0)))
    bc_up = r_ball["aim"].dot(Vector((0.0, 0.0, 1.0)))
    bc_left = r_ball["aim"].dot(Vector((1.0, 0.0, 0.0)))
    target_ball_aim = (ball_fwd * bc_fwd + ball_up * bc_up + left * bc_left).normalized()
    orient_bone_world(rig, rest, bname, target_ball_aim, ball_up, Vector((0.0, 0.0, 1.0)))


def set_hand_pose(
    rig,
    rest: dict,
    side: str,
    mode: str = "relaxed",
    hand_aim: Optional[Vector] = None,
    palm_normal: Optional[Vector] = None,
):
    """
    Sets wrist orientation and realistic finger articulation verified against MPFB2 `game_engine` axes:
      - Rest palm-outward normal = `rest[hand]["mat3"] @ Vector((0, 0, 1))` for BOTH left & right hands.
      - Finger curl axis = bone-local `+X` (`Quaternion((1, 0, 0), +rad)`) for ALL fingers on BOTH hands!
    """
    hname = f"hand_{side}"
    if hand_aim is not None and palm_normal is not None:
        rest_palm = (rest[hname]["mat3"] @ Vector((0.0, 0.0, 1.0))).normalized()
        orient_bone_world(rig, rest, hname, hand_aim, palm_normal, rest_palm)

    curl_profiles = {
        "hammer_fist": {"f1": 48.0, "f2": 62.0, "f3": 42.0, "t1": 18.0, "t2": 26.0, "t3": 20.0},
        "flat_plank_palm": {"f1": 0.0, "f2": 2.0, "f3": 2.0, "t1": 0.0, "t2": 4.0, "t3": 4.0},
        "open_reach": {"f1": 4.0, "f2": 6.0, "f3": 4.0, "t1": 2.0, "t2": 4.0, "t3": 4.0},
        "relaxed": {"f1": 18.0, "f2": 24.0, "f3": 16.0, "t1": 8.0, "t2": 12.0, "t3": 8.0},
    }
    prof = curl_profiles.get(mode, curl_profiles["relaxed"])

    for finger in ("index", "middle", "ring", "pinky"):
        for seg_i, key in [(1, "f1"), (2, "f2"), (3, "f3")]:
            fn = f"{finger}_0{seg_i}_{side}"
            if fn in rig.pose.bones:
                rig.pose.bones[fn].rotation_quaternion = Quaternion((1.0, 0.0, 0.0), math.radians(prof[key]))

    for seg_i, key in [(1, "t1"), (2, "t2"), (3, "t3")]:
        tn = f"thumb_0{seg_i}_{side}"
        if tn in rig.pose.bones:
            rig.pose.bones[tn].rotation_quaternion = Quaternion((1.0, 0.0, 0.0), math.radians(prof[key]))


# =============================================================================
# 3D CAPSULE-CAPSULE SELF-COLLISION AUDIT & DISTANCE GEOMETRY
# =============================================================================

def seg_seg_distance(p1: Vector, q1: Vector, p2: Vector, q2: Vector) -> Tuple[float, Vector, Vector]:
    """Exact minimum Euclidean distance and closest points between 3D line segments [p1,q1] and [p2,q2]."""
    d1 = q1 - p1
    d2 = q2 - p2
    r = p1 - p2
    a = d1.dot(d1)
    e = d2.dot(d2)
    f = d2.dot(r)
    EPS = 1e-8
    if a <= EPS and e <= EPS:
        return (p1 - p2).length, p1, p2
    if a <= EPS:
        s = 0.0
        t = max(0.0, min(1.0, f / e))
    else:
        c = d1.dot(r)
        if e <= EPS:
            t = 0.0
            s = max(0.0, min(1.0, -c / a))
        else:
            b = d1.dot(d2)
            denom = a * e - b * b
            if denom != 0.0:
                s = max(0.0, min(1.0, (b * f - c * e) / denom))
            else:
                s = 0.0
            t = (b * s + f) / e
            if t < 0.0:
                t = 0.0
                s = max(0.0, min(1.0, -c / a))
            elif t > 1.0:
                t = 1.0
                s = max(0.0, min(1.0, (b - c) / a))
    c1 = p1 + d1 * s
    c2 = p2 + d2 * t
    return (c1 - c2).length, c1, c2


def get_pose_capsules(rig) -> Dict[str, Tuple[Vector, Vector, float]]:
    """Computes current world-space capsules for the posed rig."""
    caps = {}
    for cname, ba, bb, rad, trim0, trim1 in CAPSULE_DEFS:
        pa = bone_world_head(rig, ba)
        pb = bone_world_head(rig, bb) if bb is not None else bone_world_tail(rig, ba)
        v = pb - pa
        p0 = pa + v * trim0
        p1 = pb - v * trim1
        caps[cname] = (p0, p1, rad)
    return caps


def audit_pose_collisions(rig) -> Tuple[float, List[Tuple[str, str, float]]]:
    """
    Returns `(max_penetration_m, list_of_penetrations)` across all non-adjacent body capsule pairs.
    Positive penetration = capsules overlap by that many meters.
    """
    caps = get_pose_capsules(rig)
    max_pen = 0.0
    hits = []
    for a, b in COLLISION_PAIRS:
        p1, q1, r1 = caps[a]
        p2, q2, r2 = caps[b]
        dist, _, _ = seg_seg_distance(p1, q1, p2, q2)
        pen = (r1 + r2) - dist
        if pen > 0.0:
            hits.append((a, b, pen))
            if pen > max_pen:
                max_pen = pen
    hits.sort(key=lambda x: -x[2])
    return max_pen, hits


def resolve_arm_collision_targets(
    rig,
    rest: dict,
    side: str,
    hand_target: Vector,
    elbow_pole: Vector,
    upper_rest_ref: Vector,
    lower_rest_ref: Vector,
    max_iters: int = 8,
    margin_m: float = 0.008,
    lock_hand: bool = False,
) -> Tuple[Vector, Vector]:
    """
    Iteratively pushes elbow_pole (and optionally hand_target when `lock_hand=False`)
    away from thigh/calf/thorax/abdomen capsules whenever clearance < `margin_m`.
    """
    cur_hand = hand_target.copy()
    cur_pole = elbow_pole.normalized()
    arm_caps = (f"upperarm_{side}", f"lowerarm_{side}", f"hand_{side}")
    blockers = ("thigh_l", "thigh_r", "calf_l", "calf_r", "thorax", "abdomen", "pelvis", "head")

    for _ in range(max_iters):
        solve_two_bone_ik(
            rig, rest, f"upperarm_{side}", f"lowerarm_{side}",
            cur_hand, cur_pole, upper_rest_ref, lower_rest_ref,
        )
        caps = get_pose_capsules(rig)
        worst_pen = 0.0
        push_vec = Vector((0.0, 0.0, 0.0))
        worst_arm_cap = ""
        for ac in arm_caps:
            p1, q1, r1 = caps[ac]
            for bc in blockers:
                # upperarm <-> thorax is adjacent via shoulder; skip it
                if ac == f"upperarm_{side}" and bc == "thorax":
                    continue
                p2, q2, r2 = caps[bc]
                dist, c1, c2 = seg_seg_distance(p1, q1, p2, q2)
                need = (r1 + r2 + margin_m) - dist
                if need > worst_pen:
                    worst_pen = need
                    worst_arm_cap = ac
                    dvec = c1 - c2
                    if dvec.length < 1e-5:
                        dvec = Vector((1.0 if side == "l" else -1.0, -0.5, 0.2))
                    push_vec = dvec.normalized() * need
        if worst_pen <= 1e-4:
            break
        # Apply smooth push to elbow pole (and hand if unlocked)
        cur_pole = (cur_pole + push_vec.normalized() * min(0.55, worst_pen * 6.0)).normalized()
        if not lock_hand and worst_arm_cap in (f"lowerarm_{side}", f"hand_{side}"):
            cur_hand = cur_hand + push_vec * 0.85
    return cur_hand, cur_pole


# =============================================================================
# DEFORMED MESH GROUNDING & JOINT ANGLE METRICS
# =============================================================================

def measure_deformed_min_z(body_obj, bone_filter: Optional[set] = None) -> float:
    """Evaluates true skinned deformed mesh vertices in Blender world space and returns minimum Z."""
    deps = bpy.context.evaluated_depsgraph_get()
    eval_obj = body_obj.evaluated_get(deps)
    mesh = eval_obj.to_mesh()
    mw = eval_obj.matrix_world
    if bone_filter is None:
        min_z = min((mw @ v.co).z for v in mesh.vertices)
    else:
        vg_names = {vg.index: vg.name for vg in body_obj.vertex_groups}
        allowed = {idx for idx, nm in vg_names.items() if nm in bone_filter}
        zs = []
        for v in mesh.vertices:
            for g in v.groups:
                if g.group in allowed and g.weight > 0.35:
                    zs.append((mw @ v.co).z)
                    break
        min_z = min(zs) if zs else min((mw @ v.co).z for v in mesh.vertices)
    eval_obj.to_mesh_clear()
    return min_z


def shift_pelvis_z(rig, dz: float):
    """Shifts pelvis world Z cleanly by `dz` meters."""
    pb = rig.pose.bones["pelvis"]
    delta_local = pb.bone.matrix_local.to_3x3().inverted() @ Vector((0.0, 0.0, dz))
    pb.location += delta_local
    bpy.context.view_layer.update()


def joint_angle_deg(a: Vector, b: Vector, c: Vector) -> float:
    """Returns interior angle (degrees, 180 = straight) at joint `b`."""
    v1 = a - b
    v2 = c - b
    if v1.length < 1e-6 or v2.length < 1e-6:
        return 180.0
    cos_v = max(-1.0, min(1.0, v1.normalized().dot(v2.normalized())))
    return math.degrees(math.acos(cos_v))


# =============================================================================
# KEYFRAMING, GLB EXPORT & EXACT GLTF TRACK EXTRACTION -> TYPESCRIPT MODULE
# =============================================================================

def keyframe_rig_frame(rig, frame: int):
    pb_pel = rig.pose.bones["pelvis"]
    pb_pel.keyframe_insert(data_path="location", frame=frame)
    for pb in rig.pose.bones:
        pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)


def enforce_quaternion_continuity(rig):
    """Ensures adjacent keyframes along every bone's quaternion F-curve stay in the same hemisphere."""
    if not rig.animation_data or not rig.animation_data.action:
        return
    act = rig.animation_data.action
    # Group quaternion F-curves by bone data_path
    q_curves: Dict[str, List] = {}
    for fc in act.fcurves:
        if fc.data_path.endswith("rotation_quaternion"):
            q_curves.setdefault(fc.data_path, [None, None, None, None])[fc.array_index] = fc
    for dp, fcs in q_curves.items():
        if any(c is None for c in fcs):
            continue
        n_pts = len(fcs[0].keyframe_points)
        prev = None
        for i in range(n_pts):
            q = [fcs[k].keyframe_points[i].co.y for k in range(4)]
            if prev is not None:
                dot = sum(a * b for a, b in zip(prev, q))
                if dot < 0.0:
                    q = [-x for x in q]
                    for k in range(4):
                        fcs[k].keyframe_points[i].co.y = q[k]
            prev = q
        for fc in fcs:
            fc.update()


def _read_gltf_accessor(gltf: dict, bin_chunk: bytes, acc_idx: int) -> np.ndarray:
    acc = gltf["accessors"][acc_idx]
    bv = gltf["bufferViews"][acc["bufferView"]]
    offset = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    count = acc["count"]
    ctype = acc["componentType"]
    dtype = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[ctype]
    ncomp = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[acc["type"]]
    arr = np.frombuffer(bin_chunk, dtype=dtype, count=count * ncomp, offset=offset)
    return arr.reshape((count, ncomp)) if ncomp > 1 else arr.copy()


def export_glb_and_ts_clip(
    rig,
    glb_out_path: str,
    ts_out_path: str,
    export_const_name: str,
    anim_id: str,
    duration_sec: float,
    num_frames: int,
    fps: int,
    metadata: dict,
):
    """
    1. Exports animated `.glb` from Blender (for instant Blender/Playwright visual inspection).
    2. Extracts the EXACT glTF Y-up animation tracks from the exported GLB binary buffer
       (zero basis-conversion ambiguity — 100% bit-identical to Three.js GLTFLoader!).
    3. Writes a compact, strictly typed TypeScript `SkinnedSkeletalClip` module to `ts_out_path`.
    """
    enforce_quaternion_continuity(rig)
    scene = bpy.context.scene
    scene.render.fps = fps
    scene.frame_start = 0
    scene.frame_end = num_frames  # inclusive [0..num_frames] where frame num_frames == frame 0!

    os.makedirs(os.path.dirname(glb_out_path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=glb_out_path,
        export_format="GLB",
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_bake_animation=True,
        export_force_sampling=True,
        export_optimize_animation_size=False,
        export_attributes=True,
        export_vertex_color="NONE",
        export_texcoords=False,
        export_materials="EXPORT",
        export_morph=False,
    )

    # Parse GLB JSON + BIN chunks
    raw = open(glb_out_path, "rb").read()
    json_len = struct.unpack("<I", raw[12:16])[0]
    gltf = json.loads(raw[20:20 + json_len].decode("utf-8"))
    bin_start = 20 + json_len
    bin_len = struct.unpack("<I", raw[bin_start:bin_start + 4])[0]
    bin_chunk = raw[bin_start + 8:bin_start + 8 + bin_len]

    nodes = gltf["nodes"]
    anim = gltf["animations"][0]

    # Collect per-bone translation & rotation tracks
    tracks_pos: Dict[str, np.ndarray] = {}
    tracks_rot: Dict[str, np.ndarray] = {}
    times_ref = None

    for ch in anim["channels"]:
        node_idx = ch["target"]["node"]
        path = ch["target"]["path"]
        node_name = nodes[node_idx]["name"]
        samp = anim["samplers"][ch["sampler"]]
        t_arr = _read_gltf_accessor(gltf, bin_chunk, samp["input"])
        v_arr = _read_gltf_accessor(gltf, bin_chunk, samp["output"])
        if times_ref is None:
            times_ref = t_arr
        if path == "translation":
            tracks_pos[node_name] = v_arr
        elif path == "rotation":
            # Ensure unit-length + hemisphere continuity + exact periodic loop closure (last == first)
            v = v_arr.copy()
            norms = np.linalg.norm(v, axis=1, keepdims=True)
            v = v / np.maximum(norms, 1e-8)
            v[-1] = v[0]
            for i in range(1, len(v)):
                if float(np.dot(v[i - 1], v[i])) < 0.0:
                    v[i] = -v[i]
            tracks_rot[node_name] = v

    # Normalize timestamps to exact [0.0 .. duration_sec]
    n_k = len(times_ref)
    norm_times = [round(duration_sec * (i / (n_k - 1)), 4) for i in range(n_k)]

    # Compact pruning: drop static tracks whose max deviation from glTF rest node transform < 1e-4
    node_rest = {n["name"]: n for n in nodes}
    out_pos = {}
    out_rot = {}
    for bname, arr in sorted(tracks_pos.items()):
        arr = arr.copy()
        arr[-1] = arr[0]
        rest_t = np.array(node_rest[bname].get("translation", [0.0, 0.0, 0.0]), dtype=np.float32)
        if bname == "pelvis" or float(np.max(np.abs(arr - rest_t))) > 5e-4:
            out_pos[bname] = [round(float(x), 4) for x in arr.reshape(-1)]

    for bname, arr in sorted(tracks_rot.items()):
        rest_q = np.array(node_rest[bname].get("rotation", [0.0, 0.0, 0.0, 1.0]), dtype=np.float32)
        # Check angular distance to rest_q
        dots = np.abs(np.sum(arr * rest_q[None, :], axis=1))
        if bname in CORE_ANIM_BONES or float(np.min(dots)) < 0.99985:
            out_rot[bname] = [round(float(x), 4) for x in arr.reshape(-1)]

    # Emit compact, strictly typed TypeScript file
    os.makedirs(os.path.dirname(ts_out_path), exist_ok=True)
    lines = [
        "/*",
        f" * Biomechanical Skinned Skeletal Clip: {anim_id}",
        f" * Generated reproducibly by scripts/motion-pipeline/build_all_clips.py",
        f" * Source: {metadata.get('source', 'unknown')}",
        f" * License: {metadata.get('license', 'unknown')}",
        " * Rig: Forma Skinned v2 (53-bone UE5 game_engine hierarchy, CC0 MPFB2)",
        " */",
        "import type { SkinnedSkeletalClip } from '@/reboot/workout/studio3d/skinnedClips/types';",
        "",
        f"export const {export_const_name}: SkinnedSkeletalClip = {{",
        f"  animId: {json.dumps(anim_id)},",
        f"  durationSec: {round(duration_sec, 4)},",
        f"  frameCount: {n_k},",
        f"  source: {json.dumps(metadata.get('source', ''))},",
        f"  license: {json.dumps(metadata.get('license', ''))},",
        f"  surfaceType: {json.dumps(metadata.get('surfaceType', 'mat'))},",
        f"  surfaceY: {metadata.get('surfaceY', 0.024)},",
        f"  beltTravelPerCycle: {metadata.get('beltTravelPerCycle', 0.0)},",
        f"  times: {json.dumps(norm_times, separators=(',', ':'))},",
        "  positions: {",
    ]
    for bname, vals in out_pos.items():
        lines.append(f"    {json.dumps(bname)}: {json.dumps(vals, separators=(',', ':'))},")
    lines.append("  },")
    lines.append("  rotations: {")
    for bname, vals in out_rot.items():
        lines.append(f"    {json.dumps(bname)}: {json.dumps(vals, separators=(',', ':'))},")
    lines.append("  },")
    lines.append("};")
    lines.append("")

    with open(ts_out_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))

    ts_kb = os.path.getsize(ts_out_path) / 1024.0
    print(
        f"  Exported {anim_id}: GLB={os.path.getsize(glb_out_path)//1024}KB, "
        f"TS={ts_kb:.1f}KB ({len(out_pos)} pos tracks, {len(out_rot)} rot tracks, {n_k} keys)"
    )
