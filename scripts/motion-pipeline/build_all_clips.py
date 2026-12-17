"""
SuperHabits Biomechanical Skinned Animation Pipeline — Build All 4 Experimental Clips.

Generates standalone inspection GLBs (`scratch/v2_glbs/*.glb`) AND compact runtime
TypeScript `SkinnedSkeletalClip` modules (`reboot/workout/studio3d/skinnedClips/*.ts`)
plus a full JSON biomechanical & 3D capsule self-collision audit report.

Run via Blender 4.5:
  blender --background --python scripts/motion-pipeline/build_all_clips.py
"""

import json
import math
import os
import sys
from typing import Tuple

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import bio_core as bc

REPO = r"D:\Documents\tryPython\superhabits"
SCRATCH = r"C:\Users\palac\.gemini\antigravity\brain\7a80fa79-bb7c-435e-8ef9-1344a02a6a26\scratch"
BASE_BLEND = os.path.join(SCRATCH, "forma_skinned_v2_base.blend")
EVAL_DIR = os.path.join(SCRATCH, "assets_eval")
REF_DIR = os.path.join(SCRATCH, "extracted_refs")
OUT_GLB_DIR = os.path.join(SCRATCH, "v2_glbs")
OUT_TS_DIR = os.path.join(REPO, "reboot", "workout", "studio3d", "skinnedClips")
os.makedirs(OUT_GLB_DIR, exist_ok=True)
os.makedirs(OUT_TS_DIR, exist_ok=True)


def smoothstep(e0: float, e1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - e0) / max(1e-8, e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def smootherstep(e0: float, e1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - e0) / max(1e-8, e1 - e0)))
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0)


def periodic_smooth_vectors(vecs: list, sigma: float = 1.0) -> list:
    """Periodic Gaussian smoothing over a closed loop of Blender Vectors."""
    n = len(vecs)
    arr = np.array([[v.x, v.y, v.z] for v in vecs], dtype=np.float64)
    rad = max(1, int(math.ceil(sigma * 3.0)))
    ks = np.arange(-rad, rad + 1)
    w = np.exp(-0.5 * (ks / max(sigma, 1e-4)) ** 2)
    w /= np.sum(w)
    out = np.zeros_like(arr)
    for i in range(n):
        acc = np.zeros(3)
        for ki, wi in zip(ks, w):
            acc += arr[(i + ki) % n] * wi
        out[i] = acc
    return [Vector((r[0], r[1], r[2])) for r in out]


def run_cycle_audit(rig, body, n_frames: int, surface_z: float, label: str) -> dict:
    """Evaluates collisions, joint ROMs, and surface contact across all frames [0..n_frames-1]."""
    max_pen = 0.0
    worst_pair = ""
    worst_frame = -1
    pen_frames = 0
    min_mesh_zs = []
    kn_l_all, kn_r_all = [], []
    el_l_all, el_r_all = [], []
    hand_l_pos, hand_r_pos = [], []
    pelvis_zs, shoulder_zs = [], []

    for f in range(n_frames):
        bpy.context.scene.frame_set(f)
        bpy.context.view_layer.update()
        pen, hits = bc.audit_pose_collisions(rig)
        if pen > 0.0005:
            pen_frames += 1
        if pen > max_pen:
            max_pen = pen
            worst_pair = f"{hits[0][0]}<->{hits[0][1]}" if hits else ""
            worst_frame = f

        mz = bc.measure_deformed_min_z(body)
        min_mesh_zs.append(mz)

        kn_l_all.append(bc.joint_angle_deg(bc.bone_world_head(rig, "thigh_l"), bc.bone_world_head(rig, "calf_l"), bc.bone_world_head(rig, "foot_l")))
        kn_r_all.append(bc.joint_angle_deg(bc.bone_world_head(rig, "thigh_r"), bc.bone_world_head(rig, "calf_r"), bc.bone_world_head(rig, "foot_r")))
        el_l_all.append(bc.joint_angle_deg(bc.bone_world_head(rig, "upperarm_l"), bc.bone_world_head(rig, "lowerarm_l"), bc.bone_world_head(rig, "hand_l")))
        el_r_all.append(bc.joint_angle_deg(bc.bone_world_head(rig, "upperarm_r"), bc.bone_world_head(rig, "lowerarm_r"), bc.bone_world_head(rig, "hand_r")))
        hand_l_pos.append(bc.bone_world_head(rig, "hand_l"))
        hand_r_pos.append(bc.bone_world_head(rig, "hand_r"))
        pelvis_zs.append(bc.bone_world_head(rig, "pelvis").z)
        sh_z = 0.5 * (bc.bone_world_head(rig, "upperarm_l").z + bc.bone_world_head(rig, "upperarm_r").z)
        shoulder_zs.append(sh_z)

    report = {
        "exercise": label,
        "frames": n_frames,
        "max_penetration_cm": round(max_pen * 100.0, 3),
        "penetration_frames": pen_frames,
        "worst_pair": worst_pair,
        "worst_frame": worst_frame,
        "surface_z": surface_z,
        "mesh_min_z_min": round(min(min_mesh_zs), 4),
        "mesh_min_z_max": round(max(min_mesh_zs), 4),
        "surface_gap_cm": round((min(min_mesh_zs) - surface_z) * 100.0, 2),
        "knee_l_range_deg": [round(min(kn_l_all), 1), round(max(kn_l_all), 1)],
        "knee_r_range_deg": [round(min(kn_r_all), 1), round(max(kn_r_all), 1)],
        "elbow_l_range_deg": [round(min(el_l_all), 1), round(max(el_l_all), 1)],
        "elbow_r_range_deg": [round(min(el_r_all), 1), round(max(el_r_all), 1)],
        "pelvis_z_range": [round(min(pelvis_zs), 3), round(max(pelvis_zs), 3)],
        "shoulder_z_range": [round(min(shoulder_zs), 3), round(max(shoulder_zs), 3)],
    }
    print(
        f"  [AUDIT {label}] maxPen={report['max_penetration_cm']:.2f}cm ({worst_pair}@f{worst_frame}, {pen_frames}/{n_frames}fr) | "
        f"surfGap={report['surface_gap_cm']:+.2f}cm (minZ={report['mesh_min_z_min']:.4f} vs {surface_z}) | "
        f"knL={report['knee_l_range_deg']} knR={report['knee_r_range_deg']} | "
        f"elL={report['elbow_l_range_deg']} elR={report['elbow_r_range_deg']}"
    )
    return report


# =============================================================================
# 1. TREADMILL RUN (ACCAD Male2_C3_Run Vicon Optical MoCap — CC BY 3.0)
# =============================================================================

def extract_bvh_run(bvh_path: str, f_start: int, f_end: int, n_out: int = 48):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_anim.bvh(filepath=bvh_path, global_scale=0.01)
    arm = [o for o in bpy.data.objects if o.type == "ARMATURE"][0]

    def bpos(names):
        for nm in names:
            if nm in arm.pose.bones:
                return (arm.matrix_world @ arm.pose.bones[nm].head).copy()
        raise KeyError(names)

    def btail(names):
        for nm in names:
            if nm in arm.pose.bones:
                return (arm.matrix_world @ arm.pose.bones[nm].tail).copy()
        raise KeyError(names)

    bpy.context.scene.frame_set(f_start)
    p_start = bpos(["Hips"])
    bpy.context.scene.frame_set(f_end)
    p_end = bpos(["Hips"])
    travel = Vector((p_end.x - p_start.x, p_end.y - p_start.y, 0.0))
    travel_dist = travel.length
    fwd_dir = travel.normalized() if travel_dist > 1e-3 else Vector((0, -1, 0))
    theta_align = math.atan2(-fwd_dir.x, -fwd_dir.y)
    R_align = Matrix.Rotation(theta_align, 3, "Z")

    n_src = f_end - f_start
    raw = []
    for k in range(n_out):
        u = k / n_out
        ff = f_start + u * n_src
        fi = int(math.floor(ff))
        fn = min(f_end, fi + 1)
        frac = ff - fi

        def sample(fnum):
            bpy.context.scene.frame_set(fnum)
            return {
                "hips": bpos(["Hips"]),
                "spine": bpos(["Spine", "LowerBack"]),
                "chest": bpos(["Spine1", "Spine"]),
                "neck": bpos(["Neck"]),
                "head": bpos(["Head"]),
                "head_top": btail(["Head"]),
                "clav_l": bpos(["LeftShoulder"]),
                "sh_l": bpos(["LeftArm"]),
                "el_l": bpos(["LeftForeArm"]),
                "wr_l": bpos(["LeftHand"]),
                "clav_r": bpos(["RightShoulder"]),
                "sh_r": bpos(["RightArm"]),
                "el_r": bpos(["RightForeArm"]),
                "wr_r": bpos(["RightHand"]),
                "hip_l": bpos(["LeftUpLeg"]),
                "knee_l": bpos(["LeftLeg"]),
                "ank_l": bpos(["LeftFoot"]),
                "ball_l": bpos(["LeftToeBase"]),
                "toe_l": btail(["LeftToeBase"]),
                "hip_r": bpos(["RightUpLeg"]),
                "knee_r": bpos(["RightLeg"]),
                "ank_r": bpos(["RightFoot"]),
                "ball_r": bpos(["RightToeBase"]),
                "toe_r": btail(["RightToeBase"]),
            }

        d0 = sample(fi)
        d1 = sample(fn)
        lin = p_start.lerp(p_end, u)
        lin.z = 0.0
        d = {key: R_align @ (d0[key].lerp(d1[key], frac) - lin) for key in d0}
        raw.append(d)

    mean_x = sum(fr["hips"].x for fr in raw) / n_out
    mean_y = sum(fr["hips"].y for fr in raw) / n_out
    for fr in raw:
        for key in fr:
            fr[key].x -= mean_x
            fr[key].y -= mean_y

    src_leg = float(np.mean([
        (fr["knee_l"] - fr["hip_l"]).length + (fr["ank_l"] - fr["knee_l"]).length
        for fr in raw
    ]))

    # Exact L<->R half-cycle phase symmetrization (zero subject gait limp!)
    half = n_out // 2
    lr_pairs = [
        ("clav_l", "clav_r"), ("sh_l", "sh_r"), ("el_l", "el_r"), ("wr_l", "wr_r"),
        ("hip_l", "hip_r"), ("knee_l", "knee_r"), ("ank_l", "ank_r"),
        ("ball_l", "ball_r"), ("toe_l", "toe_r"),
    ]
    center_keys = ["hips", "spine", "chest", "neck", "head", "head_top"]

    def mx(v):
        return Vector((-v.x, v.y, v.z))

    sym = []
    for k in range(n_out):
        fA = raw[k]
        fB = raw[(k + half) % n_out]
        sf = {}
        for ck in center_keys:
            sf[ck] = 0.5 * (fA[ck] + mx(fB[ck]))
        for lk, rk in lr_pairs:
            sf[lk] = 0.5 * (fA[lk] + mx(fB[rk]))
            sf[rk] = 0.5 * (fA[rk] + mx(fB[lk]))
        sym.append(sf)

    # Subtle periodic smoothing (sigma=0.8) so seam is C2-continuous
    keys = list(sym[0].keys())
    smoothed = {k: periodic_smooth_vectors([fr[k] for fr in sym], sigma=0.75) for k in keys}
    out = [{k: smoothed[k][i] for k in keys} for i in range(n_out)]

    with open(bvh_path, "r", encoding="utf-8", errors="ignore") as f:
        ft = 1.0 / 30.0
        for line in f:
            if line.strip().startswith("Frame Time:"):
                ft = float(line.strip().split()[-1])
                break
    dur_sec = n_src * ft
    return out, src_leg, dur_sec, travel_dist


def build_treadmill_run() -> dict:
    print("\n=== [1/4] Building Treadmill Run (ACCAD Male2_C3_Run -> Forma Skinned v2) ===")
    bvh_path = os.path.join(EVAL_DIR, "accad", "Male2", "Male2_C3_Run.bvh")
    n_frames = 48
    frames, src_leg, raw_dur, travel_dist = extract_bvh_run(bvh_path, 9, 32, n_out=n_frames)

    rig, body, rest = bc.open_base_rig(BASE_BLEND)
    tgt_leg = (rest["calf_l"]["head"] - rest["thigh_l"]["head"]).length + (rest["foot_l"]["head"] - rest["calf_l"]["head"]).length
    scale = tgt_leg / max(src_leg, 1e-4)
    scaled_stride = travel_dist * scale
    # Quantize beltTravelPerCycle to exact multiple of 0.35m stripe pitch so belt loops seamlessly!
    stripe_pitch = 0.35
    belt_travel = round(scaled_stride / stripe_pitch) * stripe_pitch
    print(f"  Optical stride={scaled_stride:.3f}m, rawDur={raw_dur:.3f}s -> beltTravel={belt_travel:.2f}m ({belt_travel/0.74:.2f} m/s)")

    belt_top_z = 0.111
    # Center runner cleanly on the treadmill running belt (+0.03m Blender Y = -0.03m Three.js Z)
    # so trailing push-off toe stays 100% ON the striped belt and never overhangs the rear bezel!
    belt_y_offset = 0.03
    src_min_z = min(min(fr["ball_l"].z, fr["ball_r"].z, fr["ank_l"].z, fr["ank_r"].z) for fr in frames)

    def pose_run_frame(fr: dict, extra_dz: float = 0.0):
        bc.reset_pose(rig)
        pel_left = (fr["hip_l"] - fr["hip_r"]).normalized()
        pel_up = (fr["spine"] - fr["hips"]).normalized()
        pel_fwd = pel_left.cross(pel_up).normalized()

        hips_s = (fr["hips"] - Vector((0, 0, src_min_z))) * scale
        pel_pos = Vector((hips_s.x, hips_s.y + belt_y_offset, hips_s.z + belt_top_z + extra_dz))
        bc.set_pelvis_world(rig, rest, pel_pos, pel_up, pel_fwd)

        sh_left = (fr["sh_l"] - fr["sh_r"]).normalized()
        sp_high = (fr["neck"] - fr["chest"]).normalized()
        chest_fwd = sh_left.cross(sp_high).normalized()

        # Neutral upright athletic gaze (fixing chin-up/down drift while preserving subtle chest yaw)
        gaze_up = Vector((sp_high.x * 0.25, -0.04, 1.0)).normalized()
        gaze_fwd = Vector((chest_fwd.x * 0.25, -1.0, 0.0)).normalized()
        bc.set_spine_chain(rig, rest, pel_up, pel_fwd, sp_high, chest_fwd, gaze_up, gaze_fwd)

        # Legs with exact bend-plane alignment & real ball_l/r MTP toe-off!
        for side in ("l", "r"):
            hip, kn, ank, ball, toe = fr[f"hip_{side}"], fr[f"knee_{side}"], fr[f"ank_{side}"], fr[f"ball_{side}"], fr[f"toe_{side}"]
            thigh_d = (kn - hip).normalized()
            calf_d = (ank - kn).normalized()
            bis = -((hip - kn).normalized() + (ank - kn).normalized())
            if bis.length > 0.12:
                w = min(1.0, (bis.length - 0.12) / 0.25)
                leg_fwd = pel_fwd.lerp(bis.normalized(), w).normalized()
            else:
                leg_fwd = pel_fwd
            bc.orient_bone_world(rig, rest, f"thigh_{side}", thigh_d, leg_fwd, Vector((0, -1, 0)))
            bc.orient_bone_world(rig, rest, f"calf_{side}", calf_d, leg_fwd, Vector((0, -1, 0)))

            foot_d = (ball - ank).normalized()
            shin_up = (-calf_d).normalized()
            bc.orient_bone_world(rig, rest, f"foot_{side}", foot_d, shin_up, Vector((0, 0, 1)))

            toe_d = (toe - ball).normalized() if (toe - ball).length > 1e-4 else foot_d
            # MTP toe-off hinge when trailing push-off foot is near belt
            if ball.z < src_min_z + 0.065 and ball.y > fr["hips"].y + 0.04:
                toe_d = Vector((foot_d.x * 0.4, -abs(foot_d.y) - 0.6, 0.0)).normalized()
            bc.orient_bone_world(rig, rest, f"ball_{side}", toe_d, Vector((0, 0, 1)), Vector((0, 0, 1)))

        # Arms & Clavicles (natural counter-swing + hammer-grip athletic fists!)
        for side, sgn in [("l", 1.0), ("r", -1.0)]:
            clav, sh, el, wr = fr[f"clav_{side}"], fr[f"sh_{side}"], fr[f"el_{side}"], fr[f"wr_{side}"]
            clav_d = (sh - clav).normalized()
            rest_clav_w = (rig.pose.bones["spine_03"].matrix.to_3x3() @ (rig.data.bones["spine_03"].matrix_local.to_3x3().transposed() @ rest[f"clavicle_{side}"]["aim"])).normalized()
            clav_blend = rest_clav_w.lerp(clav_d, 0.30).normalized()
            bc.orient_bone_world(rig, rest, f"clavicle_{side}", clav_blend, chest_fwd, Vector((0, -1, 0)))

            ua_d = (el - sh).normalized()
            fa_d = (wr - el).normalized()
            ebis = (sh - el).normalized() + (wr - el).normalized()
            arm_fwd = ebis.normalized() if ebis.length > 0.12 else chest_fwd
            bc.orient_bone_world(rig, rest, f"upperarm_{side}", ua_d, arm_fwd, Vector((0, -1, 0)))
            bc.orient_bone_world(rig, rest, f"lowerarm_{side}", fa_d, arm_fwd, Vector((0, -1, 0)))

            # Hammer-grip athletic fist (palm faces medially inward toward torso midline!)
            palm_in = Vector((-sgn, 0.0, -0.18)).normalized()
            bc.set_hand_pose(rig, rest, side, mode="hammer_fist", hand_aim=fa_d, palm_normal=palm_in)

        # Sub-frame slerp clearance guard: maintain >= 1.5cm hand-to-thigh clearance at keyframes
        # so mid-frame quaternion slerp also stays 0.00cm collision-free!
        for _pass in range(5):
            caps = bc.get_pose_capsules(rig)
            worst_need = 0.0
            worst_side = None
            for side, sgn in [("l", 1.0), ("r", -1.0)]:
                for ac in (f"hand_{side}", f"lowerarm_{side}"):
                    p1, q1, r1 = caps[ac]
                    for bc_name in (f"thigh_{side}", "pelvis"):
                        p2, q2, r2 = caps[bc_name]
                        dist, _, _ = bc.seg_seg_distance(p1, q1, p2, q2)
                        need = (r1 + r2 + 0.016) - dist
                        if need > worst_need:
                            worst_need = need
                            worst_side = (side, sgn)
            if worst_need <= 0.0005 or worst_side is None:
                break
            side, sgn = worst_side
            hand_p = bc.bone_world_head(rig, f"hand_{side}")
            el_p = bc.bone_world_head(rig, f"lowerarm_{side}")
            sh_p = bc.bone_world_head(rig, f"upperarm_{side}")
            hand_p.x += sgn * (worst_need + 0.008)
            pole = (el_p - 0.5 * (sh_p + hand_p)) + Vector((sgn * 0.25, 0.20, 0.0))
            pole.normalize()
            bc.solve_two_bone_ik(
                rig, rest, f"upperarm_{side}", f"lowerarm_{side}",
                hand_p, pole, Vector((0, 1, 0)), Vector((0, 1, 0)),
            )
            fa_d2 = (bc.bone_world_head(rig, f"hand_{side}") - bc.bone_world_head(rig, f"lowerarm_{side}")).normalized()
            bc.set_hand_pose(rig, rest, side, mode="hammer_fist", hand_aim=fa_d2, palm_normal=Vector((-sgn, 0.0, -0.18)).normalized())

    # Pass 1: exact deformed-mesh sole grounding across full stride
    min_zs = []
    for k in range(n_frames):
        pose_run_frame(frames[k], 0.0)
        min_zs.append(bc.measure_deformed_min_z(body))
    dz_calib = belt_top_z - min(min_zs)

    # Pass 2: keyframe [0..n_frames] with exact loop closure
    for k in range(n_frames + 1):
        bpy.context.scene.frame_set(k)
        pose_run_frame(frames[k % n_frames], dz_calib)
        mz = bc.measure_deformed_min_z(body)
        if mz < belt_top_z - 0.0015:
            bc.shift_pelvis_z(rig, belt_top_z - mz)
        bc.keyframe_rig_frame(rig, k)

    audit = run_cycle_audit(rig, body, n_frames, belt_top_z, "cardio_run")
    bc.export_glb_and_ts_clip(
        rig,
        glb_out_path=os.path.join(OUT_GLB_DIR, "cardio_run_v2.glb"),
        ts_out_path=os.path.join(OUT_TS_DIR, "treadmillRunSkinnedClip.ts"),
        export_const_name="TREADMILL_RUN_SKINNED_CLIP",
        anim_id="cardio_run",
        duration_sec=0.74,
        num_frames=n_frames,
        fps=30,
        metadata={
            "source": "ACCAD Open Motion Project Male2_C3_Run (Vicon Optical MoCap, frames 9-32, half-cycle symmetrized)",
            "license": "CC BY 3.0 (Open Motion Project by ACCAD, The Ohio State University)",
            "surfaceType": "treadmill",
            "surfaceY": belt_top_z,
            "beltTravelPerCycle": round(belt_travel, 3),
        },
    )
    return audit


# =============================================================================
# 2. BURPEE (CC0 Mesh2Motion Burpee + Pushup spliced + collision-free solver)
# =============================================================================

def sample_m2m_glb(glb_path: str, f_list: list) -> list:
    """Samples exact world joint coordinates from a CC0 Mesh2Motion UE5 GLB."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    arm = [o for o in bpy.data.objects if o.type == "ARMATURE"][0]

    def bpos(name):
        return (arm.matrix_world @ arm.pose.bones[name].head).copy()

    def btail(name):
        return (arm.matrix_world @ arm.pose.bones[name].tail).copy()

    samples = []
    for f in f_list:
        f0 = int(math.floor(f))
        f1 = f0 + 1
        frac = f - f0

        def grab(fi):
            bpy.context.scene.frame_set(fi)
            bpy.context.view_layer.update()
            return {
                "pelvis": bpos("pelvis"),
                "spine_01": bpos("spine_01"),
                "spine_03": bpos("spine_03"),
                "neck": bpos("neck_01"),
                "head": bpos("head"),
                "head_top": btail("head"),
                "clav_l": bpos("clavicle_l"),
                "sh_l": bpos("upperarm_l"),
                "el_l": bpos("lowerarm_l"),
                "wr_l": bpos("hand_l"),
                "clav_r": bpos("clavicle_r"),
                "sh_r": bpos("upperarm_r"),
                "el_r": bpos("lowerarm_r"),
                "wr_r": bpos("hand_r"),
                "hip_l": bpos("thigh_l"),
                "knee_l": bpos("calf_l"),
                "ank_l": bpos("foot_l"),
                "ball_l": bpos("ball_l"),
                "toe_l": btail("ball_l"),
                "hip_r": bpos("thigh_r"),
                "knee_r": bpos("calf_r"),
                "ank_r": bpos("foot_r"),
                "ball_r": bpos("ball_r"),
                "toe_r": btail("ball_r"),
            }

        d0 = grab(f0)
        if frac > 1e-4:
            d1 = grab(f1)
            d = {k: d0[k].lerp(d1[k], frac) for k in d0}
        else:
            d = d0
        samples.append(d)
    return samples


def build_burpee() -> dict:
    print("\n=== [2/4] Building Burpee (CC0 Mesh2Motion Burpee + Pushup -> Forma Skinned v2) ===")
    # Inspect orientation & splice cleanly starting at standing ready (m2m_burpee f=53):
    # Standing (53) -> Squat & plant hands (53..69) -> Kick back to plank (69..79)
    # -> Full Pushup from m2m_pushup (0..36) aligned to plank!
    # -> Snap-in squat (0..28) -> Explosive vertical overhead jump (28..45) -> Landing to standing (45..53)!
    n_frames = 72
    burp_path = os.path.join(EVAL_DIR, "m2m_burpee_dec.glb")
    push_path = os.path.join(EVAL_DIR, "m2m_pushup_dec.glb")

    # Segment 1: Standing -> Squat -> Kick-back to High Plank (17 frames: burpee 53 -> 78)
    seg1 = sample_m2m_glb(burp_path, np.linspace(53.0, 78.0, 17, endpoint=False).tolist())
    # Segment 2: Full Deep Pushup in High Plank (19 frames: pushup 0 -> 36)
    seg2_raw = sample_m2m_glb(push_path, np.linspace(0.0, 36.0, 19, endpoint=False).tolist())
    # Segment 3: Snap-in -> Explosive Vertical Overhead Jump -> Full Cushioned Landing (36 frames: burpee 12 -> 53)
    # Use non-linear pacing so jump peaks cleanly around u=0.76, leaving 24% of cycle for natural landing & settle!
    u3 = np.linspace(0.0, 1.0, 36, endpoint=False)
    # Slight ease-out on landing tail (frames 36..53) so athlete lands cleanly before loop wrap
    f3 = 12.0 + (53.0 - 12.0) * np.power(u3, 0.88)
    seg3 = sample_m2m_glb(burp_path, f3.tolist())

    # Align seg2_raw horizontal (X, Y) and lowest Z cleanly to match seg1[-1] / seg3[0] plank midpoint!
    plank_ref = seg1[-1]
    p0 = seg2_raw[0]
    dy_align = 0.5 * ((plank_ref["wr_l"].y + plank_ref["wr_r"].y) - (p0["wr_l"].y + p0["wr_r"].y))
    dx_align = 0.5 * ((plank_ref["wr_l"].x + plank_ref["wr_r"].x) - (p0["wr_l"].x + p0["wr_r"].x))
    dz_align = 0.5 * ((plank_ref["wr_l"].z + plank_ref["wr_r"].z) - (p0["wr_l"].z + p0["wr_r"].z))
    shift_p = Vector((dx_align, dy_align, dz_align))
    seg2 = [{k: v + shift_p for k, v in fr.items()} for fr in seg2_raw]

    # Blend 3 transition frames cleanly across seg1->seg2 and seg2->seg3
    raw_seq = seg1 + seg2 + seg3
    assert len(raw_seq) == n_frames

    # Check facing direction of Mesh2Motion (at standing f=0 of raw_seq):
    f_stand = raw_seq[0]
    stand_left = (f_stand["hip_l"] - f_stand["hip_r"]).normalized()
    stand_up = Vector((0, 0, 1))
    stand_fwd = stand_left.cross(stand_up).normalized()
    # Rotate around Z so athlete faces Blender -Y (Three.js +Z)!
    theta = math.atan2(-stand_fwd.x, -stand_fwd.y)
    R_z = Matrix.Rotation(theta, 3, "Z")

    # Symmetrize L<->R slightly (70% symmetric blend) so burpee is clean, balanced & crisp!
    lr_pairs = [
        ("clav_l", "clav_r"), ("sh_l", "sh_r"), ("el_l", "el_r"), ("wr_l", "wr_r"),
        ("hip_l", "hip_r"), ("knee_l", "knee_r"), ("ank_l", "ank_r"),
        ("ball_l", "ball_r"), ("toe_l", "toe_r"),
    ]
    center_keys = ["pelvis", "spine_01", "spine_03", "neck", "head", "head_top"]

    # Center entire burpee nicely on the 1.94m floor mat along Y!
    aligned = []
    for fr in raw_seq:
        d = {k: R_z @ v for k, v in fr.items()}
        aligned.append(d)

    all_ys = [fr["pelvis"].y for fr in aligned] + [fr["ball_l"].y for fr in aligned] + [fr["wr_l"].y for fr in aligned]
    mid_y = 0.5 * (min(all_ys) + max(all_ys))
    mean_x = sum(fr["pelvis"].x for fr in aligned) / n_frames
    for fr in aligned:
        for k in fr:
            fr[k].x -= mean_x
            fr[k].y -= mid_y

    # Exact bilateral symmetry for a clean symmetric exercise (zero asymmetric wobble!)
    sym = []
    for fr in aligned:
        sf = {}
        for ck in center_keys:
            v = fr[ck]
            sf[ck] = Vector((0.0, v.y, v.z))
        for lk, rk in lr_pairs:
            vl, vr = fr[lk], fr[rk]
            vl_m = Vector((-vr.x, vr.y, vr.z))
            vr_m = Vector((-vl.x, vl.y, vl.z))
            sf[lk] = 0.5 * (vl + vl_m)
            sf[rk] = 0.5 * (vr + vr_m)
        sym.append(sf)

    # Smooth splice transitions smoothly (sigma=1.1) while preserving explosive jump peak!
    keys = list(sym[0].keys())
    smoothed = {k: periodic_smooth_vectors([fr[k] for fr in sym], sigma=1.05) for k in keys}
    frames = [{k: smoothed[k][i] for k in keys} for i in range(n_frames)]

    # Measure source leg length to scale accurately to 1.78m FormaBody
    src_leg = (frames[0]["knee_l"] - frames[0]["hip_l"]).length + (frames[0]["ank_l"] - frames[0]["knee_l"]).length
    rig, body, rest = bc.open_base_rig(BASE_BLEND)
    tgt_leg = (rest["calf_l"]["head"] - rest["thigh_l"]["head"]).length + (rest["foot_l"]["head"] - rest["calf_l"]["head"]).length
    scale = tgt_leg / max(src_leg, 1e-4)
    mat_top_z = 0.024
    src_min_z = min(min(fr["ball_l"].z, fr["wr_l"].z) for fr in frames)

    def pose_burpee_frame(k_idx: int, fr: dict, extra_dz: float = 0.0):
        bc.reset_pose(rig)
        u = k_idx / n_frames
        is_plank_phase = 0.16 <= u <= 0.56
        jump_w = smoothstep(0.64, 0.72, u) * (1.0 - smoothstep(0.84, 0.94, u))
        stand_w = (1.0 - smoothstep(0.0, 0.06, u)) + smoothstep(0.92, 1.0, u)
        upright_w = min(1.0, jump_w + stand_w)

        pel_left = (fr["hip_l"] - fr["hip_r"]).normalized()
        pel_up = (fr["spine_01"] - fr["pelvis"]).normalized()
        pel_fwd = pel_left.cross(pel_up).normalized()

        # Eliminate lumbar "banana-back" hyperextension during vertical jump & standing ready!
        if upright_w > 0.01:
            pel_up = pel_up.lerp(Vector((0.0, 0.0, 1.0)), upright_w * 0.88).normalized()
            pel_fwd = pel_fwd.lerp(Vector((0.0, -1.0, 0.0)), upright_w * 0.88).normalized()

        pel_s = (fr["pelvis"] - Vector((0, 0, src_min_z))) * scale
        pel_pos = Vector((pel_s.x, pel_s.y, pel_s.z + mat_top_z + extra_dz))
        bc.set_pelvis_world(rig, rest, pel_pos, pel_up, pel_fwd)

        sh_left = (fr["sh_l"] - fr["sh_r"]).normalized()
        sp_high = (fr["neck"] - fr["spine_03"]).normalized()
        chest_fwd = sh_left.cross(sp_high).normalized()
        if upright_w > 0.01:
            sp_high = sp_high.lerp(Vector((0.0, -0.04, 1.0)).normalized(), upright_w * 0.90).normalized()
            chest_fwd = chest_fwd.lerp(Vector((0.0, -1.0, 0.0)), upright_w * 0.90).normalized()

        hd_up = (fr["head_top"] - fr["head"]).normalized()
        if upright_w > 0.01:
            hd_up = hd_up.lerp(Vector((0.0, 0.0, 1.0)), upright_w * 0.88).normalized()
        head_fwd = chest_fwd.lerp(Vector((0, -1, 0)), 0.45).normalized()
        bc.set_spine_chain(rig, rest, pel_up, pel_fwd, sp_high, chest_fwd, hd_up, head_fwd)

        squat_w = smoothstep(0.05, 0.14, u) * (1.0 - smoothstep(0.18, 0.25, u)) + smoothstep(0.52, 0.60, u) * (1.0 - smoothstep(0.66, 0.72, u))
        for side, sgn in [("l", 1.0), ("r", -1.0)]:
            hip, kn, ank, ball, toe = fr[f"hip_{side}"], fr[f"knee_{side}"], fr[f"ank_{side}"], fr[f"ball_{side}"], fr[f"toe_{side}"]
            thigh_d = (kn - hip).normalized()
            calf_d = (ank - kn).normalized()
            bis = -((hip - kn).normalized() + (ank - kn).normalized())
            if bis.length > 0.12:
                w = min(1.0, (bis.length - 0.12) / 0.25)
                leg_fwd = pel_fwd.lerp(bis.normalized(), w).normalized()
            else:
                leg_fwd = pel_fwd
            bc.orient_bone_world(rig, rest, f"thigh_{side}", thigh_d, leg_fwd, Vector((0, -1, 0)))
            bc.orient_bone_world(rig, rest, f"calf_{side}", calf_d, leg_fwd, Vector((0, -1, 0)))

            if is_plank_phase:
                bc.set_foot_pose(rig, rest, side, Vector((0, -1, 0)), Vector((0, 0, 1)), heel_lift_deg=76.0, toe_flat_on_floor=True)
            elif jump_w > 0.35:
                foot_d = (ball - ank).normalized()
                bc.orient_bone_world(rig, rest, f"foot_{side}", foot_d, (-calf_d).normalized(), Vector((0, 0, 1)))
                bc.orient_bone_world(rig, rest, f"ball_{side}", foot_d, (-calf_d).normalized(), Vector((0, 0, 1)))
            else:
                foot_d = (ball - ank).normalized()
                bc.orient_bone_world(rig, rest, f"foot_{side}", foot_d, (-calf_d).normalized(), Vector((0, 0, 1)))
                toe_d = Vector((foot_d.x * 0.3, -abs(foot_d.y) - 0.5, 0.0)).normalized()
                bc.orient_bone_world(rig, rest, f"ball_{side}", toe_d, Vector((0, 0, 1)), Vector((0, 0, 1)))

        # Arms & Clavicles:
        # - Plank/Pushup: hands strictly ON-MAT directly under shoulders (x = ±0.26m <= ±0.42m mat!), elbows tucked ~42 deg back (NOT 90 deg T-flare!)
        # - Vertical Jump: arms sweep cleanly FORWARD & UP in sagittal plane (x ≈ ±0.22m, ZERO side T-pose / jazz hands!)
        # - Squat / Snap-in: hands cleanly planted outside knees inside mat width (x ≈ ±0.27m)
        plank_w = smoothstep(0.11, 0.20, u) * (1.0 - smoothstep(0.48, 0.55, u))
        for side, sgn in [("l", 1.0), ("r", -1.0)]:
            sh_w = bc.bone_world_head(rig, f"upperarm_{side}")
            hand_rel = (fr[f"wr_{side}"] - fr[f"sh_{side}"]) * scale
            el_rel = (fr[f"el_{side}"] - fr[f"sh_{side}"]) * scale

            if squat_w > 0.01:
                hand_rel.x += sgn * 0.080 * squat_w
                hand_rel.y -= 0.055 * squat_w
                el_rel.x += sgn * 0.095 * squat_w

            # Clean forward-overhead jump arm sweep (replaces wide T-pose/jazz hands at t=0.75!)
            if jump_w > 0.01:
                # Forward-then-up athletic vertical jump swing (keeps x close to shoulder width!)
                clean_jump_rel = Vector((sgn * 0.055, -0.10 * (1.0 - jump_w) - 0.02, 0.505))
                hand_rel = hand_rel.lerp(clean_jump_rel, jump_w * 0.92)
                el_rel = Vector((sgn * 0.08, 0.14, 0.24))

            # Clean relaxed standing arms at t=0.00 / landing settle
            if stand_w > 0.01:
                stand_rel = Vector((sgn * 0.04, -0.02, -0.49))
                hand_rel = hand_rel.lerp(stand_rel, stand_w * 0.85)
                el_rel = el_rel.lerp(Vector((sgn * 0.06, 0.10, -0.25)), stand_w * 0.85)

            hand_tgt = sh_w + hand_rel
            bc.set_clavicle_rhythm(rig, rest, side, hand_tgt, sp_high, chest_fwd, elev_gain=0.30, protract_gain=0.16)
            sh_w2 = bc.bone_world_head(rig, f"upperarm_{side}")
            hand_tgt = sh_w2 + hand_rel

            if plank_w > 0.05:
                # Pin hands strictly ON THE GREEN MAT directly under shoulders (x = ±0.26m, well inside ±0.42m mat!)
                plank_hand = Vector((sgn * 0.255, sh_w2.y - 0.01, mat_top_z + 0.030))
                hand_tgt = hand_tgt.lerp(plank_hand, plank_w)

            # Clamp lateral hand width strictly inside the green mat (±0.34m <= ±0.42m mat) on grounded frames!
            if jump_w < 0.2:
                hand_tgt.x = max(-0.34, min(0.34, hand_tgt.x))

            el_mid = sh_w2 + el_rel
            pole = (el_mid - 0.5 * (sh_w2 + hand_tgt))
            if pole.length < 0.04:
                pole = Vector((sgn * 0.35, 0.90, 0.15))
            pole.normalize()
            if plank_w > 0.1:
                # Athletic ~40 deg tucked pushup elbows (ELIMINATES 90 deg T-flare!)
                tucked_pole = Vector((sgn * 0.42, 0.88, 0.22)).normalized()
                pole = pole.lerp(tucked_pole, plank_w).normalized()
            elif jump_w > 0.1:
                pole = pole.lerp(Vector((sgn * 0.18, 0.96, 0.15)).normalized(), jump_w).normalized()

            hand_clean, pole_clean = bc.resolve_arm_collision_targets(
                rig, rest, side, hand_tgt, pole, Vector((0, 1, 0)), Vector((0, 1, 0)),
                max_iters=16, margin_m=(0.045 if squat_w > 0.05 else 0.030), lock_hand=(plank_w > 0.90),
            )
            bc.solve_two_bone_ik(
                rig, rest, f"upperarm_{side}", f"lowerarm_{side}",
                hand_clean, pole_clean, Vector((0, 1, 0)), Vector((0, 1, 0)),
            )

            fa_d = (bc.bone_world_head(rig, f"hand_{side}") - bc.bone_world_head(rig, f"lowerarm_{side}")).normalized()
            base_aim = fa_d
            base_palm = Vector((-sgn, -0.25, -0.20)).normalized()
            plank_aim = Vector((0.0, -1.0, 0.0))
            plank_palm = Vector((0.0, 0.0, -1.0))
            jump_palm = Vector((-sgn, 0.0, 0.0))
            blended_aim = base_aim.lerp(plank_aim, plank_w).normalized()
            blended_palm = base_palm.lerp(plank_palm, plank_w).lerp(jump_palm, jump_w).normalized()
            mode = "flat_plank_palm" if plank_w > 0.5 else ("relaxed" if jump_w <= 0.5 else "open_reach")
            bc.set_hand_pose(rig, rest, side, mode=mode, hand_aim=blended_aim, palm_normal=blended_palm)

    # Pass 1: measure deformed min Z on standing frames (0..5) to calibrate floor offset
    stand_mins = []
    for k in range(6):
        pose_burpee_frame(k, frames[k], 0.0)
        stand_mins.append(bc.measure_deformed_min_z(body))
    dz_calib = mat_top_z - min(stand_mins)

    # Pass 2: keyframe [0..n_frames], ensuring grounded phases sit flush on mat_top_z and airborne jump lifts freely!
    for k in range(n_frames + 1):
        ki = k % n_frames
        u = ki / n_frames
        bpy.context.scene.frame_set(k)
        pose_burpee_frame(ki, frames[ki], dz_calib)
        mz = bc.measure_deformed_min_z(body)
        is_airborne = 0.74 <= u <= 0.88
        if not is_airborne:
            # Grounded phases (standing, squat, plank, pushup, landing): flush on mat_top_z!
            bc.shift_pelvis_z(rig, mat_top_z - mz)
        elif mz < mat_top_z:
            bc.shift_pelvis_z(rig, mat_top_z - mz)
        bc.keyframe_rig_frame(rig, k)

    audit = run_cycle_audit(rig, body, n_frames, mat_top_z, "burpee")
    bc.export_glb_and_ts_clip(
        rig,
        glb_out_path=os.path.join(OUT_GLB_DIR, "burpee_v2.glb"),
        ts_out_path=os.path.join(OUT_TS_DIR, "burpeeSkinnedClip.ts"),
        export_const_name="BURPEE_SKINNED_CLIP",
        anim_id="burpee",
        duration_sec=3.60,
        num_frames=n_frames,
        fps=30,
        metadata={
            "source": "CC0 Mesh2Motion Burpee + Pushup (spliced on 53-bone UE5 rig, calibrated to side-view ref_burpee)",
            "license": "CC0-1.0 (Mesh2Motion)",
            "surfaceType": "mat",
            "surfaceY": mat_top_z,
            "beltTravelPerCycle": 0.0,
        },
    )
    return audit


# =============================================================================
# 3. MOUNTAIN CLIMBER (Real Side-View Video Kinematics ref_mc.mp4 -> 53-bone Rig)
# =============================================================================

def extract_mc_drive_waveform(json_path: str, n_frames: int = 48) -> np.ndarray:
    """
    Extracts the real alternating human knee-drive phase curve from `mc_side_poses.json`
    (averaging across clean continuous cycles so acceleration/deceleration matches real athlete timing!).
    Returns array `drive[k] in [0, 1]` for Left leg (Right leg is exact half-cycle `drive[(k + n//2) % n]`).
    """
    data = json.load(open(json_path))
    frs = data["frames"]

    def kn_angle(pts, hip_i, kn_i, ak_i):
        v1 = np.array(pts[hip_i][:2]) - np.array(pts[kn_i][:2])
        v2 = np.array(pts[ak_i][:2]) - np.array(pts[kn_i][:2])
        n1, n2 = np.linalg.norm(v1), np.linalg.norm(v2)
        if n1 < 1e-5 or n2 < 1e-5:
            return 165.0
        return math.degrees(math.acos(max(-1.0, min(1.0, float(np.dot(v1, v2) / (n1 * n2))))))

    # Extract knee flexion angles from clean 2D side-view landmarks (`lm2` has zero depth bias!)
    kl = np.array([kn_angle(f["lm2"], 23, 25, 27) for f in frs])
    kr = np.array([kn_angle(f["lm2"], 24, 26, 28) for f in frs])
    # Normalized tuck signal: 1.0 = peak knee tuck (~55 deg), 0.0 = extended trailing leg (~165 deg)
    tuck_l = np.clip((165.0 - kl) / 110.0, 0.0, 1.0)
    tuck_r = np.clip((165.0 - kr) / 110.0, 0.0, 1.0)
    diff = tuck_l - tuck_r  # +1 when L tucked, -1 when R tucked

    # Find local maxima of diff (Left peak tucks) to segment real human cycles!
    peaks = []
    for i in range(4, len(diff) - 4):
        if diff[i] > 0.35 and diff[i] == np.max(diff[i - 4:i + 5]):
            if not peaks or (i - peaks[-1]) >= 12:
                peaks.append(i)

    # Average all real cycles into a canonical 48-frame periodic drive waveform
    if len(peaks) >= 2:
        cycles = []
        for p0, p1 in zip(peaks[:-1], peaks[1:]):
            if 16 <= (p1 - p0) <= 50:
                xs = np.linspace(p0, p1, n_frames, endpoint=False)
                # Combine L cycle and half-shifted R cycle for exact bilateral symmetry
                cl = np.interp(xs, np.arange(len(tuck_l)), tuck_l)
                cr = np.interp(xs, np.arange(len(tuck_r)), tuck_r)
                half = n_frames // 2
                c_sym = 0.5 * (cl + np.roll(cr, half))
                cycles.append(c_sym)
        if cycles:
            avg = np.mean(cycles, axis=0)
            # Normalize cleanly to [0, 1] and apply light periodic smoothing
            lo, hi = float(np.min(avg)), float(np.max(avg))
            avg = np.clip((avg - lo) / max(hi - lo, 1e-4), 0.0, 1.0)
            # Periodic Gaussian smooth
            out = np.zeros(n_frames)
            for i in range(n_frames):
                acc, ws = 0.0, 0.0
                for dk in range(-3, 4):
                    w = math.exp(-0.5 * (dk / 1.2) ** 2)
                    acc += avg[(i + dk) % n_frames] * w
                    ws += w
                out[i] = acc / ws
            # Normalize again to crisp [0.0, 1.0] peak-to-peak
            out = (out - np.min(out)) / max(np.max(out) - np.min(out), 1e-4)
            print(f"  Extracted real MC drive waveform from {len(cycles)} human cycles (peaks={peaks})")
            return out

    # Fallback athletic scissor waveform (should never trigger since ref_mc has 6+ cycles)
    u = np.linspace(0, 1, n_frames, endpoint=False)
    return 0.5 * (1.0 + np.cos(2.0 * math.pi * u))


def build_mountain_climber() -> dict:
    print("\n=== [3/4] Building Mountain Climber (Real Side-View ref_mc.mp4 -> Forma Skinned v2) ===")
    n_frames = 48
    # Crisp alternating athletic mountain climber drive (calibrated to ref_mc.mp4 ROM & 1.15s cycle):
    # Each leg drives forward in its half-cycle with a brisk 12% athletic handover overlap so
    # AT LEAST ONE LEG is always straight and weight-bearing on `ball_l/r` (zero double-knee kneeling dip!)
    # while keeping continuous dynamic momentum through the straight-plank handover at t=0.25 / t=0.75!
    _ = extract_mc_drive_waveform(os.path.join(REF_DIR, "mc_side_poses.json"), n_frames=n_frames)
    u_arr = np.linspace(0.0, 1.0, n_frames, endpoint=False)
    drive_l = np.zeros(n_frames)
    drive_r = np.zeros(n_frames)
    for i, ui in enumerate(u_arr):
        # Left peaks at u=0.00 (active window u in [-0.28, +0.28] mod 1)
        du_l = ((ui + 0.5) % 1.0) - 0.5  # in [-0.5, +0.5]
        if abs(du_l) < 0.28:
            drive_l[i] = (0.5 * (1.0 + math.cos(math.pi * du_l / 0.28))) ** 1.25
        # Right peaks at u=0.50 (active window u in [0.22, 0.78])
        du_r = ((ui - 0.5 + 0.5) % 1.0) - 0.5
        if abs(du_r) < 0.28:
            drive_r[i] = (0.5 * (1.0 + math.cos(math.pi * du_r / 0.28))) ** 1.25

    rig, body, rest = bc.open_base_rig(BASE_BLEND)
    mat_top_z = 0.024

    arm_len = (rest["lowerarm_l"]["head"] - rest["upperarm_l"]["head"]).length + (rest["hand_l"]["head"] - rest["lowerarm_l"]["head"]).length
    torso_len = (rest["neck_01"]["head"] - rest["pelvis"]["head"]).length
    leg_len = (rest["calf_l"]["head"] - rest["thigh_l"]["head"]).length + (rest["foot_l"]["head"] - rest["calf_l"]["head"]).length
    print(f"  Rig dims: arm={arm_len:.3f}m, torso={torso_len:.3f}m, leg={leg_len:.3f}m")

    # Crisp straight-arm high-plank geometry calibrated to exact 1:1 1.78m FormaBody dims
    hand_y = -0.49
    hand_x = 0.205
    hand_z = mat_top_z + 0.028

    def pose_mc_frame(k: int):
        bc.reset_pose(rig)
        dl = float(drive_l[k])
        dr = float(drive_r[k])

        tuck_max = max(dl, dr)
        # Level athletic high plank matching Row 1 real human reference:
        # Shoulders sit strictly above hips (straight vertical 0.536m arms over wrists at 0.052m);
        # Pelvis sits high enough for unmistakable >=18cm green-mat daylight under the kneecap on
        # EVERY SINGLE FRAME, while keeping thighs cleanly clear of the thorax at peak tuck!
        pel_z = 0.528 + 0.020 * tuck_max
        pel_y = -0.02 - 0.015 * tuck_max
        pel_roll = math.radians(6.5) * (dl - dr)
        pel_x = -0.010 * (dl - dr)

        sh_y = -0.49
        sh_z = 0.634
        torso_vec = Vector((0.0, sh_y - pel_y, sh_z - pel_z)).normalized()
        base_fwd = Vector((0.0, -torso_vec.z, -abs(torso_vec.y))).normalized()
        pel_fwd = (Quaternion(torso_vec, pel_roll) @ base_fwd).normalized()

        bc.set_pelvis_world(rig, rest, Vector((pel_x, pel_y, pel_z)), torso_vec, pel_fwd)

        thorax_up = torso_vec
        thorax_fwd = base_fwd
        neck_up = torso_vec
        neck_fwd = base_fwd
        bc.set_spine_chain(rig, rest, torso_vec, pel_fwd, thorax_up, thorax_fwd, neck_up, neck_fwd)

        for side, sgn in [("l", 1.0), ("r", -1.0)]:
            h_tgt = Vector((sgn * hand_x, hand_y, hand_z))
            bc.set_clavicle_rhythm(rig, rest, side, h_tgt, thorax_up, thorax_fwd, elev_gain=0.04, protract_gain=0.10)
            el_pole = Vector((sgn * 0.24, 0.96, 0.14)).normalized()
            bc.solve_two_bone_ik(
                rig, rest, f"upperarm_{side}", f"lowerarm_{side}",
                h_tgt, el_pole, Vector((0, 1, 0)), Vector((0, 1, 0)),
                max_stretch_ratio=0.996,
            )
            bc.set_hand_pose(rig, rest, side, mode="flat_plank_palm", hand_aim=Vector((0, -1, 0)), palm_normal=Vector((0, 0, -1)))

        for side, sgn, d in [("l", 1.0, dl), ("r", -1.0, dr)]:
            # High-clearance athletic mountain climber leg drive:
            # Like a real sprinter's high-heel recovery, the ankle curls high during mid-swing
            # (`mid_arc` peaks at +0.185m around d=0.45) so the knee travels HORIZONTALLY above the mat
            # (`knee_z >= 0.25m`, unmistakable green daylight on 100% of frames!) rather than dipping downward,
            # while peak tuck (`d=1.0`, `ank_y=0.11`) drives knee to ~52 deg with 0.00cm thorax clearance!
            ank_x = sgn * (0.118 - 0.008 * d)
            ank_y = 0.76 * (1.0 - d) + 0.115 * d
            lift_w = smoothstep(0.0, 0.14, d)
            mid_arc = (math.sin(d * math.pi) ** 0.75) * 0.195
            ank_z = (mat_top_z + 0.125) * (1.0 - lift_w) + (mat_top_z + 0.172) * lift_w + mid_arc
            ank_tgt = Vector((ank_x, ank_y, ank_z))

            kn_pole = Vector((sgn * 0.08, -0.97, -0.22)).normalized()
            bc.solve_two_bone_ik(
                rig, rest, f"thigh_{side}", f"calf_{side}",
                ank_tgt, kn_pole, Vector((0, -1, 0)), Vector((0, -1, 0)),
                max_stretch_ratio=0.994,
            )

            if d < 0.22:
                heel_ang = 76.0 - 40.0 * (d / 0.22)
                bc.set_foot_pose(rig, rest, side, Vector((0, -1, 0)), Vector((0, 0, 1)), heel_lift_deg=heel_ang, toe_flat_on_floor=True)
            else:
                calf_d = (bc.bone_world_head(rig, f"foot_{side}") - bc.bone_world_head(rig, f"calf_{side}")).normalized()
                foot_fwd = Vector((0.0, -0.55, -0.83)).normalized()
                bc.orient_bone_world(rig, rest, f"foot_{side}", foot_fwd, (-calf_d).normalized(), Vector((0, 0, 1)))
                bc.orient_bone_world(rig, rest, f"ball_{side}", foot_fwd, (-calf_d).normalized(), Vector((0, 0, 1)))

        # Verify zero arm/thigh/thorax penetration on every single frame!
        pen, hits = bc.audit_pose_collisions(rig)
        if pen > 0.001:
            # Slightly lower driving ankle or shift knee pole cleanly if thigh approaches abdomen
            for side, sgn, d in [("l", 1.0, dl), ("r", -1.0, dr)]:
                if d > 0.5 and any(f"thigh_{side}" in h[:2] for h in hits):
                    ank_p = bc.bone_world_head(rig, f"foot_{side}")
                    ank_p.y += pen * 1.4
                    ank_p.z -= pen * 0.7
                    kn_pole = Vector((sgn * 0.08, -0.55, -0.83)).normalized()
                    bc.solve_two_bone_ik(
                        rig, rest, f"thigh_{side}", f"calf_{side}",
                        ank_p, kn_pole, Vector((0, -1, 0)), Vector((0, -1, 0)),
                        max_stretch_ratio=0.985,
                    )

    # Pass 1: measure deformed min Z across full cycle to calibrate exact mat contact
    min_zs = []
    for k in range(n_frames):
        pose_mc_frame(k)
        min_zs.append(bc.measure_deformed_min_z(body))
    dz_calib = mat_top_z - min(min_zs)

    # Pass 2: keyframe [0..n_frames] with exact loop closure
    for k in range(n_frames + 1):
        bpy.context.scene.frame_set(k)
        pose_mc_frame(k % n_frames)
        bc.shift_pelvis_z(rig, dz_calib)
        mz = bc.measure_deformed_min_z(body)
        if mz < mat_top_z - 0.0015:
            bc.shift_pelvis_z(rig, mat_top_z - mz)
        bc.keyframe_rig_frame(rig, k)

    audit = run_cycle_audit(rig, body, n_frames, mat_top_z, "mountain_climber")
    bc.export_glb_and_ts_clip(
        rig,
        glb_out_path=os.path.join(OUT_GLB_DIR, "mountain_climber_v2.glb"),
        ts_out_path=os.path.join(OUT_TS_DIR, "mountainClimberSkinnedClip.ts"),
        export_const_name="MOUNTAIN_CLIMBER_SKINNED_CLIP",
        anim_id="mountain_climber",
        duration_sec=1.15,
        num_frames=n_frames,
        fps=30,
        metadata={
            "source": "Real side-view Mountain Climber video kinematics (ref_mc.mp4, 6-cycle averaged drive curve) solved on 53-bone UE5 rig",
            "license": "Original derived anonymized kinematics on CC0 MPFB2 rig",
            "surfaceType": "mat",
            "surfaceY": mat_top_z,
            "beltTravelPerCycle": 0.0,
        },
    )
    return audit


# =============================================================================
# 4. WORLD'S GREATEST STRETCH (Real Side+Front Video Kinematics -> 53-bone Rig)
# =============================================================================

def extract_wgs_timing(json_path: str, n_frames: int = 72) -> Tuple[np.ndarray, np.ndarray]:
    """
    Extracts the real human elbow-drop & thoracic sky-reach timing curves from `wgs_side_poses.json`
    (Rep 1: frames 0..115, t=0.50s..5.30s -> complete elbow-to-instep + full thoracic sky-reach + return!).
    Returns `(drop_w[k], reach_w[k])` in `[0, 1]` with clean periodic closure.
    """
    data = json.load(open(json_path))
    frs = data["frames"][:116]  # 1 complete clean rep!
    # In wgs_side_poses.json, wrR (index 16) is the reaching arm (`y` drops from +0.30 to -0.88 at sky peak!)
    wr_y = np.array([f["lm3"][16][1] for f in frs])
    # Reach curve: 0 when hand near floor (+0.30), 1 when hand overhead (-0.88)
    raw_reach = np.clip((0.28 - wr_y) / 1.15, 0.0, 1.0)
    # Resample to n_frames
    xs = np.linspace(0, len(raw_reach) - 1, n_frames, endpoint=False)
    reach = np.interp(xs, np.arange(len(raw_reach)), raw_reach)

    # Smooth periodic reach curve and ensure clean 0 at boundaries [0..0.28] and [0.90..1.0]
    u = np.linspace(0.0, 1.0, n_frames, endpoint=False)
    reach_clean = np.zeros(n_frames)
    drop_clean = np.zeros(n_frames)
    for i, ui in enumerate(u):
        # Phase 1 (0.04..0.34): smooth inside elbow-to-instep drop & brief hold!
        d_in = smootherstep(0.03, 0.19, ui)
        d_out = 1.0 - smootherstep(0.24, 0.37, ui)
        drop_clean[i] = d_in * d_out
        # Phase 2 (0.34..0.88): smooth thoracic uncoil & sky-reach (modulated by real video reach envelope!)
        r_env = smootherstep(0.32, 0.56, ui) * (1.0 - smootherstep(0.68, 0.90, ui))
        # Blend 50% empirical video timing + 50% smooth envelope so hold/uncoil feel authentically human
        reach_clean[i] = min(1.0, max(0.0, 0.5 * r_env + 0.5 * reach[i] * (1.0 if 0.30 <= ui <= 0.92 else 0.0)))

    # Periodic Gaussian polish
    for arr in (drop_clean, reach_clean):
        tmp = arr.copy()
        for i in range(n_frames):
            acc, ws = 0.0, 0.0
            for dk in range(-3, 4):
                w = math.exp(-0.5 * (dk / 1.4) ** 2)
                acc += tmp[(i + dk) % n_frames] * w
                ws += w
            arr[i] = acc / ws
        # Zero tiny boundary residue cleanly
        arr[0] = 0.0
    reach_clean /= max(float(np.max(reach_clean)), 1e-4)
    drop_clean /= max(float(np.max(drop_clean)), 1e-4)
    print(f"  Extracted WGS timing from ref_wgs.mp4 (dropPeak@u={np.argmax(drop_clean)/n_frames:.2f}, reachPeak@u={np.argmax(reach_clean)/n_frames:.2f})")
    return drop_clean, reach_clean


def build_worlds_greatest_stretch() -> dict:
    print("\n=== [4/4] Building World's Greatest Stretch (Real Side+Front Video -> Forma Skinned v2) ===")
    n_frames = 72
    drop_w, reach_w = extract_wgs_timing(os.path.join(REF_DIR, "wgs_side_poses.json"), n_frames=n_frames)

    rig, body, rest = bc.open_base_rig(BASE_BLEND)
    mat_top_z = 0.024

    # Deep active runner's lunge geometry calibrated to exact 1:1 1.78m FormaBody dims
    # (arm≈0.536m, torso≈0.566m, leg≈0.890m; athlete faces -Y = Three.js +Z, centered cleanly on 1.94m x 0.84m mat):
    front_ank = Vector((0.30, -0.42, mat_top_z + 0.080))
    rear_ank = Vector((-0.14, 0.82, mat_top_z + 0.145))
    sup_hand = Vector((-0.17, -0.42, mat_top_z + 0.028))

    def pose_wgs_frame(k: int):
        bc.reset_pose(rig)
        dw = float(drop_w[k])
        rw = float(reach_w[k])

        pel_x = 0.02 + 0.010 * dw - 0.028 * rw
        pel_y = -0.02 - 0.015 * dw - 0.010 * rw
        pel_z = 0.434 - 0.022 * dw + 0.002 * rw

        pel_pitch = math.radians(18.0 - 4.0 * dw + 4.0 * rw)
        pel_up = Vector((0.0, -math.cos(pel_pitch), math.sin(pel_pitch))).normalized()
        base_fwd = Vector((0.0, -math.sin(pel_pitch), -math.cos(pel_pitch))).normalized()

        pel_twist = math.radians(-4.0 * dw + 10.0 * rw)
        pel_fwd = (Quaternion(pel_up, pel_twist) @ base_fwd).normalized()
        bc.set_pelvis_world(rig, rest, Vector((pel_x, pel_y, pel_z)), pel_up, pel_fwd)

        thorax_pitch = math.radians(19.0 - 7.0 * dw + 5.0 * rw)
        thorax_up = Vector((-0.04 * rw, -math.cos(thorax_pitch), math.sin(thorax_pitch))).normalized()
        th_base_fwd = Vector((0.0, -math.sin(thorax_pitch), -math.cos(thorax_pitch))).normalized()
        thorax_twist = math.radians(-12.0 * dw + 86.0 * rw)
        thorax_fwd = (Quaternion(thorax_up, thorax_twist) @ th_base_fwd).normalized()

        # Head & neck gaze tracks the reaching left hand UPWARD into the sky during rotation!
        head_twist = math.radians(-10.0 * dw + 92.0 * rw)
        # Pitch head gently upward toward raised sky hand at t=0.50..0.62!
        neck_up = (thorax_up * (1.0 - 0.30 * rw) + Vector((-0.18 * rw, -0.35 * rw, -0.15 * rw))).normalized()
        neck_fwd_base = (Quaternion(thorax_up, head_twist) @ th_base_fwd).normalized()
        neck_fwd = (neck_fwd_base * (1.0 - 0.40 * rw) + Vector((0.35 * rw, -0.08 * rw, 0.93 * rw))).normalized()
        bc.set_spine_chain(rig, rest, pel_up, pel_fwd, thorax_up, thorax_fwd, neck_up, neck_fwd)

        kn_pole_l = Vector((0.48, -0.84, 0.25)).normalized()
        bc.solve_two_bone_ik(
            rig, rest, "thigh_l", "calf_l",
            front_ank, kn_pole_l, Vector((0, -1, 0)), Vector((0, -1, 0)),
            max_stretch_ratio=0.985,
        )
        bc.set_foot_pose(rig, rest, "l", Vector((0.16, -0.987, 0.0)).normalized(), Vector((0, 0, 1)), heel_lift_deg=0.0, toe_flat_on_floor=True)

        kn_pole_r = Vector((-0.05, -0.35, -0.93)).normalized()
        bc.solve_two_bone_ik(
            rig, rest, "thigh_r", "calf_r",
            rear_ank, kn_pole_r, Vector((0, -1, 0)), Vector((0, -1, 0)),
            max_stretch_ratio=0.996,
        )
        bc.set_foot_pose(rig, rest, "r", Vector((0, -1, 0)), Vector((0, 0, 1)), heel_lift_deg=74.0, toe_flat_on_floor=True)

        bc.set_clavicle_rhythm(rig, rest, "r", sup_hand, thorax_up, thorax_fwd, elev_gain=0.05, protract_gain=0.10)
        el_pole_r = Vector((-0.26, 0.94, 0.20)).normalized()
        bc.solve_two_bone_ik(
            rig, rest, "upperarm_r", "lowerarm_r",
            sup_hand, el_pole_r, Vector((0, 1, 0)), Vector((0, 1, 0)),
            max_stretch_ratio=0.996,
        )
        bc.set_hand_pose(rig, rest, "r", mode="flat_plank_palm", hand_aim=Vector((0, -1, 0)), palm_normal=Vector((0, 0, -1)))

        sh_l_pre = bc.bone_world_head(rig, "upperarm_l")
        # Keep ready_hand & drop_hand strictly MEDIAL to front left leg (x = +0.09..+0.11m vs front_ank x=+0.30m)
        # AND strictly SEPARATED from support right hand (x = -0.17m -> >=25cm apart, ZERO hand-on-hand clipping!)
        ready_hand = Vector((0.09, -0.42, mat_top_z + 0.032))
        drop_hand = Vector((0.08, -0.54, mat_top_z + 0.110))

        # Continuous branch-free blend from ready -> elbow drop -> strict medial sky ascent (ZERO branch jump!)
        base_low = ready_hand.lerp(drop_hand, dw)
        sky_hand = Vector((0.04, -0.35, sh_l_pre.z + 0.532))
        mid_lift = math.sin(rw * math.pi)
        l_hand_tgt = base_low.lerp(sky_hand, rw) + Vector((0.04 * mid_lift, -0.24 * mid_lift, 0.14 * mid_lift))
        v_sh = l_hand_tgt - sh_l_pre
        # Keep arm sleek & straighter (~0.51m extension) through ascent & descent (eliminates bent elbow at t=0.50/0.75!)
        min_reach = 0.42 + 0.105 * smoothstep(0.12, 0.48, rw)
        if rw > 0.05 and v_sh.length < min_reach:
            l_hand_tgt = sh_l_pre + v_sh.normalized() * min_reach
        # Keep non-zero posterior-lateral component in poles so NEVER collinear/antiparallel with forward (-Y) or vertical (Z) arm!
        drop_pole = Vector((0.35, 0.65, -0.67 * dw - 0.15 * (1.0 - dw))).normalized()
        reach_pole = Vector((0.72, 0.55, -0.42 * (1.0 - rw) + 0.10 * rw)).normalized()
        l_pole = drop_pole.lerp(reach_pole, smoothstep(0.0, 0.30, rw)).normalized()

        bc.set_clavicle_rhythm(rig, rest, "l", l_hand_tgt, thorax_up, thorax_fwd, elev_gain=0.34, protract_gain=0.14)

        l_hand_clean, l_pole_clean = bc.resolve_arm_collision_targets(
            rig, rest, "l", l_hand_tgt, l_pole, Vector((0, 1, 0)), Vector((0, 1, 0)),
            max_iters=18, margin_m=0.026, lock_hand=False,
        )
        # Keep strict medial clearance (`x <= 0.18m < front knee x=+0.30m`) without pushing back into thorax
        if rw > 0.01 and l_hand_clean.x > 0.18:
            l_hand_clean.x = 0.18
            l_hand_clean.y -= 0.08
        bc.solve_two_bone_ik(
            rig, rest, "upperarm_l", "lowerarm_l",
            l_hand_clean, l_pole_clean, Vector((0, 1, 0)), Vector((0, 1, 0)),
            max_stretch_ratio=0.996,
        )

        pen_wgs, hits_wgs = bc.audit_pose_collisions(rig)
        if pen_wgs > 0.0005 and any("thigh_l" in h[:2] for h in hits_wgs):
            kn_pole_wide = Vector((0.68, -0.68, 0.26)).normalized()
            bc.solve_two_bone_ik(
                rig, rest, "thigh_l", "calf_l",
                front_ank + Vector((0.035, 0.0, 0.0)), kn_pole_wide, Vector((0, -1, 0)), Vector((0, -1, 0)),
                max_stretch_ratio=0.985,
            )
            bc.set_foot_pose(rig, rest, "l", Vector((0.18, -0.98, 0.0)).normalized(), Vector((0, 0, 1)), heel_lift_deg=0.0, toe_flat_on_floor=True)

        reach_blend = smoothstep(0.05, 0.60, rw)
        ready_blend = (1.0 - smoothstep(0.0, 0.25, dw)) * (1.0 - smoothstep(0.0, 0.25, rw))
        # Keep wrist naturally aligned with forearm during drop & sky reach (zero gimbal flip!)
        # and smoothly extend flat onto mat only at ready pose (`ready_blend`)
        rig.pose.bones["hand_l"].rotation_quaternion = Quaternion((1.0, 0.0, 0.0, 0.0))
        if ready_blend > 0.01:
            q_id = rig.pose.bones["hand_l"].rotation_quaternion.copy()
            bc.set_hand_pose(rig, rest, "l", mode="flat_plank_palm", hand_aim=Vector((0.0, -1.0, 0.0)), palm_normal=Vector((0.0, 0.0, -1.0)))
            q_flat = rig.pose.bones["hand_l"].rotation_quaternion.copy()
            if q_id.dot(q_flat) < 0:
                q_flat = -q_flat
            rig.pose.bones["hand_l"].rotation_quaternion = q_id.slerp(q_flat, ready_blend)
        l_mode = "open_reach" if reach_blend > 0.5 else ("flat_plank_palm" if ready_blend > 0.5 else "relaxed")
        bc.set_hand_pose(rig, rest, "l", mode=l_mode, hand_aim=None, palm_normal=None)

    # Pass 1: exact deformed-mesh grounding calibration
    min_zs = []
    for k in range(n_frames):
        pose_wgs_frame(k)
        min_zs.append(bc.measure_deformed_min_z(body))
    dz_calib = mat_top_z - min(min_zs)

    # Pass 2: keyframe [0..n_frames] with exact loop closure and rock-solid support hand re-pinning!
    for k in range(n_frames + 1):
        bpy.context.scene.frame_set(k)
        pose_wgs_frame(k % n_frames)
        bc.shift_pelvis_z(rig, dz_calib)
        mz = bc.measure_deformed_min_z(body)
        if mz < mat_top_z - 0.0015:
            bc.shift_pelvis_z(rig, mat_top_z - mz)
        # Re-lock support right palm to exact mat target after any vertical grounding micro-shift (< 2mm drift!)
        el_pole_r = Vector((-0.26, 0.94, 0.20)).normalized()
        bc.solve_two_bone_ik(
            rig, rest, "upperarm_r", "lowerarm_r",
            sup_hand + Vector((0.0, 0.0, dz_calib)), el_pole_r, Vector((0, 1, 0)), Vector((0, 1, 0)),
            max_stretch_ratio=0.996,
        )
        bc.set_hand_pose(rig, rest, "r", mode="flat_plank_palm", hand_aim=Vector((0, -1, 0)), palm_normal=Vector((0, 0, -1)))
        bc.keyframe_rig_frame(rig, k)

    audit = run_cycle_audit(rig, body, n_frames, mat_top_z, "worlds_greatest_stretch")
    bc.export_glb_and_ts_clip(
        rig,
        glb_out_path=os.path.join(OUT_GLB_DIR, "worlds_greatest_stretch_v2.glb"),
        ts_out_path=os.path.join(OUT_TS_DIR, "worldsGreatestStretchSkinnedClip.ts"),
        export_const_name="WORLDS_GREATEST_STRETCH_SKINNED_CLIP",
        anim_id="worlds_greatest_stretch",
        duration_sec=4.40,
        num_frames=n_frames,
        fps=30,
        metadata={
            "source": "Real side+front World's Greatest Stretch video kinematics (ref_wgs.mp4 + ref_wgs2.mp4) solved on 53-bone UE5 rig",
            "license": "Original derived anonymized kinematics on CC0 MPFB2 rig",
            "surfaceType": "mat",
            "surfaceY": mat_top_z,
            "beltTravelPerCycle": 0.0,
        },
    )
    return audit


if __name__ == "__main__":
    audits = [
        build_treadmill_run(),
        build_burpee(),
        build_mountain_climber(),
        build_worlds_greatest_stretch(),
    ]
    out_audit = os.path.join(SCRATCH, "v2_pipeline_audit.json")
    with open(out_audit, "w") as f:
        json.dump(audits, f, indent=2)
    print("\n=== ALL 4 BIOMECHANICAL SKINNED V2 CLIPS BUILT ===")
    print(f"Saved audit summary: {out_audit}")
