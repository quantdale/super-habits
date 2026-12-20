"""
Calibrated 1.80 m RIG_DIMS MuJoCo Humanoid + 18 Collision Proxies + Physical Audit Engine
for Stage 2 Methodology Spike (Part B).

Coordinate Convention (Right-Handed, det=+1 vs Super Habits Y-up):
  MuJoCo Z-up: +X = Athlete Left, -Y = Athlete Forward (+Y = Back), +Z = Up
  Super Habits Y-up: +X = Athlete Left, +Y = Up, +Z = Athlete Forward
  Conversion:
    mj_to_sh(x, y, z) = (x, z, -y)
    sh_to_mj(x, y, z) = (x, -z, y)
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import mujoco
import numpy as np

# Exact Super Habits RIG_DIMS (reboot/workout/studio3d/mannequin.ts)
RIG_DIMS = {
    "upperArm": 0.29,
    "forearm": 0.27,
    "thigh": 0.42,
    "shin": 0.41,
    "shoulderHalfWidth": 0.196,
    "hipHalfWidth": 0.098,
    "torsoHeight": 0.45,
    "neckLen": 0.11,
    "headOffsetFromNeck": 0.09,
    "footLen": 0.225,
    "ankleHeight": 0.058,
    "palmCenterOffset": 0.042,
}

# Environment surface Z heights in MuJoCo Z-up (matching equipment.ts)
SURFACE_Z = {
    "floor": 0.0,
    "mat": 0.024,
    "treadmill": 0.111,
    "flat_bench": 0.441,  # fbPad at 0.398 + 0.084*0.14 + 0.084*0.74/2 = 0.44084m
}

# Calibrated 18 collision proxies matching SPEC.md 4.1 & bio_core.py
BODY_GEOMS = [
    "col_pelvis",
    "col_abdomen",
    "col_thorax",
    "col_head",
    "col_deltoid_l",
    "col_deltoid_r",
    "col_upperarm_l",
    "col_upperarm_r",
    "col_lowerarm_l",
    "col_lowerarm_r",
    "col_hand_l",
    "col_hand_r",
    "col_thigh_l",
    "col_thigh_r",
    "col_calf_l",
    "col_calf_r",
    "col_shoe_l",
    "col_shoe_r",
]

# Non-adjacent forbidden body-body collision pairs
FORBIDDEN_BODY_PAIRS: list[tuple[str, str]] = [
    ("col_upperarm_l", "col_thigh_l"),
    ("col_upperarm_l", "col_thigh_r"),
    ("col_upperarm_l", "col_calf_l"),
    ("col_upperarm_l", "col_calf_r"),
    ("col_upperarm_l", "col_abdomen"),
    ("col_upperarm_l", "col_pelvis"),
    ("col_upperarm_l", "col_head"),
    ("col_upperarm_r", "col_thigh_l"),
    ("col_upperarm_r", "col_thigh_r"),
    ("col_upperarm_r", "col_calf_l"),
    ("col_upperarm_r", "col_calf_r"),
    ("col_upperarm_r", "col_abdomen"),
    ("col_upperarm_r", "col_pelvis"),
    ("col_upperarm_r", "col_head"),
    ("col_lowerarm_l", "col_thigh_l"),
    ("col_lowerarm_l", "col_thigh_r"),
    ("col_lowerarm_l", "col_calf_l"),
    ("col_lowerarm_l", "col_calf_r"),
    ("col_lowerarm_l", "col_thorax"),
    ("col_lowerarm_l", "col_abdomen"),
    ("col_lowerarm_l", "col_pelvis"),
    ("col_lowerarm_l", "col_head"),
    ("col_lowerarm_r", "col_thigh_l"),
    ("col_lowerarm_r", "col_thigh_r"),
    ("col_lowerarm_r", "col_calf_l"),
    ("col_lowerarm_r", "col_calf_r"),
    ("col_lowerarm_r", "col_thorax"),
    ("col_lowerarm_r", "col_abdomen"),
    ("col_lowerarm_r", "col_pelvis"),
    ("col_lowerarm_r", "col_head"),
    ("col_lowerarm_l", "col_lowerarm_r"),
    ("col_hand_l", "col_thigh_l"),
    ("col_hand_l", "col_thigh_r"),
    ("col_hand_l", "col_calf_l"),
    ("col_hand_l", "col_calf_r"),
    ("col_hand_l", "col_thorax"),
    ("col_hand_l", "col_abdomen"),
    ("col_hand_l", "col_pelvis"),
    ("col_hand_l", "col_head"),
    ("col_hand_r", "col_thigh_l"),
    ("col_hand_r", "col_thigh_r"),
    ("col_hand_r", "col_calf_l"),
    ("col_hand_r", "col_calf_r"),
    ("col_hand_r", "col_thorax"),
    ("col_hand_r", "col_abdomen"),
    ("col_hand_r", "col_pelvis"),
    ("col_hand_r", "col_head"),
    ("col_thigh_l", "col_thigh_r"),
    ("col_thigh_l", "col_calf_r"),
    ("col_thigh_r", "col_calf_l"),
    ("col_calf_l", "col_calf_r"),
    ("col_shoe_l", "col_shoe_r"),
    ("col_shoe_l", "col_calf_r"),
    ("col_shoe_r", "col_calf_l"),
    ("col_thigh_l", "col_thorax"),
    ("col_thigh_r", "col_thorax"),
]

# Deep-flexion contact-allowed overrides (e.g., squat / crouch thigh-abdomen/thorax or WGS elbow-thigh)
CONTACT_ALLOWED_PAIRS: dict[str, set[tuple[str, str]]] = {
    "burpee": {("col_thigh_l", "col_thorax"), ("col_thigh_r", "col_thorax")},
    "mountain_climber": {("col_thigh_l", "col_thorax"), ("col_thigh_r", "col_thorax")},
    "worlds_greatest_stretch": {("col_thigh_l", "col_thorax"), ("col_thigh_r", "col_thorax")},
}


def sh_to_mj(v: np.ndarray) -> np.ndarray:
    v = np.asarray(v, dtype=np.float64)
    if v.ndim == 1:
        return np.array([v[0], -v[2], v[1]], dtype=np.float64)
    return np.stack([v[..., 0], -v[..., 2], v[..., 1]], axis=-1)


def mj_to_sh(v: np.ndarray) -> np.ndarray:
    v = np.asarray(v, dtype=np.float64)
    if v.ndim == 1:
        return np.array([v[0], v[2], -v[1]], dtype=np.float64)
    return np.stack([v[..., 0], v[..., 2], -v[..., 1]], axis=-1)


def build_spike_mjcf(station: str = "floor") -> str:
    """
    Returns an MJCF XML string for the calibrated 1.80 m Forma V2 humanoid
    with exact SPEC.md Section 4.2 joint ROM limits and 18 collision proxies.
    """
    env_geoms = ['<geom name="env_floor" type="plane" pos="0 0 0" size="5 5 0.1" contype="1" conaffinity="1"/>']
    if station == "mat":
        env_geoms.append(
            '<geom name="env_mat" type="box" pos="0 0 0.012" size="0.42 0.97 0.012" rgba="0.2 0.3 0.4 0.6"/>'
        )
    elif station == "treadmill":
        env_geoms.append(
            '<geom name="env_treadmill" type="box" pos="0 -0.02 0.0555" size="0.39 0.81 0.0555" rgba="0.2 0.2 0.25 0.7"/>'
        )
    elif station == "flat_bench":
        # Equipment.ts: fbPad at three.js z=-0.02 -> mj y=+0.02, width 0.32 -> half=0.16, depth 1.22 -> half=0.61, top z=0.441
        env_geoms.append(
            '<geom name="env_bench" type="box" pos="0 0.02 0.2205" size="0.16 0.61 0.2205" rgba="0.18 0.22 0.32 0.8"/>'
        )

    env_block = "\n    ".join(env_geoms)

    # Standing pelvis height = ankle (0.058) + shin (0.41) + thigh (0.42) = 0.888m
    # Spine segments sum to 0.45m (0.11 + 0.11 + 0.115 + 0.115), shoulder z = 0.428 above pelvis
    return f"""<mujoco model="forma_v2_spike">
  <compiler angle="degree" coordinate="local"/>
  <option gravity="0 0 -9.81" timestep="0.005"/>

  <default>
    <geom contype="1" conaffinity="1" condim="3" rgba="0.88 0.83 0.76 0.85"/>
    <joint damping="1.0"/>
  </default>

  <worldbody>
    {env_block}

    <body name="pelvis" pos="0 0 0.888">
      <freejoint name="root"/>
      <site name="site_pelvis" pos="0 0 0" size="0.025"/>
      <geom name="col_pelvis" type="capsule" fromto="-0.06 0 0.01  0.06 0 0.01" size="0.108"/>

      <!-- Core Axial Spine (4 segments = 0.45m, 35% lumbar / 65% thoracic) -->
      <body name="spine_01" pos="0 0 0.06">
        <inertial pos="0 0 0.05" mass="3.0" diaginertia="0.02 0.02 0.02"/>
        <joint name="spine_01_flex" type="hinge" axis="1 0 0" range="-5.25 11.4"/>
        <joint name="spine_01_lat"  type="hinge" axis="0 1 0" range="-5.25 5.25"/>
        <joint name="spine_01_rot"  type="hinge" axis="0 0 1" range="-7.0 7.0"/>
        <body name="spine_02" pos="0 0 0.11">
          <joint name="spine_02_flex" type="hinge" axis="1 0 0" range="-5.25 11.4"/>
          <joint name="spine_02_lat"  type="hinge" axis="0 1 0" range="-5.25 5.25"/>
          <joint name="spine_02_rot"  type="hinge" axis="0 0 1" range="-7.0 7.0"/>
          <geom name="col_abdomen" type="capsule" fromto="0 0 -0.05  0 0 0.08" size="0.105"/>

          <body name="spine_03" pos="0 0 0.11">
            <inertial pos="0 0 0.08" mass="4.0" diaginertia="0.03 0.03 0.03"/>
            <joint name="spine_03_flex" type="hinge" axis="1 0 0" range="-9.75 21.1"/>
            <joint name="spine_03_lat"  type="hinge" axis="0 1 0" range="-9.75 9.75"/>
            <joint name="spine_03_rot"  type="hinge" axis="0 0 1" range="-13.0 13.0"/>
            <body name="spine_04" pos="0 0 0.17">
              <joint name="spine_04_flex" type="hinge" axis="1 0 0" range="-9.75 21.1"/>
              <joint name="spine_04_lat"  type="hinge" axis="0 1 0" range="-9.75 9.75"/>
              <joint name="spine_04_rot"  type="hinge" axis="0 0 1" range="-13.0 13.0"/>
              <site name="site_thorax" pos="0 0 -0.02" size="0.025"/>
              <geom name="col_thorax" type="capsule" fromto="0 0 -0.14  0 0 -0.01" size="0.120"/>

              <!-- Neck + Head -->
              <body name="neck_01" pos="0 0 0.02">
                <inertial pos="0 0 0.05" mass="1.0" diaginertia="0.005 0.005 0.005"/>
                <joint name="neck_flex" type="hinge" axis="1 0 0" range="-22 25"/>
                <joint name="neck_lat"  type="hinge" axis="0 1 0" range="-17 17"/>
                <joint name="neck_rot"  type="hinge" axis="0 0 1" range="-30 30"/>
                <body name="head" pos="0 0 0.11">
                  <joint name="head_flex" type="hinge" axis="1 0 0" range="-23 25"/>
                  <joint name="head_lat"  type="hinge" axis="0 1 0" range="-18 18"/>
                  <joint name="head_rot"  type="hinge" axis="0 0 1" range="-35 35"/>
                  <site name="site_head" pos="0 0 0.09" size="0.025"/>
                  <geom name="col_head" type="capsule" fromto="0 0 0.03  0 0 0.13" size="0.092"/>
                </body>
              </body>

              <!-- Left Arm (+X = Left, -Y = Forward) -->
              <body name="clavicle_l" pos="0.04 0 -0.022">
                <inertial pos="0.08 0 0" mass="0.8" diaginertia="0.003 0.003 0.003"/>
                <joint name="clav_l_elev" type="hinge" axis="0 -1 0" range="-8 32"/>
                <joint name="clav_l_prot" type="hinge" axis="0 0 -1" range="-15 22"/>
                <body name="upperarm_l" pos="0.156 0 0">
                  <joint name="sho_l_flex" type="hinge" axis="-1 0 0" range="-50 175"/>
                  <joint name="sho_l_abd"  type="hinge" axis="0 -1 0" range="-15 170"/>
                  <joint name="sho_l_rot"  type="hinge" axis="0 0 1"  range="-70 85"/>
                  <site name="site_shoulder_l" pos="0 0 0" size="0.02"/>
                  <geom name="col_deltoid_l" type="sphere" pos="0 0 0" size="0.068"/>
                  <geom name="col_upperarm_l" type="capsule" fromto="0 0 -0.05  0 0 -0.25" size="0.043"/>
                  <body name="lowerarm_l" pos="0 0 -0.29">
                    <joint name="elbow_l_flex" type="hinge" axis="-1 0 0" range="0 145"/>
                    <joint name="forearm_l_pron" type="hinge" axis="0 0 1" range="-85 85"/>
                    <site name="site_elbow_l" pos="0 0 0" size="0.02"/>
                    <geom name="col_lowerarm_l" type="capsule" fromto="0 0 -0.04  0 0 -0.23" size="0.035"/>
                    <body name="hand_l" pos="0 0 -0.27">
                      <joint name="wrist_l_flex" type="hinge" axis="-1 0 0" range="-70 75"/>
                      <joint name="wrist_l_dev"  type="hinge" axis="0 -1 0" range="-20 35"/>
                      <joint name="wrist_l_roll" type="hinge" axis="0 0 1"  range="-25 25"/>
                      <site name="site_wrist_l" pos="0 0 0" size="0.02"/>
                      <site name="grip_socket_l" pos="0 0 -0.042" size="0.02"/>
                      <geom name="col_hand_l" type="capsule" fromto="0 0 -0.02  0 0 -0.075" size="0.028"/>
                    </body>
                  </body>
                </body>
              </body>

              <!-- Right Arm (-X = Right, -Y = Forward) -->
              <body name="clavicle_r" pos="-0.04 0 -0.022">
                <inertial pos="-0.08 0 0" mass="0.8" diaginertia="0.003 0.003 0.003"/>
                <joint name="clav_r_elev" type="hinge" axis="0 1 0" range="-8 32"/>
                <joint name="clav_r_prot" type="hinge" axis="0 0 1" range="-15 22"/>
                <body name="upperarm_r" pos="-0.156 0 0">
                  <joint name="sho_r_flex" type="hinge" axis="-1 0 0" range="-50 175"/>
                  <joint name="sho_r_abd"  type="hinge" axis="0 1 0"  range="-15 170"/>
                  <joint name="sho_r_rot"  type="hinge" axis="0 0 -1" range="-70 85"/>
                  <site name="site_shoulder_r" pos="0 0 0" size="0.02"/>
                  <geom name="col_deltoid_r" type="sphere" pos="0 0 0" size="0.068"/>
                  <geom name="col_upperarm_r" type="capsule" fromto="0 0 -0.05  0 0 -0.25" size="0.043"/>
                  <body name="lowerarm_r" pos="0 0 -0.29">
                    <joint name="elbow_r_flex" type="hinge" axis="-1 0 0" range="0 145"/>
                    <joint name="forearm_r_pron" type="hinge" axis="0 0 -1" range="-85 85"/>
                    <site name="site_elbow_r" pos="0 0 0" size="0.02"/>
                    <geom name="col_lowerarm_r" type="capsule" fromto="0 0 -0.04  0 0 -0.23" size="0.035"/>
                    <body name="hand_r" pos="0 0 -0.27">
                      <joint name="wrist_r_flex" type="hinge" axis="-1 0 0" range="-70 75"/>
                      <joint name="wrist_r_dev"  type="hinge" axis="0 1 0"  range="-20 35"/>
                      <joint name="wrist_r_roll" type="hinge" axis="0 0 -1" range="-25 25"/>
                      <site name="site_wrist_r" pos="0 0 0" size="0.02"/>
                      <site name="grip_socket_r" pos="0 0 -0.042" size="0.02"/>
                      <geom name="col_hand_r" type="capsule" fromto="0 0 -0.02  0 0 -0.075" size="0.028"/>
                    </body>
                  </body>
                </body>
              </body>
            </body>
          </body>
        </body>
      </body>

      <!-- Left Leg (+X = Left, -Y = Forward) -->
      <body name="thigh_l" pos="0.098 0 0">
        <joint name="hip_l_flex" type="hinge" axis="-1 0 0" range="-20 125"/>
        <joint name="hip_l_abd"  type="hinge" axis="0 -1 0" range="-15 45"/>
        <joint name="hip_l_rot"  type="hinge" axis="0 0 1"  range="-35 40"/>
        <site name="site_hip_l" pos="0 0 0" size="0.02"/>
        <geom name="col_thigh_l" type="capsule" fromto="0 0 -0.06  0 0 -0.37" size="0.070"/>
        <body name="calf_l" pos="0 0 -0.42">
          <joint name="knee_l_flex" type="hinge" axis="1 0 0" range="0 145"/>
          <joint name="knee_l_rot"  type="hinge" axis="0 0 1" range="-5 5"/>
          <site name="site_knee_l" pos="0 0 0" size="0.02"/>
          <geom name="col_calf_l" type="capsule" fromto="0 0 -0.04  0 0 -0.36" size="0.045"/>
          <body name="foot_l" pos="0 0 -0.41">
            <joint name="ankle_l_dorsi" type="hinge" axis="-1 0 0" range="-50 35"/>
            <joint name="ankle_l_inv"   type="hinge" axis="0 -1 0" range="-15 15"/>
            <joint name="ankle_l_rot"   type="hinge" axis="0 0 1"  range="-10 10"/>
            <site name="site_ankle_l" pos="0 0 0" size="0.02"/>
            <site name="heel_socket_l" pos="0 0.045 -0.058" size="0.015"/>
            <geom name="col_shoe_l" type="box" pos="0 -0.055 -0.022" size="0.051 0.112 0.036"/>
            <body name="ball_l" pos="0 -0.115 -0.034">
              <inertial pos="0 -0.03 0" mass="0.3" diaginertia="0.001 0.001 0.001"/>
              <joint name="ball_l_ext" type="hinge" axis="-1 0 0" range="-15 65"/>
              <site name="site_ball_l" pos="0 0 -0.024" size="0.015"/>
              <site name="toe_tip_l" pos="0 -0.062 -0.024" size="0.015"/>
            </body>
          </body>
        </body>
      </body>

      <!-- Right Leg (-X = Right, -Y = Forward) -->
      <body name="thigh_r" pos="-0.098 0 0">
        <joint name="hip_r_flex" type="hinge" axis="-1 0 0" range="-20 125"/>
        <joint name="hip_r_abd"  type="hinge" axis="0 1 0"  range="-15 45"/>
        <joint name="hip_r_rot"  type="hinge" axis="0 0 -1" range="-35 40"/>
        <site name="site_hip_r" pos="0 0 0" size="0.02"/>
        <geom name="col_thigh_r" type="capsule" fromto="0 0 -0.06  0 0 -0.37" size="0.070"/>
        <body name="calf_r" pos="0 0 -0.42">
          <joint name="knee_r_flex" type="hinge" axis="1 0 0" range="0 145"/>
          <joint name="knee_r_rot"  type="hinge" axis="0 0 -1" range="-5 5"/>
          <site name="site_knee_r" pos="0 0 0" size="0.02"/>
          <geom name="col_calf_r" type="capsule" fromto="0 0 -0.04  0 0 -0.36" size="0.045"/>
          <body name="foot_r" pos="0 0 -0.41">
            <joint name="ankle_r_dorsi" type="hinge" axis="-1 0 0" range="-50 35"/>
            <joint name="ankle_r_inv"   type="hinge" axis="0 1 0"  range="-15 15"/>
            <joint name="ankle_r_rot"   type="hinge" axis="0 0 1"  range="-10 10"/>
            <site name="site_ankle_r" pos="0 0 0" size="0.02"/>
            <site name="heel_socket_r" pos="0 0.045 -0.058" size="0.015"/>
            <geom name="col_shoe_r" type="box" pos="0 -0.055 -0.022" size="0.051 0.112 0.036"/>
            <body name="ball_r" pos="0 -0.115 -0.034">
              <inertial pos="0 -0.03 0" mass="0.3" diaginertia="0.001 0.001 0.001"/>
              <joint name="ball_r_ext" type="hinge" axis="-1 0 0" range="-15 65"/>
              <site name="site_ball_r" pos="0 0 -0.024" size="0.015"/>
              <site name="toe_tip_r" pos="0 -0.062 -0.024" size="0.015"/>
            </body>
          </body>
        </body>
      </body>
    </body>
  </worldbody>
</mujoco>
"""


def load_spike_model(station: str = "floor") -> tuple[mujoco.MjModel, mujoco.MjData]:
    xml = build_spike_mjcf(station)
    model = mujoco.MjModel.from_xml_string(xml)
    data = mujoco.MjData(model)
    mujoco.mj_forward(model, data)
    return model, data


def build_collision_pairs(
    model: mujoco.MjModel,
    anim_id: str,
    env_geom_names: list[str],
) -> tuple[list[tuple[list[str], list[str]]], list[tuple[list[str], list[str]]]]:
    """
    Returns (forbidden_body_pairs, body_env_pairs) for Mink CollisionAvoidanceLimit.
    """
    allowed = CONTACT_ALLOWED_PAIRS.get(anim_id, set())
    forbidden_body = []
    for a, b in FORBIDDEN_BODY_PAIRS:
        if (a, b) in allowed or (b, a) in allowed:
            continue
        forbidden_body.append(([a], [b]))

    body_env = []
    for env_g in env_geom_names:
        # Exclude shoe bottom during floor/treadmill/mat contact, handled by FrameTask + min Z clamp,
        # OR include with minimum_distance=0.0 so Mink prevents penetration while allowing contact!
        for bg in BODY_GEOMS:
            body_env.append(([bg], [env_g]))
    return forbidden_body, body_env


def geom_pair_signed_distance(
    model: mujoco.MjModel,
    data: mujoco.MjData,
    g1_name: str,
    g2_name: str,
) -> float:
    g1 = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, g1_name)
    g2 = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, g2_name)
    fromto = np.zeros(6, dtype=np.float64)
    return float(mujoco.mj_geomDistance(model, data, g1, g2, 2.0, fromto))


def audit_mj_trajectory(
    model: mujoco.MjModel,
    qpos_seq: np.ndarray,
    anim_id: str,
    surface_name: str,
    surface_z: float,
    env_geom_name: str | None = None,
    stance_mask_l: np.ndarray | None = None,
    stance_mask_r: np.ndarray | None = None,
    hand_plant_l: np.ndarray | None = None,
    hand_plant_r: np.ndarray | None = None,
    belt_travel_m: float = 0.0,
) -> dict[str, Any]:
    """
    Comprehensive 96-sample biomechanical audit on a MuJoCo qpos trajectory.
    """
    data = mujoco.MjData(model)
    n = len(qpos_seq)
    allowed = CONTACT_ALLOWED_PAIRS.get(anim_id, set())

    max_pen_cm = 0.0
    pen_frames = 0
    worst_pair = ""
    max_surf_pen_cm = 0.0
    min_shoe_gaps_cm: list[float] = []

    foot_l_pts: list[np.ndarray] = []
    foot_r_pts: list[np.ndarray] = []
    hand_l_pts: list[np.ndarray] = []
    hand_r_pts: list[np.ndarray] = []
    thorax_pts: list[np.ndarray] = []

    rom_violations = 0
    worst_rom = ""

    # Pre-resolve joint limits (skip 7-DOF root freejoint)
    joint_checks = []
    for j in range(1, model.njnt):
        if model.jnt_limited[j]:
            qadr = int(model.jnt_qposadr[j])
            lo, hi = float(model.jnt_range[j, 0]), float(model.jnt_range[j, 1])
            jname = mujoco.mj_id2name(model, mujoco.mjtObj.mjOBJ_JOINT, j)
            joint_checks.append((jname, qadr, lo, hi))

    s_ankle_l = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_ankle_l")
    s_ankle_r = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_ankle_r")
    s_ball_l = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_ball_l")
    s_ball_r = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_ball_r")
    s_wri_l = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_wrist_l")
    s_wri_r = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_wrist_r")
    s_tho = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_SITE, "site_thorax")

    for i in range(n):
        data.qpos[:] = qpos_seq[i]
        mujoco.mj_forward(model, data)

        frame_pen = 0.0
        for a, b in FORBIDDEN_BODY_PAIRS:
            if (a, b) in allowed or (b, a) in allowed:
                continue
            d = geom_pair_signed_distance(model, data, a, b)
            if d < 0.0:
                pen = -d * 100.0
                if pen > frame_pen:
                    frame_pen = pen
                if pen > max_pen_cm:
                    max_pen_cm = pen
                    worst_pair = f"{a}<->{b}@{i/n:.2f}"
        if frame_pen > 0.25:
            pen_frames += 1

        if env_geom_name:
            for bg in BODY_GEOMS:
                d_env = geom_pair_signed_distance(model, data, bg, env_geom_name)
                if d_env < 0.0:
                    max_surf_pen_cm = max(max_surf_pen_cm, -d_env * 100.0)

        # Track shoe/support gap
        if env_geom_name and surface_name in ("floor", "mat", "treadmill"):
            dl = geom_pair_signed_distance(model, data, "col_shoe_l", env_geom_name)
            dr = geom_pair_signed_distance(model, data, "col_shoe_r", env_geom_name)
            min_shoe_gaps_cm.append(max(0.0, min(dl, dr) * 100.0))

        # Check ROM compliance
        for jname, qadr, lo, hi in joint_checks:
            val = float(data.qpos[qadr])
            if val < lo - 0.02 or val > hi + 0.02:  # ~1.1 deg tolerance
                rom_violations += 1
                worst_rom = f"{jname}={math.degrees(val):.1f}deg not in [{math.degrees(lo):.1f},{math.degrees(hi):.1f}]"

        foot_l_pts.append(data.site_xpos[s_ball_l].copy())
        foot_r_pts.append(data.site_xpos[s_ball_r].copy())
        hand_l_pts.append(data.site_xpos[s_wri_l].copy())
        hand_r_pts.append(data.site_xpos[s_wri_r].copy())
        thorax_pts.append(data.site_xpos[s_tho].copy())

    foot_l_arr = np.array(foot_l_pts)
    foot_r_arr = np.array(foot_r_pts)
    hand_l_arr = np.array(hand_l_pts)
    hand_r_arr = np.array(hand_r_pts)

    # Planted contact drift (cm): for treadmill cardio_run, measure lateral X drift (longitudinal Y is checked by belt_slip_cm)
    drift_cm = 0.0
    for mask, pts in [
        (stance_mask_l, foot_l_arr),
        (stance_mask_r, foot_r_arr),
        (hand_plant_l, hand_l_arr),
        (hand_plant_r, hand_r_arr),
    ]:
        if mask is not None and np.sum(mask) >= 3:
            sub = pts[mask]
            p0 = sub[0]
            if anim_id == "cardio_run":
                dx = np.abs(sub[:, 0] - p0[0]) * 100.0
                drift_cm = max(drift_cm, float(np.max(dx)))
            else:
                dxy = np.hypot(sub[:, 0] - p0[0], sub[:, 1] - p0[1]) * 100.0
                drift_cm = max(drift_cm, float(np.max(dxy)))

    # Treadmill belt slip check (during stance, foot Y moves at +belt_travel_m per cycle since facing -Y)
    belt_slip_cm = None
    if anim_id == "cardio_run" and belt_travel_m > 0.0 and stance_mask_l is not None:
        slips = []
        for mask, pts in [(stance_mask_l, foot_l_arr), (stance_mask_r, foot_r_arr)]:
            # Evaluate contiguous stance steps without wrap discontinuity
            step_errs = []
            for j in range(1, n):
                if mask[j] and mask[j - 1]:
                    expected_dy = +belt_travel_m / n
                    actual_dy = float(pts[j, 1] - pts[j - 1, 1])
                    step_errs.append(actual_dy - expected_dy)
            if step_errs:
                slips.append(abs(float(np.sum(step_errs))) * 100.0)
        belt_slip_cm = round(float(np.mean(slips)) if slips else 0.0, 2)

    # Loop closure error
    p_start = foot_l_arr[0]
    p_end = foot_l_arr[-1]
    loop_pos_cm = float(np.linalg.norm(qpos_seq[0, :3] - qpos_seq[-1, :3]) * 100.0)
    # Adjust for 1-step wrap: compare frame 0 to extrapolated wrap or compare qpos[0] vs qpos[-1] (since qpos_seq is [0..1) periodic, max step jump at wrap)
    step_diffs = np.linalg.norm(np.diff(qpos_seq[:, :3], axis=0), axis=1)
    wrap_jump_cm = float(np.linalg.norm(qpos_seq[0, :3] - qpos_seq[-1, :3]) * 100.0)
    avg_step_cm = float(np.mean(step_diffs) * 100.0) if len(step_diffs) else 0.0
    loop_closure_cm = max(0.0, wrap_jump_cm - avg_step_cm)
    joint_step_deg = float(np.degrees(np.max(np.abs(qpos_seq[0, 7:] - qpos_seq[-1, 7:]))))

    # Surface gap metric
    surface_gap_cm = 0.0
    if surface_name == "flat_bench":
        # Check thorax support height against bench top (0.441m)
        min_tho_gap = min(
            max(0.0, geom_pair_signed_distance(model, data, "col_thorax", env_geom_name) * 100.0)
            for data.qpos[:] in [qpos_seq[0]]
        ) if env_geom_name else 0.0
        # Evaluate across trajectory
        gaps = []
        for i in range(n):
            data.qpos[:] = qpos_seq[i]
            mujoco.mj_forward(model, data)
            gaps.append(max(0.0, geom_pair_signed_distance(model, data, "col_thorax", env_geom_name) * 100.0))
        surface_gap_cm = float(np.median(gaps))
    elif min_shoe_gaps_cm:
        # Stance minimum gap (p10 of minimum shoe distance)
        surface_gap_cm = float(np.percentile(min_shoe_gaps_cm, 15))

    return {
        "max_forbidden_pen_cm": round(max_pen_cm, 3),
        "collision_frames_gt_025cm": int(pen_frames),
        "worst_collision_pair": worst_pair,
        "max_surface_pen_cm": round(max_surf_pen_cm, 3),
        "surface_gap_cm": round(surface_gap_cm, 3),
        "planted_contact_drift_cm": round(drift_cm, 2),
        "belt_slip_cm": belt_slip_cm,
        "rom_violations": int(rom_violations),
        "worst_rom_violation": worst_rom,
        "loop_closure_pos_cm": round(loop_closure_cm, 2),
        "loop_closure_joint_deg": round(joint_step_deg, 2),
    }


if __name__ == "__main__":
    m, d = load_spike_model("treadmill")
    print(f"Loaded spike_humanoid: nq={m.nq}, nv={m.nv}, njnt={m.njnt}, ngeom={m.ngeom}, nsite={m.nsite}")
    print("Standing shoe L dist to floor:", geom_pair_signed_distance(m, d, "col_shoe_l", "env_floor"))
    print("Standing shoe L dist to treadmill:", geom_pair_signed_distance(m, d, "col_shoe_l", "env_treadmill"))
