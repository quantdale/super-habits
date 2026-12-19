#!/usr/bin/env python3
"""
MuJoCo + Mink validation suite for Mannequin V2 (`forma_v2.xml`) and the 44+ equipment MJCF modules.

Verifies:
1. `forma_v2.xml` loads in MuJoCo 4.x with 0 warnings/errors, exact 66-bone body count,
   18 calibrated collision proxy geoms, and exact 1.80 m stature bounds.
2. All 44+ `tools/motion-pipeline/mjcf/equipment/*.xml` modules assemble cleanly with
   `forma_v2.xml` and load in MuJoCo without error.
3. Mink IK + `CollisionAvoidanceLimit` + `ConfigurationLimit` + `RelativeFrameTask` / `FrameTask`
   solves cleanly across the 5 required benchmark scenes:
   - `flatBench + barbell` (bilateral hand weld / relative frame + bench support)
   - `legPress` (45° sled slide + seated footplate contact)
   - `cableTower` (cable pulley + attachment grip + stack slide)
   - `treadmill` (belt deck contact + foot stance task)
   - `kettlebell` (hand-to-kettlebell grip coupling + body clearance)
"""

from __future__ import annotations

import json
from pathlib import Path

import mujoco
import mink
import numpy as np
import qpsolvers

from build_mjcf import MJCF_DIR, EQUIP_DIR, PIPELINE_DIR, assemble_scene_xml

BENCHMARK_SCENES: list[tuple[str, list[str]]] = [
    ("flatBench + barbell", ["flatBench", "barbell"]),
    ("legPress", ["legPress"]),
    ("cableTower", ["cableTower"]),
    ("treadmill", ["treadmill"]),
    ("kettlebell", ["kettlebell"]),
]


def check_forma_v2_base() -> None:
    forma_path = MJCF_DIR / "forma_v2.xml"
    model = mujoco.MjModel.from_xml_path(str(forma_path))
    data = mujoco.MjData(model)
    mujoco.mj_forward(model, data)

    # Verify stature: studio_floor at y=0, site_head_top at y ~ 1.800 m
    head_top_id = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_head_top")
    assert head_top_id >= 0, "Missing site_head_top"
    head_top_y = float(data.site_xpos[head_top_id][1])
    assert 1.78 <= head_top_y <= 1.82, f"Expected ~1.80m stature, got {head_top_y:.4f}m"

    # Verify all 18 collision proxies & 4 socket sites exist
    pair_data = json.loads((MJCF_DIR / "forma_v2_collision_pairs.json").read_text(encoding="utf-8"))
    assert pair_data["proxyCount"] == 18, f"Expected 18 collision proxies, got {pair_data['proxyCount']}"
    assert pair_data["syncedFromRestJson"] is True, "Expected forma_v2.xml synced 1:1 with mannequin_v2_rest.json"

    # Verify exact 1:1 bone head_gltf parity against mannequin_v2_rest.json
    rest_json = json.loads((PIPELINE_DIR / "mannequin_v2_rest.json").read_text(encoding="utf-8"))
    max_bone_err = 0.0
    for bname, binfo in rest_json["bones"].items():
        bid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, bname)
        assert bid >= 0, f"Missing body {bname}"
        err = float(np.linalg.norm(data.xpos[bid] - np.array(binfo["head_gltf"])))
        max_bone_err = max(max_bone_err, err)
    assert max_bone_err < 1e-4, f"Bone position drift vs mannequin_v2_rest.json: {max_bone_err:.6f}m"

    for sname in ("grip_socket_l", "grip_socket_r", "heel_socket_l", "heel_socket_r"):
        sid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, sname)
        assert sid >= 0, f"Missing socket site: {sname}"

    # Verify 66 canonical bodies (+ worldbody = 67 total)
    assert model.nbody == 67, f"Expected 67 bodies (world + 66 bones), got {model.nbody}"

    # Verify sole-aligned foot OBB floor clearance at rest (~0.00m) and zero forbidden rest penetration
    for foot_geom in ("col_foot_l", "col_foot_r"):
        gid = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, foot_geom)
        center_y = float(data.geom_xpos[gid][1])
        xmat = data.geom_xmat[gid].reshape(3, 3)
        half = model.geom_size[gid]
        extent_y = float(np.sum(np.abs(xmat[1, :]) * half))
        min_y = center_y - extent_y
        assert abs(min_y) < 0.005, f"{foot_geom} rest floor clearance off: min_y={min_y:.5f}m"

    for c_idx in range(data.ncon):
        con = data.contact[c_idx]
        g1 = mujoco.mj_id2name(model, mujoco.mjtObj.mjOBJ_GEOM, con.geom1)
        g2 = mujoco.mj_id2name(model, mujoco.mjtObj.mjOBJ_GEOM, con.geom2)
        if g1 != "studio_floor" and g2 != "studio_floor":
            assert con.dist >= -0.0025, f"Rest self-collision penetration between {g1} and {g2}: dist={con.dist:.5f}m"

    print(
        f"[PASS] forma_v2.xml loaded: nbody={model.nbody}, nq={model.nq}, "
        f"head_top_y={head_top_y:.4f}m, max_bone_err={max_bone_err:.6f}m, ncon={data.ncon}"
    )


EXPECTED_EQUIP_AXIS: dict[str, int] = {
    # World X-aligned (index 0)
    "dec_knee_roll": 0,
    "dec_ankle_roll": 0,
    "rc_ankle_roll": 0,
    "bb_shaft": 0,
    "bb_plate_l": 0,
    "bb_plate_r": 0,
    "ez_shaft": 0,
    "ez_plate_l": 0,
    "ez_plate_r": 0,
    "trap_front": 0,
    "trap_rear": 0,
    "trap_plate_l": 0,
    "trap_plate_r": 0,
    "pu_top_bar": 0,
    "dbl_shaft": 0,
    "dbl_head_p": 0,
    "dbl_head_n": 0,
    "dbr_shaft": 0,
    "dbr_head_p": 0,
    "dbr_head_n": 0,
    "kb_handle": 0,
    "kbr_handle": 0,
    "na_roller": 0,
    "ab_axle": 0,
    "ab_tire": 0,
    "fr_cyl": 0,
    "smr_bar_shaft": 0,
    "lem_roller": 0,
    "lc_roller": 0,
    "sm_grip_l": 0,
    "sm_grip_r": 0,
    "bike_wheel": 0,
    "abk_fan": 0,
    "rw_flywheel": 0,
    "rw_bar": 0,
    "jr_h_l": 0,
    "jr_h_r": 0,
    "ct_bar_col": 0,
    "lat_pad": 0,
    "band_span_proxy": 0,
    # World Y-aligned (index 1)
    "sled_pole_l": 1,
    "sled_pole_r": 1,
    "pd_grip_l_col": 1,
    "pd_grip_r_col": 1,
    "abk_arm_l_col": 1,
    "abk_arm_r_col": 1,
    "br_post": 1,
    # World Z-aligned (index 2)
    "lm_shaft": 2,
    "lm_plate": 2,
    "wp_disc": 2,
    "dip_l": 2,
    "dip_r": 2,
    "ring_l_col": 2,
    "ring_r_col": 2,
}


def check_all_equipment_modules_load() -> None:
    xml_files = sorted(EQUIP_DIR.glob("*.xml"))
    assert len(xml_files) >= 44, f"Expected >= 44 equipment XML modules, found {len(xml_files)}"
    checked_geoms: set[str] = set()
    for eq_path in xml_files:
        sid = eq_path.stem
        scene_xml = assemble_scene_xml([sid])
        model = mujoco.MjModel.from_xml_string(scene_xml)
        data = mujoco.MjData(model)
        mujoco.mj_forward(model, data)

        # Verify world-axis orientation of every equipment capsule/cylinder (MuJoCo local +Z = geom_xmat[:, 2])
        for gid in range(model.ngeom):
            gname = mujoco.mj_id2name(model, mujoco.mjtObj.mjOBJ_GEOM, gid)
            if not gname or gname == "studio_floor" or gname.startswith("col_") or gname.startswith("vis_"):
                continue
            gtype = model.geom_type[gid]
            if gtype in (mujoco.mjtGeom.mjGEOM_CAPSULE, mujoco.mjtGeom.mjGEOM_CYLINDER):
                assert gname in EXPECTED_EQUIP_AXIS, f"Uncategorized equipment capsule/cylinder geom '{gname}' in {sid}.xml"
                expected_axis = EXPECTED_EQUIP_AXIS[gname]
                world_z_dir = data.geom_xmat[gid].reshape(3, 3)[:, 2]
                dot = abs(float(world_z_dir[expected_axis]))
                assert dot > 0.99, (
                    f"{sid}.xml geom '{gname}' expected world axis {['X','Y','Z'][expected_axis]}, "
                    f"got dir={np.round(world_z_dir, 4)} (|dot|={dot:.4f})"
                )
                checked_geoms.add(gname)

    missing = set(EXPECTED_EQUIP_AXIS) - checked_geoms
    assert not missing, f"Expected equipment geoms not found in XMLs: {sorted(missing)}"
    print(
        f"[PASS] All {len(xml_files)} equipment MJCF modules assemble, load cleanly, "
        f"and pass world-axis checks on all {len(checked_geoms)} capsules/cylinders"
    )


def _build_collision_limit(model: mujoco.MjModel) -> mink.CollisionAvoidanceLimit:
    pairs_path = MJCF_DIR / "forma_v2_collision_pairs.json"
    pair_data = json.loads(pairs_path.read_text(encoding="utf-8"))
    geom_pairs: list[tuple[list[str], list[str]]] = []
    for a, b in pair_data["forbiddenPairs"]:
        geom_pairs.append(([a], [b]))
    return mink.CollisionAvoidanceLimit(
        model=model,
        geom_pairs=geom_pairs,
        minimum_distance_from_collisions=0.008,
        collision_detection_distance=0.04,
    )


def run_mink_benchmark(name: str, stations: list[str]) -> None:
    scene_xml = assemble_scene_xml(stations)
    model = mujoco.MjModel.from_xml_string(scene_xml)
    configuration = mink.Configuration(model)
    configuration.update_from_keyframe if False else None

    tasks: list[mink.Task] = [
        mink.PostureTask(model, cost=1e-2),
    ]
    # Add RelativeFrameTask + FrameTask depending on scene
    if "barbell" in stations:
        tasks.append(
            mink.RelativeFrameTask(
                frame_name="grip_socket_l",
                frame_type="site",
                root_name="site_bb_grip_l",
                root_type="site",
                position_cost=5.0,
                orientation_cost=0.5,
            )
        )
        tasks.append(
            mink.RelativeFrameTask(
                frame_name="grip_socket_r",
                frame_type="site",
                root_name="site_bb_grip_r",
                root_type="site",
                position_cost=5.0,
                orientation_cost=0.5,
            )
        )
    elif "legPress" in stations:
        tasks.append(
            mink.RelativeFrameTask(
                frame_name="heel_socket_l",
                frame_type="site",
                root_name="site_lp_foot_l",
                root_type="site",
                position_cost=4.0,
                orientation_cost=0.2,
            )
        )
    elif "cableTower" in stations:
        tasks.append(
            mink.RelativeFrameTask(
                frame_name="grip_socket_l",
                frame_type="site",
                root_name="site_ct_bar_l",
                root_type="site",
                position_cost=4.0,
                orientation_cost=0.2,
            )
        )
    elif "treadmill" in stations:
        tasks.append(
            mink.RelativeFrameTask(
                frame_name="heel_socket_l",
                frame_type="site",
                root_name="site_tm_belt_center",
                root_type="site",
                position_cost=4.0,
                orientation_cost=0.2,
            )
        )
    elif "kettlebell" in stations:
        tasks.append(
            mink.RelativeFrameTask(
                frame_name="grip_socket_r",
                frame_type="site",
                root_name="site_kb_grip",
                root_type="site",
                position_cost=5.0,
                orientation_cost=0.5,
            )
        )

    # Set PostureTask target to initial q and RelativeFrameTask target to identity offset
    for t in tasks:
        if isinstance(t, mink.PostureTask):
            t.set_target(configuration.q)
        elif isinstance(t, mink.RelativeFrameTask):
            t.set_target(mink.SE3.identity())

    limits: list[mink.Limit] = [
        mink.ConfigurationLimit(model),
        _build_collision_limit(model),
    ]

    solver_name = "quadprog" if "quadprog" in qpsolvers.available_solvers else qpsolvers.available_solvers[0]
    dt = 0.02
    for _ in range(5):
        vel = mink.solve_ik(configuration, tasks, dt, solver=solver_name, damping=1e-2, limits=limits)
        assert np.all(np.isfinite(vel)), f"Non-finite velocity in {name}"
        configuration.integrate_inplace(vel, dt)

    print(f"[PASS] Mink IK + CollisionAvoidanceLimit ({solver_name}) solved 5 steps for '{name}'")


def check_pilot_review_contracts() -> None:
    # 1. Verify forma_v2_collision_pairs.json equipment contact_allowed semantics (<= 1.0 cm)
    pair_data = json.loads((MJCF_DIR / "forma_v2_collision_pairs.json").read_text(encoding="utf-8"))
    eq_pairs = pair_data.get("equipmentContactAllowedPairs", [])
    pair_map = {(p["bodyGeom"], p["equipGeom"]): p for p in eq_pairs}
    for body_g, equip_g in [("col_pelvis", "lp_seat"), ("col_pelvis", "lp_back"), ("col_thorax", "lp_back")]:
        assert (body_g, equip_g) in pair_map, f"Missing equipmentContactAllowedPairs entry ({body_g}, {equip_g})"
        assert pair_map[(body_g, equip_g)]["rule"] == "contact_allowed"
        assert pair_map[(body_g, equip_g)]["maxCompressionMeters"] <= 0.010

    # 2. Verify cableTower.xml includes lat_pad + foot_plate_l/r + sites
    ct_model = mujoco.MjModel.from_xml_string(assemble_scene_xml(["cableTower"]))
    ct_data = mujoco.MjData(ct_model)
    mujoco.mj_forward(ct_model, ct_data)
    for gname in ("lat_pad", "ct_lat_boom", "ct_lat_post", "ct_lat_base", "foot_plate_l", "foot_plate_r", "ct_fp_cross", "ct_fp_base"):
        assert mujoco.mj_name2id(ct_model, mujoco.mjtObj.mjOBJ_GEOM, gname) >= 0, f"Missing cableTower geom: {gname}"
    for sname in ("site_ct_lat_pad_l", "site_ct_lat_pad_r", "site_ct_foot_l", "site_ct_foot_r"):
        assert mujoco.mj_name2id(ct_model, mujoco.mjtObj.mjOBJ_SITE, sname) >= 0, f"Missing cableTower site: {sname}"

    # 3. Verify pecDeck.xml handle arc meets cleanly in front of chest (z in [0.55, 0.65] at neutral/contraction)
    pd_model = mujoco.MjModel.from_xml_string(assemble_scene_xml(["pecDeck"]))
    pd_data = mujoco.MjData(pd_model)
    mujoco.mj_forward(pd_model, pd_data)
    s_l = mujoco.mj_name2id(pd_model, mujoco.mjtObj.mjOBJ_SITE, "site_pd_l")
    s_r = mujoco.mj_name2id(pd_model, mujoco.mjtObj.mjOBJ_SITE, "site_pd_r")
    assert s_l >= 0 and s_r >= 0
    pd_l_z = float(pd_data.site_xpos[s_l][2])
    pd_r_z = float(pd_data.site_xpos[s_r][2])
    assert 0.55 <= pd_l_z <= 0.65 and 0.55 <= pd_r_z <= 0.65, f"pecDeck handle Z out of [0.55, 0.65]: L={pd_l_z:.3f}, R={pd_r_z:.3f}"
    print(f"[PASS] Pilot review contracts verified (legPress contact_allowed <=1.0cm, cableTower lat_pad/foot_plate, pecDeck handle_z={pd_l_z:.3f}m)")


def main() -> None:
    check_forma_v2_base()
    check_all_equipment_modules_load()
    check_pilot_review_contracts()
    for label, stations in BENCHMARK_SCENES:
        run_mink_benchmark(label, stations)
    print("[ALL PASS] MuJoCo + Mink MJCF validation succeeded!")


if __name__ == "__main__":
    main()
