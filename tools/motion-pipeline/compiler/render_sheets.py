"""
Headless Blender 4.5 Multi-Angle Contact Sheet & Side-by-Side GIF Renderer (`render_sheets.py`).

Renders decoded `.shanim` clips on `public/studio3d/forma_skinned_v2.glb` WITH:
  1. Geometric studio equipment proxies driven directly by `.shanim` EquipmentTracks
     (floorMat, treadmill, flatBench, benchRack, barbell, dumbbellL/R, kettlebell,
      cableTower + taut cable + attachment, legPress + sled, pecDeck + arms).
  2. Exact finger phalanx grip poses (`HAND_GRIP_PROFILES`) matching `FormaSkinnedRig.ts`.
  3. Single-continuous-shot `Ref Video` comparison strip (zero camera-cut splicing).

All temporary/output images live strictly outside Git under
`C:\\Users\\palac\\.cache\\superhabits-motion\\`.
"""

from __future__ import annotations

import json
import math
import subprocess
import tempfile
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any

import cv2
import numpy as np
from PIL import Image, ImageDraw
from scipy.spatial.transform import Rotation

from . import (
    BLENDER_EXE,
    EQUIP_MJCF_DIR,
    GLB_PATH,
    HAND_GRIP_IDS,
    MP_HEAVY_MODEL,
    SHANIM_ACTIVE_BONES,
    SHEETS_CACHE_DIR,
    load_rest_spec,
    quat_xyzw_to_wxyz,
)
from .content_cache import (
    POSE_CACHE_DIR,
    digest,
    file_digest,
    read_record,
    write_record,
)
from .shanim_encoder import EquipBindingSpec, decode_shanim_clip
from .video_extractor import (
    _video_key,
    detect_shots_and_motion,
    rank_shots_by_pose_kinetics,
)

# Camera presets matching reboot/workout/studio3d/cameraAngles.ts
CAMERA_ANGLES: list[tuple[str, float, float, float]] = [
    ("3/4", 0.72, 1.24, 1.00),
    ("Side", math.pi / 2 - 0.14, 1.34, 1.05),
    ("Front", 0.0, 1.32, 1.02),
    ("Rear", math.pi - 0.28, 1.28, 1.05),
]

BLENDER_WORKER_SCRIPT = r'''
import json, math, os, sys
import bpy
from mathutils import Euler, Matrix, Quaternion, Vector

argv = sys.argv[sys.argv.index("--") + 1:]
cfg = json.loads(open(argv[0], "r", encoding="utf-8").read())

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=cfg["glbPath"])

scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE"
scene.render.resolution_x = cfg.get("cellW", 280)
scene.render.resolution_y = cfg.get("cellH", 280)
scene.render.film_transparent = False
if hasattr(scene.eevee, "taa_render_samples"):
    scene.eevee.taa_render_samples = 16

world = bpy.data.worlds.new("StudioWorld")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
if bg:
    bg.inputs[0].default_value = (0.075, 0.095, 0.16, 1.0)
    bg.inputs[1].default_value = 0.9

def make_mat(name, rgba, metallic=0.0, roughness=0.55):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
    return mat

MAT_FLOOR = make_mat("FloorMat", (0.14, 0.17, 0.24, 1.0), 0.0, 0.85)
MAT_PAD = make_mat("PadMat", (0.12, 0.15, 0.23, 1.0), 0.0, 0.65)
MAT_MAT = make_mat("ExerciseMat", (0.18, 0.42, 0.36, 1.0), 0.0, 0.72)
MAT_STEEL = make_mat("SteelMat", (0.72, 0.76, 0.82, 1.0), 0.85, 0.28)
MAT_FRAME = make_mat("FrameMat", (0.19, 0.23, 0.32, 1.0), 0.45, 0.42)
MAT_PLATE = make_mat("PlateMat", (0.85, 0.31, 0.21, 1.0), 0.10, 0.45)
MAT_IRON = make_mat("IronMat", (0.15, 0.17, 0.22, 1.0), 0.40, 0.50)

def g2b_pos(p):
    # glTF (x, y, z) -> Blender (x, -z, y)
    return Vector((float(p[0]), -float(p[2]), float(p[1])))

def g2b_quat(q_xyzw):
    # glTF [x, y, z, w] -> Blender Quaternion (w, x, -z, y)
    qx, qy, qz, qw = [float(v) for v in q_xyzw]
    return Quaternion((qw, qx, -qz, qy)).normalized()

def make_box(name, center_gltf, half_extents_gltf, mat, parent=None, euler_gltf=None):
    bpy.ops.mesh.primitive_cube_add(size=2.0)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (half_extents_gltf[0], half_extents_gltf[2], half_extents_gltf[1])
    obj.location = g2b_pos(center_gltf)
    if euler_gltf:
        e = Euler(euler_gltf, "XYZ").to_quaternion()
        obj.rotation_mode = "QUATERNION"
        obj.rotation_quaternion = g2b_quat((e.x, e.y, e.z, e.w))
    obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj

def make_cyl(name, center_gltf, radius, half_len, axis_gltf, mat, parent=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=radius, depth=half_len * 2.0)
    obj = bpy.context.active_object
    obj.name = name
    obj.location = g2b_pos(center_gltf)
    obj.rotation_mode = "QUATERNION"
    if axis_gltf == "x":
        obj.rotation_quaternion = Quaternion((0.7071068, 0.0, 0.7071068, 0.0))
    elif axis_gltf == "z":
        obj.rotation_quaternion = Quaternion((0.7071068, 0.7071068, 0.0, 0.0))
    else:
        obj.rotation_quaternion = Quaternion((1.0, 0.0, 0.0, 0.0))
    obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj

# Studio floor disc
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=2.4, depth=0.02, location=(0.0, 0.0, -0.01))
floor_obj = bpy.context.active_object
floor_obj.data.materials.append(MAT_FLOOR)

# Lighting
def add_area(name, loc, target, energy, color):
    ldata = bpy.data.lights.new(name=name, type="AREA")
    ldata.energy = energy
    ldata.size = 2.6
    ldata.color = color
    lobj = bpy.data.objects.new(name, ldata)
    scene.collection.objects.link(lobj)
    lobj.location = loc
    lobj.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

add_area("KeyLight", (3.2, -4.0, 4.8), (0, 0, 0.9), 420.0, (1.0, 0.95, 0.89))
add_area("RimLight", (-3.5, 3.5, 3.8), (0, 0, 0.9), 260.0, (0.58, 0.76, 1.0))
add_area("FillLight", (-2.4, -3.6, 1.8), (0, 0, 0.9), 140.0, (1.0, 0.75, 0.58))

# Build static/dynamic equipment proxies
eq_objects = {}
bindings = cfg.get("equipmentBindings", [])
for b in bindings:
    sid = b["stationId"]
    root_empty = bpy.data.objects.new(f"eq_{sid}", None)
    scene.collection.objects.link(root_empty)
    root_empty.rotation_mode = "QUATERNION"
    rt = b.get("rootTransform")
    if rt and "pos" in rt:
        root_empty.location = g2b_pos(rt["pos"])
    if rt and "eulerXYZ" in rt:
        e = Euler(rt["eulerXYZ"], "XYZ").to_quaternion()
        root_empty.rotation_quaternion = g2b_quat((e.x, e.y, e.z, e.w))

    if sid == "floorMat":
        make_box("mat_slab", [0, 0.012, 0], [0.42, 0.012, 0.97], MAT_MAT, root_empty)
    elif sid == "treadmill":
        make_box("tm_deck", [0, 0.056, 0.02], [0.39, 0.055, 0.81], MAT_FRAME, root_empty)
        make_box("tm_up_l", [0.35, 0.51, 0.68], [0.029, 0.47, 0.036], MAT_FRAME, root_empty, [-0.14, 0, 0])
        make_box("tm_up_r", [-0.35, 0.51, 0.68], [0.029, 0.47, 0.036], MAT_FRAME, root_empty, [-0.14, 0, 0])
        make_box("tm_console", [0, 0.97, 0.62], [0.38, 0.065, 0.125], MAT_PAD, root_empty, [0.38, 0, 0])
    elif sid == "flatBench":
        dy = 0.24 if b.get("mode") == "elevated" else 0.0
        make_box("fb_pad", [0, 0.398 + dy, -0.02], [0.16, 0.042, 0.61], MAT_PAD, root_empty)
        make_box("fb_frame", [0, 0.326 + dy, -0.02], [0.041, 0.034, 0.53], MAT_FRAME, root_empty)
        make_box("fb_leg_f", [0, 0.175 + dy * 0.5, 0.42], [0.21, 0.175 + dy * 0.5, 0.037], MAT_FRAME, root_empty)
        make_box("fb_leg_r", [0, 0.175 + dy * 0.5, -0.46], [0.21, 0.175 + dy * 0.5, 0.037], MAT_FRAME, root_empty)
    elif sid == "benchRack":
        make_box("rack_up_l", [0.54, 0.68, -0.46], [0.034, 0.68, 0.034], MAT_FRAME, root_empty, [0.06, 0, 0])
        make_box("rack_up_r", [-0.54, 0.68, -0.46], [0.034, 0.68, 0.034], MAT_FRAME, root_empty, [0.06, 0, 0])
        make_box("rack_cross", [0, 0.045, -0.56], [0.57, 0.027, 0.032], MAT_FRAME, root_empty)
    elif sid == "barbell":
        make_cyl("bb_shaft", [0, 0, 0], 0.0172, 0.62, "x", MAT_STEEL, root_empty)
        make_cyl("bb_plate_l", [0.70, 0, 0], 0.205, 0.055, "x", MAT_PLATE, root_empty)
        make_cyl("bb_plate_r", [-0.70, 0, 0], 0.205, 0.055, "x", MAT_PLATE, root_empty)
    elif sid in ("dumbbellL", "dumbbellR"):
        make_cyl(f"{sid}_shaft", [0, 0, 0], 0.020, 0.09, "x", MAT_STEEL, root_empty)
        make_cyl(f"{sid}_hp", [0.11, 0, 0], 0.072, 0.040, "x", MAT_IRON, root_empty)
        make_cyl(f"{sid}_hn", [-0.11, 0, 0], 0.072, 0.040, "x", MAT_IRON, root_empty)
    elif sid in ("kettlebell", "kettlebellR"):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.122, location=g2b_pos([0, -0.115, 0]))
        sph = bpy.context.active_object
        sph.data.materials.append(MAT_IRON)
        sph.parent = root_empty
        make_cyl(f"{sid}_handle", [0, 0.050, 0], 0.016, 0.066, "x", MAT_STEEL, root_empty)
    elif sid == "cableTower":
        make_box("ct_up_l", [0.34, 1.09, 1.08], [0.031, 1.09, 0.031], MAT_FRAME, root_empty)
        make_box("ct_up_r", [-0.34, 1.09, 1.08], [0.031, 1.09, 0.031], MAT_FRAME, root_empty)
        make_box("ct_base", [0, 0.034, 1.08], [0.40, 0.033, 0.24], MAT_FRAME, root_empty)
        stack = make_box("ct_stack", [0, 0.36, 1.08], [0.19, 0.16, 0.07], MAT_IRON, root_empty)
        eq_objects["cableStack"] = stack
        if b.get("showLatThighPad"):
            make_box("ct_lat_base", [0, 0.022, 0.79], [0.030, 0.021, 0.29], MAT_FRAME, root_empty)
            make_box("ct_lat_post", [0, 0.3175, 0.52], [0.026, 0.3175, 0.026], MAT_FRAME, root_empty)
            make_box("ct_lat_boom", [0, 0.630, 0.39], [0.027, 0.024, 0.15], MAT_FRAME, root_empty)
            make_cyl("lat_pad", [0, 0.630, 0.250], 0.052, 0.190, "x", MAT_PAD, root_empty)
        if b.get("showCableFootPlate"):
            make_box("ct_fp_base", [0, 0.040, 0.82], [0.0375, 0.026, 0.25], MAT_FRAME, root_empty)
            make_box("ct_fp_cross", [0, 0.080, 0.59], [0.180, 0.023, 0.025], MAT_FRAME, root_empty)
            make_box("foot_plate_l", [0.155, 0.220, 0.620], [0.0725, 0.150, 0.013], MAT_FRAME, root_empty, [0.42, 0, 0])
            make_box("foot_plate_r", [-0.155, 0.220, 0.620], [0.0725, 0.150, 0.013], MAT_FRAME, root_empty, [0.42, 0, 0])
        bar_w = 0.10 if b.get("cableAttachment") == "cableVGrip" else 0.42
        att_bar = make_cyl("ct_att_bar", [0, 1.4, 0.3], 0.018, bar_w, "x", MAT_STEEL, root_empty)
        eq_objects["cableAttBar"] = att_bar
        strand = make_cyl("ct_strand", [0, 1.4, 0.5], 0.006, 0.5, "y", MAT_STEEL, root_empty)
        eq_objects["cableStrand"] = strand
    elif sid == "legPress":
        make_box("lp_seat", [0, 0.20, 0.04], [0.21, 0.04, 0.16], MAT_PAD, root_empty)
        make_box("lp_back", [0, 0.42, -0.36], [0.21, 0.04, 0.39], MAT_PAD, root_empty, [0.72, 0, 0])
        sled = make_box("lp_sled", [0, 0.595, 0.412], [0.32, 0.23, 0.033], MAT_FRAME, root_empty, [-0.78, 0, 0])
        eq_objects["legPressSled"] = sled
    elif sid == "pecDeck":
        make_box("pd_seat", [0, 0.46, 0.16], [0.18, 0.038, 0.17], MAT_PAD, root_empty)
        make_box("pd_back", [0, 0.92, 0.02], [0.15, 0.36, 0.039], MAT_PAD, root_empty)
        make_box("pd_tower", [0, 0.96, -0.52], [0.28, 0.94, 0.12], MAT_FRAME, root_empty)
        armL_piv = bpy.data.objects.new("pd_armL_piv", None)
        scene.collection.objects.link(armL_piv)
        armL_piv.parent = root_empty
        armL_piv.location = g2b_pos([0.26, 1.82, 0.16])
        armL_piv.rotation_mode = "QUATERNION"
        make_cyl("pd_grip_l", [0, -0.84, 0.44], 0.023, 0.14, "y", MAT_STEEL, armL_piv)
        armR_piv = bpy.data.objects.new("pd_armR_piv", None)
        scene.collection.objects.link(armR_piv)
        armR_piv.parent = root_empty
        armR_piv.location = g2b_pos([-0.26, 1.82, 0.16])
        armR_piv.rotation_mode = "QUATERNION"
        make_cyl("pd_grip_r", [0, -0.84, 0.44], 0.023, 0.14, "y", MAT_STEEL, armR_piv)
        eq_objects["pecArmL"] = armL_piv
        eq_objects["pecArmR"] = armR_piv
    elif sid == "abWheel":
        ab_piv = bpy.data.objects.new("abWheelMover", None)
        scene.collection.objects.link(ab_piv)
        ab_piv.parent = root_empty
        ab_piv.location = g2b_pos([0.0, 0.092, 0.280])
        make_cyl("ab_axle", [0.0, 0.0, 0.0], 0.019, 0.170, "x", MAT_STEEL, ab_piv)
        make_cyl("ab_tire", [0.0, 0.0, 0.0], 0.092, 0.040, "x", MAT_IRON, ab_piv)
        eq_objects["abWheelMover"] = ab_piv
    elif sid == "landmine":
        make_box("lm_base", [0.0, 0.020, -0.780], [0.160, 0.020, 0.160], MAT_FRAME, root_empty)
        lm_piv = bpy.data.objects.new("lm_bar_piv", None)
        scene.collection.objects.link(lm_piv)
        lm_piv.parent = root_empty
        lm_piv.location = g2b_pos([0.0, 0.080, -0.780])
        lm_piv.rotation_mode = "QUATERNION"
        bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.020, depth=1.560, location=(0.0, 0.0, 0.810))
        lm_sh = bpy.context.active_object
        lm_sh.name = "lm_shaft"
        lm_sh.data.materials.append(MAT_STEEL)
        lm_sh.parent = lm_piv
        bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.180, depth=0.048, location=(0.0, 0.0, 1.440))
        lm_pl = bpy.context.active_object
        lm_pl.name = "lm_plate"
        lm_pl.data.materials.append(MAT_PLATE)
        lm_pl.parent = lm_piv
        if b.get("showTBarHandle"):
            bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.018, depth=0.260, location=(0.0, 0.115, 1.220), rotation=(0.0, math.pi * 0.5, 0.0))
            lm_tb = bpy.context.active_object
            lm_tb.name = "lm_tbar"
            lm_tb.data.materials.append(MAT_STEEL)
            lm_tb.parent = lm_piv
        eq_objects["landminePiv"] = lm_piv
        eq_objects["landmineRoot"] = root_empty
    else:
        for gspec in cfg.get("fallbackGeoms", {}).get(sid, []):
            gtype = gspec["type"]
            gpos = gspec["pos"]
            gsize = gspec["size"]
            geul = gspec.get("euler")
            gmat = MAT_PAD if gspec.get("isPad") else (MAT_PLATE if gspec.get("isPlate") else (MAT_STEEL if gspec.get("isSteel") else MAT_FRAME))
            if gtype == "box":
                make_box(gspec["name"], gpos, gsize, gmat, root_empty, geul)
            elif gtype in ("capsule", "cylinder"):
                r_g = float(gsize[0])
                hl_g = float(gsize[1]) if len(gsize) > 1 else r_g
                bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=r_g, depth=hl_g * 2.0)
                cobj = bpy.context.active_object
                cobj.name = gspec["name"]
                cobj.location = g2b_pos(gpos)
                if geul:
                    e = Euler(geul, "XYZ").to_quaternion()
                    cobj.rotation_mode = "QUATERNION"
                    cobj.rotation_quaternion = g2b_quat((e.x, e.y, e.z, e.w))
                cobj.data.materials.append(gmat)
                cobj.parent = root_empty
            elif gtype == "sphere":
                bpy.ops.mesh.primitive_uv_sphere_add(radius=float(gsize[0]), location=g2b_pos(gpos))
                sobj = bpy.context.active_object
                sobj.name = gspec["name"]
                sobj.data.materials.append(gmat)
                sobj.parent = root_empty

    eq_objects[sid] = root_empty

arm_obj = None
for obj in bpy.data.objects:
    if obj.type == "ARMATURE":
        arm_obj = obj
        break
assert arm_obj is not None

# Exact HAND_GRIP_PROFILES matching FormaSkinnedRig.ts
HAND_GRIP_PROFILES = {
    "pronated_bar":  {"finger": [76, 86, 56], "pinkyBias": 8, "thumb": [42, -26, 48, 36], "splay": 0},
    "supinated_bar": {"finger": [74, 84, 54], "pinkyBias": 8, "thumb": [40, -24, 46, 34], "splay": 0},
    "neutral_grip":  {"finger": [72, 82, 52], "pinkyBias": 6, "thumb": [38, -22, 44, 32], "splay": 0},
    "hook_grip":     {"finger": [82, 90, 62], "pinkyBias": 6, "thumb": [56, -34, 60, 46], "splay": 0},
    "goblet_cup":    {"finger": [28, 34, 22], "pinkyBias": 4, "thumb": [18, -12, 22, 16], "splay": 5},
    "flat_plank":    {"finger": [-4,  2,  0], "pinkyBias": 0, "thumb": [-6,  18,  2,  0], "splay": 6},
    "open_reach":    {"finger": [-6,  4,  2], "pinkyBias": 2, "thumb": [-4,  14,  4,  2], "splay": 5},
    "fist":          {"finger": [88, 96, 68], "pinkyBias": 8, "thumb": [50, -30, 56, 42], "splay": 0},
}
FINGER_SPLAY_SIGN = {"index": -1.1, "middle": -0.3, "ring": 0.4, "pinky": 1.1}

def apply_grip_side(side, grip_name):
    prof = HAND_GRIP_PROFILES.get(grip_name)
    if not prof:
        return
    splay_dir = 1.0 if side == "l" else -1.0
    d2r = math.pi / 180.0
    for fname, ssign in FINGER_SPLAY_SIGN.items():
        bias = prof["pinkyBias"] if fname == "pinky" else (prof["pinkyBias"] * 0.5 if fname == "ring" else 0.0)
        splay_rad = prof["splay"] * ssign * splay_dir * d2r
        for seg in (1, 2, 3):
            pb = arm_obj.pose.bones.get(f"{fname}_0{seg}_{side}")
            if pb is not None:
                pb.rotation_mode = "QUATERNION"
                flex_rad = (prof["finger"][seg - 1] + bias) * d2r
                pb.rotation_quaternion = Euler((flex_rad, 0.0, splay_rad if seg == 1 else 0.0), "XYZ").to_quaternion()
    t1f, t1a, t2f, t3f = prof["thumb"]
    for bname, rx_deg, rz_deg in [(f"thumb_01_{side}", t1f, t1a * splay_dir), (f"thumb_02_{side}", t2f, 0.0), (f"thumb_03_{side}", t3f, 0.0)]:
        pb = arm_obj.pose.bones.get(bname)
        if pb is not None:
            pb.rotation_mode = "QUATERNION"
            pb.rotation_quaternion = Euler((rx_deg * d2r, 0.0, rz_deg * d2r), "XYZ").to_quaternion()

cam_data = bpy.data.cameras.new("StudioCam")
cam_data.lens = 45.0
cam_obj = bpy.data.objects.new("StudioCam", cam_data)
scene.collection.objects.link(cam_obj)
scene.camera = cam_obj

out_dir = cfg["renderDir"]
os.makedirs(out_dir, exist_ok=True)
focus_y = cfg.get("focusY", 0.90)
base_radius = cfg.get("cameraRadius", 3.25)

for fi, fdata in enumerate(cfg["frames"]):
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    pel_pb = arm_obj.pose.bones.get("pelvis")
    if pel_pb is not None:
        px, py, pz = fdata["pelvisGltf"]
        inv_rest = pel_pb.bone.matrix_local.to_3x3().inverted()
        pel_pb.location = inv_rest @ Vector((px, -pz, py - 0.900461))
    for bname, q_wxyz in fdata["deltaQuatsWxyz"].items():
        pb = arm_obj.pose.bones.get(bname)
        if pb is not None:
            pb.rotation_mode = "QUATERNION"
            pb.rotation_quaternion = Quaternion(q_wxyz)
    apply_grip_side("l", fdata.get("gripL"))
    apply_grip_side("r", fdata.get("gripR"))
    bpy.context.view_layer.update()

    # Update dynamic equipment proxies
    for eq_upd in fdata.get("equipStates", []):
        sid = eq_upd["stationId"]
        kind = eq_upd["trackKind"]
        if kind == "transform6" and sid in eq_objects:
            obj = eq_objects[sid]
            obj.location = g2b_pos(eq_upd["pos"])
            obj.rotation_mode = "QUATERNION"
            obj.rotation_quaternion = g2b_quat(eq_upd["quat"])
        elif kind == "scalarDof1":
            val = float(eq_upd["val"])
            if sid == "legPress" and "legPressSled" in eq_objects:
                rc, rs = math.cos(0.78), math.sin(0.78)
                eq_objects["legPressSled"].location = g2b_pos([0.0, 0.595 + val * rc, 0.412 + val * rs])
            elif sid == "pecDeck" and "pecArmL" in eq_objects:
                eq_objects["pecArmL"].rotation_quaternion = Quaternion((math.cos(val * 0.5), 0.0, 0.0, math.sin(val * 0.5)))
                eq_objects["pecArmR"].rotation_quaternion = Quaternion((math.cos(-val * 0.5), 0.0, 0.0, math.sin(-val * 0.5)))
            elif sid == "cableTower" and "cableStack" in eq_objects:
                eq_objects["cableStack"].location = g2b_pos([0.0, 0.36 + val, 1.08])
            elif sid == "abWheel" and "abWheelMover" in eq_objects:
                eq_objects["abWheelMover"].location = g2b_pos([0.0, 0.092, 0.280 + val])
        elif kind == "point3":
            if sid == "landmine" and "landminePiv" in eq_objects and "landmineRoot" in eq_objects:
                bpy.context.view_layer.update()
                lm_root = eq_objects["landmineRoot"]
                lm_piv = eq_objects["landminePiv"]
                p_tgt = g2b_pos(eq_upd["pos"])
                p_piv = lm_piv.matrix_world.translation
                dv = p_tgt - p_piv
                if dv.length > 1e-4:
                    dv_loc = lm_root.matrix_world.inverted().to_3x3() @ dv
                    lm_piv.rotation_quaternion = dv_loc.normalized().to_track_quat("Z", "Y")

    # Update cableTower handle & taut strand from grip_socket_l/r world positions
    if "cableTower" in eq_objects and "cableAttBar" in eq_objects:
        pb_l = arm_obj.pose.bones.get("grip_socket_l")
        pb_r = arm_obj.pose.bones.get("grip_socket_r")
        if pb_l and pb_r:
            gl = arm_obj.matrix_world @ pb_l.matrix @ Vector((0, 0, 0))
            gr = arm_obj.matrix_world @ pb_r.matrix @ Vector((0, 0, 0))
            mid = (gl + gr) * 0.5
            att_bar = eq_objects["cableAttBar"]
            att_bar.location = mid
            span = (gl - gr)
            if span.length > 1e-4:
                att_bar.rotation_mode = "QUATERNION"
                att_bar.rotation_quaternion = span.normalized().to_track_quat("Z", "Y")
            pulley_b = next((b for b in bindings if b["stationId"] == "cableTower"), {})
            pid = pulley_b.get("cablePulleyId", "topPulley")
            pulley_map = {"topPulley": [0, 2.06, 0.76], "midPulley": [0, 1.46, 0.98], "lowPulley": [0, 0.72, 0.98]}
            p_world = g2b_pos(pulley_map.get(pid, [0, 2.06, 0.76]))
            strand = eq_objects["cableStrand"]
            seg = mid - p_world
            strand.location = (p_world + mid) * 0.5
            if seg.length > 1e-4:
                strand.scale = (1.0, 1.0, seg.length)
                strand.rotation_mode = "QUATERNION"
                strand.rotation_quaternion = seg.normalized().to_track_quat("Z", "Y")

    for ci, cam in enumerate(cfg["cameras"]):
        theta, phi, rad = cam["theta"], cam["phi"], base_radius * cam["radiusMul"]
        gx = rad * math.sin(phi) * math.sin(theta)
        gy = focus_y + rad * math.cos(phi)
        gz = rad * math.sin(phi) * math.cos(theta)
        cam_pos = Vector((gx, -gz, gy))
        target = Vector((0.0, 0.0, focus_y))
        cam_obj.location = cam_pos
        cam_obj.rotation_euler = (target - cam_pos).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(out_dir, f"c{ci}_f{fi}.png")
        bpy.ops.render.render(write_still=True)
'''


def _find_single_shot_ref_frames(
    anim_id: str,
    video_path: str,
    duration_sec: float,
    n_frames: int,
    exercise_spec: dict[str, Any] | None = None,
) -> list[int] | None:
    """
    For Lane 2/3 exercises without a video_extractor bundle, finds the single best
    continuous exercise shot and returns `n_frames` indices strictly inside `[shot_start, shot_end]`.
    """
    if not video_path or not Path(video_path).exists():
        return None
    cache = POSE_CACHE_DIR / f"{anim_id}_refshot_v2.json"
    key = digest([_video_key(video_path), file_digest(Path(__file__)), file_digest(MP_HEAVY_MODEL),
                  exercise_spec, duration_sec, n_frames])
    info = read_record(cache, key)
    if info is not None:
        f0, f1 = int(info["f0"]), int(info["f1"])
        return [int(x) for x in np.round(np.linspace(f0, f1, n_frames))]

    src_fps, _, shots = detect_shots_and_motion(video_path)
    ranked = rank_shots_by_pose_kinetics(video_path, shots, src_fps, max_probe_shots=10, exercise_spec=exercise_spec)
    # Pick the highest-ranked shot whose frames are actually cut-free over [start+trim, start+trim+dur]
    best_shot = ranked[0][0] if ranked else shots[0]
    cap = cv2.VideoCapture(video_path)
    best_sub: tuple[int, int] | None = None
    best_sub_score = -1.0
    for sh, sh_score in (ranked[:5] if ranked else [(best_shot, 1.0)]):
        step = max(1, int(round(src_fps / 8.0)))
        prev_g = None
        sub_runs: list[tuple[int, int]] = []
        cur_start = sh.start_frame + int(round(min(0.45, sh.duration_s * 0.14) * src_fps))
        end_lim = max(cur_start + step, sh.end_frame - int(round(0.2 * src_fps)))
        for fn in range(cur_start, end_lim + 1, step):
            cap.set(cv2.CAP_PROP_POS_FRAMES, fn)
            ok, bgr = cap.read()
            if not ok:
                break
            g = cv2.cvtColor(cv2.resize(bgr, (128, 72)), cv2.COLOR_BGR2GRAY).astype(np.float32) / 255.0
            if prev_g is not None:
                mad = float(np.mean(np.abs(g - prev_g)))
                if mad > 0.045:
                    if fn - step - cur_start >= max(n_frames, int(round(1.4 * src_fps))):
                        sub_runs.append((cur_start, fn - step))
                    cur_start = fn
            prev_g = g
        if end_lim - cur_start >= max(n_frames, int(round(1.4 * src_fps))):
            sub_runs.append((cur_start, end_lim))
        for sf0, sf1 in sub_runs:
            span_s = (sf1 - sf0) / max(src_fps, 1.0)
            sc = sh_score * min(span_s / max(duration_sec, 1.5), 1.5)
            if sc > best_sub_score:
                best_sub_score = sc
                best_sub = (sf0, sf1)
    cap.release()
    if best_sub is not None:
        sf0, sf1 = best_sub
        want_frames = min(sf1 - sf0, max(n_frames, int(round(min(duration_sec, 3.8) * src_fps))))
        f0 = sf0
        f1 = sf0 + want_frames
    else:
        trim_s = min(0.5, best_shot.duration_s * 0.12)
        t0 = best_shot.start_s + trim_s
        t1 = min(best_shot.end_s - 0.15, t0 + max(duration_sec, 1.5))
        f0 = max(best_shot.start_frame, int(round(t0 * src_fps)))
        f1 = min(best_shot.end_frame, max(f0 + n_frames, int(round(t1 * src_fps))))
    write_record(cache, key, {"f0": f0, "f1": f1, "start_s": f0 / src_fps, "end_s": f1 / src_fps})
    return [int(x) for x in np.round(np.linspace(f0, f1, n_frames))]


def _extract_reference_strip(
    anim_id: str,
    video_path: str | None,
    cycle_frames: list[dict[str, Any]] | None,
    duration_sec: float,
    n_frames: int,
    cell_w: int,
    cell_h: int,
    exercise_spec: dict[str, Any] | None = None,
) -> list[Image.Image] | None:
    if not video_path or not Path(video_path).exists():
        return None
    if cycle_frames and len(cycle_frames) >= 4:
        idxs = np.round(np.linspace(0, len(cycle_frames) - 1, n_frames)).astype(int)
        wanted_f = [int(cycle_frames[i]["frame"]) for i in idxs]
    else:
        wanted_f = _find_single_shot_ref_frames(anim_id, video_path, duration_sec, n_frames, exercise_spec=exercise_spec)
        if not wanted_f:
            return None

    cap = cv2.VideoCapture(video_path)
    imgs: list[Image.Image] = []
    for fnum in wanted_f:
        cap.set(cv2.CAP_PROP_POS_FRAMES, fnum)
        ok, bgr = cap.read()
        if not ok:
            imgs.append(Image.new("RGB", (cell_w, cell_h), (24, 28, 42)))
            continue
        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        h, w = rgb.shape[:2]
        scale = min(cell_w / w, cell_h / h)
        nw, nh = int(round(w * scale)), int(round(h * scale))
        resized = cv2.resize(rgb, (nw, nh), interpolation=cv2.INTER_AREA)
        canvas = Image.new("RGB", (cell_w, cell_h), (18, 22, 36))
        canvas.paste(Image.fromarray(resized), ((cell_w - nw) // 2, (cell_h - nh) // 2))
        imgs.append(canvas)
    cap.release()
    return imgs


def render_contact_sheet_and_gif(
    blob: bytes,
    exercise_spec: dict[str, Any],
    out_dir: Path | None = None,
    cycle_frames: list[dict[str, Any]] | None = None,
    video_path: str | None = None,
    cell_w: int = 280,
    cell_h: int = 280,
    n_frames: int = 8,
) -> dict[str, Path]:
    target_dir = out_dir or SHEETS_CACHE_DIR
    target_dir.mkdir(parents=True, exist_ok=True)
    anim_id = exercise_spec["animId"]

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
            show_lap_pad=rb.get("showLapPad"),
            show_safety_pins=rb.get("showSafetyPins"),
            show_plates=rb.get("showPlates"),
            show_lat_thigh_pad=rb.get("showLatThighPad"),
            show_cable_foot_plate=rb.get("showCableFootPlate"),
            show_t_bar_handle=rb.get("showTBarHandle"),
        )
        for rb in exercise_spec.get("equipmentBindings", [])
    ]
    clip = decode_shanim_clip(blob, anim_id=anim_id, equip_bindings=bindings)
    rest_spec = load_rest_spec()
    gltf_nodes = rest_spec["gltfNodes"]

    rest_rots = {bname: Rotation.from_quat(gltf_nodes[bname]["r"]).as_matrix() for bname in SHANIM_ACTIVE_BONES}
    k = len(clip.pelvis_pos)
    sample_idx = np.round(np.linspace(0, k, n_frames, endpoint=False)).astype(int) % k
    dyn_bindings = [b for b in bindings if b.track_kind != "none"]

    frames_payload = []
    for fi in sample_idx:
        delta_quats: dict[str, list[float]] = {}
        for bi, bname in enumerate(SHANIM_ACTIVE_BONES):
            R_loc = Rotation.from_quat(clip.bone_quats_xyzw[fi, bi]).as_matrix()
            R_delta = rest_rots[bname].T @ R_loc
            q_xyzw = Rotation.from_matrix(R_delta).as_quat()
            delta_quats[bname] = [float(v) for v in quat_xyzw_to_wxyz(q_xyzw)]

        g_l_idx = int(clip.grip_l[fi]) if fi < len(clip.grip_l) else 255
        g_r_idx = int(clip.grip_r[fi]) if fi < len(clip.grip_r) else 255
        grip_l_name = HAND_GRIP_IDS[g_l_idx] if g_l_idx < len(HAND_GRIP_IDS) else "open_reach"
        grip_r_name = HAND_GRIP_IDS[g_r_idx] if g_r_idx < len(HAND_GRIP_IDS) else "open_reach"

        eq_states = []
        for ti, eb in enumerate(dyn_bindings):
            tr = clip.equip_tracks[ti]
            if eb.track_kind == "transform6":
                eq_states.append({
                    "stationId": eb.station_id,
                    "trackKind": "transform6",
                    "pos": [float(v) for v in tr["pos"][fi]],
                    "quat": [float(v) for v in tr["quat"][fi]],
                })
            elif eb.track_kind == "scalarDof1":
                eq_states.append({
                    "stationId": eb.station_id,
                    "trackKind": "scalarDof1",
                    "val": float(tr[fi]),
                })
            elif eb.track_kind == "point3":
                eq_states.append({
                    "stationId": eb.station_id,
                    "trackKind": "point3",
                    "pos": [float(v) for v in tr[fi]],
                })

        frames_payload.append({
            "pelvisGltf": [float(v) for v in clip.pelvis_pos[fi]],
            "deltaQuatsWxyz": delta_quats,
            "gripL": grip_l_name,
            "gripR": grip_r_name,
            "equipStates": eq_states,
        })

    with tempfile.TemporaryDirectory(prefix=f"sh_render_{anim_id}_") as tmp_s:
        tmp_dir = Path(tmp_s)
        render_dir = tmp_dir / "frames"
        cfg_path = tmp_dir / "render_cfg.json"
        worker_path = tmp_dir / "blender_worker.py"

        known_custom = {
            "floorMat", "treadmill", "flatBench", "benchRack", "barbell",
            "dumbbellL", "dumbbellR", "kettlebell", "kettlebellR",
            "cableTower", "legPress", "pecDeck", "abWheel", "landmine",
        }
        fallback_geoms: dict[str, list[dict[str, Any]]] = {}
        for b in bindings:
            sid_f = b.station_id
            if sid_f in known_custom:
                continue
            eq_xml = EQUIP_MJCF_DIR / f"{sid_f}.xml"
            if not eq_xml.exists():
                continue
            glist: list[dict[str, Any]] = []
            inc_root = ET.parse(eq_xml).getroot()
            def _walk_body(el: ET.Element, off_xyz: np.ndarray) -> None:
                for ch in el:
                    if ch.tag == "body":
                        bp = np.array([float(v) for v in ch.attrib.get("pos", "0 0 0").split()], dtype=np.float64)
                        _walk_body(ch, off_xyz + bp)
                    elif ch.tag == "geom":
                        gp = np.array([float(v) for v in ch.attrib.get("pos", "0 0 0").split()], dtype=np.float64) + off_xyz
                        gs = [float(v) for v in ch.attrib.get("size", "0.05 0.05 0.05").split()]
                        ge = [float(v) for v in ch.attrib["euler"].split()] if "euler" in ch.attrib else None
                        if ch.attrib.get("type") in ("capsule", "cylinder") and ch.attrib.get("euler") == "0.000000 0.000000 1.570796":
                            ge = [0.0, 1.570796, 0.0]
                        gname_f = ch.attrib.get("name", f"{sid_f}_geom")
                        glist.append({
                            "name": gname_f,
                            "type": ch.attrib.get("type", "box"),
                            "pos": gp.tolist(),
                            "size": gs,
                            "euler": ge,
                            "isPad": any(t in gname_f for t in ("pad", "seat", "back", "roll", "saddle")),
                            "isPlate": "plate" in gname_f,
                            "isSteel": any(t in gname_f for t in ("shaft", "bar", "grip")),
                        })
            _walk_body(inc_root, np.zeros(3, dtype=np.float64))
            fallback_geoms[sid_f] = glist

        max_pel_y = float(np.max(clip.pelvis_pos[:, 1])) if len(clip.pelvis_pos) else 0.90
        focus_y_val = float(exercise_spec["surfaceSpec"]["y"]) * 0.45 + 0.82
        cam_rad_val = 3.35
        if max_pel_y > 1.75:
            focus_y_val = 1.48
            cam_rad_val = 4.05
        cfg_payload = {
            "glbPath": str(GLB_PATH),
            "renderDir": str(render_dir),
            "cellW": cell_w,
            "cellH": cell_h,
            "focusY": focus_y_val,
            "cameraRadius": cam_rad_val,
            "cameras": [{"label": lbl, "theta": th, "phi": ph, "radiusMul": rm} for lbl, th, ph, rm in CAMERA_ANGLES],
            "equipmentBindings": exercise_spec.get("equipmentBindings", []),
            "fallbackGeoms": fallback_geoms,
            "frames": frames_payload,
        }
        cfg_path.write_text(json.dumps(cfg_payload), encoding="utf-8")
        worker_path.write_text(BLENDER_WORKER_SCRIPT, encoding="utf-8")

        subprocess.run(
            [str(BLENDER_EXE), "--background", "--factory-startup", "--python", str(worker_path), "--", str(cfg_path)],
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
        )

        ref_imgs = _extract_reference_strip(anim_id, video_path, cycle_frames, clip.duration_sec, n_frames, cell_w, cell_h, exercise_spec=exercise_spec)
        n_rows = len(CAMERA_ANGLES) + (1 if ref_imgs else 0)
        label_w = 110
        header_h = 52
        sheet = Image.new("RGB", (label_w + n_frames * cell_w, header_h + n_rows * cell_h), (14, 18, 30))
        draw = ImageDraw.Draw(sheet)
        draw.text((10, 6), f"{anim_id} ({clip.duration_sec:.2f}s, {exercise_spec['cycleUnit']})", fill=(235, 240, 255))

        for fi in range(n_frames):
            draw.text((label_w + fi * cell_w + 10, 28), f"c={fi/n_frames:.2f}", fill=(175, 190, 220))

        for ci, (lbl, _, _, _) in enumerate(CAMERA_ANGLES):
            draw.text((10, header_h + ci * cell_h + cell_h // 2 - 8), lbl, fill=(230, 235, 250))
            for fi in range(n_frames):
                img = Image.open(render_dir / f"c{ci}_f{fi}.png").convert("RGB")
                sheet.paste(img, (label_w + fi * cell_w, header_h + ci * cell_h))

        if ref_imgs:
            ri = len(CAMERA_ANGLES)
            draw.text((10, header_h + ri * cell_h + cell_h // 2 - 8), "Ref Video", fill=(255, 180, 110))
            for fi, rimg in enumerate(ref_imgs):
                sheet.paste(rimg, (label_w + fi * cell_w, header_h + ri * cell_h))

        sheet_path = target_dir / f"{anim_id}_sheet.png"
        sheet.save(sheet_path)

        gif_frames: list[Image.Image] = []
        for fi in range(n_frames):
            panels = [
                Image.open(render_dir / f"c0_f{fi}.png").convert("RGB"),
                Image.open(render_dir / f"c1_f{fi}.png").convert("RGB"),
            ]
            if ref_imgs:
                panels.append(ref_imgs[fi])
            combo = Image.new("RGB", (cell_w * len(panels), cell_h), (14, 18, 30))
            for pi, pimg in enumerate(panels):
                combo.paste(pimg, (pi * cell_w, 0))
            gif_frames.append(combo)

        gif_path = target_dir / f"{anim_id}_preview.gif"
        frame_ms = max(60, int(round((clip.duration_sec * 1000.0) / n_frames)))
        gif_frames[0].save(gif_path, save_all=True, append_images=gif_frames[1:], duration=frame_ms, loop=0)

    return {"sheetPath": sheet_path, "gifPath": gif_path}
