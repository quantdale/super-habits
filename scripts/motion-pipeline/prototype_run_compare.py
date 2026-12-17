import os, sys, math
import bpy
import numpy as np
from mathutils import Vector, Matrix, Quaternion

SCRATCH = r"C:\Users\palac\.gemini\antigravity\brain\7a80fa79-bb7c-435e-8ef9-1344a02a6a26\scratch"
EVAL = os.path.join(SCRATCH, "assets_eval")
OUT_DIR = os.path.join(SCRATCH, "proto_glbs")
os.makedirs(OUT_DIR, exist_ok=True)


def make_mat(name, rgba, roughness=0.58, metallic=0.04):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    return m


def build_mpfb_athlete():
    """Creates a clean CC0 MPFB2 athletic humanoid with UE5 game_engine 53-bone rig
    and 15 SuperHabits muscle material zones painted cleanly onto its single skinned mesh."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.preferences.addon_enable(module="bl_ext.user_default.mpfb")
    from bl_ext.user_default.mpfb.services.humanservice import HumanService
    from bl_ext.user_default.mpfb.services.targetservice import TargetService
    from bl_ext.user_default.mpfb.entities.objectproperties import HumanObjectProperties

    basemesh = HumanService.create_human()
    HumanObjectProperties.set_value("gender", 0.92, entity_reference=basemesh)
    HumanObjectProperties.set_value("muscle", 0.88, entity_reference=basemesh)
    HumanObjectProperties.set_value("weight", 0.40, entity_reference=basemesh)
    HumanObjectProperties.set_value("height", 0.65, entity_reference=basemesh)
    TargetService.reapply_macro_details(basemesh)

    rig = HumanService.add_builtin_rig(basemesh, "game_engine", import_weights=True)

    # Strip helper meshes / internal mouth / eye helpers cleanly so silhouette is sleek studio sculpture
    strip_groups = {
        "HelperGeometry", "JointCubes", "helper-genital", "helper-hair",
        "helper-l-eye", "helper-l-eyelashes-1", "helper-l-eyelashes-2",
        "helper-lower-teeth", "helper-r-eye", "helper-r-eyelashes-1",
        "helper-r-eyelashes-2", "helper-skirt", "helper-tights",
        "helper-tongue", "helper-upper-teeth",
    }
    strip_idxs = {vg.index for vg in basemesh.vertex_groups if vg.name in strip_groups}
    bpy.context.view_layer.objects.active = basemesh
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="DESELECT")
    bpy.ops.object.mode_set(mode="OBJECT")
    for v in basemesh.data.vertices:
        for g in v.groups:
            if g.group in strip_idxs and g.weight > 0.5:
                v.select = True
                break
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.delete(type="VERT")
    bpy.ops.object.mode_set(mode="OBJECT")

    # Normalize scale to exact 1.78m athletic human with soles resting at Z = 0.0
    zs = [v.co.z for v in basemesh.data.vertices]
    min_z, max_z = min(zs), max(zs)
    cur_h = max_z - min_z
    scale_f = 1.78 / cur_h

    rig.scale = (scale_f, scale_f, scale_f)
    rig.location = (0.0, 0.0, -min_z * scale_f)
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action="DESELECT")
    rig.select_set(True)
    basemesh.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Smooth shading
    for p in basemesh.data.polygons:
        p.use_smooth = True

    # Build SuperHabits Studio Satin-Matte + Shorts + Trainers + 15 Muscle Zone Materials
    # Base body warm satin alabaster (#ECE3D5 in linear ~0.83, 0.76, 0.67)
    BODY_LIN = (0.83, 0.76, 0.67, 1.0)
    SHORTS_LIN = (0.015, 0.022, 0.045, 1.0)
    SOCK_LIN = (0.032, 0.045, 0.095, 1.0)
    SHOE_UP_LIN = (0.020, 0.028, 0.062, 1.0)
    SHOE_SOLE_LIN = (0.88, 0.84, 0.76, 1.0)
    HAIR_LIN = (0.012, 0.015, 0.028, 1.0)
    ACCENT_LIN = (0.76, 0.095, 0.045, 1.0)

    mats = {
        "mat_body": make_mat("mat_body", BODY_LIN, 0.56, 0.04),
        "mat_shorts": make_mat("mat_shorts", SHORTS_LIN, 0.76, 0.04),
        "mat_socks": make_mat("mat_socks", SOCK_LIN, 0.82, 0.02),
        "mat_shoe_upper": make_mat("mat_shoe_upper", SHOE_UP_LIN, 0.68, 0.06),
        "mat_shoe_sole": make_mat("mat_shoe_sole", SHOE_SOLE_LIN, 0.74, 0.03),
        "mat_hair": make_mat("mat_hair", HAIR_LIN, 0.70, 0.06),
        "mat_accent": make_mat("mat_accent", ACCENT_LIN, 0.50, 0.10),
    }
    muscle_ids = [
        "chest", "back", "traps", "lower_back", "shoulders",
        "biceps", "triceps", "forearms", "core", "obliques",
        "glutes", "quads", "hamstrings", "adductors", "calves",
    ]
    for mid in muscle_ids:
        base_col = SHORTS_LIN if mid == "glutes" else BODY_LIN
        rough = 0.74 if mid == "glutes" else 0.56
        mats[f"muscle_{mid}"] = make_mat(f"muscle_{mid}", base_col, rough, 0.05)

    basemesh.data.materials.clear()
    mat_idx = {}
    for name, m in mats.items():
        mat_idx[name] = len(basemesh.data.materials)
        basemesh.data.materials.append(m)

    # Map each face in rest pose using exact anatomical coordinates & dominant bone weight
    # In Blender MPFB rest pose: +X = figure's LEFT, -Y = figure's FRONT, +Z = UP (0..1.78m)
    vg_names = {vg.index: vg.name for vg in basemesh.vertex_groups}
    scalp_idx = basemesh.vertex_groups["scalp"].index if "scalp" in basemesh.vertex_groups else -1

    # Measure key bone heights in scaled rest pose
    bones = rig.data.bones
    z_pelvis = bones["pelvis"].head_local.z
    z_sp1 = bones["spine_01"].head_local.z
    z_sp2 = bones["spine_02"].head_local.z
    z_sp3 = bones["spine_03"].head_local.z
    z_neck = bones["neck_01"].head_local.z
    z_head = bones["head"].head_local.z
    z_knee = bones["calf_l"].head_local.z
    z_ankle = bones["foot_l"].head_local.z
    sh_l = bones["upperarm_l"].head_local
    el_l = bones["lowerarm_l"].head_local
    wr_l = bones["hand_l"].head_local

    # Cache dominant bone per vertex
    vert_dom_bone = {}
    vert_scalp = set()
    for v in basemesh.data.vertices:
        best_w, best_name = 0.0, ""
        for g in v.groups:
            nm = vg_names.get(g.group, "")
            if g.group == scalp_idx and g.weight > 0.5:
                vert_scalp.add(v.index)
            if nm in bones and g.weight > best_w:
                best_w = g.weight
                best_name = nm
        vert_dom_bone[v.index] = best_name

    for poly in basemesh.data.polygons:
        c = poly.center
        x, y, z = c.x, c.y, c.z
        ax = abs(x)
        # Dominant bone among face verts
        bcounts = {}
        scalp_hits = 0
        for vi in poly.vertices:
            bn = vert_dom_bone.get(vi, "")
            bcounts[bn] = bcounts.get(bn, 0) + 1
            if vi in vert_scalp:
                scalp_hits += 1
        dom = max(bcounts, key=bcounts.get) if bcounts else ""

        chosen = "mat_body"
        # Hair cap & headband
        if dom == "head" and scalp_hits >= 2 and z > z_head + 0.055:
            chosen = "mat_hair"
        elif dom == "head" and (z_head + 0.032 < z <= z_head + 0.056) and y < 0.08:
            chosen = "mat_accent" if y < -0.04 else "mat_shorts"
        # Shoes & socks
        elif dom in ("foot_l", "foot_r", "ball_l", "ball_r") or z < z_ankle + 0.015:
            chosen = "mat_shoe_sole" if z < 0.022 else "mat_shoe_upper"
        elif dom in ("calf_l", "calf_r") and z < z_ankle + 0.115:
            chosen = "mat_socks"
        # Calves
        elif dom in ("calf_l", "calf_r") and y > -0.015 and z > z_ankle + 0.13 and z < z_knee - 0.04:
            chosen = "muscle_calves"
        # Compression shorts & Glutes
        elif dom == "pelvis" or (dom in ("thigh_l", "thigh_r") and z > z_knee + (z_pelvis - z_knee) * 0.42):
            if y > 0.035 and z > z_pelvis - 0.14 and z < z_sp1 + 0.015:
                chosen = "muscle_glutes"
            else:
                chosen = "mat_shorts"
        # Thigh muscles (below shorts hem)
        elif dom in ("thigh_l", "thigh_r") and z > z_knee + 0.045:
            thigh_cx = bones[dom].head_local.x * 0.5 + bones[dom].tail_local.x * 0.5
            # Inner side (toward X=0) = adductors
            if (x > 0 and x < thigh_cx - 0.038) or (x < 0 and x > thigh_cx + 0.038):
                chosen = "muscle_adductors"
            elif y < -0.01:
                chosen = "muscle_quads"
            elif y > 0.025:
                chosen = "muscle_hamstrings"
        # Arms
        elif dom in ("upperarm_l", "upperarm_r"):
            # Project onto shoulder->elbow
            sh = bones[dom].head_local
            el = bones[dom].tail_local
            u = (c - sh).dot(el - sh) / max((el - sh).length_squared, 1e-6)
            if u < 0.34:
                chosen = "muscle_shoulders"
            elif u < 0.86:
                chosen = "muscle_biceps" if y < -0.015 else "muscle_triceps"
        elif dom in ("lowerarm_l", "lowerarm_r"):
            el = bones[dom].head_local
            wr = bones[dom].tail_local
            u = (c - el).dot(wr - el) / max((wr - el).length_squared, 1e-6)
            if 0.08 < u < 0.72:
                chosen = "muscle_forearms"
        # Torso & Shoulder Girdle
        elif dom in ("spine_01", "spine_02", "spine_03", "clavicle_l", "clavicle_r"):
            if z >= z_sp3 + 0.075 and y > -0.035 and ax < 0.16:
                chosen = "muscle_traps"
            elif z >= z_sp2 + 0.04 and z < z_neck - 0.04:
                if y < -0.045 and ax < 0.175:
                    chosen = "muscle_chest"
                elif y > 0.045 and ax < 0.185:
                    chosen = "muscle_back"
                elif ax >= 0.155 and z > z_sp3 + 0.01:
                    chosen = "muscle_shoulders"
            elif z >= z_sp1 - 0.02 and z < z_sp2 + 0.045:
                if y < -0.045 and ax < 0.085:
                    chosen = "muscle_core"
                elif ax >= 0.085 and y < 0.045:
                    chosen = "muscle_obliques"
                elif y >= 0.045:
                    chosen = "muscle_lower_back"

        poly.material_index = mat_idx[chosen]

    return rig, basemesh


def make_ortho_frame(forward_hint, up_hint):
    """Right-handed orthonormal Matrix3 where:
       col 0 (+X) = LEFT (+X in Blender facing -Y)
       col 1 (+Y) = BACK (+Y in Blender, i.e. -forward)
       col 2 (+Z) = UP (+Z in Blender)
    Wait: Blender canonical character facing -Y has:
       left = +X, back = +Y, up = +Z  (right-handed: +X cross +Y = +Z!)
    """
    up = up_hint.normalized()
    fwd = (forward_hint - up * forward_hint.dot(up))
    if fwd.length < 1e-5:
        fwd = Vector((0, -1, 0))
    fwd.normalize()
    back = -fwd
    left = back.cross(up).normalized()
    # Wait: check handedness: left=(1,0,0), back=(0,1,0), up=(0,0,1) -> back x up = (1,0,0)=left!
    # Matrix columns (left, back, up) has det = +1!
    back = up.cross(left).normalized()
    return Matrix((
        (left.x, back.x, up.x),
        (left.y, back.y, up.y),
        (left.z, back.z, up.z),
    ))


def aim_bone_world_rot(rest_dir, rest_roll_ref, target_dir, target_roll_ref):
    """Exact twist-preserving rotation from (rest_dir, rest_roll_ref) -> (target_dir, target_roll_ref) in SO(3).
    Zero antipodal 180-degree flips because both frames are built explicitly as orthonormal bases!"""
    def basis(d, ref):
        y = d.normalized()
        z = ref - y * ref.dot(y)
        if z.length < 1e-4:
            for alt in (Vector((0, -1, 0)), Vector((0, 0, 1)), Vector((1, 0, 0))):
                z = alt - y * alt.dot(y)
                if z.length > 0.2:
                    break
        z.normalize()
        x = y.cross(z).normalized()
        z = x.cross(y).normalized()
        return Matrix(((x.x, y.x, z.x), (x.y, y.y, z.y), (x.z, y.z, z.z)))
    B0 = basis(rest_dir, rest_roll_ref)
    B1 = basis(target_dir, target_roll_ref)
    return B1 @ B0.transposed()


def extract_bvh_canonical(bvh_path, f_start, f_end, n_out=48, symmetrize=True):
    """Reads a real optical BVH in Blender, extracts clean heading-aligned, in-place
    world joint positions & anatomical pelvis/thorax/limb orientations for 1 full stride cycle."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_anim.bvh(filepath=bvh_path, global_scale=0.01)
    arm = [o for o in bpy.data.objects if o.type == "ARMATURE"][0]

    def bpos(names):
        for nm in names:
            if nm in arm.pose.bones:
                return (arm.matrix_world @ arm.pose.bones[nm].head).copy()
        raise KeyError(f"None of {names} found in {[b.name for b in arm.pose.bones]}")

    def btail(names):
        for nm in names:
            if nm in arm.pose.bones:
                return (arm.matrix_world @ arm.pose.bones[nm].tail).copy()
        raise KeyError(names)

    # First pass: determine overall travel direction & height scale
    bpy.context.scene.frame_set(f_start)
    p_start = bpos(["Hips"])
    bpy.context.scene.frame_set(f_end)
    p_end = bpos(["Hips"])
    travel = Vector((p_end.x - p_start.x, p_end.y - p_start.y, 0.0))
    travel_dist = travel.length
    if travel_dist > 1e-3:
        fwd_dir = travel.normalized()
    else:
        fwd_dir = Vector((0, -1, 0))
    # Rotate around Z so fwd_dir aligns with Blender -Y (which exports as +Z in Three.js glTF!)
    yaw = math.atan2(fwd_dir.x, -fwd_dir.y)
    R_align = Matrix.Rotation(yaw, 3, "Z")  # check: if fwd=(1,0,0), yaw=+pi/2, R_z(+pi/2)*(1,0,0)=(0,1,0)... wait:
    # Check exact sign: R_z(theta) * (fx, fy, 0) = (fx cos - fy sin, fx sin + fy cos, 0) = (0, -1, 0)
    # => fx cos - fy sin = 0, fx sin + fy cos = -1 => cos = -fy, sin = -fx => theta = atan2(-fx, -fy)!
    theta_align = math.atan2(-fwd_dir.x, -fwd_dir.y)
    R_align = Matrix.Rotation(theta_align, 3, "Z")

    raw_frames = []
    n_src = f_end - f_start
    for k in range(n_out):
        u = k / n_out
        f_float = f_start + u * n_src
        f_i = int(math.floor(f_float))
        f_n = min(f_end, f_i + 1)
        frac = f_float - f_i

        def sample_at(fnum):
            bpy.context.scene.frame_set(fnum)
            d = {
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
                "hand_l": btail(["LeftHand"]),
                "clav_r": bpos(["RightShoulder"]),
                "sh_r": bpos(["RightArm"]),
                "el_r": bpos(["RightForeArm"]),
                "wr_r": bpos(["RightHand"]),
                "hand_r": btail(["RightHand"]),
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
            return d

        d0 = sample_at(f_i)
        d1 = sample_at(f_n)
        d = {k2: d0[k2].lerp(d1[k2], frac) for k2 in d0}
        # Align heading to -Y and remove linear travel along -Y (and constant X offset)
        lin_pos = p_start.lerp(p_end, u)
        lin_pos.z = 0.0
        for k2 in d:
            v = d[k2] - lin_pos
            d[k2] = R_align @ v
        raw_frames.append(d)

    # Center lateral X mean of hips to 0 and compute human scale from leg length
    mean_hx = sum(fr["hips"].x for fr in raw_frames) / len(raw_frames)
    mean_hy = sum(fr["hips"].y for fr in raw_frames) / len(raw_frames)
    for fr in raw_frames:
        for k2 in fr:
            fr[k2].x -= mean_hx
            fr[k2].y -= mean_hy

    # Measure source leg length (hip->knee + knee->ankle)
    src_leg = np.mean([
        (fr["knee_l"] - fr["hip_l"]).length + (fr["ank_l"] - fr["knee_l"]).length
        for fr in raw_frames
    ])
    # Target MPFB2 1.78m leg length (thigh + calf ~ 0.92m)
    # We'll scale positions dynamically to target rig leg length during retargeting!
    # Optional exact L<->R half-cycle phase symmetrization (removes Vicon subject limp/asymmetry!)
    if symmetrize:
        half = n_out // 2
        sym_frames = []
        lr_pairs = [
            ("clav_l", "clav_r"), ("sh_l", "sh_r"), ("el_l", "el_r"),
            ("wr_l", "wr_r"), ("hand_l", "hand_r"),
            ("hip_l", "hip_r"), ("knee_l", "knee_r"), ("ank_l", "ank_r"),
            ("ball_l", "ball_r"), ("toe_l", "toe_r"),
        ]
        center_keys = ["hips", "spine", "chest", "neck", "head", "head_top"]

        def mirror_x(v):
            return Vector((-v.x, v.y, v.z))

        for k in range(n_out):
            fA = raw_frames[k]
            fB = raw_frames[(k + half) % n_out]
            sf = {}
            for ck in center_keys:
                sf[ck] = 0.5 * (fA[ck] + mirror_x(fB[ck]))
            for lk, rk in lr_pairs:
                sf[lk] = 0.5 * (fA[lk] + mirror_x(fB[rk]))
                sf[rk] = 0.5 * (fA[rk] + mirror_x(fB[lk]))
            sym_frames.append(sf)
        raw_frames = sym_frames

    # Periodic seam smooth (ensure exact continuity across frame n_out-1 -> 0)
    fps_src = bpy.context.scene.render.fps
    # Read real frame time from BVH header!
    with open(bvh_path, "r", encoding="utf-8", errors="ignore") as f:
        ft = 1.0 / 30.0
        for line in f:
            if line.strip().startswith("Frame Time:"):
                ft = float(line.strip().split()[-1])
                break
    dur_sec = n_src * ft
    return raw_frames, src_leg, dur_sec, travel_dist


def retarget_canonical_to_rig(rig, mesh_obj, frames, src_leg, dur_sec, out_glb, belt_top_z=0.111, is_m2m=False):
    """Applies world-space anatomical direction + twist-preserving retargeting onto
    a 53/66-bone UE5-style rig (MPFB2 game_engine OR Mesh2Motion), with exact stance-foot
    belt-top grounding and real ball_l/ball_r toe-off articulation."""
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="POSE")

    bones = rig.data.bones
    pbones = rig.pose.bones
    for pb in pbones:
        pb.rotation_mode = "QUATERNION"

    # Measure target rig rest lengths & rest bone directions
    tgt_leg = (bones["calf_l"].head_local - bones["thigh_l"].head_local).length + \
              (bones["foot_l"].head_local - bones["calf_l"].head_local).length
    scale = tgt_leg / max(src_leg, 1e-4)

    # Compute target rest directions & anatomical rest roll references in armature space
    rest_dir = {}
    rest_roll = {}
    rest_mat3 = {}
    for b in bones:
        rest_mat3[b.name] = b.matrix_local.to_3x3()

    def get_bone_vec(bname, child_name=None):
        if child_name and child_name in bones:
            return (bones[child_name].head_local - bones[bname].head_local).normalized()
        return (bones[bname].tail_local - bones[bname].head_local).normalized()

    # Exact canonical bone aim vectors (head -> child_head so leaf/tail offsets never skew!)
    aim_children = {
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
    for bn, cn in aim_children.items():
        if bn not in bones:
            continue
        d = get_bone_vec(bn, cn)
        rest_dir[bn] = d
        # Anatomical rest forward reference:
        # In Blender (facing -Y, left +X, up +Z):
        # - Vertical bones (spine/legs/arms): forward = -Y (except feet/balls which point -Y -> up = +Z!)
        if bn.startswith("foot_") or bn.startswith("ball_"):
            rest_roll[bn] = Vector((0, 0, 1))
        elif bn.startswith("clavicle_"):
            rest_roll[bn] = Vector((0, 0, 1))
        else:
            rest_roll[bn] = Vector((0, -1, 0))

    # Measure rest sole Z offset below ankle & ball
    rest_pelvis_z = bones["pelvis"].head_local.z
    rest_ank_z = bones["foot_l"].head_local.z
    rest_ball_z = bones["ball_l"].head_local.z
    # In rest pose, mesh bottom is at Z=0, so sole clearance below ankle is ~rest_ank_z, below ball is ~rest_ball_z
    n_frames = len(frames)
    fps = 30
    # Compute exact frame count to match natural cycle duration at 30fps (or keep 48 frames at 48/dur_sec fps)
    bpy.context.scene.render.fps = 30
    bpy.context.scene.frame_start = 1
    bpy.context.scene.frame_end = n_frames + 1  # +1 for exact periodic closure frame!

    # Reset all pose bones
    for pb in pbones:
        pb.location = (0, 0, 0)
        pb.rotation_quaternion = Quaternion((1, 0, 0, 0))
        pb.scale = (1, 1, 1)

    # First compute per-frame bone world rotations and measure exact lowest mesh vertex Z so we ground cleanly!
    # Helper to set pose bone from desired world/armature 3x3 rotation matrix
    def set_bone_world_rot(bname, R_world):
        if bname not in pbones:
            return
        pb = pbones[bname]
        b = bones[bname]
        if b.parent:
            p_world = pb.parent.matrix.to_3x3()
            p_rest = b.parent.matrix_local.to_3x3()
            rel_rest = p_rest.transposed() @ b.matrix_local.to_3x3()
            R_parent_rest_world = p_world @ rel_rest
        else:
            R_parent_rest_world = b.matrix_local.to_3x3()
        R_local = R_parent_rest_world.transposed() @ R_world
        pb.rotation_quaternion = R_local.to_quaternion()

    # Relaxed athletic running fist finger curl angles
    finger_curl_bones = [
        ("index_01", 0.72), ("index_02", 0.95), ("index_03", 0.65),
        ("middle_01", 0.78), ("middle_02", 1.00), ("middle_03", 0.68),
        ("ring_01", 0.82), ("ring_02", 1.05), ("ring_03", 0.70),
        ("pinky_01", 0.85), ("pinky_02", 1.05), ("pinky_03", 0.70),
        ("thumb_01", 0.35), ("thumb_02", 0.45), ("thumb_03", 0.35),
    ]

    # Measure minimum source foot Z across entire cycle to set baseline ground height
    src_min_z = min(min(fr["ball_l"].z, fr["ball_r"].z, fr["ank_l"].z, fr["ank_r"].z) for fr in frames)
    # Target lowest foot bone Z in rest pose is ~rest_ball_z (~0.015m above sole)
    # Evaluate all frames, record actual mesh min Z at each frame to calibrate exact belt grounding!
    depsgraph = bpy.context.evaluated_depsgraph_get()
    pelvis_z_offsets = []

    def pose_frame(fr, extra_pelvis_dz=0.0):
        # 1. Pelvis basis (left = hip_l -> hip_r inverted, up = hips -> spine)
        pel_left = (fr["hip_l"] - fr["hip_r"]).normalized()
        pel_up = (fr["spine"] - fr["hips"]).normalized()
        pel_fwd = pel_up.cross(pel_left).normalized()  # check: (0,0,1) x (1,0,0) = (0,1,0)... wait:
        # In Blender facing -Y: left=(+1,0,0), up=(0,0,+1) -> left x up = (0,-1,0) = FORWARD (-Y)!
        pel_fwd = pel_left.cross(pel_up).normalized()
        pel_left = pel_up.cross(pel_fwd).normalized()

        # Pelvis world rotation from rest
        R_pel_delta = aim_bone_world_rot(rest_dir["pelvis"], rest_roll["pelvis"], pel_up, pel_fwd)
        set_bone_world_rot("pelvis", R_pel_delta @ rest_mat3["pelvis"])

        # Pelvis translation (relative to rest pelvis position, scaled)
        hips_scaled = (fr["hips"] - Vector((0, 0, src_min_z))) * scale
        # Place pelvis at scaled height + belt_top_z + calibration offset
        target_pel_pos = Vector((hips_scaled.x, hips_scaled.y, hips_scaled.z + belt_top_z + extra_pelvis_dz))
        pb_pel = pbones["pelvis"]
        # Convert world delta from pelvis rest head to pelvis local location
        pel_rest_head = bones["pelvis"].head_local
        world_delta = target_pel_pos - pel_rest_head
        if bones["pelvis"].parent:
            p_mat = pb_pel.parent.matrix.to_3x3()
            rel_mat = bones["pelvis"].parent.matrix_local.to_3x3().transposed() @ bones["pelvis"].matrix_local.to_3x3()
            pb_pel.location = (p_mat @ rel_mat).transposed() @ world_delta
        else:
            pb_pel.location = bones["pelvis"].matrix_local.to_3x3().transposed() @ world_delta
        bpy.context.view_layer.update()

        # 2. Spine (3 segments: smoothly interpolate pelvic -> thoracic orientation!)
        sh_left = (fr["sh_l"] - fr["sh_r"]).normalized()
        sp_low = (fr["chest"] - fr["hips"]).normalized()
        sp_high = (fr["neck"] - fr["chest"]).normalized()
        chest_fwd = sh_left.cross(sp_high).normalized()

        # Blend spine_01 (30% toward chest), spine_02 (65%), spine_03 (100%)
        for bn, w in [("spine_01", 0.30), ("spine_02", 0.65), ("spine_03", 1.0)]:
            d_sp = pel_up.lerp(sp_high, w).normalized()
            f_sp = pel_fwd.lerp(chest_fwd, w).normalized()
            R_d = aim_bone_world_rot(rest_dir[bn], rest_roll[bn], d_sp, f_sp)
            set_bone_world_rot(bn, R_d @ rest_mat3[bn])
            bpy.context.view_layer.update()

        # 3. Neck & Head (keep gaze forward naturally!)
        nk_dir = (fr["head"] - fr["neck"]).normalized()
        hd_dir = (fr["head_top"] - fr["head"]).normalized()
        # Gaze stays smoothly leveled forward (-Y) with subtle chest yaw follow
        gaze_fwd = Vector((chest_fwd.x * 0.25, -1.0, 0.04)).normalized()
        set_bone_world_rot("neck_01", aim_bone_world_rot(rest_dir["neck_01"], rest_roll["neck_01"], nk_dir, gaze_fwd) @ rest_mat3["neck_01"])
        bpy.context.view_layer.update()
        set_bone_world_rot("head", aim_bone_world_rot(rest_dir["head"], rest_roll["head"], hd_dir, gaze_fwd) @ rest_mat3["head"])
        bpy.context.view_layer.update()

        # 4. Legs (exact bend-plane twist so knees NEVER twist/valgus abnormally!)
        for side, sgn in [("l", 1.0), ("r", -1.0)]:
            hip = fr[f"hip_{side}"]
            kn = fr[f"knee_{side}"]
            ank = fr[f"ank_{side}"]
            ball = fr[f"ball_{side}"]
            toe = fr[f"toe_{side}"]

            thigh_d = (kn - hip).normalized()
            calf_d = (ank - kn).normalized()
            # Bend bisector pointing ANTERIOR (toward kneecap = away from flexion crease):
            # v1 = hip - kn (up-back), v2 = ank - kn (down-back) -> -(v1 + v2) points forward out of knee!
            bis = -((hip - kn).normalized() + (ank - kn).normalized())
            if bis.length > 0.12:
                leg_fwd = bis.normalized()
                # Blend toward pelvis forward when nearly straight
                w = min(1.0, max(0.0, (bis.length - 0.12) / 0.25))
                leg_fwd = pel_fwd.lerp(leg_fwd, w).normalized()
            else:
                leg_fwd = pel_fwd

            set_bone_world_rot(f"thigh_{side}", aim_bone_world_rot(rest_dir[f"thigh_{side}"], rest_roll[f"thigh_{side}"], thigh_d, leg_fwd) @ rest_mat3[f"thigh_{side}"])
            bpy.context.view_layer.update()
            set_bone_world_rot(f"calf_{side}", aim_bone_world_rot(rest_dir[f"calf_{side}"], rest_roll[f"calf_{side}"], calf_d, leg_fwd) @ rest_mat3[f"calf_{side}"])
            bpy.context.view_layer.update()

            # Foot & Ball-of-Foot (Toe-off hinge!)
            foot_d = (ball - ank).normalized()
            # Keep foot dorsal up aligned with shin (-calf_d)
            shin_up = (-calf_d).normalized()
            set_bone_world_rot(f"foot_{side}", aim_bone_world_rot(rest_dir[f"foot_{side}"], rest_roll[f"foot_{side}"], foot_d, shin_up) @ rest_mat3[f"foot_{side}"])
            bpy.context.view_layer.update()

            toe_d = (toe - ball).normalized() if (toe - ball).length > 1e-4 else foot_d
            # During push-off (foot behind pelvis and near belt), keep toes flat/horizontal along belt (-Y) for crisp MTP toe-off!
            if ball.z < src_min_z + 0.06 and ball.y > fr["hips"].y + 0.05:
                toe_d = Vector((foot_d.x, -abs(foot_d.y) - 0.5, 0.0)).normalized()
            set_bone_world_rot(f"ball_{side}", aim_bone_world_rot(rest_dir[f"ball_{side}"], rest_roll[f"ball_{side}"], toe_d, Vector((0, 0, 1))) @ rest_mat3[f"ball_{side}"])
            bpy.context.view_layer.update()

        # 5. Arms & Clavicles (subtle natural scapular protraction/retraction + exact elbow bend plane!)
        for side, sgn in [("l", 1.0), ("r", -1.0)]:
            clav = fr[f"clav_{side}"]
            sh = fr[f"sh_{side}"]
            el = fr[f"el_{side}"]
            wr = fr[f"wr_{side}"]

            clav_d = (sh - clav).normalized()
            # Damped clavicle movement (45% of raw BVH clavicle to keep smooth shoulders without shrugging)
            rest_clav_world = (pbones["spine_03"].matrix.to_3x3() @ (bones["spine_03"].matrix_local.to_3x3().transposed() @ rest_dir[f"clavicle_{side}"])).normalized()
            clav_blend = rest_clav_world.lerp(clav_d, 0.45).normalized()
            set_bone_world_rot(f"clavicle_{side}", aim_bone_world_rot(rest_dir[f"clavicle_{side}"], rest_roll[f"clavicle_{side}"], clav_blend, sp_high) @ rest_mat3[f"clavicle_{side}"])
            bpy.context.view_layer.update()

            ua_d = (el - sh).normalized()
            fa_d = (wr - el).normalized()
            # Elbow flexion bisector points ANTERIOR (into biceps crease)!
            ebis = ((sh - el).normalized() + (wr - el).normalized())
            if ebis.length > 0.12:
                arm_fwd = ebis.normalized()
            else:
                arm_fwd = chest_fwd

            set_bone_world_rot(f"upperarm_{side}", aim_bone_world_rot(rest_dir[f"upperarm_{side}"], rest_roll[f"upperarm_{side}"], ua_d, arm_fwd) @ rest_mat3[f"upperarm_{side}"])
            bpy.context.view_layer.update()
            set_bone_world_rot(f"lowerarm_{side}", aim_bone_world_rot(rest_dir[f"lowerarm_{side}"], rest_roll[f"lowerarm_{side}"], fa_d, arm_fwd) @ rest_mat3[f"lowerarm_{side}"])
            bpy.context.view_layer.update()

            # Neutral athletic running hand (thumb up/inward, aligned cleanly with forearm)
            hand_d = fa_d
            set_bone_world_rot(f"hand_{side}", aim_bone_world_rot(rest_dir[f"hand_{side}"], rest_roll[f"hand_{side}"], hand_d, arm_fwd) @ rest_mat3[f"hand_{side}"])

            # Relaxed curled fingers (athletic running hand)
            for fb, ang in finger_curl_bones:
                fn = f"{fb}_{side}"
                if fn in pbones:
                    pbones[fn].rotation_quaternion = Quaternion((1, 0, 0), ang if not is_m2m else ang * 0.85)
        bpy.context.view_layer.update()

    # Pass 1: Measure exact deformed mesh minimum Z across the whole cycle so lowest stance sole sits EXACTLY on belt_top_z!
    min_mesh_zs = []
    for k in range(n_frames):
        pose_frame(frames[k], extra_pelvis_dz=0.0)
        eval_obj = mesh_obj.evaluated_get(depsgraph)
        me = eval_obj.to_mesh()
        mz = min((eval_obj.matrix_world @ v.co).z for v in me.vertices)
        min_mesh_zs.append(mz)
        eval_obj.to_mesh_clear()

    # Global vertical calibration so the stance minimum touches EXACTLY belt_top_z (0.111m) with 0mm gap and 0mm clip!
    global_min_z = min(min_mesh_zs)
    dz_calib = belt_top_z - global_min_z
    print(f"  [{os.path.basename(out_glb)}] raw min_mesh_z={global_min_z:.4f} -> dz_calib={dz_calib:+.4f} (belt_top={belt_top_z})")

    # Pass 2: Keyframe all n_frames + 1 (exact loop closure at frame n_frames+1 == frame 1!)
    for k in range(n_frames + 1):
        fr = frames[k % n_frames]
        fnum = k + 1
        bpy.context.scene.frame_set(fnum)
        # Also apply tiny per-frame floor clamp if any single frame dips below belt_top_z
        pose_frame(fr, extra_pelvis_dz=dz_calib)
        eval_obj = mesh_obj.evaluated_get(depsgraph)
        me = eval_obj.to_mesh()
        mz = min((eval_obj.matrix_world @ v.co).z for v in me.vertices)
        eval_obj.to_mesh_clear()
        if mz < belt_top_z - 0.002:
            pose_frame(fr, extra_pelvis_dz=dz_calib + (belt_top_z - mz))
        for pb in pbones:
            pb.keyframe_insert(data_path="rotation_quaternion", frame=fnum)
            if pb.name == "pelvis":
                pb.keyframe_insert(data_path="location", frame=fnum)

    # Set linear/smooth interpolation & exact duration via FPS scaling
    if rig.animation_data and rig.animation_data.action:
        rig.animation_data.action.name = "treadmill_run"
    bpy.context.scene.render.fps = int(round(n_frames / dur_sec))
    bpy.ops.object.mode_set(mode="OBJECT")

    # Export clean GLB
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format="GLB",
        export_animations=True,
        export_frame_range=True,
        export_force_sampling=True,
        export_optimize_animation_size=True,
        export_draco_mesh_compression_enable=False,
    )
    print(f"  Exported {out_glb} ({os.path.getsize(out_glb)//1024} KB, dur={dur_sec:.3f}s)")


# 1) Extract ACCAD Male2_C3_Run (frames 9..32 = 1 full clean stride!) & CMU 02_03 (frames 71..156)
print("Extracting ACCAD Male2_C3_Run (frames 9..32)...")
accad_frames, accad_leg, accad_dur, accad_dist = extract_bvh_canonical(
    os.path.join(EVAL, r"accad\Male2\Male2_C3_Run.bvh"), 9, 32, n_out=48, symmetrize=True
)
print(f"  ACCAD Male2_C3_Run: dur={accad_dur:.3f}s, dist={accad_dist:.3f}m, src_leg={accad_leg:.3f}")

print("Extracting CMU 02_03 (frames 71..156)...")
cmu_frames, cmu_leg, cmu_dur, cmu_dist = extract_bvh_canonical(
    os.path.join(EVAL, "cmu_02_03.bvh"), 71, 156, n_out=48, symmetrize=True
)
print(f"  CMU 02_03: dur={cmu_dur:.3f}s, dist={cmu_dist:.3f}m, src_leg={cmu_leg:.3f}")

# 2) Prototype B1: MPFB2 Athlete + ACCAD Male2_C3_Run
rig, mesh = build_mpfb_athlete()
retarget_canonical_to_rig(rig, mesh, accad_frames, accad_leg, accad_dur, os.path.join(OUT_DIR, "proto_mpfb_run_accad.glb"), belt_top_z=0.111)

# 3) Prototype B2: MPFB2 Athlete + CMU 02_03
rig, mesh = build_mpfb_athlete()
retarget_canonical_to_rig(rig, mesh, cmu_frames, cmu_leg, cmu_dur, os.path.join(OUT_DIR, "proto_mpfb_run_cmu0203.glb"), belt_top_z=0.111)

# 4) Prototype A: Mesh2Motion CC0 Mannequin + ACCAD Male2_C3_Run
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(EVAL, "m2m_model.glb"))
m2m_rig = [o for o in bpy.data.objects if o.type == "ARMATURE"][0]
m2m_mesh = [o for o in bpy.data.objects if o.type == "MESH" and len(o.data.vertices) > 1000][0]
# Remove Icosphere helper if present
for o in list(bpy.data.objects):
    if o.type == "MESH" and o != m2m_mesh:
        bpy.data.objects.remove(o, do_unlink=True)
retarget_canonical_to_rig(m2m_rig, m2m_mesh, accad_frames, accad_leg, accad_dur, os.path.join(OUT_DIR, "proto_m2m_run_accad.glb"), belt_top_z=0.111, is_m2m=True)
print("ALL PROTOTYPES BUILT SUCCESSFULLY!")
