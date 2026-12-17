import os, math, json
import bpy
import bmesh
from mathutils import Vector

REPO = r"D:\Documents\tryPython\superhabits"
SCRATCH = r"C:\Users\palac\.gemini\antigravity\brain\7a80fa79-bb7c-435e-8ef9-1344a02a6a26\scratch"
OUT_GLB = os.path.join(REPO, "public", "studio3d", "forma_skinned_v2.glb")
OUT_BLEND = os.path.join(SCRATCH, "forma_skinned_v2_base.blend")
OUT_META = os.path.join(SCRATCH, "forma_skinned_v2_rest.json")
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)

MUSCLE_ORDER = [
    "chest", "back", "traps", "lower_back",       # COLOR_0 (R,G,B,A)
    "shoulders", "biceps", "triceps", "forearms", # COLOR_1 (R,G,B,A)
    "core", "obliques", "glutes", "quads",        # COLOR_2 (R,G,B,A)
    "hamstrings", "adductors", "calves", "_pad",  # COLOR_3 (R,G,B,A)
]

def smoothstep(edge0, edge1, x):
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)

def make_mat(name, rgba, roughness=0.56, metallic=0.04):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    return m

def gauss_ellipsoid(p, center, radii, power=2.0):
    dx = (p.x - center[0]) / radii[0]
    dy = (p.y - center[1]) / radii[1]
    dz = (p.z - center[2]) / radii[2]
    d2 = dx*dx + dy*dy + dz*dz
    return math.exp(-(d2 ** (power * 0.5)) * 1.45)

def build_athlete():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.preferences.addon_enable(module="bl_ext.user_default.mpfb")
    from bl_ext.user_default.mpfb.services.humanservice import HumanService
    from bl_ext.user_default.mpfb.services.targetservice import TargetService
    from bl_ext.user_default.mpfb.entities.objectproperties import HumanObjectProperties

    basemesh = HumanService.create_human()
    basemesh.name = "FormaBody"
    HumanObjectProperties.set_value("gender", 0.92, entity_reference=basemesh)
    HumanObjectProperties.set_value("muscle", 0.90, entity_reference=basemesh)
    HumanObjectProperties.set_value("weight", 0.38, entity_reference=basemesh)
    HumanObjectProperties.set_value("height", 0.65, entity_reference=basemesh)
    TargetService.reapply_macro_details(basemesh)

    rig = HumanService.add_builtin_rig(basemesh, "game_engine", import_weights=True)
    rig.name = "FormaArmature"

    # Bake MPFB2 macro shape keys (gender=0.92, muscle=0.90, weight=0.38, height=0.65) permanently
    # into mesh vertices BEFORE removing shape keys, preserving 1:1 bone alignment & zero morph bloat!
    if basemesh.data.shape_keys:
        bpy.context.view_layer.objects.active = basemesh
        basemesh.shape_key_add(name="BakedAthleteMix", from_mix=True)
        for sk in list(basemesh.data.shape_keys.key_blocks)[:-1]:
            basemesh.shape_key_remove(sk)
        basemesh.shape_key_remove(basemesh.data.shape_keys.key_blocks[0])

    # 1. Strip helper/internal geometry cleanly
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

    # 2. Scale BOTH mesh vertices AND armature edit_bones cleanly in Python to exact 1.78m height
    # with soles resting at Z = 0.0 (100% deterministic, zero parent-inverse scale mismatch!)
    rig.location = (0.0, 0.0, 0.0)
    rig.rotation_euler = (0.0, 0.0, 0.0)
    rig.scale = (1.0, 1.0, 1.0)
    basemesh.location = (0.0, 0.0, 0.0)
    basemesh.rotation_euler = (0.0, 0.0, 0.0)
    basemesh.scale = (1.0, 1.0, 1.0)
    basemesh.matrix_parent_inverse.identity()
    bpy.context.view_layer.update()

    zs = [v.co.z for v in basemesh.data.vertices]
    min_z, max_z = min(zs), max(zs)
    scale_f = 1.78 / (max_z - min_z)
    z_shift = -min_z * scale_f

    for v in basemesh.data.vertices:
        v.co.x *= scale_f
        v.co.y *= scale_f
        v.co.z = v.co.z * scale_f + z_shift
    basemesh.data.update()

    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for eb in rig.data.edit_bones:
        eb.head = Vector((eb.head.x * scale_f, eb.head.y * scale_f, eb.head.z * scale_f + z_shift))
        eb.tail = Vector((eb.tail.x * scale_f, eb.tail.y * scale_f, eb.tail.z * scale_f + z_shift))
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.view_layer.update()

    # Assert exact 1:1 bone-to-mesh height alignment!
    head_top = rig.data.bones["head"].tail_local.z
    mesh_top = max(v.co.z for v in basemesh.data.vertices)
    sh_z_chk = rig.data.bones["upperarm_l"].head_local.z
    print(f"Verified 1:1 scale: mesh_top={mesh_top:.4f}m, head_tail={head_top:.4f}m, shoulder_z={sh_z_chk:.4f}m")
    assert abs(mesh_top - 1.78) < 0.005, f"Mesh top mismatch: {mesh_top}"
    assert 1.38 <= sh_z_chk <= 1.52, f"Shoulder bone height out of 1.78m human range: {sh_z_chk}"

    # 3. Clean sleek athletic trainers geometry by inflating & smoothing the foot+toe mesh into a solid sneaker shell
    # (eliminates bare skin toes while keeping 100% smooth skinning across foot_l/r and ball_l/r!)
    bones = rig.data.bones
    z_pelvis = bones["pelvis"].head_local.z
    z_sp1 = bones["spine_01"].head_local.z
    z_sp2 = bones["spine_02"].head_local.z
    z_sp3 = bones["spine_03"].head_local.z
    z_neck = bones["neck_01"].head_local.z
    z_head = bones["head"].head_local.z
    z_knee = bones["calf_l"].head_local.z
    z_ankle = bones["foot_l"].head_local.z

    # Gently smooth/round toes into athletic shoe toebox + inflate shorts slightly (+3.5mm)
    vg_names = {vg.index: vg.name for vg in basemesh.vertex_groups}
    scalp_idx = basemesh.vertex_groups["scalp"].index if "scalp" in basemesh.vertex_groups else -1

    vert_dom = {}
    vert_scalp = set()
    for v in basemesh.data.vertices:
        bw, bn = 0.0, ""
        for g in v.groups:
            if g.group == scalp_idx and g.weight > 0.5:
                vert_scalp.add(v.index)
            nm = vg_names.get(g.group, "")
            if nm in bones and g.weight > bw:
                bw, bn = g.weight, nm
        vert_dom[v.index] = bn

    # Sculpt subtle 3D shoe shell (solid midsole + rounded toebox wrapping toes cleanly) & compression shorts flare
    bm = bmesh.new()
    bm.from_mesh(basemesh.data)
    bm.verts.ensure_lookup_table()
    bm.normal_update()

    # Smooth toes into clean athletic sneaker toebox by applying 6 Laplacian smoothing passes on foot/ball verts
    foot_verts = [v for v in bm.verts if v.co.z < z_ankle + 0.012]
    for _ in range(7):
        new_pos = {}
        for v in foot_verts:
            nbrs = [e.other_vert(v).co for e in v.link_edges]
            if nbrs:
                avg = sum(nbrs, Vector((0, 0, 0))) / len(nbrs)
                # Keep flat sole on bottom, round out toe crevices smoothly
                w = 0.55 if v.co.z > 0.008 else 0.25
                p = v.co.lerp(avg, w)
                new_pos[v.index] = p
        for v in foot_verts:
            if v.index in new_pos:
                v.co = new_pos[v.index]
    bm.normal_update()
    # Inflate sneaker volume (+6mm) & flatten bottom sole cleanly at Z=0.0
    for v in foot_verts:
        # Outward inflation for trainer body + thick cushioned sole
        v.co += v.normal * 0.0065
        if v.co.z < 0.012:
            v.co.z = max(0.0, v.co.z * 0.45)

    # Subtle 3D compression shorts inflation (+3.5mm) on pelvis/upper-thigh so shorts have a crisp physical hem!
    shorts_top_z = z_pelvis + 0.068
    shorts_bot_z = z_knee + (z_pelvis - z_knee) * 0.44
    for v in bm.verts:
        dom = vert_dom.get(v.index, "")
        if (dom in ("pelvis", "thigh_l", "thigh_r") and shorts_bot_z <= v.co.z <= shorts_top_z):
            # Feather at top/bottom edge for clean beveled garment seam
            edge_w = smoothstep(shorts_bot_z, shorts_bot_z + 0.012, v.co.z) * smoothstep(shorts_top_z, shorts_top_z - 0.012, v.co.z)
            v.co += v.normal * (0.0038 * edge_w)

    # Re-zero minimum Z to exactly 0.0
    min_z2 = min(v.co.z for v in bm.verts)
    for v in bm.verts:
        v.co.z -= min_z2
    bm.to_mesh(basemesh.data)
    bm.free()
    basemesh.data.update()

    # Smooth shading on all polygons
    for p in basemesh.data.polygons:
        p.use_smooth = True

    # 4. Materials (Body skin uses ONE material + smooth vertex-attribute muscle shader!)
    BODY_LIN = (0.83, 0.76, 0.67, 1.0)
    SHORTS_LIN = (0.016, 0.024, 0.052, 1.0)
    SHORTS_TRIM_LIN = (0.038, 0.055, 0.11, 1.0)
    SOCK_LIN = (0.040, 0.056, 0.115, 1.0)
    SHOE_UP_LIN = (0.022, 0.032, 0.070, 1.0)
    SHOE_SOLE_LIN = (0.89, 0.85, 0.77, 1.0)
    HAIR_LIN = (0.014, 0.018, 0.032, 1.0)
    ACCENT_LIN = (0.78, 0.10, 0.045, 1.0)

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

    # Assign clean garment / shoe / hair / headband materials
    for poly in basemesh.data.polygons:
        c = poly.center
        x, y, z = c.x, c.y, c.z
        bcounts = {}
        scalp_hits = 0
        for vi in poly.vertices:
            bn = vert_dom.get(vi, "")
            bcounts[bn] = bcounts.get(bn, 0) + 1
            if vi in vert_scalp:
                scalp_hits += 1
        dom = max(bcounts, key=bcounts.get) if bcounts else ""

        chosen = "forma_body"
        if dom == "head" and scalp_hits >= 2 and z > z_head + 0.086:
            chosen = "forma_hair"
        elif dom == "head" and (z_head + 0.068 < z <= z_head + 0.086) and y < 0.09:
            chosen = "forma_accent" if y < -0.055 else "forma_shorts_trim"
        elif dom in ("foot_l", "foot_r", "ball_l", "ball_r") or z < z_ankle + 0.014:
            if z < 0.025:
                chosen = "forma_shoe_sole"
            elif y > 0.025 and z < 0.058:
                chosen = "forma_accent"  # coral athletic heel counter accent!
            else:
                chosen = "forma_shoe_upper"
        elif dom in ("calf_l", "calf_r") and z < z_ankle + 0.118:
            chosen = "forma_socks"
        elif dom in ("pelvis", "thigh_l", "thigh_r") and shorts_bot_z <= z <= shorts_top_z:
            if z > shorts_top_z - 0.022:
                chosen = "forma_accent" if (abs(x) < 0.026 and y < -0.06) else "forma_shorts_trim"
            else:
                chosen = "forma_shorts"
        poly.material_index = mat_idx[chosen]

    # 5. Compute SMOOTH ORGANIC ANATOMICAL MUSCLE WEIGHTS (0..1) on EVERY vertex for all 15 zones!
    # Stored in 4 standard glTF BYTE_COLOR attributes (COLOR_0..COLOR_3) -> smooth bilinear/barycentric interpolation!
    # In rest pose: +X = left, -Y = front, +Z = up (0..1.78m)
    sh_l = bones["upperarm_l"].head_local
    el_l = bones["lowerarm_l"].head_local
    wr_l = bones["hand_l"].head_local
    hp_l = bones["thigh_l"].head_local
    kn_l = bones["calf_l"].head_local
    ak_l = bones["foot_l"].head_local

    # Arm axis unit vector (left side)
    ua_vec = (el_l - sh_l)
    ua_len = ua_vec.length
    ua_dir = ua_vec.normalized()
    fa_vec = (wr_l - el_l)
    fa_len = fa_vec.length
    fa_dir = fa_vec.normalized()
    th_vec = (kn_l - hp_l)
    th_len = th_vec.length
    th_dir = th_vec.normalized()
    cf_vec = (ak_l - kn_l)
    cf_len = cf_vec.length
    cf_dir = cf_vec.normalized()

    vert_weights = []
    for v in basemesh.data.vertices:
        p = v.co
        # Mirror to left (+X) for symmetric anatomical evaluation
        pm = Vector((abs(p.x), p.y, p.z))
        dom = vert_dom.get(v.index, "")
        w = {m: 0.0 for m in MUSCLE_ORDER}

        # --- TORSO ---
        if dom in ("spine_01", "spine_02", "spine_03", "clavicle_l", "clavicle_r", "neck_01", "pelvis"):
            # Chest (Pectoralis Major): front upper chest, smooth broad fan
            if pm.y < -0.04:
                w["chest"] = gauss_ellipsoid(pm, (0.095, -0.115, z_sp3 + 0.048), (0.085, 0.075, 0.072), 2.4)
            # Core (Rectus Abdominis): front midline abdomen
            if pm.y < -0.04:
                w["core"] = gauss_ellipsoid(pm, (0.032, -0.105, z_sp1 + 0.095), (0.055, 0.07, 0.135), 2.4)
            # Obliques: lateral waist flanks
            if pm.x > 0.075 and pm.y < 0.045:
                w["obliques"] = gauss_ellipsoid(pm, (0.145, -0.025, z_sp1 + 0.09), (0.06, 0.085, 0.125), 2.2)
            # Back (Latissimus Dorsi & Mid-back): posterior upper/mid back
            if pm.y > 0.03:
                w["back"] = gauss_ellipsoid(pm, (0.105, 0.105, z_sp2 + 0.10), (0.095, 0.085, 0.125), 2.2)
            # Traps (Upper & Mid Trapezius diamond): upper neck-shoulder ridge
            if pm.z > z_sp3 + 0.05 and pm.y > -0.035:
                w["traps"] = gauss_ellipsoid(pm, (0.068, 0.045, z_neck - 0.015), (0.095, 0.095, 0.085), 2.2)
            # Lower Back (Lumbar Erectors): posterior lumbar columns
            if pm.y > 0.04:
                w["lower_back"] = gauss_ellipsoid(pm, (0.055, 0.095, z_sp1 + 0.045), (0.068, 0.075, 0.095), 2.2)

        # --- SHOULDERS (Deltoid 3-head cap) ---
        if dom in ("upperarm_l", "upperarm_r", "clavicle_l", "clavicle_r", "spine_03"):
            d_sh = (pm - sh_l).length
            w["shoulders"] = math.exp(-((d_sh / 0.098) ** 2.6) * 1.35) * smoothstep(0.11, 0.165, pm.x)

        # --- ARMS ---
        if dom in ("upperarm_l", "upperarm_r"):
            proj = (pm - sh_l).dot(ua_dir) / max(ua_len, 1e-5)
            if 0.18 < proj < 0.92:
                env = smoothstep(0.18, 0.36, proj) * smoothstep(0.92, 0.74, proj)
                # Anterior = biceps (-Y), Posterior = triceps (+Y)
                rel_y = pm.y - (sh_l.y + ua_vec.y * proj)
                w["biceps"] = env * smoothstep(0.005, -0.028, rel_y)
                w["triceps"] = env * smoothstep(-0.005, 0.028, rel_y)

        if dom in ("lowerarm_l", "lowerarm_r"):
            proj = (pm - el_l).dot(fa_dir) / max(fa_len, 1e-5)
            if 0.04 < proj < 0.78:
                w["forearms"] = smoothstep(0.04, 0.22, proj) * smoothstep(0.78, 0.56, proj)

        # --- GLUTES ---
        if dom in ("pelvis", "thigh_l", "thigh_r") and pm.y > 0.03:
            w["glutes"] = gauss_ellipsoid(pm, (0.088, 0.115, z_pelvis - 0.055), (0.088, 0.09, 0.105), 2.4)

        # --- THIGHS (Quads, Hamstrings, Adductors) ---
        if dom in ("thigh_l", "thigh_r"):
            proj = (pm - hp_l).dot(th_dir) / max(th_len, 1e-5)
            if 0.12 < proj < 0.90:
                env = smoothstep(0.12, 0.32, proj) * smoothstep(0.90, 0.72, proj)
                axis_pt = hp_l + th_vec * proj
                rel_x = pm.x - axis_pt.x  # negative = MEDIAL (inner thigh!)
                rel_y = pm.y - axis_pt.y  # negative = ANTERIOR (quads!), positive = POSTERIOR (hamstrings!)
                w["adductors"] = env * smoothstep(-0.025, -0.058, rel_x) * smoothstep(0.70, 0.35, proj)
                w["quads"] = env * smoothstep(0.008, -0.032, rel_y) * (1.0 - w["adductors"] * 0.7)
                w["hamstrings"] = env * smoothstep(-0.008, 0.035, rel_y) * (1.0 - w["adductors"] * 0.7)

        # --- CALVES (Gastrocnemius & Soleus) ---
        if dom in ("calf_l", "calf_r"):
            proj = (pm - kn_l).dot(cf_dir) / max(cf_len, 1e-5)
            if 0.10 < proj < 0.76:
                env = smoothstep(0.10, 0.24, proj) * smoothstep(0.76, 0.52, proj)
                axis_pt = kn_l + cf_vec * proj
                rel_y = pm.y - axis_pt.y
                w["calves"] = env * smoothstep(-0.010, 0.026, rel_y)

        vert_weights.append([max(0.0, min(1.0, w[m])) for m in MUSCLE_ORDER])

    # Write 4 smooth BYTE_COLOR attributes on POINT domain prefixed with '_' so Blender 4.5 glTF
    # export_attributes=True ALWAYS exports them as _MUSCLE_0.._MUSCLE_3 regardless of shader nodes!
    for attr_i in range(4):
        ca = basemesh.data.color_attributes.new(name=f"_muscle_{attr_i}", type="BYTE_COLOR", domain="POINT")
        base_ch = attr_i * 4
        for vi, wlist in enumerate(vert_weights):
            ca.data[vi].color = (wlist[base_ch], wlist[base_ch + 1], wlist[base_ch + 2], wlist[base_ch + 3])

    # Remove unused non-deform vertex groups (scalp, helper, etc.) to keep skin clean & tiny
    keep_bones = set(bones.keys())
    for vg in list(basemesh.vertex_groups):
        if vg.name not in keep_bones:
            basemesh.vertex_groups.remove(vg)

    # Save master .blend for all offline animation exports!
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    print(f"Saved master rig: {OUT_BLEND} (verts={len(basemesh.data.vertices)}, bones={len(bones)})")

    # Export shared base GLB for Three.js!
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format="GLB",
        export_animations=False,
        export_attributes=True,
        export_vertex_color="NONE",
        export_texcoords=False,  # not needed (procedural PBR + vertex attributes!)
        export_materials="EXPORT",
        export_morph=False,
        export_draco_mesh_compression_enable=False,
    )
    import struct, gzip
    raw_bytes = open(OUT_GLB, "rb").read()
    gz_len = len(gzip.compress(raw_bytes))
    json_len = struct.unpack("<I", raw_bytes[12:16])[0]
    gltf = json.loads(raw_bytes[20:20 + json_len].decode("utf-8"))
    prim_attrs = [sorted(p["attributes"].keys()) for m in gltf.get("meshes", []) for p in m.get("primitives", [])]
    print(f"Exported shared athlete GLB: {OUT_GLB} ({len(raw_bytes)//1024} KB raw, {gz_len//1024} KB gzip)")
    print(f"Primitives: {len(prim_attrs)}, sample attrs: {prim_attrs[0] if prim_attrs else []}")
    assert any("_MUSCLE_0" in a and "_MUSCLE_3" in a for a in prim_attrs), f"Missing _MUSCLE attributes! Got: {prim_attrs}"

    # Extract exact glTF Y-up node rest hierarchy directly from the exported GLB
    # so TypeScript FK & offline pipelines match Three.js GLTFLoader to float32 precision!
    nodes = gltf.get("nodes", [])
    parent_map = {}
    for idx, n in enumerate(nodes):
        for ch in n.get("children", []):
            parent_map[ch] = idx
    skin_joints = set(gltf["skins"][0]["joints"]) if gltf.get("skins") else set()
    rest_meta = {"bones": {}, "gltfNodes": {}}
    for idx, n in enumerate(nodes):
        nm = n.get("name", f"node_{idx}")
        if idx in skin_joints or nm in ("FormaArmature", "root"):
            pidx = parent_map.get(idx)
            rest_meta["gltfNodes"][nm] = {
                "parent": nodes[pidx]["name"] if pidx is not None else None,
                "t": n.get("translation", [0.0, 0.0, 0.0]),
                "r": n.get("rotation", [0.0, 0.0, 0.0, 1.0]),
                "s": n.get("scale", [1.0, 1.0, 1.0]),
            }
    for b in bones:
        h_bl = b.head_local
        t_bl = b.tail_local
        rest_meta["bones"][b.name] = {
            "parent": b.parent.name if b.parent else None,
            "head_bl": [round(c, 5) for c in h_bl],
            "tail_bl": [round(c, 5) for c in t_bl],
            "head_gltf": [round(h_bl.x, 5), round(h_bl.z, 5), round(-h_bl.y, 5)],
            "tail_gltf": [round(t_bl.x, 5), round(t_bl.z, 5), round(-t_bl.y, 5)],
        }
    with open(OUT_META, "w") as f:
        json.dump(rest_meta, f, indent=2)
    print(f"Saved rest skeleton metadata: {OUT_META} ({len(rest_meta['gltfNodes'])} glTF joint nodes)")

build_athlete()
